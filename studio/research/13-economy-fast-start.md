# 13 号岗位调研与设计：前 15 分钟极速爽感曲线与 1F 经济平衡模型

- **岗位**：13 号员工 · 数值经济与前期快节奏策划（`13-economy-pacing`）
- **分支 / 阶段**：`rebuild/fleur-v2` · Stage 1 扩编专项（执行 [CHARTER.md](../CHARTER.md) 硬指令 #14 / #10）
- **协同对齐**：
  - 接 [01-core-and-benchmark.md](01-core-and-benchmark.md)：16 款高精实模 SKU、`cash` + `fame` 双货币、试衣展示台 2.8s 高光时刻
  - 接 [02b-boutique-visual-merchandising.md](02b-boutique-visual-merchandising.md)：家具占地 ≤ `12%`（实测 `11.3%`）、留白 ≥ `65%`、单杆 `8–12 件 / 1.86 m`、Rule of Three
  - 接 [10-local-core.md](10-local-core.md)：纯本地 Decider 内核、`Valibot v1` + Standard Schema v1、幂等 `commandId`、单文件 `< 400 行`
  - 对接 `16` 号（广告商业化）：4 个 100% 主动触发激励视频入口（0 插屏、0 横幅）

> **与旧文档口径对齐声明**：`01` 号草案原写 `staffUnlockDay: 2`；按老板最新硬指令 #14（「**12 分钟首名店员与新陈列**」），本报告将首名店员解锁前移至 **Day 1 第 7–10 分钟**（首日免日薪，Day 2 起按 `¥90/日` 计薪）。`initialCash: 1200` / `dayRent: 60` 取代旧 `m43/PRD-V2.1` 的 `880` / `80` 基准（已在 Schema 中单源收口）。

---

## 一、2025–2026 时尚/店铺经营手游前 15 分钟节奏调研

经 `search_web` 核验 2025–2026 移动经营 / Cozy Shop Sim 赛道 FTUE 与首局留存最佳实践（来源见文末）：

| 维度 | 2025–2026 行业已验证基准 | 对《FLEUR》1F 的硬落地 |
|---|---|---|
| **0–3 分钟首胜窗口** | 严禁登录墙、长剧情与表单建店；冷开场直接进入"高审美需求"微场景，**180 秒内完成首笔正向成交与情绪反馈**（"show, don't tell"）。 | 开局店内已半满陈列（`11.3%` 占地，非寒酸空仓），地面微光直指拱架与首位客人，**90–120 秒内完成首单收银"滴"声 + 点赞**。 |
| **3–7 分钟核心创造钩子** | 用一次低阻力、高反馈的创意表达兑现商店主题承诺（时尚品类优于纯搬箱超市的核心王牌）。 | 第 2–5 分钟解锁阳光设计台，**首件空白高定坯衣免费**，玩家手绘 **600 点签名印花** 后以 `1.65×–1.95×` 溢价售出，体验第一次现金跳涨。 |
| **7–12 分钟自动化与扩张拐点** | 重复劳作产生疲惫前引入首位 NPC 协助，并立刻用赚到的现金做一次**肉眼可见的空间扩张**（"打工 → 主理"跃迁）。 | 第 7–11 分钟签约首名店员 `Claire`（分担理货/收银）并解锁新陈列（右前双面成衣架或珠宝展柜升级）。 |
| **12–15 分钟高潮与退场钩子** | 引入小型目标高峰（VIP 到店/限时挑战）与远期悬念（2F/时装周门扉），并在自然打烊点给足正向奖励，契合移动单局节奏。 | 第 12–15 分钟迎来首位具名 VIP **`Sophia`** 成套采购，随后进入 **Day 1 打烊小票**，顺手透出 `2F 礼服沙龙` 悬念。 |
| **激励视频（RV）首次露出红线** | **前 3–5 分钟绝对零广告曝光、零失败惩罚广告**；首次自然露出落在首轮核心循环完成后的 **5–7 分钟**；**首局（Session 1）激励入口提示控制在 1–2 次主动克制曝光**，按钮须明写确切收益（行业健康选择率 `≥ 15%`）。 | 4 个静奢纸签入口全部 100% 主动触发；前 5 分钟完全隐藏；第 5–15 分钟仅在自然节点温和浮现（零弹窗拦路、零强插）。 |

