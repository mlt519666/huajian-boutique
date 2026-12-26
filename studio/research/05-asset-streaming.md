# 05 号岗位调研报告：资产深度体检、2025–2026 压缩与流式加载方案

> **岗位**：05 · 资产流式加载与压缩 TA（P0 负责「开局流畅加载」）
> **阶段**：Stage 1（资产深度体检 + 2025–2026 前沿压缩与流式调研）
> **范围声明**：本报告仅基于只读命令检查 `E:\huajian-boutique\assets-harvested\` 与 `ssh 100`（`ailab`），**未修改任何 GLB、脚本或业务代码**。
> **单位约定**：文内 `B` = 字节；`MiB` = $1024^2$ 字节（二进制）；`MB` = $10^6$ 字节（与 `CHARTER.md` 对标时显式标注两者换算，避免混淆）。

---

## 一、核心结论（Executive Summary）

1. **当前全量收编资产**：`assets-harvested/` 共 **48 个文件 / 53,887,709 B（51.39 MiB）**，其中 **34 个 `.glb` 文件 / 53,480,756 B（51.00 MiB）**，总计 **717,582 顶点 / 839,270 三角面**，按未压缩 RGBA8 + Mipmap（$\times \frac{4}{3}$）估算总贴图显存 **120.58 MiB**。**34 个 GLB 均未启用任何现代压缩扩展**（无 `EXT_meshopt_compression`、无 `KHR_draco_mesh_compression`、无 `KHR_texture_basisu`）。
2. **四大真实体积与显存病灶（已用二进制 Chunk 解析证实）**：
   - **病灶 A · 变形目标（Morph Targets）失控**：`clerk_female_lod1.glb` 高达 **10,676,408 B（10.18 MiB）**，但 27 张贴图仅占 516,134 B（4.8%）；真正元凶是 **187 个未压缩 Float32 morph targets**（`MORPH_POSITION` 4,189,992 B + `MORPH_NORMAL` 4,189,992 B = **8,379,984 B，占整包 78.5%**）。
   - **病灶 B · 单角色贴图显存炸弹**：`customer_female_qipao.glb` 仅 **4,721,528 B（4.50 MiB）**，但内嵌 17 张 PNG（1,954,644 B）在 GPU 解码为 RGBA8+Mipmap 后膨胀至 **55.33 MiB**，**单个角色吞噬移动端 64 MiB 单层显存预算的 86.5%**！其中甚至包含 2 张仅 1.1 KB 的近纯色 `1024×1024` Metallic-Roughness 贴图，白白浪费 **10.67 MiB VRAM**。
   - **病灶 C · 服饰精模未减面**：8 个 `garments/*.glb` **零贴图（0 MiB VRAM）**，却占 **605,370 面（全库 72.1%）**。仅 `cat_shirt.glb`（4.78 MiB / 181,356 面 / 45 mesh / 73 primitive）与 `cat_coat.glb`（3.88 MiB / 147,296 面 / 33 mesh / 53 primitive）两件就达 **328,652 面**。
   - **病灶 D · 建筑与店装为非索引三角汤（Unindexed Soup）**：`fleur_main_shell_v3.glb`（2.11 MiB / 62,040 顶点 / 20,680 面 = **精确 3.00 顶/面，无 `indices`**，且碎成 **160 mesh / 160 node / 19 材质**）、`fp_hands_v3.glb`（1.95 MiB / 47,040 顶点 / 15,680 面，无索引且含 564,480 B 冗余 `COLOR_0`），以及 4 个主力货架/柜体均未建索引。
3. **Manifest 断链隐患**：`characters/character_manifest.json` 中共有 **27 处引用路径在 `assets-harvested/` 中不存在**（如 `clerk_female_lod0.glb`、`clerk_male_lod0/1.glb`、`placeholders/*.glb`、`scan_checkout.glb` 等），进入 Stage 3/5 前必须按实盘资产重写清单。
4. **推荐 P0 方案**：采用 **方案 B（`EXT_meshopt_compression` + 混合 `KTX2/BasisU` + 3 阶段渐进瀑布 + Web Worker / `compileAsync` 预热）**，目标：
   - 首屏 Stage 1 关键包（1F 空间壳 + 首屏双手/灯具 + 基础动画）从 **~4.2–5.0 MiB** 压至 **~0.55–0.85 MiB（Brotli 后约 0.35–0.55 MiB）**，本地首屏可交互 **< 1.2s**、公网 4G/Wi-Fi **< 3–4s**。
   - 全量 34 个 GLB 压缩后总盘体积预计从 **51.00 MiB** 降至 **~5.0–7.8 MiB（-85% ~ -90%）**。
   - 移动端单层 1F 峰值 VRAM（含 3 Hero + 14 Crowd 复用骨架 + 1F 店装 + IBL/Shadow/RT）稳控在 **28–40 MiB**，留足安全余量低于 **64 MiB** 红线。

---

## 二、`assets-harvested/` 全量 34 个 GLB 精确体检

### 2.1 分类汇总

| 目录 | 文件数 | 精确字节 | MiB | 占比 | 总三角面 | 估算未压缩 VRAM (RGBA8+Mip) | 核心问题 |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| `characters/` | 7 | 26,528,212 | 25.30 | 49.6% | 151,574 | **115.90 MiB** | Morph 未压缩未裁剪；PNG 贴图膨胀；LOD 仅降贴图未减面 |
| `garments/` | 8 | 17,481,320 | 16.67 | 32.7% | **605,370** | 0.00 MiB | 纯几何超高面数（占全库面数 72.1%），多 Primitive 碎片化 |
| `arch/` | 2 | 4,249,440 | 4.05 | 7.9% | 36,360 | 0.00 MiB | 100% 无索引三角汤；`shell_v3` 含 160 零散 mesh |
| `fixtures/` | 11 | 4,204,648 | 4.01 | 7.9% | 45,966 | 4.66 MiB | 4 个大件无索引；多为 `256×256` PNG |
| `animations/` | 6 | 1,017,136 | 0.97 | 1.9% | 0 | 0.00 MiB | 含 `KHR_materials_unlit` 残留；关键帧未量化 |
| **GLB 合计** | **34** | **53,480,756** | **51.00** | **100.0%** | **839,270** | **120.58 MiB** | 无任何 Meshopt / Draco / KTX2 |

> 注：另含非 GLB 文件 14 个（`blender_scripts/` 9 个 `.py` 共 184,421 B、`character_manifest.json` 5,806 B、`portraits/` 4 个 `.webp` 共 222,726 B），全目录 48 文件合计 `53,887,709 B`。分项 VRAM 之和 `115.90 + 4.66 = 120.56` 与总计 `120.58` 的 `0.02 MiB` 差值为各文件四舍五入累计误差。

### 2.2 全量 34 个 GLB 逐文件明细（按字节降序）

| # | 文件路径 | 精确字节 | MiB | 顶点 | 三角面 | Mesh / Mat | Skin / Anim | 贴图 (字节) | 最大分辨率 | VRAM (MiB) | 标记 |
| ---: | :--- | ---: | ---: | ---: | ---: | :---: | :---: | ---: | :---: | ---: | :--- |
| 1 | `characters/clerk_female_lod1.glb` | 10,676,408 | 10.18 | 24,584 | 31,181 | 11 / 11 | 1 / 0 | 27 (516,134) | 384×384 | 6.75 | **P0 病灶**：187 Morph 占 8.0 MiB |
| 2 | `garments/cat_shirt.glb` | 5,017,308 | 4.78 | 120,855 | 181,356 | 45 / 4 | 0 / 0 | 0 (0) | - | 0.00 | **P0 病灶**：纯几何 18.1 万面 |
| 3 | `characters/customer_female_qipao.glb` | 4,721,528 | 4.50 | 8,026 | 13,317 | 10 / 9 | 1 / 0 | 17 (1,954,644) | 1024×1024 | **55.33** | **P0 炸弹**：单人 55.3 MiB + 288 Morph |
| 4 | `garments/cat_coat.glb` | 4,072,140 | 3.88 | 98,226 | 147,296 | 33 / 4 | 0 / 0 | 0 (0) | - | 0.00 | **P0 病灶**：纯几何 14.7 万面 |
| 5 | `characters/cust_female_lod0.glb` | 3,099,204 | 2.96 | 8,026 | 13,317 | 10 / 9 | 1 / 0 | 17 (332,207) | 768×768 | 13.33 | 同几何未减面 + 288 Morph |
| 6 | `characters/cust_female_lod1.glb` | 2,877,248 | 2.74 | 8,026 | 13,317 | 10 / 9 | 1 / 0 | 17 (110,272) | 384×384 | 4.83 | 同几何未减面 + 288 Morph |
| 7 | `characters/cust_woman_base.glb` | 2,339,620 | 2.23 | 24,999 | 41,412 | 12 / 9 | 1 / 2 | 8 (598,902) | 768×768 | 12.33 | 含 Idle/Walk，0 Morph |
| 8 | `arch/fleur_main_shell_v3.glb` | 2,208,028 | 2.11 | 62,040 | 20,680 | 160 / 19 | 0 / 0 | 0 (0) | - | 0.00 | **首屏关键**：无索引、160 Draw Call 源 |
| 9 | `garments/cat_shoe.glb` | 2,155,896 | 2.06 | 51,212 | 80,136 | 20 / 4 | 0 / 0 | 0 (0) | - | 0.00 | 高面数，待 `simplify` |
| 10 | `garments/cat_dress.glb` | 2,091,352 | 1.99 | 50,454 | 74,648 | 22 / 6 | 0 / 0 | 0 (0) | - | 0.00 | 高面数，待 `simplify` |
| 11 | `arch/fp_hands_v3.glb` | 2,041,412 | 1.95 | 47,040 | 15,680 | 9 / 5 | 0 / 0 | 0 (0) | - | 0.00 | **首屏关键**：无索引、含 564 KB `COLOR_0` |
| 12 | `characters/cust_man_base.glb` | 1,849,344 | 1.76 | 17,616 | 30,240 | 13 / 7 | 1 / 2 | 8 (588,105) | 768×768 | 12.33 | 含 Idle/Walk，0 Morph |
| 13 | `garments/cat_jewelry.glb` | 1,502,164 | 1.43 | 37,458 | 42,068 | 56 / 11 | 0 / 0 | 0 (0) | - | 0.00 | 56 mesh 碎片化 |
| 14 | `garments/cat_accessories.glb` | 1,164,508 | 1.11 | 28,417 | 35,556 | 46 / 7 | 0 / 0 | 0 (0) | - | 0.00 | 46 mesh 碎片化 |
| 15 | `fixtures/prop_arch_cabinet.glb` | 1,133,092 | 1.08 | 25,512 | 8,504 | 10 / 10 | 0 / 0 | 0 (0) | - | 0.00 | 无索引三角汤 |
| 16 | `characters/cust_man_base_lod1.glb` | 964,860 | 0.92 | 5,777 | 8,790 | 13 / 7 | 1 / 2 | 7 (495,818) | 768×768 | 11.00 | 几何已减面，贴图未压 |
| 17 | `garments/cat_skirt.glb` | 855,036 | 0.82 | 20,941 | 27,868 | 11 / 5 | 0 / 0 | 0 (0) | - | 0.00 | 待 `simplify` + Meshopt |
| 18 | `fixtures/prop_island.glb` | 699,124 | 0.67 | 15,696 | 5,232 | 8 / 8 | 0 / 0 | 0 (0) | - | 0.00 | 无索引三角汤 |
| 19 | `garments/cat_bag.glb` | 622,916 | 0.59 | 15,554 | 16,442 | 30 / 3 | 0 / 0 | 0 (0) | - | 0.00 | 30 mesh 碎片化 |
| 20 | `fixtures/prop_arch_rack.glb` | 547,148 | 0.52 | 12,336 | 4,112 | 4 / 4 | 0 / 0 | 0 (0) | - | 0.00 | 无索引三角汤 |
| 21 | `fixtures/prop_facade.glb` | 543,076 | 0.52 | 11,181 | 9,620 | 81 / 7 | 0 / 0 | 4 (56,575) | 256×256 | 1.08 | 81 mesh 碎片化 |
| 22 | `fixtures/prop_double_rack.glb` | 463,208 | 0.44 | 10,428 | 3,476 | 4 / 4 | 0 / 0 | 0 (0) | - | 0.00 | 无索引三角汤 |
| 23 | `animations/idle.glb` | 401,884 | 0.38 | 0 | 0 | 0 / 0 | 0 / 1 | 0 (0) | - | 0.00 | `F_Standing_Idle_001` 16.21s / 59ch |
| 24 | `animations/talk.glb` | 267,640 | 0.26 | 0 | 0 | 0 / 0 | 0 / 1 | 0 (0) | - | 0.00 | `F_Talking_Variations_001` 9.75s / 62ch |
| 25 | `fixtures/prop_chandelier.glb` | 184,168 | 0.18 | 3,905 | 5,112 | 33 / 3 | 0 / 0 | 0 (0) | - | 0.00 | 33 mesh |
| 26 | `fixtures/prop_bench.glb` | 184,148 | 0.18 | 3,212 | 4,112 | 38 / 3 | 0 / 0 | 2 (23,280) | 256×256 | 0.67 | 38 mesh |
| 27 | `fixtures/prop_fitting_room.glb` | 164,484 | 0.16 | 2,989 | 2,758 | 23 / 9 | 0 / 0 | 3 (30,213) | 256×256 | 0.75 | 23 mesh |
| 28 | `fixtures/prop_jewelry_case.glb` | 122,180 | 0.12 | 1,070 | 1,008 | 18 / 8 | 0 / 0 | 4 (64,253) | 256×256 | 1.08 | 18 mesh |
| 29 | `animations/browse.glb` | 114,808 | 0.11 | 0 | 0 | 0 / 0 | 0 / 1 | 0 (0) | - | 0.00 | `F_Standing_Idle_Variations_001` 3.54s / 59ch |
| 30 | `animations/walk_female.glb` | 111,280 | 0.11 | 0 | 0 | 0 / 0 | 0 / 1 | 0 (0) | - | 0.00 | `F_Walk_002` 3.12s / 63ch |
| 31 | `fixtures/prop_counter.glb` | 101,568 | 0.10 | 1,223 | 1,012 | 11 / 5 | 0 / 0 | 3 (45,450) | 256×256 | 0.75 | 首屏收银台候选 |
| 32 | `animations/walk_male.glb` | 71,820 | 0.07 | 0 | 0 | 0 / 0 | 0 / 1 | 0 (0) | - | 0.00 | `M_Walk_001` 1.92s / 53ch |
| 33 | `fixtures/prop_jute_rug.glb` | 62,452 | 0.06 | 779 | 1,020 | 4 / 3 | 0 / 0 | 1 (27,079) | 256×256 | 0.33 | 小件道具 |
| 34 | `animations/run.glb` | 49,704 | 0.05 | 0 | 0 | 0 / 0 | 0 / 1 | 0 (0) | - | 0.00 | `F_Run_001` 0.58s / 63ch |

### 2.3 重点大件根因解剖

1. **`characters/clerk_female_lod1.glb`（10,676,408 B）**：
   - 旧脚本 `compress_external_glb_textures.py` 仅重编码了内嵌图片（保留 100% morph 与几何），导致：
     - `POSITION`: 295,008 B、`NORMAL`: 295,008 B、`TEXCOORD_0`: 196,672 B、`JOINTS_0`: 98,336 B、`WEIGHTS_0`: 393,344 B、`INDICES`: 187,092 B、`TEXCOORD_1`: 40,048 B、`JOINTS_1`: 22,284 B、`WEIGHTS_1`: 89,136 B
     - **`MORPH_POSITION`: 4,189,992 B + `MORPH_NORMAL`: 4,189,992 B = 8,379,984 B（78.5%）**
   - 对策：LOD1 无需 187 个全精度 `MORPH_NORMAL`（移至法线重算或仅留极简眨眼/微笑 `POSITION` delta，并经 `EXT_meshopt_compression` 量化）。预计体积可从 **10.18 MiB → 0.35–0.75 MiB（-92% ~ -96%）**。
2. **`characters/customer_female_qipao.glb`（4,721,528 B / 55.33 MiB VRAM）**：
   - 17 张内嵌 PNG 全部解压为 RGBA8+Mipmap 后：
     - 8 张 `1024×1024`（每张 5.33 MiB，合计 **42.64 MiB**！）：其中 **`outfit-f-indiangym-01-v2-bottom-M-R`（仅 1,133 B）** 与 **`top-M-R`（仅 1,164 B）** 是近乎单色的 1.1 KB PNG，却各占 **5.33 MiB VRAM**；另含 `hair-53-N`（446 KB）、`top-N`（293 KB）、`fullbody-N3_Overpainted`（292 KB）、`bottom-N`（229 KB）、`baseColor`（174 KB）、`bottom-D`（161 KB）、`top-D`（141 KB）。
     - 6 张 `512×512`（每张 1.33 MiB，合计 **7.98 MiB**），含 `footwear-M-R`（仅 398 B，却占 1.33 MiB VRAM）。
     - 2 张 `256×256`（合计 0.66 MiB）+ 1 张 `8×8`。
     - *附加事实提醒（供 06 号角色 TA 核查）*：内嵌贴图命名为 `Wolf3D_*` / `outfit-f-indiangym-01-v2-*`（来自 Wolf3D / ReadyPlayerMe 资产源，非旗袍专属命名）。
   - 同时携带 **288 个 morph targets**（`MORPH_POSITION`: **2,147,904 B**，占几何 80.6%），且 `cust_female_lod0.glb`、`cust_female_lod1.glb` 与其**顶点/面数完全相同**（8,026 顶点 / 13,317 面）。
   - 对策：
     1. 清除/标量化 3 张超低熵 ORM 贴图（`1,133 B` / `1,164 B` / `398 B` → 直接改为材质 `metallicFactor` / `roughnessFactor` 或 16×16 常数图，**立省 12.0 MiB VRAM**）；
     2. 其余 Albedo 转 **KTX2 ETC1S**、Normal 转 **KTX2 UASTC + Zstd**，并按角色层级限制最大分辨率（Hero 脸/发 768–1024px，服/鞋 512px，Crowd 256–384px）；
     3. 288 morph targets 按 06 号角色 TA 确认后的可用子集（如 52 ARKit 或精简表情集）裁剪 + Meshopt 量化。
3. **`garments/cat_shirt.glb`（4.78 MiB / 181,356 面）& `garments/cat_coat.glb`（3.88 MiB / 147,296 面）**：
   - 无贴图，纯几何。建议按展示距离分级：挂架静态展示版 `simplify --ratio 0.12~0.20`（控制在 **1.5–3 万面**以内）+ `join` 合并材质减少 Draw Call + `EXT_meshopt_compression`；试穿/特写版单独按需流式懒加载（不入首屏）。
4. **`arch/fleur_main_shell_v3.glb`（2.11 MiB）& `arch/fp_hands_v3.glb`（1.95 MiB）**：
   - 全部无索引（`62,040 / 20,680 = 3.00`、`47,040 / 15,680 = 3.00`）。通过 `weld` + `join` + `EXT_meshopt_compression`，可将 `shell_v3` 的 **160 个零散 mesh 合并至 ~19 个（按材质）**，顶点缓冲缩减 ~55–75%，叠加 Meshopt 后文件压至 **~0.28–0.45 MiB**；`fp_hands_v3` 移除冗余 `COLOR_0` 后预计压至 **~0.18–0.30 MiB**。

---

## 三、2025–2026 WebGL / 小游戏前沿优化调研（附 `search_web` 核验）

### 3.1 `@gltf-transform/cli` v4 生态（2025–2026）
- 截至 2026 年底，`@gltf-transform/*` 稳定迭代在 **v4.5.x**（要求 **Node.js ≥ 20**，本机 Windows 已具备 `v24.14.0` + `npm 11.18.0`）。
- 关键新能力：
  - 新增 `KHR_node_visibility`、`KHR_accessor_float16` / `KHR_accessor_float64`、`KHR_mesh_primitive_restart` 支持；
  - `KTX-Software` 依赖对齐 **v4.4+**（支持 `--mipmaps`、`ktx create` / `toktx`、`ktx compare`）；
  - `optimize` 命令新增 `--sparse` 参数，原生串联 `dedup → weld → simplify → join → meshopt → etc1s/uastc`。
- **管线铁律**：先结构清理与减面（`dedup`、`prune`、`weld`、`simplify`、`join`），**最后**执行有损压缩（`meshopt`、`etc1s`/`uastc`）；并在 HTTP 响应层开启 **Brotli（推荐）或 Gzip**，因为 `EXT_meshopt_compression` 本身按流式字节滤波设计，需叠加传输压缩才能达到最小包体。
- *出处*：[gltf-transform CHANGELOG / GitHub](https://github.com/donmccurdy/glTF-Transform)、[npm @gltf-transform/cli](https://www.npmjs.com/package/@gltf-transform/cli)、[glTF Transform Docs](https://gltf-transform.dev/)

### 3.2 `EXT_meshopt_compression` vs `KHR_draco_mesh_compression` 对比

| 维度 | `EXT_meshopt_compression` (Meshopt) | `KHR_draco_mesh_compression` (Draco) | 本项目裁决 |
| :--- | :--- | :--- | :--- |
| **解码吞吐量** | **3–6 GB/s**（SIMD WASM，极低 CPU 开销） | 慢数倍（Edgebreaker 拓扑重建 + 重度熵解码） | **Meshopt 完胜**（P0 拒绝首屏卡顿） |
| **WASM 解码器体积** | **~20–30 KB** | ~150–250 KB（未压缩） | **Meshopt 胜**（首屏零额外拖累） |
| **Morph Targets / 骨骼动画** | **原生支持压缩**（关键帧 + 表情 delta） | **不支持**（完全留空未压缩） | **Meshopt 唯一解**（`clerk_female` 8 MB Morph + 6 动画） |
| **静态高模裸包体积** | 略大于 Draco（叠加 Brotli 后持平甚至反超） | 孤立静态网格裸包小 ~5–15% | 仅纯静态大件有微弱优势，不值得多挂解码器 |
| **主线程阻塞风险** | 低（可快速完成或平滑切分） | 高（必须部署 Web Worker 池） | **Meshopt 胜** |

- **结论**：《人靠衣装 · FLEUR》含大量骨骼角色、187–288 个 Morph Targets 与 6 组动捕动画，**全线统一采用 `EXT_meshopt_compression`，不引入 Draco 解码器**（避免额外 150–250 KB 解码器负担与动画/表情无法压缩的硬伤）。
- *出处*：[compress-glb.com](https://compress-glb.com/)、[motion3d.dev](https://motion3d.dev/)、[dracotools.top](https://dracotools.top/)

### 3.3 `KTX2 / BasisU`（UASTC vs ETC1S）移动端 VRAM 优势
- PNG / JPEG / WebP 仅压缩磁盘与网络体积，进入 WebGL/WebGPU 后浏览器会全部解压为 **32-bit RGBA8 位图**。以单张 `2048×2048` 含 Mipmap 为例：RGBA8 占 **21.33 MiB（22.37 MB）VRAM**；而 KTX2 **ETC1S**（0.5 B/px）仅 **2.67 MiB（~2.8 MB，-87.5%）**，**UASTC**（1.0 B/px）仅 **5.33 MiB（~5.6 MB，-75%）**。
- 硬件映射：iOS/现代 Android 优先转码为 **ASTC 4×4 / ETC2**，桌面端转码为 **BC7 / BC1–BC3**；通过 Web Worker + WASM 转码直传 GPU 压缩块，**消除主线程 `ImageBitmap` 解码尖峰**。
- **黄金分轨规则（禁止一刀切）**：
  - **Base Color / Albedo / Emissive** → `ETC1S`（体积最小、VRAM 省 87.5%、转码最快）；**例外**：Hero 脸部皮肤渐变易出现 ETC1S 块状伪影，建议脸部单独用 **UASTC + Zstd**（`768px` 或 `1024px`）。
  - **Normal / ORM（Roughness/Metallic/AO）** → **必须用 `UASTC + Zstd`**（推荐 `--zstd 18`），防止切线法线出现光照噪点与条带。
- *出处*：[Khronos KHR_texture_basisu](https://www.khronos.org/)、[KTX-Software v4.4](https://sourceforge.net/)、[threejsresources.com KTX2](https://threejsresources.com/)、[mint.gg KTX2 Guide](https://mint.gg/)

### 3.4 Three.js r175–r180+ `compileAsync()` 与首帧卡顿陷阱
- **`compileAsync()` 不等于消除全部卡顿**：它仅异步编译着色器/管线，**不能消除首次渲染时的 CPU→GPU 缓冲上传尖峰（Buffer/Texture Upload Hitch）**；尤其在 WebGPU（或 TSL 节点材质）下，若加载后动态改变材质参数，可能触发临时 PSO 同步重建卡顿。
- **工程对策**：
  1. 在加载遮罩下执行 `await renderer.compileAsync(scene, camera)`，并紧跟 **1 帧受控预热（Dummy Warmup / 离屏或 `frustumCulled=false`）** 提前冲刷贴图与顶点上传；
  2. **错峰注入场景图**：解析完 GLB 后按每帧 1 个对象（`requestAnimationFrame` 时间片预算 ≤ 4 ms）挂载至场景，严禁同帧把 10 个对象一次性塞入渲染队列。
- *出处*：[Three.js Discourse compileAsync](https://threejs.org/)、[utsubo.com WebGPU/r175+](https://www.utsubo.com/)

### 3.5 对标《和平精英》/《无限暖暖》的分阶段流式加载瀑布
两者共同摒弃串行瀑布阻塞，采用**空间/非空间双轨异步流式加载**：
- **《无限暖暖》（UE5）**：首包仅拉取核心骨架与“Starlit Realm”起步框架，服饰/区域资产按模块化包体按需流式加载；高精贴图依赖低 Mip 秒出 + 高 Mip 渐进流送；远距复杂布料与材质自动降级为烘焙代理。
- **《和平精英》**：极短冷启动进入可操作框架，核心渲染管线做 PSO 预缓存与剔除（遮挡剔除降低 Draw Call），模型按距离严格多级 LOD（如 0–50m 高模 / 150m+ 代理），移动端利用 Tile-Based 架构控制带宽与显存。
- 映射至 **FLEUR 三阶段开局瀑布**：
  - **T0 · Instant Shell（首屏可交互门限，本地 < 1.2s）**：UI 极简骨架（零图片重包）+ `fleur_main_shell_v3`（已 weld/join/meshopt）+ `fp_hands_v3`（若首视角）+ `prop_counter` + `prop_chandelier` + 轻量 IBL + 1 帧预热。此时玩家**已可环顾并走动**，无白屏死锁。
  - **T1 · Priority Props & Hero（1.2s → 3.0s 后台错峰）**：主力店内陈列（`prop_arch_cabinet`、`prop_island`、`prop_arch_rack`、`prop_double_rack`、`prop_facade`）+ 1 名核心店员 `clerk_female_lod1`（已去冗余 Morph）+ `animations/idle.glb` & `walk_female.glb` + 已减面高频挂件服饰（优先近景 2–3 类）。
  - **T2 · Background Characters & Lazy Wardrobe（3.0s+ 空闲/按需）**：VIP `customer_female_qipao`（按距离 LOD0/LOD1）、群体顾客共用骨架（`cust_woman_base` / `cust_man_base_lod1`）+ 剩余动捕（`talk`/`browse`/`walk_male`/`run`）+ 剩余低频店装（`prop_bench`/`prop_fitting_room`/`prop_jewelry_case`/`prop_jute_rug`）+ 全精模试穿服饰（`cat_shirt`/`cat_coat` 等高模仅在点击“拿取/试穿”时按需下载）。

---

## 四、`ssh 100`（`ailab`）只读环境探测与远程烘焙策略

### 4.1 探测结果（2026-12-26 只读执行，未做任何修改）

| 项目 | 探测值 | 对资产管线的影响 |
| :--- | :--- | :--- |
| 主机 / 算力 | `ailab` · **8 × NVIDIA A100 80GB PCIe** · **112 核 CPU** | 极适合 Blender Cycles GPU 烘焙 AO/Lightmap 与大规模减面出图 |
| 内存 | 总计 `503 GiB` / 可用 `254 GiB`（`free 90 GiB`） | 充足 |
| 磁盘 | `/`（`/dev/sde2`）438G 已用 371G（**90%，仅剩 45G**）；`/tmp` 300G（**剩 179G**） | **注意**：若放便携包/临时烘焙产物，**优先用 `/tmp` 或确认挂载大盘，切勿塞满 `/`** |
| Node / npm | `v18.19.1` / `npm 9.2.0` | **低于 glTF Transform v4 要求的 Node ≥ 20**（本机 Windows 为 `v24.14.0` 更适合直接跑 `gltf-transform`） |
| Python | 系统 `/usr/bin/python3` `3.12.3`；另有 `/opt/conda` 与 `~/.local/bin/micromamba`、`uv`、`ffmpeg` | 可方便跑 Python 检查与 ffmpeg 转码 |
| Docker | `Docker 29.6.1`（运行中，含多个业务镜像） | 支持容器化隔离运行 Blender / KTX 工具，不污染宿主机 |
| 缺失工具 | `NO_blender` / `NO_toktx` / `NO_ktx` / `NO_gltf-transform` / `NO_gltfpack` / `NO_meshopt` | 默认 PATH 均未安装 |

### 4.2 推荐分工：本机 vs `ssh 100`
- **日常 GLB 压缩与打包（本机 Windows 执行）**：本机已装 **Node `v24.14.0` + npm `11.18.0`**，只需安装/引入 `@gltf-transform/cli` + Khronos `KTX-Software`（`toktx`/`ktx` v4.4+），即可在本地数秒内完成全部 34 个 GLB 的 `dedup/weld/simplify/join/meshopt/ktx2` 流水线。
- **重型离线烘焙（按需走 `ssh 100`）**：仅当需要 **Blender GPU Cycles 烘焙 1F 建筑 Lightmap / AO、重拓扑服饰精模、或生成多角度肖像/审片渲染** 时调用 `ssh 100`：
  1. 经总指挥批准后，可在 `/tmp/blender-4.x/` 解压官方便携版 `blender-linux-x64.tar.xz`（或拉取无头 Docker 镜像），**零侵入宿主机、不占满 `/`**；
  2. 通过 `scp`/`rsync` 上传目标 `.blend`/`.glb` 与 `assets-harvested/blender_scripts/*.py`，调用 `blender --background --python ... -- --cycles-device OPTIX/CUDA`；
  3. 回传精简烘焙后的 `.glb` 与 Lightmap PNG，再由本机 `gltf-transform` 统一压为 `Meshopt + KTX2`；
  4. **安全红线**：不打印私钥、不修改 `/opt/conda` 或已有业务容器。

---

## 五、三套压缩与流式加载方案量化对比

> **基准现状（Baseline，未压缩）**：34 GLB = **51.00 MiB**；首屏必要包（`shell` + `fp_hands` + `counter` + `chandelier`）= **4.32 MiB**；最坏单帧同屏 3 Hero（含 `qipao` 55.33 MiB + `clerk_lod1` 6.75 MiB + `woman_base` 12.33 MiB）+ 14 Crowd 复用（共享 `woman_base`/`man_base`）+ 店装（4.66 MiB）+ 运行时 RT/IBL（~16 MiB）= **~95–107 MiB VRAM（严重超标！）**。

| 评估维度 | 方案 A：轻量快压（Meshopt + WebP/JPG） | **方案 B：黄金平衡（Meshopt + 混合 KTX2 + 三阶段瀑布）[推荐]** | 方案 C：极限瘦身（Draco + 全量 ETC1S + 强减面） |
| :--- | :--- | :--- | :--- |
| **核心工具链** | `@gltf-transform`（`weld`+`join`+`simplify`+`meshopt`）+ Python WebP/JPG 降尺寸 + 去冗余 ORM | `@gltf-transform`（`weld`+`join`+`simplify`+`meshopt`+`ktx2` 分轨 **ETC1S/UASTC+Zstd**）+ 三阶段瀑布 + Worker/`compileAsync` 预热 | Draco 几何 + 全量 ETC1S + 激进减面（衣物 0.05x）+ 极简 LOD |
| **外部依赖** | 零 `toktx` 依赖（最快 1 天落地） | `toktx` / `ktx` v4.4+ + `basis_transcoder.wasm`（~160 KB 按需懒载） | Draco WASM（~200 KB）+ `basis_transcoder.wasm` |
| **全库 34 GLB 预计盘体积** | ~9.5–13.0 MiB（**-75% ~ -81%**） | **~5.0–7.8 MiB（-85% ~ -90%）** | ~3.8–5.5 MiB（-89% ~ -93%） |
| **首屏 T0 包体（裸 / Brotli）** | ~0.8–1.1 MiB / ~0.55 MiB | **~0.55–0.85 MiB / ~0.35–0.55 MiB** | ~0.40–0.65 MiB / ~0.28–0.45 MiB |
| **单人 `clerk_female_lod1`** | ~0.55–0.85 MiB | **~0.35–0.75 MiB**（剥离 `MORPH_NORMAL` + 量化） | ~0.30–0.55 MiB（Morph 全砍，损微表情） |
| **单人 `qipao` VRAM** | ~10.5–13.5 MiB（RGBA8 未硬压，仍偏高） | **~5.5–7.8 MiB**（ORM 标量化 + ETC1S/UASTC） | ~2.8–4.0 MiB（法线块状噪点明显） |
| **1F 峰值总 VRAM（含 RT/IBL/3H+14C）** | ~44–56 MiB（**偏紧，高分屏易撞 64 MB 线**） | **~28–40 MiB（稳过 ≤ 64 MiB，余量 37–56%）** | ~20–28 MiB（安全但画质受损） |
| **主线程解码卡顿风险** | **低**（Meshopt 3–6 GB/s，但 JPG/WebP 仍有 `ImageBitmap` 解码尖峰） | **极低**（Meshopt 极速 + KTX2 Worker 直传 GPU 压缩块 + 帧切片挂载） | **中高**（Draco 解码慢数倍且无法压 Morph/动画，须重度 Worker 池） |
| **视觉与表情保真度** | 高（但缺少硬压迫使贴图缩到 384–512px） | **最高**（Hero 脸/法线走 UASTC 保质感，服饰/店装无糊感） | 低（ETC1S 毁法线光照，强减面导致近景衣服生硬） |
| **对标《和平精英》/《无限暖暖》** | 中（加载快但显存余量不足） | **高（加载、画质、显存、表情四项全达标）** | 中下（牺牲了精品店最核心的织物与脸部质感） |

### 5.1 移动端 VRAM ≤ 64 MiB 达成路径拆解（方案 B 逐项预算）

| 显存类别 | 优化前 (MiB) | 方案 B 后 (MiB) | 手段说明 |
| :--- | ---: | ---: | :--- |
| Hero 角色贴图（≤ 3 人：`qipao` + `clerk_female_lod1` + 备用 1 人） | ~74.4 | **~8.0–12.0** | 删除 3 张超低熵 ORM（立省 12.0 MiB）；脸/发/法线 UASTC，其余 ETC1S；Hero 上限 768–1024px |
| Crowd 共用角色贴图（≤ 14 人，复用 `woman_base`/`man_base`） | ~24.7 | **~3.5–5.0** | 共享同一套纹理实例（禁重复上传），上限 512px ETC1S + 256px UASTC 法线 |
| 1F 店装 Fixtures（11 件全载） | 4.7 | **~0.8–1.2** | `256px` KTX2 混合压缩，重复家具实例化（`InstancedMesh`） |
| 几何缓冲（含 1F 壳 + 双手 + 已减面服饰 + 角色 + Morph） | ~26.5 | **~3.5–6.0** | `weld` + `simplify`（服饰 0.12–0.20x）+ 16-bit 量化属性 + 裁剪冗余 `MORPH_NORMAL` |
| 渲染管线固定开销（1F IBL/PMREM + ShadowMap + HDR RT + 后处理） | ~16–22 | **~12–16** | PMREM 256px 半浮点、Mobile 单级 ShadowMap 1024px、按 DPR ≤ 2.0 封顶 |
| **1F 移动端峰值总 VRAM** | **~146 MiB（估算）** | **~28–40 MiB** | **距 64 MiB 硬上限留有 24–36 MiB 安全缓冲** |

> *备注*：对于无法支持 ASTC/ETC2/BC7 的极少数老旧 GPU，Three.js `KTX2Loader` 会自动回退为软件转码 RGBA，届时运行时需动态降级 Crowd 上限（14 → 6）并关闭非 Hero 法线贴图以兜底防 OOM。

---

## 六、Stage 2/3 落地接口建议与跨岗协同清单

1. **给 06 号（角色/脸部与动捕 TA）**：
   - 请确认 Stage 3/6 所需保留的 **最小 Morph Targets 白名单**（例如 52 ARKit 或 12–16 个核心眨眼/视线/微表情），并明确 **LOD1 / Crowd 是否允许剥离 `MORPH_NORMAL` 甚至全部 Morph**（此项直接决定 `clerk_female_lod1.glb` 能否压到 < 0.5 MiB）。
   - 请核实 `customer_female_qipao.glb` 内嵌 `outfit-f-indiangym-01-v2` 贴图来源是否后续会被替换，以免重复烘焙。
2. **给渲染/引擎岗（Stage 3 三强赛马）**：
   - 若选 **Three.js**，需配套 `MeshoptDecoder` + `KTX2Loader` + `compileAsync` + 1 帧预热；若选 **Babylon.js 8** 或 **R3F v9**，三者均原生支持 `EXT_meshopt_compression` 与 `KTX2`（Babylon 8 支持 `SceneLoader` 流式，R3F v9 可用 `useGLTF` + `Suspend` 分阶段瀑布）。
   - 请统一采用 **`AssetManifest` v3.0 协议**：包含 `tier`（`T0_SHELL`/`T1_PRIORITY`/`T2_LAZY`）、`byteSize`、`estVramMB`、`meshopt`、`ktx2` 字段，便于 11 号 QA 自动校验预算红线。
3. **给 11 号 QA & 12 号玩家体验批判官**：
   - Stage 3/4 评测建议增加 4 项量化卡点：`T0 首屏可交互耗时 < 1.2s（本地）`、`单帧最长卡顿 < 50ms`、`移动端模拟 VRAM ≤ 64 MiB`、`Draw Call 1F 壳 ≤ 25（合并前为 160）`。
4. **Stage 3 原型执行顺序（待 Stage 2 对齐后启动）**：
   - Step 1：在本机安装 `@gltf-transform/cli` + `KTX-Software` v4.4+，编写幂等转换脚本（**输出至新目录 `public/assets-opt/`，绝不覆盖 `assets-harvested/`**）。
   - Step 2：优先处理 4 大病灶（`clerk_female_lod1`、`customer_female_qipao`、`cat_shirt`/`cat_coat`、`fleur_main_shell_v3`）。
   - Step 3：实现 `StreamingAssetPipeline`（T0 → T1 → T2 瀑布 + 帧切片挂载 + 显存账本实时监控）并在 Playwright 节流（Fast 4G / Slow 4G）下实测验收。
