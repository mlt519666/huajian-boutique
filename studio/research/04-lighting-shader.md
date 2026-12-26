# 04 · 光影、SSS 与印花着色器工程师 Stage 1 调研报告

- **岗位**：04 号员工 · 光影、SSS 与印花着色器工程师（`04-lighting-shader`）
- **分支 / 阶段**：`rebuild/fleur-v2` · Stage 1 + 硬指令 #10/#11 专项调研
- **对齐基线**：[CHARTER.md](../CHARTER.md)（硬指令 #9/#10/#11）、[engine-bakeoff-spec.md](../rfc/engine-bakeoff-spec.md)、[02b-boutique-visual-merchandising.md](02b-boutique-visual-merchandising.md)、[06b-face-smoothing-and-locomotion.md](06b-face-smoothing-and-locomotion.md)
- **协同对象**：`03-engine-architect`、`05-asset-streaming`、`06-face-animation`、`11-qa-benchmark`、`12-player-critic`

---

## 一、2025–2026 前沿光影与 PBR 调研（`search_web` 核验）

### 1.1 Three.js `r186–r188` 核心渲染演进

| 版本 / 特性 | 实查关键变化 | 对 FLEUR 精品店的工程意义 |
|---|---|---|
| **WebGPU + TSL（Three.js Shading Language）** | 统一 JS/TS 节点图同时编译 **WGSL**（`WebGPURenderer`）与 **GLSL**（自动回退 WebGL2），彻底取代脆弱的 `onBeforeCompile()` 字符串替换 | 脸部 SSS、印花贴合、织物 Sheen 只需写 **1 套 TSL 节点代码**，同时覆盖 WebGPU 与 WebGL2 回退端 |
| **`r187` EON 粗糙漫反射**（2026-10-30 发布） | `MeshPhysicalMaterial` / `MeshPhysicalNodeMaterial` 新增 **`diffuseRoughness`**（0 = 经典 Lambert，1 = 完整 EON）与 `diffuseRoughnessNode`；实现**能量守恒 Oren-Nayar**（ArXiv EON 模型，通过 white furnace 测试） | **石膏石灰石墙、粗麻地毯、羊绒针织**等哑光多散射材质摆脱“平涂发灰”，背向回光更像实体面料与手工抹灰墙 |
| **`PCFSoftShadowMap` 移除 → `PCFShadowMap`** | **`r182` 弃用、`r186` 正式移除** `THREE.PCFSoftShadowMap`；新版 `PCFShadowMap` 已自带柔和滤波，通过 `light.shadow.radius` 控制柔边 | 严禁再写 `PCFSoftShadowMap`！统一改为 `PCFShadowMap` + `radius = 3` + `normalBias = 0.009` + `bias = -0.00032` |
| **`r188` `LOD.transition` + `GPUTimer` + `MeshSSSNodeMaterial`** | `r188` 新增 LOD 平滑交叉过渡（消除 4.2m/9.5m 跳变）与 WebGPU `GPUTimer` 精确帧计时；核心内建 **`MeshSSSNodeMaterial`**（MIT，含 `thicknessColorNode / Distortion / Power / Scale / Ambient`） | 可无缝对接 `11-qa-benchmark` 的 `gpuFrameTimeMs` 指标，并为耳缘/鼻翼薄处提供低成本透光（`?mode=enhanced`） |

