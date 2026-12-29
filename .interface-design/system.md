# Design System Contract · 《人靠衣装》3D 精品服装店

> **协议来源**：严格遵循 `Mriya0306/remove-ai-design`（`SKILL.md v0.3.7` + `UNIVERSAL_PRIMITIVES_ARCHIVE.md` + `L1–L4`）。  
> **人类裁决日期**：2026-12-27（经 `http://8.163.63.117:85/proposals.html` 实机选品台 Ask Gate 拍板）。

## 1. 已锁定方案与演进状态
- **模块一 · 注册 / 登录与开店首屏**：**方案 A · 暖纸墨两步专注流**（*当前先按方案 A 落版，用户注明“后续仍有微调方向、先待定”，所有样式与结构保持高度模块化便于二次精修*）
- **模块二 · 营业主屏边缘 HUD**：**方案 H1 · 圣日耳曼极薄顶栏 + 右上折叠店务抽屉**（对标 Anno 1800 / Northgard，顶条 `36px` / `≤4%h`，释放 `~92%` 3D 活世界视野）
- **模块三 · 剧情演出与角色体系**：**方案 S1 · 影院半身立绘对话 + 经营 2 选 1 抉择**（复用 `/portraits/*.webp` 真实 3D 角色立绘，取代简笔圆头 SVG）

## 2. 视觉母基因与令牌（Tokens）
- **底盘**：`Cursor 暖纸墨`（`#faf7f1` / `#f3efe6` / `#26251e` + `oklab` 微发丝边）融合圣日耳曼精品女装品牌主色（翡翠绿 `#1a4b3f`、暖黄铜点睛 `#a67c3b`）。
- **同心圆角硬公式**：$R_{\text{inner}} = \max(0, R_{\text{outer}} - \text{inset})$
  - 弹窗容器 `18px` → 内段/输入 `10px` → 内部激活片 `7px`（`padding: 3px`）
  - 顶栏器物 `9px` → 内部微徽章 `5px`
- **输入框原语**：双人全票锁定的 **`A1` Apple 无框柔填充**（`height: 40px`、`background: rgba(120,120,128,0.12)`、聚焦纯白 + 翡翠绿柔和聚焦环、右侧清除键/密码显隐、实时字数、`spellcheck="false"`、中文 IME `isComposing` 回车防误触）。
- **按钮与动效**：**`C1` `:active { transform: scale(0.97) }` + 保宽加载态**；仅动画 `transform / opacity / background-color / box-shadow`（禁 `transition: all` 与 `ease-in`）；全面支持 `prefers-reduced-motion: reduce` 与 `overscroll-behavior: contain`。
- **数字轨道**：纯经营暖圆润 UI 字体 + `font-variant-numeric: tabular-nums`（不混入代码等宽字体）。

## 3. Allowed patterns（经人类世界观确认的豁免项）
```yaml
Allowed patterns:
  - boutique-emerald-brass-palette: "圣日耳曼精品女装店世界观主色（#1a4b3f 翡翠绿 + #a67c3b 黄铜点睛）配暖纸底，区别于通用科技蓝 [Approved-By: @mlt519666, Date: 2026-12-27]"
  - warm-serif-display-headings: "品牌标题与章节名采用 Songti SC / Noto Serif SC / Georgia 衬线建立法式时装杂志感 [Approved-By: @mlt519666, Date: 2026-12-27]"
  - floating-hud-translucent-backdrop: "仅主屏悬浮极薄顶栏与抽屉允许高不透明度暖纸微透（>=92%），正文卡片严格纯实底 [Approved-By: @mlt519666, Date: 2026-12-27]"
```

## 2026-12-28 实操引导复核

- 参考图为玩家提供的半裙 ¥88 货架问题截图。核对来源为 [remove-ai-design v0.3.8](https://github.com/Mriya0306/remove-ai-design/tree/80e4e73)，查阅 SKILL、L3、L4 及通用原语更新。
- 沿用暖纸、翡翠与黄铜、真实卖场、A 的账号流程、H1 边缘操作和 S1 立绘。教程仅突出当前可操作对象，标记可直接触发原操作。
- 排除截图中空挂、旧选择器、无关工作台提示。不新增图标体系、主题、全屏遮罩或常驻底栏。新矩形标记按 R5 取 8px。保留原有已选布局，未做全站圆角迁移。
- 内容来自在架量、顾客占用、真实工位、当前货箱与动作状态。操作距离和交易校验保持原逻辑。
