"""Physical tasks for the trusted local server. Coordinates are in metres."""
import math,uuid,floor,re

BASE=[68,88,118,142,168,208]

def require(ok,message,code=None):
    if not ok:raise floor.GameError(message,code)

def init(s):
    s.setdefault('expanded',False)
    s.setdefault('designs',[None]*floor.BASE_COUNT)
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

def service_layout(s):
    level=s.get('currentFloor',1)
    return s['layout'] if level==1 else s.get('floorLayouts',{}).get(str(level),[])

def point(s,action,i=0):
    end=10.5 if s.get('scale',0)>=2 else (7.5 if s['expanded'] else 4.5)
    if action=='pickup':return [(-4.85,-2.52)]
    if action=='整理':return [(2.12,-2.12)]
    if action in ('宣传','expand','return','poster'):return [(0,end-.25)]
    if action in ('design','reproduce'):return [(3.15,3.32)]
    if action in ('裁剪','receive','place','stitch'):return [(-3.65,-2.5)]
    if action in ('unseal','补货','label'):return [a[1:3] for a in s['layout'] if floor.sku(a)==i]
    if action=='self_checkout':return [a[1:3] for a in s['layout'] if a[0]==8] or [(.68,-2.5)]
    if action=='gacha':return [a[1:3] for a in s['layout'] if a[0]==9] or [(0,0)]
    if action=='photo':return [a[1:3] for a in s['layout'] if a[0]==11] or [(0,0)]
    if action=='serve_tea':return [a[1:3] for a in service_layout(s) if a[0]==12] or [(.68,-2.5)]
    if action=='service_desk':return [(.68,-2.5)]+[a[1:3] for a in s['layout'] if a[0]==12]
    if action=='推销':return [(0,0)]+[a[1:3] for a in s['layout'] if floor.sku(a)>=0]
    return [(.68,-2.5)]

def repair(s,p,job,now):
    action=p['action']
    require(now>=s['clientAt'],'客人正在走向服务台')
    r=s.get('repair')
    if action=='receive':
        require(not r,'这位顾客已经交代过需求')
        s['repair']=dict(stage='place',job=job)
        return False
    require(r and r['stage']==action and r['job']==job,'请按顾客交接顺序操作')
    if action=='place':r['stage']='stitch'
    elif action=='stitch':
        ch1=s.get('ch1') or {}
        need_kind=1 if (ch1.get('choice')=='a' and ch1.get('result')=='pending' and s.get('day')==ch1.get('promiseDay')) else (s['day']+s['cut'])%4
        require(p['kind']==need_kind,'请再听听客人的需求')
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
    radius=3.6 if a=='推销' else 2.2 if a in ('poster','self_checkout','gacha','photo','serve_tea','service_desk') else 1.55 if a=='pickup' else 1.42
    require(any(math.hypot(x-X,z-Z)<=radius for X,Z in loc),'请走到对应工位再操作')

