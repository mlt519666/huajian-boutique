# 在架陈列、实操引导和上线核验

项目基线为 1ad1b29，分支 feat/realistic-3d-m43。以下均为 Windows 本机 Edge 与临时 SQLite，截图及录屏在本机 .local 下。未发布业务项目。见[设计约定](../.interface-design/system.md)。

## 现象与变更

- [x] 旧 public/scene.js:3779,3985,6514 的购物篮复原会隐藏已拿取的服装，渲染末尾只补回一件。e9ffd68 调整 shopWithBasket 与 animatePeople，动作结束显示陈列，claim 仍限制重复拿取，结账后 rebuild 继续按 ShopDisplay.allocation 分配。玩家手持、拿取瞬间与员工补货动画允许短时差异。没有修改货品数量或原模型。
- [x] 旧 public/app.js:1350 的地图焦点依赖 .round，H1 已改为 .h1Btn。旧第十步提示顶部经营，实际入口是余额。615d1de、3335311、6281821、05547eb、fb2a662 更新 markLessonTarget、updateLesson、scene.lessonPoint、index.html 和 style.css。点击收银台、电脑、收货点及指定货架上的引导标记会触发原有导航或操作。屏外给方向，到达后突出操作键。补货后突出余额并暂时收起其他工位提示。中途修正了编码损坏、重复动作选择器和横屏箭头压标题。
- [x] T3 原 public/app.js:1488 opening 已有两步和输入法保护，96ad695、4b937f0 增加桌面游客直玩和开业推荐摘要，可展开选择四组初始参数。desktop-entry.jpg、desktop-options.jpg、entry-390.png。对照旧 new_login_1280.jpg 与 new_login_step2_fixed.jpg。未接 TapTap 一键授权，未测真人登录用时。
- [x] T4 原 style.css:1796 触屏按钮高 34px。6b3a081、bb296d2、31199a8 调整 HUD 触控区至至少 44px，修复 applyControls 把默认地图推离视口，窄屏说明移入店务。保留选定的 H1，没有换为五个常驻底部标签。未逐项验证两次点击覆盖率。
- [x] T7 原 app.js:183 staffPortrait 的 SVG 改用现有两张员工立绘，按场景所用岗位及姓名规则匹配。c445bcf、692ad41。没有为每个员工单独制作肖像。
- [x] T7 后场收货与家具倒角已完成（见下文 T7 记录）。保留 S1，按优先级暂缓新增活动；T8 全部经营模块与 T9 敏感性分析均已完成，没有更改品牌等级和添加付费功能。

## 复验与证据

| 命令 | 结果 |
| --- | --- |
| python verify_stock_scene.py --baseline 与 python verify_stock_scene.py | 固定镜头、六位模拟排队顾客和半裙，在架 6、5、0 件。基线分别可见 1、1、0 件，修复后可见 6、5、0 件且被占用 6、5、0 件。skirt-before-6.png、skirt-after-6.png、skirt-after-5.png、skirt-after-0.png。仅替换基线场景模块。 |
| python verify_touch.py 844x390 --record 与 python verify_touch.py 390x844 | 两次均 Guided first order OK，点击场景标记走到柜台，完成扫码、装袋、补架、日结、招聘、扩建。补货后均在架 4、可见 4。导航开始至游客开店首步检查分别 19.50 秒和 19.28 秒，脚本等待高清和主动截屏，非加载指标。checkout-390.png、next-390.png、touch844-9.png。first-day.mp4 为横屏 Playwright 输出转码，52.48 秒，无声音。 |
| python qa_first_play.py | 本机单次首帧约 0.88 秒，移动和库存约 1.20 秒，高清接续保留位姿。着色器输出浮点精度警告。 |
| python verify_auth_guide.py 与 python verify_panels.py | SQLite AUTH & GUIDE SUITE PASSED OK，360、844、1280 三种宽度溢出清单为空。 |
| python -m unittest -q test_game test_offer 与 python verify_ad_forgery.py | 44 tests OK，13 个位置测试签发、验签、重放、限次与现金上限通过。 |

T0/T6/T10 见[部署和诊断](TAPTAP-ops.md)，T1/T2/T9 见[验票和模拟](ad-validation.md)，T5 见[分卷、渲染及未达项目](t5-package.md)。各自文档列出验收范围、命令及待实机项。真实广告、外部盲测、低端机、跨站登录、应用后台校验、线上监控均无上线结论。

## 差异与回滚

逐项用 git show 加上文短提交号查看源码差异。测试提交 e59f9ec。按依赖逆序在独立分支 git revert 对应提交，先回退最晚的样式和行为修正，再回退主改动。仅回退货架可单独 revert e9ffd68 后复测。需要对照整个旧版本可在独立工作树检出 1ad1b29，使用全新临时数据库。不得将旧的未验签接口直接恢复上线。

## 本地续做 · 基线 cf1a4a0

