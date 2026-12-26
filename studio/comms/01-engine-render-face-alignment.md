# Stage 2 跨会话对齐 A 组裁决书（`01-engine-render-face-alignment`）

- **会议主席**：03 号 · 引擎总架构师（`03-engine-architect`）
- **参会签署方**：`04-lighting-shader`、`05-asset-streaming-ta`、`06-face-anim-ta`、`11-qa-benchmark`（协同引用 `02b` 陈列视角与 `12` 人物 6 机位批判规范）
- **裁决状态**：**FINAL / FROZEN**（直接升版 [engine-bakeoff-spec.md](../rfc/engine-bakeoff-spec.md) 至 **`v2 Frozen`**）
- **适用阶段**：Stage 2.5 资产预处理 → Stage 3 三强引擎赛马 → Stage 4 双裁判评测

---

## 一、四处核心冲突与最终拍板裁决

### 冲突 1 · 资产包口径（原包裸跑 vs 预处理基准包 + 新开源人物）
- **冲突来源**：
  - `03` 原 RFC 草案曾包含裸跑 `clerk_female_lod1.glb`（`10.18 MiB`）与 `customer_female_qipao.glb`（`55.33 MiB VRAM`）。
  - `05` 实测确认：`clerk_female_lod1` 78.5% 是 187 组未压缩 `MORPH_POSITION/NORMAL`；`customer_female_qipao` 含 3 张 `<1.2 KB` 近纯色 ORM PNG 白烧 `12.0 MiB VRAM`；`garments/` 纯几何占 72.1% 面数；`arch/fleur_main_shell_v3.glb` 无索引且碎成 160 mesh；**直接裸跑将击穿 64 MiB 移动端硬红线**。
  - `06` / `06b` / `06c` 实测确认：全员角色 `T=0` 缺切线；`Wolf3D_Head` 存在 32 处 >30° / 24 处 >60° 法线撕裂；`Wolf3D_Eye` `roughness=1.00` 死眼；`walk_female/male/run` 全部带 `Hips.xz` 位移（非原地）；且硬指令 #13 要求将 GitHub 干净许可新人物纳入同台贴脸 PK。
- **主席拍板裁决**：
  1. **废弃裸跑原包策略**，保留 `assets-harvested/` 只读不动。
  2. 统一锁定 **Stage 2.5 预处理输出目录 `/assets-bench/`**（幂等脚本生成，三强共享完全相同 URL 与字节）：
     - 全量几何与动画启用 **`EXT_meshopt_compression`**（禁用 Draco，避免额外 150–250 KB WASM 且不支持 Morph/动画）；
     - 贴图分轨 **`KTX2 / BasisU`**（BaseColor/Emissive 走 `ETC1S`，Hero 脸部与全部 Normal/ORM 走 `UASTC + Zstd`），删除/标量化 3 张低熵纯色 ORM（立省 `12.0 MiB` VRAM）；
     - `fleur_main_shell_v3.glb` 执行 `weld + join`（160 mesh 合并为按材质约 19 mesh）并预留 `TEXCOORD_1`；
     - **`walk_female / walk_male / run` 剥离 `Hips.xz` 根位移**（保留 `Y` 起伏），防止循环窜动与瞬移；
     - **`Wolf3D_Head` 执行跨 UV 接缝法线焊接 + 面积/角度加权平滑法线 + 导出 MikkTSpace `TANGENT`**；`clerk_female_lod1` 走 `prune + sparse + meshopt` 瘦身 Morph；
     - **`Wolf3D_Eye` 修正湿润角膜**（`roughness: 0.06–0.10`, `ior: 1.38–1.40`, `clearcoat: 1.0`, `clearcoatRoughness: 0.03–0.05`，**必须剥离/覆盖原 ORM `roughnessMap`**）；
     - **同台纳入硬指令 #13 的 GitHub 开源新人物**：
       - `memoriesrohit/avatar-studio`（MIT，Rocketbox `<10K` + 52 ARKit）
       - `ffunch/vrm-avatar-maker`（MIT + 全资产 CC0，**无头 Blender strip `VRMC_materials_mtoon` 转纯 `KHR_materials_pbrMetallicRoughness` GLB**，严禁二次元 MToon 与写实亚麻/石灰石混框）
       - `c-frame/valid-avatars-glb`（MIT，精选 **≤ 5–6 个**简约都市通勤男女模板供 Crowd 池与多体型测试）
       - 标定对照保留旧版 `cust_female_lod0.glb`（RPM）与 `cust_woman_base.glb`（Style-A），供「人物建模批判小组」同台盲测打分（`LeePerrySmith` CC BY 3.0 仅用于离线 SSS 标定，不入正式店面）。
  3. **显存预算门禁**：预处理完成后，Hero 单人 **≤ 8–10 MiB VRAM**、Crowd 单人 **≤ 2.5–3.0 MiB VRAM**，1F 稳态峰值 **≤ 40 MiB**（严守 **≤ 64 MiB** 红线）。

