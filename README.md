# 花间衣铺 · V0.3

在浏览器里第一人称经营一家 3D 服装店。打开 [本机店铺](http://127.0.0.1:8766/) 可以进店、改布局、给其他店长打工。适合可信本机和小范围局域网体验。

![店铺视角](preview.png)

## 启动和存档

安装 Python 3.10 或以上（实测 Windows Python 3.12），双击 start.cmd。也可以执行 python server.py 后打开上面的地址。无需 npm 或联网加载资源，浏览器须支持 WebGL 2，推荐桌面或横屏。控制台启动时按 Ctrl+C 停服。若端口占用，可改用 python server.py --port 8767 并修改访问地址。

程序初次启动在当前目录建立 boutique-v03.sqlite。如果旁边已有 V0.2 的 save.sqlite，先复制一份数据库，旧文件保留。继续使用同一主机名和浏览器配置来识别原来的店铺。不要将数据库、Cookie 和运行日志分享或上传。备份前先停服。

## 先试这四件事

1. 拖动转头，WASD 或左下摇杆走动。点地面自动寻路，方向键转向，视角按钮切换俯视。点衣架补货、点裁剪台改衣、按 E 或点收银按钮结账。底栏保留快捷操作，不需要每次走到工位。
2. 点装修，选中家具后拖动，或点选再点地面。R 旋转，右上换墙色。可添加三种服装架、陈列台、长凳和绿植。按半米网格摆放，最多 14 件。点击保存布局，通道受阻或相互重叠会提示，取消放弃草稿。收银台、试衣间和外墙固定。
3. 在招工 / 打工里分别发出整班收银、补货和裁剪三份工作。打开无痕窗口、其他浏览器或其他浏览器配置进入同一网址，选择工作。普通同浏览器标签页共享玩家，多个无痕窗口也可能共享。局域网联机时，主机用 python server.py --host 主机的局域网IPv4 启动，设备在同一可信网络打开 http://主机的局域网IPv4:8766/ 。
4. 先宣传，再开启高峰。未进店的客人加快到店。队首耐心归零会流失，期间不能暂停。每个营业日 12 人，接待结束后打烊。店长通过经营菜单查看商圈、日报和分店。

![装修俯视](layout.png)

## 代码与验证

- server.py 负责 SQLite 快照、请求去重、岗位授权、临时位置与收支。floor.py 管理布局验证和顾客时钟。public/scene.js 用 Three.js 生成三维陈设、成衣、人物和行走动画，public/app.js 处理经营界面与操作。
- python -m unittest -v 在独立临时库验证 11 项业务行为。可选的 python verify_ui.py 需另装 Playwright 与 Edge，用 18766 端口启动临时服务并更新预览图。
- 运行所需 Three.js 0.183.2 已放在 public 目录中，许可见 [THREE-LICENSE.txt](THREE-LICENSE.txt)。
- [V0.3 玩法和开发说明](docs/04-V0.3.md)。旧版 [需求分析](docs/01-需求分析.md)、[PRD](docs/02-PRD.md)、[发行方案](docs/03-开发与发行.md) 和阅读手册保留为 V0.2 基线，运行步骤和人数规则以本页为准。

## Architecture & Playbook

[工程经验库](https://github.com/mlt519666/engineering-playbook) 中的 [分段履约](https://github.com/mlt519666/engineering-playbook/blob/main/cases/partial-release.md) 用于整班薪酬。新增 [可达性与布局修订](https://github.com/mlt519666/engineering-playbook/blob/main/cases/layout-revision.md) 对应 floor.validate 与 test_layout。协议与渲染分开，位置只用于表现，结算以数据库为准。玩法和画面为原型，未接入 TapTap 账号或公网服务。
