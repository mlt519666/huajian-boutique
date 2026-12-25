# 《人靠衣装》工业级混合写实 3D 人物资产与渲染管线文档（`preview/qa-m43`）

> **核心定位**：LLM 不负责用程序化几何拼凑照片级人脸，而是提供完整的 **资产规格 + CC4/MD/Blender/Mixamo 自动化管线 + Three.js 写实渲染/伪 SSS/LOD/动画状态机/特写混合层**。当前仓库已自带 5 套 53 骨骼可运行 PBR 人物 GLB（含真实 LOD0/1/2）与 4 张电影级半身特写 WebP，后续美术师在 **Character Creator 4 (CC4) + Marvelous Designer (MD) + Mixamo** 产出的高精资产，只需按本清单导出覆盖 `public/models/chars/*.glb` 即可**零代码热替换**。

---

## 一、角色资产映射表（模型 / 骨骼 / 动作 / LOD / VRAM / 包体预算）

配置文件：[public/models/chars/manifest.json](../public/models/chars/manifest.json)

| 角色 ID | 店内岗位 / 客群 | 渲染分层 | 3D LOD0 / LOD1 / LOD2 | 骨骼规范（自动映射） | 动作状态机 (`char-anim.js`) | PBR 材质与着色器 | 2D 特写框资产 | 包体预算 | 单层 VRAM |
|---|---|---|---|---|---|---|---|---|---|
| `hero_staff_female` | 女店员/店长（`cashier`, `stylist`, `tailor`, `promoter`, `barista`） | **Hero 3D + 右下角特写** | `hero_staff_female.glb` (LOD0 ≤24k) / `_lod1.glb` (≤9.5k) / `_lod2.glb` (≤3.5k) | 53 骨 `HM08_Game53`（自动兼容 `CC_Base_*` / `mixamorig:*`） | `Idle`, `Walk`, `CarryBox`, `Checkout`, `Talk`, `Tailor` + 3.2m 头部 LookAt IK | 预积分伪 SSS 皮肤 + 眼部 Clearcoat + Alpha 发片卡 + 亚麻微绒 Sheen + 祖母绿真丝 | `/portraits/staff_female_welcome.webp` (49 KB) | LOD0 ≤2.5MB / LOD1 ≤1.1MB | ~9.5 MB（同角色多实例共享材质与贴图） |
| `hero_staff_male` | 男店员/理货员（`merchandiser`, 男收银） | **Hero 3D + 右下角特写** | `hero_staff_male.glb` / `_lod1.glb` / `_lod2.glb` | 同上（共享 53 骨） | `Idle`, `Walk`, `CarryBox`（双手抱牛皮纸箱）, `Restock`, `HandOver` + LookAt IK | 预积分伪 SSS 皮肤 + 焦糖棕精纺毛呢法线/Sheen + 棕德比皮鞋 Clearcoat | `/portraits/staff_male_ready.webp` (39 KB) | LOD0 ≤2.1MB / LOD1 ≤1.0MB | ~8.8 MB |
| `hero_cust_qipao` | 旗舰女顾客（国风/礼服/VIP 委托） | **Hero 3D + 右下角特写** | `hero_cust_qipao.glb` / `_lod1.glb` / `_lod2.glb` | 同上（共享 53 骨） | `Idle`, `Walk`, `HoldBag`, `Browse`, `Fitting` + LookAt IK | 预积分伪 SSS 皮肤 + 桃香槟暗纹提花缎面（Iridescence + Sheen）+ 深蓝荔枝纹牛皮凯莉包 | `/portraits/cust_qipao_browse.webp` (39 KB) | LOD0 ≤2.5MB / LOD1 ≤1.1MB | ~9.0 MB |
| `cust_woman_base` | 日常女顾客（通勤/潮流/度假/性价比/亲子） | **LOD1 共享骨架换装 + 特写** | 默认加载 `_lod1.glb` (≤9k) / 远景 `_lod2.glb` (≤3.2k) | 共享 53 骨 | 复播 `Idle`, `Walk`, `Browse`, `Fitting` | 共享皮肤/眼瞳材质，仅克隆 `Mat_Top`/`Mat_Bottom`/`Mat_Hair`/`Mat_Accent` 4 个换色槽 | `/portraits/cust_commute_browse.webp` (91 KB) | ≤1.1 MB | ~4.2 MB（全场共享贴图） |
| `cust_man_base` | 日常男顾客（商务/街头） | **LOD1 共享骨架换装 + 特写** | 默认加载 `_lod1.glb` (≤8.5k) / 远景 `_lod2.glb` (≤3.0k) | 共享 53 骨 | 复播 `Idle`, `Walk`, `Browse`, `Fitting` | 共享皮肤/眼瞳材质，仅克隆 4 个换色槽 | `/portraits/staff_male_ready.webp` | ≤1.0 MB | ~3.8 MB |
| 街区/扶梯/远景人流 | `streetWalkers`, `transitShoppers`, `upperShoppers` | **纯 LOD2 降级（不弹特写）** | 强制 `_lod2.glb` (≤3.5k)，关闭投影与物理 Clearcoat，>11m 15Hz 动画降频 | 共享 53 骨 | 仅 `Idle` / `Walk` | `MeshStandardMaterial` 轻量化共享材质 | 无 | 0 额外包体 | 0 额外 VRAM |

