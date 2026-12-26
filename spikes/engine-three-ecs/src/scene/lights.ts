import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { BenchMode } from '../types';

export interface SceneLightingRig {
  hemiLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  pendantLeft: THREE.PointLight;
  pendantRight: THREE.PointLight;
  charAuditKey: THREE.DirectionalLight;
  charAuditFill: THREE.DirectionalLight;
  envTarget: THREE.WebGLRenderTarget | null;
  contactShadowTex: THREE.CanvasTexture;
  setCharacterAuditMode(enabled: boolean, focusWorldPos?: THREE.Vector3): void;
  dispose(): void;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    // Two-layer tight Contact AO gradient: crisp dark core right under soles + gentle wider penumbra
    const outer = ctx.createRadialGradient(size / 2, size / 2, size * 0.04, size / 2, size / 2, size * 0.48);
    outer.addColorStop(0.0, 'rgba(26, 20, 16, 0.58)');
    outer.addColorStop(0.32, 'rgba(30, 24, 18, 0.38)');
    outer.addColorStop(0.62, 'rgba(34, 28, 22, 0.14)');
    outer.addColorStop(1.0, 'rgba(34, 28, 22, 0.0)');
    ctx.fillStyle = outer;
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
    opacity: 0.92,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'contact_shadow_decal';
  mesh.position.y = 0.002;
  // L4 Contact AO layer directly under shoe soles above floor & gold reference grid
  mesh.renderOrder = 40;
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  return mesh;
}

export function setupSceneLighting(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer | null,
  mode: BenchMode,
  isMobileViewport: boolean,
): SceneLightingRig {
  // Locked Scheme A background: Limestone Warm #DED9CB
  scene.background = new THREE.Color(0xded9cb);

  // Subtle low-saturation warm-white RoomEnvironment IBL for natural PBR & wet Wolf3D_Eye catchlights
  let envTarget: THREE.WebGLRenderTarget | null = null;
  if (renderer && !scene.environment) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    // Desaturate room environment to neutral warm-white so it complements Scheme A
    roomEnv.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.material) {
        const mat = mesh.material as THREE.MeshBasicMaterial;
        if (mat.color) {
          const lum = mat.color.r * 0.299 + mat.color.g * 0.587 + mat.color.b * 0.114;
          mat.color.setRGB(lum * 1.01, lum * 0.99, lum * 0.95);
        }
      }
    });
    envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = mode === 'enhanced' ? 0.52 : 0.42;
    roomEnv.dispose();
    pmrem.dispose();
  }

  // Hemisphere fill: Sky #FFFAF0 / Ground #C3B8AD, 1.44
  const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0xc3b8ad, 1.44);
  hemiLight.name = 'scheme_a_hemi';
  scene.add(hemiLight);

  // Primary directional side-window light: #FFF1D8, (-4, 9, 6) -> (0, 0.8, 0), 1.80
  const keyLight = new THREE.DirectionalLight(0xfff1d8, 1.8);
  keyLight.name = 'scheme_a_dir_key';
  keyLight.position.set(-4, 9, 6);
  keyLight.target.position.set(0, 0.8, 0);
  keyLight.castShadow = true;
  const shadowSize = isMobileViewport ? 1024 : 1536;
  keyLight.shadow.mapSize.set(shadowSize, shadowSize);
  keyLight.shadow.radius = 3;
  keyLight.shadow.normalBias = 0.014;
  keyLight.shadow.bias = -0.00032;
  keyLight.shadow.camera.left = -9;
  keyLight.shadow.camera.right = 9;
  keyLight.shadow.camera.top = 9;
  keyLight.shadow.camera.bottom = -9;
  keyLight.shadow.camera.near = 0.4;
  keyLight.shadow.camera.far = 26;
  keyLight.shadow.camera.updateProjectionMatrix();
  scene.add(keyLight);
  scene.add(keyLight.target);

  // Two warm pendant point lights: #FFDFB5, (-3, 3, -2) & (3, 3, -2), distance=6, decay=1.6, intensity=5.7
  const pendantLeft = new THREE.PointLight(0xffdfb5, 5.7, 6, 1.6);
  pendantLeft.name = 'scheme_a_pendant_l';
  pendantLeft.position.set(-3, 3, -2);
  scene.add(pendantLeft);

  const pendantRight = new THREE.PointLight(0xffdfb5, 5.7, 6, 1.6);
  pendantRight.name = 'scheme_a_pendant_r';
  pendantRight.position.set(3, 3, -2);
  scene.add(pendantRight);

  // Pre-allocated 3000K character audit key/fill lights (kept at intensity 0 in shop shots to avoid shader recompiles)
  const charAuditKey = new THREE.DirectionalLight(0xffd9a8, 0);
  charAuditKey.name = 'char_audit_3000k_key';
  charAuditKey.position.set(1.2, 2.1, 3.0);
  charAuditKey.target.position.set(0, 1.4, 0.95);
  scene.add(charAuditKey);
  scene.add(charAuditKey.target);

  const charAuditFill = new THREE.DirectionalLight(0xf2efe9, 0);
  charAuditFill.name = 'char_audit_soft_fill';
  charAuditFill.position.set(-2.2, 1.6, 2.4);
  charAuditFill.target.position.set(0, 1.4, 0.95);
  scene.add(charAuditFill);
  scene.add(charAuditFill.target);

  const contactShadowTex = createContactShadowTexture();

  const setCharacterAuditMode = (enabled: boolean, focusWorldPos?: THREE.Vector3): void => {
    if (enabled && focusWorldPos) {
      // Sculptural 3000K key-to-fill ratio calibrated to bring FACE_FRONT luminance into 185 +/- 5
      keyLight.intensity = 0.46;
      hemiLight.intensity = 0.6;
      charAuditKey.color.setHex(0xffd49e);
      charAuditFill.color.setHex(0xe4dcd1);
      charAuditKey.intensity = 1.18;
      charAuditFill.intensity = 0.28;
      charAuditKey.position.set(focusWorldPos.x + 1.25, focusWorldPos.y + 0.58, focusWorldPos.z + 1.75);
      charAuditKey.target.position.copy(focusWorldPos);
      charAuditFill.position.set(focusWorldPos.x - 1.7, focusWorldPos.y + 0.12, focusWorldPos.z + 1.3);
      charAuditFill.target.position.copy(focusWorldPos);
    } else {
      keyLight.intensity = 1.8;
      hemiLight.intensity = 1.44;
      charAuditKey.intensity = 0;
      charAuditFill.intensity = 0;
    }
  };

  return {
    hemiLight,
    keyLight,
    pendantLeft,
    pendantRight,
    charAuditKey,
    charAuditFill,
    envTarget,
    contactShadowTex,
    setCharacterAuditMode,
    dispose() {
      envTarget?.dispose();
      contactShadowTex.dispose();
    },
  };
}
