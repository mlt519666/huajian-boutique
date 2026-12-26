// apps/fleur-1f/src/gameplay/printStudioBridge.ts
// Wraps @fleur/shared-core printCodec (< 2 KB, 600 points) and renders strokes/flower stamps
// onto a 512x512 warm-linen fabric weave + ink THREE.CanvasTexture (+ optional bump/roughness map).
import * as THREE from 'three';
import {
  MAX_VECTOR_BYTES,
  MAX_VECTOR_POINTS,
  decodeVectorPrint,
  encodeVectorPrint,
  type DecodedVectorPrint,
  type StrokePoint,
  type VectorStroke,
} from '@fleur/shared-core';

export interface PrintDesignBundle {
  readonly baseSkuId: string;
  readonly encodedB64Url: string;
  readonly byteLength: number;
  readonly totalPoints: number;
  readonly signatureId: string;
  readonly decoded: DecodedVectorPrint;
}

export interface LinenTextureSet {
  readonly colorMap: THREE.CanvasTexture;
  readonly bumpMap: THREE.CanvasTexture;
  readonly dispose: () => void;
}

const TEX_SIZE = 512;

/** Builds a subtle left-bank floral stamp stroke centered at (cx, cy). */
export function createFloralStampStroke(cx: number, cy: number, radius = 0.08, colorIndex = 0, width = 3): VectorStroke {
  const petals = 5;
  const pts: StrokePoint[] = [];
  const total = 36;
  for (let i = 0; i <= total; i++) {
    const theta = (i / total) * Math.PI * 2;
    const r = radius * (0.48 + 0.52 * Math.abs(Math.cos((petals * theta) / 2)));
    pts.push({
      x: Math.max(0, Math.min(1, cx + Math.cos(theta) * r)),
      y: Math.max(0, Math.min(1, cy + Math.sin(theta) * r)),
    });
  }
  return { colorIndex, width, points: pts };
}

/** Validates & encodes canvas strokes strictly under 600 points and 2048 B with round-trip verification. */
export function encodeAndVerifyPrintDesign(params: {
  readonly baseSkuId: string;
  readonly paletteHex: readonly string[];
  readonly strokes: readonly VectorStroke[];
}): { ok: true; bundle: PrintDesignBundle } | { ok: false; message: string } {
  const enc = encodeVectorPrint(params);
  if (!enc.ok) return { ok: false, message: enc.message };
  if (enc.value.totalPoints > MAX_VECTOR_POINTS || enc.value.byteLength > MAX_VECTOR_BYTES) {
    return { ok: false, message: '印花超过 600 点或 2 KB 上限' };
  }
  const dec = decodeVectorPrint(enc.value.base64Url);
  if (!dec.ok) return { ok: false, message: dec.message };
  return {
    ok: true,
    bundle: {
      baseSkuId: params.baseSkuId,
      encodedB64Url: enc.value.base64Url,
      byteLength: enc.value.byteLength,
      totalPoints: enc.value.totalPoints,
      signatureId: enc.value.signatureId,
      decoded: dec.value,
    },
  };
}

/** Draws warm unbleached French linen weave grain directly on a 512x512 canvas. */
function paintWarmLinenBase(ctx: CanvasRenderingContext2D, bumpCtx?: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#F2EDE3';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  if (bumpCtx) {
    bumpCtx.fillStyle = '#808080';
    bumpCtx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  }

  for (let y = 0; y < TEX_SIZE; y += 2) {
    const shade = (y % 4 === 0 ? 12 : -8) + Math.sin(y * 0.13) * 4;
    ctx.fillStyle = shade > 0 ? 'rgba(255,252,246,0.28)' : 'rgba(182,170,152,0.16)';
    ctx.fillRect(0, y, TEX_SIZE, 1);
    if (bumpCtx) {
      const b = Math.round(128 + shade * 1.4);
      bumpCtx.fillStyle = `rgb(${b},${b},${b})`;
      bumpCtx.fillRect(0, y, TEX_SIZE, 1);
    }
  }
  for (let x = 0; x < TEX_SIZE; x += 2) {
    const shade = (x % 4 === 0 ? -7 : 9) + Math.cos(x * 0.17) * 3;
    ctx.fillStyle = shade > 0 ? 'rgba(255,250,240,0.20)' : 'rgba(168,156,138,0.14)';
    ctx.fillRect(x, 0, 1, TEX_SIZE);
    if (bumpCtx) {
      const b = Math.round(128 + shade);
      bumpCtx.fillStyle = `rgba(${b},${b},${b},0.45)`;
      bumpCtx.fillRect(x, 0, 1, TEX_SIZE);
    }
  }
}

