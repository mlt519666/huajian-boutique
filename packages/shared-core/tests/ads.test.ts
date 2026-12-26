import { describe, expect, it } from 'vitest';
import {
  AdPlacementController,
  MockAdAdapter,
  applyEnvelope,
  createEmptyAdQuota,
  createInitialState,
  type AdAnalyticsEvent,
  type AdQuotaSnapshot,
  type AdShowRequest,
} from '../src/index.js';

function makeReq(overrides: Partial<AdShowRequest> & { onPause?: () => void; onResume?: () => void } = {}): AdShowRequest {
  return {
    placementId: overrides.placementId ?? 'rush_paris_restock',
    claimId: overrides.claimId ?? 'claim_1',
    shopId: 'store_main',
    actorId: 'owner',
    shopDay: 1,
    sessionId: 'sess_1',
    hooks: {
      onPauseForAd: overrides.onPause ?? (() => {}),
      onResumeFromAd: overrides.onResume ?? (() => {}),
    },
  };
}

describe('AdAdapter & Quiet-Luxury AdPlacementController', () => {
  it('enforces novice quiet window (< 180s), double-click mutex, cooldowns, and daily caps', async () => {
    let clock = 1_000_000;
    let quota: AdQuotaSnapshot = createEmptyAdQuota('2026-12-27');
    const events: AdAnalyticsEvent[] = [];
    const mock = new MockAdAdapter({ durationMs: 25, scenario: 'viewed' });
    const ctrl = new AdPlacementController(mock, { emit: (e) => events.push(e) }, () => quota, (q) => (quota = q), () => clock);

    // Novice quiet window blocks ads before 180s
    expect(ctrl.canOffer('rush_paris_restock', 60).allowed).toBe(false);
    expect(ctrl.canOffer('rush_paris_restock', 180).allowed).toBe(true);

    // Double-click single-flight lock returns E_AD_LOCKED
    const [first, second] = await Promise.all([
      ctrl.requestRewarded(makeReq({ claimId: 'c1' }), 300),
      ctrl.requestRewarded(makeReq({ claimId: 'c2' }), 300),
    ]);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.code).toBe('E_AD_LOCKED');
    expect(quota.usedTotal).toBe(1);
    expect(events.some((e) => e.event === 'ad_reward_granted')).toBe(true);

    // Global 90s inter-ad cooldown blocks even a different placement
    clock += 30_000;
    expect(ctrl.canOffer('invite_vip_guest', 330).reason).toBe('E_AD_COOLDOWN');

    // Placement cooldown (180s for rush_paris_restock) enforced after global 90s passes
    clock += 70_000; // +100s total
    expect(ctrl.canOffer('invite_vip_guest', 400).allowed).toBe(true);
    expect(ctrl.canOffer('rush_paris_restock', 400).reason).toBe('E_AD_COOLDOWN');

    // Exhaust rush_paris_restock daily cap (3)
    clock += 100_000;
    expect((await ctrl.requestRewarded(makeReq({ claimId: 'c3' }), 500)).ok).toBe(true);
    clock += 200_000;
    expect((await ctrl.requestRewarded(makeReq({ claimId: 'c4' }), 700)).ok).toBe(true);
    clock += 200_000;
    expect(ctrl.canOffer('rush_paris_restock', 900).reason).toBe('E_AD_DAILY_CAP');
  });

  it('handles no_fill and dismissed gracefully with idempotent resume and zero reward', async () => {
    let clock = 2_000_000;
    let quota: AdQuotaSnapshot = createEmptyAdQuota('2026-12-27');
    let resumes = 0;
    const events: AdAnalyticsEvent[] = [];
    const mock = new MockAdAdapter({ durationMs: 10, scenario: 'no_fill' });
    const ctrl = new AdPlacementController(mock, { emit: (e) => events.push(e) }, () => quota, (q) => (quota = q), () => clock);

    const nf = await ctrl.requestRewarded(makeReq({ claimId: 'nf_1', onResume: () => { resumes++; } }), 300);
    expect(nf.ok).toBe(false);
    expect(nf.status).toBe('no_fill');
    expect(quota.usedTotal).toBe(0);
    expect(resumes).toBe(1);
    expect(events.some((e) => e.event === 'ad_no_fill')).toBe(true);

    clock += 5_000;
    mock.setScenario('dismissed');
    const dis = await ctrl.requestRewarded(makeReq({ claimId: 'dis_1', onResume: () => { resumes++; } }), 310);
    expect(dis.ok).toBe(false);
    expect(dis.status).toBe('dismissed');
    expect(quota.usedTotal).toBe(0);
    expect(resumes).toBe(2);
  });

  it('grants day-close ad doubling idempotently via shared-core decide()', () => {
    let state = createInitialState();
    state = applyEnvelope(state, {
      commandId: 'lk', opId: 'lk', shopId: 'store_main', actorId: 'o', clientTimeMs: 1,
      hlc: { physicalMs: 1, counter: 1, nodeId: 'n' },
      payload: { type: 'create_price_lock', ticketId: 't1', skuId: 'sku_dress_champagne', size: 'M', customerId: 'c1' },
    }).nextState;
    state = applyEnvelope(state, {
      commandId: 'sl', opId: 'sl', shopId: 'store_main', actorId: 'o', clientTimeMs: 2,
      hlc: { physicalMs: 2, counter: 1, nodeId: 'n' },
      payload: { type: 'complete_sale', ticketId: 't1' },
    }).nextState;
    state = applyEnvelope(state, {
      commandId: 'cd', opId: 'cd', shopId: 'store_main', actorId: 'o', clientTimeMs: 3,
      hlc: { physicalMs: 3, counter: 1, nodeId: 'n' },
      payload: { type: 'close_day' },
    }).nextState;

    const cashBefore = state.cash;
    const adEnv = {
      commandId: 'ad_double_claim_1', opId: 'ad_double_claim_1', shopId: 'store_main', actorId: 'o', clientTimeMs: 4,
      hlc: { physicalMs: 4, counter: 1, nodeId: 'n' },
      payload: { type: 'claim_ad_reward' as const, placementId: 'double_day_settlement' as const },
    };
    const r1 = applyEnvelope(state, adEnv);
    expect(r1.result.ok).toBe(true);
    const cashAfter = r1.nextState.cash;
    expect(cashAfter).toBeGreaterThan(cashBefore);

    // Replaying exact same claimId must NOT double-pay!
    const r2 = applyEnvelope(r1.nextState, adEnv);
    expect(r2.result.ok).toBe(true);
    if (r2.result.ok) expect(r2.result.syncStatus).toBe('duplicate_ack');
    expect(r2.nextState.cash).toBe(cashAfter);
  });
});
