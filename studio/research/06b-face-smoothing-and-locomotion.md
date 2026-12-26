# 06b 号补充报告 · 脸部去棱角平滑算法 + 《和平精英》步态对标 + `.studio-vendor` 开源工具（硬指令 #10 & #11）

> **岗位**：06 号 脸部建模流畅度与动捕 TA  
> **对齐章程**：`studio/CHARTER.md` 硬指令 #9（Three.js `r188` / Babylon.js `9.x` / R3F `v9.8.2`）、#10（GitHub 工具仅限 `.studio-vendor/` 隔离复用，严禁全局安装）、#11（脸部去棱角平滑 + 《和平精英》步态对标）  
> **前置实测**：配合 [06-face-animation.md](06-face-animation.md)，本文新增对核心 GLB 网格接缝/二面角/面法线折角与 6 组动画 GLB 根运动（Root Motion）的二进制实测数据。

---

## 一、新增实测基准：为什么能用数字抓出“脸部棱角”和“滑步瞬移”？

### 1.1 网格拓扑、UV 裂隙与折角实测

| 角色 :: 网格 | 三角面 / 顶点 | 唯一空间点 | 分裂接缝 (`splitSeams`) | 法线突变 >30° / >60° | 开放边 | 二面角 >25° / >45° | 中位边长 (`p90`) | 面-顶法线夹角 `p50 / p95` | 诊断结论 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `cust_female_lod0.glb :: Wolf3D_Head` | 4,094 / 2,162 | 2,060 | 100 (4.9%) | **32 / 24** | 24 | 611 (9.9%) / 214 (3.5%) | 6.1 mm (18.3 mm) | **7.8° / 24.3°** | **存在硬裂隙断层**（32 个顶点法线夹角 >30°，24 个 >60°），是侧光下耳/颌/唇线出现黑边折痕的直接物证 |
| `cust_woman_base.glb :: Body_cust_woman_base` | 22,196 / 12,228 | 11,186 | 1,030 (9.2%) | 0 / 0 | 166 | 5,305 (15.9%) / 1,219 (3.7%) | 5.2 mm (19.2 mm) | 5.6° / 22.1° | 分裂法线已平滑，但整体中低频曲率依赖顶点密度，**无 Normal Map、无 `TANGENT`** |
| `cust_man_base.glb :: Body_cust_man_base` | 14,964 / 8,347 | 7,659 | 676 (8.8%) | 0 / 0 | 336 | 3,672 (16.2%) / 922 (4.1%) | 5.4 mm (17.5 mm) | 6.2° / 23.3° | LOD0 基准尚可，但 `openEdges=336` 较多 |
| `cust_man_base_lod1.glb :: Body_cust_man_base` | 4,189 / 2,605 | 2,255 | **338 (15.0%)** | 0 / 0 | 303 | **1,730 (26.9%) / 513 (8.0%)** | **12.1 mm (28.6 mm)** | **8.3° / 29.3°** | **减面劣化实锤**：中位边长翻倍、>45° 锐角翻倍（4.1%→8.0%），无保护 Decimate 直接砸出了下颌/颧骨大折面 |
| `clerk_female_lod1.glb :: Head_Mesh` | 7,145 / 4,354 | 4,191 | 157 (3.7%) | 0 / 0 | 137 | 910 (8.4%) / 385 (3.6%) | **4.7 mm (13.6 mm)** | **3.8° / 25.3°** | 几何最顺滑，问题纯在 **7.99 MB 未压缩 Morph + 192×192 糊脸贴图** |

### 1.2 动画 GLB 根运动（Root Motion）与标称移速实测（重大隐患！）

