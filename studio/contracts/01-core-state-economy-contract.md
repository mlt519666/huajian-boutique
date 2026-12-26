# Stage 5 冻结契约 01：核心状态、经济平衡与长线接缝契约

- **文件**：`studio/contracts/01-core-state-economy-contract.md`
- **状态**：🔒 **FROZEN（Gate 2 已批复，Stage 5–6 单一事实来源）**
- **统筹**：`13-economy-pacing`（对齐 `10-local-core` / `14-retention-meta` / `15-narrative-world` / `16-monetization-ads`）
- **落地目标**：`packages/shared-core/`（纯函数 Decider + Event Sourcing + `Valibot v1` + `Standard Schema v1` + `Dexie v4`；严禁服务端依赖，单文件 `< 400 行`，`strict: true`）

> **口径统一裁决（终结跨文档差异）**：
> 1. 初始资金 **`¥1,200`**、日租 **`¥60`**（覆盖 `10` 号旧 PRD 基线 `880/80`）；首名店员 `Claire` 解锁前移至 **Day 1 第 7–8m**（`fame ≥ 6`，入职费 `¥320`，Day 1 免日薪，Day 2 起 `¥90/日`）。
> 2. 广告位 ID 统一锁定为 `16` 号规范命名（`rush_paris_restock` / `invite_vip_guest` / `double_day_settlement` / `unlock_atelier_print`）。
> 3. 首日 3 位具名 VIP 统一锁定 `15` 号顺序：**`vip_sophia`（~2m 首单破冰）→ `vip_mei`（~5m 600 点签名款委托）→ `vip_kenji`（~12–15m 预留委托明信片 + 打烊高潮）**。

---

## 一、`GameState`、`Command`、`DomainEvent` 核心契约

### 1.1 `GameState`（不可变根状态，`schemaVersion: '2.0.0-vs1f'`）

```ts
export type Currency = 'cash' | 'fame';
export type FloorId = 1 | 2 | 3 | 4 | 5;
export type StyleTag = 'quiet_lux' | 'commute' | 'evening' | 'vintage' | 'accent';
export type SkuCategory = 'shirt' | 'coat' | 'dress' | 'skirt' | 'bag' | 'shoe' | 'jewelry' | 'accessories';
export type VipId =
  | 'vip_sophia' | 'vip_mei' | 'vip_kenji' | 'vip_olivia'
  | 'vip_daniel' | 'vip_aisha' | 'vip_emma' | 'vip_ryan';

export interface GameState {
  schemaVersion: '2.0.0-vs1f';
  version: number;                  // 事件折叠单调版本号
  shopId: string;                   // 默认 'store_main'
  day: number;                      // 初始 1
  clockSec: number;                 // 受 dt = clamp(raw, 0, 4) 保护
  phase: 'open' | 'closing' | 'settled';
  cash: number;                     // 初始 1200
  fame: number;                     // 初始 0
  pendingRentDebt: number;          // 缓缴租金余额（无息，盈利时按 ≤20% 抵扣）
  inventory: Readonly<Record<string, number>>;        // 仓存（单 SKU 无 S/M/L 分码）
  racks: Readonly<Record<string, RackSlotState>>;     // fixtureId -> 在架 SKU 与杆长
  inTransitOrders: readonly RestockOrder[];           // 补货在途单
  unlockedFixtureIds: readonly string[];              // 初始含基础 5 工位，右前双面架待解锁(¥480)
  staff: readonly StaffMember[];                      // 首名 Claire: fame >= 6 可雇
  activeTickets: readonly CheckoutTicket[];           // 含 150s priceLockExpiresAtSec
  breathingCache: BreathingSnapshot;                  // 最新陈列呼吸度评分 B ∈ [0,100]
  firstBlankUsed: boolean;                            // 设计台首件空白香槟裙坯衣免费标记
  adQuota: AdQuotaSnapshot;                           // 16 号每日/冷却配额状态
  bailoutCount: number;                               // 防破产寄售触发次数
  dailyStats: DailyStats;                             // 当日成交/毛利/风格命中计数
  meta: MetaRetentionSlice;                           // 14 号 1F→5F 留存与互访接缝
}

export interface RackSlotState {
  fixtureId: string;
  rodLengthM: number;               // 如 prop_arch_rack = 1.86
  skuIds: readonly string[];        // 允许重复挂样
}

export interface RestockOrder {
  orderId: string;
  skuId: string;
  qty: number;
  unitCost: number;
  etaSec: number;                   // 按 1F 补货公式计算，广告加急可归 0
}

export interface StaffMember {
  staffId: string;                  // 首名 'staff_claire'
  name: string;
  role: 'all_round_junior' | 'senior_clerk';
  hiredOnDay: number;
  dailyWage: number;                // Claire = 90（hiredOnDay === 1 时当日免薪）
  autoRestockSec: number;           // Claire = 8.0
  autoCheckoutSec: number;          // Claire = 4.5
}

export interface CheckoutTicket {
  ticketId: string;
  customerId: string;
  vipId?: VipId;
  skuIds: readonly string[];
  sigId?: string;
  listedPriceTotal: number;
  pairingApplied: boolean;          // 成套搭配 ≥2 件经试衣展示 -> ×1.15
  priceLockExpiresAtSec: number;    // 默认 clockSec + 150
}

export interface BreathingSnapshot {
  score: number;                    // B ∈ [0, 100]
  footprintRatio: number;           // rf = occupiedArea / 132
  whitespaceRatio: number;          // rw ≥ 0.65 目标
  multiplier: number;               // M_breath ∈ [0.85, 1.25]
  vipWeight: number;                // W_VIP ∈ {0.5, 1.0, 1.15, 1.35}
}

export interface DailyStats {
  revenue: number;
  cogs: number;                     // 货品成本
  checkoutCount: number;
  styleMatchCount: number;
  restockCount: number;
}
```

