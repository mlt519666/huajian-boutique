# Stage 2 跨会话对齐纪要 · B 组：UI 减法、静奢陈列与手感衔接

- **会议主席 / 落盘人**：08 号员工 · 去 AI 味前端与 UI/UX 主任（`08-aifree-ui-lead`）
- **分支 / 阶段**：`rebuild/fleur-v2` · Stage 2（辩论对齐与契约冻结输入）
- **参与岗位与输入真相源**：
  - `01-core-designer`：[01-core-and-benchmark.md](../research/01-core-and-benchmark.md)（主系统减法、方案 C、16 SKU、2.8s 试衣展示台）
  - `02-spatial-designer`：[02b-boutique-visual-merchandising.md](../research/02b-boutique-visual-merchandising.md)（静奢 VM 量化参数、1F 陈列矩阵、10 条严禁摆放清单、介质 UI 方案）
  - `07-controls-feel`：[07-controls-feel.md](../research/07-controls-feel.md)（双区触控、Peacekeeper Elite 阻尼、`LocomotionFrameState`、iOS 防橡皮筋）
  - `08-aifree-ui-lead`：[08-aifree-ui-system.md](../research/08-aifree-ui-system.md)（25 弹窗 / 42 说明书砍掉清单、`D:\removeAIdesigen` 规范、3 套比稿方案）
  - `09-audio-foley`：[09-audio-foley.md](../research/09-audio-foley.md)（实体拟音矩阵、原生 Web Audio 0 KB 首屏阻塞）
  - `12-player-critic`：[12-player-critic-charter.md](../research/12-player-critic-charter.md)（10 大老版本罪状、8 机位验收、180 秒零文字盲测、`V-01–V-12` 一票否决）
- **已隔离入库复用资产（`.studio-vendor/`，零全局安装）**：
  - 图标：`.studio-vendor/tools/phosphor-icons/assets/`（MIT，6 档字重纯 SVG）
  - 去 AI 味审查规则：`.studio-vendor/skills/impeccable/`（Apache-2.0）、`.studio-vendor/skills/hallmark/`（MIT）

> **决议效力**：以下四项决议汇总 B 组已达成共识，作为 Stage 3 三套 UI 比稿、引擎赛马及 Stage 5 四大契约冻结的共同准绳。

---

## 一、拍板决议 1：空间留白、陈列美学与核心循环节奏

### 1.1 锁定 `02b` 静奢陈列硬指标（防仓库感 / 防批发市场）

| 约束维度 | 契约硬底线（全员必守） | 1F 垂直切片基准值 | 来源 / 协调说明 |
| :--- | :--- | :--- | :--- |
| **地面道具实占面积** | **≤ 12%** | **`11.3%`**（`14.94 ㎡ / ~132 ㎡`） | `02b` 实测锁定 |
| **呼吸负空间（留白比）** | **≥ 65%** | **≥ 65%**（纯呼吸地面） | 对齐 The Row / Lemaire / Totême |
| **主通道净宽** | **≥ 1.50 m**（硬底线） | **1F 推荐 ≥ 1.70 m**（中轴环线 `1.75–3.10 m`） | 协调行业标准与 `02b` 实测宽松值 |
| **次浏览通道净宽** | **≥ 1.20 m**（硬底线） | 局部 fixture 极限不低于 `1.10 m` | 消除转身卡角与触屏误撞 |
| **单杆挂衣密度** | **≤ 12 件 / 1.8–1.9 m** | 5–7 件/米（留 5–8 cm 呼吸距、钩朝同向） | 禁止肩膀穿模挤成「肉墙」 |
| **入口减压区 & 通透纵深** | `X∈[-2,2], Z∈[2.5,4.9]` 零遮挡 | 进门直望中岛 **`4.9 m`** → 北墙拱架 **`8.9 m`** | 中岛与北墙之间严禁插隔断 |
| **色温与照明基调** | **3000K + CRI 97 暖中性** | 15° 孤品射灯 + 28° 洗墙 + 东窗 5200K + 收银 2900K | 与 `#f7f7f4` / `#19493F` / `#C5A46B` 同调 |

