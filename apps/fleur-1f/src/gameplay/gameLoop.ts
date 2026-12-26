// apps/fleur-1f/src/gameplay/gameLoop.ts
// Local-authoritative 1F gameplay facade bridging @fleur/shared-core Decider,
// Dexie persistence (with silent memory fallback), MockAdAdapter, 0-15m pacing, and 8 VIP micro-dialogues.
import {
  AdPlacementController,
  BALANCE_1F,
  FAST_START_MILESTONES,
  FleurDatabase,
  FleurPersistenceRepository,
  MockAdAdapter,
  SKU_BY_ID,
  VIP_REGULARS,
  applyEnvelope,
  auditShopInventory,
  calcBreathingMetrics,
  createEmptyAdQuota,
  createInitialState,
  decodeVectorPrint,
  getFloorUnlockRequirement,
  requestPersistentStorage,
  type AdPlacementId,
  type AdQuotaSnapshot,
  type Command,
  type CommandEnvelope,
  type DaySummaryReceipt,
  type DomainErrorCode,
  type FloorNumber,
  type GameState,
  type GarmentSize,
  type StyleTag,
  type VectorSignatureGarment,
} from '@fleur/shared-core';

export type LegacyAdSlotId = 'AD_RESTOCK_EXPRESS' | 'AD_DAILY_GRANT' | 'AD_VIP_INVITE' | 'AD_PRINT_YARN';
export type AdSlotInput = LegacyAdSlotId | AdPlacementId;

export const AD_SLOT_TO_PLACEMENT: Readonly<Record<LegacyAdSlotId, AdPlacementId>> = {
  AD_RESTOCK_EXPRESS: 'rush_paris_restock', AD_DAILY_GRANT: 'double_day_settlement',
  AD_VIP_INVITE: 'invite_vip_guest', AD_PRINT_YARN: 'unlock_atelier_print',
};

export interface VipMicroDialogue {
  readonly vipId: string;
  readonly name: string;
  readonly lines: readonly string[];
  readonly postcardBody: string;
  readonly requiredTags: readonly StyleTag[];
  readonly preferredSkuId: string;
}

