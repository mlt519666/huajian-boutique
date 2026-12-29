# 《人靠衣装》迭代方案与问题排查记录（Iteration Plan & Engineering Log）

> **基线提交**：`4eebd9a`（较评审基线 `e21dc33` 已新增：删除 `cust_teen_girl` 角色、修复其余 10 位 3D 人物全姿态穿模、`complete.zip` 降至 `48.06 MB`）
> **公网预览地址**：`http://8.163.63.117:85/`
> **代码仓库**：`https://github.com/mlt519666/huajian-boutique`（分支 `feat/realistic-3d-m43`）
> **交付与整改纪律**：（1）碰到新问题或发起专项优化前，**必须先输出完整修改完善计划**（写清执行阶段、碰到什么问题、打算怎么解决、预期效果与验收指标）并同步记录到 GitHub；（2）每完成一个阶段/批次，必须同步推送 GitHub、部署公网预览、执行自动化质检、在本文档追加「碰到的问题 → 根本原因 → 解决方案 → 实测证据」；（3）每次完成后必须明确汇报**「本次完善的内容」**、**「还剩什么没有完成」**，并提供**GitHub 链接与公网在线预览链接**供检验。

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
| **LOG-022** | Phase A 实机硬伤止血：（1）`09-report.png` 日报底部广告按钮被弹窗底边裁切；（2）`08-cast.png` 图鉴左栏「萌娃」Tab 截断、右栏底段生硬切断且人物侧身；（3）VIP 委托/员工仍混用简笔 SVG 或仅 2 张重复头像；（4）`01-front.png` 左首图前景为顾客背面、按钮露「（预览联调）」；（5）`#assistWork` 第 0 秒常驻削弱第一人称手感；（6）`ad_airdrop_orders` 仅省 8 秒急送偏亏，福利站露 `UTC 0:00` 且灰占位卡铺屏 | 此前功能叠代未按 844×390 横屏做双栏平衡与 Tab 网格约束；未从 10 位 3D 角色批量渲染半身特写头像；首图拍照未隐藏近景路人背影与 HUD；辅助键缺少延迟/失败门控 | （1）将日报广告按钮与开门键迁入右栏 `.reportActs` 行动区；（2）`fleur-cast-book.js` 左栏改 3 列等宽 Tab 网格、右栏加底部 `mask-image` 渐隐、初始机位改 3/4 正面微笑（`yaw=-0.28`）；（3）离屏渲染全部 10 位 3D 角色暖光 256px WebP 头像（`public/portraits/cast_*.webp`），6 岗位员工与 6 项 VIP 委托全量换装 3D 头像（0 简笔 SVG）；（4）重拍无 HUD 正面黄金 3/4 `storefront_m43r6.jpg` 与 `flagship-day-v1.jpg`，登录按钮去测试后缀改淡角标；（5）`workshop.js` 将 `#assistWork` 改为停顿 5.2s 或失误 2 次后渐显（当次使用后同工位免重复等）；（6）`ad_airdrop_orders` 对核心在途单额外附赠 +1 件同款（同步计入 `ledgerIn` 五账平衡），福利站改「每日 08:00 重置（北京时间）」并折叠未触发项至 `<details class="perkFold">` | 57/57 单测 + 14/14 广告契约 + `verify_batch3_ux_diag.py`（`ALL_BATCH3_TESTS_OK`）+ `qa_taptap_package.py`（`complete.zip` 33.86 MB / `H5_ARCHIVE_SMOKE_OK`）+ Phase A 专项视觉验收（`.local/phase_a/a1–a6.png`：日报 960/844 零裁切、图鉴 6/6 Tab 无溢出、员工/委托 0 简笔 SVG）全绿 |
| **LOG-023** | **Phase A-Hotfix**：用户打开 `?showcase=1` 仍看不到满配旗舰店，且公网前 10 秒 1F 入口沙发与鞋架仍显临时方块 | 双重根因：（1）`server.py:3183` 为游客签发 1 年期 HttpOnly `shop` Cookie（且退出登录不清除），访问 `?showcase=1` 仍读回旧小店 `s.setup=true`，导致前端 `if(!s.setup && wantShowcase)` 跳过满配初始化；（2）`sofa` 与 `shoe_rack` 在 `EXTRA_PROPS` 中排队等角色加载，公网首屏前 10 秒先显占位块 | （1）前端 `?showcase=1` 附加 `X-Showcase-Preview: 1` 头且不读账号态；后端路由至独立隔离演示空间 `sc_*`（首请自动初始化 5 层满配旗舰店，绝不覆盖真实游客 `shop` Cookie 或登录账号）；（2）仅预览沙盒在「店务」抽屉底部提供「打开满配旗舰店（演示）」快捷入口；（3）将 1F 入口前景的 `sofa` 与 `shoe_rack` 提前至 `CORE_PROPS` 首批加载 | 单元测试全绿；模拟已有游客 Cookie 与已登录账号访问 `?showcase=1` 均直达 5 层 `¥28,800` 旗舰店且返回 `/` 原存档完好无损 |
| **LOG-024** | **Phase A2（5 位新 3D 人物建模接入）**：新增导购造型师（顾清辞）、茶歇咖啡师（温知行）、迎宾宣传员（苏星禾）、高级裁缝师（林婉柔）及可解锁神秘顾客（墨兰）5 套外部 52 骨骼 Avaturn GLB；首轮实机验收中发现低帧率软渲染下 `drainAvatarQueue` 超过 110ms 连续跳过导致第 6 位员工切模延后，另 5 个新 Avaturn 主体自动匹配 `cast_lod2.bin` 使远景 LOD 匹配数由 30 升至 35 | （1）原卖场仅 2 套员工皮肤按姓名分男女，6 岗位外观复用；（2）`drainAvatarQueue` 在 `prevFrameMs > 110` 时无条件跳过升级；（3）新 5 模型与现有 Avaturn 基础体拓扑一致，自动获益远景 LOD（30→35） | （1）保留全部原始模型不动，为 5 个新 GLB 生成双档优化资产（LOD0 1024px 脸/768px 服装，LOD1 512px 脸/384px 服装；保留 `promoter` `MASK` 透明通道）及构建期 WebP+量化压包；（2）通过 12 帧全姿态防穿模审计（含 8 帧步态周期；`cust_mystery_vip` 自动触发 `longCoat`/`wideHip` 长袍步幅防穿模保护，60/60 帧零穿模）；（3）离屏渲染 5 张 256×256 巴黎暖光 3D 半身像并全量接入 6/6 岗位员工管理、招募卡与 `3D 档案` 直达；（4）`scene.js` 升级按 `staffRole` 精准绑定 6 岗位专属模型与街区外宣/持衣推销角色，并给 `drainAvatarQueue` 增防饥饿保护（每 6 帧至少推进 1 次）；（5）服务端与图鉴打通神秘顾客「店铺 Lv.3 / 扩建 2F / 剧情第 2 章」解锁机制（未解锁显锁态与线索，解锁后随机暗访到店自带 +¥45 鉴赏预算加价并解封 360° 3D 图鉴） | 57/57 单测 + 14/14 广告契约 + `GLB_OK 40`（130 张 WebP 贴图 -55.7%，`startup.zip` 16.26 MB < 20 MB 红线）+ `qa_taptap_package.py`（480 网格解码通过）+ `qa_texture_budget.py low`（双轮恢复 `glError=0`）+ `qa_cast_lod.py` / `qa_interior.py`（`matched=35`）+ 12 帧防穿模表 `.local/cast_audit/new5_walk_audit.jpg` 与实景 E2E（`.local/new5_qa/01–08.png`）全绿 |
| **LOG-025** | **Phase B（融合细节策划初评：前端全面去 AI 味、服装手作店视觉系统、柔暖图鉴画册与首日广告分层）**：`style.css` 存在 60 处线性渐变与 `transition: all`；经营/手账/福利站存在卡片套娃与双层阴影；`app.js`/`fleur-cast-book.js` 混用系统 Emoji；3D 图鉴背景暗褐偏 3D 查看器；墙标存在 `SAINT-GERMAIN` 与春日街割裂；首日福利站展示过多中后期广告项 | 此前迭代叠加了多段渐变/阴影样式与临时 Emoji 提示，缺少统一的「服装手作店」视觉约束、首日低打扰广告分层与具体化无焦虑文案 | （1）`style.css` 将 `linear-gradient` 由 60 降至 21（**-65%**）、`transition: all` 清零、收敛 3 档圆角（`6/10/14px`）与 2 档暖灰阴影，经营/手账/福利/日报/员工全面去框中套框并融入细虚线缝线与吊牌质感，静态卡零 hover 位移；（2）清除 `app.js` 与 `fleur-cast-book.js` UI 字符串内全部系统 Emoji（改用单色线性 SVG 与克制排版）；（3）`fleur-cast-book.js` 舞台改为柔暖巴黎象牙画册底色与轻暖地平光；（4）`scene.js` 墙标统一为「春日街 · 梧桐洋房高定馆」与「B1 霓裳秀场」；（5）`app.js` 福利站与弹窗全面改写具体无压迫文案（明示中途退出/失败零扣次与应急自然周转路径），首日（`day<=1 && level<2`）自动将 13 项中后期激励收拢入折叠区防首日广告轰炸 | 57/57 单测 + 14/14 广告契约 + `verify_batch3_ux_diag.py`（`ALL_BATCH3_TESTS_OK`）+ 多分辨率实拍验收（`.local/phase_b/b1–b5.png`：Day1 首屏 0 强推广告卡、1280/844 经营总览扁平清晰、图鉴象牙暖光画册零暗褐）全绿 |
| **LOG-026** | Phase C · 基线 c7ac8b7。抉择奖励无持续影响，预算与成交加价易混淆，单品检视因商品未解锁而静默退出。 | 七章路线联动，柜台、自助、员工共用成交明细。新店五步提示，首单后放开操作。用展品副本鉴赏，保留商品权限。 | 见 [Phase C 验收](PHASE_C.md)。未测真机和真人首单用时。 |
| **LOG-027** | Phase D · 回包丢失、游客存档冲突、窄屏标题截断 | 同一请求有限重试、存档归属校验、横屏布局与卖场采样 | [已测边界与复验步骤](PHASE_D.md) |

