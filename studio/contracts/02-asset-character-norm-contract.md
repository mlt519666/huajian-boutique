# 契约 02 · 跨源资产归一化、双档画质与「一模多皮」角色规范（`02-asset-character-norm-contract.md`）

> **状态**：**冻结（Gate 2 已批复）**｜**适用引擎**：`three-ecs r188`（主线）+ `ssh 100` 3DGS / 次世代 Mesh 双线 PK  
> **维护与终审**：`17-char-pipeline-clipping`（联合 `05-asset-streaming-ta` / `04-lighting-shader` / `11-qa` / `12-player-critic`）  
> **依据**：`17-cross-source-layer-clipping.md`、`17b-character-cast-and-skinning-bible.md`、硬指令 #10 / #13 / #14

---

## 一、双档自适应画质规范（`QualityProfile`）

运行时按设备 GPU 能力自动协商并支持显式切换 `cinema | mobile_64mb`；两档共享同一份 `AssetManifest` 与 `FLEUR-ASSET-NORM v1.0` 坐标系，零分叉业务逻辑。

| 维度 | `cinema`（PC / 高端演示档） | `mobile_64mb`（手机 / 小游戏兼容档） |
|---|---|---|
| **整场景 VRAM 硬预算** | 不设 `64 MiB` 紧箍，推荐 **`≤ 512 MiB`**（稳跑 60 FPS） | **硬红线 `≤ 64 MiB VRAM`**（超限触发 `05` 淘汰/降档） |
| **目标帧率** | `60 FPS`（稳帧 P95 ≤ `20 ms`） | **`40+ FPS`**（P95 ≤ `25 ms`） |
| **主角几何 / 表征规格** | **双线 PK 准入**：<br>• 3DGS：`50,000–150,000` 高斯点（`gsplat-lhm` / `gvrm`）<br>• 次世代 Mesh：`40,000–80,000` tris（含高精眼角膜球 + 多层发卡） | 纯压缩 Mesh (`EXT_meshopt_compression` + `KHR_mesh_quantization`)：<br>• Hero **`≤ 10,000` tris**、`≤ 8–10 MiB VRAM/人`<br>• Crowd **`≤ 6,000` tris**、`≤ 2.5–3.0 MiB VRAM/人` |
| **贴图与皮肤着色** | `2K / 4K`（脸 `2048–4096` / 衣 `2048`）+ **Pre-Integrated / Screen-Space SSS** + 各向异性发丝 + `clearcoat` 角膜 | WebP/KTX2：脸 `1024px`（Hero）/ `512px`（Crowd），衣 `512px`，Rough `128px` + 轻量化伪 SSS + 角膜 `clearcoat: 1.0` |
| **发卡与透明图层** | 主发帽（L1）+ 多层发卡（L2 `MASK`）+ 可选柔边发梢外层 | 主发帽（L1）+ 单层 `MASK` 发卡（L2，`alphaCutoff=0.36–0.45`） |
| **并发与卸载** | 8 槽位全精常驻（按 `refCount` 复用底层 Mesh/贴图） | 同屏主角 + 轻量化路人池（`user_custom_01` 5 色换皮共享 1 份几何），`refCount === 0` 主动 `dispose()` |

> **降档回退规则**：`cinema` 若检测到 WebGL2 上下文受限、帧率连续 `3 s < 30 FPS` 或移动端 UA，自动回落 `mobile_64mb`；`rendererMode` 为 `'gsplat-lhm' | 'gvrm'` 的角色在 `mobile_64mb` 自动切换至同槽位 `meshFallbackUri`。

---

## 二、`FLEUR-ASSET-NORM v1.0` 冻结修订版（已并入 `17b` 规则）

### 2.1 空间原点、身高区间与骨架约束