---

## 二、0–15 分钟新号极速爽感曲线（逐分钟节点表）

> **经济仿真核验前提**：初始 `cash = ¥1,200`、`fame = 0`；开局预置在架样品 10 件（不扣初始现金），首张设计台空白香槟裙坯衣免费赠送。

| 时间窗 | 阶段 | 玩家关键动作与系统事件 | 预期现金流 (`¥`) | 累计资金 (`¥`) | 口碑 (`★`) | 对接 `16` 号激励广告自然节点 |
|---|---|---|---:|---:|---:|---|
| **0:00–0:40** | 冷开场入戏 | 首帧直入 1F 左岸晴光空间（零注册表单）；准星轻扫中岛 Rule of Three 与北墙拱架 | `—` | `1,200` | `0` | 🚫 禁露（保护沉浸） |
| **0:40–2:00** | **首单成交** | 迎接第 1 位顾客，推荐/补挂 `象牙真丝衬衫`，试衣台 2.8s 柔光展示 → 扫码"滴"+一键收款（含呼吸溢价 `×1.18`） | `+248` | **`1,448`** | **`2`** | 🚫 禁露 |
| **2:00–3:30** | 创意手绘唤醒 | 解锁 `墨绿真丝方巾`；被阳光引向东窗设计台，领取**首件免费空白坯衣**，完成 `≥ 600` 点手绘签名印花（`< 2 KB` 矢量串） | `0`（免坯） | `1,448` | `2` | 🚫 禁露（保持创作专注） |
| **3:30–5:00** | **签名款溢价爆单** | 将签名款 `香槟缎面长裙` 挂上中岛主位；第 2 位顾客试衣高光点赞 → **签名溢价 `×1.90` × 呼吸溢价 `×1.20` 成交** | **`+935`** | **`2,383`** | **`5`** | 节点 ④ 首露门槛就绪（仅在玩家下次打开设计台模板页时静默可见 **「解锁限定高定印花模板」** 纸签） |
| **5:00–6:30** | 补货微循环 | 顺手成交 1 单 `墨绿暗纹衬衣`（`+283`），随后在补货台一键补齐缺货 3 件（`-340`，正常配送 `25s`） | `-57` | `2,326` | `6` | 节点 ① **「加急补货」** 纸签首次在补货等待条旁静默可用（免等待立即上货，零强制弹窗） |
| **6:30–8:30** | **雇佣首名店员** | 口碑达 `6 ★` 解锁店员招募，签约首名店员 **`Claire`**（一次性入职费 `¥320`，Day 1 免日薪，立即自动分担理货与收银队列） | `-320` | `2,006` | `6` | — |
| **8:30–11:00** | **解锁新陈列** | 花费 **`¥480`** 解锁/启用新陈列位（**右前双面成衣架**，含 2 款免费陈列挂样），保持全店 `11.3%` 占地红线；店员自动成交 1 单 + 玩家完成 1 单配饰 | `+540` / `-480` | `2,066` | `9` | — |
| **11:00–12:00** | VIP 前奏与陈列微调 | 提示「口碑近 `10 ★`，名流常客即将光临」，玩家可调整中岛 Rule of Three 凑满呼吸度 `B ≥ 95` | `+250` | `2,316` | `10` | 节点 ② **「邀请名流 VIP」** 纸签在橱窗邀请函处自然解锁（可提前召来下一位 VIP，非刚需） |
| **12:00–14:00** | **首位具名 VIP 到店** | **`Sophia`** 推门入店，2–3 句精致对话 + 手写委托明信片（静奢晚宴两件套：`燕麦羊绒大衣` + `淡水珍珠锁骨链`），触发成套搭配加成 **`×1.15`** × 呼吸溢价 **`×1.20`**（若玩家未进货大衣，店前预置 1 件限时委托调拨样衣防卡死） | **`+1,132`**（扣样衣调拨 `-220`） | **`3,228`** | **`14`** | — |
| **14:00–15:00** | **首日打烊高潮** | 暮色切换，点击账本进入 **Day 1 烫金日结小票**（总营收 `~¥3,388`、净利 `~¥1,968`、含日租 `-¥60`），同步亮起 `2F 礼服沙龙` 进度条（如 `14 / 30 ★`）与明日高定委托钩子 | `-60`（日租） | **`3,168`**（看广告可达 `~5,136`） | **`14`** | 节点 ③ **「日结翻倍」** 纸签（按 `netProfit` 翻倍，首日上限 `+¥2,000`，单日 1 次） |

