"""花间衣铺 • trusted local prototype. Python 3.10+"""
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
DEFAULT_DB=ROOT/'boutique-v07.sqlite'
DB = os.environ.get('SHOP_DB', str(DEFAULT_DB))
COST = [34,46,60]
BASE = [68,88,118]
ROLES = ['收银','补货','裁剪','宣传']

def check(ok,msg='操作已失效，请刷新后重试'):
    if not ok:
        raise ValueError(msg)

def store():
    return dict(day=1, price=BASE.copy(), shelf=[3,3,3], stock=[4,4,4],
                sold=0, sales=0, profit=0, lost=0, boost=0, cut=False,
                posted=False, last='新一天开始，欢迎光临。', streak=0)

def visitor(s):
    n=s['sold']+s['lost']
    i=(n+s['day']-1)%3
    budget=BASE[i]+[6,0,-8,12,-4,8,0,-6,16,0,4,-2][n%12]+s['boost']
    return dict(i=i,budget=budget,ok=s['price'][i]<=budget and s['shelf'][i]>0,
                measure=[68,72,76][s['day']%3],n=n)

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
        for j in jobs[:]:
            if place(j) is t:finish(j,False)
        atelier.release(t,None)
        account['cash']-=80
        net=t['profit']-80
        t['streak']=t['streak']+1 if net<0 else 0
        reset=t['streak']>=3
        if reset:t.update(price=BASE.copy(),streak=0)
        t.update(closed=True,peak=0,last='今日已打烊',bill=dict(day=t['day'],sold=t['sold'],lost=t['lost'],
            sales=t['sales'],cost=t['sales']-t['profit']-t['wage'],wage=t['wage'],rent=80,net=net,reset=reset))
    for account in users.values():
        for t in account['shops']:
            floor.init_store(t,now)
            start,stop=t['hours']
            if not t['closed'] and now-t['started']>=(stop-start)%1440:
                floor.tick(t,t['started']+(stop-start)%1440)
                settle(account,t)
    for x in jobs[:]:
        if x['until']<=now:
            finish(x,False)
    owner,at=current()
    room=users[owner]['shops'][at]
    floor.tick(room,now)
    atelier.init(room)
    for x in jobs[:]:
        if place(x) is room and room['sold']+room['lost']==12 and x['role'] in ('收银','宣传'):
            finish(x,False)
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
                    shop=s,guest=visitor(s),work=visible(work) if work else None,own=visible(own) if own else None,
                    hall=[visible(x) for x in jobs if x['owner']!=u and not x['worker']],now=now)
    if not p:
        return view()
    a=p['action']
    w=mine()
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
    check(not s['closed'] or a in ('hours','open','switch','branch','layout'),'已打烊，请先开门')
    g=visitor(s)
    i=g['i']
    active=[x for x in jobs if place(x) is s]
    own=next((x for x in active if x['role']=='收银'),None)
    role={'pickup':'补货','unseal':'补货','return':'补货','scan':'收银'}.get(a,a)
    if a in ('talk','receive','place','stitch'):role='裁剪'
    if w:
        check(role==w['role'],'仅可执行约定岗位')
    elif active:
        check(all(role!=x['role'] for x in active),'请先完成或撤回该岗位委托')
    job=w['id'] if w else None
    if s['cargo'] and s['cargo']['job']==job:
        check(a in ('unseal','return','补货','close'),'双手正搬着货箱，先上架或送回门口')
    if a in ('pickup','unseal','return','补货','scan','收银','skip','宣传','裁剪','design','expand','buy','price'):
        atelier.near(s,p)
    def debit(cost):
        check(me['cash']>=cost,'可用金币不足')
        me['cash']-=cost
    def available(role):
        if role=='收银':
            check(g['n']<12 and g['ok'],'请先补货、调整售价或送客')
        if role=='补货':
            check(not s['cargo'],'已经有人在搬箱')
            check(any(k and h<6 for k,h in zip(s['stock'],s['shelf'])),'需要仓库有货且货架有空位')
        if role=='裁剪':
            check(not s['cut'] and not s['repair'],'本店已接待该客人')
        if role=='宣传':
            check(not s['posted'] and g['n']<12,'今日宣传已结束')
    if a=='expand':
        check(not s['expanded'] and not s['cargo'],'已扩建或有货物在途')
        check(p.get('gesture')=='build','请完成放线')
        debit(360)
        s.update(expanded=True,revision=s['revision']+1,last='扩建完成 · 新增 36 平方米，家具上限增至 20')
    elif a=='design':
        atelier.save_design(s,p)
    elif a=='scan':
        atelier.checkout(s,g,p,job,now)
        return view()
    elif role=='补货':
        if not atelier.cargo(s,p,job):return view()
    elif a=='layout':
        check(not s['cargo'],'搬货时不能移动货架')
        check(p['revision']==s['revision'],'布局已更改，请重新装修')
        floor.validate(p['items'],s['expanded'])
        check(type(p['theme'])==int and p['theme'] in range(3))
        s.update(layout=p['items'],theme=p['theme'],revision=s['revision']+1,last='装修已保存')
    elif a=='rush':
        floor.rush(s,now)
    elif a=='post':
        role=p['role']
        check(role in ROLES)
        check(len(active)<3 and all(x['role']!=role for x in active),'每店最多三个不同岗位')
        available(role)
        check(type(p['pay'])==int and 5<=p['pay']<=60,'报酬范围 5–60')
        shift=role=='收银' and p.get('shift') is True
        left=p['pay']*((12-g['n']) if shift else 1)
        debit(left)
        jobs.append(dict(owner=u,at=me['at'],role=role,pay=p['pay'],shift=shift,left=left,id=uuid.uuid4().hex,worker=None,until=now+300))
        s['last']='已发布'+role+'委托，工钱已托管'
    elif a in ('buy','price'):
        j=p['i']
        check(type(j)==int and 0<=j<3)
        if a=='buy':
            debit(COST[j]*3)
            s['stock'][j]+=3
            s['last']=f'进货 3 件入仓 · 支出 {COST[j]*3}'
        elif a=='price':
            check(not own or own['role']!='收银' or own['shift'],'单次收银期间锁定售价')
            check(type(p['value'])==int and 1<=p['value']<=999,'售价范围 1–999')
            s['price'][j]=p['value']
            s['last']='新标价已生效'
    elif a in ('收银','skip'):
        check(g['n']<12 and p['n']==g['n'])
        check(s['arrivals'][g['n']]+24<=now,'顾客还在挑选或试穿')
        floor.depart(s,now,a=='收银')
        if a=='skip':
            check(not own or own['role']!='收银' or (own['shift'] and own['worker'] and not g['ok']),'收银委托中，请先处理委托')
            s['lost']+=1
            s['last']='客人去了邻店'
        else:
            available(a)
            atelier.checkout(s,g,p,job,now)
            check(p['value']==s['price'][i])
            v=s['price'][i]
            s['shelf'][i]-=1
            s['sold']+=1
            s['sales']+=v
            s['profit']+=v-COST[i]
            users[w['owner'] if w else u]['cash']+=v
            s['last']=f'成交 +{v} · 毛利 {v-COST[i]}'
    elif role=='裁剪':
        atelier.near(s,p)
        if not atelier.repair(s,p,job,now):return view()
        s['cut']=True
        s['sales']+=55
        s['profit']+=55
        users[w['owner'] if w else u]['cash']+=55
        s['last']='改衣完成 · 手工费 +55'
    elif a=='宣传':
        available(a)
        s.update(posted=True,boost=10,last='街头宣传成功 · 今日顾客预算 +10')
    elif a=='hours':
        times=p['hours']
        check(isinstance(times,list) and len(times)==2 and all(type(v)==int and 0<=v<1440 for v in times) and times[0]!=times[1],'开门与打烊时间不能相同')
        s.update(hours=times,last='营业时间已更新')
        if now-s['started']>=(times[1]-times[0])%1440:settle(me,s)
    elif a=='close':
        settle(me,s)
    elif a=='open':
        check(s['closed'],'店铺已营业')
        keep={k:s[k] for k in ['stock','price','shelf','streak']}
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
        me['cash']+=w['pay']
        me['earned']+=w['pay']
        s['profit']-=w['pay']
        s['wage']+=w['pay']
        s['last']+=' · 工钱 −'+str(w['pay'])
        if visitor(s)['n']==12:
            finish(w,True)
    elif w:
        finish(w,True)
    if visitor(s)['n']==12:
        for x in active:
            if x in jobs and x['role'] in ('收银','宣传'):finish(x,False)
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
    previous=ROOT/'boutique-v06.sqlite'
    if not previous.exists():previous=ROOT/'boutique-v05.sqlite'
    if not previous.exists():previous=ROOT/'boutique-v04.sqlite'
    if not previous.exists():previous=ROOT/'boutique-v03.sqlite'
    if not previous.exists():previous=ROOT/'save.sqlite'
    if DB==str(DEFAULT_DB) and not DEFAULT_DB.exists() and previous.exists():
        with closing(sqlite3.connect(previous)) as old, closing(sqlite3.connect(DEFAULT_DB)) as new:
            old.backup(new)
    with closing(sqlite3.connect(DB)) as db, db:
        db.execute('create table if not exists state(data text)')
        db.execute('create table if not exists receipts(actor text,id text,body text,primary key(actor,id))')
        if not db.execute('select count(*) from state').fetchone()[0]:
            db.execute('insert into state values(?)',(json.dumps(dict(users={},jobs=[])),))
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--host',default='127.0.0.1')
    parser.add_argument('--port',type=int,default=8770)
    opt=parser.parse_args()
    init()
    os.chdir(ROOT/'public')
    print(f'http://{opt.host}:{opt.port}',flush=True)
    ThreadingHTTPServer((opt.host,opt.port),Handler).serve_forever()
