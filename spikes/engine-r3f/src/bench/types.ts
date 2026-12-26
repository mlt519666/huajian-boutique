export type EngineId = 'three-ecs' | 'babylon-9' | 'r3f-v9';
export type BenchMode = 'parity' | 'enhanced';

export type ShopCameraPresetId =
  | 'CAM_OVERVIEW'
  | 'CAM_BOUTIQUE_MERCH'
  | 'CAM_HERO_MEDIUM'
  | 'CAM_PORTRAIT_MOBILE';

export type CharacterCameraPresetId =
  | 'FACE_FRONT'
  | 'FACE_3Q_LEFT'
  | 'FACE_3Q_RIGHT'
  | 'FACE_PROFILE'
  | 'FACE_MACRO_EYE_JAW'
  | 'WALK_STRIDE_BURST';

export type CameraPresetId = ShopCameraPresetId | CharacterCameraPresetId;

export interface AssetTimingEntry {
  id: string;
  stage: 1 | 2 | 3;
  transferBytes: number;
  fetchMs: number;
  decodeMs: number;
  gpuUploadMs: number;
  status: 'ok' | 'error';
}

export interface LoadWaterfall {
  t0_navStartMs: number;
  t1_shellVisibleMs: number | null;
  t2_firstDrawMs: number | null;
  t3_firstInteractiveMs: number | null;
  t4_heroReadyMs: number | null;
  t5_fullReadyMs: number | null;
  jsBundleTransferKB: number | null;
  entries: AssetTimingEntry[];
}

export interface FramePerfSnapshot {
  sampleWindowSec: number;
  frameCount: number;
  avgFps: number;
  p1LowFps: number;
  p01LowFps: number;
  frameTimeP50Ms: number;
  frameTimeP95Ms: number;
  frameTimeP99Ms: number;
  jankCountOver50ms: number;
  gpuFrameTimeMs: number | null;
  jsHeapUsedMB: number | null;
  jsHeapDeltaMB: number | null;
}

export interface RenderCostSnapshot {
  drawCalls: number;
  triangles: number;
  texturesCount: number;
  geometriesCount: number;
  programsOrPipelinesCount: number;
  estimatedVramMB: number;
  activeAnimations: number;
  crowdCount: number;
  vramSource: 'engine-estimate' | 'GMAN_webgl_memory' | 'webgpu-memory';
}

export interface BenchErrorLog {
  consoleErrors: string[];
  shaderCompileErrors: string[];
  contextLostCount: number;
  warnings: string[];
}

export interface WalkBurstResult {
  frameIndex: 0 | 1 | 2;
  animTimeSec: number;
  leftFootGrounded: boolean;
  rightFootGrounded: boolean;
}

export interface FleurBenchAPI {
  readonly schemaVersion: '1.0.0';
  readonly engineId: EngineId;
  readonly engineVersion: string;
  readonly mode: BenchMode;
  getBackend(): 'webgpu' | 'webgl2' | 'unknown';
  getLoadWaterfall(): LoadWaterfall;
  getRenderCost(): RenderCostSnapshot;
  getErrors(): BenchErrorLog;
  waitForStage(stage: 1 | 2 | 3, timeoutMs?: number): Promise<boolean>;
  waitFrames(count: number): Promise<void>;
  resetCounters(): void;
  setCamera(presetId: CameraPresetId): Promise<void>;
  setCharacter(charId: string): Promise<void>;
  setWalkBurstPhase(phase: 'start' | 'mid-stance' | 'stop-pivot'): Promise<WalkBurstResult>;
  setAnimationState(state: 'idle' | 'walk' | 'talk', freezeAtSec?: number | null): void;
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
  runPerfCapture(durationSec?: number, mode?: 'static' | 'orbit_tour'): Promise<FramePerfSnapshot>;
  dumpReport(): {
    schemaVersion: '1.0.0';
    engineId: EngineId;
    engineVersion: string;
    backend: 'webgpu' | 'webgl2' | 'unknown';
    mode: BenchMode;
    userAgent: string;
    dpr: number;
    viewport: [number, number];
    waterfall: LoadWaterfall;
    renderCost: RenderCostSnapshot;
    perf: FramePerfSnapshot | null;
    errors: BenchErrorLog;
  };
  disposeAll(): Promise<void>;
  getResidualResources(): {
    textures: number;
    geometries: number;
    materialsOrPipelines: number;
    note: string;
  };
}

export type AnimState = 'idle' | 'walk' | 'talk';
export type WalkBurstPhase = 'start' | 'mid-stance' | 'stop-pivot';

export interface FixturePlacement {
  id: string;
  file: string;
  position: [number, number, number];
  rotationYDeg: number;
  scale: number;
  enabledInBakeoff: boolean;
}

export interface CharacterSpec {
  id: string;
  aliases: string[];
  file: string;
  label: string;
  position: [number, number, number];
  rotationYDeg: number;
  usesExternalAnims: boolean;
  defaultScale?: number;
}

declare global {
  interface Window {
    __FLEUR_BENCH__?: FleurBenchAPI;
  }
}
