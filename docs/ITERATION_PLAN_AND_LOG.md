# 《人靠衣装》迭代方案与问题排查记录（Iteration Plan & Engineering Log）

> **基线提交**：`4eebd9a`（较评审基线 `e21dc33` 已新增：删除 `cust_teen_girl` 角色、修复其余 10 位 3D 人物全姿态穿模、`complete.zip` 降至 `48.06 MB`）
> **公网预览地址**：`http://8.163.63.117:85/`
> **代码仓库**：`https://github.com/mlt519666/huajian-boutique`（分支 `feat/realistic-3d-m43`）
> **交付纪律**：每完成一个批次，必须同步推送 GitHub、部署公网预览、执行自动化质检，并在本文档追加「碰到的问题 → 根本原因 → 解决方案 → 实测证据」。

---

## 一、分批次执行计划

| 批次 | 目标与核心改动 | 验收标准 | 状态 |
|---|---|---|---|
| **Batch 1** | **TapTap 一键登录 + 新手激励广告「旗舰店 1 日体验（营收转创业金）」**<br>1. 前端 TapTap 一键登录入口（`window.tap.login()` / OAuth 桥接）+ 后端 `/auth/taptap` 验签、游客一键绑定迁移、无密码账号注销兼容<br>2. 新增第 14 个广告位 `ad_flagship_trial`（新店终身限 1 次，HMAC-SHA256 验票 + 防重）；独立沙盒态体验 1 天满配旗舰店，结转净营收折算创业补贴（保底 ¥120 + 净营收 30%，封顶 ¥350），不看广告保留完整 ¥880 起步与首日免租<br>3. 梳理登录页原免费 `showcase` 入口冲突，保留 URL `?showcase=1` 供内部验收 | 1. TapTap 登录/绑定/防重单测与浏览器回归全绿<br>2. 新注册双选流（直接 ¥880 开店 vs 看广告体验 1 天旗舰店带走补贴）闭环完整，沙盒数据零泄漏回新店<br>3. 公网预览与 GitHub 同步可用 | ✅ 已完成 |
| **Batch 2** | **广告通胀收敛（7/14/30 日平衡）+ 低端机上下文恢复稳定性加固**<br>1. 收敛 `ad_vip_visit`（好评 +2→+1，现金 ¥160/260/360→¥90/130/160，热潮 45s）、`ad_daily_bonus`（20%→15%，上限 ¥110）、`ad_relief`（¥120→¥85）与 `adDailyCashCap`（¥350→¥160）<br>2. 品牌等级改分段曲线（Lv.1–4 每 2 好评 1 级保护无广告体验，Lv.5 起每 3 好评 1 级防通胀）<br>3. 修复 `webglcontextrestored` 首帧竞态偶发 `glError: 1282`（`storeBatches.reset()` + 全通道 PBR/骨骼纹理重置 + 首帧落盘确认） | 1. 含新手体验补贴在内的 7/14/30 日模拟：日常广告现金占比 ≤20%（实测 19.2%/17.6%/16.9%）、7 日店级 Lv.6<br>2. `qa_texture_budget.py low` 连续 2 轮上下文丢失/恢复零 `glError` | ✅ 已完成 |
| **Batch 3** | **开局双层减负 + 第一人称防眩晕回正/工位瞬切 + 首单触屏容错 + 线上埋点聚合**<br>1. 严格分层开局弹窗：第 1 层仅保留 TapTap 一键登录 / 账密登录注册 / 游客入口（零滚动条）；第 2 层承接首日布置与「广告旗舰体验 vs 不看广告 ¥880 直接开店」<br>2. HUD 新增「一键回正视角」+ 6 大工位快捷瞬切浮层（收银台/展区/改衣台/设计台/后场/电梯）<br>3. 首单触屏容错：抓握半径 31→52px、条码激光窗口放大、判定 320→240ms，并新增可选「辅助完成本步 / 辅助扫码」按钮<br>4. 服务端新增 `telemetry_daily` 脱敏聚合表与 `GET /api/diagnostics`，公网预览开启 `SHOP_DIAGNOSTICS=1` | 1. 第 1/2 层弹窗无滚动条且层次清晰；回正/瞬切/辅助扫码端到端通过<br>2. 公网 `/api/events`、`/api/client_error`、`/api/diagnostics` 正常采集脱敏漏斗指标 | ✅ 已完成 |
| **Batch 4** | **轻留存钩子 + 10 位 3D 人物图鉴回流 + 商店页实拍素材**<br>1. 新增 7 日签到、每日限时订单、周流行趋势（色系/品类标签溢价），成就扩充至 15–20 项<br>2. 将 10 位真实 3D 人物档案接入 VIP 委托、熟客回头与普通订单偏好台词<br>3. 重录最新 30–60s 首单录屏，补齐打烊日报/广告角标/图鉴完整 UI/旗舰体验日截图 | 1. 留存功能单测与全量回归通过<br>2. 商店页素材全部围绕「第一人称 3D 实景开店」定位产出 | 已实现 · 见 LOG-019 和 [实拍](batch4/first-sale.mp4) |
| **Batch 5** | **GLB 资产压缩瘦身 + 真机矩阵与 TapTap 正式上架联调**<br>1. 按 TapTap 包体规则推进 GLB 几何/贴图压缩与 `gallery/cast/catalog` 按需优化<br>2. 配合外部条件完成：TapTap 正式 `Client ID / Secret`、真实 `adUnitId` 与服务端回调、域名 HTTPS/ICP、Android 低端机与 iOS WebView 实测、3–5 人无提示盲测 | 1. 包体与首屏满足 TapTap 实测规范<br>2. 真机 FPS、内存、温升、广告与登录全部实测留证 | 进行中。5A（几何压缩与分包）与 5B（贴图 WebP 压缩、低配显存管控与上下文恢复零报错）已完成，5C–5E 待真机与正式配置 |

