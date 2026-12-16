# 花间衣铺 · V0.4

第一人称 3D 服装店经营游戏。到工位后亲手完成搬箱、拆封、挂衣、扫码装袋和缝制。支持同服店长和最多三名不同岗位的帮手一起经营。

![店内视角](preview.png)

## 本地启动

安装 Python 3.10 或以上，双击 start.cmd 或在项目根目录执行 python server.py。打开 [本机试玩](http://127.0.0.1:8767/)。浏览器需要 WebGL 2，推荐桌面或手机横屏。无需 npm 和外部资源。端口冲突可以用 python server.py --port 8768 并对应修改网址。终端启动时按 Ctrl+C 关闭。

首次启动会把同目录的 boutique-v03.sqlite 复制成 boutique-v04.sqlite。没有 V0.3 存档时尝试 save.sqlite，否则新建。请沿用原来的浏览器配置与主机名。不同版本运行时要使用各自的源码目录。停服后再备份数据库，切勿将存档、Cookie 或密钥放入仓库。

## 第一天怎么玩

WASD、摇杆或点击地面移动，拖动转向，方向键调视角。底栏或右下角按钮可导航到工位，靠近后再按 E 或再次点选。操作通过鼠标或触屏拖动完成。

1. 出生点就在领货区。点领箱选短衫，点搬到衣架或走到左侧短衫架。沿封条向右划开，把衣服逐件向上拖挂。剩货可带回门口退箱。
2. 点收银台前往柜台。到位后把吊牌从左往右划过扫描线，再把衣服拖进下方购物袋。顾客超预算时，可在经营菜单选择宣传或定价。
3. 左后方的设计台可选款式、颜色、纹样、衣长、袖型和滚边。用手绘区画印花，点击开始缝制，完成车缝后返回货架查看。
4. 经营菜单里选择扩建，到门口拉动卷尺。一次支付 360 金币，可多布置 36 平方米。右侧装修可添加、拖动、旋转、移除家具并换墙色。
5. 招工 / 打工可发布委托。另开无痕窗口或独立浏览器配置接单。普通标签页共享玩家。高峰每个营业日一次，排队超过 35 秒的客人会流失，熟悉各岗位后再开。

![搬运中的货箱](cargo.png)

![设计台](design.png)

同一可信局域网联机时，用 python server.py --host 主机局域网IPv4 启动。其他设备访问该主机的 8767 端口。匿名身份与位置上报仅用于小范围体验，不适合公开部署。

## 开发与验收

- [V0.4 交互、数据与实测](docs/05-V0.4.md) · [V0.3 历史说明](docs/04-V0.3.md)。原始需求分析、PRD、技术选型和阅读手册保留在 docs，旧版本的快捷操作与端口不再适用。
- 运行 python -m unittest -v 做临时库回归。可选验证 python verify_ui.py 需要 Playwright 与 Edge，使用 18767 端口和临时数据库，会更新截图。python verify_crowd.py 用 18768 端口采样可见顾客间距。
- 运行所需 Three.js 0.183.2 已随包提供，见 [许可](THREE-LICENSE.txt)。本版尚未接入 TapTap 或打包 Android 客户端。

## Architecture & Playbook

采用[分段履约](https://github.com/mlt519666/engineering-playbook/blob/main/cases/partial-release.md)和[布局可达性](https://github.com/mlt519666/engineering-playbook/blob/main/cases/layout-revision.md)。[逐件交付与整单支付](https://github.com/mlt519666/engineering-playbook/blob/main/cases/batch-custody.md)对应 atelier.cargo、atelier.release 和 test_cargo。
