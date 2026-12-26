// packages/shared-core/src/balance.ts
// Valibot v1 validated 1F economy table (16 SKUs), breathing premium formula,
// 0-15m milestones, Day 1 Claire hire, bailout soft floor, and 8 VIP regulars.
import * as v from 'valibot';
import type { DisplayMetricsState, FloorNumber, GameState, StyleTag } from './types.js';

export const StyleTagSchema = v.picklist(['quiet_lux', 'commute', 'evening', 'vintage', 'accent']);
export const CategorySchema = v.picklist(['shirt', 'coat', 'dress', 'skirt', 'bag', 'shoe', 'jewelry', 'accessories']);
export const AdPlacementSchema = v.picklist(['rush_paris_restock', 'invite_vip_guest', 'double_day_settlement', 'unlock_atelier_print']);

export const SkuEconomySchema = v.object({
  skuId: v.pipe(v.string(), v.regex(/^sku_[a-z0-9_]+$/)),
  name: v.pipe(v.string(), v.maxLength(20)),
  category: CategorySchema,
  styleTags: v.pipe(v.array(StyleTagSchema), v.minLength(1), v.maxLength(2)),
  costPrice: v.pipe(v.number(), v.integer(), v.minValue(10)),
  basePrice: v.pipe(v.number(), v.integer(), v.minValue(20)),
  minPrice: v.pipe(v.number(), v.integer(), v.minValue(15)),
  maxPrice: v.pipe(v.number(), v.integer(), v.minValue(30)),
  unlockFame: v.pipe(v.number(), v.integer(), v.minValue(0)),
  starter: v.boolean(),
  signatureMarkup: v.pipe(v.number(), v.minValue(1.1), v.maxValue(2.5)),
  restockSec: v.pipe(v.number(), v.integer(), v.minValue(10), v.maxValue(90)),
});

export const BreathingRuleSchema = v.object({
  usableAreaM2: v.literal(132),
  maxFootprintRatio: v.pipe(v.number(), v.maxValue(0.12)),
  minWhitespaceRatio: v.pipe(v.number(), v.minValue(0.65)),
  rackIdealDensityMin: v.number(),
  rackIdealDensityMax: v.number(),
  rackPenaltySlope: v.number(),
  bonusThreshold: v.number(),
  maxBonusMultiplier: v.number(),
  minPenaltyMultiplier: v.number(),
  vipMultipliers: v.object({
    elite: v.number(),
    curated: v.number(),
    normal: v.number(),
    cluttered: v.number(),
  }),
});

export const Balance1FSchema = v.object({
  schemaVersion: v.literal('1.0.0-1f-faststart'),
  initialCash: v.pipe(v.number(), v.integer(), v.minValue(0)),
  initialFame: v.pipe(v.number(), v.integer(), v.minValue(0)),
  dayRent: v.pipe(v.number(), v.integer(), v.minValue(0)),
  rentGraceDays: v.pipe(v.number(), v.integer(), v.minValue(1)),
  rentDeferralRate: v.pipe(v.number(), v.minValue(0.05), v.maxValue(0.5)),
  clockMaxDtSeconds: v.pipe(v.number(), v.minValue(1), v.maxValue(10)),
  priceLockSeconds: v.pipe(v.number(), v.integer(), v.minValue(30), v.maxValue(600)),
  maxStaffPerShop: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(20)),
  maxShopsTotal: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(5)),
  maxInTransitTransfers: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(20)),
  maxCommissions: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(10)),
  signatureTiers: v.object({
    minStrokePoints: v.number(),
    maxStrokePoints: v.number(),
    firstBlankFree: v.boolean(),
    maxVectorBytes: v.literal(2048),
    maxStoredJsonBytes: v.literal(1800),
  }),
  staff: v.object({
    firstHireName: v.string(),
    firstHireUnlockFame: v.number(),
    firstHireFee: v.number(),
    firstDayWageWaived: v.boolean(),
    dailyWage: v.number(),
    autoRestockSec: v.number(),
    autoCheckoutSec: v.number(),
  }),
  bailoutFloor: v.object({
    triggerCashBelow: v.number(),
    grantSkuId: v.string(),
    grantQty: v.pipe(v.number(), v.integer(), v.minValue(1)),
    grantFreeBlankCanvas: v.boolean(),
  }),
  breathing: BreathingRuleSchema,
  floorUnlockCosts: v.record(v.string(), v.object({ cash: v.number(), fame: v.number() })),
  adPlacements: v.object({
    enabled: v.pipe(v.array(AdPlacementSchema), v.maxLength(4)),
    hideBeforeSec: v.number(),
    dayCloseProfitCap: v.number(),
    minSoftProfitCap: v.number(),
  }),
  negativeCashBlockedActions: v.array(v.string()),
  catalog: v.pipe(v.array(SkuEconomySchema), v.length(16)),
});