| 动画文件 | Clip | 时长 / 帧率 | `Hips.translation` 跨度 `(ΔX, ΔY, ΔZ)` | 是否原地 (`inPlace`) | 标称前进移速 |
|---|---|---:|---|:---:|---:|
| `idle.glb` | `F_Standing_Idle_001` | 16.21s / 24fps | `(0.015, 0.008, 0.033) m` | 是 | 0 m/s |
| `browse.glb` | `F_Standing_Idle_Variations_001` | 3.54s / 24fps | `(0.024, 0.002, 0.011) m` | 是 | 0 m/s |
| `talk.glb` | `F_Talking_Variations_001` | 9.75s / 24fps | `(0.013, 0.009, 0.047) m` | 是 | 0 m/s |
| **`walk_female.glb`** | `F_Walk_002` | 3.12s / 24fps | `(0.083, 0.045, 4.386) m` | **否（带根位移！）** | **`1.41 m/s`** |
| **`walk_male.glb`** | `M_Walk_001` | 1.92s / 25fps | `(0.055, 0.052, 3.210) m` | **否（带根位移！）** | **`1.67 m/s`** |
| **`run.glb`** | `F_Run_001` | 0.58s / 26fps | `(0.038, 0.087, 3.205) m` | **否（带根位移！）** | **`5.53 m/s`（极快！）** |

> **立刻拉响警报**：3 个移动 clip **都不是原地循环**！若引擎直接播放而不剥离/消费 `Hips.xz` 位移，角色每循环一次就会往前窜出 3.2–4.4 m 再瞬移回原点；若粗暴锁死 `Hips.xz=0` 又不做 **Stride Warping / `timeScale` 速率匹配**，立刻变成滑冰场！

---

## 二、脸部去棱角平滑算法系统对比（硬指令 #11A）

> 本地 Windows 环境已核验：`Node v24.14.0`、`Python 3.10.18`（**已安装 `numpy`、`scipy`、`PIL`**，未装 `trimesh`/`pymeshlab`/`open3d`）。

### 2.1 四大核心算法原理与参数对比

| 算法 | 核心参数 / 做法 | 对脸部体积与五官折痕的影响 | 预期三角面变化 | 运行环境（本地 vs `ssh 100`） | 单角色耗时 | 效果评级 & 风险 |
|---|---|---|---|---:|---:|---|
| **① Taubin 非收缩平滑** | 交替执行正步长收缩 `λ = 0.35–0.50` 与负步长膨胀 `μ = -0.37 ~ -0.53`（满足 `λ + μ < 0`，如经典 `λ=0.5, μ=-0.53`，迭代 `N=3–8` 次）；**必锁开放边、眼眶/唇缝/UV 接缝顶点**（掩码权重 `w=0`） | 有效消除三角凹凸与噪声且**不缩水**（不像纯拉普拉斯把下巴和鼻梁磨平） | **0%**（不增面） | **本地 Windows 纯 `numpy`/`scipy` 稀疏矩阵即可跑通！** | **< 0.2 s** | ★★★★（最适合救 `cust_man_base_lod1` 等微噪折面；**注意**：对带 72 Morph 的 `Wolf3D_Head` 必须同步平移或重算相对差值，否则表情基准错位） |
| **② 局部面部遮罩 Loop / Catmull-Clark 细分** | 仅对脸颊、额头、下颌弧线、鼻梁侧面面片做 **1 级细分**（Blender `Subdivision Surface` + `Edge Crease` 保护眼裂/嘴角/鼻翼褶皱，或 `Loop` 用于纯三角网） | 真正增加轮廓剪影（silhouette）圆润度，彻底消灭贴脸 `0.8 m` 时下巴和脸颊边缘的“多边形折线” | **局部 +1,800~4,500 面**（全脸整体 1 级约 ×4，**严禁全身盲细分**！） | **`ssh 100`（`/tmp` 或 Docker 便携 Blender 4.2/4.5）**（需配合权重/Shape Key 传递与法线重算） | 2–8 s（离线批处理） | ★★★★★（贴脸轮廓提升最根本，但需严控总面数与 Morph buffer 膨胀） |
| **③ 面积/角度加权平滑法线（Weighted Smooth Normals）+ 高到低法线烘焙传递** | **A. 解析加权法线**：对共位顶点按相邻三角面 `面积 × 顶角` 加权平均并归一化，重新写入 `NORMAL` + `TANGENT`；<br>**B. High-to-Low Bake / Data Transfer**：在 `ssh 100` 先做临时 1–2 级细分高模，用 **Cycles Cage 烘焙切线空间 Normal Map（注意：烘焙时低模切为普通 `Shade Smooth` + `Triangulate(Keep Normals)`，烘完再切回 Weighted Normals！）** 或用 `Data Transfer (Custom Normals)` 把高模法线投射到低模 LOD1 | **不改剪影但彻底抹平表面明暗折面**！配合 `04` 的 Pre-Integrated SSS / Dual-Lobe Specular，视觉流畅度跃升最大；High-to-Low 烘焙还能**免费为 `Wolf3D_Skin` 和 `Style-A` 补上缺失的皮肤法线贴图** | **0%**（零运行时顶点开销！） | A：**本地 `numpy` 秒跑**；<br>B：**`ssh 100` Blender Cycles** | A: **< 0.1 s**<br>B: 10–30 s / 角色 | **★★★★★（性价比之王！零面数成本、不破坏 Morph、全引擎通吃）** |
| **④ 边缘折痕保护 + 下颌/颈部接缝焊接（Weld）** | ① 按 `0.05–0.1 mm` 空间容差合并重合顶点，但**保留 UV 接缝处拆分、仅在拓扑邻接层焊接共享位置并统一平均法线**（即“软法线跨 UV 接缝”）；② 对下颌下缘/颈部与衣领交界设 `angle > 55°` 或手工权重组保留硬折痕 | 直接根治 `cust_female_lod0.glb :: Wolf3D_Head` 实测的 **32 个 >30° / 24 个 >60° 法线撕裂断层**！消除侧光颈下黑线与耳根裂痕 | **0% ~ -5%**（去重冗余顶点） | **本地 `numpy` 或 `@gltf-transform/cli` `weld` 命令直接跑通** | **< 0.2 s** | **★★★★☆（必做前置步骤！不先做跨接缝法线统一，任何平滑和法线烘焙都会留黑线）** |