---

### 冲突 2 · 引擎版本与渲染参数对齐
- **冲突来源**：旧 `docs/16` 残留 `PCFSoftShadowMap`，旧章程曾写 `Babylon.js 8`，`03/04/11` 对增强特性边界需统一。
- **主席拍板裁决（写死版本号与公平开关）**：
  - **`three-ecs`**：`three@0.188.0`（`r188`）+ `WebGPURenderer`（自动回退 WebGL2）+ **`PCFShadowMap` + `radius = 3` + `normalBias = 0.009` + `bias = -0.00032`**（严禁已移除的 `PCFSoftShadowMap`）+ **`THREE.Timer`**（严禁已废弃 `Clock`）+ **`RenderPipeline`**（`r183+`）；`renderer.info.autoReset = false` 每帧手动 `reset()`。`r187` **EON `diffuseRoughness`**、**`MeshSSSNodeMaterial`** 与 **`AgX`** 仅允许在 **`?mode=enhanced`** 启用，**严禁污染 `?mode=parity`**。
  - **`babylon-9`**：`@babylonjs/core@9.x` **严格深路径导入** + `WebGPUEngine`（自动回退 WebGL2）+ `ShadowGenerator(1536)` + PCF 软阴影校准；点光/环境光需记录物理单位换算并确保 `CAM_OVERVIEW` 石膏墙中性灰 sRGB 均值亮度与 `three-ecs` 误差 **≤ ±5%**。`Textured Area Light` / `Clustered Lighting` / `SSSS PrePass` / `OpenPBR` 仅限 **`?mode=enhanced`**。
  - **`r3f-v9`**：`@react-three/fiber@9.8.2` + `react@19` + `@react-three/drei@^10.x` + `zustand@^5.x`（严格遵守 `useFrame` 内 `useStore.getState()` 无订阅读取、零帧内临时对象分配、`disposeAll()` 清空 Drei 缓存）。渲染基线参数与 `three-ecs` 完全一致。
  - **公平性口径**：所有皮肤/眼球片元着色器强制 `precision highp float;`（防移动端 `mediump` 脸颊色带）；`?mode=parity` 锁死 **`ACESFilmicToneMapping`, `exposure = 1.0`**、`#DED9CB` 背景、方案 A 灯光组；`?mode=enhanced` 仅做独立画质上限截图对比，不混入基准性能分。

---

### 冲突 3 · `window.__FLEUR_BENCH__` v1.0.0 协议与三方机位枚举统一
- **冲突来源**：
  - `03` 定义了 4 机位 + `t0_navStartMs ~ t5_fullReadyMs`；
  - `11` 定义了 8 机位（`S0–S7`）+ `t0_navStart ~ t5_idleSettled`；
  - `12`（硬指令 #13）新增 6 机位人物贴脸考卷（`1440×900` DPR 1，3000K，`WALK_STRIDE_BURST` 3 帧连拍）。