| 资产类别 | 原点锁定 | 尺寸硬门禁（CI 阻断） | 居中与朝向 | 额外必过门禁 |
|---|---|---|---|---|
| **人物（女）** | 鞋底最低顶点 **`Y = 0.000 ± 0.001 m`** | **`[1.59, 1.74] m`**（覆盖 `17b` 娇小 `03` 至高挑 `06`） | `centerXZ = (0, 0) ± 0.01 m`，面朝 `+Z` | 体型 Morph 切换后必须按 **`targetHipY / sourceHipY`** 重缩放根骨位移并复归 `Y=0±1mm` |
| **人物（男）** | 鞋底最低顶点 **`Y = 0.000 ± 0.001 m`** | **`[1.75, 1.83] m`**（覆盖 `17b` 稳重 `08` 至清瘦 `07`） | 同上 | 同上 |
| **静态家具 / 地毯** | 着地面 `Y = 0.000 ± 0.001 m`（吊灯顶挂点 `Y=0`） | 柜台面统一 `0.96 m`、坐凳 `0.45 m`、双杆架间距 `≥ 0.62 m` | `centerXZ = (0, 0) ± 0.02 m` | 地毯厚 `0.029 m` 须显式记录踩踏抬高偏移 |
| **挂装服饰（Rack）** | 衣架挂钩内顶弧 **`Y = 0.000`** | 与挂杆直径咬合、下摆不穿底座 | 对称面 `X = 0` | 禁止沿用腰部原点导致 `minY = -0.42 m` 错位 |
| **骨骼与动画** | Canonical 无前缀命名（`Hips/Spine/Neck/Head/LeftArm...`） | `IBM = inv(J_world_bind)`（严禁残留缩放误差） | — | `HipsRest.xz` 偏移 `< 0.05 m`（阻断 `walk_male` `+3.28 m` 类故障）；Rest 臂角差须做 Delta 四元数补偿 |

### 2.2 渲染图层硬表（`renderOrder` / `alphaMode` / `depthWrite`）

| 层级 | `renderOrder` | 涵盖对象 | `alphaMode` | `depthWrite` | `doubleSided` | 关键参数与禁令 |
|:---:|:---:|---|---|:---:|:---:|---|
| **L0** | **`0`** | 主建筑壳体（墙/地/顶/门窗实框/不透明镜面替代） | `OPAQUE` | `true` | `false` | 禁大面积建筑 `doubleSided` |
| **L1** | **`10`** | 不透明家具、皮肤/身体、不透明衣物、发帽（HairCap）、`f020_head` 基础眼底 | `OPAQUE` | `true` | 默认 `false`（仅薄边衣领允许 `true`） | 皮肤校准粗糙度 `0.45–0.65`（禁 `1.0` 死哑光） |
| **L2** | **`20`** | **8 组发型挂点**（`hair_low_bun` / `hair_textured_part` / `hair_twin_braids_bangs` / `hair_french_wave` / `hair_fluffy_bob` / `hair_blunt_bob` / `hair_curtain_wavy` / `hair_slick_back`）、睫毛、眉毛卡片 | **`MASK`** | **`true`** | **`true`** | **`alphaCutoff = 0.36–0.45`**；强制透明像素最近邻 RGB 溢色清理（杜绝 Mipmap 白边）；**禁用无序 `BLEND`** |
| **L2.5** | **`25`** | **独立高光角膜球**（`Eye_Cornea_Gloss` / 湿润泪膜层） | `OPAQUE` 或清漆透明膜 | `true`（`OPAQUE`）/ `false`（透明膜） | `false` | **`roughness ≤ 0.06`、`KHR_materials_clearcoat = 1.0`、`clearcoatRoughness ≤ 0.04`、`IOR = 1.376`** + 柔和窗光 Catchlight |
| **L3** | **`30`** | 珠宝展柜玻璃、橱窗透光玻璃、**眼镜镜片挂件**（`acc_thin_glasses` / `acc_half_rim_glasses`） | `BLEND` 或 `KHR_materials_transmission` | **`false`** | **`false`**（双层薄板拆内外壳） | **禁止复现 `Wolf3D_Glasses` 实心不透明镜片**；强制晚于 L2/L2.5 绘制，杜绝头发/角膜穿透玻璃 |
| **L4** | **`40`** | 地面接触影、脚下交互光圈、3D 实体 UI 标签 | `BLEND` | **`false`** | `false` | 加 `polygonOffset` 或 `y = +0.002 m` 防 Z-Fighting |

