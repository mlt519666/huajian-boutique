// A destination moves the player, never commits a transaction.
const carrying=()=>s.cargo&&s.cargo.job===(d.work?.id||null)?s.cargo:null
const door=()=>s.expanded?7.25:4.25
function dest(a){
 if(a==='rack')return floor3d.rackPlace(carrying().i)
 if(a==='整理')return [2.12,-2.12]
 if(a==='进货'||a==='电脑')return [.68,-1.96]
 if(a==='设计')return [3.15,3.32]
 if(a==='裁剪')return [-3.65,-2.03]
 if(a==='补货')return [0,door()-.15]
 if(['扩建','宣传','退箱','poster'].includes(a))return [0,door()]
 if(a==='self_checkout'){const f=s.layout.find(x=>x[0]===8);return f?[f[1],f[2]]:[.05,-1.98]}
 if(a==='gacha'){const f=s.layout.find(x=>x[0]===9);return f?[f[1],f[2]]:[0,0]}
 if(a==='推销')return [0,0]
 return [.05,-1.98]
}
function jobContext(){
 return {day:s.day,at:d.at,n:g.n,value:s.price[g.i],job:d.work?.id||null}
}
function hand(a,values={}){
 return sync({...frame,action:a,...values})
}
function workPanel(title,body){
 page='task';modal.dataset.screen='task'
 $('#panel').innerHTML='<div class="row"><h2>'+title+'</h2>'+btn('×','exit')+'</div>'+body+'<div id="warn"></div>'
 if(!modal.open)modal.showModal()
}
function atTask(a){
 frame=jobContext()
 if(s.closed)return openPage('时间')
 if(a==='收银'&&!g.ok)return openPage('经营')
 if(a==='收银'&&(s.arrivals[g.n]+24>d.now||!g.ok))return toast(!g.ok?'请核对货架和顾客预算':'暂无顾客等候结账')
 if(a==='扩建'&&(s.expanded||d.cash<360))return toast(s.expanded?'已完成扩建':'扩建需要 360 金币')
 if(a==='宣传'&&s.posted)return toast('今天已经宣传过了')
 if(a==='补货'){
 const rows=catalog().filter(i=>s.stock[i]>0).map(i=>{
 const qty=Math.min(3,s.stock[i],capacity(i)-s.shelf[i])
 return '<div class="line"><div>'+lineName(i)+'<small>待上架 '+s.stock[i]+'</small></div>'+(qty>0?btn('扛箱 × '+qty,'crate'+i,'green','box'):capacity(i)?'已满':btn('去配架','edit'))+'</div>'
 }).join('')
 return workPanel('收货区', (rows||'<p>这里暂时没有货箱。</p>')+transit()+(!d.work?btn('向供应商订货','进货','green'):''))
 }
 if(a==='进货'||a==='电脑')return openPage('电脑')
 if(['poster','推销','gacha','self_checkout'].includes(a))return openPage(a)
 if(['整理','收银','裁剪','设计','扩建','宣传'].includes(a))return floor3d.work.begin(a)
 if(a==='退箱')hand('return')
 else if(a==='定价'){
   workPanel('更换商品吊牌',catalog().map(i=>'<div class="line">'+productIcon(s.designs[i]?.kind??i,s.designs[i]?.color)+'<div>'+lineName(i)+'<small>在架 '+s.shelf[i]+' · 库存 '+s.stock[i]+'</small></div><input aria-label="售价" step=".1" id="v'+i+'" type=number value="'+s.price[i]+'">'+btn('改价','price'+i,'green','coin')+'</div>').join(''))
 }else if(['close','skip'].includes(a))hand(a)
 else openPage(a)
}
let target=''
const captions={电脑:'店务电脑',整理:'试衣间整理',rack:'对应衣架',收银:'收银台',裁剪:'左后改衣台',设计:'右侧原创设计台',补货:'门口领箱',扩建:'门口扩建',退箱:'门口退箱',宣传:'门口宣传',poster:'店外海报',推销:'持衣推销',self_checkout:'自助收银机',gacha:'花间扭蛋机',定价:'收银台定价',进货:'电脑订货',skip:'柜台送客'}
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
   a==='推销'?nearTask(a)>3.2:
   a==='poster'||a==='self_checkout'||a==='gacha'?nearTask(a)>1.85:
   a==='收银'||a==='定价'||a==='skip'?Math.hypot(x-.68,+z+2.5)>1.41||nearTask(a)>1.06:
   a==='裁剪'?Math.hypot(+x+3.65,+z+2.5)>1.41||nearTask(a)>1.06:nearTask(a)>1.06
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
 if(!carrying()&&!d.work&&nearTask('电脑')<.62&&nearTask('电脑')<nearTask('收银'))return visit('电脑')
 if(floor3d.pose()[1]*1>door()+.9)return openPage('时间')
 let a=carrying()?'rack':d.work?.role||['收银','裁剪','设计','整理','补货'].sort((a,b)=>nearTask(a)-nearTask(b))[0]

 visit(a)
}
function taskResult(p){
 let a=p.action
 if(a==='补货')floor3d.showStock(p.i,p.gesture==='bulk'?p.left:1)
 if(a==='pickup'){target='';modal.close();toast('已扛起货箱 · 走到'+lineName(p.i)+'架旁上货')}
 if(a==='design'&&!d.work)toast('原创款已完成 10 件 · 在装修中点选衣架并换款')
 if(a==='fixture'||a==='supplier'){
 openPage('商城')
 const badge=document.createElement('b');badge.className='acquired';badge.textContent=a==='fixture'?'✦ 已入库 +1':'✦ 签约成功'
 $('#turntable').append(badge);setTimeout(()=>badge.remove(),1800)
 }
 if(a==='price')atTask('定价')
 if(a==='buy'){openPage('电脑');showPurchase()}
 if(a==='gacha')openPage('gacha')
 if(a==='story')openPage('剧情')
 if(a==='poster')toast('店外宣传海报已挂上！走到门口可欣赏飘动效果')
 if(a==='推销')toast('店内员工正在向顾客举衣推销！')
}
function taskHud(){
 if(editingControls)return
 const c=carrying(),w=d.work
 if(target==='rack'&&!c)target=''
 const outdoors=Number(floor3d.pose()[1])>door()+.9
 if(c&&window.floor3d?.byRack(c.i)){
 target=''
 set('#service','<span class="stockHint">从下往上划 · 挂一件</span>'+btn('整箱上货 ×'+c.left,'bulk','gold','shirt'))
 return
 }
 let a=target||(c?'rack':w?.role||['收银','裁剪','设计','整理','补货'].find(k=>nearTask(k)<1.06))
 if(!target&&!w&&!c&&nearTask('电脑')<.62&&nearTask('电脑')<nearTask('收银'))a='电脑'
 if(!target&&a==='整理'&&!Object.values(s.trials).some(q=>q.state==='left'))a=null
 if(!target&&a==='补货'&&!s.stock.some(Boolean)&&!w)a=null
 let label=a?captions[a]:''
 if(c&&a==='rack')label=lineName(c.i)+'架'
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
 if(!capacity(i))return toast("请先在装修中给这款衣服分配货架")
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
