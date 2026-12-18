import '../public/catalog.js'
// Room state is committed atomically by the caller only when this function succeeds.
// Schema-safe migration preserves all existing player progress across version upgrades.
const BD=globalThis.BOUTIQUE_DATA
const base=[68,88,118,142,168,208],cost=[34,46,60,72,86,105],baseCount=6,fixtureCount=11,totalFixtures=BD.FIXTURES_60.length
const supplierLvl=[2,2,3,2,3,4],supplierCost=[90,90,180,120,160,220]
const fixtureLvl=[1,2,1,2,2,2,3,3,1,2,3],fixtureCost=[65,140,25,55,165,150,240,190,85,210,230]
const roles=['收银','补货','裁剪','宣传','设计','整理','推销']
const displayKinds=[0,1,2,3,6,7]
const smallShapes=new Set(['plant','mannequin','kiosk','gacha','mirror','photo','tea','glass_case','jewelry_case','fire_ext','tower','lamp','table','fountain'])
const smallKinds=[4,7,8,9,10,11,12,...BD.FIXTURES_60.slice(11).filter(f=>smallShapes.has(f.shape)).map(f=>f.id+2)]
const reachKinds=[0,1,2,3,6,7,8,9,11,12]
const isDisplayKind=k=>displayKinds.includes(k)||(k>=13&&k-2<totalFixtures&&BD.FIXTURES_60[k-2].cap>0)
const id=()=>crypto.randomUUID()
function check(ok,msg='操作已失效，请重新操作'){if(!ok)throw Error(msg)}
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
 function shop(now,day=1,old={}){
 return {price:[...base],setup:false,stock:[0,0,0,0,0,0],shelf:[3,0,0,0,0,0],expanded:false,scale:0,floors:1,currentFloor:1,hasBasement:false,transit:{escalator:false,elevator:false},floorMeta:{'1':{floor:1,label:'1F',zone:'women',blueprint:0,theme:old.theme??0,locked:false,rackLimit:24,orientation:'纵深对称双排',readyAt:0}},floorLayouts:{'2':[],'3':[]},extUnlocked:[],extStock:{},extShelf:{},extPrice:{},extOwned:{},wholesalers:['W01','W02','W03'],extOrders:[],fabricRolls:0,clearanceLots:0,staff:[],commissions:[],showUntil:0,showCount:0,vipCount:0,decorChanged:false,theme:0,lightMode:0,revision:0,designs:[null,null,null,null,null,null],layout:[[0,-3,1,0]],suppliers:[0],owned:[1,0,0,0,0,0,0,0,0,0,0],orders:[],reviews:0,level:1,satisfaction:80,poster:null,stories:[],totalSales:0,streak:0,clockSpeed:1,_v11migrated:true,last:'欢迎来到花间衣铺',...old,
 started:now,lastTick:now,clockElapsed:0,closed:false,hours:old.hours||[600,1140],wage:0,day,sales:0,profit:0,sold:0,lost:0,cut:0,trials:{},penalized:[],posterBoost:false,promoUntil:0,pitchUntil:0,pitchSku:0,pitchCount:0,gachaCount:0,lastGacha:null,selfAt:0,selfUsed:0,photoAt:0,photoCount:0,teaAt:0,teaCount:0,posted:false,boost:0,cargo:null,ticket:null,repair:null,clientAt:now+6,depart:[],peak:0,arrivals:Array.from({length:4},(_,i)=>now+i*7-24)}
}
function migrateShop(s,now){
 s.lightMode??=0;s.satisfaction??=80;s.penalized??=[];s.poster??=null;s.posterBoost??=false
 s.promoUntil??=0;s.pitchUntil??=0;s.pitchSku??=0;s.pitchCount??=0
 s.gachaCount??=0;s.lastGacha??=null;s.selfAt??=0;s.selfUsed??=0
 s.photoAt??=0;s.photoCount??=0;s.teaAt??=0;s.teaCount??=0
 s.stories??=[];s.totalSales??=s.sales||0;s.clockElapsed??=0;s.clockSpeed??=1;s.lastTick??=now
 s.scale??=(s.expanded?1:0);s.floors??=1;s.currentFloor??=1
 s.transit??={escalator:false,elevator:false};s.floorLayouts??={'2':[],'3':[]}
 s.floorMeta??={}
 if(!s.floorMeta['1'])s.floorMeta['1']={floor:1,label:'1F',zone:'women',blueprint:0,theme:s.theme||0,locked:false,rackLimit:24,orientation:'纵深对称双排',readyAt:0}
 for(const [kfl,zkey,th] of [['2','men',2],['3','kids',3]]){
  if(Number(kfl)<=s.floors&&!s.floorMeta[kfl])s.floorMeta[kfl]={floor:Number(kfl),label:kfl+'F',zone:zkey,blueprint:0,theme:th,locked:true,rackLimit:18,orientation:zkey==='men'?'纵深西装长廊':'开阔圆弧动线',readyAt:0}
 }
 s.hasBasement=!!s.floorMeta['0']
 s.wholesalers??=['W01','W02','W03'];s.extOrders??=[];s.fabricRolls??=0;s.clearanceLots??=0
 s.extUnlocked??=[];s.extStock??={};s.extShelf??={};s.extPrice??={};s.extOwned??={}
 s.staff??=[];s.commissions??=[];s.showUntil??=0;s.showCount??=0;s.vipCount??=0;s.decorChanged??=false
 s.designs??=[null,null,null,null,null,null]
 if(s.designs.length<baseCount||(!s._v11migrated&&s.designs.length>=3&&s.designs[3]!==null)){
 const extraD=s.designs.slice(3),extraP=s.price.slice(3),extraS=s.shelf.slice(3),extraK=s.stock.slice(3)
 s.designs=[...s.designs.slice(0,3),null,null,null,...extraD]
 s.price=[...s.price.slice(0,3),...base.slice(3),...extraP]
 s.shelf=[...s.shelf.slice(0,3),0,0,0,...extraS]
 s.stock=[...s.stock.slice(0,3),0,0,0,...extraK]
 for(const a of s.layout)if(a.length===5&&a[4]>=3)a[4]+=3
 }
 s._v11migrated=true
 while(s.owned.length<fixtureCount)s.owned.push(0)
 const n=(s.sold||0)+(s.lost||0)
 s.arrivals??=Array.from({length:n+4},(_,k)=>now+7*(k-n)-24)
 while(s.arrivals.length<n+4){
  const lastAt=s.arrivals.length?s.arrivals.at(-1):now-24
  s.arrivals.push(Math.max(now-24,lastAt+6))
 }
}
function flagshipShop(now){
 const totalSkus=BD.CATALOG_200.length
 const extUnlocked=Array.from({length:totalSkus-6},(_,k)=>k+6)
 const extShelf={},extStock={},extPrice={},extOwned={}
 for(const k of [6,7,16,30,80,85,104,120,151,165,183,211,237,249,262,269,270,279]){extShelf[k]=6;extStock[k]=10}
 for(const x of BD.CATALOG_200.slice(6))extPrice[x.id]=x.price
 for(let k=11;k<60;k++)extOwned[k]=2
 const bpB1=BD.FLOOR_BLUEPRINTS.basement[0],bp2=BD.FLOOR_BLUEPRINTS.men[0],bp3=BD.FLOOR_BLUEPRINTS.kids[0],bp4=BD.FLOOR_BLUEPRINTS.accessories[0]
 const s=shop(now,1,{
 setup:true,expanded:true,scale:2,floors:4,currentFloor:1,hasBasement:true,transit:{escalator:true,elevator:true},
 level:8,reviews:15,satisfaction:98,theme:6,lightMode:1,decorChanged:true,
 suppliers:[0,1,2,3,4,5],owned:[4,4,3,3,3,3,2,2,3,2,2],
 wholesalers:['W01','W02','W03','W04','W05','W06','W07','W08','W09','W10','W11','W12','W13','W14'],fabricRolls:4,
 extUnlocked,extShelf,extStock,extPrice,extOwned,
 designs:[null,null,null,null,null,null,
  {kind:0,color:'#b5463a',pattern:1,length:1,sleeve:1,trim:2,motif:'0180409555807065558040',name:'醉桃春'},
  {kind:5,color:'#2a6a61',pattern:3,length:2,sleeve:2,trim:2,motif:'1170359050706550507035',name:'青鸾锦'}],
 price:[68,88,118,142,168,208,96,228],
 shelf:[6,6,8,6,8,2,6,2],stock:[14,14,12,12,12,10,12,12],
 layout:[[0,-3.5,-1.5,0,0],[3,-3.5,0.5,0,1],[6,-3.5,2.5,0,2],[3,-3.5,4.5,0,6],[6,-3.5,6.5,0,4],
  [7,3.0,-1.5,0,5],[7,4.5,-1.5,0,7],[3,3.5,0.5,0,3],
  [8,2.0,-1.5,0],[9,2.0,5.5,0],[11,3.5,6.0,0],[12,4.5,6.0,0],[10,4.5,7.0,0],[5,2.5,7.0,0],[4,-1.5,0.5,0],
  [39,4.5,8.0,0],[40,-2.0,7.5,0]],
 floorMeta:{
  '0':{floor:0,label:'B1',zone:'basement',blueprint:0,theme:bpB1.theme,locked:true,rackLimit:bpB1.rackLimit,orientation:bpB1.orientation,readyAt:0},
  '1':{floor:1,label:'1F',zone:'women',blueprint:0,theme:6,locked:false,rackLimit:24,orientation:'纵深对称双排',readyAt:0},
  '2':{floor:2,label:'2F',zone:'men',blueprint:0,theme:bp2.theme,locked:true,rackLimit:bp2.rackLimit,orientation:bp2.orientation,readyAt:0},
  '3':{floor:3,label:'3F',zone:'kids',blueprint:0,theme:bp3.theme,locked:true,rackLimit:bp3.rackLimit,orientation:bp3.orientation,readyAt:0},
  '4':{floor:4,label:'4F',zone:'accessories',blueprint:0,theme:bp4.theme,locked:true,rackLimit:bp4.rackLimit,orientation:bp4.orientation,readyAt:0}
 },
 floorLayouts:{
  '0':bpB1.layout.map(x=>[...x]),
  '2':[...bp2.layout.map(x=>[...x]),[40,-3.5,3.5,0],[39,3.5,3.5,0]],
  '3':[...bp3.layout.map(x=>[...x]),[48,-3.5,3.5,0],[11,3.5,3.5,0]],
  '4':[...bp4.layout.map(x=>[...x]),[39,-3.5,3.5,0],[37,3.5,3.5,0]]
 },
 staff:[
  {id:'st1',name:'沈念安',role:'cashier',level:6,xp:40,floor:1},
  {id:'st2',name:'顾清辞',role:'stylist',level:7,xp:60,floor:1},
  {id:'st3',name:'林婉柔',role:'tailor',level:5,xp:20,floor:1},
  {id:'st4',name:'陆景明',role:'merchandiser',level:6,xp:30,floor:2},
  {id:'st5',name:'苏星禾',role:'promoter',level:5,xp:50,floor:3},
  {id:'st6',name:'温知夏',role:'barista',level:6,xp:70,floor:4}
 ],
 commissions:[],poster:{i:7,at:now},stories:[0,1,2],totalSales:3680,hours:[540,1260],
 last:'欢迎来到花间 5 层旗舰殿堂（B1~4F）· 280款PRD单品、15家批发商、9层扩建蓝图已就绪！'
 })
 Object.assign(s,{posterBoost:true,boost:16,promoUntil:now+45,pitchUntil:now+30,pitchSku:6,pitchCount:3,showUntil:now+26,showCount:1,vipCount:12,
 trials:{2:{i:0,at:now-20,leave:true,state:'left'}},sold:12,sales:1420,profit:960,cut:4,clockElapsed:120,
 arrivals:[...Array.from({length:12},(_,k)=>now-60+k*2),now-30,now-25,now-16,now-11,now-5,now+2]})
 return s
}
const sku=a=>a[4]??(a[0]<3?a[0]:-1)
const slotCap=k=>k===6?8:k===7?2:(k>=13&&k-2<totalFixtures?BD.FIXTURES_60[k-2].cap:6)
const capacity=(s,i)=>s.layout.reduce((sum,a)=>sum+(sku(a)===i?slotCap(a[0]):0),0)
const allowed=(s,i)=>int(i,0,s.price.length-1)&&(i>=baseCount||s.suppliers.includes(i))
const validName=v=>typeof v==='string'&&/^[一-鿿A-Za-z0-9 ·_-]{1,12}$/.test(v)&&v.trim().length>0
const validInk=m=>typeof m==='string'&&m.length<=2600&&(!m||m.split('.').every(row=>/^[0-4][0-2](?:[0-9a-f]{4})+$/.test(row)))
const money=v=>Math.round(v*10)/10
function comfortBonus(s){
 const all=[...s.layout,...Object.values(s.floorLayouts||{}).flat()]
 const baseB=5*all.filter(a=>[4,5,10].includes(a[0])).length+8*all.filter(a=>[11,12].includes(a[0])).length
 const extB=all.reduce((sum,a)=>sum+(a[0]>=13&&a[0]-2<totalFixtures?BD.FIXTURES_60[a[0]-2].comfort:0),0)
 const staffB=(s.staff||[]).filter(st=>['promoter','barista'].includes(st.role)).reduce((sum,st)=>sum+3*(st.level||1),0)
 return Math.min(48,baseB+extB+staffB)
}
function staffBudgetBonus(s,now=0){
 const sty=(s.staff||[]).filter(st=>st.role==='stylist').reduce((sum,st)=>sum+2*(st.level||1),0)
 return sty+((s.showUntil||0)>now?12:0)+Math.min(10,s.vipCount||0)
}
function addStaffXp(s,amount){
 for(const st of (s.staff||[])){
  st.xp=(st.xp||0)+amount
  while(st.xp>=100&&st.level<10){st.xp-=100;st.level++}
 }
}
function commissionReady(s,cid){
 if(cid===0)return s.sold>=1&&(s.extUnlocked||[]).some(k=>k<51)
 if(cid===1)return (s.floors||1)>=2||(s.extUnlocked||[]).some(k=>k>=51&&k<100)
 if(cid===2)return s.owned.reduce((a,b)=>a+b,0)+Object.values(s.extOwned||{}).reduce((a,b)=>a+b,0)>=6||(s.extUnlocked||[]).some(k=>k>=100)
 if(cid===3)return !!s.decorChanged||s.theme!==0
 if(cid===4)return (s.staff||[]).some(st=>st.level>=2||st.xp>0)
 if(cid===5)return (s.showCount||0)>=1
 return false
}
const duration=t=>(t.hours[1]-t.hours[0]+1440)%1440||1440
function advanceClock(s,now){
 migrateShop(s,now)
 const prev=s.lastTick;s.lastTick=now
 if(!s.setup||s.closed)return false
 const dt=Math.max(0,Math.min(now-prev,4))
 if(s.clockSpeed>0)s.clockElapsed=Math.round((s.clockElapsed+dt*s.clockSpeed)*100)/100
 return s.clockElapsed>=duration(s)
}
function guestMood(s,k,now){
 if(k>=s.arrivals.length)return 'happy'
 const arrived=s.arrivals[k]+24
 if(now<arrived)return 'happy'
 const wait=now-(s.peak?Math.max(s.peak,arrived):arrived),bonus=comfortBonus(s)
 if(s.peak)return wait<16+bonus?'happy':wait<35+bonus?'neutral':'angry'
 return wait<26+bonus?'happy':wait<55+bonus?'neutral':'angry'
}
function tickMood(s,now){
 if(!s.setup||s.closed)return
 for(let k=s.sold+s.lost;k<s.arrivals.length;k++){
 if(s.penalized.includes(k))continue
 if(guestMood(s,k,now)==='angry'){
 s.penalized.push(k);s.satisfaction=Math.max(0,s.satisfaction-5);s.last='排队过久，顾客露出不满（满意度 −5）'
 }
 }
}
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
 const g=visitor(s,now),pool=[...new Set(s.layout.map(sku).filter(i=>i>=0))]
 const i=pool.slice().sort((a,b)=>s.shelf[b]-s.shelf[a]).find(j=>s.shelf[j]>Math.max(1,g.basket.filter(v=>v===j).length))
 if(i===undefined){s.trials[k]={state:'none'};continue}
 const leave=k%4===2
 if(!leave&&age>=24){s.trials[k]={state:'back',i,at,leave};continue}
 s.shelf[i]--
 s.trials[k]={i,at,leave,state:age<17?'trying':leave?'left':'returning'}
 }
}
function visitor(s,now=null){
 const all=[...new Set(s.layout.map(sku).filter(i=>i>=0))]
 const n=s.sold+s.lost,first=(n+s.day-1)%all.length
 let i=all.slice(first).concat(all.slice(0,first)).find(j=>s.shelf[j]>0)??all[first]
 const mb=j=>s.layout.some(a=>a[0]===7&&sku(a)===j)?4:0
 const budget=base[s.designs[i]?.kind??i]+[6,0,-8,12,-4,8,0,-6,16,0,4,-2][n%12]+s.boost+mb(i)+staffBudgetBonus(s,now||0)
 const basket=[i],limit=n%6===4?3:n%3===1?2:1
 for(let offset=1;offset<=all.length*limit&&basket.length<limit;offset++){
 const j=all[(all.indexOf(i)+offset)%all.length]
 if(s.shelf[j]>basket.filter(k=>k===j).length&&s.price[j]<=base[s.designs[j]?.kind??j]+s.boost+mb(j))basket.push(j)
 }
 return {i,n,budget,basket,ok:s.price[i]<=budget&&s.shelf[i]>0,measure:[68,72,76][s.day%3],mood:now!==null?guestMood(s,n,now):'happy'}
}
function storyReady(me,s,ch){
 if(ch===0)return s.setup&&s.sold>=1&&(s.cut>=1||s.reviews>=1)
 if(ch===1)return s.level>=2&&s.suppliers.length>=2&&(!!s.poster||s.posted)
 if(ch===2)return s.designs.length>baseCount&&(s.pitchCount>=1||s.layout.some(a=>[6,7,8,9,11,12].includes(a[0])))
 if(ch===3)return s.level>=3&&s.satisfaction>=85&&s.layout.some(a=>[8,9,11,12].includes(a[0]))
 if(ch===4)return s.level>=4&&(s.expanded||me.shops.length>=2)&&s.totalSales>=1200
 return false
}
function layout(items,extra,s,requireDisplay=true){
 check(Array.isArray(items)&&int(items.length,1,18+extra*3))
 const bounds=[]
 for(let a of items){
 check(Array.isArray(a)&&[4,5].includes(a.length)&&a.every(n=>Number.isFinite(n)&&Number.isInteger(n*2)))
 let [k,x,z,r]=a
 check(int(k,0,totalFixtures+1)&&int(r,0,3))
 check(a.length===4||isDisplayKind(k)&&allowed(s,a[4]))
 if(k<3)check(allowed(s,sku(a)),'请先签约该供货商')
 const small=smallKinds.includes(k)
 let w=small||r%2?.4:1,h=small||!(r%2)?.4:1
 check(!requireDisplay||!(Math.abs(x+1.07)<w+.55&&Math.abs(z-3.56-extra)<h+.5),'请留出收货区')
 check(!requireDisplay||!(x+w>2.38&&z+h>2.1&&z-h<4.7),'请保留原创设计台前的操作位置')
 check(Math.abs(x)+w<=5.1&&Math.abs(x)-w>=1&&z-h>=-2.55&&z+h<=4.6+extra,'请保留主通道和工位')
 check(!bounds.some(([X,Z,W,H])=>Math.abs(x-X)<w+W+.18&&Math.abs(z-Z)<h+H+.18),'家具间距不足')
 bounds.push([x,z,w,h])
 }
 if(requireDisplay)check(items.some(a=>sku(a)>=0),'请至少陈列一款服装')
 if(requireDisplay){
  for(let i=0;i<s.owned.length;i++)check(items.filter(a=>Math.max(0,a[0]-2)===i).length<=s.owned[i],'请先购买对应家具')
  for(const a of items){
   const oi=Math.max(0,a[0]-2)
   if(oi>=s.owned.length)check(items.filter(x=>Math.max(0,x[0]-2)===oi).length<=(s.extOwned?.[oi]||0),'请先购买对应家具')
  }
 }
 const open=[[0,0]],seen=new Set([0])
 for(let [x,z] of open)for(let [a,b] of [[x+1,z],[x-1,z],[x,z+1],[x,z-1]]){
 let key=a*100+b
 if((requireDisplay&&a/4>4.08&&b/4>1.94&&b/4<4.69)||seen.has(key)||Math.abs(a)>20||b< -10||b>17+extra*4||bounds.some(([X,Z,W,H])=>Math.abs(a/4-X)<W+.25&&Math.abs(b/4-Z)<H+.25))continue
 open.push([a,b]);seen.add(key)
 }
 for(let [k,x,z,r] of items)if(reachKinds.includes(k)){
 const dirs=smallKinds.includes(k)?[300,-300,3,-3]:(r%2?[300,-300]:[3,-3])
 check(dirs.some(d=>seen.has(400*x+4*z+d)),'请给货架和设备保留操作空间')
 }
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
 users[j.worker].cash=money(users[j.worker].cash+j.pay);users[j.worker].earned=money(users[j.worker].earned+j.pay);s.profit=money(s.profit-j.pay);s.wage=money(s.wage+j.pay);s.last+=' · 工钱 −'+j.pay
 }else{users[j.owner].cash=money(users[j.owner].cash+j.left);s.last='委托结束 · 退回 '+j.left}
 jobs.splice(jobs.indexOf(j),1)
 }
 function depart(s,paid){
 const n=visitor(s,now).n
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
 account.cash=money(account.cash-80)
 let net=money(t.profit-80)
 t.streak=net<0?t.streak+1:0
 const reset=t.streak>=3
 if(reset){t.price=t.price.map((_,i)=>base[t.designs[i]?.kind??i]);t.streak=0}
 t.bill={day:t.day,sold:t.sold,lost:t.lost,sales:t.sales,cost:money(t.sales-t.profit-t.wage),wage:t.wage,rent:80,net,reset,satisfaction:t.satisfaction}
 Object.assign(t,{closed:true,cargo:null,repair:null,ticket:null,peak:0,last:'今日已打烊'})
 }
 for(const account of Object.values(users))for(const t of account.shops){
 migrateShop(t,now)
 t.orders=t.orders.filter(q=>{if(now<q.at)return true;t.stock[q.i]+=q.qty;t.last='新货已送到收货区';return false})
 if(!t.setup){t.started=now;t.lastTick=now;continue}
 if(!t.closed&&advanceClock(t,now)){
 tickMood(t,now)
 settle(account,t)
 }}
 for(let j of [...jobs])if(j.until<=now)finish(j)
 let s=local()
 tryOn(s,now)
 tickMood(s,now)
 const visible=({id,role,at,until,pay,shift,left,owner,worker})=>({id,role,at,until,pay,shift,left,name:users[owner].name,taken:!!worker})
 function view(){
 const w=mine(),o=w?.owner||u,at=w?.at??me.at,t=local(),room=users[o].name+'-'+at
 migrateShop(t,now)
 const team=jobs.filter(j=>place(j)===t)
 if(pose?.room===room&&pose.pos.every(n=>Number.isFinite(n)&&Math.abs(n)<100))live.set(u,{...pose,ts:now})
 const peers=[]
 for(const [m,role] of [[o,'店长'],...team.map(j=>[j.worker,j.role])]){
 let other=live.get(m)
 if(m!==u&&other?.room===room&&now-other.ts<4)peers.push({role,pos:other.pos})
 }
 return {name:me.name,cash:me.cash,earned:me.earned,at:me.at,count:me.shops.length,work:w?visible(w):null,own:!w&&team.length?visible(team[0]):null,team:team.map(visible),hall:jobs.filter(j=>j.owner!==u&&!j.worker).map(visible),shop:t,guest:visitor(t,now),room,peers,now}
 }
 if(!p)return view()
 const a=p.action,w=mine()
 if(a==='showcase'){
 check(!w,'打工期间不能切换旗舰体验店')
 const b1=shop(now,1,{setup:true,level:6,reviews:11,suppliers:[0,1,2,3,4,5],owned:[2,2,2,2,2,2,1,1,2,1,1],
  shelf:[6,6,6,6,6,6],stock:[10,10,10,10,10,10],theme:2,lightMode:0,floors:2,transit:{escalator:true,elevator:false},
  layout:[[0,-3,1,0,0],[3,3,1,0,4],[7,3,-1.5,0,4],[8,-3,-1.5,0]],last:'绅士轻奢分店 · 营业中'})
 const b2=shop(now,1,{setup:true,level:5,reviews:9,suppliers:[0,1,2,3,4,5],owned:[2,2,2,2,2,2,1,1,2,1,1],
  shelf:[6,6,6,6,6,6],stock:[10,10,10,10,10,10],theme:5,lightMode:3,
  layout:[[0,-3,1,0,1],[3,3,1,0,3],[11,3,-1.5,0],[12,-3,-1.5,0]],last:'童趣高定分店 · 营业中'})
 Object.assign(me,{name:'花间旗舰殿堂',cash:28800,shops:[flagshipShop(now),b1,b2],at:0})
 const partner='vip_partner'
 if(!users[partner]){
 users[partner]={name:'云锦旗舰邻店',cash:2400,earned:120,at:0,shops:[shop(now,1,{setup:true,level:4,suppliers:[0,1,2,3],shelf:[5,4,3,4,0,0],stock:[6,6,6,6,0,0],layout:[[0,-3,1,0,0],[3,3,1,0,1]],last:'春日邻店欢迎协助'})]}
 }
 if(!jobs.some(j=>j.owner===partner)){
 jobs.push({owner:partner,worker:null,role:'收银',id:id(),at:0,until:now+3600,shift:true,pay:35,left:420})
 jobs.push({owner:partner,worker:null,role:'推销',id:id(),at:0,until:now+3600,shift:false,pay:28,left:28})
 }
 return view()
 }
 if(a==='starter'){
 check(!w,'打工期间不能重置体验店')
 const st=shop(now,1,{setup:true,theme:0,lightMode:0,suppliers:[0],shelf:[3,0,0,0,0,0],layout:[[0,-3,1,0]],last:'初心小店开张 · 欢迎体验从零经营！'})
 Object.assign(me,{name:'花间初心店',cash:880,shops:[st],at:0})
 return view()
 }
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
 check(!s.closed||['hours','clock','ambiance','open','switch','branch','layout','story','switch_floor','expand_scale','build_floor','skip_build','build_transit','hire_staff','train_staff','assign_staff','unlock_catalog','buy_fixture_ext','place_floor','claim_commission','sign_wholesaler','buy_fabric','buy_clearance'].includes(a),'已打烊，请先开门')
 check(p.day===s.day&&p.job===job&&p.at===me.at)
 const g=visitor(s,now),i=g.i,n=g.n,j=p.i,extra=(s.scale||0)>=2?6:(s.expanded?3:0),active=jobs.filter(q=>place(q)===s)
 let role=({reproduce:'设计',design:'设计',pickup:'补货',unseal:'补货',return:'补货',scan:'收银',pack:'收银',self_checkout:'收银',poster:'宣传',receive:'裁剪',place:'裁剪',stitch:'裁剪'})[a]||a
 check(w?w.role===role:!active.some(q=>q.role===role),'岗位已委托或权限不足')
 const c=s.cargo
 if(c&&c.job===job)check(['return','unseal','补货','close'].includes(a),'请先完成搬运')
 const near=(x,z,r=1.42)=>Math.hypot(p.pos[0]-x,p.pos[1]-z)<=r
 if(a==='pickup')check(near(-1.07,3.56+extra))
 if(['return','expand','宣传'].includes(a))check(near(0,4.25+extra))
 if(a==='poster')check(near(0,4.25+extra,2.2))
 if(['收银','scan','pack','buy','skip','price'].includes(a))check(near(.68,-2.5))
 if(role==='裁剪')check(near(-3.65,-2.5))
 if(a==='design'||a==='reproduce')check(near(3.15,3.32),'请到进门右侧的原创设计台')
 if(a==='self_checkout')check(s.layout.some(x=>x[0]===8&&near(x[1],x[2],2.2)),'请靠近自助收银机')
 if(a==='gacha')check(s.layout.some(x=>x[0]===9&&near(x[1],x[2],2.2)),'请靠近花间扭蛋机')
 if(a==='photo')check(s.layout.some(x=>x[0]===11&&near(x[1],x[2],2.2)),'请靠近花间打卡花墙')
 if(a==='serve_tea')check(s.layout.some(x=>x[0]===12&&near(x[1],x[2],2.2)),'请靠近香氛茶歇吧台')
 if(a==='推销')check(near(0,0,3.6)||s.layout.some(x=>sku(x)>=0&&near(x[1],x[2],3.6)),'请在店内货架区推销')
 const debit=v=>{check(me.cash>=v,'余额不足');me.cash=money(me.cash-v)}
 const owner=users[w?.owner||u]
 check(s.setup||a==='setup','请先布置新店')
 const cashier=active.find(v=>v.role==='收银')
 if(a==='整理'){
 const item=s.trials[p.id]
 check(int(p.id,0,s.arrivals.length-1)&&item?.state==='left'&&p.i===item.i&&p.gesture==='sort'&&near(2.12,-2.12),'请在试衣间旁整理待收衣物')
 restore(s,item.i);item.state='tidied';s.satisfaction=Math.min(100,s.satisfaction+2);s.last='试衣间整理完成 · 衣物已归位（满意度 +2）'
 }else if(a==='setup'){
 check(!s.setup&&int(j,0,1)&&[-3,3].includes(p.x)&&[1,-1.5].includes(p.z)&&int(p.r,0,3)&&int(p.theme,0,9))
 const shelf=[0,0,0,0,0,0];shelf[j]=3
 Object.assign(s,shop(now,s.day,{...s,setup:true,theme:p.theme,shelf,suppliers:[j],layout:[[j,p.x,p.z,p.r]],last:'新店开张'}))
 }else if(a==='supplier'){
 check(int(j,0,baseCount-1)&&!s.suppliers.includes(j)&&s.level>=supplierLvl[j],'等级不足或已签约')
 debit(supplierCost[j]);s.suppliers.push(j);s.last='签约成功，可以订货'
 }else if(a==='fixture'){
 check(int(j,0,fixtureCost.length-1)&&s.level>=fixtureLvl[j],'店铺等级不足')
 debit(fixtureCost[j]);s.owned[j]++;s.last='设施已入库 · 在装修中摆放'
 }else if(a==='buy_fixture_ext'){
 const k=p.k;check(int(k,0,totalFixtures-1),'无效设施编号')
 const fx=BD.FIXTURES_60[k];check(s.level>=fx.lvl,'需店铺 Lv.'+fx.lvl+' 解锁')
 debit(fx.price)
 if(k<s.owned.length)s.owned[k]++
 else s.extOwned[k]=(s.extOwned[k]||0)+1
 s.last='已购入「'+fx.name+'」· 在装修或楼层陈列中摆放'
 }else if(a==='expand_scale'){
 check(!c,'搬货中暂不能扩建')
 const sc=s.scale||(s.expanded?1:0)
 if(sc===0){debit(360);s.expanded=true;s.scale=1;s.revision++;s.last='店铺扩建至 156㎡ 华堂！'}
 else if(sc===1){debit(680);s.expanded=true;s.scale=2;s.revision++;s.last='旗舰扩建完成 · 220㎡ 豪华广场落成！'}
 else throw Error('已达最大 220㎡ 旗舰规模')
 }else if(a==='build_floor'){
 const fm=s.floorMeta
 if(p.zone){
  const zspec=BD.FLOOR_ZONES.find(z=>z.key===p.zone),bpIdx=p.blueprint??0
  check(zspec&&int(bpIdx,0,4),'无效楼层区域或蓝图示例')
  check(p.confirmLock===true,'请确认：选定此楼层装修风格后不可撤回更改')
  check(Object.keys(fm).length<9,'已达 9 层高楼建造上限')
  const curZoneCnt=Object.values(fm).filter(m=>m.zone===p.zone).length
  check(curZoneCnt<zspec.maxFloors,'「'+zspec.name+'」最多仅可建设 '+zspec.maxFloors+' 层')
  let fl,lbl
  if(zspec.isBasement){fl=0;lbl='B1'}
  else{const above=Object.values(fm).filter(m=>m.floor>=1).map(m=>m.floor);fl=Math.max(...above)+1;lbl=fl+'F'}
  check(!fm[fl],'该楼层已存在')
  const bp=BD.FLOOR_BLUEPRINTS[p.zone][bpIdx]
  debit(zspec.cost)
  fm[fl]={floor:fl,label:lbl,zone:p.zone,blueprint:bpIdx,theme:bp.theme,locked:true,rackLimit:bp.rackLimit,orientation:bp.orientation,readyAt:now+zspec.waitSec}
  s.floorLayouts[fl]=bp.layout.map(x=>[...x])
  s.hasBasement=!!fm['0']
  if(fl>s.floors)s.floors=fl
  if(fl>=2)s.transit.escalator=true
  if(fl>=3||fl===0)s.transit.elevator=true
  s.last='🏗 '+lbl+' · '+zspec.short+'（'+bp.name+'）开工装修中（约 '+zspec.waitSec+'s，可看广告跳过）'
 }else{
  const fl=p.floor;check((fl===2||fl===3)&&fl===s.floors+1,'请按顺序逐层扩建（2F → 3F）')
  debit(fl===2?960:1480);s.floors=fl
  const zkey=fl===2?'men':'kids',bp=BD.FLOOR_BLUEPRINTS[zkey][0]
  fm[fl]={floor:fl,label:fl+'F',zone:zkey,blueprint:0,theme:bp.theme,locked:true,rackLimit:bp.rackLimit,orientation:bp.orientation,readyAt:0}
  s.floorLayouts[fl]=bp.layout.map(x=>[...x])
  if(fl===2){s.transit.escalator=true;s.last='🎉 2F 男装与配饰馆建成 · 已开通 3D 自动扶梯！'}
  else{s.transit.elevator=true;s.last='🎉 3F 童装与高定沙龙建成 · 已开通 3D 观光电梯！'}
 }
 }else if(a==='skip_build'){
 const meta=s.floorMeta[p.floor]
 check(meta&&(meta.readyAt||0)>now,'该楼层已完工，无需加速')
 meta.readyAt=0;s.satisfaction=Math.min(100,s.satisfaction+1)
 s.last='📺 广告加速完成 · '+meta.label+' 装修瞬间完工开放！'
 }else if(a==='build_transit'){
 check((p.kind==='escalator'||p.kind==='elevator')&&!s.transit[p.kind],'该设施已建成')
 debit(p.kind==='escalator'?420:680);s.transit[p.kind]=true
 s.last=(p.kind==='escalator'?'3D 自动扶梯':'3D 玻璃观光电梯')+'已安装启用！'
 }else if(a==='switch_floor'){
 const meta=s.floorMeta[p.floor]
 check(Number.isInteger(p.floor)&&meta,'该楼层尚未开放')
 check(now>=(meta.readyAt||0),meta.label+' 正在装修中（剩余 '+Math.ceil(meta.readyAt-now)+'s），可等待或点击看广告跳过')
 s.currentFloor=p.floor
 const zname=BD.FLOOR_ZONES.find(z=>z.key===meta.zone)?.name||meta.label
 s.last='已乘梯抵达 '+meta.label+' · '+zname
 }else if(a==='sign_wholesaler'){
 const ws=BD.WHOLESALERS.find(x=>x.id===p.wid)
 check(ws&&!s.wholesalers.includes(p.wid),'无效批发商或已签约')
 check(s.level>=ws.lvl,'需店铺 Lv.'+ws.lvl+' 方可签约「'+ws.name+'」')
 debit(ws.signCost);s.wholesalers.push(p.wid)
 s.last='🤝 已签约「'+ws.name+'」· '+ws.perk
 }else if(a==='buy_fabric'){
 const qty=p.qty??1
 check(s.wholesalers.includes('W12')&&int(qty,1,10),'请先签约 W12 面料辅料批发（每次 1–10 卷）')
 debit(45*qty);s.fabricRolls=(s.fabricRolls||0)+qty
 s.last='🧵 已采买高定面料卷 ×'+qty+'（当前库存 '+s.fabricRolls+' 卷 · 原创复产自动增产 +4 件）'
 }else if(a==='buy_clearance'){
 check(s.wholesalers.includes('W13'),'请先签约 W13 尾货清仓批发')
 debit(160)
 const pool=BD.CATALOG_200.slice(6),seed=s.day*17+(s.clearanceLots||0)*13+s.sold
 const picked=[0,1,2].map(k=>pool[(seed+k*29)%pool.length])
 for(const it of picked){
  if(!s.extUnlocked.includes(it.id)){s.extUnlocked.push(it.id);s.extPrice[it.id]??=it.price}
  s.extShelf[it.id]=(s.extShelf[it.id]||0)+4
 }
 s.clearanceLots=(s.clearanceLots||0)+1
 s.last='📦 55折尾货盲盒开箱：'+picked.map(x=>x.name).join('、')+'（各 +4 件已入架！）'
 }else if(a==='unlock_catalog'){
 const totalSkus=BD.CATALOG_200.length
 if(p.dept!==undefined){
  check(int(p.dept,0,BD.DEPTS.length-1),'无效分区')
  const locked=BD.CATALOG_200.filter(x=>x.dept===p.dept&&x.id>=6&&!s.extUnlocked.includes(x.id)).map(x=>x.id)
  check(locked.length,'该分区商品已全部解锁')
  const batch=locked.slice(0,10);debit(220)
  for(const cid of batch){s.extUnlocked.push(cid);s.extPrice[cid]??=BD.CATALOG_200[cid].price;s.extShelf[cid]=(s.extShelf[cid]||0)+2}
  s.last='已解锁 '+BD.DEPTS[p.dept].name+' '+batch.length+' 款新品并试陈列上架！'
 }else{
  const cid=p.id;check(int(cid,6,totalSkus-1)&&!s.extUnlocked.includes(cid),'款式无效或已解锁')
  const item=BD.CATALOG_200[cid];debit(Math.max(35,item.cost))
  s.extUnlocked.push(cid);s.extPrice[cid]=item.price;s.extShelf[cid]=2
  s.last='已签约「'+item.name+'」· 首批样衣已陈列'
 }
 }else if(a==='buy_ext'){
 const totalSkus=BD.CATALOG_200.length,cid=p.id,qty=p.qty,delivery=p.delivery||'instant'
 check(int(cid,6,totalSkus-1)&&s.extUnlocked.includes(cid)&&int(qty,1,30),'请先解锁该款（订货 1-30 件）')
 const item=BD.CATALOG_200[cid],ws=BD.WHOLESALERS.find(x=>x.id===item.wholesaler)||BD.WHOLESALERS[0]
 if(delivery==='next_day'){
  check(s.wholesalers.includes(ws.id),'次日特惠需先签约 '+ws.id+' '+ws.name)
  check(qty>=ws.moq,ws.name+' 次日特惠起订量为 '+ws.moq+' 件')
  debit(money(money(item.cost*ws.nextDayRate)*qty))
  s.extOrders.push({id:cid,qty,day:s.day+1,wid:ws.id})
  s.last='🚚 已向 '+ws.name+' 下单 '+item.name+' ×'+qty+'（次日'+Math.round(ws.nextDayRate*100)+'折，明天开门自动到货！）'
 }else{
  debit(item.cost*qty)
  if(s.staff.some(st=>st.role==='merchandiser')){s.extShelf[cid]=(s.extShelf[cid]||0)+qty;addStaffXp(s,8);s.last='理货员已将 '+item.name+' ×'+qty+' 直接上架！'}
  else{s.extStock[cid]=(s.extStock[cid]||0)+qty;s.last='已订购 '+item.name+' ×'+qty+' · 点击一键理货上架'}
 }
 }else if(a==='stock_ext'){
 const cid=p.id;check(int(cid,6,BD.CATALOG_200.length-1)&&(s.extStock[cid]||0)>0,'暂无待上架库存')
 const qty=s.extStock[cid];delete s.extStock[cid];s.extShelf[cid]=(s.extShelf[cid]||0)+qty;addStaffXp(s,6)
 s.last='「'+BD.CATALOG_200[cid].name+'」×'+qty+' 已陈列上架'
 }else if(a==='price_ext'){
 const cid=p.id,val=p.value;check(int(cid,6,BD.CATALOG_200.length-1)&&s.extUnlocked.includes(cid)&&Number.isFinite(val)&&val>=1&&val<=999,'无效标价')
 s.extPrice[cid]=money(val);s.last='「'+BD.CATALOG_200[cid].name+'」新标价 ¥'+s.extPrice[cid]
 }else if(a==='hire_staff'){
 const fl=p.floor??s.currentFloor??1,spec=BD.STAFF_ROLES.find(r=>r.id===p.role)
 check(spec&&s.staff.length<12&&s.floorMeta[fl],'岗位无效、人手已满或楼层未开放')
 debit(spec.hireCost)
 const used=new Set(s.staff.map(st=>st.name)),nm=BD.STAFF_NAMES.find(n=>!used.has(n))||('顾问'+(s.staff.length+1))
 s.staff.push({id:'st_'+id().slice(0,6),name:nm,role:p.role,level:1,xp:0,floor:fl})
 s.last='🎉 '+nm+'（'+spec.name+'）已入职 '+s.floorMeta[fl].label+'！'
 }else if(a==='train_staff'){
 const st=s.staff.find(x=>x.id===p.id);check(st&&st.level<10,'员工不存在或已满级')
 debit(90);st.xp+=45;while(st.xp>=100&&st.level<10){st.xp-=100;st.level++}
 s.last='🎓 '+st.name+' 完成特训 · 当前 Lv.'+st.level+'（经验 '+st.xp+'/100）'
 }else if(a==='assign_staff'){
 const st=s.staff.find(x=>x.id===p.id);check(st&&Number.isInteger(p.floor)&&s.floorMeta[p.floor],'无效调岗目标')
 st.floor=p.floor;s.last=st.name+' 已调任至 '+s.floorMeta[p.floor].label+' 值守'
 }else if(a==='claim_commission'){
 const spec=BD.COMMISSIONS.find(x=>x.id===p.id)
 check(spec&&!s.commissions.includes(p.id)&&commissionReady(s,p.id),'该剧情委托尚未达成或已领取')
 s.commissions.push(p.id);me.cash=money(me.cash+spec.rewardCash);s.satisfaction=Math.min(100,s.satisfaction+spec.rewardSat)
 s.reviews++;s.level=1+Math.floor(s.reviews/2);addStaffXp(s,spec.rewardXp)
 s.last='📜 完成「'+spec.title+'」· +¥'+spec.rewardCash+' · 全员熟练度 +'+spec.rewardXp
 }else if(a==='fashion_show'){
 check(now>=(s.showUntil||0)-4,'T 台大秀正在进行中，请稍候')
 s.showUntil=now+22;s.showCount=(s.showCount||0)+1;s.vipCount=(s.vipCount||0)+1
 s.boost=Math.min(30,s.boost+12);s.satisfaction=Math.min(100,s.satisfaction+8)
 const bonus=120+(s.hasBasement?60:0)+10*s.staff.filter(st=>st.role==='stylist').reduce((v,st)=>v+st.level,0)
 me.cash=money(me.cash+bonus);s.sales=money(s.sales+bonus);s.totalSales=money(s.totalSales+bonus);s.profit=money(s.profit+bonus)
 addStaffXp(s,15);s.last='✨ 3D 霓裳 T 台走秀开幕！票房 +¥'+bonus+' · VIP +1 · 满意度 +8'
 }else if(a==='place_floor'){
 const fl=String(p.floor),meta=s.floorMeta[fl];check(meta&&fl!=='1','楼层未解锁')
 check(p.items.length<=(meta.rackLimit||24),'该楼层蓝图上限 '+(meta.rackLimit||24)+' 组设施')
 layout(p.items,extra,s,false);s.floorLayouts[fl]=p.items;s.revision++;s.last=meta.label+' 3D 布局已保存'
 }else if(a==='ambiance'){
 if(p.theme!==undefined){check(int(p.theme,0,9),'无效主题');s.theme=p.theme;s.decorChanged=true}
 if(p.lightMode!==undefined){check(int(p.lightMode,0,3),'无效灯光');s.lightMode=p.lightMode}
 s.last='店内光影与装潢氛围已切换'
 }else if(a==='clock'){
 if(p.speed!==undefined){check([0,1,2,4].includes(p.speed),'无效流速');s.clockSpeed=p.speed;s.last='营业时钟已'+(p.speed===0?'暂停':'调至 '+p.speed+'× 流速')}
 if(p.skip!==undefined){check(int(p.skip,1,180),'无效快进');s.clockElapsed=Math.round((s.clockElapsed+p.skip)*100)/100;s.last='营业时间快进 '+p.skip+' 分钟';if(!s.closed&&s.clockElapsed>=duration(s))settle(me,s)}
 }else if(a==='post'){
 check(roles.includes(p.role)&&active.length<3&&!active.some(j=>j.role===p.role)&&int(p.pay,5,60),'岗位或工钱不可用')
 if(p.role==='收银')check(g.ok,'请先满足顾客预算和库存')
 if(p.role==='补货')check(!c&&s.stock.some((v,k)=>v&&s.shelf[k]<capacity(s,k)))
 if(p.role==='整理')check(Object.values(s.trials).some(t=>t.state==='left'),'暂无待整理衣物')
 if(p.role==='裁剪')check(!s.repair)
 if(p.role==='宣传')check(!s.posted)
 if(p.role==='推销')check(s.shelf.some(q=>q>0),'货架上暂无可推销的服装')
 const shift=!!p.shift&&p.role==='收银',left=p.pay*(shift?12:1)
 debit(left);jobs.push({owner:u,worker:null,role:p.role,id:id(),at:me.at,until:now+300,shift,pay:p.pay,left});s.last='已托管 '+left+' 金币'
 }else if(a==='layout'){
 check(!c&&int(p.theme,0,9)&&s.revision===p.revision)
 layout(p.items,extra,s);s.layout=p.items
 s.shelf.forEach((qty,i)=>{const v=Math.max(0,qty-capacity(s,i));s.stock[i]+=v;s.shelf[i]-=v})
 if(p.theme!==s.theme)s.decorChanged=true
 s.ticket=null;s.theme=p.theme;s.revision++;s.last='布局已保存'
 }else if(a==='rush'){
 check(!s.peak);s.peak=now
 while(s.arrivals.length<n+10)s.arrivals.push(now+20)
 for(let k=n;k<s.arrivals.length;k++)s.arrivals[k]=Math.min(s.arrivals[k],now+(k-n)*2)
 s.last='高峰开始 · 排队过久会降低满意度，顾客不会离开'
 }else if(a==='expand'){
 check(!s.expanded&&!c&&p.gesture==='build');debit(360);s.expanded=true;s.scale=Math.max(1,s.scale||0);s.revision++;s.last='新店面已开放'
 }else if(a==='label'){
 check(!w&&allowed(s,j)&&s.layout.some(x=>sku(x)===j&&near(x[1],x[2])),'请靠近对应价签')
 check(!cashier&&Number.isFinite(p.value)&&money(p.value)===p.value&&p.value>=1&&p.value<=999,'请检查金额或收银委托')
 if(j>=baseCount){check(validName(p.name),'请输入 1–12 字的款名');s.designs[j].name=p.name.trim()}
 s.price[j]=p.value;s.ticket=null;s.last='价签已更新'
 }else if(a==='reproduce'){
 check(int(j,baseCount,s.designs.length-1)&&p.gesture==='sew')
 const bonusRoll=(s.fabricRolls||0)>0?4:0
 if(bonusRoll)s.fabricRolls--
 s.stock[j]+=10+bonusRoll;s.last='★ '+s.designs[j].name+' · 复产 '+(10+bonusRoll)+' 件'+(bonusRoll?'（消耗1卷W12面料+4）':'')
 }else if(a==='design'){
 let q=p.design
 check(int(j,0,baseCount-1)&&p.gesture==='sew'&&typeof q.color==='string'&&/^#[0-9a-f]{6}$/i.test(q.color)&&int(q.pattern,0,3)&&[q.sleeve,q.length,q.trim].every(v=>int(v,0,2))&&validInk(q.motif))
 const spec={kind:j,color:q.color,pattern:q.pattern,sleeve:q.sleeve,length:q.length,trim:q.trim,motif:q.motif}
 check(s.price.length<70,'原创款目录已满')
 const name=p.name||'原创 '+(s.price.length-baseCount+1)
 check(validName(name),'请输入 1–12 字的款名')
 s.designs.push({...spec,name:name.trim()});s.price.push(base[j]);s.shelf.push(0);s.stock.push(10)
 s.last='★ '+name+' · 版型已保存，入库 10 件'
 }else if(a==='buy'||a==='price'){
 check(allowed(s,j),'请先签约供应商')
 if(a==='buy'){
 check(j<baseCount&&int(p.qty,1,30),'原创款仅限店内制作，订货范围 1–30 件')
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
 }else if(a==='photo'){
 check(s.layout.some(x=>x[0]===11),'请先购买并摆放花间打卡花墙')
 check(now>=s.photoAt,'花墙闪光灯正在充电，请稍候')
 s.photoAt=now+8;s.photoCount++;s.boost=Math.min(24,s.boost+4);s.satisfaction=Math.min(100,s.satisfaction+3)
 s.sales=money(s.sales+20);s.totalSales=money(s.totalSales+20);s.profit=money(s.profit+20);me.cash=money(me.cash+20)
 s.last='花墙打卡留影完成 · 收益 +¥20，满意度 +3，预算 +4'
 }else if(a==='serve_tea'){
 check(s.layout.some(x=>x[0]===12),'请先购买并摆放香氛茶歇吧台')
 check(now>=s.teaAt,'现泡香氛茶正在冲煮，请稍候')
 s.teaAt=now+12;s.teaCount++;s.penalized=[];s.satisfaction=Math.min(100,s.satisfaction+6)
 s.last='奉上香氛茶歇 · 全场顾客舒缓满意（满意度 +6）'
 }else if(a==='self_checkout'){
 check(s.layout.some(x=>x[0]===8),'请先购买并摆放自助收银机')
 check(now>=s.selfAt,'自助收银机正在复位，请稍候')
 check(s.arrivals[n]+24<=now&&g.ok,'暂无可自助结账的顾客')
 const v=money(g.basket.reduce((sum,k)=>sum+s.price[k],0))
 const expense=g.basket.reduce((sum,k)=>sum+(cost[k]||0),0)
 for(const k of g.basket)s.shelf[k]--
 const delta=g.mood==='happy'?(s.peak?4:2):g.mood==='neutral'?1:-3
 s.satisfaction=Math.max(0,Math.min(100,s.satisfaction+delta))
 depart(s,true);s.sales=money(s.sales+v);s.totalSales=money(s.totalSales+v);s.profit=money(s.profit+v-expense);owner.cash=money(owner.cash+v)
 s.selfUsed++;s.selfAt=now+5;s.last='自助收银完成 '+g.basket.length+' 件 +'+v
 }else if(['scan','pack','收银','skip'].includes(a)){
 check(p.n===n&&s.arrivals[n]+24<=now,'顾客还未到达或已离开')
 if(a==='skip'){check(!cashier||cashier.shift&&cashier.worker&&!g.ok);depart(s,false);s.satisfaction=Math.max(0,s.satisfaction-4);s.last='客人去了邻店（满意度 −4）'}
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
 const bonus=s.layout.some(x=>x[0]===9)&&n%3===2?15:0
 for(const j of g.basket)s.shelf[j]--
 const delta=g.mood==='happy'?(s.peak?4:2):g.mood==='neutral'?1:-3
 s.satisfaction=Math.max(0,Math.min(100,s.satisfaction+delta))
 depart(s,true);s.sales=money(s.sales+t.value+bonus);s.totalSales=money(s.totalSales+t.value+bonus);s.profit=money(s.profit+t.value-expense+bonus);owner.cash=money(owner.cash+t.value+bonus);s.last='成交 '+lines.length+' 件 +'+t.value+(bonus?' · 扭蛋 +'+bonus:'')
 }
 }else if(role==='裁剪'){
 check(now>=s.clientAt,'顾客还没到或已完成')
 let r=s.repair
 if(a==='receive'){check(!r);s.repair={stage:'place',job};return view()}
 check(r&&r.job===job&&r.stage===a)
 if(a==='place'){r.stage='stitch';return view()}
 if(a==='stitch'){check(p.kind===(s.day+s.cut)%4,'请再听听客人的需求');r.stage='裁剪';r.ready=now+2.6;return view()}
 check(now>=r.ready);s.repair=null;s.cut++;s.reviews++;s.level=1+Math.floor(s.reviews/2);s.satisfaction=Math.min(100,s.satisfaction+4);s.clientAt=now+6;owner.cash=money(owner.cash+55);s.profit=money(s.profit+55);s.sales=money(s.sales+55);s.totalSales=money(s.totalSales+55);s.last='改衣 +55 · 好评 +1 · 店铺 Lv.'+s.level
 }else if(a==='宣传'){
 check(!s.posted);s.posted=true;s.boost=Math.min(24,s.boost+10);s.promoUntil=now+28;s.last='喇叭街头宣传启动 · 今日顾客预算 +10'
 }else if(a==='poster'){
 check(allowed(s,j),'请先签约该款货源')
 s.poster={i:j,at:now}
 if(!s.posterBoost){s.posterBoost=true;s.boost=Math.min(24,s.boost+6);s.satisfaction=Math.min(100,s.satisfaction+2)}
 s.last='店外宣传海报已挂出 · 客流预算提升'
 }else if(a==='推销'){
 const pick=j??i
 check(allowed(s,pick)&&s.shelf[pick]>0,'请挑选货架上有货的服装进行推销')
 check(now>=s.pitchUntil-6,'刚推销过一轮，请稍候再试')
 s.pitchUntil=now+18;s.pitchSku=pick;s.pitchCount++;s.boost=Math.min(24,s.boost+6);s.satisfaction=Math.min(100,s.satisfaction+3);s.last='店员持衣推销成功 · 满意度 +3，顾客预算 +6'
 }else if(a==='gacha'){
 check(s.layout.some(x=>x[0]===9),'请先购买并摆放花间扭蛋机')
 check(s.gachaCount<8,'今日扭蛋次数已用完，明天再来')
 if(s.gachaCount>0)debit(25)
 const roll=(s.day*13+s.gachaCount*7+s.sold)%4
 s.gachaCount++
 let prize
 if(roll===0){me.cash=money(me.cash+55);s.profit=money(s.profit+55);prize={tier:0,title:'金币福袋',desc:'获得 ¥55 营业彩金',color:'#e8b85b',at:now}}
 else if(roll===1){s.reviews++;s.level=1+Math.floor(s.reviews/2);prize={tier:1,title:'好评徽章',desc:'店铺好评 +1（当前 Lv.'+s.level+'）',color:'#5fa382',at:now}}
 else if(roll===2){s.boost=Math.min(24,s.boost+8);s.satisfaction=Math.min(100,s.satisfaction+5);prize={tier:2,title:'人气礼券',desc:'顾客预算 +8 · 满意度 +5',color:'#d97a63',at:now}}
 else{me.cash=money(me.cash+80);s.profit=money(s.profit+80);s.satisfaction=Math.min(100,s.satisfaction+4);prize={tier:3,title:'限定金蛋',desc:'惊喜大奖 ¥80 · 满意度 +4',color:'#f4c95d',at:now}}
 s.lastGacha=prize;s.last='扭蛋开出「'+prize.title+'」· '+prize.desc
 }else if(a==='story'){
 const ch=p.chapter
 check(int(ch,0,4)&&!s.stories.includes(ch),'剧情章节无效或已领取')
 check(storyReady(me,s,ch),'尚未达成该章节目标')
 s.stories.push(ch)
 const reward=[120,200,320,480,888][ch]
 me.cash=money(me.cash+reward)
 s.reviews+=2;s.level=1+Math.floor(s.reviews/2)
 if(ch===4)s.satisfaction=100
 else s.satisfaction=Math.min(100,s.satisfaction+[5,8,5,5,0][ch])
 s.last='剧情第 '+(ch+1)+' 章达成 · 奖励 ¥'+reward+' · 店铺升至 Lv.'+s.level
 }else if(a==='hours'){
 check(Array.isArray(p.hours)&&p.hours.length===2&&p.hours.every(v=>int(v,0,1439))&&p.hours[0]!==p.hours[1],'开门与打烊时间不能相同')
 s.hours=p.hours;s.last='营业时间已更新（与现实时间无关）'
 if(!s.closed&&s.clockElapsed>=duration(s))settle(me,s)
 }else if(a==='close'){
 settle(me,s)
 }else if(a==='open'){
 check(s.closed)
 const nd=s.day+1,nextS=shop(now,nd,{...s,last:'新一天开始'})
 let delivered=0
 nextS.extOrders=(s.extOrders||[]).filter(eo=>{
  if(eo.day<=nd){nextS.extShelf[eo.id]=(nextS.extShelf[eo.id]||0)+eo.qty;delivered+=eo.qty;return false}
  return true
 })
 if(delivered)nextS.last='新一天开始 · 批发商次日特惠货已到店上架（+'+delivered+' 件）'
 me.shops[me.at]=nextS
 }else if(a==='branch'){
 check(me.shops.length<3,'已达 3 间连锁分店上限');debit(me.shops.length===1?1400:2200);me.shops.push(shop(now));me.at=me.shops.length-1
 }else if(a==='switch'){check(me.shops.length>=2);me.at=int(p.to,0,me.shops.length-1)?p.to:(me.at+1)%me.shops.length}
 else throw Error('未知操作')
 if(w?.shift){w.left-=w.pay;me.cash=money(me.cash+w.pay);me.earned=money(me.earned+w.pay);s.profit=money(s.profit-w.pay);s.wage=money(s.wage+w.pay);if(!w.left)finish(w)}
 else if(w)finish(w,true)
 return view()
}
