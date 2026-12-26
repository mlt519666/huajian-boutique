# 契约 04 · 去 AI 味极简 HUD 与静奢界面契约（Stage 5 冻结）

- **契约编号**：`CONTRACT-04-UI-AIFREE-HUD`
- **版本 / 状态**：`v1.0` · **已冻结（Gate 2 老板批复定型）**
- **责任人**：`08-aifree-ui-lead`（去 AI 味前端与 UI/UX 主任）
- **核准基线**：**`08A · 左岸暖纸签`**（母基因 `cursor-paper`）+ **借用 `08C` 印花画布十字辅助线** + **强制修复 `12` 号 Stage 4 抓出的 3 个真像素 Bug**
- **关联文档**：[AI-FREE-UI-LAW.md](../AI-FREE-UI-LAW.md) · [02-aifree-ui-subtraction-alignment.md](../comms/02-aifree-ui-subtraction-alignment.md) · [stage4-ui-critique.md](../critique/stage4-ui-critique.md) · [09-audio-foley.md](../research/09-audio-foley.md)

---

## 一、`08A · 左岸暖纸签` 锁定设计 Token（唯一视觉真相源）

所有 Stage 6 生产 UI 代码必须直接引用以下 CSS 变量，严禁绕过变量硬编码杂色、多套阴影或模糊效果：

```css
:root {
  color-scheme: light;

  /* 1. 核心色板：1 主色 + 1 辅色 + 7 阶暖石灰石中性色 */
  --fleur-paper: #f7f7f4;         /* 暖纸主面（棉麻吊牌/抽屉/账本底） */
  --fleur-paper-2: #f1f0eb;       /* 次暖纸面（A1 无框输入框/分段槽底） */
  --fleur-ivory: #F4F0E8;         /* 暖象牙白（深翡翠按钮文字与 SVG 图标专用） */
  --fleur-white: #ffffff;         /* 焦点输入态/选中分段卡 */
  --fleur-ink: #26251e;           /* 橄榄炭墨（对比度 14.33:1 on #f7f7f4） */
  --fleur-ink-2: color-mix(in oklab, #26251e 68%, transparent);
  --fleur-ink-3: color-mix(in oklab, #26251e 48%, transparent);
  --fleur-line: color-mix(in oklab, #26251e 10%, transparent);
  --fleur-line-strong: color-mix(in oklab, #26251e 18%, transparent);

  --fleur-emerald-deep: #122b26;  /* 深焙墨绿（高对比标题/按压态/印章底锚） */
  --fleur-emerald: #19493F;       /* 主品牌翡翠深绿（主操作按钮，白字对比 > 10:1） */
  --fleur-emerald-hover: #133931;
  --fleur-brass: #C5A46B;         /* 拉丝香槟黄铜（唯一结构细线/焦点/进度条） */
  --fleur-crimson: #9c302d;       /* 静默警报绯红（仅 ≥540/600 点或欠款/报错） */

  /* 2. 严格几何与材质（0 blur / 1 微影） */
  --r-sm: 4px;                    /* 键帽、微标签、分段内项 */
  --r-md: 8px;                    /* 按钮、输入框、吊牌微签、画布框 */
  --r-lg: 12px;                   /* 抽屉面板与弹窗外壳 */
  --r-round: 999px;               /* 仅限触控轮盘、色盘圆点与蜡封章 */

  --shadow-paper:
    0 0 0 1px color-mix(in oklab, #26251e 9%, transparent),
    0 1px 2px color-mix(in oklab, #26251e 5%, transparent);
  --backdrop-blur: none;          /* 铁律：全站 0 backdrop-filter */

  /* 3. 字族（3 族封顶 + clreq + 等宽对齐） */
  --font-serif: "New York", "Songti SC", "Noto Serif SC", "STSong", Georgia, serif;
  --font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", sans-serif;
  --font-mono: ui-monospace, "SF Mono", "JetBrains Mono", Menlo, monospace;

  /* 4. 动效（仅 transform/opacity，禁 transition: all / ease-in / scale(0)） */
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --dur-fast: 140ms;
  --dur-base: 220ms;
  --press-scale: 0.97;
}
```

