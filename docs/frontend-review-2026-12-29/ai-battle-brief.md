# FLEUR · 人靠衣装｜前端“去 AI 味”改版在线预览与 AI Battle 评审包

- **在线图文对照工作台**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/ai-battle.html
- **本评审文档直链**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/ai-battle-brief.md
- **当前状态**：16 个评审模块中已完成 **15 / 16** 实装（前序 7 项 + 本轮第一批 4 项 + 本轮第二批 4 项），仅 **G6 剧情手账** 因文案拥挤退回待第三批重做。
- **验证范围**：Edge 桌面 `1280×820`、模拟横屏 `844×390`、模拟竖屏 `360×780` 全部零水平溢出与零 JS 报错（不含手机真机测试）。

---

## 一、直接发给其他 AI 的 Battle 评审提示词

```text
你现在是一名极其挑剔、审美极高的高级游戏 UI 艺术总监 & 前端设计负责人。
请评估一款 3D 服装店模拟经营 Web/H5 游戏《FLEUR · 人靠衣装》的“去 AI 味”前端改版成果，与当前设计方案正面 Battle，毫不留情地挑刺并给出可落地的升级方案。

【项目气质与硬约束】
- 题材与气质：法式圣日耳曼精品高定服装店（暖纸 #faf6ee、深墨绿 #173f35、哑光黄铜 #b88c46、胡桃木与亚麻；严禁紫蓝渐变、玻璃拟态、大圆角 SaaS 模板感）。
- 视口要求：桌面 1280×820 与手机横屏 844×390 双端兼容（竖屏只提示横置，不扩竖屏）。
- 工程约束：不改 3D 模型、经济数值、存档协议与后端接口；所有建议必须可落到 CSS/HTML/交互层。
- 当前进度：16 个模块已完成 15 个实装（本轮最新实装 G2/G4/O3/O4/O5/O6/O7/O8，前序已实装 G1/G3/G5/G7/G8/O1/O2）；仅 G6（剧情与委托）因“文字与信息要素太多、拥挤臃肿”退回待重做。

【在线预览与资料地址】
- 图文对比工作台（含原版 vs 桌面 1280 vs 横屏 844 截图）：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/ai-battle.html
- 结构化评审文档（含全部图片直链与 Design Tokens）：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/ai-battle-brief.md

【请你按以下 6 个维度严苛打分（10分制）并正面 Battle】
1. 去 AI 味与反模板感：哪些界面依然有“AI 生成的弹窗/卡片堆叠/网页后台”味道，不像精品独立游戏？
2. 视觉克制与层级节奏：配色、边框、字号层级、留白、对齐和主次焦点哪里还不够干净？
3. 3D 场景融合度：UI 是“生硬盖在 3D 上的网页框”，还是能与木质/石材/光线融为一体的实体器物感？
4. 信息密度与真实感：尤其针对 G4 采购、O4 调灯、O7 地图，以及退回返工的 G6 剧情，怎么大刀阔斧做减法？
5. 横屏 844×390 可玩性：哪些按钮密度、层级遮挡、触控热区或滚动区在矮屏横屏下仍有隐患？
6. 具体可落地的“下一档质感”改造清单：请拒绝空泛形容词，按 P0/P1/P2 输出【具体模块 + 具体问题 + 可直接写的 CSS/布局/动效/材质细节改造方案】，并单独给 G6（剧情手账）画出一套极简减负结构方案。
```

---

## 二、核心 Design Tokens（暖纸 / 墨绿 / 黄铜）

