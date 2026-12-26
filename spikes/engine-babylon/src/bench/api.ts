import '@babylonjs/core/Engines/Extensions/engine.query';
import { EngineInstrumentation } from '@babylonjs/core/Instrumentation/engineInstrumentation';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import { Engine } from '@babylonjs/core/Engines/engine';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import type { Scene } from '@babylonjs/core/scene';
import { computeCharacterCamera, isCharacterPreset, SHOP_CAMERA_PRESETS } from './cameras';
import type {
  BenchAction,
  BenchErrorLog,
  BenchMode,
  CameraPresetId,
  FleurBenchAPI,
  FramePerfSnapshot,
  LoadWaterfall,
  RenderCostSnapshot,
  WalkBurstResult,
} from './types';

const BYTES_PER_MIB = 1048576;

export interface BenchRuntimeHooks {
  getEngine: () => AbstractEngine | null;
  getScene: () => Scene | null;
  getBackend: () => 'webgpu' | 'webgl2' | 'unknown';
  getEntries: () => LoadWaterfall['entries'];
  applyCameraPreset: (presetId: CameraPresetId) => void;
  setOrbitTourAngle: (phaseRad: number) => void;
  setCharacter: (charId: string) => boolean;
  setWalkBurstPhase: (phase: 'start' | 'mid-stance' | 'stop-pivot') => WalkBurstResult;
  setAnimationState: (state: 'idle' | 'walk' | 'talk', freezeAtSec: number | null) => void;
  setCrowdCount: (count: number) => void;
  getActiveAnimationCount: () => number;
  getCrowdCount: () => number;
  setPaused: (paused: boolean) => void;
  triggerBlinkAndGaze: () => void;
  swapGarmentCycle: () => Promise<void>;
  toggleHud: () => void;
  flushUnusedResources: () => void;
  disposeSceneAndEngine: () => Promise<void>;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return sorted[idx];
}

function estimateJsBundleKB(): number | null {
  try {
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    let bytes = 0;
    for (const r of resources) {
      if (/\.(m?js)(\?|$)/i.test(r.name)) {
        bytes += r.transferSize || r.encodedBodySize || 0;
      }
    }
    return bytes > 0 ? Number((bytes / 1024).toFixed(2)) : null;
  } catch {
    return null;
  }
}

export class BenchController {
  readonly mode: BenchMode;
  readonly waterfall: LoadWaterfall;
  readonly errors: BenchErrorLog;
  private readonly hooks: BenchRuntimeHooks;
  private readonly stageReached = new Set<1 | 2 | 3>();
  private readonly stageWaiters = new Map<1 | 2 | 3, Array<() => void>>();
  private engineInstr: EngineInstrumentation | null = null;
  private sceneInstr: SceneInstrumentation | null = null;
  private lastPerf: FramePerfSnapshot | null = null;
  private disposed = false;

  constructor(mode: BenchMode, hooks: BenchRuntimeHooks) {
    this.mode = mode;
    this.hooks = hooks;
    this.waterfall = {
      t0_navStartMs: 0,
      t1_shellVisibleMs: null,
      t2_firstDrawMs: null,
      t3_firstInteractiveMs: null,
      t4_heroReadyMs: null,
      t5_fullReadyMs: null,
      jsBundleTransferKB: null,
      entries: [],
    };
    this.errors = {
      consoleErrors: [],
      shaderCompileErrors: [],
      contextLostCount: 0,
      warnings: [],
    };
  }

  attachInstrumentation(engine: AbstractEngine, scene: Scene): void {
    this.engineInstr = new EngineInstrumentation(engine);
    const q = engine as unknown as { captureGPUFrameTime?: unknown; getGPUFrameTimeCounter?: unknown };
    if (typeof q.captureGPUFrameTime === 'function' && typeof q.getGPUFrameTimeCounter === 'function') {
      this.engineInstr.captureGPUFrameTime = true;
    }
    this.engineInstr.captureShaderCompilationTime = true;
    this.sceneInstr = new SceneInstrumentation(scene);
    this.sceneInstr.captureFrameTime = true;
    this.sceneInstr.captureRenderTime = true;
  }

  disposeInstrumentation(): void {
    this.engineInstr?.dispose();
    this.engineInstr = null;
    this.sceneInstr?.dispose();
    this.sceneInstr = null;
  }

  markStage(stage: 1 | 2 | 3): void {
    this.stageReached.add(stage);
    const list = this.stageWaiters.get(stage);
    if (list) {
      this.stageWaiters.delete(stage);
      list.forEach((resolve) => resolve());
    }
  }

  recordError(msg: string): void {
    if (/shader|glsl|wgsl|compile/i.test(msg)) {
      this.errors.shaderCompileErrors.push(msg);
    } else {
      this.errors.consoleErrors.push(msg);
    }
  }

  recordWarning(msg: string): void {
    this.errors.warnings.push(msg);
  }

