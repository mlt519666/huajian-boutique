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
const actions4={
 scan:['收银台 · 扫码','按住左侧吊牌，从左到右划过红色扫描线。','吊牌','扫描区'],
 bag:['收银台 · 装袋','把成衣向下放进购物袋，松开收款。','成衣','购物袋'],
 cut:['拆开纸箱','按住开口，从左到右划开封条。','开口','封条末端'],
 hang:['逐件上架','把衣服向上提到横杆处，松开挂好。','成衣','挂上衣杆'],
 sew:['缝制样衣','沿虚线从左到右车缝，完成新款。','针脚','收针'],
 build:['扩建 · 放线','将卷尺拉到右端，确认花费 360 金币。','起点','+ 3 m'],
 tailor:['裁剪台','沿标线剪裁，交付改衣。','下剪','收尾'],
 call:['门口宣传','展开橱窗海报，吸引本日顾客。','海报','展开']
}
function slide(kind,detail,complete){
 let [title,hint,from,to]=actions4[kind]
 let badge=kind==='scan'?'<i class="barcode"></i>':kind==='hang'||kind==='bag'?icon('shirt'):kind==='tailor'||kind==='cut'?icon('cut'):icon('call')
 let end=kind==='bag'?icon('bag'):kind==='hang'?icon('shirt'):''
 let vertical=kind==='hang'||kind==='bag'
 workPanel(title,'<b>'+detail+'</b><p>'+hint+'</p><div class="track '+kind+(vertical?' lift':'')+'"><div class="trace"></div><div class="drop">'+end+to+'</div><div class="grip">'+badge+from+'</div></div>')
 let track=$('.track'),knob=$('.grip'),id=null,progress=0
 knob.onpointerdown=e=>{
   if(id!==null)return
   id=e.pointerId;knob.setPointerCapture(id)
 }
 knob.onpointermove=e=>{
   if(id!==e.pointerId)return
   let r=track.getBoundingClientRect()
   if(vertical){
     let y=kind==='hang'?r.bottom-e.clientY:e.clientY-r.top
     progress=Math.max(0,Math.min(1,(y-40)/(r.height-80)))
     knob.style.transform='translateY('+((kind==='hang'?-1:1)*progress*(r.height-80))+'px)'
   }else{
     progress=Math.max(0,Math.min(1,(e.clientX-r.left-47)/(r.width-94)))
     knob.style.left=(9+progress*(r.width-94))+'px'
   }
   track.style.setProperty('--p',progress*100+'%')
   track.classList.toggle('ok',progress>.89)
 }
 knob.onpointercancel=()=>{id=null;progress=0;knob.style.left='';knob.style.transform='';track.classList.remove('ok');track.style.setProperty('--p','0%')}
 knob.onpointerup=e=>{
   if(id!==e.pointerId)return
   let done=progress>.89
   knob.onpointercancel()
   if(done)complete()
   else toast('请拖到目标标记再松开')
 }
}
function atTask(a){
 frame=jobContext()
 if(a==='收银'){
   if(g.n>=12||s.arrivals[g.n]+24>d.now)return toast('还没有顾客等候结账')
   if(!g.ok)return toast(s.shelf[g.i]?'售价超出预算，请调价或宣传':'缺货，先去门口领箱')
   slide('scan',names[g.i]+'　¥'+s.price[g.i]+'　·　第 '+(g.n+1)+' 位顾客',()=>hand('scan',{gesture:'barcode'}))
 }else if(a==='补货'){
   workPanel('门口 · 领货区','<p>每箱最多 3 件，按货架空位装箱。</p>'+names.map((n,i)=>'<div class="line"><div>'+n+'<small>在架 '+s.shelf[i]+' / 6　库存 '+s.stock[i]+'</small></div>'+btn('搬起货箱','pick'+i,'green','box')+'</div>').join(''))
 }else if(a==='rack'){
   let c=carrying()
   if(!c)return toast('先到门口领取纸箱')
   const detail=names[c.i]+'　·　箱内 '+c.left+' 件'
   if(!c.opened)slide('cut',detail,()=>hand('unseal',{i:c.i,box:c.id,gesture:'cut'}))
   else slide('hang',detail,()=>hand('补货',{i:c.i,box:c.id,left:c.left,gesture:'hang'}))
 }else if(a==='设计')designer()
 else if(a==='扩建'){
   if(s.expanded)return toast('已扩建，可在新区域摆放家具')
   if(d.cash<360)return toast('扩建需要 360 金币')
   slide('build','向街面延伸 3 米 · 增加 36 m² · 家具上限 20',()=>hand('expand',{gesture:'build'}))
 }else if(a==='退箱')hand('return')
 else if(a==='宣传'){
   if(s.posted)return toast('今天已经宣传过了')
   slide('call','今日剩余顾客预算 +10',()=>hand('宣传'))
 }else if(a==='进货'||a==='定价'){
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
 let a=carrying()?'rack':d.work?.role||['收银','设计','补货'].sort((a,b)=>nearTask(a)-nearTask(b))[0]
 if(nearTask(a)>1.06)return toast('请靠近工位或使用底栏导航')
 visit(a)
}
function taskResult(p){
 let a=p.action
 if(a==='scan'){
 let t=s.ticket
 if(t)slide('bag',names[g.i]+' · 已扫码 ¥'+t.value,()=>hand('收银',{token:t.token,gesture:'bag'}))
 }
 if(['unseal','补货'].includes(a)&&carrying())atTask('rack')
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
function designer(){
 let opts=(id,items)=>'<select id="'+id+'">'+items.map((n,i)=>'<option value="'+i+'">'+n+'</option>').join('')+'</select>'
 workPanel('设计台 · 自制系列','<div class="studio"><canvas id="sample" width="400" height="490"></canvas><div class="swatches">'+opts('sku',names)+'<label>面料色 <input id="dye" type="color" value="#36796c"></label>'+opts('print',['素面','细条纹','格纹','波点'])+opts('hem',['短款','常规','长款'])+opts('sleeve',['无袖','短袖','长袖'])+opts('trim',['同色边','珍珠白边','金色滚边'])+'</div></div><p>缝制后替换本店该款的陈列与试穿外观，不改变现有库存和售价。</p>'+btn('开始缝制','sew','green','cut'))
 let motif=Array(12).fill(0)
 $('.studio').insertAdjacentHTML('afterend','<div class="printrow"><canvas width="12" height="12" id="motif"></canvas><div>手绘印花<small>在左侧涂画，重复铺到面料上。</small></div>'+btn('清空','wipe')+'</div>')
 const spec=()=>({color:$('#dye').value,pattern:+$('#print').value,length:+$('#hem').value,sleeve:+$('#sleeve').value,trim:+$('#trim').value,motif})
 const draw=()=>{
 let k=+$('#sku').value,o=spec(),c=$('#sample').getContext('2d'),y=[300,365,445][o.length],w=k===0?109:158
 c.clearRect(0,0,400,490);c.save()
 let sleeve=o.sleeve?[o.sleeve===2?288:180]:[100],edge=o.sleeve?20:80
 let shape=new Path2D(k===1?'M115 92 H285 L365 '+y+' Q200 '+(y+35)+' 35 '+y+'Z':
 'M150 55 Q200 112 250 55 L310 81 L'+(400-edge)+' '+sleeve+' L310 '+sleeve+' L294 150 L282 218 L'+(200+w)+' '+y+' Q200 '+(y+22)+' '+(200-w)+' '+y+' L118 218 L106 150 L90 '+sleeve+' L'+edge+' '+sleeve+' L90 81 Z')
 c.fillStyle=o.color;c.fill(shape);c.clip(shape)
 c.fillStyle='#fff8d770'
 if(o.pattern===3){for(let x=0;x<400;x+=24)for(let z=0;z<490;z+=24){c.beginPath();c.arc(x,z,4,0,Math.PI*2);c.fill()}}
 else if(o.pattern)for(let n=0;n<490;n+=22){c.fillRect(n,0,3,490);if(o.pattern===2)c.fillRect(0,n,400,3)}
 let m=$('#motif').getContext('2d')
 m.clearRect(0,0,12,12);m.fillStyle='#fff3d6'
 motif.forEach((row,y)=>{for(let x=0;x<12;x++)if(row&(1<<x))m.fillRect(x,y,1,1)})
 c.imageSmoothingEnabled=false
 for(let x=0;x<400;x+=60)for(let y=0;y<490;y+=60)c.drawImage(m.canvas,x,y,60,60)
 for(let i=0;i<400;i++){c.fillStyle='rgba(0,0,0,'+(.07+.064*Math.sin(i*.117))+')';c.fillRect(i,0,1,490)}
 c.strokeStyle=[o.color,'#fff3d6','#d4a04e'][o.trim];c.lineWidth=14;c.stroke(shape);c.restore()
 }
 function load(){
 let i=+$('#sku').value,o=s.designs[i]||{color:['#b45243','#395478','#bd855b'][i],pattern:0,length:1,sleeve:1,trim:1}
 motif=o.motif?.slice()||Array(12).fill(0)
 $('#sleeve').disabled=i===1
 for(let [key,id] of Object.entries({color:'dye',pattern:'print',length:'hem',sleeve:'sleeve',trim:'trim'}))$('#'+id).value=o[key]
 draw()
 }
 const sketch=$('#motif')
 sketch.onpointerdown=e=>{sketch.setPointerCapture(e.pointerId);sketch.onpointermove(e)}
 sketch.onpointermove=e=>{
 if(!sketch.hasPointerCapture(e.pointerId))return
 const r=sketch.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*12/r.width),y=Math.floor((e.clientY-r.top)*12/r.height)
 if(x>=0&&x<12&&y>=0&&y<12){motif[y]|=1<<x;draw()}
 }
 $('[data-a=wipe]').onclick=()=>{motif.fill(0);draw()}
 $('.studio').oninput=draw;$('#sku').onchange=load;load()
 $('[data-a=sew]').onclick=()=>{let design=spec(),i=+$('#sku').value;slide('sew',names[i]+' · 量身制版',()=>hand('design',{i,design,gesture:'sew'}))}
}
