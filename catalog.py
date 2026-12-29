# Shared deterministic V1.5 PRD fashion catalog (Single Source of Truth -> synced to public/catalog.js):
# - 280 curated PRD SKUs across 5 departments (80 Women, 72 Men, 60 Kids, 50 Accessories/Bags/Shoes, 18 Jewelry)
# - 60 3D Fixtures mapped to all 7 PRD fixture categories with real device codes & capacity rules
# - 15 PRD Wholesalers (W01-W14 + W23) with MOQ, instant vs next-day pricing & special supply chains
# - 6 Floor Zones (B1 Basement + Women/Men/Kids/Accessories/Jewelry, up to 9 floors total)
# - 30 Floor Blueprints (5 distinct layout/orientation/decor-locked presets per zone)
# - 10 Interior Decor Themes, 6 Staff Roles, 6 VIP Commissions

DEPTS = [
    dict(id=0, key='women', name='女装区', short='女装', floor=1, accent='#d9788e'),
    dict(id=1, key='men', name='男装区', short='男装', floor=2, accent='#426780'),
    dict(id=2, key='kids', name='童装区', short='童装', floor=3, accent='#e8a54b'),
    dict(id=3, key='acc', name='服饰鞋包', short='饰包鞋', floor=4, accent='#9f78b8'),
    dict(id=4, key='jewelry', name='珠宝首饰', short='珠宝', floor=5, accent='#d4a644'),
]

BASE_SIX = [
    dict(id=0, code='F01', dept=0, kind=0, name='桃花短衫', maker='棉禾制衣', cost=34, price=68, lvl=1, color='#d77d68', pattern=0, sub='上衣', season='春夏', scene='日常/通勤', rackId='RACK_WALL_FRONT_01', capRule='6件/杆', wholesaler='W01'),
    dict(id=1, code='F02', dept=0, kind=1, name='青黛半裙', maker='青黛织造', cost=51, price=88, lvl=1, color='#58839b', pattern=1, sub='半裙', season='春夏秋', scene='通勤/学院', rackId='RACK_WALL_SIDE_01', capRule='6件/杆', wholesaler='W01'),
    dict(id=2, code='F03', dept=0, kind=2, name='杏色旗袍', maker='锦绣坊', cost=60, price=118, lvl=2, color='#bf804c', pattern=2, sub='旗袍', season='春夏秋', scene='宴会/国风', rackId='RACK_QIPAO_01', capRule='6件/杆', wholesaler='W05'),
    dict(id=3, code='F04', dept=0, kind=3, name='云纱长裙', maker='云锦织社', cost=69, price=142, lvl=2, color='#c999a8', pattern=1, sub='长裙', season='春夏', scene='约会/宴会', rackId='RACK_LONG_DRESS_01', capRule='4-6件/杆', wholesaler='W05'),
    dict(id=4, code='F05', dept=1, kind=4, name='墨竹风衣', maker='竹影工坊', cost=76, price=168, lvl=3, color='#335147', pattern=0, sub='外套', season='春秋', scene='通勤/商务', rackId='RACK_LONG_DRESS_01', capRule='4-6件/杆', wholesaler='W07'),
    dict(id=5, code='F06', dept=0, kind=5, name='月白汉裳', maker='兰亭霓裳', cost=88, price=208, lvl=4, color='#a9c1c7', pattern=3, sub='国风', season='春夏秋', scene='节日/新中式', rackId='RACK_QIPAO_01', capRule='6件/杆', wholesaler='W23'),
]

# 15 Curated PRD Wholesalers (W01-W14 + W23 = 62.5% of W01-W24)
WHOLESALERS = [
    dict(id='W01', name='花间基础女装批发', tier='P0 基础综合', lvl=1, signCost=0, moq=3, nextDayRate=0.82, cats='女装T恤/衬衫/半裙/裤装/基础针织', perk='即时原价 / 次日82折 · 起订3件', special=''),
    dict(id='W02', name='基础男装批发', tier='P0 基础综合', lvl=1, signCost=0, moq=3, nextDayRate=0.82, cats='男装T恤/Polo/衬衫/休闲裤/西裤', perk='即时原价 / 次日82折 · 起订3件', special=''),
    dict(id='W03', name='童装基础批发', tier='P0 基础综合', lvl=1, signCost=0, moq=2, nextDayRate=0.85, cats='童装T恤/Polo/衬衫/裤装/半裙/基础套装', perk='小起订2件 · 交期短 · 安全面料标签', special=''),
    dict(id='W04', name='休闲针织牛仔批发', tier='P1 品类专营', lvl=2, signCost=180, moq=3, nextDayRate=0.80, cats='卫衣/针织衫/毛衣/牛仔裤/牛仔外套', perk='中价 · 次日8折 · 针织牛仔全覆盖', special=''),
    dict(id='W05', name='礼服旗袍新中式批发', tier='P1 品类专营', lvl=3, signCost=320, moq=2, nextDayRate=0.84, cats='礼服/旗袍/汉服改良/新中式/燕尾服', perk='高客单高毛利 · 限量面料 · 适配礼服挂架', special=''),
    dict(id='W06', name='服饰装饰综合批发', tier='P1 品类专营', lvl=2, signCost=200, moq=2, nextDayRate=0.80, cats='帽子/丝巾/腰带/领带/手套/袜子/发饰/眼镜', perk='小件多SKU · 低起订 · 高毛利连带加购', special=''),
    dict(id='W07', name='外套大衣羽绒批发', tier='P1 品类专营', lvl=2, signCost=240, moq=4, nextDayRate=0.78, cats='风衣/大衣/羽绒服/棉服/夹克/冲锋衣', perk='季节大单 · 次日78折 · 起订4件', special=''),
    dict(id='W08', name='内衣家居批发', tier='P1 品类专营', lvl=2, signCost=180, moq=3, nextDayRate=0.82, cats='内衣/内裤/睡衣/家居服/保暖内衣/浴袍', perk='低起订 · 复购率高 · 适配格子柜陈列', special=''),
    dict(id='W09', name='包袋批发', tier='P1 拆分类', lvl=3, signCost=280, moq=2, nextDayRate=0.82, cats='手提包/斜挎包/托特包/双肩包/链条包/钱包', perk='中高客单 · 轻奢皮具 · 适配包架与玻璃柜', special=''),
    dict(id='W10', name='鞋履批发', tier='P1 拆分类', lvl=3, signCost=260, moq=2, nextDayRate=0.82, cats='高跟鞋/平底鞋/乐福鞋/短靴/运动鞋/绣花鞋', perk='搭配试鞋凳高转化 · 适配多层鞋架', special=''),
    dict(id='W11', name='珠宝配饰批发', tier='P1 拆分类', lvl=3, signCost=360, moq=2, nextDayRate=0.85, cats='锁骨链/珍珠项链/耳饰/手镯/戒指/胸针/玉佩/手表', perk='小件超高毛利 · 防盗首饰柜展示', special=''),
    dict(id='W12', name='面料辅料批发', tier='P1 设计供应链', lvl=1, signCost=160, moq=1, nextDayRate=0.85, cats='高支真丝卷/精纺羊毛/苏绣花边/牛角扣/纸样', perk='按卷采买面料 · 原创设计复产加量+4件', special='fabric'),
    dict(id='W13', name='尾货清仓批发', tier='P1 特殊货源', lvl=3, signCost=220, moq=1, nextDayRate=0.55, cats='随机爆款/断码过季特惠盲盒批次', perk='55折超低进价 · 一键采买随机清仓爆款箱', special='clearance'),
    dict(id='W14', name='高端设计师/买手', tier='P1 高端买手', lvl=4, signCost=480, moq=2, nextDayRate=0.86, cats='小香风高定/晚礼服/轻婚纱/羊绒大衣/袖扣礼服', perk='限量设计师款 · 高客单与口碑加速', special='designer'),
    dict(id='W23', name='新中式专营', tier='P2 文化专营', lvl=4, signCost=420, moq=2, nextDayRate=0.84, cats='马面裙/汉服/盘扣唐装/中山装/发簪/玉佩/绣花鞋', perk='国风文化主题专供 · 限量提花面料', special='guofeng'),
]

