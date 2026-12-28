# 《人靠衣装 · FLEUR》服装模拟经营小游戏项目交接与诊断文档

> **文档基线**：Git 分支 `feat/realistic-3d-m43` · 提交 `8fc0e04`（Batch 1–4 + 5A + 5B 已完成，2026-12-28）  
> **在线公网预览（HTTP 测试机，仅用于体验，勿填真实密码）**：`http://8.163.63.117:85/`（旗舰满配：`/?showcase=1` · 新店开局：`/?starter=1`）  
> **证据原则**：本文档所有结论均对应仓库内实际源码、配置表、自动化脚本输出与截图/录屏；未做真机压测或真人盲测的项明确标注 **“未知/待验证”**，不编造试玩体验；已脱敏，不含密钥、令牌或真实用户数据。

---

## 一、P0 必须提供的材料

### P0-1 · 项目基本信息

| 维度 | 当前事实与证据 |
|---|---|
| **引擎与版本** | 原生 **WebGL2 + Three.js r183**（`public/three.core.min.js` `const t="183"`，原生 ES Modules，无 React/Vue 构建框架）+ 轻量原生 WebGL 首屏（`public/vendor/first-floor.js`）+ 权威后端 **Python 3.11 HTTP + SQLite WAL**（`server.py`，3,242 行）；另保留历史 Cloudflare Workers 引擎（`online/game.mjs`，当前不承接联网广告验票） |
| **目标平台** | **TapTap H5 小游戏（IAA 激励视频无内购模式）**，兼顾移动端横屏 WebView 与桌面浏览器；强横屏锁定（`public/index.html` `@media(orientation:portrait)` + `#rotateGate`） |
| **包体大小** | 由 `python online/package_taptap.py` 构建（证据：`.local/taptap/manifest.json`、`docs/t5-package.md`）：<br>• 完整前端包 `complete.zip`：**33.76 MB**（35,394,815 B，144 文件；构建期 30 个 GLB 几何量化 + 86 张贴图 `EXT_texture_webp` 压缩，较 5A 前 48.31 MB 下降 **26.7%**）<br>• 独立启动包 `startup.zip`：**12.22 MB**（12,809,557 B，124 文件；不含 `catalog` 与 `gallery`）<br>• 分卷构成：`core.zip` 0.63 MB（19 文件）、`floor.zip` 0.84 MB（29 文件）、`fixtures.zip` 0.85 MB（18 文件）、`manual.zip` 1.33 MB（42 文件）、`cast.zip` 8.56 MB（16 文件）、`catalog.zip` 10.20 MB（10 文件）、`gallery.zip` 11.34 MB（10 文件） |
| **已接入 SDK / 桥接** | • **TapTap 登录**：已实现前端 `window.tap.login()` / OAuth 桥接与后端 `/auth/taptap` 验签、游客一键绑定与无密码账号注销（`server.py:2821`），**待填入正式 `Client ID / Secret` 并在真机宿主实测**<br>• **广告 SDK**：已写 `window.taptapBridge` + `createTapRewardedProvider()` 适配桥与隐私门禁（`public/app.js:17-105`），后端强制 HMAC-SHA256 验票与防重（`server.py:149`）；**待接真实 `adUnitId` 与平台服务端回调**（未配置密钥或非宿主时前端 100% 隐藏）<br>• **埋点 / 统计**：自研脱敏枚举上报 `shopEvent()` → `/api/events` & `/api/client_error` + SQLite `telemetry_daily` 日聚合表与 `GET /api/diagnostics`（`server.py:3032,3079`），默认关闭（公网预览已开 `SHOP_DIAGNOSTICS=1`），未接第三方商业统计 SDK |
| **目标机型与最低配置** | 面向中低端 Android（2–4 GB RAM，代码按 `navigator.deviceMemory <= 4` 或触控 ≤4 核自动切 `lowMemory` 档）及 iOS / PC 浏览器；**低端机 30 FPS 真机门槛为待验证目标，目前仅有桌面 Edge SwiftShader 模拟数据** |

#### 当前模块完成度

| 模块 | 完成度 | 事实依据 |
|---|---|---|
| 登录注册与云存档 | **可用（自有账号 + TapTap 桥接就绪）/ 待正式联调（真实 TapTap 宿主）** | `server.py:2618,2740,2821`、`public/app.js:1189,1786`；双层开局卡零溢出、幂等防重与游客绑定全通 |
| 3D 店铺（1F–7F + B1 + 3 连锁） | **可用** | `public/scene.js`（7,548 行）、`public/store-batches.js`；28 道具 + 9 品类 + 10 卖场角色，1F–4F/B1 切层零泄漏 |
| 换装 / 人物建模 / 试衣间 | **可用（NPC 试穿 + 10 位 3D 人物图鉴）/ 未做（玩家给店长自由换装）** | NPC 取衣→进试衣间→试穿展示→留件整理（`scene.js`、`workshop.js:589`）；`fleur-cast-book.js` 支持 360° 检视、低配轻量默认 + 手动切换高清 |
| 原创制作与改衣台 | **可用** | `workshop.js:690`（4 道改衣工序）、`workshop.js:934`（5 色画笔手绘印花实时贴 3D 样衣 + 10 件成衣入库） |
| 进货 / 补货 / 销售 / 结算 | **可用** | 电脑订货→左后场收货扛箱→衣架上架→第一人称激光扫码/找零/装袋→打烊日报五账守恒（`server.py`、`atelier.py`、`tasks.js`、`workshop.js`） |
| 剧情 / 章节 / 轻留存 | **可用** | 接店前情 + 7 章主线 + 7 组 A/B 抉择 + 7 日签到 + 每日限时单 + 周流行版型 + 6 项 VIP 委托 + 18 项成就（`app.js:245-334`、`server.py:271,381,624`） |
| 激励广告变现 | **半成品（14 个位本地契约与通胀收敛完成，缺真实平台回调）** | `config/balance.json`、`server.py:149,1016,2011-2166`；`verify_ad_forgery.py` 14 位全绿，待 TapTap 真实签发联调 |
| 数值与长线平衡 | **可用（7/14/30 日模型已收敛）/ 待真人封测验证** | Batch 2 已将日常广告现金占比压至 19.2% / 17.6% / 16.9%、7 日 Lv.6（`simulate_ad_week.py`），待真人盲测校验 |

