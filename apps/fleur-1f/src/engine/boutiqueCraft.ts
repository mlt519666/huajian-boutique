/**
 * boutiqueCraft.ts — Stage 8 quiet-luxury architectural finishing helpers for sceneShell.ts:
 * - Procedural 512x512 warm Parisian herringbone oak parquet (colorMap #d4bfa4 / #c4ac8e + subtle bumpMap)
 * - Draped cream linen/velvet pleated half-open VIP fitting room curtain at fx_fitting_room_vip doorway
 */
import * as THREE from 'three';

export interface ParquetTextureSet {
  readonly colorMap: THREE.CanvasTexture;
  readonly bumpMap: THREE.CanvasTexture;
  dispose(): void;
}

function hash2d(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Generates seamless 512x512 warm Parisian herringbone oak parquet textures (~1.3 MiB RGBA total).
 * Avoids clinical cold-white shell floors while keeping zero external GLB or network overhead.
 */
export function createHerringboneParquetTextures(
  size = 512,
  repeat = 8,
  includeBump = true,
): ParquetTextureSet {
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d')!;

  const bCanvas = includeBump ? document.createElement('canvas') : null;
  if (bCanvas) {
    bCanvas.width = size;
    bCanvas.height = size;
  }
  const bCtx = bCanvas?.getContext('2d') ?? null;

  // Warm oak base so zero dark diamond holes appear at plank joints
  cCtx.fillStyle = '#cbb396';
  cCtx.fillRect(0, 0, size, size);
  if (bCtx) {
    bCtx.fillStyle = '#909090';
    bCtx.fillRect(0, 0, size, size);
  }

  // Seamless European long-plank chevron / herringbone bands (8 columns x 8 rows per tile)
  const cols = 4;
  const rows = 8;
  const colW = size / cols;
  const rowH = size / rows;

  for (let c = 0; c < cols; c++) {
    const dir = c % 2 === 0 ? 1 : -1;
    const x0 = c * colW;
    const x1 = x0 + colW;
    for (let r = -2; r < rows + 2; r++) {
      const seed = hash2d(c * 13 + 7, (r + 16) % rows + 23);
      const tone = seed * 0.11 - 0.055;
      const shade = c % 2 === 0 ? 1.02 : 0.96;
      const baseR = Math.round(THREE.MathUtils.clamp(214 * shade * (1 + tone), 178, 228));
      const baseG = Math.round(THREE.MathUtils.clamp(192 * shade * (1 + tone), 158, 208));
      const baseB = Math.round(THREE.MathUtils.clamp(164 * shade * (1 + tone), 132, 182));

      const yA = r * rowH;
      const yB = yA + (dir > 0 ? rowH * 0.62 : -rowH * 0.62);

      const drawPlank = (ctx: CanvasRenderingContext2D, fill: string, stroke: string): void => {
        ctx.beginPath();
        ctx.moveTo(x0, yA);
        ctx.lineTo(x1, yB);
        ctx.lineTo(x1, yB + rowH);
        ctx.lineTo(x0, yA + rowH);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = Math.max(0.8, size / 380);
        ctx.stroke();
      };

      drawPlank(cCtx, `rgb(${baseR},${baseG},${baseB})`, 'rgba(138, 110, 82, 0.34)');

      // Delicate oak grain lines parallel to plank slope
      cCtx.strokeStyle = `rgba(126, 98, 70, ${(0.05 + seed * 0.035).toFixed(3)})`;
      cCtx.lineWidth = Math.max(0.6, size / 512);
      for (let g = 1; g <= 3; g++) {
        const off = (rowH * g) / 4;
        cCtx.beginPath();
        cCtx.moveTo(x0, yA + off);
        cCtx.lineTo(x1, yB + off);
        cCtx.stroke();
      }

      if (bCtx) {
        const bv = Math.round(178 + seed * 42);
        drawPlank(bCtx, `rgb(${bv},${bv},${bv})`, '#555555');
      }
    }
  }

  const configure = (canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = includeBump ? 4 : 1;
    tex.needsUpdate = true;
    return tex;
  };

  const colorMap = configure(cCanvas, true);
  const bumpMap = bCanvas ? configure(bCanvas, false) : colorMap;

  return {
    colorMap,
    bumpMap,
    dispose(): void {
      colorMap.dispose();
      if (bumpMap !== colorMap) bumpMap.dispose();
    },
  };
}

/**
 * Builds a draped cream linen/velvet pleated half-open curtain mounted across the
 * fx_fitting_room_vip doorway facing -X (x=4.35, z=-4.5, doorway width ~1.15m, height ~2.35m).
 * Pure procedural geometry (L1 renderOrder: 10, zero external GLB).
 */
export function buildVipFittingRoomCurtain(fittingRoomObj?: THREE.Object3D): THREE.Group {
  const group = new THREE.Group();
  group.name = 'vip_fitting_room_curtain';

  // Derive doorway face position from loaded fixture box when available
  let doorX = 4.35;
  let doorZ = -4.5;
  let height = 2.42;
  if (fittingRoomObj) {
    const box = new THREE.Box3().setFromObject(fittingRoomObj);
    if (Number.isFinite(box.min.x)) {
      doorX = box.min.x + 0.04;
      doorZ = (box.min.z + box.max.z) * 0.5;
      height = Math.min(2.65, Math.max(2.15, (box.max.y - box.min.y) * 0.72));
    }
  }

  const linenMat = new THREE.MeshPhysicalMaterial({
    name: 'vip_cream_linen_curtain',
    color: 0xeae1d3,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.42,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xfffaf0),
    side: THREE.DoubleSide,
  });

  const makePleatedPanel = (width: number, zOffset: number, gatherSign: number): THREE.Mesh => {
    const segU = 18;
    const segV = 12;
    const geo = new THREE.PlaneGeometry(width, height, segU, segV);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i); // along curtain width
      const v = pos.getY(i); // [-height/2, height/2]
      const normY = (v + height * 0.5) / height; // 0 bottom -> 1 top
      const pleat = Math.sin((u / width) * Math.PI * 10) * (0.036 + (1 - normY) * 0.012);
      // Graceful slight half-open tieback pinch around waist height
      const waist = Math.exp(-Math.pow((normY - 0.36) / 0.28, 2));
      const pull = gatherSign * waist * 0.08 * (1 - (u / width + 0.5) * gatherSign * 0.5);
      pos.setZ(i, pleat);
      pos.setX(i, u + pull);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, linenMat);
    mesh.rotation.y = -Math.PI / 2; // faces -X toward the boutique interior
    mesh.position.set(doorX, height * 0.5 + 0.02, doorZ + zOffset);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.renderOrder = 10;
    return mesh;
  };

  // Brass tension rod above the curtain
  const rodGeo = new THREE.CylinderGeometry(0.014, 0.014, 1.38, 12);
  rodGeo.rotateX(Math.PI / 2);
  const rodMat = new THREE.MeshStandardMaterial({ color: 0xc5a46b, metalness: 0.85, roughness: 0.28 });
  const rod = new THREE.Mesh(rodGeo, rodMat);
  rod.position.set(doorX, height + 0.03, doorZ);
  rod.renderOrder = 10;

  group.add(
    rod,
    makePleatedPanel(0.46, -0.44, -1),
    makePleatedPanel(0.46, 0.44, 1),
  );
  return group;
}

