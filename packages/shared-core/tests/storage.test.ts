import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import {
  FleurDatabase,
  FleurPersistenceRepository,
  applyEnvelope,
  createInitialState,
  encodeVectorPrint,
  type CommandEnvelope,
} from '../src/index.js';

describe('Dexie v4 Persistence with fake-indexeddb', () => {
  it('survives simulated browser refresh with snapshots, events, signatureGarments, streetBookmarks, and outbox', async () => {
    const idbFactory = new IDBFactory();
    const dbName = `fleur_test_${Date.now()}`;

    const db1 = new FleurDatabase({ name: dbName, indexedDB: idbFactory, IDBKeyRange });
    const repo1 = new FleurPersistenceRepository(db1, { compactEveryEvents: 6 });

    let state = createInitialState();
    const saleEnv: CommandEnvelope = {
      commandId: 'op_store_1',
      opId: 'op_store_1',
      shopId: 'store_main',
      actorId: 'owner',
      clientTimeMs: 1000,
      hlc: { physicalMs: 1000, counter: 1, nodeId: 'n1' },
      payload: { type: 'create_price_lock', ticketId: 't_1', skuId: 'sku_shirt_ivory', size: 'M', customerId: 'vip_sophia' },
    };
    const r1 = applyEnvelope(state, saleEnv);
    expect(r1.result.ok).toBe(true);
    state = r1.nextState;
    await repo1.commitResult({
      state,
      opId: saleEnv.opId,
      events: r1.result.ok ? r1.result.events : [],
      tsMs: 1000,
      enqueueOutbox: saleEnv,
    });

    // Save a <2KB signature garment
    const enc = encodeVectorPrint({
      baseSkuId: 'sku_dress_champagne',
      paletteHex: ['#19493F'],
      strokes: [{ colorIndex: 0, width: 2, points: [{ x: 0.1, y: 0.1 }, { x: 0.2, y: 0.25 }, { x: 0.4, y: 0.3 }] }],
    });
    expect(enc.ok).toBe(true);
    if (!enc.ok) return;

    const sigEnv: CommandEnvelope = {
      commandId: 'op_sig_1',
      opId: 'op_sig_1',
      shopId: 'store_main',
      actorId: 'owner',
      clientTimeMs: 2000,
      hlc: { physicalMs: 2000, counter: 1, nodeId: 'n1' },
      payload: {
        type: 'save_signature_garment',
        useFreeBlank: true,
        garment: {
          sigId: enc.value.signatureId,
          baseSkuId: 'sku_dress_champagne',
          materialVariantId: 'silk',
          authorHandle: 'fleur',
          paletteHex: ['#19493F'],
          packedStrokesB64: enc.value.base64Url,
          strokePointCount: enc.value.totalPoints,
          byteSize: enc.value.byteLength,
          createdAtDay: 1,
          wornCount: 0,
        },
      },
    };
    const r2 = applyEnvelope(state, sigEnv);
    expect(r2.result.ok).toBe(true);
    state = r2.nextState;
    await repo1.commitResult({
      state,
      opId: sigEnv.opId,
      events: r2.result.ok ? r2.result.events : [],
      tsMs: 2000,
    });

    // Bookmark a street card & trigger compaction (> 6 events)
    const cardEnv: CommandEnvelope = {
      commandId: 'op_card_1',
      opId: 'op_card_1',
      shopId: 'store_main',
      actorId: 'owner',
      clientTimeMs: 3000,
      hlc: { physicalMs: 3000, counter: 1, nodeId: 'n1' },
      payload: {
        type: 'bookmark_street_card',
        card: {
          shareCodeId: 'code_paris_1',
          shopName: 'Left Bank Atelier',
          ownerHandle: 'sophia',
          showcaseSeasonId: 'left_bank_rain',
          featuredGarment: state.retention.signatureGarments[0]!,
          liked: true,
          savedAtMs: 3000,
        },
      },
    };
    const r3 = applyEnvelope(state, cardEnv);
    expect(r3.result.ok).toBe(true);
    state = r3.nextState;
    const commit3 = await repo1.commitResult({
      state,
      opId: cardEnv.opId,
      events: r3.result.ok ? r3.result.events : [],
      tsMs: 3000,
    });
    expect(commit3.compacted).toBe(true);

    // Close DB to simulate full page refresh
    db1.close();

    const db2 = new FleurDatabase({ name: dbName, indexedDB: idbFactory, IDBKeyRange });
    const repo2 = new FleurPersistenceRepository(db2);
    const loaded = await repo2.loadLatestState();
    expect(loaded).not.toBeNull();
    expect(loaded!.version).toBe(state.version);
    expect(await repo2.hasSeenOp('op_store_1')).toBe(true);
    expect(await repo2.hasSeenOp('op_never_seen')).toBe(false);
    expect(await repo2.listSignatureGarments()).toHaveLength(1);
    expect(await repo2.listStreetBookmarks()).toHaveLength(1);
    expect(await repo2.listPendingOutbox()).toHaveLength(1);

    await repo2.markOutboxAcked('op_store_1', false);
    expect(await repo2.listPendingOutbox()).toHaveLength(0);
    db2.close();
  });
});