# Curated PRD SKUs (tuple: code, name, sub, kind, cost, price, lvl, season, scene, rackId, capRule, wholesaler)
_WOMEN_PRD = [
    # 表1 上装 T恤/背心/打底 (10/18)
    ('U01','圆领短袖T恤','T恤',0,26,56,1,'春夏','日常','RACK_WALL_FRONT_01','6件/杆','W01'),
    ('U02','V领短袖T恤','T恤',0,28,58,1,'春夏','通勤','RACK_WALL_FRONT_01','6件/杆','W01'),
    ('U03','方领短袖T恤','T恤',0,30,62,1,'夏','约会','RACK_ISLAND_DOUBLE_01','6件/面','W01'),
    ('U05','印花短袖T恤','T恤',0,32,66,1,'夏','年轻','RACK_ISLAND_DOUBLE_01','6件/面×2','W01'),
    ('U08','短款露脐T恤','T恤',0,30,64,1,'夏','甜酷','TABLE_FOLDED_01','1-3件/台','W01'),
    ('U09','长袖打底T恤','打底',0,32,68,1,'秋冬','内搭','SHELF_WALL_SINGLE_01','4件/层','W01'),
    ('U11','高领修身打底衫','打底',0,36,74,1,'秋冬','内搭','SHELF_WALL_SINGLE_01','4件/层','W01'),
    ('U12','吊带背心','背心',0,28,60,1,'夏','约会内搭','RACK_ISLAND_DOUBLE_01','6件/面','W01'),
    ('U15','抹胸上衣','背心',0,42,88,2,'夏','宴会','CABINET_GLASS_LOW_01','4件/层','W01'),
    ('U17','假两件打底衫','打底',0,40,82,2,'春秋','日常','RACK_WALL_FRONT_01','6件/杆','W01'),
    # 表2 上装 衬衫/罩衫 (10/16)
    ('U19','基础白衬衫','衬衫',0,42,86,1,'四季','通勤','RACK_WALL_FRONT_01','6件/杆','W01'),
    ('U21','条纹衬衫','衬衫',0,44,90,1,'春夏秋','通勤','RACK_WALL_FRONT_01','6件/杆','W01'),
    ('U23','牛仔衬衫','衬衫',0,48,98,2,'春秋','休闲','RACK_ISLAND_DOUBLE_01','6件/面×2','W04'),
    ('U24','雪纺衬衫','衬衫',0,46,94,2,'春夏','通勤','RACK_WALL_FRONT_01','6件/杆','W01'),
    ('U25','真丝质感衬衫','衬衫',0,78,158,3,'春夏','轻奢','CABINET_GLASS_TALL_01','4件/层','W14'),
    ('U26','泡泡袖衬衫','衬衫',0,46,96,2,'春夏','约会','RACK_WALL_FRONT_01','6件/杆','W01'),
    ('U28','法式方领衬衫','衬衫',0,52,108,2,'春夏','法式','RACK_ISLAND_DOUBLE_01','6件/面×2','W01'),
    ('U33','缎面衬衫','衬衫',0,68,138,3,'春秋','轻奢','CABINET_GLASS_TALL_01','4件/层','W14'),
    ('U34','刺绣衬衫','衬衫',0,62,126,3,'春夏','新中式','RACK_WALL_FRONT_01','6件/杆','W23'),
    ('U36','立领新中式衬衫','衬衫',0,66,134,3,'春夏秋','新中式','RACK_QIPAO_01','6件/杆','W23'),
    # 表3 针织/毛衣/卫衣/西装 (16/31)
    ('U37','圆领针织衫','针织',0,44,90,1,'春秋冬','日常','SHELF_WALL_SINGLE_01','4件/层','W04'),
    ('U40','高领毛衣','毛衣',0,58,118,2,'冬','保暖','SHELF_WALL_DOUBLE_01','4件/层×2','W04'),
    ('U41','短款针织开衫','针织',0,50,102,2,'春秋','日常','RACK_WALL_FRONT_01','6件/杆','W04'),
    ('U43','马海毛毛衣','毛衣',0,68,138,3,'秋冬','约会','CABINET_GLASS_TALL_01','4件/层','W04'),
    ('U45','羊绒质感毛衣','毛衣',0,96,196,4,'冬','轻奢','CABINET_GLASS_TALL_01','4件/层','W14'),
    ('U48','针织POLO衫','针织',0,48,98,2,'春秋','通勤','RACK_WALL_FRONT_01','6件/杆','W04'),
    ('U50','一字肩毛衣','毛衣',0,56,114,2,'秋冬','约会','RACK_ISLAND_DOUBLE_01','6件/面','W04'),
    ('U53','连帽卫衣','卫衣',0,52,106,2,'春秋','休闲','RACK_ISLAND_DOUBLE_01','6件/面×2','W04'),
    ('U55','短款卫衣','卫衣',0,48,98,2,'春秋','年轻','RACK_ISLAND_DOUBLE_01','6件/面','W04'),
    ('U57','oversize卫衣','卫衣',0,56,114,2,'春秋','街头','RACK_GANTRY_DOUBLE_01','6件/杆','W04'),
    ('U59','单排扣西装上衣','西装',4,86,174,3,'春秋','通勤','RACK_WALL_FRONT_01','6件/杆','W07'),
    ('U60','双排扣西装上衣','西装',4,94,188,3,'秋冬','通勤','RACK_WALL_FRONT_01','6件/杆','W07'),
    ('U63','小香风外套','外套',4,118,238,4,'春秋','轻奢','CABINET_GLASS_TALL_01','4件/层','W14'),
    ('U64','西装马甲','马甲',0,54,110,2,'春秋','通勤','RACK_WALL_FRONT_01','6件/杆','W01'),
    ('U66','牛仔马甲','马甲',0,52,106,2,'春秋','街头','RACK_ISLAND_DOUBLE_01','6件/面×2','W04'),
    ('U67','新中式盘扣上衣','国风',5,74,148,3,'春夏秋','新中式','RACK_QIPAO_01','6件/杆','W23'),
    # 表4 半裙 (10/18)
    ('D01','A字半裙','半裙',1,44,88,1,'春夏秋','通勤','RACK_WALL_FRONT_01','6件/杆','W01'),
    ('D02','百褶半裙','半裙',1,46,92,1,'春夏秋','学院','RACK_ISLAND_DOUBLE_01','6件/面×2','W01'),
    ('D03','包臀半裙','半裙',1,48,96,2,'春秋','通勤','RACK_WALL_FRONT_01','6件/杆','W01'),
    ('D04','法式伞裙','半裙',1,56,112,2,'春夏','法式','RACK_WALL_FRONT_01','6件/杆','W01'),
    ('D05','牛仔半裙','半裙',1,48,96,2,'春夏','街头','RACK_ISLAND_DOUBLE_01','6件/面×2','W04'),
    ('D06','仙气纱裙','半裙',1,62,126,2,'春夏','约会宴会','CABINET_GLASS_LOW_01','4件/层','W05'),
    ('D08','鱼尾半裙','半裙',1,64,130,3,'春秋','宴会','CABINET_GLASS_TALL_01','4件/层','W05'),
    ('D10','酷感皮半裙','半裙',1,66,134,3,'秋冬','街头','RACK_ISLAND_DOUBLE_01','6件/面×2','W04'),
    ('D13','甜美蛋糕裙','半裙',1,54,110,2,'春夏','甜美','TABLE_FOLDED_01','1-3件/台','W01'),
    ('D15','非遗马面裙','半裙',1,88,178,4,'春夏秋','新中式','RACK_QIPAO_01','6件/杆','W23'),
    # 表5 裤装/连体 (10/19)
    ('D19','垂感阔腿裤','裤装',1,54,108,1,'四季','通勤','RACK_PANTS_PULLOUT_01','6-10件/架','W01'),
    ('D20','直筒西装裤','裤装',1,58,118,2,'四季','通勤','RACK_PANTS_PULLOUT_01','6-10件/架','W01'),
    ('D21','九分烟管裤','裤装',1,56,114,2,'四季','通勤','RACK_PANTS_PULLOUT_01','6-10件/架','W01'),
    ('D22','微喇牛仔裤','裤装',1,58,118,2,'春秋','约会','RACK_PANTS_MULTI_01','12-18件/架','W04'),
    ('D23','直筒牛仔裤','裤装',1,54,110,1,'四季','休闲','RACK_PANTS_MULTI_01','12-18件/架','W04'),
    ('D25','牛仔短裤','裤装',1,38,78,1,'夏','休闲','SHELF_WALL_SINGLE_01','4件/层','W04'),
    ('D27','街头工装裤','裤装',1,60,122,2,'春秋','街头','RACK_PANTS_MULTI_01','12-18件/架','W04'),
    ('D32','亚麻休闲裤','裤装',1,52,106,2,'春夏','度假','RACK_PANTS_PULLOUT_01','6-10件/架','W01'),
    ('D34','塑形瑜伽裤','裤装',1,46,94,2,'四季','运动','SHELF_DRAWER_01','4件/层','W08'),
    ('D35','连体阔腿裤','连体',3,74,148,3,'春夏秋','通勤','RACK_WALL_FRONT_01','6件/杆','W01'),
    # 表6 连衣裙/礼服/旗袍 (10/22)
    ('L01','吊带连衣裙','连衣裙',3,58,118,1,'夏','约会','RACK_ISLAND_DOUBLE_01','6件/面×2','W01'),
    ('L04','法式茶歇裙','连衣裙',3,68,138,2,'春夏','法式','RACK_ISLAND_DOUBLE_01','6件/面×2','W01'),
    ('L05','高定小黑裙','礼服',3,98,198,3,'四季','宴会约会','CABINET_GLASS_TALL_01','4件/层','W14'),
    ('L06','碎花连衣裙','连衣裙',3,56,114,1,'春夏','日常','RACK_WALL_FRONT_01','6件/杆','W01'),
    ('L10','鱼尾礼服裙','礼服',3,132,268,4,'春秋','宴会','RACK_LONG_DRESS_01','4-6件/杆','W05'),
    ('L11','抹胸晚礼服','礼服',3,148,298,4,'四季','宴会','RACK_LONG_DRESS_01','4-6件/杆','W14'),
    ('L12','缎面长礼服','礼服',3,142,286,4,'四季','婚礼宴会','RACK_LONG_DRESS_01','4-6件/杆','W05'),
    ('L13','苏绣中式旗袍','旗袍',2,108,218,3,'春夏秋','宴会','RACK_QIPAO_01','6件/杆','W05'),
    ('L16','汉服改良连衣裙','国风',5,94,188,3,'春夏秋','节日','RACK_LONG_DRESS_01','4-6件/杆','W23'),
    ('L17','轻婚纱出门纱','礼服',3,176,356,5,'四季','婚礼','RACK_LONG_DRESS_01','4-6件/杆','W14'),
    # 表7 外套/大衣/夹克 (6/18)
    ('O01','长款风衣','外套',4,96,194,2,'春秋','通勤','RACK_WALL_FRONT_01','6件/杆','W07'),
    ('O05','双面呢大衣','大衣',4,136,274,4,'秋冬','轻奢','RACK_LONG_DRESS_01','4-6件/杆','W07'),
    ('O07','短款羽绒服','羽绒',4,112,226,3,'冬','日常','RACK_WALL_FRONT_01','6件/杆','W07'),
    ('O10','复古牛仔外套','夹克',4,72,146,2,'春秋','街头','RACK_ISLAND_DOUBLE_01','6件/面×2','W04'),
    ('O11','机车皮夹克','夹克',4,104,210,3,'春秋','街头','RACK_ISLAND_DOUBLE_01','6件/面×2','W07'),
    ('O17','新中式披风外套','国风',5,118,238,4,'秋冬','新中式','RACK_QIPAO_01','6件/杆','W23'),
    # 表8 套装/内衣家居服 (3+0 -> total 75 new + 5 base women = 80 women!)
    ('S02','小香风两件套','套装',4,138,278,4,'春秋','轻奢','CABINET_GLASS_TALL_01','4件/层','W14'),
    ('I01','无痕亲肤内衣','内衣',0,34,72,2,'四季','内搭','SHELF_GRID_01','4件/格','W08'),
    ('I07','真丝长袖睡衣套装','家居',0,64,132,2,'秋冬','居家','SHELF_GRID_01','4件/格','W08'),
]

_MEN_PRD = [
    # 男装上装 M-U (24/58)
    ('M-U01','男士圆领短袖T恤','T恤',0,28,58,1,'春夏','日常/休闲','RACK_WALL_FRONT_01','6件/杆','W02'),
    ('M-U03','重磅短袖T恤','T恤',0,34,70,1,'春夏','街头/年轻','RACK_ISLAND_DOUBLE_01','6件/面×2','W02'),
    ('M-U06','学院条纹T恤','T恤',0,32,66,1,'春夏','日常/学院','RACK_WALL_FRONT_01','6件/杆','W02'),
    ('M-U10','复古亨利领T恤','T恤',0,38,78,1,'春夏','日常/复古','RACK_WALL_FRONT_01','6件/杆','W02'),
    ('M-U16','经典商务Polo衫','Polo',0,46,94,1,'春夏','商务休闲','RACK_WALL_FRONT_01','6件/杆','W02'),
    ('M-U19','男士基础白衬衫','衬衫',0,46,94,1,'四季','商务/通勤','RACK_WALL_FRONT_01','6件/杆','W02'),
    ('M-U21','牛津纺衬衫','衬衫',0,50,102,1,'春秋','通勤/学院','RACK_WALL_FRONT_01','6件/杆','W02'),
    ('M-U23','英伦格纹衬衫','衬衫',0,48,98,2,'春秋','休闲/学院','RACK_ISLAND_DOUBLE_01','6件/面×2','W02'),
    ('M-U25','度假亚麻衬衫','衬衫',0,54,110,2,'春夏','度假/休闲','RACK_WALL_FRONT_01','6件/杆','W02'),
    ('M-U27','商务免烫衬衫','衬衫',0,62,126,2,'四季','商务/通勤','CABINET_GLASS_TALL_01','4件/层','W02'),
    ('M-U29','古巴领衬衫','衬衫',0,50,102,2,'春夏','度假/休闲','RACK_ISLAND_DOUBLE_01','6件/面×2','W02'),
    ('M-U32','唐装盘扣衬衫','国风',5,78,158,3,'春夏秋','新中式/节日','RACK_TANG_LONG_01','6件/杆','W23'),
    ('M-U33','法式袖扣衬衫','衬衫',0,86,174,4,'春秋','商务/礼服','CABINET_GLASS_TALL_01','4件/层','W14'),
    ('M-U34','男士圆领针织衫','针织',0,52,106,2,'春秋冬','日常/通勤','SHELF_WALL_SINGLE_01','4件/层','W04'),
    ('M-U37','保暖高领毛衣','毛衣',0,64,130,2,'冬','日常/保暖','SHELF_WALL_DOUBLE_01','4件/层×2','W04'),
    ('M-U39','男士羊绒毛衣','毛衣',0,108,218,4,'冬','商务/轻奢','CABINET_GLASS_TALL_01','4件/层','W14'),
    ('M-U43','男士连帽卫衣','卫衣',0,56,114,2,'春秋','休闲/街头','RACK_ISLAND_DOUBLE_01','6件/面×2','W04'),
    ('M-U47','oversize潮流卫衣','卫衣',0,60,122,2,'春秋','街头/年轻','RACK_GANTRY_DOUBLE_01','6件/杆','W04'),
    ('M-U48','商务西装马甲','马甲',0,66,134,3,'春秋','商务/通勤','RACK_SUIT_FRONT_01','6件/杆','W02'),
    ('M-U51','单排扣精裁西装','西装',4,116,234,3,'春秋','商务/通勤','RACK_SUIT_FRONT_01','6件/杆','W02'),
    ('M-U52','双排扣绅士西装','西装',4,128,258,3,'秋冬','商务/通勤','RACK_SUIT_FRONT_01','6件/杆','W14'),
    ('M-U54','宴会礼服西装','礼服',4,148,298,4,'四季','婚礼/宴会','RACK_LONG_DRESS_01','4-6件/杆','W05'),
    ('M-U55','正统中山装上衣','国风',5,112,226,4,'春夏秋','新中式/正式','RACK_TANG_LONG_01','6件/杆','W23'),
    ('M-U56','典雅唐装上衣','国风',5,102,206,3,'春夏秋','新中式/节日','RACK_TANG_LONG_01','6件/杆','W23'),
    # 男装下装 M-D (16/25)
    ('M-D01','男士直筒西裤','西裤',1,62,126,1,'四季','商务/通勤','RACK_PANTS_PULLOUT_01','6-10件/架','W02'),
    ('M-D02','修身精裁西裤','西裤',1,64,130,2,'四季','商务/通勤','RACK_PANTS_PULLOUT_01','6-10件/架','W02'),
    ('M-D03','九分通勤西裤','西裤',1,58,118,2,'四季','通勤/日常','RACK_PANTS_PULLOUT_01','6-10件/架','W02'),
    ('M-D05','休闲直筒裤','休闲裤',1,52,106,1,'四季','日常/休闲','RACK_PANTS_PULLOUT_01','6-10件/架','W02'),
    ('M-D07','男士工装裤','工装裤',1,60,122,2,'春秋','街头/工装','RACK_PANTS_MULTI_01','12-18件/架','W04'),
    ('M-D08','户外多袋裤','工装裤',1,64,130,2,'春秋','工装/户外','RACK_PANTS_MULTI_01','12-18件/架','W04'),
    ('M-D09','直筒水洗牛仔裤','牛仔裤',1,58,118,1,'四季','休闲/街头','RACK_PANTS_MULTI_01','12-18件/架','W04'),
    ('M-D11','宽松街头牛仔裤','牛仔裤',1,62,126,2,'春秋','街头/休闲','RACK_PANTS_MULTI_01','12-18件/架','W04'),
    ('M-D14','度假休闲短裤','短裤',1,38,78,1,'夏','日常/度假','SHELF_WALL_SINGLE_01','4件/层','W02'),
    ('M-D15','健身运动短裤','短裤',1,36,74,1,'夏','运动/健身','SHELF_WALL_SINGLE_01','4件/层','W02'),
    ('M-D16','男士运动卫裤','运动裤',1,50,102,2,'春秋','运动/休闲','RACK_PANTS_MULTI_01','12-18件/架','W04'),
    ('M-D18','透气亚麻长裤','休闲裤',1,56,114,2,'春夏','度假/休闲','RACK_PANTS_PULLOUT_01','6-10件/架','W02'),
    ('M-D20','连体工装裤','连体',4,86,174,3,'春秋','工装/潮流','RACK_LONG_DRESS_01','4-6件/杆','W04'),
    ('M-D22','加绒保暖裤','保暖',1,44,90,2,'秋冬','保暖/内搭','SHELF_GRID_01','4件/格','W08'),
    ('M-D24','新中式灯笼裤','国风',1,62,126,3,'春夏','休闲/度假','RACK_TANG_LONG_01','6件/杆','W23'),
    ('M-D25','阔腿工装裤','工装裤',1,64,130,2,'春秋','工装/街头','RACK_PANTS_MULTI_01','12-18件/架','W04'),
    # 男装外套 M-O (15/22)
    ('M-O01','绅士长款风衣','风衣',4,118,238,3,'春秋','通勤/商务','RACK_LONG_DRESS_01','4-6件/杆','W07'),
    ('M-O04','毛呢绅士大衣','大衣',4,132,266,3,'秋冬','商务/通勤','RACK_LONG_DRESS_01','4-6件/杆','W07'),
    ('M-O05','高定双面呢大衣','大衣',4,154,310,4,'秋冬','商务/轻奢','CABINET_GLASS_TALL_01','4件/层','W14'),
    ('M-O06','防寒派克大衣','大衣',4,126,254,3,'冬','户外/通勤','RACK_LONG_DRESS_01','4-6件/杆','W07'),
    ('M-O07','男士短款羽绒服','羽绒',4,116,234,3,'冬','日常/保暖','RACK_WALL_FRONT_01','6件/杆','W07'),
    ('M-O10','水洗牛仔夹克','夹克',4,78,158,2,'春秋','休闲/街头','RACK_ISLAND_DOUBLE_01','6件/面×2','W04'),
    ('M-O11','头层牛皮夹克','夹克',4,138,278,4,'春秋','街头/潮流','RACK_ISLAND_DOUBLE_01','6件/面×2','W07'),
    ('M-O12','飞行员夹克','夹克',4,88,178,2,'春秋','休闲/街头','RACK_ISLAND_DOUBLE_01','6件/面×2','W07'),
    ('M-O13','学院棒球夹克','夹克',4,82,166,2,'春秋','运动/学院','RACK_GANTRY_DOUBLE_01','6件/杆','W07'),
    ('M-O15','山系冲锋衣','户外',4,104,210,3,'春秋','户外/运动','RACK_WALL_FRONT_01','6件/杆','W07'),
    ('M-O17','中山装礼服外套','国风',5,124,250,4,'春夏秋','新中式/正式','RACK_TANG_LONG_01','6件/杆','W23'),
    ('M-O18','织锦唐装外套','国风',5,118,238,4,'春夏秋','新中式/节日','RACK_TANG_LONG_01','6件/杆','W23'),
    ('M-O19','新中式对襟外套','国风',5,98,198,3,'春秋','新中式/日常','RACK_TANG_LONG_01','6件/杆','W23'),
    ('M-O20','绅士燕尾服外套','礼服',4,162,326,5,'四季','婚礼/宴会','RACK_LONG_DRESS_01','4-6件/杆','W05'),
    ('M-O22','中式披风外套','国风',5,134,270,4,'秋冬','新中式/设计感','RACK_LONG_DRESS_01','4-6件/杆','W23'),
    # 男装套装 M-S (8/10)
    ('M-S01','商务西装套装','套装',4,146,294,3,'四季','商务/通勤','RACK_SUIT_FRONT_01','6件/杆','W02'),
    ('M-S02','双排扣西装套装','套装',4,158,318,4,'四季','商务/婚礼','RACK_SUIT_FRONT_01','6件/杆','W14'),
    ('M-S03','婚礼礼服套装','套装',4,178,358,5,'四季','婚礼/宴会','RACK_LONG_DRESS_01','4-6件/杆','W05'),
    ('M-S04','燕尾服礼服套装','套装',4,188,378,5,'四季','婚礼/演出','CABINET_GLASS_TALL_01','4件/层','W14'),
    ('M-S05','休闲西装套装','套装',4,126,254,3,'春秋','通勤/休闲','RACK_SUIT_FRONT_01','6件/杆','W02'),
    ('M-S06','运动卫衣套装','套装',0,84,170,2,'春秋','运动/休闲','RACK_ISLAND_DOUBLE_01','6件/面×2','W04'),
    ('M-S08','新中式礼服套装','国风',5,142,286,4,'春夏秋','新中式/宴会','RACK_TANG_LONG_01','6件/杆','W23'),
    ('M-S10','美式牛仔套装','套装',4,104,210,3,'春秋','休闲/街头','RACK_ISLAND_DOUBLE_01','6件/面×2','W04'),
    # 男装内衣家居 M-I (8/10 -> total 71 + 1 base = 72 men!)
    ('M-I01','莫代尔男式内裤','内衣',0,26,54,2,'四季','内搭','SHELF_GRID_01','4件/格','W08'),
    ('M-I02','舒适平角裤','内衣',0,28,58,2,'四季','内搭','SHELF_GRID_01','4件/格','W08'),
    ('M-I03','纯棉背心内搭','内衣',0,24,50,2,'四季','内搭','SHELF_GRID_01','4件/格','W08'),
    ('M-I04','男式保暖内衣套装','内衣',0,56,114,2,'秋冬','内搭/保暖','SHELF_WALL_SINGLE_01','4件/层','W08'),
    ('M-I05','男士长袖睡衣','家居',0,58,118,2,'秋冬','居家','SHELF_GRID_01','4件/格','W08'),
    ('M-I06','男士短袖睡衣','家居',0,46,94,2,'春夏','居家','SHELF_GRID_01','4件/格','W08'),
    ('M-I07','轻奢家居服套装','家居',0,66,134,2,'四季','居家','RACK_WALL_FRONT_01','6件/杆','W08'),
    ('M-I08','华夫格星级浴袍','家居',4,74,150,3,'四季','居家','RACK_WALL_FRONT_01','6件/杆','W08'),
]

