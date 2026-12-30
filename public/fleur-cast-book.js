// FLEUR · 3D Character & Customer Lookbook Inspect Station (👤 人物图鉴)
// Interactive 360° real-GLB character showcase mirroring `fleur-inspect-overlay.js`:
// Displays every unlocked customer & staff 3D model on an oak-brass studio turntable with
// Idle / Walk / Talk live animation switching + complete Customer Dossier (identity, age range,
// purchasing power, shopping preferences, style aura, unlock status, and real 3D mesh specs).
import * as T from './three.module.min.js'
import { initParisianPBR, guardRestoredContext } from './glb.js'
import { buildParisianStudioEnv } from './materials-pbr.js'
import { RealCharacterPipeline, RealCharacterController, disposeCharacterRig } from './char-asset-pipeline.js?v=m43r8'

const lowMemory = (navigator.deviceMemory || 8) <= 4 || (!navigator.deviceMemory && navigator.maxTouchPoints > 0 && (navigator.hardwareConcurrency || 8) <= 4)

const CAST_ROSTER = [
  {
    id: 'cust_qipao_lady',
    group: 'woman',
    groupLabel: '女客',
    unlocked: true,
    skinKeys: ['cust_woman_qipao', 'crowd_woman_qipao'],
    model: './assets/characters/opt/cust_qipao_lady_lod0.glb',
    walkClip: 'walk_female',
    heightM: 1.69,
    accent: '#d89b7e',
    name: '林婉清',
    identity: '新中式高定女贵宾 · 艺术收藏家',
    ageRange: '28 – 36 岁',
    powerStars: 5,
    powerLabel: '顶级黑卡客群',
    budgetRange: '¥1,200 – ¥3,800 / 单',
    floors: '1F 旗舰厅 · 2F 礼服沙龙 · 3F 高定区',
    preferences: ['真丝提花旗袍', '桑蚕丝礼服', '法式羊绒披肩', '珍珠与玉石配饰', '量体定制改衣'],
    fabricPrefs: '真丝缎面 · 重磅香云纱 · 精细盘扣工艺',
    bodyBuild: '169 cm · 纤细高挑修长体态，仪态从容端庄',
    outfitDesc: '乌黑低盘发配温和沉静神态，身着桃香槟色真丝暗纹改良旗袍与优雅裸色鞋履，步态轻盈克制。',
    quote: '“衣料在自然光里的光泽与剪裁余量最见功底，遇上合眼缘的真丝款式，我总会多留几件。”',
    unlockNote: '已解锁 · 开业首日即可到店光临',
  },
  {
    id: 'user_custom_03',
    group: 'woman',
    groupLabel: '女客',
    unlocked: true,
    skinKeys: ['hero_cust_qipao', 'crowd_woman_vip'],
    model: './assets/characters/opt/user_custom_03_lod0.glb',
    walkClip: 'walk_female',
    heightM: 1.71,
    accent: '#b83f44',
    name: '沈微澜',
    identity: '法式复古 VIP 时尚买手',
    ageRange: '26 – 33 岁',
    powerStars: 5,
    powerLabel: '高净值 VIP 贵宾',
    budgetRange: '¥980 – ¥2,900 / 单',
    floors: '1F 旗舰厅 · 2F 轻奢箱包区',
    preferences: ['法式波点连衣裙', '设计师手袋', '真皮细跟鞋', '丝绒晚宴装', '原创限量印花'],
    fabricPrefs: '雪纺真丝 · 复古波点提花 · 小牛皮配饰',
    bodyBuild: '171 cm · 高挑沙漏曲线，自信明艳气场',
    outfitDesc: '红棕法式大波浪长卷发，身着复古红底白波点 V 领连衣裙，自带时尚沙龙名媛气场。',
    quote: '“剪裁利落又有记忆点的单品才配得上衣橱 C 位，顺便把同色系手提包也一起包起来吧。”',
    unlockNote: '已解锁 · 常驻高消费 VIP 客流',
  },
  {
    id: 'user_custom_06',
    group: 'woman',
    groupLabel: '女客',
    unlocked: true,
    skinKeys: ['cust_woman_mature', 'crowd_woman_mature'],
    model: './assets/characters/opt/user_custom_06_lod0.glb',
    walkClip: 'walk_female',
    heightM: 1.65,
    accent: '#a98d70',
    name: '顾清韵',
    identity: '银发静奢名媛 · 建筑杂志主编',
    ageRange: '52 – 62 岁',
    powerStars: 5,
    powerLabel: '静奢老钱客群',
    budgetRange: '¥1,100 – ¥3,200 / 单',
    floors: '1F 女装厅 · 2F 羊绒大衣与丝巾区',
    preferences: ['驼色精纺风衣', '羊绒开衫大衣', '法式真丝方巾', '低饱和通勤套装', '质感胸针'],
    fabricPrefs: '精纺美利奴羊毛 · 高支亚麻 · 哑光真丝',
    bodyBuild: '165 cm · 挺拔优雅熟龄体态，温润从容',
    outfitDesc: '利落银灰微卷齐耳短发，驼色长风衣叠搭雾霾蓝真丝围巾，尽显法式老钱松弛质感。',
    quote: '“好面料经得起时间细看，不需要浮夸装饰，一件垂顺贴合的羊绒风衣便足够得体。”',
    unlockNote: '已解锁 · 全天候高复购熟客',
  },
  {
    id: 'user_custom_01',
    group: 'woman',
    groupLabel: '女客',
    unlocked: true,
    skinKeys: ['cust_woman_base', 'crowd_woman'],
    model: './assets/characters/opt/user_custom_01_lod0.glb',
    walkClip: 'walk_female',
    heightM: 1.62,
    accent: '#c8b69e',
    name: '林知夏',
    identity: '文艺清甜女大学生 · 插画系常客',
    ageRange: '19 – 24 岁',
    powerStars: 3,
    powerLabel: '高频复购年轻客群',
    budgetRange: '¥220 – ¥680 / 单',
    floors: '1F 日常女装 · 创意选品与平价饰品',
    preferences: ['棉麻连衣裙', '百褶半身裙', '针织短衫', '精致发饰与耳钉', '原创手绘印花T恤'],
    fabricPrefs: '天然水洗亚麻 · 柔软纯棉 · 针织绞花',
    bodyBuild: '162 cm · 娇小清瘦匀称体态，书卷清新感',
    outfitDesc: '温婉双麻花辫与细框眼镜，搭配米白色素雅连衣裙，亲和自然、热爱细逛货架。',
    quote: '“这家店的配色好温柔呀，连衣裙和原创小花印花都特别适合周末去美术馆穿！”',
    unlockNote: '已解锁 · 店内核心基础客群',
  },
  {
    id: 'user_custom_02',
    group: 'man',
    groupLabel: '男客',
    unlocked: true,
    skinKeys: ['cust_man_base', 'crowd_man'],
    model: './assets/characters/opt/user_custom_02_lod0.glb',
    walkClip: 'walk_male',
    heightM: 1.80,
    accent: '#596a7a',
    name: '陈子谦',
    identity: '都市轻潮男白领 · 产品设计师',
    ageRange: '24 – 31 岁',
    powerStars: 4,
    powerLabel: '品质中产客群',
    budgetRange: '¥450 – ¥1,380 / 单',
    floors: '1F 轻商务区 · 2F 男装夹克与鞋履区',
    preferences: ['工装与休闲夹克', '燕麦色重磅卫衣', '直筒修身牛仔裤', '极简德训板鞋', '金属框眼镜'],
    fabricPrefs: '重磅精梳棉 · 磨毛斜纹布 · 复古丹宁',
    bodyBuild: '180 cm · 修长匀称青年身形，清爽利落',
    outfitDesc: '微偏分清爽黑短发配金丝圆框眼镜，燕麦连帽卫衣叠穿深咖短夹克与深色修身长裤。',
    quote: '“版型干净、叠穿不臃肿就行，这件夹克的肩线和走线处理得很讲究。”',
    unlockNote: '已解锁 · 男装与休闲鞋履主力客群',
  },
  {
    id: 'user_custom_07',
    group: 'man',
    groupLabel: '男客',
    unlocked: true,
    skinKeys: ['cust_man_mature', 'crowd_man_mature'],
    model: './assets/characters/opt/user_custom_07_lod0.glb',
    walkClip: 'walk_male',
    heightM: 1.83,
    accent: '#6f7e69',
    name: '陆远舟',
    identity: '成熟度假绅士 · 精品酒店投资人',
    ageRange: '38 – 48 岁',
    powerStars: 5,
    powerLabel: '高客单品质绅士',
    budgetRange: '¥860 – ¥2,400 / 单',
    floors: '1F 精选男装 · 2F 定制西装与皮具区',
    preferences: ['亚麻度假衬衫', '手工皮带与乐福鞋', '单/双排扣精纺西装', '经典墨镜', '礼盒成套选购'],
    fabricPrefs: '法国长绒亚麻 · 植鞣头层牛皮 · 精纺毛呢',
    bodyBuild: '183 cm · 宽肩厚实成熟体格，沉稳松弛',
    outfitDesc: '利落短发配自然胡茬，身着复古印花休闲度假衬衫与宽松垂感长裤（支持 72 组 ARKit 表情微动）。',
    quote: '“周末去海边度假正缺两件透气亚麻衬衫，顺便帮太太挑一只质感好的手袋。”',
    unlockNote: '已解锁 · 高客单成熟男性客群',
  },
  {
    id: 'kid_girl',
    group: 'kid',
    groupLabel: '亲子萌娃',
    unlocked: true,
    skinKeys: ['cust_girl_base', 'crowd_girl'],
    model: './assets/characters/opt/kid_girl_lod0.glb',
    walkClip: 'walk_female',
    heightM: 1.24,
    accent: '#8da893',
    name: '糖糖（小淑女）',
    identity: '亲子家庭萌娃 · 法式学院小淑女',
    ageRange: '6 – 8 岁',
    powerStars: 4,
    powerLabel: '亲子连带消费客群',
    budgetRange: '¥320 – ¥960 / 单（常带动家长加购）',
    floors: '1F 童装与甜美配饰角 · 亲子礼盒区',
    preferences: ['娃娃领针织开衫裙', '法式玛丽珍小皮鞋', '蝴蝶结发卡发带', '软糯纯棉袜', '亲子同色系穿搭'],
    fabricPrefs: 'A类有机纯棉 · 柔软精梳羊绒混纺',
    bodyBuild: '124 cm · 6–8 岁自然童真比例，乖巧灵动',
    outfitDesc: '俏皮双丸子头配豆绿彼得潘娃娃领针织连衣裙与焦糖小皮鞋，常与家人结伴逛店。',
    quote: '“妈妈快看，这条裙子的领子上有小花边，和橱窗里那件好像呀！”',
    unlockNote: '已解锁 · 亲子客流活跃角色',
  },
  {
    id: 'kid_boy',
    group: 'kid',
    groupLabel: '亲子萌娃',
    unlocked: true,
    skinKeys: ['cust_boy_base', 'crowd_boy'],
    model: './assets/characters/opt/kid_boy_lod0.glb',
    walkClip: 'walk_male',
    heightM: 1.26,
    accent: '#527392',
    name: '豆豆（小绅士）',
    identity: '亲子家庭萌娃 · 航海条纹小绅士',
    ageRange: '6 – 8 岁',
    powerStars: 4,
    powerLabel: '亲子连带消费客群',
    budgetRange: '¥300 – ¥880 / 单（常带动家长加购）',
    floors: '1F 休闲童装与运动鞋区',
    preferences: ['海魂条纹针织衫', '卡其休闲短裤', '轻便小童板鞋', '学院风背带裤', '趣味小帽饰'],
    fabricPrefs: '透气珠地棉 · 耐磨水洗斜纹卡其',
    bodyBuild: '126 cm · 活泼健康儿童身形，步伐轻快',
    outfitDesc: '圆润蘑菇头短发，身着法式海军蓝白条纹针织衫、卡其短裤与白色休闲童鞋。',
    quote: '“这双白色小板鞋跑起来肯定特别轻，我还要挑一顶配条纹衫的小帽子！”',
    unlockNote: '已解锁 · 亲子客流活跃角色',
  },
  {
    id: 'user_custom_04',
    group: 'staff',
    groupLabel: '员工',
    unlocked: true,
    skinKeys: ['hero_staff_female', 'hero_staff_female_lod1'],
    model: './assets/characters/opt/user_custom_04_lod0.glb',
    walkClip: 'walk_female',
    heightM: 1.67,
    accent: '#7f6d5c',
    name: '沈念安',
    identity: '旗舰店主理人 · 收银迎宾主管',
    ageRange: '26 – 32 岁',
    powerStars: 5,
    powerLabel: '核心店铺骨干（可培训升级）',
    budgetRange: '专长：高效扫码收银 · 提升VIP成单率',
    floors: '1F–3F 收银台与礼宾迎宾位',
    preferences: ['极速礼宾结账', '贵宾搭配推介', '尺码核对与包装', '门店高峰分流'],
    fabricPrefs: '工作服：暖灰米褐精纺毛呢西装套装',
    bodyBuild: '167 cm · 干练知性体态，专业亲和',
    outfitDesc: '齐下巴利落深棕短发配知性黑框眼镜，身着暖灰修身西装套装与白衬衫。',
    quote: '“欢迎光临「人靠衣装」，每件成衣出柜前我都会为您仔细核对版型与吊牌。”',
    unlockNote: '已解锁 · 门店初始核心店长',
  },
  {
    id: 'user_custom_05',
    group: 'staff',
    groupLabel: '员工',
    unlocked: true,
    skinKeys: ['hero_staff_male', 'hero_staff_male_lod1'],
    model: './assets/characters/opt/user_custom_05_lod0.glb',
    walkClip: 'walk_male',
    heightM: 1.80,
    accent: '#6d5846',
    name: '程慕远',
    identity: '资深陈列理货师 · 仓储补货专员',
    ageRange: '25 – 31 岁',
    powerStars: 5,
    powerLabel: '核心运营骨干（可培训升级）',
    budgetRange: '专长：搬箱巡架补货 · 保持满架陈列',
    floors: '1F–3F 收货区与全品类货架',
    preferences: ['货箱清点搬运', '断码货架极速补齐', '按色系陈列整理', '协助试穿导购'],
    fabricPrefs: '工作服：白衬衫 + 暖灰褐修身马甲与细领带',
    bodyBuild: '180 cm · 挺拔利落青年体格，行动敏捷',
    outfitDesc: '清爽碎刘海短发，白衬衫叠穿修身暖灰褐马甲与细领带，标准巴黎老牌精品店陈列师风范。',
    quote: '“新到的货箱我都核对好楼层与款号了，绝不让任何一只货架空着等客人。”',
    unlockNote: '已解锁 · 门店核心理货员工',
  },
  {
    id: 'staff_stylist',
    group: 'staff',
    groupLabel: '员工',
    unlocked: true,
    skinKeys: ['hero_staff_stylist'],
    model: './assets/characters/opt/staff_stylist_lod0.glb',
    walkClip: 'walk_female',
    heightM: 1.68,
    accent: '#345878',
    name: '顾清辞',
    identity: '首席导购造型师 · 色彩与版型顾问',
    ageRange: '25 – 32 岁',
    powerStars: 5,
    powerLabel: '明星导购骨干（全店预算加成）',
    budgetRange: '专长：持衣推荐搭配 · 顾客消费预算 +2/级',
    floors: '1F–3F 展区动线与试衣间导购位',
    preferences: ['成套穿搭推介', '色彩显白诊断', '新品连带加购', 'VIP 私享选款'],
    fabricPrefs: '工作服：挽袖白衬衫 + 深炭灰高腰直筒开叉短裙与黑短靴',
    bodyBuild: '168 cm · 匀称修长职业身形，眼神敏锐利落',
    outfitDesc: '暖亚麻金棕齐肩微卷发配琥珀金方圆框眼镜，挽袖白衬衫束细腰带搭深炭灰开叉包臀短裙与黑色粗跟短靴，自带高定沙龙买手审美气场。',
    quote: '“客人迟疑的往往不是价格，而是不知道怎么搭。把主推款配上一只丝巾或短靴，成单率立刻翻倍。”',
    unlockNote: '已解锁 · 招募「导购造型师」即可上岗巡店',
  },
  {
    id: 'staff_barista',
    group: 'staff',
    groupLabel: '员工',
    unlocked: true,
    skinKeys: ['hero_staff_barista'],
    model: './assets/characters/opt/staff_barista_lod0.glb',
    walkClip: 'walk_male',
    heightM: 1.79,
    accent: '#4e7356',
    name: '温知行',
    identity: '法式茶歇咖啡师 · 贵宾礼遇主理',
    ageRange: '27 – 34 岁',
    powerStars: 5,
    powerLabel: '体验留存骨干（维持全店满意度）',
    budgetRange: '专长：香氛奉茶安抚 · 满意度与推荐率加成',
    floors: '1F–3F 茶歇吧台与贵宾休憩区',
    preferences: ['手冲冷萃与花果茶', '高峰排队情绪安抚', '贵宾试衣间奉饮', '沙龙氛围营造'],
    fabricPrefs: '工作服：白衬衫 + 炭褐修身西装马甲与细黑领带',
    bodyBuild: '179 cm · 挺拔温润绅士体格，举止斯文从容',
    outfitDesc: '深棕偏分利落短发配银灰细圆框眼镜，白衬衫叠穿炭褐修身西装马甲、细黑领带与深灰西裤，标准欧式精品沙龙侍茶主理风度。',
    quote: '“一杯温热玫瑰乌龙能让客人在店里多停留三分钟，而好衣裳正需要这三分钟去细看。”',
    unlockNote: '已解锁 · 招募「茶歇咖啡师」即可上岗服务',
  },
  {
    id: 'staff_promoter',
    group: 'staff',
    groupLabel: '员工',
    unlocked: true,
    skinKeys: ['hero_staff_promoter'],
    model: './assets/characters/opt/staff_promoter_lod0.glb',
    walkClip: 'walk_female',
    heightM: 1.70,
    accent: '#c44b78',
    name: '苏星禾',
    identity: '街区迎宾宣传员 · 橱窗风尚大使',
    ageRange: '22 – 28 岁',
    powerStars: 5,
    powerLabel: '客流增长骨干（延长排队耐心）',
    budgetRange: '专长：门口礼宾迎客 · 排队耐心 +3s/级',
    floors: '1F 正门礼宾台 · 春日街橱窗外宣位',
    preferences: ['街区新品揽客', '试衣间路线指引', '活动热潮宣发', '打卡合影氛围带动'],
    fabricPrefs: '工作服：玫红复古波西米亚马甲 + 印花领结丝巾与星芒微喇长裤',
    bodyBuild: '170 cm · 轻盈高挑活力身形，极具街头辨识度',
    outfitDesc: '利落栗棕高盘丸子头配自然碎发，身着亮眼玫红无袖马甲、同色印花小方巾领结与星芒印花微喇长裤，站在春日街口回头率十足。',
    quote: '“春日街来往的客人那么多，只要咱家橱窗够亮眼、招呼够热情，谁路过不想进来看看呢！”',
    unlockNote: '已解锁 · 招募「迎宾宣传员」或开启街头宣传时现身',
  },
  {
    id: 'staff_tailor',
    group: 'staff',
    groupLabel: '员工',
    unlocked: true,
    skinKeys: ['hero_staff_tailor'],
    model: './assets/characters/opt/staff_tailor_lod0.glb',
    walkClip: 'walk_female',
    heightM: 1.66,
    accent: '#7d3b4d',
    name: '林婉柔',
    identity: '高级定制裁缝师 · 精工改衣主裁',
    ageRange: '46 – 56 岁',
    powerStars: 5,
    powerLabel: '工艺口碑骨干（改衣高定额外收益）',
    budgetRange: '专长：精工改衣收腰 · 改衣奖励 +¥8/级',
    floors: '1F 顾客改衣台 · 3F 高定打版工坊',
    preferences: ['肩线收腰精修', '盘扣与暗缝锁边', '高定面料垂感校型', '售后无痕熨烫修边'],
    fabricPrefs: '工作服：米白翻领挽袖衬衫 + 深橄榄褐前排扣过膝铅笔裙',
    bodyBuild: '166 cm · 温婉沉静匠人体态，目光专注温和',
    outfitDesc: '温润银灰中长微卷发配复古细黑圆框眼镜，米白翻领衬衫束进深橄榄褐高腰前排扣开叉过膝裙，配极简小白平底鞋，举手投足尽显老牌主裁底气。',
    quote: '“成衣差半分就只是衣服，贴合肩背与腰线的那一寸，才是客人愿意一再回头的原因。”',
    unlockNote: '已解锁 · 招募「高级裁缝师」即可驻守改衣台',
  },
  {
    id: 'cust_mystery_vip',
    group: 'woman',
    groupLabel: '神秘贵宾',
    unlocked: false,
    dynamicUnlock: 'mystery',
    skinKeys: ['cust_mystery_vip'],
    model: './assets/characters/opt/cust_mystery_vip_lod0.glb',
    walkClip: 'walk_female',
    heightM: 1.71,
    accent: '#2c2723',
    name: '墨兰（神秘顾客）',
    identity: '匿名高定鉴赏家 · 时装周暗访评审官',
    ageRange: '未知（声音沉静克制）',
    powerStars: 5,
    powerLabel: '传说级暗访贵宾（每单 +¥45 鉴赏加价）',
    budgetRange: '¥1,600 – ¥4,800 / 单（附带高定暗访加价）',
    floors: '1F 旗舰主厅 · 2F 以上高定与珠宝专柜',
    preferences: ['黑金刺绣高定款', '极简垂感大衣', '限量原创印花', '私人订制改衣', '无瑕面料做工'],
    fabricPrefs: '重磅哑光真丝 · 金丝暗纹提花 · 精纺羊绒',
    bodyBuild: '171 cm · 挺拔疏离气场，步履从容不迫',
    outfitDesc: '一袭深炭黑金线刺绣连帽长袍，袖口点缀精致暗金纹样，以宽大黑色墨镜遮掩真容，低调却令整条春日街侧目。',
    quote: '“不必打听我是谁。若这件成衣的针脚与光泽足够打动我，整季私定单与口碑专栏我都会留给你们。”',
    unlockNote: '特殊解锁条件：店铺升至 Lv.3、扩建至 2F 或完成剧情第 2 章后自动现身并解锁 3D 精模',
  },
  // Upcoming locked teaser personas (from docs/character_refs)
  {
    id: 'upcoming_senior_grandpa',
    group: 'locked',
    groupLabel: '待解锁预告',
    unlocked: false,
    skinKeys: [],
    model: null,
    heightM: 1.74,
    accent: '#8a7a68',
    name: '周老先生（预告）',
    identity: '儒雅银发收藏家 · 老克勒长辈客',
    ageRange: '65 – 75 岁',
    powerStars: 5,
    powerLabel: '高定礼赠贵宾',
    budgetRange: '¥1,500 – ¥4,200 / 单',
    floors: '2F 绅士精纺区 · 3F 定制裁缝台',
    preferences: ['羊毛马甲', '中式盘扣茶服', '羊绒围巾', '礼盒定制'],
    fabricPrefs: '精纺羊绒 · 重磅真丝提花',
    bodyBuild: '174 cm · 儒雅稳重长辈身形',
    outfitDesc: '待导入 3D 精模（设定图已就绪：docs/character_refs/cust_senior_man_apose.jpg）。',
    quote: '“给孙辈和老伴各挑一件体面衣裳，老店手艺最让人放心。”',
    unlockNote: '待导入高精 GLB 后自动解锁',
  },
  {
    id: 'upcoming_french_artist',
    group: 'locked',
    groupLabel: '待解锁预告',
    unlocked: false,
    skinKeys: [],
    model: null,
    heightM: 1.68,
    accent: '#9a5850',
    name: '克莱尔（预告）',
    identity: '左岸贝雷帽画师 · 旅居法式女客',
    ageRange: '27 – 35 岁',
    powerStars: 4,
    powerLabel: '独立审美设计师客群',
    budgetRange: '¥680 – ¥1,850 / 单',
    floors: '1F 原创印花区 · 2F 艺术选品区',
    preferences: ['原创手绘印花', '复古贝雷帽', '亚麻阔腿裤', '手工皮包'],
    fabricPrefs: '天然亚麻 · 粗花呢 · 植鞣革',
    bodyBuild: '168 cm · 修长文艺法式体态',
    outfitDesc: '待导入 3D 精模（设定图已就绪：docs/character_refs/cust_french_artist_apose.jpg）。',
    quote: '“每一笔手绘野花都像画布上的笔触，这件短衫太有灵魂了！”',
    unlockNote: '待导入高精 GLB 后自动解锁',
  },
]

