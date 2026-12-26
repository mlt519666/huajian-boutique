// packages/shared-core/src/types.ts
// Single-source TypeScript contracts for FLEUR local-authoritative kernel.

export const DOMAIN_ERROR_CODES = [
  // Legacy 17 unified codes (converged from server.py + online/game.mjs)
  'E_DUPLICATE',
  'E_HIGH_VALUE_UNLOCK',
  'E_IN_TRANSIT',
  'E_INSUFFICIENT_FUNDS',
  'E_INVITE_EXPIRED',
  'E_INVITE_INVALID',
  'E_IRREVERSIBLE',
  'E_LAYOUT_BLOCKED',
  'E_OUT_OF_STOCK',
  'E_PERMISSION',
  'E_PRICE_EXPIRED',
  'E_REPLAY',
  'E_ROOM_FULL',
  'E_SHELF_CAPACITY',
  'E_STYLE_USED',
  'E_TAG_MISMATCH',
  'E_WAREHOUSE_FULL',
  // 4 incremental Stage 5 codes (from report 14)
  'E_FLOOR_LOCKED',
  'E_PAYLOAD_TOO_LARGE',
  'E_COMMISSION_LIMIT',
  'E_SIGNATURE_INVALID',
] as const;

export type DomainErrorCode = (typeof DOMAIN_ERROR_CODES)[number];
export type GarmentSize = 'S' | 'M' | 'L';
export type FloorNumber = 1 | 2 | 3 | 4 | 5;
export type StyleTag = 'quiet_lux' | 'commute' | 'evening' | 'vintage' | 'accent';
export type GarmentCategory = 'shirt' | 'coat' | 'dress' | 'skirt' | 'bag' | 'shoe' | 'jewelry' | 'accessories';
export type AdPlacementId = 'rush_paris_restock' | 'invite_vip_guest' | 'double_day_settlement' | 'unlock_atelier_print';
export type SyncConnectionState = 'local_only' | 'connected' | 'reconnecting' | 'offline_queued';

export interface HybridLogicalClock {
  readonly physicalMs: number;
  readonly counter: number;
  readonly nodeId: string;
}

export interface SizeStockMap {
  readonly S: number;
  readonly M: number;
  readonly L: number;
}

export interface SkuInventoryLedger {
  readonly totalIn: number;
  readonly warehouse: SizeStockMap;
  readonly shelf: SizeStockMap;
  readonly fitting: SizeStockMap;
  readonly reserved: SizeStockMap;
  readonly sold: SizeStockMap;
}

export interface InTransitOrder {
  readonly orderId: string;
  readonly skuId: string;
  readonly size: GarmentSize;
  readonly qty: number;
  readonly unitCost: number;
  readonly remainingSec: number;
  readonly placedAtSec: number;
}

export interface PriceLockTicket {
  readonly ticketId: string;
  readonly skuId: string;
  readonly size: GarmentSize;
  readonly lockedPrice: number;
  readonly signatureId?: string;
  readonly isPaired: boolean;
  readonly createdAtSec: number;
  readonly expiresAtSec: number;
  readonly customerId: string;
  readonly isVip: boolean;
}

export interface StaffMember {
  readonly staffId: string;
  readonly name: string;
  readonly role: 'all_round' | 'cashier' | 'stocker' | 'stylist';
  readonly dailyWage: number;
  readonly hiredDay: number;
  readonly assignedFloor: FloorNumber;
  readonly autoRestockSec: number;
  readonly autoCheckoutSec: number;
}

export interface DisplayMetricsState {
  readonly occupiedAreaM2: number;
  readonly whitespaceRatio: number;
  readonly rackSkuCounts: Readonly<Record<string, number>>;
  readonly rackLengthsM: Readonly<Record<string, number>>;
  readonly entryClear: boolean;
  readonly ruleOfThreeScore: number;
  readonly unlockedFixtureIds: readonly string[];
}

export interface DaySummaryReceipt {
  readonly day: number;
  readonly revenue: number;
  readonly cogs: number;
  readonly grossProfit: number;
  readonly rentCharged: number;
  readonly wagesCharged: number;
  readonly netProfit: number;
  readonly fameEarned: number;
  readonly ordersSold: number;
  readonly adDoubled: boolean;
}