export type SkuEconomy = v.InferOutput<typeof SkuEconomySchema>;
export type Balance1FConfig = v.InferOutput<typeof Balance1FSchema>;

const RAW_BALANCE_1F = {
  schemaVersion: '1.0.0-1f-faststart' as const,
  initialCash: 1200,
  initialFame: 0,
  dayRent: 60,
  rentGraceDays: 3,
  rentDeferralRate: 0.2,
  clockMaxDtSeconds: 4,
  priceLockSeconds: 150,
  maxStaffPerShop: 12,
  maxShopsTotal: 3,
  maxInTransitTransfers: 8,
  maxCommissions: 3,
  signatureTiers: {
    minStrokePoints: 600,
    maxStrokePoints: 600,
    firstBlankFree: true,
    maxVectorBytes: 2048 as const,
    maxStoredJsonBytes: 1800 as const,
  },
  staff: {
    firstHireName: 'Claire',
    firstHireUnlockFame: 6,
    firstHireFee: 320,
    firstDayWageWaived: true,
    dailyWage: 90,
    autoRestockSec: 8.0,
    autoCheckoutSec: 4.5,
  },
  bailoutFloor: {
    triggerCashBelow: 65,
    grantSkuId: 'sku_shirt_ivory',
    grantQty: 2,
    grantFreeBlankCanvas: true,
  },
  breathing: {
    usableAreaM2: 132 as const,
    maxFootprintRatio: 0.12,
    minWhitespaceRatio: 0.65,
    rackIdealDensityMin: 4.0,
    rackIdealDensityMax: 7.0,
    rackPenaltySlope: 0.16,
    bonusThreshold: 70,
    maxBonusMultiplier: 1.25,
    minPenaltyMultiplier: 0.85,
    vipMultipliers: { elite: 1.35, curated: 1.15, normal: 1.0, cluttered: 0.5 },
  },
  floorUnlockCosts: {
    '1': { cash: 0, fame: 0 },
    '2': { cash: 3500, fame: 45 },
    '3': { cash: 12000, fame: 160 },
    '4': { cash: 38000, fame: 420 },
    '5': { cash: 95000, fame: 900 },
  },
  adPlacements: {
    enabled: ['rush_paris_restock', 'invite_vip_guest', 'double_day_settlement', 'unlock_atelier_print'] as const,
    hideBeforeSec: 180,
    dayCloseProfitCap: 2000,
    minSoftProfitCap: 400,
  },
  negativeCashBlockedActions: ['place_order', 'hire_staff', 'unlock_fixture', 'unlock_floor', 'open_branch'],
  catalog: [
    { skuId: 'sku_shirt_ivory', name: '象牙真丝衬衫', category: 'shirt', styleTags: ['quiet_lux'], costPrice: 95, basePrice: 210, minPrice: 170, maxPrice: 265, unlockFame: 0, starter: true, signatureMarkup: 1.65, restockSec: 22 },
    { skuId: 'sku_shirt_emerald', name: '墨绿暗纹衬衣', category: 'shirt', styleTags: ['commute'], costPrice: 110, basePrice: 240, minPrice: 195, maxPrice: 300, unlockFame: 0, starter: true, signatureMarkup: 1.65, restockSec: 24 },
    { skuId: 'sku_coat_oat', name: '燕麦羊绒大衣', category: 'coat', styleTags: ['quiet_lux'], costPrice: 220, basePrice: 490, minPrice: 400, maxPrice: 620, unlockFame: 4, starter: false, signatureMarkup: 1.85, restockSec: 38 },
    { skuId: 'sku_coat_charcoal', name: '炭灰双排扣风衣', category: 'coat', styleTags: ['commute'], costPrice: 240, basePrice: 540, minPrice: 440, maxPrice: 680, unlockFame: 8, starter: false, signatureMarkup: 1.8, restockSec: 40 },
    { skuId: 'sku_dress_champagne', name: '香槟缎面长裙', category: 'dress', styleTags: ['evening'], costPrice: 185, basePrice: 410, minPrice: 335, maxPrice: 520, unlockFame: 0, starter: true, signatureMarkup: 1.9, restockSec: 32 },
    { skuId: 'sku_dress_crimson', name: '绛红丝绒礼裙', category: 'dress', styleTags: ['evening'], costPrice: 260, basePrice: 620, minPrice: 510, maxPrice: 790, unlockFame: 12, starter: false, signatureMarkup: 1.95, restockSec: 45 },
    { skuId: 'sku_skirt_cream', name: '奶白百褶中裙', category: 'skirt', styleTags: ['quiet_lux'], costPrice: 105, basePrice: 230, minPrice: 185, maxPrice: 290, unlockFame: 0, starter: true, signatureMarkup: 1.6, restockSec: 24 },
    { skuId: 'sku_skirt_caramel', name: '焦糖皮革A字裙', category: 'skirt', styleTags: ['vintage'], costPrice: 135, basePrice: 300, minPrice: 245, maxPrice: 380, unlockFame: 6, starter: false, signatureMarkup: 1.65, restockSec: 28 },
    { skuId: 'sku_bag_midnight', name: '午夜蓝托特包', category: 'bag', styleTags: ['commute'], costPrice: 195, basePrice: 440, minPrice: 360, maxPrice: 550, unlockFame: 6, starter: false, signatureMarkup: 1.75, restockSec: 34 },
    { skuId: 'sku_bag_brown', name: '暖棕法棍包', category: 'bag', styleTags: ['vintage'], costPrice: 170, basePrice: 390, minPrice: 315, maxPrice: 490, unlockFame: 10, starter: false, signatureMarkup: 1.75, restockSec: 32 },
    { skuId: 'sku_shoe_nude', name: '裸色漆皮高跟', category: 'shoe', styleTags: ['evening'], costPrice: 130, basePrice: 290, minPrice: 235, maxPrice: 365, unlockFame: 0, starter: true, signatureMarkup: 1.55, restockSec: 28 },
    { skuId: 'sku_shoe_ivory', name: '米白乐福鞋', category: 'shoe', styleTags: ['commute'], costPrice: 120, basePrice: 265, minPrice: 215, maxPrice: 335, unlockFame: 4, starter: false, signatureMarkup: 1.55, restockSec: 26 },
    { skuId: 'sku_jewelry_pearl', name: '淡水珍珠锁骨链', category: 'jewelry', styleTags: ['quiet_lux'], costPrice: 140, basePrice: 330, minPrice: 270, maxPrice: 420, unlockFame: 0, starter: true, signatureMarkup: 1.5, restockSec: 30 },
    { skuId: 'sku_jewelry_brass', name: '复古黄铜耳坠', category: 'jewelry', styleTags: ['vintage'], costPrice: 90, basePrice: 215, minPrice: 175, maxPrice: 270, unlockFame: 5, starter: false, signatureMarkup: 1.5, restockSec: 22 },
    { skuId: 'sku_acc_scarf', name: '墨绿真丝方巾', category: 'accessories', styleTags: ['accent'], costPrice: 65, basePrice: 155, minPrice: 125, maxPrice: 195, unlockFame: 2, starter: false, signatureMarkup: 1.85, restockSec: 18 },
    { skuId: 'sku_acc_sunglasses', name: '玳瑁宽檐墨镜', category: 'accessories', styleTags: ['accent'], costPrice: 85, basePrice: 200, minPrice: 160, maxPrice: 255, unlockFame: 5, starter: false, signatureMarkup: 1.5, restockSec: 20 },
  ],
};