> **给 `04-lighting-shader` 的重要提醒（烘焙与着色协同）**：
> - Blender 烘焙切线空间 Normal Map **严禁在启用 Weighted Normals / Auto-Smooth 时直接烘**，会导致射线畸变；正确顺序为 `Shade Smooth → Triangulate(Keep Normals) → Bake (16-bit Non-Color) → 应用 Weighted Normals → 导出 Tangents (MikkTSpace)`。
> - 客户端 Shader 配合：`precision highp float;`（防移动端 `mediump` 脸颊色带）+ **Bent Normal / Pre-Integrated SSS**（消除 `facetAng` 残留硬明暗交界）+ **Dual-Lobe Specular**（软微皮脂光泽，不再油塑料）。

### 2.2 本项目可执行推荐组合方案（面数 / 耗时 / 效果权衡）

| 目标角色 | 推荐平滑配方 | 预计三角面变化 | 预计文件/VRAM | 执行地 & 总耗时 |
|---|---|---:|---:|---|
| **`cust_female_lod0.glb`**（Stage 3 模特 1） | **④ 跨 UV 接缝法线统一（治 32 处撕裂） → ③A 角度加权平滑法线 + 补 MikkTSpace `TANGENT` →（`ssh 100` 可选）②/③B 临时高模烘 1K 法线图 + `prune/sparse/meshopt`** | 13,317 → **13,317**（零增面；若局部细分脸颊仅 +2K） | 2.96 MB → **~0.9–1.2 MB**（VRAM 13.3 → ~5 MB） | 本地 1s + `ssh 100` 30s |
| **`cust_woman_base.glb`**（Stage 3 模特 2） | **④ 焊缝查验 → ③A 角度加权法线 → `ssh 100` ③B High-to-Low 烘 1K 素瓷法线 + `Data Transfer` 导出真 12K LOD1 / 4.5K LOD2**（保脸部/下颌权重组不砍！） | LOD0: 41,412 → **~28,000**（减臃肿内层）；LOD1: **~12,000** | 2.23 MB → **~1.1 MB** | `ssh 100` 30–60s |
| **`cust_man_base_lod1.glb`**（折角对比样本） | **① 掩码 Taubin（`λ=0.45, μ=-0.48, N=5`）救已有折面 → ③A 角度加权法线**；正式版改从 `cust_man_base.glb` 重做保脸部 `DECIMATE + Data Transfer` | 4,189 Body → **~5,500–6,500**（保住脸颊与下颌圆弧） | 0.92 MB → **~0.6 MB**（降贴图至 512px） | 本地 1s 急救 / `ssh 100` 30s 根治 |
| **`clerk_female_lod1.glb`**（二期解锁） | 几何已顺滑（`medEdge 4.7mm`, `nrmDisc=0`），**禁止再盲目平滑！** 只跑 **`prune + sparse + meshopt`** 压 7.99 MB Morph，并重提/超分 1024px 脸部贴图 | 保持 31,181（另出 12K LOD1） | **10.18 MB → ~1.4 MB** | 本地 `gltf-transform` 5s |

