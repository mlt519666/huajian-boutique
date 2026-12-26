import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { AssetTimingEntry, CharacterSpec, FixturePlacement } from './types';

export const ASSETS_BASE = '/assets-bench';
export const SHELL_ASSET_URL = `${ASSETS_BASE}/arch/fleur_main_shell_v3.glb`;

export const BENCH_FIXTURES: readonly FixturePlacement[] = [
  { id: 'fx_jute_rug_center', file: 'fixtures/prop_jute_rug.glb', position: [0.03, 0.0, -0.53], rotationYDeg: 0, scale: 1, enabledInBakeoff: true },
  { id: 'fx_arch_rack_powerwall', file: 'fixtures/prop_arch_rack.glb', position: [0.0, 0.0, -4.55], rotationYDeg: 0, scale: 1, enabledInBakeoff: true },
  { id: 'fx_arch_cabinet_ne', file: 'fixtures/prop_arch_cabinet.glb', position: [2.5, 0.0, -4.75], rotationYDeg: 0, scale: 1, enabledInBakeoff: true },
  { id: 'fx_atelier_design_table_placeholder', file: 'fixtures/prop_island.glb', position: [3.95, 0.0, 0.0], rotationYDeg: -90, scale: 1, enabledInBakeoff: true },
  { id: 'fx_double_rack_front_right', file: 'fixtures/prop_double_rack.glb', position: [3.85, 0.0, 2.85], rotationYDeg: -18, scale: 1, enabledInBakeoff: true },
  { id: 'fx_jewelry_case_front_left', file: 'fixtures/prop_jewelry_case.glb', position: [-4.85, 0.0, 1.9], rotationYDeg: 90, scale: 1, enabledInBakeoff: true },
  { id: 'fx_bench_lounge', file: 'fixtures/prop_bench.glb', position: [-2.65, 0.0, 1.5], rotationYDeg: 90, scale: 1, enabledInBakeoff: true },
  { id: 'fx_fitting_room_vip', file: 'fixtures/prop_fitting_room.glb', position: [5.1, 0.0, -4.5], rotationYDeg: -90, scale: 1, enabledInBakeoff: true },
  // Explicitly disabled duplicates (FB-09): shell already contains built-in counter & chandelier
  { id: 'fx_facade_exterior', file: 'fixtures/prop_facade.glb', position: [0.0, 0.0, 5.65], rotationYDeg: 0, scale: 1, enabledInBakeoff: false },
  { id: 'fx_counter_duplicate_guard', file: 'fixtures/prop_counter.glb', position: [-3.91, 0.0, -3.42], rotationYDeg: 0, scale: 1, enabledInBakeoff: false },
  { id: 'fx_chandelier_duplicate_guard', file: 'fixtures/prop_chandelier.glb', position: [0.0, 3.9, -0.55], rotationYDeg: 0, scale: 1, enabledInBakeoff: false },
];

export const ENABLED_FIXTURES = BENCH_FIXTURES.filter((f) => f.enabledInBakeoff);

export const CHARACTER_CATALOG: readonly CharacterSpec[] = [
  {
    id: 'hero_legacy_smoothed',
    aliases: ['hero_legacy_smoothed', 'char_hero_legacy_smoothed', 'legacy', 'qipao'],
    file: 'characters/hero_legacy_smoothed.glb',
    label: 'Legacy Hero',
    position: [-0.85, 0.0, 0.95],
    rotationYDeg: 12,
    usesExternalAnims: true,
  },
  {
    id: 'sophia_formal',
    aliases: ['sophia_formal', 'sophia', 'char_hero_github_pk', 'hero_github_pk', 'pk'],
    file: 'characters/sophia_formal.glb',
    label: 'Sophia Formal',
    position: [0.95, 0.0, 0.95],
    rotationYDeg: -12,
    usesExternalAnims: false,
  },
  {
    id: 'mei_casual',
    aliases: ['mei_casual', 'mei'],
    file: 'characters/mei_casual.glb',
    label: 'Mei Casual',
    position: [2.75, 0.0, 0.35],
    rotationYDeg: 98,
    usesExternalAnims: false,
  },
  {
    id: 'kenji_formal',
    aliases: ['kenji_formal', 'kenji'],
    file: 'characters/kenji_formal.glb',
    label: 'Kenji Formal',
    position: [0.95, 0.0, 0.95],
    rotationYDeg: -12,
    usesExternalAnims: false,
  },
  {
    id: 'cust_man_base_smoothed',
    aliases: ['cust_man_base_smoothed', 'cust_man', 'man'],
    file: 'characters/cust_man_base_smoothed.glb',
    label: 'Man Base',
    position: [0.95, 0.0, 0.95],
    rotationYDeg: -12,
    usesExternalAnims: false,
  },
];

export const GARMENT_ASSETS: readonly { id: string; file: string; position: [number, number, number]; rotYDeg: number; scale: number }[] = [
  { id: 'cat_shirt', file: 'garments/cat_shirt.glb', position: [0.0, 1.38, -4.55], rotYDeg: 0, scale: 0.72 },
  { id: 'cat_coat', file: 'garments/cat_coat.glb', position: [3.85, 1.24, 2.85], rotYDeg: -18, scale: 0.72 },
  { id: 'cat_bag', file: 'garments/cat_bag.glb', position: [0.03, 0.92, -0.53], rotYDeg: 25, scale: 0.65 },
];

