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
| **Batch 2** | **广告通胀收敛（7/14/30 日平衡）+ 低端机上下文恢复稳定性加固**<br>1. 收敛 `ad_vip_visit`（好评 +2→+1，现金降约 25%）、`ad_daily_bonus`（20%→15%，上限 ¥150）、`ad_relief` 与 `adDailyCashCap`（¥350→¥200–220）<br>2. 品牌等级改分段曲线（Lv.1–4 每 2 好评 1 级保护无广告体验，Lv.5 起每 3 好评 1 级防通胀）<br>3. 修复 `webglcontextrestored` 首帧竞态偶发 `glError: 1282` | 1. 含新手体验补贴在内的 7/14/30 日模拟：广告现金占比 ≤20%、7 日店级 ≤Lv.6–7<br>2. `qa_texture_budget.py low` 连续上下文丢失/恢复零 `glError` | 待启动 |
| **Batch 3** | **第一人称首单手感 + 防眩晕一键回正/工位传送 + 封测埋点上线**<br>1. HUD 新增「一键回正视角」+ 店内关键工位/区域快捷瞬切（收银台/货架/改衣台/设计台/后场/电梯）<br>2. 首单触屏容错：扫码/装袋增大吸附与目标高亮，提供可选「快捷协助扫码」（保留手动扫码额外奖励）<br>3. 公网开启 `SHOP_DIAGNOSTICS=1` + 漏斗/错误/FPS 聚合统计，为 3–5 人盲测提供真实数据 | 1. 触屏首单流畅无卡手，视角回正与区域瞬切无穿墙/坐标错乱<br>2. 公网 `/api/events` 与 `/api/client_error` 正常采集脱敏指标 | 待启动 |
| **Batch 4** | **轻留存钩子 + 10 位 3D 人物图鉴回流 + 商店页实拍素材**<br>1. 新增 7 日签到、每日限时订单、周流行趋势（色系/品类标签溢价），成就扩充至 15–20 项<br>2. 将 10 位真实 3D 人物档案接入 VIP 委托、熟客回头与普通订单偏好台词<br>3. 重录最新 30–60s 首单录屏，补齐打烊日报/广告角标/图鉴完整 UI/旗舰体验日截图 | 1. 留存功能单测与全量回归通过<br>2. 商店页素材全部围绕「第一人称 3D 实景开店」定位产出 | 待启动 |
| **Batch 5** | **GLB 资产压缩瘦身 + 真机矩阵与 TapTap 正式上架联调**<br>1. 按 TapTap 包体规则推进 GLB 几何/贴图压缩与 `gallery/cast/catalog` 按需优化<br>2. 配合外部条件完成：TapTap 正式 `Client ID / Secret`、真实 `adUnitId` 与服务端回调、域名 HTTPS/ICP、Android 低端机与 iOS WebView 实测、3–5 人无提示盲测 | 1. 包体与首屏满足 TapTap 实测规范<br>2. 真机 FPS、内存、温升、广告与登录全部实测留证 | 待启动（需外部凭证/真机） |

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

*（后续每完成一个批次，将按 `Batch 2`、`Batch 3`… 顺序在此追加问题记录、实测指标、GitHub Commit 与公网验收入口。）*