---

## 三、基线 `8fc0e04` 深度自省问题清单与 Phase A–E 专项修改完善计划（2026-12-28）

> 对应最新交接诊断文档：[docs/HANDOVER_DIAGNOSTIC.md](HANDOVER_DIAGNOSTIC.md)（基线 `8fc0e04`）。本节记录结合外部评审、`remove-ai-design` L4 反 AI 味审计与 10 张实机截图逐像素自查发现的待改项及分阶段执行计划。

### 执行阶段总览

| 执行阶段 | 定位与前置条件 | 重点解决范围 | 状态 |
|---|---|---|---|
| **Phase A** | P1 止血与高 ROI 视觉/交互硬伤修复（纯代码，可立即执行） | 日报/图鉴裁切修复、员工/剧情全员换 3D 头像、登录首图重拍、辅助按钮延迟渐显、空运广告与福利站口径修正 | ✅ 已完成（见 LOG-022 / LOG-023） |
| **Phase A2** | **5 位新 3D 人物资产接入（4 专属员工岗位 + 1 可解锁神秘顾客）** | 导入 5 个外部 52 骨骼 Avaturn GLB，按最新防穿模/双档贴图/WebP 压包管线生成 LOD0/LOD1、渲染 5 张 3D 半身头像、打通 6/6 员工独立模型与神秘顾客升级/剧情钩子解锁 | ✅ 已完成（见 LOG-024） |
| **Phase B** | **P2-1 前端全面去 AI 味、服装手作店视觉系统与广告文案/首日分层（融合细节策划初评）** | `style.css` Token 收敛（圆角/阴影/渐变/动效 + 细缝线/吊牌/小票手作质感）、经营/手账/福利/日报去框中套框、清除 `app.js`/`fleur-cast-book.js` 全部 UI 系统 Emoji 换线性 SVG、图鉴改暖象牙巴黎工作室画册舞台、统一「春日街·梧桐洋房高定馆」世界观、广告文案具体化 + 零焦虑自然路径提示 + 首日防广告轰炸分层展示 | ✅ 已完成（见 LOG-025） |
| **Phase C** | **P2-2 第一章顾客冲突重写、首小时三波正反馈、真抉择后果与成交透明反馈** | 第一章重写为「第一位挑剔顾客」（现成快卖 vs 精工改衣口碑冲突）+ 顾清韵 3 日初审、7 组 A/B 真经营后果与流派徽章、首小时「唯一主目标卡」+ 强引导 15→5 步瘦身 + 旗舰回店“补贴立花清单”、基础 6 款走量/风格/高定定位分工 + 每笔成交可解释加价明细 + 原创作品吊牌评价闭环 + D3/D7 惊喜签到 + 1F 免费 360° 珍宝鉴赏、三组经济红线模拟（零广告/正常/重度）+ 5 个轻量交互音效 | 本地实现，待真机盲测 |
| **Phase D（Batch 5C + 5E）** | **真机性能矩阵与 3–5 人无提示盲测（需真机与真人配合）** | 低/中端 Android 与 iOS WebView 实测冷热启动/60s FPS/峰值内存/温升/弱网/横屏触控 + 游客存档绑定/换端/断网恢复边界验证 + 3–5 人无提示首局盲测 + `/api/diagnostics` 首日全漏斗（含首单时长、广告完成率与广告后 10 分钟留存） | [本地验证通过，待真机及盲测](PHASE_D.md) |
| **Phase E（Batch 5D）** | **TapTap 正式外部联调与 5 条 P0 上线红线终验（需正式凭据/域名/备案）** | 核验 5 条 P0 上线红线（真机性能弱网、游客绑定防冲突、真实广告回调/验票/幂等/失败兜底、资质/隐私/素材商用授权台账、零广告首日闭环），接入正式 `Client ID/Secret`、`adUnitId` 与 HTTPS/ICP，重录带声首单视频提审 | 待外部配置 |

