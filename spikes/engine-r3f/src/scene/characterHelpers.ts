import * as THREE from 'three';
import type { AnimState, CharacterSpec, WalkBurstPhase, WalkBurstResult } from '../bench/types';
import { stripHorizontalRootMotion } from '../bench/assets';

export interface CharacterRuntimeHandle {
  spec: CharacterSpec;
  root: THREE.Object3D;
  headBone: THREE.Object3D | null;
  leftFoot: THREE.Object3D | null;
  rightFoot: THREE.Object3D | null;
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<AnimState, THREE.AnimationAction>>;
  blinkTargets: Array<{ mesh: THREE.Mesh; index: number }>;
  activeAction: THREE.AnimationAction | null;
}

const HEAD_SCRATCH = new THREE.Vector3();
const FOOT_L_SCRATCH = new THREE.Vector3();
const FOOT_R_SCRATCH = new THREE.Vector3();
const CONTACT_SHADOW_SIZE = 64;

export function findHeadBone(root: THREE.Object3D): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (found) return;
    if (obj.name === 'mixamorig:Head' || obj.name === 'Head' || obj.name === 'head') {
      found = obj;
    }
  });
  return found;
}

export function findFootBone(root: THREE.Object3D, side: 'left' | 'right'): THREE.Object3D | null {
  const candidates =
    side === 'left'
      ? ['mixamorig:LeftFoot', 'LeftFoot', 'foot_l']
      : ['mixamorig:RightFoot', 'RightFoot', 'foot_r'];
  let found: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (found) return;
    if (candidates.includes(obj.name)) found = obj;
  });
  return found;
}

export function collectBlinkTargets(root: THREE.Object3D): Array<{ mesh: THREE.Mesh; index: number }> {
  const list: Array<{ mesh: THREE.Mesh; index: number }> = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
    for (const key of ['eyeBlinkLeft', 'eyeBlinkRight', 'eyesClosed']) {
      const idx = mesh.morphTargetDictionary[key];
      if (typeof idx === 'number') list.push({ mesh, index: idx });
    }
  });
  return list;
}

export function tuneCharacterMaterials(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const m of mats) {
      if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const std = m as THREE.MeshStandardMaterial;
        if (/eye/i.test(mesh.name) || /eye/i.test(std.name)) {
          std.roughness = 0.08;
          std.metalness = 0.0;
          std.roughnessMap = null;
          if ((std as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) {
            const phys = std as THREE.MeshPhysicalMaterial;
            phys.clearcoat = 1.0;
            phys.clearcoatRoughness = 0.04;
            phys.ior = 1.39;
          }
          std.needsUpdate = true;
        }
      }
    }
  });
}

export function pickAction(
  mixer: THREE.AnimationMixer,
  clips: THREE.AnimationClip[],
  matcher: RegExp,
): THREE.AnimationAction | null {
  const clip = clips.find((c) => matcher.test(c.name)) ?? clips[0];
  if (!clip) return null;
  return mixer.clipAction(stripHorizontalRootMotion(clip));
}

export function makeContactShadowMaterial(): THREE.MeshBasicMaterial {
  const c = document.createElement('canvas');
  c.width = CONTACT_SHADOW_SIZE;
  c.height = CONTACT_SHADOW_SIZE;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(30, 22, 16, 0.38)');
    g.addColorStop(0.55, 'rgba(30, 22, 16, 0.16)');
    g.addColorStop(1, 'rgba(30, 22, 16, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  return new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
}

export function applyWalkBurstOnHandle(
  handle: CharacterRuntimeHandle | undefined,
  phase: WalkBurstPhase,
): WalkBurstResult {
  const frameIndex: 0 | 1 | 2 = phase === 'start' ? 0 : phase === 'mid-stance' ? 1 : 2;
  if (!handle) {
    return { frameIndex, animTimeSec: 0, leftFootGrounded: true, rightFootGrounded: true };
  }
  const walkAct = handle.actions.walk ?? handle.actions.idle ?? null;
  const dur = walkAct?.getClip().duration || 1.0;
  const ratio = phase === 'start' ? 0.08 : phase === 'mid-stance' ? 0.42 : 0.78;
  const t = Number((dur * ratio).toFixed(3));

  if (walkAct) {
    if (handle.activeAction && handle.activeAction !== walkAct) {
      handle.activeAction.stop();
    }
    walkAct.reset();
    walkAct.enabled = true;
    walkAct.setEffectiveWeight(1.0);
    walkAct.paused = true;
    walkAct.time = t;
    walkAct.play();
    handle.activeAction = walkAct;
    handle.mixer.update(0);
    handle.root.updateMatrixWorld(true);
  }

  let leftGrounded = true;
  let rightGrounded = true;
  if (handle.leftFoot) {
    handle.leftFoot.getWorldPosition(FOOT_L_SCRATCH);
    leftGrounded = FOOT_L_SCRATCH.y <= 0.16;
  }
  if (handle.rightFoot) {
    handle.rightFoot.getWorldPosition(FOOT_R_SCRATCH);
    rightGrounded = FOOT_R_SCRATCH.y <= 0.16;
  }
  if (handle.headBone) {
    handle.headBone.getWorldPosition(HEAD_SCRATCH);
  }

  return {
    frameIndex,
    animTimeSec: t,
    leftFootGrounded: leftGrounded,
    rightFootGrounded: rightGrounded,
  };
}