> 核验来源：[three.js r187 EON diffuseRoughness](https://utsubo.com) · [three.js r186 PCFSoftShadowMap removal](https://github.com) · [three.js r188 LOD.transition & GPUTimer](https://ai-game.dev) · [MeshSSSNodeMaterial docs](https://threejs.org)

### 1.2 Babylon.js `9.x` 核心光照与管线能力

| 特性 | 实查能力（9.0 / 9.x） | 与 FLEUR 1F 契合度 |
|---|---|---|
| **Clustered Lighting** | 按屏幕空间 Tile + 深度切片聚合光源，**WebGPU 与 WebGL2 双端同时支持**，可流畅承载数百至上千盏点/聚光灯 | **极高**：精品店 1F 若开全量轨道洗墙灯 + 展柜微距射灯（20–40 盏），无需受限于传统前向着色器 `maxLights` 上限 |
| **Area Lights / Textured Area Lights** | 矩形面光源并新增**纹理投射面光源**（可投射柔和灯箱/窗棂/格栅光斑） | **极高**：直接物理模拟北墙暗藏灯带、东侧双拱窗柔光面与试衣间 3000K 顶面柔光箱 |
| **Frame Graph v1.0** | 8.0 实验态转正 1.0，显式编排 Pass/依赖/资源生命周期，内建 Volumetric Lighting 任务 | 可精细拆分 Pre-pass（服务 SSSS/法线）与后处理，降低黑盒开销 |
| **OpenPBR（Alpha）+ Dynamic IBL Shadows + SSSS** | 对齐 ASWF OpenPBR 参数语义（Base / Specular / Coat / Thin-film），叠加动态 IBL 阴影与屏幕空间次表面散射 `enableSubSurfaceForPrePass()` | 跨工具材质保真度高；`?mode=enhanced` 下皮肤散射与金属反光表现突出 |

> 核验来源：[Babylon.js 9.0 Windows/Official Release](https://babylonjs.com) · [Clustered Lighting & OpenPBR](https://windows.com)

### 1.3 iOS Safari WebGPU / WebGL2 兼容坑点与规避矩阵

| 端 / 坑点 | 现象与根因 | 强制规避方案 |
|---|---|---|
| **WebGPU 严格 WGSL 与 Metal 后端校验** | Chrome Dawn 容忍的缓冲重叠 usage（如同时标 `STORAGE` + `TEXTURE`）在 Safari Metal 上报错；复杂 Render Bundle 偶发 **`device lost` / hard abort** | 所有 TSL/WGSL 自定义 buffer 严格单一用途；在真机测试前禁用激进跨 pass RenderBundle 复用 |
| **WebGPU 动态微卡顿** | 频繁更新粒子、透明度渐变或动态文本时，管线同步开销高于桌面 | 减少运行时材质 `needsUpdate` 重编，静态材质启动期预热管线 |
| **WebGL2 上下文丢失不自愈** | 热节流或内存压力下 iOS Safari 崩溃 GPU 进程，画布永久黑屏，不主动回收 WebGL 内存 | 强制监听 `webglcontextlost` / `webglcontextrestored`，在丢失回调内显式 `dispose` 缓冲与贴图并给出轻提示 |
| **浮点纹理与扩展差异** | 不同 Apple Silicon 代际对 `EXT_color_buffer_float`、半精度插值行为不一致，易静默编译失败 | 脸部/皮肤着色器显式声明 `precision highp float;`（防色带），启用 HDR/SSS 前必做运行时 capability probe |
| **RAM/VRAM OOM 强杀页签** | iOS 对标签页内存极其苛刻，未压缩多 K PNG（如 `customer_female_qipao.glb` 原包 55.3 MB VRAM）极易秒崩 | 协同 05 号落地 **KTX2 / Basis Universal（iOS 优先 ASTC）**，严守移动端单层 VRAM ≤ 64 MB 红线 |

---

## 二、「方案 A：圣日耳曼暖哑光平衡态」与 02b 展陈光效参数校准

### 2.1 三强赛马公平基线（`?mode=parity`）vs 增强展示态（`?mode=enhanced`）

严格遵循 [engine-bakeoff-spec.md](../rfc/engine-bakeoff-spec.md) 的公平性铁律，**不得在 `?mode=parity` 中私加未登记射灯或偷偷开 EON/SSS**：

| 参数项 | `?mode=parity`（锁死赛马基准） | Three.js `r188` / R3F `v9.8.2` | Babylon.js `9.x` | `?mode=enhanced`（正式版/上限展示） |
|---|---|---|---|---|
| **背景色** | `#DED9CB`（Limestone Warm） | `new Color(0xded9cb)` | `Color4.FromHexString('#DED9CBFF')` | 同左（搭配低对比暖白 HDR） |
| **Tone Mapping** | **ACES Filmic, `exposure = 1.0`** | `ACESFilmicToneMapping` | `TONEMAPPING_ACES` | **对比评估 AgX**（见 2.2） |
| **半球环境光** | Sky `#FFFAF0` / Ground `#C3B8AD`, `1.44` | `HemisphereLight(0xfffaf0, 0xc3b8ad, 1.44)` | `HemisphericLight`（校准均值亮度误差 ≤ ±5%） | 降低半球占比至 `0.95–1.10`，交由暖白 IBL + 烘焙 GI 拉开明暗层级（Chiaroscuro） |
| **主方向光（侧窗）** | `#FFF1D8`, `(-4, 9, 6)` → `(0, 0.8, 0)`, `1.80` | `DirectionalLight(0xfff1d8, 1.8)` | `DirectionalLight`（方向归一化） | 保持 5200K 柔和晨光从东侧双拱窗斜射（`#F4F2EE`–`#FFF5E4`） |
| **辅助吊灯点光 ×2** | `#FFDFB5`, `(-3, 3, -2)` & `(3, 3, -2)`, `d=6`, `decay=1.6`, `5.7` | `PointLight` | `PointLight`（记录单位换算） | 升级为 **02b 展陈布光表**（见 2.3） |
| **阴影类型** | 软阴影，`1536²`（桌）/ `1024²`（移） | **`PCFShadowMap`**, `radius=3`, `normalBias=0.009`, `bias=-0.00032` | `ShadowGenerator(1536)` + PCF 校准 + `normalBias=0.009` | 静物接缝用 `TEXCOORD_1` 烘焙 Lightmap + AO，动态角色保留 `PCFShadowMap` |
| **输出色彩空间** | sRGB（线性计算后转码） | `SRGBColorSpace` | 标准 sRGB 输出 | 同左 |

> **给 03b（Babylon.js）的亮度对齐校验**：Babylon 与 Three.js 的点光物理衰减/单位系数存在差异，Stage 3 提交前须在 `CAM_OVERVIEW` 采样石膏墙中性灰区域的平均 sRGB 亮度，误差必须控制在 **±5%** 内。

### 2.2 Tone Mapping 选型结论：ACES Filmic vs AgX（3000K 暖哑光）

| 评估维度 | `ACESFilmicToneMapping`（`parity` 锁定） | **AgX（`enhanced` 与正式版强烈推荐评估）** |
|---|---|---|
| **3000K 暖光高光滚降** | 强暖光（窗光/射灯热点）易偏橙黄饱和、硬裁切 | **自然向奶油白去饱和**，接近建筑摄影杂志质感 |
| **哑光暗部细节** | S 曲线对比强，容易压黑石膏阴角与深色大衣褶皱 | **保留微反差与暗部纹理**，羊绒/胡桃木层次更耐看 |
| **开箱观感风险** | 略带“游戏感/合成感”，但三强 API 对等最稳 | 原版偏平（中性），需搭配轻度 Punchy 对比度或 `exposure = 1.05–1.12` |

**裁决**：Stage 3 赛马 `?mode=parity` 严守 `ACESFilmicToneMapping (exposure=1.0)`；`?mode=enhanced` 与正式版推荐切 **AgX**（Three.js `r188` 原生 `AgXToneMapping`，Babylon.js 通过 `ColorGradingTexture` 或 FrameGraph 定制 LUT），避免 3000K 暖光把奶油石灰石墙烧成橘黄塑料墙。

### 2.3 02b 展陈光效锚点校准（3000K / CRI 97 / 15° & 24°–36°）

提取自 [02b-boutique-visual-merchandising.md](02b-boutique-visual-merchandising.md)，映射为可落地的实时光源参数（**色温近似 sRGB**：`3000K ≈ #FFD9A8`，`2900K ≈ #FFD199`，`3200–3500K ≈ #FFE3BF`，`5200K ≈ #FFF6EB`）：

| 02b 展陈灯具位 | 光束角（全角） | 引擎 `SpotLight.angle`（半角弧度） | `penumbra` | 色温 / 颜色 | 空间布局与物理规律 |
|---|---:|---:|---:|---|---|
| **中岛孤品 / 珠宝柜焦点射灯** | **15° 窄束** | `7.5° ≈ 0.131 rad` | `0.35–0.45` | **3000K** `#FFD9A8`（珠宝柜 `3200–3500K` `#FFE3BF`） | 制造全店最高对比锚点（Key-to-Fill ≈ 4:1–6:1），提亮金属切面与主推轮廓 |
| **北墙拱架 / 双面架洗墙光** | **24°–36° 中束**（推荐 **28°–30°**） | `14°–15° ≈ 0.244–0.262 rad` | `0.55–0.70` | **3000K** `#FFD9A8` | **离墙距离 = 1/3 层高（3.90m → 1.30m）**，**30° 斜射**，避免垂直直射造成领口黑影 |
| **收银台琥珀吊灯** | 广角柔散 | 衰减点光 / AreaLight | — | **2900K** `#FFD199` | 闲置低亮度 `20%`、结账交互态平滑拉升至 `85%`，实现零说明书视觉引导 |
| **东侧双拱窗自然晨光** | 平行/面光 | DirectionalLight（或 Babylon Textured AreaLight） | — | **5200K** `#FFF6EB` | 斜洒原创设计台，冷暖光比平衡（避免满屋死黄或 5000K 医院惨白平光） |

> **CRI 97（R9 ≥ 90）的数字等价实现**：实时渲染无光谱采样，所谓“高显色不毁色”等价于 **① 严禁 2700K 深黄滤镜吃掉燕麦/鼠尾草绿面料；② 在线性空间保留皮肤/红调微暖反射（R9）不被 ACES 偏黄剪裁；③ 织物与木作 Albedo 贴图严格控制在 sRGB 真实反照率区间（亮白石膏 ≤ `#E8E4DC`，禁止 `#FFFFFF` 过曝）**。

### 2.4 核心材质 PBR + EON / Sheen 校准表（`?mode=enhanced` 基准）

| 材质品类 | BaseColor (sRGB 建议) | Roughness | Metalness | `diffuseRoughness` (EON) | 关键物理扩展 |
|---|---|---:|---:|---:|---|
| **石膏 / 石灰石墙面** | `#ECE7DD`–`#F4F0E8`（≤0.85 线性上限） | `0.85–0.96` | `0.00` | **`0.85–1.00`** | 低频灰泥微法线 + 烘焙 AO，杜绝塑料墙反光 |
| **拉丝黄铜（拱架/镇纸/镜框）** | `#C9A96E`–`#D4B67B` | `0.24–0.36` | `0.92–1.00` | `0.00` | 细微各向异性条纹法线/粗糙度贴图（方向顺杆长轴） |
| **真丝 / 缎面旗袍** | 按 SKU 低饱和色谱 | `0.22–0.38` | `0.00` | `0.10–0.20` | **`sheen: 0.45–0.65`, `sheenRoughness: 0.30–0.42`, `sheenColor: 提亮微偏暖/冷色`**, `anisotropy: 0.25–0.45`（可选） |
| **粗麻地毯 / 亚麻衬衫** | 燕麦/米灰/本白 | `0.88–0.96` | `0.00` | **`0.85–1.00`** | **`sheen: 0.50–0.70`, `sheenRoughness: 0.70–0.85`**, 高频织纹法线 |
| **羊绒 / 精纺毛呢大衣** | 燕麦/焦糖/鼠尾草绿/炭黑 | `0.84–0.94` | `0.00` | **`0.75–0.95`** | **`sheen: 0.85–1.00`, `sheenRoughness: 0.55–0.75`**, 边缘绒感（Fresnel Rim 微柔光） |
| **玻璃展柜（低铁超白玻）** | `#F7FAF8`（极轻微青白） | `0.03–0.06` | `0.00` | `0.00` | **移动端性能优先**：`transparent: true, opacity: 0.14–0.22, ior: 1.50, envMapIntensity: 1.25` + 边缘微亮；**慎用全屏 `transmission` 额外重绘 Pass**（桌面端可选） |
| **胡桃木 / 人字拼橡木地板** | 暖胡桃 / 浅橡木 | `0.42–0.58`（蜡面哑光） | `0.00` | `0.20–0.35` | `clearcoat: 0.12–0.22`, `clearcoatRoughness: 0.38–0.48`（温润木蜡油质感，拒绝镜面地板） |

---

## 三、硬指令 #11：着色器端脸部去棱角配合方案（协同 `06b`）

### 3.1 与 06 号几何端的职责切分边界

| 阶段 / 缺陷证据（来自 `06b` 实测） | 06 号几何/TA 端负责 | **04 号着色器/光影端负责** |
|---|---|---|
| **`Wolf3D_Head`：32 处法线撕裂 >30°、24 处 >60°** | 跨 UV 接缝法线统一焊接（Weld 位置邻接层 + 重算加权平滑法线 + 补 MikkTSpace `TANGENT`） | 消费平滑法线 + **`precision highp float`** 防插值色带；对残留微断层启用 **Wrap Diffuse / Pre-Integrated SSS** 抹平硬 terminator |
| **`cust_man_base_lod1`：无保护 Decimate（`>45°` 锐角翻倍 8.0%、中位边长 12.1mm）** | 掩码 Taubin 平滑急救 + 重做保脸部 Decimate 与 High-to-Low 法线烘焙（低模切 `Shade Smooth + Triangulate(Keep Normals)`） | **Bent Normal + 双叶高光（Dual-Lobe Specular）** 消除大折面在侧光下的“三角反光斑”与耳颈硬阴影 |
| **全员角色 `T=0`（无切线属性）** | 离线导出补齐 MikkTSpace `vec4 TANGENT` | 过渡期若仍遇 `T=0` 网格，TSL/Shader 侧对 `dFdx/dFdy` 导数加退化安全保护（防除零黑点/闪烁） |
| **`Wolf3D_Eye` 原 `roughness = 1.00`（死眼）** | 确认眼球独立材质槽 & 虹膜 UV 未被压缩糊掉 | **强制覆写湿润角膜 PBR + Clearcoat 反射层 + ORM 通道排雷** |

> **烘焙协同铁律（复核 `06b` 提醒）**：离线 High-to-Low 烘切线空间 Normal Map 时，低模必须处于 `Shade Smooth + Triangulate(Keep Normals)` 状态；烘完导出时再应用 Weighted Normals 并带出 MikkTSpace `TANGENT`，否则着色器端高光会发生切线畸变。

### 3.2 着色器端消除低模棱角与硬阴影条纹的 5 项可落地解法

1. **平滑法线插值 + 强制高精度（`highp`）**
   - 移动端 WebGL2/WebGPU 皮肤片元着色器**一律 `precision highp float;`**，杜绝 `mediump` 在低曲率脸颊产生阶梯色带（banding）。
   - 对过渡期无法线贴图的角色，可启用低频法线偏移权重（微柔化顶点法线与球面中心法线的混合：`nSoft = normalize(mix(N, nEllipsoid, 0.15))`，仅作用于脸颊/额头遮罩），瞬间消除粗模折角明暗突变（**注意：严禁全脸强混，会吞掉鼻梁与人中立体度**）。
2. **Bent Normal（弯曲法线）环境遮蔽引导**
   - 若离线可烘出 1K Bent Normal 贴图（或低成本复用烘焙 AO 方向），在环境光 IBL 采样与漫反射衰减中使用 `bentNormal` 取代原始 `N`，让鼻翼下方、眼窝、下颌底自然呈现柔和的暖反弹遮蔽，而不是僵硬的灰黑条纹。
3. **Pre-Integrated SSS（Penner 2011 曲率 LUT）与 Wrap Diffuse 分档降级**
   - **中高端档（Desktop / WebGPU）**：采用 Eric Penner Pre-Integrated Skin Shading，以 **1 张 `256×256` 2D LUT**（< 64 KB，几乎零 VRAM！）查表，横轴 `N·L` 映射到 `[0, 1]`，纵轴 `curvature = clamp(length(fwidth(N)) / max(length(fwidth(P)), 1e-4) * scale, 0, 1)`（或优先读顶点/烘焙曲率图以防低模棱角放大 `fwidth` 噪音！），在明暗交界线处自然渗出微暖红棕真皮散射色（R > G > B 扩散半径差异）。
   - **极低端移动端兜底（零 LUT）**：轻量 **Wrap Diffuse**：
     ```glsl
     // wrap = 0.25–0.40；带暖血色 terminator 偏移，彻底柔化低模硬折线
     float ndlWrap = clamp((dot(N, L) + uWrap) / (1.0 + uWrap), 0.0, 1.0);
     vec3 sssTint = vec3(1.0, 0.42, 0.30); // 暖素瓷微红血色
     float band = smoothstep(0.0, 0.35, ndlWrap) * (1.0 - smoothstep(0.35, 0.72, ndlWrap));
     vec3 diffuseOut = lightColor * (ndlWrap + band * uScatterStrength * sssTint);
     ```
   - **TSL 组织建议**：复用 `MeshPhysicalNodeMaterial` 并在 `MeshSSSNodeMaterial` / 自定义 `diffuseLight` 节点封装 `skinSssFn`，一份代码双编译 WGSL/GLSL。
4. **Dual-Lobe Skin Specular（双叶微皮脂高光）**
   - 单层 GGX 高光要么全脸油成塑料蜡像，要么哑成石膏粉笔。按真实皮肤双层结构叠加：
     - **宽泛皮脂层（Lobe 1）**：`roughness1 = 0.58–0.68`，权重 `0.70–0.85`（铺开柔润哑光素瓷质感）；
     - **锐利角质微光（Lobe 2）**：`roughness2 = 0.22–0.30`，权重 `0.15–0.30`（仅在鼻尖、颧骨、唇峰留出细腻生命高光）。
     - 总体 F0 控制在 `0.028`（皮肤 IOR ≈ `1.38–1.40`，**低于普通塑料 `0.04`**，这是去“塑料味”的黄金数值）。
5. **`Wolf3D_Eye` 死眼修复方案（P0 贴脸救命项）**
   - **实测病根**：原包 `Wolf3D_Eye` 设 `roughness = 1.00`，完全无湿润角膜反光，呈现死灰盲眼。
   - **修复参数（Three.js `MeshPhysicalMaterial` / Babylon `PBRMaterial` 等价）**：
     - `roughness`: **`0.06–0.10`**（湿润光滑基底）
     - `metalness`: **`0.0`**
     - `ior`: **`1.38–1.40`**（角膜液层折射率）
     - `clearcoat`: **`1.0`**, `clearcoatRoughness`: **`0.03–0.05`**（外层泪膜锐利双高光点，立刻点亮“活人眼神光”）
     - **必查坑点**：若原材质绑定了 ORM 贴图（G 通道为 Roughness），直接改 `.roughness = 0.08` 仍会被 `roughnessMap`（常为 1.0 白图）乘算或覆盖！**修复时必须同步剥离或清空 `roughnessMap`（或在 shader 覆盖为常数 `0.08`）**，并确保场景存在低对比暖白 `envMap / environmentTexture`，否则低粗糙度眼球会反射黑空变成纯黑死珠。

---

## 四、600 点矢量印花实时贴合 PBR 布料着色方案

针对用户/设计台生成的 **600 点矢量印花**（SVG/Path2D 曲线或结构化多边形笔触），目标是在手机端 **零塑料贴纸感** 地实时融合进真丝、亚麻、羊绒表面：

### 4.1 离屏生成与显存控制管线
- **栅格化策略**：在 Web Worker / `OffscreenCanvas`（不支持时降级隐藏 `<canvas>`）将 600 点矢量绘制到 **`512×512`（常规远景/移动）或 `1024×1024`（近景试穿/特写）** 独立 Alpha 图层。
- **上传与复用**：封装为 `CanvasTexture`（`colorSpace = SRGBColorSpace`，`generateMipmaps = true`，`anisotropy = 4`），按 **印花哈希 + 布料底色** 做 LRU 缓存（上限 6–8 张活跃印花，避免切款泄漏爆 VRAM）；WebGPU 下确保单次重绘后触发 `texture.needsUpdate = true` 而非每帧上传。
- **防拉伸 UV 映射**：优先采样成衣 **主裁片无重叠 UV**（避开缝合边），若需自由拖拽定位则传入归一化 `uStampMatrix (vec4 offsetScale, float rot)` 在片元着色器做局域变换，**零重绘 Canvas 即可 60fps 实时拖动/旋转/缩放印花**！

### 4.2 真实“渗入织物” PBR 着色混合公式（杜绝塑料贴纸）

塑料贴纸感来自三大破绽：**① 覆盖了布料原始织纹法线；② 强行把高粗糙度麻布变成低粗糙度光面；③ 在丝绸/羊绒边缘缺少绒毛（Sheen）与折痕阴影穿透**。TSL / 片元级混合公式如下：

```text
// 输入：baseAlbedo(线性), weaveHeight(织纹高度 0..1), fabricNormal, fabricRough, fabricAO
//       stampSample = texture(uStampTex, stampUv)  // rgb 已转线性, a ∈ [0..1]

1. 染料边缘织纹咬合（模拟油墨渗入经纬纱线间隙）：
   inkMask = smoothstep(0.08, 0.55, stampSample.a * mix(0.75, 1.15, weaveHeight))

2. 颜料物理混色（线性空间，非死板 alpha cover，保布料折痕明暗）：
   pigment = stampSample.rgb * mix(vec3(0.92), vec3(1.0), weaveHeight)
   finalAlbedo = mix(baseAlbedo, baseAlbedo * pigment * 1.15, inkMask * uInkOpacity)
   // 注：深色面料上用“丝网胶浆”分支（轻微保留 baseAlbedo 暗部而不纯乘变黑）：
   // silkscreen = mix(baseAlbedo, pigment, inkMask * mix(0.82, 0.96, uCoverage))

3. 保留原始皱褶与织物法线（严禁抹平！）：
   // 仅叠加微弱印浆厚度（约 0.08–0.15），绝不覆盖衣褶法线
   finalNormal = normalize(mix(fabricNormal, fabricNormal + dFdx/dFdy(inkMask) * 0.12, inkMask))

4. 按工艺差异化粗糙度与 Sheen（核心去贴纸开关）：
   - 水性染料（亚麻/棉/真丝数码印）：
       finalRough = mix(fabricRough, fabricRough * 0.97, inkMask)  // 几乎零光泽差！
       finalSheen = fabricSheen * (1.0 - inkMask * 0.15)           // 绒毛/丝光仍透出
   - 轻微丝网印/烫金点缀（设计款可选）：
       finalRough = mix(fabricRough, 0.42, inkMask)                // 微微提亮但不油腻
       finalMetal = mix(fabricMetal, uFoilMetalness, inkMask)      // 烫金工艺单独开

5. 阴影与 AO 穿透：
   // 必须走标准 PBR 光照管线，fabricAO 与 PCFShadowMap 阴影完整作用于印花像素！
   // 严禁将印花做成 unlit / emissive 自发光叠加。
```

- **性能预算**：片元端仅增加 **1 次额外纹理采样 + 10 行 ALU**（无额外 Render Target Pass），移动端中低端 GPU 开销 `< 0.15 ms/帧`；600 点矢量仅在“落笔/换款确认”时光栅化 1 次（耗时 `< 4 ms`），拖拽时走 uniform 矩阵变换零 CPU 阻塞。

---

## 五、硬指令 #10：`.studio-vendor/` 工作区隔离 GitHub 候选（严禁全局安装）

> 严格执行章程第 10 条：**绝对禁止** `npm -g`、`pip` 全局安装或写入 `~/.gemini` / `~/.codex`；若 Stage 2 获批，仅拉取至本仓库 **`.studio-vendor/`** 并在 [VENDOR-REGISTRY.md](../VENDOR-REGISTRY.md) 登记来源 URL、commit 与 `LICENSE`。

| 仓库名 | 真实核验 URL | 开源协议 | 核心技术与活跃度 | 对 04 号管线的入库价值 |
|---|---|---|---|---|
| **`techinz/blender-batch-lightmap-baker`** | https://github.com/techinz/blender-batch-lightmap-baker | **MIT** | Blender Python 批量 Lightmap 烘焙（适配 Three.js / glTF `TEXCOORD_1` 管线） | **首选入库**：协同 `ssh 100` 无头 Blender，一键批烘 1F 石膏墙与店装软阴影/间接光 Lightmap，直接释放移动端实时光源压力 |
| **`gkjohnson/three-gpu-pathtracer`** | https://github.com/gkjohnson/three-gpu-pathtracer | **MIT** | Three.js 生态最成熟的 GPU 路径追踪器 | **离线参照标尺**：仅用于开发期/Stage 3 参考对比“物理真实 3000K 漫反射弹射”，帮助校准实时 ACES/AgX 与烘焙 Lightmap 曝光（**不打入客户端正式包体**） |
| **`N8python/n8ao`** | https://github.com/N8python/n8ao | **CC0-1.0（Public Domain）** | 轻量高性能屏幕空间环境遮蔽算法（注意 npm 元数据偶标 ISC，仓库本体 `LICENSE` 为 CC0-1.0） | **参考算法**：在桌面端 `?mode=enhanced` 评估接触阴影增强或借鉴其半分辨率降噪着色思路（赛马 `?mode=parity` 禁用） |

### 5.1 硬指令 #13 补充：写实人物（皮肤 SSS / 眼球折射 / 各向异性发丝）配对开源着色器

> 用于与 `06c` 筛选出的 GitHub 成熟开源人物模型配对，一律严格保持 MIT/Apache-2.0/BSD 干净许可：

| 仓库名 | 真实核验 URL | 开源协议 | 覆盖能力 | 与 `06c` 成熟人物的配对价值 |
|---|---|---|---|---|
| **`creategamecharacters/threejs-hair-shader`** | https://github.com/creategamecharacters/threejs-hair-shader | **MIT** | Three.js **WebGL + WebGPU 双管线发丝卡片（Hair Card）着色器**；opaque + blended 双 Pass 免重型 MSAA，生产验证 | **首选发丝配套**：直接解决 `cust_woman_base`（6,944 面 HairCards）及新引入开源写实人物的发丝硬边锯齿与“塑料铁丝感”，移动端开销极低 |
| **`zulubo/EyeShader`** | https://github.com/zulubo/EyeShader | **MIT** | 经典多通道 PBR 眼球着色器（原本 Unity，**社区已有 Three.js 移植先例**），涵盖角膜球顶 Snell 折射（IOR ≈ 1.376）、虹膜凹陷视差、角膜环（Limbal Ring）与湿润高光 | **眼球算法蓝本**：配合 `Wolf3D_Eye` 修复及 `06c` 写实人物双层眼模型，移植其角膜折射+虹膜视差至 TSL / Babylon Node Material |
| **`farazzshaikh/THREE-CustomShaderMaterial`** | https://github.com/farazzshaikh/THREE-CustomShaderMaterial | **MIT** | 在标准 `MeshPhysicalMaterial` 上低侵入注入自定义顶点/片元 GLSL 逻辑 | **WebGL2 兼容备选**：主线优先 Three.js `r188` 原生 **TSL / `MeshSSSNodeMaterial`**（MIT）；若需针对老版 WebGL2 兼容注入 Penner Pre-Integrated SSS 或 600 点印花混合，可作安全过渡层 |

> **Babylon.js `9.x` 原生对位（MIT，零额外入库）**：`PBRMaterial.subSurface`（SSSS 散射剖面 + 厚度图）、`PBRMaterial.clearcoat`（湿润角膜双高光）与 `PBRMaterial.anisotropy`（各向异性发丝高光）已原生内建，直接按上述参数表装配即可。

> **尽职排雷（明确排除或审慎登记的常见着色器库）**：
> - **`patriciogonzalezvivo/lygia`**：实查为 **Prosperity License + Patron License 双许可（非 MIT）**，商用项目需赞助/Patron 授权，**禁止擅自拉入本项目**！
> - **`pmndrs/postprocessing`**：实查为 **Zlib License**（虽允许商用，但本项目主线走向 WebGPU + TSL 原生管线，避免额外引入旧版 WebGL `EffectComposer` 生态造成 r188 兼容负担）。
> - **`mrdoob/three.js` 内建 `MeshSSSNodeMaterial` / `webgpu_materials_sss`**：已随主仓库 **MIT** 提供，无需重复入库。

---

## 六、Stage 2 跨岗位对齐清单

1. **给 `03-engine-architect`**：Stage 3 三强 `?mode=parity` 锁死 ACES Filmic + `exposure=1.0` + `PCFShadowMap`（禁 `PCFSoftShadowMap`）；Babylon.js `9.x` 须记录点光单位换算并对齐石膏墙均值亮度误差 ≤ ±5%。
2. **给 `05-asset-streaming`**：全员角色/店装需优先打包 **KTX2（iOS 优先 ASTC）** 与 **MikkTSpace `TANGENT`**；`fleur_main_shell_v3.glb` 预留 `TEXCOORD_1` 非重叠 UV 供 `ssh 100` 烘焙 Lightmap。
3. **给 `06-face-animation`**：确认 `Wolf3D_Eye` 单独材质槽且排查 ORM `roughnessMap` 覆盖；High-to-Low 法线烘焙严守 `Shade Smooth → Triangulate(Keep Normals) → Bake → Weighted Normals` 顺序。
4. **给 `11-qa-benchmark` / `12-player-critic`**：`CAM_FACE_CLOSEUP` 重点查验：① 眼角膜双高光是否点亮不再死眼；② 下颌/耳根有无折角黑线与 `mediump` 色带；③ 粗麻/羊绒/石膏在 `?mode=enhanced` 是否摆脱塑料反光；④ 600 点印花是否随褶皱起伏。

### 6.1 已对齐 `06c-github-human-assets.md` 材质配对决议（硬指令 #13 闭环）
1. **SSS 标定金标准**：仅在离线/校准场景用 Three.js 内置 **`LeePerrySmith`（CC BY 3.0，需保留署名、不进正式店面）** 统一对齐三强引擎的 Pre-Integrated SSS + Dual-Lobe Specular + `precision highp float`。
2. **Hero 材质同源铁律**：
   - `memoriesrohit/avatar-studio`（MIT，Rocketbox `<10K` + 52 ARKit）直配 Pre-Integrated SSS + 湿润角膜（`roughness ≤ 0.08, clearcoat = 1.0`）+ `zulubo/EyeShader` 角膜折射蓝本；
   - `ffunch/vrm-avatar-maker`（MIT + CC0）导出后**必须在 Blender 无头 strip `VRMC_materials_mtoon` 并转为统一 `KHR_materials_pbrMetallicRoughness`**，严禁二次元 MToon 与写实亚麻/羊毛/石灰石店装割裂同框。
3. **发丝与微法线协同**：`creategamecharacters/threejs-hair-shader`（MIT，双 Pass 免 MSAA）配发丝卡片；`boytchev/tsl-textures`（MIT）评估用于程序化织物微法线/灰泥肌理减包体。
4. **Crowd 性能护栏**：`c-frame/valid-avatars-glb`（MIT，远景人群）**严禁开启全屏 SSSS 预通道**，统一降级为轻量共享材质 + 零 LUT Wrap Diffuse（`wrap=0.28`）。