### 1.2 `MetaRetentionSlice` 与长线子结构（`14` + `15` 号冻结）

```ts
export interface MetaRetentionSlice {
  unlockedFloors: readonly FloorId[];                  // 1F 切片默认 [1]
  activeFloor: FloorId;                                // 单层挂载红线（移动端 VRAM ≤ 64MB）
  lastActiveAtMs: number;
  pendingOfflineReceipt: OfflineReceipt | null;        // 免费全额领取，绝不强弹
  commissions: readonly CommissionCard[];              // maxPending = 3（无断签惩罚）
  vipBonds: Readonly<Record<VipId, VipBondRecord>>;    // 8 位具名 VIP 独立好感档案
  seasonState: SeasonState;
  signatureGarments: readonly VectorSignatureGarment[];// <2 KB 矢量签名款
  runwayHistory: readonly RunwayEntrySummary[];        // 5F 时装周记录
  streetBookmarks: readonly StreetVisitCard[];         // 异步好友名店街名片
}

export interface CommissionCard {
  id: string;
  vipId: VipId;
  issuedDay: number;
  letterKey: string;                                   // 2–3 句明信片全文索引（≤ 90 字）
  requiredTags: readonly StyleTag[];
  preferredFabricId?: string;
  status: 'unread' | 'active' | 'fulfilled' | 'archived';
  rewardFame: number;
  rewardSealId?: string;
}

export interface VipBondRecord {
  vipId: VipId;
  affinityXp: number;
  level: 0 | 1 | 2 | 3 | 4;                            // 路过/熟客/知己/灵感缪斯/秀场席位
  visitCount: number;
  giftedSkuIds: readonly string[];
  unlockedStoryIds: readonly string[];
  lastVisitedDay: number;
}

export interface SeasonState {
  seasonId: 'left_bank_rain' | 'seine_sun' | 'opera_night' | string;
  startedAtDay: number;
  cycleDays: number;                                   // 14 或 21
  windowShowcaseSkuId: string | null;
  archiveSeals: number;
}

export interface OfflineReceipt {
  fromMs: number;
  toMs: number;
  cappedHours: number;                                 // clamp(hours, 0.25, 8)
  earnedCash: number;
  earnedFame: number;
  staffNoteKey: string;
  doubledByOptionalAd: boolean;
}

/** 硬约束：UTF-8 JSON byteSize <= 1800 B，严禁存 PNG DataURL */
export interface VectorSignatureGarment {
  sigId: string;
  baseSkuId: string;
  materialVariantId: string;
  authorHandle: string;                                // ≤ 24 字符
  storyTitle: string;                                  // ≤ 12 字符
  storyNote: string;                                   // ≤ 22 字符（15 号工艺注记）
  paletteHex: readonly string[];                       // 最多 4 色
  packedStrokesB64: string;                            // 量化矢量笔触串
  strokePointCount: number;                            // 0..1000（≥600 触发满额签名溢价）
  byteSize: number;                                    // 硬拦截 > 1800 B -> E_PAYLOAD_TOO_LARGE
  createdAtDay: number;
  wornCount: number;
}

export interface RunwayEntrySummary {
  showId: string;
  seasonId: string;
  submittedLookIds: readonly [string, string, string];
  scores: { theme: number; craft: number; original: number; vip: number; total: number };
  rankTier: 'emerging' | 'notable' | 'golden_shears' | 'grand_palais';
  completedAtDay: number;
}

export interface StreetVisitCard {
  shareCodeId: string;
  shopName: string;
  ownerHandle: string;
  showcaseSeasonId: string;
  featuredGarment: VectorSignatureGarment;
  liked: boolean;
  savedAtMs: number;
}
```

