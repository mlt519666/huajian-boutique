const $=q=>document.querySelector(q), modal=$('dialog')
const paths={
sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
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
const names=['桃花短衫','青黛半裙','杏色旗袍'],cost=[34,46,60],base=[68,88,118],roles=['收银','补货','裁剪','宣传','设计']
let d,s,g,busy=false,page='',timer,seen='',frame
const fmt=x=>x.toLocaleString('zh-CN')
const skuOf=a=>a[4]??(a[0]<3?a[0]:-1)
const capacity=i=>6*s.layout.filter(a=>skuOf(a)===i).length
const lineName=i=>i<3?names[i]:'★ '+s.designs[i].name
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
const catalog=()=>s.price.map((_,i)=>i).filter(i=>i>=3||s.suppliers.includes(i))
const stockOptions=()=>catalog().map(i=>'<option value="'+i+'">'+lineName(i)+' · 库存 '+s.stock[i]+'</option>').join('')
const makers=['棉禾制衣','青黛织造','锦绣坊']
const fixtures=['黄铜衣架','胡桃木货柜','盆栽','软垫长凳']
function opening(){
 page='开店'
 $('#panel').innerHTML='<div class="first"><div class="crest">✧　 F L E U R　 ✧</div><h2>布置你的第一间店</h2><p>起步资金 ¥880　·　一组衣架和三件基础款</p></div>'+
 '<div class="setupFields"><label>首批货源<select id="source"><option value="0">棉禾制衣 · 桃花短衫</option><option value="1">青黛织造 · 青黛半裙</option></select></label>'+
 '<label>店铺配色<select id="wall"><option>翡翠绿</option><option>暖陶色</option><option>黛蓝色</option></select></label>'+
 '<label>衣架位置<select id="spot"><option>进门左侧</option><option>进门右侧</option><option>店内左后方</option><option>店内右后方</option></select></label>'+
 '<label>陈列方向<select id="axis"><option>横向</option><option>纵向</option></select></label></div>'+
 '<p class="muted">开店后可以在装修中拖动家具、换款。完成两单改衣升到 2 级，解锁货柜和第二家供应商。</p>'+btn('开门迎客','setup','green wide')+'<div id="warn"></div>'
 if(!modal.open)modal.showModal()
}
modal.onclose=()=>{if(!modal.open)modal.classList.remove('showMarket')}
modal.oncancel=e=>{if(!s?.setup)e.preventDefault()}
function manage(){
 const meter='<div class="meter"><strong>Lv.'+s.level+'　'+d.name+'</strong><span>★ '+s.reviews+' 好评 · 再获 '+(2-s.reviews%2)+' 条升级</span></div>'
 return meter+'<div class="grid">'+[['订货','进货'],['定价','定价'],['货源与家具','商城'],['宣传','宣传'],['扩建','扩建'],['商圈','商圈'],['分店','分店'],['日报','日报'],['营业时间','时间']].map(([t,k],i)=>btn(t,k,'',['box','coin','bag','call','shop','people','shop','chart','sun'][i])).join('')+'</div>'+
 '<div class="row"><b>商品目录</b><span>余额 ¥'+fmt(d.cash)+'</span></div>'+
 catalog().map(i=>'<div class="line"><div>'+lineName(i)+'　¥'+s.price[i]+'<small>'+(i<3?makers[i]:'店内制作 · 每批 10 件')+' · 在架 '+s.shelf[i]+'/'+capacity(i)+' · 待上架 '+s.stock[i]+'</small></div>'+btn(capacity(i)?'调整':'配架','edit')+'</div>').join('')+transit()
}
function transit(){
 return s.orders.map(q=>'<small>配送中 · '+lineName(q.i)+' × '+q.qty+'　<span data-eta="'+q.at+'"></span></small>').join('')
}
const drawings=[
 '<path d="M15 11L6 16 2 27l9 4 3-6v18h20V25l3 6 9-4-4-11-9-5q-9 9-18 0Z"/><path class="trim" d="M16 12q8 16 16 0M24 20v22M16 37h16"/>',
 '<path d="M14 9h20l8 31q-18 7-36 0Z"/><path class="trim" d="M14 14h20M19 15l-5 26M29 15l5 26M24 15v28"/>',
 '<path d="M19 6h10l1 4 9 4 3 9-8 2-3-6 4 23H13l4-23-3 6-8-2 3-9 9-4Z"/><path class="trim" d="M18 10l11 8v23M23 20h9M23 24h9"/>',
 '<path d="M6 7h36v34h-3V10H9v31H6Z" fill="#be8c4f"/><path d="M13 15h22l1 18H12Z"/><path class="trim" d="M19 15v18M28 15v18"/><path d="M3 38h42v5H3Z" fill="#8b593b"/>',
 '<path fill="#985c39" d="M6 4h36v40H6Z"/><path d="M10 8h28v29H10Z"/><path class="trim" d="M11 16h26M11 31h26M23 16v15M13 11h9M27 11h7"/>',
 '<path d="M23 33Q-2 22 6 11q9 1 15 12Q12 3 25 2q10 5 2 23 7-16 16-14 3 13-18 22Z"/><path fill="#e1a979" d="M12 28h24l-4 16H16Z"/>',
 '<path fill="#995938" d="M7 27h5v14H7ZM36 27h5v14h-5Z"/><rect x="3" y="16" width="42" height="15" rx="5"/><path class="trim" d="M4 25h40"/>'
]
window.productIcon=(i,c)=>'<svg class="mini" viewBox="0 0 48 48" style="fill:'+(c||['#d77d68','#58839b','#bf804c','#417567','#32574c','#497550','#b77947'][i])+'">'+drawings[i]+'</svg>'
let featured=3
function market(){
 const id=featured,k=id-3,stock=k>=0,owned=stock?s.owned[k]:+s.suppliers.includes(id)
 const lvl=stock?[1,2,1,2][k]:id===2?3:2,price=stock?[65,140,25,55][k]:id===2?180:90
 const title=stock?fixtures[k]:makers[id],subtitle=stock?['可陈列 6 件','木质顶柜 · 可陈列 6 件','为角落添一抹绿','让顾客歇歇脚'][k]:names[id]+' · 进价 ¥'+cost[id]
 const row=(ids)=>ids.map(i=>'<button data-a="preview'+i+'" class="swatch '+(id===i?'chosen':'')+'">'+productIcon(i)+'<span>'+(i<3?makers[i]:fixtures[i-3])+'</span></button>').join('')
 return '<div class="bazaar"><div class="showcase"><div class="purse">Lv.'+s.level+'　'+icon('coin')+fmt(d.cash)+'</div><div id="turntable"></div><h3>'+title+'</h3><small>'+subtitle+'</small>'+
 (owned&&!stock?btn('已签约 · 去订货','订货','green','box'):lvl>s.level?'<strong>🔒 Lv.'+lvl+' · 再获 '+(lvl*2-2-s.reviews)+' 条好评</strong>':btn((stock?'购入':'签约')+'　¥'+price,(stock?'fixture'+k:'supplier'+id),'gold','coin'))+
 '</div><div class="shelves"><b>陈列家具</b><div>'+row([3,4,5,6])+'</div><b>合作工坊</b><div>'+row([0,1,2])+'</div>'+btn(stock?'已拥有 '+owned+' 件 · 去摆放':'进入装修','edit','green wide','shop')+'</div></div>'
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
 return '<button aria-label="'+t+'" data-a="place'+i+'" '+(!available?'disabled':'')+'>'+productIcon(i+3)+'<em>'+available+'</em></button>'
 }).join('')
 $('#goods').innerHTML=catalog().map(i=>'<button title="'+lineName(i)+'" data-a="wear'+i+'" class="'+(i===+$('#merch').value?'chosen':'')+'">'+productIcon(s.designs[i]?.kind??i,s.designs[i]?.color)+(i>=3?'★':'')+lineName(i).replace('★ ','')+'</button>').join('')
 $('#choice').textContent=sel<0?'点家具图标摆放，或点店内实物':current>=0?'点服装换款 · 拖动或点金色落位':'拖动或点金色落位'
}
buildTools()