```css
:root {
  --bg-ivory: #faf6ee;
  --bg-linen: #f3ece0;
  --bg-paper: #fffdf8;
  --bg-espresso: #2c241d;
  --bg-emerald: #194439;
  --accent-brass: #b88c46;
  --accent-brass-soft: #e2c58a;
  --text-ink: #231e18;
  --text-muted: #65594b;
  --border-hairline: #dfd2bc;
  --border-brass: #c7a466;
  --r-sm: 4px;
  --r-md: 8px;
  --r-lg: 12px;
  --shadow-card: 0 1px 2px rgba(28, 22, 16, 0.06), 0 4px 12px rgba(28, 22, 16, 0.05);
  --shadow-dialog: 0 16px 44px rgba(20, 16, 12, 0.28);
  --ease-ui: 180ms cubic-bezier(.22, 1, .36, 1);
}
dialog {
  background: var(--bg-ivory);
  border: 1px solid var(--border-brass);
  border-radius: var(--r-lg);
  box-shadow: var(--shadow-dialog);
  color: var(--text-ink);
}
dialog::backdrop {
  background: rgba(20, 17, 13, 0.56);
  backdrop-filter: none;
}
button, select, input {
  border-radius: var(--r-md);
  transition: background-color var(--ease-ui), border-color var(--ease-ui), transform var(--ease-ui), color var(--ease-ui);
}
button:hover { filter: none; }
dialog button:hover:not(:disabled) { border-color: var(--border-brass); }
button:focus-visible, select:focus-visible, input:focus-visible {
  outline: 2px solid var(--accent-brass);
  outline-offset: 2px;
}
button:disabled { opacity: 0.48; cursor: not-allowed; }
.cleanCard, .boutiqueCard, .showcaseRackCard, .perkCard, .storyCard, .bpCard, .ledgerDrawer {
  border-radius: var(--r-md);
  border: 1px solid var(--border-hairline);
  box-shadow: var(--shadow-card);
}
.perkBanner, .boutiqueHero, .scaleBar, .elvPanel {
  border-radius: var(--r-lg);
}
.pillTag, .npcBadge, .bpPrice, .adBtn .adTag {
  border-radius: var(--r-sm);
}
#head button, #queue, #cue, #toast {
  backdrop-filter: none;
  border-radius: var(--r-md);
}
#head .clock { border-radius: var(--r-md); }
#head .round { border-radius: 50%; }
#head .perkChip.hasPending { box-shadow: 0 2px 10px rgba(184, 140, 70, 0.34); }
.led { box-shadow: none; background: #2f8b63; }
#satTxt, .kpiMini b, .receipt b, .cashEntry b, .pursePill, .bpPrice, .hireCost, .metaRow span, .perkRow span {
  font-variant-numeric: tabular-nums;
}
.statusDot {
  display: inline-block; width: 7px; height: 7px; border-radius: 50%;
  background: #2f8b63; margin-right: 5px; vertical-align: middle;
}
.statusDot.muted { background: #9b8d7a; }
.statusDot.gold { background: var(--accent-brass); }
```

---

## 三、16 模块逐项改版清单与公开实测图直链

### A. 本轮最新实装（第一批 + 第二批 · 8 个模块）

#### G2 · 卖场 HUD 与工位快捷列（R6 丙 · 右下工位列｜第二批）
- **改动说明**：左上保留经营时间、余额与楼层胶囊；右下新增可折叠纵向「前往工位」列（收银台/改衣台/店务电脑/设计台），保留右上核心入口，并避让售后提醒与横屏触控。
- **原版截图**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/screens/hud.jpg
- **改版桌面 1280×820**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r7/G2_1280.jpg
- **改版横屏 844×390**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r7/G2_844.jpg

#### G4 · 采购工作台与库存选品（R6 丙 · 清单配大图｜第一批）
- **改动说明**：左栏双列紧凑横向款式清单 + 4 格急送 + 单行次日折扣/一键上架/调价；右栏大图 3D 实时样衣预览与在架/待上架/售价徽章。
- **原版截图**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/screens/pc-catalog.jpg
- **改版桌面 1280×820**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r7/G4_1280.jpg
- **改版横屏 844×390**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r7/G4_844.jpg

#### O3 · 批发商与供应链报价墙（R6 甲 · 双列报价墙｜第一批）
- **改动说明**：保留原版双列批发商卡片，不使用无数据支撑的假色样；统一内边距与排版层级，底部签约/选品按钮严格水平对齐。
- **原版截图**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/screens/suppliers.jpg
- **改版桌面 1280×820**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r7/O3_1280.jpg
- **改版横屏 844×390**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r7/O3_844.jpg

#### O4 · 装潢主题与实时调灯（R6 丁 · 场景右侧调灯｜第二批）
- **改动说明**：透明遮罩 + 右侧悬浮调灯抽屉，左侧 3D 卖场完全可见；接入 Three.js 真实实时色温（暖/自然/冷）与亮度滑条、一键恢复默认，以及 2 列氛围与装潢主题。
- **原版截图**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/screens/ambiance.jpg
- **改版桌面 1280×820**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r7/O4_1280.jpg
- **改版横屏 844×390**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r7/O4_844.jpg

#### O5 · 360° 人物图鉴与角色检视（R6 甲 · 精简原版｜第一批）
- **改动说明**：3D 全身人物居中完整可见；左栏去冗余计数条，右栏自适应内容高度并取消底部遮罩截断；穿搭细节与语录收入底部可展开折叠区。
- **原版截图**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/screens/cast.jpg
- **改版桌面 1280×820**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r7/O5_1280.jpg
- **改版横屏 844×390**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r7/O5_844.jpg

