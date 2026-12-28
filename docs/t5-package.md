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
- [x] 1F 入口（常规 252 次、无扩展 437 次）及 2F/3F/4F/B1 切层主视口 draw calls 在 Edge 触控模拟下均已低于 500，低配普通织纹已接入 BC1 压缩与骨骼去重。
- [ ] GLB 网格的 KTX2 / Meshopt / Draco 全量切换需配套解码器并核验贴图、骨骼与遮挡后才可采用；未上线 CDN 或启用平台广告。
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

## T5 人物远景 · 基线 ec2937b

卖场原有 11 个 LOD1 和图鉴原件均保留。与另发整套骨骼角色相比，本次只增加一份 617250 字节的索引，复用现有顶点、纹理、骨骼及其权重。完整 ZIP 从 49836247 增至 50283250 字节，142 文件。索引在角色队列结束后低优先级请求，无法减少首次 LOD1 下载。资源失败时保持原几何。

- 在项目根目录使用 Node 和构建依赖 meshoptimizer@0.24.0 执行 node online/build_cast_lod.cjs，也可将已解包的 meshopt_simplifier.js 路径作为首个参数。本次用 Node 26.15.1，重建二进制哈希一致。生成器针对当前 GLB 的紧密排列、索引三角面和浮点 UV，保留开边界，跳过小部件和变形目标。换模时重建并复核接缝、极端姿态及匹配数量，同时更新资源查询版本。
- 主镜头距角色中心超过 7.5 米切远景，回到 6.5 米以内恢复。只在非阴影刷新帧剔除视锥外的完整骨骼组，使用半径 1.85 米的保守球，超大动作需复核。拍摄工位、手持、编辑和跟随视角走原有路径。finally 恢复原几何和可见性。镜面单独渲染。floor3d.perf().castLod 显示可用子网格数、本帧简化数和剔除数。
- 修复远景人群动画累积后再截断而损失时间的问题。用世界坐标计算距离。合成 60 次 1/60 秒输入，远景混合器更新 15 次并累计 1 秒，返回近景补齐余量。

Windows Edge 844×390 横屏模拟，旗舰店 27 件道具加载后，同一 JS 回合保持原货架合批与相机不变，切换人物优化。采样时关闭阴影刷新。动态分辨率下每帧 231516 像素。街景为街道外侧测试机位，初次被门遮挡的机位弃用。每处各一次样本。

| 场景 | 绘制调用 前 → 后 | 三角形 前 → 后 | RGB 任一通道差值超过 8 的像素 |
|---|---:|---:|---:|
| 入口 | 983 → 974 | 917157 → 724019 | 324 |
| 街道 | 629 → 501 | 975169 → 414222 | 329 |

复验用 python qa_cast_lod.py、python qa_cast_lod.py --fallback、python qa_rail_batch.py。距离序列 8、7、6、7、8 米得到远、远、近、近、远。模拟索引 HTTP 503 后原精度渲染通过。货架另测近景与隐藏单件通过。用 python online/package_taptap.py 构建，再用 python qa_taptap_package.py 从 ZIP 启动，识别 31 个远景子网格。未达到入口低于 500 次目标，未测真机帧率、显存和温升。回滚需同时回退对应提交并重新打包。

## T5 店内绘制调用 · 基线 772a8f7

旗舰店入口目标为主视口绘制调用低于 500。旧路径仅跨货架合并同几何实例。新路径在 public/store-batches.js 按材质和阴影属性收集可见对象，保留原世界变换和实例颜色。支持 WEBGL_multi_draw 时使用 BatchedMesh 合并不同几何，其余用 InstancedMesh。无扩展时对连续帧位置不变、同材质且未实例化的小件合并静态顶点，变动时先恢复原件。仅地面阴影等指定透明材质参加合批。骨骼、变形、玻璃和拾取节点保留，手持、编辑、工位与跟随视角沿原路径。退出主绘制后恢复图层。代价包括逐帧遍历、矩阵上传和额外缓存，离开视野的批次定期回收。频繁换景或新增动态顶点需要复验。

在 Windows Edge 844×390 触屏模拟加载 27 件道具和 31 个角色远景子网格后，分别运行 python qa_interior.py 和 python qa_interior.py --no-multi。后者在浏览器模拟扩展不可用。每格为同一 JS 回合、相同人物与相机、保留原 LOD 和货架基线的优化前 → 后。每种情况单次采样，组间顾客位置、动态分辨率可能不同。