### 强制排版与图标纪律
- **图标来源**：唯一合法图标源为 **`.studio-vendor/tools/phosphor-icons/assets/light/`（MIT，inline SVG）**；**0 Emoji / 0 Unicode 充图标**（严禁 `🔒 / ★ / ✧ / ✿ / ↶ / ✓` 字符混充图标）。
- **数值与中文排印**：所有金额、时间、件数、点数、编号必须加 `font-variant-numeric: tabular-nums;`（禁止 `¥67.4` 等未格式化浮点，统一整价 `¥280` 或两位小数 `¥67.40`）；中文段落 `line-height: 1.6; text-autospace: ideograph-alpha ideograph-numeric;`；品牌名 `FLEUR` 标注 `translate="no"`。
- **工程防错**：独立滚动抽屉必配 `overscroll-behavior: contain`；所有交互钮 `touch-action: manipulation`；输入框不拦截 `onPaste`、关 `spellCheck`、保护中文 IME `isComposing`；`html, body` 锁死 `overflow-x: clip;`。

---

## 二、Stage 4 抓出 3 个真像素 Bug 强制修复清单 + `08C` 借用项

| 编号 | 级别 | 问题现象（来源：`stage4-ui-critique.md`） | Stage 6 强制修复与验收标准 |
| :---: | :---: | :--- | :--- |
| **FIX-01** | **P0 (`V-08`)** | **`390×844` 竖屏水平溢出，右上 `店务册` 按钮被挤出屏幕不可点，底部缺拇指区主入口** | 根容器锁死 `width: 100vw; max-width: 100%; height: 100dvh; overflow: hidden;`（零水平滚动 `scrollWidth <= innerWidth`）；手机竖屏下 **`店务册` 主入口下沉至底部单手拇指安全区**（避开 iOS Home 条 `max(20px, env(safe-area-inset-bottom))` 与右上微信/小游戏胶囊 `env(safe-area-inset-top)`），热区 ≥ `44×44px` |
| **FIX-02** | **P1** | **深翡翠主按钮上的 `✓` SVG 图标发暗发虚（对比度不足）** | `.btn-emerald` 内**所有**文本与 SVG 图标（含 `check`、`paint-brush` 等）统一锁定 **`color: #F4F0E8`（暖象牙白）**，禁止被暗灰/弱黄铜色覆盖，确保 WCAG AA ≥ `4.5:1` |
| **FIX-03** | **P1** | **开发调试文案泄露进正式 UI（`编码串 294 / 2596`、`与 3D 店铺 3000K 光影一致` 等）** | **彻底清除** `编码串 NNN / 2596`、`串长`、`0 blur`、`铜框转红` 等研发自检文案；印花画板仅保留面向玩家的静谧计数：**`笔触余量 073 / 600`**（配 `2px` 黄铜进度线，GPU `transform: scaleX()`，零滚数动画） |
| **BORROW-01** | **优化** | 来自 `08C` 的构图精修亮点 | 600 点手绘印花画板内部**纯实色布面之上**，叠加极淡 **`1px` 黄铜十字定位辅助线**（`rgba(197, 164, 107, 0.28)`），便于精确盖章构图；同时保留可切换的极细 `10%` 织纹参考格 |

> **600 点印花画板硬兼容**：编码仍保持 `workshop.js` 兼容协议（5 纱线墨色 `#fff0ca / #e1a83e / #9c302d / #145a4c / #242834`、3 笔尖、Phosphor `flower` 印章、撤销/清空、`≤ 600` 点）；**底层校验串长 `≤ 2596`，但 UI 上不暴露串长调试字**；画布本体纯实色不透明，抽屉内 `A1` 无框款名输入（`maxlength="12"`、`0/12` 计数、IME 保护）。

---

## 三、常态 `≤ 4 组` HUD、静音入抽屉与混合介质 UI 规则

### 3.1 常态 2D HUD（严格 `≤ 4 组`，中央 ≥ 75% / 目标 85%–95% 净屏）