### 2.3 「人物建模批判小组（`12+11+17`）」必拍 9 机位冻结清单

- **既有 6 张贴脸考卷**（`12-player-critic-charter.md`）：`FACE_FRONT` / `FACE_3Q_LEFT` / `FACE_3Q_RIGHT` / `FACE_PROFILE` / `FACE_MACRO_EYE_JAW` / `WALK_STRIDE_BURST`
- **新增 3 项强制结构与群像机位**（`17` + `17b`）：
  1. **`LINEUP_HEIGHT_LAYER`**：正面长焦 FOV `28°`、距 `5.0 m` 全身并排，背景含 `0.00 / 1.00 / 1.59 / 1.68 / 1.78 / 1.83 m` 标尺线与前置 `prop_jewelry_case` 玻璃罩；查脚底接地 `±3 mm`、`centerXZ ±2 cm`、L2/L2.5/L3 排序反转。
  2. **`CLIPPING_SEAM_MACRO`**：4 宫格微距 `0.55–0.75 m`（含 Walk/Run 动态极值帧）：① 肩领交界 ② 腋下/胸侧 ③ 裙摆/裤腰弯折 ④ 发丝-耳廓/玻璃透叠。
  3. **`LINEUP_BACK_SILHOUETTE`**：背面并排剪影对照图，**遮住正脸与颜色仍须一眼分辨 `01`–`08` 全部 8 组发型轮廓**与高矮胖瘦阶梯。

### 2.4 隔离校验工具链（严禁全局安装）

- `@gltf-transform/core v4.5.1` + `meshoptimizer v1.3.0`（MIT，已隔离于 `.studio-vendor/tools/asset-pipeline/`）
- `KhronosGroup/glTF-Validator`（Apache-2.0，CI 零 error 硬门禁）
- `gkjohnson/three-mesh-bvh`（MIT，QA 三角形级皮肤×衣物×家具穿模求交计数）

---

## 三、「一模多皮」`AssetManifest` Schema（预留 3DGS / 次世代双线接缝）