### Phase A · UI 溢出硬伤、低龄头像割裂与高危交互止血（✅ 已完成）

| 编号 | 碰到的问题（附实证） | 打算怎么解决（文件与方案） | 预期效果与验收指标 |
|---|---|---|---|
| **A1** | 日报底部「领 15% 日结经营补贴」黄色按钮被弹窗底边硬切一半、文案断字（`docs/batch4/09-report.png`） | 调整 `public/app.js` 日报排版与 `public/style.css` 小票高度，将日结广告 CTA 移至右侧行动区并精简文案 | 844×390 / 740×360 / 1280×720 三档横屏下日报小票、五账与广告按钮 100% 完整无裁切 |
| **A2** | 3D 人物图鉴左栏「萌娃」Tab 被右缘切掉半字，右栏底段生硬截断且人物默认侧身偏僵硬（`docs/batch4/08-cast.png`） | 修改 `public/fleur-cast-book.js`：左栏 Tab 改紧凑布局或带右侧渐隐提示的横向滚动，右栏底部加 `mask-image` 渐隐，初始机位改 3/4 正面微笑视角 | 844×390 与 1280×720 下 6 个分组 Tab 全字可见、无截断，开屏即见清晰正侧颜 |
| **A3** | 员工管理与剧情页仍残留豆豆眼简笔 SVG 小人头像，与写实 3D 卖场严重割裂（`docs/screenshots/02-staff.png`、`11-story.png`） | 编写离屏渲染脚本从现有 10 位 3D 角色 GLB 导出统一巴黎暖光 256×256 WebP 半身头像（`public/portraits/cast_*.webp`，纳入 `online/package_taptap.py`），在 `public/app.js` 全量替换员工/招募/剧情旧 SVG | 员工与剧情界面和 3D 卖场保持 100% 统一写实素瓷画风 |
| **A4** | 登录页左图主视觉前景为顾客背面臀部，右按钮带「（预览联调）」测试字样（`docs/batch4/01-front.png`） | 重拍 `public/assets/flagship-day-v1.jpg`（黄金 3/4 正面吊灯+衣架+迎客构图）；`public/app.js` 正式/默认态去除测试字样，仅预览沙盒用淡角标提示 | 登录首屏一眼传递高端 3D 精品旗舰店定位 |
| **A5** | 「辅助完成本步」第 0 秒常驻收银台右上角，易诱导玩家跳过第一人称实操（`docs/batch4/03-register.png`、`public/workshop.js:382`） | 修改 `public/workshop.js`：默认隐藏 `#assistWork`，仅在停顿 ≥6 秒未完成或误放/脱靶 ≥2 次时柔和浮现 | 保留熟练玩家亲手拖衣扫码手感，同时为触屏新手提供零挫败兜底 |
| **A6** | `ad_airdrop_orders` 若只跳过 8 秒急送呈负价值感；福利站向玩家暴露 `UTC 0:00` 且堆叠灰色未触发占位卡（`docs/batch4/11-ads.png`、`server.py:2063`） | `server.py` 与 `public/app.js` 收严触发逻辑（次日整箱单直接跳等待；急送单额外附赠 +1 件同款）；统一文案为「每日零点重置（北京时间）」，未触发灰色卡折叠至底部 | 消除负价值广告位与程序员术语，福利站首屏聚焦高价值可点项 |