export const BALANCE_1F: Balance1FConfig = v.parse(Balance1FSchema, RAW_BALANCE_1F);
export const SKU_BY_ID: ReadonlyMap<string, SkuEconomy> = new Map(BALANCE_1F.catalog.map((s) => [s.skuId, s]));

export const FAST_START_MILESTONES = [
  { id: 'first_sale', targetSec: 120, label: '首单成交', rewardFame: 2 },
  { id: 'first_signature', targetSec: 300, label: '手绘签名款', rewardFame: 3 },
  { id: 'hire_claire', targetSec: 510, label: '签约首名店员 Claire', rewardFame: 0 },
  { id: 'unlock_display', targetSec: 660, label: '解锁右前双面成衣架', rewardFame: 3 },
  { id: 'vip_sophia', targetSec: 840, label: 'VIP Sophia 成套采购', rewardFame: 4 },
  { id: 'day1_close', targetSec: 900, label: 'Day 1 打烊小票', rewardFame: 0 },
] as const;

export interface VipRegularDef {
  readonly vipId: string;
  readonly name: string;
  readonly preferredTags: readonly StyleTag[];
  readonly runwayRole: string;
}

export const VIP_REGULARS: readonly VipRegularDef[] = [
  { vipId: 'vip_sophia', name: 'Sophia Laurent', preferredTags: ['quiet_lux', 'evening'], runwayRole: '主视觉与廓形评委' },
  { vipId: 'vip_mei', name: 'Mei Lin', preferredTags: ['quiet_lux', 'accent'], runwayRole: '原创印花与气韵评委' },
  { vipId: 'vip_kenji', name: 'Kenji Sato', preferredTags: ['quiet_lux', 'commute'], runwayRole: '空间陈列与光影总监' },
  { vipId: 'vip_olivia', name: 'Olivia Bennett', preferredTags: ['commute', 'quiet_lux'], runwayRole: '首席媒评与刊首执笔' },
  { vipId: 'vip_daniel', name: 'Daniel Moreau', preferredTags: ['evening', 'commute'], runwayRole: '秀场配乐与节奏顾问' },
  { vipId: 'vip_aisha', name: 'Aisha Haddad', preferredTags: ['evening', 'vintage'], runwayRole: '基金会赞助人与首席买家' },
  { vipId: 'vip_emma', name: 'Emma Lefèvre', preferredTags: ['vintage', 'quiet_lux'], runwayRole: '秀场花艺与纸品策展' },
  { vipId: 'vip_ryan', name: 'Ryan Mercer', preferredTags: ['commute', 'accent'], runwayRole: '首席秀场影像记录官' },
] as const;

