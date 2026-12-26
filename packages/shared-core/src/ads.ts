// packages/shared-core/src/ads.ts
// Quiet-luxury rewarded ad adapter contract, quota/cooldown controller,
// MockAdAdapter, and WeChat / Douyin / Web platform stubs (0 interstitials, 0 banners).
import type { AdPlacementId } from './types.js';

export type AdPlatform = 'mock' | 'wechat' | 'douyin' | 'web';
export type AdAdapterState = 'idle' | 'loading' | 'ready' | 'showing' | 'cooldown' | 'disabled';
export type AdNoFillReason =
  | 'no_ad_preloaded'
  | 'not_ready'
  | 'frequency_capped'
  | 'platform_no_fill'
  | 'timeout'
  | 'network_error'
  | 'policy_disabled'
  | 'unknown';

export type AdErrorCode =
  | 'E_AD_LOCKED'
  | 'E_AD_COOLDOWN'
  | 'E_AD_DAILY_CAP'
  | 'E_AD_NO_FILL'
  | 'E_AD_DISMISSED'
  | 'E_AD_INVALID_STATE'
  | 'E_AD_SDK_ERROR';

export interface AdPlacementRule {
  readonly id: AdPlacementId;
  readonly dailyCap: number;
  readonly cooldownSeconds: number;
  readonly rewardCapRule: string;
}

export const AD_GLOBAL_POLICY = {
  dailyTotalCap: 8,
  minInterAdIntervalSeconds: 90,
  clickDebounceMs: 2500,
  noviceQuietWindowSeconds: 180,
} as const;

export const AD_PLACEMENT_RULES: Readonly<Record<AdPlacementId, AdPlacementRule>> = {
  rush_paris_restock: {
    id: 'rush_paris_restock',
    dailyCap: 3,
    cooldownSeconds: 180,
    rewardCapRule: 'complete_one_in_transit_order_without_waiving_cost',
  },
  invite_vip_guest: {
    id: 'invite_vip_guest',
    dailyCap: 2,
    cooldownSeconds: 300,
    rewardCapRule: 'spawn_one_vip_subject_to_normal_stock_and_style_rules',
  },
  double_day_settlement: {
    id: 'double_day_settlement',
    dailyCap: 2,
    cooldownSeconds: 420,
    rewardCapRule: 'bonus_equals_min_gross_profit_and_soft_cap',
  },
  unlock_atelier_print: {
    id: 'unlock_atelier_print',
    dailyCap: 1,
    cooldownSeconds: 600,
    rewardCapRule: 'unlock_one_seasonal_print_for_24h',
  },
};

export interface AdS2SVerificationMeta {
  readonly claimId: string;
  readonly shopId: string;
  readonly actorId: string;
  readonly placementId: AdPlacementId;
  readonly customDataJson: string;
  readonly serverReceiptToken?: string;
}

export type AdAnalyticsEvent =
  | {
      readonly event: 'ad_offer_shown';
      readonly tsMs: number;
      readonly sessionId: string;
      readonly platform: AdPlatform;
      readonly placementId: AdPlacementId;
      readonly shopDay: number;
      readonly readyState: AdAdapterState;
      readonly dailyUsedForPlacement: number;
      readonly dailyUsedTotal: number;
    }
  | {
      readonly event: 'ad_clicked';
      readonly tsMs: number;
      readonly sessionId: string;
      readonly platform: AdPlatform;
      readonly placementId: AdPlacementId;
      readonly claimId: string;
      readonly shopDay: number;
    }
  | {
      readonly event: 'ad_reward_granted';
      readonly tsMs: number;
      readonly sessionId: string;
      readonly platform: AdPlatform;
      readonly placementId: AdPlacementId;
      readonly claimId: string;
      readonly shopDay: number;
      readonly watchDurationMs: number;
      readonly verificationMode: 'local-ended' | 's2s-verified';
      readonly rewardSummary: string;
    }
  | {
      readonly event: 'ad_no_fill';
      readonly tsMs: number;
      readonly sessionId: string;
      readonly platform: AdPlatform;
      readonly placementId: AdPlacementId;
      readonly claimId?: string;
      readonly shopDay: number;
      readonly reason: AdNoFillReason;
      readonly degradedAction: 'quiet_toast' | 'hide_offer';
    };

