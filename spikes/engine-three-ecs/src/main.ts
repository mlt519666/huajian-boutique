import * as THREE from 'three';
import type {
  BenchErrorLog,
  BenchLayout,
  BenchMode,
  CameraPresetId,
  LoadWaterfall,
  RenderCostSnapshot,
  UnifiedRenderer,
} from './types';
import { EcsWorld } from './ecs/world';
import { AnimationSystem, BlinkAndGazeSystem, ContactShadowSystem, OrbitTourSystem } from './ecs/systems';
import { setupSceneLighting, type SceneLightingRig } from './scene/lights';
import { BenchAssetLoader, disposeObjectSubtree, estimateSceneVramMiB } from './scene/loader';
import {
  createPolishRulerGroup,
  fetchBenchLayout,
  hideShellObstructionsForPolish,
  loadFixturesPhase2,
  loadGarmentsPhase3,
  loadShellPhase1,
  type GarmentCatalogState,
} from './scene/layout';
import { loadCharactersPhase2, type CharacterManager } from './scene/characters';
import { createBoutiqueControls } from './scene/controls';
import { createUnifiedRenderer, getCappedDpr } from './scene/renderer';
import { resolveCameraPreset } from './bench/cameras';
import { getJsBundleTransferKB, mountBenchAPI } from './bench/api';

const params = new URLSearchParams(window.location.search);
const mode: BenchMode = params.get('mode') === 'enhanced' ? 'enhanced' : 'parity';
const preferWebGpu = params.get('backend') === 'webgpu';
const polishMode = params.get('polish') === '1';
const initialChar = params.get('char') ?? (polishMode ? 'sophia_formal' : null);

const canvas = document.getElementById('app-canvas') as HTMLCanvasElement;
const hudTl = document.getElementById('hud-tl') as HTMLElement;
const hudBr = document.getElementById('hud-br') as HTMLElement;

const errors: BenchErrorLog = {
  consoleErrors: [],
  shaderCompileErrors: [],
  contextLostCount: 0,
  warnings: [],
};

const origConsoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  const msg = args.map((a) => String(a)).join(' ');
  errors.consoleErrors.push(msg.slice(0, 400));
  if (/shader|program info log|compile|wgsl/i.test(msg)) {
    errors.shaderCompileErrors.push(msg.slice(0, 400));
  }
  origConsoleError(...args);
};

canvas.addEventListener('webglcontextlost', () => {
  errors.contextLostCount += 1;
});

const waterfall: LoadWaterfall = {
  t0_navStartMs: 0,
  t1_shellVisibleMs: Number(performance.now().toFixed(2)),
  t2_firstDrawMs: null,
  t3_firstInteractiveMs: null,
  t4_heroReadyMs: null,
  t5_fullReadyMs: null,
  jsBundleTransferKB: null,
  entries: [],
};

const stageDone: Record<1 | 2 | 3, boolean> = { 1: false, 2: false, 3: false };
const stageWaiters: Record<1 | 2 | 3, Array<(ok: boolean) => void>> = { 1: [], 2: [], 3: [] };
function resolveStage(stage: 1 | 2 | 3, ok: boolean): void {
  stageDone[stage] = ok;
  const list = stageWaiters[stage];
  stageWaiters[stage] = [];
  for (const fn of list) fn(ok);
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xded9cb);

const camera = new THREE.PerspectiveCamera(
  window.innerWidth < window.innerHeight ? 72 : 58,
  window.innerWidth / Math.max(1, window.innerHeight),
  0.08,
  60,
);
camera.position.set(0, 3.15, 4.65);

const controls = createBoutiqueControls(camera, canvas);
const world = new EcsWorld();
const animSystem = new AnimationSystem();
const blinkSystem = new BlinkAndGazeSystem();
const shadowSystem = new ContactShadowSystem();
const orbitTour = new OrbitTourSystem(camera);
world.addSystem(animSystem);
world.addSystem(blinkSystem);
world.addSystem(shadowSystem);
world.addSystem(orbitTour);

const loader = new BenchAssetLoader();
const timer = new THREE.Timer();
timer.connect(document);

