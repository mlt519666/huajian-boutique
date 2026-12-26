import * as THREE from 'three';
import type { EcsSystem, EcsWorld } from './world';

export class AnimationSystem implements EcsSystem {
  public readonly name = 'animation';
  private paused = false;

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public update(world: EcsWorld, dt: number): void {
    if (this.paused) return;
    const clampedDt = Math.min(dt, 0.05);
    for (const anim of world.animators.values()) {
      if (!anim.active) continue;
      if (anim.frozenTime !== null) {
        const act = anim.actions[anim.currentState];
        if (act) {
          act.time = anim.frozenTime;
          anim.mixer.update(0);
        }
      } else {
        anim.mixer.update(clampedDt);
      }
    }
  }
}

export class BlinkAndGazeSystem implements EcsSystem {
  public readonly name = 'blink-gaze';

  public triggerAll(world: EcsWorld): void {
    for (const rig of world.faceRigs.values()) {
      rig.blinking = true;
      rig.blinkElapsed = 0;
      rig.forcedBlinkTimer = 0.28;
      rig.gazeYaw = 0.22;
      rig.gazePitch = -0.06;
    }
  }

  public update(world: EcsWorld, dt: number, elapsed: number): void {
    const safeDt = Math.min(dt, 0.05);
    for (const rig of world.faceRigs.values()) {
      // Natural periodic blink curve (or deterministic override for FACE_SMILE_BLINK)
      let blinkWeight = 0;
      if (rig.overrideBlink !== null) {
        blinkWeight = THREE.MathUtils.clamp(rig.overrideBlink, 0, 1);
      } else {
        if (!rig.blinking && elapsed >= rig.nextBlinkAt) {
          rig.blinking = true;
          rig.blinkElapsed = 0;
        }
        if (rig.blinking) {
          rig.blinkElapsed += safeDt;
          const p = rig.blinkElapsed / rig.blinkDuration;
          if (p >= 1) {
            rig.blinking = false;
            blinkWeight = 0;
            rig.nextBlinkAt = elapsed + 2.8 + ((elapsed * 1.7 + rig.charId.length) % 2.4);
          } else {
            blinkWeight = p < 0.4 ? p / 0.4 : 1 - (p - 0.4) / 0.6;
            blinkWeight = Math.min(1, Math.max(0, blinkWeight * blinkWeight * (3 - 2 * blinkWeight)));
          }
        }
        if (rig.forcedBlinkTimer > 0) {
          rig.forcedBlinkTimer -= safeDt;
        }
      }

      if (rig.corneaRig) {
        rig.corneaRig.setBlinkFactor(blinkWeight);
      }

      // Subtle eye micro-saccade / gaze
      if (elapsed >= rig.nextGazeAt) {
        const seed = Math.sin(elapsed * 3.17 + rig.charId.length * 1.3);
        rig.gazeYaw = seed * 0.14;
        rig.gazePitch = Math.cos(elapsed * 2.11 + rig.charId.length) * 0.06;
        rig.nextGazeAt = elapsed + 2.2 + Math.abs(seed) * 2.5;
      }

      const smileBase =
        rig.overrideSmile !== null
          ? THREE.MathUtils.clamp(rig.overrideSmile, 0, 1)
          : 0.08 + Math.sin(elapsed * 0.45 + rig.charId.length) * 0.03;

      for (let i = 0; i < rig.meshes.length; i++) {
        const entry = rig.meshes[i];
        const inf = entry.mesh.morphTargetInfluences;
        if (!inf) continue;

        if (entry.blinkLeftIdx >= 0) inf[entry.blinkLeftIdx] = blinkWeight;
        if (entry.blinkRightIdx >= 0) inf[entry.blinkRightIdx] = blinkWeight;
        if (entry.eyesClosedIdx >= 0) inf[entry.eyesClosedIdx] = blinkWeight * 0.8;

        const lookL = rig.overrideBlink !== null ? 0 : Math.max(0, rig.gazeYaw);
        const lookR = rig.overrideBlink !== null ? 0 : Math.max(0, -rig.gazeYaw);
        const lookU = rig.overrideBlink !== null ? 0 : Math.max(0, rig.gazePitch);
        const lookD = rig.overrideBlink !== null ? 0 : Math.max(0, -rig.gazePitch);
        if (entry.lookLeftIdx >= 0) inf[entry.lookLeftIdx] = lookL;
        if (entry.lookRightIdx >= 0) inf[entry.lookRightIdx] = lookR;
        if (entry.lookUpIdx >= 0) inf[entry.lookUpIdx] = lookU;
        if (entry.lookDownIdx >= 0) inf[entry.lookDownIdx] = lookD;
        if (entry.smileIdx >= 0) inf[entry.smileIdx] = Math.max(0, smileBase);
        if (entry.smileRightIdx >= 0) inf[entry.smileRightIdx] = Math.max(0, smileBase);
      }
    }
  }
}

export class ContactShadowSystem implements EcsSystem {
  public readonly name = 'contact-shadow';
  private tempVec = new THREE.Vector3();

  public update(world: EcsWorld): void {
    for (const tag of world.characters.values()) {
      if (!tag.contactShadow) continue;
      this.tempVec.set(tag.basePosition.x, 0.002, tag.basePosition.z);
      tag.contactShadow.position.copy(this.tempVec);

      // Attenuate Contact AO opacity & slightly widen spread when feet rise (e.g. running airborne phase)
      const mesh = tag.contactShadow as THREE.Mesh;
      const mat = mesh.material as THREE.MeshBasicMaterial | undefined;
      if (mat && (tag.leftFootBone || tag.rightFootBone)) {
        let minBoneY = Infinity;
        if (tag.leftFootBone) {
          tag.leftFootBone.getWorldPosition(this.tempVec);
          minBoneY = Math.min(minBoneY, this.tempVec.y);
        }
        if (tag.rightFootBone) {
          tag.rightFootBone.getWorldPosition(this.tempVec);
          minBoneY = Math.min(minBoneY, this.tempVec.y);
        }
        if (Number.isFinite(minBoneY)) {
          // Grounded ankle joint sits ~0.08m above Y=0; airborne rises above ~0.16m+
          const lift = Math.max(0, minBoneY - 0.09);
          const fade = THREE.MathUtils.clamp(1 - lift * 3.8, 0.25, 1.0);
          mat.opacity = 0.92 * fade;
          const spread = 1 + Math.min(lift * 1.4, 0.35);
          mesh.scale.set(spread, 1, spread);
        }
      }
    }
  }
}

export class OrbitTourSystem implements EcsSystem {
  public readonly name = 'orbit-tour';
  private active = false;
  private startElapsed = 0;
  private camera: THREE.PerspectiveCamera;
  private target = new THREE.Vector3(0, 1.15, -0.6);

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }

  public setActive(active: boolean, currentElapsed: number): void {
    this.active = active;
    this.startElapsed = currentElapsed;
  }

  public isActive(): boolean {
    return this.active;
  }

  public update(_world: EcsWorld, _dt: number, elapsed: number): void {
    if (!this.active) return;
    const t = elapsed - this.startElapsed;
    const angle = t * 0.28;
    const radius = 3.85 + Math.sin(t * 0.5) * 0.45;
    const y = 1.95 + Math.sin(t * 0.35) * 0.45;
    this.camera.position.set(
      Math.sin(angle) * radius,
      y,
      Math.cos(angle) * radius + 0.5,
    );
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
  }
}
