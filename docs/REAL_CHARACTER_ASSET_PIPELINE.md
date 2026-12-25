# 花间衣舍（huajian-boutique · preview/qa-m43）真实写实人物 GLB 资产管线与导出规范

> **铁律声明**：本项目**永久禁止**使用 Three.js / Blender 代码图元（`Sphere/Cylinder/Lathe/Tube`）拼装程序化假人、块状头发或数学正弦走路动画。所有上线人物、服装、发型与动作均必须来自专业 3D 资产软件（**Character Creator 4 / MetaHuman / Daz3D + Marvelous Designer / Clo3D + Mixamo / ActorCore**）导出的高精 `.glb` 资产，代码层只负责 **GLB 加载、骨骼重定向、换装挂点、LOD/VRAM 预算、写实 PBR/SSS 渲染与近景半身特写层**。

---

## 一、正式资产目录结构（`public/assets/`）

> **仓库 `blender_assets/` 现有资产审计结论**：已核查 `huajian-realistic-3d-m43/blender_assets/` 与 `public/models/`。当前仓库已有高精实景家具、手提包（`public/models/cat_bag.glb`）与黄铜扫码枪（`public/models/scanner_wireless_brass.glb`），可直接挂载于角色骨骼插槽；但 **`blender_assets/` 内尚无外部 CC4 / MD 写实人物高模 GLB**（仅有旧脚本与导出工具），因此现阶段使用官方 MIT 开源动捕人形占位模型验证管线，放入你的外部高精 GLB 后零代码自动切换。

```text
huajian-realistic-3d-m43/public/assets/
├── characters/
│   ├── character_manifest.json           # 角色总映射清单（生产路径优先，缺失时自动回退真实人形占位）
│   ├── clerk_female.glb                  # 【待放入】女店员（低发髻+米灰西装+白衬衫+墨绿丝巾+胸牌）
│   ├── clerk_male.glb                    # 【待放入】男店员（短发+白衬衫+棕马甲+深灰西裤+棕皮鞋）
│   ├── customer_female_qipao.glb         # 【待放入】VIP 女顾客（长卷发+桃香槟缎面旗袍+深蓝手提包+高跟）
│   ├── customer_variants/                # 【待放入】普通顾客多体型/年龄变体（LOD1/LOD2）
│   └── placeholders/                     # 【当前占位验证资产 · 官方 Three.js/Mixamo MIT 开源】
│       ├── Michelle.glb                  # 真实人形女模（3.2 MB，Mixamo 65骨）
│       ├── Soldier.glb                   # 真实人形男模 + 真实光学动捕 Idle/Walk/Run（2.1 MB）
│       └── Xbot.glb                      # 真实动捕动作验证模（agree/headShake 等，2.86 MB）
├── animations/                           # 【待放入】统一 Mixamo/CC4 骨架动捕动作库（idle/walk/talk/carry_box/hold_bag/scan_checkout/hand_over/browse/fitting.glb）
└── portraits/                            # 【已就绪】右下角电影级高精半身特写层（217 KB WebP）
    ├── clerk_female_closeup.webp
    ├── clerk_male_closeup.webp
    ├── customer_closeup.webp
    └── customer_vip_alt.webp
```

> **近景照片级特写层**：位于 `public/portraits/*.webp`（总包体仅 `217 KB`），当玩家靠近员工/VIP、打开收银台或店员面板时在右下角弹出高精半身特写框，避免 WebGL 实时渲染 4K 发丝导致 3 层店铺爆显存。

---

## 二、正式角色资产规格表（供 3D 美术 / 外包 / 自制验收）

| 资产分级 | 典型角色 | 三角面预算（LOD0 / LOD1 / LOD2） | 骨架标准 | UV 与贴图通道 | 纹理尺寸与压缩 | 单角色显存预算 |
|---|---|---|---|---|---|---|
| **Hero 员工 / VIP** | 女店长、男理货、旗袍 VIP（共 3 名） | **30K–38K** / 12K–15K / 4.5K–5.5K | **CC4 Game Base** 或 **Mixamo 65 骨**（支持 `CC_Base_*` / `mixamorig:*` 自动识别） | UDIM 合并为 3 张图集（头部/身体皮肤、服装、发片 Alpha）；通道：`BaseColor(sRGB) + Normal + Roughness + Metallic + AO + Skin Thickness(可选)` | 头部 `2K`、服装 `2K`、发片 `1K RGBA`；导出 `GLB + Draco/Meshopt + KTX2(UASTC/ETC1S)` | **≤ 12 MB**（LOD0）/ ≤ 4 MB（LOD1） |
| **Crowd 普通顾客** | 各年龄/体型男女与儿童客流 | 无 LOD0，仅 **8K–11K（LOD1）** / **3K–4K（LOD2）** | 与 Hero **100% 同源骨架**，零成本复用全套动捕动作库 | 单张 `1K` 角色图集 + `1K` 可染色服装图集（`Mat_Top` / `Mat_Bottom`） | `1024px` KTX2 / WebP，支持多材质实例共享贴图 | **≤ 3.5 MB**（多实例共享贴图） |
| **发片头发（Hair）** | 盘发、大波浪、Bob、短发、双马尾 | 3K–6K（发片卡多层叠加，**严禁实时毛发曲线/块状管体**） | 绑定 `Head` 骨（长发尾可带 2-3 根辅助摆动骨） | `BaseColor + Alpha + Strand Normal + Flow/Anisotropy` | `1024px PNG/KTX2`，`alphaMode: MASK (cutoff 0.32)` | 含在角色总预算内 |
| **单层总显存上限** | 3–8 层精品店并发（含家具+货品+角色） | 同屏动态人物 ≤ 16 人（≤3 Hero + ≤13 Crowd） | 远距 >10.5m 动画降频至 15Hz | 相同底模共享未染色贴图，零重复上传 GPU | 移动端单层角色总显存 **≤ 64 MB**；桌面端 **≤ 128 MB** | 实测帧率 **≥ 55 FPS** |

