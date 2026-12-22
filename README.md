# 人靠衣装 · 第一人称 3D 精品服装店经营游戏（M4.2）

> 第一人称 3D 硬核开店体验 · 账号注册/登录自动存档 · 新用户操作引导弹窗 & 玩法说明书 · 全岗位员工自主创收 · 8 层立体扩建 & 3 店连锁 · 严格邀请制好友协作 · TapTap H5 小游戏无打扰激励广告架构

### 手机体验版

[手机公网试玩](https://yizhuang-m42-mobile.pig-ong.workers.dev/) · [扫码打开](docs/screenshots/mobile42-qr.png) · [TapTap 上架清单](docs/TAPTAP_M42.md) · [触屏验收记录](https://github.com/mlt519666/engineering-playbook/blob/0cfe125fb5937b15e581e5800ecfdc3454da5812/cases/phone-practice.md)

新用户点「跟着开店」直接进入练习。如需换设备，请先注册，或在游客进度中绑定新账号。M4.2 预览、M4.1 与独立服务器分别储存，账号没有迁移。请使用测试密码。

使用 Edge 触屏模拟运行 `python verify_touch.py 390x844`，可换为 360x740、667x375、844x390。加 `--remote` 访问 M4.2 公网实例并产生测试数据。公网登录验收用 `python verify_auth_guide.py --remote --mobile`。这组结果不覆盖手机真机或 TapTap 宿主。

### M4.1 试玩入口与玩法说明书

[M4.1 公网试玩](https://yizhuang-m41-play.pig-ong.workers.dev/) · [42 页动态图解](https://yizhuang-m41-play.pig-ong.workers.dev/manual.html) · [收银练习](https://yizhuang-m41-play.pig-ong.workers.dev/manual.html#checkout) · [GitHub 图文版](docs/ILLUSTRATED_GUIDE.md)

公网账号与旧版、本地版相互独立。先注册测试账号，再点绿色开门按钮。首箱实操会改变游戏库存与余额。教学期间可以收起、跳过或查图。收银模拟不写入进度。参见[实操教学与工位校验记录](https://github.com/mlt519666/engineering-playbook/blob/d426f9ab25b4a4cc09ef75c1e060c02f7637ec29/cases/guided-store.md)。

`node online/build-fieldbook.mjs` 从手册生成图文版和独立图片 Worker，产物为 `.local/fieldbook/index.js`。静态图片由 yizhuang-m41-images 提供，主服务 yizhuang-m41-play 使用单独的存档空间。公网验证用 `python verify_fieldbook.py`、`python verify_practice.py --remote` 与 `python verify_auth_guide.py --remote`，后两项会创建试玩数据。

本分支的账号版可用 `python server.py --port 18797` 启动，浏览器打开 http://127.0.0.1:18797/ 。本机默认数据库为 `boutique-save.sqlite`，可通过 `SHOP_DB` 指定独立文件。不同服务的账号和进度互不相通。请使用测试密码。

本次临时预览用 `SHOP_DB=.local/preview-m40.sqlite` 隔离旧存档。重启时需沿用这个路径。参见[账号切换与重启恢复案例](https://github.com/mlt519666/engineering-playbook/blob/dab6660c89273010f47b9b7df519e5fddd5e1bd9/cases/save-session.md)。

本地验收运行 `python verify_auth_guide.py`。在线逻辑先执行 `node online/build-online.mjs`，再执行 `python verify_auth_guide.py --worker-local`。后者在 Node 26 的内存 SQLite 中模拟 Durable Object，使用本机 HTTP，未覆盖公网 HTTPS、真实设备或故障恢复。两套测试均需要 Playwright 与 Edge。

| 入口 | 说明 | 链接 |
| --- | --- | --- |
| **旧版在线试玩** | 仅体验经营玩法，尚未部署本分支的账号与引导功能 | https://yizhuang-m23-online.pig-ong.workers.dev/ |
| **旗舰店直达（满配演示）** | 5 层满配展厅（B1 + 1F–4F）、3 间连锁、6 大岗位全员在岗、280 款全品类与售后/尺码演示 | https://yizhuang-m23-online.pig-ong.workers.dev/?showcase=1&v=40 |
| **第一章新店开局（联机版）** | 从 1F 初心小店 ¥880 起步，自动触发新手操作弹窗，体验完整成长链路 | https://yizhuang-m23-online.pig-ong.workers.dev/?starter=1&v=40 |
| **单店 H5 试玩版** | 纯本机存储轻量单店版，适合快速体验核心进销存与收银手感 | https://yizhuang-m1-preview.pig-ong.workers.dev/ |
| **官方完整玩法说明书** | 账号存档、键鼠/触屏操作、5 步经营闭环、6 员工、8 层扩建、3 店连锁与好友协店全攻略 | [docs/PLAY_GUIDE.md](docs/PLAY_GUIDE.md) |
| **GitHub 源码仓库** | 完整前端 3D 引擎、Blender GLB 模型、权威服务端规则与自动化验收脚本 | https://github.com/mlt519666/huajian-boutique |

![3D 旗舰店实景大厅](docs/screenshots/01-flagship-3d.png)

---

## 核心特色与实机画廊

### 0. 账号注册/登录云端存档 & 新用户玩法弹窗
- **账号自动存档**：支持在开店大厅或游戏内顶部「登录」注册/登录个人账号（PBKDF2-SHA256 加盐哈希 + HttpOnly 会话 Cookie + Cloudflare Durable Object 全局账号库），**游客试玩期间的进度可一键勾选绑定继承**，换浏览器、清缓存或换设备重新登录即可读取同一服务保存的进度。
- **交互引导与图解**　跟着高亮操作完成 10 步开店练习。顶部书本图标可随时查阅 4 类图解、放大实机图和重新练习。

| 登录 / 注册 & 开店大厅 | 新用户首次开店引导弹窗 | 局内 4 分页玩法说明书 |
| :---: | :---: | :---: |
| ![登录与开店大厅](docs/screenshots/12-login-welcome.png) | ![新用户玩法弹窗](docs/screenshots/13-onboard-popup.png) | ![局内玩法说明书](docs/screenshots/14-play-guide.png) |

---

### 1. 全岗位员工自主增收 & 定制职业插画
- **6 大细分岗位真实创收**：
  - **收银专员**：玩家空闲且无人工进行中票据时自动替补结账（含等级收益加成与导购业绩归因，玩家一接手立即让位）。
  - **导购造型师**：主动前往货架取样走向顾客推荐，支持**成套搭配连带成交**（接受率 `+10%`、套装溢价 `+¥12`、满意度 `+2`），成交后精准归因个人 `paidSales`。
  - **高级裁缝师**：在岗空闲时自动承接改衣小单，直接为门店创收手工费并计入个人实收业绩。
  - **陈列理货员**：自动整理试衣间留件（`+2` 满意度）并从仓库优先补齐缺码货架。
  - **迎宾宣传员 / 茶歇咖啡师**：3D 前台接待与递杯奉茶，提升满意度并触发 25 秒 `+8%` 推荐成功率。

![员工管理与职业人物插画](docs/screenshots/02-staff.png)

---

### 2. 真实服装店细节：S/M/L 尺码、售后接待、珠宝开柜 & 五账守恒
- **真实 S / M / L 尺码库存**：每款在架服装持久化记录 `S / M / L` 尺码余量（恒等于在架总件数），成交扣减对应尺码、补货优先补足缺码，队首顾客缺码自动标红提醒。
- **门店售后接待 & VIP 积点**：支持**免费换码（+¥15 顺手加购）**、**免费熨烫修边（+¥20，裁缝在岗计入业绩）**与**无忧退货（回仓并保持五账守恒）**；成交与售后累积 VIP 积点自动晋升 VIP 会员。
- **高价值珍宝玻璃柜开柜鉴赏**：5F/专柜玻璃展柜支持「持钥匙开柜」（90 秒陪同鉴赏，珠宝成交率 `+15%`、预算 `+¥20`）。

![经营总览：S/M/L 尺码、售后接待、VIP 积点与五账核对](docs/screenshots/03-manage.png)

---

### 3. 严格邀请制好友联机协作 & 并发防冲突
- **拒绝陌生人**：仅支持玩家 ID 双向加好友或限时专属邀请链接进店协店，房主可随时**锁定房间**、**拉黑**或开启/关闭**好友货架摆放授权**（PRD 7.2，默认关闭）。
- **多人并发安全**：服务端基于 Cloudflare Durable Object 单例串行事务 & 本地 SQLite WAL `BEGIN IMMEDIATE` 锁 + 幂等请求键 + 布局乐观版本号，防止重复领链接、重复结账、重复领补贴与静默覆盖。
- **互助激励**：完成后自动结算托管工资 + 平台随机补贴（每日上限 5 次）+ 双方亲密度，并支持**协作完成好评（+5 亲密度，幂等防重）**。

![好友协作：玩家 ID、货架授权开关与邀请链接](docs/screenshots/04-coop.png)

---

### 4. 8 层立体扩建 & 3 间连锁分店
- **B1 + 1F–7F 立体结构**：B1 地下活动层（3 选 1 不可逆）+ 1F–7F 地上展厅（7 种风格不可重复，配饰与珠宝各限 1 层）+ T01–T05 格局模板 + 真实可乘 3D 自动扶梯与全景玻璃观光电梯。
- **3 间连锁经营**：总店 + 2 间分店共享资金、品牌声望与货源库，单店独立经营时钟；原店需指派托管人方可跨店传送，支持**跨店库存调货（在途签收/取消退仓）**与危机卖店兜底。

| 8 层立体扩建蓝图 | 3 间连锁分店与跨店调货 |
| :---: | :---: |
| ![楼层管理](docs/screenshots/06-floors.png) | ![分店管理](docs/screenshots/05-branches.png) |

---

### 5. 280 款全品类供应链、60 种设施、光影与主题活动
- **货源与设施商城**：3D 旋转展台 + 8 大分类单行切换，覆盖 60 种货架/服务设施与 6 大核心工坊。
- **店务电脑采购台**：覆盖女装 80 / 男装 72 / 童装 60 / 饰包鞋 50 / 珠宝 18 共 280 款商品与 15 家批发商（支持 8 秒急送、次日折扣整箱、面料卷与特惠尾货盲盒）。
- **4 档实时光影、5 大主题活动与 5 章自动剧情**：晨光暖阳 / 暮色鎏金 / 霓虹夜场 / 樱花柔光随时切换；支持 B1 霓裳 T 台走秀、新品发布会、名人星光接待、主题促销与联机快闪。

| 货源与设施商城 | 店务电脑采购台 |
| :---: | :---: |
| ![货源与设施商城](docs/screenshots/07-market.png) | ![店务电脑采购台](docs/screenshots/08-computer.png) |

| 装潢与实时灯光 | 门店主题活动 |
| :---: | :---: |
| ![装潢与灯光](docs/screenshots/09-ambiance.png) | ![主题活动](docs/screenshots/10-events.png) |

| 花间物语 · 5 章成长里程碑 | 春日商业街实景 |
| :---: | :---: |
| ![花间物语剧情](docs/screenshots/11-story.png) | ![春日商业街](street.png) |

---

## TapTap 小游戏广告变现与无打扰合规设计

本项目面向 **TapTap H5 小游戏（IAA 0 分成模式）**，严格遵循 TapTap 审核红线：
- **仅使用激励视频广告**：TapTap H5 与 PC 端不支持 Banner/插屏/原生模板，全程零强弹插屏、零遮挡横幅、零诱导下载。
- **隐私政策门禁与默认关闭**：在 `window.taptapBridge` 中内置 `setPrivacyConsent(true)` 隐私门禁与 `createTapRewardedProvider()` 适配器（统一用 `Number(err?.errCode ?? err?.errno)` 兼容 iOS 字符串错误码），**用户同意隐私前不初始化广告 SDK**，未注入广告宿主时全部广告按钮自动隐藏。
- **5 个低打扰、高转化自愿激励触点**（全部带清晰「广告」标识、播放时自动静音、取消零惩罚、服务端凭证防重放与每日次数上限）：

| 触点 | 出现时机（绝不打断收银/协店） | 玩家自愿收益 | 每日上限 |
| --- | --- | --- | --- |
| **1. 日结经营补贴** (`ad_daily_bonus`) | 每日打烊后的「营业日报」自然断点页 | 额外领取当日营收 20% 补贴（¥60–¥240） | 1 次/天 |
| **2. 扩层施工加速** (`skip_build`) | 楼层管理页存在施工倒计时时 | 跳过等待立即完工开放新楼层 | 5 次/天 |
| **3. 应急周转补贴** (`ad_relief`) | 经营总览中资金 `< ¥100` 时 | 领取 ¥180 应急周转资金防卡死 | 3 次/天 |
| **4. 扭蛋免费加抽** (`ad_gacha`) | 花间扭蛋机今日免费首抽用完后 | 免费额外抽取 1 次金币/好评/人气礼券 | 2 次/天 |
| **5. 限时热潮宣传** (`ad_rush_promo`) | 经营总览中营业时段内 | 免费开启 45 秒热潮（顾客预算 +12、满意度 +5） | 2 次/天 |

---

## 本地运行与自动化测试

双击 `start.cmd` 或运行 `python server.py`，访问 `http://127.0.0.1:8774/`（本地持久化 SQLite WAL 存档）。

```bash
# 1. Python 单元测试（42 项核心规则/库存守恒/全岗位收益/尺码售后/广告防重）
python -m unittest

# 2. Node 权威规则测试（线上 Durable Object 引擎）
node online/verify-game.mjs
node online/verify-offer.mjs

# 3. 账号注册/登录云端存档、新手弹窗与联机并发压测（本地 + 远程）
python verify_auth_guide.py
python verify_auth_guide.py --remote
python verify_concurrency.py
python verify_concurrency.py --remote

# 4. 23 页面 × 3 分辨率（360/844/1280）零溢出检测与视觉巡检
python verify_panels.py

# 5. 浏览器端到端（拿样推销、全设施互动、剧情、日报、采购单、双账号）
python verify_offer.py
python verify_feedback_fixes.py
python verify_story_scene.py --remote
python verify_accounts.py
python verify_m1.py single
```

> 历史开发里程碑与架构决策记录保存在 [docs/](docs/) 与 [工程经验库](https://github.com/mlt519666/engineering-playbook)。
## M4.3 网页试玩验收

[在线试玩](https://yizhuang-play43.pages.dev/) · [产品需求和验收边界](docs/PRD-V2.1.md) · [分地区验证与备用入口案例](https://github.com/mlt519666/engineering-playbook/blob/6de54a9/cases/preview-region-checks.md)

在项目根目录提供 esbuild 后运行 node online/build-pages.mjs，发布目录为 .local/pages43。Pages 需要将 GAME 服务绑定到现有游戏 Worker。分别检查首页、账号接口、核心模块、备用场景和完整读档。共享线上环境不要运行重置演示房间的脚本。

本轮修复滚轮及双指缩放、三组预览重复、测试端口冲突与场景下载失败恢复。Edge 触控模拟和公网协议分开验证。广州线路仍有超时，旧 UI 和私有版回放尚未完成迁移。
## M4.4 店长实训

[打开游戏](https://yizhuang-play43.pages.dev/) · [独立实训](https://yizhuang-play43.pages.dev/manual.html#practice) · [教学隔离与触控验收案例](https://github.com/mlt519666/engineering-playbook/blob/fbf5179/cases/isolated-practice.md)

十步开店后点「继续店长实训」，或从玩法说明书进入。新增 20 步分为收银 7 步、打烊 4 步、招聘 4 步和扩建 5 步。教学只更新本地练习状态，按玩家和门店区分。独立说明书单独存进度。店内练习时仍会营业，建议独立预习后再开店。实训不会完成实际交易、日结或建设。

用 verify_touch.py 360x740、390x844、844x390 回放开店和练习，用 verify_practice44.py 检查跳章、刷新和恢复。公网测试在命令后加 --remote。小屏投放区曾因 CSS 重名覆盖暂停键，改用专用样式并实测拖动和轻点。
## M4.5 店内实操（替代 M4.4 独立练习）

[直达游戏](https://yizhuang-play43.pages.dev/play) · [回归记录](docs/M45-QA.md) · [真实工位教学经验](https://github.com/mlt519666/engineering-playbook/blob/e694327/cases/live-station-guide.md)

原十步开店流程延伸到真实成交、日结、次日开门、招人和面积扩建。账号已有进度时从说明书选择「回店实操」。练习资金和独立问答已移除。运行 node online/build-pages.mjs 同时生成常规入口和合并脚本的 /play。运行 node online/private-build.mjs 再运行 node online/pack45.mjs --offline 可构建本机单文件版，需提供 esbuild。离线版仅保存本机进度。
## 手机端区域试玩

在项目根目录依次运行 node online/private-build.mjs 和 node online/build-mobile-preview.mjs。需要 esbuild。仅上传 .local/mobile46 内的静态文件，勿上传父目录、浏览器状态、预览令牌或认领信息。此版本不调用云端账号与联机接口。进度保存在当前浏览器和站点，切换站点不会自动迁移。

本轮从广州验证带签名访问的首页和同会话下的规则、场景、图解及模型，另用触屏浏览器模拟验证开店、刷新读档。匿名站点有访问和时效限制，不能当成正式发布地址。[工程经验与验收说明](https://github.com/mlt519666/engineering-playbook/blob/e88bc35/cases/mobile-trial-delivery.md)
## M4.7 联机版入口与本机反向代理

使用 node online/build-pages.mjs 生成 mobile.html、client.js 和 shop.js。把这三份产物放在 Nginx 的站点根目录，保留 models、lessons 和原有静态资源。/mobile 使用相同来源的账号和游戏接口。云端与独立 SQLite 部署使用不同存档，未进行合并。部署配置只监听回环地址。上线前需分别检查公网接入要求、TLS、账号隔离和移动网络下的脚本加载。

本轮线上测试覆盖新账号、跨浏览器恢复、游客绑定及两人邀请结算。本机新版 Nginx 验证了页面及 API，隔离数据库复测三账号并发。另一路临时托管未通过写请求来源校验，未采用。[分发和验收案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/mobile-trial-delivery.md)
## M4.8　弱网进店与重连

[手机联机入口](https://yizhuang-play43.pages.dev/go) · [验收记录](https://github.com/mlt519666/engineering-playbook/blob/9cbbee5/cases/mobile-boot-retry.md)

Pages 构建将样式、客户端与场景压缩为独立分片，启动时逐份校验、缓存和重试。旧浏览器缺少解压能力时保留 /mobile 入口。账号和存档先于 3D 模型读取，连接失败只重试只读请求，游戏动作不自动重放。玩家可直接看到当前阶段。站点本身无法连接时，客户端无法启动自救。

本地运行 node online/build-pages.mjs 后使用 python verify_resume.py，公网使用 python verify_resume.py --remote。测试以触控模拟破坏和中断各一份资源，首次账号、游戏请求分别中断，确认可恢复并保留玩家身份。使用同一浏览器原有地址的账号存档，不更改数据库。