function handleStore(a){
 if(a.startsWith('preview')){featured=+a.slice(7);openPage('商城');return true}
 if(/^place[0-3]$/.test(a)){if(!floor3d.add(+a.slice(5),+$('#merch').value))toast('没有可用家具或空位');return true}
 if(/^wear[0-9]+$/.test(a)){$('#merch').value=a.slice(4);floor3d.dress(+a.slice(4));return true}
 if(/^label[0-9]+$/.test(a)){sync({...frame,action:'label',i:+a.slice(5),name:$('#rename').value.trim(),value:+$('#tagPrice').value});return true}
 if(a==='setup'){
 const spot=$('#spot').selectedIndex
 sync({...jobContext(),action:a,i:+$('#source').value,x:spot%2?3:-3,z:spot>1?-1.5:1,r:$('#axis').selectedIndex,theme:$('#wall').selectedIndex})
 return true
 }
 if(a==='商城'){openPage(a);return true}
 if(a==='订货'){modal.close();visit('进货');return true}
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
 set('#head','<button class="clock" data-a="时间"><i class="led"></i>第 '+s.day+' 天　<b>'+clockText(minute)+'</b>　'+status+'</button><button class="round" data-a="菜单" aria-label="店铺菜单"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>')
 set('#queue',!s.closed&&s.peak&&q?'排队 '+q+' · '+Math.max(0,Math.ceil(Math.max(s.peak,s.arrivals[g.n]+24)+35-d.now))+' 秒':'')
 taskHud()
}
window.station=(a,i)=>{
 if(a==='E')return interact()
 if(a==='补货'&&carrying()&&carrying().i!==i)return toast('请找'+lineName(carrying().i)+'衣架')
 visit(a)
}
function openPage(a){
 page=a
 frame={day:s.day,at:d.at,job:d.work?.id||null,n:g.n,value:s.price[g.i]}
 let html='',title=a
 if(a==='菜单'){
 title=d.work?'代班 · '+d.work.role:d.name+'　Lv.'+s.level+(d.at?' · 分店':'')
 const grids=entries=>'<div class="grid">'+entries.map(([t,k,i])=>btn(t,k,'',i)).join('')+'</div>'
 const basic=[['缩放','缩放','sun'],['操作','帮助','shirt']]
 html='<div class="row muted"><span>'+hoursText()+'</span><b>余额 '+fmt(d.cash)+'</b></div>'
 if(d.work)html+=grids([[d.work.role,d.work.role,'bag'],['委托详情','联机','people'],['离岗','leave','box'],...basic])
 else if(carrying())html+=grids([['去衣架','rack','shirt'],['退箱','退箱','box'],...basic])
 else{
 if(!s.closed)html+=grids([['收银','收银','cash'],['搬货','补货','box'],['改衣','裁剪','cut'],['原创设计','设计','shirt'],['招工 / 打工','联机','people'],['经营','经营','chart']])
 html+=grids([...(s.closed?[]:[['订货','订货','box'],['定价','定价','coin'],['货源与家具','商城','bag']]),['店外','街道','shop'],['营业时间','时间','sun'],['装修','edit','box'],['账单','日报','chart'],['分店','分店','bag'],...basic])
 html+='<div class="row">'+(s.closed?btn('开门营业','open','green'):(!s.peak?btn('开启高峰','rush'):'')+btn('打烊','关店','green'))+'</div>'
 }
 }else if(a==='商城'){
 title='货源与家具';html=market()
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
 html='<p>款式在设计台上新后自动进入版型册。靠近带星的价签，点牌子改名或定价。每件都要取出扫码，扫齐后一次付款。</p><p>拖动空白处转头，用 WASD、摇杆或点地面走动。右上菜单可导航，靠近后按 E。工位保留朝向，拖动空白处可继续转头。出门可点挂牌设置营业时间。</p><p>经营 → 订货，8 秒后收货。左后方是顾客改衣台。进门右手边是原创设计台，每批制作 10 件，需在装修时选中衣架或货柜并换款。靠近入口左侧的货箱，点一下扛箱。走到同款衣架旁，向上划一次挂一件，或点整箱上货。拖动架上衣服可自由查看和放置，陈列预览不改变库存。</p><p>按住实物拖动，绿色圈内松手。滚轮、Q / R 或第二根手指绕转可旋转。扫码时让红光对准条码，保持到变绿。按顾客支付方式输入应收金额或点选现金面额找零，装袋后递给顾客才入账。</p><p>顾客自行取衣、试穿和排队。收银台若缺货或超预算，请先补货、调价或宣传。收工后看账单。</p>'
 }else if(a==='经营'){
 html=manage()
 if(s.arrivals[g.n]+24<=d.now)html+='<div class="line">'+lineName(g.i)+' · 预算 '+g.budget+' · 现价 '+s.price[g.i]+btn('送客','skip')+'</div>'
 }else if(a=='联机'){
 title='春日街 · 互助大厅'
 const x=d.work
 html=x?'<div class="line">'+x.name+' · '+x.role+(x.shift?'整班 · 每单 ':'一次 · ')+x.pay+' 金币 · '+(x.taken?'已接单':'待接单')+'<small>剩余 '+Math.ceil(x.until-d.now)+' 秒</small>'+(d.work?btn('离岗退还余款','leave'):x.taken?'':btn('撤回退款','cancel:'+x.id))+'</div>':'<p>5 分钟无人接单自动退款。整班收银每班预扣 12 笔工钱，余款退回。</p><div class="line"><select aria-label="岗位" id="role">'+[...roles,'整班收银'].map(t=>'<option>'+t+'</option>').join('')+'</select>工钱<input type=number aria-label="工钱" id="pay" value="20">'+btn('发布求助','post','coral')+'</div>'
 if(!d.work)html=d.team.map(j=>'<div class="line">'+j.role+(j.shift?'整班':'')+' · 托管 '+j.left+' · '+(j.taken?'在岗 '+Math.ceil(j.until-d.now)+' 秒':btn('撤回','cancel:'+j.id))+'</div>').join('')+html
 if(!d.work)html+='<b>附近的工作</b> · 累计赚取 '+d.earned+(d.hall.map(x=>'<div class="line"><div>'+x.name+(x.at?' 分店':'')+'<small>'+x.role+(x.shift?'整班 · 每单 ':'一次 · 工钱 ')+x.pay+'</small></div>'+btn('接单','accept:'+x.id,'green')+'</div>').join('')||'<p>暂无其他店长求助。</p>')+'<small>用无痕窗口打开相同网址，就能以另一位店长身份接单。单次限 3 分钟，整班收银限 10 分钟，按成交逐笔到账。</small>'
 if(!d.work)html+='<div class="line"><select id="wanted" aria-label="想做的岗位">'+['不限',...roles].map(t=>'<option>'+t+'</option>').join('')+'</select>最低工钱<input type=number id="floor" value="5"><label><input style="width:auto" type=checkbox id="long">接受整班</label>'+btn('一键匹配并接单','match','green')+'</div>'
 if(online)html=btn('复制联机邀请链接','copy','green')+html
 }else if(a=='商圈'){
 title='春日街 · 客流争夺'
 let list=[['本店',s.sold],['小满布坊',Math.ceil(s.lost*.6)],['山茶成衣',Math.floor(s.lost*.4)]].sort((a,b)=>b[1]-a[1])
 html='今日持续接待顾客。缺货或价格过高时，送走的客人由两家模拟邻店分走。'+list.map(([t,n],i)=>'<div class="line">'+(i+1)+'　'+t+'<div style="background:#ebd6bb"><div style="min-width:0;background:#50927a;height:10px;width:'+n/Math.max(1,s.sold+s.lost)*100+'%"></div></div>'+n+' 人</div>').join('')+'街价参考 · 短衫 68 / 半裙 88 / 旗袍 118'
 }else if(a=='日报'){
 const r=s.bill
 title=r?'第 '+r.day+' 天 · 营业结算':'营业结算'
 html=r?'<div class="receipt"><small>成交 '+r.sold+' 单　流失 '+r.lost+' 人</small>'+[['营业收入',r.sales],['售出成本',-r.cost],['员工薪酬',-r.wage],['房租',-r.rent],['净利润',r.net]].map(([k,v])=>'<div class="row">'+k+'<b>'+v+'</b></div>').join('')+'</div>'+(r.reset?'连续亏损，已恢复街价。':''):'<p>首张账单将在今天打烊后生成。</p>'
 if(s.closed&&!d.work)html+=btn('第 '+(s.day+1)+' 天 · 开门营业','open','green')
 }else if(a=='分店'){
 html='<p>两店共享金币，库存、定价和营业日独立。新店附首批货品。</p>'+(d.count==1?btn('开设分店 −1,400','branch','green'):btn(d.at?'返回总店':'前往分店','switch','green'))
 }
 $('#panel').innerHTML='<div class="row"><h2>'+title+'</h2>'+btn('×','exit')+'</div>'+html+'<div id="warn"></div>'
 if(!modal.open)modal.showModal()
 modal.classList.toggle('showMarket',a==='商城')
 if(a==='商城')floor3d.preview(featured,$('#turntable'))
 if($('#zoom'))$('#zoom').oninput=e=>{$('#angle').textContent=e.target.value+'°';floor3d.zoom(+e.target.value)}
 if($('#role')){
 const hint=document.createElement('small')
 $('#role').parentNode.after(hint)
 const calc=()=>hint.textContent='预计托管 '+(+$('#pay').value*($('#role').value=='整班收银'?12:1))+' 金币'
 $('#role').onchange=$('#pay').oninput=calc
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
 if(handleStore(a))return
 if(a==='normalZoom'){$('#zoom').value=innerHeight>innerWidth?86:72;$('#zoom').dispatchEvent(new Event('input'));return}
 if(a=='copy'){navigator.clipboard.writeText(location.href).then(()=>toast('已复制 · 同一链接可加入本房间')).catch(()=>toast('请直接复制地址栏完整链接'));return}
 if(a=='exit')return modal.close()
 if(a==='bulk')return window.stockUp('bulk')
 if(a.startsWith('crate'))return window.takeBox(Number(a.slice(5)))
 if(a==='task')return interact()
 if(['菜单','时间','关店'].includes(a))return openPage(a)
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
if(!/^[0-9a-f]{32}$/.test(invite))invite=localStorage.getItem('fleur-demo')||crypto.getRandomValues(new Uint8Array(16)).reduce((s,n)=>s+n.toString(16).padStart(2,'0'),'')
localStorage.setItem('fleur-demo',invite)
if(online)history.replaceState(null,'','#'+invite)
const demoHeaders={'X-Boutique':invite}
sync();setInterval(()=>{if(!document.hidden)sync()},online?850:360)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
setTimeout(()=>{if(!window.floor3d)$('#load').textContent='未能启动 3D 场景，请使用启用 WebGL 2 的浏览器刷新'},12000)
