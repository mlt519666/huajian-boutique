import * as THREE from 'three';
import type { BenchLayout, CameraPresetId, CharacterCameraPresetId } from '../types';

export interface ResolvedCameraPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fovDeg: number;
  isCharacterAudit: boolean;
  focusWorldPos?: THREE.Vector3;
}

const CHAR_PRESETS = new Set<string>([
  'FACE_FRONT',
  'FACE_3Q_LEFT',
  'FACE_3Q_RIGHT',
  'FACE_PROFILE',
  'FACE_PROFILE_L',
  'FACE_PROFILE_R',
  'FACE_MACRO_EYE',
  'FACE_MACRO_EYE_JAW',
  'FACE_MACRO_JAW_NECK',
  'FACE_SMILE_BLINK',
  'GAIT_SIDE',
  'GAIT_FRONT',
  'GAIT_BACK',
  'GAIT_3Q',
  'WALK_STRIDE_BURST',
]);

export function isCharacterPreset(id: CameraPresetId): id is CharacterCameraPresetId {
  return CHAR_PRESETS.has(id);
}

export function resolveCameraPreset(
  presetId: CameraPresetId,
  layout: BenchLayout | null,
  aspect: number,
  charHeadWorldPos: THREE.Vector3,
  charBaseWorldPos: THREE.Vector3,
  charRotationYRad: number,
): ResolvedCameraPose {
  const isPortrait = aspect < 0.85;

  if (presetId === 'CAM_OVERVIEW') {
    const def = layout?.cameras?.CAM_OVERVIEW;
    return {
      position: new THREE.Vector3(...(def?.position ?? [0.0, 3.15, 4.65])),
      target: new THREE.Vector3(...(def?.target ?? [0.0, 1.15, -1.8])),
      fovDeg: isPortrait ? (def?.mobileFovDeg ?? 72) : (def?.fovDeg ?? 58),
      isCharacterAudit: false,
    };
  }
  if (presetId === 'CAM_BOUTIQUE_MERCH') {
    const def = layout?.cameras?.CAM_BOUTIQUE_MERCH;
    return {
      position: new THREE.Vector3(...(def?.position ?? [-2.35, 1.58, 3.65])),
      target: new THREE.Vector3(...(def?.target ?? [1.4, 1.25, -2.2])),
      fovDeg: isPortrait ? (def?.mobileFovDeg ?? 66) : (def?.fovDeg ?? 52),
      isCharacterAudit: false,
    };
  }
  if (presetId === 'CAM_HERO_MEDIUM') {
    return {
      position: new THREE.Vector3(1.65, 1.48, 2.75),
      target: new THREE.Vector3(0.35, 1.05, 0.7),
      fovDeg: 46,
      isCharacterAudit: false,
    };
  }
  if (presetId === 'CAM_PORTRAIT_MOBILE') {
    return {
      position: new THREE.Vector3(0.18, 1.54, 3.85),
      target: new THREE.Vector3(0.2, 1.12, 0.45),
      fovDeg: 58,
      isCharacterAudit: false,
    };
  }

  const deg = Math.PI / 180;
  const yawOffset = (degOffset: number): THREE.Vector3 => {
    const yaw = charRotationYRad + degOffset * deg;
    return new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  };

  const makeFaceShot = (degOffset: number, dist: number, fovDeg: number, dy = 0): ResolvedCameraPose => {
    const target = charHeadWorldPos.clone();
    target.y += dy;
    return {
      position: target.clone().addScaledVector(yawOffset(degOffset), dist),
      target,
      fovDeg,
      isCharacterAudit: true,
      focusWorldPos: target.clone(),
    };
  };

  if (presetId === 'FACE_FRONT') return makeFaceShot(0, 0.72, 36);
  if (presetId === 'FACE_3Q_LEFT') return makeFaceShot(37, 0.72, 36);
  if (presetId === 'FACE_3Q_RIGHT') return makeFaceShot(-37, 0.72, 36);
  if (presetId === 'FACE_PROFILE' || presetId === 'FACE_PROFILE_L') return makeFaceShot(90, 0.8, 35);
  if (presetId === 'FACE_PROFILE_R') return makeFaceShot(-90, 0.8, 35);
  if (presetId === 'FACE_MACRO_EYE' || presetId === 'FACE_MACRO_EYE_JAW') return makeFaceShot(12, 0.36, 32, -0.01);
  if (presetId === 'FACE_MACRO_JAW_NECK') return makeFaceShot(-20, 0.48, 34, -0.085);
  if (presetId === 'FACE_SMILE_BLINK') return makeFaceShot(10, 0.62, 35, -0.01);

  // Full-body gait presets: head-to-toe 0m -> 1.75m with generous breathing margins & floor shadow
  const bodyCenter = new THREE.Vector3(charBaseWorldPos.x, 0.88, charBaseWorldPos.z);
  const makeGaitShot = (degOffset: number, dist: number, eyeY = 0.96, fovDeg = 42): ResolvedCameraPose => {
    const dir = yawOffset(degOffset);
    return {
      position: new THREE.Vector3(bodyCenter.x + dir.x * dist, eyeY, bodyCenter.z + dir.z * dist),
      target: bodyCenter.clone(),
      fovDeg,
      isCharacterAudit: true,
      focusWorldPos: charHeadWorldPos.clone(),
    };
  };

  if (presetId === 'GAIT_SIDE') return makeGaitShot(90, 3.15, 0.96, 42);
  if (presetId === 'GAIT_FRONT') return makeGaitShot(0, 3.15, 0.96, 42);
  if (presetId === 'GAIT_BACK') return makeGaitShot(180, 3.15, 0.96, 42);
  if (presetId === 'GAIT_3Q') return makeGaitShot(38, 3.25, 1.0, 42);

  // WALK_STRIDE_BURST fallback
  return makeGaitShot(38, 2.8, 1.2, 44);
}