| 组号 | 组件 | 桌面（`1280×720` / `1440×900`） | 手机竖屏（`390×844`，修复 FIX-01 后） | 抽屉 / 净屏态行为 |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **品牌与现金微标** | 左上 `20px`：`FLEUR`（serif）+ `¥1,200`（`tabular-nums`，左侧 `2px` 黄铜细线） | 左上避开刘海/胶囊安全区，单行不折行 | 打开抽屉时静默降噪退后；净屏态淡出至 `0` |
| **2** | **「店务册」主入口** | 右上 `20px`：`sliders-horizontal` SVG + **`店务册`** 明文（禁无字纯图标） | **下沉至底部拇指安全区右侧或中右**（与左下轮盘水平对称，避开 Home 条） | 点击展开暖纸单栏抽屉（桌面右侧 `348px`；手机底部 `74dvh`） |
| **3** | **上下文工位主钮** | 右下 `22px`：**常态隐藏**；靠近工位才淡入 1 枚 `#19493F` 主钮（如 `原创设计 [E]`） | 位于底部拇指安全区 `店务册` 上方/同层不重叠；隐藏 `[E]` 键帽 | 离开工位立即淡出；净屏态隐藏 |
| **4** | **触控移动轮盘** | **桌面端完全隐藏**（仅留 `4px` 中央极细准星） | 左下安全区 `Ø96px` 暖石细环，死区 `0.08`，安静态微透 | 抽屉/净屏/检视态隐藏 |

- **货架 0 浮空标签**：禁止任何常驻 2D 价格牌、红点气泡、感叹号或白底漫画对话气泡。
- **静音开关归位**：`09` 号静音/音量切换按钮（Phosphor `speaker-high` / `speaker-slash` `light` SVG）**必须收进「店务册」抽屉顶栏第 1 行**，绝不单独占用常态第 5 组浮标位。
- **混合介质 UI 边界**：
  - 时间由左手 **`FP_Hand_L_WatchCase`** 承担（同步镜像进店务册顶栏）；
  - 价签由右手 **`FP_HangTag`** 高分 `CanvasTexture`（`#f7f7f4` 底 + `#26251e` 墨）承担；
  - **`390×844` 竖屏兜底**：仅当 3D 吊牌文字等效 `< 12px` 或对比度 `< 4.5:1` 且玩家锁定/抬起吊牌时，底缘原地淡入 **1 条极薄暖纸微签**（款名/面料/在架/`tabular-nums` 售价/余量），**松手即退**；
  - 收银/找零/刷卡/IME 输入由 `W2` 轻盈暖纸工位托盘接管，`Counter_POSScreenGlass` 与 `Receipt1/2` 负责环境与结果展示。
- **净屏检视态**：进入「360° 检视成衣」「试衣镜前」或「2.8s 试衣展示台」时，自动隐去全部非退出 HUD，仅留右上/安全区 1 枚 **`退出净屏`** 暖纸小签（可随时滑转 360° 或一键退出，退出清空残余惯性）。

---

## 四、静奢纸签激励广告入口文案规范（4 个自愿位，零强插）

> 遵循 [PRD-V2.1.md](../legacy-refs/PRD-V2.1.md) 边界：**自愿点击、收益前置明示、拒绝/失败无损返回原流程、严禁在移动/支付/首次跟练中强插**；视觉上复用 `#f7f7f4` 暖纸卡 + `1px` `#C5A46B` 黄铜细边，**禁彩色礼盒弹窗、禁闪烁倒计时红点**。

| 入口 ID | 位置（仅在对应抽屉/工位内） | 标题（≤ 8 字） | 副标收益说明（≤ 18 字，明示次数） | 按钮文案（≤ 6 字） |
| :--- | :--- | :--- | :--- | :--- |
| **`AD_RESTOCK_EXPRESS`** | 店务册 → 货品补架 | 专车即时调货 | 观看短片，本单补货立即到店（余 `N/5`） | 立即调货 |
| **`AD_DAILY_GRANT`** | 店务册 → 今日账本 | 沙龙日常补贴 | 观看短片，领取 `¥120` 营业备金（余 `N/5`） | 领取补贴 |
| **`AD_VIP_INVITE`** | 店务册 → 今日账本 / 门牌 | 邀约贵宾品鉴 | 观看短片，下时段增加 1 位高消费客流 | 发出邀约 |
| **`AD_PRINT_YARN`** | 600 点印花工坊底部备选 | 限量金线补给 | 观看短片，解锁本批原创免原料费 1 次 | 补给金线 |

