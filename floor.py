"""Shared layout, satisfaction mood, player-controlled clock and schema migration."""
from math import isfinite, ceil
import catalog

class GameError(ValueError):
    def __init__(self, message, code=None):
        super().__init__(message)
        self.code = code

BASE_COUNT = 6
FIXTURE_COUNT = 11
TOTAL_FIXTURES = len(catalog.FIXTURES_60)
DISPLAY_KINDS = (0, 1, 2, 3, 6, 7)
SMALL_SHAPES = ('plant', 'mannequin', 'kiosk', 'gacha', 'mirror', 'photo', 'tea', 'glass_case', 'jewelry_case', 'fire_ext', 'tower', 'lamp', 'table', 'fountain')
SMALL_KINDS = tuple([4, 7, 8, 9, 10, 11, 12] + [f['id'] + 2 for f in catalog.FIXTURES_60[11:] if f['shape'] in SMALL_SHAPES])
REACH_KINDS = (0, 1, 2, 3, 6, 7, 8, 9, 11, 12)
BASE_PRICES = [68, 88, 118, 142, 168, 208]

def is_display_kind(k):
    if k in DISPLAY_KINDS:
        return True
    if k >= 13 and k - 2 < TOTAL_FIXTURES:
        return catalog.FIXTURES_60[k - 2]['cap'] > 0
    return False

def sku(a):
    return a[4] if len(a)==5 else a[0] if a[0]<3 else -1

def slot_cap(k):
    if k == 6: return 8
    if k == 7: return 2
    if k >= 13 and k - 2 < TOTAL_FIXTURES:
        return catalog.FIXTURES_60[k - 2]['cap']
    return 6

def allocation(layout, stock):
    # Keep the same round-robin order as public/display.js.
    counts=[0]*len(layout)
    remaining=list(stock)
    racks=[(i,sku(a),slot_cap(a[0])) for i,a in enumerate(layout) if 0<=sku(a)<len(stock)]
    for turn in range(max((cap for _,_,cap in racks),default=0)):
        for i,k,cap in racks:
            if cap>turn and remaining[k]>0:
                counts[i]+=1
                remaining[k]-=1
    return counts

def capacity(s,i):
    return sum(slot_cap(a[0]) for a in s['layout'] if sku(a)==i)

def allowed(s,i):
    return type(i)==int and 0<=i<len(s['price']) and (i>=BASE_COUNT or i in s['suppliers'])

def default_layout():
    return [[0,-3,1,0]]

def owned_index(k):
    return max(0,k-2)

def validate(items,expanded=False,scale=0,require_display=True):
    extra=6 if scale>=2 else (3 if expanded else 0)
    if not isinstance(items,list) or not 1<=len(items)<=18+3*extra:
        raise GameError('家具数量超出该店面积限制','E_LAYOUT_BLOCKED')
    bounds=[]
    for item in items:
        if not isinstance(item,list) or len(item) not in (4,5):
            raise GameError('无效家具','E_LAYOUT_BLOCKED')
        k,x,z,r=item[:4]
        if any(type(n) not in (float,int) or not isfinite(n) or n*2!=int(n*2) for n in item):
            raise GameError('请对齐半米网格','E_LAYOUT_BLOCKED')
        if type(k)!=int or k not in range(TOTAL_FIXTURES+2) or type(r)!=int or r not in range(4):
            raise GameError('无效款式','E_LAYOUT_BLOCKED')
        w,h=(.4,.4) if k in SMALL_KINDS else (1,.4)
        if r%2:w,h=h,w
        if require_display and x+w>2.38 and z+h>2.1 and z-h<4.7:raise GameError('请保留原创设计台前的操作位置','E_LAYOUT_BLOCKED')
        if require_display and abs(x+4.85)<w+.55 and abs(z+2.52)<h+.5:raise GameError("请留出收货区",'E_LAYOUT_BLOCKED')
        if abs(x)+w>5.1 or abs(x)-w<1 or z-h< -2.55 or z+h>4.6+extra:
            raise GameError('请避开主通道、墙面、电梯井和工作区','E_LAYOUT_BLOCKED')
        for X,Z,W,H in bounds:
            if abs(x-X)<w+W+.18 and abs(z-Z)<h+H+.18:
                raise GameError('家具之间需留出间隔','E_LAYOUT_BLOCKED')
        bounds.append((x,z,w,h))
    if require_display and not any(sku(a)>=0 for a in items):raise GameError('请至少陈列一款服装','E_LAYOUT_BLOCKED')
    seen=reachable_cells(bounds,extra,require_display)
    for k,x,z,r,*_ in items:
        if k in REACH_KINDS:
            offsets=[(3,0),(-3,0),(0,3),(0,-3)] if k in SMALL_KINDS else ([(3,0),(-3,0)] if r%2 else [(0,3),(0,-3)])
            if not any((int(4*x)+a,int(4*z)+b) in seen for a,b in offsets):
                raise GameError('请给每个货架和设备至少留一侧操作空间','E_LAYOUT_BLOCKED')

