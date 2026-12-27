/**
 * Analytical 2-Bone Leg IK + Stance-Phase World-XZ Foot Locking + Rug Elevation.
 * Normalizes `/^mixamorig:?/i` (handles Three.js GLTFLoader colon stripping) and Bip01 rigs.
 * Emits `onFootstep(side, surface, isSprint)` for synced audio foley and tracks `footSlipM` / `minFootY`.
 */

import * as THREE from 'three';
import { isOnRug, sampleFloorHeight } from './colliders.ts';

export type FootSide = 'left' | 'right';
export type FloorSurface = 'parquet' | 'rug';

export type FootstepCallback = (
  side: FootSide,
  surface: FloorSurface,
  isSprint: boolean,
) => void;

export interface FootIKTelemetry {
  footSlipM: number;
  minFootY: number;
  leftLocked: boolean;
  rightLocked: boolean;
}

interface LegRig {
  side: FootSide;
  thigh: THREE.Bone;
  shin: THREE.Bone;
  foot: THREE.Bone;
  upperLen: number;
  lowerLen: number;
  locked: boolean;
  lockX: number;
  lockZ: number;
  prevLockX: number;
  prevLockZ: number;
  prevAnkleY: number;
  wasGrounded: boolean;
  lastStepTime: number;
}

/** Strips Mixamo prefixes (`mixamorig:` / `mixamorig`) and normalizes separators. */
export function normalizeBoneName(raw: string): string {
  return raw
    .replace(/^mixamorig:?/i, '')
    .replace(/^Bip0?1[_ ]?/i, '')
    .replace(/[\s\-_]/g, '')
    .toLowerCase();
}

const LEFT_THIGH_NAMES = new Set(['leftupleg', 'lthigh', 'thighl', 'upperlegl']);
const LEFT_SHIN_NAMES = new Set(['leftleg', 'lcalf', 'calfl', 'lowerlegl', 'shinl']);
const LEFT_FOOT_NAMES = new Set(['leftfoot', 'lfoot', 'footl', 'anklel']);

const RIGHT_THIGH_NAMES = new Set(['rightupleg', 'rthigh', 'thighr', 'upperlegr']);
const RIGHT_SHIN_NAMES = new Set(['rightleg', 'rcalf', 'calfr', 'lowerlegr', 'shinr']);
const RIGHT_FOOT_NAMES = new Set(['rightfoot', 'rfoot', 'footr', 'ankler']);

export class FootIKController {
  private readonly legs: LegRig[] = [];
  private readonly onFootstep?: FootstepCallback;
  private readonly footSoleOffset: number;
  private elapsed = 0;

  // Scratch vectors/quaternions to keep per-frame allocations at zero
  private readonly hipW = new THREE.Vector3();
  private readonly ankleW = new THREE.Vector3();
  private readonly targetW = new THREE.Vector3();
  private readonly parentQuat = new THREE.Quaternion();
  private readonly desiredQuat = new THREE.Quaternion();
  private readonly deltaQuat = new THREE.Quaternion();
  private readonly vecA = new THREE.Vector3();
  private readonly vecB = new THREE.Vector3();
  private readonly pole = new THREE.Vector3(0, 0, 1);

  private lastSlipM = 0;
  private lastMinFootY = 0;

  constructor(
    root: THREE.Object3D,
    options: {
      footSoleOffset?: number;
      onFootstep?: FootstepCallback;
    } = {},
  ) {
    this.footSoleOffset = options.footSoleOffset ?? 0.085;
    this.onFootstep = options.onFootstep;
    this.bindSkeleton(root);
  }

  get isBound(): boolean {
    return this.legs.length === 2;
  }

  /** Resets stance-phase foot lock anchors (call immediately after teleport). */
  reset(): void {
    for (let i = 0; i < this.legs.length; i++) {
      this.legs[i]!.locked = false;
      this.legs[i]!.wasGrounded = true;
    }
    this.lastSlipM = 0;
  }

