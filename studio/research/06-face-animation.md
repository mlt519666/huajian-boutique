# 06 号岗 · 脸部建模流畅度与动捕 TA 调研与资产诊断报告（Stage 1）

> **岗位**：脸部建模流畅度与动捕 TA（P0 视觉指标负责人）  
> **阶段**：Stage 1（角色与面部资产深度体检 + 2025–2026 前沿方案查证）  
> **红线声明**：本次只输出本文档，未修改任何 `.glb`、图片或业务代码。所有字节数、顶点/三角面、骨骼、Morph Target 与纹理尺寸均通过只读解析二进制 GLB 头实测得到。

---

## 一、执行摘要：一句话看清当前最大危机

当前 `assets-harvested/characters/` **并非同一套美术管线的资产**，而是**三套互不兼容的血统**混装在一起（Avaturn 扫描风 / Ready Player Me 卡通写实风 / 自研 Huajian Style-A v2 素瓷雕像），再叠加上 4 张**极度写实的 AI 摄影感 2D 半身肖像**，造成三个致命问题：

1. **严重的“买家秀 vs 卖家秀”与跨角色割裂**：肖像是电影级摄影毛孔与自然发丝，进店 3D 却是无切线空间、无脸部法线、粗糙度发灰或 `192×192` 糊脸的混合体。
2. **包体与显存双双失控且高度错配**：`clerk_female_lod1.glb` 高达 **10.18 MB**，其中 **7.99 MB（78.5%）** 是未压缩的 72 通道 Morph Target 浮点差值，而脸部贴图反而被压成 **192×192 像素马赛克**；未压缩原版 `customer_female_qipao.glb` 仅 1 个角色就占用约 **55.3 MB 估算 VRAM**，几乎一口气吃光移动端单层 **64 MB** 红线。
3. **素瓷人物“零生命感 + 减面硬折角 + 动作断联”**：`cust_*_base.glb` 全部为 **0 Morph Target、0 眼球骨、0 下颌骨**，且骨骼命名（`pelvis/neck_01/head`）与独立动捕库（`Hips/Neck/Head`）完全脱节。

---

## 二、真实资产二进制体检表（实测数据）

### 2.1 角色模型全量体检（`assets-harvested/characters/`）

| 文件 | 大小 | 血统 / Generator | 三角面 / 顶点 | 字节拆解（JSON / 贴图 / Morph / 几何+骨+动） | 估算 VRAM | 骨骼数 / 脸颈骨 | Morph 数量（头部） | 关键隐患 |
|---|---:|---|---:|---|---:|---|---:|---|
| `clerk_female_lod1.glb` | **10.18 MB** | `Avaturn.me \| Blender` | 31,181 / 24,584 | 156 KB / 0.49 MB / **7.99 MB** / 1.55 MB | 6.7 MB | 54 / `Neck, Head, LeftEye, RightEye` | **72**（全网格合计 187 组） | 标称 LOD1 却有 **3.1 万面**；贴图被压到 **192×192 / 384×384**；无扩展压缩；`Head` 误设 `alphaMode=MASK`；**无 TANGENT (`T=0/11`)** |
| `customer_female_qipao.glb` | **4.50 MB** | `Ready Player Me` | 13,317 / 8,026 | 101 KB / 1.86 MB / 2.05 MB / 0.49 MB | **55.3 MB** | 67 / `Neck, Head, HeadTop_End, LeftEye, RightEye` | **72**（4 网格重复 288 组） | **VRAM 爆炸**（多张 1024px 索引色 PNG `mode=P`）；`Wolf3D_Skin` / `Eye` **无 Normal、无 MR 贴图**，眼粗糙度 `1.00`；带 `Wolf3D_Glasses` 与肖像不符；**`T=0/10`** |
| `cust_female_lod0.glb` | **2.96 MB** | `Ready Player Me` | **13,317 / 8,026** | 101 KB / 0.32 MB / 2.05 MB / 0.49 MB | 13.3 MB | 67 / 同上 | 72（4 网格共 288 组） | 与 `customer_female_qipao` 几何完全一致，仅贴图降为 768/256px；**皮肤/眼无 Normal**；**`T=0/10`** |
| `cust_female_lod1.glb` | **2.74 MB** | `Ready Player Me` | **13,317 / 8,026** | — | 4.8 MB | 67 / 同上 | 72（未减） | **伪 LOD1**：几何面数与 LOD0 **完全相同（0 减面）**，仅贴图降到 384/192px；2.74 MB 里超过 2 MB 仍是未压缩 Morph |
| `cust_woman_base.glb` | **2.23 MB** | `Huajian Style-A v2` | **41,412 / 24,999** | 51 KB / 0.57 MB / 0.00 MB / 1.61 MB | 12.3 MB | 53 / **`neck_01, head`** | **0** | 单角色 **4.1 万面**（`Body` 占 22,196 面，`HairCards` 6,944 面）；**无眼骨/无下颌骨/无 Morph**；**皮肤无法线贴图 (`n=0`)**；骨骼命名与动捕库不兼容；内置 `Idle/Walk` |
| `cust_man_base.glb` | **1.76 MB** | `Huajian Style-A v2` | 30,240 / 17,616 | — | 12.3 MB | 53 / **`neck_01, head`** | **0** | 无 Morph/眼骨/下颌骨；皮肤无法线 (`n=0`)；**`T=0/13`**；内置 `Idle/Walk` |
| `cust_man_base_lod1.glb` | **0.92 MB** | `Huajian Style-A v2` | 8,790 / 5,777 | 52 KB / 0.47 MB / 0.00 MB / 0.40 MB | **11.0 MB** | 53 / **`neck_01, head`** | **0** | `build_char_lods.py` 对全身/面部统一跑无保护 `DECIMATE(ratio=0.28)`（Body: 14,964→4,189 面），**未做 Data Transfer 法线投射**；且 LOD1 仍带 768px 皮肤图，**VRAM 仅比 LOD0 省 1.3 MB** |

