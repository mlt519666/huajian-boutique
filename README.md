# 人靠衣装 · 第一人称 3D 精品服装店经营游戏（M4.3 · 巴黎左岸静奢 3D + 方案 A 胡桃瓷釉前端版）

## 最新前端交付：方案 A · 巴黎古董胡桃瓷釉（16 / 16 模块全量实装）

- **在线图文对照与评审台（16/16 实拍）**：[ai-battle.html](https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/ai-battle.html) · [Markdown 评审说明](docs/frontend-review-2026-12-29/ai-battle-brief.md) · [协作评审入口](docs/frontend-review-2026-12-29/README.md)
- **修改范围**：仅改动前端 UI 表现与布局分层（`public/style.css`、`public/app.js`、`public/index.html`、`public/fleur-cast-book.js`）；**零改动** 3D 模型、经济数值、存档协议与服务端规则。

| G2 · 卖场胡桃瓷釉 HUD & 工位锚点 | G4 · 采购选品台（原双列布局 + 胡桃瓷釉） |
| :---: | :---: |
| ![G2 卖场胡桃瓷釉 HUD](docs/frontend-review-2026-12-29/r8/G2_1280.jpg) | ![G4 采购选品台](docs/frontend-review-2026-12-29/r8/G4_1280.jpg) |

| O3 · 批发商报价墙（原双列齐底卡墙 + 胡桃瓷釉） | O4 · 右侧悬浮实时调灯抽屉 |
| :---: | :---: |
| ![O3 批发商报价墙](docs/frontend-review-2026-12-29/r8/O3_1280.jpg) | ![O4 实时调灯](docs/frontend-review-2026-12-29/r8/O4_1280.jpg) |

| G5 · 楼层扩建三层页签减负 | G6 · 花间物语按相关性三分置 |
| :---: | :---: |
| ![G5 楼层扩建](docs/frontend-review-2026-12-29/r8/G5_1280.jpg) | ![G6 花间物语](docs/frontend-review-2026-12-29/r8/G6_1280.jpg) |

| O1 · 登录注册紧凑瓷面窗（去大框套小框） | O2 · 员工档案右栏舒展分层 |
| :---: | :---: |
| ![O1 账号登录](docs/frontend-review-2026-12-29/r8/O1_1280.jpg) | ![O2 员工管理](docs/frontend-review-2026-12-29/r8/O2_1280.jpg) |

### 核心升级清单
1. **3D 同源轻立体组件体系（方案 A · 巴黎古董胡桃瓷釉）**：
   - 取色与 3D 门店同源：暖象牙瓷面 `#f6f1e8` / 暖木浅底 `#ece4d5` / 胡桃雕花顶栏 `#544336 → #3a2e25` / 拉丝香槟金主钮 `#e9cb85 → #c69744`；全面清除旧版纯白卡片、大面积深墨绿按钮与 `.btnTapTap` 亮青色块。
   - **性能与移动 WebView 兼容加固**：新增 `.scene-grade` 普通 alpha 径向暖暗角（避免全屏 WebGL `mix-blend-mode` 回读）；`body.dialog-open` + `:has(dialog[open])` 双兜底在弹窗打开时自动暂停底层 HUD 模糊（同屏 ≤2 模糊层）；`vh/dvh` 双写、`overscroll-behavior: contain` 隔离抽屉滚动、移动端输入字号 `16px` 防 iOS 聚焦缩放。
2. **保留原布局换肤（2 项）**：
   - **G4 采购选品台**：保留左侧双列款式格 + 4 枚独立急送钮 + 底行折扣/一键上架/调价 + 右侧 3D 转台与 3 统计格。
   - **O3 批发商报价墙**：保留双列齐底报价卡墙与底部满宽「查看货源选品」按钮。
3. **按评审拍板完成结构返工（6 项）**：
   - **G3 工位**：胡桃顶栏 + 暖纸步进指引框；`body.working` 工位态自动隐藏右下工位牌与售后条。
   - **G5 扩建**：拆分为「楼层总览」「扩建新楼层」「面积与通道」三层页签，附带当前楼层提示条。
   - **G6 剧情**：按相关性拆分为「当前章节」「本幕抉择」「珍宝与成就」三区，避免信息堆叠。
   - **G7 福利站**：拆分为「旗舰体验」与「日常激励」双块，清理冗长文案墙，保留合规「广告」标识。
   - **O1 账号**：收窄为 460px 紧凑瓷面窗，彻底去除外宽内窄的“大框套小框”。
   - **O2 员工**：右侧档案操作区拆为「值守调派」与「人员操作」两层，特训主钮居左、解雇独立右移。

### 回归与诚实边界
- **已验证（本地桌面 Edge + 临时隔离 SQLite）**：
  - `python verify_panels.py`：`360×780`、`844×390`、`1280×820` 全视口零水平溢出、零按钮裁切、零控制台报错。
  - `python -m unittest`：79/79 项后端经济、库存守恒、尺码售后、广告防重单元测试全绿。
  - 专项 DOM 断言通过：左侧槽位防撞、折叠手账夹宽 `≤180px`、`body.working` 退场、弹窗期底层 `backdropFilter === 'none'`、移动端输入 `16px`、零亮青色残留。
- **尚未验证（明确标待验证 / 未知）**：手机真机 15 分钟连续营业发热/帧率、TapTap 宿主 WebView 实机兼容、真实激励广告回调与玩家真机盲测尚未执行。

---

> 第一人称 3D 硬核开店体验 · **方案 A 巴黎左岸圣日耳曼静奢（Saint-Germain Quiet Luxury）全店渲染重构** · **40+ 件 Blender 4.2.3 精模 `.glb` 资产与校准 PBR 材质库** · **店务电脑全 280 款品类精模转台** · **走近货架单品 360° 工艺检视台** · 保留全部 M4.3 玩法、8 层立体扩建、3 店连锁与 34/34 项核心测试全绿

---

## 本分支核心升级（`feat/realistic-3d-m43` · 仅升级 3D 建模与渲染前端，零玩法删减）

| 巴黎左岸静奢 1F 实机旗舰店（柔哑光 Scheme A） | v4 全品类零撞款服装/配饰 16 款重点验收（含真透薄纱/平光镜/燕尾服/男式内裤/浴袍） |
| :---: | :---: |
| ![巴黎左岸静奢 3D 旗舰店](docs/screenshots/15-saint-germain-3d-lookdev.png) | ![v4全品类零撞款服装与配饰验收](docs/screenshots/21-v4-zero-collision-apparel-acc.png) |

| v4 高定珠宝全 18 款零撞款专项验收（锁骨链/耳钉/细手链/脚链/平安扣/袖扣/领针） | 280/280 全量名实核对专项抽检墙 |
| :---: | :---: |
| ![v4高定珠宝全18款零撞款验收](docs/screenshots/22-v4-zero-collision-jewelry.png) | ![280款名实一致专项抽检](docs/screenshots/19-280-sku-verified-tops-acc.png) |

### 1. 方案 A · 巴黎左岸圣日耳曼静奢空间与校准 PBR 材质（`public/materials-pbr.js` / `public/glb.js`）
- **低饱和静奢色板 + 柔和柔哑光（Satin-Matte）曝光**：`1024px` 实木白橡人字拼地板（含木纹导管、V 型板缝法线与 `roughnessMap` 哑光/柔光分明质感）、暖石灰石哑光墙面（`#efeae1` / `#e6e0d4`）、燕麦亚麻试衣帘、奶油羊羔绒曲线沙发、温润拉丝香槟金与手擦哑光胡桃木；全店采用 `ACESFilmicToneMapping` + PMREM 巴黎工作室环境光（HDRI IBL）+ 柔和软阴影，消除过曝与塑料油光。
- **全店 31 件实体店铺陈设 & 设备 Blender 4.2.3 精模重建**：
  - 核心陈设：`prop_counter.glb`（格栅胡桃木大理石收银台）、`scanner_wireless_brass.glb`（无线黄铜扫码枪，彻底隐藏旧黑块程序扫码枪与跨层残余阴影）、`prop_chandelier.glb`（六头分子乳白玻璃吊灯）、`prop_rack.glb`（拱形黄铜衣架+百褶成衣）、`prop_fitting_room.glb`（试衣间）、`prop_tailor_bench.glb`（改衣台）、`prop_design_bench.glb` + `prop_sewing_machine.glb`（原创设计台与复古绿缝纫机）、`prop_sofa.glb`（曲线奶油绒沙发）等。
  - 逐件独立可拾取货架（`Pick_*` 分组，解决整架端起、放手丢地与抓举爆屏缩放问题）：`prop_shoe_rack.glb`（独立鞋履）、`prop_bag_rack.glb`（凯莉包/菱格链条包/马鞍包）、`prop_pants_rack.glb`（挂烫西裤）、`prop_grid_shelf.glb`（藤编篮与叠装针织衫）、`prop_garment_cart.glb`（理货挂车）、`prop_warehouse_rack.glb`（封箱纸箱与高定布卷）。
  - 立体交通精模：`prop_escalator.glb`（实心不漏光斜底+20级齿槽踏步+黄铜安全边与暖光灯带）、`prop_elevator.glb`（Art-Deco 太阳纹黄铜装饰+半圆楼层表盘+轿厢内暖光壁灯）。

