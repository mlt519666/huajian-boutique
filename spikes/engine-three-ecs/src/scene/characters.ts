import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { AnimStateName, BenchLayout, BenchMode, GaitClipName, GaitPoseResult, WalkBurstPhase } from '../types';
import type { EcsWorld } from '../ecs/world';
import type { BenchAssetLoader } from './loader';
import { createContactShadowMesh } from './lights';
import {
  buildFaceRigComponent,
  findBone,
  pickBuiltInClip,
  retargetClipToSkeleton,
  tuneCharacterMaterials,
} from './characterRig';
import { attachCorneaDomes, parseEyeTuneParams } from './cornea';
import { computeFootGroundMetrics, loadOptionalRunClip } from './gait';

const DEG2RAD = Math.PI / 180;
const CROWD_SLOTS: Array<[number, number, number, number]> = [
  [0.55, 0, -3.25, 180],
  [2.75, 0, 0.35, 98],
  [-4.35, 0, -1.72, -90],
  [2.2, 0, 2.25, 72],
  [-3.75, 0, 1.75, -80],
  [-1.4, 0, -2.55, 25],
  [1.65, 0, -1.9, -45],
  [-0.5, 0, -1.9, 15],
];

export interface CharacterManager {
  group: THREE.Group;
  crowdGroup: THREE.Group;
  activeCharId: string;
  setActiveCharacter(charId: string): boolean;
  getActiveCharacterObject(): THREE.Object3D | null;
  getActiveHeadWorldPos(out: THREE.Vector3): THREE.Vector3;
  setAnimationState(state: AnimStateName, freezeAtSec?: number | null): void;
  setGaitPose(clip: GaitClipName, normalizedPhase: number): Promise<GaitPoseResult>;
  setExpressionOverride(smile: number | null, blink: number | null): void;
  applyPolishStudioStage(activeCharId: string): void;
  setWalkBurstPhase(phase: WalkBurstPhase): {
    frameIndex: 0 | 1 | 2;
    animTimeSec: number;
    leftFootGrounded: boolean;
    rightFootGrounded: boolean;
  };
  setCrowdCount(count: number): void;
  getCrowdCount(): number;
  dispose(): void;
}

