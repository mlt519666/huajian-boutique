# 07 · 第一人称操控、镜头手感与移动耦合规格书（Stage 1 + 硬指令 #10/#11）

- **岗位**：07 号员工 · 第一人称操控与手感工程师（`07-controls-feel`）
- **分支 / 阶段**：`rebuild/fleur-v2` · Stage 1 前沿调研与接口冻结输入
- **对齐章程**：[CHARTER.md](../CHARTER.md)（硬指令 #4 对标《和平精英》、#9 2025–2026 真实版本核验、#10 `.studio-vendor/` 隔离复用、#11 步态与移动耦合）
- **核心前提**：[06b-face-smoothing-and-locomotion.md](06b-face-smoothing-and-locomotion.md)（**重大实测**：`walk_female.glb` `1.41 m/s`、`walk_male.glb` `1.67 m/s`、`run.glb` `5.53 m/s` 均**非原地循环**，带 `Hips.xz` 根位移；06 号提出 Orientation Warping、Stride Warping、伪 Inertialization 与 `55°` Turn-in-Place）、[02-spatial-onboarding.md](02-spatial-onboarding.md) & [02b-boutique-visual-merchandising.md](02b-boutique-visual-merchandising.md)（`fp_hands_v3.glb` 原生 `FP_Hand_L_WatchCase` 腕表 / `FP_HangTag` 吊牌、`Counter/POS` 收银屏；1F 主通道 ≥ `1.70 m`）

---

## 一、硬指令 #11：对标《和平精英》操控与移动耦合算法

基于 `search_web` 核验的《和平精英》/ PUBG Mobile（魔改 Unreal Engine `CharacterMovementComponent` + 虚拟摇杆调优）核心机制，将其映射为适合 **左岸静奢精品店（室内步行巡店 + 贴脸看脸/赏衣）** 的轻量化纯本地 TypeScript 操控数学模型。

### 1.1 双区触控架构（移动端 9:16 优先，390×844 基准）

| 触控分区 | 屏幕范围与冲突规避 | 核心参数 / 算法 | 工程细节与防误触 |
|---|---|---|---|
| **左区：动态虚拟摇杆（Dynamic Joystick）** | 左下热区 `x ∈ [0, 48%]`, `y ∈ [38%, 94%]`（避开底部 Home Indicator 安全区 `env(safe-area-inset-bottom) + 16px` 与左上角精简 HUD） | **按需浮现（Floating Origin）**：手指落下点即摇杆圆心；最大拖拽半径 `R = 56 px`；**中心死区 `deadzone = 0.08`**（消除微颤漂移，又保留慢走细腻度）；**非线性响应曲线**：`mag = pow((raw - 0.08) / 0.92, 1.35)` | `raw ∈ [0.08, 0.55]` 映射静步/慢赏（`0.55–1.05 m/s`）；`raw ∈ (0.55, 1.0]` 映射巡店常步（`1.35–1.65 m/s`）。**取消默认满推疾跑**（`run.glb` 原速 `5.53 m/s` 室内易撞墙晕眩；仅双推/冲刺键解锁 `2.40 m/s` 快走） |
| **右区：阻尼视角拖拽（Damped Look）** | 右侧全区 `x ∈ [48%, 100%]` 叠加顶部避让（`y ≥ 56 px`），**按 `pointerId` 独立追踪多指**，杜绝左手摇杆滑动抢占右手视角 | 水平灵敏度 `0.0028 rad/px`、垂直 `0.0022 rad/px`；**速度增益曲线**（低速微瞄稳、快速划屏 180° 转身顺）：`gain = 1 + 0.45 * clamp(|Δpx| / 28, 0, 1)`；垂直俯仰限幅 `pitch ∈ [-72°, +68°]`；松手保留短尾惯性阻尼 `τ = 0.065 s`（`1 - exp(-dt / 0.065)`） | 区分 **轻点 Pick（Tap）** 与 **拖拽 Look（Drag）**：位移 `< 8 px` 且时长 `< 240 ms` 才派发射线交互点击，拖拽旋转后严禁误触发拿起衣服或开收银 |
| **边角手势与 iOS Safari 橡皮筋锁死** | 全屏 Canvas 容器 | 经 `search_web` 核验的 2025–2026 **双层锁定方案**：<br>① **CSS 层**：`html, body { position: fixed; width: 100%; height: 100%; overflow: hidden; overscroll-behavior: none; }`；`canvas { touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }`；<br>② **JS 层**：`document.addEventListener('touchmove', e => { if (!e.target.closest('.allow-scroll')) e.preventDefault(); }, { passive: false })`；左右边缘 `18 px` 留出系统返回手势缓冲带 | iOS Safari 默认在 `body` 忽略 `overscroll-behavior: none`，**必须叠加 `position: fixed` + `{ passive: false }` `touchmove.preventDefault()`**，同时放行抽屉面板内部 `.allow-scroll` 区域。 |

