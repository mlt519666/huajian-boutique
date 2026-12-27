/**
 * skinningTints.ts — "One Mesh, Many Skins" 8-slot palette registry + L4 Contact AO shadow helper.
 * Clones material scalars only (sharing GPU texture UUIDs across clones for zero extra VRAM).
 */
import * as THREE from 'three';

export type SkinRoleId = 'clerk_01' | 'staff_02' | 'guest_03' | 'vip_04';

export interface SkinTintPreset {
  readonly id: string;
  readonly slotIndex: number;
  readonly role: SkinRoleId;
  readonly label: string;
  readonly baseModelKey: 'clerk_01' | 'kenji_formal' | 'mei_casual' | 'sophia_formal';
  /** Multiplier applied to garment/outfit baseColor (textures remain shared in VRAM). */
  readonly garmentTintHex: number;
  /** Optional accent/scarf or secondary trim tint. */
  readonly accentTintHex?: number;
  /** Optional soft sheen color for fabric richness. */
  readonly sheenColorHex?: number;
  readonly roughnessMin?: number;
  readonly skinWarmthHex?: number;
}

/** 8-slot One-Mesh-Many-Skins roster (5 auto-derived Mei guest variants share 1 geometry/texture set). */
export const SKIN_TINT_PRESETS: readonly SkinTintPreset[] = [
  {
    id: 'clerk_01_oatmeal',
    slotIndex: 0,
    role: 'clerk_01',
    label: '燕麦西装·墨绿丝巾店长',
    baseModelKey: 'clerk_01',
    garmentTintHex: 0xf4eee4,
    accentTintHex: 0x244638,
    sheenColorHex: 0xf5e9d8,
    roughnessMin: 0.62,
  },
  {
    id: 'staff_02_kenji',
    slotIndex: 1,
    role: 'staff_02',
    label: '理货员·Kenji',
    baseModelKey: 'kenji_formal',
    garmentTintHex: 0xffffff,
    sheenColorHex: 0xead8c3,
    roughnessMin: 0.70,
  },
  {
    id: 'guest_03_ivory',
    slotIndex: 2,
    role: 'guest_03',
    label: '顾客·象牙白',
    baseModelKey: 'mei_casual',
    garmentTintHex: 0xf4efe6,
    sheenColorHex: 0xfffaf0,
    roughnessMin: 0.64,
  },
  {
    id: 'guest_03_mist_blue',
    slotIndex: 3,
    role: 'guest_03',
    label: '顾客·雾蓝',
    baseModelKey: 'mei_casual',
    garmentTintHex: 0x9fb8cc,
    sheenColorHex: 0xd4e4f2,
    roughnessMin: 0.66,
  },
  {
    id: 'guest_03_sage',
    slotIndex: 4,
    role: 'guest_03',
    label: '顾客·鼠尾草绿',
    baseModelKey: 'mei_casual',
    garmentTintHex: 0x9db296,
    sheenColorHex: 0xd5e3d0,
    roughnessMin: 0.66,
  },
  {
    id: 'guest_03_warm_apricot',
    slotIndex: 5,
    role: 'guest_03',
    label: '顾客·暖焦糖',
    baseModelKey: 'mei_casual',
    garmentTintHex: 0xcfa987,
    sheenColorHex: 0xebd2ba,
    roughnessMin: 0.65,
  },
  {
    id: 'guest_03_charcoal',
    slotIndex: 6,
    role: 'guest_03',
    label: '顾客·炭灰',
    baseModelKey: 'mei_casual',
    garmentTintHex: 0x9aa0a6,
    sheenColorHex: 0xbac0c7,
    roughnessMin: 0.7,
  },
  {
    id: 'vip_04_sophia',
    slotIndex: 7,
    role: 'vip_04',
    label: '轻熟VIP·Sophia',
    baseModelKey: 'sophia_formal',
    garmentTintHex: 0xffffff,
    sheenColorHex: 0xf4dfd2,
    roughnessMin: 0.42,
  },
] as const;

