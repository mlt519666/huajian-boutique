# 01 号岗位 Stage 1 调研报告：主系统减法与竞品核心循环拆解

- **岗位**：01 号 · 主系统与竞品策划（对标《和平精英》）
- **分支 / 阶段**：`rebuild/fleur-v2` · Stage 1（2026 前沿调研与竞品拆解）
- **调研日期**：2026-12-27
- **输入依据**：
  - 仓库内：[CHARTER.md](../CHARTER.md)、[PRD-V2.1.md](../legacy-refs/PRD-V2.1.md)、[character_manifest.json](../../assets-harvested/characters/character_manifest.json) 与 `assets-harvested/` 资产盘点
  - 外部来源：2025–2026 公开版本公告、开发者说明与 Steam / 社区评测（文末附引用）

> **边界声明**：本期严格执行总指挥硬指令——**服务器暂缓**，聚焦纯本地 1F 左岸静奢精品垂直切片（精选 12–18 款高精实模 SKU），仅预留 `TransportAdapter` / `McpBridgeInterface` 接口接缝。

---

## 一、2025–2026 标杆竞品拆解

### 1.1 《和平精英》（Game for Peace）：进厅效率、第一人称质感与克制 UI

| 维度 | 2025–2026 已验证做法 | 对《FLEUR》1F 垂直切片的直接映射 |
|---|---|---|
| **开局加载与进厅节奏** | 2025 年 9 月“创乐激战”版本起持续重构底层渲染管线与 FPP 机制，2026 年进一步针对地图建筑加载、低帧卡顿（Low 帧）与移动端高帧并发做分层优化，优先保首帧与进厅流畅度。 | **首屏即店面、流式渐进加载**：先渲染 1F 空间壳（`fleur_main_shell_v3.glb`，2.11 MB）与基础光影让玩家 3 秒内可环顾/交互；高精角色与二级服饰分批异步解码，严禁黑屏等待或表单挡门。 |
| **角色展示台正反馈** | 大厅角色与可升级外观使用独立聚光展示位与动态构图；2025.9 重制 FPP 全武器掏出、收起、检视动作与手臂模型细节；2026 修复主页与结算偶现模型丢失，强化外观展示稳定性。 | **店内“展示台时刻”**：玩家手持衣服或给 VIP 试衣时，引入类 FPP 检视的轻阻尼手部动作（基于 `fp_hands_v3.glb`）+ 试衣台柔光聚光灯，把“挂衣/推荐/成套”做成视觉爽点而非表格数值。 |
| **极简 HUD 与动态隐显** | 强化情境化做减法：例如背包界面**可拾取范围内无物品时自动隐藏拾取列表**，优化大厅设置点击音效、血条与淘汰提示层次，减少红点与杂乱弹窗干扰。 | **上下文动态 HUD**：手空时隐藏箱子/放下按钮；未靠近工位不常驻功能栏；主视野常驻信息压缩至极简 3 组（资金/声望、当前微目标 1 行、右上轻量菜单/日历）。 |
| **防误触与高风险二次确认** | 2026 年地铁逃生对高价值装备交易上线详细二次确认，而日常拾取/切枪追求零阻尼直觉响应。 | **快动作零确认、不可逆才确认**：挂架、拿样、扫码一步完成；仅“打烊前放弃未完订单 / 清空布局 / 雇佣日薪支出”保留轻量二次确认。 |

### 1.2 《无限暖暖》（Infinity Nikki）：高光换装、减负演进与衣橱过载教训