export async function loadCharactersPhase2(
  loader: BenchAssetLoader,
  layout: BenchLayout,
  scene: THREE.Scene,
  world: EcsWorld,
  contactShadowTex: THREE.CanvasTexture,
  mode: BenchMode,
  polishMode = false,
): Promise<CharacterManager> {
  const group = new THREE.Group();
  group.name = 'fleur_characters';
  scene.add(group);
  const crowdGroup = new THREE.Group();
  crowdGroup.name = 'fleur_crowd';
  scene.add(crowdGroup);

  const eyeTune = parseEyeTuneParams();
  const [idleRes, walkRes, talkRes, heroRes, sophiaRes, meiRes] = await Promise.all([
    loader.loadGltf('anim_idle', '/assets-bench/animations/idle.glb', 2),
    loader.loadGltf('anim_walk_female', '/assets-bench/animations/walk_female.glb', 2),
    loader.loadGltf('anim_talk', '/assets-bench/animations/talk.glb', 2),
    loader.loadGltf('hero_legacy_smoothed', '/assets-bench/characters/hero_legacy_smoothed.glb', 2),
    loader.loadGltf('sophia_formal', '/assets-bench/characters/sophia_formal.glb', 2),
    loader.loadGltf('mei_casual', '/assets-bench/characters/mei_casual.glb', 2),
  ]);

  const sharedClips: Partial<Record<AnimStateName, THREE.AnimationClip>> = {
    idle: idleRes.gltf.animations[0],
    walk: walkRes.gltf.animations[0],
    talk: talkRes.gltf.animations[0],
  };
  const clipSources = new Map<string, GaitPoseResult['source']>();
  const runLoadedSet = new Set<string>();
  const toeBones = new Map<number, { left: THREE.Object3D | null; right: THREE.Object3D | null }>();

  const slotFor = (role: string, fallbackPos: [number, number, number], fallbackRot: number) => {
    const slot = layout.characters.find((c) => c.slotRole === role);
    return { pos: slot ? slot.position : fallbackPos, rotYDeg: slot ? slot.rotationYDeg : fallbackRot };
  };

  const registerCharacter = (
    charId: string,
    aliases: string[],
    role: 'hero' | 'pk' | 'clerk',
    root: THREE.Object3D,
    builtInClips: THREE.AnimationClip[],
    pos: [number, number, number],
    rotYDeg: number,
    attachProceduralCornea: boolean,
  ): void => {
    root.name = charId;
    root.position.set(pos[0], pos[1], pos[2]);
    root.rotation.y = rotYDeg * DEG2RAD;
    tuneCharacterMaterials(root, mode);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    if (isFinite(box.min.y) && Math.abs(box.min.y) > 0.01 && Math.abs(box.min.y) < 0.25) {
      root.position.y -= box.min.y;
    }

    const shadow = createContactShadowMesh(contactShadowTex, 0.28, 0.24);
    shadow.position.set(pos[0], 0.002, pos[2]);
    group.add(shadow);
    group.add(root);

    const mixer = new THREE.AnimationMixer(root);
    const actions: Partial<Record<AnimStateName, THREE.AnimationAction>> = {};
    for (const state of ['idle', 'walk', 'talk'] as AnimStateName[]) {
      const own = pickBuiltInClip(builtInClips, state);
      const clip = own ?? (sharedClips[state] ? retargetClipToSkeleton(sharedClips[state]!, root) : null);
      if (clip) {
        const act = mixer.clipAction(clip);
        act.setLoop(THREE.LoopRepeat, Infinity);
        actions[state] = act;
      }
    }
    if (actions.idle) actions.idle.play();
    else if (actions.walk) actions.walk.play();

    // Update once in idle pose so raycast cornea dome alignment matches visible eyelid/iris placement
    mixer.update(0);
    const faceRig = buildFaceRigComponent(charId, root);
    if (attachProceduralCornea) {
      const leftEye = findBone(root, ['LeftEye']);
      const rightEye = findBone(root, ['RightEye']);
      if (leftEye && rightEye) {
        faceRig.corneaRig = attachCorneaDomes(root, leftEye, rightEye, eyeTune);
      }
    }

    const eid = world.createEntity();
    world.transforms.set(eid, { object: root, static: false });
    world.animators.set(eid, { charId, mixer, actions, currentState: 'idle', frozenTime: null, active: true });
    world.faceRigs.set(eid, faceRig);
    toeBones.set(eid, {
      left: findBone(root, ['LeftToeBase', 'LeftToe_End']),
      right: findBone(root, ['RightToeBase', 'RightToe_End']),
    });
    world.characters.set(eid, {
      charId,
      aliases,
      role,
      headBone: findBone(root, ['Head']),
      leftFootBone: findBone(root, ['LeftFoot']),
      rightFootBone: findBone(root, ['RightFoot']),
      contactShadow: shadow,
      basePosition: new THREE.Vector3(pos[0], root.position.y, pos[2]),
      baseRotationY: rotYDeg * DEG2RAD,
    });
  };

  const heroSlot = slotFor('hero_legacy_smoothed', [-0.85, 0, 0.95], 12);
  registerCharacter('hero_legacy_smoothed', ['default', 'char_hero_legacy_smoothed', 'hero', 'olivia'], 'hero', heroRes.gltf.scene, heroRes.gltf.animations, heroSlot.pos, heroSlot.rotYDeg, false);

  const pkSlot = slotFor('hero_github_pk', [0.95, 0, 0.95], -12);
  registerCharacter('sophia_formal', ['char_hero_github_pk', 'sophia', 'pk'], 'pk', sophiaRes.gltf.scene, sophiaRes.gltf.animations, pkSlot.pos, pkSlot.rotYDeg, true);

  const clerkSlot = slotFor('clerk', [-3.9, 0, -4.65], 0);
  registerCharacter('mei_casual', ['char_clerk_cashier', 'mei', 'clerk'], 'clerk', meiRes.gltf.scene, meiRes.gltf.animations, clerkSlot.pos, clerkSlot.rotYDeg, true);

  let activeCharId = polishMode ? 'sophia_formal' : 'hero_legacy_smoothed';
  const crowdEntities: number[] = [];

  const clearCrowd = (): void => {
    for (const eid of crowdEntities) {
      const tr = world.transforms.get(eid);
      if (tr) crowdGroup.remove(tr.object);
      const tag = world.characters.get(eid);
      if (tag?.contactShadow) crowdGroup.remove(tag.contactShadow);
      world.destroyEntity(eid);
    }
    crowdEntities.length = 0;
  };

  const applyPolishStudioStage = (targetCharId: string): void => {
    const found = world.findCharacter(targetCharId);
    const chosenId = found ? found.tag.charId : activeCharId;
    activeCharId = chosenId;
    for (const [eid, tag] of world.characters.entries()) {
      const tr = world.transforms.get(eid);
      if (!tr) continue;
      const isTarget = tag.charId === chosenId;
      tr.object.visible = isTarget;
      if (tag.contactShadow) tag.contactShadow.visible = isTarget;
      if (isTarget) {
        tr.object.position.set(0, 0, 0.25);
        tr.object.rotation.y = 0;
        tag.basePosition.set(0, 0, 0.25);
        tag.baseRotationY = 0;
        if (tag.contactShadow) tag.contactShadow.position.set(0, 0.002, 0.25);
      }
    }
  };

  const setGaitPose = async (clip: GaitClipName, normalizedPhase: number): Promise<GaitPoseResult> => {
    const phase = ((normalizedPhase % 1) + 1) % 1;
    const found = world.findCharacter(activeCharId);
    if (!found) {
      return { clip, normalizedPhase: phase, animTimeSec: 0, leftFootY: 0, rightFootY: 0, minFootY: 0, leftFootGrounded: true, rightFootGrounded: true, groundOffsetApplied: 0, source: 'builtin' };
    }
    const anim = world.animators.get(found.id);
    const root = world.transforms.get(found.id)?.object;
    if (!anim || !root) {
      return { clip, normalizedPhase: phase, animTimeSec: 0, leftFootY: 0, rightFootY: 0, minFootY: 0, leftFootGrounded: true, rightFootGrounded: true, groundOffsetApplied: 0, source: 'builtin' };
    }

    let source: GaitPoseResult['source'] = 'builtin';
    if (clip === 'run' && !runLoadedSet.has(found.tag.charId)) {
      runLoadedSet.add(found.tag.charId);
      const loaded = await loadOptionalRunClip(loader, root);
      const act = anim.mixer.clipAction(loaded.clip);
      act.setLoop(THREE.LoopRepeat, Infinity);
      anim.actions.run = act;
      clipSources.set(found.tag.charId, loaded.source);
    }
    if (clip === 'run') {
      source = clipSources.get(found.tag.charId) ?? 'procedural-fallback';
    }

    const next = anim.actions[clip] ?? anim.actions.walk ?? anim.actions.idle;
    let animTimeSec = 0;
    if (next) {
      const prev = anim.actions[anim.currentState];
      if (prev && prev !== next) prev.stop();
      const dur = next.getClip().duration || 1.0;
      animTimeSec = dur * phase;
      next.enabled = true;
      next.setEffectiveWeight(1);
      next.play();
      next.time = animTimeSec;
      anim.currentState = clip;
      anim.frozenTime = animTimeSec;
      anim.mixer.update(0);
    }

    // Reset root to baseline before computing real bone world Y and anti-penetration offset
    root.position.y = found.tag.basePosition.y;
    const toes = toeBones.get(found.id);
    // Measured resting toe joint height above shoe sole (~0.028m for heeled/flat boutique shoes)
    const soleOffsetM = found.tag.charId === 'hero_legacy_smoothed' ? 0.022 : 0.028;
    return computeFootGroundMetrics(clip, phase, animTimeSec, root, scene, found.tag.leftFootBone, found.tag.rightFootBone, toes?.left ?? null, toes?.right ?? null, soleOffsetM, source);
  };

  return {
    group,
    crowdGroup,
    get activeCharId() { return activeCharId; },
    setActiveCharacter(charId: string): boolean {
      const found = world.findCharacter(charId);
      if (!found) return false;
      activeCharId = found.tag.charId;
      if (polishMode) applyPolishStudioStage(activeCharId);
      return true;
    },
    getActiveCharacterObject(): THREE.Object3D | null {
      const found = world.findCharacter(activeCharId);
      return found ? (world.transforms.get(found.id)?.object ?? null) : null;
    },
    getActiveHeadWorldPos(out: THREE.Vector3): THREE.Vector3 {
      const found = world.findCharacter(activeCharId);
      if (!found) return out.set(0, 1.54, 0.25);
      world.transforms.get(found.id)?.object.updateMatrixWorld(true);
      if (found.tag.headBone) {
        found.tag.headBone.getWorldPosition(out);
        out.y += 0.06;
        return out;
      }
      return out.set(found.tag.basePosition.x, 1.54, found.tag.basePosition.z);
    },
    setAnimationState(state: AnimStateName, freezeAtSec: number | null = null): void {
      for (const anim of world.animators.values()) {
        const next = anim.actions[state];
        if (!next) continue;
        const prev = anim.actions[anim.currentState];
        if (prev && prev !== next) prev.stop();
        next.enabled = true;
        next.setEffectiveWeight(1);
        next.play();
        anim.currentState = state;
        anim.frozenTime = freezeAtSec;
        if (freezeAtSec !== null) {
          next.time = freezeAtSec;
          anim.mixer.update(0);
        }
      }
    },
    setGaitPose,
    setExpressionOverride(smile: number | null, blink: number | null): void {
      const found = world.findCharacter(activeCharId);
      const rig = found ? world.faceRigs.get(found.id) : null;
      if (!rig) return;
      rig.overrideSmile = smile;
      rig.overrideBlink = blink;
    },
    applyPolishStudioStage,
    setWalkBurstPhase(phase: WalkBurstPhase) {
      const phaseMap: Record<WalkBurstPhase, { idx: 0 | 1 | 2; frac: number }> = {
        start: { idx: 0, frac: 0.08 },
        'mid-stance': { idx: 1, frac: 0.36 },
        'stop-pivot': { idx: 2, frac: 0.72 },
      };
      const cfg = phaseMap[phase];
      const found = world.findCharacter(activeCharId);
      let animTimeSec = cfg.frac;
      let leftFootGrounded = true;
      let rightFootGrounded = true;
      if (found) {
        const anim = world.animators.get(found.id);
        const walkAct = anim?.actions.walk;
        if (anim && walkAct) {
          const prev = anim.actions[anim.currentState];
          if (prev && prev !== walkAct) prev.stop();
          const dur = walkAct.getClip().duration || 1.0;
          animTimeSec = Number((dur * cfg.frac).toFixed(3));
          walkAct.enabled = true;
          walkAct.setEffectiveWeight(1);
          walkAct.play();
          walkAct.time = animTimeSec;
          anim.currentState = 'walk';
          anim.frozenTime = animTimeSec;
          anim.mixer.update(0);
        }
        world.transforms.get(found.id)?.object.updateMatrixWorld(true);
        const tmp = new THREE.Vector3();
        if (found.tag.leftFootBone) { found.tag.leftFootBone.getWorldPosition(tmp); leftFootGrounded = tmp.y < 0.16; }
        if (found.tag.rightFootBone) { found.tag.rightFootBone.getWorldPosition(tmp); rightFootGrounded = tmp.y < 0.16; }
      }
      return { frameIndex: cfg.idx, animTimeSec, leftFootGrounded, rightFootGrounded };
    },
    setCrowdCount(count: number): void {
      clearCrowd();
      const clamped = Math.max(0, Math.min(count, CROWD_SLOTS.length));
      const templates = [sophiaRes.gltf, meiRes.gltf];
      for (let i = 0; i < clamped; i++) {
        const tpl = templates[i % templates.length];
        const cloned = cloneSkinned(tpl.scene);
        const [x, y, z, rot] = CROWD_SLOTS[i];
        cloned.position.set(x, y, z);
        cloned.rotation.y = rot * DEG2RAD;
        const shadow = createContactShadowMesh(contactShadowTex, 0.26, 0.22);
        shadow.position.set(x, 0.002, z);
        crowdGroup.add(shadow);
        crowdGroup.add(cloned);
        const mixer = new THREE.AnimationMixer(cloned);
        const idleClip = pickBuiltInClip(tpl.animations, 'idle');
        const actions: Partial<Record<AnimStateName, THREE.AnimationAction>> = {};
        if (idleClip) { const act = mixer.clipAction(idleClip); act.time = i * 0.7; act.play(); actions.idle = act; }
        const eid = world.createEntity();
        world.transforms.set(eid, { object: cloned, static: false });
        world.animators.set(eid, { charId: `crowd_${i}`, mixer, actions, currentState: 'idle', frozenTime: null, active: true });
        world.characters.set(eid, { charId: `crowd_${i}`, aliases: [], role: 'crowd', headBone: findBone(cloned, ['Head']), leftFootBone: null, rightFootBone: null, contactShadow: shadow, basePosition: new THREE.Vector3(x, y, z), baseRotationY: rot * DEG2RAD });
        crowdEntities.push(eid);
      }
    },
    getCrowdCount: () => crowdEntities.length,
    dispose: clearCrowd,
  };
}