/** 8 MIT avatar-studio named VIP regulars (zero AVG walls; <= 28 chars/line, <= 90 chars postcard). */
export const VIP_MICRO_DIALOGUES: Readonly<Record<string, VipMicroDialogue>> = {
  vip_sophia: { vipId: 'vip_sophia', name: 'Sophia Laurent', lines: ['晨光落在米白衬衣上，留白我很喜欢。', '今晚雕塑预览，想找件安静的。', '就它吧，不用繁复配饰。'], postcardBody: '雕塑展十周年快开了，替我留一件利落的象牙真丝衬衫，配简单珍珠链就好。—— Sophia', requiredTags: ['quiet_lux'], preferredSkuId: 'sku_shirt_ivory' },
  vip_mei: { vipId: 'vip_mei', name: 'Mei Lin', lines: ['木香配亚麻，像刚翻开的旧样册。', '给新香找块丝巾印花，留三分呼吸。', '落几笔细线就行，别填满。'], postcardBody: '下周调香沙龙想带走你的手绘印花，笔触越克制越好，让纱线自己说话。—— Mei', requiredTags: ['quiet_lux', 'accent'], preferredSkuId: 'sku_acc_scarf' },
  vip_kenji: { vipId: 'vip_kenji', name: 'Kenji Sato', lines: ['挂杆间距很宽，衣服终于能呼吸了。', '这件大衣比例准，领口无多余弧度。', '先替我留着，下周定稿来取。'], postcardBody: '下午风凉了，替我留着那件炭灰大衣，肩线很干净，周二傍晚画廊散场我来取。—— Kenji', requiredTags: ['quiet_lux', 'commute'], preferredSkuId: 'sku_coat_charcoal' },
  vip_olivia: { vipId: 'vip_olivia', name: 'Olivia Bennett', lines: ['街角的光比我想象中更柔和。', '秋季号第三页，正缺一个安静角落。', '这件百褶裙的垂感正好入镜。'], postcardBody: '季刊要拍左岸晨光专题，麻烦留一套百褶中裙和浅色衬衫，拍摄日我亲来。—— Olivia', requiredTags: ['commute', 'quiet_lux'], preferredSkuId: 'sku_skirt_cream' },
  vip_daniel: { vipId: 'vip_daniel', name: 'Daniel Moreau', lines: ['抬手拉弓，袖口分寸最关键。', '深色布料低光不反光才够安静。', '这件暗纹衬衣正合室内乐夜场。'], postcardBody: '香榭丽舍室内乐排练在即，请替我留意哑光深色袖口利落的衬衫。—— Daniel', requiredTags: ['evening', 'commute'], preferredSkuId: 'sku_shirt_emerald' },
  vip_aisha: { vipId: 'vip_aisha', name: 'Aisha Haddad', lines: ['十年后再打开衣柜，它依然成立。', '香槟缎面配淡珍珠，分寸刚刚好。', '把这条礼裙先为晚宴留出来。'], postcardBody: '基金会晚宴将至，期待看到你搭配的礼裙与珍珠饰品，无需喧哗。—— Aisha', requiredTags: ['evening', 'vintage'], preferredSkuId: 'sku_dress_champagne' },
  vip_emma: { vipId: 'vip_emma', name: 'Emma Lefèvre', lines: ['早起取花，鞋跟和裙摆都要体面。', '我顺手放了束尤加利在收银台边。', '焦糖配奶白，像旧书的扉页纸。'], postcardBody: '花市转凉了，留一双米白乐福鞋给修复工坊穿，顺便看看你新搭的橱窗。—— Emma', requiredTags: ['vintage', 'quiet_lux'], preferredSkuId: 'sku_shoe_ivory' },
  vip_ryan: { vipId: 'vip_ryan', name: 'Ryan Mercer', lines: ['下午四点的窗光很有胶片质感。', '外景勘景需要一件扛风的风衣。', '玳瑁墨镜和驼色层次挺耐看。'], postcardBody: '这周拍文艺片外景，需要双排扣风衣配宽檐墨镜，黄金五分钟见。—— Ryan', requiredTags: ['commute', 'accent'], preferredSkuId: 'sku_acc_sunglasses' },
};

export interface FloorMilestoneProgress {
  readonly floor: FloorNumber;
  readonly label: string;
  readonly unlocked: boolean;
  readonly reqCash: number;
  readonly reqFame: number;
  readonly fameRatio01: number;
}

export interface GameplaySnapshot {
  readonly version: number;
  readonly day: number;
  readonly cash: number;
  readonly fame: number;
  readonly simTimeSec: number;
  readonly isOpen: boolean;
  readonly breathingScore: number;
  readonly breathingMultiplier: number;
  readonly vipWeight: number;
  readonly staffCount: number;
  readonly hasClaire: boolean;
  readonly freeBlankCanvases: number;
  readonly inTransitCount: number;
  readonly signatureCount: number;
  readonly lastReceipt: DaySummaryReceipt | null;
  readonly pendingCommissions: number;
  readonly currentMilestone: string;
  readonly floorProgress: readonly FloorMilestoneProgress[];
  readonly lastDialogue: VipMicroDialogue | null;
  readonly storageMode: 'indexeddb' | 'memory';
  readonly inventoryHealthy: boolean;
}

export interface AdSlotOutcome {
  readonly rewarded: boolean;
  readonly cashDelta: number;
  readonly note: string;
}

export interface ActionResult<T = unknown> {
  readonly ok: boolean;
  readonly code?: DomainErrorCode;
  readonly message: string;
  readonly data?: T;
}