### 1.2 加速度 / 减速惯性曲线与 Start / Stop / Pivot 滞后

对比 UE `CharacterMovementComponent` 三个核心手感参数：
- **`MaxAcceleration`（起跑响应）**：*和平精英* 追求急起防弹，本店追求 **「干脆但不冲刺眩晕」**——起跑从 `0 → 1.55 m/s` 耗时 **`0.16 s`**（临界阻尼缓出，与 `06b` 建议完全对齐）。
- **`BrakingDecelerationWalking` + `GroundFriction`（急停干脆度）**：松手后 **`0.14 s`** 柔和刹停收步（`v < 0.04 m/s` 立即归零防漂移），拒绝冰面滑行。
- **Pivot（反向折返滞后）**：当目标速度向量与当前速度夹角 `> 125°` 时，注入 **`0.10 s` 制动过渡系数（`0.65×` 暂减）** + `Spine` 微前倾/回仰（加速度 `a > 0` 前倾 `+4.5°`，急停 `a < 0` 后仰 `-3.5°`），杜绝纸片瞬反。
- **Walk ↔ Stop 脚步收束**：松手减速阶段（`v ∈ [0.04, 0.45] m/s`）将步态相位平滑收束到最近半步落脚点（`phase → 0.0` 或 `0.5`）并按速度衰减权值至 `idle.glb`，与 `06b` 的 **伪 Inertialization（`0.18–0.28 s` 四元数弹簧衰减）** 严丝合缝衔接。

### 1.3 镜头随动阻尼、呼吸微摆（Headbob）与 Turn-in-Place 对齐

| 模块 | 默认参数 | 防晕眩 / 体验红线 |
|---|---|---|
| **镜头随动与碰撞防穿墙** | 眼高 `y = 1.62 m`（女性店主舒适视角，平视中岛与拱架腰胸位）；胶囊半径 `r = 0.32 m`；位置阻尼 `τ_pos = 0.045 s`（近乎零延迟但抹平帧抖动），视角阻尼 `τ_rot = 0.040 s` | 1F 主通道 ≥ `1.70 m`，`r = 0.32 m` 留足宽松避障余量；严禁镜头贴墙穿模 |
| **呼吸微摆（Headbob）** | 站立微呼吸：竖向 `±0.004 m`（`0.28 Hz`）；行走步态联动：竖向 `±0.014 m`、横摆 `±0.007 m`（**严格绑定 `stridePhase` 落脚点最低谷触发，同步轻柔木地板脚步声**） | **提供「减少晃动 / 关闭 Headbob」开关**（默认轻量级，遵守 `prefers-reduced-motion: reduce` 自动归零）；在 **检视模式 / UI 聚焦 / 贴脸看脸（距 NPC `< 1.1 m`）** 自动衰减至 `0` |
| **Turn-in-Place 阈值对齐 `06b`** | **统一锁定 `55°`**：站立浏览时，玩家视线转动先驱动上半身 `head(65%) + neck(35%) + spine(15%)` 滞后跟随；仅当 `|yawAim - yawBody| > 55°` 时，根朝向按 `1 - exp(-6 * dt)` 平滑追齐，并混合 `0.25 s` 低权重 `walk` 垫步微动 + 轻微骨盆 `Y` 起伏 | 与 `06b` 第 3.1 节完全对齐，彻底消灭站桩圆规旋转 |

### 1.4 根位移剥离原则与「输入 → 速度 → 动画混合参数」契约表