### 1.3 `Command` 与 `DomainEvent` 联合清单

所有命令统一封装于 `CommandEnvelope<Command>`（必填幂等 `commandId`、`shopId`、`actorId`、`clientTimeMs`）。

| 领域 | `Command.type` | 对应 `DomainEvent.type`（核心产出） |
|---|---|---|
| 时钟 | `tick.advance` | `DAY_TICKED`（自动结算到货订单、检测防破产寄售 `BAILOUT_CONSIGNMENT_GRANTED`） |
| 供货与陈列 | `order.place` / `rack.stock` / `rack.remove` / `fixture.unlock` | `ORDER_PLACED` / `ORDER_ARRIVED` / `RACK_UPDATED` / `FIXTURE_UNLOCKED`（均重算 `breathingCache`） |
| 创作与销售 | `signature.save` / `showcase.complete` / `checkout.scan` / `checkout.commit` | `SIGNATURE_GARMENT_SAVED` / `SHOWCASE_LIKED` / `CHECKOUT_COMMITTED` |
| 店员与日结 | `staff.hire` / `day.close` / `offline.claim` | `STAFF_HIRED` / `DAY_SETTLED` / `OFFLINE_RECEIPT_CLAIMED`（含可选 `adReceiptId`） |
| 商业化激励 | `ad.reward.claim`（携带 `placementId` + `s2sMeta`） | `AD_REWARD_GRANTED`（经 `commandId` 幂等去重，严禁直改 UI） |
| 1F→5F 预留 | `floor.unlock` / `commission.accept` / `commission.fulfill` / `season.rotate` / `runway.submit` / `street.import` | `FLOOR_UNLOCKED` / `COMMISSION_ISSUED` / `COMMISSION_FULFILLED` / `VIP_BOND_CHANGED` / `SEASON_ROTATED` / `RUNWAY_SHOW_SCORED` / `STREET_CARD_IMPORTED` |

> **Dexie v4 `version(1)` 索引表**：`snapshots`、`eventLog`、`idempotencyKeys` 之外，一次性预留 `signatureGarments: 'sigId, baseSkuId, createdAtDay'` 与 `streetBookmarks: 'shareCodeId, savedAtMs'`。

---

## 二、1F 16 SKU 经济表、节奏节点与核心公式

### 2.1 16 款高精实模 SKU 单源数值表