### 600 点手绘签名款分层规则（防刷分 & 奖励用心）
- 每个有效连续笔画/色块节点按覆盖弧长与颜色丰富度折算 `strokePoints`（上限封顶 `1000`；防原点连点作弊：单笔最小位移 `≥ 8px` 且至少包含 `2` 种色阶/工具）。
- **轻量纪念签（`100–299` 点）**：售价倍率 `1.15×`，口碑 `+1`
- **定制手稿款（`300–599` 点）**：售价倍率 `1.35×`，口碑 `+2`
- **高定签名款（`≥ 600` 点）**：启用下表专属 `signatureMarkup`（**`1.50×–1.95×`**），口碑 `+3`，可生成 `< 2 KB` 矢量印花串用于异步橱窗展示与未来好友名店街分享。

---

## 三、1F 完整数值表与核心公式

### 3.1 16 个高精实模 SKU 经济数值表（单源对照 `01` 号清单）

> 计算口径：毛利率 `= (basePrice - costPrice) / basePrice`；签名满价 `= round(basePrice × signatureMarkup)`（叠加呼吸度与成套加成为结算价）。补货周期 `restockSec` 指常规补货到达秒数（加急补货广告节点可即时归零）。

| # | `skuId` | 商品名称 | 品类 | 风格标签 | 进货价 (`¥`) | 基准价 (`¥`) | 基础毛利率 | 调价下/上限 (`¥`) | 解锁 (`★`) | 初始 | 签名溢价倍数 | 签名满价 (`¥`) | 常规补货 (`s`) |
|---:|---|---|---|---|---:|---:|---:|---|---:|:---:|---:|---:|---:|
| 1 | `sku_shirt_ivory` | 象牙真丝衬衫 | `shirt` | `quiet_lux` | 95 | 210 | 54.8% | 170 / 265 | 0 | ✅ | `1.65×` | 347 | 22 |
| 2 | `sku_shirt_emerald` | 墨绿暗纹衬衣 | `shirt` | `commute` | 110 | 240 | 54.2% | 195 / 300 | 0 | ✅ | `1.65×` | 396 | 24 |
| 3 | `sku_coat_oat` | 燕麦羊绒大衣 | `coat` | `quiet_lux` | 220 | 490 | 55.1% | 400 / 620 | 4 | — | `1.85×` | 907 | 38 |
| 4 | `sku_coat_charcoal` | 炭灰双排扣风衣 | `coat` | `commute` | 240 | 540 | 55.6% | 440 / 680 | 8 | — | `1.80×` | 972 | 40 |
| 5 | `sku_dress_champagne` | 香槟缎面长裙 | `dress` | `evening` | 185 | 410 | 54.9% | 335 / 520 | 0 | ✅ | `1.90×` | 779 | 32 |
| 6 | `sku_dress_crimson` | 绛红丝绒礼裙 | `dress` | `evening` | 260 | 620 | 58.1% | 510 / 790 | 12 | — | `1.95×` | 1,209 | 45 |
| 7 | `sku_skirt_cream` | 奶白百褶中裙 | `skirt` | `quiet_lux` | 105 | 230 | 54.3% | 185 / 290 | 0 | ✅ | `1.60×` | 368 | 24 |
| 8 | `sku_skirt_caramel` | 焦糖皮革A字裙 | `skirt` | `vintage` | 135 | 300 | 55.0% | 245 / 380 | 6 | — | `1.65×` | 495 | 28 |
| 9 | `sku_bag_midnight` | 午夜蓝托特包 | `bag` | `commute` | 195 | 440 | 55.7% | 360 / 550 | 6 | — | `1.75×` | 770 | 34 |
| 10 | `sku_bag_brown` | 暖棕法棍包 | `bag` | `vintage` | 170 | 390 | 56.4% | 315 / 490 | 10 | — | `1.75×` | 683 | 32 |
| 11 | `sku_shoe_nude` | 裸色漆皮高跟 | `shoe` | `evening` | 130 | 290 | 55.2% | 235 / 365 | 0 | ✅ | `1.55×` | 450 | 28 |
| 12 | `sku_shoe_ivory` | 米白乐福鞋 | `shoe` | `commute` | 120 | 265 | 54.7% | 215 / 335 | 4 | — | `1.55×` | 411 | 26 |
| 13 | `sku_jewelry_pearl` | 淡水珍珠锁骨链 | `jewelry` | `quiet_lux` | 140 | 330 | 57.6% | 270 / 420 | 0 | ✅ | `1.50×` | 495 | 30 |
| 14 | `sku_jewelry_brass` | 复古黄铜耳坠 | `jewelry` | `vintage` | 90 | 215 | 58.1% | 175 / 270 | 5 | — | `1.50×` | 323 | 22 |
| 15 | `sku_acc_scarf` | 墨绿真丝方巾 | `accessories` | `accent` | 65 | 155 | 58.1% | 125 / 195 | 2 | — | `1.85×` | 287 | 18 |
| 16 | `sku_acc_sunglasses` | 玳瑁宽檐墨镜 | `accessories` | `accent` | 85 | 200 | 57.5% | 160 / 255 | 5 | — | `1.50×` | 300 | 20 |