export interface AdLifecycleHooks {
  onPauseForAd(): void;
  onResumeFromAd(): void;
  onMockProgress?(progress01: number, remainingMs: number): void;
}

export interface AdShowRequest {
  readonly placementId: AdPlacementId;
  readonly claimId: string;
  readonly shopId: string;
  readonly actorId: string;
  readonly shopDay: number;
  readonly sessionId: string;
  readonly hooks: AdLifecycleHooks;
}

export type AdShowOutcome =
  | { readonly ok: true; readonly status: 'viewed'; readonly claimId: string; readonly watchDurationMs: number; readonly s2sMeta: AdS2SVerificationMeta }
  | { readonly ok: false; readonly status: 'dismissed'; readonly code: 'E_AD_DISMISSED'; readonly watchDurationMs: number }
  | { readonly ok: false; readonly status: 'no_fill'; readonly code: 'E_AD_NO_FILL'; readonly reason: AdNoFillReason; readonly rawErrCode?: number; readonly rawBreakStatus?: string }
  | { readonly ok: false; readonly status: 'error'; readonly code: AdErrorCode; readonly message: string; readonly rawErrCode?: number };

export interface AdQuotaSnapshot {
  readonly dayKey: string;
  readonly usedTotal: number;
  readonly usedByPlacement: Record<AdPlacementId, number>;
  readonly lastCompletedAtMs: number;
  readonly lastCompletedByPlacement: Partial<Record<AdPlacementId, number>>;
}

export function createEmptyAdQuota(dayKey: string): AdQuotaSnapshot {
  return {
    dayKey,
    usedTotal: 0,
    usedByPlacement: {
      rush_paris_restock: 0,
      invite_vip_guest: 0,
      double_day_settlement: 0,
      unlock_atelier_print: 0,
    },
    lastCompletedAtMs: 0,
    lastCompletedByPlacement: {},
  };
}

export interface AdAdapter {
  readonly platform: AdPlatform;
  getState(placementId?: AdPlacementId): AdAdapterState;
  warmup(placementIds?: readonly AdPlacementId[]): Promise<void>;
  isReady(placementId: AdPlacementId): boolean;
  showRewarded(req: AdShowRequest): Promise<AdShowOutcome>;
  dispose(): void;
}

export interface AdAnalyticsSink {
  emit(event: AdAnalyticsEvent): void;
}

export class AdPlacementController {
  private inFlight = false;
  private lastClickAtMs = 0;

  constructor(
    private readonly adapter: AdAdapter,
    private readonly analytics: AdAnalyticsSink,
    private readonly getQuota: () => AdQuotaSnapshot,
    private readonly saveQuota: (next: AdQuotaSnapshot) => void,
    private readonly nowMs: () => number = () => Date.now(),
  ) {}

  canOffer(placementId: AdPlacementId, sessionElapsedSeconds: number): {
    allowed: boolean;
    reason?: AdErrorCode;
    remainingCooldownSeconds?: number;
  } {
    if (sessionElapsedSeconds < AD_GLOBAL_POLICY.noviceQuietWindowSeconds) {
      return { allowed: false, reason: 'E_AD_INVALID_STATE' };
    }
    const quota = this.getQuota();
    const rule = AD_PLACEMENT_RULES[placementId];
    if (quota.usedTotal >= AD_GLOBAL_POLICY.dailyTotalCap || quota.usedByPlacement[placementId] >= rule.dailyCap) {
      return { allowed: false, reason: 'E_AD_DAILY_CAP' };
    }
    const now = this.nowMs();
    const globalRemain = quota.lastCompletedAtMs > 0
      ? Math.ceil((quota.lastCompletedAtMs + AD_GLOBAL_POLICY.minInterAdIntervalSeconds * 1000 - now) / 1000)
      : 0;
    const localLast = quota.lastCompletedByPlacement[placementId] ?? 0;
    const localRemain = localLast > 0
      ? Math.ceil((localLast + rule.cooldownSeconds * 1000 - now) / 1000)
      : 0;
    const remain = Math.max(globalRemain, localRemain, 0);
    if (remain > 0) return { allowed: false, reason: 'E_AD_COOLDOWN', remainingCooldownSeconds: remain };
    return { allowed: true };
  }

