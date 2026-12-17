# Shared deterministic V1.3 fashion catalog:
# 200 items (50 women, 50 men, 50 kids, 50 accessories),
# 60 3D fixtures, 10 interior decor themes, 6 staff roles, and VIP story commissions.

DEPTS = [
    dict(id=0, key='women', name='女装区', short='女装', floor=1, accent='#d9788e'),
    dict(id=1, key='men', name='男装区', short='男装', floor=2, accent='#426780'),
    dict(id=2, key='kids', name='童装区', short='童装', floor=3, accent='#e8a54b'),
    dict(id=3, key='acc', name='服饰饰品', short='饰品', floor=2, accent='#9f78b8'),
]

BASE_SIX = [
    dict(id=0, dept=0, kind=0, name='桃花短衫', maker='棉禾制衣', cost=34, price=68, lvl=1, color='#d77d68', pattern=0, sub='上衣'),
    dict(id=1, dept=0, kind=1, name='青黛半裙', maker='青黛织造', cost=46, price=88, lvl=1, color='#58839b', pattern=1, sub='半裙'),
    dict(id=2, dept=0, kind=2, name='杏色旗袍', maker='锦绣坊', cost=60, price=118, lvl=2, color='#bf804c', pattern=2, sub='旗袍'),
    dict(id=3, dept=0, kind=3, name='云纱长裙', maker='云锦织社', cost=72, price=142, lvl=2, color='#c999a8', pattern=1, sub='长裙'),
    dict(id=4, dept=1, kind=4, name='墨竹风衣', maker='竹影工坊', cost=86, price=168, lvl=3, color='#335147', pattern=0, sub='外套'),
    dict(id=5, dept=0, kind=5, name='月白汉裳', maker='兰亭霓裳', cost=105, price=208, lvl=4, color='#a9c1c7', pattern=3, sub='国风'),
]

_W_ADJ = ['丝绒','真丝','法式','轻奢','樱雾','月桂','山茶','鎏金','苏绣','珍珠','雪纺','羊绒','亚麻','碎花','星纱','云锦','黛玉','海棠','青岚','琉璃','初雪','琥珀','玫瑰','松烟','竹韵']
_W_NOUN = [
    ('法式衬衫',0,42,84),('鱼尾半裙',1,50,98),('改良旗袍',2,78,154),('缎面礼裙',3,115,228),('双面呢大衣',4,126,248),
    ('国风披帛裙',5,112,220),('针织开衫',0,48,96),('百褶中裙',1,52,102),('香云纱旗袍',2,92,182),('高定晚礼服',3,155,310),
    ('泡泡袖衬衣',0,45,90),('格纹A字裙',1,49,96),('立领茶服',5,84,166),('真丝吊带裙',3,88,174),('收腰小西装',4,96,190),
    ('小香风外套',4,108,214),('蕾丝上衣',0,54,106),('马面裙',1,86,170),('盘扣长衫',2,76,150),('仙气纱裙',3,94,186),
    ('莫代尔罩衫',0,38,76),('牛仔包臀裙',1,46,92),('织锦马甲',0,62,124),('垂感阔腿套裙',3,79,158),('赫本风大衣',4,132,262),
]
_W_COL = ['#d9788e','#e2a4b0','#8f3c4e','#d9986a','#6b8f7e','#486d87','#b692c4','#e4d4b7','#2e4740','#c96a58']

_M_ADJ = ['英伦','极简','绅士','商务','精纺','水洗','都市','暗纹','爵士','工装','重磅','山系','复古','廓形','儒雅','碳灰','松石','靛蓝','驼绒','海军','猎装','雅致','墨韵','玄铁','云端']
_M_NOUN = [
    ('牛津衬衫',0,46,92),('精裁西装',4,128,256),('机能夹克',4,88,176),('羊绒毛衣',0,74,148),('长款风衣',4,118,236),
    ('新中式唐装',5,94,188),('亚麻立领衫',0,52,104),('飞行员夹克',4,92,184),('重磅卫衣',0,56,112),('双排扣大衣',4,138,276),
    ('商务马甲',0,64,128),('条纹POLO',0,44,88),('针织背心',0,48,96),('灯芯绒外套',4,84,168),('复古猎装',4,104,208),
    ('真丝礼服衫',0,78,156),('防风冲锋衣',4,98,196),('牛仔工装衫',0,58,116),('中山装外套',5,110,220),('高领打底衫',0,42,84),
    ('亚麻休闲西装',4,106,212),('提花针织衫',0,68,136),('皮质机车衣',4,146,292),('盘扣儒衫',5,86,172),('轻薄防晒衣',0,49,98),
]
_M_COL = ['#2f495e','#38444d','#5e4a3a','#2c4c42','#786855','#1f2730','#4d5e72','#8a7254','#3d3a4b','#5f6f65']

