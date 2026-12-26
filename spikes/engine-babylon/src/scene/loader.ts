import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { MeshoptCompression } from '@babylonjs/core/Meshes/Compression/meshoptCompression';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/loaders/glTF/2.0/glTFLoader';
import '@babylonjs/loaders/glTF/2.0/Extensions/EXT_meshopt_compression';
import '@babylonjs/loaders/glTF/2.0/Extensions/EXT_texture_webp';
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_clearcoat';
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_ior';
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_unlit';
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_mesh_quantization';
import type { AssetTimingEntry } from '../bench/types';
import { resolveBenchAssetUrl } from './layout';

let meshoptConfigured = false;

/**
 * Points Babylon's MeshoptCompression decoder to the local static `meshopt_decoder.js`
 * bundled under `public/` (copied from `node_modules/meshoptimizer`) — zero external CDN requests.
 */
export function configureLocalMeshopt(): void {
  if (meshoptConfigured) return;
  meshoptConfigured = true;
  const baseUrl = window.location.origin + window.location.pathname;
  const decoderUrl = new URL('./meshopt_decoder.js', baseUrl).href;
  MeshoptCompression.Configuration = {
    decoder: { url: decoderUrl },
  };
}

export interface LoadedContainerRecord {
  id: string;
  stage: 1 | 2 | 3;
  container: AssetContainer;
  addedToScene: boolean;
}

export class AssetRegistry {
  private readonly scene: Scene;
  private readonly entries: AssetTimingEntry[] = [];
  private readonly containers: LoadedContainerRecord[] = [];
  private readonly onError: (msg: string) => void;

  constructor(scene: Scene, onError: (msg: string) => void) {
    this.scene = scene;
    this.onError = onError;
    configureLocalMeshopt();
  }

  getEntries(): AssetTimingEntry[] {
    return this.entries;
  }

  async loadGlb(
    id: string,
    relPath: string,
    stage: 1 | 2 | 3,
    addToScene = true
  ): Promise<AssetContainer | null> {
    const url = resolveBenchAssetUrl(relPath);
    const tFetch0 = performance.now();
    let transferBytes = 0;
    let fetchMs = 0;
    let decodeMs = 0;
    let gpuUploadMs = 0;
    let blobUrl: string | null = null;

    try {
      const resp = await fetch(url);
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} for ${url}`);
      }
      const buffer = await resp.arrayBuffer();
      transferBytes = buffer.byteLength;
      fetchMs = performance.now() - tFetch0;

      const tDecode0 = performance.now();
      blobUrl = URL.createObjectURL(new Blob([buffer], { type: 'model/gltf-binary' }));
      const container = await LoadAssetContainerAsync(blobUrl, this.scene, {
        pluginExtension: '.glb',
      });
      decodeMs = performance.now() - tDecode0;

      const tUpload0 = performance.now();
      if (addToScene) {
        container.addAllToScene();
      }
      gpuUploadMs = performance.now() - tUpload0;

      this.containers.push({ id, stage, container, addedToScene: addToScene });
      this.entries.push({
        id,
        stage,
        transferBytes,
        fetchMs: Number(fetchMs.toFixed(2)),
        decodeMs: Number(decodeMs.toFixed(2)),
        gpuUploadMs: Number(gpuUploadMs.toFixed(2)),
        status: 'ok',
      });
      return container;
    } catch (err) {
      const msg = `[loader] ${id} (${relPath}) failed: ${String(err)}`;
      this.onError(msg);
      this.entries.push({
        id,
        stage,
        transferBytes,
        fetchMs: Number(fetchMs.toFixed(2)),
        decodeMs: Number(decodeMs.toFixed(2)),
        gpuUploadMs: Number(gpuUploadMs.toFixed(2)),
        status: 'error',
      });
      return null;
    } finally {
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
      }
    }
  }

  disposeAll(): void {
    for (const rec of this.containers) {
      try {
        rec.container.dispose();
      } catch {
        // Ignore already disposed container.
      }
    }
    this.containers.length = 0;
  }
}
