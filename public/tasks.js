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
let ch1ShortWarnedKey=''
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
 if(a==='收银'&&g?.reservationId==='CH1_LIN_B'&&g?.sizeShortage){
  const mNow=s.sizes?.['0']?.M??0,wk=s.day+':'+g.n+':'+mNow
  if(ch1ShortWarnedKey!==wk){
   ch1ShortWarnedKey=wk
   return toast('提示：林婉清团购预约需 2 件桃花短衫 M 码（当前仅 '+mNow+' 件）；先去电脑补货再结账可达成预约，再次点击「收银」可按普通单结账')
  }
 }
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
 if(a==='design'&&!d.work){
  window.sfx?.play('story');window.floor3d?.burst(3.15,1.5,3.32,'#ffd87a')
  toast('原创款已完成 10 件 · 进入装修点选衣架换款即可开售')
  window.showMilestoneCard?.({
   ribbon:'✨ 原创成衣上新',
   castIdx:2,
   title:'你的原创设计已缝制完成！',
   subtitle:'自动入库 10 件成衣 · 永久保存至版型库',
   rewards:[{kind:'upgrade',value:'+10 件',label:'原创成衣库存'},{kind:'coin',value:'高溢价',label:'支持自定义价签'},{kind:'heart',value:'可复产',label:'随时在设计台加印'}],
   nextHint:'进入 3D 装修点选任意主展衣架并切换成你的原创款，再点「保存」即可上架开售！',
   actions:[{label:'👉 去装修挂上衣架',action:'edit',cls:'gold'},{label:'知道了',action:'',cls:'btnSoft'}],
   autoCloseMs:10000
  })
 }
 if(a==='expand'){
  window.sfx?.play('story');window.floor3d?.burst(0,1.9,5.5,'#ffd972')
  toast('🎉 扩建完成！156㎡ 华堂落成（纵深 +3m · 货架上限大幅提升）')
  window.showMilestoneCard?.({
   ribbon:'🎉 店铺扩建落成',
   castIdx:4,
   title:'156㎡ 精品华堂正式落成！',
   subtitle:'门面纵深 +3.0m · 开业补贴价 ¥200',
   rewards:[{kind:'upgrade',value:'156㎡',label:'门店总面积'},{kind:'coin',value:'+6 架位',label:'更多陈列容量'},{kind:'heart',value:'客流提升',label:'支撑高定大件展示'}],
   nextHint:'现在可进入装修摆更多货架/特色设施，或前往「楼层管理」继续筹建 2F 新楼层！',
   actions:[{label:'进入装修摆新设施',action:'edit',cls:'gold'},{label:'查看楼层管理',action:'floors',cls:'green'},{label:'继续经营',action:'',cls:'btnSoft'}],
   autoCloseMs:10000
  })
 }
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
  const ch=storiesData[p.chapter],nextCh=storiesData[p.chapter+1],dil=STORY_DILEMMAS[p.chapter]
  const needChoice=!!(dil&&!s.storyChoices?.[p.chapter]&&!window.singlePreview)
  storyLine(ch.npc,p.chapter===4?'百年衣阁达成！金匾归你了。':'第'+(p.chapter+1)+'章完成 · 获得 ¥'+ch.rewardCash+' · 店铺 Lv.'+s.level,p.chapter)
  window.showMilestoneCard?.({
   ribbon:'✨ 花间物语 · 第'+(p.chapter+1)+'章达成',
   castIdx:p.chapter,
   title:ch.title,
   subtitle:STORY_CAST[p.chapter%STORY_CAST.length]?.name+' · '+(STORY_CAST[p.chapter%STORY_CAST.length]?.role||''),
   quote:ch.quote,
   rewards:[
    {kind:'coin',value:'+¥'+ch.rewardCash,label:'章节奖金已入账'},
    {kind:'upgrade',value:'好评 +2',label:'当前店铺 Lv.'+s.level},
    {kind:'heart',value:ch.rewardSat>=100?'满 100%':'+'+ch.rewardSat+'%',label:'店铺满意度'}
   ],
   heirloom:ch.heirloomCode?{code:ch.heirloomCode,name:ch.heirloomName,note:ch.grandmaNote}:null,
   dilemma:needChoice?{chapter:p.chapter,prompt:dil.prompt,spec:dil}:null,
   nextHint:ch.nextHook||(nextCh?('下一章「'+nextCh.title+'」已开启：'+nextCh.steps().map(st=>st.text).join(' · ')):'全部七章主线已完结！可继续扩建 8 层大楼与 VIP 委托。'),
   actions:[
    ...(nextCh?[{label:'👉 前往下一章首个任务',action:nextCh.steps().find(st=>!st.ok)?.action||'剧情',cls:'gold'}]:[]),
    {label:'查看完整剧场',action:'剧情',cls:'btnSoft'}
   ],
   autoCloseMs:needChoice?0:12000
  })
 }
 if(a==='poster'){window.sfx?.play('promo');toast('店外宣传海报已挂上！走到门口可欣赏飘动效果')}
 if(a==='推销'){window.sfx?.play('promo');toast(window.floor3d?.triggerPitch?.(p.i??-1)?'导购已出发，打开员工页可查看服务':'暂时没有可接待的顾客或匹配货架')}
 if(a==='宣传'){window.sfx?.play('promo')}
 if(a==='open'||a==='setup'||a==='showcase'||a==='starter'){window.sfx?.play('open');if(a==='showcase'){modal.close();toast('👑 已载入 3 层高配旗舰殿堂 · 200款全品类与60种设施已就绪！')}if(a==='starter'){modal.close();toast('🌱 初心小店开张 · 开启从零经营之旅！')}}
 if(a==='ambiance'||a==='clock'){window.sfx?.play('click')}
 if(a==='buy_fixture_ext'){window.sfx?.play('cash');openPage('商城');const badge=document.createElement('b');badge.className='acquired';badge.textContent='✦ 已入库 +1';$('#turntable')?.append(badge);setTimeout(()=>badge.remove(),1800)}
 if(['unlock_catalog','buy_ext','stock_ext','price_ext'].includes(a)){window.sfx?.play(a==='price_ext'?'scan':'cash');if(page!=='fixture_detail')openPage('电脑')}
 if(['build_floor','build_transit','expand_scale'].includes(a)){
  window.sfx?.play('story');window.floor3d?.burst(0,1.9,0,'#ffd972');openPage('floors')
  if(a==='expand_scale'){
   const isBig=(s.scale||0)>=2
   window.showMilestoneCard?.({
    ribbon:'🎉 店铺扩建成功',
    castIdx:4,
    title:isBig?'220㎡ 旗舰广场落成！':'156㎡ 扩建华堂落成！',
    subtitle:'门店空间与货架承载上限已全面升级',
    rewards:[{kind:'upgrade',value:isBig?'220㎡':'156㎡',label:'最新面积'},{kind:'coin',value:isBig?'+12 架位':'+6 架位',label:'陈列空间升级'},{kind:'heart',value:'客流提升',label:'支持更多设施与客群'}],
    nextHint:isBig?'现在可以在「楼层管理」筹建 2F–7F 与 B1 地下大秀场！':'现在可去装修摆新设施，或继续扩建 220㎡ 与 2F 展厅！',
    actions:[{label:'去装修摆新设施',action:'edit',cls:'gold'},{label:'知道了',action:'',cls:'btnSoft'}],
    autoCloseMs:9000
   })
  }else if(a==='build_floor'){
   const built=Object.values(s.floorMeta||{}).sort((x,y)=>(y.readyAt||0)-(x.readyAt||0))[0]
   window.showMilestoneCard?.({
    ribbon:'🏗️ 新楼层正式动工',
    castIdx:5,
    title:(built?.label||'新楼层')+' 扩建已开工！',
    subtitle:'风格已锁定 · '+((built?.floor||0)===0?'自动解锁全景电梯':'自动解锁观光扶梯'),
    rewards:[{kind:'upgrade',value:built?.label||'新展厅',label:built?.area||'180㎡ 展厅'},{kind:'coin',value:'最多 '+(built?.rackLimit||18)+' 架',label:'独立陈列容量'},{kind:'heart',value:'自动赠梯',label:'完工即可上下楼巡店'}],
    nextHint:'施工倒计时结束后，在楼层管理点「前往」或直接走上店内扶梯即可巡视新楼层！',
    actions:[{label:'知道了',action:'',cls:'gold'}],
    autoCloseMs:9000
   })
  }else if(a==='build_transit'){
   toast('🛗 垂直动线落成！走近扶梯或电梯即可直达楼上展厅')
  }
 }
 if(a==='branch'){
  window.sfx?.play('story');window.floor3d?.burst(0,1.9,0,'#ffd972')
  window.showMilestoneCard?.({
   ribbon:'🏬 连锁新分店开业',
   castIdx:6,
   title:'恭喜开设第 '+(d.count||2)+' 间连锁门店！',
   subtitle:'品牌影响力再上新台阶 · 支持跨店调拨热销库存',
   rewards:[{kind:'upgrade',value:(d.count||2)+' 间门店',label:'连锁规模'},{kind:'coin',value:'共享资金',label:'总店分店协同创收'},{kind:'heart',value:'跨店调货',label:'可在分店地图一键切换'}],
   nextHint:'打开「分店」地图可随时切换总店/分店并调拨热销款式！',
   actions:[{label:'打开分店地图',action:'分店',cls:'gold'},{label:'知道了',action:'',cls:'btnSoft'}],
   autoCloseMs:9000
  })
 }
 if(a==='switch_floor'){
  window.sfx?.play('open');modal.close()
  const cf=s.currentFloor??1,fm=s.floorMeta?.[String(cf)],z=window.BOUTIQUE_DATA?.FLOOR_ZONES?.find(x=>x.key===fm?.zone)
  toast('🛗 已抵达 '+(fm?.label||(cf===0?'B1':cf+'F'))+' · '+(z?.name||'精品展厅'))
 }
 if(['hire_staff','train_staff','assign_staff'].includes(a)){
  window.sfx?.play(a==='train_staff'?'story':'cash');openPage('staff')
  if(a==='hire_staff'){
   const newest=(s.staff||[]).at(-1)
   const spec=window.BOUTIQUE_DATA?.STAFF_ROLES?.find(r=>r.id===newest?.role)
   if(newest)window.showMilestoneCard?.({
    ribbon:'👥 新员工入职报到',
    castIdx:0,
    title:newest.name+'（'+(spec?.name||'店员')+'）已入职！',
    subtitle:'已派驻当前楼层 · 自动巡店工作并创造营收',
    rewards:[{kind:'upgrade',value:'Lv.'+newest.level,label:'自动巡店值守'},{kind:'coin',value:'持续创收',label:spec?.name||'专业岗位'},{kind:'heart',value:'支持托管',label:'可用于未来开分店'}],
    nextHint:'点下方「近距离看TA服务」可切 3D 跟拍镜头观察员工实景工作！',
    actions:[{label:'👀 近距离看TA服务',action:'observeNewest',cls:'gold'},{label:'继续招人',action:'',cls:'btnSoft'}],
    autoCloseMs:8500
   })
  }else if(a==='train_staff'){
   toast('✨ 员工特训完成！熟练度与服务收益加成已提升')
  }
 }
 if(a==='story_choice'&&p.chapter===0&&s.ch1){
  toast(s.ch1.choice==='a'?'✨ 已定 A 路线：明日林婉清来改衣台收半寸暗针（画廊酒会）':'✨ 已定 B 路线：明日林婉清带同事团购 2 件桃花短衫（M 码）')
 }
 if((a==='裁剪'||a==='收银')&&s.ch1?.result==='success'&&s.ch1.completedDay===s.day&&!(s.commissions||[]).includes(0)){
  toast('✨ 林婉清首章回访已达成！委托板可领「林婉清的春日首单」赏金 ¥260')
 }
 if(a==='claim_commission'){
  window.sfx?.play('story');window.floor3d?.burst(0,1.8,0,'#ffd972');openPage('commissions')
  const comm=window.BOUTIQUE_DATA?.COMMISSIONS?.find(c=>c.id===p.id)
  if(comm)window.showMilestoneCard?.({
   ribbon:'🏆 VIP 委托赏金已到账',
   castIdx:1,
   title:comm.title+' · 圆满结案！',
   subtitle:'委托人：'+comm.npc,
   rewards:[{kind:'coin',value:'+¥'+comm.rewardCash,label:'委托赏金'},{kind:'upgrade',value:'+'+comm.rewardXp+' 熟练',label:'团队经验'},{kind:'heart',value:'+'+comm.rewardSat+'%',label:'店铺满意度'}],
   nextHint:'还有更多高额 VIP 委托等待结案，可在委托板继续推进！',
   actions:[{label:'继续查看委托',action:'commissions',cls:'gold'},{label:'知道了',action:'',cls:'btnSoft'}],
   autoCloseMs:8500
  })
 }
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