_KIDS_PRD = [
    # 童装上装 K-U (18/30)
    ('K-U01','童装圆领短袖T恤','T恤',0,22,46,1,'春夏','日常','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-U02','卡通印花T恤','T恤',0,24,50,1,'夏','休闲','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-U03','学院条纹童T','T恤',0,24,50,1,'春夏','日常','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-U05','纯棉打底长袖T','打底',0,26,54,1,'秋冬','内搭','SHELF_WALL_SINGLE_01','4件/层','W03'),
    ('K-U09','女童吊带背心','背心',0,22,46,1,'夏','日常','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-U10','男孩运动背心','背心',0,22,46,1,'夏','运动','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-U11','儿童校园Polo衫','Polo',0,30,62,1,'春夏','校园','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-U14','演出白衬衫','衬衫',0,34,70,1,'四季','校园/演出','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-U15','童装牛仔衬衫','衬衫',0,36,74,2,'春秋','休闲','RACK_ISLAND_DOUBLE_01','6件/面×2','W04'),
    ('K-U17','柔棉圆领针织衫','针织',0,36,74,2,'春秋冬','日常','SHELF_WALL_SINGLE_01','4件/层','W04'),
    ('K-U19','童装针织开衫','针织',0,38,78,2,'春秋','日常','RACK_KIDS_FRONT_01','6件/杆','W04'),
    ('K-U21','复古麻花童毛衣','毛衣',0,44,90,2,'秋冬','日常','SHELF_WALL_SINGLE_01','4件/层','W04'),
    ('K-U22','童趣连帽卫衣','卫衣',0,38,78,1,'春秋','休闲','RACK_ISLAND_DOUBLE_01','6件/面×2','W03'),
    ('K-U24','运动拉链卫衣','卫衣',0,40,82,2,'春秋','运动','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-U25','甜美卫衣裙','卫衣裙',3,42,86,2,'春秋','休闲','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-U27','学院针织马甲','马甲',0,34,70,2,'春秋','校园','SHELF_WALL_SINGLE_01','4件/层','W03'),
    ('K-U28','轻暖羽绒马甲','马甲',0,48,98,2,'秋冬','保暖','RACK_KIDS_FRONT_01','6件/杆','W07'),
    ('K-U29','户外防晒衣','防晒',0,36,74,2,'夏','户外','RACK_KIDS_FRONT_01','6件/杆','W03'),
    # 童装下装 K-D (14/22)
    ('K-D01','儿童休闲短裤','短裤',1,22,46,1,'夏','日常','SHELF_WALL_SINGLE_01','4件/层','W03'),
    ('K-D02','童装牛仔短裤','短裤',1,26,54,1,'夏','休闲','SHELF_WALL_SINGLE_01','4件/层','W04'),
    ('K-D04','日常儿童长裤','长裤',1,30,62,1,'四季','日常','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-D06','耐磨童牛仔裤','牛仔裤',1,36,74,1,'四季','休闲','SHELF_WALL_SINGLE_01','4件/层','W04'),
    ('K-D07','萌趣背带裤','背带裤',3,44,90,2,'春秋','休闲','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-D08','童装运动长裤','运动裤',1,32,66,1,'春秋','运动','SHELF_WALL_SINGLE_01','4件/层','W03'),
    ('K-D10','潮童工装裤','工装裤',1,38,78,2,'春秋','街头','SHELF_WALL_SINGLE_01','4件/层','W04'),
    ('K-D13','甜美灯笼裤','长裤',1,32,66,2,'春夏','日常','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-D15','女童半身裙','半裙',1,30,62,1,'春夏','日常','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-D16','校园百褶裙','半裙',1,34,70,1,'春夏秋','校园','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-D17','演出蓬蓬纱裙','纱裙',1,46,94,2,'春夏','演出/约会','TABLE_FOLDED_01','1-3件/台','W03'),
    ('K-D19','甜心背带裙','背带裙',3,42,86,2,'春秋','日常','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-D20','童装连体裤','连体',3,46,94,2,'春夏','休闲','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-D21','女童蝴蝶裙裤','裙裤',1,32,66,1,'夏','日常','SHELF_WALL_SINGLE_01','4件/层','W03'),
    # 童装连衣裙/礼服 K-L (10/15)
    ('K-L01','梦幻公主裙','公主裙',3,62,126,2,'春夏','宴会/生日','PLATFORM_KIDS_01','1套','W05'),
    ('K-L02','星光纱纱裙','纱裙',3,54,110,2,'春夏','演出/生日','TABLE_FOLDED_01','1-3件/台','W03'),
    ('K-L03','田园碎花连衣裙','连衣裙',3,42,86,1,'春夏','日常','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-L05','学院衬衫连衣裙','连衣裙',3,44,90,2,'春夏秋','校园','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-L06','温柔针织连衣裙','连衣裙',3,48,98,2,'秋冬','日常','RACK_KIDS_FRONT_01','6件/杆','W04'),
    ('K-L09','女童国风旗袍裙','旗袍',2,58,118,3,'春夏秋','节日','PLATFORM_KIDS_01','1套','W23'),
    ('K-L10','童装汉服改良裙','汉服',5,64,130,3,'春夏秋','节日','PLATFORM_KIDS_01','1套','W23'),
    ('K-L11','钢琴演出礼服裙','礼服',3,76,154,3,'四季','演出/宴会','CABINET_GLASS_LOW_01','4件/层','W05'),
    ('K-L13','暖绒棉衣裙','棉裙',3,52,106,2,'冬','保暖','RACK_KIDS_FRONT_01','6件/杆','W07'),
    ('K-L14','牛仔连衣裙','连衣裙',3,44,90,2,'春秋','休闲','RACK_KIDS_FRONT_01','6件/杆','W04'),
    # 童装外套 K-O (8/12)
    ('K-O01','英伦儿童风衣','风衣',4,58,118,2,'春秋','通勤','RACK_KIDS_FRONT_01','6件/杆','W07'),
    ('K-O02','潮童飞行夹克','夹克',4,52,106,2,'春秋','休闲','RACK_ISLAND_DOUBLE_01','6件/面×2','W07'),
    ('K-O03','儿童牛仔外套','牛仔',4,48,98,2,'春秋','休闲','RACK_ISLAND_DOUBLE_01','6件/面×2','W04'),
    ('K-O04','轻量儿童羽绒服','羽绒',4,74,150,3,'冬','保暖','RACK_KIDS_FRONT_01','6件/杆','W07'),
    ('K-O06','呢绒儿童大衣','大衣',4,78,158,3,'秋冬','正式','PLATFORM_KIDS_01','1套','W07'),
    ('K-O08','儿童冲锋衣','户外',4,62,126,2,'春秋','户外','RACK_KIDS_FRONT_01','6件/杆','W07'),
    ('K-O10','拜年国风披风','国风',5,66,134,3,'秋冬','节日','PLATFORM_KIDS_01','1套','W23'),
    ('K-O12','萌趣棒球服','棒球服',4,50,102,2,'春秋','运动','RACK_ISLAND_DOUBLE_01','6件/面×2','W03'),
    # 童装套装/内衣家居 K-S + K-I (5+5 = 10 -> total 60 kids!)
    ('K-S01','儿童运动套装','套装',0,52,106,1,'春秋','运动','RACK_ISLAND_DOUBLE_01','6件/面×2','W03'),
    ('K-S02','英伦校服套装','套装',4,68,138,2,'四季','校园','PLATFORM_KIDS_01','1套','W03'),
    ('K-S05','小小绅士礼服套','套装',4,86,174,3,'四季','宴会','CABINET_GLASS_LOW_01','4件/层','W05'),
    ('K-S06','国风童装汉服套','国风',5,74,150,3,'春夏秋','节日','PLATFORM_KIDS_01','1套','W23'),
    ('K-S08','暖心亲子装套装','亲子',0,78,158,3,'四季','日常','RACK_KIDS_FRONT_01','6件/杆','W03'),
    ('K-I01','A类纯棉儿童内衣','内衣',0,26,54,1,'四季','内搭','SHELF_GRID_01','4件/格','W08'),
    ('K-I04','儿童保暖内衣套','内衣',0,42,86,2,'秋冬','保暖','SHELF_WALL_SINGLE_01','4件/层','W08'),
    ('K-I05','云朵长袖童睡衣','家居',0,40,82,2,'秋冬','居家','SHELF_GRID_01','4件/格','W08'),
    ('K-I07','连帽儿童浴袍','家居',4,48,98,2,'四季','居家','RACK_KIDS_FRONT_01','6件/杆','W08'),
    ('K-I08','礼盒儿童袜子','袜子',10,18,38,1,'四季','日常','SHELF_GRID_01','4件/格','W06'),
]

