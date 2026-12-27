/**
 * Third-person spring-damped camera rig with wall pull-in collision avoidance,
 * right-drag orbit, V-key close-up inspection presets, and clean-screen mode API.
 */

import * as THREE from 'three';
import { raycastHorizontalObstacles } from './colliders.ts';

export type CameraPreset =
  | 'follow'
  | 'face_front'
  | 'face_3q'
  | 'eye_macro'
  | 'back_bun'
  | 'full_body';

const PRESET_CYCLE: readonly CameraPreset[] = [
  'follow',
  'face_front',
  'face_3q',
  'eye_macro',
  'back_bun',
  'full_body',
];

export interface CameraRigConfig {
  followDistance: number;
  followHeight: number;
  followLookHeight: number;
  followFov: number;
  wallMargin: number;
  posDampSpeed: number;
  lookDampSpeed: number;
  orbitSensitivity: number;
  minPitchRad: number;
  maxPitchRad: number;
  avatarEyeHeight: number;
}

export const DEFAULT_CAMERA_RIG_CONFIG: CameraRigConfig = {
  followDistance: 2.85,
  followHeight: 1.62,
  followLookHeight: 1.28,
  followFov: 52,
  wallMargin: 0.24,
  posDampSpeed: 10.5,
  lookDampSpeed: 14.0,
  orbitSensitivity: 0.0052,
  minPitchRad: -0.35,
  maxPitchRad: 0.72,
  avatarEyeHeight: 1.56,
};

export interface CameraTargetState {
  x: number;
  y: number;
  z: number;
  yawRad: number;
  eyeHeight?: number;
  velX?: number;
  velZ?: number;
}