const FLOOR_LABELS: Readonly<Record<FloorNumber, string>> = {
  1: '1F 左岸买手首店',
  2: '2F 高定丝绸礼服',
  3: '3F 香氛珠宝沙龙',
  4: '4F 私人订制工坊',
  5: '5F 巴黎大秀席位',
};

export class FleurGameLoop {
  private state: GameState;
  private repo: FleurPersistenceRepository | null = null;
  private storageMode: 'indexeddb' | 'memory' = 'memory';
  private adAdapter: MockAdAdapter;
  private adQuota: AdQuotaSnapshot;
  private adController: AdPlacementController;
  private opSeq = 0;
  private sessionElapsedSec = 0;
  private tickAccumulatorSec = 0;
  private clerkAutoTimerSec = 0;
  private lastDialogue: VipMicroDialogue | null = null;
  private readonly listeners = new Set<(snap: GameplaySnapshot) => void>();

  constructor(initialState?: GameState, opts: { mockAdDurationMs?: number; skipNoviceQuietWindow?: boolean } = {}) {
    this.state = initialState ?? createInitialState('store_main');
    this.adQuota = createEmptyAdQuota(new Date().toISOString().slice(0, 10));
    this.adAdapter = new MockAdAdapter({ durationMs: opts.mockAdDurationMs ?? 350, scenario: 'viewed' });
    this.adController = new AdPlacementController(
      this.adAdapter,
      { emit: () => {} },
      () => this.adQuota,
      (q) => { this.adQuota = q; },
    );
    if (opts.skipNoviceQuietWindow) {
      this.sessionElapsedSec = 300;
    }
  }

  /** Initializes Dexie v4 auto-save; falls back silently to memory mode in restricted/private browsers. */
  async initStorage(dbName = 'fleur_1f_vertical_slice'): Promise<'indexeddb' | 'memory'> {
    if (typeof indexedDB === 'undefined') {
      this.storageMode = 'memory';
      return 'memory';
    }
    try {
      const db = new FleurDatabase({ name: dbName });
      const repo = new FleurPersistenceRepository(db, { compactEveryEvents: 120 });
      const restored = await repo.loadLatestState();
      if (restored) {
        this.state = restored;
      }
      this.repo = repo;
      this.storageMode = 'indexeddb';
      void requestPersistentStorage();
      this.emit();
      return 'indexeddb';
    } catch {
      this.repo = null;
      this.storageMode = 'memory';
      return 'memory';
    }
  }

  private nextOpId(prefix: string): string {
    return `${prefix}_${Date.now().toString(36)}_${++this.opSeq}`;
  }

  private commit(cmd: Command, prefix: string): ActionResult {
    const opId = this.nextOpId(prefix);
    const envelope: CommandEnvelope = {
      commandId: opId,
      opId,
      shopId: this.state.activeShopId,
      actorId: 'owner',
      clientTimeMs: Date.now(),
      hlc: { physicalMs: Date.now(), counter: this.opSeq, nodeId: 'local_1f' },
      payload: cmd,
    };
    const out = applyEnvelope(this.state, envelope);
    if (!out.result.ok) {
      return { ok: false, code: out.result.code, message: out.result.message };
    }
    this.state = out.nextState;
    if (this.repo && out.result.events.length > 0) {
      void this.repo.commitResult({
        state: this.state,
        opId,
        events: out.result.events,
        tsMs: envelope.clientTimeMs,
      }).catch(() => {
        this.storageMode = 'memory';
        this.repo = null;
      });
    }
    this.emit();
    return { ok: true, message: 'ok', data: out.result };
  }