_ACC_BAG_SHOE_PRD = [
    # 帽子/丝巾/腰带/领带/手套/袜子/发饰/眼镜/折扇 (26/42)
    ('ACC01','街头棒球帽','帽子',11,24,52,1,'春夏秋','休闲/运动','RACK_HAT_01','4-8顶/架','W06'),
    ('ACC02','度假渔夫帽','帽子',11,26,56,1,'春夏','休闲/度假','RACK_HAT_01','4-8顶/架','W06'),
    ('ACC03','法式羊毛贝雷帽','帽子',11,32,68,2,'秋冬','约会/通勤','RACK_HAT_01','4-8顶/架','W06'),
    ('ACC05','海岛编织草帽','帽子',11,28,60,2,'夏','度假/拍照','RACK_HAT_01','4-8顶/架','W06'),
    ('ACC06','复古宽檐礼帽','帽子',11,48,98,3,'春秋','宴会/正式','RACK_HAT_01','4-8顶/架','W06'),
    ('ACC09','真丝印花方巾','丝巾',10,30,64,1,'春夏秋','通勤/约会','RACK_SCARF_01','6-10条/架','W06'),
    ('ACC10','法式飘带长丝巾','丝巾',10,34,72,2,'春夏秋','约会/通勤','RACK_SCARF_01','6-10条/架','W06'),
    ('ACC11','羊绒双面围巾','围巾',10,64,132,3,'秋冬','通勤/保暖','RACK_SCARF_01','6-10条/架','W06'),
    ('ACC13','流苏宴会披肩','围巾',10,54,112,3,'秋冬','宴会/通勤','RACK_SCARF_01','6-10条/架','W06'),
    ('ACC15','头层商务皮带','腰带',14,42,88,2,'四季','商务/通勤','RACK_TIE_01','6-10条/架','W06'),
    ('ACC16','鎏金扣细腰带','腰带',14,34,72,2,'四季','约会/通勤','RACK_TIE_01','6-10条/架','W06'),
    ('ACC17','塑形宽腰封','腰带',14,44,92,2,'秋冬','约会/宴会','RACK_TIE_01','6-10条/架','W06'),
    ('ACC20','提花商务领带','领带',10,38,78,2,'四季','商务/正式','RACK_TIE_01','6-10条/架','W06'),
    ('ACC22','丝缎礼服领结','领带',10,32,68,2,'四季','婚礼/宴会','RACK_TIE_01','6-10条/架','W06'),
    ('ACC23','黄铜领带夹','配饰',13,44,92,3,'四季','商务/正式','CABINET_JEWELRY_01','6件/格','W11'),
    ('ACC24','小羊皮手套','手套',10,46,96,2,'秋冬','通勤/保暖','RACK_PEGBOARD_01','4-8件/板','W06'),
    ('ACC27','精梳棉短袜','袜子',10,16,36,1,'四季','日常/运动','SHELF_GRID_01','8-12双/架','W06'),
    ('ACC30','法式长筒袜','袜子',10,22,48,1,'秋冬','约会/保暖','SHELF_GRID_01','8-12双/架','W06'),
    ('ACC33','丝绒珍珠发箍','发饰',11,24,52,1,'四季','约会/日常','RACK_PEGBOARD_01','4-8件/板','W06'),
    ('ACC34','晶钻边发夹','发饰',11,20,44,1,'四季','日常/约会','RACK_PEGBOARD_01','4-8件/板','W06'),
    ('ACC36','法式丝绸发带','发饰',10,22,48,1,'春夏秋','约会/运动','RACK_PEGBOARD_01','4-8件/板','W06'),
    ('ACC37','玳瑁抓夹','发饰',11,18,40,1,'四季','日常/通勤','RACK_PEGBOARD_01','4-8件/板','W06'),
    ('ACC38','猫眼偏光太阳镜','眼镜',14,48,98,2,'春夏','度假/通勤','CABINET_GLASS_LOW_01','4件/层','W06'),
    ('ACC39','金丝平光镜','眼镜',14,42,88,2,'四季','通勤/日常','CABINET_GLASS_LOW_01','4件/层','W06'),
    ('ACC40','晴雨防晒伞','配饰',10,36,76,2,'四季','通勤/日常','RACK_PEGBOARD_01','4-8件/板','W06'),
    ('ACC41','苏绣竹骨折扇','国风',10,34,72,2,'春夏秋','新中式/拍照','RACK_PEGBOARD_01','4-8件/板','W23'),
    # 包袋 BAG01-BAG16 (12/16)
    ('BAG01','轻奢皮质手提包','包袋',12,96,196,3,'四季','通勤/约会','RACK_BAGS_01','4-8个/架','W09'),
    ('BAG02','马鞍斜挎包','包袋',12,78,158,2,'四季','日常/约会','RACK_BAGS_01','4-8个/架','W09'),
    ('BAG03','大容量托特包','包袋',12,72,146,2,'四季','通勤/日常','RACK_BAGS_01','4-8个/架','W09'),
    ('BAG04','都市通勤双肩包','包袋',12,68,138,2,'四季','通勤/旅行','RACK_BAGS_01','4-8个/架','W09'),
    ('BAG05','钻扣晚宴手拿包','包袋',12,108,218,3,'四季','宴会/约会','CABINET_GLASS_LOW_01','4件/层','W09'),
    ('BAG06','鳄鱼纹短钱包','包袋',12,52,106,2,'四季','日常/通勤','RACK_BAGS_01','4-8个/架','W09'),
    ('BAG09','法棍腋下包','包袋',12,84,170,3,'四季','约会/通勤','RACK_BAGS_01','4-8个/架','W09'),
    ('BAG10','抽绳水桶包','包袋',12,76,154,2,'四季','通勤/休闲','RACK_BAGS_01','4-8个/架','W09'),
    ('BAG11','菱格金链条包','包袋',12,118,238,4,'四季','宴会/约会','CABINET_GLASS_TALL_01','4件/层','W14'),
    ('BAG12','插画帆布包','包袋',12,32,68,1,'春夏秋','日常/学生','RACK_BAGS_01','4-8个/架','W09'),
    ('BAG13','绅士皮质公文包','包袋',12,112,226,3,'四季','商务/通勤','RACK_BAGS_01','4-8个/架','W09'),
    ('BAG16','短途旅行行李包','包袋',12,92,186,3,'四季','旅行/运动','RACK_BAGS_01','4-8个/架','W09'),
    # 鞋履 SHOE01-SHOE22 (12/22 -> 26+12+12 = 50 dept=3!)
    ('SHOE01','尖头细高跟鞋','鞋履',14,88,178,3,'四季','宴会/通勤','RACK_SHOES_01','8-12双/架','W10'),
    ('SHOE02','法式方头粗跟鞋','鞋履',14,76,154,2,'四季','通勤/约会','RACK_SHOES_01','8-12双/架','W10'),
    ('SHOE04','英伦乐福鞋','鞋履',14,74,150,2,'春秋','通勤/学院','RACK_SHOES_01','8-12双/架','W10'),
    ('SHOE05','漆皮玛丽珍鞋','鞋履',14,72,146,2,'春秋','约会/甜美','RACK_SHOES_01','8-12双/架','W10'),
    ('SHOE06','缎面芭蕾鞋','鞋履',14,68,138,2,'春秋','日常/约会','RACK_SHOES_01','8-12双/架','W10'),
    ('SHOE08','真皮切尔西靴','鞋履',14,96,194,3,'秋冬','通勤/休闲','RACK_SHOES_01','8-12双/架','W10'),
    ('SHOE09','骑士长筒靴','鞋履',14,116,234,3,'秋冬','约会/通勤','RACK_SHOES_01','8-12双/架','W10'),
    ('SHOE11','经典马丁靴','鞋履',14,92,186,3,'秋冬','街头/工装','RACK_SHOES_01','8-12双/架','W10'),
    ('SHOE13','罗马编织凉鞋','鞋履',14,58,118,2,'夏','日常/度假','RACK_SHOES_01','8-12双/架','W10'),
    ('SHOE16','轻量跑动运动鞋','鞋履',14,78,158,2,'四季','运动/休闲','RACK_SHOES_01','8-12双/架','W10'),
    ('SHOE21','苏绣手工绣花鞋','国风鞋',14,68,138,3,'春夏秋','新中式/节日','RACK_SHOES_01','8-12双/架','W23'),
    ('SHOE22','盘扣缎面旗袍鞋','国风鞋',14,78,158,3,'春夏秋','新中式/宴会','RACK_SHOES_01','8-12双/架','W23'),
]

_JEWELRY_PRD = [
    # 全部 18 款珠宝腕表 JWL01-JWL18 (dept=4, 完美支撑珠宝专属楼层!)
    ('JWL01','18K金锁骨链','项链',13,86,178,3,'四季','约会/通勤','CABINET_JEWELRY_01','6件/格','W11'),
    ('JWL02','海水珍珠项链','项链',13,128,268,3,'四季','宴会/通勤','CABINET_JEWELRY_01','6件/格','W11'),
    ('JWL03','星芒吊坠项链','项链',13,78,162,2,'四季','日常/约会','CABINET_JEWELRY_01','6件/格','W11'),
    ('JWL04','培育钻耳钉','耳饰',13,68,142,2,'四季','日常/通勤','CABINET_JEWELRY_01','6件/格','W11'),
    ('JWL05','鎏金雕花耳环','耳饰',13,74,154,3,'四季','约会/宴会','CABINET_JEWELRY_01','6件/格','W11'),
    ('JWL06','法式长珍珠耳坠','耳饰',13,82,170,3,'四季','宴会/约会','CABINET_JEWELRY_01','6件/格','W11'),
    ('JWL07','星河细链手链','手饰',13,72,148,2,'四季','日常/约会','CABINET_JEWELRY_01','6件/格','W11'),
    ('JWL08','冰种翡翠手镯','国风珠宝',13,168,348,4,'四季','通勤/宴会','CABINET_JEWELRY_01','6件/格','W11'),
    ('JWL09','订婚钻戒','戒指',13,188,388,4,'四季','约会/婚礼','CABINET_JEWELRY_01','6件/格','W11'),
    ('JWL10','山茶花珍珠胸针','胸针',13,92,190,3,'秋冬','通勤/宴会','CABINET_JEWELRY_01','6件/格','W11'),
    ('JWL11','贝母细脚链','手饰',13,52,108,2,'夏','度假/约会','CABINET_JEWELRY_01','6件/格','W11'),
    ('JWL12','点翠步摇发簪','国风珠宝',13,76,158,3,'四季','新中式/拍照','CABINET_JEWELRY_01','6件/格','W23'),
    ('JWL13','玉兰金发钗','国风珠宝',13,84,174,3,'四季','新中式/宴会','CABINET_JEWELRY_01','6件/格','W23'),
    ('JWL14','和田玉镂空玉佩','国风珠宝',13,146,302,4,'四季','新中式/通勤','CABINET_JEWELRY_01','6件/格','W23'),
    ('JWL15','翠玉平安扣','国风珠宝',13,118,244,3,'四季','新中式/日常','CABINET_JEWELRY_01','6件/格','W23'),
    ('JWL16','黑曜石绅士袖扣','男饰',13,88,182,3,'四季','商务/正式','CABINET_JEWELRY_01','6件/格','W11'),
    ('JWL17','鎏金西装领针','男饰',13,74,154,3,'四季','商务/正式','CABINET_JEWELRY_01','6件/格','W11'),
    ('JWL18','瑞士机械腕表','腕表',14,210,438,5,'四季','通勤/商务','CABINET_JEWELRY_01','6件/格','W14'),
]

_DEPT_COLS = [
    ['#d9788e','#e2a4b0','#8f3c4e','#d9986a','#6b8f7e','#486d87','#b692c4','#e4d4b7','#2e4740','#c96a58'],
    ['#2f495e','#38444d','#5e4a3a','#2c4c42','#786855','#1f2730','#4d5e72','#8a7254','#3d3a4b','#5f6f65'],
    ['#f2b866','#e98c9a','#73b7d4','#88c498','#d59be0','#f29b6d','#f5d76e','#7aa6db','#e48b78','#92cbb8'],
    ['#d9a653','#c96b7e','#488276','#5c6ea8','#b884c4','#8f533a','#e0c896','#313c44','#d4805e','#7baeb5'],
    ['#e5c158','#d4a052','#4b997a','#8a6eb8','#d9849e','#f0e2c0','#4f7ca8','#c95e5e','#92b8b0','#f2d479'],
]
_WHOLESALER_MAP = {w['id']: w['name'] for w in WHOLESALERS}

