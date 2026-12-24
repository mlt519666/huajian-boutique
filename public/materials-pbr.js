import * as T from './three.module.min.js';

/**
 * Calibrated Parisian Atelier PBR Material Library (Restored to crisp luminous Image #1 look!)
 * - Crisp high-frequency Linen / Knit / Jacquard / Velvet normal maps + Sheen
 * - Rich warm satin walnut, luminous honey-oak herringbone parquet, airy cream plaster, brushed brass
 * - Zero murky/dark third-party albedo washout!
 */
export function makeCanvas(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  fn(c.getContext('2d'), w, h); return c;
}

export function toTex(c, isColor = true, rep = [1, 1], maxAniso = 8) {
  const t = new T.CanvasTexture(c);
  t.colorSpace = isColor ? T.SRGBColorSpace : T.NoColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(rep[0], rep[1]);
  t.anisotropy = maxAniso;
  return t;
}

export function heightToNormal(hCanvas, strength = 1.6, rep = [1, 1], maxAniso = 8) {
  const w = hCanvas.width, h = hCanvas.height;
  const src = hCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const ctx = out.getContext('2d'), dst = ctx.createImageData(w, h);
  const s = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (s(x+1,y-1)+2*s(x+1,y)+s(x+1,y+1)-(s(x-1,y-1)+2*s(x-1,y)+s(x-1,y+1)))*strength;
    const dy = (s(x-1,y+1)+2*s(x,y+1)+s(x+1,y+1)-(s(x-1,y-1)+2*s(x,y-1)+s(x+1,y-1)))*strength;
    const l = Math.hypot(dx, dy, 1) || 1, i = (y * w + x) * 4;
    dst.data[i]   = ((-dx / l) * 0.5 + 0.5) * 255;
    dst.data[i+1] = ((-dy / l) * 0.5 + 0.5) * 255;
    dst.data[i+2] = ((1 / l) * 0.5 + 0.5) * 255;
    dst.data[i+3] = 255;
  }
  ctx.putImageData(dst, 0, 0);
  return toTex(out, false, rep, maxAniso);
}

export function buildParisianStudioEnv(renderer) {
  const pmrem = new T.PMREMGenerator(renderer);
  const es = new T.Scene();
  es.background = new T.Color(0x312a21);
  const addP = (col, mul, w, h, pos, rot) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(mul), side: T.DoubleSide })
    );
    m.position.set(...pos); m.rotation.set(...rot); es.add(m);
  };
  addP('#fff7e6', 4.6, 5.6, 6.4, [-6.0, 2.2, 1.4], [0, Math.PI / 2, 0]);
  addP('#ffedd4', 3.0, 7.2, 5.2, [0, 5.2, 0.2], [Math.PI / 2, 0, 0]);
  addP('#f3e7d5', 1.7, 6.4, 4.2, [5.8, 2.0, 0.4], [0, -Math.PI / 2, 0]);
  addP('#1d453d', 0.95, 10.0, 5.0, [0, 2.2, -6.2], [0, 0, 0]);
  addP('#9c6f46', 0.95, 14.0, 14.0, [0, -2.5, 0], [-Math.PI / 2, 0, 0]);
  const rt = pmrem.fromScene(es, 0.032);
  pmrem.dispose();
  return rt.texture;
}