/** Renders decoded vector strokes into a softly absorbed yarn-ink pattern over warm linen. */
export function renderPrintToCanvas(
  ctx: CanvasRenderingContext2D,
  print: DecodedVectorPrint,
  bumpCtx?: CanvasRenderingContext2D,
): void {
  paintWarmLinenBase(ctx, bumpCtx);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const stroke of print.strokes) {
    if (stroke.points.length === 0) continue;
    const hex = print.paletteHex[stroke.colorIndex] ?? '#19493F';
    const pxWidth = Math.max(2, stroke.width * 2.1);

    // Subtle fabric bleed halo (yarn absorption feel)
    ctx.strokeStyle = hex;
    ctx.globalAlpha = 0.18;
    ctx.lineWidth = pxWidth + 3.5;
    traceStroke(ctx, stroke.points);
    ctx.stroke();

    // Primary crisp matte ink pass
    ctx.globalAlpha = 0.86;
    ctx.lineWidth = pxWidth;
    traceStroke(ctx, stroke.points);
    ctx.stroke();

    if (bumpCtx) {
      bumpCtx.save();
      bumpCtx.strokeStyle = 'rgb(164,164,164)';
      bumpCtx.lineCap = 'round';
      bumpCtx.lineJoin = 'round';
      bumpCtx.lineWidth = pxWidth;
      bumpCtx.globalAlpha = 0.45;
      traceStroke(bumpCtx, stroke.points);
      bumpCtx.stroke();
      bumpCtx.restore();
    }
  }
  ctx.restore();
}

function traceStroke(ctx: CanvasRenderingContext2D, points: readonly StrokePoint[]): void {
  ctx.beginPath();
  const first = points[0]!;
  ctx.moveTo(first.x * TEX_SIZE, first.y * TEX_SIZE);
  for (let i = 1; i < points.length; i++) {
    const p = points[i]!;
    ctx.lineTo(p.x * TEX_SIZE, p.y * TEX_SIZE);
  }
  if (points.length === 1) ctx.lineTo(first.x * TEX_SIZE + 0.5, first.y * TEX_SIZE + 0.5);
}

/** Creates a 512x512 Three.js linen + ink texture pair ready to assign to garment MeshStandardMaterial. */
export function buildLinenCanvasTextureSet(print: DecodedVectorPrint): LinenTextureSet {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = TEX_SIZE;
  colorCanvas.height = TEX_SIZE;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = TEX_SIZE;
  bumpCanvas.height = TEX_SIZE;

  const ctx = colorCanvas.getContext('2d')!;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  renderPrintToCanvas(ctx, print, bumpCtx);

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.anisotropy = 4;
  colorMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.needsUpdate = true;

  return {
    colorMap,
    bumpMap,
    dispose: () => {
      colorMap.dispose();
      bumpMap.dispose();
    },
  };
}

/** Updates an existing CanvasTexture in-place during live brush drawing (zero GPU realloc). */
export function updateLinenTextureInPlace(
  texSet: LinenTextureSet,
  strokes: readonly VectorStroke[],
  paletteHex: readonly string[],
): void {
  const canvas = texSet.colorMap.image as HTMLCanvasElement;
  const bumpCanvas = texSet.bumpMap.image as HTMLCanvasElement;
  const ctx = canvas.getContext('2d');
  const bumpCtx = bumpCanvas.getContext('2d');
  if (!ctx || !bumpCtx) return;
  const preview: DecodedVectorPrint = {
    version: 1,
    garmentBaseHash: 0,
    paletteHex,
    strokes,
    totalPoints: strokes.reduce((acc, s) => acc + s.points.length, 0),
  };
  renderPrintToCanvas(ctx, preview, bumpCtx);
  texSet.colorMap.needsUpdate = true;
  texSet.bumpMap.needsUpdate = true;
}