#### O6 · 音频、触屏与隐私设置（R6 甲 · 分组单列｜第一批）
- **改动说明**：收窄为 660px 单列分组弹窗：上方黑胶/轻音乐/音效/音量控制台，下方顺序直达「触屏与移动（轮盘编辑）」「隐私政策」「用户协议」。
- **原版截图**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/screens/audio.jpg
- **改版桌面 1280×820**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r7/O6_1280.jpg
- **改版横屏 844×390**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r7/O6_844.jpg

#### O7 · 平面地图与任务找路（R6 甲 · 任务找路 + 精简底栏｜第二批）
- **改动说明**：左侧按任务选目标（结账/改衣/补货/售后/设计）并高亮对应工位与直达按钮；隐藏杂乱次级钉子；按评审意见将底栏 11 个圆图标收归单个「更多店务 ›」，并修复浅色标题对比度。
- **原版截图**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/screens/menu.jpg
- **改版桌面 1280×820**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r7/O7_1280.jpg
- **改版横屏 844×390**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r7/O7_844.jpg

#### O8 · 玩法说明书与分步演示（R6 丁 · 全宽分步演示｜第二批）
- **改动说明**：全宽 16:9 实机操作动图演示（3 张原 8.4MB GIF 压成 1.36MB 动图 WebP + 静帧回退），下方仅留一句当前提示 + 1/2/3 步切换 + 暂停定格，42 篇完整图文目录默认折叠。
- **原版截图**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/screens/help.jpg
- **改版桌面 1280×820**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r7/O8_1280.jpg
- **改版横屏 844×390**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r7/O8_844.jpg

### B. 前序已实装（7 个模块）

#### G1 · 开场与门店全景入口（R4 甲 · 全景开场｜前序已实装）
- **改动说明**：满屏门店实景开场，去除遮挡卡片与大段介绍文字，保留品牌标题与直接入口。
- **原版截图**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/screens/welcome.jpg
- **改版桌面 1280×820**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r6/G1.jpg

#### G3 · 收银、改衣、设计与装修工位（R3 A · 单侧窄抽屉 + 光圈｜前序已实装）
- **改动说明**：保留 3D 场景直操作与光圈引导，将工位提示与确认收进右侧窄抽屉，释放桌面操作空间。
- **原版截图**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/screens/cashier.jpg
- **改版桌面 1280×820**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r4-cash.jpg

#### G5 · 楼层管理与扩建对比（R4 丙 · 扩建前后楼层对照｜前序已实装）
- **改动说明**：左侧并排展示扩建前后楼层示意，右侧选新层风格与模板，底部核对锁定与建造费用。
- **原版截图**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/screens/floors.jpg
- **改版桌面 1280×820**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r6/G5.jpg
- **改版横屏 844×390**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r6/G5touch.jpg

#### G7 · 店铺福利站与旗舰海报（R4 乙 · 满版海报单入口｜前序已实装）
- **改动说明**：首屏改用满版实景旗舰海报 + 单入口「查看店铺福利 →」，去除多卡堆叠的营销感。
- **原版截图**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/screens/ads.jpg
- **改版桌面 1280×820**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r6/G7.jpg

#### G8 · 服务台与售后提醒（R4 乙 · 角色按需轻提醒｜前序已实装）
- **改动说明**：平时不占屏，仅在出现售后需求时浮出轻量角色头像提醒，一键进入服务台。
- **原版截图**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/screens/global-states.jpg
- **改版桌面 1280×820**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r6/G8.jpg

#### O1 · 登录、注册与游客入口（R4 乙 · 无框竖排门面｜前序已实装）
- **改动说明**：取消 SaaS 表单外框，在实景门面左缘竖排登录、注册、游客三个入口。
- **原版截图**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/screens/login.jpg
- **改版桌面 1280×820**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r6/O1.jpg

#### O2 · 员工招聘、调岗与档案（R3 B · 名单与档案分栏｜前序已实装）
- **改动说明**：左侧统一列出在岗员工与可招岗位，右侧单独查看个人业绩/调楼层/特训或确认招募。
- **原版截图**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/screens/staff.jpg
- **改版桌面 1280×820**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r4-staff.jpg

### C. 退回返工项（待第三批减负重做 · 1 个模块）

#### G6 · 剧情、VIP 委托与手账（评审退回返工｜待返工（第三批））
- **改动说明**：【当前痛点】评审明确反馈“文字以及信息要素太多了，特别拥挤与臃肿”。单卡同时堆叠了背景引语、珍宝栏、章末预告、任务条件、两栏经营抉择与奖励回执，欢迎参与 Battle 的 AI 重点给出大刀阔斧的减负重构方案。
- **原版截图**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/screens/story.jpg
- **改版桌面 1280×820**：https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/r6/G63.jpg
