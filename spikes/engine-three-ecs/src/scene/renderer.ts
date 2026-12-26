import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { BenchErrorLog, BenchMode, UnifiedRenderer } from '../types';

export function getCappedDpr(): number {
  return Math.min(window.devicePixelRatio || 1, 2);
}

function buildDesaturatedRoomEnv(): RoomEnvironment {
  const roomEnv = new RoomEnvironment();
  roomEnv.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.material) {
      const mat = mesh.material as THREE.MeshBasicMaterial;
      if (mat.color) {
        const lum = mat.color.r * 0.299 + mat.color.g * 0.587 + mat.color.b * 0.114;
        mat.color.setRGB(lum * 1.01, lum * 0.99, lum * 0.95);
      }
    }
  });
  return roomEnv;
}

export async function createUnifiedRenderer(
  canvas: HTMLCanvasElement,
  scene: THREE.Scene,
  mode: BenchMode,
  preferWebGpu: boolean,
  errors: BenchErrorLog,
): Promise<{ unified: UnifiedRenderer; envTarget: { dispose(): void } | null }> {
  const toneMapping = mode === 'enhanced' ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
  const exposure = mode === 'enhanced' ? 1.02 : 1.0;

  if (preferWebGpu && 'gpu' in navigator) {
    try {
      const webgpuMod = await import('three/webgpu');
      const wgRenderer = new webgpuMod.WebGPURenderer({
        canvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
      await wgRenderer.init();
      wgRenderer.setPixelRatio(getCappedDpr());
      wgRenderer.setSize(window.innerWidth, window.innerHeight, false);
      wgRenderer.toneMapping = toneMapping;
      wgRenderer.toneMappingExposure = exposure;
      wgRenderer.shadowMap.enabled = true;
      wgRenderer.shadowMap.type = THREE.PCFShadowMap;
      wgRenderer.info.autoReset = false;

      const roomEnv = buildDesaturatedRoomEnv();
      const pmrem = new webgpuMod.PMREMGenerator(wgRenderer);
      const envTarget = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      scene.environmentIntensity = mode === 'enhanced' ? 0.52 : 0.42;
      roomEnv.dispose();
      pmrem.dispose();

      const isWebGpu = Boolean((wgRenderer as unknown as { backend?: { isWebGPUBackend?: boolean } }).backend?.isWebGPUBackend);
      return {
        unified: {
          domElement: canvas,
          backend: isWebGpu ? 'webgpu' : 'webgl2',
          raw: wgRenderer as unknown as UnifiedRenderer['raw'],
        },
        envTarget,
      };
    } catch (err) {
      errors.warnings.push(`WebGPU init failed, fallback to WebGL2: ${String(err)}`);
    }
  }

  const glRenderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  glRenderer.setPixelRatio(getCappedDpr());
  glRenderer.setSize(window.innerWidth, window.innerHeight, false);
  glRenderer.toneMapping = toneMapping;
  glRenderer.toneMappingExposure = exposure;
  glRenderer.shadowMap.enabled = true;
  glRenderer.shadowMap.type = THREE.PCFShadowMap;
  glRenderer.info.autoReset = false;

  const roomEnv = buildDesaturatedRoomEnv();
  const pmrem = new THREE.PMREMGenerator(glRenderer);
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = mode === 'enhanced' ? 0.52 : 0.42;
  roomEnv.dispose();
  pmrem.dispose();

  return {
    unified: {
      domElement: canvas,
      backend: 'webgl2',
      raw: glRenderer as unknown as UnifiedRenderer['raw'],
    },
    envTarget,
  };
}