| 维度 | 2025–2026 已验证做法与教训 | 对《FLEUR》1F 垂直切片的直接映射 |
|---|---|---|
| **引导跳过与直入核心区** | 2025 年末 2.0 大版本开放新区域（伊赞之土），官方明确允许新/回流玩家跳过部分冗长前置流程，更快触达核心内容，降低前期劝退。 | **废除“十步强制教学锁”与注册建店表单**：取消旧版注册→选墙色→选朝向的开局关卡。首帧直接置身营业前 1F 精品店，用地面微光/橱窗视觉线引导玩家 15 秒内完成第一单。 |
| **1.5 危机后的减负与反 FOMO** | 2025 年 1.5（Bubble Season）因崩溃/初始化死循环、11 件套抬高抽卡成本与活动排期压缩引发强烈反弹；后续版本至 2026 年底 3.0（「昨日之城，明日之声」二周年）持续推进日常合流与开学减负、统一 04:00 重置、把联机与主进度解耦。 | **单日短闭环、零打卡焦虑**：不设强制体力/倒计时逼氪；单人纯本地也能完整体验 1F 经营与搭配高光。把“每日目标”压缩为 **3 条轻目标**，自然发生即顺手完成，绝不造“红点上班感”。 |
| **衣橱过载与标签检索痛点** | 社区长期高频痛点：换装品类持续膨胀后，缺乏清晰分类与筛选导致衣橱拥挤、搭配效率下降；后续重点迭代拍照/旋转/姿势/自定义装扮等直观反馈工具。 | **先精后多（12–18 SKU 上限）**：1F 垂直切片绝不硬塞 280 款；每件商品必须具备一眼可辨的轮廓与面料差异，配齐简短语义标签（如“通勤 / 晚宴 / 静奢 / 撞色”），而非冷冰冰编号。 |
| **画质与移动端帧率博弈** | UE5 大世界持续承受移动端发热/加载压力，2025–2026 通过持续图形优化（如移动端高帧解锁、PS5 60fps 档位）平衡表现力与可用性。 | **移动端 64 MB 单层 VRAM 红线优先**：精品质感靠布光、材质粗糙度对比与构图，不靠堆多边形与 4K 贴图；超标 GLB（如 10 MB 店员、4.78 MB 衬衫）入包前必须压制。 |

### 1.3 模拟经营赛道：砍掉 ERP 臃肿、保高留存的真逻辑

综合 2025–2026 年《Supermarket Simulator》1.0（2025-06-19 Steam 正式版，优化 VRAM/CPU、光照与模型并新增线上订单/配送以打破纯站桩收银单调）、《Fashion Dreamer》与《TCG Card Shop Simulator》等案例，高留存模拟经营的共性只有三条：

1. **原子级微循环必须自带物理爽感（3 秒上手、30 秒正反馈）**
   - 《Supermarket Simulator》1.0 证明：玩家沉迷的不是“财务报表”，而是“拆箱 → 补满货架的整洁感 → 扫码滴声 → 现金跳涨”的即时闭环，以及“再来一天（One More Day）”的打烊复盘节点。
   - **关键拐点**：前期靠亲手操作的秩序感留人；当重复劳动开始疲惫时，引入 1 名 NPC 自动分担，完成“打工 → 主理”的第一次跃迁。
2. **用“审美肯定”替代“硬数值卡点”**
   - 《Fashion Dreamer》砍掉传统换装比美的数值门槛，用“搭配 → 即时点赞（Like）/ 声望”直给多巴胺。服装店模拟天然比超市多一张王牌——**衣服被顾客穿在身上变好看、被夸奖、被买走**的情绪价值。
3. **极简货币与可见扩张**
   - 避免多套货币（金币/钻石/体力/面料/积分/亲密度/补贴）分散注意力。高留存切片只保留 **2 种货币**：`现金 ¥`（驱动周转与解锁）+ `口碑 ★`（驱动客流品质与陈列档次），让每一次赚到钱都能立刻在 3D 店铺里看到变化。

---

## 二、犀利批判：旧版 `PRD-V2.1` / `m43` 的三大系统病灶