export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  readonly config: CameraRigConfig;

  private preset: CameraPreset = 'follow';
  private cleanInspectMode = false;
  private orbitYaw = 0; // Camera sits south (+Z) looking north (-Z) toward the Power Wall
  private orbitPitch = 0.14;
  private zoomOffset = 0;

  private readonly currentPos = new THREE.Vector3(0, 1.95, 6.2);
  private readonly currentLook = new THREE.Vector3(0, 1.28, 3.8);
  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();
  private initialized = false;
  private onCleanModeChange?: (clean: boolean) => void;

  constructor(
    camera: THREE.PerspectiveCamera,
    config: Partial<CameraRigConfig> = {},
    onCleanModeChange?: (clean: boolean) => void,
  ) {
    this.camera = camera;
    this.config = { ...DEFAULT_CAMERA_RIG_CONFIG, ...config };
    this.onCleanModeChange = onCleanModeChange;
  }

  getPreset(): CameraPreset {
    return this.preset;
  }

  /** Yaw facing direction of the camera for camera-relative WASD input. */
  getCameraYawRad(): number {
    return this.orbitYaw;
  }

  /** True when in portrait/macro inspection presets so WASD doesn't break framing. */
  get blocksMovement(): boolean {
    return this.preset !== 'follow';
  }

  isCleanInspectMode(): boolean {
    return this.cleanInspectMode;
  }

  setCleanInspectMode(enabled: boolean): void {
    if (this.cleanInspectMode === enabled) return;
    this.cleanInspectMode = enabled;
    this.onCleanModeChange?.(enabled);
  }

  setPreset(preset: CameraPreset): void {
    this.preset = preset;
    if (preset === 'follow') {
      this.zoomOffset = 0;
    }
  }

  /** Cycles through `follow → face_front → face_3q → eye_macro → back_bun → full_body` (V key). */
  cyclePreset(): CameraPreset {
    const idx = PRESET_CYCLE.indexOf(this.preset);
    const next = PRESET_CYCLE[(idx + 1) % PRESET_CYCLE.length];
    this.setPreset(next);
    return next;
  }

  /** Applies right-mouse or touch-drag orbit rotation delta (radians computed internally). */
  addOrbitDelta(dxPx: number, dyPx: number): void {
    this.orbitYaw -= dxPx * this.config.orbitSensitivity;
    this.orbitPitch = Math.max(
      this.config.minPitchRad,
      Math.min(this.config.maxPitchRad, this.orbitPitch + dyPx * this.config.orbitSensitivity),
    );
  }

  addZoomDelta(deltaY: number): void {
    this.zoomOffset = Math.max(
      -0.8,
      Math.min(1.8, this.zoomOffset + deltaY * 0.0014),
    );
  }

  /** Snaps camera immediately (e.g. initial spawn or automated QA framing). */
  snapToTarget(target: CameraTargetState): void {
    this.computeDesired(target);
    this.currentPos.copy(this.desiredPos);
    this.currentLook.copy(this.desiredLook);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.initialized = true;
  }

  update(dtRaw: number, target: CameraTargetState): void {
    const dt = Math.min(Math.max(dtRaw, 1 / 240), 0.05);
    this.computeDesired(target);

    if (!this.initialized) {
      this.snapToTarget(target);
      return;
    }

    const posAlpha = 1 - Math.exp(-this.config.posDampSpeed * dt);
    const lookAlpha = 1 - Math.exp(-this.config.lookDampSpeed * dt);

    this.currentPos.lerp(this.desiredPos, posAlpha);
    this.currentLook.lerp(this.desiredLook, lookAlpha);

    // Smooth FOV transition for macro vs follow framing
    const targetFov = this.getTargetFov();
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * lookAlpha;
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  private getTargetFov(): number {
    switch (this.preset) {
      case 'eye_macro':
        return 30;
      case 'face_front':
      case 'face_3q':
        return 36;
      case 'back_bun':
        return 38;
      case 'full_body':
        return 42;
      default:
        return this.config.followFov;
    }
  }

  private computeDesired(target: CameraTargetState): void {
    const eyeY = target.y + (target.eyeHeight ?? this.config.avatarEyeHeight);
    const fwdX = Math.sin(target.yawRad);
    const fwdZ = Math.cos(target.yawRad);
    const rightX = Math.cos(target.yawRad);
    const rightZ = -Math.sin(target.yawRad);

    switch (this.preset) {
      case 'face_front': {
        // 0.58 m eye-level frontal portrait to inspect mother-sheet facial fidelity
        this.desiredLook.set(target.x, eyeY - 0.02, target.z);
        this.desiredPos.set(target.x + fwdX * 0.58, eyeY + 0.01, target.z + fwdZ * 0.58);
        break;
      }
      case 'face_3q': {
        const ang = target.yawRad + (36 * Math.PI) / 180;
        this.desiredLook.set(target.x, eyeY - 0.03, target.z);
        this.desiredPos.set(
          target.x + Math.sin(ang) * 0.72,
          eyeY + 0.03,
          target.z + Math.cos(ang) * 0.72,
        );
        break;
      }
      case 'eye_macro': {
        this.desiredLook.set(target.x, eyeY + 0.01, target.z);
        this.desiredPos.set(
          target.x + fwdX * 0.3 + rightX * 0.04,
          eyeY + 0.02,
          target.z + fwdZ * 0.3 + rightZ * 0.04,
        );
        break;
      }
      case 'back_bun': {
        this.desiredLook.set(target.x, eyeY - 0.14, target.z);
        this.desiredPos.set(
          target.x - fwdX * 0.88,
          eyeY + 0.08,
          target.z - fwdZ * 0.88,
        );
        break;
      }
      case 'full_body': {
        this.desiredLook.set(target.x, target.y + 0.9, target.z);
        this.desiredPos.set(
          target.x + fwdX * 2.95 + rightX * 0.25,
          target.y + 1.24,
          target.z + fwdZ * 2.95 + rightZ * 0.25,
        );
        break;
      }
      default: {
        // Spring-damped third-person follow camera orbiting behind avatar
        const rawDist = Math.max(1.2, this.config.followDistance + this.zoomOffset);
        const horizDist = Math.cos(this.orbitPitch) * rawDist;
        const vertOff = Math.sin(this.orbitPitch) * rawDist + this.config.followLookHeight * 0.2;

        // Direction from avatar toward camera
        const dirX = Math.sin(this.orbitYaw);
        const dirZ = Math.cos(this.orbitYaw);
        const hitDist = raycastHorizontalObstacles(
          target.x,
          target.z,
          dirX,
          dirZ,
          horizDist + this.config.wallMargin,
          false,
        );
        const safeDist = Math.max(0.75, hitDist - this.config.wallMargin);

        // Subtle horizontal velocity look-ahead (up to 0.35m) keeps movement framed ahead of avatar
        const vx = target.velX ?? 0;
        const vz = target.velZ ?? 0;
        const spd = Math.hypot(vx, vz);
        const leadScale = spd > 0.05 ? Math.min(0.35, spd * 0.14) / spd : 0;
        const leadX = vx * leadScale;
        const leadZ = vz * leadScale;

        this.desiredLook.set(target.x + leadX, target.y + this.config.followLookHeight, target.z + leadZ);
        this.desiredPos.set(
          target.x + dirX * safeDist,
          Math.max(0.55, Math.min(3.45, target.y + this.config.followHeight * 0.72 + vertOff)),
          target.z + dirZ * safeDist,
        );
        break;
      }
    }
  }
}
