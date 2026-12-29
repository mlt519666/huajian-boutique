# 花间衣舍（huajian-boutique）· 方案 E+B 融合版「高定雕塑人物 × 全年龄温暖阵容」正式角色资产制作圣经

> **确立美术签名**：**「温润哑光巴黎高定雕塑人物 × 100% 超写实高定织物与鞋包」**  
> 兼具 **方案 E** 的极致去 AI 味艺术辨识度、零恐怖谷、超低显存开销，以及 **方案 B** 的全年龄/全身高/全胖瘦治愈生活阵容；100% 适配已验证通过的 `public/char-asset-pipeline.js` 真实外部 GLB + 真人光学动捕管线（不改动 `preview/qa-m43` 任何玩法、3 层扩建、收银、联机与 `34/34` 测试）。

---

## 一、核心材质公理（为什么 E+B 是 WebGL 3D 最优解？）

| 部位 | 方案 E+B 专属材质标准 | WebGL Shader 参数（已内置兼容） | 工程收益 |
|---|---|---|---|
| **面部与手部（雕塑灵魂）** | 温润哑光素瓷 / 柔和手雕感肌肤（保留东方骨相与温和微微笑意，弱化杂乱毛孔与油光） | `roughness: 0.56–0.62`，`sheen: 0.35`（暖桃色 `#f4c0a8`），轻度预积分伪 SSS，**仅需 1K 贴图** | **零写实恐怖谷**；任意楼层光照下都显得高级温润，显存比 4K 写实皮肤省 **75%** |
| **发型（利落雕塑发束）** | 干净利落的层次化雕塑发束体块 + 细腻顺滑梳理法线 + 丝缎光泽（**无需复杂 4K 半透 Alpha 叠层**） | `roughness: 0.36–0.40`，`sheen: 0.52`，`clearcoat: 0.14`，单张 512–1024px 梳理法线共享 | 彻底消除 WebGL 透明排序穿帮与锯齿，手机端 60 FPS 无压力 |
| **服装与鞋包（100% 超写实反差）** | **Marvelous Designer 真实裁剪褶皱 + Substance 织物 PBR**（粗纺亚麻、人字纹羊毛、刺绣真丝、荔枝纹小牛皮、拉丝黄铜） | 沿用店内高精货品同款 PBR 材质规范（`Normal + Roughness + Sheen / Clearcoat`），`1K–2K WebP/KTX2` | 与你已精雕好的店铺装修、货架、包包和鞋履达到 **100% 统一质感**，视觉反差极高级 |

---

## 二、6 位核心全年龄角色正式制作清单（对应 `public/assets/characters/`）

