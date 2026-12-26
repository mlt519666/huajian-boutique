# RFC · Stage 3 三强引擎实机赛马公平契约（`engine-bakeoff-spec` · **v2 Frozen**）

- **状态**：**`v2 Frozen`**（经 Stage 2 跨会话对齐 A 组 `03/04/05/06/11` 裁决冻结，见 [01-engine-render-face-alignment.md](../comms/01-engine-render-face-alignment.md)）
- **责任主席**：03 号 · 引擎总架构师（`03-engine-architect`）
- **参赛隔离目录（严禁互相引用代码或直接复制 `m43` 旧巨石 JS）**：
  - `three-ecs` → `spikes/engine-three-ecs/`（`three@0.188.0` + 纯 TS 轻量 ECS + `WebGPURenderer` 自动回退 WebGL2）
  - `babylon-9` → `spikes/engine-babylon/`（`@babylonjs/core@9.x` **严格深路径导入** + `WebGPUEngine` 自动回退 WebGL2）
  - `r3f-v9` → `spikes/engine-r3f/`（`@react-three/fiber@9.8.2` + `react@19` + `@react-three/drei@^10.x` + `zustand@^5.x`）
- **评测双裁判**：`11-qa-benchmark`（量化采集 + 独立 VRAM 互证） + `12-player-critic`（实机走店 + 人物 6 机位贴脸主审）

---

## 一、公平性六条铁律（违规直接取消资格 / 触发硬门禁）

1. **同源预处理基准包（废除原包裸跑）**：三强必须共享 Stage 2.5 统一产出的 **`/assets-bench/`** 完全相同 URL 与字节文件；严禁私自减面、删贴图或降低模型分辨率。
2. **同源灯光与 `?mode=parity` / `?mode=enhanced` 严格隔离**：公平基准分仅采 `?mode=parity`（锁定方案 A + ACES Filmic `exposure=1.0` + 统一 HDR/IBL）；引擎独有画质增强（`r187` EON、`MeshSSSNodeMaterial`、`AgX`、Babylon `Textured Area Light` / `Clustered Lighting` / `SSSS PrePass` / `OpenPBR`）**仅允许通过 `?mode=enhanced` 单独截图展示**，严禁污染公平基准分。
3. **同源分辨率与 DPR 上限**：
   - 店铺桌面基准：`1280×720`（DPR 上限 `Math.min(devicePixelRatio, 2)`）。
   - 店铺竖屏移动模拟：`390×844`（DPR `2`，附加 CDP CPU `4×` 节流压测）。
   - 人物批判 6 机位考卷（硬指令 #13）：**固定 `1440×900`、`deviceScaleFactor: 1`**。
4. **同源四阶段流式瀑布**：严格执行 `Phase 0（壳框架+UI）→ Phase 1（1F 建筑壳可交互）→ Phase 2（店装+Hero/PK 人物+动画）→ Phase 3（二级品类服饰错峰解码）`，严禁假进度条遮盖白屏。
5. **VRAM 双轨互证（移动端 ≤ `64 MiB` 红线）**：引擎自报 `getRenderCost()` + `11` 号独立注入 `GMAN_webgl_memory`（`addInitScript`）/ `webgpu-memory` 交叉核验；`> 64 MiB` 封顶扣分，`> 96 MiB` 直接 C 项 0 分。
6. **工程红线**：单文件原则 `< 400 行`，TypeScript `strict: true`，禁止全局安装外部工具（仅限 `.studio-vendor/` 隔离复用）。

---

## 二、锁定基准测试资产包 **`/assets-bench/`**（Stage 2.5 统一产出）

> **重要变更（v1 → v2 Frozen）**：正式废弃裸跑 `clerk_female_lod1.glb`（`10.18 MiB`）与 `customer_female_qipao.glb`（`55.33 MiB VRAM`）原包！`assets-harvested/` 保持只读不动；Stage 2.5 由 `05 + 06` 幂等产出 `/assets-bench/`，全部 3D 资产均已完成以下预处理：

