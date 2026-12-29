# 人靠衣装｜分阶段开发与验收计划

基线为 2026-12-19 的《PRD重构大框架模板.md》V2.0 Draft，SHA-256 为 A0C020E31DB4531F769D61808B216F3079A1A5AAD5ED2D1D2610488CD28B2829。旧代码 cd156df 仅作候选实现。新文档的硬性条款优先于旧版、启发文字和示例值。每阶段交付可玩构建、变更清单、回归结果和未通过项，未过门槛不标完成。

[打开 Cloudflare 单店试玩（M1）](https://yizhuang-m1-preview.pig-ong.workers.dev/) ｜ [打开 Cloudflare 权威多人与 8 层扩建预览（M2/M3）](https://yizhuang-m23-online.pig-ong.workers.dev/) ｜ 横屏，选择货源、色调、货架位置与朝向后开门。左轮盘或 WASD 行走，拖动看向工位，固定横屏 70° / 竖屏 86° 基准视野，靠近工位或摊位停稳后自动对准中心，靠近后点击实物或按 E。

- **M2/M3 满配体验账号（独立 Durable Object 预览房）**：
  - 房主满配旗舰号（`林主理人 · 满配旗舰`，玩家 ID `RK-D123DC`，¥128,800、Lv.5 满移速、B1～4F 已建且可继续扩建 5F～7F 至 8 层满层、3 店连锁、6 名高阶员工）：`https://yizhuang-m23-online.pig-ong.workers.dev/demo/vip-host`
  - 协店好友体验号（`苏主理人 · 协店好友`，玩家 ID `RK-773010`，已在同一房间且与房主互为好友，建议在无痕窗口或另一台设备打开）：`https://yizhuang-m23-online.pig-ong.workers.dev/demo/vip-friend`
  - 重置满配体验房：`https://yizhuang-m23-online.pig-ong.workers.dev/demo/reset`
  - 双端公网 E2E 回归（[verify_online_m23.py](../verify_online_m23.py)）：实测房主加载满配数据、在线扩建 5F/6F/7F 至 8 层满层并刷新持久化、生成专属邀请链接、第二独立浏览器上下文打开链接自动进房、跨端实时发送预设短语“补货”及服务台结算发薪/平台补贴/亲密度 +10，双端 0 页面报错。

## 01 · M1-A 第一人称与开店（已交付首轮试玩）

- 按第 1、3、9 章保留 Three.js + WebGL 2、程序化场景、双手、单轮盘和 70%～130% 缩放。排除点击地面移动。顶栏按 9.3 的详细清单显示时间、倍速、资金、区域，收起满意度、等级和单人联机信息。
- 试玩与正式账户隔离。首批 3 件、现金 880 元为当前测试参数，后续由表配置。高配旗舰仅用于独立测试，不允许在经营存档中通过 URL 解锁。旧版联机、分店和施工入口不参与本轮验收。
- 已验证 Edge 915×412 触屏模拟开店、键盘移动、滚轮 105%、刷新恢复、首批 3 = 在架 2 + 试穿 1。Python 33 项与 JS 规则回放通过。尚未验证真实手机、长时间营业、跨版本迁移和线上登录后流程。初测发现顾客近距离遮挡视线，下一轮调整出生点和行走避让。

## 02 · M1-B 一天的经营闭环（首批采购改动已交付）

公开 H5 版本采用独立 JS 规则。电脑提供即时与次日两种模式。货到门口后按验收、扛箱、逐件或整箱上架的顺序操作。旧版未到货订单在首次读取时补订单号与在途账。到货待验仍属在途，验收后计入仓库，扛箱中的余量仍在仓库账内。每款独立对账，试穿算货架占用。客人自带衣物不占用店内裁剪库存。

本轮可调试验值为每箱 3 件、次日九折、每款每天最多 60 件、同时待收 8 单。订货时全额扣款，验收后按移动加权平均成本计算。仅覆盖核心款采购，完整裁剪预留及多店资产计价待开发。Python 本地服务仍为旧规则，不用于本阶段发行。

Edge 横屏模拟验证开店、移动、缩放和读档。采购浏览器用例替换工位坐标，验证两种模式切换、即时下单、到货、验收、扛箱与刷新。JS 回放验证重复下单、提前或重复验收、上架、支付装袋、跨天、成本结转与逐款错账拦截。尚未完成真人走位全流程与真机性能测试。

### M1-B.2 操作与收银

横滑方向已对齐键盘，右滑右看，上滑抬头。收银流程保存扫描件数、收款确认、装袋件数，重新进入收银台续接。付款前锁价 150 秒，逾期重新报价。付款后等到递客才确认营业收入、销货成本和库存扣减。打烊先等待当前票据处理，禁止跳客、二次收款或自助抢单。连续收银自动更新顾客编号。缺货、超预算、等待试穿归还分开提示。

日报在关店时保存利润、现金流、库存资产与五账快照，补充畅销、架上缺货和口碑变化。升级前旧档未记录的期初现金不推算。其他净收支按现金差额列示，跨店及托管余额待补。

验证用 python verify_checkout.py、python verify_report.py 与 node online/verify-game.mjs。Edge 915×412 模拟四向触摸，替换工位坐标后拖动实物、扫码、收款、刷新、装袋、再刷新、递客与下一位扫码。另验打烊和次日开门。未进行 TapTap 宿主真机验收。

### M1-B.3 采购异常、流水与顾客通行

- 第 4.3 章。店务电脑内点“采购单”可查看待收货及最近 64 笔处理记录，到货前可二次确认撤单。即时单未到货全退，次日预付单取消扣定金。到货后在门口验收，按订货时单价退还少发差额。数量以规则层记录为准，重复请求不重复退钱。旧档订单无定金记录时免扣。
- 本轮试用 [供应商配置](../config/suppliers.json)。基础款一款对应一家供货商，每店每天每款最多 60 件，撤单释放同日额度。次日单预付含 10% 定金，按游戏货币精度取到角。单批供货上限按供货商为 15、18、21、24、27、30 件，超出部分显示限发提示并在验收时退款。该模型模拟供货不足，未接外部库存系统。即时发货约 8 秒。
- 第 5.1 章。货架交互点优先选可达空位，阻断斜穿障碍角，只有前进受阻才重新计算绕路。试穿依据实际试衣占用记录。耐心由规则层计算，顾客表情和高峰倒计时共用。队首超时降满意度，不强制跑单。
- 第 8、9 章。点顶栏现金，展开“资金流水”查看当日明细。打烊日报保留当日流水快照，列示撤单损失、采购退款和缺货率。款号按分配到货架的款式去重计算，架上数量为零计为缺货。试玩预警线暂取 50%。不追补旧版没记下的历史流水。
- Edge 915×412 模拟横屏，python verify_orders.py 测试撤单、少发、跨日与刷新，替换工位坐标。18 件次日单实收 15 件，退款 91.8 元，结余 331.8 元。python verify_m1_crowd.py 高峰采样 26 次，最多 9 名顾客可见，观察到 3 名排队。该样本不能证明满载帧率、所有布局通行或真机表现。另通过即时订货、收银续接、日报脚本与 JS 规则回放。

### M1-B.4 镜头防抖、固定视野、工位/摊位对准与货架陈列统一

- 按用户反馈与第 3.1 章调整第一人称操控：去除行走镜头上下起伏与松手滑行惯性，移除双指捏合与滚轮 FOV 缩放及界面缩放入口，固定横屏 70°、竖屏 86° 基准视野（忽略旧档保存的缩放比例），滚轮仅保留旋转手持试穿/检视物功能。
- 新增工位与摊位停稳自动对准：玩家通过轮盘或键盘走到固定工位（收银台、店务电脑、裁剪台、整理台、设计台）、有待收货箱的收货区或陈列货架/摊位附近时，若站位偏离正中且大致朝向目标，松手停稳后视角平滑对准台面/摊位正中；进入工位时主动对准工作面；玩家随时划屏或按方向键即可立即接管视角，不会被强行拉回。
- 按第 4.2 章新增共享规则模块 [display.js](../public/display.js)（`ShopDisplay`），统一账本规则层（`online/game.mjs`）、装修界面（`public/app.js`）与 3D 场景（`public/scene.js`）的货架容量、陈列标签匹配（`E_TAG_MISMATCH`）及按架分配算法：单人模特台 1 套、双人模特台 2 套、展示台上限 8 件，长挂款需使用礼服长挂架/模特台/玻璃柜，高价值款需使用玻璃展示柜。
- 修正 3D 陈列渲染与账本不一致问题：同款多架按各架实际容量轮询分配，售罄时隐藏样衣但保留可点击价签，一楼扩展陈列货架按实际分配件数渲染真实衣物与价签；旧档读取时若货架存量超过新容量上限，自动将超出件数退回仓库并保持五账守恒。
- 回归验证：`node online/verify-game.mjs`、`python -m unittest`（33 项）、`python online/package_taptap.py`、`node online/build.mjs`、`node online/private-build.mjs` 及 Edge 915×412 触屏模拟 6 项脚本（`verify_camera.py`、`verify_checkout.py`、`verify_m1.py`、`verify_orders.py`、`verify_report.py`、`verify_m1_crowd.py`）全部通过，无页面报错。并已部署至独立 Cloudflare Worker 预览站 `https://yizhuang-m1-preview.pig-ong.workers.dev/`，公网实测 `verify_camera.py` 通过（0 报错、0 缺资源）。尚未进行真机性能与 TapTap 宿主真机验收。

### 后续验收清单

1. 依第 4、11 章将基础 6 款、10 货架原型、批发商和货运参数拆为带版本的数据表。逐项映射旧设施、款式、原创版型，未知资产入待恢复清单。取消旧目录直接作为新商品池的做法。
2. 店务电脑解锁、签约、订货，核对扣款与到货时间。收货区扛箱、按容量挂叠补货、试穿、留件整理、排队。手上有箱、货架满、缺货或操作中断时明确提示去向。
3. 实物扫码、现金找零或电子支付、逐件装袋、连续接客。用同一订单重试付款、断线、刷新，验证仅成交一次。收银未完成时阻止打烊。
4. 交付首日完整录像与可复现账本。逐 SKU 验证初始与净流入合计等于仓库、货架、在途、裁剪预留、已售之和，调拨与退货按单独凭证调整。核对期初现金、每笔收支、期末余额及日报利润，避免重复计入采购和销售成本。

## 03 · M1-C 创作、成长与持久化（M1-C.1 已交付预览与回归）

- **外置带版本数据表与校验（第 4、11 章）**：新增 [balance.json](../config/balance.json)、[fixtures.json](../config/fixtures.json)、[catalog.json](../config/catalog.json) 并升级 [suppliers.json](../config/suppliers.json) 至 `schema_version: 2.0.0`，通过 [validate.mjs](../config/validate.mjs) 在构建与规则回放前强校验版本号、唯一主键、外键引用、陈列标签枚举及与 `ShopDisplay` 容量一致性。`online/game.mjs` 与单店预览构建直接读取 `balance.json` 与 `suppliers.json`。
- **创作、成长与持久化守卫**：
  - 改衣台按接单→放衣→缝制→交付完成，客人自带衣物不扣成衣库存，五账始终守恒；
  - 原创设计台按版型/面料/印花/命名/制样首批 10 件与复产 +10 件闭环，规则层与预览请求均禁止从批发商购入原创款；
  - 日报新增确定性经营建议（`bill.advice`，覆盖负现金清仓、高缺货预警、客流流失、低满意度与畅销备货）；
  - 新增设备时钟回拨保护（`now < lastTick` 时平滑校正活动计时器且不倒扣 `clockElapsed`）、旧档未知设施/款式隔离清单（`pendingRecovery`）及损坏/不兼容版本存档原样保留保护。
- **回归验证**：`node config/validate.mjs`、`node online/verify-game.mjs`、`python online/package_taptap.py`（[人靠衣装-M1B-TapTap-H5.zip](../../人靠衣装-M1B-TapTap-H5.zip)）及 Edge 915×412 触屏模拟 7 项脚本（新增 [verify_m1c.py](../verify_m1c.py) + 原 6 项）全部通过，0 页面报错。已更新至 Cloudflare 独立预览 `https://yizhuang-m1-preview.pig-ong.workers.dev/`。单人全流程已验证，待真机性能摸底后进入 M2 邀请制协作验收。

### M1-C.2 精品店 3D 室内外升级、独立自助收银通道与 280 款 3D 样品预览

- **精品店 3D 场景与静态合批优化（[scene.js](../public/scene.js)）**：重构外立面橱窗（`frontWindows`）、人感双开自动门（`entryDoors`/`senseEntrance`）、走廊地毯、壁挂样品壁龛、叠装陈列与礼品包装台，对静态装饰引入按色合批实例化（`decorPaint`/`batch(root, true)`）并支持 3 阶面积扩建下的俯视选点对齐。
- **独立自动自助收银通道（[floor.py](../floor.py)、[server.py](../server.py)、[game.mjs](../online/game.mjs)、[app.js](../public/app.js)、[scene.js](../public/scene.js)）**：摆放自助收银机后顾客自动寻路至空闲机位完成扫码、付款与装袋，与人工柜台完全并行互不锁单；自助篮子计入五账 `reserved` 预留、锁定报价、5 秒冷却、改布局未付款自动释放、打烊后已付款自动入账，自助机面板实时展示机位状态（`laneMonitor`）。
- **280 款 3D 订货样品模块拆分（[samples.js](../public/samples.js)、[verify_samples.py](../verify_samples.py)）**：独立拆分 3D 样品预览构建器并接入全量构建与 TapTap 打包清单，覆盖 280 款全量渲染检查。
- **回归验证**：`node config/validate.mjs`（8 张配置表）、`node online/verify-game.mjs`（含自助收银分流/预留/锁价/打烊用例）、`python -m unittest`（34 项）、5 项构建与 TapTap 打包、以及 8 项 Edge 浏览器回归（含 [verify_samples.py](../verify_samples.py)）全部通过，0 页面报错。

## 04 · M2 邀请制协作（M2.1 规则层与权限加固已交付）

- 新增带版本联机配置 [online_invite.json](../config/online_invite.json)（`schema_version: 2.0.0`）并纳入 [validate.mjs](../config/validate.mjs)：强制 `stranger_lobby_enabled: false`、4 类指定岗位（收银/推销宣传/服务台服务/理货）、单人单岗、单店协作上限 4 人、专属链接默认 30 分钟有效期、平台补贴每日上限 5 次及 7 条预设快捷短语。
- 严格准入与房主治理（[game.mjs](../online/game.mjs)、[app.js](../public/app.js)）：支持专属链接到期自动退薪（`E_INVITE_EXPIRED`）与房主主动撤销退薪（`revoke_invite_link`）、一键锁定/解锁房间（`toggle_room_lock`）、拉黑与解除拉黑（`block_user` / `unblock_user`）、踢出在岗协作者（`kick_invite`，自动归还手持货箱并幂等退回托管工资）、同岗位单人独占互斥锁、协作人数上限（`E_ROOM_FULL`）与预设短语沟通（`send_phrase`，禁止自由文字聊天）。
- `finishInvite` 结算/退薪增加 `settled` 幂等护栏与协作审计日志（`coopAudit`），防重放双倍发薪或退款；单店公开预览仍隔离联机入口，多人真实房间需联机权威服务（Durable Object）压测后开放。
- 回归验证：`node config/validate.mjs`、`node online/verify-game.mjs`（新增 M2 过期/撤销/锁房/岗位互斥/踢人货箱回滚/拉黑/预设短语全覆盖）及 7 项浏览器回归通过。

## 05 · M3 垂直空间与连锁（M3.1 配置表化、调拨安全与广告契约已交付）

- 外置带版本配置表 [floors_styles.json](../config/floors_styles.json)（B1 三选一、1F～7F 七种不可重复风格、T01～T05 户型与井道坐标）、[branches.json](../config/branches.json)（最多 2 间分店、60% 危机折价止损、在途上限 8 单、资产共享矩阵）与 [staff.json](../config/staff.json)（6 岗位招募/日薪/权限边界），全部纳入 [validate.mjs](../config/validate.mjs) 强校验（8 张核心配置表全部受控）。
- 垂直施工与分店治理加固（[game.mjs](../online/game.mjs)）：施工单生成唯一 `buildId` 与不可逆审计日志（`floorAudit`），未完工楼层拒绝进层/排班/布架（`E_IN_TRANSIT`），预览不扣费不占 `usedStyleIds`；存在在途调拨单时拒绝出售目标分店（`E_IN_TRANSIT`），取消调拨自动回库并保持五账守恒；分店危机六折出售记录审计日志且永久不可赎回。
- 回归验证：`node config/validate.mjs`（8 张配置表全通过）、`node online/verify-game.mjs`（含 M3 预览/开工/在途拦截卖店与激励视频回执契约全用例）及 Cloudflare 公网预览实测通过。

### M3.2 Blender 4.2 全景精细化建模、动态表情与 TapTap H5 宿主就绪

- **22 套 Blender 4.2 精细 GLB 资产与 PBR 渲染管线（[blender_assets/](../blender_assets/)、[glb.js](../public/glb.js)）**：
  - 4 类多元角色（女/男/男孩/女孩）升级为 512×512 2×2 动态表情图集（微笑/星星眼/好奇/不耐烦）+ 丝滑发丝高光与织物斜纹 PBR 贴图，实现店内选衣、试衣、员工持衣推销、排队耐心与 T台走秀实时 GPU 变脸；
  - 18 套店铺建筑、核心陈设与春日街景全部完成 Blender 4.2 精模与 AgX 棚拍验收（法式旗舰门头、弧角大理石收银台、双层水晶吊灯、大理石拱门衣架、翡翠丝绒珠宝柜、VIP 雕花试衣间、高定改衣台与线轴柜、弧角自助收银机、香氛意式咖啡吧台、大理石高定模特台、弧角中岛台、巴洛克鎏金落地镜、打卡花墙、Art-Deco 扭蛋机、丝绒弧形沙发、大理石绿植盆栽、铸铁路灯与街景长椅）；
  - 升级为单模型渐进热替换 + `.glb` 零过期缓存策略，TapTap H5 交付包控制在 ~2.3 MB，Cloudflare Worker gzip 约 2.5 MB。
- **按层显存治理、WebGL 上下文恢复与 TapTap 宿主桥接（[scene.js](../public/scene.js)、[audio.js](../public/audio.js)、[app.js](../public/app.js)、[style.css](../public/style.css)）**：
  - 切层重建时自动回收未引用楼层的 Canvas 标签贴图与织物贴图（`pruneFloorVRAM`），并新增 `window.floor3d.perf()` 帧率/P95/DrawCall/显存采样；
  - 接入 `webglcontextlost`/`webglcontextrestored` 无感恢复与 `visibilitychange`/`pagehide` 音画自动暂停恢复；
  - 新增 `window.taptapBridge` 宿主桥接与刘海屏安全区适配，激励视频广告位默认关闭且播前自动静音、播后恢复音画并向权威服务端提交回执，收银/协作/关店期间严格禁用。

## 06 · TapTap 与广告（接口先留，投放最后开）

- 确认以 [TapTap 小游戏 H5](https://developer.taptap.cn/minigameapidoc/dev/engine/h5-adaptation/) 为发行目标。保留 WebGL 2、DOM 与 Web Audio，入口为根目录 index.html，资源均为相对路径。运行 python online/package_taptap.py 打包。检测宿主 tap 后预留右上角菜单空间。待开发者测试包验证登录、存档、前后台切换、WebGL 上下文恢复和安全区。网页公开试玩与 TapTap 发行分开验收。
- 试玩构建用 ES 模块隔离存档适配器，直接复用 JS 规则。下一步把库存、订单、施工抽成带类型的共享规则模块，配置做结构校验。Python/SQLite 保留为本地对账基准，联机服务权威写账。迁移前对两端跑同一事件序列，禁止客户端直接写正式余额。
- 仅在施工计时页提供主动激励视频，预留 window.rewardedConstruction.available() 与 request({floor,branch})。默认无提供方，按钮隐藏。禁止开屏、插屏、横幅和自动弹出。收银、协作、结算、确认、重连均不展示。无填充、取消、超时、离线时继续原工期，不加长等待诱导观看。负现金救济另行评审，始终保留清仓经营路线。
- 上线前由服务端绑定玩家、施工单（`buildId`）和一次性事件，校验渠道回执、每日次数与施工状态，同一事务只完工一次。`online/game.mjs` 已实现 `skip_build` 服务端校验契约（默认关闭返回 `E_PERMISSION`；启用 `adConfig` 后强校验 `receiptId`/`buildId`/`floor`/`branch`/渠道回调签名、每日上限、收银/协作期间禁用、重复回调幂等及自然完工竞态不扣次数），并通过规则回放覆盖。测试伪造回执、重复回调、自然完工与回调竞态均已验证，实机广告后音画恢复及渠道测试包待真机联调。
- 上架门槛包括实际渠道测试包、隐私与合规审查、签名升级、断网恢复、低中端真机满载和长时内存测试。PRD 目标为移动端满载 ≥60 FPS、PC 90 FPS，当前未测。记录首屏到可操作、帧时间分位、绘制调用、峰值内存和错误样本。未通过前不提交正式发行。

## 构建与回归

运行 node online/build-preview.mjs，静态目录为 .local/m1/dist。运行 python -m unittest 和 node online/verify-game.mjs。浏览器回归需要 Playwright 与 Edge，运行 python verify_m1.py。只将静态清单和生成的站点入口发布到隔离预览，禁止上传数据库、工具目录和账号资料。