### 2. 142 款全品类零撞款现实独立精模 & 15 种物理面料/光学材质 PBR（`public/samples.js` + 9 套 v4 `cat_*.glb`）
- 彻底杜绝“撞款/换色复用/面料张冠李戴”，在 9 套 Blender 4.2.3 `.glb` 中针对全店 280 SKU 精细雕刻 **142 套完全独立 3D 实物廓形（总计 58 万+ 曲面细分三角面）**：
  - **高定珠宝 18/18 一款一模**：18K 细锁骨链 / 纯正 Akoya 珍珠串 / 八芒星吊坠 / 四爪培育钻耳钉 / 鎏金螺旋圆耳环 / 法式长珍珠耳坠 / 超细星河手链 / 冰透翡翠手镯 / 六爪钻戒 / 层叠山茶花胸针 / 双层玫瑰金贝母细脚链 / 单股点翠步摇发簪 / 双股玉兰金发钗 / 羊脂白和田玉镂空玉佩（配红绳流苏）/ 扁圆中孔翠玉平安扣 / 方形镜面黑曜石袖扣 / 细长鎏金西装领针 / 狗牙圈瑞士机械表。
  - **饰品配饰 26/26 一款一模**：棒球帽 / 渔夫帽 / 贝雷帽 / 编织草帽 / 复古礼帽；真丝方巾 / 细长飘带丝巾 / 折叠羊绒围巾 / **宽幅垂坠全排流苏宴会披肩**；商务皮带 / 马蹄扣细腰带 / 塑形宽腰封；领带 / 领结 / 独立黄铜领带夹；五指小羊皮手套 / 短袜 / 过膝长筒袜；丝绒珍珠发箍 / 晶钻一字边夹 / 丝绸蝴蝶结发带 / 半透明琥珀玳瑁抓夹；**猫眼偏光太阳镜 vs 极细金丝高透透明光学平光镜**；荷叶边防晒伞 / 13 骨苏绣折扇。
  - **包袋 12/12 + 鞋履 12/12 一款一模**：凯莉手提 / 不对称马鞍斜挎 / 大托特 / 圆顶双肩 / 钻扣晚宴手拿 / 鳄鱼纹对折短钱包 / 法棍腋下 / 抽绳水桶 / 菱格链条 / 插画帆布 / 绅士公文 / 圆筒旅行包；尖头细高跟 / 法式方头粗跟 / 马衔扣乐福 / 漆皮玛丽珍 / 蝴蝶结缎面芭蕾 / 切尔西靴 / 过膝骑士长筒靴 / 马丁靴 / 罗马编织凉鞋 / 轻量运动鞋 / 苏绣绣花鞋 / 盘扣旗袍猫跟鞋（全部采用真实中空解剖鞋楦）。
  - **西装/外套/浴袍 16 款 & 服装裤装内衣纱裙 58 款**：严格区分单排 2 扣西装 vs 双排 6 扣西装 vs **前短后长开衩燕尾服** vs 青果领礼服；**连帽华夫格系带浴袍**（告别风衣误套）；细肩带无袖真丝**吊带连衣裙**；**真实双层半透明薄纱（`Fabric_SheerTulle`）**覆盖较短缎面内衬（仙气纱裙 / 云纱长裙 / 轻婚纱 / 童装飞飞袖星光纱纱裙）；无缝顺滑臀腿剪裁区分**微喇牛仔裤 / 直筒水洗牛仔裤 / 宽松街头牛仔裤 / 西裤 / 九分烟管裤 / 瑜伽裤 / 工装裤 / 卫裤 / 灯笼裤**；真实**男士三角莫代尔内裤 / 贴身平角裤 / 宽肩带纯棉男士背心 / 滚边真丝睡衣**。
- **15 种真实物理面料与特种材质 PBR + 全 280 款精准工艺档案**：新增半透明欧根薄纱（真透视）、高透光学平光镜片（`opacity 0.16` 清澈透光）、420g 立体华夫格棉、80 支裸感莫代尔、冰种翡翠微透次表面、镜面黑曜石、点翠烧蓝、琥珀玳瑁，彻底杜绝眼镜/燕尾服/浴袍误显亚麻文案。

### 3. 员工搬箱逐件上货、禁卖空气、收银死锁修复与全楼层在岗收银员（`public/scene.js` + `server.py`）
- **理货员真实 3D 搬箱逐件上货循环**：`1F` 起步即配置专职理货员 `陆景明`（`2F–4F` 同步配置当班理货员），完整演绎「走到门口收货区 → 弯腰双手抱起真实 3D 牛皮纸货箱 → 搬运至缺货/低库存货架 → 逐件将成衣举挂上架（`1/3 → 2/3 → 补货完成` + 金色特效 + 真实库存入架）」。
- **彻底杜绝顾客在空货架前“买空气”**：实时统计每座展架真实在架件数 `displayedCount`，巡逛与互动目标严格过滤空架；若顾客想买的款式售罄，改为摇头皱眉并弹出「货架空了，等理货员补货吧」，绝不对着空气点头拿货。
- **全楼层（1F–4F+）实时在岗收银员 + 收银零死锁**：`2F / 3F / 4F` 柜台后自动配置当班制服收银员与楼层理货员（玩家自行调派命名员工后无缝接管）；修复旗舰店初局高价/孤品导致队首 `ok=false` 阻塞排队死锁问题，并在缺货或预算不足时于收银提示明确告知具体原因。

### 4. 双模式 360° 工艺检视系统与全店交互修复（`public/fleur-inspect-overlay.js` + `public/scene.js`）
- **货架单品近身检视（`V` 或直接单击展架单品）**：修复 `batch(decor)` 复活隐藏占位衣导致串架误识别的根因，采用 9 点准星视锥 + 排除自身货架遮挡检测 + 300ms 锁定滞回，指哪件认哪件；单击任意包袋/鞋履/围巾/帽饰/珠宝展品即可直接呼出单品 360° 检视台。
- **全店藏品汇总检视总台（右上角「🏛 全店检视台」 / 快捷键 `B`）**：修正分类映射（核心 6 / 女装 75 / 男装 71 / 童装 60 / 饰包鞋 50 / 珠宝 18 / 原创），支持全店 280+ 款全品类实时搜索与 360° 工艺微距检视。
- **抓举防爆屏 & 防丢地**：拿起任意高台/展柜单品自动按真实包围盒归一为手持舒适尺寸（约 `0.30m`），绝不爆屏挡视野；松手自动精准归回原展架槽位，绝不掉落地面。

### 5. 外部真实 GLB 人物资产管线 + 方案 E+B 温润素瓷雕塑预设 + 光学动捕验证台（`public/char-asset-pipeline.js`）
| 方案 E+B 温润素瓷雕塑材质预设近景（Avaturn / AvatarSDK 实测） | 跨骨架真实光学动捕 3/4 步态（含手部实景挂件与右下角半身特写） |
| :---: | :---: |
| ![方案E+B温润素瓷雕塑近景](docs/screenshots/23-real-glb-eb-porcelain-closeup.png) | ![真实光学动捕3/4步态核验](docs/screenshots/24-real-glb-optical-mocap-walk.png) |

