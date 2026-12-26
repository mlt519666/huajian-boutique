/**
 * apps/fleur-1f/src/main.ts — 《人靠衣装 · FLEUR》1F 圣日耳曼静奢精品店可玩垂直切片主入口
 */
import * as THREE from 'three';
import './ui/tokens.css';

import { getFoleyEngine } from './audio/foleyEngine.ts';
import { CharacterManager, type CharRenderMode } from './character/characterManager.ts';
import type { QualityTier } from './character/meshCharacter.ts';
import {
  createFleurRenderer,
  createFleurSceneShell,
  setupFleurLighting,
} from './engine/index.ts';
import { CustomerAIController } from './gameplay/customerAI.ts';
import { FleurGameLoop, VIP_MICRO_DIALOGUES } from './gameplay/gameLoop.ts';
import { MultiplayerPreviewBridge } from './gameplay/multiplayerBridge.ts';
import {
  buildLinenCanvasTextureSet,
  createFloralStampStroke,
  encodeAndVerifyPrintDesign,
  renderPrintToCanvas,
} from './gameplay/printStudioBridge.ts';
import { CameraRig, type CameraPreset } from './locomotion/cameraRig.ts';
import { ColliderDebugOverlay, shouldEnableColliderDebugFromUrl } from './locomotion/colliderDebug.ts';
import { getActiveTriggerZones, isInsideObstacle, PLAYER_CAPSULE_RADIUS } from './locomotion/colliders.ts';
import { FootIKController } from './locomotion/footIK.ts';
import { GaitController } from './locomotion/gaitController.ts';
import { FleurHud, type ContextAction } from './ui/hud.ts';
import { LedgerDrawer, type LedgerSnapshot, type RewardedAdId } from './ui/ledgerDrawer.ts';
import { NarrativeCards } from './ui/narrativeCards.ts';
import { PrintCanvasModal } from './ui/printCanvasModal.ts';
import { installDebugBridge, type CustomCameraOverride } from './debugBridge.ts';

function parseUrlConfig(): { charMode: CharRenderMode; tier: QualityTier; debugColliders: boolean } {
  const sp = new URLSearchParams(window.location.search);
  const cmRaw = (sp.get('charMode') ?? 'mesh').toLowerCase();
  const charMode: CharRenderMode = cmRaw === '3dgs' || cmRaw === 'gs' ? '3dgs' : 'mesh';
  const tierRaw = (sp.get('tier') ?? '').toLowerCase();
  const tier: QualityTier =
    tierRaw === 'mobile' || tierRaw === 'mobile_64mb'
      ? 'mobile_64mb'
      : tierRaw === 'cinema'
        ? 'cinema'
        : window.innerWidth <= 520
          ? 'mobile_64mb'
          : 'cinema';
  return { charMode, tier, debugColliders: shouldEnableColliderDebugFromUrl() };
}