> **关键避坑**：Taubin 平滑在有 **Morph Target** 的 `Wolf3D_Head` 上只能作用于**静态基网格 + 同步计算不破坏相对偏移的法线**，切勿单独挪动 `POSITION` 而不检查闭合眼皮与眼球间距，否则眨眼会穿模！

---

## 三、走路算法深度对标《和平精英》/ UE 移动管线（硬指令 #11B）

通过 `search_web` 核验 **《和平精英》/ PUBG Mobile（魔改 Unreal Engine 管线）及 UE5 Lyra Animation Warping** 的五大核心移动机制，与我们当前 **6 组纯骨骼 GLB + WebGL/WebGPU 轻量状态机** 做逐项对齐：

### 3.1 能力差距矩阵与 WebGL/WebGPU 等价落地设计

| 《和平精英》/ UE 移动管线机制 | 核心原理与手游收益 | 我们现有资产/能力差距 | Stage 2.5 / Stage 3 最小可落地 WebGL/WebGPU 等价方案（零重录新动捕） | 优先级 |
|---|---|---|---|---:|
| **1. Orientation Warping**（朝向扭曲） | 移动向量与角色面朝/镜头方向不一致时，动态扭转下半身（`pelvis`/腿）对准速度方向，上半身（`spine_02/03 + head`）保留朝向货架/玩家，消除斜跑/横移滑步 | **完全缺失**；只有正前 `walk_female` / `walk_male` | **双层骨骼扭转分配（~40 行 TS）**：计算目标移动方向与面朝夹角 `Δθ`（限幅 `±50°`），把 `0.65×Δθ` 注入 `Hips/pelvis`（腿顺着走），`-0.65×Δθ` 反向补偿到 `Spine1/Spine2`（上身稳看货架/镜头），用指数阻尼平滑 | **P0** |
| **2. Stride Warping + Distance Matching**（步幅扭曲 + 距离匹配） | 根据**实际胶囊移速 / 动画标称移速**动态缩放跨步幅度与播速，半推摇杆慢走时自动缩短步幅，零冰面滑步且省包体（不用存 10 套速度循环） | **严重风险**：实测 `walk_female=1.41 m/s`、`walk_male=1.67 m/s`、`run=5.53 m/s`，且**全带 `Hips.xz` 位移**！ | **剥离 `Hips.xz` + 动态 `timeScale` + 腿部轻缩放**：① 加载时剥离 `Hips.position.x/z` 转为原地循环（保留 `Y` 上下颠簸！）；② 运行时 `ratio = clamp(vActual / vNominal, 0.35, 1.35)`：用 `timeScale = mix(1.0, ratio, 0.65)` + 大腿/骨盆幅值系数（`clamp(ratio, 0.6, 1.15)` 缩摆幅）匹配虚拟摇杆半推慢走；**严禁在室内精品店默认播放 5.53 m/s 的 `run.glb`**（须降速至 ~2.4 m/s 快走或仅作室外） | **P0** |
| **3. 8-Way BlendSpace**（8 向混合空间） | 依据 `(-180°~180°)` 与速度值在 8 向（F/FL/FR/L/R/BL/BR/B）及 Idle/Walk/Jog/Run 间连续插值 | **缺侧移/倒走动捕**（仅前向 `walk_female/male` + `run`） | **极简精品店 1D+朝向替代**：精品店以“转身正走”为主而非 FPS 蟹步横移；用 **速度 1D BlendSpace（`Idle → Walk(0.5–1.8 m/s) → FastWalk`）+ Orientation Warping** 覆盖 ±50° 斜走；超 ±105° 触发急转过渡 | **P1** |
| **4. Start / Stop / Pivot + Inertialization**（启停急转 + 惯性过渡） | 传统的双动作同时求值 `crossFade` 在低端手机吃双倍 CPU；UE **Inertialization** 在切换瞬间记录姿态偏移与速度差，用弹簧阻尼快速衰减（只算 1 条主动画！） | **缺失启停/急转 clip**；目前直接 `crossFadeTo` 且未对齐步态相位，导致脚穿地与骨盆突降 | **① 相位锁定（Phase Sync）**：`Walk ↔ FastWalk` 对齐 `foot_l` 着地相位 `t/dur`；<br>**② 伪 Inertialization（临界阻尼四元数层，~60 行 TS）**：切换时缓存每个关键骨 `qOffset = qPrev * inv(qNew)`，随后 `0.18–0.28s` 内按指数弹簧衰减到单位四元数——单次只算 1 条轨，比传统交叉淡入省 ~40% 动画 CPU 且零卡顿；<br>**③ 启停微前倾/后仰**：加速度 `a > 0` 叠加 `spine` `+5°` 前倾，急停 `a < 0` 叠加 `-4°` 刹停回弹 | **P0** |
| **5. Foot Locking / Two-Bone IK**（锁脚与双骨 IK） | 支撑相时将脚踝骨世界坐标锁死在地面，配合射线贴合台阶/坡度，根除细微漂移滑步 | **无脚底事件标记、无 IK** | **轻量地板锁脚（1F 平地免射线！）**：精品店 1F 是平地 `y = 0`，直接按动画轨脚踝局部最低高度阈值（`yAnkle < minY + 0.015m` 且竖直速度 `≈0`）判定“支撑相”，用极简 **2-Bone 解析 IK** 把支撑脚钉死在着地 XZ 与 `y = 0`，摆动相平滑松开，CPU 开销 **< 0.1 ms/人** | **P1** |
| **6. Turn-in-Place**（原地转身阈值） | 站立时镜头/视线转动不立即带动双脚滑动，仅当 `|yawAim - yawBody|` 超过阈值（如 **45°–65°**）才触发分步原地转身 | **无 Turn-in-Place clip** | **分级头-胸-脚滞后跟随**：站立浏览时先由 `head(65%) + neck(35%) + spine(15%)` 柔顺跟看目标；仅当 `|yawDelta| > 55°` 时，平滑旋转根朝向（`1 - exp(-6*dt)`）并短暂混合 `0.25s` 低权重 `walk` 垫步微动 + 轻微骨盆 `Y` 起伏，彻底告别站桩圆规旋转 | **P1** |