---

### P0-2 · 目录结构与关键文件路径

```text
huajian-realistic-3d-m43/
├── server.py                    # 权威服务端(3,242行)：认证/TapTap、五账结算、14广告位验票、签到/流行/限时单、埋点聚合
├── atelier.py                   # 物理工位校验、改衣、搬箱、扫码收银结算
├── floor.py                     # 网格布局合法性、寻路连通性、货架容量与尺码分配
├── catalog.py                   # 280 SKU、60 设施、7 客群、6 员工岗位、6 VIP 委托、楼层风格
├── config/
│   ├── balance.json             # 核心数值：初始资金、日租、14 广告位限次冷却、日现金帽、旗舰体验、移速与设施价
│   ├── suppliers.json           # 6 基础工坊：起订箱规、次日9折、10%定金、8秒急送、日上限/限发
│   ├── branches.json            # 3 间连锁分店门槛、资产共享与卖店折价
│   └── floors_styles.json       # 8 层扩建蓝图与风格
├── public/
│   ├── index.html               # 入口、横屏锁、版本化模块加载（scene?v=m43r32 / inspect?v=m43r8 / cast?v=m43r9）
│   ├── vendor/first-floor.js    # 首秒轻量 WebGL 3D 进店，加载后无误差移交位姿给 scene.js
│   ├── app.js                   # UI 状态机(3,451行)、双层开局、15 步强引导、14 广告桥、剧情/经营/员工/楼层/手账
│   ├── tasks.js                 # 工位坐标、自动寻路、货架正面落位、上下文交互键
│   ├── scene.js                 # Three.js 主渲染器(7,548行)、1F-7F/B1、倒角家具、后场收货、回正/瞬切、显存与恢复
│   ├── store-batches.js         # WEBGL_multi_draw (BatchedMesh) + 无扩展静态合并 + reset(dispose) 上下文安全重置
│   ├── cloth-bc1.js             # 低配织纹运行时 BC1 (DXT1) 压缩编码器
│   ├── workshop.js              # 第一人称工位(1,165行)：激光扫码(52px触控容错+可选辅助)、装袋、改衣、原创手绘、试衣整理
│   ├── materials-pbr.js         # 巴黎左岸 PBR 材质库 + PMREM Studio 环境光（低配降半分辨率）
│   ├── glb.js                   # 轻量 GLB 加载器（支持 EXT_texture_webp）+ guardRestoredContext() 上下文删除守卫
│   ├── samples.js               # 280 SKU → 142 独立 3D 精模映射与 15 种物理面料 PBR
│   ├── char-asset-pipeline.js   # 真实 GLB 人物管线、低配贴图限幅(limitMaps+ImageBitmap.close)、releaseModel() 缓存释放
│   ├── char-anim.js             # 行走/坐姿/抓举/避让与远景动画降频
│   ├── vendor/SkeletonUtils.js  # 蒙皮克隆（按源 Skeleton 去重）
│   ├── fleur-inspect-overlay.js # 单品 360° 工艺检视台（V）+ 全店 280+ 藏品检视总台（B）
│   └── fleur-cast-book.js       # 3D 人物图鉴（C）：10 已解锁 + 2 预告、低配默认轻量 + 切换高清 + 关闭释放
├── online/                      # package_taptap.py 分卷打包、compact_glb.py 几何+WebP压缩、build_cast_lod.cjs 远景索引
├── deploy/                      # Linux Nginx/systemd/SQLite 在线备份/健康监控
└── docs/                        # TAPTAP-ops.md、t5-package.md、ITERATION_PLAN_AND_LOG.md、batch4/ 实拍素材
```

#### 模块 → 文件 / 函数映射

