# 春日街 · 第四批实拍

[第一人称首单录屏](first-sale.mp4) 约 33 秒，960×540，无声。使用本机 Edge 无头软件渲染与独立游客存档录制，剪掉启动等待。使用游戏内瞬切和辅助操作，打开收银工位、日报与手账时调用游戏界面方法，结算走本地服务端。

[接店前夜](01-front.png) · [首单](03-register.png) · [人物图鉴](08-cast.png) · [日报与备货](09-report.png) · [限时单](10-rush.png) · [广告标识](11-ads.png) · [体验倒计时](12-trial.png)

## 复测

- `python -m unittest test_game test_offer test_batch4` 检查到时、旧存档、手动打烊、离线、重复点击和经营规则。
- `python verify_ad_forgery.py` 检查签名激励和分店恢复。
- `python verify_batch1_taptap_trial.py` 使用隔离测试库验证手动退出和装修时到期。脚本只修改自身临时库中的截止时间。
- `python verify_batch4_ui.py` 从游客开店跑到次日订单，原始录屏和截图写入本地 .local/batch4。
- `python online/package_taptap.py` 和 `python qa_taptap_package.py` 验证 H5 静态制品。联机玩法依赖配套 Python 服务端。

实际七日留存、广告转化和真机操作表现需要独立测量。本批未提交应用商店。