| 序号 | 角色槽位 & 目标文件名 | 年龄 / 身高 / 体态 | 雕塑发型与神态 | 100% 写实服饰与挂件 | 级别 & 面数预算（LOD0 / LOD1 / LOD2） | 单角色显存预算 |
|---|---|---|---|---|---|---|
| **01** | **女店长（核心 Hero）**<br/>`clerk_female.glb` | 27岁 · 1.66m · 纤细优雅 | 利落低盘发 + 柔美侧缕；温婉迎宾微笑 | 米灰亚麻绑带西装 + 象牙真丝衬衫 + 墨绿植物纹丝巾 + 亚麻阔腿西裤 + 乐福鞋；右手插槽可挂 `scanner_wireless_brass.glb` | **Hero**<br/>28K / 12K / 4.5K | **≤ 7.5 MB** |
| **02** | **男理货（核心 Hero）**<br/>`clerk_male.glb` | 27岁 · 1.79m · 挺拔匀称 | 雕塑感利落纹理偏分短发；阳光从容半笑 | 立领白亚麻挽袖衬衫 + 焦糖人字纹羊毛马甲 + 暖卡其西裤 + 棕擦色德比鞋；双手可抱牛皮纸礼盒/货箱 | **Hero**<br/>28K / 12K / 4.5K | **≤ 7.5 MB** |
| **03** | **VIP 女顾客（核心 Hero）**<br/>`customer_female_qipao.glb` | 29岁 · 1.68m · 高挑曼妙 | 温润暖棕法式大波浪雕塑卷发；优雅微笑 | 锈橘/杏桃刺绣真丝亚麻改良旗袍/茶歇裙 + 左手插槽挂深蓝荔枝纹凯莉包 (`cat_bag.glb`) + 裸色小猫跟 | **Hero**<br/>30K / 13K / 5K | **≤ 8.0 MB** |
| **04** | **年轻少女顾客（客流变体 A）**<br/>`customer_variants/girl_22_lod1.glb` | 22岁 · 1.59m · 娇小灵动 | 俏皮半丸子头/法式内扣 Bob；明朗甜笑 | 奶油黄泡泡袖棉衬衫 + 浅丹宁蓝百褶 A 字中裙 + 象牙平底鞋（支持上衣/裙子动态换色） | **Crowd**<br/>— / 10K / 3.8K | **≤ 3.5 MB** |
| **05** | **熟龄微胖绅士（客流变体 B）**<br/>`customer_variants/gent_49_lod1.glb` | 49岁 · 1.81m · 宽肩微胖 | 银棕微霜利落背头；温和沉稳微笑 | 燕麦灰亚麻休闲西装 + 深海军蓝针织 Polo + 暖灰休闲西裤 + 棕色乐福鞋 | **Crowd**<br/>— / 10K / 3.8K | **≤ 3.5 MB** |
| **06** | **亲子童装女童（客流变体 C）**<br/>`customer_variants/kid_girl_7_lod1.glb` | 7岁 · 1.22m · **真实 1:5.2 童身比例** | 双麻花辫配珊瑚丝带蝴蝶结；纯真开心笑容 | 奶杏瑞士波点娃娃领百褶连衣裙 + 白色短袜 + 棕色玛丽珍皮鞋 | **Crowd**<br/>— / 9K / 3.5K | **≤ 3.0 MB** |

> **整层 6 人全年龄显存汇总**：3 名 Hero（23 MB）+ 3 类 Crowd 变体复用贴图（10 MB）= **仅 ~33 MB**（远低于移动端 `64 MB` 单层显存红线！），且已完全备齐真人光学动捕库（`public/assets/animations/idle.glb`、`walk_female.glb`、`walk_male.glb`、`run.glb`、`talk.glb`、`browse.glb`）。

---

## 三、如何制作 / 定制这 6 个 `.glb`（零代码无缝接入当前管线）

### 统一技术交付硬性规范（自制或发外包直接照抄）
1. **骨架**：统一 **Mixamo / ReadyPlayerMe 标准人形骨架**（`Hips / Spine / Spine1 / Spine2 / Neck / Head / LeftArm ...`，与我们 `public/assets/animations/*.glb` 100% 零重绑对接！）。
2. **表情 Morph（ARKit 精选 12 通道即可）**：`eyeBlinkLeft/Right`、`mouthSmileLeft/Right`、`cheekSquintLeft/Right`、`browInnerUp`、`jawOpen` —— 我们已写好的 `RealCharacterController` 会自动驱动自然眨眼、温暖微微笑容与说话嘴型！
3. **单位与朝向**：米制（1 unit = 1m）、`+Y Up`、脚底贴地 `Y = 0`、面向 `+Z`。
4. **制作软件推荐路径**：
   - **人物与雕塑发型**：`Character Creator 4`（或 `Blender Sculpt` / `ZBrush`）雕出温润哑光骨相与利落发束；
   - **100% 写实服装**：`Marvelous Designer / Clo3D` 真实打版模拟褶皱 → 拓扑减面 → `Substance Painter` 烘焙法线与粗纺亚麻/羊毛/真丝 PBR；
   - **减面压缩导出**：`gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 1024`（Hero 服装可用 `2048`）。
5. **右下角近景半身特写层**：每个角色配套导出 1 张 `512×640` 高精 WebP 半身特写放入 `public/assets/portraits/`（如 `clerk_female_closeup.webp`），近身对话/收银时自动弹出。
6. **验收上线**：把导出的 `.glb` 直接拖进 `http://127.0.0.1:8776/real-character-stage.html` 实测走路、眨眼、显存，确认无误放入 `public/assets/characters/` 即可零代码生效！
