// Room state is committed atomically by the caller only when this function succeeds.
const base=[68,88,118],cost=[34,46,60],roles=['收银','补货','裁剪','宣传']
const id=()=>crypto.randomUUID()
function check(ok,msg='操作已失效，请重新操作'){if(!ok)throw Error(msg)}
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
function shop(now,day=1,old={}){
 return {price:[...base],stock:[4,4,4],shelf:[3,3,3],expanded:false,theme:0,revision:0,designs:[null,null,null],layout:[[0,-3,1,0],[1,3,1,0],[2,-3,-1.5,0],[3,3,-1.5,0],[4,-4.5,3.5,0],[4,4.5,3.5,0]],streak:0,last:'欢迎来到花间衣铺',...old,
 started:now,closed:false,hours:old.hours||[600,1140],wage:0,day,sales:0,profit:0,sold:0,lost:0,cut:false,posted:false,boost:0,cargo:null,ticket:null,repair:null,clientAt:now+6,depart:[],peak:0,arrivals:Array.from({length:12},(_,i)=>i<4?now+i*7-24:1e11)}
}
function visitor(s){
 let n=s.sold+s.lost,i=(n+s.day-1)%3,budget=base[i]+[6,0,-8,12,-4,8,0,-6,16,0,4,-2][n%12]+s.boost
 return {i,n,budget,ok:s.price[i]<=budget&&s.shelf[i]>0,measure:[68,72,76][s.day%3]}
}
function layout(items,extra){
 check(Array.isArray(items)&&int(items.length,3,14+extra*2))
 const bounds=[]
 for(let a of items){
 check(Array.isArray(a)&&a.length===4&&a.every(n=>Number.isFinite(n)&&Number.isInteger(n*2)))
 let [k,x,z,r]=a
 check(int(k,0,5)&&int(r,0,3))
 let w=k===4||r%2?.4:1,h=k===4||!(r%2)?.4:1
 check(Math.abs(x)+w<=5.1&&Math.abs(x)-w>=1&&z-h>=-2.55&&z+h<=4.6+extra,'请保留主通道和工位')
 check(!bounds.some(([X,Z,W,H])=>Math.abs(x-X)<w+W+.18&&Math.abs(z-Z)<h+H+.18),'家具间距不足')
 bounds.push([x,z,w,h])
 }
 check([0,1,2].every(k=>items.some(a=>a[0]===k)),'每款至少一个衣架')
 const open=[[0,0]],seen=new Set([0])
 for(let [x,z] of open)for(let [a,b] of [[x+1,z],[x-1,z],[x,z+1],[x,z-1]]){
 let key=a*100+b
 if(seen.has(key)||Math.abs(a)>20||b< -10||b>17+extra*4||bounds.some(([X,Z,W,H])=>Math.abs(a/4-X)<W+.25&&Math.abs(b/4-Z)<H+.25))continue
 open.push([a,b]);seen.add(key)
 }
 for(let [k,x,z,r] of items)if(k<3)check([1,-1].some(a=>seen.has(400*x+4*z+a*(r%2?300:3))),'请给货架保留选购空间')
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
 const end=s=>{if(visitor(s).n===12)for(const j of [...jobs])if(place(j)===s&&['收银','宣传'].includes(j.role))finish(j)}
 function depart(s,paid){
 const n=visitor(s).n
 if(!s.peak&&n+4<12)s.arrivals[n+4]=Math.max(now,s.arrivals[n+3]+7)
 s.depart=s.depart.filter(e=>e[1]>now-9);s.depart.push([n,now,paid])
 if(paid)s.sold++;else s.lost++
 }
 function settle(account,t){
 if(t.closed)return
 for(let j of [...jobs])if(place(j)===t)finish(j)
 if(t.cargo)t.stock[t.cargo.i]+=t.cargo.left
 account.cash-=80
 let net=t.profit-80
 t.streak=net<0?t.streak+1:0
 const reset=t.streak>=3
 if(reset){t.price=[...base];t.streak=0}
 t.bill={day:t.day,sold:t.sold,lost:t.lost,sales:t.sales,cost:t.sales-t.profit-t.wage,wage:t.wage,rent:80,net,reset}
 Object.assign(t,{closed:true,cargo:null,repair:null,ticket:null,peak:0,last:'今日已打烊'})
 }
 const duration=t=>(t.hours[1]-t.hours[0]+1440)%1440
 for(const account of Object.values(users))for(const t of account.shops)if(!t.closed&&now-t.started>=duration(t)){
 while(t.peak&&visitor(t).n<12&&Math.max(t.peak,t.arrivals[visitor(t).n]+24)+35<=t.started+duration(t))depart(t,false)
 settle(account,t)
 }
 for(let j of [...jobs])if(j.until<=now)finish(j)
 let s=local()
 while(s.peak&&visitor(s).n<12&&Math.max(s.peak,s.arrivals[visitor(s).n]+24)+35<=now){depart(s,false);s.last='顾客等待过久离店'}
 end(s)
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
 let role=({pickup:'补货',unseal:'补货',return:'补货',scan:'收银',talk:'裁剪',receive:'裁剪',place:'裁剪',stitch:'裁剪'})[a]||a
 check(w?w.role===role:!active.some(q=>q.role===role),'岗位已委托或权限不足')
 const c=s.cargo
 if(c&&c.job===job)check(['return','unseal','补货','close'].includes(a),'请先完成搬运')
 const near=(x,z)=>Math.hypot(p.pos[0]-x,p.pos[1]-z)<=1.42
 if(a==='pickup')check(near(-1.07,3.56+extra))
 if(['return','buy','expand','宣传'].includes(a))check(near(0,4.25+extra))
 if(['收银','scan','skip','price'].includes(a))check(near(.68,-2.5))
 if(role==='裁剪'||a==='design')check(near(-3.65,-2.5))
 const debit=v=>{check(me.cash>=v,'余额不足');me.cash-=v}
 const owner=users[w?.owner||u]
 const cashier=active.find(v=>v.role==='收银')
 if(a==='post'){
 check(roles.includes(p.role)&&active.length<3&&!active.some(j=>j.role===p.role)&&int(p.pay,5,60),'岗位或工钱不可用')
 if(p.role==='收银')check(n<12&&g.ok,'请先满足顾客预算和库存')
 if(p.role==='补货')check(!c&&s.stock.some((v,k)=>v&&s.shelf[k]<6))
 if(p.role==='裁剪')check(!s.cut&&!s.repair)
 if(p.role==='宣传')check(!s.posted&&n<12)
 const shift=!!p.shift&&p.role==='收银',left=p.pay*(shift?12-n:1)
 debit(left);jobs.push({owner:u,worker:null,role:p.role,id:id(),at:me.at,until:now+300,shift,pay:p.pay,left});s.last='已托管 '+left+' 金币'
 }else if(a==='layout'){
 check(!c&&int(p.theme,0,2)&&s.revision===p.revision)
 layout(p.items,extra);s.layout=p.items;s.theme=p.theme;s.revision++;s.last='布局已保存'
 }else if(a==='rush'){
 check(!s.peak&&n<12);s.peak=now
 for(let k=n;k<12;k++)s.arrivals[k]=Math.min(s.arrivals[k],now+(k-n)*2)
 s.last='高峰开始 · 排队耐心 35 秒'
 }else if(a==='expand'){
 check(!s.expanded&&!c&&p.gesture==='build');debit(360);s.expanded=true;s.revision++;s.last='新店面已开放'
 }else if(a==='design'){
 let q=p.design
 check(int(j,0,2)&&p.gesture==='sew'&&typeof q.color==='string'&&/^#[0-9a-f]{6}$/i.test(q.color)&&int(q.pattern,0,3)&&[q.sleeve,q.length,q.trim].every(v=>int(v,0,2))&&Array.isArray(q.motif)&&q.motif.length===12&&q.motif.every(v=>int(v,0,4095)))
 s.designs[j]={color:q.color,pattern:q.pattern,sleeve:q.sleeve,length:q.length,trim:q.trim,motif:q.motif};s.last='样衣上新'
 }else if(a==='buy'||a==='price'){
 check(int(j,0,2))
 if(a==='buy'){debit(3*cost[j]);s.stock[j]+=3;s.last='三件新货已签收'}
 else{check((!cashier||cashier.shift)&&int(p.value,1,999));s.price[j]=p.value;s.last='已改价'}
 }else if(role==='补货'){
 if(a==='return'){check(c&&c.job===job);s.stock[c.i]+=c.left;s.cargo=null;return view()}
 check(int(j,0,2))
 if(a==='pickup'){
 let left=Math.min(3,s.stock[j],6-s.shelf[j]);check(!c&&left>0,'已满或无库存')
 s.stock[j]-=left;s.cargo={id:id(),left,opened:false,i:j,job};s.last='已抱起货箱';return view()
 }
 check(c&&c.id===p.box&&c.job===job&&c.i===j&&s.layout.some(([k,x,z])=>k===j&&near(x,z)))
 if(a==='unseal'){check(!c.opened&&p.gesture==='cut');c.opened=true;return view()}
 const count=p.gesture==='bulk'?c.left:1
 check((['swipe','bulk'].includes(p.gesture)||c.opened&&p.gesture==='hang')&&c.left===p.left&&s.shelf[j]+count<=6)
 s.shelf[j]+=count;c.left-=count;if(c.left)return view();s.cargo=null;s.last='本箱上架完成'
 }else if(['scan','收银','skip'].includes(a)){
 check(n<12&&p.n===n&&s.arrivals[n]+24<=now,'顾客还未到达或已离开')
 if(a==='skip'){check(!cashier||cashier.shift&&cashier.worker&&!g.ok);depart(s,false)}
 else{
 check(g.ok&&p.value===s.price[i],'价格或库存发生变化')
 if(a==='scan'){check(p.gesture==='barcode');s.ticket={token:id(),n,job,value:p.value,day:s.day,expires:now+150,method:['qr','cash','pos'][n%3],tender:n%3===1?(Math.floor(p.value/100)+1)*100:0};return view()}
 let t=s.ticket
 check(t&&t.n===n&&t.day===s.day&&t.token===p.token&&t.value===p.value&&t.job===job&&now<=t.expires&&p.gesture==='bag','请重新扫码')
 check(p.method===t.method&&p.amount===t.value&&p.change===(t.method==='cash'?t.tender-t.value:0),'收款方式、金额或找零错误')
 s.ticket=null;s.shelf[i]--;depart(s,true);s.sales+=p.value;s.profit+=p.value-cost[i];owner.cash+=p.value;s.last='成交 +'+p.value
 }
 }else if(role==='裁剪'){
 check(!s.cut&&now>=s.clientAt,'顾客还没到或已完成')
 let r=s.repair
 if(a==='talk'){check(!r);s.repair={stage:'receive',job};return view()}
 check(r&&r.job===job&&r.stage===a)
 if(a==='receive'||a==='place'){r.stage=a==='receive'?'place':'stitch';return view()}
 if(a==='stitch'){check(p.kind===s.day%4,'请再听听客人的需求');r.stage='裁剪';r.ready=now+2.6;return view()}
 check(now>=r.ready);s.repair=null;s.cut=true;owner.cash+=55;s.profit+=55;s.sales+=55;s.last='改衣完成 · 收入 +55'
 }else if(a==='宣传'){
 check(!s.posted&&n<12);s.posted=true;s.boost=10;s.last='客人预算 +10'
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
 if(w?.shift){w.left-=w.pay;me.cash+=w.pay;me.earned+=w.pay;s.profit-=w.pay;s.wage+=w.pay}
 else if(w)finish(w,true)
 end(s)
 return view()
}
