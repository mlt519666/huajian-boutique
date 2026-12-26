/**
 * High-craft locomotion & gait state machine (`idle / walk / run / stop / turn`).
 * Camera-relative WASD + Shift sprint, click-to-move A* interruption, critically-damped
 * smoothDamp accel/brake, shortest-angle turning with bank lean, 0.20s Inertialization,
 * and speed-matched animation timeScale.
 */

import { PLAYER_CAPSULE_RADIUS, resolveCapsuleMove, sampleFloorHeight } from './colliders.ts';
import { createWalkableGrid, type NavPoint, type WalkableGrid } from './navGrid.ts';

export type GaitState = 'idle' | 'walk' | 'run' | 'stop' | 'turn';

export interface GaitInput {
  forward: number;
  right: number;
  sprint: boolean;
  /** Camera orbit yaw (0 = camera south looking north toward -Z). */
  cameraYawRad: number;
  movementLocked?: boolean;
}

export interface GaitTelemetry {
  state: GaitState;
  speed: number;
  yaw: number;
  footSlipM: number;
  minFootY: number;
  activePathLen: number;
  blockedByCollider: boolean;
  animTimeScale: number;
  inertializeAlpha: number;
  inertializeSeq: number;
  leanAngleRad: number;
  floorY: number;
}

export interface GaitControllerConfig {
  walkSpeed: number;
  runSpeed: number;
  walkClipNominalSpeed: number;
  runClipNominalSpeed: number;
  accelSmoothTime: number;
  brakeSmoothTime: number;
  turnMaxSpeedRad: number;
  turnSmoothTime: number;
  turnInPlaceThresholdRad: number;
  inertializeDuration: number;
  capsuleRadius: number;
  waypointArriveRadius: number;
}

export const DEFAULT_GAIT_CONFIG: GaitControllerConfig = {
  walkSpeed: 1.35,
  runSpeed: 3.45,
  walkClipNominalSpeed: 1.35,
  runClipNominalSpeed: 3.45,
  accelSmoothTime: 0.14,
  brakeSmoothTime: 0.18,
  turnMaxSpeedRad: 9.2,
  turnSmoothTime: 0.08,
  turnInPlaceThresholdRad: (55 * Math.PI) / 180,
  inertializeDuration: 0.2,
  capsuleRadius: PLAYER_CAPSULE_RADIUS,
  waypointArriveRadius: 0.14,
};

const wrapAngleRad = (a: number): number => {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
};

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

function smoothDampScalar(
  current: number, target: number, velocityRef: { value: number },
  smoothTime: number, dt: number, maxSpeed: number = Infinity,
): number {
  const safeTime = Math.max(0.0001, smoothTime);
  const omega = 2 / safeTime;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);

  const maxChange = maxSpeed * safeTime;
  const change = clamp(current - target, -maxChange, maxChange);
  const clampedTarget = current - change;
  const temp = (velocityRef.value + omega * change) * dt;
  velocityRef.value = (velocityRef.value - omega * temp) * exp;

  let output = clampedTarget + (change + temp) * exp;
  if ((target - current > 0) === (output > target)) {
    output = target;
    velocityRef.value = (output - target) / Math.max(dt, 1e-5);
  }
  return output;
}

export class GaitController {
  readonly config: GaitControllerConfig;
  readonly navGrid: WalkableGrid;

  x: number;
  z: number;
  y: number;
  yaw: number;

  private vx = 0;
  private vz = 0;
  private velAccelX = { value: 0 };
  private velAccelZ = { value: 0 };
  private yawVel = { value: 0 };
  private leanAngle = 0;
  private prevState: GaitState = 'idle';
  private state: GaitState = 'idle';
  private stopTimer = 0;
  private inertializeRemaining = 0;
  private inertializeSeq = 0;
  private activePath: NavPoint[] = [];
  private blockedByCollider = false;
  private footSlipM = 0;
  private minFootY = 0;
  private animTimeScale = 1;
  private lastBlockedIds: readonly string[] = [];