export function createPseudoSSSSkinMaterial() {
  const mat = new T.MeshPhysicalMaterial({
    color: '#e7bc9f',
    roughness: 0.46,
    metalness: 0.0,
    sheen: 0.36,
    sheenColor: new T.Color('#ffc4aa'),
    sheenRoughness: 0.66,
    envMapIntensity: 0.48
  });
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      vec3 viewDirSSS = normalize(vViewPosition);
      float fresnelSSS = pow(1.0 - clamp(dot(normalize(normal), viewDirSSS), 0.0, 1.0), 2.4);
      gl_FragColor.rgb += vec3(0.24, 0.088, 0.05) * fresnelSSS * 0.56;
      #include <dithering_fragment>
      `
    );
  };
  return mat;
}

export function createFabricLibrary(renderer) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // Crisp calibrated woven linen normal map (high micro-contrast, zero muddy washout!)
  const linenNorm = heightToNormal(makeCanvas(128, 128, (c, W, H) => {
    c.fillStyle = '#7f7f7f'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) {
      const odd = ((x + y) >> 2) & 1;
      const jitter = ((x * 13 + y * 7) % 19) - 9;
      c.fillStyle = odd ? `rgb(${186+jitter},${186+jitter},${186+jitter})` : `rgb(${74+jitter},${74+jitter},${74+jitter})`;
      c.fillRect(x, y, 2, 4);
      c.fillStyle = odd ? '#525252' : '#b8b8b8';
      c.fillRect(x + 2, y, 2, 4);
    }
  }), 1.75, [7, 7], aniso);

  const knitNorm = heightToNormal(makeCanvas(128, 128, (c, W, H) => {
    c.fillStyle = '#606060'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#d8d8d8'; c.lineWidth = 2.6;
    for (let y = 0; y < H + 8; y += 8) for (let x = 0; x < W; x += 12) {
      c.beginPath(); c.moveTo(x + 1, y); c.lineTo(x + 6, y + 6); c.lineTo(x + 11, y); c.stroke();
    }
  }), 2.0, [7, 7], aniso);

  // Whisper-soft Parisian botanical silk-damask jacquard normal (refined weave, zero harsh target rings!)
  const jacquardNorm = heightToNormal(makeCanvas(256, 256, (c, W, H) => {
    c.fillStyle = '#7c7c7c'; c.fillRect(0, 0, W, H);
    // Fine satin warp/weft micro-grain base
    for (let y = 0; y < H; y += 3) {
      c.fillStyle = y % 6 ? '#888888' : '#707070';
      c.fillRect(0, y, W, 1.5);
    }
    // Delicate botanical ogee & small fleur-de-lis jacquard relief
    c.strokeStyle = '#a4a4a4'; c.lineWidth = 1.6;
    for (let y = 0; y < H; y += 64) for (let x = 0; x < W; x += 64) {
      const ox = (y / 64) % 2 ? 32 : 0;
      const cx = (x + ox) % W, cy = y + 32;
      c.beginPath(); c.moveTo(cx, cy - 26); c.quadraticCurveTo(cx + 22, cy, cx, cy + 26);
      c.quadraticCurveTo(cx - 22, cy, cx, cy - 26); c.stroke();
      c.fillStyle = '#9c9c9c';
      for (let p = 0; p < 4; p++) {
        const a = p * Math.PI * 0.5;
        c.beginPath(); c.ellipse(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7, 5.5, 2.6, a, 0, Math.PI * 2); c.fill();
      }
    }
  }), 0.88, [4, 4], aniso);

  const velvetNorm = heightToNormal(makeCanvas(128, 128, (c, W, H) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 2400; i++) {
      const v = 104 + Math.random() * 48;
      c.fillStyle = `rgb(${v|0},${v|0},${v|0})`;
      c.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
  }), 0.85, [9, 9], aniso);

  const compositeCanvas = document.createElement('canvas');
  compositeCanvas.width = 512; compositeCanvas.height = 512;
  const compositeTex = toTex(compositeCanvas, true, [1, 1], aniso);
  compositeTex.wrapS = compositeTex.wrapT = T.ClampToEdgeWrapping;

  const FABRICS = {
    linen: {
      name: '亚麻 Linen',
      baseHex: '#a84f3c',
      roughness: 0.84, sheen: 0.44, sheenRoughness: 0.76, sheenColor: '#f6cab2',
      normalMap: linenNorm, normalScale: 0.76
    },
    knit: {
      name: '针织 Knit',
      baseHex: '#9d5342',
      roughness: 0.90, sheen: 0.56, sheenRoughness: 0.84, sheenColor: '#f2cfba',
      normalMap: knitNorm, normalScale: 0.92
    },
    jacquard: {
      name: '提花 Jacquard',
      baseHex: '#934438',
      roughness: 0.56, sheen: 0.78, sheenRoughness: 0.38, sheenColor: '#ffdcb9',
      normalMap: jacquardNorm, normalScale: 0.44
    },
    velvet: {
      name: '丝绒 Velvet',
      baseHex: '#7d2f2b',
      roughness: 0.72, sheen: 0.96, sheenRoughness: 0.30, sheenColor: '#f7ad9b',
      normalMap: velvetNorm, normalScale: 0.48
    }
  };

  let activeKey = 'linen';
  const garmentMat = new T.MeshPhysicalMaterial({
    map: compositeTex,
    normalMap: FABRICS.linen.normalMap,
    normalScale: new T.Vector2(0.76, 0.76),
    roughness: FABRICS.linen.roughness,
    metalness: 0.0,
    sheen: FABRICS.linen.sheen,
    sheenRoughness: FABRICS.linen.sheenRoughness,
    sheenColor: new T.Color(FABRICS.linen.sheenColor),
    side: T.DoubleSide,
    envMapIntensity: 0.48
  });

  function setFabric(key, decalCanvas) {
    if (!FABRICS[key]) return;
    activeKey = key;
    const f = FABRICS[key];
    garmentMat.normalMap = f.normalMap;
    garmentMat.normalScale.set(f.normalScale, f.normalScale);
    garmentMat.roughness = f.roughness;
    garmentMat.sheen = f.sheen;
    garmentMat.sheenRoughness = f.sheenRoughness;
    garmentMat.sheenColor.set(f.sheenColor);
    garmentMat.needsUpdate = true;
    if (decalCanvas) syncDecal(decalCanvas);
  }

  function syncDecal(decalCanvas, baseTintOverride = null) {
    const f = FABRICS[activeKey];
    const ctx = compositeCanvas.getContext('2d');
    ctx.fillStyle = baseTintOverride || f.baseHex;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle crisp slub linen warp/weft highlights (keeps terracotta luminous & airy!)
    for (let i = 0; i < 512; i += 3) {
      ctx.fillStyle = i % 6 ? 'rgba(255,244,230,0.048)' : 'rgba(35,12,6,0.048)';
      ctx.fillRect(i, 0, 1.2, 512);
      ctx.fillRect(0, i, 512, 1.2);
    }
    // Pre-baked soft drape vertical fold AO shading
    for (let k = 0; k < 6; k++) {
      const fx = 55 + k * 82;
      const g = ctx.createLinearGradient(fx - 26, 0, fx + 26, 0);
      g.addColorStop(0, 'rgba(38,14,8,0)');
      g.addColorStop(0.5, 'rgba(38,14,8,0.14)');
      g.addColorStop(1, 'rgba(38,14,8,0)');
      ctx.fillStyle = g;
      ctx.fillRect(fx - 26, 130, 52, 370);
    }
    const neckG = ctx.createRadialGradient(256, 48, 22, 256, 48, 128);
    neckG.addColorStop(0, 'rgba(32,12,8,0.24)'); neckG.addColorStop(1, 'rgba(32,12,8,0)');
    ctx.fillStyle = neckG; ctx.fillRect(0, 0, 512, 190);

    // Overlay 5-color embroidery decal cleanly onto front panel UV band
    ctx.save();
    ctx.filter = 'drop-shadow(0px 2px 2px rgba(42, 14, 8, 0.32))';
    ctx.drawImage(decalCanvas, 44, 245, 424, 212);
    ctx.restore();

    for (let y = 245; y < 460; y += 4) {
      ctx.fillStyle = 'rgba(40,16,10,0.05)';
      ctx.fillRect(44, y, 424, 1);
    }
    compositeTex.needsUpdate = true;
  }

  // Style A: Serene Honed Limestone & Carrara Slabs with Whisper-Thin Champagne-Brass Hairline Grout!
  const marbleTileAlbedo = toTex(makeCanvas(512, 512, (c, W, H) => {
    c.fillStyle = '#f2ece2'; c.fillRect(0, 0, W, H);
    const tones = ['#f4efe6', '#efe9de', '#f1ebe0', '#f3ede4'];
    for (let r = 0; r < 2; r++) for (let col = 0; col < 2; col++) {
      c.fillStyle = tones[r * 2 + col];
      c.fillRect(col * 256, r * 256, 256, 256);
    }
    for (let i = 0; i < 28; i++) {
      c.strokeStyle = i % 3 ? 'rgba(164,154,142,0.16)' : 'rgba(198,180,150,0.14)';
      c.lineWidth = 0.8 + (i % 4) * 0.6;
      c.beginPath();
      let x = (i * 53) % W, y = 0;
      c.moveTo(x, y);
      for (let s = 0; s < 12; s++) {
        x += (((i * 19 + s * 31) % 41) - 18) * 1.4;
        y += H / 12;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    c.strokeStyle = 'rgba(198,168,116,0.58)'; c.lineWidth = 2.0;
    c.strokeRect(1, 1, W - 2, H - 2);
    c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
  }), true, [4, 4], aniso);

  const marbleTileNorm = heightToNormal(makeCanvas(256, 256, (c, W, H) => {
    c.fillStyle = '#c8c8c8'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#404040'; c.lineWidth = 3.0;
    c.strokeRect(1.5, 1.5, W - 3, H - 3);
    c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
  }), 1.4, [4, 4], aniso);

  return { FABRICS, garmentMat, setFabric, syncDecal, getActiveKey: () => activeKey, linenNorm };
}

export function createBoutiqueMaterials(renderer) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // Style A Museum-Grade 1024px Tactile French White-Oak Herringbone Parquet (Albedo + Dual-Layer Normal + PBR RoughnessMap!)
  const hbAlbedo = toTex(makeCanvas(1024, 1024, (c, W, H) => {
    c.fillStyle = '#cfc4b3'; c.fillRect(0, 0, W, H);
    const cols = 8, rows = 16, cw = W / cols, rh = H / rows;
    for (let r = -2; r < rows + 2; r++) for (let col = 0; col < cols; col++) {
      const even = col % 2 === 0;
      const seed = Math.abs((r * 73 + col * 31) * 19);
      const sh = (seed % 25) - 12;
      const warm = ((seed >> 3) % 9) - 4;
      const x0 = col * cw, y0 = r * rh + (even ? 0 : rh * 0.5);
      const pathPlank = () => {
        c.beginPath();
        if (even) { c.moveTo(x0,y0); c.lineTo(x0+cw,y0+rh); c.lineTo(x0+cw,y0+rh*2); c.lineTo(x0,y0+rh); }
        else { c.moveTo(x0,y0+rh); c.lineTo(x0+cw,y0); c.lineTo(x0+cw,y0+rh); c.lineTo(x0,y0+rh*2); }
        c.closePath();
      };
      c.save();
      pathPlank();
      // Subtle lengthwise oak gradient within each board (authentic sawn timber tonal shift!)
      const gPlank = c.createLinearGradient(x0, y0, x0 + cw, y0 + rh * 2);
      const r0 = (212 + sh + warm) | 0, g0 = (202 + sh * 0.90) | 0, b0 = (186 + sh * 0.80) | 0;
      gPlank.addColorStop(0, `rgb(${r0+5},${g0+4},${b0+3})`);
      gPlank.addColorStop(0.55, `rgb(${r0},${g0},${b0})`);
      gPlank.addColorStop(1, `rgb(${r0-6},${g0-5},${b0-4})`);
      c.fillStyle = gPlank;
      c.fill();
      c.clip();
      const ang = even ? Math.atan2(rh, cw) : Math.atan2(-rh, cw);
      c.translate(x0 + cw * 0.5, y0 + rh);
      c.rotate(ang);
      // Organic wavy cathedral oak grain & fine dark oak pores!
      for (let g = -36; g <= 36; g += 2.2) {
        const wave = Math.sin((g + (seed % 17)) * 0.24) * 5.5;
        c.strokeStyle = (Math.abs(Math.round(g)) % 5 === 0) ? 'rgba(98,80,58,0.19)' : 'rgba(255,250,242,0.11)';
        c.lineWidth = (Math.abs(Math.round(g)) % 7 === 0) ? 1.8 : 1.0;
        c.beginPath();
        c.moveTo(-cw * 1.1, g);
        c.quadraticCurveTo(0, g + wave, cw * 1.1, g - wave * 0.45);
        c.stroke();
      }
      // Fine dark medullary pores & occasional subtle oak pin-knot
      for (let p = 0; p < 18; p++) {
        const px = (((seed * 13 + p * 41) % 180) - 90);
        const py = (((seed * 7 + p * 23) % 52) - 26);
        c.fillStyle = 'rgba(84,66,46,0.22)';
        c.fillRect(px, py, 9 + (p % 11), 1.2);
      }
      if (seed % 7 === 0) {
        c.fillStyle = 'rgba(104,84,60,0.24)';
        c.beginPath(); c.ellipse((seed % 40) - 20, ((seed >> 2) % 18) - 9, 6.5, 2.8, 0.1, 0, Math.PI * 2); c.fill();
      }
      c.restore();
      // Crisp micro-bevel V-groove seam + subtle bright top edge bevel!
      pathPlank();
      c.strokeStyle = 'rgba(88,72,54,0.34)'; c.lineWidth = 2.0; c.stroke();
    }
  }), true, [5, 5], aniso);

  const hbNorm = heightToNormal(makeCanvas(512, 512, (c, W, H) => {
    c.fillStyle = '#c8c8c8'; c.fillRect(0, 0, W, H);
    const cols = 8, rows = 16, cw = W / cols, rh = H / rows;
    for (let r = -2; r < rows + 2; r++) for (let col = 0; col < cols; col++) {
      const even = col % 2 === 0, x0 = col * cw, y0 = r * rh + (even ? 0 : rh * 0.5);
      const pathPlank = () => {
        c.beginPath();
        if (even) { c.moveTo(x0,y0); c.lineTo(x0+cw,y0+rh); c.lineTo(x0+cw,y0+rh*2); c.lineTo(x0,y0+rh); }
        else { c.moveTo(x0,y0+rh); c.lineTo(x0+cw,y0); c.lineTo(x0+cw,y0+rh); c.lineTo(x0,y0+rh*2); }
        c.closePath();
      };
      c.save(); pathPlank(); c.clip();
      const ang = even ? Math.atan2(rh, cw) : Math.atan2(-rh, cw);
      c.translate(x0 + cw * 0.5, y0 + rh); c.rotate(ang);
      for (let g = -22; g <= 22; g += 2.4) {
        c.fillStyle = (Math.abs(Math.round(g)) % 4 === 0) ? '#9a9a9a' : '#dcdcdc';
        c.fillRect(-cw, g, cw * 2, 1.1);
      }
      c.restore();
      pathPlank();
      c.strokeStyle = '#303030'; c.lineWidth = 2.6; c.stroke();
    }
  }), 1.45, [5, 5], aniso);

  // Dedicated PBR RoughnessMap for Parquet: satin hand-oiled oak planks (0.38..0.52) vs matte V-grooves & wood pores (0.82)!
  const hbRough = toTex(makeCanvas(512, 512, (c, W, H) => {
    c.fillStyle = '#767676'; c.fillRect(0, 0, W, H);
    const cols = 8, rows = 16, cw = W / cols, rh = H / rows;
    for (let r = -2; r < rows + 2; r++) for (let col = 0; col < cols; col++) {
      const even = col % 2 === 0, x0 = col * cw, y0 = r * rh + (even ? 0 : rh * 0.5);
      const rv = 104 + ((r * 29 + col * 17) % 34); // 0.41..0.54 per-plank sheen variation!
      const pathPlank = () => {
        c.beginPath();
        if (even) { c.moveTo(x0,y0); c.lineTo(x0+cw,y0+rh); c.lineTo(x0+cw,y0+rh*2); c.lineTo(x0,y0+rh); }
        else { c.moveTo(x0,y0+rh); c.lineTo(x0+cw,y0); c.lineTo(x0+cw,y0+rh); c.lineTo(x0,y0+rh*2); }
        c.closePath();
      };
      c.save(); pathPlank();
      c.fillStyle = `rgb(${rv},${rv},${rv})`; c.fill(); c.clip();
      const ang = even ? Math.atan2(rh, cw) : Math.atan2(-rh, cw);
      c.translate(x0 + cw * 0.5, y0 + rh); c.rotate(ang);
      for (let g = -22; g <= 22; g += 3) {
        c.fillStyle = 'rgba(205,205,205,0.28)';
        c.fillRect(-cw, g, cw * 2, 1.0);
      }
      c.restore();
      pathPlank();
      c.strokeStyle = '#d4d4d4'; c.lineWidth = 2.6; c.stroke();
    }
  }), false, [5, 5], aniso);

  // Style A: Soft Warm Light-Walnut Satin (harmonizes cleanly with pale white-oak & limestone walls!)
  const walnutAlbedo = toTex(makeCanvas(512, 512, (c, W, H) => {
    c.fillStyle = '#8b6242'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y++) {
      const b = Math.sin(y * 0.05) * 10 + Math.sin(y * 0.17) * 5;
      c.fillStyle = `rgb(${(139+b)|0},${(98+b*0.72)|0},${(66+b*0.52)|0})`; c.fillRect(0, y, W, 1);
    }
    for (let i = 0; i < 800; i++) {
      c.fillStyle = i % 3 ? 'rgba(64,40,22,0.11)' : 'rgba(228,196,158,0.08)';
      c.fillRect(Math.random()*W, Math.random()*H, 40+Math.random()*120, 1.2);
    }
  }), true, [1.6, 1.6], aniso);

  const walnutNorm = heightToNormal(makeCanvas(256, 256, (c, W, H) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y++) {
      const v = 128 + Math.sin(y * 0.22) * 18;
      c.fillStyle = `rgb(${v|0},${v|0},${v|0})`; c.fillRect(0, y, W, 1);
    }
  }), 1.0, [1.6, 1.6], aniso);

  // Airy Venetian Limewash Plaster Normal (paired with bright #f0e7d7 cream — never dingy!)
  const plasterNorm = heightToNormal(makeCanvas(256, 256, (c, W, H) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 600; i++) {
      const v = 116 + Math.random() * 24;
      c.fillStyle = `rgba(${v|0},${v|0},${v|0},0.22)`;
      c.beginPath(); c.arc(Math.random()*W, Math.random()*H, 8+Math.random()*26, 0, Math.PI*2); c.fill();
    }
  }), 0.72, [2, 2], aniso);

  const marbleAlbedo = toTex(makeCanvas(512, 512, (c, W, H) => {
    c.fillStyle = '#f6f2ea'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 24; i++) {
      c.strokeStyle = i % 3 ? 'rgba(150,142,132,0.22)' : 'rgba(196,178,146,0.18)';
      c.lineWidth = 0.9 + Math.random() * 2.5;
      c.beginPath(); let x = Math.random()*W, y = 0; c.moveTo(x, y);
      while (y < H) { x += (Math.random()-0.45)*44; y += 22+Math.random()*26; c.lineTo(x,y); }
      c.stroke();
    }
  }), true, [1.2, 1.2], aniso);

  const aoTex = toTex(makeCanvas(256, 256, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    const g = c.createRadialGradient(W/2, H/2, W*0.18, W/2, H/2, W*0.5);
    g.addColorStop(0, 'rgba(22,14,8,0.52)'); g.addColorStop(0.65, 'rgba(22,14,8,0.22)'); g.addColorStop(1, 'rgba(22,14,8,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }), true, [1, 1], aniso);

  const glowTex = toTex(makeCanvas(128, 128, (c, W, H) => {
    const g = c.createRadialGradient(W/2, H/2, 4, W/2, H/2, W/2);
    g.addColorStop(0, 'rgba(255,240,200,0.92)'); g.addColorStop(0.36, 'rgba(255,218,152,0.36)'); g.addColorStop(1, 'rgba(255,205,130,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }), true, [1, 1], aniso);

  // High-frequency Pebbled Calfskin Leather Normal (luxury bags & sculpted shoes!)
  const leatherNorm = heightToNormal(makeCanvas(256, 256, (c, W, H) => {
    c.fillStyle = '#787878'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 6) for (let x = 0; x < W; x += 6) {
      const ox = ((y * 17 + x * 7) % 5) - 2, oy = ((x * 13 + y * 11) % 5) - 2;
      const g = c.createRadialGradient(x + ox, y + oy, 0.5, x + ox, y + oy, 3.6);
      g.addColorStop(0, '#dcdcdc'); g.addColorStop(0.72, '#9c9c9c'); g.addColorStop(1, '#505050');
      c.fillStyle = g; c.beginPath(); c.arc(x + ox, y + oy, 3.6, 0, Math.PI * 2); c.fill();
    }
  }), 1.55, [4, 4], aniso);

  // Crisp Ribbed Knitwear Normal (folded sweaters & boutique knits — zero smooth soap look!)
  const knitNorm = heightToNormal(makeCanvas(256, 256, (c, W, H) => {
    c.fillStyle = '#5c5c5c'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#e0e0e0'; c.lineWidth = 3.2; c.lineCap = 'round';
    for (let y = 0; y < H + 12; y += 10) for (let x = 0; x < W; x += 14) {
      c.beginPath(); c.moveTo(x + 1.5, y); c.lineTo(x + 7, y + 7.5); c.lineTo(x + 12.5, y); c.stroke();
    }
  }), 2.05, [4.5, 4.5], aniso);

  // High-contrast 45° Japanese Selvedge Denim Twill Normal
  const denimNorm = heightToNormal(makeCanvas(256, 256, (c, W, H) => {
    c.fillStyle = '#5e5e5e'; c.fillRect(0, 0, W, H);
    for (let i = -H; i < W + H; i += 6) {
      c.strokeStyle = '#e2e2e2'; c.lineWidth = 2.6;
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke();
      c.strokeStyle = '#383838'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(i + 3, 0); c.lineTo(i + 3 + H, H); c.stroke();
    }
    for (let y = 0; y < H; y += 5) {
      c.fillStyle = y % 10 ? 'rgba(255,255,255,0.14)' : 'rgba(20,20,20,0.14)';
      c.fillRect(0, y, W, 1.5);
    }
  }), 1.95, [6, 6], aniso);

  // Sculpted Chanel-Style Tweed Bouclé Basketweave Normal
  const tweedNorm = heightToNormal(makeCanvas(256, 256, (c, W, H) => {
    c.fillStyle = '#505050'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 12) for (let x = 0; x < W; x += 12) {
      const alt = ((x / 12 + y / 12) | 0) % 2;
      c.fillStyle = alt ? '#e4e4e4' : '#b8b8b8';
      c.fillRect(x + 1, y + 1, alt ? 10 : 4, alt ? 4 : 10);
      c.fillStyle = alt ? '#9a9a9a' : '#dcdcdc';
      c.fillRect(x + (alt ? 1 : 6), y + (alt ? 6 : 1), alt ? 10 : 4, alt ? 4 : 10);
    }
  }), 2.15, [5, 5], aniso);

  // Crisp Technical Down-Puffer Ripstop Nylon Micro-Grid Normal
  const ripstopNorm = heightToNormal(makeCanvas(128, 128, (c, W, H) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#b4b4b4'; c.lineWidth = 1.2;
    for (let i = 0; i < W; i += 8) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i, H); c.moveTo(0, i); c.lineTo(W, i); c.stroke();
    }
  }), 0.95, [8, 8], aniso);

  // Airy Fine-Mesh Organza / Tulle Normal
  const tulleNorm = heightToNormal(makeCanvas(128, 128, (c, W, H) => {
    c.fillStyle = '#606060'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#d6d6d6'; c.lineWidth = 1.1;
    for (let i = -H; i < W + H; i += 6) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.moveTo(i, H); c.lineTo(i + H, 0); c.stroke();
    }
  }), 1.15, [9, 9], aniso);

  // Ultra-Fine Liquid Silk Satin Micro-Warp Normal
  const satinNorm = heightToNormal(makeCanvas(128, 128, (c, W, H) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 2) {
      c.fillStyle = x % 4 ? '#929292' : '#6e6e6e';
      c.fillRect(x, 0, 1, H);
    }
  }), 0.62, [8, 8], aniso);

  // Fine Diagonal Wool Twill Normal (tailored trousers & pleated dresses!)
  const twillNorm = heightToNormal(makeCanvas(128, 128, (c, W, H) => {
    c.fillStyle = '#727272'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#cccccc'; c.lineWidth = 2.0;
    for (let i = -H; i < W + H; i += 6) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke();
    }
  }), 1.45, [5, 5], aniso);

  // Interlaced Hand-Woven Rattan Wicker Basket Albedo + Normal!
  const wickerAlbedo = toTex(makeCanvas(256, 256, (c, W, H) => {
    c.fillStyle = '#a77e4e'; c.fillRect(0, 0, W, H);
    for (let row = 0; row < 16; row++) for (let col = 0; col < 8; col++) {
      const y = row * 16, x = col * 32 + (row % 2 ? 16 : 0);
      const sh = ((row * 29 + col * 17) % 19) - 9;
      const g = c.createLinearGradient(x, y, x + 30, y);
      g.addColorStop(0, `rgb(${(152+sh)|0},${(112+sh)|0},${(68+sh)|0})`);
      g.addColorStop(0.5, `rgb(${(222+sh)|0},${(184+sh)|0},${(132+sh)|0})`);
      g.addColorStop(1, `rgb(${(148+sh)|0},${(108+sh)|0},${(64+sh)|0})`);
      c.fillStyle = g; c.fillRect(x + 1, y + 1.5, 29, 13);
      c.strokeStyle = 'rgba(72,44,18,0.48)'; c.lineWidth = 1.4; c.strokeRect(x + 1, y + 1.5, 29, 13);
    }
  }), true, [2.2, 2.2], aniso);

  const wickerNorm = heightToNormal(makeCanvas(256, 256, (c, W, H) => {
    c.fillStyle = '#3c3c3c'; c.fillRect(0, 0, W, H);
    for (let row = 0; row < 16; row++) for (let col = 0; col < 8; col++) {
      const y = row * 16, x = col * 32 + (row % 2 ? 16 : 0);
      const g = c.createLinearGradient(x, y, x + 30, y);
      g.addColorStop(0, '#555555'); g.addColorStop(0.5, '#f0f0f0'); g.addColorStop(1, '#555555');
      c.fillStyle = g; c.fillRect(x + 1.5, y + 2, 28, 12);
    }
  }), 2.4, [2.2, 2.2], aniso);

  // Subtle Corrugated Kraft Paper Fiber Albedo + Normal (shipping cartons!)
  const kraftAlbedo = toTex(makeCanvas(256, 256, (c, W, H) => {
    c.fillStyle = '#cca575'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 3) {
      c.fillStyle = y % 6 ? 'rgba(92,62,32,0.08)' : 'rgba(255,238,210,0.08)';
      c.fillRect(0, y, W, 1.5);
    }
    for (let i = 0; i < 900; i++) {
      c.fillStyle = i % 2 ? 'rgba(84,54,28,0.12)' : 'rgba(248,228,196,0.10)';
      c.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 8, 1.2);
    }
  }), true, [2, 2], aniso);

  // Style A: Serene Honed Limestone & Carrara Slabs with Whisper-Thin Champagne-Brass Hairline Grout!
  const marbleTileAlbedo = toTex(makeCanvas(512, 512, (c, W, H) => {
    c.fillStyle = '#f2ece2'; c.fillRect(0, 0, W, H);
    const tones = ['#f4efe6', '#efe9de', '#f1ebe0', '#f3ede4'];
    for (let r = 0; r < 2; r++) for (let col = 0; col < 2; col++) {
      c.fillStyle = tones[r * 2 + col];
      c.fillRect(col * 256, r * 256, 256, 256);
    }
    for (let i = 0; i < 28; i++) {
      c.strokeStyle = i % 3 ? 'rgba(164,154,142,0.16)' : 'rgba(198,180,150,0.14)';
      c.lineWidth = 0.8 + (i % 4) * 0.6;
      c.beginPath();
      let x = (i * 53) % W, y = 0;
      c.moveTo(x, y);
      for (let s = 0; s < 12; s++) {
        x += (((i * 19 + s * 31) % 41) - 18) * 1.4;
        y += H / 12;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    c.strokeStyle = 'rgba(198,168,116,0.58)'; c.lineWidth = 2.0;
    c.strokeRect(1, 1, W - 2, H - 2);
    c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
  }), true, [4, 4], aniso);

  const marbleTileNorm = heightToNormal(makeCanvas(256, 256, (c, W, H) => {
    c.fillStyle = '#c8c8c8'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#404040'; c.lineWidth = 3.0;
    c.strokeRect(1.5, 1.5, W - 3, H - 3);
    c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
  }), 1.4, [4, 4], aniso);

  // Baked Venetian Limewash Wall-Wash Plaster Albedo (subtle organic mineral clouds + luminous warm beige!)
  const limewashAlbedo = toTex(makeCanvas(512, 512, (c, W, H) => {
    c.fillStyle = '#ebe3d5'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 180; i++) {
      const x = (i * 97) % W, y = (i * 61) % H, rad = 36 + (i % 7) * 20;
      const g = c.createRadialGradient(x, y, 4, x, y, rad);
      const dark = i % 2 === 0;
      g.addColorStop(0, dark ? 'rgba(176,162,142,0.085)' : 'rgba(255,250,242,0.11)');
      g.addColorStop(1, 'rgba(235,227,213,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fill();
    }
    for (let j = 0; j < 2600; j++) {
      c.fillStyle = j % 2 ? 'rgba(155,142,124,0.032)' : 'rgba(255,252,246,0.04)';
      c.fillRect(Math.random() * W, Math.random() * H, 3 + Math.random() * 14, 1.4);
    }
  }), true, [1.5, 1.5], aniso);

  // Honed Travertine Stone Albedo (for cross-base boutique coffee table!)
  const travertineAlbedo = toTex(makeCanvas(512, 512, (c, W, H) => {
    c.fillStyle = '#e8dfd0'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 3) {
      const wave = Math.sin(y * 0.04) * 6 + Math.sin(y * 0.19) * 3;
      c.fillStyle = `rgb(${(230+wave)|0},${(220+wave*0.9)|0},${(204+wave*0.8)|0})`;
      c.fillRect(0, y, W, 3);
    }
    for (let i = 0; i < 420; i++) {
      c.fillStyle = i % 3 ? 'rgba(162,146,124,0.14)' : 'rgba(255,250,242,0.16)';
      c.fillRect(Math.random() * W, Math.random() * H, 14 + Math.random() * 68, 1.5 + Math.random() * 2.5);
    }
  }), true, [1.4, 1.4], aniso);

  return {
    floor: new T.MeshStandardMaterial({ map: hbAlbedo, normalMap: hbNorm, normalScale: new T.Vector2(0.82, 0.82), roughnessMap: hbRough, roughness: 1.0, metalness: 0.03, envMapIntensity: 0.76 }),
    plasterCream: new T.MeshStandardMaterial({ color: '#efeae1', normalMap: plasterNorm, normalScale: new T.Vector2(0.22, 0.22), roughness: 0.88, metalness: 0.0, envMapIntensity: 0.38 }),
    limewashPlaster: new T.MeshStandardMaterial({ map: limewashAlbedo, normalMap: plasterNorm, normalScale: new T.Vector2(0.22, 0.22), roughness: 0.88, metalness: 0.0, envMapIntensity: 0.38 }),
    gypsumTrim: new T.MeshStandardMaterial({ color: '#f5f1ea', roughness: 0.82, metalness: 0.0, envMapIntensity: 0.40 }),
    daylightWindow: new T.MeshStandardMaterial({ color: '#fcfaf5', emissive: '#faf4e8', emissiveIntensity: 0.95, roughness: 0.22, metalness: 0.0 }),
    travertine: new T.MeshStandardMaterial({ map: travertineAlbedo, normalMap: plasterNorm, normalScale: new T.Vector2(0.30, 0.30), roughness: 0.46, metalness: 0.02, envMapIntensity: 0.62 }),
    plasterEmerald: new T.MeshStandardMaterial({ color: '#1f423b', normalMap: plasterNorm, normalScale: new T.Vector2(0.28, 0.28), roughness: 0.84, envMapIntensity: 0.40 }),
    walnut: new T.MeshStandardMaterial({ map: walnutAlbedo, normalMap: walnutNorm, normalScale: new T.Vector2(0.42, 0.42), roughness: 0.44, metalness: 0.04, envMapIntensity: 0.72 }),
    marble: new T.MeshStandardMaterial({ map: marbleAlbedo, roughness: 0.28, metalness: 0.03, envMapIntensity: 0.80 }),
    brass: new T.MeshStandardMaterial({ color: '#caa766', roughness: 0.28, metalness: 0.88, envMapIntensity: 1.15 }),
    antiqueBrass: new T.MeshStandardMaterial({ color: '#a58650', roughness: 0.38, metalness: 0.80, envMapIntensity: 0.92 }),
    charcoal: new T.MeshStandardMaterial({ color: '#2c2b29', roughness: 0.52, metalness: 0.12, envMapIntensity: 0.56 }),
    sageSleeve: new T.MeshPhysicalMaterial({ color: '#64755e', normalMap: knitNorm, normalScale: new T.Vector2(0.75, 0.75), roughness: 0.86, sheen: 0.48, sheenColor: new T.Color('#bed0b6'), side: T.DoubleSide }),
    creamCloth: new T.MeshPhysicalMaterial({ color: '#f3ebdc', normalMap: knitNorm, normalScale: new T.Vector2(0.72, 0.72), roughness: 0.86, sheen: 0.42, sheenColor: new T.Color('#fffaf0'), side: T.DoubleSide }),
    blushCloth: new T.MeshPhysicalMaterial({ color: '#ddbcb0', normalMap: knitNorm, normalScale: new T.Vector2(0.72, 0.72), roughness: 0.86, sheen: 0.42, sheenColor: new T.Color('#fae2d7'), side: T.DoubleSide }),
    navyCloth: new T.MeshPhysicalMaterial({ color: '#294054', normalMap: twillNorm, normalScale: new T.Vector2(0.68, 0.68), roughness: 0.84, sheen: 0.34, sheenColor: new T.Color('#6a87a3'), side: T.DoubleSide }),
    kraft: new T.MeshStandardMaterial({ map: kraftAlbedo, roughness: 0.84, envMapIntensity: 0.42 }),
    wicker: new T.MeshStandardMaterial({ map: wickerAlbedo, normalMap: wickerNorm, normalScale: new T.Vector2(1.15, 1.15), roughness: 0.86, envMapIntensity: 0.45 }),
    oatmealLinen: new T.MeshPhysicalMaterial({ color: '#d8cebc', normalMap: twillNorm, normalScale: new T.Vector2(0.65, 0.65), roughness: 0.88, sheen: 0.44, sheenRoughness: 0.62, sheenColor: new T.Color('#f7f1e6'), side: T.DoubleSide, envMapIntensity: 0.44 }),
    creamBoucle: new T.MeshPhysicalMaterial({ color: '#f2ece1', normalMap: knitNorm, normalScale: new T.Vector2(0.68, 0.68), roughness: 0.86, sheen: 0.56, sheenRoughness: 0.55, sheenColor: new T.Color('#ffffff'), envMapIntensity: 0.48 }),
    ceramic: new T.MeshStandardMaterial({ color: '#ece5d8', roughness: 0.34, metalness: 0.02 }),
    milkGlass: new T.MeshStandardMaterial({ color: '#fff8ea', emissive: '#ffde9f', emissiveIntensity: 1.5, roughness: 0.26 }),
    hair: new T.MeshStandardMaterial({ color: '#472d20', roughness: 0.46, metalness: 0.06, side: T.DoubleSide }),
    skin: createPseudoSSSSkinMaterial(),
    nail: new T.MeshStandardMaterial({ color: '#f5d8ca', roughness: 0.22, metalness: 0.02 }),
    aoTex,
    glowTex,
    calMaps: { hbAlbedo, hbNorm, hbRough, walnutAlbedo, walnutNorm, leatherNorm, knitNorm, twillNorm, denimNorm, tweedNorm, ripstopNorm, tulleNorm, satinNorm, wickerAlbedo, wickerNorm, marbleTileAlbedo, marbleTileNorm }
  };
}