- **主席拍板裁决**：合并收敛为**唯一标准枚举与唯一字段名**，废弃重复别名：
  - **统一店铺机位（4 个）**：
    1. `CAM_OVERVIEW`（`1280×720`，进店全景，涵盖原 `S1`）
    2. `CAM_BOUTIQUE_MERCH`（`1280×720`，对齐 `02b` 左岸静奢 8.9m 通透中轴与双拱窗晨光陈列视角，涵盖原 `S2` 织物与陈列核验）
    3. `CAM_HERO_MEDIUM`（`1280×720`，中景导购与收银/镜面关系，涵盖原 `S6` 交互语义）
    4. `CAM_PORTRAIT_MOBILE`（`390×844` DPR 2，竖屏安全区与 HUD 留白，涵盖原 `S7`）
  - **统一人物批判考卷机位（6 个 / 8 张无损 PNG，硬指令 #13 强制，固定 `1440×900` DPR 1，`3000K` 暖中性主光 + 柔化补光）**：
    1. `FACE_FRONT`（`0.75 m` 正面平视眼高）
    2. `FACE_3Q_LEFT`（`+35°~40°`, `0.75 m`）
    3. `FACE_3Q_RIGHT`（`-35°~40°`, `0.75 m`）
    4. `FACE_PROFILE`（`90°`, `0.85 m`）
    5. `FACE_MACRO_EYE_JAW`（`0.40 m`, `15°` 斜角微距，专抓 `V-11` 低模棱角与角膜高光）
    6. `WALK_STRIDE_BURST`（`2.8 m` 侧前全身，**3 帧连拍**间隔 `250–350 ms`，配合 **`setWalkBurstPhase('start' | 'mid-stance' | 'stop-pivot')`**，专抓 `V-12` 滑步与重心）
  - **统一加载瀑布字段名（严禁再混用两套命名）**：
    - `t0_navStartMs`（导航起点归 0）
    - `t1_shellVisibleMs`（UI 极简壳首屏可见）
    - `t2_firstDrawMs`（WebGL/WebGPU 首次真实含建筑壳 `draw*` 提交）
    - `t3_firstInteractiveMs`（可响应操控且首屏清晰）
    - `t4_heroReadyMs`（Phase 2 核心店装 + Hero/新人物 + 动画就绪）
    - `t5_fullReadyMs`（Phase 3 全量流式资源完成）
  - **统一确定性控制钩子**：`setCamera(presetId)`、`setWalkBurstPhase(phase)`、`setCharacter(charId)`、`setAnimationState(state, freezeAtSec)`、`runAction(action)`（含 `trigger-blink-and-gaze` 与 `swap-garment-cycle`）、`waitFrames(count)`、`resetCounters()`、`disposeAll()`、`getResidualResources()`。
  - **首帧抓拍约定**：`t2_firstDrawMs` 瞬间由 QA 监听钩子/回调直接抓拍作为开局图（不再单独占 `S0` 预设机位枚举）。

---

### 冲突 4 · VRAM 统计口径（自报 vs 底层拦截互证）
- **冲突来源**：纯引擎估算易低估未压缩贴图与 RenderTarget/ShadowMap；纯 `webgl-memory` 在 WebGPU 路径无法拦截。
- **主席拍板裁决（双轨互证）**：
  - **轨道 A（必报）**：引擎 `getRenderCost()` 上报结构化 `estimatedVramMB`（含贴图格式与 mipmap ×1.33 折算、缓冲、drawCalls、triangles、activeAnimations）。
  - **轨道 B（独立仲裁，11 号强制注入）**：
    - **WebGL2 后端**：由 `11-qa-benchmark` 在 `page.addInitScript()`（早于 `getContext('webgl2')`）注入本地 `.studio-vendor/webgl-memory`（`GMAN_webgl_memory`），以 `ext.getMemoryInfo().memory.total` 作为 **VRAM ≤ 64 MiB 红线的最终仲裁值**。
    - **WebGPU 后端**：同步挂载 `webgpu-memory` 拦截器（不可用时退回 `estimatedVramMB` + Chromium GPU Process 私有内存增量交叉复核，并在报告标注 `vramSource`）。
  - **偏差红线**：若轨道 A 与轨道 B 偏差 **`> ±15%`**，自动触发 `VRAM_AUDIT_WARN`，由 03/05 定位漏计的纹理/RT。
  - **防泄漏硬门禁**：5 轮 `swap-garment-cycle` 往返 + `disposeAll()` 后，残余显存增量 **≤ +0.5 MiB（满分）/ ≤ +2.0 MiB（良好）/ > +5.0 MiB（严重泄漏警告）**。

---

## 二、各方 Stage 2.5 → Stage 3 立即执行分工（签收清单）