---

## 二、问题排查与完善记录（实时滚动更新）

### 基线记录 · 2026-12-28（Commit `4eebd9a`，人物清理与全角色穿模精修）

| 编号 | 碰到的问题 | 根本原因 | 解决方案 | 验收证据 |
|---|---|---|---|---|
| **LOG-001** | `cust_teen_girl`（许嘉宁）建模观感不佳需删除，但直接删 GLB 导致 `qa_cast_lod.py` / `qa_interior.py` 断言失败 | `cast_lod2.bin` 原覆盖 31 个活跃角色子网格；删除单网格角色 `cust_teen_girl_lod1.glb` 后运行时匹配数从 31 降至 30，同时 `scene.js` 女客取模 `%5` 会落空 | 清理 `CAST_ROSTER`、`SKINNED_SPECS`（女客取模改 `%4`）、`qa_detour.py` 等待键，并同步断言为 `matched==30`；不破坏其余角色顶点数以维持远景 LOD 兼容 | `qa_cast_lod.py`、`qa_interior.py`、`qa_taptap_package.py` 全绿；线上 `cust_teen_girl_lod0.glb` 返回 404 |
| **LOG-002** | 其余 10 位角色中，6 位女客/女童在行走与站姿下出现手腕穿入裙摆/胯部，且长风衣角色（顾清韵）跨步时左前衣摆露出深色裤腿菱形穿模 | 共享光学动捕 `walk_female` 摆臂贴近中线；Avaturn 骨架默认 T-Pose 角度大于 Hunyuan A-Pose，单调上臂外展易出现“架肘”；长风衣内层裤腿与外层衣摆骨骼权重在大幅屈膝时分离 | 在 `char-asset-pipeline.js` 中实时测算角色胯宽 `hipW` 与下摆宽 `hemW`，对不同体型施加差异化上臂外展 `armClear` + 前臂自然伸展 `foreArmRelax`；对长风衣角色在行走中温和约束大腿与膝盖屈伸幅度 | `.local/cast_audit/audit-final-lod0.jpg`、`audit-final-lod1.jpg`、`audit-coat-cycle.jpg`（8 帧步态周期零穿模） |
| **LOG-003** | 全量质检跑 `qa_texture_budget.py low` 时，`restoreContext()` 后偶发 1 次 `glError: 1282`（`GL_INVALID_OPERATION`），复跑通过 | WebGL 上下文恢复事件与主渲染循环存在短时竞态，部分材质/阴影贴图重建前发生了一次绘制提交 | **已列入 Batch 2 修复**：在 `webglcontextrestored` 重建完成前加显式暂停门控，并增加连续丢失/恢复压测 | 复跑 `qa_texture_budget.py low` 通过，Batch 2 彻底消除竞态 |

