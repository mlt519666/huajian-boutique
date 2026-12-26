import type * as THREE from 'three';

export type QualityProfile = 'cinema' | 'mobile_64mb';

export const BYTES_PER_MIB = 1024 * 1024;
export const MOBILE_VRAM_SOFT_LIMIT_MIB = 56;
export const MOBILE_VRAM_HARD_LIMIT_MIB = 64;
export const CINEMA_VRAM_RECOMMENDED_MIB = 512;

export interface DisposableAsset {
  dispose(): void;
}

interface BudgetEntry {
  key: string;
  resource: DisposableAsset;
  vramBytes: number;
  refCount: number;
  lastTouchedMs: number;
}

export interface BudgetReport {
  profile: QualityProfile;
  usedBytes: number;
  usedMiB: number;
  softLimitMiB: number;
  limitMiB: number;
  utilizationPct: number;
  overBudget: boolean;
  nearBudget: boolean;
  autoDowngraded: boolean;
  entriesCount: number;
  activeCount: number;
  evictedKeys: string[];
}

export interface AssetBudgetOptions {
  initialProfile?: QualityProfile;
  onDowngrade?: (nextProfile: QualityProfile, report: BudgetReport) => void;
}

export class AssetBudgetManager {
  private readonly entries = new Map<string, BudgetEntry>();
  private profile: QualityProfile;
  private autoDowngraded = false;
  private readonly evictedHistory: string[] = [];
  private readonly onDowngrade?: (nextProfile: QualityProfile, report: BudgetReport) => void;

  constructor(options: AssetBudgetOptions = {}) {
    this.profile = options.initialProfile ?? 'cinema';
    this.onDowngrade = options.onDowngrade;
  }

  public getProfile(): QualityProfile {
    return this.profile;
  }

  public setProfile(profile: QualityProfile): void {
    this.profile = profile;
    if (profile === 'mobile_64mb') {
      this.enforceBudget();
    }
  }

  public getLimitMiB(): number {
    return this.profile === 'mobile_64mb' ? MOBILE_VRAM_HARD_LIMIT_MIB : CINEMA_VRAM_RECOMMENDED_MIB;
  }

  public getSoftLimitMiB(): number {
    return this.profile === 'mobile_64mb' ? MOBILE_VRAM_SOFT_LIMIT_MIB : CINEMA_VRAM_RECOMMENDED_MIB * 0.85;
  }

  /**
   * Register or increment reference count for a GPU-backed asset.
   * When registering an existing key, resource reuse avoids duplicating VRAM.
   */
  public acquire(key: string, resource: DisposableAsset, vramBytes: number): number {
    const existing = this.entries.get(key);
    const now = performance.now();
    if (existing) {
      existing.refCount += 1;
      existing.lastTouchedMs = now;
      if (vramBytes > existing.vramBytes) {
        existing.vramBytes = vramBytes;
      }
      return existing.refCount;
    }

    this.entries.set(key, {
      key,
      resource,
      vramBytes: Math.max(0, Math.round(vramBytes)),
      refCount: 1,
      lastTouchedMs: now,
    });
    this.enforceBudget();
    return 1;
  }

  public has(key: string): boolean {
    return this.entries.has(key);
  }

  public getRefCount(key: string): number {
    return this.entries.get(key)?.refCount ?? 0;
  }

  public touch(key: string): void {
    const entry = this.entries.get(key);
    if (entry) entry.lastTouchedMs = performance.now();
  }

  /**
   * Decrement reference count. When refCount hits 0, the entry stays cached
   * until memory pressure triggers LRU eviction or dispose() is explicitly called.
   */
  public release(key: string, immediateDispose = false): number {
    const entry = this.entries.get(key);
    if (!entry) return 0;
    entry.refCount = Math.max(0, entry.refCount - 1);
    entry.lastTouchedMs = performance.now();
    if (entry.refCount === 0 && immediateDispose) {
      this.disposeKey(key);
      return 0;
    }
    this.enforceBudget();
    return entry.refCount;
  }

  public disposeKey(key: string): boolean {
    const entry = this.entries.get(key);
    if (!entry) return false;
    this.entries.delete(key);
    entry.resource.dispose();
    return true;
  }

  /**
   * Evict zero-refCount entries LRU-first when over the active profile limit.
   * On cinema profile, sustained pressure beyond 512 MiB triggers advisory downgrade.
   */
  public enforceBudget(externalVramMiB?: number): string[] {
    const limitBytes = this.getLimitMiB() * BYTES_PER_MIB;
    const evicted: string[] = [];

    let usedBytes = this.computeTrackedBytes();
    const externalBytes = externalVramMiB !== undefined ? Math.max(0, externalVramMiB * BYTES_PER_MIB) : 0;
    const effectiveUsed = () => Math.max(usedBytes, externalBytes);

    if (effectiveUsed() > limitBytes) {
      const candidates = Array.from(this.entries.values())
        .filter((e) => e.refCount === 0)
        .sort((a, b) => a.lastTouchedMs - b.lastTouchedMs);

      for (const candidate of candidates) {
        if (effectiveUsed() <= limitBytes) break;
        this.entries.delete(candidate.key);
        usedBytes -= candidate.vramBytes;
        candidate.resource.dispose();
        evicted.push(candidate.key);
        this.evictedHistory.push(candidate.key);
      }
    }

    if (
      this.profile === 'mobile_64mb' &&
      effectiveUsed() > MOBILE_VRAM_HARD_LIMIT_MIB * BYTES_PER_MIB &&
      !this.autoDowngraded
    ) {
      this.autoDowngraded = true;
      const report = this.getReport(externalVramMiB);
      this.onDowngrade?.('mobile_64mb', report);
    }

    return evicted;
  }