| 模块 | 文件与行号 | 关键函数 / 符号 |
|---|---|---|
| 登录注册与 TapTap | `server.py:2618,2740,2821`<br>`public/app.js:1189,1786` | `reserve_auth()`、`_auth_register()`、`_auth_taptap()`；前端 `submitAuth()`、`opening()` |
| 广告封装与 14 广告位 | `public/app.js:17-105`<br>`server.py:149,1016,1048,2011-2166`<br>`config/balance.json` | 前端 `adAvailable()`、`adBtn()`、`requestRewarded()`；后端 `verify_ad_receipt()`、`ad_flagship_trial` / `finish_flagship_trial` 及 13 个日常激励分支 |
| 数值配置与结算 | `config/balance.json`、`suppliers.json`、`branches.json`<br>`server.py:169,271-360,381`、`atelier.py` | `brand_level_from_reviews()`、`checkin_status()`、`weekly_style()`、`visitor()`、`record_paid_item()`、`atelier.checkout()` |
| 场景加载与渲染优化 | `public/vendor/first-floor.js`<br>`public/scene.js:570,639,675,3514,6250,7032,7040`<br>`public/store-batches.js`、`public/glb.js` | `renderStore()`、`pruneFloorVRAM()`、`textile()`、`rebuild()`、`render()`、`recenter()`、`teleport()`、`guardRestoredContext()` |
| 换装 / 人物 / 试衣间 | `public/char-asset-pipeline.js`、`public/char-anim.js`<br>`public/vendor/SkeletonUtils.js`、`public/workshop.js:589` | `limitMaps()`、`releaseModel()`、`buildRigInstance()`、`disposeCharacterRig()`、`sortReturns()` |
| 订单 / 制作 / 销售 | `public/workshop.js:690,726,934`<br>`public/tasks.js:5,32,165` | `repair()`、`checkout()`、`design()`、`dest()`、`atTask()`、`taskHud()` |
| 剧情 / 章节 / 抉择 | `public/app.js:245-334`<br>`server.py:624` | `storiesData`（7 章）、`STORY_DILEMMAS`（7 组 A/B 抉择）、`story_ready()` |
| 图鉴 / 仓库 / 成就 | `public/fleur-cast-book.js`、`public/fleur-inspect-overlay.js`<br>`public/app.js:2426` | `CAST_ROSTER`、`openSingleInspect()`、`openMasterStation()`、`openPage()` |

---

### P0-3 · 核心循环流程图与文字说明

```mermaid
flowchart TD
    A["启动页面<br/>0.4–1.3s 轻量首屏可动"] --> B["第1层纯净登录卡<br/>账密 / TapTap / 游客(零滚动条)"]
    B --> C["第2层接店前情与开局布置<br/>不看广告 ¥880 直接开店"]
    C --> D["15步强引导：首客入店选购<br/>默认1号架桃花短衫 ¥68"]
    D --> E["第一人称收银台结算<br/>拖衣→52px容错激光扫码→收款→装袋(含可选辅助)"]
    E --> F["电脑订货(8秒急送/次日9折)<br/>左后场验收扛箱→对应衣架补货"]
    F --> G["改衣 / 试衣整理 / 持衣推销 / 原创手绘"]
    G --> H["打烊打印营业日报<br/>五账核对 · 预告熟客与尺码"]
    H --> I{"教学结束限时邀请<br/>激励广告：10分钟满配旗舰店体验"}
    I -->|自愿观看| I1["独立沙盒体验5层旗舰店<br/>结算带回 ¥120–¥350 创业补贴"]
    I -->|跳过/零惩罚| J["日常经营循环：7日签到 / 每日限时单(180s)<br/>周流行版型 / 6员工 / 8层楼 / 3连锁"]
    I1 --> J
    J --> D
```

#### 从“打开游戏”到“完成第一单并升级一次”逐阶段拆解

| 阶段 | 玩家决策 | 实测 / 估算耗时 | 潜在卡点 | 不看广告能否推进 / 广告加速幅度 |
|---|---|---|---|---|
| **1. 启动与双层登录** | 第 1 层选 TapTap/账密/游客；第 2 层读或跳过接店前情并开店（¥880） | 本机 Edge 5 Mbps/80ms 禁缓存：`qa_cold_start.py` **1.08–1.31 s**；H5 启动包 `store-interactive` **0.44–1.65 s**；**真机弱网未知/待验证** | 横屏提示在竖屏需旋转；首次进入高清场景下载约 12.2 MB 启动包（按需加载） | 无广告；零阻碍 |
| **2. 第一单收银** | 默认 ¥68 桃花短衫；收银台拖衣→条码绿光扫码→收款→装袋→递客（触屏不顺手可点「辅助完成本步/辅助扫码」） | 自动化触控首单约 **15–25 s**；`docs/batch4/first-sale.mp4` 剪去启动等待后约 **33 s**；**真人首单耗时未知/待验证** | 第一人称视角迷路或手势不习惯（已配 HUD「回正」与 6 工位「瞬切」及 52px 抓握容错，仍缺真人盲测验证） | 不看广告完全可推进；收银过程严禁广告 |
| **3. 补货闭环** | 电脑订货（8 秒急送 vs 次日 9 折）→左后场收货台扛箱→自动转向衣架正面补货 | 急送等待 **8 s** + 往返搬箱约 **15–20 s** | 扛箱到架后若未及时上货可能卡库存（已实现自动寻路抵达后全角度平滑转向正对货架） | 不看广告完全可推进；`ad_airdrop_orders` 跳过等待直达入库 |
| **4. 首次升级（Lv.1 → Lv.2）** | 完成第 1 章（开店 + 1 单 + 1 改衣/好评）领 **+2 好评 + ¥120**；或教学结束后自愿选择是否体验旗舰店带回补贴 | 规则：Lv.1–4 **每 2 好评升 1 级**，Lv.5 起 **每 3 好评升 1 级**（`server.py:169`）；首日完成第 1 章即升 Lv.2 | 忽略第 1 章领奖或改衣台会延后升级感 | 不看广告完全可推进；`ad_flagship_trial` 一次性带回 ¥120–¥350 创业金；`ad_vip_visit`（Lv.2 解锁）每次 +1 好评 + ¥90–¥160（7 日模拟下 Lv.4→Lv.6，已收敛防通胀） |

