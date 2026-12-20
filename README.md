# 人靠衣装 · M3.8 真实尺码、售后接待、联机授权与全宽屏完善

[旗舰店直达（M3.8 新版）](https://yizhuang-m23-online.pig-ong.workers.dev/?showcase=1&v=38) · [新店开局（M3.8 新版）](https://yizhuang-m23-online.pig-ong.workers.dev/?starter=1&v=38) · [单店 H5](https://yizhuang-m1-preview.pig-ong.workers.dev/)

- **货源商城 & 店务电脑宽屏对齐**：货源与设施商城扩宽为 `min(960px, 94vw)`、8 个分类标签单行齐整无裁切；店务电脑扩宽为 `920px` 并精简批发商/选品文案。
- **真实 S / M / L 尺码库存与缺码联动**：每款在架库存按 `S / M / L` 真实扣减与补齐（恒等于在架总数），队首顾客标示需求尺码与缺码提醒，补货与自动理货优先补足缺码。
- **门店售后接待与 VIP 会员积点**：经营总览与服务台新增售后接待卡（支持**免费换码 +¥15**、**熨烫修边 +¥20**、**无忧退货并回仓保五账守恒**）；成交与售后累计 VIP 积点自动晋升 VIP 会员。
- **联机深度权限 & TapTap 激励广告预留**：好友协作新增房主**「货架授权开关」**（PRD 7.2）与协作完成后的**「送出好评 +5 亲密度」**（幂等防重）；新增默认关闭的自愿激励视频**应急周转补贴**（仅在资金 `< ¥100` 且宿主注册广告桥接时出现，每日上限 3 次、服务端防重放，不打断经营）。

## 人靠衣装 · M3.7 宽屏精简面板、全岗位增收与现实门店细节

[旗舰店直达（新版）](https://yizhuang-m23-online.pig-ong.workers.dev/?showcase=1&v=37) · [新店开局（新版）](https://yizhuang-m23-online.pig-ong.workers.dev/?starter=1&v=37) · [单店 H5](https://yizhuang-m1-preview.pig-ong.workers.dev/)

- **全弹窗大气宽屏重构**：员工管理、好友协作、分店管理、经营总览、楼层管理、装潢灯光、主题活动、VIP 委托、剧情、日报、营业时间与专柜弹窗全面升级为自适应宽屏双栏布局，精简冗余文案、消除工程术语与杂乱图标；为 6 大员工岗位配齐专属人物半身插画，23 个页面在 `360×780` / `844×390` / `1280×820` 三分辨率下零溢出。
- **全岗位员工自动增收与收银替补**：收银专员在玩家空闲且无进行中收银单时自动替补结账（含等级收益加成与导购业绩归因，玩家接手立即让位）；理货员自动整理试衣间留件并从仓库补架；裁缝师自动承接改衣小单创收；员工卡片统一展示实收业绩与服务次数。
- **现实服装店细节**：珍宝玻璃专柜支持「持钥匙开柜鉴赏」（90 秒内提升珠宝成交率 +15% 与预算 +¥20）；商品与队首顾客引入轻量 **S / M / L 尺码**展示与缺码标红；推销互补品类触发 **成套搭配连带成交**（+10% 接受率、+¥12 套装溢价、+2 满意度）。

## 人靠衣装 · M3.6 员工服务与结账

[旗舰店跟看员工](https://yizhuang-m23-online.pig-ong.workers.dev/?showcase=1&v=36) · [新店开局](https://yizhuang-m23-online.pig-ong.workers.dev/?starter=1&v=36) · [单店](https://yizhuang-m1-preview.pig-ong.workers.dev/)

在员工页点导购的「看服务」。完成推荐计一次服务，顾客接受后留货并显示待结件数。手动或自助结账才按推荐商品的价格计入员工累计销售额，普通商品不归导购。退回未付款商品不计销售。销售额已包含在门店营收里，不能再加到现金。业绩随员工记录保存，调店或解雇前的待结单不会跨店追记。

礼宾和茶歇服务完成后分别提高 2 和 3 点满意度，接下来 25 秒内的推荐成功率加 8 个百分点，受原有上限约束。重复服务只刷新时长。员工互动由打开的场景触发，服务端核对岗位、楼层、库存和冷却，未做离线员工模拟。

楼层页点击名称展开详情。账号由浏览器身份和房间标识共同决定，演示角色使用独立 Cookie。保留旧链接可继续旧进度。清除浏览器数据可能失去访问权，试玩版没有正式 TapTap 登录及跨设备恢复。

验证入口包括 `python -m unittest`、`node online/verify-game.mjs`、`node online/verify-offer.mjs`、`python verify_offer.py`、`python verify_panels.py`。公网使用 `python verify_accounts.py` 建立随机测试房间，不重置共享演示存档。见[服务与结账案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/staff-sales.md)。

## 人靠衣装 · M3.5 手持推销与员工跟看

[旗舰店试玩](https://yizhuang-m23-online.pig-ong.workers.dev/?showcase=1&v=35) · [从第一章开店](https://yizhuang-m23-online.pig-ong.workers.dev/?starter=1&v=35) · [单店试玩](https://yizhuang-m1-preview.pig-ong.workers.dev/)

1. 靠近有货的陈列柜，点衣服或配饰，也可以把商品拖到屏幕下方拿起。用轮盘走近顾客，点本人或「递给顾客」。点「放回」结束推荐。
2. 拿样时不扣库存。顾客接受后锁价留货，收银时计入小票，放弃购买或清场时释放未付款商品。顾客拒绝后手里的商品保留，可以换人推荐。换层或切换工作前建议先放回样品。
3. 从员工菜单点本层在岗员工的「看服务」，跟随观察接待。退出后回到原位置。新店需先雇人，想直接看服务可选旗舰店。新版直达链接与上一版分别保存体验进度。

本地运行 `python -m unittest`、`node online/verify-offer.mjs` 和 `python verify_offer.py`。浏览器用例固定随机结果并辅助定位顾客，检查手持模型在画面内、轮盘、拒绝、接受、项链和跟看。顾客行走在客户端模拟，服务端检查上报距离、货源和交易状态，未做服务端移动轨迹复算。见[拿样与成交案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/accepted-offer.md)。

## 人靠衣装 · M3.4 场景互动与自动剧情

[旗舰店直达](https://yizhuang-m23-online.pig-ong.workers.dev/?showcase=1&v=34) · [第一章开店](https://yizhuang-m23-online.pig-ong.workers.dev/?starter=1&v=34) · [单店试玩](https://yizhuang-m1-preview.pig-ong.workers.dev/)

- 开店后会自动出现简短对白。在初心店靠近左后方改衣台可以触发苏掌柜的场景对白。进入工位、装修、搬货、协店或打开管理界面时暂缓推进。营业中回到一楼空闲状态，达标章节按顺序自动结算。点地图里的剧情回顾或左墙荣誉牌可查进度。
- 点击队首顾客或收银员进入收银流程，点击裁缝或试衣间帘子前往相应工位，点击右墙收音机调节声音。交易、采购与广告仍需主动操作。
- 同时仅显示一条附近的场景对白。员工名牌靠近才显示，地图保留员工、活动、分店等入口。两条直达链接各自保留本浏览器的体验进度。
- 本地执行 `python verify_story_scene.py` 验证第四、五章自动推进、第一章开场去重、靠近改衣台及点击收音机。加 `--remote` 可用独立浏览器上下文测试公网直达链接。

[场景触发与章节推进案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/scene-story.md)

## M3.3 店内互动

从 2f77d9c 继续开发。执行 `python server.py` 后打开 [本机旗舰样板](http://127.0.0.1:8773/?showcase=1)，用新测试存档体验。下方 V1.4 链接仅作历史记录。

### 在店内看什么

| 场景 | 操作与反馈 |
| --- | --- |
| 前台 | 点击「礼宾服务」标牌。迎宾员在岗时会走到服务台为顾客指路。点接待按钮后按服务端冷却结算。 |
| 茶歇 | 点击茶歇台可主动奉茶。同层茶歇师会与来客会合、递杯，来客接杯致谢。主动奉茶须靠近本层吧台，冷却 12 秒。 |
| 休息与陈列 | 点击长凳、试鞋凳或镜子可优先安排下一次到访。观察落座、起身、照镜、挑选及同伴交流。货架和专柜保留原有操作。 |
| 人物 | 点击顾客打招呼，点导购安排持衣推荐。收银员和队首顾客会交谈，排队邻客有机会交流。 |
| 后勤 | 仓储、耗材、清洁与消防设施由本层理货员整理或巡检。自助收银机继续走订单分流流程。 |

新旗舰样板将迎宾员和茶歇师排在 1F。旧存档沿用原排班。设施沿用 60 项配置及基础货架，按用途共用部分动作。通道堵塞、员工不在本层或没有空闲访客时，互动可能延后或跳过。

### 实现与验证范围

- [场景](public/scene.js)按当前布局选取可达站位，最多同时进行三组互动。装修、换层、打烊时释放占用。自动到访使用场景客流，交易顾客保持原试衣与结账流程。
- 主动奉茶、礼宾等沿用 [本地规则](server.py) 和 [在线规则](online/game.mjs)。日常动作与对白在客户端播放，不跨端同步，也不自行发钱或增加满意度。
- 运行 `python -m unittest`、`node online/verify-game.mjs` 和 `python verify_feedback_fixes.py`。浏览器测试需要 Playwright 和 Edge，覆盖旗舰样板接待、递杯、落座、导购推荐、3F 奉茶与切层。未逐项实测全部摆法或 TapTap 真机。
- [互动站位与验收案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/paired-visits.md)

## 历史版本 · 花间衣铺 V1.4

[💾 在线试玩（保留老存档）](https://huajian-studio-v11-orca.pig-ong.workers.dev/)　·　[👑 高配旗舰体验版（Lv.8 · 3 层满配）](https://huajian-studio-v11-orca.pig-ong.workers.dev/?showcase=1#f1a90000000000000000000000000003)　·　[🌱 初步开店体验版（Lv.1 从零开始）](https://huajian-studio-v11-orca.pig-ong.workers.dev/?starter=1#57a00000000000000000000000000001)　·　[V1.4 更新记录](docs/15-V1.4.md)

## V1.4 核心升级

1. **真实可走上的 3D 自动扶梯 & 可步入的 3D 玻璃观光电梯（告别按钮切换）**：
   - 大厅入口左侧落成 **3D 动态自动扶梯**，右侧落成 **3D 全景玻璃观光电梯**。
   - **自动扶梯**：人物走上地面金光踏板，扶梯梯级自动托载玩家第一人称丝滑上升/下降至目标楼层（1F ↔ 2F ↔ 3F）。
   - **玻璃观光电梯**：玩家走近电梯门自动滑开，步入玻璃轿厢后门自动关闭并平稳升降，抵达目标楼层开门走出，全程无需按钮点击。
2. **修复高配旗舰店顾客进店队列 + 全楼层热闹客流**：
   - 修复高配预设 `arrivals` 序列不足导致顾客未进店的问题，并在无损迁移中自动补足进店客流；2F/3F 上层亦同步增设逛店顾客实体。
3. **热闹繁华的春日商业街（真实邻店 + 10 位街边行人 + 缓行街车）**：
   - 走出店门可漫步整条商业街：紧邻左侧新增 **🏪 24H 晴空便利店**（货架饮料橱窗 + 户外自动贩卖机），紧邻右侧新增 **🥐 麦香法式面包房**（法式条纹雨棚 + 面包甜点窗景 + 户外阳伞茶座），街对面 5 间特色商铺（繁花花艺屋、街角手冲咖啡、仲夏冰激凌、慢时光书店、蜜糖甜品工坊）。
   - 街道新增斑马线、复古路灯、长椅、2 辆缓行马卡龙小车与 **10 位往来漫步的 3D 行人**。
4. **全面具象化视觉面板（排查并升级所有剩余文字弹窗）**：
   - 电梯蓝图升级为黄铜圆形呼叫键面板；打烊弹窗升级为卷帘门结算卡；店长手册升级为 6 格交互图鉴卡；结算日报增加图标与盈利印章；经营总览的队首顾客升级为带商品图与表情的卡片。

![V1.4 热闹旗舰大厅、3D扶梯电梯与顾客](showcase.png)

![V1.4 繁华春日商业街：24H便利店、麦香面包房与街边行人](street.png)

## 本地运行与测试

双击 `start.cmd` 或运行 `python server.py`，访问 [本机店铺](http://127.0.0.1:8774/)（持久化存档 `boutique-save.sqlite`）。
- `python -B -m unittest -v`（31 项回归）与 `node online/verify-game.mjs`
- `python verify_ui.py` / `python verify_fitting.py` / `python verify_private.py`

## 人靠衣装 M1
[当前开发与验收计划](docs/M1-plan.md) · [工程经验与回归案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/preview-reward-boundary.md)。旧版说明仅供历史参考。

### 商品图标验收
使用 Playwright 与 Edge 运行 python verify_catalog_icons.py，检查 280 个商品在统一主色下的 32 像素渲染冲突与重点品类。相似度仍需按款名分组目检，见[验收案例](https://github.com/mlt519666/engineering-playbook/blob/main/cases/preview-reward-boundary.md)。
