"""人靠衣装 • trusted local server V2.0 (8-floor B1+7F, 7 non-repeatable styles, invite-only friend co-op, 2 branches with custody & crisis sale)."""
from contextlib import closing
import atexit, gzip, json, os, secrets, shutil, signal, sqlite3, time, uuid, argparse
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from http.cookies import SimpleCookie
from urllib.parse import urlsplit,parse_qs
import sys, ad_reservations
import floor, atelier, catalog, hashlib, hmac, re, threading
from math import ceil, hypot
positions={}
position_lock=threading.Lock()
state_lock=threading.RLock()
_serving=False
_state_cache={'db':None,'conn':None,'world':None,'saved_json':None,'data_ver':None,'dirty':False,'last_flush':0.0}

def _close_cache_locked():
    conn=_state_cache['conn']
    if conn is not None:
        try:
            if _state_cache['dirty'] and _state_cache['world'] is not None:
                data=json.dumps(_state_cache['world'],ensure_ascii=False)
                if data!=_state_cache['saved_json']:
                    conn.execute('BEGIN IMMEDIATE')
                    conn.execute('update state set data=?',(data,))
                    conn.commit()
        except Exception:
            pass
        try:
            conn.close()
        except Exception:
            pass
    _state_cache.update({'db':None,'conn':None,'world':None,'saved_json':None,'data_ver':None,'dirty':False,'last_flush':0.0})

def _flush_locked():
    conn=_state_cache['conn']
    if conn is None or not _state_cache['dirty'] or _state_cache['world'] is None:
        return
    data=json.dumps(_state_cache['world'],ensure_ascii=False)
    if data!=_state_cache['saved_json']:
        conn.execute('BEGIN IMMEDIATE')
        conn.execute('update state set data=?',(data,))
        conn.commit()
        _state_cache['saved_json']=data
    _state_cache['dirty']=False
    _state_cache['last_flush']=time.monotonic()
    _state_cache['data_ver']=conn.execute('PRAGMA data_version').fetchone()[0]

def _load_state_locked():
    if _state_cache['db']!=DB or _state_cache['conn'] is None:
        _close_cache_locked()
        conn=sqlite3.connect(DB,timeout=10,check_same_thread=False)
        conn.execute('PRAGMA busy_timeout=10000')
        conn.execute('PRAGMA synchronous=NORMAL')
        saved=conn.execute('select data from state').fetchone()[0]
        ver=conn.execute('PRAGMA data_version').fetchone()[0]
        _state_cache.update({'db':DB,'conn':conn,'world':json.loads(saved),'saved_json':saved,'data_ver':ver,'dirty':False,'last_flush':time.monotonic()})
        return conn,_state_cache['world']
    conn=_state_cache['conn']
    ver=conn.execute('PRAGMA data_version').fetchone()[0]
    if ver!=_state_cache['data_ver'] or _state_cache['world'] is None:
        saved=conn.execute('select data from state').fetchone()[0]
        _state_cache['world']=json.loads(saved)
        _state_cache['saved_json']=saved
        _state_cache['data_ver']=ver
        _state_cache['dirty']=False
    return conn,_state_cache['world']

atexit.register(lambda: _close_cache_locked())

ROOT = Path(__file__).resolve().parent
DEFAULT_DB=ROOT/'boutique-save.sqlite'
DB = os.environ.get('SHOP_DB', str(DEFAULT_DB))
BALANCE=json.loads((ROOT/'config'/'balance.json').read_text(encoding='utf8'))
COST = list(BALANCE.get('baseCosts',[34,51,60,69,76,88]))
BASE = [68,88,118,142,168,208]
SUPPLIER_LVL = [2,2,3,2,3,4]
SUPPLIER_COST = [90,90,180,120,160,220]
FIXTURE_LVL = [1,2,1,2,2,2,3,3,1,2,3]
FIXTURE_COST = [65,140,25,55,165,150,240,190,85,210,230]
ROLES = ['收银','补货','裁剪','宣传','设计','整理','推销']

def check(ok,msg='操作已失效，请刷新后重试',code=None):
    if not ok:
        raise floor.GameError(msg,code)

AD_ACTIONS = {
    'skip_build':'Skip', 'ad_relief':'Relief', 'ad_daily_bonus':'Bonus',
    'ad_gacha':'Gacha', 'ad_rush_promo':'Rush', 'ad_airdrop_orders':'Airdrop',
    'ad_fabric':'Fabric', 'ad_vip_visit':'Vip', 'ad_staff_boost':'Staff',
    'ad_offline_double':'Offline', 'ad_restock_size':'RestockSize',
    'ad_auto_tidy':'AutoTidy', 'ad_design_bonus':'DesignBonus',
    'ad_flagship_trial':'FlagshipTrial',
}

AD_SLOTS=BALANCE['adSlots']
if AD_SLOTS.keys()!=AD_ACTIONS.keys():
    raise ValueError('奖励配置与服务端操作列表不匹配')

def ad_budget(user,now,shop_day=None):
    day=time.strftime('%Y-%m-%d',time.gmtime(now))
    cur_day=int(shop_day if shop_day is not None else max((sh.get('day',1) for sh in user.get('shops',[])),default=1))
    used={a:user.get(f'ad{k}CountToday',0) if user.get(f'ad{k}Day')==day else 0
          for a,k in AD_ACTIONS.items()}
    ledger=user.get('adDays',{}).get(day)
    if ledger:used=dict(ledger['counts'])
    held=[r for r in user.get('adReservations',{}).values() if r['state']=='reserved' and r['expiresAt']>now and r['day']==day]
    for r in held:used[r['action']]+=1
    total=max(0,BALANCE['adDailyGlobalLimit']-sum(used.values()))
    spent=user.get('adCashToday',0) if user.get('adCashDay')==day else 0
    if ledger:spent=ledger['cash']
    spent+=sum(r['cash'] for r in held)
    left=max(0,round(BALANCE['adDailyCashCap']-spent,1))
    global_next=user.get('lastAdAt',-86400)+BALANCE['adCooldownSeconds']
    slots={}
    for a,spec in AD_SLOTS.items():
        enabled=bool(spec.get('enabled',True))
        min_day=int(spec.get('minDay',1))
        stage_locked=enabled and cur_day<min_day
        ready=max(global_next,user.get('adLastBySlot',{}).get(a,-86400)+spec['cooldown'])
        slots[a]=dict(
            left=max(0,spec['limit']-used[a]) if enabled else 0,
            limit=spec['limit'],readyAt=ready,enabled=enabled,
            openStage=spec.get('openStage','D1'),minDay=min_day,stageLocked=stage_locked
        )
    return dict(day=day,shopDay=cur_day,globalLeft=total,cashLeft=left,slots=slots)

def ad_quotes(shop, user, cash_left):
    """Preview only. Recompute inside the award transaction with current limits."""
    rw=BALANCE['adRewards']
    sales=(shop.get('bill') or {}).get('sales',0)
    daily=max(rw['dailyBonusMin'],sales*rw['dailyBonusRate'])
    level=shop['level']
    vip=rw['vipTiers'][2 if level>=6 else 1 if level>=4 else 0]
    offline=(user.get('offlinePending') or {}).get('amount',0)
    return dict(ad_daily_bonus=round(min(cash_left,float(rw['dailyBonusCap']),daily),1),
                ad_relief=min(float(rw['reliefCap']),cash_left),
                ad_vip_visit=min(cash_left,float(vip)),
                ad_offline_double=min(cash_left,offline),
                ad_fabric=int(rw['fabricRollsPerAd']))

def authorize_ad(user,action,now,shop_day=None):
    budget=ad_budget(user,now,shop_day)
    slot=budget['slots'][action]
    check(slot['enabled'],'该激励活动暂未开放','E_AD_DISABLED')
    check(not slot['stageLocked'],f'第 {slot["minDay"]} 天起开放该项补给','E_AD_STAGE')
    check(budget['globalLeft'] and slot['left'],'今日视频次数已用完','E_AD_LIMIT')
    check(now>=slot['readyAt'],'视频奖励冷却中，请稍后再试','E_AD_WAIT')
    if action in ('ad_relief','ad_daily_bonus','ad_vip_visit','ad_offline_double'):
        check(budget['cashLeft']>0,'今日视频现金额度已用完','E_AD_CASH')
    key='ad'+AD_ACTIONS[action]
    user[key+'Day']=budget['day']
    user[key+'CountToday']=slot['limit']-slot['left']+1
    user['lastAdAt']=now
    user.setdefault('adLastBySlot',{})[action]=now
    return budget

def ad_secret():
    value=os.environ.get('SHOP_AD_SECRET','').strip().encode()
    return value if len(value)>=32 else None

def preview_sandbox_enabled():
    return os.environ.get('SHOP_PREVIEW_SANDBOX')=='1'

def taptap_auth_secret():
    cid=os.environ.get('SHOP_TAPTAP_CLIENT_ID','').strip()
    sec=os.environ.get('SHOP_TAPTAP_CLIENT_SECRET','').strip().encode()
    return (cid, sec) if (cid and len(sec)>=16) else (None, None)

def taptap_login_available():
    return bool(taptap_auth_secret()[0] or preview_sandbox_enabled())

def trial_bonus_calc(trial_cfg, shop_state):
    base=float(trial_cfg.get('baseBonus', BALANCE.get('flagshipTrial',{}).get('baseBonus', 120)))
    rate=float(trial_cfg.get('revenueRate', BALANCE.get('flagshipTrial',{}).get('revenueRate', 0.30)))
    cap=float(trial_cfg.get('maxBonus', BALANCE.get('flagshipTrial',{}).get('maxBonus', 350)))
    net_rev=max(0.0, float(shop_state.get('profit', 0)))
    return min(cap, round(base + net_rev * rate, 1))

def verify_ad_receipt(action, receipt, user, now):
    """A trusted issuer signs only after a verified completion. No client minting."""
    check(action in AD_ACTIONS,'未知视频奖励','E_AD_SLOT')
    secret=ad_secret()
    check(secret,'视频奖励暂未开通，请继续正常经营','E_AD_DISABLED')
    check(isinstance(receipt,dict) and receipt.get('action')==action
          and receipt.get('userId')==user['adSubject'],'视频凭证不匹配','E_AD_SCOPE')
    ts,nonce,sig=(receipt.get(k) for k in ('ts','nonce','sig'))
    check(type(ts) is int and abs(now-ts)<=300,'视频凭证已过期','E_AD_TIME')
    check(isinstance(nonce,str) and re.fullmatch('[a-zA-Z0-9_-]{16,96}',nonce)
          and isinstance(sig,str) and re.fullmatch('[a-f0-9]{64}',sig),'视频凭证格式错误','E_AD_SIG')
    message=f"{action}|{user['adSubject']}|{ts}|{nonce}".encode()
    rid=receipt.get('reservationId')
    if rid is not None:
        check(isinstance(rid,str) and re.fullmatch('[a-f0-9]{32}',rid),'预留编号无效','E_AD_SCOPE')
        message+=('|'+rid).encode()
    expected=hmac.new(secret,message,hashlib.sha256).hexdigest()
    check(hmac.compare_digest(expected,sig),'视频凭证签名无效','E_AD_SIG')
    # Account journal lives in the same SQLite transaction as the award. Retain 48h
    # across UTC reset, far longer than any valid receipt and all cooldowns.
    journal=[e for e in user.get('adJournal',[]) if e['at']>=now-172800]
    check(all(e['nonce']!=nonce for e in journal),'该视频奖励已领取','E_REPLAY')
    return journal+[dict(nonce=nonce,action=action,at=now)]

