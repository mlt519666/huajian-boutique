# 花间衣铺 · V0.7

[在线试玩](https://huajian-studio-v07-j4mz8.pig-ong.workers.dev/)　·　[版本与验收说明](docs/08-V0.7.md)　·　[返回 V0.6](https://huajian-studio-v06-r72fp.pig-ong.workers.dev/)

新旧服独立，进度不互通。打开新版会自动加入当前浏览器的试玩房间。仅向打算邀请的朋友分享完整地址。游戏通过浏览器 Cookie 区分玩家，请保留 Cookie 与带 # 的完整房间链接。

![营业中的店铺](preview.png)

## 第一笔交易

- 右上菜单选收银，走到柜台后按 E 或点工位提示。工位保留进场朝向，拖动空白处转头。用 WASD、触屏摇杆或点击地面移动，Esc 或 × 离开工位。
- 将白圈处衣物拖进虚线圈。抓住扫码枪，移动红光瞄准吊牌，保持至变绿。根据客人出示的支付方式核对金额。用收银键盘输入，确认后将衣服装袋，再把纸袋递给顾客。最后一步才成交。
- 第一天前三位依次体验扫码、现金、信用卡。首位输入 68，第二位收 100 找 12。第三位预算 110，默认旗袍售价 118。可在「经营 → 定价」把旗袍改为 110 再输入 110，或提前做宣传并按原价收款。

![顾客付款](payment.png)

## 衣架与补货

- 靠近衣架，按住衣物拖动，用滚轮、Q / R 或第二根手指绕转，松开放到同款架、陈列台、长凳或空地。预览只影响当前画面，货架刷新时会复位。
- 向左下看，点入口左边标有款式的箱子，也可以靠近后点「门口领箱」选箱。扛箱走到对应衣架，从屏幕下半部往上划，每次挂一件，或点「整箱上货」挂完余货。

![补货](cargo.png)

## 营业与试穿

点左上角时钟或走到门外点挂牌。默认 10:00–19:00，现实 1 秒对应游戏内 1 分钟。支持跨午夜。改时间保留已营业时长；若新时长已经用完会立即打烊。打烊时退回在途余货和未用工钱，结算租金并生成账单。不开门不会自动进入下一天。

顾客按需要选购衣物，拿到试衣间转换成穿着状态，再展示、排队。展示中的衣物暂时从货架隐藏，结账才扣库存。按同一款式设计颜色、图案、长度、袖型与滚边，改衣客人每天提出一种需求。



## 邀请真人分工

店长打开右上菜单的「招工 / 打工」，发出委托并复制邀请链接。朋友使用另一浏览器或设备打开该完整地址，再从菜单进入接单大厅。直接发不带房间标识的首页可能进入不同房间。建议等员工就位后再开启高峰。每店最多三位不同岗位帮手，打烊前已完成的计件工资保留。

## 本地部署与测试

解压后双击 start.cmd，或使用 Python 3.10 及以上执行 python server.py，然后访问 [本机店铺](http://127.0.0.1:8770/)。端口占用时可指定 --port 8771。LAN 使用 --host 加主机的实际局域网地址。仅用于可信网络。首次运行会复制同目录的 V0.6 或更早的 SQLite 存档到 boutique-v07.sqlite，旧档不变。本地与云端分别存档。WebGL 2 为必需，推荐横屏。Three.js 随包提供，见 [许可](THREE-LICENSE.txt)。

- python -m unittest -v 运行本地业务回归。node online/verify-game.mjs 核对在线交易规则。
- python verify_ui.py 使用临时存档和 Edge 双会话；设置 DEMO_URL 时使用指定的测试站点。python verify_fitting.py 追踪顾客换装阶段。两个脚本都需 Playwright 与 Edge，会更新截图。
- node online/build.mjs 生成 Worker 静态目录，托管配置见 online/wrangler.jsonc。浏览器单机包可用 node online/private-build.mjs 生成，再运行 python verify_private.py。单机包没有跨设备联机能力。

## Architecture & Playbook

本版的相机与工位测试记录见[第一人称连续性](https://github.com/mlt519666/engineering-playbook/blob/main/cases/continuous-view.md)。沿用[可达性](https://github.com/mlt519666/engineering-playbook/blob/main/cases/layout-revision.md)、[分批交付](https://github.com/mlt519666/engineering-playbook/blob/main/cases/batch-custody.md)及[限时交接](https://github.com/mlt519666/engineering-playbook/blob/main/cases/timed-handoff.md)。[拖动验收](https://github.com/mlt519666/engineering-playbook/blob/main/cases/spatial-commit.md)对应 public/workshop.js 与 verify_ui.py。