def reachable_cells(bounds,extra,require_display=True):
    todo=[(0,0)]
    seen=set(todo)
    while todo:
        a,b=todo.pop()
        for c,d in ((a+1,b),(a-1,b),(a,b+1),(a,b-1)):
            if (c,d) in seen or abs(c)>20 or not -10<=d<=17+extra*4:continue
            if require_display and c/4>4.08 and 1.94<d/4<4.69:continue
            if any(abs(c/4-x)<w+.25 and abs(d/4-z)<h+.25 for x,z,w,h in bounds):continue
            seen.add((c,d))
            todo.append((c,d))
    return seen

def kiosk_cells(s):
    extra=6 if s['scale']>=2 else (3 if s['expanded'] else 0)
    bounds=[]
    for k,x,z,r,*_ in s['layout']:
        w,h=(.4,.4) if k in SMALL_KINDS else (1,.4)
        if r%2:w,h=h,w
        bounds.append((x,z,w,h))
    if s['transit'].get('escalator'):bounds.append((-4.25,3.75+extra,.54,.84))
    if s['transit'].get('elevator'):bounds.append((2.45,4.04+extra,.62,.49))
    return reachable_cells(bounds,extra)

def kiosk_spot(s,cells,x,z,rot):
    for turn in (0,1,3,2):
        dx,dz=((0,1),(1,0),(0,-1),(-1,0))[(rot+turn)%4]
        for offset in (0,.25,-.25):
            tx,tz=x+.75*dx+offset*dz,z+.75*dz-offset*dx
            if (4*tx,4*tz) in cells and all((l['tx']-tx)**2+(l['tz']-tz)**2>=.65**2 for l in s['selfLanes']):
                return tx,tz

def check_fixture_sku_compat(fixture_kind, sku_id, designs=None, is_ext=False):
    """Ch4.2: Validate display_tag matching and high_value glass cabinet lock."""
    fi = owned_index(fixture_kind)
    if not (0 <= fi < TOTAL_FIXTURES):
        return
    fx = catalog.FIXTURES_60[fi]
    if fx.get('cap', 0) <= 0:
        return
    if is_ext:
        if not (0 <= sku_id < len(catalog.CATALOG_200)):
            return
        item = catalog.CATALOG_200[sku_id]
    else:
        if sku_id < BASE_COUNT:
            item = catalog.CATALOG_200[sku_id]
        elif designs and sku_id < len(designs) and designs[sku_id]:
            item = catalog.CATALOG_200[designs[sku_id]['kind']]
        else:
            return
    if item.get('high_value') and not fx.get('highValueOk'):
        raise GameError(f'高价值商品「{item["name"]}」必须陈列于玻璃防盗展示柜', 'E_HIGH_VALUE_UNLOCK')
    accept = fx.get('acceptTags') or []
    tag = item.get('display_tag')
    if accept and tag and tag not in accept:
        raise GameError(f'陈列标签不匹配：「{item["name"]}」({tag}) 不可陈列于「{fx["name"]}」', 'E_TAG_MISMATCH')

def warehouse_capacity(s):
    """Ch4.2: Base 240 items (40 crates) + 120 items (20 crates) per owned WAREHOUSE fixture."""
    extra_racks = 0
    for f in catalog.FIXTURES_60:
        if f.get('proto') == 'WAREHOUSE':
            fid = f['id']
            extra_racks += (s['owned'][fid] if fid < len(s['owned']) else s.get('extOwned', {}).get(str(fid), 0))
    return 240 + extra_racks * 120

def floor_style_bonuses(s, now=0):
    """Ch6.2: Sum reputation_bonus & budget_bonus across completed floors."""
    rep, bud = 0, 0
    all_styles = {x['id']: x for x in catalog.UPPER_STYLES + catalog.B1_STYLES}
    for meta in s.get('floorMeta', {}).values():
        if now and now < meta.get('readyAt', 0):
            continue
        st = all_styles.get(meta.get('styleId'))
        if st:
            rep += st.get('reputation_bonus', 0)
            bud += st.get('budget_bonus', 0)
    return rep, bud