- T8 从第二天起按晴热、小雨转凉、暖春循环。按主选款季节给预算加 ¥4，不直接发钱。经营页显示天气，队首到达后显示复购提示。仅经营规则，未加场景特效。
- 每店记录当天首笔符合条件的新客在架销售，次日首客沿用客群、尺码并优先复购。缺货回落到现有选款，送客、纯预留单和回头客本人不产生下一次预约。人工、员工、自助结账共用规则。未绑定人物模型。
- 36 项 test_game.py 通过。新增用例经临时 SQLite 验证人工收银、次日开店、缺货回落、送客及不连续预约。员工、自助的跨日复购没有独立端到端测试。
- T1/T2 统一角标为“广告”。verify_ad_forgery.py 通过 13 个激励位契约。verify_ad_browser.py 在 Edge 1280×800 和 844×390 模拟验证广告角标、模拟签发和撤回授权，并用合成顾客检查经营页文案。
- T5 本地重新构建 141 文件、49,835,215 字节。qa_taptap_package.py 使用临时端口，从 ZIP 加载 27 件道具通过。首层交互单次 506.3 ms。没有更新原模型、外部发布或真机结论。

## T8 续做 · 基线 98947d9

七章均保留原来的里程碑奖励。剧情页可预选和重温，达成本章后由店主另行确认一次。旧本地选择只预填，不自动消耗机会。A 路线给店铺 25 VIP 积分，B 路线给一卷面料。已确认的选择按店随存档保留。额外奖励属于本次试用参数，未纳入此前的广告现金试算。离线单页预览不提供服务端领取。

第三天起，在有基础款陈列的店里，每天开门时服务端随机挑选一个陈列款和一项街区事件。街拍、穿搭专栏、邻里询价分别让主选该款的顾客预算增加 6、4、3 元，与天气叠加。经营页显示当日款式与预算提示。只影响购买意愿，不直接调价或送钱。刷新不重抽。

Windows 临时 SQLite 下 python test_game.py 的 37 项通过，含未达成、非法路线、重复确认、两类入账、跨日保留、事件刷新与预算。python verify_story_choice.py 在 Edge 1280×800、844×390 模拟点击首章 B 路线并检查确认后锁定。未覆盖七章逐一真人体验，未测留存。

## 每日订单与店铺成就 · 基线 56d8707

按游戏营业日计，每家店次日开门时收到一单。第二天售出任意一件基础或原创款即可完成。从第三天起优先选有货的在架基础款，跟随街区热款，缺少陈列基础款则回退到任选。旧档从下一次开门开始。营业日未完成不扣分。

经营总览可查目标，打烊日报显示是否完成。顾客付款自动加 10 VIP 积分，满 100 依原规则转为会员。未增加现金或广告。剧情页展开“店铺成就”查看首单、连续三天和累计七天三个纪念称号。称号不重复发奖。积分值与门槛为试用参数，未验证留存。

人工、员工、自助和推荐的基础款共用 record_paid_item。清仓只变更库存销售台账，纯配饰、送客和未支付的自助预留不计入。按当日完成标志限制重复发奖，各店独立保存累计天数和最佳连续天数。

复验命令为 python -m unittest test_game test_offer、python verify_story_choice.py、python verify_ad_forgery.py。Windows 临时 SQLite 和 Edge 横屏模拟覆盖经营、剧情、日报与订单状态。python online/package_taptap.py 后执行 python qa_taptap_package.py，141 文件、49,836,247 字节，27 件道具加载通过。前端包需配同版本 Python 服务，未做生产部署。

## T7 后场收货与家具倒角 · 基线 7247bf9

- **后场收货区迁移（`public/scene.js` / `public/tasks.js` / `public/app.js` / `atelier.py` / `floor.py` / `online/game.mjs`）**：将 3 组收货纸箱与招牌由正门入口前景（`-1.07, 3.56+depth`）移至左后场服务区（`-4.85, -2.52`，站立位 `-3.95, -2.42`），加装倒角胡桃木黄铜托盘，并在 `B1` 自动隐藏。同步更新碰撞（`free`）、射线点选、自动朝向、缓冲减速区、楼层小地图锚点、新手第 6/7 步引导、理货员搬箱动线以及服务端 `atelier.point/near`、`floor.validate` 与 `online/game.mjs` 同源坐标校验；就近工位判定改为按最近距离排序，避免紧邻左后改衣台时误触发。
- **家具共享倒角（`public/scene.js`）**：新增共享索引化单位倒角几何 `bevelCube`（仅保留 `position`/`normal`/`uv` 三属性，兼容 `WEBGL_multi_draw` 合批，零额外绘制调用），用于后场托盘、收货纸箱、2F/3F 分区木质底座与货架、高货柜、长凳、包装台、清仓箱、玻璃展柜基座、屏风与橱窗台座；中岛与清仓叠装同步复用圆角 `foldedSlabGeo`。
- **切层资源回收（`public/scene.js`）**：记录 `fixtureModel` / `displayApparel` 中 `sampleModel` 返回的释放回调，每次 `rebuild` 清场前统一释放，消除 `4F` 切层贴图与材质残留。
- **复验与边界**：Windows Edge 触控模拟下，`python qa_multifloor.py normal` 与 `low` 覆盖 `1F→2F→3F→4F→B1→1F→4F→1F`（低配二次返 1F 为 `72.44 MB` / `412` GPU 贴图，往返零增长，各层调用均 `< 350`）；`python qa_interior.py` 入口 252 次；`python verify_touch.py 844x390` 完成 15 步新手开店（含后场收货、扛箱、补架、日结、招聘、扩建）；`python -m unittest test_game test_offer` 50 项通过；`python online/package_taptap.py` + `qa_taptap_package.py` 通过（144 文件、50,289,676 字节）。本机未装 Node，未直接执行 `online/verify-game.mjs`；外部平台审核、真机性能与真人盲测仍见 [T0 核验表](TAPTAP-ops.md)。
