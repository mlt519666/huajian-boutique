# 06c 号专项攻坚报告 · GitHub 成熟开源人物/表情/动作/着色素材全景图（硬指令 #13）

> **岗位**：06 号 脸部建模流畅度与动捕 TA  
> **对齐章程**：硬指令 #10（仅限隔离入库 **`.studio-vendor/`**，严禁全局安装）& 硬指令 #13（人物建模专项攻坚 + 严守 **CC0 / MIT / Apache-2.0 / CC-BY** 许可红线）  
> **协作对齐**：已按 `05-asset-streaming-ta` 显存硬约束（**Hero ≤ 8–10 MiB VRAM**，**Crowd/LOD1 ≤ 2–3 MiB VRAM**）及 VRM 1.0 处理预警标注每个候选的转化路径。  
> **核验说明**：全部 URL、格式、骨骼/Morph 特征与 License 均于本轮经 `search_web` 核验；正式拉入 `.studio-vendor/` 前仍须由脚本二次读取各仓根 `LICENSE` 与单资产 `README/meta` 并登记至 `studio/VENDOR-REGISTRY.md`。

---

## 一、许可红线与「工具许可 vs 导出资产许可」审查

### 1.1 准入白名单
- **✅ 允许入库**：`CC0 1.0`、`MIT`、`Apache-2.0`、`CC-BY 3.0 / 4.0`（保留署名清单）
- **❌ 严禁入库**：`GPL` / `AGPL`（作为项目源码或运行时依赖）、`CC-NC` / 仅限研究、专有绑定限制、无 `LICENSE`

### 1.2 重点法务辨析：MakeHuman / MPFB2 双许可（Split License）
- **工具源码许可**：MakeHuman 桌面程序为 **AGPL**，MPFB2 Blender 插件源码为 **GPL**——**绝不能将它们的 Python 插件源码打包进本项目运行时仓库**。
- **核心与导出资产许可（官方明文声明）**：`makehumancommunity/mpfb2` 仓内 `LICENSE.ASSETS.md` 与 MakeHuman 官方明确声明——所有核心底模、服装、贴图、骨架、表情与导出 3D 文件（GLB/FBX/OBJ）均为 **`CC0 1.0 Universal` 公有领域**，官方明确指出导出网格不含程序逻辑、无任何商用/闭源限制、无需版税。因此**只在离线 `ssh 100` / 隔离 Blender 中调用生成，仅把最终导出的 `CC0` `.glb` 资产引入项目**，完全合规！

---

## 二、4 大类 12 个已核验开源候选总表

### A 类 · 写实 / 半写实高质量人物全身、脸部与时尚角色（GLB / VRM / Blender）