> **全局共性红灯**：
> - **100% 角色 GLB 缺少 MikkTSpace `TANGENT` 属性（`T=0`）**，所有法线贴图依赖引擎实时用 `dFdx/dFdy` 推算，在移动端极易出现接缝、暗边与面部高光闪烁。
> - **100% 角色 GLB `exts=[]`**，未使用 `EXT_meshopt_compression`、`KHR_texture_basisu`（KTX2）或稀疏 Morph 访问器。
> - **`clerk_female_lod1.glb` 与 `cust_female_lod0.glb` 的 `Head` 网格实际均含完整 ARKit 关键通道**（`eyeBlinkLeft/Right`、`eyesClosed`、`eyeLook*`、`browInnerUp/Down*`、`jawOpen/Forward/Left/Right`、`mouthSmileLeft/Right`、`cheekSquintLeft/Right`），只是 **2.05–7.99 MB 的冗余 Morph 未做稀疏化且甚至挂在了只有 100–206 面的眼球/牙齿上**！

### 2.2 独立动捕库体检（`assets-harvested/animations/`）

全部由 `FBX2glTF v0.9.7` 导出，纯骨骼无网格（合计仅 ~0.98 MB），**统一使用 Mixamo 命名（`Hips, Neck, Head`）**：

| 文件 | 大小 | Clip 名称 | 通道数 | 时长 | 与各角色的兼容性 |
|---|---:|---|---:|---:|---|
| `idle.glb` | 0.38 MB | `F_Standing_Idle_001` | 59 | 16.21s | Avaturn / RPM 直连；**Style-A (`pelvis/neck_01/head`) 需重定向映射** |
| `browse.glb` | 0.11 MB | `F_Standing_Idle_Variations_001` | 59 | 3.54s | 同上 |
| `talk.glb` | 0.26 MB | `F_Talking_Variations_001` | 62 | 9.75s | 同上 |
| `walk_female.glb` | 0.11 MB | `F_Walk_002` | 63 | 3.12s | 同上（**女步态，需与男步态/循环相位对齐**） |
| `walk_male.glb` | 0.07 MB | `M_Walk_001` | 53 | 1.92s | 同上（**通道少 10 根，切换时注意手指/脊柱末梢残留**） |
| `run.glb` | 0.05 MB | `F_Run_001` | 63 | 0.58s | 同上 |

### 2.3 现有管线脚本审计发现的关键缺陷

- `assets-harvested/blender_scripts/gen_face_textures.py`：仅用 PIL 2D 椭圆/圆弧画出 512×512 的 2×2 四表情图集（`happy / excited / curious / annoyed`），完全是平面贴画，没有法线、眼球曲率或眼睑遮挡层。
- `assets-harvested/blender_scripts/character_pipeline/build_char_lods.py`：使用 `DECIMATE (COLLAPSE)` 粗暴减面（`ratio=0.28` / `0.14`），**没有对人脸下颌/眼眶做顶点组保护，也没有在减面后用 `Data Transfer` 投射高模法线**；且导出后没有写 `TANGENT`。
- `assets-harvested/blender_scripts/character_pipeline/compress_external_glb_textures.py`：只缩放了嵌入图片，**完全没碰占比 69–78% 的 Morph Target 浮点 buffer**，也没把索引色 PNG 转为 KTX2 或合并冗余通道——直接导致 `clerk_female_lod1.glb` 贴图糊成 `192×192` 却依然有 **10.18 MB**！

