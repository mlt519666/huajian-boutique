# 17c · Track 2 双线 A/B 真人实验设计：可驱动 3DGS vs 次世代 3A 高精 Mesh

> **联合思路**：`06`（脸部流畅度/动捕/拓扑） × `04`（光影/SSS/角膜/发丝着色） × `17`（角色体系与一模多皮）  
> **硬件与网络基准（已实测）**：`ssh 100` 拥有 **2 张完全空闲 `NVIDIA A100 80GB PCIe`（GPU 6 / GPU 7，各 81,153 MiB 空闲）**、`/tmp` **179 GB 可用**、`Python 3.12.3`、`docker`、`git`、`wget`、`curl`，`github.com` 直连 `HTTP/2 200`。  
> **严格隔离铁律**：所有实验环境仅部署于远程 `/tmp/fleur-lab/` 与仓库 `.studio-vendor/`，**不修改业务代码、不全局安装**。输入统一使用老板批复后的 **同一张「01 女店长」影棚 A-Pose 母图**。

---

## 一、A 线：可驱动 3DGS 真人 → `Three.js r188` 实机回放

### 1.1 远程重建管线（`/tmp/fleur-lab/lhm/`，`CUDA_VISIBLE_DEVICES=6`）
- **核心仓库**：[`aigc3d/LHM`](https://github.com/aigc3d/LHM)（及其演进版 **LHM++**）
  - **已核验 License**：**`Apache-2.0`**（商用友好，合规无传染）
  - **输出格式**：可驱动 3D Gaussian Splatting 资产（标准 `.ply` Canonical T-Pose 高斯点云 + `gs_render` 绑定参数；利用人体/头部先验如 Sapiens 特征对齐，非直接输出原始 SMPL-X 网格参数）。
  - **显存预算**：原版 1B 推荐 16–24 GB VRAM，**LHM++ 8 视角仅需 ~8 GB VRAM**；A100 80GB 可直接满血跑高分辨率输出 + 批处理导出！
- **执行步骤（待老板批复 `01 女店长` 母图后一键启动）**：
  1. `mkdir -p /tmp/fleur-lab/lhm && cd /tmp/fleur-lab/lhm` → 隔离创建 venv / Docker 镜像，拉取 `aigc3d/LHM` 固定 commit 并登记 `VENDOR-REGISTRY.md`。
  2. 以 `CUDA_VISIBLE_DEVICES=6` 输入 `01 女店长` 正面（或补多视图）A-Pose 影棚图，导出：
     - Canonical `.ply`（3DGS 点云）
     - 骨骼绑皮转换版 **`.gvrm`**（按 `naruya/gaussian-vrm` 工具绑定 4 骨权重/splat + 腋窝/腹股沟辅助骨）
  3. 同步拷贝轻量验证副本回本机 `.studio-vendor/lab-track-a/`（严禁直接提交大文件进 git）。

### 1.2 浏览器端 `Three.js r188` 回放方案对比

| 评估维度 | **方案 A1：`@sparkjsdev/spark`（World Labs）**（配 `@sparkjsdev/radix`） | **方案 A2：`naruya/gaussian-vrm`（`.gvrm`）** |
|---|---|---|
| **真实 License** | **`MIT`**（[sparkjsdev/spark](https://github.com/sparkjsdev/spark)） | **`MIT`**（源码；**警告：其 `./assets/` 示例模型仅限研究，严禁入库！**） |
| **渲染后端** | `spark` 主攻 **WebGL2**（覆盖 98%+ 终端）；伴生 **`@sparkjsdev/radix`** 专攻 **WebGPU + TSL 全 GPU 排序** | WebGL2 / `Three.js` + `three-vrm` + `gaussian-splats-3d` 自定义 GLSL 蒙皮 Shader |
| **排序与多物体穿插** | **强项**：Rust WASM 流式 LoD + 多物体正确深度排序，可与店内 `THREE.Scene` 货架/柜台无缝共存 | 依赖 splat 内部排序与 GLTF 节点层级，近距密集透明叠加易出现微弱边缘闪烁 |
| **骨骼驱动** | 静态/流式场景强，**需额外自写蒙皮驱动层**（无开箱人形骨骼约束） | **强项**：标准 glTF 2.0 + `KHR_gaussian_splatting` + VRM 1.0 人形蒙皮（4 骨权重/splat + 辅助骨），**直驱 Mixamo/VRMA 动捕！** |
| **动态光影（3000K / 软阴影）** | **弱**：原生烘焙环境光（SH），难以真实响应店内晨光窗影与移动暖光 | **中**：`.gvrm` 支持可选内嵌法线（约 `+0.4 MB`）做近似实时重打光，但难出皮肤 SSS 与锐利角膜反射 |
| **600 点面料印花与换装** | **极弱**：高斯点云无连续 UV 空间，无法贴合 600 DPI 织物印花/刺绣纹理或动态换色 | **极弱**：同上，**换装/换印花只能靠「头部保留 3DGS + 躯干拼贴真实 UV Mesh」的混合折中方案！** |
| **结论** | 适合**静态展示台 / 3D 写真橱窗** | **A 线主战方案**：唯一能直接上 `Three.js r188` 跑动捕 PK 的 3DGS 人形容器 |

> **关键架构预判（提前告诉老板）**：纯 3DGS 在**静止发丝细腻度与摄影级人脸第一眼真实感**上可能惊艳，但在 **《人靠衣装》核心玩法——「动态光影 + 600 点织物印花换装 + 一模多皮（硬指令 #14）」** 上存在**天然物理短板**！因此 A 线同时验证一种务实衍生体：**`Hybrid Head-3DGS + Body-PBR-Mesh`（仅脸发用 3DGS、衣服用真实 UV 网格）**，作为可落地方案对照。

---

## 二、B 线：次世代 3A 高精 Mesh（`CUDA_VISIBLE_DEVICES=7`）

### 2.1 远程无头 Blender 4.x + MPFB2 环境（`/tmp/fleur-lab/blender/`）
- **工具部署**：下载便携版无头 **Blender 4.2/4.5 Linux** 至 `/tmp/fleur-lab/blender/`，安装 **MPFB2**（严格遵循硬指令 #13 法务红线：**MPFB2 插件源码 GPL 仅留在 `/tmp` 离线工具目录，最终导出 `.glb` 资产为官方声明 `100% CC0 1.0`**！）。
- **单基底拓扑（对齐硬指令 #14「一模多皮」）**：
  - 按 `01 女店长` 母图比例调出标准女基底素体 + 统一 Mixamo/ARKit 52 骨与表情命名；
  - 彻底应用 **`06b` 结论**：顶角加权 + 折角保护法线（`head=60° / body=45°`）+ 强制导出 **MikkTSpace `TANGENT`** + **衣下皮肤自动剔除**（杜绝穿模与废面）。

### 2.2 Geometry Nodes 程序化发丝烘焙发卡 + 皮肤 SSS + 物理角膜
1. **立体发丝（彻底告别硬壳塑料发）**：
   - 使用 Blender 4.2–4.5 原生 **Hair Curves + Geometry Nodes** 铺设底层体积层 / 中层主发束 / 外层飞散碎发（注意 Blender 4.5 已将缩放参数整合进 **`Curve to Mesh`** 节点）；
   - 无头 Cycles 烘焙整套 **1K/2K Hair Card 图集**：`BaseColor + Alpha + Strand Normal + Roughness + Flow/Tangent Map`（由 `Curve Tangent` 编码写入 RGB，供各向异性高光沿发丝走向流淌！）；
   - **客户端配对**：直连 `.studio-vendor/tools/threejs-hair-shader/`（MIT，WebGL/WebGPU 双 Pass 免 MSAA，各向异性高光 + 透光发梢）。
2. **2K/4K 皮肤毛孔 SSS & 物理角膜球**：
   - 基于高模雕刻/投影法线在 Cycles 烘焙 `2K/4K` 皮肤 `Albedo + Micro-Pore Normal + Roughness + Thickness`；
   - 客户端叠加 `04` 的 **Pre-Integrated SSS + Dual-Lobe Specular**（`precision highp float;` 防移动端色带）；
   - 独立双层眼球网格（虹膜凹陷 + 外层透明角膜球 `ior=1.38–1.40`, `clearcoat=1.0`, `roughness=0.06`），配 `zulubo/EyeShader`（MIT）视差虹膜折射！

### 2.3 双档输出规格（`cinema` vs `mobile_64mb`）

| 规格档 | 面数预算 | 贴图与压缩 | 表情 / 头发 | 单 Hero 估算 VRAM | 用途 |
|---|---:|---|---|---:|---|
| **`cinema`（PC 高画质展示台）** | **40K–80K tris**（头 ~14K、发卡 ~12K、服饰 ~20–35K） | `2K/4K` 脸/发/衣 + **KTX2 UASTC+Zstd**（法线/ORM）+ `EXT_meshopt_compression` | 全 52 ARKit + 多层各向异性发卡 + 物理双层角膜 | ~18–26 MiB | **24 机位画质上限 PK + PC 端门面展示台** |
| **`mobile_64mb`（移动端上线档）** | **12K–18K tris**（Blender `Data Transfer` 保法线减面 LOD1） | `1024px` 脸/发法线 UASTC + `512px` 衣 ETC1S + `meshopt` | 精选 16–38 通道 + 精简发卡 + 湿润清漆角膜 | **≤ 8.0–9.5 MiB** | **严格死守移动端单层 64 MB 红线** |

---

## 三、24 机位同母图公平 PK 评分矩阵（对齐硬指令 #15 / #16）

> **评测机位定义（总计 24 机位）**：
> - **头颈微距环拍（8 机位）**：水平每 `45°` 一张（`0°/45°/90°/135°/180°/225°/270°/315°`），`0.65 m` 齐眼高（检查后脑发缝、耳廓、下颌折角、侧颜轮廓）；
> - **极限特写与表情态（4 机位）**：`0.38 m` 眼周角膜微距、鼻翼—人中—下颌线、`eyeBlink=1.0` 闭眼、`mouthSmile=0.8` 微笑；
> - **全身与布光切换（6 机位）**：正/背/侧全身（`2.6 m`） × 两套灯光（方案 A `3000K` 暖光 vs 侧逆强窗光，**直接验明“真重打光 vs 假贴图”**！）；
> - **动态步态连拍（3 机位）**：`Walk` 起步 / 中支撑 / 刹停急转（查穿地、扭腿、发摆）；
> - **印花换装压测（3 机位）**：正面/斜侧/袖口微距切换 **600 DPI 织物印花 & 换色槽**（**直接验明服装商业核心能力！**）。

### 100 分制公平 PK 评分表

| 评分维度 | 权重 | A 线：3DGS (`.gvrm` / `Spark`) 关注点 | B 线：3A Mesh (`cinema` / `mobile_64mb`) 关注点 | 判定胜出红线 |
|---|---:|---|---|---|
| **1. 视觉真人度（去恐怖谷/去蜡像）** | **25** | 静止正脸/微笑是否照片级自然，侧/背面是否崩糊或出现高斯飞絮（floaters） | 骨相比例、毛孔法线、Pre-Integrated SSS 柔光、湿润角膜眼神光 | `< 16/25` 淘汰 |
| **2. 发丝立体度与透明度** | **20** | 发梢逆光层次是否真实、运动时是否抖动闪烁/糊成一团 | Geometry Nodes 烘焙多层发卡 + 各向异性高光流畅度、无锯齿撕裂 | 重点对比逆光 `135°/225°` |
| **3. 动态光照响应（真 3D 关键！）** | **15** | 切换侧逆窗光/暖吊灯时，**脸部明暗与地面投影是否真实随光走**（未烘焙死光） | 3000K 阴影/鼻下软影/发丝各向异性随光实时变化 | 烘焙死光直接 `≤ 6/15` |
| **4. 600 点印花与「一模多皮」兼容** | **15** | **是否能无损热替换衣服印花、改色、切 8 槽位发型/妆容** | 原生 UV 空间 600 DPI 锐利印花、换皮零重建、零穿模 | **商业生死线**：不支持换装/印花直接 `≤ 3/15` |
| **5. 移动端 64 MB 降级可行性** | **15** | 压到移动端单层 64 MB 时（叠加 1F+店装+14 Crowd），点数削减后是否糊脸 | `mobile_64mb` 档 **≤ 9.5 MiB VRAM/Hero**，仍保顺滑脸型与眼神光 | 单人 `> 12 MiB` 严重扣分 |
| **6. PC 端实机 FPS & VRAM** | **10** | `1280×720` 下 GPU 排序帧率、显存占用、首次下载体积 | 同分辨率 Draw Call、FPS、VRAM 与首帧加载耗时 | **硬测数据入账** |

---

## 四、执行排期与风险兜底

| 阶段 | 并发任务 | 预期产出 | 耗时预估 |
|---|---|---|---|
| **T+0（母图批复后即刻）** | **GPU 6**：`/tmp/fleur-lab/lhm/` 跑 `LHM++`；<br>**GPU 7**：`/tmp/fleur-lab/blender/` 部署便携 Blender + MPFB2 | A 线 `.ply/.gvrm`；B 线单基底素体 + 发卡模板 | 30–60 分钟 |
| **T+1** | A/B 均接入隔离对比页（`Three.js r188`），固定 24 机位自动出图 | `lab-audit/track-a/`（24 PNG）+ `lab-audit/track-b/`（24 PNG × 双档） | 20–40 分钟 |
| **T+2** | `11` 号跑 FPS/VRAM，`12` 号盲测打分，输出 **「纯 3DGS / 纯 3A Mesh / 混合折中」三选一终裁报告** | 呈报老板拍板 Stage 5 正式人物生产线 | 15 分钟 |

> **兜底机制**：若 `LHM` 输出在侧背面/动态换装明显受限于 3DGS 物理短板，**不必硬撑纯 3DGS**，可取 A 线生成的真实照片级多视角图反过来作为 **B 线 3A Mesh 的面部 PBR 贴图投影参考**（“3DGS 反哺 Mesh”），实现 **100% 真人颜值 × 100% 动态光影 × 100% 600 点印花换装 × 移动端 ≤ 64 MB**！
