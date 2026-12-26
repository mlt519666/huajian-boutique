import { Engine } from '@babylonjs/core/Engines/engine';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import {
  BenchController,
  computeCharacterCamera,
  isCharacterPreset,
  SHOP_CAMERA_PRESETS,
} from './bench/api';
import type { BenchMode, CameraPresetId } from './bench/types';
import { CharacterManager } from './scene/characters';
import { createCameraRig, type CameraRig } from './scene/controls';
import { ENABLED_FIXTURES, GARMENT_PLACEMENTS, SHELL_ASSET } from './scene/layout';
import { setupSchemeALighting, type LightRig } from './scene/lights';
import { AssetRegistry } from './scene/loader';

const DEG_TO_RAD = Math.PI / 180;

const params = new URLSearchParams(window.location.search);
const mode: BenchMode = params.get('mode') === 'enhanced' ? 'enhanced' : 'parity';
const requestedBackend = params.get('backend') === 'webgpu' ? 'webgpu' : 'webgl2';
const requestedChar = params.get('char');

const canvas = document.getElementById('render-canvas') as HTMLCanvasElement;
const hudTl = document.getElementById('hud-tl') as HTMLElement;
const hudBr = document.getElementById('hud-br') as HTMLElement;

let engine: AbstractEngine | null = null;
let scene: Scene | null = null;
let backend: 'webgpu' | 'webgl2' | 'unknown' = 'unknown';
let cameraRig: CameraRig | null = null;
let lightRig: LightRig | null = null;
let registry: AssetRegistry | null = null;
let charManager: CharacterManager | null = null;
let activeGarmentNodes: TransformNode[] = [];
let garmentSwapIndex = 0;
let paused = false;
let hudVisible = true;
let phaseLabel = 'BOOT';
let firstDrawDispatched = false;
let disposed = false;

const bench = new BenchController(mode, {
  getEngine: () => engine,
  getScene: () => scene,
  getBackend: () => backend,
  getEntries: () => registry?.getEntries() ?? [],
  applyCameraPreset: (presetId: CameraPresetId) => {
    if (!cameraRig) return;
    if (isCharacterPreset(presetId)) {
      lightRig?.setCharacterExamLighting(true);
      const anchors = charManager?.getActiveCameraAnchors();
      if (anchors) {
        const spec = computeCharacterCamera(presetId, anchors.root, anchors.head, anchors.yawRad);
        cameraRig.applySpecImmediate(spec);
      }
    } else {
      lightRig?.setCharacterExamLighting(false);
      cameraRig.applySpecImmediate(SHOP_CAMERA_PRESETS[presetId]);
    }
  },
  setOrbitTourAngle: (phaseRad: number) => {
    cameraRig?.setOrbitTourAngle(phaseRad);
  },
  setCharacter: (charId: string) => charManager?.setActiveCharacter(charId) ?? false,
  setWalkBurstPhase: (phase) =>
    charManager?.setWalkBurstPhase(phase) ?? {
      frameIndex: 0,
      animTimeSec: 0,
      leftFootGrounded: true,
      rightFootGrounded: true,
    },
  setAnimationState: (state, freezeAtSec) => {
    charManager?.setAnimationState(state, freezeAtSec);
  },
  setCrowdCount: (count) => {
    charManager?.setCrowdCount(count);
  },
  getActiveAnimationCount: () => charManager?.getActiveAnimationCount() ?? 0,
  getCrowdCount: () => charManager?.getCrowdCount() ?? 0,
  setPaused: (p) => {
    paused = p;
    charManager?.setPaused(p);
  },
  triggerBlinkAndGaze: () => {
    charManager?.triggerBlinkAndGaze();
  },
  swapGarmentCycle: async () => {
    await cycleGarmentSwap();
  },
  toggleHud: () => {
    hudVisible = !hudVisible;
    hudTl.classList.toggle('hud-hidden', !hudVisible);
    hudBr.classList.toggle('hud-hidden', !hudVisible);
  },
  flushUnusedResources: () => {
    if (!scene || scene.isDisposed) return;
    // Never sweep `scene.textures` blindly: Babylon stores active Skeleton._transformMatrixTexture
    // (RawTexture) and MorphTargetManager arrays there with no material.hasTexture() reference.
    scene.cleanCachedTextureBuffer();
  },
  disposeSceneAndEngine: async () => {
    disposed = true;
    engine?.stopRenderLoop();
    for (const node of activeGarmentNodes) {
      node.dispose(false, true);
    }
    activeGarmentNodes = [];
    charManager?.dispose();
    charManager = null;
    lightRig?.dispose();
    lightRig = null;
    cameraRig?.dispose();
    cameraRig = null;
    registry?.disposeAll();
    registry = null;
    scene?.dispose();
    scene = null;
    engine?.dispose();
    engine = null;
  },
});