**核心架构铁律（回应 `06b` 警报）**：
1. **代码胶囊体是位移唯一真相源（Capsule-Driven）**：加载 `walk_female.glb`（`ΔZ = 4.386 m` / `1.41 m/s`）、`walk_male.glb`（`ΔZ = 3.210 m` / `1.67 m/s`）、`run.glb`（`ΔZ = 3.205 m` / `5.53 m/s`）时，**强制剥离 `Hips.position.x` 与 `Hips.position.z` 轨道**（保留 `Hips.position.y` 上下重心起伏），将其转换为纯原地循环动画！
2. **严禁直接播未匹配速度的循环**：运行期根据胶囊体实际地面水平速率 `vActual` 动态计算 `timeScale` 与 `strideScale`，从数学上根绝“脚底打滑 / 冰面漂移”。

#### 与 `06-face-anim-ta` 对齐的运行时接口契约（`LocomotionFrameState`）

```ts
export interface LocomotionFrameState {
  moveSpeed: number;           // 胶囊体实际水平速率 m/s (0 ~ 2.40)
  moveDirWorldX: number;       // 归一化移动方向 X
  moveDirWorldZ: number;       // 归一化移动方向 Z
  aimYawRad: number;           // 镜头/视线目标朝向 Yaw
  bodyYawRad: number;          // 角色根骨骼朝向 Yaw
  accelForward: number;        // 切向加速度 m/s²（驱动启停躯干前倾/后仰）
  isPivot: boolean;            // 折返角 > 125° 瞬态标志
  isGrounded: boolean;         // 1F 平地恒为 true
  // 由控制器统一计算的动画驱动参数（06 号直接消费）
  animState: 'idle' | 'walk' | 'fast_walk' | 'turn_in_place';
  timeScale: number;           // 播速系数
  strideScale: number;         // 腿部/骨盆跨步幅值系数
  orientationWarpRad: number;  // 限幅 ±50° (±0.873 rad)，65% 注入 Hips，-65% 补偿 Spine
  headbobPhase: number;        // [0, 1) 完整一步态周期归一化（0.0=左脚着地、0.5=右脚着地；兼容 3.12s/1.92s 不同 clip 时长）
  inertializeSeq: number;      // 单调递增序号，状态切换时 +1（替代瞬时 bool，防跳帧漏消费）
  targetLookAtWorld?: [number, number, number]; // 可选：<3.5 m 迎宾凝视目标（叠加 neck 35% + head 65% 阻尼）
  aimYaw?: number;             // 可选别名，与 aimYawRad 等值，供 NPC 侧直接消费
}
```

| 输入状态（摇杆 / WASD） | 目标胶囊体速率 `vActual` | 加减速斜坡 | 主播 Clip & 标称速 `vNominal` | `ratio = vActual / vNominal` | `timeScale` (`mix(1, ratio, 0.65)`) | `strideScale` (`clamp(ratio, 0.6, 1.15)`) | `orientationWarpRad` |
|---|---|---|---|---:|---:|---:|---|
| 无输入 / 死区内（`< 0.08`） | `0 m/s` | `0.14 s` 刹停至 `0` | `idle.glb` / `browse.glb` | `0` | `1.00` | `1.00` | `0`（仅 `head/neck` 跟看；`>55°` 转身） |
| 半推摇杆 / 慢赏（`0.08–0.55`） | `0.55–1.05 m/s` | `0.16 s` 起步 | `walk_female` (`1.41 m/s`) | `0.39–0.74` | `0.60–0.83` | `0.60–0.74` | `clamp(Δθ, -50°, +50°)` |
| 推满摇杆 / W 巡店（`0.55–1.0`） | **`1.35–1.65 m/s`** | `0.16 s` 起步 | `walk_female` (`1.41 m/s`) / `walk_male` (`1.67 m/s`) | **`0.96–1.17`（黄金吻合！）** | **`0.97–1.11`** | **`0.96–1.15`** | `clamp(Δθ, -50°, +50°)` |
| 按住 Shift 快走（可选） | `2.40 m/s`（封顶） | `0.18 s` 升速 | `run.glb` (`5.53 m/s`) 降速混入 | `0.43`（`walk` 过度超速太鬼畜，故用低频快走混合） | `0.68`（仅低权混合） | `0.85` | `clamp(Δθ, -40°, +40°)` |
| 站立原地转身（`\|Δθ\| > 55°`） | `0 m/s` | `1 - exp(-6*dt)` 旋转根 | `idle` + `0.25 s` 低权 `walk` 垫步 | — | `0.85` | `0.55` | `0`（渐归零） |