export interface CommissionCard {
  readonly id: string;
  readonly vipId: string;
  readonly issuedDay: number;
  readonly letterKey: string;
  readonly requiredTags: readonly StyleTag[];
  readonly preferredFabricId?: string;
  readonly status: 'unread' | 'active' | 'fulfilled' | 'archived';
  readonly rewardFame: number;
  readonly rewardSealId?: string;
}

export interface VipBondRecord {
  readonly vipId: string;
  readonly affinityXp: number;
  readonly level: 0 | 1 | 2 | 3 | 4;
  readonly visitCount: number;
  readonly giftedSkuIds: readonly string[];
  readonly unlockedStoryIds: readonly string[];
  readonly lastVisitedDay: number;
}

export interface SeasonState {
  readonly seasonId: 'left_bank_rain' | 'seine_sun' | 'opera_night' | string;
  readonly startedAtDay: number;
  readonly cycleDays: number;
  readonly windowShowcaseSkuId: string | null;
  readonly archiveSeals: number;
}

export interface OfflineReceipt {
  readonly fromMs: number;
  readonly toMs: number;
  readonly cappedHours: number;
  readonly earnedCash: number;
  readonly earnedFame: number;
  readonly staffNoteKey: string;
  readonly doubledByOptionalAd: boolean;
}

export interface VectorSignatureGarment {
  readonly sigId: string;
  readonly baseSkuId: string;
  readonly materialVariantId: string;
  readonly authorHandle: string;
  readonly paletteHex: readonly string[];
  readonly packedStrokesB64: string;
  readonly strokePointCount: number;
  readonly byteSize: number;
  readonly createdAtDay: number;
  readonly wornCount: number;
}

export interface RunwayEntrySummary {
  readonly showId: string;
  readonly seasonId: string;
  readonly submittedLookIds: readonly [string, string, string];
  readonly scores: { readonly theme: number; readonly craft: number; readonly original: number; readonly vip: number; readonly total: number };
  readonly rankTier: 'emerging' | 'notable' | 'golden_shears' | 'grand_palais';
  readonly completedAtDay: number;
}

export interface StreetVisitCard {
  readonly shareCodeId: string;
  readonly shopName: string;
  readonly ownerHandle: string;
  readonly showcaseSeasonId: string;
  readonly featuredGarment: VectorSignatureGarment;
  readonly liked: boolean;
  readonly savedAtMs: number;
}

export interface MetaRetentionSlice {
  readonly unlockedFloors: readonly FloorNumber[];
  readonly activeFloor: FloorNumber;
  readonly lastActiveAtMs: number;
  readonly pendingOfflineReceipt: OfflineReceipt | null;
  readonly commissions: readonly CommissionCard[];
  readonly vipBonds: Readonly<Record<string, VipBondRecord>>;
  readonly seasonState: SeasonState;
  readonly signatureGarments: readonly VectorSignatureGarment[];
  readonly runwayHistory: readonly RunwayEntrySummary[];
  readonly streetBookmarks: readonly StreetVisitCard[];
}

export interface ShopState {
  readonly shopId: string;
  readonly name: string;
  readonly day: number;
  readonly simTimeSec: number;
  readonly lastTickAtSec: number;
  readonly isOpen: boolean;
  readonly dayRevenue: number;
  readonly dayCogs: number;
  readonly dayOrdersSold: number;
  readonly dayFameEarned: number;
  readonly dayAdDoubled: boolean;
  readonly listedPrices: Readonly<Record<string, number>>;
  readonly inventory: Readonly<Record<string, SkuInventoryLedger>>;
  readonly inTransit: readonly InTransitOrder[];
  readonly priceLocks: Readonly<Record<string, PriceLockTicket>>;
  readonly staff: readonly StaffMember[];
  readonly freeBlankCanvases: number;
  readonly seasonalPrintsUnlocked: readonly string[];
  readonly display: DisplayMetricsState;
  readonly lockedFloorStyles: Readonly<Record<number, string>>;
  readonly pendingRentDebt: number;
  readonly bailoutCount: number;
  readonly lastReceipt: DaySummaryReceipt | null;
  readonly receiptHistory: readonly DaySummaryReceipt[];
}