### 3.2 「陈列呼吸度溢价」公式（定量奖励 `02b`，消灭“塞满仓库”动机）

定义 1F 可用净面积 `usableAreaM2 = 132`、家具总占地比 $r_f = \text{occupiedAreaM2} / 132$、留白负空间比 $r_w$、每条挂杆单米密度 $\rho_i = \text{skuCount}_i / \text{rodLengthM}_i$、入口减压区净空标记 $e \in \{0, 1\}$（`X ∈ [-2,2], Z ∈ [2.5,4.9]` 无遮挡）、中岛 Rule of Three 标记 $t \in [0, 1]$（中岛恰好陈列 `3` 件）。

**1) 呼吸度评分** $B \in [0, 100]$：
$$B = \text{clamp}_{0}^{100}\Big( 35 \cdot S_{\text{space}}(r_w, r_f) + 35 \cdot \overline{S_{\text{rack}}}(\rho_i) + 15 \cdot e + 15 \cdot t \Big)$$

- 空间留白分：
$$S_{\text{space}}(r_w, r_f) = \begin{cases} 1.0, & r_w \ge 0.65 \land r_f \le 0.12 \\ \max\big(0,\; 1 - 4.0\cdot\max(0,\; 0.65 - r_w) - 5.0\cdot\max(0,\; r_f - 0.12)\big), & \text{otherwise} \end{cases}$$

- 挂杆密度分（`1.86 m` 拱架挂 `8–12` 件落在黄金区 `4.3–6.5 件/米`）：
$$S_{\text{rack}}(\rho) = \begin{cases} 0.70 + 0.30\cdot\frac{\rho}{4.0}, & 0 < \rho < 4.0 \quad (\text{过空偏冷}) \\ 1.00, & 4.0 \le \rho \le 7.0 \quad (\text{静奢黄金区}) \\ \max\big(0.20,\; 1.00 - 0.16\cdot(\rho - 7.0)\big), & \rho > 7.0 \quad (\text{拥挤扣分}) \end{cases}$$

**2) 成交价格倍率与 VIP 权重**：
$$M_{\text{breath}}(B) = \begin{cases} 1.00 + 0.25 \cdot \frac{B - 70}{30}, & B \ge 70 \quad (\text{静奢溢价 } +0\% \sim +25\%) \\ 0.85 + 0.15 \cdot \frac{B}{70}, & B < 70 \quad (\text{压抑折价 } -15\% \sim 0\%) \end{cases}$$

