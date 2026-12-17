"""花间衣铺 • trusted local prototype V1.1. Python 3.10+"""
from contextlib import closing
import json, os, secrets, sqlite3, time, uuid, argparse
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from http.cookies import SimpleCookie
from urllib.parse import urlsplit,parse_qs
import floor, atelier, hashlib, threading
positions={}
position_lock=threading.Lock()

ROOT = Path(__file__).resolve().parent
DEFAULT_DB=ROOT/'boutique-v11.sqlite'
DB = os.environ.get('SHOP_DB', str(DEFAULT_DB))
COST = [34,46,60,72,86,105]
BASE = [68,88,118,142,168,208]
SUPPLIER_LVL = [2,2,3,2,3,4]
SUPPLIER_COST = [90,90,180,120,160,220]
FIXTURE_LVL = [1,2,1,2,2,2,3,3,1]
FIXTURE_COST = [65,140,25,55,165,150,240,190,85]
ROLES = ['收银','补货','裁剪','宣传','设计','整理','推销']

def check(ok,msg='操作已失效，请刷新后重试'):
    if not ok:
        raise ValueError(msg)

def store():
    return dict(day=1, price=BASE.copy(), trials={}, shelf=[3,0,0,0,0,0], stock=[0,0,0,0,0,0], setup=False,
                suppliers=[0], owned=[1,0,0,0,0,0,0,0,0], orders=[], reviews=0, level=1,
                satisfaction=80, penalized=[], poster=None, posterBoost=False, promoUntil=0,
                pitchUntil=0, pitchSku=0, pitchCount=0, gachaCount=0, lastGacha=None,
                selfAt=0, selfUsed=0, stories=[], totalSales=0,
                sold=0, sales=0, profit=0, lost=0, boost=0, cut=0,
                posted=False, last='新一天开始，欢迎光临。', streak=0)

def visitor(s,now=None):
    n=s['sold']+s['lost']
    catalog=list(dict.fromkeys(floor.sku(a) for a in s['layout'] if floor.sku(a)>=0))
    first=(n+s['day']-1)%len(catalog)
    i=next((j for j in catalog[first:]+catalog[:first] if s['shelf'][j]),catalog[first])
    mannequin_bonus=4 if any(a[0]==7 and floor.sku(a)==i for a in s['layout']) else 0
    budget=BASE[i if i<floor.BASE_COUNT else s['designs'][i]['kind']]+[6,0,-8,12,-4,8,0,-6,16,0,4,-2][n%12]+s['boost']+mannequin_bonus
    basket=[i]
    limit=3 if n%6==4 else 2 if n%3==1 else 1
    for offset in range(1,len(catalog)*limit+1):
        if len(basket)>=limit:break
        j=catalog[(catalog.index(i)+offset)%len(catalog)]
        mb=4 if any(a[0]==7 and floor.sku(a)==j for a in s['layout']) else 0
        if s['shelf'][j]>basket.count(j) and s['price'][j]<=BASE[j if j<floor.BASE_COUNT else s['designs'][j]['kind']]+s['boost']+mb:basket.append(j)
    mood=floor.guest_mood(s,n,now) if now is not None else 'happy'
    return dict(i=i,basket=basket,budget=budget,ok=s['price'][i]<=budget and s['shelf'][i]>0,
                measure=[68,72,76][s['day']%3],n=n,mood=mood)

def restore(s,i):
    c=s.get('cargo')
    reserved=c['left'] if c and c['i']==i else 0
    key='shelf' if s['shelf'][i]+reserved<floor.capacity(s,i) else 'stock'
    s[key][i]+=1

def try_on(s,now,closing=False):
    if not s['setup'] or s['closed']:return
    for t in s['trials'].values():
        if t['state'] in ('back','tidied','none'):continue
        if closing or (not t['leave'] and now>=t['at']+24):
            restore(s,t['i'])
            t['state']='back'
        elif now>=t['at']+17:t['state']='left' if t['leave'] else 'returning'
    if closing:return
    for k in range(s['sold']+s['lost'],len(s['arrivals'])):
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

def story_ready(me,s,chapter):
    if chapter==0:return s['setup'] and s['sold']>=1 and (s['cut']>=1 or s['reviews']>=1)
    if chapter==1:return s['level']>=2 and len(s['suppliers'])>=2 and (bool(s['poster']) or s['posted'])
    if chapter==2:return len(s['designs'])>floor.BASE_COUNT and (s['pitchCount']>=1 or any(a[0] in (6,7,8,9) for a in s['layout']))
    if chapter==3:return s['level']>=3 and s['satisfaction']>=85 and any(a[0] in (8,9) for a in s['layout'])
    if chapter==4:return s['level']>=4 and (s['expanded'] or len(me['shops'])>=2) and s['totalSales']>=1200
    return False