  public markAutoDowngraded(reasonProfile: QualityProfile, externalVramMiB?: number): BudgetReport {
    this.profile = reasonProfile;
    this.autoDowngraded = true;
    const report = this.getReport(externalVramMiB);
    this.onDowngrade?.(reasonProfile, report);
    return report;
  }

  public getReport(externalVramMiB?: number): BudgetReport {
    const trackedBytes = this.computeTrackedBytes();
    const usedBytes =
      externalVramMiB !== undefined
        ? Math.max(trackedBytes, Math.round(externalVramMiB * BYTES_PER_MIB))
        : trackedBytes;
    const usedMiB = Number((usedBytes / BYTES_PER_MIB).toFixed(2));
    const limitMiB = this.getLimitMiB();
    const softLimitMiB = Number(this.getSoftLimitMiB().toFixed(2));
    let activeCount = 0;
    for (const entry of this.entries.values()) {
      if (entry.refCount > 0) activeCount += 1;
    }

    return {
      profile: this.profile,
      usedBytes,
      usedMiB,
      softLimitMiB,
      limitMiB,
      utilizationPct: Number(((usedMiB / limitMiB) * 100).toFixed(1)),
      overBudget: usedMiB > limitMiB,
      nearBudget: usedMiB >= softLimitMiB,
      autoDowngraded: this.autoDowngraded,
      entriesCount: this.entries.size,
      activeCount,
      evictedKeys: this.evictedHistory.slice(-12),
    };
  }

  public disposeAll(): void {
    const list = Array.from(this.entries.values());
    this.entries.clear();
    for (const entry of list) {
      entry.resource.dispose();
    }
  }

  private computeTrackedBytes(): number {
    let sum = 0;
    for (const entry of this.entries.values()) sum += entry.vramBytes;
    return sum;
  }
}

export function estimateObjectVramBytes(root: THREE.Object3D, extraTextures: THREE.Texture[] = []): number {
  const seenGeos = new Set<string>();
  const seenTex = new Set<string>();
  let totalBytes = 0;

  const accountTexture = (tex: THREE.Texture | null | undefined): void => {
    if (!tex || seenTex.has(tex.uuid)) return;
    seenTex.add(tex.uuid);
    const img = tex.image as { width?: number; height?: number; data?: ArrayBufferView } | null;
    if (!img) return;
    const w = img.width ?? 0;
    const h = img.height ?? 0;
    if (w > 0 && h > 0) {
      const mipFactor = tex.generateMipmaps === false ? 1 : 4 / 3;
      totalBytes += w * h * 4 * mipFactor;
    } else if (img.data?.byteLength) {
      totalBytes += img.data.byteLength;
    }
  };

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    const geo = mesh.geometry;
    if (geo && !seenGeos.has(geo.uuid)) {
      seenGeos.add(geo.uuid);
      for (const attr of Object.values(geo.attributes)) {
        const arr = (attr as THREE.BufferAttribute).array;
        if (arr?.byteLength) totalBytes += arr.byteLength;
      }
      if (geo.index?.array?.byteLength) {
        totalBytes += geo.index.array.byteLength;
      }
      for (const morphAttrs of Object.values(geo.morphAttributes)) {
        for (const attr of morphAttrs) {
          const arr = (attr as THREE.BufferAttribute).array;
          if (arr?.byteLength) totalBytes += arr.byteLength;
        }
      }
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      const rec = mat as unknown as Record<string, unknown>;
      for (const val of Object.values(rec)) {
        if (val && typeof val === 'object' && (val as THREE.Texture).isTexture) {
          accountTexture(val as THREE.Texture);
        }
      }
    }
  });

  for (const tex of extraTextures) accountTexture(tex);
  return Math.round(totalBytes);
}

export function disposeObjectSubtree(root: THREE.Object3D): {
  geometries: number;
  materials: number;
  textures: number;
} {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry) geos.add(mesh.geometry);
    const matList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of matList) {
      if (!mat) continue;
      mats.add(mat);
      const rec = mat as unknown as Record<string, unknown>;
      for (const val of Object.values(rec)) {
        if (val && typeof val === 'object' && (val as THREE.Texture).isTexture) {
          texs.add(val as THREE.Texture);
        }
      }
    }
  });

  for (const tex of texs) tex.dispose();
  for (const mat of mats) mat.dispose();
  for (const geo of geos) geo.dispose();

  return { geometries: geos.size, materials: mats.size, textures: texs.size };
}