  async requestRewarded(req: AdShowRequest, sessionElapsedSeconds: number): Promise<AdShowOutcome> {
    const now = this.nowMs();
    if (this.inFlight || (this.lastClickAtMs > 0 && now - this.lastClickAtMs < AD_GLOBAL_POLICY.clickDebounceMs)) {
      return { ok: false, status: 'error', code: 'E_AD_LOCKED', message: '操作过快，请稍候' };
    }
    const check = this.canOffer(req.placementId, sessionElapsedSeconds);
    if (!check.allowed) {
      return { ok: false, status: 'error', code: check.reason ?? 'E_AD_INVALID_STATE', message: '暂不满足触发条件' };
    }

    this.inFlight = true;
    this.lastClickAtMs = now;
    const quota = this.getQuota();
    this.analytics.emit({
      event: 'ad_clicked',
      tsMs: now,
      sessionId: req.sessionId,
      platform: this.adapter.platform,
      placementId: req.placementId,
      claimId: req.claimId,
      shopDay: req.shopDay,
    });

    let resumed = false;
    const safeResume = (): void => {
      if (resumed) return;
      resumed = true;
      req.hooks.onResumeFromAd();
    };

    try {
      const outcome = await this.adapter.showRewarded({
        ...req,
        hooks: { ...req.hooks, onResumeFromAd: safeResume },
      });
      safeResume();

      if (outcome.ok && outcome.status === 'viewed') {
        const doneAt = this.nowMs();
        this.saveQuota({
          ...quota,
          usedTotal: quota.usedTotal + 1,
          usedByPlacement: {
            ...quota.usedByPlacement,
            [req.placementId]: quota.usedByPlacement[req.placementId] + 1,
          },
          lastCompletedAtMs: doneAt,
          lastCompletedByPlacement: { ...quota.lastCompletedByPlacement, [req.placementId]: doneAt },
        });
        this.analytics.emit({
          event: 'ad_reward_granted',
          tsMs: doneAt,
          sessionId: req.sessionId,
          platform: this.adapter.platform,
          placementId: req.placementId,
          claimId: outcome.claimId,
          shopDay: req.shopDay,
          watchDurationMs: outcome.watchDurationMs,
          verificationMode: 'local-ended',
          rewardSummary: AD_PLACEMENT_RULES[req.placementId].rewardCapRule,
        });
      } else if (!outcome.ok && outcome.status === 'no_fill') {
        this.analytics.emit({
          event: 'ad_no_fill',
          tsMs: this.nowMs(),
          sessionId: req.sessionId,
          platform: this.adapter.platform,
          placementId: req.placementId,
          claimId: req.claimId,
          shopDay: req.shopDay,
          reason: outcome.reason,
          degradedAction: 'quiet_toast',
        });
      }
      return outcome;
    } finally {
      safeResume();
      this.inFlight = false;
    }
  }
}

export type MockAdScenario = 'viewed' | 'dismissed' | 'no_fill' | 'error';

export class MockAdAdapter implements AdAdapter {
  readonly platform: AdPlatform = 'mock';
  private state: AdAdapterState = 'ready';
  private scenario: MockAdScenario;
  private readonly durationMs: number;
  private cancelled = false;

  constructor(opts: { durationMs?: number; scenario?: MockAdScenario } = {}) {
    this.durationMs = opts.durationMs ?? 50;
    this.scenario = opts.scenario ?? 'viewed';
  }