_K_ADJ = ['童趣','云朵','糖果','星光','小熊','森系','学院','樱桃','彩虹','萌兔','暖阳','海洋','泡泡','奶油','松果','花园','青苹果','小鹿','蜜桃','铃兰','波点','甜心','风车','晴空','奇幻']
_K_NOUN = [
    ('背带小裙',1,34,68),('萌趣连帽衫',0,32,64),('小绅士西装',4,58,116),('公主蓬蓬裙',3,62,124),('国风小棉袄',5,54,108),
    ('学院针织衫',0,36,72),('彩虹条纹衫',0,28,56),('牛仔背带装',3,42,84),('小海盗夹克',4,48,96),('汉服小童袍',5,56,112),
    ('碎花娃娃裙',3,40,80),('毛绒小马甲',0,38,76),('运动套装',0,44,88),('软萌斗篷',4,52,104),('蕾丝礼服裙',3,68,136),
    ('小鸭雨衣风衣',4,46,92),('格子衬衫',0,30,60),('百褶校服裙',1,35,70),('云朵家居服',0,29,58),('灯笼袖上衣',0,33,66),
    ('小骑士外套',4,55,110),('蝴蝶结连衣裙',3,49,98),('刺绣拜年服',5,64,128),('条纹毛衣',0,37,74),('童话斗篷裙',3,59,118),
]
_K_COL = ['#f2b866','#e98c9a','#73b7d4','#88c498','#d59be0','#f29b6d','#f5d76e','#7aa6db','#e48b78','#92cbb8']

_A_ADJ = ['法式','鎏金','淡水','复古','轻奢','丝缎','翡翠','星芒','云纹','琥珀','玫瑰','优雅','手工','极简','钻彩','琉璃','织锦','蜜蜡','黑曜','珍珠','绒面','雕花','苏绣','晨露','星河']
_A_NOUN = [
    ('真丝方巾',10,26,56),('复古贝雷帽',11,30,64),('托特手提包',12,68,138),('珍珠锁骨链',13,54,112),('猫眼墨镜',14,38,78),
    ('羊绒围巾',10,44,92),('编织草帽',11,28,58),('链条斜挎包',12,78,158),('翡翠胸针',13,62,128),('复古腕表',14,88,178),
    ('蝴蝶结发簪',13,22,48),('小羊皮手套',10,36,74),('链条腰带',14,32,68),('珍珠耳坠',13,42,86),('手绘团扇',10,24,52),
    ('丝绒发箍',11,20,44),('法棍腋下包',12,72,146),('鎏金手镯',13,58,118),('玳瑁平光镜',14,34,72),('苏绣香囊',12,28,58),
    ('宽檐礼帽',11,46,94),('鳄鱼纹钱夹',12,52,106),('蓝宝石吊坠',13,92,188),('黄铜袖扣',14,40,82),('长款飘带巾',10,29,60),
]
_A_COL = ['#d9a653','#c96b7e','#488276','#5c6ea8','#b884c4','#8f533a','#e0c896','#313c44','#d4805e','#7baeb5']