### 3.2 给 `07-controls-feel` 的触控手感联动参数建议
- 虚拟摇杆死区 `0.08`、慢走阈 `0.15–0.55`（映射 `0.55–1.05 m/s`）、正常巡店 `0.55–1.0`（映射 `1.35–1.65 m/s`，恰好吻合 `walk_female 1.41 m/s` 与 `walk_male 1.67 m/s` 黄金区间！）；
- **加速度惯性斜坡**：起跑 `0.16s` 线性+缓出升速、松手 `0.14s` 柔和刹停（与伪 Inertialization 衰减 `0.18–0.28s` 同步），避免手指轻触抖动引发模型抽搐；
- **镜头与转身分离**：双指/右区旋转镜头时，角色 `head/neck` 实时跟看（`<3.5m` 顾客也主动迎宾 Look-At），超过 `55°` 阈值再平滑带转身子。

---

## 四、GitHub 成熟开源 Skill / MCP / 工具清单（仅限 `.studio-vendor/`，硬指令 #10）

> 严格执行章程第 10 条：**严禁** `npm -g`、全局 `pip`、`~/.gemini` 或 `~/.codex` 全局安装；如 Stage 2 获批，一律隔离拉取/固定 commit 至本仓库 **`.studio-vendor/`** 并在 `studio/VENDOR-REGISTRY.md` 登记 `LICENSE` 与版本。

