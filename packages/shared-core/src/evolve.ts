// packages/shared-core/src/evolve.ts
// Pure event folder evolve(state, event) -> nextState and shared shop/ledger helpers.
import { BALANCE_1F } from './balance.js';
import type { DomainEvent, GameState, GarmentSize, ShopState, SizeStockMap, SkuInventoryLedger } from './types.js';

export const ZERO_SIZES: SizeStockMap = { S: 0, M: 0, L: 0 };
export const addSize = (map: SizeStockMap, size: GarmentSize, delta: number): SizeStockMap => ({ ...map, [size]: map[size] + delta });
export const sumSizes = (map: SizeStockMap): number => map.S + map.M + map.L;

export function getLedger(shop: ShopState, skuId: string): SkuInventoryLedger {
  return shop.inventory[skuId] ?? {
    totalIn: 0, warehouse: ZERO_SIZES, shelf: ZERO_SIZES, fitting: ZERO_SIZES, reserved: ZERO_SIZES, sold: ZERO_SIZES,
  };
}

export function createInitialShop(shopId: string, name: string, starterLoaded: boolean): ShopState {
  const listedPrices: Record<string, number> = {};
  const inventory: Record<string, SkuInventoryLedger> = {};
  for (const sku of BALANCE_1F.catalog) {
    listedPrices[sku.skuId] = sku.basePrice;
    if (starterLoaded && sku.starter) {
      const q = sku.skuId === 'sku_shirt_ivory' || sku.skuId === 'sku_dress_champagne' || sku.skuId === 'sku_jewelry_pearl' || sku.skuId === 'sku_shirt_emerald' ? 2 : 1;
      inventory[sku.skuId] = { totalIn: q, warehouse: ZERO_SIZES, shelf: { S: 0, M: q, L: 0 }, fitting: ZERO_SIZES, reserved: ZERO_SIZES, sold: ZERO_SIZES };
    }
  }
  return {
    shopId, name, day: 1, simTimeSec: 0, lastTickAtSec: 0, isOpen: true,
    dayRevenue: 0, dayCogs: 0, dayOrdersSold: 0, dayFameEarned: 0, dayAdDoubled: false,
    listedPrices, inventory, inTransit: [], priceLocks: {}, staff: [],
    freeBlankCanvases: BALANCE_1F.signatureTiers.firstBlankFree ? 1 : 0,
    seasonalPrintsUnlocked: [],
    display: {
      occupiedAreaM2: 14.9, whitespaceRatio: 0.68,
      rackSkuCounts: { rack_arch_north: 9 }, rackLengthsM: { rack_arch_north: 1.86 },
      entryClear: true, ruleOfThreeScore: 1.0,
      unlockedFixtureIds: ['rack_arch_north', 'island_table', 'fitting_podium', 'cashier_desk', 'design_desk'],
    },
    lockedFloorStyles: { 1: 'f_left_bank_quiet' },
    pendingRentDebt: 0, bailoutCount: 0, lastReceipt: null, receiptHistory: [],
  };
}

function patchShop(state: GameState, shopId: string, fn: (s: ShopState) => ShopState, nextVersion: number): GameState {
  const current = state.shops[shopId]!;
  return { ...state, version: nextVersion, shops: { ...state.shops, [shopId]: fn(current) } };
}