### 1.2 全票采纳 `02b`《10 条严禁摆放清单》（绑定 `12` 号 `V-10` 一票否决）
1. 严禁堵塞入口减压区；
2. 严禁单杆超 12 件塞成肉墙；
3. 严禁高饱和乱序撞色挂衣（须左浅右深渐变或插入中性色缓冲）；
4. 严禁收货纸箱/快递箱暴露在营业区主视线；
5. 严禁在中岛与北墙 Power Wall 间插入横挡隔断柜；
6. 严禁无目的杂物铺满台面（严格 **Rule of Three**，≤ 3 组焦点物）；
7. 严禁 5000K+ 惨白均匀商业顶灯毁掉 Chiaroscuro 明暗层级；
8. 严禁满屋浮空常驻 2D 价签/气泡；
9. 严禁未调色的旧翡翠绿与 v5 哑光胡桃木直接拼接混搭；
10. 严禁将试衣间紧贴南侧临街落地窗或遮挡 `Hall_WallMirror` 全身镜。

### 1.3 正式拍板 `01` 两项体验与经济节奏议题
- **✅ 纳入「陈列呼吸度溢价」（Display Breathing Bonus）**：
  - 经济公式正式绑定 `02b` 留白规范——当单杆挂衣维持稀疏整齐（`≤ 12` 件/杆、色系有序）且店内负空间 `≥ 65%` 时，赋予轻量的 **客单价 / 高消费 VIP 进店概率美学加成**（具体数值在 Stage 5 `shared-core` 单源配置表中标定）；
  - **决策意图**：从规则底层彻底根除《Clothing Store Simulator》式「塞满货架才赚钱 → 精品店退化为压抑仓库」的激励扭曲。
- **✅ 采纳 `2.8 s` 试衣高光展示台节奏（`showcaseDurationMs: 2800`）+ 三条防打断护栏**：
  - 确认采用 `01` 方案 C 的「前店高光 + 极简日营」（16 SKU、2 种货币 `cash` + `fame`、3 条轻目标、Day 2 解锁 1 名店员）；
  - **必须满足三条 UI/操控护栏**，避免在 `390×844` 竖屏产生强行打断感：
    1. **净屏联动**：进入展示台时自动淡出非退出 HUD，画面 ≥ 85% 留给成衣与角色脸部微表情；
    2. **零罚站**：展示全程允许玩家 **随时轻滑 360° 检视** 或 **一键轻点跳过**（不强制看完 2.8 s）；
    3. **平滑归零**：退出时按 `07` 状态机规则清空残余角速度与摇杆输入，避免镜头甩飞或角色突然往前冲。
- **✅ 同步锁定 `12` 号「零文字 180 秒盲测」两条抓拍靶点**：① `10–45s` 中岛右转自然发现阳光设计台（窗光斜斑）；② `120–180s` 顾客移向收银 `Counter` 无原地发呆 >15s（琥珀吊灯 `20% → 85%` 爬升）。

---

## 二、拍板决议 2：前端去 AI 味铁律（全端强制执行）

直接对标 [AI-FREE-UI-LAW.md](../AI-FREE-UI-LAW.md) 与 `D:\removeAIdesigen`，B 组正式将以下 **6 条红线** 锁定为开发与验收刚性标准：

1. **常态 2D HUD 严守 `≤ 4 组`（比原宪章 ≤ 6 组更进一步收紧）**：
   - **① 顶部极简状态微标**：品牌 `FLEUR` 与现金 `¥880`（`tabular-nums`，时间优先交还左腕表）；
   - **② 右上单枚「店务册」抽屉入口**：精确避让小游戏胶囊；将 `09` 号静音/音量细线开关收进抽屉顶栏第 1 行（不新增常态浮标组数）；
   - **③ 上下文动态动作钮**：平时完全静默隐藏，仅靠近可交互工位时原地浮现 1 枚（如 `[E] 原创设计` / `[E] 收银`）；
   - **④ 触屏移动轮盘（仅移动端显示）**：左下低饱和微透明圆环带死区；桌面端隐藏，仅保留 `4px` 中央极细准星焦点。
2. **货架 0 浮空标签 & 零 AI 垃圾装饰**：
   - 严禁衣架上方挂常驻 2D 价格牌、感叹号、发光呼吸红点或白底漫画气泡；
   - 严禁紫粉霓虹（`A0/C0`）、左置厚重 SaaS 导航栏、框中套框卡墙、原生 `<select>` 黑框表单、`✧` 模板标、假天气条与非真实数据滚数动画（count-up）。