def _derive_item_meta(dept, sub, rack_id, price, scene, wid, lvl):
    if dept == 4:
        tag = '珠宝'
    elif dept == 3 and sub in ('包袋', '鞋履', '国风鞋'):
        tag = '鞋包'
    elif dept == 3:
        tag = '小件'
    elif rack_id in ('RACK_LONG_DRESS_01', 'RACK_QIPAO_01', 'RACK_TANG_LONG_01'):
        tag = '长挂'
    elif rack_id in ('RACK_PANTS_PULLOUT_01', 'RACK_PANTS_MULTI_01'):
        tag = '裤装'
    elif rack_id.startswith('SHELF_') or rack_id.startswith('TABLE_'):
        tag = '叠装'
    elif rack_id.startswith('PLATFORM_'):
        tag = '模特套'
    else:
        tag = '挂装'
    high_val = (dept == 4) or (rack_id in ('CABINET_JEWELRY_01', 'CABINET_GLASS_TALL_01') and price >= 220)
    try_on = (dept in (0, 1, 2)) and (sub not in ('袜子', '内衣'))
    proto_map = {
        '珠宝': ('CABINET_GLASS', ['CABINET_GLASS']),
        '鞋包': ('RACK_WALL', ['SHELF_WALL', 'TABLE_SHOW', 'CABINET_GLASS']),
        '小件': ('SHELF_GRID', ['SHELF_WALL', 'CABINET_GLASS']),
        '长挂': ('RACK_LONG', ['RACK_WALL', 'MANNEQUIN', 'CABINET_GLASS']),
        '裤装': ('RACK_PANTS', ['RACK_WALL', 'SHELF_WALL']),
        '叠装': ('SHELF_WALL', ['SHELF_GRID', 'TABLE_SHOW', 'CABINET_GLASS']),
        '模特套': ('MANNEQUIN', ['RACK_LONG', 'RACK_WALL']),
        '挂装': ('RACK_WALL', ['RACK_ISLAND', 'MANNEQUIN', 'TABLE_SHOW']),
    }
    prim, alts = proto_map.get(tag, ('RACK_WALL', ['RACK_ISLAND']))
    if high_val:
        prim, alts = 'CABINET_GLASS', ['CABINET_GLASS']
    tg = ['女装', '男装', '童装', '通用', '高定'][dept] if 0 <= dept < 5 else '通用'
    stags = [s.strip() for s in str(scene).replace('、', '/').split('/') if s.strip()]
    return dict(
        display_tag=tag,
        shelf_primary=prim,
        shelf_alt=alts,
        try_on=try_on,
        high_value=high_val,
        box_qty=4 if high_val else 6,
        size_set='均码' if dept in (3, 4) else ('90-140' if dept == 2 else 'S/M/L/XL'),
        target_group=tg,
        style_tags=stags,
        supplier_id=wid,
        unlock_level=lvl,
    )

def _build_catalog():
    items = []
    for base in BASE_SIX:
        item = dict(base)
        meta = _derive_item_meta(item['dept'], item['sub'], item['rackId'], item['price'], item['scene'], item['wholesaler'], item['lvl'])
        meta['high_value'] = False
        item.update(meta)
        items.append(item)
    groups = [
        (0, _WOMEN_PRD),
        (1, _MEN_PRD),
        (2, _KIDS_PRD),
        (3, _ACC_BAG_SHOE_PRD),
        (4, _JEWELRY_PRD),
    ]
    for dept, rows in groups:
        cols = _DEPT_COLS[dept]
        for n, row in enumerate(rows):
            code, name, sub, kind, cost, price, lvl, season, scene, rackId, capRule, wid = row
            meta = _derive_item_meta(dept, sub, rackId, price, scene, wid, lvl)
            items.append(dict(
                id=len(items), code=code, dept=dept, kind=kind, name=name,
                maker=_WHOLESALER_MAP.get(wid, '花间严选'),
                cost=cost, price=price, lvl=lvl,
                color=cols[(n * 3 + dept) % len(cols)],
                pattern=n % 4, sub=sub,
                season=season, scene=scene, rackId=rackId, capRule=capRule, wholesaler=wid,
                **meta
            ))
    return items

CATALOG_200 = _build_catalog()
assert len(CATALOG_200) == 280, f'Expected 280 PRD items, got {len(CATALOG_200)}'

# 7 PRD Fixture Categories
FIXTURE_CATS = [
    dict(key='hang', name='1.挂装类'),
    dict(key='shelf', name='2.层板叠装'),
    dict(key='showcase', name='3.展柜鞋包'),
    dict(key='window', name='4.橱窗模特'),
    dict(key='service', name='5.收银服务'),
    dict(key='logistics', name='6.仓储后勤'),
    dict(key='craft', name='7.设计安全'),
]

# 60 3D Fixtures (0..10 preserve original IDs for 100% save/test compatibility; 11..59 map directly to PRD 7 categories!)
CORE_FIXTURES = [
    dict(id=0, code='RACK_WALL_FRONT_01', cat='rack', prdCat='hang', name='靠墙单面正挂架', lvl=1, price=65, cap=6, capRule='6件/杆', comfort=0, budget=0, shape='rack', color='#c59b52', desc='1挂杆 · 可陈列6件 · 适合橱窗/入口'),
    dict(id=1, code='SHELF_WALL_SINGLE_01', cat='cabinet', prdCat='shelf', name='靠墙单面层板柜', lvl=2, price=140, cap=6, capRule='4件/层', comfort=1, budget=1, shape='cabinet', color='#6b442a', desc='4层板 · 针织/打底/叠装陈列'),
    dict(id=2, code='DECOR_PLANT_01', cat='decor', prdCat='window', name='绿植盆栽', lvl=1, price=25, cap=0, capRule='舒适+5', comfort=5, budget=0, shape='plant', color='#4b7a52', desc='绿意装饰 · 舒缓顾客心情'),
    dict(id=3, code='BENCH_LOUNGE_01', cat='decor', prdCat='window', name='休息长凳', lvl=2, price=55, cap=0, capRule='舒适+5', comfort=5, budget=0, shape='bench', color='#b77947', desc='同伴等待休息 · 延长排队耐心'),
    dict(id=4, code='TABLE_FOLDED_01', cat='cabinet', prdCat='shelf', name='叠装展示台', lvl=2, price=165, cap=8, capRule='4-6叠/台', comfort=1, budget=2, shape='island', color='#7d5336', desc='中岛叠装展示 · 可陈列8件'),
    dict(id=5, code='PLATFORM_WINDOW_01', cat='mannequin', prdCat='window', name='橱窗模特台', lvl=2, price=150, cap=2, capRule='1套/台', comfort=1, budget=4, shape='mannequin', color='#d8c5a8', desc='精品3D人台 · 提升顾客预算 +4'),
    dict(id=6, code='KIOSK_SELF_01', cat='service', prdCat='service', name='自助收银机', lvl=3, price=240, cap=0, capRule='分流结账', comfort=2, budget=0, shape='kiosk', color='#21544a', desc='触屏快速结账 · 高峰自动分流'),
    dict(id=7, code='GACHA_BOUTIQUE_01', cat='service', prdCat='service', name='花间扭蛋机', lvl=3, price=190, cap=0, capRule='每日8抽', comfort=3, budget=2, shape='gacha', color='#e6c779', desc='投币抽盲盒 · 顾客消费额外返现'),
    dict(id=8, code='MIRROR_FLOOR_01', cat='decor', prdCat='window', name='艺术落地镜', lvl=1, price=85, cap=0, capRule='试穿转化', comfort=5, budget=1, shape='mirror', color='#c9a35a', desc='全身复古铜镜 · 提升试穿转化率'),
    dict(id=9, code='PHOTO_WALL_01', cat='service', prdCat='service', name='花间打卡花墙', lvl=2, price=210, cap=0, capRule='打卡+¥20', comfort=8, budget=4, shape='photo', color='#d97890', desc='玫瑰花墙与补光灯 · 打卡赚 ¥20'),
    dict(id=10, code='TEA_BAR_01', cat='service', prdCat='service', name='香氛茶歇吧台', lvl=3, price=230, cap=0, capRule='奉茶+6满', comfort=8, budget=2, shape='tea', color='#245549', desc='香氛茶歇吧台 · 奉茶安抚排队 +6'),
]

# Tuple: (code, cat, prdCat, name, shape, color, cap, capRule, comfort, budget, price, lvl)
_EXTRA_FIXTURES = [
    # 1. 挂装类 (12种 -> ID 11..22)
    ('RACK_ISLAND_DOUBLE_01','rack','hang','双面中岛挂通架','double_rack','#c89b52',12,'6件/面×2',2,3,155,1),
    ('RACK_GANTRY_DOUBLE_01','rack','hang','双杠龙门架','double_rack','#2c3238',12,'12件/架',1,2,135,1),
    ('RACK_T_STAND_01','rack','hang','T型展示挂架','arch_rack','#d4af66',4,'2-4件/正挂',2,3,115,1),
    ('RACK_ROTARY_01','rack','hang','旋转挂衣架','round_rack','#d7989f',10,'8-12件/转',2,3,165,2),
    ('RACK_PANTS_PULLOUT_01','rack','hang','抽拉裤架','pants_rack','#526478',8,'6-10条/架',1,2,140,2),
    ('RACK_PANTS_MULTI_01','rack','hang','多层裤架','pants_rack','#3a4a5e',16,'12-18条/架',1,2,175,2),
    ('RACK_LONG_DRESS_01','rack','hang','礼服长挂架','arch_rack','#e5c37a',6,'4-6件/长挂',3,5,210,3),
    ('RACK_QIPAO_01','rack','hang','旗袍长挂架','arch_rack','#8f3532',6,'6件/旗袍专',3,5,215,3),
    ('RACK_SUIT_FRONT_01','rack','hang','西装正挂架','cabinet','#483326',6,'6件/商务专',2,4,185,2),
    ('RACK_TANG_LONG_01','rack','hang','唐装长挂架','arch_rack','#3c6454',6,'6件/新中式',3,5,205,3),
    ('RACK_KIDS_FRONT_01','rack','hang','童装矮正挂架','kids_rack','#7cb8d8',6,'6件/童装矮',3,2,120,1),
    ('RACK_PROMO_CART_01','rack','hang','促销花车挂架','clearance_bin','#d97864',8,'6-8件/促销',2,2,130,2),
    # 2. 层板/叠装/格子类 (12种 -> ID 23..34)
    ('SHELF_WALL_DOUBLE_01','cabinet','shelf','靠墙双面层板柜','grid_shelf','#7b5236',16,'4件/层×2',2,2,195,2),
    ('SHELF_ISLAND_DOUBLE_01','cabinet','shelf','双面中岛层板柜','island','#a67950',16,'双面8层位',2,3,205,2),
    ('SHELF_GRID_01','cabinet','shelf','九宫格格子柜','grid_shelf','#d8c2a0',12,'9格/内衣家居',2,2,165,2),
    ('SHELF_DRAWER_01','cabinet','shelf','抽屉层板柜','cabinet','#8c6244',8,'2层板+2抽屉',2,2,175,2),
    ('SHELF_GLASS_01','cabinet','shelf','玻璃层板展示柜','glass_case','#d8edf0',8,'4层/高价加成',3,4,215,3),
    ('SHELF_WOOD_01','cabinet','shelf','法式木质层板柜','grid_shelf','#b8885a',8,'4层/自然木纹',3,2,155,2),
    ('SHELF_METAL_01','cabinet','shelf','工业金属层板架','grid_shelf','#353c42',10,'5层/质感工业',2,3,160,2),
    ('TABLE_STEP_01','cabinet','shelf','阶梯展示台','step_stand','#c69b54',8,'3层阶梯展示',2,4,185,2),
    ('TABLE_ROUND_01','cabinet','shelf','大理石圆形展台','table','#eee5d6',4,'1-3件/中岛',3,4,170,2),
    ('TABLE_FLOW_01','cabinet','shelf','入口引流流水台','island','#e0c7a4',8,'4-8件/引流',2,4,190,2),
    ('TABLE_PROMO_01','cabinet','shelf','爆款促销堆头','clearance_bin','#c95648',12,'6-12件/堆头',1,3,145,2),
    ('BIN_CLEARANCE_01','cabinet','shelf','尾货清仓筐架','clearance_bin','#d99846',12,'8-12件/特价',1,2,115,2),
    # 3. 展示柜/配饰/鞋包小件 (9种 -> ID 35..43)
    ('CABINET_GLASS_TALL_01','cabinet','showcase','玻璃高展示柜','glass_case','#d4eef2',8,'4层/礼服高价',3,6,255,3),
    ('CABINET_GLASS_LOW_01','cabinet','showcase','玻璃矮展示柜','glass_case','#e2f2f5',6,'2层/配饰包袋',2,4,185,2),
    ('CABINET_JEWELRY_01','cabinet','showcase','丝绒首饰展示柜','jewelry_case','#1a3a33',6,'6件/格·防盗',4,7,285,3),
    ('RACK_SHOES_01','cabinet','showcase','多层斜坡鞋架','shoe_rack','#9e6d47',12,'8-12双/架',2,4,175,2),
    ('RACK_BAGS_01','cabinet','showcase','奢华包袋展架','bag_rack','#c89b52',8,'4-8个/架',3,5,205,3),
    ('RACK_SCARF_01','cabinet','showcase','丝巾垂挂展示架','tower','#d98499',10,'6-10条/架',2,3,150,2),
    ('RACK_TIE_01','cabinet','showcase','绅士领带腰带架','tower','#3d566e',10,'6-10条/架',2,3,145,2),
    ('RACK_HAT_01','cabinet','showcase','多头礼帽陈列架','tower','#b88c58',8,'4-8顶/架',2,3,140,2),
    ('RACK_PEGBOARD_01','cabinet','showcase','发饰洞洞板挂架','screen','#e3d3bc',8,'4-8件/板',2,3,135,2),
    # 4. 橱窗/模特与试鞋类 (6种 -> ID 44..49)
    ('MANNEQUIN_FULL_01','mannequin','window','全身高定模特架','mannequin','#e5d5bc',2,'1套/橱窗加成',2,6,185,2),
    ('MANNEQUIN_HEAD_01','mannequin','window','法式头模帽模台','glass_case','#f2e6d5',4,'帽/丝巾/珠宝',2,4,155,2),
    ('PLATFORM_KIDS_01','mannequin','window','童装萌趣模特台','mannequin','#f0be74',2,'1套/童装橱窗',3,5,150,2),
    ('MANNEQUIN_DUO_01','mannequin','window','双人情侣橱窗台','duo_mannequin','#d5a28c',4,'2套/主题橱窗',3,7,245,3),
    ('BENCH_SHOE_01','decor','window','天鹅绒试鞋凳','sofa','#8f3c52',0,'试鞋转化+5',7,3,135,2),
    ('SIGN_PROMO_01','decor','window','鎏金促销立牌架','photo','#d8ad56',0,'活动引流+4',4,4,110,1),
    # 5. 收银/服务/包装类 (3种 -> ID 50..52)
    ('CABINET_CASHIER_BACK_01','service','service','收银后背陈列柜','cabinet','#4d2f24',4,'小票/礼盒/备用',3,4,210,3),
    ('TABLE_PACKING_01','service','service','丝带礼品包装台','island','#d98e7b',0,'礼盒精装+4预算',4,4,180,2),
    ('RACK_PACKING_MATERIAL_01','service','service','包装袋耗材架','tower','#c9a06a',0,'纸袋/礼盒/丝带',3,2,125,2),
    # 6. 仓储/后勤类 (4种 -> ID 53..56)
    ('WAREHOUSE_LIGHT_01','decor','logistics','轻型仓库货架','warehouse_rack','#6a747d',0,'20箱/格·扩仓',2,2,160,2),
    ('WAREHOUSE_HEAVY_01','decor','logistics','重型仓储货架','warehouse_rack','#3d4752',0,'大箱/面料存储',3,3,220,3),
    ('CART_GARMENT_01','rack','logistics','带轮理货挂衣车','garment_cart','#b89254',6,'6件/车·快补货',2,2,145,2),
    ('RACK_FABRIC_ROLL_01','decor','logistics','高定面料卷架','warehouse_rack','#8a5c3c',0,'卷料存储·设计+',3,3,175,2),
    # 7. 设计/裁剪/安全类 (3种 -> ID 57..59 -> total 11 + 49 = 60!)
    ('RACK_PICKUP_01','rack','craft','改衣待取件挂架','rack','#587a58',6,'改衣成衣暂存',3,2,135,2),
    ('CABINET_CLEANING_01','decor','craft','店铺清洁工具柜','cabinet','#7a948c',0,'环境维护·舒适+7',7,1,120,1),
    ('RACK_FIRE_EXT_01','decor','craft','消防灭火器安全架','fire_ext','#c9382e',0,'安全合规·安心+6',6,2,95,1),
]