### Phase B · 前端全面“去 AI 味”、服装手作店视觉系统与广告文案/首日分层（✅ 已完成）

| 编号 | 碰到的问题（附实证） | 打算怎么解决（文件与方案） | 预期效果与验收指标 |
|---|---|---|---|
| **B1** | `public/style.css` 样式熵增：60 `linear-gradient`、19 `radial-gradient`、15 `backdrop-filter`、137 `box-shadow`、25+ 种零散圆角与 1 处 `transition: all`；部分面板仍带通用金色卡片感，缺服装手作店语言 | 收敛 `public/style.css` 为 3 档圆角（`6/10/14px`）与 2 档暖灰阴影，移除 `transition: all` 与大面积装饰渐变/模糊，引入服装手作店「纸张/亚麻/细缝线虚线/吊牌价签/`tabular-nums`」Token 层 | `linear-gradient` 降 ≥50%、移除 `transition: all`、非功能玻璃模糊归零，呈现克制的服装手作店票据质感 |
| **B2** | 经营总览、街区手账、福利站存在 3–4 层“框中套框 + 均质卡片墙”，偏 SaaS 后台感（`03-manage.png`、`10-rush.png`、`11-ads.png`） | 以 `09-report.png` 热敏小票/高定账簿为全站母版，同区内改用 `1px` 极细暖灰发丝线 + 留白分割，扁平化嵌套阴影，静态卡零 hover 位移（L4-R1） | 高频经营面板脱离后台表单感，层次清爽、信息扫读效率提升 |
| **B3** | `public/app.js` 与 `public/fleur-cast-book.js` 混用系统 Emoji（`🔍🛋✨🧯🎁🧹⚡★⚠🔒`）与线性 SVG（触犯 L4-A3） | 统一使用 `1.75px` 描边单色线性 SVG 与克制排版标签，清除 UI 字符串内全部系统 Emoji | 面向 UI 的系统 Emoji 归零，跨端图标风格 100% 一致 |
| **B4** | 3D 人物图鉴背景为死沉灰褐径向渐变 + 重模糊，像 3D 软件默认预览器（`08-cast.png`） | 修改 `public/fleur-cast-book.js` 舞台与抽屉样式，改用柔暖巴黎象牙工作室画册底色与轻暖地平光，去除沉重暗褐模糊 | 图鉴升级为可直出商店页的高定时装人物画册 |
| **B5** | 3D 墙标存在“法式 `SAINT-GERMAIN` / 春日街外婆裁缝铺 / 新中式华服”割裂；部分广告/提示文案偏通用模板且缺少失败零惩罚说明 | 统一 `public/scene.js` 与 `public/app.js` 品牌叙事为「春日街 · 梧桐洋房高定馆（FLEUR · 人靠衣装）」；按细节评审 4.4 & 5.5 改写具体经营文案与广告按钮（明示奖励内容、余次、零惩罚与应急自然回血方案） | 世界观自洽统一，广告与反馈文案像店长和账本而非运营模板 |
| **B6** | 新手第 1 天福利站入口并排呈现过多中后期广告项，易造成首日广告疲劳或压迫感（参考评审 4.1 & 4.3） | 在 `public/app.js` 福利站对第 1 天（`day<=1 && level<2`）自动将中后期激励项收拢入折叠区，首屏仅聚焦自然断点激励（自愿旗舰体验/日结补贴/已触发应急），且收银/装袋中绝不弹出打断 | 首日低打扰、零压迫感，广告展示随经营阶段自然解锁 |

