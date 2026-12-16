"""Physical tasks for the trusted local server. Coordinates are in metres."""
import math,uuid

def require(ok,message):
    if not ok:raise ValueError(message)

def init(s):
    s.setdefault('expanded',False)
    s.setdefault('designs',[None,None,None])
    s.setdefault('cargo',None)
    s.setdefault('ticket',None)

def release(s,job):
    if s.get('repair') and s['repair']['job']==job:s['repair']=None
    c=s.get('cargo')
    if c and c['job']==job:
        s['stock'][c['i']]+=c['left']
        s['cargo']=None
    t=s.get('ticket')
    if t and t['job']==job:s['ticket']=None

def point(s,action,i=0):
    end=7.5 if s['expanded'] else 4.5
    if action=='pickup':return [(-1.07,end-.94)]
    if action in ('宣传','expand','buy','return'):return [(0,end-.25)]
    if action in ('design','裁剪','talk','receive','place','stitch'):return [(-3.65,-2.5)]
    if action in ('unseal','补货'):return [(x,z) for k,x,z,r in s['layout'] if k==i]
    return [(.68,-2.5)]

def repair(s,p,job,now):
    action=p['action']
    require(not s['cut'],'今天的改衣已经完成')
    require(now>=s['clientAt'],'客人正在走向服务台')
    r=s.get('repair')
    if action=='talk':
        require(not r,'这位顾客已经交代过需求')
        s['repair']=dict(stage='receive',job=job)
        return False
    require(r and r['stage']==action and r['job']==job,'请按顾客交接顺序操作')
    if action=='receive':r['stage']='place'
    elif action=='place':r['stage']='stitch'
    elif action=='stitch':
        require(p['kind']==s['day']%4,'请再听听客人的需求')
        r.update(stage='裁剪',ready=now+2.6)
    else:
        require(now>=r['ready'],'机缝尚未完成')
        s['repair']=None
        return True
    return False

def near(s,p):
    a=p['action']
    x,z=p['pos']
    loc=point(s,a,p.get('i'))
    require(any(math.hypot(x-X,z-Z)<=1.42 for X,Z in loc),'请走到对应工位再操作')

def cargo(s,p,job):
    a=p['action']
    c=s['cargo']
    if a=='return':
        require(c and c['job']==job,'没有待归还的箱子')
        s['stock'][c['i']]+=c['left']
        s.update(cargo=None,last='余货已退仓')
        return False
    i=p['i']
    require(type(i)==int and i in range(3),'请选择货品')
    if a=='pickup':
        require(not c,'已有货箱在搬运')
        n=min(3,s['stock'][i],6-s['shelf'][i])
        require(n>0,'货架已满或仓库无货')
        s['stock'][i]-=n
        s['cargo']=dict(i=i,left=n,opened=False,job=job,id=uuid.uuid4().hex)
        s['last']='已领箱，搬到对应衣架上货'
        return False
    require(c and (c['id'],c['job'],c['i'])==(p.get('box'),job,i),'货箱或款式不匹配')
    if a=='unseal':
        require(not c['opened'] and p.get('gesture')=='cut','沿封条划开纸箱')
        c['opened']=True
        s['last']='封条已拆，请逐件挂上衣架'
        return False
    require(c['left']==p.get('left') and (p.get('gesture') in ('swipe','bulk') or (c['opened'] and p.get('gesture')=='hang')),'请按顺序逐件上架')
    require(s['shelf'][i]<6,'货架已满')
    count=c['left'] if p['gesture']=='bulk' else 1
    require(s['shelf'][i]+count<=6,'货架容量不足')
    s['shelf'][i]+=count
    c['left']-=count
    s['last']=f"已上架一件，箱内剩余 {c['left']} 件"
    if not c['left']:
        s.update(cargo=None,last='整箱上架完成')
        return True
    return False

def checkout(s,g,p,job,now):
    n=g['n']
    i=g['i']
    require(n<12 and n==p['n'] and s['arrivals'][n]+24<=now,'队首已变化，请重新扫码')
    require(g['ok'] and p['value']==s['price'][i],'请核对售价、库存与顾客预算')
    if p['action']=='scan':
        require(p.get('gesture')=='barcode','请扫描吊牌')
        s['ticket']=dict(token=uuid.uuid4().hex,n=n,job=job,value=p['value'],day=s['day'],expires=now+150,method=['qr','cash','pos'][n%3],tender=((p['value']//100+1)*100 if n%3==1 else 0))
        return
    t=s['ticket']
    require(t and (t['token'],t['n'],t['job'],t['day'],t['value'])==
        (p.get('token'),n,job,s['day'],p['value']) and t['expires']>=now and p.get('gesture')=='bag','请重新扫码、装袋')
    change=t['tender']-t['value'] if t['method']=='cash' else 0
    require(p.get('method')==t['method'] and type(p.get('amount')) is int and p['amount']==t['value']
        and type(p.get('change')) is int and p['change']==change,'收款方式、金额或找零错误')
    s['ticket']=None

def save_design(s,p):
    i=p['i']
    require(type(i)==int and i in range(3),'无效款式')
    spec=p['design']
    for key,limit in [('pattern',4),('length',3),('trim',3),('sleeve',3)]:
        require(type(spec[key])==int and spec[key] in range(limit),'无效版型')
    color=spec['color']
    require(isinstance(color,str) and len(color)==7 and color[0]=='#' and all(c in '0123456789abcdefABCDEF' for c in color[1:]),'无效面料')
    require(p.get('gesture')=='sew','请完成缝制')
    s['designs'][i]={k:spec[k] for k in ('pattern','length','trim','sleeve','color')}
    motif=spec.get('motif')
    if motif is not None:
        require(isinstance(motif,list) and len(motif)==12 and all(type(row)==int and 0<=row<4096 for row in motif),'图案格式不正确')
        s['designs'][i]['motif']=motif
    s['last']='新款已应用到本店对应货架与试穿服装'