---

### P0-4 · 数值配置表

> 数据源：`config/balance.json`、`config/suppliers.json`、`config/branches.json`、`catalog.py`、`server.py`。

#### 4.1 货币与资源体系（无体力、无付费钻石）

| 资源 | 规则与数值 | 代码 / 配置来源 |
|---|---|---|
| **金币（现金 `cash`）** | 唯一通用货币，3 店共享；禁止负债消费（余额 `< 0` 锁定 `buy/buy_ext/branch/post/invite_friend/expand/expand_scale/build_floor` 共 8 类动作） | 初始 **¥880**（首日免租，前 3 天新手保护）；日常租金 **¥80/天**；改衣 **¥55/单**；员工招聘 **¥150–¥220**、日薪 **¥80–¥100**；扩建 156㎡ **¥200** / 220㎡ **¥680**；地上新楼层样本 **¥960**；分店1 **¥1,400**（Lv.3+累计¥600）、分店2 **¥2,200**（Lv.5+累计¥1,800） |
| **体力（Energy）** | **无体力系统** | 依靠营业时段时钟、货架库存、现金周转与员工服务冷却驱动节奏 |
| **钻石 / 点券** | **无付费货币 / 无内购** | 严格遵循 TapTap 无版号 IAA 小游戏合规红线 |
| **声望 / 品牌等级** | **分段曲线**：Lv.1–4 每 **2 好评**升 1 级，Lv.5 起每 **3 好评**升 1 级（`server.py:169`）；付款/售后/每日订单累 **VIP 积分**，每 **100 分** 转 1 位 VIP 会员 | 解锁基础工坊（Lv.2–4）、设施（Lv.1–3）、分店（Lv.3/5）、激励位（Lv.2 解锁探店与面料、Lv.3 解锁扭蛋） |
| **材料（高定面料卷 `fabricRolls`）** | 用于原创设计台复产（每批 **10 件**，单件成本计 ¥30） | 购买 **¥120 / 2 卷**；章节 B 路线 **+1 卷**；每日限时订单 180 秒内完成 **+1 卷**（`server.py:387`）；广告 `ad_fabric` **+2 卷**（每日限 2 次） |
| **7 日签到与轻留存** | 按北京时间自然日跨店计数，第 1–7 天分别奖 **¥20 / ¥25 / ¥30 / ¥35 / ¥40 / ¥50 / ¥80**（`server.py:271`） | 另设每周一轮换流行版型（匹配基础款或同版原创款顾客预算 **+¥12**，`server.py:283`）、每日限时订单（+10 VIP 积分 + 180s 内 +1 卷面料）与 18 项店铺成就 |

#### 4.2 六大基础成衣与工坊表（`config/suppliers.json` + `config/balance.json`）

| SKU | 品名 | 进价 | 基准售价 | 毛利 | 所属工坊 | 解锁等级 | 签约费 | 日限购 | 单次限发 |
|---:|---|---:|---:|---:|---|---:|---:|---:|---:|
| 0 | 桃花短衫 | ¥34 | ¥68 | ¥34 | 棉禅制衣 | Lv.2（开局自带） | ¥90 | 60 | 15 |
| 1 | 青黛半裙 | ¥46 | ¥88 | ¥42 | 青黛织造 | Lv.2 | ¥90 | 60 | 18 |
| 2 | 杏色旗袍 | ¥60 | ¥118 | ¥58 | 锦绣坊 | Lv.3 | ¥180 | 60 | 21 |
| 3 | 云纱长裙 | ¥72 | ¥142 | ¥70 | 云锦织社 | Lv.2 | ¥120 | 60 | 24 |
| 4 | 墨竹风衣 | ¥86 | ¥168 | ¥82 | 竹影工坊 | Lv.3 | ¥160 | 60 | 27 |
| 5 | 月白汉裳 | ¥105 | ¥208 | ¥103 | 兰亭霓裳 | Lv.4 | ¥220 | 60 | 30 |

- 另含 274 款拓展 SKU（女/男/童/饰包鞋/珠宝，共 280 款）与 15 家批发商（`catalog.py:CATALOG_200`）；支持 8 秒急送（原价）或次日整箱（3 件/箱、9 折、10% 定金）。

#### 4.3 订单价值是否随店铺等级缩放？
- **不直接按 `level` 线性乘算**，而按 `server.py:299 visitor()` 结构化叠加：
  `budget = baseVal × seg.budgetMul + 波动[-8..+16] + storeBoost + 模特台(+4) + 员工/茶歇 + min(24, 楼层风格) + 风格标签匹配(+8) + 珠宝开柜(+20) + 季节天气(+4) + 街区事件(+3/+4/+6) + 周流行版型(+12)`
- **间接缩放**：升级解锁高单价品类、多层风格加成（封顶 +24）、高级设施与导购套装连带溢价（`+¥12`）；单客买 **1–3 件**。