export interface GameState {
  readonly schemaVersion: string;
  readonly version: number;
  readonly cash: number;
  readonly fame: number;
  readonly activeShopId: string;
  readonly shops: Readonly<Record<string, ShopState>>;
  readonly seenOpIds: readonly string[];
  readonly inTransitTransfers: number;
  readonly retention: MetaRetentionSlice;
  readonly lastErrorCode?: DomainErrorCode;
}

export type Command =
  | { readonly type: 'tick'; readonly nowSec: number }
  | { readonly type: 'place_order'; readonly skuId: string; readonly size: GarmentSize; readonly qty: number }
  | { readonly type: 'expedite_order'; readonly orderId: string }
  | { readonly type: 'stock_shelf'; readonly skuId: string; readonly size: GarmentSize; readonly qty: number; readonly rackId?: string }
  | { readonly type: 'set_price'; readonly skuId: string; readonly price: number }
  | { readonly type: 'create_price_lock'; readonly ticketId: string; readonly skuId: string; readonly size: GarmentSize; readonly customerId: string; readonly signatureId?: string; readonly isPaired?: boolean; readonly isVip?: boolean }
  | { readonly type: 'complete_sale'; readonly ticketId: string }
  | { readonly type: 'release_lock'; readonly ticketId: string }
  | { readonly type: 'refund_sale'; readonly skuId: string; readonly size: GarmentSize; readonly amount: number }
  | { readonly type: 'hire_staff'; readonly staffId: string; readonly name: string; readonly fee: number; readonly role?: StaffMember['role'] }
  | { readonly type: 'unlock_fixture'; readonly fixtureId: string; readonly cost: number; readonly occupiedDeltaM2?: number; readonly rackId?: string; readonly rackLengthM?: number }
  | { readonly type: 'update_display'; readonly rackSkuCounts?: Readonly<Record<string, number>>; readonly whitespaceRatio?: number; readonly entryClear?: boolean; readonly ruleOfThreeScore?: number }
  | { readonly type: 'save_signature_garment'; readonly garment: VectorSignatureGarment; readonly useFreeBlank?: boolean }
  | { readonly type: 'close_day' }
  | { readonly type: 'unlock_floor'; readonly floor: FloorNumber; readonly styleId: string; readonly confirmed: boolean; readonly cost?: number }
  | { readonly type: 'claim_commission'; readonly card: CommissionCard }
  | { readonly type: 'fulfill_commission'; readonly commissionId: string }
  | { readonly type: 'record_vip_visit'; readonly vipId: string; readonly affinityDelta: number; readonly giftedSkuId?: string; readonly storyId?: string }
  | { readonly type: 'claim_ad_reward'; readonly placementId: AdPlacementId; readonly orderId?: string; readonly seasonalPrintId?: string }
  | { readonly type: 'trigger_bailout' }
  | { readonly type: 'bookmark_street_card'; readonly card: StreetVisitCard }
  | { readonly type: 'open_branch'; readonly branchId: string; readonly name: string; readonly cost: number };

export interface CommandEnvelope<TCmd = Command> {
  readonly commandId: string;
  readonly opId: string;
  readonly shopId: string;
  readonly actorId: string;
  readonly clientTimeMs: number;
  readonly hlc: HybridLogicalClock;
  readonly payload: TCmd;
}