$$W_{\text{VIP}}(B) = \begin{cases} 1.35, & B \ge 90 \\ 1.15, & 75 \le B < 90 \\ 1.00, & 60 \le B < 75 \\ 0.50, & B < 60 \quad (\text{仓库感劝退高客单 VIP}) \end{cases}$$

**3) 最终单件成交公式**（纯函数，入 `10-local-core`）：
$$\text{FinalPrice} = \text{round}\Big(\text{listedPrice} \times M_{\text{signature}}(\text{pts}) \times M_{\text{breath}}(B) \times M_{\text{pairing}}\Big)$$
其中成套搭配倍率 $M_{\text{pairing}} = 1.15$（命中 2+ 件互补单品且经试衣台展示），默认 `1.00`。

**反“塞满仓库”数值验证**：
| 策略对照 | 单杆件数 (`1.86 m`) | 密度 $\rho$ | 预估呼吸分 $B$ | 价格倍率 $M_{\text{breath}}$ | 衬衫实收毛利 (`cost ¥95`) | VIP 概率倍率 |
|---|---:|---:|---:|---:|---:|---:|
| **静奢精选（推荐）** | **9 件** | `4.8` | **`96`** | **`1.22×`** | **`¥161`（毛利率 `62.9%`）** | **`1.35×`** |
| 塞爆仓库（反例） | 19 件 | `10.2` | `58` | `0.97×` | `¥109`（毛利率 `53.4%`） | `0.50×` |

→ **单件利润差距达 `+47.7%`** 且高客单 VIP 概率差 **`2.7×`**，玩家靠"留白与精选"永远比"塞满"更赚钱！

### 3.3 店员工资、接待效率与补货周期

| 岗位 / 档位 | 入职费 (`¥`) | 日薪 (`¥/日`) | 解锁条件 | 自动理货效率 | 收银接待效率 | 客户排队忍耐加成 |
|---|---:|---:|---|---|---|---|
| **玩家亲手（基准）** | — | — | 初始 | 1 次/动作（`1.2s`） | 扫码+装袋 `2.2s` | 基准 `45s` |
| **首名店员 `Claire`（全能初级）** | **`320`** | **`90`**（Day 1 免） | `fame ≥ 6`（约第 7–8m） | 每 `8s` 自动补挂 1 件 | 每 `4.5s` 自动结账 1 单 | `+15s`（稳态可托底 6–8 人/日） |
| **进阶店员（Lv.2 培训预留）** | `450` | `140` | Day 3 / 2F | 每 `5s` 自动补挂 1 件 | 每 `3.0s` 自动结账 1 单 | `+25s` + 主动迎宾 |

- **补货周期（非惩罚性轻等待）**：配饰/衬衫 `18–24s`、裙/包/鞋 `26–34s`、大衣/礼裙 `38–45s`；单次批量订货取 `max(sku.restockSec) + 2s × max(0, batchQty - 1)`，上限封顶 `75s`；`expedite_restock` 激励视频节点可将该单剩余时间置为 `0`。

### 3.4 防破产软底线（永不死档 4 道保护）

1. **零硬 Game Over**：资金永不触发删档或强制重开。
2. **老友寄售兜底事件 `BailoutConsignmentGranted`**：当 `cash < 65`（最便宜 SKU `墨绿真丝方巾` 进货价）且 `sellableStockCount === 0` 且 `inTransitOrders === 0` 时，纯本地内核自动触发巴黎旧友寄售——**免费送达 `2` 件 `象牙真丝衬衫`（零成本）+ `1` 张免费设计台坯布**，玩家 `15s` 内即可回血（零强制看广告）。
3. **新手免罚与租金缓缴**：Day 1–3 不收滞纳金；打烊若 `cash < dayRent (60)`，差额转入 `pendingRentDebt`，后续仅在单日盈利时按最高 **`20%`** 无息温柔抵扣。
4. **负现金动作拦截（对齐 `10-local-core`）**：`cash < 0` 时自动锁住 `hire_staff / unlock_fixture / bulk_restock`，但**永远放行** `sell / style_showcase / paint_signature（免费坯）/ accept_bailout`。