---

## 三、目检 4 张特写肖像 WebP 真实质感批判（`read_file` 亲验）

已逐一以 `MediaResolution=high` 肉眼检视 `assets-harvested/portraits/` 全部 4 张 WebP：

1. **`clerk_female_closeup.webp`（49 KB，女店长）**
   - **观感**：米灰亚麻西装、墨绿丝巾与暖调柔光质感极好，构图最接近左岸静奢调性。
   - **真实破绽**：① **视线偏离玩家**（向右下方约 15° 看，收银/对话弹窗时缺乏“迎宾直视交流感”）；② 右耳后低发髻边缘有一条浅米色**悬浮碎带/AI 伪影**，像耳后夹着半根剪断的发圈或错位肩带；③ 皮肤带细腻真实毛孔与鼻尖柔高光，与店内 3D 模型（无论是 RPM 卡通脸还是 Style-A 哑光素瓷）形成极强的**材质断层**。
2. **`clerk_male_closeup.webp`（39 KB，男理货师）**
   - **观感**：正视镜头、五官端正，焦糖棕毛呢马甲质感扎实。
   - **真实破绽**：① **手盒接触与下颌光影偏硬**：双手托纸盒拇指与盒体交界处阴影偏平、手指呈微微悬浮握姿；下颌至颈部有一道较硬的明暗分界，缺乏柔和反弹光；② 带有明显的欧美胡茬与摄影级皮肤纹理，与 `cust_man_base.glb`（光滑无胡茬亚洲/通用素瓷男模）**完全不像同一个人**；③ 仅单张正面“定格凝视”，无眨眼/微表情变体。
3. **`customer_closeup.webp`（39 KB，旗袍 VIP 女客）**
   - **观感**：桃香槟暗纹提花缎面光泽漂亮，整体气质优雅。
   - **真实破绽**：① **最严重的身份/资产穿帮**：肖像是无眼镜、长卷发、摄影写实脸，而 `character_manifest.json` 指向的 `customer_female_qipao.glb` / `cust_female_lod0.glb` 却是 **Ready Player Me 风格化角色且带着 `Wolf3D_Glasses` 眼镜网格**；② 右手悬停在腰腹前方、与缎面之间缺乏自然贴合与压褶，左下角提包手柄被画框生硬切断；③ 强左侧窗光与其他肖像的布光方向不统一。
4. **`customer_vip_alt.webp`（91 KB，短发波波头顾客）**
   - **观感**：文件体积是前 3 张的 **~2 倍**；构图讨喜、色彩暖甜。
   - **真实破绽**：① **画风严重漂移**：偏“AI 半插画精修娃娃感”（大眼睛强高光点、磨皮过重的粉腮红、发丝轮廓过于锐利发光），与前三张偏写实商业摄影的肖像不在同一套美术宇宙；② 抬起的右手呈“空手虚捏”的典型 AI 失真姿态，与挂在手腕的牛皮纸袋提手完全脱离物理关系；③ **4 张肖像的焦段、主光方向、皮肤质感和年龄气质完全未统一**。

> **核心结论**：这 4 张肖像本身适合做**美术方向参考图 / Moodboard**，但如果直接作为 3D 弹窗特写框（`portrait-closeup`），一旦玩家同时看到贴脸 3D 模型和右下角肖像，立刻会产生“换头诈骗感”。**Stage 2 必须与 07（UI）/ 12（体验批判官）对齐：要嘛直接用同一批 3D 模型实时近景渲染（或同源 Blender 渲染肖像），要嘛统一重制为同源静奢风格。**

---

## 四、犀利诊断：当前素瓷人物脸部“不够流畅 / 易穿帮”的 3 个根因

### 根因 1：拓扑与法线管线裸奔——无 `TANGENT` + 粗暴减面破坏下颌/颧骨曲率
- 所有 7 个 GLB 的 `TANGENT` 属性均为 **0**；`cust_woman_base.glb`、`cust_man_base.glb` 与 RPM `Wolf3D_Skin` 全部 **缺少面部法线贴图**。
- `build_char_lods.py` 对 `Body` 网格直接套用单一比例 `DECIMATE (COLLAPSE, 0.28)`（`cust_man_base_lod1.glb` 躯干+脸从 14,964 面骤砍至 4,189 面），**既没锁定下颌/眼眶/鼻翼顶点组，也没用 `Data Transfer` 投射高模平滑法线**，导致侧光转头时下颌线与苹果肌必然出现三角折面（faceting）和硬阴影断层；同时 LOD0→LOD1 未设迟滞带宽（hysteresis）或混合过渡，4.2 m / 9.5 m 距离点（manifest 阈值）容易肉眼跳变。