#### 4.4 广告通胀收敛前后对照（`simulate_ad_week.py`）
- **收敛后（Batch 2 现行配置 `config/balance.json`）**：跨店日常现金日帽 **¥160**（原 ¥350）；含新手旗舰体验补贴在内的 7 / 14 / 30 日模型中，日常广告现金占总现金流 **19.2% / 17.6% / 16.9%**（均 ≤20% 线），第 7 天店级由原 Lv.10 收敛至 **Lv.6**。

---

### P0-5 · 广告点清单（全部 14 个位，仅激励视频）

- **全局硬约束**（`config/balance.json`）：仅 **激励视频（Rewarded Video）**，**零插屏、零 Banner、零原生**；跨店全局日上限 **14 次/天**（UTC 零点重置）；全局冷却 **45 秒**；日常现金类广告共享日帽 **¥160/天**；全部由玩家主动点击、播放静音、中途退出零惩罚、按钮统一带视频图标与「广告」标识（`public/app.js:73 adBtn()`），未授权隐私或非宿主/未配密钥时 **100% 隐藏**。

| # | 广告位 Action | 触发条件（均需主动点击） | 奖励内容与数量 | 分项日限 | 分项冷却 | 代码位置 |
|---:|---|---|---|---:|---:|---|
| 1 | `ad_daily_bonus` | 打烊后「营业日报」自然断点页 | 当日营收 **15%** 补贴（保底 ¥35，上限 **¥110**，受日帽约束） | 1 | 0s | `server.py:2019` / `app.js:73` |
| 2 | `skip_build` | 楼层管理页存在扩层施工倒计时 | 跳过等待立即完工开放新楼层 | 3 | 600s | `server.py` / `app.js:73` |
| 3 | `ad_relief` | 经营总览中资金 `< ¥100` | 最高 **¥85** 应急周转金（受日帽约束） | 2 | 1800s | `server.py:2011` / `app.js:73` |
| 4 | `ad_offline_double` | 离店 ≥ 2 分钟归来领托管收益 | 保留基础收益，额外叠加不超过基础收益与剩余日帽 | 2 | 600s | `server.py:2166` / `app.js:73` |
| 5 | `ad_airdrop_orders` | 电脑存在在途核心单或次日批发单 | 立即送达入库/上架 | 2 | 900s | `server.py:2063` / `app.js:73` |
| 6 | `ad_restock_size` | 队首顾客缺 S/M/L 码或货架售罄红标 | 紧急调货 +1 件对应尺码直上货架 | 2 | 600s | `server.py:2115` / `app.js:73` |
| 7 | `ad_auto_tidy` | 试衣间有留件或仓库有待上架存货 | 一键整理试衣间并补满货架 + 满意度 +4 | 2 | 600s | `server.py:2131` / `app.js:73` |
| 8 | `ad_rush_promo` | 经营总览 / 福利站营业时段内 | 免费开启 45s 热潮（预算 +12、满意度 +5） | 2 | 900s | `server.py:2056` / `app.js:73` |
| 9 | `ad_staff_boost` | 至少有 1 名在岗员工 | 最低级员工升 1 级（上限 Lv.10）+ 全员 3 分钟双倍提速 | 1 | 0s | `server.py:2104` / `app.js:73` |
| 10 | `ad_vip_visit` | 店铺达 **Lv.2** 后解锁 | 按店级直入 **¥90 / ¥130 / ¥160**（受日帽封顶）+ **好评 +1** + **45s** 热潮 | 1 | 0s | `server.py:2089` / `app.js:73` |
| 11 | `ad_fabric` | 达 Lv.2 / 原创 / 签约面料商后 | 免费领取 2 卷高定面料 | 2 | 1200s | `server.py:2083` / `app.js:73` |
| 12 | `ad_design_bonus` | 原创设计台完成首款原创后 | 原创高定额外增产 +3 件入库 | 2 | 1200s | `server.py:2155` / `app.js:73` |
| 13 | `ad_gacha` | 达 Lv.3 或拥有扭蛋机 | 免 ¥25 抽扭蛋（¥55 / 好评+1 / 人气券 / ¥80，未出好评下次保底） | 2 | 1800s | `server.py:2031` / `app.js:73` |
| 14 | `ad_flagship_trial` | 完成 15 步新手教学后限时邀请（跳过保留在福利站，终身限 1 次） | 独立沙盒体验 600s 满配 5 层旗舰店，到期/提前打烊恢复原店并结转创业补贴 `min(350, 120 + max(0, profit)×0.30)` | 1（终身） | 0s | `server.py:1016,1048` / `app.js:2166` |

---

### P0-6 · 登录注册流程

