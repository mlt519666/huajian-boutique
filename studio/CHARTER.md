# 《人靠衣装 · FLEUR》虚拟游戏工作室章程（`rebuild/fleur-v2`）

- **分支**：`rebuild/fleur-v2`（严禁覆盖 `main`、`origin/feat/realistic-3d-m43`、`origin/slice/fleur-archviz-3d`）
- **总指挥**：主会话 Executive Producer / CTO
- **核心编制**：6 大中心 · **18 个专职独立 Conversation 岗位**（含 4 人建模铁三角 `04+05+06+17` 与升级版 **「人物建模批判小组 `12+11+17`」**）
- **协作双通道**：仓库 `studio/*.md` 持久化契约 + 跨会话 `send_message` 实时互聊对齐

---

## 十六条总指挥硬指令（全员必守）

1. **服务器暂缓（Server Deferred）**：本期不开发、不部署独立联网服务器或在线 MCP 进程。先做好纯本地权威 TypeScript 内核 `packages/shared-core`（本地持久化），仅预留清晰的 `TransportAdapter` / `McpBridgeInterface` 接口接缝。
2. **开局流畅加载（P0 生存指标）**：分阶段流式渐进加载，严禁白屏卡死。目标：首屏框架与 1F 空间壳快速可交互，角色与二级服饰分批错峰解码，移动端单层 VRAM ≤ 64 MB。
3. **脸部建模与动捕流畅度（P0 视觉指标）**：专设角色/脸部与动捕 TA（06），重点解决五官拓扑保真、下颌/颈部蒙皮不拉伸、眨眼/视线微动作与平滑对称步态过渡。
4. **对标顶级手游标杆——《和平精英》**：全员在调研与体验评审中以 **《和平精英》**（兼顾《无限暖暖》）为品质参考线：首屏流畅加载、角色展示台光影、丝滑双区触控与镜头阻尼、织物与材质质感、克制干净的 HUD 层级。
5. **前端去 AI 味、做减法**：严格执行 [AI-FREE-UI-LAW.md](AI-FREE-UI-LAW.md)，直接对标本地仓库 `D:\removeAIdesigen` 的人类裁决标准与 `skills/remove-ai-design/SKILL.md`，禁止紫蓝渐变发光、Emoji 充图标、均质圆角卡片堆砌、框中套框与 25 面板 ERP 臃肿界面。
6. **授权远程 Blender 节点 `ssh 100`**：
   - 已核验状态（2026-12-27）：`ssh 100`（`ailab` / `10.16.0.51`，免密直连成功 `SSH_EXIT=0`）配备 **8× NVIDIA A100 80GB PCIe**。
   - 当前默认 PATH 下未发现 `blender`（`NO_BLENDER`）。如需远程 Blender 烘焙、减面、修法线或出图，TA 员工（05/06）可先探测 `/opt`、`conda`、`~/bin` 或经总指挥批准安装/调用便携版 Blender；严禁打印或修改任何 SSH 私钥与系统凭证。
7. **独立「玩家体验批判官」（岗位 12）**：不写业务代码，专门以挑剔真实玩家视角在真实浏览器（Playwright/Edge）中进店走动、贴脸看脸、看衣服、看 UI、截图并做 `read_file` 肉眼审片，输出犀利批判报告并向责任部门 `send_message` 退回返工。
8. **8 阶段精细化研发流水线**：
   - `Stage 0`：建分支 `rebuild/fleur-v2`、跨分支收编精华资产、建立 `studio/` 制度与去 AI 味宪章。
   - `Stage 1`：**2026 前沿调研与竞品拆解**（12 岗独立会话并行，强制使用 `search_web` 核验 2025–2026 最新版本与实践）。
   - `Stage 2`：**跨会话辩论对齐与赛马评分冻结**（`send_message` 互聊对齐接口与减法清单，沉淀 `studio/comms/*.md`）。
   - `Stage 3`：**多方案隔离并行赛马**（三强引擎 `Three.js r188 ECS / Babylon.js 9.x / R3F v9.8.2` + 3 套去 AI 味极简 HUD 预览 + 脸部平滑去棱角/开局加载优化原型）。
   - `Stage 4`：**双裁判评测**（11 号 QA 量化跑分 + 12 号玩家体验批判官实机走店截图批判）→ **停在 Gate 2 由老板亲选胜出方案**。
   - `Stage 5`：冻结 `studio/contracts/*.md` 四大硬契约 + 搭建 `packages/shared-core`（含单测）。
   - `Stage 6`：12 岗按契约分工合成 1F 左岸静奢精品垂直切片（单文件原则 `< 400 行`）。
   - `Stage 7`：多轮「体验批判官走店截图 → 返工精修 → 自动化 QA 回归」并交付 `walkthrough.md`。