async function bootstrap(): Promise<void> {
  const cfg = parseUrlConfig();
  const canvas = document.getElementById('fleur-canvas') as HTMLCanvasElement;
  const uiRoot = document.getElementById('ui-root') as HTMLElement;

  const foley = getFoleyEngine();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, window.innerWidth / Math.max(1, window.innerHeight), 0.05, 80);
  const rendererCtx = createFleurRenderer({
    canvas,
    quality: cfg.tier,
    onContextLost: () => console.warn('[FLEUR] WebGL2 context lost'),
    onContextRestored: () => console.info('[FLEUR] WebGL2 context restored'),
  });
  const lights = setupFleurLighting(scene, rendererCtx.renderer, cfg.tier);
  const shell = await createFleurSceneShell({ scene });
  await shell.loadShell();
  await shell.loadFixtures();
  await shell.loadRackGarments();

  const seedStroke = createFloralStampStroke(0.5, 0.45, 0.12, 3, 3);
  const printTexSet = buildLinenCanvasTextureSet({
    version: 1,
    garmentBaseHash: 0,
    paletteHex: ['#fff0ca', '#e1a83e', '#9c302d', '#145a4c', '#242834'],
    strokes: [seedStroke],
    totalPoints: seedStroke.points.length,
  });
  shell.applyPrintTexture(printTexSet.colorMap);

  const gait = new GaitController(0.0, 1.45, 0);
  const cameraRig = new CameraRig(camera);
  const colliderDebug = new ColliderDebugOverlay(gait.navGrid, cfg.debugColliders);
  scene.add(colliderDebug.group);

  const characters = await CharacterManager.create({
    scene,
    initialMode: cfg.charMode,
    qualityTier: cfg.tier,
    guestCount: 4,
  });

  let maxFootSlip = 0;
  let minFootY = 999;
  let maxPenetrations = 0;
  let footIK: FootIKController | null = null;

  const bindPlayerIK = (): void => {
    const root = characters.getPlayerRoot();
    if (!root) return;
    footIK = new FootIKController(root, {
      onFootstep: (_side, surface, isSprint) => {
        foley.playFootstep({ surface, sprint: isSprint });
      },
    });
  };
  bindPlayerIK();

  const gameLoop = new FleurGameLoop(undefined, { skipNoviceQuietWindow: true });
  await gameLoop.initStorage();

  const customerAI = new CustomerAIController({
    findPath: (from, to) => gait.navGrid.findPath(from.x, from.z, to.x, to.z),
    onEvent: (ev) => {
      if (ev.type === 'arrived_queue' && ev.agent.isVip && ev.agent.vipId) {
        const d = VIP_MICRO_DIALOGUES[ev.agent.vipId];
        if (d) narrative.showDialogue({ speaker: d.name, text: d.lines[0] ?? '' });
      }
    },
  });
  customerAI.seedInitialGuests(4);

  const multiplayer = new MultiplayerPreviewBridge();
  const adRemaining: Record<RewardedAdId, number> = {
    AD_RESTOCK_EXPRESS: 3,
    AD_DAILY_GRANT: 2,
    AD_VIP_INVITE: 2,
    AD_PRINT_YARN: 1,
  };

  const buildLedgerSnapshot = (): LedgerSnapshot => {
    const s = gameLoop.getSnapshot();
    const minutes = Math.floor(s.simTimeSec / 60) % 60;
    const hours = 10 + (Math.floor(s.simTimeSec / 3600) % 10);
    return {
      timeText: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
      cash: s.cash,
      salesCount: Math.max(1, s.signatureCount + Math.floor(s.fame / 15)),
      revenue: s.cash,
      breathingBonus: Math.round(Math.max(0, s.breathingMultiplier - 1) * 280),
      cost: 180,
      rent: 120,
      wage: s.hasClaire ? 90 : 0,
      lowStockItems: [
        { skuId: 'sku_shirt_ivory', name: '象牙真丝衬衫', stock: 3, capacity: 8, restockCost: 85 },
        { skuId: 'sku_coat_charcoal', name: '炭灰长款大衣', stock: 2, capacity: 6, restockCost: 140 },
      ],
      claireHired: s.hasClaire,
      visitorShadowOn: multiplayer.isEnabled(),
      muted: foley.isMuted(),
      charMode: characters.getActiveMode() === '3dgs' ? 'gs' : 'mesh',
      tier: rendererCtx.getStats().quality === 'mobile_64mb' ? 'mobile' : 'cinema',
      showColliders: colliderDebug.isVisible(),
      adRemaining: { ...adRemaining },
    };
  };

  const narrative = new NarrativeCards(uiRoot);
  const printModal = new PrintCanvasModal({
    parent: uiRoot,
    onApply: (encoded, name, previewCanvas) => {
      const tex = new THREE.CanvasTexture(previewCanvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false;
      tex.needsUpdate = true;
      shell.applyPrintTexture(tex);
      gameLoop.applyPrintDesign(encoded, name);
      foley.playFabric({ kind: 'silk' });
      narrative.showDialogue({ speaker: '工坊', text: `「${name || '原创印花'}」已挂上北墙样衣架。` });
      syncUi();
    },
  });

  const applyDemoPrint = (name: string): void => {
    const stroke = createFloralStampStroke(0.5, 0.45, 0.14, 3, 4);
    const res = encodeAndVerifyPrintDesign({
      baseSkuId: 'sku_shirt_ivory',
      paletteHex: ['#fff0ca', '#e1a83e', '#9c302d', '#145a4c', '#242834'],
      strokes: [stroke],
    });
    if (res.ok) {
      const canvasEl = document.createElement('canvas');
      canvasEl.width = 512;
      canvasEl.height = 512;
      const ctx2d = canvasEl.getContext('2d');
      if (ctx2d) {
        renderPrintToCanvas(ctx2d, res.bundle.decoded);
        const tex = new THREE.CanvasTexture(canvasEl);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.flipY = false;
        tex.needsUpdate = true;
        shell.applyPrintTexture(tex);
      }
      gameLoop.applyPrintDesign(res.bundle.encodedB64Url, name);
    }
  };

  const setCharModeAndSync = async (mode: CharRenderMode): Promise<boolean> => {
    const ok = await characters.setCharMode(mode);
    bindPlayerIK();
    syncUi();
    return ok;
  };

  const setQualityTierAndSync = async (tier: QualityTier): Promise<void> => {
    rendererCtx.setQuality(tier);
    await characters.setQualityTier(tier);
    bindPlayerIK();
    syncUi();
  };

  let cameraOverride: CustomCameraOverride | null = null;
  const syncLightingToPreset = (p: CameraPreset): void => {
    if (p === 'follow') lights.setPreset('boutique');
    else lights.setPreset('portrait_studio', new THREE.Vector3(gait.x, 1.48, gait.z));
  };

  const ledger = new LedgerDrawer(uiRoot, buildLedgerSnapshot(), {
    onClose: () => hud.setDrawerOpen(false),
    onToggleMute: (m) => foley.setMuted(m),
    onChangeCharMode: (mode) => { void setCharModeAndSync(mode === 'gs' ? '3dgs' : 'mesh'); },
    onChangeTier: (tier) => { void setQualityTierAndSync(tier === 'mobile' ? 'mobile_64mb' : 'cinema'); },
    onToggleColliders: (show) => { colliderDebug.setVisible(show); syncUi(); },
    onCycleCloseup: () => {
      cameraOverride = null;
      const next = cameraRig.cyclePreset();
      syncLightingToPreset(next);
      hud.setInspectMode(next !== 'follow');
      ledger.close();
    },
    onEnterInspect: () => {
      cameraOverride = null;
      cameraRig.setPreset('face_front');
      cameraRig.setCleanInspectMode(true);
      lights.setPreset('portrait_studio', new THREE.Vector3(gait.x, 1.48, gait.z));
      hud.setInspectMode(true);
      ledger.close();
    },
    onOpenPrintStudio: () => { ledger.close(); printModal.open(); foley.playPaper(); },
    onRestockSku: (skuId) => { gameLoop.restockRack(skuId); foley.playFabric(); syncUi(); },
    onHireClaire: () => { gameLoop.hireClerk(); foley.playChime(); syncUi(); },
    onToggleVisitorShadow: (on) => { multiplayer.setFriendShadowEnabled(on); syncUi(); },
    onTriggerReceipt: () => {
      ledger.close();
      const s = gameLoop.getSnapshot();
      const rev = 840;
      const bonus = Math.round(rev * 0.477);
      const cost = 360;
      const wage = s.hasClaire ? 90 : 0;
      const rent = 120;
      narrative.showReceipt({ day: s.day, salesCount: 3, revenue: rev, breathingBonus: bonus, cost, wage, rent, net: rev + bonus - cost - wage - rent });
      foley.playWaxSeal();
    },
    onTriggerAd: async (adId) => {
      const outcome = await gameLoop.invokeAdSlot(adId);
      if (outcome.rewarded) {
        adRemaining[adId] = Math.max(0, adRemaining[adId] - 1);
        foley.playChime();
      }
      narrative.showDialogue({ speaker: '沙龙', text: outcome.note.slice(0, 28) });
      syncUi();
    },
  });

  let joyVec = { x: 0, y: 0 };
  const hud = new FleurHud({
    parent: uiRoot,
    initialCash: gameLoop.getSnapshot().cash,
    onOpenLedger: () => { foley.playPaper(); ledger.update(buildLedgerSnapshot()); ledger.open(); hud.setDrawerOpen(true); },
    onContextAction: (actionId) => {
      if (actionId === 'atelier_design') { printModal.open(); foley.playPaper(); }
      else if (actionId === 'cashier') {
        const res = gameLoop.triggerCheckout();
        if (res.ok) foley.playChime();
        narrative.showDialogue({ speaker: '收银台', text: res.ok ? `成交入账，当前现金 ¥${gameLoop.getSnapshot().cash}` : '暂无人排队结账。' });
        syncUi();
      } else if (actionId === 'fitting_room') {
        cameraOverride = null;
        cameraRig.setPreset('face_front');
        cameraRig.setCleanInspectMode(true);
        hud.setInspectMode(true);
      } else {
        narrative.showDialogue({ speaker: '展架', text: '货品留白充足，顾客停留率提升。' });
      }
    },
    onExitInspect: () => {
      cameraOverride = null;
      cameraRig.setCleanInspectMode(false);
      cameraRig.setPreset('follow');
      lights.setPreset('boutique');
      hud.setInspectMode(false);
    },
    onJoystickMove: (v) => { joyVec = v; },
  });

  const syncUi = (): void => {
    hud.setCash(gameLoop.getSnapshot().cash);
    ledger.update(buildLedgerSnapshot());
  };

  const keys = new Set<string>();
  let syntheticInput: { forward: number; right: number; sprint: boolean } | null = null;
  let rightDragging = false;
  let lastPtrX = 0;
  let lastPtrY = 0;
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  window.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const k = e.key.toLowerCase();
    keys.add(k);
    if (k === 'v') {
      cameraOverride = null;
      const next = cameraRig.cyclePreset();
      syncLightingToPreset(next);
      hud.setInspectMode(next !== 'follow');
    } else if (k === 'c') {
      colliderDebug.toggle();
      syncUi();
    } else if (k === 'e') {
      const zones = getActiveTriggerZones(gait.x, gait.z);
      if (zones[0]) {
        const id = zones[0].id;
        if (id === 'atelier_design') { printModal.open(); foley.playPaper(); }
        else if (id === 'cashier') { const res = gameLoop.triggerCheckout(); if (res.ok) foley.playChime(); syncUi(); }
      }
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 2) {
      rightDragging = true;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
    } else if (e.button === 0 && !cameraRig.isCleanInspectMode()) {
      const ndc = new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hit = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(groundPlane, hit)) {
        cameraOverride = null;
        if (cameraRig.getPreset() !== 'follow') { cameraRig.setPreset('follow'); lights.setPreset('boutique'); hud.setInspectMode(false); }
        gait.setMoveTarget(hit.x, hit.z);
      }
    }
  });
  window.addEventListener('pointermove', (e) => {
    if (!rightDragging) return;
    cameraOverride = null;
    cameraRig.addOrbitDelta(e.clientX - lastPtrX, e.clientY - lastPtrY);
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;
  });
  window.addEventListener('pointerup', () => { rightDragging = false; });
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.updateProjectionMatrix();
    rendererCtx.resize(window.innerWidth, window.innerHeight);
  });

  let fpsSmoothed = 60;
  let lastCash = gameLoop.getSnapshot().cash;

  const step = (dtRaw: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    if (dt > 0) fpsSmoothed = fpsSmoothed * 0.9 + (1 / dt) * 0.1;

    const fwd = syntheticInput ? syntheticInput.forward : ((keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - joyVec.y);
    const rgt = syntheticInput ? syntheticInput.right : ((keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0) + joyVec.x);
    const spr = syntheticInput ? syntheticInput.sprint : keys.has('shift');

    const tel = gait.update(dt, {
      forward: Math.max(-1, Math.min(1, fwd)),
      right: Math.max(-1, Math.min(1, rgt)),
      sprint: spr,
      cameraYawRad: cameraRig.getCameraYawRad(),
      movementLocked: cameraRig.blocksMovement && !syntheticInput,
    });

    if (isInsideObstacle(gait.x, gait.z, PLAYER_CAPSULE_RADIUS - 0.02)) maxPenetrations++;

    const walkW = tel.state === 'walk' ? 1 : tel.state === 'stop' ? 0.35 : 0;
    const runW = tel.state === 'run' ? 1 : 0;
    const idleW = Math.max(0, 1 - walkW - runW);
    characters.setPlayerTransform(gait.x, tel.floorY, gait.z, tel.yaw);
    characters.setPlayerAnimWeights(idleW, walkW, runW, tel.animTimeScale);

    gameLoop.tick(dt);
    customerAI.update(dt);
    characters.syncCustomers(customerAI.getAgents());
    const friendPose = multiplayer.update(dt);
    characters.syncFriendShadow(friendPose);

    if (cameraOverride) {
      camera.fov = cameraOverride.fov;
      camera.position.copy(cameraOverride.pos);
      camera.lookAt(cameraOverride.target);
      camera.updateProjectionMatrix();
    } else {
      cameraRig.update(dt, { x: gait.x, y: tel.floorY, z: gait.z, yawRad: tel.yaw });
    }
    lights.update(dt);
    characters.update(dt, camera, window.innerWidth, window.innerHeight);

    const pRoot = characters.getPlayerRoot();
    if (footIK && pRoot) {
      const ik = footIK.update(dt, pRoot, tel.speed, tel.state === 'run');
      if (ik.footSlipM > maxFootSlip) maxFootSlip = ik.footSlipM;
      if (ik.minFootY < minFootY) minFootY = ik.minFootY;
      gait.setFootMetrics(ik.footSlipM, ik.minFootY);
    }

    colliderDebug.update(gait.x, tel.floorY, gait.z, tel.blockedByCollider, gait.getActivePath());

    const zones = getActiveTriggerZones(gait.x, gait.z);
    const z = zones[0];
    const actionMap: Record<string, ContextAction> = {
      atelier_design: { id: 'atelier_design', label: '原创设计', icon: 'paint-brush', hotkey: 'E' },
      cashier: { id: 'cashier', label: '收银结账', icon: 'shopping-bag', hotkey: 'E' },
      rack_powerwall: { id: 'rack_powerwall', label: '主推陈列', icon: 'sparkle', hotkey: 'E' },
      fitting_room: { id: 'fitting_room', label: '试衣鉴赏', icon: 'camera', hotkey: 'E' },
    };
    hud.setContextAction(z && actionMap[z.id] ? actionMap[z.id]! : null);

    const curCash = gameLoop.getSnapshot().cash;
    if (curCash !== lastCash) {
      lastCash = curCash;
      hud.setCash(curCash);
    }

    rendererCtx.renderFrame(scene, camera);
  };

  window.__fleurStepCallback = step;
  installDebugBridge({
    scene, camera, rendererCtx, lights, characters, gait, cameraRig, colliderDebug,
    gameLoop, customerAI, multiplayer, ledger, printModal, narrative, foley,
    getFps: () => fpsSmoothed,
    getMaxPenetrations: () => maxPenetrations,
    getMaxFootSlip: () => maxFootSlip,
    getMinFootY: () => (minFootY > 100 ? 0 : minFootY),
    resetLocomotionStats: () => { maxFootSlip = 0; minFootY = 999; maxPenetrations = 0; footIK?.reset(); },
    setSyntheticInput: (inp) => { syntheticInput = inp; },
    setCameraOverride: (ov) => { cameraOverride = ov; },
    setCharModeAndSync,
    setQualityTierAndSync,
    applyDemoPrint,
    syncUi,
  });

  step(1 / 60);
  const loop = (): void => {
    rendererCtx.timer.update();
    step(rendererCtx.timer.getDelta());
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

void bootstrap();