def run(world,u,p,now):
    users,jobs=world['users'],world['jobs']
    if u not in users:
        users[u]=dict(name='花间衣铺' if not users else f'春日衣铺 {len(users)+1:02}',cash=880,shops=[store()],at=0,earned=0)
    me=users[u]
    def current():
        w=next((x for x in jobs if x['worker']==u),None)
        return (w['owner'],w['at']) if w else (u,me['at'])
    def place(x):
        return users[x['owner']]['shops'][x['at']]
    def finish(x,paid):
        owner=users[x['owner']]
        atelier.release(place(x),x['id'])
        if paid and not x.get('shift'):
            worker=users[x['worker']]
            worker['cash']+=x['pay']
            worker['earned']+=x['pay']
            place(x)['profit']-=x['pay']
            place(x)['wage']+=x['pay']
            place(x)['last']+=' · 已付工钱 '+str(x['pay'])
        else:
            owner['cash']+=x.get('left',x['pay'])
            place(x)['last']='委托结束 · 退回 '+str(x.get('left',x['pay']))+' 金币'
        jobs.remove(x)
    def settle(account,t):
        if t['closed']:return
        try_on(t,now,True)
        for j in jobs[:]:
            if place(j) is t:finish(j,False)
        atelier.release(t,None)
        account['cash']-=80
        net=round(t['profit']-80,1)
        t['streak']=t['streak']+1 if net<0 else 0
        reset=t['streak']>=3
        if reset:t.update(price=[BASE[i if i<floor.BASE_COUNT else t['designs'][i]['kind']] for i in range(len(t['price']))],streak=0)
        t.update(closed=True,peak=0,last='今日已打烊',bill=dict(day=t['day'],sold=t['sold'],lost=t['lost'],
            sales=t['sales'],cost=round(t['sales']-t['profit']-t['wage'],1),wage=t['wage'],rent=80,net=net,reset=reset,
            satisfaction=t['satisfaction']))
    for account in users.values():
        for t in account['shops']:
            floor.init_store(t,now)
            if not t['setup']:
                t['started']=now
                continue
            for q in t['orders'][:]:
                if now>=q['at']:
                    t['stock'][q['i']]+=q['qty']
                    t['orders'].remove(q)
                    t['last']='新货已送到收货区'
            start,stop=t['hours']
            if not t['closed'] and now-t['started']>=(stop-start)%1440:
                floor.tick(t,t['started']+(stop-start)%1440)
                settle(account,t)
    for x in jobs[:]:
        if x['until']<=now:
            finish(x,False)
    owner,at=current()
    room=users[owner]['shops'][at]
    try_on(room,now)
    floor.tick(room,now)
    atelier.init(room)
    def mine():
        return next((x for x in jobs if x['worker']==u),None)
    def visible(x):
        return {**{k:x[k] for k in ['id','role','at','until','pay','shift','left']},'name':users[x['owner']]['name'],'taken':bool(x['worker'])}
    def view():
        work=mine()
        own=next((x for x in jobs if x['owner']==u and x['at']==me['at']),None)
        s=place(work) if work else me['shops'][me['at']]
        floor.init_store(s,now)
        atelier.init(s)
        who,idx=current()
        members={who:'店长'}
        for j in jobs:
            if place(j) is s and j['worker']:members[j['worker']]=j['role']
        rid=hashlib.sha256((who+':'+str(idx)).encode()).hexdigest()[:16]
        team=[visible(x) for x in jobs if place(x) is s]
        return dict(name=me['name'],cash=me['cash'],earned=me['earned'],count=len(me['shops']),at=me['at'],
                    team=team,room=rid,_members=members,
                    shop=s,guest=visitor(s,now),work=visible(work) if work else None,own=visible(own) if own else None,
                    hall=[visible(x) for x in jobs if x['owner']!=u and not x['worker']],now=now)
    if not p:
        return view()
    a=p['action']
    w=mine()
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
        check(not w and x and x['owner']!=u and not x['worker'],'已被接走或委托失效')
        x.update(worker=u,until=now+(600 if x['shift'] else 180))
        return view()
    if a in ['cancel','leave']:
        x=next((x for x in jobs if x['id']==p['job']),None)
        check(x and ((a=='cancel' and x['owner']==u and not x['worker']) or (a=='leave' and w is x)))
        finish(x,False)
        return view()
    check(p.get('job')==(w['id'] if w else None) and p['at']==me['at'])
    s=place(w) if w else me['shops'][me['at']]
    check(p['day']==s['day'])
    check(not s['closed'] or a in ('hours','open','switch','branch','layout','story'),'已打烊，请先开门')
    g=visitor(s,now)
    i=g['i']
    active=[x for x in jobs if place(x) is s]
    own=next((x for x in active if x['role']=='收银'),None)
    role={'reproduce':'设计','design':'设计','pickup':'补货','unseal':'补货','return':'补货','scan':'收银','pack':'收银','self_checkout':'收银','poster':'宣传'}.get(a,a)
    if a in ('receive','place','stitch'):role='裁剪'
    if w:
        check(role==w['role'],'仅可执行约定岗位')
    elif active:
        check(all(role!=x['role'] for x in active),'请先完成或撤回该岗位委托')
    job=w['id'] if w else None
    if s['cargo'] and s['cargo']['job']==job:
        check(a in ('unseal','return','补货','close'),'双手正搬着货箱，先上架或送回门口')
    if a in ('pickup','unseal','return','补货','scan','pack','整理','收银','skip','宣传','poster','推销','裁剪','design','reproduce','label','expand','buy','price','self_checkout','gacha'):
        atelier.near(s,p)
    def debit(cost):
        check(me['cash']>=cost,'可用金币不足')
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
        debit(360)
        s.update(expanded=True,revision=s['revision']+1,last='扩建完成 · 新增 36 平方米，家具上限增至 22')
    elif a=='setup':
        j=p['i']
        check(not s['setup'] and type(j)==int and j in (0,1) and p['x'] in (-3,3) and p['z'] in (1,-1.5) and type(p['r'])==int and p['r'] in range(4) and type(p['theme'])==int and p['theme'] in range(3))
        shelf=[0]*floor.BASE_COUNT
        shelf[j]=3
        s.update(setup=True,shelf=shelf,started=now,theme=p['theme'],suppliers=[j],layout=[[j,p['x'],p['z'],p['r']]],last='新店开张',clientAt=now+6,arrivals=[now+7*i-24 for i in range(4)])
    elif a=='supplier':
        j=p['i']
        check(type(j)==int and j in range(floor.BASE_COUNT) and j not in s['suppliers'] and s['level']>=SUPPLIER_LVL[j],'等级不足或已签约')
        debit(SUPPLIER_COST[j])
        s['suppliers'].append(j)
        s['last']='签约成功，可以订货'
    elif a=='fixture':
        j=p['i']
        check(type(j)==int and j in range(len(FIXTURE_COST)) and s['level']>=FIXTURE_LVL[j],'店铺等级不足')
        debit(FIXTURE_COST[j])
        s['owned'][j]+=1
        s['last']='设施已入库 · 在装修中摆放'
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
        s['stock'][j]+=10
        s['last']='复产完成 · 10 件'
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
        check(not s['cargo'],'搬货时不能移动货架')
        check(p['revision']==s['revision'],'布局已更改，请重新装修')
        floor.validate(p['items'],s['expanded'])
        check(type(p['theme'])==int and p['theme'] in range(3))
        for item in p['items']:
            if item[0]<3 or len(item)>4:
                check(item[0] in floor.DISPLAY_KINDS and floor.allowed(s,floor.sku(item)),'请先签约供应商')
        for j,qty in enumerate(s['owned']):
            check(sum(floor.owned_index(x[0])==j for x in p['items'])<=qty,'请先购买对应家具')
        s['ticket']=None
        s.update(layout=p['items'],theme=p['theme'],revision=s['revision']+1,last='装修已保存')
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
            debit(COST[j]*qty)
            s['orders'].append(dict(i=j,qty=qty,at=now+8))
            s['last']='订货成功 · 8 秒后到店'
        elif a=='price':
            check(not own or own['role']!='收银' or own['shift'],'单次收银期间锁定售价')
            check(type(p['value']) in (int,float) and 1<=p['value']<=999 and round(p['value'],1)==p['value'],'售价范围 1–999')
            s['price'][j]=p['value']
            s['last']='新标价已生效'
    elif a=='self_checkout':
        check(any(x[0]==8 for x in s['layout']),'请先购买并摆放自助收银机')
        check(now>=s['selfAt'],'自助收银机正在复位，请稍候')
        check(s['arrivals'][g['n']]+24<=now,'顾客还在挑选或试穿')
        available('收银')
        v=round(sum(s['price'][j] for j in g['basket']),1)
        unit=sum(COST[j] for j in g['basket'] if j<floor.BASE_COUNT)
        for j in g['basket']:s['shelf'][j]-=1
        mood=g['mood']
        delta=(4 if s['peak'] else 2) if mood=='happy' else 1 if mood=='neutral' else -3
        s['satisfaction']=max(0,min(100,s['satisfaction']+delta))
        floor.depart(s,now,True)
        s['sold']+=1
        s['sales']=round(s['sales']+v,1)
        s['totalSales']=round(s['totalSales']+v,1)
        s['profit']=round(s['profit']+v-unit,1)
        s['selfUsed']+=1
        s['selfAt']=now+5
        s['ticket']=None
        users[w['owner'] if w else u]['cash']=round(users[w['owner'] if w else u]['cash']+v,1)
        s['last']=f'自助收银完成 {len(g["basket"])} 件 +{v}'
    elif a in ('收银','skip'):
        check(p['n']==g['n'])
        check(s['arrivals'][g['n']]+24<=now,'顾客还在挑选或试穿')
        floor.depart(s,now,a=='收银')
        if a=='skip':
            check(not own or own['role']!='收银' or (own['shift'] and own['worker'] and not g['ok']),'收银委托中，请先处理委托')
            s['lost']+=1
            s['satisfaction']=max(0,s['satisfaction']-4)
            s['last']='客人去了邻店（满意度 −4）'
        else:
            available(a)
            v=atelier.checkout(s,g,p,job,now)
            for j in g['basket']:s['shelf'][j]-=1
            s['sold']+=1
            unit=sum(COST[j] for j in g['basket'] if j<floor.BASE_COUNT)
            bonus=15 if (any(x[0]==9 for x in s['layout']) and g['n']%3==2) else 0
            s['sales']=round(s['sales']+v+bonus,1)
            s['totalSales']=round(s['totalSales']+v+bonus,1)
            s['profit']=round(s['profit']+v-unit+bonus,1)
            mood=g['mood']
            delta=(4 if s['peak'] else 2) if mood=='happy' else 1 if mood=='neutral' else -3
            s['satisfaction']=max(0,min(100,s['satisfaction']+delta))
            users[w['owner'] if w else u]['cash']=round(users[w['owner'] if w else u]['cash']+v+bonus,1)
            s['last']=f'成交 +{v} · 毛利 {round(v-unit,1)}'+(f' · 扭蛋 +{bonus}' if bonus else '')
    elif role=='裁剪':
        atelier.near(s,p)
        if not atelier.repair(s,p,job,now):return view()
        s['cut']+=1
        s['reviews']+=1
        s['level']=1+s['reviews']//2
        s['satisfaction']=min(100,s['satisfaction']+4)
        s['clientAt']=now+6
        s['sales']=round(s['sales']+55,1)
        s['totalSales']=round(s['totalSales']+55,1)
        s['profit']=round(s['profit']+55,1)
        users[w['owner'] if w else u]['cash']=round(users[w['owner'] if w else u]['cash']+55,1)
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
            s['reviews']+=1;s['level']=1+s['reviews']//2
            prize=dict(tier=1,title='好评徽章',desc='店铺好评 +1（当前 Lv.'+str(s['level'])+'）',color='#5fa382',at=now)
        elif roll==2:
            s['boost']=min(24,s['boost']+8);s['satisfaction']=min(100,s['satisfaction']+5)
            prize=dict(tier=2,title='人气礼券',desc='顾客预算 +8 · 满意度 +5',color='#d97a63',at=now)
        else:
            me['cash']=round(me['cash']+80,1);s['profit']=round(s['profit']+80,1);s['satisfaction']=min(100,s['satisfaction']+4)
            prize=dict(tier=3,title='限定金蛋',desc='惊喜大奖 ¥80 · 满意度 +4',color='#f4c95d',at=now)
        s['lastGacha']=prize
        s['last']='扭蛋开出「'+prize['title']+'」· '+prize['desc']
    elif a=='story':
        ch=p.get('chapter')
        check(type(ch)==int and ch in range(5) and ch not in s['stories'],'剧情章节无效或已领取')
        check(story_ready(me,s,ch),'尚未达成该章节目标')
        s['stories'].append(ch)
        rewards=[120,200,320,480,888][ch]
        me['cash']=round(me['cash']+rewards,1)
        if ch==2:
            s['reviews']+=1;s['level']=1+s['reviews']//2
        elif ch==4:
            s['satisfaction']=100
        else:
            s['satisfaction']=min(100,s['satisfaction']+[5,8,0,5,0][ch])
        s['last']='剧情第 '+str(ch+1)+' 章达成 · 奖励 ¥'+str(rewards)
    elif a=='hours':
        times=p['hours']
        check(isinstance(times,list) and len(times)==2 and all(type(v)==int and 0<=v<1440 for v in times) and times[0]!=times[1],'开门与打烊时间不能相同')
        s.update(hours=times,last='营业时间已更新')
        if now-s['started']>=(times[1]-times[0])%1440:settle(me,s)
    elif a=='close':
        settle(me,s)
    elif a=='open':
        check(s['closed'],'店铺已营业')
        keep={k:s[k] for k in ['stock','price','shelf','streak','setup','suppliers','orders','owned','reviews','level','satisfaction','poster','stories','totalSales','expanded','layout','theme','revision','designs','hours']}
        s.update(store() | keep)
        for field in ('arrivals','depart','peak','ticket','clientAt','repair'):s.pop(field,None)
        s.update(day=p['day']+1,started=now,closed=False,wage=0)
    elif a=='branch':
        check(len(me['shops'])==1)
        debit(1400)
        me['shops'].append(store())
        me['at']=1
    elif a=='switch':
        check(len(me['shops'])==2)
        me['at']=1-me['at']
    else:
        raise ValueError('未知操作')
    if w and w['shift']:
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
    return view()