export const GUEST_MEI_TINT_VARIANTS: readonly SkinTintPreset[] = SKIN_TINT_PRESETS.filter(
  (p) => p.role === 'guest_03',
);

export function getSkinTintPreset(id: string): SkinTintPreset {
  return SKIN_TINT_PRESETS.find((p) => p.id === id) ?? SKIN_TINT_PRESETS[0]!;
}

/**
 * Applies a color/material tint to garment/body meshes while preserving shared GPU textures.
 * Never alters cornea domes, alpha-cutout lashes, or face identity textures.
 */
export function applySkinTint(root: THREE.Object3D, preset: SkinTintPreset): void {
  const garmentColor = new THREE.Color(preset.garmentTintHex);
  const accentColor = preset.accentTintHex !== undefined ? new THREE.Color(preset.accentTintHex) : null;
  const sheenColor = preset.sheenColorHex !== undefined ? new THREE.Color(preset.sheenColorHex) : null;
  const skinWarm = preset.skinWarmthHex !== undefined ? new THREE.Color(preset.skinWarmthHex) : null;

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (/cornea/i.test(mesh.name)) return;

    const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const nextMats = srcMats.map((rawMat) => {
      const std = rawMat as THREE.MeshStandardMaterial;
      if (!std.isMeshStandardMaterial) return rawMat;
      const matName = std.name || '';

      if (/opacity|cornea|eye/i.test(matName)) return rawMat;

      const isMeiModel = preset.baseModelKey === 'mei_casual';
      const isHeadOrSkin = /_head|skin/i.test(matName) && !/body|outfit|suit|cloth/i.test(matName);
      if (isHeadOrSkin && !(isMeiModel && /skin_head/i.test(matName))) {
        if (!skinWarm) return rawMat;
        const cloned = std.clone();
        cloned.color.multiply(skinWarm);
        return cloned;
      }

      const isAccent = accentColor !== null && /scarf|tie|trim|ribbon|collar/i.test(matName);
      const isMeiDressOrSkin = isMeiModel && /dress_linen|skin_head|body|outfit|dress|top/i.test(matName);
      const isGarment = isMeiDressOrSkin || /body|outfit|suit|cloth|dress|shirt|coat|top|bottom|f003_body|f020_body/i.test(matName) || isAccent;
      if (!isGarment) return rawMat;

      const cloned = std.clone();
      if (isAccent && accentColor) {
        cloned.color.copy(accentColor);
      } else if (isMeiDressOrSkin) {
        // Height-bounded + color-selective tint across dress_linen & ivory sleeves on skin_head
        // while keeping hair_braid, socks_linen, shoes_leather, and bare skin 100% natural.
        cloned.color.setHex(0xffffff);
        const tintVec = garmentColor.clone();
        const prevCompile = std.onBeforeCompile;
        const prevKey = std.customProgramCacheKey ? std.customProgramCacheKey() : 'std';
        cloned.customProgramCacheKey = () => `${prevKey}|fleur-mei-garment-tint-v2`;
        cloned.onBeforeCompile = (shader, renderer) => {
          if (typeof prevCompile === 'function') {
            prevCompile.call(cloned, shader, renderer);
          }
          shader.uniforms.uGarmentTint = { value: tintVec };
          shader.vertexShader =
            `varying float vFleurRelY;\n` +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>\n  vFleurRelY = position.y * 0.5 + 0.5;`,
            );
          shader.fragmentShader =
            `uniform vec3 uGarmentTint;\nvarying float vFleurRelY;\n` +
            shader.fragmentShader.replace(
              '#include <map_fragment>',
              `#ifdef USE_MAP
                vec4 sampledDiffuseColor = texture2D( map, vMapUv );
                #ifdef DECODE_VIDEO_TEXTURE
                  sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
                #endif
                vec3 fSrgb = pow( max( sampledDiffuseColor.rgb, vec3( 0.0 ) ), vec3( 1.0 / 2.2 ) );
                float fLum = dot( fSrgb, vec3( 0.299, 0.587, 0.114 ) );
                float fChroma = max( fSrgb.r, max( fSrgb.g, fSrgb.b ) ) - min( fSrgb.r, min( fSrgb.g, fSrgb.b ) );
                float fBand = smoothstep( 0.325, 0.360, vFleurRelY ) * ( 1.0 - smoothstep( 0.765, 0.810, vFleurRelY ) );
                float fGarment = fBand * smoothstep( 0.64, 0.75, fLum ) * smoothstep( 0.18, 0.09, fChroma );
                sampledDiffuseColor.rgb *= mix( vec3( 1.0 ), uGarmentTint, fGarment );
                diffuseColor *= sampledDiffuseColor;
              #endif`,
            );
        };
      } else {
        cloned.color.multiply(garmentColor);
      }
      if (preset.roughnessMin !== undefined) {
        cloned.roughness = Math.max(cloned.roughness ?? 0.65, preset.roughnessMin);
      }
      if (sheenColor && cloned instanceof THREE.MeshPhysicalMaterial) {
        cloned.sheen = Math.max(cloned.sheen, 0.22);
        cloned.sheenColor = sheenColor.clone();
      }
      cloned.needsUpdate = true;
      return cloned;
    });

    mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0]!;
  });
}

