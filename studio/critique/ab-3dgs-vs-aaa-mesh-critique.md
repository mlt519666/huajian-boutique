# 双轨 A/B PK 终裁报告：Track A（可驱动 3DGS） vs Track B（次世代 2K Mesh）

- **主审**：`12-player-critic`（玩家体验批判官 / 「人物建模批判小组 `12+11+17`」主审）
- **实测基准**：AMD Radeon 780M 真硬件 GPU（`errors: []` / `http404s: []`）· [17c-3dgs-vs-aaa-mesh-lab.md](../research/17c-3dgs-vs-aaa-mesh-lab.md) 100 分制 6 维度 · `E:\huajian-boutique\studio\benchmarks\screenshots\stage7-fleur-1f\`
- **已亲眼核查实证图**：`mother_vs_game_dual.png`、`mother_vs_game_mesh.png`、`gs_face_front.png`、`gs_back_bun.png`、`gs_full_body.png`、`mesh_face_front.png`、`mesh_face_3q.png`、`mesh_eye_macro.png`、`mesh_back_bun.png`、`mesh_full_body.png`、`ui_print_studio.png`、`mobile_390x844.png`

---

## 一、100 分制 6 维度公平盲测评分表

| 评分维度（权重） | **Track A：Canonical 3DGS**<br>(`clerk_01_3dgs/model.ply`, `70,350` 点) | **Track B：次世代 2K Mesh**<br>(`clerk_01_cinema.glb` / `mobile.glb`) | 差距 | 逐像素与实测硬证据 |
| :--- | :---: | :---: | :---: | :--- |
| **1. 视觉真人度（25）**<br>`< 16` 淘汰 | **`7.0` 🔴 淘汰** | **`19.5`** | **`+12.5`** | • **Track A**：`gs_face_front.png`（`~0.64 m` 近景）**整张脸、脖颈、肩部布满密集黑色孔洞与碎点间隙**，像被撒满芝麻的破裂石膏；`gs_full_body.png` 远景也呈毛绒模糊蜡像感。<br>• **Track B**：`mesh_face_front.png` / `mesh_face_3q.png` 皮肤温润连续、骨相端正贴近母图；诚实扣 `5.5` 在 `mesh_eye_macro.png` 瞳孔较 R3 `sophia` 偏暗哑少明亮窗光角膜高光、胸口微弱矩形投影肤色缝。 |
| **2. 发丝立体度与透明度（20）** | **`8.5`** | **`14.5`** | **`+6.0`** | • **Track A**：`gs_back_bun.png` 后脑与马尾充斥**圆形高斯斑点颗粒与撕裂白/黑缝**，完全谈不上发丝质感。<br>• **Track B**：`mesh_back_bun.png` 发束连贯顺滑、光泽自然；扣 `5.5` 在**整体仍偏短马尾而非母图圆润低发髻**。 |
| **3. 动态光照响应（15）**<br>烘焙死光 `≤ 6` | **`3.5` 🔴** | **`13.0`** | **`+9.5`** | • **Track A**：原生烘焙静态环境光，**无法真实响应店内 3000K 暖灯、侧逆窗光与动态阴影**，直接压红线。<br>• **Track B**：完整 PBR 材质响应实时主辅光与地面软阴影（`loco_walk_side.png` / `desktop_follow_hero.png`）。 |
| **4. 600 点印花与「一模多皮」（15）**<br>商业生死线 `≤ 3` | **`1.5` 🔴** | **`14.0`** | **`+12.5`** | • **Track A**：因 **`uUseSkinning = 0.0`**，`gs_full_body.png` **整个人卡在僵直 A-Pose 无法走路/跑步/换装**，且点云无连续 UV 无法贴合 600 点印花。<br>• **Track B**：完整骨骼驱动 `idle/walk/run`、`mobile/cinema` 双档无缝切换、支持一模多皮换色与 `ui_print_studio.png` 实时印花。 |
| **5. 移动端 64 MB 降级（15）** | **`4.0`** | **`14.5`** | **`+10.5`** | • **Track A**：`70,350` splats 缺乏可用移动端 LOD，删点只会更糊更破。<br>• **Track B**：`clerk_01_mobile.glb` 实测 `390×844` 4× CPU 节流下 **`55.73 MiB VRAM (≤ 64 MiB)`、`49.8 FPS`、`162 DC`**！ |
| **6. PC 端 FPS & VRAM（10）** | **`7.5`** | **`8.5`** | **`+1.0`** | • **Track A**：`77.1 FPS` / `97.91 MiB` / `174 DC` / `330,358 tris`（帧率略高 `+2.9` 系静态未蒙皮假象，显存反而更高 `+6.2 MiB`）。<br>• **Track B**：**`74.2 FPS` / `91.73 MiB` / `194 DC` / `213,822 tris`**，综合效率更稳。 |
| **合计总分（/100）** | **`32.0 / 100` 🔴** | **`84.0 / 100` 🟢** | **`+52.0`** | **Track B 次世代 Mesh 碾压性胜出** |

---

## 二、正式裁决与后续定位

1. **正式默认入口锁定：`?charMode=mesh`**（PC 自动加载 `clerk_01_cinema.glb`，移动端 `390×844` 自动切 `clerk_01_mobile.glb`）。
2. **`?charMode=3dgs` 降级为对照切换轨**（保留在「店务册 → 角色渲染」切钮中供研发/老板直观对比验证，**严禁设为默认上线入口**）。
3. **诚实复盘**：当前 Track A 的失败并非“3DGS 技术本身永远没希望”，而是单图重建 + `uUseSkinning=0.0` + 高斯点云在 `0.64 m` 贴脸微距/无连续 UV/动态重打光三个核心维度上，**与《人靠衣装》「边走边换衣服印花」的核心商业玩法存在根本物理冲突**。后续若重开 3DGS 实验，仅建议作为「静态橱窗写真」或配合多视角反哺 Mesh PBR 贴图。