---

### Batch 1 记录 · 2026-12-28（TapTap 一键登录 + 新手旗舰店 1 日激励体验）

| 编号 | 碰到的问题 | 根本原因 | 解决方案 | 验收证据 |
|---|---|---|---|---|
| **LOG-004** | `ad_flagship_trial` 在开局未 `setup` 前触发，若沿用 `run()` 底部统一落账逻辑会在早退 `return view()` 时跳过 `adJournal` 持久化，导致同凭证重放风险；同时现有 `verify_ad_forgery.py` 遍历 `AD_ACTIONS` 默认使用已建店状态 | `ad_flagship_trial` 必须在 `check(room['setup'])` 前执行，且必须独立提交防重日志并严禁将沙盒资金/楼层/好评带回新店 | 在 `ad_flagship_trial` 事务内显式持久化 `me['adJournal']`；引入独立 `me['flagshipTrial']` 沙盒态并在体验期间禁止 `open`/`branch`/好友协作外泄；`finish_flagship_trial` 严格按 `min(350, 120 + max(0, profit)*0.30)` 折算创业补贴并彻底清空沙盒态；同步扩展 `verify_ad_forgery.py` 覆盖全部 14 个广告位 | `python verify_ad_forgery.py` 14 项全绿；`PROD_TAPTAP_SECURITY_OK` 验证生产态拒绝预览接口（404/403）及伪造签名（401） |
| **LOG-005** | 浏览器 E2E 测试中，模拟激励视频 3 秒倒计时结束后偶发长时间停在“验签中…”并触发超时 | 两个叠加原因：（1）`runPreviewAdModal` 最初按 `setInterval(100)` 的 `step++` 计次，高清 `scene.js` 编译 WebGL 着色器阻塞主线程数秒时会把 3 秒倒计时拉长数倍；（2）HTTP/1.1 同源 6 连接池被后台 35+ 个 GLB 预加载占满，普通优先级 `fetch('/api/preview_ad_receipt')` 与 `POST /api` 被排在模型队列后面 | 倒计时改为基于真实单调时钟 `performance.now() - started >= 3000`；为 `/api/preview_ad_receipt` 与 `sync()` 写接口显式加上 `priority: 'high'` 抢占队头 | `python verify_batch1_taptap_trial.py` 端到端通过（`BROWSER_BATCH1_E2E_OK`） |
| **LOG-006** | 开启旗舰店体验后，在轻量首屏 `#earlyStore` 尚未移交给高清场景前，顶部 `#trialBanner` 体验横幅不可见 | （1）`draw()` 在 `if(!window.floor3d) return` 处提前返回，未执行横幅渲染；（2）`#trialBanner` 最初放在 `.play` 内，被 `.play` 层叠上下文压在 `#earlyStore`（`z-index: 91`）下方 | 抽出 `renderTrialBanner()` 在 `draw()` 提前返回前调用，并将 `#trialBanner` 移至 `<body>` 根级（`z-index: 95`）确保秒级可见 | `.local/batch1/03-flagship-trial-live.png`、`.local/batch1/04-starter-with-bonus.png` |
| **LOG-007** | 公网部署后实测 `POST http://8.163.63.117:85/api/preview_ad_receipt` 返回 Nginx 404 | `deploy/boutique.conf` 的正则反代白名单仅放行了 `/api(?:/(?:health\|events\|client_error))?` 与 `/auth/(login\|register\|me\|logout\|delete)`，未包含新增的 `/auth/taptap` 与 `/api/preview_ad_receipt` | 在 `deploy/boutique.conf` 放行 `taptap` 与 `preview_ad_receipt`（生产未设 `SHOP_PREVIEW_SANDBOX=1` 时后端仍直接返回 404），校验 `nginx -t` 并平滑 reload | 公网实测 `/auth/me`、`/auth/taptap`、`/api/preview_ad_receipt` 全程 HTTP 200 |
| **LOG-008** | 15 步新手教学期间玩家可随意点击其他 HUD/面板/3D 道具或加购大量货物导致资金花完、后续招聘（¥180）/扩建（¥200）无法继续；另发现在聚焦高亮 `hireCard` 时卡片内深色文字与深绿底对比偏低 | 原指引仅给目标加 `.practiceFocus` 呼吸框，未置灰/禁点非目标控件，也未对无关消费接口加教学锁；`.hireCard` 子元素字色覆盖了 `.practiceFocus` 浅字色 | 新增四层强引导保护：（1）`body.coachLock` + `dialog.coachModalLock` + `#coachBackdrop` 强制非目标按钮/输入框置灰禁点；（2）捕获阶段 `click`/`keydown` 与 `window.prop`/`window.station` 拦截误触；（3）`sync()` 增加 `coachSpendBlocked` 硬拦截，杜绝教学期内无关消费花光钱（并保留 `#coachLine` 内联「跳过教学」出口）；（4）旗舰店 1 日体验期内不抢占开店教学，并修正 `.hireCard.practiceFocus` 文字对比度 | `verify_coach_lock.py`、`verify_touch.py 844x390`（15 步全通）、`verify_batch1_taptap_trial.py` 全绿；截图 `.local/coach_lock/01–03.png` |