9. **2025–2026 前沿对齐铁律**：严禁凭旧记忆拍脑袋选型。所有调研与技术方案必须附 `search_web` 查证的 2025–2026 真实版本、API 变化与出处（如 Three.js `r188` WebGPU/TSL 且 `r186+` 已移除 `PCFSoftShadowMap` 须用 `PCFShadowMap`、Babylon.js `9.x`、R3F `v9.8.2`、gltf-transform/Meshopt/KTX2、实时面部微表情/SSS 与最新移动 3D 交互规范）。
10. **GitHub 成熟 Skill/MCP 仅限工作区隔离复用（严禁全局安装）**：调研发现的 GitHub 成熟开源 skill、MCP server、工具脚本或参考规范，一律下载/引入到本仓库工作区 **`.studio-vendor/`** 内使用，并在 [VENDOR-REGISTRY.md](VENDOR-REGISTRY.md) 登记来源 URL、commit/版本、原始 `LICENSE` 与用途。**绝对禁止**全局安装到 `~/.gemini`、`~/.codex`、`npm -g` 或全局 Python 环境。
11. **脸部平滑去棱角算法 + 《和平精英》步态算法对标**：
    - 脸部建模/着色禁止残留明显低模棱角：`06` 与 `04` 须对比并落地具体去棱角平滑方案（Taubin 非收缩平滑、局部面罩细分、面积/角度加权平滑法线、高到低法线烘焙传递，以及着色器端平滑法线插值 / Bent Normal / Dual-Lobe Specular / Pre-Integrated SSS）。
    - 走路/移动算法须深度对标 **《和平精英》**（Unreal 移动管线）：Orientation Warping、Stride Warping、8 向 BlendSpace、Start/Stop/Pivot 惯性、Foot Locking/IK 与转身阈值，并给出 WebGL/WebGPU 等价实现与对比表。
12. **精品衣服店美学与最佳陈列调研（真实 + 游戏竞品）**：`02`（协同 `08`/`12`）须深度拆解真实左岸静奢旗舰店（The Row、Lemaire、Totême、Celine、Aesop、Le Bon Marché、Merci Paris）及高口碑服装经营游戏（*Style Savvy*、*Fashion Dreamer*、*Clothing Store Simulator*、*Able Sisters*、*Infinity Nikki*），回答“什么是高级感美、怎么摆放最合理”，产出精确到坐标/间距/视线的 **1F 美学陈列与摆放矩阵**。
13. **人物建模专项攻坚（GitHub 成熟开源素材 + 批判小组重权强烈打分）**：
    - 人物与脸部建模是全项目最难瓶颈，严禁凑合使用粗糙或破损的旧版低模头模。
    - `06`（协同 `05`/`04`）须深挖 GitHub 上成熟、活跃、许可清晰（**仅限 CC0 / MIT / Apache-2.0 / CC-BY**，严禁 GPL/AGPL/NC/无许可）的开源人物/头部/五官/发丝/眼球/皮肤模型、VRM/glTF/ARKit Blendshape 角色资产、骨骼动作库与面部/眼球/皮肤着色器，严格隔离放入本仓库 `.studio-vendor/`（遵循硬指令 #10，严禁全局安装）。
    - 正式成立 **「人物建模批判小组」**（`12` 号主审 + `11` 号量化副审，`06` 号与 `17` 号提供解剖/拓扑/跨源图层/防穿模技术顾问），设立独立 **100 分制《人物与脸部严苛批判评分卡》**（**`< 75 分` 直接判负打回，`< 85 分` 亮黄牌预警**），并在 Stage 4 强制拍齐 6 机位贴脸特写、连续步态连拍，以及新增「多角色同框身高/图层标尺图」与「肩领/腋下/裙摆穿模特写图」，重权打分进 Gate 2 老板决策板。