export function isGlassMaterial(mat: THREE.MeshStandardMaterial): boolean {
  return /glass|vitrine|display_glass|lens/i.test(mat.name) || (mat.transparent && mat.opacity < 0.85);
}

/** Contract 02 renderOrder: L0 shell=0, L1 opaque=10, L3 glass=30 (depthWrite=false). */
export function configureMeshLayer(mesh: THREE.Mesh, isShell: boolean): void {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  let hasGlass = false;
  for (const raw of mats) {
    const std = raw as THREE.MeshStandardMaterial;
    if (!std.isMeshStandardMaterial) continue;
    if (isGlassMaterial(std)) {
      hasGlass = true;
      std.transparent = true;
      std.depthWrite = false;
      std.side = THREE.FrontSide;
      if (std.opacity > 0.35) std.opacity = 0.22;
      if (std.roughness > 0.12) std.roughness = 0.05;
      continue;
    }
    std.depthWrite = true;
    if (isShell) {
      std.side = THREE.FrontSide;
      if (
        /plaster|wall|floor|limestone|stone|ceil/i.test(std.name) ||
        (std.color.r > 0.88 && std.color.g > 0.88 && std.color.b > 0.86)
      ) {
        std.color.multiply(new THREE.Color(0xefeae0));
      }
      if (std.roughness < 0.35 && !/mirror|brass|gold|chrome|metal/i.test(std.name)) {
        std.roughness = 0.78;
      }
    }
  }
  mesh.renderOrder = hasGlass ? 30 : isShell ? 0 : 10;
}

export function hangGarmentOnRail(
  obj: THREE.Object3D,
  x: number,
  railY: number,
  z: number,
  rotYDeg: number,
  scale: number,
): void {
  obj.scale.setScalar(scale);
  obj.rotation.set(0, rotYDeg * (Math.PI / 180), 0);
  obj.position.set(x, 0, z);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  obj.position.y += Number.isFinite(box.max.y) ? railY - box.max.y : railY - 0.6;
  obj.updateMatrixWorld(true);
}

export interface LayoutFixtureEntry {
  id: string;
  zone: string;
  file: string;
  position: [number, number, number];
  rotationYDeg: number;
  scale: number;
  footprintM?: [number, number];
  heightM?: number;
  enabledInBakeoff: boolean;
}

export interface FleurLayoutData {
  schemaVersion: string;
  id: string;
  metrics: {
    shellInteriorBoundsM: { min: [number, number, number]; max: [number, number, number] };
  };
  shell: {
    file: string;
    position: [number, number, number];
    rotationYDeg: number;
    scale: number;
  };
  fixtures: LayoutFixtureEntry[];
}
