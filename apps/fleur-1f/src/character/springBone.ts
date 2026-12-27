/**
 * springBone.ts — Lightweight damped Verlet SpringBone solver for secondary hair/scarf/skirt motion.
 * Auto-discovers bones matching /^(Hair_|Bang|Chignon|Ponytail|Scarf_|Ribbon_|Skirt_|Tail_)/i
 * (after stripping optional mixamorig: prefix). Zero allocations inside update(dt).
 */
import * as THREE from 'three';

const SPRING_BONE_RX = /^(Hair_|Bang|Chignon|Ponytail|Scarf_|Ribbon_|Skirt_|Tail_)/i;

interface SpringJoint {
  bone: THREE.Object3D;
  parentRestLocalQuat: THREE.Quaternion;
  restDirLocal: THREE.Vector3;
  boneLen: number;
  prevTipW: THREE.Vector3;
  curTipW: THREE.Vector3;
  stiffness: number;
  drag: number;
  gravityScale: number;
  maxAngleRad: number;
}

export class SpringBoneSolver {
  private readonly joints: SpringJoint[] = [];
  private time = 0;

  private readonly tmpHeadW = new THREE.Vector3();
  private readonly tmpParentQuatW = new THREE.Quaternion();
  private readonly tmpParentInvW = new THREE.Quaternion();
  private readonly tmpIdealTipW = new THREE.Vector3();
  private readonly tmpVel = new THREE.Vector3();
  private readonly tmpDirCur = new THREE.Vector3();
  private readonly tmpDirIdeal = new THREE.Vector3();
  private readonly tmpDeltaQuat = new THREE.Quaternion();
  private readonly tmpDesiredLocalDir = new THREE.Vector3();
  private readonly tmpSwingQuat = new THREE.Quaternion();

  constructor(root: THREE.Object3D) {
    root.updateMatrixWorld(true);
    const matched: THREE.Object3D[] = [];
    root.traverse((obj) => {
      const clean = obj.name.replace(/^mixamorig:?/i, '');
      if (SPRING_BONE_RX.test(clean)) matched.push(obj);
    });

    for (const bone of matched) {
      const clean = bone.name.replace(/^mixamorig:?/i, '');
      const child = bone.children.find((c) => c instanceof THREE.Bone || c.position.lengthSq() > 1e-5);
      const restDirLocal = child && child.position.lengthSq() > 1e-5
        ? child.position.clone().normalize()
        : new THREE.Vector3(0, -1, 0);
      const boneLen = child && child.position.lengthSq() > 1e-5
        ? THREE.MathUtils.clamp(child.position.length(), 0.04, 0.24)
        : 0.09;

      bone.getWorldPosition(this.tmpHeadW);
      bone.getWorldQuaternion(this.tmpParentQuatW);
      const tipW = this.tmpHeadW.clone().add(
        restDirLocal.clone().applyQuaternion(this.tmpParentQuatW).multiplyScalar(boneLen),
      );
      const isScarf = /Scarf|Ribbon|Tail/i.test(clean);
      const isChignon = /Chignon/i.test(clean);
      this.joints.push({
        bone,
        parentRestLocalQuat: bone.quaternion.clone(),
        restDirLocal,
        boneLen,
        prevTipW: tipW.clone(),
        curTipW: tipW.clone(),
        stiffness: isChignon ? 0.42 : isScarf ? 0.16 : 0.22,
        drag: isScarf ? 0.28 : 0.34,
        gravityScale: isChignon ? 0.04 : isScarf ? 0.32 : 0.12,
        maxAngleRad: isChignon ? THREE.MathUtils.degToRad(10) : THREE.MathUtils.degToRad(26),
      });
    }
  }

  public get count(): number {
    return this.joints.length;
  }

  public update(dt: number): void {
    if (this.joints.length === 0) return;
    const stepDt = Math.min(dt, 0.033);
    this.time += stepDt;
    const breezeX = Math.sin(this.time * 1.15) * 0.08 + Math.sin(this.time * 2.3) * 0.03;
    const breezeZ = Math.cos(this.time * 0.85) * 0.05;

    for (const j of this.joints) {
      const parent = j.bone.parent;
      if (!parent) continue;
      // Restore rest local orientation first so solver doesn't accumulate drift across frames
      j.bone.quaternion.copy(j.parentRestLocalQuat);
      j.bone.updateWorldMatrix(true, false);

      j.bone.getWorldPosition(this.tmpHeadW);
      j.bone.getWorldQuaternion(this.tmpParentQuatW);

      this.tmpDirIdeal.copy(j.restDirLocal).applyQuaternion(this.tmpParentQuatW).normalize();
      this.tmpIdealTipW.copy(this.tmpHeadW).addScaledVector(this.tmpDirIdeal, j.boneLen);

      // Damped Verlet integration + subtle boutique breeze + gravity pull
      this.tmpVel.subVectors(j.curTipW, j.prevTipW).multiplyScalar(1 - j.drag);
      j.prevTipW.copy(j.curTipW);
      j.curTipW.add(this.tmpVel);
      j.curTipW.x += breezeX * stepDt * stepDt * 3.5;
      j.curTipW.y -= j.gravityScale * stepDt * stepDt * 9.8;
      j.curTipW.z += breezeZ * stepDt * stepDt * 3.5;

      // Spring pull back toward animated rest tip
      j.curTipW.lerp(this.tmpIdealTipW, j.stiffness);

      // Re-project tip onto fixed bone length sphere
      this.tmpDirCur.subVectors(j.curTipW, this.tmpHeadW);
      if (this.tmpDirCur.lengthSq() < 1e-8) {
        this.tmpDirCur.copy(this.tmpDirIdeal);
      } else {
        this.tmpDirCur.normalize();
      }

      // Clamp maximum angular swing to guarantee zero neck/shoulder clipping
      const dot = THREE.MathUtils.clamp(this.tmpDirIdeal.dot(this.tmpDirCur), -1, 1);
      const ang = Math.acos(dot);
      if (ang > j.maxAngleRad) {
        const t = j.maxAngleRad / ang;
        this.tmpDirCur.lerp(this.tmpDirIdeal, 1 - t).normalize();
      }
      j.curTipW.copy(this.tmpHeadW).addScaledVector(this.tmpDirCur, j.boneLen);

      // Apply swing delta rotation directly in bone-parent local frame
      this.tmpParentInvW.copy(this.tmpParentQuatW).invert();
      this.tmpDesiredLocalDir.copy(this.tmpDirCur).applyQuaternion(this.tmpParentInvW).normalize();
      this.tmpSwingQuat.setFromUnitVectors(j.restDirLocal, this.tmpDesiredLocalDir);
      this.tmpDeltaQuat.copy(j.parentRestLocalQuat).multiply(this.tmpSwingQuat);
      j.bone.quaternion.copy(this.tmpDeltaQuat);
      j.bone.updateWorldMatrix(false, true);
    }
  }
}
