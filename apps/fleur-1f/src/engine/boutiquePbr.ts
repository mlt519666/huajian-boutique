/**
 * boutiquePbr.ts — Stage 9 Saint-Germain architectural PBR textures & morning light shafts.
 * Generates compact procedural textures (512px cinema / 256px mobile) with zero external GLBs:
 * - Venetian limewash plaster + fine bump
 * - Calacatta gold-veined Italian marble (MeshPhysicalMaterial clearcoat)
 * - Rich French walnut cathedral grain + pore bump
 * - Brushed satin brass + warm 3000K niche LED accents
 * - Subtle diagonal east French-window morning sunbeams
 */
import * as THREE from 'three';

export interface BoutiquePbrSet {
  readonly plasterMap: THREE.CanvasTexture;
  readonly plasterBump: THREE.CanvasTexture | null;
  readonly marbleMap: THREE.CanvasTexture;
  readonly walnutMap: THREE.CanvasTexture;
  readonly walnutBump: THREE.CanvasTexture | null;
  readonly brassMap: THREE.CanvasTexture;
  dispose(): void;
}

function h2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function vnoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy);
  const b = h2(ix + 1, iy);
  const c = h2(ix, iy + 1);
  const d = h2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += vnoise(x * freq, y * freq) * amp;
    freq *= 2.02;
    amp *= 0.5;
  }
  return sum;
}

function finishTex(canvas: HTMLCanvasElement, isColor: boolean, repeat = 2): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = isColor ? 4 : 1;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D, ImageData] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx, ctx.createImageData(size, size)];
}

export function createBoutiquePbrSet(isMobile: boolean): BoutiquePbrSet {
  const size = isMobile ? 256 : 512;

  // 1. Venetian limewash plaster (#f1ebe0 warm alabaster with soft troweled clouding)
  const [pC, pCtx, pImg] = makeCanvas(size);
  const [pbC, pbCtx, pbImg] = makeCanvas(size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm((x / size) * 7.0, (y / size) * 7.0, 3);
      const fine = h2(x, y) * 0.035;
      const v = n * 0.10 + fine - 0.05;
      const idx = (y * size + x) * 4;
      pImg.data[idx] = Math.min(255, Math.max(200, Math.round(240 + v * 48)));
      pImg.data[idx + 1] = Math.min(255, Math.max(195, Math.round(234 + v * 46)));
      pImg.data[idx + 2] = Math.min(255, Math.max(185, Math.round(223 + v * 42)));
      pImg.data[idx + 3] = 255;
      const bv = Math.min(255, Math.max(0, Math.round(128 + (n - 0.5) * 90 + fine * 200)));
      pbImg.data[idx] = pbImg.data[idx + 1] = pbImg.data[idx + 2] = bv;
      pbImg.data[idx + 3] = 255;
    }
  }
  pCtx.putImageData(pImg, 0, 0);
  pbCtx.putImageData(pbImg, 0, 0);

  // 2. Calacatta gold-veined Italian marble
  const [mC, mCtx, mImg] = makeCanvas(size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const warp = fbm(u * 4.5 + 3.1, v * 4.5 + 1.7, 3) * 1.45;
      const vein = Math.abs(Math.sin((u * 3.0 + v * 1.8 + warp) * Math.PI));
      const greyVein = Math.pow(1 - vein, 8.5);
      const goldVein = Math.pow(1 - Math.abs(Math.sin((u * 2.2 - v * 2.6 + warp * 0.9) * Math.PI)), 16.0);
      const idx = (y * size + x) * 4;
      const base = 245 - greyVein * 68;
      mImg.data[idx] = Math.min(255, Math.max(140, Math.round(base + goldVein * -32)));
      mImg.data[idx + 1] = Math.min(255, Math.max(132, Math.round(base - 3 + goldVein * -46)));
      mImg.data[idx + 2] = Math.min(255, Math.max(115, Math.round(base - 9 + goldVein * -72)));
      mImg.data[idx + 3] = 255;
    }
  }
  mCtx.putImageData(mImg, 0, 0);

  // 3. Rich silky French walnut satin grain (subtle horizontal variation, never tiger-striped)
  const [wC, wCtx, wImg] = makeCanvas(size);
  const [wbC, wbCtx, wbImg] = makeCanvas(size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const ring = Math.sin((u * 8.0 + fbm(u * 2.0, v * 6.0, 3) * 1.4) * Math.PI);
      const g = ring * 0.5 + 0.5;
      const pore = h2(x, Math.floor(y / 2)) * 0.04;
      const t = g * 0.16 - 0.08 - pore;
      const idx = (y * size + x) * 4;
      wImg.data[idx] = Math.min(255, Math.max(60, Math.round(134 * (1 + t))));
      wImg.data[idx + 1] = Math.min(255, Math.max(42, Math.round(96 * (1 + t))));
      wImg.data[idx + 2] = Math.min(255, Math.max(28, Math.round(66 * (1 + t))));
      wImg.data[idx + 3] = 255;
      const bv = Math.min(255, Math.max(0, Math.round(122 + g * 28 - pore * 120)));
      wbImg.data[idx] = wbImg.data[idx + 1] = wbImg.data[idx + 2] = bv;
      wbImg.data[idx + 3] = 255;
    }
  }
  wCtx.putImageData(wImg, 0, 0);
  wbCtx.putImageData(wbImg, 0, 0);

  // 4. Brushed satin brass
  const [brC, brCtx, brImg] = makeCanvas(128);
  for (let y = 0; y < 128; y++) {
    const streak = (h2(y, 17) - 0.5) * 18;
    for (let x = 0; x < 128; x++) {
      const f = (h2(x * 0.2, y) - 0.5) * 8 + streak;
      const idx = (y * 128 + x) * 4;
      brImg.data[idx] = Math.min(255, Math.max(150, Math.round(206 + f)));
      brImg.data[idx + 1] = Math.min(255, Math.max(122, Math.round(176 + f * 0.9)));
      brImg.data[idx + 2] = Math.min(255, Math.max(76, Math.round(118 + f * 0.7)));
      brImg.data[idx + 3] = 255;
    }
  }
  brCtx.putImageData(brImg, 0, 0);

  const plasterMap = finishTex(pC, true, 3);
  const plasterBump = isMobile ? null : finishTex(pbC, false, 3);
  const marbleMap = finishTex(mC, true, 2);
  const walnutMap = finishTex(wC, true, 2);
  const walnutBump = isMobile ? null : finishTex(wbC, false, 2);
  const brassMap = finishTex(brC, true, 2);

  return {
    plasterMap,
    plasterBump,
    marbleMap,
    walnutMap,
    walnutBump,
    brassMap,
    dispose(): void {
      plasterMap.dispose();
      plasterBump?.dispose();
      marbleMap.dispose();
      walnutMap.dispose();
      walnutBump?.dispose();
      brassMap.dispose();
    },
  };
}