let unified: UnifiedRenderer | null = null;
let envTargetHandle: { dispose(): void } | null = null;
let lighting: SceneLightingRig | null = null;
let layout: BenchLayout | null = null;
let characters: CharacterManager | null = null;
let garments: GarmentCatalogState | null = null;
let polishRuler: THREE.Group | null = null;
let lastFrameTimes: number[] = [];
let frameWaiters: Array<{ remaining: number; resolve: () => void }> = [];
let lastDrawCalls = 0;
let lastTriangles = 0;
let lastHudUpdateMs = 0;
let hudVisible = true;
let disposed = false;
let lastElapsed = 0;
let currentFrameMs = performance.now();
let smoothedFps = 60;
const tmpHeadPos = new THREE.Vector3();
const tmpBasePos = new THREE.Vector3();

function getRenderCost(): RenderCostSnapshot {
  const info = unified?.raw.info;
  const vram = estimateSceneVramMiB(scene, lighting ? [lighting.contactShadowTex] : []);
  return {
    drawCalls: lastDrawCalls,
    triangles: lastTriangles,
    texturesCount: info?.memory.textures ?? 0,
    geometriesCount: info?.memory.geometries ?? 0,
    programsOrPipelinesCount: info?.programs?.length ?? 0,
    estimatedVramMB: vram,
    activeAnimations: world.getActiveAnimationCount(),
    crowdCount: characters?.getCrowdCount() ?? 0,
    vramSource: 'engine-estimate',
  };
}

