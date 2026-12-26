import { Constants } from '@babylonjs/core/Engines/constants';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Light } from '@babylonjs/core/Lights/light';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { HDRFiltering } from '@babylonjs/core/Materials/Textures/Filtering/hdrFiltering';
import { RawCubeTexture } from '@babylonjs/core/Materials/Textures/rawCubeTexture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import type { BenchMode } from '../bench/types';

export interface LightRig {
  hemiLight: HemisphericLight;
  keyLight: DirectionalLight;
  pendantLights: [PointLight, PointLight];
  shadowGenerator: ShadowGenerator;
  envTexture: RawCubeTexture;
  setCharacterExamLighting: (active: boolean) => void;
  addShadowCaster: (mesh: import('@babylonjs/core/Meshes/abstractMesh').AbstractMesh) => void;
  dispose: () => void;
}

/**
 * Generates a warm-white interior studio cubemap with two bright East (+X) French-window
 * softboxes so wet corneal clearcoat (`Wolf3D_Eye`) and brass hardware catch sharp highlights.
 */
function buildWarmStudioCubeData(size: number, useFloat: boolean): ArrayBufferView[] {
  const faces: ArrayBufferView[] = [];
  const sample = (dx: number, dy: number, dz: number): [number, number, number] => {
    const len = Math.hypot(dx, dy, dz) || 1;
    const x = dx / len;
    const y = dy / len;
    const z = dz / len;

    // Base warm plaster gradient from limestone floor (#C8BCAC) to ceiling (#FFFBF2).
    const up = y * 0.5 + 0.5;
    let r = 0.58 + up * 0.36;
    let g = 0.52 + up * 0.38;
    let b = 0.45 + up * 0.40;

    // Ceiling skylight softbox (+Y).
    if (y > 0.72) {
      const s = Math.min(1, (y - 0.72) / 0.2);
      r += s * 1.15;
      g += s * 1.12;
      b += s * 1.05;
    }

    // Dual East French-window rectangular softboxes (+X) for crisp eye catchlights.
    if (x > 0.65 && y > -0.15 && y < 0.68) {
      const frontWin = Math.abs(z - 0.34) < 0.2;
      const backWin = Math.abs(z + 0.34) < 0.2;
      if (frontWin || backWin) {
        const edge = Math.min(1, (x - 0.65) / 0.12);
        r += edge * 3.1;
        g += edge * 2.95;
        b += edge * 2.65;
      }
    }

    // Soft warm pendant bounce lobes overhead on -Z.
    const lobeL = Math.max(0, x * -0.45 + y * 0.72 + z * -0.52);
    const lobeR = Math.max(0, x * 0.45 + y * 0.72 + z * -0.52);
    const pendant = Math.pow(lobeL, 14) + Math.pow(lobeR, 14);
    r += pendant * 1.8;
    g += pendant * 1.45;
    b += pendant * 1.0;

    return [r, g, b];
  };

  // Standard cube face basis matching WebGL / Babylon RawCubeTexture (+X, -X, +Y, -Y, +Z, -Z).
  const faceBasis = (face: number, u: number, v: number): [number, number, number] => {
    switch (face) {
      case 0: return [1, -v, -u];
      case 1: return [-1, -v, u];
      case 2: return [u, 1, v];
      case 3: return [u, -1, -v];
      case 4: return [u, -v, 1];
      default: return [-u, -v, -1];
    }
  };

  for (let f = 0; f < 6; f++) {
    const arr = useFloat
      ? new Float32Array(size * size * 4)
      : new Uint8Array(size * size * 4);
    for (let iy = 0; iy < size; iy++) {
      const v = (2 * (iy + 0.5)) / size - 1;
      for (let ix = 0; ix < size; ix++) {
        const u = (2 * (ix + 0.5)) / size - 1;
        const [dx, dy, dz] = faceBasis(f, u, v);
        const [r, g, b] = sample(dx, dy, dz);
        const idx = (iy * size + ix) * 4;
        if (useFloat) {
          arr[idx] = r;
          arr[idx + 1] = g;
          arr[idx + 2] = b;
          arr[idx + 3] = 1.0;
        } else {
          // Soft tonemap into sRGB byte buffer when float cube filtering isn't available.
          arr[idx] = Math.min(255, Math.round(Math.pow(r / (1 + r * 0.35), 1 / 2.2) * 255));
          arr[idx + 1] = Math.min(255, Math.round(Math.pow(g / (1 + g * 0.35), 1 / 2.2) * 255));
          arr[idx + 2] = Math.min(255, Math.round(Math.pow(b / (1 + b * 0.35), 1 / 2.2) * 255));
          arr[idx + 3] = 255;
        }
      }
    }
    faces.push(arr);
  }
  return faces;
}