def _build_catalog():
    items = list(BASE_SIX)
    # Women 6..49 (44 more -> total 49+1=50 women; note id 4 is men's coat so add 45 women, 49 men, 50 kids, 50 acc = 200!)
    # Exact distribution: BASE_SIX has 5 women (0,1,2,3,5) + 1 men (4).
    # Add 45 women (6..50), 49 men (51..99), 50 kids (100..149), 50 acc (150..199) => exact 50/50/50/50 = 200!
    def add_group(dept, count, adjs, nouns, cols, makers):
        for n in range(count):
            idx = len(items)
            noun, kind, c, p = nouns[n % len(nouns)]
            adj = adjs[(n * 3 + n // len(nouns)) % len(adjs)]
            name = adj + noun
            if any(x['name'] == name for x in items):
                name = adjs[(n + 7) % len(adjs)] + noun + '·' + str(n % 9 + 1)
            bump = (n // len(nouns)) * 12
            lvl = min(6, 1 + n // 9)
            items.append(dict(
                id=idx, dept=dept, kind=kind, name=name,
                maker=makers[n % len(makers)],
                cost=c + bump, price=p + bump * 2, lvl=lvl,
                color=cols[(n * 5 + dept) % len(cols)],
                pattern=n % 4, sub=noun[-2:]
            ))
    add_group(0, 45, _W_ADJ, _W_NOUN, _W_COL, ['花间高定','锦绣坊','云锦织社','苏绣艺馆','巴黎沙龙'])
    add_group(1, 49, _M_ADJ, _M_NOUN, _M_COL, ['绅士裁缝社','竹影工坊','伦巴第西服','极简男装社','玄墨工坊'])
    add_group(2, 50, _K_ADJ, _K_NOUN, _K_COL, ['云朵童装社','糖果织造','星光幼坊','森系童品','童话工坊'])
    add_group(3, 50, _A_ADJ, _A_NOUN, _A_COL, ['花间珠宝屋','丝韵配饰社','鎏金皮具坊','星芒钟表馆','苏绣饰品阁'])
    return items

CATALOG_200 = _build_catalog()
assert len(CATALOG_200) == 200

# 60 3D Fixtures (0..10 match original 11 exact IDs; 11..59 add 49 new 3D fixtures!)
CORE_FIXTURES = [
    dict(id=0, cat='rack', name='黄铜衣架', lvl=1, price=65, cap=6, comfort=0, budget=0, shape='rack', color='#c59b52', desc='可陈列 6 件'),
    dict(id=1, cat='cabinet', name='胡桃木货柜', lvl=2, price=140, cap=6, comfort=1, budget=1, shape='cabinet', color='#6b442a', desc='木质顶柜 · 可陈列 6 件'),
    dict(id=2, cat='decor', name='绿植盆栽', lvl=1, price=25, cap=0, comfort=5, budget=0, shape='plant', color='#4b7a52', desc='绿意装饰 · 舒缓顾客心情'),
    dict(id=3, cat='decor', name='软垫长凳', lvl=2, price=55, cap=0, comfort=5, budget=0, shape='bench', color='#b77947', desc='休息长凳 · 延长排队耐心'),
    dict(id=4, cat='cabinet', name='中岛叠衣台', lvl=2, price=165, cap=8, comfort=1, budget=2, shape='island', color='#7d5336', desc='中岛叠衣展示 · 可陈列 8 件'),
    dict(id=5, cat='mannequin', name='橱窗模特台', lvl=2, price=150, cap=2, comfort=1, budget=4, shape='mannequin', color='#d8c5a8', desc='精品 3D 人台 · 提升顾客预算 +4'),
    dict(id=6, cat='service', name='自助收银机', lvl=3, price=240, cap=0, comfort=2, budget=0, shape='kiosk', color='#21544a', desc='触屏快速结账 · 高峰自动分流'),
    dict(id=7, cat='service', name='花间扭蛋机', lvl=3, price=190, cap=0, comfort=3, budget=2, shape='gacha', color='#e6c779', desc='投币抽盲盒 · 顾客消费额外返现'),
    dict(id=8, cat='decor', name='艺术落地镜', lvl=1, price=85, cap=0, comfort=5, budget=1, shape='mirror', color='#c9a35a', desc='全身复古铜镜 · 提升试衣氛围'),
    dict(id=9, cat='service', name='花间打卡花墙', lvl=2, price=210, cap=0, comfort=8, budget=4, shape='photo', color='#d97890', desc='玫瑰花墙与补光灯 · 打卡赚 ¥20'),
    dict(id=10, cat='service', name='香氛茶歇吧台', lvl=3, price=230, cap=0, comfort=8, budget=2, shape='tea', color='#245549', desc='香氛茶歇吧台 · 奉茶安抚排队 +6'),
]

_EXTRA_FIXTURES = [
    # 11..21 Racks (11 more -> 12 racks)
    ('rack','法式拱门衣架','arch_rack','#d4af66',6,2,2,110,1),
    ('rack','黑铁极简龙门架','rack','#2c3238',6,1,2,95,1),
    ('rack','玫瑰金旋转衣架','round_rack','#d7989f',8,2,3,155,2),
    ('rack','绅士胡桃西装架','cabinet','#563722',6,2,3,160,2),
    ('rack','云朵童装彩虹架','arch_rack','#7cb8d8',6,3,2,125,2),
    ('rack','双层立体挂衣架','rack','#b89254',8,1,2,145,2),
    ('rack','国风竹节衣架','rack','#587a58',6,3,2,130,2),
    ('rack','大理石底座挂架','arch_rack','#e7dfd0',6,2,4,185,3),
    ('rack','复古铜管礼服架','arch_rack','#a6773c',6,2,4,195,3),
    ('rack','霓虹秀场挂衣架','rack','#6286e8',8,3,4,220,4),
    ('rack','高定水晶陈列架','arch_rack','#e8d9a8',8,4,5,260,5),
    # 22..31 Cabinets & Accessory Showcases (10 more -> 12 cabinets)
    ('cabinet','玻璃珠宝饰品柜','glass_case','#d8e9ec',6,2,4,175,2),
    ('cabinet','鎏金包包阶梯台','step_stand','#c69b54',8,2,4,190,2),
    ('cabinet','丝巾立式展示塔','tower','#d98499',6,2,3,150,2),
    ('cabinet','绅士帽饰陈列柱','tower','#425a70',6,2,3,145,2),
    ('cabinet','墨镜旋转展柜','glass_case','#34464e',6,2,3,165,3),
    ('cabinet','大理石岛台展柜','island','#eae2d3',8,3,4,215,3),
    ('cabinet','法式雕花陈列柜','cabinet','#e2d4bc',6,3,3,195,3),
    ('cabinet','童趣积木叠衣台','island','#e8a54b',8,4,2,170,2),
    ('cabinet','高定腕表恒温柜','glass_case','#233834',6,3,6,265,4),
    ('cabinet','奢华顶天衣帽柜','cabinet','#4d2f24',8,3,5,280,5),
    # 32..40 Mannequins & Window Displays (9 more -> 10 mannequins)
    ('mannequin','绅士西装人台','mannequin','#3a5266',2,1,5,165,2),
    ('mannequin','童装萌趣人台','mannequin','#f0be74',2,2,4,140,2),
    ('mannequin','双人情侣橱窗台','duo_mannequin','#d5a28c',4,3,6,245,3),
    ('mannequin','发光旋转展示台','mannequin','#e8d396',2,3,6,230,3),
    ('mannequin','婚纱高定圆台','mannequin','#f6edf0',2,4,8,295,4),
    ('mannequin','汉服国风人台','mannequin','#6e9b93',2,3,6,210,3),
    ('mannequin','饰品半身颈模台','glass_case','#e5d5bc',4,2,5,175,2),
    ('mannequin','亲子三口陈列台','duo_mannequin','#88b89b',4,4,7,275,4),
    ('mannequin','T台聚光主角台','mannequin','#d6a64c',2,5,9,320,5),
    # 41..46 Service Devices (6 more -> 10 services)
    ('service','智能试衣魔镜','mirror','#5da8c4',0,6,4,225,3),
    ('service','VIP黑卡接待台','kiosk','#262930',0,5,6,260,4),
    ('service','香薰扩香水晶柱','lamp','#e6c3d2',0,7,2,135,2),
    ('service','丝带礼品包装台','island','#d98e7b',0,4,4,180,2),
    ('service','复古点歌黑胶机','gacha','#854f32',0,7,2,195,3),
    ('service','互动电子秀场屏','kiosk','#314d6e',0,5,5,245,4),
    # 47..59 Luxury Decor & Lounges (13 more -> 16 decors)
    ('decor','天鹅绒弧形沙发','sofa','#8f3c52',0,8,2,165,2),
    ('decor','大理石轻奢茶几','table','#eee6d8',0,4,2,95,1),
    ('decor','欧式水晶落地灯','lamp','#f5dc99',0,5,3,130,2),
    ('decor','大型琴叶榕盆景','plant','#3b6e49',0,6,1,75,1),
    ('decor','水景鲜花艺台','fountain','#e099ad',0,9,3,210,3),
    ('decor','法式鎏金屏风','screen','#d2ad68',0,6,3,155,2),
    ('decor','北欧软木圆凳','bench','#c79a6b',0,4,0,48,1),
    ('decor','童趣摇摇木马','bench','#e59862',0,7,2,115,2),
    ('decor','复古壁炉装饰柜','screen','#6c4331',0,8,4,235,4),
    ('decor','霓虹爱心灯箱','photo','#e6729c',0,7,4,185,3),
    ('decor','法式石膏雕塑柱','lamp','#ede6db',0,5,4,160,3),
    ('decor','香槟金迎宾地毯','carpet','#b83c4c',0,6,3,120,2),
    ('decor','旋转鞋包艺术塔','tower','#c8a05a',6,4,5,240,4),
]

def _build_fixtures():
    out = list(CORE_FIXTURES)
    for cat, name, shape, color, cap, comfort, budget, price, lvl in _EXTRA_FIXTURES:
        fid = len(out)
        parts = []
        if cap: parts.append(f'可陈列 {cap} 件')
        if comfort: parts.append(f'舒适 +{comfort}')
        if budget: parts.append(f'预算 +{budget}')
        out.append(dict(id=fid, cat=cat, name=name, lvl=lvl, price=price, cap=cap, comfort=comfort, budget=budget, shape=shape, color=color, desc=' · '.join(parts) or '精品陈设'))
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

STAFF_ROLES = [
    dict(id='cashier', name='收银专员', icon='cash', hireCost=180, perk='收银收益加成 +3%/级 · 自动提速', color='#21594c'),
    dict(id='merchandiser', name='陈列理货员', icon='shirt', hireCost=160, perk='自动整理理货 · 货架人气加成', color='#8c5c34'),
    dict(id='tailor', name='高级裁缝师', icon='cut', hireCost=220, perk='改衣与高定奖励 +¥8/级', color='#7d3b4d'),
    dict(id='stylist', name='导购造型师', icon='star', hireCost=200, perk='全店顾客消费预算 +2/级', color='#345878'),
    dict(id='promoter', name='迎宾宣传员', icon='call', hireCost=150, perk='街区客流与排队耐心 +3s/级', color='#b56b38'),
    dict(id='barista', name='茶歇咖啡师', icon='tea', hireCost=190, perk='全店满意度维持与茶歇加成', color='#4e7356'),
]

STAFF_NAMES = ['沈念安','顾清辞','林婉柔','陆景明','苏星禾','周屿白','温知夏','程慕远','许青栀','叶知秋','江砚辞','唐糖']

COMMISSIONS = [
    dict(id=0, npc='林大小姐', title='晚宴高定礼服委托', desc='解锁任意 1 件女装新品并完成 1 笔成交', rewardCash=260, rewardXp=25, rewardSat=4),
    dict(id=1, npc='周先生', title='精英男装橱窗筹备', desc='解锁男装区或 2F 楼层，让绅士客群光临', rewardCash=340, rewardXp=30, rewardSat=5),
    dict(id=2, npc='乐乐妈妈', title='童趣乐园开业心愿', desc='拥有至少 6 件家具设施或解锁童装/饰品款', rewardCash=300, rewardXp=28, rewardSat=5),
    dict(id=3, npc='室内设计周刊', title='装潢美学评鉴', desc='将店内装潢切换为任意新风格（10 种任选）', rewardCash=220, rewardXp=20, rewardSat=6),
    dict(id=4, npc='金牌店长协会', title='专业团队养成计划', desc='雇佣至少 1 名店内员工并完成 1 次熟练度培训', rewardCash=380, rewardXp=40, rewardSat=5),
    dict(id=5, npc='时尚杂志主编', title='春日街 T 台大秀', desc='在店内举办 1 场 3D 霓裳 T 台走秀', rewardCash=450, rewardXp=45, rewardSat=8),
]