  setScenario(scenario: MockAdScenario): void { this.scenario = scenario; }
  getState(): AdAdapterState { return this.state; }
  async warmup(): Promise<void> { this.state = 'ready'; }
  isReady(): boolean { return this.state === 'ready' && this.scenario !== 'no_fill'; }

  async showRewarded(req: AdShowRequest): Promise<AdShowOutcome> {
    if (this.scenario === 'no_fill') {
      return { ok: false, status: 'no_fill', code: 'E_AD_NO_FILL', reason: 'platform_no_fill' };
    }
    if (this.scenario === 'error') {
      return { ok: false, status: 'error', code: 'E_AD_SDK_ERROR', message: 'mock_sdk_error' };
    }
    this.state = 'showing';
    this.cancelled = false;
    req.hooks.onPauseForAd();
    const startMs = Date.now();
    await new Promise<void>((resolve) => {
      setTimeout(() => {
        req.hooks.onMockProgress?.(1, 0);
        resolve();
      }, this.durationMs);
    });
    this.state = 'ready';
    req.hooks.onResumeFromAd();
    const watchDurationMs = Math.max(this.durationMs, Date.now() - startMs);
    if (this.scenario === 'dismissed' || this.cancelled) {
      return { ok: false, status: 'dismissed', code: 'E_AD_DISMISSED', watchDurationMs };
    }
    return {
      ok: true,
      status: 'viewed',
      claimId: req.claimId,
      watchDurationMs,
      s2sMeta: {
        claimId: req.claimId,
        shopId: req.shopId,
        actorId: req.actorId,
        placementId: req.placementId,
        customDataJson: JSON.stringify({ claimId: req.claimId, shopId: req.shopId, actorId: req.actorId, placementId: req.placementId }),
      },
    };
  }

  cancelMock(): void { this.cancelled = true; }
  dispose(): void { this.cancelled = true; this.state = 'disabled'; }
}

export class WeChatAdAdapter implements AdAdapter {
  readonly platform: AdPlatform = 'wechat';
  private state: AdAdapterState = 'idle';
  readonly adUnitId: string;
  constructor(adUnitId: string) { this.adUnitId = adUnitId; }
  getState(): AdAdapterState { return this.state; }
  isReady(): boolean { return false; }
  async warmup(): Promise<void> { this.state = 'idle'; }
  async showRewarded(): Promise<AdShowOutcome> {
    return { ok: false, status: 'no_fill', code: 'E_AD_NO_FILL', reason: 'not_ready' };
  }
  dispose(): void { this.state = 'disabled'; }
}

export class DouyinAdAdapter implements AdAdapter {
  readonly platform: AdPlatform = 'douyin';
  private state: AdAdapterState = 'idle';
  readonly adUnitId: string;
  constructor(adUnitId: string) { this.adUnitId = adUnitId; }
  getState(): AdAdapterState { return this.state; }
  isReady(): boolean { return false; }
  async warmup(): Promise<void> { this.state = 'idle'; }
  async showRewarded(): Promise<AdShowOutcome> {
    return { ok: false, status: 'no_fill', code: 'E_AD_NO_FILL', reason: 'not_ready' };
  }
  dispose(): void { this.state = 'disabled'; }
}

export class WebAdAdapter implements AdAdapter {
  readonly platform: AdPlatform = 'web';
  private state: AdAdapterState = 'idle';
  readonly adBreakFn?: (opts: Record<string, unknown>) => void;
  constructor(adBreakFn?: (opts: Record<string, unknown>) => void) { this.adBreakFn = adBreakFn; }
  getState(): AdAdapterState { return this.state; }
  isReady(): boolean { return false; }
  async warmup(): Promise<void> { this.state = 'idle'; }
  async showRewarded(): Promise<AdShowOutcome> {
    return { ok: false, status: 'no_fill', code: 'E_AD_NO_FILL', reason: 'no_ad_preloaded' };
  }
  dispose(): void { this.state = 'disabled'; }
}
