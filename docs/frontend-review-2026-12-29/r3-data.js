window.R3_DATA = {
  keepItems: [
    { title: '3D 场景与角色模型', note: '已拍板的实景店铺、建筑比例与角色造型不动' },
    { title: '服装与设施 PBR 资产', note: '继续沿用暖金、原木、亚麻材质方向' },
    { title: '收银基础交互规则', note: '扫码 → 收款 → 装袋 → 递客流程不变' },
    { title: '商品、定价与库存数值', note: '桃花短衫 ¥68 / 进价 ¥34 等规则不变' },
    { title: '剧情文案与触发判定', note: '保留现有角色名，不新增未拍板角色' },
    { title: '广告门控与回调结算', note: '未确认回调前不得提示奖励到账' },
    { title: '本地与云端存档协议', note: '旧存档兼容迁移与失败回退机制保留' },
    { title: '珍宝 360° 鉴赏材质', note: '光泽表现保留，仅做信息层可读性兼容' },
    { title: '竖屏方向引导', note: '竖屏只保留明确横屏提示，不扩完整竖屏' }
  ],
  modules: [
    /* ================= REDESIGN G1-G8 ================= */
    {
      id: 'G1',
      kind: 'redesign',
      type: 'welcome',
      title: '开场、开店准备与首单教学',
      desc: '把“品牌叙事、账号登录、开店准备、首单目标”从拥挤长页拆开，保留登录优先、已有存档保护与首单固定商品（桃花短衫 ¥68）。',
      oldImg: 'screens/welcome.jpg',
      oldLabel: '当前游戏 · 开场入口',
      propImg: 'proposals/welcome.jpg',
      propLabel: 'R1 旧提案 · 单版参考',
      keepNote: '登录优先入口、游客不覆盖账号存档、首单固定商品。',
      accept: ['从登录进入准备阶段不丢存档', '首单明确标注桃花短衫 ¥68 / 进价 ¥34', '取消、返回与网络异常有独立状态'],
      rec: 'B',
      options: {
        A: { name: '单页纵向步进', desc: '一页内用四段步骤条往下推进', pros: '开发最快、返回路径最短', cons: '手机横屏仍需滚动' },
        B: { name: '双栏阶段轨道', desc: '左品牌氛围 + 右四步清单卡', pros: '账号与准备互不遮挡', cons: '需拆解原有跳转状态' },
        C: { name: '实景对白开场', desc: '店门实景 + 苏掌柜开场对白', pros: '沉浸感与记忆点最强', cons: '账号和存档入口更深' },
        D: { name: '快速启动掌柜版', desc: '存档直连大按钮 + 折叠教程', pros: '老玩家回流 1 次点击进店', cons: '新玩家首眼故事感较弱' }
      }
    },
    {
      id: 'G2',
      kind: 'redesign',
      type: 'hud',
      title: '卖场 HUD、地图与工位切换',
      desc: '把遮挡视线的底部堆叠提示整理成清晰层级，让 3D 卖场保持绝对主视觉，同时保证横屏触控、键鼠快捷与保存状态一眼可见。',
      oldImg: 'screens/hud.jpg',
      oldLabel: '当前游戏 · 卖场 HUD',
      propImg: 'proposals/hud.jpg',
      propLabel: 'R1 旧提案 · 边缘提示参考',
      keepNote: '3D 场景直操作、现有工位瞬切与小地图数据。',
      accept: ['点击目标直达对应工位并预选目标项', '保存中 / 已保存 / 结果未知状态可区分', '矮屏横屏不遮挡货架与收银台'],
      rec: 'B',
      options: {
        A: { name: '底部固定操作条', desc: '顶栏数据 + 底部单行任务与按钮', pros: '迁移成本低、操作集中', cons: '底部占用 3D 视野约 16%' },
        B: { name: '边缘目标卡 + 底栏', desc: '左上任务卡 / 右上快捷 / 底部轻条', pros: '视野均衡、下一步永远清晰', cons: '需逐工位微调安全区' },
        C: { name: '场景内浮动标记', desc: '仅在 3D 物体上挂轻标，菜单收起', pros: '画面最干净、最像精品单机', cons: '复杂任务需多点一次菜单' },
        D: { name: '紧凑雷达 + 快捷轮盘', desc: '左上小地图雷达 + 右下掌柜轮盘', pros: '高频跳工位效率极高', cons: '首次上手需识别图标' }
      }
    },
    {
      id: 'G3',
      kind: 'redesign',
      type: 'workbench',
      title: '收银样板、改衣、原创与装修摆放',
      desc: '收银规则保留并作 P2 样板；改衣、原创与装修统一工作台骨架。点右上场景按钮可在收银 / 改衣 / 原创 / 装修间切换预览。',
      oldImg: 'screens/cashier.jpg',
      oldLabel: '当前游戏 · 收银与工位',
      propImg: 'proposals/alter.jpg',
      propLabel: 'R1 旧提案 · 改衣工位参考',
      subContexts: [
        { id: 'cashier', label: '收银样板' },
        { id: 'alter', label: '改衣工位' },
        { id: 'design', label: '原创设计' },
        { id: 'layout', label: '装修摆放' }
      ],
      keepNote: '收银 4 步规则不变、改衣与设计数值判定不变。',
      accept: ['扫码 → 收款 → 装袋 → 递客顺序清晰', '失败不扣款、可安全退出连续收银', '改衣/设计/装修不挡住模型关键部位'],
      rec: 'B',
      options: {
        A: { name: '单侧抽屉重排', desc: '保留右侧旧面板，重排步骤与主按钮', pros: '改动最小、老手无学习成本', cons: '步骤与预览仍挤在同一侧' },
        B: { name: '三栏标准工作台', desc: '左步骤轨 / 中 3D 实景 / 右属性确认', pros: '四工位可共用同一套交互', cons: '极窄横屏需折叠左步骤' },
        C: { name: '沉浸主屏 + 边角键', desc: '3D 占满屏幕，底部或侧边轻键控制', pros: '操作手感与演出感最强', cons: '异常回执与撤销不易集中' },
        D: { name: '底部工具坞模式', desc: '类似专业编辑器，顶部状态 + 底部工具栏', pros: '适合拖放、旋转、批量操作', cons: '文字说明空间相对紧凑' }
      }
    },
    {
      id: 'G4',
      kind: 'redesign',
      type: 'catalog',
      title: '采购、库存、经营总览与日报',
      desc: '解决商品卡片过密、低现金缺货不明确、日报流水混杂问题。选中态、筛选条件与下一步补货动作必须同屏闭环。',
      oldImg: 'screens/pc-catalog.jpg',
      oldLabel: '当前游戏 · 商品密集卡片',
      propImg: 'proposals/pc-catalog.jpg',
      propLabel: 'R1 旧提案 · 目录参考',
      keepNote: '全部 200 款商品数值、进价毛利与库存结算逻辑。',
      accept: ['切换筛选条件不丢失当前选中项', '低现金直接显示缺口金额与建议动作', '日报与库存共用一致等宽数字格式'],
      rec: 'B',
      options: {
        A: { name: '清爽卡片网格', desc: '减少每卡常驻按钮，点卡弹窗订货', pros: '视觉直观、保留原逛货感', cons: '跨商品比价与补货较慢' },
        B: { name: '三栏清单加详情', desc: '左分类筛选 / 中商品列表 / 右订货详情', pros: '决策闭环最短、最防误点', cons: '小屏需合并详情为抽屉' },
        C: { name: '经营仪表盘入口', desc: '首屏放大现金与缺货 KPI，明细进抽屉', pros: '老板视角一眼看清风险', cons: '直接下单需多点一次' },
        D: { name: '账本表格快采', desc: '等宽数据表格 + 行内 ± 批量加购', pros: '大宗补货速度最快', cons: '视觉偏工具化，图片较小' }
      }
    },
    {
      id: 'G5',
      kind: 'redesign',
      type: 'floor',
      title: '楼层、分店、装潢与扩建预览',
      desc: '扩建与开分店需要同时看清“空间关系、解锁条件、费用差额”。保留现有 3D 透视预览，杜绝只看文字盲买。',
      oldImg: 'screens/floors.jpg',
      oldLabel: '当前游戏 · 楼层扩建',
      propImg: 'proposals/floors.jpg',
      propLabel: 'R1 旧提案 · 楼层参考',
      keepNote: '楼层面积、扶梯解锁条件、分店托管与调货规则。',
      accept: ['扩建必带 3D 建筑透视预览', '等级/现金/工期条件同屏核对', '施工确认后有独立结果卡与下一步'],
      rec: 'B',
      options: {
        A: { name: '清单 + 右侧静态图', desc: '左条件与费用清单，右施工预览图', pros: '排版直接、字大易读', cons: '跨楼层空间关系较弱' },
        B: { name: '楼层树 + 3D + 费用', desc: '左楼层分店树 / 中 3D / 右施工单', pros: '扩建与分店可共用母版', cons: '中屏需要压缩两侧宽度' },
        C: { name: '全屏空间标注', desc: '旋转 3D 为主，关键热点与费用浮层', pros: '展示效果震撼、空间感强', cons: '多楼层横向对比偏慢' },
        D: { name: '分店对比蓝图卡', desc: '建筑剖面卡横向并列比较收益与成本', pros: '适合多店规划与优先级排序', cons: '单楼层沉浸预览较小' }
      }
    },
    {
      id: 'G6',
      kind: 'redesign',
      type: 'story',
      title: '剧情、VIP 委托、手账与奖励回执',
      desc: '把“章节目录、对白演出、完成条件、奖励到账回执”彻底分层，防止阅读故事和核对经营目标混在一张大卡里。',
      oldImg: 'screens/story.jpg',
      oldLabel: '当前游戏 · 剧情章节卡',
      propImg: 'proposals/story.jpg',
      propLabel: 'R1 旧提案 · 剧情参考',
      keepNote: '现有章节文案、人物设定、VIP 与首章履约判定。',
      accept: ['已完成条件与奖励到账分开标示', '重复回看绝不误示重复发奖', '结果未知时不显示“已领取”'],
      rec: 'B',
      options: {
        A: { name: '章节卡片折叠', desc: '原章节卡内折叠对白、条件与奖励区', pros: '兼容旧结构、改动可控', cons: '翻找待办仍需逐卡展开' },
        B: { name: '目录 / 对白 / 回执三栏', desc: '左章节目录 / 中演出 / 右条件回执', pros: '叙事与经营目标互不打架', cons: '返回层级需明确面包屑' },
        C: { name: '剧场演出优先', desc: '大图背景 + 底部对白条，条件折到角标', pros: '情感代入和立绘表现最佳', cons: '核对任务条件多一步' },
        D: { name: '手账索引时间轴', desc: '按时间线串起主线、VIP 与签到事件', pros: '适合追进度与收集癖玩家', cons: '单章对白阅读区偏窄' }
      }
    },
    {
      id: 'G7',
      kind: 'redesign',
      type: 'growth',
      title: '福利站、旗舰体验、协作与营销海报',
      desc: '当前离线收益、广告视频、旗舰店回店补贴、海报主打款与协作入口过于分散。本组独立于 G8，专门解决增长与收益反馈一致性。',
      oldImg: 'screens/ads.jpg',
      oldLabel: '当前游戏 · 福利站入口',
      propImg: 'proposals/ads.jpg',
      propLabel: 'R1 旧提案 · 福利站参考',
      keepNote: '广告门控与回调判定、离线收益与现金帽规则。',
      accept: ['广告未回调绝不显示奖励已到账', '离线收益、旗舰补贴、现金帽分开展示', '海报主打款与邀请协作可追踪结果'],
      rec: 'B',
      options: {
        A: { name: '独立卡片补状态', desc: '保留原有各入口卡，统一状态徽标与文案', pros: '风险最低、改动范围小', cons: '跨模块入口依然分散' },
        B: { name: '三分类任务中心', desc: '按“收益 / 邀请 / 推广”列清待办与状态', pros: '状态透明、最易排查回调', cons: '需统一跨系统数据接口' },
        C: { name: '旗舰海报展柜式', desc: '主视觉展示旗舰店与海报，福利放侧栏', pros: '品牌调性高级、不显廉价', cons: '领离线收益多点一次' },
        D: { name: '紧凑权益进度条', desc: '顶部收益概览 + 横向进度条快领', pros: '每日收菜 2 秒完成', cons: '异常原因需展开查看' }
      }
    },
    {
      id: 'G8',
      kind: 'redesign',
      type: 'service',
      title: '服务台、自助收银、时间、导览与全局状态',
      desc: '统一退换货服务台、自助收银监控、花墙茶歇、营业变速、全功能导览以及 Loading / Empty / Error / Saving / Saved 全局反馈规范。',
      oldImg: 'screens/global-states.jpg',
      oldLabel: '当前游戏 · 全局状态反馈',
      propImg: 'proposals/service.jpg',
      propLabel: 'R1 旧提案 · 服务台参考',
      keepNote: '现有售后判定、营业时间流速与保存失败保护。',
      accept: ['保存中 / 已保存 / 结果未知视觉明确区分', '矮屏横屏不裁切底部主按钮', '触屏点击热区 ≥ 44px 且支持键盘'],
      rec: 'B',
      options: {
        A: { name: '逐页统一文案规范', desc: '保留现有页骨架，仅套用统一状态条与提示', pros: '回归面小、见效快', cons: '各页反馈位置仍有差异' },
        B: { name: '场景状态卡 + 服务清单', desc: '左实景定位待办 / 右统一服务与系统态', pros: '全局一致性最强、易排障', cons: '需先定好 P0 状态令牌' },
        C: { name: '角色助手轻提醒', desc: '由苏掌柜气球卡片播报售后与异常', pros: '亲和力强、少打断经营', cons: '多条异常并发时不易并列' },
        D: { name: '监控台分屏总览', desc: '四宫格实时看收银机/售后/网络/时钟', pros: '适合多设备与高客流阶段', cons: '低峰期信息略显正式' }
      }
    },

    /* ================= OPTIMIZE O1-O8 ================= */
    {
      id: 'O1',
      kind: 'optimize',
      type: 'login',
      title: '登录、注册、账号与存档',
      desc: '沿着原结构做细节优化：理清账号登录、游客体验、已有存档恢复与隐私协议的视觉主次，杜绝误覆写旧档。',
      oldImg: 'screens/login.jpg',
      oldLabel: '当前游戏 · 登录界面',
      propImg: 'proposals/login.jpg',
      propLabel: 'R1 旧提案 · 登录参考',
      keepNote: '现有登录通道、注册验证与存档字段。',
      accept: ['游客体验明确标注不覆盖账号存档', '网络异常与密码错误分开提示', '隐私勾选热区适配触屏'],
      rec: 'B',
      options: {
        A: { name: '居中精修单卡', desc: '简洁单列表单 + 底部游客轻入口', pros: '最干净、专注度高', cons: '存档信息需额外弹窗看' },
        B: { name: '账号 + 存档双栏', desc: '左登录操作 / 右最近存档与状态卡', pros: '进游戏前一眼安心确认存档', cons: '小屏需自动变上下堆叠' },
        C: { name: '门面实景路由', desc: '店铺实景底图 + 轻量“继续/切换”卡片', pros: '品牌感强、回流极快', cons: '首次注册多点一步' },
        D: { name: '紧凑横幅条', desc: '实景全屏展示 + 底部横向登录操作栏', pros: '最像成熟商业手游登录页', cons: '错误文案显示区偏窄' }
      }
    },
    {
      id: 'O2',
      kind: 'optimize',
      type: 'staff',
      title: '员工招聘、调岗与培训',
      desc: '保留员工核心数值与岗位规则，重点解决姓名/立绘/岗位/熟练度层级混杂、调岗确认不明确的问题。',
      oldImg: 'screens/staff.jpg',
      oldLabel: '当前游戏 · 员工管理',
      propImg: 'proposals/staff.jpg',
      propLabel: 'R1 旧提案 · 员工参考',
      keepNote: '员工薪资、能力成长与招聘池规则。',
      accept: ['区分“在岗 / 空缺 / 可培训”状态', '调岗与解雇有明确结果反馈', '使用真实员工立绘与等宽数值'],
      rec: 'B',
      options: {
        A: { name: '立绘卡片网格', desc: '大头像卡片展示全员状态与快捷按钮', pros: '人物识别快、亲切直观', cons: '详情数值需点开才能比' },
        B: { name: '名单 + 档案详情', desc: '左花名册列表 / 右立绘与培训操作', pros: '管理高频不跳页、不丢选中', cons: '宽屏体验优于小屏' },
        C: { name: '岗位排班看板', desc: '按收银/导购/改衣/理货分列展示', pros: '一眼看出哪个岗位缺人', cons: '人员多时需横向滚动' },
        D: { name: '紧凑花名册表格', desc: '表格并列对比等级、薪资、状态、操作', pros: '人多时筛选调岗最省心', cons: '角色温度与美术感较弱' }
      }
    },
    {
      id: 'O3',
      kind: 'optimize',
      type: 'supplier',
      title: '供应商、面料与供应链',
      desc: '优化报价可读性、起订量与交货周期的表达，减少在供应商和商品清单之间反复跳转。',
      oldImg: 'screens/suppliers.jpg',
      oldLabel: '当前游戏 · 供应商页面',
      propImg: 'proposals/suppliers.jpg',
      propLabel: 'R1 旧提案 · 供应商参考',
      keepNote: '批发商报价、面料关系与到货时间规则。',
      accept: ['起订量/进价/交期使用统一等宽排版', '低现金下单给出缺口提示', '已加入采购单状态实时刷新'],
      rec: 'B',
      options: {
        A: { name: '供应商磁贴', desc: '三列卡片按品类呈现代表面料与交期', pros: '清晰好逛、上手零成本', cons: '难以直接对比同款报价' },
        B: { name: '清单 + 报价详情', desc: '左供应商列表 / 右当期报价与下单', pros: '选商与下单无缝衔接', cons: '需要留出清晰返回路' },
        C: { name: '采购链路看板', desc: '横向展示“供应商 → 商品 → 待到货”', pros: '物流节奏和进度最清楚', cons: '单屏商品密度略低' },
        D: { name: '比价矩阵表格', desc: '直接横向对比单价/起订/交期/信用', pros: '精算玩家利润最大化神器', cons: '新手初看数字稍多' }
      }
    },
    {
      id: 'O4',
      kind: 'optimize',
      type: 'light',
      title: '装潢主题与灯光',
      desc: '优化预设主题对比与实时光效反馈，让“翡翠鎏金 / 暖陶侘寂 / 黛蓝轻奢”等氛围切换更所见即所得。',
      oldImg: 'screens/ambiance.jpg',
      oldLabel: '当前游戏 · 主题灯光',
      propImg: 'proposals/ambiance.jpg',
      propLabel: 'R1 旧提案 · 灯光参考',
      keepNote: '原有主题费用、解锁条件与灯光参数。',
      accept: ['应用前支持实时预览不扣款', '保存预设与已应用状态清楚区分', '保留当前色温/主灯强度控制'],
      rec: 'B',
      options: {
        A: { name: '预设色板磁贴', desc: '四款主题大色卡并列，一键切换预览', pros: '直观好挑、避免误触参数', cons: '精细调光需点高级设置' },
        B: { name: '预览 + 参数双栏', desc: '左主题列表 / 右实景光效与滑块控制', pros: '预设与微调兼顾、所见即所得', cons: '中屏预览图稍窄' },
        C: { name: '店内直调浮层', desc: '直接看全屏店铺，右侧小条切主题', pros: '光影变化感受最震撼', cons: '费用与解锁条件较隐蔽' },
        D: { name: '昼夜对比滑条', desc: '同屏预览“日间 / 暮色”两套灯光效果', pros: '最适合评估夜间客流氛围', cons: '需加载两组光效参考' }
      }
    },
    {
      id: 'O5',
      kind: 'optimize',
      type: 'cast',
      title: '人物图鉴与 3D 角色检视',
      desc: '沿用双侧资料常驻意图，使用真实角色立绘与更清晰的信息层次，区分店主、员工、关键委托角色。',
      oldImg: 'screens/cast.jpg',
      oldLabel: '当前游戏 · 人物图鉴',
      propImg: 'proposals/cast.jpg',
      propLabel: 'R1 旧提案 · 图鉴参考',
      keepNote: '现有角色姓名、背景与 3D 检视功能。',
      accept: ['双侧资料可读性提升、不压暗立绘', '已解锁 / 待解锁条目视觉分明', '能直达角色所在店内工位'],
      rec: 'B',
      options: {
        A: { name: '头像索引网格', desc: '大头像卡墙展示全角色与关系进度', pros: '收集感与成就感最好', cons: '查看长背景故事需跳转' },
        B: { name: '名单 + 档案详情', desc: '左角色名单 / 右大图立绘与关系资料', pros: '阅读最舒服、切换极快', cons: '3D 全景视窗略收敛' },
        C: { name: '店内站位场景卡', desc: '按“收银/改衣/导购”实景定位人物', pros: '把图鉴和真实店铺串起来', cons: '纯查资料稍显绕路' },
        D: { name: '双侧档案检视台', desc: '左名册 / 中 3D 全身立绘 / 右关系卡', pros: '保留 D6 双侧常驻又更通透', cons: '小屏需支持一键收起侧栏' }
      }
    },
    {
      id: 'O6',
      kind: 'optimize',
      type: 'settings',
      title: '音频、触屏说明与隐私法律',
      desc: '理顺音量滑块、触屏说明、版本号、隐私协议和账号注销等敏感入口的安全间距与保存状态。',
      oldImg: 'screens/audio.jpg',
      oldLabel: '当前游戏 · 音频设置',
      propImg: 'proposals/audio.jpg',
      propLabel: 'R1 旧提案 · 设置参考',
      keepNote: '原有音频开关、协议内容与注销二次确认。',
      accept: ['敏感操作（注销/清缓存）视觉隔离', '音量切换即时生效并反馈已保存', '触屏滑块与开关高度 ≥ 40px'],
      rec: 'B',
      options: {
        A: { name: '分组单列清单', desc: '音频 / 操作 / 隐私 / 注销纵向分组', pros: '清晰直接、移动端最友好', cons: '条目多时需小幅滚动' },
        B: { name: '左分类设置工作台', desc: '左分类导航 / 右对应设置与保存提示', pros: '扩展性强、危险区完全隔离', cons: '仅 2 项时左侧稍显空' },
        C: { name: '右上轻量浮层', desc: '经营中不挡全屏，快调音乐/音效/静音', pros: '不打断节奏、随开随关', cons: '完整协议仍需二级入口' },
        D: { name: '底部快捷静音条', desc: '紧凑横条集中常用开关 + 更多入口', pros: '最省画面、触控顺手', cons: '适合配合完整设置页使用' }
      }
    },
    {
      id: 'O7',
      kind: 'optimize',
      type: 'map',
      title: '平面地图与店铺导航',
      desc: '补充 DECISIONS 中标记“按此思路优化”的地图模块：让玩家一眼分清收货区、女装厅、试衣间、改衣台、收银台并一键瞬切。',
      oldImg: 'screens/menu.jpg',
      oldLabel: '当前游戏 · 菜单与导航',
      propImg: 'proposals/menu.jpg',
      propLabel: 'R1 旧提案 · 导航参考',
      keepNote: '现有店铺分区坐标与工位瞬切逻辑。',
      accept: ['当前所在位置与目标任务有闪烁区分', '支持点平面区直接前往对应工位', '横屏矮屏不压扁区域文字'],
      rec: 'B',
      options: {
        A: { name: '简洁平面分区图', desc: '大色块店铺俯视图 + 区域名称标签', pros: '方位感最直观', cons: '工位状态信息偏少' },
        B: { name: '平面图 + 工位清单', desc: '左交互平面图 / 右待办工位直达按钮', pros: '找路与办事一步到位', cons: '需适配手机小屏宽度' },
        C: { name: '右上角迷你雷达', desc: '半透明小雷达常驻，点开看全图', pros: '边走边看完全不切页', cons: '首次需要图标图例' },
        D: { name: '楼层路线卡片', desc: '按动线串起“收货→上架→改衣→收银”', pros: '新手最容易理解经营动线', cons: '弱化真实几何方位' }
      }
    },
    {
      id: 'O8',
      kind: 'optimize',
      type: 'help',
      title: '图解说明书与新手速查',
      desc: '补充 DECISIONS 中标记“按此思路优化”的说明书模块：结合真实 help-checkout 图解，让玩家 5 秒内看懂收银/改衣/补货操作。',
      oldImg: 'screens/help.jpg',
      oldLabel: '当前游戏 · 图解说明书',
      propImg: 'proposals/help.jpg',
      propLabel: 'R1 旧提案 · 帮助参考',
      keepNote: '现有图解资产与操作快捷键说明。',
      accept: ['图文对应真实界面，不再大段纯文字', '区分键鼠操作与触屏手势说明', '支持从当前工位直达对应章节'],
      rec: 'B',
      options: {
        A: { name: '步骤图卡翻页', desc: '大图一步一卡，左右按钮翻看流程', pros: '轻松好读、新手压力小', cons: '老玩家查单一按键较慢' },
        B: { name: '目录 + 图文详解', desc: '左章节目录 / 右实景图解 + 要点', pros: '查阅效率高、结构完整', cons: '需维持图文同步更新' },
        C: { name: '情境弹出提示卡', desc: '点工位“?”仅浮出当前步骤图解', pros: '不离场、不打断操作节奏', cons: '无法通览全局规则' },
        D: { name: '极简键位速查表', desc: '单页表格列清快捷键、手势与常见问题', pros: '熟手查找速度极快', cons: '缺少视觉引导配图' }
      }
    }
  ]
};