### Phase C · 第一章顾客冲突重写、首小时三波正反馈、真抉择与成交透明反馈（本地实现，待真机盲测）

| 编号 | 碰到的问题（附实证） | 打算怎么解决（文件与方案） | 预期效果与验收指标 |
|---|---|---|---|
| **C1** | 7 组 A/B 抉择仅差 `VIP 积分 +25` vs `面料卷 +1`，对后续经营零实质差异（`server.py:2311`） | 在 `server.py` 将 `storyChoices` 接入客群预算、到达节拍、熟客偏好与原创产出/溢价轻修正，并在手账展示「经营流派徽章」 | 选 A（高定口碑）与选 B（走量周转）产生可感知且平衡的长期经营流派差异 |
| **C2** | 第一章偏“任务清单”缺少具体顾客冲突，开局全员“夸夸团”缺第 1–3 天轻危机 | 将第一章重写为「第一位挑剔顾客」（赶时间试穿/剪裁冲突：现成快卖 vs 精工改衣赚口碑 + 章末熟客回访悬念）；将 `顾清韵` 塑造为第 1–3 天毒舌审美初审评审（过审触发专栏首篇曝光，未过顺延零劝退） | 开局 3 分钟有具体的人、事、选择与追更拉力，零新增建模成本 |
| **C3** | 15 步强引导偏长且主界面多目标分散注意力；旗舰体验 600s 结束后回小店可能存在落差 | 实现主界面「唯一主目标卡」（当前目标+进度+奖励），将强引导锁步压缩为核心 5 步（柜台→首单→订货→扛箱上架→打烊）形成首小时三波正反馈；旗舰回店弹窗附「这笔补贴现在就能买什么」直达推荐卡 | 新手 60–90 秒拿回自由探索权，30 秒内完成首单、5 分钟内首次升级 |
| **C4** | 基础 6 款毛利率全在 48%–50% 偏平；每笔成交缺少加价构成反馈；原创作品缺少吊牌与顾客评价闭环；280 款精模前期隐藏过深 | 拉开走量款/风格流行款/高定利润款定位分工；成交浮层展示可解释加价明细（基础价/流行/风格/神秘鉴赏）；原创设计增加作品吊牌、销量好评统计与顾客评价；D3/D7 签到改高定面料卷/免费员工特训券；1F 入口设开局可见「外婆传家珍宝 360° 鉴赏」 | 玩家看得懂“为什么这单更赚”、有创作与选品决策感，前 2 分钟亮出 3D 精模优势 |
| **C5** | 经济脚本仅跑了单组广告模型，未设“零广告 vs 正常 vs 重度”三组红线对照；第一人称实操仅程序合成音 | 升级 `simulate_ad_week.py` 输出三组对比红线（零广告 D1–D7 零卡死、日常广告占比 ≤20%）；为扫码枪、放衣、装袋、金币入账、缝纫机 5 个高频交互补充轻量 CC0 音频采样（<150 KB）并保留 WebAudio 回退 | 经济零广告可解可证，第一人称实体交互手感与沉浸感显著提升 |

