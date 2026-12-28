# T0 / T5 · H5 交付包与渲染验证

## 打包边界

本轮按自有 HTTPS 同源站点设计，API 与静态文件同源，唯一结算服务为 Python。构建命令为 `python online/package_taptap.py`，验证用 `python qa_taptap_package.py`。文件写入 `.local/taptap/`，不会上传。完整前端用 `complete.zip`，包含根目录 index.html。资源分卷供同源静态服务或其后方 CDN 按原目录解压分发，需全部合并到同一个静态根，不能只上线 core.zip。分卷与整包二选一。浏览器按原有延迟导入、首层优先、角色队列、品类和图鉴按需请求单文件，运行时不用下载整份 ZIP。此构建不提供脱机模拟存档。未确定宿主登录态与请求路由前，不把此包直接提交平台。

- [TapTap H5 引擎适配](https://developer.taptap.cn/minigameapidoc/dev/engine/h5-adaptation/) 指明根目录入口及相对资源路径。打包时已调整图解、立绘与协议静态路径。业务请求仍依赖站点根目录的 /api 与 /auth。
- [包体上传说明](https://developer.taptap.cn/minigameapidoc/dev/engine/cli-guide/package-upload/) 区分 H5 与 JS 引擎通道。[启动速度指南](https://developer.taptap.cn/minigameapidoc/dev/tutorial/performance/launch/launch-speed/) 的 4 MB 和 60 MB 针对 Cocos / Laya / Egret。未查到 H5 通道单独硬上限，须以当前开发者后台及实际解析为准。

旧基线 1ad1b29 的 online/package_taptap.py:4–15 依赖 online/build-preview.mjs 静态清单，首次直接运行因缺 dist/index.html 失败。先执行 node online/build-preview.mjs 再执行 python online/package_taptap.py 得到 3,172,871 字节，但入口在子目录，缺 vendor/first-floor.js、GLTFLoader、现代角色管线、立绘等，旧入口替换也未匹配版本查询参数。此包不能视作可用基线。新脚本 make_groups / build 直接从 public 白名单构建，具体每次构建的包含、排除与字节数见同目录 manifest.json。排除提案图、源模型、未使用旧角色、测试页面、所有后端代码、数据库与广告密钥。六款基础服装走 scene.js 的 garment 程序建模。

| 本轮构建 | 文件数 | ZIP 字节 |
|---|---:|---:|
| core 入口及首屏 | 17 | 405410 |
| floor 高清代码和核心道具 | 27 | 948683 |
| fixtures 其他设施 | 18 | 895180 |
| catalog 品类 | 10 | 12293023 |
| cast 卖场角色与动作 | 16 | 12441205 |
| gallery 图鉴角色 | 11 | 21452748 |
| manual 图解 | 42 | 1397992 |
| complete 全部前端 | 141 | 49834109 |

## 实测与未达标项

- [x] `python qa_rail_batch.py` 在 Edge 844×390 触控模拟、旗舰店、至少 8 个道具已加载时，用同一 JS 回合原绘制与合批绘制比较。改前 public/scene.js:394 batch 只处理单个节点内实例，:3319 rebuild 和 :6519 render 现调用 prepareRailInstances 与 renderStore，按材质和几何复用。仅主视口渲染期间代理绘制，finally 恢复拾取层；编辑与手持时回退。该次采样入口 1509 到 1317 次绘制，329160 像素中 2 个像素有颜色通道差值超过 8。货架近景 391 到 385，隐藏第一件 382 到 379，两者均无超差。截图在 `.local/t5/{entrance,visible,hidden}-{before,after}.png`。顾客位置和下载时间随运行变化。此处只计主视口，不据此推断真机帧率。
- [x] `python qa_taptap_package.py` 核对每个分卷和整包逐文件一致，Edge 触控模拟仅从 ZIP 读取静态文件，临时数据库同源 API，验证旗舰店高清接续及 27 件道具加载，本次输出 [443.2, 27]（store-interactive 毫秒与已载道具数，单次本机样本）。成功标志 H5_ARCHIVE_SMOKE_OK。未覆盖全楼层和全部图鉴。
- [ ] 全场 draw calls <500 尚未达到。未切换 KTX2 / Meshopt / Draco，需配套解码器并检查贴图、骨骼与遮挡后才可采用。未上线 CDN 或启用平台广告。
- [ ] Android 低中高档及 iOS、PC 各做宿主冷启动和热启动，记录机型、系统与宿主版本、网络、首屏、高清接续、断网轻场景操作、每层入口及客流高峰 60 秒 FPS 和 draw calls、峰值内存、持续运行 15 分钟温升、后台恢复与登录态。低端 30FPS 为待验目标。
- [ ] 验收前核查 ZIP 解析结果、域名及同源代理、Cookie、真实广告、隐私、用户盲测。没有外部发布或真机证据。

## 回滚

通过 git show d628a1c 查看渲染 diff，回滚用 git revert d628a1c。打包改动独立提交，通过 git log -1 -- online/package_taptap.py 查询，再 git show 或 git revert 对应提交。废弃旧 ZIP，避免误上传旧入口。

## T5 续做 · 嵌套实例合批

基线 98947d9。只在卖场主绘制期间，把陈列品内部已有的实例矩阵转换到装饰组坐标，逐实例保留颜色，按几何、材质、阴影和颜色属性分组。保留原节点供拾取和编辑。没有改 GLB。角色目录没有现成 LOD2。

python qa_rail_batch.py 在 Edge 844×390 触控模拟单次运行，旧逻辑由同帧排除已有实例并过滤不足三件的组来复现。每个视角 329160 像素，超差指任一 RGB 通道与未合批图相差超过 8。

| 视角 | 未做跨陈列合批 | 旧逻辑 | 新逻辑 | 超差像素 |
|---|---:|---:|---:|---:|
| 入口 | 1507 | 1315 | 1238 | 2 |
| 货架近景 | 391 | 385 | 379 | 1 |
| 隐藏单件 | 382 | 379 | 376 | 1 |

未达 500 次目标。未测矩阵搬运的 CPU 成本、真机帧率或全楼层表现。
