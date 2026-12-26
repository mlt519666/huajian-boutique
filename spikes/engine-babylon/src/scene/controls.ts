import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import { SHOP_CAMERA_PRESETS, type CameraSpec } from '../bench/cameras';

const DEG_TO_RAD = Math.PI / 180;

export interface CameraRig {
  camera: ArcRotateCamera;
  applySpecImmediate: (spec: CameraSpec) => void;
  setOrbitTourAngle: (phaseRad: number) => void;
  dispose: () => void;
}

export function createCameraRig(scene: Scene, canvas: HTMLCanvasElement): CameraRig {
  const initial = SHOP_CAMERA_PRESETS.CAM_OVERVIEW;
  const camera = new ArcRotateCamera(
    'fleur_main_cam',
    Math.PI * 0.5,
    Math.PI * 0.42,
    6.8,
    initial.target.clone(),
    scene
  );

  // Exact right-handed framing matching Three.js PerspectiveCamera vertical FOV.
  camera.fovMode = ArcRotateCamera.FOVMODE_VERTICAL_FIXED;
  camera.fov = initial.fovDeg * DEG_TO_RAD;
  camera.minZ = 0.08;
  camera.maxZ = 60.0;
  camera.lowerRadiusLimit = 0.28;
  camera.upperRadiusLimit = 10.5;
  camera.lowerBetaLimit = 0.12;
  camera.upperBetaLimit = Math.PI * 0.495;
  camera.wheelDeltaPercentage = 0.015;
  camera.panningSensibility = 1600;
  camera.inertia = 0.88;
  camera.setTarget(initial.target.clone());
  camera.setPosition(initial.position.clone());
  camera.attachControl(canvas, true);
  scene.activeCamera = camera;

  const applySpecImmediate = (spec: CameraSpec): void => {
    const prevInertia = camera.inertia;
    camera.inertia = 0;
    camera.inertialAlphaOffset = 0;
    camera.inertialBetaOffset = 0;
    camera.inertialRadiusOffset = 0;
    camera.inertialPanningX = 0;
    camera.inertialPanningY = 0;
    camera.fov = spec.fovDeg * DEG_TO_RAD;
    camera.setTarget(spec.target.clone());
    camera.setPosition(spec.position.clone());
    camera.getViewMatrix(true);
    camera.inertia = prevInertia;
  };

  const setOrbitTourAngle = (phaseRad: number): void => {
    // Gentle interior showcase sweep around the center island staying clear of walls.
    const tx = Math.sin(phaseRad * 0.5) * 0.45;
    const tz = -0.95 + Math.cos(phaseRad * 0.5) * 0.3;
    const cx = Math.sin(phaseRad) * 2.5;
    const cz = 2.65 + Math.cos(phaseRad) * 1.15;
    const cy = 2.05 + Math.sin(phaseRad * 1.5) * 0.35;
    applySpecImmediate({
      position: new Vector3(cx, cy, cz),
      target: new Vector3(tx, 1.15, tz),
      fovDeg: 54,
    });
  };

  const dispose = (): void => {
    camera.detachControl();
    camera.dispose();
  };

  return { camera, applySpecImmediate, setOrbitTourAngle, dispose };
}
