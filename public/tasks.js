// A destination moves the player, never commits a transaction.
const carrying=()=>s.cargo&&s.cargo.job===(d.work?.id||null)?s.cargo:null
const door=()=>s.expanded?7.25:4.25
function dest(a){
 if(a==='rack')return floor3d.rackPlace(carrying().i)
 if(['设计','裁剪'].includes(a))return [-3.65,-2.5]
 if(['补货','扩建','宣传','退箱','进货'].includes(a))return [0,door()]
 return [.68,-2.5]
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
 if(a==='收银'&&(g.n>=12||s.arrivals[g.n]+24>d.now||!g.ok))return toast(!g.ok?'请核对货架和顾客预算':'暂无顾客等候结账')
 if(a==='裁剪'&&s.cut)return toast('今日改衣已完成，明天会有新需求')
 if(a==='扩建'&&(s.expanded||d.cash<360))return toast(s.expanded?'已完成扩建':'扩建需要 360 金币')
 if(a==='宣传'&&s.posted)return toast('今天已经宣传过了')
 if(['收银','裁剪','设计','补货','rack','扩建','宣传'].includes(a))return floor3d.work.begin(a)
 if(a==='退箱')hand('return')
else if(a==='进货'||a==='定价'){
   let buy=a==='进货'
   workPanel(buy?'门口 · 到货签收':'柜台 · 更换价签',names.map((n,i)=>'<div class="line"><div>'+n+'<small>在架 '+s.shelf[i]+' · 库存 '+s.stock[i]+' · 成本 '+cost[i]+'</small></div>'+(buy?btn('购入 3 件 −'+3*cost[i],'buy'+i,'green'):'<input aria-label="售价" id="v'+i+'" type=number value="'+s.price[i]+'">'+btn('改价','price'+i,'green'))+'</div>').join(''))
 }else if(['close','skip'].includes(a))hand(a)
 else openPage(a)
}
let target=''
const captions={rack:'对应衣架',收银:'收银台',裁剪:'裁剪台',设计:'设计台',补货:'门口领箱',扩建:'门口扩建',退箱:'门口退箱',宣传:'门口宣传',定价:'收银台定价',进货:'门口进货',close:'柜台打烊',skip:'柜台送客'}
function nearTask(a){
 let [x,z]=dest(a),[X,Z]=floor3d.pose()
 return Math.hypot(x-X,z-Z)
}
function visit(a){
 let cargo=carrying()
 if(cargo&&!['rack','退箱'].includes(a))a='rack'
 if(d.work&&a!==d.work.role&&!(d.work.role==='补货'&&['退箱','rack'].includes(a)))return toast('当前岗位是'+d.work.role)
 if(a==='rack'&&!cargo)return toast('请先到门口领货')
 if(nearTask(a)>1.06){
   target=a
   floor3d.goto(...dest(a))
   toast('前往'+captions[a]+' · 到达后按 E 或再次点选')
 }else{
   target='';floor3d.stop()
   atTask(a)
 }
}
function interact(){
 if(target)return visit(target)
 let a=carrying()?'rack':d.work?.role||['收银','裁剪','补货'].sort((a,b)=>nearTask(a)-nearTask(b))[0]
 if(nearTask(a)>1.06)return toast('请靠近工位或使用底栏导航')
 visit(a)
}
function taskResult(p){
 let a=p.action
 if(a==='pickup')toast('货箱已抱起 · 点「搬到衣架」或自己走过去')
 if(a==='buy'||a==='price')atTask(a==='buy'?'进货':'定价')
}
function taskHud(){
 let w=d.work,c=carrying(),done=g.n===12,ready=!done&&s.arrivals[g.n]+24<=d.now
 if(target==='rack'&&!c)target=''
 let task=target||(c?'rack':w?.role||'')
 let distance=task?nearTask(task):0
 let label=target?(distance<=1.06?'E · '+captions[target]:captions[target]+' '+distance.toFixed(1)+'m'):c?(distance<=1.06?(c.opened?'逐件上架':'拆箱'):'搬到衣架'):w?.role
 let main=task?btn(label,'task','gold'):done?btn('打烊','close','gold'):ready?(g.ok?btn('扫码 ¥'+s.price[g.i],'收银','gold','cash'):btn(s.shelf[g.i]?'改价':'领箱',s.shelf[g.i]?'定价':'补货','gold')):btn('领箱上架','补货','gold')
 set('#service',main+(c?btn('退箱','退箱'):!w?(!s.peak&&!done?btn('开启高峰','rush','','chart'):'')+(ready&&!g.ok?btn('送客','skip'):''):''))
 set('#nav',w?btn('查看委托','联机','','people'):btn('收银台','收银','','cash')+btn('领箱','补货','','box')+btn('设计','设计','','shirt')+btn('裁剪','裁剪','','cut')+btn('招工 / 打工','联机','','people')+btn('经营','经营','','chart'))
 if(c)set('#guide','<b>'+names[c.i]+' · 搬运中 × '+c.left+'</b><small>到对应衣架旁拆封，逐件拖挂</small>')
}

window.feedback=toast
window.workAction=(a,fields)=>hand(a,fields)