const styleEl = document.createElement('style')
styleEl.textContent = `
#fleurCastBookBtn {
  position: fixed; right: 204px; top: 18px; z-index: 25;
  display: inline-flex; align-items: center; gap: 6px; height: 39px;
  padding: 0 13px; border-radius: 8px; cursor: pointer;
  background: rgba(250, 246, 238, 0.96); color: #231e18;
  border: 1px solid #c7a466;
  box-shadow: 0 3px 12px rgba(28, 22, 16, 0.12);
  font: 600 13px/1 "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  transition: transform .14s ease, background .14s ease;
}
#fleurCastBookBtn:hover { transform: translateY(-1px); background: #fffdf8; }
#fleurCastBookBtn:active { transform: scale(0.97); }
#fleurCastBookBtn .fcb-count {
  font-size: 11px; padding: 2px 6px; border-radius: 999px;
  background: rgba(25, 73, 63, 0.12); color: #19493f; font-weight: 700;
}
body.editing #fleurCastBookBtn, body.working #fleurCastBookBtn { display: none !important; }
@media (max-width: 720px) {
  #fleurCastBookBtn { right: 120px; top: calc(54px + env(safe-area-inset-top)); height: 32px; padding: 0 10px; font-size: 11.5px; }
  #fleurCastBookBtn .fcb-count { display: none; }
}

#fleurCastOverlay {
  position: fixed; inset: 0; z-index: 62; display: none;
  background: linear-gradient(180deg, #efe7d9 0%, #e4d8c4 58%, #d2c2aa 100%);
  font-family: "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
}
#fleurCastOverlay.open { display: block; }
#fleurCastCanvas { position: absolute; inset: 0; width: 100%; height: 100%; cursor: grab; }
#fleurCastCanvas:active { cursor: grabbing; }

.fcb-topbar {
  position: absolute; top: 16px; left: 20px; right: 20px;
  display: flex; justify-content: space-between; align-items: center; gap: 10px;
  pointer-events: none; z-index: 3;
}
.fcb-topbar > * { pointer-events: auto; }
.fcb-brand-pill {
  background: #faf6ee; color: #2b241e;
  border: 1px solid rgba(180, 146, 94, 0.65); border-radius: 8px;
  padding: 8px 16px; font: 600 12.5px/1.2 "Georgia", "Songti SC", "PingFang SC", "Microsoft YaHei", serif;
  letter-spacing: 0.04em; box-shadow: 0 3px 10px rgba(32, 24, 16, 0.10);
}
.fcb-close {
  background: #2b241e; color: #f6f0e4; border: 1px solid rgba(198, 164, 106, 0.65);
  border-radius: 8px; padding: 8px 16px; cursor: pointer; font-weight: 600; font-size: 13px;
}
.fcb-close:hover { background: #3b3128; }

.fcb-drawer {
  position: absolute; left: 20px; top: 68px; bottom: 76px; width: 292px; z-index: 3;
  display: flex; flex-direction: column; gap: 9px; overscroll-behavior: contain;
  background: rgba(250, 246, 238, 0.96); color: #2b241e;
  border: 1px solid rgba(180, 146, 94, 0.52); border-radius: 14px;
  padding: 13px; box-shadow: 0 10px 28px rgba(32, 24, 16, 0.14);
}
.fcb-search {
  width: 100%; padding: 8px 11px; border-radius: 9px; font-size: 12.5px;
  border: 1px solid rgba(164, 138, 96, 0.45); background: #fffdf8; color: #2b241e; outline: none;
  box-sizing: border-box;
}
.fcb-search:focus { border-color: #b48a46; }
.fcb-tabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; }
.fcb-tabs button {
  padding: 5px 4px; border-radius: 7px; font-size: 11px; font-weight: 600; cursor: pointer;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: center;
  background: rgba(43, 36, 30, 0.06); color: #463a2e; border: 1px solid rgba(43, 36, 30, 0.10);
}
.fcb-tabs button.on { background: #2b241e; color: #f6f0e4; border-color: #2b241e; }
.fcb-count-bar { font-size: 11px; color: #7e6d59; display: flex; justify-content: space-between; }
.fcb-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding-right: 3px; }
.fcb-row {
  display: flex; flex-direction: column; gap: 4px; width: 100%; text-align: left;
  padding: 9px 10px; border-radius: 10px; cursor: pointer;
  background: rgba(255, 253, 248, 0.84); color: #2b241e;
  border: 1px solid rgba(180, 152, 108, 0.28); transition: border-color .14s ease, background .14s ease;
}
.fcb-row:hover { background: #fffdf9; border-color: rgba(180, 152, 108, 0.72); }
.fcb-row.on { background: #2b241e; color: #f8f2e6; border-color: #2b241e; }
.fcb-row.locked { opacity: 0.72; }
.fcb-row-top { display: flex; align-items: center; gap: 7px; }
.fcb-dot { width: 11px; height: 11px; border-radius: 50%; flex-shrink: 0; border: 1px solid rgba(0,0,0,0.20); }
.fcb-name { font-size: 13px; font-weight: 700; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fcb-badge {
  font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 999px; flex-shrink: 0;
  background: rgba(25, 73, 63, 0.14); color: #19493f;
}
.fcb-badge.live { background: rgba(188, 134, 46, 0.20); color: #7b5212; }
.fcb-badge.lock { background: rgba(100, 90, 80, 0.14); color: #675a4b; }
.fcb-row.on .fcb-badge { background: rgba(246, 224, 174, 0.22); color: #f5d68e; }
.fcb-row-sub { display: flex; justify-content: space-between; font-size: 11px; color: #73624f; gap: 6px; }
.fcb-row.on .fcb-row-sub { color: #d4c6b2; }
.fcb-stars { color: #b5842a; letter-spacing: 0.02em; }
.fcb-row.on .fcb-stars { color: #f3ce7a; }

.fcb-card {
  position: absolute; right: 20px; top: 68px; bottom: 76px; z-index: 3;
  width: min(352px, calc(100vw - 36px)); overflow-y: auto; overscroll-behavior: contain;
  scrollbar-width: thin;
  background: rgba(250, 246, 238, 0.96); color: #2b241e;
  border: 1px solid rgba(180, 146, 94, 0.52); border-radius: 14px;
  padding: 18px 18px 26px; box-shadow: 0 10px 28px rgba(32, 24, 16, 0.14);
  -webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 92%, transparent 100%);
  mask-image: linear-gradient(to bottom, #000 0%, #000 92%, transparent 100%);
}
.fcb-kicker {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 11px; letter-spacing: 0.12em; color: #8b7355; text-transform: uppercase; margin-bottom: 5px;
}
.fcb-title {
  margin: 0 0 3px; font-size: 21px; font-weight: 700; color: #241e18;
  font-family: "Georgia", "Songti SC", "PingFang SC", serif;
}
.fcb-identity { font-size: 13px; font-weight: 600; color: #1f4e43; margin-bottom: 12px; }
.fcb-metrics {
  display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px;
}
.fcb-metric {
  background: rgba(255, 252, 246, 0.88); border: 1px solid rgba(186, 158, 114, 0.40);
  border-radius: 10px; padding: 8px 10px;
}
.fcb-metric-k { font-size: 10.5px; color: #826b4f; margin-bottom: 3px; font-weight: 600; }
.fcb-metric-v { font-size: 12.5px; color: #261f18; font-weight: 700; line-height: 1.3; }
.fcb-metric-sub { font-size: 10.5px; color: #7a5c28; margin-top: 2px; font-family: "Cascadia Mono", "Consolas", monospace; }
.fcb-sec { border-top: 1px solid rgba(43, 36, 30, 0.10); padding-top: 10px; margin-top: 10px; }
.fcb-sec-title { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; color: #826b4f; margin-bottom: 6px; }
.fcb-sec-body { font-size: 12.5px; line-height: 1.65; color: #362e26; margin: 0; }
.fcb-more { border-top: 1px solid rgba(43, 36, 30, 0.10); padding-top: 9px; margin-top: 10px; }
.fcb-more summary { font-size: 11.5px; font-weight: 600; color: #7e684c; cursor: pointer; list-style: none; display: flex; align-items: center; justify-content: space-between; }
.fcb-more summary::-webkit-details-marker { display: none; }
.fcb-more summary::after { content: '展开 ▾'; font-size: 11px; color: #8c765a; }
.fcb-more[open] summary::after { content: '收起 ▴'; }
.fcb-more-body { display: grid; gap: 8px; padding-top: 8px; }
.fcb-tags { display: flex; flex-wrap: wrap; gap: 5px; }
.fcb-tag {
  font-size: 11.5px; font-weight: 600; color: #3d3227;
  background: rgba(255, 252, 246, 0.90); border: 1px solid rgba(182, 154, 110, 0.45);
  border-radius: 6px; padding: 3px 8px;
}
.fcb-quote {
  margin: 0; padding: 9px 11px; border-radius: 10px; font-size: 12px; line-height: 1.55;
  color: #4a3d2f; background: rgba(43, 36, 30, 0.05); border-left: 3px solid #c09e65;
  font-style: italic;
}
.fcb-spec-line {
  font-size: 11px; color: #766452; font-family: "Cascadia Mono", "Consolas", monospace;
  background: rgba(43, 36, 30, 0.045); padding: 6px 9px; border-radius: 8px;
}

.fcb-dock {
  position: absolute; bottom: 18px; left: 50%; transform: translateX(-50%); z-index: 3;
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center; justify-content: center;
  background: rgba(246, 241, 232, 0.96); border: 1px solid rgba(190, 158, 104, 0.70);
  border-radius: 999px; padding: 6px 10px; box-shadow: 0 10px 28px rgba(14, 10, 6, 0.28);
  max-width: 94vw;
}
.fcb-dock button {
  border: 1px solid rgba(45, 38, 30, 0.14); background: #fffdf8; color: #362e26;
  border-radius: 999px; padding: 6px 12px; font-size: 12px; font-weight: 600; cursor: pointer;
}
.fcb-dock button.on { background: #2b241e; color: #f6f0e4; border-color: #2b241e; }
.fcb-sep { width: 1px; height: 18px; background: rgba(45, 38, 30, 0.16); margin: 0 2px; }

.fcb-stage-status {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
  z-index: 2; pointer-events: none; text-align: center;
  background: rgba(34, 28, 22, 0.78); color: #f5ede0;
  border: 1px solid rgba(198, 164, 106, 0.45); border-radius: 14px;
  padding: 14px 22px; font-size: 13px; display: none;
}
.fcb-stage-status.show { display: block; }

@media (max-width: 1020px) {
  .fcb-drawer { width: 230px; }
  .fcb-card { width: 280px; padding: 13px; }
}
@media (max-width: 720px) {
  .fcb-drawer { top: 62px; bottom: auto; left: 12px; right: 12px; width: auto; height: 180px; }
  .fcb-card { top: auto; bottom: 68px; right: 12px; left: 12px; width: auto; max-height: 30vh; padding: 12px; }
}
`
document.head.appendChild(styleEl)