export function applyBoutiquePbr(
  root: THREE.Object3D,
  pbr: BoutiquePbrSet,
  lightMap: THREE.Texture | null = null,
  isMobile = false,
): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const isMainShell = /MainShell/i.test(mesh.name) || /MainShell/i.test(mesh.parent?.name || '');
    const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const nextMats = srcMats.map((raw) => {
      const std = raw as THREE.MeshStandardMaterial;
      if (!std?.isMeshStandardMaterial) return raw;
      const nm = std.name || '';
      if (/WarmLED|LampGlow/i.test(nm)) {
        std.color.setHex(0xfff1d8);
        std.emissive.setHex(0xffe4b8);
        std.emissiveIntensity = 1.45;
        std.needsUpdate = true;
        return std;
      }
      if (/Calacatta|Marble/i.test(nm)) {
        if (isMobile) {
          std.color.setHex(0xffffff);
          std.map = pbr.marbleMap;
          std.roughness = 0.22;
          std.metalness = 0.02;
          std.needsUpdate = true;
          return std;
        }
        const marble = new THREE.MeshPhysicalMaterial({
          name: nm,
          color: 0xffffff,
          map: pbr.marbleMap,
          roughness: 0.18,
          metalness: 0.02,
          clearcoat: 0.65,
          clearcoatRoughness: 0.10,
          envMapIntensity: 0.85,
        });
        if (isMainShell && lightMap && mesh.geometry.attributes.uv1) {
          marble.lightMap = lightMap;
          marble.lightMapIntensity = 0.55;
        }
        return marble;
      }
      if (/Walnut|OakFlute/i.test(nm)) {
        std.color.setHex(0xffffff);
        std.map = pbr.walnutMap;
        std.bumpMap = pbr.walnutBump;
        std.bumpScale = pbr.walnutBump ? 0.008 : 0;
        std.roughness = 0.42;
        std.metalness = 0.04;
        if (isMainShell && lightMap && mesh.geometry.attributes.uv1) {
          std.lightMap = lightMap;
          std.lightMapIntensity = 0.58;
        }
        std.needsUpdate = true;
        return std;
      }
      if (/Brass/i.test(nm)) {
        std.color.setHex(0xffffff);
        std.map = pbr.brassMap;
        std.metalness = 0.88;
        std.roughness = /Antique/i.test(nm) ? 0.32 : 0.22;
        std.envMapIntensity = 1.15;
        std.needsUpdate = true;
        return std;
      }
      if (/VenetianPlaster|CeilingPlaster|TrimCream|V5_Plaster/i.test(nm)) {
        std.color.setHex(/TrimCream/i.test(nm) ? 0xfbf7f0 : 0xffffff);
        std.map = pbr.plasterMap;
        std.bumpMap = pbr.plasterBump;
        std.bumpScale = pbr.plasterBump ? 0.005 : 0;
        std.roughness = 0.86;
        std.metalness = 0.0;
        if (isMainShell && lightMap && mesh.geometry.attributes.uv1) {
          std.lightMap = lightMap;
          std.lightMapIntensity = 0.72;
        }
        std.needsUpdate = true;
        return std;
      }
      return std;
    });
    mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0]!;
  });
}

/** Two subtle translucent warm morning sunbeam light shafts entering from the east French windows. */
export function buildEastWindowSunbeams(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'east_window_sunbeams';
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0.0, 'rgba(255, 240, 206, 0.92)');
  g.addColorStop(0.35, 'rgba(255, 236, 196, 0.42)');
  g.addColorStop(1.0, 'rgba(255, 236, 196, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(4.6, 2.55);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.055,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  for (const zPos of [2.0, -2.0]) {
    const shaft = new THREE.Mesh(geo, mat);
    shaft.position.set(3.85, 1.55, zPos);
    shaft.rotation.set(0.08, 0.12, 0.34);
    shaft.renderOrder = 32;
    group.add(shaft);
  }
  return group;
}