- **彻底废弃程序化几何假人**：新增标准外部角色资产目录 `public/assets/`（`characters/character_manifest.json`、`animations/*.glb` 6 组真实光学动捕循环、`portraits/*.webp` 4 张电影级半身特写、以及 `placeholders/` 官方 MIT 开源验证模型），彻底禁止用球体/圆柱在代码里拼装假人。
- **跨骨架动捕重定向 + ARKit 眨眼微笑 + 骨骼插槽（`public/char-asset-pipeline.js`）**：支持 `CC4 (CC_Base_*)` / `Mixamo (mixamorig:*)` / `ReadyPlayerMe / Avaturn / AvatarSDK` 骨架自动识别、光学动捕重定向（零同手同脚）、52 通道 ARKit 自然眨眼与微笑驱动、手部实景挂件（`cat_bag.glb` / `scanner_wireless_brass.glb`）与实时 VRAM 预算统计。
- **一键「方案 E+B 温润素瓷雕塑材质预设 (`applyCharacterMaterialPreset('atelier_eb')`)」**：任意外部 `.glb` 拖入验证台即可一键无损切换为「温润哑光素瓷雕塑肌肤 × 高微绒超写实织物与皮革」，解决多源资产风格割裂与写实恐怖谷。
- **配套战略、工程与资产规范文档**：
  - 整体产品定位书（战略/品类/客群/美学/商业定位，非 PRD）：[docs/PRODUCT_POSITIONING.md](docs/PRODUCT_POSITIONING.md)
  - 核心技术难点与落地难点评估书（含破局方案与分阶段路线）：[docs/TECH_AND_DELIVERY_CHALLENGES.md](docs/TECH_AND_DELIVERY_CHALLENGES.md)
  - 方案 E+B 6 人全年龄艺术圣经与外包/自制清单：[docs/PLAN_EB_HYBRID_ASSET_BIBLE.md](docs/PLAN_EB_HYBRID_ASSET_BIBLE.md)
  - CC4 + Marvelous Designer + Mixamo 导出与压缩管线：[docs/REAL_CHARACTER_ASSET_PIPELINE.md](docs/REAL_CHARACTER_ASSET_PIPELINE.md)
  - 本地拖拽热替换验证台：`http://127.0.0.1:8776/real-character-stage.html`

### 本地运行本分支

```bash
python server.py --host 127.0.0.1 --port 8776
# 旗舰店直达：http://127.0.0.1:8776/?showcase=1
# 真实 GLB 人物与方案 E+B 材质拖拽验证台：http://127.0.0.1:8776/real-character-stage.html
# 运行 34 项核心回归测试：
python test_game.py
```

---

### 手机体验版

