/**
 * debugBridge.ts — Structured automation & QA telemetry handle exposed as `window.__fleurDebug`.
 */
import * as THREE from 'three';
import type { FoleyEngine } from './audio/foleyEngine.ts';
import type { CharacterManager, CharRenderMode } from './character/characterManager.ts';
import type { QualityTier } from './character/meshCharacter.ts';
import type { FleurLightingRig, FleurRendererHandle } from './engine/index.ts';
import type { CustomerAIController } from './gameplay/customerAI.ts';
import type { FleurGameLoop } from './gameplay/gameLoop.ts';
import type { MultiplayerPreviewBridge } from './gameplay/multiplayerBridge.ts';
import type { CameraPreset, CameraRig } from './locomotion/cameraRig.ts';
import type { ColliderDebugOverlay } from './locomotion/colliderDebug.ts';
import { isInsideObstacle, PLAYER_CAPSULE_RADIUS } from './locomotion/colliders.ts';
import type { GaitController } from './locomotion/gaitController.ts';
import type { LedgerDrawer } from './ui/ledgerDrawer.ts';
import type { NarrativeCards } from './ui/narrativeCards.ts';
import type { PrintCanvasModal } from './ui/printCanvasModal.ts';

export interface CustomCameraOverride {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

export interface DebugBridgeDeps {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  rendererCtx: FleurRendererHandle;
  lights: FleurLightingRig;
  characters: CharacterManager;
  gait: GaitController;
  cameraRig: CameraRig;
  colliderDebug: ColliderDebugOverlay;
  gameLoop: FleurGameLoop;
  customerAI: CustomerAIController;
  multiplayer: MultiplayerPreviewBridge;
  ledger: LedgerDrawer;
  printModal: PrintCanvasModal;
  narrative: NarrativeCards;
  foley: FoleyEngine;
  getFps: () => number;
  getMaxPenetrations: () => number;
  getMaxFootSlip: () => number;
  getMinFootY: () => number;
  resetLocomotionStats: () => void;
  setSyntheticInput: (inp: { forward: number; right: number; sprint: boolean } | null) => void;
  setCameraOverride: (ov: CustomCameraOverride | null) => void;
  setCharModeAndSync: (mode: CharRenderMode) => Promise<boolean>;
  setQualityTierAndSync: (tier: QualityTier) => Promise<void>;
  setReticleVisible?: (visible: boolean) => void;
  applyDemoPrint: (name: string) => void;
  syncUi: () => void;
}

export interface FleurDebugHandle {
  ready: boolean;
  getTelemetry: () => Record<string, unknown>;
  setCameraPreset: (preset: CameraPreset | 'walk_side' | 'run_side' | 'overview' | 'cast_02' | 'cast_03' | 'cast_04' | 'room_hero' | 'room_atelier' | 'room_cashier') => void;
  setLightingPreset: (preset: 'boutique' | 'portrait_studio') => void;
  setCharMode: (mode: CharRenderMode) => Promise<boolean>;
  setQualityTier: (tier: QualityTier) => Promise<void>;
  setColliderDebug: (visible: boolean) => void;
  setExpression: (smile: number | null, blink: number | null) => void;
  setPlayerPose: (x: number, z: number, yawRad: number) => void;
  setSyntheticInput: (inp: { forward: number; right: number; sprint: boolean } | null) => void;
  commandPathTo: (x: number, z: number) => { pathLen: number; waypoints: Array<{ x: number; z: number }> };
  resetLocomotionStats: () => void;
  openLedger: () => void;
  closeLedger: () => void;
  openPrintStudio: () => void;
  applyDemoPrint: (name?: string) => void;
  triggerCheckout: () => { ok: boolean; cash: number };
  triggerAdSlot: (slotId: 'AD_RESTOCK_EXPRESS' | 'AD_DAILY_GRANT' | 'AD_VIP_INVITE' | 'AD_PRINT_YARN') => Promise<{ rewarded: boolean; cashDelta: number; note: string }>;
  triggerVipPostcard: () => void;
  toggleFriendShadow: (on: boolean) => void;
  stepFrames: (count: number, dt?: number) => void;
}

declare global {
  interface Window {
    __fleurDebug?: FleurDebugHandle;
    __fleurStepCallback?: (dt: number) => void;
  }
}

export function installDebugBridge(deps: DebugBridgeDeps): FleurDebugHandle {
  const {
    scene, camera, rendererCtx, lights, characters, gait, cameraRig, colliderDebug,
    gameLoop, customerAI, multiplayer, ledger, printModal, narrative, foley,
  } = deps;

  const setCustomShot = (pos: [number, number, number], target: [number, number, number], fov = 32): void => {
    cameraRig.setCleanInspectMode(false);
    cameraRig.setPreset('follow');
    camera.fov = fov;
    camera.position.set(pos[0], pos[1], pos[2]);
    camera.lookAt(target[0], target[1], target[2]);
    camera.updateProjectionMatrix();
    deps.setCameraOverride({
      pos: new THREE.Vector3(pos[0], pos[1], pos[2]),
      target: new THREE.Vector3(target[0], target[1], target[2]),
      fov,
    });
    deps.setReticleVisible?.(false);
  };

  const handle: FleurDebugHandle = {
    ready: true,
    getTelemetry: () => {
      const rStats = rendererCtx.getStats(scene);
      const gTel = gait.getTelemetry();
      const snap = gameLoop.getSnapshot();
      const inside = isInsideObstacle(gait.x, gait.z, PLAYER_CAPSULE_RADIUS - 0.02);
      return {
        fps: Number(deps.getFps().toFixed(1)),
        vramMiB: Number(rStats.vramMiB.toFixed(2)),
        vramSource: rStats.vramSource,
        drawCalls: rStats.drawCalls,
        triangles: rStats.triangles,
        qualityTier: rStats.quality,
        activeCharMode: characters.getActiveMode(),
        activeAssetUri: characters.getActiveAssetUri(),
        splatCount: characters.getSplatCount(),
        playerPos: { x: Number(gait.x.toFixed(3)), y: Number(gait.y.toFixed(3)), z: Number(gait.z.toFixed(3)) },
        gaitState: gTel.state,
        speed: Number(gTel.speed.toFixed(3)),
        yaw: Number(gTel.yaw.toFixed(3)),
        animTimeScale: Number(gTel.animTimeScale.toFixed(3)),
        activePathLen: gTel.activePathLen,
        blockedByCollider: gTel.blockedByCollider,
        insideObstacleNow: inside,
        penetrationsTotal: deps.getMaxPenetrations(),
        maxFootSlipM: Number(deps.getMaxFootSlip().toFixed(4)),
        minFootY: Number(deps.getMinFootY().toFixed(4)),
        cash: snap.cash,
        day: snap.day,
        fame: snap.fame,
        customerCount: customerAI.getAgents().length,
        colliderDebugVisible: colliderDebug.isVisible(),
        audio: foley.getDebugSnapshot(),
        net: multiplayer.getTelemetry(),
      };
    },
    setCameraPreset: (preset) => {
      const px = gait.x;
      const pz = gait.z;
      const yaw = gait.yaw;
      const fwdX = Math.sin(yaw);
      const fwdZ = Math.cos(yaw);
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);

      if (preset === 'overview') {
        setCustomShot([3.95, 3.15, 4.15], [-0.25, 0.35, -1.15], 58);
        lights.setPreset('boutique');
        return;
      }
      if (preset === 'room_hero') {
        setCustomShot([-2.2, 1.55, 3.85], [1.1, 1.15, -2.0], 54);
        lights.setPreset('boutique');
        return;
      }
      if (preset === 'room_atelier') {
        setCustomShot([-0.6, 1.58, 2.55], [4.1, 1.15, -0.35], 50);
        lights.setPreset('boutique');
        return;
      }
      if (preset === 'room_cashier') {
        setCustomShot([-1.85, 1.48, -0.95], [-3.9, 1.25, -4.15], 44);
        lights.setPreset('boutique');
        return;
      }
      if (preset === 'cast_02' || preset === 'cast_03' || preset === 'cast_04') {
        const anchors = characters.getCastAnchors();
        const key = preset === 'cast_02' ? 'kenji' : preset === 'cast_03' ? 'mei' : 'sophia';
        const a = anchors[key];
        if (a) {
          const fx = Math.sin(a.yaw);
          const fz = Math.cos(a.yaw);
          const dist = key === 'sophia' ? 2.25 : key === 'mei' ? 0.78 : 0.92;
          const eyeY = key === 'kenji' ? 1.56 : key === 'sophia' ? 1.05 : 1.34;
          lights.setPreset('portrait_studio', new THREE.Vector3(a.x, eyeY + 0.08, a.z));
          setCustomShot([a.x + fx * dist, eyeY + 0.05, a.z + fz * dist], [a.x, eyeY - 0.04, a.z], key === 'sophia' ? 42 : key === 'mei' ? 36 : 34);
        }
        return;
      }
      if (preset === 'walk_side' || preset === 'run_side') {
        const leadX = px + fwdX * 0.12;
        setCustomShot([leadX, 1.02, pz + 2.75], [leadX, 0.88, pz], 40);
        lights.setPreset('boutique');
        return;
      }
      if (preset === 'face_front') {
        lights.setPreset('portrait_studio', new THREE.Vector3(px, 1.48, pz));
        setCustomShot([px + fwdX * 0.64, 1.54, pz + fwdZ * 0.64], [px, 1.49, pz], 30);
        return;
      }
      if (preset === 'face_3q') {
        lights.setPreset('portrait_studio', new THREE.Vector3(px, 1.48, pz));
        setCustomShot([px + fwdX * 0.58 + rightX * 0.34, 1.53, pz + fwdZ * 0.58 + rightZ * 0.34], [px, 1.49, pz], 30);
        return;
      }
      if (preset === 'eye_macro') {
        lights.setPreset('portrait_studio', new THREE.Vector3(px, 1.54, pz));
        setCustomShot([px + fwdX * 0.36, 1.56, pz + fwdZ * 0.36], [px, 1.54, pz], 26);
        return;
      }
      if (preset === 'back_bun') {
        lights.setPreset('portrait_studio', new THREE.Vector3(px, 1.48, pz));
        setCustomShot([px - fwdX * 0.72 + rightX * 0.14, 1.54, pz - fwdZ * 0.72 + rightZ * 0.14], [px, 1.50, pz], 32);
        return;
      }
      if (preset === 'full_body') {
        lights.setPreset('portrait_studio', new THREE.Vector3(px, 1.0, pz));
        setCustomShot([px + fwdX * 2.65, 1.04, pz + fwdZ * 2.65], [px, 0.88, pz], 36);
        return;
      }
      deps.setCameraOverride(null);
      deps.setReticleVisible?.(preset === 'follow');
      lights.setPreset('boutique');
      cameraRig.setPreset(preset);
    },
    setLightingPreset: (preset) => {
      lights.setPreset(preset, new THREE.Vector3(gait.x, 1.48, gait.z));
    },
    setCharMode: (mode) => deps.setCharModeAndSync(mode),
    setQualityTier: (tier) => deps.setQualityTierAndSync(tier),
    setColliderDebug: (visible) => {
      colliderDebug.setVisible(visible);
      deps.syncUi();
    },
    setExpression: (smile, blink) => characters.setExpression(smile, blink),
    setPlayerPose: (x, z, yawRad) => {
      gait.teleport(x, z, yawRad);
      characters.setPlayerTransform(gait.x, gait.y, gait.z, gait.yaw);
    },
    setSyntheticInput: (inp) => deps.setSyntheticInput(inp),
    commandPathTo: (x, z) => {
      const ok = gait.setMoveTarget(x, z);
      const pts = ok ? gait.getActivePath().map((pt) => ({ x: Number(pt.x.toFixed(3)), z: Number(pt.z.toFixed(3)) })) : [];
      return { pathLen: pts.length, waypoints: pts };
    },
    resetLocomotionStats: () => deps.resetLocomotionStats(),
    openLedger: () => ledger.open(),
    closeLedger: () => ledger.close(),
    openPrintStudio: () => printModal.open(),
    applyDemoPrint: (name = '左岸鸢尾') => deps.applyDemoPrint(name),
    triggerCheckout: () => {
      const res = gameLoop.triggerCheckout();
      if (res.ok) foley.playChime();
      deps.syncUi();
      return { ok: res.ok, cash: gameLoop.getSnapshot().cash };
    },
    triggerAdSlot: (slotId) => gameLoop.invokeAdSlot(slotId),
    triggerVipPostcard: () => {
      const vip = customerAI.simulateVipCheckout();
      if (vip) {
        foley.playWaxSeal();
        narrative.showDialogue({ speaker: vip.name, text: '晨光落在米白衬衣上，留白我很喜欢。' });
        narrative.showPostcard({
          title: 'VIP 沙龙回信',
          body: '雕塑展十周年快开了，替我留一件利落的象牙真丝衬衫，配简单珍珠链就好。—— Sophia',
          primaryLabel: '珍藏',
        });
      }
    },
    toggleFriendShadow: (on) => {
      multiplayer.setFriendShadowEnabled(on);
      deps.syncUi();
    },
    stepFrames: (count, dt = 1 / 60) => {
      for (let i = 0; i < count; i++) {
        window.__fleurStepCallback?.(dt);
      }
    },
  };

  window.__fleurDebug = handle;
  return handle;
}