*状态要求*：冷却或达每日上限时按钮置 `disabled`（灰墨 `#26251e 48%`），不弹骚扰提示；无广告回执或跳过时静默回归原抽屉。

---

## 五、轻剧情微对白与蜡封明信片卡片规范

彻底杜绝旧版 `tailor.png` / `street.png` 的**白底尖尾漫画气泡**与大段文字墙：

### 5.1 轻剧情微对白（Micro-Dialogue Strip）
- **形态**：去漫画尾巴，改为贴近屏幕安全底缘（或吊牌微签同层）的 **单行/双行无尾暖纸条**（`#f7f7f4`、`--r-md: 8px`、左侧 `2px` `#19493F` 或 `#C5A46B` 细竖线、`--shadow-paper`、**0 blur**）。
- **字数硬上限**：**单句严格 `≤ 28` 个中文字符**；不塞多段落长独白；左侧仅放极简角色姓氏/称谓衬线字（无跨世代 AI 写实照骗头像，或仅当 3D 同源肖像就绪时放 `32px` 圆形裁切）。
- **进退场**：`opacity + translateY(6px)` `200ms`，不抢视角不阻塞走动，支持轻点即过或 `4.2s` 自动淡出。

### 5.2 蜡封明信片（Wax-Seal Postcard · 章节/里程碑/日结纪念）
- **形态**：居中克制明信片卡片（`width: min(360px, calc(100vw - 32px))`、`#f7f7f4`、`1px` `#C5A46B` 内描边、`--r-lg: 12px`、**0 blur**）；右上角一枚极简 SVG **`#9c302d` 暗绯红蜡封圆印**（印刻单字 `F` 或极简 Phosphor `flower` `light`，**严禁拟物 3D 廉价贴图与 Emoji**）。
- **字数硬上限**：**正文严格 `≤ 90` 个中文字符**（遵循 `clreq` `line-height: 1.65`、桌面读宽 `46ch` / 移动 `24ch`）；底部最多 `1` 枚 `#19493F` 主钮（`#F4F0E8` 文字+图标）+ `1` 枚极淡文字次钮。
- **典型场景**：首日打烊纪念卡、首件原创款上身卡、VIP 满意回信卡（**日结小票数字必须与明细 Known-Totals 严格一致，零滚数动画**）。

---

## 六、`09` 音频 `0 KB` 首屏阻塞与事件总线契约

1. **首屏加载零音频开销（硬红线）**：
   - 首屏可交互达成前（`t3_firstInteractiveMs`），UI 层与启动入口 **严禁创建 `AudioContext`、严禁 `fetch` 音频文件、严禁调用 `decodeAudioData`**；
   - 自动化验收断言：`window.__fleurAudioDebug.loadedBytes === 0`（首屏就绪瞬间）。
2. **首次用户手势懒解锁**：
   - 由全局一次性 `pointerdown / touchstart / keydown` 监听器触发 `navigator.audioSession.type = 'playback'`（特性探测）并 `ctx.resume()`，优先激活纯程序化合成拟音（0 KB 网络请求）；实体采样 Sprite 与氛围床延后至 `requestIdleCallback` 错峰加载，总包体 **`≤ 2.0 MB`**。
3. **UI ↔ 音频单向只读事件订阅**：
   - UI 组件只派发语义事件（`ui.toggle`、`ui.mute_changed`、`print.press`、`checkout.complete`、`postcard.open`），绝不直接持有 `AudioContext` 或音频节点；
   - 静音状态同步持久化至 `localStorage`（key: `fleur.vs1f.audio.muted`），与 `packages/shared-core` 业务存档解耦；
   - 静音图标按钮固定在「店务册」抽屉顶栏第 1 行（`speaker-high` / `speaker-slash`），切换时配 `0.97` 微按压反馈与读屏 `aria-pressed`。
