# 03 · 2026 前沿 3D 引擎架构调研与选型分析（`03-engine-architect`）

- **岗位**：03 号 · 引擎总架构师（引擎渲染中心）
- **阶段**：Stage 1（2026 前沿调研与三强赛马设计）
- **调研核验日期**：2026-12-26（所有版本号、API 变更与浏览器支持矩阵均通过 `search_web` 核验）
- **配套赛马契约**：[engine-bakeoff-spec.md](../rfc/engine-bakeoff-spec.md)

---

## 一、`assets-harvested/` 实际资产盘点与 P0 显存风险诊断

通过对 `E:\huajian-boutique\assets-harvested\` 全量逐文件扫描，当前已收编资产共 **48 个文件，原始体积合计 `51.391 MB`**：

| 目录分组 | 文件数 | 原始体积 (MB) | 核心文件与单件体积 | 风险分级与诊断 |
| :--- | :---: | :---: | :--- | :--- |
| `arch/` | 2 | **4.053** | `fleur_main_shell_v3.glb` (2.106 MB)、`fp_hands_v3.glb` (1.947 MB) | 🟡 首屏壳体尚可，但需剥离未压缩贴图与合并静态材质以控 draw calls |
| `fixtures/` | 11 | **4.010** | `prop_arch_cabinet.glb` (1.081 MB)、`prop_island.glb` (0.667 MB)、`prop_arch_rack.glb` (0.522 MB)、`prop_facade.glb` (0.518 MB)、`prop_double_rack.glb` (0.442 MB)、`prop_chandelier.glb` / `prop_bench.glb` (各 0.176 MB) 等 11 件 | 🟢 体积可控，适合做几何批处理与 `InstancedMesh` / Thin Instances |
| `animations/` | 6 | **0.970** | `idle.glb` (0.383 MB)、`talk.glb` (0.255 MB)、`browse.glb` (0.109 MB)、`walk_female.glb` (0.106 MB)、`walk_male.glb` (0.068 MB)、`run.glb` (0.047 MB) | 🟢 轻量，但 `character_manifest.json` 中仍有占位路径映射待统一 |
| `characters/` | 8 | **25.305** | `clerk_female_lod1.glb` (**10.182 MB**)、`customer_female_qipao.glb` (4.503 MB)、`cust_female_lod0.glb` (2.956 MB)、`cust_female_lod1.glb` (2.744 MB)、`cust_woman_base.glb` (2.231 MB)、`cust_man_base.glb` (1.764 MB)、`cust_man_base_lod1.glb` (0.920 MB)、`character_manifest.json` (0.006 MB) | 🔴 **P0 爆显存头号元凶**：仅 `clerk_female_lod1.glb` 单个 LOD1 文件即达 `10.182 MB`（内嵌高分辨率 PNG/未压贴图解码后 VRAM 极易达 `30–50+ MB`） |
| `garments/` | 8 | **16.671** | `cat_shirt.glb` (**4.785 MB**)、`cat_coat.glb` (**3.883 MB**)、`cat_shoe.glb` (2.056 MB)、`cat_dress.glb` (1.994 MB)、`cat_jewelry.glb` (1.433 MB)、`cat_accessories.glb` (1.111 MB)、`cat_skirt.glb` (0.815 MB)、`cat_bag.glb` (0.594 MB) | 🔴 **P0 风险**：衬衫与大衣两件品类精模合计 `8.668 MB`，若未做 KTX2/Meshopt 与按需流式加载，直接击穿移动端 `64 MB` VRAM 红线 |
| `portraits/` | 4 | **0.212** | `customer_vip_alt.webp` (0.089 MB)、`clerk_female_closeup.webp` (0.048 MB) 等 | 🟢 极轻，满足首屏异步拉取 |
| `blender_scripts/` | 9 | **0.170** | 仅制作参考脚本（不入构建产物） | — |
| **合计** | **48** | **51.391 MB** | — | **严禁开局一次性并发解码** |

### 架构师核心结论（绑定引擎需求）
1. **未压缩磁盘体积 `51.39 MB` ≠ 显存 `51.39 MB`**：GLB 内嵌 JPEG/PNG 在 GPU 上传时会解压为 RGBA8（带 mipmap ×1.33），单层全部直载会远超章程 **移动端单层 VRAM ≤ 64 MB** 红线。
2. **引擎必须原生高效配合三件套**：
   - `EXT_meshopt_compression`（极速 WASM 几何解压）
   - `KHR_texture_basisu`（KTX2 / Basis Universal GPU 原生压缩，直接进 ASTC/BC7/ETC2 显存）
   - **分阶段渐进流式加载 + 显式引用计数资源回收**（Phase 0 引擎与 HUD → Phase 1 1F 建筑壳可交互 → Phase 2 店装与核心 Hero → Phase 3 二级服饰/客流错峰解码）。
3. **当前移动端 draw call 约束**：2026 移动端 60 FPS 稳态推荐控制在 **100–150 draw calls/帧** 以内。静态店装必须合并或实例化，严禁每个 GLB primitive 单独提交一次 draw call。

---

## 二、2026 WebGPU 浏览器支持基线（决定不可选纯 WebGPU 引擎）

经 2026 年实测与规范资料核验：

| 平台 / 浏览器 | WebGPU 默认支持状态 | 关键约束与坑点 |
| :--- | :--- | :--- |
| **Safari / iOS 26+** | ✅ 默认开启（Safari 26 / iOS 26 / iPadOS 26 / macOS 26 / visionOS 26） | 强绑定系统版本；iOS 25 及更早设备仍无原生默认 WebGPU |
| **Chrome for Android** | ✅ 支持（Android 12+，Chrome 121+） | 受驱动黑名单与 GPU 芯片差异限制（如部分三星 Xclipse GPU 仍有限制/滞后） |
| **Firefox** | ⚠️ 桌面支持（Win 141+、macOS Apple Silicon 145+ / 全 macOS 147+） | **Firefox for Android 默认未开启**，Linux 仍在 Nightly/实验阶段 |

> **硬性架构结论**：2026 年对面向大众手机与浏览器的《人靠衣装 · FLEUR》而言，**必须采用「WebGPU 优先 + 无缝 WebGL2 自动回退」双后端架构**。任何仅支持 WebGPU、无 WebGL2 回退的方案（如 `@babylonjs/lite` 独跑）现阶段不能作为唯一生产主干。

---

## 三、2026 三大候选引擎前沿版本与深度对比

### 1. Three.js（代号 `03a-three-ecs`）
- **最新稳定版**：**`r188`（npm `three@0.188.0`，2026-12-21 发布）**；前序关键版本：`r187`（2026-10-30）、`r186`（2026-09）、`r185`（2026-07）、`r184`（2026-04）、`r183`（2026-02-18）、`r182`（2025-12-10）。
- **2026 关键 API 演进与重大避坑（必须传给 04/05/06/11）**：
  - **`PCFSoftShadowMap` 已在 `r186` 正式移除**！仓库旧文档 `docs/16` 仍写着 `PCFSoftShadowMap`，必须全面迁移为 **`PCFShadowMap` + `light.shadow.radius`**（`public/scene.js` 已先期使用 `PCFShadowMap`）。
  - **`r187` 两大画质红利**：① PMREM 环境贴图基于 cube render target 重建，反射精度显著提升（利好黄铜、玻璃橱窗与缎面旗袍）；② `MeshPhysicalMaterial` 引入 **EON 粗糙漫反射 BRDF**（显著提升石灰石墙面、粗纺亚麻与方案 E+B 素瓷哑光肌肤的边缘与漫反射质感）。
  - **`r188` 四大工程红利**：① 原生 **LOD 平滑过渡**（`LOD.transition` + TSL `lodTransition`/`lodDither`），消除客流切换 LOD 突跳；② `WebGPURenderer` 新增 **`GPUTimer`**（替代废弃的 `trackTimestamp`），可精准采 GPU 帧耗时；③ 新增 **`renderer.info.resources`** 资源追踪与 Inspector 显存视图，直接赋能自动化泄漏检测；④ 移除 27 个旧版后处理 Pass，`LightProbe` 废弃改用 `LightProbeGrid`。
  - **`r183` 命名更新**：`PostProcessing` 正式更名为 **`RenderPipeline`**；`Clock` 废弃，改用 **`Timer`**。
- **WebGPU 与 TSL 成熟度**：
  - 从 `three/webgpu` 导入 `WebGPURenderer`，采用异步初始化 `await renderer.init()`；若硬件/浏览器不支持 WebGPU，**自动透明回退到内置 WebGL2 后端**，通过 `renderer.backend.isWebGPUBackend` 查询实际后端。
  - **TSL（Three.js Shading Language）** 用 JS/TS 节点描述材质与后处理，一次编写编译为 WGSL（WebGPU）与 GLSL（WebGL2），彻底解决跨后端着色器双写问题；同时需注意旧版 `ShaderMaterial` / `RawShaderMaterial` / `onBeforeCompile` 不兼容 `WebGPURenderer` 节点管线。
- **包体与资源回收**：
  - 主包 `three@0.187/0.188` 核心约 **`~724.9 KB` minified / `~181.3 KB` gzipped**（Bundlephobia）。引入 `three/webgpu` + `three/tsl` 会额外拉入节点材质系统与双后端抽象，需实测赛马构建产物体积。
  - **资源回收方案**：Three.js 无全局自动引用计数，切换楼层/换装必须由自研轻量 ECS / AssetManager 执行显式 `dispose()`（递归遍历 `geometry.dispose()`、所有材质槽 `texture.dispose()`、`material.dispose()`、切换时停 rAF 并适时 `renderer.dispose()`），配合 `r188` `renderer.info.resources` 做自动化归零断言。
- **架构适配度**：与 `studio/CHARTER.md` 的「轻量 ECS + 自研确定性循环 + 无框架重包 + 极客级画质调优」高度契合，也是仓库既有资产验证最充分的生态。

---

### 2. Babylon.js（代号 `03b-babylon`）
- **最新稳定版纠偏（重要！）**：章程与花名册旧称 `Babylon.js 8`，经 2026 核验实际版本线为：
  - **`Babylon.js 8.0`**：2025-03-27 发布。
  - **`Babylon.js 9.0`**：**2026-03-26 发布**，当前 npm `@babylonjs/core` 按周迭代至 **`9.40+`**（并同步迁移至 TC39 Stage 3 装饰器）。
  - **Stage 3 赛马建议**：`03b-babylon` 应直接以 **`@babylonjs/core@9.x`（严格深路径导入）** 参赛，而非已落后的 8.x！
- **2026 关键能力（面向 FLEUR）**：
  - **WebGPU 成熟度**：原生 `WebGPUEngine` 与 WGSL 管线高度完整，支持自动回退 WebGL2；9.0 引入 **Frame Graph** 渲染图架构（大幅降低中间 RT 显存占用）与 **Clustered Lighting**（适合多层精品店多盏射灯/壁灯同时照亮而不崩性能）。
  - **光影与 PBR/SSS**：9.0 强化 **Textured Area Lights（带发射贴图的矩形面光）**，非常契合法式精品店大落地窗柔光与灯箱；`PBRMaterial` 原生集成 `subSurface`（SSS/半透/折射）、`sheen`、`clearCoat`、`anisotropy`，零手写着色器即可映射 `KHR_materials_*` 扩展，且已加入 **OpenPBR (Alpha)** 支持。
  - **glTF 流式加载**：原生支持 **`MSFT_lod` + HTTP Range Requests** 渐进式粗到细加载，配合 `EXT_meshopt_compression` 与 `KHR_texture_basisu`（KTX2/Basis），开局首帧流式体验工程化完成度极高。
  - **动画重定向**：9.0 原生强化 Animation Retargeting，对后续统一 Mixamo/CC4 骨骼与多体型顾客变体很有价值。
- **包体与 Tree-shaking 痛点（关键短板）**：
  - 若从根入口 `@babylonjs/core` 直接导入，因原型副作用注册（`sideEffects`），产物会膨胀到 **`2–7 MB` raw / `1–1.8 MB` gzipped**。
  - 即使严格采用**深路径导入**（如 `@babylonjs/core/Engines/engine`），最小场景仍约 **`1.5–2.5 MB` raw / `450–700 KB` gzipped**；完整引入 `@babylonjs/loaders`（glTF）与 PBR/GUI 后极易达到 **`1.2–2.0 MB` gzipped**（约为 Three.js 核心的 3–6 倍），需配合 `import()` 动态懒加载隔离。
  - **衍生观察项 `@babylonjs/lite`**：2026 年中发布的全新无类、极度可 Tree-shake 的**纯 WebGPU 引擎**（官方 BoomBox PBR+IBL 样例仅 **`~84.5 KB` raw / `~34 KB` gzipped**，比传统 Babylon 小约 19 倍）。但因其**无 WebGL2 回退**，暂不适合作为本次全平台赛马主干，可列为 2027 高端旗舰端技术储备。
- **资源回收方案**：内建 `AssetContainer` 与 `dispose()` 体系完善，按楼层/资源包统一 `removeAllFromScene()` + `container.dispose()`，比裸 Three.js 不易漏释放。

---

### 3. React Three Fiber / R3F（代号 `03c-r3f`）
- **最新稳定版核验**：
  - **稳定生产组合**：**`@react-three/fiber` `v9`（最新 `9.8.2`）** + **React `19`** + **`@react-three/drei` `^10.x`** + **`zustand` `^5.x`**。
  - **前瞻分支（Alpha/Beta）**：**R3F `v10`** 正在推进默认 `WebGPURenderer`、`@react-three/tsl` Hooks（`useUniforms`/`useNodes`/`usePostProcessing`）、独立重写帧循环调度器（支持固定步长物理）及 WebGPU 区块懒加载（避免首包膨胀）；遗留 GLSL 需切到 `@react-three/fiber/legacy`。因 v10 仍处预发布阶段，**Stage 3 稳健基准应测 `v9.8.2 + React 19 + Drei v10 + Zustand v5`**（并明确标注 WebGPU 需手动传入 `WebGPURenderer` 实例或评估 legacy GLSL 兼容性）。
- **核心优势与 v9 变化**：
  - 完整对齐 React 19 Strict Mode，可在开发期提前暴露挂载/卸载泄漏。
  - 工厂式 `extend()` 减少全局命名冲突与 TS 样板；`useLoader` 支持传入预创建的全局单例 loader（共享 `GLTFLoader` + `KTX2Loader` + `MeshoptDecoder`，防止重复开 WASM Worker）。
  - 与 `08-aifree-ui-lead`（若 HUD 采用 React）共享状态与交互开发心智成本较低，组件化表达试衣间、商品陈列与换装状态清晰。
- **性能开销与 GC 抖动风险（必须严控）**：
  - **声明式 Reconciler 开销**：R3F 本质是 Three.js 的 React 协调器，底层图形上限与 Three.js 相同，但**额外的 React 树 diff 与 JS 栈开销**在低端手机单核上不可忽视。
  - **致命反模式 #1（Re-render 风暴）**：将高频状态（玩家坐标、镜头角度、动画进度）写入 React `useState` 或订阅过宽的 Zustand selector，会导致整个 3D 子树每帧重渲染，帧率雪崩。**铁律**：`useFrame` 内必须用 `useStore.getState()` 无订阅读取，仅低频 UI 状态走精确 selector。
  - **致命反模式 #2（帧循环 GC 抖动）**：在 `useFrame` 中 `new THREE.Vector3()` / 临时数组 / 闭包每帧产生垃圾回收毛刺（1% Low FPS 暴跌）。**铁律**：模块级对象池复用 + `.set()`/`.copy()` 原地修改。
  - **资源回收陷阱**：`@react-three/drei` 的 `useGLTF` / `useTexture` 内部缓存默认常驻，若切楼层不主动调用 `clear()` 并配合显式 dispose，极易在移动端发生 OOM 刷新白屏。
  - **包体叠加**：在 Three.js 基础上额外背负 `react` + `react-dom` + `@react-three/fiber` + `@react-three/drei` + `zustand` 首包解析与内存开销。

---

## 四、横向对比总表（面向 FLEUR 关键指标）

| 评估维度 | Three.js `r188` ECS (`03a`) | Babylon.js `9.x` (`03b`) | R3F `v9.8.2` + Drei `10` + Zustand `5` (`03c`) |
| :--- | :--- | :--- | :--- |
| **底层渲染器与双后端** | `WebGPURenderer` + 自动 WebGL2 回退（TSL 统一 WGSL/GLSL） | `WebGPUEngine` + 自动 WebGL2 回退（WGSL/GLSL 完整） | 底层依赖 Three.js；v9 默认 WebGL2（手动接 `WebGPURenderer`），v10 预发布才默认 WebGPU |
| **首包 JS 体积（基准）** | **最小**（核心 ~181 KB gzip；加 `webgpu/tsl` 赛马实测） | **最大**（深路径最小 ~450–700 KB gzip；含 glTF/PBR 常达 1.2–2 MB gzip） | **中等偏大**（Three.js + React 19 + R3F + Drei 子集 + Zustand） |
| **开局流式加载能力** | 需自研分阶段队列 + `GLTFLoader` + `Meshopt` + `KTX2` 单例 | **原生强**（`MSFT_lod` + Range 请求 + 完善 `AssetContainer`） | 依赖 React `Suspense` + 共享 loader 单例（易瀑布串行阻塞） |
| **画质/光影/SSS（方案 A+E+B）** | `r187` EON 漫反射 + 重建 PMREM + TSL 自定义伪 SSS/织物 sheen 自由度最高 | 开箱即用：带贴图面光、Clustered Lighting、`PBRMaterial` 原生 SSS/Sheen/OpenPBR | 与 Three.js 同源，但 Drei 部分旧助手依赖 GLSL 需核查 WebGPU 兼容性 |
| **帧循环与 GC 可控性** | **最高**（命令式纯 TS ECS 循环，零框架 diff，对象池直观） | **高**（引擎内建调度与合并/裁剪工具） | **中**（易误触发 React re-render 与闭包 GC 抖动，纪律要求最严） |
| **显存回收与泄漏可观测性** | 需自建回收；`r188` **`renderer.info.resources`** 强力兜底 | **强**（`AssetContainer.dispose()` 成套回收） | 需防 Drei 缓存残留 + 显式 `dispose()`；React 19 StrictMode 辅助暴露泄漏 |
| **工程结构与 `<400 行` 友好度** | 高（ECS System/Component 天然按职责拆小） | 高（Scene/Module 职责清晰，但调试器与 API 体积大） | 高（组件化直观，但 3D 状态与 React UI 边界易耦合） |
| **去 AI 味极简 HUD 协作** | 引擎完全解耦 DOM，HUD 可纯原生 CSS/轻量框架（零冗余） | 同左，不建议用 Babylon GUI 替代精品店网页极简 HUD | 天然绑定 React UI，适合 React 党但加重首屏解析负担 |

---

## 五、架构师预判与 Stage 2 待对齐问题

**初步倾向（不预设胜负，严格交由 Stage 4 双裁判用数据裁决）**：
- **Three.js `r188` ECS** 在**包体、EON 哑光质感、TSL 定制着色器、纯命令式 0-GC 帧循环与 `renderer.info.resources` 可观测性**上最具锋芒；
- **Babylon.js `9.x`** 在**开箱即用的 `MSFT_lod` 流式加载、面光/Clustered Lighting、原生 PBR SSS 与 `AssetContainer` 回收**上是极强对手，主要考验其深路径 Tree-shaking 后的真实首包与移动端初始化速度；
- **R3F `v9`** 在**研发效率与 React HUD 协同**上有优势，但需在 60s 实机压测中证明自己不会因 Reconciler/GC 抖动输给裸 Three.js ECS。

**Stage 2 需向 04 / 05 / 06 / 11 号对齐的 1 个核心问题**：
> **「全员是否统一将 Stage 3 三强赛马的渲染管线基线锁定为 `WebGPU 优先 + WebGL2 自动回退`（Three.js 升级到 `r188` 并废除 `PCFSoftShadowMap` 改用 `PCFShadowMap`，Babylon 对齐 `9.x` 深路径而非 `8.x`），同时由 05 号先明确是否给赛马场提供同一份压缩测试包（Meshopt+KTX2），还是按现有 `assets-harvested/` 原包裸跑测极端压力？」**

---

## 六、参考来源（2025–2026 `search_web` 核验出处）
1. Three.js releases & `r188` (`0.188.0`, 2026-12-21) / `r187` (EON BRDF, PMREM) / `r186` (移除 `PCFSoftShadowMap`) / `r183` (`RenderPipeline`, `Timer`)：[github.com/mrdoob/three.js/releases](https://github.com/mrdoob/three.js/releases)、[utsubo.com](https://www.utsubo.com/)、[ai-game.dev](https://ai-game.dev/)、[threejs.org/changelog/?r188](https://threejs.org/changelog/?r188)、[bundlephobia.com (three)](https://bundlephobia.com/package/three)
2. Babylon.js 8.0 (2025-03-27) / 9.0 (2026-03-26) / `@babylonjs/lite` (2026 mid, ~34 KB gzipped) / `PBRMaterial` SSS & OpenPBR / `MSFT_lod`：[babylonjs.com](https://www.babylonjs.com/)、[npmjs.com/@babylonjs/core](https://www.npmjs.com/package/@babylonjs/core)、[github.com/BabylonJS/BabylonLite](https://github.com/BabylonJS/)
3. React Three Fiber v9 (`9.8.2`) / React 19 / Drei `^10.x` / Zustand `^5.x` / R3F v10 preview：[pmnd.rs](https://docs.pmnd.rs/)、[npmjs.com/@react-three/fiber](https://www.npmjs.com/package/@react-three/fiber)、[npmjs.com/@react-three/drei](https://www.npmjs.com/package/@react-three/drei)
4. 2026 WebGPU 浏览器支持（Safari/iOS 26、Chrome Android 121+、Firefox Win 141+/macOS 145+）：[web.dev](https://web.dev/)、[github.com/gpuweb/gpuweb](https://github.com/gpuweb/gpuweb)、[redlinesoft.net](https://redlinesoft.net/)