| # | `skuId` | 名称 | 品类 | 标签 | 进货 | 基准价 | 毛利率 | 调价区间 | 解锁`★` | 初始 | 签名倍数 | 补货`s` |
|---:|---|---|---|---|---:|---:|---:|---|---:|:---:|---:|---:|
| 1 | `sku_shirt_ivory` | 象牙真丝衬衫 | `shirt` | `quiet_lux` | 95 | 210 | 54.8% | 170–265 | 0 | ✅ | `1.65×` | 22 |
| 2 | `sku_shirt_emerald` | 墨绿暗纹衬衣 | `shirt` | `commute` | 110 | 240 | 54.2% | 195–300 | 0 | ✅ | `1.65×` | 24 |
| 3 | `sku_coat_oat` | 燕麦羊绒大衣 | `coat` | `quiet_lux` | 220 | 490 | 55.1% | 400–620 | 4 | — | `1.85×` | 38 |
| 4 | `sku_coat_charcoal` | 炭灰双排扣风衣 | `coat` | `commute` | 240 | 540 | 55.6% | 440–680 | 8 | — | `1.80×` | 40 |
| 5 | `sku_dress_champagne` | 香槟缎面长裙 | `dress` | `evening` | 185 | 410 | 54.9% | 335–520 | 0 | ✅ | `1.90×` | 32 |
| 6 | `sku_dress_crimson` | 绛红丝绒礼裙 | `dress` | `evening` | 260 | 620 | 58.1% | 510–790 | 12 | — | `1.95×` | 45 |
| 7 | `sku_skirt_cream` | 奶白百褶中裙 | `skirt` | `quiet_lux` | 105 | 230 | 54.3% | 185–290 | 0 | ✅ | `1.60×` | 24 |
| 8 | `sku_skirt_caramel` | 焦糖皮革A字裙 | `skirt` | `vintage` | 135 | 300 | 55.0% | 245–380 | 6 | — | `1.65×` | 28 |
| 9 | `sku_bag_midnight` | 午夜蓝托特包 | `bag` | `commute` | 195 | 440 | 55.7% | 360–550 | 6 | — | `1.75×` | 34 |
| 10 | `sku_bag_brown` | 暖棕法棍包 | `bag` | `vintage` | 170 | 390 | 56.4% | 315–490 | 10 | — | `1.75×` | 32 |
| 11 | `sku_shoe_nude` | 裸色漆皮高跟 | `shoe` | `evening` | 130 | 290 | 55.2% | 235–365 | 0 | ✅ | `1.55×` | 28 |
| 12 | `sku_shoe_ivory` | 米白乐福鞋 | `shoe` | `commute` | 120 | 265 | 54.7% | 215–335 | 4 | — | `1.55×` | 26 |
| 13 | `sku_jewelry_pearl` | 淡水珍珠锁骨链 | `jewelry` | `quiet_lux` | 140 | 330 | 57.6% | 270–420 | 0 | ✅ | `1.50×` | 30 |
| 14 | `sku_jewelry_brass` | 复古黄铜耳坠 | `jewelry` | `vintage` | 90 | 215 | 58.1% | 175–270 | 5 | — | `1.50×` | 22 |
| 15 | `sku_acc_scarf` | 墨绿真丝方巾 | `accessories` | `accent` | 65 | 155 | 58.1% | 125–195 | 2 | — | `1.85×` | 18 |
| 16 | `sku_acc_sunglasses` | 玳瑁宽檐墨镜 | `accessories` | `accent` | 85 | 200 | 57.5% | 160–255 | 5 | — | `1.50×` | 20 |

> 补货批量周期：`etaSec = min(75, max(sku.restockSec) + 2 * max(0, batchQty - 1))`。

### 2.2 0–15 分钟极速里程碑（硬约束验收锚点）