14. **18 岗扩编与六大新增系统硬约束（来自 `/grill-me` 6 项终审拍板）**：
    - **人物双轨建模与跨源图层/防穿模铁律（`17`+`06`）**：淘汰卡通混搭，统一写实巴黎左岸基准；所有跨来源 GLB 必须经 `17` 归一化（`Y=0` 脚底原点、女 `1.68m`/男 `1.78m` 统一身高标尺、统一骨骼命名、统一 5 级 `renderOrder` 与 `alphaMode/depthWrite` 图层表防止发丝/玻璃/半透衣物互相穿层），并用 `ssh 100` Blender 为 Rocketbox 主角加装独立高光角膜球；同步在 `ssh 100` 验证 **MPFB2（导出 100% CC0）** 同拓扑衣下防穿模遮罩（Hide-Under-Clothing）作为自由换装终极底座。
    - **一模多皮铁律（Single Canonical Base + Skin/Texture Layering）**：Stage 5 起严禁再对异源角色一个个单独手工调法线/贴图/防穿模！统一收敛为 **1 套写实标准女基底 + 1 套标准男基底**（统一拓扑、UV、骨骼、`Y=0`、5 级 `renderOrder` 与高光角膜球），通过 **换肤/换妆/600 点矢量印花贴图切换 + 同基底模块化衣物（衣下顶点遮罩防穿模）+ Head 挂点发型槽** 批量衍生角色与穿搭，把 VRAM 与美术返工压到最低。
    - **商业化广告口与前 15 分钟快节奏（`13`+`16`）**：**100% 主动触发激励视频**（0 强制插屏、0 底部横幅），仅 4 个自然静奢纸签入口（加急补货 / 邀请名流 VIP / 日结翻倍 / 解锁限定高定印花模板），建立标准 `AdAdapter` 接口 + 本地 Mock（预留微信/抖音小游戏与 Web SDK）；新号 **2 分钟首单、5 分钟首件手绘签名款溢价、12 分钟首名店员与新陈列**。
    - **轻剧情群像 + 留存 + 1F→5F 巴黎时装周终局（`14`+`15`）**：不做 AVG 文字墙，通过 6–8 位记忆点常客 VIP（Sophia/Mei/Kenji 等）每次到店 2–3 句精致对话 + 手写委托明信片推进；留存靠每日高定委托 + VIP 好感图鉴 + 主题季橱窗；中后期解锁 2F 礼服 / 3F 沙龙 / 4F 私人订制 → **5F 巴黎时装周大秀评分与好友名店街互访**。
    - **联机流畅性与稳定性（`18`）**：单店经营 **100% 本地 0 延迟**（断网自动入 `10` 号幂等事件队列静默补账，永不弹重连转圈）；**2–4 人实时串门/协同/秀场**采用 `10–20Hz` 快照 + 客户端预测 + `100ms` Hermite/Slerp 平滑插值防瞬移 + 指数退避无感重连；异步签名印花款仅传 `<2 KB` 矢量串。Stage 5 先冻结协议契约与本地双端抖动模拟器，Stage 6 后平滑接真实服。