---

## 二、CC4 / Marvelous Designer / Mixamo → Three.js 热替换流程

1. **角色底模（CC4 / MetaHuman / Daz）**：在 CC4 中导出 Game Base + FBX（`Meters`, `Y-Up`），勾选 `Embed Textures`，贴图 2K（脸/身体）+ 1K（眼/发片）。
2. **高定服装（Marvelous Designer）**：制作米灰西装、焦糖棕马甲、桃香槟旗袍与墨绿丝巾的真实物理褶皱，重拓扑至 8k–12k 面并烘焙 Normal + AO，在 Blender 中绑定至同一骨架并删除衣服下完全遮挡的躯干内层皮肤。
3. **动作绑定（Mixamo / ActorCore）**：动作名称统一命名为 `Idle`, `Walk`, `CarryBox`, `Checkout`, `Talk`, `Browse`, `Fitting`, `HoldBag`, `HandOver`（`public/char-anim.js` 自动大小写模糊匹配）。
4. **一键生成 LOD0 / LOD1 / LOD2 并落地**：
   ```powershell
   blender --background --python-exit-code 1 --python blender_assets/character_pipeline/import_cc4_md_export_glb.py -- `
     --input C:\assets\cc4_female_manager.fbx `
     --out-dir public/models/chars `
     --name hero_staff_female `
     --target-height 1.66
   ```
5. **可选 Draco / WebP / KTX2 二次极限压缩**（压缩后单 Hero 包体可压至 `≤1.2 MB`）：
   ```powershell
   pwsh -File blender_assets/character_pipeline/optimize_glb.ps1 -InDir public/models/chars -TextureFormat webp -Draco
   ```

---

## 三、Three.js 写实渲染与特写层代码结构（不破坏原玩法与 34 项测试）

- **`public/glb.js`**：
  - 保留旧静态 `loadGLB` 兼容；新增 `loadSkinnedCharacterGLB`（内置可选 `DRACOLoader` / `KTX2Loader` 挂钩）、`cloneSkinnedCharacter`（**共享皮肤/眼瞳材质，杜绝贴图翻倍泄露**）、`BONE_ALIAS`（兼容 `HM08_Game53` / `Mixamo` / `CC4` / `Rigify`）与 **`onBeforeCompile` 预积分伪 SSS 皮肤着色器**（沿明暗交界线叠加暖桃红次表面透射包络）。
- **`public/char-anim.js`**：
  - `SkinnedAvatarController` 完整动作状态机（`idle` / `walk` / `carry_box` / `checkout` / `talk` / `browse` / `fitting` / `tailor`），含平滑 `crossFadeTo`、3.2m 头部 LookAt 视线追踪 IK、程序化微交互叠加（收银手势、改衣动作、交谈轻点头）及远景人群 15Hz 动画降频。
- **`public/scene.js` + `public/workshop.js`**：
  - 基于 `public/models/chars/manifest.json` 优先加载分级 LOD（Hero 员工/VIP 用 LOD0+LOD1，普通顾客直接用 LOD1，街区/扶梯/远景人流强制用 LOD2），同屏三角面与纹理显存严守红线，同时 100% 保留碰撞、寻路、工位交互半径、3 层/8 层扩建、联机与 `window.floor3d.debug()` 契约。
- **`public/portrait-closeup.js` + `public/style.css`**：
  - 右下角电影级预渲染半身特写层（HTML5 `popover="manual"` 顶层定位，`pointer-events: none` 不抢测试点击），收银/员工面板/改衣/VIP 委托自动滑出、退出即收起回到纯 3D 全身视角。
