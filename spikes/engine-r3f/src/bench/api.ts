import type * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { useSceneStore } from '../store/sceneStore';
import { clearAllLoadedGlbCaches, disposeObject3D, estimateSceneVramMiB } from './assets';
import type {
  AssetTimingEntry,
  BenchErrorLog,
  CameraPresetId,
  FleurBenchAPI,
  FramePerfSnapshot,
  LoadWaterfall,
  RenderCostSnapshot,
  WalkBurstResult,
} from './types';

export interface BenchRuntimeBridge {
  gl: THREE.WebGLRenderer | null;
  scene: THREE.Scene | null;
  camera: THREE.PerspectiveCamera | null;
  applyCameraImmediate: (presetId: CameraPresetId) => void;
  applyWalkBurstPhase: (phase: 'start' | 'mid-stance' | 'stop-pivot') => WalkBurstResult;
  startPerfCapture: (durationSec: number, mode: 'static' | 'orbit_tour') => Promise<FramePerfSnapshot>;
  getActiveAnimationCount: () => number;
  getLastFrameStats: () => { drawCalls: number; triangles: number };
  resetFrameStats: () => void;
  flushUnusedResources: () => void;
  waitNextFrames: (count: number) => Promise<void>;
}

const ENGINE_VERSION = 'r3f@9.8.2 + drei@10.7.9 + three@0.188.0 + react@19.3.1';

class BenchController {
  readonly waterfall: LoadWaterfall = {
    t0_navStartMs: 0,
    t1_shellVisibleMs: null,
    t2_firstDrawMs: null,
    t3_firstInteractiveMs: null,
    t4_heroReadyMs: null,
    t5_fullReadyMs: null,
    jsBundleTransferKB: null,
    entries: [],
  };

  readonly errors: BenchErrorLog = {
    consoleErrors: [],
    shaderCompileErrors: [],
    contextLostCount: 0,
    warnings: [],
  };

  lastPerf: FramePerfSnapshot | null = null;
  bridge: BenchRuntimeBridge | null = null;
  private stageResolvers: Record<1 | 2 | 3, Array<() => void>> = { 1: [], 2: [], 3: [] };
  private firstDrawFired = false;
  private hooksInstalled = false;

  attachBridge(bridge: BenchRuntimeBridge): void {
    this.bridge = bridge;
  }

  detachBridge(): void {
    this.bridge = null;
  }

  installErrorListeners(): void {
    if (this.hooksInstalled || typeof window === 'undefined') return;
    this.hooksInstalled = true;
    window.addEventListener('error', (ev) => {
      this.errors.consoleErrors.push(String(ev.message || ev.error || 'Unknown error'));
    });
    window.addEventListener('unhandledrejection', (ev) => {
      this.errors.consoleErrors.push(`UnhandledRejection: ${String(ev.reason)}`);
    });
  }

  recordTiming(entry: AssetTimingEntry): void {
    const idx = this.waterfall.entries.findIndex((e) => e.id === entry.id && e.stage === entry.stage);
    if (idx >= 0) this.waterfall.entries[idx] = entry;
    else this.waterfall.entries.push(entry);
  }

  recordError(msg: string): void {
    if (/shader|glsl|program|compile/i.test(msg)) {
      this.errors.shaderCompileErrors.push(msg);
    } else {
      this.errors.consoleErrors.push(msg);
    }
  }

  markShellVisible(): void {
    if (this.waterfall.t1_shellVisibleMs === null) {
      this.waterfall.t1_shellVisibleMs = Number(performance.now().toFixed(2));
    }
  }

  markFirstDraw(): void {
    if (this.firstDrawFired) return;
    this.firstDrawFired = true;
    const now = Number(performance.now().toFixed(2));
    this.waterfall.t2_firstDrawMs = now;
    if (this.waterfall.t3_firstInteractiveMs === null) {
      this.waterfall.t3_firstInteractiveMs = now;
    }
    this.waterfall.jsBundleTransferKB = this.estimateBundleTransferKB();
    window.dispatchEvent(new CustomEvent('fleur:first-draw'));
  }

