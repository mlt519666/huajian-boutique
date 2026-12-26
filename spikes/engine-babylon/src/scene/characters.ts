import { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { AssetContainer, InstantiatedEntries } from '@babylonjs/core/assetContainer';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { MorphTarget } from '@babylonjs/core/Morph/morphTarget';
import type { Scene } from '@babylonjs/core/scene';
import type { WalkBurstResult } from '../bench/types';
import { CROWD_SLOT_OFFSETS, HERO_CHARACTERS, SHARED_ANIMATION_FILES, type CharacterPlacement } from './layout';
import type { LightRig } from './lights';
import type { AssetRegistry } from './loader';

const DEG_TO_RAD = Math.PI / 180;

export type AnimState = 'idle' | 'walk' | 'talk';

interface CharacterActor {
  id: string;
  placement: CharacterPlacement;
  container: AssetContainer;
  rootNode: TransformNode;
  headNode: TransformNode | null;
  leftFootNode: TransformNode | null;
  rightFootNode: TransformNode | null;
  blinkTargets: MorphTarget[];
  animations: Partial<Record<AnimState, AnimationGroup>>;
  activeGroup: AnimationGroup | null;
  activeState: AnimState;
}

interface CrowdClone {
  root: TransformNode;
  instantiated: InstantiatedEntries;
}

/** Ensures realistic wet corneal highlights on eye materials matching spec §2.1. */
function polishCharacterMaterials(container: AssetContainer): void {
  for (const mat of container.materials) {
    if (!(mat instanceof PBRMaterial)) continue;
    if (/eye/i.test(mat.name) && !/brow|lash|lid/i.test(mat.name)) {
      mat.metallic = 0.0;
      mat.roughness = 0.07;
      mat.metallicTexture = null;
      mat.indexOfRefraction = 1.39;
      mat.clearCoat.isEnabled = true;
      mat.clearCoat.intensity = 1.0;
      mat.clearCoat.roughness = 0.035;
    } else if (/skin|head|body/i.test(mat.name)) {
      mat.environmentIntensity = 1.05;
      if (mat.roughness === undefined || mat.roughness === null || mat.roughness < 0.35) mat.roughness = 0.56;
      mat.specularIntensity = 0.72;
    } else if (/hair/i.test(mat.name)) {
      mat.albedoColor = mat.albedoColor || new Color3(0.2, 0.16, 0.13);
      mat.roughness = Math.max(mat.roughness ?? 0.48, 0.42);
    }
  }
}

function findNode(container: AssetContainer, pattern: RegExp, exclude?: RegExp): TransformNode | null {
  return (
    container.transformNodes.find((tn) => pattern.test(tn.name) && (!exclude || !exclude.test(tn.name))) ??
    container.meshes.find((m) => pattern.test(m.name) && (!exclude || !exclude.test(m.name))) ??
    null
  );
}

function collectBlinkTargets(container: AssetContainer): MorphTarget[] {
  const pick = (re: RegExp): MorphTarget[] => {
    const out: MorphTarget[] = [];
    for (const mesh of container.meshes) {
      const mgr = mesh.morphTargetManager;
      if (!mgr) continue;
      for (let i = 0; i < mgr.numTargets; i++) {
        const t = mgr.getTarget(i);
        if (re.test(t.name)) out.push(t);
      }
    }
    return out;
  };
  const primary = pick(/eyeblink|eyesclosed|blink/i);
  return primary.length > 0 ? primary : pick(/eyesquint/i);
}

function buildNodeMap(container: AssetContainer): Map<string, TransformNode> {
  const map = new Map<string, TransformNode>();
  for (const tn of container.transformNodes) {
    map.set(tn.name, tn);
    if (tn.name.startsWith('mixamorig:')) {
      map.set(tn.name.slice('mixamorig:'.length), tn);
    }
  }
  return map;
}

function retargetAnimationGroup(
  scene: Scene,
  name: string,
  src: AnimationGroup,
  nodeMap: Map<string, TransformNode>
): AnimationGroup | null {
  const dst = new AnimationGroup(name, scene);
  let matched = 0;
  for (const ta of src.targetedAnimations) {
    const rawName = (ta.target as { name?: string } | null)?.name;
    if (!rawName) continue;
    const stripped = rawName.startsWith('mixamorig:') ? rawName.slice('mixamorig:'.length) : rawName;
    const targetNode = nodeMap.get(rawName) || nodeMap.get(stripped);
    if (!targetNode) continue;
    dst.addTargetedAnimation(ta.animation, targetNode);
    matched += 1;
  }
  if (matched === 0) {
    dst.dispose();
    return null;
  }
  dst.normalize(src.from, src.to);
  return dst;
}

export class CharacterManager {
  private readonly scene: Scene;
  private readonly registry: AssetRegistry;
  private readonly lights: LightRig;
  private readonly actors = new Map<string, CharacterActor>();
  private readonly crowdClones: CrowdClone[] = [];
  private activeCharId = 'sophia_formal';
  private blinkTimerSec = 0;
  private manualBlinkPulse = 0;
  private paused = false;

  constructor(scene: Scene, registry: AssetRegistry, lights: LightRig) {
    this.scene = scene;
    this.registry = registry;
    this.lights = lights;
  }

  async loadPhase2(): Promise<void> {
    const [idleAnim, walkAnim, talkAnim] = await Promise.all([
      this.registry.loadGlb('anim_idle', SHARED_ANIMATION_FILES.idle, 2, false),
      this.registry.loadGlb('anim_walk_female', SHARED_ANIMATION_FILES.walk_female, 2, false),
      this.registry.loadGlb('anim_talk', SHARED_ANIMATION_FILES.talk, 2, false),
    ]);

    const sharedGroups: Partial<Record<AnimState, AnimationGroup>> = {
      idle: idleAnim?.animationGroups[0],
      walk: walkAnim?.animationGroups[0],
      talk: talkAnim?.animationGroups[0],
    };

    for (const placement of HERO_CHARACTERS) {
      const container = await this.registry.loadGlb(`char_${placement.id}`, placement.file, 2, true);
      if (!container) continue;

      polishCharacterMaterials(container);

      const rootNode = ((container.meshes[0]?.parent ?? container.rootNodes[0]) as TransformNode | null) ?? null;
      if (!rootNode) continue;

      rootNode.rotationQuaternion = null;
      rootNode.position.set(placement.position[0], placement.position[1], placement.position[2]);
      rootNode.rotation.set(0, placement.rotationYDeg * DEG_TO_RAD, 0);

      for (const mesh of container.meshes) {
        mesh.receiveShadows = true;
        this.lights.addShadowCaster(mesh as AbstractMesh);
      }

      const animations: Partial<Record<AnimState, AnimationGroup>> = {};
      for (const g of container.animationGroups) {
        g.stop();
        if (/^idle$/i.test(g.name) && !animations.idle) animations.idle = g;
        else if (/^walk$/i.test(g.name) && !animations.walk) animations.walk = g;
        else if (/^talk$/i.test(g.name) && !animations.talk) animations.talk = g;
      }

      const nodeMap = buildNodeMap(container);
      (['idle', 'walk', 'talk'] as AnimState[]).forEach((state) => {
        if (!animations[state] && sharedGroups[state]) {
          const retargeted = retargetAnimationGroup(
            this.scene,
            `${placement.id}_${state}`,
            sharedGroups[state]!,
            nodeMap
          );
          if (retargeted) animations[state] = retargeted;
        }
      });

      const actor: CharacterActor = {
        id: placement.id,
        placement,
        container,
        rootNode,
        headNode: findNode(container, /(^|:)head$/i, /mesh|end|top|wolf/i),
        leftFootNode: findNode(container, /(^|:)leftfoot$/i),
        rightFootNode: findNode(container, /(^|:)rightfoot$/i),
        blinkTargets: collectBlinkTargets(container),
        animations,
        activeGroup: null,
        activeState: 'idle',
      };

      this.actors.set(placement.id, actor);
      this.playActorState(actor, 'idle', null);
    }

    if (!this.actors.has(this.activeCharId)) {
      const first = this.actors.keys().next();
      if (!first.done) this.activeCharId = first.value;
    }
  }

  private playActorState(actor: CharacterActor, state: AnimState, freezeAtSec: number | null): void {
    if (actor.activeGroup) {
      actor.activeGroup.stop();
    }
    const group = actor.animations[state] ?? actor.animations.idle ?? null;
    actor.activeState = state;
    actor.activeGroup = group;
    if (!group) return;

    group.start(true, 1.0, group.from, group.to, false);
    if (freezeAtSec !== null) {
      const span = Math.max(0.001, group.to - group.from);
      const t = group.from + ((((freezeAtSec % span) + span) % span));
      group.goToFrame(t);
      group.pause();
    } else if (this.paused) {
      group.pause();
    }
  }

  getActiveCharacterId(): string {
    return this.activeCharId;
  }

  getCharacterIds(): string[] {
    return [...this.actors.keys()];
  }

  setActiveCharacter(charId: string): boolean {
    if (this.actors.has(charId)) {
      this.activeCharId = charId;
      return true;
    }
    const match = [...this.actors.keys()].find((k) => k.includes(charId) || charId.includes(k));
    if (match) {
      this.activeCharId = match;
      return true;
    }
    return false;
  }

  getActiveCameraAnchors(): { root: Vector3; head: Vector3; yawRad: number } {
    const actor = this.actors.get(this.activeCharId) ?? [...this.actors.values()][0];
    if (!actor) {
      return {
        root: new Vector3(0.95, 0, 0.95),
        head: new Vector3(0.95, 1.56, 0.95),
        yawRad: -12 * DEG_TO_RAD,
      };
    }
    actor.rootNode.computeWorldMatrix(true);
    const rootPos = actor.rootNode.getAbsolutePosition().clone();
    let headPos = new Vector3(rootPos.x, rootPos.y + 1.56, rootPos.z);
    if (actor.headNode) {
      actor.headNode.computeWorldMatrix(true);
      headPos = actor.headNode.getAbsolutePosition().clone();
    }
    const yawRad = actor.placement.rotationYDeg * DEG_TO_RAD;
    return { root: rootPos, head: headPos, yawRad };
  }

  setAnimationState(state: AnimState, freezeAtSec: number | null = null): void {
    const actor = this.actors.get(this.activeCharId);
    if (!actor) return;
    this.playActorState(actor, state, freezeAtSec);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    for (const actor of this.actors.values()) {
      if (!actor.activeGroup) continue;
      if (paused) actor.activeGroup.pause();
      else actor.activeGroup.play(true);
    }
  }

  setWalkBurstPhase(phase: 'start' | 'mid-stance' | 'stop-pivot'): WalkBurstResult {
    const frameIndex: 0 | 1 | 2 = phase === 'start' ? 0 : phase === 'mid-stance' ? 1 : 2;
    const norm = phase === 'start' ? 0.08 : phase === 'mid-stance' ? 0.38 : 0.72;
    const actor = this.actors.get(this.activeCharId);
    if (!actor) {
      return { frameIndex, animTimeSec: 0, leftFootGrounded: true, rightFootGrounded: true };
    }
    const group = actor.animations.walk ?? actor.animations.idle ?? null;
    const animTimeSec = group ? (group.to - group.from) * norm : 0;
    this.playActorState(actor, 'walk', animTimeSec);
    this.scene.render();

    let leftY = 0;
    let rightY = 0;
    if (actor.leftFootNode) {
      actor.leftFootNode.computeWorldMatrix(true);
      leftY = actor.leftFootNode.getAbsolutePosition().y;
    }
    if (actor.rightFootNode) {
      actor.rightFootNode.computeWorldMatrix(true);
      rightY = actor.rightFootNode.getAbsolutePosition().y;
    }
    return {
      frameIndex,
      animTimeSec: Number(animTimeSec.toFixed(3)),
      leftFootGrounded: leftY <= 0.16,
      rightFootGrounded: rightY <= 0.16,
    };
  }

  triggerBlinkAndGaze(): void {
    this.manualBlinkPulse = 0.24;
  }

  update(dtSec: number): void {
    if (this.paused) return;
    this.blinkTimerSec += dtSec;
    let weight = 0;
    if (this.manualBlinkPulse > 0) {
      this.manualBlinkPulse = Math.max(0, this.manualBlinkPulse - dtSec);
      weight = Math.sin((this.manualBlinkPulse / 0.24) * Math.PI);
    } else {
      const cycle = this.blinkTimerSec % 3.4;
      if (cycle < 0.18) {
        weight = Math.sin((cycle / 0.18) * Math.PI);
      }
    }
    for (const actor of this.actors.values()) {
      for (const target of actor.blinkTargets) {
        target.influence = weight * 0.92;
      }
    }
  }

  getActiveAnimationCount(): number {
    let count = 0;
    for (const actor of this.actors.values()) {
      if (actor.activeGroup?.isPlaying) count += 1;
    }
    return count;
  }

  getCrowdCount(): number {
    return this.crowdClones.length;
  }

  setCrowdCount(target: number): void {
    const clamped = Math.max(0, Math.min(target, CROWD_SLOT_OFFSETS.length));
    while (this.crowdClones.length > clamped) {
      const c = this.crowdClones.pop()!;
      c.instantiated.dispose();
    }
    const templates = [...this.actors.values()];
    if (templates.length === 0) return;

    while (this.crowdClones.length < clamped) {
      const idx = this.crowdClones.length;
      const slot = CROWD_SLOT_OFFSETS[idx];
      const tpl = templates[idx % templates.length];
      const instantiated = tpl.container.instantiateModelsToScene((n) => `${n}_crowd_${idx}`, false);
      const root = instantiated.rootNodes[0] as TransformNode;
      if (root) {
        root.rotationQuaternion = null;
        root.position.set(slot.position[0], slot.position[1], slot.position[2]);
        root.rotation.set(0, slot.rotationYDeg * DEG_TO_RAD, 0);
      }
      if (instantiated.animationGroups[0]) {
        instantiated.animationGroups[0].start(true);
      }
      this.crowdClones.push({ root, instantiated });
    }
  }

  dispose(): void {
    this.setCrowdCount(0);
    for (const actor of this.actors.values()) {
      for (const g of Object.values(actor.animations)) {
        g?.stop();
      }
    }
    this.actors.clear();
  }
}
