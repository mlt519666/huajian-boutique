import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { CameraPresetId, CharacterCameraPresetId, ShopCameraPresetId } from './types';

export interface CameraSpec {
  position: Vector3;
  target: Vector3;
  fovDeg: number;
}

const DEG_TO_RAD = Math.PI / 180;

export const SHOP_CAMERA_PRESETS: Record<ShopCameraPresetId, CameraSpec> = {
  CAM_OVERVIEW: {
    position: new Vector3(0.0, 3.15, 4.65),
    target: new Vector3(0.0, 1.15, -1.8),
    fovDeg: 58,
  },
  CAM_BOUTIQUE_MERCH: {
    position: new Vector3(-2.35, 1.58, 3.65),
    target: new Vector3(1.4, 1.25, -2.2),
    fovDeg: 52,
  },
  CAM_HERO_MEDIUM: {
    position: new Vector3(1.65, 1.48, 2.75),
    target: new Vector3(0.35, 1.05, 0.7),
    fovDeg: 46,
  },
  CAM_PORTRAIT_MOBILE: {
    position: new Vector3(0.18, 1.54, 3.85),
    target: new Vector3(0.2, 1.12, 0.45),
    fovDeg: 58,
  },
};

export const CHARACTER_PRESET_IDS: ReadonlySet<string> = new Set<CharacterCameraPresetId>([
  'FACE_FRONT',
  'FACE_3Q_LEFT',
  'FACE_3Q_RIGHT',
  'FACE_PROFILE',
  'FACE_MACRO_EYE_JAW',
  'WALK_STRIDE_BURST',
]);

export function isCharacterPreset(id: CameraPresetId): id is CharacterCameraPresetId {
  return CHARACTER_PRESET_IDS.has(id);
}

/**
 * Computes exact right-handed Y-up framing around the active character's `Head`
 * world position (for face exams) or root position (for `WALK_STRIDE_BURST`).
 */
export function computeCharacterCamera(
  presetId: CharacterCameraPresetId,
  rootWorldPos: Vector3,
  headWorldPos: Vector3,
  facingYawRad: number
): CameraSpec {
  const offsetFromFace = (yawOffsetDeg: number, dist: number, heightDelta = 0): Vector3 => {
    const yaw = facingYawRad + yawOffsetDeg * DEG_TO_RAD;
    return new Vector3(
      headWorldPos.x + Math.sin(yaw) * dist,
      headWorldPos.y + heightDelta,
      headWorldPos.z + Math.cos(yaw) * dist
    );
  };

  switch (presetId) {
    case 'FACE_FRONT':
      return {
        position: offsetFromFace(0, 0.75, 0.01),
        target: new Vector3(headWorldPos.x, headWorldPos.y - 0.02, headWorldPos.z),
        fovDeg: 34,
      };
    case 'FACE_3Q_LEFT':
      return {
        position: offsetFromFace(37, 0.75, 0.01),
        target: new Vector3(headWorldPos.x, headWorldPos.y - 0.02, headWorldPos.z),
        fovDeg: 34,
      };
    case 'FACE_3Q_RIGHT':
      return {
        position: offsetFromFace(-37, 0.75, 0.01),
        target: new Vector3(headWorldPos.x, headWorldPos.y - 0.02, headWorldPos.z),
        fovDeg: 34,
      };
    case 'FACE_PROFILE':
      return {
        position: offsetFromFace(90, 0.85, 0.0),
        target: new Vector3(headWorldPos.x, headWorldPos.y - 0.02, headWorldPos.z),
        fovDeg: 34,
      };
    case 'FACE_MACRO_EYE_JAW':
      return {
        position: offsetFromFace(15, 0.4, 0.02),
        target: new Vector3(headWorldPos.x, headWorldPos.y + 0.01, headWorldPos.z),
        fovDeg: 30,
      };
    case 'WALK_STRIDE_BURST': {
      const yaw = facingYawRad + 34 * DEG_TO_RAD;
      return {
        position: new Vector3(
          rootWorldPos.x + Math.sin(yaw) * 2.8,
          rootWorldPos.y + 1.05,
          rootWorldPos.z + Math.cos(yaw) * 2.8
        ),
        target: new Vector3(rootWorldPos.x, rootWorldPos.y + 0.9, rootWorldPos.z),
        fovDeg: 40,
      };
    }
  }
}