  waitFrames(count: number): Promise<void> {
    if (this.disposed) return Promise.resolve();
    return new Promise((resolve) => {
      let left = Math.max(1, count);
      const step = (): void => {
        if (this.disposed || --left <= 0) {
          resolve();
          return;
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  estimateVramBytes(scene: Scene): number {
    let total = 0;
    for (const tex of scene.textures) {
      try {
        const size = tex.getSize();
        if (!size || size.width <= 0 || size.height <= 0) continue;
        // RGBA8 = 4 bytes/px; mip chain adds ~33%.
        const isCube = tex.isCube ? 6 : 1;
        const base = size.width * size.height * 4 * isCube;
        total += Math.round(base * 1.333);
      } catch {
        // Ignore disposed or incomplete textures.
      }
    }
    for (const geom of scene.geometries) {
      try {
        total += geom.getTotalVertices() * 48; // pos + normal + uv + tangent/joints est.
        total += geom.getTotalIndices() * 4;
      } catch {
        // Ignore.
      }
    }
    return total;
  }

  getRenderCost(): RenderCostSnapshot {
    const scene = this.hooks.getScene();
    const engine = this.hooks.getEngine();
    if (!scene || !engine || this.disposed) {
      return {
        drawCalls: 0,
        triangles: 0,
        texturesCount: 0,
        geometriesCount: 0,
        programsOrPipelinesCount: 0,
        estimatedVramMB: 0,
        activeAnimations: 0,
        crowdCount: 0,
        vramSource: 'engine-estimate',
      };
    }

    const activeMeshes = scene.getActiveMeshes();
    let activeIndices = 0;
    for (let i = 0; i < activeMeshes.length; i++) {
      activeIndices += activeMeshes.data[i].getTotalIndices();
    }

    const vramBytes = this.estimateVramBytes(scene);
    const drawCalls = this.sceneInstr ? Math.round(this.sceneInstr.drawCallsCounter.lastSecAverage || this.sceneInstr.drawCallsCounter.current) : 0;
    const compiledEffects = (engine as unknown as { _compiledEffects?: Record<string, unknown> })._compiledEffects;
    const programs = compiledEffects ? Object.keys(compiledEffects).length : 0;

    return {
      drawCalls,
      triangles: Math.round(activeIndices / 3),
      texturesCount: scene.textures.length,
      geometriesCount: scene.geometries.length,
      programsOrPipelinesCount: programs,
      estimatedVramMB: Number((vramBytes / BYTES_PER_MIB).toFixed(2)),
      activeAnimations: this.hooks.getActiveAnimationCount(),
      crowdCount: this.hooks.getCrowdCount(),
      vramSource: 'engine-estimate',
    };
  }

  private async runPerfCapture(durationSec = 10, mode: 'static' | 'orbit_tour' = 'orbit_tour'): Promise<FramePerfSnapshot> {
    const frameTimes: number[] = [];
    const startMs = performance.now();
    const endMs = startMs + Math.max(0.5, durationSec) * 1000;
    const perfMem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    const heapStart = perfMem ? perfMem.usedJSHeapSize / BYTES_PER_MIB : null;
    let lastMs = startMs;

    await new Promise<void>((resolve) => {
      const tick = (now: number): void => {
        if (this.disposed || now >= endMs) {
          resolve();
          return;
        }
        const dt = now - lastMs;
        lastMs = now;
        if (dt > 0 && dt < 5000) frameTimes.push(dt);
        if (mode === 'orbit_tour') {
          const t = (now - startMs) / 1000;
          this.hooks.setOrbitTourAngle(t * 0.52);
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    const elapsedSec = Math.max(0.001, (performance.now() - startMs) / 1000);
    const sorted = [...frameTimes].sort((a, b) => a - b);
    const p50 = percentile(sorted, 0.5);
    const p95 = percentile(sorted, 0.95);
    const p99 = percentile(sorted, 0.99);
    const p999 = percentile(sorted, 0.999);
    const jankCountOver50ms = frameTimes.filter((t) => t > 50).length;
    const avgFps = frameTimes.length / elapsedSec;
    const heapEnd = perfMem ? perfMem.usedJSHeapSize / BYTES_PER_MIB : null;
    const eng = this.hooks.getEngine() as unknown as { getGPUFrameTimeCounter?: () => { average?: number } } | null;
    const gpuNs = typeof eng?.getGPUFrameTimeCounter === 'function' ? (eng.getGPUFrameTimeCounter()?.average ?? 0) : 0;

    const snap: FramePerfSnapshot = {
      sampleWindowSec: Number(elapsedSec.toFixed(2)),
      frameCount: frameTimes.length,
      avgFps: Number(avgFps.toFixed(2)),
      p1LowFps: p99 > 0 ? Number((1000 / p99).toFixed(2)) : 0,
      p01LowFps: p999 > 0 ? Number((1000 / p999).toFixed(2)) : 0,
      frameTimeP50Ms: Number(p50.toFixed(2)),
      frameTimeP95Ms: Number(p95.toFixed(2)),
      frameTimeP99Ms: Number(p99.toFixed(2)),
      jankCountOver50ms,
      gpuFrameTimeMs: gpuNs > 0 ? Number((gpuNs / 1e6).toFixed(2)) : null,
      jsHeapUsedMB: heapEnd !== null ? Number(heapEnd.toFixed(2)) : null,
      jsHeapDeltaMB: heapStart !== null && heapEnd !== null ? Number((heapEnd - heapStart).toFixed(2)) : null,
    };
    this.lastPerf = snap;
    return snap;
  }

  mount(): void {
    const api: FleurBenchAPI = {
      schemaVersion: '1.0.0',
      engineId: 'babylon-9',
      engineVersion: Engine.Version,
      mode: this.mode,
      getBackend: () => this.hooks.getBackend(),
      getLoadWaterfall: () => ({
        ...this.waterfall,
        jsBundleTransferKB: this.waterfall.jsBundleTransferKB ?? estimateJsBundleKB(),
        entries: this.hooks.getEntries(),
      }),
      getRenderCost: () => this.getRenderCost(),
      getErrors: () => ({
        consoleErrors: [...this.errors.consoleErrors],
        shaderCompileErrors: [...this.errors.shaderCompileErrors],
        contextLostCount: this.errors.contextLostCount,
        warnings: [...this.errors.warnings],
      }),
      waitForStage: (stage, timeoutMs = 60000) => {
        if (this.stageReached.has(stage)) return Promise.resolve(true);
        return new Promise<boolean>((resolve) => {
          const timer = window.setTimeout(() => resolve(this.stageReached.has(stage)), timeoutMs);
          const list = this.stageWaiters.get(stage) ?? [];
          list.push(() => {
            window.clearTimeout(timer);
            resolve(true);
          });
          this.stageWaiters.set(stage, list);
        });
      },
      waitFrames: (count) => this.waitFrames(count),
      resetCounters: () => {
        this.sceneInstr?.drawCallsCounter.fetchNewFrame();
        const eng = this.hooks.getEngine() as unknown as { getGPUFrameTimeCounter?: () => { fetchNewFrame: () => void } } | null;
        if (typeof eng?.getGPUFrameTimeCounter === 'function') eng.getGPUFrameTimeCounter().fetchNewFrame();
      },
      setCamera: async (presetId) => {
        this.hooks.applyCameraPreset(presetId);
        await this.waitFrames(6);
      },
      setCharacter: async (charId) => {
        this.hooks.setCharacter(charId);
        await this.waitFrames(4);
      },
      setWalkBurstPhase: async (phase) => {
        const res = this.hooks.setWalkBurstPhase(phase);
        await this.waitFrames(2);
        return res;
      },
      setAnimationState: (state, freezeAtSec = null) => {
        this.hooks.setAnimationState(state, freezeAtSec);
      },
      setCrowdCount: async (count) => {
        this.hooks.setCrowdCount(count);
        await this.waitFrames(4);
      },
      runAction: async (action: BenchAction) => {
        switch (action) {
          case 'pause-time':
            this.hooks.setPaused(true);
            break;
          case 'resume-time':
            this.hooks.setPaused(false);
            break;
          case 'trigger-blink-and-gaze':
            this.hooks.triggerBlinkAndGaze();
            break;
          case 'swap-garment-cycle':
            await this.hooks.swapGarmentCycle();
            break;
          case 'toggle-overlay-hud':
            this.hooks.toggleHud();
            break;
          case 'flush-unused-resources':
            this.hooks.flushUnusedResources();
            break;
        }
        await this.waitFrames(2);
      },
      runPerfCapture: (durationSec, mode) => this.runPerfCapture(durationSec, mode),
      dumpReport: () => ({
        schemaVersion: '1.0.0',
        engineId: 'babylon-9',
        engineVersion: Engine.Version,
        backend: this.hooks.getBackend(),
        mode: this.mode,
        userAgent: navigator.userAgent,
        dpr: Math.min(window.devicePixelRatio || 1, 2),
        viewport: [window.innerWidth, window.innerHeight],
        waterfall: {
          ...this.waterfall,
          jsBundleTransferKB: this.waterfall.jsBundleTransferKB ?? estimateJsBundleKB(),
          entries: this.hooks.getEntries(),
        },
        renderCost: this.getRenderCost(),
        perf: this.lastPerf,
        errors: {
          consoleErrors: [...this.errors.consoleErrors],
          shaderCompileErrors: [...this.errors.shaderCompileErrors],
          contextLostCount: this.errors.contextLostCount,
          warnings: [...this.errors.warnings],
        },
      }),
      disposeAll: async () => {
        if (this.disposed) return;
        this.disposed = true;
        this.disposeInstrumentation();
        await this.hooks.disposeSceneAndEngine();
      },
      getResidualResources: () => {
        const scene = this.hooks.getScene();
        if (!scene || scene.isDisposed) {
          return { textures: 0, geometries: 0, materialsOrPipelines: 0, note: 'scene disposed cleanly' };
        }
        return {
          textures: scene.textures.length,
          geometries: scene.geometries.length,
          materialsOrPipelines: scene.materials.length,
          note: 'scene still active',
        };
      },
    };
    window.__FLEUR_BENCH__ = api;
  }
}

export { computeCharacterCamera, isCharacterPreset, SHOP_CAMERA_PRESETS };