// Mount window.__FLEUR_BENCH__ synchronously BEFORE any async init/load
mountBenchAPI({
  mode,
  engineVersion: `three@${THREE.REVISION}`,
  getBackend: () => unified?.backend ?? 'unknown',
  getWaterfall: () => ({ ...waterfall, entries: loader.entries.slice() }),
  getRenderCost,
  getErrors: () => ({ consoleErrors: errors.consoleErrors.slice(), shaderCompileErrors: errors.shaderCompileErrors.slice(), contextLostCount: errors.contextLostCount, warnings: errors.warnings.slice() }),
  waitForStage(stage, timeoutMs = 60000) {
    if (stageDone[stage]) return Promise.resolve(true);
    return new Promise((resolve) => {
      const tid = window.setTimeout(() => resolve(false), timeoutMs);
      stageWaiters[stage].push((ok) => {
        window.clearTimeout(tid);
        resolve(ok);
      });
    });
  },
  waitFrames(count) {
    if (count <= 0 || disposed) return Promise.resolve();
    return new Promise((resolve) => {
      frameWaiters.push({ remaining: count, resolve });
    });
  },
  resetCounters() {
    lastFrameTimes = [];
    unified?.raw.info.reset();
  },
  async setCamera(presetId: CameraPresetId) {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const activeCharObj = characters?.getActiveCharacterObject();
    if (characters) {
      characters.getActiveHeadWorldPos(tmpHeadPos);
      if (activeCharObj) activeCharObj.getWorldPosition(tmpBasePos);
      else tmpBasePos.set(-0.85, 0, 0.95);
    } else {
      tmpHeadPos.set(-0.85, 1.54, 0.95);
      tmpBasePos.set(-0.85, 0, 0.95);
    }
    const rotY = activeCharObj?.rotation.y ?? 0.21;
    const pose = resolveCameraPreset(presetId, layout, aspect, tmpHeadPos, tmpBasePos, rotY);
    orbitTour.setActive(false, lastElapsed);
    controls.setPoseImmediate(pose.position, pose.target, pose.fovDeg);
    lighting?.setCharacterAuditMode(pose.isCharacterAudit, pose.focusWorldPos);
    if (characters) {
      if (presetId === 'FACE_SMILE_BLINK') characters.setExpressionOverride(0.45, 0.98);
      else if (presetId.startsWith('FACE_')) characters.setExpressionOverride(0.08, 0.0);
      else characters.setExpressionOverride(null, null);
    }
    await window.__FLEUR_BENCH__?.waitFrames(6);
  },
  async setCharacter(charId: string) {
    if (characters) {
      const ok = characters.setActiveCharacter(charId);
      if (!ok) errors.warnings.push(`Unknown character id: ${charId}`);
    }
    await window.__FLEUR_BENCH__?.waitFrames(2);
  },
  async setWalkBurstPhase(phase) {
    const res = characters?.setWalkBurstPhase(phase) ?? { frameIndex: 0 as const, animTimeSec: 0, leftFootGrounded: true, rightFootGrounded: true };
    await window.__FLEUR_BENCH__?.waitFrames(2);
    return res;
  },
  async setGaitPose(clip, normalizedPhase) {
    if (!characters) {
      return { clip, normalizedPhase, animTimeSec: 0, leftFootY: 0, rightFootY: 0, minFootY: 0, leftFootGrounded: true, rightFootGrounded: true, groundOffsetApplied: 0, source: 'builtin' };
    }
    const res = await characters.setGaitPose(clip, normalizedPhase);
    await window.__FLEUR_BENCH__?.waitFrames(2);
    return res;
  },
  setAnimationState(state, freezeAtSec = null) {
    characters?.setAnimationState(state, freezeAtSec);
  },
  async setCrowdCount(count) {
    characters?.setCrowdCount(count);
    await window.__FLEUR_BENCH__?.waitFrames(4);
  },
  async runAction(action) {
    if (action === 'pause-time') animSystem.setPaused(true);
    else if (action === 'resume-time') animSystem.setPaused(false);
    else if (action === 'trigger-blink-and-gaze') blinkSystem.triggerAll(world);
    else if (action === 'swap-garment-cycle') await garments?.swapCycle();
    else if (action === 'toggle-overlay-hud') {
      hudVisible = !hudVisible;
      hudTl.classList.toggle('hud-hidden', !hudVisible);
      hudBr.classList.toggle('hud-hidden', !hudVisible);
    } else if (action === 'flush-unused-resources') {
      unified?.raw.info.reset();
    }
  },
  setOrbitTour(active) {
    orbitTour.setActive(active, lastElapsed);
    controls.setEnabled(!active);
  },
  getLastFrameTimes: () => lastFrameTimes,
  clearFrameTimes: () => {
    lastFrameTimes = [];
  },
  async disposeAll() {
    disposed = true;
    unified?.raw.setAnimationLoop(null);
    garments?.dispose();
    characters?.dispose();
    world.clear();
    disposeObjectSubtree(scene);
    lighting?.dispose();
    envTargetHandle?.dispose();
    controls.dispose();
    timer.dispose();
    loader.dispose();
    unified?.raw.dispose();
  },
  getResidualResources() {
    const info = unified?.raw.info;
    return {
      textures: info?.memory.textures ?? 0,
      geometries: info?.memory.geometries ?? 0,
      materialsOrPipelines: info?.programs?.length ?? 0,
      note: disposed ? 'post-disposeAll' : 'active',
    };
  },
  getDpr: getCappedDpr,
  getViewport: () => [window.innerWidth, window.innerHeight],
});

function handleResize(): void {
  const w = window.innerWidth;
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  unified?.raw.setPixelRatio(getCappedDpr());
  unified?.raw.setSize(w, h, false);
}
window.addEventListener('resize', handleResize);

function animate(): void {
  if (disposed || !unified) return;
  const now = performance.now();
  const frameMs = now - currentFrameMs;
  currentFrameMs = now;
  if (frameMs > 0 && frameMs < 2000) {
    lastFrameTimes.push(frameMs);
    if (lastFrameTimes.length > 7200) lastFrameTimes.shift();
    smoothedFps = smoothedFps * 0.92 + (1000 / frameMs) * 0.08;
  }

  timer.update();
  const dt = timer.getDelta();
  lastElapsed = timer.getElapsed();

  controls.update(dt);
  world.update(dt, lastElapsed);

  unified.raw.info.reset();
  unified.raw.render(scene, camera);

  lastDrawCalls = unified.raw.info.render.drawCalls ?? unified.raw.info.render.calls;
  lastTriangles = unified.raw.info.render.triangles;

  if (frameWaiters.length > 0) {
    const keep: typeof frameWaiters = [];
    for (const w of frameWaiters) {
      w.remaining -= 1;
      if (w.remaining <= 0) w.resolve();
      else keep.push(w);
    }
    frameWaiters = keep;
  }

  if (hudVisible && now - lastHudUpdateMs > 250) {
    lastHudUpdateMs = now;
    hudBr.textContent = `${Math.round(smoothedFps)} FPS | ${lastDrawCalls} DC | Drag / WASD`;
  }
}