export function evolve(state: GameState, event: DomainEvent): GameState {
  const v = state.version + 1;
  switch (event.type) {
    case 'OP_RECORDED':
      return { ...state, version: v, seenOpIds: [...state.seenOpIds, event.opId] };

    case 'CLOCK_TICKED':
      return patchShop(state, event.shopId, (s) => ({
        ...s,
        simTimeSec: event.simTimeSec,
        lastTickAtSec: s.lastTickAtSec + event.dtSec,
        inTransit: s.inTransit
          .filter((o) => !event.arrivedOrderIds.includes(o.orderId))
          .map((o) => ({ ...o, remainingSec: Math.max(0, o.remainingSec - event.dtSec) })),
      }), v);

    case 'ORDER_PLACED':
      return patchShop({ ...state, cash: state.cash - event.totalCost }, event.shopId, (s) => ({
        ...s, inTransit: [...s.inTransit, event.order],
      }), v);

    case 'ORDER_ARRIVED':
      return patchShop(state, event.shopId, (s) => {
        const l = getLedger(s, event.skuId);
        return {
          ...s,
          inTransit: s.inTransit.filter((o) => o.orderId !== event.orderId),
          inventory: { ...s.inventory, [event.skuId]: { ...l, totalIn: l.totalIn + event.qty, warehouse: addSize(l.warehouse, event.size, event.qty) } },
        };
      }, v);

    case 'SHELF_STOCKED':
      return patchShop(state, event.shopId, (s) => {
        const l = getLedger(s, event.skuId);
        const rackId = event.rackId ?? 'rack_arch_north';
        return {
          ...s,
          inventory: { ...s.inventory, [event.skuId]: { ...l, warehouse: addSize(l.warehouse, event.size, -event.qty), shelf: addSize(l.shelf, event.size, event.qty) } },
          display: { ...s.display, rackSkuCounts: { ...s.display.rackSkuCounts, [rackId]: (s.display.rackSkuCounts[rackId] ?? 0) + event.qty } },
        };
      }, v);

    case 'PRICE_UPDATED':
      return patchShop(state, event.shopId, (s) => ({
        ...s, listedPrices: { ...s.listedPrices, [event.skuId]: event.price },
      }), v);

    case 'PRICE_LOCK_CREATED':
      return patchShop(state, event.shopId, (s) => {
        const l = getLedger(s, event.ticket.skuId);
        return {
          ...s,
          inventory: { ...s.inventory, [event.ticket.skuId]: { ...l, shelf: addSize(l.shelf, event.ticket.size, -1), reserved: addSize(l.reserved, event.ticket.size, 1) } },
          priceLocks: { ...s.priceLocks, [event.ticket.ticketId]: event.ticket },
        };
      }, v);

    case 'PRICE_LOCK_RELEASED':
      return patchShop(state, event.shopId, (s) => {
        const ticket = s.priceLocks[event.ticketId];
        if (!ticket) return s;
        const l = getLedger(s, ticket.skuId);
        const rest = { ...s.priceLocks };
        delete rest[event.ticketId];
        return {
          ...s,
          inventory: { ...s.inventory, [ticket.skuId]: { ...l, reserved: addSize(l.reserved, ticket.size, -1), shelf: addSize(l.shelf, ticket.size, 1) } },
          priceLocks: rest,
        };
      }, v);

    case 'SALE_COMPLETED':
      return patchShop({ ...state, cash: state.cash + event.finalPrice, fame: state.fame + event.fameDelta }, event.shopId, (s) => {
        const l = getLedger(s, event.skuId);
        const rest = { ...s.priceLocks };
        delete rest[event.ticketId];
        return {
          ...s,
          inventory: { ...s.inventory, [event.skuId]: { ...l, reserved: addSize(l.reserved, event.size, -1), sold: addSize(l.sold, event.size, 1) } },
          priceLocks: rest,
          dayRevenue: s.dayRevenue + event.finalPrice,
          dayCogs: s.dayCogs + event.cogs,
          dayOrdersSold: s.dayOrdersSold + 1,
          dayFameEarned: s.dayFameEarned + event.fameDelta,
        };
      }, v);

    case 'SALE_REFUNDED':
      return patchShop({ ...state, cash: state.cash - event.amount }, event.shopId, (s) => {
        const l = getLedger(s, event.skuId);
        return {
          ...s,
          inventory: { ...s.inventory, [event.skuId]: { ...l, sold: addSize(l.sold, event.size, -1), warehouse: addSize(l.warehouse, event.size, 1) } },
          dayRevenue: Math.max(0, s.dayRevenue - event.amount),
        };
      }, v);

    case 'STAFF_HIRED':
      return patchShop({ ...state, cash: state.cash - event.fee }, event.shopId, (s) => ({
        ...s, staff: [...s.staff, event.staff],
      }), v);

    case 'FIXTURE_UNLOCKED':
      return patchShop({ ...state, cash: state.cash - event.cost }, event.shopId, (s) => ({
        ...s,
        display: {
          ...s.display,
          occupiedAreaM2: s.display.occupiedAreaM2 + event.occupiedDeltaM2,
          rackLengthsM: event.rackId ? { ...s.display.rackLengthsM, [event.rackId]: event.rackLengthM ?? 1.86 } : s.display.rackLengthsM,
          unlockedFixtureIds: [...s.display.unlockedFixtureIds, event.fixtureId],
        },
      }), v);

    case 'DISPLAY_UPDATED':
      return patchShop(state, event.shopId, (s) => ({ ...s, display: { ...s.display, ...event.display } }), v);

    case 'SIGNATURE_GARMENT_SAVED':
      return patchShop({
        ...state,
        fame: state.fame + event.fameDelta,
        retention: { ...state.retention, signatureGarments: [...state.retention.signatureGarments, event.garment] },
      }, event.shopId, (s) => ({
        ...s,
        freeBlankCanvases: event.consumedFreeBlank ? Math.max(0, s.freeBlankCanvases - 1) : s.freeBlankCanvases,
        dayFameEarned: s.dayFameEarned + event.fameDelta,
      }), v);

    case 'DAY_CLOSED':
      return patchShop({
        ...state,
        cash: Math.max(0, state.cash - event.receipt.rentCharged - event.receipt.wagesCharged),
      }, event.shopId, (s) => ({
        ...s,
        day: s.day + 1, dayRevenue: 0, dayCogs: 0, dayOrdersSold: 0, dayFameEarned: 0, dayAdDoubled: false,
        pendingRentDebt: event.nextPendingRentDebt, lastReceipt: event.receipt,
        receiptHistory: [...s.receiptHistory, event.receipt],
      }), v);

    case 'FLOOR_UNLOCKED':
      return patchShop({
        ...state,
        cash: state.cash - event.cost,
        retention: { ...state.retention, unlockedFloors: [...state.retention.unlockedFloors, event.floor] },
      }, event.shopId, (s) => ({
        ...s, lockedFloorStyles: { ...s.lockedFloorStyles, [event.floor]: event.styleId },
      }), v);

    case 'COMMISSION_ISSUED':
      return { ...state, version: v, retention: { ...state.retention, commissions: [...state.retention.commissions, event.card] } };

    case 'COMMISSION_FULFILLED':
      return {
        ...state, version: v, fame: state.fame + event.rewardFame,
        retention: { ...state.retention, commissions: state.retention.commissions.map((c) => (c.id === event.commissionId ? { ...c, status: 'fulfilled' as const } : c)) },
      };

    case 'VIP_BOND_CHANGED':
      return {
        ...state, version: v, fame: state.fame + event.fameDelta,
        retention: { ...state.retention, vipBonds: { ...state.retention.vipBonds, [event.vipId]: event.nextBond } },
      };

    case 'AD_REWARD_CLAIMED':
      return patchShop({ ...state, cash: state.cash + event.bonusCash }, event.shopId, (s) => {
        let next = s;
        if (event.expeditedOrderId) {
          const order = next.inTransit.find((o) => o.orderId === event.expeditedOrderId);
          if (order) {
            const l = getLedger(next, order.skuId);
            next = {
              ...next,
              inTransit: next.inTransit.filter((o) => o.orderId !== order.orderId),
              inventory: { ...next.inventory, [order.skuId]: { ...l, totalIn: l.totalIn + order.qty, warehouse: addSize(l.warehouse, order.size, order.qty) } },
            };
          }
        }
        if (event.placementId === 'double_day_settlement' && next.lastReceipt) {
          next = { ...next, dayAdDoubled: true, lastReceipt: { ...next.lastReceipt, adDoubled: true } };
        }
        if (event.unlockedPrintId && !next.seasonalPrintsUnlocked.includes(event.unlockedPrintId)) {
          next = { ...next, seasonalPrintsUnlocked: [...next.seasonalPrintsUnlocked, event.unlockedPrintId] };
        }
        return next;
      }, v);

    case 'BAILOUT_GRANTED':
      return patchShop(state, event.shopId, (s) => {
        const l = getLedger(s, event.skuId);
        return {
          ...s,
          bailoutCount: s.bailoutCount + 1,
          freeBlankCanvases: s.freeBlankCanvases + event.freeBlankDelta,
          inventory: { ...s.inventory, [event.skuId]: { ...l, totalIn: l.totalIn + event.qty, warehouse: addSize(l.warehouse, 'M', event.qty) } },
        };
      }, v);

    case 'STREET_CARD_IMPORTED': {
      const exists = state.retention.streetBookmarks.some((b) => b.shareCodeId === event.card.shareCodeId);
      return { ...state, version: v, retention: { ...state.retention, streetBookmarks: exists ? state.retention.streetBookmarks : [...state.retention.streetBookmarks, event.card] } };
    }

    case 'BRANCH_OPENED':
      return { ...state, version: v, cash: state.cash - event.cost, shops: { ...state.shops, [event.branchId]: createInitialShop(event.branchId, event.name, false) } };
  }
}