### 根因 2：“死眼 + 零微表情 + 颈颌刚性绑定”——素瓷血统完全缺失动态生命层
- `cust_woman_base.glb` 与 `cust_man_base.glb` 均是 **0 Morph Target、0 眼球骨（无 `LeftEye/RightEye`）、0 下颌骨**。眼睛只是贴在刚性 `head` 网格上的一颗静态高光球（`roughness=0.04`），无眨眼、无虹膜微扫视、无眼睑遮挡阴影；`gen_face_textures.py` 甚至只是 PIL 2D 贴画，切换表情等于“瞬间换脸”。
- 而 **RPM 系列**虽然有 72 个 Morph Target 和眼球骨，却把 `Wolf3D_Eye` 粗糙度设成 **`1.00`（完全哑光死眼，毫无湿润角膜反光）**，`Wolf3D_Skin` 粗糙度 `0.70` 且无法线，导致同样显得“蜡像/死气沉沉”。
- 颈部/下颌仅依赖单级 `neck_01 → head` 标准线性蒙皮（LBS），转头/低头俯看货架时容易出现“糖纸拧紧”（candy-wrapper）式的颈部塌陷与下巴边缘拉伸。

### 根因 3：包体错配与跨骨架断联——10.18 MB 的“糊脸胖子”与步态割裂
- **体积倒挂**：`clerk_female_lod1.glb` 把 **7.99 MB** 浪费在未压缩且非稀疏的 72×187 组 Morph Target 缓冲里，反而将 27 张贴图压成 `192×192`（脸部糊成马赛克）；`customer_female_qipao.glb` 则把索引色 PNG 解压成 **55.3 MB 估算 VRAM**；`cust_female_lod1.glb` **甚至没减面**（与 LOD0 同为 13,317 面）。
- **骨架/动作断联**：`assets-harvested/animations/*.glb` 全是 Mixamo（`Hips/Neck/Head`），而素瓷 `Style-A` 是 `pelvis/neck_01/head`；此外 `walk_female.glb`（3.12s, 63ch）与 `walk_male.glb`（1.92s, 53ch）周期和通道数不一致，直接 `crossFadeTo` 若不锁步态相位（heel-strike），就会出现滑步、骨盆下沉和半身抽搐。

---

## 五、2025–2026 实时 WebGL/WebGPU 移动端前沿方案调研（附实证出处）

> 以下版本、API 与工程实践均已于本轮通过 `search_web` 核验。

