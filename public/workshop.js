// Interactive meshes share the store camera and lighting. Only the hint and object captions are HTML.
export function createWorkshop(lib){
 const {T,scene,canvas,camera,group,box,oval,cyl,label,link,shade,clear,garment,person,parcel,textile,wood,gold,cream,ink,sage,white,ray,player,route,walk,avatar,hit,notify,send}=lib
 const V=T.Vector3,pi=Math.PI,root=group(scene),machine=group(scene,-3.65,.967,-3.8),table=group(root)
 let data,room,action='',phase='',client,clientDay='',walking=[],busy=false,state,items=[],motions=[],target=null,grab=null,drag=null,serial=0
 const div=document.querySelector('#work'),pins=document.querySelector('#pins'),prompt=document.querySelector('#cue'),speech=document.querySelector('#thought'),options=document.querySelector('#choices')
 const requests=['这条裤子太长了，帮我收短 3 厘米吧。','腰围有些松，帮我收紧 2 厘米吧。','拉链卡住了，可以换条新的吗？','袖口磨破了，能帮我补一下吗？']
 const types=['改裤长','改腰围','换拉链','补破洞'],names=['桃花短衫','青黛半裙','杏色旗袍']
 const shadeColors=['#ad4839','#375875','#c9874d']
 const pos=(x,y,z)=>new V(x,y,z)
 const pof=o=>o.getWorldPosition(new V())
 const local=o=>root.worldToLocal(pof(o))
 const sleep=ms=>new Promise(r=>setTimeout(r,ms))
 const now=()=>data.now+(performance.now()-stateStamp)/1000
 let stateStamp=0
 const needle=group(machine,.14,.19,.11),wheel=group(machine,.825,.43,.02)
 box(machine,'#f2e8d0',.38,.059,0,.98,.113,.51)
 box(machine,'#787e79',.146,.121,.083,.23,.015,.24)
 box(machine,cream,.695,.293,.015,.235,.444,.35)
 box(machine,cream,.426,.45,.02,.768,.206,.344)
 box(machine,sage,.42,.453,.197,.675,.054,.013)
 label(machine,'F L E U R',.42,.453,.207,.327,.051)
 box(machine,white,.14,.388,.036,.19,.24,.29)
 cyl(machine,gold,.146,.589,0,.038,.12)
 cyl(machine,'#a74734',.146,.593,0,.05,.087)
 link(machine,white,[.146,.65,0],[.134,.33,.19],.0024)
 cyl(needle,ink,0,.028,0,.011,.13)
 cyl(needle,'#c7c9cc',0,-.042,0,.003,.079)
 box(machine,ink,.14,.145,.13,.052,.014,.09)
 cyl(wheel,ink,0,0,0,.096,.064).rotation.z=pi/2
 box(wheel,gold,.036,0,0,.007,.141,.013)
 for(let i=0;i<3;i++)cyl(machine,i===0?'#ad5136':ink,.69,.33-i*.052,.202,.018,.017).rotation.x=pi/2
 const counter=group(scene,0,1.08,-3.38)
 function folded(p,x,y,z,k=0,spec=null){
 let g=group(p,x,y,z),c=textile(spec?.color||shadeColors[k],spec?.pattern||0,spec?.motif)
 for(let i=0;i<3;i++)box(g,c,0,.014+i*.025,0,.389-i*.004,.026,.31)
 for(let sign of [-1,1]){
 let m=box(g,c,sign*.145,.09,-.008,.089,.032,.281);m.rotation.y=sign*.16
 let collar=box(g,cream,sign*.041,.103,-.095,.046,.017,.101);collar.rotation.y=-sign*.68
 }
 for(let i=0;i<3;i++)oval(g,gold,0,.087,-.019+i*.062,.008,.007,.008)
 return g
 }
 function barcode(g){
 box(g,white,.087,.122,.05,.154,.008,.107)
 for(let i=0;i<22;i++)box(g,ink,.026+i*.0057,.128,.05,i%3===0?.004:.002,.005,.081)
 }
 function bag(p,x,z){
 let b=group(p,x,0,z),c='#b08255'
 for(let k of [-1,1]){
 box(b,c,0,.195,k*.12,.46,.39,.014)
 box(b,'#926139',k*.224,.195,0,.014,.39,.24)
 link(b,walnut,[-.104,.365,k*.119],[0,.55,k*.119],.009)
 link(b,walnut,[0,.55,k*.119],[.104,.365,k*.119],.009)
 }
 label(b,'F L E U R',0,.21,.129,.36,.083,'','#fff4e0')
 return b
 }
 const walnut='#8c5735'
 const hand=group(root)
 const skin='#cd9168'
 oval(hand,skin,.043,-.012,.012,.064,.048,.087)
 for(let k=0;k<4;k++){
 let y=.023-k*.019
 link(hand,skin,[.069,y,-.032],[.005,y,-.063],.012)
 link(hand,skin,[.005,y,-.063],[-.026,y,-.041],.011)
 }
 link(hand,skin,[.067,.011,.055],[-.017,.028,.066],.018)
 link(hand,skin,[.079,-.023,.06],[.19,-.116,.175],.05)
 link(hand,sage,[.16,-.09,.141],[.58,-.46,.71],.093)
 link(hand,cream,[.146,-.079,.128],[.17,-.103,.156],.067)
 hand.visible=false
 function gun(parent,x,z){
 let g=group(parent,x,.06,z)
 box(g,'#242b2e',0,.126,0,.083,.255,.105).rotation.x=-.35
 box(g,ink,0,.243,-.069,.169,.102,.221)
 box(g,'#546363',0,.247,-.156,.184,.104,.069)
 box(g,'#b72c1a',0,.247,-.195,.145,.049,.007)
 box(g,'#c48532',0,.156,-.065,.051,.054,.04)
 return g
 }
 const stand=gun(counter,.166,.163)
 stand.rotation.y=-.45
 shade(counter,.13,.16,.39,.33,.006)
 shade(machine,.37,0,1.64,.93,.004)
 shade(counter,.99,0,.82,.61,.005)
 for(let i=0;i<8;i++)box(machine,'#a59161',.21+i*.049,.122,-.137,.005,.003,i%2?.04:.071)
 for(let i=0;i<4;i++)box(machine,'#968472',.34+i*.037,.429,.204,.014,.019,.003)
 cyl(machine,ink,.69,.471,.223,.041,.027).rotation.x=Math.PI/2
 cyl(machine,gold,.69,.471,.24,.03,.014).rotation.x=Math.PI/2
 box(machine,cream,.437,.595,.014,.302,.028,.041)
 for(let x of [.293,.575])box(machine,cream,x,.565,.014,.026,.075,.041)
 const cashierBoy=person(6),buyer=cashierBoy.root
 buyer.position.set(-.69,0,-4.36);buyer.visible=false
 const gift=folded(counter,-.66,.156,-.27,0);gift.visible=false
 const machineTray=folded(machine,-.51,0,.056,1);machineTray.visible=false
 function animate(ms,fn){
 const key=serial,start=performance.now()
 return new Promise(resolve=>{motions.push(t=>{
 if(serial!==key){resolve(false);return false}
 const a=Math.min(1,(t-start)/ms)
 fn(a*a*(3-2*a))
 if(a>=1){resolve(true);return false}
 return true
 })})
 }
 function fly(obj,to,ms=450,arc=.115){
 const start=obj.position.clone()
 return animate(ms,a=>{obj.position.copy(start).lerp(to,a);obj.position.y+=Math.sin(a*pi)*arc})
 }
 function reset(){
 clearGrip();items=[];pins.replaceChildren();options.replaceChildren();target=grab=drag=null
 }
 function cue(text){reset();prompt.textContent=text}
 function pin(obj,text,fn,dy=.1,offset=null){
 const el=document.createElement('button')
 el.textContent=text;el.className='pin';pins.append(el)
 let item={obj,el,fn,dy,offset}
 items.push(item)
 el.onclick=()=>invoke(item)
 return item
 }
 async function invoke(item){
 if(!item||busy||!items.includes(item))return
 let key=serial;busy=true
 try{await item.fn()}catch(e){console.error(e);notify('操作未完成，请重新靠近工位');close()}
 finally{if(key===serial)busy=false}
 }
 function choose(labels,fn){
 for(let [i,name] of labels.entries()){
 let b=document.createElement('button');b.textContent=name;b.onclick=async()=>{
 if(busy)return
 busy=true;try{await fn(i)}finally{busy=false}
 };options.append(b)
 }
 }
 function project(obj,el,dy,offset){
 let v=offset?obj.localToWorld(offset.clone()):pof(obj)
 v.y+=dy;v.project(camera)
 el.hidden=v.z>1||v.z< -1
 el.style.left=Math.max(63,Math.min(innerWidth-63,(1+v.x)*innerWidth/2))+'px'
 el.style.top=Math.max(54,Math.min(innerHeight-80,(1-v.y)*innerHeight/2))+'px'
 }
 function close(){
 serial++;reset();action='';busy=false;clear(table);document.body.classList.remove('working');hand.visible=false
 stand.visible=true;buyer.visible=gift.visible=machineTray.visible=false
 needle.position.y=.19;options.replaceChildren()
 if(client)client.arms.forEach(a=>a.rotation.x=0)
 }
 function point(e){
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
 }
 function pick(e){
 point(e)
 let result=null,nearest=Infinity
 for(let i of items){
 let h=ray.intersectObject(i.obj,true)[0]
 if(h&&h.distance<nearest){result=i;nearest=h.distance}
 }
 return result
 }
 // Pick a mesh with a camera ray. The drag plane tracks its depth to the destination.
 const aim=document.createElement('div'),source=document.createElement('div')
 aim.className='dropRing';source.className='pickRing';div.append(aim,source)
 let moveJob=null,second=null,spin=0
 const laser=group(root)
 const beamMat=new T.MeshBasicMaterial({color:0xff313e,transparent:true,opacity:.68,depthWrite:false})
 const beam=cyl(laser,beamMat,0,0,0,.003,1),line=box(laser,beamMat,0,0,0,.19,.007,.014)
 laser.visible=false
 function clearGrip(){
 if(moveJob?.restore)moveJob.restore()
 moveJob=second=drag=grab=null;laser.visible=false;aim.hidden=source.hidden=true
 canvas.style.cursor='';spin=0
 }
 function screen(v){
 const q=root.localToWorld(v.clone()).project(camera)
 return {x:(q.x+1)*innerWidth/2,y:(1-q.y)*innerHeight/2}
 }
 function mark(el,v){const {x,y}=screen(v);el.style.left=x+'px';el.style.top=y+'px';el.hidden=false}
 function carry(obj,from,to,hint,commit,opts={}){
 cue(hint)
 const saved=obj.position.clone(),angles=obj.rotation.clone()
 moveJob={obj,from,to,commit,opts,saved,angles}
 source.classList.remove('hidden');aim.classList.remove('hit')
 canvas.style.cursor='grab'
 }
 function drawGrip(t){
 const j=moveJob
 if(!j)return
 if(!drag){
 mark(source,j.from)
 if(j.opts.scan)aim.hidden=true
 else mark(aim,j.to)
 }else{
 source.hidden=true;mark(aim,j.to)
 if(j.opts.scan&&drag.valid){
 if(!drag.since)drag.since=t
 if(t-drag.since>320)finishGrip(true)
 }
 }
 }
 function down(e){
 if(busy)return
 canvas.setPointerCapture(e.pointerId)
 const j=moveJob
 if(!j){
 const thing=pick(e)
 if(thing?.lift){
 if(!thing.n){notify('已满或无货');return}
 const at=thing.obj.position.clone()
 carry(thing.obj,at,at.clone().add(pos(0,.53,0)),'提起纸箱到光圈内',async()=>{
 if(await submit('pickup',{i:thing.i}))close()
 },{radius:.22})
 moveJob.opts.restore=()=>{}
 moveJob.lift=true
 return down(e)
 }
 if(thing)drag={thing,x:e.clientX,y:e.clientY}
 return
 }
 if(drag){
 if(e.pointerId!==drag.id)second={id:e.pointerId,angle:Math.atan2(e.clientY-drag.y,e.clientX-drag.x),start:spin}
 return
 }
 point(e)
 const f=screen(j.from)
 const hit=ray.intersectObject(j.obj,true)[0]
 if(!hit&&Math.hypot(f.x-e.clientX,f.y-e.clientY)>23){const alt=pick(e);if(alt)invoke(alt);return}
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,valid:false,moved:false}
 canvas.style.cursor='grabbing'
 }
 function manipulate(){
 const j=moveJob
 if(!drag||!j||!drag.moved)return
 const {obj,from,to,opts}=j
 const f=screen(from),goal=screen(to)
 const x=drag.x,y=drag.y
 const t=Math.min(1,Math.max(0,((x-f.x)*(goal.x-f.x)+(y-f.y)*(goal.y-f.y))/Math.max(1,(goal.x-f.x)**2+(goal.y-f.y)**2)))
 let v=new V()
 point({clientX:x,clientY:y})
 const anchor=opts.scan?to:from.clone().lerp(to,t)
 const normal=opts.scan?pos(0,1,0):camera.getWorldDirection(new V())
 if(!ray.ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(normal,root.localToWorld(anchor.clone())),v))return
 root.worldToLocal(v)
 let valid=false
 if(opts.scan){
 // Build the gun pose from the cursor on the counter, then raycast along its physical barrel.
 obj.rotation.set(-.99,spin,0,'YXZ')
 const muzzle=pos(0,.247,-.194).applyQuaternion(obj.quaternion)
 const dir=pos(0,0,-1).applyQuaternion(obj.quaternion)
 obj.position.copy(v).sub(muzzle).addScaledVector(pos(0,-sin(-.99),Math.cos(-.99)),.45)
 const origin=obj.position.clone().add(muzzle)
 const end=new T.Ray(origin,dir).intersectPlane(new T.Plane(pos(0,1,0),-to.y),new V())
 if(!end)return
 beam.position.copy(origin).lerp(end,.5);beam.scale.y=origin.distanceTo(end)
 beam.quaternion.setFromUnitVectors(pos(0,1,0),dir)
 line.position.copy(end);line.position.y+=.005;line.rotation.y=spin
 valid=Math.abs(end.x-to.x)<.073&&Math.abs(end.z-to.z)<.058&&Math.abs(Math.cos(spin))>.73
 laser.visible=true;beamMat.color.set(valid?0x54ffa3:0xff3244)
 if(!valid)drag.since=0
 }else{
 obj.rotation.copy(j.angles);obj.rotation.y+=spin
 const delta=v.clone().sub(from)
 if(opts.onMove)opts.onMove(delta,t,j)
 else obj.position.copy(j.saved).add(delta).addScaledVector(pos(0,1,0),sin(t*pi)*.065)
 valid=v.distanceTo(to)<(opts.radius||.155)
 }
 if(opts.check)valid=valid&&opts.check(t)
 drag.valid=valid
 aim.classList.toggle('hit',valid)
 }
 function move(e){
 if(busy||!moveJob||!drag)return
 if(e.pointerId===second?.id){
 spin=second.start+Math.atan2(e.clientY-drag.y,e.clientX-drag.x)-second.angle
 }else if(e.pointerId===drag.id){
 drag.x=e.clientX;drag.y=e.clientY
 if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>6)drag.moved=true
 }
 if(drag.moved){grab={obj:moveJob.obj};manipulate()}
 }
 async function finishGrip(ok){
 const j=moveJob
 if(!j||!drag)return
 const changed=drag.moved
 drag=null;grab=null;second=null;spin=0;laser.visible=false
 if(!ok){
 j.obj.position.copy(j.saved);j.obj.rotation.copy(j.angles)
 j.opts.reset?.()
 aim.classList.remove('hit')
 canvas.style.cursor='grab'
 if(j.lift){clearGrip();clear(table);pickup();return}
 if(changed)notify(j.opts.scan?'让激光停在条码上，直到变绿':'对准光圈，变绿后松开')
 return
 }
 clearGrip();busy=true
 const token=serial
 try{await j.commit()}catch(e){console.error(e);notify('操作中断，请重试');close()}
 finally{if(token===serial)busy=false}
 }
 function up(e){
 if(moveJob){
 if(e.pointerId===second?.id){second=null;return}
 if(drag?.id===e.pointerId)finishGrip(e.type!=='pointercancel'&&drag.valid&&drag.moved&&!moveJob.opts.scan)
 return
 }
 if(e.type!=='pointercancel'&&drag?.thing&&drag.thing===pick(e))invoke(drag.thing)
 drag=null
 }
 function rotate(step){
 if(!moveJob||!drag)return
 spin+=step;manipulate()
 }
 canvas.addEventListener('wheel',e=>{if(moveJob&&drag){e.preventDefault();rotate(Math.sign(e.deltaY)*.145)}},{passive:false})
 addEventListener('keydown',e=>{if(e.code==='KeyQ'||e.code==='KeyR')rotate(e.code==='KeyQ'?-.14:.14)})
 addEventListener('blur',()=>{if(moveJob&&drag)finishGrip(false)})


 async function submit(a,fields={}){
 const key=serial
 const ok=await send(a,fields)
 if(!ok&&serial===key)close()
 return ok&&serial===key
 }
 function focus(x,y,z,rot,eye,look){
 root.position.set(x,y,z);root.rotation.y=rot;root.updateMatrixWorld()
 state={eye:root.localToWorld(pos(...eye)),look:root.localToWorld(pos(...look))}
 }
 function update(d){
 if(action&&(d.shop.closed||room!==d.room||data?.work?.id!==d.work?.id||data?.shop.day!==d.shop.day))close()
 data=d;stateStamp=performance.now();room=d.room
 const key=room+':'+d.shop.day
 if(clientDay!==key){
 if(client)scene.remove(client.root)
 clientDay=key;client=person(2);client.root.scale.setScalar(1.02)
 client.root.position.set(.3,0,d.shop.expanded?7.4:4.4)
 walking=route(client.root.position.x,client.root.position.z,-4.95,-2.55)
 walking.push(pos(-5.13,0,-3.03),pos(-5.12,0,-4.42),pos(-4.38,0,-4.45))
 if(d.now>=d.shop.clientAt){client.root.position.copy(walking.at(-1));walking=[]}
 }
 }
 function frame(t,dt,overview){
 if(!data)return
 motions=motions.filter(fn=>fn(t))
 const s=data.shop,r=s.repair,p=client.root.position
 const old=p.clone(),remaining=s.clientAt-now()
 if(walking.length){
 let len=walking.reduce((sum,q,i)=>sum+q.distanceTo(walking[i-1]||p),0)
 walk(p,walking,Math.min(len,len*dt/Math.max(.05,remaining)))
 }
 let dist=p.distanceTo(old)
 avatar(client,dist,dt,dist?Math.atan2(p.x-old.x,p.z-old.z):.29)
 client.root.visible=!s.cut&&!s.closed
 machineTray.visible=!s.closed&&!s.cut&&!action&&!walking.length
 speech.hidden=!!(s.closed||s.cut||overview||walking.length||action&&action!=='裁剪')
 hand.visible=!!grab
 if(grab)hand.position.copy(grab.obj.position).add(grab.obj.name==='scanner'?pos(0,.117,0):pos(.164,.027,.094))
 if(!speech.hidden){
 speech.textContent=r?.stage==='裁剪'?now()<r.ready?'谢谢，我在这儿等。':'改好了吗？':action==='裁剪'||Math.hypot(player.x+3.65,player.z+2.5)<2?requests[s.day%4]:'想改件衣服…'
 project(client.root,speech,1.87)
 }
 if(!action)return
 drawGrip(t)
 if(action==='裁剪'&&s.cut){close();return}
 if(action==='裁剪'&&phase==='waiting'&&!walking.length)repair()
 if(action==='裁剪'&&phase==='receive')client.arms[1].rotation.x=-1.12
 if(action==='收银'){cashierBoy.arms[1].rotation.x=-1.12;cashierBoy.head.rotation.y=.19}
 for(let item of items)if(item.el)project(item.obj,item.el,item.dy,item.offset)
 }
 function positionCamera(){
 let eye=state.eye.clone(),look=state.look
 eye.sub(look).multiplyScalar(Math.max(1,1.26/camera.aspect)).add(look)
 camera.position.copy(eye);camera.lookAt(look);camera.updateMatrixWorld()
 }
 async function operateMachine(fabric,ms){
 const initial=fabric.position.clone()
 await animate(ms,a=>{
 needle.position.y=.19+.038*sin(a*142);wheel.rotation.x=a*48
 fabric.position.z=initial.z+.13*a
 fabric.position.x=initial.x+.019*sin(a*19)
 })
 needle.position.y=.19
 }
 function repair(){
 clear(table)
 const s=data.shop,r=s.repair
 if(s.cut){close();return}
 if(walking.length){phase='waiting';cue('客人正在走向改衣台，请稍候');return}
 phase=r?.stage||'talk'
 let piece=folded(table,-.555,.127,-.205,1)
 if(phase==='talk'){
 cue('与客人交谈，确认她想修改的地方')
 pin(client.root,'交谈',async()=>{if(await submit('talk'))repair()},1.07)
 }else if(phase==='receive'||phase==='place'){
 carry(piece,pos(-.555,.214,-.205),pos(.139,.191,.104),'拖动衣物，放到压脚下',async()=>{
 if(phase==='receive'&&!await submit('receive'))return
 if(await submit('place'))repair()
 })

 }else if(phase==='stitch'){
 piece.position.set(.132,.13,.114)
 cue('根据客人的要求选择工序')
 choose(types,async i=>{
 if(i!==s.day%4){notify('客人想要的是「'+types[s.day%4]+'」');return}
 if(await submit('stitch',{kind:i}))repair()
 })
 }else{
 piece.position.set(.132,.13,.114)
 cue('正在'+types[s.day%4]+' · 机缝中')
 let key=serial
 ;(async()=>{
 await operateMachine(piece,Math.max(50,(r.ready-now())*1000+150))
 if(serial!==key)return
 await fly(piece,pos(-.23,.026,.2))
 if(serial!==key)return
 carry(piece,pos(-.23,.113,.2),pos(-.605,.254,-.31),'把改好的衣物递还给客人',async()=>{
 if(await submit('裁剪'))close()
 })

 })()
 }
 }
 const sin=Math.sin
 function checkout(){
 const s=data.shop,g=data.guest,k=g.i
 stand.visible=false;buyer.visible=true
 let item=folded(table,-.625,.136,-.232,k,s.designs[k]);barcode(item)
 let scanner=gun(table,.23,.11),paper=bag(table,1.06,.015)
 scanner.name='scanner';scanner.rotation.y=-.32
 shade(table,-.28,.17,.76,.51,.003)
 carry(item,pos(-.625,.221,-.232),pos(-.32,.095,.19),'将顾客的衣服拖到柜台上',async()=>{
 item.rotation.set(0,0,0);await fly(item,pos(-.32,.014,.19),175,.03)
 const tag=pos(-.233,.148,.24)
 carry(scanner,pos(.23,.273,.11),tag,'按住扫码枪移动红光，对准条码停留',async()=>{
 if(!await submit('scan',{gesture:'barcode'}))return
 scanner.rotation.set(0,-.32,0)
 await fly(scanner,pos(.23,.06,.11),240,.05)
 carry(item,pos(-.32,.103,.19),pos(1.06,.455,.015),'已扫描 · 把衣物拖入袋口',async()=>{
 item.rotation.set(0,0,0);item.scale.z=.57
 await fly(item,pos(1.06,.048,.015),310,0)
 paper.attach(item)
 carry(paper,pos(1.06,.243,.015),pos(-.635,.351,-.252),'将纸袋递给客人',async()=>{
 if(await submit('收银',{gesture:'bag',token:data.shop.ticket?.token}))close()
 },{radius:.205})
 },{radius:.19})
 },{scan:true})
 })
 }
 function pickup(){
 const s=data.shop
 cue('按住一箱货，向上提起')
 for(let i=0;i<3;i++){
 const pack=parcel(table);pack.position.set((i-1)*.805,.225,0)
 const n=Math.min(3,s.stock[i],6-s.shelf[i])
 label(pack,names[i]+(n?'  × '+n:'  —'),0,.067,.247,.44,.103,'#efe2bb','#402e1d')
 items.push({obj:pack,lift:true,i,n})
 }
 }


 function unload(){
 let c=data.shop.cargo
 if(!c){close();return}
 const carton=group(table,0,.18,.852)
 box(carton,'#905a33',0,.028,0,.77,.049,.57)
 for(let a of [-1,1]){
 box(carton,'#c08c51',a*.373,.177,0,.034,.347,.58)
 box(carton,'#cc995d',0,.177,a*.28,.752,.347,.029)
 }
 label(carton,'F L E U R',0,.174,.3,.41,.091,'','#483623')
 let flaps=[-1,1].map(a=>{
 let flap=group(carton,0,.35,a*.284)
 box(flap,'#e0b076',0,0,-a*.14,.764,.02,.281)
 flap.rotation.x=c.opened?a*2.53:0
 return flap
 })
 let tape=box(carton,'#deb955',0,.373,0,.761,.022,.067)
 tape.visible=!c.opened
 let slot=group(table)
 function next(){
 clear(slot)
 const cargo=data.shop.cargo
 if(!cargo){close();return}
 let stack=[]
 for(let n=0;n<cargo.left;n++)stack.push(folded(slot,0,.24+n*.089,.86,c.i,data.shop.designs[c.i]))
 if(!cargo.opened)return
 let top=stack.at(-1)
 const shirt=group(slot),spec=data.shop.designs[c.i]
 garment(shirt,c.i,spec?.color||shadeColors[c.i],0,spec)
 shirt.visible=false;shirt.scale.setScalar(.76)
 let x=[-.69,-.414,-.138,.138,.414,.69][Math.min(5,data.shop.shelf[c.i])]
 const rail=box(slot,'#eabb50',x,1.715,0,.165,.066,.056)
 const from=pos(0,top.position.y+.088,.86),to=pos(x,1.716,.014)
 carry(top,from,to,'按住箱内衣服，将衣钩拖到亮起的挂位',async()=>{
 rail.visible=false;shirt.rotation.set(0,-.61,0)
 await fly(shirt,pos(x,1.56,0),150,.018)
 if(await submit('补货',{gesture:'hang',box:c.id,i:c.i,left:cargo.left}))next()
 },{radius:.117,onMove(delta,t){
 top.visible=t<.11;shirt.visible=t>=.11;shirt.rotation.y=spin
 top.position.copy(moveJob.saved).add(delta)
 shirt.position.copy(from).add(delta);shirt.position.y-=.15
 },reset(){top.visible=true;shirt.visible=false}})
 }
 next()
 if(c.opened)return
 carry(tape,pos(-.32,.553,.852),pos(.352,.553,.852),'沿着封条从左向右撕开',async()=>{
 tape.visible=false
 const open=i=>{
 const a=i?1:-1
 const f=flaps[i]
 carry(f,pos(0,.534,.852+a*.133),pos(0,.534,.852+a*.558),i?'把前盖向外翻开':'将后盖推向另一侧',async()=>{
 f.rotation.x=a*2.53
 if(!i)open(1)
 else if(await submit('unseal',{gesture:'cut',box:c.id,i:c.i}))next()
 },{onMove(delta,t){f.rotation.x=a*t*2.53},radius:.133})
 }
 open(0)
 },{onMove(delta,t){tape.scale.x=.76*(1-t);tape.position.x=.38*t},reset(){tape.scale.x=.76;tape.position.x=0}})
 }


 function design(){
 let k=0,spec,model=group(table,-.6,.88,.012)
 cyl(table,gold,-.6,.02,-.126,.168,.03)
 cyl(table,gold,-.6,.502,-.126,.014,.988)
 link(table,gold,[-.6,1,-.126],[-.6,1,.055],.013)
 shade(table,-.6,-.126,.57,.46,.004)
 const swatches=['#ae4136','#1f5850','#cd8e46','#48567e','#a26c84','#eddbca']
 const render=()=>{
 clear(model)
 garment(model,k,spec.color,0,spec);model.scale.setScalar(.73)
 }
 function select(){
 spec=structuredClone(data.shop.designs[k]||{color:shadeColors[k],pattern:0,length:1,sleeve:1,trim:1,motif:Array(12).fill(0)})
 spec.motif??=Array(12).fill(0)
 render()
 }
 select()
 carry(model,pos(-.6,.62,.012),pos(.13,.185,.14),'线轴选色 · 将样衣拖入机台',make)
 for(let i=0;i<6;i++){
 let spool=cyl(table,textile(swatches[i]),-.84+i*.138,.09,.365,.055,.163)
 cyl(table,cream,-.84+i*.138,.181,.365,.051,.023)
 const el={obj:spool,fn:async()=>{spec.color=swatches[i];dye.value=spec.color;render()}}
 items.push(el)
 }
 const dye=document.createElement('input')
 dye.type='color';dye.value=spec.color;dye.title='选择布料颜色';dye.oninput=()=>{spec.color=dye.value;render()}
 options.append(dye)
 function option(text,fn){
 let el=document.createElement('button');el.textContent=text;el.onclick=()=>fn(el);options.append(el);return el
 }
 let type=option(names[k],el=>{k=(k+1)%3;select();el.textContent=names[k];dye.value=spec.color;refresh()})
 let fields=[['pattern',['素面','条纹','格纹','波点']],['sleeve',['无袖','短袖','长袖']],['length',['短款','标准衣长','长款']],['trim',['同色边','白边','金边']]]
 let controls=fields.map(([attr,names])=>option(names[spec[attr]],el=>{spec[attr]=(spec[attr]+1)%names.length;render();refresh()}))
 function refresh(){controls.forEach((el,i)=>{el.textContent=fields[i][1][spec[fields[i][0]]];el.disabled=i===1&&k===1})}
 const board=document.createElement('canvas');board.width=board.height=12;board.hidden=true
 board.id='motif';options.append(board)
 function paint(){
 const ctx=board.getContext('2d');ctx.clearRect(0,0,12,12);ctx.fillStyle='#fff4d2'
 spec.motif.forEach((n,y)=>{for(let x=0;x<12;x++)if(n&(1<<x))ctx.fillRect(x,y,1,1)})
 }
 board.onpointerdown=e=>{board.setPointerCapture(e.pointerId);board.onpointermove(e)}
 board.onpointermove=e=>{
 if(!board.hasPointerCapture(e.pointerId))return
 let r=board.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*12/r.width),y=Math.floor((e.clientY-r.top)*12/r.height)
 if(x>=0&&x<12&&y>=0&&y<12){spec.motif[y]|=1<<x;paint()}
 }
 board.onpointerup=render
 option('手绘印花',()=>{board.hidden=!board.hidden;paint()})
 option('清除印花',()=>{spec.motif.fill(0);paint();render()})
 refresh()
 async function make(){
 cue('正在缝制 · 自动送料')
 model.position.set(-.6,.88,.012);model.rotation.set(0,0,0);model.visible=false
 let cloth=folded(table,-.46,.042,.05,k,spec)
 await fly(cloth,pos(.15,.128,.063))
 await operateMachine(cloth,2600)
 cloth.visible=false;model.visible=true
 cue('检查完成的样衣，确认后应用到本店该款')
 pin(model,'确认上新',async()=>{if(await submit('design',{i:k,design:spec,gesture:'sew'}))close()},.075)
 }
 }
 function sidewalk(a){
 const item=group(table)
 if(a==='扩建'){
 box(item,wood,0,.08,0,1.84,.13,.73)
 box(item,'#285c6e',0,.153,0,1.47,.013,.64)
 for(let i=-6;i<=6;i++)box(item,cream,i*.108,.163,0,.004,.004,.55)
 let tape=box(item,gold,-.64,.185,0,.03,.03,.07)
 cue('核对新店面尺寸 · 扩建 36 m² 将花费 360 金币')
 pin(tape,'拉出卷尺',async()=>{
 await animate(800,t=>{tape.scale.x=.03+1.26*t;tape.position.x=-.64+.63*t})
 cue('确认新门线')
 pin(item,'确认扩建 −360',async()=>{if(await submit('expand',{gesture:'build'}))close()},.22)
 },.05)
 }else{
 box(item,walnut,0,.51,0,.98,1.02,.067)
 label(item,'春 日 新 款',0,.73,.04,.92,.21,sage)
 label(item,'F L E U R',0,.37,.04,.91,.4,'#deb278','#522f16')
 item.scale.y=.15
 cue('在店门前拉起新款海报')
 pin(item,'展开海报',async()=>{
 await animate(660,t=>item.scale.y=.15+.85*t)
 cue('向街上的客人展示新品')
 pin(item,'招呼客人',async()=>{if(await submit('宣传'))close()},.55)
 },.25)
 }
 }
 function begin(a){
 close();action=a;document.body.classList.add('working');document.querySelector('#toast').textContent=''
 phase='';root.visible=true
 if(a==='裁剪'||a==='设计'){
 focus(-3.65,.967,-3.8,0,[.03,1.19,1.51],[0,.365,0])
 if(a==='裁剪')repair();else design()
 }else if(a==='收银'){
 focus(0,1.08,-3.38,0,[.18,1.29,1.549],[.12,.165,-.06])
 checkout()
 }else if(a==='rack'){
 let rack=hit().filter(h=>h.k===data.shop.cargo.i).sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z))[0]
 let rot=rack.w<.5?(player.x>rack.x?pi/2:-pi/2):player.z>rack.z?0:pi
 focus(rack.x,0,rack.z,rot,[0,1.68,2.28],[0,1.003,.44])
 unload()
 }else{
 focus(0,0,4.48+(data.shop.expanded?3:0),pi,[0,1.475,1.3],[0,.224,0])
 if(a==='补货')pickup();else sidewalk(a)
 }
 }
 document.querySelector('#leaveDesk').onclick=close
 addEventListener('keydown',e=>{if(e.code==='Escape'&&action)close()})
 speech.onclick=()=>window.station('裁剪')
 return {begin,update,frame,positionCamera,down,move,up,close,active:()=>action,client:()=>client}
}
