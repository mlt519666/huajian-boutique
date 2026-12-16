"""Shared layout and service clock for local stores."""
from math import isfinite

def sku(a):
    return a[4] if len(a)==5 else a[0] if a[0]<3 else -1

def capacity(s,i):
    return 6*sum(sku(a)==i for a in s['layout'])

def allowed(s,i):
    return type(i)==int and 0<=i<len(s['price']) and (i>=3 or i in s['suppliers'])

def default_layout():
    return [[0,-3,1,0]]

def validate(items,expanded=False):
    extra=3 if expanded else 0
    if not isinstance(items,list) or not 1<=len(items)<=14+2*extra:
        raise ValueError('家具数量超出该店面积限制')
    bounds=[]
    for item in items:
        if not isinstance(item,list) or len(item) not in (4,5):
            raise ValueError('无效家具')
        k,x,z,r=item[:4]
        if any(type(n) not in (float,int) or not isfinite(n) or n*2!=int(n*2) for n in item):
            raise ValueError('请对齐半米网格')
        if type(k)!=int or k not in range(6) or type(r)!=int or r not in range(4):
            raise ValueError('无效款式')
        w,h=(.4,.4) if k==4 else (1,.4)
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
    # Reachable shopping positions at 0.25 m resolution, with body radius.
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
        if k<=3 and not any((int(4*x)+a,int(4*z)+b) in seen for a,b in
                           ([(3,0),(-3,0)] if r%2 else [(0,3),(0,-3)])):
            raise ValueError('请给每个货架至少留一侧选购空间')

def init_store(s,now):
    s.setdefault('hours',[600,1140])
    s.setdefault('started',now)
    s.setdefault('closed',False)
    s.setdefault('wage',0)
    s.setdefault('clientAt',now+6)
    s.setdefault('repair',None)
    s.setdefault('layout',default_layout())
    s.setdefault('theme',0)
    s.setdefault('revision',0)
    n=s['sold']+s['lost']
    s.setdefault('arrivals',[now+7*(k-n)-24 for k in range(n+4)])
    s.setdefault('peak',0)
    s.setdefault('depart',[])

def rush(s,now):
    if s['peak']:raise ValueError('每天一次，请下个营业日再开启')
    s['peak']=now
    s['arrivals'].extend([now+20]*6)
    for k in range(s['sold']+s['lost'],len(s['arrivals'])):
        s['arrivals'][k]=min(s['arrivals'][k],now+2*(k-s['sold']-s['lost']))
    s['last']='高峰开始 · 排队超过 35 秒的顾客会离开'

def depart(s,now,sold):
    n=s['sold']+s['lost']
    s['arrivals'].append(max(now,s['arrivals'][-1]+(2 if s['peak'] else 7)))
    s['depart']=[e for e in s['depart'] if e[1]>now-9]+[[n,now,sold]]

def tick(s,now):
    init_store(s,now)
    while s['peak']:
        n=s['sold']+s['lost']
        if max(s['peak'],s['arrivals'][n]+24)+35>now:break
        depart(s,now,False)
        s['lost']+=1
        s['last']='顾客等太久，去了邻店'