3. **「混合介质 UI」正式契约（`02` × `07` × `08` 三方一致）**：
   - **闲逛巡店态**：`FP_Hand_L_WatchCase`（腕表时间）作为环境主时间指示，不占 2D 顶栏卡片；
   - **商品检视态**：桌面及正常视角优先将动态高分辨率 `CanvasTexture`（`#f7f7f4` 暖纸底 + `#26251e` 墨字 + `tabular-nums`）烘到 **`FP_HangTag` 实体吊牌**；
   - **`390×844` 竖屏兜底铁律**：当竖屏或斜视角导致 3D 吊牌/表盘文字等效字号 **`< 12px`** 或对比度 **`< 4.5:1`** 时，**严禁硬让玩家眯眼读贴图**——抬起吊牌或准星锁定商品时，允许在屏幕安全底缘原地淡入 **1 条极薄暖纸微签**（镜像款名/面料/售价/库存，**松手即退、绝不常驻**）；腕表时间同步镜像进「店务册」顶栏；
   - **收银与票据（`Counter_POSScreenGlass` / `Receipt1/2`）**：3D 屏与纸票负责氛围与结果展示；涉及找零点击、刷卡确认、中文 IME 输入与 `touch-action: manipulation` 的交互一律由轻盈 **`W2` 原地变形 DOM 托盘** 接管；
   - **待 `04/05/06` Stage 2 A 组/联席补齐项**：确认 `FP_HangTag` 与 `FP_Hand_L_WatchCase` 正面 UV 朝向及动态 `CanvasTexture` 分辨率预算。
4. **净屏检视模式（对标《Fashion Dreamer》/《无限暖暖》1.5+）**：
   - 进入「360° 检视成衣」、「试衣镜前（`Hall_WallMirror`）」或「2.8s 试衣展示台」时，自动将全部非退出 HUD 降至透明，留出 **≥ 85%–95%** 纯净画面。
5. **零 Emoji / 零符号充图标（强制替换 `.studio-vendor/tools/phosphor-icons/`）**：
   - 旧版 `🔒`、`★`、`✧`、`✿`、`↶` 与 `#patternName` 内联金星 SVG **全量封杀**；
   - 统一改用 `.studio-vendor/tools/phosphor-icons/assets/` 纯 SVG（`08A` 用 `thin`/`light`、`08B` 用 `duotone`、`08C` 用 `regular`），严禁任何 Emoji 混入正式界面。
6. **排印、色彩与动效硬指标**：
   - 全站主色 `#19493F`（翡翠深绿）、辅色 `#C5A46B`（拉丝香槟黄铜）、中性灰阶 `6–8` 阶（`#f7f7f4` 暖纸墨 / Geist `D2`）；
   - 圆角严守 **`4 / 8 / 12px`**（独立圆形触控钮/色点例外 `999px`）；阴影 **`≤ 2 套`**；
   - 所有金额/时间/点数（例如 `¥880.00` 或整价 `¥880`，**禁用 `¥67.4` 类未格式化浮点**）强制 **`tabular-nums`** + W3C `clreq`（`text-autospace`、`line-height: 1.6–1.65`）；
   - 动效仅动画 `transform/opacity`、`150–300ms`、按压 `scale(0.97)`、禁用 `transition: all` / `ease-in` / `scale(0)`，兼容 `prefers-reduced-motion: reduce` 与 `kai` 运行时三零故障。

---

## 三、拍板决议 3：Stage 3 三套 UI 比稿交付契约

Stage 3 将在隔离目录 `spikes/ui-mockups/` 产出 **3 份独立、可直接浏览器打开并交互的 HTML 比稿**，供 `11` 号量化校验、`12` 号盲审与老板 Gate 2 亲选：

| 文件路径 | 方案名称 | 核心基因与区分度 | 字族 / 圆角 / 阴影 / 模糊 | 图标字重（Phosphor） |
| :--- | :--- | :--- | :--- | :--- |
| **`spikes/ui-mockups/option-a.html`** | **`08A · 左岸暖纸签`** | `cursor-paper.css` + Lemaire/The Row 数字杂志吊牌感 | 3 族（衬线 + 无衬线 + 等宽）· `4/8/12px` · **1 套微影** · **0 模糊** | `thin` / `light` |
| **`spikes/ui-mockups/option-b.html`** | **`08B · 轻玻璃器物台`** | `apple-craft.css` + Apple HIG Liquid Glass（`.regular`/`.clear` 配 35% 暗遮罩）+ `W2` 变形托盘 | 2 族（SF Pro + 等宽）· `4/8/12px` **同心递减** + 圆钮 · **2 套影（抬升+高光）** · 仅控制层模糊（带实色降级） | `duotone` |
| **`spikes/ui-mockups/option-c.html`** | **`08C · 纯平铜牌仪表`** | `nothing-industrial.css` + `Anno 1800` / `Hay Day GM02` 实体铭牌（低端机零 blur 成本） | 2 族（无衬线 + 等宽）· 锐角 **`4/8px`** · **0 套影** · **0 模糊**（`1px` 铜线分割） | `regular` |