### 2.1 Stage 2.5 强制预处理标准（全引擎平权受益）
- **几何与动画**：全量 **`EXT_meshopt_compression`**（禁用 Draco，避免额外解码器且支持 Morph/动画）；`arch/fleur_main_shell_v3.glb` 执行 `weld + join`（160 mesh 合并为按材质约 19 mesh）并预留 `TEXCOORD_1`；`garments/` 展示版减面至 `1.5–3 万面`；**`walk_female/male` 与 `run` 剥离 `Hips.xz` 根位移**（保留 `Y` 起伏防瞬移）。
- **贴图与显存**：分轨 **`KTX2 / BasisU`**（BaseColor/Emissive 用 `ETC1S`，Hero 脸部及全部 Normal/ORM 用 `UASTC + Zstd`）；删除/标量化 `customer_female_qipao` 内 3 张 `<1.2 KB` 近纯色 ORM PNG（立省 `12.0 MiB` VRAM）；Hero 单人 **≤ 8–10 MiB VRAM**，Crowd 单人 **≤ 2.5–3.0 MiB VRAM**。
- **脸部与眼神修正**：`clerk_female_lod1` 走 `prune + sparse + meshopt`（剥离 187 组冗余 `MORPH_NORMAL`）；`Wolf3D_Head` 执行**跨 UV 接缝法线焊接 + 面积/角度加权平滑法线 + 补齐 MikkTSpace `TANGENT`**；`Wolf3D_Eye` 修正湿润角膜（`roughness = 0.06–0.10`, `ior = 1.38–1.40`, `clearcoat = 1.0`, `clearcoatRoughness = 0.03–0.05`，**同步剥离/覆盖原 ORM `roughnessMap`**）。

### 2.2 锁定场景资产矩阵（店铺 1F + 新旧人物同台 PK）

| 加载阶段 | 类别 | `/assets-bench/` 资产组 | 说明与压测目的 |
| :---: | :--- | :--- | :--- |
| **Phase 1** | 1F 空间壳 | `arch/fleur_main_shell_v3.glb`（已 `weld+join+meshopt`） | `t1_shellVisibleMs` / `t2_firstDrawMs` / `t3_firstInteractiveMs` 计标（目标 Draw Call ≤ 25） |
| **Phase 2** | 1F 核心店装（唯一真相源 [layout-f1-bench.json](../benchmarks/layout-f1-bench.json)） | `fixtures/prop_{arch_cabinet,island,arch_rack,double_rack,bench,fitting_room,jewelry_case,jute_rug}.glb`（**`prop_counter` / `prop_chandelier` / `prop_facade` 因去重与室内聚焦设为 `enabledInBakeoff: false`，严禁与壳体内置同名件重叠 Z-fighting — 对应 `FB-09`**） | 家具占地 `15.31㎡` (**`11.6%`** ≤ `12%`)、0 碰撞、0 越界、中轴纵深 **`8.95m`** |
| **Phase 2** | **老角色基线对照（PK 槽位 `hero_legacy_smoothed`）** | `[-0.85, 0, 0.95]`, `rotY=12°`（由 `layout-f1-bench.json` 唯一锚定）：按轮次挂载 `characters/cust_female_lod0.glb`（已修 `Wolf3D_Head` 焊缝+眼角膜）/ `cust_woman_base.glb` / `clerk_female_lod1.glb`（已 `prune+sparse+meshopt`） | 与右侧 GitHub 新模对称受光（距 `1.80m`）；严禁直接读取 `assets-harvested/` 原版 |
| **Phase 2** | **#13 开源新人物（PK 槽位 `hero_github_pk`）** | `[0.95, 0, 0.95]`, `rotY=-12°`：按轮次挂载 `characters-vendor/rocketbox_*.glb`（`memoriesrohit/avatar-studio`，**MIT**，`<10K` 面 + 52 ARKit）或 `characters-vendor/vrm_maker_hero_*.glb`（`ffunch/vrm-avatar-maker`，**MIT + CC0**，无头 Blender strip `VRMC_materials_mtoon` 转纯 PBR GLB） | 与左侧老模型完全对称，严禁二次元 MToon 混框；目标 Hero ≤ `6.5–10 MiB` VRAM |
| **Phase 2** | **基础动捕（原地循环）** | `animations/{idle,walk_female,walk_male,talk}.glb`（已剥离 `Hips.xz`） | 检验步态平滑、`Orientation/Stride Warping` 与 `WALK_STRIDE_BURST` |
| **Phase 3** | **#13 开源 Crowd 池（≤ 5–6 模板）** | `characters-vendor/valid_avatar_{01..06}.glb`（源自 `c-frame/valid-avatars-glb`，**MIT**，`512px` ETC1S + `meshopt`，≤ 2.5 MiB/人） | 压测 14 人并发复用（共享骨架/材质）、远距 LOD 与显存上限 |
| **Phase 3** | 二级品类服饰样板 | `garments/{cat_shirt,cat_coat,cat_bag}.glb`（已减面 + `meshopt`） | 验证后台错峰流式解码不阻塞交互（`1% Low ≥ 30 FPS`） |