async function boot(): Promise<void> {
  const created = await createUnifiedRenderer(canvas, scene, mode, preferWebGpu, errors);
  unified = created.unified;
  envTargetHandle = created.envTarget;
  const isMobile = window.innerWidth <= 500;
  lighting = setupSceneLighting(scene, null, mode, isMobile);
  hudTl.textContent = `FLEUR | three-ecs r${THREE.REVISION} | ${unified.backend} | ${mode}`;

  unified.raw.setAnimationLoop(animate);

  // Phase 1: shell GLB -> immediate first draw event
  try {
    layout = await fetchBenchLayout();
    const shellRoot = await loadShellPhase1(loader, layout, scene, world, mode);
    if (polishMode) hideShellObstructionsForPolish(shellRoot);
    const ov = layout.cameras?.CAM_OVERVIEW;
    if (ov) {
      controls.setPoseImmediate(
        new THREE.Vector3(...ov.position),
        new THREE.Vector3(...ov.target),
        window.innerWidth < window.innerHeight ? (ov.mobileFovDeg ?? 72) : ov.fovDeg,
      );
    }
    unified.raw.info.reset();
    unified.raw.render(scene, camera);
    const tFirstDraw = Number(performance.now().toFixed(2));
    waterfall.t2_firstDrawMs = tFirstDraw;
    waterfall.t3_firstInteractiveMs = tFirstDraw;
    waterfall.jsBundleTransferKB = getJsBundleTransferKB();
    window.dispatchEvent(new CustomEvent('fleur:first-draw'));
    resolveStage(1, true);
  } catch (err) {
    errors.consoleErrors.push(`Phase 1 failed: ${String(err)}`);
    resolveStage(1, false);
    return;
  }

  // Phase 2: fixtures + characters + animations
  try {
    const [fixtures] = await Promise.all([
      loadFixturesPhase2(loader, layout, scene, world, mode),
      loadCharactersPhase2(loader, layout, scene, world, lighting.contactShadowTex, mode, polishMode).then((cm) => {
        characters = cm;
        if (initialChar) cm.setActiveCharacter(initialChar);
      }),
    ]);
    if (polishMode) {
      scene.background = new THREE.Color(0xefeae0);
      fixtures.group.visible = false;
      polishRuler = createPolishRulerGroup(0, 0.25);
      scene.add(polishRuler);
      characters?.applyPolishStudioStage(initialChar ?? 'sophia_formal');
      if (lighting) {
        lighting.keyLight.shadow.camera.left = -3.5;
        lighting.keyLight.shadow.camera.right = 3.5;
        lighting.keyLight.shadow.camera.top = 3.5;
        lighting.keyLight.shadow.camera.bottom = -3.5;
        lighting.keyLight.shadow.camera.updateProjectionMatrix();
      }
      hudTl.textContent = `FLEUR | three-ecs r${THREE.REVISION} | ${unified.backend} | ${mode} | polish`;
    }
    waterfall.t4_heroReadyMs = Number(performance.now().toFixed(2));
    resolveStage(2, true);

    // Phase 3: staggered garment catalog streaming
    await new Promise<void>((r) => window.setTimeout(r, 40));
    garments = await loadGarmentsPhase3(loader, scene, world, fixtures, mode);
    if (polishMode) garments.group.visible = false;
    waterfall.t5_fullReadyMs = Number(performance.now().toFixed(2));
    waterfall.jsBundleTransferKB = getJsBundleTransferKB();
    resolveStage(3, true);
  } catch (err) {
    errors.consoleErrors.push(`Phase 2/3 failed: ${String(err)}`);
    if (!stageDone[2]) resolveStage(2, false);
    if (!stageDone[3]) resolveStage(3, false);
  }
}

void boot();