---

## 三、从 CC4 + Marvelous Designer + Mixamo 导出到本项目的精确步骤

### Step 1 · 人物底模与脸部（Character Creator 4）
1. 在 **CC4** 中使用 `Headshot 2` 或亚洲写实预设捏出各年龄/性别/胖瘦体型（女店长、男理货、旗袍 VIP、熟龄名媛、微胖绅士、7-8 岁儿童）。
2. 在 **Hair** 面板选用标准**发片卡发型（Hair Card）**，确保头皮自然、发际线柔和。
3. 执行 **`Modify → Convert to Game Base`**（减面并合并皮肤材质至标准 Game 骨架），勾选 **`InstaLOD`** 生成 3 级 LOD（`LOD0 ~35K` / `LOD1 ~14K` / `LOD2 ~5K`）。

### Step 2 · 真实布料裁剪与褶皱（Marvelous Designer / Clo3D）
1. 将 CC4 人物以 `A-Pose` 导入 **Marvelous Designer**，制作真实西装翻领、羊毛马甲、缎面旗袍、丝巾、百褶裙等版型并完成布料物理结算。
2. 在 MD 中执行 **Remesh / Quad Retopo**（导出中模布料网格，厚度仅做领口/袖口/下摆翻边），在 **Substance Painter** 或 MD 内烘焙高模褶皱到 **Normal + AO + Roughness**。
3. 将服装穿回 CC4 角色并执行 **`Transfer Skin Weights`**（传递蒙皮权重，关闭被衣物完全遮挡的底层人体皮肤 `Hide Body Mesh Tool`，既省 40% 面数又彻底杜绝穿模）。

### Step 3 · 真实光学动捕动作（Mixamo / ActorCore）
1. 前往 **Mixamo** 或 **Reallusion ActorCore**，下载真实人类光学动捕循环动作（导出格式 `FBX Binary`，勾选 **`In Place`** 原地循环、**`Without Skin`**）：
   - `Idle`（自然呼吸与重心微移）、`Walk`（自然对侧摆臂步态）、`Run`、`Talk / Agree`、`CarryBox`、`Checkout`。
2. 本项目的 `public/char-asset-pipeline.js` 内置了 **`retargetClipToSkeleton()`**，可把一套标准 Mixamo 动捕包自动重定向到所有 CC4 / Mixamo / ReadyPlayerMe / VRM 角色上，**彻底消除人工关键帧的僵硬与同手同脚**。

### Step 4 · 导出 GLB、压缩与零代码替换上线
1. 在 CC4 中选择 **`File → Export → FBX (Clothed Character)`**（预设 `Blender` 或 `Unity 3D`），或在 Blender 中导入 FBX + 挂入 Mixamo 动作 NLA 轨道后导出 **glTF Binary (`.glb`)**：
   - 勾选：`Apply Modifiers`、`+Y Up`、`Skinning`、`Animations`、`Compression (Draco)`。
   - **材质命名规范**（让 `public/char-asset-pipeline.js` 自动挂载对应高级 PBR Shader）：
     - 皮肤包含 `Skin_` 或 `CC_Base_Body` → 自动挂载**预积分伪 SSS 皮肤着色器**
     - 眼球包含 `Std_Eye` / `Cornea` → 自动挂载**高光湿润清漆角膜**
     - 头发包含 `Hair` → 自动挂载**双面 Alpha-Cutout + 各向异性光泽**
     - 丝绸/旗袍/丝巾包含 `Silk` / `Satin` / `Brocade` → 自动挂载**丝绸 Sheen + 微虹彩**
     - 毛呢/亚麻包含 `Wool` / `Linen` / `Twill` → 自动挂载**织物微绒 Sheen**
     - 皮鞋/皮包包含 `Leather` / `Calfskin` → 自动挂载**皮革清漆（不会误判为皮肤）**
2. 可选命令行进一步瘦身（推荐安装 `@gltf-transform/cli`）：
   ```bash
   gltf-transform optimize staff_female_lod0.glb staff_female_lod0.glb --compress meshopt --texture-compress webp --texture-size 2048
   ```
3. **零代码上线**：将导出的 `.glb` 按第一节路径放入 `public/assets/characters/hero/`（如 `staff_female_lod0.glb`），刷新页面或拖拽进本地验证台即可**自动替换占位模型生效**，不破坏 `preview/qa-m43` 任何 3 层扩建、收银、改衣、联机、存档或 `34/34` 自动化测试！