def request(u,p,pose=None):
    db=sqlite3.connect(DB,timeout=8)
    try:
        db.execute('BEGIN IMMEDIATE')
        world=json.loads(db.execute('select data from state').fetchone()[0])
        raw=json.dumps(p,sort_keys=True)
        if p:
            key=p['key']
            check(isinstance(key,str) and len(key)<=80 and key)
            old=db.execute('select body from receipts where actor=? and id=?',(u,key)).fetchone()
            if old:
                check(old[0]==raw,'重复编号的参数不一致')
                p=None
            else:
                db.execute('insert into receipts values(?,?,?)',(u,key,raw))
        result=run(world,u,p,time.time())
        members=result.pop('_members')
        room=result['room']
        with position_lock:
            if pose and pose[0]==room:
                positions[u]=(room,time.monotonic(),pose[1:])
            result['peers']=[dict(role=members[m],pos=positions[m][2]) for m in members
                             if m!=u and m in positions and positions[m][0]==room
                             and time.monotonic()-positions[m][1]<4]
        data=json.dumps(world,ensure_ascii=False)
        db.execute('update state set data=? where data<>?',(data,data))
        db.commit()
        return result
    finally:
        db.close()

class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        if urlsplit(self.path).path=='/api':
            return self.api(None)
        if self.path not in ['/','/app.js','/tasks.js','/workshop.js','/style.css','/scene.js','/three.core.min.js','/three.module.min.js']:
            return self.send_error(404)
        super().do_GET()
    def do_POST(self):
        if self.path!='/api' or self.headers.get('Content-Type')!='application/json':
            return self.send_error(400)
        try:
            n=int(self.headers['Content-Length'])
            check(0<n<4096)
            p=json.loads(self.rfile.read(n))
            check(isinstance(p,dict) and p)
        except Exception:
            return self.send_error(400)
        self.api(p)
    def api(self,p):
        cookie=SimpleCookie(self.headers.get('Cookie',''))
        u=cookie['shop'].value if 'shop' in cookie else secrets.token_hex(24)
        try:
            q=parse_qs(urlsplit(self.path).query)
            pose=None
            if 'room' in q:
                coords=[float(q[k][0]) for k in ('x','z','yaw')]
                check(all(abs(v)<=100 for v in coords))
                pose=[q['room'][0],*coords]
            data=request(u,p,pose)
            self.send_response(200)
        except (KeyError,ValueError,TypeError,IndexError) as e:
            data={'error':str(e)}
            self.send_response(409)
        self.send_header('Set-Cookie',f'shop={u}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000')
        self.send_header('Content-Type','application/json')
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

def init():
    with closing(sqlite3.connect(DB)) as db, db:
        db.execute('create table if not exists state(data text)')
        db.execute('create table if not exists receipts(actor text,id text,body text,primary key(actor,id))')
        if not db.execute('select count(*) from state').fetchone()[0]:
            db.execute('insert into state values(?)',(json.dumps(dict(users={},jobs=[])),))
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--host',default='127.0.0.1')
    parser.add_argument('--port',type=int,default=8774)
    opt=parser.parse_args()
    init()
    os.chdir(ROOT/'public')
    print(f'http://{opt.host}:{opt.port}',flush=True)
    ThreadingHTTPServer((opt.host,opt.port),Handler).serve_forever()