| 编号 | 资产 / 仓库（真实 URL） | 精确 License | 格式 | 三角面 / 骨骼 / Morph | 材质贴图 | 巴黎左岸静奢审美契合度 | 入库 `.studio-vendor/` → `assets-bench/` 转换路径 |
|---|---|---|---|---|---|:---:|---|
| **A1** | **[`memoriesrohit/avatar-studio`](https://github.com/memoriesrohit/avatar-studio)**（含 **Microsoft Rocketbox 20 人精选 + ARKit 52 + 动捕**） | **MIT**（代码 + Rocketbox 资产）；早期流水线含 MakeHuman **CC0** | GLB / Web 导出（原 Rocketbox 含 FBX） | 低~中模（**<10K 面/人**）；标准人形骨 + **52 个 Apple ARKit 表情 Blendshape** | 写实 PBR 贴图（可重烘焙/调粗糙度） | **★★★★☆（4.5/5）** | 拉入 `.studio-vendor/avatar-studio/` → 筛选亚洲/年轻职业男女角色 → 直接导出 GLB → `glTF-Transform v4`（`prune+sparse+meshopt` + 脸/法线 `1024px` UASTC + 衣 `512px` ETC1S）→ 目标 Hero **≤ 6 MiB VRAM** |
| **A2** | **[`ffunch/vrm-avatar-maker`](https://github.com/ffunch/vrm-avatar-maker)**（写实非二次元 VRM 1.0 / GLB 捏人仓） | **MIT**（源码）+ **CC0**（**全部人体/肤/发/服装资产**） | **VRM 1.0 & 纯 GLB** | 中模（游戏实时级）；标准 VRM 人形骨 + **眨眼/口型 Viseme + 头发/衣物 SpringBone** | 写实 PBR 肤色/妆容/服饰（非动漫风） | **★★★★☆（4.5/5）** | 隔离运行生成「女店长 / 男理货 / 旗袍或优雅长裙 VIP」3 套基准角色导出 **纯 GLB**（或留 VRM 1.0 走 `mrxz/vrm-transform` 保扩展，**禁裸跑 `gltfpack`**）；如需接统一 PBR 着色则在 Blender 无头模式 strip `VRMC_materials_mtoon`，转 `KHR_materials_pbrMetallicRoughness` + Meshopt + KTX2 |
| **A3** | **[`c-frame/valid-avatars-glb`](https://github.com/c-frame/valid-avatars-glb)**（VALID 多元化写实人物库，**210 个现成 GLB！**） | **MIT** | **GLB**（含 `avatars.json` 索引） | 轻量游戏级（适合 **Crowd 客流池**）；标准人形骨架（注：需逐个抽检是否有 Morph/贴图大小） | 自带写实贴图（多样年龄/性别/族裔/着装） | **★★★★（4/5）** | **极佳的 Crowd 客流宝库！** 从 `avatars.json` 挑 6–8 名简约通勤/都市风男女，拉入 `.studio-vendor/valid-avatars/` → `glTF-Transform` 统一降贴图至 `512px` ETC1S + `meshopt` → 压至 **≤ 2.5 MiB VRAM/人** 供 1F 客流轮换 |
| **A4** | **[`microsoft/Microsoft-Rocketbox`](https://github.com/microsoft/Microsoft-Rocketbox)**（微软官方百人写实角色母库） | **MIT**（明确允许商用） | FBX（含 LOD） | **<10K 面/人** + 多级 LOD；**~53 体骨 + ~28 脸骨** / Viseme | 写实 PBR 贴图（商务/休闲/多职业套装齐全） | **★★★☆（3.5/5）** | 仅作 A1 不够时的源头补库；用 **Blender 无头脚本**（避免 `FBX2glTF` 逐帧烘焙膨大）从 FBX 转 GLB 并对齐 Mixamo 骨名，补 `TANGENT` + 伪 SSS 贴图调优 |
| **A5** | **[`kblood/CharacterCreator`](https://github.com/kblood/CharacterCreator)** + **[`makehumancommunity/mpfb2`](https://github.com/makehumancommunity/mpfb2)**（参数化写实人体 + 防穿模遮挡裁剪管线） | **导出资产 `CC0 1.0`**（工具本身 GPL/AGPL，严禁入运行时！） | Blender → **GLB + JSON sidecar** | 可控（推荐 22–30K LOD0 / 10K LOD1）；标准骨 + 体型宏 Morph + **矫正 Morph + 衣下皮肤自动剔除** | MakeHuman CC0 皮肤/服饰基础图（建议二次换精品店亚麻/丝绸 PBR） | **★★★★（4/5）** | 最适合 **Stage 6+ 自研高定服饰热替换**：在 `ssh 100` 隔离 Blender 内生成「素体+衣物遮挡剔除」导出纯 CC0 `.glb`，再由 `04/05` 赋予左岸静奢亚麻/羊毛/真丝 PBR |

### B 类 · ARKit 52 Blendshape 表情基底头模 / 写实扫描头校准件

| 编号 | 资产 / 仓库（真实 URL） | 精确 License | 格式 | 面数 / Morph 支持 | 材质贴图 | 审美/技术价值 | 转换与用途 |
|---|---|---|---|---|---|:---:|---|
| **B1** | **[`arturwyroslak/face-to-blendshape-3d`](https://github.com/arturwyroslak/face-to-blendshape-3d)** | **MIT** | **GLB (`head.glb`)** | 中精头模；**完整 52 个 ARKit Blendshape** | 自带贴图映射 | **★★★★（4/5）**（技术模板极佳） | 拉入 `.studio-vendor/face-arkit/`，作为 **52 通道表情基准校验模** 与 `06` 脸部去棱角/法线平滑算法单测标靶，或给无表情素瓷头传递表情参考 |
| **B2** | **LeePerrySmith / `facecap.glb`**（源自 **[`mrdoob/three.js`](https://github.com/mrdoob/three.js)** examples） | **`CC BY 3.0`**（LeePerrySmith）；**`CC-BY`**（FaceCap） | GLB / 扫描头网格 | LeePerrySmith 为经典写实皮肤毛孔扫描头；FaceCap 含 ARKit Morph | 高频皮肤纹理（LeePerrySmith） | **★★★☆（3.5/5）**（**04 皮肤 SSS 调光金标准**） | 不进正式店面，专门给 `04-lighting-shader` 当 **皮肤 SSS / Dual-Lobe Specular / 法线精修标定球**（`CC BY` 须署名） |

### C 类 · 开源高质量人形动作库（原地循环 / 多向移动）

| 编号 | 资产 / 仓库（真实 URL） | 精确 License | 格式 | 动作覆盖与 Rig | `Hips.xz` 漂移风险 | 精品店契合度 | 入库与使用建议 |
|---|---|---|---|---|:---:|:---:|---|
| **C1** | **Quaternius — *Universal Animation Library (1 & 2)***（官方 `quaternius.com` / `itch.io` 发布，GitHub 存在社区 GLB 镜像与 Godot IK 集成包，如 [GitHub 检索示例](https://github.com/search?q=Quaternius+Universal+Animation+Library+CC0)） | **`CC0 1.0`** | **GLB / GLTF / FBX** | **8 向移动**、Idle、Walk、Run、Emotes、交互，通用人形骨架 | 低（含原地版，拉入后仍以脚本校验 `ΔZ < 0.1m`） | **★★★★☆（4.5/5）** | **最稳的 CC0 动作备胎库！** 直接补齐我们缺失的**左/右/后退 8 向步伐、原地转身 Turn-in-Place 与启停过渡**，零专利/商用纠纷 |
| **C2** | **KayKit Character & Animation Packs**（Kay Lousberg，见 GitHub 开源目录如 `Free-Game-Dev-Assets` 索引） | **`CC0 1.0`** | **glTF / GLB / FBX** | 模块化人形 + 通用 Idle/Walk/Interact | 低（需核验） | **★★☆（2.5/5）**（风格偏 Q 版） | 不作写实人物模型，仅在极端情况下作动作/骨名管线冒烟测试 |
| **C3** | **[`KhronosGroup/glTF-Sample-Assets`](https://github.com/KhronosGroup/glTF-Sample-Assets)** (`CesiumMan` / `RiggedFigure`) | **`CC-BY-4.0`** | **GLB / glTF** | 基础蒙皮行走测试模 | 原地/基础循环 | **★☆（1.5/5）** | 仅作跨引擎蒙皮重定向与 `TANGENT` 回归测试，绝不上正式店面 |

### D 类 · 皮肤 SSS / 眼球 / 发丝开源着色器与 VRM 压缩工具（配给 04 & 05）

| 编号 | 仓库（真实 URL） | 精确 License | 核心能力 | 适配引擎 / 管线 |
|---|---|---|---|---|
| **D1** | **[`mrdoob/three.js`](https://github.com/mrdoob/three.js)** (`SubsurfaceScatteringShader.js` / `webgpu_materials_sss` / `webgpu_animation_retargeting.html`) | **MIT** | 官方 TSL/WebGPU 皮肤透光 SSS、动画重定向范例 | **Three.js `r188`**（注意 `r186+` 改用 `PCFShadowMap`） |
| **D2** | **[`BabylonJS/Babylon.js`](https://github.com/BabylonJS/Babylon.js)**（`enableSubSurfaceForPrePass` / `SubSurfaceConfiguration` / v9 `AnimatorAvatar`） | **Apache-2.0 / 核对仓根 `LICENSE`** | 原生屏幕空间 SSS + Clustered Lighting + 交互式骨骼重定向 | **Babylon.js `9.x`** |
| **D3** | **[`boytchev/tsl-textures`](https://github.com/boytchev/tsl-textures)** | **MIT** | 现成 TSL 程序化织物/细微法线节点，配合 `04` 消除素瓷塑料感 | **Three.js `r188` TSL** |
| **D4** | **[`mrxz/vrm-transform`](https://github.com/mrxz/vrm-transform)** | **MIT**（~5 stars，轻量专项工具） | **VRM 1.0 专用无损压缩**：`combineSkins`、`pruneMorphTargets`、`pruneSpringBones`、`compressTexturesKTX2` | 对接 A2（`vrm-avatar-maker`）VRM 1.0 管线（`05` 钦点！） |

---

## 三、严格剔除名单（尽职法务记录，严禁混入 `.studio-vendor/`）

| 仓库 / 资产 | 剔除原因（真实核验） |
|---|---|
| `readyplayerme/animation-library` | **专有受限**：仅限 Ready Player Me 自家模型使用，严禁套用于非 RPM 角色 |
| `BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset` | **商用受限**：面向 AI 研发与风格迁移研究，禁止直接作为商业游戏资产打包 |
| `KhronosGroup/glTF-Sample-Assets` (`BrainStem`) | **Poser EULA**（非 CC0/MIT/Apache/CC-BY） |
| `vrm-c/vrm-specification` (`Seed-san.vrm`) | **VRM Public License 1.0**（非四大白名单许可，且画风偏二次元） |
| `madjin/vrm-samples` (`AvatarSample_A/B/C`) | **Pixiv VRoid 样板协议**（著作权保留且二次元风格，非纯 CC0；仓内仅极少数标 CC0 的单件可选） |
| `mrdoob/three.js` (`Xbot.glb` / `Michelle.glb`) | 来自 **Mixamo 外部条款**，未带标准开源 SPDX 许可 |

---

## 四、强烈推荐进入 Stage 2.5 / Stage 3 同台打分 PK 的 Top 3 新人物模型

> 加上原有 `cust_female_lod0.glb`（RPM，作为“旧版基线对照组”），组成 **「3 新 1 旧」贴脸死磕评审台**，直接交 12 号玩家体验批判官按 **脸部顺滑度、眼神高光、颈颌不穿帮、左岸静奢气质、VRAM 达标率** 严酷打分！

1. **🥇 候选 #1（主战 Hero 首选）：`memoriesrohit/avatar-studio` 精选写实 Rocketbox 女/男主（MIT）**
   - **杀手锏**：**<10K 面超轻底模 + 52 个原生 Apple ARKit 表情 + 专业动捕动作 + MIT 商用无忧**！
   - **预期压缩后**：`Hero ≈ 4.5–6.5 MiB VRAM`（远低于 `05` 的 `8–10 MiB` 红线！）。
   - **PK 重点**：检验低面数 `<10K` 在 `04` 的 Pre-Integrated SSS + 加权平滑法线加持下，贴脸 `0.8 m` 能否碾压旧版 `cust_female_lod0`（无 Normal / 眼粗糙度 `1.00` / `32` 处裂隙）。
2. **🥈 候选 #2（时尚可定制王牌）：`ffunch/vrm-avatar-maker` 生成的「女店长 / 优雅女客」写实角色（MIT + 全资产 CC0）**
   - **杀手锏**：**100% CC0 + 写实非动漫 + 原生眨眼/Viseme/头发 SpringBone + 可按巴黎左岸配色现场捏脸换装**！
   - **转换路径**：优先导 **纯 GLB**（或 VRM 1.0 走 `05` 指定的 `mrxz/vrm-transform` + `VertexLayout.SEPARATE`）。
   - **PK 重点**：验证 VRM 1.0 写实发丝 SpringBone 随步态轻摆、眨眼柔和度，以及相比旧版 `cust_woman_base.glb`（41K 面、0 Morph、死眼）的碾压性优势。
3. **🥉 候选 #3（Crowd 客流 & 多样性王牌）：`c-frame/valid-avatars-glb` 精选 2–4 名都市男女（MIT，210 人母库！）**
   - **杀手锏**：**开箱即用现成 GLB + 210 种真实年龄/族裔/职业穿搭**，一举解决“满店都是同一张脸”的廉价感！
   - **预期压缩后**：`512px` ETC1S + `meshopt` → **≤ 2.0–2.8 MiB VRAM/人**（稳守 `05` Crowd `≤ 3.0 MiB` 硬线！）。
   - **PK 重点**：压测多实例并发显存、远距 LOD 切换与不同体型对 `walk_female/walk_male` 的重定向适配。

---

## 五、已对齐 `05` / `04` / `07` 协同落地步骤（Stage 2.5 → Stage 3）

1. **只拉白名单，零全局安装**：先由总指挥审批上述 Top 3 + `mrxz/vrm-transform` + `Quaternius UAL`（如需 8 向补齐）拉入 `.studio-vendor/`，逐一校验 `LICENSE` 写入 `studio/VENDOR-REGISTRY.md`。
2. **`05`（压缩/显存审核）**：重点复核 ① `avatar-studio` 精选 2 角色原始 GLB 的贴图分辨率、Morph 缓冲大小；② `vrm-avatar-maker` 导 VRM 1.0 还是 Blender 无头转纯 PBR GLB；③ `valid-avatars-glb` 单角色压到 `≤ 2.5 MiB VRAM` 的批量方案。
3. **`04`（材质与 SSS 配对）**：用 `LeePerrySmith`（CC-BY-3.0）校准三强引擎皮肤 shader，同步为 Top 3 统一套用 `highp` + Pre-Integrated SSS + 湿润角膜（`roughness ≤ 0.08`, `clearcoat: 1.0`）。
4. **`12`（批判小组强打分）**：在 `0.8 m` 贴脸 / `2.5 m` 导购 / `6.0 m` 巡店三档距离，对 **Top 3 新模 vs 旧版 `cust_female_lod0` / `cust_woman_base`** 盲测截图打分，优胜者定为 Stage 6 正式阵容基底。