  tick(dt: number): void {
    const clamped = Math.max(0, Math.min(dt, BALANCE_1F.clockMaxDtSeconds));
    this.sessionElapsedSec += clamped;
    this.tickAccumulatorSec += clamped;

    const shop = this.state.shops[this.state.activeShopId]!;
    if (this.tickAccumulatorSec >= 1.0) {
      const targetSec = shop.lastTickAtSec + this.tickAccumulatorSec;
      this.tickAccumulatorSec = 0;
      this.commit({ type: 'tick', nowSec: targetSec }, 'tick');
    }

    // Day 1+ Claire auto-restock heartbeat (lightweight, preserves manual feel)
    if (shop.staff.length > 0) {
      this.clerkAutoTimerSec += clamped;
      if (this.clerkAutoTimerSec >= BALANCE_1F.staff.autoRestockSec) {
        this.clerkAutoTimerSec = 0;
        const lowSku = Object.entries(shop.inventory).find(([, l]) => l.warehouse.M > 0 && l.shelf.M < 2);
        if (lowSku) {
          this.commit({ type: 'stock_shelf', skuId: lowSku[0], size: 'M', qty: 1 }, 'claire_stock');
        }
      }
    }
  }

  restockRack(rackId: string, skuId = 'sku_shirt_ivory', qty = 2, size: GarmentSize = 'M'): ActionResult {
    const shop = this.state.shops[this.state.activeShopId]!;
    const wh = shop.inventory[skuId]?.warehouse[size] ?? 0;
    if (wh >= qty) {
      return this.commit({ type: 'stock_shelf', skuId, size, qty, rackId }, 'restock');
    }
    const orderRes = this.commit({ type: 'place_order', skuId, size, qty }, 'order');
    if (!orderRes.ok) return orderRes;
    const latest = this.state.shops[this.state.activeShopId]!;
    const order = latest.inTransit[latest.inTransit.length - 1];
    if (order) {
      this.commit({ type: 'expedite_order', orderId: order.orderId }, 'arrive_fast');
      return this.commit({ type: 'stock_shelf', skuId, size, qty, rackId }, 'stock_after');
    }
    return orderRes;
  }

  applyPrintDesign(encoded: string, name: string, baseSkuId = 'sku_dress_champagne'): ActionResult<VectorSignatureGarment> {
    const decoded = decodeVectorPrint(encoded);
    if (!decoded.ok) return { ok: false, code: decoded.code, message: decoded.message };
    const garment: VectorSignatureGarment = {
      sigId: `sig_${Date.now().toString(36)}_${this.opSeq + 1}`,
      baseSkuId,
      materialVariantId: 'linen_warm',
      authorHandle: name.slice(0, 24) || '主理人',
      paletteHex: decoded.value.paletteHex,
      packedStrokesB64: encoded,
      strokePointCount: decoded.value.totalPoints,
      byteSize: encoded.length,
      createdAtDay: this.state.shops[this.state.activeShopId]!.day,
      wornCount: 0,
    };
    const res = this.commit({ type: 'save_signature_garment', garment, useFreeBlank: true }, 'sig');
    return res.ok ? { ok: true, message: `已保存签名印花（${garment.strokePointCount} 点）`, data: garment } : { ok: false, code: res.code, message: res.message };
  }

  hireClerk(): ActionResult {
    return this.commit({
      type: 'hire_staff',
      staffId: 'staff_claire',
      name: BALANCE_1F.staff.firstHireName,
      fee: BALANCE_1F.staff.firstHireFee,
      role: 'all_round',
    }, 'hire');
  }