### 病灶 1：25 面板 ERP 臃肿 —— 把“浪漫时尚主理人”做成了“连锁服装 ERP 会计”
- **证据（见 `PRD-V2.1.md`）**：同时塞入 15 家批发商、4 类进货账本（常规/面料/尾货/原创复产）、S/M/L 分码与 150 秒定价锁、12 名员工×6 岗位×10 级培训、B1+1F–7F 八层扩建、3 家分店跨店调货（8 笔在途锁）、4 人好友邀请联机、退换货售后、VIP 积分、自愿广告回执。
- **后果**：
  - 核心情绪价值完全被表格、确认弹框、状态机异常码（`E_IRREVERSIBLE` / `E_STYLE_USED` / `E_PERMISSION`）淹没。
  - 在手机端 390×844 竖屏下，25 个面板形成重度层级嵌套，玩家 70% 时间在点菜单而非看店、看衣服、看顾客。
  - **最致命的节奏错误**：旧版“十步跟练”竟然**止于上架和打开经营面板**，连首笔收款与打烊小票都没有闭环——玩家还没听到第一声收银“滴”，就已经被迫看账本了。

### 病灶 2：42 篇图文说明书 —— 用百科全书掩盖交互自明性的彻底失败
- **证据（见 `PRD-V2.1.md` 附录）**：`manual.html` 高达 4 大类、42 篇图文说明书，还专门做了现金找零模拟练习与图解缩放暂停。
- **后果**：
  - 好的第一人称 3D 手游（如《和平精英》或《Supermarket Simulator》1.0）靠**空间地标、物品轮廓高亮、声效与 1 行微提示**在 30 秒内教会核心操作。
  - 42 篇说明书本质上是“系统复杂到研发自己都解释不清”的免责声明：玩家遇到“没扛箱按钮→检查是否满架/未配架/已入库/手上有货/在试衣间留件”等隐式前置条件时，不是去享受经营，而是去查手册排查 Bug 感。
  - 说明书里充斥“别重复点”“退箱只把余货送回”“不要同时按现金找零”这类防御性文案，直接暴露底层交互缺少状态保护与互斥引导。

### 病灶 3：280 SKU + 多维资产一次塞爆 —— 首屏、显存与肉眼辨识度三输
- **证据（见 `PRD-V2.1.md` 与 `assets-harvested/` 实测体积）**：
  - 策划层：基础 6 款 + 扩展 280 款，还要叠加 S/M/L 尺码与多店独立库存；正因款式同质化严重，`PRD-V2.1` 第四章不得不规定“白衬衫与男款、直筒裤与保暖裤、防晒衣与儿童冲锋衣需要靠口袋、绒边或撞色来区分”。
  - 资产层：当前收编包体已出现明显超标样本——`clerk_female_lod1.glb` 达 **10.18 MB**（10,676,408 B）、`cat_shirt.glb` **4.78 MB**、`cat_coat.glb` **3.88 MB**、`customer_female_qipao.glb` **4.50 MB**；同时 `character_manifest.json` 仍标明部分角色处于占位/待替换阶段。
  - 工程红线冲突：若照旧版全量挂载，直接击穿 [CHARTER.md](../CHARTER.md) **移动端单层 VRAM ≤ 64 MB**、**首屏本地 `< 3s`** 与 **同屏 Hero ≤ 3 / Crowd ≤ 14** 三条红线。

---

## 三、1F 垂直切片核心循环：三套有真实分歧的方案

共同约束：**纯本地 1F 左岸静奢空间**（无后端服务器）、**精选 16 款（范围 12–18）高精实模 SKU**、**零 ERP 表单**、**预留 `TransportAdapter` / `McpBridgeInterface` 接口接缝**。

