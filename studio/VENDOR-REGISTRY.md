# 工作区隔离第三方 Skill / MCP / 工具登记表（`.studio-vendor/`）

> **铁律（硬指令 #10）**：所有从 GitHub 引用的开源 skill、MCP、脚本包或规范模板，**只能**存放在本仓库 `E:\huajian-boutique\.studio-vendor\<category>\<name>\` 内，保留原始 `LICENSE` 文件并在此表登记。**严禁**全局安装到 `~/.gemini`、`~/.codex`、`npm -g` 或全局 Python 环境。

| ID | 类别 (`skill`/`mcp`/`tool`/`ref`) | 名称 | 来源 GitHub URL | 版本 / Commit | 许可证 | 本地路径 (`.studio-vendor/...`) | 推荐部门 | 采用状态 | 备注 / 审核结论 |
| :---: | :---: | :--- | :--- | :--- | :---: | :--- | :---: | :---: | :--- |
| V-05-1 | `tool` | `donmccurdy/glTF-Transform` | `https://github.com/donmccurdy/glTF-Transform` | `v4.5.x` | MIT | `.studio-vendor/tools/gltf-transform/` | `05` | 提名待入库 | 本机 Node `v24.14.0` 隔离执行 `dedup → weld → simplify → join → meshopt → ktx2` |
| V-05-2 | `tool` | `zeux/meshoptimizer` (`gltfpack` + wasm) | `https://github.com/zeux/meshoptimizer` | `v1.3` | MIT | `.studio-vendor/tools/meshoptimizer/` | `05` | 提名待入库 | 便携二进制 + `meshopt_decoder.wasm`，可兼用于 `ssh 100` 无头批处理与固定解码器 |
| V-05-3 | `tool` | `KhronosGroup/KTX-Software` (`ktx`/`toktx`) | `https://github.com/KhronosGroup/KTX-Software` | `v4.4.x` (对齐 v4) | Apache-2.0* | `.studio-vendor/tools/ktx-software/` | `05` | 提名待入库 | *留意 `lib/etcdec.cxx` 特定许可例外；ETC1S/UASTC+Zstd 显存压缩硬前置；锁 `v4.4.x` 防 v5 CLI 变更 |
| V-05-4 | `skill` | `Andndre/glb-optimizer` | `https://github.com/Andndre/glb-optimizer` | latest | MIT | `.studio-vendor/skills/glb-optimizer/` | `05` | 备选 | Agent Skill + `@gltf-transform`/Blender headless CLI 模板 |
| V-05-5 | `mcp` | `GeoLibra/3d-asset-processing-mcp` | `https://github.com/GeoLibra/3d-asset-processing-mcp` | latest | MIT | `.studio-vendor/mcps/3d-asset-processing-mcp/` | `05` | 备选 | GLB 体检校验与压缩 MCP 参考实现 |
| V-05-6 | `tool` | `mrxz/vrm-transform` | `https://github.com/mrxz/vrm-transform` | latest | MIT | `.studio-vendor/tools/vrm-transform/` | `05`,`06` | 备选 | 保留 VRM 1.0 `VRMC_vrm`/表情索引专用（若直接转写实 GLB 则不用） |
| V-10-1 | `tool` | `open-circle/valibot` (+ `@valibot/to-json-schema`) | `https://github.com/open-circle/valibot` | `v1` | MIT | `.studio-vendor/tools/valibot/` (or local npm) | `10` | 提名待入库 | Standard Schema v1，单源守卫 Command/Event，直出 JSON Schema 预留 MCP 接缝 |
| V-10-2 | `tool` | `dubzzz/fast-check` (+ `@fast-check/vitest`) | `https://github.com/dubzzz/fast-check` | latest | MIT | `.studio-vendor/tools/fast-check/` (or local npm) | `10` | 提名待入库 | 属性测试机械化验证 8 条经济/库存硬不变式 |
| V-10-3 | `tool` | `dumbmatter/fakeIndexedDB` | `https://github.com/dumbmatter/fakeIndexedDB` | latest | Apache-2.0 | local devDep | `10` | 备选 | Node 环境无浏览器单测 Dexie v4 |
| V-12-1 | `mcp` | `microsoft/playwright-mcp` | `https://github.com/microsoft/playwright-mcp` | latest | Apache-2.0 | `.studio-vendor/mcps/playwright-mcp/` | `12` | 提名待入库 | DOM/A11y 检查 + 双端安全区走查，配合原生截图对比 |
| V-12-2 | `mcp` | `executeautomation/mcp-playwright` | `https://github.com/executeautomation/mcp-playwright` | latest | MIT | `.studio-vendor/mcps/mcp-playwright/` | `12` | 备选 | 与 `microsoft/playwright-mcp` 功能重叠，二选一即可 |
| V-12-3 | `mcp` | `DmitriyGolub/threejs-devtools-mcp` | `https://github.com/DmitriyGolub/threejs-devtools-mcp` | latest | MIT | `.studio-vendor/mcps/threejs-devtools-mcp/` | `03`,`12` | 提名待入库 | 场景树/包围盒/材质/灯光实时检查与微调，严禁混入生产构建 |
| V-08-1 | `skill` | `pbakaus/impeccable` | `https://github.com/pbakaus/impeccable` | `a80f0468` | Apache-2.0 | `.studio-vendor/skills/impeccable/` | `08`,`12` | 已入库 | Anti-AI-Slop 审查清单（`shape/critique/audit/polish/distill`），互补 `D:\removeAIdesigen` |
| V-08-2 | `skill` | `Nutlope/hallmark` | `https://github.com/Nutlope/hallmark` | `04977e15` | MIT | `.studio-vendor/skills/hallmark/` | `08`,`11` | 已入库 | 16 条不可豁免底线 + `sloplint.mjs` 自动化静态扫描，可接 CI/QA |
| V-08-3 | `tool` | `phosphor-icons/core` | `https://github.com/phosphor-icons/core` | `2b75f3ad` | MIT | `.studio-vendor/tools/phosphor-icons/` | `08` | 已入库 | 零运行时纯 SVG 6 字重源（`08A` thin/light、`08B` duotone、`08C` regular），彻底根除 Emoji |
| V-08-4 | `ref` | `emilkowalski/vaul` | `https://github.com/emilkowalski/vaul` | latest | MIT | `.studio-vendor/refs/vaul/` | `08` | 提名待入库 | 9:16 移动端原生抽屉阻尼与 snap points 参考/组件 |
| V-03-1 | `skill` | `CloudAI-X/threejs-skills` | `https://github.com/CloudAI-X/threejs-skills` | `9dd1234d` | MIT | `.studio-vendor/skills/threejs-skills/` | `03` | 已入库 | 针对 Three.js `r188+` WebGPU/TSL 节点管线，纠偏旧 ShaderMaterial 写法 |
| V-03-2 | `skill` | `Curiosity-Ai-BV/Babylonjs-Skill` | `https://github.com/Curiosity-Ai-BV/Babylonjs-Skill` | `892b375a` | 无根 LICENSE（只读） | `.studio-vendor/skills/babylonjs-skill/` | `03` | 已入库（只读参考） | 核查无根 `LICENSE` 文件，仅作只读规范参考，禁止拷码 |
| V-03-3 | `skill` | `EnzeD/r3f-skills` | `https://github.com/EnzeD/r3f-skills` | `4a11805f` | 无根 LICENSE（只读） | `.studio-vendor/skills/r3f-skills/` | `03` | 已入库（只读参考） | 核查无根 `LICENSE` 文件，仅作只读规范参考，禁止拷码 |
| V-03-4 | `mcp` | `pandaGaume/mcp-for-babylon` | `https://github.com/pandaGaume/mcp-for-babylon` | latest | Apache-2.0 | `.studio-vendor/mcps/mcp-for-babylon/` | `03` | 备选 | Babylon 赛道实时调参 MCP |
| V-03-X | `skill` | `dgreenheck/webgpu-claude-skill` | `https://github.com/dgreenheck/webgpu-claude-skill` | - | 无 LICENSE | **不入库** | `03` | 驳回（许可缺失） | 仓库无独立 License，按门禁 #2 仅排除 |
| V-11-1 | `tool` | `greggman/webgl-memory` (+ `webgpu-memory`) | `https://github.com/greggman/webgl-memory` | `79088c36` | MIT | `.studio-vendor/tools/webgl-memory/` | `11` | 已入库 | `addInitScript` 精确统计 buffer/texture/renderbuffer 字节数与泄漏 |
| V-11-2 | `tool` | `mapbox/pixelmatch` | `https://github.com/mapbox/pixelmatch` | `v8.x` | ISC | `.studio-vendor/tools/pixelmatch/` (or devDep) | `11`,`12` | 提名待入库 | v8 OKLab + HyAB 感知色差，降低固定 8 机位回归假阳性 |
| V-01-1 | `skill` | `DY-2026/GameDesignOS` | `https://github.com/DY-2026/GameDesignOS` | latest | MIT | `.studio-vendor/skills/game-design-os/` | `01` | 提名待入库 | Contract Layer + JSON Schema 提案与决策/证据/Gate 台账模板 |
| V-01-2 | `skill` | `gamedev-skills/awesome-gamedev-agent-skills` | `https://github.com/gamedev-skills/awesome-gamedev-agent-skills` | latest | Apache-2.0 | `.studio-vendor/skills/awesome-gamedev-agent-skills/` | `01`,`03` | 提名待入库 | 82 个多引擎 skill 只读参考（严禁 `npx skills add` 全局安装） |
| V-01-3 | `ref` | `Adiezc/questless` | `https://github.com/Adiezc/questless` | latest | MIT | `.studio-vendor/refs/questless/` | `01` | 备选 | 确定性经济与因果链任务引擎，供单日补货/需求离线数值压测参考 |
| V-06-1 | `tool` | `upf-gti/retargeting-threejs` | `https://github.com/upf-gti/retargeting-threejs` | latest | Apache-2.0 | `.studio-vendor/tools/retargeting-threejs/` | `06` | 提名待入库 | Three.js 跨 Rest Pose 人形骨骼重定向 |
| V-06-2 | `tool` | `mikedh/trimesh` | `https://github.com/mikedh/trimesh` | latest | MIT | `.studio-vendor/tools/trimesh/` (venv) | `06` | 提名待入库 | Python 网格平滑/焊缝/二面角检测（本地已装 numpy/scipy） |
| V-06-X1 | `tool` | `cnr-isti-vclab/PyMeshLab` | - | - | GPLv3 | **不入库** | `06` | 驳回（GPLv3） | 强传染许可风险，改用 MIT `trimesh` + 离线无头 Blender 脚本 |
| V-06-X2 | `mcp` | `ahujasid/mcp-for-blender` | - | - | GPL | **不入库** | `06` | 驳回（GPL/常驻MCP） | 违背许可门禁与硬指令 #1，改用无头 `--background --python` 脚本 |
| V-02-1 | `ref` | `charmlinn/blueprint3d-modern` | `https://github.com/charmlinn/blueprint3d-modern` | latest | MIT | `.studio-vendor/refs/blueprint3d-modern/` | `02` | 提名待入库 | 现代 TS + Three.js (`r181+`) 室内布局与射线分类过滤 |
| V-02-2 | `ref` | `hazhirrashidi/floorplan-3d` | `https://github.com/hazhirrashidi/floorplan-3d` | latest | MIT | `.studio-vendor/refs/floorplan-3d/` | `02` | 备选 | 离线纯本地 2D→3D 同步与第一人称漫游参考 |
| V-02-X | `ref` | `img2threejs/plugin-interior` | `https://github.com/img2threejs/plugin-interior` | - | 限制商用 1.0 | **不入库** | `02` | 驳回（商用限制） | 许可受限，仅阅读思路不拷贝源码 |
| V-07-1 | `tool` | `yomotsu/camera-controls` | `https://github.com/yomotsu/camera-controls` | `3.1.2` | MIT | `.studio-vendor/tools/camera-controls/` (or devDep) | `07` | 提名待入库 | 临界阻尼球面轨道、平滑推拉与防穿透 |
| V-07-2 | `tool` | `yoannmoinet/nipplejs` | `https://github.com/yoannmoinet/nipplejs` | `1.0.4` | MIT | `.studio-vendor/tools/nipplejs/` (or devDep) | `07` | 提名待入库 | 移动端动态虚拟摇杆（对齐《和平精英》左区） |
| V-07-3 | `tool` | `gkjohnson/three-mesh-bvh` | `https://github.com/gkjohnson/three-mesh-bvh` | latest | MIT | `.studio-vendor/tools/three-mesh-bvh/` | `07` | 提名待入库 | 高速射线拾取与胶囊体防穿墙碰撞 |
| V-07-4 | `ref` | `pmndrs/ecctrl` | `https://github.com/pmndrs/ecctrl` | `2.0.2` | MIT | `.studio-vendor/refs/ecctrl/` | `07` | 备选 | R3F 赛道角色控制器参考 |
| V-07-5 | `tool` | `isaac-mason/recast-navigation-js` | `https://github.com/isaac-mason/recast-navigation-js` | latest | MIT | `.studio-vendor/tools/recast-navigation-js/` | `07` | 备选（多楼层升级） | 2F–5F 复杂导航网格备选（1F 平地优先用 `WalkableGrid 0.25m` A*） |
| V-07-6 | `ref` | `PabloMesquida/three-procedural-locomotion` | `https://github.com/PabloMesquida/three-procedural-locomotion` | latest | MIT | `.studio-vendor/refs/three-procedural-locomotion/` | `07`,`06` | 备选参考 | 早期轻量化（~23★），仅参考程序化思路，主线仍走动捕+Inertialization+2-Bone Foot IK |
| V-09-1 | `ref` | `eakbulut/foley` | `https://github.com/eakbulut/foley` | latest | MIT | `.studio-vendor/refs/foley/` | `09` | 提名待入库 | 零文件实时 Web Audio 拟音与 humanization 结构参考 |
| V-09-2 | `ref` | `maximilianfeix/plinkfx` | `https://github.com/maximilianfeix/plinkfx` | latest | MIT/CC0 | `.studio-vendor/refs/plinkfx/` | `09` | 备选 | 参数即资产配方引擎参考（仅取架构） |
| V-09-3 | `ref` | `KilledByAPixel/ZzFX` | `https://github.com/KilledByAPixel/ZzFX` | latest | MIT | `.studio-vendor/refs/zzfx/` | `09` | 备选 | `<1 KB` 紧凑参数合成参考 |
| V-04-1 | `tool` | `techinz/blender-batch-lightmap-baker` | `https://github.com/techinz/blender-batch-lightmap-baker` | latest | MIT | `.studio-vendor/tools/blender-batch-lightmap-baker/` | `04` | 提名待入库 | 离线 Blender 批量光照贴图烘焙脚本 |
| V-04-2 | `ref` | `gkjohnson/three-gpu-pathtracer` | `https://github.com/gkjohnson/three-gpu-pathtracer` | latest | MIT | `.studio-vendor/refs/three-gpu-pathtracer/` | `04` | 备选 | 离线对照光影标尺（不入运行时） |
| V-04-3 | `tool` | `N8python/n8ao` | `https://github.com/N8python/n8ao` | latest | CC0-1.0 | `.studio-vendor/tools/n8ao/` | `04` | 备选 | 高质量 AO 参考（增强模式用） |
| V-04-4 | `tool` | `creategamecharacters/threejs-hair-shader` | `https://github.com/creategamecharacters/threejs-hair-shader` | `f0d6cf0d` | MIT | `.studio-vendor/tools/threejs-hair-shader/` | `04`,`06` | 已入库 | Three.js WebGL+WebGPU 发丝卡片双 Pass 着色器（#13 人物配对） |
| V-04-5 | `ref` | `zulubo/EyeShader` | `https://github.com/zulubo/EyeShader` | `f5e4a63e` | MIT | `.studio-vendor/refs/eye-shader/` | `04`,`06` | 已入库 | 角膜 Snell 折射 + 虹膜视差蓝本（#13 人物配对） |
| V-04-6 | `tool` | `farazzshaikh/THREE-CustomShaderMaterial` | `https://github.com/farazzshaikh/THREE-CustomShaderMaterial` | latest | MIT | `.studio-vendor/tools/three-csm/` | `04` | 备选 | WebGL2 兼容注入备选 |
| V-04-X | `tool` | `patriciogonzalezvivo/lygia` | `https://github.com/patriciogonzalezvivo/lygia` | - | Prosperity/Patron | **不入库** | `04` | 驳回（非宽松商用许可） | 商用需赞助，按门禁 #2 排除 |
| V-06c-1 | `asset` | `memoriesrohit/avatar-studio` (Rocketbox+52 ARKit) | `https://github.com/memoriesrohit/avatar-studio` | `2fd9ec82` | MIT | `.studio-vendor/assets/avatar-studio/` | `06`,`05` | 已入库 | **#13 Top 1** 20 个写实人物 GLB + 配套 `.jpg` 肖像（含 `sophia_formal`/`mei_casual`/`kenji_formal`） |
| V-06c-2 | `asset` | `ffunch/vrm-avatar-maker` | `https://github.com/ffunch/vrm-avatar-maker` | `1435345c` | MIT/CC0 | `.studio-vendor/assets/vrm-avatar-maker/` | `06`,`05` | 已入库 | **#13 Top 2** 非动漫写实 VRM 1.0/GLB 生成器与资产（100% CC0 资产） |
| V-06c-3 | `asset` | `c-frame/valid-avatars-glb` | `https://github.com/c-frame/valid-avatars-glb` | `c4719df7` | MIT | `.studio-vendor/assets/valid-avatars-glb/` | `06`,`05` | 已入库 | **#13 Top 3** 210 个现成都市 GLB（严控同屏 ≤ 5–6 唯一模板） |
| V-06c-4 | `asset` | `microsoft/Microsoft-Rocketbox` | `https://github.com/microsoft/Microsoft-Rocketbox` | latest | MIT | `.studio-vendor/assets/rocketbox/` (按需稀疏) | `06` | 备选 | Rocketbox 原始母库（体量大，仅按需取用） |
| V-06c-5 | `asset` | `arturwyroslak/face-to-blendshape-3d` | `https://github.com/arturwyroslak/face-to-blendshape-3d` | latest | MIT | `.studio-vendor/assets/face-to-blendshape-3d/` | `06` | 备选 | 52 ARKit `head.glb` 校准头参考 |
| V-06c-6 | `asset` | Quaternius *Universal Animation Library* | （待 `06`/`05` 校验镜像 URL） | - | CC0-1.0 | `.studio-vendor/assets/quaternius-ual/` | `06` | 提名待核URL | 补齐 8 向移动/原地循环 |
| V-06c-7 | `tool` | `boytchev/tsl-textures` | `https://github.com/boytchev/tsl-textures` | latest | MIT | `.studio-vendor/tools/tsl-textures/` | `04`,`06` | 备选 | Three.js TSL 程序化纹理参考 |
| V-06c-X | `asset` | `readyplayerme/animation-library` / `Bandai-Namco` / `Seed-san` / `BrainStem` / `AvatarSample` / `Xbot` | - | - | 非宽松/受限 | **不入库** | `06` | 驳回（许可受限） | 商用或外部条款受限，严禁入库 |
| V-13-1 | `ref` | `soonfx-engine/core` | `https://github.com/soonfx-engine/core` | latest | Apache-2.0 | `.studio-vendor/refs/soonfx-core/` | `13` | 备选 | 数值公式/经济曲线参考 |
| V-13-2 | `ref` | `berkecuhadar/ludograph` | `https://github.com/berkecuhadar/ludograph` | latest | MIT | `.studio-vendor/refs/ludograph/` | `13` | 备选 | 数值依赖图仿真参考 |
| V-14-1 | `ref` | `statelyai/xstate` | `https://github.com/statelyai/xstate` | latest | MIT | `.studio-vendor/refs/xstate/` | `14` | 备选 | 状态转移语义参考（不替换 Decider） |
| V-14-2 | `ref` | `graphology/graphology` | `https://github.com/graphology/graphology` | latest | MIT | `.studio-vendor/refs/graphology/` | `14` | 备选 | 离线楼层解锁 DAG 拓扑校验参考 |
| V-16-1 | `ref` | `wechat-miniprogram/minigame-api-typings` | `https://github.com/wechat-miniprogram/minigame-api-typings` | latest | MIT | `.studio-vendor/refs/minigame-api-typings/` | `16` | 提名待入库 | 微信 `wx.createRewardedVideoAd` 官方 TS 类型 |
| V-16-2 | `ref` | `azerion/h5-platform-wrapper` | `https://github.com/azerion/h5-platform-wrapper` | latest | MIT | `.studio-vendor/refs/h5-platform-wrapper/` | `16` | 备选 | H5 激励视频 `AdAdapter` 封装参考 |
| V-18-1 | `tool` | `kriszyp/msgpackr` | `https://github.com/kriszyp/msgpackr` | latest | MIT | `.studio-vendor/tools/msgpackr/` | `18` | 提名待入库 | L1/重连包 ~10.4 KB gzip 二进制序列化 |
| V-18-2 | `ref` | `colyseus/colyseus` | `https://github.com/colyseus/colyseus` | `0.16/0.17` | MIT | `.studio-vendor/refs/colyseus/` | `18` | 备选 | Stage 6+ 国区/小游戏低 RTT 房间同步参考 |
| V-18-3 | `ref` | `timostamm/protobuf-ts` | `https://github.com/timostamm/protobuf-ts` | latest | Apache-2.0 | `.studio-vendor/refs/protobuf-ts/` | `18` | 备选 | 备选强类型序列化 |
| V-17-1 | `tool` | `KhronosGroup/glTF-Validator` | `https://github.com/KhronosGroup/glTF-Validator` | latest | Apache-2.0 | `.studio-vendor/tools/gltf-validator/` | `17`,`05` | 提名待入库 | CI 自动校验 GLB 结构/贴图/accessor 越界与材质规范 |
| V-17-2 | `tool` | `aigc3d/LHM` | `https://github.com/aigc3d/LHM` | latest | Apache-2.0* | 远程 `/tmp/fleur-lab/track-a/`（严禁入本仓） | `17`,`06`,`04` | 实验室评估中 | Track A（GPU 6）可驱动 3DGS 人体；*注意：源码/权重 Apache-2.0，但底层依赖 **SMPL-X**（商用须单独核查 Max Planck 许可） |
| V-17-3 | `tool` | `aigc3d/LAM` | `https://github.com/aigc3d/LAM` | latest | Apache-2.0* | 远程 `/tmp/fleur-lab/`（严禁入本仓） | `17`,`06` | 备选（Track A） | 头部高斯驱动备选；*同样受底层 **FLAME** 模型许可约束，商用前须单独核验 |
| V-17-4 | `tool` | `Blender 4.2 LTS` (Portable Linux) | `https://www.blender.org/download/lts/` | `4.2 LTS` | GPL-2.0+（仅离线工具） | 远程 `/tmp/fleur-lab/blender/`（严禁入运行时） | `17`,`06`,`04` | 实验室评估中 | Track B（GPU 7）无头离线建模/烘焙/Geometry Nodes；导出资产归作者所有，工具本身绝不打包 |
| V-17-5 | `tool` | `makehumancommunity/mpfb2` | `https://github.com/makehumancommunity/mpfb2` | latest | GPL（插件）/ **CC0 1.0（导出资产）** | 远程 `/tmp/fleur-lab/blender/`（仅离线调用） | `17`,`06` | 实验室评估中 | Track B 同拓扑模块化基底与 Hide-Under-Clothing 遮罩；依据 `LICENSE.ASSETS.md` 仅提交导出 `.glb`（CC0 1.0） |
| V-17-6 | `tool` | `sparkjsdev/spark` (`@sparkjsdev/spark`) | `https://github.com/sparkjsdev/spark` | latest | MIT | `.studio-vendor/tools/spark/`（或按需 local dep） | `03`,`04`,`17` | 备选 | Three.js WebGL2/WebGPU 3DGS 回放备选（支持 `.ply/.spz/.splat` 与蒙皮驱动） |
| V-17-7 | `tool` | `naruya/gaussian-vrm` | `https://github.com/naruya/gaussian-vrm` | latest | MIT（**仅源码**） | `.studio-vendor/refs/gaussian-vrm/` | `03`,`06`,`17` | 备选（严禁拷资产） | `.gvrm` Web 端骨骼驱动高斯参考；**严禁使用仓内 `./assets/` 研究资产** |

## 提名人选审核四条门禁
1. **真实存在且活跃**：附 `search_web` 核验的 GitHub URL，避免死链或 hallucinated 仓库。
2. **许可合规**：MIT / Apache-2.0 / BSD / CC0 优先；GPL/AGPL 或无 License 仅作设计参考，不拷贝源码。
3. **无全局污染**：不依赖全局安装；如需运行脚本，必须可在 `.studio-vendor/` 或项目 local `devDependencies` 中独立执行。
4. **净收益明确**：能直接缩短 Stage 2.5–6 周期或显著提升品质（例如 glTF 压缩、法线平滑、Three.js/Babylon/R3F 最佳实践、Web 自动化截图、UI 去 AI 味规则），拒绝为凑数而搬运。
