import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { QualityProfile } from './assetBudget';
import { getShadowSizeForQuality } from './renderer';

export type LightingPreset = 'boutique' | 'portrait_studio';

interface LightingTargets {
  hemiIntensity: number;
  sunIntensity: number;
  windowFillIntensity: number;
  pendantIntensity: number;
  studioKeyIntensity: number;
  studioFillIntensity: number;
  envIntensity: number;
}

const BOUTIQUE_TARGETS: LightingTargets = {
  hemiIntensity: 1.44,
  sunIntensity: 1.8,
  windowFillIntensity: 0.36,
  pendantIntensity: 5.7,
  studioKeyIntensity: 0.0,
  studioFillIntensity: 0.0,
  envIntensity: 0.46,
};

const PORTRAIT_TARGETS: LightingTargets = {
  hemiIntensity: 0.52,
  sunIntensity: 0.28,
  windowFillIntensity: 0.14,
  pendantIntensity: 1.2,
  studioKeyIntensity: 0.58,
  studioFillIntensity: 0.24,
  envIntensity: 0.36,
};

function buildWarmRoomEnvironment(): RoomEnvironment {
  const roomEnv = new RoomEnvironment();
  roomEnv.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mat = mesh.material as THREE.MeshBasicMaterial;
    if (mat.color) {
      const lum = mat.color.r * 0.299 + mat.color.g * 0.587 + mat.color.b * 0.114;
      // Low-saturation 3000K-balanced warm white IBL prevents washed-out gray or black corneas.
      mat.color.setRGB(lum * 1.02, lum * 0.99, lum * 0.94);
    }
  });
  return roomEnv;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.04, size / 2, size / 2, size * 0.48);
    grad.addColorStop(0.0, 'rgba(26, 20, 16, 0.56)');
    grad.addColorStop(0.32, 'rgba(30, 24, 18, 0.36)');
    grad.addColorStop(0.62, 'rgba(34, 28, 22, 0.14)');
    grad.addColorStop(1.0, 'rgba(34, 28, 22, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowMesh(
  tex: THREE.CanvasTexture,
  radiusX = 0.28,
  radiusZ = 0.24,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'contact_shadow_decal';
  mesh.position.y = 0.002;
  mesh.renderOrder = 40; // L4 contact AO above floor & rug
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

export interface FleurLightingRig {
  readonly hemiLight: THREE.HemisphereLight;
  readonly sunLight: THREE.DirectionalLight;
  readonly windowFill: THREE.DirectionalLight;
  readonly pendantLeft: THREE.PointLight;
  readonly pendantRight: THREE.PointLight;
  readonly studioKey: THREE.DirectionalLight;
  readonly studioFill: THREE.DirectionalLight;
  readonly contactShadowTex: THREE.CanvasTexture;
  getPreset(): LightingPreset;
  setPreset(preset: LightingPreset, focusWorldPos?: THREE.Vector3, instant?: boolean): void;
  setCashierGlow(active: boolean): void;
  applyQuality(quality: QualityProfile): void;
  update(dt: number): void;
  dispose(): void;
}

export function setupFleurLighting(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  quality: QualityProfile,
): FleurLightingRig {
  // Saint-Germain Warm Limestone background (#DED9CB)
  scene.background = new THREE.Color(0xded9cb);

  // PMREM RoomEnvironment prevents flat gray shading and provides wet-cornea catchlights.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = buildWarmRoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = quality === 'cinema' ? 0.48 : 0.42;
  roomEnv.dispose();
  pmrem.dispose();

  // Scheme A hemisphere ambient bounce: Sky #FFFAF0 / Ground #C3B8AD
  const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0xc3b8ad, BOUTIQUE_TARGETS.hemiIntensity);
  hemiLight.name = 'fleur_scheme_a_hemi';
  scene.add(hemiLight);

  // Primary warm morning sun directional light (#FFECD0) harmonizing herringbone oak + walnut arches
  const sunLight = new THREE.DirectionalLight(0xffecd0, BOUTIQUE_TARGETS.sunIntensity);
  sunLight.name = 'fleur_scheme_a_sun';
  sunLight.position.set(-4, 9, 6);
  sunLight.target.position.set(0, 0.8, 0);
  sunLight.castShadow = true;
  const shadowSize = getShadowSizeForQuality(quality);
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  sunLight.shadow.radius = 3;
  sunLight.shadow.normalBias = 0.014;
  sunLight.shadow.bias = -0.00032;
  sunLight.shadow.camera.left = -9;
  sunLight.shadow.camera.right = 9;
  sunLight.shadow.camera.top = 9;
  sunLight.shadow.camera.bottom = -9;
  sunLight.shadow.camera.near = 0.4;
  sunLight.shadow.camera.far = 26;
  sunLight.shadow.camera.updateProjectionMatrix();
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Soft east French-window morning fill (warm diffused across the atelier desk)
  const windowFill = new THREE.DirectionalLight(0xfff1de, BOUTIQUE_TARGETS.windowFillIntensity);
  windowFill.name = 'fleur_east_window_fill';
  windowFill.position.set(6.5, 3.2, 0.5);
  windowFill.target.position.set(0.5, 0.9, -0.3);
  scene.add(windowFill);
  scene.add(windowFill.target);

  // Two warm 2900K pendant lights (#FFD9A8)
  const pendantLeft = new THREE.PointLight(0xffd9a8, BOUTIQUE_TARGETS.pendantIntensity, 6.2, 1.6);
  pendantLeft.name = 'fleur_pendant_left';
  pendantLeft.position.set(-3, 3, -2);
  scene.add(pendantLeft);

  const pendantRight = new THREE.PointLight(0xffd9a8, BOUTIQUE_TARGETS.pendantIntensity, 6.2, 1.6);
  pendantRight.name = 'fleur_pendant_right';
  pendantRight.position.set(3, 3, -2);
  scene.add(pendantRight);

  // Pre-allocated portrait studio key/fill lights (intensity 0 in boutique mode avoids shader recompiles)
  const studioKey = new THREE.DirectionalLight(0xffd49e, 0);
  studioKey.name = 'fleur_portrait_3000k_key';
  studioKey.position.set(1.25, 2.08, 2.75);
  studioKey.target.position.set(0, 1.5, 0.95);
  scene.add(studioKey);
  scene.add(studioKey.target);

  const studioFill = new THREE.DirectionalLight(0xe4dcd1, 0);
  studioFill.name = 'fleur_portrait_soft_fill';
  studioFill.position.set(-1.7, 1.62, 2.25);
  studioFill.target.position.set(0, 1.5, 0.95);
  scene.add(studioFill);
  scene.add(studioFill.target);

  const contactShadowTex = createContactShadowTexture();

  let preset: LightingPreset = 'boutique';
  let target: LightingTargets = { ...BOUTIQUE_TARGETS };
  let cashierActive = false;

  const setPreset = (
    next: LightingPreset,
    focusWorldPos?: THREE.Vector3,
    instant = false,
  ): void => {
    preset = next;
    target = next === 'portrait_studio' ? { ...PORTRAIT_TARGETS } : { ...BOUTIQUE_TARGETS };
    if (next === 'portrait_studio' && focusWorldPos) {
      studioKey.position.set(focusWorldPos.x + 1.25, focusWorldPos.y + 0.58, focusWorldPos.z + 1.75);
      studioKey.target.position.copy(focusWorldPos);
      studioFill.position.set(focusWorldPos.x - 1.7, focusWorldPos.y + 0.12, focusWorldPos.z + 1.3);
      studioFill.target.position.copy(focusWorldPos);
    }
    if (instant) {
      hemiLight.intensity = target.hemiIntensity;
      sunLight.intensity = target.sunIntensity;
      windowFill.intensity = target.windowFillIntensity;
      pendantLeft.intensity = cashierActive ? target.pendantIntensity * 1.22 : target.pendantIntensity;
      pendantRight.intensity = target.pendantIntensity;
      studioKey.intensity = target.studioKeyIntensity;
      studioFill.intensity = target.studioFillIntensity;
      scene.environmentIntensity = target.envIntensity;
    }
  };

  const applyQuality = (nextQuality: QualityProfile): void => {
    const nextSize = getShadowSizeForQuality(nextQuality);
    if (sunLight.shadow.mapSize.x !== nextSize) {
      sunLight.shadow.mapSize.set(nextSize, nextSize);
      sunLight.shadow.map?.dispose();
      sunLight.shadow.map = null;
    }
    scene.environmentIntensity =
      preset === 'portrait_studio' ? PORTRAIT_TARGETS.envIntensity : nextQuality === 'cinema' ? 0.48 : 0.42;
  };

  const update = (dt: number): void => {
    const alpha = 1 - Math.exp(-5.5 * dt);
    const leftGoal = cashierActive ? target.pendantIntensity * 1.22 : target.pendantIntensity;
    hemiLight.intensity += (target.hemiIntensity - hemiLight.intensity) * alpha;
    sunLight.intensity += (target.sunIntensity - sunLight.intensity) * alpha;
    windowFill.intensity += (target.windowFillIntensity - windowFill.intensity) * alpha;
    pendantLeft.intensity += (leftGoal - pendantLeft.intensity) * alpha;
    pendantRight.intensity += (target.pendantIntensity - pendantRight.intensity) * alpha;
    studioKey.intensity += (target.studioKeyIntensity - studioKey.intensity) * alpha;
    studioFill.intensity += (target.studioFillIntensity - studioFill.intensity) * alpha;
    scene.environmentIntensity += (target.envIntensity - scene.environmentIntensity) * alpha;
  };

  const dispose = (): void => {
    envTarget.dispose();
    contactShadowTex.dispose();
    sunLight.shadow.map?.dispose();
  };

  return {
    hemiLight,
    sunLight,
    windowFill,
    pendantLeft,
    pendantRight,
    studioKey,
    studioFill,
    contactShadowTex,
    getPreset: () => preset,
    setPreset,
    setCashierGlow: (active: boolean) => {
      cashierActive = active;
    },
    applyQuality,
    update,
    dispose,
  };
}
