// packages/shared-core/src/decider.ts
// Pure deterministic Decider: createInitialState, auditShopInventory, decide, applyEnvelope.
import {
  BALANCE_1F,
  SKU_BY_ID,
  calcBreathingMetrics,
  calcFinalPrice,
  computeSnapshotHash,
  getFloorUnlockRequirement,
} from './balance.js';
import { createInitialShop, evolve, getLedger, sumSizes } from './evolve.js';
import { validateSignatureGarmentRecord } from './printCodec.js';
import type {
  Command,
  CommandEnvelope,
  DispatchResult,
  DomainErrorCode,
  DomainEvent,
  GameState,
  ShopState,
  VipBondRecord,
} from './types.js';

export type DecideResult =
  | { readonly ok: true; readonly events: readonly DomainEvent[] }
  | { readonly ok: false; readonly code: DomainErrorCode; readonly message: string; readonly recoveryHint?: string };

function err(code: DomainErrorCode, message: string, recoveryHint?: string): DecideResult {
  return { ok: false, code, message, recoveryHint };
}

export function auditShopInventory(shop: ShopState): { ok: boolean; mismatches: string[] } {
  const mismatches: string[] = [];
  for (const [skuId, l] of Object.entries(shop.inventory)) {
    const accounted = sumSizes(l.warehouse) + sumSizes(l.shelf) + sumSizes(l.fitting) + sumSizes(l.reserved) + sumSizes(l.sold);
    if (l.totalIn !== accounted) {
      mismatches.push(`${skuId}: totalIn=${l.totalIn} != accounted=${accounted}`);
    }
    for (const sz of ['S', 'M', 'L'] as const) {
      if (l.warehouse[sz] < 0 || l.shelf[sz] < 0 || l.fitting[sz] < 0 || l.reserved[sz] < 0 || l.sold[sz] < 0) {
        mismatches.push(`${skuId}.${sz}: negative stock`);
      }
    }
  }
  return { ok: mismatches.length === 0, mismatches };
}

export function countSellableStock(shop: ShopState): number {
  let total = 0;
  for (const l of Object.values(shop.inventory)) {
    total += sumSizes(l.warehouse) + sumSizes(l.shelf);
  }
  return total;
}

export function createInitialState(shopId = 'store_main'): GameState {
  return {
    schemaVersion: BALANCE_1F.schemaVersion,
    version: 0,
    cash: BALANCE_1F.initialCash,
    fame: BALANCE_1F.initialFame,
    activeShopId: shopId,
    shops: { [shopId]: createInitialShop(shopId, '人靠衣装 · 左岸首店', true) },
    seenOpIds: [],
    inTransitTransfers: 0,
    retention: {
      unlockedFloors: [1],
      activeFloor: 1,
      lastActiveAtMs: 0,
      pendingOfflineReceipt: null,
      commissions: [],
      vipBonds: {},
      seasonState: {
        seasonId: 'left_bank_rain',
        startedAtDay: 1,
        cycleDays: 21,
        windowShowcaseSkuId: 'sku_dress_champagne',
        archiveSeals: 0,
      },
      signatureGarments: [],
      runwayHistory: [],
      streetBookmarks: [],
    },
  };
}