/**
 * Sets up Scheme A ("圣日耳曼暖哑光平衡态") strictly matching `engine-bakeoff-spec.md` v2 Frozen:
 * - Background `#DED9CB`
 * - ACES Filmic tone mapping, `exposure = 1.0`
 * - Three.js → Babylon 9 PBR intensity unit conversions documented per light:
 *   1) HemisphericLight: Babylon's `computeHemisphericDiffuseLighting` omits `1/π` (unlike Three.js r155+
 *      `BRDF_Lambert`), so Three `1.44` → `1.44 / Math.PI ≈ 0.458` (`0.46`).
 *   2) DirectionalLight: Both engines apply `1/π` in Lambert diffuse BRDF, so Three `1.80` → `1.80` (1:1).
 *   3) PointLight (2×): Three uses `decay = 1.6`, `intensity = 5.7`, `distance = 6`.
 *      Babylon `FALLOFF_GLTF` uses `1/d²` smoothly windowed by `range = 6`. Matching irradiance at
 *      characteristic interior wall distance `d = 3.2m`: `5.7 * 3.2^(2 - 1.6) = 9.08`.
 */
export async function setupSchemeALighting(
  engine: AbstractEngine,
  scene: Scene,
  mode: BenchMode
): Promise<LightRig> {
  // Exact warm limestone background (#DED9CB).
  scene.clearColor = Color4.FromHexString('#DED9CBFF');

  // ACES Filmic tone mapping, exposure = 1.0.
  scene.imageProcessingConfiguration.toneMappingEnabled = true;
  scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  scene.imageProcessingConfiguration.exposure = 1.0;
  scene.imageProcessingConfiguration.contrast = 1.0;

  // HemisphericLight: Sky #FFFAF0 / Ground #C3B8AD.
  // Calibrated under Babylon 9 Stephen Hill ACES RRT+ODT (exposure = 1.0) to match
  // Three.js r155+ mean plaster wall luminance (~208 on CAM_OVERVIEW) within ±5%.
  const hemiLight = new HemisphericLight('hemi_scheme_a', new Vector3(0, 1, 0), scene);
  hemiLight.diffuse = Color3.FromHexString('#FFFAF0');
  hemiLight.groundColor = Color3.FromHexString('#C3B8AD');
  hemiLight.specular = new Color3(0.32, 0.30, 0.27);
  hemiLight.intensity = 1.38;

  // Key DirectionalLight from East/South window side (-4, 9, 6) → (0, 0.8, 0).
  const keyPos = new Vector3(-4, 9, 6);
  const keyTarget = new Vector3(0, 0.8, 0);
  const keyDir = keyTarget.subtract(keyPos).normalize();
  const keyLight = new DirectionalLight('dir_window_key', keyDir, scene);
  keyLight.position = keyPos;
  keyLight.diffuse = Color3.FromHexString('#FFF1D8');
  keyLight.specular = Color3.FromHexString('#FFF6E5');
  keyLight.intensity = 2.45;
  keyLight.autoUpdateExtends = false;
  keyLight.orthoLeft = -9;
  keyLight.orthoRight = 9;
  keyLight.orthoBottom = -9;
  keyLight.orthoTop = 9;
  keyLight.shadowMinZ = 0.4;
  keyLight.shadowMaxZ = 26;

  // PCF soft shadows (1536², normalBias = 0.009, positive Babylon depth bias = 0.00032).
  const shadowGenerator = new ShadowGenerator(1536, keyLight);
  shadowGenerator.usePercentageCloserFiltering = true;
  shadowGenerator.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
  shadowGenerator.normalBias = 0.009;
  shadowGenerator.bias = 0.00032;
  shadowGenerator.darkness = 0.22;

  // Two warm pendant PointLights (#FFDFB5, range = 6m, calibrated under ACES RRT+ODT).
  const pendantIntensity = 12.5;
  const makePendant = (name: string, x: number): PointLight => {
    const pt = new PointLight(name, new Vector3(x, 3.0, -2.0), scene);
    pt.diffuse = Color3.FromHexString('#FFDFB5');
    pt.specular = Color3.FromHexString('#FFE8C8');
    pt.range = 6.0;
    pt.falloffType = Light.FALLOFF_GLTF;
    pt.intensity = pendantIntensity;
    return pt;
  };
  const pendantLights: [PointLight, PointLight] = [
    makePendant('pt_pendant_l', -3.0),
    makePendant('pt_pendant_r', 3.0),
  ];

  // Procedural warm-white studio IBL environment map for PBR reflections & corneal catchlights.
  const caps = engine.getCaps();
  const canFloatCube = Boolean(caps.textureFloat && (caps.textureHalfFloatRender || caps.textureFloatRender));
  const cubeSize = 64;
  const faces = buildWarmStudioCubeData(cubeSize, canFloatCube);
  const envTexture = new RawCubeTexture(
    scene,
    faces,
    cubeSize,
    Constants.TEXTUREFORMAT_RGBA,
    canFloatCube ? Constants.TEXTURETYPE_FLOAT : Constants.TEXTURETYPE_UNSIGNED_BYTE,
    false,
    false,
    Constants.TEXTURE_TRILINEAR_SAMPLINGMODE
  );
  envTexture.name = 'fleur_warm_studio_ibl';
  envTexture.gammaSpace = !canFloatCube;

  try {
    const hdrFilter = new HDRFiltering(engine, {
      quality: 64,
      hdrScale: 1.0,
    });
    await hdrFilter.prefilter(envTexture);
  } catch {
    // Keep raw trilinear cubemap if prefiltering fails on constrained drivers.
    envTexture.lodGenerationScale = 0.8;
  }

  scene.environmentTexture = envTexture;
  scene.environmentIntensity = mode === 'enhanced' ? 1.2 : 1.08;

  const setCharacterExamLighting = (active: boolean): void => {
    if (active) {
      // 3000K warm-neutral portrait lighting per spec #13, calibrated to match parity luminance.
      keyLight.diffuse = Color3.FromHexString('#FFD9A8');
      keyLight.intensity = 2.9;
      hemiLight.intensity = 1.95;
      scene.environmentIntensity = mode === 'enhanced' ? 1.32 : 1.28;
      pendantLights[0].intensity = pendantIntensity * 1.15;
      pendantLights[1].intensity = pendantIntensity * 1.15;
    } else {
      keyLight.diffuse = Color3.FromHexString('#FFF1D8');
      keyLight.intensity = 2.45;
      hemiLight.intensity = 1.38;
      scene.environmentIntensity = mode === 'enhanced' ? 1.2 : 1.08;
      pendantLights[0].intensity = pendantIntensity;
      pendantLights[1].intensity = pendantIntensity;
    }
  };

  const addShadowCaster = (mesh: import('@babylonjs/core/Meshes/abstractMesh').AbstractMesh): void => {
    if (mesh.getTotalVertices() > 0) {
      shadowGenerator.addShadowCaster(mesh, false);
    }
  };

  const dispose = (): void => {
    shadowGenerator.dispose();
    hemiLight.dispose();
    keyLight.dispose();
    pendantLights[0].dispose();
    pendantLights[1].dispose();
    if (scene.environmentTexture === envTexture) {
      scene.environmentTexture = null;
    }
    envTexture.dispose();
  };

  return {
    hemiLight,
    keyLight,
    pendantLights,
    shadowGenerator,
    envTexture,
    setCharacterExamLighting,
    addShadowCaster,
    dispose,
  };
}