def brand_level_from_reviews(reviews):
    """Piecewise curve: Lv.1-4 keeps 2 reviews/lv for zero-ad Week 1 pace; Lv.5+ takes 3 reviews/lv."""
    r=max(0, int(reviews or 0))
    return (1 + r // 2) if r <= 6 else (4 + (r - 6) // 3)

def staff_daily_wage(st):
    role=next((r for r in catalog.STAFF_ROLES if r['id']==st.get('role')),None)
    return role['dailyWage'] if role else 80

def store():
    return dict(day=1, price=BASE.copy(), trials={}, shelf=[3,0,0,0,0,0], stock=[0,0,0,0,0,0], setup=False,
                suppliers=[0], owned=[1,0,0,0,0,0,0,0,0,0,0], orders=[], reviews=0, level=1,
                satisfaction=80, penalized=[], poster=None, posterBoost=False, promoUntil=0,
                pitchUntil=0, pitchSku=0, pitchCount=0, gachaCount=0, lastGacha=None,
                selfAt=0, selfUsed=0, selfRevenue=0, selfLanes=[], selfDone=[],
                photoAt=0, photoCount=0, teaAt=0, teaCount=0,
                stories=[], totalSales=0, lightMode=0, clockElapsed=0.0, clockSpeed=1, _v11migrated=True,
                sold=0, sales=0, profit=0, lost=0, boost=0, cut=0,
                posted=False, last='新一天开始，欢迎光临。', streak=0)

def flagship_store(now):
    s=store()
    floor.init_store(s,now)
    atelier.init(s)
    total_skus=len(catalog.CATALOG_200)
    ext_unlocked=list(range(6,total_skus))
    ext_base_ids=[6,7,16,30,42,43,47,52,55,56,62,72,80,81,85,86,90,94,100,101,104,105,111,112,120,121,126,134,144,145,146,151,152,157,163,165,174,180,183,184,185,194,209,211,212,213,214,215,216,217,220,221,224,225,227,230,234,235,236,237,238,239,240,241,242,243,244,245,246,247,248,249,250,251,252,253,254,255,256,257,258,259,260,261,262,263,264,265,266,267,268,269,270,271,272,273,274,275,276,277,278,279]
    ext_shelf={str(k):6 for k in ext_base_ids}
    ext_stock={str(k):10 for k in [6,7,16,30,80,85,104,120,151,165,183,211,237,249,250,262,269,270,279]}
    ext_price={str(x['id']):x['price'] for x in catalog.CATALOG_200[6:]}
    ext_owned={str(k):2 for k in range(11,60)}
    st_b1=catalog.B1_STYLES[0]
    st_1=catalog.UPPER_STYLES[0]
    st_2=catalog.UPPER_STYLES[1]
    st_3=catalog.UPPER_STYLES[2]
    st_4=catalog.UPPER_STYLES[4]
    s.update(
        setup=True, expanded=True, scale=2, floors=4, currentFloor=1, hasBasement=True,
        transit=dict(escalator=True,elevator=True),
        level=8, reviews=15, satisfaction=98, theme=st_1['theme'], lightMode=1, decorChanged=True,
        suppliers=[0,1,2,3,4,5],
        wholesalers=['W01','W02','W03','W04','W05','W06','W07','W08','W09','W10','W11','W12','W13','W14'],
        fabricRolls=4,
        owned=[4,4,3,3,3,3,2,2,3,2,2],
        extUnlocked=ext_unlocked, extShelf=ext_shelf, extStock=ext_stock, extPrice=ext_price, extOwned=ext_owned,
        designs=[
            None,None,None,None,None,None,
            dict(kind=0,color='#b5463a',pattern=1,length=1,sleeve=1,trim=2,motif='0180409555807065558040',name='醉桃春'),
            dict(kind=5,color='#2a6a61',pattern=3,length=2,sleeve=2,trim=2,motif='1170359050706550507035',name='青鸾锦'),
        ],
        price=[68,88,118,142,168,208,96,198],
        shelf=[4,5,5,5,4,1,5,1],
        stock=[16,15,15,13,16,11,13,11],
        layout=[
            [0,-3.5,-1.5,0,0],[3,-3.5,0.5,0,1],[20,-3.5,2.5,0,2],[3,-3.5,4.5,0,6],[19,-3.5,6.5,0,4],
            [7,3.0,-1.5,0,5],[7,4.5,-1.5,0,7],[19,3.5,0.5,0,3],
            [8,2.0,-1.5,0],[12,4.5,6.0,0],[10,4.5,7.0,0],[5,2.5,7.0,0],[4,-1.5,0.5,0],
            [39,4.5,8.0,0],[40,-2.0,7.5,0]
        ],
        floorMeta={
            '0':dict(floor=0,label='B1',zone='basement',styleId=st_b1['id'],blueprint=0,theme=st_b1['theme'],locked=True,rackLimit=st_b1['rackLimit'],area=st_b1['area'],luxury=st_b1['luxury'],orientation=st_b1['orientation'],readyAt=0),
            '1':dict(floor=1,label='1F',zone='women',styleId=st_1['id'],blueprint=0,theme=st_1['theme'],locked=True,rackLimit=st_1['rackLimit'],area=st_1['area'],luxury=st_1['luxury'],orientation=st_1['orientation'],readyAt=0),
            '2':dict(floor=2,label='2F',zone='men',styleId=st_2['id'],blueprint=0,theme=st_2['theme'],locked=True,rackLimit=st_2['rackLimit'],area=st_2['area'],luxury=st_2['luxury'],orientation=st_2['orientation'],readyAt=0),
            '3':dict(floor=3,label='3F',zone='kids',styleId=st_3['id'],blueprint=0,theme=st_3['theme'],locked=True,rackLimit=st_3['rackLimit'],area=st_3['area'],luxury=st_3['luxury'],orientation=st_3['orientation'],readyAt=0),
            '4':dict(floor=4,label='4F',zone='accessories',styleId=st_4['id'],blueprint=0,theme=st_4['theme'],locked=True,rackLimit=st_4['rackLimit'],area=st_4['area'],luxury=st_4['luxury'],orientation=st_4['orientation'],readyAt=0),
        },
        floorLayouts={
            '0':[list(x) for x in st_b1['layout']],
            '2':[list(x) for x in st_2['layout']]+[[40,-3.5,3.5,0],[39,3.5,3.5,0]],
            '3':[list(x) for x in st_3['layout']]+[[48,-3.5,3.5,0],[12,3.5,3.5,0]],
            '4':[list(x) for x in st_4['layout']]+[[39,-3.5,3.5,0],[37,3.5,3.5,0]],
        },
        staff=[
            dict(id='st1',name='沈念安',role='cashier',level=6,xp=40,floor=1),
            dict(id='st2',name='顾清辞',role='stylist',level=7,xp=60,floor=1),
            dict(id='st3',name='林婉柔',role='tailor',level=5,xp=20,floor=1),
            dict(id='st4',name='陆景明',role='merchandiser',level=6,xp=30,floor=1),
            dict(id='st5',name='苏星禾',role='promoter',level=5,xp=50,floor=1),
            dict(id='st6',name='温知行',role='barista',level=6,xp=70,floor=1),
        ],
        custodian='st1',
        commissions=[],
        poster=dict(i=7,at=now), posterBoost=True, boost=16,
        promoUntil=now+45, pitchUntil=now+30, pitchSku=6, pitchCount=3,
        showUntil=0, showFloor=0, showCount=1, vipCount=12, vipPoints=45,
        afterSales=dict(id='as_demo1',sku=0,size='M',swapTo='L',kind='exchange',price=68,guest='林女士'),
        trials={'2':dict(i=0,at=now-20,leave=True,state='left')},
        stories=[0,1,2], totalSales=3680, sold=12, sales=1420, profit=960, cut=4,
        arrivals=[now-60+k*2 for k in range(12)]+[now-30,now-25,now-16,now-11,now-5,now+2],
        started=now, lastTick=now, clockElapsed=120.0, clockSpeed=1, hours=[540,1260],
        last='欢迎来到《人靠衣装》5 层精品旗舰店（B1~4F）· 8 层扩建、好友协作与连锁分店已就绪！'
    )
    # Sync five-account ledger cleanly on flagship preset
    s['ledgerSold']=[0]*len(s['price'])
    s['ledgerIn']=[s['stock'][k]+s['shelf'][k]+(1 if k==0 else 0) for k in range(len(s['price']))]
    return s

def daily_weather(day):
    if day<=1:return ('','')
    return [('晴热','夏'),('小雨转凉','秋'),('暖春','春')][(day-2)%3]

# Real calendar rewards are account-wide. Shop rush orders use the business clock.
CHECKIN_CASH=(20,25,30,35,40,50,80)
WEEKLY_STYLES=('桃粉 · 短衫','青黛 · 半裙','杏色 · 旗袍','云白 · 长裙','墨色 · 风衣','月白 · 汉裳')

def calendar_day(now):
    return int((now+8*3600)//86400)

def checkin_status(me,now):
    day=calendar_day(now)
    last=me.get('checkinDay',-2)
    count=me.get('checkinCount',0)
    if day>last+1 or (last<day and count==7):count=0
    return dict(day=day,count=count,claimed=day<=last,rewards=CHECKIN_CASH,total=me.get('checkinTotal',0))

def weekly_style(now):
    week=(calendar_day(now)+3)//7
    sku=week%len(WEEKLY_STYLES)
    return dict(sku=sku,label=WEEKLY_STYLES[sku],bonus=12,next=WEEKLY_STYLES[(sku+1)%6])

def mystery_guest_unlocked(s):
    return bool(s and (s.get('level',1)>=3 or 1 in (s.get('stories') or []) or s.get('floors',1)>=2))

def guest_profile(s,n):
    if n==0 and s.get('regular') and 'profile' in s['regular']:return s['regular']['profile']
    if mystery_guest_unlocked(s) and n%5==2:return 10
    return (n+s['day']-1)%8

def remember_sale(s,n,sku):
    if s.get('nextRegular'):return
    if n==0 and s.get('regular'):return
    s['nextRegular']=dict(sku=sku,profile=guest_profile(s,n),segmentIndex=(n+s['day'])%len(catalog.CUSTOMER_SEGMENTS),
                          size=['S','M','L'][(n+s['day'])%3])

def offered_items(s,n):
    offer=s.get('offers',{}).get(str(n))
    return [offer['i']] if offer and not offer['ext'] else []

def sale_detail(s,n,items,subtotal,pair=0,staff=0,display=0):
    """Only realized amounts. Budget modifiers never enter the cash ledger."""
    routes=s.get('storyChoices',{})
    original=any(i>=floor.BASE_COUNT for i in items)
    extras={'成套搭配':pair,'店员服务':staff,'陈列':display,
            '神秘鉴赏':45 if guest_profile(s,n)==10 else 0,
            '原创限量':6 if original and routes.get('2')=='a' else 0,
            '秀场高定':4 if original and routes.get('5')=='a' else 0}
    extras={k:v for k,v in extras.items() if v}
    total=round(subtotal+sum(extras.values()),1)
    s['saleDetail']=dict(day=s['day'],n=n,subtotal=subtotal,extras=extras,total=total)
    return total

HEIRLOOM_CODES=frozenset(f'JWL{i:02d}' for i in range(1,19))
STORY_TELEMETRY_EVENTS=frozenset({'ch1_choice_a','ch1_choice_b','ch1_auto_default','ch1_success_a','ch1_success_b','ch1_missed','comm0_claim'})

def queue_telemetry(world, event, action=''):
    if isinstance(world, dict):
        world.setdefault('_telemetry_pending', []).append((event, str(action or '')))

def flush_telemetry(conn, pending, host='server'):
    if not pending:
        return
    try:
        day_k=time.strftime('%Y-%m-%d', time.gmtime())
        for ev, act in pending:
            conn.execute(
                'INSERT INTO telemetry_daily(day,event,host,action,count,value_sum) VALUES(?,?,?,?,1,0) '
                'ON CONFLICT(day,event,host,action) DO UPDATE SET count=count+1',
                (day_k, ev, host, act)
            )
    except Exception:
        pass

def ch1_promise_on():
    return bool(BALANCE.get('ch1PromiseEnabled', True))

def ch1_active(s, choice=None):
    if not ch1_promise_on():return False
    c=s.get('ch1')
    return isinstance(c,dict) and c.get('result')=='pending' and s.get('day')==c.get('promiseDay') and (choice is None or c.get('choice')==choice)

def visitor(s,now=None,n=None,shelf=None):
    if n is None:n=floor.manual_queue(s)[0]
    if shelf is None:shelf=s['shelf']
    pool=list(dict.fromkeys(floor.sku(a) for a in s['layout'] if floor.sku(a)>=0))
    first=(n+s['day']-1)%len(pool)
    i=next((j for j in pool[first:]+pool[:first] if shelf[j]>0),pool[first])
    regular=s.get('regular') if n==0 else None
    ch1_b=(n==0 and ch1_active(s,'b'))
    if ch1_b:
        i=0
    elif regular and regular['sku'] in pool and shelf[regular['sku']]>0:
        i=regular['sku']
    size='M' if ch1_b else (regular['size'] if regular else ['S','M','L'][(n+s['day'])%3])
    mannequin_bonus=4 if any(a[0]==7 and floor.sku(a)==i for a in s['layout']) else 0
    extra_b=floor.staff_budget_bonus(s,now or 0)
    _,floor_bud=floor.floor_style_bonuses(s,now or 0)
    seg=catalog.CUSTOMER_SEGMENTS[1 if ch1_b else (regular['segmentIndex'] if regular else (n+s['day'])%len(catalog.CUSTOMER_SEGMENTS))]
    item_meta=catalog.CATALOG_200[i if i<floor.BASE_COUNT else s['designs'][i]['kind']]
    tag_match=any(tg in (item_meta.get('style_tags') or []) for tg in seg['tags'])
    seg_bonus=8 if tag_match else 0
    base_val=BASE[i if i<floor.BASE_COUNT else s['designs'][i]['kind']]
    case_bonus=20 if s.get('caseUnlockedUntil',0)>(now or 0) else 0
    budget=round((base_val*seg['budgetMul'])+[6,0,-8,12,-4,8,0,-6,16,0,4,-2][n%12]+s['boost']+mannequin_bonus+extra_b+min(24,floor_bud)+seg_bonus+case_bonus,1)
    weather,season=daily_weather(s['day'])
    weather_bonus=4 if season and season in item_meta.get('season','') else 0
    event=s.get('streetEvent')
    trend_bonus=event['bonus'] if event and event['sku']==i else 0
    weekly=weekly_style(now) if now is not None and s['day']>=2 else None
    kind=i if i<floor.BASE_COUNT else s['designs'][i]['kind']
    style_bonus=weekly['bonus'] if weekly and weekly['sku']==kind else 0
    prof=0 if ch1_b else guest_profile(s,n)
    mystery_guest=(prof==10)
    mystery_bonus=45 if mystery_guest else 0
    routes=s.get('storyChoices',{})
    affinity=sum(3 for ch in ('0','3','4','6') if routes.get(ch)=='a')
    if regular and routes.get('1')=='a':affinity+=8
    budget=round(budget+weather_bonus+trend_bonus+style_bonus+mystery_bonus+affinity,1)
    if ch1_b:
        basket=[0,0]
    else:
        basket=[i]
        limit=3 if n%6==4 else 2 if n%3==1 else 1
        for offset in range(1,len(pool)*limit+1):
            if len(basket)>=limit:break
            j=pool[(pool.index(i)+offset)%len(pool)]
            mb=4 if any(a[0]==7 and floor.sku(a)==j for a in s['layout']) else 0
            if shelf[j]>basket.count(j) and s['price'][j]<=BASE[j if j<floor.BASE_COUNT else s['designs'][j]['kind']]+s['boost']+mb+seg_bonus:basket.append(j)
    ticket=s.get('ticket')
    if ticket and ticket['n']==n and ticket['day']==s['day']:
        basket=[k for k,_ in ticket['lines']]
        i=basket[0]
    mood=floor.guest_mood(s,n,now) if now is not None else 'happy'
    offer=s.get('offers',{}).get(str(n))
    reserved=bool(offer and not offer['ext'] and (ticket.get('reservedOnly') if ticket and ticket['n']==n else not shelf[i] or s['price'][i]>budget))
    if reserved:i=offer['i'];basket=[i]
    m_avail=s.get('sizes',{}).get(str(i),{}).get(size,1 if not ch1_b else 0)
    need_qty=2 if ch1_b else 1
    size_short=bool(m_avail<need_qty) if ch1_b else bool(shelf[i]>0 and m_avail==0)
    return dict(i=i,basket=basket,budget=budget,reservedOnly=reserved,ok=reserved or s['price'][i]<=budget and all(shelf[k]>=basket.count(k) for k in basket),
                measure=[68,72,76][s['day']%3],size=size,weather=weather,season=season,weatherBonus=weather_bonus,trendBonus=trend_bonus,regularSku=regular['sku'] if regular else (0 if ch1_b else None),
                sizeShortage=size_short,shortageQty=max(0,need_qty-m_avail) if ch1_b else (1 if size_short else 0),
                reservationId='CH1_LIN_B' if ch1_b else None,
                n=n,mood=mood,profile=prof,mysteryGuest=mystery_guest,mysteryBonus=mystery_bonus,styleBonus=style_bonus,
                segment=seg['id'],segmentName=seg['name'],secondaryTag=seg['secondary'],segmentColor=seg['color'],tagMatch=tag_match)

def sync_sizes(s):
    sizes=s.setdefault('sizes',{})
    for idx,total in enumerate(s.get('shelf',[])):
        key=str(idx)
        cur=sizes.get(key)
        if not isinstance(cur,dict):
            s_cnt=total//3;m_cnt=(total+1)//3;l_cnt=max(0,total-s_cnt-m_cnt)
            sizes[key]=dict(S=s_cnt,M=m_cnt,L=l_cnt)
            continue
        for k in ('S','M','L'):cur[k]=max(0,int(cur.get(k,0)))
        diff=total-(cur['S']+cur['M']+cur['L'])
        while diff>0:
            pick=min(('M','S','L'),key=lambda k:cur[k])
            cur[pick]+=1;diff-=1
        while diff<0:
            pick=max(('L','S','M'),key=lambda k:cur[k])
            if cur[pick]<=0:break
            cur[pick]-=1;diff+=1

def consume_size(s,idx,sz):
    sync_sizes(s)
    cur=s['sizes'].get(str(idx))
    if not cur:return
    if cur.get(sz,0)>0:cur[sz]-=1
    else:
        pick=max(('M','L','S'),key=lambda k:cur[k])
        if cur[pick]>0:cur[pick]-=1

def add_vip_points(s,pts):
    s['vipPoints']=s.get('vipPoints',0)+pts
    while s['vipPoints']>=100:
        s['vipPoints']-=100
        s['vipCount']=s.get('vipCount',0)+1

def record_paid_item(s,i):
    """Count a paid core or original item in the same transaction as checkout."""
    s['ledgerSold'][i]+=1
    if i>=floor.BASE_COUNT:
        tag=s.setdefault('designTags',{}).setdefault(str(i),dict(sales=0,likes=0))
        tag['sales']+=1
        happy=s['satisfaction']>=80
        tag['likes']+=int(happy)
        tag['comment']='肩线很服帖，走动时也自在。' if happy else '款式喜欢，下次想多试一个尺码。'
    order=s.get('dailyOrder')
    if not order or order['day']!=s['day'] or order['done'] or s['closed']:return
    if order['sku'] is not None and i!=order['sku']:return
    order['done']=True
    if s.get('clockElapsed',0)<order.get('rushUntil',0):
        order['rushDone']=True
        s['fabricRolls']=s.get('fabricRolls',0)+1
        s['rushWins']=s.get('rushWins',0)+1
    add_vip_points(s,order['points'])
    book=s.setdefault('orderBook',{})
    streak=book.get('streak',0)+1 if book.get('last')==s['day']-1 else 1
    book.update(total=book.get('total',0)+1,last=s['day'],streak=streak,
                best=max(streak,book.get('best',0)))

def maybe_spawn_after_sales(s,sku,size,price):
    if s.get('afterSales') or s.get('sold',0)<2 or s.get('sold',0)%3!=0:return
    swap={'S':'M','M':'L','L':'M'}.get(size,'M')
    kind='repair' if s['sold']%6==0 else 'exchange'
    guest=['林女士','陈先生','周小姐','许女士'][s['sold']%4]
    s['afterSales']=dict(id='as_'+uuid.uuid4().hex[:6],sku=sku,size=size,swapTo=swap,kind=kind,price=price,guest=guest)

def is_outfit_pair(s,basket,i,ext):
    if not basket:return False
    if ext:
        item=catalog.CATALOG_200[i] if 0<=i<len(catalog.CATALOG_200) else None
        return bool(item and item['dept']>=3)
    if i in basket:return False
    def grp(k):
        base_k=k if k<floor.BASE_COUNT else (s['designs'][k]['kind'] if k<len(s['designs']) and s['designs'][k] else 0)
        return 'top' if base_k in (0,4,5) else 'bottom'
    return any(grp(k)!=grp(i) for k in basket)

def restore(s,i):
    c=s.get('cargo')
    reserved=c['left'] if c and c['i']==i else 0
    key='shelf' if s['shelf'][i]+reserved<floor.capacity(s,i) else 'stock'
    s[key][i]+=1

def release_offer(s,n,paid):
    o=s.get('offers',{}).pop(str(n),None)
    if not o:return 0,0,0
    i=o['i']
    if not paid:
        if o['ext']:s['extShelf'][str(i)]=s['extShelf'].get(str(i),0)+1
        else:restore(s,i)
        return 0,0,0
    pair_bonus=o.get('pairBonus',0)
    seller=next((st for st in s['staff'] if st['id']==o.get('seller')),None)
    if seller:
        seller['paidItems']=seller.get('paidItems',0)+1
        seller['paidSales']=round(seller.get('paidSales',0)+o['price']+pair_bonus,2)
    if pair_bonus:
        s['satisfaction']=min(100,s['satisfaction']+2)
    if o['ext']:
        sold=s.setdefault('extSold',{})
        sold[str(i)]=sold.get(str(i),0)+1
    else:record_paid_item(s,i)
    return o['price'],o['cost'],pair_bonus

def offer_match(shape,item):
    if item.get('high_value') and shape not in ('glass_case','jewelry_case'):return False
    dept=item['dept']
    if shape=='jewelry_case':return dept==4
    if shape=='glass_case':return dept in (3,4)
    if shape=='shoe_rack':return dept==3 and '鞋' in item['name']
    if shape=='bag_rack':return dept==3 and '包' in item['name']
    if shape in ('screen','tower','step_stand'):return dept==3
    return shape in ('arch_rack','round_rack','double_rack','pants_rack','kids_rack','grid_shelf','clearance_bin','duo_mannequin') and dept<=2

def physical_offer(s,me,p,now,job):
    i,slot,ext,target=(p.get(k) for k in ('i','slot','ext','target'))
    layout=atelier.service_layout(s)
    fl=s.get('currentFloor',1)
    mode=p['mode']
    st=None
    if mode in ('guide','tea','desk'):
        st=next((e for e in s['staff'] if e['id']==p.get('employee')),None)
        check(not job and st and st.get('floor',1)==fl==p.get('floor') and st['role']==dict(guide='stylist',tea='barista',desk='promoter')[mode],'员工不在岗')
        check(now>=st.get('serviceAt',0),'服务冷却中')
        if mode!='guide':
            check(any(row[0]==12 for row in layout) if mode=='tea' else fl==1,'缺少服务设施')
            st['serviceAt']=now+24
            st['services']=st.get('services',0)+1
            s['satisfaction']=min(100,s['satisfaction']+(3 if mode=='tea' else 2))
            s['careUntil']=now+25
            return dict(served=True)
    check(type(slot)==int and slot in range(len(layout)) and type(i)==int and type(ext)==bool,'请重新选货')
    row=layout[slot]
    x,z=p['pos']
    if ext:
        check(6<=i<len(catalog.CATALOG_200) and i in s['extUnlocked'] and row[0]>=2)
        item=catalog.CATALOG_200[i]
        check(offer_match(catalog.FIXTURES_60[row[0]-2]['shape'],item),'柜台不匹配')
        stock,key=s['extShelf'],str(i)
        check(stock.get(key,0)>0,'该款已售罄')
        price,fair,cost=s['extPrice'].get(key,item['price']),item['price'],item['cost']
    else:
        check(floor.sku(row)==i and floor.allowed(s,i) and s['shelf'][i]>0,'没有该款现货')
        stock,key=s['shelf'],i
        price,fair,cost=s['price'][i],BASE[i if i<6 else s['designs'][i]['kind']],COST[i] if i<6 else 0
    context=[p['at'],s['day'],job,fl,row,i,ext]
    if p['mode']=='sample':
        check(hypot(x-row[1],z-row[2])<=2.85,'请走近货柜')
        me['sample']=dict(context=context,token=uuid.uuid4().hex,expires=now+300)
        return dict(token=me['sample']['token'])
    if not st:
        sample=me.get('sample',{})
        check(p['mode']=='offer' and sample.get('context')==context and sample['token']==p.get('sample') and now<sample['expires'],'样品已失效，请重新拿取')
        px,pz=p['point']
        check(hypot(x-px,z-pz)<=2.15 and abs(px)<=5.4 and -3<=pz<=5+(6 if s.get('scale',0)>=2 else 3 if s['expanded'] else 0),'请走近店内顾客')
    check(type(target)==int)
    extra=-4<=target<0
    ticket=s.get('ticket') or {}
    check(extra or fl==1 and target in floor.manual_queue(s) and s['arrivals'][target]<=now and ticket.get('n')!=target and s['trials'].get(str(target),{}).get('state') not in ('trying','returning'),'顾客正在忙或已离开')
    offers=s.setdefault('offers',{})
    check(str(target) not in offers and (not extra or sum(o['extra'] for o in offers.values())<4),'请先完成已有推荐的结账')
    if not st:check(now>=s.get('offerAt',0),'请稍候再推荐')
    check(ext or stock[i]>sum(k==i for k,_ in ticket.get('lines',[])),'这件已锁定在收银单中')
    tgt_basket=[] if extra else visitor(s,now,target)['basket']
    interested=not extra and not ext and i in tgt_basket
    paired=not extra and is_outfit_pair(s,tgt_basket,i,ext)
    case_open=ext and item['dept']==4 and s.get('caseUnlockedUntil',0)>now
    chance=max(.15,min(.92,.46+s['satisfaction']*.002+(.08 if s.get('careUntil',0)>now else 0)+(st['level']*.008 if st else 0)+(.10 if interested else 0)+(.10 if paired else 0)+(.15 if case_open else 0)-max(0,price/fair-1)*.4))
    if st:
        st['serviceAt']=now+16
        st['services']=st.get('services',0)+1
    else:s['offerAt']=now+2.5
    if secrets.randbelow(10000)>=chance*10000:return dict(accepted=False)
    n=len(s['arrivals']) if extra else target
    if extra:s['arrivals'].append(max(now,s['arrivals'][-1]))
    stock[key]-=1
    offers[str(n)]=dict(i=i,ext=ext,price=price,cost=cost,extra=extra)
    if paired:
        offers[str(n)]['paired']=True
        offers[str(n)]['pairBonus']=12
    if st:offers[str(n)]['seller']=st['id']
    else:del me['sample']
    s['pitchCount']+=1
    s['satisfaction']=min(100,s['satisfaction']+2)
    return dict(accepted=True,n=n,price=price,paired=paired)

def try_on(s,now,closing=False):
    if not s['setup'] or s['closed']:return
    for t in s['trials'].values():
        if t['state'] in ('back','tidied','none'):continue
        if closing or (not t['leave'] and now>=t['at']+24):
            restore(s,t['i'])
            t['state']='back'
        elif now>=t['at']+17:t['state']='left' if t['leave'] else 'returning'
    if closing:return
    for k in floor.manual_queue(s):
        at=s['arrivals'][k]
        age=now-at
        if k%4<2 or str(k) in s['trials'] or age<7:continue
        g=visitor(s,now)
        pool=list(dict.fromkeys(floor.sku(a) for a in s['layout'] if floor.sku(a)>=0))
        i=next((j for j in sorted(pool,key=lambda v:-s['shelf'][v]) if s['shelf'][j]>max(1,g['basket'].count(j))),None)
        if i is None:
            s['trials'][str(k)]=dict(state='none')
            continue
        leave=k%4==2
        state='trying' if age<17 else 'left' if leave else 'returning' if age<24 else 'back'
        if state!='back':s['shelf'][i]-=1
        s['trials'][str(k)]=dict(i=i,at=at,leave=leave,state=state)

def dispatch_kiosks(s,now,protect_head=False):
    if not s['setup'] or s['closed'] or s['clockElapsed']>=floor.duration(s) or now<s['selfAt']:return
    cells=None
    for k,x,z,rot,*_ in s['layout']:
        if k!=8 or any(l['x']==x and l['z']==z for l in s['selfLanes']):continue
        if any(e[3:5]==[x,z] and now<e[1]+5 for e in s['depart']):continue
        queue=floor.manual_queue(s)
        if len(queue)<2:break
        head=visitor(s,now,queue[0])
        wait=now-s['arrivals'][head['n']]-24
        if wait<0:break
        free=s['shelf'].copy()
        if head['ok'] and not head['reservedOnly']:
            for i in head['basket']:free[i]-=1
        guest=None
        for q,n in enumerate(queue[1:],1):
            if now<s['arrivals'][n]+24:break
            candidate=visitor(s,now,n,free)
            if candidate['ok'] and not candidate['reservedOnly']:
                guest=candidate
                break
        if not protect_head and not s.get('ticket') and head['ok'] and not head['reservedOnly'] and wait>=(24 if guest else 10):
            guest,q=head,0
        if not guest:break
        if cells is None:cells=floor.kiosk_cells(s)
        spot=floor.kiosk_spot(s,cells,x,z,rot)
        if not spot:continue
        tx,tz=spot
        distance=hypot(tx-(-.32 if q<7 else .54),tz+2.45-(q if q<7 else 12-q)*.82)
        walk=max(3,min(8,ceil(distance/1.48)+(3 if now-s['arrivals'][guest['n']]<25 else 1)))
        lines=[[i,s['price'][i]] for i in guest['basket']]
        pay_at=now+walk+2+len(lines)
        for i,_ in lines:s['shelf'][i]-=1
        s['selfLanes'].append(dict(n=guest['n'],x=x,z=z,rot=rot,tx=tx,tz=tz,started=now,arriveAt=now+walk,
                                   payAt=pay_at,finishAt=pay_at+2,lines=lines,mood=guest['mood']))

def finish_kiosks(account,s,now,closing=False):
    for lane in s['selfLanes'][:]:
        if now<lane['payAt' if closing else 'finishAt']:
            if closing:
                for i,_ in lane['lines']:restore(s,i)
                s['selfLanes'].remove(lane)
            continue
        s['selfLanes'].remove(lane)
        v=round(sum(price for i,price in lane['lines']),1)
        expense=sum(COST[i] for i,_ in lane['lines'] if i<floor.BASE_COUNT)
        for i,_ in lane['lines']:record_paid_item(s,i)
        delta=(4 if s['peak'] else 2) if lane['mood']=='happy' else 1 if lane['mood']=='neutral' else -3
        s['satisfaction']=max(0,min(100,s['satisfaction']+delta))
        remember_sale(s,lane['n'],lane['lines'][0][0])
        floor.depart(s,now,True,lane)
        addons=offered_items(s,lane['n'])
        extra,fee,pair_bonus=release_offer(s,lane['n'],True)
        v=sale_detail(s,lane['n'],[i for i,_ in lane['lines']]+addons,round(v+extra,1),pair_bonus);expense+=fee
        for field in ('sales','totalSales','selfRevenue'):s[field]=round(s[field]+v,1)
        s['profit']=round(s['profit']+v-expense,1)
        s['selfUsed']+=1
        account['cash']=round(account['cash']+v,1)
        s['last']=f'自助收银完成 {len(lane["lines"])+bool(extra)} 件 +¥{v}'+(f'（含搭配 +¥{pair_bonus}）' if pair_bonus else '')

def commission_ready(s,cid):
    if cid==0:return ((s['sold']>=1 or any(s.get('ledgerSold',[]))) and any(k<51 for k in s.get('extUnlocked',[]))) or (ch1_promise_on() and (s.get('ch1') or {}).get('result')=='success')
    if cid==1:return s.get('floors',1)>=2 or any(51<=k<100 for k in s.get('extUnlocked',[]))
    if cid==2:return (sum(s['owned'])+sum(s.get('extOwned',{}).values()))>=6 or any(k>=100 for k in s.get('extUnlocked',[]))
    if cid==3:return bool(s.get('decorChanged')) or s.get('theme',0)!=0 or s.get('lightMode',0)!=0
    if cid==4:return any(st.get('level',1)>=2 or st.get('xp',0)>0 for st in s.get('staff',[]))
    if cid==5:return s.get('showCount',0)>=1
    return False

def add_staff_xp(s,amount):
    for st in s.get('staff',[]):
        st['xp']=st.get('xp',0)+amount
        while st['xp']>=100 and st['level']<10:
            st['xp']-=100
            st['level']+=1

def story_ready(me,s,chapter):
    if chapter==0:return s['setup'] and (s['sold']>=1 or any(s.get('ledgerSold',[]))) and (s['cut']>=1 or s['reviews']>=1)
    if chapter==1:return s['level']>=2 and len(s['suppliers'])>=2 and (bool(s['poster']) or s['posted'])
    if chapter==2:return len(s['designs'])>floor.BASE_COUNT and (s['pitchCount']>=1 or any(a[0] in (6,7,8,9,11,12) for a in s['layout']))
    if chapter==3:return s['level']>=3 and s['satisfaction']>=85 and any(a[0] in (8,9,11,12) for a in s['layout'])
    if chapter==4:return s['level']>=4 and (s['expanded'] or len(me['shops'])>=2) and s['totalSales']>=1200
    if chapter==5:return s.get('floors',1)>=2 and s.get('showCount',0)>=1 and len(s.get('commissions',[]))>=1
    if chapter==6:return len(me['shops'])>=2 and len(s.get('commissions',[]))>=2 and s['totalSales']>=6000
    return False

COOP_ROLE_NAMES = ('收银','推销宣传','服务台服务','理货')

def make_pid(u):
    return 'RK-' + hashlib.sha256(str(u).encode()).hexdigest()[:6].upper()

def platform_subsidy(seed_str):
    h = int(hashlib.sha256(seed_str.encode()).hexdigest()[:8], 16)
    return float(8 + (h % 28))

def ensure_user(users, u):
    if u not in users:
        users[u]=dict(name='人靠衣装' if not users else f'时尚分号 {len(users)+1:02}',cash=880,shops=[store()],at=0,earned=0)
    acc=users[u]
    acc.setdefault('pid', make_pid(u))
    acc.setdefault('guideSeen', False)
    acc.setdefault('speedLevel', 1)
    acc.setdefault('soldBranches', [])
    acc.setdefault('friends', {})
    acc.setdefault('friendRequests', [])
    acc.setdefault('notices', [])
    acc.setdefault('subsidyDay', '')
    acc.setdefault('subsidyCountToday', 0)
    acc.setdefault('adSkipDay', '')
    acc.setdefault('adSkipCountToday', 0)
    acc.setdefault('adReliefDay', '')
    acc.setdefault('adReliefCountToday', 0)
    acc.setdefault('adBonusDay', '')
    acc.setdefault('adBonusCountToday', 0)
    acc.setdefault('adGachaDay', '')
    acc.setdefault('adGachaCountToday', 0)
    acc.setdefault('adRushDay', '')
    acc.setdefault('adRushCountToday', 0)
    if 'adSubject' not in acc: acc['adSubject']=uuid.uuid4().hex
    acc.setdefault('rateableCoops', [])
    acc.setdefault('transfers', [])
    acc.setdefault('brandReviews', max((sh.get('reviews', 0) for sh in acc['shops']), default=0))
    acc['brandLevel'] = brand_level_from_reviews(acc['brandReviews'])
    acc.setdefault('sharedSuppliers', sorted({sup for sh in acc['shops'] for sup in sh.get('suppliers', [0])}))
    acc.setdefault('sharedWholesalers', sorted({w for sh in acc['shops'] for w in sh.get('wholesalers', ['W01','W02','W03'])}))
    acc.setdefault('sharedExtUnlocked', sorted({cid for sh in acc['shops'] for cid in sh.get('extUnlocked', [])}))
    return acc

def sync_account_shared(acc):
    """Ch6.3: Global Shared Matrix (brand reviews/level, suppliers, wholesalers, ext catalog)."""
    sups=set(acc.get('sharedSuppliers', [0]))
    wss=set(acc.get('sharedWholesalers', ['W01','W02','W03']))
    exts=set(acc.get('sharedExtUnlocked', []))
    for sh in acc['shops']:
        sups.update(sh.get('suppliers', []))
        wss.update(sh.get('wholesalers', []))
        exts.update(sh.get('extUnlocked', []))
    acc['sharedSuppliers']=sorted(sups)
    acc['sharedWholesalers']=sorted(wss)
    acc['sharedExtUnlocked']=sorted(exts)
    acc['brandReviews']=max(0, acc.get('brandReviews', 0))
    acc['brandLevel']=brand_level_from_reviews(acc['brandReviews'])
    for sh in acc['shops']:
        sh['suppliers']=list(acc['sharedSuppliers'])
        sh['wholesalers']=list(acc['sharedWholesalers'])
        sh['extUnlocked']=list(acc['sharedExtUnlocked'])
        for cid in acc['sharedExtUnlocked']:
            if str(cid) not in sh.get('extPrice', {}) and cid < len(catalog.CATALOG_200):
                sh.setdefault('extPrice', {})[str(cid)] = catalog.CATALOG_200[cid]['price']
        sh['reviews']=acc['brandReviews']
        sh['level']=acc['brandLevel']

def add_brand_reviews(acc, delta):
    acc['brandReviews']=max(0, acc.get('brandReviews', 0) + delta)
    acc['brandLevel']=brand_level_from_reviews(acc['brandReviews'])
    for sh in acc['shops']:
        sh['reviews']=acc['brandReviews']
        sh['level']=acc['brandLevel']

def push_notice(acc, text, now):
    acc.setdefault('notices', []).append(dict(text=text, at=now))
    if len(acc['notices']) > 12:
        acc['notices'] = acc['notices'][-12:]

def run(world,u,p,now,_ad_probe=False):
    users,jobs=world['users'],world['jobs']
    friend_invites=world.setdefault('friendInvites',[])
    invite_links=world.setdefault('inviteLinks',{})
    me=ensure_user(users, u)
    if p and 'expectedShopper' in p:
        check(p['expectedShopper']==me['adSubject'],'账号已切换，请刷新后操作','E_SHOPPER_CHANGED')
    for uid in list(users.keys()):
        ensure_user(users, uid)
    for account in users.values():
        ad_reservations.maintenance(account,now)
    if p and p.get('action') in ('reserve_ad','release_ad','settle_ad','ad_reservation_status'):
        r=ad_reservations.command(sys.modules[__name__],world,u,p,now)
        return dict(run(world,u,None,now),adReservation=ad_reservations.public(r))
    hold=ad_reservations.active(me)
    if p and hold and not _ad_probe:
        safe=('clock','scan','pack','收银','self_checkout','buy','buy_ext','receive','place','stitch','裁剪','pickup','unseal','补货','return','推销','skip','cancel_order','pay')
        check(p.get('action') in (('clock',) if hold['action']=='ad_flagship_trial' else safe),'正在确认视频奖励，请稍候或在福利站取消预留','E_AD_PENDING')
    active_trial=me.get('flagshipTrial')
    expired=False
    if active_trial and active_trial.get('active'):
        deadline=active_trial.setdefault('expiresAt',active_trial['startedAt']+BALANCE['flagshipTrial']['durationSeconds'])
        expired=now>=deadline or me['shops'][0]['closed']
        if expired:
            # Discard the triggering command instead of applying it to the restored shop.
            p=dict(action='finish_flagship_trial')
    elif p and p.get('trialStartedAt') is not None:
        check(False,'体验已结束，请在原店重新操作','E_TRIAL_ENDED')
    def active_friend_invite(uid=u):
        return next((x for x in friend_invites if x['to']==uid and x['status']=='active'),None)
    def current():
        fi=active_friend_invite(u)
        if fi: return (fi['owner'], fi['at'])
        w=next((x for x in jobs if x['worker']==u),None)
        return (w['owner'],w['at']) if w else (u,me['at'])
    def place(x):
        return users[x['owner']]['shops'][x['at']]
    def finish_invite(inv, completed):
        owner=users[inv['owner']]
        target_shop=place(inv)
        atelier.release(target_shop, inv['id'])
        if completed:
            worker=users[inv['to']]
            # Ch1 PRD: Platform random subsidy daily cap = 5 times/day
            day_key=time.strftime('%Y-%m-%d', time.gmtime(now))
            if worker.get('subsidyDay')!=day_key:
                worker['subsidyDay']=day_key
                worker['subsidyCountToday']=0
            if worker['subsidyCountToday']<5:
                sub=inv['subsidy']
                worker['subsidyCountToday']+=1
                sub_note=f'平台补贴 ¥{sub}（今日 {worker["subsidyCountToday"]}/5）'
            else:
                sub=0.0
                sub_note='今日平台补贴已达 5 次上限（¥0）'
            total_earn=round(inv['wage']+sub,1)
            worker['cash']=round(worker['cash']+total_earn,1)
            worker['earned']=round(worker['earned']+total_earn,1)
            target_shop['profit']=round(target_shop['profit']-inv['wage'],1)
            target_shop['wage']=round(target_shop['wage']+inv['wage'],1)
            # Both gain intimacy
            if inv['to'] in owner['friends']:
                owner['friends'][inv['to']]['intimacy']=owner['friends'][inv['to']].get('intimacy',0)+10
            if inv['owner'] in worker['friends']:
                worker['friends'][inv['owner']]['intimacy']=worker['friends'][inv['owner']].get('intimacy',0)+10
            owner.setdefault('rateableCoops',[]).append(dict(id=inv['id'],partnerUid=inv['to'],partnerName=worker['name'],service=inv['service'],rated=False))
            owner['rateableCoops']=owner['rateableCoops'][-6:]
            worker.setdefault('rateableCoops',[]).append(dict(id=inv['id'],partnerUid=inv['owner'],partnerName=owner['name'],service=inv['service'],rated=False))
            worker['rateableCoops']=worker['rateableCoops'][-6:]
            target_shop['last']=f'好友 {worker["name"]} 完成「{inv["service"]}」· 支付工资 ¥{inv["wage"]} · 亲密度 +10'
            push_notice(owner, f'🤝 好友 {worker["name"]} 已完成「{inv["service"]}」（工资 ¥{inv["wage"]} · 亲密度 +10）', now)
            push_notice(worker, f'💰 完成好友「{inv["service"]}」获得 ¥{total_earn}（工资 ¥{inv["wage"]} + {sub_note} · 亲密度 +10）', now)
        else:
            owner['cash']=round(owner['cash']+inv['wage'],1)
            target_shop['last']=f'好友「{inv["service"]}」邀请已结束 · 退回托管工资 ¥{inv["wage"]}'
        if inv in friend_invites:
            friend_invites.remove(inv)
    def finish(x,paid):
        owner=users[x['owner']]
        atelier.release(place(x),x['id'])
        if paid and not x.get('shift'):
            worker=users[x['worker']]
            worker['cash']=round(worker['cash']+x['pay'],1)
            worker['earned']=round(worker['earned']+x['pay'],1)
            place(x)['profit']=round(place(x)['profit']-x['pay'],1)
            place(x)['wage']=round(place(x)['wage']+x['pay'],1)
            place(x)['last']+=' · 已付工钱 '+str(x['pay'])
        else:
            owner['cash']=round(owner['cash']+x.get('left',x['pay']),1)
            place(x)['last']='委托结束 · 退回 '+str(x.get('left',x['pay']))+' 金币'
        jobs.remove(x)
    def settle(account,t):
        if t['closed']:return
        finish_kiosks(account,t,now,closing=True)
        try_on(t,now,True)
        if not t.get('columnDay') and sum(t.get('ledgerSold',[])) and t['satisfaction']>=80 and (t['reviews'] or t['cut']):
            t['columnDay']=t['day']
            add_brand_reviews(account,1)
        for n in list(t.get('offers',{})):release_offer(t,n,False)
        for j in jobs[:]:
            if place(j) is t:finish(j,False)
        for inv in friend_invites[:]:
            if place(inv) is t:finish_invite(inv,False)
        atelier.release(t,None)
        # Opening Day 1 is rent-free so new players get a positive first daily bill; ¥80/day from Day 2+.
        rent=0 if t['day']==1 else 80
        staff_wage=sum(staff_daily_wage(st) for st in t.get('staff',[]))
        total_wage=round(t['wage']+staff_wage,1)
        account['cash']=round(account['cash']-rent-staff_wage,1)
        net=round(t['profit']-rent-staff_wage,1)
        if t.get('satisfaction',80)<50:
            add_brand_reviews(account,-1)
        # Single authoritative point for Ch1 promise: D1 settle auto-defaults unset choice to Route B (no choice bonus); D2 settle softly marks unfulfilled promise as missed.
        if ch1_promise_on() and t is account['shops'][0]:
            if 0 in t.get('stories',[]) and '0' not in t.get('storyChoices',{}) and not t.get('ch1'):
                t.setdefault('storyChoices',{})['0']='b'
                t['ch1']=dict(choice='b',autoDefault=True,promiseDay=t['day']+1,result='pending',completedSource=None,completedDay=None)
                t.setdefault('npcRelations',{})['lin_wanqing']=dict(
                    relationship_level=1,service_choice='b',last_purchase_sku=0,
                    next_event='EVENT_LIN_COLLEAGUE_GROUP',next_visit_day=t['day']+1,
                    vip_potential=True,target_sku=0,size='M',qty=2,
                    forecast='未主动抉择，首章已按常规备货（默认 B）推进：林婉清明日前来选购 2 件桃花短衫（M 码）现货（无专属选项奖）。',
                    reply='系统记录：首日未确认抉择，已按常规现货路线推进。'
                )
                t['nextRegular']=dict(sku=0,profile=0,segmentIndex=1,size='M',qty=2,name='林婉清',route='b',note=t['npcRelations']['lin_wanqing']['forecast'])
                queue_telemetry(world,'ch1_auto_default')
            elif isinstance(t.get('ch1'),dict) and t['ch1'].get('result')=='pending' and t['day']>=t['ch1'].get('promiseDay',2):
                t['ch1']['result']='missed'
                queue_telemetry(world,'ch1_missed')
        t['streak']=t['streak']+1 if net<0 else 0
        reset=t['streak']>=3
        if reset:t.update(price=[BASE[i if i<floor.BASE_COUNT else t['designs'][i]['kind']] for i in range(len(t['price']))],streak=0)
        rent_lbl='开业首日免租' if rent==0 else f'租金 ¥{rent}'
        t.update(closed=True,peak=0,last=f'今日已打烊（{rent_lbl} + 员工日薪 ¥{staff_wage}）',bill=dict(day=t['day'],sold=t['sold'],lost=t['lost'],
            sales=t['sales'],cost=round(t['sales']-t['profit']-t['wage'],1),wage=total_wage,staffWage=staff_wage,rent=rent,net=net,reset=reset,
            satisfaction=t['satisfaction']))
    owner_now,at_now=current()
    active_room=users[owner_now]['shops'][at_now]
    for uid,account in users.items():
        sync_account_shared(account)
        for idx_s,t in enumerate(account['shops']):
            floor.init_store(t,now)
            if not t['setup']:
                t['started']=now;t['lastTick']=now
                continue
            for q in t['orders'][:]:
                if now>=q['at']:
                    t['stock'][q['i']]+=q['qty']
                    t['ledgerIn'][q['i']]+=q['qty']
                    t['orders'].remove(q)
                    t['last']='新货已送到收货区'
            # Ch6.3 PRD: ONLY advance business clock of the store currently being operated/visited!
            if t is active_room and not expired:
                if t.get('ticket') and now>t['ticket']['expires']:
                    t['ticket']=None
                if not t['closed']:finish_kiosks(account,t,now)
                if not t['closed'] and floor.advance_clock(t,now):
                    floor.tick(t,now)
                    settle(account,t)
            else:
                t['lastTick']=now
    for x in jobs[:]:
        if x['until']<=now:
            finish(x,False)
    for inv in friend_invites[:]:
        if inv['until']<=now:
            finish_invite(inv,False)
    owner,at=current()
    room=users[owner]['shops'][at]
    try_on(room,now)
    command=(p or {}).get('action')
    if command not in ('close','layout'):
        protect_head=(command in ('scan','pay','pack','收银','skip','post')
                      or any(place(x) is room and x['role']=='收银' for x in jobs)
                      or any(place(x) is room and x['status']=='active' and x['service']=='收银' for x in friend_invites))
        dispatch_kiosks(room,now,protect_head)
    floor.tick(room,now)
    atelier.init(room)
    def mine():
        return next((x for x in jobs if x['worker']==u),None)
    def visible(x):
        return {**{k:x[k] for k in ['id','role','at','until','pay','shift','left']},'name':users[x['owner']]['name'],'taken':bool(x['worker'])}
    def vis_invite(inv):
        ow=users[inv['owner']];to_u=users[inv['to']]
        return dict(id=inv['id'],owner=inv['owner'],ownerPid=ow['pid'],ownerName=ow['name'],
                    to=inv['to'],toPid=to_u['pid'],toName=to_u['name'],at=inv['at'],
                    service=inv['service'],wage=inv['wage'],subsidy=inv['subsidy'],
                    duration=inv['duration'],status=inv['status'],until=inv['until'],intimacyGain=10)
    def trial_eligible():
        return (me.get('guideSeen',False) and me['shops'][me['at']]['setup']
                and not me.get('flagshipTrial') and not me.get('flagshipTrialDone')
                and not mine() and not active_friend_invite()
                and not any(x['owner']==u for x in jobs)
                and not any(x['owner']==u and x['status'] in ('pending','active') for x in friend_invites))

    def view():
        if me.get('flagshipTrial') and me['shops'][0]['closed']:
            return run(world,u,None,now)
        fi=active_friend_invite(u)
        work=mine()
        own=next((x for x in jobs if x['owner']==u and x['at']==me['at']),None)
        s=place(fi) if fi else (place(work) if work else me['shops'][me['at']])
        floor.init_store(s,now)
        atelier.init(s)
        sync_sizes(s)
        who,idx=current()
        members={who:'店长'}
        for j in jobs:
            if place(j) is s and j['worker']:members[j['worker']]=j['role']
        for inv in friend_invites:
            if place(inv) is s and inv['status']=='active':members[inv['to']]=inv['service']
        rid=hashlib.sha256((who+':'+str(idx)).encode()).hexdigest()[:16]
        team=[visible(x) for x in jobs if place(x) is s]
        friends_list=[dict(uid=fuid,pid=users[fuid]['pid'],name=users[fuid]['name'],
                           intimacy=meta.get('intimacy',0),intimacyLv=1+meta.get('intimacy',0)//20)
                      for fuid,meta in me['friends'].items() if fuid in users]
        incoming_invites=[vis_invite(x) for x in friend_invites if x['to']==u and x['status']=='pending']
        outgoing_invites=[vis_invite(x) for x in friend_invites if x['owner']==u]
        my_links=[dict(token=tk,service=lk['service'],wage=lk['wage'],duration=lk['duration'],used=bool(lk.get('usedBy')))
                  for tk,lk in invite_links.items() if lk['owner']==u and not lk.get('usedBy')]
        branches_info=[dict(idx=k,setup=sh['setup'],level=sh['level'],floors=len(sh.get('floorMeta',{'1':1})),
                            custodian=sh.get('custodian'),soldOut=sh.get('soldOutBranch',False) or (k in me['soldBranches']),
                            stockTotal=sum(sh['stock']),shelfTotal=sum(sh['shelf']),sales=sh.get('totalSales',0))
                       for k,sh in enumerate(me['shops'])]
        day_key=time.strftime('%Y-%m-%d', time.gmtime(now))
        sub_used=me.get('subsidyCountToday',0) if me.get('subsidyDay')==day_key else 0
        budget=ad_budget(me,now,s.get('day',1))
        counters={'ad'+key+'LeftToday':budget['slots'][a]['left'] for a,key in AD_ACTIONS.items()}
        # Accumulate elapsed offline time once per return, retaining sub-cent remainder.
        last=me.get('lastActiveAt')
        cursor=max(last or now,me.get('offlineSeenAt',last or now),me.get('offlineAccruedAt',last or now))
        if s['setup'] and not s['closed'] and last and now-last>=120 and now-cursor>=120 and not ad_reservations.active(me):
            seconds=min(21600,max(0,now-cursor))
            rate=8+s['level']*4+len(s.get('staff',[]))*5
            raw=seconds*rate/60+me.get('offlineRemainder',0)
            amount=min(360,int(raw*10)/10)
            me['offlineRemainder']=round(raw-int(raw*10)/10,8)
            pending=me.get('offlinePending') or dict(amount=0,minutes=0,at=now)
            pending.update(amount=round(min(360,pending['amount']+amount),1),minutes=pending['minutes']+seconds/60,eligibleMinutes=max(pending.get('eligibleMinutes',pending['minutes']),seconds/60))
            me['offlinePending']=pending
            me['offlineAccruedAt']=now
        me['offlineSeenAt']=now
        budget['quotes']=ad_quotes(s,me,budget['cashLeft'])
        wh_used=sum(s['stock'])+sum(s.get('extStock',{}).values())+sum(q['qty'] for q in s.get('orders',[]))
        trial=me.get('flagshipTrial')
        trial_view=None
        if isinstance(trial,dict) and trial.get('active'):
            trial_view=dict(
                active=True,
                expiresAt=trial['expiresAt'],returning=bool(trial.get('saved')),
                startedAt=trial.get('startedAt',now),
                starterCash=trial.get('starterCash',BALANCE['startCash']),
                baseBonus=trial.get('baseBonus',BALANCE['flagshipTrial']['baseBonus']),
                revenueRate=trial.get('revenueRate',BALANCE['flagshipTrial']['revenueRate']),
                maxBonus=trial.get('maxBonus',BALANCE['flagshipTrial']['maxBonus']),
                trialSales=round(float(s.get('sales',0)),1),
                trialProfit=round(max(0.0,float(s.get('profit',0))),1),
                trialSold=int(s.get('sold',0)),
                bonusEstimate=trial_bonus_calc(trial,s),
                closed=bool(s.get('closed')),
            )
        return dict(name=me['name'],pid=me['pid'],adSubject=me['adSubject'],adConfigured=bool(ad_secret()),
                    previewSandbox=preview_sandbox_enabled(),taptapLoginAvailable=taptap_login_available(),
                    checkin=checkin_status(me,now) if s['setup'] and not (trial_view or fi or work) else None,
                    weeklyStyle=weekly_style(now),flagshipTrial=trial_view,flagshipTrialDone=me.get('flagshipTrialDone'),
                    flagshipTrialEligible=trial_eligible(),guideCompleted=bool(me.get("guideCompleted")),flagshipTrialSpec=BALANCE['flagshipTrial'],
                    cash=me['cash'],earned=me['earned'],
                    brandReviews=me.get('brandReviews',0),brandLevel=me.get('brandLevel',1),
                    subsidyLeftToday=max(0,5-sub_used),
                    adBudget=budget,adPending=ad_reservations.public(ad_reservations.active(me)) if ad_reservations.active(me) else None,**counters,
                    offlinePending=me.get('offlinePending'),
                    coopDecorAllowed=bool(s.get('coopDecorAllowed')),
                    rateableCoops=[x for x in me.get('rateableCoops',[]) if not x.get('rated')][-4:],
                    guideSeen=bool(me.get('guideSeen')),
                    warehouseCap=floor.warehouse_capacity(s),warehouseUsed=wh_used,
                    transfers=me.get('transfers',[])[-12:],
                    speedLevel=me['speedLevel'],soldBranches=me['soldBranches'],
                    count=len(me['shops']),at=me['at'],branches=branches_info,
                    team=team,room=rid,_members=members,
                    friends=friends_list,friendRequests=me['friendRequests'],
                    incomingInvites=incoming_invites,outgoingInvites=outgoing_invites,
                    activeInvite=vis_invite(fi) if fi else None,inviteLinks=my_links,
                    notices=me['notices'][-6:],
                    # Presentation only. The checkout transaction owns stock and money.
                    shoppingPlans={n:plan['basket'] if plan['ok'] and not plan['reservedOnly'] else []
                                   for n in floor.manual_queue(s) if s['arrivals'][n]<=now
                                   for plan in [visitor(s,now,n)]},
                    queueStatus=floor.queue_status(s,now),
                    inventoryAudit=floor.inventory_audit(s),
                    shop=s,guest=visitor(s,now),work=visible(work) if work else None,own=visible(own) if own else None,
                    hall=[visible(x) for x in jobs if x['owner']!=u and not x['worker']],now=now)
    def init_showcase_state():
        b1=store();floor.init_store(b1,now)
        b1.update(setup=True,level=6,reviews=11,suppliers=[0,1,2,3,4,5],owned=[2,2,2,2,2,2,1,1,2,1,1],
                  shelf=[6,6,6,6,6,6],stock=[10,10,10,10,10,10],theme=2,lightMode=0,floors=2,transit=dict(escalator=True,elevator=False),
                  staff=[dict(id='b1_mgr',name='程慕远',role='cashier',level=4,xp=20,floor=1)],custodian='b1_mgr',
                  layout=[[0,-3,1,0,0],[3,3,1,0,4],[7,3,-1.5,0,4],[8,-3,-1.5,0]],last='分店 1 · 都市轻奢馆营业中')
        b1['ledgerIn']=[16]*6;b1['ledgerSold']=[0]*6
        b2=store();floor.init_store(b2,now)
        b2.update(setup=True,level=5,reviews=9,suppliers=[0,1,2,3,4,5],owned=[2,2,2,2,2,2,1,1,2,1,1],
                  shelf=[6,6,6,6,6,6],stock=[10,10,10,10,10,10],theme=5,lightMode=3,
                  staff=[dict(id='b2_mgr',name='许青栀',role='stylist',level=4,xp=10,floor=1)],custodian='b2_mgr',
                  layout=[[0,-3,1,0,1],[3,3,1,0,3],[12,-3,-1.5,0]],last='分店 2 · 潮流高定馆营业中')
        b2['ledgerIn']=[16]*6;b2['ledgerSold']=[0]*6
        me.update(name='人靠衣装旗舰馆',cash=28800,speedLevel=3,soldBranches=[],transfers=[],brandReviews=18,brandLevel=8,
                  sharedSuppliers=[0,1,2,3,4,5],sharedWholesalers=['W01','W02','W03','W04','W05','W06','W07','W08','W09','W10','W11','W12','W13','W14'],
                  sharedExtUnlocked=list(range(6,len(catalog.CATALOG_200))),shops=[flagship_store(now),b1,b2],at=0)
        sync_account_shared(me)
        partner='vip_partner'
        if partner not in users:
            ps=store();floor.init_store(ps,now)
            ps.update(setup=True,level=4,suppliers=[0,1,2,3],shelf=[5,4,3,4,0,0],stock=[6,6,6,6,0,0],
                      layout=[[0,-3,1,0,0],[3,3,1,0,1]],last='好友精品店营业中')
            ps['ledgerIn']=[11,10,9,10,0,0];ps['ledgerSold']=[0]*6
            users[partner]=dict(name='林主理人 · 好友店',pid='RK-FRIEND',cash=2400,speedLevel=2,soldBranches=[],friends={},friendRequests=[],notices=[],shops=[ps],at=0,earned=120)
        me['friends'].setdefault(partner,dict(intimacy=35,since=now))
        users[partner]['friends'].setdefault(u,dict(intimacy=35,since=now))
        if not any(x['owner']==partner and x['to']==u for x in friend_invites):
            iid=uuid.uuid4().hex
            friend_invites.append(dict(id=iid,owner=partner,at=0,to=u,service='收银',wage=35,duration=300,
                                       status='pending',subsidy=platform_subsidy(iid),created=now,until=now+3600))
    if not p:
        if u.startswith('sc_') and not me['shops'][0].get('setup'):
            init_showcase_state()
        return view()
    me['lastActiveAt']=now
    a=p['action']
    if a in AD_ACTIONS:
        journal=[{}] if _ad_probe else verify_ad_receipt(a,p.get('receipt'),me,now)
        cur_shop_day=me['shops'][me['at']].get('day',1) if me.get('shops') else 1
        reward_budget=authorize_ad(me,a,now,cur_shop_day)
        cash_left=reward_budget['cashLeft']
        ad_cash=0
    w=mine()
    fi=active_friend_invite(u)
    if me.get('flagshipTrial') and a in ('showcase','starter','join_invite_link','accept_invite'):
        check(False,'请先结束旗舰店体验','E_TRIAL_ONLY')
    if a=='showcase':
        check(not w and not fi,'协作服务期间不能切换店铺')
        init_showcase_state()
        return view()
    if a=='starter':
        check(not w and not fi,'协作服务期间不能重置店铺')
        st=store();floor.init_store(st,now)
        st.update(setup=True,theme=0,lightMode=0,suppliers=[0],shelf=[3,0,0,0,0,0],layout=[[0,-3,1,0]],last='《人靠衣装》1F 女装标准店开张！')
        st['ledgerIn']=[3,0,0,0,0,0];st['ledgerSold']=[0]*6
        me.update(name='人靠衣装初心店',cash=880,speedLevel=1,soldBranches=[],transfers=[],brandReviews=0,brandLevel=1,
                  sharedSuppliers=[0],sharedWholesalers=['W01','W02','W03'],sharedExtUnlocked=[],shops=[st],at=0,
                  flagshipTrial=None)
        sync_account_shared(me)
        return view()
    if a=='ad_flagship_trial':
        check(not w and not fi,'协作服务期间不能开启旗舰店体验')
        check(trial_eligible(),'请先结束教学和协作，每个账号限体验一次','E_TRIAL_USED')
        check(not room.get('ticket') and not room.get('cargo'),'请先完成手上的操作')
        # Swap only business state. Identity, social data and ad receipts remain account-wide.
        fields=('shops','at','cash','speedLevel','soldBranches','transfers','brandReviews','brandLevel',
                'sharedSuppliers','sharedWholesalers','sharedExtUnlocked','offlinePending')
        saved={k:me.get(k) for k in fields}
        me.pop('sample',None)
        spec=BALANCE['flagshipTrial']
        trial_shop=flagship_store(now)
        trial_shop.update(
            day=1,closed=False,sales=0,profit=0,sold=0,lost=0,wage=0,
            isFlagshipTrial=True,started=now,lastTick=now,clockElapsed=0.0,
            last=(f'✨ 旗舰店限时体验开启，到时或打烊自动回店。结束后将带回固定创业补贴 ¥{spec["baseBonus"]}（终身 1 次，不占日常现金广告日帽）'
                  if not spec.get('revenueRate') else
                  f'✨ 旗舰店限时体验开启，到时或打烊自动回店。今日净营收 {int(spec["revenueRate"]*100)}%（保底 ¥{spec["baseBonus"]}，封顶 ¥{spec["maxBonus"]}）将作为补贴带回原店')
        )
        me['flagshipTrial']=dict(
            active=True,startedAt=now,expiresAt=now+spec['durationSeconds'],starterCash=float(me.get('cash',BALANCE['startCash'])),
            saved=saved,
            baseBonus=spec['baseBonus'],revenueRate=spec['revenueRate'],maxBonus=spec['maxBonus'],
        )
        me.update(
            cash=12000,speedLevel=3,soldBranches=[],transfers=[],brandReviews=18,brandLevel=8,
            sharedSuppliers=[0,1,2,3,4,5],
            sharedWholesalers=['W01','W02','W03','W04','W05','W06','W07','W08','W09','W10','W11','W12','W13','W14'],
            sharedExtUnlocked=list(range(6,len(catalog.CATALOG_200))),
            shops=[trial_shop],at=0,offlinePending=None,
        )
        sync_account_shared(me)
        journal[-1]['cash']=0
        me['adJournal']=journal
        return view()
    if a=='finish_flagship_trial':
        trial=me.get('flagshipTrial')
        check(isinstance(trial,dict) and trial.get('active'),'当前不在旗舰店体验日中')
        check(not w and not fi,'请先结束协作服务再结算体验日')
        ts_shop=me['shops'][0]
        bonus=trial_bonus_calc(trial,ts_shop)
        me['flagshipTrialDone']=dict(
            automatic=expired,bonus=bonus,trialSales=round(float(ts_shop.get('sales',0)),1),
            trialProfit=round(max(0.0,float(ts_shop.get('profit',0))),1),
            trialSold=int(ts_shop.get('sold',0)),finishedAt=now,
        )
        me['flagshipTrial']=None
        if trial.get('saved'):
            me.pop('sample',None)
            me.update(trial['saved'])
            me['cash']=round(me['cash']+bonus,1)
            paused=max(0,now-trial['startedAt'])
            for original in me['shops']:
                original['lastTick']=now
                # Guests must not lose patience while the player is in the trial.
                original['arrivals']=[t+paused for t in original.get('arrivals',[])]
                for field in ('started','peak','selfAt','clientAt'):
                    if original.get(field):original[field]+=paused
                for lane in original.get('selfLanes',[]):
                    for field in ('started','arriveAt','payAt','finishAt'):
                        lane[field]+=paused
                for fitting in original.get('trials',{}).values():
                    if 'at' in fitting:fitting['at']+=paused
            me['shops'][me['at']]['last']=f'已回到原店，经营补贴 +¥{bonus} 已到账'
        else:
            # Existing pre-opening trials have no original store.
            prefs=p.get('starterPrefs') if isinstance(p.get('starterPrefs'),dict) else trial.get('starterPrefs',{})
            j=prefs.get('i',0); px=prefs.get('x',-3); pz=prefs.get('z',1); pr=prefs.get('r',0); pth=prefs.get('theme',0)
            if not (type(j)==int and j in (0,1) and px in (-3,3) and pz in (1,-1.5) and type(pr)==int and pr in range(4) and type(pth)==int and pth in range(10)):
                j,px,pz,pr,pth=0,-3,1,0,0
            starter_cash=float(trial.get('starterCash',BALANCE['startCash']))
            new_cash=round(starter_cash+bonus,1)
            st=store();floor.init_store(st,now)
            shelf=[0]*floor.BASE_COUNT; shelf[j]=3
            lin=[0]*floor.BASE_COUNT; lin[j]=3
            st.update(
                setup=True,day=1,shelf=shelf,ledgerIn=lin,ledgerSold=[0]*floor.BASE_COUNT,
                started=now,lastTick=now,clockElapsed=0.0,theme=pth,suppliers=[j],
                layout=[[j,px,pz,pr]],clientAt=now+6,arrivals=[now+7*k-24 for k in range(4)],
                last=f'🎉 旗舰店体验圆满结束！已注入创业补贴 +¥{bonus}，你的新店以 ¥{new_cash} 正式开业（首日免租）'
            )
            st['floorMeta']['1']['theme']=pth
            me.update(
                cash=new_cash,speedLevel=1,soldBranches=[],transfers=[],brandReviews=0,brandLevel=1,
                sharedSuppliers=[j],sharedWholesalers=['W01','W02','W03'],sharedExtUnlocked=[],
                shops=[st],at=0,offlinePending=None,
            )
        sync_account_shared(me)
        return view()
    if isinstance(me.get('flagshipTrial'),dict) and me['flagshipTrial'].get('active'):
        check(a not in ('open','branch','sell_branch','invite_friend','friend_request','create_invite_link','post','accept','match'),
              '旗舰店体验日为 1 天独立体验，请先点击「结束体验」返回经营','E_TRIAL_ONLY')
    # --- V2.0 Invite-Only Friend & Invitation Actions ---
    if a=='friend_request':
        pid=str(p.get('pid','')).strip().upper()
        target_uid=next((uid for uid,acc in users.items() if acc['pid']==pid),None)
        check(target_uid and target_uid!=u,'未找到该玩家 ID 或不能添加自己')
        check(target_uid not in me['friends'],'你们已经是好友了')
        target_acc=users[target_uid]
        check(not any(r['fromUid']==u for r in target_acc['friendRequests']),'已发送过好友申请，请等待对方通过')
        target_acc['friendRequests'].append(dict(fromUid=u,fromPid=me['pid'],fromName=me['name'],at=now))
        push_notice(me, f'已向 {target_acc["name"]}（{pid}）发送好友申请', now)
        return view()
    if a=='friend_accept':
        fuid=p.get('fromUid')
        req=next((r for r in me['friendRequests'] if r['fromUid']==fuid),None)
        check(req and fuid in users,'好友申请已失效')
        me['friendRequests'].remove(req)
        me['friends'][fuid]=dict(intimacy=0,since=now)
        users[fuid]['friends'][u]=dict(intimacy=0,since=now)
        push_notice(me, f'🎉 已与 {users[fuid]["name"]} 成为好友，现在可以互相邀请协店！', now)
        push_notice(users[fuid], f'🎉 {me["name"]} 已通过你的好友申请！', now)
        return view()
    if a=='friend_reject':
        fuid=p.get('fromUid')
        req=next((r for r in me['friendRequests'] if r['fromUid']==fuid),None)
        check(req,'好友申请已失效')
        me['friendRequests'].remove(req)
        if fuid in users:
            push_notice(users[fuid], f'{me["name"]} 婉拒了你的好友申请', now)
        return view()
    if a=='create_invite_link':
        check(not w and not fi,'当前正在好友店协助，无法发出邀请')
        svc=p.get('service');wage=p.get('wage',30);dur=p.get('duration',300)
        check(svc in COOP_ROLE_NAMES,'仅支持：收银、推销宣传、服务台服务、理货')
        check(type(wage)==int and 10<=wage<=120,'工资范围 ¥10–¥120')
        check(dur in (180,300,600),'请选择有效服务时长')
        check(me['cash']>=wage,'可用资金不足以托管好友工资','E_INSUFFICIENT_FUNDS')
        me['cash']=round(me['cash']-wage,1)
        token=uuid.uuid4().hex[:12]
        invite_links[token]=dict(owner=u,at=me['at'],service=svc,wage=wage,duration=dur,created=now,usedBy=None)
        push_notice(me, f'🔗 已生成「{svc}」专属邀请链接（托管工资 ¥{wage}）', now)
        return view()
    if a=='join_invite_link':
        token=str(p.get('token','')).strip()
        lk=invite_links.get(token)
        check(lk and not lk.get('usedBy'),'该邀请链接无效或已被使用')
        check(lk['owner']!=u,'不能加入自己发出的邀请链接')
        check(not w and not fi,'你当前已在执行其他服务，一人不可兼任多职')
        check(not room.get('cargo'),'请先上架或归还货箱')
        # Establish mutual friendship automatically via specific invite link
        ow=users[lk['owner']]
        check(not ow.get('flagshipTrial'),'好友正在体验旗舰店，请稍后再试')
        ow['friends'].setdefault(u,dict(intimacy=0,since=now))
        me['friends'].setdefault(lk['owner'],dict(intimacy=0,since=now))
        iid=uuid.uuid4().hex
        inv=dict(id=iid,owner=lk['owner'],at=lk['at'],to=u,service=lk['service'],wage=lk['wage'],
                 duration=lk['duration'],status='active',subsidy=platform_subsidy(iid),created=now,until=now+lk['duration'])
        lk['usedBy']=u
        friend_invites.append(inv)
        push_notice(ow, f'🤝 好友 {me["name"]} 通过邀请链接进店执行「{lk["service"]}」', now)
        return view()
    if a=='invite_friend':
        check(not w and not fi,'当前正在好友店协助，无法发出邀请')
        to_uid=p.get('toUid');svc=p.get('service');wage=p.get('wage',30);dur=p.get('duration',300)
        check(to_uid in me['friends'] and to_uid in users,'仅允许邀请已添加的好友（非好友拒绝）','E_PERMISSION')
        check(svc in COOP_ROLE_NAMES,'仅支持：收银、推销宣传、服务台服务、理货')
        check(type(wage)==int and 10<=wage<=120,'工资范围 ¥10–¥120')
        check(dur in (180,300,600),'请选择有效服务时长')
        # One-role-per-friend constraint (一人不可兼任多职), while multiple DIFFERENT friends allowed!
        check(not any(x['to']==to_uid and x['status'] in ('pending','active') for x in friend_invites),'该好友已有进行中或待确认的服务邀请，一人不可兼任多职','E_PERMISSION')
        check(me['cash']>=wage,'可用资金不足以托管好友工资','E_INSUFFICIENT_FUNDS')
        me['cash']=round(me['cash']-wage,1)
        iid=uuid.uuid4().hex
        sub=platform_subsidy(iid+str(len(friend_invites)))
        friend_invites.append(dict(id=iid,owner=u,at=me['at'],to=to_uid,service=svc,wage=wage,
                                   duration=dur,status='pending',subsidy=sub,created=now,until=now+600))
        push_notice(me, f'📨 已向好友 {users[to_uid]["name"]} 发送「{svc}」邀请（托管 ¥{wage}）', now)
        push_notice(users[to_uid], f'💌 收到好友 {me["name"]} 的「{svc}」协助邀请（工资 ¥{wage} + 平台补贴 ¥{sub}）', now)
        return view()
    if a=='accept_invite':
        iid=p.get('inviteId')
        inv=next((x for x in friend_invites if x['id']==iid),None)
        check(inv and inv['to']==u and inv['status']=='pending','仅限受邀本人接受有效邀请（非受邀拒绝）','E_PERMISSION')
        check(inv['owner'] in me['friends'],'非好友关系无法进入对方店铺','E_PERMISSION')
        check(not w and not fi,'你正在执行其他服务，一人不可兼任多职','E_PERMISSION')
        check(not room.get('cargo'),'请先放下手头货箱')
        inv['status']='active'
        inv['until']=now+inv['duration']
        push_notice(users[inv['owner']], f'✅ 好友 {me["name"]} 已接受「{inv["service"]}」邀请并进店值守！', now)
        return view()
    if a=='reject_invite':
        iid=p.get('inviteId')
        inv=next((x for x in friend_invites if x['id']==iid),None)
        check(inv and inv['to']==u and inv['status']=='pending','邀请不存在或已处理')
        ow=users[inv['owner']]
        ow['cash']=round(ow['cash']+inv['wage'],1)
        friend_invites.remove(inv)
        push_notice(ow, f'❌ 好友 {me["name"]} 拒绝了「{inv["service"]}」邀请，工资 ¥{inv["wage"]} 已退回', now)
        return view()
    if a=='cancel_invite':
        iid=p.get('inviteId')
        inv=next((x for x in friend_invites if x['id']==iid and x['owner']==u and x['status']=='pending'),None)
        check(inv,'邀请已生效或不存在')
        finish_invite(inv, False)
        return view()
    if a=='leave_invite':
        iid=p.get('inviteId')
        inv=next((x for x in friend_invites if x['id']==iid and x['to']==u and x['status']=='active'),None)
        check(inv,'未找到正在进行的服务')
        finish_invite(inv, False)
        return view()
    if a=='daily_checkin':
        check(not w and not fi and room['setup'] and not me.get('flagshipTrial'),'请在自己的店铺签到')
        stamp=checkin_status(me,now)
        check(not stamp['claimed'],'今日已经签到','E_CLAIMED')
        reward=CHECKIN_CASH[stamp['count']]
        me.update(checkinDay=stamp['day'],checkinCount=stamp['count']+1,checkinTotal=stamp['total']+1,
                  cash=round(me['cash']+reward,1))
        room['last']=f'签到成功，经营金 +¥{reward}'
        if stamp['count']==2:
            room['fabricRolls']=room.get('fabricRolls',0)+1
            room['last']+=' · 高定面料 +1'
        if stamp['count']==6:
            room['trainingPass']=room.get('trainingPass',0)+1
            room['last']+=' · 免费特训券 +1'
        return view()
    if a=='mark_guide_seen':
        check(room['setup'] and not w and not fi,'请先回到自己的店铺')
        me['guideSeen']=True
        if p.get('completed') is True:me['guideCompleted']=True
        return view()
    if a=='upgrade_speed':
        cur_lv=me['speedLevel']
        check(cur_lv<len(catalog.SPEED_LEVELS),'移动速度已升至满级')
        nxt=catalog.SPEED_LEVELS[cur_lv]
        check(me['cash']>=nxt['cost'],'可用金币不足','E_INSUFFICIENT_FUNDS')
        me['cash']=round(me['cash']-nxt['cost'],1)
        me['speedLevel']=nxt['level']
        room['last']=f'👟 移动速度升级至 Lv.{nxt["level"]}（{nxt["name"]} · {nxt["speed"]} m/s）！'
        return view()
    check(room['setup'] or a=='setup','请先布置新店')
    if a in ('accept','match'):
        check(not room['cargo'],'请先上架或归还货箱')
        if a=='match':
            x=next((x for x in jobs if not x['worker'] and x['owner']!=u
                    and p['role'] in ('不限',x['role']) and x['pay']>=p['minPay']
                    and (not x['shift'] or p['long'] is True)),None)
            check(x,'没有符合条件的工作，请稍后再试')
        else:
            x=next((x for x in jobs if x['id']==p['job']),None)
        check(not w and not fi and x and x['owner']!=u and not x['worker'],'已被接走或委托失效')
        x.update(worker=u,until=now+(600 if x['shift'] else 180))
        return view()
    if a in ['cancel','leave']:
        x=next((x for x in jobs if x['id']==p['job']),None)
        check(x and ((a=='cancel' and x['owner']==u and not x['worker']) or (a=='leave' and w is x)))
        finish(x,False)
        return view()
    active_job_id=fi['id'] if fi else (w['id'] if w else None)
    check(p.get('job')==active_job_id and p['at']==me['at'])
    s=place(fi) if fi else (place(w) if w else me['shops'][me['at']])
    check(p['day']==s['day'])
    if a in ('layout','skip','self_checkout'):check(not s.get('ticket'),'请先完成当前收银单','E_IN_TRANSIT')
    check(not s['closed'] or a in ('hours','clock','ambiance','open','switch','branch','sell_branch','assign_custodian','transfer_stock','receive_transfer','cancel_transfer','clearance_liquidate','layout','story','story_choice','switch_floor','expand_scale','preview_floor','build_floor','skip_build','build_transit','hire_staff','train_staff','assign_staff','fire_staff','transfer_staff','unlock_catalog','buy_fixture_ext','place_floor','claim_commission','sign_wholesaler','buy_fabric','buy_clearance','ad_daily_bonus','claim_offline','ad_offline_double','rate_coop','toggle_coop_decor'),'已打烊，请先开门')
    g=visitor(s,now)
    i=g['i']
    active=[x for x in jobs if place(x) is s]
    active_invs=[x for x in friend_invites if place(x) is s and x['status']=='active']
    own=next((x for x in active if x['role']=='收银'),None)
    role={'reproduce':'设计','design':'设计','pickup':'补货','unseal':'补货','return':'补货','scan':'收银','pack':'收银','self_checkout':'收银','poster':'宣传'}.get(a,a)
    if a in ('receive','place','stitch'):role='裁剪'
    # Map actions to the 4 V2.0 Friend Co-op services
    coop_role={
        'scan':'收银','pack':'收银','收银':'收银','self_checkout':'收银',
        '宣传':'推销宣传','poster':'推销宣传','推销':'推销宣传',
        'service_desk':'服务台服务','serve_tea':'服务台服务','整理':'服务台服务','resolve_after_sales':'服务台服务',
        'pickup':'理货','unseal':'理货','return':'理货','补货':'理货','stock_ext':'理货','restock_shelf':'理货',
    }.get(a)
    if fi:
        check(coop_role==fi['service'] or (a=='layout' and s.get('coopDecorAllowed')) or a=='rate_coop',f'仅可执行受邀指定的「{fi["service"]}」服务，一人不可兼任多职','E_PERMISSION')
    elif w:
        check(role==w['role'],'仅可执行约定岗位','E_PERMISSION')
    else:
        if active:
            check(all(role!=x['role'] for x in active),'请先完成或撤回该岗位委托','E_PERMISSION')
        if active_invs and coop_role:
            check(all(coop_role!=x['service'] for x in active_invs),f'好友正在值守「{coop_role}」工位，避免并发冲突','E_PERMISSION')
    job=active_job_id
    offer_result=None
    if s['cargo'] and s['cargo']['job']==job:
        check(a in ('unseal','return','补货','close'),'双手正搬着货箱，先上架或送回门口')
    if a in ('pickup','unseal','return','补货','scan','pack','整理','收银','skip','宣传','poster','推销','裁剪','design','reproduce','label','expand','buy','price','self_checkout','gacha','photo','serve_tea','service_desk'):
        if not (a=='推销' and p.get('mode')):atelier.near(s,p)
    def debit(cost):
        check(me['cash']>=cost,'可用金币不足（负债状态下禁止进货/扩建/雇佣，请先售货或清仓回笼）','E_INSUFFICIENT_FUNDS')
        me['cash']=round(me['cash']-cost,1)
    def available(role):
        if role=='收银':
            check(g['ok'],'请先补货、调整售价或送客')
        if role=='补货':
            check(not s['cargo'],'已经有人在搬箱')
            check(any(q and s['shelf'][j]<floor.capacity(s,j) for j,q in enumerate(s['stock'])),'需要仓库有货且货架有空位')
        if role=='整理':check(any(t['state']=='left' for t in s['trials'].values()),'暂无待整理衣物')
        if role=='裁剪':
            check(not s['repair'],'本店已接待该客人')
        if role=='宣传':
            check(not s['posted'],'今日宣传已结束')
        if role=='推销':
            check(any(q>0 for q in s['shelf']),'货架上暂无可推销的服装')
    if a=='expand':
        check(not s['expanded'] and not s['cargo'],'已扩建或有货物在途')
        check(p.get('gesture')=='build','请完成放线')
        debit(200)
        s.update(expanded=True,scale=max(1,s.get('scale',0)),revision=s['revision']+1,last='扩建完成 · 156㎡ 华堂落成（已享开业补贴价 ¥200）')
    elif a=='expand_scale':
        check(not s['cargo'],'搬货中暂不能扩建')
        sc=s.get('scale',1 if s['expanded'] else 0)
        if sc==0:
            debit(200)
            s.update(expanded=True,scale=1,revision=s['revision']+1,last='店铺扩建至 156㎡ 华堂！（已享开业补贴价 ¥200）')
        elif sc==1:
            debit(680)
            s.update(expanded=True,scale=2,revision=s['revision']+1,last='旗舰扩建完成 · 220㎡ 豪华广场落成！')
        else:
            raise ValueError('已达最大 220㎡ 旗舰规模')
    elif a=='preview_floor':
        sid=p.get('styleId')
        tpl=p.get('template','T01')
        tz=p.get('targetZone','omni')
        spec=next((x for x in catalog.B1_STYLES+catalog.UPPER_STYLES if x['id']==sid),None)
        check(spec,'无效楼层风格')
        check(any(t['id']==tpl for t in catalog.FLOOR_TEMPLATES),'无效楼层格局模板（T01–T05）')
        s['previewFloor']=dict(styleId=sid,template=tpl,targetZone=tz,at=now)
        s['last']=f'👀 已查看「{spec["name"]}」（模板 {tpl} · 未扣费、未锁定风格）'
    elif a=='build_floor':
        fm=s['floorMeta']
        if 'styleId' in p:
            sid=catalog.LEGACY_STYLE_MAP.get(p.get('styleId'), p.get('styleId'))
            tpl_id=p.get('template')
            check(p.get('confirmLock') is True,'请二次确认：选定此楼层建设风格后不可撤回更改','E_IRREVERSIBLE')
            check(len(fm)<8,'单店最多仅可建设 8 层（地下层 B1×1 + 1F~7F）','E_LAYOUT_BLOCKED')
            b1_spec=next((x for x in catalog.B1_STYLES if x['id']==sid),None)
            if b1_spec:
                check('0' not in fm,'地下层 B1 仅最多建设 1 层','E_STYLE_USED')
                tpl=tpl_id or b1_spec.get('template','T05')
                check(any(t['id']==tpl for t in catalog.FLOOR_TEMPLATES),'无效楼层格局模板')
                debit(b1_spec['cost'])
                fm['0']=dict(floor=0,label='B1',zone='basement',styleId=sid,template=tpl,blueprint=0,theme=b1_spec['theme'],locked=True,
                             rackLimit=b1_spec['rackLimit'],area=b1_spec['area'],luxury=b1_spec['luxury'],orientation=b1_spec['orientation'],readyAt=now+b1_spec['waitSec'])
                s['floorLayouts']['0']=[list(x) for x in b1_spec['layout']]
                s['hasBasement']=True
                s['previewFloor']=None
                s['transit']['elevator']=True
                s['last']=f'🏗 B1 地下活动层「{b1_spec["name"]}」开工建设（{b1_spec["area"]} · {tpl} · 约 {b1_spec["waitSec"]}s，可跳过）'
            else:
                up_spec=next((x for x in catalog.UPPER_STYLES if x['id']==sid),None)
                check(up_spec,'无效楼层建设风格')
                above=[m for m in fm.values() if m['floor']>=1]
                check(len(above)<7,'1F~7F 最多建设 7 层（含地下层共 8 层）','E_LAYOUT_BLOCKED')
                used_styles={m.get('styleId') for m in above if m.get('styleId')}
                check(sid not in used_styles,f'「{up_spec["name"]}」风格已在本店使用，1~7层风格不可重复选择','E_STYLE_USED')
                target_zone=up_spec['zone']
                if not up_spec.get('exclusive',True):
                    tz=p.get('targetZone','omni')
                    check(tz in ('women','men','kids','omni'),'全品类通用风格可绑定女装/男装/童装/综合分区')
                    target_zone=tz
                zspec=next((z for z in catalog.FLOOR_ZONES if z['key']==target_zone),None)
                if zspec:
                    existing_z=sum(1 for m in fm.values() if m['zone']==target_zone)
                    check(existing_z<zspec['maxFloors'],f'「{zspec["name"]}」限建 {zspec["maxFloors"]} 层，不可重复建设','E_STYLE_USED')
                tpl=tpl_id or up_spec.get('template','T01')
                check(any(t['id']==tpl for t in catalog.FLOOR_TEMPLATES),'无效楼层格局模板')
                fl=max(m['floor'] for m in above)+1
                lbl=f'{fl}F'
                debit(up_spec['cost'])
                fm[str(fl)]=dict(floor=fl,label=lbl,zone=target_zone,styleId=sid,template=tpl,blueprint=0,theme=up_spec['theme'],locked=True,
                                 rackLimit=up_spec['rackLimit'],area=up_spec['area'],luxury=up_spec['luxury'],orientation=up_spec['orientation'],readyAt=now+up_spec['waitSec'])
                s['floorLayouts'][str(fl)]=[list(x) for x in up_spec['layout']]
                s['usedStyleIds']=sorted({m['styleId'] for m in fm.values() if m.get('floor',0)>=1 and m.get('styleId')})
                s['previewFloor']=None
                if fl>s.get('floors',1):s['floors']=fl
                if fl>=2:s['transit']['escalator']=True
                if fl>=3:s['transit']['elevator']=True
                s['last']=f'🏗 {lbl} · {up_spec["zoneName"]}「{up_spec["name"]}」开工（{up_spec["area"]} · {tpl} · 风格已锁定不可重复）'
        elif 'zone' in p:
            zkey=p.get('zone');bp_idx=p.get('blueprint',0)
            zspec=next((z for z in catalog.FLOOR_ZONES if z['key']==zkey),None)
            check(zspec and type(bp_idx)==int and 0<=bp_idx<5,'无效楼层区域或蓝图示例')
            check(p.get('confirmLock') is True,'请确认：选定此楼层装修风格后不可撤回更改','E_IRREVERSIBLE')
            check(len(fm)<8,'已达 8 层高楼建造上限','E_LAYOUT_BLOCKED')
            existing_zone=sum(1 for m in fm.values() if m['zone']==zkey)
            check(existing_zone<zspec['maxFloors'],f'「{zspec["name"]}」最多仅可建设 {zspec["maxFloors"]} 层','E_STYLE_USED')
            if zspec['isBasement']:
                fl=0;lbl='B1'
            else:
                above=[m['floor'] for m in fm.values() if m['floor']>=1]
                fl=max(above)+1;lbl=f'{fl}F'
            check(str(fl) not in fm,'该楼层已存在','E_DUPLICATE')
            bp=catalog.FLOOR_BLUEPRINTS[zkey][bp_idx]
            debit(zspec['cost'])
            fm[str(fl)]=dict(floor=fl,label=lbl,zone=zkey,template='T01',blueprint=bp_idx,theme=bp['theme'],locked=True,rackLimit=bp['rackLimit'],orientation=bp['orientation'],readyAt=now+zspec['waitSec'])
            s['floorLayouts'][str(fl)]=[list(x) for x in bp['layout']]
            s['hasBasement']='0' in fm
            if fl>s.get('floors',1):s['floors']=fl
            if fl>=2:s['transit']['escalator']=True
            if fl>=3 or fl==0:s['transit']['elevator']=True
            s['last']=f'🏗 {lbl} · {zspec["short"]}（{bp["name"]}）开工装修中（约 {zspec["waitSec"]}s，到时自动完工）'
        else:
            fl=p.get('floor')
            check(fl in (2,3) and fl==s.get('floors',1)+1,'请按顺序逐层扩建（2F → 3F）')
            cost_fl=960 if fl==2 else 1480
            debit(cost_fl)
            s['floors']=fl
            zkey='men' if fl==2 else 'kids'
            bp=catalog.FLOOR_BLUEPRINTS[zkey][0]
            fm[str(fl)]=dict(floor=fl,label=f'{fl}F',zone=zkey,styleId='f_men_british' if fl==2 else 'f_kids_cloud',template='T02' if fl==2 else 'T04',blueprint=0,theme=bp['theme'],locked=True,rackLimit=bp['rackLimit'],orientation=bp['orientation'],readyAt=0)
            s['floorLayouts'].setdefault(str(fl),[list(x) for x in bp['layout']])
            s['usedStyleIds']=sorted({m['styleId'] for m in fm.values() if m.get('floor',0)>=1 and m.get('styleId')})
            if fl==2:
                s['transit']['escalator']=True
                s['last']='🎉 2F 男装绅士馆建成 · 已同步开通 3D 自动扶梯！'
            else:
                s['transit']['elevator']=True
                s['last']='🎉 3F 童装亲子乐园建成 · 已同步开通 3D 观光电梯！'
    elif a in ('b1_event','store_event'):
        ev_id=p.get('event','runway')
        ev=next((x for x in catalog.STORE_EVENTS if x['id']==ev_id),None)
        check(ev,'无效店铺活动类型')
        if ev.get('reqB1'):
            check(s.get('hasBasement'),'请先建设地下层 B1，再举办大型活动','E_LAYOUT_BLOCKED')
            b1_meta=s['floorMeta'].get('0',{})
            check(now>=b1_meta.get('readyAt',0),'B1 地下层仍在施工中，完工后方可举办活动','E_IN_TRANSIT')
        else:
            b1_meta=s['floorMeta'].get('0',{})
        check(now>=s.get('showUntil',0),'当前已有活动正在进行中，不可重复叠加触发','E_IN_TRANSIT')
        debit(ev['cost'])
        style_bonus=0
        if ev_id=='runway' and b1_meta.get('styleId')=='b1_runway':style_bonus=round(ev['baseReward']*0.35)
        elif ev_id=='launch' and b1_meta.get('styleId')=='b1_launch':style_bonus=round(ev['baseReward']*0.25)+max(0,len(s['designs'])-floor.BASE_COUNT)*25
        elif ev_id=='celebrity' and b1_meta.get('styleId')=='b1_celebrity':style_bonus=75
        elif ev_id=='coop_flash' and active_invs:style_bonus=round(ev['baseReward']*0.30)
        elif ev_id=='floor_promo':style_bonus=20*len(s['floorMeta'])
        else:style_bonus=25
        sty_bonus=10*sum(st['level'] for st in s['staff'] if st['role']=='stylist')
        reward=round(ev['baseReward']+style_bonus+sty_bonus,1)
        s['showUntil']=now+ev['cd']
        s['showFloor']=0 if ev.get('reqB1') else s.get('currentFloor',1)
        s['showCount']=s.get('showCount',0)+1
        s['b1EventType']=ev_id
        s['b1EventCount']=s.get('b1EventCount',0)+1
        s['vipCount']=s.get('vipCount',0)+1
        s['boost']=min(36,s['boost']+ev['boost'])
        s['satisfaction']=min(100,s['satisfaction']+ev['sat'])
        me['cash']=round(me['cash']+reward,1)
        s['sales']=round(s['sales']+reward,1)
        s['totalSales']=round(s['totalSales']+reward,1)
        s['profit']=round(s['profit']+reward-ev['cost'],1)
        add_staff_xp(s,18)
        s['last']=f'✨ 活动「{ev["name"]}」盛大开幕（投入 ¥{ev["cost"]}）！收益 +¥{reward} · 预算 +{ev["boost"]} · 满意度 +{ev["sat"]}'
    elif a=='service_desk':
        check(now>=s.get('serviceDeskAt',0),'服务台接待冷却中，请稍候')
        s['serviceDeskAt']=now+10
        s['serviceDeskCount']=s.get('serviceDeskCount',0)+1
        s['penalized']=[]
        s['satisfaction']=min(100,s['satisfaction']+5)
        s['boost']=min(30,s['boost']+4)
        owner_acc=users[fi['owner'] if fi else (w['owner'] if w else u)]
        owner_acc['cash']=round(owner_acc['cash']+15,1)
        s['sales']=round(s['sales']+15,1)
        s['totalSales']=round(s['totalSales']+15,1)
        s['profit']=round(s['profit']+15,1)
        s['last']='🛎 服务台礼宾接待完成 · 排队焦躁已安抚（满意度 +5 · 预算 +4 · 小费 +¥15）'
    elif a=='skip_build':
        check(not fi and not w,'仅店主本人可加速施工','E_PERMISSION')
        check(not s.get('ticket'),'请先完成当前收银单','E_IN_TRANSIT')
        fl=p.get('floor')
        meta=s.get('floorMeta',{}).get(str(fl))
        check(meta is not None,'楼层不存在')
        check(meta.get('readyAt',0)>now and not meta.get('completedOnce'),'当前没有施工任务')
        meta['readyAt']=now;meta['completedOnce']=True
        s['last']=f'{meta["label"]} 已通过激励加速完工开放！'
    elif a=='build_transit':
        kind=p.get('kind')
        check(kind in ('escalator','elevator') and not s['transit'].get(kind),'该垂直交通设施已建成')
        debit(420 if kind=='escalator' else 680)
        s['transit'][kind]=True
        s['last']=('3D 自动扶梯' if kind=='escalator' else '3D 玻璃观光电梯')+'已安装启用！'
    elif a=='switch_floor':
        fl=p.get('floor')
        meta=s['floorMeta'].get(str(fl))
        check(type(fl)==int and meta is not None,'该楼层尚未开放')
        check(now>=meta.get('readyAt',0),f'{meta["label"]} 正在施工中（剩余 {int(meta["readyAt"]-now)}s），完工前不可进入','E_IN_TRANSIT')
        s['currentFloor']=fl
        zname=next((z['name'] for z in catalog.FLOOR_ZONES if z['key']==meta['zone']),meta['label'])
        s['last']=f'已乘梯抵达 {meta["label"]} · {zname}'
    elif a=='setup':
        j=p['i']
        check(not s['setup'] and type(j)==int and j in (0,1) and p['x'] in (-3,3) and p['z'] in (1,-1.5) and type(p['r'])==int and p['r'] in range(4) and type(p['theme'])==int and p['theme'] in range(10))
        shelf=[0]*floor.BASE_COUNT
        shelf[j]=3
        lin=[0]*floor.BASE_COUNT
        lin[j]=3
        s.update(setup=True,shelf=shelf,ledgerIn=lin,ledgerSold=[0]*floor.BASE_COUNT,started=now,lastTick=now,clockElapsed=0.0,theme=p['theme'],suppliers=[j],layout=[[j,p['x'],p['z'],p['r']]],last='新店开张',clientAt=now+6,arrivals=[now+7*i-24 for i in range(4)])
        s['floorMeta']['1']['theme']=p['theme']
        if len(me['shops'])==1:
            me['sharedSuppliers']=[j]
        sync_account_shared(me)
    elif a=='supplier':
        j=p['i']
        check(type(j)==int and j in range(floor.BASE_COUNT) and j not in s['suppliers'] and s['level']>=SUPPLIER_LVL[j],'等级不足或已签约')
        debit(SUPPLIER_COST[j])
        s['suppliers'].append(j)
        sync_account_shared(me)
        s['last']='签约成功（全连锁共享），可以订货'
    elif a=='fixture':
        j=p['i']
        check(type(j)==int and j in range(len(FIXTURE_COST)) and s['level']>=FIXTURE_LVL[j],'店铺等级不足')
        debit(FIXTURE_COST[j])
        s['owned'][j]+=1
        s['last']='设施已入库 · 在装修中摆放'
    elif a=='buy_fixture_ext':
        k=p.get('k')
        check(type(k)==int and 0<=k<len(catalog.FIXTURES_60),'无效设施编号')
        fx=catalog.FIXTURES_60[k]
        check(s['level']>=fx['lvl'],f'需店铺 Lv.{fx["lvl"]} 解锁')
        debit(fx['price'])
        if k<len(s['owned']):
            s['owned'][k]+=1
        else:
            s['extOwned'][str(k)]=s['extOwned'].get(str(k),0)+1
        s['last']=f'已购入「{fx["name"]}」· 在装修或楼层陈列中摆放'
    elif a=='sign_wholesaler':
        wid=p.get('wid')
        ws=next((x for x in catalog.WHOLESALERS if x['id']==wid),None)
        check(ws and wid not in s['wholesalers'],'无效批发商或已签约')
        check(s['level']>=ws['lvl'],f'需店铺 Lv.{ws["lvl"]} 方可签约「{ws["name"]}」')
        debit(ws['signCost'])
        s['wholesalers'].append(wid)
        sync_account_shared(me)
        s['last']=f'🤝 已签约「{ws["name"]}」（全连锁共享）· {ws["perk"]}'
    elif a=='buy_fabric':
        qty=p.get('qty',1)
        check('W12' in s['wholesalers'] and type(qty)==int and 1<=qty<=10,'请先签约 W12 面料辅料批发（每次 1–10 卷）')
        debit(45*qty)
        s['fabricRolls']=s.get('fabricRolls',0)+qty
        s['last']=f'🧵 已采买高定面料卷 ×{qty}（当前库存 {s["fabricRolls"]} 卷 · 原创复产自动增产 +4 件）'
    elif a=='buy_clearance':
        check('W13' in s['wholesalers'],'请先签约 W13 尾货清仓批发')
        debit(160)
        pool=[x for x in catalog.CATALOG_200 if x['id']>=6]
        seed=s['day']*17+s.get('clearanceLots',0)*13+s['sold']
        picked=[pool[(seed+k*29)%len(pool)] for k in range(3)]
        for it in picked:
            cid=it['id']
            if cid not in s['extUnlocked']:
                s['extUnlocked'].append(cid)
                s['extPrice'].setdefault(str(cid),it['price'])
            s['extShelf'][str(cid)]=s['extShelf'].get(str(cid),0)+4
        s['clearanceLots']=s.get('clearanceLots',0)+1
        sync_account_shared(me)
        names='、'.join(it['name'] for it in picked)
        s['last']=f'📦 55折尾货盲盒开箱：{names}（各 +4 件已入架！）'
    elif a=='unlock_catalog':
        total_skus=len(catalog.CATALOG_200)
        if 'dept' in p:
            dept=p['dept']
            check(type(dept)==int and dept in range(len(catalog.DEPTS)),'无效分区')
            locked=[x['id'] for x in catalog.CATALOG_200 if x['dept']==dept and x['id']>=6 and x['id'] not in s['extUnlocked']]
            check(locked,'该分区商品已全部解锁')
            batch=locked[:10]
            debit(220)
            s['extUnlocked'].extend(batch)
            for cid in batch:
                s['extPrice'].setdefault(str(cid),catalog.CATALOG_200[cid]['price'])
                s['extShelf'][str(cid)]=s['extShelf'].get(str(cid),0)+2
            sync_account_shared(me)
            s['last']=f'已解锁 {catalog.DEPTS[dept]["name"]} {len(batch)} 款新品（全连锁共享）并试陈列上架！'
        else:
            cid=p.get('id')
            check(type(cid)==int and 6<=cid<total_skus and cid not in s['extUnlocked'],'款式无效或已解锁')
            item=catalog.CATALOG_200[cid]
            debit(max(35,item['cost']))
            s['extUnlocked'].append(cid)
            s['extPrice'][str(cid)]=item['price']
            s['extShelf'][str(cid)]=2
            sync_account_shared(me)
            s['last']=f'已签约「{item["name"]}」（全连锁共享）· 首批样衣已陈列'
    elif a=='buy_ext':
        cid=p.get('id');qty=p.get('qty');delivery=p.get('delivery','instant')
        total_skus=len(catalog.CATALOG_200)
        check(type(cid)==int and 6<=cid<total_skus and cid in s['extUnlocked'] and type(qty)==int and 1<=qty<=30,'请先解锁该款（订货 1-30 件）')
        wh_used=sum(s['stock'])+sum(s.get('extStock',{}).values())+sum(q['qty'] for q in s.get('orders',[]))
        check(wh_used+qty<=floor.warehouse_capacity(s),'仓库容量已满，请先上架、清仓或添置仓库货架','E_WAREHOUSE_FULL')
        item=catalog.CATALOG_200[cid]
        ws=next((x for x in catalog.WHOLESALERS if x['id']==item.get('wholesaler')),catalog.WHOLESALERS[0])
        if delivery=='next_day':
            check(ws['id'] in s['wholesalers'],f'次日特惠需先签约 {ws["id"]} {ws["name"]}')
            check(qty>=ws['moq'],f'{ws["name"]} 次日特惠起订量为 {ws["moq"]} 件')
            unit_cost=round(item['cost']*ws['nextDayRate'],1)
            debit(round(unit_cost*qty,1))
            s['extOrders'].append(dict(id=cid,qty=qty,day=s['day']+1,wid=ws['id']))
            s['last']=f'🚚 已向 {ws["name"]} 下单 {item["name"]} ×{qty}（次日{int(ws["nextDayRate"]*100)}折，明天开门自动到货！）'
        else:
            debit(item['cost']*qty)
            # Ch5.3 Priority: Player > Authorized Friend > AI Staff (AI never overrides active friend '理货')
            friend_stocking=any(inv['service']=='理货' for inv in active_invs)
            auto_shelf=any(st['role']=='merchandiser' for st in s['staff']) and not friend_stocking
            if auto_shelf:
                s['extShelf'][str(cid)]=s['extShelf'].get(str(cid),0)+qty
                add_staff_xp(s,8)
                s['last']=f'理货员已将 {item["name"]} ×{qty} 直接上架！'
            else:
                s['extStock'][str(cid)]=s['extStock'].get(str(cid),0)+qty
                s['last']=f'已订购 {item["name"]} ×{qty} · 点击一键理货上架'
    elif a=='stock_ext':
        cid=p.get('id')
        check(type(cid)==int and s['extStock'].get(str(cid),0)>0,'暂无待上架库存')
        qty=s['extStock'].pop(str(cid))
        s['extShelf'][str(cid)]=s['extShelf'].get(str(cid),0)+qty
        add_staff_xp(s,6)
        s['last']=f'「{catalog.CATALOG_200[cid]["name"]}」×{qty} 已陈列上架'
    elif a=='restock_shelf':
        j=p.get('i');qty=p.get('qty',3)
        check(type(j)==int and 0<=j<len(s['shelf']) and type(qty)==int and 1<=qty<=12,'无效补架参数')
        check(floor.allowed(s,j),'请先签约该款货源')
        c=s.get('cargo')
        reserved=c['left'] if c and c['i']==j else 0
        cap=floor.capacity(s,j)
        space=cap-s['shelf'][j]-reserved
        check(space>0,'该货架已陈列满员，无需继续补货','E_SHELF_CAPACITY')
        nm=(catalog.CATALOG_200[j]['name'] if j<floor.BASE_COUNT else (s['designs'][j]['name'] if j<len(s['designs']) and s['designs'][j] else f'款式{j+1}'))
        if s['stock'][j]>0:
            n=min(qty,s['stock'][j],space)
            s['stock'][j]-=n
            s['shelf'][j]+=n
            sync_sizes(s)
            add_staff_xp(s,6)
            s['last']=f'已从仓库直补「{nm}」×{n} 上架（在架 {s["shelf"][j]}/{cap}）'
        else:
            check(j<floor.BASE_COUNT,'原创款仓库暂无余货，请前往原创设计台复产后再上架','E_OUT_OF_STOCK')
            n=min(qty,space)
            debit(COST[j]*n)
            s['shelf'][j]+=n
            s['ledgerIn'][j]+=n
            sync_sizes(s)
            add_staff_xp(s,6)
            s['last']=f'急单直补「{nm}」×{n} 已挂上架（−¥{COST[j]*n} · 在架 {s["shelf"][j]}/{cap}）'
    elif a=='price_ext':
        cid=p.get('id');val=p.get('value')
        check(type(cid)==int and cid in s['extUnlocked'] and type(val) in (int,float) and 1<=val<=999,'无效标价')
        s['extPrice'][str(cid)]=round(float(val),1)
        s['last']=f'「{catalog.CATALOG_200[cid]["name"]}」新标价 ¥{s["extPrice"][str(cid)]}'
    elif a=='hire_staff':
        role_id=p.get('role');fl=p.get('floor',s.get('currentFloor',1))
        spec=next((r for r in catalog.STAFF_ROLES if r['id']==role_id),None)
        check(spec and len(s['staff'])<12 and str(fl) in s['floorMeta'],'岗位无效、人手已满或楼层未开放')
        check(now>=s['floorMeta'][str(fl)].get('readyAt',0),'该楼层尚在施工中，完工后方可排班入职','E_IN_TRANSIT')
        debit(spec['hireCost'])
        used={st['name'] for st in s['staff']}
        role_names={
            'cashier':['沈念安','沈书瑶','许知意'],
            'merchandiser':['程慕远','陆景明','江砚辞'],
            'stylist':['顾清辞','许青栀','叶知秋'],
            'barista':['温知行','周屿白','苏景淮'],
            'promoter':['苏星禾','唐糖','林星晚'],
            'tailor':['林婉柔','叶清欢','许知意'],
        }.get(role_id,[])
        nm=next((n for n in role_names+list(catalog.STAFF_NAMES) if n not in used),f'顾问{len(s["staff"])+1}')
        lbl=s['floorMeta'][str(fl)]['label']
        s['staff'].append(dict(id='st_'+uuid.uuid4().hex[:6],name=nm,role=role_id,level=1,xp=0,floor=fl))
        s['last']=f'🎉 {nm}（{spec["name"]} · 日薪 ¥{spec["dailyWage"]}）已入职 {lbl}！'
    elif a=='train_staff':
        sid=p.get('id')
        st=next((x for x in s['staff'] if x['id']==sid),None)
        check(st and st['level']<10,'员工不存在或已达满级 Lv.10')
        if s.get('trainingPass',0):s['trainingPass']-=1
        else:debit(90)
        st['xp']+=45
        while st['xp']>=100 and st['level']<10:
            st['xp']-=100
            st['level']+=1
        s['last']=f'🎓 {st["name"]} 完成特训 · 当前 Lv.{st["level"]}（经验 {st["xp"]}/100）'
    elif a=='assign_staff':
        sid=p.get('id');fl=p.get('floor')
        st=next((x for x in s['staff'] if x['id']==sid),None)
        check(st and type(fl)==int and str(fl) in s['floorMeta'],'无效调岗目标')
        check(now>=s['floorMeta'][str(fl)].get('readyAt',0),'目标楼层尚在施工中，不可排班','E_IN_TRANSIT')
        st['floor']=fl
        s['last']=f'{st["name"]} 已调任至 {s["floorMeta"][str(fl)]["label"]} 值守'
    elif a=='fire_staff':
        sid=p.get('id')
        st=next((x for x in s['staff'] if x['id']==sid),None)
        check(st,'未找到该员工')
        dw=staff_daily_wage(st)
        me['cash']=round(me['cash']-dw,1)
        s['wage']=round(s['wage']+dw,1)
        s['profit']=round(s['profit']-dw,1)
        s['staff'].remove(st)
        if s.get('custodian')==sid:
            s['custodian']=None
        s['last']=f'👋 已解雇员工 {st["name"]} · 结清当日工资 ¥{dw}'
    elif a=='transfer_staff':
        sid=p.get('id');to=p.get('to')
        st=next((x for x in s['staff'] if x['id']==sid),None)
        check(st,'未找到该员工')
        check(type(to)==int and 0<=to<len(me['shops']) and to!=me['at'],'请选择有效的目标分店')
        dst=me['shops'][to]
        floor.init_store(dst,now)
        check(not dst.get('soldOutBranch') and to not in me['soldBranches'],'目标分店已售出，无法调派','E_IRREVERSIBLE')
        check(len(dst['staff'])<12,'目标分店员工人数已满')
        s['staff'].remove(st)
        if s.get('custodian')==sid:
            s['custodian']=None
        st['floor']=1
        dst['staff'].append(st)
        s['last']=f'🚌 已将 {st["name"]} 跨店调派至 {catalog.BRANCH_SPECS[to]["name"]}（单店占用，不重复值守）'
    elif a=='claim_commission':
        cid=p.get('id')
        spec=next((c for c in catalog.COMMISSIONS if c['id']==cid),None)
        check(spec and cid not in s['commissions'] and commission_ready(s,cid),'该剧情委托尚未达成或已领取')
        s['commissions'].append(cid)
        me['cash']=round(me['cash']+spec['rewardCash'],1)
        s['satisfaction']=min(100,s['satisfaction']+spec['rewardSat'])
        add_brand_reviews(me,1)
        add_staff_xp(s,spec['rewardXp'])
        if cid==0:
            queue_telemetry(world,'comm0_claim')
        s['last']=f'📜 完成「{spec["title"]}」· +¥{spec["rewardCash"]} · 全员熟练度 +{spec["rewardXp"]}'
    elif a=='fashion_show':
        check(now>=s.get('showUntil',0)-4,'T 台大秀正在进行中，请稍候')
        s['showUntil']=now+22
        s['showFloor']=0 if s.get('hasBasement') else s.get('currentFloor',1)
        s['showCount']=s.get('showCount',0)+1
        s['vipCount']=s.get('vipCount',0)+1
        s['boost']=min(30,s['boost']+12)
        s['satisfaction']=min(100,s['satisfaction']+8)
        b1_bonus=60 if s.get('hasBasement') else 0
        bonus=120+b1_bonus+10*sum(st['level'] for st in s['staff'] if st['role']=='stylist')
        me['cash']=round(me['cash']+bonus,1)
        s['sales']=round(s['sales']+bonus,1)
        s['totalSales']=round(s['totalSales']+bonus,1)
        s['profit']=round(s['profit']+bonus,1)
        add_staff_xp(s,15)
        s['last']=f'✨ 3D 霓裳 T 台走秀开幕！票房 +¥{bonus} · VIP +1 · 满意度 +8'
    elif a=='place_floor':
        fl=str(p.get('floor'))
        meta=s['floorMeta'].get(fl)
        check(meta is not None and fl!='1','楼层未解锁')
        check(now>=meta.get('readyAt',0),'该楼层尚在施工中，完工后方可摆放货架','E_IN_TRANSIT')
        check(len(p['items'])<=meta.get('rackLimit',24),f'该楼层蓝图上限 {meta.get("rackLimit",24)} 组设施','E_LAYOUT_BLOCKED')
        floor.validate(p['items'],s['expanded'],s.get('scale',0),require_display=False)
        for item in p['items']:
            if len(item)==5 and item[4]>=0:
                floor.check_fixture_sku_compat(item[0], item[4], s['designs'], is_ext=bool(p.get('isExt', item[4]>=floor.BASE_COUNT)))
        s['floorLayouts'][fl]=p['items']
        s['revision']+=1
        s['last']=f'{meta["label"]} 3D 布局已保存'
    elif a=='ambiance':
        if 'theme' in p:
            check(type(p['theme'])==int and p['theme'] in range(10),'无效装潢主题')
            cur_meta=s['floorMeta'].get(str(s.get('currentFloor',1)),{})
            if cur_meta.get('locked') and p['theme']!=cur_meta.get('theme',s['theme']):
                raise floor.GameError('该楼层装修风格已锁定不可更改（仅支持调节灯光氛围）','E_IRREVERSIBLE')
            s['theme']=p['theme']
            s['decorChanged']=True
        if 'lightMode' in p:
            check(type(p['lightMode'])==int and p['lightMode'] in range(4),'无效灯光氛围')
            s['lightMode']=p['lightMode']
        s['last']='店内光影氛围已切换'
    elif a=='clock':
        if 'speed' in p:
            check(type(p['speed'])==int and p['speed'] in (0,1,2,4),'无效流速')
            s['clockSpeed']=p['speed']
            s['last']='营业时钟已'+('暂停' if p['speed']==0 else f'调至 {p["speed"]}× 流速')
        if 'skip' in p:
            check(type(p['skip'])==int and 1<=p['skip']<=180,'无效快进时长')
            s['clockElapsed']=round(s['clockElapsed']+p['skip'],2)
            s['last']=f'营业时间快进 {p["skip"]} 分钟'
            if not s['closed'] and s['clockElapsed']>=floor.duration(s):settle(me,s)
    elif a=='label':
        j=p['i']
        check(not w and not own and floor.allowed(s,j))
        check(type(p['value']) in (float,int) and 1<=p['value']<=999 and round(p['value'],1)==p['value'])
        if j>=floor.BASE_COUNT:s['designs'][j]['name']=atelier.checked_name(p['name'])
        s['price'][j]=p['value']
        s.update(ticket=None,last='价签已更新')
    elif a=='reproduce':
        j=p['i']
        check(type(j)==int and floor.BASE_COUNT<=j<len(s['designs']) and p.get('gesture')=='sew')
        bonus_roll=4 if s.get('fabricRolls',0)>0 else 0
        if bonus_roll:s['fabricRolls']-=1
        routes=s.get('storyChoices',{})
        bonus_roll+=sum(1 for ch in ('2','5') if routes.get(ch)=='b')
        s['stock'][j]+=10+bonus_roll
        s['ledgerIn'][j]+=10+bonus_roll
        s['last']=f'复产完成 · {10+bonus_roll} 件'+('（消耗1卷W12高定面料增产+4）' if bonus_roll>=4 else '')
    elif a=='design':
        atelier.save_design(s,p)
    elif a=='整理':
        item=s['trials'].get(str(p['id']))
        check(item and item['state']=='left' and item['i']==p['i'] and p['gesture']=='sort','待收衣物已变化')
        restore(s,item['i'])
        item['state']='tidied'
        s['satisfaction']=min(100,s['satisfaction']+2)
        s['last']='试衣间整理完成 · 衣物已归位（满意度 +2）'
    elif a in ('scan','pack'):
        atelier.checkout(s,g,p,job,now)
        return view()
    elif role=='补货':
        if not atelier.cargo(s,p,job):return view()
    elif a=='layout':
        check(not s['cargo'],'搬货时不能移动货架','E_IN_TRANSIT')
        check(p['revision']==s['revision'],'布局已更改，请重新装修')
        if fi and p.get('theme',s['theme'])!=s['theme']:
            check(False,'仅房主可更换店铺主题','E_PERMISSION')
        floor.validate(p['items'],s['expanded'],s.get('scale',0))
        check(type(p['theme'])==int and p['theme'] in range(10))
        if s['floorMeta'].get('1',{}).get('locked') and p['theme']!=s['theme']:
            raise floor.GameError('1F 装修风格已锁定不可更改','E_IRREVERSIBLE')
        for item in p['items']:
            if item[0]<3 or len(item)>4:
                check(floor.is_display_kind(item[0]) and floor.allowed(s,floor.sku(item)),'请先签约供应商')
                floor.check_fixture_sku_compat(item[0], floor.sku(item), s['designs'], is_ext=False)
        for j,qty in enumerate(s['owned']):
            check(sum(floor.owned_index(x[0])==j for x in p['items'])<=qty,'请先购买对应家具')
        for item in p['items']:
            oi=floor.owned_index(item[0])
            if oi>=len(s['owned']):
                check(sum(floor.owned_index(x[0])==oi for x in p['items'])<=s['extOwned'].get(str(oi),0),'请先购买对应家具')
        finish_kiosks(me,s,now,closing=True)
        s.update(layout=p['items'],theme=p['theme'],decorChanged=s.get('decorChanged',False) or p['theme']!=s['theme'],revision=s['revision']+1,last='装修已保存')
        for j,qty in enumerate(s['shelf']):
            v=max(0,qty-floor.capacity(s,j))
            s['shelf'][j]-=v
            s['stock'][j]+=v
    elif a=='rush':
        floor.rush(s,now)
    elif a=='post':
        role=p['role']
        check(role in ROLES)
        check(len(active)<3 and all(x['role']!=role for x in active),'每店最多三个不同岗位')
        available(role)
        check(type(p['pay'])==int and 5<=p['pay']<=60,'报酬范围 5–60')
        shift=role=='收银' and p.get('shift') is True
        left=p['pay']*(12 if shift else 1)
        debit(left)
        jobs.append(dict(owner=u,at=me['at'],role=role,pay=p['pay'],shift=shift,left=left,id=uuid.uuid4().hex,worker=None,until=now+300))
        s['last']='已发布'+role+'委托，工钱已托管'
    elif a in ('buy','price'):
        j=p['i']
        check(floor.allowed(s,j),'请先签约供应商')
        if a=='buy':
            qty=p.get('qty')
            check(j<floor.BASE_COUNT and type(qty)==int and 1<=qty<=30,'原创款仅限店内制作，订货范围 1–30 件')
            wh_used=sum(s['stock'])+sum(s.get('extStock',{}).values())+sum(q['qty'] for q in s.get('orders',[]))
            check(wh_used+qty<=floor.warehouse_capacity(s),'仓库容量已满，请先上架、清仓或添置仓库货架','E_WAREHOUSE_FULL')
            debit(COST[j]*qty)
            if p.get('tutorial') is True and s.get('day',1)==1 and not me.get('guideSeen') and not me.get('guideCompleted'):
                s['stock'][j]+=qty
                s['ledgerIn'][j]+=qty
                s['last']='新手直达 · 货品已秒送达后场收货台'
            else:
                s['orders'].append(dict(i=j,qty=qty,at=now+8))
                s['last']='订货成功 · 8 秒后到店'
        elif a=='price':
            check(not own or own['role']!='收银' or own['shift'],'单次收银期间锁定售价')
            check(type(p['value']) in (int,float) and 1<=p['value']<=999 and round(p['value'],1)==p['value'],'售价范围 1–999')
            s['price'][j]=p['value']
            s['last']='新标价已生效'
    elif a=='clearance_liquidate':
        # Ch4.3: Negative-cash recovery via inventory clearance liquidation
        j=p.get('i');qty=p.get('qty',1)
        check(type(j)==int and 0<=j<len(s['stock']) and type(qty)==int and 1<=qty<=30,'无效清仓参数')
        check(s['stock'][j]>=qty,'仓库库存不足以清仓','E_OUT_OF_STOCK')
        unit_c=COST[j] if j<floor.BASE_COUNT else 30
        recover=round(max(10.0, unit_c*0.5)*qty, 1)
        s['stock'][j]-=qty
        s['ledgerSold'][j]+=qty
        me['cash']=round(me['cash']+recover,1)
        s['sales']=round(s['sales']+recover,1)
        s['totalSales']=round(s['totalSales']+recover,1)
        s['last']=f'🏷 库存清仓回笼现金 +¥{recover}（出清 ×{qty} 件）'
    elif a=='photo':
        check(any(x[0]==11 for x in s['layout']),'请先购买并摆放花间打卡花墙')
        check(now>=s['photoAt'],'花墙闪光灯正在充电，请稍候')
        s['photoAt']=now+8
        s['photoCount']+=1
        s['boost']=min(24,s['boost']+4)
        s['satisfaction']=min(100,s['satisfaction']+3)
        s['sales']=round(s['sales']+20,1)
        s['totalSales']=round(s['totalSales']+20,1)
        s['profit']=round(s['profit']+20,1)
        me['cash']=round(me['cash']+20,1)
        s['last']='花墙打卡留影完成 · 收益 +¥20，满意度 +3，预算 +4'
    elif a=='serve_tea':
        check(any(x[0]==12 for x in atelier.service_layout(s)),'请先购买并摆放香氛茶歇吧台')
        check(now>=s['teaAt'],'现泡香氛茶正在冲煮，请稍候')
        s['teaAt']=now+12
        s['teaCount']+=1
        s['penalized']=[]
        s['satisfaction']=min(100,s['satisfaction']+6)
        s['last']='奉上香氛茶歇 · 全场顾客舒缓满意（满意度 +6）'
    elif a=='self_checkout':
        check(False,'自助收银机已自动分流，无需手动启动')
    elif a in ('收银','skip'):
        check(p['n']==g['n'])
        check(s['arrivals'][g['n']]+24<=now,'顾客还在挑选或试穿')
        floor.depart(s,now,a=='收银')
        if a=='skip':release_offer(s,g['n'],False)
        if a=='skip':
            check(not own or own['role']!='收银' or (own['shift'] and own['worker'] and not g['ok']),'收银委托中，请先处理委托')
            s['satisfaction']=max(0,s['satisfaction']-4)
            s['last']='客人去了邻店（满意度 −4）'
        else:
            available(a)
            v=atelier.checkout(s,g,p,job,now)
            addons=offered_items(s,g['n'])
            _,fee,pair_bonus=release_offer(s,g['n'],True)
            sold_now=[] if g['reservedOnly'] else g['basket']
            sync_sizes(s)
            pre_m=s.get('sizes',{}).get('0',{}).get('M',0)
            if sold_now:remember_sale(s,g['n'],g['i'])
            for j in sold_now:
                consume_size(s,j,g['size'])
                s['shelf'][j]-=1
                record_paid_item(s,j)
            sync_sizes(s)
            ch1_b_done=False
            if ch1_active(s,'b') and g.get('reservationId')=='CH1_LIN_B' and sold_now.count(0)>=2 and pre_m>=2:
                s['ch1'].update(result='success',completedSource='sale',completedDay=s['day'])
                s.setdefault('npcRelations',{}).setdefault('lin_wanqing',{})['relationship_level']=2
                queue_telemetry(world,'ch1_success_b')
                ch1_b_done=True
            add_vip_points(s,25 if pair_bonus else 15)
            maybe_spawn_after_sales(s,g['i'],g['size'],s['price'][g['i']])
            unit=fee+sum(COST[j] for j in sold_now if j<floor.BASE_COUNT)
            display=15 if any(x[0]==9 for x in s['layout']) and g['n']%3==2 else 0
            total=sale_detail(s,g['n'],sold_now+addons,v,pair_bonus,display=display)
            bonus=round(total-v,1)
            s['sales']=round(s['sales']+v+bonus,1)
            s['totalSales']=round(s['totalSales']+v+bonus,1)
            s['profit']=round(s['profit']+v-unit+bonus,1)
            mood=g['mood']
            delta=(4 if s['peak'] else 2) if mood=='happy' else 1 if mood=='neutral' else -3
            s['satisfaction']=max(0,min(100,s['satisfaction']+delta))
            users[fi['owner'] if fi else (w['owner'] if w else u)]['cash']=round(users[fi['owner'] if fi else (w['owner'] if w else u)]['cash']+v+bonus,1)
            s['last']=f'成交 +{total} · 毛利 {round(total-unit,1)}'+''.join(f' · {k} +¥{v}' for k,v in s['saleDetail']['extras'].items())+(' · 林婉清团购履约达成！' if ch1_b_done else '')
    elif role=='裁剪':
        atelier.near(s,p)
        if not atelier.repair(s,p,job,now):return view()
        s['cut']+=1
        add_brand_reviews(users[w['owner'] if w else u],1)
        s['satisfaction']=min(100,s['satisfaction']+4)
        s['clientAt']=now+6
        s['sales']=round(s['sales']+55,1)
        s['totalSales']=round(s['totalSales']+55,1)
        s['profit']=round(s['profit']+55,1)
        users[w['owner'] if w else u]['cash']=round(users[w['owner'] if w else u]['cash']+55,1)
        if ch1_active(s,'a'):
            s['ch1'].update(result='success',completedSource='alter',completedDay=s['day'])
            s.setdefault('npcRelations',{}).setdefault('lin_wanqing',{})['relationship_level']=3
            queue_telemetry(world,'ch1_success_a')
            s['last']='林婉清暗针收腰完成 +¥55 · 好评 +1 · “肩线腰型都刚好，画廊的朋友问起我就推荐你家！”'
        else:
            s['last']='改衣 +55 · 好评 +1 · 店铺 Lv.'+str(s['level'])
    elif a=='宣传':
        available(a)
        s['posted']=True
        s['boost']=min(24,s['boost']+10)
        s['promoUntil']=now+28
        s['last']='喇叭街头宣传启动 · 今日顾客预算 +10'
    elif a=='poster':
        j=p['i']
        check(floor.allowed(s,j),'请先签约该款货源')
        s['poster']=dict(i=j,at=now)
        if not s['posterBoost']:
            s['posterBoost']=True
            s['boost']=min(24,s['boost']+6)
            s['satisfaction']=min(100,s['satisfaction']+2)
        s['last']='店外宣传海报已挂出 · 客流预算提升'
    elif a=='unlock_case':
        fl=s.get('currentFloor',1)
        layout_fl=atelier.service_layout(s)
        has_case=fl==5 or any(row[0]>=2 and catalog.FIXTURES_60[row[0]-2]['shape'] in ('jewelry_case','glass_case') for row in layout_fl if row[0]-2<len(catalog.FIXTURES_60))
        check(has_case,'当前楼层没有玻璃珍宝专柜')
        first_open=now>=s.get('caseUnlockedUntil',0)
        s['caseUnlockedUntil']=now+90
        if first_open:
            s['satisfaction']=min(100,s['satisfaction']+1)
        s['last']='已持钥匙开启珍宝玻璃专柜（90 秒陪同鉴赏，珠宝成交率 +15%）'
    elif a=='resolve_after_sales':
        req=s.get('afterSales')
        check(req,'当前没有待处理的售后申请')
        mode=p.get('mode')
        check(mode in ('exchange','repair','refund'),'无效售后处理方式')
        sku_a=req['sku']
        owner_acc=users[fi['owner'] if fi else (w['owner'] if w else u)]
        if mode=='exchange':
            check(s['shelf'][sku_a]>0 or s['stock'][sku_a]>0,'该款暂无库存可用于换码')
            sync_sizes(s)
            cur_sz=s['sizes'].get(str(sku_a))
            if cur_sz and cur_sz.get(req['swapTo'],0)>0:
                cur_sz[req['swapTo']]-=1
                cur_sz[req['size']]=cur_sz.get(req['size'],0)+1
            owner_acc['cash']=round(owner_acc['cash']+15,1)
            s['sales']=round(s['sales']+15,1);s['totalSales']=round(s['totalSales']+15,1);s['profit']=round(s['profit']+15,1)
            s['satisfaction']=min(100,s['satisfaction']+4)
            add_vip_points(s,25)
            s['afterSales']=None
            s['last']=f'已为 {req["guest"]} 免费换码（{req["size"]}→{req["swapTo"]}），顺手加购 +¥15 · 满意度 +4'
        elif mode=='repair':
            tailor_st=next((e for e in s['staff'] if e['role']=='tailor'),None)
            tip=20.0 if tailor_st else 10.0
            owner_acc['cash']=round(owner_acc['cash']+tip,1)
            s['sales']=round(s['sales']+tip,1);s['totalSales']=round(s['totalSales']+tip,1);s['profit']=round(s['profit']+tip,1)
            if tailor_st:
                tailor_st['services']=tailor_st.get('services',0)+1
                tailor_st['paidSales']=round(tailor_st.get('paidSales',0)+tip,1)
            s['satisfaction']=min(100,s['satisfaction']+5)
            add_vip_points(s,30)
            s['afterSales']=None
            s['last']=f'已为 {req["guest"]} 完成售后熨烫修边 +¥{tip} · 满意度 +5'
        else:
            ref=round(req['price']*0.8,1)
            owner_acc['cash']=round(owner_acc['cash']-ref,1)
            s['profit']=round(s['profit']-ref,1)
            s['stock'][sku_a]+=1
            if s['ledgerSold'][sku_a]>0:s['ledgerSold'][sku_a]-=1
            else:s['ledgerIn'][sku_a]+=1
            s['satisfaction']=min(100,s['satisfaction']+2)
            add_vip_points(s,10)
            s['afterSales']=None
            s['last']=f'已为 {req["guest"]} 办理无忧退货 −¥{ref} · 商品已回仓（满意度 +2）'
    elif a=='toggle_coop_decor':
        check(not fi and not w,'仅房主可修改协店装修授权','E_PERMISSION')
        s['coopDecorAllowed']=not bool(s.get('coopDecorAllowed'))
        s['last']='已开启好友货架摆放授权' if s['coopDecorAllowed'] else '已关闭好友货架摆放授权'
    elif a=='rate_coop':
        iid=p.get('inviteId')
        entry=next((x for x in me.get('rateableCoops',[]) if x['id']==iid and not x.get('rated')),None)
        check(entry,'该次协作已评价或不存在','E_DUPLICATE')
        entry['rated']=True
        puid=entry['partnerUid']
        if puid in me['friends']:me['friends'][puid]['intimacy']=me['friends'][puid].get('intimacy',0)+5
        if puid in users and u in users[puid]['friends']:users[puid]['friends'][u]['intimacy']=users[puid]['friends'][u].get('intimacy',0)+5
        push_notice(me,f'已为好友 {entry["partnerName"]} 送出协作好评（双方亲密度 +5）',now)
        if puid in users:push_notice(users[puid],f'收到来自 {me["name"]} 的协作好评（亲密度 +5）',now)
        s['last']=f'已送出协作好评 · 双方亲密度 +5'
    elif a=='ad_relief':
        check(not fi and not w,'仅店主本人可领取周转补贴','E_PERMISSION')
        check(not s.get('ticket'),'请先完成当前收银单','E_IN_TRANSIT')
        check(me['cash']<100,'当前资金充足，无需应急周转补贴')
        ad_cash=ad_quotes(s,me,cash_left)[a]
        me['cash']=round(me['cash']+ad_cash,1)
        s['last']=f'应急周转补贴已到账 +¥{ad_cash}（今日 {me["adReliefCountToday"]}/2）'
    elif a=='ad_daily_bonus':
        check(not fi and not w,'仅店主本人可领取日结补贴','E_PERMISSION')
        check(s['closed'] and s.get('bill'),'请先打烊生成营业日报后再领取')
        check(not s['bill'].get('adBonusClaimed'),'本日营业补贴已领取','E_DUPLICATE')
        ad_cash=bonus=ad_quotes(s,me,cash_left)[a]
        s['bill']['adBonusClaimed']=True
        s['bill']['adBonus']=bonus
        me['cash']=round(me['cash']+bonus,1)
        s['last']=f'日结经营补贴已到账 +¥{bonus}'
    elif a=='ad_gacha':
        check(not fi and not w,'仅店主本人可使用激励扭蛋','E_PERMISSION')
        check(not s.get('ticket'),'请先完成当前收银单','E_IN_TRANSIT')
        check(s['level']>=3 or any(x[0]==9 for x in s['layout']) or (len(s.get('owned',[]))>9 and s['owned'][9]>0),'需店铺达 Lv.3 或购入花间扭蛋机后解锁')
        check(s['gachaCount']<8,'今日扭蛋次数已用完')
        roll=secrets.randbelow(4)
        if me.get('adGachaPity') or cash_left<80:
            roll=1
        me['adGachaPity']=roll in (0,2)
        ad_cash={0:55,3:80}.get(roll,0)
        s['gachaCount']+=1
        if roll==0:
            me['cash']=round(me['cash']+55,1);s['profit']=round(s['profit']+55,1)
            prize=dict(tier=0,title='金币福袋',desc='获得 ¥55 营业彩金',color='#e8b85b',at=now)
        elif roll==1:
            add_brand_reviews(me,1)
            prize=dict(tier=1,title='好评徽章',desc='全连锁好评 +1（当前 Lv.'+str(s['level'])+'）',color='#5fa382',at=now)
        elif roll==2:
            s['boost']=min(24,s['boost']+8);s['satisfaction']=min(100,s['satisfaction']+5)
            prize=dict(tier=2,title='人气礼券',desc='顾客预算 +8 · 满意度 +5',color='#d97a63',at=now)
        else:
            me['cash']=round(me['cash']+80,1);s['profit']=round(s['profit']+80,1);s['satisfaction']=min(100,s['satisfaction']+4)
            prize=dict(tier=3,title='限定金蛋',desc='惊喜大奖 ¥80 · 满意度 +4',color='#f4c95d',at=now)
        s['lastGacha']=prize
        s['last']='激励扭蛋开出「'+prize['title']+'」· '+prize['desc']
    elif a=='ad_rush_promo':
        check(not fi and not w,'仅店主本人可开启热潮宣传','E_PERMISSION')
        check(not s.get('ticket'),'请先完成当前收银单','E_IN_TRANSIT')
        s['boost']=min(30,s['boost']+12)
        s['promoUntil']=now+45
        s['satisfaction']=min(100,s['satisfaction']+5)
        s['last']=f'限时热潮宣传已开启（顾客预算 +12 · 满意度 +5 · 45 秒）'
    elif a=='ad_airdrop_orders':
        check(not fi and not w,'仅店主本人可使用极速空运','E_PERMISSION')
        check(not s.get('ticket'),'请先完成当前收银单','E_IN_TRANSIT')
        pending=[q for q in s.get('orders',[]) if not q.get('arrived')]
        ext_pend=list(s.get('extOrders',[]))
        check(len(pending)>0 or len(ext_pend)>0,'当前没有在途货单需要空运')
        bonus_sku=None
        for q in pending:
            s['stock'][q['i']]+=q['qty']
            s['ledgerIn'][q['i']]+=q['qty']
            if bonus_sku is None:bonus_sku=q['i']
            if q in s['orders']:s['orders'].remove(q)
        if bonus_sku is not None:
            s['stock'][bonus_sku]+=1
            s['ledgerIn'][bonus_sku]+=1
        ext_qty=0
        for eo in ext_pend:
            s['extShelf'][str(eo['id'])]=s['extShelf'].get(str(eo['id']),0)+eo['qty']
            ext_qty+=eo['qty']
        s['extOrders']=[]
        msg_parts=[]
        if pending:msg_parts.append(f'{len(pending)} 笔核心货单已入库（赠 +1 件同款）')
        if ext_qty:msg_parts.append(f'{ext_qty} 件批发次日货已直达上架')
        s['last']=f'极速空运直达！{"，".join(msg_parts)}（今日 {me["adAirdropCountToday"]}/2）'
    elif a=='ad_fabric':
        check(not fi and not w,'仅店主本人可领取面料补给','E_PERMISSION')
        check(not s.get('ticket'),'请先完成当前收银单','E_IN_TRANSIT')
        check(s['level']>=2 or len(s['designs'])>floor.BASE_COUNT or 'W12' in s.get('wholesalers',[]),'需达 Lv.2、创作原创或签约面料商后解锁')
        rolls=ad_quotes(s,me,cash_left)[a]
        s['fabricRolls']=s.get('fabricRolls',0)+rolls
        s['last']=f'🧵 免费高定面料补给到账 +{rolls} 卷（当前 {s["fabricRolls"]} 卷 · 今日 {me["adFabricCountToday"]}/{AD_SLOTS["ad_fabric"]["limit"]}）'
    elif a=='ad_vip_visit':
        check(not fi and not w,'仅店主本人可邀请时尚博主探店','E_PERMISSION')
        check(not s.get('ticket'),'请先完成当前收银单','E_IN_TRANSIT')
        check(s['level']>=2,'需店铺达 Lv.2 后开放时尚博主探店邀约')
        rw=BALANCE.get('adRewards',{})
        vip_rev=int(rw.get('vipReviews',0))
        vip_sec=int(rw.get('vipPromoSeconds',45))
        ad_cash=amt=ad_quotes(s,me,cash_left)[a]
        me['cash']=round(me['cash']+amt,1)
        s['sales']=round(s['sales']+amt,1);s['totalSales']=round(s['totalSales']+amt,1);s['profit']=round(s['profit']+amt,1)
        s['vipCount']=s.get('vipCount',0)+1
        if vip_rev:add_brand_reviews(me,vip_rev)
        s['promoUntil']=max(s.get('promoUntil',0),now)+vip_sec
        s['last']=f'🌟 时尚博主探店成交 +¥{amt} · {vip_sec} 秒热潮！'
    elif a=='ad_staff_boost':
        check(not fi and not w,'仅店主本人可开启全员特训提速','E_PERMISSION')
        check(not s.get('ticket'),'请先完成当前收银单','E_IN_TRANSIT')
        check(len(s.get('staff',[]))>0,'请先招募至少 1 名在岗员工')
        trainee=min(s['staff'],key=lambda e:(e.get('level',1),e.get('xp',0)))
        if trainee.get('level',1)<10:trainee['level']=trainee.get('level',1)+1
        else:trainee['xp']=100
        for st in s.get('staff',[]):
            st['serviceAt']=0
        s['staffBoostUntil']=max(s.get('staffBoostUntil',0),now)+180
        s['last']=f'⚡ {trainee["name"]} 免费特训升至 Lv.{trainee["level"]}，全员开启 3 分钟双倍服务提速！'
    elif a=='ad_restock_size':
        check(not fi and not w,'仅店主本人可使用缺码急救调货','E_PERMISSION')
        check(not s.get('ticket'),'请先完成当前收银单','E_IN_TRANSIT')
        sku_i=g['i']
        need_size=g.get('size','M')
        check(g.get('sizeShortage') or (s['shelf'][sku_i]<=0),'当前队首顾客尺码现货充足，无需急救调货')
        check(floor.capacity(s,sku_i)>s['shelf'][sku_i] or g.get('sizeShortage'),'对应货架已满，请先腾出货位')
        s['shelf'][sku_i]+=1
        s['ledgerIn'][sku_i]+=1
        sz_map=s.setdefault('sizes',{}).setdefault(str(sku_i),{'S':0,'M':0,'L':0})
        sz_map[need_size]=sz_map.get(need_size,0)+1
        sync_sizes(s)
        item_nm=catalog.BASE_SIX[sku_i]['name'] if sku_i<floor.BASE_COUNT else s['designs'][sku_i]['name']
        s['last']=f'🚚 缺码急救调货送达！{item_nm}（{need_size} 码）+1 件已直上货架（今日 {me["adRestockSizeCountToday"]}/{AD_SLOTS["ad_restock_size"]["limit"]}）'
    elif a=='ad_auto_tidy':
        check(not fi and not w,'仅店主本人可使用一键理货整理','E_PERMISSION')
        check(not s.get('ticket'),'请先完成当前收银单','E_IN_TRANSIT')
        left_trials=[t for t in s.get('trials',{}).values() if t.get('state')=='left']
        c=s.get('cargo')
        can_restock=[]
        for k in range(len(s['stock'])):
            res=c['left'] if c and c['i']==k else 0
            space=max(0,floor.capacity(s,k)-s['shelf'][k]-res)
            mv=min(s['stock'][k],space)
            if mv>0:can_restock.append((k,mv))
        check(left_trials or can_restock,'试衣间与货架已整齐，暂无可自动整理补货项目')
        tidied=0
        for tr in left_trials:
            restore(s,tr['i']);tr['state']='tidied';tidied+=1
        moved=0
        for k in range(len(s['stock'])):
            res=c['left'] if c and c['i']==k else 0
            space=max(0,floor.capacity(s,k)-s['shelf'][k]-res)
            mv=min(s['stock'][k],space)
            if mv>0:
                s['stock'][k]-=mv;s['shelf'][k]+=mv;moved+=mv
        sync_sizes(s)
        s['satisfaction']=min(100,s['satisfaction']+4)
        s['last']=f'✨ 一键全店理货完成！整理试衣间 {tidied} 件、补架 {moved} 件（满意度 +4 · 今日 {me["adAutoTidyCountToday"]}/2）'
    elif a=='ad_design_bonus':
        check(not fi and not w,'仅店主本人可使用原创高定增产','E_PERMISSION')
        check(not s.get('ticket'),'请先完成当前收银单','E_IN_TRANSIT')
        check(len(s['designs'])>floor.BASE_COUNT,'请先在原创设计台创作至少 1 款原创服装')
        sku_k=p.get('sku',len(s['designs'])-1)
        check(type(sku_k)==int and floor.BASE_COUNT<=sku_k<len(s['designs']),'无效原创款式')
        s['stock'][sku_k]+=3
        s['ledgerIn'][sku_k]+=3
        s['last']=f'✂️ 原创高定增产完工！「{s["designs"][sku_k]["name"]}」+3 件已入库（今日 {me["adDesignBonusCountToday"]}/2）'
    elif a in ('claim_offline','ad_offline_double'):
        check(not fi and not w,'仅店主本人可领取托管收益','E_PERMISSION')
        pend=me.get('offlinePending')
        check(pend and pend.get('amount',0)>0,'当前没有待领取的托管收益')
        if a=='ad_offline_double':check(pend.get('eligibleMinutes',pend.get('minutes',0))>=AD_SLOTS[a]['minOfflineMinutes'],'离店满 30 分钟可领取视频加成，基础收益可直接领取','E_AD_OFFLINE')
        ad_cash=ad_quotes(s,me,cash_left)[a] if a=='ad_offline_double' else 0
        gain=round(pend['amount']+ad_cash,1)
        me['offlinePending']=None;me['lastActiveAt']=now
        me['cash']=round(me['cash']+gain,1);s['profit']=round(s['profit']+gain,1)
        s['last']=(f'✨ 托管收益到账 +¥{gain}（含额外 ¥{ad_cash}）' if ad_cash else f'💰 托管收益已领取 +¥{gain}')+f'（离店 {pend["minutes"]} 分钟）'
    elif a=='staff_duty':
        kind=p.get('kind')
        fl=s.get('currentFloor',1)
        cd_scale=0.5 if s.get('staffBoostUntil',0)>now else 1.0
        role_map=dict(cashier='cashier',tidy='merchandiser',restock='merchandiser',tailor='tailor')
        check(kind in role_map,'无效员工服务类型')
        st=next((e for e in s['staff'] if e['id']==p.get('employee')),None)
        check(not job and st and st.get('floor',1)==fl==p.get('floor') and st['role']==role_map[kind],'员工不在岗')
        check(now>=st.get('serviceAt',0),'员工服务冷却中')
        if kind=='cashier':
            check(fl==1 and not s.get('ticket'),'收银台已有进行中订单')
            check(not any(inv['service']=='收银' for inv in active_invs) and (not own or own['role']!='收银'),'当前由人工负责收银')
            check(g['ok'] and s['arrivals'][g['n']]+34<=now,'暂无等候替补结账的顾客')
            sold_now=[] if g['reservedOnly'] else g['basket']
            base_v=round(sum(s['price'][j] for j in sold_now),1)
            addons=offered_items(s,g['n'])
            extra_v,fee,pair_bonus=release_offer(s,g['n'],True)
            lv_bonus=min(15.0,round((base_v+extra_v)*st['level']*0.03,1))
            total_v=sale_detail(s,g['n'],sold_now+addons,round(base_v+extra_v,1),pair_bonus,lv_bonus)
            if sold_now:remember_sale(s,g['n'],g['i'])
            for j in sold_now:
                consume_size(s,j,g['size'])
                s['shelf'][j]-=1
                record_paid_item(s,j)
            sync_sizes(s)
            add_vip_points(s,25 if pair_bonus else 15)
            maybe_spawn_after_sales(s,g['i'],g['size'],s['price'][g['i']])
            unit=fee+sum(COST[j] for j in sold_now if j<floor.BASE_COUNT)
            floor.depart(s,now,True)
            s['sales']=round(s['sales']+total_v,1)
            s['totalSales']=round(s['totalSales']+total_v,1)
            s['profit']=round(s['profit']+total_v-unit,1)
            me['cash']=round(me['cash']+total_v,1)
            delta=2 if g['mood']=='happy' else 1 if g['mood']=='neutral' else -2
            s['satisfaction']=max(0,min(100,s['satisfaction']+delta))
            st['services']=st.get('services',0)+1
            st['paidItems']=st.get('paidItems',0)+len(sold_now)+(1 if extra_v else 0)
            st['paidSales']=round(st.get('paidSales',0)+total_v,1)
            st['xp']=st.get('xp',0)+12
            while st['xp']>=100 and st['level']<10:st['xp']-=100;st['level']+=1
            st['serviceAt']=now+round(18*cd_scale)
            s['last']=f'收银员 {st["name"]} 替补结账 +¥{total_v}'+(f'（含搭配 +¥{pair_bonus}）' if pair_bonus else '')
        elif kind=='tidy':
            check(fl==1,'试衣间在一楼')
            entry=next((t for t in s.get('trials',{}).values() if t.get('state')=='left'),None)
            check(entry,'暂无试衣间留件')
            entry['state']='tidied'
            restore(s,entry['i'])
            s['satisfaction']=min(100,s['satisfaction']+2)
            st['services']=st.get('services',0)+1
            st['xp']=st.get('xp',0)+8
            while st['xp']>=100 and st['level']<10:st['xp']-=100;st['level']+=1
            st['serviceAt']=now+round(16*cd_scale)
            s['last']=f'理货员 {st["name"]} 整理试衣间留件（满意度 +2）'
        elif kind=='restock':
            check(fl==1 and not any(inv['service']=='理货' for inv in active_invs),'当前由好友负责理货')
            c=s.get('cargo')
            picked=None
            target=p.get('sku')
            check('sku' not in p or (type(target) is int and 0<=target<len(s['stock'])),'补货款式无效')
            for idx_k in ([target] if target is not None else range(len(s['stock']))):
                if s['stock'][idx_k]>0:
                    res=c['left'] if c and c['i']==idx_k else 0
                    space=floor.capacity(s,idx_k)-s['shelf'][idx_k]-res
                    if space>0:
                        picked=(idx_k,min(2,s['stock'][idx_k],space))
                        break
            check(picked,'暂无可自动补架的仓库存货')
            idx_k,qty_k=picked
            if 'slot' in p:
                slot=p['slot']
                check(type(slot) is int and 0<=slot<len(s['layout']),'货架已移动')
                # One trip only fills the rack the employee actually reached.
                before=floor.allocation(s['layout'],s['shelf'])
                after=s['shelf'][:]
                after[idx_k]+=1
                check(floor.allocation(s['layout'],after)[slot]>before[slot],'货架顺序已变化')
                after[idx_k]+=qty_k-1
                qty_k=floor.allocation(s['layout'],after)[slot]-before[slot]
                check(qty_k>0,'这座货架已补足')
            s['stock'][idx_k]-=qty_k
            s['shelf'][idx_k]+=qty_k
            sync_sizes(s)
            st['services']=st.get('services',0)+1
            st['restocked']=st.get('restocked',0)+qty_k
            st['xp']=st.get('xp',0)+8
            while st['xp']>=100 and st['level']<10:st['xp']-=100;st['level']+=1
            st['serviceAt']=now+round(18*cd_scale)
            s['last']=f'理货员 {st["name"]} 自动补架 ×{qty_k}'
        elif kind=='tailor':
            check(fl==1 and not s.get('repair'),'改衣台正在使用中')
            fee=round(min(95.0,42.0+st['level']*5.0),1)
            s['sales']=round(s['sales']+fee,1)
            s['totalSales']=round(s['totalSales']+fee,1)
            s['profit']=round(s['profit']+fee,1)
            me['cash']=round(me['cash']+fee,1)
            st['services']=st.get('services',0)+1
            st['paidSales']=round(st.get('paidSales',0)+fee,1)
            if st['services']%2==0:
                s['satisfaction']=min(100,s['satisfaction']+1)
            st['xp']=st.get('xp',0)+10
            while st['xp']>=100 and st['level']<10:st['xp']-=100;st['level']+=1
            st['serviceAt']=now+round(28*cd_scale)
            s['last']=f'裁缝师 {st["name"]} 完成改衣单 +¥{fee}'
    elif a=='推销' and p.get('mode'):
        offer_result=physical_offer(s,me,p,now,job)
        if p.get('employee') or not offer_result.get('accepted'):return dict(view(),offerResult=offer_result)
    elif a=='推销':
        j=p.get('i',i)
        check(floor.allowed(s,j) and s['shelf'][j]>0,'请挑选货架上有货的服装进行推销')
        check(now>=s['pitchUntil']-6,'刚推销过一轮，请稍候再试')
        s['pitchUntil']=now+18
        s['pitchSku']=j
        s['pitchCount']+=1
        s['boost']=min(24,s['boost']+6)
        s['satisfaction']=min(100,s['satisfaction']+3)
        s['last']='店员持衣推销成功 · 满意度 +3，顾客预算 +6'
    elif a=='gacha':
        check(any(x[0]==9 for x in s['layout']),'请先购买并摆放花间扭蛋机')
        check(s['gachaCount']<8,'今日扭蛋次数已用完，明天再来')
        if s['gachaCount']>0:debit(25)
        roll=(s['day']*13+s['gachaCount']*7+s['sold'])%4
        s['gachaCount']+=1
        if roll==0:
            me['cash']=round(me['cash']+55,1);s['profit']=round(s['profit']+55,1)
            prize=dict(tier=0,title='金币福袋',desc='获得 ¥55 营业彩金',color='#e8b85b',at=now)
        elif roll==1:
            add_brand_reviews(me,1)
            prize=dict(tier=1,title='好评徽章',desc='全连锁好评 +1（当前 Lv.'+str(s['level'])+'）',color='#5fa382',at=now)
        elif roll==2:
            s['boost']=min(24,s['boost']+8);s['satisfaction']=min(100,s['satisfaction']+5)
            prize=dict(tier=2,title='人气礼券',desc='顾客预算 +8 · 满意度 +5',color='#d97a63',at=now)
        else:
            me['cash']=round(me['cash']+80,1);s['profit']=round(s['profit']+80,1);s['satisfaction']=min(100,s['satisfaction']+4)
            prize=dict(tier=3,title='限定金蛋',desc='惊喜大奖 ¥80 · 满意度 +4',color='#f4c95d',at=now)
        s['lastGacha']=prize
        s['last']='扭蛋开出「'+prize['title']+'」· '+prize['desc']
    elif a=='story_choice':
        ch,side=p.get('chapter'),p.get('side')
        check(not fi and not w and type(ch)==int and ch in range(7) and ch in s['stories'],'先达成本章再确认抉择')
        check(side in ('a','b'),'请选择本章路线')
        choices=s.setdefault('storyChoices',{})
        check(str(ch) not in choices,'本章已经确认','E_DUPLICATE')
        choices[str(ch)]=side
        if ch==0 and ch1_promise_on() and me['at']==0:
            rels=s.setdefault('npcRelations',{})
            if side=='a':
                s['ch1']=dict(choice='a',autoDefault=False,promiseDay=s.get('day',1)+1,result='pending',completedSource=None,completedDay=None)
                queue_telemetry(world,'ch1_choice_a')
                rels['lin_wanqing']=dict(
                    relationship_level=2,service_choice='a',last_purchase_sku=0,
                    next_event='EVENT_LIN_GALLERY_DINNER',next_visit_day=s.get('day',1)+1,
                    vip_potential=True,target_sku=0,size='M',
                    forecast='林婉清记住你手缝暗针的手艺，明日到左后改衣台请您替她收半寸腰线（画廊酒会穿着）。',
                    reply='林婉清：“连针脚都看不见。明天我来取衣收腰，画廊酒会正好穿。”'
                )
                s['nextRegular']=dict(sku=0,profile=0,segmentIndex=5,size='M',name='林婉清',route='a',note=rels['lin_wanqing']['forecast'])
            else:
                s['ch1']=dict(choice='b',autoDefault=False,promiseDay=s.get('day',1)+1,result='pending',completedSource=None,completedDay=None)
                queue_telemetry(world,'ch1_choice_b')
                rels['lin_wanqing']=dict(
                    relationship_level=1,service_choice='b',last_purchase_sku=0,
                    next_event='EVENT_LIN_COLLEAGUE_GROUP',next_visit_day=s.get('day',1)+1,
                    vip_potential=True,target_sku=0,size='M',qty=2,
                    forecast='林婉清赶上了开幕致辞，明日带同事回头团购 2 件桃花短衫（M 码）现货。',
                    reply='林婉清：“正好赶上。明天留两件桃花短衫（M 码），我带同事来试。”'
                )
                s['nextRegular']=dict(sku=0,profile=0,segmentIndex=1,size='M',qty=2,name='林婉清',route='b',note=rels['lin_wanqing']['forecast'])
        if side=='a':
            add_vip_points(s,25)
            s['last']='本章抉择已确认 · VIP 积分 +25'
        else:
            s['fabricRolls']=s.get('fabricRolls',0)+1
            s['last']='本章抉择已确认 · 面料卷 +1'
    elif a=='story':
        ch=p.get('chapter')
        check(type(ch)==int and ch in range(7) and ch not in s['stories'],'剧情章节无效或已领取')
        check(story_ready(me,s,ch),'尚未达成该章节目标')
        s['stories'].append(ch)
        rewards=[120,200,320,480,888,680,1288][ch]
        me['cash']=round(me['cash']+rewards,1)
        add_brand_reviews(me,2)
        if ch in (4,6):
            s['satisfaction']=100
        else:
            s['satisfaction']=min(100,s['satisfaction']+[5,8,5,5,0,6,0][ch])
        s['last']='剧情第 '+str(ch+1)+' 章达成 · 奖励 ¥'+str(rewards)+' · 店铺升至 Lv.'+str(s['level'])
    elif a=='hours':
        times=p['hours']
        check(isinstance(times,list) and len(times)==2 and all(type(v)==int and 0<=v<1440 for v in times) and times[0]!=times[1],'开门与打烊时间不能相同')
        s.update(hours=times,last='营业时间已更新（与现实时间无关）')
        if not s['closed'] and s['clockElapsed']>=floor.duration(s):settle(me,s)
    elif a=='close':
        # Ch5.2 PRD Override: Block manual close while unfinished friend invites / worker jobs / active checkout ticket / cargo exist!
        check(not any(place(inv) is s and inv['status'] in ('pending','active') for inv in friend_invites),
              '尚有未结束的好友协作邀请，请先完成或取消后再打烊','E_IN_TRANSIT')
        check(not any(place(j) is s for j in jobs),
              '尚有未结束的岗位委托，请先完成后再打烊','E_IN_TRANSIT')
        check(not s.get('ticket'),'当前有进行中的收银/装袋订单，请先结账后再打烊','E_IN_TRANSIT')
        check(not s.get('cargo'),'当前有未上架的搬运货箱，请先上架或退仓后再打烊','E_IN_TRANSIT')
        settle(me,s)
    elif a=='open':
        check(s['closed'],'店铺已营业')
        keep={k:s[k] for k in ['stock','price','shelf','sizes','ledgerIn','ledgerSold','streak','setup','suppliers','orders','owned','reviews','level','satisfaction','poster','stories','storyChoices','npcRelations','ch1','designTags','columnDay','trainingPass','orderBook','rushWins','totalSales','expanded','scale','floors','currentFloor','hasBasement','transit','floorMeta','floorLayouts','extUnlocked','extStock','extShelf','extPrice','extOwned','wholesalers','extOrders','fabricRolls','clearanceLots','staff','custodian','soldOutBranch','serviceDeskCount','b1EventCount','commissions','showCount','vipCount','vipPoints','coopDecorAllowed','decorChanged','layout','theme','lightMode','revision','designs','hours','clockSpeed'] if k in s}
        s['regular']=s.pop('nextRegular',None)
        s.update(store() | keep)
        for field in ('arrivals','depart','peak','ticket','clientAt','repair','afterSales','caseUnlockedUntil'):s.pop(field,None)
        nd=p['day']+1
        delivered=0
        rest_orders=[]
        for eo in s.get('extOrders',[]):
            if eo['day']<=nd:
                s['extShelf'][str(eo['id'])]=s['extShelf'].get(str(eo['id']),0)+eo['qty']
                delivered+=eo['qty']
            else:
                rest_orders.append(eo)
        s['extOrders']=rest_orders
        s.update(day=nd,started=now,lastTick=now,clockElapsed=0.0,closed=False,wage=0)
        # Draw once at opening, never during polling or checkout.
        s.pop('streetEvent',None)
        if nd>=3:
            pool=sorted({floor.sku(row) for row in s['layout'] if 0<=floor.sku(row)<floor.BASE_COUNT})
            if pool:
                title,bonus=secrets.choice([('街拍同款',6),('周末穿搭专栏',4),('邻里团购询价',3),('穿搭博主探店',10),('隔壁店限时促销',-3)])
                s['streetEvent']=dict(title=title,sku=secrets.choice([i for i in pool if s['shelf'][i]>0 or s['stock'][i]>0] or pool),bonus=bonus)
        s['dailyOrder']=dict(day=nd,sku=s.get('streetEvent',{}).get('sku'),done=False,points=10,rushUntil=min(180,floor.duration(s)),profile=guest_profile(s,0))
        if delivered:s['last']=f'新一天开始 · 批发商次日特惠货已到店上架（+{delivered} 件）'
        elif s.get('regular') and s['regular'].get('note'):s['last']=s['regular']['note']
    elif a=='assign_custodian':
        sid=p.get('staffId')
        if sid=='__auto__':
            if not s['staff']:
                debit(150)
                nm=catalog.STAFF_NAMES[len(me['shops'])%len(catalog.STAFF_NAMES)]
                st=dict(id='st_mgr_'+uuid.uuid4().hex[:5],name=nm,role='cashier',level=1,xp=0,floor=1)
                s['staff'].append(st)
                s['custodian']=st['id']
                s['last']=f'🛡 已招募并指派 {nm} 担任本店托管店长'
            else:
                s['custodian']=s['staff'][0]['id']
                s['last']=f'🛡 已指派 {s["staff"][0]["name"]} 担任本店托管店长'
        else:
            st=next((x for x in s['staff'] if x['id']==sid),None)
            check(st,'请选择本店在岗员工担任托管')
            s['custodian']=st['id']
            s['last']=f'🛡 已指派 {st["name"]} 担任本店托管店长'
    elif a=='branch':
        check(len(me['shops'])<3,'同一用户最多仅允许开设 2 间分店（含总店共 3 间）')
        spec=catalog.BRANCH_SPECS[len(me['shops'])]
        if p.get('v2Check'):
            check(s['level']>=spec['reqLevel'] or s['totalSales']>=spec['reqSales'],
                  f'开分店需完成任务：店铺达 Lv.{spec["reqLevel"]} 或累计营收 ¥{spec["reqSales"]}')
            check(bool(s.get('custodian')),'开分店前，原店铺必须先指派托管人员')
        debit(spec['openCost'])
        me['shops'].append(store())
        me['at']=len(me['shops'])-1
        me['shops'][me['at']]['last']=f'🎉 {spec["name"]} 开业大吉！'
    elif a=='switch':
        check(len(me['shops'])>=2,'尚未开设分店')
        to=p.get('to')
        if type(to)==int and 0<=to<len(me['shops']):
            target_idx=to
        else:
            target_idx=next((k for k in range(len(me['shops'])) if k!=me['at'] and not me['shops'][k].get('soldOutBranch') and k not in me['soldBranches']),me['at'])
        check(target_idx!=me['at'],'已在当前门店')
        check(not me['shops'][target_idx].get('soldOutBranch') and target_idx not in me['soldBranches'],'该分店已卖出，无法赎回或进入')
        if p.get('requireCustodian'):
            check(bool(s.get('custodian')),'原店铺需有人进行托管，请先指派托管人员后再传送')
        me['at']=target_idx
    elif a=='transfer_stock':
        # Ch4.3 PRD: Transfer State Machine REQUESTED -> IN_TRANSIT -> RECEIVED / CANCELLED
        to=p.get('to');sku_i=p.get('i');qty=p.get('qty')
        check(type(to)==int and 0<=to<len(me['shops']) and to!=me['at'],'请选择有效的目标分店')
        dst=me['shops'][to]
        floor.init_store(dst,now)
        check(not dst.get('soldOutBranch') and to not in me['soldBranches'],'目标分店已售出，无法调拨','E_IRREVERSIBLE')
        check(type(sku_i)==int and 0<=sku_i<floor.BASE_COUNT and type(qty)==int and 1<=qty<=30,'仅支持调拨基础款库存（1–30件）')
        check(s['stock'][sku_i]>=qty,'本店仓库库存不足','E_OUT_OF_STOCK')
        s['stock'][sku_i]-=qty
        s['ledgerIn'][sku_i]-=qty
        tid='tr_'+uuid.uuid4().hex[:8]
        transit_sec=int(p.get('transitSec',0))
        me['transfers'].append(dict(id=tid,fromIdx=me['at'],toIdx=to,sku=sku_i,qty=qty,status='IN_TRANSIT',createdAt=now,eta=now+max(0,transit_sec)))
        s['last']=f'🚚 已向 {catalog.BRANCH_SPECS[to]["name"]} 发出调拨单 {tid}（×{qty} 在途中，请签收）'
    elif a=='receive_transfer':
        tid=p.get('transferId')
        tr=next((x for x in me['transfers'] if x['id']==tid),None)
        check(tr,'未找到该调拨单')
        check(tr['status']=='IN_TRANSIT','该调拨单已签收或已取消，不可重复入账','E_DUPLICATE')
        check(now>=tr.get('eta',0),'货物仍在跨店运输途中，尚未抵达','E_IN_TRANSIT')
        dst=me['shops'][tr['toIdx']]
        floor.init_store(dst,now)
        check(not dst.get('soldOutBranch') and tr['toIdx'] not in me['soldBranches'],'目标分店已售出，请取消调拨单','E_IRREVERSIBLE')
        dst['stock'][tr['sku']]+=tr['qty']
        dst['ledgerIn'][tr['sku']]+=tr['qty']
        tr['status']='RECEIVED'
        tr['receivedAt']=now
        sync_account_shared(me)
        s['last']=f'📦 调拨单 {tid} 已签收入库（+{tr["qty"]} 件）'
    elif a=='cancel_transfer':
        tid=p.get('transferId')
        tr=next((x for x in me['transfers'] if x['id']==tid),None)
        check(tr,'未找到该调拨单')
        check(tr['status']=='IN_TRANSIT','该调拨单已结束，不可取消','E_DUPLICATE')
        src=me['shops'][tr['fromIdx']]
        floor.init_store(src,now)
        src['stock'][tr['sku']]+=tr['qty']
        src['ledgerIn'][tr['sku']]+=tr['qty']
        tr['status']='CANCELLED'
        tr['cancelledAt']=now
        s['last']=f'↩ 调拨单 {tid} 已取消，库存 ×{tr["qty"]} 已退回原店'
    elif a=='sell_branch':
        idx=p.get('idx')
        check(type(idx)==int and idx in (1,2) and idx<len(me['shops']),'仅可卖出已开设的分店（总店不可出售）')
        check(p.get('confirmIrreversible') is True,'请确认：分店卖出后无法赎回','E_IRREVERSIBLE')
        b=me['shops'][idx]
        check(not b.get('soldOutBranch') and idx not in me['soldBranches'],'该分店已售出，无法重复出售或赎回','E_IRREVERSIBLE')
        spec=catalog.BRANCH_SPECS[idx]
        extra_floors=max(0,len(b.get('floorMeta',{'1':1}))-1)
        inv_val=sum(b['stock'][k]*COST[k] for k in range(min(floor.BASE_COUNT,len(b['stock']))))
        salvage=round(spec['openCost']*0.6 + extra_floors*300 + inv_val*0.5, 1)
        b['soldOutBranch']=True
        b['closed']=True
        b['last']='该分店已在危机中永久出售（不可赎回）'
        me['soldBranches'].append(idx)
        me['cash']=round(me['cash']+salvage,1)
        if me['at']==idx:
            me['at']=0
        me['shops'][0]['last']=f'💸 已出售「{spec["name"]}」回笼资金 +¥{salvage}（永久售出，不可赎回）'
    else:
        raise ValueError('未知操作')
    if a in AD_ACTIONS:
        check(0<=ad_cash<=cash_left,'视频现金额度不足','E_AD_CASH')
        if not _ad_probe:journal[-1]['cash']=ad_cash
        me['adJournal']=journal
        me['adCashDay']=reward_budget['day']
        me['adCashToday']=round(BALANCE['adDailyCashCap']-cash_left+ad_cash,1)
        if reward_budget['day'] in me.get('adDays',{}):me['adDays'][reward_budget['day']]['cash']=me['adCashToday']
    if fi and a not in ('layout','rate_coop'):
        finish_invite(fi, True)
    elif w and w['shift']:
        w['left']-=w['pay']
        me['cash']=round(me['cash']+w['pay'],1)
        me['earned']=round(me['earned']+w['pay'],1)
        s['profit']=round(s['profit']-w['pay'],1)
        s['wage']=round(s['wage']+w['pay'],1)
        s['last']+=' · 工钱 −'+str(w['pay'])
        if not w['left']:
            finish(w,True)
    elif w:
        finish(w,True)
    return dict(view(),offerResult=offer_result) if offer_result else view()

def request(u,p,pose=None,session_token=None,_as_json=False):
    original_packet=p
    if p and p.get('action') in AD_ACTIONS:
        check(AD_SLOTS[p['action']]['enabled'],'该激励活动暂未开放','E_AD_DISABLED')
        check(False,'请先确认并预留本次奖励','E_AD_RESERVATION')
    if not _serving:
        db=sqlite3.connect(DB,timeout=10)
        try:
            db.execute('PRAGMA busy_timeout=10000')
            db.execute('BEGIN IMMEDIATE')
            if session_token is not None and db.execute('SELECT 1 FROM accounts WHERE uid=?',(u,)).fetchone():
                if not db.execute('SELECT 1 FROM sessions WHERE uid=? AND token=?',(u,session_token)).fetchone():
                    raise PermissionError
            world=json.loads(db.execute('select data from state').fetchone()[0])
            raw=json.dumps(p,sort_keys=True)
            if p:
                key=p['key']
                check(isinstance(key,str) and len(key)<=80 and key)
                old=db.execute('select body from receipts where actor=? and id=?',(u,key)).fetchone()
                if old:
                    check(old[0]==raw,'重复编号的参数不一致','E_REPLAY')
                    p=None
                else:
                    db.execute('insert into receipts values(?,?,?)',(u,key,raw))
            result=run(world,u,p,time.time())
            ad_reservations.attach_response(world,u,original_packet,result)
            members=result.pop('_members')
            room=result['room']
            with position_lock:
                if pose and pose[0]==room:
                    positions[u]=(room,time.monotonic(),pose[1:])
                result['peers']=[dict(role=members[m],pos=positions[m][2]) for m in members
                                 if m!=u and m in positions and positions[m][0]==room
                                 and time.monotonic()-positions[m][1]<4]
            pending_tel=world.pop('_telemetry_pending',None)
            data=json.dumps(world,ensure_ascii=False)
            db.execute('update state set data=? where data<>?',(data,data))
            flush_telemetry(db,pending_tel)
            db.commit()
            return json.dumps(result).encode() if _as_json else result
        finally:
            db.close()
    with state_lock:
        conn,world=_load_state_locked()
        if session_token is not None and conn.execute('SELECT 1 FROM accounts WHERE uid=?',(u,)).fetchone():
            if not conn.execute('SELECT 1 FROM sessions WHERE uid=? AND token=?',(u,session_token)).fetchone():
                raise PermissionError
        is_new_user=u not in world.get('users',{})
        raw=json.dumps(p,sort_keys=True)
        replayed=False
        key=None
        if p:
            if _state_cache['dirty']:
                _flush_locked()
            key=p['key']
            check(isinstance(key,str) and len(key)<=80 and key)
            old=conn.execute('select body from receipts where actor=? and id=?',(u,key)).fetchone()
            if old:
                check(old[0]==raw,'重复编号的参数不一致','E_REPLAY')
                replayed=True
        if p and not replayed:
            try:
                conn.execute('BEGIN IMMEDIATE')
                conn.execute('insert into receipts values(?,?,?)',(u,key,raw))
                result=run(world,u,p,time.time())
                pending_tel=world.pop('_telemetry_pending',None)
                data=json.dumps(world,ensure_ascii=False)
                if data!=_state_cache['saved_json']:
                    conn.execute('update state set data=?',(data,))
                    _state_cache['saved_json']=data
                flush_telemetry(conn,pending_tel)
                conn.commit()
                _state_cache['dirty']=False
                _state_cache['last_flush']=time.monotonic()
                _state_cache['data_ver']=conn.execute('PRAGMA data_version').fetchone()[0]
            except Exception:
                if conn.in_transaction:
                    conn.rollback()
                _state_cache['world']=json.loads(_state_cache['saved_json'])
                raise
        else:
            result=run(world,u,None,time.time())
            _state_cache['dirty']=True
            now_m=time.monotonic()
            if is_new_user or (now_m-_state_cache['last_flush']>=1.5):
                _flush_locked()
        ad_reservations.attach_response(world,u,original_packet,result)
        members=result.pop('_members')
        room=result['room']
        with position_lock:
            if pose and pose[0]==room:
                positions[u]=(room,time.monotonic(),pose[1:])
            result['peers']=[dict(role=members[m],pos=positions[m][2]) for m in members
                             if m!=u and m in positions and positions[m][0]==room
                             and time.monotonic()-positions[m][1]<4]
        return json.dumps(result).encode() if _as_json else result

def _hash_password(password, salt_hex):
    return hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), bytes.fromhex(salt_hex), 100000).hex()

class BoutiqueHTTPServer(ThreadingHTTPServer):
    request_queue_size=256
    daemon_threads=True
    allow_reuse_address=True

_static_gzip_cache={}
_GZIP_EXTS=frozenset({'.js','.css','.html','.json','.svg','.txt'})
_IMMUTABLE_PREFIXES=('/assets/','/models/','/vendor/','/lessons/','/portraits/')

# The single Python writer accepts proxy identity only from its local nginx.
from collections import OrderedDict
_rate_lock = threading.Lock()
_buckets = OrderedDict()
_rates = {'ad': (1, 6), 'sale': (10, 32), 'auth': (2, 16), 'event': (2, 20), 'write': (15, 60)}

def allow_request(ip, group):
    rate, burst = _rates[group]
    key = (ip, group)
    with _rate_lock:
        now = time.monotonic()
        left, last = _buckets.pop(key, (burst, now))
        left = min(burst, left + (now-last)*rate)
        _buckets[key] = (max(0, left-1) if left >= 1 else left, now)
        if len(_buckets) > 16384:
            _buckets.popitem(last=False)
        return left >= 1

def reserve_auth(conn, uid, mode, key):
    if not key:
        return True  # older clients still use UNIQUE username on registration
    now = time.time()
    conn.execute('DELETE FROM auth_requests WHERE expires<=?', (now,))
    return conn.execute('INSERT OR IGNORE INTO auth_requests VALUES (?,?,?,?)',
                        (uid,mode,key,now+600)).rowcount == 1

class Handler(SimpleHTTPRequestHandler):
    def _proxied(self):
        return os.environ.get('SHOP_LOCAL_PROXY')=='1' and self.client_address[0] in ('127.0.0.1','::1')
    def _allowed(self,group):
        ip = self.client_address[0]
        if self._proxied():
            ip = self.headers.get('X-Real-IP') or ip
        if allow_request(ip,group):
            return True
        self.close_connection=True
        self._send_json({'error':'操作太快，请稍后重试','code':'E_RATE'},429)
        return False
    def _valid_origin(self):
        origin=self.headers.get('Origin')
        if not origin:
            return True
        scheme=self.headers.get('X-Forwarded-Proto') if self._proxied() else 'http'
        if origin==f"{scheme}://{self.headers.get('Host')}":
            return True
        return origin.startswith('https://') and origin in os.environ.get('SHOP_CORS_ORIGINS','').split()
    def end_headers(self):
        origin=self.headers.get('Origin')
        if origin and self._valid_origin() and urlsplit(self.path).path.startswith(('/api','/auth/')):
            self.send_header('Access-Control-Allow-Origin',origin)
            self.send_header('Access-Control-Allow-Credentials','true')
            self.send_header('Vary','Origin')
        super().end_headers()
    def do_OPTIONS(self):
        if not self._valid_origin() or urlsplit(self.path).path not in ('/api','/api/preview_ad_receipt','/auth/me','/auth/logout','/auth/login','/auth/register','/auth/taptap','/auth/delete'):
            return self.send_error(403)
        self.send_response(204)
        self.send_header('Access-Control-Allow-Methods','GET, POST')
        self.send_header('Access-Control-Allow-Headers','Content-Type, Idempotency-Key')
        self.end_headers()

    protocol_version='HTTP/1.1'
    def log_message(self,*args): pass
    def _serve_static(self, head_only=False):
        parts=urlsplit(self.path)
        fs_path=self.translate_path(parts.path)
        if os.path.isdir(fs_path):
            fs_path=os.path.join(fs_path,'index.html')
        if not os.path.isfile(fs_path):
            return self.send_error(404)
        st=os.stat(fs_path)
        etag=f'"{st.st_mtime_ns:x}-{st.st_size:x}"'
        ext=os.path.splitext(fs_path)[1].lower()
        ctype=self.guess_type(fs_path)
        cache_hdr='public, max-age=604800' if (parts.path.startswith(_IMMUTABLE_PREFIXES) or 'v=' in parts.query) else 'no-cache'
        if self.headers.get('If-None-Match')==etag:
            self.send_response(304)
            self.send_header('ETag',etag)
            self.send_header('Cache-Control',cache_hdr)
            self.end_headers()
            return
        use_gzip=ext in _GZIP_EXTS and st.st_size>=512 and 'gzip' in self.headers.get('Accept-Encoding','')
        if use_gzip:
            ckey=(fs_path,st.st_mtime_ns,st.st_size)
            body=_static_gzip_cache.get(ckey)
            if body is None:
                with open(fs_path,'rb') as f:
                    body=gzip.compress(f.read(),compresslevel=5)
                if len(_static_gzip_cache)>96:
                    _static_gzip_cache.clear()
                _static_gzip_cache[ckey]=body
            self.send_response(200)
            self.send_header('Content-Type',ctype)
            self.send_header('Content-Encoding','gzip')
            self.send_header('Vary','Accept-Encoding')
            self.send_header('Content-Length',str(len(body)))
            self.send_header('ETag',etag)
            self.send_header('Cache-Control',cache_hdr)
            self.end_headers()
            if not head_only:
                self.wfile.write(body)
            return
        self.send_response(200)
        self.send_header('Content-Type',ctype)
        self.send_header('Content-Length',str(st.st_size))
        self.send_header('ETag',etag)
        self.send_header('Cache-Control',cache_hdr)
        self.end_headers()
        if not head_only:
            with open(fs_path,'rb') as f:
                shutil.copyfileobj(f,self.wfile,65536)
    def _set_cookie(self,cookie):
        if self._proxied():
            cookie=cookie.replace('SameSite=Strict','SameSite=Lax')
        if self._proxied() and self.headers.get('X-Forwarded-Proto')=='https':
            cookie+='; Secure'
        self.send_header('Set-Cookie',cookie)
    def _send_json(self, data, status=200, cookies=None):
        body=json.dumps(data, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        for ck in (cookies or []):
            self._set_cookie(ck)
        self.send_header('Content-Type','application/json')
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(body)
    def _auth_me(self):
        cookie=SimpleCookie(self.headers.get('Cookie',''))
        tok=cookie['shop_sess'].value if 'shop_sess' in cookie else ''
        meta={'taptapLoginAvailable': taptap_login_available(), 'previewSandbox': preview_sandbox_enabled()}
        if not tok:
            return self._send_json({'loggedIn': False, **meta})
        with state_lock:
            conn,_=_load_state_locked()
            row=conn.execute('SELECT s.username, s.uid, a.display_name, a.salt FROM sessions s JOIN accounts a ON s.username=a.username WHERE s.token=?', (tok,)).fetchone()
        if not row:
            return self._send_json({'loggedIn': False, **meta})
        provider='taptap_preview' if row[3]=='taptap_preview' else ('taptap' if row[3]=='taptap' else 'local')
        return self._send_json({'loggedIn': True, **meta, 'user': {'username': row[0], 'uid': row[1], 'displayName': row[2], 'provider': provider, 'room': 'local'}})
    def _auth_register(self, body):
        username=str(body.get('username','')).strip().lower()
        password=str(body.get('password',''))
        display_name=(str(body.get('displayName') or username).strip()[:12]) or username
        if not re.match(r'^[a-z0-9_-]{3,20}$', username):
            return self._send_json({'error':'账号需为 3–20 位字母、数字、下划线或短横线'}, 400)
        if len(password)<6 or len(password)>64:
            return self._send_json({'error':'密码长度需为 6–64 位'}, 400)
        cookie=SimpleCookie(self.headers.get('Cookie',''))
        guest_u=cookie['shop'].value if 'shop' in cookie else ''
        bind_cur=bool(body.get('bindCurrent', True))
        salt=secrets.token_hex(16)
        ph=_hash_password(password, salt)
        tok=secrets.token_hex(32)
        now=time.time()
        with state_lock:
            conn,world=_load_state_locked()
            if _state_cache['dirty']:
                _flush_locked()
            try:
                conn.execute('BEGIN IMMEDIATE')
                if conn.execute('SELECT 1 FROM accounts WHERE username=?', (username,)).fetchone():
                    conn.rollback()
                    return self._send_json({'error':'该账号已被注册，请直接登录或更换账号'}, 409)
                uid=secrets.token_hex(24)
                migrated=False
                if bind_cur and guest_u and guest_u in world.get('users', {}):
                    if not conn.execute('SELECT 1 FROM accounts WHERE uid=?', (guest_u,)).fetchone():
                        uid=guest_u
                        migrated=True
                if uid in world.get('users', {}):
                    world['users'][uid]['name']=display_name
                    data=json.dumps(world, ensure_ascii=False)
                    conn.execute('UPDATE state SET data=?', (data,))
                    _state_cache['saved_json']=data
                if not reserve_auth(conn,uid,'register',self.headers.get('Idempotency-Key')):
                    conn.rollback()
                    return self._send_json({'error':'注册已处理，请登录'},409)
                conn.execute('INSERT INTO accounts VALUES(?,?,?,?,?,?)', (username, salt, ph, uid, display_name, now))
                conn.execute('INSERT INTO sessions VALUES(?,?,?,?)', (tok, username, uid, now))
                conn.commit()
                _state_cache['dirty']=False
                _state_cache['data_ver']=conn.execute('PRAGMA data_version').fetchone()[0]
            except Exception:
                if conn.in_transaction:
                    conn.rollback()
                _state_cache['world']=json.loads(_state_cache['saved_json'])
                raise
        return self._send_json(
            {'ok': True, 'migrated': migrated, 'user': {'username': username, 'displayName': display_name, 'uid': uid, 'room': 'local'}},
            200,
            [
                f'shop={uid}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000',
                f'shop_sess={tok}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000',
            ]
        )
    def _auth_login(self, body):
        username=str(body.get('username','')).strip().lower()
        password=str(body.get('password',''))
        if not username or not password:
            return self._send_json({'error':'请输入账号和密码'}, 400)
        with state_lock:
            conn,_=_load_state_locked()
            row=conn.execute('SELECT salt, passhash, uid, display_name FROM accounts WHERE username=?', (username,)).fetchone()
            if not row or row[0] in ('taptap','taptap_preview') or not hmac.compare_digest(_hash_password(password, row[0]), row[1]):
                return self._send_json({'error':'账号或密码错误'}, 401)
            tok=secrets.token_hex(32)
            with conn:
                conn.execute('BEGIN IMMEDIATE')
                if not reserve_auth(conn,row[2],'login',self.headers.get('Idempotency-Key')):
                    return self._send_json({'error':'该登录请求已处理，请刷新查看登录状态'},409)
                conn.execute('INSERT INTO sessions VALUES(?,?,?,?)', (tok, username, row[2], time.time()))
            _state_cache['data_ver']=conn.execute('PRAGMA data_version').fetchone()[0]
        return self._send_json(
            {'ok': True, 'user': {'username': username, 'displayName': row[3], 'uid': row[2], 'provider': 'local', 'room': 'local'}},
            200,
            [
                f'shop={row[2]}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000',
                f'shop_sess={tok}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000',
            ]
        )
    def _auth_taptap(self, body):
        """TapTap one-click login & guest-progress binding.
        Production requires signed identity verified with SHOP_TAPTAP_CLIENT_SECRET (or trusted verify endpoint).
        Preview sandbox mode is opt-in via SHOP_PREVIEW_SANDBOX=1 for evaluator walkthroughs only."""
        mode=str(body.get('mode') or '').strip().lower()
        bind_cur=bool(body.get('bindCurrent', True))
        cid, tap_sec = taptap_auth_secret()
        now=time.time()
        provider='taptap'
        if mode=='preview':
            if not preview_sandbox_enabled():
                return self._send_json({'error':'TapTap 预览联调开关未开启'}, 403)
            provider='taptap_preview'
            raw_pid=str(body.get('previewId') or '').strip()
            cookie=SimpleCookie(self.headers.get('Cookie',''))
            fallback_seed=cookie['shop'].value if 'shop' in cookie else secrets.token_hex(8)
            tap_open_id='preview:'+(re.sub(r'[^a-zA-Z0-9_-]','',raw_pid)[:32] or fallback_seed[:24])
            display_name=(str(body.get('displayName') or '').strip()[:12]) or 'TapTap 体验官'
        else:
            if not cid or not tap_sec:
                return self._send_json({'error':'TapTap 一键登录尚未配置正式凭证，请先使用账号或游客模式'}, 503)
            tap_open_id=str(body.get('openId') or '').strip()
            ts=body.get('ts')
            nonce=str(body.get('nonce') or '').strip()
            sig=str(body.get('sig') or '').strip()
            if not (tap_open_id and len(tap_open_id)<=128 and type(ts) is int and abs(now-ts)<=300
                    and re.fullmatch('[a-zA-Z0-9_-]{16,96}',nonce) and re.fullmatch('[a-f0-9]{64}',sig)):
                return self._send_json({'error':'TapTap 授权凭证格式无效或已过期'}, 401)
            msg=f"{cid}|{tap_open_id}|{ts}|{nonce}".encode()
            expected=hmac.new(tap_sec,msg,hashlib.sha256).hexdigest()
            if not hmac.compare_digest(expected,sig):
                return self._send_json({'error':'TapTap 授权签名验证失败'}, 401)
            display_name=(str(body.get('nickname') or body.get('displayName') or '').strip()[:12]) or ('Tap玩家'+hashlib.sha256(tap_open_id.encode()).hexdigest()[:4].upper())
        username=('tapp_' if provider=='taptap_preview' else 'tap_')+hashlib.sha256(tap_open_id.encode()).hexdigest()[:14]
        cookie=SimpleCookie(self.headers.get('Cookie',''))
        guest_u=cookie['shop'].value if 'shop' in cookie else ''
        tok=secrets.token_hex(32)
        with state_lock:
            conn,world=_load_state_locked()
            if _state_cache['dirty']:
                _flush_locked()
            try:
                conn.execute('BEGIN IMMEDIATE')
                existing=conn.execute('SELECT uid, display_name FROM accounts WHERE username=?', (username,)).fetchone()
                migrated=False
                is_new=False
                if existing:
                    uid, saved_name = existing[0], existing[1]
                    guest=world.get('users',{}).get(guest_u)
                    if (bind_cur and guest and guest_u!=uid and
                            any(shop.get('setup') for shop in guest.get('shops',[])) and
                            not conn.execute('SELECT 1 FROM accounts WHERE uid=?',(guest_u,)).fetchone()):
                        conn.rollback()
                        return self._send_json({'code':'E_SAVE_CONFLICT','error':'该账号已有云存档，已保留当前游客店铺。请先用新账号绑定游客进度，再切换账号。'},409)
                    display_name=saved_name or display_name
                    if not reserve_auth(conn,uid,'taptap_login',self.headers.get('Idempotency-Key')):
                        conn.rollback()
                        return self._send_json({'error':'该登录请求已处理，请刷新查看登录状态'},409)
                else:
                    is_new=True
                    uid=secrets.token_hex(24)
                    if bind_cur and guest_u and guest_u in world.get('users', {}):
                        if not conn.execute('SELECT 1 FROM accounts WHERE uid=?', (guest_u,)).fetchone():
                            uid=guest_u
                            migrated=True
                    if uid in world.get('users', {}):
                        world['users'][uid]['name']=display_name
                        data=json.dumps(world, ensure_ascii=False)
                        conn.execute('UPDATE state SET data=?', (data,))
                        _state_cache['saved_json']=data
                    if not reserve_auth(conn,uid,'taptap_login',self.headers.get('Idempotency-Key')):
                        conn.rollback()
                        return self._send_json({'error':'该登录请求已处理，请刷新查看登录状态'},409)
                    ph=hashlib.sha256((provider+':'+tap_open_id).encode()).hexdigest()
                    conn.execute('INSERT INTO accounts VALUES(?,?,?,?,?,?)', (username, provider, ph, uid, display_name, now))
                conn.execute('INSERT INTO sessions VALUES(?,?,?,?)', (tok, username, uid, now))
                conn.commit()
                _state_cache['dirty']=False
                _state_cache['data_ver']=conn.execute('PRAGMA data_version').fetchone()[0]
            except Exception:
                if conn.in_transaction:
                    conn.rollback()
                _state_cache['world']=json.loads(_state_cache['saved_json'])
                raise
        return self._send_json(
            {'ok': True, 'isNew': is_new, 'migrated': migrated,
             'user': {'username': username, 'displayName': display_name, 'uid': uid, 'provider': provider, 'room': 'local'}},
            200,
            [
                f'shop={uid}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000',
                f'shop_sess={tok}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000',
            ]
        )
    def _auth_logout(self):
        cookie=SimpleCookie(self.headers.get('Cookie',''))
        tok=cookie['shop_sess'].value if 'shop_sess' in cookie else ''
        if tok:
            with state_lock:
                conn,_=_load_state_locked()
                conn.execute('DELETE FROM sessions WHERE token=?', (tok,))
                conn.commit()
                _state_cache['data_ver']=conn.execute('PRAGMA data_version').fetchone()[0]
        fresh_u=secrets.token_hex(24)
        return self._send_json(
            {'ok': True},
            200,
            [
                'shop_sess=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0',
                f'shop={fresh_u}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000',
            ]
        )
    def _auth_delete(self, body):
        cookie=SimpleCookie(self.headers.get('Cookie',''))
        tok=cookie['shop_sess'].value if 'shop_sess' in cookie else ''
        password=str(body.get('password',''))
        confirm_tap=bool(body.get('confirmTapDelete')) or str(body.get('confirmText','')).strip().upper()=='DELETE'
        if not tok:
            return self._send_json({'error':'请先登录后再注销账号'}, 401)
        with state_lock:
            conn,world=_load_state_locked()
            if _state_cache['dirty']:
                _flush_locked()
            row=conn.execute('SELECT a.username, a.salt, a.passhash, a.uid FROM sessions s JOIN accounts a ON s.username=a.username WHERE s.token=?', (tok,)).fetchone()
            if not row:
                return self._send_json({'error':'登录已失效，请重新登录'}, 401)
            username, salt, passhash, uid = row
            if salt in ('taptap','taptap_preview'):
                if not confirm_tap:
                    return self._send_json({'error':'请确认注销 TapTap 绑定账号（输入 DELETE）'}, 400)
            else:
                if not password:
                    return self._send_json({'error':'请输入当前账号密码以确认注销'}, 400)
                if not hmac.compare_digest(_hash_password(password, salt), passhash):
                    return self._send_json({'error':'密码不正确，无法注销账号'}, 401)
            try:
                conn.execute('BEGIN IMMEDIATE')
                conn.execute('DELETE FROM sessions WHERE username=? OR uid=?', (username, uid))
                conn.execute('DELETE FROM accounts WHERE username=?', (username,))
                conn.execute('DELETE FROM auth_requests WHERE uid=?',(uid,))
                conn.execute('DELETE FROM receipts WHERE actor=?', (uid,))
                users=world.get('users', {})
                if uid in users:
                    del users[uid]
                    for other in users.values():
                        if isinstance(other, dict):
                            for k in ('friends', 'blocked'):
                                if isinstance(other.get(k), dict):
                                    other[k].pop(uid, None)
                                elif isinstance(other.get(k), list):
                                    other[k]=[x for x in other[k] if x!=uid]
                            if isinstance(other.get('friendRequests'), list):
                                other['friendRequests']=[r for r in other['friendRequests'] if r.get('from')!=uid]
                if isinstance(world.get('jobs'), list):
                    world['jobs']=[j for j in world['jobs'] if j.get('owner')!=uid and j.get('worker')!=uid]
                if isinstance(world.get('invites'), list):
                    world['invites']=[inv for inv in world['invites'] if inv.get('owner')!=uid and inv.get('to')!=uid]
                data=json.dumps(world, ensure_ascii=False)
                conn.execute('UPDATE state SET data=?', (data,))
                _state_cache['saved_json']=data
                conn.commit()
                _state_cache['dirty']=False
                _state_cache['data_ver']=conn.execute('PRAGMA data_version').fetchone()[0]
            except Exception:
                if conn.in_transaction:
                    conn.rollback()
                _state_cache['world']=json.loads(_state_cache['saved_json'])
                raise
        with position_lock:
            positions.pop(uid, None)
        fresh_u=secrets.token_hex(24)
        return self._send_json(
            {'ok': True, 'deleted': username},
            200,
            [
                'shop_sess=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0',
                f'shop={fresh_u}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000',
            ]
        )
    def do_HEAD(self):
        req_path=urlsplit(self.path).path
        if req_path=='/assets/characters/opt/cast_lod2.bin':
            return self._serve_static(head_only=True)
        if '..' not in req_path and re.fullmatch(r'/assets/[A-Za-z0-9_/-]+[.](?:glb|gltf|json|webp|png|jpg|ktx2)',req_path):
            return self._serve_static(head_only=True)
        return self.send_error(404)
    def do_GET(self):
        req_path=urlsplit(self.path).path
        if req_path=='/api/health':
            try:
                with closing(sqlite3.connect(Path(DB).resolve().as_uri()+'?mode=ro',uri=True,timeout=1)) as db:
                    ok=bool(db.execute('SELECT 1 FROM state LIMIT 1').fetchone())
            except sqlite3.Error:
                ok=False
            return self._send_json({'ok':ok},200 if ok else 503)
        if req_path=='/api/diagnostics':
            return self._diagnostics_summary()
        if req_path=='/api':
            return self.api(None)
        if req_path=='/auth/me':
            return self._auth_me()
        if re.fullmatch(r'/lessons/[a-z]+[.]webp',req_path):
            return self._serve_static()
        if re.fullmatch(r'/sfx/(?:hang|bag|scan|cash|sew)[.]wav',req_path):
            return self._serve_static()
        if re.fullmatch(r'/portraits/[a-z0-9_]+[.]webp',req_path):
            return self._serve_static()
        if re.fullmatch(r'/models/chars/[a-z0-9_]+[.](?:glb|json)',req_path):
            return self._serve_static()
        if req_path=='/assets/characters/opt/cast_lod2.bin':
            return self._serve_static()
        if '..' not in req_path and re.fullmatch(r'/assets/[A-Za-z0-9_/-]+[.](?:glb|gltf|json|webp|png|jpg|ktx2)',req_path):
            return self._serve_static()
        if re.fullmatch(r'/vendor/[A-Za-z0-9_.-]+[.](?:js|wasm)',req_path):
            return self._serve_static()
        if re.fullmatch(r'/proposals-assets/[a-z0-9_-]+[.]jpg',req_path):
            return self._serve_static()
        if req_path not in ['/','/proposals.html','/real-character-stage.html','/char-asset-pipeline.js','/OrbitControls.js','/RoomEnvironment.js','/field.js','/manual.html','/legal.html','/manifest.json','/catalog.js','/display.js','/app.js','/audio.js','/tasks.js','/samples.js','/glb.js','/char-anim.js','/materials-pbr.js','/jewel-light.js','/jewelry-studio.js','/fleur-inspect-overlay.js','/fleur-cast-book.js','/portrait-closeup.js','/workshop.js','/style.css','/scene.js','/store-batches.js','/cloth-bc1.js','/three.core.min.js','/three.module.min.js','/models/char_woman.glb','/models/char_man.glb','/models/char_boy.glb','/models/char_girl.glb','/models/prop_facade.glb','/models/prop_counter.glb','/models/prop_chandelier.glb','/models/prop_rack.glb','/models/prop_jewelry_case.glb','/models/prop_fitting_room.glb','/models/prop_tailor_bench.glb','/models/prop_kiosk.glb','/models/prop_tea_bar.glb','/models/prop_mannequin.glb','/models/prop_island.glb','/models/prop_mirror.glb','/models/prop_streetlamp.glb','/models/prop_bench.glb','/models/prop_photo_wall.glb','/models/prop_gacha.glb','/models/prop_sofa.glb','/models/prop_planter.glb','/models/prop_shoe_rack.glb','/models/prop_bag_rack.glb','/models/prop_pants_rack.glb','/models/prop_grid_shelf.glb','/models/prop_garment_cart.glb','/models/prop_warehouse_rack.glb','/models/prop_escalator.glb','/models/prop_elevator.glb','/models/prop_sewing_machine.glb','/models/prop_design_bench.glb','/models/scanner_wireless_brass.glb','/models/hanger_walnut_brass.glb','/models/garment_blouse_linen.glb','/models/fp_hands.glb','/models/cat_shirt.glb','/models/cat_coat.glb','/models/cat_dress.glb','/models/cat_skirt.glb','/models/cat_trousers.glb','/models/cat_bag.glb','/models/cat_shoe.glb','/models/cat_accessories.glb','/models/cat_jewelry.glb']:
            return self.send_error(404)
        self._serve_static()
    def _client_event(self,path):
        if os.environ.get('SHOP_DIAGNOSTICS')!='1':
            self.close_connection=True
            return self.send_error(404)
        if not self._allowed('event'):
            return
        try:
            n=int(self.headers['Content-Length'])
            if not 0<n<=512 or self.headers.get_content_type()!='application/json':
                raise ValueError
            body=json.loads(self.rfile.read(n))
            if type(body)!=dict or set(body)-{'event','host','action','value'}:
                raise ValueError
            event,host=body['event'],body['host']
            if host not in ('web','tap') or (path=='/api/client_error')!=(event=='client_error'):
                raise ValueError
            row=dict(event=event,host=host)
            if event in ('ad_request','ad_complete','ad_reward','ad_reject','ad_expose','ad_fail'):
                if body['action'] not in AD_ACTIONS:
                    raise ValueError
                row['action']=body['action']
            elif event=='heirloom_from_story':
                act_h=body.get('action','')
                if act_h and act_h not in HEIRLOOM_CODES:
                    raise ValueError
                if act_h:
                    row['action']=act_h
            elif event in ('fps_sample','first_order_done','client_error','store_ready_ms','store_fps_60s'):
                cap={'fps_sample':360,'first_order_done':86400,'client_error':3,'store_ready_ms':600000,'store_fps_60s':360}[event]
                if type(body['value'])!=int or not 0<=body['value']<=cap:
                    raise ValueError
                row['value']=body['value']
            elif event not in ('session_start','login_success','guest_start','day_close',
                               'first_purchase','first_restock','trial_start','trial_return',
                               'connection_restored','reward_session','reward_active_10m','assist_click'):
                raise ValueError
        except (KeyError, TypeError, ValueError, RecursionError):
            self.close_connection=True
            return self._send_json({'ok':False},400)
        print('shop_event '+json.dumps(row,separators=(',',':')),flush=True)
        try:
            day_k=time.strftime('%Y-%m-%d',time.gmtime())
            act_k=str(row.get('action') or '')
            val_n=float(row.get('value') or 0)
            with state_lock:
                conn,_=_load_state_locked()
                conn.execute(
                    'INSERT INTO telemetry_daily(day,event,host,action,count,value_sum) VALUES(?,?,?,?,1,?) '
                    'ON CONFLICT(day,event,host,action) DO UPDATE SET count=count+1, value_sum=value_sum+excluded.value_sum',
                    (day_k, row['event'], row['host'], act_k, val_n)
                )
                conn.commit()
        except Exception:
            pass
        self._send_json({'ok':True},202)
    def _diagnostics_summary(self):
        if os.environ.get('SHOP_DIAGNOSTICS')!='1':
            return self.send_error(404)
        with state_lock:
            conn,_=_load_state_locked()
            rows=conn.execute('SELECT day,event,host,action,count,value_sum FROM telemetry_daily WHERE day IN (SELECT DISTINCT day FROM telemetry_daily ORDER BY day DESC LIMIT 7) ORDER BY day DESC, event ASC').fetchall()
        out=[]
        for day,ev,host,act,cnt,vsum in rows:
            item=dict(day=day,event=ev,host=host,count=cnt)
            if act:item['action']=act
            if ev in ('fps_sample','first_order_done','store_ready_ms','store_fps_60s') and cnt>0:item['avg']=round(vsum/cnt,1)
            elif vsum:item['valueSum']=round(vsum,1)
            out.append(item)
        groups={}
        for row in out:
            bucket=groups.setdefault((row['day'],row['host']),{})
            bucket[row['event']]=bucket.get(row['event'],0)+row['count']
        funnel=[]
        for (day,host),counts in groups.items():
            requests=counts.get('ad_request',0)
            funnel.append(dict(day=day,host=host,counts=counts,
                adCompletionRatio=round(counts.get('ad_complete',0)/requests,4) if requests else None))
        non_cash={}
        for row in out:
            if row['event']=='ad_reward' and row.get('action') in ('ad_fabric','ad_restock_size'):
                non_cash.setdefault(row['day'],{})[row['action']]=non_cash.get(row['day'],{}).get(row['action'],0)+row['count']
        return self._send_json({'ok':True,'diagnostics':True,'rows':out,'daily':funnel,'nonCashAds':non_cash})
    def _preview_ad_receipt(self):
        """Opt-in preview-only HMAC receipt issuer when SHOP_PREVIEW_SANDBOX=1.
        Returns 404 in production. Exercises the exact same verify_ad_receipt path."""
        secret=ad_secret()
        if not (preview_sandbox_enabled() and secret):
            return self.send_error(404)
        if not self._allowed('ad'):
            return
        if self.headers.get('Content-Type')!='application/json':
            return self.send_error(400)
        try:
            n=int(self.headers['Content-Length'])
            check(0<n<2048)
            body=json.loads(self.rfile.read(n))
            action=str(body.get('action') or '')
            check(action in AD_ACTIONS)
        except Exception:
            return self._send_json({'error':'无效广告预览参数'},400)
        cookie=SimpleCookie(self.headers.get('Cookie',''))
        u=cookie['shop'].value if 'shop' in cookie else ''
        if not u:
            return self._send_json({'error':'请先初始化店铺会话'},400)
        with state_lock:
            _,world=_load_state_locked()
            me=world.get('users',{}).get(u)
            if not me or not me.get('adSubject'):
                return self._send_json({'error':'当前会话尚未就绪，请重试'},400)
            sub=me['adSubject']
            rid=body.get('reservationId')
            reservation=me.get('adReservations',{}).get(rid)
            if not reservation or reservation['state']!='reserved' or reservation['action']!=action or reservation['expiresAt']<=time.time():
                return self._send_json({'error':'请先确认本次奖励'},409)
        ts=int(time.time())
        nonce='pv_'+secrets.token_hex(12)
        sig=hmac.new(secret,f'{action}|{sub}|{ts}|{nonce}|{rid}'.encode(),hashlib.sha256).hexdigest()
        return self._send_json({'ok':True,'receipt':{'action':action,'userId':sub,'ts':ts,'nonce':nonce,'sig':sig,'reservationId':rid}})
    def do_POST(self):
        req_path=urlsplit(self.path).path
        if not self._valid_origin():
            self.close_connection=True
            return self.send_error(403)
        if req_path in ('/api/events','/api/client_error'):
            return self._client_event(req_path)
        if req_path=='/api/preview_ad_receipt':
            return self._preview_ad_receipt()
        if req_path.startswith('/auth/'):
            if not self._allowed('auth'): return
            key=self.headers.get('Idempotency-Key')
            if key is not None and not re.fullmatch('[a-zA-Z0-9_-]{8,80}',key):
                self.close_connection=True
                return self.send_error(400)
        if req_path=='/auth/logout':
            return self._auth_logout()
        if req_path in ('/auth/register','/auth/login','/auth/taptap','/auth/delete'):
            if self.headers.get('Content-Type')!='application/json':
                return self.send_error(400)
            try:
                n=int(self.headers['Content-Length'])
                check(0<n<4096)
                body=json.loads(self.rfile.read(n))
                check(isinstance(body,dict))
            except Exception:
                return self.send_error(400)
            if req_path=='/auth/register':
                return self._auth_register(body)
            if req_path=='/auth/login':
                return self._auth_login(body)
            if req_path=='/auth/taptap':
                return self._auth_taptap(body)
            return self._auth_delete(body)
        if self.path!='/api' or self.headers.get('Content-Type')!='application/json':
            return self.send_error(400)
        try:
            n=int(self.headers['Content-Length'])
            check(0<n<65536)
            p=json.loads(self.rfile.read(n))
            check(isinstance(p,dict) and p)
        except Exception:
            return self.send_error(400)
        action=p.get('action')
        if not isinstance(action,str):
            return self._send_json({'error':'操作格式无效'},400)
        group='ad' if action.startswith('ad_') or action=='skip_build' else (
            'sale' if action in ('收银','buy','buy_ext','self_checkout','scan','pack','cancel_order','accept_delivery') else 'write')
        if self._allowed(group):
            self.api(p)
    def api(self,p):
        cookie=SimpleCookie(self.headers.get('Cookie',''))
        has_cookie='shop' in cookie
        showcase_iso=self.headers.get('X-Showcase-Preview')=='1'
        if showcase_iso:
            seed=(cookie['shop'].value if has_cookie else self.headers.get('X-Boutique',''))[:24] or 'public'
            u='sc_'+re.sub(r'[^0-9a-zA-Z_-]','',seed)
            sess_tok=''
        else:
            u=cookie['shop'].value if has_cookie else secrets.token_hex(24)
            sess_tok=cookie['shop_sess'].value if 'shop_sess' in cookie else ''
        status=200
        try:
            q=parse_qs(urlsplit(self.path).query)
            pose=None
            if 'room' in q:
                coords=[float(q[k][0]) for k in ('x','z','yaw')]
                check(all(abs(v)<=100 for v in coords))
                pose=[q['room'][0],*coords]
            body=request(u,p,pose,sess_tok,_as_json=True)
        except PermissionError:
            return self._send_json({'error':'登录已失效，请重新登录'},401)
        except (KeyError,ValueError,TypeError,IndexError) as e:
            data={'error':str(e)}
            if getattr(e,'code',None):data['code']=e.code
            body=json.dumps(data).encode()
            status=409
        self.send_response(status)
        if os.environ.get('SHOP_DIAGNOSTICS')=='1':
            self.send_header('X-Shop-Diagnostics','1')
        if not has_cookie and not showcase_iso:
            self._set_cookie(f'shop={u}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000')
        self.send_header('Content-Type','application/json')
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(body)

def init():
    with state_lock:
        _close_cache_locked()
    if DB==str(DEFAULT_DB) and not DEFAULT_DB.exists():
        for old in ('boutique-v11.sqlite','boutique-v10.sqlite','boutique-v09.sqlite'):
            src=ROOT/old
            if src.exists():
                shutil.copy2(src,DEFAULT_DB)
                break
    with closing(sqlite3.connect(DB)) as db, db:
        db.execute('PRAGMA journal_mode=WAL')
        db.execute('create table if not exists state(data text)')
        db.execute('create table if not exists receipts(actor text,id text,body text,primary key(actor,id))')
        db.execute('create table if not exists accounts(username text primary key,salt text not null,passhash text not null,uid text not null,display_name text not null,created_at real not null)')
        db.execute('CREATE TABLE IF NOT EXISTS auth_requests(uid TEXT,mode TEXT,id TEXT,expires REAL,PRIMARY KEY(uid,mode,id))')
        db.execute('create table if not exists sessions(token text primary key,username text not null,uid text not null,created_at real not null)')
        db.execute('CREATE TABLE IF NOT EXISTS telemetry_daily(day TEXT NOT NULL,event TEXT NOT NULL,host TEXT NOT NULL,action TEXT NOT NULL DEFAULT "",count INTEGER NOT NULL DEFAULT 0,value_sum REAL NOT NULL DEFAULT 0,PRIMARY KEY(day,event,host,action))')
        if not db.execute('select count(*) from state').fetchone()[0]:
            db.execute('insert into state values(?)',(json.dumps(dict(users={},jobs=[])),))
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--host',default='127.0.0.1')
    parser.add_argument('--port',type=int,default=8774)
    opt=parser.parse_args()
    init()
    _serving=True
    os.chdir(ROOT/'public')
    srv=BoutiqueHTTPServer((opt.host,opt.port),Handler)
    def _graceful_stop(*_):
        with state_lock:
            _close_cache_locked()
        raise SystemExit(0)
    for sig in (signal.SIGTERM,signal.SIGINT):
        try: signal.signal(sig,_graceful_stop)
        except Exception: pass
    print(f'http://{opt.host}:{opt.port}',flush=True)
    srv.serve_forever()
