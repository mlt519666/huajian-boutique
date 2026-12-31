const $=q=>document.querySelector(q), modal=$('dialog')
const paths={
sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l-1-1',
coin:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 7l4 5-4 5-4-5Z',
shirt:'M8 3 2 6l2 6 3-1v10h10V11l3 1 2-6-6-3Q12 10 8 3Z',
box:'M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5m-9 5v10M8 5l9 5',
cut:'M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 8l13 13M8 16 21 3',
call:'M3 9h6l11-6v18L9 15H3ZM6 15l2 6h4l-2-6M9 9v6',
bag:'M4 8h16l1 13H3ZM8 10V7a4 4 0 0 1 8 0v3',
people:'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21v-2a7 6 0 0 1 14 0v2ZM16 5q7 3 0 7m2 2q5 2 4 7',
shop:'M4 12v9h16v-9M2 10l3-7h14l3 7q-2 5-7 1-3 4-6 0-5 4-7-1ZM10 21v-6h4v6',
chart:'M4 21V10h4v11ZM10 21V4h4v17ZM16 21v-8h4v8Z',
cash:'M4 9h16l2 12H2ZM7 9V3h10v6M6 17h12M7 13h1m4 0h1',
video:'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM10 9l5 3-5 3Z'}
const icon=k=>k?'<svg viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>':''
const btn=(t,a,c='',k='',style='')=>'<button style="'+style+'" class="'+c+'" data-a="'+a+'">'+icon(k)+t+'</button>'
const rewardAction={'openAdRelief': 'ad_relief', 'openAdBonus': 'ad_daily_bonus', 'openAdGacha': 'ad_gacha', 'openAdRush': 'ad_rush_promo', 'openAdAirdrop': 'ad_airdrop_orders', 'openAdFabric': 'ad_fabric', 'openAdVip': 'ad_vip_visit', 'openAdStaffBoost': 'ad_staff_boost', 'openAdOfflineDouble': 'ad_offline_double', 'openAdRestockSize': 'ad_restock_size', 'openAdAutoTidy': 'ad_auto_tidy', 'openAdDesignBonus': 'ad_design_bonus', 'openAdSkip': 'skip_build', 'openAdFlagshipTrial': 'ad_flagship_trial'}
function adPreviewReady(){
 return !!(d?.adConfigured&&d?.previewSandbox&&!window.taptapBridge?.isTapHost?.()&&!window.singlePreview)
}
function adAvailable(){
 if(adPreviewReady())return true
 return !!(d?.adConfigured&&window.taptapBridge?.isTapHost?.()&&window.taptapBridge.isPrivacyConsented()&&window.rewardedConstruction?.available?.())
}
function runPreviewAdModal(action,title='激励视频体验预览',reservationId){
 return new Promise(resolve=>{
  let dlg=document.getElementById('previewAdDlg')
  if(!dlg){
   dlg=document.createElement('dialog')
   dlg.id='previewAdDlg'
   dlg.setAttribute('aria-label','激励视频预览演示')
   document.body.append(dlg)
  }
  let left=3,done=false,iv=null
  const finish=(res)=>{if(done)return;done=true;clearInterval(iv);if(dlg.open)dlg.close();resolve(res)}
  dlg.innerHTML='<div class="pvAdBox"><div class="pvAdHead"><span class="adTag">'+icon('video')+'广告 · 预览联调</span><b id="pvAdSec">3s</b></div>'+
   '<h4>'+escHtml(title)+'</h4>'+
   '<p>这是 3 秒试玩演示。看完后由店铺结算奖励，提前退出不扣次数。</p>'+
   '<div class="pvAdTrack"><i id="pvAdBar" style="width:0%"></i></div>'+
   '<div class="pvAdActs"><button type="button" class="btnSoft" id="pvAdCancel">中途退出（不发奖）</button></div></div>'
  dlg.querySelector('#pvAdCancel').onclick=()=>finish({rewarded:false,cancelled:true})
  dlg.oncancel=e=>{e.preventDefault();finish({rewarded:false,cancelled:true})}
  if(dlg.open)dlg.close()
  dlg.showModal()
  const started=performance.now(),durMs=3000
  const tick=()=>{
   if(done)return
   const elapsed=performance.now()-started
   const pct=Math.min(100,Math.round(elapsed/durMs*100))
   const bar=dlg.querySelector('#pvAdBar'),sec=dlg.querySelector('#pvAdSec')
   if(bar)bar.style.width=pct+'%'
   const rem=Math.max(0,Math.ceil((durMs-elapsed)/1000))
   if(sec)sec.textContent=rem>0?rem+'s':'正在确认…'
   if(elapsed>=durMs){
    clearInterval(iv)
    fetch('/api/preview_ad_receipt',{method:'POST',credentials:'same-origin',priority:'high',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,reservationId})})
     .then(r=>r.json().then(j=>({ok:r.ok,j})))
     .then(({ok,j})=>finish(ok&&j?.receipt?{rewarded:true,receipt:j.receipt}:{rewarded:true}))
     .catch(()=>finish({rewarded:false}))
   }
  }
  iv=setInterval(tick,100)
  tick()
 })
}
function rewardLabel(action,label){
 const amount=d.adBudget?.quotes?.[action]
 if(amount==null)return label
 switch(action){
  case 'ad_daily_bonus':return '领日结补贴 ¥'+fmt(amount)
  case 'ad_relief':return '领周转金 ¥'+fmt(amount)
  case 'ad_fabric':return '补给 '+amount+' 卷面料'
  case 'ad_offline_double':return '额外领 ¥'+fmt(amount)
  case 'ad_vip_visit':return '邀约探店 +¥'+fmt(amount)
  default:return label
 }
}
function rewardWait(action){
 const budget=d?.adBudget,slot=budget?.slots[action]
 if(action==='skip_build'&&Object.values(s.floorMeta||{}).every(m=>m.readyAt-d.now<=60))return '施工即将完成，无需观看'
 if(d.adPending)return '有一笔视频奖励待确认'
 if(action==='ad_offline_double'&&(d.offlinePending?.eligibleMinutes??d.offlinePending?.minutes??0)<30)return '离店满 30 分钟可领加成'
 if(!slot||slot.enabled===false)return '暂未开放'
 if(slot.stageLocked)return '第 '+slot.minDay+' 天开放'
 if(!budget.globalLeft||!slot.left)return '今日次数已用完'
 if(!budget.cashLeft&&['ad_relief','ad_vip_visit','ad_daily_bonus','ad_offline_double'].includes(action))return '今日现金额度已用完'
 const seconds=Math.ceil(slot.readyAt-d.now)
 return seconds>0?'还需 '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):''
}
function adBtn(t,a,c='gold',showCount=true){
 if(!adAvailable())return ''
 const action=rewardAction[a.split(':')[0]],slot=d.adBudget?.slots?.[action]
 if(!slot||slot.enabled===false||slot.stageLocked)return ''
 const wait=rewardWait(action)
 const label=rewardLabel(action,t).replace(/（余 [0-9]+）/g,'')+(showCount?' · 余 '+Math.min(slot.left,d.adBudget.globalLeft):'')
 return '<button type="button" class="adBtn '+c+'" data-a="'+a+'" data-reward="'+action+'" '+(wait?'disabled':'')+'><span class="adTag">'+icon('video')+(adPreviewReady()?'试玩':'广告')+'</span><span>'+label+'</span><span>'+wait+'</span></button>'
}
setInterval(()=>{
 for(const el of document.querySelectorAll('button[data-reward]')){
  const wait=rewardWait(el.dataset.reward)
  el.disabled=!!wait||!adAvailable()
  if(el.lastElementChild.textContent!==wait)el.lastElementChild.textContent=wait
 }
},1000)
let watchingReward=false
async function adCommand(action,fields={}){
 const [res,data]=await shopRequest('/api',{action,...fields,expectedShopper:d.adSubject})
 if(!res.ok||data.error)throw Error(data.error||'奖励确认失败')
 return data
}
async function requestRewarded(action,ok,fallback,extra={}){
 if(watchingReward)return
 if(!adAvailable())return toast('视频暂不可用，可继续经营')
 const wait=rewardWait(action)
 if(wait)return toast(wait)
 if(!ok||d.activeInvite||d.work||s.ticket||s.cargo||s.repair||window.floor3d?.work?.active?.())return toast('请先完成手上的操作')
 const subject=d.adSubject
 let reservation=null,phase='reserve'
 const expectedCash=d.adBudget?.quotes?.[action]
 watchingReward=true
 window.sfx?.setPaused?.(true)
 shopEvent('ad_request',action)
 try{
  const data=await adCommand('reserve_ad',{rewardAction:action,...extra})
  reservation=data.adReservation
  if(expectedCash!=null&&action!=='ad_fabric'&&reservation.cash!==expectedCash&&!confirm('额度已更新，本次奖励 ¥'+fmt(reservation.cash)+'。是否开始观看？')){
   await adCommand('release_ad',{reservationId:reservation.id})
   return
  }
  phase='play'
  const title=reservation.cash?'本次奖励 ¥'+fmt(reservation.cash):action==='ad_flagship_trial'?'限时旗舰体验 · 终身一次':rewardLabel(action,action==='skip_build'?'完成本层施工':'缺码调货 1 件')
  const result=adPreviewReady()&&!window.rewardedConstruction?.available?.()
   ?await runPreviewAdModal(action,title,reservation.id)
   :await window.rewardedConstruction.request({action,kind:action,userId:subject,branch:d.at,reservationId:reservation.id,...extra})
  phase='result'
  if(subject!==d.adSubject)return
  if(result?.rewarded&&!result.receipt){
   toast('???????????????????????????????')
   return
  }
  if(!result?.rewarded){
   await adCommand('release_ad',{reservationId:reservation.id})
   shopEvent('ad_reject',action)
   toast(result?.cancelled?'已取消观看，次数和额度已释放':fallback)
  }else{
   shopEvent('ad_complete',action)
   // Retain the original command for reconnect retry. Never release an unknown settlement.
   const pending={reservationId:reservation.id,receipt:result.receipt,subject,action}
   sessionStorage.setItem('pendingAdSettlement',JSON.stringify(pending))
   const awarded=await adCommand('settle_ad',{reservationId:reservation.id,receipt:result.receipt})
   sessionStorage.removeItem('pendingAdSettlement')
   shopEvent('ad_reward',action)
   toast('视频奖励已到账')
  }
 }catch(err){
  if(reservation&&phase==='play'&&subject===d.adSubject){
   try{await adCommand('release_ad',{reservationId:reservation.id})}catch{}
  }
  toast(reservation?'结果待确认，请联网后在福利站核对；预留最多保留 5 分钟':err.message)
 }finally{
  watchingReward=false
  window.sfx?.setPaused?.(false)
  await sync(null,true)
 }
}
async function recoverAdReward(){
 try{
  const pending=JSON.parse(sessionStorage.getItem('pendingAdSettlement')||'null')
  if(!pending||pending.subject!==d.adSubject)return toast('本页没有待确认凭证，可返回观看页面核对或取消预留')
  const data=await adCommand('ad_reservation_status',{reservationId:pending.reservationId})
  const state=data.adReservation.state
  if(state==='reserved')await adCommand('settle_ad',{reservationId:pending.reservationId,receipt:pending.receipt})
  sessionStorage.removeItem('pendingAdSettlement')
  toast(state==='expired'||state==='released'?'预留已结束，未消耗次数和额度':'视频奖励已确认到账')
 }catch{toast('奖励仍待确认，请稍后重试')}
 await sync(null,true)
}

const BASE_COUNT=6
const names=['桃花短衫','青黛半裙','杏色旗袍','云纱长裙','墨竹风衣','月白汉裳']
const cost=[34,51,60,69,76,88],base=[68,88,118,142,168,208]
const supplierLvls=[2,2,3,2,3,4],supplierPrices=[90,90,180,120,160,220]
const roles=['收银','补货','裁剪','宣传','设计','整理','推销']
// Only enumerated diagnostics, opt-in per deployment. No identity, URL or exception text.
let diagnostics=false, sessionReported=false, firstOrderReported=false, errorSamples=0
function shopEvent(event,action,value){
 const tap=!!window.taptapBridge?.isTapHost?.()
 if(!diagnostics||window.singlePreview||(tap&&!window.taptapBridge.isPrivacyConsented()))return
 if(event==='client_error'&&errorSamples++>=3)return
 const path=event==='client_error'?'/api/client_error':'/api/events'
 fetch(path,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,
  headers:{'Content-Type':'application/json'},body:JSON.stringify({event,host:tap?'tap':'web',action,value})}).catch(()=>{})
 return true
}
const sessionSteps=new Set()
function reportOnce(name){
 if(!sessionSteps.has(name)&&shopEvent(name))sessionSteps.add(name)
}
let rewardClock=null
function updateRewardClock(){
 if(!rewardClock)return
 const now=performance.now()
 if(rewardClock.start!==null)rewardClock.elapsed+=now-rewardClock.start
 rewardClock.start=document.hidden?null:now
 if(rewardClock.elapsed>=600000&&!document.hidden){
  reportOnce('reward_active_10m')
  rewardClock=null
 }
}
function startDiagnostics(){
 if(!diagnostics||sessionReported||window.singlePreview)return
 if(window.taptapBridge?.isTapHost?.()&&!window.taptapBridge.isPrivacyConsented())return
 sessionReported=true
 shopEvent('session_start')
 setTimeout(()=>{
  if(document.hidden)return
  let start=performance.now(),frames=0
  function sample(){
   if(document.hidden)return
   const elapsed=performance.now()-start
   frames++
   if(elapsed<3000)requestAnimationFrame(sample)
   else shopEvent('fps_sample',undefined,Math.min(360,Math.round(1000*frames/elapsed)))
  }
  requestAnimationFrame(sample)
 },10000)
}
addEventListener('error',e=>shopEvent('client_error',undefined,e.error instanceof TypeError?1:0))
addEventListener('unhandledrejection',()=>shopEvent('client_error',undefined,2))
let d,s,g,busy=false,page='',timer,seen='',frame
const fmt=x=>x.toLocaleString('zh-CN')
const skuOf=a=>a[4]??(a[0]<3?a[0]:-1)
const slotCap=window.ShopDisplay.capacity
const capacity=i=>s.layout.reduce((sum,a)=>sum+(skuOf(a)===i?slotCap(a[0]):0),0)
const lineName=i=>i<BASE_COUNT?names[i]:'原创 · '+s.designs[i].name
window.inks=['#fff0ca','#e1a83e','#9c302d','#145a4c','#242834']
window.drawPrint=(ctx,ink,size)=>{
 if(!ink)return
 ctx.save()
 ctx.lineCap=ctx.lineJoin='round'
 for(const row of ink.split('.')){
 ctx.strokeStyle=window.inks[+row[0]]
 ctx.lineWidth=[.012,.026,.05][+row[1]]*size
 ctx.beginPath()
 for(let i=2;i<row.length;i+=4){
 const x=parseInt(row.slice(i,i+2),16)*size/255,y=parseInt(row.slice(i+2,i+4),16)*size/255
 if(i===2){ctx.moveTo(x,y);ctx.lineTo(x+.01,y)}else ctx.lineTo(x,y)
 }
 ctx.stroke()
 }
 ctx.restore()
}
window.editLabel=i=>{
 if(d.work||s.closed||carrying())return
 target='';floor3d.stop()
 frame=jobContext()
 const orig=i>=BASE_COUNT,unitCost=orig?30:cost[i],below=s.price[i]<unitCost
 const tag=s.designTags?.[i]
 const feedback='<small>作品 '+String(i-BASE_COUNT+1).padStart(2,'0')+' · 售出 '+(tag?.sales||0)+' 件 · 好评 '+(tag?.likes||0)+'<br>'+escHtml(tag?.comment||'等待第一位客人试穿')+'</small>'
 workPanel(orig?'原创吊牌':'商品吊牌','<div class="hangTagCard"><div class="tagEyelet"></div><div class="tagEditor">'+productIcon(s.designs[i]?.kind??i,s.designs[i]?.color)+'<div class="tagFields">'+(orig?feedback+'<label>款名<input maxlength="12" id="rename" value="'+s.designs[i].name+'"></label>':'<b>'+names[i]+'</b><small>'+['日常走量','日常走量','当季流行','当季流行','高定','高定'][i]+' · '+makers[i]+' · 进价 ¥'+cost[i]+'</small>')+
 '<div class="tagPriceRow"><button type="button" data-a="tagStep:-5">−5</button><button type="button" data-a="tagStep:-1">−1</button><label class="priceInput">¥<input type="number" step=".1" min="1" max="999" id="tagPrice" data-cost="'+unitCost+'" value="'+s.price[i]+'"></label><button type="button" data-a="tagStep:1">+1</button><button type="button" data-a="tagStep:5">+5</button></div><small id="costWarn" style="color:#b54233;font-weight:700">'+(below?'低于成本价（¥'+unitCost+'）· 本款将亏损利润':'')+'</small></div></div></div>'+btn('挂回吊牌','label'+i,'green wide','shirt'))
}
window.itemName=lineName
const catalog=()=>s.price.map((_,i)=>i).filter(i=>i>=BASE_COUNT||s.suppliers.includes(i))
const stockOptions=()=>catalog().map(i=>'<option value="'+i+'">'+lineName(i)+' · 库存 '+s.stock[i]+'</option>').join('')
const makers=['棉禾制衣','青黛织造','锦绣坊','云锦织社','竹影工坊','兰亭霓裳']
const fixtures=['黄铜衣架','胡桃木货柜','绿植盆栽','软垫长凳','中岛叠衣台','橱窗模特台','自助收银机','花间扭蛋机','艺术落地镜','花间打卡花墙','香氛茶歇吧台']
const fixtureLvls=[1,2,1,2,2,2,3,3,1,2,3],fixturePrices=[65,140,25,55,165,150,240,190,85,210,230]
const fixtureDesc=['可陈列 6 件','木质顶柜 · 可陈列 6 件','绿意装饰 · 舒缓顾客心情','休息长凳 · 延长排队耐心','中岛叠衣展示 · 可陈列 8 件','精品 3D 人台 · 提升顾客预算 +4','触屏快速结账 · 高峰自动分流','投币抽盲盒 · 顾客消费额外返现','全身复古铜镜 · 提升试衣氛围','玫瑰花墙与补光灯 · 打卡赚 ¥20 与人气','香氛茶歇吧台 · 奉茶安抚排队 +6 满意度']
Object.assign(paths,{
 pc:'M2 3h20v14H2zM12 17v4M7 21h10M5 13l4-4 3 2 6-5',
 map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17',
 wheel:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v3M12 19v3M2 12h3M19 12h3',
 hammer:'M3 4h14v7H3zM17 7h4v7H10v7',
 phone:'M7 2h10v20H7zM10 19h4M9 5h6',
 receipt:'M5 22V2h14v20l-4-3-3 3-3-3zM8 7h8M8 11h8M8 15h4',
 sign:'M4 3h16v18H4zM7 7h10M7 11h10M7 15h6',
 door:'M4 21V3h12v18M2 21h20M9 11h13m-4-4 4 4-4 4',
 star:'M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1Z',
 gift:'M3 10h18v11H3zM2 6h20v4H2zM12 6v15M7.5 6C5 6 5 2 8.5 3.5L12 6M16.5 6c2.5 0 2.5-4-1-2.5L12 6',
 qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3zM18 14h3v2h-3zM14 18h2v3h-2z',
 music:'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 camera:'M4 7h4l2-3h4l2 3h4v13H4ZM12 10a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
 tea:'M4 10h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4ZM16 11h2a2.5 2.5 0 0 1 0 5h-2M7 6c0-1.5 1-2 1-3M11 6c0-1.5 1-2 1-3',
 bulb:'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.8c.5.4.8 1 .9 1.7h5.2c.1-.7.4-1.3.9-1.7A6 6 0 0 0 12 3Z',
 crown:'M3 18h18l-1-10-4.5 4L12 6l-3.5 6L4 8Z'
})
const leftItems=()=>Object.values(s.trials).filter(t=>t.state==='left')
const crateSvg=n=>{
 const box1='<g><path d="M12 20l12-6 12 6v14l-12 6-12-6Z" fill="#d8a264" stroke="#6c4523" stroke-width="1.5"/><path d="M12 20l12 6 12-6M24 26v14" fill="none" stroke="#6c4523" stroke-width="1.4"/><path d="M17 17.5l12 6" stroke="#f7e2b2" stroke-width="3"/></g>'
 if(n===1)return '<svg class="crateArt" viewBox="0 0 48 48"><path d="M14 14h20l2 26H12Z" fill="#d9a56b" stroke="#6c4523" stroke-width="1.5"/><path d="M19 16v-4a5 5 0 0 1 10 0v4" fill="none" stroke="#8a5a32" stroke-width="2"/><rect x="18" y="23" width="12" height="6" rx="2" fill="#1d4d42"/></svg>'
 if(n===3)return '<svg class="crateArt" viewBox="0 0 48 48">'+box1+'</svg>'
 if(n===6)return '<svg class="crateArt" viewBox="0 0 48 48"><g transform="translate(-7,5) scale(.78)">'+box1+'</g><g transform="translate(11,5) scale(.78)">'+box1+'</g><g transform="translate(2,-8) scale(.78)">'+box1+'</g></svg>'
 return '<svg class="crateArt" viewBox="0 0 48 48"><g transform="translate(-9,9) scale(.68)">'+box1+'</g><g transform="translate(9,9) scale(.68)">'+box1+'</g><g transform="translate(0,0) scale(.68)">'+box1+'</g><g transform="translate(0,-10) scale(.68)">'+box1+'</g><circle cx="37" cy="11" r="6" fill="#e8b853" stroke="#7d5318" stroke-width="1.3"/></svg>'
}
const lockIcon='<svg class="lockSvg" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="#d4a455" stroke="#6b4b1e" stroke-width="1.6"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="#6b4b1e" stroke-width="2"/><circle cx="12" cy="16" r="1.6" fill="#4f3311"/></svg>'
const NPC_PORTRAIT_FILES=['cast_user_custom_04','cast_cust_qipao_lady','cast_user_custom_05','cast_user_custom_06','cast_user_custom_04','cast_user_custom_05','cast_cust_qipao_lady']
const COMM_PORTRAIT_FILES=['cast_cust_qipao_lady','cast_user_custom_02','cast_kid_girl','cast_user_custom_06','cast_user_custom_04','cast_user_custom_03']
const npcPortrait=(ch,castFile='')=>{
 const file=castFile||NPC_PORTRAIT_FILES[ch%NPC_PORTRAIT_FILES.length]||'cast_user_custom_04'
 return '<img class="npcArt" alt="" src="/portraits/'+file+'.webp">'
}
const STAFF_ROLE_PORTRAITS={
 cashier:'cast_user_custom_04',
 merchandiser:'cast_user_custom_05',
 stylist:'cast_staff_stylist',
 tailor:'cast_staff_tailor',
 promoter:'cast_staff_promoter',
 barista:'cast_staff_barista',
}
const STAFF_ROLE_CAST_ID={
 cashier:'user_custom_04',
 merchandiser:'user_custom_05',
 stylist:'staff_stylist',
 tailor:'staff_tailor',
 promoter:'staff_promoter',
 barista:'staff_barista',
}
const staffPortrait=(roleId,cls='',name='')=>{
 const file=STAFF_ROLE_PORTRAITS[roleId]||(['陆景明','周屿白','程慕远','江砚辞','温知行'].includes(name)?'cast_user_custom_05':'cast_user_custom_04')
 return '<img class="staffPortrait '+cls+'" alt="" src="/portraits/'+file+'.webp">'
}
const sizeStockHtml=i=>{
 const total=s.shelf?.[i]||0,sz=s.sizes?.[i]
 const map=sz?sz:{S:Math.floor(total/3),M:Math.ceil(total/3),L:Math.max(0,total-Math.floor(total/3)-Math.ceil(total/3))}
 return '<div class="sizePills">'+['S','M','L'].map(k=>'<span class="sizePill'+((map[k]||0)===0?' out':'')+'">'+k+' '+(map[k]||0)+'</span>').join('')+'</div>'
}
const rewardIcon=kind=>{
 if(kind==='coin')return '<svg class="rwSvg" viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="#f3c862" stroke="#8c5c19" stroke-width="2"/><circle cx="20" cy="20" r="11.5" fill="none" stroke="#fff3c4" stroke-width="1.5"/><path d="M20 12l5 8-5 8-5-8Z" fill="#fff6d4"/></svg>'
 if(kind==='upgrade')return '<svg class="rwSvg" viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="#1e594a" stroke="#f2ca70" stroke-width="2"/><path d="M20 8l3.5 7.2 8 1.2-5.8 5.6 1.4 8L20 26.2 12.9 30l1.4-8-5.8-5.6 8-1.2Z" fill="#ffd977"/></svg>'
 return '<svg class="rwSvg" viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="#d76b5a" stroke="#fff1cc" stroke-width="2"/><path d="M20 29s-9-5.6-9-11.5a5 5 0 0 1 9-3 5 5 0 0 1 9 3C29 23.4 20 29 20 29Z" fill="#fff6df"/></svg>'
}
const STORY_ARCS=[
 {id:0,title:'第一章 · 第一位挑剔顾客',npc:'苏掌柜',quote:'物业想收回梧桐老洋房改租连锁，苏掌柜替你签下重振招牌之约——林婉清赶着去画展，腰身却松了半寸，让她先试现货还是替她收一针？',rewardCash:120,rewardSat:5,reward:'¥120 · 品牌好评 +2 · 满意度 +5',
  conflict:'守住老洋房的第一步：凭手艺留住第一位挑剔贵宾林婉清。',
  heirloomCode:'JWL08',heirloomName:'冰种翡翠手镯',
  grandmaNote:'外婆手札：“一针一线守得住，这座梧桐老洋房就守得住。”',
  nextHook:'林婉清已记住你的手艺，明晚画廊酒会她会替你引荐《春日街美学》主编顾清韵。',
  cast:{src:'/portraits/staff_female_welcome.webp',name:'苏掌柜',role:'春日街老裁缝 · 开业引路人'},
  dilemma:{prompt:'距开幕还有十分钟。林婉清捏起腰边问：“这样见策展人，合适吗？”',
   a:{title:'收紧腰线，手缝暗针',sub:'她愿意多等五分钟',tag:'口碑优先',reply:'林婉清：“连针脚都看不见。明天，我带位挑剔的朋友来。”'},
   b:{title:'换一件合身的现货',sub:'让她赶上开幕致辞',tag:'现金优先',reply:'林婉清：“正好赶上。明天给我留一件，我替同事来试。”'}},
  encounter:['苏掌柜','物业想收回老洋房改租连锁，咱们先用林婉清这一单打响头炮！先结账，再去改衣台看看。','裁剪','这件衣服还差一道收边，来帮帮我吧。'],
  steps:()=>[
   {text:'完成开店布置',ok:s.setup,icon:'shop',action:'setup'},
   {text:'收银成交 1 笔',ok:s.sold>=1||s.ledgerSold?.some(n=>n>0),icon:'cash',action:'收银'},
   {text:'改衣 1 单或获得 1 次好评',ok:s.cut>=1||s.reviews>=1,icon:'cut',action:'裁剪'}
  ]},
 {id:1,title:'第二章 · 橱窗风尚',npc:'林婉清',quote:'画廊的朋友们都在打听你家橱窗！去左墙图册再签一家工坊，把主打款挂到门外海报，迎下春日街第一波关注。',rewardCash:200,rewardSat:8,reward:'¥200 · 品牌好评 +2 · 满意度 +8',
  conflict:'神秘黑袍鉴赏家「墨兰」递来黑金请柬，已开始留意本店橱窗。',
  heirloomCode:'JWL02',heirloomName:'海水珍珠项链',
  grandmaNote:'外婆手札：“珍珠靠柔光衬衣领，橱窗有呼吸感，路人才肯停步。”',
  nextHook:'墨兰黑金请柬送达：她已开启随机暗访（不立即到店，仅她本人到店成交时心理预算与「神秘鉴赏」各 +¥45），期待在第三章看到你亲手设计的首款原创成衣。',
  cast:{src:'/portraits/cust_qipao_browse.webp',name:'林婉清',role:'新中式高定贵宾 · 艺术收藏家'},
  dilemma:{prompt:'林婉清明晚画廊酒会急需收半寸真丝旗袍腰线，但晚高峰收银台正在排队。',
   a:{title:'接下加急改衣',sub:'优先兑现 VIP 承诺 · 赢得策展圈口碑',tag:'高定口碑',reply:'林婉清：“太贴心了！周末我一定带画廊的朋友们来选春装。”'},
   b:{title:'推荐现货丝绒披肩',sub:'不占裁缝工位 · 稳保门市排队',tag:'稳保效率',reply:'林婉清：“这条披肩很衬肤色，旗袍我下周再约时间来改。”'}},
  encounter:['林婉清','想让街坊和鉴赏家记住这里？先再签一家新工坊吧。','商城','签好工坊，把新款挂到门外海报上吧。'],
  steps:()=>[
   {text:'店铺达 Lv.2',ok:s.level>=2,icon:'star',action:'task:level:2'},
   {text:'签约 2 家工坊',ok:s.suppliers.length>=2,icon:'bag',action:'task:ch2_supplier'},
   {text:'挂海报或宣传',ok:!!s.poster||s.posted,icon:'sign',action:'poster'}
  ]},
 {id:2,title:'第三章 · 霓裳工坊',npc:'程慕远',quote:'墨兰已在随机暗访，她最想看你亲手设计的首款原创成衣！在右侧设计台出样，再持衣推销或添置新设施。',rewardCash:320,rewardSat:5,reward:'¥320 · 品牌好评 +2 · 满意度 +5',
  conflict:'用首款原创成衣接下墨兰的暗访考题，立住设计师招牌。',
  heirloomCode:'JWL12',heirloomName:'点翠步摇发簪',
  grandmaNote:'外婆手札：“老工艺不是供在柜里的标本，做进新衣里才算活过来。”',
  nextHook:'首款原创获墨兰认可（随机暗访持续生效，仅她本人订单享「神秘鉴赏」+¥45）；顾清韵已留意到你，下一章冲刺盛名满街！',
  cast:{src:'/portraits/staff_male_ready.webp',name:'程慕远',role:'织造工坊主理人 · 面料顾问'},
  dilemma:{prompt:'原创设计台首款成衣出样，工坊问你要走限量小批还是大众走量？',
   a:{title:'限量重工真丝',sub:'单件高溢价 · 塑造设计师名片',tag:'高定路线',reply:'程慕远：“重工暗纹在自然光下最有记忆点，适合放在主橱窗。”'},
   b:{title:'精梳棉百搭走量',sub:'复购率高 · 快速铺满货架',tag:'走量稳盘',reply:'程慕远：“百搭基础款周转快，新店初期能把货架稳稳托住。”'}},
  encounter:['程慕远','墨兰想看你亲手设计的首款原创，橱窗里还缺这件压轴衣裳。','设计','画好第一款原创，再持衣推销或添置设施试试。'],
  steps:()=>[
   {text:'原创设计 1 款',ok:s.designs.length>BASE_COUNT,icon:'shirt',action:'设计'},
   {text:'持衣推销或摆设施',ok:s.pitchCount>=1||s.layout.some(a=>[6,7,8,9,11,12].includes(a[0])),icon:'call',action:'task:ch3_pitch'}
  ]},
 {id:3,title:'第四章 · 盛名满街',npc:'顾清韵',quote:'客流越来越旺啦！在图册购入自助收银机、扭蛋机、花墙或茶歇台摆进店里，把满意度稳在 85% 以上！',rewardCash:480,rewardSat:5,reward:'¥480 · 品牌好评 +2 · 满意度 +5',
  conflict:'',heirloomCode:null,heirloomName:'',grandmaNote:'',
  nextHook:'街区口碑稳住后，下一步冲刺 156㎡ 华堂与 ¥1,200 营收，迈向百年衣阁！',
  cast:{src:'/portraits/cust_commute_browse.webp',name:'顾清韵',role:'建筑杂志主编 · 春日街会长'},
  dilemma:{prompt:'顾清韵想在店里拍摄一期《春日街美学》杂志专题，但需要腾出半小时安静陈列。',
   a:{title:'开放午后专场拍摄',sub:'借杂志曝光提升品牌格调',tag:'品牌声望',reply:'顾清韵：“谢谢配合，下期专栏我会重点写你们家的试衣间光影。”'},
   b:{title:'邀请融入真实营业画面',sub:'不中断接待 · 展现热闹烟火气',tag:'实景运营',reply:'顾清韵：“真实的客人试衣镜头反而更有生命力，就这么拍！”'}},
  encounter:['顾清韵','街坊都来了，看看店里的招待还缺什么。','service_desk','客人等得久了，送杯茶会让他们开心些。'],
  steps:()=>[
   {text:'店铺达 Lv.3',ok:s.level>=3,icon:'star',action:'task:level:3'},
   {text:'满意度 ≥ 85%',ok:s.satisfaction>=85,icon:'sun',action:'task:ch4_sat'},
   {text:'摆放自助机、扭蛋机、花墙或茶歇台',ok:s.layout.some(a=>[8,9,11,12].includes(a[0])),icon:'gift',action:'task:ch4_fixture'}
  ]},
 {id:4,title:'第五章 · 百年衣阁',npc:'苏掌柜',quote:'扩建华堂或开启分店，累计营业额达 ¥1,200，荣登春日街百年名店！',rewardCash:888,rewardSat:100,reward:'¥888 · 品牌好评 +2 · 满意度 100%',
  conflict:'',heirloomCode:null,heirloomName:'',grandmaNote:'',
  nextHook:'百年衣阁站稳一楼，程慕远已备好 2F 立体展厅与首场主题大秀蓝图！',
  cast:{src:'/portraits/staff_female_welcome.webp',name:'苏掌柜',role:'百年衣阁见证人'},
  dilemma:{prompt:'店铺口碑传开，手里有了一笔余钱，你打算先投向空间还是人手？',
   a:{title:'先扩 156㎡ 华堂',sub:'拉高陈列容量与客单空间',tag:'空间先行',reply:'苏掌柜：“门面宽敞了，大件风衣和礼服才能真正撑出气场。”'},
   b:{title:'先培优核心班底',sub:'提升收银理货自动化效率',tag:'团队先行',reply:'苏掌柜：“有靠谱的掌柜班底坐镇，后面开分店才不手忙脚乱。”'}},
  encounter:['苏掌柜','这家店越来越热闹了，准备扩店吧！','收银','扩好店，累计营业额达到 ¥1,200 就能挂金匾了。'],
  steps:()=>[
   {text:'店铺达 Lv.4',ok:s.level>=4,icon:'star',action:'task:level:4'},
   {text:'扩建或开设分店',ok:s.expanded||d.count>=2,icon:'door',action:'task:ch5_expand'},
   {text:'累计营收 ¥1,200',ok:s.totalSales>=1200,icon:'coin',action:'收银'}
  ]},
 {id:5,title:'第六章 · 立体华厦',npc:'程慕远',quote:'生意红火！扩建第二层展厅、举办一场主题活动，并接下一项 VIP 委托赢得高额赏金吧！',rewardCash:680,rewardSat:6,reward:'¥680 · 品牌好评 +2 · 满意度 +6',
  conflict:'',heirloomCode:null,heirloomName:'',grandmaNote:'',
  nextHook:'立体华厦与走秀落成，最后一程开设连锁分店，兑现老洋房的重振招牌之约！',
  cast:{src:'/portraits/staff_male_ready.webp',name:'程慕远',role:'旗舰空间建筑顾问'},
  dilemma:{prompt:'B1 地下秀场落成，首场大秀你要主推哪一种调性？',
   a:{title:'新中式非遗雅集',sub:'强化香云纱与盘扣工艺辨识度',tag:'东方高定',reply:'程慕远：“琉璃暖灯配提花真丝，这场秀肯定会成为春日街名片。”'},
   b:{title:'法式通勤胶囊秀',sub:'贴近高频复购与日常穿搭',tag:'实穿风尚',reply:'程慕远：“即看即买的实穿系列转化最快，台下就能直接试穿下单。”'}},
  encounter:['程慕远','展厅已经小有名气，试着扩建二层、壮大团队并举办一场主题活动吧！','fashion_show','去活动面板策划一场走秀或主题宣传，全街都会来看！'],
  steps:()=>[
   {text:'扩建至 2 层以上',ok:(s.floors||1)>=2,icon:'door',action:'task:ch6_floors'},
   {text:'举办 1 场主题活动/走秀',ok:(s.showCount||0)>=1,icon:'crown',action:'fashion_show'},
   {text:'完成 1 项 VIP 委托',ok:(s.commissions?.length||0)>=1,icon:'gift',action:'commissions'}
  ]},
 {id:6,title:'第七章 · 连锁盛世',npc:'林婉清',quote:'最后一步！开设连锁分店、完成 2 项 VIP 委托，累计营业额冲刺 ¥6,000，缔造时尚帝国！',rewardCash:1288,rewardSat:100,reward:'¥1,288 · 品牌好评 +2 · 满意度 100%',
  conflict:'',heirloomCode:null,heirloomName:'',grandmaNote:'',
  nextHook:'金匾高悬，梧桐老洋房的重振招牌之约圆满守住！现在可继续自由扩建 8 层大楼与全城分店。',
  cast:{src:'/portraits/cust_qipao_browse.webp',name:'林婉清',role:'春日街时尚盛典评审'},
  dilemma:{prompt:'两家连锁分店同步开业，商业街盛典邀你确立《人靠衣装》的长期定位。',
   a:{title:'一城一格买手馆',sub:'每间分店保留独立美学主题',tag:'精品连锁',reply:'林婉清：“每家分店都像一座小展厅，这才是真正的百年衣阁气度。”'},
   b:{title:'标准旗舰全品类',sub:'男女童配饰珠宝一站式配齐',tag:'规模旗舰',reply:'林婉清：“全家庭都能在这里挑到合身衣裳，你的品牌已经站稳了。”'}},
  encounter:['林婉清','最后一程：开设分店、接下 VIP 委托，向 ¥6,000 连锁盛世冲刺！','commissions','左墙委托板和地图里都有高额 VIP 委托，完成后赏金丰厚。'],
  steps:()=>[
   {text:'开设 1 间连锁分店',ok:(d.count||1)>=2,icon:'shop',action:'分店'},
   {text:'完成 2 项 VIP 委托',ok:(s.commissions?.length||0)>=2,icon:'gift',action:'commissions'},
   {text:'累计营收 ¥6,000',ok:s.totalSales>=6000,icon:'coin',action:'收银'}
  ]}
]
const storiesData=STORY_ARCS
const STORY_CAST=STORY_ARCS.map(arc=>arc.cast)
const STORY_DILEMMAS=STORY_ARCS.map(arc=>arc.dilemma)
window.STORY_ARCS=STORY_ARCS
function routeEffect(idx,side){
 if(idx===2||idx===5)return side==='a'?'原创每单 +¥'+(idx===2?6:4):'复产 +1 件'
 return side==='b'?'常规客流间隔 −0.2 秒':idx===1?'熟客预算 +¥8':'顾客预算 +¥3'
}
function columnNote(){
 return s.columnDay?'第 '+s.columnDay+' 天登上《春日街美学》· 品牌好评 +1':
 (s.day<=3?'顾清韵初审 · 第 '+s.day+' 天':'顾清韵复审')+' · 售出一件，改衣或获好评，打烊满意度达 80 即可登刊。未通过顺延。'
}
function shopNotes(){
 const choices=Object.values(s.storyChoices||{}),score=choices.reduce((n,v)=>n+(v==='a'?1:-1),0)
 const badge=!choices.length?'路线未定':score>0?'高定口碑':score<0?'走量周转':'兼顾两路'
 const receipt=s.saleDetail
 return '<div class="cleanCard"><div class="row"><b>'+badge+' · 已定 '+choices.length+' 章</b>'+castLink(2)+'</div><small>'+columnNote()+'</small>'+
 (receipt?'<small>最近成交 · '+saleText(receipt)+'</small>':'')+'</div>'
}
function saleText(t){
 return ['货款 ¥'+fmt(t.subtotal),...Object.entries(t.extras).map(([k,v])=>k+' +¥'+fmt(v)),'实收 ¥'+fmt(t.total)].join(' · ')
}
function storyChoiceKey(idx){return 'boutique.dilemma.v1.'+[invite,d?.at||0].join('.')+'.'+idx}
function getStoryChoice(idx){
 if(s.storyChoices?.[idx])return s.storyChoices[idx]
 try{const v=localStorage.getItem(storyChoiceKey(idx));return v==='a'||v==='b'?v:''}catch{return ''}
}
function setStoryChoice(idx,side){try{localStorage.setItem(storyChoiceKey(idx),side)}catch{}}
function storyAvatarHtml(idx,cls='sgAvatar'){
 const c=STORY_CAST[idx%STORY_CAST.length]||STORY_CAST[0]
 return '<img class="'+cls+'" src="'+c.src+'" alt="'+escHtml(c.name)+'" loading="eager" decoding="sync">'
}
const commissionReadyLocal=cid=>cid===0?(((s.sold>=1||s.ledgerSold?.some(n=>n>0))&&(s.extUnlocked||[]).some(k=>k<51))||(s.ch1?.result==='success')):cid===1?((s.floors||1)>=2||(s.extUnlocked||[]).some(k=>k>=51&&k<100)):cid===2?((s.owned.reduce((a,b)=>a+b,0)+Object.values(s.extOwned||{}).reduce((a,b)=>a+b,0))>=6||(s.extUnlocked||[]).some(k=>k>=100)):cid===3?(!!s.decorChanged||s.theme!==0||s.lightMode!==0):cid===4?(s.staff||[]).some(st=>st.level>=2||st.xp>0):(s.showCount||0)>=1
const readyCommissions=()=>(window.BOUTIQUE_DATA?.COMMISSIONS||[]).filter(c=>!(s.commissions||[]).includes(c.id)&&commissionReadyLocal(c.id)).length
const storyReadyLocal=idx=>storiesData[idx].steps().every(st=>st.ok)
const activeStoryIdx=()=>storiesData.findIndex((_,i)=>!s.stories.includes(i))
const readyStoryIdx=()=>storiesData.findIndex((_,i)=>!s.stories.includes(i)&&storyReadyLocal(i))
const pendingStories=()=>storiesData.filter((_,i)=>!s.stories.includes(i)&&storyReadyLocal(i)).length
let guideCollapsed=true,celebrateDismissed=-1,lastGuideChapter=-1
const moodFace=v=>v>=75?'口碑极佳':v>=45?'口碑良好':'口碑偏低'
let mapTaskKey='收银'
const MAP_TASKS=[
 ['收银','给顾客结账','前往收银台'],
 ['裁剪','修改衣服','前往改衣台'],
 ['电脑','采购补货','打开店务电脑'],
 ['service_desk','接待售后','前往服务台'],
 ['设计','设计新款','前往设计台']
]
function floorMap(){
 const pin=(a,name,img,x,y,cls='')=>{
  const isTarget=!s.closed&&!carrying()&&!(d.activeInvite||d.work)&&a===mapTaskKey
  return '<button class="mapPin '+cls+(isTarget?' mapTargetPin':'')+'" data-a="'+a+'" style="left:'+x+'%;top:'+y+'%">'+icon(img)+'<span>'+name+'</span></button>'
 }
 const actJob=d.activeInvite||d.work
 let nodes=s.closed?'':
  pin('裁剪','改衣','cut',12,22)+pin('收银','收银','cash',37,25)+pin('电脑','电脑','pc',57,17)+pin('service_desk','服务台','tea',71,22)+pin('整理','试衣'+(leftItems().length?'·'+leftItems().length:''),'shirt',86,21)+
  pin('补货','后场收货','box',12,42)+pin('设计','设计','shirt',74,78)
 if(!s.closed&&!carrying()&&!actJob){
  nodes+=pin('推销','推销','call',51,54)
  if(s.layout.some(a=>a[0]===8))nodes+=pin('self_checkout','自助','cash',29,53)
 }
 if(carrying())nodes=pin('rack','去挂衣','shirt',51,42)+pin('退箱','退箱','box',19,77)
 if(d.activeInvite&&!carrying())nodes=pin(d.activeInvite.service,d.activeInvite.service,'bag',50,45)+pin('联机','协店详情','people',28,22,'propPin')+pin('leaveInvite:'+d.activeInvite.id,'返回本店','door',72,22,'propPin')
 else if(d.work&&!carrying())nodes=pin(d.work.role,d.work.role,'bag',50,45)+pin('联机','协店','phone',28,22,'propPin')+pin('leave','离岗','door',72,22,'propPin')
 const showTasks=!s.closed&&!carrying()&&!actJob
 const curTask=MAP_TASKS.find(t=>t[0]===mapTaskKey)||MAP_TASKS[0]
 const taskRail=showTasks?'<div class="mapTaskRail" role="group" aria-label="按任务找工位">'+
  MAP_TASKS.map(([k,lbl])=>'<button type="button" class="mapTaskBtn'+(k===curTask[0]?' active':'')+'" data-a="mapTask:'+k+'">'+lbl+'</button>').join('')+
  '<button type="button" class="mapTaskGo" data-a="'+curTask[0]+'">'+curTask[2]+' →</button></div>':''
 const mapBody='<div class="floorMap"><div id="miniStore"></div>'+nodes+'</div>'
 return '<div class="'+(showTasks?'mapTaskLayout':'mapSoloLayout')+'">'+taskRail+mapBody+'</div>'+
 '<div class="row dayBar mapFooter"><div class="dayOps">'+(s.closed?btn('开门','open','green','shop'):!actJob?(!s.peak?btn('高峰','rush','','call'):'')+btn('宣传','宣传','','call')+btn('打烊','关店','green','receipt'):'')+
 '<button type="button" class="mapMoreBtn" data-a="openOpsFromMap">更多店务 ›</button></div>'+
 '<b class="mapStatusMeta"><span>'+moodFace(s.satisfaction)+' '+s.satisfaction+'%</span><span>'+icon('coin')+fmt(d.cash)+'</span></b></div>'
}
let floorPanelSec='build',storySubTab='chapter',perkSubTab='flagship'
let nextDelivery=false,pcSku=0,pcDept=-1,extSku=6,pcWsFilter='',floorBuildTab='upper',floorStylePick='f_men_british',floorB1Pick='b1_runway',floorTplPick='T01',floorTargetZone='omni',floorLockConfirm=false,sellBranchIdx=null,sellBranchConfirm=false
const itemShapes={
 stick:'<path d="M8 41L29 13l5 5Z"/><path d="M30 15Q19 3 33 8Q40 0 40 12Q49 22 34 18Z"/><circle cx="35" cy="13" r="3" fill="#fff0b9"/><path d="M39 18v13"/><circle cx="39" cy="32" r="3"/>',
 bow:'<path d="M21 20L6 12Q2 24 6 36L21 28H27L42 36Q46 24 42 12L27 20Z"/><rect x="20" y="18" width="8" height="12" rx="3"/><path class="trim" d="M12 22l7 2-7 2M36 22l-7 2 7 2"/>',
 boxers:'<path d="M9 12H39L42 35H26L24 27L22 35H6Z"/><path class="trim" d="M9 17H39M21 17V23Q24 27 27 23V17"/>',
 hoodDress:'<path d="M16 12Q24 -5 32 12L38 15L45 31L39 34L33 23L37 42H11L15 23L9 34L3 31L10 15Z"/><path class="trim" d="M16 12L24 18L32 12M21 16V24M27 16V24M19 29H29L32 36H16Z"/>',
 heel:'<path d="M7 33c7 0 11-4 14-12l3-8 4 1c1 6 5 11 11 13l3 2v4H26l-3-7-5 7H7v-4Z"/><path class="trim" d="M23 26v11M9 36h11M27 33h14"/>',
 boot:'<path d="M15 8h13l1 15 11 4c2 1 3 3 3 5v5H12V24l3-16Z"/><path class="trim" d="M15 14h13M15 20h13M12 34h31M25 25l4 2"/>',
 shoe:'<path d="M6 31c0-5 3-11 7-13l5 5c4 2 8 1 12-2l6 4c4 1 6 4 6 7v4H6v-5Z"/><path class="trim" d="M6 34h36M18 23l4 3M22 21l4 3M11 31h24"/>',
 glasses:'<path d="M4 21h17v6a7 7 0 0 1-14 0v-6Zm23 0h17v6a7 7 0 0 1-14 0v-6Z"/><path class="trim" d="M4 21h40M21 24h6M8 24l4 4M31 24l4 4"/>',
 backpack:'<rect x="11" y="13" width="26" height="28" rx="7"/><path class="trim" d="M18 13v-3a6 6 0 0 1 12 0v3M16 25h16v10H16zM16 21h16"/>',
 crossbody:'<rect x="10" y="21" width="28" height="19" rx="5"/><path class="trim" d="M13 21C15 8 33 8 35 21M10 27l14 5 14-5M22 30h4v4h-4z"/>',
 handbag:'<path d="M10 18h28l3 22H7l3-22Z"/><path class="trim" d="M17 18v-5a7 7 0 0 1 14 0v5M12 24h24M21 24v4h6v-4"/>',
 cap:'<path d="M8 29a15 15 0 0 1 30 0l7 3v3H7v-6Z"/><path class="trim" d="M8 29h30M23 14v15M15 17l8 12"/>',
 hat:'<ellipse cx="24" cy="31" rx="20" ry="6"/><path d="M13 30c1-11 4-16 11-16s10 5 11 16Z"/><path class="trim" d="M13 27h22M8 31q16 5 32 0"/>',
 jeans:'<path d="M12 7h24l2 35h-11l-3-21-3 21H10L12 7Z"/><path class="trim" d="M12 12h24M24 7v12M13 16q4 1 5-4M35 16q-4 1-5-4M14 27h6M28 27h6"/>',
 cargo:'<path d="M11 7h26l2 35h-11l-4-20-4 20H9L11 7Z"/><path class="trim" d="M11 12h26M24 7v11M9 21h7v8H9zM32 21h7v8h-7z"/>',
 shorts:'<path d="M11 10h26l3 21h-13l-3-9-3 9H8l3-21Z"/><path class="trim" d="M11 15h26M24 10v10M13 26h7M28 26h7"/>',
 overalls:'<path d="M14 7h4v9h12V7h4v12l3 23H26l-2-15-2 15H11l3-23V7Z"/><path class="trim" d="M14 19h20M19 16h10v6H19zM16 13h2M30 13h2"/>',
 pants:'<path d="M13 7h22l2 35H26l-2-22-2 22H11L13 7Z"/><path class="trim" d="M13 11h22M24 7v11M18 14v24M30 14v24"/>',
 skirt:'<path d="M14 10h20l8 29q-18 6-36 0l8-29Z"/><path class="trim" d="M14 15h20M19 15l-4 25M24 15v26M29 15l4 25"/>',
 qipao:'<path d="M19 6h10l1 4 9 4 3 9-8 2-3-6 4 23H13l4-23-3 6-8-2 3-9 9-4Z"/><path class="trim" d="M18 10l11 8v23M23 20h9M23 24h9M31 33v9"/>',
 gown:'<path d="M17 7h14l2 10 10 24q-19 5-38 0l10-24 2-10Z"/><path class="trim" d="M16 19h16M19 19l-5 22M29 19l5 22M12 37q12 4 24 0"/>',
 dress:'<path d="M16 8h16l5 8-5 4 5 19q-13 5-26 0l5-19-5-4 5-8Z"/><path class="trim" d="M16 21h16M20 8q4 6 8 0M24 21v18"/>',
 hanfu:'<path d="M15 8h18l11 10-5 9-6-4 4 19H11l4-19-6 4-5-9Z"/><path class="trim" d="M16 9l14 14M32 9L21 19M14 25h20M24 25v14"/>',
 hoodie:'<path d="M16 11a8 8 0 0 1 16 0l11 7-4 9-5-3v17H14V24l-5 3-4-9 11-7Z"/><path class="trim" d="M18 11q6 7 12 0M22 15v7M26 15v7M17 29h14v7H17z"/>',
 shirt:'<path d="M15 8h18l11 8-5 9-5-3v19H14V22l-5 3-5-9 11-8Z"/><path class="trim" d="M18 8l6 7 6-7M24 15v26M24 20h1M24 26h1M24 32h1M28 21h5v5h-5z"/>',
 polo:'<path d="M16 9h16l10 7-4 8-5-2v19H15V22l-5 2-4-8 10-7Z"/><path class="trim" d="M18 9l6 6 6-6M24 15v8M15 37h18"/>',
 sweater:'<path d="M15 10h18l11 8-4 9-6-3v17H14V24l-6 3-4-9 11-8Z"/><path class="trim" d="M18 10q6 4 12 0M14 36h20M17 18h14M17 24h14M17 30h14"/>',
 tank:'<path d="M15 9h4v9q5 4 10 0V9h4v32H15V9Z"/><path class="trim" d="M15 18q9 5 18 0M15 36h18"/>',
 vest:'<path d="M14 9h6l4 10 4-10h6v31l-10-4-10 4V9Z"/><path class="trim" d="M24 19v17M17 28h5M26 28h5"/>',
 tee:'<path d="M15 10L6 15 3 25l8 4 3-5v17h20V24l3 5 8-4-3-10-9-5q-9 7-18 0Z"/><path class="trim" d="M16 11q8 8 16 0M14 37h20"/>',
 blazer:'<path d="M14 8h20l9 8-4 9-5-3v19H14V22l-5 3-4-9 9-8Z"/><path class="trim" d="M18 8l6 13 6-13M24 21v20M17 29h6M27 29h6"/>',
 coat:'<path d="M14 7h20l9 8-4 8-4-2 2 21H11l2-21-4 2-4-8 9-8Z"/><path class="trim" d="M18 7l6 11 6-11M13 24h22M20 19v22M28 19v22"/>',
 puffer:'<path d="M15 8h18l10 8-3 10-6-2v17H14V24l-6 2-3-10 10-8Z"/><path class="trim" d="M24 8v33M14 16h20M14 23h20M14 30h20M14 36h20"/>',
 jacket:'<path d="M15 9h18l10 7-4 9-5-2v18H14V23l-5 2-4-9 10-7Z"/><path class="trim" d="M24 9v32M14 36h20M17 25h4M27 25h4"/>',
 jumpsuit:'<path d="M16 7h16l5 8-4 4-1 5 3 18H26l-2-14-2 14h-9l3-18-1-5-4-4 5-8Z"/><path class="trim" d="M15 22h18M24 7v15"/>',
 suit:'<path d="M8 9h14l4 5-3 6-2-2v12H9V18l-2 2-3-6 4-5Zm19 10h14l1 23h-6l-1-13-1 13h-6l-1-23Z"/><path class="trim" d="M12 9l3 7 3-7M27 23h14"/>',
 underwear:'<path d="M10 16h28l-2 10-12 11-12-11-2-10Z"/><path class="trim" d="M10 20h28M24 20v16"/>',
 pajama:'<path d="M14 8h20l8 7-4 8-4-2v19H14V21l-4 2-4-8 8-7Z"/><path class="trim" d="M18 8l6 7 6-7M24 15v25M17 24h5v5h-5zM14 35h20"/>',
 scarf:'<path d="M14 11h20a4 4 0 0 1 0 8H28v21h-8V19h-6a4 4 0 0 1 0-8Z"/><path class="trim" d="M14 15h20M20 35h8M22 39v4M26 39v4"/>',
 belt:'<rect x="6" y="19" width="36" height="10" rx="5"/><rect x="17" y="16" width="12" height="16" rx="2" fill="#d9a653"/><path class="trim" d="M19 24h8M33 24h1M37 24h1"/>',
 tie:'<path d="M20 7h8l-2 7 5 20-7 8-7-8 5-20-2-7Z"/><path class="trim" d="M20 14h8M19 24l10-4M18 31l12-5"/>',
 socks:'<path d="M15 7h11v18l10 6a5 5 0 0 1-5 9l-14-8a4 4 0 0 1-2-4V7Z"/><path class="trim" d="M15 12h11M15 16h11M29 31l4 7"/>',
 gloves:'<path d="M14 25V12a2.5 2.5 0 0 1 5 0v8V9a2.5 2.5 0 0 1 5 0v11V10a2.5 2.5 0 0 1 5 0v10v-6a2.5 2.5 0 0 1 5 0v16c0 6-4 11-10 11h-3c-5 0-9-4-11-9l-3-7a2.5 2.5 0 0 1 4-2l3 4Z"/><path class="trim" d="M15 35h18"/>',
 hairpin:'<path d="M9 32a15 15 0 0 1 30 0h-5a10 10 0 0 0-20 0H9Z"/><circle cx="24" cy="14" r="4" fill="#fff2d6"/><path class="trim" d="M16 18l3 2M32 18l-3 2"/>',
 umbrella:'<path d="M6 25a18 18 0 0 1 36 0H6Z"/><path class="trim" d="M24 7v30a4 4 0 0 1-8 0M15 25q9-9 9-18M33 25q-9-9-9-18"/>',
 fan:'<path d="M24 38L6 20a24 24 0 0 1 36 0L24 38Z"/><path class="trim" d="M24 38V11M24 38L14 14M24 38l10-24M11 24q13-8 26 0"/>',
 necklace:'<path fill="none" stroke="#d9a653" stroke-width="3" d="M11 10c0 12 6 20 13 20s13-8 13-20"/><path d="M24 27l6 7-6 7-6-7 6-7Z"/><path class="trim" d="M24 30v8"/>',
 earrings:'<circle cx="15" cy="14" r="3" fill="#d9a653"/><path d="M15 18l5 10-5 9-5-9 5-10Z"/><circle cx="33" cy="14" r="3" fill="#d9a653"/><path d="M33 18l5 10-5 9-5-9 5-10Z"/>',
 bracelet:'<circle cx="24" cy="25" r="13" fill="none" stroke="currentColor" stroke-width="6"/><circle cx="24" cy="12" r="4" fill="#d9a653"/><path class="trim" d="M14 20l4 2M34 20l-4 2"/>',
 ring:'<circle cx="24" cy="29" r="11" fill="none" stroke="#d9a653" stroke-width="4.5"/><path d="M24 7l7 7-7 6-7-6 7-7Z"/><path class="trim" d="M19 14h10M24 7v13"/>',
 brooch:'<path d="M24 8l5 9 10 2-7 7 2 10-10-5-10 5 2-10-7-7 10-2 5-9Z"/><circle cx="24" cy="24" r="5" fill="#fff4d8"/>',
 jade:'<circle cx="24" cy="26" r="12"/><circle cx="24" cy="26" r="4.5" fill="#173831"/><path class="trim" d="M24 7v7M20 10h8M24 38v5"/>',
 watch:'<rect x="19" y="5" width="10" height="10" rx="2"/><rect x="19" y="33" width="10" height="10" rx="2"/><circle cx="24" cy="24" r="11" fill="#f7efe0" stroke="#d9a653" stroke-width="3"/><path class="trim" d="M24 18v6l4 3"/>'
}
function itemShapeKey(item){
 const nm=(item?.name||'')+' '+(item?.sub||'')
 const sub=item?.sub||'',dept=item?.dept??0,isAcc=dept>=3||(item?.kind??0)>=10
 if(/袜子/.test(nm))return 'socks'
 if(isAcc){
  if(/平安扣|玉佩/.test(nm))return 'jade'
  if(/发簪|发钗|步摇/.test(nm))return 'stick'
  if(/领结/.test(nm))return 'bow'
  if(/腕表|手表|机械表/.test(nm))return 'watch'
  if(/高跟|细跟|粗跟|玛丽珍/.test(nm))return 'heel'
  if(/靴/.test(nm))return 'boot'
  if(sub==='鞋履'||sub==='国风鞋'||/鞋|乐福|板鞋|运动鞋|凉鞋/.test(nm))return 'shoe'
  if(sub==='眼镜'||/眼镜|太阳镜|墨镜|平光镜/.test(nm))return 'glasses'
  if(/双肩包|背包/.test(nm))return 'backpack'
  if(/斜挎|马鞍|链条|腋下|胸包|腰包/.test(nm))return 'crossbody'
  if(sub==='包袋'||/手提包|托特|手拿包|钱包|公文包|水桶包|包袋/.test(nm))return 'handbag'
  if(/棒球帽|鸭舌帽/.test(nm))return 'cap'
  if(sub==='帽子'||/礼帽|渔夫帽|贝雷帽|草帽/.test(nm))return 'hat'
  if(sub==='戒指'||/戒指|钻戒|指环/.test(nm))return 'ring'
  if(sub==='耳饰'||/耳钉|耳环|耳坠|耳饰/.test(nm))return 'earrings'
  if(sub==='项链'||/项链|锁骨链|吊坠/.test(nm))return 'necklace'
  if(sub==='手饰'||/手链|手镯|脚链|手饰/.test(nm))return 'bracelet'
  if(sub==='胸针'||sub==='男饰'||/胸针|袖扣|领针|领带夹/.test(nm))return 'brooch'
  if(sub==='领带'||/领带|领结/.test(nm))return 'tie'
  if(sub==='腰带'||/腰带|皮带|腰封/.test(nm))return 'belt'
  if(sub==='丝巾'||sub==='围巾'||/丝巾|围巾|披肩/.test(nm))return 'scarf'
  if(sub==='袜子'||/袜/.test(nm))return 'socks'
  if(sub==='手套'||/手套/.test(nm))return 'gloves'
  if(sub==='发饰'||/发箍|发夹|抓夹|发带|发饰/.test(nm))return 'hairpin'
  if(/伞/.test(nm))return 'umbrella'
  if(/扇/.test(nm))return 'fan'
 }
 const name=item?.name||''
 if(/内裤|平角裤/.test(name))return 'boxers'
 if(/背心内搭/.test(name))return 'tank'
 if(/马甲/.test(name))return 'vest'
 if(/礼服西装|燕尾服外套|中山装礼服外套/.test(name))return 'blazer'
 if(/礼服套|卫衣套装/.test(name))return 'suit'
 if(/唐装盘扣衬衫/.test(name))return 'shirt'
 if(/卫衣裙/.test(name))return 'hoodDress'
 if(/背带裤/.test(nm))return 'overalls'
 if(/连体/.test(nm))return 'jumpsuit'
 if(/工装裤|多袋裤/.test(nm))return 'cargo'
 if(/短裤|裙裤/.test(nm))return 'shorts'
 if(/牛仔裤/.test(nm))return 'jeans'
 if(/裤|西裤|阔腿|烟管|瑜伽/.test(nm))return 'pants'
 if(/旗袍/.test(nm))return 'qipao'
 if(/半裙|百褶|蛋糕裙|马面裙|纱裙|伞裙/.test(nm))return 'skirt'
 if(/礼服|婚纱|公主裙|长裙/.test(nm))return 'gown'
 if(/连衣裙|茶歇裙|背带裙|卫衣裙|棉裙/.test(nm))return 'dress'
 if(/汉服|汉裳|唐装|中山装|盘扣/.test(nm))return 'hanfu'
 if(/卫衣/.test(nm))return 'hoodie'
 if(/睡衣|浴袍|家居/.test(nm))return 'pajama'
 if(/内衣|内裤|平角/.test(nm))return 'underwear'
 if(/Polo|POLO/.test(nm))return 'polo'
 if(/衬衫/.test(nm))return 'shirt'
 if(/毛衣|针织/.test(nm))return 'sweater'
 if(/吊带|背心|抹胸/.test(nm))return 'tank'
 if(/羽绒/.test(nm))return 'puffer'
 if(/套装|两件套|亲子/.test(nm))return 'suit'
 if(/西装/.test(nm))return 'blazer'
 if(/风衣|大衣|披风/.test(nm))return 'coat'
 if(/夹克|棒球服|冲锋衣|牛仔外套|外套/.test(nm))return 'jacket'
 if(sub==='T恤'||sub==='打底'||sub==='上衣'||sub==='防晒')return 'tee'
 return ['tee','skirt','qipao','gown','coat','hanfu'][item?.kind]||'tee'
}
// Front-view fashion flats. Numbers are stable SKU ids, never random decorations.
function fashionFlat(item,key){
 const i=item.id,n=item.name,c=/白衬衫/.test(n)?'#fffdf8':/牛仔/.test(n)?(item.dept===2?'#6594c5':/水洗/.test(n)?'#86a9c9':'#395981'):i===71?'#fffefa':item.color,w='#fff4db',d='#433447',g='#f6bd58',r='#d74460'
 const is=(...ids)=>ids.includes(i),has=re=>re.test(n)
 const path=(a,f=c,b=d,t=1.35)=>`<path d="${a}" fill="${f}" stroke="${b}" stroke-width="${t}"/>`
 const line=(a,b=d,t=1.45)=>path(a,'none',b,t)
 const dot=(x,y,z=1.5,f=g)=>`<circle cx="${x}" cy="${y}" r="${z}" fill="${f}" stroke="${d}" stroke-width=".85"/>`
 const rep=(k,fn)=>Array.from({length:k},(_,j)=>fn(j)).join('')
 const pair=a=>a+'<g transform="translate(48 0) scale(-1 1)">'+a+'</g>'
 const flower=(x,y,z=2)=>rep(5,j=>dot(x+z*Math.cos(j*1.257),y+z*Math.sin(j*1.257),z*.75,w))+dot(x,y,z*.66,r)
 const bow=(x,y)=>path(`M${x} ${y}l-5 -3v6l10 -6v6Z`,r)+dot(x,y)
 const grid=(x,y,X,Y,a=5)=>rep(Math.floor((X-x)/a),j=>line(`M${x+j*a} ${y}V${Y}`,w,1))+rep(Math.floor((Y-y)/a),j=>line(`M${x} ${y+j*a}H${X}`,w,1))
 const heart=path('M24 31Q12 22 20 20Q23 19 24 22Q28 16 31 22Q32 25 24 31',r,w)
 const buttons=(x,y,k)=>rep(k,j=>dot(x,y+j*5,1.12))
 const lapels=pair(path('M18 6L13 15H18L15 18L24 28Z',w))
 const collar=pair(path('M17 6L24 11L20 17L14 10Z',w))
 const frog=rep(3,j=>line('M19 '+(15+j*7)+'h10',g,2)+dot(24,15+j*7))
 const bear=pair(dot(19,20,2.4,w))+dot(24,25,6,w)+pair(dot(21,24,1,d))+dot(24,27,1.4,d)
 function top(){
  const kid=i>=152,man=i>=81&&!kid
  const wide=is(35,82,98,29,129,128),long=has(/大衣|风衣|浴袍|燕尾/),crop=has(/短款|露脐/)
  const y=long?44:crop?29:kid?36:wide?41:man?42:39
  const x=wide?9:man?11:is(12,20,23,36,106)?15:13
  const h=long?6:x
  const vest=has(/马甲|背心/),short=has(/短袖|短款卫衣|重磅|条纹T|印花|童T|亨利|Polo|POLO|古巴|度假/ )||is(0,38,78)
  if(i===14)return path('M10 14Q17 10 24 16Q31 10 38 14L35 34H13Z')+line('M12 21Q24 26 36 21',w,3)
  if(is(13,156))return pair(line('M16 18V6',d,2.5))+path('M14 14Q24 23 34 14L38 39H10Z')+(kid?bow(24,20):line('M14 34H34',w))
  const neck=is(7,39,99,167,97,36,37,100,101,102,134,151)?'L24 20L31 6':is(8,22)?'V15H31V6':has(/高领|立领/)?'V2H31V6':i===32?'L12 9H36L31 6':is(146,157)?'Q24 31 31 6':'Q24 17 31 6'
  const arm=vest?'L13 7Q16 17 '+x+' 20':is(21,22)?'L11 8Q-3 13 6 24L13 21':short?'L10 8L2 20L10 24L'+x+' 19':is(19,29,32)?'L10 9Q-2 25 5 38L12 36L13 21':`L10 9L2 ${y-4}L9 ${y-2}L${x} 20`
  let a=pair(path(`M24 10L17 6${arm}L${h} ${y}H24`))
  a+=path(`M17 6${neck}L${48-x} 20L${48-h} ${y}H${h}L${x} 20Z`,c,'none')+line('M17 6'+neck)
  if(has(/衬衫|Polo|POLO|开衫|夹克|风衣|大衣|外套|羽绒|棒球|西装|马甲|睡衣|亨利|中山|唐装|拉链/)||is(136,137,138,139,140,143,203,204)){
   const polo=has(/Polo|POLO|亨利/)
   a+=line('M24 11V'+(polo?22:y))+buttons(24,17,polo?2:Math.floor((y-15)/5))
   if(!has(/羽绒|马甲|立领|亨利|开衫|棒球|唐装|中山|拉链/))a+=collar
  }
  if(has(/西装|风衣|大衣|燕尾|浴袍/)||is(136,137,138,139,140,203,204))a+=lapels
  if(has(/双排|双面/))a+=buttons(18,23,3)+buttons(30,23,3)
  if(has(/腰|风衣|浴袍/))a+=path('M11 25H37V29H11Z',w)+path('M21 24H27V30H21Z',g)
  if(has(/连帽|冲锋|派克|防晒/)||i===141)a+=path('M13 9Q14 -2 24 3Q35 -2 35 9L24 17Z')+line('M16 7L24 15L32 7M21 14V23M27 14V23',w,2)
  if(has(/卫衣/) && !crop)a+=path('M18 26H30L34 34H14Z')
  if(has(/条纹|运动背心/))a+=rep(4,j=>line('M13 '+(17+j*6)+'h22',w,3))
  if(has(/格纹|华夫/))a+=grid(14,16,34,38)
  if(has(/羽绒/))a+=rep(3,j=>line('M13 '+(12+j*6)+'q11 5 22 0',d,2))
  if(has(/牛仔|中山|派克|小香风|飞行/ )||is(87,90,143))a+=pair(path('M13 17H21V24L17 26L13 24Z',is(38,78)?w:c)+line('M14 19H20',g))
  if(has(/唐装|盘扣|中式|对襟|中山/))a+=frog
  if(has(/针织|毛衣|棒球|卫衣/))a+=line('M'+h+' '+(y-3)+'H'+(48-h),w,2.5)
  if(is(26,27,31,94,95,161,163,167))a+=rep(3,j=>line('M'+(16+j*6)+' 17l3 4 -3 4 3 4 -3 4',w,2))
  if(is(0,24,9,153,164,201,209))a+=i===9?heart:is(153,164)?bear:flower(29,21,3)
  if(is(19,159,102,138,139,204))a+=bow(24,13)
  if(is(20,23,76,127,130,199))a+=line(i===76?'M31 10L17 37':'M14 27L34 16',w,3)
  if(is(15,32,86,93,128,129,195,201))a+=pair(path(`M2 ${y-5}l7 2v4l-7 -2Z`,w))
  if(is(129,201,128,195))a+=pair(path('M11 9L2 34L8 36L13 18Z',w))+dot(30,19,4,r)
  if(is(4,132))a+=pair(line('M13 34L19 26M15 31L12 26M17 29L20 30',g,1.7))
  if(is(75,126,196))a+=line('M12 '+(y-4)+'H36',w,4)+pair(line('M14 11L17 14L22 11',g,2))
  if(is(23,90,140,104,150,161,194))a+=pair(line('M14 27L20 24',w,2.6))
  if(i===196)a+=pair(line('M12 14L16 33',w,2))
  if(is(98,131,160,91,163,124,195))a+=pair(line('M11 11L5 30',w,2.4))
  if(is(93,87))a+=pair(dot(6,36,1.8))
  if(is(25,92,103,104,131,132,133))a+=path('M17 4H31V10H17Z')+line('M24 5V10',w)
  if(is(89,19,124,30,96,209))a+=flower(18,21)
  if(is(134,139))a+=pair(path('M13 28L10 46L23 33Z',d))
  if(is(15,32))a+=path(i===15?'M13 11L24 19L35 11V16L24 25L13 16Z':'M11 9H37V15H11Z',w)
  if(is(22))a+=path('M17 5V15H31V5Z','#fcf6ec')
  if(i===16)a+=line('M16 10L24 18L32 10','#b5a0a2',1.8)
  if(i===82||i===35)a+=path('M26 17H35V26L30 29L26 26Z',w)
  if(i===157||i===168)a+=line('M24 12V35',d,2)
  if(is(202,165,199))a+=pair(line('M11 11L5 28',w,3))
  if(i===210)a+=bow(24,24)
  return a
 }
 function pants(){
  const bib=has(/连体|背带/),short=has(/短裤|裙裤|平角|内裤/),flare=i===55,balloon=has(/灯笼/),wide=has(/阔腿|宽松/),tight=is(54,60,106,115,175)
  const y=short?30:has(/九分/)?38:45,b=bib?19:short?10:4
  const hem=wide?4:short?6:tight?14:flare?5:10
  let a=path(`M12 ${b}H36L39 ${b+8}L24 ${b+12}L9 ${b+8}Z`)
  a+=pair(path(`M12 ${b}H24V${b+12}L22 ${y}H${hem}${balloon?'Q-3 30 12 '+b:flare?'L14 29L9 12Z':'L9 '+(b+8)+'Z'}`))
  a+=line(`M12 ${b+4}H36`,w,2)+dot(24,b+2,1)
  if(bib)a+=path('M13 20V10L10 4L15 3L19 10H29L33 3L38 4L35 10V20Z')+(i===174?heart:line('M24 10V20'))
  if(has(/牛仔/))a+=pair(line(`M11 ${b+9}q6 0 6 -5M${hem} ${y-3}H22`,w,2))+line('M24 8v9l3 -3',g)
  if(has(/工装|多袋/))a+=pair(path('M7 20H18V30H7Z')+line('M7 23H18',w,2))
  if(has(/西裤|西装|烟管|阔腿/))a+=pair(line('M17 12V'+(y-1),w))
  if(has(/运动|加绒|灯笼|瑜伽/))a+=pair(line(`M11 ${b+5}L${hem+2} ${y-2}H21`,w,2))
  if(is(173,110,118))a+=pair(path('M12 27H20V34H12Z',w))
  if(is(105,111,171,109,108,115,170,177))a+=pair(line('M'+hem+' '+(y-4)+'H22',w,3))
  if(is(111,176,116,175,113,173))a+=pair(line('M11 '+(b+4)+'l7 7',d,2))
  if(is(172,170,177,114,119,115))a+=bow(24,b+5)
  if(is(175,116,110,120))a+=pair(line('M10 12L'+(hem+1)+' '+(y-2),d,2.3))
  if(i===145)a+=line('M11 13H37',d,3)
  if(i===183)a+=pair(path('M12 11L4 31L24 27L24 11Z'))
  return a+(i===183?bow(24,16):'')
 }
 function dress(){
  const skirt=key==='skirt',tail=has(/鱼尾/),full=has(/公主|纱|蓬蓬|伞裙|礼服裙|演出/),slim=has(/包臀|旗袍|皮半|小黑|缎面/)
  const y=skirt?7:19,h=slim?12:full||tail?1:is(42,46,51,188)?8:5,z=is(44,46,49,64,178,179,180)?36:44
  let a=path(`M16 ${y}H32${tail?'Q29 34 47 44Q24 47 1 44Q19 34 16 '+y:full?'Q43 '+(y+2)+' 47 '+z+'Q24 '+(z+5)+' 1 '+z+'Q5 '+(y+2)+' 16 '+y:'L'+(48-h)+' '+z+'Q24 '+(z+3)+' '+h+' '+z+'Z'}`)
  if(!skirt){
   a+=is(62,67,71,181)?path('M13 10Q19 6 24 12Q29 6 35 10L32 20H16Z')+(i===67?'':pair(line('M16 10V3',d,2.7))):path('M18 3Q24 11 30 3L37 6L42 14L35 17L33 13L32 20H16L15 13L13 17L6 14L11 6Z')
   if(has(/旗袍|国风/))a+=path('M19 2H29V7H19Z')+line('M24 6Q24 12 33 13L35 40',g,2)+flower(31,28)
   if(has(/汉服|汉裳/))a+=pair(path('M17 3L7 8L1 26L12 28L17 13L24 19L28 15Z',w))+line('M30 4L17 20',r,3)
   if(i===166)a+=path('M14 7Q24 -5 34 7L24 15Z')+line('M20 12V18M28 12V18',w)
   if(is(187,193))a+=collar+buttons(24,16,5)
  }
  a+=line('M16 '+(y+1)+'H32',is(49,51,191)?g:w,3)
  if(has(/百褶|马面|伞裙|针织/)||i===1)a+=rep(5,j=>line(`M${17+j*3.5} ${y+3}L${h+3+j*(42-2*h)/4} ${z-1}`,w,1.6))
  if(has(/蛋糕|蓬蓬|纱|公主/))a+=rep(3,j=>line(`M${9-j*2} ${z-14+j*6}q6 5 10 0q5 5 10 0q6 5 10 0`,w,2))
  if(is(46,49,51,44))a+=line('M24 10V'+z,g,2)+buttons(27,14,3)
  if(is(65,186,69,185,3,5))a+=flower(17,28)+flower(29,34)+flower(15,39)
  if(is(63,71,178,184,191,192,181))a+=bow(24,y+2)
  if(i===68||i===66)a+=line('M31 8L17 20L28 40',w,2)
  if(is(1,189,186,190,192))a+=line('M'+(h+1)+' '+(z-5)+'Q24 '+z+' '+(47-h)+' '+(z-5),g,3)
  if(is(186,190))a+=bow(24,18)
  if(i===62)a+=flower(20,27)
  if(is(192,188,166))a+=pair(path('M11 6L3 27L10 29L15 12Z'))
  if(i===191)a+=path('M16 19H32L45 44H3Z',d)+bow(24,20)
  if(i===64)a+=path('M17 4L31 4L32 19L36 36H12L16 19Z',d)+line('M16 19H32',g)
  if(i===71)a+=pair(path('M16 9L5 4L2 35L10 30Z',w))
  return a
 }
 function shoe(){
  if(is(255,256,257)){
   const y=i===256?2:i===255?16:10
   return path(`M7 ${y}H26L24 27Q27 32 39 33Q46 35 44 41H7Z`)+line('M7 41H44',d,4)+(i===255?path('M12 18H21L19 30H14Z',d):i===256?line('M7 8H26M8 26H25',g,3):rep(4,j=>line('M18 '+(14+j*4)+'h7',w,2)))
  }
  if(i===258)return path('M3 33H45V38H3Z')+line('M6 32V12M6 17L19 33M6 27L16 17M25 33L32 23L39 33',d,3)+dot(7,16)
  if(is(250,251,253,261))return path('M5 14L13 15Q25 36 34 27L46 34Q36 40 25 36L11 23L'+(is(250,261)?'9':'14')+' 39H6Z')+line('M13 15Q25 36 34 27',w,2)+(is(253,261)?line('M16 26L23 17',d,4)+dot(23,17):'')+(i===261?flower(34,31):'')
  return path('M4 18Q12 25 23 16L32 24Q46 25 45 35H4Z')+line('M5 34H44',w,3)+(i===259?line('M18 20L12 29M23 21L17 30M28 23L23 30',w,2):i===258?pair(line('M10 17L16 31M17 18L10 30',g,3)):i===254?bow(27,23):i===260?flower(30,26,3):path('M19 18L24 15L31 23L25 26Z',g))
 }
 function bag(){
  const x=is(240,249)?3:is(245,241)?11:6,y=is(242,244)?24:is(243,249)?17:15
  const handle=is(242,243)?'':line(`M14 ${y+2}Q14 ${is(244,247)?-6:0} 24 5Q34 0 34 ${y+2}`,d,3)
  let a=handle+path(`M${x} ${y}H${48-x}L${46-x} 38Q24 ${i===239?50:43} ${x+2} 38Z`)
  if(is(239,242,246))a+=path(`M6 ${y}H42L24 34Z`)+dot(24,33,3)
  if(i===241)a=path('M10 40V17C10 -1 38 -1 38 17V40Z')+path('M14 26H34V37H14Z',w)+line('M14 16H34')
  if(i===245)a+=line('M11 19Q24 26 37 19M24 22L19 32M24 22L29 32',g,2)
  if(i===243)a+=grid(9,19,39,40)+dot(35,28,3)
  if(i===246)a+=grid(10,18,38,38,6)
  if(i===247)a+=flower(24,27,4)
  if(i===249||i===240)a+=pair(line('M14 14V39',w,3))
  if(i===248)a+=line('M7 24H41')+pair(path('M13 21H18V28H13Z',g))
  return a
 }
 function acc(){
  switch(i){
   case 211:return path('M3 19H45V40H3Z')+pair(path('M9 9H21V32H7V25L9 24Z',w))+line('M3 25H45',r,5)+bow(24,25)
   case 213:return path('M13 9H35L39 26L46 36Q24 42 2 36L9 26Z')+line('M10 24Q24 30 38 24',w,3)
   case 214:return path('M8 34Q-5 15 25 11Q46 7 45 23L36 33Z')+line('M7 32L37 31M24 12L27 6',d,4)
   case 215:return path('M2 30Q24 15 46 30Q24 46 2 30M12 27Q13 -3 36 15V27Z')+line('M13 23H35',r,4)+bow(31,24)
   case 217:return path('M3 24L24 3L45 24L24 45Z')+flower(24,24,6)
   case 218:return path('M8 3Q42 7 22 24L40 39L30 45L18 26L7 39L4 29L16 20Z')+bow(18,21)
   case 220:return path('M3 10L24 17L45 10L39 31L24 40L9 31Z')+rep(7,j=>line('M'+(9+j*5)+' '+(31+9-Math.abs(j-3)*3)+'v5'))
   case 222:return line('M4 18Q24 33 44 18',d,4)+dot(24,25,5,g)+dot(24,25,2,w)
   case 223:return path('M4 12Q24 22 44 12V36Q24 26 4 36Z')+line('M18 17L30 31M30 17L18 31',w,3)
   case 226:return path('M4 22L43 16V23L4 29Z',g)+dot(35,21,3)
   case 228:return pair(path('M7 15H19V36H5Q0 30 7 27Z')+line('M8 20H18',w,3))
   case 229:return pair(path('M8 4H20V40H4Q0 34 8 31Z')+line('M8 10H20',w,3))
   case 230:return line('M9 39C-9 -5 57 -5 39 39',d,6)+rep(7,j=>dot(24-18*Math.cos(j*.52),25-16*Math.sin(j*.52),3,w))
   case 231:return path('M4 35L39 8Q48 6 41 18Z')+flower(34,16,4)
   case 232:return line('M4 28Q24 9 44 28',c,7)+path('M24 20Q0 -4 9 22L39 22Q48 -4 24 20',c)+dot(24,20,4)
   case 233:return path('M7 15H41V35H35V24H30V35H25V24H20V35H15V24H11V35H7Z')+dot(24,16,5)
   case 234:return pair(path('M2 14L22 20Q22 36 8 30Z',d)+line('M7 19L12 21',w))+line('M21 21H27')
   case 235:return pair(dot(13,24,9,w)+line('M5 20L1 15',g,2))+line('M21 23H27',g,3)
   case 263:return rep(13,j=>dot(24-18*Math.cos(j*.262),11+24*Math.sin(j*.262),3,w))
   case 264:return line('M5 5L24 29L43 5',g,2)+path('M24 19L27 29L38 32L27 35L24 46L21 35L10 32L21 29Z',g)
   case 265:return pair(path('M4 20L9 14H17L22 20L13 32Z',w)+line('M5 20H21L13 30L10 20L14 14'))
   case 266:return pair(dot(13,25,9,g)+dot(13,25,5,w)+flower(13,14))
   case 268:return rep(14,j=>dot(24+18*Math.cos(j*.449),24+13*Math.sin(j*.449),2.8,g))
   case 269:return dot(24,24,17,'#58b593')+dot(24,24,11,w)+line('M11 21Q15 10 23 10',w,2)
   case 271:return flower(24,24,11)+dot(24,24,5,g)
   case 272:return line('M4 10Q24 42 44 10',g,3)+rep(3,j=>dot(13+j*11,j===1?32:25,4,w))
   case 274:return line('M6 41L32 11M12 43L36 14',g,3)+flower(34,12,6)
   case 275:return path('M24 4Q50 28 24 43Q-2 28 24 4Z','#60ad87')+flower(24,25,5)
   case 277:return pair(path('M4 20L13 11L22 20L13 30Z',d,g,3)+line('M13 30V36H19',g,3))
   case 278:return line('M10 42L34 11',g,3)+path('M32 4L43 14L33 24L22 14Z',g)+dot(33,14,5,c)
   default:return itemShapes[key]
  }
 }
 const shrink=(a,x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})">${a}</g>`
 if(i>=250&&i<=261)return shoe()
 if(i>=238&&i<=249)return bag()
 if(i>=211)return acc()
 if(is(77,135,200))return path('M17 8Q24 -1 31 8L46 38Q24 47 2 38Z')+line('M24 10V41',w,3)+(i===200?bow(24,12):i===77?flower(29,27):frog)
 if(i===79)return pair(path('M4 19L9 6L10 15Q21 11 24 25Q7 38 4 19Z'))+bow(24,25)
 if(i===151||i===210)return top()+line('M16 9L31 28L31 41',w,2)
 if(is(144,207))return itemShapes.underwear+(i===207?flower(24,23):line('M12 21H36',w,3))
 if(is(206))return shrink(top(),0,0,.83)+shrink(top(),24,21,.51)
 if(key==='suit'||has(/睡衣|家居服|保暖内衣/))return shrink(pants(),19,13,.74)+shrink(top(),-1,0,.76)
 if(['pants','cargo','shorts','jeans','boxers','jumpsuit','overalls'].includes(key))return pants()
 if(['skirt','dress','gown','hanfu','qipao','hoodDress'].includes(key)&&!has(/上衣|衬衫|外套/))return dress()
 return top()
}
function catIcon(item){
 const key=itemShapeKey(item)
 return '<svg class="mini fashionFlat" viewBox="0 0 48 48" stroke-linejoin="round" stroke-linecap="round" style="fill:'+item.color+';color:'+item.color+'">'+fashionFlat(item,key)+'</svg>'
}

function desk(){
 const BD=window.BOUTIQUE_DATA
 const tabs=[[-1,'核心 6'],[0,'女装 80'],[1,'男装 72'],[2,'童装 60'],[3,'饰包鞋 50'],[4,'珠宝 18'],[99,'批发商 15']]
 const tabBar='<div class="deptTabs">'+(window.singlePreview?btn('采购单 · '+s.orders.length,'orderLog','','box'):'')+tabs.map(([id,lbl])=>'<button type="button" data-a="pcDept:'+id+'" class="'+(pcDept===id?'picked':'')+'">'+lbl+'</button>').join('')+(pcDept===-1?btn(nextDelivery?'次日 9 折':'即时 8 秒','pcDept:'+(nextDelivery?-1:-2),nextDelivery?'gold':'btnSoft'):'')+'</div>'
 if(pcDept===-1){
  if(!s.suppliers.includes(pcSku))pcSku=s.suppliers[0]
  const i=pcSku,presets=nextDelivery?[3,6,9,12]:[1,3,6,10]
  return '<div class="desktop"><div class="pcTop"><div class="pcTitle"><i class="led"></i>'+icon('pc')+'<b>人靠衣装 · 选款采购工作台</b></div><span class="pursePill">'+icon('coin')+'¥ '+fmt(d.cash)+'</span></div>'+tabBar+
  '<div class="orderSheet"><div class="pcModel"><div id="turntable"><div class="sampleFallback">'+productIcon(i)+'</div></div><div class="sampleTag"><b>'+names[i]+'</b><small>'+makers[i]+'</small>'+
  (d.weeklyStyle?.sku===i&&s.day>=2?'<div class="prdMetaPill">本周流行 · 主选预算 +¥'+d.weeklyStyle.bonus+'</div>':'')+'</div>'+
  '<div class="statBadges"><span>'+icon('shirt')+'<b>'+s.shelf[i]+'</b><small>在架</small></span><span>'+icon('box')+'<b>'+s.stock[i]+'</b><small>库存</small></span><span>'+icon('coin')+'<b>¥'+s.price[i]+'</b><small>售价</small></span></div></div>'+
  '<div class="pcCart"><div class="swatches10">'+names.map((v,j)=>{const ok=s.suppliers.includes(j);return '<button data-a="chooseSku'+j+'" class="'+(j===i?'picked':'')+(ok?'':' lockedTile')+'" title="'+v+'">'+productIcon(j)+(ok?'<span class="costTag">¥'+cost[j]+'</span>':'<span class="lockTag">'+lockIcon+'Lv.'+supplierLvls[j]+'</span>')+'</button>'}).join('')+'</div>'+
  '<div class="crateGrid">'+presets.map(n=>'<button type="button" class="crateBtn'+(n===3?' picked':'')+'" data-a="setQty'+n+'">'+crateSvg(n)+'<b>×'+n+'</b><small>¥'+fmt(n*orderUnit(i))+'</small></button>').join('')+'</div>'+
  '<div class="quantity"><button type="button" class="stepBtn" data-a="less" aria-label="减少">−</button><input type="number" id="qty'+i+'" aria-label="订货件数" min="1" max="30" value="3"><button type="button" class="stepBtn" data-a="more" aria-label="增加">＋</button><div id="cratePreview" class="cratePreview"></div><b id="lineTotal"></b></div>'+
  '<button class="green wide orderBtn" data-a="buy'+i+'">'+icon('box')+'<span class="orderLabel">确认订货</span></button>'+transit()+'</div></div></div>'
 }
 if(pcDept===99){
  const wsList=BD?.WHOLESALERS||[],signed=s.wholesalers||['W01','W02','W03'],pend=(s.extOrders||[]).length
  return '<div class="desktop"><div class="pcTop"><div class="pcTitle"><i class="led"></i>'+icon('pc')+'<b>人靠衣装 · 批发商供应链</b></div><span class="pursePill">面料 '+(s.fabricRolls||0)+' 卷 · 在途 '+pend+' 批</span></div>'+tabBar+
  (pend>0&&adAvailable()&&!s.closed&&!s.ticket&&!d.activeInvite&&(d.adAirdropLeftToday??2)>0?'<div class="airdropStrip">'+adBtn('极速空运 '+pend+' 批（余 '+(d.adAirdropLeftToday??2)+'）','openAdAirdrop','gold')+'</div>':'')+
  '<div class="wsGrid">'+wsList.map(w=>{
   const ok=signed.includes(w.id),canLv=s.level>=w.lvl
   const specialBtn=ok&&w.special==='fabric'?'<div class="row">'+btn('进面料 ×1 · ¥45','buyFabric:1','green')+btn('×3 · ¥120','buyFabric:3','gold')+'</div>':
    ok&&w.special==='clearance'?btn('抢尾货盲盒 · ¥160','buyClearance','gold wide'):
    ok?btn('查看货源选品','filterWs:'+w.id,'green wide'):
    canLv?btn('签约入驻 · ¥'+w.signCost,'signWs:'+w.id,'gold wide'):
    '<span class="locked">需门店 Lv.'+w.lvl+'</span>'
   return '<div class="wsCard'+(ok?' signed':'')+'"><div class="row"><b>'+w.id+' · '+w.name+'</b><span class="tierTag">'+w.tier+'</span></div><small>'+w.cats+'</small><small class="muted">'+w.perk+'</small>'+specialBtn+'</div>'
  }).join('')+'</div></div>'
 }
 let list=(BD?.CATALOG_200||[]).filter(x=>x.dept===pcDept)
 if(pcWsFilter)list=list.filter(x=>x.wholesaler===pcWsFilter)
 if(!list.length){pcWsFilter='';list=(BD?.CATALOG_200||[]).filter(x=>x.dept===pcDept)}
 if(!list.some(x=>x.id===extSku))extSku=list[0]?.id||6
 const cur=BD.CATALOG_200[extSku],isCore=cur.id<6
 const unlocked=isCore?s.suppliers.includes(cur.id):(s.extUnlocked||[]).includes(cur.id)
 const shelfQty=isCore?s.shelf[cur.id]:(s.extShelf?.[cur.id]||0)
 const stockQty=isCore?s.stock[cur.id]:(s.extStock?.[cur.id]||0)
 const curPrice=isCore?s.price[cur.id]:(s.extPrice?.[cur.id]||cur.price)
 const lockedCnt=list.filter(x=>x.id>=6&&!(s.extUnlocked||[]).includes(x.id)).length
 const ws=(BD.WHOLESALERS||[]).find(x=>x.id===cur.wholesaler)||BD.WHOLESALERS[0]
 const wsSigned=(s.wholesalers||[]).includes(ws.id)
 const rackFx=(BD.FIXTURES_60||[]).find(f=>f.code===cur.rackId)
 const ndPrice=Math.round(cur.cost*ws.nextDayRate*10)/10
 return '<div class="desktop"><div class="pcTop"><div class="pcTitle"><i class="led"></i>'+icon('pc')+'<b>人靠衣装 · '+BD.DEPTS[pcDept].name+'（'+list.length+' 款）</b>'+(pcWsFilter?'<button type="button" class="miniClear" data-a="clearWs">筛选:'+pcWsFilter+' ×</button>':'')+'</div><span class="pursePill">'+icon('coin')+'¥ '+fmt(d.cash)+'</span></div>'+tabBar+
 '<div class="orderSheet"><div class="pcModel"><div id="turntable"><div class="sampleFallback">'+catIcon(cur)+'</div></div><div class="sampleTag"><b>'+cur.code+' · '+cur.name+'</b><small>'+ws.id+' '+ws.name+' · '+(cur.season||'四季/日常')+'</small>'+
 '<div class="prdMetaPill">主架：'+(rackFx?rackFx.name:cur.rackId)+'</div></div>'+
 '<div class="statBadges"><span>'+icon('shirt')+'<b>'+shelfQty+'</b><small>在架</small></span><span>'+icon('box')+'<b>'+stockQty+'</b><small>待上架</small></span><span>'+icon('coin')+'<b>¥'+curPrice+'</b><small>售价</small></span></div></div>'+
 '<div class="pcCart"><div class="catalogScroll">'+list.map(it=>{
  const ok=it.id<6?s.suppliers.includes(it.id):(s.extUnlocked||[]).includes(it.id)
  return '<button type="button" data-a="pickExtSku:'+it.id+'" class="catTile'+(it.id===cur.id?' picked':'')+(ok?'':' lockedTile')+'">'+catIcon(it)+'<span class="catMeta"><b>'+it.name+'</b><small>'+(ok?it.code+' ¥'+it.cost:'锁 ¥'+Math.max(35,it.cost))+'</small></span></button>'
 }).join('')+'</div>'+
 (unlocked?(isCore?btn('前往核心工坊订购','pcDept:-1','green wide','box'):
  '<div class="extOps">'+[1,3,6,10].map(q=>'<button type="button" class="crateBtn" data-a="buyExt:'+cur.id+':'+q+':instant"><b>急送 ×'+q+'</b><small>¥'+fmt(q*cur.cost)+'</small></button>').join('')+'</div>'+
  '<div class="row nextDayRow">'+(wsSigned?'<button type="button" class="gold" data-a="buyExt:'+cur.id+':'+Math.max(ws.moq,3)+':next_day">次日'+Math.round(ws.nextDayRate*100)+'折 ×'+Math.max(ws.moq,3)+' · ¥'+fmt(ndPrice*Math.max(ws.moq,3))+'</button>':'<button type="button" class="btnSoft" data-a="pcDept:99">签约 '+ws.id+' 享次日折</button>')+
  (stockQty>0?btn('一键上架 ×'+stockQty,'stockExt:'+cur.id,'green','shirt'):'')+
  '<span class="tagPriceRow"><button type="button" data-a="priceExt:'+cur.id+':'+Math.max(1,curPrice-10)+'">−10</button><b>¥'+curPrice+'</b><button type="button" data-a="priceExt:'+cur.id+':'+Math.min(999,curPrice+10)+'">+10</button></span></div>')
 :'<div class="row">'+btn('签约解锁本款 · ¥'+Math.max(35,cur.cost),'unlockSku:'+cur.id,'gold')+(lockedCnt?btn('批量解锁 10 款 · ¥220','unlockDept:'+pcDept,'btnSoft'):'')+'</div>')+
 '</div></div></div>'
}
const orderUnit=i=>Math.round(cost[i]*(nextDelivery?d.purchasing.discount:1)*10)/10
function priceOrder(){
 if(pcDept!==-1)return
 const el=$('#qty'+pcSku);if(!el)return
 const qty=+el.value
 $('#lineTotal').textContent='¥ '+fmt(qty*orderUnit(pcSku))
 for(const b of document.querySelectorAll('.crateBtn'))b.classList.toggle('picked',b.dataset.a==='setQty'+qty)
 const prev=$('#cratePreview')
 if(prev){
  const boxes=Math.min(6,Math.max(1,Math.ceil(qty/2)))
  prev.innerHTML=Array.from({length:boxes},()=>'<i class="miniCrate"></i>').join('')+(qty>12?'<small>+'+(qty-12)+'</small>':'')
 }
 const b=$('.pcCart .orderBtn')
 const total=Math.round(qty*orderUnit(pcSku)*10)/10
 const supply=d.purchasing?.suppliers?.[pcSku]
 const left=supply?supply.dailyLimit-(s.buyDay===s.day?s.dailyBought[pcSku]||0:0):Infinity
 const error=qty>left?'今日剩余 '+left+' 件':!Number.isInteger(qty)||qty<1||qty>30?'请输入 1–30 件':nextDelivery&&qty%d.purchasing.carton?'请按整箱订货':total>d.cash?'余额不足':''
 b.disabled=!!error
 const fee=nextDelivery?Math.round(total*(d.purchasing?.depositRate||0)*10)/10:0
 b.querySelector('.orderLabel').textContent=error||((nextDelivery?'次日':'8 秒送达')+' · ¥'+fmt(total)+(fee?' · 含定金 ¥'+fmt(fee):''))
 if(supply)document.querySelector('.pcCart .orderBtn').title='今日剩余 '+left+' 件'
 if(supply&&nextDelivery&&qty>supply.dispatchLimit&&!error)b.querySelector('.orderLabel').textContent='限发 '+supply.dispatchLimit+' 件 · 退差 · ¥'+fmt(total)+' 含定金 '+fmt(fee)
}
function showPurchase(){
 const mark=document.createElement('b');mark.className='acquired';mark.textContent=nextDelivery?'整箱已订 · 次日开门送达':'已发货 · 8 秒送达'
 $('#turntable').append(mark);setTimeout(()=>mark.remove(),1900)
}
window.prop=a=>{
 if(isCoachGuardOn()){
  const ok=(coach.step===4||coach.step===5)&&a==='电脑'
  if(!ok){
   if(coach?.fold){coach.fold=false;coachSave();renderOnboardPopup()}
   return toast('新手引导中，请先按高亮提示操作（其他区域已锁定）')
  }
 }
 if(a==='高峰'){
 if(d.work||s.closed)return
 if(s.peak)return toast('高峰已开启')
 return workPanel('高峰铃','<div class="bell10">'+icon('call')+'<p>摇铃招揽更多客人！排队过久不会流失，但会让顾客皱眉生气并降低店铺满意度。</p></div>'+btn('摇铃迎客','rush','gold wide','call'))
 }
 if(['时间','日报','联机','经营','商城','分店','ambiance','audio','floors','staff','commissions','fashion_show','service_desk','serve_tea','gacha','photo'].includes(a))return openPage(a)
 if(a==='edit'){if(!d.work&&!d.activeInvite&&!carrying())floor3d.edit();return}
 if(a==='电脑')return visit('电脑')
 window.station(a)
}
const touchPlay=()=>matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0
const controlDefaults={pad:[.11,.80],service:[.50,.88],menu:[.95,.07],size:112}
let controls=structuredClone(controlDefaults),editingControls=false
try{Object.assign(controls,JSON.parse(localStorage.getItem('rkyz-controls-v2')||'{}'))}catch{}
const controlParts=()=>[['pad',$('#pad')],['menu',$('#head [data-a="菜单"]')],['service',$('#service')]]
function applyControls(){
 const size=Math.min(controls.size,Math.max(76,Math.min(innerHeight*.25,innerWidth*.26)))
 document.documentElement.style.setProperty('--wheel',size+'px')
 const tapCapsule=document.documentElement.classList.contains('tap')||!!window.taptapBridge?.isTapHost?.()
 for(const [key,node] of controlParts()){
 if(!node)continue
 let [x,y]=controls[key]
 const isDefault=x===controlDefaults[key][0]&&y===controlDefaults[key][1]
 if(key==='menu'){
  const docked=!editingControls&&isDefault
  node.style.position=docked?'':'fixed'
  node.style.translate=docked?'':'-50% -50%'
  if(docked){node.style.left=node.style.top='';continue}
 }else if(touchPlay()&&!editingControls&&isDefault){
  if(key==='service'){x=innerWidth<500?.71:.82;y=.79}
  if(key==='pad')x=Math.max(.11,(size/2+16)/innerWidth)
 }
 const w=node.offsetWidth/2||24,h=node.offsetHeight/2||24
 const rightLimit=key==='menu'&&tapCapsule?innerWidth-w-114:innerWidth-w-6
 node.style.left=Math.max(w+6,Math.min(rightLimit,innerWidth*x))+'px'
 node.style.top=Math.max(h+6,Math.min(innerHeight-h-6,innerHeight*y))+'px'
 }
}
function configure(){
 editingControls=true;if($('#onboardPopup'))$('#onboardPopup').hidden=true
 modal.close();floor3d.stop();document.body.classList.add('mapping')
 $('#controlEdit').hidden=false;$('#diameter').value=controls.size;$('#wheelSize').textContent=controls.size+'px'
 $('#service').innerHTML='<button class="context">'+icon('shirt')+'互动</button>'
 $('#service')._html=null;applyControls()
}
document.addEventListener('pointerdown',e=>{
 if(!editingControls||e.target.closest('#controlEdit'))return
 e.stopImmediatePropagation();e.preventDefault()
 const part=controlParts().find(([,el])=>el?.contains(e.target))
 if(!part)return
 const [key,node]=part
 node.setPointerCapture(e.pointerId)
 const drag=v=>{controls[key]=[Math.max(0,Math.min(1,v.clientX/innerWidth)),Math.max(0,Math.min(1,v.clientY/innerHeight))];applyControls()}
 node.addEventListener('pointermove',drag)
 node.addEventListener('lostpointercapture',()=>node.removeEventListener('pointermove',drag),{once:true})
},true)
$('#diameter').oninput=e=>{controls.size=+e.target.value;$('#wheelSize').textContent=controls.size+'px';applyControls()}

function deviceAction(a){
 if(editingControls){
 if(a==='resetControls'){controls=structuredClone(controlDefaults);$('#diameter').value=controls.size;$('#wheelSize').textContent=controls.size+'px';applyControls()}
 if(a==='saveControls'){
 localStorage.setItem('rkyz-controls-v2',JSON.stringify(controls))
 editingControls=false;document.body.classList.remove('mapping')
 $('#controlEdit').hidden=true;taskHud();applyControls()
 }
 return true
 }
 if(a==='轮盘'){configure();return true}
 if(/^pick(Source|Wall|Spot|Axis)\d$/.test(a)){
 const m=/^pick(Source|Wall|Spot|Axis)(\d)$/.exec(a)
 const map={Source:'#source',Wall:'#wall',Spot:'#spot',Axis:'#axis'}
 const sel=$(map[m[1]])
 if(sel){
  sel.selectedIndex=+m[2]
  $('#setupSummary').textContent=Object.values(map).map(q=>$(q).selectedOptions[0].text.split(' · ').at(-1)).join(' · ')
 }
 const group=document.querySelector('[data-group="'+m[1]+'"]')
 if(group)for(const b of group.children)b.classList.toggle('picked',b.dataset.a===a)
 return true
 }
 if(a.startsWith('chooseSku')){
 const j=+a.slice(9)
 if(!s.suppliers.includes(j)){featured=j;openPage('商城');return true}
 pcSku=j;openPage('电脑');return true
 }
 if(a==='less'||a==='more'){
 const q=$('#qty'+pcSku)
 q.value=Math.max(1,Math.min(30,+q.value+(a==='less'?-1:1)));priceOrder();return true
 }
 if(/^setQty\d+$/.test(a)){
 const q=$('#qty'+pcSku)
 if(q){q.value=Math.max(1,Math.min(30,+a.slice(6)));priceOrder()}
 return true
 }
 if(a.startsWith('tagStep:')){
 const el=$('#tagPrice'),delta=+a.slice(8)
 if(el){
  el.value=Math.max(1,Math.min(999,Math.round((+el.value+delta)*10)/10))
  const cVal=+(el.dataset.cost||0),wEl=$('#costWarn')
  if(wEl)wEl.textContent=+el.value<cVal?('低于成本价（¥'+cVal+'）· 本款将亏损利润'):''
 }
 return true
 }
 if(a.startsWith('priceStep:')){
 const [,idx,delta]=a.split(':'),el=$('#v'+idx)
 if(el){el.value=Math.max(1,Math.min(999,Math.round((+el.value+ +delta)*10)/10))}
 return true
 }
 if(a==='toggleGuide'){guideCollapsed=!guideCollapsed;renderStoryHud();return true}
 if(a==='dismissCelebrate'||a==='closeCelebrate'){closeMilestoneCard();return true}
 if(a==='openCelebrate'){celebrateDismissed=-1;renderStoryHud();return true}
 if(a.startsWith('celChoice:')){
  const [,chStr,side]=a.split(':')
  const chIdx=+chStr
  setStoryChoice(chIdx,side)
  closeMilestoneCard()
  if(!d.work&&!d.activeInvite&&!window.singlePreview&&s.stories.includes(chIdx)&&!s.storyChoices?.[chIdx]){
   sync({...jobContext(),action:'story_choice',chapter:chIdx,side})
  }else{
   openPage('剧情')
  }
  return true
 }
 if(a.startsWith('celAct:')){
  const act=a.slice(7)
  closeMilestoneCard()
  if(modal.open)modal.close()
  if(act==='heirloom'||act.startsWith('heirloom:')){
   const hCode=act.includes(':')?act.split(':')[1]:null
   if(hCode)shopEvent('heirloom_from_story',hCode)
   window.inspectHeirloom?.(hCode)
   return true
  }
  if(act==='openMasterInspect'){document.getElementById('fleurMasterStationBtn')?.click();return true}
  if(act==='edit'){if(!d.work&&!d.activeInvite&&!carrying())floor3d.edit();return true}
  if(act==='observeNewest'){const latest=(s.staff||[]).at(-1);if(latest)floor3d.watchEmployee(latest.id);else openPage('staff');return true}
  taskJump(act)
  return true
 }
 if(a.startsWith('openStoryChoice:')){
  storyTabIdx=+a.slice(16)
  storySubTab='dilemma'
  if(modal.open)modal.close()
  openPage('剧情')
  return true
 }
 if(a==='startExpand3d'){
  if(modal.open)modal.close()
  if(s.expanded)return toast('已完成 156㎡ 扩建，请在楼层管理继续扩建 220㎡ 或 2F')
  if(d.cash<200)return toast('扩建至 156㎡ 需要 ¥200（开业补贴价）')
  if((s.currentFloor??1)!==1)return toast('请先返回 1F 再进行门店扩建')
  floor3d.work.begin('扩建')
  return true
 }
 if(a==='openB1Floors'){
  floorPanelSec='build';floorBuildTab='b1';floorLockConfirm=false;floorGuide='b1'
  openPage('floors')
  return true
 }
 if(a==='guideNext'||a.startsWith('guideStep:')||a.startsWith('task:')){
 const ch=activeStoryIdx()
 const act=a==='guideNext'?(ch>=0?storiesData[ch].steps().find(st=>!st.ok)?.action||'':''):a.startsWith('guideStep:')?a.slice(10):a
 if(modal.open)modal.close()
 if(!act)return true
 taskJump(act)
 return true
 }
 if(a.startsWith('hangPoster')){sync({...jobContext(),action:'poster',i:+a.slice(10)});return true}
 if(a.startsWith('pitchSku')){
  const i=+a.slice(8)
  if(!(s.staff||[]).some(st=>st.role==='stylist'&&(st.floor??1)===(s.currentFloor??1))){
   modal.close();floor3d.takeFromRack(i)
  }else sync({...jobContext(),action:'推销',i})
  return true
 }
 if(a==='spinGacha'){sync({...jobContext(),action:'gacha'});return true}
 if(a==='snapPhoto'){sync({...jobContext(),action:'photo'});return true}
 if(a==='serveTea'){sync({...jobContext(),action:'serve_tea'});return true}
 if(a.startsWith('clockSpeed:')){sync({...jobContext(),action:'clock',speed:+a.slice(11)});return true}
 if(a==='clockSkip'){sync({...jobContext(),action:'clock',skip:60});return true}
 if(a.startsWith('shiftPreset:')){
  const presets=[[480,1020],[600,1140],[720,1320],[1080,120]][+a.slice(12)]
  if(presets&&$('#from')&&$('#until')){
   $('#from').value=clockText(presets[0]);$('#until').value=clockText(presets[1])
   for(const b of document.querySelectorAll('.shiftCard'))b.classList.toggle('picked',b.dataset.a===a)
  }
  return true
 }
 if(a.startsWith('setLight:')){sync({...jobContext(),action:'ambiance',lightMode:+a.slice(9)});return true}
 if(a.startsWith('setTheme:')){sync({...jobContext(),action:'ambiance',theme:+a.slice(9)});return true}
 if(a==='toggleBgm'){window.sfx?.toggleBgm();openPage('audio');draw();return true}
 if(a==='toggleSfx'){window.sfx?.toggleSfx();openPage('audio');draw();return true}
 if(a.startsWith('payPreset:')){const el=$('#pay');if(el){el.value=+a.slice(10);el.oninput?.()}return true}
 if(a==='showcase'){userCompletedSetup=true;sync({...jobContext(),action:'showcase'});return true}
 if(a==='starter'){userCompletedSetup=true;sync({...jobContext(),action:'starter'});return true}
 if(a==='runServiceDesk'){sync({...jobContext(),action:'service_desk'});return true}
 if(a==='upgradeSpeed'){sync({...jobContext(),action:'upgrade_speed'});return true}
 if(a==='copyMyPid'){
  copyText(d.pid||'','玩家 ID '+d.pid+' 已复制','你的玩家 ID：'+d.pid)
  return true
 }
 if(a==='sendFriendReq'){
  const pid=($('#friendPidInput')?.value||'').trim().toUpperCase()
  if(!pid)return toast('请输入对方玩家 ID（例如 RK-XXXXXX）')
  sync({...jobContext(),action:'friend_request',pid});return true
 }
 if(a.startsWith('acceptFriendReq:')){sync({...jobContext(),action:'friend_accept',fromUid:a.slice(16)});return true}
 if(a.startsWith('rejectFriendReq:')){sync({...jobContext(),action:'friend_reject',fromUid:a.slice(16)});return true}
 if(a.startsWith('sendFriendInvite:')){
  const toUid=a.slice(17)
  const svc=$('#invSvc_'+toUid)?.value||'收银'
  const wage=+($('#invWage_'+toUid)?.value||30)
  const duration=+($('#invDur_'+toUid)?.value||300)
  sync({...jobContext(),action:'invite_friend',toUid,service:svc,wage,duration});return true
 }
 if(a.startsWith('acceptFriendInvite:')){sync({...jobContext(),action:'accept_invite',inviteId:a.slice(19)});return true}
 if(a.startsWith('rejectFriendInvite:')){sync({...jobContext(),action:'reject_invite',inviteId:a.slice(19)});return true}
 if(a.startsWith('cancelFriendInvite:')){sync({...jobContext(),action:'cancel_invite',inviteId:a.slice(19)});return true}
 if(a.startsWith('kickFriendInvite:')){if(confirm('确认移出该协作好友？未完成委托的托管工资将退回。'))sync({...jobContext(),action:'kick_invite',inviteId:a.slice(17)});return true}
 if(a.startsWith('leaveInvite:')){if(confirm('确认提前结束当前协店并返回本店？'))sync({...jobContext(),action:'leave_invite',inviteId:a.slice(12)});return true}
 if(a.startsWith('blockUser:')){if(confirm('确认拉黑该玩家？将解除好友并终止当前协作。'))sync({...jobContext(),action:'block_user',targetUid:a.slice(10)});return true}
 if(a.startsWith('unblockUser:')){sync({...jobContext(),action:'unblock_user',targetUid:a.slice(12)});return true}
 if(a==='toggleRoomLock'){sync({...jobContext(),action:'toggle_room_lock'});return true}
 if(a.startsWith('revokeInviteLink:')){sync({...jobContext(),action:'revoke_invite_link',token:a.slice(17)});return true}
 if(a.startsWith('sendPhrase:')){sync({...jobContext(),action:'send_phrase',phrase:a.slice(11)});return true}
 if(a==='createInviteLink'){
  const svc=$('#linkSvc')?.value||'收银',wage=+($('#linkWage')?.value||30),duration=+($('#linkDur')?.value||300)
  sync({...jobContext(),action:'create_invite_link',service:svc,wage,duration});return true
 }
 if(a.startsWith('copyInviteLink:')){
  const tk=a.slice(15),u=location.origin+location.pathname+'?invite='+tk+'#'+invite
  copyText(u,'专属邀请链接已复制，好友打开即可进店协作','链接：'+u)
  return true
 }
 if(a.startsWith('pickFloorSec:')){floorPanelSec=a.slice(13);openPage('floors');return true}
 if(a.startsWith('pickStorySub:')){storySubTab=a.slice(13);openPage('剧情');return true}
 if(a.startsWith('pickPerkSub:')){perkSubTab=a.slice(12);openPage('perks',true);return true}
 if(a.startsWith('pickFloorTab:')){floorBuildTab=a.slice(13);floorLockConfirm=false;openPage('floors');return true}
 if(a.startsWith('pickUpperStyle:')){floorStylePick=a.slice(15);floorLockConfirm=false;openPage('floors');return true}
 if(a.startsWith('pickB1Style:')){floorB1Pick=a.slice(12);floorLockConfirm=false;openPage('floors');return true}
 if(a.startsWith('pickFloorTpl:')){floorTplPick=a.slice(13);openPage('floors');return true}
 if(a.startsWith('pickTargetZone:')){floorTargetZone=a.slice(15);openPage('floors');return true}
 if(a==='previewStyleFloor'){
  const styleId=floorBuildTab==='b1'?floorB1Pick:floorStylePick
  sync({...jobContext(),action:'preview_floor',styleId,template:floorTplPick,targetZone:floorTargetZone});return true
 }
 if(a==='buildStyleFloor'){
  if(!floorLockConfirm)return toast('请先勾选确认：选定此建设风格后不可撤回更改')
  const styleId=floorBuildTab==='b1'?floorB1Pick:floorStylePick
  sync({...jobContext(),action:'build_floor',styleId,template:floorTplPick,targetZone:floorTargetZone,confirmLock:true})
  floorLockConfirm=false;return true
 }
 if(a.startsWith('runB1Event:')){sync({...jobContext(),action:'store_event',event:a.slice(11)});return true}
 if(a.startsWith('assignCustodian:')){sync({...jobContext(),action:'assign_custodian',staffId:a.slice(16)});return true}
 if(a==='openBranchV2'){sync({...jobContext(),action:'branch',v2Check:true});return true}
 if(a.startsWith('teleportBranch:')){sync({...jobContext(),action:'switch',to:+a.slice(15),requireCustodian:true});return true}
 if(a==='transferStock'){
  const to=+($('#tfTo')?.value||0),skuI=+($('#tfSku')?.value||0),qty=+($('#tfQty')?.value||1)
  sync({...jobContext(),action:'transfer_stock',to,i:skuI,qty});return true
 }
 if(a.startsWith('receiveTransfer:')){sync({...jobContext(),action:'receive_transfer',transferId:a.slice(16)});return true}
 if(a.startsWith('cancelTransfer:')){sync({...jobContext(),action:'cancel_transfer',transferId:a.slice(15)});return true}
 if(a.startsWith('liquidateStock:')){sync({...jobContext(),action:'clearance_liquidate',i:+a.slice(15),qty:1});return true}
 if(a.startsWith('openSellBranch:')){sellBranchIdx=+a.slice(15);sellBranchConfirm=false;openPage('分店');return true}
 if(a==='toggleSellConfirm'){sellBranchConfirm=!sellBranchConfirm;openPage('分店');return true}
 if(a==='confirmSellBranch'){
  if(!sellBranchConfirm)return toast('请先勾选确认：分店卖出后永久无法赎回')
  const idx=sellBranchIdx;sellBranchIdx=null;sellBranchConfirm=false
  sync({...jobContext(),action:'sell_branch',idx,confirmIrreversible:true});return true
 }
 if(a==='cancelSellBranch'){sellBranchIdx=null;sellBranchConfirm=false;openPage('分店');return true}
 if(a==='openShowcaseTab'){window.open(location.origin+location.pathname+'?showcase=1#f1a90000000000000000000000000003','_blank');return true}
 if(a==='openStarterTab'){window.open(location.origin+location.pathname+'?starter=1#57a00000000000000000000000000001','_blank');return true}
 if(['showcaseConfirm','ambiance','audio','floors','staff','commissions','fashion_show','service_desk','serve_tea'].includes(a)){openPage(a);return true}
 if(a.startsWith('pcDept:')){nextDelivery=a==='pcDept:-2';if(nextDelivery)a='pcDept:-1';pcDept=+a.slice(7);pcWsFilter='';openPage('电脑');return true}
 if(a.startsWith('filterWs:')){
  const wid=a.slice(9),first=(window.BOUTIQUE_DATA?.CATALOG_200||[]).find(x=>x.wholesaler===wid)
  pcWsFilter=wid;pcDept=first?first.dept:0;extSku=first?first.id:6;openPage('电脑');return true
 }
 if(a==='clearWs'){pcWsFilter='';openPage('电脑');return true}
 if(a.startsWith('signWs:')){sync({...jobContext(),action:'sign_wholesaler',wid:a.slice(7)});return true}
 if(a==='buyFabric:2'||a.startsWith('buyFabric:')){sync({...jobContext(),action:'buy_fabric',qty:+a.slice(10)});return true}
 if(a.startsWith('openDeskDept:')){
  const dep=+a.slice(13)
  pcDept=dep;pcWsFilter=''
  const first=(window.BOUTIQUE_DATA?.CATALOG_200||[]).find(x=>x.dept===dep)
  if(first)extSku=first.id
  openPage('电脑');return true
 }
 if(a==='buyClearance'){sync({...jobContext(),action:'buy_clearance'});return true}
 if(a.startsWith('pickExtSku:')){
  const scroll=$('.catalogScroll')?.scrollTop||0
  extSku=+a.slice(11)
  openPage('电脑')
  const list=$('.catalogScroll')
  if(list)list.scrollTop=scroll
  return true
 }
 if(a.startsWith('unlockSku:')){sync({...jobContext(),action:'unlock_catalog',id:+a.slice(10)});return true}
 if(a.startsWith('unlockDept:')){sync({...jobContext(),action:'unlock_catalog',dept:+a.slice(11)});return true}
 if(a.startsWith('buyExt:')){const [,id,qty,del]=a.split(':');sync({...jobContext(),action:'buy_ext',id:+id,qty:+qty,delivery:del||'instant'});return true}
 if(a.startsWith('stockExt:')){sync({...jobContext(),action:'stock_ext',id:+a.slice(9)});return true}
 if(a.startsWith('restockShelf:')){const [,id,qty]=a.split(':');sync({...jobContext(),action:'restock_shelf',i:+id,qty:+(qty||3)});return true}
 if(a.startsWith('editRackLabel:')){modal.close();window.editLabel(+a.slice(14));return true}
 if(a.startsWith('priceExt:')){const [,id,val]=a.split(':');sync({...jobContext(),action:'price_ext',id:+id,value:+val});return true}
 if(a.startsWith('mktTab:')){mktTab=a.slice(7);openPage('商城');return true}
 if(a.startsWith('pickFix60:')){extFix=+a.slice(10);openPage('商城');return true}
 if(a.startsWith('buyFix60:')){sync({...jobContext(),action:'buy_fixture_ext',k:+a.slice(9)});return true}
 if(a==='expandScale'){sync({...jobContext(),action:'expand_scale'});return true}
 if(a.startsWith('pickZone:')){floorZonePick=a.slice(9);floorBpPick=0;floorLockConfirm=false;openPage('floors');return true}
 if(a.startsWith('pickBp:')){floorBpPick=+a.slice(7);floorLockConfirm=false;openPage('floors');return true}
 if(a==='toggleFloorLock'){floorLockConfirm=!floorLockConfirm;openPage('floors');return true}
 if(a==='buildZoneFloor'){
  if(!floorLockConfirm)return toast('请先勾选确认：选定此楼层装修风格后不可撤回更改')
  sync({...jobContext(),action:'build_floor',zone:floorZonePick,blueprint:floorBpPick,confirmLock:true})
  floorLockConfirm=false;return true
 }
 if(a.startsWith('openAdSkip:')){
  const floor=Number(a.split(':')[1])
  requestRewarded('skip_build',!s.closed&&s.floorMeta?.[String(floor)]?.readyAt>d.now,'视频暂不可用，施工按原工期继续',{floor})
  return true
 }
 if(a.startsWith('buildFloor:')){sync({...jobContext(),action:'build_floor',floor:+a.slice(11)});return true}
 if(a.startsWith('buildTransit:')){sync({...jobContext(),action:'build_transit',kind:a.slice(13)});return true}
 if(a.startsWith('switchFloor:')){sync({...jobContext(),action:'switch_floor',floor:+a.slice(12)});return true}
 if(a==='walkToEsc'){modal.close();floor3d.goto(-4.25,2.30+((s.scale||0)>=2?6:s.expanded?3:0));return true}
 if(a==='walkToElv'){modal.close();floor3d.goto(2.45,3.00+((s.scale||0)>=2?6:s.expanded?3:0));return true}
 if(a.startsWith('hireStaff:')){sync({...jobContext(),action:'hire_staff',role:a.slice(10),floor:s.currentFloor??1});return true}
 if(a.startsWith('trainStaff:')){sync({...jobContext(),action:'train_staff',id:a.slice(11)});return true}
 if(a.startsWith('assignStaff:')){const [,sid,fl]=a.split(':');sync({...jobContext(),action:'assign_staff',id:sid,floor:+fl});return true}
 if(a.startsWith('fireStaff:')){sync({...jobContext(),action:'fire_staff',id:a.slice(10)});return true}
 if(a.startsWith('transferStaff:')){const [,sid,to]=a.split(':');sync({...jobContext(),action:'transfer_staff',id:sid,to:+to});return true}
 if(a.startsWith('claimComm:')){sync({...jobContext(),action:'claim_commission',id:+a.slice(10)});return true}
 if(a==='runFashionShow'){sync({...jobContext(),action:'fashion_show'});return true}
 if(a.startsWith('switchBranch:')){sync({...jobContext(),action:'switch',to:+a.slice(13)});return true}
 if(a.startsWith('claimStory')){sync({...jobContext(),action:'story',chapter:+a.slice(10)});return true}
 if(a==='copyCode'){
 const code=invite.slice(0,6).toUpperCase()
 copyText(code,'房间口令 '+code+' 已复制','房间口令：'+code)
 return true
 }
 if(a==='joinRoom'){
 const raw=($('#roomCode')?.value||'').trim().replace(/[^0-9a-fA-F]/g,'')
 if(raw.length!==6)return toast('请输入 6 位房间口令（0-9、A-F）')
 const targetRoom=raw.toLowerCase().padEnd(32,'0')
 localStorage.setItem('fleur-demo',targetRoom)
 location.hash='#'+targetRoom
 location.reload()
 return true
 }
 if(a==='unlockCase'){sync({...jobContext(),action:'unlock_case',floor:s.currentFloor??1});return true}
 if(a.startsWith('afterSales:')){sync({...jobContext(),action:'resolve_after_sales',mode:a.slice(11)});return true}
 if(a==='toggleCoopDecor'){sync({...jobContext(),action:'toggle_coop_decor'});return true}
 if(a.startsWith('rateCoop:')){sync({...jobContext(),action:'rate_coop',inviteId:a.slice(9)});return true}
 if(a==='recoverAdReward'){recoverAdReward();return true}
 if(a==='cancelAdPending'){adCommand('release_ad',{reservationId:d.adPending.id}).then(()=>sync(null,true)).catch(e=>toast(e.message));return true}
 if(a==='claimOffline'){sync({...jobContext(),action:'claim_offline'});return true}
 if(['openAdRelief','openAdBonus','openAdGacha','openAdRush','openAdAirdrop','openAdFabric','openAdVip','openAdStaffBoost','openAdOfflineDouble','openAdRestockSize','openAdAutoTidy','openAdDesignBonus'].includes(a)){
  const hasTransit=(s.orders||[]).some(q=>!q.arrived)||(s.extOrders||[]).length>0
  const hasGachaUnlock=s.level>=3||s.layout.some(x=>x[0]===9)||(s.owned?.[9]||0)>0
  const hasFabricUnlock=s.level>=2||s.designs.length>BASE_COUNT||(s.wholesalers||[]).includes('W12')
  const needSizeRestock=!!(g&&(g.sizeShortage||(s.shelf[g.i]||0)<=0))
  const canAutoTidy=leftItems().length>0||s.stock.some((n,k)=>n>0&&capacity(k)>s.shelf[k])
  const map={
   openAdRelief:{action:'ad_relief',ok:d.cash<100&&!s.closed&&(d.adReliefLeftToday??2)>0,fallback:'视频暂不可用，可通过清仓或改衣回笼资金'},
   openAdBonus:{action:'ad_daily_bonus',ok:s.closed&&s.bill&&!s.bill.adBonusClaimed&&(d.adBonusLeftToday??1)>0,fallback:'视频暂不可用，可直接开门进入下一天'},
   openAdGacha:{action:'ad_gacha',ok:!s.closed&&hasGachaUnlock&&s.gachaCount<8&&(d.adGachaLeftToday??2)>0,fallback:'视频暂不可用，可选择金币抽取'},
   openAdRush:{action:'ad_rush_promo',ok:!s.closed&&(d.adRushLeftToday??2)>0,fallback:'视频暂不可用，稍后再试'},
   openAdAirdrop:{action:'ad_airdrop_orders',ok:!s.closed&&hasTransit&&(d.adAirdropLeftToday??2)>0,fallback:'视频暂不可用，货单将按原定时间送达'},
   openAdFabric:{action:'ad_fabric',ok:!s.closed&&hasFabricUnlock&&(d.adFabricLeftToday??1)>0,fallback:'视频暂不可用，可直接在面料商处采购'},
   openAdVip:{action:'ad_vip_visit',ok:!s.closed&&s.level>=2&&(d.adVipLeftToday??1)>0,fallback:'视频暂不可用，可通过主题活动招揽 VIP'},
   openAdStaffBoost:{action:'ad_staff_boost',ok:!s.closed&&(s.staff||[]).length>0&&(d.adStaffLeftToday??1)>0,fallback:'视频暂不可用，可通过金币单独特训员工'},
   openAdOfflineDouble:{action:'ad_offline_double',ok:!!(d.offlinePending?.amount>0)&&(d.offlinePending?.eligibleMinutes??d.offlinePending?.minutes??0)>=30&&(d.adOfflineLeftToday??1)>0,fallback:'视频暂不可用，可直接领取基础托管收益'},
   openAdRestockSize:{action:'ad_restock_size',ok:!s.closed&&needSizeRestock&&(d.adRestockSizeLeftToday??1)>0,fallback:'视频暂不可用，可在电脑订货补齐尺码'},
   openAdAutoTidy:{action:'ad_auto_tidy',ok:!s.closed&&canAutoTidy&&(d.adAutoTidyLeftToday??2)>0,fallback:'视频暂不可用，可手动整理试衣间或补架'},
   openAdDesignBonus:{action:'ad_design_bonus',ok:!s.closed&&s.designs.length>BASE_COUNT&&(d.adDesignBonusLeftToday??2)>0,fallback:'视频暂不可用，可在右侧设计台复产'}
  }[a]
  requestRewarded(map.action,map.ok,map.fallback)
  return true
 }
 if(a==='toggleQr'){
 const box=$('#qrCard');if(box){box.hidden=!box.hidden;if(!box.hidden)paintInviteQr()}
 return true
 }
 return false
}

const escHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
let authUser=null,authMeta={taptapLoginAvailable:false,previewSandbox:false},authMode='login',accAuthTab='register',openStep=1,opsDrawerOpen=false,authMsg='',authErr=false,authSwitchOpen=false,guideTab=0,onboardDismissed=false,userCompletedSetup=false

function tapLoginBtnHtml(isBind=false,withDivider=false){
 const avail=!!(authMeta.taptapLoginAvailable||d?.taptapLoginAvailable)
 const isPreview=!!(authMeta.previewSandbox||d?.previewSandbox)&&!window.taptapBridge?.isTapHost?.()
 if(!avail&&!window.taptapBridge?.isTapHost?.())return ''
 const label=isBind?'TapTap 一键绑定当前存档':'TapTap 一键登录'
 return (withDivider?'<div class="authDivider"><span>或快捷登录</span></div>':'')+
  '<button type="button" class="btnTapTap wide" data-a="authTapTap:'+(isBind?'bind':'login')+'"><span class="tapLogo" aria-hidden="true">Tap</span><span>'+label+'</span>'+(isPreview?'<span class="tapPreviewTag">联调</span>':'')+'</button>'
}

function authFormHtml(mode,prefix,showBind){
 const isReg=mode==='register'
 return '<div class="authForm authFormA1">'+
  '<div class="authFieldA1"><label for="'+prefix+'User"><span>账号</span><em id="'+prefix+'UserCnt">0 / 20</em></label><div class="inWrapA1"><input id="'+prefix+'User" class="inA1" type="text" maxlength="20" autocomplete="username" spellcheck="false" autocapitalize="off" autocorrect="off" placeholder="3–20 位字母、数字或下划线"><button type="button" class="inActA1" data-a="clearInput:'+prefix+'User" aria-label="清空账号" hidden><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div></div>'+
  '<div class="authFieldA1"><label for="'+prefix+'Pass"><span>密码</span><em>至少 6 位</em></label><div class="inWrapA1"><input id="'+prefix+'Pass" class="inA1" type="password" maxlength="64" autocomplete="'+(isReg?'new-password':'current-password')+'" spellcheck="false" autocapitalize="off" autocorrect="off" placeholder="请输入密码"><button type="button" class="inActA1" data-a="togglePass:'+prefix+'Pass" aria-label="显示或隐藏密码"><svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg></button></div></div>'+
  (isReg?'<div class="authFieldA1"><label for="'+prefix+'Nick"><span>店长昵称（可选）</span><em>1–12 字</em></label><input id="'+prefix+'Nick" class="inA1" type="text" maxlength="12" placeholder="例如 苏掌柜"></div>':'')+
  (isReg&&showBind?'<label class="authCheck"><input id="'+prefix+'Bind" type="checkbox" checked><span>绑定并继承当前店铺进度（含资金、楼层与员工）</span></label>':'')+
  (authMsg?'<div class="authMsg'+(authErr?' err':'')+'" id="'+prefix+'Msg">'+escHtml(authMsg)+'</div>':'<div id="'+prefix+'Msg"></div>')+
  '<button type="button" class="btnA1Primary wide" data-a="authSubmit:'+mode+'">'+(isReg?'注册并开启云端存档':'登录并读取云端存档')+'</button>'+
 '</div>'
}

function openAuthCardHtml(){
 if(authUser){
  const badge=authUser.provider==='taptap'?'TapTap 账号':authUser.provider==='taptap_preview'?'TapTap 预览账号':'云端账号'
  return '<div class="authLoggedBar"><div><b>已登录 · '+escHtml(authUser.displayName)+'</b><small>'+badge+' · @'+escHtml(authUser.username)+' · 自动云端存档</small></div><button type="button" class="btnA1Link" data-a="authLogout">切换账号</button></div>'
 }
 return '<div class="authTabsA1" role="tablist"><button type="button" data-a="authTab:login" class="'+(authMode==='login'?'picked':'')+'">账号登录</button><button type="button" data-a="authTab:register" class="'+(authMode==='register'?'picked':'')+'">新用户注册</button></div>'+
  authFormHtml(authMode,'openAuth',false)
}

function updateQuickStart(){
 const tip=$('.quickStart small')
 if(tip)tip.textContent=window.singlePreview?'本机存档':authUser?'已登录，自动保存进度':'游客可先玩，换设备前可注册绑定'
}
function refreshAuthUi(){
 updateQuickStart()
 if(page==='开店'){
  if(authUser&&openStep===1){openStep=2;opening();return}
  if($('#openAuthSlot')){$('#openAuthSlot').innerHTML=openAuthCardHtml();return}
  opening();return
 }
 if(page==='account')openPage('account')
}

async function fetchAuthMe(start=false){
 if(window.singlePreview)return null
 try{
  const early=start&&window.startupAccount
  if(start)delete window.startupAccount
  const r=(early&&await early)||(start&&window.gameStartup?await window.gameStartup.read('/auth/me','连接账号'):await fetch('/auth/me',{credentials:'same-origin',priority:'high'}))
  if(!r.ok)return null
  const res=await r.json()
  authMeta={taptapLoginAvailable:!!res.taptapLoginAvailable,previewSandbox:!!res.previewSandbox}
  authUser=res.loggedIn?res.user:null
  return authUser
 }catch{return null}
}

function showAuthInlineError(prefix,msg){
 authMsg=msg;authErr=true
 const el=$('#'+prefix+'Msg')
 if(el){el.className='authMsg err';el.textContent=msg}
 else refreshAuthUi()
}

async function waitIdle(){
 while(busy)await new Promise(r=>setTimeout(r,45))
}

let authPending=false
async function submitAuth(mode){
 if(authPending)return
 const isAccountPage=page==='account'
 const prefix=isAccountPage?(mode==='register'?'accReg':'accLog'):'openAuth'
 const username=($('#'+prefix+'User')?.value||'').trim()
 const password=$('#'+prefix+'Pass')?.value||''
 const displayName=($('#'+prefix+'Nick')?.value||'').trim()
 const bindCurrent=isAccountPage&&!authUser?($('#'+prefix+'Bind')?.checked??true):false
 if(!authUser&&s?.setup&&(mode==='login'||!bindCurrent)&&username&&password&&!confirm('切换账号后可能无法找回当前游客店铺。建议先注册并绑定当前进度。仍要切换吗？'))return
 if(!username||!password){showAuthInlineError(prefix,'请输入账号和密码');return}
 authPending=true
 await waitIdle()
 busy=true
 let okAuth=false,res=null
 const submitBtn=document.querySelector('button[data-a="authSubmit:'+mode+'"]')
 const prevLabel=submitBtn?submitBtn.textContent:''
 if(submitBtn){submitBtn.disabled=true;submitBtn.classList.add('isLoading');submitBtn.innerHTML='<span class="btnSpin" aria-hidden="true"></span><span>正在验证…</span>'}
 try{
  const payload=mode==='register'?{username,password,displayName,bindCurrent,room:invite}:{username,password}
  const r=await fetch(mode==='register'?'/auth/register':'/auth/login',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')},credentials:'same-origin',body:JSON.stringify(payload)})
  res=await r.json()
  if(!r.ok||res.error){showAuthInlineError(prefix,res.error||'操作失败，请重试');return}
  shopEvent('login_success')
  authUser=res.user;authMsg='';authErr=false;authSwitchOpen=false;onboardDismissed=false;okAuth=true
  if(online&&res.user.room&&/^[0-9a-f]{32}$/.test(res.user.room)){
   invite=res.user.room;demoHeaders['X-Boutique']=invite
   localStorage.setItem('fleur-demo',invite)
   history.replaceState(null,'','#'+invite)
  }
 }catch{
  showAuthInlineError(prefix,'网络连接异常，请稍后再试');return
 }finally{
  busy=false;authPending=false
  if(!okAuth&&submitBtn&&submitBtn.isConnected){submitBtn.disabled=false;submitBtn.classList.remove('isLoading');submitBtn.textContent=prevLabel}
 }
 if(okAuth){
  if(page==='account')modal.close()
  if(!await sync(null,true)){location.reload();return}
  if(page==='开店'&&!s?.setup){openStep=2;opening()}
  toast(mode==='register'?(res.migrated?'注册成功！当前店铺进度已绑定至 @'+res.user.username:'注册成功！已登录 @'+res.user.username+'，进度将自动云端存档'):'欢迎回来，'+res.user.displayName+' · 云端进度已恢复')
 }
}

async function doLogout(){
 await waitIdle()
 busy=true
 try{
  const r=await fetch('/auth/logout',{method:'POST',credentials:'same-origin'})
  if(!r.ok||!(await r.json()).ok)throw Error()
 }catch{toast('退出失败，请检查网络后重试');return}finally{busy=false}
 authUser=null;openStep=1;authMsg='';authErr=false;authSwitchOpen=false;onboardDismissed=false;userCompletedSetup=false
 if(online){
  invite=crypto.randomUUID().replaceAll('-','')
  demoHeaders['X-Boutique']=invite
  localStorage.setItem('fleur-demo',invite)
  history.replaceState(null,'','#'+invite)
 }
 if(modal.open)modal.close()
 await sync(null,true)
 toast('已安全退出登录，原账号进度已妥善保存在云端')
}

async function submitTapTapLogin(bindCurrent=true){
 if(authPending)return
 const avail=!!(authMeta.taptapLoginAvailable||d?.taptapLoginAvailable)
 const isPreview=!!(authMeta.previewSandbox||d?.previewSandbox)&&!window.taptapBridge?.isTapHost?.()
 if(!avail){
  toast('TapTap 一键登录需在 TapTap 宿主并完成开发者凭证配置后启用，当前请使用账号或游客登录')
  return
 }
 authPending=true
 await waitIdle()
 busy=true
 let okAuth=false,res=null
 const btnEl=document.querySelector('button[data-a^="authTapTap:"]')
 const prevHtml=btnEl?btnEl.innerHTML:''
 if(btnEl){btnEl.disabled=true;btnEl.classList.add('isLoading');btnEl.innerHTML='<span class="btnSpin" aria-hidden="true"></span><span>正在连接 TapTap…</span>'}
 try{
  let payload=null
  if(window.tap?.login&&typeof window.TAPTAP_AUTH_CONFIG?.exchangeCode==='function'){
   const loginRes=await new Promise((resolve,reject)=>window.tap.login({success:resolve,fail:reject}))
   const signed=await window.TAPTAP_AUTH_CONFIG.exchangeCode(loginRes)
   payload={...signed,bindCurrent}
  }else if(isPreview){
   let pvId=''
   try{
    pvId=localStorage.getItem('fleur-tap-preview-id')||''
    if(!pvId){pvId='pv'+Array.from(crypto.getRandomValues(new Uint32Array(2))).map(n=>n.toString(36)).join('');localStorage.setItem('fleur-tap-preview-id',pvId)}
   }catch{toast('无法保存体验账号，请允许浏览器存储或继续游客经营');return}
   payload={mode:'preview',previewId:pvId,displayName:'TapTap 体验官',bindCurrent}
  }else{
   toast('当前浏览器未检测到 TapTap 宿主，请使用账号或游客模式')
   return
  }
  const r=await fetch('/auth/taptap',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')},credentials:'same-origin',body:JSON.stringify(payload)})
  res=await r.json()
  if(!r.ok||res.error){toast(res.error||'TapTap 登录失败，请重试');return}
  shopEvent('login_success')
  authUser=res.user;authMsg='';authErr=false;authSwitchOpen=false;onboardDismissed=false;okAuth=true
 }catch{
  toast('TapTap 登录连接异常，请稍后再试');return
 }finally{
  busy=false;authPending=false
  if(!okAuth&&btnEl&&btnEl.isConnected){btnEl.disabled=false;btnEl.classList.remove('isLoading');btnEl.innerHTML=prevHtml}
 }
 if(okAuth){
  if(page==='account')modal.close()
  if(!await sync(null,true)){location.reload();return}
  if(page==='开店'&&!s?.setup){openStep=2;opening()}
  toast(res.migrated?'TapTap 登录成功！当前游客店铺已自动绑定云端存档':res.isNew?'TapTap 一键登录成功！布置好第一家店就能开业了':'欢迎回来，'+res.user.displayName+' · TapTap 云端进度已同步')
 }
}

async function doDeleteAccount(){
 const isTap=authUser?.provider==='taptap'||authUser?.provider==='taptap_preview'
 const passEl=$('#delAccPass'),msgEl=$('#delAccMsg')
 const val=(passEl?.value||'').trim()
 if(isTap){
  if(val.toUpperCase()!=='DELETE'){if(msgEl){msgEl.className='authMsg err';msgEl.textContent='请输入 DELETE 确认永久注销 TapTap 绑定账号'};return}
 }else{
  if(!val){if(msgEl){msgEl.className='authMsg err';msgEl.textContent='请输入当前账号密码以确认注销'};return}
 }
 if(!confirm('确认永久注销账号 @'+(authUser?.username||'')+' 并清除全部云端存档？此操作不可撤销！'))return
 await waitIdle()
 busy=true
 try{
  const body=isTap?{confirmTapDelete:true,confirmText:'DELETE'}:{password:val}
  const r=await fetch('/auth/delete',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const res=await r.json().catch(()=>({}))
  if(!r.ok||!res.ok){
   if(msgEl){msgEl.className='authMsg err';msgEl.textContent=res.error||'注销失败，请检查输入后重试'}
   return
  }
 }catch{
  if(msgEl){msgEl.className='authMsg err';msgEl.textContent='网络异常，注销未完成，请稍后重试'}
  return
 }finally{busy=false}
 authUser=null;openStep=1;authMsg='';authErr=false;authSwitchOpen=false;onboardDismissed=false;userCompletedSetup=false
 try{localStorage.removeItem('fleur-ad-consent');localStorage.removeItem('fleur-tap-preview-id')}catch{}
 window.taptapBridge?.setPrivacyConsent?.(false)
 if(modal.open)modal.close()
 await sync(null,true)
 toast('账号已永久注销，云端存档与关联记录已清除')
}

function clearLocalData(){
 if(!confirm('确认清除本机全部单店存档与隐私授权记录？清除后将重新从第 1 天开始。'))return
 try{
  const keys=[]
  for(let i=0;i<localStorage.length;i++){
   const k=localStorage.key(i)
   if(k&&/^(fleur-|rk_|practice|boutique|singlePreview)/i.test(k))keys.push(k)
  }
  for(const k of keys)localStorage.removeItem(k)
 }catch{}
 window.taptapBridge?.setPrivacyConsent?.(false)
 location.reload()
}

function dismissOnboard(openGuide=false,completed=false){
 endCoach();onboardDismissed=true
 const el=$('#onboardPopup');if(el)el.hidden=true
 if(d?.pid)try{localStorage.setItem('rk_guide_seen_'+d.pid,'1')}catch{}
 if(!window.singlePreview&&d&&(!d.guideSeen||(completed&&!d.guideCompleted))){
  const pid=d.pid
  sync({...jobContext(),action:'mark_guide_seen',completed,automatic:true}).then(ok=>{
   if(ok&&completed&&pid===d.pid&&d.guideCompleted&&trialReady()&&!modal.open&&!coach){
    showTrialInvite()
   }
  })
 }
 if(openGuide)openPage('guide')
}

let coach=null
function tourKey(){return 'practice41:'+d.pid+':'+d.at}
const atTill=()=>nearTask('收银')<.75&&!isOutOfReach('收银',...floor3d.pose())
const coachActive=()=>!!(coach&&(!coach.quick||coach.step<3)&&s?.setup&&!activeJob()&&!editingControls&&!d?.flagshipTrial?.active)
const isCoachGuardOn=()=>coachActive()&&!window.floor3d?.work?.active?.()&&!(modal.open&&['guide','帮助','menuTour'].includes(page))
function setCoachLine(tip){
 if(!$('#coachLine'))$('#panel').insertAdjacentHTML('afterbegin','<div id="coachLine"><span class="coachLineTxt"></span><button type="button" class="coachSkipInline" data-a="dismissOnboard">跳过教学</button></div>')
 const txt=$('#coachLine .coachLineTxt')
 if(txt&&txt.textContent!==tip)txt.textContent=tip
}
function isCoachElementAllowed(el){
 if(!el)return true
 if(el.closest('#fleurInspectOverlay'))return true
 if(el.dataset?.a==='dismissOnboard')return true
 if(el.closest('#onboardPopup,#coachLine,#trialBanner,#previewAdDlg,#tapConsentGate,#rotateGate'))return true
 if(el.id==='lessonPin'||el.closest('#lessonPin'))return true
 if(el.classList.contains('practiceFocus')||el.classList.contains('coachAllow'))return true
 if(el.closest('.practiceFocus,.coachAllow'))return true
 return false
}
function coachSpendBlocked(p){
 if(!coachActive()||!p?.action)return false
 const act=p.action
 if(act==='buy')return !(coach.step===5&&+(p.qty||0)<=3)
 if(act==='hire_staff')return !(coach.step===12&&p.role==='cashier')
 if(act==='expand_scale')return coach.step!==13
 return ['buy_ext','fixture','buy_fixture_ext','supplier','sign_wholesaler','buy_fabric','buy_clearance','unlock_catalog','design','reproduce','upgrade_speed','branch','build_floor','train_staff','service_desk','gacha','invite_friend','create_invite_link','expand'].includes(act)
}
function syncCoachLock(){
 document.querySelectorAll('.coachAllow').forEach(n=>n.classList.remove('coachAllow'))
 const locked=isCoachGuardOn()
 document.body.classList.toggle('coachLock',locked)
 modal.classList.toggle('coachModalLock',locked&&modal.open)
 const uiOnly=locked&&!modal.open&&[3,9,10,11,12,13,14].includes(coach.step)
 document.body.classList.toggle('coachUiOnly',uiOnly)
 const bd=$('#coachBackdrop')
 if(bd)bd.hidden=!uiOnly
 if(!locked)return
 if(opsDrawerOpen){
  opsDrawerOpen=false
  const dr=$('#opsDrawer'),ob=$('#opsBtn')
  if(dr)dr.hidden=true;if(ob)ob.setAttribute('aria-expanded','false')
 }
 if($('#warpMenu')&&!$('#warpMenu').hidden){$('#warpMenu').hidden=true;$('#warpBtn')?.setAttribute('aria-expanded','false')}
 if(!modal.open){
  const n=coach.step
  if(n===2||(n>=4&&n<=8))$('#pad')?.classList.add('coachAllow')
  const svcBtn=$('#service button')
  if(svcBtn){
   const allowSvc=(n===2&&atTill())||((n===4||n===5)&&nearTask('电脑')<.75)||((n===6||n===7)&&nearTask('补货')<.75)||(n===8&&carrying()&&floor3d.byRack(carrying().i))
   if(allowSvc)svcBtn.classList.add('coachAllow')
  }
 }
}
function clearPulse(){document.querySelectorAll('.practiceFocus,.coachAllow').forEach(n=>n.classList.remove('practiceFocus','coachAllow'));$('#coachLine')?.remove()}
function coachSave(){try{localStorage.setItem(tourKey(),JSON.stringify(coach))}catch{}}
function startPractice(){
 if(!s?.setup||s.closed||activeJob()){toast('请先开门并结束协作，再开始练习');return}
 if(modal.open)modal.close()
 onboardDismissed=false
 coach={key:tourKey(),step:0,start:floor3d.pose().map(Number),soldBase:s.sold||0}
 coachSave();renderOnboardPopup()
}
function continueStoreLesson(){
 if(!s?.setup||activeJob())return toast('请先开店并结束协作')
 if(modal.open)modal.close()
 onboardDismissed=false
 const hasSold=s.sold>=1||s.ledgerSold?.some(n=>n>0)
 if(!coach||coach.step<10)coach={key:tourKey(),step:s.closed?11:hasSold?10:2,soldBase:s.sold||0}
 coachSave();renderOnboardPopup()
}
function storeLesson(el){
 const floor=s.scale??(s.expanded?1:0),members=s.staff||[]
 const fee=floor===0?200:680
 const step=coach.step
 const lessons={
  10:['核对订单再打烊','已成交 '+s.sold+' 单，且开业首日免租！核对在手订单后即可打烊结算。','clock','关店','查看打烊'],
  11:['查看日结小票','读收入、成本、首日免租和净利润，检查五账平衡，再开门进入第 2 天。','receipt','日报','看日报'],
  12:['招聘第一位员工','现有 ¥'+fmt(d.cash)+'。收银专员招募 ¥180，日薪 ¥80。点击招募会实际扣款。','staff','staff','员工管理'],
  13:['扩大营业面积','先看可用资金和明日开支。首扩享开业补贴价 ¥'+fee+'，确认后不能撤销。','floor','floors','查看扩建'],
  14:['店长上手了 · 菜单与 360° 检视','已完成开店全流程！顶部栏支持「回正」「瞬切」，走近货架按 V（或左下角按钮）可 360° 单品工艺检视，店务菜单还藏有全店检视总台（B）与 3D 人物图鉴（C）。','layout','finish','完成教学']
 }
 const [title,hint,pic,op,label]=lessons[step]
 const work=floor3d.work.active()
 if(work){
  el.hidden=true;clearPulse()
  return
 }
 if(modal.open){
  el.hidden=true
  if(['guide','帮助','account','menuTour'].includes(page)){clearPulse();return}
  let tip='关闭面板，继续「'+title+'」。',focus='exit'
  if(step===10&&page==='经营')tip='看清刚补好的在架数、尺码和当前余额 ¥'+fmt(d.cash)+'。点 × 返回卖场，准备打烊。'
  if(step===10&&page==='关店'){tip='核对营业额与首日免租。确定今天不再接单，再拉下卷帘门。';focus='close'}
  if(step===11&&page==='日报'){tip='净利润 ¥'+fmt(s.bill?.net??0)+'。检查五账与余额，点开门进入第 2 天。';focus='open'}
  if(step===12&&page==='staff'){
   tip=d.cash<180?'资金紧张，关闭面板继续赚钱。':'选择收银专员，点档案中的招募按钮入职。招募 ¥180，另计日薪 ¥80。'
   if(d.cash>=180)focus='hireStaff:cashier'
  }
  if(step===13&&page==='staff')tip='已入职 '+members.length+' 人。核对楼层和日薪，关闭面板去扩建。'
  if(step===13&&page==='floors'){
   const enough=d.cash>=fee
   tip=enough?'选择扩建至 '+(floor===0?156:220)+'㎡，点击即扣 ¥'+fee+'。先留足租金和日薪，暂不建设可关闭。':'还差 ¥'+fmt(fee-d.cash)+'。先关闭面板继续经营。'
   if(enough)focus='expandScale'
  }
  if(step===14&&page==='floors')tip='扩建已生效。核对新面积，关闭面板完成教学。'
  const node=$('#panel [data-a="'+focus+'"]')
  if(node&&!node.classList.contains('practiceFocus')){clearPulse();node.classList.add('practiceFocus');node.scrollIntoView?.({block:'nearest'})}
  setCoachLine(tip)
  return
 }
 if($('#coachLine')||el.dataset.step!==String(step))clearPulse()
 el.hidden=false;el.dataset.step=step
 const sig=[coach.key,step,hint,op,coach.fold].join('|')
 if(el.dataset.rendered===sig)return
 el.dataset.rendered=sig;el.classList.toggle('folded',!!coach.fold)
 const action=(a,t)=>'<button data-a="practice:'+a+'">'+t+'</button>'
 el.innerHTML='<div class="coachTop"><b>'+(coach.quick?((step<6?3:step<10?4:5)+' / 5　'):(step+1)+' / 15　')+title+'</b>'+action('fold',coach.fold?'展开':'收起')+'</div>'+(coach.fold?'':'<div class="coachTrack"><i style="width:'+(coach.quick?(step<6?60:step<10?80:100):(step+1)/15*100)+'%"></i></div><div class="coachBody"><button data-a="practice:book" aria-label="查看图解"><img src="'+fieldBook.src(pic)+'" alt=""></button><span>'+hint+'</span></div><div class="coachActions"><button data-a="dismissOnboard">结束引导</button>'+(step===14?action('tour','菜单与检视导览'):'')+action(op,label)+'</div>')
}

function coachMove(a){
 if(!coach)return
 if(a==='walk'){target='收银';floor3d.goto(...dest(target));return}
 if(a==='till')return visit('收银')
 if(['经营','关店','日报','staff','floors'].includes(a))return openPage(a)
 if(a==='tour')return openPage('menuTour')
 if(a==='route'){
  const destName=coach.step<6?'电脑':coach.step<8?'补货':'rack'
  if(destName==='rack'&&!carrying())return
  target=destName;floor3d.goto(...dest(destName))
 }else if(a==='finish'){dismissOnboard(false,coach.step===14)}
 else if(a==='book'){
  const pics=['walk','walk','checkout','map','pc','pc','cargo','cargo','cargo','finance','clock','receipt','staff','floor','layout']
  fieldBook.choose(pics[coach.step]||'checkout');openPage('guide')
 }else if(a==='fold'){coach.fold=!coach.fold;coachSave()}
 else if(a==='next'){coach.step=Math.min(2,coach.step+1);coachSave()}
 renderOnboardPopup()
}
function endCoach(){
 clearPulse()
 try{localStorage.removeItem(tourKey())}catch{}
 coach=null
 syncCoachLock()
}
// Track local gestures independently from network polling.
setInterval(()=>{
 if(touchPlay()&&coach&&coach.step<2&&!modal.open&&!document.hidden&&!editingControls)renderOnboardPopup()
},150)
function renderOnboardPopup(){
 try{return updateLesson()}finally{markLessonTarget();syncCoachLock()}
}
function markLessonTarget(){
 const el=$('#onboardPopup'),pin=$('#lessonPin')
 if(!pin)return
 pin.hidden=true
 if(!coach||!el||el.hidden||coach.fold||modal.open||editingControls)return
 const n=coach.step
 const act=el.querySelector('.coachActions button:last-child')
 if(!act||act.dataset.a==='practice:book'||act.dataset.a==='practice:next')return
 if(n>=10){act.classList.add('practiceFocus');return}
 if(n!==2&&!(n>=4&&n<=8))return
 const station=n===2?'收银':n<=5?'电脑':n<=7?'补货':'rack'
 if(station==='rack'&&!carrying())return
 const pos=floor3d.lessonPoint?.(station,carrying()?.i)
 if(!pos){act.classList.add('practiceFocus');return}
 const [x,y,side]=pos
 pin.onclick=()=>{if(act.isConnected&&!el.hidden&&!modal.open)act.click()}
 const label=station==='rack'?lineName(carrying().i)+'架':captions[station]
 pin.textContent=(side||'')+(act.dataset.a==='practice:till'?'开始收银':act.dataset.a==='practice:经营'?act.textContent:'前往'+label)
 pin.dataset.side=side?'edge':'here'
 pin.hidden=false
 const margin=pin.offsetWidth/2+12
 const left=Math.max(margin,Math.min(innerWidth-margin,x))
 const top=Math.max(76,Math.min(innerHeight-105,y-44))
 const box=el.getBoundingClientRect()
 pin.style.left=left+'px'
 pin.style.top=(left-margin<box.right&&top-28<box.bottom?Math.min(innerHeight-88,box.bottom+38):top)+'px'
 act.classList.remove('practiceFocus')
}
function updateLesson(){
 const el=$('#onboardPopup')
 if(!el||!d||!window.floor3d)return
 const key=tourKey()
 if(coach&&coach.key!==key){coach=null;clearPulse()}
 if(!coach&&s?.setup)try{const old=JSON.parse(localStorage.getItem(key));if(old?.key===key)coach=old}catch{}
 if(coach&&s?.setup&&!activeJob()&&!editingControls&&floor3d.work.active()){
  el.hidden=true;clearPulse()
  if(floor3d.work.active()==='收银'&&coach.step===3&&!s.ticket&&$('#cue').textContent.includes('等待下一位'))$('#cue').textContent='首单成交！点「离开工位」后去电脑补货。'
  return
 }
 if(coach?.quick&&s?.closed&&!activeJob()){
  dismissOnboard(false,coach.step>=10)
  return
 }
 if(coach?.step>=10&&s?.setup&&!activeJob()&&!editingControls){
  const n=coach.step
  if(s.closed&&n<=10)coach.step=11
  if(!s.closed&&n===11)coach.step=12
  if(coach.step===12&&s.staff?.length)coach.step=13
  if(coach.step===13&&(s.scale||s.expanded))coach.step=14
  if(n!==coach.step){coach.fold=false;coachSave()}
  return storeLesson(el)
 }
 let seen=false
 try{seen=localStorage.getItem('rk_guide_seen_'+d.pid)==='1'}catch{}
 const eligible=(!window.singlePreview||touchPlay())&&!editingControls&&!d?.flagshipTrial?.active&&s?.setup&&!s.closed&&!activeJob()&&!floor3d.work.active()&&
 (coach||(!d.guideSeen&&!seen&&!onboardDismissed&&(authUser||userCompletedSetup||qs.get('v')==='40'||qs.has('guide'))))
 if(!eligible){el.hidden=true;clearPulse();return}
 if(!coach){if(modal.open)return;$('#storyGuide').hidden=true;coach={key,quick:true,step:2,start:floor3d.pose().map(Number),soldBase:s.sold||0};coachSave()}
 const pose=floor3d.pose().map(Number),prior=coach.step
 const order=s.orders.find(q=>q.dueDay==null||q.arrived)
 const stock=s.stock.findIndex((n,i)=>n>0&&capacity(i)>s.shelf[i])
 if(coach.step===0&&Math.hypot(pose[0]-coach.start[0],pose[1]-coach.start[1])>.22){coach.step=1;coach.start=pose}
 if(coach.step===1&&Math.abs(pose[2]-coach.start[2])>.09)coach.step=2
 if(coach.step===2&&s.sold>(coach.soldBase??0))coach.step=3
 if(coach.quick&&coach.step===3)coach.step=4
 if(coach.step===3&&target==='电脑')coach.step=4
 if(coach.step>=3&&coach.step<5&&modal.open&&page==='电脑')coach.step=5
 if(coach.step>=3&&coach.step<=5&&order)coach.step=6
 if(coach.step===6&&!order&&stock<0)coach.step=5
 if(coach.step>=3&&coach.step<=6&&stock>=0&&!order)coach.step=7
 if(coach.step>=3&&carrying()){coach.step=8;coach.sku=carrying().i;coach.qty=s.shelf[coach.sku]}
 if(coach.step===8&&!carrying())coach.step=s.shelf[coach.sku]>coach.qty?9:stock>=0?7:5
 if(coach.quick&&coach.step===9)coach.step=10
 if(coach.step===9&&modal.open&&page==='经营')coach.step=10
 if(prior!==coach.step){coach.fold=false;coachSave()}
 if(coach.step>=10)return storeLesson(el)
 let step=coach.step
 const touch=touchPlay()
 if(step===2){
  const available=g?.ok&&s.arrivals[g.n]+24<=d.now
  const atCounter=atTill()
  const short=carrying()
  const wait=!available
  const hint=short?'先把货上架或退箱，空手再去收银。':!atCounter?'林婉清赶去画展，腰身却松了半寸。点「带我过去」走向收银台。':wait?(g?.ok?'客人正在走来，请在柜台稍候。':'顾客还没选好，先查经营库存和预算。'):'已到柜台！点「开始收银」，拖商品、扫码枪停到变绿再装袋。'
  const op=short?'经营':!atCounter?'walk':wait?'经营':'till'
  const label=short?'查看库存':!atCounter?'带我过去':wait?'查看经营':'开始收银'
  if(modal.open){
   el.hidden=true
   if(['guide','帮助','account','menuTour'].includes(page)){clearPulse();return}
   const tip=page==='经营'?'核对货架现货与顾客预算，点 × 返回收银台。':'点 × 回到卖场，继续「完成第一笔收银」。'
   const node=$('#panel [data-a="exit"]')
   if(node&&!node.classList.contains('practiceFocus')){clearPulse();node.classList.add('practiceFocus')}
   setCoachLine(tip)
   return
  }
  if($('#coachLine')||el.dataset.step!=='2')clearPulse()
  el.hidden=false;el.dataset.step='2'
  const sig=[key,2,coach.fold,atCounter,available,op,hint].join('/')
  if(el.dataset.rendered===sig)return
  el.dataset.rendered=sig;el.classList.toggle('folded',!!coach.fold)
  const action=(name,txt)=>'<button data-a="practice:'+name+'">'+txt+'</button>'
  el.innerHTML='<div class="coachTop"><b>'+(touch?'':'开店实操　')+(coach.quick?(atCounter?'2 / 5　首单收银':'1 / 5　走到柜台'):'3 / 15　完成第一笔收银')+'</b>'+action('fold',coach.fold?'展开':'收起')+'</div>'+
   (coach.fold?'':'<div class="coachTrack"><i style="width:'+(coach.quick&&atCounter?40:20)+'%"></i></div><div class="coachBody"><button data-a="practice:book" aria-label="打开本步图解"><img src="'+fieldBook.src('checkout')+'" alt="完成第一笔收银"></button><span>'+hint+'</span></div>'+
   '<div class="coachActions"><button data-a="dismissOnboard">跳过教学</button>'+(coach.quick?'<button data-a="heirloom">珍宝 360°</button>':action('book','看图解'))+action(op,label)+'</div>')
  return
 }
 const lines={
  0:['向前走两步','苏掌柜：开张啦！第一位客人已在柜台等你，先按住 W 或推左下轮盘走两步。','walk','#pad'],
  1:['转头看柜台','在空白处左右拖动，或按方向键，看向正前方收银台。','walk','#world'],
  3:['打开店铺地图','首单成交入账！货架少了库存，点右上角发光的地图键，再点「电脑」进货补仓。','map','#head [data-a="菜单"]'],
  4:['走近店务电脑','跟着距离提示走，到柜台旁点「店务电脑」或按 E。','pc','#service button'],
  5:['订首批补货','选已配架的首发款，核对 3 件金额后确认订货。会扣游戏金币。','pc','#service button'],
  6:['到后场收货','前往左后场收货台，等货到再点收货。若出现验收按钮，点它入库。','cargo','#service button'],
  7:['扛起一箱货','走近后场收货台，点收货，再点对应款的「扛箱」。','cargo','#service button'],
  8:['补满同款货架','走到对应衣架，向上划一件，或点整箱上货。','cargo','#service button'],
  9:['看看补货结果','点左上角余额，核对在架数量和尺码。','finance','#head [data-a="经营"]'],
 }
 let [title,hint,pic,selector]=lines[step]
 const route=[4,5,6,7,8].includes(step)
 if(touch){
  const touchHints={
   0:'苏掌柜：首单客人已经在等你了！左手向上推轮盘，走两步。',
   1:'用右拇指在画面空白处左右滑动，转向正前方收银台。',
   3:'首单入账了！点右上角发光的地图，再点「电脑」订货补架。',
   4:'正前往柜台。到达后若未打开订货页，点「店务电脑」。',
   5:'点右侧「店务电脑」，核对数量和金额后再下单。',
   6:'点「带我过去」到后场。货到了点右侧收货，再验收入库。',
   7:'点右侧「后场领箱」，再点有库存的款式下方的「扛箱」。',
   8:'点「带我过去」到衣架旁，上划挂一件，或点整箱上货。',
   9:'点顶部显示 ¥ 的余额键，看刚补好的款式和剩余尺码。',
  }
  if(touchHints[step])hint=touchHints[step]
 }
 const ready=route&&(step===8?floor3d.byRack(carrying().i):nearTask(step<6?'电脑':'补货')<.67)
 if(ready&&touch)hint=step===8?'已到货架，点右侧「整箱上货」。':step<6?'已到柜台，点右侧「店务电脑」选货。':step===6&&!order?.arrived?'已到后场，等货到后点「后场领箱」。':'点右侧「后场领箱」，再验收或扛箱。'
 if(route&&!coach.quick&&!modal.open&&step!==8){target=step<6?'电脑':'补货';taskHud()}
 if(modal.open){
  el.hidden=true
  if(coach.quick&&!['菜单','电脑','task'].includes(page)){clearPulse();return}
  if(page==='guide'||page==='帮助'||page==='account'||page==='menuTour'){clearPulse();return}
  let focus=step<=4&&page==='菜单'?'.mapPin[data-a="电脑"]':step===5&&page==='电脑'?'.orderBtn':step===6&&page==='task'?'[data-a^="accept:"]':step===7&&page==='task'?'[data-a="crate'+stock+'"]':null
  if(page==='菜单'&&step<=4)hint='点地图上沿的「电脑」，按距离提示走到柜台订货补架。'
  else if(page==='电脑'&&step===5)hint='选「核心 6」中已有货架的款，核对数量和价格后确认订货。'
  else if(step===6&&page==='电脑')hint='订单已提交。点 × 退出电脑，去后场收货。'
  else if(step===6&&page==='task')hint=order?.arrived?'点「验收并入库」。':'货还在途中，先等到货。'
  else if(step===7&&page==='task')hint='点「扛箱」，接下来去对应衣架。'
  else hint='点 × 回到卖场，继续「'+title+'」。'
  const node=focus&&$(focus)||$('#panel [data-a="exit"]')
  if(node&&!node.classList.contains('practiceFocus')){clearPulse();node.classList.add('practiceFocus')}
  setCoachLine(hint)
  return
 }
 if($('#coachLine'))clearPulse()
 const node=coach.fold||route&&!ready?null:selector==='#world'?null:$(selector)
 if(!node?.classList.contains('practiceFocus')){clearPulse();node?.classList.add('practiceFocus')}
 const sig=[key,step,coach.fold,ready,touch,hint].join('/')
 el.dataset.step=step
 el.classList.toggle('folded',!!coach.fold)
 el.hidden=false
 if(el.dataset.rendered===sig)return
 el.dataset.rendered=sig
 const action=(name,label)=>'<button data-a="practice:'+name+'">'+label+'</button>'
 el.innerHTML='<div class="coachTop"><b>'+(touch?'':'开店实操　')+(coach.quick?((step<6?3:step<10?4:5)+' / 5　'):(step+1)+' / 15　')+title+'</b>'+action('fold',coach.fold?'展开':'收起')+'</div>'+
 (coach.fold?'':'<div class="coachTrack"><i style="width:'+(coach.quick?(step<6?60:step<10?80:100):(step+1)/15*100)+'%"></i></div><div class="coachBody"><button data-a="practice:book" aria-label="打开本步图解"><img src="'+fieldBook.src(pic)+'" alt="'+title+'"></button><span>'+hint+'</span></div>'+
 '<div class="coachActions"><button data-a="dismissOnboard">跳过教学</button>'+action('book','看图解')+(route&&!ready?action('route','带我过去'):step<2?action('next','已会，下一步'):'')+'</div>')
}

let o8Step=0,o8Paused=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||false
const O8_STEPS=[
 {label:'第 1 步',text:'拖起待结衣物放到收银台感应区',webp:'/lessons/placeanim.webp',poster:'/lessons/placestill.webp'},
 {label:'第 2 步',text:'按住扫码枪并对准条码，停到变绿',webp:'/lessons/scananim.webp',poster:'/lessons/scanstill.webp'},
 {label:'第 3 步',text:'扫完进入收款界面，完成后装袋交付',webp:'/lessons/checkoutanim.webp',poster:'/lessons/checkoutstill.webp'}
]
function o8DemoHtml(){
 const cur=O8_STEPS[o8Step]||O8_STEPS[0]
 const mediaSrc=o8Paused?cur.poster:cur.webp
 return '<div class="o8Wrap"><div class="o8Stage"><img id="o8Media" src="'+mediaSrc+'" alt="'+cur.text+'"></div>'+
  '<div class="o8Bar"><div class="o8Prompt"><b id="o8StepLbl">'+cur.label+'</b><span id="o8StepTxt">'+cur.text+'</span></div>'+
  '<div class="o8Ctrls"><div class="o8Dots" role="group" aria-label="演示步骤">'+
  O8_STEPS.map((st,i)=>'<button type="button" class="o8Dot'+(i===o8Step?' on':'')+'" data-a="o8Step:'+i+'">'+(i+1)+'</button>').join('')+
  '</div><button type="button" class="o8PauseBtn" id="o8PauseBtn" data-a="o8TogglePause">'+(o8Paused?'继续演示':'暂停演示')+'</button></div></div>'+
  '<details class="o8Fold"><summary>展开 42 篇完整图解手册与速查目录</summary><div class="o8FoldBody">'+fieldBook.render()+'</div></details></div>'
}
function guideManualHtml(){return o8DemoHtml()}

let legalTab=0
function legalDocHtml(tab=legalTab){
 const tabs=['隐私政策','用户协议','第三方清单','未成年与注销']
 const bodies=[
  '<div class="legalDoc"><b>一、隐私政策（生效日期：2026-12-23）</b>'+
  '<p>1. <b>最小必要收集</b>：单店 H5 模式仅将店铺存档与授权偏好保存在本机浏览器 <code>localStorage</code>，不上传个人身份信息。联机模式注册账号时仅保存您填写的用户名、昵称与加盐哈希密码（不存明文）及游戏经营/好友协作存档。</p>'+
  '<p>2. <b>绝不收集</b>：本游戏不申请也不收集通讯录、相册、摄像头、麦克风或精确 GPS 位置信息。</p>'+
  '<p>3. <b>随时撤回</b>：您可随时在「账号 → 隐私授权与激励广告」关闭授权；拒绝或关闭授权不影响任何正常游玩与通关。</p></div>',
  '<div class="legalDoc"><b>二、用户协议</b>'+
  '<p>1. <b>无内购声明</b>：《人靠衣装》当前版本不包含任何充值、付费货币、付费抽奖或应用内购买项目。</p>'+
  '<p>2. <b>自愿激励视频</b>：日结补贴、旗舰店体验、周转援助、离店加成、缺码调货、面料补给、施工加速、博主探店 8 项福利均由玩家主动点击触发；中途关闭或无广告填充不扣减任何虚拟资产。</p>'+
  '<p>3. <b>开源组件</b>：内置 Three.js 渲染引擎遵循 MIT 开源许可（详见 <code>THREE-LICENSE.txt</code>）。</p></div>',
  '<div class="legalDoc"><b>三、第三方信息共享与 SDK 清单</b>'+
  '<p>遵循「未经同意不初始化」原则：未同意隐私授权前绝不初始化任何第三方广告 SDK。</p>'+
  '<p>· <b>组件名称</b>：TapTap 小游戏激励视频接口（<code>window.tap.createRewardedVideoAd</code>）<br>· <b>运营方</b>：易玩（上海）网络科技有限公司（TapTap）<br>· <b>触发条件</b>：仅在 TapTap 宿主环境且玩家明确同意隐私授权后按需初始化<br>· <b>用途</b>：玩家主动点击激励视频按钮时展示广告，服务端验票后发放游戏内虚拟奖励。</p></div>',
  '<div class="legalDoc"><b>四、未成年人保护与账号注销</b>'+
  '<p>1. <b>适龄与防沉迷</b>：适龄提示 8+，无付费诱导；TapTap 小游戏平台运行期间由平台统一提供实名认证与未成年人防沉迷管控。</p>'+
  '<p>2. <b>账号注销 / 数据清除</b>：云端账号可在「账号」页面输入密码立即永久注销并清除全部云端存档；单店 H5 版可在「账号」页面一键清除本机存档与授权记录。</p>'+
  '<p>3. <b>客服反馈</b>：可通过 TapTap 游戏详情页官方客服/论坛联系开发者，15 个工作日内响应处理。</p></div>'
 ]
 const legalUrl=window.singlePreview?'../legal.html':'/legal.html'
 return '<div class="legalTabs">'+tabs.map((t,i)=>'<button type="button" data-a="legalTab:'+i+'" class="'+(tab===i?'picked':'')+'">'+t+'</button>').join('')+'</div>'+
  bodies[tab]+
  '<div class="actRow left" style="margin-top:8px"><a class="legalExt" href="'+legalUrl+'" target="_blank" rel="noopener">在新页面查看完整版合规文档 ↗</a>'+btn('返回账号与授权','account','btnSoft')+'</div>'
}

function adPrivacyCardHtml(){
 const consented=window.taptapBridge?.isPrivacyConsented?.()||false
 const ready=consented&&adAvailable()
 const inTap=!!window.taptapBridge?.isTapHost?.()
 const leftStr=d?.adBudget?'共 '+Object.values(d.adBudget.slots).filter(x=>x.enabled).length+' 项自愿福利 · 今日还可观看 '+d.adBudget.globalLeft+' 次 · 北京时间 08:00 重置':'福利随经营进度开放'
 return '<div class="cleanCard"><div class="secHead"><b>隐私授权与激励广告（TapTap）</b><span class="pillTag'+(consented?' gold':'')+'">'+(consented?(ready?'已授权 · 广告就绪':'已授权 · 入口已预留'):'未开启广告')+'</span></div>'+
  '<small>本游戏无内购、无开屏/插屏强制广告；所有激励视频仅在您主动点击奖励按钮时触发，拒绝或关闭授权不影响任何正常经营与通关。</small>'+
  '<small>'+leftStr+(inTap?' · TapTap 宿主已识别':' · 当前网页环境')+'</small>'+
  '<div class="actRow left">'+btn(consented?'关闭广告隐私授权':'同意隐私并开启可选激励位','toggleAdConsent',consented?'btnSoft':'gold')+btn('隐私政策与用户协议','legal','btnSoft')+'</div></div>'
}

function accountPanelHtml(){
 if(window.singlePreview){
  return '<div class="cleanCard accent"><b>单人开店 · 本机存档</b><small>当前进度自动保存在本机浏览器中。如需跨设备云端账号存档与好友联机，请使用云端联机版。</small></div>'+
   adPrivacyCardHtml()+
   '<div class="cleanCard"><b>本机数据清除与合规说明</b><small>您可随时查看完整隐私政策、用户协议，或一键清除本机全部存档与授权记录。</small><div class="actRow left">'+btn('隐私政策与用户协议','legal','btnSoft')+btn('清除本机存档与授权记录','clearLocalData','btnDanger')+'</div></div>'
 }
 if(authUser&&!authSwitchOpen){
  const fmCnt=Object.keys(s.floorMeta||{1:1}).length
  const isTap=authUser.provider==='taptap'||authUser.provider==='taptap_preview'
  const provBadge=authUser.provider==='taptap'?'TapTap 已绑定':authUser.provider==='taptap_preview'?'TapTap 预览联调':'云端已同步'
  return '<div class="split2"><div class="splitCol">'+
   '<div class="authBanner"><div><b>'+escHtml(authUser.displayName)+'</b><small>登录账号：@'+escHtml(authUser.username)+' · 玩家 ID：'+(d.pid||'RK-000000')+'</small></div><span class="pillTag gold">'+provBadge+'</span></div>'+
   '<div class="kpiStrip k4"><div class="kpiMini"><b>¥'+fmt(d.cash)+'</b><small>可用资金</small></div><div class="kpiMini"><b>第 '+s.day+' 天</b><small>经营天数</small></div><div class="kpiMini"><b>'+fmCnt+'/8 层</b><small>当前门店</small></div><div class="kpiMini"><b>'+(d.count||1)+' 间</b><small>连锁门店</small></div></div>'+
   '<div class="cleanCard"><b>存档保护说明</b><small>当前所有操作均已实时写入你的云端账号存档。退出登录后，本地浏览器会自动切换为全新游客会话，原账号进度安全保留在服务器，随时重新登录即可恢复。</small></div>'+
   '<div class="cleanCard"><b>账号注销与数据管理</b><small>'+(isTap?'如需永久删除当前 TapTap 绑定存档，请输入 DELETE 确认注销（即时生效，不可恢复）。':'如需永久删除当前账号及全部云端存档，请输入当前密码确认注销（即时生效，不可恢复）。')+'</small><div class="formBar"><input id="delAccPass" type="'+(isTap?'text':'password')+'" maxlength="64" placeholder="'+(isTap?'输入 DELETE 确认注销':'输入当前密码确认注销')+'" aria-label="确认注销">'+btn('永久注销账号','authDelete','btnDanger')+'</div><div id="delAccMsg"></div></div>'+
  '</div><div class="splitCol">'+
   '<div class="cleanCard"><b>账号操作</b><small>需要切换其他账号或退出当前登录？</small><div class="actRow left">'+btn('切换账号登录','authSwitch','green')+btn('安全退出登录','authLogout','btnSoft')+'</div></div>'+
   adPrivacyCardHtml()+
   '<div class="cleanCard"><b>新手与玩法指南</b><small>随时重温完整操作速查、员工收益机制与 8 层扩建说明。</small><div class="actRow left">'+btn('打开玩法说明书','guide','btnSoft','sign')+'</div></div>'+
  '</div></div>'
 }
 const headNotice=authUser?'<div class="authLoggedBar"><div><b>当前已登录 @'+escHtml(authUser.username)+'</b><small>登录新账号将自动保存当前账号并切换至目标存档</small></div><button type="button" class="btnA1Link" data-a="authSwitchCancel">返回当前账号</button></div>':''
 const inTap=!!window.taptapBridge?.isTapHost?.()
 const privBlock='<details class="accPrivacy"'+(inTap?' open':'')+'><summary><span>隐私政策与可选激励说明</span><span>展开</span></summary><div class="accPrivacyBody">'+adPrivacyCardHtml()+'</div></details>'
 return '<div class="accDirect">'+headNotice+
  '<div class="authTabsA1" role="tablist"><button type="button" data-a="accTab:register" class="'+(accAuthTab==='register'?'picked':'')+'">新用户注册</button><button type="button" data-a="accTab:login" class="'+(accAuthTab==='login'?'picked':'')+'">已有账号登录</button></div>'+
  (accAuthTab==='register'?authFormHtml('register','accReg',!authUser):authFormHtml('login','accLog',false))+
  tapLoginBtnHtml(!authUser,true)+
  privBlock+'</div>'
}

let trialInvite=null
function trialReady(){
 return !window.singlePreview&&d?.flagshipTrialEligible&&adAvailable()&&!rewardWait('ad_flagship_trial')&&
  !s.ticket&&!s.cargo&&!floor3d.work.active()&&!watchingReward
}
let trialTimer
function showTrialInvite(){
 clearTimeout(trialTimer)
 trialInvite=d.pid
 renderTrialBanner()
 trialTimer=setTimeout(hideTrialInvite,15000)
}
function syncTrialEntry(){
 const entry=$('#trialEntry')
 if(!entry)return
 entry.hidden=!!(window.singlePreview||!s.setup||!d.flagshipTrialEligible||coach||trialInvite)
 if(!entry.hidden)entry.querySelector('strong').textContent=d.flagshipTrialSpec.revenueRate?'最高 ¥'+d.flagshipTrialSpec.maxBonus:'固定补贴 ¥'+d.flagshipTrialSpec.baseBonus
}
function hideTrialInvite(){
 clearTimeout(trialTimer)
 const tb=$('#trialBanner'),entry=$('#trialEntry')
 const from=trialInvite&&tb?.getBoundingClientRect()
 trialInvite=null
 renderTrialBanner()
 if(from&&entry&&!entry.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const to=entry.getBoundingClientRect()
  const dx=from.left+from.width/2-to.left-to.width/2,dy=from.top+from.height/2-to.top-to.height/2
  entry.animate([{transform:'translate('+dx+'px,'+dy+'px) scale(1.35)'},{transform:'none'}],{duration:300,easing:'ease-out'})
 }
}
function trialPitch(){
 const sp=d.flagshipTrialSpec
 const fixed=!sp.revenueRate||sp.baseBonus===sp.maxBonus
 return '<img class="trialPhoto" src="assets/flagship-day-v1.jpg?v=2" alt="旗舰店实景，鞋包展区与礼服陈列厅">'+
  '<div class="trialCopy"><b>旗舰店限时店长</b><span>5 层展厅 · 6 位员工 · ¥12,000 体验资金</span>'+
  '<strong>'+(fixed?'带回原店固定补贴 ¥'+sp.baseBonus:'带回原店 ¥'+sp.baseBonus+'–'+sp.maxBonus+' 补贴')+'</strong>'+
  '<small>'+(fixed?'终身 1 次，不占日常现金广告日帽。':'保底 ¥'+sp.baseBonus+'，再加净营收的 '+Math.round(sp.revenueRate*100)+'%。')+'<br>限 '+Math.ceil(sp.durationSeconds/60)+' 分钟，打烊或到时自动回店。</small></div>'
}
function flagshipTrialOfferHtml(){
 if(window.singlePreview||!d?.flagshipTrialEligible||coach)return ''
 return '<div class="trialOfferCard"><div class="trialSpread">'+trialPitch()+'</div>'+
  '<small>每人一次，体验资金、货品和员工仅限体验日使用。结束后恢复原店进度。</small>'+
  (adBtn('开始限时体验','openAdFlagshipTrial','gold wide',false)||'<small>视频暂不可用，可以继续经营原店。</small>')+'</div>'
}

let entryView='cover'
function opening(){
 page='开店'
 modal.dataset.screen='开店'
 if(window.singlePreview||authUser)openStep=2
 const isStep2=openStep===2
 const hiddenSelects='<div class="setupHidden"><select id="source"><option value="0">棉禾制衣 · 桃花短衫</option><option value="1">青黛织造 · 青黛半裙</option></select>'+
  '<select id="wall"><option>翡翠绿</option><option>暖陶色</option><option>黛蓝色</option></select>'+
  '<select id="spot"><option>进门左侧</option><option>进门右侧</option><option>店内左后方</option><option>店内右后方</option></select>'+
  '<select id="axis"><option>横向</option><option>纵向</option></select></div>'
 const step1Html='<div class="openCardA">'+
  '<div class="openHeadA"><div><h2>人靠衣装</h2><p>第一步：登录云端存档，或先以游客身份继续</p></div><span class="openStepPill">1 / 2 · 账号入口</span></div>'+
  '<div id="openAuthSlot">'+openAuthCardHtml()+'</div>'+
  '<div class="openBtnGroup">'+
   tapLoginBtnHtml(false,false)+
   '<button type="button" class="btnA1Ghost wide" data-a="openStep:2">以游客身份继续 →</button>'+
  '</div>'+
  '<div class="openFootA"><span>游客可绑定 TapTap 保留进度</span><div class="openFootActs"><button type="button" class="btnA1Link" data-a="openGuideFromOpen">玩法说明</button><button type="button" class="btnA1Link" data-a="legal">隐私协议</button></div></div>'+
 '</div>'
 const step2Html='<div class="openCardA openCardStep2">'+
  '<div class="openHeadA"><div><h2>人靠衣装</h2><p>第二步：布置你的第一家店（首日免租）</p></div><span class="openStepPill">'+(window.singlePreview?'开业布置':'2 / 2 · 首日设置')+'</span></div>'+
  (authUser?openAuthCardHtml():(!window.singlePreview?'<div class="guestStepBar"><span>游客开店 · 随时可绑定 TapTap 保留进度</span><button type="button" class="btnA1Link" data-a="openStep:1">返回登录</button></div>':''))+
  '<div id="setupSummary">桃花短衫 · 翡翠绿 · 进门左侧 · 横向</div>'+
  '<details class="setupOptions"><summary>自定义首日布置</summary><div class="setupCards">'+
  '<div class="setupBlock"><b>首批货源（1F 女装）</b><div class="choiceRow" data-group="Source">'+
  '<button type="button" data-a="pickSource0" class="picked">'+productIcon(0)+'<span>桃花短衫<small>棉禾制衣 · ¥34</small></span></button>'+
  '<button type="button" data-a="pickSource1">'+productIcon(1)+'<span>青黛半裙<small>青黛织造 · ¥46</small></span></button></div></div>'+
  '<div class="setupBlock"><b>1F 初始色调</b><div class="choiceRow wallRow" data-group="Wall">'+
  '<button type="button" data-a="pickWall0" class="picked"><i class="swatchDot" style="background:#1a4b3f"></i>翡翠绿</button>'+
  '<button type="button" data-a="pickWall1"><i class="swatchDot" style="background:#a6634b"></i>暖陶色</button>'+
  '<button type="button" data-a="pickWall2"><i class="swatchDot" style="background:#2b445e"></i>黛蓝色</button></div></div>'+
  '<div class="setupBlock"><b>首组衣架落位</b><div class="spotGrid" data-group="Spot">'+
  '<button type="button" data-a="pickSpot2">左后方</button><button type="button" data-a="pickSpot3">右后方</button>'+
  '<button type="button" data-a="pickSpot0" class="picked">进门左</button><button type="button" data-a="pickSpot1">进门右</button></div></div>'+
  '<div class="setupBlock"><b>陈列方向</b><div class="choiceRow" data-group="Axis">'+
  '<button type="button" data-a="pickAxis0" class="picked"><i class="axisBar"></i>横向陈列</button>'+
  '<button type="button" data-a="pickAxis1"><i class="axisBar vert"></i>纵向陈列</button></div></div></div></details>'+
  '<button type="button" class="btnA1Primary wide" data-a="setup">'+(window.singlePreview?'立即开店营业':'立即开业（¥880 起步，首日免租）')+'</button>'+
  '<div class="openFootA">'+(!window.singlePreview&&!authUser?'<button type="button" class="btnA1Link" data-a="openStep:1">← 返回账号入口</button>':'<span>首日免租 · 随时可重装</span>')+
  '<div class="openFootActs"><button type="button" class="btnA1Link" data-a="openGuideFromOpen">玩法说明</button><button type="button" class="btnA1Link" data-a="legal">隐私协议</button></div></div>'+
 '</div>'
 const front=!isStep2&&entryView!=='form'
 const welcome='<section class="storeEntry"><div><strong>F L E U R</strong><h1>人靠衣装</h1>'+
  (entryView==='cover'?btn('开始游戏　→','entryMenu','green'):
   btn('登录账号','entryLogin')+btn('注册账号','entryRegister')+btn('以游客身份继续','openStep:2'))+'</div></section>'
 $('#panel').innerHTML=hiddenSelects+(front?welcome:'<div class="openingScene entryForm">'+(isStep2?step2Html:step1Html+btn('返回入口','entryMenu','btnSoft'))+'</div>')+'<div id="warn"></div>'
 modal.classList.remove('wideModal')
 modal.classList.add('authNarrow')
 if(!modal.open)modal.showModal()
 document.body.classList.add('dialog-open')
 if(window.taptapBridge?.needsFirstConsent?.())window.taptapBridge.showConsentGate()
 window.__syncRotateGate?.()
}
modal.onclose=()=>{if(!modal.open){document.body.classList.remove('dialog-open');marketGuide=null;floorGuide='';modal.classList.remove('showMarket','pcMode','mapMode','wideModal','authNarrow');if(d&&!s?.setup&&!d.activeInvite){opening();return}renderStoryHud();renderOnboardPopup()}}
modal.oncancel=e=>{if(!s?.setup)e.preventDefault()}
const afterSalesCard=()=>{
 const req=s.afterSales
 if(!req)return ''
 const desc=req.kind==='repair'?'反馈线头微松，申请免费熨烫修边':'试穿 '+req.size+' 码略紧，申请免费更换 '+req.swapTo+' 码'
 return '<div class="cleanCard warn"><div class="row"><b>售后接待 · '+req.guest+'（'+lineName(req.sku)+'）</b><span class="pillTag gold">'+(req.kind==='repair'?'修边':'换码')+'</span></div><small>'+desc+'</small><div class="actRow left">'+btn('免费换码 +¥15','afterSales:exchange','green')+btn('熨烫修边 +'+(s.staff?.some(e=>e.role==='tailor')?'¥20':'¥10'),'afterSales:repair','gold')+btn('无忧退货','afterSales:refund','btnSoft')+'</div></div>'
}
const streetCast=[
 ['cust_qipao_lady','林婉清','今晚画展开幕，想挑一件配翡翠的。'],
 ['user_custom_03','沈微澜','下周要去巴黎看秀，我偏爱复古剪裁。'],
 ['user_custom_06','顾清韵','明天拍杂志封面，想要低调的素色。'],
 ['user_custom_01','林知夏','毕业展那天，要穿得像我的画一样。'],
 ['user_custom_02','陈子谦','下午有面试，想给人干练的第一印象。'],
 ['user_custom_07','陆远舟','要去海边看新店，想穿得轻松些。'],
 ['kid_girl','糖糖','妈妈说演出那天要一起穿漂亮衣服！'],
 ['kid_boy','豆豆','爸爸答应带我出海，我来给他挑件礼物。'],
 ['user_custom_04','沈念安','我在收银台记下了客人的尺码，明天记得备货。'],
 ['user_custom_05','程慕远','把本周热款陈列在入口，路过的人看得见。'],
 ['cust_mystery_vip','墨兰（神秘顾客）','不必打听我是谁。若这件成衣的剪裁与光泽能打动我，整季私定单我都留给你们。'],
 ['staff_stylist','顾清辞','把主推款与丝巾配成一套，客人更容易一眼心动。'],
 ['staff_barista','温知行','刚冲好冷萃与花果茶，客人在歇脚区多留三分钟，成交率就会上去。'],
 ['staff_promoter','苏星禾','街角橱窗换上亮色主推款后，路过驻足的客流明显变多了！'],
 ['staff_tailor','林婉柔','肩线收半分、袖口放一寸，客人穿上身的那一刻最见老店功夫。']
]
const mysteryUnlockedLocal=shop=>!!(shop&&((shop.level||1)>=3||(shop.stories||[]).includes(1)||(shop.floors||1)>=2))
window.checkoutProfile=i=>streetCast[i]?.slice(1)
function castLink(i){
 const person=streetCast[i]
 return person?btn(person[1]+' · 3D 档案','streetCast:'+i,'btnSoft'):''
}
function clockSeconds(n){
 n=Math.max(0,Math.ceil(n))
 return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
}
function dailyOrderHtml(){
 const o=s.dailyOrder
 if(!o||o.day!==s.day)return ''
 const item=o.sku==null?'任意基础款或原创款':lineName(o.sku)+' × 1'
 const rush=o.rushUntil&&!o.done&&!s.closed&&s.clockElapsed<o.rushUntil
 const note=o.rushDone?'限时达成 · 面料卷 +1':rush?'限时加奖 · 剩余 <b data-rush>'+clockSeconds(o.rushUntil-s.clockElapsed)+'</b> 营业时间内成交，额外得 1 卷面料。':o.rushUntil&&!o.done?'加奖已截止，次日开门再来。':''
 const who=streetCast[o.profile]
 return '<div class="cleanCard dailyOrder'+(o.done?' accent':'')+'"><div class="row"><b>每日订单 · '+item+'</b><span class="pillTag">'+(o.done?'已完成 · VIP 积分 +'+o.points:s.closed?'已截止':'打烊前成交 · VIP 积分 +'+o.points)+'</span></div>'+
  (who&&!o.done?'<small>'+who[1]+'说　“'+who[2]+'”</small>':'')+'<small class="rushNote">'+note+'</small></div>'
}
function orderBookHtml(){
 if(window.singlePreview)return ''
 const book=s.orderBook||{},sold=(s.ledgerSold||[]).reduce((a,b)=>a+b,0)
 const badges=[['初次履约',book.total,1],['三日守约',book.best,3],['街坊熟客',book.total,7],['快手店长',s.rushWins,1],['争分夺秒',s.rushWins,5],
 ['第一张小票',sold,1],['衣架常空',sold,20],['百件衣裳',sold,100],['开张满周',s.day,7],['初有口碑',s.level,2],['街区招牌',s.level,5],
 ['第一章',s.stories?.length,1],['故事收藏家',s.stories?.length,7],['贵宾来信',s.commissions?.length,1],['名店委托',s.commissions?.length,6],
 ['初次签到',d.checkin?.total,1],['七次赴约',d.checkin?.total,7],['多层展厅',Object.keys(s.floorMeta||{}).length,2]]
 const units=['订单','连续履约天数','订单','限时单','限时单','售出件数','售出件数','售出件数','营业天数','店铺等级','店铺等级','章节','章节','委托','委托','签到天数','签到天数','楼层']
 return '<details class="ledgerDrawer orderBook"><summary>店铺成就　'+badges.filter(([,v,n])=>v>=n).length+' / '+badges.length+'</summary><div class="badgeWall">'+
 badges.map(([name,v,n],i)=>'<div class="'+(v>=n?'earned':'')+'"><b>'+name+'</b><small>'+units[i]+'　'+Math.min(v||0,n)+' / '+n+'</small></div>').join('')+'</div></details>'
}
function streetJournal(){
 const c=d.checkin,w=d.weeklyStyle
 if(!c||!w)return ''
 const days=c.rewards.map((v,i)=>'<span class="'+(i<c.count?'signed':i===c.count&&!c.claimed?'today':'')+'">第'+(i+1)+'天<b>'+(i<c.count?'已领':'¥'+v)+'</b></span>').join('')
 const mysteryOpen=mysteryUnlockedLocal(s)
 const mysteryCard='<div class="cleanCard'+(mysteryOpen?' accent':'')+'"><div class="row"><b>'+(mysteryOpen?'特殊顾客已解锁 · 墨兰（黑袍鉴赏家）':'神秘顾客传闻 · 待解锁')+'</b><span class="pillTag'+(mysteryOpen?' gold':'')+'">'+(mysteryOpen?'已解锁 · 本人单 +¥45':'Lv.3 或第 2 章解锁')+'</span></div>'+
  '<small>'+(mysteryOpen?'神秘黑袍高定鉴赏家「墨兰」已开启随机暗访（不保证立即到店），仅她本人到店成交时享心理预算 +¥45 与「神秘鉴赏」+¥45（非全部订单）。':'传闻春日街有一位身着黑金刺绣长袍的匿名鉴赏家。将店铺升至 Lv.3、扩建至 2F 或完成剧情第 2 章即可开启她的随机暗访。')+'</small>'+
  '<div class="row">'+castLink(10)+'</div></div>'
 const ch1Note=s.ch1?('<div class="cleanCard'+(s.ch1.result==='success'?' accent':'')+'"><div class="row"><b>首章回访记录 · 林婉清</b><span class="pillTag'+(s.ch1.result==='success'?' gold':'')+'">'+(s.ch1.result==='success'?'已履约（第'+s.ch1.completedDay+'天）':s.ch1.result==='missed'?'已错过 · 下回再约':'待履约 · 第'+s.ch1.promiseDay+'天')+'</span></div><small>'+(s.ch1.choice==='a'?'A 路线 · 桃花短衫暗针收腰（画廊酒会）':'B 路线 · 同事团购桃花短衫 M 码 × 2')+(s.ch1.autoDefault?'（未选 · 按常规备货默认，无专属奖）':'')+'</small></div>'):''
 return shopNotes()+ch1Note+'<div class="cleanCard"><div class="row"><b>春日街 · 七日签到</b>'+(c.claimed?'<b>今日已领 · 明日 ¥'+c.rewards[c.count%7]+'</b>':btn('签到领 ¥'+c.rewards[c.count],'daily_checkin','gold'))+'</div><div class="stampRow">'+days+'</div><small>北京时间零点更新，漏签或满七天后从第一天开始。第 3 天加赠高定面料，第 7 天加赠本店免费特训券。</small></div>'+
 '<div class="split2"><div class="splitCol">'+(dailyOrderHtml()||'<div class="cleanCard">明日开门收到第一封订单。开门后 3 分钟内成交，加送面料。</div>')+
 '<div class="cleanCard"><b>本周流行 · '+w.label+'</b><div class="row">'+productIcon(w.sku)+'<span>'+lineName(w.sku)+' · 在架 '+(s.shelf[w.sku]||0)+' 件</span>'+btn('查看库存','经营','btnSoft')+'</div><small>第 2 个营业日起，主选这款或同版原创时，预算增加 ¥'+w.bonus+'。每周一换款，下周是'+w.next+'。</small></div></div>'+
 '<div class="splitCol"><div class="cleanCard"><b>'+(g.mysteryGuest?'神秘顾客暗访':g.regularSku!=null?'回头客':'下一位顾客')+' · '+(streetCast[g.profile]?.[1]||'新客')+'</b><p>'+(s.dailyOrder?.profile===g.profile?'想买'+lineName(g.i)+' · '+g.size+' 码 · 预算 ¥'+g.budget:'“'+(streetCast[g.profile]?.[2]||'')+'”')+'</p><div class="row">'+castLink(g.profile)+btn('查看 VIP 委托','commissions','green')+'</div></div>'+
 mysteryCard+'<div class="cleanCard"><b>店员建议 · 程慕远</b><small>'+streetCast[9][2]+'</small>'+castLink(9)+'</div></div></div>'+orderBookHtml()
}
function manage(){
 const BD=window.BOUTIQUE_DATA
 const prog=s.reviews%2
 const hero='<div class="boutiqueHero"><div class="heroTop"><div><span class="heroCrest">春日街 · 梧桐洋房高定档案</span><strong>'+escHtml(d.name)+'</strong></div><div class="heroBadges"><span class="pillTag gold">Lv.'+s.level+'</span><span class="pillTag">好评 '+s.reviews+'</span></div></div>'+
  '<div class="heroBarRow"><span>顾客满意度 <b>'+s.satisfaction+'%</b></span><span>下级好评 '+prog+'/2</span></div><div class="xpBar"><i style="width:'+Math.max(8,s.satisfaction)+'%"></i></div></div>'
 const kpis='<div class="kpiStrip k4 boutiqueKpi">'+
  '<div class="kpiMini goldAccent"><b>¥'+fmt(s.sales)+'</b><small>今日营收</small></div>'+
  '<div class="kpiMini"><b>'+s.sold+' 单</b><small>今日成交</small></div>'+
  '<div class="kpiMini"><b>'+(s.vipCount||0)+' 位</b><small>VIP 会员</small></div>'+
  '<div class="kpiMini"><b>¥'+fmt(s.totalSales)+'</b><small>累计营收</small></div></div>'
 const spdLv=d.speedLevel||1,spdList=BD?.SPEED_LEVELS||[],curSpd=spdList[spdLv-1]||{level:1,name:'中速',speed:3.0},nxtSpd=spdList[spdLv]
 const speedBox='<div class="cleanCard boutiqueCard"><div class="row"><div><b>店长移速 · Lv.'+curSpd.level+'（'+curSpd.speed+' m/s）</b><small>'+(nxtSpd?'升至 Lv.'+nxtSpd.level+' 加快巡店补货节奏':'已达满级移速')+'</small></div>'+(nxtSpd?btn('升级 ¥'+nxtSpd.cost,'upgradeSpeed','gold'):'<span class="pillTag gold">满级</span>')+'</div></div>'
 const aud=d.inventoryAudit||{purchased:0,warehouse:0,shelf:0,fitting:0,sold:0,balanced:true}
 const adReliefBtn=adAvailable()&&d.cash<100&&!s.closed&&!s.ticket&&!d.activeInvite&&(d.adReliefLeftToday??2)>0?adBtn('领周转补贴（余 '+(d.adReliefLeftToday??2)+'）','openAdRelief','gold wide'):''
 const adRushBtn=adAvailable()&&!s.closed&&!s.ticket&&!d.activeInvite&&(d.adRushLeftToday??2)>0?adBtn('开启 45 秒限时热潮（余 '+(d.adRushLeftToday??2)+'）','openAdRush','btnSoft wide'):''
 const canTidyNow=leftItems().length>0||s.stock.some((n,k)=>n>0&&capacity(k)>s.shelf[k])
 const adTidyBtn=adAvailable()&&canTidyNow&&!s.closed&&!s.ticket&&!d.activeInvite&&(d.adAutoTidyLeftToday??2)>0?adBtn('一键整理试衣间并补满货架（余 '+(d.adAutoTidyLeftToday??2)+'）','openAdAutoTidy','btnSoft wide'):''
 const offCard=d.offlinePending?.amount>0&&!d.activeInvite?('<div class="cleanCard accent offlineCard"><div class="row"><div><b>离店托管收益待领取 · ¥'+fmt(d.offlinePending.amount)+'</b><small>离店 '+d.offlinePending.minutes+' 分钟，托管团队已备好收益</small></div><span class="pillTag gold">待领取</span></div><div class="actRow left">'+btn('直接领取 ¥'+fmt(d.offlinePending.amount),'claimOffline','green')+(adAvailable()&&!s.ticket&&(d.offlinePending?.eligibleMinutes??d.offlinePending?.minutes??0)>=30&&(d.adOfflineLeftToday??1)>0?adBtn('加成领取 ¥'+fmt(d.offlinePending.amount+Math.min(d.offlinePending.amount,d.adBudget?.cashLeft??0))+'（余 '+(d.adOfflineLeftToday??1)+'）','openAdOfflineDouble','gold'):'')+'</div></div>'):''
 const whLine=offCard+'<div class="cleanCard boutiqueCard"><div class="row"><b>仓储与品牌声望</b><div class="actRow"><span class="pillTag">仓容 '+(d.warehouseUsed??0)+'/'+(d.warehouseCap??240)+'</span><span class="pillTag gold">品牌 Lv.'+(d.brandLevel??s.level)+'</span></div></div>'+(d.cash<0?'<small>当前现金为负，可在右侧清仓回笼资金。</small>':'')+adReliefBtn+adTidyBtn+adRushBtn+'</div>'
 const ledgerBox='<details class="ledgerDrawer"><summary><span>账房明细与库存核对</span><span class="pillTag">'+(aud.balanced?'账实平衡':'待核对')+'</span></summary><div class="ledgerBody">'+auditDetails(aud)+cashLog(s.books?.entries)+'</div></details>'
 const recBox=s.pendingRecovery?.length?'<div class="cleanCard"><b>旧档隔离清单 · '+s.pendingRecovery.length+' 项</b><small>已安全保留，不影响当前营业。</small></div>':''
 const sizeRescueBtn=adAvailable()&&!s.closed&&!s.ticket&&!d.activeInvite&&(g.sizeShortage||(s.shelf[g.i]||0)<=0)&&(d.adRestockSizeLeftToday??1)>0?adBtn('急救调货 '+(g.size||'M')+' 码（余 '+(d.adRestockSizeLeftToday??1)+'）','openAdRestockSize','gold'):''
 const event=s.streetEvent
 const trendLine=event?'<div class="cleanCard"><b>'+escHtml(event.title)+' · '+lineName(event.sku)+'</b><small>主选这款的顾客，预算'+(event.bonus<0?'减少':'增加')+' ¥'+Math.abs(event.bonus)+'。'+(event.bonus<0?'对照预算调整价签。':'记得检查在架库存。')+'</small></div>':''
 const weatherLine=g.weather?'<small>今日'+g.weather+' · 主选款适合'+g.season+'季时，顾客预算多 ¥4</small>':''
 const repeatLine=(streetCast[g.profile]?'<small>'+streetCast[g.profile][1]+'　“'+streetCast[g.profile][2]+'”</small>':'')+(g.regularSku!=null&&(g.regularSku<BASE_COUNT||s.designs[g.regularSku])?'<small>回头客 · 昨天买了'+lineName(g.regularSku)+(g.i===g.regularSku?'，今天想再带一件。':'，今天想看看别款。')+'</small>':'')
 const guestStockReady=(s.orders||[]).some(q=>q.arrived)||((s.stock[g.i]||0)>0&&capacity(g.i)>(s.shelf[g.i]||0))
 const guestNeedRestock=(s.shelf[g.i]||0)<=0||!!g.sizeShortage
 const guestTooExpensive=s.price[g.i]>g.budget
 const guestGuideBtns=(guestNeedRestock?(guestStockReady?btn('去后场补货','补货','green','box'):btn('去电脑订货','电脑','gold','pc')):'')+
  (guestTooExpensive?btn('调价签','editRackLabel:'+g.i,'btnSoft','coin'):'')
 const guestCard=s.arrivals[g.n]+24<=d.now?'<div class="cleanCard warn boutiqueGuest"><div class="row">'+productIcon(s.designs[g.i]?.kind??g.i,s.designs[g.i]?.color)+'<div style="flex:1;min-width:140px"><div class="row"><b>'+(g.reservationId==='CH1_LIN_B'?'预约贵宾 · 林婉清 · 团购桃花短衫 × 2（M 码）':'队首顾客 · '+lineName(g.i)+(g.size?'（'+g.size+' 码）':''))+'</b>'+(g.sizeShortage?'<span class="pillTag warn">缺 '+g.size+' 码'+(g.shortageQty>1?' ×'+g.shortageQty:'')+'</span>':'')+(guestTooExpensive?'<span class="pillTag warn">超出预算</span>':'')+'</div><div class="metaRow">'+(g.segmentName?'<span>'+g.segmentName+'</span>':'')+'<span>预算 ¥'+g.budget+(g.weatherBonus?'（含天气 +¥'+g.weatherBonus+'）':'')+(g.styleBonus?'（周流行 +¥'+g.styleBonus+'）':'')+(g.trendBonus?'（街区 '+(g.trendBonus<0?'−':'+')+'¥'+Math.abs(g.trendBonus)+'）':'')+'</span><span>售价 ¥'+s.price[g.i]+'</span>'+(d.queueStatus?.[g.n]?'<span>耐心 '+d.queueStatus[g.n].seconds+'s</span>':'')+'</div>'+repeatLine+'</div><div class="actRow">'+sizeRescueBtn+guestGuideBtns+btn('送客','skip','btnSoft')+'</div></div></div>':''
 const leftCol='<div class="splitCol">'+hero+kpis+weatherLine+dailyOrderHtml()+trendLine+afterSalesCard()+guestCard+whLine+speedBox+ledgerBox+recBox+'</div>'
 const rightItems=catalog().map(i=>{const cap=capacity(i),pct=cap?Math.min(100,Math.round(s.shelf[i]/cap*100)):0;return '<div class="cleanCard showcaseRackCard"><div class="row" style="align-items:center">'+productIcon(s.designs[i]?.kind??i,s.designs[i]?.color)+'<div style="flex:1;min-width:120px"><div class="row"><b>'+lineName(i)+'</b><span class="pillTag gold">¥'+s.price[i]+'</span></div><small>'+(i<BASE_COUNT?makers[i]:'原创高定')+' · 仓存 '+s.stock[i]+' 件</small><div class="stockBar"><i style="width:'+pct+'%"></i><span>在架 '+s.shelf[i]+' / '+cap+'</span></div>'+sizeStockHtml(i)+'</div><div class="actRow">'+(s.stock[i]>0?btn('清仓','liquidateStock:'+i,'btnDanger'):'')+btn(cap?'调架':'配架','edit','btnSoft')+'</div></div></div>'}).join('')
 const rightCol='<div class="splitCol"><div class="secHead boutiqueSecHead"><b>陈列橱窗与尺码</b><span class="pillTag dark">可用 ¥'+fmt(d.cash)+'</span></div>'+rightItems+transit()+'</div>'
 return '<div class="split2">'+leftCol+rightCol+'</div>'
}
function cashLog(entries){
 const labels={buy:'进货付款',cancel_order:'撤单退款',accept_delivery:'少发退差',rent:'房租',staff_daily:'员工日薪',staff_duty:'员工服务收益',after_sales:'售后处理',ad_relief:'应急周转补贴',ad_daily_bonus:'日结经营补贴',ad_vip_visit:'时尚博主探店大单',offline_earnings:'离店托管收益',ad_offline_double:'双倍托管收益',收银:'收银成交',self_checkout:'自助结账',clearance_liquidate:'清仓回款',supplier:'签约货源',fixture:'添置设施',service_desk:'服务台',hire_staff:'招聘',train_staff:'培训',design:'原创制样',reproduce:'复产',upgrade_speed:'提升移速',裁剪:'改衣'}
 if(!entries?.length)return ''
 return '<details class="v2Audit cashLog"><summary>资金流水 · '+entries.length+' 笔</summary>'+entries.slice().reverse().map(e=>'<div class="cashEntry"><span>'+e.seq+' · '+(labels[e.kind]||'其他收支')+(e.ref?'<small>'+lineName(e.sku)+' × '+e.qty+' · #'+e.ref+'</small>':'')+'</span><b class="'+(e.delta>0?'income':'expense')+'">'+(e.delta>0?'+':'')+fmt(e.delta)+'</b><small>余额 ¥'+fmt(e.balance)+'</small></div>').join('')+'</details>'
}
function orderLog(confirmId){
 const active=s.orders.map(q=>{
  const amount=Math.round(q.unit*q.qty*10)/10,fee=q.deposit||0
  const status=q.arrived?'待验收':q.dueDay?'第 '+q.dueDay+' 天开门到货':'<b data-eta="'+q.at+'">运输中</b>'
  const confirm=q.id===confirmId
  return '<section class="purchaseRow"><div><b>'+lineName(q.i)+' × '+q.qty+'　¥'+fmt(amount)+'</b><small>#'+q.id.slice(-6)+' · '+status+'</small></div>'+
   (q.arrived?'请到门口验收':confirm?btn('保留订单','orderLog')+btn('确认取消','voidOrder:'+q.id,'coral'):btn('取消订单','askVoid:'+q.id))+
   (confirm?'<p>扣除定金 ¥'+fmt(fee)+'，退回 ¥'+fmt(Math.round((amount-fee)*10)/10)+'。取消后无法恢复。</p>':'')+'</section>'
 }).join('')
 const history=(s.orderHistory||[]).slice().reverse().map(q=>'<section class="purchaseRow"><div><b>'+lineName(q.i)+' × '+q.qty+'</b><small>第 '+q.day+' 天 · #'+q.id.slice(-6)+'</small></div><span>'+(q.status==='CANCELLED'?'已取消 · 定金 ¥'+fmt(q.fee):'实收 '+q.received+' 件')+(q.refund?' · 已退 ¥'+fmt(q.refund):'')+'</span></section>').join('')
 const hasPending=s.orders.some(q=>!q.arrived)||(s.extOrders||[]).length>0
 const airBtn=hasPending&&adAvailable()&&!s.closed&&!s.ticket&&!d.activeInvite&&(d.adAirdropLeftToday??2)>0?adBtn('极速空运直达 · 跳过等待（余 '+(d.adAirdropLeftToday??2)+'）','openAdAirdrop','gold wide'):''
 workPanel('采购单',btn('返回选款','backDesk','green','pc')+airBtn+'<h3>待收货</h3>'+(active||'<p>暂无待收货订单</p>')+(history?'<h3>历史记录</h3>'+history:''))
}
function reportDetails(r){
 if(!r?.audit)return ''
 const section=(title,rows)=>'<section class="v2Audit"><b>'+title+'</b>'+rows.map(([k,v])=>'<div class="row"><span>'+k+'</span><b>¥ '+fmt(v)+'</b></div>').join('')+'</section>'
 const flow=r.cashOpen===null?[['期末可用现金',r.cashClose]]:[
  ['期初现金',r.cashOpen],['营业收入',r.sales],['订货付款',-r.orders],['采购退款',r.refunds||0],['房租与薪酬',-r.rent-r.wage],
  ['其他净收支',Math.round((r.cashClose-r.cashOpen-r.sales+r.orders-(r.refunds||0)+r.rent+r.wage)*10)/10],['期末可用现金',r.cashClose]]
 return section('现金流',flow)+cashLog(r.entries)+section('库存资产 · 按成本计价',[['已验收库存',r.assets],['在途及待验',r.incoming],['合计',Math.round((r.assets+r.incoming)*10)/10]])+
 '<section class="v2Audit"><b>经营回顾</b><p>架上缺货率　'+(r.shortage??0)+'%</p><p>畅销款　'+(r.top?lineName(r.top[0])+' × '+r.top[1]:'暂无成交')+'</p><p>架上缺货　'+(r.empty.length?r.empty.map(lineName).join('、')+' · 请及时补货':'无')+'</p>'+
 (r.reputation===null?'<small>旧档缺少期初数据，新营业日起完整记录。</small>':'<p>口碑变化　'+(r.reputation>0?'+':'')+r.reputation+'</p>')+
 (r.advice?.length?'<div class="billAdvice"><strong>经营建议</strong>'+r.advice.map(x=>'<p>· '+x+'</p>').join('')+'</div>':'')+
 (r.cashClose<0?'<strong>现金不足，建议先清仓回款。</strong>':r.net<0?'<strong>今日亏损，检查售价与员工支出。</strong>':'')+'</section>'
}
function auditDetails(a){
 const base='<div class="auditRow"><span>入库 '+(a.purchased??0)+'</span><span>仓存 '+(a.warehouse??0)+'</span><span>在架 '+(a.shelf??0)+'（试衣 '+(a.fitting??0)+'）</span>'+(a.transit!==undefined?'<span>在途 '+a.transit+'</span>':'')+(a.reserved!==undefined?'<span>预留 '+a.reserved+'</span>':'')+'<span>售出 '+(a.sold??0)+'</span></div>'
 return base+(a.rows?a.rows.filter(r=>!r.balanced).map(r=>'<p>'+lineName(r.i)+' 数量不符</p>').join(''):'')
}
function transit(){
 const hasPending=s.orders.some(q=>!q.arrived)||(s.extOrders||[]).length>0
 if(!s.orders.length&&!(s.extOrders||[]).length)return ''
 const airBtn=hasPending&&adAvailable()&&!s.closed&&!s.ticket&&!d.activeInvite&&(d.adAirdropLeftToday??2)>0?adBtn('极速空运直达（余 '+(d.adAirdropLeftToday??2)+'）','openAdAirdrop','gold wide'):''
 return '<div class="transitList">'+s.orders.map(q=>'<div class="transitPill">'+icon('box')+productIcon(q.i)+'<span>'+lineName(q.i)+' × '+q.qty+'</span>'+(q.arrived?'<b>待验收</b>':q.dueDay?'<b>第 '+q.dueDay+' 天开门</b>':'<b data-eta="'+q.at+'"></b>')+'</div>').join('')+((s.extOrders||[]).length?'<div class="transitPill">'+icon('box')+'<span>批发次日货 × '+(s.extOrders||[]).length+' 批</span><b>次日直达</b></div>':'')+airBtn+'</div>'
}
const drawings=[
 '<path d="M15 11L6 16 2 27l9 4 3-6v18h20V25l3 6 9-4-4-11-9-5q-9 9-18 0Z"/><path class="trim" d="M16 12q8 16 16 0M24 20v22M16 37h16"/>',
 '<path d="M14 9h20l8 31q-18 7-36 0Z"/><path class="trim" d="M14 14h20M19 15l-5 26M29 15l5 26M24 15v28"/>',
 '<path d="M19 6h10l1 4 9 4 3 9-8 2-3-6 4 23H13l4-23-3 6-8-2 3-9 9-4Z"/><path class="trim" d="M18 10l11 8v23M23 20h9M23 24h9"/>',
 '<path d="M17 7h14l2 9 9 25q-18 5-36 0l9-25Z"/><path class="trim" d="M15 21h18M12 37q12 4 24 0M21 21l3 5 3-5"/>',
 '<path d="M14 8h20l9 8-4 8-5-3v21H14V21l-5 3-4-8Z"/><path class="trim" d="M18 8l6 11 6-11M14 25h20M20 19v20M28 19v20"/>',
 '<path d="M15 8h18l11 10-5 9-6-4 4 19H11l4-19-6 4-5-9Z"/><path class="trim" d="M16 9l14 14M32 9L21 19M14 25h20M24 25v11"/>',
 '<path d="M6 7h36v34h-3V10H9v31H6Z" fill="#be8c4f"/><path d="M13 15h22l1 18H12Z"/><path class="trim" d="M19 15v18M28 15v18"/><path d="M3 38h42v5H3Z" fill="#8b593b"/>',
 '<path fill="#985c39" d="M6 4h36v40H6Z"/><path d="M10 8h28v29H10Z"/><path class="trim" d="M11 16h26M11 31h26M23 16v15M13 11h9M27 11h7"/>',
 '<path d="M23 33Q-2 22 6 11q9 1 15 12Q12 3 25 2q10 5 2 23 7-16 16-14 3 13-18 22Z"/><path fill="#e1a979" d="M12 28h24l-4 16H16Z"/>',
 '<path fill="#995938" d="M7 27h5v14H7ZM36 27h5v14h-5Z"/><rect x="3" y="16" width="42" height="15" rx="5"/><path class="trim" d="M4 25h40"/>',
 '<rect x="5" y="21" width="38" height="19" rx="3" fill="#8c5838"/><rect x="9" y="13" width="12" height="8" rx="2"/><rect x="27" y="13" width="12" height="8" rx="2"/><path class="trim" d="M5 24h38M15 31h18"/>',
 '<ellipse cx="24" cy="40" rx="13" ry="4" fill="#c7954f"/><path d="M20 11h8l3 10-2 14H19l-2-14Z"/><circle cx="24" cy="7" r="3" fill="#c7954f"/><path class="trim" d="M18 21h12M24 35v5"/>',
 '<rect x="11" y="6" width="26" height="36" rx="4" fill="#21544a"/><rect x="15" y="10" width="18" height="13" rx="2" fill="#d9f0e4"/><path class="trim" d="M16 28h16M16 33h10"/>',
 '<rect x="11" y="24" width="26" height="18" rx="3" fill="#25594e"/><circle cx="24" cy="15" r="11" fill="#e2f3ef"/><circle cx="20" cy="16" r="3" fill="#e56f5c"/><circle cx="27" cy="17" r="3" fill="#f1c557"/><circle cx="24" cy="11" r="3" fill="#5da889"/><circle cx="24" cy="31" r="3" fill="#d3a357"/>',
 '<path d="M14 40V14a10 10 0 0 1 20 0v26Z" fill="#d4e4e7"/><path class="trim" d="M14 40V14a10 10 0 0 1 20 0v26M10 41h28M19 16l6 8"/>',
 '<rect x="11" y="8" width="26" height="33" rx="3" fill="#f3d6dc"/><circle cx="13" cy="14" r="5" fill="#e27b8f"/><circle cx="24" cy="9" r="5.5" fill="#f5a9bc"/><circle cx="35" cy="14" r="5" fill="#d65c78"/><circle cx="15" cy="24" r="4" fill="#fff0e0"/><circle cx="33" cy="24" r="4" fill="#f4b4c4"/><rect x="17" y="20" width="14" height="6" rx="2" fill="#8c3846"/><path class="trim" d="M10 41h28"/>',
 '<rect x="8" y="21" width="32" height="20" rx="3" fill="#235449"/><rect x="6" y="18" width="36" height="5" rx="2" fill="#f6e7cb"/><rect x="11" y="9" width="11" height="9" rx="2" fill="#24312e"/><path d="M27 13h8v5a3 3 0 0 1-3 3h-2a3 3 0 0 1-3-3Z" fill="#fff5e0"/><path class="trim" d="M29 9c0-2 2-2 2-4M33 9c0-2 2-2 2-4"/>'
]
const iconColors=['#d77d68','#58839b','#bf804c','#c999a8','#335147','#a9c1c7','#417567','#32574c','#497550','#b77947','#c97a63','#bf8c54','#2b675b','#e6c779','#9ab8be','#d97890','#3d7063']
window.productIcon=(i,c)=>i>=0&&i<6&&window.BOUTIQUE_DATA?.CATALOG_200?.[i]?catIcon({...window.BOUTIQUE_DATA.CATALOG_200[i],color:c||window.BOUTIQUE_DATA.CATALOG_200[i].color}):'<svg class="mini" viewBox="0 0 48 48" style="fill:'+(c||iconColors[i]||'#58839b')+'">'+drawings[i]+'</svg>'
let featured=6,mktTab='core',extFix=11,marketGuide=null,floorGuide='',editHighlightFixture=-1
function taskJump(act){
 if(!act)return
 marketGuide=null;floorGuide='';editHighlightFixture=-1
 if(act==='task:ch1_promise'){
  if(!s.ch1||s.ch1.result!=='pending')return openPage('commissions')
  if(s.ch1.choice==='a'){
   if((s.currentFloor??1)!==1){toast('改衣台在一楼，请先返回 1F');return openPage('floors')}
   visit('裁剪');toast('林婉清正在左后改衣台等您收半寸暗针（改腰围）');return
  }
  const mCnt=s.sizes?.['0']?.M||0
  if((s.shelf?.[0]||0)<2||mCnt<2){
   pcDept=-1;pcSku=0;nextDelivery=false
   openPage('电脑')
   toast('林婉清团购需 2 件桃花短衫 M 码（当前在架 '+mCnt+' 件 M 码），先在电脑补货吧！')
   return
  }
  visit('收银');return
 }
 if(act==='task:ch4_fixture'){
  const targets=[6,7,9,10]
  const ownedUnplaced=targets.find(k=>(s.owned?.[k]||0)>s.layout.filter(a=>Math.max(0,a[0]-2)===k).length)
  if(ownedUnplaced!==undefined&&!d.work&&!d.activeInvite&&!carrying()){
   editHighlightFixture=ownedUnplaced
   floor3d.edit()
   toast('仓库已有「'+fixtures[ownedUnplaced]+'」· 点底部金色高亮图标放入店里，再点「保存」即完成任务！')
   return
  }
  const order=[9,7,10,6]
  const pick=order.find(k=>fixtureLvls[k]<=s.level&&d.cash>=fixturePrices[k])??order.find(k=>fixtureLvls[k]<=s.level)??9
  mktTab='core';featured=pick+BASE_COUNT
  marketGuide={type:'ch4_fixture',targetIds:[12,13,15,16],text:'任务直达：① 点左侧金色「购入」任一高亮特色设施 → ② 点底部「已拥有 · 去摆放」摆进店里保存即完成！'}
  openPage('商城')
  return
 }
 if(act==='task:ch2_supplier'){
  const cand=[0,1,2,3,4,5].find(i=>!s.suppliers.includes(i)&&supplierLvls[i]<=s.level)??[0,1,2,3,4,5].find(i=>!s.suppliers.includes(i))??1
  mktTab='core';featured=cand
  marketGuide={type:'supplier',targetIds:[cand],text:'任务直达：点左侧金色「签约」按钮签约新合作工坊（当前 '+s.suppliers.length+'/2），签约后可去店务电脑进货！'}
  openPage('商城')
  return
 }
 if(act==='task:comm_fixture'){
  const order=[2,3,8,0,9,7,6]
  const pick=order.find(k=>fixtureLvls[k]<=s.level&&d.cash>=fixturePrices[k])??2
  mktTab='core';featured=pick+BASE_COUNT
  marketGuide={type:'comm_fixture',targetIds:[pick+BASE_COUNT],text:'VIP 委托直达：购入家具设施累计达 6 件（当前 '+s.owned.reduce((a,b)=>a+b,0)+' 件），或去店务电脑解锁童装/饰品款！'}
  openPage('商城')
  return
 }
 if(act==='task:comm_men_floor'){
  if((s.floors||1)<2){
   floorBuildTab='upper';floorStylePick='f_men_british';floorLockConfirm=false;floorGuide='ch6'
   openPage('floors')
  }else{
   pcDept=1;pcWsFilter='';openPage('电脑')
  }
  return
 }
 if(act==='task:ch3_pitch'){openPage('推销');return}
 if(act==='task:ch4_sat'){
  const hasTea=s.layout.some(x=>x[0]===12),teaCd=Math.max(0,Math.ceil((s.teaAt||0)-d.now))
  const hasPhoto=s.layout.some(x=>x[0]===11),photoCd=Math.max(0,Math.ceil((s.photoAt||0)-d.now))
  if(hasTea&&teaCd<=0)return openPage('serve_tea')
  if(hasPhoto&&photoCd<=0)return openPage('photo')
  return openPage('service_desk')
 }
 if(act==='task:ch5_expand'){
  floorBuildTab='upper';floorGuide='ch5'
  openPage('floors')
  return
 }
 if(act==='task:ch6_floors'){
  floorBuildTab='upper';floorGuide='ch6'
  openPage('floors')
  return
 }
 if(act.startsWith('task:level:')){
  const targetLv=+act.slice(11),need=Math.max(1,(targetLv-1)*2-(s.reviews||0))
  if((s.currentFloor??1)!==1){toast('改衣台在一楼，点「1F → 前往」即可回一楼积累好评');return openPage('floors')}
  visit('裁剪')
  toast('升至 Lv.'+targetLv+' 还需 '+need+' 条好评：完成改衣、收银成交或打卡皆可获好评！')
  return
 }
 if(['商城','分店','floors','staff','fashion_show','commissions','poster','推销','service_desk','serve_tea','photo','ambiance','经营','电脑','剧情'].includes(act)){
  openPage(act);return
 }
 if(act==='设计'&&(s.currentFloor??1)!==1){toast('原创设计台在一楼，点「1F → 前往」返回');return openPage('floors')}
 visit(act)
}
function market(){
 const BD=window.BOUTIQUE_DATA
 const prdTabs=(BD?.FIXTURE_CATS||[]).map(c=>[c.key,c.name.replace(/^\d+\./,'')])
 const tabs=[['core','精选'],...prdTabs]
 const tabBar='<div class="deptTabs mktTabs">'+tabs.map(([k,l])=>'<button type="button" data-a="mktTab:'+k+'" class="'+(mktTab===k?'picked':'')+'">'+l+'</button>').join('')+'</div>'
 const guideBanner=marketGuide?'<div class="taskGuideBar"><span>✨ '+marketGuide.text+'</span></div>':''
 if(mktTab==='core'){
  const id=featured,k=id-BASE_COUNT,stock=k>=0,owned=stock?s.owned[k]:+s.suppliers.includes(id)
  const lvl=stock?fixtureLvls[k]:supplierLvls[id],price=stock?fixturePrices[k]:supplierPrices[id]
  const title=stock?fixtures[k]:makers[id],subtitle=stock?fixtureDesc[k]:names[id]+' · 进价 ¥'+cost[id]
  const targets=marketGuide?.targetIds||[]
  const row=(ids)=>ids.map(i=>'<button data-a="preview'+i+'" class="swatch '+(id===i?'chosen':'')+(targets.includes(i)?' taskTarget':'')+'">'+productIcon(i)+'<span>'+(i<BASE_COUNT?makers[i]:fixtures[i-BASE_COUNT])+'</span></button>').join('')
  const needPlace=marketGuide?.type==='ch4_fixture'&&[6,7,9,10].some(fk=>(s.owned?.[fk]||0)>s.layout.filter(a=>Math.max(0,a[0]-2)===fk).length)
  return tabBar+guideBanner+'<div class="bazaar"><div class="showcase"><div class="purse">Lv.'+s.level+'　'+icon('coin')+fmt(d.cash)+'</div><div id="turntable"></div><h3>'+title+'</h3><small>'+subtitle+'</small>'+
  (owned&&!stock?btn('已签约 · 去订货','订货','green','box'):lvl>s.level?'<strong>需 Lv.'+lvl+' · 还差 '+(lvl*2-2-s.reviews)+' 条好评</strong>':btn((stock?'购入':'签约')+' ¥'+price,(stock?'fixture'+k:'supplier'+id),'gold'+(targets.includes(id)?' taskTarget':''),'coin'))+
  '</div><div class="shelves"><b>陈列与服务设施</b><div class="shelfGrid">'+row([6,7,8,9,10,11,12,13,14,15,16])+'</div><b>合作工坊</b><div class="shelfGrid">'+row([0,1,2,3,4,5])+'</div>'+btn(needPlace?'👉 已买好！立即进入 3D 装修摆放':stock?'已拥有 '+owned+' 件 · 去摆放':'进入装修','edit',(needPlace?'gold taskTarget':'green')+' wide','shop')+'</div></div>'
 }
 const list=(BD?.FIXTURES_60||[]).filter(f=>f.prdCat===mktTab)
 if(!list.some(f=>f.id===extFix))extFix=list[0]?.id||0
 const cur=BD.FIXTURES_60[extFix]
 const owned=cur.id<s.owned.length?s.owned[cur.id]:(s.extOwned?.[cur.id]||0)
 const iconIdx=cur.id<11?cur.id+6:(cur.cat==='rack'?6:cur.cat==='cabinet'?7:cur.cat==='mannequin'?11:cur.cat==='service'?12:8)
 return tabBar+guideBanner+'<div class="bazaar"><div class="showcase"><div class="purse">Lv.'+s.level+'　'+icon('coin')+fmt(d.cash)+'</div><div id="turntable"></div><h3>'+cur.name+'</h3><div class="prdMetaPill">'+cur.code+' · '+cur.capRule+'</div><small>'+cur.desc+'</small>'+
 (cur.lvl>s.level?'<strong>需店铺 Lv.'+cur.lvl+' 解锁</strong>':btn('购入 ¥'+cur.price,'buyFix60:'+cur.id,'gold','coin'))+
 '</div><div class="shelves"><b>'+tabs.find(t=>t[0]===mktTab)[1]+'（已拥有 '+owned+' 件）</b><div class="shelfGrid extFixGrid">'+
 list.map(fx=>{const ow=fx.id<s.owned.length?s.owned[fx.id]:(s.extOwned?.[fx.id]||0);return '<button type="button" data-a="pickFix60:'+fx.id+'" class="swatch '+(fx.id===cur.id?'chosen':'')+'">'+productIcon(fx.id<11?fx.id+6:iconIdx,fx.color)+'<span>'+fx.name+'</span><small>¥'+fx.price+(ow?' · ×'+ow:'')+'</small></button>'}).join('')+
 '</div>'+btn('进入 3D 装修摆放','edit','green wide','shop')+'</div></div>'
}
function buildTools(){
 const commands=[['rotate','旋转','M4 9a9 9 0 1 1 1 9M4 2v7h7'],['theme','墙色','M3 4h17v8H3zM8 12v3h4v7'],['remove','收回','M4 8h16v13H4zM2 3h20v5H2zM9 12h6'],['revert','取消','M5 5l14 14M19 5L5 19'],['save','保存','M3 12l6 6L21 5']]
 $('#tools9').innerHTML=commands.map(([a,t,path])=>'<button data-a="'+a+'" aria-label="'+t+'" class="'+(a==='save'?'gold':'')+'"><svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>'+t+'</button>').join('')
}
window.showBuilder=(draft,sel)=>{
 const current=sel>=0?skuOf(draft[sel]):-1
 if(current>=0)$('#merch').value=current
 const extList=(window.BOUTIQUE_DATA?.FIXTURES_60||[]).slice(11).filter(fx=>(s.extOwned?.[fx.id]||0)>0)
 $('#fixtures').innerHTML=fixtures.map((t,i)=>{
 const available=s.owned[i]-draft.filter(a=>Math.max(0,a[0]-2)===i).length
 const hl=editHighlightFixture===i&&available>0
 return '<button aria-label="'+t+'" title="'+t+'" class="'+(hl?'taskTarget':'')+'" data-a="place'+i+'" '+(!available?'disabled':'')+'>'+productIcon(i+BASE_COUNT)+'<em>'+available+'</em></button>'
 }).join('')+extList.map(fx=>{
 const available=(s.extOwned?.[fx.id]||0)-draft.filter(a=>Math.max(0,a[0]-2)===fx.id).length
 return '<button aria-label="'+fx.name+'" title="'+fx.name+'" data-a="place'+fx.id+'" '+(!available?'disabled':'')+'>'+productIcon(fx.cat==='rack'?6:fx.cat==='cabinet'?7:fx.cat==='mannequin'?11:8,fx.color)+'<em>'+available+'</em></button>'
 }).join('')
 const kind=sel>=0?draft[sel][0]:-1
 $('#goods').innerHTML=catalog().map(i=>{
  const why=sel<0?'':ShopDisplay.reason(kind,BOUTIQUE_DATA.CATALOG_200[s.designs[i]?.kind??i])
  return '<button title="'+(why||lineName(i))+'" data-a="wear'+i+'" class="'+(i===current?'chosen':'')+'" '+(why?'style="opacity:.52"':'')+'>'+productIcon(s.designs[i]?.kind??i,s.designs[i]?.color)+(i>=BASE_COUNT?'★':'')+lineName(i).replace('★ ','')+'</button>'
 }).join('')
 const hlHint=editHighlightFixture>=0&&s.owned[editHighlightFixture]-draft.filter(a=>Math.max(0,a[0]-2)===editHighlightFixture).length>0?'👉 点下方高亮「'+fixtures[editHighlightFixture]+'」图标放进店里，再点上方「保存」！':''
 $('#choice').textContent=hlHint||(sel<0?'点设施图标摆放，或点店内实物':slotCap(kind)?'容量 '+slotCap(kind)+' 件 · 点服装换款 · 拖动或点金色落位':'拖动或点金色落位')
}
buildTools()

function handleStore(a){
 if(a.startsWith('preview')){mktTab='core';featured=+a.slice(7);openPage('商城');return true}
 if(/^place\d+$/.test(a)){if(!floor3d.add(+a.slice(5),+$('#merch').value))toast('没有可用设施或空位');return true}
 if(/^wear[0-9]+$/.test(a)){floor3d.dress(+a.slice(4));return true}
 if(/^label[0-9]+$/.test(a)){sync({...frame,action:'label',i:+a.slice(5),name:$('#rename')?.value.trim()||'',value:+$('#tagPrice').value});return true}
 if(a==='quickStart'){
  if(authPending)return true
  if($('#openAuthUser')?.value&&!authUser){toast('请先完成登录或清空账号再以游客开店');return true}
  a='setup'
 }
 if(a==='setup'){
 userCompletedSetup=true
 const spot=$('#spot').selectedIndex
 sync({...jobContext(),action:a,i:+$('#source').value,x:spot%2?3:-3,z:spot>1?-1.5:1,r:$('#axis').selectedIndex,theme:$('#wall').selectedIndex})
 return true
 }
 if(a==='商城'||a==='剧情'){openPage(a);return true}
 if(a==='订货'){modal.close();visit('电脑');return true}
 const m=/^(supplier|fixture|buy|price)(\d+)$/.exec(a)
 if(m){
 const [,act,key]=m,i=+key
 if(act==='buy'){
  if(placingOrder)return true
  placingOrder=true
  const button=$('.pcCart .orderBtn')
  button.disabled=true
  sync({...frame,action:act,i,qty:+$('#qty'+key).value,delivery:nextDelivery?'next_day':'instant',...(coach&&!d.guideSeen&&!d.guideCompleted&&(s.day||1)===1?{tutorial:true}:{})}).finally(()=>{
   placingOrder=false
   if(button.isConnected)priceOrder()
  })
  return true
 }
 sync({...frame,action:act,i,...(act==='price'?{value:+$('#v'+key).value}:{})})
 return true
 }
 return false
}

function toast(t){
 clearTimeout(timer);let el=modal.open?$('#warn'):$('#toast');el.textContent=t;timer=setTimeout(()=>el.textContent='',2800)
}

function set(q,html){let el=$(q);if(el._html!==html){el.innerHTML=html;el._html=html}}
const clockText=m=>[Math.floor(m/60)%24,m%60].map(n=>String(n).padStart(2,'0')).join(':')
const hoursText=()=>clockText(s.hours[0])+' – '+clockText(s.hours[1])+(s.hours[1]<s.hours[0]?' 次日':'')
// A single non-modal line, with encounter history scoped to this shop (derived from STORY_ARCS).
const encounters=STORY_ARCS.map(arc=>arc.encounter)
const storySession=new Set()
let storyUntil=0,storyRetry=0,storyClaim=false,storyShop='',storyStart=0
function storyLine(who,text,chIdx){
 const el=$('#storyGuide')
 if(!el)return
 const idx=Number.isInteger(chIdx)?chIdx:Math.max(0,STORY_CAST.findIndex(c=>who.includes(c.name.slice(0,2))))
 const cast=STORY_CAST[idx%STORY_CAST.length]||STORY_CAST[0]
 el.innerHTML='<img class="sgAvatar" src="'+cast.src+'" alt="'+escHtml(who)+'" decoding="async">'+
  '<div class="sgBody"><div class="sgHead"><b>'+escHtml(who)+'</b><span>'+escHtml(cast.role)+'</span></div><p class="sgText">'+escHtml(text)+'</p></div>'
 el.setAttribute('role','status');el.hidden=false
 storyUntil=performance.now()+6200
}
function storyFree(){
 return s?.setup&&!s.closed&&!document.hidden&&!modal.open&&!editingControls&&!activeJob()&&!carrying()&&window.floor3d?.canTellStory()
}
let celTimer=0
function closeMilestoneCard(){
 clearTimeout(celTimer);celTimer=0
 const box=$('#storyCelebrate')
 if(box){box.hidden=true;box.replaceChildren()}
 document.querySelector('#panel .inModalMilestone')?.remove()
}
function showMilestoneCard(cfg){
 if(!cfg)return
 if(coach&&!onboardDismissed)return
 clearTimeout(celTimer);celTimer=0
 const cast=STORY_CAST[(cfg.castIdx??0)%STORY_CAST.length]||STORY_CAST[0]
 const rewardsHtml=(cfg.rewards||[]).length?'<div class="rwGrid">'+cfg.rewards.map(r=>'<div class="rwCard">'+rewardIcon(r.kind||'upgrade')+'<b>'+escHtml(r.value)+'</b><small>'+escHtml(r.label)+'</small></div>').join('')+'</div>':''
 const dilemmaHtml=cfg.dilemma?('<div class="celDilemma"><div class="celDilHead"><b>本幕剧情抉择（2 选 1）</b><span>'+escHtml(cfg.dilemma.prompt)+'</span></div><div class="celDilBtns">'+
  ['a','b'].map(side=>'<button type="button" class="dilemmaOpt" data-a="celChoice:'+cfg.dilemma.chapter+':'+side+'"><b>'+escHtml(cfg.dilemma.spec[side].title)+'</b><small>'+escHtml(cfg.dilemma.spec[side].sub)+' · '+routeEffect(cfg.dilemma.chapter,side)+'</small></button>').join('')+
 '</div></div>'):''
 const heirloomHtml=cfg.heirloom?.code?('<div class="celHeirloom"><div><b>外婆旧藏 · '+escHtml(cfg.heirloom.name)+'</b>'+(cfg.heirloom.note?'<small>'+escHtml(cfg.heirloom.note)+'</small>':'')+'</div><button type="button" class="gold" data-a="celAct:heirloom:'+escHtml(cfg.heirloom.code)+'">查看 360°</button></div>'):''
 const actionsHtml=(cfg.actions||[]).length?'<div class="celActRow">'+cfg.actions.map(ac=>'<button type="button" class="'+(ac.cls||'gold')+'" data-a="'+(ac.action?'celAct:'+ac.action:'closeCelebrate')+'">'+escHtml(ac.label)+'</button>').join('')+'</div>':''
 const inner='<div class="celRibbon">'+escHtml(cfg.ribbon||'阶段达成')+'<button type="button" class="celClose" data-a="closeCelebrate" aria-label="关闭">×</button></div>'+
  '<div class="celBody"><img class="npcArt celPortrait" src="'+cast.src+'" alt="'+escHtml(cfg.who||cast.name)+'"><div><b>'+escHtml(cfg.title||'')+'</b><small>'+escHtml(cfg.subtitle||'')+'</small></div></div>'+
  (cfg.quote?'<p class="celQuote">“'+escHtml(cfg.quote)+'”</p>':'')+
  rewardsHtml+heirloomHtml+dilemmaHtml+
  (cfg.nextHint?'<div class="celNext"><b>下一步：</b>'+escHtml(cfg.nextHint)+'</div>':'')+
  actionsHtml
 if(modal.open){
  document.querySelector('#panel .inModalMilestone')?.remove()
  const card=document.createElement('div')
  card.className='inModalMilestone'
  card.innerHTML=inner
  const headRow=$('#panel > .row')
  if(headRow)headRow.after(card)
  else $('#panel')?.prepend(card)
  if(cfg.autoCloseMs)celTimer=setTimeout(closeMilestoneCard,cfg.autoCloseMs)
  return
 }
 const box=$('#storyCelebrate')
 if(!box)return
 box.innerHTML=inner
 box.hidden=false
 if(cfg.autoCloseMs)celTimer=setTimeout(closeMilestoneCard,cfg.autoCloseMs)
}
window.showMilestoneCard=showMilestoneCard
function renderServiceHint(){
 const host=$('.play')
 if(!host)return
 const need=s?.setup&&!s.closed&&!coach&&!d.activeInvite&&s.afterSales
 let hint=$('#serviceHint')
 if(!need){hint?.remove();return}
 if(!hint){
  hint=document.createElement('button')
  hint.id='serviceHint';hint.dataset.a='service_desk'
  hint.innerHTML=staffPortrait('cashier','sm')+'<span>有顾客需要售后　›</span>'
  host.append(hint)
 }
}
let stationDockOpen=false
function renderStationDock(){
 const host=$('.play')
 if(!host)return
 const show=s?.setup&&!s.closed&&!d.activeInvite&&!d.work
 let dock=$('#stationDock')
 if(!show){dock?.remove();return}
 if(!dock){
  dock=document.createElement('aside')
  dock.id='stationDock'
  dock.className='stationDock'
  dock.setAttribute('aria-label','快捷工位')
  host.append(dock)
 }
 dock.classList.toggle('collapsed',!stationDockOpen)
 const listHtml=stationDockOpen?'<div class="stationList">'+
  '<button type="button" data-a="warp:收银">收银台</button>'+
  '<button type="button" data-a="warp:裁剪">改衣台</button>'+
  '<button type="button" data-a="电脑">店务电脑</button>'+
  '<button type="button" data-a="warp:设计">设计台</button>'+
 '</div>':''
 const nextHtml='<button type="button" class="stationHead" data-a="toggleStationDock" aria-expanded="'+stationDockOpen+'"><span>'+(stationDockOpen?'店内工位':'工位')+'</span><em>'+(stationDockOpen?'×':'▴')+'</em></button>'+listHtml
 if(dock._html!==nextHtml){dock._html=nextHtml;dock.innerHTML=nextHtml}
}
function renderStoryHud(){
 renderServiceHint()
 renderStationDock()
 const el=$('#storyGuide'),now=performance.now()
 if(!el||!s||!window.floor3d)return
 const track=$('#chapterTrack')
 const chapter=activeStoryIdx(),story=storiesData[chapter],steps=story?.steps()||[]
 const next=steps.find(step=>!step.ok)
 track.hidden=!storyFree()||!!(coach&&!onboardDismissed&&!(coach.quick&&coach.step>=3&&coach.fold))
 if(!track.hidden){
  const commTotal=(window.BOUTIQUE_DATA?.COMMISSIONS||[]).length,commDone=(s.commissions||[]).length,commReady=readyCommissions()
  const compact=innerHeight<=560||innerWidth<=700
  const pendingChoiceIdx=(s.stories||[]).find(i=>STORY_DILEMMAS[i]&&!s.storyChoices?.[i]&&!window.singlePreview)
  const ch1Due=d.at===0&&s.ch1?.result==='pending'&&s.day===s.ch1.promiseDay&&!d.work&&!d.activeInvite
  const needFirstStaff=s.level>=2&&!(s.staff?.length)&&!d.work&&!d.activeInvite
  track.classList.toggle('belowCoach',!!coach?.fold)
  track.dataset.collapsed=guideCollapsed?'1':'0'
  const key=[compact,coach?.fold,s.currentFloor,chapter,steps.map(st=>+!!st.ok),guideCollapsed,commDone,commReady,pendingChoiceIdx??-1,+ch1Due,s.ch1?.choice||'',+needFirstStaff].join('/')
  if(track.dataset.key!==key){
   track.dataset.key=key
   const foldedCount=(ch1Due?1:0)+(pendingChoiceIdx!==undefined?1:0)+(needFirstStaff?1:0)+(!story&&commTotal&&commDone<commTotal?1:0)+((s.currentFloor??1)===1?1:0)+(story?1:0)
   const dotHtml=guideCollapsed&&foldedCount?'<i class="trackBrassDot" aria-hidden="true"></i>':''
   const ch1Btn=ch1Due&&!guideCollapsed?'<button class="commRow ready" data-a="task:ch1_promise">'+(s.ch1.choice==='a'?'林婉清今日到店 · 暗针收腰 ›':'林婉清今日团购 · 桃花短衫 M×2 ›')+'</button>':''
   const choiceBtn=pendingChoiceIdx!==undefined&&!guideCollapsed?'<button class="commRow ready" data-a="openStoryChoice:'+pendingChoiceIdx+'">第'+(pendingChoiceIdx+1)+'章经营抉择待选 ›</button>':''
   const staffBtn=needFirstStaff&&!guideCollapsed?'<button class="commRow" data-a="staff">雇佣首位员工分担店务 ›</button>':''
   const commBtn=!story&&!guideCollapsed&&commTotal&&commDone<commTotal?'<button class="commRow'+(commReady?' ready':'')+'" data-a="commissions">'+(commReady?'VIP 委托 · 可领 '+commReady+' 项赏金 ›':'VIP 委托 '+commDone+'/'+commTotal+' ›')+'</button>':''
   track.innerHTML='<button class="trackMain" data-a="剧情">'+(story?(compact?story.title.split(' · ').pop():story.title)+' <em>'+steps.filter(st=>st.ok).length+'/'+steps.length+'</em>':'七章完结 · 剧情回顾')+'</button>'+
    (story?'<button class="trackToggle" data-a="toggleGuide" aria-label="展开或收起任务">'+dotHtml+(guideCollapsed?'▾':'▴')+'</button>':'')+
    (story&&!guideCollapsed?'<button class="trackSub" data-a="'+(next?'guideNext':'剧情')+'">'+(next?next.text+' ›':'本章目标达成 · 查看奖励 ›')+'</button>':'')+
    ch1Btn+choiceBtn+staffBtn+commBtn+((s.currentFloor??1)===1&&!guideCollapsed&&!(compact&&coach?.fold)?'<button class="commRow" data-a="heirloom">'+(compact?'传家珍宝 · 360°':'外婆的传家珍宝 · 360°')+'</button>':'')
  }
 }
 const shop=[invite,d.at].join('.')
 if(shop!==storyShop){storyShop=shop;storyStart=now;storyUntil=0;storyRetry=0}
 if(trialInvite||d.flagshipTrial?.active||(coach&&!onboardDismissed)){
  el.hidden=true
  return
 }
 const free=storyFree()
 el.hidden=!free||now>=storyUntil
 if(!free||now<storyUntil+850||now-storyStart<1800||storyClaim||busy)return
 const beatKey=k=>'boutique.beat.v1.'+shop+'.'+k
 const beatSeen=k=>{try{return !!localStorage.getItem(beatKey(k))}catch{return false}}
 const markBeat=k=>{try{localStorage.setItem(beatKey(k),'1')}catch{}}
 const celOpen=!$('#storyCelebrate')?.hidden
 if(!celOpen&&(s.stories.includes(0)||(s.day||1)>=2)&&!s.stories.includes(1)&&!beatSeen('inspect360')){
  markBeat('inspect360')
  showMilestoneCard({
   ribbon:'💎 剧情切入 · 传家珍宝与 360° 工艺检视',
   castIdx:0,
   title:'外婆留下的传家手镯与全店工艺',
   subtitle:'苏掌柜 · 春日街老裁缝',
   quote:'开店站稳脚跟啦！外婆留下的 18 件传家珍宝，还有店内 280+ 款成衣鞋包，都能 360° 近距离看光泽与走线——走近任意货架按 V，或点下方入口就能立刻鉴赏！',
   nextHint:'随时可点左侧「外婆的传家珍宝」或右上角「店务 → 360° 全店检视台 (B)」。',
   actions:[{label:'鉴赏传家珍宝 360°',action:'heirloom',cls:'gold'},{label:'全店检视台 (B)',action:'openMasterInspect',cls:'green'},{label:'稍后再看',action:'',cls:'btnSoft'}]
  })
  return
 }
 if(!celOpen&&s.level>=2&&!(s.staff?.length)&&!s.stories.includes(2)&&beatSeen('inspect360')&&!beatSeen('staffHire')){
  markBeat('staffHire')
  showMilestoneCard({
   ribbon:'👥 剧情切入 · 组建你的第一支班底',
   castIdx:0,
   title:'生意红火，该招募首位员工了！',
   subtitle:'苏掌柜 · 经营顾问',
   quote:'升到 Lv.2 后客流越来越旺，一人收银又补货会忙不过来！去「员工管理」招一位收银专员或陈列理货员吧——入职后会自动巡店创收，以后开连锁分店也要靠员工托管本店哦！',
   nextHint:'推荐先招「收银专员 ¥180」或「陈列理货员 ¥160」，入职后还能点「看服务」近距离跟拍TA工作！',
   actions:[{label:'👉 立即去招募首位员工',action:'staff',cls:'gold'},{label:'稍后再看',action:'',cls:'btnSoft'}]
  })
  return
 }
 const ch=activeStoryIdx()
 if(ch<0)return
 const [npc,intro,place,line]=encounters[ch]
 const near=nearTask(place)<2.15,ready=storyReadyLocal(ch)
 const key='boutique.story.34.'+shop+'.'+ch+'.'
 function once(event,text){
  const id=key+event
  if(storySession.has(id))return false
  try{if(localStorage.getItem(id)){storySession.add(id);return false}
   localStorage.setItem(id,'1')}catch{}
  storySession.add(id);storyLine(npc,text,ch);return true
 }
 if(once('intro',ch===0&&!ready&&steps[1].ok?'首单完成了！来改衣台帮客人收边，赢得好评。':ready?'这一步做得漂亮，街坊们都看见了！':intro))return
 if(ready&&now>=storyRetry){
  storyClaim=true;storyRetry=now+15000
  sync({...jobContext(),action:'story',chapter:ch,automatic:true}).finally(()=>{storyClaim=false})
  return
 }
 if(!ready&&near&&once(place,line))return
 if(ch===0&&s.sold>=1&&!ready&&!near&&!(s.cut||s.reviews))once('sold','第一单成交了！左后方还有一位客人等着改衣。')
}
setInterval(renderStoryHud,350)
function renderTrialBanner(){
 const tb=$('#trialBanner')
 if(!tb)return
 const tr=d?.flagshipTrial
 syncTrialEntry()
 if(trialInvite&&trialInvite===d?.pid&&trialReady()&&!modal.open&&!coach){
  if(tb.dataset.sig!=='invite'){
   tb.hidden=false
   $('#storyGuide').hidden=true
   tb.dataset.sig='invite'
   tb.innerHTML=trialPitch()+'<div class="trialActions"><button class="gold" data-a="openAdFlagshipTrial">看广告体验</button>'+
    '<button class="btnSoft" data-a="laterTrial">稍后再看</button><small>入口保留在顶部「旗舰店」</small></div>'
  }
  return
 }
 trialInvite=null
 syncTrialEntry()
 if(tr?.active){
  tb.hidden=false
  tb.classList.toggle('done',!!tr.closed)
  const left=Math.max(0,Math.ceil(tr.expiresAt-d.now))
  if(left<=60&&!tb.classList.contains('urgent')&&!modal.open)toast('旗舰店还剩不到一分钟，补贴将自动带回原店')
  tb.classList.toggle('urgent',left<=60)
  if($('#trialLeft'))$('#trialLeft').textContent=clockSeconds(left)
  const sig=[tr.trialSold,tr.trialProfit,tr.bonusEstimate,tr.closed].join('|')
  if(tb.dataset.sig!==sig){
   tb.dataset.sig=sig
   tb.innerHTML='<div class="tbInfo"><b>'+('旗舰店剩余 <time id="trialLeft">'+clockSeconds(left)+'</time> · 到时或打烊自动回店')+'</b><span>已售 '+tr.trialSold+' 件 · 净营收 ¥'+fmt(tr.trialProfit)+' · 可带走创业补贴 <em>+¥'+fmt(tr.bonusEstimate)+'</em> / ¥'+tr.maxBonus+'</span></div>'+
    '<button type="button" class="gold" data-a="finishFlagshipTrial">'+(tr.returning?'结束体验 · 返回原店':'结束体验 · 带资金开新店')+'</button>'
  }
 }else{
  tb.hidden=true
  tb.classList.remove('urgent')
  if(tb.dataset.sig)tb.replaceChildren()
  tb.dataset.sig=''
 }
}

let showcaseAuto=false,inviteJoinTried=false
function draw(){
 window.__mysteryUnlocked=mysteryUnlockedLocal(s)
 window.fleurCastBook?.refreshCount?.()
 if(window.floor3d)floor3d.update(d)
 if(!s.setup&&!showcaseAuto&&(wantShowcase||wantStarter)){
  showcaseAuto=true;sync({...jobContext(),action:wantShowcase?'showcase':'starter'});return
 }
 if(wantInviteToken&&!inviteJoinTried){
  inviteJoinTried=true;sync({...jobContext(),action:'join_invite_link',token:wantInviteToken});return
 }
 if(!s.setup&&!d.activeInvite&&!modal.open)opening()
 if((s.setup||d.activeInvite)&&page==='开店'&&modal.open)modal.close()
 renderTrialBanner()
 if(modal.open&&page==='task'&&modal.dataset.subpage==='restock'){
  const restockSig=[s.orders.map(q=>(q.id||q.i)+':'+!!q.arrived).join(','),s.stock.join(','),s.shelf.join(',')].join('|')
  if(modal.dataset.restockSig!==restockSig)atTask('补货')
 }
 for(const el of document.querySelectorAll('[data-eta]')){
 const sec=Math.ceil(+el.dataset.eta-d.now)
 el.textContent=sec>0?sec+'s':'已送达'
 }
 if(!window.floor3d){
  if(window.firstFloor&&!window.singlePreview){
   try{firstFloor.show(d)}catch(error){console.warn('First floor unavailable',error);firstFloor.finish()}
   window.dispatchEvent(new Event('firstplay'))
  }
  return
 }
 if(!window.fullShopReady){
  window.fullShopReady=true
  shopEvent('store_ready_ms',undefined,Math.min(600000,Math.round(performance.now())))
  $('#load').style.display='none'
  window.dispatchEvent(new Event('shopready'))
 }
 const minute=s.closed?s.hours[1]:Math.floor(s.hours[0]+(s.clockElapsed??0))
 const spd=s.clockSpeed??1
 const spdBadge=s.closed?'':spd===0?'⏸':spd+'×'
 const q=d.queueStatus?Object.keys(d.queueStatus).length:Math.max(0,s.arrivals.filter(t=>t+24<=d.now).length-g.n)
 const status=d.activeInvite?('协店·'+d.activeInvite.service):d.work?d.work.role:s.closed?'已打烊':s.peak?'高峰':spd===0?'已暂停':'营业中'
 const pendingSocial=(d.friendRequests?.length||0)+(d.incomingInvites?.length||0)
 const bgmOn=window.sfx?.state().bgm
 if(!editingControls){
  if(!$('#head').dataset.built){
   $('#head').dataset.built='1'
   $('#head').innerHTML='<div class="hudCluster">'+
     '<button type="button" class="hudSeg" data-a="时间" title="营业时间与变速"><i class="led" id="clkLed"></i><span id="clkTxt"></span></button>'+
     '<i class="hudSep" aria-hidden="true"></i>'+
     '<button type="button" class="hudSeg hudCash" data-a="经营" title="经营总览与账务"><span id="satTxt"></span></button>'+
     '<i class="hudSep" aria-hidden="true"></i>'+
     '<button type="button" class="hudSeg hudFloor" id="flBtn" data-a="floors" title="8层扩建与电扶梯"><span id="flTxt">1F</span><em id="brTxt"></em></button>'+
    '</div>'+
    '<div class="hudRight">'+
     '<button type="button" class="h1Btn" id="trialEntry" hidden data-a="trialDetails" aria-label="旗舰店限时广告体验与补贴详情"><em class="trialAdBadge">广告</em><span>旗舰体验</span><strong></strong></button>'+
     '<button type="button" class="h1Btn" id="recenterBtn" data-a="recenterView" title="一键回正水平视角（防眩晕）" aria-label="回正视角"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="2"/></svg><span class="h1Lbl">回正</span></button>'+
     '<button type="button" class="h1Btn" id="warpBtn" data-a="toggleWarpMenu" aria-expanded="false" title="快捷瞬切店内工位" aria-label="快捷传送"><svg viewBox="0 0 24 24"><path d="M13 2 3 14h7l-1 8 10-12h-7Z"/></svg><span class="h1Lbl">瞬切</span></button>'+
     '<button type="button" class="h1Btn" data-a="菜单" aria-label="店铺地图">'+icon('map')+'<span class="h1Lbl">地图</span></button>'+
     '<button type="button" class="h1Btn h1OpsBtn" id="opsBtn" data-a="toggleOpsDrawer" aria-expanded="false" aria-label="店务菜单">'+
      '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg><span class="h1Lbl">店务</span><em class="opsDot" id="opsDot" hidden></em>'+
     '</button>'+
    '</div>'+
    '<div class="warpMenu" id="warpMenu" hidden role="menu" aria-label="店内快捷瞬切">'+
     '<div class="opsSecTitle">一键直达工位（防迷路）</div>'+
     '<div class="warpGrid">'+
      '<button type="button" data-a="warp:收银">收银台</button>'+
      '<button type="button" data-a="warp:展区">展区中心</button>'+
      '<button type="button" data-a="warp:裁剪">改衣台</button>'+
      '<button type="button" data-a="warp:设计">设计台</button>'+
      '<button type="button" data-a="warp:补货">后场收货</button>'+
      '<button type="button" data-a="warp:电梯">电梯 / 门口</button>'+
     '</div>'+
    '</div>'+
    '<div class="opsDrawer" id="opsDrawer" hidden role="menu" aria-label="店务功能抽屉">'+
     '<div class="opsSecTitle">账号与店务</div>'+
     '<button type="button" id="authBtn" data-a="account" title="账号与存档管理">'+icon('people')+'<span id="authTxt">登录</span></button>'+
     '<button id="journalBtn" data-a="journal" hidden>'+icon('gift')+'<span id="journalLabel"></span></button>'+
     '<button type="button" id="staffBtn" data-a="staff">'+icon('shirt')+'<span>员工与排班</span></button>'+
     '<button type="button" id="branchBtn" data-a="分店">'+icon('shop')+'<span>连锁分店地图</span></button>'+
     '<button type="button" id="friendBtn" data-a="联机">'+icon('people')+'<span id="frTxt">好友协作</span></button>'+
     '<button type="button" id="showBtn" data-a="fashion_show">'+icon('crown')+'<span>主题活动与走秀</span></button>'+
     '<button type="button" data-a="剧情">'+icon('star')+'<span>花间物语与委托</span></button>'+
     '<div class="opsSecTitle">图鉴与设置</div>'+
     '<button type="button" id="guideBtn" data-a="guide">'+icon('sign')+'<span>玩法说明书</span></button>'+
     '<button type="button" data-a="menuTour">'+icon('sign')+'<span>菜单与功能导览</span></button>'+
     '<button type="button" data-a="openCastBook">'+icon('people')+'<span>3D 人物图鉴 (C)</span></button>'+
     '<button type="button" data-a="openMasterInspect">'+icon('bag')+'<span>360° 全店检视台 (B)</span></button>'+
     '<button type="button" id="perkBtn" data-a="perks">'+icon('video')+'<span id="perkTxt">店铺福利</span></button>'+
     '<button type="button" id="audioBtn" data-a="audio">'+icon('music')+'<span>音乐与音效</span></button>'+
     '<button type="button" id="showcaseDrawerBtn" data-a="openShowcaseTab" hidden>'+icon('crown')+'<span>打开满配旗舰店（演示）</span></button>'+
    '</div>'
  }
  syncTrialEntry()
  $('#clkLed').classList.toggle('paused',spd===0)
  set('#clkTxt','<span class="dayLabel">第'+s.day+'天 </span><b>'+clockText(minute)+'</b>'+(spdBadge?' <span class="spdPill">'+spdBadge+'</span>':'')+((s.closed||s.peak||d.activeInvite||d.work)?' '+status:''))
  set('#satTxt','¥ '+fmt(d.cash)+(d.cash<0?' · 负债':d.shortage>=50&&!s.closed?' · 缺货 '+d.shortage+'%':''))
  const curF=s.currentFloor??1
  const curLbl=s.floorMeta?.[String(curF)]?.label||(curF===0?'B1':curF+'F')
  set('#flTxt',curLbl)
  set('#brTxt',(d.count||1)>1?(d.at===0?' · 总店':' · 分店'+d.at):'')
  set('#frTxt','好友协作'+(pendingSocial?' · '+pendingSocial:''))
  if($('#authBtn')){
   $('#authBtn').classList.toggle('logged',!!authUser)
   set('#authTxt',authUser?escHtml(authUser.displayName.slice(0,6)):(window.singlePreview?'存档':'登录'))
  }
  $('#audioBtn')?.classList.toggle('lit',!!bgmOn)
  if($('#showcaseDrawerBtn'))$('#showcaseDrawerBtn').hidden=!d?.previewSandbox||wantShowcase
  $('#showBtn')?.classList.toggle('lit',(s.showUntil||0)>d.now)
  const hasOff=!!(d.offlinePending?.amount>0)
  if($('#perkBtn')){
   $('#perkBtn').classList.toggle('hasPending',hasOff)
   set('#perkTxt',hasOff?'店铺福利 · 待领取':'店铺福利')
  }
  $('#journalBtn').hidden=!d.checkin||!!window.singlePreview
  if(d.checkin){
   set('#journalLabel',d.checkin.claimed?'街区手账 · 订单与成就':'七日签到 · 今日可领')
   $('#journalBtn').classList.toggle('hasPending',!d.checkin.claimed)
  }
  if($('#opsDot'))$('#opsDot').hidden=!(d.checkin&&!d.checkin.claimed||pendingSocial||hasOff||pendingStories()>0||readyCommissions()>0)
 }
 const patience=d.queueStatus?.[g.n]?.seconds
 set('#queue',!s.closed&&q&&(s.peak||patience<=15)&&!s.ticket?'排队 '+q+' 位 · '+(patience>0?'队首耐心 '+patience+' 秒':'队首等候过久'):'')
 if(!editingControls){taskHud();renderStoryHud();renderOnboardPopup()}
 applyControls()
}
window.rideFloor=fl=>{if(s&&(s.currentFloor??1)!==fl)sync({...jobContext(),action:'switch_floor',floor:fl})}
window.station=(a,i)=>{
 if(isCoachGuardOn()){
  const n=coach.step
  const ok=(n===2&&(a==='收银'||(a==='E'&&atTill())))
   ||((n===4||n===5)&&(a==='电脑'||(a==='E'&&nearTask('电脑')<.75)))
   ||((n===6||n===7)&&(a==='补货'||(a==='E'&&nearTask('补货')<.75)))
   ||(n===8&&carrying()&&(a==='E'||a==='补货'))
  if(!ok){
   if(coach?.fold){coach.fold=false;coachSave();renderOnboardPopup()}
   return toast('新手引导中，请先按高亮指引步骤操作')
  }
 }
 if(a==='E')return interact()
 if(a==='补货'&&carrying()&&carrying().i!==i)return toast('请找'+lineName(carrying().i)+'衣架')
 visit(a)
}
function paintInviteQr(){
 const c=$('#inviteQr');if(!c)return
 const ctx=c.getContext('2d'),url=location.href
 ctx.fillStyle='#fffaf0';ctx.fillRect(0,0,160,160);ctx.fillStyle='#163f36'
 let seed=0;for(let k=0;k<url.length;k++)seed=(seed*31+url.charCodeAt(k))>>>0
 const n=25,cell=5,off=17
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const finder=(x<7&&y<7)||(x>=n-7&&y<7)||(x<7&&y>=n-7)
 let on=false
 if(finder){
 const fx=x<7?x:x-(n-7),fy=y<7?y:y-(n-7)
 on=fx===0||fx===6||fy===0||fy===6||(fx>=2&&fx<=4&&fy>=2&&fy<=4)
 }else if(x===6||y===6){on=(x+y)%2===0}
 else{
 const h=((x*73856093)^(y*19349663)^(seed+(x+y)*83492791))>>>0
 on=(h%11)<5
 }
 if(on)ctx.fillRect(off+x*cell,off+y*cell,cell,cell)
 }
}
function guidedEmptyHtml(ic,heading,desc,actionsHtml){
 return '<div class="guidedEmpty">'+icon(ic)+'<b>'+heading+'</b><p>'+desc+'</p><div class="actRow">'+actionsHtml+'</div></div>'
}
function menuTourHtml(){
 const card=(badge,title,desc,act,btnTxt,cls='btnSoft')=>'<div class="tourCard"><div class="tourTop"><span class="tourBadge">'+badge+'</span><b>'+title+'</b></div><small>'+desc+'</small>'+(act?btn(btnTxt,act,cls):'')+'</div>'
 return '<div class="menuTourWrap">'+
  '<div class="cleanCard accent"><b>全店菜单、快捷栏与 3D 检视功能速览</b><small>不知道某个功能藏在哪？点击下方任意卡片即可直接体验或带路直达，随时可在「店务 → 菜单与功能导览」或「玩法说明」中再次打开。</small></div>'+
  '<div class="secHead"><b>重点特色 · 3D 工艺检视与人物图鉴</b><small>支持 360° 自由旋转与多镜头赏析</small></div>'+
  '<div class="tourGrid tourHighlight">'+
   card('快捷键 V · 左下角按钮','360° 单品工艺检视','走近任意货架或专柜时，画面左下角会自动亮起「检视 (V)」按钮（或直接轻点鞋包/配饰/珠宝），可 360° 近距离端详走线、纽扣与面料细节。','tourInspectRack','带我去货架正面体验','gold')+
   card('快捷键 B · 店务抽屉','360° 全店藏品检视总台','不用跑遍全店，一键浏览 280+ 款成衣、鞋履、箱包与高定珠宝的 3D 高清模型、材质参数与售价。','openMasterInspect','立即打开全店检视总台','gold')+
   card('快捷键 C · 店务抽屉','3D 人物图鉴','查看 15 位实模顾客、员工与可解锁神秘贵宾的全身/近景镜头、服饰造型与角色档案。','openCastBook','立即打开 3D 人物图鉴','green')+
  '</div>'+
  '<div class="secHead"><b>顶部常驻栏（随时一键直达）</b><small>防迷路、防眩晕、快速切换</small></div>'+
  '<div class="tourGrid">'+
   card('左上角 · 时钟','营业时间与倍速','随时切换 1×/2×/4× 倍速、暂停、快进 1 小时、调整班次或提前打烊结算。','时间','打开营业时间')+
   card('左上角 · ¥ 余额','经营总览与账本','查看现金流、尺码库存（S/M/L/XL）、队首顾客预算、五账核对与店长移速升级。','经营','打开经营总览')+
   card('左上角 · 1F/B1','8 层扩建与电扶梯','扩建店面面积、建造 B1 秀场与 2F–7F 风格展厅，一键直达各楼层。','floors','打开楼层管理')+
   card('右上角 · 回正','一键水平回正视角','镜头看偏或晕视角时，点顶部「回正」立刻恢复正前方水平视野。','recenterFromTour','立即试试回正')+
   card('右上角 · 瞬切','6 大工位快捷瞬切','一键瞬移到收银台、展区中心、改衣台、设计台、后场收货区或电梯门口，无需长途步行。','openWarpFromTour','展开瞬切菜单')+
   card('右上角 · 地图','平面店铺地图与轮盘布局','查看全店工位分布、点任意工位自动带路，并可自定义移动轮盘大小与按钮位置。','菜单','打开店铺地图')+
  '</div>'+
  '<div class="secHead"><b>店务抽屉与卖场特色玩法</b><small>右上角「店务」菜单汇总全部经营入口</small></div>'+
  '<div class="tourGrid">'+
   card('卖场互动','持衣推销（连带溢价）','从货架正面按住衣服向下划拉（或轻点）取样衣递给顾客，搭配互补品类触发额外溢价。','推销','去试持衣推销','green')+
   card('店务抽屉','员工招募与排班','招募收银、理货、裁缝、导购、迎宾、咖啡师自动巡店服务，支持「看服务」跟随观察。','staff','打开员工管理')+
   card('店务抽屉','主题活动与 3D 走秀','举办 1F 快闪或 B1 霓裳 T 台走秀与博主探店，大幅拉升全街客流与预算。','fashion_show','打开主题活动')+
   card('店务抽屉','花间物语与 VIP 委托','推进 7 章轻叙事抉择与 6 项高额赏金委托，赢取启动金、面料与声望。','剧情','打开剧情与委托')+
   card('店务抽屉','连锁分店与跨店调货','托管原店后开拓总店 + 2 间分店，共享声望资金并支持跨店调拨热销货。','分店','打开分店管理')+
   card('店务抽屉','店铺福利、装潢与音效','自愿激励福利站、10 套主题装潢、4 种实时光影与独立 BGM/音效音量台。','perks','打开店铺福利')+
  '</div>'+
  '<div class="actRow left" style="margin-top:10px">'+btn('重温玩法图解说明书','guide','btnSoft','sign')+btn('返回卖场继续经营','exit','green')+'</div>'+
 '</div>'
}
function laneStatus(){
 const kiosks=s.layout.filter(a=>a[0]===8),lanes=s.selfLanes||[]
 if(!kiosks.length){
  const ownedKiosk=s.owned?.[6]||0
  return guidedEmptyHtml('cash','店内尚未摆放自助收银机',
   ownedKiosk>0?'仓库里已有 '+ownedKiosk+' 台自助收银机，进入装修摆到卖场通道旁即可自动分流结账。':'先在「设施商城 → 自助收银机」购入设备，再进入装修摆放，顾客就会自动前往结账。',
   (ownedKiosk>0?btn('进入装修摆放自助机','edit','gold','shop'):btn('去设施商城购入自助机','preview12','gold','shop'))+btn('先回人工收银台','收银','btnSoft','cash'))
 }
 const rows=kiosks.map(([,x,z],index)=>{
  const lane=lanes.find(l=>l.x===x&&l.z===z)
  const phase=!lane?(s.closed?'已打烊':'空闲'):d.now<lane.arriveAt?'前往机器':d.now<lane.payAt?'扫码结账':'付款装袋'
  const basket=lane?'<small>顾客 #'+(lane.n+1)+' · '+lane.lines.map(([i])=>lineName(i)).join('、')+' · ¥'+fmt(lane.lines.reduce((sum,[,price])=>sum+price,0))+'</small>':''
  return '<div class="laneRow"><div class="row"><b>自助机 '+(index+1)+'</b><span>'+phase+'</span></div>'+basket+'</div>'
 }).join('')
 return '<div class="row"><b>今日自助结账 '+(s.selfUsed||0)+' 单</b><strong>¥'+fmt(s.selfRevenue||0)+'</strong></div>'+rows+
 '<small>摆好机器后，顾客会自行前往空闲机位。人工柜台已经扫码的订单仍由柜台完成。</small>'
}
let inspectedFixture=null
window.inspectFixture=(fk,skuId=-1)=>{
 let fx=fk>=13?window.BOUTIQUE_DATA?.FIXTURES_60?.[fk-2]:null
 if(!fx&&skuId>=0){
  const baseName=fk===3?'胡桃木陈列柜':fk===6?'中岛叠衣台':fk===7?'橱窗模特台':'精品主展衣架'
  fx={id:fk,name:baseName,shape:fk===3?'cabinet':fk===6?'island':fk===7?'mannequin':'rack'}
 }
 if(!fx)return
 const sh=fx.shape
 if(sh==='sofa'||sh==='bench')return toast(fx.name+' · 为顾客提供试衣休憩与额外排队耐心')
 if(sh==='table'||sh==='lamp'||sh==='fountain'||sh==='carpet')return toast(fx.name+' · 提升门店陈设质感与氛围评分')
 if(sh==='fire_ext')return toast('消防灭火器 · 巡检正常，保障全层经营安全')
 if(fx.id===51)return toast('丝带礼品包装台 · 高定与珠宝成交自动配赠礼盒')
 if(fx.id===58)return toast('店铺清洁工具柜 · 保持试衣间与通道洁净整洁')
 if(fx.id===49)return openPage('fashion_show')
 inspectedFixture={fk,fx,skuId}
 openPage('fixture_detail')
}
let storyTabIdx=null
function renderStoryPanel(){
 const cReady=readyCommissions(),maxIdx=storiesData.length-1
 const pendingDil=storiesData.findIndex((_,i)=>s.stories.includes(i)&&STORY_DILEMMAS[i]&&!s.storyChoices?.[i])
 const defaultIdx=pendingDil>=0?pendingDil:Math.min(maxIdx,activeStoryIdx())
 const idx=storyTabIdx===null?defaultIdx:Math.max(0,Math.min(maxIdx,storyTabIdx))
 const ch=storiesData[idx],done=s.stories.includes(idx),ready=storyReadyLocal(idx),steps=ch.steps()
 const cast=STORY_CAST[idx%STORY_CAST.length],dil=STORY_DILEMMAS[idx],picked=getStoryChoice(idx),locked=!!s.storyChoices?.[idx]
 const confirmChoice=done&&picked&&!locked&&!d.work&&!d.activeInvite&&!window.singlePreview?btn('确认抉择 · 不可更改','confirmStory:'+idx+':'+picked,'gold'):''
 const subNav='<div class="subModNav"><div class="subModTabs" role="tablist">'+
  [['chapter','当前章节'],['dilemma','本幕抉择'+(done&&dil&&!locked?' · 待选':'')],['archive','珍宝与成就']].map(([k,l])=>'<button type="button" role="tab" aria-selected="'+(storySubTab===k)+'" class="'+(storySubTab===k?'picked':'')+'" data-a="pickStorySub:'+k+'">'+l+'</button>').join('')+
  '</div>'+btn('VIP 委托'+(cReady?' · '+cReady:''),'commissions','btnSoft')+'</div>'
 const chapPills='<div class="storyChapPills" role="tablist" aria-label="主线章节">'+
  storiesData.map((c,i)=>'<button type="button" role="tab" aria-selected="'+(i===idx)+'" class="storyChapBtn'+(i===idx?' picked':'')+(s.stories.includes(i)?' done':'')+'" data-a="pickStoryTab:'+i+'">第'+(i+1)+'章'+(s.stories.includes(i)?' ✓':'')+'</button>').join('')+'</div>'
 if(storySubTab==='dilemma'){
  const dilBody=dil?'<div class="storyFocusedCard"><div class="dilemmaHead"><b>第'+(idx+1)+'章 · 本幕抉择</b><span class="tag">'+(picked?(locked?'已定：':'预选：')+escHtml(dil[picked].tag):'2 选 1')+'</span></div><p class="dilemmaPrompt">'+escHtml(dil.prompt)+'</p><div class="dilemmaBtns twoCol">'+
   ['a','b'].map(side=>'<button type="button" class="dilemmaOpt'+(picked===side?' picked':'')+'" '+(locked?'disabled ':'')+'data-a="storyChoice:'+idx+':'+side+'"><b>'+escHtml(dil[side].title)+'</b><small>'+escHtml(dil[side].sub)+' · '+routeEffect(idx,side)+'</small></button>').join('')+
   '</div>'+(picked?'<div class="dilemmaReply">'+escHtml(dil[picked].reply)+'</div>':'')+'<div class="row storyActEnd">'+(confirmChoice||'<small class="muted">'+(locked?'本章路线已永久锁定':'完成本章全部目标后可永久确认抉择')+'</small>')+btn('返回本章节','pickStorySub:chapter','btnSoft')+'</div></div>':'<div class="storyFocusedCard"><small class="muted">本章无额外分支抉择。</small></div>'
  return subNav+chapPills+dilBody
 }
 if(storySubTab==='archive'){
  const heirlooms=storiesData.filter(c=>c.heirloomCode).map((c,i)=>'<div class="heirRow"><div><b>第'+(i+1)+'章 · '+escHtml(c.heirloomName)+'</b><small>'+(s.stories.includes(i)?'已解锁鉴赏':'推进至第'+(i+1)+'章解锁')+'</small></div>'+btn('360° 鉴赏','heirloom:'+escHtml(c.heirloomCode),'btnSoft')+'</div>').join('')
  return subNav+'<div class="storyArchiveGrid"><div class="storyFocusedCard"><b>外婆的传家珍宝</b><div class="heirList">'+heirlooms+'</div></div><div class="storyFocusedCard"><b>下幕预告与店铺成就</b>'+(ch.nextHook?'<p class="storyHookBox">'+escHtml(ch.nextHook)+'</p>':'')+orderBookHtml()+'</div></div>'
 }
 return subNav+chapPills+
  '<div class="storyFocusedCard">'+
   '<div class="storyTop">'+storyAvatarHtml(idx,'storyPortraitS1')+'<div class="storyHeadMeta"><div class="row"><b>'+ch.title+'</b><span class="tag">'+escHtml(cast.name)+'</span></div><p class="quote">“'+ch.quote+'”</p></div></div>'+
   '<div class="checks">'+steps.map(st=>'<button type="button" class="stepChip tag'+(st.ok?' ok':'')+'" data-a="guideStep:'+st.action+'"><span>'+st.text+'</span><em>'+(st.ok?'已达':'前往')+'</em></button>').join('')+'</div>'+
   '<div class="row storyFootS1"><small>章节奖励：'+ch.reward+'</small><div class="actRow">'+btn('重温对白','replayStory:'+idx,'btnSoft')+(dil?btn(locked?'查看已定抉择':'前往本幕抉择','pickStorySub:dilemma',done&&!locked?'gold':'btnSoft'):'')+(done?'<span class="tag">已达成</span>':ready?btn('领取奖励','claimStory'+idx,'gold'):'<span class="locked">进行中</span>')+'</div></div>'+
  '</div>'
}
function openPage(a,showOffers=modal.open&&page==='perks'&&!!$('.perkGrid')){
 if(window.singlePreview&&['联机','showcaseConfirm'].includes(a)){
  toast('联机功能需在云端联机版使用，当前为本机单人小游戏')
  return
 }
 page=a
 frame={day:s.day,at:d.at,job:d.work?.id||null,n:g.n,value:s.price[g.i]}
 let html='',title=a
 if(a==='returnGift'){
  title='回到原店 · 补贴已到账'
  const i=s.suppliers[0],gift=d.flagshipTrialDone.bonus
  html='<div class="cleanCard"><b>创业补贴 +¥'+fmt(gift)+' · 现有 ¥'+fmt(d.cash)+'</b><p>'+names[i]+' 每件 ¥'+cost[i]+'，这笔补贴够买 '+Math.floor(gift/cost[i])+' 件。</p>'+
   (s.closed?btn('查看日报','日报','gold'):btn('去电脑选购','giftDesk','gold'))+'</div>'
 }else if(a==='菜单'){
 title=d.work?'代班 · '+d.work.role:d.name+'　Lv.'+s.level+(d.at?' · 分店':'')
 html=floorMap()
 }else if(a==='电脑'){
  if(coach?.step===5&&coachActive()){pcDept=-1;nextDelivery=false}
  title='店务电脑';html=desk()
 }else if(a==='商城'){
 title='货源与设施';html=market()
 }else if(a==='剧情'){
 title='花间物语'
 html=renderStoryPanel()
 }else if(a==='poster'){
 title='店外宣传海报'
 const hasAnyShelf=catalog().some(i=>(s.shelf[i]||0)>0)
 const hasWhStock=s.orders.some(q=>q.arrived)||catalog().some(k=>(s.stock[k]||0)>0&&capacity(k)>(s.shelf[k]||0))
 const emptyWarn=!hasAnyShelf?guidedEmptyHtml('box','货架暂时全部售空','挂出海报会吸引更多顾客进店，建议先补货上架，避免顾客进店后空手离开。',(hasWhStock?btn('带我去后场领箱上架','补货','gold','box'):btn('带我去店务电脑订货','电脑','gold','pc'))+btn('查看经营库存','经营','btnSoft')):''
 html=emptyWarn+'<p class="muted">选择主打款式悬挂至店外海报架，吸引路人并提升进店预算（+6）。</p><div class="cardGrid">'+
 catalog().map(i=>'<button data-a="hangPoster'+i+'" class="itemCard'+(s.poster?.i===i?' picked':'')+'">'+productIcon(s.designs[i]?.kind??i,s.designs[i]?.color)+'<b>'+lineName(i)+'</b><small>在架 '+s.shelf[i]+' · ¥'+s.price[i]+(s.poster?.i===i?' · 悬挂中':'')+'</small></button>').join('')+'</div>'
 }else if(a==='推销'){
 title=(s.staff||[]).some(st=>st.role==='stylist'&&(st.floor??1)===(s.currentFloor??1))?'委派导购推荐':'亲自持货推荐'
 const items=catalog().filter(i=>s.shelf[i]>0)
 const hasArrival=(s.orders||[]).some(q=>q.arrived)
 const hasStockToPut=catalog().some(k=>(s.stock[k]||0)>0&&capacity(k)>(s.shelf[k]||0))
 const hasTransit=(s.orders||[]).some(q=>!q.arrived)
 const hasAnyRack=catalog().some(k=>capacity(k)>0)
 const emptyPitchActions=(hasArrival||hasStockToPut?btn('带我去后场领箱上架','补货','gold','box'):!hasAnyRack?btn('打开装修摆放货架','edit','gold','shop'):hasTransit?btn('去后场等货验收','补货','gold','box'):btn('带我去店务电脑订货','电脑','gold','pc'))+
  ((hasArrival||hasStockToPut||!hasAnyRack)?btn('去店务电脑订货','电脑','btnSoft','pc'):'')+
  btn('查看经营库存','经营','btnSoft')
 const emptyPitchDesc=hasArrival?'后场收货台已有到货纸箱，验收并扛箱上架后即可持衣推销。':hasStockToPut?'仓库已有现成库存，前往后场领箱上架即可拿样推销。':!hasAnyRack?'店内还没有摆放对应货架，请先进入装修摆放衣架。':hasTransit?'您的采购货单正在运送中，可先前往后场收货台等待验收，或在电脑继续补订。':'货架和仓库暂时都没有现货，先去店务电脑订购首批货品，送达上架后就能持衣推销。'
 html='<p class="muted">点选下方现货后，系统会自动带您走到货架正面并提示如何向下划拉/轻点拿样，再走近顾客递出（搭配互补品类可触发成套溢价）。</p>'+
 (items.length?'<div class="cardGrid">'+items.map(i=>'<button data-a="pitchSku'+i+'" class="itemCard">'+productIcon(s.designs[i]?.kind??i,s.designs[i]?.color)+'<b>'+lineName(i)+'</b><small>在架 '+s.shelf[i]+' · ¥'+s.price[i]+'</small></button>').join('')+'</div>':guidedEmptyHtml('shirt','货架暂无现货，无法拿样推销',emptyPitchDesc,emptyPitchActions))
 }else if(a==='fixture_detail'&&inspectedFixture){
  const {fx,skuId=-1}=inspectedFixture,sh=fx.shape,BD=window.BOUTIQUE_DATA
  const all200=BD?.CATALOG_200||[],unlocked=new Set(s.extUnlocked||[])
  const curFloor=s.currentFloor??1
  const floorZone=s.floorMeta?.[String(curFloor)]?.zone||'women'
  if(curFloor===1&&skuId>=0&&skuId<s.shelf.length&&!['warehouse_rack','garment_cart','clearance_bin'].includes(sh)){
   const nm=lineName(skuId),cap=capacity(skuId),onShelf=s.shelf[skuId]||0,inWh=s.stock[skuId]||0
   const res=(s.cargo&&s.cargo.i===skuId)?s.cargo.left:0
   const space=Math.max(0,cap-onShelf-res)
   const isBase=skuId<BASE_COUNT,unitCost=isBase?cost[skuId]:30
   title=fx.name+' · '+nm
   let actionHtml=''
   if(space<=0){
    actionHtml='<span class="pillTag">货架已满 '+onShelf+'/'+cap+'</span>'
   }else if(inWh>0){
    const n3=Math.min(3,inWh,space),nAll=Math.min(inWh,space)
    actionHtml=btn('从仓上架 ×'+n3,'restockShelf:'+skuId+':'+n3,'green')+(nAll>n3?btn('一键补满 ×'+nAll,'restockShelf:'+skuId+':'+nAll,'gold'):'')
   }else if(isBase){
    const n3=Math.min(3,space)
    actionHtml=btn('直补上架 ×'+n3+' · ¥'+(unitCost*n3),'restockShelf:'+skuId+':'+n3,'green')+(space>n3?btn('一键补满 ×'+space+' · ¥'+(unitCost*space),'restockShelf:'+skuId+':'+space,'gold'):'')
   }else{
    actionHtml=btn('前往设计台复产','设计','gold')
   }
   html='<div class="splitCol">'+
    '<p class="muted">本货架当前陈列 1F 主打款式「'+nm+'」，点击下方补货将立即挂满眼前 3D 货架并开放顾客选购与收银。</p>'+
    '<div class="cleanCard accent"><div class="row"><div class="row" style="gap:10px">'+productIcon(s.designs[skuId]?.kind??skuId,s.designs[skuId]?.color)+
    '<div><b>'+nm+'</b><small>在架 '+onShelf+' / '+cap+' 件 · 仓存 '+inWh+' 件 · 现价 ¥'+s.price[skuId]+'</small>'+sizeStockHtml(skuId)+'</div></div>'+
    '<div class="actRow">'+actionHtml+'</div></div></div>'+
    '<div class="actRow">'+btn('调整本款价签','editRackLabel:'+skuId,'btnSoft')+btn('去后场收货区补货','补货','btnSoft')+btn('打开女装区拓展图鉴','openDeskDept:0','gold','pc')+'</div></div>'
  }else if(sh==='warehouse_rack'||sh==='garment_cart'){
   title=fx.name+' · 仓储库存'
   const baseRows=catalog().map(i=>'<div class="cleanCard"><div class="row"><div><b>'+lineName(i)+'</b><small>仓存 '+s.stock[i]+' 件 · 在架 '+s.shelf[i]+'/'+capacity(i)+'</small>'+sizeStockHtml(i)+'</div>'+(s.stock[i]>0?btn('门口扛箱','补货','green'):'<span class="locked">无仓存</span>')+'</div></div>').join('')
   const extRows=all200.filter(it=>(s.extStock?.[it.id]||0)>0||(s.extShelf?.[it.id]||0)>0).slice(0,12).map(it=>'<div class="cleanCard"><div class="row"><div><b>'+it.name+'</b><small>仓存 '+(s.extStock?.[it.id]||0)+' · 在架 '+(s.extShelf?.[it.id]||0)+' · ¥'+(s.extPrice?.[it.id]||it.price)+'</small></div>'+((s.extStock?.[it.id]||0)>0?btn('上架专柜','stockExt:'+it.id,'gold'):'<span class="pillTag">已上架</span>')+'</div></div>').join('')
   const fabAdBtn=adAvailable()&&!s.closed&&!s.ticket&&!d.activeInvite&&(d.adFabricLeftToday??1)>0?adBtn('免费领 1 卷（余 '+(d.adFabricLeftToday??1)+'）','openAdFabric','btnSoft'):''
   html='<div class="split2"><div class="splitCol"><div class="cleanCard accent"><div class="row"><div><b>高定面料卷</b><small>当前 '+(s.fabricRolls||0)+' 卷，用于原创设计与高定</small></div><div class="actRow">'+btn('补购 2 卷 · ¥120','buyFabric:2','gold')+fabAdBtn+'</div></div></div><div class="secHead"><b>基础成衣仓存</b></div>'+baseRows+'</div><div class="splitCol"><div class="secHead"><b>拓展品类仓存</b><div class="actRow">'+btn('收货区','补货','btnSoft')+btn('电脑进货','openDeskDept:-1','gold')+'</div></div>'+(extRows||guidedEmptyHtml('pc','暂无拓展品类仓存','前往店务电脑解锁并订购女装、男装、童装、鞋包或珠宝拓展款，到货后可在此一键上架。',btn('去店务电脑选品','openDeskDept:0','gold','pc')))+'</div></div>'
  }else if(sh==='jewelry_case'||sh==='glass_case'){
   title=fx.name+' · 珍宝玻璃专柜'
   const dept=sh==='jewelry_case'?4:(floorZone==='jewelry'?4:3)
   const items=all200.filter(it=>it.dept===dept&&(unlocked.has(it.id)||(s.extShelf?.[it.id]||0)>0||(s.extStock?.[it.id]||0)>0)).slice(0,10)
   const openRem=Math.max(0,Math.ceil((s.caseUnlockedUntil||0)-d.now))
   const caseStatus='<div class="caseBar'+(openRem>0?' open':'')+'"><div><b>'+(openRem>0?'专柜已开锁 · 陪同鉴赏中（剩余 '+openRem+'s）':'防盗玻璃柜已上锁')+'</b><small>'+(openRem>0?'顾客可直接试戴高价值珠宝，成交率 +15%，预算 +¥20':'高价值珠宝需店长或导购持钥匙开柜后方可取出鉴赏与递交')+'</small></div>'+btn(openRem>0?'续时开柜':'持钥匙开柜','unlockCase',openRem>0?'btnSoft':'gold')+'</div>'
   const rows=items.length?'<div class="cards2">'+items.map(it=>'<div class="cleanCard"><div class="row"><div><b>'+it.name+'</b><small>专柜 '+(s.extShelf?.[it.id]||0)+' · 仓存 '+(s.extStock?.[it.id]||0)+' · ¥'+(s.extPrice?.[it.id]||it.price)+'</small></div>'+((s.extStock?.[it.id]||0)>0?btn('入柜','stockExt:'+it.id,'gold'):btn('补货 ×3','buyExt:'+it.id+':3:instant','green'))+'</div></div>').join('')+'</div>':guidedEmptyHtml('pc','尚未解锁该专柜珍品','前往店务电脑签约解锁珠宝或饰品款式，进货后即可摆入玻璃专柜并陪同顾客鉴赏。',btn('打开珠宝选品台','openDeskDept:'+dept,'gold','pc'))
   html='<div class="splitCol">'+caseStatus+rows+(items.length?'<div class="actRow">'+btn('打开珠宝选品台','openDeskDept:'+dept,'gold','pc')+'</div>':'')+'</div>'
  }else if(sh==='clearance_bin'){
   title=fx.name+' · 特惠清仓区'
   const rows=catalog().filter(i=>s.stock[i]+s.shelf[i]>0).map(i=>'<div class="cleanCard"><div class="row"><div><b>'+lineName(i)+'</b><small>在架 '+s.shelf[i]+' · 仓存 '+s.stock[i]+' · 现价 ¥'+s.price[i]+'</small></div>'+btn('五折清仓 1 件','liquidateStock:'+i,'btnDanger')+'</div></div>').join('')
   html='<div class="splitCol"><p class="muted">滞销库存可在此折价回笼现金，或采购特惠尾货包快速补架。</p>'+(rows?'<div class="cards2">'+rows+'</div>':guidedEmptyHtml('box','暂无可清仓基础库存','可先去店务电脑采购货品，或直接抢购特惠尾货包快速充实库存。',btn('去店务电脑订货','电脑','btnSoft','pc')+btn('采购特惠尾货包 · ¥180','buyClearance','gold','shop')))+(rows?'<div class="actRow">'+btn('采购特惠尾货包 · ¥180','buyClearance','gold','shop')+'</div>':'')+'</div>'
  }else{
   const dept=sh==='shoe_rack'||sh==='bag_rack'||sh==='tower'||sh==='step_stand'||sh==='screen'?3:sh==='kids_rack'?2:sh==='pants_rack'||floorZone==='men'?1:floorZone==='kids'?2:floorZone==='jewelry'?4:floorZone==='accessories'?3:0
   const deptName=BD?.DEPTS?.[dept]?.name||'精品专柜'
   title=fx.name+' · '+deptName
   const matchScore=it=>{
    const nm=it.name||''
    if(sh==='shoe_rack')return /鞋|靴|跟|拖/.test(nm)?0:1
    if(sh==='bag_rack'||sh==='step_stand')return /包|袋|箱/.test(nm)?0:1
    if(sh==='pants_rack')return /裤|牛仔/.test(nm)?0:1
    if(sh==='arch_rack')return /旗袍|连衣裙|礼服|长裙/.test(nm)?0:1
    return 0
   }
   const items=all200.filter(it=>it.dept===dept&&(unlocked.has(it.id)||(s.extShelf?.[it.id]||0)>0||(s.extStock?.[it.id]||0)>0)).sort((a,b)=>matchScore(a)-matchScore(b)).slice(0,10)
   const rows=items.length?'<div class="cards2">'+items.map(it=>'<div class="cleanCard"><div class="row"><div><b>'+it.name+'</b><small>在架 '+(s.extShelf?.[it.id]||0)+' · 仓存 '+(s.extStock?.[it.id]||0)+' · ¥'+(s.extPrice?.[it.id]||it.price)+'</small></div>'+((s.extStock?.[it.id]||0)>0?btn('上架','stockExt:'+it.id,'gold'):btn('补货 ×3','buyExt:'+it.id+':3:instant','green'))+'</div></div>').join('')+'</div>':guidedEmptyHtml('pc','尚未解锁'+deptName+'拓展款','在店务电脑签约并购入'+deptName+'款式后，即可在此管理陈列与快速补货。',btn('去'+deptName+'选品台','openDeskDept:'+dept,'gold','pc'))
   html='<div class="splitCol"><p class="muted">走近货架可直接拿起 3D 商品端详或按 V 检视，此处管理「'+deptName+'」库存与补货。</p>'+rows+(items.length?'<div class="actRow">'+btn('打开'+deptName+'图鉴','openDeskDept:'+dept,'gold','pc')+'</div>':'')+'</div>'
  }
 }else if(a==='self_checkout'){
 title='自助收银机'
 html='<div class="kioskCard" id="laneMonitor">'+laneStatus()+'</div>'
 }else if(a==='gacha'){
 title='花间扭蛋机'
 const free=s.gachaCount===0,left=8-s.gachaCount,last=s.lastGacha
 html='<div class="gachaStage"><div class="gachaDome"><i style="background:#e66c5c"></i><i style="background:#f4c85b"></i><i style="background:#5ea98a"></i><i style="background:#6d8ec7"></i><i style="background:#d48ab8"></i></div>'+
 (last?'<div class="prizePop" style="border-color:'+last.color+'"><b>'+last.title+'</b><small>'+last.desc+'</small></div>':'<p class="muted">抽取金币福袋、好评徽章、人气礼券或限定金蛋。</p>')+
 '<div class="row"><span>今日剩余 '+left+' / 8 次</span><b>'+(free?'今日首抽免费':'每次 ¥25')+'</b></div>'+
 btn(left?(free?'免费抽取':'花费 ¥25 抽取'):'今日已抽完','spinGacha','gold wide','gift')+
 (!free&&left>0&&adAvailable()&&!s.closed&&!s.ticket&&!d.activeInvite&&(d.adGachaLeftToday??2)>0?adBtn('免费再抽 1 次（余 '+(d.adGachaLeftToday??2)+'）','openAdGacha','btnSoft wide'):'')+'</div>'
 }else if(a==='photo'){
 title='花间打卡花墙'
 const cd=Math.max(0,Math.ceil((s.photoAt||0)-d.now))
 html='<div class="photoFrame"><div class="viewfinder"><i class="vfTL"></i><i class="vfTR"></i><i class="vfBL"></i><i class="vfBR"></i>'+productIcon(15)+'<span class="vfTag">人 靠 衣 装 · 玫瑰花墙打卡点</span></div>'+
 '<div class="perkRow"><span>'+icon('coin')+'+¥20 赏金</span><span>'+icon('star')+'+3 满意度</span><span>'+icon('sun')+'+4 客流预算</span></div>'+
 '<small>累计打卡 '+(s.photoCount||0)+' 次 · 冷却 8 秒</small>'+
 btn(cd?'充电中 ('+cd+'s)':'拍照留念','snapPhoto','gold wide','camera')+'</div>'
 }else if(a==='serve_tea'){
 title='香氛茶歇吧台'
 const cd=Math.max(0,Math.ceil((s.teaAt||0)-d.now))
 const q=d.queueStatus?Object.keys(d.queueStatus).length:Math.max(0,s.arrivals.filter(t=>t+24<=d.now).length-g.n)
 html='<div class="teaStage"><div class="teaCupBox">'+productIcon(16)+'<b>花间白桃乌龙 · 免费奉茶</b><small>当前排队 '+q+' 位 · 累计奉茶 '+(s.teaCount||0)+' 轮</small></div>'+
 '<div class="perkRow"><span>'+icon('star')+'+6 满意度</span><span>'+icon('tea')+'安抚排队焦躁</span></div>'+
 '<small>冷却 12 秒</small>'+
 ((s.currentFloor??1)===1?btn('前往礼宾台','service_desk','btnSoft wide','tea'):'')+btn(cd?'冲泡中 ('+cd+'s)':'端出香氛花茶','serveTea','gold wide','tea')+'</div>'
 }else if(a==='ambiance'){
 title='灯光与装潢'
 const lm=s.lightMode??0,th=s.theme??0,themes=window.BOUTIQUE_DATA?.DECOR_THEMES||[]
 const lt=window.floor3d?.getLightTune?.()||{temp:50,bright:100}
 const tempBand=lt.temp<38?'warm':lt.temp>62?'cool':'neutral'
 const lights=[['晨光暖阳','#f7d27a,#fff3ce'],['暮色鎏金','#e89b5a,#5c3a4d'],['霓虹夜场','#62a0f2,#1c2a4d'],['樱花柔光','#f4a6c2,#fde2ec']]
 html='<div class="ambianceDrawer">'+
 '<div class="lightTuneBox">'+
  '<div class="shadeRow"><span>色温灯罩</span><div class="shadeGroup" role="group" aria-label="色温档位">'+
   '<button type="button" class="shadeBtn'+(tempBand==='warm'?' picked':'')+'" data-a="setLightTemp:18">暖光</button>'+
   '<button type="button" class="shadeBtn'+(tempBand==='neutral'?' picked':'')+'" data-a="setLightTemp:50">自然</button>'+
   '<button type="button" class="shadeBtn'+(tempBand==='cool'?' picked':'')+'" data-a="setLightTemp:84">冷光</button>'+
  '</div></div>'+
  '<label class="tuneRow"><span>亮度</span><input id="lightBright" class="slider" type="range" min="55" max="135" value="'+lt.bright+'"><b id="lightBrightVal">'+lt.bright+'%</b></label>'+
  '<div class="tuneFoot"><small>实时调光 · 不改已锁定楼层主题</small><button type="button" class="plate--brass tuneReset" data-a="resetLightTune">恢复默认</button></div>'+
 '</div>'+
 '<div class="secMini">店内光照预设</div>'+
 '<div class="lightStrip">'+
 lights.map(([t,grad],idx)=>'<button type="button" data-a="setLight:'+idx+'" class="lightChip'+(lm===idx?' picked':'')+'"><i class="orb" style="background:linear-gradient(135deg,'+grad+')"></i><span>'+t+'</span></button>').join('')+
 '</div>'+
 '<div class="secMini">装潢材质色卡</div>'+
 '<div class="decorList">'+themes.map(x=>'<button type="button" data-a="setTheme:'+x.id+'" class="objRow decorRow'+(th===x.id?' picked':'')+'"><i class="swatch" style="background:linear-gradient(135deg,'+x.wall+' 58%,'+x.trim+' 58%)"></i><span class="objRowMid"><b>'+x.name+'</b><small>'+x.desc+'</small></span><span class="tag">'+(th===x.id?'当前':'选用')+'</span></button>').join('')+'</div></div>'
 }else if(a==='service_desk'){
 title='服务台与售后'
 const cd=Math.max(0,Math.ceil((s.serviceDeskAt||0)-d.now))
 const q=d.queueStatus?Object.keys(d.queueStatus).length:Math.max(0,s.arrivals.filter(t=>t+24<=d.now).length-g.n)
 html='<div class="splitCol"><div class="teaStage"><div class="teaCupBox">'+productIcon(16)+'<b>礼宾咨询与排队安抚</b><small>当前排队 '+q+' 位 · 累计接待 '+(s.serviceDeskCount||0)+' 次</small></div>'+
 '<div class="perkRow"><span>'+icon('star')+'+5 满意度</span><span>'+icon('tea')+'清空焦躁</span><span>'+icon('coin')+'+¥15 礼宾赏金</span></div>'+
 '<small>冷却 10 秒 · 也可邀请好友协助值守</small>'+
 (s.layout.some(x=>x[0]===12)?btn('前往奉茶','serve_tea','btnSoft wide','tea'):'')+btn(cd?'准备中 ('+cd+'s)':'礼宾接待','runServiceDesk','gold wide','tea')+'</div>'+afterSalesCard()+'</div>'
 }else if(a==='floors'){
 title='楼层管理与扩建'
 const BD=window.BOUTIQUE_DATA,cur=s.currentFloor??1,sc=s.scale||(s.expanded?1:0),tr=s.transit||{}
 const areas=['96㎡ 基础店','156㎡ 扩建华堂','220㎡ 旗舰广场']
 const fmList=Object.values(s.floorMeta||{'1':{floor:1,label:'1F',zone:'women',styleId:'f_women_french',template:'T01',theme:s.theme||0,locked:true,rackLimit:22,area:'180㎡',luxury:'★★★★★',orientation:'纵深对称双排',readyAt:0}}).sort((a,b)=>b.floor-a.floor)
 const themes=BD?.DECOR_THEMES||[],b1Styles=BD?.B1_STYLES||[],upStyles=BD?.UPPER_STYLES||[],tplList=BD?.FLOOR_TEMPLATES||[]
 const usedUpper=new Set(fmList.filter(m=>m.floor>=1&&m.styleId).map(m=>m.styleId))
 const hasB1=fmList.some(m=>m.floor===0)
 const upperCount=fmList.filter(m=>m.floor>=1).length
 if(floorBuildTab==='upper'&&(usedUpper.has(floorStylePick)||!upStyles.some(x=>x.id===floorStylePick))){
  const firstFree=upStyles.find(x=>!usedUpper.has(x.id))
  if(firstFree)floorStylePick=firstFree.id
 }
 const tplBar='<div class="tplPills compactTpl">'+tplList.map(t=>'<button type="button" data-a="pickFloorTpl:'+t.id+'" class="'+(floorTplPick===t.id?'picked':'')+'"><b>'+t.name+'</b><em>'+t.shelfRatio+'</em></button>').join('')+'</div>'
 const renderMiniGrid=g=>'<div class="bpMiniGrid">'+g.split('/').map(row=>row.split('').map(ch=>'<i class="mg_'+ch+'"></i>').join('')).join('')+'</div>'
 const builtHtml='<div class="elvPanel">'+fmList.map(m=>{
  const th=themes[(m.theme||0)%10]||themes[0]
  const stSpec=m.floor===0?b1Styles.find(x=>x.id===m.styleId):upStyles.find(x=>x.id===m.styleId)
  const rem=Math.max(0,Math.ceil((m.readyAt||0)-d.now)),building=rem>0,here=cur===m.floor
  return '<div class="elvRow'+(here?' lit':building?' building':'')+'">'+
  '<button type="button" class="elvDial'+(here?' on':'')+'" '+(building||here?'disabled':'data-a="switchFloor:'+m.floor+'"')+'>'+m.label+'</button>'+
  '<div class="elvInfo"><b>'+(stSpec?.name||m.label+' 展厅')+'</b><small><i class="miniSwatch" style="background:'+th.wall+';border-color:'+th.trim+'"></i>'+(stSpec?.zoneName||'活动层')+' · '+(m.area||'180㎡')+' · 最多 '+m.rackLimit+' 架</small></div>'+
  (here?'<span class="pillTag gold">当前</span>':building?'<div class="buildAct"><span class="waitBadge">'+rem+'s</span>'+(adAvailable()&&!d.activeInvite&&!s.ticket?adBtn('立即完工，节省 '+Math.ceil((m.readyAt-d.now)/60)+' 分钟','openAdSkip:'+m.floor,'gold'):'')+'</div>':btn('前往','switchFloor:'+m.floor,'green','door'))+'</div>'
 }).join('')+'</div>'
 let buildBox='',actionCard='',planStyle=null
 const stepBar='<div class="floorStepBar"><span class="done">① 选格局与风格</span><span class="'+(floorLockConfirm?'done':'active')+'">② 勾选锁定确认</span><span class="'+(floorLockConfirm?'active':'')+'">③ 点击建造动工</span></div>'
 if(fmList.length<8){
  const tabsHtml='<div class="floorModeTabs"><button type="button" data-a="pickFloorTab:upper" class="'+(floorBuildTab==='upper'?'picked':'')+'">楼上展厅 '+upperCount+'/7</button><button type="button" data-a="pickFloorTab:b1" class="'+(floorBuildTab==='b1'?'picked':'')+'">地下活动层 B1 '+(hasB1?'已建':'待建')+'</button></div>'
  if(floorBuildTab==='b1'){
   if(hasB1){
    buildBox=tabsHtml+'<div class="cleanCard accent"><div class="row"><b>地下活动层 B1 已建成</b>'+btn('前往主题活动','fashion_show','gold')+'</div></div>'
   }else{
    const sel=b1Styles.find(x=>x.id===floorB1Pick)||b1Styles[0]
    planStyle=sel
    buildBox=tabsHtml+tplBar+'<div class="bpGrid compactBpGrid">'+
    b1Styles.map(st=>{
     const bth=themes[st.theme%10]||themes[0]
     return '<button type="button" data-a="pickB1Style:'+st.id+'" class="bpCard'+(st.id===sel.id?' picked':'')+'">'+
     '<div class="bpVisual">'+renderMiniGrid(st.miniGrid)+'<div class="bpPalette"><i style="background:'+bth.wall+'"></i><i style="background:'+bth.trim+'"></i></div></div>'+
     '<div class="bpInfo"><div class="bpHeadRow"><b>'+st.name+'</b><span class="bpPrice">¥'+fmt(st.cost)+'</span></div><div class="bpTags"><span>'+st.area+'</span><span>展架 '+st.rackLimit+'</span><span>'+st.bonus+'</span></div></div></button>'
    }).join('')+'</div>'
    actionCard='<div class="lockWarnBox">'+stepBar+
     '<div class="selSummary"><b>已选 B1 方案：'+sel.name+'</b><small>'+sel.area+' · '+sel.bonus+' · 建成自动解锁全景电梯与地下大秀场</small></div>'+
     '<button type="button" class="lockChk'+(floorLockConfirm?' checked':' taskTarget')+'" data-a="toggleFloorLock"><i class="chkBox">'+(floorLockConfirm?'✓':'')+'</i><span>'+(floorLockConfirm?'✓ 已确认风格锁定（工期 '+sel.waitSec+' 秒）':'👉 第 2 步：点此勾选确认（风格永久锁定 · 工期 '+sel.waitSec+' 秒）')+'</span></button>'+
     '<div class="row">'+btn('方案速览','previewStyleFloor','btnSoft')+btn((floorLockConfirm?'👉 第 3 步：建造 B1 · ¥':'建造 B1 · ¥')+fmt(sel.cost),'buildStyleFloor',floorLockConfirm?'gold taskTarget':'btnSoft')+'</div></div>'
   }
  }else{
   if(upperCount>=7){
    buildBox=tabsHtml+'<div class="cleanCard"><small>1F–7F 已全部建成，可切换至 B1 建设地下活动层。</small></div>'
   }else{
    const sel=upStyles.find(x=>x.id===floorStylePick&&!usedUpper.has(x.id))||upStyles.find(x=>!usedUpper.has(x.id))||upStyles[0]
    planStyle=sel
    const zonePicker=!sel.exclusive?('<div class="zonePickRow"><span>主营品类</span>'+[['women','女装'],['men','男装'],['kids','童装'],['omni','综合']].map(([zk,zn])=>'<button type="button" data-a="pickTargetZone:'+zk+'" class="'+(floorTargetZone===zk?'picked':'')+'">'+zn+'</button>').join('')+'</div>'):''
    buildBox=tabsHtml+tplBar+zonePicker+'<div class="bpGrid compactBpGrid">'+
    upStyles.map(st=>{
     const bth=themes[st.theme%10]||themes[0],taken=usedUpper.has(st.id)
     return '<button type="button" '+(taken?'disabled':'data-a="pickUpperStyle:'+st.id+'"')+' class="bpCard'+(st.id===sel.id&&!taken?' picked':'')+(taken?' usedStyle':'')+'">'+
     '<div class="bpVisual">'+renderMiniGrid(st.miniGrid)+'<div class="bpPalette"><i style="background:'+bth.wall+'"></i><i style="background:'+bth.trim+'"></i></div></div>'+
     '<div class="bpInfo"><div class="bpHeadRow"><b>'+st.name+'</b><span class="bpPrice">'+(taken?'已建成':'¥'+fmt(st.cost))+'</span></div><div class="bpTags"><span>'+st.zoneName+'</span><span>'+st.area+' · '+st.rackLimit+'架</span><span>'+st.bonus+'</span></div></div></button>'
    }).join('')+'</div>'
    const canAfford=d.cash>=sel.cost
    actionCard='<div class="lockWarnBox">'+stepBar+
     '<div class="selSummary"><b>已选 '+(upperCount+1)+'F 方案：'+sel.name+'</b><small>'+sel.zoneName+' · '+sel.area+' · '+sel.rackLimit+' 架 · '+sel.bonus+' · 动工自动赠观光扶梯</small></div>'+
     '<button type="button" class="lockChk'+(floorLockConfirm?' checked':' taskTarget')+'" data-a="toggleFloorLock"><i class="chkBox">'+(floorLockConfirm?'✓':'')+'</i><span>'+(floorLockConfirm?'✓ 已确认锁定「'+sel.name+'」（工期 '+sel.waitSec+' 秒）':'👉 第 2 步：点此勾选确认（风格不可重复 · 工期 '+sel.waitSec+' 秒）')+'</span></button>'+
     '<div class="row">'+btn('方案速览','previewStyleFloor','btnSoft')+btn((floorLockConfirm?'👉 第 3 步：建造 ':'建造 ')+(upperCount+1)+'F · ¥'+fmt(sel.cost)+(canAfford?'':'（资金不足）'),'buildStyleFloor',floorLockConfirm&&canAfford?'gold taskTarget':'btnSoft')+'</div></div>'
   }
  }
 }else{
  buildBox='<div class="cleanCard accent"><b>已建成 8 层满配旗舰大楼（B1 + 1F–7F）。</b></div>'
 }
 const previewInfo=s.previewFloor?(()=>{
  const ps=b1Styles.concat(upStyles).find(x=>x.id===s.previewFloor.styleId)
  return ps?'<div class="cleanCard accent"><b>👀 方案速览：'+ps.name+'（模板 '+s.previewFloor.template+'）</b><small>面积 '+ps.area+' · 最多 '+ps.rackLimit+' 组展架 · 增益：'+ps.bonus+' · 未扣费、未锁定，确认后勾选下方即可开工。</small></div>':''
 })():''
 const transitRow=(!tr.escalator||!tr.elevator)?'<div class="actRow left" style="margin-top:6px">'+(tr.escalator?'':btn('安装观光扶梯 · ¥420','buildTransit:escalator','btnSoft'))+(tr.elevator?'':btn('安装全景电梯 · ¥680','buildTransit:elevator','gold'))+'</div>':''
 const scaleBtns=sc===0?('<div class="actRow">'+(cur===1?btn('📐 3D 透视放线扩建 · ¥200','startExpand3d','gold'+(floorGuide==='ch5'?' taskTarget':'')):'')+btn('一键扩建 156㎡ · ¥200','expandScale',cur===1?'btnSoft':'gold')+'</div>'):sc===1?btn('扩建至 220㎡ · ¥680','expandScale','gold'):''
 const floorPlan=(added)=>{
  const levels=fmList.map(f=>({label:f.label,theme:f.theme,floor:f.floor}))
  if(added&&planStyle)levels.push({floor:b1Styles.includes(planStyle)?0:upperCount+1,label:b1Styles.includes(planStyle)?'B1':(upperCount+1)+'F',theme:planStyle.theme,newFloor:true})
  return '<div class="tower">'+levels.sort((a,b)=>b.floor-a.floor).map(f=>{
   const color=themes[f.theme%10]?.wall||'#d8bc8f'
   return '<div class="storeLevel'+(f.newFloor?' proposed':'')+'" style="--wall:'+color+'"><b>'+f.label+'</b><i></i><i></i><i></i><span>'+(f.newFloor?'新增':f.floor===cur?'当前':'')+'</span></div>'
  }).join('')+'</div>'
 }
 const comparison=planStyle?'<div class="floorPair"><div>扩建前 · '+fmList.length+' 层'+floorPlan(false)+'</div><div>扩建后 · '+planStyle.name+floorPlan(true)+'</div></div>':''
 const scalePair=sc<2?'<div class="scalePair"><span>'+areas[sc]+'</span><i style="width:'+([96,156][sc]/220*100)+'%"></i><span>'+areas[sc+1]+'</span><i style="width:'+([156,220][sc]/220*100)+'%"></i></div>':''
 const floorNav='<div class="subModNav"><div class="subModTabs" role="tablist">'+
  [['overview','楼层总览 · '+fmList.length+'/8'],['build','扩建新楼层'],['scale','面积与通道']].map(([k,l])=>'<button type="button" role="tab" aria-selected="'+(floorPanelSec===k)+'" class="'+(floorPanelSec===k?'picked':'')+'" data-a="pickFloorSec:'+k+'">'+l+'</button>').join('')+
  '</div><span class="tag">'+areas[Math.min(2,sc)]+'</span></div>'
 const curFm=fmList.find(f=>f.floor===cur)||fmList[0]
 const curTh=themes[(curFm?.theme||0)%10]||themes[0]
 const curSpec=curFm?.floor===0?b1Styles.find(x=>x.id===curFm.styleId):upStyles.find(x=>x.id===curFm?.styleId)
 const curFloorStrip='<div class="elvRow lit curFloorBar"><span class="elvDial on">'+(curFm?.label||'1F')+'</span><div class="elvInfo"><b>当前位于 · '+(curSpec?.name||'1F 展厅')+'</b><small><i class="miniSwatch" style="background:'+curTh.wall+';border-color:'+curTh.trim+'"></i>'+(curSpec?.zoneName||'展厅')+' · '+(curFm?.area||'180㎡')+' · 最多 '+(curFm?.rackLimit||22)+' 架</small></div>'+btn('切换楼层','pickFloorSec:overview','btnSoft')+'</div>'
 if(floorPanelSec==='build'){
  html=floorNav+'<div class="floorBuildSplit"><div class="splitCol">'+buildBox+'</div><div class="splitCol">'+curFloorStrip+comparison+previewInfo+actionCard+'</div></div>'
 }else if(floorPanelSec==='scale'){
  html=floorNav+'<div class="floorScaleGrid"><div class="storyFocusedCard"><b>单层面积扩建 · '+areas[Math.min(2,sc)]+'</b>'+(scalePair||'<small class="muted">单层面积已扩建至最高规格 220㎡ 旗舰广场。</small>')+(scaleBtns||'')+'</div><div class="storyFocusedCard"><b>楼层立体通道</b><small class="muted">安装扶梯或电梯后，顾客与员工可在多层展厅间自动通行。</small>'+(transitRow||'<div class="tag" style="margin-top:8px">观光扶梯与全景电梯均已安装</div>')+'</div></div>'
 }else{
  html=floorNav+'<div class="split2"><div class="splitCol">'+comparison+'</div><div class="splitCol"><div class="secHead boutiqueSecHead"><b>已建楼层切换</b><small>当前位于 '+fmList.find(f=>f.floor===cur)?.label+'</small></div>'+builtHtml+'<div class="row" style="margin-top:8px">'+btn('去扩建新楼层 →','pickFloorSec:build','gold')+btn('面积与通道设置','pickFloorSec:scale','btnSoft')+'</div></div></div>'
 }
 }else if(a==='staff'){
 title='员工管理'
 const BD=window.BOUTIQUE_DATA,roster=s.staff||[]
 const fmList=Object.values(s.floorMeta||{'1':{floor:1,label:'1F'}}).sort((a,b)=>a.floor-b.floor)
 const curF=s.currentFloor??1,curLbl=s.floorMeta?.[String(curF)]?.label||(curF===0?'B1':curF+'F')
 const otherBranches=(d.branches||[]).filter(b=>b.idx!==d.at&&!b.soldOut)
 const totalDailyWage=roster.reduce((sum,st)=>sum+(BD.STAFF_ROLES.find(r=>r.id===st.role)?.dailyWage||80),0)
 const staffStatText=st=>{
  const sv=st.services||0,ps=st.paidSales||0,pi=st.paidItems||0,rs=st.restocked||0
  if(st.role==='stylist'){
   const pending=Object.values(s.offers||{}).filter(o=>o.seller===st.id).length
   return '推荐 '+sv+' 次 · 成交 '+pi+' 件 · 实收 ¥'+fmt(ps)+(pending?' · 待结 '+pending:'')
  }
  if(st.role==='cashier')return '替补收银 '+sv+' 单 · 实收 ¥'+fmt(ps)+' · 收益 +'+(st.level*3)+'%'
  if(st.role==='tailor')return '承接改衣 '+sv+' 单 · 手工费 ¥'+fmt(ps)
  if(st.role==='merchandiser')return '理货整理 '+sv+' 次 · 自动补货 '+rs+' 件'
  if(st.role==='promoter')return '礼宾接待 '+sv+' 次 · 耐心 +'+(st.level*3)+'s · 推荐 +8%'
  if(st.role==='barista')return '香氛奉茶 '+sv+' 次 · 满意维持 · 推荐 +8%'
  return '累计服务 '+sv+' 次'
 }
 const rosterHtml=roster.length?'<div class="staffRoster">'+roster.map(st=>{
  const spec=BD.STAFF_ROLES.find(r=>r.id===st.role)||BD.STAFF_ROLES[0]
  const stLbl=s.floorMeta?.[String(st.floor??1)]?.label||((st.floor??1)+'F')
  return '<div class="staffItem"><div class="staffHead">'+staffPortrait(st.role,'sm',st.name)+'<div class="staffInfo"><div class="staffNameRow"><b>'+st.name+'</b><span class="staffBadge" style="background:'+spec.color+'">'+spec.name+'</span><span class="pillTag gold">Lv.'+st.level+'</span><span class="pillTag">日薪 ¥'+(spec.dailyWage||80)+'</span></div>'+
  '<div class="stockBar"><i style="width:'+st.xp+'%"></i><span>熟练度 '+st.xp+'/100 · 值守 '+stLbl+'</span></div></div></div>'+
  '<div class="staffMetrics">'+staffStatText(st)+'</div>'+
  '<div class="staffFooter staffFooterClean">'+
   ((fmList.length>1||otherBranches.length)?'<div class="staffAssignBlock"><span class="staffSecLbl">值守调派</span><div class="floorChips">'+(fmList.length>1?fmList.map(m=>'<button type="button" class="'+((st.floor??1)===m.floor?'picked':'')+'" data-a="assignStaff:'+st.id+':'+m.floor+'">'+m.label+'</button>').join(''):'')+
   otherBranches.map(b=>'<button type="button" data-a="transferStaff:'+st.id+':'+b.idx+'">→'+(b.idx===0?'总店':'分店'+b.idx)+'</button>').join('')+'</div></div>':'')+
   '<div class="staffOpsBlock"><span class="staffSecLbl">人员操作</span><div class="staffOpsBar"><div class="staffOpsMain">'+(st.level<10?btn(s.trainingPass?'免费特训 · 余 '+s.trainingPass+' 券':'特训 ¥90','trainStaff:'+st.id,'gold'):'<span class="pillTag">满级</span>')+
   btn('3D 档案','castId:'+(STAFF_ROLE_CAST_ID[st.role]||'user_custom_04'),'btnSoft')+
   ((st.floor??1)===curF?btn('看服务','observe:'+st.id,'btnSoft'):'')+'</div>'+btn('解雇','fireStaff:'+st.id,'btnDanger')+'</div></div></div></div>'
 }).join('')+'</div>':''
 const hireShort={
  cashier:'空闲时替补收银结账，提升单笔收益',
  merchandiser:'自动整理试衣留件，并从仓库补架上新',
  tailor:'自动承接改衣小单，赚取手工费与好评',
  stylist:'持衣推荐并促成成套搭配，计入个人业绩',
  promoter:'门口礼宾迎客，延长排队耐心并助推成交',
  barista:'主动奉茶安抚顾客，稳住满意度与推荐率'
 }
 const hireHtml='<div class="hireGrid2">'+(BD?.STAFF_ROLES||[]).map(r=>{const rec=!roster.length&&(r.id==='cashier'||r.id==='merchandiser');return '<div class="hireTile'+(rec?' taskTarget':'')+'">'+staffPortrait(r.id)+'<div class="hireBody"><div class="hireTop"><b>'+r.name+'</b>'+(rec?'<span class="pillTag gold">推荐首招</span>':'')+'</div><small>'+(hireShort[r.id]||r.perk)+'</small><button type="button" data-a="hireStaff:'+r.id+'" class="hireCost">确认招募 ¥'+r.hireCost+' <span>日薪 ¥'+r.dailyWage+'</span></button></div></div>'}).join('')+'</div>'
 const boostLeft=Math.max(0,Math.ceil((s.staffBoostUntil||0)-d.now))
 const staffAdCard=roster.length?(boostLeft>0?'<div class="cleanCard accent"><div class="row"><b>全员双倍服务提速生效中</b><span class="pillTag gold">剩余 '+boostLeft+'s</span></div><small>所有在岗员工服务冷却减半，加速收银、补架与改衣收益！</small></div>':adAvailable()&&!s.closed&&!s.ticket&&!d.activeInvite&&(d.adStaffLeftToday??1)>0?'<div class="cleanCard accent"><div class="row"><div><b>员工特训晋升 + 全员 3 分钟双倍提速</b><small>为最低级在岗员工免费升 1 级，并开启全员 180 秒双倍服务效率</small></div>'+adBtn('立即开启（余 '+(d.adStaffLeftToday??1)+'）','openAdStaffBoost','gold')+'</div></div>':''):''
 const members=roster.map(st=>[st.id,st.role,st.name,'Lv.'+st.level])
 const roles=BD.STAFF_ROLES.map(r=>['job-'+r.id,r.id,r.name,'¥'+r.hireCost])
 const list=rows=>rows.map(([key,role,name,meta])=>'<button type="button" data-profile="'+key+'">'+staffPortrait(role,'sm',name)+'<b>'+name+'</b><small>'+meta+'</small></button>').join('')
 html='<div class="teamBook"><div class="teamRows" role="group" aria-label="员工与岗位"><b>在岗 '+roster.length+'/12 · 日薪 ¥'+totalDailyWage+'</b>'+list(members)+'<b>招募岗位 · '+curLbl+'</b>'+list(roles)+'</div><section><div class="row"><b>档案详情</b><button type="button" class="btnSoft" id="seeJobs">查看招募岗位</button></div>'+rosterHtml+hireHtml+staffAdCard+'</section></div>'
 }else if(a==='journal'){
 title='街区手账'
 html=streetJournal()
 }else if(a==='commissions'){
 title='VIP 委托'
 const list=window.BOUTIQUE_DATA?.COMMISSIONS||[]
 const commGuide={0:['去女装选品','openDeskDept:0'],1:[(s.floors||1)<2?'去建 2F 男装层':'去男装选品','task:comm_men_floor'],2:['去买特色设施','task:comm_fixture'],3:['去切换装潢','ambiance'],4:['去员工管理','staff'],5:['去办 T 台走秀','fashion_show']}
 html='<div class="actRow left" style="margin-bottom:8px">'+btn('主线剧情 · 花间物语','剧情','btnSoft')+btn('VIP 委托赏金（'+((s.commissions||[]).length)+'/'+list.length+'）','commissions','gold')+'</div>'+
 '<div class="cards2">'+list.map((c,idx)=>{
  const guide=['林婉清想在画展开幕式穿上你的设计。','陈子谦要为第一场发布会找一身正装。','糖糖想和妈妈一起挑演出服。','顾清韵准备给新橱窗拍一组杂志大片。','沈念安想带出一支能独立看店的班底。','沈微澜会在秀场前排为下一季选款。'][idx]
  const done=(s.commissions||[]).includes(c.id),ok=commissionReadyLocal(c.id),cg=commGuide[c.id]||['前往经营','经营']
  return '<div class="storyCard'+(done?' done':ok?' ready':'')+'"><div class="storyTop">'+npcPortrait(idx,COMM_PORTRAIT_FILES[idx])+'<div><div class="row"><b>'+c.title+'</b><span class="npcBadge">'+c.npc+'</span></div><p class="quote">'+c.desc+'</p><small>'+guide+'</small></div></div>'+
  '<div class="row">'+castLink([0,4,6,2,8,1][idx])+'<small>赏金 ¥'+c.rewardCash+' · 熟练度 +'+c.rewardXp+' · 满意度 +'+c.rewardSat+'</small>'+(done?'<span class="pillTag">'+(c.id===0&&s.ch1?.result==='success'?'已结案 · 回访已完成':'已结案')+'</span>':ok?btn('领取赏金','claimComm:'+c.id,'gold'):btn(cg[0]+' →',cg[1],'btnSoft'))+'</div></div>'
 }).join('')+'</div>'
 }else if(a==='fashion_show'){
 title='主题活动'
 const live=(s.showUntil||0)>d.now,left=Math.max(0,Math.ceil((s.showUntil||0)-d.now))
 const evs=window.BOUTIQUE_DATA?.STORE_EVENTS||window.BOUTIQUE_DATA?.B1_EVENTS||[]
 const hasB1=!!s.hasBasement
 const vipAmt=d.adBudget?.quotes?.ad_vip_visit??Math.min(d.adBudget?.cashLeft??0,s.level>=6?160:s.level>=4?130:90)
 const vipAdCard=adAvailable()&&!d.adBudget?.slots?.ad_vip_visit?.stageLocked&&s.level>=2&&!s.closed&&!s.ticket&&!d.activeInvite&&(d.adVipLeftToday??1)>0?'<div class="cleanCard accent"><div class="row"><div><b>时尚博主 / VIP 探店</b><small>零成本邀约知名博主到店拍摄下单：直入 ¥'+vipAmt+'（受当日现金帽限制）· 好评 +1 · 满意度 +6 · 45 秒热潮</small></div>'+adBtn('免费邀约（余 '+(d.adVipLeftToday??1)+'）','openAdVip','gold')+'</div></div>':''
 html='<div class="splitCol"><div class="runwayBanner"><b>门店主题活动</b><small>累计举办 '+(s.showCount||0)+' 场 · VIP 会员 '+(s.vipCount||0)+' 位 · 同一时段单次生效</small></div>'+vipAdCard+
 '<div class="cards2">'+evs.map(ev=>{
  const lockedB1=ev.reqB1&&!hasB1
  return '<div class="storyCard"><div class="row"><b>'+ev.name+'</b><span class="pillTag">'+ev.scope+'</span></div><p class="quote">'+ev.desc+'</p><div class="metaRow"><span>投入 ¥'+(ev.cost||0)+'</span><span>保底收益 ¥'+ev.baseReward+'+</span><span>预算 +'+ev.boost+'</span></div>'+
  (lockedB1?btn('去建 B1 地下秀场 →','openB1Floors','btnSoft wide'):btn(live?'进行中（'+left+'s）':'举办 · ¥'+(ev.cost||0),'runB1Event:'+ev.id,live?'btnSoft wide':'gold wide'))+'</div>'
 }).join('')+'</div></div>'
 }else if(a==='audio'){
 title='店内设置'
 const st=window.sfx?.state()||{bgm:true,sfx:true,vol:0.55}
 html='<div class="settingsStack">'+
 '<div class="objList">'+
  '<button type="button" data-a="toggleBgm" class="objRow toggleRow"><span class="objRowMid"><b>店内轻音乐</b><small>'+(st.bgm?'播放中':'已暂停')+'</small></span><span class="brassSwitch'+(st.bgm?' on':'')+'" aria-hidden="true"><i></i></span></button>'+
  '<button type="button" data-a="toggleSfx" class="objRow toggleRow"><span class="objRowMid"><b>交互音效</b><small>'+(st.sfx?'已开启':'已关闭')+'</small></span><span class="brassSwitch'+(st.sfx?' on':'')+'" aria-hidden="true"><i></i></span></button>'+
 '</div>'+
 '<div class="row volRow"><span>音量</span><input id="audioVol" class="slider" type="range" min="0" max="100" value="'+Math.round(st.vol*100)+'"><b id="volVal">'+Math.round(st.vol*100)+'%</b></div>'+
 '<div class="objList settingsRail" role="group" aria-label="触屏与合规设置">'+
  '<button type="button" class="objRow settingsRow" data-a="轮盘"><span class="objRowMid"><b>触屏与移动布局</b><small>调整摇杆与按钮位置</small></span><span class="tag">调整 ›</span></button>'+
  '<button type="button" class="objRow settingsRow" data-a="legalTab:0"><span class="objRowMid"><b>隐私政策</b><small>最小必要数据与授权说明</small></span><span>›</span></button>'+
  '<button type="button" class="objRow settingsRow" data-a="legalTab:1"><span class="objRowMid"><b>用户协议</b><small>无内购与自愿激励条款</small></span><span>›</span></button>'+
 '</div></div>'
 }else if(a==='showcaseConfirm'){
 title='切换门店模式'
 html='<div class="vipBox"><p><b>精品旗舰店</b>：Lv.8、¥28,800、5 层展厅（B1 与 1F–4F）、3 间连锁分店与好友协作。</p>'+
 '<div class="vipActions">'+btn('新页打开旗舰店','openShowcaseTab','gold wide')+btn('新页打开新店','openStarterTab','btnSoft wide')+btn('当前房间载入旗舰店','showcase','green wide')+'</div></div>'
 }else if(a==='时间'){
 title='营业时间'
 const spd=s.clockSpeed??1,elap=Math.floor(s.clockElapsed??0),dur=(s.hours[1]-s.hours[0]+1440)%1440||1440
 const speeds=[[0,'暂停'],[1,'1×'],[2,'2×'],[4,'4×']]
 const shifts=[['早市','08:00–17:00',480,1020],['日场','10:00–19:00',600,1140],['晚市','12:00–22:00',720,1320],['夜市','18:00–02:00',1080,120]]
 const leftClock='<div class="splitCol"><div class="clockBanner"><div><b>今日 '+hoursText()+'</b><small>仅在店运行时推进，切后台自动暂停</small></div><span class="pursePill">'+Math.min(elap,dur)+'/'+dur+' 分</span></div>'+
 (!d.work&&!s.closed?'<div class="speedRow">'+speeds.map(([v,lbl])=>'<button type="button" data-a="clockSpeed:'+v+'" class="'+(spd===v?'gold':'')+'">'+lbl+'</button>').join('')+'<button type="button" data-a="clockSkip">+1小时</button></div>':'')+'</div>'
 const rightClock=!d.work?'<div class="splitCol"><div class="shiftGrid">'+shifts.map(([t,sub,f,u],idx)=>'<button type="button" data-a="shiftPreset:'+idx+'" class="shiftCard'+(s.hours[0]===f&&s.hours[1]===u?' picked':'')+'"><b>'+t+'</b><small>'+sub+'</small></button>').join('')+'</div>'+
 '<div class="row"><label>开门 <input id="from" type="time" value="'+clockText(s.hours[0])+'"></label><label>打烊 <input id="until" type="time" value="'+clockText(s.hours[1])+'"></label></div><div class="actRow left">'+btn('保存时间','hours','green')+(s.closed?btn('次日开门','open','gold'):btn('提前打烊','关店'))+'</div></div>':''
 html='<div class="splitEqual">'+leftClock+rightClock+'</div>'
 }else if(a==='关店'){
 title='今日打烊'
 html='<div class="kioskCard"><div class="row"><b>第 '+s.day+' 天营业小结</b><span>满意度 '+s.satisfaction+'%</span></div>'+
 '<div class="perkRow"><span>'+icon('coin')+'营收 ¥'+fmt(s.sales)+'</span><span>'+icon('bag')+'成交 '+s.sold+' 单</span><span>'+icon('receipt')+(s.day===1?'开业首日免租 ¥0':'日租 −¥80')+'</span></div>'+
 '<small>打烊后结算当日账单，未验收货物保留至次日。</small>'+btn('拉下卷帘门并打印账单','close','gold wide','receipt')+'</div>'
 }else if(a==='帮助'||a==='guide'){
 title='玩法说明书'
 html=guideManualHtml()
 }else if(a==='menuTour'){
 title='菜单与全功能导览'
 html=menuTourHtml()
 }else if(a==='trialDetails'){
  title='旗舰店体验邀请'
  html=flagshipTrialOfferHtml()
 }else if(a==='perks'&&!showOffers){
 title='店铺福利站'
 html='<div class="offerCover"><h2>春日街 · 旗舰店</h2>'+btn('查看店铺福利　→','perkList','gold')+'</div>'
 }else if(a==='perks'){
 title='店铺福利站'
 const consented=window.taptapBridge?.isPrivacyConsented?.()||false
 const ready=adAvailable()
 const buildingFl=Object.values(s.floorMeta||{}).find(m=>Math.ceil((m.readyAt||0)-d.now)>0)
 const offPend=d.offlinePending?.amount>0?d.offlinePending:null
 const vipAmt=d.adBudget?.quotes?.ad_vip_visit??Math.min(d.adBudget?.cashLeft??0,s.level>=6?160:s.level>=4?130:90)
 const hasFabricUnlock=s.level>=2||s.designs.length>BASE_COUNT||(s.wholesalers||[]).includes('W12')
 const needSize=!!(g&&(g.sizeShortage||(s.shelf[g.i]||0)<=0))
 const offBanner=offPend?('<div class="cleanCard accent offlineCard"><div class="row"><div><b>离店托管收益待领取 · ¥'+fmt(offPend.amount)+'</b><small>您离店 '+offPend.minutes+' 分钟，托管团队已为您积累基础收益，可免费直接领'+(ready&&d.adBudget?.slots?.ad_offline_double?.enabled&&!d.adBudget.slots.ad_offline_double.stageLocked?'或看视频领额外收益':'')+'</small></div><span class="pillTag gold">余 '+(d.adOfflineLeftToday??1)+'/2</span></div><div class="actRow left">'+btn('直接领取 ¥'+fmt(offPend.amount),'claimOffline','green')+(ready&&(d.offlinePending?.eligibleMinutes??d.offlinePending?.minutes??0)>=30&&(d.adOfflineLeftToday??1)>0?adBtn('加成领取 ¥'+fmt(offPend.amount+Math.min(offPend.amount,d.adBudget?.cashLeft??0)),'openAdOfflineDouble','gold'):'')+'</div></div>'):''
 const dayOne=(s.day||1)<=1
 const slotCfg=d.adBudget?.slots||{}
 const slotOpen=k=>!!slotCfg[k]&&slotCfg[k].enabled!==false
 const slotStageOk=k=>slotOpen(k)&&!slotCfg[k]?.stageLocked
 const perks=[
  {slot:'ad_daily_bonus',title:'日结经营补贴',desc:'每日打烊结算后，看视频额外获得当日营收 15% 补贴（保底 ¥35，最高 ¥110，受当日现金额度限制）',ok:slotStageOk('ad_daily_bonus')&&s.closed&&s.bill&&!s.bill.adBonusClaimed&&(d.adBonusLeftToday??1)>0,act:'openAdBonus',btn:'看视频，领 15% 日结补贴'},
  {slot:'ad_restock_size',title:'队首缺码急救调货',desc:needSize?'队首顾客「'+lineName(g.i)+'（'+(g.size||'M')+' 码）」缺货，看视频紧急调入 1 件直上货架（不替代长期备货）':'第 2 天起开放；当队首顾客因缺尺码/断货红标提醒时激活，每日限 1 次',ok:slotStageOk('ad_restock_size')&&!s.closed&&needSize&&(d.adRestockSizeLeftToday??1)>0,act:'openAdRestockSize',btn:'紧急调入 1 件'},
  {slot:'ad_relief',title:'应急周转补贴',desc:'第 2 天起资金低于 ¥100 时，看视频可获得最高 ¥85 应急周转金。不看视频也可通过售出在架库存或完成章节目标自然周转。',ok:slotStageOk('ad_relief')&&d.cash<100&&!s.closed&&(d.adReliefLeftToday??2)>0,act:'openAdRelief',btn:'看视频，领最高 ¥85 周转金'},
  {slot:'ad_offline_double',title:'离店托管收益加成',desc:offPend?'当前基础托管收益 ¥'+fmt(offPend.amount)+'，看视频可额外加成至 ¥'+fmt(offPend.amount+Math.min(offPend.amount,d.adBudget?.cashLeft??0)):'基础托管收益可免费领取；本次离店满 30 分钟后可看视频加成，每日 1 次',ok:slotStageOk('ad_offline_double')&&!!offPend&&(d.offlinePending?.eligibleMinutes??d.offlinePending?.minutes??0)>=30&&(d.adOfflineLeftToday??1)>0,act:'openAdOfflineDouble',btn:'看视频，加成领取收益'},
  {slot:'ad_fabric',title:'面料补给',desc:hasFabricUnlock?'看视频补给 1 卷面料，用于原创设计与复产增产（每日限 1 次）':'第 2 天起且达 Lv.2、创作原创或签约面料商后解锁，每次补给 1 卷面料',ok:slotStageOk('ad_fabric')&&!s.closed&&hasFabricUnlock&&(d.adFabricLeftToday??1)>0,act:'openAdFabric',btn:'看视频，领 1 卷面料'},
  {slot:'ad_vip_visit',title:'时尚博主探店',desc:s.level>=2?'第 3 天起看视频邀约 VIP 博主到店，获得 ¥'+vipAmt+'（随店级与当日额度变化）与 45 秒热潮':'第 3 天且店铺达到 Lv.2 后解锁，邀约博主探店获梯度营收与热潮',ok:slotStageOk('ad_vip_visit')&&!s.closed&&s.level>=2&&(d.adVipLeftToday??1)>0,act:'openAdVip',btn:'看视频，邀约探店 +¥'+vipAmt},
  {slot:'skip_build',title:'施工加速完工',desc:buildingFl?'看视频立即完成 '+buildingFl.label+' 扩建施工，免等待直接开放':'第 3 天起扩建新楼层施工期间可用，跳过等待立即开放',ok:slotStageOk('skip_build')&&!!buildingFl&&buildingFl.readyAt-d.now>60&&!s.closed,act:buildingFl?'openAdSkip:'+buildingFl.floor:'floors',btn:buildingFl?'立即完工，节省 '+Math.floor((buildingFl.readyAt-d.now)/60)+' 分 '+Math.ceil((buildingFl.readyAt-d.now)%60)+' 秒':'去扩建楼层',plain:!buildingFl}
 ].filter(p=>slotOpen(p.slot)&&!(offPend&&p.slot==='ad_offline_double'))
 const reasons={
  ad_daily_bonus:s.bill?.adBonusClaimed?'本期日报已领取':'打烊生成日报后可领',
  ad_restock_size:'队首顾客缺码或断货时可调货',
  ad_relief:'店内资金低于 ¥100 时可领',
  ad_offline_double:'本次离店满 30 分钟可看视频加成，基础收益可直接领取',
  ad_fabric:'达到 Lv.2、完成原创或签约面料商',
  ad_vip_visit:'店铺达到 Lv.2 后可邀约',
  skip_build:'楼层施工期间可用'
 }
 for(const p of perks){
  const slot=slotCfg[p.slot]
  p.reason=slot.stageLocked?'经营第 '+slot.minDay+' 天开放':
   !slot.left||!d.adBudget.globalLeft?'今日次数已用完':
   !p.ok?(s.closed&&p.slot!=='ad_daily_bonus'?'开门后查看':reasons[p.slot]):
   !ready?(consented?'视频暂不可用，可继续经营':'未开启视频，可继续经营'):''
  p.ok=!p.reason
 }
 const readyPerks=perks.filter(p=>p.ok)
 const lockedPerks=perks.filter(p=>!readyPerks.includes(p))
 const renderPerkBlock=p=>{
  const slot=slotCfg[p.slot]
  const action=p.ok?adBtn(p.btn,p.act,'plate--ad',false):
   '<span class="tag">'+p.reason+'</span>'+(p.plain&&!slot.stageLocked?btn(p.btn,p.act,'btnSoft'):'')
  return '<div class="perkTile'+(p.ok?' active':'')+'"><div class="row"><b>'+p.title+'</b><span class="tag">余 '+slot.left+'/'+slot.limit+'</span></div><small>'+p.desc+'</small><div class="perkTileFoot">'+action+'</div></div>'
 }
 const hasFlagship=!!(flagshipTrialOfferHtml()||offBanner)
 const activePerkTab=perkSubTab==='flagship'&&!hasFlagship?'daily':perkSubTab
 const perkNav='<div class="subModNav"><div class="subModTabs" role="tablist">'+
  [['flagship','旗舰体验'+(hasFlagship?' · 推荐':'')],['daily','日常激励 · '+perks.length]].map(([k,l])=>'<button type="button" role="tab" aria-selected="'+(activePerkTab===k)+'" class="'+(activePerkTab===k?'picked':'')+'" data-a="pickPerkSub:'+k+'">'+l+'</button>').join('')+
  '</div><span class="tag">今日余 '+(d.adBudget?.globalLeft??0)+' 次 · 现金帽 ¥'+fmt(d.adBudget?.cashLeft??0)+'</span></div>'
 const recoverHtml=(d.adPending||sessionStorage.getItem('pendingAdSettlement'))?'<div class="storyFocusedCard"><b>视频奖励待确认</b><div class="actRow left" style="margin-top:8px">'+btn('确认奖励','recoverAdReward','gold')+(d.adPending?btn('取消预留','cancelAdPending','btnSoft'):'')+'</div></div>':''
 const perkBody=activePerkTab==='flagship'
  ?(offBanner+flagshipTrialOfferHtml()||'<div class="storyFocusedCard"><small class="muted">当前暂无旗舰体验邀请，可切换至「日常激励」查看自愿视频福利。</small></div>')
  :('<div class="perkCards2">'+(readyPerks.concat(lockedPerks)).map(renderPerkBlock).join('')+'</div>')
 html=perkNav+recoverHtml+perkBody+'<div class="perkFootLinks"><button type="button" class="textLink" data-a="account">'+(consented?'管理广告授权':'开启可选广告授权')+'</button><button type="button" class="textLink" data-a="legal">隐私政策与用户协议</button></div>'
 }else if(a==='account'){
 title=authUser?'账号与云端存档':'登录 / 注册账号'
 html=accountPanelHtml()
 }else if(a==='legal'){
 title='隐私政策、用户协议与账号注销'
 html=legalDocHtml(legalTab)
 }else if(a==='经营'){
 title='经营总览'
 html=manage()
 }else if(a=='联机'){
 title='好友协作'
 const svcs=(window.BOUTIQUE_DATA?.COOP_SERVICES||[]).map(x=>x.id)
 const svcOpts=svcs.map(v=>'<option value="'+v+'">'+v+'</option>').join('')
 const durOpts='<option value="180">3 分钟</option><option value="300" selected>5 分钟</option><option value="600">10 分钟</option>'
 const myCard='<div class="cleanCard"><div class="row"><div><small>我的玩家 ID</small><b style="font-size:16px;letter-spacing:1px">'+(d.pid||'RK-000000')+'</b></div><div class="actRow"><span class="pillTag">今日补贴 '+(d.subsidyLeftToday??5)+'/5</span>'+btn('复制 ID','copyMyPid','gold')+(!d.activeInvite?btn(d.roomLocked?'解锁房间':'锁定房间','toggleRoomLock',d.roomLocked?'btnDanger':'btnSoft'):'')+(!d.activeInvite?btn(d.coopDecorAllowed?'货架授权：开':'货架授权：关','toggleCoopDecor',d.coopDecorAllowed?'green':'btnSoft'):'')+'</div></div>'+
 '<small>'+(d.roomLocked?'房间已锁定，暂停接收新访客与邀请。':'仅限好友或专属链接入店，一人一岗；房主可按需临时开启好友货架摆放授权。')+'</small>'+
 '<div class="formBar"><input type="text" id="friendPidInput" maxlength="12" placeholder="输入好友 ID（如 RK-XXXXXX）" aria-label="好友玩家ID">'+btn('加好友','sendFriendReq','green')+'</div></div>'
 const activeBanner=d.activeInvite?'<div class="cleanCard accent"><div class="row"><div><b>正在协助「'+d.activeInvite.ownerName+'」· '+d.activeInvite.service+'</b><small>剩余 '+Math.max(0,Math.ceil(d.activeInvite.until-d.now))+'s · 报酬 ¥'+d.activeInvite.wage+' + 补贴 ¥'+d.activeInvite.subsidy+'</small></div>'+btn('返回本店','leaveInvite:'+d.activeInvite.id,'btnSoft')+'</div></div>':''
 const phrases=d.presetPhrases||['缺M码','请调价','准备下班','补货','求救','谢谢','稍等']
 const phraseHtml=(d.activeInvite||d.outgoingInvites?.some(x=>x.status==='active'))?('<div class="cleanCard"><div class="secHead"><b>快捷短语</b></div><div class="actRow left">'+phrases.map(t=>btn(t,'sendPhrase:'+t,'btnSoft')).join('')+'</div>'+(d.coopPhrases?.length?'<div class="noticeBox">'+d.coopPhrases.slice(-4).reverse().map(x=>'<small>'+x.from+'（'+x.role+'）：'+x.text+'</small>').join('')+'</div>':'')+'</div>'):''
 const frHtml='<div class="secHead"><b>好友列表</b><small>'+(d.friends?.length||0)+' 位好友</small></div>'+
  (d.friends?.length?d.friends.map(f=>'<div class="cleanCard"><div class="row"><div><b>'+f.name+'</b> <small style="display:inline">'+f.pid+'</small></div><div class="actRow"><span class="pillTag gold">亲密度 '+f.intimacy+' · Lv.'+f.intimacyLv+'</span>'+btn('拉黑','blockUser:'+f.uid,'btnDanger')+'</div></div>'+
  (!d.activeInvite?'<div class="formBar"><select id="invSvc_'+f.uid+'">'+svcOpts+'</select><input id="invWage_'+f.uid+'" type="number" min="10" max="120" value="30" title="工资"><select id="invDur_'+f.uid+'">'+durOpts+'</select>'+btn('邀请协助','sendFriendInvite:'+f.uid,'green')+'</div>':'')+'</div>').join(''):'<div class="cleanCard"><small>暂无好友。输入玩家 ID 添加，或在右侧生成专属邀请链接。</small></div>')
 const blockHtml=d.blocked?.length?('<div class="secHead"><b>黑名单</b><small>'+d.blocked.length+'</small></div>'+d.blocked.map(b=>'<div class="cleanCard"><div class="row"><span>'+b.name+'（'+b.pid+'）</span>'+btn('解除','unblockUser:'+b.uid,'btnSoft')+'</div></div>').join('')):''
 const reqHtml=d.friendRequests?.length?('<div class="secHead"><b>好友申请</b><small>'+d.friendRequests.length+'</small></div>'+d.friendRequests.map(r=>'<div class="cleanCard"><div class="row"><div><b>'+r.fromName+'</b><small>'+r.fromPid+'</small></div><div class="actRow">'+btn('同意','acceptFriendReq:'+r.fromUid,'green')+btn('拒绝','rejectFriendReq:'+r.fromUid,'btnSoft')+'</div></div></div>').join('')):''
 const incHtml=d.incomingInvites?.length?('<div class="secHead"><b>收到的邀请</b><small>'+d.incomingInvites.length+'</small></div>'+d.incomingInvites.map(inv=>'<div class="cleanCard warn"><div class="row"><b>'+inv.ownerName+' · 邀请协助「'+inv.service+'」</b><span class="pillTag dark">'+Math.round(inv.duration/60)+' 分钟</span></div><div class="metaRow"><span>工资 ¥'+inv.wage+'</span><span>平台补贴 ¥'+inv.subsidy+'</span><span>亲密度 +'+inv.intimacyGain+'</span></div><div class="actRow left">'+btn('接受并前往','acceptFriendInvite:'+inv.id,'gold')+btn('拒绝','rejectFriendInvite:'+inv.id,'btnSoft')+'</div></div>').join('')):''
 const outHtml=d.outgoingInvites?.length?('<div class="secHead"><b>已发出的邀请</b><small>'+d.outgoingInvites.length+'</small></div>'+d.outgoingInvites.map(inv=>'<div class="cleanCard"><div class="row"><div><b>'+inv.toName+' · '+inv.service+'</b><small>托管 ¥'+inv.wage+' · '+(inv.status==='active'?'协店中（剩余 '+Math.max(0,Math.ceil(inv.until-d.now))+'s）':'待确认')+'</small></div>'+(inv.status==='pending'?btn('撤回','cancelFriendInvite:'+inv.id,'btnSoft'):btn('移出','kickFriendInvite:'+inv.id,'btnDanger'))+'</div></div>').join('')):''
 const linkHtml=!d.activeInvite?('<div class="cleanCard"><div class="secHead"><b>专属邀请链接</b><small>好友打开即加好友并入岗</small></div><div class="formBar"><select id="linkSvc">'+svcOpts+'</select><input id="linkWage" type="number" min="10" max="120" value="30" title="工资"><select id="linkDur">'+durOpts+'</select>'+btn('生成链接','createInviteLink','gold')+'</div>'+
  (d.inviteLinks?.map(lk=>'<div class="row" style="padding-top:6px;border-top:1px solid #efe6d6"><span>'+lk.service+' · ¥'+lk.wage+' · '+Math.round(lk.duration/60)+'分</span><div class="actRow">'+btn('复制链接','copyInviteLink:'+lk.token,'green')+btn('撤销','revokeInviteLink:'+lk.token,'btnDanger')+'</div></div>').join('')||'')+'</div>'):''
 const rateHtml=d.rateableCoops?.length?('<div class="secHead"><b>协作评价</b><small>双方各 +5 亲密度</small></div>'+d.rateableCoops.map(rc=>'<div class="cleanCard accent"><div class="row"><div><b>'+rc.partnerName+' · '+rc.service+'</b><small>协作已完成，送出好评提升亲密度</small></div>'+btn('送出好评 +5','rateCoop:'+rc.id,'gold')+'</div></div>').join('')):''
 const noticeHtml=d.notices?.length?('<div class="cleanCard"><div class="secHead"><b>协作动态</b></div><div class="noticeBox">'+d.notices.slice().reverse().map(n=>'<small>'+n.text+'</small>').join('')+'</div></div>'):''
 html='<div class="split2"><div class="splitCol">'+myCard+activeBanner+frHtml+blockHtml+'</div><div class="splitCol">'+reqHtml+incHtml+outHtml+rateHtml+phraseHtml+linkHtml+noticeHtml+'</div></div>'
 }else if(a=='日报'){
 const r=s.bill,aud=r?.audit||d.inventoryAudit||{purchased:0,warehouse:0,shelf:0,fitting:0,sold:0,balanced:true}
 const tr=d.flagshipTrial
 title=tr?.active?'旗舰店限时体验结算':(r?'第 '+r.day+' 天营业日报':'营业日报')
 const trialSettleBox=tr?.active?('<div class="cleanCard accent"><div class="row"><b>旗舰店体验日创业补贴结算</b><span class="pillTag gold">+¥'+fmt(tr.bonusEstimate)+'</span></div>'+
  '<small>体验日售出 '+tr.trialSold+' 件 · 净营收 ¥'+fmt(tr.trialProfit)+' · '+(!tr.revenueRate?'固定创业补贴 ¥'+tr.baseBonus+'（终身 1 次，不占日常现金广告日帽）':'按保底 ¥'+tr.baseBonus+' + '+Math.round(tr.revenueRate*100)+'% 折算（封顶 ¥'+tr.maxBonus+'）')+'</small>'+
  '<small>结算后可用资金：<b>¥'+fmt(Math.round((tr.starterCash+tr.bonusEstimate)*10)/10)+'</b>（原 ¥'+tr.starterCash+' + 补贴 ¥'+fmt(tr.bonusEstimate)+'）</small>'+
  btn('领取 +¥'+fmt(tr.bonusEstimate)+' 补贴 · 结束体验','finishFlagshipTrial','gold wide','shop')+'</div>'):''
 const leftRec=trialSettleBox+dailyOrderHtml()+(r?'<div class="receipt"><div class="receiptStamp">'+(r.net>=0?'盈利':'结算')+'</div><h3>人 靠 衣 装 · 利润表</h3><small>成交 '+r.sold+' 单　送客 '+r.lost+' 人　满意度 '+(r.satisfaction??s.satisfaction)+'%</small>'+[['营业收入',r.sales,'coin'],['售出成本',-r.cost,'box'],['薪酬与员工日薪（¥'+(r.staffWage||0)+'）',-r.wage,'people'],['撤单定金',-(r.fees||0),'box'],[r.rent===0?'房租（开业首日免租）':'房租',-r.rent,'shop'],['净利润',r.net,'star']].map(([k,v,ic])=>'<div class="row"><span>'+icon(ic)+' '+k+'</span><b>'+v+'</b></div>').join('')+'</div>'+(r.reset?'<small class="muted">连续亏损，已恢复街价。</small>':''):'<div class="guidedEmpty">'+icon('receipt')+'<b>首张结算小票尚未生成</b><p>营业结束拉下卷帘门后，将在这里自动生成当日利润表、成本明细与五账核对。</p><div class="actRow">'+btn('返回卖场继续营业','exit','green')+(!s.closed&&!d.work&&!d.activeInvite?btn('去查看打烊结算','关店','btnSoft','receipt'):'')+'</div></div>')
 const reportBonusBtn=!tr?.active&&r&&s.closed&&!r.adBonusClaimed&&adAvailable()&&!d.work&&!d.activeInvite&&(d.adBonusLeftToday??1)>0?adBtn('领 15% 日结补贴（最高 ¥110）','openAdBonus','gold wide'):''
 const reportOpenBtn=!tr?.active&&s.closed&&!d.work&&!d.activeInvite?btn('第 '+(s.day+1)+' 天 · 开门营业','open','green wide','shop'):''
 const reportActions=(reportBonusBtn||reportOpenBtn)?'<div class="reportActs">'+reportBonusBtn+reportOpenBtn+'</div>':''
 const nextGuest=s.nextRegular&&streetCast[s.nextRegular.profile]
 const tomorrow=r&&s.closed&&d.checkin?'<div class="cleanCard"><b>明日开店前</b><p>'+
  (s.nextRegular?.note?escHtml(s.nextRegular.note):nextGuest?nextGuest[1]+'还会来，记得留一件'+lineName(s.nextRegular.sku)+'（'+s.nextRegular.size+' 码）。':'下一单从橱窗开始，先看看货架上还有几件。')+
  '</p><small>开店后前 3 分钟完成每日订单，多得 1 卷面料。</small><div class="actRow">'+btn('查看街区手账','journal','green')+btn('准备库存','经营','btnSoft')+'</div></div>':''
 const rightRec='<div class="splitCol">'+reportActions+'<small>'+columnNote()+'</small>'+tomorrow+reportDetails(r)+'<div class="v2Audit"><b>核心款与原创 · 五账 '+(aud.balanced?'平衡':'待核对')+'</b>'+auditDetails(aud)+'</div></div>'
 html='<div class="split2"><div class="splitCol">'+leftRec+'</div>'+rightRec+'</div>'
 }else if(a=='分店'){
 title='分店管理'
 const specs=window.BOUTIQUE_DATA?.BRANCH_SPECS||[],brs=d.branches||[]
 const curCust=s.custodian?s.staff?.find(x=>x.id===s.custodian):null
 const sellOverlay=sellBranchIdx!==null?('<div class="adOverlay"><div class="adCard"><b>确认出售「'+specs[sellBranchIdx].name+'」</b><small>出售后立即回笼资金，但永久无法赎回，该分店名额不可恢复。</small>'+
  '<button type="button" class="lockChk'+(sellBranchConfirm?' checked':'')+'" data-a="toggleSellConfirm"><i class="chkBox">'+(sellBranchConfirm?'✓':'')+'</i><span>我确认永久出售该分店</span></button>'+
  '<div class="row">'+btn('确认出售','confirmSellBranch',sellBranchConfirm?'coral':'btnSoft')+btn('取消','cancelSellBranch','btnSoft')+'</div></div></div>'):''
 const kpiBar='<div class="kpiStrip"><div class="kpiMini"><b>¥'+fmt(d.cash)+'</b><small>连锁可用资金</small></div><div class="kpiMini"><b>Lv.'+(d.brandLevel??s.level)+'</b><small>品牌声望 · 好评 '+(d.brandReviews??s.reviews)+'</small></div><div class="kpiMini"><b>'+brs.filter(x=>!x.soldOut).length+'/3 间</b><small>在营门店（单店时钟）</small></div></div>'
 const custBar='<div class="cleanCard'+(curCust?' accent':' warn')+'"><div class="row"><div><b>本店托管：'+(curCust?curCust.name+' 值守中':'尚未指派')+'</b><small>开设新分店或前往其他分店前，需先指派一名托管人。</small></div>'+
  (s.staff?.length?btn(curCust?'更换托管':'指派托管','assignCustodian:'+s.staff[0].id,'green'):btn('招募托管店长 · ¥150','assignCustodian:__auto__','gold'))+'</div></div>'
 const mapCards='<div class="secHead"><b>旗下门店</b><small>共享资金、品牌声望与货源库</small></div><div class="branchList">'+brs.map(b=>{
  const sp=specs[b.idx]||{name:'分店 '+b.idx,sellable:b.idx>0}
  const here=b.idx===d.at
  return '<div class="branchItem'+(here?' active':b.soldOut?' soldCard':'')+'"><div class="branchMeta"><div class="row"><b>'+sp.name+'</b>'+(b.soldOut?'<span class="pillTag warn">已售出</span>':here?'<span class="pillTag dark">当前所在</span>':b.custodian?'<span class="pillTag">已托管</span>':'<span class="pillTag warn">未托管</span>')+'</div>'+
  '<div class="metaRow"><span>Lv.'+b.level+'</span><span>'+b.floors+'/8 层</span><span>仓存 '+b.stockTotal+'</span><span>在架 '+b.shelfTotal+'</span></div></div><div class="actRow">'+
  (b.soldOut?'':here?'':btn('前往该店','teleportBranch:'+b.idx,'green','door'))+
  (!b.soldOut&&sp.sellable?btn('出售分店','openSellBranch:'+b.idx,'btnDanger'):'')+'</div></div>'
 }).join('')+'</div>'
 const nextSpec=specs[d.count]
 const openBox=d.count<3?('<div class="cleanCard"><div class="secHead"><b>拓展新分店</b><span class="pillTag gold">¥'+fmt(nextSpec.openCost)+'</span></div><b>'+nextSpec.name+'</b><small>需 Lv.'+nextSpec.reqLevel+' 或累计营收 ¥'+nextSpec.reqSales+'，且原店已托管。</small><div class="actRow left">'+btn('开设分店 · ¥'+fmt(nextSpec.openCost),'openBranchV2','gold')+'</div></div>'):'<div class="cleanCard accent"><b>已达 3 间门店上限（总店 + 2 间分店）</b><small>各店独立布局与营业时钟，可在下方跨店调货。</small></div>'
 const activeTargets=brs.filter(b=>b.idx!==d.at&&!b.soldOut)
 const tfBox=activeTargets.length?('<div class="cleanCard"><div class="secHead"><b>跨店调货</b><small>发货后在目标店签收入库</small></div><div class="formBar tfBar"><select id="tfTo">'+activeTargets.map(b=>'<option value="'+b.idx+'">'+(specs[b.idx]?.name||('分店'+b.idx))+'</option>').join('')+'</select><select id="tfSku">'+names.map((nm,idx)=>'<option value="'+idx+'">'+nm+'（仓 '+s.stock[idx]+'）</option>').join('')+'</select><input id="tfQty" type="number" min="1" max="30" value="3">'+btn('发出调货','transferStock','green')+'</div></div>'):''
 const trList=(d.transfers||[]).filter(t=>t.status==='IN_TRANSIT')
 const trHtml=trList.length?('<div class="secHead"><b>在途调货单</b><small>'+trList.length+' 笔</small></div>'+trList.map(tr=>'<div class="cleanCard"><div class="row"><div><b>'+names[tr.sku]+' ×'+tr.qty+'</b><small>'+(specs[tr.fromIdx]?.name||'源店')+' → '+(specs[tr.toIdx]?.name||'目标店')+' · #'+tr.id.slice(-6)+'</small></div><div class="actRow">'+btn('签收入库','receiveTransfer:'+tr.id,'green')+btn('取消退仓','cancelTransfer:'+tr.id,'btnDanger')+'</div></div></div>').join('')):''
 html=sellOverlay+'<div class="split2"><div class="splitCol">'+kpiBar+custBar+mapCards+'</div><div class="splitCol">'+openBox+tfBox+trHtml+'</div></div>'
 }
 const previousProfile=modal.open&&$('.teamBook')?.dataset.selected
 $('#panel').dataset.view=a
 $('#panel').innerHTML='<div class="row panelTitle"><h2>'+title+'</h2>'+btn('×','exit')+'</div>'+html+'<div id="warn"></div>'
 if(a==='staff'){
  const book=$('.teamBook')
  const rows=[...book.querySelectorAll('[data-profile]')]
  const details=book.querySelectorAll('.staffItem,.hireTile')
  function showProfile(row){
   book.dataset.selected=row.dataset.profile
   rows.forEach((el,i)=>{
    el.setAttribute('aria-pressed',String(el===row))
    details[i].hidden=el!==row
   })
   book.querySelector('.staffRoster')?.toggleAttribute('hidden',row.dataset.profile.startsWith('job-'))
   book.querySelector('.hireGrid2').hidden=!row.dataset.profile.startsWith('job-')
  }
  rows.forEach(row=>row.onclick=()=>showProfile(row))
  book.querySelector('#seeJobs').onclick=()=>{
   const first=book.querySelector('[data-profile^="job-"]')
   showProfile(first)
   first.focus()
  }
  showProfile(rows.find(row=>row.dataset.profile===previousProfile)||rows[0])
 }
 if($('#onboardPopup'))$('#onboardPopup').hidden=true
 if(!modal.open)modal.showModal()
 document.body.classList.add('dialog-open')
 const wideScreens=['journal','floors','staff','联机','分店','经营','ambiance','fashion_show','commissions','剧情','帮助','guide','menuTour','fixture_detail','日报','时间','perks']
 modal.classList.toggle('wideModal',wideScreens.includes(a))
 modal.classList.toggle('showMarket',a==='商城')
 modal.classList.toggle('mapMode',a==='菜单')
 modal.classList.toggle('pcMode',a==='电脑')
 renderOnboardPopup()
 if(a==='菜单'){
  floor3d.preview(-1,$('#miniStore'))
 }
 if(a==='ambiance'){
  const bEl=$('#lightBright'),bVal=$('#lightBrightVal')
  if(bEl)bEl.oninput=()=>{
   const bright=+bEl.value
   if(bVal)bVal.textContent=bright+'%'
   window.floor3d?.setLightTune?.({bright})
  }
 }
 if(a==='电脑'){
  if(pcDept===-1){floor3d.preview(pcSku,$('#turntable'));$('#qty'+pcSku).oninput=priceOrder;priceOrder()}
  else if(pcDept>=0&&pcDept<10&&$('#turntable'))floor3d.preview({type:'extSku',id:extSku,shape:itemShapeKey(window.BOUTIQUE_DATA.CATALOG_200[extSku])},$('#turntable'))
 }
 if(a==='商城'){
  if(mktTab==='core')floor3d.preview(featured,$('#turntable'))
  else floor3d.preview({type:'extFix',k:extFix},$('#turntable'))
 }
 if($('#audioVol'))$('#audioVol').oninput=e=>{$('#volVal').textContent=e.target.value+'%';window.sfx?.setVolume(+e.target.value/100)}
 modal.dataset.screen=a
 if($('#role')){
 const selector=$('#role')
 selector.hidden=true
 const badges=document.createElement('div');badges.className='roles10'
 selector.parentNode.before(badges)
 const updateRole=()=>{for(const b of badges.children)b.classList.toggle('current',b.dataset.value===selector.value)}
 for(const [idx,opt] of Array.from(selector.options).entries()){
 const b=document.createElement('button');b.type='button';b.dataset.value=opt.value
 b.innerHTML=icon(['cash','box','cut','call','shirt','bag','star','receipt'][idx])+opt.value
 b.onclick=()=>{selector.value=opt.value;selector.onchange();updateRole()}
 badges.append(b)
 }
 updateRole()
 const hint=document.createElement('small')
 $('#role').parentNode.after(hint)
 const calc=()=>hint.textContent='预计托管 '+(+$('#pay').value*($('#role').value=='整班收银'?12:1))+' 金币'
 $('#role').onchange=$('#pay').oninput=()=>{calc();updateRole()}
 calc()
 }
}
window.offerCommand=fields=>sync({...jobContext(),action:'推销',...fields})
window.dutyCommand=fields=>sync({...jobContext(),action:'staff_duty',...fields})
// Keep the exact serialized command across one transport retry. Never queue offline spending.
let retryAt=0,networkFailures=0
function noteDisconnected(){
 retryAt=Date.now()+Math.min(8000,500*2**Math.min(4,networkFailures++))
 if(networkFailures===1&&d)toast('连接中断，已暂停操作。联网后将核对店铺进度。')
}
async function shopRequest(url,p){
 const opts=p?{method:'POST',priority:'high',headers:{...demoHeaders,'Content-Type':'application/json'},
  body:JSON.stringify({...p,pos:window.floor3d?floor3d.pose().slice(0,2).map(Number):[window.firstFloor?.pose.x??0,window.firstFloor?.pose.z??4.27],
   key:Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')})}:{headers:demoHeaders,priority:d?'auto':'high'}
 if(!p&&window.gameStartup&&!d){
  const res=await window.gameStartup.read(url,'读取存档',demoHeaders)
  return [res,await res.json()]
 }
 for(let attempt=0;;attempt++){
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),p?12000:8000)
  try{
   const res=window.singlePreview?await window.previewRequest(url,opts):await fetch(url,{...opts,signal:controller.signal})
   if(res.status>=500)throw Error('service unavailable')
   return [res,await res.json()]
  }catch(err){
   if(attempt||!p?.expectedShopper||window.singlePreview||document.hidden||navigator.onLine===false)throw err
   await new Promise(resolve=>setTimeout(resolve,350))
   if(document.hidden||navigator.onLine===false)throw err
  }finally{clearTimeout(timer)}
 }
}
async function sync(p,force=false){
 if(!window.singlePreview&&d){
  if(p&&(!navigator.onLine||networkFailures)){
   if(!p.automatic)toast('正在核对存档，本次操作未提交，请稍后再试')
   return false
  }
  if(!p&&!force&&(!navigator.onLine||Date.now()<retryAt))return
  if(p&&!p.expectedShopper)p={...p,expectedShopper:d.adSubject}
 }
 if(p&&d?.flagshipTrial?.active&&p.trialStartedAt==null)p={...p,trialStartedAt:d.flagshipTrial.startedAt}
 if(coachSpendBlocked(p)){
  toast('新手引导中已锁定无关消费，请按高亮指引完成当前步骤（或点「跳过教学」）')
  return false
 }
 if(busy){if(!p&&!force)return;await new Promise(resolve=>setTimeout(resolve,70));return sync(p,force)}
 busy=true
 try{
 let url='/api'
 if(!p&&d&&window.floor3d){
 const [x,z,yaw]=floor3d.pose()
 url+='?room='+d.room+'&x='+x+'&z='+z+'&yaw='+yaw
 }
 let r,data
 try{[r,data]=await shopRequest(url,p)}catch(err){
  noteDisconnected()
  if(p&&!p.automatic)toast('尚未确认结果，请联网核对余额和库存后再操作')
  return false
 }
 if(!r.ok&&(p?.action==='skip_build'||p?.action?.startsWith('ad_')))shopEvent('ad_reject',p.action)
 diagnostics=r.headers?.get?.('X-Shop-Diagnostics')==='1'
 startDiagnostics()
 if(r.status===401){
  if(await fetchAuthMe()){location.reload();return}
  const logout=await fetch('/auth/logout',{method:'POST',credentials:'same-origin'})
  if(logout.ok)location.reload()
  else toast('登录已失效，请刷新后重新登录')
  return
 }
 if(data.code==='E_SHOPPER_CHANGED'||(!force&&d&&data.shop&&data.adSubject!==d.adSubject)){
  location.reload()
  return false
 }
 if(data.error){if(!p?.automatic||!p.employee)toast((data.code?'['+data.code+'] ':'')+data.error);return}
 if(networkFailures){
  networkFailures=retryAt=0
  shopEvent('connection_restored')
  toast('连接已恢复，已读取最新店铺进度')
 }
 if(d&&data.adSubject!==d.adSubject){
  rewardClock=null
  firstOrderReported=false
 }
 const returned=d?.flagshipTrial?.active&&!data.flagshipTrial?.active&&data.flagshipTrialDone
 const resumed=!d&&data.flagshipTrialDone?.automatic&&data.now-data.flagshipTrialDone.finishedAt<3
 const changed=d&&((data.work?.id!==d.work?.id)||(data.activeInvite?.id!==d.activeInvite?.id))
 let settled=!s?.closed&&data.shop.closed&&!data.work&&!data.activeInvite
 if(!authUser&&['setup','starter'].includes(p?.action)&&data.shop.setup)shopEvent('guest_start')
 if(p?.action==='skip_build'||p?.action?.startsWith('ad_')){
  shopEvent('ad_reward',p.action)
  reportOnce('reward_session')
  if(!rewardClock&&sessionSteps.has('reward_session')&&!sessionSteps.has('reward_active_10m'))
   rewardClock={start:document.hidden?null:performance.now(),elapsed:0}
 }
 updateRewardClock()
 if(!data.work&&!data.activeInvite&&!data.flagshipTrial?.active&&data.shop.day===1){
  if(p?.action==='buy')reportOnce('first_purchase')
  if(p?.action==='补货'||p?.action==='restock_shelf')reportOnce('first_restock')
 }
 if(!d?.flagshipTrial?.active&&data.flagshipTrial?.active&&p)reportOnce('trial_start')
 if(returned)reportOnce('trial_return')
 if(settled&&s?.setup&&s.day===1&&!d.flagshipTrial?.active&&!data.work&&!data.activeInvite)reportOnce('day_close')
 if(!firstOrderReported&&!d?.flagshipTrial?.active&&!data.flagshipTrial?.active&&!data.work&&!data.activeInvite&&s?.setup&&s.day===1&&s.sold===0&&
    d.at===data.at&&s.day===data.shop.day&&data.shop.sold>0&&['收银','self_checkout','staff_duty'].includes(p?.action)){
  firstOrderReported=true
  shopEvent('first_order_done',undefined,Math.min(86400,Math.round(performance.now()/1000)))
 }
 const newArrival=data.shop.orders.some(q=>q.arrived&&!s?.orders.some(old=>old.id===q.id&&old.arrived))
 let priorSale=s?.saleDetail,prev=s?.last
 if(coach?.step===2&&coach.key===tourKey()&&p?.action==='收银'&&p.gesture==='bag'&&data.shop.sold>s.sold){
  coach.step=3;coach.fold=false;coachSave()
 }
 d=data;s=d.shop;g=d.guest
 if(returned){
  target='';modal.close()
  window.floor3d?.work.close()
  // floor3d.update resets the edit session after receiving the restored catalogue.
  window.fleurCastBook?.close()
  $('#fleurInspectOverlay.open #fiCloseBtn')?.click()
  draw()
  toast((returned.automatic?'体验已结束':'已结算')+' · 补贴 +¥'+fmt(returned.bonus)+' 已到账')
  if(s.setup&&s.suppliers.length&&d.flagshipTrialDone)openPage('returnGift')
  return p?.action==='finish_flagship_trial'
 }
 const stayOpen=['daily_checkin','story_choice','ambiance','clock','preview_floor','build_floor','skip_build','sign_wholesaler','buy_fabric','buy_clearance','unlock_catalog','buy_ext','stock_ext','restock_shelf','price_ext','buy_fixture_ext','hire_staff','train_staff','assign_staff','fire_staff','transfer_staff','upgrade_speed','assign_custodian','transfer_stock','receive_transfer','cancel_transfer','clearance_liquidate','sell_branch','friend_request','friend_accept','friend_reject','invite_friend','reject_invite','cancel_invite','create_invite_link','service_desk','unlock_case','resolve_after_sales','toggle_coop_decor','rate_coop','ad_relief','ad_daily_bonus','ad_gacha','ad_rush_promo','ad_airdrop_orders','ad_fabric','ad_vip_visit','ad_staff_boost','ad_restock_size','ad_auto_tidy','ad_design_bonus','claim_offline','ad_offline_double']
 if((p&&!p.automatic&&!stayOpen.includes(p.action))||changed)modal.close()
 if(changed||p?.action==='switch'||p?.action==='branch'||p?.action==='sell_branch')target=''
 if(p?.action==='layout')floor3d.revert()
 draw()
 if(resumed)toast('旗舰店已到时，补贴 +¥'+fmt(d.flagshipTrialDone.bonus)+' 已带回原店')
 if(modal.open&&$('[data-rush]')&&s.dailyOrder){
  const left=s.dailyOrder.rushUntil-s.clockElapsed
  if(left<=0||s.dailyOrder.done)$('.dailyOrder').outerHTML=dailyOrderHtml()
  else $('[data-rush]').textContent=clockSeconds(left)
 }
 if(modal.open&&page==='self_checkout'&&$('#laneMonitor'))$('#laneMonitor').innerHTML=laneStatus()
 if(newArrival&&modal.open&&page==='task'&&$('#panel .transitList'))atTask('补货')
 if(modal.open&&stayOpen.includes(p?.action))openPage(page)
 if(settled){target='';if(window.floor3d){floor3d.work.close();floor3d.revert()}openPage('日报')}
 else if(!p?.automatic&&prev&&prev!==s.last&&!modal.open&&!s.last.includes('成交')&&!s.last.includes('收入'))toast(s.last)
 if(!changed&&p?.action!=='switch'&&prev!==undefined&&s.saleDetail&&s.saleDetail.day===s.day&&
    (priorSale?.day!==s.day||priorSale?.n!==s.saleDetail.n)&&!returned)toast(saleText(s.saleDetail))
 let sig=JSON.stringify([d.friends,d.friendRequests,d.incomingInvites,d.outgoingInvites,d.activeInvite,d.inviteLinks,d.notices])
 if(modal.open&&page=='联机'&&sig!==seen){
   const activeEl=document.activeElement
   if(!activeEl||!modal.contains(activeEl)||!['INPUT','SELECT'].includes(activeEl.tagName)){
    openPage(page)
   }
 }
 seen=sig
 if(p&&!(p.action==='推销'&&p.mode))taskResult(p)
 if(changed&&!d.work&&!d.activeInvite)toast('已返回自己的店 · 累计协作收益 ¥'+d.earned)
 return p?.action==='推销'&&p.mode?data.offerResult:true
 }catch(e){toast('连接中断，等待恢复…');console.error(e)}finally{busy=false}
}
let awaitDelivery=false,placingOrder=false
document.onclick=e=>{
 if(opsDrawerOpen&&!e.target.closest?.('#head')){
  opsDrawerOpen=false
  const dr=$('#opsDrawer'),ob=$('#opsBtn')
  if(dr)dr.hidden=true;if(ob)ob.setAttribute('aria-expanded','false')
 }
 let a=e.target.closest('button')?.dataset.a
 if(!a||!d)return
 window.sfx?.unlock()
 if(a==='toggleOpsDrawer'){
  opsDrawerOpen=!opsDrawerOpen
  const dr=$('#opsDrawer'),ob=$('#opsBtn')
  if(dr)dr.hidden=!opsDrawerOpen
  if(ob)ob.setAttribute('aria-expanded',String(opsDrawerOpen))
  return
 }
 if(opsDrawerOpen&&e.target.closest?.('#opsDrawer')){
  opsDrawerOpen=false
  const dr=$('#opsDrawer'),ob=$('#opsBtn')
  if(dr)dr.hidden=true;if(ob)ob.setAttribute('aria-expanded','false')
 }
 if(a==='journal'){if(d.checkin)openPage('journal');return}
 if(a==='daily_checkin'){sync({...jobContext(),action:'daily_checkin'});return}
 if(a.startsWith('castId:')){
 const cid=a.slice(7)
 if(!window.fleurCastBook)return toast('人物图鉴正在加载')
 modal.close();window.fleurCastBook.open(cid);return
}
if(a.startsWith('streetCast:')){
  const cast=streetCast[+a.split(':')[1]]
  if(!window.fleurCastBook||!cast)return toast('人物图鉴正在加载')
  modal.close();window.fleurCastBook.open(cast[0]);return
 }
 if(a==='openCastBook'){if(modal.open)modal.close();document.getElementById('fleurCastBookBtn')?.click();return}
 if(a==='heirloom'||a.startsWith('heirloom:')){
  const hCode=a.includes(':')?a.split(':')[1]:null
  if(hCode)shopEvent('heirloom_from_story',hCode)
  if(modal.open)modal.close()
  if(window.inspectHeirloom)return window.inspectHeirloom(hCode)
  return toast('鉴赏台准备中，请稍候')
 }
 if(a==='openMasterInspect'){if(modal.open)modal.close();document.getElementById('fleurMasterStationBtn')?.click();return}
 if(a==='menuTour'){openPage('menuTour');return}
 if(a==='tourInspectRack'){
  modal.close()
  if(!floor3d?.guideToInspectRack?.())document.getElementById('fleurMasterStationBtn')?.click()
  return
 }
 if(a==='recenterFromTour'){
  modal.close()
  if(window.floor3d?.recenter?.()){window.sfx?.play('click');toast('已回正水平视角')}
  return
 }
 if(a==='openWarpFromTour'){
  modal.close()
  const wm=$('#warpMenu'),wb=$('#warpBtn')
  if(wm){wm.hidden=false;wb?.setAttribute('aria-expanded','true')}
  return
 }
 if(['entryMenu','entryLogin','entryRegister'].includes(a)){
  entryView=a==='entryMenu'?'menu':'form'
  authMode=a==='entryRegister'?'register':'login'
  openStep=1;authMsg='';authErr=false;opening();return
 }
 if(a==='perkList'){openPage('perks',true);return}
 if(a.startsWith('openStep:')){entryView='menu';openStep=+a.slice(9);authMsg='';authErr=false;opening();return}
 if(a.startsWith('accTab:')){accAuthTab=a.slice(7);authMsg='';authErr=false;openPage('account');return}
 if(a.startsWith('clearInput:')){
  const inp=$('#'+a.slice(11))
  if(inp){inp.value='';inp.dispatchEvent(new Event('input',{bubbles:true}));inp.focus()}
  return
 }
 if(a.startsWith('togglePass:')){
  const inp=$('#'+a.slice(11))
  if(inp){inp.type=inp.type==='password'?'text':'password';inp.focus()}
  return
 }
 if(a.startsWith('confirmStory:')){
  const [,chapter,side]=a.split(':')
  storyTabIdx=+chapter
  sync({...jobContext(),action:'story_choice',chapter:+chapter,side})
  return
 }
 if(a.startsWith('storyChoice:')){
  const [,idxStr,side]=a.split(':'),idx=+idxStr,dil=STORY_DILEMMAS[idx]
  storyTabIdx=idx
  if(!s.storyChoices?.[idx]&&dil&&dil[side]){setStoryChoice(idx,side);openPage('剧情');toast('已预选，达成本章后可确认：'+dil[side].tag)}
  return
 }
 if(a.startsWith('pickStoryTab:')){
  storyTabIdx=+a.slice(13)
  openPage('剧情')
  return
 }
 if(a.startsWith('replayStory:')){
  const idx=+a.slice(12),ch=storiesData[idx],cast=STORY_CAST[idx%STORY_CAST.length],picked=getStoryChoice(idx),dil=STORY_DILEMMAS[idx]
  if(ch){
   modal.close()
   const line=picked&&dil?.[picked]?dil[picked].reply.replace(/^[^：“"]+[:：“"]/,'').replace(/[”"]$/,''):ch.quote
   storyLine(cast.name,line,idx)
  }
  return
 }
 if(!['exit','toggleBgm','toggleSfx'].includes(a))window.sfx?.play('click')
 if(a.startsWith('practice:')){coachMove(a.slice(9));return}
 if(a==='dismissOnboard'){dismissOnboard(false);return}
 if(a==='openGuideFromOnboard'){dismissOnboard(true);return}
 if(a==='account'||a==='guide'||a==='legal'||a==='perks'){openPage(a);return}
 if(a.startsWith('legalTab:')){legalTab=+a.slice(9);openPage('legal');return}
 if(a==='authDelete'){doDeleteAccount();return}
 if(a==='clearLocalData'){clearLocalData();return}

 if(a==='recenterView'){
  if(window.floor3d?.recenter?.()){
   window.sfx?.play('click')
   toast('已回正水平视角')
  }
  return
 }
 if(a==='toggleStationDock'){
  stationDockOpen=!stationDockOpen
  renderStationDock()
  return
 }
 if(a.startsWith('setLightTemp:')){
  const val=+a.slice(13)
  window.floor3d?.setLightTune?.({temp:val})
  for(const b of document.querySelectorAll('.shadeBtn'))b.classList.toggle('picked',b.dataset.a===a)
  return
 }
 if(a==='resetLightTune'){
  const lt=window.floor3d?.resetLightTune?.()||{temp:50,bright:100}
  if($('#lightBright'))$('#lightBright').value=lt.bright
  if($('#lightBrightVal'))$('#lightBrightVal').textContent=lt.bright+'%'
  for(const b of document.querySelectorAll('.shadeBtn'))b.classList.toggle('picked',b.dataset.a==='setLightTemp:50')
  return
 }
 if(a.startsWith('mapTask:')){
  mapTaskKey=a.slice(8)
  const cur=MAP_TASKS.find(t=>t[0]===mapTaskKey)||MAP_TASKS[0]
  for(const btnEl of document.querySelectorAll('.mapTaskBtn'))btnEl.classList.toggle('active',btnEl.dataset.a===a)
  for(const pinEl of document.querySelectorAll('.floorMap .mapPin'))pinEl.classList.toggle('mapTargetPin',pinEl.dataset.a===cur[0])
  const goBtn=$('.mapTaskGo')
  if(goBtn){goBtn.dataset.a=cur[0];goBtn.textContent=cur[2]+' →'}
  return
 }
 if(a==='openOpsFromMap'){
  modal.close()
  opsDrawerOpen=true
  const dr=$('#opsDrawer'),ob=$('#opsBtn')
  if(dr)dr.hidden=false
  if(ob)ob.setAttribute('aria-expanded','true')
  return
 }
 if(a.startsWith('o8Step:')||a==='o8TogglePause'){
  if(a==='o8TogglePause')o8Paused=!o8Paused
  else o8Step=Math.max(0,Math.min(O8_STEPS.length-1,+a.slice(7)))
  const cur=O8_STEPS[o8Step]||O8_STEPS[0]
  const img=$('#o8Media'),lbl=$('#o8StepLbl'),txt=$('#o8StepTxt'),pb=$('#o8PauseBtn')
  if(img){img.src=o8Paused?cur.poster:cur.webp;img.alt=cur.text}
  if(lbl)lbl.textContent=cur.label
  if(txt)txt.textContent=cur.text
  if(pb)pb.textContent=o8Paused?'继续演示':'暂停演示'
  for(const dot of document.querySelectorAll('.o8Dot'))dot.classList.toggle('on',dot.dataset.a==='o8Step:'+o8Step)
  return
 }
 if(a==='toggleWarpMenu'){
  const wm=$('#warpMenu'),wb=$('#warpBtn')
  if(!wm)return
  const next=wm.hidden
  wm.hidden=!next
  wb?.setAttribute('aria-expanded',String(next))
  if(next&&opsDrawerOpen){opsDrawerOpen=false;$('#opsDrawer').hidden=true;$('#opsBtn')?.setAttribute('aria-expanded','false')}
  return
 }
 if(a.startsWith('warp:')){
  const place=a.slice(5),wm=$('#warpMenu'),wb=$('#warpBtn')
  if(wm)wm.hidden=true
  wb?.setAttribute('aria-expanded','false')
  if(carrying())return toast('正搬着货箱，请先上架或退仓后再瞬切')
  if(s.closed)return toast('店铺已打烊，请先开门')
  const curFl=s.currentFloor??1
  const spots={
   '收银':[.05,-1.98,0,-3.5],
   '展区':[0,1.65,0,-2.6],
   '裁剪':[-3.55,-2.03,-3.65,-3.6],
   '设计':[3.15,3.25,4.85,3.32],
   '补货':[-3.95,-2.42,-4.95,-2.52],
   '电梯':[2.2,2.6+(s.scale>=2?6:s.expanded?3:0),2.45,3.2+(s.scale>=2?6:s.expanded?3:0)]
  }
  if(curFl!==1&&place!=='展区'&&place!=='电梯'){
   toast('该工位在一楼，请先乘电梯返回 1F')
   return openPage('floors')
  }
  const sp=spots[place]||spots['展区']
  if(window.floor3d?.teleport?.(sp[0],sp[1],sp[2],sp[3])){
   target='';autoOpenTarget=''
   window.sfx?.play('click')
   toast('已瞬切至「'+place+'」')
  }
  return
 }
 if(a==='authTab:login'||a==='authTab:register'){authMode=a.slice(8);authMsg='';authErr=false;refreshAuthUi();return}
 if(a==='authSubmit:login'||a==='authSubmit:register'){submitAuth(a.slice(11));return}
 if(a==='authTapTap:login'||a==='authTapTap:bind'){submitTapTapLogin(a.endsWith(':bind')||!authUser);return}
 if(a==='trialDetails'){
  if(d.flagshipTrialEligible&&!coach)openPage('trialDetails')
  return
 }
 if(a==='laterTrial'){hideTrialInvite();return}
 if(a==='openAdFlagshipTrial'){
  hideTrialInvite()
  requestRewarded('ad_flagship_trial',trialReady(),'视频暂不可用，可继续经营原店')
  return
 }
 if(a==='finishFlagshipTrial'){
  const tr=d?.flagshipTrial
  if(!tr?.active)return
  if(!tr.closed&&!confirm('确认立即结束旗舰店体验日，并携带当前创业补贴 +¥'+fmt(tr.bonusEstimate)+(tr.returning?' 返回原店？':' 开启你的新店？')))return
  if(modal.open)modal.close()
  sync({...jobContext(),action:'finish_flagship_trial'}).then(()=>{
   const done=d?.flagshipTrialDone
   if(done)toast('旗舰店补贴 +¥'+fmt(done.bonus)+' 已到账，当前资金 ¥'+fmt(d.cash))
  })
  return
 }
 if(a==='authLogout'){doLogout();return}
 if(a==='authSwitch'){authSwitchOpen=true;authMsg='';authErr=false;openPage('account');return}
 if(a==='authSwitchCancel'){authSwitchOpen=false;openPage('account');return}
 if(a==='toggleAdConsent'){
  const next=!window.taptapBridge?.isPrivacyConsented?.()
  window.taptapBridge?.setPrivacyConsent?.(next)
  try{localStorage.setItem('fleur-ad-consent',next?'1':'0')}catch{}
  toast(next?'已同意隐私授权，视频奖励以实际开放为准':'已关闭广告授权，不影响任何正常游玩')
  if(modal.open&&page==='account')openPage('account')
  return
 }
 if(a==='openGuideFromOpen'){openPage('guide');return}
 if(a.startsWith('observe:')){modal.close();floor3d.watchEmployee(a.slice(8));return}
 if(a==='giftDesk'){nextDelivery=false;pcDept=-1;pcSku=s.suppliers[0];modal.close();return visit('电脑')}
 if(a==='backDesk')return openPage('电脑')
 if(a==='orderLog')return orderLog()
 if(a.startsWith('askVoid:'))return orderLog(a.slice(8))
 if(a.startsWith('voidOrder:')){
  if(awaitDelivery)return
  awaitDelivery=true
  sync({...jobContext(),action:'cancel_order',orderId:a.slice(10)}).then(()=>orderLog()).finally(()=>awaitDelivery=false)
  return
 }
 if(deviceAction(a)||handleStore(a))return
 if(a=='copy'){copyText(location.href,'已复制 · 同一链接可加入本房间','请直接复制地址栏完整链接');return}
 if(a=='exit')return modal.close()
 if(a==='bulk')return window.stockUp('bulk')
 if(a.startsWith('accept:')){
  const orderId=a.slice(7)
  if(awaitDelivery)return
  awaitDelivery=true
  sync({...jobContext(),action:'accept_delivery',orderId}).then(ok=>{if(ok)atTask('补货')}).finally(()=>awaitDelivery=false)
  return
 }
 if(a.startsWith('crate'))return window.takeBox(Number(a.slice(5)))
 if(a==='task')return interact()
 if(['菜单','时间','关店','剧情'].includes(a))return openPage(a)
 if(a==='hours'){
 const v=['#from','#until'].map(q=>{let [h,m]=$(q).value.split(':').map(Number);return h*60+m})
 if(v.some(n=>!Number.isInteger(n))||v[0]===v[1])return toast('请填写两个不同的时间')
 if(!s.closed&&(s.clockElapsed??0)>=(v[1]-v[0]+1440)%1440&&!confirm('这个时段已经过去，确认立即打烊？'))return
 return sync({...frame,action:a,hours:v})
 }
 if(['edit','view','街道'].includes(a))modal.close()
 if(a==='街道'){target='';floor3d.outside();return}
 if(Object.hasOwn(captions,a)){modal.close();return visit(a)}
 if(a==='edit'&&carrying())return toast('先完成搬运或退箱')
 if(['edit','rotate','remove','theme','revert'].includes(a)){if(a==='revert')editHighlightFixture=-1;return floor3d[a]()}
 if(a=='save'){editHighlightFixture=-1;return sync({...floor3d.payload(),day:s.day,at:d.at,job:null})}
 if(['帮助','经营','货品','补货','联机','日报','分店','商圈','宣传','裁剪'].includes(a))return openPage(a)
 let p=modal.open?{...frame}:{day:s.day,at:d.at,n:g.n,value:s.price[g.i],job:d.work?.id||null}
 p.action=a
 if(a=='post'){p.shift=$('#role').value=='整班收银';p.role=p.shift?'收银':$('#role').value;p.pay=+$('#pay').value}
 if(a=='match'){p.role=$('#wanted').value;p.minPay=+$('#floor').value;p.long=$('#long').checked}
 if(a.includes(':'))[p.action,p.job]=a.split(':')
 sync(p)
}
document.addEventListener('input',e=>{
 const el=e.target
 if(el?.id&&el.id.endsWith('User')){
  const cnt=$('#'+el.id+'Cnt'),clr=el.parentElement?.querySelector('[data-a^="clearInput:"]')
  if(cnt)cnt.textContent=el.value.length+' / 20'
  if(clr)clr.hidden=!el.value.length
 }
})
document.addEventListener('click',e=>{
 if(!isCoachGuardOn())return
 const el=e.target?.closest?.('button, a, input, select, summary, [data-a]')
 if(!el||isCoachElementAllowed(el))return
 e.preventDefault()
 e.stopImmediatePropagation()
 if(coach?.fold){coach.fold=false;coachSave();renderOnboardPopup()}
 toast('新手引导中，请先点击高亮指引步骤（无关区域已置灰锁定）')
},true)
window.addEventListener('keydown',e=>{
 if(!isCoachGuardOn())return
 if(['INPUT','TEXTAREA'].includes(document.activeElement?.tagName))return
 const k=e.key.toLowerCase()
 if(['b','c','v','1','2','3','4','5','6','7','8','9'].includes(k)||(k==='m'&&coach.step!==3)){
  e.preventDefault()
  e.stopImmediatePropagation()
  toast('新手引导中已锁定快捷键，请按高亮指引操作')
 }
},true)
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&opsDrawerOpen){
  opsDrawerOpen=false
  const dr=$('#opsDrawer'),ob=$('#opsBtn')
  if(dr)dr.hidden=true;if(ob)ob.setAttribute('aria-expanded','false')
 }
 if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229&&e.target?.closest?.('.authForm')){
  const btnEl=e.target.closest('.authForm').querySelector('button[data-a^="authSubmit:"]')
  if(btnEl){e.preventDefault();btnEl.click()}
 }
})
function copyText(text,okMsg,fallbackMsg){
 if(navigator.clipboard&&typeof navigator.clipboard.writeText==='function'){
  navigator.clipboard.writeText(text).then(()=>toast(okMsg)).catch(()=>fallbackCopyText(text,okMsg,fallbackMsg))
  return
 }
 fallbackCopyText(text,okMsg,fallbackMsg)
}
function fallbackCopyText(text,okMsg,fallbackMsg){
 try{
  const ta=document.createElement('textarea')
  ta.value=text;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;left:-9999px;top:0;opacity:0'
  document.body.appendChild(ta);ta.focus();ta.select()
  const ok=document.execCommand&&document.execCommand('copy')
  ta.remove()
  toast(ok?okMsg:fallbackMsg)
 }catch{toast(fallbackMsg)}
}
addEventListener('floorready',()=>{if(d)draw();void 0})
const online=!window.singlePreview&&location.protocol==='https:'
const isRemoteHost=!window.singlePreview&&!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
const qs=new URLSearchParams(location.search)
const wantShowcase=!window.singlePreview&&qs.get('showcase')==='1',wantStarter=!window.singlePreview&&qs.get('starter')==='1',wantFresh=!window.singlePreview&&qs.get('fresh')==='1',wantInviteToken=!window.singlePreview&&qs.get('invite')||''
let invite=location.hash.slice(1)
// New direct previews keep their own room, leaving prior demo links intact.
if(!invite&&['34','35','36','37','38','39','40'].includes(qs.get('v'))&&(wantShowcase||wantStarter)){
 const slot=(wantShowcase?'flagship':'starter')+qs.get('v')
 invite=localStorage.getItem(slot)||crypto.randomUUID().replaceAll('-','')
 localStorage.setItem(slot,invite)
}
if(!/^[0-9a-f]{32}$/.test(invite))invite=wantShowcase?'f1a90000000000000000000000000003':wantStarter?'57a00000000000000000000000000001':localStorage.getItem('fleur-demo')||crypto.getRandomValues(new Uint8Array(3)).reduce((s,n)=>s+n.toString(16).padStart(2,'0'),'').padEnd(32,'0')
if(!wantShowcase&&!wantStarter)localStorage.setItem('fleur-demo',invite)
if(online)history.replaceState(null,'',(wantShowcase?'?showcase=1':wantStarter?'?starter=1':'')+'#'+invite)
const demoHeaders=wantShowcase?{'X-Boutique':invite,'X-Showcase-Preview':'1'}:{'X-Boutique':invite}
;(async()=>{
 if(!window.singlePreview){
  if(wantFresh){
   try{await fetch('/auth/logout',{method:'POST',credentials:'same-origin'})}catch{}
   try{history.replaceState(null,'',location.pathname+(online&&invite?'#'+invite:''))}catch{}
  }
  const u=wantShowcase?null:await fetchAuthMe(true)
  if(u&&online&&!wantInviteToken&&!wantShowcase&&!wantStarter&&/^[0-9a-f]{32}$/.test(u.room||'')){
   invite=u.room;demoHeaders['X-Boutique']=invite
   localStorage.setItem('fleur-demo',invite)
   history.replaceState(null,'','#'+invite)
  }
  await sync()
  if(window.gameStartup)window.gameStartup.ready()
 }
 setInterval(()=>{if(!document.hidden&&(!window.singlePreview||window.previewRequest))sync()},isRemoteHost?950:360)
})()
addEventListener('offline',()=>{if(d&&!window.singlePreview)noteDisconnected()})
addEventListener('online',()=>{retryAt=0;if(d&&!document.hidden&&!window.singlePreview)sync()})
document.addEventListener('visibilitychange',()=>{
 updateRewardClock()
 window.sfx?.setPaused?.(document.hidden)
 if(!document.hidden&&(!window.gameStartup||d))sync()
})
addEventListener('pagehide',()=>{window.sfx?.setPaused?.(true)})
addEventListener('pageshow',()=>{if(!document.hidden){window.sfx?.setPaused?.(false);if(!window.gameStartup||d)sync()}})
// TapTap H5 Host Bridge (privacy-gated rewarded ad registration + iOS error normalization + perf telemetry)
let tapPrivacyConsented=false
window.taptapBridge={
 isTapHost:()=>!!window.tap||document.documentElement.classList.contains('tap'),
 isPrivacyConsented:()=>tapPrivacyConsented,
 needsFirstConsent:()=>{
  if(!window.taptapBridge.isTapHost())return false
  try{return localStorage.getItem('fleur-ad-consent')===null}catch{return true}
 },
 slots:['skip_build','ad_relief','ad_daily_bonus','ad_fabric','ad_vip_visit','ad_offline_double','ad_restock_size','ad_flagship_trial'],
 setPrivacyConsent(ok){
  tapPrivacyConsented=!!ok
  if(!tapPrivacyConsented){
   if(window.rewardedConstruction?.__tapManaged)delete window.rewardedConstruction
   return false
  }
  if(tapPrivacyConsented&&window.tap?.createRewardedVideoAd&&!window.rewardedConstruction){
   window.taptapBridge.registerRewardedAd(window.taptapBridge.createTapRewardedProvider())
  }
  return tapPrivacyConsented
 },
 createTapRewardedProvider(){
  let ad=null,playing=false
  const ensure=()=>{
   if(ad)return ad
   if(!(tapPrivacyConsented&&window.tap?.createRewardedVideoAd))return null
   const cfg=window.TAPTAP_AD_CONFIG||{}
   ad=cfg.adUnitId?window.tap.createRewardedVideoAd({adUnitId:cfg.adUnitId}):window.tap.createRewardedVideoAd({})
   return ad
  }
  return {
   __tapManaged:true,
   available:()=>!!(tapPrivacyConsented&&window.tap?.createRewardedVideoAd&&typeof window.TAPTAP_AD_CONFIG?.getVerifiedReceipt==='function'),
   request:(ctx)=>new Promise(resolve=>{
    if(playing)return resolve({rewarded:false,cancelled:true})
    const inst=ensure()
    if(!inst)return resolve({rewarded:false,cancelled:true})
    playing=true
    let settled=false
    const done=(res)=>{if(settled)return;settled=true;playing=false;inst.offClose?.(onClose);inst.offError?.(onErr);resolve(res)}
    // H5 close is a UI signal only. The trusted adapter must verify independently.
    const onClose=r=>{
     if(!r?.isEnded)return done({rewarded:false,cancelled:true})
     Promise.resolve().then(()=>window.TAPTAP_AD_CONFIG.getVerifiedReceipt(ctx,r))
      .then(receipt=>done({rewarded:true,receipt})).catch(()=>done({rewarded:true}))
    }
    const onErr=e=>done({rewarded:false,errorCode:Number(e?.errCode??e?.errno??-1)})
    inst.onClose?.(onClose);inst.onError?.(onErr)
    const showNow=()=>Promise.resolve(inst.show?.())
    showNow().catch(()=>Promise.resolve(inst.load?.()).then(showNow)).catch(onErr)
   })
  }
 },
 registerRewardedAd(provider){
  if(provider&&typeof provider.available==='function'&&typeof provider.request==='function'){
   window.rewardedConstruction=provider
   return true
  }
  return false
 },
 clearRewardedAd(){delete window.rewardedConstruction},
 showConsentGate(force=false){
  if(!force&&!window.taptapBridge.needsFirstConsent())return false
  let dlg=document.getElementById('tapConsentGate')
  if(!dlg){
   dlg=document.createElement('dialog')
   dlg.id='tapConsentGate'
   dlg.setAttribute('aria-label','隐私保护与激励广告授权提示')
   document.body.append(dlg)
  }
  let view='main'
  const render=()=>{
   const body=view==='main'
    ?'<p>欢迎体验《人靠衣装》！我们承诺<strong>无内购、无开屏/插屏强制广告</strong>，仅按最小必要原则保存游戏进度。</p>'+
     '<p>如果您同意隐私授权，将在您主动点击奖励按钮时启用 TapTap 激励视频（日结补贴、旗舰店体验等 8 项自愿福利，随经营进度开放）；<strong>若选择「仅基础游玩」，绝不初始化任何广告 SDK，且不影响任何正常经营与通关。</strong></p>'+
     '<div class="consentLinks"><button type="button" data-c="p">《隐私政策》</button><button type="button" data-c="t">《用户协议》</button><button type="button" data-c="s">《第三方 SDK 清单》</button></div>'+
     '<div class="consentBtns"><button type="button" class="btnSoft" data-c="decline">仅基础游玩（不开启广告）</button><button type="button" class="gold" data-c="accept">同意并开启可选激励位</button></div>'
    :legalDocHtml(view==='p'?0:view==='t'?1:2).replace(/<div class="actRow left"[\s\S]*$/,'<div class="consentBtns"><button type="button" class="gold" data-c="back">返回授权提示</button></div>')
   dlg.innerHTML='<div class="consentBox"><h3>隐私保护与激励广告提示</h3>'+body+'</div>'
   dlg.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{
    const c=b.dataset.c
    if(c==='p'||c==='t'||c==='s'){view=c;render();return}
    if(c==='back'){view='main';render();return}
    const ok=c==='accept'
    try{localStorage.setItem('fleur-ad-consent',ok?'1':'0')}catch{}
    window.taptapBridge.setPrivacyConsent(ok)
    dlg.close()
    if(modal.open&&(page==='perks'||page==='account'))openPage(page)
    toast(ok?'已同意隐私授权，视频奖励以实际开放为准':'已进入基础游玩模式（未开启广告），随时可在「账号」调整')
   })
  }
  render()
  if(dlg.open)dlg.close()
  dlg.showModal()
  return true
 },
 perf:()=>window.floor3d?.perf?.()||null,
}
try{if(localStorage.getItem('fleur-ad-consent')==='1')window.taptapBridge.setPrivacyConsent(true)}catch{}
try{
 window.tap?.onHide?.(()=>{window.sfx?.setPaused?.(true)})
 window.tap?.onShow?.(()=>{if(!document.hidden){window.sfx?.setPaused?.(false);if(!window.gameStartup||d)sync()}})
 addEventListener('pointerdown',()=>{try{window.tap?.setKeepScreenOn?.({keepScreenOn:true})}catch{}},{once:true,passive:true})
}catch{}
setTimeout(()=>{if(window.taptapBridge.needsFirstConsent()&&!document.querySelector('#tapConsentGate[open]'))window.taptapBridge.showConsentGate()},350)
const rotateGate=$('#landscapeNotice').content.firstElementChild
const orientationWatch=new MutationObserver(records=>{
 if(!rotateGate.open)return
 // A late sign-in or consent dialog must stay underneath the rotation prompt.
 if(records.some(({target})=>target!==rotateGate&&target.matches('dialog[open]'))){
  rotateGate.close()
  rotateGate.showModal()
 }
})
rotateGate.oncancel=e=>e.preventDefault()
const rotateAction=rotateGate.querySelector('button')
rotateAction.hidden=!document.fullscreenEnabled&&!screen.orientation?.lock
rotateAction.onclick=async()=>{
 try{if(document.fullscreenEnabled&&!document.fullscreenElement)await document.documentElement.requestFullscreen()}catch{}
 try{await screen.orientation?.lock?.('landscape')}catch{}
 if(rotateGate.open)rotateGate.querySelector('p').textContent='请关闭设备的竖屏锁定并横放，或把窗口拉宽。'
}
function syncOrientation(){
 const wide=innerWidth>innerHeight
 document.documentElement.classList.toggle('landscape',wide)
 if(!wide&&!rotateGate.open){
  window.floor3d?.stop?.()
  document.body.append(rotateGate)
  rotateGate.showModal()
  orientationWatch.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']})
 }else if(wide&&rotateGate.open){
  orientationWatch.disconnect()
  rotateGate.close()
  rotateGate.remove()
 }
 if(wide)applyControls()
}
window.__syncRotateGate=syncOrientation
syncOrientation()
addEventListener('resize',syncOrientation)
setTimeout(()=>{if(!window.floor3d&&!$('#earlyStore')&&$('#load span'))$('#load span').textContent='仍在加载店铺 · 请检查网络和 WebGL 2 支持'},12000)