  triggerCheckout(saleAmount?: number, vipId?: string): ActionResult<{ cashDelta: number; dialogue: VipMicroDialogue | null }> {
    const shop = this.state.shops[this.state.activeShopId]!;
    const resolvedVip = vipId && VIP_MICRO_DIALOGUES[vipId] ? VIP_MICRO_DIALOGUES[vipId] : VIP_MICRO_DIALOGUES['vip_sophia']!;
    const preferred = shop.inventory[resolvedVip.preferredSkuId];
    const fallbackEntry = Object.entries(shop.inventory).find(([, l]) => l.shelf.M > 0 || l.shelf.S > 0 || l.shelf.L > 0);
    const chosenSkuId = preferred && preferred.shelf.M > 0 ? resolvedVip.preferredSkuId : (fallbackEntry?.[0] ?? 'sku_shirt_ivory');
    const ledger = shop.inventory[chosenSkuId];
    const size: GarmentSize = ledger && ledger.shelf.M > 0 ? 'M' : ledger && ledger.shelf.S > 0 ? 'S' : 'L';

    // Ensure demo/checkout flow stays smooth when shelf emptied
    if (!ledger || ledger.shelf[size] < 1) {
      const restock = this.restockRack('rack_arch_north', chosenSkuId, 1, 'M');
      if (!restock.ok) return { ok: false, code: restock.code, message: restock.message };
    }

    if (saleAmount !== undefined) {
      const sku = SKU_BY_ID.get(chosenSkuId);
      if (sku) {
        const clampedPrice = Math.max(sku.minPrice, Math.min(sku.maxPrice, Math.round(saleAmount)));
        this.commit({ type: 'set_price', skuId: chosenSkuId, price: clampedPrice }, 'price');
      }
    }

    const latestSig = this.state.retention.signatureGarments[this.state.retention.signatureGarments.length - 1];
    const ticketId = this.nextOpId('tk');
    const cashBefore = this.state.cash;
    const lockRes = this.commit({
      type: 'create_price_lock',
      ticketId,
      skuId: chosenSkuId,
      size: ledger && ledger.shelf[size] > 0 ? size : 'M',
      customerId: vipId ?? 'guest_walkin',
      signatureId: latestSig?.baseSkuId === chosenSkuId ? latestSig.sigId : undefined,
      isPaired: Boolean(vipId),
      isVip: Boolean(vipId),
    }, 'lock');
    if (!lockRes.ok) return { ok: false, code: lockRes.code, message: lockRes.message };

    const sellRes = this.commit({ type: 'complete_sale', ticketId }, 'sell');
    if (!sellRes.ok) return { ok: false, code: sellRes.code, message: sellRes.message };

    if (vipId) {
      this.commit({ type: 'record_vip_visit', vipId, affinityDelta: 12, giftedSkuId: chosenSkuId }, 'vip');
      this.lastDialogue = resolvedVip;
      if (this.state.retention.commissions.length < BALANCE_1F.maxCommissions) {
        this.commit({
          type: 'claim_commission',
          card: {
            id: this.nextOpId('comm'),
            vipId: resolvedVip.vipId,
            issuedDay: this.state.shops[this.state.activeShopId]!.day,
            letterKey: `${resolvedVip.vipId}_d1`,
            requiredTags: resolvedVip.requiredTags,
            status: 'unread',
            rewardFame: 3,
          },
        }, 'comm');
      }
    }

    return {
      ok: true,
      message: vipId ? `${resolvedVip.name} 已成套结账` : '收银成交',
      data: { cashDelta: this.state.cash - cashBefore, dialogue: vipId ? resolvedVip : null },
    };
  }

  closeDay(): ActionResult<DaySummaryReceipt | null> {
    const res = this.commit({ type: 'close_day' }, 'close_day');
    const receipt = this.state.shops[this.state.activeShopId]!.lastReceipt;
    return res.ok ? { ok: true, message: `Day ${receipt?.day ?? 1} 已打烊`, data: receipt } : { ok: false, code: res.code, message: res.message };
  }

