// packages/shared-core/src/printCodec.ts
// < 2 KB quantized 12-bit delta + ZigZag varint codec for up to 600 vector points.
import * as v from 'valibot';
import { stableHashHex } from './balance.js';
import type { DomainErrorCode, VectorSignatureGarment } from './types.js';

export const MAX_VECTOR_POINTS = 600;
export const MAX_VECTOR_BYTES = 2048;
export const MAX_STORED_JSON_BYTES = 1800;
const QUANT_MAX = 4095;
const MAGIC = 0x46; // 'F'
const VERSION = 1;

export interface StrokePoint {
  readonly x: number; // normalized [0, 1]
  readonly y: number; // normalized [0, 1]
}

export interface VectorStroke {
  readonly colorIndex: number; // 0..3
  readonly width: number;      // 1..15 quantized
  readonly points: readonly StrokePoint[];
}

export interface DecodedVectorPrint {
  readonly version: number;
  readonly garmentBaseHash: number;
  readonly paletteHex: readonly string[];
  readonly strokes: readonly VectorStroke[];
  readonly totalPoints: number;
}

export type CodecResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly code: DomainErrorCode; readonly message: string };

const StrokePointSchema = v.object({
  x: v.pipe(v.number(), v.minValue(0), v.maxValue(1)),
  y: v.pipe(v.number(), v.minValue(0), v.maxValue(1)),
});

const VectorStrokeSchema = v.object({
  colorIndex: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(3)),
  width: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(15)),
  points: v.pipe(v.array(StrokePointSchema), v.minLength(1)),
});

