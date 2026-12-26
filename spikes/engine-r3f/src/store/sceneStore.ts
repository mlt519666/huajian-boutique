import { create } from 'zustand';
import type { AnimState, BenchMode, CameraPresetId, WalkBurstPhase } from '../bench/types';

export interface SceneState {
  mode: BenchMode;
  stageReady: 0 | 1 | 2 | 3;
  cameraPreset: CameraPresetId;
  cameraSeq: number;
  activeCharId: string;
  animState: AnimState;
  freezeAtSec: number | null;
  walkBurstPhase: WalkBurstPhase;
  walkBurstSeq: number;
  crowdCount: number;
  garmentIndex: number;
  paused: boolean;
  hudVisible: boolean;
  disposed: boolean;
  blinkSeq: number;
  hudDrawCalls: number;
  hudTris: number;
  hudFps: number;
  hudVramMiB: number;
  hudBackend: 'webgpu' | 'webgl2' | 'unknown';

  setStageReady: (stage: 0 | 1 | 2 | 3) => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  setActiveCharId: (charId: string) => void;
  setAnimationState: (state: AnimState, freezeAtSec?: number | null) => void;
  setWalkBurstPhase: (phase: WalkBurstPhase) => void;
  setCrowdCount: (count: number) => void;
  cycleGarment: () => void;
  setPaused: (paused: boolean) => void;
  toggleHud: () => void;
  triggerBlink: () => void;
  markDisposed: () => void;
  updateHudMetrics: (
    drawCalls: number,
    tris: number,
    fps: number,
    vramMiB: number,
    backend: 'webgpu' | 'webgl2' | 'unknown',
  ) => void;
}

function readInitialMode(): BenchMode {
  if (typeof window === 'undefined') return 'parity';
  const params = new URLSearchParams(window.location.search);
  return params.get('mode') === 'enhanced' ? 'enhanced' : 'parity';
}

function readInitialChar(): string {
  if (typeof window === 'undefined') return 'sophia_formal';
  const params = new URLSearchParams(window.location.search);
  return params.get('char') || 'sophia_formal';
}

export const useSceneStore = create<SceneState>((set) => ({
  mode: readInitialMode(),
  stageReady: 0,
  cameraPreset: 'CAM_OVERVIEW',
  cameraSeq: 0,
  activeCharId: readInitialChar(),
  animState: 'idle',
  freezeAtSec: null,
  walkBurstPhase: 'start',
  walkBurstSeq: 0,
  crowdCount: 3,
  garmentIndex: 0,
  paused: false,
  hudVisible: true,
  disposed: false,
  blinkSeq: 0,
  hudDrawCalls: 0,
  hudTris: 0,
  hudFps: 0,
  hudVramMiB: 0,
  hudBackend: 'webgl2',

  setStageReady: (stage) =>
    set((s) => (stage > s.stageReady ? { stageReady: stage } : s)),
  setCameraPreset: (preset) =>
    set((s) => ({ cameraPreset: preset, cameraSeq: s.cameraSeq + 1 })),
  setActiveCharId: (charId) => set({ activeCharId: charId }),
  setAnimationState: (animState, freezeAtSec = null) =>
    set({ animState, freezeAtSec }),
  setWalkBurstPhase: (walkBurstPhase) =>
    set((s) => ({ walkBurstPhase, walkBurstSeq: s.walkBurstSeq + 1 })),
  setCrowdCount: (crowdCount) => set({ crowdCount: Math.max(0, Math.min(14, Math.floor(crowdCount))) }),
  cycleGarment: () => set((s) => ({ garmentIndex: (s.garmentIndex + 1) % 3 })),
  setPaused: (paused) => set({ paused }),
  toggleHud: () => set((s) => ({ hudVisible: !s.hudVisible })),
  triggerBlink: () => set((s) => ({ blinkSeq: s.blinkSeq + 1 })),
  markDisposed: () => set({ disposed: true }),
  updateHudMetrics: (hudDrawCalls, hudTris, hudFps, hudVramMiB, hudBackend) =>
    set({ hudDrawCalls, hudTris, hudFps, hudVramMiB, hudBackend }),
}));