# Ch4.2: 10 Standardized Fixture Prototypes with strict display_tag compatibility
FIXTURE_PROTOTYPES = [
    dict(id='RACK_WALL', name='靠墙正挂架', cap=6, accept_tags=['挂装', '长挂', '鞋包', '裤装'], high_value_ok=False, desc='单面正挂 · 适配挂装/长挂/鞋包'),
    dict(id='RACK_ISLAND', name='中岛双面挂架', cap=12, accept_tags=['挂装', '长挂'], high_value_ok=False, desc='中岛双面通挂 · 适合畅销挂装'),
    dict(id='RACK_LONG', name='礼服长挂架', cap=6, accept_tags=['长挂', '挂装', '模特套'], high_value_ok=False, desc='高杆长挂 · 适配长裙/礼服/旗袍/风衣'),
    dict(id='RACK_PANTS', name='抽拉/多层裤架', cap=10, accept_tags=['裤装'], high_value_ok=False, desc='专架陈列裤装 · 整齐防皱'),
    dict(id='SHELF_WALL', name='靠墙层板柜', cap=8, accept_tags=['叠装', '小件', '鞋包', '挂装'], high_value_ok=False, desc='多层层板 · 适配针织/叠装/鞋包'),
    dict(id='SHELF_GRID', name='九宫格格子柜', cap=12, accept_tags=['叠装', '小件'], high_value_ok=False, desc='分格收纳 · 适配内衣/家居/小件'),
    dict(id='CABINET_GLASS', name='玻璃防盗展示柜', cap=6, accept_tags=['高价值', '珠宝', '鞋包', '长挂', '叠装', '小件', '挂装'], high_value_ok=True, desc='高价值防盗展柜 · 唯一可陈列珠宝/高价值商品'),
    dict(id='TABLE_SHOW', name='中岛叠装展台', cap=8, accept_tags=['叠装', '重点款', '鞋包', '挂装'], high_value_ok=False, desc='重点主推展台 · 拉升连带浏览'),
    dict(id='MANNEQUIN', name='精品模特台', cap=2, accept_tags=['模特套', '挂装', '长挂'], high_value_ok=False, desc='橱窗高定展示 · 显著提升客单预算'),
    dict(id='WAREHOUSE', name='仓库扩扩容货架', cap=20, accept_tags=['仓储'], high_value_ok=False, desc='后仓扩容 +20 箱/格'),
]
_PROTO_MAP = {p['id']: p for p in FIXTURE_PROTOTYPES}

def _fixture_proto(f):
    code = f['code']
    shape = f['shape']
    if code.startswith('WAREHOUSE_') or code == 'RACK_FABRIC_ROLL_01':
        return 'WAREHOUSE'
    if code.startswith('CABINET_GLASS') or code.startswith('CABINET_JEWELRY') or code == 'SHELF_GLASS_01' or shape in ('glass_case', 'jewelry_case'):
        return 'CABINET_GLASS'
    if code.startswith('MANNEQUIN_') or code.startswith('PLATFORM_') or shape in ('mannequin', 'duo_mannequin'):
        return 'MANNEQUIN'
    if code.startswith('RACK_PANTS') or shape == 'pants_rack':
        return 'RACK_PANTS'
    if code in ('RACK_LONG_DRESS_01', 'RACK_QIPAO_01', 'RACK_TANG_LONG_01'):
        return 'RACK_LONG'
    if code in ('RACK_ISLAND_DOUBLE_01', 'RACK_GANTRY_DOUBLE_01', 'RACK_ROTARY_01'):
        return 'RACK_ISLAND'
    if code.startswith('SHELF_GRID') or code == 'SHELF_DRAWER_01':
        return 'SHELF_GRID'
    if code.startswith('TABLE_') or code == 'BIN_CLEARANCE_01':
        return 'TABLE_SHOW'
    if code.startswith('SHELF_') or code in ('RACK_SHOES_01', 'RACK_BAGS_01', 'RACK_SCARF_01', 'RACK_TIE_01', 'RACK_HAT_01', 'RACK_PEGBOARD_01'):
        return 'SHELF_WALL'
    if f.get('cap', 0) > 0:
        return 'RACK_WALL'
    return 'SERVICE' if f.get('prdCat') == 'service' else 'DECOR'

def _build_fixtures():
    out = [dict(f) for f in CORE_FIXTURES]
    for code, cat, prdCat, name, shape, color, cap, capRule, comfort, budget, price, lvl in _EXTRA_FIXTURES:
        fid = len(out)
        parts = [capRule]
        if comfort: parts.append(f'舒适 +{comfort}')
        if budget: parts.append(f'预算 +{budget}')
        out.append(dict(
            id=fid, code=code, cat=cat, prdCat=prdCat, name=name, lvl=lvl, price=price,
            cap=cap, capRule=capRule, comfort=comfort, budget=budget, shape=shape, color=color,
            desc=' · '.join(parts)
        ))
    for f in out:
        proto = _fixture_proto(f)
        pmeta = _PROTO_MAP.get(proto)
        f['proto'] = proto
        f['acceptTags'] = list(pmeta['accept_tags']) if pmeta else []
        f['highValueOk'] = bool(pmeta['high_value_ok']) if pmeta else False
    return out

FIXTURES_60 = _build_fixtures()
assert len(FIXTURES_60) == 60

# 10 Interior Decor Styles (华丽美观 / 朴素典雅 / 质感时尚)
DECOR_THEMES = [
    dict(id=0, style='华丽美观', name='翡翠鎏金', wall='#194a3f', trim='#d8b36a', floor='#c79f72', accent='#ffe6a8', desc='复古祖母绿墙面配手刷金线'),
    dict(id=1, style='朴素典雅', name='暖陶侘寂', wall='#7b4c39', trim='#d6b994', floor='#ba8f64', accent='#f4dec2', desc='手工暖陶质感与原木温润气息'),
    dict(id=2, style='质感时尚', name='黛蓝轻奢', wall='#294158', trim='#c8ab74', floor='#9e8972', accent='#d8e6f5', desc='深海黛蓝买手店格调配哑光铜'),
    dict(id=3, style='朴素典雅', name='奶油原木', wall='#ddd3bf', trim='#b99a6c', floor='#d7b992', accent='#fffaf0', desc='法式奶油素白与浅橡木舒心氛围'),
    dict(id=4, style='质感时尚', name='暮烟紫奢', wall='#463750', trim='#d6b488', floor='#8f7a72', accent='#ecd6f7', desc='低饱和暮烟紫配镜面香槟金'),
    dict(id=5, style='朴素典雅', name='柔粉雾雅', wall='#a8727d', trim='#ebd2b7', floor='#cfa98c', accent='#ffe7ee', desc='淡樱雾粉柔焦滤镜与素雅线条'),
    dict(id=6, style='华丽美观', name='凡尔赛金殿', wall='#eee3cd', trim='#e5b84b', floor='#e7dccb', accent='#fff2bf', desc='象牙大理石雕花配 24K 鎏金宫廷线'),
    dict(id=7, style='华丽美观', name='玫瑰星河殿', wall='#5a2232', trim='#e6a68c', floor='#784846', accent='#ffd5dc', desc='天鹅绒酒红壁板配玫瑰金华灯'),
    dict(id=8, style='华丽美观', name='琉璃国风堂', wall='#6f2726', trim='#dfb25c', floor='#9c6b47', accent='#ffe5a0', desc='宫墙朱砂红配鎏金藻井与翠玉饰'),
    dict(id=9, style='质感时尚', name='极简秀场白', wall='#dfe2e5', trim='#252a30', floor='#c3c6ca', accent='#ffffff', desc='米兰先锋艺廊水泥白配曜石黑框'),
]
assert len(DECOR_THEMES) == 10

# 6 Floor Zone Types (Ch6.1 PRD: Max 8 total floors = B1×1 + 1F~7F×7; basement/accessories/jewelry strictly max 1 floor!)
FLOOR_ZONES = [
    dict(key='basement', name='B1 地下活动层', short='地下层 B1', maxFloors=1, isBasement=True, cost=1280, waitSec=120, accent='#9e3d58', desc='举办走秀、新品发布会与名人宣传活动（限建 1 层，3 种风格择一不可逆）'),
    dict(key='women', name='女装专区', short='女装区', maxFloors=7, isBasement=False, cost=960, waitSec=90, accent='#d9788e', desc='可叠加扩展 · 法式轻奢、礼服旗袍、通勤与针织分区陈列'),
    dict(key='men', name='男装专区', short='男装区', maxFloors=7, isBasement=False, cost=1060, waitSec=100, accent='#426780', desc='可叠加扩展 · 精裁西装、商务衬衫、户外夹克与新中式唐装'),
    dict(key='kids', name='童装专区', short='童装区', maxFloors=7, isBasement=False, cost=1120, waitSec=100, accent='#e8a54b', desc='可叠加扩展 · 童装矮挂架、公主礼服台、校服与亲子体验区'),
    dict(key='accessories', name='服饰装饰区', short='服饰装饰', maxFloors=1, isBasement=False, cost=1260, waitSec=110, accent='#9f78b8', desc='限建 1 层 · 帽架、丝巾、鞋架、包架与试鞋凳全套搭配区'),
    dict(key='jewelry', name='珠宝专区', short='珠宝区', maxFloors=1, isBasement=False, cost=1580, waitSec=140, accent='#d4a644', desc='限建 1 层 · 防盗丝绒首饰柜、腕表恒温柜与 VIP 鉴赏厅'),
]

# Ch6.2: 5 Standardized Floor Layout Templates (T01-T05)
FLOOR_TEMPLATES = [
    dict(id='T01', name='标准矩形', shelfRatio='60%', orientation='对称双列主轴', desc='动线清晰均衡 · 货架占比 60%', miniGrid='R...R/R.C.R/R...R/.C.C.'),
    dict(id='T02', name='纵深长廊', shelfRatio='55%', orientation='纵向导流回廊', desc='深邃精品画廊 · 货架占比 55%', miniGrid='R...R/R...R/R.C.R/.C.C.'),
    dict(id='T03', name='中岛大厅', shelfRatio='70%', orientation='高密中岛矩阵', desc='最大化陈列密度 · 货架占比 70%', miniGrid='R.C.R/R.C.R/R.C.R/R...R'),
    dict(id='T04', name='双区隔断', shelfRatio='65%', orientation='动静双翼分区', desc='主销与体验分离 · 货架占比 65%', miniGrid='R.E.R/R.C.R/.C.C./R...R'),
    dict(id='T05', name='活动展厅', shelfRatio='50%', orientation='中央展演留白', desc='适配发布与走秀 · 货架占比 50%', miniGrid='E.E.E/R.E.R/R.C.R/..E..'),
]