### 5.1 引擎渲染底座演进（2025–2026）
- **Three.js r180–r183+（2025 下半年–2026 初，后续迭代至 r188+）**：`WebGPURenderer` 与 **TSL（Three.js Shading Language）** 已进入生产可用期，一份 JS/TS 节点代码同时转译 WGSL / GLSL；**r183** 引入 `RenderPipeline` 替代旧 `EffectComposer`，并提供 `webgpu_materials_sss` 示例实现皮肤次表面散射（可结合厚度图或背向深度预通道做耳缘/鼻翼暖透光）。传统 `onBeforeCompile` 字符串 hack 正逐步被 TSL `.colorNode` / `.normalNode` / `.lightNode` 取代。
  - 出处：[Three.js r180–r183 版本线](https://browsergaming.com) · [r183 RenderPipeline](https://threejsroadmap.com) · [Three.js WebGPU SSS 示例](https://threejs.org) · [Three.js TSL 资料](https://threejsresources.com)
- **Babylon.js 8.0+（2025 初发布，持续演进至 2026）**：强化 WGSL-first WebGPU 管线，对骨骼蒙皮计算开销更低；原生支持 **`enableBlending` / `AnimationPropertiesOverride`、Additive 叠加混合**（可将呼吸/看人/微点头叠加在行走底层而不覆盖全身）、内置 **动画重定向（`retargetAnimationKeys`）** 以及 **屏幕空间次表面散射 SSSS（`scene.enableSubSurfaceForPrePass()` + `scatteringDiffusionProfile` + `metersPerUnit`）**。
  - 出处：[Babylon.js 8 公告](https://www.babylonjs.com) · [Babylon.js 动画混合文档](https://www.babylonjs.com) · [Babylon.js SSSS 文档](https://www.babylonjs.com) · [Babylon.js 动画重定向](https://www.babylonjs.com)

### 5.2 面部法线平滑、切线空间保护与 LOD 烘焙
- **MikkTSpace 显式 `TANGENT`**：glTF 2.0 标准与 Substance/Blender 统一采用 **MikkTSpace**。导出时务必勾选 **Tangents** 输出 `vec4 TANGENT`（`w` 分量存储副切线旋向 `±1.0`），避免依赖移动端易产生接缝与抖动的片元导数（`dFdx`/`dFdy`）。
- **移动端 `highp` 精度**：自定义皮肤/面部 shader 必须显式声明 `precision highp float;`，防止移动端 `mediump` 在切线空间法线插值时产生脸颊**色带/阶梯闪烁（banding）**。
- **Blender 4.2 / 4.3 / 4.5 保法线保 Shape Key 减面流**：Blender 原生禁止直接对含 Shape Key 的网格 `Apply Decimate`。工程标准解为：① 复制无 Shape Key 副本跑受控 `DECIMATE`（锁定眼眶/下颌/唇周顶点组），再借助 **Surface Deform → Save as Shape Key** 或 **SKKeeper** 迁回表情；② 用 **Data Transfer Modifier**（`Vertex Data → Custom Normals`，`Nearest Corner/Face to Vertex` 或 `Projected Face Interpolated`）把高模顺滑法线直接投射烘焙到 LOD1/LOD2 低模，彻底消除减面后的下颌三角折角。
  - 出处：[MikkTSpace 规范](https://mikktspace.com) · [glTF Tangent 与蒙皮](https://webcodingcenter.com) · [Blender LOD/Shape Key/Data Transfer 实践](https://3dskillup.art)

### 5.3 无 ARKit 雕像的轻量程序化微动作（零包体膨胀）
针对 `cust_woman_base.glb` / `cust_man_base.glb` 这类 **0 Morph Target、0 眼球骨** 的素瓷人物，2025–2026 移动端 WebGL 最省显存的“赋予灵魂三件套”：
1. **程序化眨眼（Dual Path）**：
   - *纯 Shader / 眼睑覆盖片（0 额外 Morph）*：利用单个 uniform `uBlink`（0→1，指数衰减平滑 `1 - exp(-20 * dt)`，随机间隔 2.0–6.0s，含偶发双连眨），在眼部 Fragment Shader 按解析 SDF/垂直阈值夹紧（`lidOpenness = mix(0.45, 0.0, uBlink)`）或用贴合眼眶的极轻眼睑片顶点下压，开销 < 100 面且移动端零发热。
   - *若有 Morph Target（RPM / Avaturn）*：直接驱动 `eyeBlinkLeft/Right` + 轻微 `cheekSquint` 联动，切记**不给静止眼球跑多余矩阵**。
2. **微视线扫视（Micro-Saccades）**：每 1.5–4.5s 在小角度范围（水平 ±0.3 rad、垂直 ±0.2 rad）内生成新凝视点，叠加极小高频微颤（±0.015），再用帧率无关的指数阻尼 `1 - exp(-12 * dt)` 驱动眼球骨或虹膜 UV 偏移。
3. **平滑头部 Look-At 阻尼（分级分配）**：当玩家距角色 `< 3.5 m` 时，用 `neck` 承接 **35%**、`head` 承接 **65%** 的目标偏航/俯仰角（偏航夹紧 ±45°、俯仰 ±20°），采用**临界阻尼弹簧或四元数 `slerp`（λ≈6–8）** 叠加在当前动画采样结果之后，彻底告别“机器人瞬移转头”与“猫头鹰拧断脖子”。
  - 出处：[WebGL 轻量程序化眼动与 SDF 眨眼参考](https://fire-face.com) · [Godot/WebGL Shader 眼动模式](https://godotshaders.com)

### 5.4 下颌/颈部防拉伸权重 & 双足镜像步态平滑过渡
- **DQS（Dual Quaternion Skinning）vs LBS 权衡**：标准 LBS 在大角度转头/张嘴时容易发生体积坍缩（“糖纸效应”）。DQS 可完美保持体积，但**纯 DQS 不支持非刚性缩放通道（scale tracks）**，且 Three.js / Babylon.js 默认均走 LBS，需通过定制 vertex skinning chunk 或 `NodeMaterial` 才能启用。因此对移动端精品店 NPC 的务实最优解是：
  1. **离线权重精修（性价比最高）**：在 Blender 收紧 `head / neck / spine_03` 权重过渡带，严防颈肩大面积串权重，下巴下方与上唇严格隔离；
  2. **按需 DQS 或矫正 Morph**：仅在 Hero 特写节点考虑局部矫正 Morph（如 `jawOpen` 联动外扩）或双相 DQS shader；检查 glTF 动画轨不含异常 `scale` 关键帧。
- **双足步态平滑交叉淡入淡出（防滑步 / 防骨盆下沉）**：
  - Three.js 使用 `AnimationAction.crossFadeTo(next, 0.35–0.5, true)`，Babylon.js 使用 `enableBlending` + `blendingSpeed` 与 `AnimationGroup` 权重控制。
  - **关键避坑**：相位错开的 `Walk ↔ Run / Idle` 直接混合会导致脚穿地与骨盆高度塌陷。必须做到：① **相位同步**（在左/右脚着地 heel-strike 归一化相位 `t/duration` 对齐后触发淡入）；② **速度-播速匹配**（`timeScale = actualMoveSpeed / clipNominalSpeed` 抑制滑步）；③ **轻量化脚底贴地 IK**（当脚步处于支撑相时将脚踝骨锁到地板 `y = 0`）；④ 统一骨骼规范（将 `pelvis/neck_01/head` 重定向到 `Hips/Neck/Head`）并补齐 `walk_male` 缺失通道的复位权重。
  - 出处：[DQS vs LBS 与缩放限制](https://rodolphe-vaillant.fr) · [Disney/Utah DQS 原理](https://disneyanimation.com) · [Three.js AnimationMixer 跨步态混合避坑](https://cinevva.com)

### 5.5 资产极限瘦身新标准：`glTF Transform v4.x`（专治 Morph 巨胖包）
针对 `clerk_female_lod1.glb` 的 7.99 MB 病灶，**Draco 无法压缩 Morph Target**（或极易丢精度），**2025–2026 标准配方为 `prune + sparse + meshopt + uastc/etc1s`**：
```bash
# 1) 剔除无用顶点属性与冗余节点
gltf-transform prune in.glb tmp1.glb
# 2) 把密集 Morph Target 转为 Sparse Accessors（未位移顶点占 0 字节！）
gltf-transform sparse tmp1.glb tmp2.glb
# 3) Meshopt 原生压缩几何 + Morph Target + 动画轨
gltf-transform meshopt tmp2.glb tmp3.glb --level medium
# 4) 法线/ORM 用 UASTC + Zstd 保矢量精度，严禁拿 ETC1S 压法线！
gltf-transform uastc tmp3.glb tmp4.glb \
  --slots "{normalTexture,occlusionTexture,metallicRoughnessTexture}" \
  --level 4 --rdo --rdo-lambda 4 --zstd 18
# 5) BaseColor / Emissive 用 ETC1S 极速压显存
gltf-transform etc1s tmp4.glb out.glb \
  --slots "{baseColorTexture,emissiveTexture}" --quality 255
```
> 出处：[glTF Transform v4.x CLI / API](https://gltf-transform.dev) · [Sparse Accessors 机制](https://lunarg.com) · [UASTC vs ETC1S 法线压缩实践](https://threejsresources.com)

---

## 六、3 套改进方案对比（明确划分「客户端秒修」vs「`ssh 100` 离线」）

| 维度 | 方案 A：纯客户端 JS/Shader 秒修（零重导） | **方案 B（推荐）：客户端微动作 + `gltf-transform v4` + `ssh 100` 离线修法线/LOD** | 方案 C：全量重制统一 E+B / CC4 生产阵容 |
|---|---|---|---|
| **周期** | 0.5–1 天（Stage 3 立即可跑） | **2–4 天（Stage 3 赛马同步推进，Stage 5 前落定）** | 2–4 周（需外包/美术介入） |
| **包体 & 显存收益** | 仅靠选型避开 55 MB 原版和 10 MB `clerk_female`；无法压现有 Morph | **`clerk_female` 10.18 MB → 预计 ~1.2–2.0 MB**；`cust_female_qipao` 55 MB VRAM → **≤ 8 MB**；全角色单层 **≤ 32–40 MB** | 全员统一 28K/12K/4.5K + 1K/2K KTX2，单层 **≤ 33 MB** |
| **脸部质感提升** | ★★☆（补眼角膜高光 + 伪 SSS + 阻尼 Look-At + 程序化眨眼） | **★★★★（离线补齐 MikkTSpace TANGENT + Data Transfer 平滑法线 + 统一 PBR 粗糙度 + 保留精选 12–16 个 ARKit Morph）** | ★★★★★（电影级统一骨相、发束与零穿帮衣褶） |
| **跨骨架与动捕流畅度** | 运行时 Bone Alias 映射 + 相位同步 `crossFadeTo` | 运行时 + **离线统一为 Mixamo 命名与周期归一化，补全 `walk_male` 末梢通道** | 100% 同源骨架零重定向开销 |
| **适用阶段** | Stage 3 第 1 小时兜底基线 | **Stage 3 赛马主力方案 & Stage 6 垂直切片定版** | Stage 7+ 商业化版本路线图 |

### 6.1 可在客户端 JS/Shader **秒修**的清单（无需碰 GLB）
1. **材质热校正（覆盖脏参数）**：
   - 将 RPM `Wolf3D_Eye` 粗糙度强制从 `1.00` 覆写为 `0.06–0.10` + `clearcoat: 1.0` + `envMapIntensity: 1.4`（瞬间点亮眼神光）；
   - 将 `Wolf3D_Skin` 粗糙度从 `0.70` 微调到 `0.52–0.58`，叠加暖桃红伪 SSS wrap/sheen 包络（Three.js TSL `.colorNode` 或 Babylon.js 8 SSSS）；
   - 强制皮肤片元着色器 `precision highp float;` 防移动端脸颊色带；
   - 将 `clerk_female` 误标为 `alphaMode=MASK` 的 `Head` 材质强制改回 `OPAQUE`。
2. **轻量程序化微动作层（`ProceduralFaceRig`）**：
   - **有 Morph 角色（RPM/Avaturn）**：驱动 `eyeBlinkLeft/Right`（2.5–6s 随机 + 偶尔双连眨）+ 微笑基线 `mouthSmile: 0.12–0.22` + `browInnerUp` 轻微呼吸起伏；驱动 `LeftEye/RightEye` 做 damped micro-saccade。
   - **无 Morph 素瓷角色（`Style-A`）**：加注 SDF/贴图眼睑眨眼 uniform（或贴合眼眶的双片轻量眼睑盖）+ 虹膜微偏移模拟扫视。
   - **全员通用 Look-At 阻尼**：`neck` 35% + `head` 65%（偏航 ±45°、俯仰 ±20°），`slerp` 指数阻尼 `1 - exp(-7 * dt)`。
3. **骨骼别名重定向 + 步态相位同步 Crossfade**：
   - 建立 `pelvis→Hips`、`spine_01→Spine`、`neck_01→Neck`、`head→Head` 等别名表，打通 `Style-A` 与 `assets-harvested/animations/*.glb`；
   - `crossFadeTo` 时把新动作的归一化时间对齐到当前步态相位，并加入 `LOD 切换迟滞（±0.8 m）`（如 4.2→5.0 m / 3.8 m 滞后）消除边界闪跳；
   - **关闭/隐藏** `cust_female_lod0.glb` 的 `Wolf3D_Glasses` 可选节点以减少与肖像的穿帮冲突（经老板确认偏好后固化）。

### 6.2 建议借 `ssh 100`（8×A100）跑 **Blender / Python 离线**的任务清单
> 核验注记：按章程 `ssh 100` 当前 PATH 下为 `NO_BLENDER`，执行前须先探测 `/opt`、`conda`、`~/bin` 或经总指挥批准安装便携版 Blender 4.2/4.5 + `@gltf-transform/cli` + `toktx`。

1. **统一离线重导 `TANGENT` + 法线平滑**：用 Blender `Weighted Normal` + **Data Transfer（高模自定义法线→低模 LOD）** 重建 `cust_man_base_lod1.glb`、`cust_woman_base.glb`（减出真正保下颌/眼眶的 12K/4.5K LOD1/LOD2），导出时强制勾选 **`Tangents`（MikkTSpace）**。
2. **修复 `clerk_female_lod1.glb` 畸形体积**：先跑 `gltf-transform` 的 **`prune + sparse + meshopt`**（预计把 7.99 MB Morph 压到 < 1 MB！）；若需保留 Hero 清晰脸部，回溯原 Avaturn/Blender 源或用超分/重烘焙将 `192×192` 脸贴图恢复至 `1024px` 后再走 **UASTC（法线）+ ETC1S（颜色）**，避免“10 MB 糊脸”。
3. **修复 `customer_female_qipao.glb` VRAM 核爆**：剥离 `mode=P` 索引色 PNG，转码 KTX2（Hero `1024px` / LOD1 `512px`），去掉 `EyeLeft/EyeRight/Teeth` 上冗余的 72 组 Morph（仅保留 `Head` 上的精选 16–20 通道 + `Eye` 上的 gaze 通道）。
4. **同源 Portrait 批量离线重渲染（推荐交 05/07 联办）**：直接用修好的 3D GLB 在 Blender Cycles（利用 **8×A100 极速秒出！**）用**完全统一的 85mm 焦段、45° 左岸暖日光 + 柔补光**重新渲染 4 张 `512×640` WebP 特写，彻底终结“买家秀 vs 卖家秀”与 4 张图画风割裂！
5. **（进阶可选）给素瓷 `Style-A` 烘焙 12 通道基础表情 Shape Key + 轻量化颈颌权重平滑**，并把 `pelvis/neck_01/head` 导出骨架对齐 Mixamo 标准名。

---

## 七、Stage 3 三强引擎赛马「贴脸验收模特」推荐（2 位）

> 在 `Three.js ECS / Babylon.js 8 / R3F v9` 三强隔离赛马中，**严禁使用未清洗的 `clerk_female_lod1.glb`（10.18 MB 糊脸异常体）和 `customer_female_qipao.glb`（55.3 MB VRAM 爆炸体）作基准**。强烈推荐以下 **2 位互补模特** 同屏接受“贴脸验收”：

### 模特 1（主检 · 全功能 ARKit & 眼球光效标杆）：`cust_female_lod0.glb`
- **基础画像**：Ready Player Me，2.96 MB（13,317 tris，67 骨，`Hips/Neck/Head` 直连动捕库，72 个完整 Morph Target，含独立 `LeftEye/RightEye` 眼球骨）。
- **为什么必选**：它是当前仓库里**唯一同时轻量且自带真实 `eyeBlinkLeft/Right`、`mouthSmile`、`jawOpen` 与独立眼球骨**的角色。三强引擎可公平 PK：
  - Blendshape 眨眼/微笑流畅度与 GPU 蒙皮性能；
  - `Wolf3D_Eye` 湿润角膜高光/Clearcoat 修复效果；
  - Three.js TSL 伪 SSS vs Babylon.js 8 SSSS vs R3F v9 皮肤光影对决。
- **验收注意**：赛马前默认隐藏 `Wolf3D_Glasses` 节点（或做开关对比）；标注它缺少法线贴图与 `TANGENT` 的基线前提。

### 模特 2（压力测试 · 无 ARKit 素瓷雕像救赎标杆）：`cust_woman_base.glb`
- **基础画像**：Huajian Style-A v2 素瓷女客，2.23 MB（**41,412 tris**，53 骨 `pelvis/neck_01/head`，**0 Morph、0 眼骨、皮肤无法线**，`HairCards_Cust` 6,944 面 `MASK` 发片）。
- **为什么必选**：它精准覆盖了老板最担心的“素瓷脸不流畅、死眼、头发透叠穿帮、跨骨架重定向”全部痛点：
  - 考验三强引擎的 **`pelvis/neck_01/head` ↔ Mixamo 动捕重定向** 与步态 `crossFadeTo` 平滑度；
  - 考验 **无 ARKit 条件下的程序化眨眼（Shader/眼睑片）+ 微扫视 + Look-At 阻尼** 自然度；
  - 考验高面数（`Body` 22K 面）+ `HairCards` Alpha Cutout 在移动视口下的阴影、法线高光与帧率稳定性。
- **可选辅检彩蛋**：在 LOD 切换测试机位额外并排摆一个 `cust_man_base_lod1.glb`（0.92 MB，8,790 面），专门让 12 号玩家体验批判官近距离检查“无保护减面后的下颌折角”。

### 贴脸验收量化打分卡（供 Stage 4 11 号 QA + 12 号玩家批判官使用）
1. **眼神生命感**：5 秒内可见自然眨眼（≥ 1 次）与微视线漂移，眼球有湿润高光点而非死灰哑光；
2. **转头与颈颌**：偏航 ±40°、俯仰 ±15° 时下颌/颈部无明显凹陷折角、无“拧糖纸”塌陷、无瞬移抽搐；
3. **脸部光影**：距脸 `0.8 m` 贴脸环绕 180°，无明显像素马赛克、无 `mediump` 色带、无黑色接缝；
4. **步态过渡**：`Idle ↔ Walk ↔ Talk` 连续切换 5 次无脚滑、无瞬间沉底/跳帧、头发发片无严重撕裂闪烁；
5. **性能底线**：双模特同屏 + 1F 空间壳，移动端估算 VRAM **≤ 64 MB**，帧率达标。

---

## 八、跨岗位对齐依赖（Stage 2 `send_message` 清单）

- **给 05 号（资产压缩/渲染 TA）**：协同确认 `ssh 100` 是否部署便携 Blender 4.2/4.5 + `@gltf-transform/cli` + `toktx`，合并落地 `prune + sparse + meshopt + uastc/etc1s` 批处理流水线。
- **给 07 号（HUD/前端 UI）**：统一决定弹窗特写策略——放弃画风打架的 4 张 AI 旧肖像，改用修好后 3D GLB 在 Blender 统一布光重渲的同源肖像，或直接实时渲染半身小窗。
- **给 11 号（QA 自动化）**：把 `cust_female_lod0.glb`（开启眨眼/微笑/眼高亮修复）与 `cust_woman_base.glb`（开启重定向/程序化眨眼/Look-At 阻尼）作为 Stage 3 三强赛马固定双模特，监控单角色 VRAM、DrawCall、`TANGENT` 覆盖率与切换帧耗时。
- **给 12 号（玩家体验批判官）**：在 Stage 4 实机进店分别在 **`0.8 m` 贴脸、`2.5 m` 导购、`6.0 m` 巡店** 三档距离截图，重点挑刺下颌折角、死眼、LOD 跳变与“买家秀 vs 卖家秀”落差。
