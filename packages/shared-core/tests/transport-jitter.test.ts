import { describe, expect, it } from 'vitest';
import {
  LoopbackJitterTransport,
  auditShopInventory,
  decodePoseFrame24B,
  encodePoseFrame24B,
  encodeVectorPrint,
  type Command,
  type VolatilePoseFrame,
} from '../src/index.js';

function makeEnv(cmd: Command, opId: string, ms: number) {
  return {
    commandId: opId,
    opId,
    shopId: 'store_main',
    actorId: 'player_a',
    clientTimeMs: ms,
    hlc: { physicalMs: ms, counter: 1, nodeId: 'peer_a' },
    payload: cmd,
  };
}

describe('LoopbackJitterTransport (150ms RTT / ±60ms jitter / 3% drop / 5s disconnect / 20% duplicate opId)', () => {
  it('reconciles L1 with zero double-charge, zero lost orders, and identical local/server snapshotHash', async () => {
    const net = new LoopbackJitterTransport(undefined, {
      seed: 20261227,
      rttMs: 150,
      jitterMs: 60,
      dropRate: 0.03,
      duplicateOpRate: 0.2,
      disconnectStartMs: 2000,
      disconnectDurationMs: 5000,
      fastVirtualClock: true,
    });

    // Connected phase
    await net.dispatch(makeEnv({ type: 'place_order', skuId: 'sku_shirt_ivory', size: 'M', qty: 2 }, 'op_1', 100));
    await net.dispatch(makeEnv({ type: 'create_price_lock', ticketId: 't_1', skuId: 'sku_shirt_ivory', size: 'M', customerId: 'vip_sophia' }, 'op_2', 200));

    // Enter 5s disconnect window
    net.advanceVirtualClock(2500);
    expect(net.getSyncHealth().state).toBe('offline_queued');
    await net.dispatch(makeEnv({ type: 'complete_sale', ticketId: 't_1' }, 'op_3', 2600));
    await net.dispatch(makeEnv({ type: 'place_order', skuId: 'sku_acc_scarf', size: 'S', qty: 1 }, 'op_4', 3000));
    await net.dispatch(makeEnv({ type: 'place_order', skuId: 'sku_shirt_emerald', size: 'L', qty: 1 }, 'op_5', 4000));
    expect(net.getStats().pendingOutbox).toBe(3);

    // Recover after 5s disconnect & drain outbox
    net.advanceVirtualClock(5000);
    expect(net.getSyncHealth().state).toBe('connected');
    const flushed = await net.flushOutbox();
    expect(flushed.remaining).toBe(0);

    // Re-send already processed ops directly to prove strict exactly-once behavior
    await net.dispatch(makeEnv({ type: 'complete_sale', ticketId: 't_1' }, 'op_3', 8000));
    await net.dispatch(makeEnv({ type: 'place_order', skuId: 'sku_acc_scarf', size: 'S', qty: 1 }, 'op_4', 8100));

    const stats = net.getStats();
    expect(stats.localHash).toBe(stats.serverHash);
    expect(auditShopInventory(net.getReadOnlyState().shops['store_main']!).ok).toBe(true);
    expect(auditShopInventory(net.getServerState().shops['store_main']!).ok).toBe(true);
  });

  it('encodes L2 pose frames in exactly 24 bytes and simulates 3% drop + reliable resync', async () => {
    const pose: VolatilePoseFrame = {
      peerId: 'vip_peer',
      roomSeq: 42,
      inputSeq: 10,
      serverTimeMs: 123456,
      floorId: '1F',
      posX: 1.25,
      posZ: -3.42,
      velX: 0.85,
      velZ: -0.2,
      yawRad: Math.PI / 3,
      moveSpeed: 1.35,
      animCode: 1,
      inertializeSeq: 7,
    };
    const buf = encodePoseFrame24B(pose);
    expect(buf.byteLength).toBe(24);
    const decoded = decodePoseFrame24B(buf, 'vip_peer', '1F', 123456);
    expect(decoded.posX).toBeCloseTo(1.25, 2);
    expect(decoded.posZ).toBeCloseTo(-3.42, 2);
    expect(decoded.moveSpeed).toBeCloseTo(1.35, 2);
    expect(decoded.animCode).toBe(1);

    const net = new LoopbackJitterTransport(undefined, { seed: 77, dropRate: 0.03 });
    let received = 0;
    net.onVolatilePose(() => { received++; });
    for (let i = 0; i < 400; i++) {
      net.sendVolatilePose({ ...pose, roomSeq: i, serverTimeMs: 1000 + i * 50 });
    }
    expect(net.getStats().droppedPoses).toBeGreaterThan(0);
    expect(received + net.getStats().droppedPoses).toBe(400);

    // L3 street feed accepts <2KB and rejects oversized packets
    const enc = encodeVectorPrint({
      baseSkuId: 'sku_dress_champagne',
      paletteHex: ['#19493F'],
      strokes: [{ colorIndex: 0, width: 2, points: [{ x: 0.2, y: 0.2 }, { x: 0.3, y: 0.4 }] }],
    });
    expect(enc.ok).toBe(true);
    if (enc.ok) {
      const okPub = await net.publishSignatureGarment({
        signatureId: enc.value.signatureId, authorId: 'a1', garmentBaseId: 'sku_dress_champagne',
        pointCount: enc.value.totalPoints, byteLength: enc.value.byteLength, vectorPayloadB64Url: enc.value.base64Url, createdAtMs: 1000,
      });
      expect(okPub.ok).toBe(true);
      const feed = await net.fetchStreetFeed();
      expect(feed.items).toHaveLength(1);
    }
    const badPub = await net.publishSignatureGarment({
      signatureId: 'oversize', authorId: 'a1', garmentBaseId: 'sku_dress_champagne',
      pointCount: 601, byteLength: 2500, vectorPayloadB64Url: 'AAA', createdAtMs: 1000,
    });
    expect(badPub.ok).toBe(false);
  });
});