> 备注：`LeePerrySmith`（CC BY 3.0）仅允许出现在离线 SSS/Dual-Lobe 标定页，**不进入正式店面**。全部外部入库资产须登记于 `studio/VENDOR-REGISTRY.md`。

---

## 三、锁定版本参数与「方案 A：圣日耳曼暖哑光平衡态」

| 参数项 | `?mode=parity` 公平基准值 | `three-ecs` (`three@0.188.0`) | `babylon-9` (`@babylonjs/core@9.x` 深路径) | `r3f-v9` (`@react-three/fiber@9.8.2`) |
| :--- | :--- | :--- | :--- | :--- |
| **时间与管线 API** | 强制现代无废弃 API | **`Timer`**（禁 `Clock`）、**`RenderPipeline`**、`renderer.info.autoReset = false`（帧首手动 `reset()`） | **`EngineInstrumentation`** + **`SceneInstrumentation`** | 同 `three-ecs`；`useFrame` 禁 React 订阅与临时对象分配 |
| **背景色** | `#DED9CB`（Limestone Warm） | `new Color(0xded9cb)` | `Color4.FromHexString('#DED9CBFF')` | 同 `three-ecs` |
| **Tone Mapping** | **ACES Filmic, `exposure = 1.0`** | `ACESFilmicToneMapping`, `1.0` | `TONEMAPPING_ACES`, `exposure = 1.0` | 同 `three-ecs` |
| **半球环境光** | Sky `#FFFAF0` / Ground `#C3B8AD`, **`1.44`** | `HemisphereLight(0xfffaf0, 0xc3b8ad, 1.44)` | `HemisphericLight`（校准均值亮度误差 **≤ ±5%**） | 同 `three-ecs` |
| **主方向光（侧窗）** | `#FFF1D8`, `(-4, 9, 6)` → `(0, 0.8, 0)`, **`1.80`** | `DirectionalLight(0xfff1d8, 1.8)` | `DirectionalLight`（方向归一化） | 同 `three-ecs` |
| **暖吊灯点光 ×2** | `#FFDFB5`, `(-3, 3, -2)` & `(3, 3, -2)`, `d=6`, `decay=1.6`, **`5.7`** | `PointLight(0xffdfb5, 5.7, 6, 1.6)` | `PointLight`（记录换算系数，石膏墙亮度误差 ≤ ±5%） | 同 `three-ecs` |
| **阴影类型与软度** | 桌面 `1536²` / 移动 `1024²` 软阴影 | **`PCFShadowMap`**（`r186+` 已移除 `PCFSoftShadowMap`！）, `radius=3`, `normalBias=0.009`, `bias=-0.00032`, frustum `[-9,9,-9,9,0.4,26]` | `ShadowGenerator(1536, dirLight)` + PCF 校准软度，`normalBias=0.009` | 同 `three-ecs` |
| **皮肤/眼片元精度** | 强制高精度防色带 | **`precision highp float;`**（默认开） | **`precision highp float;`**（默认开） | 同 `three-ecs` |
| **贴地接触阴影** | `y = 0.004` 双层柔和接触椭圆 | 统一 Mesh/Decal（`parity` 禁 SSAO） | 同左 | 同左 |
| **`?mode=enhanced` 专属增强** | 不计入基准分，仅单独截图 | `r187` **EON `diffuseRoughness`**、`MeshSSSNodeMaterial` / Pre-Integrated SSS、**`AgX`**、`threejs-hair-shader` | `Textured Area Light`、`Clustered Lighting`、`SSSS PrePass`、`OpenPBR` | 同 `three-ecs` |

---

## 四、唯一标准机位枚举（4 店铺机位 + 6 人物批判考卷）

### 4.1 店铺评测机位（4 个 · 精确同步自 [layout-f1-bench.json](../benchmarks/layout-f1-bench.json)）

