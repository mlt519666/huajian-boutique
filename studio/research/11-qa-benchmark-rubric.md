# 11 · 自动化 QA 与性能裁判基准测试规范（Stage 1 调研与 Stage 3 赛马评分卡）

> **岗位**：11 号员工 `11-qa-benchmark`（完全独立裁判，不参与编写任何业务功能代码）
> **阶段**：Stage 1（2025–2026 前沿基准规范调研）→ 供 Stage 2 辩论对齐与 Stage 3 三强引擎赛马（`03a-three-ecs` / `03b-babylon` / `03c-r3f`）及 Stage 4 双裁判评测执行
> **硬红线锚点**：对齐 [CHARTER.md](../CHARTER.md)（P0 开局流畅加载、P0 脸部流畅度、移动端单层 VRAM ≤ 64 MB、桌面端 ≤ 128 MB、首屏交互本地 `< 3s` / 公网 `< 5–8s`、单文件 `< 400 行`）与 [AI-FREE-UI-LAW.md](../AI-FREE-UI-LAW.md)

---

## 一、本机跑测环境核验与工具链决策

已在本机完成只读环境勘测：

| 检查项 | 实测结果 | 裁判结论 |
| :--- | :--- | :--- |
| Node.js / npm | `v24.14.0` / `11.18.0` | 完全满足现代 Playwright Node.js 脚本与 ESM/TS 跑测 |
| Python Playwright | 无（按章程禁用） | 全链路采用 **Node.js Playwright + CDP** |
| 系统 Microsoft Edge | **已存在**：`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` | 推荐 `channel: 'msedge'` 直调本机 Edge，免下载数百 MB 独立 Chromium |
| GPU 硬件加速验证 | 跑测前强制门禁校验 `UNMASKED_RENDERER_WEBGL` | 检出 `SwiftShader` / `llvmpipe` / 软件渲染时，**直接判定性能采样无效并中止** |

### 依赖安装建议（仅限 `devDependencies`，严禁打入生产包）

