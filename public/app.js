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
const names=['桃花短衫','青黛半裙','杏色旗袍'],cost=[34,46,60],base=[68,88,118],roles=['收银','补货','裁剪','宣传']
let d,s,g,busy=false,page='',timer,seen='',frame
const fmt=x=>x.toLocaleString('zh-CN')
function toast(t){
 clearTimeout(timer);let el=modal.open?$('#warn'):$('#toast');el.textContent=t;timer=setTimeout(()=>el.textContent='',2800)
}

function set(q,html){let el=$(q);if(el._html!==html){el.innerHTML=html;el._html=html}}
function draw(){
 if(!window.floor3d)return
 floor3d.update(d)
 $('#load').style.display='none'
 let w=d.work,done=g.n>=12,i=g.i,arrived=s.arrivals.filter(t=>d.now>=t+24).length
 let q=arrived-g.n,ready=q>0,people=s.arrivals.filter(t=>t<=d.now).length-g.n
 let time=done?0:Math.max(0,Math.ceil(Math.max(s.peak,s.arrivals[g.n]+24)+35-d.now))
 let status=done?'营业结束':s.peak?'高峰营业':'自由营业'
 let jobs=d.team.filter(j=>j.taken).length
 set('#head','<div class="chip brand">'+icon('shop')+(w?w.name:d.name)+((w?w.at:d.at)?' · 分店':'')+'</div><div class="chip"><i class="led"></i>'+status+'</div><div class="spacer"></div><div class="chip tiny">第 '+s.day+' 天</div><div class="chip money">'+icon('coin')+fmt(d.cash)+'</div><div class="chip wide">'+icon('bag')+'今日营收　¥'+s.sales+'</div>')
 let step=w?'我的岗位 · '+w.role+'　¥'+w.pay:done?'今日已接待 12 人':ready?names[i]+'　¥'+s.price[i]+' · 预算 '+g.budget:'顾客正在选购 / 试穿'
 set('#guide','<b>'+step+'</b><small>'+(w?'剩余 '+Math.ceil(w.until-d.now)+' 秒 · 累计工钱 '+d.earned:ready?(!s.shelf[i]?'缺货，请先补货':!g.ok?'超出预算，建议降价或宣传':'货架 '+s.shelf[i]+' 件　仓库 '+s.stock[i]+' 件'):'点击衣架补货，点击地面前往')+'</small>')
 set('#queue','店内 '+people+'　<b>排队 '+q+'</b>　成交 '+s.sold+'<small>'+(s.peak&&ready?'队首耐心 '+time+' 秒 · ':jobs+' 位帮手在岗 · ')+'流失 '+s.lost+' 人</small>')
 set('#tools',btn('视角','view','','sun')+(!w?btn('装修','edit','','shop')+btn('操作','帮助','','people'):btn('离岗','leave')))
 set('#service',w?btn('执行'+w.role,w.role,'gold'):done?btn('打烊结算','close','gold'):(!ready?btn('选购中 · '+Math.ceil(s.arrivals[g.n]+24-d.now)+' 秒','帮助'):g.ok?btn('收银 ¥'+s.price[i],'收银','gold','cash'):btn(s.shelf[i]?'调整售价':'补货',s.shelf[i]?'货品':'补货','gold'))+(!s.peak?btn('开启高峰','rush','','chart'):'')+(ready&&!g.ok?btn('送客','skip'):''))
 set('#nav',w?btn('查看委托','联机','','people'):btn('进货定价','货品','','box')+btn('招工'+(d.hall.length?'·'+d.hall.length:' / 打工'),'联机','','people')+btn('补货','补货','','shirt')+btn('裁剪','裁剪','','cut')+btn('宣传','宣传','','call')+btn('经营','经营','','chart'))
}
window.station=(a,i)=>{
 if(d.work&&a!==d.work.role)return toast('请执行 '+d.work.role+' 岗位')
 if(a==='收银'){if(g.n>=12||s.arrivals[g.n]+24>d.now)return toast('暂无顾客排队');return sync({action:a,day:s.day,at:d.at,n:g.n,value:s.price[g.i],job:d.work?.id||null})}
 openPage(a)
 if(i!=null){const b=$('[data-a=fill'+i+']');if(b)b.focus()}
}
function openPage(a){
 page=a
 frame={day:s.day,at:d.at,job:d.work?.id||null,n:g.n,value:s.price[g.i]}
 let html='',title=a
 if(a=='帮助'){
 title='逛店与经营'
 html='<p>拖动屏幕转头，使用 WASD 或左下摇杆走动，也可以点击地面自动前往。方向键转向，视角按钮切换全店俯视。</p><p>点击衣架补货。点击收银台、右下收银按钮或按 E 结账。先宣传提升预算，再及时补足货架。</p><p>高峰期间排队 35 秒会流失。可以先招募三个不同岗位，其他浏览器在同一地址接单。</p><p>装修时点选并拖动家具，或点选后点地面。按 R 旋转。布局保存在当前店铺。</p>'
 }else if(a=='经营'){
 html='<div class="row">'+btn('商圈','商圈')+btn('分店','分店')+btn('日报','日报')+btn('操作说明','帮助')+'</div><p>'+s.last+'</p>'
 }else if(a=='货品'||a=='补货'){
 title=a=='货品'?'进货与定价':'仓库补货'
 html=(a=='货品'?'进货每批 3 件，入仓后需补到货架。':'每款最多上架 6 件，点击一次尽量补满。')+names.map((t,i)=>'<div class="line"><div><b>'+t+'</b><small>在架 '+s.shelf[i]+' · 仓库 '+s.stock[i]+'</small><small>成本 '+cost[i]+' · 街价 '+base[i]+'</small></div>'+(a=='货品'?'<input aria-label="'+t+'售价" type=number id="v'+i+'" value="'+s.price[i]+'">'+btn('改价','price'+i)+btn('进货 −'+3*cost[i],'buy'+i,'green'):btn('补上货架','fill'+i,'green'))+'</div>').join('')
 }else if(a=='裁剪'){
 title='裁剪台 · 修改腰围'
 html=s.cut?'今日定制已完成':'<p>客人想把旗袍腰围改到 <b>'+g.measure+' 厘米</b>，选对尺寸收取 55 金币。</p><div class="row">'+[68,72,76].map(v=>btn(v+' cm','size'+v,'green')).join('')+'</div>'
 }else if(a=='宣传'){
 html=s.posted?'今日已宣传':'<p>到街口展示新款，今天剩余客人的预算都增加 10 金币。每天限一次。</p>'+btn('来看看春日新款！','show','coral','call')
 }else if(a=='联机'){
 title='春日街 · 互助大厅'
 const x=d.work
 html=x?'<div class="line">'+x.name+' · '+x.role+(x.shift?'整班 · 每单 ':'一次 · ')+x.pay+' 金币 · '+(x.taken?'已接单':'待接单')+'<small>剩余 '+Math.ceil(x.until-d.now)+' 秒</small>'+(d.work?btn('离岗退还余款','leave'):x.taken?'':btn('撤回退款','cancel:'+x.id))+'</div>':'<p>5 分钟无人接单自动退款。整班收银按剩余客人数预扣，余款退回。</p><div class="line"><select aria-label="岗位" id="role">'+[...roles,'整班收银'].map(t=>'<option>'+t+'</option>').join('')+'</select>工钱<input type=number aria-label="工钱" id="pay" value="20">'+btn('发布求助','post','coral')+'</div>'
 if(!d.work)html=d.team.map(j=>'<div class="line">'+j.role+(j.shift?'整班':'')+' · 托管 '+j.left+' · '+(j.taken?'在岗 '+Math.ceil(j.until-d.now)+' 秒':btn('撤回','cancel:'+j.id))+'</div>').join('')+html
 if(!d.work)html+='<b>附近的工作</b> · 累计赚取 '+d.earned+(d.hall.map(x=>'<div class="line"><div>'+x.name+(x.at?' 分店':'')+'<small>'+x.role+(x.shift?'整班 · 每单 ':'一次 · 工钱 ')+x.pay+'</small></div>'+btn('接单','accept:'+x.id,'green')+'</div>').join('')||'<p>暂无其他店长求助。</p>')+'<small>用无痕窗口打开相同网址，就能以另一位店长身份接单。单次限 3 分钟，整班收银限 10 分钟，按成交逐笔到账。</small>'
 if(!d.work)html+='<div class="line"><select id="wanted" aria-label="想做的岗位">'+['不限',...roles].map(t=>'<option>'+t+'</option>').join('')+'</select>最低工钱<input type=number id="floor" value="5"><label><input style="width:auto" type=checkbox id="long">接受整班</label>'+btn('一键匹配并接单','match','green')+'</div>'
 }else if(a=='商圈'){
 title='春日街 · 客流争夺'
 let list=[['本店',s.sold],['小满布坊',Math.ceil(s.lost*.6)],['山茶成衣',Math.floor(s.lost*.4)]].sort((a,b)=>b[1]-a[1])
 html='今日共 12 位客人。缺货或价格过高时，送走的客人由两家模拟邻店分走。'+list.map(([t,n],i)=>'<div class="line">'+(i+1)+'　'+t+'<div style="background:#ebd6bb"><div style="min-width:0;background:#50927a;height:10px;width:'+n/12*100+'%"></div></div>'+n+' 人</div>').join('')+'街价参考 · 短衫 68 / 半裙 88 / 旗袍 118'
 }else if(a=='日报'){
 html='<p>成交 '+s.sold+' 单 · 流失 '+s.lost+' 人 · 连亏 '+s.streak+' 天</p><div class="line">营业额 '+s.sales+'　扣成本及已付工钱后 '+s.profit+'</div><p>租金 80 · 当前预计净利 <b>'+(s.profit-80)+'</b></p><small>进货先扣现金，售出再计成本。连续亏损三天将恢复街价。</small><p>'+(s.report||'尚无昨日记录')+'</p>'
 }else if(a=='分店'){
 html='<p>两店共享金币，库存、定价和营业日独立。新店附首批货品。</p>'+(d.count==1?btn('开设分店 −1,400','branch','green'):btn(d.at?'返回总店':'前往分店','switch','green'))
 }
 $('#panel').innerHTML='<div class="row"><h2>'+title+'</h2>'+btn('×','exit')+'</div>'+html+'<div id="warn"></div>'
 if(!modal.open)modal.showModal()
 if($('#role')){
 const hint=document.createElement('small')
 $('#role').parentNode.after(hint)
 const calc=()=>hint.textContent='预计托管 '+(+$('#pay').value*($('#role').value=='整班收银'?12-g.n:1))+' 金币'
 $('#role').onchange=$('#pay').oninput=calc
 calc()
 }
}
async function sync(p){
 if(busy){if(p)setTimeout(()=>sync(p),55);return}
 busy=true
 try{
 let url='/api'
 if(!p&&d&&window.floor3d){
 const [x,z,yaw]=floor3d.pose()
 url+='?room='+d.room+'&x='+x+'&z='+z+'&yaw='+yaw
 }
 let r=await fetch(url,p?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...p,key:Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')})}:{})
 let data=await r.json()
 if(data.error){toast(data.error);return}
 const changed=d&&data.work?.id!==d.work?.id
 let prev=s?.last
 d=data;s=d.shop;g=d.guest
 if(p||changed)modal.close()
 if(p?.action==='layout')floor3d.revert()
 draw()
 if(prev&&prev!==s.last&&!modal.open)toast(s.last)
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
 if(p&&['buy','price'].includes(p.action))openPage('货品')
 if(changed&&!d.work)toast('已返回自己的店 · 累计工钱 '+d.earned)
 }catch(e){toast('连接中断，等待恢复…');console.error(e)}finally{busy=false}
}
document.onclick=e=>{
 let a=e.target.closest('button')?.dataset.a
 if(!a||!d)return
 if(a=='exit')return modal.close()
 if(a=='view'){toast(floor3d.view()?'俯视全店 · 点击地面移动':'第一人称 · 拖动转向');return}
 if(['edit','rotate','remove','theme','revert'].includes(a))return floor3d[a]()
 if(a=='add'){if(!floor3d.add($('#furniture').selectedIndex))toast('最多摆放 14 件');return}
 if(a=='save')return sync({...floor3d.payload(),day:s.day,at:d.at,job:null})
 if(['帮助','经营','货品','补货','联机','日报','分店','商圈','宣传','裁剪'].includes(a))return openPage(a)
 let p=modal.open?{...frame}:{day:s.day,at:d.at,n:g.n,value:s.price[g.i],job:d.work?.id||null}
 p.action=a
 if(a=='post'){p.shift=$('#role').value=='整班收银';p.role=p.shift?'收银':$('#role').value;p.pay=+$('#pay').value}
 if(a=='match'){p.role=$('#wanted').value;p.minPay=+$('#floor').value;p.long=$('#long').checked}
 if(a.includes(':'))[p.action,p.job]=a.split(':')
 if(/^(buy|price|fill)/.test(a)){p.i=+a.slice(-1);p.action=a.slice(0,-1);if(p.action=='fill')p.action='补货';if(p.action=='price')p.value=+$('#v'+p.i).value}
 if(a.startsWith('size')){p.action='裁剪';p.size=+a.slice(4)}
 if(a=='show')p.action='宣传'
 sync(p)
}
addEventListener('floorready',()=>{if(d)draw();toast('WASD / 摇杆移动 · 拖动转向 · E 收银')})
sync();setInterval(()=>sync(),360)
setTimeout(()=>{if(!window.floor3d)$('#load').textContent='未能启动 3D 场景，请使用启用 WebGL 2 的浏览器刷新'},12000)