// Mount window.__FLEUR_BENCH__ synchronously at earliest startup.
bench.mount();
bench.waterfall.t1_shellVisibleMs = Number(performance.now().toFixed(2));
hudTl.textContent = `BABYLON ${Engine.Version} · ${mode.toUpperCase()} · ${phaseLabel}`;

async function createEngine(): Promise<{ engine: AbstractEngine; backend: 'webgpu' | 'webgl2' }> {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  if (requestedBackend === 'webgpu' && 'gpu' in navigator) {
    try {
      const [{ WebGPUEngine }] = await Promise.all([
        import('@babylonjs/core/Engines/webgpuEngine'),
        import('@babylonjs/core/Engines/WebGPU/Extensions/engine.query'),
      ]);
      const gpuEngine = new WebGPUEngine(canvas, { antialias: true, adaptToDeviceRatio: true });
      await gpuEngine.initAsync();
      gpuEngine.setHardwareScalingLevel(1 / dpr);
      return { engine: gpuEngine, backend: 'webgpu' };
    } catch (err) {
      bench.recordWarning(`[engine] WebGPU fallback to WebGL2: ${String(err)}`);
    }
  }

  const glEngine = new Engine(canvas, true, {
    preserveDrawingBuffer: true,
    stencil: true,
    antialias: true,
    powerPreference: 'high-performance',
    adaptToDeviceRatio: false,
  });
  glEngine.setHardwareScalingLevel(1 / dpr);
  glEngine.onContextLostObservable.add(() => {
    bench.errors.contextLostCount += 1;
  });
  return { engine: glEngine, backend: 'webgl2' };
}

async function cycleGarmentSwap(): Promise<void> {
  if (!registry || !scene || scene.isDisposed) return;
  const spec = GARMENT_PLACEMENTS[garmentSwapIndex % GARMENT_PLACEMENTS.length];
  garmentSwapIndex += 1;
  const tempContainer = await registry.loadGlb(
    `swap_${spec.id}_${garmentSwapIndex}`,
    spec.file,
    3,
    true
  );
  if (!tempContainer) return;
  const root = tempContainer.rootNodes[0] as TransformNode | undefined;
  if (root) {
    root.rotationQuaternion = null;
    root.position.set(spec.position[0] + 0.04, spec.position[1], spec.position[2]);
    root.rotation.set(0, spec.rotationYDeg * DEG_TO_RAD, 0);
  }
  await bench.waitFrames(2);
  tempContainer.dispose();
}

function updateHud(fps: number): void {
  if (!hudVisible || disposed) return;
  const cost = bench.getRenderCost();
  hudTl.textContent = `BABYLON ${Engine.Version} · ${backend.toUpperCase()} · ${mode.toUpperCase()} · ${phaseLabel}`;
  hudBr.textContent = `FPS ${fps.toFixed(0)} · DC ${cost.drawCalls} · TRI ${(cost.triangles / 1000).toFixed(1)}K · VRAM ${cost.estimatedVramMB.toFixed(1)}M`;
}