| 时间窗 | 里程碑 | 触发与数值结算 |
|---|---|---|
| `0:40–2:00` | **首单破冰（`vip_sophia`）** | 成交 `象牙真丝衬衫`（`¥210 × 1.18` 呼吸 = **`+¥248`**，`+2 ★`） |
| `2:00–5:00` | **首件 600 点签名款溢价（`vip_mei`）** | 首张空白坯衣**免费**；有效笔画 `≥ 600` 点（单笔位移 `≥ 8px` 且含 `≥ 2` 色阶）→ `香槟缎面长裙` `¥410 × 1.90 × 1.20 =` **`+¥935`**（`+3 ★`） |
| `6:30–8:30` | **雇佣首名店员 `Claire`** | `fame ≥ 6` 解锁，入职费 **`¥320`**，**Day 1 免日薪**（Day 2 起 `¥90/日`），自动补挂 `8s`/次、自动收银 `4.5s`/单 |
| `8:30–11:00` | **解锁新陈列** | 解锁右前双面成衣架 **`¥480`**（保持占地 `≤ 12%`），附 2 件陈列挂样 |
| `12:00–15:00` | **留衣明信片 + 打烊高潮（`vip_kenji`）** | 成套搭配/预留委托（`×1.15`）+ 蜡封明信片归档 + **Day 1 烫金小票**（扣日租 `¥60`，展示 `2F 礼服沙龙` 进度 `14/45 ★`） |

### 2.3 「陈列呼吸度溢价」公式（单件毛利差 **`+47.7%`**，消灭仓库感）

- `usableAreaM2 = 132`、家具占地比 $r_f \le 0.12$、留白比 $r_w \ge 0.65$、入口减压区净空 $e \in \{0,1\}$、中岛 Rule of Three $t \in [0,1]$、挂杆密度 $\rho_i = \text{skuCount}_i / \text{rodLengthM}_i$：
  $$B = \text{clamp}_{0}^{100}\big(35\cdot S_{\text{space}}(r_w,r_f) + 35\cdot \overline{S_{\text{rack}}}(\rho_i) + 15e + 15t\big)$$
  - $S_{\text{space}} = 1.0$（当 $r_w \ge 0.65 \land r_f \le 0.12$）；否则 $\max(0,\; 1 - 4\max(0, 0.65 - r_w) - 5\max(0, r_f - 0.12))$。
  - $S_{\text{rack}}(\rho)$：`(0,4)` 线性 `0.70→1.00`；**`[4,7]` 黄金区恒 `1.00`**；`>7` 按 `max(0.20, 1 - 0.16(ρ-7))` 陡降。
- 价格倍率与 VIP 权重：
  - $B \ge 70 \implies M_{\text{breath}} = 1.00 + 0.25 \cdot \frac{B-70}{30}$；$B < 70 \implies 0.85 + 0.15 \cdot \frac{B}{70}$。
  - $W_{\text{VIP}}$：`B≥90 → 1.35`；`75–89 → 1.15`；`60–74 → 1.00`；`<60 → 0.50`。
- 最终结算价：`round(listedPrice * M_signature(pts) * M_breath(B) * M_pairing)`。
  - 签名档位：`100–299 → 1.15×`、`300–599 → 1.35×`、`≥600 → sku.signatureMarkup`（`1.50×–1.95×`）。
  - 基准验证：静奢精选（`9` 件/`1.86m`，`B=96`，`1.22×`）衬衫毛利 **`¥161`** vs 塞爆仓库（`19` 件，`B=58`，`0.97×`）毛利 **`¥109`**（**`+47.7%`**）。

### 2.4 防破产软底线（永不死档）
1. 零硬 Game Over。
2. 当 `cash < 65` 且 `sellableStockCount === 0` 且 `inTransitOrders.length === 0`，内核自动派发 `BAILOUT_CONSIGNMENT_GRANTED`：免费送达 **`2` 件 `sku_shirt_ivory` + `1` 张空白坯布**（无需看广告）。
3. Day 1–3 免滞纳金；打烊 `cash < 60` 差额无息记入 `pendingRentDebt`，后续仅在盈利日按 `≤ 20%` 抵扣。
4. `cash < 0` 锁定 `negativeCashBlockedActions = ['hire_staff', 'unlock_fixture', 'bulk_restock']`，永远放行卖货、展示、免费坯创作与寄售救援。

---

## 三、4 个纯主动激励广告位配额与 8 位常客表