### 三套 HTML 比稿必须共同实现的交互与验证项（缺一不可）
1. **双视口实时切换器**（置于外部比稿顶壳，不计入游戏内 HUD 组数）：一键切换 **`1280×720`（桌面 16:9）** 与 **`390×844`（手机 9:16，含刘海与右上小游戏胶囊安全区模拟）**。
2. **模拟 3D 店铺光影背景切换**：至少支持「3000K 暖中性店景」与「5200K 东窗高亮晨光」切换，直观验明文字对比度（尤其验证 `08B` `.clear` 35% 暗遮罩与 `08C` 无底盒数字）。
3. **常态 HUD `≤ 4 组` 实装演示**：可一键切换「自由巡店（常态）」「靠近工位（浮现上下文钮）」「`390×844` 吊牌底缘微签兜底」「净屏 360° 检视态」「店务册抽屉（含静音开关与日结 `tabular-nums` 对账票据）」。
4. **可交互「600 点矢量印花工坊」抽屉预览**：
   - 保留 `public/workshop.js` 核心数据契约：**5 枚纱线墨色**（`#fff0ca` / `#e1a83e` / `#9c302d` / `#145a4c` / `#242834`）、**3 档笔尖**（细/中/粗）、**定制 SVG 花形印章**（禁 `✿`）、撤销/清空、编码预算 **`≤ 600` 点（串长 `≤ 2596`）**、实时显示 `NNN / 600`（`tabular-nums`，零滚数）及成衣底色联动；
   - **纯实色不透明画布**（即使 `08B` 也严禁把玻璃模糊打到画布本体上！）；
   - 款名输入采用 `A1` 无框柔填充 + `0/12` 计数 + IME `isComposing` 保护。
5. **全自包含零 Emoji 校验**：直接内联精选自 `.studio-vendor/tools/phosphor-icons/assets/` 的纯 SVG 路径（附注释来源），确保单文件双击即开不报 CORS；全页严格 `0` Emoji、`0` 装饰渐变、`0` `transition: all`。

---

## 四、拍板决议 4：操控（`06 ↔ 07`）与实体拟音（`09`）衔接契约

### 4.1 锁定 `06 ↔ 07` `LocomotionFrameState` 接口与《和平精英》阻尼手感
1. **胶囊体位移唯一真相源 & 根位移剥离**：
   - `walk_female.glb`（`1.41 m/s`）、`walk_male.glb`（`1.67 m/s`）、`run.glb`（`5.53 m/s`）均**非原地循环**，加载期**强制剥离 `Hips.position.x` / `Hips.position.z` 轨道**（保留 `Hips.position.y` 起伏），杜绝滑步与冰面漂移；
   - 速度与动作混合严格消费 `07-controls-feel.md` 第 1.4 节 **`LocomotionFrameState`**（关键字段：`moveSpeed`、`accelForward`、`isPivot`、`animState`、`timeScale`、`strideScale`、`orientationWarpRad` 限幅 `±50°`、`headbobPhase` `[0,1)`、`inertializeSeq` 单调递增防跳帧、`targetLookAtWorld` / `aimYaw`）。
2. **`55°` Turn-in-Place 与启停阻尼（对标《和平精英》室内调优）**：
   - 站立转身统一锁定 **`55°` 阈值**：`|yawAim - yawBody| ≤ 55°` 时仅上半身 `head(65%) + neck(35%) + spine(15%)` 跟看，`> 55°` 才平滑旋根并混合 `0.25 s` 低权重垫步；
   - 起步 `0 → 1.55 m/s` 耗时 **`0.16 s`**、松手急停 **`0.14 s`**、折返角 `> 125°` 注入 **`0.10 s` Pivot 过渡**；默认巡店上限 `1.65 m/s`（Shift 冲刺封顶 `2.40 m/s`）。