function isEntryUnlocked(entry) {
  if (!entry) return false
  if (entry.dynamicUnlock === 'mystery') {
    const live = window.floor3d?.castStatus?.()
    if (typeof live?.mysteryUnlocked === 'boolean') return live.mysteryUnlocked
    return !!window.__mysteryUnlocked
  }
  return !!entry.unlocked
}

function getUnlockedTotal() {
  return CAST_ROSTER.filter((c) => isEntryUnlocked(c)).length
}

const unlockedTotal = getUnlockedTotal()
const triggerBtn = document.createElement('button')
triggerBtn.id = 'fleurCastBookBtn'
triggerBtn.type = 'button'
triggerBtn.title = '查看已解锁客户与员工 3D 形象图鉴（含身份、年龄、购买力与消费偏好）'
triggerBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg><span>人物图鉴</span><span class="fcb-count">${unlockedTotal}</span>`
triggerBtn.setAttribute("aria-label","人物图鉴")
document.body.appendChild(triggerBtn)

const overlay = document.createElement('div')
overlay.id = 'fleurCastOverlay'
overlay.innerHTML = `
  <canvas id="fleurCastCanvas"></canvas>
  <div class="fcb-stage-status" id="fcbStageStatus">正在加载 3D 精模与真实步态…</div>
  <div class="fcb-topbar">
    <div class="fcb-brand-pill">FLEUR · 360° 人物图鉴</div>
    <button class="fcb-close" id="fcbQuality" type="button" style="margin-left:auto">切换高清</button>
    <button class="fcb-close" id="fcbCloseBtn" type="button">返回店铺 (ESC)</button>
  </div>
  <aside class="fcb-drawer">
    <input class="fcb-search" id="fcbSearch" type="search" placeholder="搜索姓名 / 身份 / 偏好品类..." />
    <div class="fcb-tabs" id="fcbTabs"></div>
    <div class="fcb-count-bar"><span id="fcbCountTxt">已解锁 ${unlockedTotal} 位</span><span>点击 360° 检视</span></div>
    <div class="fcb-list" id="fcbList"></div>
  </aside>
  <aside class="fcb-card" id="fcbCard"></aside>
  <div class="fcb-dock" id="fcbDock">
    <button data-cam="full" class="on" type="button">全身立姿</button>
    <button data-cam="face" type="button">面容特写</button>
    <button data-cam="outfit" type="button">服装质感</button>
    <button data-cam="back" type="button">背面轮廓</button>
    <span class="fcb-sep"></span>
    <button data-anim="idle" class="on" type="button">站姿</button>
    <button data-anim="walk" type="button">自然步态</button>
    <button data-anim="talk" type="button">交流</button>
    <span class="fcb-sep"></span>
    <button id="fcbSpinBtn" class="on" type="button">缓转: 开</button>
  </div>