def cargo(s,p,job):
    a=p['action']
    c=s['cargo']
    if a=='return':
        require(c and c['job']==job,'没有待归还的箱子')
        s['stock'][c['i']]+=c['left']
        s.update(cargo=None,last='余货已退仓')
        return False
    i=p['i']
    require(floor.allowed(s,i),'请选择货品')
    if a=='pickup':
        require(not c,'已有货箱在搬运','E_IN_TRANSIT')
        require(s['stock'][i]>0,'仓库无货，请先订货补仓','E_OUT_OF_STOCK')
        space=floor.capacity(s,i)-s['shelf'][i]
        require(space>0,'货架已满，请先售出或增加货架','E_SHELF_CAPACITY')
        n=min(3,s['stock'][i],space)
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
    require(s['shelf'][i]<floor.capacity(s,i),'货架已满','E_SHELF_CAPACITY')
    count=c['left'] if p['gesture']=='bulk' else 1
    require(s['shelf'][i]+count<=floor.capacity(s,i),'货架容量不足','E_SHELF_CAPACITY')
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
    require(n==p['n'] and s['arrivals'][n]+24<=now,'队首已变化，请重新扫码')
    reserved=g.get('reservedOnly',False)
    lines=[[j,s['offers'][str(n)]['price'] if reserved else s['price'][j]] for j in g['basket']]
    t=s['ticket']
    if t and (t['token'],t['n'],t['job'],t['day'])==(p.get('token'),n,job,s['day']) and t['lines']!=lines:
        s['ticket']=None
        raise floor.GameError('商品售价已变动，当前结账票据已失效，请重新扫码','E_PRICE_EXPIRED')
    if not reserved and s['shelf'][i]<=0:
        raise floor.GameError('货架缺货，请先补货','E_OUT_OF_STOCK')
    require(g['ok'] and p['value']==s['price'][i],'请核对售价、库存与顾客预算')
    def current():
        return t and (t['token'],t['n'],t['job'],t['day'],t['lines'])==(p.get('token'),n,job,s['day'],lines) and t['expires']>=now
    if p['action']=='scan':
        slot=p.get('slot')
        require(type(slot)==int and 0<=slot<len(lines) and p.get('gesture')=='barcode' and p.get('sku')==lines[slot][0],'条码与清单不符')
        if slot==0:
            require(not p.get('token'),'请从首件开始')
            add_on=0 if reserved else s.get('offers',{}).get(str(n),{}).get('price',0)
            t=s['ticket']=dict(token=uuid.uuid4().hex,n=n,job=job,lines=lines,scanned=0,packed=0,reservedOnly=reserved,addOn=add_on,value=add_on,day=s['day'],method=['qr','cash','pos'][n%3])
        else:require(current() and t['scanned']==slot,'扫码顺序错误')
        if p.get('batch') is True:
            added=sum(item[1] for item in lines[slot:])
            t.update(scanned=len(lines),expires=now+150,value=round(t['value']+added,1))
        else:
            t.update(scanned=slot+1,expires=now+150,value=round(t['value']+lines[slot][1],1))
        t['tender']=(int(t['value']//100)+1)*100 if t['method']=='cash' else 0
        return
    require(current() and t['scanned']==len(lines),'请逐件扫码后装袋')
    change=round(t['tender']-t['value'],1) if t['method']=='cash' else 0
    require(p.get('method')==t['method'] and type(p.get('amount')) in (int,float) and p['amount']==t['value']
        and type(p.get('change')) in (int,float) and p['change']==change,'收款方式、金额或找零错误')
    if p['action']=='pack':
        slot=t['packed']
        require(slot<len(lines) and p.get('slot')==slot and p.get('sku')==lines[slot][0] and p.get('gesture')=='insert','请逐件放入纸袋')
        t.update(packed=len(lines) if p.get('batch') is True else slot+1,expires=now+150)
        return
    require(t['packed']==len(lines) and p.get('gesture')=='bag','全部装袋后才能交给顾客')
    s['ticket']=None
    return t['value']

def checked_name(name):
    require(isinstance(name,str) and name.strip() and re.fullmatch('[一-鿿A-Za-z0-9 ·_-]{1,12}',name),'请输入 1–12 字的款名')
    return name.strip()

def save_design(s,p):
    i=p['i']
    require(type(i)==int and i in range(floor.BASE_COUNT),'无效款式')
    spec=p['design']
    for key,limit in [('pattern',4),('length',3),('trim',3),('sleeve',3)]:
        require(type(spec[key])==int and spec[key] in range(limit),'无效版型')
    color=spec['color']
    require(isinstance(color,str) and len(color)==7 and color[0]=='#' and all(c in '0123456789abcdefABCDEF' for c in color[1:]),'无效面料')
    require(p.get('gesture')=='sew','请完成缝制')
    item={k:spec[k] for k in ('pattern','length','trim','sleeve','color')}
    motif=spec.get('motif','')
    require(isinstance(motif,str) and len(motif)<=2600 and (not motif or all(re.fullmatch('[0-4][0-2](?:[0-9a-f]{4})+',v) for v in motif.split('.'))),'图案格式不正确')
    require(len(s['price'])<70,'原创款目录已满')
    item.update(kind=i,motif=motif,name=checked_name(p.get('name') or '原创 '+str(len(s['price'])-floor.BASE_COUNT+1)))
    s['designs'].append(item)
    s['price'].append(BASE[i])
    s['stock'].append(10)
    s['shelf'].append(0)
    if 'ledgerIn' in s:s['ledgerIn'].append(10)
    if 'ledgerSold' in s:s['ledgerSold'].append(0)
    s['last']='★ '+item['name']+' · 版型已保存，入库 10 件'
