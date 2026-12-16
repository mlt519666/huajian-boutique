# 花间衣铺 · V0.9

[在线试玩](https://huajian-studio-v09-q7p4x.pig-ong.workers.dev/)　·　[开发与验证记录](docs/10-V0.9.md)　·　[返回 V0.8](https://huajian-studio-v08-m3kn9.pig-ong.workers.dev/)

## 原创服装与多件结账

1. 进门向右转，到原创设计台。填写款名，选择版型、面料、袖长与滚边。手绘印花支持五色、三档笔宽、撤销、清空和花形印章。点完成后把样衣拖入机台，确认上新。版型随首批 10 件一起保存。
2. 再次进入设计台，打开「★ 版型册」，点选已保存的款式即可按原样复产 10 件。复产沿用原有名称和价格。若要单独创建新款，走设计上新流程。
3. 在装修中点服装图标选款，再点家具图标摆放。也可点已摆好的衣架或货柜，直接点服装图标换款。拖动实物或点地面金色加号调整位置，保存后从收货区上货。靠近棕金色星标价签，点牌子修改款名和价格。
4. 第二位客人在有足够合适的库存时会选两件。逐件将衣服拖到柜台，拿扫码枪对准条码。系统显示件数和累计金额。扫齐后一次收款、整叠装袋、交袋。想试三件单，提前补足库存，并关注第五位客人。

![版型设计](design.png)

![星标吊牌](signature.png)

![多件扫码](multi.png)

## 开局

旧版和新版分开存档。新店从 ¥880、一组衣架、三件基础款开始。在开店页从短衫、半裙中选择一条供货线，选择位置、朝向和墙色。进入游戏后可以随时在「装修」中调整。

![开店选择](opening.png)

## 先体验一轮经营

1. 在空白处拖动转头，WASD、摇杆或点地面移动。菜单可导航到工位，抵达后点右下角提示或按 E。Esc 或 × 离开。滚轮、空手双指捏合或「缩放」调节 45°–100° 视野。抓住物品时滚轮、Q / R 或第二根手指用于旋转。
2. 选择「订货」，到门口输入 1–30 件。货款立即扣除，等待约 8 秒，收货区才出现箱子。点箱扛货，到匹配的衣架旁向上划一次挂一件，也可整箱上货。空仓不摆假箱子。点收货区招牌可查看完整清单。
3. 在「定价」中输入售价，最小单位 0.1 元。顾客预算低于售价时可调价、做宣传或送客。营业期间持续补入顾客。默认 10:00–19:00，现实 1 秒对应店内 1 分钟，点左上时钟或门外挂牌可改。
4. 到收银台，把白圈处的物品拖到虚线圈，拿扫码枪对准吊牌，保持至变绿。扫码和信用卡支付按显示屏金额输入。现金找零点选面额，可撤回，金额正确才能交付。最后装袋并递还顾客才入账。全部为游戏模拟。
5. 改衣台每完成一单获得 ¥55 和一条好评。每两条好评升一级。第二级可签约另一家基础供应商、购买货柜和长凳，第三级可签约旗袍供应商。新顾客约 6 秒后到位。

![现金找零](cash.png)

## 两处独立工位

进门右手边是原创设计台，店铺左后方是顾客改衣台。两个位置分别配备缝纫机。选择菜单导航到设计台后，手动向右转面对台面。改衣在另一侧接待客人，两个岗位可分别委托。

![陈列工具](builder.png)

![顾客改衣台](tailor.png)

## 制作与陈列

- 店长或接到设计委托的玩家可以在设计台制作。修改面料、版型或图案，将样衣拖入机台，确认上新得到 10 件。使用版型册复产会累加到原款。原创款有独立售价，只能在店内生产。
- 打开「货源与家具」购买衣架或货柜。在装修工具栏中点服装和家具图标，拖动、旋转后保存。移走最后一个陈列位时，该款架上余货退回收货区。
- 保存后到收货区领箱上架。每个陈列位容纳 6 件，同款多架共享库存。直接抓衣是本地陈列预览，布局或库存变化会复位。

![家具与货源](market.png)

## 邀请真人分工

店长打开右上菜单的「招工 / 打工」，发出委托并复制邀请链接。朋友使用另一浏览器或设备打开该完整地址，再从菜单进入接单大厅。直接发不带房间标识的首页可能进入不同房间。建议等员工就位后再开启高峰。每店最多三位不同岗位帮手，打烊前已完成的计件工资保留。

## 本地部署与测试

解压后双击 start.cmd，或使用 Python 3.10 及以上执行 python server.py，然后访问 [本机店铺](http://127.0.0.1:8772/)。端口占用时可指定 --port 8773。LAN 使用 --host 加主机的实际局域网地址。仅用于可信网络。首次启动新建 boutique-v09.sqlite，保留旧档。本地与云端分别存档。WebGL 2 为必需，推荐横屏。Three.js 随包提供，见 [许可](THREE-LICENSE.txt)。

- python -m unittest -v 运行本地业务回归。node online/verify-game.mjs 核对在线交易规则。
- python verify_ui.py 使用临时存档和 Edge 双会话；设置 DEMO_URL 时使用指定的测试站点。python verify_fitting.py 追踪顾客换装阶段。两个脚本都需 Playwright 与 Edge，会更新截图。
- node online/build.mjs 生成 Worker 静态目录，托管配置见 online/wrangler.jsonc。浏览器单机包可用 node online/private-build.mjs 生成，再运行 python verify_private.py。单机包没有跨设备联机能力。

## Architecture & Playbook

[逐项校验与一次交付](https://github.com/mlt519666/engineering-playbook/blob/main/cases/ordered-lines.md)记录 V0.9 的订单回放边界。

[货源与库存守恒](https://github.com/mlt519666/engineering-playbook/blob/main/cases/delivery-inventory.md)记录本次可复用经验。相机与工位测试记录见[第一人称连续性](https://github.com/mlt519666/engineering-playbook/blob/main/cases/continuous-view.md)。沿用[可达性](https://github.com/mlt519666/engineering-playbook/blob/main/cases/layout-revision.md)、[分批交付](https://github.com/mlt519666/engineering-playbook/blob/main/cases/batch-custody.md)及[限时交接](https://github.com/mlt519666/engineering-playbook/blob/main/cases/timed-handoff.md)。[拖动验收](https://github.com/mlt519666/engineering-playbook/blob/main/cases/spatial-commit.md)对应 public/workshop.js 与 verify_ui.py。