15. **甲方最高权重：人物脸部建模 + 走路/跑步全身姿势多机位连拍多轮精修铁律（Stage 4.5）**：
    - **24 张无损考卷 + 3 张 4×2 拼图接触表**（`1440×900` DPR 1，硬件 GPU `HG-1`）：
      - **脸部 8 机位**：`FACE_FRONT`、`FACE_3Q_LEFT`、`FACE_3Q_RIGHT`、`FACE_PROFILE_L`、`FACE_PROFILE_R`、`FACE_MACRO_EYE`、`FACE_MACRO_JAW_NECK`、`FACE_SMILE_BLINK`
      - **走路 8 机位相位**（`0.00/0.25/0.50/0.75`）：`WALK_SIDE_00/25/50/75`、`WALK_FRONT_25/75`、`WALK_BACK_25`、`WALK_3Q_50`
      - **跑步 8 机位相位**：`RUN_SIDE_00/25/50/75`、`RUN_FRONT_25/75`、`RUN_BACK_25`、`RUN_3Q_50`
    - **强制多轮迭代精修闭环**：每轮严格走「连拍 24 图 → `12+11+17` 放大挑刺开微调单 → 几何/贴图/着色器/动作精准修复 → 重拍验证」，至少 2–3 轮直到 **`≥ 85 / 100` 绿牌** 且无明显死眼、破洞、胸皮穿模、浮空陷地或别扭步态/跑姿。
16. **Gate 2 正式批复 + 双档自适应画质 + `ssh 100` 3DGS / 次世代 Mesh 双线真人 PK**：
    - **Gate 2 锁定选型**：引擎 **`three-ecs (r188)`** + UI **`08A · 左岸暖纸签`**（借 `08C` 画布十字线并修复 `390×844` 溢出、`✓` 对比度与调试文案）+ **18 岗扩编** + **8 槽位「一模多皮」**。
    - **双档自适应画质**：高配演示/PC/旗舰机走 **「极清电影档」**（允许主角 3DGS `5–15 万`高斯或次世代 Mesh `4–8 万`面 + 2K/4K 皮肤毛孔 SSS / 多层发卡）；普通手机/小游戏自动降级同基底 **「流畅手游档」**（`≤ 64 MB VRAM`、`40+ FPS`）。
    - **东方/巴黎左岸高级时尚杂志真人脸**：先产出 `01 女店长` 影棚无阴影正/侧/背参考母图经老板一眼确认颜值，再以同一母图分送 `ssh 100`（8× A100）**A 线（`LHM` 可驱动 3DGS → `Three.js r188` WebGPU/`Spark`/`gaussian-vrm`）** 与 **B 线（无头 Blender Geometry Nodes 多层发丝烘发卡 + 4K 毛孔 SSS + 物理角膜）** 进 24 机位实机 PK！

---

## 工程红线与目录规范

- **严禁复刻巨石文件**：新建核心源码文件原则上 `< 400 行`，单一职责，TypeScript `strict: true`。
- **严禁直接拷贝 `m43` 旧 JS 巨石代码**：`assets-harvested/` 仅存放精选 GLB、动画、肖像与 Blender Python 参考脚本；`studio/legacy-refs/` 仅作只读对照。
- **资产与显存预算**：移动端单层 VRAM ≤ 64 MB，桌面端 ≤ 128 MB；同屏活跃 Hero ≤ 3、Crowd ≤ 14；首屏交互时间（本地基准）目标 `< 3s`，公网分阶段目标 `< 5–8s`。
- **已收编跨分支精华资产清单**：
  - `assets-harvested/arch/`（来自 `origin/slice/fleur-archviz-3d`）：`fleur_main_shell_v3.glb` (2.11 MB), `fp_hands_v3.glb` (1.95 MB)
  - `assets-harvested/fixtures/`（来自 `origin/slice/fleur-archviz-3d`）：11 组写实店装道具 GLB
  - `assets-harvested/animations/`（来自 `origin/feat/realistic-3d-m43`）：6 组动捕动画 GLB
  - `assets-harvested/characters/`（来自 `origin/feat/realistic-3d-m43`）：`customer_female_qipao.glb` (4.5 MB), `cust_female_lod0/1.glb`, `clerk_female_lod1.glb` (10.18 MB, 待压), `cust_man_base/lod1.glb`, `cust_woman_base.glb`, `character_manifest.json`
  - `assets-harvested/garments/`（来自 `origin/feat/realistic-3d-m43`）：8 组品类精模 GLB（其中 `cat_shirt.glb` 4.78 MB、`cat_coat.glb` 3.88 MB 待重点瘦身）
  - `assets-harvested/portraits/` & `assets-harvested/blender_scripts/`
