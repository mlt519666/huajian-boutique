# 17 号专项审计与规范 · 跨源模型图层规范与防穿模工程（`17-char-pipeline-clipping`）

> **岗位**：17 号员工 · 跨源模型图层规范与防穿模 TA（加入「人物建模批判小组 `12+11+17`」）  
> **审计范围**：`E:\huajian-boutique\assets-bench\` 全量人物（5）、服饰（3）、店装（11）、主壳体与手部（2）、动作（6）共 **27 个真实 GLB 文件**  
> **测量方法**：只读 Node.js 解析（复用 `.studio-vendor/tools/asset-pipeline` 内 `@gltf-transform/core v4.5.1` + `meshoptimizer v1.3.0` 真解码 `EXT_meshopt_compression` 与 `KHR_mesh_quantization`，按 **Bind-Pose 蒙皮世界矩阵** 逐顶点计算精确 AABB 与关节世界坐标；零修改业务代码或 GLB）  
> **对齐铁律**：硬指令 #10（隔离工具、严禁全局安装）、硬指令 #13（人物批判小组 `12+11+17`）、硬指令 #14（**一模多皮**架构）

---

## 一、磁盘真实 GLB 跨源差异实测总表（零脑补）

### 1.1 包围盒尺寸、接地原点与 `centerXZ` 偏移实测

#### A. 人物资产（`assets-bench/characters/*.glb`，蒙皮 Bind-Pose 实测）

| 文件 | 体积 | 顶点数 / 三角面 | `minY` (m) | `maxY` (m) | 总身高 (m) | `centerXZ` (m) | 接地 / 身高 / 居中判定 |
|---|---:|---:|---:|---:|---:|---|---|
| `hero_legacy_smoothed.glb`（RPM 旧版） | 667.8 KB | 7,412 / 12,697 | **`-0.0062`** | `1.7657` | **`1.7719`** | `(0.0000, +0.0253)` | 陷地 **6.2 mm**；女装角色比 `1.68 m` 基准高 **+9.2 cm** |
| `sophia_formal.glb`（Rocketbox `f020`） | 3,233.1 KB | 5,304 / 8,270 | **`-0.0035`** | `1.7298` | **`1.7333`** | `(0.0000, -0.0429)` | 陷地 **3.5 mm**；比 `1.68 m` 高 **+5.3 cm**；向后偏 **-4.3 cm** |
| `mei_casual.glb`（Rocketbox `f003`） | 3,339.8 KB | 6,254 / 9,208 | **`-0.0001`** | `1.7388` | **`1.7389`** | `(0.0000, -0.0388)` | 近零接地；比 `1.68 m` 高 **+5.9 cm**；向后偏 **-3.9 cm** |
| `kenji_formal.glb`（Rocketbox `m008`） | 3,822.6 KB | 4,723 / 7,448 | **`-0.0009`** | `1.8224` | **`1.8233`** | `(0.0000, +0.0303)` | 陷地 **0.9 mm**；比 `1.78 m` 高 **+4.3 cm**；向前偏 **+3.0 cm** |
| `cust_man_base_smoothed.glb`（自定义男模） | 709.1 KB | 5,777 / 8,790 | **`+0.0020`** | `1.8343` | **`1.8323`** | **`(+0.0001, +0.1183)`** | 浮空 **+2.0 mm**；比 `1.78 m` 高 **+5.2 cm**；**严重前偏 +11.83 cm**（手部 `maxZ=+0.3622`） |

> **关键发现**：若将 5 人同放在世界原点 `(0,0,0)`，`sophia`（`z=-0.0429`）与 `cust_man_base`（`z=+0.1183`）之间存在 **`16.1 cm` 前后错位**，就连 Rocketbox 内部 `sophia`（`-0.0429`）与 `kenji`（`+0.0303`）也错位 **`7.3 cm`**；垂直方向 `hero_legacy` 陷地与 `cust_man_base` 浮空极差达 **`8.2 mm`**。

#### B. 服饰目录件（`assets-bench/garments/*.glb`，无骨骼静态陈列模）

| 文件 | 体积 | 顶点数 / 三角面 | `minY` (m) | `maxY` (m) | 包围盒尺寸 `W×H×D` (m) | `centerXZ` (m) | 原点偏移警示 |
|---|---:|---:|---:|---:|---|---|---|
| `cat_shirt.glb`（上装合集，41 网格） | 263.9 KB | 22,439 / 23,690 | `0.0000` | `0.7684` | `0.714 × 0.768 × 0.260` | `(+0.0015, +0.0021)` | 仅 `MandarinTop/Zhongshan` 贴 `y=0`；`Tee` 在 `0.04`，`CropTee` 悬空在 **`0.33`** |
| `cat_coat.glb`（外套合集，33 网格） | 236.2 KB | 21,533 / 23,345 | **`-0.4200`** | `0.7926` | `0.986 × 1.213 × 0.464` | `(+0.0006, +0.0002)` | **腰部原点导致长衣下探负轴！** `Tailcoat=-0.42`、`Trench/WoolOvercoat=-0.38`、`Bathrobe=-0.34`、`Cloak=-0.22`、`Parka=-0.18` |
| `cat_bag.glb`（包袋合集，30 网格） | 152.9 KB | 15,554 / 16,442 | **`+0.0160`** | `0.6293` | `0.570 × 0.613 × 0.370` | `(0.0000, +0.0132)` | **全系浮空**（`Tote/Kelly/Bucket/CanvasTote` 起于 `0.02`，`Clutch` 起于 `0.0625`，`ChainFlap` 起于 `0.080`） |

#### C. 店装与主壳体（`assets-bench/fixtures/*.glb` & `arch/*.glb`）

| 文件 | 体积 | 顶点数 / 三角面 | `minY` (m) | `maxY` (m) | 尺寸 `W×H×D` (m) | `centerXZ` (m) | 关键结构高程 / 异常 |
|---|---:|---:|---:|---:|---|---|---|
| `fleur_main_shell_v3.glb` | 341.2 KB | 25,466 / 20,680 | **`-0.0999`** | `3.8999` | `13.200 × 4.000 × 11.400` | `(0.0000, -0.3500)` | 建筑向 `-Z` 偏 **35 cm**；内嵌烘焙 `Counter_POSBase` 起于 **`0.960 m`**、`Island_CeramicVase` 起于 **`0.860 m`** |
| `fp_hands_v3.glb` | 127.1 KB | 8,516 / 15,680 | `-0.1041` | `0.0332` | `0.213 × 0.137 × 0.522` | `(+0.0009, +0.0789)` | 局部相机空间原点（非世界接地） |
| `prop_arch_cabinet.glb` | 227.5 KB | 11,655 / 8,504 | `0.0000` | `2.0560` | `1.960 × 2.056 × 0.702` | `(0.0000, +0.0110)` | 正常接地 |
| `prop_arch_rack.glb` | 71.8 KB | 3,419 / 4,112 | `0.0000` | `2.1330` | `1.860 × 2.133 × 0.680` | `(0.0000, 0.0000)` | 大理石底座顶 `0.160 m`，挂杆顶 **`2.0585 m`**（净挂高 `1.899 m`） |
| `prop_double_rack.glb` | 82.5 KB | 4,525 / 3,476 | `0.0000` | `1.7651` | `1.900 × 1.765 × 0.760` | `(0.0000, 0.0000)` | 双杆 `Brass`：`y=1.6325~1.6635 m`，`z=[-0.24, +0.24]`（**双杆间距仅 `0.480 m`**） |
| `prop_bench.glb` | 67.7 KB | 3,212 / 4,112 | `0.0000` | `0.5167` | `1.880 × 0.517 × 0.700` | `(0.0000, 0.0000)` | 坐垫顶 **`0.5167 m`**（偏高，人体工学常规 0.44~0.46 m） |
| `prop_chandelier.glb` | 76.0 KB | 3,905 / 5,112 | **`-0.9150`** | `0.0000` | `1.328 × 0.915 × 1.325` | `(0.0000, 0.0000)` | 吊顶原点设计（顶挂点 `y=0`） |
| `prop_counter.glb` | 32.6 KB | 1,223 / 1,012 | `0.0000` | **`1.0749`** | `3.350 × 1.075 × 1.064` | `(0.0000, 0.0000)` | 独立台面高 **`1.075 m`**，比主壳内烘焙柜台（`0.960 m`）**高出 +11.5 cm！** |
| `prop_facade.glb` | 174.2 KB | 11,181 / 9,620 | `+0.0003` | `4.8497` | `12.420 × 4.850 × 1.179` | `(0.0000, +0.4600)` | 沿 `+Z` 偏 **46 cm** |
| `prop_fitting_room.glb` | 65.4 KB | 2,989 / 2,758 | `0.0000` | `2.7830` | `1.500 × 2.783 × 1.635` | `(0.0000, +0.0375)` | 镜面 `OvalMirrorGlass` 在 `z=-0.645`；坐墩顶 `0.425 m` |
| `prop_island.glb` | 121.0 KB | 5,789 / 5,232 | `0.0000` | **`1.1720`** | `1.909 × 1.172 × 0.916` | `(0.0000, 0.0000)` | 独立岛台含陈列件高 `1.172 m`（壳内花瓶底 `0.860 m`） |
| `prop_jewelry_case.glb` | 38.6 KB | 1,070 / 1,008 | `0.0000` | `1.7250` | `0.870 × 1.725 × 0.750` | `(0.0000, 0.0000)` | 大理石台面 `y=1.015 m`；玻璃罩 `y=[1.015, 1.671]`，**`alphaMode: BLEND`** |
| `prop_jute_rug.glb` | 17.7 KB | 779 / 1,020 | `0.0000` | `0.0290` | `2.120 × 0.029 × 2.120` | `(0.0000, 0.0000)` | 地毯厚 `2.9 cm`，角色踩毯需抬升 `y=+0.029` 或做接触偏移 |

---

### 1.2 材质与透明图层冲突清单（`alphaMode` / `doubleSided` / `roughness` / `clearcoat`）

当前全库 **没有任何 GLB 携带统一 `renderOrder` 或 `depthWrite` 约束语义**，直接进 Three.js / Babylon.js 必出现严重穿层与死眼：

| 资产 | 材质名 | `alphaMode` | `cutoff` / `bcAlpha` | `doubleSided` | `M` / `R` | `clearcoat` | 贴图 (`bc/n/mr`) | 冲突与视觉风险诊断 |
|---|---|---|---|---|:---:|:---:|:---:|---|
| `sophia_formal.glb` | **`f020_opacity`** | **`BLEND`** | `— / 1.0` | `true` | `0 / 0.60` | `—` | `✓ / ✗ / ✗` | **P0 排序雷区**：发丝/睫毛走 `BLEND`（默认 `depthWrite:false`），与玻璃展柜同队列，按对象中心距互吞遮挡 |
| `mei_casual.glb` | **`f003_opacity`** | **`BLEND`** | `— / 1.0` | `true` | `0 / 0.60` | `—` | `✓ / ✗ / ✗` | 同上；且发卡面积大（936 tris，512×512 WebP 97 KB），自穿层明显 |
| `kenji_formal.glb` | **`m008_opacity`** | **`BLEND`** | `— / 1.0` | `true` | `0 / 0.60` | `—` | `✓ / ✗ / ✗` | 同上（218 tris） |
| `sophia` / `mei` / `kenji` | `*_head` / `*_body` | `OPAQUE` | `— / 1.0` | **`true`** | `0 / 1.00` | **`✗`** | `✓ / ✓ / ✓` | **P0 死眼+双面伪影**：眼球烤死在 `Body`（无独立眼材质），`roughnessFactor=1.0` 无角膜 `clearcoat`；全衣全皮 `doubleSided=true` 易发背面阴影斑 |
| `cust_man_base_smoothed.glb` | **`HairCard_Tint`** | **`MASK`** | `0.36 / 1.0` | `true` | `0 / 0.36` | `—` | `✓ / ✓ / ✗` | 唯一正确的 `alphaTest` 发卡，但与 Rocketbox 的 `BLEND` 标准分裂 |
| `cust_man_base_smoothed.glb` | `Mat_Hair` / `Mat_Top` / `Mat_Bottom` / `BurnishedBrownLeather` | `OPAQUE` | `— / 1.0` | **`true`** | `0 / 0.32~0.78` | `—` | 仅发有法线 | 衣裤全 `doubleSided=true` 且无 Normal 贴图 |
| `cust_man_base_smoothed.glb` | `Eye_cust_man_base` | `OPAQUE` | `— / 1.0` | `false` | `0 / 0.04` | `—` | `✓ / ✗ / ✗` | 独立眼网格（582 tris，R=0.04），有湿润高光基底 |
| `hero_legacy_smoothed.glb` | `Wolf3D_Eye` | `OPAQUE` | `— / 1.0` | `false` | `0 / 0.06` | **`1.0`** | `✓ / ✗ / ✗` | 全库唯一自带 `KHR_materials_clearcoat=1.0` 的角膜球！ |
| `hero_legacy_smoothed.glb` | `Wolf3D_Glasses` | **`OPAQUE`** | `— / 1.0` | `false` | `0 / 0.45` | `—` | `8×8` 纯色 | 镜片无透明/无透射，呈实心墨镜 |
| `hero_legacy_smoothed.glb` | `Wolf3D_Outfit_*` | `OPAQUE` | `— / 1.0` | **`true`** | **`1.0 / 1.0`** | `—` | `✓ / ✓ / ✓` | RPM `M=1, R=1` 全靠 256×256 MR 贴图（压缩后 0 KB），若丢失采样即全金属 |
| `prop_jewelry_case.glb` | **`Mat_Glass`** | **`BLEND`** | `— / 0.20` | **`true`** | `0.1 / 0.06` | `—` | `✗ / ✗ / ✗` | **P0 跨源互吞**：无 `KHR_materials_transmission`、无 `renderOrder`，Rocketbox 角色走过展柜后方时头发/睫毛与玻璃发生深度抢层反转 |
| `fleur_main_shell_v3.glb` | `Mat_DarkGlass` / `Mat_Mirror` / `Mat_MilkGlass` | `OPAQUE` | `— / 1.0` | `false` | `0~0.96 / 0.04~0.18` | `—` | `✗ / ✗ / ✗` | 不透明反射替代材质，无透明冲突 |
| `prop_facade.glb` / `fp_hands_v3.glb` / `garments/*.glb` | `Mat_Awning` / `Mat_SleeveLinen` / 全部服饰材质 | `OPAQUE` | `— / 1.0` | **`true`** | 依材质 | `—` | `garments` 全 0 贴图 | 服饰为无贴图双面静态件，贴身叠加易产生阴影自相交（Shadow Acne） |

---

### 1.3 骨骼命名、Rest Pose 与绑定高度实测

| 资产 | 骨骼体系 | 关节数 | Morph 数 | 根骨/骨盆高度 `Y` (m) | `Neck` / `Head` `Y` (m) | 左臂 Rest 仰角（T=0°） | 眼骨 | 动作兼容隐患 |
|---|---|---:|---:|---|---|---|---|---|
| `hero_legacy_smoothed.glb` | RPM / Mixamo-style（无前缀） | 67 | 152 | `Hips: 1.0370` | `1.4687 / 1.5567` | **`-54.7°`**（陡 A-pose） | `LeftEye`, `RightEye` | 基准 RPM 骨架 |
| `sophia_formal.glb` | **`mixamorig:`**（混杂 `Bip01` 脸骨） | 80 | 208 | `mixamorig:Hips: 0.9233` | `1.4538 / 1.5224` | **`-42.3°`**（标准 A-pose） | `mixamorig:L/REye` + `Bip01` 眼睑/眉骨 | 与 RPM `Hips` 差 **`-11.37 cm`**，臂角差 **`+12.4°`** |
| `mei_casual.glb` | **`mixamorig:`**（混杂 `Bip01` 脸骨） | 80 | 208 | `mixamorig:Hips: 0.9233` | `1.4538 / 1.5224` | **`-42.3°`** | 同上 | 同上 |
| `kenji_formal.glb` | **`mixamorig:`**（混杂 `Bip01` 脸骨） | 80 | 208 | `mixamorig:Hips: 0.8952` | `1.5208 / 1.5871` | **`-43.9°`** | 同上 | 与 RPM `Hips` 差 **`-14.18 cm`**，臂角差 **`+10.8°`** |
| `cust_man_base_smoothed.glb` | **UE / `pelvis`**（无前缀） | 53 | **`0`** | `Root: 0.0121` / `pelvis: 0.9738` | `1.5441 / 1.6465` | **`-49.5°`** | **无** | 骨名完全不兼容 Mixamo/RPM，0 表情 |
| `animations/{idle,walk_female,run,browse,talk}.glb` | RPM（无前缀，`FBX2glTF` 源） | 69 nodes | — | `HipsRest.y = 1.0392`（`walk_female`: `0.9765~1.0220`, `dz=0`） | — | — | — | 直接套给 Rocketbox 必**陷地/浮空 11~14 cm**（必须按骨盆高度比缩放位移轨） |
| **`animations/walk_male.glb`** | RPM（无前缀） | 69 nodes | — | `HipsRest = (0.0231, 1.0026,` **`3.2804`**`)` | — | — | — | **高危：`HipsRest.z` 残留 `+3.28 m` 偏移！** 须归零 XZ 静态偏置 |

---

### 1.4 穿模高危点定量排查

1. **肩领 / 颈部交界（`Body` vs `Outfit_original`）**：
   - `sophia_formal`：`Body`（头+颈）下沿 `y=1.3653`，`Outfit_original` 领口上沿 `y=1.5130` → **重叠区 `14.8 cm`**；`mixamorig:Neck=1.4538`。
   - `mei_casual`：`Body` 下沿 `1.3646`，`Outfit_original` 上沿 `1.4622` → **重叠区 `9.8 cm`**。
   - `kenji_formal`：`Body` 下沿 `1.5006`，`Outfit_original` 上沿 `1.5919` → **重叠区 `9.1 cm`**。
   - `hero_legacy_smoothed`：`Wolf3D_Head` 下沿 `1.4321`，`Wolf3D_Outfit_Top` 上沿 `1.4986` → **重叠区 `6.7 cm`**；`Wolf3D_Body` 覆盖 `0.0515~1.1862`，与 `Outfit_Bottom`（`0.2034~1.1525`）全段嵌套，全靠不剔除底层双面遮挡，大动作抬腿/弯腰极易破面穿衣。
   - *风险*：Rocketbox 的 `Outfit_original` 与 `Body` 为 **重叠嵌套无遮罩剔除**，在转头/耸肩极限姿态或 `12.4°` 臂角未校准重定向时，肩颈衣领必渗出肤色破面。
2. **腋下 / 大臂（Rest Pose 差异放大器）**：
   - `sophia`/`mei` 肩宽 `LeftArm.x=±0.1721`、`kenji ±0.2104`，`hero_legacy` 仅 `±0.1257`（窄 **4.6~8.5 cm**）且臂角陡 `-54.7°` → 若直接播放 RPM 动画，手臂内收角度叠加后 Rocketbox 大臂内侧易挤压胸侧衣料穿模。
3. **手腕 / 柜台高度冲突**：
   - `sophia`/`mei` 手部网格 `Skin_original` 垂立高度 `y=[0.908, 1.069]`，`kenji` `[0.894, 1.070]`。
   - 主壳内烘焙柜台台面 **`0.960 m`**（正常腰胯操作高），但独立 `prop_counter.glb` 台面高达 **`1.0749 m`**——自然站立手腕直接**插进独立柜台台面以下 0.6~18 cm**！
4. **椅凳坐姿高度**：
   - `prop_bench.glb` 坐高 **`0.5167 m`** vs Rocketbox `Hips=0.9233 m`（`kenji=0.8952 m`）；相比常规 `0.45 m` 凳高多出 **`+6.7 cm`**，若未配 IK 落脚对齐，坐姿易脚尖悬空或小腿穿凳。`prop_fitting_room.glb` 内坐墩 `0.425 m` 则更接近人体工学。
5. **挂衣架 vs 服饰比例冲突**：
   - `prop_arch_rack.glb` 杆高 `2.0585 m`、底座 `0.160 m` → 净空 **`1.8985 m`**，挂 `cat_coat` 最长件 `Bathrobe`（`1.1326 m`）底部距底座尚有 `0.766 m` 余量（安全）。
   - **`prop_double_rack.glb` 高危**：双杆同高 `y=1.6325~1.6635 m`，**Z 向杆距仅 `0.480 m`**。而 `cat_coat` 的 `Cloak_Body` 深度达 **`0.4639 m`**、`Bathrobe_Body` 达 `0.3297 m`、`Trench_Body` 达 `0.3198 m`——双排同挂长外套时，前后衣身**间距不足 2~16 cm**，微摆动即互相穿插；且单件宽 `0.70~0.99 m`，1.78 m 杆宽最多正面挂 2 件宽肩大衣。
   - **挂点锚定错误**：`cat_coat.glb` 以腰部为 `y=0`（肩顶在 `+0.67~+0.79 m`，下摆 `-0.42 m`），直接把对象 `y` 放到挂杆高度 `1.65` 会让**衣领飘到杆上方 `0.79 m` 处**；挂载前必须减除每件子网格的 `maxY`（肩线/衣架钩偏置）。
6. **发丝-玻璃透明互吞**：
   - `sophia`/`mei`/`kenji` 的 `*_opacity`（`BLEND`, `doubleSided`）站在 `prop_jewelry_case` 的 `Mat_Glass`（`BLEND`, `alpha=0.2`, `doubleSided`）后方或侧面时，无固定 `renderOrder` 会随机出现「后方头发盖住前方玻璃」或「玻璃整片抹掉睫毛」。

---

## 二、`FLEUR-ASSET-NORM v1.0` 跨源资产归一化硬规范

### 2.1 空间原点与标准身高红线

| 资产类别 | 原点锁定规则 | 目标尺寸区间（误差容限） | 水平居中规则 |
|---|---|---|---|
| **人物（女）** | **鞋底最低顶点精确 `Y = 0.000 ± 0.001 m`** | **`1.68 m`**（体型区间 `1.63–1.73 m`） | 骨盆/双脚中点 `centerXZ = (0, 0) ± 0.01 m`，面朝 **`+Z`** |
| **人物（男）** | **鞋底最低顶点精确 `Y = 0.000 ± 0.001 m`** | **`1.78 m`**（体型区间 `1.73–1.84 m`） | 同上 |
| **静态家具 / 地毯** | 着地面 `Y = 0.000 ± 0.001 m`（吊灯例外：顶挂点 `Y = 0`） | 柜台面统一 **`0.96 m`**、坐凳 **`0.45 m`**、挂衣双杆距 **`≥ 0.62 m`** | `centerXZ = (0, 0) ± 0.02 m` |
| **挂装服饰（Rack/Hanger）** | **衣架挂钩内顶弧 `Y = 0.000`**（整件下垂至负 Y） | 与 `prop_arch_rack` / `prop_double_rack` 杆径精确咬合 | 衣身对称面 `X = 0` |
| **主壳体地板面** | 室内完成面顶标高严格 **`Y = 0.000`**（结构板向下延至 `-0.10 m`） | 家具与角色统一以 `Y=0` 落位（踩地毯 `+0.029 m`） | 明确记录偏移向量，禁隐式偏移 |

### 2.2 5 级渲染图层与 `renderOrder` / `alphaMode` 硬规范

| 层级 | `renderOrder` | 资产内容 | `alphaMode` / 材质模式 | `depthWrite` | `depthTest` | `side` / `doubleSided` | 关键补充规则 |
|:---:|:---:|---|---|:---:|:---:|---|---|
| **L0** | **`0`** | 主建筑壳体（墙/地/顶/门窗实框/镜面不透明替代） | `OPAQUE` | **`true`** | `true` | `FrontSide`（`false`） | 严禁大面积建筑用 `doubleSided` |
| **L1** | **`10`** | 不透明家具、陈列品、皮肤、眼球/角膜、不透明衣物与发帽（HairCap） | `OPAQUE` | **`true`** | `true` | 默认 `FrontSide`；仅薄边衣领允许 `doubleSided` | 角膜强制 `roughness ≤ 0.06` + `clearcoat: 1.0` |
| **L2** | **`20`** | **发丝卡片、睫毛、眉毛卡片、蕾丝镂空** | **`MASK`（`alphaTest / cutoff = 0.36–0.45`）**（禁止无序 `BLEND`！） | **`true`** | `true` | `DoubleSide` | 若确需柔和发梢边缘，仅最外层高光发丝允许 `BLEND` 子层并设 `renderOrder=25` + `depthWrite:false` |
| **L3** | **`30`** | **珠宝展柜玻璃、橱窗透光玻璃、光学镜片** | `BLEND` 或 `KHR_materials_transmission` | **`false`** | `true` | `FrontSide`（双层薄板拆内外壳，禁单板 `doubleSided` 混排） | 强制在 L2 之后绘制，**彻底终结头发穿透玻璃** |
| **L4** | **`40`** | 地面接触影（Blob/AO Decal）、互动脚下光圈、实体 3D UI 标签 | `BLEND`（叠加/透明贴花） | **`false`** | `true` | `FrontSide` | 贴花加 `polygonOffset` 或 `y=+0.002 m` 防 Z-Fighting |

### 2.3 统一骨骼映射表（Canonical Humanoid Rig）

以 **Mixamo/RPM 语义（无前缀标准名）** 为运行时唯一标准，入库阶段完成一次性映射：

| 标准语义名（Canonical） | `hero_legacy` / `animations/*.glb`（RPM） | `sophia` / `mei` / `kenji`（Rocketbox） | `cust_man_base`（UE/pelvis） | MPFB2（CC0 导出） |
|---|---|---|---|---|
| `Hips` | `Hips` | `mixamorig:Hips` | `pelvis` | `pelvis` / `root` |
| `Spine` / `Spine1` / `Spine2` | `Spine` / `Spine1` / `Spine2` | `mixamorig:Spine{,1,2}` | `spine_01` / `spine_02` / `spine_03` | `spine05` / `spine03` / `spine01` |
| `Neck` / `Head` | `Neck` / `Head` | `mixamorig:Neck` / `mixamorig:Head` | `neck_01` / `head` | `neck01` / `head` |
| `LeftEye` / `RightEye` | `LeftEye` / `RightEye` | `mixamorig:LeftEye` / `mixamorig:RightEye` | *(缺失，需补挂点)* | `eye.L` / `eye.R` |
| `LeftShoulder` / `RightShoulder` | `LeftShoulder` / `RightShoulder` | `mixamorig:Left/RightShoulder` | `clavicle_l` / `clavicle_r` | `clavicle.L` / `clavicle.R` |
| `LeftArm` / `RightArm` | `LeftArm` / `RightArm` | `mixamorig:Left/RightArm` | `upperarm_l` / `upperarm_r` | `upperarm01.L` / `.R` |
| `LeftForeArm` / `RightForeArm` | `LeftForeArm` / `RightForeArm` | `mixamorig:Left/RightForeArm` | `lowerarm_l` / `lowerarm_r` | `lowerarm01.L` / `.R` |
| `LeftHand` / `RightHand` | `LeftHand` / `RightHand` | `mixamorig:Left/RightHand` | `hand_l` / `hand_r` | `wrist.L` / `wrist.R` |
| `LeftUpLeg` / `LeftLeg` / `LeftFoot` | `LeftUpLeg` / `LeftLeg` / `LeftFoot` | `mixamorig:LeftUpLeg/Leg/Foot` | `thigh_l` / `calf_l` / `foot_l` | `upperleg01.L` / `lowerleg01.L` / `foot.L` |
| `LeftToeBase` | `LeftToeBase` | `mixamorig:LeftToeBase` | `ball_l` | `toe1-1.L` |

> **重定向硬铁律**：运行时/烘焙器必须执行 ① **Rest-Pose Delta 四元数补偿**（消除 `-54.7°` vs `-42.3°` 的 `12.4°` 臂角差）；② **`Hips` 位移按 `targetHipY / sourceHipY` 等比缩放**（消除 `11.4~14.2 cm` 身高差导致的浮空/陷地）；③ **剥离 `HipsRest.xz` 静态偏移**（修复 `walk_male.glb` 残留 `+3.28 m` Z 偏移！）。

### 2.4 自动化 CI 校验脚本伪代码（入库 gate）

```ts
// ci/validate-fleur-asset.mjs — 基于隔离 @gltf-transform/core + meshoptimizer
for (const file of glbFiles) {
  const doc = await io.read(file);
  const { min, max, centerXZ } = computeSkinnedWorldAABB(doc);

  // 1. 接地与居中硬门禁（人物/静态家具）
  if (category === 'character') {
    assert(Math.abs(min[1]) <= 0.002, `${file}: minY=${min[1]} 违反 Y=0±2mm`);
    assert(Math.hypot(centerXZ[0], centerXZ[1]) <= 0.02, `${file}: centerXZ 偏移超 2cm`);
    const targetH = gender === 'F' ? [1.63, 1.73] : [1.73, 1.84];
    assert(inRange(max[1] - min[1], targetH), `${file}: 身高越界`);
  }

  // 2. 图层与 alphaMode 门禁
  for (const mat of doc.getRoot().listMaterials()) {
    const isHairOrLash = /hair|lash|brow|opacity/i.test(mat.getName());
    const isGlass = /glass|vitrine/i.test(mat.getName());
    if (isHairOrLash && mat.getAlphaMode() === 'BLEND') {
      fail(`${file}/${mat.getName()}: 发丝/睫毛禁用 BLEND，须转 MASK(alphaCutoff=0.38) 或标注 L2-edge`);
    }
    if (isGlass && mat.getDoubleSided()) {
      warn(`${file}/${mat.getName()}: 玻璃禁用单板 doubleSided，须拆内外壳并入 L3(renderOrder=30)`);
    }
    if (/eye|cornea/i.test(mat.getName()) && mat.getRoughnessFactor() > 0.1) {
      fail(`${file}/${mat.getName()}: 眼球/角膜粗糙度=${mat.getRoughnessFactor()} > 0.10`);
    }
  }

  // 3. 骨骼与动画偏移门禁
  if (category === 'animation') {
    const hips = findNode(doc, 'Hips');
    const [hx, , hz] = hips.getTranslation();
    assert(Math.hypot(hx, hz) < 0.05, `${file}: HipsRest XZ 残留漂移 (${hx}, ${hz})`);
  }

  // 4. 必须通过 Khronos glTF-Validator 零 error（见 §5）
}
```

---

## 三、双轨防穿模与眼角膜升级管线

### A 轨（Stage 5 立即可做）：`ssh 100` 无头 Blender 为 Rocketbox 主角加装独立高光角膜球

- **现状核验**：`ssh 100` 本轮无免密连通/未检测到预装 Blender 路径，执行前需确认主机 SSH 与 Blender CLI 可用性。
- **技术方案**：
  1. 针对 `sophia_formal` / `mei_casual` / `kenji_formal` 保留 **MIT 许可**与现有 208 Morph + 80 骨骼结构；
  2. 脚本读取 `mixamorig:LeftEye` / `mixamorig:RightEye` 精确世界坐标（已实测：`sophia/mei (±0.030, 1.6121, 0.0294)`，`kenji (±0.0319, 1.6860, 0.0940)`），生成两颗薄壳 UV 球（半径 `~12 mm`，三角面 ~`128 tris/眼`），绑定至对应眼骨权重 `1.0`；
  3. 赋予独立材质 `Eye_Cornea_Gloss`：`OPAQUE`/`transmission` 透明清漆方案二选一，核心参数 `roughness=0.04`、`KHR_materials_clearcoat=1.0`、`clearcoatRoughness=0.03`、`IOR=1.376`，并叠合程序化窗光 Catchlight 眼神光高光贴图（`256×256`，仅新增 `~0.25 MiB` VRAM）；
  4. 同步将 `f020_opacity` / `f003_opacity` / `m008_opacity` 由 `BLEND` 批量规范化为 `MASK (alphaCutoff=0.38)`、`*_head` 粗糙度由 `1.0` 校准为肤质区间 `0.45–0.65`（配伪 SSS）并关闭无必要的 `doubleSided`。
- **预算评估**：新增顶点 < `300`，新增 VRAM `< 0.5 MiB` → 压缩后总 VRAM 仍稳守 **`sophia 9.2→9.5 MiB` / `mei 9.8→10.0 MiB` / `kenji 9.8→10.0 MiB`**（严格 `≤ 10 MiB`！若贴图略调为 `512px` 发卡即可腾出 `~1.0 MiB` 余量）。

### B 轨（终极自由换装底座）：`ssh 100` 无头 Blender + **MPFB2（导出 100% CC0）** 同拓扑模块化身体

- **许可核验（已对齐 `06c-github-human-assets.md`）**：MPFB2 插件源码为 GPL（**严禁入项目仓库**），但其 `LICENSE.ASSETS.md` 官方明文声明**导出的人体网格、骨架、UV 与贴图为 `CC0 1.0`**，离线调用无头 Blender 生成并仅提交导出后的纯 `.glb` 资产完全合规。
- **核心防穿模机制**：
  1. 统一输出 **1 套标准女拓扑 + 1 套标准男拓扑**（共享 UV 空间、骨名、脚底 `Y=0`）；
  2. 启用 **Hide-Under-Clothing（衣下皮肤遮罩剔除）**：每件上装/裤装/裙装绑定一张 `body_mask`（顶点组或位图），在 Blender 导出或运行时 Shader 直接 `discard` 被衣物完全覆盖的躯干/大腿/上臂皮肤三角形——**物理级根除跑步/弯腰/抬臂时皮肤破出衣服**；
  3. 外层衣服统一保留 `1.5–4.0 mm` 法线膨胀余量（Push Margin）与统一 `WEIGHT_TRANSFER`（来自素体），彻底告别 Rocketbox 这种「异源衣服与身体各自蒙皮互相打架」的历史债。
- **局限与前置条件**：需在离线构建机部署 Blender + MPFB2 环境，且原版 MakeHuman 服装审美偏基础，正式精品店款仍需套用左岸静奢亚麻/羊毛/真丝 PBR 材质库。

---

## 四、「人物建模批判小组（`12+11+17`）」新增 2 项必拍机位

配合 `12-player-critic-charter.md` 原有 6 张贴脸考卷，新增 2 项由 `11` 自动出图、`17` 主审穿模与图层、`12` 终审观感的必拍机位：

| 机位代号 | 站位与构图参数 | 画面必含基准物 | 核心严查缺陷（触发即打回） |
|---|---|---|---|
| **`LINEUP_HEIGHT_LAYER`** | 正面平视正交/长焦（FOV `28°`），距中心 `5.0 m`，拍 **全身+脚底接地**；同排并列当前全阵容候选人 + 标尺背景板（`0.00 / 1.00 / 1.68 / 1.78 m` 水平线）+ 前置 `prop_jewelry_case` 玻璃边沿半遮挡对照 | `Y=0` 地面接触影、高度标尺线、透明玻璃展柜交叠区 | ① 脚底浮空/陷地 **`> 3 mm`**；② `centerXZ` 偏移导致前后站位错乱 **`> 2 cm`**；③ 同性别身高异常越界；④ **发丝/睫毛穿透前方玻璃罩（L2/L3 排序反转）** |
| **`CLIPPING_SEAM_MACRO`** | `4` 宫格微距合图（距目标 `0.55–0.75 m`，含 **Idle + Walk 抬臂极值帧**）：① 肩领交界 ② 腋下/胸侧 ③ 裙摆/裤腰弯折 ④ 发丝-耳廓/玻璃透叠 | 动态极限帧（非静止 T-Pose！） | ① 颈领/腋下皮肤三角形穿透外衣；② 静态 `doubleSided` 背面黑斑/阴影条纹；③ 玻璃背后发卡整块闪烁/消失；④ 坐凳/站立柜台时手腕或大腿插入家具 |

---

## 五、硬指令 #10 · 开源 glTF 校验 / 防穿模 / 法线工具推荐（严禁全局安装）

仅推荐 **2 个** MIT / Apache-2.0 高价值工具，仅限隔离入库 `.studio-vendor/tools/` 或离线 CI 调用（仓库已有 `@gltf-transform v4.5.1` [MIT] + `meshoptimizer` [MIT]，不重复计入）：

| 工具仓库 | 协议 | 核心能力 | 隔离集成方式与用途 |
|---|---|---|---|
| **[`KhronosGroup/glTF-Validator`](https://github.com/KhronosGroup/glTF-Validator)** | **Apache-2.0** | 官方权威 glTF 2.0 规范/法线/索引/切线/蒙皮权重和归一化/扩展合法性校验器（JSON 结构化报告） | 拉入 `.studio-vendor/tools/`，嵌入 CI 硬门禁：拦截非归一化法线、非法 `JOINTS_0/WEIGHTS_0`、未声明扩展与缺失语义错误 |
| **[`gkjohnson/three-mesh-bvh`](https://github.com/gkjohnson/three-mesh-bvh)** | **MIT** | 高性能 BVH 加速三角形级求交、`shapecast` 与截面切片检测（比原生 Three.js 快 100×+） | 隔离安装至 QA 检测脚本，用于在 `CLIPPING_SEAM_MACRO` 自动化出图时定量统计**皮肤网格与外衣/家具网格的三角形相交对数（`intersectionCount`）**，把「肉眼看穿模」变成客观数值门禁 |

---

## 六、一模多皮架构落点（硬指令 #14 · Single Canonical Base + Skin/Texture Layering）

按老板拍板的新铁律，**Stage 5 起彻底终结「跨源异构模型一个个手工调法线/骨高/图层」的高熵模式**，收敛为 **「一模多皮」工业化母版**：

1. **双母版锁定（1 女 + 1 男）**：
   - 全项目仅精调 **1 套写实标准女基底（`1.68 m`）+ 1 套标准男基底（`1.78 m`）**，一次性锁定：统一拓扑、统一 UV 展开、`Y = 0.000 m` 脚底原点、统一 Canonical 骨骼（无 `mixamorig:`/`pelvis` 撕裂）、**L0–L4 五级 `renderOrder`/`alphaMode` 图层标准**，以及独立高光角膜球（`roughness ≤ 0.06`, `clearcoat: 1.0`）。
2. **全员多样性零调参衍生**：
   - **皮肤与妆容层**：仅切换标准 UV 下的 **肤色色温 / 妆容 / 瞳色 / 眉型** 贴图组合（运行时按角色 ID 动态换皮，无需重复导出几何）；
   - **服饰与印花层**：基于同一基底拓扑派生模块化上装/下装/外套，支持 **600 点矢量印花贴图实时叠加**，并强制配套 **Hide-Under-Clothing（衣下皮肤顶点遮罩剔除）** 从根源消灭动态穿模；
   - **发型挂点槽**：`Head` 骨骼统一挂接 `Hair` 槽位（全部遵循 **L2 `MASK alphaCutoff=0.38` + `depthWrite:true`**，统一发色 Tint），可自由混搭且绝不与 L3 玻璃展柜穿层。
3. **收益锚点**：人物管线 QA 与批判小组验收只需 **彻底打磨透 2 具母版 + 1 套换皮管线**，后续新增 20+ 名 NPC / 店员 / 顾客的穿模回归率趋近 0，单角色增量 VRAM 仅增加轻量压缩贴图（`< 1.0 MiB`）。
