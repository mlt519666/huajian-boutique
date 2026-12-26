import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { AssetTimingEntry } from '../types';

export const BYTES_PER_MIB = 1048576;

export interface LoadAssetResult {
  gltf: GLTF;
  timing: AssetTimingEntry;
}

export class BenchAssetLoader {
  private loader: GLTFLoader;
  public readonly entries: AssetTimingEntry[] = [];
  private disposed = false;

  constructor() {
    this.loader = new GLTFLoader();
    this.loader.setMeshoptDecoder(MeshoptDecoder);
  }

  public async loadGltf(
    id: string,
    url: string,
    stage: 1 | 2 | 3,
  ): Promise<LoadAssetResult> {
    const tFetchStart = performance.now();
    let transferBytes = 0;

    try {
      const resp = await fetch(url, { cache: 'no-store' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
      const buffer = await resp.arrayBuffer();
      transferBytes = buffer.byteLength;
      const fetchMs = performance.now() - tFetchStart;

      const tDecodeStart = performance.now();
      const baseDir = url.slice(0, url.lastIndexOf('/') + 1);
      const gltf = await new Promise<GLTF>((resolve, reject) => {
        this.loader.parse(
          buffer,
          baseDir,
          (parsed) => resolve(parsed),
          (err) => reject(err),
        );
      });
      const decodeMs = performance.now() - tDecodeStart;

      const timing: AssetTimingEntry = {
        id,
        stage,
        transferBytes,
        fetchMs: Number(fetchMs.toFixed(2)),
        decodeMs: Number(decodeMs.toFixed(2)),
        gpuUploadMs: 0,
        status: 'ok',
      };
      this.entries.push(timing);
      return { gltf, timing };
    } catch (err) {
      const fetchMs = performance.now() - tFetchStart;
      const timing: AssetTimingEntry = {
        id,
        stage,
        transferBytes,
        fetchMs: Number(fetchMs.toFixed(2)),
        decodeMs: 0,
        gpuUploadMs: 0,
        status: 'error',
      };
      this.entries.push(timing);
      throw err;
    }
  }

  public getDisposed(): boolean {
    return this.disposed;
  }

  public dispose(): void {
    this.disposed = true;
  }
}

export function estimateSceneVramMiB(scene: THREE.Scene, extraTextures: THREE.Texture[] = []): number {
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
      // Uncompressed RGBA8 + 1/3 mipmap chain
      const bytesPerPixel = 4;
      const mipFactor = tex.generateMipmaps === false ? 1 : 4 / 3;
      totalBytes += w * h * bytesPerPixel * mipFactor;
    } else if (img.data && img.data.byteLength) {
      totalBytes += img.data.byteLength;
    }
  };

  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    const geo = mesh.geometry;
    if (geo && !seenGeos.has(geo.uuid)) {
      seenGeos.add(geo.uuid);
      for (const attr of Object.values(geo.attributes)) {
        const arr = (attr as THREE.BufferAttribute).array;
        if (arr && arr.byteLength) totalBytes += arr.byteLength;
      }
      if (geo.index?.array?.byteLength) {
        totalBytes += geo.index.array.byteLength;
      }
      for (const morphAttrs of Object.values(geo.morphAttributes)) {
        for (const attr of morphAttrs) {
          const arr = (attr as THREE.BufferAttribute).array;
          if (arr && arr.byteLength) totalBytes += arr.byteLength;
        }
      }
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m) continue;
      const rec = m as unknown as Record<string, unknown>;
      for (const val of Object.values(rec)) {
        if (val && typeof val === 'object' && (val as THREE.Texture).isTexture) {
          accountTexture(val as THREE.Texture);
        }
      }
    }
  });

  for (const t of extraTextures) accountTexture(t);
  return Number((totalBytes / BYTES_PER_MIB).toFixed(2));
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
    for (const m of matList) {
      if (!m) continue;
      mats.add(m);
      const rec = m as unknown as Record<string, unknown>;
      for (const val of Object.values(rec)) {
        if (val && typeof val === 'object' && (val as THREE.Texture).isTexture) {
          texs.add(val as THREE.Texture);
        }
      }
    }
  });

  for (const t of texs) t.dispose();
  for (const m of mats) m.dispose();
  for (const g of geos) g.dispose();

  return { geometries: geos.size, materials: mats.size, textures: texs.size };
}