### Phase D & E · 真机矩阵、真人盲测与 TapTap 正式上架（待外部条件）

| 编号 | 碰到的问题 | 打算怎么解决 | 预期效果与验收指标 |
|---|---|---|---|
| **D1（Batch 5C）** | 全链路性能与显存数据均为 Windows Edge 软渲染模拟，缺少移动真机实证 | 用公网预览在低端 Android（2–4GB RAM）、中端 Android、iOS WebView 实测冷热启动、60s 稳态 FPS、峰值内存、15 分钟温升、无 S3TC 回退观感、后台切回与横屏触控 | 填齐 `docs/TAPTAP-ops.md` 真机矩阵，验证低端机 ≥30 FPS 门槛 |
| **D2（Batch 5E）** | 零真人盲测，缺少真实新手卡点与对引导/旗舰体验/广告的态度 | 招募 3–5 人无提示完成开店→首单→补货→打烊→旗舰体验→回原店，回收 `GET /api/diagnostics` 脱敏漏斗与盲测表 | 用真人数据最终校准引导步数、辅助阈值与广告节奏 |
| **E1（Batch 5D）** | TapTap 正式 `Client ID/Secret`、真实广告回调、HTTPS/ICP 及平台包体/Cookie 规则未联调 | 接入正式凭据与平台服务端回调，部署自有域名 HTTPS，在 TapTap 后台实测 `complete.zip` / `startup.zip` 解析与真机全场景验收，重录带声 30–60s 首单视频提交审核 | 满足 TapTap H5 小游戏正式上线全部合规与技术红线 |

---

*（后续每完成一个阶段，将同步把实施结果、回归证据、GitHub Commit 与公网在线验证地址回填至本记录。）*
