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
  | 'FACE_PROFILE_L'
  | 'FACE_PROFILE_R'
  | 'FACE_MACRO_EYE'
  | 'FACE_MACRO_EYE_JAW'
  | 'FACE_MACRO_JAW_NECK'
  | 'FACE_SMILE_BLINK'
  | 'GAIT_SIDE'
  | 'GAIT_FRONT'
  | 'GAIT_BACK'
  | 'GAIT_3Q'
  | 'WALK_STRIDE_BURST';

export type CameraPresetId = ShopCameraPresetId | CharacterCameraPresetId;
export type AnimStateName = 'idle' | 'walk' | 'talk' | 'run';
export type GaitClipName = 'walk' | 'run' | 'idle';
export type WalkBurstPhase = 'start' | 'mid-stance' | 'stop-pivot';

export interface EyeTuneParams {
  radius: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  opacity: number;
}

export interface GaitPoseResult {
  clip: GaitClipName;
  normalizedPhase: number;
  animTimeSec: number;
  leftFootY: number;
  rightFootY: number;
  minFootY: number;
  leftFootGrounded: boolean;
  rightFootGrounded: boolean;
  groundOffsetApplied: number;
  source: 'builtin' | 'run_sophia' | 'run_glb' | 'procedural-fallback';
}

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

export interface LayoutFixture {
  id: string;
  zone: string;
  file: string;
  position: [number, number, number];
  rotationYDeg: number;
  scale: number;
  footprintM?: [number, number];
  heightM?: number;
  enabledInBakeoff?: boolean;
}

export interface LayoutCharacterSlot {
  id: string;
  slotRole: string;
  file: string;
  position: [number, number, number];
  rotationYDeg: number;
  lookAtTarget?: [number, number, number];
}

export interface LayoutCameraDef {
  position: [number, number, number];
  target: [number, number, number];
  fovDeg: number;
  mobileFovDeg?: number;
}

export interface BenchLayout {
  shell: {
    file: string;
    position: [number, number, number];
    rotationYDeg: number;
    scale: number;
    bakedAnchors?: Record<string, { center: [number, number, number]; min: [number, number, number]; max: [number, number, number] }>;
  };
  fixtures: LayoutFixture[];
  characters: LayoutCharacterSlot[];
  cameras: Record<string, LayoutCameraDef>;
}

export interface UnifiedRenderer {
  domElement: HTMLCanvasElement;
  backend: 'webgpu' | 'webgl2';
  raw: {
    setSize(w: number, h: number, updateStyle?: boolean): void;
    setPixelRatio(dpr: number): void;
    setAnimationLoop(fn: ((time: number) => void) | null): void;
    render(scene: unknown, camera: unknown): void;
    dispose(): void;
    shadowMap: { enabled: boolean; type: number; autoUpdate?: boolean; needsUpdate?: boolean };
    toneMapping: number;
    toneMappingExposure: number;
    info: {
      autoReset: boolean;
      reset(): void;
      render: { calls: number; triangles: number; drawCalls?: number };
      memory: { textures: number; geometries: number; total?: number };
      programs?: unknown[] | null;
    };
  };
}

declare global {
  interface Window {
    __FLEUR_BENCH__?: FleurBenchAPI;
  }
}