export type DomainEvent =
  | { readonly type: 'CLOCK_TICKED'; readonly shopId: string; readonly dtSec: number; readonly simTimeSec: number; readonly arrivedOrderIds: readonly string[] }
  | { readonly type: 'ORDER_PLACED'; readonly shopId: string; readonly order: InTransitOrder; readonly totalCost: number }
  | { readonly type: 'ORDER_ARRIVED'; readonly shopId: string; readonly orderId: string; readonly skuId: string; readonly size: GarmentSize; readonly qty: number }
  | { readonly type: 'SHELF_STOCKED'; readonly shopId: string; readonly skuId: string; readonly size: GarmentSize; readonly qty: number; readonly rackId?: string }
  | { readonly type: 'PRICE_UPDATED'; readonly shopId: string; readonly skuId: string; readonly price: number }
  | { readonly type: 'PRICE_LOCK_CREATED'; readonly shopId: string; readonly ticket: PriceLockTicket }
  | { readonly type: 'PRICE_LOCK_RELEASED'; readonly shopId: string; readonly ticketId: string }
  | { readonly type: 'SALE_COMPLETED'; readonly shopId: string; readonly ticketId: string; readonly skuId: string; readonly size: GarmentSize; readonly finalPrice: number; readonly cogs: number; readonly fameDelta: number; readonly isVip: boolean }
  | { readonly type: 'SALE_REFUNDED'; readonly shopId: string; readonly skuId: string; readonly size: GarmentSize; readonly amount: number }
  | { readonly type: 'STAFF_HIRED'; readonly shopId: string; readonly staff: StaffMember; readonly fee: number }
  | { readonly type: 'FIXTURE_UNLOCKED'; readonly shopId: string; readonly fixtureId: string; readonly cost: number; readonly occupiedDeltaM2: number; readonly rackId?: string; readonly rackLengthM?: number }
  | { readonly type: 'DISPLAY_UPDATED'; readonly shopId: string; readonly display: Partial<DisplayMetricsState> }
  | { readonly type: 'SIGNATURE_GARMENT_SAVED'; readonly shopId: string; readonly garment: VectorSignatureGarment; readonly consumedFreeBlank: boolean; readonly fameDelta: number }
  | { readonly type: 'DAY_CLOSED'; readonly shopId: string; readonly receipt: DaySummaryReceipt; readonly nextPendingRentDebt: number }
  | { readonly type: 'FLOOR_UNLOCKED'; readonly shopId: string; readonly floor: FloorNumber; readonly styleId: string; readonly cost: number }
  | { readonly type: 'COMMISSION_ISSUED'; readonly card: CommissionCard }
  | { readonly type: 'COMMISSION_FULFILLED'; readonly commissionId: string; readonly rewardFame: number }
  | { readonly type: 'VIP_BOND_CHANGED'; readonly vipId: string; readonly nextBond: VipBondRecord; readonly fameDelta: number }
  | { readonly type: 'AD_REWARD_CLAIMED'; readonly shopId: string; readonly placementId: AdPlacementId; readonly bonusCash: number; readonly expeditedOrderId?: string; readonly unlockedPrintId?: string }
  | { readonly type: 'BAILOUT_GRANTED'; readonly shopId: string; readonly skuId: string; readonly qty: number; readonly freeBlankDelta: number }
  | { readonly type: 'STREET_CARD_IMPORTED'; readonly card: StreetVisitCard }
  | { readonly type: 'BRANCH_OPENED'; readonly branchId: string; readonly name: string; readonly cost: number }
  | { readonly type: 'OP_RECORDED'; readonly opId: string };

export type DispatchResult<TEvent = DomainEvent> =
  | { readonly ok: true; readonly version: number; readonly events: readonly TEvent[]; readonly snapshotHash: string; readonly syncStatus: 'local_committed' | 'acked' | 'duplicate_ack' }
  | { readonly ok: false; readonly code: DomainErrorCode; readonly message: string; readonly recoveryHint?: string };

export interface VolatilePoseFrame {
  readonly peerId: string;
  readonly roomSeq: number;
  readonly inputSeq: number;
  readonly serverTimeMs: number;
  readonly floorId: string;
  readonly posX: number;
  readonly posZ: number;
  readonly velX: number;
  readonly velZ: number;
  readonly yawRad: number;
  readonly moveSpeed: number;
  readonly animCode: 0 | 1 | 2 | 3;
  readonly inertializeSeq: number;
}

export interface ReliableRoomEvent<TPayload = unknown> {
  readonly eventId: string;
  readonly roomId: string;
  readonly floorId: string;
  readonly senderId: string;
  readonly roomSeq: number;
  readonly kind: 'join' | 'leave' | 'floor_change' | 'emote' | 'outfit_swap' | 'runway_score' | 'coop_action';
  readonly payload: TPayload;
  readonly serverTimeMs: number;
}

export interface SignatureGarmentPacket {
  readonly signatureId: string;
  readonly authorId: string;
  readonly garmentBaseId: string;
  readonly pointCount: number;
  readonly byteLength: number;
  readonly vectorPayloadB64Url: string;
  readonly etag?: string;
  readonly createdAtMs: number;
}

export interface SyncHealthSnapshot {
  readonly state: SyncConnectionState;
  readonly rttMs: number;
  readonly jitterMs: number;
  readonly pendingOutboxCount: number;
  readonly reconnectAttempt: number;
  readonly lastServerSeq: number;
}