| 路径 | 入口 | 刷新阴影时的主视口 | 货架近景 | 隐藏单件 | 入口横移五点 |
|---|---:|---:|---:|---:|---|
| 多重绘制 | 975 → 319 | 984 → 328 | 317 → 150 | 314 → 149 | 318、319、319、322、320 |
| 无扩展 | 971 → 437 | 971 → 437 | 295 → 185 | 292 → 169 | 454、454、450、441、439 |

入口 RGB 任一通道差值超过 8 的像素分别为 12 / 329160 和 3 / 189736。货架射线命中相同，隐藏单件改变画面。图片在 .local/t5/interior-* 和 .local/t5/single/。最初无扩展路径仍有 518 次，加入静态合并后复测达标。多重绘制按 Three.js renderer.info.render.calls 的提交次数统计，不含独立阴影和反射的总成本。未证明全楼层、切换瞬间或真机持续达标，未测真机帧率和峰值内存。

python verify_touch.py 844x390 完成首单、补架、日结、招聘和扩建。python -m unittest test_game test_offer 共 50 项通过。python online/package_taptap.py 生成 143 文件、50285836 字节，python qa_taptap_package.py 独立启动通过。历史构建脚本补齐新增静态依赖，仅做语法检查。回退请一并回退该提交和重建包。

## T5 显存、BC1 压缩、低配稳定性与多楼层切层 · 基线 c5bde6e

- **显存与贴图压缩（`7247bf9`）**：重复织纹改为小尺寸平铺（常规 192px、低配 128px），低配支持 `WEBGL_compressed_texture_s3tc` + `s3tc_srgb` 时经 `public/cloth-bc1.js` 编码为 BC1，无扩展回退未压缩小图，原创印花保留完整布局；标牌按世界宽度分层分配分辨率；移除未使用 1024px `tiles` 及重复 `marbleTileAlbedo/Norm`，低配下程序 PBR 地板与木纹降半分辨率；`SkeletonUtils.js` 按源 `Skeleton` 去重并在清场与换模时统一释放骨骼贴图与每实例克隆材质；主渲染器、预览弹窗、人物图鉴、商品检视台均接入低配降档、独立上下文 PMREM、`webglcontextlost/restored` 恢复与关闭缩容（`1×1`）。
- **1F 入口同条件对照（`python qa_texture_budget.py`，Edge 844×390 DPR 2，全员 31 名角色升级完成）**：

| 档位 | 标牌 + 布料常驻 | 全场景贴图常驻 | 骨骼实例 | GPU 活跃贴图 | 阴影尺寸 | 备注 |
|---|---:|---:|---:|---:|---:|---|
| 基线 (`c5bde6e`) | 90.3 MiB | 166.3 MiB | 183 | 676 | 1024 | 未压缩 |
| 常规 (`normal`) | 22.8 MiB (-74.8%) | 101.3 MiB (-39.1%) | 31 | 491 | 1024 | 零误差 |
| 低配 (`low` + BC1) | 5.6 MiB (-93.7%) | 66.2 MiB (-60.2%) | 31 | 491（恢复后 461） | 512 | 34 张 BC1，`RESTORE` 通过，两套副渲染器关闭缩至 `1×1` |
| 无 S3TC 回退 (`fallback`) | 7.8 MiB (-91.3%) | 68.4 MiB (-58.9%) | 31 | 491 | 512 | 自动回退 128px 织纹 |

- **多楼层连续切层复验（`python qa_multifloor.py`，`1F→2F→3F→4F→B1→1F→4F→1F`）**：修复 `rebuild` 前未释放 `sampleModel` 贴图/材质回调的问题后，各层主视口调用均 `< 350`（常规：1F 339→返 1F 198、2F 108、3F 121、4F 104、B1 83；低配：1F 339→返 1F 212、2F 123、3F 121、4F 104、B1 98），低配二次返 1F 较首次返 1F 贴图常驻 `72.44 → 72.44 MB`、GPU 贴图 `412 → 412`、骨骼 `36 → 36`（往返零增长，`glError=0`）。
- **验证边界**：以上均为 Windows Edge 软件渲染与模拟 `deviceMemory=2/8` 样本，未替代 Android / iOS 真机 GPU（ETC2 / ASTC）、真机持续帧率与 15 分钟温升测试。最新 H5 打包产物 `complete.zip` 共 144 文件、50,289,676 字节，`qa_taptap_package.py` 通过（`H5_ARCHIVE_SMOKE_OK`）。