| 检查项 | 现状与证据 |
|---|---|
| **步骤与顺序** | 严格两层拆分（Batch 3 + 4，证据 `docs/ITERATION_PLAN_AND_LOG.md` LOG-011/013）：<br>1. **第 1 层纯净账号卡（零滚动条）**：顶部账号/密码输入框，底部归拢「账密登录 / TapTap 一键登录 / 以游客身份继续 →」（无手机号短信登录）；<br>2. **第 2 层接店前情与开局布置**：简短前情引言（可一键跳过）+ 默认直接 ¥880 开店（不展示旗舰体验广告冲突项，教学完成后才邀请） |
| **游客绑定提示** | 游客期间点击顶部「登录」，注册/登录或 TapTap 一键登录均支持勾选将当前游客存档一键迁移绑定（`server.py:2740,2821`，已过 `verify_auth_guide.py` 与 `verify_batch1_taptap_trial.py`） |
| **登录页视觉内容** | 背景实时渲染 3D 店铺（先轻量首屏后高清接续），前景叠加暖奶油/香槟金半透明卡片；含 IME 输入法合成保护防误提交 |
| **登录后是否弹插屏** | **否**。全程零插屏；首日开局进入 15 步强引导（带非目标置灰保护防花光资金，保留内联「跳过教学」出口） |
| **启动到进店耗时** | • Windows Edge 5 Mbps / 80ms 禁缓存：`qa_cold_start.py` **1.08–1.31 s** 轻量 3D 可动<br>• H5 独立启动包登录测试：`qa_taptap_package.py` `LOGIN_STARTUP_ONLY_OK`（不请求 `catalog`/`gallery`），`store-interactive` **0.44–1.65 s**<br>• **移动真机冷/热启动耗时：未知/待验证** |

---

### P0-7 · 截图与录屏清单

#### 仓库内已有实机素材（均已归档）

| 评审所需场景 | 文件路径 | 说明 |
|---|---|---|
| **登录 / 接店前情页** | `docs/batch4/01-front.png`、`docs/screenshots/12-login-welcome.png` | 最新接店前夜与双层开局入口 |
| **店铺主界面（1F 实景）** | `docs/screenshots/15-saint-germain-3d-lookdev.png`、`.local/t5/texture-low.jpg` / `texture-normal.jpg` | 巴黎左岸 1F 实景；最新 5B 低配/常规同机位对照 |
| **收银台首单操作页** | `docs/batch4/03-register.png` | 第一人称扫码结算界面 |
| **打烊营业日报与次日备货** | `docs/batch4/09-report.png` | 日报五账核对 + 熟客/尺码预告 |
| **每日限时订单 / 经营订单页** | `docs/batch4/10-rush.png`、`docs/screenshots/08-computer.png` | 限时加奖订单与 280 款电脑采购台 |
| **广告触发按钮与体验倒计时** | `docs/batch4/11-ads.png`、`docs/batch4/12-trial.png` | 带「视频/广告」角标按钮与 600s 旗舰体验倒计时横幅 |
| **3D 人物图鉴完整 UI** | `docs/batch4/08-cast.png`、`docs/screenshots/23-real-glb-eb-porcelain-closeup.png` | 含列表/档案/动作/画质切换的 3D 人物图鉴 |
| **库存 / 售后 / 全店 360° 检视** | `docs/screenshots/03-manage.png`、`18-master-station-hanfu-core6.png`、`21-v4-zero-collision-apparel-acc.png`、`22-v4-zero-collision-jewelry.png` | S/M/L 尺码库存、售后接待与 280 款 360° 工艺检视 |
| **剧情 / 员工 / 扩层 / 连锁 / 活动** | `docs/screenshots/11-story.png`、`02-staff.png`、`06-floors.png`、`05-branches.png`、`10-events.png` | 7 章剧情、6 岗位员工、8 层扩建与主题活动 |
| **30–60 秒首单录屏** | `docs/batch4/first-sale.mp4`（约 **33 秒**，960×540，无声） | 最新 Batch 4 实拍：第一人称收银首单→日报→手账（说明见 `docs/batch4/README.md`） |

#### 仍建议补充的截图
- **试衣间留件整理第一人称工位独立特写图**（目前主要在动作/回归测试中验证，缺独立归档 PNG）
- **移动真机实拍截图与真机录屏**（当前所有截图/录屏均来自 Windows Edge 无头软渲染）

---

### P0-8 · 当前问题与数据

#### 1. 当前最卡推进的三件事（按上线阻塞排序）
1. **Batch 5C · 真机性能矩阵缺失**：所有渲染、显存、WebP 解码与上下文恢复数据均来自 Windows Edge SwiftShader 软渲染模拟；尚未在低/中/高端 Android 与 iOS WebView 实测冷热启动耗时、60 秒稳态 FPS、峰值内存、15 分钟温升、ETC2/ASTC 硬件贴图及真实后台切回。
2. **Batch 5D · TapTap 正式外部配置与同源/HTTPS 联调未完成**：尚未获取正式 TapTap `Client ID / Secret`、真实 `adUnitId` 与平台服务端回调验签，尚未核验 TapTap 开发者后台对 `complete.zip`（33.76 MB）与 `startup.zip`（12.22 MB）的 H5 解析/包体上限及自有域名 HTTPS / ICP / iframe Cookie 策略（`docs/TAPTAP-ops.md`）。
3. **Batch 5E · 零真人盲测与真实留存数据**：尚未做 3–5 人无提示首次盲测，无法实证第一人称触屏移动、货架持衣推销、激光扫码及第 1 天节奏在真实新手眼中的真实卡点与广告接受度。

#### 2. 试玩反馈
- **首屏流失点 / 第一次卡住 / 第一次想退出 / 对广告的反应**：**未知 / 待验证**（盲测记录表模板已建在 `docs/TAPTAP-ops.md:16`，待招募 3–5 人实测）。