`
document.body.appendChild(overlay)

let initialized = false
let isOpen = false
let contextLost = false
let rafId = 0
let lastTs = 0
let renderer, scene, camera, pbr, stageEnv, pivot, charHolder, pipe, pedestal
let activeRig = null
let activeCtrl = null
let activeCharId = CAST_ROSTER[0].id
let activeGroup = 'all'
let searchQuery = ''
let activeAnim = 'idle'
let autoSpin = true
let loadSeq = 0
let modelURL = null
let lightweight = lowMemory
const quality = overlay.querySelector('#fcbQuality')
function updateQuality() {
  quality.textContent = lightweight ? '切换高清' : '切换轻量'
  quality.title = lightweight ? '当前为轻量模型，点击查看高清细节' : '当前为高清模型，点击节省显存'
}
updateQuality()
quality.addEventListener('click', () => {
  lightweight = !lightweight
  updateQuality()
  selectCharacter(activeCharId)
})

let yaw = 0.24
let pitch = 0.06
let dist = 2.65
let targetY = 0.88
let targetX = 0.0

const statusEl = overlay.querySelector('#fcbStageStatus')
const listEl = overlay.querySelector('#fcbList')
const tabsEl = overlay.querySelector('#fcbTabs')
const cardEl = overlay.querySelector('#fcbCard')
const searchEl = overlay.querySelector('#fcbSearch')
const countEl = overlay.querySelector('#fcbCountTxt')

// Render into the space left between the actual panels, including on rotation.
function fitStudio(){
  if(!renderer || !camera || !overlay.classList.contains('open')) return
  const cv=renderer.domElement
  const portrait=innerWidth<=innerHeight
  const bounds=selector=>overlay.querySelector(selector).getBoundingClientRect()
  const drawer=bounds('.fi-master-drawer,.fcb-drawer')
  const card=bounds('.fi-card,.fcb-card')
  const top=portrait ? Math.max(54,drawer.bottom)+6 : 46
  const left=portrait ? 0 : drawer.right
  const width=Math.max(1,portrait ? innerWidth : card.left-left)
  const height=Math.max(1,(portrait ? card.top : innerHeight-54)-top)
  Object.assign(cv.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'})
  renderer.setSize(width,height,false)
  camera.aspect=width/height
  camera.updateProjectionMatrix()
}
async function initStage() {
  if (initialized) return
  initialized = true
  const cv = document.getElementById('fleurCastCanvas')
  renderer = new T.WebGLRenderer({ canvas: cv, antialias: !lowMemory, alpha: true, powerPreference: lowMemory ? 'default' : 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowMemory ? 1.15 : 1.85))
  renderer.setSize(window.innerWidth, window.innerHeight, false)
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.96
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap

  pbr = initParisianPBR(renderer, { lowMemory })
  stageEnv = buildParisianStudioEnv(renderer)
  scene = new T.Scene()
  scene.environment = stageEnv
  scene.environmentIntensity = 0.68
  camera = new T.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.05, 30)

  cv.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    contextLost = true
    cancelAnimationFrame(rafId)
  }, false)
  cv.addEventListener('webglcontextrestored', () => {
    contextLost = false
    guardRestoredContext(renderer)
    renderer.resetState()
    try { stageEnv = buildParisianStudioEnv(renderer); scene.environment = stageEnv } catch {}
    scene.traverse(o => {
      if (o.isSkinnedMesh && o.skeleton?.boneTexture) o.skeleton.boneTexture.needsUpdate = true
      const ms = Array.isArray(o.material) ? o.material : [o.material]
      for (const m of ms) {
        if (!m) continue
        for (const v of Object.values(m)) if (v?.isTexture) v.needsUpdate = true
        m.needsUpdate = true
      }
    })
    if (isOpen) {
      lastTs = 0
      rafId = requestAnimationFrame(animate)
    }
  }, false)

  // Unified Parisian Boutique 3-Point Sunlit Studio Lighting (identical warmth & contrast to 1F store!)
  scene.add(new T.HemisphereLight(0xfffbf4, 0x9c8e7a, 0.72))
  const key = new T.DirectionalLight(0xfff5e6, 1.95)
  key.position.set(-2.6, 4.4, 3.6)
  key.castShadow = true
  key.shadow.mapSize.set(lowMemory ? 512 : 1024, lowMemory ? 512 : 1024)
  Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.6, bottom: -1.6, near: 0.5, far: 14 })
  key.shadow.bias = -0.00025
  key.shadow.normalBias = 0.018
  key.shadow.radius = 3.0
  scene.add(key)

  const rim = new T.DirectionalLight(0xffe6c2, 0.75)
  rim.position.set(2.8, 2.8, -2.6)
  scene.add(rim)
  const fill = new T.DirectionalLight(0xedf2fa, 0.34)
  fill.position.set(2.2, 2.0, 2.6)
  scene.add(fill)

  pivot = new T.Group()
  scene.add(pivot)

  // Sculpted Parisian Oak & Brushed-Brass Turntable Pedestal (receives real character shadow!)
  pedestal = new T.Group()
  const baseGeo = new T.CylinderGeometry(0.84, 0.88, 0.08, 64)
  const baseMat = new T.MeshStandardMaterial({
    map: pbr.MAT.calMaps.hbAlbedo,
    normalMap: pbr.MAT.calMaps.hbNorm,
    roughnessMap: pbr.MAT.calMaps.hbRough,
    color: '#ede5d8',
    roughness: 0.85,
    metalness: 0.04,
    envMapIntensity: 0.65,
  })
  const baseMesh = new T.Mesh(baseGeo, baseMat)
  baseMesh.position.y = -0.04
  baseMesh.receiveShadow = true
  pedestal.add(baseMesh)

  const brassRim = new T.Mesh(
    new T.TorusGeometry(0.845, 0.014, 14, 72),
    new T.MeshStandardMaterial({ color: '#c8a567', roughness: 0.28, metalness: 0.86, envMapIntensity: 1.1 })
  )
  brassRim.rotation.x = Math.PI / 2
  brassRim.position.y = -0.004
  pedestal.add(brassRim)

  const shadowCatcher = new T.Mesh(
    new T.CircleGeometry(0.83, 64),
    new T.ShadowMaterial({ opacity: 0.30 })
  )
  shadowCatcher.rotation.x = -Math.PI / 2
  shadowCatcher.position.y = 0.002
  shadowCatcher.receiveShadow = true
  pedestal.add(shadowCatcher)
  pivot.add(pedestal)

  charHolder = new T.Group()
  pivot.add(charHolder)

  pipe = new RealCharacterPipeline({ textureLimit: lowMemory ? 512 : 0 })
  await Promise.all([
    pipe.registerSharedMotionPack(new URL('./assets/animations/idle.glb?v=sym2', import.meta.url).href, { idle: '*' }),
    pipe.registerSharedMotionPack(new URL('./assets/animations/walk_female.glb?v=sym2', import.meta.url).href, { walk: '*', walk_female: '*' }),
    pipe.registerSharedMotionPack(new URL('./assets/animations/walk_male.glb?v=sym2', import.meta.url).href, { walk_male: '*' }),
    pipe.registerSharedMotionPack(new URL('./assets/animations/talk.glb?v=sym2', import.meta.url).href, { talk: '*' }),
    pipe.registerSharedMotionPack(new URL('./assets/animations/browse.glb?v=sym2', import.meta.url).href, { browse: '*' }),
  ]).catch((e) => console.warn('CastBook animation preload warning:', e))

  // Pointer drag orbit + wheel zoom
  let dragging = false, lx = 0, ly = 0
  cv.addEventListener('pointerdown', (e) => {
    dragging = true
    lx = e.clientX
    ly = e.clientY
    cv.setPointerCapture(e.pointerId)
  })
  cv.addEventListener('pointermove', (e) => {
    if (!dragging) return
    yaw += (e.clientX - lx) * 0.011
    pitch = T.MathUtils.clamp(pitch + (e.clientY - ly) * 0.007, -0.35, 0.58)
    lx = e.clientX
    ly = e.clientY
  })
  cv.addEventListener('pointerup', () => { dragging = false })
  cv.addEventListener('pointercancel', () => { dragging = false })
  cv.addEventListener('wheel', (e) => {
    e.preventDefault()
    dist = T.MathUtils.clamp(dist + e.deltaY * 0.0018, 0.85, 4.2)
  }, { passive: false })

  window.addEventListener('resize', fitStudio)
  const observer=new ResizeObserver(fitStudio)
  overlay.querySelectorAll('.fi-master-drawer,.fi-card,.fcb-drawer,.fcb-card').forEach(el=>observer.observe(el))
}

function getLiveStatus() {
  return window.floor3d?.castStatus?.() || { day: 1, floor: 1, activeSkins: [] }
}

function isInStoreNow(entry, live) {
  if (!isEntryUnlocked(entry)) return false
  const set = new Set(live.activeSkins || [])
  return entry.skinKeys.some((k) => set.has(k))
}

function renderTabs() {
  const counts = {
    all: CAST_ROSTER.length,
    woman: CAST_ROSTER.filter((c) => c.group === 'woman').length,
    man: CAST_ROSTER.filter((c) => c.group === 'man').length,
    kid: CAST_ROSTER.filter((c) => c.group === 'kid').length,
    staff: CAST_ROSTER.filter((c) => c.group === 'staff').length,
    locked: CAST_ROSTER.filter((c) => !isEntryUnlocked(c)).length,
  }
  const defs = [
    ['all', `全部 ${counts.all}`],
    ['woman', `女客 ${counts.woman}`],
    ['man', `男客 ${counts.man}`],
    ['kid', `萌娃 ${counts.kid}`],
    ['staff', `员工 ${counts.staff}`],
    ['locked', `待解锁 ${counts.locked}`],
  ]
  const cntBadge = triggerBtn.querySelector('.fcb-count')
  if (cntBadge) cntBadge.textContent = String(getUnlockedTotal())
  tabsEl.innerHTML = defs
    .map(([k, label]) => `<button type="button" data-g="${k}" class="${activeGroup === k ? 'on' : ''}">${label}</button>`)
    .join('')
  tabsEl.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeGroup = btn.dataset.g
      renderTabs()
      renderList()
    })
  })
}

function filteredCast() {
  const q = searchQuery.trim().toLowerCase()
  return CAST_ROSTER.filter((c) => {
    if (activeGroup === 'locked' && isEntryUnlocked(c)) return false
    if (activeGroup !== 'all' && activeGroup !== 'locked' && c.group !== activeGroup) return false
    if (!q) return true
    const hay = `${c.name} ${c.identity} ${c.ageRange} ${c.powerLabel} ${c.preferences.join(' ')} ${c.outfitDesc}`.toLowerCase()
    return hay.includes(q)
  })
}

function renderList() {
  const live = getLiveStatus()
  const items = filteredCast()
  const unlockedShown = items.filter((c) => isEntryUnlocked(c)).length
  countEl.textContent = `当前筛选 ${items.length} 位 · 已解锁 ${unlockedShown} 位`
  listEl.innerHTML = items.map((c) => {
    const unlocked = isEntryUnlocked(c)
    const inStore = isInStoreNow(c, live)
    const badge = !unlocked
      ? `<span class="fcb-badge lock">${c.dynamicUnlock ? '剧情解锁' : '待解锁'}</span>`
      : inStore
        ? '<span class="fcb-badge live">正在店内</span>'
        : '<span class="fcb-badge">已解锁</span>'
    const stars = '★'.repeat(c.powerStars) + '☆'.repeat(5 - c.powerStars)
    return `
      <button type="button" class="fcb-row ${c.id === activeCharId ? 'on' : ''} ${unlocked ? '' : 'locked'}" data-id="${c.id}">
        <div class="fcb-row-top">
          <span class="fcb-dot" style="background:${c.accent}"></span>
          <span class="fcb-name">${c.name} · ${c.groupLabel}</span>
          ${badge}
        </div>
        <div class="fcb-row-sub">
          <span>${c.ageRange}</span>
          <span class="fcb-stars">${stars}</span>
        </div>
      </button>
    `
  }).join('')

  listEl.querySelectorAll('.fcb-row').forEach((btn) => {
    btn.addEventListener('click', () => selectCharacter(btn.dataset.id))
  })
}

function renderCard(entry, stats = null) {
  const live = getLiveStatus()
  const unlocked = isEntryUnlocked(entry)
  const inStore = isInStoreNow(entry, live)
  const stars = '★'.repeat(entry.powerStars) + '☆'.repeat(5 - entry.powerStars)
  const stateLabel = !unlocked
    ? `<i class="statusDot muted"></i>${entry.dynamicUnlock ? '店铺升至 Lv.3 或剧情第 2 章解锁' : '待导入精模解锁'}`
    : inStore
      ? '<i class="statusDot"></i>已解锁 · 当前正在店内活动'
      : '<i class="statusDot gold"></i>已解锁 · 随时到店光临'
  const specTxt = stats
    ? `实景 3D 精模 · ${stats.tris.toLocaleString()} 三角面 · ${stats.boneCount} 根骨骼 · VRAM ~${stats.vramMB} MB`
    : unlocked
      ? '正在读取 3D 精模与骨骼数据…'
      : (entry.dynamicUnlock ? '高精 3D 资产已就绪 · 达成店铺升级或剧情条件后解封检视' : '设定图已归档 · 待导入外部高精 GLB')

  cardEl.innerHTML = `
    <div class="fcb-kicker">
      <span>${entry.groupLabel}档案 · ${unlocked ? 'LIVE 3D' : (entry.dynamicUnlock ? 'MYSTERY LOCK' : 'COMING SOON')}</span>
      <span>${entry.heightM.toFixed(2)} m</span>
    </div>
    <h2 class="fcb-title">${entry.name}</h2>
    <div class="fcb-identity">${entry.identity}</div>

    <div class="fcb-metrics">
      <div class="fcb-metric">
        <div class="fcb-metric-k">年龄区间</div>
        <div class="fcb-metric-v">${entry.ageRange}</div>
        <div class="fcb-metric-sub">${entry.groupLabel}客层</div>
      </div>
      <div class="fcb-metric">
        <div class="fcb-metric-k">购买力评级</div>
        <div class="fcb-metric-v" style="color:#a4721d">${stars}</div>
        <div class="fcb-metric-sub">${entry.powerLabel}</div>
      </div>
      <div class="fcb-metric">
        <div class="fcb-metric-k">客单预算 / 专长</div>
        <div class="fcb-metric-v">${entry.budgetRange}</div>
      </div>
      <div class="fcb-metric">
        <div class="fcb-metric-k">解锁与到店状态</div>
        <div class="fcb-metric-v">${stateLabel}</div>
      </div>
    </div>

    <div class="fcb-sec">
      <div class="fcb-sec-title">核心购买偏好</div>
      <div class="fcb-tags">
        ${entry.preferences.map((p) => `<span class="fcb-tag">${p}</span>`).join('')}
      </div>
    </div>

    <div class="fcb-sec">
      <div class="fcb-sec-title">面料与常逛楼层</div>
      <p class="fcb-sec-body"><strong>偏好面料：</strong>${entry.fabricPrefs}<br/><strong>活跃区域：</strong>${entry.floors}</p>
    </div>

    <details class="fcb-more">
      <summary>穿搭特征与人物语录</summary>
      <div class="fcb-more-body">
        <p class="fcb-sec-body">${entry.bodyBuild}。${entry.outfitDesc}</p>
        <blockquote class="fcb-quote">${entry.quote}</blockquote>
      </div>
    </details>
  `
}

function setCameraPreset(mode, entry) {
  const h = entry?.heightM || 1.68
  if (mode === 'face') {
    dist = h < 1.4 ? 0.92 : 1.05
    targetY = h * 0.86
    pitch = 0.04
    yaw = 0.08
    autoSpin = false
    updateSpinBtn()
  } else if (mode === 'outfit') {
    dist = h < 1.4 ? 1.45 : 1.72
    targetY = h * 0.56
    pitch = 0.08
  } else if (mode === 'back') {
    dist = Math.max(2.35, h * 1.92)
    targetY = h * 0.49
    yaw = Math.PI + 0.16
    pitch = 0.06
    autoSpin = false
    updateSpinBtn()
  } else {
    dist = Math.max(2.35, h * 1.92)
    targetY = h * 0.49
    yaw = -0.28
    pitch = 0.05
  }
}

function updateSpinBtn() {
  const btn = overlay.querySelector('#fcbSpinBtn')
  if (!btn) return
  btn.textContent = `缓转: ${autoSpin ? '开' : '关'}`
  btn.classList.toggle('on', autoSpin)
}

function clearCurrentModel() {
  if (activeRig?.root) {
    charHolder.remove(activeRig.root)
    disposeCharacterRig(activeRig.root)
  }
  activeRig = null
  activeCtrl = null
  if (modelURL) pipe.releaseModel(modelURL)
  modelURL = null
  renderer?.renderLists.dispose()
}

async function selectCharacter(id) {
  if (!isOpen) return
  const entry = CAST_ROSTER.find((c) => c.id === id) || CAST_ROSTER[0]
  activeCharId = entry.id
  renderList()
  renderCard(entry, null)
  setCameraPreset('full', entry)
  overlay.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('on', b.dataset.cam === 'full'))

  const seq = ++loadSeq
  clearCurrentModel()

  if (!isEntryUnlocked(entry) || !entry.model) {
    statusEl.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:5px"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg><strong>${entry.name}</strong><br/><span style="font-size:12px;opacity:.85">${entry.unlockNote}</span>`
    statusEl.classList.add('show')
    return
  }

  statusEl.textContent = `正在加载 ${entry.name} 3D 精模…`
  statusEl.classList.add('show')

  try {
    const file = lightweight ? entry.model.replace('_lod0.glb', '_lod1.glb') : entry.model
    const url = new URL(file + "?v=35", import.meta.url).href
    modelURL = url
    const gltf = await pipe.loadRawGLB(url)
    if (!isOpen || seq !== loadSeq) return
    const rig = pipe.buildRigInstance(gltf, {
      tier: 'hero',
      targetHeightM: entry.heightM,
      materialPreset: 'atelier_eb',
      role: entry.identity,
    })
    if (entry.walkClip === 'walk_male' && rig.actions.walk_male) {
      rig.actions.walk = rig.actions.walk_male
    }
    charHolder.add(rig.root)
    activeRig = rig
    activeCtrl = new RealCharacterController(rig)
    activeCtrl.play(activeAnim, 0)
    statusEl.classList.remove('show')
    renderCard(entry, { ...rig.stats, boneCount: rig.boneCount })
  } catch (err) {
    console.warn('CastBook load failed:', entry.id, err)
    if (seq === loadSeq) {
      statusEl.textContent = `加载失败：${entry.name}`
    }
  }
}

