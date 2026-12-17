"""Shared layout, satisfaction mood, player-controlled clock and schema migration."""
from math import isfinite

BASE_COUNT = 6
FIXTURE_COUNT = 11
DISPLAY_KINDS = (0, 1, 2, 3, 6, 7)
SMALL_KINDS = (4, 7, 8, 9, 10, 11, 12)
REACH_KINDS = (0, 1, 2, 3, 6, 7, 8, 9, 11, 12)
BASE_PRICES = [68, 88, 118, 142, 168, 208]

def sku(a):
    return a[4] if len(a)==5 else a[0] if a[0]<3 else -1

def slot_cap(k):
    return 8 if k==6 else 2 if k==7 else 6

def capacity(s,i):
    return sum(slot_cap(a[0]) for a in s['layout'] if sku(a)==i)

def allowed(s,i):
    return type(i)==int and 0<=i<len(s['price']) and (i>=BASE_COUNT or i in s['suppliers'])

def default_layout():
    return [[0,-3,1,0]]

def owned_index(k):
    return max(0,k-2)

def validate(items,expanded=False):
    extra=3 if expanded else 0
    if not isinstance(items,list) or not 1<=len(items)<=18+2*extra:
        raise ValueError('家具数量超出该店面积限制')
    bounds=[]
    for item in items:
        if not isinstance(item,list) or len(item) not in (4,5):
            raise ValueError('无效家具')
        k,x,z,r=item[:4]
        if any(type(n) not in (float,int) or not isfinite(n) or n*2!=int(n*2) for n in item):
            raise ValueError('请对齐半米网格')
        if type(k)!=int or k not in range(13) or type(r)!=int or r not in range(4):
            raise ValueError('无效款式')
        w,h=(.4,.4) if k in SMALL_KINDS else (1,.4)
        if r%2:w,h=h,w
        if x+w>2.38 and z+h>2.1 and z-h<4.7:raise ValueError('请保留原创设计台前的操作位置')
        if abs(x+1.07)<w+.55 and abs(z-3.56-extra)<h+.5:raise ValueError("请留出收货区")
        if abs(x)+w>5.1 or abs(x)-w<1 or z-h< -2.55 or z+h>4.6+extra:
            raise ValueError('请避开主通道、墙面和工作区')
        for X,Z,W,H in bounds:
            if abs(x-X)<w+W+.18 and abs(z-Z)<h+H+.18:
                raise ValueError('家具之间需留出间隔')
        bounds.append((x,z,w,h))
    if not any(sku(a)>=0 for a in items):raise ValueError('请至少陈列一款服装')
    todo=[(0,0)]
    seen=set(todo)
    while todo:
        a,b=todo.pop()
        for c,d in ((a+1,b),(a-1,b),(a,b+1),(a,b-1)):
            if (c,d) in seen or abs(c)>20 or not -10<=d<=17+extra*4:continue
            if c/4>4.08 and 1.94<d/4<4.69:continue
            if any(abs(c/4-x)<w+.25 and abs(d/4-z)<h+.25 for x,z,w,h in bounds):continue
            seen.add((c,d))
            todo.append((c,d))
    for k,x,z,r,*_ in items:
        if k in REACH_KINDS:
            offsets=[(3,0),(-3,0),(0,3),(0,-3)] if k in SMALL_KINDS else ([(3,0),(-3,0)] if r%2 else [(0,3),(0,-3)])
            if not any((int(4*x)+a,int(4*z)+b) in seen for a,b in offsets):
                raise ValueError('请给每个货架和设备至少留一侧操作空间')

def comfort_bonus(s):
    return min(26, 5*sum(1 for a in s['layout'] if a[0] in (4,5,10)) + 8*sum(1 for a in s['layout'] if a[0] in (11,12)))

def guest_mood(s,k,now):
    if k>=len(s['arrivals']):return 'happy'
    arrived=s['arrivals'][k]+24
    if now<arrived:return 'happy'
    wait=now-(max(s['peak'],arrived) if s['peak'] else arrived)
    bonus=comfort_bonus(s)
    if s['peak']:
        if wait<16+bonus:return 'happy'
        if wait<35+bonus:return 'neutral'
        return 'angry'
    if wait<26+bonus:return 'happy'
    if wait<55+bonus:return 'neutral'
    return 'angry'

def duration(s):
    return (s['hours'][1]-s['hours'][0])%1440 or 1440