| 对比维度 | 方案 A：极简零售心流派<br>（纯对标《Supermarket》1.0） | 方案 B：高光主理人搭配派<br>（纯对标《无限暖暖》+《Fashion Dreamer》） | 方案 C（推荐）：前店高光 + 极简日营<br>（双齿轮融合方案） |
|---|---|---|---|
| **核心体验锚点** | 拆箱、挂满货架、贴价签、扫码找零的秩序爽感 | 接收顾客场景需求、成套推荐、试衣聚光展示与点赞 | **3 秒进厅见美 + 4 拍轻经营闭环 + 试衣高光时刻** |
| **单日核心循环** | 订货 → 拆箱挂架 → 手动扫码找零 → 盈亏小票 | 顾客点题 → 挑 2–3 件搭配 → 试衣台灯光检视收赞 → 解锁新款 | **补架陈列 → 推荐/试衣高光展示 → 快节奏收银 → 小票+1决策** |
| **开局 0–60 秒** | 门口堆满纸箱，亲手把 12 件挂上空架 | 直接面对首位 VIP 顾客，30 秒完成首套高光换装 | 首帧已陈列半满（有美感、不寒酸），30 秒完成「挂 1 件→推荐试衣→首单收款」 |
| **库存与尺码** | 单一数量（取消 S/M/L 细分，保留缺货预警） | 近乎无限衣橱（取消进货库存压力） | **轻量数量库存（单 SKU 无分码，补货 1 键直达）** |
| **NPC / 自动化** | 无员工（纯手工验证） | 无员工（纯搭配验证） | **Day 1 纯手工；Day 2 解锁 1 名高精店员（分担理货/收银）** |
| **SKU 规模** | 12 款基础高频款 | 18 款强视觉高定款 | **16 款（8 大现有精模品类 × 2 套高区分材质/配色变体）** |
| **工位数量** | 4 个（收货区/货架/收银台/电脑） | 3 个（展示架/试衣台/造型镜） | **5 个（门口橱窗牌/补货台/陈列架&岛台/试衣展示台/收银台）** |
| **最大优势** | 逻辑最轻、工期最短、“打工上瘾”稳妥 | 审美冲击力最强、最适合截图传播 | 兼具**经营决策张力**与**对标《和平精英/无限暖暖》的高光质感** |
| **真实代价 / 风险** | 像“换皮超市”，浪费左岸静奢美术与角色脸模 | 失去真实开店周转感，2 天后易沦为单机换装器 | 需要 05/06/08/09 号协同对齐“试衣台镜头切换 + 手持检视 + 收银节奏” |

### 推荐方案：方案 C（前店高光 + 极简日营）

#### 为什么选方案 C？
1. **最大化复用已收编资产**：`fleur_main_shell_v3.glb` + 11 组写实店装道具 + `fp_hands_v3.glb` + `customer_female_qipao.glb` 只有在“既能陈列走店、又能近景试衣展示”的循环里才不浪费。
2. **补齐旧版最痛断层**：用 **30 秒首单闭环** 取代旧版“止于上架看账本”的十步跟练；用 **试衣展示台 3 秒聚光检视** 接住《和平精英》大厅角色展示位和《无限暖暖》穿搭正反馈。
3. **严格为未来留缝、本期做减法**：砍掉 S/M/L 尺码矩阵、15 家批发商、7 层扩建、3 家分店、广告强插、42 篇手册与联机同步；全部核心状态收口进纯本地 `packages/shared-core`，通过统一端口接口留待未来接服务器/MCP。

#### 方案 C 1F 精简规则明细
- **2 种货币**：
  - `cash`（现金 `¥`，初始 `¥1200`）：进货、解锁 SKU、Day 2 解锁 1 名店员。
  - `fame`（口碑/点赞 `★`，初始 `0`）：成套推荐命中顾客场景时 +1~3，驱动 VIP 进店与品牌等级（Lv.1–Lv.3）。
- **5 个实体工位**（映射现有 `assets-harvested/fixtures/`）：
  1. `window_poster`（`prop_facade.glb`）— 门口橱窗牌：挂 1 款今日主打，提升对应风格进店概率。
  2. `restock_desk`（`prop_counter.glb` 副台 / 侧区）— 轻量订货与补货台：一屏仅展示可购 SKU 与“一键补满缺货”。
  3. `display_racks`（`prop_arch_rack.glb` / `prop_double_rack.glb` / `prop_island.glb` / `prop_jewelry_case.glb`）— 陈列架与中岛：空架显示虚影轮廓，靠近按 `E`/点击直接补挂，无“先验收再扛箱再错架提示”的三重障碍。
  4. `fitting_stage`（`prop_fitting_room.glb` + `prop_bench.glb` + `prop_chandelier.glb`）— **试衣高光展示台**：顾客需求匹配时切轻推镜展示 2.5–3 秒（柔光、微表情视线、布料高光、轻快“点赞”气泡），玩家可轻滑旋转或一键跳过。
  5. `cashier_desk`（`prop_counter.glb`）— 收银台：极简两步（扫码“滴”声 → 一键确认收款并弹出优雅装袋反馈）；现金找零改为**可选趣味加分项**而非卡死门槛。