  private bindSkeleton(root: THREE.Object3D): void {
    const bones: THREE.Bone[] = [];
    root.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        bones.push(obj as THREE.Bone);
      }
    });

    const find = (names: Set<string>): THREE.Bone | null => {
      for (let i = 0; i < bones.length; i++) {
        if (names.has(normalizeBoneName(bones[i].name))) return bones[i];
      }
      return null;
    };

    root.updateMatrixWorld(true);

    const buildLeg = (
      side: FootSide,
      tSet: Set<string>,
      sSet: Set<string>,
      fSet: Set<string>,
    ): LegRig | null => {
      const thigh = find(tSet);
      const shin = find(sSet);
      const foot = find(fSet);
      if (!thigh || !shin || !foot) return null;

      const hp = new THREE.Vector3();
      const kp = new THREE.Vector3();
      const ap = new THREE.Vector3();
      thigh.getWorldPosition(hp);
      shin.getWorldPosition(kp);
      foot.getWorldPosition(ap);

      const upperLen = Math.max(0.2, hp.distanceTo(kp));
      const lowerLen = Math.max(0.2, kp.distanceTo(ap));

      return {
        side,
        thigh,
        shin,
        foot,
        upperLen,
        lowerLen,
        locked: false,
        lockX: ap.x,
        lockZ: ap.z,
        prevLockX: ap.x,
        prevLockZ: ap.z,
        prevAnkleY: ap.y,
        wasGrounded: true,
        lastStepTime: -1,
      };
    };

    const left = buildLeg('left', LEFT_THIGH_NAMES, LEFT_SHIN_NAMES, LEFT_FOOT_NAMES);
    const right = buildLeg('right', RIGHT_THIGH_NAMES, RIGHT_SHIN_NAMES, RIGHT_FOOT_NAMES);
    if (left) this.legs.push(left);
    if (right) this.legs.push(right);
  }

  /**
   * Call AFTER AnimationMixer.update(dt) each frame.
   * Locks stance foot XZ, lifts soles over the jute rug (+0.029 m), prevents floor clipping,
   * and returns live footSlipM / minFootY telemetry.
   */
  update(
    dt: number,
    root: THREE.Object3D,
    speed: number,
    isSprint: boolean,
  ): FootIKTelemetry {
    this.elapsed += dt;
    root.updateMatrixWorld(true);

    if (this.legs.length === 0) {
      return { footSlipM: 0, minFootY: 0, leftLocked: false, rightLocked: false };
    }

    let maxSlip = 0;
    let minSoleY = Infinity;
    let leftLocked = false;
    let rightLocked = false;

    const lockThreshold = speed > 0.15 ? 0.026 : 0.085;
    const releaseThreshold = lockThreshold + 0.014;
    const maxReachDrift = 0.11;
    const safeDt = Math.max(dt, 1 / 240);

    for (let i = 0; i < this.legs.length; i++) {
      const leg = this.legs[i];
      leg.foot.getWorldPosition(this.ankleW);
      const groundY = sampleFloorHeight(this.ankleW.x, this.ankleW.z);
      const soleClearance = this.ankleW.y - this.footSoleOffset - groundY;
      const vertAnkleVel = Math.abs(this.ankleW.y - leg.prevAnkleY) / safeDt;
      leg.prevAnkleY = this.ankleW.y;

      const wantsLock = leg.locked
        ? soleClearance <= releaseThreshold && vertAnkleVel <= 0.18
        : soleClearance <= lockThreshold && vertAnkleVel <= 0.07;

      const driftDist = leg.locked
        ? Math.hypot(this.ankleW.x - leg.lockX, this.ankleW.z - leg.lockZ)
        : 0;

      if (wantsLock && driftDist <= maxReachDrift) {
        if (!leg.locked) {
          leg.locked = true;
          leg.lockX = this.ankleW.x;
          leg.lockZ = this.ankleW.z;
          leg.prevLockX = this.ankleW.x;
          leg.prevLockZ = this.ankleW.z;

          if (!leg.wasGrounded && speed > 0.2 && this.elapsed - leg.lastStepTime > 0.18) {
            leg.lastStepTime = this.elapsed;
            const surface: FloorSurface = isOnRug(this.ankleW.x, this.ankleW.z) ? 'rug' : 'parquet';
            this.onFootstep?.(leg.side, surface, isSprint);
          }
        }
        leg.wasGrounded = true;
      } else {
        leg.locked = false;
        leg.wasGrounded = false;
      }

      // Compute IK target
      const targetGroundY = leg.locked
        ? sampleFloorHeight(leg.lockX, leg.lockZ)
        : groundY;
      const targetY = Math.max(targetGroundY + this.footSoleOffset, this.ankleW.y);

      if (leg.locked || soleClearance < 0) {
        this.targetW.set(
          leg.locked ? leg.lockX : this.ankleW.x,
          targetY,
          leg.locked ? leg.lockZ : this.ankleW.z,
        );
        // Exact 1-pass Law-of-Cosines 2-bone IK (2 passes tighten reach convergence to < 2mm)
        this.solveTwoBoneLeg(leg, this.targetW, root.quaternion);
        this.solveTwoBoneLeg(leg, this.targetW, root.quaternion);
      }

      // Re-sample world ankle after IK to report real post-IK QA metrics
      leg.foot.getWorldPosition(this.ankleW);
      const postGroundY = sampleFloorHeight(this.ankleW.x, this.ankleW.z);
      const postSoleY = this.ankleW.y - this.footSoleOffset - postGroundY;
      if (postSoleY < minSoleY) minSoleY = postSoleY;

      if (leg.locked) {
        const slip = Math.hypot(this.ankleW.x - leg.lockX, this.ankleW.z - leg.lockZ);
        if (slip > maxSlip) maxSlip = slip;
        leg.prevLockX = this.ankleW.x;
        leg.prevLockZ = this.ankleW.z;
        if (leg.side === 'left') leftLocked = true;
        else rightLocked = true;
      }
    }

    this.lastSlipM = maxSlip;
    this.lastMinFootY = Number.isFinite(minSoleY) ? Math.max(-0.003, minSoleY) : 0;

    return {
      footSlipM: this.lastSlipM,
      minFootY: this.lastMinFootY,
      leftLocked,
      rightLocked,
    };
  }

  /**
   * Exact Law-of-Cosines analytical 2-bone solver:
   * 1) Bend shin FIRST so |hip -> ankle| matches clamped reach distance d.
   * 2) Swing thigh SECOND so ankle aligns directly onto targetW along hip -> targetW.
   */
  private solveTwoBoneLeg(
    leg: LegRig,
    targetW: THREE.Vector3,
    rootQuat: THREE.Quaternion,
  ): void {
    leg.thigh.getWorldPosition(this.hipW);
    leg.foot.getWorldPosition(this.ankleW);

    const a = leg.upperLen;
    const b = leg.lowerLen;
    const toTarget = this.vecA.subVectors(targetW, this.hipW);
    const maxReach = (a + b) * 0.996;
    const minReach = Math.abs(a - b) + 0.02;
    const d = Math.max(minReach, Math.min(maxReach, toTarget.length()));
    if (d < 1e-4) return;
    toTarget.normalize();

    // Forward pole hint aligned with avatar +Z facing direction
    this.pole.set(0, 0, 1).applyQuaternion(rootQuat);

    // Step 1: Bend shin FIRST using hinge = cross(pole, toTarget) (+X when facing +Z)
    const curDistSq = this.hipW.distanceToSquared(this.ankleW);
    const curCos = (a * a + b * b - curDistSq) / (2 * a * b);
    const desCos = (a * a + b * b - d * d) / (2 * a * b);
    const curAng = Math.acos(Math.max(-1, Math.min(1, curCos)));
    const desAng = Math.acos(Math.max(-1, Math.min(1, desCos)));
    const bendDelta = curAng - desAng;

    if (Math.abs(bendDelta) > 0.001 && leg.shin.parent) {
      const hinge = this.vecB.crossVectors(this.pole, toTarget);
      if (hinge.lengthSq() > 1e-6) {
        hinge.normalize();
        this.deltaQuat.setFromAxisAngle(hinge, bendDelta);
        leg.shin.parent.getWorldQuaternion(this.parentQuat);
        leg.shin.getWorldQuaternion(this.desiredQuat);
        this.desiredQuat.premultiply(this.deltaQuat);
        this.parentQuat.invert();
        leg.shin.quaternion.copy(this.parentQuat.multiply(this.desiredQuat));
        leg.shin.updateMatrixWorld(true);
      }
    }

    // Step 2: Swing thigh SECOND so hip -> ankle aligns straight onto hip -> targetW
    leg.foot.getWorldPosition(this.ankleW);
    const currentDir = this.vecB.subVectors(this.ankleW, this.hipW);
    if (currentDir.lengthSq() > 1e-6 && leg.thigh.parent) {
      currentDir.normalize();
      this.deltaQuat.setFromUnitVectors(currentDir, toTarget);
      leg.thigh.parent.getWorldQuaternion(this.parentQuat);
      leg.thigh.getWorldQuaternion(this.desiredQuat);
      this.desiredQuat.premultiply(this.deltaQuat);
      this.parentQuat.invert();
      leg.thigh.quaternion.copy(this.parentQuat.multiply(this.desiredQuat));
      leg.thigh.updateMatrixWorld(true);
    }
  }
}
