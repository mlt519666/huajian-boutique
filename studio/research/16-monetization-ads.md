# 16 号报告：静奢激励视频商业化架构与 `AdAdapter` 契约规范

- **岗位**：16 号员工 · 商业化与广告口架构师 (`16-monetization-ads`)
- **阶段**：Stage 1（2025–2026 前沿调研与广告接口契约冻结前稿）
- **分支基准**：`rebuild/fleur-v2`（严守零业务代码改动，本稿仅沉淀契约与规格）
- **必守前提**：
  1. [CHARTER.md](file:///E:/huajian-boutique/studio/CHARTER.md) **硬指令 #14**：**100% 主动触发激励视频**，`0` 强制插屏、`0` 常驻底部横幅、`0` 开屏强弹。
  2. [CHARTER.md](file:///E:/huajian-boutique/studio/CHARTER.md) **硬指令 #1（服务器暂缓）**：本期纯本地权威内核运行（接缝对齐 [10-local-core.md](file:///E:/huajian-boutique/studio/research/10-local-core.md)），仅预留服务端验签（S2S）接口接缝。
  3. [AI-FREE-UI-LAW.md](file:///E:/huajian-boutique/studio/AI-FREE-UI-LAW.md)：暖纸墨静奢纸签 UI（`#f7f7f4` / `#26251e`、翡翠深绿 `#19493F`、拉丝黄铜 `#C5A46B`、`4/8/12px` 圆角、等宽 `tabular-nums`、Phosphor 16px SVG、`0.97` 按压缩放），严禁闪烁红钮、红点轰炸、Emoji 充图标与全屏阻塞弹窗。
  4. [CHARTER.md](file:///E:/huajian-boutique/studio/CHARTER.md) **硬指令 #10**：外部参考库仅限隔离放入 `.studio-vendor/`，仅允许 MIT / Apache-2.0 等宽松许可，严禁全局安装。

> **对齐说明**：当前 `studio/research/` 尚未落盘 `13` 号数值平衡报告；本稿中的经济边界先严格锚定 `CHARTER.md` #14（前 15 分钟节奏：2 分钟首单 / 5 分钟首件签名款 / 12 分钟首名店员与新陈列）及 `10-local-core.md` 基线参数（初始资金 `¥880`、日租 `¥80`、新手保护 `3` 天、改衣基准 `¥55`、原创批产 `10` 件 / 上限 `70` 款），并在 Stage 2 与 `13` 号做精确乘数对齐。

---

## 一、2025–2026 小游戏与 Web H5 激励视频前沿调研

经 `search_web` 核验微信小游戏、抖音小游戏及 Google AdSense H5 Games Ads（Ad Placement API）最新公开规范，三端在预加载、频控、无填充与反刷校验上的真实工程约束如下。

### 1.1 微信小游戏（`wx.createRewardedVideoAd`）

- **单例预加载与自动续拉**：组件创建后会自动拉取首条广告，关闭后自动拉取下一条。严禁在点击按钮时现 `create` 或现 `load`；应在首屏框架可交互后错峰创建全局单例，监听 `onLoad` 再点亮纸签入口（未就绪时静默置灰或仅显示非广告操作）。
- **核心错误码容灾（`onError`）**：

| 错误码 | 含义 | 处理策略 |
| :---: | :--- | :--- |
| `1000` | 后端接口调用失败 | 瞬时网络/服务抖动，退避 `3–5s` 静默重试一次 |
| `1001` | 参数错误 | 开发期断言拦截，生产上报监控 |
| `1002` | 广告单元 ID 无效 | 禁用对应广告口并上报配置告警 |
| `1003` | 客户端内部错误 | 忽略本次请求，优雅降级 |
| **`1004`** | **无合适广告（No-Fill / 频控）** | 画像不匹配、库存为空或触发频控；走静奢无填充降级（注：基础库 `3.7.7+` 支持官方兜底分享页，但是否启用须经产品评审以免破坏左岸调性） |
| `1005` / `1006` | 审核中 / 被驳回 | 静默隐藏广告入口，不向玩家报错 |
| `1007` | 广告能力被禁用 | 熔断全局广告适配器 |

- **频控与防刷**：
  - 客户端/设备/IP 短时高频调用 `load()` 或 `show()` 或频繁秒关（`isEnded === false`）会被判定异常并长期 `1004`。前端必须施加按钮冷却（`2–3s` 防抖 + 全局广告位冷却）。
  - 完整性判定以 `onClose(res)` 的 `Boolean(res && res.isEnded)` 为基础门槛（兼容低版本 `res` 可能为空）。
  - **S2S 服务端验证接缝**：后台可开启「服务端奖励回调」，通过 `GET` 携带 `signature / timestamp / nonce / echostr` 做字典序拼接 + `sha256` 验签；基础库 `3.10.3+` 支持 `rewardedVideoAd.setServerSideVerificationData(jsonStr)` 透传 `userId / claimId / placementId`。本期无服务器阶段保留该参数构建器与验签字段，二期零重构接入。

### 1.2 抖音小游戏（`tt.createRewardedVideoAd`）

- **单例创建与重试**：同样推荐全局单例并在 `show().catch(...)` 时执行一次 `load().then(() => show())` 兜底重试。
- **跨端错误码归一化**：部分 iOS / Android / PC 客户端的 `err.errCode` 可能为字符串或数字，匹配前必须统一 `Number(err.errCode)`。常见 `1004` 为请求受限/频控，`1000` 为后端调用失败。
- **可选「激励再得模式（Multiton）」**：抖音支持 `multiton: true` + `multitonRewardTimes (1–4)` + `multitonRewardMsg`，仅在部分安卓基础库生效。**本期静奢策略默认 `multiton: false`**（严禁诱导连续连看 3–4 条视频打断经营节奏）。
- **插屏互斥规则（附注）**：抖音要求激励视频与插屏之间有间隔限制；因本项目硬指令 #14 为 **0 强制插屏**，天然规避此冲突。
- **反作弊**：客户端 `onClose` 判断 `res?.isEnded`，高价值奖励（如日结翻倍、限定高定印花）二期同样接 S2S 回调与唯一事件 ID 去重。

### 1.3 Web H5（Google AdSense H5 Games Ads · Ad Placement API）

- **标准激励调用结构**：通过 `adBreak({ type: 'reward', name, beforeAd, afterAd, beforeReward, adDismissed, adViewed, adBreakDone })` 接入：
  - `beforeAd` / `afterAd`：同步暂停主循环并静音（必须恢复，无论是否播放成功）。
  - `beforeReward(showAdFn)`：**仅在玩家明确点击静奢纸签后**才调用 `showAdFn()`，严禁自动触发。
  - `adViewed` / `adDismissed`：仅在 `adViewed` 才触发领奖；中途关闭只发提示不发奖。
  - `adBreakDone(placementInfo)`：**无论成功、无填充、频控还是超时，最后一定触发**；所有状态解锁、防连点锁释放、音频恢复与降级提示必须在此兜底收口。
- **`breakStatus` 映射要点**：
  - 跳过/无填充类：`noAdPreloaded`（尚未预加载完成）、`notReady`（SDK 未初始化）、`frequencyCapped`（触发自动频控）、`timeout`、`other`。
  - 结算类：`viewed`（发奖）、`dismissed`（未看完不发奖）、`ignored`（未点击 `showAdFn`）。
  - 异常类：`invalid`（参数错误）、`error`（回调抛错）。
- **部署与频控约束**：生产根域名需部署可访问的 `ads.txt`（`200 OK`）；若嵌在第三方 iframe 门户，需处理跨源与 `data-page-url`；可使用 `preloadAdBreaks` 与 `data-ad-frequency-hint="30s"` 向引擎提示预加载与频控意图，同时结合本游戏自有冷却表做双保险。

### 1.4 三端统一工程策略对比

| 维度 | 微信小游戏 | 抖音小游戏 | Web H5 (AdSense) | 本项目统一策略 (`AdAdapter`) |
| :--- | :--- | :--- | :--- | :--- |
| **预加载时机** | 创建后自动拉取 + 关闭后自动续拉 | 同微信，支持失败后单次手动 `load()` | `preloadAdBreaks` 自动预加载 | 首屏可交互后空闲期 `warmup()` 预热，严禁阻塞 3D 加载 |
| **频控机制** | 平台侧动态拦截 + `1004` | 平台侧限流 + `1004` | 自动频控 + `frequencyCapped` | 业务层独立 **单广告位冷却 + 全局 90s 间隔 + 每日上限** |
| **无填充降级** | `1004` / `show()` reject | `1004` / `show()` reject | `noAdPreloaded` / `notReady` / `timeout` | 静奢纸签灰态/轻提示，**绝不卡死主流程**，保留非广告正常路径 |
| **暂停/静音** | 平台接管前台，切回需防时钟暴跳 | 同微信 | 须在 `beforeAd`/`afterAd` 显式调用 | 统一挂接 `lifecycleHooks`，与内核 `dt ≤ 4s` 夹紧双重保护 |
| **防刷校验** | `isEnded` + `3.10.3+` SSV 透传 + S2S `sha256` | `isEnded` + S2S 回调去重 | `adViewed` / `breakStatus === 'viewed'` | 本期：`claimId` 幂等键 + `isEnded` + 冷却校验；二期：平滑启用 S2S 验签字段 |

---

## 二、4 个自然静奢广告位精确规格（`100%` 主动触发）

### 2.1 全局克制红线（`AI-FREE-UI-LAW` 对齐）

- **形态**：统一采用 **暖纸墨折叠吊牌 / 纸签（`#f7f7f4` 底、1px `#D8D2C5` 压边、`4px` 或 `8px` 圆角、翡翠深绿 `#19493F` 或拉丝黄铜 `#C5A46B` 点缀）**，嵌入对应场景的 Contextual UI（补货电脑旁、VIP 邀请函托盘、打烊日结小票底部、工坊印花抽屉内），**零悬浮气泡、零常驻角标、零全屏广告推广弹窗**。
- **视觉元素**：统一使用 Phosphor 16px / 1px 线性 SVG 图标（如 `PlayCircle` / `Sparkle` / `Stamp`，**严禁任何 Emoji 与闪烁大红按钮**），金额/倒计时全部 `tabular-nums`，按压反馈 `scale(0.97)`，`150–250ms` 动效。
- **全局节流**：全游戏跨广告位 **单日总上限 `8` 次**，任意两次广告播放最小间隔 **`90s`**；**新手前 `3` 分钟（完成首单前）完全静默不露广告纸签**，守护第一印象。
- **无填充统一静奢降级文案**：`「巴黎工坊信号繁忙，稍后再试」`（淡出 toast，时长 `2.2s`，**不显示 `1004`/`noAdPreloaded` 等技术错误码**，不影响玩家点击正常付费/免费按钮）。

### 2.2 四个广告位明细表

| # | 广告位 ID (`placementId`) | 触发时机（仅情境原地浮现） | 静奢纸签文案（主标题 / 副标 / 动作） | 每日上限 | 冷却时间 | 激励价值边界与免费心流保护 |
| :-: | :--- | :--- | :--- | :---: | :---: | :--- |
| **1** | `rush_paris_restock` | 玩家已下单在途且剩余配送时间 `> 30s`（或核心尺码 `S/M/L` 断码）时，在配送单纸条右侧原地浮现 | `加急空运 · 巴黎工坊`<br/>`本次在途箱即刻送达门廊`<br/>动作：`观影加急` | `3` 次/日 | `180s` | **只省时间、不送免费货款**：玩家仍须正常支付进货成本；仅把在途配送倒计时压缩为即刻到货（或单次缩短 `100%` 剩余物流时间），避免免费玩家因等箱子枯坐，同时绝不破坏库存守恒与 `13` 号成本结构。 |
| **2** | `invite_vip_guest` | 1F 橱窗与货架在架率 `≥ 60%` 且当前店内无在场 VIP 时，在门边名录册/黄铜铃铛情境面板出现 | `贵宾邀约 · 左岸私函`<br/>`邀 1 位名流常客到店品鉴`<br/>动作：`寄出请柬` | `2` 次/日 | `300s` | **只加高光遭遇、不保底白送钱**：被邀 VIP（Sophia / Mei / Kenji 等）正常走偏好匹配与试衣结账流程；若店内缺对应尺码或搭错风格仍会婉拒或仅留委托明信片。免费玩家随营业声望与时间同样会自然迎来全部 VIP。 |
| **3** | `double_day_settlement` | **打烊日结小票**展示阶段（每次营业日限 1 枚纸签，附在小票撕线下方，非强弹弹窗） | `今日营收 · 典藏加签`<br/>`净利润额外加赠 +100%（封顶）`<br/>动作：`加签翻倍` | `2` 次/日 | `420s` | **设置软封顶防后期通货膨胀**：仅对「**当日经营毛利（销售额 − 货品成本）**」追加补贴，**不对租金/退货/初始资金翻倍**；单次额外加赠封顶 `min(当日净营业利润, max(¥400, 日均基准收益 × 1.0))`（`13` 号落盘后可改为读取 `balance.json` 参数）。即使不看广告，免费玩家按节奏亦可达成 2 min 首单 / 5 min 签名款 / 12 min 首名店员。 |
| **4** | `unlock_atelier_print` | 工坊「手绘签名印花」抽屉中，玩家选中带黄铜印章标的当季限定模板时原地显现 | `限定印花 · 当季典藏`<br/>`解锁今日高定纹样 24h 使用权`<br/>动作：`领样试用` | `1` 次/日 | `600s` | **只扩审美表达与小幅签名溢价，不锁主线通关**：免费玩家永久拥有基础色盘、经典法式条纹/千鸟格/波点与手绘笔刷（5 分钟首件签名款 100% 免费达成）；激励视频解锁 1 款当季限定高定纹样 **24 小时**试用权（可附带 `≤ +12%` 审美溢价参考值，待 `13` 号复核），且不会让未看广告玩家损失任何陈列或升层资格。 |

> **总额控制验算**：`3 + 2 + 2 + 1 = 8` 次/日，与全局每日上限严格对齐，杜绝“看广告比经营更赚钱”的数值崩坏。若后续 `13` 号报告调整日结曲线，`double_day_settlement` 的封顶额与 `unlock_atelier_print` 的溢价率直接迁移进 `config/ads.json` 由 Valibot 校验注入，代码零硬编码。

### 2.3 对标前 15 分钟快节奏（硬指令 #14）的展示门禁

- `0:00–3:00`（开店至首单成交 `2 min`）：**全隐藏**（0 广告露出），确保进店第一感纯粹高级。
- `3:00–5:00`（首件手绘签名款阶段）：仅在玩家主动翻阅印花抽屉且点到限定纹样时露出 #4，绝不打断免费笔刷创作。
- `5:00–12:00`（补货与迎客加速）：满足库存/在途条件后按需在情境面板内露出 #1 / #2。
- 首个营业日打烊小票：露出 #3，作为第一个完整、体面、有正向反馈的激励点。

---

## 三、`AdAdapter` 完整 TypeScript 接口契约

> 设计约束：严格遵循 `strict: true` 与单文件 `< 400 行` 红线，建议后续落盘于 `packages/shared-core/src/contracts/ads.ts`（纯契约与校验）+ `packages/ad-adapter/src/`（各端实现）。所有发奖动作必须携带幂等 `claimId`（即 `10-local-core.md` 的 `commandId`）经由 `TransportAdapter.dispatch()` 提交权威内核，**严禁在广告回调里直接改 UI 余额或库存**。

### 3.1 完整接口、守卫、埋点与适配器存根

```ts
// packages/shared-core/src/contracts/ads.ts
export type AdPlacementId =
  | 'rush_paris_restock'
  | 'invite_vip_guest'
  | 'double_day_settlement'
  | 'unlock_atelier_print';

export type AdPlatform = 'mock' | 'wechat' | 'douyin' | 'web';

export type AdAdapterState =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'showing'
  | 'cooldown'
  | 'disabled';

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
  | 'E_AD_LOCKED'          // 防连点锁占用中（已有展示/加载进行中）
  | 'E_AD_COOLDOWN'        // 处于单广告位或全局间隔冷却中
  | 'E_AD_DAILY_CAP'       // 已达单广告位或全局每日上限
  | 'E_AD_NO_FILL'         // 平台无填充 / 频控
  | 'E_AD_DISMISSED'       // 用户中途关闭（不发奖）
  | 'E_AD_INVALID_STATE'   // 当前游戏状态不满足触发条件
  | 'E_AD_SDK_ERROR';      // SDK 内部错误

/** 广告位静态规则（后续可迁移至 config/ads.json 并经 Valibot 校验） */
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

/** 预留 S2S 服务端验签数据（本期 Server Deferred 仅透传存档，二期验签） */
export interface AdS2SVerificationMeta {
  readonly claimId: string;           // 严格幂等键（同 TransportAdapter CommandEnvelope.commandId）
  readonly shopId: string;
  readonly actorId: string;
  readonly placementId: AdPlacementId;
  readonly customDataJson: string;    // 对应 wx setServerSideVerificationData 透传载荷
  readonly serverReceiptToken?: string;
}

/** 四大标准埋点事件（字段全平铺，兼容离线本地日志与未来统计上报） */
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
      readonly clickToReadyMs: number;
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
      readonly rawErrCode?: number;
      readonly rawBreakStatus?: string;
      readonly degradedAction: 'quiet_toast' | 'hide_offer';
    };

export interface AdLifecycleHooks {
  /** 广告展示前同步暂停游戏时钟与音效 */
  onPauseForAd(): void;
  /** 广告结束/异常/无填充后保证恢复（必须幂等） */
  onResumeFromAd(): void;
  /** 可选：Mock 适配器驱动 3s 静奢进度遮罩 */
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
  | {
      readonly ok: true;
      readonly status: 'viewed';
      readonly claimId: string;
      readonly watchDurationMs: number;
      readonly s2sMeta: AdS2SVerificationMeta;
    }
  | {
      readonly ok: false;
      readonly status: 'dismissed';
      readonly code: 'E_AD_DISMISSED';
      readonly watchDurationMs: number;
    }
  | {
      readonly ok: false;
      readonly status: 'no_fill';
      readonly code: 'E_AD_NO_FILL';
      readonly reason: AdNoFillReason;
      readonly rawErrCode?: number;
      readonly rawBreakStatus?: string;
    }
  | {
      readonly ok: false;
      readonly status: 'error';
      readonly code: AdErrorCode;
      readonly message: string;
      readonly rawErrCode?: number;
    };

/** 本地持久化配额快照（写入 shared-core meta 或 localStorage） */
export interface AdQuotaSnapshot {
  readonly dayKey: string; // e.g. '2026-12-27'
  readonly usedTotal: number;
  readonly usedByPlacement: Record<AdPlacementId, number>;
  readonly lastCompletedAtMs: number;
  readonly lastCompletedByPlacement: Partial<Record<AdPlacementId, number>>;
}

/** 统一广告适配器核心接口 */
export interface AdAdapter {
  readonly platform: AdPlatform;
  getState(placementId?: AdPlacementId): AdAdapterState;
  /** 在首屏可交互后空闲期预热；不得阻塞渲染线程 */
  warmup(placementIds?: readonly AdPlacementId[]): Promise<void>;
  /** 查询当前是否已就绪可展示 */
  isReady(placementId: AdPlacementId): boolean;
  /** 主动展示激励视频（调用前建议经 AdPlacementController 过锁与配额） */
  showRewarded(req: AdShowRequest): Promise<AdShowOutcome>;
  /** 清理监听器与定时器 */
  dispose(): void;
}

export interface AdAnalyticsSink {
  emit(event: AdAnalyticsEvent): void;
}
```

### 3.2 防连点锁与配额守卫控制器（纯逻辑）

```ts
// packages/ad-adapter/src/ad-controller.ts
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
    const globalRemain = Math.ceil(
      (quota.lastCompletedAtMs + AD_GLOBAL_POLICY.minInterAdIntervalSeconds * 1000 - now) / 1000,
    );
    const localLast = quota.lastCompletedByPlacement[placementId] ?? 0;
    const localRemain = Math.ceil((localLast + rule.cooldownSeconds * 1000 - now) / 1000);
    const remain = Math.max(globalRemain, localRemain, 0);
    if (remain > 0) return { allowed: false, reason: 'E_AD_COOLDOWN', remainingCooldownSeconds: remain };
    return { allowed: true };
  }

  /** 防连点 + single-flight 互斥锁 + 自动埋点 + 自动暂停/恢复兜底 */
  async requestRewarded(req: AdShowRequest, sessionElapsedSeconds: number): Promise<AdShowOutcome> {
    const now = this.nowMs();
    if (this.inFlight || now - this.lastClickAtMs < AD_GLOBAL_POLICY.clickDebounceMs) {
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
      clickToReadyMs: 0,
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
        hooks: {
          ...req.hooks,
          onResumeFromAd: safeResume,
        },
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
          rawErrCode: outcome.rawErrCode,
          rawBreakStatus: outcome.rawBreakStatus,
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
```

### 3.3 `MockAdAdapter`（开发期 3 秒模拟器）

```ts
// packages/ad-adapter/src/mock-ad-adapter.ts
export type MockAdScenario = 'viewed' | 'dismissed' | 'no_fill' | 'error';

export interface MockAdOptions {
  readonly durationMs?: number;       // 默认 3000ms
  readonly scenario?: MockAdScenario; // 默认 'viewed'
}

export class MockAdAdapter implements AdAdapter {
  readonly platform: AdPlatform = 'mock';
  private state: AdAdapterState = 'ready';
  private scenario: MockAdScenario;
  private readonly durationMs: number;
  private activeTimer: ReturnType<typeof setInterval> | null = null;
  private cancelled = false;

  constructor(opts: MockAdOptions = {}) {
    this.durationMs = opts.durationMs ?? 3000;
    this.scenario = opts.scenario ?? 'viewed';
  }

  /** 供开发期调试面板与 Playwright/QA 脚本注入边界用例 */
  setScenario(scenario: MockAdScenario): void {
    this.scenario = scenario;
  }

  getState(): AdAdapterState {
    return this.state;
  }

  async warmup(): Promise<void> {
    this.state = 'ready';
  }

  isReady(): boolean {
    return this.state === 'ready' && this.scenario !== 'no_fill';
  }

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
      const tick = (): void => {
        const elapsed = Date.now() - startMs;
        const progress = Math.min(1, elapsed / this.durationMs);
        req.hooks.onMockProgress?.(progress, Math.max(0, this.durationMs - elapsed));
        if (this.cancelled || elapsed >= this.durationMs) {
          if (this.activeTimer !== null) clearInterval(this.activeTimer);
          this.activeTimer = null;
          resolve();
        }
      };
      tick();
      this.activeTimer = setInterval(tick, 100);
    });

    this.state = 'ready';
    req.hooks.onResumeFromAd();
    const watchDurationMs = Date.now() - startMs;

    if (this.scenario === 'dismissed' || this.cancelled) {
      return { ok: false, status: 'dismissed', code: 'E_AD_DISMISSED', watchDurationMs };
    }

    const customDataJson = JSON.stringify({
      claimId: req.claimId,
      shopId: req.shopId,
      actorId: req.actorId,
      placementId: req.placementId,
    });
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
        customDataJson,
      },
    };
  }

  cancelMock(): void {
    this.cancelled = true;
  }

  dispose(): void {
    this.cancelled = true;
    if (this.activeTimer !== null) clearInterval(this.activeTimer);
    this.activeTimer = null;
    this.state = 'disabled';
  }
}
```

### 3.4 三端真实适配器存根（`WeChat` / `Douyin` / `Web`）

```ts
// packages/ad-adapter/src/platform-stubs.ts
export interface MiniGameVideoAdLike {
  load(): Promise<void>;
  show(): Promise<void>;
  onLoad(cb: () => void): void;
  onError(cb: (err: { errCode?: number | string; errMsg?: string }) => void): void;
  onClose(cb: (res?: { isEnded?: boolean }) => void): void;
  offLoad?(cb: () => void): void;
  offError?(cb: (err: { errCode?: number | string; errMsg?: string }) => void): void;
  offClose?(cb: (res?: { isEnded?: boolean }) => void): void;
  setServerSideVerificationData?(data: string): void;
  destroy?(): void;
}

/** 微信小游戏适配器存根（单例 + 3.10.3+ SSV 透传 + 1004 优雅降级） */
export class WeChatAdAdapter implements AdAdapter {
  readonly platform: AdPlatform = 'wechat';
  private ad: MiniGameVideoAdLike | null = null;
  private state: AdAdapterState = 'idle';

  constructor(private readonly adUnitId: string) {}

  getState(): AdAdapterState { return this.state; }
  isReady(): boolean { return this.state === 'ready'; }

  async warmup(): Promise<void> {
    // Stage 6+ 接入 wx.createRewardedVideoAd({ adUnitId: this.adUnitId }) 并绑定单例 onLoad/onError
    this.state = this.ad ? 'ready' : 'idle';
  }

  async showRewarded(req: AdShowRequest): Promise<AdShowOutcome> {
    if (!this.ad) {
      return { ok: false, status: 'no_fill', code: 'E_AD_NO_FILL', reason: 'not_ready' };
    }
    const customDataJson = JSON.stringify({ claimId: req.claimId, shopId: req.shopId, placementId: req.placementId });
    this.ad.setServerSideVerificationData?.(customDataJson);
    // 生产实现要点：
    // 1. req.hooks.onPauseForAd();
    // 2. try show() -> catch => 仅手动 load().then(() => show()) 一次；仍失败映射 errCode === 1004 => 'platform_no_fill'
    // 3. 在 onClose(res) 中以 Boolean(res?.isEnded) 判定 viewed / dismissed，并解绑本次临时回调防重复发奖
    // 4. req.hooks.onResumeFromAd();
    return { ok: false, status: 'no_fill', code: 'E_AD_NO_FILL', reason: 'not_ready' };
  }

  dispose(): void {
    this.ad?.destroy?.();
    this.ad = null;
    this.state = 'disabled';
  }
}

/** 抖音小游戏适配器存根（默认 multiton: false + Number(errCode) 归一化） */
export class DouyinAdAdapter implements AdAdapter {
  readonly platform: AdPlatform = 'douyin';
  private ad: MiniGameVideoAdLike | null = null;
  private state: AdAdapterState = 'idle';

  constructor(private readonly adUnitId: string) {}

  getState(): AdAdapterState { return this.state; }
  isReady(): boolean { return this.state === 'ready'; }

  async warmup(): Promise<void> {
    // Stage 6+ 接入 tt.createRewardedVideoAd({ adUnitId: this.adUnitId, multiton: false })
    this.state = this.ad ? 'ready' : 'idle';
  }

  async showRewarded(_req: AdShowRequest): Promise<AdShowOutcome> {
    if (!this.ad) {
      return { ok: false, status: 'no_fill', code: 'E_AD_NO_FILL', reason: 'not_ready' };
    }
    // 生产实现要点：const code = Number(err.errCode); code === 1004 => 'frequency_capped' | 'platform_no_fill'
    return { ok: false, status: 'no_fill', code: 'E_AD_NO_FILL', reason: 'not_ready' };
  }

  dispose(): void {
    this.ad?.destroy?.();
    this.ad = null;
    this.state = 'disabled';
  }
}

/** Web H5 (Google AdSense H5 Games Ads Ad Placement API) 适配器存根 */
export class WebAdAdapter implements AdAdapter {
  readonly platform: AdPlatform = 'web';
  private state: AdAdapterState = 'idle';

  constructor(private readonly adBreakFn?: (opts: Record<string, unknown>) => void) {}

  getState(): AdAdapterState { return this.state; }
  isReady(): boolean { return this.state === 'ready' && typeof this.adBreakFn === 'function'; }

  async warmup(): Promise<void> {
    this.state = typeof this.adBreakFn === 'function' ? 'ready' : 'idle';
  }

  async showRewarded(req: AdShowRequest): Promise<AdShowOutcome> {
    if (typeof this.adBreakFn !== 'function') {
      return { ok: false, status: 'no_fill', code: 'E_AD_NO_FILL', reason: 'not_ready' };
    }
    // 生产实现要点：调用 adBreak({
    //   type: 'reward', name: req.placementId,
    //   beforeAd: () => req.hooks.onPauseForAd(),
    //   afterAd: () => req.hooks.onResumeFromAd(),
    //   beforeReward: (showAdFn) => showAdFn(), // 仅在玩家点击纸签后进入此方法
    //   adViewed: () => markViewed(),
    //   adDismissed: () => markDismissed(),
    //   adBreakDone: (info) => resolveByBreakStatus(info.breakStatus), // 统一收口恢复与降级
    // })
    return { ok: false, status: 'no_fill', code: 'E_AD_NO_FILL', reason: 'no_ad_preloaded' };
  }

  dispose(): void {
    this.state = 'disabled';
  }
}
```

### 3.5 与 `10` 号本地权威内核的发奖对接协议

```ts
// 仅在 outcome.ok === true && outcome.status === 'viewed' 时调用：
// await transport.dispatch({
//   commandId: outcome.claimId,         // 严格幂等：重复回调直接返回 E_DUPLICATE
//   shopId, actorId, clientTimeMs: Date.now(),
//   payload: {
//     type: 'ad.reward.claim',
//     placementId,
//     s2sMeta: outcome.s2sMeta,         // 本期仅记录事件流水；二期校验 serverReceiptToken
//   },
// });
```

---

## 四、推荐工作区隔离参考库（硬指令 #10）

严守 **MIT / Apache-2.0、仅放 `.studio-vendor/`、严禁全局安装** 门禁，精选 2 个高净收益参考库（供 `VENDOR-REGISTRY.md` 审核登记）：

| 编号 | 仓库 | 来源 URL（已核验） | 许可证 | 建议隔离路径 | 用途与净收益 |
| :---: | :--- | :--- | :---: | :--- | :--- |
| V-16-1 | `wechat-miniprogram/minigame-api-typings` | `https://github.com/wechat-miniprogram/minigame-api-typings` | **MIT** | `.studio-vendor/tools/minigame-api-typings/` | 官方微信小游戏完整 TS 类型定义（覆盖 `wx.createRewardedVideoAd` 与回调签名），消除 `WeChatAdAdapter` 手写 `any` 误差 |
| V-16-2 | `azerion/h5-platform-wrapper` | `https://github.com/azerion/h5-platform-wrapper` | **MIT** | `.studio-vendor/refs/h5-platform-wrapper/` | 多 H5 平台与广告 SDK 统一封装架构只读参考，核对生命周期暂停/恢复与无填充回退模式 |

> **说明**：Google Ad Placement API 无官方独立 npm 运行时包，直接在 `packages/ad-adapter/src/adbreak.d.ts` 中维护 `< 60 行` 极简类型声明即可，无需引入多余依赖。

---

## 五、自检清单（`AI-FREE-UI-LAW` 四问 + 红线核对）

1. **像左岸精品店纸签还是 SaaS 后台？** 4 个入口均为暖纸墨情境纸签（配单据/请柬/小票/印花抽屉），无悬浮红包与大红角标。
2. **中央 ≥ 75% 视野？** 常态 0 个常驻广告控件；触发时仅在原有抽屉/小票内原地出现，不额外占屏。
3. **阴影/圆角/Emoji？** 零 Emoji，统一 Phosphor 16px SVG、`4/8px` 圆角、`#19493F` / `#C5A46B` 克制点缀。
4. **`tabular-nums` 与 390×844 竖屏？** 冷却倒计时与日结加签金额全部等宽数字对齐，无强制横幅挤压底部安全区。
5. **硬指令 #14 & #10 合规？** 0 强制插屏、0 底部横幅、100% 主动触发、前 3 分钟静默；2 个参考库均 MIT 且仅限工作区隔离。

---

## 六、核验来源

- [CHARTER.md](file:///E:/huajian-boutique/studio/CHARTER.md)（硬指令 #1 / #10 / #14）
- [AI-FREE-UI-LAW.md](file:///E:/huajian-boutique/studio/AI-FREE-UI-LAW.md)（暖纸墨、翡翠绿/拉丝黄铜、克制 HUD、零 Emoji）
- [10-local-core.md](file:///E:/huajian-boutique/studio/research/10-local-core.md)（`CommandEnvelope`、`commandId` 幂等、`TransportAdapter`、`Valibot v1`、基础经济基线）
- [VENDOR-REGISTRY.md](file:///E:/huajian-boutique/studio/VENDOR-REGISTRY.md)（隔离登记门禁）
- **微信小游戏官方开发者文档**（`search_web` 核验）：`wx.createRewardedVideoAd` 单例预加载、错误码 `1000–1007`、`3.7.7+` 1004 兜底、`3.10.3+` `setServerSideVerificationData` 与 S2S `sha256` 签名校验（`developers.weixin.qq.com`）
- **抖音小游戏开放平台文档**（`search_web` 核验）：`tt.createRewardedVideoAd`、`multiton` 参数、`onClose`/`onError`、`1004` 频控与跨端类型差异（`developer.open-douyin.com`）
- **Google AdSense H5 Games Ads / Ad Placement API 文档**（`search_web` 核验）：`adBreak({ type: 'reward' })` 回调契约、`breakStatus` 枚举、`data-ad-frequency-hint`、`ads.txt` 与无填充兜底（`developers.google.com/ad-placement`）
- **GitHub MIT 参考库核验**：`wechat-miniprogram/minigame-api-typings`、`azerion/h5-platform-wrapper`