# Ch6.2 B1 Underground Activity Hall: 3 distinct irreversible styles (pick 1 of 3)
B1_STYLES = [
    dict(id='b1_runway', zone='basement', name='霓裳红毯纵深秀场', area='180㎡', luxury='★★★★★', theme=7, template='T05', orientation='纵深 T 台轴线', rackLimit=12, cost=1280, waitSec=120,
         gridDesc='秀道 60% · 观礼 25% · 通道 15%', bonus='走秀票房 +35%', reputation_bonus=4, budget_bonus=6, miniGrid='E.E.E/R.E.R/R.E.R/.C.C.',
         layout=[[49,-3.5,-1.5,0],[49,3.5,-1.5,0],[46,-3.5,1.2,0],[46,3.5,1.2,0]]),
    dict(id='b1_launch', zone='basement', name='先锋新品发布艺廊', area='210㎡', luxury='★★★★☆', theme=9, template='T05', orientation='横向环幕展厅', rackLimit=16, cost=1420, waitSec=130,
         gridDesc='展陈 55% · 发布会 30% · 通道 15%', bonus='新品发布转化 +25%', reputation_bonus=5, budget_bonus=8, miniGrid='R.R.R/E.C.E/R.R.R/..E..',
         layout=[[37,-3.5,-1.5,0],[37,3.5,-1.5,0],[47,-2.2,1.2,0],[47,2.2,1.2,0]]),
    dict(id='b1_celebrity', zone='basement', name='鎏金名人星光殿堂', area='240㎡', luxury='★★★★★', theme=6, template='T04', orientation='对称双翼星光厅', rackLimit=18, cost=1680, waitSec=150,
         gridDesc='酒会 45% · 高定 40% · 通道 15%', bonus='名人宣传预算 +18', reputation_bonus=6, budget_bonus=18, miniGrid='R.C.R/E.E.E/R.C.R/..E..',
         layout=[[19,-3.5,-1.5,0],[37,3.5,-1.5,0],[50,-2.0,1.2,0],[50,2.0,1.2,0]]),
]

# Ch6.4: 5 Major Store Events (B1 & Floor Promo & Co-op Flash; budget cap, single debit, no stacking)
STORE_EVENTS = [
    dict(id='runway', name='霓裳 T 台走秀', scope='B1', reqB1=True, matchB1='b1_runway', cost=120, baseReward=240, boost=12, sat=8, cd=25, desc='中央红毯模特走秀，B1 秀场票房 +35%，大幅拉升 VIP 会员'),
    dict(id='launch', name='原创新品发布会', scope='B1', reqB1=True, matchB1='b1_launch', cost=150, baseReward=280, boost=16, sat=7, cd=28, desc='媒体买手看秀订货，B1 艺廊转化 +25%，原创款越多奖励越高'),
    dict(id='celebrity', name='名人/VIP 星光接待', scope='B1', reqB1=True, matchB1='b1_celebrity', cost=180, baseReward=320, boost=20, sat=10, cd=30, desc='特邀明星主理人空降，B1 星光厅客流预算 +18 并增全员熟练度'),
    dict(id='floor_promo', name='楼层主题促销', scope='任意楼层', reqB1=False, matchB1='', cost=80, baseReward=160, boost=8, sat=5, cd=20, desc='对当前开业楼层开展主题折扣清仓与客流导流活动'),
    dict(id='coop_flash', name='联机快闪/联合促销', scope='B1/1F', reqB1=False, matchB1='', cost=100, baseReward=210, boost=14, sat=7, cd=24, desc='邀请好友联动造势，好友在场时快闪收益与人气额外 +30%'),
]
B1_EVENTS = STORE_EVENTS

# Ch6.2 1F~7F: 7 distinct non-repeatable styles (exact PRD style_ids!)
UPPER_STYLES = [
    dict(id='f_women_french', zone='women', zoneName='女装区专属', exclusive=True, name='法式高定女装回廊', area='180㎡', luxury='★★★★★', theme=0, template='T01', orientation='纵深对称双排', rackLimit=22, cost=960, waitSec=90,
         gridDesc='挂装 65% · 试衣 20% · 通道 15%', bonus='女装预算 +6 · 口碑 +4', reputation_bonus=4, budget_bonus=6, miniGrid='R...R/R.C.R/R...R/.C.C.',
         layout=[[13,-3.5,-1.5,0],[19,3.5,-1.5,0],[46,-2.5,1.0,0],[32,2.5,1.0,0]]),
    dict(id='f_men_british', zone='men', zoneName='男装区专属', exclusive=True, name='英伦绅士商务长廊', area='180㎡', luxury='★★★★☆', theme=2, template='T02', orientation='纵深西装长廊', rackLimit=20, cost=1060, waitSec=100,
         gridDesc='正装 65% · 试衣 20% · 通道 15%', bonus='男装西装预算 +8 · 口碑 +2', reputation_bonus=2, budget_bonus=8, miniGrid='R...R/R.C.R/R...R/.R.R.',
         layout=[[21,-3.5,-1.5,0],[17,3.5,-1.5,0],[37,-2.5,1.0,0],[46,2.5,1.0,0]]),
    dict(id='f_kids_cloud', zone='kids', zoneName='童装区专属', exclusive=True, name='云朵童趣亲子乐园', area='170㎡', luxury='★★★★☆', theme=3, template='T04', orientation='开阔圆弧动线', rackLimit=20, cost=1120, waitSec=100,
         gridDesc='童架 60% · 亲子 25% · 通道 15%', bonus='亲子口碑 +6 · 预算 +4', reputation_bonus=6, budget_bonus=4, miniGrid='R...R/R.C.R/E.C.E/.R.R.',
         layout=[[23,-3.5,-1.5,0],[48,3.5,-1.5,0],[27,-2.5,1.0,0],[32,2.5,1.0,0]]),
    dict(id='f_jewel_versailles', zone='jewelry', zoneName='珠宝区专属', exclusive=True, name='凡尔赛鎏金珍宝殿', area='200㎡', luxury='★★★★★', theme=6, template='T04', orientation='殿堂中轴防盗展阵', rackLimit=16, cost=1580, waitSec=140,
         gridDesc='珍宝柜 60% · VIP 25% · 通道 15%', bonus='珠宝预算 +14 · 口碑 +6', reputation_bonus=6, budget_bonus=14, miniGrid='R.C.R/R.E.R/R.C.R/..E..',
         layout=[[39,-3.5,-1.5,0],[39,3.5,-1.5,0],[37,-2.5,1.0,0],[37,2.5,1.0,0]]),
    dict(id='f_acc_buyer', zone='accessories', zoneName='服饰装饰专属', exclusive=True, name='买手衣帽鞋配饰廊', area='186㎡', luxury='★★★★☆', theme=4, template='T03', orientation='鞋帽包双翼展廊', rackLimit=24, cost=1260, waitSec=110,
         gridDesc='鞋帽包 65% · 试鞋 20% · 通道 15%', bonus='连带加购 +18% · 预算 +6', reputation_bonus=4, budget_bonus=6, miniGrid='R...R/R.C.R/E.C.E/R...R',
         layout=[[40,-3.5,-1.5,0],[41,3.5,-1.5,0],[50,-2.5,1.0,0],[42,2.5,1.0,0]]),
    dict(id='f_general_milan', zone='omni', zoneName='全品类通用 A', exclusive=False, name='米兰极简高密买手厅', area='220㎡', luxury='★★★★☆', theme=9, template='T03', orientation='横向高密度矩阵', rackLimit=26, cost=1380, waitSec=120,
         gridDesc='全品类货架 75% · 中岛 15% · 通道 10%', bonus='货架上限 26 组 · 预算 +6', reputation_bonus=2, budget_bonus=6, miniGrid='R.C.R/R.C.R/R.C.R/R...R',
         layout=[[13,-3.5,-1.5,0],[14,3.5,-1.5,0],[25,-3.5,1.0,0],[34,3.5,1.0,0]]),
    dict(id='f_general_liuli', zone='omni', zoneName='全品类通用 B', exclusive=False, name='琉璃新中式综合雅阁', area='200㎡', luxury='★★★★★', theme=8, template='T01', orientation='对称庭院回廊', rackLimit=22, cost=1460, waitSec=125,
         gridDesc='综合展陈 60% · 沙龙 25% · 通道 15%', bonus='全品类预算 +10 · 口碑 +6', reputation_bonus=6, budget_bonus=10, miniGrid='R.E.R/R.C.R/R.E.R/..E..',
         layout=[[20,-3.5,-1.5,0],[22,3.5,-1.5,0],[38,-2.5,1.0,0],[50,2.5,1.0,0]]),
]

# Legacy style ID migration map
LEGACY_STYLE_MAP = {
    'women_atelier': 'f_women_french',
    'men_savile': 'f_men_british',
    'kids_cloud': 'f_kids_cloud',
    'jewelry_vault': 'f_jewel_versailles',
    'acc_gallery': 'f_acc_buyer',
    'omni_minimal': 'f_general_milan',
    'omni_guofeng': 'f_general_liuli',
}

# Ch5.1: 7 Customer Segments (each visitor binds 1 primary segment + 1 secondary preference tag)
CUSTOMER_SEGMENTS = [
    dict(id='commute', name='通勤', secondary='简约耐看', tags=['通勤', '商务', '日常'], budgetMul=1.02, priceWeight=1.0, color='#3a647a'),
    dict(id='formal', name='礼服', secondary='高级面料', tags=['宴会', '礼服', '轻奢', '约会'], budgetMul=1.22, priceWeight=0.85, color='#8f3548'),
    dict(id='value', name='性价比', secondary='实用百搭', tags=['日常', '休闲', '百搭'], budgetMul=1.00, priceWeight=1.25, color='#4b7a52'),
    dict(id='family', name='亲子', secondary='舒适亲肤', tags=['亲子', '校园', '居家', '运动'], budgetMul=1.04, priceWeight=1.0, color='#d98a3c'),
    dict(id='guofeng', name='新中式/结婚', secondary='国风刺绣', tags=['新中式', '国风', '婚礼', '节日'], budgetMul=1.26, priceWeight=0.88, color='#a83232'),
    dict(id='trend', name='潮流', secondary='设计廓形', tags=['街头', '潮流', '年轻', '法式'], budgetMul=1.10, priceWeight=0.95, color='#6c4b8a'),
    dict(id='resort', name='度假', secondary='轻盈透气', tags=['度假', '拍照', '春夏', '约会'], budgetMul=1.08, priceWeight=0.98, color='#3a827d'),
]

# V2.0 Invite-Only Friend Co-op Services (strictly 4 services; 1 role per friend at a time)
COOP_SERVICES = [
    dict(id='收银', name='收银', icon='cash', desc='协助连续扫码收款装袋，分担高峰结账压力', defaultWage=30, minWage=10, maxWage=120, durations=[180,300,600]),
    dict(id='推销宣传', name='推销宣传', icon='call', desc='店外喇叭宣传与店内持衣推介，拉升客流与预算', defaultWage=25, minWage=10, maxWage=120, durations=[180,300,600]),
    dict(id='服务台服务', name='服务台服务', icon='tea', desc='接待咨询、奉茶安抚排队并整理试衣间留件', defaultWage=25, minWage=10, maxWage=120, durations=[180,300,600]),
    dict(id='理货', name='理货', icon='box', desc='门口扛箱补货与快速陈列上架，保持货架充盈', defaultWage=25, minWage=10, maxWage=120, durations=[180,300,600]),
]

# V2.0 Player Movement Speed Upgrades (default medium speed Lv.1 -> up to Lv.5)
SPEED_LEVELS = [
    dict(level=1, name='默认中速', speed=3.0, cost=0, desc='初始舒适步行速度（3.0 m/s）'),
    dict(level=2, name='轻快步伐', speed=3.4, cost=280, desc='理货与巡店效率 +13%（3.4 m/s）'),
    dict(level=3, name='敏捷理货', speed=3.8, cost=560, desc='跨区补货与招待提速 +27%（3.8 m/s）'),
    dict(level=4, name='疾风顾问', speed=4.2, cost=980, desc='多层高节奏经营利器（4.2 m/s）'),
    dict(level=5, name='闪影店长', speed=4.6, cost=1580, desc='旗舰满配巅峰移动速度（4.6 m/s）'),
]

# V2.0 Chain Store Specs (1 flagship + max 2 branches = 3 stores; crisis sale irreversible)
BRANCH_SPECS = [
    dict(idx=0, name='总店 · 人靠衣装旗舰馆', openCost=0, reqLevel=1, reqSales=0, sellable=False),
    dict(idx=1, name='分店 1 · 都市轻奢馆', openCost=1400, reqLevel=3, reqSales=600, sellable=True),
    dict(idx=2, name='分店 2 · 潮流高定馆', openCost=2200, reqLevel=5, reqSales=1800, sellable=True),
]