  constructor(
    startX: number = 0, startZ: number = 4.2, startYawRad: number = Math.PI,
    navGrid?: WalkableGrid, config: Partial<GaitControllerConfig> = {},
  ) {
    this.config = { ...DEFAULT_GAIT_CONFIG, ...config };
    this.navGrid = navGrid ?? createWalkableGrid(0.3);
    this.x = startX;
    this.z = startZ;
    this.y = sampleFloorHeight(startX, startZ);
    this.yaw = wrapAngleRad(startYawRad);
  }

  getActivePath(): readonly NavPoint[] { return this.activePath; }
  getLastBlockedIds(): readonly string[] { return this.lastBlockedIds; }

  setMoveTarget(goalX: number, goalZ: number): boolean {
    const path = this.navGrid.findPath(this.x, this.z, goalX, goalZ);
    this.activePath = path;
    return path.length > 0;
  }

  clearPath(): void { this.activePath = []; }

  setFootMetrics(footSlipM: number, minFootY: number): void {
    this.footSlipM = footSlipM;
    this.minFootY = minFootY;
  }

  teleport(x: number, z: number, yawRad?: number): void {
    this.x = x;
    this.z = z;
    this.y = sampleFloorHeight(x, z);
    if (yawRad !== undefined) this.yaw = wrapAngleRad(yawRad);
    this.vx = 0;
    this.vz = 0;
    this.velAccelX.value = 0;
    this.velAccelZ.value = 0;
    this.yawVel.value = 0;
    this.leanAngle = 0;
    this.activePath = [];
    this.blockedByCollider = false;
    this.lastBlockedIds = [];
    this.transitionState('idle');
  }

  private transitionState(next: GaitState): void {
    if (next === this.state) return;
    this.prevState = this.state;
    this.state = next;
    if (this.prevState !== next) {
      this.inertializeRemaining = this.config.inertializeDuration;
      this.inertializeSeq++;
    }
    if (next === 'stop') this.stopTimer = this.config.brakeSmoothTime;
  }

