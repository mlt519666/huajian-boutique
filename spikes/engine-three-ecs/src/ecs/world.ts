import type * as THREE from 'three';
import type { AnimStateName } from '../types';
import type { CorneaRig } from '../scene/cornea';

export type EntityId = number;

export interface TransformComponent {
  object: THREE.Object3D;
  static: boolean;
}

export interface AnimatorComponent {
  charId: string;
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<AnimStateName, THREE.AnimationAction>>;
  currentState: AnimStateName;
  frozenTime: number | null;
  active: boolean;
}

export interface FaceRigComponent {
  charId: string;
  meshes: Array<{
    mesh: THREE.Mesh;
    blinkLeftIdx: number;
    blinkRightIdx: number;
    eyesClosedIdx: number;
    lookLeftIdx: number;
    lookRightIdx: number;
    lookUpIdx: number;
    lookDownIdx: number;
    smileIdx: number;
    smileRightIdx: number;
  }>;
  nextBlinkAt: number;
  blinkElapsed: number;
  blinkDuration: number;
  blinking: boolean;
  forcedBlinkTimer: number;
  gazeYaw: number;
  gazePitch: number;
  nextGazeAt: number;
  overrideSmile: number | null;
  overrideBlink: number | null;
  corneaRig: CorneaRig | null;
}

export interface CharacterTagComponent {
  charId: string;
  aliases: string[];
  role: 'hero' | 'pk' | 'clerk' | 'crowd';
  headBone: THREE.Object3D | null;
  leftFootBone: THREE.Object3D | null;
  rightFootBone: THREE.Object3D | null;
  contactShadow: THREE.Object3D | null;
  basePosition: THREE.Vector3;
  baseRotationY: number;
}

export interface GarmentSlotComponent {
  groupId: string;
  variantNames: string[];
  variantObjects: THREE.Object3D[];
  activeIndex: number;
}

export interface EcsSystem {
  readonly name: string;
  update(world: EcsWorld, dt: number, elapsed: number): void;
}

export class EcsWorld {
  private nextEntityId = 1;
  private entities = new Set<EntityId>();
  private systems: EcsSystem[] = [];

  public readonly transforms = new Map<EntityId, TransformComponent>();
  public readonly animators = new Map<EntityId, AnimatorComponent>();
  public readonly faceRigs = new Map<EntityId, FaceRigComponent>();
  public readonly characters = new Map<EntityId, CharacterTagComponent>();
  public readonly garmentSlots = new Map<EntityId, GarmentSlotComponent>();

  public createEntity(): EntityId {
    const id = this.nextEntityId++;
    this.entities.add(id);
    return id;
  }

  public destroyEntity(id: EntityId): void {
    const rig = this.faceRigs.get(id);
    if (rig?.corneaRig) rig.corneaRig.dispose();
    this.transforms.delete(id);
    this.animators.delete(id);
    this.faceRigs.delete(id);
    this.characters.delete(id);
    this.garmentSlots.delete(id);
    this.entities.delete(id);
  }

  public addSystem(system: EcsSystem): void {
    this.systems.push(system);
  }

  public update(dt: number, elapsed: number): void {
    for (let i = 0; i < this.systems.length; i++) {
      this.systems[i].update(this, dt, elapsed);
    }
  }

  public getEntityCount(): number {
    return this.entities.size;
  }

  public getActiveAnimationCount(): number {
    let count = 0;
    for (const anim of this.animators.values()) {
      if (anim.active) count++;
    }
    return count;
  }

  public findCharacter(charId: string): { id: EntityId; tag: CharacterTagComponent } | null {
    const normalized = charId.trim().toLowerCase();
    for (const [id, tag] of this.characters.entries()) {
      if (tag.charId.toLowerCase() === normalized) return { id, tag };
      if (tag.aliases.some((a) => a.toLowerCase() === normalized)) return { id, tag };
    }
    return null;
  }

  public clear(): void {
    for (const rig of this.faceRigs.values()) {
      rig.corneaRig?.dispose();
    }
    for (const anim of this.animators.values()) {
      anim.mixer.stopAllAction();
      anim.mixer.uncacheRoot(anim.mixer.getRoot());
    }
    this.transforms.clear();
    this.animators.clear();
    this.faceRigs.clear();
    this.characters.clear();
    this.garmentSlots.clear();
    this.entities.clear();
  }
}
