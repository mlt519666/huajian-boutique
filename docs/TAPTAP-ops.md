# T0 · TapTap H5 部署核验表

本轮只在本机验证。未部署、上传、发广告或接入生产监控。基线为 `1ad1b29`。原 `online/package_taptap.py` 依赖旧的本机存档预览构建。新联网制品以 [T5 清单](t5-package.md) 为准，旧 [M42 材料](TAPTAP_M42.md) 仅供资料准备。

## 发布前逐项核对

- [x] 联网服务选定自有 HTTPS 同源页面和 API，Nginx 转发给单实例 Python + SQLite WAL。Workers、Pages、本机存档预览不承接联网发奖或登录。公网预览的 HTTP 端口仅供测试。不得输入真实密码。
- [x] 运行 `python online/package_taptap.py` 后从 `.local/taptap/manifest.json` 对照首包、高清资源和完整 ZIP。仅完整前端包具备所有本地资源，服务器另行提供。参阅[官方 H5 包体上传与自测](https://developer.taptap.cn/minigameapidoc/dev/engine/cli-guide/package-upload/)。[启动性能指南](https://developer.taptap.cn/minigameapidoc/dev/tutorial/performance/launch/launch-speed/)给出的 JS 引擎主包和总包限制不能直接证明 H5 静态包达标。
- [ ] 开发者中心核对 H5 压缩包和解压后上限，记录应用类别、日期、解析结果和自测入口。确认平台页面是否允许同源 API。若由平台托管静态文件且仅允许跨站请求，当前相对路径无法连到自有 API，暂缓提交直至适配并真机复验。
- [ ] 域名、证书链、备案及网络白名单由实际主体核验。记录 WebView、iframe 或顶级页面、真实 Origin、宿主版本和 `window.tap` 能力。现有 Nginx 的 SAMEORIGIN 会阻止跨源嵌套。仅在确定受信父页面后配置精确 CSP frame-ancestors 和配套响应头。
- [ ] 在 Android、iOS 和 PC 逐一验证游客首单、注册绑定、重启续档、登录切换、删除、后台回切。记录结果和响应码，禁止复制 Cookie 或请求体。现状 HttpOnly + SameSite=Strict，TLS 终止在配置好的本地 Nginx 时加 Secure。跨站 iframe 须先实测 Cookie 送达，Lax 无法保证第三方嵌入。若受阻，再设计短期可撤销会话并复核 CSRF。见 [CORS 指南](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)。
- [ ] 游戏 ID、隐私政策、服务协议、账号注销入口、第三方 SDK 列表、适龄、权利证明、商店图标与截图、30–60 秒完整首局视频、客服与投诉渠道。见[平台创建说明](https://developer.taptap.cn/minigameapidoc/quick-start/guide/creation-improvement/)。
- [ ] 激励视频先完成可信签发与验票联调。由管理员在受控环境配置真实广告位与密钥。真机逐项测拒绝授权、取消、断网、看完、回调重复、退出换号、非宿主隐藏。不得记录签名、广告位编号或用户凭证。
- [ ] 3–5 人首次盲测。只展示游戏，观察者不提示操作。经同意后录制游客开店、首单、日结，裁去通知与个人信息。按下表每人一行，只记录匿名序号。

| 序号 | 设备/横竖 | 开店秒数 | 首单秒数 | 首个停顿位置 | 误点 | 启用图解 | 广告反应 | 到达日结 | 退出原因 |
|---|---|---|---|---|---|---|---|---|---|
| 待招募 | | | | | | | | | |

## T10 · 部署、幂等与恢复

基线 `server.py:2302 request` 已有同账号同 key 的写操作去重，`server.py:2461–2630` 认证无登录重试保护。`deploy/boutique.conf:13,30–39` 关闭访问日志，仅认证限流。差异见 `git show 4adbd5e`。

- [x] 保留原订单、收银和广告的 SQLite receipts 事务。重复参数读取当前状态，异参复用 key 拒绝。新增 `reserve_auth` 在注册/登录事务内记录 uid、模式、请求键与 600 秒有效期。同一登录键重试回 409，避免额外签发会话。新客户端 `submitAuth` 每次提交创建一个随机键，网络层重试须复用原键。旧版无键登录不受该去重保护。
- [x] `allow_request` 按客户端 IP 分桶，广告每秒 1 次、突发 6，订单/收银每秒 10 次、突发 32，认证每秒 2 次、突发 16。桶只在单进程内生效。Nginx 外层 API 每秒 30 次、突发 60，均返回 429。共享网络需根据实测调节。
- [x] `Handler._valid_origin` 默认同源。仅受信本机 Nginx 使用 `SHOP_LOCAL_PROXY=1`，后端端口仅绑定回环，边缘代理覆盖 X-Real-IP 与 X-Forwarded-Proto。可选 `SHOP_CORS_ORIGINS` 为空格分隔的精确 HTTPS Origin，不得设任意来源。按需安装 `/etc/boutique/runtime.env`，仅管理员可读。保持广告和诊断关闭直至具备条件。
- [x] 本机测试对同一写请求四路并发，只落一份凭据。在线备份采用 [SQLite Backup API](https://www.sqlite.org/backup.html) 与 PASSIVE checkpoint，在临时文件执行完整性检查后发布快照。恢复演练已核对独立副本中的 state 数据与 receipts 数量。未测公网容量、持续锁竞争与整机恢复。
- [ ] Linux 部署前先校验 `nginx -t`、日志目录可写、TLS 与请求头。安装 deploy 下服务和定时器，启用 `boutique-backup.timer` 后每日主机时间 03:30 运行。核对权限、磁盘告警、加密异地副本及过期清理策略，脚本不会代删旧备份。恢复时停写、保留原库及 WAL/SHM，复制通过校验的快照到全新路径后切换 SHOP_DB，验证登录/余额/防重和健康检查。失败则切回保留的原路径。
- [ ] 回滚按部署版本整体切回，演练可 `git revert 4adbd5e`。新增 auth_requests 表可保留。不得回退广告验票后继续开放广告。

## T6 · 最小日志与基线

原 `public/app.js:1072 submitAuth`、`2400 sync` 无事件管道。差异见 `git show 4501bef` 以及广告入口的 `requestRewarded`。

- [x] 默认关闭。确认告知与授权后启用 `SHOP_DIAGNOSTICS=1`。单机预览不上报，Tap 宿主未授权时不上报。只接收枚举、动作名和受限数值。上传省略 Cookie 和 Referer，不发送异常文本、堆栈或账号。API 正常响应后开始统计，之前的启动失败不在覆盖范围。
- [x] `shopEvent` 记录登录或注册成功、游客开店、首日首单时距页面打开的秒数、日结、页面启动、FPS 样本和异常。FPS 取页面连接后约第 10 秒起连续 3 秒前台 RAF 频次，无法代表 GPU 实际绘制或低端真机表现。错误码 0 普通异常、1 TypeError、2 未处理 Promise。广告事件按 action 与 tap/web 分类。客户端统计只做诊断，发奖以服务端事务为准。
- [x] 服务端 `Handler._client_event` 收到合法报文返回 202，按 `shop_event` 前缀写标准输出。Linux 可用 `journalctl -u boutique --since today -o cat | grep '^shop_event '` 查看。Nginx 的 `/var/log/nginx/boutique.log` 仅记录时间、固定路径、状态和耗时。另行审查系统及代理错误日志的访问权和保留期。
- [ ] 部署后由监控每分钟运行 `python deploy/check_ops.py`，检查健康端点和近五分钟日志尾部最多 8 MiB。出现 5xx、耗时 ≥1 秒或健康失败返回 1，探测失败返回 2。需接收告警的实际负责人、日志轮转及生产试报尚未设置。关闭诊断后重启即可停收，代码回滚参考 `git revert 4501bef`。

| 日期/版本 | 宿主 | 启动次数 | 登录成功 | 游客开店 | 首单数/秒数中位 | 日结 | 动作 | 视频请求/完成/拒绝/发奖 | FPS 样本 | 异常类别/次数 | 慢请求/5xx |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 待采集 | | | | | | | | | | | |

仅计事件次数，不做跨日用户跟踪。留存、收入和 eCPM 需另行授权的数据源。

### 本机复验

- `python -X utf8 verify_ops.py` 输出 5 tests OK。覆盖默认停收、13 个广告事件动作、拒绝额外字段、模拟突发 429、来源校验、认证幂等、四路竞争、备份、健康 200/503 和模拟日志告警。
- `python -X utf8 verify_ops_browser.py` 输出 PASS 1280 与 PASS 390。Edge Playwright 模拟两个视口，启动、游客开店、主动注入测试异常三类报文实收 202。未连接真实 TapTap。

## Phase D 补充

[测试入口、复现方法与诊断口径](PHASE_D.md)。原 fps_sample 为短时 RAF 频率，新增 store_fps_60s 统计连续卖场渲染。