export const VectorPrintInputSchema = v.object({
  baseSkuId: v.pipe(v.string(), v.minLength(1), v.maxLength(40)),
  paletteHex: v.pipe(v.array(v.pipe(v.string(), v.regex(/^#[0-9a-fA-F]{6}$/))), v.minLength(1), v.maxLength(4)),
  strokes: v.pipe(v.array(VectorStrokeSchema), v.minLength(1), v.maxLength(24)),
});

function zigzagEncode(n: number): number {
  return ((n << 1) ^ (n >> 31)) >>> 0;
}

function zigzagDecode(n: number): number {
  return (n >>> 1) ^ -(n & 1);
}

function pushVarint(out: number[], value: number): void {
  let u = value >>> 0;
  while (u >= 0x80) {
    out.push((u & 0x7f) | 0x80);
    u >>>= 7;
  }
  out.push(u);
}

function readVarint(bytes: Uint8Array, offset: number): { value: number; next: number } | null {
  let result = 0;
  let shift = 0;
  let pos = offset;
  while (pos < bytes.length && shift <= 28) {
    const b = bytes[pos++] ?? 0;
    result |= (b & 0x7f) << shift;
    if ((b & 0x80) === 0) return { value: result >>> 0, next: pos };
    shift += 7;
  }
  return null;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  const b64 =
    typeof Buffer !== 'undefined'
      ? Buffer.from(bytes).toString('base64')
      : btoa(String.fromCharCode(...bytes));
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64Url: string): Uint8Array {
  const padded = b64Url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64Url.length + 3) % 4);
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(padded, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function hexToRgb(hex: string): [number, number, number] {
  const raw = hex.slice(1);
  return [
    parseInt(raw.slice(0, 2), 16),
    parseInt(raw.slice(2, 4), 16),
    parseInt(raw.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    r.toString(16).padStart(2, '0') +
    g.toString(16).padStart(2, '0') +
    b.toString(16).padStart(2, '0')
  ).toUpperCase();
}

export function encodeVectorPrint(input: {
  baseSkuId: string;
  paletteHex: readonly string[];
  strokes: readonly VectorStroke[];
}): CodecResult<{
  bytes: Uint8Array;
  base64Url: string;
  totalPoints: number;
  byteLength: number;
  signatureId: string;
}> {
  const parsed = v.safeParse(VectorPrintInputSchema, input);
  if (!parsed.success) {
    return { ok: false, code: 'E_SIGNATURE_INVALID', message: 'Invalid vector print structure' };
  }

  let totalPoints = 0;
  for (const s of parsed.output.strokes) totalPoints += s.points.length;
  if (totalPoints > MAX_VECTOR_POINTS) {
    return {
      ok: false,
      code: 'E_PAYLOAD_TOO_LARGE',
      message: `Point count ${totalPoints} exceeds limit ${MAX_VECTOR_POINTS}`,
    };
  }

  const out: number[] = [];
  const baseHash = parseInt(stableHashHex(parsed.output.baseSkuId).slice(0, 4), 16) & 0xffff;
  // Compact Header: magic(1) + version(1) + baseHash(2) + paletteCount(1) + strokeCount(1) + pointCount(2)
  out.push(MAGIC, VERSION, (baseHash >> 8) & 0xff, baseHash & 0xff);
  out.push(parsed.output.paletteHex.length, parsed.output.strokes.length);
  out.push((totalPoints >> 8) & 0xff, totalPoints & 0xff);

  for (const hex of parsed.output.paletteHex) {
    const [r, g, b] = hexToRgb(hex);
    out.push(r, g, b);
  }

  for (const stroke of parsed.output.strokes) {
    const first = stroke.points[0]!;
    const meta = ((stroke.colorIndex & 0x03) << 4) | (stroke.width & 0x0f);
    out.push(meta);
    pushVarint(out, stroke.points.length);

    // First point: packed 12-bit X + 12-bit Y into 3 bytes
    let prevX = Math.max(0, Math.min(QUANT_MAX, Math.round(first.x * QUANT_MAX)));
    let prevY = Math.max(0, Math.min(QUANT_MAX, Math.round(first.y * QUANT_MAX)));
    out.push((prevX >> 4) & 0xff, ((prevX & 0x0f) << 4) | ((prevY >> 8) & 0x0f), prevY & 0xff);

    // Subsequent points: delta ZigZag varint
    for (let i = 1; i < stroke.points.length; i++) {
      const pt = stroke.points[i]!;
      const qx = Math.max(0, Math.min(QUANT_MAX, Math.round(pt.x * QUANT_MAX)));
      const qy = Math.max(0, Math.min(QUANT_MAX, Math.round(pt.y * QUANT_MAX)));
      pushVarint(out, zigzagEncode(qx - prevX));
      pushVarint(out, zigzagEncode(qy - prevY));
      prevX = qx;
      prevY = qy;
    }
  }

  const bytes = new Uint8Array(out);
  const base64Url = bytesToBase64Url(bytes);
  if (bytes.byteLength > MAX_VECTOR_BYTES || base64Url.length > MAX_VECTOR_BYTES) {
    return {
      ok: false,
      code: 'E_PAYLOAD_TOO_LARGE',
      message: `Encoded vector payload (${bytes.byteLength} B / b64 ${base64Url.length}) exceeds ${MAX_VECTOR_BYTES} B`,
    };
  }

  const signatureId = stableHashHex(base64Url);
  return { ok: true, value: { bytes, base64Url, totalPoints, byteLength: bytes.byteLength, signatureId } };
}

export function decodeVectorPrint(base64Url: string): CodecResult<DecodedVectorPrint> {
  if (!base64Url || base64Url.length > MAX_VECTOR_BYTES) {
    return { ok: false, code: 'E_PAYLOAD_TOO_LARGE', message: 'Payload empty or exceeds 2048 B limit' };
  }
  let bytes: Uint8Array;
  try {
    bytes = base64UrlToBytes(base64Url);
  } catch {
    return { ok: false, code: 'E_SIGNATURE_INVALID', message: 'Invalid base64url payload' };
  }
  if (bytes.length < 8 || bytes[0] !== MAGIC || bytes[1] !== VERSION) {
    return { ok: false, code: 'E_SIGNATURE_INVALID', message: 'Invalid header magic or version' };
  }

  const garmentBaseHash = ((bytes[2] ?? 0) << 8) | (bytes[3] ?? 0);
  const paletteCount = bytes[4] ?? 0;
  const strokeCount = bytes[5] ?? 0;
  const expectedPoints = ((bytes[6] ?? 0) << 8) | (bytes[7] ?? 0);
  if (paletteCount < 1 || paletteCount > 4 || strokeCount < 1 || expectedPoints > MAX_VECTOR_POINTS) {
    return { ok: false, code: 'E_SIGNATURE_INVALID', message: 'Header counts out of bounds' };
  }

  let pos = 8;
  const paletteHex: string[] = [];
  for (let i = 0; i < paletteCount; i++) {
    if (pos + 3 > bytes.length) return { ok: false, code: 'E_SIGNATURE_INVALID', message: 'Truncated palette' };
    paletteHex.push(rgbToHex(bytes[pos]!, bytes[pos + 1]!, bytes[pos + 2]!));
    pos += 3;
  }

  const strokes: VectorStroke[] = [];
  let totalPoints = 0;
  for (let s = 0; s < strokeCount; s++) {
    if (pos >= bytes.length) return { ok: false, code: 'E_SIGNATURE_INVALID', message: 'Truncated stroke meta' };
    const meta = bytes[pos++]!;
    const colorIndex = (meta >> 4) & 0x03;
    const width = meta & 0x0f;
    const countRes = readVarint(bytes, pos);
    if (!countRes || countRes.value < 1 || countRes.next + 3 > bytes.length) {
      return { ok: false, code: 'E_SIGNATURE_INVALID', message: 'Truncated stroke count or first point' };
    }
    pos = countRes.next;
    const ptCount = countRes.value;
    const b0 = bytes[pos]!;
    const b1 = bytes[pos + 1]!;
    const b2 = bytes[pos + 2]!;
    pos += 3;

    let px = (b0 << 4) | (b1 >> 4);
    let py = ((b1 & 0x0f) << 8) | b2;
    const points: StrokePoint[] = [{ x: px / QUANT_MAX, y: py / QUANT_MAX }];

    for (let i = 1; i < ptCount; i++) {
      const dxRes = readVarint(bytes, pos);
      if (!dxRes) return { ok: false, code: 'E_SIGNATURE_INVALID', message: 'Truncated dx varint' };
      const dyRes = readVarint(bytes, dxRes.next);
      if (!dyRes) return { ok: false, code: 'E_SIGNATURE_INVALID', message: 'Truncated dy varint' };
      pos = dyRes.next;
      px += zigzagDecode(dxRes.value);
      py += zigzagDecode(dyRes.value);
      if (px < 0 || px > QUANT_MAX || py < 0 || py > QUANT_MAX) {
        return { ok: false, code: 'E_SIGNATURE_INVALID', message: 'Decoded coordinate out of bounds' };
      }
      points.push({ x: px / QUANT_MAX, y: py / QUANT_MAX });
    }
    totalPoints += ptCount;
    strokes.push({ colorIndex, width, points });
  }

  if (totalPoints !== expectedPoints || totalPoints > MAX_VECTOR_POINTS) {
    return { ok: false, code: 'E_SIGNATURE_INVALID', message: 'Decoded point count mismatch' };
  }
  return { ok: true, value: { version: VERSION, garmentBaseHash, paletteHex, strokes, totalPoints } };
}

export function validateSignatureGarmentRecord(garment: VectorSignatureGarment): CodecResult<VectorSignatureGarment> {
  if (garment.strokePointCount > MAX_VECTOR_POINTS) {
    return { ok: false, code: 'E_PAYLOAD_TOO_LARGE', message: 'Signature exceeds 600 points' };
  }
  if (garment.byteSize > MAX_STORED_JSON_BYTES || garment.packedStrokesB64.length > MAX_VECTOR_BYTES) {
    return { ok: false, code: 'E_PAYLOAD_TOO_LARGE', message: 'Signature payload exceeds storage cap' };
  }
  const decoded = decodeVectorPrint(garment.packedStrokesB64);
  if (!decoded.ok) return decoded;
  if (decoded.value.totalPoints !== garment.strokePointCount) {
    return { ok: false, code: 'E_SIGNATURE_INVALID', message: 'Declared strokePointCount mismatch' };
  }
  return { ok: true, value: garment };
}