  markStageReady(stage: 1 | 2 | 3): void {
    const now = Number(performance.now().toFixed(2));
    if (stage === 2 && this.waterfall.t4_heroReadyMs === null) {
      this.waterfall.t4_heroReadyMs = now;
    }
    if (stage === 3 && this.waterfall.t5_fullReadyMs === null) {
      this.waterfall.t5_fullReadyMs = now;
    }
    useSceneStore.getState().setStageReady(stage);
    for (const s of [1, 2, 3] as const) {
      if (s <= stage) {
        const list = this.stageResolvers[s];
        this.stageResolvers[s] = [];
        for (const fn of list) fn();
      }
    }
  }

  private estimateBundleTransferKB(): number | null {
    try {
      const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      let bytes = 0;
      for (const r of resources) {
        if (/\.(m?js|css)(\?|$)/i.test(r.name)) {
          bytes += r.transferSize || r.encodedBodySize || 0;
        }
      }
      return bytes > 0 ? Number((bytes / 1024).toFixed(2)) : null;
    } catch {
      return null;
    }
  }

  waitForStage(stage: 1 | 2 | 3, timeoutMs = 30000): Promise<boolean> {
    if (useSceneStore.getState().stageReady >= stage) return Promise.resolve(true);
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(ok);
      };
      const timer = setTimeout(() => done(false), timeoutMs);
      this.stageResolvers[stage].push(() => done(true));
    });
  }

  getRenderCost(): RenderCostSnapshot {
    const b = this.bridge;
    const gl = b?.gl ?? null;
    const scene = b?.scene ?? null;
    const frameStats = b?.getLastFrameStats() ?? { drawCalls: 0, triangles: 0 };
    const info = gl?.info;
    const programsCount = info?.programs ? info.programs.length : 0;

    let estimatedVramMB = scene ? estimateSceneVramMiB(scene) : 0;
    let vramSource: RenderCostSnapshot['vramSource'] = 'engine-estimate';

    // Read GMAN_webgl_memory directly if injected by QA harness for cross-check parity
    if (gl) {
      try {
        const ctx = gl.getContext();
        const ext = ctx.getExtension('GMAN_webgl_memory') as {
          getMemoryInfo?: () => { memory?: { total?: number } };
        } | null;
        if (ext && typeof ext.getMemoryInfo === 'function') {
          const total = ext.getMemoryInfo()?.memory?.total ?? 0;
          if (total > 0) {
            estimatedVramMB = Number((total / 1048576).toFixed(2));
            vramSource = 'GMAN_webgl_memory';
          }
        }
      } catch {
        // Ignore if extension unavailable
      }
    }

    return {
      drawCalls: frameStats.drawCalls,
      triangles: frameStats.triangles,
      texturesCount: info?.memory.textures ?? 0,
      geometriesCount: info?.memory.geometries ?? 0,
      programsOrPipelinesCount: programsCount,
      estimatedVramMB,
      activeAnimations: b?.getActiveAnimationCount() ?? 0,
      crowdCount: useSceneStore.getState().crowdCount,
      vramSource,
    };
  }

  async waitFrames(count: number): Promise<void> {
    const target = Math.max(1, Math.floor(count));
    if (this.bridge) {
      await this.bridge.waitNextFrames(target);
      return;
    }
    for (let i = 0; i < target; i++) {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
    }
  }

  createAPI(): FleurBenchAPI {
    const self = this;
    const store = useSceneStore;

    return {
      schemaVersion: '1.0.0',
      engineId: 'r3f-v9',
      engineVersion: ENGINE_VERSION,
      get mode() {
        return store.getState().mode;
      },
      getBackend() {
        return self.bridge?.gl ? 'webgl2' : 'unknown';
      },
      getLoadWaterfall() {
        return {
          ...self.waterfall,
          entries: self.waterfall.entries.map((e) => ({ ...e })),
        };
      },
      getRenderCost() {
        return self.getRenderCost();
      },
      getErrors() {
        return {
          consoleErrors: [...self.errors.consoleErrors],
          shaderCompileErrors: [...self.errors.shaderCompileErrors],
          contextLostCount: self.errors.contextLostCount,
          warnings: [...self.errors.warnings],
        };
      },
      waitForStage(stage, timeoutMs = 30000) {
        return self.waitForStage(stage, timeoutMs);
      },
      waitFrames(count) {
        return self.waitFrames(count);
      },
      resetCounters() {
        self.bridge?.resetFrameStats();
        self.bridge?.gl?.info.reset();
      },
      async setCamera(presetId) {
        store.getState().setCameraPreset(presetId);
        self.bridge?.applyCameraImmediate(presetId);
        await self.waitFrames(6);
      },
      async setCharacter(charId) {
        store.getState().setActiveCharId(charId);
        await self.waitFrames(6);
      },
      async setWalkBurstPhase(phase) {
        store.getState().setAnimationState('walk', null);
        store.getState().setWalkBurstPhase(phase);
        await self.waitFrames(2);
        const res = self.bridge?.applyWalkBurstPhase(phase) ?? {
          frameIndex: phase === 'start' ? 0 : phase === 'mid-stance' ? 1 : 2,
          animTimeSec: phase === 'start' ? 0.05 : phase === 'mid-stance' ? 0.36 : 0.72,
          leftFootGrounded: true,
          rightFootGrounded: phase !== 'mid-stance',
        };
        await self.waitFrames(2);
        return res;
      },
      setAnimationState(state, freezeAtSec = null) {
        store.getState().setAnimationState(state, freezeAtSec);
      },
      async setCrowdCount(count) {
        store.getState().setCrowdCount(count);
        await self.waitFrames(4);
      },
      async runAction(action) {
        const s = store.getState();
        switch (action) {
          case 'pause-time':
            s.setPaused(true);
            break;
          case 'resume-time':
            s.setPaused(false);
            break;
          case 'trigger-blink-and-gaze':
            s.triggerBlink();
            break;
          case 'swap-garment-cycle':
            s.cycleGarment();
            break;
          case 'toggle-overlay-hud':
            s.toggleHud();
            break;
          case 'flush-unused-resources':
            self.bridge?.flushUnusedResources();
            break;
        }
        await self.waitFrames(2);
      },
      async runPerfCapture(durationSec = 10, mode = 'static') {
        if (!self.bridge) {
          throw new Error('R3F runtime bridge not ready');
        }
        const snap = await self.bridge.startPerfCapture(durationSec, mode);
        self.lastPerf = snap;
        return snap;
      },
      dumpReport() {
        return {
          schemaVersion: '1.0.0',
          engineId: 'r3f-v9',
          engineVersion: ENGINE_VERSION,
          backend: self.bridge?.gl ? 'webgl2' : 'unknown',
          mode: store.getState().mode,
          userAgent: navigator.userAgent,
          dpr: Math.min(window.devicePixelRatio || 1, 2),
          viewport: [window.innerWidth, window.innerHeight],
          waterfall: this.getLoadWaterfall(),
          renderCost: self.getRenderCost(),
          perf: self.lastPerf,
          errors: this.getErrors(),
        };
      },
      async disposeAll() {
        store.getState().markDisposed();
        await self.waitFrames(2);
        const scene = self.bridge?.scene ?? null;
        if (scene) {
          if (scene.environment) {
            scene.environment.dispose();
            scene.environment = null;
          }
          disposeObject3D(scene);
          scene.clear();
        }
        clearAllLoadedGlbCaches();
        try {
          useGLTF.clear('/assets-bench/arch/fleur_main_shell_v3.glb');
        } catch {
          // No-op if never loaded via useGLTF
        }
        self.bridge?.flushUnusedResources();
        self.bridge?.gl?.renderLists.dispose();
        await self.waitFrames(2);
      },
      getResidualResources() {
        const info = self.bridge?.gl?.info;
        return {
          textures: info?.memory.textures ?? 0,
          geometries: info?.memory.geometries ?? 0,
          materialsOrPipelines: info?.programs ? info.programs.length : 0,
          note: 'Post disposeAll() Three.js WebGLRenderer.info residual audit (GLTF + Drei caches cleared).',
        };
      },
    };
  }
}

export const benchController = new BenchController();

export function registerFleurBenchSync(): void {
  if (typeof window === 'undefined') return;
  benchController.installErrorListeners();
  if (!window.__FLEUR_BENCH__) {
    window.__FLEUR_BENCH__ = benchController.createAPI();
  }
}