---

## 四、可直喂 `10-local-core` 的 `Valibot v1` 校验骨架

> 可直接拆入 `packages/shared-core/src/config/balance-1f.schema.ts` 与 `balance-1f.data.json`（均 `< 200 行`，兼容 Standard Schema v1 `~standard` 校验）。

```ts
// packages/shared-core/src/config/balance-1f.schema.ts
import * as v from 'valibot';

export const StyleTagSchema = v.picklist([
  'quiet_lux', 'commute', 'evening', 'vintage', 'accent',
]);

export const CategorySchema = v.picklist([
  'shirt', 'coat', 'dress', 'skirt', 'bag', 'shoe', 'jewelry', 'accessories',
]);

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
  rackIdealDensityMin: v.number(), // 4.0 pcs/m
  rackIdealDensityMax: v.number(), // 7.0 pcs/m
  rackPenaltySlope: v.number(),    // 0.16 per pcs/m above 7.0
  bonusThreshold: v.number(),      // 70
  maxBonusMultiplier: v.number(),  // 1.25
  minPenaltyMultiplier: v.number(), // 0.85
  vipMultipliers: v.object({
    elite: v.number(),   // B >= 90 -> 1.35
    curated: v.number(), // B >= 75 -> 1.15
    normal: v.number(),  // B >= 60 -> 1.00
    cluttered: v.number(), // B < 60 -> 0.50
  }),
});

export const AdPlacementSchema = v.picklist([
  'expedite_restock', 'invite_vip', 'double_day_close', 'unlock_couture_print',
]);

export const Balance1FSchema = v.object({
  schemaVersion: v.literal('1.0.0-1f-faststart'),
  currencies: v.tuple([v.literal('cash'), v.literal('fame')]),
  initialCash: v.pipe(v.number(), v.integer(), v.minValue(0)),
  initialFame: v.pipe(v.number(), v.integer(), v.minValue(0)),
  dayRent: v.pipe(v.number(), v.integer(), v.minValue(0)),
  rentGraceDays: v.pipe(v.number(), v.integer(), v.minValue(1)),
  rentDeferralRate: v.pipe(v.number(), v.minValue(0.05), v.maxValue(0.5)),
  signatureTiers: v.object({
    minStrokePoints: v.number(),        // 600 for full couture signature
    firstBlankFree: v.boolean(),        // true (minute 2-5 guarantee)
    maxVectorBytes: v.literal(2048),    // <2 KB vector payload per CHARTER #14
  }),
  staff: v.object({
    firstHireUnlockFame: v.number(),    // 6 (minute 7-8)
    firstHireFee: v.number(),           // 320
    firstDayWageWaived: v.boolean(),    // true
    dailyWage: v.number(),              // 90
    autoRestockSec: v.number(),         // 8.0
    autoCheckoutSec: v.number(),        // 4.5
  }),
  bailoutFloor: v.object({
    triggerCashBelow: v.number(),       // 65
    grantSkuId: v.string(),             // 'sku_shirt_ivory'
    grantQty: v.pipe(v.number(), v.integer(), v.minValue(1)),
    grantFreeBlankCanvas: v.boolean(),  // true
  }),
  breathing: BreathingRuleSchema,
  adPlacements: v.object({
    enabled: v.pipe(v.array(AdPlacementSchema), v.maxLength(4)),
    hideBeforeSec: v.number(),          // 300 (0 ads in first 5 min)
    dayCloseProfitCap: v.number(),      // 2000 (Day 1 cap)
  }),
  negativeCashBlockedActions: v.array(v.string()),
  catalog: v.pipe(v.array(SkuEconomySchema), v.minLength(12), v.maxLength(18)),
});

export type Balance1FConfig = v.InferOutput<typeof Balance1FSchema>;
```

### 对应静态 JSON 骨架（`balance-1f.schema.json` 核心字段快照）

