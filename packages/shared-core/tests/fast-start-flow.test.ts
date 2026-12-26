import { describe, expect, it } from 'vitest';
import {
  BALANCE_1F,
  applyEnvelope,
  auditShopInventory,
  createInitialState,
  encodeVectorPrint,
  type Command,
  type CommandEnvelope,
} from '../src/index.js';

function dispatch(state: ReturnType<typeof createInitialState>, cmd: Command, opId: string) {
  const envelope: CommandEnvelope = {
    commandId: opId,
    opId,
    shopId: 'store_main',
    actorId: 'owner',
    clientTimeMs: Date.now(),
    hlc: { physicalMs: 1000, counter: 1, nodeId: 'local' },
    payload: cmd,
  };
  const out = applyEnvelope(state, envelope);
  expect(out.result.ok, out.result.ok ? '' : `${out.result.code}: ${out.result.message}`).toBe(true);
  return out.nextState;
}

describe('0-15m Fast-Start Day 1 Walkthrough & Bailout Soft Floor', () => {
  it('completes the full Day 1 luxury fast-start loop from ¥1,200 through Claire, fixture unlock, VIP Sophia/Kenji, and day close', () => {
    let state = createInitialState();
    expect(state.cash).toBe(1200);
    expect(state.fame).toBe(0);
    expect(state.shops['store_main']!.freeBlankCanvases).toBe(1);

    // ~1:30 First sale: vip_sophia buys ivory silk shirt
    state = dispatch(state, { type: 'create_price_lock', ticketId: 'tk_1', skuId: 'sku_shirt_ivory', size: 'M', customerId: 'vip_sophia' }, 'op_1');
    state = dispatch(state, { type: 'complete_sale', ticketId: 'tk_1' }, 'op_2');
    state = dispatch(state, { type: 'record_vip_visit', vipId: 'vip_sophia', affinityDelta: 10, giftedSkuId: 'sku_shirt_ivory' }, 'op_3');
    expect(state.cash).toBeGreaterThan(1400);
    expect(state.fame).toBe(2);

    // ~3:30-5:00 Free blank canvas -> 600-point signature champagne dress sale (vip_mei)
    const pts = Array.from({ length: 600 }, (_, i) => ({
      x: 0.1 + 0.0012 * i,
      y: 0.5 + 0.15 * Math.sin(i * 0.06),
    }));
    const encoded = encodeVectorPrint({
      baseSkuId: 'sku_dress_champagne',
      paletteHex: ['#19493F', '#C5A46B'],
      strokes: [{ colorIndex: 0, width: 3, points: pts }],
    });
    expect(encoded.ok).toBe(true);
    if (!encoded.ok) return;

    state = dispatch(
      state,
      {
        type: 'save_signature_garment',
        useFreeBlank: true,
        garment: {
          sigId: encoded.value.signatureId,
          baseSkuId: 'sku_dress_champagne',
          materialVariantId: 'silk_champagne',
          authorHandle: 'fleur_owner',
          paletteHex: ['#19493F', '#C5A46B'],
          packedStrokesB64: encoded.value.base64Url,
          strokePointCount: encoded.value.totalPoints,
          byteSize: encoded.value.byteLength,
          createdAtDay: 1,
          wornCount: 0,
        },
      },
      'op_4',
    );
    expect(state.shops['store_main']!.freeBlankCanvases).toBe(0);
    expect(state.fame).toBe(5);

    state = dispatch(
      state,
      {
        type: 'create_price_lock',
        ticketId: 'tk_sig',
        skuId: 'sku_dress_champagne',
        size: 'M',
        customerId: 'vip_mei',
        signatureId: encoded.value.signatureId,
      },
      'op_5',
    );
    state = dispatch(state, { type: 'complete_sale', ticketId: 'tk_sig' }, 'op_6');
    // 410 * 1.90 * 1.25 = 974 at B=100 (huge jump!)
    expect(state.cash).toBeGreaterThan(2300);
    expect(state.fame).toBeGreaterThanOrEqual(BALANCE_1F.staff.firstHireUnlockFame);

    // ~6:00 Restock & expedite/arrive
    state = dispatch(state, { type: 'place_order', skuId: 'sku_shirt_ivory', size: 'M', qty: 2 }, 'op_7');
    const orderId = state.shops['store_main']!.inTransit[0]!.orderId;
    state = dispatch(state, { type: 'expedite_order', orderId }, 'op_8');
    state = dispatch(state, { type: 'stock_shelf', skuId: 'sku_shirt_ivory', size: 'M', qty: 2 }, 'op_9');

    // ~8:00 Hire Claire (¥320, Day 1 wage waived!)
    state = dispatch(state, { type: 'hire_staff', staffId: 'staff_claire', name: 'Claire', fee: 320, role: 'all_round' }, 'op_10');
    expect(state.shops['store_main']!.staff[0]!.name).toBe('Claire');

    // ~10:00 Unlock right-front double rack (¥480)
    state = dispatch(state, { type: 'unlock_fixture', fixtureId: 'rack_double_right', cost: 480, occupiedDeltaM2: 1.2, rackId: 'rack_double_right', rackLengthM: 1.86 }, 'op_11');
    expect(state.shops['store_main']!.display.unlockedFixtureIds).toContain('rack_double_right');

    // ~13:00 VIP Kenji paired purchase + postcard commission
    state = dispatch(state, { type: 'create_price_lock', ticketId: 'tk_vip', skuId: 'sku_jewelry_pearl', size: 'M', customerId: 'vip_kenji', isPaired: true, isVip: true }, 'op_12');
    state = dispatch(state, { type: 'complete_sale', ticketId: 'tk_vip' }, 'op_13');
    state = dispatch(
      state,
      {
        type: 'claim_commission',
        card: { id: 'comm_kenji_001', vipId: 'vip_kenji', issuedDay: 1, letterKey: 'kenji_coat_01', requiredTags: ['quiet_lux'], status: 'unread', rewardFame: 3 },
      },
      'op_14',
    );

    // ~15:00 Close Day 1 (Claire's Day 1 wage waived, rent = ¥60)
    state = dispatch(state, { type: 'close_day' }, 'op_15');
    const receipt = state.shops['store_main']!.lastReceipt!;
    expect(receipt.day).toBe(1);
    expect(receipt.wagesCharged).toBe(0);
    expect(receipt.rentCharged).toBe(60);
    expect(receipt.netProfit).toBeGreaterThan(0);
    expect(state.shops['store_main']!.day).toBe(2);

    // Audit final inventory conservation
    const audit = auditShopInventory(state.shops['store_main']!);
    expect(audit.ok, audit.mismatches.join('; ')).toBe(true);
  });

  it('triggers bailout soft floor when cash < 65, sellable stock == 0, and no in-transit orders', () => {
    const base = createInitialState();
    const emptyShop = { ...base.shops['store_main']!, inventory: {}, inTransit: [] };
    const brokeState = { ...base, cash: 20, shops: { store_main: emptyShop } };

    const out = applyEnvelope(brokeState, {
      commandId: 'bail_1', opId: 'bail_1', shopId: 'store_main', actorId: 'owner',
      clientTimeMs: Date.now(), hlc: { physicalMs: 1, counter: 1, nodeId: 'n' },
      payload: { type: 'trigger_bailout' },
    });
    expect(out.result.ok).toBe(true);
    expect(out.nextState.shops['store_main']!.bailoutCount).toBe(1);
    expect(out.nextState.shops['store_main']!.inventory['sku_shirt_ivory']!.warehouse.M).toBe(2);
    expect(out.nextState.shops['store_main']!.freeBlankCanvases).toBe(2);
  });

  it('expires price lock after 150s with E_PRICE_EXPIRED and protects against dirty price', () => {
    let state = createInitialState();
    state = dispatch(state, { type: 'create_price_lock', ticketId: 'tk_exp', skuId: 'sku_shirt_ivory', size: 'M', customerId: 'c1' }, 'lk_1');
    // Advance time using clamped dt <= 4s steps up to 152s
    for (let t = 4; t <= 152; t += 4) {
      state = dispatch(state, { type: 'tick', nowSec: t }, `tk_${t}`);
    }
    const res = applyEnvelope(state, {
      commandId: 'sell_exp', opId: 'sell_exp', shopId: 'store_main', actorId: 'owner',
      clientTimeMs: Date.now(), hlc: { physicalMs: 200, counter: 1, nodeId: 'n' },
      payload: { type: 'complete_sale', ticketId: 'tk_exp' },
    });
    expect(res.result.ok).toBe(false);
    if (!res.result.ok) expect(res.result.code).toBe('E_PRICE_EXPIRED');
  });
});