export interface ContactShadowHandle {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.MeshBasicMaterial;
  setPositionXZ(x: number, z: number): void;
  /** Attenuates opacity & subtly expands penumbra as character feet lift off the floor. */
  setFootLift(minFootY: number): void;
  dispose(): void;
}

let sharedShadowTex: THREE.CanvasTexture | null = null;
let sharedShadowRefCount = 0;

function acquireContactShadowTexture(): THREE.CanvasTexture {
  sharedShadowRefCount++;
  if (sharedShadowTex) return sharedShadowTex;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.04, size / 2, size / 2, size * 0.48);
    grad.addColorStop(0.0, 'rgba(26, 20, 16, 0.58)');
    grad.addColorStop(0.32, 'rgba(30, 24, 18, 0.38)');
    grad.addColorStop(0.62, 'rgba(34, 28, 22, 0.14)');
    grad.addColorStop(1.0, 'rgba(34, 28, 22, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sharedShadowTex = tex;
  return tex;
}

function releaseContactShadowTexture(): void {
  sharedShadowRefCount = Math.max(0, sharedShadowRefCount - 1);
  if (sharedShadowRefCount === 0 && sharedShadowTex) {
    sharedShadowTex.dispose();
    sharedShadowTex = null;
  }
}

/**
 * L4 tight double-layer Contact AO decal at y=+0.002m, renderOrder=40, depthWrite=false.
 * Shares a single 128x128 radial CanvasTexture across every character instance.
 */
export function attachGroundContactShadow(radiusX = 0.28, radiusZ = 0.24): ContactShadowHandle {
  const tex = acquireContactShadowTexture();
  const geo = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  geo.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.92,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'contact_shadow_ao';
  mesh.position.y = 0.002;
  mesh.renderOrder = 40;
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  return {
    mesh,
    material,
    setPositionXZ(x: number, z: number): void {
      mesh.position.x = x;
      mesh.position.z = z;
    },
    setFootLift(minFootY: number): void {
      const lift = Math.max(0, minFootY - 0.015);
      const fade = THREE.MathUtils.clamp(1 - lift * 4.2, 0.24, 1.0);
      material.opacity = 0.92 * fade;
      const spread = 1 + Math.min(lift * 1.35, 0.35);
      mesh.scale.set(spread, 1, spread);
    },
    dispose(): void {
      mesh.parent?.remove(mesh);
      geo.dispose();
      material.dispose();
      releaseContactShadowTexture();
    },
  };
}