```ts
export type QualityTier = 'cinema' | 'mobile_64mb';
export type RendererMode = 'mesh' | 'gsplat-lhm' | 'gvrm';
export type GenderBase = 'female' | 'male';
export type AlphaLayer = 'L0' | 'L1' | 'L2' | 'L2_5' | 'L3' | 'L4';

export interface BaseMeshEntry {
  id: string;                      // e.g. "base_female_v1", "base_male_v1"
  gender: GenderBase;
  uri: string;                     // GLB (mobile_64mb) or cinema high-poly GLB
  cinemaUri?: string;              // Optional cinema-tier higher-density mesh
  heightRangeM: [number, number];  // female: [1.59, 1.74], male: [1.75, 1.83]
  canonicalHipY: number;           // Bind-pose Hips.y (m) for anim retarget scaling
  canonicalBones: string;          // "fleur-canonical-v1"
  hasCorneaLayer: boolean;         // true => L2.5 renderOrder=25 present
  morphPresets: Record<string, Record<string, number>>; // e.g. "petite_161", "curvy_165"
  hideUnderClothingMaskTex?: string; // Optional body occlusion mask atlas
  vramMiB: Record<QualityTier, number>;
  refCount: number;                // Active scene instances; dispose() when 0
}

export interface SkinPackEntry {
  id: string;                      // e.g. "skin_01_oatmeal_clerk", "skin_03_sage_crowd"
  baseMeshId: string;              // FK -> baseMeshes[id]
  slotId?: '01'|'02'|'03'|'04'|'05'|'06'|'07'|'08';
  albedoOverrides: {
    headColor?: string;            // UV skin/makeup/lip/brow variant
    bodyColor?: string;            // Outfit recolor / 600-pt vector print slot
    bodyNormal?: string;
    bodyRoughness?: string;
  };
  tintPalette?: {
    skinHex?: string;
    outfitPrimaryHex?: string;
    outfitAccentHex?: string;
    hairHex?: string;
    lipHex?: string;
  };
  printSlot?: {                    // 600-pt vector motif overlay hook
    uvRegion: [number, number, number, number];
    patternId?: string;
  };
  estimatedExtraVramMiB: number;   // Incremental texture-only VRAM (< 1.0 MiB target)
  refCount: number;
}

export interface HairSocketEntry {
  id: string;                      // Canonical 8 IDs from 17b: hair_low_bun ... hair_slick_back
  attachBone: 'Head';
  uri: string;
  layer: 'L2';                     // Hard-locked renderOrder=20
  alphaMode: 'MASK';
  alphaCutoff: number;             // Must be in [0.36, 0.45]
  doubleSided: true;
  depthWrite: true;
  backSilhouetteTag: string;       // Checked against LINEUP_BACK_SILHOUETTE
  vramMiB: number;
  refCount: number;
}

export interface AccessorySocketEntry {
  id: string;                      // e.g. "acc_thin_glasses", "bag_kelly_navy"
  attachBone: 'Head' | 'LeftHand' | 'RightHand' | 'Spine2';
  uri: string;
  layer: AlphaLayer;               // Eyewear lenses MUST be 'L3' (renderOrder=30, depthWrite=false)
  refCount: number;
}

export interface CharacterInstanceDef {
  characterId: string;             // e.g. "clerk_female", "vip_woman", "crowd_03_02"
  slotId: '01'|'02'|'03'|'04'|'05'|'06'|'07'|'08';
  rendererMode: RendererMode;      // Pluggable seam: 'mesh' | 'gsplat-lhm' | 'gvrm'
  baseMeshId: string;
  morphPreset: string;
  targetHeightM: number;           // Auto-scales Hips translation & locks minY=0
  skinPackId: string;
  hairSocketId: string;
  accessories: string[];           // AccessorySocketEntry IDs
  gsplatSource?: {                 // Active only when rendererMode !== 'mesh'
    uri: string;                   // .ply / .splat / .gvrm container
    gaussianBudget: [number, number]; // cinema default: [50000, 150000]
    meshFallbackUri: string;       // Auto-fallback for mobile_64mb or unsupported GPU
    driverRigId: string;           // Canonical skeleton driving LBS/cage deformation
  };
}

export interface AssetManifest {
  schemaVersion: '1.0.0';
  normVersion: 'FLEUR-ASSET-NORM-v1.0';
  defaultQuality: QualityTier;
  baseMeshes: Record<string, BaseMeshEntry>;
  skinPacks: Record<string, SkinPackEntry>;
  hairSockets: Record<string, HairSocketEntry>;
  accessories: Record<string, AccessorySocketEntry>;
  characters: Record<string, CharacterInstanceDef>;
}
```

### 参考示例片段（`01 女店长` + `03` 自动 5 色路人 + 3DGS PK 接缝）