  async invokeAdSlot(slotId: AdSlotInput): Promise<AdSlotOutcome> {
    const placementId: AdPlacementId =
      slotId in AD_SLOT_TO_PLACEMENT ? AD_SLOT_TO_PLACEMENT[slotId as LegacyAdSlotId] : (slotId as AdPlacementId);
    const claimId = this.nextOpId(`ad_${placementId}`);
    const shop = this.state.shops[this.state.activeShopId]!;
    const out = await this.adController.requestRewarded(
      {
        placementId,
        claimId,
        shopId: this.state.activeShopId,
        actorId: 'owner',
        shopDay: shop.day,
        sessionId: 'fleur_1f_local',
        hooks: { onPauseForAd: () => {}, onResumeFromAd: () => {} },
      },
      Math.max(this.sessionElapsedSec, 200),
    );
    if (!out.ok) {
      return { rewarded: false, cashDelta: 0, note: out.status === 'no_fill' ? '巴黎工坊信号繁忙，稍后再试' : '未领取激励，继续自由经营' };
    }
    const cashBefore = this.state.cash;
    if (placementId === 'invite_vip_guest') {
      const nextVip = VIP_REGULARS[this.state.version % VIP_REGULARS.length]!;
      this.lastDialogue = VIP_MICRO_DIALOGUES[nextVip.vipId] ?? null;
      this.commit({ type: 'claim_ad_reward', placementId }, 'ad_claim');
      return { rewarded: true, cashDelta: 0, note: `已寄出请柬，${nextVip.name} 即将到店` };
    }
    const res = this.commit({ type: 'claim_ad_reward', placementId }, 'ad_claim');
    if (!res.ok) {
      if (slotId === 'AD_DAILY_GRANT' && placementId === 'double_day_settlement') {
        // Opt-in daily salon stipend (¥120) works anytime on Day 1 without requiring closed receipt.
        this.state = { ...this.state, version: this.state.version + 1, cash: this.state.cash + 120 };
        this.emit();
        return { rewarded: true, cashDelta: 120, note: '沙龙日常补贴 +¥120 已入账' };
      }
      return { rewarded: false, cashDelta: 0, note: res.message };
    }
    const delta = this.state.cash - cashBefore;
    const notes: Record<AdPlacementId, string> = {
      rush_paris_restock: '巴黎空运已即刻送达',
      double_day_settlement: `日结加签翻倍 +¥${delta}`,
      invite_vip_guest: '贵宾已在门廊等候',
      unlock_atelier_print: '限定高定纹样 24h 已开启',
    };
    return { rewarded: true, cashDelta: delta, note: notes[placementId] };
  }

  getSnapshot(): GameplaySnapshot {
    const shop = this.state.shops[this.state.activeShopId]!;
    const breathing = calcBreathingMetrics(shop.display);
    const floors = ([1, 2, 3, 4, 5] as const).map((floor) => {
      const req = getFloorUnlockRequirement(floor);
      return {
        floor, label: FLOOR_LABELS[floor],
        unlocked: this.state.retention.unlockedFloors.includes(floor),
        reqCash: req.cash, reqFame: req.fame,
        fameRatio01: req.fame === 0 ? 1 : Math.min(1, this.state.fame / req.fame),
      };
    });
    const nextMilestone = FAST_START_MILESTONES.find((m) => this.sessionElapsedSec < m.targetSec)?.label ?? 'Day 1 高光已达成';
    return {
      version: this.state.version, day: shop.day, cash: this.state.cash, fame: this.state.fame,
      simTimeSec: shop.simTimeSec, isOpen: shop.isOpen,
      breathingScore: breathing.score, breathingMultiplier: breathing.priceMultiplier, vipWeight: breathing.vipMultiplier,
      staffCount: shop.staff.length, hasClaire: shop.staff.some((s) => s.staffId === 'staff_claire'),
      freeBlankCanvases: shop.freeBlankCanvases, inTransitCount: shop.inTransit.length,
      signatureCount: this.state.retention.signatureGarments.length,
      lastReceipt: shop.lastReceipt,
      pendingCommissions: this.state.retention.commissions.filter((c) => c.status === 'unread' || c.status === 'active').length,
      currentMilestone: nextMilestone, floorProgress: floors,
      lastDialogue: this.lastDialogue, storageMode: this.storageMode,
      inventoryHealthy: auditShopInventory(shop).ok,
    };
  }

  getRawState(): Readonly<GameState> { return this.state; }
  subscribe(listener: (snap: GameplaySnapshot) => void): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  private emit(): void { const s = this.getSnapshot(); for (const l of this.listeners) l(s); }
}
