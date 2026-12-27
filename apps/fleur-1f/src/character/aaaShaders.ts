/**
 * aaaShaders.ts — Stage 11 Big-Studio WebGL2 Character Shaders (Infinity Nikki / Justice Mobile tier).
 * - Pre-integrated Skin SSS LUT (256x256 DataTexture across NdotL wrap & curvature)
 * - Tileable 128x128 micro-pore normal/roughness detail + dual-lobe sebum/dermal specular
 * - Kajiya-Kay dual-lobe anisotropic hair shader with vertical strand shift map ("angel ring")
 * - Soft silk & wool-linen cloth sheen tuning
 */
import * as THREE from 'three';

let sharedSssLut: THREE.DataTexture | null = null;
let sharedPoreNormal: THREE.CanvasTexture | null = null;
let sharedHairShift: THREE.CanvasTexture | null = null;

function hash2D(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Generates a 256x256 Penner/Jimenez pre-integrated skin SSS lookup table:
 * U = NdotL * 0.5 + 0.5 (shadow terminator wrap), V = curvature (higher = softer warm scatter).
 */
export function getSkinSssLut(): THREE.DataTexture {
  if (sharedSssLut) return sharedSssLut;
  const W = 256;
  const H = 256;
  const data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    const curv = y / (H - 1);
    const wrap = 0.08 + curv * 0.42;
    for (let x = 0; x < W; x++) {
      const ndotl = (x / (W - 1)) * 2.0 - 1.0;
      const base = Math.max(0, Math.min(1, (ndotl + wrap) / (1.0 + wrap)));
      // Smooth skin scattering falloff per RGB channel (red penetrates deepest, blue shallowest)
      const band = Math.exp(-Math.pow((ndotl + 0.04) / (0.28 + curv * 0.24), 2.0));
      const r = Math.min(1, base * 0.96 + Math.pow(base, 0.72) * 0.04 + band * (0.14 + curv * 0.16));
      const g = Math.min(1, base * 0.98 + band * (0.045 + curv * 0.055));
      const b = Math.min(1, Math.pow(base, 1.08) + band * (0.015 + curv * 0.02));
      const idx = (y * W + x) * 4;
      data[idx] = Math.round(r * 255);
      data[idx + 1] = Math.round(g * 255);
      data[idx + 2] = Math.round(b * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  sharedSssLut = tex;
  return tex;
}

/** Tileable subtle 128x128 skin micro-pore normal map (keeps stylized faces silky, never crusty). */
export function getSkinPoreNormal(): THREE.CanvasTexture {
  if (sharedPoreNormal) return sharedPoreNormal;
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(S, S);
    const height = new Float32Array(S * S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        // Fine periodic pore grid + gentle organic jitter
        const nx = (x / S) * Math.PI * 2;
        const ny = (y / S) * Math.PI * 2;
        const cell = (Math.sin(nx * 16) * Math.cos(ny * 16)) * 0.35;
        const micro = (hash2D(x % 32, y % 32) - 0.5) * 0.32;
        height[y * S + x] = cell + micro;
      }
    }
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const l = height[y * S + ((x - 1 + S) % S)]!;
        const r = height[y * S + ((x + 1) % S)]!;
        const u = height[((y - 1 + S) % S) * S + x]!;
        const d = height[((y + 1) % S) * S + x]!;
        const dx = (l - r) * 0.28;
        const dy = (u - d) * 0.28;
        const dz = 1.0;
        const inv = 1 / Math.hypot(dx, dy, dz);
        const i = (y * S + x) * 4;
        img.data[i] = Math.round((dx * inv * 0.5 + 0.5) * 255);
        img.data[i + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
        img.data[i + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.needsUpdate = true;
  sharedPoreNormal = tex;
  return tex;
}

/** Tileable 128x128 vertical hair strand shift texture for Kajiya-Kay specular breakup. */
export function getHairShiftMap(): THREE.CanvasTexture {
  if (sharedHairShift) return sharedHairShift;
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(S, S);
    for (let x = 0; x < S; x++) {
      const strand = Math.sin((x / S) * Math.PI * 2 * 26) * 0.25 + (hash2D(x, 7.3) - 0.5) * 0.5;
      for (let y = 0; y < S; y++) {
        const wave = Math.sin((y / S) * Math.PI * 2 * 2 + x * 0.14) * 0.12;
        const val = Math.max(0, Math.min(1, 0.5 + strand + wave));
        const b = Math.round(val * 255);
        const i = (y * S + x) * 4;
        img.data[i] = b;
        img.data[i + 1] = b;
        img.data[i + 2] = b;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  sharedHairShift = tex;
  return tex;
}

/**
 * Injects Pre-integrated Skin SSS LUT + dual-lobe sebum/dermal specular + velvety cheek rim
 * onto a MeshPhysicalMaterial representing stylized semi-realistic skin.
 */
export function applyAaaSkinShader(mat: THREE.MeshPhysicalMaterial, curvature = 0.52): void {
  mat.roughness = Math.max(mat.roughness ?? 0.56, 0.48);
  mat.metalness = 0.0;
  mat.envMapIntensity = 0.62;
  mat.sheen = 0.28;
  mat.sheenRoughness = 0.72;
  mat.sheenColor = new THREE.Color(0xffd7be);
  if (!mat.normalMap) {
    mat.normalMap = getSkinPoreNormal();
    mat.normalScale = new THREE.Vector2(0.14, 0.14);
  }
  const sssLut = getSkinSssLut();
  mat.customProgramCacheKey = () => 'fleur_aaa_skin_sss_v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSkinSssLut = { value: sssLut };
    shader.uniforms.uSkinCurv = { value: curvature };
    shader.fragmentShader =
      `uniform sampler2D uSkinSssLut;\nuniform float uSkinCurv;\n` +
      shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
{
  vec3 sssN = normalize(geometryNormal);
  vec3 sssV = normalize(geometryViewDir);
  float sssNdotV = clamp(dot(sssN, sssV), 0.0, 1.0);
  // Warm key proxy direction aligned with Parisian east morning window
  vec3 sssL = normalize(vec3(0.52, 0.62, 0.58));
  float sssU = clamp(dot(sssN, sssL) * 0.5 + 0.5, 0.0, 1.0);
  vec3 sssLut = texture2D(uSkinSssLut, vec2(sssU, uSkinCurv)).rgb;
  // Blend subtle peach-rosy subsurface wrap across shadow terminators (zero grey chalk)
  vec3 sssTint = mix(vec3(1.0), sssLut, 0.55);
  reflectedLight.directDiffuse *= sssTint;
  float sssRim = pow(1.0 - sssNdotV, 2.35);
  reflectedLight.directDiffuse += (reflectedLight.directDiffuse * 0.35 + reflectedLight.indirectDiffuse * 0.45) * vec3(1.0, 0.68, 0.54) * (0.09 + 0.24 * sssRim);
  // Dual-lobe specular: crisp narrow sebum sheen (approx GGX lobe) over broad dermal roughness
  vec3 sssH = normalize(sssL + sssV);
  float ndoth = max(dot(sssN, sssH), 0.0);
  float sebum = pow(ndoth, 48.0) * 0.042 * (0.35 + 0.65 * sssNdotV);
  reflectedLight.directSpecular += vec3(1.0, 0.94, 0.89) * sebum;
}`,
      );
  };
  mat.needsUpdate = true;
}

/**
 * Injects dual-lobe Kajiya-Kay anisotropic hair highlights ("angel ring") onto hair & hair-card materials.
 */
export function applyAaaHairShader(mat: THREE.MeshPhysicalMaterial, isAlphaCard = false): void {
  mat.roughness = isAlphaCard ? 0.62 : 0.60;
  mat.metalness = 0.0;
  mat.anisotropy = 0.24;
  mat.sheen = 0.16;
  mat.sheenRoughness = 0.64;
  mat.sheenColor = new THREE.Color(0x4a3328);
  mat.envMapIntensity = 0.45;
  if (isAlphaCard) {
    mat.alphaTest = 0.42;
    mat.transparent = false;
    mat.depthWrite = true;
    mat.side = THREE.DoubleSide;
  }
  const shiftMap = getHairShiftMap();
  mat.customProgramCacheKey = () => (isAlphaCard ? 'fleur_aaa_hair_kk_card_v2' : 'fleur_aaa_hair_kk_solid_v2');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHairShiftMap = { value: shiftMap };
    shader.fragmentShader =
      `uniform sampler2D uHairShiftMap;\n` +
      shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
{
  vec3 kkN = normalize(geometryNormal);
  vec3 kkV = normalize(geometryViewDir);
  // Upward hair flow tangent orthogonalized to surface normal (works reliably even without TANGENT attr)
  vec3 kkUp = vec3(0.0, 1.0, 0.0);
  vec3 kkT = kkUp - kkN * dot(kkUp, kkN);
  float kkLen = length(kkT);
  kkT = kkLen > 0.001 ? kkT / kkLen : vec3(1.0, 0.0, 0.0);
  vec2 kkUv = vec2(0.5);
  #ifdef USE_MAP
    kkUv = vMapUv * 2.5;
  #endif
  float kkShift = (texture2D(uHairShiftMap, kkUv).r - 0.5) * 0.18;
  vec3 kkL = normalize(vec3(0.45, 0.72, 0.52));
  vec3 kkH = normalize(kkL + kkV);
  // Primary restrained silk angel-ring highlight (zero metallic silver foil!)
  vec3 t1 = normalize(kkT + kkN * (kkShift - 0.08));
  float tdoth1 = dot(t1, kkH);
  float sinTH1 = sqrt(max(0.0, 1.0 - tdoth1 * tdoth1));
  float spec1 = pow(sinTH1, 96.0) * 0.048;
  // Secondary soft warm-chestnut satin highlight
  vec3 t2 = normalize(kkT + kkN * (kkShift + 0.14));
  float tdoth2 = dot(t2, kkH);
  float sinTH2 = sqrt(max(0.0, 1.0 - tdoth2 * tdoth2));
  float spec2 = pow(sinTH2, 34.0) * 0.036;
  float kkVis = smoothstep(0.05, 0.45, dot(kkN, kkL)) * (0.45 + 0.55 * (1.0 - abs(dot(kkN, kkV))));
  reflectedLight.directSpecular += (vec3(1.0, 0.94, 0.88) * spec1 + vec3(0.56, 0.36, 0.24) * spec2) * kkVis;
}`,
      );
  };
  mat.needsUpdate = true;
}

/** Enhances silk scarves & tailored wool-linen blazers with physical cloth sheen. */
export function applyAaaFabricSheen(mat: THREE.MeshStandardMaterial, kind: 'silk' | 'wool' | 'dress_silk'): THREE.MeshPhysicalMaterial {
  const phys = mat instanceof THREE.MeshPhysicalMaterial
    ? mat
    : new THREE.MeshPhysicalMaterial({
        name: mat.name,
        color: mat.color.clone(),
        map: mat.map,
        normalMap: mat.normalMap,
        normalScale: mat.normalScale.clone(),
        roughnessMap: mat.roughnessMap,
        metalnessMap: mat.metalnessMap,
        side: mat.side,
      });
  if (kind === 'silk') {
    phys.roughness = Math.max(phys.roughness ?? 0.44, 0.44);
    phys.metalness = 0.0;
    phys.sheen = 0.46;
    phys.sheenRoughness = 0.42;
    phys.sheenColor = new THREE.Color(0x4b806d);
    phys.anisotropy = 0.2;
  } else if (kind === 'dress_silk') {
    phys.roughness = Math.max(phys.roughness ?? 0.56, 0.56);
    phys.metalness = 0.0;
    phys.envMapIntensity = 0.52;
    phys.sheen = 0.34;
    phys.sheenRoughness = 0.58;
    phys.sheenColor = new THREE.Color(0xf4d4be);
    phys.anisotropy = 0.12;
  } else {
    phys.roughness = Math.max(phys.roughness ?? 0.72, 0.68);
    phys.metalness = 0.0;
    phys.sheen = 0.36;
    phys.sheenRoughness = 0.74;
    phys.sheenColor = new THREE.Color(0xe6d8c3);
  }
  return phys;
}