[手机公网试玩](https://yizhuang-m42-mobile.pig-ong.workers.dev/) · [扫码打开](docs/screenshots/mobile42-qr.png) · [TapTap 上架清单](docs/TAPTAP_M42.md) · [触屏验收记录](https://github.com/mlt519666/engineering-playbook/blob/0cfe125fb5937b15e581e5800ecfdc3454da5812/cases/phone-practice.md)

新用户点「跟着开店」直接进入练习。如需换设备，请先注册，或在游客进度中绑定新账号。M4.2 预览、M4.1 与独立服务器分别储存，账号没有迁移。请使用测试密码。

使用 Edge 触屏模拟运行 `python verify_touch.py 390x844`，可换为 360x740、667x375、844x390。加 `--remote` 访问 M4.2 公网实例并产生测试数据。公网登录验收用 `python verify_auth_guide.py --remote --mobile`。这组结果不覆盖手机真机或 TapTap 宿主。

### M4.1 试玩入口与玩法说明书

[M4.1 公网试玩](https://yizhuang-m41-play.pig-ong.workers.dev/) · [42 页动态图解](https://yizhuang-m41-play.pig-ong.workers.dev/manual.html) · [收银练习](https://yizhuang-m41-play.pig-ong.workers.dev/manual.html#checkout) · [GitHub 图文版](docs/ILLUSTRATED_GUIDE.md)

公网账号与旧版、本地版相互独立。先注册测试账号，再点绿色开门按钮。首箱实操会改变游戏库存与余额。教学期间可以收起、跳过或查图。收银模拟不写入进度。参见[实操教学与工位校验记录](https://github.com/mlt519666/engineering-playbook/blob/d426f9ab25b4a4cc09ef75c1e060c02f7637ec29/cases/guided-store.md)。

`node online/build-fieldbook.mjs` 从手册生成图文版和独立图片 Worker，产物为 `.local/fieldbook/index.js`。静态图片由 yizhuang-m41-images 提供，主服务 yizhuang-m41-play 使用单独的存档空间。公网验证用 `python verify_fieldbook.py`、`python verify_practice.py --remote` 与 `python verify_auth_guide.py --remote`，后两项会创建试玩数据。

本分支的账号版可用 `python server.py --port 18797` 启动，浏览器打开 http://127.0.0.1:18797/ 。本机默认数据库为 `boutique-save.sqlite`，可通过 `SHOP_DB` 指定独立文件。不同服务的账号和进度互不相通。请使用测试密码。

本次临时预览用 `SHOP_DB=.local/preview-m40.sqlite` 隔离旧存档。重启时需沿用这个路径。参见[账号切换与重启恢复案例](https://github.com/mlt519666/engineering-playbook/blob/dab6660c89273010f47b9b7df519e5fddd5e1bd9/cases/save-session.md)。

本地验收运行 `python verify_auth_guide.py`。在线逻辑先执行 `node online/build-online.mjs`，再执行 `python verify_auth_guide.py --worker-local`。后者在 Node 26 的内存 SQLite 中模拟 Durable Object，使用本机 HTTP，未覆盖公网 HTTPS、真实设备或故障恢复。两套测试均需要 Playwright 与 Edge。

| 入口 | 说明 | 链接 |
| --- | --- | --- |
| **旧版在线试玩** | 仅体验经营玩法，尚未部署本分支的账号与引导功能 | https://yizhuang-m23-online.pig-ong.workers.dev/ |
| **旗舰店直达（满配演示）** | 5 层满配展厅（B1 + 1F–4F）、3 间连锁、6 大岗位全员在岗、280 款全品类与售后/尺码演示 | https://yizhuang-m23-online.pig-ong.workers.dev/?showcase=1&v=40 |
| **第一章新店开局（联机版）** | 从 1F 初心小店 ¥880 起步，自动触发新手操作弹窗，体验完整成长链路 | https://yizhuang-m23-online.pig-ong.workers.dev/?starter=1&v=40 |
| **单店 H5 试玩版** | 纯本机存储轻量单店版，适合快速体验核心进销存与收银手感 | https://yizhuang-m1-preview.pig-ong.workers.dev/ |
| **官方完整玩法说明书** | 账号存档、键鼠/触屏操作、5 步经营闭环、6 员工、8 层扩建、3 店连锁与好友协店全攻略 | [docs/PLAY_GUIDE.md](docs/PLAY_GUIDE.md) |
| **GitHub 源码仓库** | 完整前端 3D 引擎、Blender GLB 模型、权威服务端规则与自动化验收脚本 | https://github.com/mlt519666/huajian-boutique |

![3D 旗舰店实景大厅](docs/screenshots/01-flagship-3d.png)

---

## 核心特色与实机画廊

### 0. 账号注册/登录云端存档 & 新用户玩法弹窗
- **账号自动存档**：支持在开店大厅或游戏内顶部「登录」注册/登录个人账号（PBKDF2-SHA256 加盐哈希 + HttpOnly 会话 Cookie + Cloudflare Durable Object 全局账号库），**游客试玩期间的进度可一键勾选绑定继承**，换浏览器、清缓存或换设备重新登录即可读取同一服务保存的进度。
- **交互引导与图解**　跟着高亮操作完成 10 步开店练习。顶部书本图标可随时查阅 4 类图解、放大实机图和重新练习。

| 登录 / 注册 & 开店大厅 | 新用户首次开店引导弹窗 | 局内 4 分页玩法说明书 |
| :---: | :---: | :---: |
| ![登录与开店大厅](docs/screenshots/12-login-welcome.png) | ![新用户玩法弹窗](docs/screenshots/13-onboard-popup.png) | ![局内玩法说明书](docs/screenshots/14-play-guide.png) |

---

### 1. 全岗位员工自主增收 & 定制职业插画
- **6 大细分岗位真实创收**：
  - **收银专员**：玩家空闲且无人工进行中票据时自动替补结账（含等级收益加成与导购业绩归因，玩家一接手立即让位）。
  - **导购造型师**：主动前往货架取样走向顾客推荐，支持**成套搭配连带成交**（接受率 `+10%`、套装溢价 `+¥12`、满意度 `+2`），成交后精准归因个人 `paidSales`。
  - **高级裁缝师**：在岗空闲时自动承接改衣小单，直接为门店创收手工费并计入个人实收业绩。
  - **陈列理货员**：自动整理试衣间留件（`+2` 满意度）并从仓库优先补齐缺码货架。
  - **迎宾宣传员 / 茶歇咖啡师**：3D 前台接待与递杯奉茶，提升满意度并触发 25 秒 `+8%` 推荐成功率。

![员工管理与职业人物插画](docs/screenshots/02-staff.png)

---

### 2. 真实服装店细节：S/M/L 尺码、售后接待、珠宝开柜 & 五账守恒
- **真实 S / M / L 尺码库存**：每款在架服装持久化记录 `S / M / L` 尺码余量（恒等于在架总件数），成交扣减对应尺码、补货优先补足缺码，队首顾客缺码自动标红提醒。
- **门店售后接待 & VIP 积点**：支持**免费换码（+¥15 顺手加购）**、**免费熨烫修边（+¥20，裁缝在岗计入业绩）**与**无忧退货（回仓并保持五账守恒）**；成交与售后累积 VIP 积点自动晋升 VIP 会员。
- **高价值珍宝玻璃柜开柜鉴赏**：5F/专柜玻璃展柜支持「持钥匙开柜」（90 秒陪同鉴赏，珠宝成交率 `+15%`、预算 `+¥20`）。

![经营总览：S/M/L 尺码、售后接待、VIP 积点与五账核对](docs/screenshots/03-manage.png)

---

### 3. 严格邀请制好友联机协作 & 并发防冲突
- **拒绝陌生人**：仅支持玩家 ID 双向加好友或限时专属邀请链接进店协店，房主可随时**锁定房间**、**拉黑**或开启/关闭**好友货架摆放授权**（PRD 7.2，默认关闭）。
- **多人并发安全**：服务端基于 Cloudflare Durable Object 单例串行事务 & 本地 SQLite WAL `BEGIN IMMEDIATE` 锁 + 幂等请求键 + 布局乐观版本号，防止重复领链接、重复结账、重复领补贴与静默覆盖。
- **互助激励**：完成后自动结算托管工资 + 平台随机补贴（每日上限 5 次）+ 双方亲密度，并支持**协作完成好评（+5 亲密度，幂等防重）**。

![好友协作：玩家 ID、货架授权开关与邀请链接](docs/screenshots/04-coop.png)

---

### 4. 8 层立体扩建 & 3 间连锁分店
- **B1 + 1F–7F 立体结构**：B1 地下活动层（3 选 1 不可逆）+ 1F–7F 地上展厅（7 种风格不可重复，配饰与珠宝各限 1 层）+ T01–T05 格局模板 + 真实可乘 3D 自动扶梯与全景玻璃观光电梯。
- **3 间连锁经营**：总店 + 2 间分店共享资金、品牌声望与货源库，单店独立经营时钟；原店需指派托管人方可跨店传送，支持**跨店库存调货（在途签收/取消退仓）**与危机卖店兜底。

| 8 层立体扩建蓝图 | 3 间连锁分店与跨店调货 |
| :---: | :---: |
| ![楼层管理](docs/screenshots/06-floors.png) | ![分店管理](docs/screenshots/05-branches.png) |

---

### 5. 280 款全品类供应链、60 种设施、光影与主题活动
- **货源与设施商城**：3D 旋转展台 + 8 大分类单行切换，覆盖 60 种货架/服务设施与 6 大核心工坊。
- **店务电脑采购台**：覆盖女装 80 / 男装 72 / 童装 60 / 饰包鞋 50 / 珠宝 18 共 280 款商品与 15 家批发商（支持 8 秒急送、次日折扣整箱、面料卷与特惠尾货盲盒）。
- **4 档实时光影、5 大主题活动、7 章自动剧情与 6 条 VIP 委托**：晨光暖阳 / 暮色鎏金 / 霓虹夜场 / 樱花柔光随时切换；支持 B1 霓裳 T 台走秀、新品发布会、名人星光接待、主题促销与联机快闪；地图与左上角任务栏直达全部 7 章主线与 VIP 委托赏金。

| 货源与设施商城 | 店务电脑采购台 |
| :---: | :---: |
| ![货源与设施商城](docs/screenshots/07-market.png) | ![店务电脑采购台](docs/screenshots/08-computer.png) |

| 装潢与实时灯光 | 门店主题活动 |
| :---: | :---: |
| ![装潢与灯光](docs/screenshots/09-ambiance.png) | ![主题活动](docs/screenshots/10-events.png) |

| 花间物语 · 5 章成长里程碑 | 春日商业街实景 |
| :---: | :---: |
| ![花间物语剧情](docs/screenshots/11-story.png) | ![春日商业街](street.png) |

---

## TapTap 小游戏广告变现与无打扰合规设计

本项目面向 **TapTap H5 小游戏（IAA 0 分成模式）**，严格遵循 TapTap 审核红线：
- **仅使用激励视频广告**：TapTap H5 与 PC 端不支持 Banner/插屏/原生模板，全程零强弹插屏、零遮挡横幅、零诱导下载。
- **隐私政策门禁与默认关闭**：在 `window.taptapBridge` 中内置 `setPrivacyConsent(true)` 隐私门禁与 `createTapRewardedProvider()` 适配器（统一用 `Number(err?.errCode ?? err?.errno)` 兼容 iOS 字符串错误码），**用户同意隐私前不初始化广告 SDK**，未注入广告宿主时全部广告按钮自动隐藏。
- **13 个分级解锁、自愿激励触点**（全部带清晰「视频」标识、播放时自动静音、取消零惩罚、服务端凭证防重放与现实自然日次数上限，强制验证签名，未配置签发服务时关闭）：

每个账户跨分店每日共 14 次，按 UTC 零点重置。所有视频直接现金奖励共享 ¥350 上限，额度不足时按余额发放。全局冷却 45 秒，分项冷却见 [配置](config/balance.json)。详见[回执接入、测试与七日模拟](docs/ad-validation.md)。

| 触点 | 出现时机与解锁门槛（绝不打断收银/协店） | 玩家自愿收益 | 每日上限 |
| --- | --- | --- | --- |
| **1. 日结经营补贴** (`ad_daily_bonus`) | 每日打烊后的「营业日报」自然断点页 | 额外领取当日营收 20% 补贴（¥60–¥180） | 1 次/天 |
| **2. 扩层施工加速** (`skip_build`) | 楼层管理页存在施工倒计时时 | 跳过等待立即完工开放新楼层 | 3 次/天 |
| **3. 应急周转补贴** (`ad_relief`) | 经营总览中资金 `< ¥100` 时 | 领取最高 ¥120 应急周转资金 | 2 次/天 |
| **4. 离店托管加成** (`ad_offline_double`) | 离开店铺 ≥ 2 分钟归来领取托管收益时 | 保留基础收益，额外奖励不超过基础收益和剩余现金额度 | 2 次/天 |
| **5. 极速空运直达** (`ad_airdrop_orders`) | 电脑存在在途核心单或次日折扣批发单时 | 跳过等待立即直达入库/上架 | 2 次/天 |
| **6. 队首缺码急救调货** (`ad_restock_size`) | 队首顾客因缺 S/M/L 码或货架售罄红标告警时 | 紧急调货 +1 件对应尺码直上货架促成成交 | 2 次/天 |
| **7. 一键全店理货整理** (`ad_auto_tidy`) | 试衣间有留件或仓库存在待上架存货时 | 一键归整试衣间并将仓存补满货架（满意 +4） | 2 次/天 |
| **8. 限时热潮宣传** (`ad_rush_promo`) | 经营总览 / 福利站营业时段内 | 免费开启 45 秒热潮（顾客预算 +12、满意度 +5） | 2 次/天 |
| **9. 员工特训晋升提速** (`ad_staff_boost`) | 拥有至少 1 名在岗员工时 | 最低级员工免费升 1 级 + 全员 3 分钟双倍提速 | 1 次/天 |
| **10. 时尚博主探店大单** (`ad_vip_visit`) | 店铺达 **Lv.2** 后解锁 | 按店级梯度直入 ¥160 / ¥260 / ¥350（封顶后） + 好评 +2 + 35s 热潮 | 1 次/天 |
| **11. 免费高定面料补给** (`ad_fabric`) | 达 **Lv.2** / 创作原创 / 签约面料商后解锁 | 免费领 2 卷高定面料（复产增产） | 2 次/天 |
| **12. 原创高定增产** (`ad_design_bonus`) | 在右侧设计台创作首款原创服装后解锁 | 为原创高定额外增产 +3 件入库 | 2 次/天 |
| **13. 扭蛋免费加抽** (`ad_gacha`) | 达 **Lv.3** 或购入花间扭蛋机后解锁 | 免 ¥25 免费抽取金币福袋/好评徽章/限定金蛋 | 2 次/天 |

---

## 本地运行与自动化测试

双击 `start.cmd` 或运行 `python server.py`，访问 `http://127.0.0.1:8774/`（本地持久化 SQLite WAL 存档）。

```bash
# 1. Python 单元测试（44 项核心规则/库存守恒/全岗位收益/尺码售后/广告防重）
python -m unittest

# 2. Node 权威规则测试（线上 Durable Object 引擎）
node online/verify-game.mjs
node online/verify-offer.mjs

# 3. 账号注册/登录云端存档、新手弹窗与联机并发压测（本地 + 远程）
python verify_auth_guide.py
python verify_auth_guide.py --remote
python verify_concurrency.py
python verify_concurrency.py --remote

# 4. 23 页面 × 3 分辨率（360/844/1280）零溢出检测与视觉巡检
python verify_panels.py

# 5. 浏览器端到端（拿样推销、全设施互动、剧情、日报、采购单、双账号）
python verify_offer.py
python verify_feedback_fixes.py
python verify_story_scene.py --remote
python verify_accounts.py
python verify_m1.py single
```

> 历史开发里程碑与架构决策记录保存在 [docs/](docs/) 与 [工程经验库](https://github.com/mlt519666/engineering-playbook)。
## M4.3 网页试玩验收

[在线试玩](https://yizhuang-play43.pages.dev/) · [产品需求和验收边界](docs/PRD-V2.1.md) · [分地区验证与备用入口案例](https://github.com/mlt519666/engineering-playbook/blob/6de54a9/cases/preview-region-checks.md)

在项目根目录提供 esbuild 后运行 node online/build-pages.mjs，发布目录为 .local/pages43。Pages 需要将 GAME 服务绑定到现有游戏 Worker。分别检查首页、账号接口、核心模块、备用场景和完整读档。共享线上环境不要运行重置演示房间的脚本。

本轮修复滚轮及双指缩放、三组预览重复、测试端口冲突与场景下载失败恢复。Edge 触控模拟和公网协议分开验证。广州线路仍有超时，旧 UI 和私有版回放尚未完成迁移。
## M4.4 店长实训

[打开游戏](https://yizhuang-play43.pages.dev/) · [独立实训](https://yizhuang-play43.pages.dev/manual.html#practice) · [教学隔离与触控验收案例](https://github.com/mlt519666/engineering-playbook/blob/fbf5179/cases/isolated-practice.md)

十步开店后点「继续店长实训」，或从玩法说明书进入。新增 20 步分为收银 7 步、打烊 4 步、招聘 4 步和扩建 5 步。教学只更新本地练习状态，按玩家和门店区分。独立说明书单独存进度。店内练习时仍会营业，建议独立预习后再开店。实训不会完成实际交易、日结或建设。

用 verify_touch.py 360x740、390x844、844x390 回放开店和练习，用 verify_practice44.py 检查跳章、刷新和恢复。公网测试在命令后加 --remote。小屏投放区曾因 CSS 重名覆盖暂停键，改用专用样式并实测拖动和轻点。
## M4.5 店内实操（替代 M4.4 独立练习）

[直达游戏](https://yizhuang-play43.pages.dev/play) · [回归记录](docs/M45-QA.md) · [真实工位教学经验](https://github.com/mlt519666/engineering-playbook/blob/e694327/cases/live-station-guide.md)

原十步开店流程延伸到真实成交、日结、次日开门、招人和面积扩建。账号已有进度时从说明书选择「回店实操」。练习资金和独立问答已移除。运行 node online/build-pages.mjs 同时生成常规入口和合并脚本的 /play。运行 node online/private-build.mjs 再运行 node online/pack45.mjs --offline 可构建本机单文件版，需提供 esbuild。离线版仅保存本机进度。
## 手机端区域试玩

在项目根目录依次运行 node online/private-build.mjs 和 node online/build-mobile-preview.mjs。需要 esbuild。仅上传 .local/mobile46 内的静态文件，勿上传父目录、浏览器状态、预览令牌或认领信息。此版本不调用云端账号与联机接口。进度保存在当前浏览器和站点，切换站点不会自动迁移。

本轮从广州验证带签名访问的首页和同会话下的规则、场景、图解及模型，另用触屏浏览器模拟验证开店、刷新读档。匿名站点有访问和时效限制，不能当成正式发布地址。[工程经验与验收说明](https://github.com/mlt519666/engineering-playbook/blob/e88bc35/cases/mobile-trial-delivery.md)
## M4.7 联机版入口与本机反向代理

使用 node online/build-pages.mjs 生成 mobile.html、client.js 和 shop.js。把这三份产物放在 Nginx 的站点根目录，保留 models、lessons 和原有静态资源。/mobile 使用相同来源的账号和游戏接口。云端与独立 SQLite 部署使用不同存档，未进行合并。部署配置只监听回环地址。上线前需分别检查公网接入要求、TLS、账号隔离和移动网络下的脚本加载。

本轮线上测试覆盖新账号、跨浏览器恢复、游客绑定及两人邀请结算。本机新版 Nginx 验证了页面及 API，隔离数据库复测三账号并发。另一路临时托管未通过写请求来源校验，未采用。[分发和验收案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/mobile-trial-delivery.md)
## M4.8　弱网进店与重连

[手机联机入口](https://yizhuang-play43.pages.dev/go) · [验收记录](https://github.com/mlt519666/engineering-playbook/blob/9cbbee5/cases/mobile-boot-retry.md)

Pages 构建将样式、客户端与场景压缩为独立分片，启动时逐份校验、缓存和重试。旧浏览器缺少解压能力时保留 /mobile 入口。账号和存档先于 3D 模型读取，连接失败只重试只读请求，游戏动作不自动重放。玩家可直接看到当前阶段。站点本身无法连接时，客户端无法启动自救。

本地运行 node online/build-pages.mjs 后使用 python verify_resume.py，公网使用 python verify_resume.py --remote。测试以触控模拟破坏和中断各一份资源，首次账号、游戏请求分别中断，确认可恢复并保留玩家身份。使用同一浏览器原有地址的账号存档，不更改数据库。

## 角色蒙皮与动作复查

基线 d498b67。对照 [修复前后](docs/pose-review/comparison.jpg)、[近景](docs/pose-review/roster0.jpg) 和 [远景](docs/pose-review/roster1.jpg)。前后图左两列为原版，右两列为修复版。全员图按文件名排序，每行依次为正面、侧面、背面、左右迈步和交流。图鉴实拍见 [旗袍](docs/pose-review/cust_qipao_lady.jpg)、[开衫](docs/pose-review/kid_girl.jpg)、[条纹衫](docs/pose-review/kid_boy.jpg)。

原始 A 姿势完整，但腰腹被头和前臂带动。四套专用资产按腋下、脊柱和裙摆重分配权重。学生远景原始几何塌缩，另从近景重建并保留手部。站姿校正脊柱，交流减小抬臂，未播放的走路动作不再拉低骨盆。Chrome 离屏检查统一显示高度，覆盖 14 套资产两档各六帧。抽帧无法排除中间帧相交或手指细节瑕疵。

在项目根目录用 Python 运行 blender_assets/character_pipeline/ 下的脚本。重新导出这四套相同姿势的资产后，先用 rebuild_teen_lod.py 重建学生远景，再用 repair_outfit_weights.py 修复两档权重，需 NumPy、SciPy、PyMeshLab 和 Pillow。不同姿势或骨架必须重新标定。检查图可用 python blender_assets/character_pipeline/check_poses.py 0 roster0 生成，远景参数为 1 roster1，需 Playwright、Chrome 和 Pillow。参见[脱敏案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/character-skinning-review.md)。

## 坐姿、行走避让与购物篮

以 66ffd40 为对照。[面部上旧下新](docs/pose-review/faces.jpg) · [沙发三视角](docs/pose-review/seat.jpg) · [取货动画](docs/pose-review/basket.gif) · [五种体型取货分解](docs/pose-review/pickup.jpg)。图示由 Chrome 直接渲染游戏模型，采用独立灯光和固定机位。

- 恢复成人原始肤色贴图的近景与远景分辨率，儿童使用原始贴图重新采样。统一图集角色优先按整张图集着色。重新导出后可用 blender_assets/character_pipeline/restore_face_maps.py 重打包。两个可选参数依次是女孩、男孩原始 GLB，需保持原 UV。
- 坐下时由髋、膝、踝和肩肘关节定位。对陷入坐垫的衣物按当前蒙皮变换做局部修正，起身释放实例副本。店内人物按地面圆形范围避让，检查行走线段和家具边缘。不能保证手指、衣褶、快移或挤死角时始终分离。
- 1F 普通购买按服务器的选购清单逐件取货。接近货架后占用具体货位，衣服离架后隐藏该件，入篮保留折叠件。客户端视觉占用不扣账，服务器原成交逻辑扣库存。恢复已排队的存档会重建篮子。楼上环境顾客接受推荐后携篮，不模拟额外成交。
- 用独立存档启动 python server.py --port 8777，然后在项目根目录运行 python qa_motion.py。需 Chrome、Playwright 和 Pillow。SHOP_PREVIEW 可指定其他本机地址。脚本只在测试页面注入固定机位和时钟，输出 seat.jpg、pickup.jpg、basket.gif 等至当前目录。
- Windows 无头 Chrome 检查 14 套角色 × 2 档 × 4 朝向，每次坐下至起身取 59 个时间点检查骨骼。每个朝向坐稳取一帧扫描坐垫内部顶点，局部 x 绝对值小于 0.72，z 在 −0.21 到 0.335，y 在 0.27 到 0.41 米之间。112 帧均未命中。四人固定选购场景共 460 步，五件商品入篮，最小人物中心间距约 0.86 米，未提前更改库存。该样本不代表所有布局或设备。另通过 42 项 Python 回归测试。未测真机性能和多人公网并发。

[脱敏复盘](https://github.com/mlt519666/engineering-playbook/blob/main/cases/character-skinning-review.md)

### m43r5 货架与跨屏回归

在安装 Playwright 和 Edge 的 Windows 环境执行 `python qa_storefront.py`。使用临时数据库检查首屏分类请求、货架分区和清空、检视台解锁以及五种模拟视口的几何边界。截图保存在 `.local/`。未做真机性能推断。参见[脱敏案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/storefront-assets-and-stock.md)。

### m43r8 轻量 3D 进店和陈列复核

基线为 `6284a60`。保留 Python 服务、存档协议和 Three.js 高清场景。启动时先取账号与店铺，用一批 WebGL 三角形绘制简化展具。当前楼层布局、核心及扩展库存来自同一存档。支持移动和转向、库存查询、暂停与继续营业。高清场景接续相机位姿，收银、试衣、图鉴和人物动画在该阶段提供。轻量阶段不模拟结算，不缓存账号信息。完整场景初始化仍会占用主线程。

运行 `python server.py --port 18798` 后打开 `http://127.0.0.1:18798/?showcase=1`。新建店铺用根路径。若使用静态文件白名单，需包含 `vendor/first-floor.js`。发布需一并更新入口别名。

- `python qa_cold_start.py` 使用临时库、三个新 Edge 浏览器上下文、禁用缓存、844×390 视口、模拟下行 5 Mbps 与延迟 80 ms。计时从导航到移动并打开可见库存，另测新店开业。该门槛仅适用于相同测试条件。
- `python qa_first_play.py` 检查移动、营业暂停得到服务端确认以及高清切换后的纵向位置。暂停确认后解除限速再检查位置。
- `python qa_lookdev4.py` 在本地测试请求中加入固定镜头，采集布帘、镜面、男装和童装截图。近景只给当前最近的正面镜子绘制低分辨率反射。生产脚本没有测试镜头入口。
- `python qa_storefront.py` 检查五种视口、解锁和跨区库存。试衣需另跑 `python verify_fitting.py`，其输出图片写在项目根目录。

[脱敏案例与验证范围](https://github.com/mlt519666/engineering-playbook/blob/main/cases/first-playable-floor.md)

### m43r9 渲染降面减卡、服务端压缩与陈列精修

基线为 `62ef2a0`。针对实机反馈的加载与渲染卡顿及四项陈列短板做专项改造：

- **渲染降面与防卡顿（`public/scene.js`）**：将高频小件共享基础体由高细分降为适配精度（`ball` 32×24→12×8、`rod` 28→12、`drape` 径向 84→32、`form` 36→20）；修正 `batch()` 静态色块实例化因默认粗糙度变更（`0.68→0.76`）导致的失效问题；角色换模改为按帧时间片队列（每帧最多 1–2 个，优先当前楼层），剩余角色 GLB 改为双并发错峰解码并让出主线程；阴影改用 `1024×1024` `PCFShadowMap` 按每 4 帧刷新，落地镜反射降为 `144×360` 并按移动状态 `380–650ms` 节流，引入自适应 DPR 上限（`1.5` / `1.65M px`）。
- **静态传输提速（`server.py`）**：为 `.js / .css / .html / .json` 启用内存缓存 `gzip` 压缩，并为版本化静态资源与 `.glb / .webp` 资产补充 `ETag`（304）与 7 天 `Cache-Control`。
- **四项陈列精修（`public/scene.js` / `public/index.html` / `public/vendor/first-floor.js`）**：
  - `1F` 自助收银终端（`selfTerminal`）在 `prop_kiosk.glb` 屏幕上贴合绘制高对比度法式墨绿金框交互界面、状态灯与嵌入式扫码感应区，消除旧版白板与漂浮文字。
  - `2F` 男装上衣（`hangingMensTop`）拆出独立硬挺肩线、直身下摆、西装驳领/袋巾与衬衫门襟，不再复用女装蕾丝下摆。
  - `3F` 童装（`hangingKidsTop`）拆出圆领娃娃领与迷你木衣架比例；叠装柜（`PETIT / 03`）改用 3 层圆角倒角软布（`ExtrudeGeometry`）叠衣替换锐角方砖。
  - 轻量首屏库存浮层改为双栏等宽对齐并修复小屏裁切；`online/build-*.mjs` 同步纳入 `vendor/first-floor.js`。
- **同条件复验（Windows 无头 Edge / SwiftShader）**：`qa_cold_start.py`（5 Mbps / 80ms，禁用缓存）由 `2.10–2.19s` 降至 **`1.15–1.28s`**；`1280×720` 场景稳态三角面由 `477.7 万` 降至 **`75.9 万`**（降幅 `84%`），载入期 P95 帧时由 `1025ms` 降至 **`426ms`**（降幅 `58.5%`）；`qa_lookdev4.py`、`qa_first_play.py`、`qa_storefront.py`、`qa_detour.py`、`verify_fitting.py` 与 `44/44` 单元测试全部通过。未测移动真机 P95/P99。

### m43r10 街景视向剔除、角色轻量化与试衣区陈列升级

基线为 `45b9a61`。继续沿性能与去积木感双线推进：

- **街景分组裁剪与多材质合批（`public/scene.js`）**：将对街商铺、便利店、面包房、行道树、街车及 10 名街景行人归入 `farStreet`，在楼上展厅或室内背对橱窗（`cos(yaw) >= 0.35` 且未踏出门外）时整体隐藏并跳过骨骼动画；同时将 `batch()` 静态染色合批扩展至任意无贴图标准材质并降低合批门槛至 2，街景/门面组实测由 **`1095` 次调用 / `149 万` 面**骤降至 **`259` 次调用 / `6.5 万` 面**（调用 `-76%`、面数 `-96%`）。
- **角色资产统一 `_lod1` 轻量化与时间片解码**：将剩余 6 组 `_lod0.glb` 角色统一切换为已修复高精面图的 `_lod1.glb`（总角色包体减少约 **`8.5 MB`**），配合 3 并发 + `20ms` 让出拉取与每帧 1–2 个时间片换模，全员 23 组皮肤键快速到场，同时收紧试穿补步上限避免长帧跳过拿衣行走阶段。
- **1F 试衣区编织地毯与壁龛陶瓶细节**：在 `试衣间 01/02` 前新增燕麦亚麻双色滚边编织椭圆地毯，并在墙面展龛补齐洞石/陶土双耳花瓶与干枝点缀（合批入静态结构，零额外材质抖动）。
- **全量回归（Windows 无头 Edge / SwiftShader）**：`qa_cold_start.py` **`1.11–1.24 s`**、`qa_first_play.py` 首绘 `893 ms` / 位姿接续 `0.000m` 误差、`qa_lookdev4.py` 6 机位实拍、`qa_detour.py`（23 皮肤键全载 + 避让零死锁）、`qa_storefront.py` 5 视口、`verify_fitting.py`（`held/entered/worn` 完整链路）与 `44/44` 单元测试全部通过。

### m43r11 占位人物合批、员工名牌防遮挡与 4F 配饰区走查

基线为 `d048ba2`。进一步压缩换模前绘制调用并完成 `4F` 展厅首次实拍走查：

- **占位人物与挂装静态部件合批（`public/scene.js`）**：对 `person()` 占位角色的头部、躯干静态饰件、小腿与前臂（剔除动画挂件与手提袋）启用静态染色合批，单个占位人物调用由 `59–89` 降至 `29–37`；挂架单品 `batch(m, true)` 同步合批非纹理五金与纽扣。实测总绘制调用降至 **`1191`**（载入期三角面 `106.5 万`，`p50 = 33.4 ms`，`diag` 稳态调用由 `2151` 降至 `1772`）。
- **员工头顶悬浮名牌防遮挡（`public/scene.js`）**：将员工名牌限制在 `1.45m–3.1m` 可视区间、朝向相机公告板并对屏幕角高度封顶，消除近身时名牌放大遮挡顶部画面的问题。
- **全楼层分区配色试衣地毯 & `4F` 走查机位**：`1F–4F` 按楼层分区动态切换试衣区编织椭圆地毯配色（女装燕麦鼠尾草 / 男装灰石海军蓝 / 童装奶油珊瑚 / 配饰香槟墨绿，`B1` 自动隐藏）；`qa_lookdev4.py` 新增第 7 机位 `salon4` 采集 `4F` 配饰鞋包厅实拍。
- **全量 7 项回归通过**：`qa_lookdev4.py`（7 机位）、`qa_cold_start.py`（`1.12–1.28 s`）、`qa_first_play.py`、`qa_detour.py`、`qa_storefront.py`、`verify_fitting.py` 与 `44/44` 单元测试全部通过，零报错。

### m43r12 全楼层静奢统一、B1 舞台修复、离层延迟加载与构建适配

基线为 `290c857`。按计划完成剩余视觉统一、渲染轻量化与打包适配：

- **几何缓存与挂装减面（`public/scene.js`）**：新增 `torusGeo()` 共享几何缓存与单一 `hangerHookGeo` 曲线挂钩，移除成衣上 49 枚微观 3mm 缝线/珠点球体改用连续包边与细金领圈。实测稳态场景三角面由初始 `477.7 万` 累计降至 **`49.0 万`（降幅 `89.7%`）**，GPU 几何缓存数由 `371` 降至 **`122`（`-67%`）**，`decor` 三角面由 `29.7 万` 降至 **`12.8 万`**，总调用压至 **`1094`**。
- **离层角色延迟实例化与优先队列**：将 `B1` T 台模特（3 人）与 `2F+` 展厅顾客（4 人）改为首次切入对应楼层时按需创建，减少 `1F` 开局 7 个闲置角色初始化；提升核心角色在 `SKINNED_SPECS` 中的优先级，并为试穿进间增加 `450ms` 真实时钟持衣门控，确保 `held → entered → worn` 过渡稳定可见。
- **`4F` 饰品转塔、`B1` 中央舞台与全楼层 9 机位走查（`public/scene.js` / `qa_lookdev4.py`）**：
  - `4F` 饰品转塔由高饱和粉盘重做为 28 边阶梯胡桃木底座 + 香槟金饰圈 + 3 层奶油洞石圆盘。
  - 调整 `1F–4F` 试衣区椭圆地毯尺寸与纵坐标（`z = -2.62`, `1.12×0.68`），消除与 `4F` 阶梯包台的边缘重叠。
  - 修复 `B1 · 时尚活动中心` 中央圆台黑底与金边共面 Z-fighting 闪烁，升级为 40 边平滑阶梯圆台。
- **公网构建脚本适配（`online/build-pages.mjs` / `build-connected.mjs` / `build-resume.mjs`）**：兼容 `public/index.html` 的 `?v=` 版本参数与 `vendor/first-floor.js` 入口脚本。
- **全量回归（Windows 无头 Edge / SwiftShader）**：`qa_lookdev4.py`（9 机位含 `B1` 舞台、`1F` 门头与 `4F` 配饰厅）、`qa_cold_start.py`（`1.25–1.66 s`）、`qa_first_play.py`、`qa_detour.py`、`qa_storefront.py`、`verify_fitting.py` 与 `44/44` 单元测试全部通过，零报错。

### m43r13–m43r14 共享衣架/工位全合批与门头/B1 细节收口

基线为 `76b402a`。完成全系列最后两项架构合批与实拍走查收口：

- **跨挂架共享衣架与架构/工位合批（`public/scene.js` / `public/workshop.js`）**：将挂架中静止的胡桃木衣架与单一曲线黄铜钩抽离出可拾取成衣动态节点，由 `batch(decor, true)` 跨全楼层实例化为 2 组共享调用；补齐 `archCounter / archChandelier / archFitting / archTailor` 合计 `335` 次未合批建筑调用，并复用 `workshop.js` 试衣回收推车几何与静态合批。实测 `1280×720` 中位帧时压至 **`p50 = 25.0 ms`**，总调用降至 **`1064–1069`**，`decor` 调用降至 **`486`**。
- **门头海报、宣传员与 `B1` 侧展台精修（`public/scene.js`）**：重排室外海报 `updatePoster()` 图文分层消除样衣遮挡店名；宣传员切换真实蒙皮 GLB 后隐藏漂浮程序化橙色扩音器，将双层大牌收紧为单行法式墨绿金字迎宾牌；`B1` 左右展示台升级为 28 边平滑胡桃木黄铜圆台。
- **最终全量 7 项回归通过**：`qa_cold_start.py` **`1.08–1.31 s`**、`qa_first_play.py` 首绘 `879 ms` / 位姿接续 `0.000m`、`qa_lookdev4.py`（9 机位全清）、`qa_detour.py`、`qa_storefront.py`（5 视口）、`verify_fitting.py`（`held/entered/worn` 完整链路）与 `44/44` 单元测试全部通过，零报错。

### m43r15 门面合批、4F/5F 壁龛配饰展架与部署缓存对齐

基线为 `a93880a`。完成上线检验前最后收口：

- **门面合批与次级道具错峰解码（`public/scene.js`）**：在 `street()` 末尾补齐 `batch(archFacade, true)`、`batch(noticeBoard, true)`、`batch(posterStand, true)`，`storefront` 未合批方块由 `117` 降至 **`38`（-67.5%）**，全场景调用压至 **`1035`**、载入期三角面降至 **`84.3 万`**；次级道具 `loadSecondaryProps()` 增加 `55ms` 让出并延后至角色主队列优先完成后触发。
- **`4F / 5F` 配饰/珠宝壁龛悬浮展架（`public/scene.js`）**：在 `extendedRails()` 为 `accessories / jewelry` 分区的 6 处墙龛补齐胡桃木黄铜悬浮展板与真实解锁配饰/珠宝 3D 模型（支持点击 360° 工艺检视），彻底填补 `4F` 两侧空白墙板。
- **Nginx 静态缓存对齐（`deploy/boutique.conf`）**：将 `/vendor/` 纳入 7 天静态缓存规则并补充 `image/svg+xml` gzip 类型，便于公网服务器拉取后直接生效。
- **全量回归通过**：`qa_lookdev4.py`（9 机位）、`qa_cold_start.py`（`1.28–1.51 s`）、`qa_first_play.py`、`qa_detour.py`、`qa_storefront.py`、`verify_fitting.py` 与 `44/44` 单元测试全部零报错通过。

### 2026-12-28 货架、实操引导与上线检查

[本轮验收与回滚](docs/stock-tutorial-review.md) · [陈列与预占案例](https://github.com/mlt519666/engineering-playbook/blob/86dde09/cases/stock-and-basket.md)。运行 Python 服务须同时保留 config/balance.json。独立 H5 静态包不提供结算服务。

[跨日经营与测试记录](docs/stock-tutorial-review.md) · [激励试算](docs/ad-validation.md) · [脱敏复盘](https://github.com/mlt519666/engineering-playbook/blob/main/cases/repeat-sale.md)

[嵌套实例同帧对照](docs/t5-package.md) · [脱敏案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/nested-instances.md)

[每日订单与店铺成就](docs/stock-tutorial-review.md) · [结算与统计案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/paid-item-goals.md)

[人物远景实测与重建](docs/t5-package.md) · [脱敏经验](https://github.com/mlt519666/engineering-playbook/blob/main/cases/index-only-lod.md)

[店内绘制与兼容路径验证](docs/t5-package.md) · [合批经验](https://github.com/mlt519666/engineering-playbook/blob/main/cases/interior-draw-budget.md)

### 教程后的旗舰店体验

登录与开店布置页不展示体验选项。完成教学后有一次限时邀请，跳过或稍后可从「店务 → 店铺福利」进入。体验结束恢复原店并结算补贴。旧版开店前已进入的体验仍按旧流程开店。

基线 44cfdad，变更 916d913。运行 `python verify_ad_forgery.py`、`python verify_batch1_taptap_trial.py` 和 `python verify_batch3_ux_diag.py` 复验。[存档与计时恢复案例](https://github.com/mlt519666/engineering-playbook/blob/94f04ff66ce84705a6440e8c8760b120032ad24a/cases/post-tutorial-trial.md)

### 采购预览和旗舰店入口 · 7d7bc51

完成教程后展示旗舰店实景与可带回的补贴，15 秒后缩至顶部「旗舰店」，可主动查看详情，体验结算后移除。用 `python verify_batch1_taptap_trial.py` 检查桌面与小屏。用 `python verify_coach_lock.py` 检查下单后衣物仍可见。[预览清理回归案例](https://github.com/mlt519666/engineering-playbook/blob/2b02770b15611c7e81823ef4ef2319123769eca9/cases/dialog-reopen-preview.md)

### 第四批 · 春日街手账与旗舰店计时

基线 9510711，功能提交 9ac9233。[实拍录屏、截图和复测方法](docs/batch4/README.md) · [到期恢复经验](https://github.com/mlt519666/engineering-playbook/blob/fa6434d715db49167eadc172efdb75c07b8c590e/cases/post-tutorial-trial.md)

- 旗舰体验从服务端确认开始，现实时间 600 秒，提前打烊也会结束。暂停、刷新和离线不续时。离线到期时在下次请求自动恢复原店、发放一次补贴。
- 店务中的七日签到按北京时间更新。次日起，每店的每日订单按营业时间计时，前 180 秒内完成有面料加奖。周一切换流行版型，匹配的基础款和同版原创款提高顾客预算。
- 登录画面讲述接店前情，跳过阅读即可开店。日报预告熟客和尺码，手账与 VIP 委托可以打开相应人物的 3D 档案。

## Batch 5A · 发布模型与分卷验收

见[构建和回归方法](docs/t5-package.md)与[经验库案例](https://github.com/mlt519666/engineering-playbook/blob/776c738/cases/h5-glb-startup.md)。公网预览 d8f6df0 验证首页、健康接口、四个更新脚本及三类模型各一份。原始模型保留在 public，预览部署使用构建后的 GLB。正式登录、广告回调和移动真机验收仍按[联调清单](docs/TAPTAP-ops.md)推进。

## Batch 5B · 贴图压缩、显存管理与低端机稳定性

见[构建和回归指标](docs/t5-package.md)。构建期在保留 `public/` 原始资产的同时对 30 个发布 GLB 的 86 张嵌入贴图执行 `EXT_texture_webp` 压缩（数据贴图无损、颜色贴图高画质 WebP），`complete.zip` 由 `43.64 MB` 降至 `33.76 MB`、`startup.zip` 降至 `12.22 MB`、`gallery.zip` 降至 `11.34 MB`；运行时在低配设备限制卖场/图鉴 `_lod1` 贴图尺寸、默认开启轻量图鉴（支持手动切换高清并在关闭时释放缓存）并修复 Three.js 跨上下文恢复遗留句柄释放导致的 `INVALID_OPERATION`（`1282`），1F 低配常驻显存由 `66.2 MiB` 降至 `51.59 MiB`、多楼层返 1F 由 `72.44 MB` 降至 `53.56 MB`，双轮上下文恢复零报错零警告。未替代 Android / iOS 真机帧率、温升与 TapTap 宿主实测。

## Phase C 经营与新手体验

[实现与验证范围](docs/PHASE_C.md) · [迭代记录](docs/ITERATION_PLAN_AND_LOG.md) · [脱敏案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/preview-and-settlement.md)

[Phase D 测试与真机验收](docs/PHASE_D.md) · [弱网与游客绑定案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/lost-reply-and-guest-save.md)

### 外婆的传家珍宝

新店引导点击「珍宝 360°」，或在一楼章节卡打开免费鉴赏。以 JWL08 为首展，六组共 18 件，展览数据独立于店铺解锁。手镯在检视台使用高细分网格与物体空间玉纹，卖场继续使用原资产。运行 python verify_phase_c.py 验证展览切换、退出和新手收银。参见[鉴赏权限案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/preview-and-settlement.md)。

另外 17 件展品由 `public/jewelry-studio.js` 在检视时构建。每件提供整体、两处专属特写和背面视角。链节、珠粒等重复部件通过实例绘制复用，切换款式时释放。回归脚本使用桌面 Edge 软件渲染并留存各款截图，844 × 390 为模拟视口，真机帧率与显存需另测。

[珠宝检视台制作笔记与同角度实拍](docs/JEWELRY_OPTICS.md) · [设计知识库技术记录](https://github.com/Mriya0306/remove-ai-design/blob/main/docs/jewelry-optics-field-notes.md)

[暗场火彩、展墙焦散与模拟佩戴](docs/JEWELRY_FIRE.md) · [设计知识库同步记录](https://github.com/Mriya0306/remove-ai-design/blob/main/docs/jewelry-fire-field-notes.md)

## 激励福利验收

运行 `python verify_ad_forgery.py` 核对开放阶段、领取限制、奖励预览与实际入账。安装 Playwright 和 Edge 后运行 `python verify_ad_ui.py`，使用临时数据库和本地试玩凭证检查第 1–3 天的入口、退出、到账与冷却。截图保存到 `.local/phase_d/perks-day*.png`。试玩验证不覆盖 TapTap 正式广告回调。参见[预览与结算案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/preview-and-settlement.md)。

本轮广告预留、跨日结算、施工暂停及离线收益范围见 [广告验证记录](docs/ad-validation.md)。`python -m unittest test_ad_reservations` 覆盖事务竞争与无广告改衣路径。

当前在线版本与前端评审基线见 [2026-12-29 交付记录](docs/DELIVERY_2026-12-29.md)，重构决策与交付规则见 [项目手则](AGENTS.md)。

## R4 双人前端评审

[查看四案对照](https://mlt519666.github.io/huajian-boutique/frontend-review-2026-12-29/R4.html) · [验证经验](https://github.com/mlt519666/engineering-playbook/blob/main/cases/scoped-ui-review.md)

基线 e7b6399。仅 G3 单侧工位抽屉、O2 名单与档案进入评审分支代码。其余 14 项各展示两名评审的方向和两个折中稿。评审页仅保存在当前浏览器，导出后可分享。两人分别评审请使用独立浏览器配置。

运行 python verify_r4.py 使用 Edge 和临时数据库，在 844×390、1280×720 模拟横屏切换员工档案、招聘和四个工位，更新五张评审截图。通过测试接口定位镜头和打开工位，未覆盖完整交易、真机与正式环境。回退时单独撤回工位与员工界面提交，保留评审记录。

[第三轮游戏实景复选](docs/frontend-review-2026-12-29/R6.html) · [方案 A 16/16 全量实拍对照台](docs/frontend-review-2026-12-29/ai-battle.html) · [实施与复测记录](review-r6/README.md)