def migrate_store(s,now):
    """Non-destructively upgrade older saved shops so progress is always preserved."""
    s.setdefault('hours',[600,1140])
    s.setdefault('started',now)
    s.setdefault('closed',False)
    s.setdefault('wage',0)
    s.setdefault('clientAt',now+6)
    s.setdefault('repair',None)
    s.setdefault('layout',default_layout())
    s.setdefault('theme',0)
    s.setdefault('lightMode',0)
    s.setdefault('revision',0)
    s.setdefault('satisfaction',80)
    s.setdefault('penalized',[])
    s.setdefault('poster',None)
    s.setdefault('posterBoost',False)
    s.setdefault('promoUntil',0)
    s.setdefault('pitchUntil',0)
    s.setdefault('pitchSku',0)
    s.setdefault('pitchCount',0)
    s.setdefault('gachaCount',0)
    s.setdefault('lastGacha',None)
    s.setdefault('selfAt',0)
    s.setdefault('selfUsed',0)
    s.setdefault('photoAt',0)
    s.setdefault('photoCount',0)
    s.setdefault('teaAt',0)
    s.setdefault('teaCount',0)
    s.setdefault('stories',[])
    s.setdefault('totalSales',s.get('sales',0))
    s.setdefault('clockElapsed',0.0)
    s.setdefault('clockSpeed',1)
    s.setdefault('lastTick',now)
    # Pad base garment arrays from older 3-item saves while preserving custom designs!
    designs=s.setdefault('designs',[None]*BASE_COUNT)
    if len(designs)<BASE_COUNT or (len(designs)>=3 and designs[3] is not None and not s.get('_v11migrated')):
        old_base_len=3 if len(designs)<BASE_COUNT or (len(designs)>3 and designs[3] is not None and not s.get('_v11migrated')) else BASE_COUNT
        if old_base_len==3:
            extra_designs=designs[3:]
            extra_prices=s['price'][3:]
            extra_shelf=s['shelf'][3:]
            extra_stock=s['stock'][3:]
            s['designs']=designs[:3]+[None,None,None]+extra_designs
            s['price']=s['price'][:3]+BASE_PRICES[3:]+extra_prices
            s['shelf']=s['shelf'][:3]+[0,0,0]+extra_shelf
            s['stock']=s['stock'][:3]+[0,0,0]+extra_stock
            for item in s['layout']:
                if len(item)==5 and item[4]>=3:item[4]+=3
            s['_v11migrated']=True
    else:
        s['_v11migrated']=True
    while len(s['owned'])<FIXTURE_COUNT:
        s['owned'].append(0)
    s.setdefault('sold',0)
    s.setdefault('lost',0)
    n=s['sold']+s['lost']
    s.setdefault('arrivals',[now+7*(k-n)-24 for k in range(n+4)])
    s.setdefault('peak',0)
    s.setdefault('depart',[])

def init_store(s,now):
    migrate_store(s,now)

def advance_clock(s,now):
    """Advance player-controlled business clock ONLY during active ticks (offline time never drains the day)."""
    migrate_store(s,now)
    prev=s['lastTick']
    s['lastTick']=now
    if not s['setup'] or s['closed']:return False
    dt=max(0.0,min(now-prev,4.0))
    if s['clockSpeed']>0:
        s['clockElapsed']=round(s['clockElapsed']+dt*s['clockSpeed'],2)
    return s['clockElapsed']>=duration(s)

def rush(s,now):
    if s['peak']:raise ValueError('每天一次，请下个营业日再开启')
    s['peak']=now
    s['arrivals'].extend([now+20]*6)
    for k in range(s['sold']+s['lost'],len(s['arrivals'])):
        s['arrivals'][k]=min(s['arrivals'][k],now+2*(k-s['sold']-s['lost']))
    s['last']='高峰开始 · 排队过久会降低满意度，顾客不会离开'

def depart(s,now,sold):
    s.setdefault('sold',0)
    s.setdefault('lost',0)
    n=s['sold']+s['lost']
    s['arrivals'].append(max(now,s['arrivals'][-1]+(2 if s['peak'] else 7)))
    s['depart']=[e for e in s['depart'] if e[1]>now-9]+[[n,now,sold]]

def tick(s,now):
    init_store(s,now)
    if not s['setup'] or s['closed']:return
    start_k=s['sold']+s['lost']
    for k in range(start_k,len(s['arrivals'])):
        if k in s['penalized']:continue
        if guest_mood(s,k,now)=='angry':
            s['penalized'].append(k)
            s['satisfaction']=max(0,s['satisfaction']-5)
            s['last']='排队过久，顾客露出不满（满意度 −5）'
