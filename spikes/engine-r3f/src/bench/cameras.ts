import type { CameraPresetId, CharacterCameraPresetId, ShopCameraPresetId } from './types';

export interface CameraSpec {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  mobileFov?: number;
}

export const SHOP_CAMERAS: Record<ShopCameraPresetId, CameraSpec> = {
  CAM_OVERVIEW: {
    position: [0.0, 3.15, 4.65],
    target: [0.0, 1.15, -1.8],
    fov: 58,
    mobileFov: 72,
  },
  CAM_BOUTIQUE_MERCH: {
    position: [-2.35, 1.58, 3.65],
    target: [1.4, 1.25, -2.2],
    fov: 52,
    mobileFov: 66,
  },
  CAM_HERO_MEDIUM: {
    position: [1.65, 1.48, 2.75],
    target: [0.35, 1.05, 0.7],
    fov: 46,
    mobileFov: 60,
  },
  CAM_PORTRAIT_MOBILE: {
    position: [0.18, 1.54, 3.85],
    target: [0.2, 1.12, 0.45],
    fov: 58,
    mobileFov: 58,
  },
};

export const CHARACTER_PRESET_SET = new Set<string>([
  'FACE_FRONT',
  'FACE_3Q_LEFT',
  'FACE_3Q_RIGHT',
  'FACE_PROFILE',
  'FACE_MACRO_EYE_JAW',
  'WALK_STRIDE_BURST',
]);

export function isCharacterPreset(id: CameraPresetId): id is CharacterCameraPresetId {
  return CHARACTER_PRESET_SET.has(id);
}

export function isShopPreset(id: CameraPresetId): id is ShopCameraPresetId {
  return id in SHOP_CAMERAS;
}

/**
 * Computes character close-up camera position/target relative to the character's
 * forward basis (yawDeg = rotationYDeg in degrees) and live Head world Y/XZ.
 * Writes directly into pre-allocated tuples/out objects to avoid GC pressure.
 */
export function computeCharacterCameraPose(
  presetId: CharacterCameraPresetId,
  rootX: number,
  rootZ: number,
  headX: number,
  headY: number,
  headZ: number,
  yawDeg: number,
  outPos: [number, number, number],
  outTarget: [number, number, number],
): number {
  const yawRad = (yawDeg * Math.PI) / 180;
  // Local +Z faces forward in standard glTF character rigs
  const forwardX = Math.sin(yawRad);
  const forwardZ = Math.cos(yawRad);
  const rightX = Math.cos(yawRad);
  const rightZ = -Math.sin(yawRad);

  const setFromAngleDist = (
    cx: number,
    cy: number,
    cz: number,
    angleDeg: number,
    dist: number,
    yOffset = 0,
  ) => {
    const a = (angleDeg * Math.PI) / 180;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const dx = forwardX * ca + rightX * sa;
    const dz = forwardZ * ca + rightZ * sa;
    outPos[0] = cx + dx * dist;
    outPos[1] = cy + yOffset;
    outPos[2] = cz + dz * dist;
    outTarget[0] = cx;
    outTarget[1] = cy;
    outTarget[2] = cz;
  };

  switch (presetId) {
    case 'FACE_FRONT':
      setFromAngleDist(headX, headY, headZ, 0, 0.75, 0.0);
      return 34;
    case 'FACE_3Q_LEFT':
      setFromAngleDist(headX, headY, headZ, 37, 0.75, 0.0);
      return 34;
    case 'FACE_3Q_RIGHT':
      setFromAngleDist(headX, headY, headZ, -37, 0.75, 0.0);
      return 34;
    case 'FACE_PROFILE':
      setFromAngleDist(headX, headY, headZ, 90, 0.85, 0.0);
      return 34;
    case 'FACE_MACRO_EYE_JAW':
      setFromAngleDist(headX, headY - 0.02, headZ, 15, 0.4, 0.0);
      return 32;
    case 'WALK_STRIDE_BURST':
      setFromAngleDist(rootX, 0.92, rootZ, 52, 2.8, 0.14);
      return 42;
  }
}