export const EXTERNAL_ANIM_FILES = {
  idle: 'animations/idle.glb',
  walk: 'animations/walk_female.glb',
  talk: 'animations/talk.glb',
} as const;

export function resolveCharacterSpec(rawId: string): CharacterSpec {
  const key = rawId.trim().toLowerCase();
  for (const spec of CHARACTER_CATALOG) {
    if (spec.id.toLowerCase() === key || spec.aliases.some((a) => a.toLowerCase() === key)) {
      return spec;
    }
  }
  return CHARACTER_CATALOG[1]; // sophia_formal
}

let sharedLoader: GLTFLoader | null = null;

export function getSharedGLTFLoader(): GLTFLoader {
  if (!sharedLoader) {
    sharedLoader = new GLTFLoader();
    sharedLoader.setMeshoptDecoder(MeshoptDecoder);
  }
  return sharedLoader;
}

const gltfCache = new Map<string, Promise<GLTF>>();
const loadedGltfs = new Set<GLTF>();

export function loadGlbTracked(
  id: string,
  url: string,
  stage: 1 | 2 | 3,
  onTiming: (entry: AssetTimingEntry) => void,
  onError: (msg: string) => void,
): Promise<GLTF> {
  const existing = gltfCache.get(url);
  if (existing) return existing;

  const tStart = performance.now();
  const promise = (async () => {
    try {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
      const buf = await resp.arrayBuffer();
      const tFetched = performance.now();

      const loader = getSharedGLTFLoader();
      const gltf = await new Promise<GLTF>((resolve, reject) => {
        loader.parse(buf, url.slice(0, url.lastIndexOf('/') + 1), resolve, reject);
      });
      const tDecoded = performance.now();

      loadedGltfs.add(gltf);
      onTiming({
        id,
        stage,
        transferBytes: buf.byteLength,
        fetchMs: Number((tFetched - tStart).toFixed(2)),
        decodeMs: Number((tDecoded - tFetched).toFixed(2)),
        gpuUploadMs: 0,
        status: 'ok',
      });
      return gltf;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onError(`[loadGlbTracked] ${id}: ${msg}`);
      onTiming({
        id,
        stage,
        transferBytes: 0,
        fetchMs: Number((performance.now() - tStart).toFixed(2)),
        decodeMs: 0,
        gpuUploadMs: 0,
        status: 'error',
      });
      gltfCache.delete(url);
      throw err;
    }
  })();

  gltfCache.set(url, promise);
  return promise;
}

export function disposeMaterial(mat: THREE.Material): void {
  const record = mat as unknown as Record<string, unknown>;
  for (const val of Object.values(record)) {
    if (val && typeof val === 'object' && (val as THREE.Texture).isTexture) {
      (val as THREE.Texture).dispose();
    }
  }
  mat.dispose();
}

export function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && mesh.geometry.isBufferGeometry) {
      geometries.add(mesh.geometry);
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        for (const m of mesh.material) materials.add(m);
      } else {
        materials.add(mesh.material);
      }
    }
  });

  for (const g of geometries) g.dispose();
  for (const m of materials) disposeMaterial(m);
}

export function clearAllLoadedGlbCaches(): void {
  for (const gltf of loadedGltfs) {
    disposeObject3D(gltf.scene);
  }
  loadedGltfs.clear();
  gltfCache.clear();
}

export function stripHorizontalRootMotion(clip: THREE.AnimationClip): THREE.AnimationClip {
  const tracks: THREE.KeyframeTrack[] = [];
  for (const track of clip.tracks) {
    if (track.name.endsWith('.position') && /hips/i.test(track.name)) {
      const values = track.values.slice();
      const baseX = values[0] ?? 0;
      const baseZ = values[2] ?? 0;
      for (let i = 0; i < values.length; i += 3) {
        values[i] = baseX;
        values[i + 2] = baseZ;
      }
      tracks.push(new THREE.VectorKeyframeTrack(track.name, track.times.slice(), values));
    } else {
      tracks.push(track);
    }
  }
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

const BYTES_PER_MIB = 1048576;

export function estimateSceneVramMiB(scene: THREE.Scene): number {
  const textures = new Set<THREE.Texture>();
  const geometries = new Set<THREE.BufferGeometry>();

  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    const mats = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const mat of mats) {
      const rec = mat as unknown as Record<string, unknown>;
      for (const v of Object.values(rec)) {
        if (v && typeof v === 'object' && (v as THREE.Texture).isTexture) {
          textures.add(v as THREE.Texture);
        }
      }
    }
  });

  let bytes = 0;
  for (const g of geometries) {
    for (const attr of Object.values(g.attributes)) {
      if (attr && 'array' in attr && attr.array) {
        bytes += (attr.array as ArrayBufferView).byteLength;
      }
    }
    if (g.index && g.index.array) {
      bytes += (g.index.array as ArrayBufferView).byteLength;
    }
  }
  for (const t of textures) {
    const img = t.image as { width?: number; height?: number } | undefined;
    if (img && img.width && img.height) {
      // RGBA8 + 33% mip pyramid overhead
      bytes += img.width * img.height * 4 * 1.333;
    }
  }
  return Number((bytes / BYTES_PER_MIB).toFixed(2));
}