# 5 Blueprint Layout Examples per Zone (30 presets total; irreversible once selected & locked!)
def _make_zone_blueprints():
    specs = {
        'basement': [
            ('霓裳红毯纵深秀场', 7, '纵深 T 台轴线', 12, '活动区 60% · 展陈 25% · 通道 15%', '走秀票房 +35%', 'E.E.E/R.E.R/R.E.R/.C.C.', [[49,-3.5,-1.5,0],[49,3.5,-1.5,0],[46,-3.5,1.2,0],[46,3.5,1.2,0]]),
            ('原创设计艺术画廊', 9, '横向画廊展厅', 16, '展陈 55% · 互动 30% · 通道 15%', '原创溢价 +25%', 'R.R.R/E.C.E/R.R.R/..E..', [[37,-3.5,-1.5,0],[37,3.5,-1.5,0],[47,-2.2,1.2,0],[47,2.2,1.2,0]]),
            ('国风琉璃发布殿堂', 8, '环绕回廊剧场', 14, '活动区 50% · 国风展 35% · 通道 15%', '满意度 +8', 'R.E.R/E.C.E/R.E.R/.R.R.', [[20,-3.5,-1.5,0],[22,3.5,-1.5,0],[49,0,1.2,0]]),
            ('凡尔赛奢华VIP酒会厅', 6, '对称双翼沙龙', 15, '酒会 45% · 高定 40% · 通道 15%', 'VIP 客单 +12', 'R.C.R/E.E.E/R.C.R/..E..', [[19,-3.5,-1.5,0],[37,3.5,-1.5,0],[50,-2.0,1.2,0],[50,2.0,1.2,0]]),
            ('先锋暗夜快闪秀场', 2, '十字聚光秀道', 18, '快闪 40% · 活动 45% · 通道 15%', '街区人气 +15', '.E.E./R.E.R/E.C.E/R...R', [[14,-3.5,-1.5,0],[41,3.5,-1.5,0],[51,0,1.2,0]]),
        ],
        'women': [
            ('法式对称经典主厅', 0, '纵深对称双排', 18, '货架 65% · 试穿 20% · 通道 15%', '陈列均衡 · 预算 +4', 'R...R/R.C.R/R...R/.C.C.', [[13,-3.5,-1.5,0],[19,3.5,-1.5,0],[46,-2.5,1.0,0],[32,2.5,1.0,0]]),
            ('高定礼服奢华回廊', 6, '回字形礼服长廊', 16, '礼服 55% · 沙龙 30% · 通道 15%', '礼服高客单 +8', 'R.R.R/R.E.R/R.C.R/..E..', [[19,-3.5,-1.5,0],[37,3.5,-1.5,0],[20,-2.5,1.0,0],[50,2.5,1.0,0]]),
            ('快时尚高密中岛阵', 9, '横向高密度矩阵', 24, '货架 75% · 中岛 15% · 通道 10%', '货架上限 24 组', 'R.C.R/R.C.R/R.C.R/R...R', [[13,-3.5,-1.5,0],[14,3.5,-1.5,0],[25,-3.5,1.0,0],[34,3.5,1.0,0]]),
            ('温柔奶油沙龙雅室', 3, 'L型动线休闲厅', 15, '陈列 50% · 休憩 35% · 通道 15%', '排队耐心 +10s', 'R.R../R.C.E/R...E/.E.C.', [[16,-3.5,-1.5,0],[27,3.5,-1.5,0],[50,-2.5,1.0,0],[30,2.5,1.0,0]]),
            ('玫瑰星河国风名媛馆', 7, '双翼礼服+旗袍区', 20, '旗袍 45% · 展柜 35% · 通道 20%', '满意度 +6 · 预算 +5', 'R.E.R/R.C.R/.C.C./R...R', [[20,-3.5,-1.5,0],[38,3.5,-1.5,0],[49,0,1.0,0]]),
        ],
        'men': [
            ('英伦绅士商务轴线', 2, '纵深西装长廊', 18, '正装 65% · 试衣 20% · 通道 15%', '西装预算 +6', 'R...R/R.C.R/R...R/.R.R.', [[21,-3.5,-1.5,0],[17,3.5,-1.5,0],[37,-2.5,1.0,0],[46,2.5,1.0,0]]),
            ('工业风潮牌买手阵', 9, '横向街头开放厅', 22, '挂通 70% · 堆头 15% · 通道 15%', '货架上限 22 组', 'R.C.R/R.C.R/C...C/R...R', [[14,-3.5,-1.5,0],[18,3.5,-1.5,0],[31,-2.5,1.0,0],[34,2.5,1.0,0]]),
            ('新中式雅士唐装阁', 8, '对称庭院回廊', 16, '唐装 55% · 茶歇 30% · 通道 15%', '口碑与满意度 +6', 'R.E.R/R.C.R/R.E.R/..E..', [[22,-3.5,-1.5,0],[21,3.5,-1.5,0],[43,-2.5,1.0,0],[50,2.5,1.0,0]]),
            ('暖陶极简男装空间', 1, '宽通道舒适布局', 16, '叠装 55% · 休闲 30% · 通道 15%', '舒适度 +8', 'R.R../R.C.R/..E.R/R...R', [[25,-3.5,-1.5,0],[17,3.5,-1.5,0],[28,-2.5,1.0,0],[41,2.5,1.0,0]]),
            ('黑金高定礼服绅士厅', 4, '聚光环绕展厅', 18, '高定 60% · VIP 25% · 通道 15%', '高客单 +9', 'R.C.R/E.C.E/R...R/.C.C.', [[19,-3.5,-1.5,0],[37,3.5,-1.5,0],[43,-2.5,1.0,0],[46,2.5,1.0,0]]),
        ],
        'kids': [
            ('云朵童趣亲子主厅', 3, '开阔圆弧动线', 18, '童架 60% · 游玩 25% · 通道 15%', '亲子满意度 +7', 'R...R/R.C.R/E.C.E/.R.R.', [[23,-3.5,-1.5,0],[48,3.5,-1.5,0],[27,-2.5,1.0,0],[32,2.5,1.0,0]]),
            ('童话公主礼服沙龙', 5, '梦幻中岛花厅', 16, '礼服 50% · 打卡 35% · 通道 15%', '礼服转化 +6', 'R.E.R/R.C.R/.E.E./R...R', [[48,-3.5,-1.5,0],[38,3.5,-1.5,0],[23,-2.5,1.0,0],[50,2.5,1.0,0]]),
            ('活力校园高密卖场', 0, '双通道高容量', 22, '货架 75% · 叠装 15% · 通道 10%', '货架上限 22 组', 'R.C.R/R.C.R/R.C.R/R...R', [[23,-3.5,-1.5,0],[13,3.5,-1.5,0],[27,-2.5,1.0,0],[34,2.5,1.0,0]]),
            ('国风小小汉服馆', 8, '对称雅致小堂', 16, '汉服 55% · 展示 30% · 通道 15%', '节日人气 +8', 'R.R.R/E.C.E/R...R/.C.C.', [[48,-3.5,-1.5,0],[23,3.5,-1.5,0],[20,-2.5,1.0,0],[38,2.5,1.0,0]]),
            ('森林暖木游乐展厅', 1, 'L型亲子陪伴区', 15, '童装 50% · 休憩 35% · 通道 15%', '耐心 +12s', 'R.R../R.C.E/R.E.E/.C.C.', [[23,-3.5,-1.5,0],[28,3.5,-1.5,0],[50,-2.5,1.0,0],[48,2.5,1.0,0]]),
        ],
        'accessories': [
            ('法式鞋包配饰一条街', 0, '鞋区+包区双翼', 20, '鞋包 65% · 试鞋 20% · 通道 15%', '加购率 +18%', 'R...R/R.C.R/E.C.E/R...R', [[40,-3.5,-1.5,0],[41,3.5,-1.5,0],[50,-2.5,1.0,0],[42,2.5,1.0,0]]),
            ('买手店潮流配饰矩阵', 9, '横向洞洞板展墙', 24, '小件 75% · 中岛 15% · 通道 10%', '货架上限 24 组', 'R.C.R/R.C.R/R.C.R/.C.C.', [[45,-3.5,-1.5,0],[44,3.5,-1.5,0],[40,-2.5,1.0,0],[41,2.5,1.0,0]]),
            ('柔粉名媛丝巾礼帽馆', 5, '圆台丝巾花厅', 18, '丝巾帽 60% · 试戴 25% · 通道 15%', '满意度 +6', 'R.E.R/R.C.R/.C.C./R...R', [[42,-3.5,-1.5,0],[44,3.5,-1.5,0],[47,-2.5,1.0,0],[38,2.5,1.0,0]]),
            ('绅士皮具鞋履沙龙', 2, '沉稳皮具回廊', 18, '鞋包 60% · 试鞋凳 25% · 通道 15%', '高客单 +7', 'R.R.R/R.E.R/R.C.R/..E..', [[40,-3.5,-1.5,0],[43,3.5,-1.5,0],[41,-2.5,1.0,0],[50,2.5,1.0,0]]),
            ('玫瑰金轻奢饰品广场', 7, '星芒中岛环布', 20, '展柜 65% · 镜区 20% · 通道 15%', '客单预算 +8', 'R.C.R/E.C.E/R.C.R/..E..', [[38,-3.5,-1.5,0],[41,3.5,-1.5,0],[45,-2.5,1.0,0],[47,2.5,1.0,0]]),
        ],
        'jewelry': [
            ('凡尔赛鎏金珠宝殿堂', 6, '殿堂中轴防盗展阵', 16, '首饰柜 60% · VIP 25% · 通道 15%', '珠宝溢价 +12%', 'R.C.R/R.E.R/R.C.R/..E..', [[39,-3.5,-1.5,0],[39,3.5,-1.5,0],[37,-2.5,1.0,0],[37,2.5,1.0,0]]),
            ('暮烟紫奢高定鉴赏厅', 4, '私密环形鉴赏室', 14, '珍宝柜 55% · 鉴赏 30% · 通道 15%', 'VIP 成交 +10', 'R.E.R/E.C.E/R.E.R/..C..', [[39,-3.5,-1.5,0],[38,3.5,-1.5,0],[50,0,1.0,0]]),
            ('翡翠国风玉器典藏馆', 8, '中式博古对称厅', 16, '玉器柜 60% · 茶歇 25% · 通道 15%', '国风口碑 +8', 'R.R.R/R.C.R/E...E/.C.C.', [[39,-3.5,-1.5,0],[37,3.5,-1.5,0],[47,-2.5,1.0,0],[39,2.5,1.0,0]]),
            ('极简黑金钟表艺廊', 9, '先锋线性橱窗廊', 18, '玻璃柜 70% · 通道 30%', '货架上限 18 组', 'R...R/R.C.R/R.C.R/R...R', [[37,-3.5,-1.5,0],[39,3.5,-1.5,0],[38,-2.5,1.0,0],[39,2.5,1.0,0]]),
            ('玫瑰星河婚嫁钻戒馆', 7, '双翼浪漫婚嫁沙龙', 16, '钻戒柜 55% · 打卡 30% · 通道 15%', '满意度 +8 · 预算 +10', 'R.E.R/R.C.R/R.E.R/.C.C.', [[39,-3.5,-1.5,0],[39,3.5,-1.5,0],[49,-2.5,1.0,0],[50,2.5,1.0,0]]),
        ],
    }
    out = {}
    for zkey, rows in specs.items():
        out[zkey] = [
            dict(id=idx, zone=zkey, name=nm, theme=th, orientation=ori, rackLimit=lim, gridDesc=gd, bonus=bn, miniGrid=mg, layout=lay)
            for idx, (nm, th, ori, lim, gd, bn, mg, lay) in enumerate(rows)
        ]
    return out

FLOOR_BLUEPRINTS = _make_zone_blueprints()

STAFF_ROLES = [
    dict(id='cashier', name='收银专员', icon='cash', hireCost=180, dailyWage=80, perk='日薪 ¥80 · 收银收益加成 +3%/级 · 自动提速', color='#21594c'),
    dict(id='merchandiser', name='陈列理货员', icon='shirt', hireCost=160, dailyWage=80, perk='日薪 ¥80 · 自动整理理货 · 货架人气加成', color='#8c5c34'),
    dict(id='tailor', name='高级裁缝师', icon='cut', hireCost=220, dailyWage=100, perk='日薪 ¥100 · 改衣与高定奖励 +¥8/级', color='#7d3b4d'),
    dict(id='stylist', name='导购造型师', icon='star', hireCost=200, dailyWage=100, perk='日薪 ¥100 · 全店顾客消费预算 +2/级', color='#345878'),
    dict(id='promoter', name='迎宾宣传员', icon='call', hireCost=150, dailyWage=80, perk='日薪 ¥80 · 街区客流与排队耐心 +3s/级', color='#b56b38'),
    dict(id='barista', name='茶歇咖啡师', icon='tea', hireCost=190, dailyWage=90, perk='日薪 ¥90 · 全店满意度维持与茶歇加成', color='#4e7356'),
]

STAFF_NAMES = ['沈念安','顾清辞','林婉柔','陆景明','苏星禾','周屿白','温知夏','程慕远','许青栀','叶知秋','江砚辞','唐糖']

COMMISSIONS = [
    dict(id=0, npc='林婉清', title='林婉清的春日首单', desc='解锁任意 1 件女装新品并成交，或完成林婉清首章次日回访', rewardCash=260, rewardXp=25, rewardSat=4),
    dict(id=1, npc='周先生', title='精英男装橱窗筹备', desc='解锁男装区或 2F 楼层，让绅士客群光临', rewardCash=340, rewardXp=30, rewardSat=5),
    dict(id=2, npc='乐乐妈妈', title='童趣乐园开业心愿', desc='拥有至少 6 件家具设施或解锁童装/饰品款', rewardCash=300, rewardXp=28, rewardSat=5),
    dict(id=3, npc='室内设计周刊', title='装潢美学评鉴', desc='将店内装潢切换为任意新风格（10 种任选）', rewardCash=220, rewardXp=20, rewardSat=6),
    dict(id=4, npc='金牌店长协会', title='专业团队养成计划', desc='雇佣至少 1 名店内员工并完成 1 次熟练度培训', rewardCash=380, rewardXp=40, rewardSat=5),
    dict(id=5, npc='时尚杂志主编', title='春日街 T 台大秀', desc='在店内举办 1 场 3D 霓裳 T 台走秀', rewardCash=450, rewardXp=45, rewardSat=8),
]
