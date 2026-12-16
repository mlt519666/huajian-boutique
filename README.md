# 花间衣铺 · V0.5

[公网多人试玩](https://huajian-studio-v05-b73ac.pig-ong.workers.dev/) 已开放。首次进入会创建一个随机房间。店长点击「招工 / 打工」，发布工作并复制联机邀请链接。另一位玩家用独立浏览器或设备打开完整链接，再进入招工大厅接单。请保留网址中 # 后的房间标识，单独发送首页会加入不同房间。仅将房间链接分享给希望邀请的玩家。

公网版采用匿名浏览器身份，进度保存在独立的房间存储中，保留原浏览器 Cookie 和完整网址才能继续原来的店铺。每房间最多创建 16 个试玩身份，同一店铺最多一位店长和三位帮手。请勿上传个人信息或把试玩进度当作永久资产。

[私人单机试玩](https://fleur-boutique-private-05-h7q.inquisitivefjord5.chatgpt.site) 仅限所有者访问，进度保存在当前浏览器。清理站点数据会清除进度。另可使用本地服务版。

![店内实景](preview.png)

## 先做一单改衣

1. 进店后等约六秒，客人会走向左后方的服务台。点头顶气泡或底部「裁剪」走过去，到达后按 E 或再点一次。
2. 点击客人交谈，再接过衣物，点机台把衣物放到压脚下。可点三维物件或跟随物体的文字提示。
3. 第一天客人想收紧腰围，选「改腰围」。机针、手轮和布料会自动运动，约 2.6 秒后点衣服交还，到账 55 金币。改裤长、换拉链、补破洞在不同营业日轮换。
4. 点「离开工位」或按 Esc 退回店内。自由走动用 WASD、屏幕摇杆或点击地面，拖动转头。横屏效果更好。

![改衣台](tailor.png)

## 在三维场景中经营

- 收银台接过商品，拿枪，点衣服上的条码。扫描通过后再拿起衣物、放入纸袋、交袋收款。预算或库存不合要求时先处理缺货、改价或宣传。
- 门口选箱，搬到对应款式的货架。撕封条、开后盖、开前盖，拿出最上面的衣物，挂到金色横杆。每件单独计数。搬运途中可退回门口还箱。
- 设计台点击线轴换色，调整款式、纹样、袖型、衣长和滚边。手绘印花可在小画布上自由绘制。点机台自动缝制，检查样衣后确认上新。
- 经营菜单提供进货、定价、宣传、扩建、分店、商圈和日报。扩建需到店门前拉出卷尺并确认。装修保留可达性校验。

![柜台实景](checkout.png)

## 多人试玩与部署

Windows 安装 Python 3.10 或以上，双击 start.cmd，或输入 python server.py，再打开 [本机店铺](http://127.0.0.1:8768/)。安装包自带 Three.js，无需 npm。需 WebGL 2。端口冲突时用 python server.py --port 8769 并更改网址。

同机使用无痕窗口或独立浏览器接单。局域网主机运行 python server.py --host 主机局域网IPv4，其他设备访问该主机的 8768 端口。一店最多三名不同岗位帮手，单次委托自动验收，整班收银逐件付薪。店长与店员都要到对应工位操作。仅用于可信网络，不要将本地端口暴露到公网。

首次运行会将同目录 boutique-v04.sqlite 复制到 boutique-v05.sqlite，不改旧库。若没有 V0.4 则尝试 V0.3 和初始库。继续使用同一主机名和浏览器配置才能找回身份。不同版本请用独立源码目录。在线私人存档与本机 SQLite 存档相互独立。

## 说明与测试

- [工位与交接说明](docs/06-V0.5.md) · [V0.4 历史记录](docs/05-V0.4.md) · [Three.js 许可](THREE-LICENSE.txt)
- python -m unittest -v 运行服务端回归。可选的 python verify_ui.py 需要 Playwright 和 Edge，在临时库运行两名玩家的整套流程并刷新截图。
- 用 Node 24 运行 node online/private-build.mjs 生成单机网页，python verify_private.py 可在隔离浏览器验证同一套玩法与刷新恢复。在线多人版由 online/worker.js 与 online/game.mjs 实现。node online/build.mjs 生成供 Wrangler 使用的静态资源，配置见 online/wrangler.jsonc。
- 游戏素材为程序生成的三维模型。当前原型尚未接入 TapTap、实名认证和安卓打包。

## Architecture & Playbook

延续 [分段履约](https://github.com/mlt519666/engineering-playbook/blob/main/cases/partial-release.md)、[布局可达性](https://github.com/mlt519666/engineering-playbook/blob/main/cases/layout-revision.md)和[逐件交付](https://github.com/mlt519666/engineering-playbook/blob/main/cases/batch-custody.md)。新增[交接状态与动画恢复](https://github.com/mlt519666/engineering-playbook/blob/main/cases/timed-handoff.md)对应 atelier.repair、public/workshop.js 与 test_tailor。