---

## 二、PC 键鼠 + 360° 衣物检视与混合介质 UI 推拉手感

### 2.1 PC 键鼠双模式控制
- **自由巡店态**：`WASD` / 方向键移动（斜向向量归一化防 √2 加速），`Shift` 快走（`2.40 m/s`）；支持 **两种无摩擦视角模式** 自动适配——① 按住鼠标左/右键拖拽旋转（**无需强制 Pointer Lock**，避免浏览器安全弹窗打断看店体验）；② 可选点击「漫游锁定」切换 Pointer Lock FPS 视角。`Esc` 一键退出检视/弹窗或解锁鼠标。
- **360° 衣物检视态（Inspect Orbit）**：对标《无限暖暖》展示台，采用临界阻尼球面轨道（Yaw 无限制 360°、Pitch `[-45°, +55°]`）：
  - 左键/单指拖拽：带柔和惯性的角速度旋转（松手 `τ = 0.085 s` 滑行停稳）；
  - 滚轮 / 双指捏合：缩放距离 `d ∈ [0.65 m, 2.20 m]`（防穿模贴死面料），单格滚轮映射指数阻尼 `dTarget *= exp(deltaY * 0.0012)`，避免线性滚轮远慢近突；
  - 检视态自动冻结角色移动与 Headbob，并压暗/微虚化环境背景焦点（配合 `04`）。

### 2.2 射线拾取与 `02b` 混合介质 UI（腕表 / 吊牌 / 收银屏）平滑推拉

- **分层射线与磁吸容差**：仅对 `[Interactable]` 层做射线检测（**配合 `three-mesh-bvh` 加速，拒绝逐帧全场景高模遍历**）；准星在移动端放大 **+14 px 隐形磁吸容差**，解决细小挂钩、珠宝柜内小件难戳中的问题；悬停/命中时仅显示极简原地微动词（如「拿起吊牌」「查看成衣」「结账」），严格遵守 `AI-FREE-UI-LAW` 禁用满屋浮空价签气泡。
- **三大介质 UI 的 Spring Damp 镜头推拉参数**（使用二阶临界阻尼弹簧 `criticallyDampedSpring`，零过冲晃眼）：

| 交互锚点（源自 `02` / `02b`） | 相机目标偏移 / FOV | 阻尼半衰 / 刚度参数 | 退出与恢复 |
|---|---|---|---|
| **左手腕表 `FP_Hand_L_WatchCase`**（时间 / 今日目标 / 极简菜单） | 手腕抬起至左下前景，相机微俯 `-8°`，FOV 维持或微收 `−2°` | `smoothTime = 0.18 s`（极快、轻盈） | 松开或轻点外侧 `0.16 s` 垂回 |
| **右手实体吊牌 `FP_HangTag`**（价格 / 面料 / 尺码 / 改价） | 吊牌推近至视野黄金右侧 `0.28 m` 处，镜头微向成衣拉近，FOV `55° → 48°` | `smoothTime = 0.24 s` | 右划/`Esc`/点击空白 `0.22 s` 平滑还原原位 |
| **收银屏 `Counter/POS` & 日结账本 `Credenza`** | 脱离自由视角，平滑过渡到台前 `0.78 m` 正对 POS 屏/账本机位，FOV `55° → 44°` | `smoothTime = 0.34 s`（沉稳仪式感，防晕眩） | 成交打印小票后自动回退原巡店位（`0.38 s`） |

> **统一状态机隔离**：定义 4 态互斥输入上下文 `FREE_ROAM | INSPECT_GARMENT | FOCUS_DIEGETIC | MODAL_UI`；切换态时立即清零未完成的惯性速度与虚拟摇杆残值，防止退出收银屏后人物突然自己往前冲一步。

---

## 三、硬指令 #10：`.studio-vendor/` 工作区隔离 GitHub 开源候选