export function decide(state: GameState, cmd: Command, meta?: { shopId?: string; opId?: string; actorId?: string }): DecideResult {
  const shopId = meta?.shopId ?? state.activeShopId;
  const shop = state.shops[shopId];
  if (!shop) return err('E_LAYOUT_BLOCKED', '门店不存在');

  if (meta?.opId && state.seenOpIds.includes(meta.opId)) {
    return err('E_DUPLICATE', '重复指令已忽略');
  }

  if (state.cash < 0 && BALANCE_1F.negativeCashBlockedActions.includes(cmd.type)) {
    return err('E_INSUFFICIENT_FUNDS', '现金为负，限制新增支出', '请先完成销售或接受老友寄售救援');
  }

  switch (cmd.type) {
    case 'tick': {
      const dt = Math.max(0, Math.min(cmd.nowSec - shop.lastTickAtSec, BALANCE_1F.clockMaxDtSeconds));
      const events: DomainEvent[] = [];
      const arrivedOrderIds: string[] = [];
      for (const order of shop.inTransit) {
        if (order.remainingSec - dt <= 0) {
          arrivedOrderIds.push(order.orderId);
          events.push({ type: 'ORDER_ARRIVED', shopId, orderId: order.orderId, skuId: order.skuId, size: order.size, qty: order.qty });
        }
      }
      for (const t of Object.values(shop.priceLocks)) {
        if (shop.simTimeSec + dt >= t.expiresAtSec) {
          events.push({ type: 'PRICE_LOCK_RELEASED', shopId, ticketId: t.ticketId });
        }
      }
      events.push({ type: 'CLOCK_TICKED', shopId, dtSec: dt, simTimeSec: shop.simTimeSec + dt, arrivedOrderIds });
      return { ok: true, events };
    }

    case 'place_order': {
      const sku = SKU_BY_ID.get(cmd.skuId);
      if (!sku) return err('E_TAG_MISMATCH', '未知商品 SKU');
      if (cmd.qty < 1 || !Number.isInteger(cmd.qty)) return err('E_LAYOUT_BLOCKED', '订货数量非法');
      if (state.fame < sku.unlockFame) return err('E_HIGH_VALUE_UNLOCK', `需要口碑 ${sku.unlockFame} ★ 才能订购`);
      const totalCost = sku.costPrice * cmd.qty;
      if (state.cash < totalCost) return err('E_INSUFFICIENT_FUNDS', `现金不足，缺口 ¥${totalCost - state.cash}`);
      const eta = Math.min(75, sku.restockSec + 2 * Math.max(0, cmd.qty - 1));
      const orderId = meta?.opId ? `ord_${meta.opId}` : `ord_${shop.simTimeSec}_${shop.inTransit.length + 1}`;
      return {
        ok: true,
        events: [{ type: 'ORDER_PLACED', shopId, order: { orderId, skuId: cmd.skuId, size: cmd.size, qty: cmd.qty, unitCost: sku.costPrice, remainingSec: eta, placedAtSec: shop.simTimeSec }, totalCost }],
      };
    }

    case 'expedite_order': {
      const order = shop.inTransit.find((o) => o.orderId === cmd.orderId);
      if (!order) return err('E_IN_TRANSIT', '未找到在途订单');
      return { ok: true, events: [{ type: 'ORDER_ARRIVED', shopId, orderId: order.orderId, skuId: order.skuId, size: order.size, qty: order.qty }] };
    }

    case 'stock_shelf': {
      if (cmd.qty < 1 || !Number.isInteger(cmd.qty)) return err('E_LAYOUT_BLOCKED', '上架数量非法');
      const ledger = getLedger(shop, cmd.skuId);
      if (ledger.warehouse[cmd.size] < cmd.qty) return err('E_OUT_OF_STOCK', '仓库该尺码库存不足');
      return { ok: true, events: [{ type: 'SHELF_STOCKED', shopId, skuId: cmd.skuId, size: cmd.size, qty: cmd.qty, rackId: cmd.rackId }] };
    }

    case 'set_price': {
      const sku = SKU_BY_ID.get(cmd.skuId);
      if (!sku) return err('E_TAG_MISMATCH', '未知商品 SKU');
      if (cmd.price < sku.minPrice || cmd.price > sku.maxPrice) {
        return err('E_LAYOUT_BLOCKED', `价格须在 ¥${sku.minPrice}–¥${sku.maxPrice} 之间`);
      }
      const events: DomainEvent[] = [{ type: 'PRICE_UPDATED', shopId, skuId: cmd.skuId, price: Math.round(cmd.price) }];
      for (const t of Object.values(shop.priceLocks)) {
        if (t.skuId === cmd.skuId) events.push({ type: 'PRICE_LOCK_RELEASED', shopId, ticketId: t.ticketId });
      }
      return { ok: true, events };
    }

    case 'create_price_lock': {
      const sku = SKU_BY_ID.get(cmd.skuId);
      if (!sku) return err('E_TAG_MISMATCH', '未知商品 SKU');
      if (getLedger(shop, cmd.skuId).shelf[cmd.size] < 1) return err('E_OUT_OF_STOCK', '架上该尺码已售罄');
      const listedPrice = shop.listedPrices[cmd.skuId] ?? sku.basePrice;
      const breathing = calcBreathingMetrics(shop.display);
      const sig = cmd.signatureId ? state.retention.signatureGarments.find((g) => g.sigId === cmd.signatureId) : undefined;
      const lockedPrice = calcFinalPrice({
        listedPrice,
        skuId: cmd.skuId,
        strokePointCount: sig?.strokePointCount,
        breathingScoreMultiplier: breathing.priceMultiplier,
        isPaired: cmd.isPaired,
      });
      return {
        ok: true,
        events: [{
          type: 'PRICE_LOCK_CREATED',
          shopId,
          ticket: {
            ticketId: cmd.ticketId,
            skuId: cmd.skuId,
            size: cmd.size,
            lockedPrice,
            signatureId: cmd.signatureId,
            isPaired: Boolean(cmd.isPaired),
            createdAtSec: shop.simTimeSec,
            expiresAtSec: shop.simTimeSec + BALANCE_1F.priceLockSeconds,
            customerId: cmd.customerId,
            isVip: Boolean(cmd.isVip),
          },
        }],
      };
    }

    case 'complete_sale': {
      const ticket = shop.priceLocks[cmd.ticketId];
      if (!ticket || shop.simTimeSec >= ticket.expiresAtSec) {
        return err('E_PRICE_EXPIRED', '结账票据已失效或定价锁已过期，请重新扫码');
      }
      const sku = SKU_BY_ID.get(ticket.skuId);
      if (!sku) return err('E_TAG_MISMATCH', '商品不存在');
      const fameDelta = ticket.isVip ? 4 : ticket.signatureId ? 3 : 2;
      return {
        ok: true,
        events: [{ type: 'SALE_COMPLETED', shopId, ticketId: ticket.ticketId, skuId: ticket.skuId, size: ticket.size, finalPrice: ticket.lockedPrice, cogs: sku.costPrice, fameDelta, isVip: ticket.isVip }],
      };
    }

    case 'release_lock': {
      if (!shop.priceLocks[cmd.ticketId]) return err('E_PRICE_EXPIRED', '预留票据不存在');
      return { ok: true, events: [{ type: 'PRICE_LOCK_RELEASED', shopId, ticketId: cmd.ticketId }] };
    }

    case 'refund_sale': {
      if (getLedger(shop, cmd.skuId).sold[cmd.size] < 1) return err('E_OUT_OF_STOCK', '无对应已售记录可退');
      if (state.cash < cmd.amount) return err('E_INSUFFICIENT_FUNDS', '现金不足以办理退款');
      return { ok: true, events: [{ type: 'SALE_REFUNDED', shopId, skuId: cmd.skuId, size: cmd.size, amount: Math.round(cmd.amount) }] };
    }

    case 'hire_staff': {
      if (shop.staff.length >= BALANCE_1F.maxStaffPerShop) return err('E_ROOM_FULL', '门店员工已达上限');
      if (state.fame < BALANCE_1F.staff.firstHireUnlockFame && shop.staff.length === 0) {
        return err('E_PERMISSION', `口碑需达 ${BALANCE_1F.staff.firstHireUnlockFame} ★ 才可签约首名店员`);
      }
      if (state.cash < cmd.fee) return err('E_INSUFFICIENT_FUNDS', '现金不足以支付入职费');
      return {
        ok: true,
        events: [{
          type: 'STAFF_HIRED',
          shopId,
          fee: cmd.fee,
          staff: {
            staffId: cmd.staffId, name: cmd.name, role: cmd.role ?? 'all_round',
            dailyWage: BALANCE_1F.staff.dailyWage, hiredDay: shop.day, assignedFloor: 1,
            autoRestockSec: BALANCE_1F.staff.autoRestockSec, autoCheckoutSec: BALANCE_1F.staff.autoCheckoutSec,
          },
        }],
      };
    }

    case 'unlock_fixture': {
      if (shop.display.unlockedFixtureIds.includes(cmd.fixtureId)) return err('E_DUPLICATE', '该陈列已解锁');
      if (state.cash < cmd.cost) return err('E_INSUFFICIENT_FUNDS', '现金不足以解锁新陈列');
      return { ok: true, events: [{ type: 'FIXTURE_UNLOCKED', shopId, fixtureId: cmd.fixtureId, cost: cmd.cost, occupiedDeltaM2: cmd.occupiedDeltaM2 ?? 0, rackId: cmd.rackId, rackLengthM: cmd.rackLengthM }] };
    }

    case 'update_display':
      return {
        ok: true,
        events: [{
          type: 'DISPLAY_UPDATED',
          shopId,
          display: {
            ...(cmd.rackSkuCounts ? { rackSkuCounts: cmd.rackSkuCounts } : {}),
            ...(cmd.whitespaceRatio !== undefined ? { whitespaceRatio: cmd.whitespaceRatio } : {}),
            ...(cmd.entryClear !== undefined ? { entryClear: cmd.entryClear } : {}),
            ...(cmd.ruleOfThreeScore !== undefined ? { ruleOfThreeScore: cmd.ruleOfThreeScore } : {}),
          },
        }],
      };

    case 'save_signature_garment': {
      const check = validateSignatureGarmentRecord(cmd.garment);
      if (!check.ok) return err(check.code, check.message);
      const consumeFree = Boolean(cmd.useFreeBlank && shop.freeBlankCanvases > 0);
      const fameDelta = cmd.garment.strokePointCount >= 600 ? 3 : cmd.garment.strokePointCount >= 300 ? 2 : 1;
      return { ok: true, events: [{ type: 'SIGNATURE_GARMENT_SAVED', shopId, garment: cmd.garment, consumedFreeBlank: consumeFree, fameDelta }] };
    }

    case 'close_day': {
      const wagesCharged = shop.staff.reduce((sum, st) => sum + (BALANCE_1F.staff.firstDayWageWaived && st.hiredDay === shop.day ? 0 : st.dailyWage), 0);
      const rentTotal = BALANCE_1F.dayRent;
      const grossProfit = shop.dayRevenue - shop.dayCogs;
      const payable = rentTotal + wagesCharged;
      let rentCharged = rentTotal;
      let nextDebt = shop.pendingRentDebt;
      if (state.cash < payable) {
        const deficit = payable - Math.max(0, state.cash);
        rentCharged = Math.max(0, rentTotal - deficit);
        nextDebt += deficit;
      } else if (nextDebt > 0 && grossProfit > 0) {
        const repay = Math.min(nextDebt, Math.floor(grossProfit * BALANCE_1F.rentDeferralRate));
        rentCharged += repay;
        nextDebt -= repay;
      }
      const receipt = {
        day: shop.day, revenue: shop.dayRevenue, cogs: shop.dayCogs, grossProfit,
        rentCharged, wagesCharged, netProfit: grossProfit - rentCharged - wagesCharged,
        fameEarned: shop.dayFameEarned, ordersSold: shop.dayOrdersSold, adDoubled: shop.dayAdDoubled,
      };
      return { ok: true, events: [{ type: 'DAY_CLOSED', shopId, receipt, nextPendingRentDebt: nextDebt }] };
    }

    case 'unlock_floor': {
      if (!cmd.confirmed) return err('E_IRREVERSIBLE', '扩层不可逆，需要店长二次确认');
      const req = getFloorUnlockRequirement(cmd.floor);
      const cost = cmd.cost ?? req.cash;
      if (state.fame < req.fame || state.cash < cost) return err('E_FLOOR_LOCKED', `未达 ${cmd.floor}F 解锁条件（需 ¥${cost} 与 ${req.fame} ★）`);
      if (Object.values(shop.lockedFloorStyles).includes(cmd.styleId)) return err('E_STYLE_USED', '楼层主题风格不可重复');
      if (state.retention.unlockedFloors.includes(cmd.floor)) return err('E_DUPLICATE', '楼层已解锁');
      return { ok: true, events: [{ type: 'FLOOR_UNLOCKED', shopId, floor: cmd.floor, styleId: cmd.styleId, cost }] };
    }

    case 'claim_commission': {
      const pending = state.retention.commissions.filter((c) => c.status === 'unread' || c.status === 'active').length;
      if (pending >= BALANCE_1F.maxCommissions) return err('E_COMMISSION_LIMIT', '待处理委托明信片已达上限 3 张');
      return { ok: true, events: [{ type: 'COMMISSION_ISSUED', card: cmd.card }] };
    }

    case 'fulfill_commission': {
      const found = state.retention.commissions.find((c) => c.id === cmd.commissionId && c.status !== 'fulfilled');
      if (!found) return err('E_DUPLICATE', '委托不存在或已完成');
      return { ok: true, events: [{ type: 'COMMISSION_FULFILLED', commissionId: cmd.commissionId, rewardFame: found.rewardFame }] };
    }

    case 'record_vip_visit': {
      const prev: VipBondRecord = state.retention.vipBonds[cmd.vipId] ?? {
        vipId: cmd.vipId, affinityXp: 0, level: 0, visitCount: 0, giftedSkuIds: [], unlockedStoryIds: [], lastVisitedDay: 0,
      };
      const xp = prev.affinityXp + Math.max(0, cmd.affinityDelta);
      const level = (xp >= 120 ? 4 : xp >= 75 ? 3 : xp >= 40 ? 2 : xp >= 15 ? 1 : 0) as VipBondRecord['level'];
      const nextBond: VipBondRecord = {
        ...prev, affinityXp: xp, level, visitCount: prev.visitCount + 1,
        giftedSkuIds: cmd.giftedSkuId && !prev.giftedSkuIds.includes(cmd.giftedSkuId) ? [...prev.giftedSkuIds, cmd.giftedSkuId] : prev.giftedSkuIds,
        unlockedStoryIds: cmd.storyId && !prev.unlockedStoryIds.includes(cmd.storyId) ? [...prev.unlockedStoryIds, cmd.storyId] : prev.unlockedStoryIds,
        lastVisitedDay: shop.day,
      };
      return { ok: true, events: [{ type: 'VIP_BOND_CHANGED', vipId: cmd.vipId, nextBond, fameDelta: level > prev.level ? 2 : 0 }] };
    }

    case 'claim_ad_reward': {
      let bonusCash = 0;
      let expeditedOrderId: string | undefined;
      let unlockedPrintId: string | undefined;
      if (cmd.placementId === 'rush_paris_restock') {
        const order = cmd.orderId ? shop.inTransit.find((o) => o.orderId === cmd.orderId) : shop.inTransit[0];
        if (!order) return err('E_IN_TRANSIT', '当前无在途订单可加急');
        expeditedOrderId = order.orderId;
      } else if (cmd.placementId === 'double_day_settlement') {
        if (!shop.lastReceipt || shop.lastReceipt.adDoubled) return err('E_DUPLICATE', '当前小票不可重复加签翻倍');
        const cap = Math.max(BALANCE_1F.adPlacements.minSoftProfitCap, BALANCE_1F.adPlacements.dayCloseProfitCap);
        bonusCash = Math.max(0, Math.min(shop.lastReceipt.grossProfit, cap));
      } else if (cmd.placementId === 'unlock_atelier_print') {
        unlockedPrintId = cmd.seasonalPrintId ?? 'season_left_bank_foil';
      }
      return { ok: true, events: [{ type: 'AD_REWARD_CLAIMED', shopId, placementId: cmd.placementId, bonusCash, expeditedOrderId, unlockedPrintId }] };
    }

    case 'trigger_bailout': {
      const cfg = BALANCE_1F.bailoutFloor;
      if (state.cash >= cfg.triggerCashBelow || countSellableStock(shop) > 0 || shop.inTransit.length > 0) {
        return err('E_PERMISSION', '未满足防破产寄售救援条件');
      }
      return { ok: true, events: [{ type: 'BAILOUT_GRANTED', shopId, skuId: cfg.grantSkuId, qty: cfg.grantQty, freeBlankDelta: cfg.grantFreeBlankCanvas ? 1 : 0 }] };
    }

    case 'bookmark_street_card': {
      const check = validateSignatureGarmentRecord(cmd.card.featuredGarment);
      if (!check.ok) return err(check.code, check.message);
      return { ok: true, events: [{ type: 'STREET_CARD_IMPORTED', card: cmd.card }] };
    }

    case 'open_branch': {
      if (Object.keys(state.shops).length >= BALANCE_1F.maxShopsTotal) return err('E_ROOM_FULL', '门店总数已达上限 3 家');
      if (state.shops[cmd.branchId]) return err('E_DUPLICATE', '分店 ID 已存在');
      if (state.cash < cmd.cost) return err('E_INSUFFICIENT_FUNDS', '开店资金不足');
      return { ok: true, events: [{ type: 'BRANCH_OPENED', branchId: cmd.branchId, name: cmd.name, cost: cmd.cost }] };
    }
  }
}

export function applyEnvelope(state: GameState, envelope: CommandEnvelope): { nextState: GameState; result: DispatchResult } {
  const opId = envelope.opId || envelope.commandId;
  if (state.seenOpIds.includes(opId)) {
    return {
      nextState: state,
      result: { ok: true, version: state.version, events: [], snapshotHash: computeSnapshotHash(state), syncStatus: 'duplicate_ack' },
    };
  }
  const decision = decide(state, envelope.payload, { shopId: envelope.shopId, opId, actorId: envelope.actorId });
  if (!decision.ok) return { nextState: state, result: decision };
  let next = state;
  const allEvents: DomainEvent[] = [...decision.events, { type: 'OP_RECORDED', opId }];
  for (const ev of allEvents) next = evolve(next, ev);
  return {
    nextState: next,
    result: { ok: true, version: next.version, events: allEvents, snapshotHash: computeSnapshotHash(next), syncStatus: 'local_committed' },
  };
}