| 枚举 ID | 视口与 DPR | 相机位置 `[x, y, z]` | 注视目标 `[tx, ty, tz]` | `fovY` | 验收焦点（11 号 + 12 号 + `FB-01..FB-10`） |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`CAM_OVERVIEW`** | `1280×720` (≤2) | **`[0.00, 3.15, 4.65]`** | **`[0.00, 1.15, -1.80]`** | **`58°`**（移 `72°`） | 进门高位全景：避开吊灯底沿 `2.86m`，一镜核验 `8.95m` 纵深、`11.6%` 家具占比、`≥65%` 负空间与 `FB-01/FB-05/FB-09` |
| **`CAM_BOUTIQUE_MERCH`** | `1280×720` (≤2) | **`[-2.35, 1.58, 3.65]`** | **`[1.40, 1.25, -2.20]`** | **`52°`**（移 `66°`） | 平视陈列美学主视角：斜切地毯、中岛 Rule of Three、左右对称 PK 双位（`hero_legacy_smoothed` + `hero_github_pk`）、双拱窗阳光设计台、色系渐变与明暗层级 |
| **`CAM_HERO_MEDIUM`** | `1280×720` (≤2) | `[1.65, 1.48, 2.75]` | `[0.35, 1.05, 0.70]` | `46°` | 中景导购/顾客与陈设比例、缎面/亚麻 PBR、脚底接触与收银区纵深 |
| **`CAM_PORTRAIT_MOBILE`** | `390×844` (DPR 2) | `[0.18, 1.54, 3.85]` | `[0.20, 1.12, 0.45]` | `58°` | 竖屏手机构图、刘海/Home 条避让、CPU 4× 节流帧率与 draw call 压力 |

> **唯一场景布局、光位与机判禁令真相源**：`studio/benchmarks/layout-f1-bench.json`（含 `CAM_SPAWN_FIRST_EYE` `[0,1.62,4.4]→[0,1.35,-0.55]` `fov=65°` 首眼参考、**9 组 `3000K/3300K/2900K/5200K` 光位锚点**，供 `?mode=enhanced` 消费，以及 **`FB-01..FB-10` 自动化美学/防重叠阈值**，严禁在三强代码中硬编码漂移坐标）。  
> **开局首帧抓拍**：首次真实含建筑壳 `draw*` 提交后必须立即派发 **`window.dispatchEvent(new CustomEvent('fleur:first-draw'))`** 并写入 `t2_firstDrawMs`，供 QA 零竞态抓拍 `FIRST_DRAW.png`（不单占机位枚举），严禁全黑/全白。  
> **VRAM 进制统一**：`estimatedVramMB` 一律按 **`bytes / 1048576`（MiB）** 上报，与 `GMAN_webgl_memory` 对齐，避免进制误差误触发 `VRAM_AUDIT_WARN`。

### 4.2 人物建模批判 6 机位考卷（硬指令 #13 强制 · 缺 1 张直接退件）

统一布光：**`3000K` 暖中性主光（`#FFD9A8`）+ 柔化补光（严禁惨白平光）**；固定视口 **`1440×900`、`deviceScaleFactor: 1`**；共生成 **8 张无损 PNG**（输出至 `character-audit/<char-id>/`），并附客观硬件统计供 `< 75 分` 红牌熔断门禁（HG-6）校验：

| 枚举 ID | 角度与距离（锚定 `Head` 世界坐标 / 角色根坐标） | 连拍帧数 | 核心严查维度（`12` 主审 8 维打分） |
| :--- | :--- | :---: | :--- |
| **`FACE_FRONT`** | 正面平视眼高，距面部 `0.75 m`（含头颈肩胸上） | 1 | 五官比例、眼神视线、素瓷肤质、2D 肖像一致性 |
| **`FACE_3Q_LEFT`** | 左侧 `3/4` 斜角（`+35°~40°`），距面部 `0.75 m` | 1 | 左颧骨/鼻翼过渡、发际线与鬓角、左下颌蒙皮 |
| **`FACE_3Q_RIGHT`** | 右侧 `3/4` 斜角（`-35°~40°`），距面部 `0.75 m` | 1 | 右颧骨/鼻翼对称、右侧发片穿帮、右颈部拉伸 |
| **`FACE_PROFILE`** | 纯侧面 `90°`，距面部 `0.85 m` | 1 | 鼻梁/人中/下巴剪影、后脑体积、下颌—颈线连接 |
| **`FACE_MACRO_EYE_JAW`** | 超近距微距 `0.40 m`（斜 `15°`，聚焦眼周—鼻梁—下颌线） | 1 | 硬核抓 `V-11` 低模棱角/硬阴影条纹、角膜湿润高光与 SSS |
| **`WALK_STRIDE_BURST`** | 侧前 `2.8 m` 全身视角，间隔 `250–350 ms`（通过 `setWalkBurstPhase` 驱动） | **3** | 步态重心惯性、脚底锁地防滑步（`V-12`）、Contact AO 与裙摆 |