def comfort_bonus(s):
    all_items=list(s.get('layout',[]))
    for fl in s.get('floorLayouts',{}).values():
        all_items.extend(fl)
    base_b=5*sum(1 for a in all_items if a[0] in (4,5,10)) + 8*sum(1 for a in all_items if a[0] in (11,12))
    ext_b=sum(catalog.FIXTURES_60[a[0]-2]['comfort'] for a in all_items if a[0]>=13 and a[0]-2<TOTAL_FIXTURES)
    staff_b=sum(3*st.get('level',1) for st in s.get('staff',[]) if st.get('role') in ('promoter','barista'))
    return min(48, base_b + ext_b + staff_b)

def staff_budget_bonus(s,now=0):
    sty=sum(2*st.get('level',1) for st in s.get('staff',[]) if st.get('role')=='stylist')
    show=12 if s.get('showUntil',0)>now else 0
    vip=min(10,s.get('vipCount',0))
    return sty+show+vip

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
    s.setdefault('selfRevenue',0)
    s.setdefault('selfLanes',[])
    s.setdefault('selfDone',[])
    s.setdefault('photoAt',0)
    s.setdefault('photoCount',0)
    s.setdefault('teaAt',0)
    s.setdefault('teaCount',0)
    s.setdefault('stories',[])
    s.setdefault('totalSales',s.get('sales',0))
    s.setdefault('clockElapsed',0.0)
    s.setdefault('clockSpeed',1)
    s.setdefault('lastTick',now)
    # V1.3 multi-floor, 200-SKU catalog, 60 fixtures, staff proficiency, commissions & runway show
    s.setdefault('scale',1 if s.get('expanded') else 0)
    s.setdefault('floors',1)
    s.setdefault('currentFloor',1)
    s.setdefault('transit',dict(escalator=False,elevator=False))
    s.setdefault('floorLayouts',{'2':[],'3':[]})
    s.setdefault('extUnlocked',[])
    s.setdefault('extStock',{})
    s.setdefault('extShelf',{})
    s.setdefault('extPrice',{})
    s.setdefault('extOwned',{})
    s.setdefault('staff',[])
    s.setdefault('commissions',[])
    s.setdefault('showUntil',0)
    s.setdefault('showCount',0)
    s.setdefault('vipCount',0)
    s.setdefault('decorChanged',False)
    # Ch6.2 《人靠衣装》: 8-floor building (B1×1 + 1F~7F×7), 7 non-repeatable upper styles (f_*) & 3 B1 styles
    fm=s.setdefault('floorMeta',{})
    if '1' not in fm:
        fm['1']=dict(floor=1,label='1F',zone='women',styleId='f_women_french',template='T01',blueprint=0,theme=s.get('theme',0),locked=True,rackLimit=22,area='180㎡',luxury='★★★★★',orientation='纵深对称双排',readyAt=0)
    else:
        old_sid=fm['1'].get('styleId','f_women_french')
        fm['1']['styleId']=catalog.LEGACY_STYLE_MAP.get(old_sid,old_sid)
        fm['1'].setdefault('template','T01')
        fm['1'].setdefault('area','180㎡')
        fm['1'].setdefault('luxury','★★★★★')
    for kfl,zkey,st_id,th in (('2','men','f_men_british',2),('3','kids','f_kids_cloud',3)):
        if int(kfl)<=s.get('floors',1) and kfl not in fm:
            fm[kfl]=dict(floor=int(kfl),label=f'{kfl}F',zone=zkey,styleId=st_id,template='T02' if zkey=='men' else 'T04',blueprint=0,theme=th,locked=True,rackLimit=20,area='180㎡' if zkey=='men' else '170㎡',luxury='★★★★☆',orientation='纵深西装长廊' if zkey=='men' else '开阔圆弧动线',readyAt=0)
    for meta in fm.values():
        if meta.get('styleId') in catalog.LEGACY_STYLE_MAP:
            meta['styleId']=catalog.LEGACY_STYLE_MAP[meta['styleId']]
        meta.setdefault('template','T01')
    s['hasBasement']='0' in fm
    s.setdefault('previewFloor',None)
    s.setdefault('usedStyleIds',[])
    s['usedStyleIds']=sorted({m['styleId'] for m in fm.values() if m.get('floor',0)>=1 and m.get('styleId')})
    s.setdefault('wholesalers',['W01','W02','W03'])
    s.setdefault('extOrders',[])
    s.setdefault('fabricRolls',0)
    s.setdefault('clearanceLots',0)
    s.setdefault('custodian',None)
    s.setdefault('soldOutBranch',False)
    s.setdefault('serviceDeskAt',0)
    s.setdefault('serviceDeskCount',0)
    s.setdefault('b1EventType',None)
    s.setdefault('b1EventCount',0)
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
    # Five-account inventory ledger (进货入库 = 仓库+在途搬运 + 货架陈列 + 试衣占用 + 累计售出)
    n_skus=len(s['price'])
    active_trials={}
    for t in s.get('trials',{}).values():
        if t.get('state') in ('trying','left','returning'):
            ti=t.get('i')
            if type(ti)==int and 0<=ti<n_skus:
                active_trials[ti]=active_trials.get(ti,0)+1
    cargo=s.get('cargo')
    if 'ledgerIn' not in s or 'ledgerSold' not in s:
        s['ledgerSold']=[0]*n_skus
        s['ledgerIn']=[
            s['stock'][k]+s['shelf'][k]+(cargo['left'] if cargo and cargo.get('i')==k else 0)+active_trials.get(k,0)
            for k in range(n_skus)
        ]
    else:
        while len(s['ledgerIn'])<n_skus:
            k=len(s['ledgerIn'])
            s['ledgerSold'].append(0)
            s['ledgerIn'].append(s['stock'][k]+s['shelf'][k]+(cargo['left'] if cargo and cargo.get('i')==k else 0)+active_trials.get(k,0))
    s.setdefault('sold',0)
    s.setdefault('lost',0)
    n=s['sold']+s['lost']
    s.setdefault('arrivals',[now+7*(k-n)-24 for k in range(n+4)])
    while len(s['arrivals'])<n+4:
        last_at=s['arrivals'][-1] if s['arrivals'] else now-24
        s['arrivals'].append(max(now-24,last_at+arrival_interval(s,6)))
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