| 工具 / 仓库（真实核验 URL） | License | 活跃度 / 规模 | 为什么值得隔离引入 `.studio-vendor/` | 避坑提醒 |
|---|---|---|---|---|
| **[`donmccurdy/glTF-Transform`](https://github.com/donmccurdy/glTF-Transform)** | **MIT** | ~2.2k+ stars，v4.x 活跃 | 一站式解决 `weld`（焊缝）、`prune` + `sparse`（专砍 `clerk_female` 7.99 MB Morph 肥肉）、`meshopt`、`uastc/etc1s`（KTX2 法线保护）；直接吃 Node v24 | 在 `.studio-vendor/gltf-tools/` 内局部 `npm ci` 使用 |
| **[`zeux/meshoptimizer`](https://github.com/zeux/meshoptimizer)** | **MIT** | ~9.7k+ stars，行业标杆 | 提供 `EXT_meshopt_compression` 编码/WASM 解码与顶点缓存优化；**原生无损支持 Morph Target 与动画轨**（远胜 Draco） | 作为 glTF-Transform 底层依赖及客户端轻量解码器按需引入 |
| **[`upf-gti/retargeting-threejs`](https://github.com/upf-gti/retargeting-threejs)** | **Apache-2.0** | 专攻人形 Web 重定向 | 专门解决 **不同 Rest Pose 骨架重定向**（精准打通 `Style-A` `pelvis/neck_01/head` ↔ Mixamo `Hips/Neck/Head`）；若 Stage 4 选中 Babylon.js 9.x 则直接用其原生 **`AnimatorAvatar.retargetAnimationGroup`** | 商用友好 Apache-2.0，保留原始版权声明 |
| **[`mikedh/trimesh`](https://github.com/mikedh/trimesh)** | **MIT** | 成熟活跃纯 Python 网格库 | 内建拉普拉斯/Taubin 滤波、顶点焊接、二面角检查与 GLB 读写，本地 `Python 3.10 + numpy + scipy` 零编译负担即可跑脸部平滑批处理脚本 | 若要隔离使用，建 `.studio-vendor/py-venv`；**严禁全局 pip 安装** |

> **明确排除的高风险许可仓库（尽职记录）**：
> - `cnr-isti-vclab/PyMeshLab`：为 **GPLv3**（传染性风险），仅可作为外部离线参考，不建议直接耦合进项目代码；
> - `ahujasid/mcp-for-blender`（~41.5k+ stars）：部分组件涉及 **GPL-3.0** 且要求常驻 MCP 进程（违背硬指令 #1 本期暂缓在线 MCP 进程），暂不引入；如 Stage 3+ 需在 `ssh 100` 批量烘焙，直接用干净的 **无头 `blender --background --python` 脚本** 即可，更稳、零依赖、可复现！

---

## 五、已同步协作对象与 Stage 2.5 / Stage 3 执行节奏

- **已/即同步 `04-lighting-shader` (`3e53ca20-80b0-4de3-9efc-fdbe240fab03`)**：① `Wolf3D_Head` 实测 32 处法线撕裂 + 全员 `T=0`，需 Shader 强制 `precision highp float` + Bent Normal/Pre-Integrated SSS + Dual-Lobe Specular；② High-to-Low 烘焙低模切 `Shade Smooth + Triangulate(Keep Normals)`；③ Babylon.js 9.x 用 SSSS + Clustered Lighting，Three.js `r188` 用 TSL + `PCFShadowMap`（勿用已移除的 `PCFSoftShadowMap`）。
- **已/即同步 `07-controls-feel` (`e4051da9-ada6-4a7a-aafb-f710c96112ae`)**：① `walk_female/male/run` 均非原地动画（`ΔZ = 4.39 / 3.21 / 3.21 m`，`run` 高达 `5.53 m/s`！）；② 虚拟摇杆速度区间对齐 `0.55–1.65 m/s` + 启停斜坡 `0.16s / 0.14s`；③ `55°` Turn-in-Place 阈值 + Orientation/Stride Warping + 伪 Inertialization 衰减参数接口契约。