---

## 五、唯一 `window.__FLEUR_BENCH__` `v1.0.0` 接口契约

三强必须在页面 **最早同步阶段** 挂载 `window.__FLEUR_BENCH__`，严禁依赖场景加载完毕才注册：

```ts
export type EngineId = 'three-ecs' | 'babylon-9' | 'r3f-v9';
export type BenchMode = 'parity' | 'enhanced';

export type ShopCameraPresetId =
  | 'CAM_OVERVIEW'
  | 'CAM_BOUTIQUE_MERCH'
  | 'CAM_HERO_MEDIUM'
  | 'CAM_PORTRAIT_MOBILE';

export type CharacterCameraPresetId =
  | 'FACE_FRONT'
  | 'FACE_3Q_LEFT'
  | 'FACE_3Q_RIGHT'
  | 'FACE_PROFILE'
  | 'FACE_MACRO_EYE_JAW'
  | 'WALK_STRIDE_BURST';

export type CameraPresetId = ShopCameraPresetId | CharacterCameraPresetId;

export interface AssetTimingEntry {
  id: string;
  stage: 1 | 2 | 3;
  transferBytes: number;
  fetchMs: number;
  decodeMs: number;
  gpuUploadMs: number;
  status: 'ok' | 'error';
}

/** 唯一标准加载瀑布字段名（相对 performance.timeOrigin 置 0） */
export interface LoadWaterfall {
  t0_navStartMs: number;
  t1_shellVisibleMs: number | null;     // UI 极简壳首屏可见
  t2_firstDrawMs: number | null;        // 首次真实含建筑壳 draw* 提交
  t3_firstInteractiveMs: number | null; // 可响应指针/键盘首帧
  t4_heroReadyMs: number | null;        // Phase 2 核心店装 + Hero/PK 人物 + 动画就绪
  t5_fullReadyMs: number | null;        // Phase 3 全量流式完成
  jsBundleTransferKB: number | null;
  entries: AssetTimingEntry[];
}

export interface FramePerfSnapshot {
  sampleWindowSec: number;
  frameCount: number;
  avgFps: number;
  p1LowFps: number;
  p01LowFps: number;
  frameTimeP50Ms: number;
  frameTimeP95Ms: number;
  frameTimeP99Ms: number;
  jankCountOver50ms: number;
  gpuFrameTimeMs: number | null;
  jsHeapUsedMB: number | null;
  jsHeapDeltaMB: number | null;
}

export interface RenderCostSnapshot {
  drawCalls: number;
  triangles: number;
  texturesCount: number;
  geometriesCount: number;
  programsOrPipelinesCount: number;
  estimatedVramMB: number;
  activeAnimations: number;
  crowdCount: number;
  vramSource: 'engine-estimate' | 'GMAN_webgl_memory' | 'webgpu-memory';
}

export interface BenchErrorLog {
  consoleErrors: string[];
  shaderCompileErrors: string[];
  contextLostCount: number;
  warnings: string[];
}

export interface FleurBenchAPI {
  readonly schemaVersion: '1.0.0';
  readonly engineId: EngineId;
  readonly engineVersion: string;
  readonly mode: BenchMode;
  getBackend(): 'webgpu' | 'webgl2' | 'unknown';
  getLoadWaterfall(): LoadWaterfall;
  getRenderCost(): RenderCostSnapshot;
  getErrors(): BenchErrorLog;

  waitForStage(stage: 1 | 2 | 3, timeoutMs?: number): Promise<boolean>;
  waitFrames(count: number): Promise<void>;
  resetCounters(): void;

  /** 切换标准店铺或人物批判机位（直达无阻尼，内部稳定至少 6 帧） */
  setCamera(presetId: CameraPresetId): Promise<void>;

  /** 切换当前接受 6 机位贴脸考卷的焦点人物（匹配 /assets-bench/ ID） */
  setCharacter(charId: string): Promise<void>;

  /** WALK_STRIDE_BURST 连续 3 帧步态连拍时序控制 */
  setWalkBurstPhase(phase: 'start' | 'mid-stance' | 'stop-pivot'): Promise<{
    frameIndex: 0 | 1 | 2;
    animTimeSec: number;
    leftFootGrounded: boolean;
    rightFootGrounded: boolean;
  }>;

  setAnimationState(state: 'idle' | 'walk' | 'talk', freezeAtSec?: number | null): void;
  setCrowdCount(count: number): Promise<void>;

  runAction(
    action:
      | 'pause-time'
      | 'resume-time'
      | 'trigger-blink-and-gaze'
      | 'swap-garment-cycle'
      | 'toggle-overlay-hud'
      | 'flush-unused-resources'
  ): Promise<void>;

  runPerfCapture(durationSec?: number, mode?: 'static' | 'orbit_tour'): Promise<FramePerfSnapshot>;
  dumpReport(): {
    schemaVersion: '1.0.0';
    engineId: EngineId;
    engineVersion: string;
    backend: 'webgpu' | 'webgl2' | 'unknown';
    mode: BenchMode;
    userAgent: string;
    dpr: number;
    viewport: [number, number];
    waterfall: LoadWaterfall;
    renderCost: RenderCostSnapshot;
    perf: FramePerfSnapshot | null;
    errors: BenchErrorLog;
  };

  /** 5 轮换装后显式销毁与残余审计 */
  disposeAll(): Promise<void>;
  getResidualResources(): {
    textures: number;
    geometries: number;
    materialsOrPipelines: number;
    note: string;
  };
}

declare global {
  interface Window {
    __FLEUR_BENCH__?: FleurBenchAPI;
  }
}
```