```json
{
  "schemaVersion": "1.0.0-1f-faststart",
  "currencies": ["cash", "fame"],
  "initialCash": 1200,
  "initialFame": 0,
  "dayRent": 60,
  "rentGraceDays": 3,
  "rentDeferralRate": 0.2,
  "signatureTiers": { "minStrokePoints": 600, "firstBlankFree": true, "maxVectorBytes": 2048 },
  "staff": { "firstHireUnlockFame": 6, "firstHireFee": 320, "firstDayWageWaived": true, "dailyWage": 90, "autoRestockSec": 8.0, "autoCheckoutSec": 4.5 },
  "bailoutFloor": { "triggerCashBelow": 65, "grantSkuId": "sku_shirt_ivory", "grantQty": 2, "grantFreeBlankCanvas": true },
  "breathing": {
    "usableAreaM2": 132,
    "maxFootprintRatio": 0.12,
    "minWhitespaceRatio": 0.65,
    "rackIdealDensityMin": 4.0,
    "rackIdealDensityMax": 7.0,
    "rackPenaltySlope": 0.16,
    "bonusThreshold": 70,
    "maxBonusMultiplier": 1.25,
    "minPenaltyMultiplier": 0.85,
    "vipMultipliers": { "elite": 1.35, "curated": 1.15, "normal": 1.0, "cluttered": 0.5 }
  },
  "adPlacements": {
    "enabled": ["expedite_restock", "invite_vip", "double_day_close", "unlock_couture_print"],
    "hideBeforeSec": 300,
    "dayCloseProfitCap": 2000
  },
  "negativeCashBlockedActions": ["hire_staff", "unlock_fixture", "bulk_restock"],
  "catalog": [
    { "skuId": "sku_shirt_ivory", "name": "象牙真丝衬衫", "category": "shirt", "styleTags": ["quiet_lux"], "costPrice": 95, "basePrice": 210, "minPrice": 170, "maxPrice": 265, "unlockFame": 0, "starter": true, "signatureMarkup": 1.65, "restockSec": 22 }
  ]
}
```
*(完整 16 行直接由第 3.1 节表格机械生成写入 `packages/shared-core/src/config/balance-1f.data.json`。)*

---

## 五、硬指令 #10：工作区隔离 GitHub 数值平衡 / 仿真参考（`.studio-vendor/`）

> **严禁全局安装**；如在 Stage 5 引入辅助平衡验证脚本，仅拉取至 `.studio-vendor/` 并在 [VENDOR-REGISTRY.md](../VENDOR-REGISTRY.md) 登记。

| 仓库名 | URL | 许可证（已核验） | 用途与引入建议 |
|---|---|---|---|
| **`soonfx-engine/core`** | https://github.com/soonfx-engine/core | **Apache-2.0** | 零依赖 TypeScript 游戏数值引擎，擅长类型安全公式解析与数值表达式求值；适合作为 1F→5F 经济公式回归测试参考。 |
| **`berkecuhadar/ludograph`** | https://github.com/berkecuhadar/ludograph | **MIT** | TypeScript + React Flow + Zustand 轻量游戏机制与资源流节点图工具；可隔离参考其水龙头/水槽（Faucet/Sink）流向建模可视化思路，替代商业版 Machinations。 |

*(备选：`dandewhurst/simwren`，MIT，TS headless 机器人批量仿真参考，暂不拉入。)*

---

## 六、参考来源（2025–2026 `search_web` 核验）

1. Mobile Fashion Boutique / Shop Management FTUE Pacing Blueprint（0–3m / 3–7m / 7–12m / 12–15m, GameAnalytics / GameDeveloper / AppFollow / MobileGameDoctor 汇总）
2. Cozy Shop Sim / Idle Tycoon Rewarded Video Placement Timing & First-Session Retention（前 3–5 分钟零广告、首轮闭环后 5–7 分钟引入、Session 1 限 1–2 次主动提示、`15%+` 健康选择率；RevenueFlex / Vexillogic / Roblox Monetization Docs）
3. Open-Source TypeScript Game Economy & Formula Engines: `soonfx-engine/core` (Apache-2.0)、`berkecuhadar/ludograph` (MIT)、`dandewhurst/simwren` (MIT)