async function boot(): Promise<void> {
  const created = await createEngine();
  engine = created.engine;
  backend = created.backend;

  scene = new Scene(engine, {
    useGeometryUniqueIdsMap: true,
    useMaterialMeshMap: true,
  });
  // Native right-handed Y-up coordinate system matching Three.js & layout-f1-bench.json 1:1.
  scene.useRightHandedSystem = true;
  scene.skipPointerMovePicking = true;

  bench.attachInstrumentation(engine, scene);
  cameraRig = createCameraRig(scene, canvas);
  lightRig = await setupSchemeALighting(engine, scene, mode);
  registry = new AssetRegistry(scene, (msg) => bench.recordError(msg));
  charManager = new CharacterManager(scene, registry, lightRig);

  let hudAccum = 0;
  engine.runRenderLoop(() => {
    if (disposed || !scene || scene.isDisposed || !engine) return;
    const dtSec = Math.min(engine.getDeltaTime() / 1000, 0.1);
    if (!paused) {
      charManager?.update(dtSec);
    }
    scene.render();
    hudAccum += dtSec;
    if (hudAccum >= 0.25) {
      hudAccum = 0;
      updateHud(engine.getFps());
    }
  });

  window.addEventListener('resize', () => {
    if (!disposed && engine) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      engine.setHardwareScalingLevel(1 / dpr);
      engine.resize();
    }
  });

  // ── Phase 1: 1F Architectural Shell → first-draw event ───────────────────
  phaseLabel = 'P1 SHELL';
  const shell = await registry.loadGlb(SHELL_ASSET.id, SHELL_ASSET.file, 1, true);
  if (shell) {
    const root = shell.rootNodes[0] as TransformNode | undefined;
    if (root) {
      root.rotationQuaternion = null;
      root.position.set(SHELL_ASSET.position[0], SHELL_ASSET.position[1], SHELL_ASSET.position[2]);
      root.rotation.set(0, SHELL_ASSET.rotationYDeg * DEG_TO_RAD, 0);
      root.freezeWorldMatrix();
    }
    for (const mesh of shell.meshes) {
      // Interior shell receives soft sunlight shadows but must not cast its roof onto the floor.
      mesh.receiveShadows = true;
      mesh.freezeWorldMatrix();
    }
  }
  await bench.waitFrames(1);
  if (!firstDrawDispatched) {
    firstDrawDispatched = true;
    const now = Number(performance.now().toFixed(2));
    bench.waterfall.t2_firstDrawMs = now;
    bench.waterfall.t3_firstInteractiveMs = now;
    window.dispatchEvent(new CustomEvent('fleur:first-draw'));
  }
  bench.markStage(1);

  // ── Phase 2: Enabled 1F Fixtures + Hero PK Characters + Animations ───────
  phaseLabel = 'P2 HERO';
  await Promise.all(
    ENABLED_FIXTURES.map(async (fx) => {
      const c = await registry!.loadGlb(fx.id, fx.file, 2, true);
      if (!c) return;
      const root = c.rootNodes[0] as TransformNode | undefined;
      if (root) {
        root.rotationQuaternion = null;
        root.position.set(fx.position[0], fx.position[1], fx.position[2]);
        root.rotation.set(0, fx.rotationYDeg * DEG_TO_RAD, 0);
        root.scaling.setAll(fx.scale);
      }
      const isRug = fx.id.includes('rug');
      for (const mesh of c.meshes) {
        mesh.receiveShadows = true;
        if (!isRug) lightRig!.addShadowCaster(mesh);
        mesh.freezeWorldMatrix();
      }
    })
  );

  await charManager.loadPhase2();
  if (requestedChar) {
    charManager.setActiveCharacter(requestedChar);
  }
  bench.waterfall.t4_heroReadyMs = Number(performance.now().toFixed(2));
  bench.markStage(2);

  // ── Phase 3: Staggered secondary garment prototypes ──────────────────────
  phaseLabel = 'P3 GARMENTS';
  for (const g of GARMENT_PLACEMENTS) {
    if (disposed) break;
    const c = await registry.loadGlb(g.id, g.file, 3, true);
    if (c) {
      const root = c.rootNodes[0] as TransformNode | undefined;
      if (root) {
        root.rotationQuaternion = null;
        root.position.set(g.position[0], g.position[1], g.position[2]);
        root.rotation.set(0, g.rotationYDeg * DEG_TO_RAD, 0);
        root.scaling.setAll(g.scale);
        activeGarmentNodes.push(root);
      }
      for (const mesh of c.meshes) {
        mesh.receiveShadows = true;
        lightRig.addShadowCaster(mesh);
      }
    }
    await bench.waitFrames(1);
  }
  phaseLabel = 'READY';
  bench.waterfall.t5_fullReadyMs = Number(performance.now().toFixed(2));
  bench.markStage(3);
  updateHud(engine.getFps());
}

boot().catch((err) => {
  bench.recordError(`[boot] fatal: ${String(err)}`);
  hudTl.textContent = `BABYLON ${Engine.Version} · ERROR`;
  console.error(err);
});
