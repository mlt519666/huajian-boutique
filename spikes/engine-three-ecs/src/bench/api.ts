import type * as THREE from 'three';
import type {
  AnimStateName,
  BenchErrorLog,
  BenchMode,
  CameraPresetId,
  FleurBenchAPI,
  FramePerfSnapshot,
  GaitClipName,
  GaitPoseResult,
  LoadWaterfall,
  RenderCostSnapshot,
  WalkBurstPhase,
} from '../types';

export interface BenchRuntimeHooks {
  readonly mode: BenchMode;
  readonly engineVersion: string;
  getBackend(): 'webgpu' | 'webgl2' | 'unknown';
  getWaterfall(): LoadWaterfall;
  getRenderCost(): RenderCostSnapshot;
  getErrors(): BenchErrorLog;
  waitForStage(stage: 1 | 2 | 3, timeoutMs?: number): Promise<boolean>;
  waitFrames(count: number): Promise<void>;
  resetCounters(): void;
  setCamera(presetId: CameraPresetId): Promise<void>;
  setCharacter(charId: string): Promise<void>;
  setWalkBurstPhase(phase: WalkBurstPhase): Promise<{
    frameIndex: 0 | 1 | 2;
    animTimeSec: number;
    leftFootGrounded: boolean;
    rightFootGrounded: boolean;
  }>;
  setGaitPose(clip: GaitClipName, normalizedPhase: number): Promise<GaitPoseResult>;
  setAnimationState(state: AnimStateName, freezeAtSec?: number | null): void;
  setCrowdCount(count: number): Promise<void>;
  runAction(
    action:
      | 'pause-time'
      | 'resume-time'
      | 'trigger-blink-and-gaze'
      | 'swap-garment-cycle'
      | 'toggle-overlay-hud'
      | 'flush-unused-resources',
  ): Promise<void>;
  setOrbitTour(active: boolean): void;
  getLastFrameTimes(): number[];
  clearFrameTimes(): void;
  disposeAll(): Promise<void>;
  getResidualResources(): {
    textures: number;
    geometries: number;
    materialsOrPipelines: number;
    note: string;
  };
  getDpr(): number;
  getViewport(): [number, number];
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function readJsHeapMB(): number | null {
  const perf = performance as unknown as { memory?: { usedJSHeapSize: number } };
  if (perf.memory && typeof perf.memory.usedJSHeapSize === 'number') {
    return Number((perf.memory.usedJSHeapSize / 1048576).toFixed(2));
  }
  return null;
}

export function mountBenchAPI(hooks: BenchRuntimeHooks): FleurBenchAPI {
  let lastPerf: FramePerfSnapshot | null = null;

  const api: FleurBenchAPI = {
    schemaVersion: '1.0.0',
    engineId: 'three-ecs',
    engineVersion: hooks.engineVersion,
    mode: hooks.mode,

    getBackend: () => hooks.getBackend(),
    getLoadWaterfall: () => hooks.getWaterfall(),
    getRenderCost: () => hooks.getRenderCost(),
    getErrors: () => hooks.getErrors(),
    waitForStage: (stage, timeoutMs = 60000) => hooks.waitForStage(stage, timeoutMs),
    waitFrames: (count) => hooks.waitFrames(count),
    resetCounters: () => hooks.resetCounters(),
    setCamera: (presetId) => hooks.setCamera(presetId),
    setCharacter: (charId) => hooks.setCharacter(charId),
    setWalkBurstPhase: (phase) => hooks.setWalkBurstPhase(phase),
    setGaitPose: (clip, normalizedPhase) => hooks.setGaitPose(clip, normalizedPhase),
    setAnimationState: (state, freezeAtSec = null) => hooks.setAnimationState(state, freezeAtSec),
    setCrowdCount: (count) => hooks.setCrowdCount(count),
    runAction: (action) => hooks.runAction(action),

    async runPerfCapture(durationSec = 10, mode = 'static'): Promise<FramePerfSnapshot> {
      const heapStart = readJsHeapMB();
      hooks.clearFrameTimes();
      if (mode === 'orbit_tour') hooks.setOrbitTour(true);

      const startMs = performance.now();
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, Math.max(500, durationSec * 1000));
      });
      const actualSec = Math.max(0.001, (performance.now() - startMs) / 1000);
      if (mode === 'orbit_tour') hooks.setOrbitTour(false);

      const rawTimes = hooks.getLastFrameTimes().filter((t) => t > 0 && t < 5000);
      const sorted = rawTimes.slice().sort((a, b) => a - b);
      const frameCount = sorted.length;
      const avgFps = frameCount > 0 ? Number((frameCount / actualSec).toFixed(2)) : 0;
      const p50 = percentile(sorted, 50);
      const p95 = percentile(sorted, 95);
      const p99 = percentile(sorted, 99);
      const p999 = percentile(sorted, 99.9);
      const p1LowFps = p99 > 0 ? Number((1000 / p99).toFixed(2)) : 0;
      const p01LowFps = p999 > 0 ? Number((1000 / p999).toFixed(2)) : 0;
      const jankCountOver50ms = rawTimes.filter((t) => t > 50).length;
      const heapEnd = readJsHeapMB();

      lastPerf = {
        sampleWindowSec: Number(actualSec.toFixed(2)),
        frameCount,
        avgFps,
        p1LowFps,
        p01LowFps,
        frameTimeP50Ms: Number(p50.toFixed(2)),
        frameTimeP95Ms: Number(p95.toFixed(2)),
        frameTimeP99Ms: Number(p99.toFixed(2)),
        jankCountOver50ms,
        gpuFrameTimeMs: null,
        jsHeapUsedMB: heapEnd,
        jsHeapDeltaMB: heapStart !== null && heapEnd !== null ? Number((heapEnd - heapStart).toFixed(2)) : null,
      };
      return lastPerf;
    },

    dumpReport() {
      return {
        schemaVersion: '1.0.0',
        engineId: 'three-ecs',
        engineVersion: hooks.engineVersion,
        backend: hooks.getBackend(),
        mode: hooks.mode,
        userAgent: navigator.userAgent,
        dpr: hooks.getDpr(),
        viewport: hooks.getViewport(),
        waterfall: hooks.getWaterfall(),
        renderCost: hooks.getRenderCost(),
        perf: lastPerf,
        errors: hooks.getErrors(),
      };
    },

    disposeAll: () => hooks.disposeAll(),
    getResidualResources: () => hooks.getResidualResources(),
  };

  window.__FLEUR_BENCH__ = api;
  return api;
}

export function getJsBundleTransferKB(): number | null {
  try {
    const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    let bytes = 0;
    for (const e of entries) {
      if (/\.(m?js|css)(\?|$)/i.test(e.name)) {
        bytes += e.transferSize || e.encodedBodySize || 0;
      }
    }
    return bytes > 0 ? Number((bytes / 1024).toFixed(2)) : null;
  } catch {
    return null;
  }
}

export function getCameraBasisVector(obj: THREE.Object3D, out: THREE.Vector3): THREE.Vector3 {
  return out.set(0, 0, 1).applyQuaternion(obj.quaternion).normalize();
}