export function getFloorUnlockRequirement(floor: FloorNumber): { cash: number; fame: number } {
  return BALANCE_1F.floorUnlockCosts[String(floor)] ?? { cash: 999999, fame: 9999 };
}

export function calcSignatureMarkup(skuId: string, strokePointCount: number): number {
  const sku = SKU_BY_ID.get(skuId);
  if (!sku) return 1.0;
  if (strokePointCount >= 600) return sku.signatureMarkup;
  if (strokePointCount >= 300) return 1.35;
  if (strokePointCount >= 100) return 1.15;
  return 1.0;
}

export function calcBreathingMetrics(display: DisplayMetricsState): {
  score: number;
  priceMultiplier: number;
  vipMultiplier: number;
} {
  const cfg = BALANCE_1F.breathing;
  const rF = display.occupiedAreaM2 / cfg.usableAreaM2;
  const rW = display.whitespaceRatio;
  const sSpace =
    rW >= cfg.minWhitespaceRatio && rF <= cfg.maxFootprintRatio
      ? 1.0
      : Math.max(0, 1 - 4.0 * Math.max(0, cfg.minWhitespaceRatio - rW) - 5.0 * Math.max(0, rF - cfg.maxFootprintRatio));

  const rackIds = Object.keys(display.rackLengthsM);
  let sRackAvg = 1.0;
  if (rackIds.length > 0) {
    let sum = 0;
    for (const id of rackIds) {
      const len = Math.max(0.5, display.rackLengthsM[id] ?? 1.86);
      const density = (display.rackSkuCounts[id] ?? 0) / len;
      if (density <= 0) sum += 0.5;
      else if (density < cfg.rackIdealDensityMin) sum += 0.7 + 0.3 * (density / cfg.rackIdealDensityMin);
      else if (density <= cfg.rackIdealDensityMax) sum += 1.0;
      else sum += Math.max(0.2, 1.0 - cfg.rackPenaltySlope * (density - cfg.rackIdealDensityMax));
    }
    sRackAvg = sum / rackIds.length;
  }

  const e = display.entryClear ? 1 : 0;
  const t = Math.max(0, Math.min(1, display.ruleOfThreeScore));
  const score = Math.max(0, Math.min(100, Math.round(35 * sSpace + 35 * sRackAvg + 15 * e + 15 * t)));

  // Aligned to report 13: B=96 => 1.00 + 0.25 * (26/30) = 1.2167 -> 1.22x, VIP = 1.35x
  const rawPriceMult =
    score >= cfg.bonusThreshold
      ? 1.0 + (cfg.maxBonusMultiplier - 1.0) * ((score - cfg.bonusThreshold) / (100 - cfg.bonusThreshold))
      : cfg.minPenaltyMultiplier + (1.0 - cfg.minPenaltyMultiplier) * (score / cfg.bonusThreshold);
  const priceMultiplier = Math.round(rawPriceMult * 100) / 100;

  const vipMultiplier =
    score >= 90
      ? cfg.vipMultipliers.elite
      : score >= 75
        ? cfg.vipMultipliers.curated
        : score >= 60
          ? cfg.vipMultipliers.normal
          : cfg.vipMultipliers.cluttered;

  return { score, priceMultiplier, vipMultiplier };
}

export function calcFinalPrice(params: {
  listedPrice: number;
  skuId: string;
  strokePointCount?: number;
  breathingScoreMultiplier: number;
  isPaired?: boolean;
}): number {
  const sig = params.strokePointCount ? calcSignatureMarkup(params.skuId, params.strokePointCount) : 1.0;
  const pair = params.isPaired ? 1.15 : 1.0;
  return Math.round(params.listedPrice * sig * params.breathingScoreMultiplier * pair);
}

/** Deterministic FNV-1a 64-bit hex hash (zero runtime dependency, identical across Node & Browser) */
export function stableHashHex(input: string): string {
  let h1 = 0x811c9dc5 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h1 ^= input.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193) >>> 0;
  }
  let h2 = 0x9e3779b9 >>> 0;
  for (let i = input.length - 1; i >= 0; i--) {
    h2 ^= input.charCodeAt(i);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).toUpperCase();
}

export function computeSnapshotHash(state: GameState): string {
  return stableHashHex(JSON.stringify({
    v: state.version,
    cash: state.cash,
    fame: state.fame,
    shops: state.shops,
    retention: state.retention,
  }));
}
