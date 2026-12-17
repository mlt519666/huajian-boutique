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
cash:'M4 9h16l2 12H2ZM7 9V3h10v6M6 17h12M7 13h1m4 0h1'}
const icon=k=>k?'<svg viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>':''
const btn=(t,a,c='',k='',style='')=>'<button style="'+style+'" class="'+c+'" data-a="'+a+'">'+icon(k)+t+'</button>'
const BASE_COUNT=6
const names=['桃花短衫','青黛半裙','杏色旗袍','云纱长裙','墨竹风衣','月白汉裳']
const cost=[34,46,60,72,86,105],base=[68,88,118,142,168,208]
const supplierLvls=[2,2,3,2,3,4],supplierPrices=[90,90,180,120,160,220]
const roles=['收银','补货','裁剪','宣传','设计','整理','推销']
let d,s,g,busy=false,page='',timer,seen='',frame
const fmt=x=>x.toLocaleString('zh-CN')
const skuOf=a=>a[4]??(a[0]<3?a[0]:-1)
const slotCap=k=>k===6?8:k===7?2:6
const capacity=i=>s.layout.reduce((sum,a)=>sum+(skuOf(a)===i?slotCap(a[0]):0),0)
const lineName=i=>i<BASE_COUNT?names[i]:'★ '+s.designs[i].name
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
 workPanel('★ 原创吊牌','<div class="tagEditor">'+productIcon(s.designs[i].kind,s.designs[i].color)+'<label>款名<input maxlength="12" id="rename" value="'+s.designs[i].name+'"></label><label>售价 ¥<input type="number" step=".1" min="1" max="999" id="tagPrice" value="'+s.price[i]+'"></label></div>'+btn('挂回价签','label'+i,'green wide','shirt'))
}
window.itemName=lineName
const catalog=()=>s.price.map((_,i)=>i).filter(i=>i>=BASE_COUNT||s.suppliers.includes(i))
const stockOptions=()=>catalog().map(i=>'<option value="'+i+'">'+lineName(i)+' · 库存 '+s.stock[i]+'</option>').join('')
const makers=['棉禾制衣','青黛织造','锦绣坊','云锦织社','竹影工坊','兰亭霓裳']
const fixtures=['黄铜衣架','胡桃木货柜','绿植盆栽','软垫长凳','中岛叠衣台','橱窗模特台','自助收银机','花间扭蛋机','艺术落地镜']
const fixtureLvls=[1,2,1,2,2,2,3,3,1],fixturePrices=[65,140,25,55,165,150,240,190,85]
const fixtureDesc=['可陈列 6 件','木质顶柜 · 可陈列 6 件','绿意装饰 · 舒缓顾客心情','休息长凳 · 延长排队耐心','中岛叠衣展示 · 可陈列 8 件','精品 3D 人台 · 提升顾客预算 +4','触屏快速结账 · 高峰自动分流','投币抽盲盒 · 顾客消费额外返现','全身复古铜镜 · 提升试衣氛围']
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
 qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3zM18 14h3v2h-3zM14 18h2v3h-2z'
})
const leftItems=()=>Object.values(s.trials).filter(t=>t.state==='left')
const storiesData=[
 {title:'第一章 · 初绽春日街',npc:'苏掌柜',quote:'「开一家温暖的衣铺，从用心接好第一位客人、亲手改好第一件衣裳开始。」',reward:'¥120 · 满意度 +5',
  checks:()=>[['完成开店布置',s.setup],['完成至少 1 笔收银成交',s.sold>=1],['完成 1 单顾客改衣',s.cut>=1||s.reviews>=1]]},
 {title:'第二章 · 橱窗风尚',npc:'林小姐',quote:'「街坊们都说你家款式雅致！快把招牌海报挂到门外，再多签一家工坊吧。」',reward:'¥200 · 满意度 +8',
  checks:()=>[['店铺升至 Lv.2',s.level>=2],['签约至少 2 家合作工坊',s.suppliers.length>=2],['挂出店外海报或街头喇叭宣传',!!s.poster||s.posted]]},
 {title:'第三章 · 霓裳工坊',npc:'织造大师',quote:'「真正让人记住的精品店，必有自己的原创版型与贴心的举衣导购。」',reward:'¥320 · 好评 +1',
  checks:()=>[['原创设计台发布 1 款新衣',s.designs.length>BASE_COUNT],['完成 1 次店内持衣推销或摆放新设施',s.pitchCount>=1||s.layout.some(a=>[6,7,8,9].includes(a[0]))]]},
 {title:'第四章 · 盛名满街',npc:'春日街会长',quote:'「高峰期客流如织，添置自助收银机或扭蛋机，把顾客满意度稳在 85 以上！」',reward:'¥480 · 满意度 +5',
  checks:()=>[['店铺升至 Lv.3',s.level>=3],['店铺满意度 ≥ 85%',s.satisfaction>=85],['店内摆放自助收银机或花间扭蛋机',s.layout.some(a=>[8,9].includes(a[0]))]]},
 {title:'第五章 · 百年衣阁（通关章）',npc:'春日街典藏碑',quote:'「扩建华堂、名扬全街！达成这一章，你的花间衣铺将成为春日街传奇名店。」',reward:'¥888 · 满满意度 · 通关勋章',
  checks:()=>[['店铺升至 Lv.4',s.level>=4],['完成店铺扩建或开设分店',s.expanded||d.count>=2],['累计营业额达 ¥1,200',s.totalSales>=1200]]}
]
const storyReadyLocal=idx=>storiesData[idx].checks().every(([,ok])=>ok)
const pendingStories=()=>storiesData.filter((_,i)=>!s.stories.includes(i)&&storyReadyLocal(i)).length
const moodFace=v=>v>=75?'😄':v>=45?'😐':'😠'
function floorMap(){
 const pin=(a,name,img,x,y)=>'<button class="mapPin" data-a="'+a+'" style="left:'+x+'%;top:'+y+'%">'+icon(img)+'<span>'+name+'</span></button>'
 let nodes=s.closed?'':pin('裁剪','改衣','cut',16,23)+pin('收银','收银','cash',40,22)+pin('电脑','电脑','pc',60,22)+pin('整理','试衣'+(leftItems().length?' · '+leftItems().length:''),'shirt',84,23)+pin('补货','收货','box',19,76)+pin('设计','设计','shirt',83,76)
 if(!s.closed&&!carrying()&&!d.work){
 nodes+=pin('推销','推销','call',51,50)
 if(s.layout.some(a=>a[0]===8))nodes+=pin('self_checkout','自助','cash',29,48)
 if(s.layout.some(a=>a[0]===9))nodes+=pin('gacha','扭蛋','gift',72,50)
 }
 if(carrying())nodes=pin('rack','去挂衣','shirt',51,41)+pin('退箱','退箱','box',18,76)
 if(d.work&&!carrying())nodes=pin(d.work.role,d.work.role,'bag',50,45)
 const tools=d.work?[['联机','phone','委托'],['leave','door','离岗']]:[
 ['剧情','star','剧情'+(pendingStories()?'!':'')],['联机','phone','招工'],['经营','chart','账本'],['商城','bag','采购'],['edit','hammer','装修'],['poster','sign','海报'],['时间','sun','营业牌']]
 return '<div class="floorMap"><div id="miniStore"></div>'+nodes+pin('街道','出门','door',51,87)+'</div>'+
 '<div class="dock">'+[...tools,['轮盘','wheel','操控'],['缩放','sun','视野'],['帮助','sign','手册']].map(([k,i,t])=>btn(t,k,'',i)).join('')+'</div>'+
 '<div class="row dayBar">'+(s.closed?btn('开门营业','open','green','shop'):!d.work?(!s.peak?btn('客流高峰','rush','','call'):'')+btn('喇叭宣传','宣传','','call')+btn('打烊','关店','green','receipt'):'')+'<b>'+moodFace(s.satisfaction)+' '+s.satisfaction+'%　¥ '+fmt(d.cash)+'</b></div>'
}
let pcSku=0
function desk(){
 if(!s.suppliers.includes(pcSku))pcSku=s.suppliers[0]
 const i=pcSku
 return '<div class="desktop"><div class="pcTop"><b>FLEUR　／　采购工作台</b><span>¥ '+fmt(d.cash)+'</span></div><div class="orderSheet"><div class="pcModel"><div id="turntable"></div><b>'+names[i]+'</b><small>拖动旋转样衣</small></div><div class="pcCart"><div class="swatches10">'+names.map((v,j)=>'<button data-a="chooseSku'+j+'" class="'+(j===i?'picked':'')+'">'+productIcon(j)+'<small>'+(s.suppliers.includes(j)?'¥'+cost[j]:'🔒')+'</small></button>').join('')+'</div>'+
 '<b>'+makers[i]+' · '+names[i]+'</b><small>在架 '+s.shelf[i]+'　库存 '+s.stock[i]+'　售价 ¥'+s.price[i]+'</small>'+
 '<div class="quantity">'+btn('−','less')+'<input type="number" id="qty'+i+'" aria-label="订货件数" min="1" max="30" value="3">'+btn('＋','more')+'<b id="lineTotal"></b></div>'+btn('确认订货','buy'+i,'green wide','box')+transit()+'</div></div>'+
 '<div class="dock">'+[['商城','bag','签约 / 设施'],['定价','coin','价签'],['剧情','star','剧情'],['联机','phone','招工'],['经营','chart','账本'],['分店','shop','分店'],['日报','receipt','日报']].map(([k,i,t])=>btn(t,k,'',i)).join('')+'</div></div>'
}
function priceOrder(){
 const qty=+$('#qty'+pcSku).value
 $('#lineTotal').textContent='¥ '+fmt(qty*cost[pcSku])
 const b=$('.pcCart .green')
 b.disabled=!Number.isInteger(qty)||qty<1||qty>30||qty*cost[pcSku]>d.cash
 b.textContent=qty*cost[pcSku]>d.cash?'余额不足':'确认订货'
}
function showPurchase(){
 const mark=document.createElement('b');mark.className='acquired';mark.textContent='✓ 已发货 · 8 秒送达'
 $('#turntable').append(mark);setTimeout(()=>mark.remove(),1900)
}
window.prop=a=>{
 if(a==='高峰'){
 if(d.work||s.closed)return
 if(s.peak)return toast('高峰已开启')
 return workPanel('高峰铃','<div class="bell10">'+icon('call')+'<p>摇铃招揽更多客人！排队过久不会流失，但会让顾客皱眉生气并降低店铺满意度。</p></div>'+btn('摇铃迎客','rush','gold wide','call'))
 }
 if(['时间','日报','联机','经营','商城','剧情'].includes(a))return openPage(a)
 if(a==='edit'){if(!d.work&&!carrying())floor3d.edit();return}
 if(a==='电脑')return visit('电脑')
 window.station(a)
}
const controlDefaults={pad:[.12,.81],service:[.86,.86],menu:[.946,.08],size:116}
let controls=structuredClone(controlDefaults),editingControls=false
try{Object.assign(controls,JSON.parse(localStorage.getItem('fleur-controls-v1')||'{}'))}catch{}
const controlParts=()=>[['pad',$('#pad')],['menu',$('#head .round')],['service',$('#service')]]
function applyControls(){
 const size=Math.min(controls.size,innerHeight*.4)
 document.documentElement.style.setProperty('--wheel',size+'px')
 for(const [key,node] of controlParts()){
 if(!node)continue
 const [x,y]=controls[key],w=node.offsetWidth/2||24,h=node.offsetHeight/2||24
 node.style.left=Math.max(w+6,Math.min(innerWidth-w-6,innerWidth*x))+'px'
 node.style.top=Math.max(h+6,Math.min(innerHeight-h-6,innerHeight*y))+'px'
 }
}
function configure(){
 modal.close();floor3d.stop();editingControls=true;document.body.classList.add('mapping')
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
addEventListener('resize',applyControls)
function deviceAction(a){
 if(editingControls){
 if(a==='resetControls'){controls=structuredClone(controlDefaults);$('#diameter').value=controls.size;$('#wheelSize').textContent=controls.size+'px';applyControls()}
 if(a==='saveControls'){
 localStorage.setItem('fleur-controls-v1',JSON.stringify(controls))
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
 if(sel){sel.selectedIndex=+m[2]}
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
 if(a.startsWith('hangPoster')){sync({...jobContext(),action:'poster',i:+a.slice(10)});return true}
 if(a.startsWith('pitchSku')){sync({...jobContext(),action:'推销',i:+a.slice(8)});return true}
 if(a==='spinGacha'){sync({...jobContext(),action:'gacha'});return true}
 if(a==='runSelfCheckout'){sync({...jobContext(),action:'self_checkout'});return true}
 if(a.startsWith('claimStory')){sync({...jobContext(),action:'story',chapter:+a.slice(10)});return true}
 if(a==='copyCode'){
 const code=invite.slice(0,6).toUpperCase()
 navigator.clipboard.writeText(code).then(()=>toast('房间口令 '+code+' 已复制')).catch(()=>toast('房间口令：'+code))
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
 if(a==='toggleQr'){
 const box=$('#qrCard');if(box){box.hidden=!box.hidden;if(!box.hidden)paintInviteQr()}
 return true
 }
 return false
}

function opening(){
 page='开店'
 modal.dataset.screen='开店'
 $('#panel').innerHTML='<div class="first"><div class="crest">✧　 F L E U R　 ✧</div><h2>布置你的第一间店</h2><p>起步资金 ¥880　·　一组黄铜衣架与三件基础款</p></div>'+
 '<div class="setupHidden"><select id="source"><option value="0">棉禾制衣 · 桃花短衫</option><option value="1">青黛织造 · 青黛半裙</option></select>'+
 '<select id="wall"><option>翡翠绿</option><option>暖陶色</option><option>黛蓝色</option></select>'+
 '<select id="spot"><option>进门左侧</option><option>进门右侧</option><option>店内左后方</option><option>店内右后方</option></select>'+
 '<select id="axis"><option>横向</option><option>纵向</option></select></div>'+
 '<div class="setupCards">'+
 '<div class="setupBlock"><b>首批货源</b><div class="choiceRow" data-group="Source">'+
 '<button type="button" data-a="pickSource0" class="picked">'+productIcon(0)+'<span>桃花短衫<small>棉禾制衣 · ¥34</small></span></button>'+
 '<button type="button" data-a="pickSource1">'+productIcon(1)+'<span>青黛半裙<small>青黛织造 · ¥46</small></span></button></div></div>'+
 '<div class="setupBlock"><b>店铺墙色</b><div class="choiceRow wallRow" data-group="Wall">'+
 '<button type="button" data-a="pickWall0" class="picked"><i class="swatchDot" style="background:#23584b"></i>翡翠绿</button>'+
 '<button type="button" data-a="pickWall1"><i class="swatchDot" style="background:#a6634b"></i>暖陶色</button>'+
 '<button type="button" data-a="pickWall2"><i class="swatchDot" style="background:#2b445e"></i>黛蓝色</button></div></div>'+
 '<div class="setupBlock"><b>衣架落位</b><div class="spotGrid" data-group="Spot">'+
 '<button type="button" data-a="pickSpot2">左后方</button><button type="button" data-a="pickSpot3">右后方</button>'+
 '<button type="button" data-a="pickSpot0" class="picked">进门左</button><button type="button" data-a="pickSpot1">进门右</button></div></div>'+
 '<div class="setupBlock"><b>陈列方向</b><div class="choiceRow" data-group="Axis">'+
 '<button type="button" data-a="pickAxis0" class="picked"><i class="axisBar"></i>横向陈列</button>'+
 '<button type="button" data-a="pickAxis1"><i class="axisBar vert"></i>纵向陈列</button></div></div></div>'+
 '<p class="muted">开店后随时可在装修中拖拽摆件、解锁六大工坊与模特台/自助收银/扭蛋机，推进五章剧情通关！</p>'+btn('开门迎客','setup','green wide','shop')+'<div id="warn"></div>'
 if(!modal.open)modal.showModal()
}
modal.onclose=()=>{if(!modal.open)modal.classList.remove('showMarket','pcMode','mapMode')}
modal.oncancel=e=>{if(!s?.setup)e.preventDefault()}
function manage(){
 const prog=s.reviews%2
 const meter='<div class="meter"><div><strong>Lv.'+s.level+'　'+d.name+'</strong><div class="xpBar"><i style="width:'+(prog*50)+'%"></i></div></div><span>'+moodFace(s.satisfaction)+' 满意度 '+s.satisfaction+'% · ★ '+s.reviews+' 好评</span></div>'
 return meter+'<div class="grid">'+[['订货','进货'],['定价','定价'],['货源与设施','商城'],['店外海报','poster'],['持衣推销','推销'],['店铺剧情','剧情'],['宣传','宣传'],['扩建','扩建'],['商圈','商圈'],['分店','分店'],['日报','日报'],['营业时间','时间']].map(([t,k],i)=>btn(t,k,'',['pc','coin','bag','sign','call','star','call','shop','people','shop','receipt','sun'][i])).join('')+'</div>'+
 '<div class="row"><b>商品目录</b><span>余额 ¥'+fmt(d.cash)+'</span></div>'+
 catalog().map(i=>{const cap=capacity(i),pct=cap?Math.min(100,Math.round(s.shelf[i]/cap*100)):0;return '<div class="line ledgerItem">'+productIcon(s.designs[i]?.kind??i,s.designs[i]?.color)+'<div><b>'+lineName(i)+'</b>　<span class="priceTag">¥'+s.price[i]+'</span><small>'+(i<BASE_COUNT?makers[i]:'原创款 · 每批 10 件')+' · 待上架 '+s.stock[i]+'</small><div class="stockBar"><i style="width:'+pct+'%"></i><span>在架 '+s.shelf[i]+'/'+cap+'</span></div></div>'+btn(cap?'调整':'配架','edit','',cap?'hammer':'box')+'</div>'}).join('')+transit()
}
function transit(){
 return s.orders.map(q=>'<small>配送中 · '+lineName(q.i)+' × '+q.qty+'　<span data-eta="'+q.at+'"></span></small>').join('')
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
 '<path d="M14 40V14a10 10 0 0 1 20 0v26Z" fill="#d4e4e7"/><path class="trim" d="M14 40V14a10 10 0 0 1 20 0v26M10 41h28M19 16l6 8"/>'
]
const iconColors=['#d77d68','#58839b','#bf804c','#c999a8','#335147','#a9c1c7','#417567','#32574c','#497550','#b77947','#c97a63','#bf8c54','#2b675b','#e6c779','#9ab8be']
window.productIcon=(i,c)=>'<svg class="mini" viewBox="0 0 48 48" style="fill:'+(c||iconColors[i]||'#58839b')+'">'+drawings[i]+'</svg>'
let featured=6
function market(){
 const id=featured,k=id-BASE_COUNT,stock=k>=0,owned=stock?s.owned[k]:+s.suppliers.includes(id)
 const lvl=stock?fixtureLvls[k]:supplierLvls[id],price=stock?fixturePrices[k]:supplierPrices[id]
 const title=stock?fixtures[k]:makers[id],subtitle=stock?fixtureDesc[k]:names[id]+' · 进价 ¥'+cost[id]
 const row=(ids)=>ids.map(i=>'<button data-a="preview'+i+'" class="swatch '+(id===i?'chosen':'')+'">'+productIcon(i)+'<span>'+(i<BASE_COUNT?makers[i]:fixtures[i-BASE_COUNT])+'</span></button>').join('')
 return '<div class="bazaar"><div class="showcase"><div class="purse">Lv.'+s.level+'　'+icon('coin')+fmt(d.cash)+'</div><div id="turntable"></div><h3>'+title+'</h3><small>'+subtitle+'</small>'+
 (owned&&!stock?btn('已签约 · 去订货','订货','green','box'):lvl>s.level?'<strong>🔒 Lv.'+lvl+' · 再获 '+(lvl*2-2-s.reviews)+' 条好评</strong>':btn((stock?'购入':'签约')+'　¥'+price,(stock?'fixture'+k:'supplier'+id),'gold','coin'))+
 '</div><div class="shelves"><b>陈列与服务设施</b><div class="shelfGrid">'+row([6,7,8,9,10,11,12,13,14])+'</div><b>六大合作工坊</b><div class="shelfGrid">'+row([0,1,2,3,4,5])+'</div>'+btn(stock?'已拥有 '+owned+' 件 · 去摆放':'进入装修','edit','green wide','shop')+'</div></div>'
}
function buildTools(){
 const commands=[['rotate','旋转','M4 9a9 9 0 1 1 1 9M4 2v7h7'],['theme','墙色','M3 4h17v8H3zM8 12v3h4v7'],['remove','收回','M4 8h16v13H4zM2 3h20v5H2zM9 12h6'],['revert','取消','M5 5l14 14M19 5L5 19'],['save','保存','M3 12l6 6L21 5']]
 $('#tools9').innerHTML=commands.map(([a,t,path])=>'<button data-a="'+a+'" aria-label="'+t+'" class="'+(a==='save'?'gold':'')+'"><svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>'+t+'</button>').join('')
}
window.showBuilder=(draft,sel)=>{
 const current=sel>=0?skuOf(draft[sel]):-1
 if(current>=0)$('#merch').value=current
 $('#fixtures').innerHTML=fixtures.map((t,i)=>{
 const available=s.owned[i]-draft.filter(a=>Math.max(0,a[0]-2)===i).length
 return '<button aria-label="'+t+'" title="'+t+'" data-a="place'+i+'" '+(!available?'disabled':'')+'>'+productIcon(i+BASE_COUNT)+'<em>'+available+'</em></button>'
 }).join('')
 $('#goods').innerHTML=catalog().map(i=>'<button title="'+lineName(i)+'" data-a="wear'+i+'" class="'+(i===+$('#merch').value?'chosen':'')+'">'+productIcon(s.designs[i]?.kind??i,s.designs[i]?.color)+(i>=BASE_COUNT?'★':'')+lineName(i).replace('★ ','')+'</button>').join('')
 $('#choice').textContent=sel<0?'点设施图标摆放，或点店内实物':current>=0?'点服装换款 · 拖动或点金色落位':'拖动或点金色落位'
}
buildTools()

function handleStore(a){
 if(a.startsWith('preview')){featured=+a.slice(7);openPage('商城');return true}
 if(/^place[0-8]$/.test(a)){if(!floor3d.add(+a.slice(5),+$('#merch').value))toast('没有可用设施或空位');return true}
 if(/^wear[0-9]+$/.test(a)){$('#merch').value=a.slice(4);floor3d.dress(+a.slice(4));return true}
 if(/^label[0-9]+$/.test(a)){sync({...frame,action:'label',i:+a.slice(5),name:$('#rename').value.trim(),value:+$('#tagPrice').value});return true}
 if(a==='setup'){
 const spot=$('#spot').selectedIndex
 sync({...jobContext(),action:a,i:+$('#source').value,x:spot%2?3:-3,z:spot>1?-1.5:1,r:$('#axis').selectedIndex,theme:$('#wall').selectedIndex})
 return true
 }
 if(a==='商城'||a==='剧情'){openPage(a);return true}
 if(a==='订货'){modal.close();visit('电脑');return true}
 const m=/^(supplier|fixture|buy|price)(\d+)$/.exec(a)
 if(m){
 const [,act,key]=m,i=+key
 sync({...frame,action:act,i,...(act==='buy'?{qty:+$('#qty'+key).value}:act==='price'?{value:+$('#v'+key).value}:{})})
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
function draw(){
 if(!window.floor3d)return
 floor3d.update(d)
 if(!s.setup&&!modal.open)opening()
 if(s.setup&&page==='开店'&&modal.open)modal.close()
 for(const el of document.querySelectorAll('[data-eta]')){
 const sec=Math.ceil(+el.dataset.eta-d.now)
 el.textContent=sec>0?sec+' 秒后送达':'已送达'
 }
 $('#load').style.display='none'
 const minute=s.closed?s.hours[1]:Math.floor(s.hours[0]+Math.max(0,d.now-s.started))
 const q=Math.max(0,s.arrivals.filter(t=>t+24<=d.now).length-g.n)
 const status=d.work?d.work.role:s.closed?'已打烊':s.peak?'高峰':'营业中'
 const readyN=pendingStories()
 if(!editingControls)set('#head','<div class="headLeft"><button class="clock" data-a="时间"><i class="led"></i>第 '+s.day+' 天　<b>'+clockText(minute)+'</b>　'+status+'</button><button class="clock satPill" data-a="剧情">'+moodFace(s.satisfaction)+' '+s.satisfaction+'%　✦ '+s.stories.length+'/5'+(readyN?' <em class="dot"></em>':'')+'</button></div><button class="round" data-a="菜单" aria-label="店铺地图">'+icon('map')+'</button>')
 set('#queue',!s.closed&&s.peak&&q?'高峰排队 '+q+' 位 · 队首 '+moodFace(g.mood==='happy'?90:g.mood==='neutral'?60:20)+'（排队过久仅降满意度）':'')
 if(!editingControls)taskHud()
 applyControls()
}
window.station=(a,i)=>{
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
function openPage(a){
 page=a
 frame={day:s.day,at:d.at,job:d.work?.id||null,n:g.n,value:s.price[g.i]}
 let html='',title=a
 if(a==='菜单'){
 title=d.work?'代班 · '+d.work.role:d.name+'　Lv.'+s.level+(d.at?' · 分店':'')
 html=floorMap()
 }else if(a==='电脑'){
 title='店务电脑';html=desk()
 }else if(a==='商城'){
 title='货源与设施';html=market()
 }else if(a==='剧情'){
 title='花间物语 · 通关剧情'
 const cleared=s.stories.includes(4)
 html=(cleared?'<div class="victoryBanner">🏆 恭喜通关！花间衣铺已荣登春日街百年名店 · 可继续自由经营</div>':'')+
 '<div class="storyList">'+storiesData.map((ch,idx)=>{
 const done=s.stories.includes(idx),ready=storyReadyLocal(idx)
 return '<div class="storyCard'+(done?' done':ready?' ready':'')+'"><div class="row"><b>'+ch.title+'</b><span class="npcBadge">'+ch.npc+'</span></div><p class="quote">'+ch.quote+'</p><div class="checks">'+
 ch.checks().map(([text,ok])=>'<span class="'+(ok?'ok':'')+'">'+(ok?'✓ ':'○ ')+text+'</span>').join('')+
 '</div><div class="row"><small>奖励：'+ch.reward+'</small>'+(done?'<span class="claimed">✓ 已达成</span>':ready?btn('领取剧情奖励','claimStory'+idx,'gold','star'):'<span class="locked">进行中</span>')+'</div></div>'
 }).join('')+'</div>'
 }else if(a==='poster'){
 title='悬挂店外宣传海报'
 html='<p class="muted">选择一款主打服装挂在店外海报架上，海报会随风轻摆并吸引路人提高进店预算（+6）。</p><div class="cardGrid">'+
 catalog().map(i=>'<button data-a="hangPoster'+i+'" class="itemCard'+(s.poster?.i===i?' picked':'')+'">'+productIcon(s.designs[i]?.kind??i,s.designs[i]?.color)+'<b>'+lineName(i)+'</b><small>¥'+s.price[i]+(s.poster?.i===i?' · 悬挂中':'')+'</small></button>').join('')+'</div>'
 }else if(a==='推销'){
 title='店员持衣推销'
 const items=catalog().filter(i=>s.shelf[i]>0)
 html='<p class="muted">挑选货架上有现货的服装，派店内顾问拿着实物走到顾客身旁贴心推荐，提升顾客满意度（+3）与消费预算（+6）。</p>'+
 (items.length?'<div class="cardGrid">'+items.map(i=>'<button data-a="pitchSku'+i+'" class="itemCard">'+productIcon(s.designs[i]?.kind??i,s.designs[i]?.color)+'<b>'+lineName(i)+'</b><small>在架 '+s.shelf[i]+' · ¥'+s.price[i]+'</small></button>').join('')+'</div>':'<p>货架上暂无现货，请先补货上架。</p>')
 }else if(a==='self_checkout'){
 title='FLEUR · 自助收银机'
 const ready=s.arrivals[g.n]+24<=d.now&&g.ok
 html='<div class="kioskCard"><div class="row"><b>当前队首顾客 #'+(g.n+1)+'</b><span>'+moodFace(g.mood==='happy'?90:g.mood==='neutral'?60:20)+'</span></div>'+
 '<p>'+(ready?'选购 '+g.basket.map(i=>lineName(i)).join('、')+' · 合计 <b>¥'+g.basket.reduce((v,i)=>v+s.price[i],0).toFixed(1)+'</b>':(!g.ok?'当前顾客缺货或预算不足，需补货或调价':'暂无顾客排队，请稍候'))+'</p>'+
 '<small>累计自助分流 '+s.selfUsed+' 单 · 冷却 5 秒</small>'+
 btn(ready?'启动自助快速结账':'等待顾客到位','runSelfCheckout','gold wide','cash')+'</div>'
 }else if(a==='gacha'){
 title='花间幸运扭蛋机'
 const free=s.gachaCount===0,left=8-s.gachaCount,last=s.lastGacha
 html='<div class="gachaStage"><div class="gachaDome"><i style="background:#e66c5c"></i><i style="background:#f4c85b"></i><i style="background:#5ea98a"></i><i style="background:#6d8ec7"></i><i style="background:#d48ab8"></i></div>'+
 (last?'<div class="prizePop" style="border-color:'+last.color+'"><b>🎉 '+last.title+'</b><small>'+last.desc+'</small></div>':'<p class="muted">拧动扭蛋机抽取金币福袋、好评徽章、人气礼券或限定金蛋！</p>')+
 '<div class="row"><span>今日剩余 '+left+' / 8 次</span><b>'+(free?'今日首抽免费！':'每次 ¥25')+'</b></div>'+
 btn(left?(free?'免费拧动扭蛋':'花费 ¥25 拧动扭蛋'):'今日已抽完','spinGacha','gold wide','gift')+'</div>'
 }else if(a==='缩放'){
 title='第一人称视野'
 html='<p>向左拉近，向右拉远。空手时也可滚动滚轮或双指捏合。</p><div class="row"><input id="zoom" type="range" min="45" max="100" value="'+floor3d.fov()+'"><b id="angle">'+floor3d.fov()+'°</b></div>'+btn('恢复默认','normalZoom','green')
 }else if(a==='时间'){
 title='营业时间'
 html='<p>每天 '+hoursText()+' · 游戏内 1 分钟对应现实 1 秒</p>'
 if(!d.work)html+='<div class="row"><label>开门 <input id="from" type="time" value="'+clockText(s.hours[0])+'"></label><label>打烊 <input id="until" type="time" value="'+clockText(s.hours[1])+'"></label></div><p>支持跨午夜。改时间会保留今天已营业的时长。缩短到已过时长将立即打烊。</p><div class="row">'+btn('保存时间','hours','green')+(s.closed?btn('次日开门','open'):btn('提前打烊','关店'))+'</div>'
 }else if(a==='关店'){
 title='结束今天的营业？'
 html='<p>将结束委托、退回余款和在途商品，未完成的服务不计收入。每天只收一次 80 金币租金。</p>'+btn('打烊并查看账单','close','green')
 }else if(a==='帮助'){
 title='店长手册'
 html='<p>高峰期顾客排队久了不会走开，但头顶表情会从 😄 变为 😐 再到 😠 并降低店铺满意度。摆放绿植、长凳、落地镜可延长顾客耐心。</p><p>进入收银台即可连续为多位顾客结账，无需每次退出；不想继续收银时点右上 × 或按 Esc 即可离开。</p><p>门外可点击海报架悬挂主打海报，喇叭宣传与店内持衣推销均带实时 3D 员工动画；购买并摆放中岛叠衣台、橱窗模特台、自助收银机与花间扭蛋机可解锁更多玩法。</p><p>点击顶部满意度/剧情徽章或左墙「花间故事」可推进五章剧情通关；招工大厅支持复制链接、6 位房间口令加入及扫码进房三种联机方式。</p>'
 }else if(a==='经营'){
 html=manage()
 if(s.arrivals[g.n]+24<=d.now)html+='<div class="line">'+lineName(g.i)+' · 预算 '+g.budget+' · 现价 '+s.price[g.i]+btn('送客','skip')+'</div>'
 }else if(a=='联机'){
 title='春日街 · 互助大厅'
 const x=d.work,roomCode=invite.slice(0,6).toUpperCase()
 const inviteBox='<div class="inviteHub"><div class="row"><b>房间口令 <span class="codePill">'+roomCode+'</span></b>'+btn('复制口令','copyCode','','sign')+btn('扫码卡片','toggleQr','','qr')+'</div>'+
 '<div class="row joinRow"><input id="roomCode" maxlength="6" placeholder="输入好友6位口令" aria-label="好友房间口令">'+btn('口令进房','joinRoom','green','door')+(online?btn('复制链接','copy','gold','phone'):'')+'</div>'+
 '<div id="qrCard" hidden class="qrBox"><canvas id="inviteQr" width="160" height="160"></canvas><small>同网或手机扫码 / 输入口令 '+roomCode+' 加入本联机房间</small></div></div>'
 html=x?'<div class="line">'+x.name+' · '+x.role+(x.shift?'整班 · 每单 ':'一次 · ')+x.pay+' 金币 · '+(x.taken?'已接单':'待接单')+'<small>剩余 '+Math.ceil(x.until-d.now)+' 秒</small>'+(d.work?btn('离岗退还余款','leave'):x.taken?'':btn('撤回退款','cancel:'+x.id))+'</div>':'<p>5 分钟无人接单自动退款。整班收银每班预扣 12 笔工钱，余款退回。</p><div class="line"><select aria-label="岗位" id="role">'+[...roles,'整班收银'].map(t=>'<option>'+t+'</option>').join('')+'</select>工钱<input type=number aria-label="工钱" id="pay" value="20">'+btn('发布求助','post','coral','call')+'</div>'
 if(!d.work)html=d.team.map(j=>'<div class="line">'+j.role+(j.shift?'整班':'')+' · 托管 '+j.left+' · '+(j.taken?'在岗 '+Math.ceil(j.until-d.now)+' 秒':btn('撤回','cancel:'+j.id))+'</div>').join('')+html
 if(!d.work)html+='<b>附近的工作</b> · 累计赚取 '+d.earned+(d.hall.map(x=>'<div class="line"><div>'+x.name+(x.at?' 分店':'')+'<small>'+x.role+(x.shift?'整班 · 每单 ':'一次 · 工钱 ')+x.pay+'</small></div>'+btn('接单','accept:'+x.id,'green')+'</div>').join('')||'<p>暂无其他店长求助。</p>')+'<small>用无痕窗口或另一设备输入房间口令即可扮演不同店长接单协作。</small>'
 if(!d.work)html+='<div class="line"><select id="wanted" aria-label="想做的岗位">'+['不限',...roles].map(t=>'<option>'+t+'</option>').join('')+'</select>最低工钱<input type=number id="floor" value="5"><label><input style="width:auto" type=checkbox id="long">接受整班</label>'+btn('匹配接单','match','green','people')+'</div>'
 html=inviteBox+html
 }else if(a=='商圈'){
 title='春日街 · 客流争夺'
 let list=[['本店',s.sold],['小满布坊',Math.ceil(s.lost*.6)],['山茶成衣',Math.floor(s.lost*.4)]].sort((a,b)=>b[1]-a[1])
 const medals=['🥇','🥈','🥉']
 html='<p class="muted">今日持续接待顾客。高峰排队不会流失，保持高满意度即可稳居街区榜首。</p>'+list.map(([t,n],i)=>'<div class="line streetRow'+(t==='本店'?' mine':'')+'"><span class="medal">'+medals[i]+'</span><div><b>'+t+'</b><div class="stockBar"><i style="width:'+Math.round(n/Math.max(1,s.sold+s.lost)*100)+'%"></i><span>'+n+' 位成交</span></div></div></div>').join('')+'<div class="row muted"><span>街价参考</span><b>短衫 ¥68 · 半裙 ¥88 · 旗袍 ¥118 · 长裙 ¥142 · 风衣 ¥168 · 汉裳 ¥208</b></div>'
 }else if(a=='日报'){
 const r=s.bill
 title=r?'第 '+r.day+' 天 · 营业结算':'营业结算'
 html=r?'<div class="receipt"><h3>F L E U R　·　营业小票</h3><small>成交 '+r.sold+' 单　送客 '+r.lost+' 人　满意度 '+(r.satisfaction??s.satisfaction)+'%</small>'+[['营业收入',r.sales],['售出成本',-r.cost],['员工薪酬',-r.wage],['房租',-r.rent],['净利润',r.net]].map(([k,v])=>'<div class="row">'+k+'<b>'+v+'</b></div>').join('')+'</div>'+(r.reset?'连续亏损，已恢复街价。':''):'<p>首张账单将在今天打烊后生成。</p>'
 if(s.closed&&!d.work)html+=btn('第 '+(s.day+1)+' 天 · 开门营业','open','green')
 }else if(a=='分店'){
 title='花间分店'
 html='<div class="branchCard">'+icon('shop')+'<div><b>'+(d.at?'当前位于：分店':'当前位于：总店')+'</b><small>两店共享资金，货架、定价与营业日各自独立，新分店附带首批基础款。</small></div></div>'+(d.count==1?btn('开设分店 · ¥1,400','branch','green wide','coin'):btn(d.at?'返回总店':'前往分店','switch','green wide','door'))
 }
 $('#panel').innerHTML='<div class="row"><h2>'+title+'</h2>'+btn('×','exit')+'</div>'+html+'<div id="warn"></div>'
 if(!modal.open)modal.showModal()
 modal.classList.toggle('showMarket',a==='商城')
 modal.classList.toggle('mapMode',a==='菜单')
 modal.classList.toggle('pcMode',a==='电脑')
 if(a==='菜单')floor3d.preview(-1,$('#miniStore'))
 if(a==='电脑'){floor3d.preview(pcSku,$('#turntable'));$('#qty'+pcSku).oninput=priceOrder;priceOrder()}
 if(a==='商城')floor3d.preview(featured,$('#turntable'))
 if($('#zoom'))$('#zoom').oninput=e=>{$('#angle').textContent=e.target.value+'°';floor3d.zoom(+e.target.value)}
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
async function sync(p){
 if(busy){if(!p)return;await new Promise(resolve=>setTimeout(resolve,70));return sync(p)}
 busy=true
 try{
 let url='/api'
 if(!p&&d&&window.floor3d){
 const [x,z,yaw]=floor3d.pose()
 url+='?room='+d.room+'&x='+x+'&z='+z+'&yaw='+yaw
 }
 let r=await fetch(url,p?{method:'POST',headers:{...demoHeaders,'Content-Type':'application/json'},body:JSON.stringify({...p,pos:floor3d.pose().slice(0,2).map(Number),key:Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')})}:{headers:demoHeaders})
 let data=await r.json()
 if(data.error){toast(data.error);return}
 const changed=d&&data.work?.id!==d.work?.id
 let settled=!s?.closed&&data.shop.closed&&!data.work
 let prev=s?.last
 d=data;s=d.shop;g=d.guest
 if(p||changed)modal.close()
 if(changed||p?.action==='switch'||p?.action==='branch')target=''
 if(p?.action==='layout')floor3d.revert()
 draw()
 if(settled){target='';if(window.floor3d){floor3d.work.close();floor3d.revert()}openPage('日报')}
 else if(prev&&prev!==s.last&&!modal.open&&!s.last.includes('成交')&&!s.last.includes('收入'))toast(s.last)
 let sig=JSON.stringify([d.hall,d.team,d.work])
 if(modal.open&&page=='联机'&&sig!==seen){
   const values=[...modal.querySelectorAll('input,select')].map(e=>[e.id,e.value,e.checked])
   openPage(page)
   for(const [id,value,checked] of values){
     const field=document.getElementById(id)
     if(field){field.value=value;field.checked=checked}
   }
   $('#role')?.onchange()
 }
 seen=sig
 if(p)taskResult(p)
 if(changed&&!d.work)toast('已返回自己的店 · 累计工钱 '+d.earned)
 return true
 }catch(e){toast('连接中断，等待恢复…');console.error(e)}finally{busy=false}
}
document.onclick=e=>{
 let a=e.target.closest('button')?.dataset.a
 if(!a||!d)return
 if(deviceAction(a)||handleStore(a))return
 if(a==='normalZoom'){$('#zoom').value=innerHeight>innerWidth?86:72;$('#zoom').dispatchEvent(new Event('input'));return}
 if(a=='copy'){navigator.clipboard.writeText(location.href).then(()=>toast('已复制 · 同一链接可加入本房间')).catch(()=>toast('请直接复制地址栏完整链接'));return}
 if(a=='exit')return modal.close()
 if(a==='bulk')return window.stockUp('bulk')
 if(a.startsWith('crate'))return window.takeBox(Number(a.slice(5)))
 if(a==='task')return interact()
 if(['菜单','时间','关店','剧情'].includes(a))return openPage(a)
 if(a==='hours'){
 const v=['#from','#until'].map(q=>{let [h,m]=$(q).value.split(':').map(Number);return h*60+m})
 if(v.some(n=>!Number.isInteger(n))||v[0]===v[1])return toast('请填写两个不同的时间')
 if(!s.closed&&d.now-s.started>=(v[1]-v[0]+1440)%1440&&!confirm('这个时段已经过去，确认立即打烊？'))return
 return sync({...frame,action:a,hours:v})
 }
 if(['edit','view','街道'].includes(a))modal.close()
 if(a==='街道'){target='';floor3d.outside();return}
 if(Object.hasOwn(captions,a)){modal.close();return visit(a)}
 if(a==='edit'&&carrying())return toast('先完成搬运或退箱')
 if(['edit','rotate','remove','theme','revert'].includes(a))return floor3d[a]()
 if(a=='save')return sync({...floor3d.payload(),day:s.day,at:d.at,job:null})
 if(['帮助','经营','货品','补货','联机','日报','分店','商圈','宣传','裁剪'].includes(a))return openPage(a)
 let p=modal.open?{...frame}:{day:s.day,at:d.at,n:g.n,value:s.price[g.i],job:d.work?.id||null}
 p.action=a
 if(a=='post'){p.shift=$('#role').value=='整班收银';p.role=p.shift?'收银':$('#role').value;p.pay=+$('#pay').value}
 if(a=='match'){p.role=$('#wanted').value;p.minPay=+$('#floor').value;p.long=$('#long').checked}
 if(a.includes(':'))[p.action,p.job]=a.split(':')
 sync(p)
}
addEventListener('floorready',()=>{if(d)draw();void 0})
const online=location.protocol==='https:'
let invite=location.hash.slice(1)
if(!/^[0-9a-f]{32}$/.test(invite))invite=localStorage.getItem('fleur-demo')||crypto.getRandomValues(new Uint8Array(3)).reduce((s,n)=>s+n.toString(16).padStart(2,'0'),'').padEnd(32,'0')
localStorage.setItem('fleur-demo',invite)
if(online)history.replaceState(null,'','#'+invite)
const demoHeaders={'X-Boutique':invite}
sync();setInterval(()=>{if(!document.hidden)sync()},online?850:360)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
setTimeout(()=>{if(!window.floor3d)$('#load').textContent='未能启动 3D 场景，请使用启用 WebGL 2 的浏览器刷新'},12000)