#### 3. 崩溃 / 卡顿 / 已知日志
- **已根除项（Batch 5B）**：此前双轮 `WEBGL_lose_context` 恢复后出现的 `GL_INVALID_OPERATION (1282)` 及 `delete / deleteVertexArray` 警告已通过 `storeBatches.reset(false)` + `guardRestoredContext()` 彻底消除，现 `qa_texture_budget.py low` 双轮恢复零报错零警告。
- **已知非阻塞警告**：Windows ANGLE/D3D 偶现着色器编译信息 `THREE.WebGLProgram: warning X4122`（不影响渲染与 `glError=0`）。
- **真机崩溃 / 弱网加载失败日志**：**未知 / 待验证**（尚无公网真实玩家流量）。

#### 4. 已有实测指标 vs 待验证指标

| 指标 | 状态 / 实测值 | 测量条件与证据 |
|---|---|---|
| H5 完整包 / 独立启动包 | **33.76 MB** / **12.22 MB**（30 GLB 47.52 MB，86 张 WebP 贴图 -55.8%） | `python online/package_taptap.py` & `qa_compact_glb.py` |
| 轻量首屏可交互 | **1.08–1.31 s**（5 Mbps/80ms 禁缓存）；H5 启动包 **0.44–1.65 s** | `qa_cold_start.py` / `qa_taptap_package.py`（Edge 软渲染） |
| 1F 入口主视口 Draw Calls | **300 次**（`WEBGL_multi_draw`）/ **437 次**（无扩展回退） | `qa_interior.py`（Edge 844×390） |
| 多楼层切层 Draw Calls | 1F **190–278** / 2F **100** / 3F **113** / 4F **90–96** / B1 **74** | `qa_multifloor.py low`（全部 `< 500`） |
| 1F 常驻场景贴图显存 | 常规 **103.69 MiB** / 低配 BC1 **51.59 MiB** / 无 S3TC 回退 **53.78 MiB** | `qa_texture_budget.py`（较基线 166.3 MiB 降 **69.0%**） |
| 多楼层往返显存稳定性 | 低配返 1F：`53.67 → 53.56 MB`，GPU 贴图 `428 → 412`，`glError=0` | `qa_multifloor.py low`（零泄漏） |
| 双轮上下文丢失恢复 + 图鉴释放 | `RESTORE_1`/`RESTORE_2` `glError=0`、零 `INVALID_OPERATION`；图鉴关闭 `cachedModels: 1→0`、贴图 `21→7`、几何 `8→3` | `qa_texture_budget.py low` |
| 核心业务单测与广告防重 | **57/57** 单元测试 + **14/14** 广告防重契约全绿 | `test_game` / `test_offer` / `test_batch4` / `verify_ad_forgery.py` |
| **登录完成率 / 10 分钟留存 / 真人首单时间 / 广告主动触发率 / 真机帧率** | **未知 / 待验证** | 待真机与公网 `GET /api/diagnostics` 真人样本采集 |

---

## 二、P1 补充材料

### P1-1 · 剧情章节表（接店前情 + 7 章主线 + 7 组 A/B 抉择）

- **呈现方式**：开局接店前情卡片（可跳过）+ 顶部 NPC 轻提示气泡 + 剧情页 A/B 抉择（A 路线奖 25 VIP 积分、B 路线奖 1 卷高定面料，无长 CG 不阻塞操作，见 `public/app.js:245-334`）。

| 章 | 标题 | 引导 NPC | 达成条件 | 章节奖励 | A / B 轻抉择 |
|---:|---|---|---|---|---|
| 1 | 初绽春日街 | 苏掌柜 | 开店 + 收银 1 笔 + 改衣 1 单或 1 好评 | ¥120 · 好评+2 · 满意+5 | A 精品标价 vs B 邻里礼遇 |
| 2 | 橱窗风尚 | 林婉清 | Lv.2 + 签约 2 工坊 + 海报或宣传 | ¥200 · 好评+2 · 满意+8 | A 加急 VIP 改衣 vs B 现货保排队 |
| 3 | 霓裳工坊 | 程慕远 | 原创 1 款 + 持衣推销或摆设施 | ¥320 · 好评+2 · 满意+5 | A 限量重工真丝 vs B 精梳棉走量 |
| 4 | 盛名满街 | 顾清韵 | Lv.3 + 满意度≥85% + 摆特色设施 | ¥480 · 好评+2 · 满意+5 | A 午后专场拍摄 vs B 实景营业入镜 |
| 5 | 百年衣阁 | 苏掌柜 | Lv.4 + 扩建/分店 + 累计营收 ¥1,200 | ¥888 · 好评+2 · 满意100% | A 先扩 156㎡ 华堂 vs B 先培优班底 |
| 6 | 立体华厦 | 程慕远 | 扩建 ≥2 层 + 办 1 场活动 + 1 项 VIP 委托 | ¥680 · 好评+2 · 满意+6 | A 新中式非遗雅集秀 vs B 法式胶囊秀 |
| 7 | 连锁盛世 | 林婉清 | 开 1 分店 + 2 项 VIP 委托 + 营收 ¥6,000 | ¥1,288 · 好评+2 · 满意100% | A 一城一格买手馆 vs B 标准旗舰全品类 |

### P1-2 · 顾客偏好表（服务端 7 客群 + 10 位 3D 人物档案回流）

