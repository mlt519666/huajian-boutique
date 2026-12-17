// Room state is committed atomically by the caller only when this function succeeds.
const base=[68,88,118],cost=[34,46,60],roles=['收银','补货','裁剪','宣传','设计','整理']
const id=()=>crypto.randomUUID()
function check(ok,msg='操作已失效，请重新操作'){if(!ok)throw Error(msg)}
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
function shop(now,day=1,old={}){
 return {price:[...base],setup:false,stock:[0,0,0],shelf:[3,0,0],expanded:false,theme:0,revision:0,designs:[null,null,null],layout:[[0,-3,1,0]],suppliers:[0],owned:[1,0,0,0],orders:[],reviews:0,level:1,streak:0,last:'欢迎来到花间衣铺',...old,
 started:now,closed:false,hours:old.hours||[600,1140],wage:0,day,sales:0,profit:0,sold:0,lost:0,cut:0,trials:{},posted:false,boost:0,cargo:null,ticket:null,repair:null,clientAt:now+6,depart:[],peak:0,arrivals:Array.from({length:4},(_,i)=>now+i*7-24)}
}
const sku=a=>a[4]??(a[0]<3?a[0]:-1)
const capacity=(s,i)=>6*s.layout.filter(a=>sku(a)===i).length
const allowed=(s,i)=>int(i,0,s.price.length-1)&&(i>=3||s.suppliers.includes(i))
const validName=v=>typeof v==='string'&&/^[一-鿿A-Za-z0-9 ·_-]{1,12}$/.test(v)&&v.trim().length>0
const validInk=m=>typeof m==='string'&&m.length<=2600&&(!m||m.split('.').every(row=>/^[0-4][0-2](?:[0-9a-f]{4})+$/.test(row)))
const money=v=>Math.round(v*10)/10
function restore(s,i){
 const reserved=s.cargo?.i===i?s.cargo.left:0
 if(s.shelf[i]+reserved<capacity(s,i))s.shelf[i]++
 else s.stock[i]++
}
function tryOn(s,now,closing=false){
 if(!s.setup||s.closed)return
 for(const [key,t] of Object.entries(s.trials)){
 if(t.state==='back'||t.state==='tidied'||t.state==='none')continue
 if(closing||(!t.leave&&now>=t.at+24)){
 restore(s,t.i);t.state='back'
 }else if(now>=t.at+17)t.state=t.leave?'left':'returning'
 }
 if(closing)return
 for(let k=s.sold+s.lost;k<s.arrivals.length;k++){
 const at=s.arrivals[k],age=now-at
 if(k%4<2||s.trials[k]||age<7)continue
 const g=visitor(s),pool=[...new Set(s.layout.map(sku).filter(i=>i>=0))]
 const i=pool.slice().sort((a,b)=>s.shelf[b]-s.shelf[a]).find(j=>s.shelf[j]>Math.max(1,g.basket.filter(v=>v===j).length))
 if(i===undefined){s.trials[k]={state:'none'};continue}
 const leave=k%4===2
 if(!leave&&age>=24){s.trials[k]={state:'back',i,at,leave};continue}
 s.shelf[i]--
 s.trials[k]={i,at,leave,state:age<17?'trying':leave?'left':'returning'}
 }
}
function visitor(s){
 const all=[...new Set(s.layout.map(sku).filter(i=>i>=0))]
 const n=s.sold+s.lost,first=(n+s.day-1)%all.length
 let i=all.slice(first).concat(all.slice(0,first)).find(j=>s.shelf[j]>0)??all[first],budget=base[s.designs[i]?.kind??i]+[6,0,-8,12,-4,8,0,-6,16,0,4,-2][n%12]+s.boost
 const basket=[i],limit=n%6===4?3:n%3===1?2:1
 for(let offset=1;offset<=all.length*limit&&basket.length<limit;offset++){
 const j=all[(all.indexOf(i)+offset)%all.length]
 if(s.shelf[j]>basket.filter(k=>k===j).length&&s.price[j]<=base[s.designs[j]?.kind??j]+s.boost)basket.push(j)
 }
 return {i,n,budget,basket,ok:s.price[i]<=budget&&s.shelf[i]>0,measure:[68,72,76][s.day%3]}
}
function layout(items,extra,s){
 check(Array.isArray(items)&&int(items.length,1,14+extra*2))
 const bounds=[]
 for(let a of items){
 check(Array.isArray(a)&&[4,5].includes(a.length)&&a.every(n=>Number.isFinite(n)&&Number.isInteger(n*2)))
 let [k,x,z,r]=a
 check(a.length===4||k<=3&&allowed(s,a[4]))
 if(k<3)check(allowed(s,sku(a)),'请先签约该供货商')
 check(!(Math.abs(x+1.07)<(r%2||k===4?.95:1.55)&&Math.abs(z-3.56-extra)<(r%2&&k!==4?1.5:.9)),'请留出收货区')
 check(int(k,0,5)&&int(r,0,3))
 let w=k===4||r%2?.4:1,h=k===4||!(r%2)?.4:1
 check(!(x+w>2.38&&z+h>2.1&&z-h<4.7),'请保留原创设计台前的操作位置')
 check(Math.abs(x)+w<=5.1&&Math.abs(x)-w>=1&&z-h>=-2.55&&z+h<=4.6+extra,'请保留主通道和工位')
 check(!bounds.some(([X,Z,W,H])=>Math.abs(x-X)<w+W+.18&&Math.abs(z-Z)<h+H+.18),'家具间距不足')
 bounds.push([x,z,w,h])
 }
 check(items.some(a=>sku(a)>=0),'请至少陈列一款服装')
 for(let i=0;i<4;i++)check(items.filter(a=>Math.max(0,a[0]-2)===i).length<=s.owned[i],'请先购买对应家具')
 const open=[[0,0]],seen=new Set([0])
 for(let [x,z] of open)for(let [a,b] of [[x+1,z],[x-1,z],[x,z+1],[x,z-1]]){
 let key=a*100+b
 if(a/4>4.08&&b/4>1.94&&b/4<4.69||seen.has(key)||Math.abs(a)>20||b< -10||b>17+extra*4||bounds.some(([X,Z,W,H])=>Math.abs(a/4-X)<W+.25&&Math.abs(b/4-Z)<H+.25))continue
 open.push([a,b]);seen.add(key)
 }
 for(let [k,x,z,r] of items)if(k<=3)check([1,-1].some(a=>seen.has(400*x+4*z+a*(r%2?300:3))),'请给货架保留选购空间')
}
export function play(world,u,p,now,live,pose){
 const {users,jobs}=world
 if(!users[u]){
 const n=Object.keys(users).length
 check(n<16,'本试玩房间已满，请另开房间')
 users[u]={name:n?'春日衣铺 '+(n+1):'花间衣铺',cash:880,shops:[shop(now)],at:0,earned:0}
 }
 const me=users[u],place=x=>users[x.owner].shops[x.at],mine=()=>jobs.find(j=>j.worker===u)
 const local=()=>mine()?place(mine()):me.shops[me.at]
 function finish(j,paid=false){
 let s=place(j)
 if(s.cargo?.job===j.id){s.stock[s.cargo.i]+=s.cargo.left;s.cargo=null}
 if(s.repair?.job===j.id)s.repair=null
 if(s.ticket?.job===j.id)s.ticket=null
 if(paid&&!j.shift){
 users[j.worker].cash+=j.pay;users[j.worker].earned+=j.pay;s.profit-=j.pay;s.wage+=j.pay;s.last+=' · 工钱 −'+j.pay
 }else{users[j.owner].cash+=j.left;s.last='委托结束 · 退回 '+j.left}
 jobs.splice(jobs.indexOf(j),1)
 }
 function depart(s,paid){
 const n=visitor(s).n
 const gap=s.peak?2:7
 s.arrivals.push(Math.max(now,s.arrivals.at(-1)+gap))
 s.ticket=null
 s.depart=s.depart.filter(e=>e[1]>now-9);s.depart.push([n,now,paid])
 if(paid)s.sold++;else s.lost++
 }
 function settle(account,t){
 if(t.closed)return
 tryOn(t,now,true)
 for(let j of [...jobs])if(place(j)===t)finish(j)
 if(t.cargo)t.stock[t.cargo.i]+=t.cargo.left
 account.cash-=80
 let net=t.profit-80
 t.streak=net<0?t.streak+1:0
 const reset=t.streak>=3
 if(reset){t.price=t.price.map((_,i)=>base[t.designs[i]?.kind??i]);t.streak=0}
 t.bill={day:t.day,sold:t.sold,lost:t.lost,sales:t.sales,cost:t.sales-t.profit-t.wage,wage:t.wage,rent:80,net,reset}
 Object.assign(t,{closed:true,cargo:null,repair:null,ticket:null,peak:0,last:'今日已打烊'})
 }
 const duration=t=>(t.hours[1]-t.hours[0]+1440)%1440
 for(const account of Object.values(users))for(const t of account.shops){
 t.orders=t.orders.filter(q=>{if(now<q.at)return true;t.stock[q.i]+=q.qty;t.last='新货已送到收货区';return false})
 if(!t.setup){t.started=now;continue}
 if(!t.closed&&now-t.started>=duration(t)){
 while(t.peak&&Math.max(t.peak,t.arrivals[visitor(t).n]+24)+35<=t.started+duration(t))depart(t,false)
 settle(account,t)
 }}
 for(let j of [...jobs])if(j.until<=now)finish(j)
 let s=local()
 tryOn(s,now)
 while(s.peak&&Math.max(s.peak,s.arrivals[visitor(s).n]+24)+35<=now){depart(s,false);s.last='顾客等待过久离店'}
 const visible=({id,role,at,until,pay,shift,left,owner,worker})=>({id,role,at,until,pay,shift,left,name:users[owner].name,taken:!!worker})
 function view(){
 const w=mine(),o=w?.owner||u,at=w?.at??me.at,t=local(),room=users[o].name+'-'+at
 const team=jobs.filter(j=>place(j)===t)
 if(pose?.room===room&&pose.pos.every(n=>Number.isFinite(n)&&Math.abs(n)<100))live.set(u,{...pose,ts:now})
 const peers=[]
 for(const [m,role] of [[o,'店长'],...team.map(j=>[j.worker,j.role])]){
 let other=live.get(m)
 if(m!==u&&other?.room===room&&now-other.ts<4)peers.push({role,pos:other.pos})
 }
 return {name:me.name,cash:me.cash,earned:me.earned,at:me.at,count:me.shops.length,work:w?visible(w):null,own:!w&&team.length?visible(team[0]):null,team:team.map(visible),hall:jobs.filter(j=>j.owner!==u&&!j.worker).map(visible),shop:t,guest:visitor(t),room,peers,now}
 }
 if(!p)return view()
 const a=p.action,w=mine()
 if(a==='accept'||a==='match'){
 check(local().setup)
 let j=jobs.find(j=>!j.worker&&j.owner!==u&&(a==='accept'?p.job===j.id:([j.role,'不限'].includes(p.role)&&p.minPay<=j.pay&&(!j.shift||p.long))))
 check(!w&&j&&!local().cargo,'没有合适工作或有货物在途')
 j.worker=u;j.until=now+(j.shift?600:180);return view()
 }
 if(a==='cancel'||a==='leave'){
 let j=jobs.find(j=>j.id===p.job)
 check(j&&(a==='leave'?w===j:j.owner===u&&!j.worker));finish(j);return view()
 }
 s=local()
 let job=w?.id||null
 check(!s.closed||['hours','open','switch','branch','layout'].includes(a),'已打烊，请先开门')
 check(p.day===s.day&&p.job===job&&p.at===me.at)
 const g=visitor(s),i=g.i,n=g.n,j=p.i,extra=s.expanded?3:0,active=jobs.filter(q=>place(q)===s)
 let role=({reproduce:'设计',design:'设计',pickup:'补货',unseal:'补货',return:'补货',scan:'收银',pack:'收银',receive:'裁剪',place:'裁剪',stitch:'裁剪'})[a]||a
 check(w?w.role===role:!active.some(q=>q.role===role),'岗位已委托或权限不足')
 const c=s.cargo
 if(c&&c.job===job)check(['return','unseal','补货','close'].includes(a),'请先完成搬运')
 const near=(x,z)=>Math.hypot(p.pos[0]-x,p.pos[1]-z)<=1.42
 if(a==='pickup')check(near(-1.07,3.56+extra))
 if(['return','expand','宣传'].includes(a))check(near(0,4.25+extra))
 if(['收银','scan','pack','buy','skip','price'].includes(a))check(near(.68,-2.5))
 if(role==='裁剪')check(near(-3.65,-2.5))
 if(a==='design'||a==='reproduce')check(near(3.15,3.32),'请到进门右侧的原创设计台')
 const debit=v=>{check(me.cash>=v,'余额不足');me.cash-=v}
 const owner=users[w?.owner||u]
 check(s.setup||a==='setup','请先布置新店')
 const cashier=active.find(v=>v.role==='收银')
 if(a==='整理'){
 const item=s.trials[p.id]
 check(int(p.id,0,s.arrivals.length-1)&&item?.state==='left'&&p.i===item.i&&p.gesture==='sort'&&near(2.12,-2.12),'请在试衣间旁整理待收衣物')
 restore(s,item.i);item.state='tidied';s.last='试衣间整理完成 · 衣物已归位'
 }else if(a==='setup'){
 check(!s.setup&&int(j,0,1)&&[-3,3].includes(p.x)&&[1,-1.5].includes(p.z)&&int(p.r,0,3)&&int(p.theme,0,2))
 const shelf=[0,0,0];shelf[j]=3
 Object.assign(s,shop(now,s.day,{...s,setup:true,theme:p.theme,shelf,suppliers:[j],layout:[[j,p.x,p.z,p.r]],last:'新店开张'}))
 }else if(a==='supplier'){
 check(int(j,0,2)&&!s.suppliers.includes(j)&&s.level>=(j===2?3:2),'等级不足或已签约')
 debit(j===2?180:90);s.suppliers.push(j);s.last='签约成功，可以订货'
 }else if(a==='fixture'){
 check(int(j,0,3)&&s.level>=[1,2,1,2][j],'店铺等级不足')
 debit([65,140,25,55][j]);s.owned[j]++;s.last='家具已入库 · 在装修中摆放'
 }else if(a==='post'){
 check(roles.includes(p.role)&&active.length<3&&!active.some(j=>j.role===p.role)&&int(p.pay,5,60),'岗位或工钱不可用')
 if(p.role==='收银')check(g.ok,'请先满足顾客预算和库存')
 if(p.role==='补货')check(!c&&s.stock.some((v,k)=>v&&s.shelf[k]<capacity(s,k)))
 if(p.role==='整理')check(Object.values(s.trials).some(t=>t.state==='left'),'暂无待整理衣物')
 if(p.role==='裁剪')check(!s.repair)
 if(p.role==='宣传')check(!s.posted)
 const shift=!!p.shift&&p.role==='收银',left=p.pay*(shift?12:1)
 debit(left);jobs.push({owner:u,worker:null,role:p.role,id:id(),at:me.at,until:now+300,shift,pay:p.pay,left});s.last='已托管 '+left+' 金币'
 }else if(a==='layout'){
 check(!c&&int(p.theme,0,2)&&s.revision===p.revision)
 layout(p.items,extra,s);s.layout=p.items
 s.shelf.forEach((qty,i)=>{const v=Math.max(0,qty-capacity(s,i));s.stock[i]+=v;s.shelf[i]-=v})
 s.ticket=null;s.theme=p.theme;s.revision++;s.last='布局已保存'
 }else if(a==='rush'){
 check(!s.peak);s.peak=now
 while(s.arrivals.length<n+10)s.arrivals.push(now+20)
 for(let k=n;k<s.arrivals.length;k++)s.arrivals[k]=Math.min(s.arrivals[k],now+(k-n)*2)
 s.last='高峰开始 · 排队耐心 35 秒'
 }else if(a==='expand'){
 check(!s.expanded&&!c&&p.gesture==='build');debit(360);s.expanded=true;s.revision++;s.last='新店面已开放'
 }else if(a==='label'){
 check(!w&&allowed(s,j)&&s.layout.some(x=>sku(x)===j&&near(x[1],x[2])),'请靠近对应价签')
 check(!cashier&&Number.isFinite(p.value)&&money(p.value)===p.value&&p.value>=1&&p.value<=999,'请检查金额或收银委托')
 if(j>=3){check(validName(p.name),'请输入 1–12 字的款名');s.designs[j].name=p.name.trim()}
 s.price[j]=p.value;s.ticket=null;s.last='价签已更新'
 }else if(a==='reproduce'){
 check(int(j,3,s.designs.length-1)&&p.gesture==='sew')
 s.stock[j]+=10;s.last='★ '+s.designs[j].name+' · 复产 10 件'
 }else if(a==='design'){
 let q=p.design
 check(int(j,0,2)&&p.gesture==='sew'&&typeof q.color==='string'&&/^#[0-9a-f]{6}$/i.test(q.color)&&int(q.pattern,0,3)&&[q.sleeve,q.length,q.trim].every(v=>int(v,0,2))&&validInk(q.motif))
 const spec={kind:j,color:q.color,pattern:q.pattern,sleeve:q.sleeve,length:q.length,trim:q.trim,motif:q.motif}
 check(s.price.length<67,'原创款目录已满')
 const name=p.name||'原创 '+(s.price.length-2)
 check(validName(name),'请输入 1–12 字的款名')
 s.designs.push({...spec,name:name.trim()});s.price.push(base[j]);s.shelf.push(0);s.stock.push(10)
 s.last='★ '+name+' · 版型已保存，入库 10 件'
 }else if(a==='buy'||a==='price'){
 check(allowed(s,j),'请先签约供应商')
 if(a==='buy'){
 check(j<3&&int(p.qty,1,30),'原创款仅限店内制作，订货范围 1–30 件')
 debit(p.qty*cost[j]);s.orders.push({i:j,qty:p.qty,at:now+8});s.last='订货成功 · 8 秒后到店'
 }else{check((!cashier||cashier.shift)&&Number.isFinite(p.value)&&p.value>=1&&p.value<=999&&money(p.value)===p.value,'售价 1–999 元，精确到角');s.price[j]=p.value;s.last='已改价'}
 }else if(role==='补货'){
 if(a==='return'){check(c&&c.job===job);s.stock[c.i]+=c.left;s.cargo=null;return view()}
 check(allowed(s,j))
 if(a==='pickup'){
 let left=Math.min(3,s.stock[j],capacity(s,j)-s.shelf[j]);check(!c&&left>0,'已满或无库存')
 s.stock[j]-=left;s.cargo={id:id(),left,opened:false,i:j,job};s.last='已抱起货箱';return view()
 }
 check(c&&c.id===p.box&&c.job===job&&c.i===j&&s.layout.some(a=>sku(a)===j&&near(a[1],a[2])))
 if(a==='unseal'){check(!c.opened&&p.gesture==='cut');c.opened=true;return view()}
 const count=p.gesture==='bulk'?c.left:1
 check((['swipe','bulk'].includes(p.gesture)||c.opened&&p.gesture==='hang')&&c.left===p.left&&s.shelf[j]+count<=capacity(s,j))
 s.shelf[j]+=count;c.left-=count;if(c.left)return view();s.cargo=null;s.last='本箱上架完成'
 }else if(['scan','pack','收银','skip'].includes(a)){
 check(p.n===n&&s.arrivals[n]+24<=now,'顾客还未到达或已离开')
 if(a==='skip'){check(!cashier||cashier.shift&&cashier.worker&&!g.ok);depart(s,false)}
 else{
 check(g.ok&&p.value===s.price[i],'价格或库存发生变化')
 const lines=g.basket.map(k=>[k,s.price[k]])
 let t=s.ticket
 const current=()=>t&&t.n===n&&t.day===s.day&&t.token===p.token&&t.job===job&&now<=t.expires&&JSON.stringify(t.lines)===JSON.stringify(lines)
 if(a==='scan'){
 check(p.gesture==='barcode'&&int(p.slot,0,lines.length-1)&&p.sku===lines[p.slot][0],'条码与清单不符')
 if(p.slot===0){
 check(!p.token)
 t=s.ticket={token:id(),n,job,lines,scanned:0,packed:0,value:0,day:s.day,method:['qr','cash','pos'][n%3]}
 }else check(current()&&t.scanned===p.slot,'请重新核对扫码顺序')
 t.scanned++;t.value=money(t.value+lines[p.slot][1]);t.expires=now+150
 t.tender=t.method==='cash'?(Math.floor(t.value/100)+1)*100:0
 return view()
 }
 check(current()&&t.scanned===lines.length,'请逐件扫码后装袋')
 check(p.method===t.method&&p.amount===t.value&&p.change===(t.method==='cash'?money(t.tender-t.value):0),'收款方式、金额或找零错误')
 if(a==='pack'){
 check(t.packed<lines.length&&p.slot===t.packed&&p.sku===lines[t.packed][0]&&p.gesture==='insert','请逐件放入纸袋')
 t.packed++;t.expires=now+150;return view()
 }
 check(p.gesture==='bag'&&t.packed===lines.length,'全部装袋后才能交给顾客')
 const expense=g.basket.reduce((v,j)=>v+(cost[j]||0),0)
 for(const j of g.basket)s.shelf[j]--
 depart(s,true);s.sales=money(s.sales+t.value);s.profit=money(s.profit+t.value-expense);owner.cash=money(owner.cash+t.value);s.last='成交 '+lines.length+' 件 +'+t.value
 }
 }else if(role==='裁剪'){
 check(now>=s.clientAt,'顾客还没到或已完成')
 let r=s.repair
 if(a==='receive'){check(!r);s.repair={stage:'place',job};return view()}
 check(r&&r.job===job&&r.stage===a)
 if(a==='place'){r.stage='stitch';return view()}
 if(a==='stitch'){check(p.kind===(s.day+s.cut)%4,'请再听听客人的需求');r.stage='裁剪';r.ready=now+2.6;return view()}
 check(now>=r.ready);s.repair=null;s.cut++;s.reviews++;s.level=1+Math.floor(s.reviews/2);s.clientAt=now+6;owner.cash+=55;s.profit+=55;s.sales+=55;s.last='改衣 +55 · 好评 +1 · 店铺 Lv.'+s.level
 }else if(a==='宣传'){
 check(!s.posted);s.posted=true;s.boost=10;s.last='客人预算 +10'
 }else if(a==='hours'){
 check(Array.isArray(p.hours)&&p.hours.length===2&&p.hours.every(v=>int(v,0,1439))&&p.hours[0]!==p.hours[1],'开门与打烊时间不能相同')
 s.hours=p.hours;s.last='营业时间已更新'
 if(now-s.started>=duration(s))settle(me,s)
 }else if(a==='close'){
 settle(me,s)
 }else if(a==='open'){
 check(s.closed);me.shops[me.at]=shop(now,s.day+1,{...s,last:'新一天开始'})
 }else if(a==='branch'){
 check(me.shops.length===1);debit(1400);me.shops.push(shop(now));me.at=1
 }else if(a==='switch'){check(me.shops.length===2);me.at=1-me.at}
 else throw Error('未知操作')
 if(w?.shift){w.left-=w.pay;me.cash+=w.pay;me.earned+=w.pay;s.profit-=w.pay;s.wage+=w.pay;if(!w.left)finish(w)}
 else if(w)finish(w,true)
 return view()
}
