# 花间衣铺 · V0.6

[进入 V0.6 公网试玩](https://huajian-studio-v06-r72fp.pig-ong.workers.dev/)　·　[开发与验证记录](docs/07-V0.6.md)　·　[V0.5 旧服](https://huajian-studio-v05-b73ac.pig-ong.workers.dev/)

新旧服独立，进度不互通。打开新版会自动加入当前浏览器的试玩房间。仅向打算邀请的朋友分享完整地址。游戏通过浏览器 Cookie 区分玩家，请保留 Cookie 与带 # 的完整房间链接。

![营业中的店铺](preview.png)

## 第一笔交易

- 按住空白处拖动转头，用 WASD、触屏摇杆或点击地面移动。右上角菜单可导航，抵达后按 E 或点右下角的工位提示。返回店内用 Esc 或右上角 ×。
- 选择收银，把客人递来的衣物从白圈拖向柜台上的虚线圈，变绿后松开。按住扫码枪移动红光，对准条码保持约三分之一秒。然后把衣服放进袋子，将纸袋递还顾客。
- 按住物体时用滚轮、Q / R 或第二根手指绕转。单击、拖偏和中途取消不会确认挂衣或完成交易。需要放下衣物时，请等目标圈变绿。
- 领箱时按住纸箱向上提。将箱子搬到对应衣架，沿封条从左往右撕开，向外掀两片盖子。按住箱中衣物向上拖，衣服会展开，让挂钩对准指定位置再松手。

![补货](cargo.png)

## 营业与试穿

点左上角时钟或走到门外点挂牌。默认 10:00–19:00，现实 1 秒对应游戏内 1 分钟。支持跨午夜。改时间保留已营业时长；若新时长已经用完会立即打烊。打烊时退回在途余货和未用工钱，结算租金并生成账单。不开门不会自动进入下一天。

顾客按需要选购衣物，拿到试衣间转换成穿着状态，再展示、排队。展示中的衣物暂时从货架隐藏，结账才扣库存。按同一款式设计颜色、图案、长度、袖型与滚边，改衣客人每天提出一种需求。

![店门与营业牌](street.png)

## 邀请真人分工

店长打开右上菜单的「招工 / 打工」，发出委托并复制邀请链接。朋友使用另一浏览器或设备打开该完整地址，再从菜单进入接单大厅。直接发不带房间标识的首页可能进入不同房间。建议等员工就位后再开启高峰。每店最多三位不同岗位帮手，打烊前已完成的计件工资保留。

## 本地部署与测试

解压后双击 start.cmd，或使用 Python 3.10 及以上执行 python server.py，然后访问 [本机店铺](http://127.0.0.1:8769/)。端口占用时可指定 --port 8770。LAN 使用 --host 加主机的实际局域网地址。仅用于可信网络。首次运行会复制同目录的 V0.5 SQLite 存档到 boutique-v06.sqlite，旧档不变。本地与云端分别存档。WebGL 2 为必需，推荐横屏。Three.js 随包提供，见 [许可](THREE-LICENSE.txt)。

- python -m unittest -v 运行本地业务回归。
- python verify_ui.py 使用临时存档和 Edge 双会话；设置 DEMO_URL 时使用指定的测试站点。python verify_fitting.py 追踪顾客换装阶段。两个脚本都需 Playwright 与 Edge，会更新截图。
- node online/build.mjs 生成 Worker 静态目录，托管配置见 online/wrangler.jsonc。浏览器单机包可用 node online/private-build.mjs 生成，再运行 python verify_private.py。单机包没有跨设备联机能力。

## Architecture & Playbook

沿用[可达性](https://github.com/mlt519666/engineering-playbook/blob/main/cases/layout-revision.md)、[分批交付](https://github.com/mlt519666/engineering-playbook/blob/main/cases/batch-custody.md)及[限时交接](https://github.com/mlt519666/engineering-playbook/blob/main/cases/timed-handoff.md)。[拖动验收](https://github.com/mlt519666/engineering-playbook/blob/main/cases/spatial-commit.md)对应 public/workshop.js 与 verify_ui.py。