```json
{
  "schemaVersion": "1.0.0",
  "normVersion": "FLEUR-ASSET-NORM-v1.0",
  "defaultQuality": "mobile_64mb",
  "baseMeshes": {
    "base_female_v1": {
      "id": "base_female_v1",
      "gender": "female",
      "uri": "/assets-bench/characters/sophia_formal.glb",
      "heightRangeM": [1.59, 1.74],
      "canonicalHipY": 0.8954,
      "canonicalBones": "fleur-canonical-v1",
      "hasCorneaLayer": true,
      "morphPresets": {
        "slender_167": {},
        "petite_161": { "scaleBody": 0.958 }
      },
      "vramMiB": { "cinema": 28.0, "mobile_64mb": 9.17 },
      "refCount": 0
    }
  },
  "hairSockets": {
    "hair_low_bun": {
      "id": "hair_low_bun",
      "attachBone": "Head",
      "uri": "/assets-bench/hair/hair_low_bun.glb",
      "layer": "L2",
      "alphaMode": "MASK",
      "alphaCutoff": 0.42,
      "doubleSided": true,
      "depthWrite": true,
      "backSilhouetteTag": "low_bun_exposed_neck",
      "vramMiB": 0.5,
      "refCount": 0
    }
  },
  "characters": {
    "clerk_female": {
      "characterId": "clerk_female",
      "slotId": "01",
      "rendererMode": "mesh",
      "baseMeshId": "base_female_v1",
      "morphPreset": "slender_167",
      "targetHeightM": 1.68,
      "skinPackId": "skin_01_oatmeal_clerk",
      "hairSocketId": "hair_low_bun",
      "accessories": []
    },
    "vip_woman_gsplat_pk": {
      "characterId": "vip_woman_gsplat_pk",
      "slotId": "04",
      "rendererMode": "gsplat-lhm",
      "baseMeshId": "base_female_v1",
      "morphPreset": "hourglass_170",
      "targetHeightM": 1.70,
      "skinPackId": "skin_04_champagne_silk",
      "hairSocketId": "hair_french_wave",
      "accessories": ["bag_kelly_navy"],
      "gsplatSource": {
        "uri": "/assets-bench/gsplat/vip_woman.splat",
        "gaussianBudget": [50000, 150000],
        "meshFallbackUri": "/assets-bench/characters/sophia_formal.glb",
        "driverRigId": "base_female_v1"
      }
    }
  }
}
```

---

## 附录：1F 碰撞体积、可行走 NavGrid 与 `?debug=colliders` 规范（`07-controls-feel` 增量补充）

> **核心定性**：碰撞穿墙、走偏卡死与 NPC 穿桌**不是渲染引擎（Three.js / Babylon / R3F）缺陷**，而是缺乏单一真相源（Single Source of Truth）的碰撞/寻路几何契约。以下规范直接锚定 `layout-f1-bench.json` 与 `fleur_main_shell_v3.glb` 烘焙节点 `Box3`。

### A.1 单源障碍体（AABB/OBB）与绿色可行走区域生成
- **单一数据源**：启动期由 `layout-f1-bench.json` 摆放表（家具占地与 `rotY`）叠加壳体内置节点 `Box3`（四面墙体、`Counter`、`Credenza`、`Island`、`LeftNiche`/`RightNiche`）统一构建 `ColliderWorld`，**严禁**渲染位置与碰撞框分两处手写。
- **实体分类**：
  - **红色障碍体（`solid`）**：墙体、展柜、收银台、中岛、拱架、试衣间外框——输出带 `rotY` 的 `OBB`（或轴对齐 `AABB`），作为胶囊体碰撞与 `WalkableGrid` 挖空源。
  - **绿色可行走区域（`walkable`）**：壳体净地坪 `X ∈ [-6.6, +6.6], Z ∈ [-6.05, +5.35]` 扣除所有 `solid` 外扩胶囊安全距后的连通区域；**硬门禁**：核心主通道净宽 **≥ `1.50 m`**（次通道 / fixture 间距 **≥ `1.20 m`**，严格满足顾客与店主错身及触屏容错）。
  - **穿透/软区（`soft` / `passable`）**：`prop_jute_rug` 地毯（厚 `0.029 m`，不阻塞仅抬高踩踏）、触发区（收银前站位、镜前检视位、试衣间入口）。