def arrival_interval(s,seconds):
    choices=s.get('storyChoices',{})
    return seconds-.2*sum(1 for ch in ('0','1','3','4','6') if choices.get(ch)=='b')

def manual_queue(s):
    absent=set(s['selfDone'])|{l['n'] for l in s['selfLanes']}
    start=s['sold']+s['lost']-len(s['selfDone'])
    return [n for n in range(start,len(s['arrivals'])) if n not in absent]

def queue_status(s,now):
    duration=(35 if s['peak'] else 55)+comfort_bonus(s)
    return {n:dict(seconds=max(0,ceil(duration-now+max(s['arrivals'][n]+24,s['peak']))),mood=guest_mood(s,n,now))
            for n in manual_queue(s) if now>=s['arrivals'][n]+24}

def depart(s,now,sold,lane=None):
    n=lane['n'] if lane else manual_queue(s)[0]
    if not s.get('offers',{}).get(str(n),{}).get('extra'):
        s['arrivals'].append(max(now,s['arrivals'][-1]+(2 if s['peak'] else arrival_interval(s,7))))
    origin=[lane[k] for k in ('x','z','rot','tx','tz')] if lane else []
    s['depart']=[e for e in s['depart'] if e[1]>now-12]+[[n,now,sold,*origin]]
    s['sold' if sold else 'lost']+=1
    s['selfDone'].append(n)
    front=s['sold']+s['lost']-len(s['selfDone'])
    while front in s['selfDone']:
        s['selfDone'].remove(front)
        front+=1

def tick(s,now):
    init_store(s,now)
    if not s['setup'] or s['closed']:return
    for k in manual_queue(s):
        if k in s['penalized']:continue
        if guest_mood(s,k,now)=='angry':
            s['penalized'].append(k)
            s['satisfaction']=max(0,s['satisfaction']-5)
            s['last']='排队过久，顾客露出不满（满意度 −5）'

def inventory_audit(s):
    """Five-account inventory conservation audit (进货入库 = 仓储 + 在架 + 试衣间 + 售出)."""
    n=len(s['price'])
    cargo=s.get('cargo')
    fitting=[0]*n
    for t in s.get('trials',{}).values():
        if t.get('state') in ('trying','left','returning'):
            ti=t.get('i')
            if type(ti)==int and 0<=ti<n:fitting[ti]+=1
    in_sum=sum(s.get('ledgerIn',[]))
    wh_sum=sum(s['stock'])+(cargo['left'] if cargo else 0)
    sh_sum=sum(s['shelf'])
    fit_sum=sum(fitting)
    sold_sum=sum(s.get('ledgerSold',[]))
    lanes=sum(len(lane['lines']) for lane in s.get('selfLanes',[]))
    reserved=lanes+sum(not o['ext'] for o in s.get('offers',{}).values())
    return dict(purchased=in_sum,warehouse=wh_sum,shelf=sh_sum,fitting=fit_sum,sold=sold_sum,
                reserved=reserved,self=lanes,balanced=(in_sum==wh_sum+sh_sum+fit_sum+sold_sum+reserved))