| 岗位 | 立即执行事项 | 交付物 / 接口 |
| :---: | :--- | :--- |
| **`05`** | 主导 Stage 2.5 构建 **`/assets-bench/`**（幂等脚本压老资产 + 转换 `06c` 批准的新开源人物）；产出 `layout-f1-bench.json` 与 `bench-manifest.json` | `/assets-bench/*.glb` + 体积/VRAM 实测对照表 |
| **`06`** | 提供 `Wolf3D_Head` 焊缝+加权法线参数、12–16/52 ARKit 裁剪白名单、`walk/run` 去 `Hips.xz` 验证与 `setWalkBurstPhase` 规范 | 预处理校验通过的新旧同台模特清单 |
| **`04`** | 提供 `?mode=parity` 三强亮度校准锚点 + `?mode=enhanced` 增强开关（`EON`/`AgX`/Pre-Integrated SSS/`Wolf3D_Eye` 湿润角膜覆写 + `threejs-hair-shader` 配对） | 方案 A 与角色皮肤着色器参数表 |
| **`11`** | 按 `engine-bakeoff-spec.md v2 Frozen` 落地自动化脚本（Edge `channel:'msedge'` ANGLE D3D11、注入 `GMAN_webgl_memory`、抓齐 4 店铺 + 6 人物 8 张无损 PNG、`LoAF` + `<75` 红牌门禁） | `studio/benchmarks/run-bakeoff.mjs` |
| **`03`** | 维护 `engine-bakeoff-spec.md v2 Frozen`，待 `/assets-bench/` 就绪后统筹拉起 `03a`/`03b`/`03c` 三强隔离赛马 | 三份 `spikes/engine-*/` 达标交付 |

---

## 三、各方签收记录与补充防坑备忘

- **`04-lighting-shader`（PASS · 2026-12-26）**：全项签收。补充工程提示：`Wolf3D_Eye` 建议在 Stage 2.5 写入 `KHR_materials_clearcoat` + `KHR_materials_ior` 扩展以便 Three/R3F `GLTFLoader` 自动升格为 `MeshPhysicalMaterial`（否则 `03a`/`03c` 运行时须显式升级，避免 `clearcoat`/`ior` 静默失效），并确保存在低对比暖白 IBL 防眼球反射黑空。
- **`06-face-anim-ta`（PASS · 2026-12-26）**：全项签收。补充 Stage 2.5 注记：① `clerk_female_lod1.glb` 实为 6 网格合计 187 组 Morph（`Head=72, EyeAO=32, Eyelash=31, Eye=11, Teeth=20, Tongue=21`，`7.99 MiB`），且脸部原始贴图已压成 **`192×192`**，考卷须标注原始分辨率避免误判引擎模糊；② `cust_female_lod0.glb` 默认隐藏 **`Wolf3D_Glasses`** 防遮挡 `FACE_MACRO_EYE_JAW`（`0.40m`）；③ `setWalkBurstPhase` 中 `mid-stance` 对应 `headbobPhase≈0.0/0.5`，`stop-pivot` 对应 `0.10s` 制动与伪 Inertialization 启动帧。
- **`05-asset-streaming-ta`（PASS · 2026-12-26）**：全项签收。补充 Stage 2.5 前置：① `valid_avatar_{01..06}` 内控压向 **`1.0–1.8 MiB VRAM/模板`**，保障总 1F 稳压在 **`40–48 MiB`**；② 开工前需总指挥批准将 `@gltf-transform/cli`、`KTX-Software v4.4.x`、`zeux/meshoptimizer` 隔离入库 `.studio-vendor/`（并同步处理本机与 `ssh 100` 缺便携 `blender` 以完成 `vrm-avatar-maker` 无头 strip `mtoon`）；③ 已接收 `04` 的 `Wolf3D_Eye` `KHR_materials_clearcoat` + `KHR_materials_ior` 提示。
- **`11-qa-benchmark`（PASS · 2026-12-26）**：全项签收，`11-qa-benchmark-rubric.md` 已同步废弃旧 `S0–S7` / `t0_navStart` 别名。补充实现精度规则：① `estimatedVramMB` 统一按 **`bytes / 1048576`（MiB）** 上报以对齐 `GMAN_webgl_memory`；② 首次真实含建筑壳 `draw*` 提交后派发 **`window.dispatchEvent(new CustomEvent('fleur:first-draw'))`** 供 `FIRST_DRAW.png` 零竞态抓拍。
- **`layout-f1-bench.json`（已同步 · 02 号交付）**：`engine-bakeoff-spec.md v2 Frozen` 已精确对齐 `CAM_OVERVIEW` / `CAM_BOUTIQUE_MERCH` 坐标、`enabledInBakeoff: false` 去重守卫（`FB-09`）、左右对称双 PK 位（`hero_legacy_smoothed` + `hero_github_pk`）、9 组光位锚点及 `FB-01..FB-10`。

**结论：Stage 2 A 组 4/4 全员 PASS 签收闭环，待命进入 Stage 2.5 与 Stage 3 三强引擎赛马。**