---

### Batch 2 记录 · 2026-12-28（广告通胀收敛 + 低端机 WebGL 上下文恢复加固）

| 编号 | 碰到的问题 | 根本原因 | 解决方案 | 验收证据 |
|---|---|---|---|---|
| **LOG-009** | 收敛广告通胀时，初试 `adDailyCashCap = 180` 在 7 日模型中日常广告现金占比为 21.0%（略超 20% 门槛）；另外改用分段品牌曲线后，`showcase` 预设 `brandReviews=15` 从 Lv.8 落到 Lv.7 导致 `test_game.py` 断言失败 | （1）首周基础销量低（6–12 件/天），日帽 ¥180 仍略高；（2）Lv.5 起改为 3 好评/级后，Lv.8 需 `6 + 4×3 = 18` 条好评 | 将日帽进一步收紧至 `¥160`（`ad_vip_visit` ¥90/130/160 +1 好评、`ad_daily_bonus` 15% 上限 ¥110、`ad_relief` 上限 ¥85）并统一收归 `config/balance.json:adRewards`；同步将 `showcase`/`ad_flagship_trial` 预设好评调整为 `18` 保持旗舰展示 Lv.8，更新 `test_game.py`/`test_offer.py`/`verify_ad_forgery.py` | `simulate_ad_week.py` 7/14/30 日日常占比 19.2% / 17.6% / 16.9%，7 日 Lv.6（原 Lv.10）；50 项单测与 14 项广告契约全绿 |
| **LOG-010** | 解决 `LOG-003` 遗留：低配环境 `WEBGL_lose_context` 恢复瞬间偶发 `glError: 1282`（`GL_INVALID_OPERATION`） | 排查发现 4 处根因：（1）`store-batches.js` 缓存的 `BatchedMesh` 持有旧上下文 GPU `DataTexture`（`_matricesTexture`/`_colorsTexture`），恢复后未释放重建；（2）`SkinnedMesh` 的 `skeleton.boneTexture` 与 PBR 多通道贴图（`normal/roughness/ao` 等）未标 `needsUpdate`；（3）对已失效上下文的 `studioEnv` 调用 `dispose()` 触发无效句柄删除；（4）`contextRestores++` 在首帧绘制完成前即自增 | 为 `storeBatches` 新增 `draw.reset()` 并在 `webglcontextrestored` 清空重建批次与 `R.resetState()`；全量标记 8 类 PBR 通道、`railBatches` 实例矩阵与 `skeleton.boneTexture` 刷新；不销毁已失活的旧 PMREM 句柄；改为首帧恢复渲染落盘后再递増 `contextRestores`；并在 `qa_texture_budget.py` 升级为连续 2 轮丢失/恢复压测 | `qa_texture_budget.py low`：`RESTORE_1` 与 `RESTORE_2` 均 `glError: 0`，`gpuTextures` 稳定（454 → 452 无泄漏）；`qa_interior.py` 入口 329 calls |