### A.2 玩家胶囊体滑动、NPC 寻路与 DIY 摆店重叠拦截
| 子系统 | Stage 6 默认实现（零额外 WASM 负担） | 参数与关键约束 | 远期升级接缝 |
|---|---|---|---|
| **玩家胶囊体碰撞** | 2D 水平面 **`圆 (r = 0.28 m)` vs `AABB/OBB`** 最小穿透向量（MTV）解析滑动；复杂装饰墙面可选叠加 `gkjohnson/three-mesh-bvh`（MIT）`ShapeCast` | **胶囊半径 `r = 0.28 m`**（兼顾肩宽感与 `1.20 m` 通道穿行顺滑度），迭代 2–3 次投影解算，贴墙/墙角顺滑滑动零粘滞、零抖动；每帧限位钳制在壳体净界内 | 多层楼梯/坡道期平滑切入 `three-mesh-bvh` 3D Capsule 扫掠 |
| **NPC `WalkableGrid` 寻路** | 基于同一 `ColliderWorld` 栅格化的 **2D `WalkableGrid`（单元格 `0.25 m`）+ 8 向 A\* + 路径拐点平滑（Line-of-Sight Pull）**；家具外扩 `r_npc = 0.30 m` 膨胀成本 | 单帧规划 `< 0.3 ms`，零后端/零 WASM 启动延迟；与玩家共享 `solid` 源，家具移动后局部脏标记重烤栅格（`< 2 ms`） | 预留 `NavMeshProvider` 接口，多楼层/挑高楼梯开放时无缝接入 **`isaac-mason/recast-navigation-js`（`@recast-navigation/three`, MIT）** |
| **DIY 摆店重叠拦截** | 拖拽预览新家具时实时检测目标 `OBB`：① 是否与现有 `solid` 重叠；② 是否越出壳体边界；③ **连通性校验（BFS）**是否把入口减压区→收银台/试衣间通道压缩至 `< 1.20 m` | 任一失败即红框提示并禁止落位，从机制上杜绝玩家把店堵死或制造「压抑仓库死角」 | 同步输出 `footprintDelta` 至 `02b` 陈列呼吸度美学评分 |

### A.3 `?debug=colliders` 可视化调试层（严禁混入默认玩家视图）
当 URL 查询参数包含 `?debug=colliders`（或开发态快捷键切换）时，挂载独立调试组 `renderOrder = 50`（关闭阴影、不拦截射线拾取）：
- **红色半透明线框/底面（`#ff3b30`, `opacity: 0.28`）**：所有 `solid` 障碍 AABB/OBB 与墙体碰撞边界（附尺寸角标，核对是否与视觉 Mesh 贴合误差 `≤ 3 cm`）。
- **绿色半透明栅格（`#34c759`, `opacity: 0.20`）**：`WalkableGrid` 可行走单元格与通道净宽达标指示（`< 1.20 m` 窄口高亮橙色预警）。
- **蓝色标记（`#007aff`）**：玩家 `r = 0.28 m` 胶囊体圆柱投影、速度向量箭头、NPC 当前 A\* 折线路径及目标锚点球（收银/镜面/拱架站位点）。

### A.4 人体走路算法与开源评估（补充说明）
- **`PabloMesquida/three-procedural-locomotion`（MIT, ~23 stars）**：轻量早期纯程序化步态库，适合低资源原型或辅助腿部摆幅灵感，但成熟度与优雅自然度暂不及高质量动捕。**Stage 6 决策**：主线坚持 **「剥离 `Hips.xz` 的动捕循环 + 伪 Inertialization（`0.18–0.28 s`）+ Orientation/Stride Warping + 平地 2-Bone 锁脚 IK」**（兼顾精品店优雅体态与零滑步），仅可局部借鉴 `three-procedural-locomotion` 的程序化重心微调思路。
- **`isaac-mason/recast-navigation-js`（`@recast-navigation/three`, MIT, ~460+ stars）**：成熟 Recast WASM 移植，建议登记为 `VENDOR-REGISTRY.md` 远期备选（`V-07-4`），在多楼层/楼梯开放时替换 1F 扁平 `WalkableGrid` A\*。