function animate(ts) {
  if (!isOpen || contextLost) return
  rafId = requestAnimationFrame(animate)
  const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016
  lastTs = ts
  if (autoSpin) yaw += dt * 0.34
  if (activeCtrl) activeCtrl.update(dt, null)
  if (pivot) pivot.rotation.y = yaw

  const cp = Math.cos(pitch)
  const sp = Math.sin(pitch)
  // Slight left-bias offset when desktop side panels are wide so character sits visually centered
  const cxOffset = window.innerWidth > 960 ? 0.06 : 0
  camera.position.set(cxOffset, targetY + sp * dist, cp * dist)
  camera.lookAt(targetX, targetY, 0)
  renderer.render(scene, camera)
}

async function openCastBook(initialId = null) {
  if (isOpen) return
  await initStage()
  requestAnimationFrame(fitStudio)
  isOpen = true
  lastTs = 0
  overlay.classList.add('open')
  renderTabs()
  renderList()
  rafId = requestAnimationFrame(animate)
  await selectCharacter(initialId || activeCharId)
}

function closeCastBook() {
  if (!isOpen) return
  isOpen = false
  ++loadSeq
  cancelAnimationFrame(rafId)
  clearCurrentModel()
  if (lowMemory && renderer) renderer.setSize(1, 1, false)
  overlay.classList.remove('open')
}