### 3.1 激励视频硬配额（`0` 插屏 / `0` 横幅 / 暖纸墨纸签原地露出）
- 全局红线：**单日总上限 `8` 次**、**任意两次间隔 `≥ 90s`**、**防连点 `2.5s`**、**前 `180s` 绝对静默**（`180–300s` 仅允许在主动翻阅印花抽屉时露出 #4，其余 `≥ 300s` 才可露出）。

| `placementId` | 上限/日 | 冷却 | 奖励与边界（严守免费心流） |
|---|---:|---:|---|
| `rush_paris_restock` | `3` | `180s` | 在途补货倒计时归 `0`（不免货款） |
| `invite_vip_guest` | `2` | `300s` | 邀 1 位 VIP 到店（仍走偏好与库存校验） |
| `double_day_settlement` | `2` | `420s` | 打烊小票净毛利额外加赠 `+100%`（**Day 1 软封顶 `+¥2,000`**，常规 `min(grossProfit, max(400, dayCloseProfitCap))`） |
| `unlock_atelier_print` | `1` | `600s` | 限定当季高定纹样 **24h 试用权**（溢价附加 `≤ +12%`；基础 600 点手绘永久免费） |

### 3.2 8 位具名常客 ID 锁定表（`15` 号圣经，全 MIT `avatar-studio`）
`vip_sophia`（`sophia_formal` · 画廊策展人 · 5F 主视觉评委）｜`vip_mei`（`mei_casual` · 调香师 · 原创印花评委）｜`vip_kenji`（`kenji_formal` · 建筑师 · 空间陈列总监）｜`vip_olivia`（`olivia_smart` · 季刊副主编 · 首席媒评）｜`vip_daniel`（`daniel_formal` · 大提琴首席 · 秀场配乐）｜`vip_aisha`（`aisha_formal` · 基金会资助人 · 首席买家）｜`vip_emma`（`emma_casual` · 古董花艺师 · 花艺纸品策展）｜`vip_ryan`（`ryan_smart` · 摄影指导 · 影像记录官）。

> **楼层 `fame` 门槛预留**：1F `0 ★` → 2F `45 ★`（+`¥3,500`）→ 3F `160 ★`（+`¥12,000`）→ 4F `420 ★`（+`¥38,000`）→ 5F `900 ★`（+`¥95,000`）。

---

## 四、统一错误码（既有 17 码 + 本契约 4 个增量码）

- **既有 17 码**（继承自 `10-local-core.md`）：`E_DUPLICATE`、`E_IN_TRANSIT`、`E_INSUFFICIENT_FUNDS`、`E_IRREVERSIBLE`、`E_LAYOUT_BLOCKED`、`E_OUT_OF_STOCK`、`E_PERMISSION`、`E_REPLAY`、`E_SHELF_CAPACITY`、`E_STYLE_USED`、`E_WAREHOUSE_FULL`、`E_HIGH_VALUE_UNLOCK`、`E_INVITE_EXPIRED`、`E_INVITE_INVALID`、`E_PRICE_EXPIRED`、`E_ROOM_FULL`、`E_TAG_MISMATCH`。
- **Stage 5 增量 4 码**（强制收口 `packages/shared-core/src/contracts/errors.ts`）：
  1. `E_FLOOR_LOCKED` — 目标楼层未达声望/资金/里程碑解锁条件。
  2. `E_PAYLOAD_TOO_LARGE` — `VectorSignatureGarment.byteSize > 1800` B（防存档/互访膨胀）。
  3. `E_COMMISSION_LIMIT` — 待办委托明信片已达上限 `3` 张（`commissions.length` active/unread `≥ 3`）。
  4. `E_SIGNATURE_INVALID` — 矢量笔触格式异常、点数越界或未达最小有效位移防作弊门槛。
- *(注：广告适配器本地状态码 `E_AD_LOCKED / E_AD_COOLDOWN / E_AD_DAILY_CAP / E_AD_NO_FILL / E_AD_DISMISSED / E_AD_INVALID_STATE / E_AD_SDK_ERROR` 留在 `packages/ad-adapter` 的 `AdErrorCode` 内，不污染领域内核错误码表。)*
