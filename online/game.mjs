import '../public/catalog.js'
import '../public/display.js'
import balanceCfg from '../config/balance.json' with {type:'json'}
import inviteCfg from '../config/online_invite.json' with {type:'json'}
import floorsCfg from '../config/floors_styles.json' with {type:'json'}
import branchesCfg from '../config/branches.json' with {type:'json'}
// Room state is committed atomically by the caller only when this function succeeds.
// Schema-safe migration preserves all existing player progress across version upgrades.
const BD=globalThis.BOUTIQUE_DATA
const base=[68,88,118,142,168,208],cost=[34,46,60,72,86,105],baseCount=6,fixtureCount=11,totalFixtures=BD.FIXTURES_60.length
const supplierLvl=balanceCfg.supplierLevels,supplierCost=balanceCfg.supplierCosts
const fixtureLvl=balanceCfg.fixtureLevels,fixtureCost=balanceCfg.fixtureCosts
const roles=['收银','补货','裁剪','宣传','设计','整理','推销']
const coopRoleNames=inviteCfg.allowed_jobs
function simpleHashHex(str){
 let h=2166136261>>>0
 for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)>>>0}
 let h2=0x9e3779b9>>>0
 for(let i=str.length-1;i>=0;i--){h2^=str.charCodeAt(i);h2=Math.imul(h2,2246822519)>>>0}
 return (h.toString(16).padStart(8,'0')+h2.toString(16).padStart(8,'0')).toUpperCase()
}
const makePid=u=>'RK-'+simpleHashHex(String(u)).slice(0,6)
const platformSubsidy=seed=>8+(parseInt(simpleHashHex(String(seed)).slice(0,8),16)%28)
const legacyStyleMap={women_atelier:'f_women_french',men_savile:'f_men_british',kids_cloud:'f_kids_cloud',jewelry_vault:'f_jewel_versailles',acc_gallery:'f_acc_buyer',omni_minimal:'f_general_milan',omni_guofeng:'f_general_liuli'}
const staffDailyWage=st=>BD.STAFF_ROLES.find(r=>r.id===st.role)?.dailyWage??80
const dayKeyOf=now=>new Date(now*1000).toISOString().slice(0,10)
function check(ok,msg='操作已失效，请重新操作',code=null){
 if(!ok){const e=Error(msg);if(code)e.code=code;throw e}
}
function ensureUser(users,u){
 if(!users[u]){
  const n=Object.keys(users).length
  check(n<256,'当前房间已满，请另开房间')
  users[u]={name:n?'时尚分号 '+(n+1):'人靠衣装',cash:880,shops:[],at:0,earned:0}
 }
 const acc=users[u]
 acc.pid??=makePid(u)
 acc.guideSeen??=false
 acc.speedLevel??=1
 acc.soldBranches??=[]
 acc.friends??={}
 acc.blocked??={}
 acc.friendRequests??=[]
 acc.notices??=[]
 acc.subsidyDay??=''
 acc.subsidyCountToday??=0
 acc.adSkipDay??=''
 acc.adSkipCountToday??=0
 acc.adReliefDay??=''
 acc.adReliefCountToday??=0
 acc.adBonusDay??=''
 acc.adBonusCountToday??=0
 acc.adGachaDay??=''
 acc.adGachaCountToday??=0
 acc.adRushDay??=''
 acc.adRushCountToday??=0
 acc.usedAdReceipts??=[]
 acc.rateableCoops??=[]
 acc.transfers??=[]
 acc.brandReviews??=Math.max(0,...(acc.shops||[]).map(sh=>sh.reviews||0))
 acc.brandLevel=Math.max(1,1+Math.floor(acc.brandReviews/2))
 acc.sharedSuppliers??=[...new Set((acc.shops||[]).flatMap(sh=>sh.suppliers||[0]))].sort((a,b)=>a-b)
 if(!acc.sharedSuppliers.length)acc.sharedSuppliers=[0]
 acc.sharedWholesalers??=[...new Set((acc.shops||[]).flatMap(sh=>sh.wholesalers||['W01','W02','W03']))].sort()
 if(!acc.sharedWholesalers.length)acc.sharedWholesalers=['W01','W02','W03']
 acc.sharedExtUnlocked??=[...new Set((acc.shops||[]).flatMap(sh=>sh.extUnlocked||[]))].sort((a,b)=>a-b)
 return acc
}
function syncAccountShared(acc){
 const sups=new Set(acc.sharedSuppliers||[0])
 const wss=new Set(acc.sharedWholesalers||['W01','W02','W03'])
 const exts=new Set(acc.sharedExtUnlocked||[])
 for(const sh of acc.shops||[]){
  for(const x of sh.suppliers||[])sups.add(x)
  for(const x of sh.wholesalers||[])wss.add(x)
  for(const x of sh.extUnlocked||[])exts.add(x)
 }
 acc.sharedSuppliers=[...sups].sort((a,b)=>a-b)
 acc.sharedWholesalers=[...wss].sort()
 acc.sharedExtUnlocked=[...exts].sort((a,b)=>a-b)
 acc.brandReviews=Math.max(0,acc.brandReviews||0)
 acc.brandLevel=Math.max(1,1+Math.floor(acc.brandReviews/2))
 for(const sh of acc.shops||[]){
  sh.suppliers=[...acc.sharedSuppliers]
  sh.wholesalers=[...acc.sharedWholesalers]
  sh.extUnlocked=[...acc.sharedExtUnlocked]
  sh.extPrice??={}
  for(const cid of acc.sharedExtUnlocked){
   if(sh.extPrice[cid]===undefined&&cid<BD.CATALOG_200.length)sh.extPrice[cid]=BD.CATALOG_200[cid].price
  }
  sh.reviews=acc.brandReviews
  sh.level=acc.brandLevel
 }
}
function addBrandReviews(acc,delta){
 acc.brandReviews=Math.max(0,(acc.brandReviews||0)+delta)
 acc.brandLevel=Math.max(1,1+Math.floor(acc.brandReviews/2))
 for(const sh of acc.shops||[]){sh.reviews=acc.brandReviews;sh.level=acc.brandLevel}
}
function pushNotice(acc,text,now){
 acc.notices??=[]
 acc.notices.push({text,at:now})
 if(acc.notices.length>12)acc.notices=acc.notices.slice(-12)
}
export function inventoryAudit(s){
 const rows=s.price.map((_,i)=>{
  const fitting=Object.values(s.trials||{}).filter(t=>t.i===i&&['trying','left','returning'].includes(t.state)).length
  const transit=s.orders.filter(q=>q.i===i).reduce((sum,q)=>sum+q.qty,0)
  const warehouse=s.stock[i]+(s.cargo?.i===i?s.cargo.left:0)
  const self=(s.selfLanes||[]).reduce((n,l)=>n+l.lines.filter(([j])=>j===i).length,0)
  const shelf=s.shelf[i]+fitting, reserved=(s.tailorReserved?.[i]??0)+self+Object.values(s.offers||{}).filter(o=>!o.ext&&o.i===i).length
  const sold=s.ledgerSold[i], purchased=s.ledgerIn[i]
  const balanced=[warehouse,shelf,transit,reserved,sold,purchased].every(v=>Number.isSafeInteger(v)&&v>=0)&&purchased===warehouse+shelf+transit+reserved+sold
  return {i,purchased,warehouse,shelf,fitting,transit,reserved,self,sold,balanced}
 })
 const sums={}
 for(const field of ['purchased','warehouse','shelf','fitting','transit','reserved','self','sold'])
  sums[field]=rows.reduce((n,row)=>n+row[field],0)
 return {...sums,rows,balanced:rows.every(row=>row.balanced)}
}
const displayKinds=[0,1,2,3,6,7]
const smallShapes=new Set(['plant','mannequin','kiosk','gacha','mirror','photo','tea','glass_case','jewelry_case','fire_ext','tower','lamp','table','fountain'])
const smallKinds=[4,7,8,9,10,11,12,...BD.FIXTURES_60.slice(11).filter(f=>smallShapes.has(f.shape)).map(f=>f.id+2)]
const reachKinds=[0,1,2,3,6,7,8,9,11,12]
const isDisplayKind=k=>displayKinds.includes(k)||(k>=13&&k-2<totalFixtures&&BD.FIXTURES_60[k-2].cap>0)
const id=()=>crypto.randomUUID()
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
 function shop(now,day=1,old={}){
 return {price:[...base],setup:false,stock:[0,0,0,0,0,0],shelf:[3,0,0,0,0,0],ledgerIn:[3,0,0,0,0,0],ledgerSold:[0,0,0,0,0,0],expanded:false,scale:0,floors:1,currentFloor:1,hasBasement:false,transit:{escalator:false,elevator:false},floorMeta:{'1':{floor:1,label:'1F',zone:'women',styleId:'f_women_french',template:'T01',blueprint:0,theme:old.theme??0,locked:true,rackLimit:22,area:'180㎡',luxury:'★★★★★',orientation:'纵深对称双排',readyAt:0}},floorLayouts:{'2':[],'3':[]},previewFloor:null,usedStyleIds:['f_women_french'],extUnlocked:[],extStock:{},extShelf:{},extPrice:{},extOwned:{},wholesalers:['W01','W02','W03'],extOrders:[],fabricRolls:0,clearanceLots:0,staff:[],custodian:null,soldOutBranch:false,serviceDeskAt:0,serviceDeskCount:0,b1EventType:null,b1EventCount:0,commissions:[],showUntil:0,showCount:0,vipCount:0,decorChanged:false,theme:0,lightMode:0,revision:0,designs:[null,null,null,null,null,null],layout:[[0,-3,1,0]],suppliers:[0],owned:[1,0,0,0,0,0,0,0,0,0,0],orders:[],reviews:0,level:1,satisfaction:80,poster:null,stories:[],totalSales:0,streak:0,clockSpeed:1,_v11migrated:true,last:'欢迎来到《人靠衣装》',...old,
 started:now,lastTick:now,clockElapsed:0,closed:false,hours:old.hours||[600,1140],wage:0,day,sales:0,profit:0,sold:0,lost:0,cut:0,trials:{},penalized:[],posterBoost:false,promoUntil:0,pitchUntil:0,pitchSku:0,pitchCount:0,gachaCount:0,lastGacha:null,selfAt:0,selfUsed:0,selfLanes:[],selfDone:[],selfRevenue:0,photoAt:0,photoCount:0,teaAt:0,teaCount:0,posted:false,boost:0,cargo:null,ticket:null,repair:null,clientAt:now+6,depart:[],peak:0,arrivals:Array.from({length:4},(_,i)=>now+i*7-24)}
}
function migrateShop(s,now){
 s.lightMode??=0;s.satisfaction??=80;s.penalized??=[];s.poster??=null;s.posterBoost??=false
 s.promoUntil??=0;s.pitchUntil??=0;s.pitchSku??=0;s.pitchCount??=0
 s.gachaCount??=0;s.lastGacha??=null;s.selfAt??=0;s.selfUsed??=0
 s.selfLanes??=[];s.selfDone??=[];s.selfRevenue??=0
 s.photoAt??=0;s.photoCount??=0;s.teaAt??=0;s.teaCount??=0
 s.stories??=[];s.totalSales??=s.sales||0;s.clockElapsed??=0;s.clockSpeed??=1;s.lastTick??=now
 s.roomLocked??=false;s.coopPhrases??=[];s.coopAudit??=[];s.floorAudit??=[]
 s.pendingRecovery??=[]
 if(Array.isArray(s.layout)){
  const maxSku=Math.max(baseCount,(s.price||base).length)-1
  const kept=[]
  for(const item of s.layout){
   const badFx=!Array.isArray(item)||!int(item[0],0,totalFixtures+1)
   const badSku=!badFx&&item.length===5&&!int(item[4],0,maxSku)
   if(badFx||badSku)s.pendingRecovery.push({kind:badFx?'fixture':'sku',raw:item,reason:badFx?'未知设施编号，已暂存待恢复':'未知款式编号，已暂存待恢复',at:now})
   else kept.push(item)
  }
  if(kept.length!==s.layout.length)s.layout=kept
 }
 if(typeof s.lastTick==='number'&&now<s.lastTick-1){
  const shift=s.lastTick-now
  for(const lane of s.selfLanes)for(const k of ['started','arriveAt','payAt','finishAt'])lane[k]-=shift
  for(const e of s.depart||[])e[1]-=shift
  s.clockRollbackCount=(s.clockRollbackCount||0)+1
  for(const k of ['clientAt','photoAt','teaAt','promoUntil','pitchUntil','selfAt','serviceDeskAt','peak','started'])if(s[k]>now)s[k]=Math.max(now,s[k]-shift)
  if(s.repair?.ready>now)s.repair.ready=Math.max(now,s.repair.ready-shift)
  if(s.ticket?.expires>now)s.ticket.expires=Math.max(now,s.ticket.expires-shift)
  for(const q of (s.orders||[]))if(q.at&&q.at>now)q.at=Math.max(now,q.at-shift)
  for(const tr of Object.values(s.trials||{}))if(tr.at>now)tr.at=Math.max(now,tr.at-shift)
  if(Array.isArray(s.arrivals))s.arrivals=s.arrivals.map(a=>a>now?a-shift:a)
  s.lastTick=now
 }
 s.scale??=(s.expanded?1:0);s.floors??=1;s.currentFloor??=1
 s.transit??={escalator:false,elevator:false};s.floorLayouts??={'2':[],'3':[]}
 s.floorMeta??={}
 if(!s.floorMeta['1'])s.floorMeta['1']={floor:1,label:'1F',zone:'women',styleId:'f_women_french',template:'T01',blueprint:0,theme:s.theme||0,locked:true,rackLimit:22,area:'180㎡',luxury:'★★★★★',orientation:'纵深对称双排',readyAt:0}
 else{s.floorMeta['1'].styleId=legacyStyleMap[s.floorMeta['1'].styleId]||s.floorMeta['1'].styleId||'f_women_french';s.floorMeta['1'].template??='T01';s.floorMeta['1'].area??='180㎡';s.floorMeta['1'].luxury??='★★★★★'}
 for(const [kfl,zkey,stId,th] of [['2','men','f_men_british',2],['3','kids','f_kids_cloud',3]]){
  if(Number(kfl)<=s.floors&&!s.floorMeta[kfl])s.floorMeta[kfl]={floor:Number(kfl),label:kfl+'F',zone:zkey,styleId:stId,template:zkey==='men'?'T02':'T04',blueprint:0,theme:th,locked:true,rackLimit:20,area:zkey==='men'?'180㎡':'170㎡',luxury:'★★★★☆',orientation:zkey==='men'?'纵深西装长廊':'开阔圆弧动线',readyAt:0}
 }
 for(const m of Object.values(s.floorMeta)){
  if(legacyStyleMap[m.styleId])m.styleId=legacyStyleMap[m.styleId]
  m.template??='T01'
 }
 s.hasBasement=!!s.floorMeta['0']
 s.previewFloor??=null
 s.usedStyleIds=[...new Set(Object.values(s.floorMeta).filter(m=>m.floor>=1&&m.styleId).map(m=>m.styleId))].sort()
 s.wholesalers??=['W01','W02','W03'];s.extOrders??=[];s.fabricRolls??=0;s.clearanceLots??=0
 s.custodian??=null;s.soldOutBranch??=false;s.serviceDeskAt??=0;s.serviceDeskCount??=0;s.b1EventType??=null;s.b1EventCount??=0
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
 const nSkus=s.price.length,fitMap={}
 for(const t of Object.values(s.trials||{}))if(['trying','left','returning'].includes(t.state)&&int(t.i,0,nSkus-1))fitMap[t.i]=(fitMap[t.i]||0)+1
 if(!s.ledgerIn||!s.ledgerSold){
  s.ledgerSold=new Array(nSkus).fill(0)
  s.ledgerIn=Array.from({length:nSkus},(_,k)=>s.stock[k]+s.shelf[k]+(s.cargo?.i===k?s.cargo.left:0)+(fitMap[k]||0))
 }else{
  while(s.ledgerIn.length<nSkus){
   const k=s.ledgerIn.length
   s.ledgerSold.push(0)
   s.ledgerIn.push(s.stock[k]+s.shelf[k]+(s.cargo?.i===k?s.cargo.left:0)+(fitMap[k]||0))
  }
 }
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
 for(const k of [6,7,16,30,80,85,104,120,151,165,183,211,237,249,250,262,269,270,279]){extShelf[k]=6;extStock[k]=10}
 for(const x of BD.CATALOG_200.slice(6))extPrice[x.id]=x.price
 for(let k=11;k<60;k++)extOwned[k]=2
 const stB1=BD.B1_STYLES[0],st1=BD.UPPER_STYLES[0],st2=BD.UPPER_STYLES[1],st3=BD.UPPER_STYLES[2],st4=BD.UPPER_STYLES[4]
 const s=shop(now,1,{
 setup:true,expanded:true,scale:2,floors:4,currentFloor:1,hasBasement:true,transit:{escalator:true,elevator:true},
 level:8,reviews:15,satisfaction:98,theme:st1.theme,lightMode:1,decorChanged:true,
 suppliers:[0,1,2,3,4,5],owned:[4,4,3,3,3,3,2,2,3,2,2],
 wholesalers:['W01','W02','W03','W04','W05','W06','W07','W08','W09','W10','W11','W12','W13','W14'],fabricRolls:4,
 extUnlocked,extShelf,extStock,extPrice,extOwned,
 designs:[null,null,null,null,null,null,
  {kind:0,color:'#b5463a',pattern:1,length:1,sleeve:1,trim:2,motif:'0180409555807065558040',name:'醉桃春'},
  {kind:5,color:'#2a6a61',pattern:3,length:2,sleeve:2,trim:2,motif:'1170359050706550507035',name:'青鸾锦'}],
 price:[68,88,118,142,168,208,96,228],
 shelf:[6,6,6,6,6,1,6,1],stock:[14,14,14,12,14,11,12,11],
 layout:[[0,-3.5,-1.5,0,0],[3,-3.5,0.5,0,1],[20,-3.5,2.5,0,2],[3,-3.5,4.5,0,6],[19,-3.5,6.5,0,4],
  [7,3.0,-1.5,0,5],[7,4.5,-1.5,0,7],[19,3.5,0.5,0,3],
  [8,2.0,-1.5,0],[12,4.5,6.0,0],[10,4.5,7.0,0],[5,2.5,7.0,0],[4,-1.5,0.5,0],
  [39,4.5,8.0,0],[40,-2.0,7.5,0]],
 floorMeta:{
  '0':{floor:0,label:'B1',zone:'basement',styleId:stB1.id,blueprint:0,theme:stB1.theme,locked:true,rackLimit:stB1.rackLimit,area:stB1.area,luxury:stB1.luxury,orientation:stB1.orientation,readyAt:0},
  '1':{floor:1,label:'1F',zone:'women',styleId:st1.id,blueprint:0,theme:st1.theme,locked:true,rackLimit:st1.rackLimit,area:st1.area,luxury:st1.luxury,orientation:st1.orientation,readyAt:0},
  '2':{floor:2,label:'2F',zone:'men',styleId:st2.id,blueprint:0,theme:st2.theme,locked:true,rackLimit:st2.rackLimit,area:st2.area,luxury:st2.luxury,orientation:st2.orientation,readyAt:0},
  '3':{floor:3,label:'3F',zone:'kids',styleId:st3.id,blueprint:0,theme:st3.theme,locked:true,rackLimit:st3.rackLimit,area:st3.area,luxury:st3.luxury,orientation:st3.orientation,readyAt:0},
  '4':{floor:4,label:'4F',zone:'accessories',styleId:st4.id,blueprint:0,theme:st4.theme,locked:true,rackLimit:st4.rackLimit,area:st4.area,luxury:st4.luxury,orientation:st4.orientation,readyAt:0}
 },
 floorLayouts:{
  '0':stB1.layout.map(x=>[...x]),
  '2':[...st2.layout.map(x=>[...x]),[40,-3.5,3.5,0],[39,3.5,3.5,0]],
  '3':[...st3.layout.map(x=>[...x]),[48,-3.5,3.5,0],[12,3.5,3.5,0]],
  '4':[...st4.layout.map(x=>[...x]),[39,-3.5,3.5,0],[37,3.5,3.5,0]]
 },
 staff:[
  {id:'st1',name:'沈念安',role:'cashier',level:6,xp:40,floor:1},
  {id:'st2',name:'顾清辞',role:'stylist',level:7,xp:60,floor:1},
  {id:'st3',name:'林婉柔',role:'tailor',level:5,xp:20,floor:1},
  {id:'st4',name:'陆景明',role:'merchandiser',level:6,xp:30,floor:2},
  {id:'st5',name:'苏星禾',role:'promoter',level:5,xp:50,floor:1},
  {id:'st6',name:'温知夏',role:'barista',level:6,xp:70,floor:1}
 ],
 custodian:'st1',
 commissions:[],poster:{i:7,at:now},stories:[0,1,2],totalSales:3680,hours:[540,1260],
 last:'欢迎来到《人靠衣装》5 层精品旗舰店（B1~4F）· 8 层扩建、好友协作与连锁分店已就绪！'
 })
 Object.assign(s,{posterBoost:true,boost:16,promoUntil:now+45,pitchUntil:now+30,pitchSku:6,pitchCount:3,showUntil:0,showFloor:0,showCount:1,vipCount:12,vipPoints:45,
 afterSales:{id:'as_demo1',sku:0,size:'M',swapTo:'L',kind:'exchange',price:68,guest:'林女士'},
 trials:{2:{i:0,at:now-20,leave:true,state:'left'}},sold:12,sales:1420,profit:960,cut:4,clockElapsed:120,
 arrivals:[...Array.from({length:12},(_,k)=>now-60+k*2),now-30,now-25,now-16,now-11,now-5,now+2]})
 s.ledgerSold=new Array(s.price.length).fill(0)
 s.ledgerIn=s.price.map((_,k)=>s.stock[k]+s.shelf[k]+(k===0?1:0))
 return s
}
const sku=a=>a[4]??(a[0]<3?a[0]:-1)
const slotCap=globalThis.ShopDisplay.capacity
const capacity=(s,i)=>s.layout.reduce((sum,a)=>sum+(sku(a)===i?slotCap(a[0]):0),0)
const allowed=(s,i)=>int(i,0,s.price.length-1)&&(i>=baseCount||s.suppliers.includes(i))
const validName=v=>typeof v==='string'&&/^[一-鿿A-Za-z0-9 ·_-]{1,12}$/.test(v)&&v.trim().length>0
const validInk=m=>typeof m==='string'&&m.length<=2600&&(!m||m.split('.').every(row=>/^[0-4][0-2](?:[0-9a-f]{4})+$/.test(row)))
// M1 trial values. Only received merchandise enters weighted average cost.
import purchasing from '../config/suppliers.json' with {type:'json'}
function journal(s,kind,delta,balance,order=null){
 const b=s.books
 if(!b||!delta)return
 b.entries??=[]
 b.entries.push({seq:b.entries.length+1,minute:Math.floor(s.clockElapsed||0),kind,delta:money(delta),balance:money(balance),
  ...(order?{ref:order.id.slice(-6),sku:order.i,qty:order.qty}:{})})
}
function refund(account,s,q,amount){
 if(!amount)return
 account.cash=money(account.cash+amount)
 if(s.books)s.books.refunds=money((s.books.refunds||0)+amount)
}
function settleOrder(s,q,status,received,refundAmount,fee=0){
 s.orderHistory??=[]
 s.orderHistory.push({id:q.id,i:q.i,qty:q.qty,day:s.day,status,received,refund:refundAmount,fee})
 s.orderHistory=s.orderHistory.slice(-64)
 s.orders.splice(s.orders.indexOf(q),1)
 s.ledgerIn[q.i]-=q.qty-received
}
function unavailableRate(s){
 const listed=[...new Set(s.layout.map(sku).filter(i=>i>=0))]
 return listed.length?Math.round(100*listed.filter(i=>!s.shelf[i]).length/listed.length):0
}
function openBooks(account,s){
 s.books={day:s.day,cash:account.cash,reviews:account.brandReviews||0,orders:0,salesBySku:{},entries:[],refunds:0,fees:0}
}
function recordSale(s,basket){
 if(!s.books)return
 for(const i of basket)s.books.salesBySku[i]=(s.books.salesBySku[i]||0)+1
}
function dailySnapshot(account,s){
 const audit=inventoryAudit(s),books=s.books
 const assets=audit.rows.reduce((sum,r)=>sum+(r.warehouse+r.shelf+r.reserved)*stockCost(s,r.i),0)
 const incoming=s.orders.reduce((sum,q)=>sum+q.qty*(q.unit??cost[q.i]),0)
 const top=Object.entries(books?.salesBySku||{}).sort((a,b)=>b[1]-a[1])[0]
 const empty=[...new Set(s.layout.map(sku).filter(i=>i>=0&&!s.shelf[i]))]
 const shortage=unavailableRate(s)
 const advice=[]
 if(account.cash<0)advice.push('现金为负，建议优先在库存页清仓回款，并暂缓新增固定支出。')
 if(shortage>=balanceCfg.shortageWarnPct)advice.push('架上缺货率偏高（'+shortage+'%），建议提前订货并及时补满货架。')
 else if(empty.length)advice.push('部分在售款式已售罄，请尽快扛箱补货以免错失成交。')
 if(s.lost>=2)advice.push('今日流失 '+s.lost+' 位顾客，可核对定价是否高于客群预算。')
 if((s.satisfaction??80)<60)advice.push('顾客满意度偏低，建议增配舒适设施、加快收银并及时整理试衣间。')
 if(top&&top[1]>=2)advice.push('畅销款动销良好，可用次日九折整箱备货降低成本。')
 if(!advice.length)advice.push('当日经营平稳，继续保持合理定价与稳定补货节奏。')
 return {audit,entries:books?.entries?.slice()||[],refunds:books?.refunds||0,fees:books?.fees||0,shortage,assets:money(assets),incoming:money(incoming),empty,advice,top:top?[+top[0],top[1]]:null,
  cashClose:account.cash,cashOpen:books?.cash??null,orders:books?.orders??null,
  reputation:books?(account.brandReviews||0)-books.reviews:null}
}
function stockCost(s,i){return s.averageCost?.[i]??cost[i]??0}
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
 if(cid===3)return !!s.decorChanged||s.theme!==0||s.lightMode!==0
 if(cid===4)return (s.staff||[]).some(st=>st.level>=2||st.xp>0)
 if(cid===5)return (s.showCount||0)>=1
 return false
}
const duration=t=>(t.hours[1]-t.hours[0]+1440)%1440||1440
function advanceClock(s,now){
 migrateShop(s,now)
 const prev=s.lastTick;s.lastTick=now
 if(!s.setup||s.closed)return false
 const dt=Math.max(0,Math.min(now-prev,balanceCfg.clockMaxDtSeconds))
 if(s.clockSpeed>0)s.clockElapsed=Math.round((s.clockElapsed+dt*s.clockSpeed)*100)/100
 return s.clockElapsed>=duration(s)
}
function patience(s,k,now){
 const start=Math.max(s.arrivals[k]+24,s.peak||0)
 const wait=Math.max(0,now-start),extra=comfortBonus(s)
 const left=Math.ceil((s.peak?35:55)+extra-wait)
 return {seconds:Math.max(0,left),mood:left<=0?'angry':wait>=(s.peak?16:26)+extra?'neutral':'happy'}
}
function guestMood(s,k,now){
 if(k>=s.arrivals.length)return 'happy'
 const arrived=s.arrivals[k]+24
 if(now<arrived)return 'happy'
 return patience(s,k,now).mood
}
// Self-service can finish out of order. A customer ID remains stable until exit
// even while customers behind them pay and leave.
// A sample is only a display model until the shopper accepts it.
// Accepted merchandise is reserved at the quoted price until handover or cancellation.
function isOutfitPair(s,basket,i,ext){
 if(!basket?.length)return false
 if(ext){
  const item=BD.CATALOG_200[i]
  return !!(item&&item.dept>=3)
 }
 if(basket.includes(i))return false
 const grp=k=>{const bk=k<baseCount?k:(s.designs[k]?.kind??0);return [0,4,5].includes(bk)?'top':'bottom'}
 return basket.some(k=>grp(k)!==grp(i))
}
function releaseOffer(s,n,paid){
 const o=s.offers?.[n]
 if(!o)return {value:0,cost:0,pairBonus:0}
 delete s.offers[n]
 if(!paid){
  if(o.ext)s.extShelf[o.i]=(s.extShelf[o.i]||0)+1
  else restore(s,o.i)
  return {value:0,cost:0,pairBonus:0}
 }
 const pairBonus=o.pairBonus||0
 const seller=o.seller&&s.staff.find(st=>st.id===o.seller)
 if(seller){seller.paidItems=(seller.paidItems||0)+1;seller.paidSales=money((seller.paidSales||0)+o.price+pairBonus)}
 if(pairBonus)s.satisfaction=Math.min(100,s.satisfaction+2)
 if(o.ext){s.extSold??={};s.extSold[o.i]=(s.extSold[o.i]||0)+1}
 else{s.ledgerSold[o.i]++;recordSale(s,[o.i])}
 return {value:o.price,cost:o.cost,pairBonus}
}
function physicalOffer(s,me,p,now,layout,job){
 const {i,slot,ext,mode,target,point}=p
 const row=layout[slot],fl=s.currentFloor??1
 const staffMode=['guide','tea','desk'].includes(mode)
 const st=staffMode&&s.staff.find(e=>e.id===p.employee)
 if(staffMode){
  check(!job&&st&&(st.floor??1)===fl&&p.floor===fl&&st.role===({guide:'stylist',tea:'barista',desk:'promoter'})[mode],'员工不在岗')
  check(now>=(st.serviceAt||0),'服务冷却中')
  if(mode!=='guide'){
   check(mode==='tea'?layout.some(x=>x[0]===12):fl===1,'缺少服务设施')
   st.serviceAt=now+24;st.services=(st.services||0)+1
   s.satisfaction=Math.min(100,s.satisfaction+(mode==='tea'?3:2))
   s.careUntil=now+25
   return {served:true}
  }
 }
 const validPoint=q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite)
 check(validPoint(p.pos)&&int(slot,0,layout.length-1)&&row&&typeof ext==='boolean'&&Number.isInteger(i),'请重新选货')
 const shape=BD.FIXTURES_60[row[0]-2]?.shape
 const item=ext?BD.CATALOG_200[i]:null
 check(ext?i>=6&&item&&s.extUnlocked.includes(i)&&ShopDisplay.offerMatch(shape,item):sku(row)===i&&allowed(s,i),'此货柜没有该款')
 const stock=ext?s.extShelf:s.shelf
 check(stock[i]>0,'该款已售罄，请换一件')
 const context=JSON.stringify([p.at,s.day,job,fl,row,i,ext])
 if(mode==='sample'){
  check(Math.hypot(p.pos[0]-row[1],p.pos[1]-row[2])<=2.85,'请走近货柜')
  me.sample={context,token:id(),expires:now+300}
  return {token:me.sample.token}
 }
 if(!st)check(mode==='offer'&&me.sample?.context===context&&me.sample.token===p.sample&&now<me.sample.expires,'样品已失效，请重新拿取')
 if(!st)check(validPoint(point)&&Math.hypot(p.pos[0]-point[0],p.pos[1]-point[1])<=2.15&&Math.abs(point[0])<=5.4&&point[1]>=-3&&point[1]<=5+(s.scale>=2?6:s.expanded?3:0),'走近店内顾客再递出')
 const extra=int(target,-4,-1)
 check(extra||fl===1&&manualQueue(s).includes(target)&&s.arrivals[target]<=now&&s.ticket?.n!==target&&!['trying','returning'].includes(s.trials[target]?.state),'顾客正在忙或已离开')
 const offers=s.offers??={}
 check(!offers[target]&&(!extra||Object.values(offers).filter(o=>o.extra).length<4),'顾客已有推荐商品，请先完成结账')
 if(!st)check(now>=(s.offerAt||0),'请稍候再推荐')
 check(ext||stock[i]>(s.ticket?.lines||[]).filter(([k])=>k===i).length,'这件已锁定在收银单中')
 const price=ext?s.extPrice[i]??item.price:s.price[i]
 const fair=ext?item.price:base[s.designs[i]?.kind??i]
 const tgtBasket=extra?[]:visitor(s,now,target).basket
 const interested=!extra&&tgtBasket.includes(i)&&!ext
 const paired=!extra&&isOutfitPair(s,tgtBasket,i,ext)
 const caseOpen=ext&&item.dept===4&&(s.caseUnlockedUntil||0)>now
 const chance=Math.max(.15,Math.min(.92,.46+s.satisfaction*.002+(s.careUntil>now?.08:0)+(st?st.level*.008:0)+(interested?.10:0)+(paired?.10:0)+(caseOpen?.15:0)-Math.max(0,price/fair-1)*.4))
 const accepted=Math.random()<chance
 if(st){st.serviceAt=now+16;st.services=(st.services||0)+1}
 else s.offerAt=now+2.5
 if(!accepted)return {accepted:false}
 const n=extra?s.arrivals.length:target
 if(extra)s.arrivals.push(Math.max(now,s.arrivals.at(-1)??now))
 stock[i]--
 offers[n]={i,ext,price,cost:ext?item.cost:stockCost(s,i),extra,...(paired?{paired:true,pairBonus:12}:{})}
 if(st)offers[n].seller=st.id
 else delete me.sample
 s.pitchCount++;s.satisfaction=Math.min(100,s.satisfaction+2)
 return {accepted:true,n,price,paired}
}
function manualQueue(s){
 const absent=new Set([...s.selfDone,...s.selfLanes.map(l=>l.n)])
 const waiting=[]
 for(let n=s.sold+s.lost-s.selfDone.length;n<s.arrivals.length;n++)if(!absent.has(n))waiting.push(n)
 return waiting
}
function tickMood(s,now){
 if(!s.setup||s.closed)return
 for(const k of manualQueue(s)){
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
 for(const k of manualQueue(s)){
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
function checkFixtureSkuCompat(fixtureKind,skuId,designs=null,isExt=false){
 const fi=Math.max(0,fixtureKind-2)
 if(fi<0||fi>=totalFixtures)return
 const fx=BD.FIXTURES_60[fi]
 if(!fx||(fx.cap||0)<=0)return
 let item=null
 if(isExt){
  if(skuId<0||skuId>=BD.CATALOG_200.length)return
  item=BD.CATALOG_200[skuId]
 }else{
  if(skuId<baseCount)item=BD.CATALOG_200[skuId]
  else if(designs?.[skuId])item=BD.CATALOG_200[designs[skuId].kind]
  else return
 }
 if(item.high_value&&!fx.highValueOk)check(false,'高价值商品「'+item.name+'」必须陈列于玻璃防盗展示柜','E_HIGH_VALUE_UNLOCK')
 const conflict=globalThis.ShopDisplay.reason(fixtureKind,item)
 check(!conflict,conflict,'E_TAG_MISMATCH')
}
function warehouseCapacity(s){
 let extra=0
 for(const f of BD.FIXTURES_60){
  if(f.proto==='WAREHOUSE')extra+=(f.id<s.owned.length?s.owned[f.id]:(s.extOwned?.[f.id]||0))
 }
 return 240+extra*120
}
function floorStyleBonuses(s,now=0){
 let rep=0,bud=0
 const all=[...BD.UPPER_STYLES,...BD.B1_STYLES]
 for(const m of Object.values(s.floorMeta||{})){
  if(now&&now<(m.readyAt||0))continue
  const st=all.find(x=>x.id===m.styleId)
  if(st){rep+=st.reputation_bonus||0;bud+=st.budget_bonus||0}
 }
 return [rep,bud]
}
function visitor(s,now=null,n=manualQueue(s)[0],shelf=s.shelf){
 const all=[...new Set(s.layout.map(sku).filter(i=>i>=0))]
 const first=(n+s.day-1)%all.length
 let i=all.slice(first).concat(all.slice(0,first)).find(j=>shelf[j]>0)??all[first]
 const mb=j=>s.layout.some(a=>a[0]===7&&sku(a)===j)?4:0
 const [,floorBud]=floorStyleBonuses(s,now||0)
 const seg=BD.CUSTOMER_SEGMENTS[(n+s.day)%BD.CUSTOMER_SEGMENTS.length]
 const itemMeta=BD.CATALOG_200[s.designs[i]?.kind??i]
 const tagMatch=(itemMeta?.style_tags||[]).some(tg=>seg.tags.includes(tg))
 const segBonus=tagMatch?8:0
 const baseVal=base[s.designs[i]?.kind??i]
 const caseBonus=(s.caseUnlockedUntil||0)>(now||0)?20:0
 const budget=money(baseVal*seg.budgetMul+[6,0,-8,12,-4,8,0,-6,16,0,4,-2][n%12]+s.boost+mb(i)+staffBudgetBonus(s,now||0)+Math.min(24,floorBud)+segBonus+caseBonus)
 const basket=[i],limit=n%6===4?3:n%3===1?2:1
 for(let offset=1;offset<=all.length*limit&&basket.length<limit;offset++){
 const j=all[(all.indexOf(i)+offset)%all.length]
 if(shelf[j]>basket.filter(k=>k===j).length&&s.price[j]<=base[s.designs[j]?.kind??j]+s.boost+mb(j)+segBonus)basket.push(j)
 }
 const locked=s.ticket?.n===n&&s.ticket.day===s.day?s.ticket.lines:null
 if(locked){
  i=locked[0][0]
  basket.splice(0,basket.length,...locked.map(([sku])=>sku))
 }
 const offer=s.offers?.[n]
 const reservedOnly=!!(offer&&!offer.ext&&(locked?s.ticket.reservedOnly:!shelf[i]||s.price[i]>budget))
 if(reservedOnly){i=offer.i;basket.splice(0,basket.length,i)}
 return {i,n,budget,basket,reservedOnly,ok:reservedOnly|| (locked?basket.every(k=>shelf[k]>=basket.filter(v=>v===k).length):s.price[i]<=budget&&shelf[i]>0),measure:[68,72,76][s.day%3],size:['S','M','L'][(n+s.day)%3],sizeShortage:!!(shelf[i]>0&&(s.sizes?.[i]?.[['S','M','L'][(n+s.day)%3]]??1)===0),mood:now!==null?guestMood(s,n,now):'happy',segment:seg.id,segmentName:seg.name,secondaryTag:seg.secondary,segmentColor:seg.color,tagMatch}
}
function syncSizes(s){
 s.sizes??={}
 for(let idx=0;idx<(s.shelf?.length||0);idx++){
  const total=s.shelf[idx]||0
  let cur=s.sizes[idx]
  if(!cur||typeof cur!=='object'){
   const sc=Math.floor(total/3),mc=Math.floor((total+1)/3),lc=Math.max(0,total-sc-mc)
   s.sizes[idx]={S:sc,M:mc,L:lc};continue
  }
  for(const k of ['S','M','L'])cur[k]=Math.max(0,Math.floor(cur[k]||0))
  let diff=total-(cur.S+cur.M+cur.L)
  while(diff>0){
   const pick=['M','S','L'].reduce((a,b)=>cur[a]<=cur[b]?a:b)
   cur[pick]++;diff--
  }
  while(diff<0){
   const pick=['L','S','M'].reduce((a,b)=>cur[a]>=cur[b]?a:b)
   if(cur[pick]<=0)break
   cur[pick]--;diff++
  }
 }
}
function consumeSize(s,idx,sz){
 syncSizes(s)
 const cur=s.sizes[idx]
 if(!cur)return
 if((cur[sz]||0)>0)cur[sz]--
 else{
  const pick=['M','L','S'].reduce((a,b)=>cur[a]>=cur[b]?a:b)
  if(cur[pick]>0)cur[pick]--
 }
}
function addVipPoints(s,pts){
 s.vipPoints=(s.vipPoints||0)+pts
 while(s.vipPoints>=100){s.vipPoints-=100;s.vipCount=(s.vipCount||0)+1}
}
function maybeSpawnAfterSales(s,sku,size,price){
 if(s.afterSales||(s.sold||0)<2||s.sold%3!==0)return
 const swap={S:'M',M:'L',L:'M'}[size]||'M'
 const kind=s.sold%6===0?'repair':'exchange'
 const guest=['林女士','陈先生','周小姐','许女士'][s.sold%4]
 s.afterSales={id:'as_'+id().replace(/-/g,'').slice(0,6),sku,size,swapTo:swap,kind,price,guest}
}
function storyReady(me,s,ch){
 if(ch===0)return s.setup&&(s.sold>=1||s.ledgerSold?.some(n=>n>0))&&(s.cut>=1||s.reviews>=1)
 if(ch===1)return s.level>=2&&s.suppliers.length>=2&&(!!s.poster||s.posted)
 if(ch===2)return s.designs.length>baseCount&&(s.pitchCount>=1||s.layout.some(a=>[6,7,8,9,11,12].includes(a[0])))
 if(ch===3)return s.level>=3&&s.satisfaction>=85&&s.layout.some(a=>[8,9,11,12].includes(a[0]))
 if(ch===4)return s.level>=4&&(s.expanded||me.shops.length>=2)&&s.totalSales>=1200
 if(ch===5)return (s.floors||1)>=2&&(s.showCount||0)>=1&&(s.commissions||[]).length>=1
 if(ch===6)return me.shops.length>=2&&(s.commissions||[]).length>=2&&s.totalSales>=6000
 return false
}
function layout(items,extra,s,requireDisplay=true){
 check(Array.isArray(items)&&int(items.length,1,18+extra*3),'家具数量超出该店面积限制','E_LAYOUT_BLOCKED')
 const bounds=[]
 for(let a of items){
 check(Array.isArray(a)&&[4,5].includes(a.length)&&a.every(n=>Number.isFinite(n)&&Number.isInteger(n*2)),'请对齐半米网格','E_LAYOUT_BLOCKED')
 let [k,x,z,r]=a
 check(int(k,0,totalFixtures+1)&&int(r,0,3),'无效款式','E_LAYOUT_BLOCKED')
 if(requireDisplay){
  check(a.length===4||isDisplayKind(k)&&allowed(s,a[4]),'请先签约该供货商')
  if(k<3)check(allowed(s,sku(a)),'请先签约该供货商')
  if(k<3||a.length===5)checkFixtureSkuCompat(k,sku(a),s.designs,false)
 }
 const small=smallKinds.includes(k)
 let w=small||r%2?.4:1,h=small||!(r%2)?.4:1
 check(!requireDisplay||!(Math.abs(x+1.07)<w+.55&&Math.abs(z-3.56-extra)<h+.5),'请留出收货区','E_LAYOUT_BLOCKED')
 check(!requireDisplay||!(x+w>2.38&&z+h>2.1&&z-h<4.7),'请保留原创设计台前的操作位置','E_LAYOUT_BLOCKED')
 check(Math.abs(x)+w<=5.1&&Math.abs(x)-w>=1&&z-h>=-2.55&&z+h<=4.6+extra,'请避开主通道、墙面、电梯井和工位','E_LAYOUT_BLOCKED')
 check(!bounds.some(([X,Z,W,H])=>Math.abs(x-X)<w+W+.18&&Math.abs(z-Z)<h+H+.18),'家具间距不足','E_LAYOUT_BLOCKED')
 bounds.push([x,z,w,h])
 }
 if(requireDisplay)check(items.some(a=>sku(a)>=0),'请至少陈列一款服装','E_LAYOUT_BLOCKED')
 if(requireDisplay){
  for(let i=0;i<s.owned.length;i++)check(items.filter(a=>Math.max(0,a[0]-2)===i).length<=s.owned[i],'请先购买对应家具')
  for(const a of items){
   const oi=Math.max(0,a[0]-2)
   if(oi>=s.owned.length)check(items.filter(x=>Math.max(0,x[0]-2)===oi).length<=(s.extOwned?.[oi]||0),'请先购买对应家具')
  }
 }
 const seen=reachableCells(bounds,extra,requireDisplay)
 for(let [k,x,z,r] of items)if(reachKinds.includes(k)){
 const dirs=smallKinds.includes(k)?[300,-300,3,-3]:(r%2?[300,-300]:[3,-3])
 check(dirs.some(d=>seen.has(400*x+4*z+d)),'请给货架和设备保留操作空间','E_LAYOUT_BLOCKED')
 }
}
function reachableCells(bounds,extra,requireDisplay){
 const open=[[0,0]],seen=new Set([0])
 for(let [x,z] of open)for(let [a,b] of [[x+1,z],[x-1,z],[x,z+1],[x,z-1]]){
 let key=a*100+b
 if((requireDisplay&&a/4>4.08&&b/4>1.94&&b/4<4.69)||seen.has(key)||Math.abs(a)>20||b< -10||b>17+extra*4||bounds.some(([X,Z,W,H])=>Math.abs(a/4-X)<W+.25&&Math.abs(b/4-Z)<H+.25))continue
 open.push([a,b]);seen.add(key)
 }
 return seen
}
function kioskAccess(s){
 const extra=s.scale>=2?6:s.expanded?3:0
 const bounds=s.layout.map(([k,x,z,r])=>{
  const small=smallKinds.includes(k)
  return [x,z,small||r%2?.4:1,small||!(r%2)?.4:1]
 })
 if(s.transit?.escalator)bounds.push([-4.25,3.75+extra,.54,.84])
 if(s.transit?.elevator)bounds.push([2.45,4.04+extra,.62,.49])
 if(s.orders.some(o=>o.arrived))bounds.push([-1.07,3.56+extra,.29,.27])
 const reachable=reachableCells(bounds,extra,true)
 return (x,z,rot)=>{
  for(const turn of [0,1,3,2]){
   const [dx,dz]=[[0,1],[1,0],[0,-1],[-1,0]][(rot+turn)%4]
   for(const offset of [0,.25,-.25]){
    const tx=x+.75*dx+offset*dz,tz=z+.75*dz-offset*dx
    if(reachable.has(400*tx+4*tz)&&!s.selfLanes.some(l=>Math.hypot(l.tx-tx,l.tz-tz)<.65))return {tx,tz}
   }
  }
 }
}
function dispatchKiosks(s,now,protectHead){
 if(!s.setup||s.closed||s.clockElapsed>=duration(s)||now<s.selfAt)return
 let access
 for(const [k,x,z,rot] of s.layout){
  if(k!==8||s.selfLanes.some(l=>l.x===x&&l.z===z))continue
  if(s.depart.some(e=>e[3]===x&&e[4]===z&&now<e[1]+5))continue
  const queue=manualQueue(s)
  if(queue.length<2)break // Keep a next arrival for the manual till.
  const head=visitor(s,now,queue[0])
  if(now<s.arrivals[head.n]+24)break
  const free=[...s.shelf]
  if(head.ok&&!head.reservedOnly)for(const sku of head.basket)free[sku]--
  // Keep all items for the first cashier customer, including unscanned lines.
  // If no other basket qualifies, an unattended customer can switch lines.
  let g,q=1
  for(;q<queue.length;q++){
   const n=queue[q]
   if(s.arrivals[n]+24>now)break
   const next=visitor(s,now,n,free)
   if(next.ok&&!next.reservedOnly){g=next;break}
  }
  // An idle manual till cannot strand the same head customer all day.
  if(!protectHead&&!s.ticket&&head.ok&&!head.reservedOnly&&now>=s.arrivals[head.n]+24+(g?24:10)){g=head;q=0}
  if(!g)break
  access??=kioskAccess(s)
  const spot=access(x,z,rot)
  if(!spot)continue
  const distance=Math.hypot(spot.tx-(q<7?-.32:.54),spot.tz+2.45-(q<7?q:12-q)*.82)
  const walk=Math.max(3,Math.min(8,Math.ceil(distance/1.48)+(now-s.arrivals[g.n]<25?3:1)))
  const arriveAt=now+walk,payAt=arriveAt+2+g.basket.length
  const lines=g.basket.map(i=>[i,s.price[i]])
  for(const [i] of lines)s.shelf[i]--
  s.selfLanes.push({n:g.n,x,z,rot,...spot,started:now,arriveAt,payAt,finishAt:payAt+2,lines,mood:g.mood})
 }
}
function releaseKiosks(s){
 for(const lane of s.selfLanes)for(const [i] of lane.lines)restore(s,i)
 s.selfLanes=[]
}
export function play(world,u,p,now,live,pose){
 const account=world.users[u],before=account?.cash,shop=account?.shops[account.at]
 const selfBefore=shop?.selfRevenue||0
 const order=shop?.orders?.find(q=>q.id===p?.orderId)
 const result=applyCommand(world,u,p,now,live,pose)
 if(p&&shop&&!shop.closed&&p.action!=='open'){
  // A kiosk sale may complete in the same tick as an unrelated command.
  const delta=money(account.cash-before-(shop.selfRevenue-selfBefore))
  if(delta)journal(shop,p.action,delta,account.cash,p.action==='buy'?shop.orders.at(-1):order)
 }
 return result
}
function applyCommand(world,u,p,now,live,pose){
 const {users,jobs}=world
 world.friendInvites??=[]
 world.inviteLinks??={}
 const friendInvites=world.friendInvites,inviteLinks=world.inviteLinks
 const me=ensureUser(users,u)
 if(!me.shops.length)me.shops.push(shop(now))
 for(const uid of Object.keys(users))ensureUser(users,uid)
 const place=x=>users[x.owner].shops[x.at],mine=()=>jobs.find(j=>j.worker===u)
 const activeFriendInvite=(uid=u)=>friendInvites.find(x=>x.to===uid&&x.status==='active')
 const local=()=>{const fi=activeFriendInvite(u);return fi?place(fi):mine()?place(mine()):me.shops[me.at]}
 function auditCoop(shopObj,action,detail){
  shopObj.coopAudit??=[]
  shopObj.coopAudit.push({action,detail,by:u,at:now})
  if(shopObj.coopAudit.length>32)shopObj.coopAudit=shopObj.coopAudit.slice(-32)
 }
 function expireInviteLink(token,lk){
  if(lk.usedBy||lk.revoked||lk.expired)return
  lk.expired=true
  if(!lk.refunded){
   lk.refunded=true
   const ow=users[lk.owner]
   if(ow){
    ow.cash=money(ow.cash+lk.wage)
    pushNotice(ow,'⌛ 专属邀请链接「'+lk.service+'」已过期，托管工资 ¥'+lk.wage+' 已退回',now)
   }
  }
 }
 function finishInvite(inv,completed=false){
  if(inv.settled)return
  inv.settled=true
  const ownerAcc=users[inv.owner],t=place(inv)
  if(t.cargo?.job===inv.id){t.stock[t.cargo.i]+=t.cargo.left;t.cargo=null}
  if(t.repair?.job===inv.id)t.repair=null
  if(t.ticket?.job===inv.id)t.ticket=null
  if(completed){
   const workerAcc=users[inv.to]
   const dk=dayKeyOf(now)
   if(workerAcc.subsidyDay!==dk){workerAcc.subsidyDay=dk;workerAcc.subsidyCountToday=0}
   let sub=0,subNote='',cap=inviteCfg.subsidy_daily_cap
   if(workerAcc.subsidyCountToday<cap){sub=inv.subsidy;workerAcc.subsidyCountToday++;subNote='平台补贴 ¥'+sub+'（今日 '+workerAcc.subsidyCountToday+'/'+cap+'）'}
   else{sub=0;subNote='今日平台补贴已达 '+cap+' 次上限（¥0）'}
   const totalEarn=money(inv.wage+sub)
   workerAcc.cash=money(workerAcc.cash+totalEarn);workerAcc.earned=money(workerAcc.earned+totalEarn)
   t.profit=money(t.profit-inv.wage);t.wage=money(t.wage+inv.wage)
   if(ownerAcc.friends[inv.to])ownerAcc.friends[inv.to].intimacy=(ownerAcc.friends[inv.to].intimacy||0)+10
   if(workerAcc.friends[inv.owner])workerAcc.friends[inv.owner].intimacy=(workerAcc.friends[inv.owner].intimacy||0)+10
   ownerAcc.rateableCoops??=[];ownerAcc.rateableCoops.push({id:inv.id,partnerUid:inv.to,partnerName:workerAcc.name,service:inv.service,rated:false});ownerAcc.rateableCoops=ownerAcc.rateableCoops.slice(-6)
   workerAcc.rateableCoops??=[];workerAcc.rateableCoops.push({id:inv.id,partnerUid:inv.owner,partnerName:ownerAcc.name,service:inv.service,rated:false});workerAcc.rateableCoops=workerAcc.rateableCoops.slice(-6)
   t.last='好友 '+workerAcc.name+' 完成「'+inv.service+'」· 支付工资 ¥'+inv.wage+' · 亲密度 +10'
   auditCoop(t,'invite_complete',inv.service+' · '+workerAcc.name+' · ¥'+inv.wage)
   pushNotice(ownerAcc,'🤝 好友 '+workerAcc.name+' 已完成「'+inv.service+'」（工资 ¥'+inv.wage+' · 亲密度 +10）',now)
   pushNotice(workerAcc,'💰 完成好友「'+inv.service+'」获得 ¥'+totalEarn+'（工资 ¥'+inv.wage+' + '+subNote+' · 亲密度 +10）',now)
  }else{
   ownerAcc.cash=money(ownerAcc.cash+inv.wage)
   t.last='好友「'+inv.service+'」邀请已结束 · 退回托管工资 ¥'+inv.wage
   auditCoop(t,'invite_refund',inv.service+' · 退回 ¥'+inv.wage)
  }
  const idx=friendInvites.indexOf(inv)
  if(idx>=0)friendInvites.splice(idx,1)
 }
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
 function depart(s,paid,lane=null){
 const n=lane?.n??manualQueue(s)[0]
 const gap=s.peak?2:7
 if(!s.offers?.[n]?.extra)s.arrivals.push(Math.max(now,s.arrivals.at(-1)+gap))
 if(!lane)s.ticket=null
 s.depart=s.depart.filter(e=>e[1]>now-12)
 s.depart.push(lane?[n,now,paid,lane.x,lane.z,lane.rot,lane.tx,lane.tz]:[n,now,paid])
 if(paid)s.sold++;else s.lost++
 s.selfDone.push(n)
 // Drop only a contiguous prefix. Earlier customers may still be at the till.
 let ix
 while((ix=s.selfDone.indexOf(s.sold+s.lost-s.selfDone.length))!==-1)s.selfDone.splice(ix,1)
 }
 function finishKiosks(account,t,closing=false){
  for(const lane of [...t.selfLanes]){
   if(now<(closing?lane.payAt:lane.finishAt))continue
   t.selfLanes.splice(t.selfLanes.indexOf(lane),1)
   const basket=lane.lines.map(([i])=>i)
   let value=money(lane.lines.reduce((sum,[,price])=>sum+price,0))
   let expense=basket.reduce((sum,i)=>sum+stockCost(t,i),0)
   recordSale(t,basket)
   for(const i of basket)t.ledgerSold[i]++
   const delta=lane.mood==='happy'?(t.peak?4:2):lane.mood==='neutral'?1:-3
   t.satisfaction=Math.max(0,Math.min(100,t.satisfaction+delta))
   depart(t,true,lane)
   const add=releaseOffer(t,lane.n,true);value=money(value+add.value+add.pairBonus);expense+=add.cost
   t.sales=money(t.sales+value);t.totalSales=money(t.totalSales+value)
   t.profit=money(t.profit+value-expense);account.cash=money(account.cash+value)
   t.selfUsed++;t.selfRevenue=money(t.selfRevenue+value)
   journal(t,'self_checkout',value,account.cash)
   t.last='自助收银完成 '+(basket.length+(add.value?1:0))+' 件 +¥'+value+(add.pairBonus?'（含搭配 +¥'+add.pairBonus+'）':'')
  }
  if(closing)releaseKiosks(t)
 }
 function settle(account,t){
 if(t.closed||t.ticket)return
 finishKiosks(account,t,true)
 tryOn(t,now,true)
 for(const n of Object.keys(t.offers||{}))releaseOffer(t,n,false)
 for(let j of [...jobs])if(place(j)===t)finish(j)
 for(let inv of [...friendInvites])if(place(inv)===t)finishInvite(inv,false)
 if(t.cargo)t.stock[t.cargo.i]+=t.cargo.left
 const staffWage=(t.staff||[]).reduce((sum,st)=>sum+staffDailyWage(st),0)
 const totalWage=money(t.wage+staffWage)
 const rent=t.day===1?0:balanceCfg.dailyRent
 if(rent>0){account.cash=money(account.cash-rent);journal(t,'rent',-rent,account.cash)}
 account.cash=money(account.cash-staffWage)
 journal(t,'staff_daily',-staffWage,account.cash)
 let net=money(t.profit-rent-staffWage)
 if((t.satisfaction??80)<50)addBrandReviews(account,-1)
 t.streak=net<0?t.streak+1:0
 const reset=t.streak>=3
 if(reset){t.price=t.price.map((_,i)=>base[t.designs[i]?.kind??i]);t.streak=0}
 t.cargo=null
 t.bill={...dailySnapshot(account,t),day:t.day,sold:t.sold,lost:t.lost,sales:t.sales,cost:money(t.sales-t.profit-t.wage-(t.books?.fees||0)),wage:totalWage,staffWage,rent,net,reset,satisfaction:t.satisfaction}
 Object.assign(t,{closed:true,cargo:null,repair:null,ticket:null,peak:0,last:'今日已打烊（'+(rent===0?'开业首日免租':'租金 ¥'+rent)+' + 员工日薪 ¥'+staffWage+'）'})
 }
 const activeRoom=local()
 for(const account of Object.values(users)){
 syncAccountShared(account)
 for(const t of account.shops){
 migrateShop(t,now)
 if(t.setup&&!t.ticket&&!t.cargo&&!t.displayVersion){
  t.shelf.forEach((count,i)=>{
   const over=Math.max(0,count-capacity(t,i))
   t.shelf[i]-=over;t.stock[i]+=over
  })
  t.displayVersion=1
 }
 if(t.ticket){
  // Pre-upgrade saves only stored payment evidence after the first bag insert.
  if(t.ticket.packed>0)t.ticket.paid=true
  if(!t.ticket.paid&&now>t.ticket.expires){t.ticket=null;t.last='锁价已过期，请重新扫码'}
 }
 for(const q of t.orders){
  // V1 recorded incoming units only on delivery. Count outstanding orders once.
  if(!q.id){q.id=id();t.ledgerIn[q.i]+=q.qty}
  q.unit??=cost[q.i]
  if((q.dueDay?t.day>=q.dueDay:now>=q.at)&&!q.arrived){q.arrived=true;t.last='新货已到门口 · 请到收货区验收'}
 }
 if(!t.setup){t.started=now;t.lastTick=now;continue}
 if(t===activeRoom){
  if(!t.closed)finishKiosks(account,t)
  if(!t.closed&&advanceClock(t,now)){tickMood(t,now);settle(account,t)}
 }else{
  t.lastTick=now
 }
 }}
 for(let j of [...jobs])if(j.until<=now)finish(j)
 for(let inv of [...friendInvites])if(inv.until<=now)finishInvite(inv,false)
 for(const [tk,lk] of Object.entries(inviteLinks))if(!lk.usedBy&&!lk.revoked&&!lk.expired&&lk.expiresAt&&now>=lk.expiresAt)expireInviteLink(tk,lk)
 let s=local()
 tryOn(s,now)
 if(p?.action!=='close'&&p?.action!=='layout'){
  const protectHead=['scan','pay','pack','收银','skip','post'].includes(p?.action)||
   jobs.some(j=>place(j)===s&&j.role==='收银')||
   friendInvites.some(inv=>place(inv)===s&&inv.status==='active'&&inv.service==='收银')
  dispatchKiosks(s,now,protectHead)
 }
 tickMood(s,now)
 const visible=({id,role,at,until,pay,shift,left,owner,worker})=>({id,role,at,until,pay,shift,left,name:users[owner].name,taken:!!worker})
 const visInvite=inv=>({
  id:inv.id,owner:inv.owner,ownerPid:users[inv.owner].pid,ownerName:users[inv.owner].name,
  to:inv.to,toPid:users[inv.to].pid,toName:users[inv.to].name,at:inv.at,
  service:inv.service,wage:inv.wage,subsidy:inv.subsidy,duration:inv.duration,status:inv.status,until:inv.until,intimacyGain:10
 })
 function view(){
 const fi=activeFriendInvite(u),w=mine(),o=fi?.owner||w?.owner||u,at=fi?.at??w?.at??me.at,t=local(),room=users[o].name+'-'+at
 migrateShop(t,now)
 const team=jobs.filter(j=>place(j)===t)
 const activeInvs=friendInvites.filter(inv=>place(inv)===t&&inv.status==='active')
 if(pose?.room===room&&pose.pos.every(n=>Number.isFinite(n)&&Math.abs(n)<100))live.set(u,{...pose,ts:now})
 const peers=[]
 for(const [m,role] of [[o,'店长'],...team.map(j=>[j.worker,j.role]),...activeInvs.map(inv=>[inv.to,inv.service])]){
 let other=live.get(m)
 if(m!==u&&other?.room===room&&now-other.ts<4)peers.push({role,pos:other.pos})
 }
 const friendsList=Object.entries(me.friends).filter(([fuid])=>users[fuid]).map(([fuid,meta])=>({
  uid:fuid,pid:users[fuid].pid,name:users[fuid].name,intimacy:meta.intimacy||0,intimacyLv:1+Math.floor((meta.intimacy||0)/20)
 }))
 const incomingInvites=friendInvites.filter(x=>x.to===u&&x.status==='pending').map(visInvite)
 const outgoingInvites=friendInvites.filter(x=>x.owner===u).map(visInvite)
 const myLinks=Object.entries(inviteLinks).filter(([,lk])=>lk.owner===u&&!lk.usedBy&&!lk.revoked&&!lk.expired).map(([token,lk])=>({token,service:lk.service,wage:lk.wage,duration:lk.duration,expiresAt:lk.expiresAt||null,used:false}))
 const blockedList=Object.keys(me.blocked||{}).filter(uid=>users[uid]).map(uid=>({uid,pid:users[uid].pid,name:users[uid].name}))
 const branchesInfo=me.shops.map((sh,k)=>({
  idx:k,setup:sh.setup,level:sh.level,floors:Object.keys(sh.floorMeta||{'1':1}).length,
  custodian:sh.custodian||null,soldOut:!!sh.soldOutBranch||me.soldBranches.includes(k),
  stockTotal:sh.stock.reduce((a,b)=>a+b,0),shelfTotal:sh.shelf.reduce((a,b)=>a+b,0),sales:sh.totalSales||0
 }))
 const dk=dayKeyOf(now)
 const subUsed=me.subsidyDay===dk?(me.subsidyCountToday||0):0
 const whUsed=t.stock.reduce((a,b)=>a+b,0)+Object.values(t.extStock||{}).reduce((a,b)=>a+b,0)+(t.orders||[]).reduce((a,q)=>a+q.qty,0)
 syncSizes(t)
 const adReliefUsed=me.adReliefDay===dk?(me.adReliefCountToday||0):0
 const adBonusUsed=me.adBonusDay===dk?(me.adBonusCountToday||0):0
 const adGachaUsed=me.adGachaDay===dk?(me.adGachaCountToday||0):0
 const adRushUsed=me.adRushDay===dk?(me.adRushCountToday||0):0
 const adAirdropUsed=me.adAirdropDay===dk?(me.adAirdropCountToday||0):0
 const adFabricUsed=me.adFabricDay===dk?(me.adFabricCountToday||0):0
 const adVipUsed=me.adVipDay===dk?(me.adVipCountToday||0):0
 const adStaffUsed=me.adStaffDay===dk?(me.adStaffCountToday||0):0
 const adOfflineUsed=me.adOfflineDay===dk?(me.adOfflineCountToday||0):0
 const adRestockSizeUsed=me.adRestockSizeDay===dk?(me.adRestockSizeCountToday||0):0
 const adAutoTidyUsed=me.adAutoTidyDay===dk?(me.adAutoTidyCountToday||0):0
 const adDesignBonusUsed=me.adDesignBonusDay===dk?(me.adDesignBonusCountToday||0):0
 if(t.setup&&!t.closed&&me.lastActiveAt&&now-me.lastActiveAt>=120&&!me.offlinePending){
  const mins=Math.min(360,Math.floor((now-me.lastActiveAt)/60))
  const amt=money(Math.min(360,Math.max(30,mins*(8+t.level*4+(t.staff?.length||0)*5))))
  me.offlinePending={amount:amt,minutes:mins,at:now}
 }
 return {name:me.name,pid:me.pid,cash:me.cash,earned:me.earned,brandReviews:me.brandReviews||0,brandLevel:me.brandLevel||1,
  subsidyLeftToday:Math.max(0,inviteCfg.subsidy_daily_cap-subUsed),adReliefLeftToday:Math.max(0,3-adReliefUsed),
  adBonusLeftToday:Math.max(0,1-adBonusUsed),adGachaLeftToday:Math.max(0,2-adGachaUsed),adRushLeftToday:Math.max(0,2-adRushUsed),
  adAirdropLeftToday:Math.max(0,2-adAirdropUsed),adFabricLeftToday:Math.max(0,2-adFabricUsed),adVipLeftToday:Math.max(0,1-adVipUsed),
  adStaffLeftToday:Math.max(0,1-adStaffUsed),adOfflineLeftToday:Math.max(0,2-adOfflineUsed),
  adRestockSizeLeftToday:Math.max(0,3-adRestockSizeUsed),adAutoTidyLeftToday:Math.max(0,2-adAutoTidyUsed),adDesignBonusLeftToday:Math.max(0,2-adDesignBonusUsed),
  offlinePending:me.offlinePending||null,
  coopDecorAllowed:!!t.coopDecorAllowed,rateableCoops:(me.rateableCoops||[]).filter(x=>!x.rated).slice(-4),
  guideSeen:!!me.guideSeen,
  warehouseCap:warehouseCapacity(t),warehouseUsed:whUsed,transfers:(me.transfers||[]).slice(-12),
  speedLevel:me.speedLevel,soldBranches:me.soldBranches,
  at:me.at,count:me.shops.length,branches:branchesInfo,
  friends:friendsList,blocked:blockedList,roomLocked:!!t.roomLocked,coopPhrases:(t.coopPhrases||[]).slice(-8),presetPhrases:inviteCfg.preset_phrases,
  friendRequests:me.friendRequests,incomingInvites,outgoingInvites,
  activeInvite:fi?visInvite(fi):null,inviteLinks:myLinks,notices:(me.notices||[]).slice(-6),
  queueStatus:Object.fromEntries(manualQueue(t).filter(k=>t.arrivals[k]+24<=now).map(k=>[k,patience(t,k,now)])),
  purchasing,shortage:unavailableRate(t),inventoryAudit:inventoryAudit(t),
  work:w?visible(w):null,own:!w&&team.length?visible(team[0]):null,team:team.map(visible),hall:jobs.filter(j=>j.owner!==u&&!j.worker).map(visible),shop:t,guest:visitor(t,now),room,peers,now}
 }
 if(!p)return view()
 me.lastActiveAt=now
 const a=p.action,w=mine(),fi=activeFriendInvite(u)
 if(a==='showcase'){
 check(!w&&!fi,'协作服务期间不能切换店铺')
 const b1=shop(now,1,{setup:true,level:6,reviews:11,suppliers:[0,1,2,3,4,5],owned:[2,2,2,2,2,2,1,1,2,1,1],
  shelf:[6,6,6,6,6,6],stock:[10,10,10,10,10,10],ledgerIn:[16,16,16,16,16,16],ledgerSold:[0,0,0,0,0,0],theme:2,lightMode:0,floors:2,transit:{escalator:true,elevator:false},
  staff:[{id:'b1_mgr',name:'程慕远',role:'cashier',level:4,xp:20,floor:1}],custodian:'b1_mgr',
  layout:[[0,-3,1,0,0],[3,3,1,0,4],[7,3,-1.5,0,4],[8,-3,-1.5,0]],last:'分店 1 · 都市轻奢馆营业中'})
 const b2=shop(now,1,{setup:true,level:5,reviews:9,suppliers:[0,1,2,3,4,5],owned:[2,2,2,2,2,2,1,1,2,1,1],
  shelf:[6,6,6,6,6,6],stock:[10,10,10,10,10,10],ledgerIn:[16,16,16,16,16,16],ledgerSold:[0,0,0,0,0,0],theme:5,lightMode:3,
  staff:[{id:'b2_mgr',name:'许青栀',role:'stylist',level:4,xp:10,floor:1}],custodian:'b2_mgr',
  layout:[[0,-3,1,0,1],[3,3,1,0,3],[12,-3,-1.5,0]],last:'分店 2 · 潮流高定馆营业中'})
 Object.assign(me,{name:'人靠衣装旗舰馆',cash:28800,speedLevel:3,soldBranches:[],transfers:[],brandReviews:15,brandLevel:8,
  sharedSuppliers:[0,1,2,3,4,5],sharedWholesalers:['W01','W02','W03','W04','W05','W06','W07','W08','W09','W10','W11','W12','W13','W14'],
  sharedExtUnlocked:Array.from({length:BD.CATALOG_200.length-6},(_,k)=>k+6),shops:[flagshipShop(now),b1,b2],at:0})
 syncAccountShared(me)
 const partner='vip_partner'
 if(!users[partner]){
  users[partner]={name:'林主理人 · 好友店',pid:'RK-FRIEND',cash:2400,earned:120,speedLevel:2,soldBranches:[],friends:{},friendRequests:[],notices:[],at:0,shops:[shop(now,1,{setup:true,level:4,suppliers:[0,1,2,3],shelf:[5,4,3,4,0,0],stock:[6,6,6,6,0,0],ledgerIn:[11,10,9,10,0,0],ledgerSold:[0,0,0,0,0,0],layout:[[0,-3,1,0,0],[3,3,1,0,1]],last:'好友精品店营业中'})]}
 }
 me.friends[partner]??={intimacy:35,since:now}
 users[partner].friends[u]??={intimacy:35,since:now}
 if(!friendInvites.some(x=>x.owner===partner&&x.to===u)){
  const iid=id()
  friendInvites.push({id:iid,owner:partner,at:0,to:u,service:'收银',wage:35,duration:300,status:'pending',subsidy:platformSubsidy(iid),created:now,until:now+3600})
 }
 return view()
 }
 if(a==='starter'){
 check(!w&&!fi,'协作服务期间不能重置店铺')
 const st=shop(now,1,{setup:true,theme:0,lightMode:0,suppliers:[0],shelf:[3,0,0,0,0,0],ledgerIn:[3,0,0,0,0,0],ledgerSold:[0,0,0,0,0,0],layout:[[0,-3,1,0]],last:'《人靠衣装》1F 女装标准店开张！'})
 Object.assign(me,{name:'人靠衣装初心店',cash:880,speedLevel:1,soldBranches:[],transfers:[],brandReviews:0,brandLevel:1,
  sharedSuppliers:[0],sharedWholesalers:['W01','W02','W03'],sharedExtUnlocked:[],shops:[st],at:0})
 syncAccountShared(me)
 return view()
 }
 // --- V2.0 Invite-Only Friend Co-op Actions ---
 if(a==='friend_request'){
  const pid=String(p.pid||'').trim().toUpperCase()
  const targetUid=Object.keys(users).find(uid=>users[uid].pid===pid)
  check(targetUid&&targetUid!==u,'未找到该玩家 ID 或不能添加自己')
  const targetAcc=users[targetUid]
  check(!me.blocked[targetUid]&&!targetAcc.blocked?.[u],'已被拉黑，无法添加好友或互动','E_PERMISSION')
  check(!me.friends[targetUid],'你们已经是好友了')
  check(!targetAcc.friendRequests.some(r=>r.fromUid===u),'已发送过好友申请，请等待对方通过')
  targetAcc.friendRequests.push({fromUid:u,fromPid:me.pid,fromName:me.name,at:now})
  pushNotice(me,'已向 '+targetAcc.name+'（'+pid+'）发送好友申请',now)
  return view()
 }
 if(a==='friend_accept'){
  const fuid=p.fromUid,idx=me.friendRequests.findIndex(r=>r.fromUid===fuid)
  check(idx>=0&&users[fuid],'好友申请已失效')
  check(!me.blocked[fuid]&&!users[fuid].blocked?.[u],'拉黑状态下无法加好友','E_PERMISSION')
  me.friendRequests.splice(idx,1)
  me.friends[fuid]={intimacy:0,since:now};users[fuid].friends[u]={intimacy:0,since:now}
  pushNotice(me,'🎉 已与 '+users[fuid].name+' 成为好友，现在可以互相邀请协店！',now)
  pushNotice(users[fuid],'🎉 '+me.name+' 已通过你的好友申请！',now)
  return view()
 }
 if(a==='friend_reject'){
  const fuid=p.fromUid,idx=me.friendRequests.findIndex(r=>r.fromUid===fuid)
  check(idx>=0,'好友申请已失效')
  me.friendRequests.splice(idx,1)
  if(users[fuid])pushNotice(users[fuid],me.name+' 婉拒了你的好友申请',now)
  return view()
 }
 if(a==='block_user'){
  const tid=p.targetUid
  check(tid&&tid!==u&&users[tid],'未找到目标玩家')
  me.blocked[tid]={at:now}
  delete me.friends[tid];delete users[tid].friends[u]
  me.friendRequests=me.friendRequests.filter(r=>r.fromUid!==tid)
  users[tid].friendRequests=users[tid].friendRequests.filter(r=>r.fromUid!==u)
  for(const inv of [...friendInvites]){
   if((inv.owner===u&&inv.to===tid)||(inv.owner===tid&&inv.to===u))finishInvite(inv,false)
  }
  auditCoop(me.shops[me.at],'block_user',users[tid].name)
  pushNotice(me,'🚫 已拉黑 '+users[tid].name+'，对方无法再申请或进入你的店铺',now)
  return view()
 }
 if(a==='unblock_user'){
  const tid=p.targetUid
  check(tid&&me.blocked[tid],'该玩家不在拉黑名单中')
  delete me.blocked[tid]
  pushNotice(me,'已解除对 '+(users[tid]?.name||tid)+' 的拉黑',now)
  return view()
 }
 if(a==='toggle_room_lock'){
  check(!w&&!fi,'仅房主可锁定或解锁店铺房间','E_PERMISSION')
  const cur=me.shops[me.at]
  cur.roomLocked=typeof p.locked==='boolean'?p.locked:!cur.roomLocked
  auditCoop(cur,cur.roomLocked?'room_lock':'room_unlock',cur.roomLocked?'锁定房间':'解锁房间')
  cur.last=cur.roomLocked?'🔒 已锁定房间：不再接受新协作者进入':'🔓 已解锁房间：允许受邀好友进入协作'
  return view()
 }
 if(a==='send_phrase'){
  check(inviteCfg.preset_phrases.includes(p.phrase),'仅支持预设快捷短语沟通','E_PERMISSION')
  const cur=local()
  cur.coopPhrases??=[]
  cur.coopPhrases.push({from:me.name,role:fi?fi.service:'店长',text:p.phrase,at:now})
  if(cur.coopPhrases.length>12)cur.coopPhrases=cur.coopPhrases.slice(-12)
  cur.last='💬 '+me.name+'：'+p.phrase
  return view()
 }
 if(a==='create_invite_link'){
  check(!w&&!fi,'当前正在好友店协助，无法发出邀请','E_PERMISSION')
  check(!me.shops[me.at].roomLocked,'房间已锁定，请先解锁再生成邀请链接','E_PERMISSION')
  const svc=p.service,wage=p.wage??30,dur=p.duration??300
  check(coopRoleNames.includes(svc),'仅支持：收银、推销宣传、服务台服务、理货')
  check(int(wage,inviteCfg.wage_min,inviteCfg.wage_max),'工资范围 ¥'+inviteCfg.wage_min+'–¥'+inviteCfg.wage_max)
  check(inviteCfg.durations.includes(dur),'请选择有效服务时长')
  check(me.cash>=wage,'可用资金不足以托管好友工资','E_INSUFFICIENT_FUNDS')
  me.cash=money(me.cash-wage)
  const ttl=p.ttlSec?Math.min(inviteCfg.invite_link_ttl_sec,Math.max(10,Number(p.ttlSec))):inviteCfg.invite_link_ttl_sec
  const token=id().replace(/-/g,'').slice(0,12)
  inviteLinks[token]={owner:u,at:me.at,service:svc,wage,duration:dur,created:now,expiresAt:now+ttl,usedBy:null,revoked:false,expired:false,refunded:false}
  auditCoop(me.shops[me.at],'create_invite_link',svc+' · ¥'+wage)
  pushNotice(me,'🔗 已生成「'+svc+'」专属邀请链接（托管工资 ¥'+wage+'，有效期 '+Math.round(ttl/60)+' 分钟）',now)
  return view()
 }
 if(a==='revoke_invite_link'){
  const token=String(p.token||'').trim(),lk=inviteLinks[token]
  check(lk&&lk.owner===u,'无权撤销该邀请链接','E_PERMISSION')
  check(!lk.usedBy&&!lk.revoked&&!lk.expired,'该邀请链接已使用或已失效','E_DUPLICATE')
  lk.revoked=true
  if(!lk.refunded){lk.refunded=true;me.cash=money(me.cash+lk.wage)}
  auditCoop(me.shops[lk.at],'revoke_invite_link',lk.service+' · 退回 ¥'+lk.wage)
  pushNotice(me,'↩ 已撤销「'+lk.service+'」专属邀请链接，退回托管工资 ¥'+lk.wage,now)
  return view()
 }
 if(a==='join_invite_link'){
  const token=String(p.token||'').trim(),lk=inviteLinks[token]
  check(lk,'邀请链接无效','E_INVITE_INVALID')
  if(!lk.usedBy&&!lk.revoked&&!lk.expired&&lk.expiresAt&&now>=lk.expiresAt)expireInviteLink(token,lk)
  check(!lk.expired,'该邀请链接已过期','E_INVITE_EXPIRED')
  check(!lk.usedBy&&!lk.revoked,'该邀请链接无效或已被使用','E_INVITE_INVALID')
  check(lk.owner!==u,'不能加入自己发出的邀请链接','E_PERMISSION')
  const ow=users[lk.owner],targetShop=ow.shops[lk.at]
  check(!ow.blocked?.[u]&&!me.blocked[lk.owner],'对方已限制互动，无法进店','E_PERMISSION')
  check(!targetShop.roomLocked,'房主已锁定店铺，暂不接受新成员进入','E_PERMISSION')
  check(!w&&!fi,'你当前已在执行其他服务，一人不可兼任多职','E_PERMISSION')
  check(!local().cargo,'请先上架或归还货箱','E_IN_TRANSIT')
  const activeHere=friendInvites.filter(x=>x.owner===lk.owner&&x.at===lk.at&&x.status==='active')
  check(activeHere.length<inviteCfg.max_collaborators,'该店协作人数已满','E_ROOM_FULL')
  check(!activeHere.some(x=>x.service===lk.service),'该岗位已有好友值守，避免并发冲突','E_PERMISSION')
  ow.friends[u]??={intimacy:0,since:now};me.friends[lk.owner]??={intimacy:0,since:now}
  const iid=id()
  friendInvites.push({id:iid,owner:lk.owner,at:lk.at,to:u,service:lk.service,wage:lk.wage,duration:lk.duration,status:'active',subsidy:platformSubsidy(iid),created:now,until:now+lk.duration})
  lk.usedBy=u
  auditCoop(targetShop,'join_invite_link',me.name+' · '+lk.service)
  pushNotice(ow,'🤝 好友 '+me.name+' 通过邀请链接进店执行「'+lk.service+'」',now)
  return view()
 }
 if(a==='invite_friend'){
  check(!w&&!fi,'当前正在好友店协助，无法发出邀请','E_PERMISSION')
  check(!me.shops[me.at].roomLocked,'房间已锁定，请先解锁再发起邀请','E_PERMISSION')
  const toUid=p.toUid,svc=p.service,wage=p.wage??30,dur=p.duration??300
  check(me.friends[toUid]&&users[toUid],'仅允许邀请已添加的好友（非好友拒绝）','E_PERMISSION')
  check(!me.blocked[toUid]&&!users[toUid].blocked?.[u],'拉黑状态下无法邀请','E_PERMISSION')
  check(coopRoleNames.includes(svc),'仅支持：收银、推销宣传、服务台服务、理货')
  check(int(wage,inviteCfg.wage_min,inviteCfg.wage_max),'工资范围 ¥'+inviteCfg.wage_min+'–¥'+inviteCfg.wage_max)
  check(inviteCfg.durations.includes(dur),'请选择有效服务时长')
  check(!friendInvites.some(x=>x.to===toUid&&(x.status==='pending'||x.status==='active')),'该好友已有进行中或待确认的服务邀请，一人不可兼任多职','E_PERMISSION')
  check(!friendInvites.some(x=>x.owner===u&&x.at===me.at&&x.service===svc&&(x.status==='pending'||x.status==='active')),'该岗位已有进行中或待确认邀请，避免并发冲突','E_PERMISSION')
  check(me.cash>=wage,'可用资金不足以托管好友工资','E_INSUFFICIENT_FUNDS')
  me.cash=money(me.cash-wage)
  const iid=id(),sub=platformSubsidy(iid+friendInvites.length)
  friendInvites.push({id:iid,owner:u,at:me.at,to:toUid,service:svc,wage,duration:dur,status:'pending',subsidy:sub,created:now,until:now+inviteCfg.pending_timeout_sec})
  auditCoop(me.shops[me.at],'invite_friend',users[toUid].name+' · '+svc+' · ¥'+wage)
  pushNotice(me,'📨 已向好友 '+users[toUid].name+' 发送「'+svc+'」邀请（托管 ¥'+wage+'）',now)
  pushNotice(users[toUid],'💌 收到好友 '+me.name+' 的「'+svc+'」协助邀请（工资 ¥'+wage+' + 平台补贴 ¥'+sub+'）',now)
  return view()
 }
 if(a==='accept_invite'){
  const inv=friendInvites.find(x=>x.id===p.inviteId)
  check(inv&&inv.to===u&&inv.status==='pending','仅限受邀本人接受有效邀请（非受邀拒绝）','E_PERMISSION')
  check(me.friends[inv.owner]&&!me.blocked[inv.owner]&&!users[inv.owner].blocked?.[u],'非好友或已拉黑，无法进入对方店铺','E_PERMISSION')
  const targetShop=place(inv)
  check(!targetShop.roomLocked,'房主已锁定店铺，暂不接受进入','E_PERMISSION')
  check(!w&&!fi,'你正在执行其他服务，一人不可兼任多职','E_PERMISSION')
  check(!local().cargo,'请先放下手头货箱','E_IN_TRANSIT')
  const activeHere=friendInvites.filter(x=>place(x)===targetShop&&x.status==='active')
  check(activeHere.length<inviteCfg.max_collaborators,'该店协作人数已满','E_ROOM_FULL')
  check(!activeHere.some(x=>x.service===inv.service),'该岗位已有好友值守','E_PERMISSION')
  inv.status='active';inv.until=now+inv.duration
  auditCoop(targetShop,'accept_invite',me.name+' · '+inv.service)
  pushNotice(users[inv.owner],'✅ 好友 '+me.name+' 已接受「'+inv.service+'」邀请并进店值守！',now)
  return view()
 }
 if(a==='reject_invite'){
  const inv=friendInvites.find(x=>x.id===p.inviteId)
  check(inv&&inv.to===u&&inv.status==='pending','邀请不存在或已处理')
  finishInvite(inv,false)
  pushNotice(users[inv.owner],'❌ 好友 '+me.name+' 拒绝了「'+inv.service+'」邀请，工资 ¥'+inv.wage+' 已退回',now)
  return view()
 }
 if(a==='cancel_invite'){
  const inv=friendInvites.find(x=>x.id===p.inviteId&&x.owner===u&&x.status==='pending')
  check(inv,'邀请已生效或不存在');finishInvite(inv,false);return view()
 }
 if(a==='kick_invite'){
  const inv=friendInvites.find(x=>x.id===p.inviteId&&x.owner===u&&x.status==='active')
  check(inv,'未找到正在值守的好友','E_PERMISSION')
  const kicked=users[inv.to]
  finishInvite(inv,false)
  auditCoop(me.shops[inv.at],'kick_invite',kicked.name+' · '+inv.service)
  pushNotice(kicked,'🚪 房主 '+me.name+' 已结束你的「'+inv.service+'」协店岗位',now)
  return view()
 }
 if(a==='leave_invite'){
  const inv=friendInvites.find(x=>x.id===p.inviteId&&x.to===u&&x.status==='active')
  check(inv,'未找到正在进行的服务');finishInvite(inv,false);return view()
 }
 if(a==='mark_guide_seen'){
  me.guideSeen=true
  return view()
 }
 if(a==='upgrade_speed'){
  const curLv=me.speedLevel
  check(curLv<BD.SPEED_LEVELS.length,'移动速度已升至满级')
  const nxt=BD.SPEED_LEVELS[curLv]
  check(me.cash>=nxt.cost,'可用金币不足','E_INSUFFICIENT_FUNDS')
  me.cash=money(me.cash-nxt.cost);me.speedLevel=nxt.level
  local().last='👟 移动速度升级至 Lv.'+nxt.level+'（'+nxt.name+' · '+nxt.speed+' m/s）！'
  return view()
 }
 if(a==='accept'||a==='match'){
 check(local().setup)
 let j=jobs.find(j=>!j.worker&&j.owner!==u&&(a==='accept'?p.job===j.id:([j.role,'不限'].includes(p.role)&&p.minPay<=j.pay&&(!j.shift||p.long))))
 check(!w&&!fi&&j&&!local().cargo,'没有合适工作或有货物在途')
 j.worker=u;j.until=now+(j.shift?600:180);return view()
 }
 if(a==='cancel'||a==='leave'){
 let j=jobs.find(j=>j.id===p.job)
 check(j&&(a==='leave'?w===j:j.owner===u&&!j.worker));finish(j);return view()
 }
 s=local()
 let job=fi?.id||w?.id||null
 check(!s.closed||['hours','clock','ambiance','open','switch','branch','sell_branch','assign_custodian','transfer_stock','receive_transfer','cancel_transfer','clearance_liquidate','layout','story','switch_floor','expand_scale','preview_floor','build_floor','skip_build','build_transit','hire_staff','train_staff','assign_staff','fire_staff','transfer_staff','unlock_catalog','buy_fixture_ext','place_floor','claim_commission','sign_wholesaler','buy_fabric','buy_clearance','ad_daily_bonus','claim_offline','ad_offline_double','rate_coop','toggle_coop_decor'].includes(a),'已打烊，请先开门')
 check(p.day===s.day&&p.job===job&&p.at===me.at)
 if(a==='cancel_order'||a==='accept_delivery'){
  check(!fi&&!w&&s===me.shops[me.at],'仅店主可操作采购单','E_PERMISSION')
  if(p.key&&s.orderHistory?.some(q=>q.id===p.orderId&&q.key===p.key))return view()
 }
 if(s.ticket&&['skip','price','label','layout','self_checkout'].includes(a))
  check(false,'请先完成当前收银单','E_IN_TRANSIT')
 const g=visitor(s,now),i=g.i,n=g.n,j=p.i,extra=(s.scale||0)>=2?6:(s.expanded?3:0),active=jobs.filter(q=>place(q)===s)
 const activeInvsHere=friendInvites.filter(q=>place(q)===s&&q.status==='active')
 let role=({reproduce:'设计',design:'设计',accept_delivery:'补货',pickup:'补货',unseal:'补货',return:'补货',pay:'收银',scan:'收银',pack:'收银',self_checkout:'收银',poster:'宣传',receive:'裁剪',place:'裁剪',stitch:'裁剪'})[a]||a
 const coopRole=({pay:'收银',scan:'收银',pack:'收银','收银':'收银',self_checkout:'收银','宣传':'推销宣传',poster:'推销宣传','推销':'推销宣传',service_desk:'服务台服务',serve_tea:'服务台服务','整理':'服务台服务',resolve_after_sales:'服务台服务',accept_delivery:'理货',pickup:'理货',unseal:'理货',return:'理货','补货':'理货',stock_ext:'理货'})[a]
 if(fi)check(coopRole===fi.service||(a==='layout'&&s.coopDecorAllowed)||a==='rate_coop','仅可执行受邀指定的「'+fi.service+'」服务，一人不可兼任多职','E_PERMISSION')
 else if(w)check(w.role===role,'仅可执行约定岗位','E_PERMISSION')
 else{
  check(!active.some(q=>q.role===role),'岗位已委托或权限不足','E_PERMISSION')
  if(coopRole)check(!activeInvsHere.some(q=>q.service===coopRole),'好友正在值守「'+coopRole+'」工位，避免并发冲突','E_PERMISSION')
 }
 const c=s.cargo
 if(c&&c.job===job)check(['return','unseal','补货','close'].includes(a),'请先完成搬运')
 const near=(x,z,r=1.42)=>Math.hypot(p.pos[0]-x,p.pos[1]-z)<=r
 if(a==='pickup'||a==='accept_delivery')check(near(-1.07,3.56+extra))
 if(['return','expand','宣传'].includes(a))check(near(0,4.25+extra))
 if(a==='poster')check(near(0,4.25+extra,2.2))
 if(['收银','scan','pay','pack','cancel_order','buy','skip','price'].includes(a))check(near(.68,-2.5))
 if(role==='裁剪')check(near(-3.65,-2.5))
 if(a==='design'||a==='reproduce')check(near(3.15,3.32),'请到进门右侧的原创设计台')
 if(a==='self_checkout')check(s.layout.some(x=>x[0]===8&&near(x[1],x[2],2.2)),'请靠近自助收银机')
 if(a==='gacha')check(s.layout.some(x=>x[0]===9&&near(x[1],x[2],2.2)),'请靠近花间扭蛋机')
 if(a==='photo')check(s.layout.some(x=>x[0]===11&&near(x[1],x[2],2.2)),'请靠近花间打卡花墙')
 const serviceLayout=(s.currentFloor??1)===1?s.layout:(s.floorLayouts?.[s.currentFloor]||[])
 if(a==='serve_tea')check(serviceLayout.some(x=>x[0]===12&&near(x[1],x[2],2.2)),'请靠近香氛茶歇吧台')
 if(a==='service_desk')check(near(.68,-2.5,2.2)||s.layout.some(x=>x[0]===12&&near(x[1],x[2],2.2)),'请走到服务台或前台附近操作')
 if(a==='推销'&&!p.mode)check(near(0,0,3.6)||s.layout.some(x=>sku(x)>=0&&near(x[1],x[2],3.6)),'请在店内货架区推销')
 const debit=v=>{check(me.cash>=v,'可用金币不足（负债状态下禁止进货/扩建/雇佣，请先售货或清仓回笼）','E_INSUFFICIENT_FUNDS');me.cash=money(me.cash-v)}
 const owner=users[fi?.owner||w?.owner||u]
 check(s.setup||a==='setup','请先布置新店')
 const cashier=active.find(v=>v.role==='收银')
 let offerResult
 if(a==='推销'&&p.mode){
  offerResult=physicalOffer(s,me,p,now,serviceLayout,job)
  if(p.employee||!offerResult.accepted)return {...view(),offerResult}
 }else if(a==='unlock_case'){
  const fl=s.currentFloor??1
  const hasCase=fl===5||serviceLayout.some(row=>row[0]>=2&&['jewelry_case','glass_case'].includes(BD.FIXTURES_60[row[0]-2]?.shape))
  check(hasCase,'当前楼层没有玻璃珍宝专柜')
  const firstOpen=now>=(s.caseUnlockedUntil||0)
  s.caseUnlockedUntil=now+90
  if(firstOpen)s.satisfaction=Math.min(100,s.satisfaction+1)
  s.last='已持钥匙开启珍宝玻璃专柜（90 秒陪同鉴赏，珠宝成交率 +15%）'
 }else if(a==='resolve_after_sales'){
  const req=s.afterSales
  check(req,'当前没有待处理的售后申请')
  const mode=p.mode
  check(['exchange','repair','refund'].includes(mode),'无效售后处理方式')
  const skuA=req.sku
  if(mode==='exchange'){
   check(s.shelf[skuA]>0||s.stock[skuA]>0,'该款暂无库存可用于换码')
   syncSizes(s)
   const curSz=s.sizes[skuA]
   if(curSz&&(curSz[req.swapTo]||0)>0){curSz[req.swapTo]--;curSz[req.size]=(curSz[req.size]||0)+1}
   owner.cash=money(owner.cash+15);s.sales=money(s.sales+15);s.totalSales=money(s.totalSales+15);s.profit=money(s.profit+15)
   journal(s,'after_sales',15,owner.cash)
   s.satisfaction=Math.min(100,s.satisfaction+4);addVipPoints(s,25);s.afterSales=null
   s.last='已为 '+req.guest+' 免费换码（'+req.size+'→'+req.swapTo+'），顺手加购 +¥15 · 满意度 +4'
  }else if(mode==='repair'){
   const tailorSt=(s.staff||[]).find(e=>e.role==='tailor')
   const tip=tailorSt?20:10
   owner.cash=money(owner.cash+tip);s.sales=money(s.sales+tip);s.totalSales=money(s.totalSales+tip);s.profit=money(s.profit+tip)
   journal(s,'after_sales',tip,owner.cash)
   if(tailorSt){tailorSt.services=(tailorSt.services||0)+1;tailorSt.paidSales=money((tailorSt.paidSales||0)+tip)}
   s.satisfaction=Math.min(100,s.satisfaction+5);addVipPoints(s,30);s.afterSales=null
   s.last='已为 '+req.guest+' 完成售后熨烫修边 +¥'+tip+' · 满意度 +5'
  }else{
   const ref=money(req.price*0.8)
   owner.cash=money(owner.cash-ref);s.profit=money(s.profit-ref)
   journal(s,'after_sales',-ref,owner.cash)
   s.stock[skuA]++
   if(s.ledgerSold[skuA]>0)s.ledgerSold[skuA]--
   else s.ledgerIn[skuA]++
   s.satisfaction=Math.min(100,s.satisfaction+2);addVipPoints(s,10);s.afterSales=null
   s.last='已为 '+req.guest+' 办理无忧退货 −¥'+ref+' · 商品已回仓（满意度 +2）'
  }
 }else if(a==='toggle_coop_decor'){
  check(!fi&&!w,'仅房主可修改协店装修授权','E_PERMISSION')
  s.coopDecorAllowed=!s.coopDecorAllowed
  s.last=s.coopDecorAllowed?'已开启好友货架摆放授权':'已关闭好友货架摆放授权'
 }else if(a==='rate_coop'){
  const entry=(me.rateableCoops||[]).find(x=>x.id===p.inviteId&&!x.rated)
  check(entry,'该次协作已评价或不存在','E_DUPLICATE')
  entry.rated=true
  const puid=entry.partnerUid
  if(me.friends[puid])me.friends[puid].intimacy=(me.friends[puid].intimacy||0)+5
  if(users[puid]?.friends?.[u])users[puid].friends[u].intimacy=(users[puid].friends[u].intimacy||0)+5
  pushNotice(me,'已为好友 '+entry.partnerName+' 送出协作好评（双方亲密度 +5）',now)
  if(users[puid])pushNotice(users[puid],'收到来自 '+me.name+' 的协作好评（亲密度 +5）',now)
  s.last='已送出协作好评 · 双方亲密度 +5'
 }else if(a==='ad_relief'){
  check(!fi&&!w,'仅店主本人可领取周转补贴','E_PERMISSION')
  check(!s.ticket,'请先完成当前收银单','E_IN_TRANSIT')
  check(me.cash<100,'当前资金充足，无需应急周转补贴')
  const rid=String(p.receiptId||'').trim()
  check(rid.length>=4&&rid.length<=80,'广告凭证无效')
  check(!me.usedAdReceipts.includes(rid),'该激励视频凭证已领取，不可重复发放','E_REPLAY')
  const dk=dayKeyOf(now)
  if(me.adReliefDay!==dk){me.adReliefDay=dk;me.adReliefCountToday=0}
  check(me.adReliefCountToday<3,'今日应急周转激励已达 3 次上限')
  me.usedAdReceipts.push(rid);if(me.usedAdReceipts.length>64)me.usedAdReceipts=me.usedAdReceipts.slice(-64)
  me.adReliefCountToday++
  me.cash=money(me.cash+180)
  journal(s,'ad_relief',180,me.cash)
  s.last='应急周转补贴已到账 +¥180（今日 '+me.adReliefCountToday+'/3）'
 }else if(a==='ad_daily_bonus'){
  check(!fi&&!w,'仅店主本人可领取日结补贴','E_PERMISSION')
  check(s.closed&&s.bill,'请先打烊生成营业日报后再领取')
  check(!s.bill.adBonusClaimed,'本日营业补贴已领取','E_DUPLICATE')
  const rid=String(p.receiptId||'').trim()
  check(rid.length>=4&&rid.length<=80,'广告凭证无效')
  check(!me.usedAdReceipts.includes(rid),'该激励视频凭证已领取','E_REPLAY')
  const dk=dayKeyOf(now)
  if(me.adBonusDay!==dk){me.adBonusDay=dk;me.adBonusCountToday=0}
  check(me.adBonusCountToday<1,'今日日结经营补贴已达 1 次上限')
  const bonus=money(Math.min(240,Math.max(60,(s.bill.sales||0)*0.2)))
  me.usedAdReceipts.push(rid);if(me.usedAdReceipts.length>64)me.usedAdReceipts=me.usedAdReceipts.slice(-64)
  me.adBonusCountToday++;s.bill.adBonusClaimed=true;s.bill.adBonus=bonus
  me.cash=money(me.cash+bonus);journal(s,'ad_daily_bonus',bonus,me.cash)
  s.last='日结经营补贴已到账 +¥'+bonus
 }else if(a==='ad_gacha'){
  check(!fi&&!w,'仅店主本人可使用激励扭蛋','E_PERMISSION')
  check(!s.ticket,'请先完成当前收银单','E_IN_TRANSIT')
  check(s.level>=3||s.layout.some(x=>x[0]===9)||(s.owned?.[9]||0)>0,'需店铺达 Lv.3 或购入花间扭蛋机后解锁')
  check(s.gachaCount<8,'今日扭蛋次数已用完')
  const rid=String(p.receiptId||'').trim()
  check(rid.length>=4&&rid.length<=80,'广告凭证无效')
  check(!me.usedAdReceipts.includes(rid),'该激励视频凭证已领取','E_REPLAY')
  const dk=dayKeyOf(now)
  if(me.adGachaDay!==dk){me.adGachaDay=dk;me.adGachaCountToday=0}
  check(me.adGachaCountToday<2,'今日免费激励扭蛋已达 2 次上限')
  me.usedAdReceipts.push(rid);if(me.usedAdReceipts.length>64)me.usedAdReceipts=me.usedAdReceipts.slice(-64)
  me.adGachaCountToday++
  const roll=(s.day*13+s.gachaCount*7+s.sold+1)%4
  s.gachaCount++
  let prize
  if(roll===0){me.cash=money(me.cash+55);s.profit=money(s.profit+55);prize={tier:0,title:'金币福袋',desc:'获得 ¥55 营业彩金',color:'#e8b85b',at:now}}
  else if(roll===1){addBrandReviews(me,1);prize={tier:1,title:'好评徽章',desc:'全连锁好评 +1（当前 Lv.'+s.level+'）',color:'#5fa382',at:now}}
  else if(roll===2){s.boost=Math.min(24,s.boost+8);s.satisfaction=Math.min(100,s.satisfaction+5);prize={tier:2,title:'人气礼券',desc:'顾客预算 +8 · 满意度 +5',color:'#d97a63',at:now}}
  else{me.cash=money(me.cash+80);s.profit=money(s.profit+80);s.satisfaction=Math.min(100,s.satisfaction+4);prize={tier:3,title:'限定金蛋',desc:'惊喜大奖 ¥80 · 满意度 +4',color:'#f4c95d',at:now}}
  s.lastGacha=prize;s.last='激励扭蛋开出「'+prize.title+'」· '+prize.desc
 }else if(a==='ad_rush_promo'){
  check(!fi&&!w,'仅店主本人可开启热潮宣传','E_PERMISSION')
  check(!s.ticket,'请先完成当前收银单','E_IN_TRANSIT')
  const rid=String(p.receiptId||'').trim()
  check(rid.length>=4&&rid.length<=80,'广告凭证无效')
  check(!me.usedAdReceipts.includes(rid),'该激励视频凭证已领取','E_REPLAY')
  const dk=dayKeyOf(now)
  if(me.adRushDay!==dk){me.adRushDay=dk;me.adRushCountToday=0}
  check(me.adRushCountToday<2,'今日热潮宣传激励已达 2 次上限')
  me.usedAdReceipts.push(rid);if(me.usedAdReceipts.length>64)me.usedAdReceipts=me.usedAdReceipts.slice(-64)
  me.adRushCountToday++
  s.boost=Math.min(30,s.boost+12);s.promoUntil=now+45;s.satisfaction=Math.min(100,s.satisfaction+5)
  s.last='限时热潮宣传已开启（顾客预算 +12 · 满意度 +5 · 45 秒）'
 }else if(a==='ad_airdrop_orders'){
  check(!fi&&!w,'仅店主本人可使用极速空运','E_PERMISSION')
  check(!s.ticket,'请先完成当前收银单','E_IN_TRANSIT')
  const pending=(s.orders||[]).filter(q=>!q.arrived)
  const extPend=s.extOrders||[]
  check(pending.length>0||extPend.length>0,'当前没有在途货单需要空运')
  const rid=String(p.receiptId||'').trim()
  check(rid.length>=4&&rid.length<=80,'广告凭证无效')
  check(!me.usedAdReceipts.includes(rid),'该激励视频凭证已领取','E_REPLAY')
  const dk=dayKeyOf(now)
  if(me.adAirdropDay!==dk){me.adAirdropDay=dk;me.adAirdropCountToday=0}
  check(me.adAirdropCountToday<2,'今日极速空运激励已达 2 次上限')
  me.usedAdReceipts.push(rid);if(me.usedAdReceipts.length>64)me.usedAdReceipts=me.usedAdReceipts.slice(-64)
  me.adAirdropCountToday++
  for(const q of pending){q.at=now;q.arrived=true;q.dueDay=null}
  let extQty=0
  for(const eo of extPend){s.extShelf[eo.id]=(s.extShelf[eo.id]||0)+eo.qty;extQty+=eo.qty}
  s.extOrders=[]
  const msgParts=[]
  if(pending.length)msgParts.push(pending.length+' 笔核心货单已达门口')
  if(extQty)msgParts.push(extQty+' 件批发次日货已直达上架')
  s.last='✈️ 极速空运直达！'+msgParts.join('，')+'（今日 '+me.adAirdropCountToday+'/2）'
 }else if(a==='ad_fabric'){
  check(!fi&&!w,'仅店主本人可领取面料补给','E_PERMISSION')
  check(!s.ticket,'请先完成当前收银单','E_IN_TRANSIT')
  check(s.level>=2||s.designs.length>baseCount||(s.wholesalers||[]).includes('W12'),'需达 Lv.2、创作原创或签约面料商后解锁')
  const rid=String(p.receiptId||'').trim()
  check(rid.length>=4&&rid.length<=80,'广告凭证无效')
  check(!me.usedAdReceipts.includes(rid),'该激励视频凭证已领取','E_REPLAY')
  const dk=dayKeyOf(now)
  if(me.adFabricDay!==dk){me.adFabricDay=dk;me.adFabricCountToday=0}
  check(me.adFabricCountToday<2,'今日免费面料补给已达 2 次上限')
  me.usedAdReceipts.push(rid);if(me.usedAdReceipts.length>64)me.usedAdReceipts=me.usedAdReceipts.slice(-64)
  me.adFabricCountToday++
  s.fabricRolls=(s.fabricRolls||0)+2
  s.last='🧵 免费高定面料补给到账 +2 卷（当前 '+s.fabricRolls+' 卷 · 今日 '+me.adFabricCountToday+'/2）'
 }else if(a==='ad_vip_visit'){
  check(!fi&&!w,'仅店主本人可邀请时尚博主探店','E_PERMISSION')
  check(!s.ticket,'请先完成当前收银单','E_IN_TRANSIT')
  check(s.level>=2,'需店铺达 Lv.2 后开放时尚博主探店邀约')
  const rid=String(p.receiptId||'').trim()
  check(rid.length>=4&&rid.length<=80,'广告凭证无效')
  check(!me.usedAdReceipts.includes(rid),'该激励视频凭证已领取','E_REPLAY')
  const dk=dayKeyOf(now)
  if(me.adVipDay!==dk){me.adVipDay=dk;me.adVipCountToday=0}
  check(me.adVipCountToday<1,'今日时尚博主探店已达 1 次上限')
  me.usedAdReceipts.push(rid);if(me.usedAdReceipts.length>64)me.usedAdReceipts=me.usedAdReceipts.slice(-64)
  me.adVipCountToday++
  const amt=s.level>=6?360:s.level>=4?260:160
  me.cash=money(me.cash+amt);s.sales=money(s.sales+amt);s.totalSales=money(s.totalSales+amt);s.profit=money(s.profit+amt)
  s.vipCount=(s.vipCount||0)+1;addBrandReviews(me,2)
  s.satisfaction=Math.min(100,s.satisfaction+6);s.boost=Math.min(30,s.boost+12);s.promoUntil=Math.max(s.promoUntil||0,now)+35
  journal(s,'ad_vip_visit',amt,me.cash)
  s.last='🌟 时尚博主探店大单成交 +¥'+amt+' · 全店好评 +2 · 满意度 +6！'
 }else if(a==='ad_staff_boost'){
  check(!fi&&!w,'仅店主本人可开启全员特训提速','E_PERMISSION')
  check(!s.ticket,'请先完成当前收银单','E_IN_TRANSIT')
  check((s.staff||[]).length>0,'请先招募至少 1 名在岗员工')
  const rid=String(p.receiptId||'').trim()
  check(rid.length>=4&&rid.length<=80,'广告凭证无效')
  check(!me.usedAdReceipts.includes(rid),'该激励视频凭证已领取','E_REPLAY')
  const dk=dayKeyOf(now)
  if(me.adStaffDay!==dk){me.adStaffDay=dk;me.adStaffCountToday=0}
  check(me.adStaffCountToday<1,'今日员工免费特训提速已达 1 次上限')
  me.usedAdReceipts.push(rid);if(me.usedAdReceipts.length>64)me.usedAdReceipts=me.usedAdReceipts.slice(-64)
  me.adStaffCountToday++
  const trainee=[...s.staff].sort((a,b)=>(a.level-b.level)||(a.xp-b.xp))[0]
  if(trainee.level<10)trainee.level++;else trainee.xp=100
  for(const st of s.staff)st.serviceAt=0
  s.staffBoostUntil=Math.max(s.staffBoostUntil||0,now)+180
  s.last='⚡ '+trainee.name+' 免费特训升至 Lv.'+trainee.level+'，全员开启 3 分钟双倍服务提速！'
 }else if(a==='ad_restock_size'){
  check(!fi&&!w,'仅店主本人可使用缺码急救调货','E_PERMISSION')
  check(!s.ticket,'请先完成当前收银单','E_IN_TRANSIT')
  const skuI=g.i,needSize=g.size||'M'
  check(g.sizeShortage||(s.shelf[skuI]||0)<=0,'当前队首顾客尺码现货充足，无需急救调货')
  check(capacity(s,skuI)>s.shelf[skuI]||g.sizeShortage,'对应货架已满，请先腾出货位')
  const rid=String(p.receiptId||'').trim()
  check(rid.length>=4&&rid.length<=80,'广告凭证无效')
  check(!me.usedAdReceipts.includes(rid),'该激励视频凭证已领取','E_REPLAY')
  const dk=dayKeyOf(now)
  if(me.adRestockSizeDay!==dk){me.adRestockSizeDay=dk;me.adRestockSizeCountToday=0}
  check(me.adRestockSizeCountToday<3,'今日缺码急救调货已达 3 次上限')
  me.usedAdReceipts.push(rid);if(me.usedAdReceipts.length>64)me.usedAdReceipts=me.usedAdReceipts.slice(-64)
  me.adRestockSizeCountToday++
  s.shelf[skuI]++;s.ledgerIn[skuI]++
  s.sizes=s.sizes||{};s.sizes[skuI]=s.sizes[skuI]||{S:0,M:0,L:0}
  s.sizes[skuI][needSize]=(s.sizes[skuI][needSize]||0)+1
  syncSizes(s)
  const itemNm=skuI<baseCount?BD.BASE_SIX[skuI].name:s.designs[skuI].name
  s.last='🚚 缺码急救调货送达！'+itemNm+'（'+needSize+' 码）+1 件已直上货架（今日 '+me.adRestockSizeCountToday+'/3）'
 }else if(a==='ad_auto_tidy'){
  check(!fi&&!w,'仅店主本人可使用一键理货整理','E_PERMISSION')
  check(!s.ticket,'请先完成当前收银单','E_IN_TRANSIT')
  const leftTrials=Object.values(s.trials||{}).filter(tr=>tr.state==='left')
  const canMove=s.stock.some((stk,k)=>{const res=c?.i===k?c.left:0;return stk>0&&capacity(s,k)-s.shelf[k]-res>0})
  check(leftTrials.length>0||canMove,'试衣间与货架已整齐，暂无可自动整理补货项目')
  const rid=String(p.receiptId||'').trim()
  check(rid.length>=4&&rid.length<=80,'广告凭证无效')
  check(!me.usedAdReceipts.includes(rid),'该激励视频凭证已领取','E_REPLAY')
  const dk=dayKeyOf(now)
  if(me.adAutoTidyDay!==dk){me.adAutoTidyDay=dk;me.adAutoTidyCountToday=0}
  check(me.adAutoTidyCountToday<2,'今日一键理货整理已达 2 次上限')
  me.usedAdReceipts.push(rid);if(me.usedAdReceipts.length>64)me.usedAdReceipts=me.usedAdReceipts.slice(-64)
  me.adAutoTidyCountToday++
  let tidied=0,moved=0
  for(const tr of leftTrials){restore(s,tr.i);tr.state='tidied';tidied++}
  for(let k=0;k<s.stock.length;k++){
   const res=c?.i===k?c.left:0,space=Math.max(0,capacity(s,k)-s.shelf[k]-res),mv=Math.min(s.stock[k],space)
   if(mv>0){s.stock[k]-=mv;s.shelf[k]+=mv;moved+=mv}
  }
  syncSizes(s);s.satisfaction=Math.min(100,s.satisfaction+4)
  s.last='✨ 一键全店理货完成！整理试衣间 '+tidied+' 件、补架 '+moved+' 件（满意度 +4 · 今日 '+me.adAutoTidyCountToday+'/2）'
 }else if(a==='ad_design_bonus'){
  check(!fi&&!w,'仅店主本人可使用原创高定增产','E_PERMISSION')
  check(!s.ticket,'请先完成当前收银单','E_IN_TRANSIT')
  check(s.designs.length>baseCount,'请先在原创设计台创作至少 1 款原创服装')
  const skuK=p.sku??(s.designs.length-1)
  check(int(skuK,baseCount,s.designs.length-1),'无效原创款式')
  const rid=String(p.receiptId||'').trim()
  check(rid.length>=4&&rid.length<=80,'广告凭证无效')
  check(!me.usedAdReceipts.includes(rid),'该激励视频凭证已领取','E_REPLAY')
  const dk=dayKeyOf(now)
  if(me.adDesignBonusDay!==dk){me.adDesignBonusDay=dk;me.adDesignBonusCountToday=0}
  check(me.adDesignBonusCountToday<2,'今日原创高定增产已达 2 次上限')
  me.usedAdReceipts.push(rid);if(me.usedAdReceipts.length>64)me.usedAdReceipts=me.usedAdReceipts.slice(-64)
  me.adDesignBonusCountToday++
  s.stock[skuK]+=3;s.ledgerIn[skuK]+=3
  s.last='✂️ 原创高定增产完工！「'+s.designs[skuK].name+'」+3 件已入库（今日 '+me.adDesignBonusCountToday+'/2）'
 }else if(a==='claim_offline'||a==='ad_offline_double'){
  check(!fi&&!w,'仅店主本人可领取托管收益','E_PERMISSION')
  const pend=me.offlinePending
  check(pend&&pend.amount>0,'当前没有待领取的托管收益')
  let mult=1
  if(a==='ad_offline_double'){
   const rid=String(p.receiptId||'').trim()
   check(rid.length>=4&&rid.length<=80,'广告凭证无效')
   check(!me.usedAdReceipts.includes(rid),'该激励视频凭证已领取','E_REPLAY')
   const dk=dayKeyOf(now)
   if(me.adOfflineDay!==dk){me.adOfflineDay=dk;me.adOfflineCountToday=0}
   check(me.adOfflineCountToday<2,'今日离线双倍收益已达 2 次上限')
   me.usedAdReceipts.push(rid);if(me.usedAdReceipts.length>64)me.usedAdReceipts=me.usedAdReceipts.slice(-64)
   me.adOfflineCountToday++
   mult=2
  }
  const gain=money(pend.amount*mult)
  me.offlinePending=null;me.lastActiveAt=now
  me.cash=money(me.cash+gain);s.profit=money(s.profit+gain)
  journal(s,a==='ad_offline_double'?'ad_offline_double':'offline_earnings',gain,me.cash)
  s.last=(mult===2?'✨ 双倍托管收益到账 +¥':'💰 托管收益已领取 +¥')+gain+'（离店 '+pend.minutes+' 分钟）'
 }else if(a==='staff_duty'){
  const kind=p.kind,fl=s.currentFloor??1,cdScale=(s.staffBoostUntil||0)>now?0.5:1
  const roleMap={cashier:'cashier',tidy:'merchandiser',restock:'merchandiser',tailor:'tailor'}
  check(Object.hasOwn(roleMap,kind),'无效员工服务类型')
  const st=s.staff.find(e=>e.id===p.employee)
  check(!job&&st&&(st.floor??1)===fl&&p.floor===fl&&st.role===roleMap[kind],'员工不在岗')
  check(now>=(st.serviceAt||0),'员工服务冷却中')
  if(kind==='cashier'){
   check(fl===1&&!s.ticket,'收银台已有进行中订单')
   check(!activeInvsHere.some(inv=>inv.service==='收银')&&!cashier,'当前由人工负责收银')
   check(g.ok&&s.arrivals[g.n]+34<=now,'暂无等候替补结账的顾客')
   const soldNow=g.reservedOnly?[]:g.basket
   const baseV=money(soldNow.reduce((sum,k)=>sum+s.price[k],0))
   const add=releaseOffer(s,g.n,true)
   const lvBonus=Math.min(15,money((baseV+add.value)*st.level*0.03))
   const totalV=money(baseV+add.value+add.pairBonus+lvBonus)
   const expense=add.cost+soldNow.reduce((sum,k)=>sum+stockCost(s,k),0)
   recordSale(s,soldNow)
   for(const k of soldNow){consumeSize(s,k,g.size);s.shelf[k]--;s.ledgerSold[k]++}
   syncSizes(s)
   depart(s,true)
   addVipPoints(s,add.pairBonus?25:15)
   maybeSpawnAfterSales(s,g.i,g.size,s.price[g.i])
   s.sales=money(s.sales+totalV);s.totalSales=money(s.totalSales+totalV)
   s.profit=money(s.profit+totalV-expense);me.cash=money(me.cash+totalV)
   journal(s,'staff_duty',totalV,me.cash)
   const delta=g.mood==='happy'?2:g.mood==='neutral'?1:-2
   s.satisfaction=Math.max(0,Math.min(100,s.satisfaction+delta))
   st.services=(st.services||0)+1
   st.paidItems=(st.paidItems||0)+soldNow.length+(add.value?1:0)
   st.paidSales=money((st.paidSales||0)+totalV)
   st.xp=(st.xp||0)+12
   while(st.xp>=100&&st.level<10){st.xp-=100;st.level++}
   st.serviceAt=now+Math.round(18*cdScale)
   s.last='收银员 '+st.name+' 替补结账 +¥'+totalV+(add.pairBonus?'（含搭配 +¥'+add.pairBonus+'）':'')
  }else if(kind==='tidy'){
   check(fl===1,'试衣间在一楼')
   const entry=Object.values(s.trials||{}).find(t=>t.state==='left')
   check(entry,'暂无试衣间留件')
   entry.state='tidied';restore(s,entry.i)
   s.satisfaction=Math.min(100,s.satisfaction+2)
   st.services=(st.services||0)+1;st.xp=(st.xp||0)+8
   while(st.xp>=100&&st.level<10){st.xp-=100;st.level++}
   st.serviceAt=now+Math.round(16*cdScale)
   s.last='理货员 '+st.name+' 整理试衣间留件（满意度 +2）'
  }else if(kind==='restock'){
   check(fl===1&&!activeInvsHere.some(inv=>inv.service==='理货'),'当前由好友负责理货')
   let picked=null
   check(!('sku' in p)||(Number.isInteger(p.sku)&&p.sku>=0&&p.sku<s.stock.length),'补货款式无效')
   for(let idxK=0;idxK<s.stock.length;idxK++){
    if(p.sku!=null&&p.sku!==idxK)continue
    if(s.stock[idxK]>0){
     const res=c?.i===idxK?c.left:0
     const space=capacity(s,idxK)-s.shelf[idxK]-res
     if(space>0){picked=[idxK,Math.min(2,s.stock[idxK],space)];break}
    }
   }
   check(picked,'暂无可自动补架的仓库存货')
   let [idxK,qtyK]=picked
   if('slot' in p){
    check(Number.isInteger(p.slot)&&p.slot>=0&&p.slot<s.layout.length,'货架已移动')
    const count=stock=>globalThis.ShopDisplay.allocation(s.layout,stock)[p.slot]
    const before=count(s.shelf),next=s.shelf.slice()
    next[idxK]++
    check(count(next)>before,'货架顺序已变化')
    next[idxK]+=qtyK-1
    qtyK=count(next)-before
   }
   s.stock[idxK]-=qtyK;s.shelf[idxK]+=qtyK
   st.services=(st.services||0)+1;st.restocked=(st.restocked||0)+qtyK;st.xp=(st.xp||0)+8
   while(st.xp>=100&&st.level<10){st.xp-=100;st.level++}
   st.serviceAt=now+Math.round(18*cdScale)
   s.last='理货员 '+st.name+' 自动补架 ×'+qtyK
  }else if(kind==='tailor'){
   check(fl===1&&!s.repair,'改衣台正在使用中')
   const fee=Math.min(95,money(42+st.level*5))
   s.sales=money(s.sales+fee);s.totalSales=money(s.totalSales+fee)
   s.profit=money(s.profit+fee);me.cash=money(me.cash+fee)
   journal(s,'staff_duty',fee,me.cash)
   st.services=(st.services||0)+1;st.paidSales=money((st.paidSales||0)+fee)
   if(st.services%2===0)s.satisfaction=Math.min(100,s.satisfaction+1)
   st.xp=(st.xp||0)+10
   while(st.xp>=100&&st.level<10){st.xp-=100;st.level++}
   st.serviceAt=now+Math.round(28*cdScale)
   s.last='裁缝师 '+st.name+' 完成改衣单 +¥'+fee
  }
 }else if(a==='整理'){
 const item=s.trials[p.id]
 check(int(p.id,0,s.arrivals.length-1)&&item?.state==='left'&&p.i===item.i&&p.gesture==='sort'&&near(2.12,-2.12),'请在试衣间旁整理待收衣物')
 restore(s,item.i);item.state='tidied';s.satisfaction=Math.min(100,s.satisfaction+2);s.last='试衣间整理完成 · 衣物已归位（满意度 +2）'
 }else if(a==='setup'){
 check(!s.setup&&int(j,0,1)&&[-3,3].includes(p.x)&&[1,-1.5].includes(p.z)&&int(p.r,0,3)&&int(p.theme,0,9))
 const shelf=[0,0,0,0,0,0];shelf[j]=3
 const ledgerIn=[0,0,0,0,0,0];ledgerIn[j]=3
 Object.assign(s,shop(now,s.day,{...s,setup:true,theme:p.theme,shelf,ledgerIn,ledgerSold:[0,0,0,0,0,0],suppliers:[j],layout:[[j,p.x,p.z,p.r]],last:'新店开张'}))
 openBooks(me,s)
 s.floorMeta['1'].theme=p.theme
 if(me.shops.length===1)me.sharedSuppliers=[j]
 syncAccountShared(me)
 }else if(a==='supplier'){
 check(int(j,0,baseCount-1)&&!s.suppliers.includes(j)&&s.level>=supplierLvl[j],'等级不足或已签约')
 debit(supplierCost[j]);s.suppliers.push(j);syncAccountShared(me);s.last='签约成功（全连锁共享），可以订货'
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
 if(sc===0){debit(200);s.expanded=true;s.scale=1;s.revision++;s.last='店铺扩建至 156㎡ 华堂！（已享开业补贴价 ¥200）'}
 else if(sc===1){debit(680);s.expanded=true;s.scale=2;s.revision++;s.last='旗舰扩建完成 · 220㎡ 豪华广场落成！'}
 else throw Error('已达最大 220㎡ 旗舰规模')
 }else if(a==='preview_floor'){
 const sid=legacyStyleMap[p.styleId]||p.styleId,tpl=p.template||'T01',tz=p.targetZone||'omni'
 const spec=[...BD.B1_STYLES,...BD.UPPER_STYLES].find(x=>x.id===sid)
 check(spec,'无效楼层风格')
 check(BD.FLOOR_TEMPLATES.some(t=>t.id===tpl),'无效楼层格局模板（T01–T05）')
 s.previewFloor={styleId:sid,template:tpl,targetZone:tz,at:now}
 s.last='👀 已查看「'+spec.name+'」（模板 '+tpl+' · 未扣费、未锁定风格）'
 }else if(a==='build_floor'){
 check(!fi&&!w,'仅店长本人可执行不可逆扩层建设','E_PERMISSION')
 const fm=s.floorMeta
 if(p.styleId){
  const sid=legacyStyleMap[p.styleId]||p.styleId,tplId=p.template
  check(p.confirmLock===true,'请二次确认：选定此楼层建设风格后不可撤回更改','E_IRREVERSIBLE')
  check(Object.keys(fm).length<floorsCfg.max_floors_total,'单店最多仅可建设 8 层（地下层 B1×1 + 1F~7F）','E_LAYOUT_BLOCKED')
  const b1Spec=BD.B1_STYLES.find(x=>x.id===sid)
  if(b1Spec){
   check(!fm['0'],'地下层 B1 仅最多建设 1 层','E_STYLE_USED')
   const tpl=tplId||b1Spec.template||'T05'
   check(BD.FLOOR_TEMPLATES.some(t=>t.id===tpl),'无效楼层格局模板')
   debit(b1Spec.cost)
   const buildId='bld_'+id().replace(/-/g,'').slice(0,8)
   fm['0']={floor:0,label:'B1',zone:'basement',styleId:sid,template:tpl,blueprint:0,theme:b1Spec.theme,locked:true,rackLimit:b1Spec.rackLimit,area:b1Spec.area,luxury:b1Spec.luxury,orientation:b1Spec.orientation,readyAt:now+b1Spec.waitSec,buildId,completedOnce:false}
   s.floorLayouts['0']=b1Spec.layout.map(x=>[...x])
   s.floorAudit.push({action:'build_floor',floor:0,styleId:sid,buildId,cost:b1Spec.cost,at:now})
   s.hasBasement=true;s.previewFloor=null;s.transit.elevator=true
   s.last='🏗 B1 地下活动层「'+b1Spec.name+'」开工建设（'+b1Spec.area+' · '+tpl+' · 约 '+b1Spec.waitSec+'s，可跳过）'
  }else{
   const upSpec=BD.UPPER_STYLES.find(x=>x.id===sid)
   check(upSpec,'无效楼层建设风格')
   const above=Object.values(fm).filter(m=>m.floor>=1)
   check(above.length<floorsCfg.max_above_ground,'1F~7F 最多建设 7 层（含地下层共 8 层）','E_LAYOUT_BLOCKED')
   const used=new Set(above.map(m=>m.styleId).filter(Boolean))
   check(!used.has(sid),'「'+upSpec.name+'」风格已在本店使用，1~7层风格不可重复选择','E_STYLE_USED')
   let targetZone=upSpec.zone
   if(!upSpec.exclusive){
    const tz=p.targetZone||'omni'
    check(['women','men','kids','omni'].includes(tz),'全品类通用风格可绑定女装/男装/童装/综合分区')
    targetZone=tz
   }
   const zspec=BD.FLOOR_ZONES.find(z=>z.key===targetZone)
   if(zspec){
    const curZ=Object.values(fm).filter(m=>m.zone===targetZone).length
    check(curZ<zspec.maxFloors,'「'+zspec.name+'」限建 '+zspec.maxFloors+' 层，不可重复建设','E_STYLE_USED')
   }
   const tpl=tplId||upSpec.template||'T01'
   check(BD.FLOOR_TEMPLATES.some(t=>t.id===tpl),'无效楼层格局模板')
   const fl=Math.max(...above.map(m=>m.floor))+1,lbl=fl+'F'
   debit(upSpec.cost)
   const buildId='bld_'+id().replace(/-/g,'').slice(0,8)
   fm[fl]={floor:fl,label:lbl,zone:targetZone,styleId:sid,template:tpl,blueprint:0,theme:upSpec.theme,locked:true,rackLimit:upSpec.rackLimit,area:upSpec.area,luxury:upSpec.luxury,orientation:upSpec.orientation,readyAt:now+upSpec.waitSec,buildId,completedOnce:false}
   s.floorLayouts[fl]=upSpec.layout.map(x=>[...x])
   s.floorAudit.push({action:'build_floor',floor:fl,styleId:sid,buildId,cost:upSpec.cost,at:now})
   s.usedStyleIds=[...new Set(Object.values(fm).filter(m=>m.floor>=1&&m.styleId).map(m=>m.styleId))].sort()
   s.previewFloor=null
   if(fl>s.floors)s.floors=fl
   if(fl>=2)s.transit.escalator=true
   if(fl>=3)s.transit.elevator=true
   s.last='🏗 '+lbl+' · '+upSpec.zoneName+'「'+upSpec.name+'」开工（'+upSpec.area+' · '+tpl+' · 风格已锁定不可重复）'
  }
 }else if(p.zone){
  const zspec=BD.FLOOR_ZONES.find(z=>z.key===p.zone),bpIdx=p.blueprint??0
  check(zspec&&int(bpIdx,0,4),'无效楼层区域或蓝图示例')
  check(p.confirmLock===true,'请确认：选定此楼层装修风格后不可撤回更改','E_IRREVERSIBLE')
  check(Object.keys(fm).length<8,'已达 8 层高楼建造上限','E_LAYOUT_BLOCKED')
  const curZoneCnt=Object.values(fm).filter(m=>m.zone===p.zone).length
  check(curZoneCnt<zspec.maxFloors,'「'+zspec.name+'」最多仅可建设 '+zspec.maxFloors+' 层','E_STYLE_USED')
  let fl,lbl
  if(zspec.isBasement){fl=0;lbl='B1'}
  else{const above=Object.values(fm).filter(m=>m.floor>=1).map(m=>m.floor);fl=Math.max(...above)+1;lbl=fl+'F'}
  check(!fm[fl],'该楼层已存在','E_DUPLICATE')
  const bp=BD.FLOOR_BLUEPRINTS[p.zone][bpIdx]
  debit(zspec.cost)
  fm[fl]={floor:fl,label:lbl,zone:p.zone,template:'T01',blueprint:bpIdx,theme:bp.theme,locked:true,rackLimit:bp.rackLimit,orientation:bp.orientation,readyAt:now+zspec.waitSec}
  s.floorLayouts[fl]=bp.layout.map(x=>[...x])
  s.hasBasement=!!fm['0']
  if(fl>s.floors)s.floors=fl
  if(fl>=2)s.transit.escalator=true
  if(fl>=3||fl===0)s.transit.elevator=true
  s.last='🏗 '+lbl+' · '+zspec.short+'（'+bp.name+'）开工装修中（约 '+zspec.waitSec+'s，到时自动完工）'
 }else{
  const fl=p.floor;check((fl===2||fl===3)&&fl===s.floors+1,'请按顺序逐层扩建（2F → 3F）')
  debit(fl===2?960:1480);s.floors=fl
  const zkey=fl===2?'men':'kids',bp=BD.FLOOR_BLUEPRINTS[zkey][0]
  fm[fl]={floor:fl,label:fl+'F',zone:zkey,styleId:fl===2?'f_men_british':'f_kids_cloud',template:fl===2?'T02':'T04',blueprint:0,theme:bp.theme,locked:true,rackLimit:bp.rackLimit,orientation:bp.orientation,readyAt:0}
  s.floorLayouts[fl]=bp.layout.map(x=>[...x])
  s.usedStyleIds=[...new Set(Object.values(fm).filter(m=>m.floor>=1&&m.styleId).map(m=>m.styleId))].sort()
  if(fl===2){s.transit.escalator=true;s.last='🎉 2F 男装绅士馆建成 · 已开通 3D 自动扶梯！'}
  else{s.transit.elevator=true;s.last='🎉 3F 童装亲子乐园建成 · 已开通 3D 观光电梯！'}
 }
 }else if(a==='b1_event'||a==='store_event'){
 const evId=p.event||'runway',ev=BD.STORE_EVENTS.find(x=>x.id===evId)
 check(ev,'无效店铺活动类型')
 const b1m=s.floorMeta['0']||{}
 if(ev.reqB1){
  check(s.hasBasement,'请先建设地下层 B1，再举办大型活动','E_LAYOUT_BLOCKED')
  check(now>=(b1m.readyAt||0),'B1 地下层仍在施工中，完工后方可举办活动','E_IN_TRANSIT')
 }
 check(now>=(s.showUntil||0),'当前已有活动正在进行中，不可重复叠加触发','E_IN_TRANSIT')
 debit(ev.cost)
 let styleBonus=25
 if(evId==='runway'&&b1m.styleId==='b1_runway')styleBonus=Math.round(ev.baseReward*0.35)
 else if(evId==='launch'&&b1m.styleId==='b1_launch')styleBonus=Math.round(ev.baseReward*0.25)+Math.max(0,s.designs.length-baseCount)*25
 else if(evId==='celebrity'&&b1m.styleId==='b1_celebrity')styleBonus=75
 else if(evId==='coop_flash'&&activeInvsHere.length)styleBonus=Math.round(ev.baseReward*0.30)
 else if(evId==='floor_promo')styleBonus=20*Object.keys(s.floorMeta).length
 const styBonus=10*s.staff.filter(st=>st.role==='stylist').reduce((v,st)=>v+st.level,0)
 const reward=money(ev.baseReward+styleBonus+styBonus)
 s.showUntil=now+ev.cd;s.showFloor=ev.reqB1?0:(s.currentFloor??1);s.showCount=(s.showCount||0)+1;s.b1EventType=evId;s.b1EventCount=(s.b1EventCount||0)+1
 s.vipCount=(s.vipCount||0)+1;s.boost=Math.min(36,s.boost+ev.boost);s.satisfaction=Math.min(100,s.satisfaction+ev.sat)
 me.cash=money(me.cash+reward);s.sales=money(s.sales+reward);s.totalSales=money(s.totalSales+reward);s.profit=money(s.profit+reward-ev.cost)
 addStaffXp(s,18)
 s.last='✨ 活动「'+ev.name+'」盛大开幕（投入 ¥'+ev.cost+'）！收益 +¥'+reward+' · 预算 +'+ev.boost+' · 满意度 +'+ev.sat
 }else if(a==='service_desk'){
 check(now>=(s.serviceDeskAt||0),'服务台接待冷却中，请稍候')
 s.serviceDeskAt=now+10;s.serviceDeskCount=(s.serviceDeskCount||0)+1;s.penalized=[]
 s.satisfaction=Math.min(100,s.satisfaction+5);s.boost=Math.min(30,s.boost+4)
 owner.cash=money(owner.cash+15);s.sales=money(s.sales+15);s.totalSales=money(s.totalSales+15);s.profit=money(s.profit+15)
 s.last='🛎 服务台礼宾接待完成 · 排队焦躁已安抚（满意度 +5 · 预算 +4 · 小费 +¥15）'
 }else if(a==='skip_build'){
 const adCfg=world.adConfig
 check(adCfg?.enabled===true,'广告加速未启用，请等待自然完工','E_PERMISSION')
 check(!fi&&!w&&!s.ticket,'收银或协作期间不可触发广告加速','E_PERMISSION')
 const meta=s.floorMeta[p.floor]
 check(Number.isInteger(p.floor)&&meta&&meta.buildId,'未找到施工中的楼层')
 const rc=p.receipt||p
 check(rc&&typeof rc.receiptId==='string'&&rc.receiptId.length>=6&&rc.buildId===meta.buildId&&rc.floor===p.floor&&rc.branch===me.at,'无效或伪造的激励视频回执','E_PERMISSION')
 if(typeof adCfg.verifyReceipt==='function')check(adCfg.verifyReceipt(rc,{uid:u,floor:p.floor,branch:me.at,buildId:meta.buildId})===true,'渠道广告回执校验未通过','E_PERMISSION')
 if(me.usedAdReceipts.includes(rc.receiptId))return view()
 if(now>=(meta.readyAt||0)||meta.completedOnce){meta.completedOnce=true;return view()}
 const dk=dayKeyOf(now)
 if(me.adSkipDay!==dk){me.adSkipDay=dk;me.adSkipCountToday=0}
 const limit=adCfg.dailyLimit??floorsCfg.ad_skip_daily_limit
 check(me.adSkipCountToday<limit,'今日激励视频加速次数已达上限，请等待自然完工','E_PERMISSION')
 me.adSkipCountToday++;me.usedAdReceipts.push(rc.receiptId)
 if(me.usedAdReceipts.length>64)me.usedAdReceipts=me.usedAdReceipts.slice(-64)
 meta.readyAt=now;meta.completedOnce=true
 s.floorAudit.push({action:'skip_build',floor:p.floor,buildId:meta.buildId,receiptId:rc.receiptId,at:now})
 s.last='🎉 激励视频加速验收通过 · '+meta.label+' 已提前完工！'
 }else if(a==='build_transit'){
 check((p.kind==='escalator'||p.kind==='elevator')&&!s.transit[p.kind],'该设施已建成')
 debit(p.kind==='escalator'?420:680);s.transit[p.kind]=true
 s.last=(p.kind==='escalator'?'3D 自动扶梯':'3D 玻璃观光电梯')+'已安装启用！'
 }else if(a==='switch_floor'){
 const meta=s.floorMeta[p.floor]
 check(Number.isInteger(p.floor)&&meta,'该楼层尚未开放')
 check(now>=(meta.readyAt||0),meta.label+' 正在施工中（剩余 '+Math.ceil(meta.readyAt-now)+'s），完工前不可进入','E_IN_TRANSIT')
 s.currentFloor=p.floor
 const zname=BD.FLOOR_ZONES.find(z=>z.key===meta.zone)?.name||meta.label
 s.last='已乘梯抵达 '+meta.label+' · '+zname
 }else if(a==='sign_wholesaler'){
 const ws=BD.WHOLESALERS.find(x=>x.id===p.wid)
 check(ws&&!s.wholesalers.includes(p.wid),'无效批发商或已签约')
 check(s.level>=ws.lvl,'需店铺 Lv.'+ws.lvl+' 方可签约「'+ws.name+'」')
 debit(ws.signCost);s.wholesalers.push(p.wid);syncAccountShared(me)
 s.last='🤝 已签约「'+ws.name+'」（全连锁共享）· '+ws.perk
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
 s.clearanceLots=(s.clearanceLots||0)+1;syncAccountShared(me)
 s.last='📦 55折尾货盲盒开箱：'+picked.map(x=>x.name).join('、')+'（各 +4 件已入架！）'
 }else if(a==='unlock_catalog'){
 const totalSkus=BD.CATALOG_200.length
 if(p.dept!==undefined){
  check(int(p.dept,0,BD.DEPTS.length-1),'无效分区')
  const locked=BD.CATALOG_200.filter(x=>x.dept===p.dept&&x.id>=6&&!s.extUnlocked.includes(x.id)).map(x=>x.id)
  check(locked.length,'该分区商品已全部解锁')
  const batch=locked.slice(0,10);debit(220)
  for(const cid of batch){s.extUnlocked.push(cid);s.extPrice[cid]??=BD.CATALOG_200[cid].price;s.extShelf[cid]=(s.extShelf[cid]||0)+2}
  syncAccountShared(me)
  s.last='已解锁 '+BD.DEPTS[p.dept].name+' '+batch.length+' 款新品（全连锁共享）并试陈列上架！'
 }else{
  const cid=p.id;check(int(cid,6,totalSkus-1)&&!s.extUnlocked.includes(cid),'款式无效或已解锁')
  const item=BD.CATALOG_200[cid];debit(Math.max(35,item.cost))
  s.extUnlocked.push(cid);s.extPrice[cid]=item.price;s.extShelf[cid]=2
  syncAccountShared(me)
  s.last='已签约「'+item.name+'」（全连锁共享）· 首批样衣已陈列'
 }
 }else if(a==='buy_ext'){
 const totalSkus=BD.CATALOG_200.length,cid=p.id,qty=p.qty,delivery=p.delivery||'instant'
 check(int(cid,6,totalSkus-1)&&s.extUnlocked.includes(cid)&&int(qty,1,30),'请先解锁该款（订货 1-30 件）')
 const whUsed=s.stock.reduce((a,b)=>a+b,0)+Object.values(s.extStock||{}).reduce((a,b)=>a+b,0)+(s.orders||[]).reduce((a,q)=>a+q.qty,0)
 check(whUsed+qty<=warehouseCapacity(s),'仓库容量已满，请先上架、清仓或添置仓库货架','E_WAREHOUSE_FULL')
 const item=BD.CATALOG_200[cid],ws=BD.WHOLESALERS.find(x=>x.id===item.wholesaler)||BD.WHOLESALERS[0]
 if(delivery==='next_day'){
  check(s.wholesalers.includes(ws.id),'次日特惠需先签约 '+ws.id+' '+ws.name)
  check(qty>=ws.moq,ws.name+' 次日特惠起订量为 '+ws.moq+' 件')
  debit(money(money(item.cost*ws.nextDayRate)*qty))
  s.extOrders.push({id:cid,qty,day:s.day+1,wid:ws.id})
  s.last='🚚 已向 '+ws.name+' 下单 '+item.name+' ×'+qty+'（次日'+Math.round(ws.nextDayRate*100)+'折，明天开门自动到货！）'
 }else{
  debit(item.cost*qty)
  const friendStocking=activeInvsHere.some(inv=>inv.service==='理货')
  if(s.staff.some(st=>st.role==='merchandiser')&&!friendStocking){s.extShelf[cid]=(s.extShelf[cid]||0)+qty;addStaffXp(s,8);s.last='理货员已将 '+item.name+' ×'+qty+' 直接上架！'}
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
 check(now>=(s.floorMeta[fl].readyAt||0),'该楼层尚在施工中，完工后方可排班入职','E_IN_TRANSIT')
 debit(spec.hireCost)
 const used=new Set(s.staff.map(st=>st.name)),nm=BD.STAFF_NAMES.find(n=>!used.has(n))||('顾问'+(s.staff.length+1))
 s.staff.push({id:'st_'+id().slice(0,6),name:nm,role:p.role,level:1,xp:0,floor:fl})
 s.last='🎉 '+nm+'（'+spec.name+' · 日薪 ¥'+spec.dailyWage+'）已入职 '+s.floorMeta[fl].label+'！'
 }else if(a==='train_staff'){
 const st=s.staff.find(x=>x.id===p.id);check(st&&st.level<10,'员工不存在或已满级')
 debit(90);st.xp+=45;while(st.xp>=100&&st.level<10){st.xp-=100;st.level++}
 s.last='🎓 '+st.name+' 完成特训 · 当前 Lv.'+st.level+'（经验 '+st.xp+'/100）'
 }else if(a==='assign_staff'){
 const st=s.staff.find(x=>x.id===p.id);check(st&&Number.isInteger(p.floor)&&s.floorMeta[p.floor],'无效调岗目标')
 check(now>=(s.floorMeta[p.floor].readyAt||0),'目标楼层尚在施工中，不可排班','E_IN_TRANSIT')
 st.floor=p.floor;s.last=st.name+' 已调任至 '+s.floorMeta[p.floor].label+' 值守'
 }else if(a==='fire_staff'){
 const idxSt=s.staff.findIndex(x=>x.id===p.id);check(idxSt>=0,'未找到该员工')
 const st=s.staff[idxSt],dw=staffDailyWage(st)
 me.cash=money(me.cash-dw);s.wage=money(s.wage+dw);s.profit=money(s.profit-dw)
 s.staff.splice(idxSt,1)
 if(s.custodian===st.id)s.custodian=null
 s.last='👋 已解雇员工 '+st.name+' · 结清当日工资 ¥'+dw
 }else if(a==='transfer_staff'){
 const idxSt=s.staff.findIndex(x=>x.id===p.id);check(idxSt>=0,'未找到该员工')
 const to=p.to;check(int(to,0,me.shops.length-1)&&to!==me.at,'请选择有效的目标分店')
 const dst=me.shops[to];migrateShop(dst,now)
 check(!dst.soldOutBranch&&!me.soldBranches.includes(to),'目标分店已售出，无法调派','E_IRREVERSIBLE')
 check(dst.staff.length<12,'目标分店员工人数已满')
 const [st]=s.staff.splice(idxSt,1)
 if(s.custodian===st.id)s.custodian=null
 st.floor=1;dst.staff.push(st)
 s.last='🚌 已将 '+st.name+' 跨店调派至 '+BD.BRANCH_SPECS[to].name+'（单店占用，不重复值守）'
 }else if(a==='claim_commission'){
 const spec=BD.COMMISSIONS.find(x=>x.id===p.id)
 check(spec&&!s.commissions.includes(p.id)&&commissionReady(s,p.id),'该剧情委托尚未达成或已领取')
 s.commissions.push(p.id);me.cash=money(me.cash+spec.rewardCash);s.satisfaction=Math.min(100,s.satisfaction+spec.rewardSat)
 addBrandReviews(me,1);addStaffXp(s,spec.rewardXp)
 s.last='📜 完成「'+spec.title+'」· +¥'+spec.rewardCash+' · 全员熟练度 +'+spec.rewardXp
 }else if(a==='fashion_show'){
 check(now>=(s.showUntil||0)-4,'T 台大秀正在进行中，请稍候')
 s.showUntil=now+22;s.showFloor=s.hasBasement?0:(s.currentFloor??1);s.showCount=(s.showCount||0)+1;s.vipCount=(s.vipCount||0)+1
 s.boost=Math.min(30,s.boost+12);s.satisfaction=Math.min(100,s.satisfaction+8)
 const bonus=120+(s.hasBasement?60:0)+10*s.staff.filter(st=>st.role==='stylist').reduce((v,st)=>v+st.level,0)
 me.cash=money(me.cash+bonus);s.sales=money(s.sales+bonus);s.totalSales=money(s.totalSales+bonus);s.profit=money(s.profit+bonus)
 addStaffXp(s,15);s.last='✨ 3D 霓裳 T 台走秀开幕！票房 +¥'+bonus+' · VIP +1 · 满意度 +8'
 }else if(a==='place_floor'){
 const fl=String(p.floor),meta=s.floorMeta[fl];check(meta&&fl!=='1','楼层未解锁')
 check(now>=(meta.readyAt||0),'该楼层尚在施工中，完工后方可摆放货架','E_IN_TRANSIT')
 check(p.items.length<=(meta.rackLimit||24),'该楼层蓝图上限 '+(meta.rackLimit||24)+' 组设施','E_LAYOUT_BLOCKED')
 layout(p.items,extra,s,false)
 for(const item of p.items){
  if(item.length===5&&item[4]>=0)checkFixtureSkuCompat(item[0],item[4],s.designs,Boolean(p.isExt??(item[4]>=baseCount)))
 }
 s.floorLayouts[fl]=p.items;s.revision++;s.last=meta.label+' 3D 布局已保存'
 }else if(a==='ambiance'){
 if(p.theme!==undefined){
  check(int(p.theme,0,9),'无效主题')
  const curM=s.floorMeta[String(s.currentFloor??1)]||{}
  if(curM.locked&&p.theme!==(curM.theme??s.theme))check(false,'该楼层装修风格已锁定不可更改（仅支持调节灯光氛围）','E_IRREVERSIBLE')
  s.theme=p.theme;s.decorChanged=true
 }
 if(p.lightMode!==undefined){check(int(p.lightMode,0,3),'无效灯光');s.lightMode=p.lightMode}
 s.last='店内光影氛围已切换'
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
 check(!c,'搬货时不能移动货架','E_IN_TRANSIT')
 check(int(p.theme,0,9)&&s.revision===p.revision)
 if(fi&&p.theme!==s.theme)check(false,'仅房主可更换店铺主题','E_PERMISSION')
 if(s.floorMeta['1']?.locked&&p.theme!==s.theme)check(false,'1F 装修风格已锁定不可更改','E_IRREVERSIBLE')
 layout(p.items,extra,s)
 finishKiosks(owner,s,true)
 s.layout=p.items
 s.shelf.forEach((qty,i)=>{const v=Math.max(0,qty-capacity(s,i));s.stock[i]+=v;s.shelf[i]-=v})
 if(p.theme!==s.theme)s.decorChanged=true
 s.ticket=null;s.theme=p.theme;s.revision++;s.last='布局已保存'
 }else if(a==='rush'){
 check(!s.peak);s.peak=now
 while(s.arrivals.length<n+10)s.arrivals.push(now+20)
 for(let k=n;k<s.arrivals.length;k++)s.arrivals[k]=Math.min(s.arrivals[k],now+(k-n)*2)
 s.last='高峰开始 · 排队过久会降低满意度，顾客不会离开'
 }else if(a==='expand'){
 check(!s.expanded&&!c&&p.gesture==='build');debit(200);s.expanded=true;s.scale=Math.max(1,s.scale||0);s.revision++;s.last='新店面已开放（已享开业补贴价 ¥200）'
 }else if(a==='label'){
 check(!w&&allowed(s,j)&&s.layout.some(x=>sku(x)===j&&near(x[1],x[2])),'请靠近对应价签')
 check(!cashier&&Number.isFinite(p.value)&&money(p.value)===p.value&&p.value>=1&&p.value<=999,'请检查金额或收银委托')
 if(j>=baseCount){check(validName(p.name),'请输入 1–12 字的款名');s.designs[j].name=p.name.trim()}
 s.price[j]=p.value;s.ticket=null;s.last='价签已更新'
 }else if(a==='reproduce'){
 check(int(j,baseCount,s.designs.length-1)&&p.gesture==='sew')
 const bonusRoll=(s.fabricRolls||0)>0?4:0
 if(bonusRoll)s.fabricRolls--
 s.stock[j]+=10+bonusRoll;s.ledgerIn[j]+=10+bonusRoll;s.last='★ '+s.designs[j].name+' · 复产 '+(10+bonusRoll)+' 件'+(bonusRoll?'（消耗1卷W12面料+4）':'')
 }else if(a==='design'){
 let q=p.design
 check(int(j,0,baseCount-1)&&p.gesture==='sew'&&typeof q.color==='string'&&/^#[0-9a-f]{6}$/i.test(q.color)&&int(q.pattern,0,3)&&[q.sleeve,q.length,q.trim].every(v=>int(v,0,2))&&validInk(q.motif))
 const spec={kind:j,color:q.color,pattern:q.pattern,sleeve:q.sleeve,length:q.length,trim:q.trim,motif:q.motif}
 check(s.price.length<70,'原创款目录已满')
 const name=p.name||'原创 '+(s.price.length-baseCount+1)
 check(validName(name),'请输入 1–12 字的款名')
 s.designs.push({...spec,name:name.trim()});s.price.push(base[j]);s.shelf.push(0);s.stock.push(10);s.ledgerIn.push(10);s.ledgerSold.push(0)
 s.last='★ '+name+' · 版型已保存，入库 10 件'
 }else if(a==='cancel_order'){
  const q=s.orders.find(x=>x.id===p.orderId)
  check(q&&!q.arrived,'已到货或已处理，不能取消','E_IN_TRANSIT')
  const fee=q.deposit||0,amount=money((q.unit??cost[q.i])*q.qty-fee)
  refund(me,s,q,amount)
  s.profit=money(s.profit-fee)
  if(s.books)s.books.fees=money((s.books.fees||0)+fee)
  if(q.orderedDay===s.buyDay)s.dailyBought[q.i]=Math.max(0,s.dailyBought[q.i]-q.qty)
  settleOrder(s,q,'CANCELLED',0,amount,fee)
  s.orderHistory.at(-1).key=p.key
  s.last='订单已取消 · 退回 ¥'+amount+' · 扣定金 ¥'+fee
 }else if(a==='buy'||a==='price'){
 check(allowed(s,j),'请先签约供应商')
 if(a==='buy'){
 check(j<baseCount&&int(p.qty,1,30),'原创款仅限店内制作，订货范围 1–30 件')
 if(p.key&&s.purchaseKeys?.includes(p.key))return view()
 const next=p.delivery==='next_day'
 check(!next||p.qty%purchasing.carton===0,'次日采购需按整箱订货')
 check(s.orders.length<purchasing.maxOutstanding,'待收订单已满，请先验收','E_IN_TRANSIT')
 if(s.buyDay!==s.day){s.buyDay=s.day;s.dailyBought={};s.purchaseKeys=[]}
 const supplier=purchasing.suppliers[j]
 check((s.dailyBought[j]||0)+p.qty<=Math.min(supplier.dailyLimit,purchasing.dailyPerSku),'这款已超过今日订货限量')
 const whUsed=s.stock.reduce((a,b)=>a+b,0)+Object.values(s.extStock||{}).reduce((a,b)=>a+b,0)+(s.orders||[]).reduce((a,q)=>a+q.qty,0)
 check(whUsed+p.qty<=warehouseCapacity(s),'仓库容量已满，请先上架、清仓或添置仓库货架','E_WAREHOUSE_FULL')
 const unit=money(cost[j]*(next?purchasing.discount:1))
 debit(money(p.qty*unit))
 if(s.books)s.books.orders=money(s.books.orders+p.qty*unit)
 s.dailyBought[j]=(s.dailyBought[j]||0)+p.qty
 if(p.key)s.purchaseKeys.push(p.key)
 s.ledgerIn[j]+=p.qty
 s.orders.push({id:id(),i:j,qty:p.qty,unit,orderedDay:s.day,supplier:supplier.supplier_id,
  deposit:next?money(p.qty*unit*purchasing.depositRate):0,
  shipped:next?Math.min(p.qty,supplier.dispatchLimit):p.qty,
  at:next?null:now+purchasing.instantSeconds,dueDay:next?s.day+1:null,arrived:false})
 s.last=next?'整箱采购 · 次日开门送达':'订货成功 · 8 秒后到店'
 }else{check((!cashier||cashier.shift)&&Number.isFinite(p.value)&&p.value>=1&&p.value<=999&&money(p.value)===p.value,'售价 1–999 元，精确到角');s.price[j]=p.value;s.last='已改价'}
 }else if(a==='clearance_liquidate'){
 const qty=p.qty??1
 check(int(j,0,s.stock.length-1)&&int(qty,1,30),'无效清仓参数')
 check(s.stock[j]>=qty,'仓库库存不足以清仓','E_OUT_OF_STOCK')
 const unitC=j<baseCount?cost[j]:30,recover=money(Math.max(10,unitC*0.5)*qty)
 s.profit=money(s.profit+recover-stockCost(s,j)*qty);s.stock[j]-=qty;s.ledgerSold[j]+=qty;me.cash=money(me.cash+recover);s.sales=money(s.sales+recover);s.totalSales=money(s.totalSales+recover)
 s.last='🏷 库存清仓回笼现金 +¥'+recover+'（出清 ×'+qty+' 件）'
 }else if(role==='补货'){
 if(a==='accept_delivery'){
  const index=s.orders.findIndex(q=>q.id===p.orderId)
  check(index>=0,'这批货已处理或不存在','E_IN_TRANSIT')
  const q=s.orders[index]
  check(q.arrived&&(q.dueDay?s.day>=q.dueDay:now>=q.at),'货物尚未送达','E_IN_TRANSIT')
  check(!c,'请先放下手里的货箱','E_IN_TRANSIT')
  const held=s.ledgerIn[q.i]-s.ledgerSold[q.i]-s.orders.filter(o=>o.i===q.i).reduce((n,o)=>n+o.qty,0)
  s.averageCost??={}
  const received=q.shipped??q.qty,unit=q.unit??cost[q.i]
  const amount=money((q.qty-received)*unit)
  if(received)s.averageCost[q.i]=(held*stockCost(s,q.i)+received*unit)/(held+received)
  s.stock[q.i]+=received
  refund(me,s,q,amount)
  settleOrder(s,q,amount?'PARTIAL_REFUND':'CLOSED',received,amount)
  s.orderHistory.at(-1).key=p.key
  s.last='验收完成 · 入库 '+received+' 件'+(amount?' · 缺货退回 ¥'+amount:'')
  return view()
 }
 if(a==='return'){check(c&&c.job===job);s.stock[c.i]+=c.left;s.cargo=null;return view()}
 check(allowed(s,j))
 if(a==='pickup'){
 check(!c,'已有货箱在搬运','E_IN_TRANSIT')
 check(s.stock[j]>0,'仓库无货，请先订货补仓','E_OUT_OF_STOCK')
 const space=capacity(s,j)-s.shelf[j]
 check(space>0,'货架已满，请先售出或增加货架','E_SHELF_CAPACITY')
 let left=Math.min(3,s.stock[j],space)
 s.stock[j]-=left;s.cargo={id:id(),left,opened:false,i:j,job};s.last='已抱起货箱';return view()
 }
 check(c&&c.id===p.box&&c.job===job&&c.i===j&&s.layout.some(a=>sku(a)===j&&near(a[1],a[2])))
 if(a==='unseal'){check(!c.opened&&p.gesture==='cut');c.opened=true;return view()}
 const count=p.gesture==='bulk'?c.left:1
 check((['swipe','bulk'].includes(p.gesture)||c.opened&&p.gesture==='hang')&&c.left===p.left)
 check(s.shelf[j]+count<=capacity(s,j),'货架容量不足','E_SHELF_CAPACITY')
 s.shelf[j]+=count;c.left-=count;if(c.left)return view();s.cargo=null;s.last='本箱上架完成'
 }else if(a==='photo'){
 check(s.layout.some(x=>x[0]===11),'请先购买并摆放花间打卡花墙')
 check(now>=s.photoAt,'花墙闪光灯正在充电，请稍候')
 s.photoAt=now+8;s.photoCount++;s.boost=Math.min(24,s.boost+4);s.satisfaction=Math.min(100,s.satisfaction+3)
 s.sales=money(s.sales+20);s.totalSales=money(s.totalSales+20);s.profit=money(s.profit+20);me.cash=money(me.cash+20)
 s.last='花墙打卡留影完成 · 收益 +¥20，满意度 +3，预算 +4'
 }else if(a==='serve_tea'){
 check(serviceLayout.some(x=>x[0]===12),'请先购买并摆放香氛茶歇吧台')
 check(now>=s.teaAt,'现泡香氛茶正在冲煮，请稍候')
 s.teaAt=now+12;s.teaCount++;s.penalized=[];s.satisfaction=Math.min(100,s.satisfaction+6)
 s.last='奉上香氛茶歇 · 全场顾客舒缓满意（满意度 +6）'
 }else if(a==='self_checkout'){
 check(false,'自助收银机已自动分流，无需手动启动')
 }else if(['scan','pay','pack','收银','skip'].includes(a)){
 check(p.n===n&&s.arrivals[n]+24<=now,'顾客还未到达或已离开')
 if(a==='skip'){check(!cashier||cashier.shift&&cashier.worker&&!g.ok);depart(s,false);releaseOffer(s,n,false);s.satisfaction=Math.max(0,s.satisfaction-4);s.last='客人去了邻店（满意度 −4）'}
 else{
 const lines=g.basket.map(k=>[k,g.reservedOnly?s.offers[n].price:s.price[k]])
 let t=s.ticket
 if(t&&t.n===n&&t.day===s.day&&t.token===p.token&&t.job===job&&JSON.stringify(t.lines)!==JSON.stringify(lines)){
  s.ticket=null
  check(false,'商品售价已变动，当前结账票据已失效，请重新扫码','E_PRICE_EXPIRED')
 }
 check(g.reservedOnly||s.shelf[i]>0,'货架缺货，请先补货','E_OUT_OF_STOCK')
 check(g.ok&&p.value===s.price[i],'价格或库存发生变化')
 const current=()=>t&&t.n===n&&t.day===s.day&&t.token===p.token&&t.job===job&&(t.paid||now<=t.expires)&&JSON.stringify(t.lines)===JSON.stringify(lines)
 if(a==='scan'){
 check(p.gesture==='barcode'&&int(p.slot,0,lines.length-1)&&p.sku===lines[p.slot][0],'条码与清单不符')
 if(p.slot===0){
 check(!p.token&&!t,'已有进行中的收银单，请继续处理')
 t=s.ticket={token:id(),n,job,lines,scanned:0,packed:0,reservedOnly:g.reservedOnly,addOn:g.reservedOnly?0:s.offers?.[n]?.price||0,value:g.reservedOnly?0:s.offers?.[n]?.price||0,day:s.day,method:['qr','cash','pos'][n%3]}
 }else check(current()&&t.scanned===p.slot,'请重新核对扫码顺序')
 t.scanned++;t.value=money(t.value+lines[p.slot][1]);t.expires=now+150
 t.tender=t.method==='cash'?(Math.floor(t.value/100)+1)*100:0
 return view()
 }
 check(current()&&t.scanned===lines.length,'请逐件扫码后装袋')
 check(p.method===t.method&&p.amount===t.value&&p.change===(t.method==='cash'?money(t.tender-t.value):0),'收款方式、金额或找零错误')
 if(a==='pay'){
  check(!t.paid,'本单已收款')
  t.paid=true
  return view()
 }
 check(t.paid,'请先完成收款')
 if(a==='pack'){
 check(t.packed<lines.length&&p.slot===t.packed&&p.sku===lines[t.packed][0]&&p.gesture==='insert','请逐件放入纸袋')
 t.packed++;t.expires=now+150;return view()
 }
 check(p.gesture==='bag'&&t.packed===lines.length,'全部装袋后才能交给顾客')
 const soldNow=g.reservedOnly?[]:g.basket
 const expense=soldNow.reduce((v,j)=>v+stockCost(s,j),0)
 const bonus=s.layout.some(x=>x[0]===9)&&n%3===2?15:0
 recordSale(s,soldNow)
 for(const j of soldNow){consumeSize(s,j,g.size);s.shelf[j]--;s.ledgerSold[j]++}
 syncSizes(s)
 const delta=g.mood==='happy'?(s.peak?4:2):g.mood==='neutral'?1:-3
 s.satisfaction=Math.max(0,Math.min(100,s.satisfaction+delta))
 depart(s,true);const add=releaseOffer(s,n,true);addVipPoints(s,add.pairBonus?25:15);maybeSpawnAfterSales(s,g.i,g.size,s.price[g.i]);const totalGain=money(t.value+bonus+add.pairBonus);s.profit=money(s.profit-add.cost);s.sales=money(s.sales+totalGain);s.totalSales=money(s.totalSales+totalGain);s.profit=money(s.profit+totalGain-expense);owner.cash=money(owner.cash+totalGain);s.last='成交 '+(soldNow.length+(add.value?1:0))+' 件 +'+money(t.value+add.pairBonus)+(add.pairBonus?' · 成套搭配 +¥'+add.pairBonus:'')+(bonus?' · 扭蛋 +'+bonus:'')
 }
 }else if(role==='裁剪'){
 check(now>=s.clientAt,'顾客还没到或已完成')
 let r=s.repair
 if(a==='receive'){check(!r);s.repair={stage:'place',job};return view()}
 check(r&&r.job===job&&r.stage===a)
 if(a==='place'){r.stage='stitch';return view()}
 if(a==='stitch'){check(p.kind===(s.day+s.cut)%4,'请再听听客人的需求');r.stage='裁剪';r.ready=now+2.6;return view()}
 check(now>=r.ready);s.repair=null;s.cut++;addBrandReviews(owner,1);s.satisfaction=Math.min(100,s.satisfaction+4);s.clientAt=now+6;owner.cash=money(owner.cash+55);s.profit=money(s.profit+55);s.sales=money(s.sales+55);s.totalSales=money(s.totalSales+55);s.last='改衣 +55 · 好评 +1 · 店铺 Lv.'+s.level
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
 else if(roll===1){addBrandReviews(me,1);prize={tier:1,title:'好评徽章',desc:'全连锁好评 +1（当前 Lv.'+s.level+'）',color:'#5fa382',at:now}}
 else if(roll===2){s.boost=Math.min(24,s.boost+8);s.satisfaction=Math.min(100,s.satisfaction+5);prize={tier:2,title:'人气礼券',desc:'顾客预算 +8 · 满意度 +5',color:'#d97a63',at:now}}
 else{me.cash=money(me.cash+80);s.profit=money(s.profit+80);s.satisfaction=Math.min(100,s.satisfaction+4);prize={tier:3,title:'限定金蛋',desc:'惊喜大奖 ¥80 · 满意度 +4',color:'#f4c95d',at:now}}
 s.lastGacha=prize;s.last='扭蛋开出「'+prize.title+'」· '+prize.desc
 }else if(a==='story'){
 const ch=p.chapter
 check(int(ch,0,6)&&!s.stories.includes(ch),'剧情章节无效或已领取')
 check(storyReady(me,s,ch),'尚未达成该章节目标')
 s.stories.push(ch)
 const reward=[120,200,320,480,888,680,1288][ch]
 me.cash=money(me.cash+reward)
 addBrandReviews(me,2)
 if(ch===4||ch===6)s.satisfaction=100
 else s.satisfaction=Math.min(100,s.satisfaction+[5,8,5,5,0,6,0][ch])
 s.last='剧情第 '+(ch+1)+' 章达成 · 奖励 ¥'+reward+' · 店铺升至 Lv.'+s.level
 }else if(a==='hours'){
 check(Array.isArray(p.hours)&&p.hours.length===2&&p.hours.every(v=>int(v,0,1439))&&p.hours[0]!==p.hours[1],'开门与打烊时间不能相同')
 s.hours=p.hours;s.last='营业时间已更新（与现实时间无关）'
 if(!s.closed&&s.clockElapsed>=duration(s))settle(me,s)
 }else if(a==='close'){
 check(!friendInvites.some(inv=>place(inv)===s&&(inv.status==='pending'||inv.status==='active')),'尚有未结束的好友协作邀请，请先完成或取消后再打烊','E_IN_TRANSIT')
 check(!jobs.some(j=>place(j)===s),'尚有未结束的岗位委托，请先完成后再打烊','E_IN_TRANSIT')
 check(!s.ticket,'当前有进行中的收银/装袋订单，请先结账后再打烊','E_IN_TRANSIT')
 check(!s.cargo,'当前有未上架的搬运货箱，请先上架或退仓后再打烊','E_IN_TRANSIT')
 settle(me,s)
 }else if(a==='open'){
 check(s.closed)
 const nd=s.day+1,nextS=shop(now,nd,{...s,afterSales:null,caseUnlockedUntil:0,last:'新一天开始'})
 for(const order of nextS.orders)if(order.dueDay<=nd&&order.dueDay)order.arrived=true
 let delivered=0
 nextS.extOrders=(s.extOrders||[]).filter(eo=>{
  if(eo.day<=nd){nextS.extShelf[eo.id]=(nextS.extShelf[eo.id]||0)+eo.qty;delivered+=eo.qty;return false}
  return true
 })
 if(delivered)nextS.last='新一天开始 · 批发商次日特惠货已到店上架（+'+delivered+' 件）'
 openBooks(me,nextS)
 me.shops[me.at]=nextS
 }else if(a==='assign_custodian'){
 const sid=p.staffId
 if(sid==='__auto__'){
  if(!s.staff.length){
   debit(150)
   const nm=BD.STAFF_NAMES[me.shops.length%BD.STAFF_NAMES.length]
   const st={id:'st_mgr_'+id().slice(0,5),name:nm,role:'cashier',level:1,xp:0,floor:1}
   s.staff.push(st);s.custodian=st.id;s.last='🛡 已招募并指派 '+nm+' 担任本店托管店长'
  }else{s.custodian=s.staff[0].id;s.last='🛡 已指派 '+s.staff[0].name+' 担任本店托管店长'}
 }else{
  const st=s.staff.find(x=>x.id===sid);check(st,'请选择本店在岗员工担任托管')
  s.custodian=st.id;s.last='🛡 已指派 '+st.name+' 担任本店托管店长'
 }
 }else if(a==='branch'){
 check(!fi&&!w,'仅店长本人可开设分店','E_PERMISSION')
 check(me.shops.length<branchesCfg.max_shops_total,'同一用户最多仅允许开设 2 间分店（含总店共 3 间）')
 const spec=BD.BRANCH_SPECS[me.shops.length]
 if(p.v2Check){
  check(s.level>=spec.reqLevel||s.totalSales>=spec.reqSales,'开分店需完成任务：店铺达 Lv.'+spec.reqLevel+' 或累计营收 ¥'+spec.reqSales)
  check(!!s.custodian,'开分店前，原店铺必须先指派托管人员')
 }
 debit(spec.openCost);me.shops.push(shop(now));me.at=me.shops.length-1;me.shops[me.at].last='🎉 '+spec.name+' 开业大吉！'
 }else if(a==='switch'){
 check(me.shops.length>=2,'尚未开设分店')
 let targetIdx=int(p.to,0,me.shops.length-1)?p.to:me.shops.findIndex((sh,k)=>k!==me.at&&!sh.soldOutBranch&&!me.soldBranches.includes(k))
 if(targetIdx<0)targetIdx=me.at
 check(targetIdx!==me.at,'已在当前门店')
 check(!me.shops[targetIdx].soldOutBranch&&!me.soldBranches.includes(targetIdx),'该分店已卖出，无法赎回或进入')
 if(p.requireCustodian)check(!!s.custodian,'原店铺需有人进行托管，请先指派托管人员后再传送')
 me.at=targetIdx
 }else if(a==='transfer_stock'){
 check(!s.soldOutBranch&&!me.soldBranches.includes(me.at),'已售出分店不可发起调拨','E_IRREVERSIBLE')
 check((me.transfers||[]).filter(t=>t.status==='IN_TRANSIT').length<branchesCfg.max_in_transit_transfers,'在途调拨单已达上限，请先签收或取消','E_IN_TRANSIT')
 const to=p.to,skuI=p.i,qty=p.qty
 check(int(to,0,me.shops.length-1)&&to!==me.at,'请选择有效的目标分店')
 const dst=me.shops[to];migrateShop(dst,now)
 check(!dst.soldOutBranch&&!me.soldBranches.includes(to),'目标分店已售出，无法调拨','E_IRREVERSIBLE')
 check(int(skuI,0,baseCount-1)&&int(qty,1,30),'仅支持调拨基础款库存（1–30件）')
 check(s.stock[skuI]>=qty,'本店仓库库存不足','E_OUT_OF_STOCK')
 s.stock[skuI]-=qty;s.ledgerIn[skuI]-=qty
 const tid='tr_'+id().replace(/-/g,'').slice(0,8),transitSec=Math.max(0,Number(p.transitSec)||0)
 me.transfers.push({id:tid,fromIdx:me.at,toIdx:to,sku:skuI,qty,status:'IN_TRANSIT',createdAt:now,eta:now+transitSec})
 s.last='🚚 已向 '+BD.BRANCH_SPECS[to].name+' 发出调拨单 '+tid+'（×'+qty+' 在途中，请签收）'
 }else if(a==='receive_transfer'){
 const tr=(me.transfers||[]).find(x=>x.id===p.transferId)
 check(tr,'未找到该调拨单')
 check(tr.status==='IN_TRANSIT','该调拨单已签收或已取消，不可重复入账','E_DUPLICATE')
 check(now>=(tr.eta||0),'货物仍在跨店运输途中，尚未抵达','E_IN_TRANSIT')
 const dst=me.shops[tr.toIdx];migrateShop(dst,now)
 check(!dst.soldOutBranch&&!me.soldBranches.includes(tr.toIdx),'目标分店已售出，请取消调拨单','E_IRREVERSIBLE')
 dst.stock[tr.sku]+=tr.qty;dst.ledgerIn[tr.sku]+=tr.qty
 tr.status='RECEIVED';tr.receivedAt=now
 syncAccountShared(me)
 s.last='📦 调拨单 '+tr.id+' 已签收入库（+'+tr.qty+' 件）'
 }else if(a==='cancel_transfer'){
 const tr=(me.transfers||[]).find(x=>x.id===p.transferId)
 check(tr,'未找到该调拨单')
 check(tr.status==='IN_TRANSIT','该调拨单已结束，不可取消','E_DUPLICATE')
 const src=me.shops[tr.fromIdx];migrateShop(src,now)
 src.stock[tr.sku]+=tr.qty;src.ledgerIn[tr.sku]+=tr.qty
 tr.status='CANCELLED';tr.cancelledAt=now
 s.last='↩ 调拨单 '+tr.id+' 已取消，库存 ×'+tr.qty+' 已退回原店'
 }else if(a==='sell_branch'){
 check(!fi&&!w,'仅店长本人可出售分店','E_PERMISSION')
 const idx=p.idx
 check((idx===1||idx===2)&&idx<me.shops.length,'仅可卖出已开设的分店（总店不可出售）')
 check(p.confirmIrreversible===true,'请确认：分店卖出后无法赎回','E_IRREVERSIBLE')
 const b=me.shops[idx]
 check(!b.soldOutBranch&&!me.soldBranches.includes(idx),'该分店已售出，无法重复出售或赎回','E_IRREVERSIBLE')
 check(!(me.transfers||[]).some(t=>t.status==='IN_TRANSIT'&&(t.fromIdx===idx||t.toIdx===idx)),'该分店尚有在途调拨单，请先签收或取消后再出售','E_IN_TRANSIT')
 const spec=BD.BRANCH_SPECS[idx]
 const extraFloors=Math.max(0,Object.keys(b.floorMeta||{'1':1}).length-1)
 const invVal=b.stock.slice(0,baseCount).reduce((sum,q,k)=>sum+q*cost[k],0)
 const salvage=money(spec.openCost*branchesCfg.sale_distress_rate+extraFloors*300+invVal*0.5)
 b.soldOutBranch=true;b.closed=true;b.last='该分店已在危机中永久出售（不可赎回）'
 me.soldBranches.push(idx);me.cash=money(me.cash+salvage)
 me.shops[0].floorAudit??=[];me.shops[0].floorAudit.push({action:'sell_branch',idx,salvage,at:now})
 if(me.at===idx)me.at=0
 me.shops[0].last='💸 已出售「'+spec.name+'」回笼资金 +¥'+salvage+'（永久售出，不可赎回）'
 }else throw Error('未知操作')
 if(fi&&!['layout','rate_coop'].includes(a))finishInvite(fi,true)
 else if(w?.shift){w.left-=w.pay;me.cash=money(me.cash+w.pay);me.earned=money(me.earned+w.pay);s.profit=money(s.profit-w.pay);s.wage=money(s.wage+w.pay);if(!w.left)finish(w)}
 else if(w)finish(w,true)
 return offerResult?{...view(),offerResult}:view()
}