严格遵守 **严禁全局安装**（禁止 `npm -g` / `~/.gemini` / `~/.codex`）。以下 3 个候选仓库全部通过 `search_web` 核验真实存在、活跃、许可清晰（MIT），推荐在 Stage 2 获批后隔离引入 `.studio-vendor/` 并由总指挥合并入 `studio/VENDOR-REGISTRY.md`：

| 建议登记 ID | 仓库名与真实 URL | License | 活跃度 / 最新版本（核验） | 入库方式与核心价值 |
| :---: | :--- | :---: | :--- | :--- |
| **V-07-1** | **[`yomotsu/camera-controls`](https://github.com/yomotsu/camera-controls)** | **MIT** | ~2.5k stars；npm **`3.1.2`** | 隔离至 `.studio-vendor/refs/camera-controls/`（或局部 `package.json` 依赖）。原生提供带临界阻尼平滑过渡的 `setLookAt / fitToBox / dollyTo / boundaryEnclosingBox` 与双指捏合，可直接驱动 **360° 衣物检视与收银屏/试衣间平滑推拉**，省去自写大量边界与手势数学。 |
| **V-07-2** | **[`yoannmoinet/nipplejs`](https://github.com/yoannmoinet/nipplejs)** | **MIT** | ~2.0k+ stars；npm **`1.0.4`**（零依赖、TS 支持） | 隔离至 `.studio-vendor/refs/nipplejs/`（或局部依赖）。成熟的多点触控 **Dynamic Floating 虚拟摇杆** 参考/实现，原生区分 `pointerId` 与 touch/mouse，方便快速对照验证双区触控稳定性；亦可按 `< 150 行` 极简自研并吸收其多指隔离与防越界逻辑。 |
| **V-07-3** | **[`gkjohnson/three-mesh-bvh`](https://github.com/gkjohnson/three-mesh-bvh)** | **MIT** | ~3.7k+ stars；Three.js 生态标杆 | 隔离至 `.studio-vendor/refs/three-mesh-bvh/`（或局部依赖）。加速 1F 建筑壳体/道具的 **射线拾取（交互命中检测）** 与 **胶囊体防穿墙碰撞检测（ShapeCast）**，避免每帧在 2 万+ 面高模上做暴力三角相交。 |

> **附注备选（R3F 赛道赛马参考）**：[`pmndrs/ecctrl`](https://github.com/pmndrs/ecctrl)（**MIT**，~800+ stars，npm **`2.0.2`**）为 R3F + Rapier 物理字符控制器，包含 touch controls 与动画状态机参考。因本期 1F 为平地精品店，纯运动学胶囊体比引入完整 Rapier WASM 更省包体与启动时间，故仅作为 Stage 3 R3F 赛道的架构参考，不强绑主线。

---

## 四、给跨部门协作的确认与 Stage 3 交付接口

- **致 `06-face-anim-ta`（`50632117-dd76-4de9-8b6d-b04f9b1becb2`）**：已全面对齐并完成 `ACK` 定稿！包含 `walk_female (1.41 m/s)` / `walk_male (1.67 m/s)` / `run (5.53 m/s)` 的 **剥离 `Hips.xz` 原地循环方案**、`0.16s / 0.14s` 启停惯性、`55°` Turn-in-Place 阈值、`±50°` Orientation Warping、`timeScale/strideScale` 公式、`inertializeSeq` 单调递增防漏帧序号、`headbobPhase` 全步态周期归一化及可选 `targetLookAtWorld` / `aimYaw`（见第 1.4 节 `LocomotionFrameState`）。另记录 `06c-github-human-assets.md` 筛出的 **Quaternius Universal Animation Library（CC0）** 作为后续 8 向 / Turn-in-Place 动作备胎库。
- **致 `08-aifree-ui-lead` / `03-engine-architect`**：双层 iOS Safari 防橡皮筋 CSS+JS、4 态互斥输入上下文、`pointerId` 双指隔离与 `.allow-scroll` 白名单需在 Stage 3 三强引擎赛马原型中统一落地验收。
- **Stage 3 最小验收口径**：390×844 真机/模拟触屏下，左区慢推摇杆 `0.6–0.9 m/s` 肉眼无滑步、右区拖转镜头不触发误点击、轻点吊牌 `0.24 s` 丝滑拉近、`Esc`/空白平滑退出且无残留惯性、iOS 边缘拖拽零橡皮筋回弹。