---

## 六、VRAM 双轨互证与 Stage 4 自动化执行契约

1. **硬件门禁**：`11-qa-benchmark` 以 Node Playwright `channel: 'msedge'` + `--headless=new --enable-gpu --use-gl=angle --use-angle=d3d11` 执行；检出 `SwiftShader` / `llvmpipe` 直接作废（HG-1）。
2. **双轨 VRAM 采集**：
   - 在 `getContext('webgl2')` **前**通过 `page.addInitScript()` 注入 `.studio-vendor/webgl-memory`（`GMAN_webgl_memory`），以 `ext.getMemoryInfo().memory.total` 作为 WebGL2 **移动端 ≤ `64 MiB` 红线最终仲裁值**；
   - WebGPU 下同步使用 `webgpu-memory` 拦截器（不可用时退回 `estimatedVramMB` + Chromium GPU Process 私有内存增量互证）；
   - 自报值与拦截值偏差 **`> ±15%`** 标 `VRAM_AUDIT_WARN` 复核。
3. **执行序列**：
   - 桌面 `?mode=parity`（`1280×720`）：抓 `FIRST_DRAW` → 瀑布 `t0–t5` + LoAF → 3 店铺机位 PNG → `runPerfCapture(60, 'orbit_tour')` → 5 轮 `swap-garment-cycle` 泄漏斜率（**≤ +0.5 MiB 满分 / ≤ +2.0 MiB 良好**）→ `disposeAll()`。
   - 竖屏 `?mode=parity`（`390×844` DPR 2 + CPU 4× 节流）：`CAM_PORTRAIT_MOBILE` PNG + `runPerfCapture(30, 'static')`。
   - 人物批判 6 机位（`1440×900` DPR 1，3000K）：逐个 `setCharacter(id)` 抓齐 **8 张无损 PNG**，缺失任一直接拒评；12 号主审评分 `< 75` 或触发熔断即联动引擎总表 **HG-6（D 项封顶 ≤ 10/20，`CHAR_VETO`）**。
   - 选采 `?mode=enhanced`：仅截图展示画质上限，不计入基准性能分。
4. **Gate 2 决策**：汇总 100 分引擎总表 + 100 分人物批判打分表 + 同屏对比截图板，交老板亲选胜出方案，进入 Stage 5 冻结四大契约。
