// A destination moves the player, never commits a transaction.
const carrying=()=>s.cargo&&s.cargo.job===(d.work?.id||null)?s.cargo:null
const door=()=>s.expanded?7.25:4.25
function dest(a){
 if(a==='rack')return floor3d.rackPlace(carrying().i)
 if(['设计','裁剪'].includes(a))return [-3.65,-2.03]
 if(a==='补货')return [0,door()-.15]
 if(['扩建','宣传','退箱','进货'].includes(a))return [0,door()]
 return [.05,-1.98]
}
function jobContext(){
 return {day:s.day,at:d.at,n:g.n,value:s.price[g.i],job:d.work?.id||null}
}
function hand(a,values={}){
 return sync({...frame,action:a,...values})
}
function workPanel(title,body){
 page='task'
 $('#panel').innerHTML='<div class="row"><h2>'+title+'</h2>'+btn('×','exit')+'</div>'+body+'<div id="warn"></div>'
 if(!modal.open)modal.showModal()
}
function atTask(a){
 frame=jobContext()
 if(s.closed)return openPage('时间')
 if(a==='收银'&&g.n<12&&!g.ok)return openPage('经营')
 if(a==='收银'&&(g.n>=12||s.arrivals[g.n]+24>d.now||!g.ok))return toast(!g.ok?'请核对货架和顾客预算':'暂无顾客等候结账')
 if(a==='裁剪'&&s.cut)return toast('今日改衣已完成，明天会有新需求')
 if(a==='扩建'&&(s.expanded||d.cash<360))return toast(s.expanded?'已完成扩建':'扩建需要 360 金币')
 if(a==='宣传'&&s.posted)return toast('今天已经宣传过了')
 if(a==='补货')return workPanel('收货区 · 点箱扛起',names.map((n,i)=>btn(n+' × '+Math.max(0,Math.min(3,s.stock[i],6-s.shelf[i])),'crate'+i,'green','box')).join(' '))
 if(a==='rack')return toast('向上滑动一件件挂衣，或点整箱上货')
 if(['收银','裁剪','设计','扩建','宣传'].includes(a))return floor3d.work.begin(a)
 if(a==='退箱')hand('return')
else if(a==='进货'||a==='定价'){
   let buy=a==='进货'
   workPanel(buy?'门口 · 到货签收':'柜台 · 更换价签',names.map((n,i)=>'<div class="line"><div>'+n+'<small>在架 '+s.shelf[i]+' · 库存 '+s.stock[i]+' · 成本 '+cost[i]+'</small></div>'+(buy?btn('购入 3 件 −'+3*cost[i],'buy'+i,'green'):'<input aria-label="售价" id="v'+i+'" type=number value="'+s.price[i]+'">'+btn('改价','price'+i,'green'))+'</div>').join(''))
 }else if(['close','skip'].includes(a))hand(a)
 else openPage(a)
}
let target=''
const captions={rack:'对应衣架',收银:'收银台',裁剪:'裁剪台',设计:'设计台',补货:'门口领箱',扩建:'门口扩建',退箱:'门口退箱',宣传:'门口宣传',定价:'收银台定价',进货:'门口进货',skip:'柜台送客'}
function nearTask(a){
 let [x,z]=dest(a),[X,Z]=floor3d.pose()
 return Math.hypot(x-X,z-Z)
}
function visit(a){
 if(s.closed)return openPage('时间')
 let cargo=carrying()
 if(cargo&&!['rack','退箱'].includes(a))a='rack'
 if(d.work&&a!==d.work.role&&!(d.work.role==='补货'&&['退箱','rack'].includes(a)))return toast('当前岗位是'+d.work.role)
 if(a==='rack'&&!cargo)return toast('请先到门口领货')
 const [x,z]=floor3d.pose()
 const outOfReach=a==='补货'?Math.hypot(+x+1.07,+z-door()+.69)>1.41:
   a==='rack'?!floor3d.byRack(cargo.i):
   a==='收银'||a==='定价'||a==='skip'?Math.hypot(x-.68,+z+2.5)>1.41||nearTask(a)>1.06:
   a==='裁剪'||a==='设计'?Math.hypot(+x+3.65,+z+2.5)>1.41||nearTask(a)>1.06:nearTask(a)>1.06
 if(outOfReach){
   target=a
   floor3d.goto(...dest(a))

 }else{
   target='';floor3d.stop()
   atTask(a)
 }
}
function interact(){
 if(s.closed)return openPage('时间')
 if(target)return visit(target)
 if(floor3d.pose()[1]*1>door()+.9)return openPage('时间')
 let a=carrying()?'rack':d.work?.role||['收银','裁剪','补货'].sort((a,b)=>nearTask(a)-nearTask(b))[0]

 visit(a)
}
function taskResult(p){
 let a=p.action
 if(a==='补货')floor3d.showStock(p.i,p.gesture==='bulk'?p.left:1)
 if(a==='pickup'){target='';modal.close();toast('已扛起货箱 · 走到'+names[p.i]+'架旁上货')}
 if(a==='buy'||a==='price')atTask(a==='buy'?'进货':'定价')
}
function taskHud(){
 const c=carrying(),w=d.work
 if(target==='rack'&&!c)target=''
 const outdoors=Number(floor3d.pose()[1])>door()+.9
 if(c&&window.floor3d?.byRack(c.i)){
 target=''
 set('#service','<span class="stockHint">从下往上划 · 挂一件</span>'+btn('整箱上货 ×'+c.left,'bulk','gold','shirt'))
 return
 }
 let a=target||(c?'rack':w?.role||['收银','裁剪','补货'].find(k=>nearTask(k)<1.06))
 if(!target&&a==='收银'&&g.n>=12)a=null
 let label=a?captions[a]:''
 if(c&&a==='rack')label=names[c.i]+'架'
 if(a&&nearTask(a)>1.06)label+=' · '+nearTask(a).toFixed(1)+' m'
 if(outdoors&&!target)label='营业时间'
 if(s.closed)label='查看结算'
 set('#service',label?btn(label,s.closed?'日报':'task','context',a==='收银'?'cash':a==='裁剪'?'cut':'shop'):'')
}
window.feedback=toast
window.workAction=(a,fields)=>hand(a,fields)

window.storeHours=()=>openPage('时间')

window.takeBox=i=>{
 if(carrying()||s.closed)return
 return sync({...jobContext(),action:'pickup',i})
}
let stocking=false
window.stockUp=async gesture=>{
 const c=carrying()
 if(!c||stocking||!floor3d.byRack(c.i))return
 stocking=true
 try{await sync({...jobContext(),action:'补货',gesture,i:c.i,box:c.id,left:c.left})}
 finally{stocking=false}
}
