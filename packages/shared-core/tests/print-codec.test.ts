import { describe, expect, it } from 'vitest';
import {
  MAX_VECTOR_BYTES,
  MAX_VECTOR_POINTS,
  decodeVectorPrint,
  encodeVectorPrint,
  type VectorStroke,
} from '../src/index.js';

describe('printCodec (< 2 KB 600-point quantized delta ZigZag codec)', () => {
  it('encodes 600 multi-stroke vector points strictly under 2 KB and round-trips within 1/4095 precision', () => {
    const strokes: VectorStroke[] = [];
    for (let s = 0; s < 6; s++) {
      const points = Array.from({ length: 100 }, (_, i) => {
        const t = i / 99;
        return {
          x: Math.max(0, Math.min(1, 0.1 + s * 0.13 + 0.08 * Math.sin(t * Math.PI * 2))),
          y: Math.max(0, Math.min(1, 0.15 + 0.7 * t + 0.03 * Math.cos(t * Math.PI * 4))),
        };
      });
      strokes.push({ colorIndex: s % 4, width: (s % 5) + 1, points });
    }

    const enc = encodeVectorPrint({
      baseSkuId: 'sku_dress_champagne',
      paletteHex: ['#19493F', '#C5A46B', '#26251E', '#F7F7F4'],
      strokes,
    });
    expect(enc.ok).toBe(true);
    if (!enc.ok) return;

    expect(enc.value.totalPoints).toBe(MAX_VECTOR_POINTS);
    expect(enc.value.byteLength).toBeLessThanOrEqual(MAX_VECTOR_BYTES);
    expect(enc.value.base64Url.length).toBeLessThanOrEqual(MAX_VECTOR_BYTES);

    const dec = decodeVectorPrint(enc.value.base64Url);
    expect(dec.ok).toBe(true);
    if (!dec.ok) return;

    expect(dec.value.totalPoints).toBe(600);
    expect(dec.value.strokes).toHaveLength(6);
    expect(dec.value.paletteHex).toEqual(['#19493F', '#C5A46B', '#26251E', '#F7F7F4']);

    for (let s = 0; s < strokes.length; s++) {
      for (let i = 0; i < strokes[s]!.points.length; i++) {
        const orig = strokes[s]!.points[i]!;
        const back = dec.value.strokes[s]!.points[i]!;
        expect(Math.abs(orig.x - back.x)).toBeLessThanOrEqual(1 / 4095 + 1e-9);
        expect(Math.abs(orig.y - back.y)).toBeLessThanOrEqual(1 / 4095 + 1e-9);
      }
    }
  });

  it('rejects > 600 points with E_PAYLOAD_TOO_LARGE and corrupted payloads with E_SIGNATURE_INVALID', () => {
    const tooMany = Array.from({ length: 601 }, (_, i) => ({ x: i / 601, y: 0.5 }));
    const res1 = encodeVectorPrint({
      baseSkuId: 'sku_shirt_ivory',
      paletteHex: ['#19493F'],
      strokes: [{ colorIndex: 0, width: 2, points: tooMany }],
    });
    expect(res1.ok).toBe(false);
    if (!res1.ok) expect(res1.code).toBe('E_PAYLOAD_TOO_LARGE');

    const res2 = decodeVectorPrint('corrupt_payload_!!!');
    expect(res2.ok).toBe(false);
    if (!res2.ok) expect(res2.code).toBe('E_SIGNATURE_INVALID');
  });
});