- **3 条每日微目标（Daily Pulse，无红点地狱）**：
  - 目标 1（陈列）：上架/补齐任意 `2` 款热销缺货单品
  - 目标 2（审美）：完成 `1` 次顾客风格命中（触发试衣展示台点赞）
  - 目标 3（周转）：当日成交 `5` 笔并完成打烊小票
- **16 款精选高精 SKU 规划（基于现有 8 类 GLB × 2 套高辨识度配色/面料变体，零凑数）**：
  - 上衣 `cat_shirt`（2 款：象牙真丝衬衫 / 墨绿暗纹衬衣）—— *资产红线：须从 4.78 MB 压制至 ≤ 1.2 MB*
  - 外套 `cat_coat`（2 款：燕麦羊绒大衣 / 炭灰双排扣风衣）—— *资产红线：须从 3.88 MB 压制至 ≤ 1.2 MB*
  - 连衣裙 `cat_dress`（2 款：香槟缎面长裙 / 绛红丝绒礼裙）
  - 半裙 `cat_skirt`（2 款：奶白百褶中裙 / 焦糖皮革A字裙）
  - 手袋 `cat_bag`（2 款：午夜蓝托特包 / 暖棕法棍包）
  - 鞋履 `cat_shoe`（2 款：裸色漆皮高跟 / 米白乐福鞋）
  - 珠宝 `cat_jewelry`（2 款：淡水珍珠锁骨链 / 复古黄铜耳坠）
  - 配饰 `cat_accessories`（2 款：墨绿真丝方巾 / 玳瑁宽檐墨镜）

> **说明**：16 款全部采用 `modelGlb` + `materialVariantId`（KTX2/Meshopt 压缩材质覆盖与贴图复用）实现“8 套网格、16 个高辨识精品 SKU”，在保住左岸静奢质感的同时，将服饰类常驻显存压至旧版 280 款方案的零头。

---

## 四、单源配置 JSON Schema 草案（`packages/shared-core`）

