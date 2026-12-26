import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type * as THREE from 'three';
import { benchController } from '../bench/api';
import { resolveCharacterSpec } from '../bench/assets';
import type { CameraPresetId, FramePerfSnapshot, WalkBurstPhase } from '../bench/types';
import { useSceneStore } from '../store/sceneStore';
import { type CharacterRuntimeHandle, applyWalkBurstOnHandle } from './Characters';

export interface RenderStatsDriverProps {
  handlesRef: React.MutableRefObject<Map<string, CharacterRuntimeHandle>>;
  activeAnimCountRef: React.MutableRefObject<number>;
  applyCameraRef: React.MutableRefObject<(presetId: CameraPresetId) => void>;
  orbitTourActiveRef: React.MutableRefObject<boolean>;
  orbitTourElapsedRef: React.MutableRefObject<number>;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((p / 100) * sorted.length)));
  return Number(sorted[idx].toFixed(2));
}

function readJsHeapMB(): number | null {
  const mem = (performance as unknown as { memory?: { usedJSHeapSize?: number } }).memory;
  if (mem && typeof mem.usedJSHeapSize === 'number') {
    return Number((mem.usedJSHeapSize / 1048576).toFixed(2));
  }
  return null;
}

export function RenderStatsDriver({
  handlesRef,
  activeAnimCountRef,
  applyCameraRef,
  orbitTourActiveRef,
  orbitTourElapsedRef,
}: RenderStatsDriverProps) {
  const { gl, scene, camera } = useThree();
  const lastStatsRef = useRef({ drawCalls: 0, triangles: 0 });
  const hudTimerRef = useRef(0);
  const fpsFramesRef = useRef(0);
  const fpsAccumRef = useRef(0);
  const waitResolversRef = useRef<Array<{ remaining: number; resolve: () => void }>>([]);

  useEffect(() => {
    gl.info.autoReset = false;

    const canvas = gl.domElement;
    const onContextLost = () => {
      benchController.errors.contextLostCount += 1;
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    const startPerfCapture = (durationSec: number, mode: 'static' | 'orbit_tour'): Promise<FramePerfSnapshot> => {
      const targetMs = Math.max(0.5, durationSec) * 1000;
      const heapStart = readJsHeapMB();
      const deltas: number[] = [];
      let prev = performance.now();
      let elapsed = 0;
      let janks = 0;

      if (mode === 'orbit_tour') {
        orbitTourElapsedRef.current = 0;
        orbitTourActiveRef.current = true;
      }

      return new Promise<FramePerfSnapshot>((resolve) => {
        const tick = (now: number) => {
          const dt = now - prev;
          prev = now;
          if (dt > 0 && dt < 2000) {
            deltas.push(dt);
            if (dt > 50) janks += 1;
          }
          elapsed += dt;
          if (elapsed >= targetMs) {
            orbitTourActiveRef.current = false;
            const sorted = [...deltas].sort((a, b) => a - b);
            const sumMs = deltas.reduce((s, v) => s + v, 0);
            const avgFps = sumMs > 0 ? (deltas.length / (sumMs / 1000)) : 0;
            const p99 = percentile(sorted, 99);
            const p999 = percentile(sorted, 99.9);
            const heapEnd = readJsHeapMB();
            resolve({
              sampleWindowSec: Number((elapsed / 1000).toFixed(2)),
              frameCount: deltas.length,
              avgFps: Number(avgFps.toFixed(2)),
              p1LowFps: p99 > 0 ? Number((1000 / p99).toFixed(2)) : 0,
              p01LowFps: p999 > 0 ? Number((1000 / p999).toFixed(2)) : 0,
              frameTimeP50Ms: percentile(sorted, 50),
              frameTimeP95Ms: percentile(sorted, 95),
              frameTimeP99Ms: p99,
              jankCountOver50ms: janks,
              gpuFrameTimeMs: null,
              jsHeapUsedMB: heapEnd,
              jsHeapDeltaMB:
                heapStart !== null && heapEnd !== null
                  ? Number((heapEnd - heapStart).toFixed(2))
                  : null,
            });
            return;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    };

    const waitNextFrames = (count: number): Promise<void> =>
      new Promise<void>((resolve) => {
        waitResolversRef.current.push({ remaining: Math.max(1, count), resolve });
      });

    benchController.attachBridge({
      gl,
      scene,
      camera: camera as THREE.PerspectiveCamera,
      applyCameraImmediate: (presetId) => applyCameraRef.current(presetId),
      applyWalkBurstPhase: (phase: WalkBurstPhase) => {
        const spec = resolveCharacterSpec(useSceneStore.getState().activeCharId);
        const h = handlesRef.current.get(spec.id) ?? handlesRef.current.values().next().value;
        return applyWalkBurstOnHandle(h, phase);
      },
      startPerfCapture,
      getActiveAnimationCount: () => activeAnimCountRef.current,
      getLastFrameStats: () => ({ ...lastStatsRef.current }),
      resetFrameStats: () => {
        lastStatsRef.current.drawCalls = 0;
        lastStatsRef.current.triangles = 0;
      },
      flushUnusedResources: () => {
        gl.renderLists.dispose();
        gl.info.reset();
      },
      waitNextFrames,
    });

    return () => {
      canvas.removeEventListener('webglcontextlost', onContextLost);
      benchController.detachBridge();
    };
  }, [
    gl,
    scene,
    camera,
    handlesRef,
    activeAnimCountRef,
    applyCameraRef,
    orbitTourActiveRef,
    orbitTourElapsedRef,
  ]);

  // Priority -100 runs BEFORE R3F's automatic gl.render(): snapshot previous frame & reset for single-frame accuracy
  useFrame((_, rawDelta) => {
    const calls = gl.info.render.calls;
    const tris = gl.info.render.triangles;
    if (calls > 0) {
      lastStatsRef.current.drawCalls = calls;
      lastStatsRef.current.triangles = tris;
    }
    gl.info.reset();

    // Advance waitFrames queue
    const waiters = waitResolversRef.current;
    for (let i = waiters.length - 1; i >= 0; i--) {
      waiters[i].remaining -= 1;
      if (waiters[i].remaining <= 0) {
        const w = waiters.splice(i, 1)[0];
        w.resolve();
      }
    }

    // Throttled HUD updates (2 Hz) to eliminate React re-render jitter
    const delta = Math.min(rawDelta, 0.25);
    fpsFramesRef.current += 1;
    fpsAccumRef.current += delta;
    hudTimerRef.current += delta;
    if (hudTimerRef.current >= 0.5) {
      const fps = fpsAccumRef.current > 0 ? fpsFramesRef.current / fpsAccumRef.current : 0;
      const cost = benchController.getRenderCost();
      useSceneStore.getState().updateHudMetrics(
        lastStatsRef.current.drawCalls,
        lastStatsRef.current.triangles,
        Math.round(fps),
        cost.estimatedVramMB,
        'webgl2',
      );
      hudTimerRef.current = 0;
      fpsFramesRef.current = 0;
      fpsAccumRef.current = 0;
    }
  }, -100);

  return null;
}