---

### Batch 3 记录 · 2026-12-28（开局双层减负 + 回正/瞬切 + 收银辅助 + 脱敏埋点聚合）

| 编号 | 碰到的问题 | 根本原因 | 解决方案 | 验收证据 |
|---|---|---|---|---|
| **LOG-011** | 用户验收截图反馈第 1 层登录卡内容过多出现右侧滚动条，把账号登录、新手广告旗舰体验与游客入口挤在同一屏 | Batch 1 同时在 Step 1 和 Step 2 渲染了 `trialOfferCard`，导致账号入口卡片高度超出常规横屏视口 | 严格按两层拆分：Step 1 仅保留 TapTap 一键登录 / 账号密码 / 「以游客身份继续 →」（彻底消除滚动条），Step 2 集中呈现首日布置与「看广告体验 1 天旗舰店 vs 不看广告 ¥880 直接开店」；同步更新 `verify_batch1_taptap_trial.py` 与 `verify_batch3_ux_diag.py` 强制校验 Step 1 零溢出 | `.local/batch3/01-step1-clean-auth.png`、`.local/batch3/02-step2-setup-and-ad.png` |
| **LOG-012** | 第一人称手机端易仰俯眩晕/迷路，触屏拖拽条码扫码容错偏窄，且线上无法查看脱敏试玩漏斗 | 缺少水平回正与安全避障瞬切接口；`workshop.js` 抓取阈值 31px 与激光窗 `0.073×0.058` 对拇指较苛刻；`server.py` 仅将 `shop_event` 打印到 stdout 未落表聚合 | 在 `scene.js` 实现 `recenter()` 与带 `free()` 避障检测的 `teleport()`，HUD 增加「回正」与 6 工位「瞬切」浮层（教学强锁期自动置灰）；`workshop.js` 放宽触控半径至 52px / 激光窗至 `0.115×0.092` 并提供可选 `#assistWork` 一键辅助；`server.py` 新增 `telemetry_daily` 聚合表与 `GET /api/diagnostics`（未开开关返回 404），公网开启 `SHOP_DIAGNOSTICS=1` | `verify_batch3_ux_diag.py`、`verify_batch1_taptap_trial.py`、`verify_coach_lock.py`、50 项单测与 H5 冒烟全绿；截图 `.local/batch3/03–04.png` |
| **LOG-013** | 用户核验反馈第 1 层登录卡底部「直接 ¥880 快速开店」冗余，且 TapTap 一键登录按钮放在输入框上方显得割裂 | Batch 3 保留了旧 `quickStart` 快捷链接，且 `openAuthCardHtml()` 先渲染 TapTap 按钮再渲染登录表单 | 将账号登录/注册框整体上移至顶部，3 个主操作按钮（账密登录 / TapTap 一键登录 / 游客进入下一步）统一归拢至底部，删除底部冗余 `quickStart` 链接；同步更新端到端测试走标准两层路径 | `.local/batch3/01-step1-clean-auth.png`（零溢出、按钮分组统一） |
| **LOG-014** | 教学第 9/15 步「补满同款货架」扛箱走到衣架旁后，第一人称视角仍朝北对着改衣台与收银台，未自动转向面向货架 | 双重根因：（1）`goto()` 自动寻路到达时未设置 `stoppedAt`，导致 `updateFocus()` 根本未触发；（2）`faceTarget()` 对非显式调用限制了 `abs(turn) > 0.98 rad`（约 56°），从后场走向前排衣架需转向 150°–180° 时被直接拦截；另顺手修正 `recenter()`/`teleport()` 的 X 轴朝向符号（匹配 `camera.rotation.y = -yaw`） | 自动寻路抵达置 `autoArrived = true; stoppedAt = t - 200`，且扛箱到架与自动寻路抵达均传 `explicit = true` 放行全角度平滑转向（0.20–0.52s），确保一到货架正中面向衣架 | `verify_batch3_ux_diag.py` 实测 `dot > 0.92`；截图 `.local/batch3/05-rack-facing-after-route.png` |
| **LOG-015** | 用户验收反馈三大体验缺口：（1）「亲自持货推荐」在货架无现货时仅显示纯文本死胡同，无指路按钮；（2）「持衣推销」未把视角转到货架宽幅正面，且未教玩家如何划拉/拿取衣服；（3）教程未介绍顶部菜单与 360° 单品/全店检视、人物图鉴等核心功能 | （1）多处空态/前置弹窗（推销、海报、自助机、日报、专柜、VIP 委托、后场收货台、队首缺货/超预算）缺一键带路 CTA；（2）`takeFromRack()` 在距离 >2.4m 时不自动寻路，且直接沿直线靠近易停在货架窄侧边，缺少分步取衣/划拉引导；（3）15/15 步教学结束过简，检视总台（B）与单品检视（V）隐藏较深 | （1）新增 `.guidedEmpty` 统一指路卡片，覆盖推销/海报/自助机/日报/专柜/VIP 委托/后场/队首顾客全部空态与前置条件；（2）实现 `rackFrontSpot()` 计算货架宽幅正面落位（1.08m），抵达后强制 `faceTarget(..., true)` 正对挂衣区，新增教程级 `1/2 · 持衣推销取样`（动画提示「按住向下划拉」/「轻点」+「正对货架」+「快捷取一件」）、拖拽底部落区 `#gripDropZone` 与 `2/2`「带我找顾客」自动带路；（3）新增「菜单与全功能导览」（`openPage('menuTour')`）接入第 15/15 步教学、店务抽屉与玩法说明书，重点突出 V/B 360° 检视与 C 人物图鉴并支持一键体验 | `verify_pitch_and_tour.py`、`verify_coach_lock.py`、`verify_batch3_ux_diag.py`、50 项单测与 H5 打包质检全绿；实测正面朝向 `dot = 0.9888`；截图 `.local/pitch_tour/01–05.png` |
| **LOG-016** | `verify_pitch_and_tour.py` 自动化测试中发现两处实机隐蔽问题：（1）`updatePitchGuide` 最初设到达阈值 `0.48m` 会提前在货架偏心处停步；（2）高峰排队 4 位顾客时，顾客购物篮会临时占用所有 `displayItems` 的 `claim` 标记，导致货架仍有 `shelf > 0` 且可见挂衣却点不动「快捷取一件」 | （1）距目标点 0.48m 提前 `stopMotion()` 导致人物停在通道斜角而非货架正中；（2）`findRackPiece` 与 `takeSample` 仅接受 `!a.claim`，未兼容服务端仍判定 `shelf[sku] > 0` 的高峰排队场景 | （1）到达阈值收紧至 `dist < 0.14 || !goal.length` 确保停靠在货架宽幅正中；（2）`findRackPiece` 优先选未占用挂衣，高峰全部被购物篮临时标记时允许回退选取在架可见挂衣并经 `takeSample(piece, true)` 走服务端实时库存校验 | `verify_pitch_and_tour.py` 在排队 4 位场景下一次通过，端到端 `01–05` 截图与 `MASTER_INSPECT_OPENED`/`CAST_BOOK_OPENED` 全绿 |
| **LOG-017** | 旗舰店邀请从开局移至教学结束 | 旧版结算会重建新店，覆盖已有进度。改为完成教学后空闲时邀请一次，跳过只保留福利入口，结束时恢复原店并补偿排队时间 | 916d913 · Edge 无头预览广告，从末步验证稍后、取消、重试和回店。双店序列化恢复、14 个广告位、50 项单测与游客开店回归通过。未测正式广告和真机 |
| **LOG-018** | 采购后衣服预览消失，旗舰店邀请缺少收益和回访入口 | 旧 close 事件误清理重开的预览，增加生命周期检查与同款矢量占位。实景邀请说明体验资产与补贴，15 秒后缩到顶部 | 7d7bc51 · 本地 Edge 模拟采购 3 件、邀请与菜单回访、740×360 详情按钮、H5 包通过。公网预览已切换，未测手机真机或正式广告 |
| **LOG-019** | 体验可通过暂停滞留，结束体验时偶发空画面，开局和回访缺少动机 | 体验限现实 600 秒或一次打烊，过时请求优先恢复原店并结算。切店时由场景更新统一退出装修，避免用原店货品重画旧陈列。接店前情、签到、订单加奖、周流行、18 项成就与人物回访接入。 | 以 9510711 为基线。57 项单测，签名激励回归，独立存档下单和图鉴回访。浏览器以缩短测试存档截止时间的方式复测自动退出。留存、剧情跳过率、真机与正式广告未测。 |
| **LOG-020** | H5 全包与首屏资源混用，模型传输偏大 | 几何属性统一精度且图鉴与卖场分卷缺少独立启动验收 | 构建时转换 29 个 GLB，统一检视与卖场模块版本，拆出 startup | 全包 48,313,024 → 43,642,010 字节，登录独立包 14,736,517 字节。详见 [5A](t5-package.md) |
| **LOG-021** | （1）GLB 嵌入贴图仍占 14.21 MB（含多张 768px PNG 与 2048px JPEG）；（2）低端机卖场角色贴图常驻偏高、图鉴关闭后未释放已看模型；（3）`qa_texture_budget.py low` 双轮 `WEBGL_lose_context` 恢复后出现 `INVALID_OPERATION`（`glError: 1282`） | （1）5A 仅压缩几何属性未压缩嵌入贴图；（2）`RealCharacterPipeline` 未按低内存限幅缩放 `_lod1` 贴图，图鉴缓存无回收机制且低配默认加载 `_lod0`；（3）Three.js 恢复上下文后不会解绑旧对象上的 `dispose` 监听器，且 `storeBatches.reset()` 与副渲染器恢复时向新上下文调用了旧句柄 `.dispose()` | （1）`online/compact_glb.py` 增加构建期 `EXT_texture_webp` 贴图压缩（数据图无损、颜色图高画质 WebP），`glb.js` 兼容解析；（2）`RealCharacterPipeline` 低配限幅缩放 `_lod1` 贴图并关闭源 `ImageBitmap`、提供 `releaseModel()`，图鉴默认低配轻量 + 手动切换高清 + 关闭释放；（3）`storeBatches.reset(false)` + `guardRestoredContext()` 拦截跨上下文死句柄释放 | 30 个 GLB 降至 49.82 MB（86 张贴图 -55.8%），`complete.zip` 降至 33.76 MB、`startup.zip` 12.22 MB、`gallery.zip` 11.34 MB；低配 1F 显存 66.2 → 51.59 MiB、多楼层返 1F 72.44 → 53.56 MB；双轮恢复 `glError=0` 且零 `INVALID_OPERATION` 警告；57 单测与全套 QA 通过。详见 [5B](t5-package.md) |

---

*（后续每完成一个批次，将按 `Batch 4`、`Batch 5`… 顺序在此追加问题记录、实测指标、GitHub Commit 与公网验收入口。）*