- **服务端 7 客群**（`catalog.py:CUSTOMER_SEGMENTS`）：`value` 性价比（`1.00×`）、`commute` 通勤（`1.02×`）、`family` 亲子（`1.04×`）、`resort` 度假（`1.08×`）、`trend` 潮流（`1.10×`）、`formal` 礼服（`1.22×`）、`guofeng` 新中式/结婚（`1.26×`）；命中风格标签 **+¥8**，含 S/M/L 尺码需求与次日熟客复购（日报预告次日熟客与尺码）。
- **3D 人物图鉴（10 已解锁 + 2 预告，`public/fleur-cast-book.js`）**：女客 4（林婉清/沈微澜/顾清韵/林知夏）、男客 2（陈子谦/陆远舟）、萌娃 2（糖糖/豆豆）、核心员工 2（沈念安/程慕远）、待解锁 2（周老先生/克莱尔）；Batch 4 已将人物档案与手账、VIP 委托、熟客偏好台词打通，可直接跳转 3D 档案。

### P1-3 · 时尚趋势 / 随机事件 / 每日限时单
- **每日天气**（第 2 天起）：`晴热(夏) → 小雨转凉(秋) → 暖春(春)` 循环，命中季节标签 **+¥4**（`server.py:266`）。
- **街区随机事件**（第 3 天起）：每日选 1 款在架基础款，街拍 **+¥6** / 穿搭专栏 **+¥4** / 邻里询价 **+¥3**。
- **每周流行版型**（周一切换，第 2 天起生效）：6 款基础版型轮换，匹配基础款或同版原创款预算 **+¥12**（`server.py:283`）。
- **每日限时订单**（次日起）：按营业时钟计时，成交奖 **+10 VIP 积分**，开店前 **180 秒**内完成额外奖 **+1 卷高定面料**（`server.py:387`）。
- **6 项 VIP 委托 + 5 大主题活动**：委托奖 ¥220–¥450 + 满意度 +4~+8；活动含 B1 3D 走秀、新品发布、星光接待、主题促销、联机快闪。

### P1-4 · 3D 资产清单与数量
- **店装与交互道具 GLB**：`public/models/prop_*.glb` 共 **28 个** + 辅助道具（无线扫码枪、手持模型、胡桃木衣架、基础样衣）。
- **全品类商品 GLB**：`public/models/cat_*.glb` 共 **9 套**（覆盖 280 SKU / 142 独立廓形 + 15 种物理面料 PBR）。
- **人物 GLB**：发版打包 10 套卖场 `_lod1.glb` + 10 套图鉴 `_lod0.glb`（`public/assets/characters/opt/` 保留源模型）+ 共享远景索引 `cast_lod2.bin`（覆盖 30 活跃子网格）。
- **光学动捕动画 & 立绘**：`public/assets/animations/*.glb` **6 套**；剧情立绘 **4 张** WebP；图解手册 **42 张** WebP。

### P1-5 · UI 状态机
- **顶层互斥状态**：`轻量首屏 (#earlyStore)` → `3D 漫游态` ↔ `第一人称工位态 (body.working)` / `装修编辑态 (body.editing)` / `业务模态框 (dialog[open])` / `全屏 3D 检视层 (#fleurInspectOverlay / #fleurCastOverlay)`。
- **关键生命周期**：打开 3D 检视层或图鉴时暂停主场景渲染；关闭图鉴、检视台或采购预览弹窗时释放临时模型与 `renderLists`，并在低配设备将副画布缩至 `1×1`；切店/旗舰体验结束时统一退出装修态防错绘旧陈列。

### P1-6 · 性能分析摘要
- **合批与剔除**：`store-batches.js` 在支持 `WEBGL_multi_draw` 时用 `BatchedMesh` 将 1F 入口调用压至 **300**（无扩展静态合并回退 **437**）；角色 >7.5m 切 `cast_lod2.bin`（<6.5m 恢复）、视锥外剔除、远景动画 15 Hz 降频；背对橱窗或楼上自动隐藏街景。
- **压缩与显存**：构建期 30 个 GLB 几何属性量化 + 86 张贴图 `EXT_texture_webp`；运行时低配普通织纹 128px + BC1（无 S3TC 回退 128px）、PBR 贴图降半、卖场 `_lod1` 贴图限幅 `384px` + 及时释放 `ImageBitmap`、蒙皮按源 `Skeleton` 去重、跨上下文恢复零报错。
- **待验项**：Android/iOS 真机帧率、峰值内存、15 分钟温升及移动 GPU（ETC2/ASTC）实测均标为 **待验证**。

### P1-7 · TapTap 上架材料准备情况（`docs/TAPTAP-ops.md`、`docs/TAPTAP_M42.md`）
- **本地已备齐**：无内购与 14 激励位隐私门禁/验票契约、独立启动/完整 H5 静态包、Nginx/systemd/SQLite 在线备份与健康监控脚本、脱敏诊断埋点与聚合接口、商店简介草案及 Batch 4 实拍截图/33 秒首单录屏。
- **待外部条件补齐**：开发者主体与游戏 ID、前置备案/软著与资产授权台账、自有域名 HTTPS/ICP、TapTap 后台包体与同源/iframe 核验、真实 `Client ID/Secret` 与激励广告回调联调、Android/iOS/PC 真机验收及 3–5 人盲测记录。
