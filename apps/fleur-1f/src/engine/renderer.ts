import * as THREE from 'three';
import {
  BYTES_PER_MIB,
  type QualityProfile,
  estimateObjectVramBytes,
} from './assetBudget';

export interface WebGLMemoryInfo {
  memory: {
    buffer: number;
    texture: number;
    renderbuffer: number;
    drawingbuffer: number;
    total: number;
  };
  resources?: Record<string, number>;
}

interface GmanWebGLMemoryExt {
  getMemoryInfo(): WebGLMemoryInfo;
}

export interface EngineRenderStats {
  backend: 'webgl2';
  quality: QualityProfile;
  dpr: number;
  shadowMapSize: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
  vramMiB: number;
  vramSource: 'webgl-memory' | 'estimated';
  webglMemory: WebGLMemoryInfo | null;
  fps: number;
  frameTimeMs: number;
  contextLostCount: number;
}

export interface FleurRendererOptions {
  canvas: HTMLCanvasElement;
  quality?: QualityProfile;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

export function detectDefaultQuality(): QualityProfile {
  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const narrowViewport = Math.min(window.innerWidth, window.innerHeight) <= 560;
  return isMobileUa || narrowViewport ? 'mobile_64mb' : 'cinema';
}

export function getDprCapForQuality(quality: QualityProfile): number {
  return quality === 'cinema' ? 2.0 : 1.5;
}

export function getShadowSizeForQuality(quality: QualityProfile): number {
  return quality === 'cinema' ? 2048 : 1024;
}

export interface FleurRendererHandle {
  readonly renderer: THREE.WebGLRenderer;
  readonly timer: THREE.Timer;
  getQuality(): QualityProfile;
  setQuality(quality: QualityProfile): void;
  getShadowMapSize(): number;
  resize(width?: number, height?: number): void;
  stepTimer(timestamp?: number): number;
  renderFrame(scene: THREE.Scene, camera: THREE.Camera): void;
  getStats(scene?: THREE.Scene): EngineRenderStats;
  dispose(): void;
}

export function createFleurRenderer(options: FleurRendererOptions): FleurRendererHandle {
  const { canvas, onContextLost, onContextRestored } = options;
  let quality: QualityProfile = options.quality ?? detectDefaultQuality();
  let contextLostCount = 0;
  let lastDrawCalls = 0;
  let lastTriangles = 0;
  let smoothedFrameMs = 16.67;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  // Three.js r186+ removed PCFSoftShadowMap; PCFShadowMap is now natively soft with radius.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;

  // Probe GMAN_webgl_memory extension if vendored/injected before context creation.
  const gl = renderer.getContext();
  const memExt = gl.getExtension('GMAN_webgl_memory') as GmanWebGLMemoryExt | null;

  const timer = new THREE.Timer();
  timer.connect(document);

  const applyDprAndSize = (width = window.innerWidth, height = window.innerHeight): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, getDprCapForQuality(quality));
    renderer.setPixelRatio(dpr);
    renderer.setSize(Math.max(1, width), Math.max(1, height), false);
  };
  applyDprAndSize();

  const handleContextLost = (ev: Event): void => {
    ev.preventDefault();
    contextLostCount += 1;
    onContextLost?.();
  };
  const handleContextRestored = (): void => {
    onContextRestored?.();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost, false);
  canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

  const setQuality = (next: QualityProfile): void => {
    quality = next;
    applyDprAndSize();
  };

  const stepTimer = (timestamp?: number): number => {
    timer.update(timestamp);
    const rawDt = timer.getDelta();
    const dt = Number.isFinite(rawDt) && rawDt > 0 ? Math.min(rawDt, 0.1) : 1 / 60;
    smoothedFrameMs = smoothedFrameMs * 0.88 + dt * 1000 * 0.12;
    return dt;
  };

  const renderFrame = (scene: THREE.Scene, camera: THREE.Camera): void => {
    renderer.info.reset();
    renderer.render(scene, camera);
    lastDrawCalls = renderer.info.render.calls;
    lastTriangles = renderer.info.render.triangles;
  };

  const getStats = (scene?: THREE.Scene): EngineRenderStats => {
    let webglMemory: WebGLMemoryInfo | null = null;
    if (memExt) {
      try {
        webglMemory = memExt.getMemoryInfo();
      } catch {
        webglMemory = null;
      }
    }

    let vramMiB = 0;
    let vramSource: 'webgl-memory' | 'estimated' = 'estimated';
    if (webglMemory && webglMemory.memory.total > 0) {
      vramMiB = Number((webglMemory.memory.total / BYTES_PER_MIB).toFixed(2));
      vramSource = 'webgl-memory';
    } else if (scene) {
      vramMiB = Number((estimateObjectVramBytes(scene) / BYTES_PER_MIB).toFixed(2));
    }

    return {
      backend: 'webgl2',
      quality,
      dpr: renderer.getPixelRatio(),
      shadowMapSize: getShadowSizeForQuality(quality),
      drawCalls: lastDrawCalls,
      triangles: lastTriangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      programs: renderer.info.programs?.length ?? 0,
      vramMiB,
      vramSource,
      webglMemory,
      fps: smoothedFrameMs > 0 ? Number((1000 / smoothedFrameMs).toFixed(1)) : 0,
      frameTimeMs: Number(smoothedFrameMs.toFixed(2)),
      contextLostCount,
    };
  };

  const dispose = (): void => {
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    canvas.removeEventListener('webglcontextrestored', handleContextRestored);
    timer.disconnect();
    renderer.dispose();
  };

  return {
    renderer,
    timer,
    getQuality: () => quality,
    setQuality,
    getShadowMapSize: () => getShadowSizeForQuality(quality),
    resize: applyDprAndSize,
    stepTimer,
    renderFrame,
    getStats,
    dispose,
  };
}