// Wire controls
triggerBtn.addEventListener('click', () => openCastBook())
overlay.querySelector('#fcbCloseBtn').addEventListener('click', closeCastBook)
searchEl.addEventListener('input', () => {
  searchQuery = searchEl.value
  renderList()
})
overlay.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    overlay.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('on', b === btn))
    const entry = CAST_ROSTER.find((c) => c.id === activeCharId)
    setCameraPreset(btn.dataset.cam, entry)
  })
})
overlay.querySelectorAll('[data-anim]').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeAnim = btn.dataset.anim
    overlay.querySelectorAll('[data-anim]').forEach((b) => b.classList.toggle('on', b === btn))
    if (activeCtrl) activeCtrl.play(activeAnim, 0.22)
  })
})
overlay.querySelector('#fcbSpinBtn').addEventListener('click', () => {
  autoSpin = !autoSpin
  updateSpinBtn()
})

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isOpen) {
    e.preventDefault()
    closeCastBook()
    return
  }
  const tag = (document.activeElement?.tagName || '').toLowerCase()
  if (tag === 'input' || tag === 'textarea' || document.querySelector('dialog[open]')) return
  if ((e.key === 'c' || e.key === 'C') && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (document.body.classList.contains('editing') || document.body.classList.contains('working')) return
    if (document.getElementById('fleurInspectOverlay')?.classList.contains('open')) return
    e.preventDefault()
    isOpen ? closeCastBook() : openCastBook()
  }
})

window.fleurCastBook = {
  open: openCastBook,
  close: closeCastBook,
  select: selectCharacter,
  getRoster: () => CAST_ROSTER,
  isUnlocked: (id) => isEntryUnlocked(CAST_ROSTER.find((c) => c.id === id)),
  refreshCount: () => {
    const cntBadge = triggerBtn.querySelector('.fcb-count')
    if (cntBadge) cntBadge.textContent = String(getUnlockedTotal())
  },
  memory: () => renderer ? {
    ...renderer.info.memory,
    cachedModels: [...(pipe?.cache.keys() || [])].filter((u) => !u.includes('/animations/')).length,
    lightweight,
  } : null,
}