  update(dtRaw: number, input: GaitInput): GaitTelemetry {
    const dt = clamp(dtRaw, 1 / 240, 0.05);
    const cfg = this.config;
    let wishX = 0;
    let wishZ = 0;
    let wantsSprint = input.sprint;
    let hasManualInput = false;

    if (!input.movementLocked) {
      const mag = Math.hypot(input.forward, input.right);
      if (mag > 0.08) {
        hasManualInput = true;
        if (this.activePath.length > 0) this.activePath = [];
        const nf = input.forward / Math.max(1, mag);
        const nr = input.right / Math.max(1, mag);
        const fwdX = -Math.sin(input.cameraYawRad);
        const fwdZ = -Math.cos(input.cameraYawRad);
        const rightX = Math.cos(input.cameraYawRad);
        const rightZ = -Math.sin(input.cameraYawRad);
        wishX = fwdX * nf + rightX * nr;
        wishZ = fwdZ * nf + rightZ * nr;
        const wLen = Math.hypot(wishX, wishZ);
        if (wLen > 1e-5) { wishX /= wLen; wishZ /= wLen; }
      }
    }

    if (!hasManualInput && !input.movementLocked && this.activePath.length > 0) {
      while (this.activePath.length > 0) {
        const wp = this.activePath[0];
        const dist = Math.hypot(wp.x - this.x, wp.z - this.z);
        if (dist <= cfg.waypointArriveRadius) this.activePath.shift();
        else {
          wishX = (wp.x - this.x) / dist;
          wishZ = (wp.z - this.z) / dist;
          wantsSprint = wantsSprint && dist > 1.8;
          break;
        }
      }
    }

    const hasWish = Math.hypot(wishX, wishZ) > 0.05;
    const targetSpeed = hasWish ? (wantsSprint ? cfg.runSpeed : cfg.walkSpeed) : 0;
    const smoothTime = hasWish ? cfg.accelSmoothTime : cfg.brakeSmoothTime;
    this.vx = smoothDampScalar(this.vx, wishX * targetSpeed, this.velAccelX, smoothTime, dt);
    this.vz = smoothDampScalar(this.vz, wishZ * targetSpeed, this.velAccelZ, smoothTime, dt);

    if (!hasWish && Math.hypot(this.vx, this.vz) < 0.035) {
      this.vx = 0; this.vz = 0; this.velAccelX.value = 0; this.velAccelZ.value = 0;
    }

    const resolved = resolveCapsuleMove(
      { x: this.x, z: this.z },
      { x: this.vx * dt, z: this.vz * dt },
      cfg.capsuleRadius,
    );
    const actualDx = resolved.x - this.x;
    const actualDz = resolved.z - this.z;
    this.x = resolved.x;
    this.z = resolved.z;
    this.y = sampleFloorHeight(this.x, this.z);
    this.blockedByCollider = resolved.blocked;
    this.lastBlockedIds = resolved.hitIds;

    if (resolved.blocked && dt > 1e-5) {
      this.vx = this.vx * 0.4 + (actualDx / dt) * 0.6;
      this.vz = this.vz * 0.4 + (actualDz / dt) * 0.6;
    }

    const speed = Math.hypot(this.vx, this.vz);
    let yawDelta = 0;
    if (speed > 0.08) {
      const moveYaw = Math.atan2(this.vx, this.vz);
      yawDelta = wrapAngleRad(moveYaw - this.yaw);
      this.yaw = wrapAngleRad(smoothDampScalar(this.yaw, this.yaw + yawDelta, this.yawVel, cfg.turnSmoothTime, dt, cfg.turnMaxSpeedRad));
    } else if (hasWish) {
      const targetYaw = Math.atan2(wishX, wishZ);
      yawDelta = wrapAngleRad(targetYaw - this.yaw);
      this.yaw = wrapAngleRad(smoothDampScalar(this.yaw, this.yaw + yawDelta, this.yawVel, cfg.turnSmoothTime * 1.3, dt, cfg.turnMaxSpeedRad * 0.85));
    } else {
      this.yawVel.value = 0;
    }

    const targetLean = speed > 1.0 ? clamp(-yawDelta * 0.22 * (speed / cfg.runSpeed), -0.12, 0.12) : 0;
    this.leanAngle += (targetLean - this.leanAngle) * (1 - Math.exp(-10 * dt));

    if (this.stopTimer > 0) this.stopTimer = Math.max(0, this.stopTimer - dt);
    if (speed > 2.2) {
      this.transitionState('run');
      this.animTimeScale = clamp(speed / cfg.runClipNominalSpeed, 0.55, 1.35);
    } else if (speed > 0.22) {
      this.transitionState('walk');
      this.animTimeScale = clamp(speed / cfg.walkClipNominalSpeed, 0.45, 1.35);
    } else if (!hasWish && (this.state === 'walk' || this.state === 'run')) {
      this.transitionState('stop');
      this.animTimeScale = 0.8;
    } else if (this.state === 'stop' && this.stopTimer > 0 && speed > 0.035) {
      this.animTimeScale = Math.max(0.4, speed / cfg.walkClipNominalSpeed);
    } else if (Math.abs(yawDelta) > cfg.turnInPlaceThresholdRad) {
      this.transitionState('turn');
      this.animTimeScale = 0.9;
    } else {
      this.transitionState('idle');
      this.animTimeScale = 1.0;
    }

    if (this.inertializeRemaining > 0) this.inertializeRemaining = Math.max(0, this.inertializeRemaining - dt);
    return this.getTelemetry();
  }

  getTelemetry(): GaitTelemetry {
    return {
      state: this.state,
      speed: Math.hypot(this.vx, this.vz),
      yaw: this.yaw,
      footSlipM: this.footSlipM,
      minFootY: this.minFootY,
      activePathLen: this.activePath.length,
      blockedByCollider: this.blockedByCollider,
      animTimeScale: this.animTimeScale,
      inertializeAlpha: this.config.inertializeDuration > 0 ? this.inertializeRemaining / this.config.inertializeDuration : 0,
      inertializeSeq: this.inertializeSeq,
      leanAngleRad: this.leanAngle,
      floorY: this.y,
    };
  }
}