3. **双区触控、4 态互斥与 iOS Safari 防橡皮筋**：
   - 左区 Floating 动态摇杆（`R=56px`，死区 `0.08`，非线性 `pow(1.35)`）与右区阻尼视角（`pointerId` 独立追踪，`< 8px & < 240ms` 才算 Tap）；
   - **4 态互斥上下文**：`FREE_ROAM | INSPECT_GARMENT | FOCUS_DIEGETIC | MODAL_UI`（切换即清零残余惯性速度与摇杆值）；
   - 强制落地 **双层 iOS 防橡皮筋锁**（CSS `position: fixed; overflow: hidden; touch-action: none` + JS `{ passive: false }` `touchmove.preventDefault()`，放行抽屉内 `.allow-scroll` 与 `overscroll-behavior: contain`）。
   - 三大介质 UI 推拉阻尼：腕表 **`0.18 s`** / 吊牌 **`0.24 s`** / 收银屏 **`0.34 s`**。
   - **Headbob 减晃开关**：默认轻量（`±0.014 m` 绑定 `headbobPhase` 谷值），响应 `prefers-reduced-motion: reduce` 与检视/贴脸 `< 1.1 m` 自动归零。

### 4.2 锁定 `09` 实体拟音 0 KB 首屏阻塞与事件订阅约定
1. **首屏绝对零阻塞**：首屏加载期 **`loadedBytes === 0`**（不发音频请求、不建 `AudioContext`、不解码 `AudioBuffer`）；仅挂 `< 1 KB` 首次手势解锁监听器。
2. **首次手势解锁与 iOS 18+ 静音拨片适配**：首个 `pointerdown / touchstart / keydown` 内探测设置 `navigator.audioSession.type = 'playback'` 并 `ctx.resume()`，立即启用纯程序化合成拟音（黄铜滑轨 / 丝绸 / 羊绒 / 600 点压印 / 铜牌落盘 / 柔弦刷卡 / UI 轻触）；实体采样 Sprite（~180 KB）与氛围床（~220 KB）延后至 `requestIdleCallback` 错峰加载，总音频包体硬上限 **`≤ 2.0 MB`**（1F 当前约 `300–500 KB`）。
3. **只读事件驱动边界**：
   - `06/07` 步态系统在 `Foot-Down` 相位抛出 `{ surface: 'wood' | 'rug', weight, distanceToCam }` 驱动 `F-STEP-*`（严禁音频层轮询角色坐标）；
   - `08` UI 静音/音量细线开关收进「店务册」抽屉顶栏第 1 行；仅通过只读事件总线派发 `ui.toggle`、`print.press`、`checkout.complete` 等语义事件；
   - `11/12` 通过只读 `window.__fleurAudioDebug` 断言首屏 `loadedBytes === 0` 与总包体达标。

---

## 五、B 组联席签收与待办交接

| 岗位 | 核心确认状态 | 下一阶段（Stage 3 / Stage 5）动作 |
| :--- | :--- | :--- |
| **`01` 主系统策划** | 已对齐（方案 C / 16 SKU / 陈列呼吸度溢价 / 2.8s 展示台） | Stage 5 冻结 JSON Schema 时写入「呼吸度溢价」系数与单源配置 |
| **`02` 空间动线策划** | 已对齐（`02b` 11.3% 占地 / ≥65% 留白 / 10 条红线 / 混合介质） | 协同 A 组 `04/05/06` 确认 `FP_HangTag` 与腕表正面 UV 及贴图分辨率 |
| **`07` 操控手感** | 已对齐（`LocomotionFrameState` / `55°` / 防橡皮筋 / 4 态互斥） | 随 Stage 3 引擎三强赛马实测 `390×844` 双指操控与推拉阻尼 |
| **`08` UI/UX 主任** | 已对齐并落盘本纪要 | Stage 3 产出 `spikes/ui-mockups/option-{a,b,c}.html` 交互比稿 |
| **`09` 音频拟音** | 已对齐（0 KB 首屏阻塞 / `audioSession` / 抽屉内静音开关） | Stage 6 按事件总线接入原生 TS 音频微模块（`< 400 行`） |
| **`12` 玩家体验批判官** | 已对齐（`V-01–V-12` / 180s 盲测两靶点 / 8 机位与脸部 100 分卡） | Stage 4 逐帧盲审 `option-{a,b,c}.html` 及三强引擎实机截图 |
