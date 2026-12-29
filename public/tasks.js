// A destination moves the player, never commits a transaction.
const activeJob=()=>d?.activeInvite||d?.work||null
const carrying=()=>s.cargo&&s.cargo.job===(activeJob()?.id||null)?s.cargo:null
const door=()=>((s.scale||0)>=2?10.25:s.expanded?7.25:4.25)
function dest(a){
 if(a==='rack')return floor3d.rackPlace(carrying().i)
 if(a==='整理')return [2.12,-2.12]
 if(a==='进货'||a==='电脑')return [.68,-1.96]
 if(a==='设计')return [3.15,3.32]
 if(a==='裁剪')return [-3.65,-2.03]
 if(a==='补货'||a==='理货')return [-3.95,-2.42]
 if(['扩建','宣传','推销宣传','退箱','poster'].includes(a))return [0,door()]
 if(a==='self_checkout'){const f=s.layout.find(x=>x[0]===8);return f?[f[1],f[2]]:[.05,-1.98]}
 if(a==='service_desk'||a==='服务台服务')return [.68,-2.1]
 if(a==='serve_tea'){const f=((s.currentFloor??1)===1?s.layout:s.floorLayouts?.[s.currentFloor])?.find(x=>x[0]===12);return f?[f[1],f[2]]:[.68,-2.1]}
 if(a==='商城')return [-4.85,-1.04]
 if(a==='推销')return [0,0]
 return [.05,-1.98]
}
function jobContext(){
 return {day:s.day,at:d.at,n:g.n,value:s.price[g.i],job:activeJob()?.id||null}
}
function hand(a,values={}){
 return sync({...frame,action:a,...values})
}
function workPanel(title,body,subpage=''){
 page='task';modal.dataset.screen='task'
 if(subpage)modal.dataset.subpage=subpage
 else delete modal.dataset.subpage
 modal.classList.remove('showMarket','pcMode','mapMode')
 $('#panel').innerHTML='<div class="row"><h2>'+title+'</h2>'+btn('×','exit')+'</div>'+body+'<div id="warn"></div>'
 if(!modal.open)modal.showModal()
}
function atTask(a){
 frame=jobContext()
 if(s.closed)return openPage('时间')
 if(a==='收银'&&!g.ok){
  const nm=lineName(g.i)
  const reason=(s.shelf[g.i]||0)<=0?`顾客想买的「${nm}」货架已空，请先补货或等理货员上架`:`顾客预算 ¥${g.budget} 低于「${nm}」售价 ¥${s.price[g.i]}，可调价或点击「送客」`
  toast('提示：'+reason)
  return openPage('经营')
 }
 if(a==='收银'&&(s.arrivals[g.n]+24>d.now||!g.ok))return toast(!g.ok?'请核对货架和顾客预算':'暂无顾客等候结账 · 可先补货、去「持衣推销」招揽或摇高峰铃迎客')
 if(a==='扩建'&&(s.expanded||d.cash<200))return toast(s.expanded?'已完成扩建':'扩建需要 200 金币（开业补贴价）')
 if(a==='宣传'&&s.posted)return toast('今天已经宣传过了')
 if(a==='补货'){
 const arrivals=s.orders.filter(q=>q.arrived).map(q=>'<div class="dockCrateCard">'+crateSvg(3)+'<b>'+lineName(q.i)+'</b><small>到货待验 · '+q.qty+' 件'+(q.shipped<q.qty?' · 实到 '+q.shipped+' 件，退 ¥'+fmt(Math.round((q.qty-q.shipped)*q.unit*10)/10):'')+'</small>'+btn('验收并入库','accept:'+q.id,'green wide','box')+'</div>').join('')
 const rows=arrivals+catalog().filter(i=>s.stock[i]>0).map(i=>{
 const qty=Math.min(3,s.stock[i],capacity(i)-s.shelf[i])
 return '<div class="dockCrateCard">'+crateSvg(Math.min(10,s.stock[i]>=6?6:s.stock[i]>=3?3:1))+productIcon(s.designs[i]?.kind??i,s.designs[i]?.color)+'<b>'+lineName(i)+'</b><small>待上架 '+s.stock[i]+' 件 · 架上 '+s.shelf[i]+'/'+capacity(i)+'</small>'+(qty>0?btn('扛箱 × '+qty,'crate'+i,'green wide','box'):capacity(i)?'<span class="claimed">✓ 货架已满</span>':btn('去配架','edit','wide','hammer'))+'</div>'
 }).join('')
 const isTut=(s.day||1)===1&&!d.guideSeen&&!d.guideCompleted
 const emptyHint=isTut?'新手教程期间在店务电脑下单将直接秒送达此处；教程结束后恢复 8 秒即时送达。':'在店务电脑下单后，8 秒即时货会送达此处；也可点右上角「瞬切」快速返回卖场。'
 modal.dataset.restockSig=[s.orders.map(q=>(q.id||q.i)+':'+!!q.arrived).join(','),s.stock.join(','),s.shelf.join(',')].join('|')
 return workPanel('后场收货台', (rows?'<div class="dockCrateGrid">'+rows+'</div>':'<div class="guidedEmpty">'+icon('box')+'<b>后场收货区暂时没有纸箱</b><p>'+emptyHint+'</p><div class="actRow">'+(!d.work?btn('带我去店务电脑订货','进货','gold','pc'):'')+btn('返回卖场','exit','btnSoft')+'</div></div>')+transit()+(rows&&!d.work?btn('打开店务电脑订货','进货','gold wide','pc'):''), 'restock')
 }
 if(a==='进货'||a==='电脑')return openPage('电脑')
 if(['poster','推销','self_checkout','serve_tea','service_desk'].includes(a))return openPage(a)
 if(a==='理货')return atTask('补货')
 if(a==='推销宣传')return openPage('推销')
 if(a==='服务台服务')return openPage('service_desk')
 if(['整理','收银','裁剪','设计','扩建','宣传'].includes(a))return floor3d.work.begin(a)
 if(a==='退箱')hand('return')
 else if(a==='定价'){
   workPanel('更换商品吊牌','<div class="hangTagGrid">'+catalog().map(i=>{const ref=i<BASE_COUNT?base[i]:140,uCost=i<BASE_COUNT?cost[i]:30,ratio=s.price[i]/ref,mood=s.price[i]<uCost?'低于成本':ratio<=1.06?'抢手':ratio<=1.28?'适中':'偏贵',margin=Math.round((s.price[i]-uCost)*10)/10;return '<div class="hangTagItem"><div class="tagEyelet"></div><span class="tagMood">'+mood+'</span>'+productIcon(s.designs[i]?.kind??i,s.designs[i]?.color)+'<b>'+lineName(i)+'</b><small>架上 '+s.shelf[i]+' · '+(margin<0?'<span style="color:#b54233">亏利润 ¥'+margin+'</span>':'单件毛利 ¥'+margin)+'</small><div class="tagPriceRow"><button type="button" data-a="priceStep:'+i+':-5">−5</button><label class="priceInput">¥<input aria-label="售价" step=".1" id="v'+i+'" type="number" value="'+s.price[i]+'"></label><button type="button" data-a="priceStep:'+i+':5">+5</button></div>'+btn('贴价签','price'+i,'green wide','coin')+'</div>'}).join('')+'</div>')
 }else if(['close','skip'].includes(a))hand(a)
 else openPage(a)
}
let target='',autoOpenTarget=''
const isOutOfReach=(a,x,z)=>{
 if(a==='补货'||a==='理货')return Math.hypot(+x+4.85,+z+2.52)>1.55
 if(a==='rack')return !floor3d.byRack(carrying()?.i)
 if(a==='推销'||a==='推销宣传')return nearTask(a)>3.4
 if(['poster','self_checkout','serve_tea','service_desk','服务台服务'].includes(a))return nearTask(a)>2.15
 if(['电脑','进货','收银','定价','skip'].includes(a))return Math.hypot(x-.68,+z+2.5)>1.42||nearTask(a)>1.35
 if(a==='裁剪')return Math.hypot(+x+3.65,+z+2.5)>1.42||nearTask(a)>1.35
 return nearTask(a)>1.35
}
const captions={电脑:'店务电脑',整理:'试衣间整理',rack:'对应衣架',收银:'收银台',裁剪:'左后改衣台',设计:'右侧原创设计台',补货:'后场领箱',理货:'后场理货',扩建:'门口扩建',退箱:'门口退箱',宣传:'门口宣传',poster:'店外海报',推销:'持衣推销',推销宣传:'推销宣传',self_checkout:'自助收银机',serve_tea:'香氛茶歇',service_desk:'服务台礼宾',服务台服务:'服务台服务',定价:'收银台定价',进货:'电脑订货',skip:'柜台送客'}
function nearTask(a){
 let [x,z]=dest(a),[X,Z]=floor3d.pose()
 return Math.hypot(x-X,z-Z)
}
const allowedForInvite=(svc,a)=>{
 if(svc==='收银')return ['收银','self_checkout'].includes(a)
 if(svc==='推销宣传')return ['推销宣传','推销','宣传','poster'].includes(a)
 if(svc==='服务台服务')return ['服务台服务','service_desk','serve_tea','整理'].includes(a)
 if(svc==='理货')return ['理货','补货','rack','退箱'].includes(a)
 return false
}
function visit(a){
 if(s.closed)return openPage('时间')
 let cargo=carrying()
 if(cargo&&!['rack','退箱'].includes(a))a='rack'
 if(d.activeInvite&&!allowedForInvite(d.activeInvite.service,a))return toast('本次受邀仅负责「'+d.activeInvite.service+'」，一人不可兼任多职')
 if(d.work&&a!==d.work.role&&!(d.work.role==='补货'&&['退箱','rack'].includes(a)))return toast('当前岗位是'+d.work.role)
 if(a==='rack'&&!cargo)return toast('请先到后场收货区领货')
 const [x,z]=floor3d.pose()
 const outOfReach=isOutOfReach(a,x,z)
 if(outOfReach){
   target=a
   autoOpenTarget=a
   const [tx,tz]=dest(a)
   if(tx!==undefined&&tz!==undefined)floor3d.goto(tx,tz)
   toast('正在自动前往「'+(captions[a]||a)+'」（约 '+nearTask(a).toFixed(1)+'m）')
 }else{
   target='';autoOpenTarget='';floor3d.stop()
   atTask(a)
 }
}
function interact(){
 if(s.closed)return openPage('时间')
 if(target)return visit(target)
 if(!carrying()&&!activeJob()&&nearTask('电脑')<.68&&nearTask('电脑')<nearTask('收银'))return visit('电脑')
 if(floor3d.pose()[1]*1>door()+.9)return openPage('时间')
 let a=carrying()?'rack':(d.activeInvite?.service||d.work?.role||['收银','service_desk','裁剪','设计','整理','补货'].sort((a,b)=>nearTask(a)-nearTask(b))[0])
 visit(a)
}
function taskResult(p){
 let a=p.action
 if(a==='补货'){floor3d.showStock(p.i,p.gesture==='bulk'?p.left:1);window.sfx?.play('hang')}
 if(a==='pickup'){target='';modal.close();window.sfx?.play('hang');toast('已扛起货箱 · 走到'+lineName(p.i)+'架旁上货')}
 if(a==='design'&&!d.work){window.sfx?.play('story');window.floor3d?.burst(3.15,1.5,3.32,'#ffd87a');toast('原创款已完成 10 件 · 在装修中点选衣架并换款')}
 if(a==='fixture'||a==='supplier'){
 window.sfx?.play('cash')
 openPage('商城')
 const badge=document.createElement('b');badge.className='acquired';badge.textContent=a==='fixture'?'✦ 已入库 +1':'✦ 签约成功'
 $('#turntable').append(badge);setTimeout(()=>badge.remove(),1800)
 }
 if(a==='price'||a==='label'){window.sfx?.play('scan');if(a==='price')atTask('定价')}
 if(a==='buy'){window.sfx?.play('cash');openPage('电脑');showPurchase()}
 if(a==='gacha'){window.sfx?.play('gacha');const [gx,gz]=dest('gacha');window.floor3d?.burst(gx,1.5,gz,'#f4c85b');openPage('gacha')}
 if(a==='self_checkout'){window.sfx?.play('cash');const [sx,sz]=dest('self_checkout');window.floor3d?.burst(sx,1.5,sz,'#88e6b4')}
 if(a==='photo'){window.sfx?.play('camera');const [px,pz]=dest('photo');window.floor3d?.burst(px,1.5,pz,'#f59ab0');openPage('photo');toast('📸 咔嚓！打卡人气 +¥20 · 满意度 +3 · 预算 +4')}
 if(a==='service_desk'){window.sfx?.play('tea');window.floor3d?.burst(.68,1.35,-2.1,'#ffe7b3');toast('🛎 服务台礼宾接待完成 · 排队焦躁已清空 · 满意度 +5 · +¥15')}
 if(a==='b1_event'||a==='store_event'||a==='fashion_show'){
  window.sfx?.play('runway_start')
  window.floor3d?.burst(0,1.8,1.5,'#ffd972')
  modal.close()
  const evFloor=s.showFloor??(s.hasBasement?0:1)
  if((s.currentFloor??1)!==evFloor&&s.floorMeta?.[String(evFloor)]){
   toast('✨ 活动盛大开幕！正在带您前往 '+(evFloor===0?'B1 地下秀场':evFloor+'F 活动现场')+' 观礼…')
   setTimeout(()=>sync({...jobContext(),action:'switch_floor',floor:evFloor}),320)
  }else toast(s.last||'✨ 3D 霓裳 T 台走秀盛大开幕！')
 }
 if(a==='upgrade_speed'){window.sfx?.play('story');openPage('经营')}
 if(['assign_custodian','transfer_stock','sell_branch'].includes(a)){window.sfx?.play('cash');openPage('分店')}
 if(['friend_request','friend_accept','friend_reject','invite_friend','accept_invite','reject_invite','cancel_invite','leave_invite','create_invite_link','join_invite_link'].includes(a)){window.sfx?.play('story');if(a==='accept_invite'||a==='join_invite_link')modal.close();else if(modal.open)openPage('联机')}
 if(a==='story'){
  window.sfx?.play('story');window.floor3d?.burst(0,1.8,0,'#ffd972')
  celebrateDismissed=-1;guideCollapsed=false;renderStoryHud()
  storyLine(storiesData[p.chapter].npc,p.chapter===4?'百年衣阁达成！金匾归你了。':'第'+(p.chapter+1)+'章完成 · 获得 ¥'+storiesData[p.chapter].rewardCash+' · 店铺 Lv.'+s.level)
 }
 if(a==='poster'){window.sfx?.play('promo');toast('店外宣传海报已挂上！走到门口可欣赏飘动效果')}
 if(a==='推销'){window.sfx?.play('promo');toast(window.floor3d?.triggerPitch?.(p.i??-1)?'导购已出发，打开员工页可查看服务':'暂时没有可接待的顾客或匹配货架')}
 if(a==='宣传'){window.sfx?.play('promo')}
 if(a==='open'||a==='setup'||a==='showcase'||a==='starter'){window.sfx?.play('open');if(a==='showcase'){modal.close();toast('👑 已载入 3 层高配旗舰殿堂 · 200款全品类与60种设施已就绪！')}if(a==='starter'){modal.close();toast('🌱 初心小店开张 · 开启从零经营之旅！')}}
 if(a==='ambiance'||a==='clock'){window.sfx?.play('click')}
 if(a==='buy_fixture_ext'){window.sfx?.play('cash');openPage('商城');const badge=document.createElement('b');badge.className='acquired';badge.textContent='✦ 已入库 +1';$('#turntable')?.append(badge);setTimeout(()=>badge.remove(),1800)}
 if(['unlock_catalog','buy_ext','stock_ext','price_ext'].includes(a)){window.sfx?.play(a==='price_ext'?'scan':'cash');if(page!=='fixture_detail')openPage('电脑')}
 if(['build_floor','build_transit','expand_scale'].includes(a)){window.sfx?.play('story');window.floor3d?.burst(0,1.9,0,'#ffd972');openPage('floors')}
 if(a==='switch_floor'){
  window.sfx?.play('open');modal.close()
  const cf=s.currentFloor??1,fm=s.floorMeta?.[String(cf)],z=window.BOUTIQUE_DATA?.FLOOR_ZONES?.find(x=>x.key===fm?.zone)
  toast('🛗 已抵达 '+(fm?.label||(cf===0?'B1':cf+'F'))+' · '+(z?.name||'精品展厅'))
 }
 if(['hire_staff','train_staff','assign_staff'].includes(a)){window.sfx?.play(a==='train_staff'?'story':'cash');openPage('staff')}
 if(a==='claim_commission'){window.sfx?.play('story');window.floor3d?.burst(0,1.8,0,'#ffd972');openPage('commissions')}
}
function taskHud(){
 if(editingControls)return
 const c=carrying(),w=activeJob()
 if(target==='rack'&&!c){target='';autoOpenTarget=''}
 if(autoOpenTarget&&target===autoOpenTarget&&!modal.open&&!floor3d.work.active()&&!document.body.classList.contains('editing')&&!s.closed){
  const [px,pz]=floor3d.pose()
  if(!isOutOfReach(autoOpenTarget,px,pz)){
   const arrive=autoOpenTarget
   autoOpenTarget='';target='';floor3d.stop()
   atTask(arrive)
   return
  }
 }
 const outdoors=Number(floor3d.pose()[1])>door()+.9
 if(c&&window.floor3d?.byRack(c.i)){
 target=''
 set('#service','<span class="stockHint">从下往上划 · 挂一件</span>'+btn('整箱上货 ×'+c.left,'bulk','gold','shirt'))
 return
 }
 const nearby=['收银','service_desk','裁剪','设计','整理','补货'].filter(k=>{
  if(nearTask(k)>=1.35)return false
  if(k==='整理'&&!Object.values(s.trials).some(q=>q.state==='left'))return false
  if(k==='补货'&&!s.stock.some(Boolean)&&!s.orders.length&&!w)return false
  return true
 }).sort((x,y)=>nearTask(x)-nearTask(y))[0]
 let a=target||(c?'rack':(d.activeInvite?.service||d.work?.role||nearby))
 if(!target&&!w&&!c&&nearTask('电脑')<.68&&nearTask('电脑')<nearTask('收银'))a='电脑'
 let label=a?captions[a]:''
 if(c&&a==='rack')label=lineName(c.i)+'架'
 if(a&&nearTask(a)>1.35)label+=' · '+nearTask(a).toFixed(1)+' m'
 if(outdoors&&!target)label='营业时间'
 if(s.closed)label='查看结算'
 set('#service',label?btn(label,s.closed?'日报':'task','context',a==='收银'?'cash':a==='裁剪'?'cut':'shop'):'')
}
window.feedback=toast
window.workAction=(a,fields)=>hand(a,fields)
window.beginCheckout=()=>{frame=jobContext()}

window.storeHours=()=>openPage('时间')

window.takeBox=i=>{
 if(carrying()||s.closed)return
 if(!modal.open&&s.orders.some(q=>q.arrived&&q.i===i)){
  if(nearTask('补货')>1.55)return toast('走近后场收货台验货')
  return atTask('补货')
 }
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