1. **核心自动化驱动**：`playwright-core`（推荐，极轻，直接调用本机 `msedge` 通道）或 `@playwright/test`（2025–2026 年 Playwright 最新演进已至 v1.65/v1.66 系列，新增规则化重试、CLI/MCP 调试增强；[Playwright Release Notes](https://playwright.dev/docs/release-notes)）。
2. **VRAM 字节级拦截探针**：`webgl-memory`（`GMAN_webgl_memory` 虚拟扩展；仅在基准测试注入层加载，严禁在生产环境常驻）。
3. **图像差分回归（可选）**：`pixelmatch` + `pngjs`（用于同一机位跨引擎/跨迭代像素差分与黑屏/撕裂自动初筛）。
4. **注意**：Stage 1 只出具规范与依赖建议，不在仓库安装任何包；实际安装与脚本编写在 Stage 2 对齐后由总指挥批准执行。

---

## 二、2025–2026 WebGL/WebGPU 自动化基准测试前沿调研

综合 `search_web` 对 2025–2026 浏览器图形测试与引擎剖析工具的核验，本规范采用以下六项工业级方法论：

### 2.1 Playwright + Edge/Chromium 新无头模式 GPU 加速（ANGLE / D3D11）
- 默认 Playwright `chromium-headless-shell` 不具备完整硬件 GPU 加速，会静默回退至 SwiftShader 软件光栅化，导致 FPS/Frame Pacing 失真（据 Playwright 官方文档、promaton.com、michelkraemer.com 2025–2026 实践）。
- Windows 宿主机必须显式使用**完整版浏览器通道 + 新无头模式 + ANGLE D3D11 参数**：
  ```ts
  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: [
      '--headless=new',
      '--enable-gpu',
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--ignore-gpu-blocklist',
      '--disable-software-rasterizer',
      '--disable-dev-shm-usage',
      '--enable-unsafe-webgpu', // 仅在 WebGPU 对照组启用，默认记录实际 backend
    ],
  });
  ```
- **开跑前强制自检**：注入 `gl.getExtension('WEBGL_debug_renderer_info')` 读取 `UNMASKED_VENDOR_WEBGL` 与 `UNMASKED_RENDERER_WEBGL`（必要时可附 `chrome://gpu` 快照存证）。若字符串含 `SwiftShader`、`Software` 或 `llvmpipe`，立即标记 `INVALID_GPU_FALLBACK` 并终止成绩录入。

### 2.2 CDP Tracing（Perfetto 管线）与运行时诊断域
- Chromium 已全面迁移至 **Perfetto** 追踪格式与 `PerfettoSQL` 查询引擎（corewebvitals.io / perfetto.dev）。
- 通过 `const cdp = await page.context().newCDPSession(page)` 开启并采集：
  - `Tracing.start` 推荐分类：`disabled-by-default-devtools.timeline,v8.execute,toplevel,blink.user_timing,gpu,viz`
    - `gpu`：着色器编译、纹理上传、命令缓冲区执行、GPU 进程活动。
    - `viz`：合成器帧聚合、显示调度与跨进程帧提交延迟。
    - `devtools.timeline` + `blink.user_timing`：与前端 `performance.mark()` 严格时间轴对齐。
  - `Performance.getMetrics`：采样 `Nodes`、`LayoutCount`、`RecalculateStyleCount`、`JSEventListeners`，抓 DOM/React 频繁重排与监听器泄漏。
  - `SystemInfo.getProcessInfo`：记录 GPU/Renderer/Browser 进程 PID 与开销分布。
  - `Memory.getSamplingProfile`：低开销抽样 JS 堆分配趋势，与 VRAM 分离排查。

### 2.3 WebGL/WebGPU 显存（VRAM）与纹理几何精确计账
- **严禁把 JS 堆快照或磁盘 GLB/PNG 文件大小当成 VRAM**。浏览器沙盒出于隐私与驱动抽象不直接暴露精确 VRAM，需采用双层互证：
  1. **通用底层拦截（`webgl-memory` / `GMAN_webgl_memory`）**：必须在引擎调用 `getContext('webgl2')` **之前**注入 `page.addInitScript()` 拦截 `createTexture` / `createBuffer` / `bufferData` / `texImage2D` 等调用，读取 `ext.getMemoryInfo().memory`（含 `buffer`、`texture`、`renderbuffer`、`drawingbuffer`、`total` 字节）及 `ext.getResourcesInfo()` 定位泄漏对象（greggman.github.io/webgl-memory；WebGPU 路线对应 `webgpu-memory`）。
  2. **引擎原生统计互证**（用于排查 Draw Calls、三角形与材质/几何计数）：
     - **Three.js `r188`（`0.188.0`）**：使用 `renderer.info.memory`（`geometries`、`textures`）与 `renderer.info.render`（`calls`、`triangles`）。**关键坑位**：使用多 pass / 节点化 `RenderPipeline`（`r183` 引入，替代旧 `EffectComposer`）时必须设 `renderer.info.autoReset = false` 并在每帧渲染前手动 `renderer.info.reset()`（threejs.org / threejsroadmap.com）。**版本红线修正**：`PCFSoftShadowMap` 经 `r182–r186` 弃用过渡后，已于 **`r186` 在 `WebGPURenderer` 中正式移除**（必须统一迁移为原生软阴影 `PCFShadowMap`）；`THREE.Clock` 已于 `r183` 弃用（改用 `THREE.Timer` 且每帧调用 `timer.update()`）。
     - **Babylon.js `9.x`（`9.0` 于 2026-03-26 正式发布）**：引入 Clustered Lighting、Programmable Frame Graph、Dynamic IBL Shadows 与 Inspector v2（React 模块化重写，解决大场景层级卡顿）；性能采样使用 `EngineInstrumentation`（`captureGPUFrameTime = true`、`captureShaderCompilationTime = true`）与 `SceneInstrumentation`（`captureActiveMeshesEvaluationTime`、`captureRenderTargetsRenderTime`、`captureDrawCalls`）（babylonjs.com）。
     - **React Three Fiber `v9.8.2`（React 19）**：注意 Strict Mode 双挂载效应可能引发几何/材质重复创建与着色器编译毛刺；关注 `frameloop="demand"` 静态空闲能力与 `useLoader` 实例复用，辅助剖析可接 `r3f-perf` / `r3f-webgpu-perf`（pmnd.rs）。
  3. **压缩纹理 VRAM 口径校验**：PNG/JPEG 解码后按未压缩 RGBA8 **4 Bytes/px × 1.33（含 mipmap）** 占据显存（一张 2048×2048 ≈ 21.3 MB VRAM）；**KTX2（Basis Universal ETC1S / UASTC）** 保持 GPU 块压缩驻留显存，通常可缩减 **75%–87.5%** 纹理显存（niallarnfield.com）。
  4. **浏览器进程交叉复核**：对比基准空载页与场景稳态/反复切换服饰后的 Chromium **GPU Process** 私有内存斜率（对应 Chrome 任务管理器指标）。

### 2.4 Frame Pacing、1% Low FPS 与 GPU 时间戳查询
- 平均 FPS 会掩盖 GC 停顿、着色器编译卡顿与纹理上传尖峰，因此采用 **Pacing 四件套**（testbenchmark.com / MDN）：
  1. **Average FPS** 与 **Median Frame Time (`P50`)**
  2. **1% Low FPS**：将采样窗口内全部 `rAF` delta 降序排列，取最慢 `max(1, floor(N × 0.01))` 帧求均值 `avgWorstMs`，计算 `1000 / avgWorstMs`
  3. **P95 / P99 Frame Time (ms)** 与 **Stutter Count**：统计 `delta > max(50ms, 2 × P50)` 的顿挫帧次数及占比
  4. **GPU 异步耗时（条件启用）**：若上下文支持 `EXT_disjoint_timer_query_webgl2`，采集真实 GPU 渲染耗时（单位 ms），每次读取前强制检查 `GPU_DISJOINT_EXT` 剔除无效采样（mozilla.org / web3dsurvey.com）。

### 2.5 开局加载瀑布采样：`PerformanceObserver` + LoAF（弃用旧式 TTI 误导）
- Lighthouse v10 起已正式弃用高波动的传统 **TTI**，转向 **INP**（交互到下一帧）与 **TBT**（总阻塞时间）（chrome.com）。
- 对于 3D 精品店应用，纯 HTML 的 LCP/FCP 不能代表 3D 场景真正可交互，因此本规范采用 **「Web Vitals + 3D 自定义里程碑」双轨瀑布**：
  - `PerformanceObserver` 监听 `paint`（FP / FCP）、`largest-contentful-paint`（LCP，`buffered: true`）
  - **`long-animation-frame`（LoAF，Chrome/Edge 123+ 原生取代 legacy `longtask`）**：捕获 > 50ms 长动画帧的 `duration`、`blockingDuration`、`styleDuration`/`forcedStyleDuration` 以及精确脚本归因 `scripts[]`（sourceURL / invoker / duration）（chrome.com / embrace.io），直接定位开局解析 GLB 或编译 Shader 谁堵死主线程！
  - **3D 专属里程碑**（通过 `performance.mark()` 与 `window.__FLEUR_BENCH__.milestones` 双写）：
    - `t0_navStartMs`：导航起点（相对 `performance.timeOrigin` 置 0）
    - `t1_shellVisibleMs`：首屏极简框架可见（严禁白屏）
    - `t2_firstDrawMs`：WebGL/WebGPU 完成第一次真实含建筑壳 `draw*` 提交（瞬间触发 `FIRST_DRAW.png` 抓拍）
    - `t3_firstInteractiveMs`：主控/触控响应就绪且首屏清晰（本地交互目标 `< 3000ms`）
    - `t4_heroReadyMs`：Phase 2 核心店装 + Hero/PK 新人物 + 动画就绪且不阻塞交互
    - `t5_fullReadyMs`：Phase 3 全量流式资源完成（另可附测连续 1000ms 无 >50ms LoAF 的稳态点）

---

## 三、Stage 3 三强引擎赛马 100 分制客观评分卡

### 3.1 总权重与门禁设计

| 维度 | 权重 | 对应章程优先级 | 主责参考指标 |
| :--- | :---: | :--- | :--- |
| **A. 开局流畅加载** | **25 分** | **P0 生存指标** | `FirstFrame`、`InteractiveReady`、LCP、LoAF 阻塞时长、分阶段无白屏 |
| **B. 稳定帧率与流畅度** | **20 分** | **P0 体验指标** | `Avg FPS`、`1% Low FPS`、`P99 Frame Time`、Stutter 率、视角切换平滑度 |
| **C. VRAM 洁净度** | **20 分** | **P0 生存红线** | 移动端/桌面端总 VRAM、纹理/几何预算、往返泄漏斜率、Draw Calls |
| **D. 画面与脸部还原** | **20 分** | **P0 视觉指标** | 固定机位截图保真、五官/下颌蒙皮与眨眼流畅、光影织物材质、无 AI 味 |
| **E. 包体与维护性** | **15 分** | 工程红线 | 产物体积（gzip/brotli）、代码行数规范、TS 严格度、生态与 WebGPU 就绪 |
| **合计** | **100 分** | — | — |

### 3.2 一票否决与封顶红线（Hard Gates）

出现以下任一情况，**无论其他得分高低**，强制触发降档/封顶：

1. **HG-1 软件渲染作废**：检测到 `SwiftShader` / `llvmpipe` → 整份成绩无效（`INVALID_RUN`），重跑。
2. **HG-2 致命错误或上下文丢失**：运行全程出现 `webglcontextlost` / `device.lost`、Shader 编译错误、或 ≥ 1 条未捕获运行时异常 → **总分封顶 59 分（淘汰）**。
3. **HG-3 白屏卡死**：首屏 `t2_firstDrawMs > 6000ms` 或 `t1_shellVisibleMs > 2000ms` 且期间存在黑/白空画布 → **A 项直接封顶 10/25**。
4. **HG-4 移动端显存爆红**：标准 1F 垂直切片稳态 `VRAM > 96 MiB` → **C 项直接 0 分**；`64 MiB < VRAM ≤ 96 MiB` → **C 项封顶 10/20**（对齐移动端 `≤ 64 MiB = 67,108,864 bytes` 硬指标，严守 `1 MiB = 1,048,576 bytes` 二进制换算）。
5. **HG-5 严重视觉穿帮 / 反人类 UI**：12 号玩家体验批判官实机复核发现明显五官崩坏、颈部撕裂、T-pose/滑步卡死或违反 [AI-FREE-UI-LAW.md](../AI-FREE-UI-LAW.md) 红线（Emoji 图标、紫蓝霓虹按钮、遮挡中央视野 > 25%）→ **D 项封顶 10/20** 并列为返工项。
6. **HG-6 人物批判红牌联动（硬指令 #13）**：若独立 **100 分制《人物与脸部严苛批判评分卡》** 得分 **`< 75 分`**（或触发前 4 项任一 `≤ 6/15` 单项熔断、`V-02/V-11/V-12`），则 Stage 3 引擎总表 **D 项同步封顶 `≤ 10/20` 预警**，并在 `scorecard.md` 与 Gate 2 看板强制标红 `CHAR_VETO` 退件；未交齐 6 机位贴脸考卷直接拒评。
7. **VRAM 双轨互证告警（`VRAM_AUDIT_WARN`）**：引擎 `getRenderCost().estimatedVramMB` 与独立 `GMAN_webgl_memory` / `webgpu-memory` 仲裁值偏差 **`> ±15%`** 时自动标警，由 `03/05` 定位漏计纹理/RT（不直接判淘汰，但须复核后方能确认 C 项得分）。

---

### 3.2.1 独立 100 分制《人物与脸部严苛批判评分卡》（硬指令 #13 · 与 12 号主审完全对齐）

> **「人物建模批判小组」编制**：主审 `12-player-critic`（[12](conversation://7752ef44-9a30-4104-a410-c51f67e0dd0f)，逐张 `read_file` 肉眼审片打 8 维分） · 量化副审 `11-qa-benchmark`（负责 6 机位自动化出图、三角面/骨骼/贴图分辨率/VRAM/Draw Call 硬指标采集与 `< 75` 门禁校验） · 技术顾问 `06-face-anim-ta`。原文锚点见 [12-player-critic-charter.md](12-player-critic-charter.md) 第八节。

| 总分区间 | 裁决状态 | 处置与 Gate 2 联动 |
| :---: | :---: | :--- |
| **`≥ 85 分`** | **绿牌优胜候选** | 准入 Gate 2 老板决策板 |
| **`75 – 84 分`** | **黄牌带病入围** | 亮黄牌逐项标缺陷与返工清单，进入 Stage 7 限期清零 |
| **`< 75 分`** | **红牌直接判负** | **强制 Gate 2 红牌否决**，打回 `06 + 04` 重做；同步触发引擎总表 **HG-6（D 项封顶预警）** |
| **单项熔断** | **强行归零否决** | 前 4 项（15 分核心面部维度）任一 `≤ 6 / 15`，或触发 `V-02 / V-11 / V-12`，总分 `≥ 75` 仍判负 |

> 旧版基线刻度参考（`tailor.png` / `multi.png`）：12 号主审摸底估分 **`~24 / 100`**，远低于红牌淘汰线。

| 序号 | 批判维度 | 满分 | 量化副审（11 号）同步采集客观辅助项 |
| :---: | :--- | :---: | :--- |
| **1** | **五官比例与审美吸引力** | **15** | 头部三角面数、视距占比、`FACE_FRONT` / `FACE_PROFILE` 裁切校验 |
| **2** | **表面平滑度与零低模棱角**（鼻梁/颧骨/下颌/额头） | **15** | 法线平滑/切线空间完整性、高光突变梯度初筛（辅助抓 `V-11`） |
| **3** | **眼球角膜高光与视线生命感**（眨眼/微扫视） | **15** | 独立眼球材质/Blendshape 存在性、`trigger-blink-and-gaze` 帧间像素差分 |
| **4** | **素瓷肤质与着色真实度**（哑光温润/SSS） | **15** | 贴图分辨率与格式（KTX2 vs 未压缩 PNG）、高光过曝占比（`>250` 像素%） |
| **5** | **发丝体积、发际线与剪影自然度** | **10** | Alpha/头发材质 Draw Call 与 overdraw 压力 |
| **6** | **下颌、颈部与锁骨肩线蒙皮连续性** | **10** | 骨骼数、最大影响权重数、左右转头 `FACE_3Q_*` 接缝检查 |
| **7** | **步态、重心惯性与防滑步**（对标《和平精英》） | **10** | `WALK_STRIDE_BURST` 3 帧连拍（间隔 `250–350 ms`）、帧间隔抖动与 Contact AO |
| **8** | **2D 肖像—3D 实模一致性与左岸气质** | **10** | 色温/动态范围一致度、零“照骗”跨世代断层（辅助抓 `V-03`） |
| **合计** | — | **100** | **缺任一考卷图直接退件（不评残卷）** |

---

### 3.3 细化量化阈值（逐项可机判）

> 说明：以下延迟/帧率阈值默认基于**本机 Edge（D3D11 硬件加速）冷启动禁缓存 + `1280×720` 桌面基准与 `390×844` 移动模拟（CPU 4× 节流）**。连续指标按分档线性插值，每组方案独立跑 **N = 3 次取中位数** 并同时披露极差。

#### A. 开局流畅加载（25 分）

| 子项 | 满分 | 满分阈值（优秀） | 良好（70%） | 及格（40%） | 0 分红线 | 采样口径 |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **A1 首屏壳可见 `t1_shellVisibleMs`** | 4 | ≤ 300 ms | ≤ 600 ms | ≤ 1000 ms | > 1500 ms | `getLoadWaterfall()` / FCP |
| **A2 3D 首帧提交 `t2_firstDrawMs`** | 6 | ≤ 1200 ms | ≤ 2000 ms | ≤ 3000 ms | > 4500 ms | 首个含建筑壳 `draw*`（同步抓 `FIRST_DRAW.png`） |
| **A3 场景可交互 `t3_firstInteractiveMs`** | 6 | ≤ 2000 ms | ≤ 3000 ms | ≤ 4500 ms | > 6000 ms | 本地基准目标 `< 3s` |
| **A4 主线程阻塞 `LoAF blockingDuration` 累计（0→`t4_heroReadyMs`）** | 5 | ≤ 150 ms | ≤ 400 ms | ≤ 800 ms | > 1500 ms | `long-animation-frame` 聚合 |
| **A5 分阶段渐进加载纪律** | 4 | Phase 1 壳→Phase 2 店装/Hero→Phase 3 二级服饰错峰分层，Phase 3 期间 `1% Low ≥ 30 FPS` | 2 阶段分层，轻微波动 | 一次性加载但 < 3s | 单包堵死主线程白屏 | Network 瀑布 + rAF |

#### B. 稳定帧率与流畅度（20 分）

| 子项 | 满分 | 满分阈值（优秀） | 良好（70%） | 及格（40%） | 0 分红线 | 采样口径 |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **B1 桌面稳态平均 FPS（1280×720）** | 4 | ≥ 58 FPS（锁定 60 Hz 显示器） | ≥ 52 FPS | ≥ 40 FPS | < 30 FPS | 预热 120 帧后采样 600 帧 |
| **B2 桌面 1% Low FPS** | 5 | ≥ 50 FPS 且 ≥ 85% Avg | ≥ 42 FPS | ≥ 30 FPS | < 20 FPS | 最慢 1% 帧均值换算 |
| **B3 移动模拟 4× CPU 节流 1% Low（390×844）** | 5 | ≥ 40 FPS | ≥ 30 FPS | ≥ 22 FPS | < 15 FPS | 模拟中低端机主线程压力 |
| **B4 帧间隔 P99 与顿挫率（Stutter %）** | 4 | P99 ≤ 22 ms 且顿挫率 ≤ 0.5% | P99 ≤ 33 ms 且 ≤ 2% | P99 ≤ 50 ms 且 ≤ 5% | P99 > 80 ms 或 > 10% | `delta > max(50, 2×P50)` |
| **B5 交互/走动与镜头切换平滑度（INP / Shader 毛刺）** | 2 | 切机位/换衣无 >100 ms 尖峰，INP ≤ 80 ms | 尖峰 ≤ 150 ms，INP ≤ 150 ms | INP ≤ 200 ms | 明显卡顿 ≥ 250 ms | `PerformanceObserver` + rAF |

#### C. VRAM 洁净度（20 分）

| 子项 | 满分 | 满分阈值（优秀） | 良好（70%） | 及格（40%） | 0 分红线 | 采样口径 |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **C1 稳态总 VRAM（含纹理+缓冲+RT）** | 8 | ≤ 40 MiB | ≤ 52 MiB | ≤ 64 MiB（章程红线） | > 96 MiB（HG-4） | `GMAN_webgl_memory`（`bytes / 1048576`）仲裁 |
| **C2 纹理压缩与单张规格纪律** | 3 | 全量核心贴图 KTX2 / 尺寸 ≤ 1K（脸部例外 ≤ 2K 压缩） | ≥ 70% 压缩贴图 | 无 >2K 未压缩贴图 | 出现 4K 未压缩 PNG/JPG | 资源清单审计 + `getResourcesInfo` |
| **C3 反复换衣/进出区域泄漏斜率（5 轮往返）** | 5 | 末轮减首轮稳定态 ≤ +0.5 MiB（归零误差内） | ≤ +2.0 MiB | ≤ +5.0 MiB | > +5.0 MiB 或线性爬坡 | 5 轮 `swap-garment-cycle` + `disposeAll()` |
| **C4 渲染管线效率（Draw Calls & 三角面）** | 4 | Draw Calls ≤ 60，同屏三角面 ≤ 150k | ≤ 100，≤ 250k | ≤ 160，≤ 400k | > 250 或 > 600k | 引擎 `info` / `SceneInstrumentation` |

#### D. 画面与脸部还原（20 分）

> 注：本项 **10 分机判客观指标 + 10 分联合 12 号批判官肉眼审片打分**（固定机位无损 PNG 经 `read_file` 逐张核查，消除“跑分高但画面塑料/五官崩坏”的作弊空间）。

| 子项 | 满分 | 评分细则 |
| :--- | :---: | :--- |
| **D1 固定机位渲染完整性与动态范围（机判 4 分）** | 4 | 8 张基准图无全黑/全白/缺失贴图/严重锯齿；中心区域 luminance 直方图不过曝死白（>250 像素占比 ≤ 8%）且不死黑（<10 像素占比 ≤ 12%）；色空间正确（ACESFilmic / AgX 风格一致，未双重 gamma） |
| **D2 脸部拓扑、皮肤质感与微动作流畅度（双评 8 分）** | 8 | 锚定 `FACE_FRONT`、`FACE_3Q_LEFT/RIGHT`、`FACE_MACRO_EYE_JAW`、`WALK_STRIDE_BURST`：五官不塌陷/不诡异反光（3 分）；下颌/颈部转动无撕裂拉伸（2 分）；眨眼频率/视线跟随自然且连续帧位移无跳变（2 分）；发丝/瞳孔高光与耳廓/面颊不过度塑料蜡像感（1 分） |
| **D3 左岸精品店光影与织物材质（双评 5 分）** | 5 | 石灰石/拉丝黄铜/织物/玻璃反射粗糙度层次分明，无廉价塑料强高光（3 分）；接触阴影/落地阴影稳定不闪烁、不悬空（2 分） |
| **D4 HUD 极简去 AI 味与视野留白（双评 3 分）** | 3 | 符合 [AI-FREE-UI-LAW.md](../AI-FREE-UI-LAW.md)：中央 **≥ 75% 视野** 留给 3D 店铺与人物；常态控件 ≤ 6 组；零 Emoji、零紫蓝发光、390×844 不重叠不截断 |

#### E. 包体与维护性（15 分）

| 子项 | 满分 | 满分阈值（优秀） | 良好（70%） | 及格（40%） | 0 分红线 | 采样口径 |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **E1 引擎 JS 首屏包体（Brotli / Gzip）** | 5 | ≤ 200 KB (br) | ≤ 350 KB (br) | ≤ 550 KB (br) | > 850 KB (br) | `vite build` 产物体积（不含共享 GLB） |
| **E2 源码模块化与 `< 400 行` 红线合规** | 4 | 单文件全部 ≤ 350 行且职责清晰 | 1 个 350–400 行 | 少量越线需备注 | 出现 > 600 行巨石文件 | 静态脚本统计 |
| **E3 TypeScript 严格度与构建健康** | 3 | `strict: true` 零 error 零 `@ts-ignore` | 零 error，≤ 2 处注释豁免 | 零 error | `tsc --noEmit` 报错 | `tsc --noEmit` |
| **E4 WebGPU 演进友好度与独立团队维护成本** | 3 | 一套材质/着色路径平滑覆盖 WebGL2 + WebGPU，生态文档成熟，无 React 19/StrictMode 双挂载暗坑 | 需少量双轨分支但稳定 | 迁移改造成本高 | 无 WebGPU 路径或强耦合黑魔法 | 架构审查（对照 03/04） |

---

## 四、统一 `window.__FLEUR_BENCH__` `v1.0.0` 契约签收（单一事实源）

> **Stage 2 A 组冻结签收（2026-12-27）**：原 Stage 1 草案已按 [01-engine-render-face-alignment.md](../comms/01-engine-render-face-alignment.md) 正式收敛合并进 **[engine-bakeoff-spec.md](../rfc/engine-bakeoff-spec.md)（`v2 Frozen`）**。以下为唯一现行标准，不再维护重复的 `S0–S7` / `t0_navStart` 别名：

### 4.1 已冻结核心接口与字段要点（完整 TS 定义见 `engine-bakeoff-spec.md` 第五节）
- **引擎 ID**：`EngineId = 'three-ecs' | 'babylon-9' | 'r3f-v9'`；公平模式 `?mode=parity`（增强展示 `?mode=enhanced` 严格隔离）。
- **唯一加载瀑布字段（`getLoadWaterfall()`）**：`t0_navStartMs`、`t1_shellVisibleMs`、`t2_firstDrawMs`、`t3_firstInteractiveMs`、`t4_heroReadyMs`、`t5_fullReadyMs`。
- **VRAM 双轨互证**：引擎自报 `getRenderCost().estimatedVramMB`（约定二进制 `MiB = bytes / 1048576` 口径防 4.8% 换算误报）+ `11` 号在 `addInitScript` 独立注入 `GMAN_webgl_memory` / `webgpu-memory` 仲裁；偏差 **`> ±15%`** 标 `VRAM_AUDIT_WARN`。
- **核心确定性钩子**：`waitForStage`、`waitFrames`、`resetCounters`、`setCamera(presetId)`、`setCharacter(charId)`、`setWalkBurstPhase('start' | 'mid-stance' | 'stop-pivot')`、`setAnimationState`、`setCrowdCount`、`runAction`、`runPerfCapture`、`dumpReport`、`disposeAll`、`getResidualResources`。
- **首帧与性能统计细则补充**：建议三强在 `t2_firstDrawMs` 首次真实 `draw*` 提交后同步派发 `window.dispatchEvent(new CustomEvent('fleur:first-draw'))` 方便 Playwright 即时捕获 `FIRST_DRAW.png`；`FramePerfSnapshot.p1LowFps` 按最慢 `max(1, floor(N × 0.01))` 帧均值换算 `1000 / avgWorstMs`。

### 4.2 冻结店铺机位矩阵（4 个 + `FIRST_DRAW.png`）

| 枚举 ID | 视口与 DPR | 构图语义 | 机判与 12 号核验重点 |
| :--- | :---: | :--- | :--- |
| **`CAM_OVERVIEW`** | `1280×720` (≤2) | 进店正对全景（涵盖原 `S1`） | 方案 A 色调、软阴影/接触阴影、HUD 留白 ≥ 75% |
| **`CAM_BOUTIQUE_MERCH`** | `1280×720` (≤2) | 对齐 `02b` 8.9m 中轴与陈列（涵盖原 `S2`） | 中岛 Rule of Three、拱架洗墙、东窗晨光与织物近景 |
| **`CAM_HERO_MEDIUM`** | `1280×720` (≤2) | 中景导购/收银关系（涵盖原 `S6`） | 缎面/亚麻 PBR、脚底接触与收银区纵深 |
| **`CAM_PORTRAIT_MOBILE`** | `390×844` (DPR 2) | 移动竖屏实战视图（涵盖原 `S7`） | 刘海/Home 条避让、CPU 4× 节流帧率与 draw call 压力 |

> 开局首帧抓拍：`t2_firstDrawMs` 触发瞬间直接存为 `FIRST_DRAW.png`（不单占机位枚举）。
> 命名规范：`studio/benchmarks/<run-id>/<engine>/<preset>_<viewport>_run<n>.png`，同目录产出 `summary.json`、`trace.json` 与 `scorecard.md`。

#### 4.2.1 硬指令 #13：Stage 4 人物贴脸 6 机位批量抓拍契约（与 `12-player-critic` 严格一致）

统一布光：**`3000K` 暖中性主光（`#FFD9A8`）+ 柔化补光（严禁惨白无影平光）**，固定视口 **`1440×900`**、**`deviceScaleFactor: 1`**。每个候选人物必须自动化抓齐以下 **6 项 / 8 张无损 PNG**（`WALK_STRIDE_BURST` 含 3 帧连拍），并同步附带客观硬件统计（三角面数、骨骼数、贴图分辨率/格式、VRAM、Draw Call）：

| 机位 ID | 角度与距离（锚定 `Head` / 角色根坐标） | 连拍帧数 | 输出命名（`character-audit/<char-id>/`） | 核心严查维度 |
| :--- | :--- | :---: | :--- | :--- |
| **`FACE_FRONT`** | 正面平视眼高，距面部 `0.75 m`（含头颈肩胸上） | 1 | `FACE_FRONT_1440x900.png` | 五官比例、眼球视线、素瓷肤质、与 2D 肖像直比 |
| **`FACE_3Q_LEFT`** | 左侧 `3/4` 斜角（`+35°~40°`），距面部 `0.75 m` | 1 | `FACE_3Q_LEFT_1440x900.png` | 左颧骨/鼻翼过渡、发际线与鬓角、左下颌转头蒙皮 |
| **`FACE_3Q_RIGHT`** | 右侧 `3/4` 斜角（`-35°~40°`），距面部 `0.75 m` | 1 | `FACE_3Q_RIGHT_1440x900.png` | 右颧骨/鼻翼对称、右侧发片穿帮、右颈部拉伸 |
| **`FACE_PROFILE`** | 纯侧面 `90°`，距面部 `0.85 m` | 1 | `FACE_PROFILE_1440x900.png` | 鼻梁/人中/下巴侧颜剪影、后脑体积、下颌—颈线连接 |
| **`FACE_MACRO_EYE_JAW`** | 超近距微距 `0.40 m`（斜 `15°`，聚焦眼周—鼻梁—下颌线） | 1 | `FACE_MACRO_EYE_JAW_1440x900.png` | 硬核抓低模棱角/硬阴影条纹（`V-11`）、角膜高光、SSS |
| **`WALK_STRIDE_BURST`** | 侧前 `2.8 m` 全身视角，间隔 `250–350 ms` | **3** | `WALK_STRIDE_BURST_{0,1,2}_1440x900.png` | 步态惯性、脚底锁地防滑步（`V-12`）、Contact AO 与裙摆 |

> **残卷拒评铁律**：Playwright 批量脚本末尾自动校验上述 8 张 PNG 是否齐全且非全黑/全白，同时读取 `character-meta.json`；缺任何 1 张或人物总分 `< 75` 自动写入 `CHAR_VETO` 退件标记，不得送入 Gate 2 老板决策板。

---

## 五、实机自动化采样流水线（公平控制变量）

### 5.1 公平赛马控制条件
1. **统一资产与场景口径**：三强方案必须加载同一批经 `05/06` 确认的基准 GLB（若某引擎启用了独有优化如 Meshopt/KTX2，需在 `summary.json` 显著披露并在 Stage 2 确认全员平权可用）。
2. **统一静态服务**：本地启动同端口/同配置生产构建预览服务（`dist/` 静态托管，开启与线上一致的 gzip/brotli 估算，禁止 dev server HMR 开销混入性能分）。
3. **统一冷启动与隔离**：每次 run 新建全新 `browser.newContext()` + `Network.setCacheDisabled(true)`，串行跑测避免多实例抢占 GPU。
4. **预热与样本量**：每种场景先预热 `120` 帧剔除 JIT 与首次 Shader 编译噪声，再连续采样 `600` 帧（≈ 10s @ 60Hz）；每个引擎重复 `N = 3` 轮取中位数，并输出 min/max 极差。
5. **异常防作弊**：跑测脚本同时抓取 `console.error`、`pageerror`、`webglcontextlost`，并通过 Canvas 像素方差检测“空转黑屏刷 60 FPS”。

### 5.2 六步执行流

1. **Preflight**：检查 `msedge.exe`、确认 GPU 非 `SwiftShader`、核验 `dist/` 构建产物与 `tsc --noEmit`、统计源码行数与 Brotli 包体。
2. **Cold Boot Trace**：注入 `GMAN_webgl_memory` 与 `PerformanceObserver`（LCP / Paint / LoAF），开启 CDP `Tracing.start`，导航至待测页，记录 `t0 → t5` 全瀑布并抓拍 `FIRST_DRAW.png`。
3. **Steady-State Cruise（桌面 `1280×720`）**：切至 `CAM_OVERVIEW` 预热 120 帧，采样 600 帧 `rAF` delta + `EXT_disjoint_timer_query_webgl2`（若支持）+ Draw Calls + VRAM，计算 `Avg FPS`、`1% Low`、`P95/P99`、`Stutter %`。
4. **Mobile Emulation Stress（`390×844` + CDP `Emulation.setCPUThrottlingRate({ rate: 4 })`）**：复测移动稳态 `1% Low FPS` 并抓拍 `CAM_PORTRAIT_MOBILE`。
5. **Leak & Swap Cycle（5 轮往返）**：调用 `runAction('swap-garment-cycle')` → `waitFrames(30)` → `runAction('flush-unused-resources')` → `waitFrames(30)` 重复 5 轮，记录每轮 `vram.totalBytes` 与 GPU 进程内存斜率。
6. **Deterministic Shot Capture & Report**：依次抓齐 `CAM_OVERVIEW`/`CAM_BOUTIQUE_MERCH`/`CAM_HERO_MEDIUM` 与 6 机位人物考卷（8 张 `1440×900` PNG，含 `WALK_STRIDE_BURST` 3 帧连拍），落盘 PNG + `trace.json` + `summary.json` + `scorecard.md`，移交 12 号批判官做视觉终审。

---

## 六、Stage 2 对齐清单（待 `send_message` 讨论冻结）

1. 与 **03 号引擎总架构师** 对齐：`window.__FLEUR_BENCH__` 协议是否写入 `studio/rfc/engine-bakeoff-spec.md`，确认三强统一坐标系与 8 个机位精确 `[x, y, z]`。
2. 与 **04 号光影着色器** 对齐：确认基准场景 Tonemapping/色彩空间口径，以及是否需要为 Three.js `r188`（`r183+` `RenderPipeline`）强制关闭 `renderer.info.autoReset`、统一使用 `PCFShadowMap`（`r186` 已移除 `PCFSoftShadowMap`）。
3. 与 **05 号资产流式 TA** 对齐：确认 `/assets-bench/` KTX2 / Meshopt 预处理包与 `t2_firstDrawMs` / `t5_fullReadyMs` 的精确触发点。
4. 与 **06 号脸部与动捕 TA** 对齐：`trigger-blink-and-gaze` 与 `set-walk-phase-mid-stride` 两个确定性钩子的默认帧号/状态定义。
5. 与 **12 号玩家体验批判官** 对齐：D 项双评表中 10 分主观视觉裁决与 10 分机判指标的交接方式及退回返工阈值。
6. 与 **总指挥** 确认：是否批准在 Stage 2/3 引入轻量 `devDependencies`（`playwright-core` + `webgl-memory` + 可选 `pixelmatch`/`pngjs`）走本机 `msedge` 通道。

---

## 七、参考资料与 2025–2026 核验出处

- Playwright Release Notes（2025–2026 v1.65/v1.66 演进与 `channel: 'msedge'`）：[playwright.dev/docs/release-notes](https://playwright.dev/docs/release-notes)
- Playwright Headless GPU / ANGLE D3D11 & Vulkan 加速实践：`promaton.com`、`michelkraemer.com`、`playwright.dev`
- CDP Tracing（Perfetto / `PerfettoSQL`）与诊断域（`Performance.getMetrics`、`SystemInfo.getProcessInfo`、`Memory.getSamplingProfile`）：`chromedevtools.github.io/devtools-protocol`、`perfetto.dev`、`corewebvitals.io`
- Long Animation Frames（LoAF）取代 Long Tasks 及 INP/TBT 关系：`developer.chrome.com`、`embrace.io`
- WebGL VRAM 追踪：`webgl-memory`（`GMAN_webgl_memory`）与 `webgpu-memory`（`github.com/greggman/webgl-memory`、[webgl-memory.js](https://greggman.github.io/webgl-memory/webgl-memory.js)）
- WebGL2 GPU 耗时查询与硬件信息：`EXT_disjoint_timer_query_webgl2`、`WEBGL_debug_renderer_info`（MDN `developer.mozilla.org`、`web3dsurvey.com`）
- KTX2（Basis Universal）对比 PNG/JPEG 显存占用：`niallarnfield.com`、`babylonjs.com`
- Three.js `r183–r188` 更新（`WebGPURenderer`、`three/tsl`、`r183` `THREE.Timer` & 节点化 `RenderPipeline`、`r186` 在 WebGPU 路径正式移除 `PCFSoftShadowMap` 须用 `PCFShadowMap`、`renderer.info.autoReset`）：`threejs.org`、`threejsroadmap.com`、`threejsresources.com`
- Babylon.js `9.x`（`9.0` 于 2026-03-26 正式发布：Clustered Lighting、Frame Graph、Dynamic IBL Shadows、Inspector v2、`EngineInstrumentation` / `SceneInstrumentation`）：`babylonjs.com`、`blogs.windows.com`
- React Three Fiber `v9.8.2`（React 19 兼容、`useLoader` 实例支持、`frameloop="demand"`、`r3f-perf`）：`r3f.docs.pmnd.rs`
- Frame Pacing / 1% Low FPS / Stutter Count 指标定义：`testbenchmark.com`

---

## 八、`.studio-vendor/` 隔离复用候选（硬指令 #10 · 严禁全局安装）

> 严格遵循 [CHARTER.md](../CHARTER.md) 硬指令 #10：以下 **3 个真实、活跃、许可清晰** 的 GitHub 项目仅允许下载至本仓库 `.studio-vendor/` 隔离复用（并在 [VENDOR-REGISTRY.md](../VENDOR-REGISTRY.md) 登记来源、commit、License 与用途），**严禁全局安装**。

| 候选仓库 | GitHub URL | License | 活跃度 / 特点 | 入库 `.studio-vendor/` 价值 |
| :--- | :--- | :---: | :--- | :--- |
| **`greggman/webgl-memory`**<br>（兄弟库 `webgpu-memory`） | https://github.com/greggman/webgl-memory | **`MIT`** | ~403 ★ / 22 tags，2026 持续维护 | 在 WebGL2 上下文创建前本地注入 `page.addInitScript()`（零外链），精确拦截 `buffer` / `texture` / `renderbuffer` / `drawingbuffer` / `total` 字节数及未释放对象，硬卡移动端 **VRAM ≤ 64 MB** 红线与 5 轮换衣泄漏斜率 |
| **`microsoft/playwright-mcp`** | https://github.com/microsoft/playwright-mcp | **`Apache-2.0`** | 41,500+ ★，Microsoft 官方 2025–2026 高频更新 | 复用无障碍树语义定位、网络拦截、JS 执行与 Tracing/录屏标准封装，配合项目内 `playwright-core`（`channel: 'msedge'`）无全局安装运行，同时服务 11 号量化跑测与 12 号批判官走店 |
| **`mapbox/pixelmatch`** | https://github.com/mapbox/pixelmatch | **`ISC`** | 数千 ★，2025–2026 演进至 **`v8.x`**（**OKLab + HyAB** 感知色差取代旧 YIQ） | 极简纯 JS 像素差分库，专用于 Stage 3 固定 8 机位 / Stage 4 6 机位人物考卷 / Stage 7 迭代回归比对（抗抗锯齿抖动、假阳性低）及黑屏/贴图缺失/撕裂初筛 |

> **去重备注**：`https://github.com/ChromeDevTools/chrome-devtools-mcp`（`Apache-2.0`，63k–64k ★，Google 官方，内建 `performance_start_trace` / `performance_analyze_insight`）亦非常优秀；但本机插件环境已提供 `chrome-devtools` 能力且我方直连 Playwright CDP `Tracing.start` 即可采集 `gpu`/`viz` 底层帧轨迹，故暂不重复入库 `.studio-vendor/`，仅作性能归因备选参考。
