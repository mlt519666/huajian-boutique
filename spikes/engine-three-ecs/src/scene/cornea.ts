import * as THREE from 'three';
import type { EyeTuneParams } from '../types';

export interface CorneaRig {
  leftDome: THREE.Mesh;
  rightDome: THREE.Mesh;
  baseOpacity: number;
  materials: THREE.MeshPhysicalMaterial[];
  setBlinkFactor(factor: number): void;
  dispose(): void;
}

export function parseEyeTuneParams(search = window.location.search): EyeTuneParams {
  const params = new URLSearchParams(search);
  const num = (key: string, fallback: number): number => {
    const raw = params.get(key);
    if (raw === null || raw.trim() === '') return fallback;
    const v = Number(raw);
    return Number.isFinite(v) ? v : fallback;
  };
  return {
    radius: THREE.MathUtils.clamp(num('eyeR', 0.0124), 0.008, 0.018),
    offsetX: num('eyeX', 0),
    offsetY: num('eyeY', 0),
    offsetZ: num('eyeZ', 0),
    opacity: THREE.MathUtils.clamp(num('eyeOp', 0.14), 0.04, 0.35),
  };
}

/**
 * Generates a delicate translucent cornea texture with a subtle dark limbal ring
 * so edges read with wet depth rather than a flat milky sphere.
 */
function createLimbalCorneaTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.5);
    grad.addColorStop(0.0, 'rgba(18, 14, 12, 0.25)');
    grad.addColorStop(0.58, 'rgba(20, 15, 12, 0.38)');
    grad.addColorStop(0.84, 'rgba(12, 9, 8, 0.85)');
    grad.addColorStop(1.0, 'rgba(8, 6, 6, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCorneaMaterial(tex: THREE.CanvasTexture, baseOpacity: number): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    name: 'procedural_wet_cornea',
    color: new THREE.Color(0x161210),
    map: tex,
    transparent: true,
    opacity: baseOpacity,
    roughness: 0.02,
    metalness: 0.0,
    ior: 1.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.015,
    reflectivity: 0.95,
    envMapIntensity: 2.5,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  return mat;
}

function findHeadMeshesForRaycast(root: THREE.Object3D): THREE.Mesh[] {
  const hits: THREE.Mesh[] = [];
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const isHead = mats.some((mat) => /f020_head|f003_head|head/i.test(mat?.name || '') && !/opacity/i.test(mat?.name || ''));
    if (isHead) hits.push(m);
  });
  return hits;
}

/**
 * Raycasts from slightly in front of the eye bone back toward the face along -faceFwd
 * to locate the exact painted iris/cornea surface, preventing floating or bulging eyes.
 */
function snapEyeSurfaceWorld(
  eyeWorld: THREE.Vector3,
  faceFwdWorld: THREE.Vector3,
  headMeshes: THREE.Mesh[],
  raycaster: THREE.Raycaster,
): THREE.Vector3 {
  if (headMeshes.length === 0) {
    return eyeWorld.clone().addScaledVector(faceFwdWorld, 0.011);
  }
  const origin = eyeWorld.clone().addScaledVector(faceFwdWorld, 0.14);
  const dir = faceFwdWorld.clone().negate().normalize();
  raycaster.set(origin, dir);
  raycaster.near = 0.01;
  raycaster.far = 0.25;
  const intersections = raycaster.intersectObjects(headMeshes, false);
  if (intersections.length > 0) {
    return intersections[0].point.clone();
  }
  return eyeWorld.clone().addScaledVector(faceFwdWorld, 0.011);
}

/**
 * Mounts subtle, physically accurate wet corneal domes on left/right eye bones
 * using character-space raycasting so Bip01/Mixamo rotated bone axes never misalign.
 */
export function attachCorneaDomes(
  characterRoot: THREE.Object3D,
  leftEyeBone: THREE.Object3D,
  rightEyeBone: THREE.Object3D,
  tune: EyeTuneParams,
): CorneaRig {
  characterRoot.updateMatrixWorld(true);

  const rootQuat = new THREE.Quaternion();
  characterRoot.getWorldQuaternion(rootQuat);
  const faceFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rootQuat).normalize();
  const faceRight = new THREE.Vector3(-1, 0, 0).applyQuaternion(rootQuat).normalize();
  const faceUp = new THREE.Vector3(0, 1, 0).applyQuaternion(rootQuat).normalize();

  const headMeshes = findHeadMeshesForRaycast(characterRoot);
  const raycaster = new THREE.Raycaster();
  const tex = createLimbalCorneaTexture();

  // Slightly flattened corneal dome cap aligned to face forward
  const geo = new THREE.SphereGeometry(tune.radius, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.56);
  // Orient dome apex (+Y of sphere geometry) toward +Z local space
  geo.rotateX(Math.PI / 2);

  const matL = createCorneaMaterial(tex, tune.opacity);
  const matR = createCorneaMaterial(tex, tune.opacity);

  const mountOne = (
    name: string,
    eyeBone: THREE.Object3D,
    sideSign: 1 | -1,
    mat: THREE.MeshPhysicalMaterial,
  ): THREE.Mesh => {
    const eyeWorld = new THREE.Vector3();
    eyeBone.getWorldPosition(eyeWorld);
    // Apply intuitive face-space nudge before raycasting so X/Y shift hugs surface
    const probe = eyeWorld
      .clone()
      .addScaledVector(faceRight, tune.offsetX * sideSign)
      .addScaledVector(faceUp, tune.offsetY);
    const surfaceWorld = snapEyeSurfaceWorld(probe, faceFwd, headMeshes, raycaster);

    // Recess sphere center behind surface so only the glossy corneal apex hugs the iris
    const centerWorld = surfaceWorld
      .clone()
      .addScaledVector(faceFwd, -tune.radius * 0.78 + tune.offsetZ);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.renderOrder = 25;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;

    const invBoneMat = eyeBone.matrixWorld.clone().invert();
    mesh.position.copy(centerWorld.clone().applyMatrix4(invBoneMat));

    const boneWorldQuat = new THREE.Quaternion();
    eyeBone.getWorldQuaternion(boneWorldQuat);
    // Align dome local +Z with character face forward in world space
    const targetWorldQuat = rootQuat.clone();
    mesh.quaternion.copy(boneWorldQuat.clone().invert().multiply(targetWorldQuat));

    // Gently flatten side-to-side bulge slightly for natural corneal curvature
    mesh.scale.set(0.96, 0.96, 0.62);
    eyeBone.add(mesh);
    return mesh;
  };

  const leftDome = mountOne('procedural_cornea_L', leftEyeBone, -1, matL);
  const rightDome = mountOne('procedural_cornea_R', rightEyeBone, 1, matR);

  return {
    leftDome,
    rightDome,
    baseOpacity: tune.opacity,
    materials: [matL, matR],
    setBlinkFactor(factor: number): void {
      const clamped = THREE.MathUtils.clamp(factor, 0, 1);
      const vis = clamped < 0.72;
      const op = tune.opacity * Math.max(0, 1 - clamped * 1.25);
      leftDome.visible = vis;
      rightDome.visible = vis;
      matL.opacity = op;
      matR.opacity = op;
    },
    dispose(): void {
      leftDome.parent?.remove(leftDome);
      rightDome.parent?.remove(rightDome);
      geo.dispose();
      matL.dispose();
      matR.dispose();
      tex.dispose();
    },
  };
}