以下 Schema（JSON Schema Draft 2020-12）将方案 C 的所有核心数值、SKU、工位、每日目标、本地状态与未来联机/MCP 接口边界收口为**单一事实来源（Single Source of Truth）**，供 Stage 2 辩论与 Stage 5 冻结四大契约直接演化使用。

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://fleur.local/schemas/vertical-slice-1f.v1.json",
  "title": "FLEUR 1F Vertical Slice Single-Source Config",
  "type": "object",
  "additionalProperties": false,
  "required": ["schemaVersion", "mode", "economy", "budget", "fixtures", "catalog", "dailyTargets", "dayCycle", "adapters"],
  "properties": {
    "schemaVersion": { "type": "string", "const": "2.0.0-vs1f" },
    "mode": { "type": "string", "const": "local_only_1f" },
    "economy": {
      "type": "object",
      "additionalProperties": false,
      "required": ["currencies", "initialCash", "initialFame", "dayRent", "staffUnlockDay", "staffDailyWage"],
      "properties": {
        "currencies": {
          "type": "array",
          "const": ["cash", "fame"],
          "items": { "type": "string", "enum": ["cash", "fame"] }
        },
        "initialCash": { "type": "integer", "minimum": 0, "default": 1200 },
        "initialFame": { "type": "integer", "minimum": 0, "default": 0 },
        "dayRent": { "type": "integer", "minimum": 0, "default": 60 },
        "staffUnlockDay": { "type": "integer", "minimum": 2, "default": 2 },
        "staffDailyWage": { "type": "integer", "minimum": 0, "default": 90 }
      }
    },
    "budget": {
      "type": "object",
      "additionalProperties": false,
      "required": ["maxVramMobileMB", "maxVramDesktopMB", "maxActiveHeroes", "maxActiveCrowd", "skuCountMin", "skuCountMax"],
      "properties": {
        "maxVramMobileMB": { "type": "integer", "const": 64 },
        "maxVramDesktopMB": { "type": "integer", "const": 128 },
        "maxActiveHeroes": { "type": "integer", "maximum": 3, "default": 3 },
        "maxActiveCrowd": { "type": "integer", "maximum": 14, "default": 8 },
        "skuCountMin": { "type": "integer", "const": 12 },
        "skuCountMax": { "type": "integer", "const": 18 }
      }
    },
    "fixtures": {
      "type": "array",
      "minItems": 5,
      "maxItems": 8,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["id", "role", "label", "glbPath", "slotCapacity", "interactRadiusM"],
        "properties": {
          "id": { "type": "string", "pattern": "^[a-z0-9_]+$" },
          "role": { "type": "string", "enum": ["window_poster", "restock_desk", "display_rack", "jewelry_case", "fitting_stage", "cashier_desk"] },
          "label": { "type": "string", "maxLength": 16 },
          "glbPath": { "type": "string" },
          "slotCapacity": { "type": "integer", "minimum": 0, "maximum": 8 },
          "interactRadiusM": { "type": "number", "minimum": 0.8, "maximum": 3.5 },
          "acceptedCategories": {
            "type": "array",
            "items": { "type": "string", "enum": ["shirt", "coat", "dress", "skirt", "bag", "shoe", "jewelry", "accessories"] }
          }
        }
      }
    },
    "catalog": {
      "type": "array",
      "minItems": 12,
      "maxItems": 18,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["skuId", "name", "category", "styleTags", "costPrice", "basePrice", "minPrice", "maxPrice", "unlockFame", "starter", "modelGlb", "materialVariantId", "maxGlbBudgetKB"],
        "properties": {
          "skuId": { "type": "string", "pattern": "^sku_[a-z0-9_]+$" },
          "name": { "type": "string", "maxLength": 20 },
          "category": { "type": "string", "enum": ["shirt", "coat", "dress", "skirt", "bag", "shoe", "jewelry", "accessories"] },
          "styleTags": {
            "type": "array",
            "minItems": 1,
            "maxItems": 2,
            "items": { "type": "string", "enum": ["quiet_lux", "commute", "evening", "vintage", "accent"] }
          },
          "costPrice": { "type": "integer", "minimum": 10 },
          "basePrice": { "type": "integer", "minimum": 20 },
          "minPrice": { "type": "integer", "minimum": 15 },
          "maxPrice": { "type": "integer", "minimum": 30 },
          "unlockFame": { "type": "integer", "minimum": 0 },
          "starter": { "type": "boolean" },
          "modelGlb": { "type": "string" },
          "materialVariantId": { "type": "string" },
          "maxGlbBudgetKB": { "type": "integer", "maximum": 1536 },
          "accentHex": { "type": "string", "pattern": "^#[0-9A-Fa-f]{6}$" },
          "pairingSynergyIds": {
            "type": "array",
            "maxItems": 3,
            "items": { "type": "string", "pattern": "^sku_[a-z0-9_]+$" }
          }
        }
      }
    },
    "dailyTargets": {
      "type": "array",
      "minItems": 3,
      "maxItems": 3,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["id", "title", "metric", "goal", "rewardCash", "rewardFame"],
        "properties": {
          "id": { "type": "string" },
          "title": { "type": "string", "maxLength": 24 },
          "metric": { "type": "string", "enum": ["restock_count", "style_match_count", "checkout_count", "showcase_like_count"] },
          "goal": { "type": "integer", "minimum": 1 },
          "rewardCash": { "type": "integer", "minimum": 0 },
          "rewardFame": { "type": "integer", "minimum": 0 }
        }
      }
    },
    "dayCycle": {
      "type": "object",
      "additionalProperties": false,
      "required": ["targetDurationSec", "maxCatchupDtSec", "showcaseDurationMs", "allowOptionalCashChange"],
      "properties": {
        "targetDurationSec": { "type": "integer", "minimum": 120, "maximum": 360, "default": 240 },
        "maxCatchupDtSec": { "type": "number", "maximum": 4.0, "default": 0.25 },
        "showcaseDurationMs": { "type": "integer", "minimum": 1500, "maximum": 4000, "default": 2800 },
        "allowOptionalCashChange": { "type": "boolean", "default": true }
      }
    },
    "adapters": {
      "type": "object",
      "additionalProperties": false,
      "required": ["transportMode", "persistenceKey", "mcpBridgeEnabled"],
      "properties": {
        "transportMode": { "type": "string", "enum": ["local_memory"], "default": "local_memory" },
        "persistenceKey": { "type": "string", "default": "fleur.vs1f.save.v1" },
        "mcpBridgeEnabled": { "type": "boolean", "const": false }
      }
    }
  }
}
```

### 接口接缝约定（为后续联网 / MCP 预留，本期不实现服务端）
- `TransportAdapter`：`loadState()`、`commitCommand(cmd)`、`subscribe(cb)` —— 本期仅实现 `LocalMemoryTransport`（含 `localStorage` 持久化与幂等 `commandId` 防双击）。
- `McpBridgeInterface`：本期仅保留类型签名（只读快照 `getSnapshot()`、可用动作清单 `listActions()`），`mcpBridgeEnabled: false`。

---

## 五、Stage 2 跨部门待辩论议题

建议在 Stage 2 向 **02 / 08 / 10 / 12 号** 同步发起 1 个核心分歧裁决：
> **「试衣高光展示台 2.8 秒轻推镜 + 取消 S/M/L 分码与强制找零」是否会削弱第一人称开店沉浸感，或在手机竖屏（390×844）下造成操作打断？**
> - 请 **02** 评估经济与“再来一天”节奏是否够厚；
> - 请 **08** 评估 2.8 秒镜头接管与 HUD 零弹窗退出的丝滑度；
> - 请 **10** 评估 `local_only_1f` 单源 Schema 与 `TransportAdapter` 的幂等边界；
> - 请 **12（玩家体验批判官）** 以挑剔玩家视角直接判断：30 秒首单是否真有“爽感”，还是“换皮点点点”。

---

## 六、参考来源（2025–2026 外部查证）

1. 《和平精英》官方版本更新公告（2025-09-09“创乐激战”及后续优化：渲染管线重构、FPP 第一人称底层重制与全武器检视、背包无物自动隐藏拾取列表、2026 低帧卡顿与地铁逃生交易二次确认）：
   - https://gp.qq.com/（搜索归档见 `qq.com` 版本中心与共创编辑器 2026 文档）
   - IT之家 2026 高帧率与移动平台适配报道：`ithome.com`
2. 《无限暖暖》（Infinity Nikki）2025–2026 版本演进（1.5 Bubble Season 反馈与回滚、2.0 伊赞之土跳过前置流程、3.0「昨日之城，明日之声」二周年与减负指南、社区衣橱分类痛点）：
   - Infold Games 官方公告：`infoldgames.com`
   - PC Gamer（1.5 争议与 11 件套回滚报道）：`pcgamer.com`
   - 17173（2026 年底 3.0 版本与二周年减负报道）：`17173.com`
   - Steam / GameIndustry 2.0 更新与社区反馈：`steampowered.com`、`gameindustry.com`
3. *Supermarket Simulator* 1.0 正式版（2025-06-19 Steam 发售，VRAM/CPU、光照与模型升级及线上订单配送）与 *Fashion Dreamer* 核心循环分析：
   - Steam 商店页与评测：`steampowered.com`
   - Notebookcheck 1.0 发布报道：`notebookcheck.net`
   - *Fashion Dreamer* 官网：`fashion-dreamer.com`
