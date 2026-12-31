// Interactive meshes share the store camera and lighting. Only the hint and object captions are HTML.
import {loadGLB,clonePropGLB} from './glb.js'
export function createWorkshop(lib){
 const {T,scene,canvas,camera,activeCam,group,box,oval,cyl,label,link,shade,clear,batch,garment,person,textile,wood,gold,cream,ink,sage,white,ray,player,route,walk,avatar,notify,send}=lib
 const viewCam=()=>activeCam?activeCam():camera
 const V=T.Vector3,pi=Math.PI,root=group(scene),machine=group(scene,-3.65,.967,-3.8),table=group(root)
 let data,room,action='',phase='',client,clientDay='',walking=[],busy=false,items=[],motions=[],grab=null,drag=null,serial=0
 const div=document.querySelector('#work'),pins=document.querySelector('#pins'),prompt=document.querySelector('#cue'),speech=document.querySelector('#thought'),options=document.querySelector('#choices'),assistBtn=document.querySelector('#assistWork')
 const requests=['这条裤子太长了，帮我收短 3 厘米吧。','腰围有些松，帮我收紧 2 厘米吧。','拉链卡住了，可以换条新的吗？','袖口磨破了，能帮我补一下吗？']
 const types=['改裤长','改腰围','换拉链','补破洞'],names=['桃花短衫','青黛半裙','杏色旗袍','云纱长裙','墨竹风衣','月白汉裳']
 const shadeColors=['#ad4839','#375875','#c9874d','#c999a8','#335147','#dbe4e6']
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
 // Cached beveled rounded-rect geometry for soft, pillowed boutique folded garments (replaces sharp bricks)
 const foldGeo=(()=>{
  const s=new T.Shape(),w=.178,d=.142,r=.024
  s.moveTo(-w+r,-d);s.lineTo(w-r,-d);s.quadraticCurveTo(w,-d,w,-d+r)
  s.lineTo(w,d-r);s.quadraticCurveTo(w,d,w-r,d)
  s.lineTo(-w+r,d);s.quadraticCurveTo(-w,d,-w,d-r)
  s.lineTo(-w,-d+r);s.quadraticCurveTo(-w,-d,-w+r,-d)
  const g=new T.ExtrudeGeometry(s,{depth:.014,bevelEnabled:true,bevelThickness:.010,bevelSize:.012,bevelSegments:4,curveSegments:8})
  g.rotateX(-pi/2);g.center()
  return g
 })()
 const sleeveFoldGeo=(()=>{
  const s=new T.Shape(),w=.038,d=.126,r=.016
  s.moveTo(-w+r,-d);s.lineTo(w-r,-d);s.quadraticCurveTo(w,-d,w,-d+r)
  s.lineTo(w,d-r);s.quadraticCurveTo(w,d,w-r,d)
  s.lineTo(-w+r,d);s.quadraticCurveTo(-w,d,-w,d-r)
  s.lineTo(-w,-d+r);s.quadraticCurveTo(-w,-d,-w+r,-d)
  const g=new T.ExtrudeGeometry(s,{depth:.012,bevelEnabled:true,bevelThickness:.008,bevelSize:.009,bevelSegments:3,curveSegments:6})
  g.rotateX(-pi/2);g.center()
  return g
 })()
 const bagHandleGeo=(()=>{
  const curve=new T.QuadraticBezierCurve3(new V(-.102,.356,0),new V(0,.568,0),new V(.102,.356,0))
  return new T.TubeGeometry(curve,22,.0075,10,false)
 })()
 const brassMat=new T.MeshStandardMaterial({color:'#c9a45c',metalness:.82,roughness:.26})
 const walnutMat=new T.MeshStandardMaterial({color:'#6e472b',roughness:.58,metalness:.06})
 const obsidianMat=new T.MeshStandardMaterial({color:'#1d2326',roughness:.36,metalness:.24})
 const screenGlassMat=new T.MeshStandardMaterial({color:'#163a35',roughness:.18,metalness:.14})
 const rubberMat=new T.MeshStandardMaterial({color:'#232629',roughness:.88,metalness:.04})
 const cordMat=new T.MeshStandardMaterial({color:'#6e492e',roughness:.78,metalness:.06})
 const kraftOuterMat=new T.MeshStandardMaterial({color:'#c79b6b',roughness:.84,metalness:.02})
 const kraftSideMat=new T.MeshStandardMaterial({color:'#b18456',roughness:.88,metalness:.02})
 const kraftCuffMat=new T.MeshStandardMaterial({color:'#d2aa7c',roughness:.80,metalness:.02})
 const kraftInnerMat=new T.MeshStandardMaterial({color:'#845e3c',roughness:.92,metalness:.0})
 const tagPaperMat=new T.MeshStandardMaterial({color:'#fbf6ea',roughness:.74,metalness:.02})
 function beveledBoxGeo(w,h,d,r=.012,b=.005){
  const s=new T.Shape(),hw=w/2-b,hh=h/2-b,cr=Math.min(r,hw*.8,hh*.8)
  s.moveTo(-hw+cr,-hh);s.lineTo(hw-cr,-hh);s.quadraticCurveTo(hw,-hh,hw,-hh+cr)
  s.lineTo(hw,hh-cr);s.quadraticCurveTo(hw,hh,hw-cr,hh)
  s.lineTo(-hw+cr,hh);s.quadraticCurveTo(-hw,hh,-hw,hh-cr)
  s.lineTo(-hw,-hh+cr);s.quadraticCurveTo(-hw,-hh,-hw+cr,-hh)
  const g=new T.ExtrudeGeometry(s,{depth:Math.max(.004,d-2*b),bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:3,curveSegments:6})
  g.center()
  return g
 }
 let hangerTpl=null
 const hangerReady=loadGLB(new URL('./models/hanger_walnut_brass.glb?v=28',import.meta.url).href).then(tpl=>{
  hangerTpl=tpl;return tpl
 }).catch(()=>null)
 function mountHanger(parent,x,y,z,ry=0,scale=.78){
  const host=group(parent,x,y,z);host.rotation.y=ry
  const apply=tpl=>{
   if(!tpl||!host.parent)return
   const m=clonePropGLB(tpl);m.scale.setScalar(scale);host.add(m)
  }
  if(hangerTpl)apply(hangerTpl);else hangerReady.then(apply)
  return host
 }
 function meshWith(parent,geo,mat,x=0,y=0,z=0){
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m
 }
 function folded(p,x,y,z,k=0,spec=null){
  const g=group(p,x,y,z),c=textile(spec?.color||shadeColors[k],spec?.pattern||0,spec?.motif)
  const mat=c?.isMaterial?c:new T.MeshStandardMaterial({color:c,roughness:.84,metalness:.02})
  for(let i=0;i<3;i++){
   const layer=meshWith(g,foldGeo,mat,0,.018+i*.026,0)
   layer.scale.set(1-i*.015,1,1-i*.012)
  }
  for(const sign of [-1,1]){
   const sl=meshWith(g,sleeveFoldGeo,mat,sign*.138,.092,-.006);sl.rotation.y=sign*.14
   const col=box(g,cream,sign*.042,.104,-.094,.048,.014,.098);col.rotation.y=-sign*.62
  }
  // Subtle rounded placket ridge & brushed-brass boutique buttons
  box(g,mat,0,.095,.006,.032,.010,.17)
  for(let i=0;i<3;i++){
   const btnM=new T.Mesh(new T.CylinderGeometry(.0075,.0075,.005,14),brassMat)
   btnM.position.set(0,.103,-.022+i*.058);g.add(btnM)
  }
  return g
 }
 function barcode(g){
  // Ivory boutique hangtag with brass eyelet, fine twine & crisp printed barcode
  const tag=meshWith(g,new T.BoxGeometry(.152,.006,.104),tagPaperMat,.087,.119,.05)
  const rim=new T.Mesh(new T.TorusGeometry(.0075,.0022,8,16),brassMat)
  rim.rotation.x=pi/2;rim.position.set(.024,.123,.05);g.add(rim)
  link(g,cordMat,[.024,.123,.05],[0,.104,-.03],.0018)
  for(let i=0;i<22;i++)box(g,ink,.034+i*.0051,.124,.05,i%3===0?.0038:.0018,.003,.076)
  return tag
 }
 function bag(p,x,z){
  const b=group(p,x,0,z)
  // Front/back kraft panels + recessed inner shadow + reinforced folded top cuff
  for(const k of [-1,1]){
   meshWith(b,new T.BoxGeometry(.456,.386,.012),kraftOuterMat,0,.193,k*.118)
   meshWith(b,new T.BoxGeometry(.458,.038,.015),kraftCuffMat,0,.372,k*.118)
   meshWith(b,new T.BoxGeometry(.012,.386,.236),kraftSideMat,k*.222,.193,0)
   // V-pleated side gusset crease
   const pleat=meshWith(b,new T.BoxGeometry(.006,.37,.008),kraftInnerMat,k*.227,.19,0)
   pleat.rotation.y=pi/4
   // Curved braided ribbon arch handle + 2 brushed-brass eyelet grommets per side
   const hdl=meshWith(b,bagHandleGeo,cordMat,0,0,k*.121)
   hdl.castShadow=true
   for(const sx of [-.102,.102]){
    const eye=new T.Mesh(new T.TorusGeometry(.011,.0032,8,18),brassMat)
    eye.position.set(sx,.356,k*.126);b.add(eye)
   }
  }
  meshWith(b,new T.BoxGeometry(.444,.012,.228),kraftInnerMat,0,.008,0)
  // Embossed Parisian boutique crest plaque
  meshWith(b,new T.BoxGeometry(.342,.094,.005),brassMat,0,.208,.125)
  meshWith(b,new T.BoxGeometry(.332,.084,.006),tagPaperMat,0,.208,.126)
  label(b,'F L E U R',0,.208,.131,.31,.068,'','#3a2a1a')
  return b
 }
 const walnut='#8c5735'
 const hand=group(root)
 const skin='#cd9168'
 const legacyHand=group(hand)
 oval(legacyHand,skin,.043,-.012,.012,.064,.048,.087)
 for(let k=0;k<4;k++){
  let y=.023-k*.019
  link(legacyHand,skin,[.069,y,-.032],[.005,y,-.063],.012)
  link(legacyHand,skin,[.005,y,-.063],[-.026,y,-.041],.011)
 }
 link(legacyHand,skin,[.067,.011,.055],[-.017,.028,.066],.018)
 link(legacyHand,skin,[.079,-.023,.06],[.19,-.116,.175],.05)
 link(legacyHand,sage,[.16,-.09,.141],[.58,-.46,.71],.093)
 link(legacyHand,cream,[.146,-.079,.128],[.17,-.103,.156],.067)
 hand.visible=false
 // Upgrade close-up interaction hand with sculpted Blender 4.2.3 fp_hands.glb (RightHandRig + sage sleeve + brass bangle!)
 loadGLB(new URL('./models/fp_hands.glb?v=2',import.meta.url).href).then(tpl=>{
  const rig=clonePropGLB(tpl)
  let sleeveMat=null
  rig.traverse(o=>{
   if(o.name&&o.name.startsWith('LeftHand'))o.visible=false
   if(o.isMesh&&o.name==='RightHandRig_SageSleeve')sleeveMat=o.material
  })
  // Seamlessly extend the short GLB forearm cuff (exact back-ring match at z=0.304: center 0.021,-0.016, rx=0.0483, ry=0.045)
  if(sleeveMat){
   const extGeo=new T.CylinderGeometry(.056,.0448,.80,20,1,false)
   extGeo.rotateX(pi/2)
   const ext=new T.Mesh(extGeo,sleeveMat)
   ext.scale.set(1.07,1,1)
   ext.position.set(.021,-.016,.704)
   ext.castShadow=true
   rig.add(ext)
  }
  rig.scale.setScalar(.88)
  rig.position.set(.058,-.090,.022)
  // Angle palm around scanner handle from the right; sleeve slopes down (-Y) & right (+X) cleanly out of frame
  rig.rotation.set(.50,.52,-.45)
  legacyHand.visible=false
  hand.add(rig)
 }).catch(e=>console.warn('GLB fp_hands fallback:',e))

 let scannerTpl=null
 const scannerReady=loadGLB(new URL('./models/scanner_wireless_brass.glb?v=2',import.meta.url).href).then(tpl=>{
  scannerTpl=tpl;return tpl
 }).catch(e=>{console.warn('GLB scanner fallback:',e);return null})
 function mountScannerGLB(g,fallbackParts,withDock=false){
  const apply=tpl=>{
   if(!tpl||!g.parent)return
   const m=clonePropGLB(tpl)
   // Hide dock & wide dock-collar ring on lifted cordless scanner; add sleek handheld brass accents directly on barrel
   m.traverse(o=>{if(!withDock&&(o.name==='Scanner_WalnutDock'||o.name==='Scanner_BrassAccents'))o.visible=false})
   m.scale.setScalar(1.04)
   m.position.set(0,.01,-.045)
   const headTrim=new T.Mesh(new T.BoxGeometry(.074,.012,.056),brassMat)
   headTrim.position.set(0,.192,-.064);m.add(headTrim)
   const trig=new T.Mesh(new T.BoxGeometry(.016,.024,.022),brassMat)
   trig.position.set(0,.118,-.036);m.add(trig)
   fallbackParts.visible=false
   g.add(m)
  }
  if(scannerTpl)apply(scannerTpl)
  else scannerReady.then(apply)
 }
 function gun(parent,x,z,withGLB=true){
  const g=group(parent,x,.06,z)
  const fallback=group(g)
  box(fallback,'#242b2e',0,.126,0,.083,.255,.105).rotation.x=-.35
  box(fallback,ink,0,.243,-.069,.169,.102,.221)
  box(fallback,'#546363',0,.247,-.156,.184,.104,.069)
  box(fallback,'#b72c1a',0,.247,-.195,.145,.049,.007)
  box(fallback,'#c48532',0,.156,-.065,.051,.054,.04)
  if(withGLB)mountScannerGLB(g,fallback,false)
  return g
 }
 const stand=gun(counter,.166,.163,false)
 stand.rotation.y=-.45
 // Hide legacy blocky procedural scanner gun & orphaned 1F monitor shadow (replaced by Blender brass scanner & PC-attached shadow!)
 stand.traverse(o=>{if(o.isMesh)o.visible=false})
 shade(machine,.37,0,1.64,.93,.004)
 for(let i=0;i<8;i++)box(machine,'#a59161',.21+i*.049,.122,-.137,.005,.003,i%2?.04:.071)
 for(let i=0;i<4;i++)box(machine,'#968472',.34+i*.037,.429,.204,.014,.019,.003)
 cyl(machine,ink,.69,.471,.223,.041,.027).rotation.x=Math.PI/2
 cyl(machine,gold,.69,.471,.24,.03,.014).rotation.x=Math.PI/2
 box(machine,cream,.437,.595,.014,.302,.028,.041)
 for(let x of [.293,.575])box(machine,cream,x,.565,.014,.026,.075,.041)
 let cashierBoy=person(0),buyer=cashierBoy.root,buyerId=0
 buyer.position.set(-.69,0,-4.36);buyer.visible=false
 const gift=folded(counter,-.66,.156,-.27,0);gift.visible=false
 // Local +Z faces the aisle. Keep the animation pivots distinct on the two machines.
 needle.name='needle';wheel.name='flywheel'
 const studio=machine.clone(true)
 studio.position.set(4.87,.967,3.32);studio.rotation.y=-pi/2;scene.add(studio)
 const studioNeedle=studio.getObjectByName('needle'),studioWheel=studio.getObjectByName('flywheel')
 box(studio,wood,0,-.056,0,2.32,.11,1.02)
 box(studio,sage,0,-.47,.415,2.24,.77,.087)
 for(let a of [-1,1]){
 box(studio,wood,1.06*a,-.48,0,.13,.96,.89)
 box(studio,gold,1.034*a,-.47,.465,.022,.75,.014)
 box(studio,gold,0,-.47+.34*a,.465,2.08,.018,.014)
 }
 label(studio,'F L E U R    /    原 创',0,-.43,.465,1.38,.24)
 box(studio,wood,0,1.22,-.437,1.94,.369,.063)
 label(studio,'原 创 设 计 台',0,1.22,-.396,1.89,.32,sage)
 for(let i=0;i<6;i++){
 const fabric=['#cc7259','#e3b981',cream,'#718a77','#365574','#72455d'][i]
 cyl(studio,fabric,-1+i*.134,.255,-.328,.061,.5+i*.026)
 cyl(studio,cream,-1+i*.134,.509+i*.013,-.328,.031,.012)
 box(studio,fabric,.96,.026+i*.049,-.06,.25,.047,.49)
 }
 const sample=group(studio,-.6,.85,.08)
 cyl(sample,gold,0,-.44,-.18,.016,.85)
 cyl(sample,gold,0,-.823,-.18,.156,.033)
 garment(sample,2,'#aa513c',0,{pattern:1,trim:2,length:1,sleeve:1}).scale.setScalar(.68)
 const machineTray=folded(machine,-.51,0,.056,1);machineTray.visible=false

 // Upgrade BOTH sewing machines (改衣台 & 原创设计台) + 原创设计台 desk with sculpted Blender 4.2.3 GLBs!
 const keepOnMachine=new Set([needle,wheel])
 const keepOnStudio=new Set([studioNeedle,studioWheel,sample])
 loadGLB(new URL('./models/prop_sewing_machine.glb?v=9',import.meta.url).href).then(tpl=>{
  for(const [host,keepSet,wNode] of [[machine,keepOnMachine,wheel],[studio,keepOnStudio,studioWheel]]){
   for(const ch of [...host.children]){
    if(keepSet.has(ch)||ch===machineTray)continue
    if(host===studio&&(ch.position.y<-0.02||ch.position.y>0.9||ch.position.x<-0.35||ch.position.x>0.85))continue
    ch.visible=false
   }
   if(wNode)wNode.traverse(o=>{if(o.isMesh)o.visible=false})
   const gm=clonePropGLB(tpl)
   if(host===machine)gm.position.x=-.08
   host.add(gm)
  }
 }).catch(e=>console.warn('GLB sewing machine fallback:',e))
 loadGLB(new URL('./models/prop_design_bench.glb?v=12',import.meta.url).href).then(tpl=>{
  for(const ch of [...studio.children]){
   if(keepOnStudio.has(ch))continue
   // Keep only the readable overhead '原创设计台' signboard label + our newly mounted GLB sewing machine!
   if(ch.isMesh&&ch.geometry?.type==='PlaneGeometry'&&ch.position.y>0.9)continue
   if(ch.children?.some(o=>o.name?.startsWith('Machine_')))continue
   ch.visible=false
  }
  const db=clonePropGLB(tpl)
  studio.add(db)
 }).catch(e=>console.warn('GLB design bench fallback:',e))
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
 clearGrip();items=[];pins.replaceChildren();options.replaceChildren();grab=drag=null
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
 const cam=viewCam()
 let v=offset?obj.localToWorld(offset.clone()):pof(obj)
 v.y+=dy;v.project(cam)
 el.hidden=v.z>1||v.z< -1
 el.style.left=Math.max(63,Math.min(innerWidth-63,(1+v.x)*innerWidth/2))+'px'
 el.style.top=Math.max(54,Math.min(innerHeight-80,(1-v.y)*innerHeight/2))+'px'
 }
 function close(){
 terminal.hidden=true;paymentKey=null;table.children.forEach(o=>o.userData.dispose?.());serial++;reset();action='';busy=false;clear(table);document.body.classList.remove('working');hand.visible=false
 clearTimeout(assistTimer);assistTimer=0;assistMisses=0;assistUnlocked=false
 if(assistBtn){assistBtn.hidden=true;assistBtn.classList.remove('fadeIn')}
 stand.visible=true;buyer.visible=gift.visible=machineTray.visible=false
 needle.position.y=studioNeedle.position.y=.19;sample.visible=true;options.replaceChildren()
 if(client)client.arms.forEach(a=>a.rotation.x=0)
 }
 function point(e){
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},viewCam())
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
 let assistTimer=0,assistMisses=0,assistUnlocked=false
 const laser=group(root)
 const beamMat=new T.MeshBasicMaterial({color:0xff313e,transparent:true,opacity:.68,depthWrite:false})
 const beam=cyl(laser,beamMat,0,0,0,.003,1),line=box(laser,beamMat,0,0,0,.19,.007,.014)
 laser.visible=false
 function showAssistNow(){
  clearTimeout(assistTimer);assistTimer=0
  if(moveJob&&assistBtn){assistBtn.hidden=false;assistBtn.classList.add('fadeIn')}
 }
 function clearGrip(){
 if(moveJob?.restore)moveJob.restore()
 moveJob=second=drag=grab=null;laser.visible=false;aim.hidden=source.hidden=true
 clearTimeout(assistTimer);assistTimer=0;assistMisses=0
 if(assistBtn){assistBtn.hidden=true;assistBtn.classList.remove('fadeIn')}
 canvas.style.cursor='';spin=0
 }
 function screen(v){
 const q=root.localToWorld(v.clone()).project(viewCam())
 return {x:(q.x+1)*innerWidth/2,y:(1-q.y)*innerHeight/2}
 }
 function mark(el,v){const {x,y}=screen(v);el.style.left=x+'px';el.style.top=y+'px';el.hidden=root.localToWorld(v.clone()).project(viewCam()).z>1}
 function carry(obj,from,to,hint,commit,opts={}){
 cue(hint)
 const saved=obj.position.clone(),angles=obj.rotation.clone()
 moveJob={obj,from,to,commit,opts,saved,angles}
 source.classList.remove('hidden');aim.classList.remove('hit')
 if(assistBtn){
  clearTimeout(assistTimer);assistTimer=0;assistMisses=0
  assistBtn.textContent=opts.scan?'辅助扫码':'辅助完成本步'
  if(assistUnlocked){
   assistBtn.hidden=false
  }else{
   assistBtn.hidden=true
   assistBtn.classList.remove('fadeIn')
   assistTimer=setTimeout(showAssistNow,5200)
  }
 }
 canvas.style.cursor='grab'
 }
 if(assistBtn){
  assistBtn.onclick=()=>{
   if(busy||!moveJob)return
   assistUnlocked=true
   drag={id:0,moved:true,valid:true}
   finishGrip(true)
  }
 }
 const turn=document.createElement('div')
 turn.id='turnHint';div.append(turn)
 function drawGrip(t){
 turn.hidden=true
 if(action!=='扩建'&&(moveJob||items.length)&&!drag){
 const cam=viewCam()
 const v=moveJob?root.localToWorld(moveJob.from.clone()):pof(items[0].obj).add(pos(0,items[0].dy||0,0))
 cam.worldToLocal(v)
 const q=v.clone().applyMatrix4(cam.projectionMatrix)
 if(v.z>=0||Math.abs(q.x)>.96||Math.abs(q.y)>.93){
 turn.hidden=false
 turn.textContent='拖动空白处 · '+(v.z>=0||Math.abs(q.x)>.96?(v.x>0?'向右转 →':'← 向左转'):(v.y>0?'向上看 ↑':'向下看 ↓'))
 }
 }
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
 if(t-drag.since>240)finishGrip(true)
 }
 }
 }
 function down(e){
 if(busy)return false
 const j=moveJob
 if(!j){
 const thing=pick(e)
 if(thing){canvas.setPointerCapture(e.pointerId);drag={thing,x:e.clientX,y:e.clientY};return true}
 return false
 }
 canvas.setPointerCapture(e.pointerId)
 if(drag){
 if(e.pointerId!==drag.id)second={id:e.pointerId,angle:Math.atan2(e.clientY-drag.y,e.clientX-drag.x),start:spin}
 return true
 }
 point(e)
 const f=screen(j.from)
 const hit=ray.intersectObject(j.obj,true)[0]
 if(!hit&&Math.hypot(f.x-e.clientX,f.y-e.clientY)>52){const alt=pick(e);if(alt)invoke(alt);return !!alt}
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,valid:false,moved:false}
 canvas.style.cursor='grabbing'
 return true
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
 valid=Math.abs(end.x-to.x)<.115&&Math.abs(end.z-to.z)<.092&&Math.abs(Math.cos(spin))>.68
 laser.visible=true;beamMat.color.set(valid?0x54ffa3:0xff3244)
 if(!valid)drag.since=0
 }else{
 obj.rotation.copy(j.angles);obj.rotation.y+=spin
 const delta=v.clone().sub(from)
 if(opts.onMove)opts.onMove(delta,t,j)
 else obj.position.copy(j.saved).add(delta).addScaledVector(pos(0,1,0),sin(t*pi)*.065)
 valid=v.distanceTo(to)<(opts.radius||.215)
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
 if(changed){
  assistMisses++
  if(assistMisses>=2)showAssistNow()
  notify(j.opts.scan?'让激光停在条码上，直到变绿':'对准光圈，变绿后松开')
 }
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
 function locateStation(x,y,z,rot){
 root.position.set(x,y,z);root.rotation.y=rot;root.updateMatrixWorld()

 }
 const returnCart=group(scene,2.22,0,-3.155)
 const returnsPile=group(returnCart)
 const rail=group(returnCart)
 // Parisian boutique valet trolley: brushed brass legs, rubber swivel casters with brass forks, beveled walnut top & brass gallery rim
 const legGeo=new T.CylinderGeometry(.014,.014,.68,12),forkGeo=new T.CylinderGeometry(.021,.018,.024,10)
 const wheelGeo=new T.CylinderGeometry(.040,.040,.028,14),hubGeo=new T.CylinderGeometry(.016,.016,.032,10)
 for(let x of [-.39,.39])for(let z of [-.21,.21]){
  meshWith(returnCart,legGeo,brassMat,x,.40,z)
  meshWith(returnCart,forkGeo,brassMat,x,.085,z)
  const wheelM=meshWith(returnCart,wheelGeo,rubberMat,x,.042,z)
  wheelM.rotation.z=pi/2
  const hub=meshWith(returnCart,hubGeo,brassMat,x,.042,z)
  hub.rotation.z=pi/2
 }
 meshWith(returnCart,beveledBoxGeo(.90,.52,.056,.024,.008),walnutMat,0,.718,0).rotation.x=pi/2
 // Raised brushed-brass gallery rails around the valet tray
 const railLongGeo=new T.CylinderGeometry(.0075,.0075,.86,10),railShortGeo=new T.CylinderGeometry(.0075,.0075,.49,10),railPostGeo=new T.CylinderGeometry(.0075,.0075,.036,10)
 for(const sz of [-.246,.246])meshWith(returnCart,railLongGeo,brassMat,0,.774,sz).rotation.z=pi/2
 for(const sx of [-.43,.43])meshWith(returnCart,railShortGeo,brassMat,sx,.774,0).rotation.x=pi/2
 for(const sx of [-.43,.43])for(const sz of [-.246,.246])meshWith(returnCart,railPostGeo,brassMat,sx,.758,sz)
 // Front sage-green linen modesty panel with brass frame & boutique plaque
 box(returnCart,sage,0,.46,.218,.82,.38,.044)
 meshWith(returnCart,new T.BoxGeometry(.63,.154,.008),brassMat,0,.47,.244)
 meshWith(returnCart,beveledBoxGeo(.80,.42,.026,.016,.005),walnutMat,0,.26,0).rotation.x=pi/2
 label(returnCart,'试 衣 回 收',0,.47,.252,.60,.13,'#1a473e','#ffebb5')
 // Brushed brass garment return rail with finial balls & 2 sculpted walnut-brass hangers ready on the bar
 const railPoleGeo=new T.CylinderGeometry(.013,.014,.66,12),finialGeo=new T.SphereGeometry(.021,10,8)
 for(let a of [.06,.40]){
  meshWith(rail,railPoleGeo,brassMat,a,1.08,-.09)
  meshWith(rail,finialGeo,brassMat,a,1.41,-.09)
 }
 const railBar=meshWith(rail,new T.CylinderGeometry(.013,.013,.38,12),brassMat,.23,1.405,-.09)
 railBar.rotation.z=pi/2
 mountHanger(rail,.13,1.35,-.09,pi/2,.74)
 mountHanger(rail,.33,1.35,-.09,pi/2,.74)
 batch?.(returnCart,true)
 let hanging=garment(rail,0,'#d08c69',1.27)
 hanging.position.x=.23;hanging.position.z=-.09;hanging.scale.setScalar(.52);hanging.visible=false
 let pileKey='',hangerUntil=0
 function refreshPile(s){
 const left=Object.entries(s.trials).filter(([,q])=>q.state==='left')
 const key=JSON.stringify(left)
 if(pileKey===key)return
 pileKey=key
 clear(returnsPile)
 left.slice(0,3).reverse().forEach(([,q],n)=>{
 const spec=s.designs[q.i]
 folded(returnsPile,-.19,.76+n*.105,0,spec?.kind??q.i,spec)
 })
 if(left.length)label(returnsPile,'待整理 × '+left.length,.23,1.53,-.09,.50,.13,'#6b3c22','#ffe9b5')
 }
 function sortReturns(){
 const entry=Object.entries(data.shop.trials).find(([,q])=>q.state==='left')
 if(!entry){close();notify('试衣间已整理干净');return}
 const [id,q]=entry,spec=data.shop.designs[q.i]
 const piece=folded(table,-.19,.755,0,spec?.kind??q.i,spec)
 carry(piece,pos(-.19,.85,0),pos(.23,1.38,-.09),'收起试穿衣物 · 拖到右侧金色挂杆',async()=>{
 if(await submit('整理',{id:Number(id),i:q.i,gesture:'sort'})){
 window.sfx?.play('hang')
 rail.remove(hanging)
 hanging=garment(rail,spec?.kind??q.i,spec?.color||shadeColors[q.i],1.33,spec)
 hanging.position.x=.23;hanging.position.z=-.09;hanging.scale.setScalar(.51)
 hangerUntil=performance.now()+950;close()
 }
 },{radius:.21})
 }
 const leaving=[]
 function waveGoodbye(w,s){
 const bag=w.bag
 bag.visible=true
 const path=[pos(-5.1,0,-4.4),pos(-5.1,0,-3),pos(-4.93,0,-2.58),...route(-4.93,-2.58,.12,s.expanded?10.6:7.6)]
 leaving.push({w,path,wait:.52})
 }
 function update(d){
 const returning=client&&room===d.room&&data.shop.day===d.shop.day&&d.shop.cut>data.shop.cut
 if(client&&(room!==d.room||data.shop.day!==d.shop.day)){
 for(const e of leaving)scene.remove(e.w.root)
 leaving.length=0
 }

 if(action&&(d.shop.closed||room!==d.room||data?.work?.id!==d.work?.id||data?.shop.day!==d.shop.day))close()
 data=d;refreshPile(d.shop);stateStamp=performance.now();room=d.room
 const key=room+':'+d.shop.day+':'+d.shop.cut+':'+d.shop.setup
 if(clientDay!==key){
 if(returning)waveGoodbye(client,d.shop)
 else if(client)scene.remove(client.root)
 clientDay=key;client=person(2+d.shop.cut);client.root.scale.setScalar(1.02)
 client.root.position.set(.3,0,d.shop.expanded?7.4:4.4)
 walking=route(client.root.position.x,client.root.position.z,-4.95,-2.55)
 walking.push(pos(-5.13,0,-3.03),pos(-5.12,0,-4.42),pos(-4.38,0,-4.45))
 if(d.now>=d.shop.clientAt){client.root.position.copy(walking.at(-1));walking=[]}
 }
 }
 function frame(t,dt){
 if(!data)return
 motions=motions.filter(fn=>fn(t))
 for(let j=leaving.length-1;j>=0;j--){
 const e=leaving[j],p=e.w.root.position,before=p.clone()
 e.wait-=dt
 if(e.wait>0){e.w.head.rotation.x=.19*sin(e.wait*6);continue}
 walk(p,e.path,dt*1.52)
 avatar(e.w,p.distanceTo(before),dt,Math.atan2(p.x-before.x,p.z-before.z))
 e.w.arms[1].rotation.x=-.27
 if(!e.path.length){scene.remove(e.w.root);clear(e.w.root);leaving.splice(j,1)}
 }
 const s=data.shop,r=s.repair,p=client.root.position
 const old=p.clone(),remaining=s.clientAt-now()
 if(walking.length){
 let len=walking.reduce((sum,q,i)=>sum+q.distanceTo(walking[i-1]||p),0)
 walk(p,walking,Math.min(len,len*dt/Math.max(.05,remaining)))
 }
 let dist=p.distanceTo(old)
 avatar(client,dist,dt,dist?Math.atan2(p.x-old.x,p.z-old.z):.29)
 client.root.visible=s.setup&&!s.closed
 returnsPile.visible=action!=='整理'
 hanging.visible=t<hangerUntil
 if(hanging.visible)hanging.rotation.z=.126*sin((hangerUntil-t)*.011)*(hangerUntil-t)/950
 machineTray.visible=s.setup&&!s.closed&&!action&&!walking.length
 speech.hidden=!!(!action&&Math.hypot(player.x+3.65,player.z+2.5)>2.6||!s.setup||s.closed||walking.length||action&&action!=='裁剪')
 hand.visible=!!grab
 if(grab)hand.position.copy(grab.obj.position).add(grab.obj.name==='scanner'?pos(0,.117,0):pos(.164,.027,.094))
 if(!speech.hidden){
 const ch1A=s.ch1?.choice==='a'&&s.ch1?.result==='pending'&&s.day===s.ch1.promiseDay
 speech.textContent=r?.stage==='裁剪'?now()<r.ready?'谢谢，我在这儿等。':'改好了吗？':action==='裁剪'||Math.hypot(player.x+3.65,player.z+2.5)<2?(ch1A?'林婉清：「昨天那件桃花短衫，请再帮我收半寸腰线（改腰围），今晚画廊酒会正好穿。」':requests[(s.day+s.cut)%4]):(ch1A?'林婉清来找您收腰啦…':'想改件衣服…')
 project(client.root,speech,1.87)
 }
 if(!action)return
 drawGrip(t)
 if(action==='裁剪'&&phase==='waiting'&&!walking.length)repair()
 if(action==='收银'&&phase==='waitingNext'&&!data.shop.closed&&data.guest.ok&&data.shop.arrivals[data.guest.n]+24<=now()){phase='';checkout()}
 if(action==='裁剪'&&phase==='receive'){
 client.arms[1].rotation.x=-1.08+.048*sin(t*.004)
 client.elbows[1].rotation.x=-.36
 client.head.rotation.x=.1+.045*sin(t*.003)
 }
 if(action==='收银'){
 avatar(cashierBoy,0,dt,.12)
 cashierBoy.arms[1].rotation.x=-1.08+.05*sin(t*.004)
 cashierBoy.head.rotation.y=.19+.08*sin(t*.002)
 cashierBoy.head.rotation.x=.1+.04*sin(t*.003)
 }
 for(let item of items)if(item.el)project(item.obj,item.el,item.dy,item.offset)
 }
 async function operateMachine(fabric,ms){
 const needlePart=action==='设计'?studioNeedle:needle,drive=action==='设计'?studioWheel:wheel
 const initial=fabric.position.clone()
 await animate(ms,a=>{
 needlePart.position.y=.19+.038*sin(a*142);drive.rotation.x=a*48
 fabric.position.z=initial.z+.13*a
 fabric.position.x=initial.x+.019*sin(a*19)
 })
 needlePart.position.y=.19
 }
 function repair(){
 clear(table)
 const s=data.shop,r=s.repair
 if(walking.length||now()<s.clientAt){phase='waiting';cue('客人正在走向改衣台，请稍候');return}
 const ch1A=s.ch1?.choice==='a'&&s.ch1?.result==='pending'&&s.day===s.ch1.promiseDay
 const needKind=ch1A?1:(s.day+s.cut)%4
 phase=r?.stage||'receive'
 let piece=folded(table,-.28,.012,.14,ch1A?0:1)
 if(phase==='receive'||phase==='place'){
 carry(piece,pos(-.28,.115,.14),pos(.06,.191,.104),ch1A?'接过林婉清的桃花短衫 · 拖至缝纫机压脚（收腰暗针）':'接过客人的衣服 · 拖至缝纫机压脚',async()=>{
 if(phase==='receive'&&!await submit('receive'))return
 if(await submit('place'))repair()
 })

 }else if(phase==='stitch'){
 piece.position.set(.055,.13,.114)
 cue(ch1A?'林婉清需要「改腰围」收半寸暗针 · 请选择对应工序':'根据客人的要求选择工序')
 choose(types,async i=>{
 if(i!==needKind){notify((ch1A?'林婉清':'客人')+'想要的是「'+types[needKind]+'」');return}
 if(await submit('stitch',{kind:i}))repair()
 })
 }else{
 piece.position.set(.055,.13,.114)
 cue((ch1A?'正在为林婉清':'正在')+types[needKind]+' · 机缝中')
 let key=serial
 ;(async()=>{
 window.sfx?.play('sew')
 await operateMachine(piece,Math.max(50,(r.ready-now())*1000+150))
 if(serial!==key)return
 await fly(piece,pos(-.23,.026,.2))
 if(serial!==key)return
 carry(piece,pos(-.23,.113,.2),pos(-.605,.254,-.31),ch1A?'把收好腰线的桃花短衫递还给林婉清':'把改好的衣物递还给客人',async()=>{
 if(await submit('裁剪')){window.sfx?.play('cash');close()}
 })

 })()
 }
 }
 const sin=Math.sin
 function checkout(){
 clear(table);items.length=0;pins.replaceChildren();options.replaceChildren()
 const s=data.shop,g=data.guest,k=g.i
 if(!g.ok||s.arrivals[g.n]+24>now()){
 phase='waitingNext'
 stand.visible=true;buyer.visible=false
 const pending=Object.values(s.trials).some(t=>t.i===k&&!t.leave&&['trying','returning'].includes(t.state))
 cue(g.ok?'等待下一位顾客':s.shelf[k]?'超出顾客预算 · 离开工位后调整售价':pending?'顾客正在试穿 · 归还后自动继续收银':'架上缺货 · 请整理试衣间或补货')
 return
 }
 window.beginCheckout()
 phase='serving'
 if(buyerId!==g.n){
 scene.remove(buyer);clear(buyer);buyerId=g.n
 cashierBoy=person(g.n);buyer=cashierBoy.root;buyer.position.set(-.69,0,-4.36)
 }
 stand.visible=false;buyer.visible=true
 const multi=g.basket.length>1
 const bundle=multi?group(table,-.625,.136,-.232):null
 const pieces=g.basket.map((id,n)=>{
 const o=multi
  ?folded(bundle,0,n*.105,0,s.designs[id]?.kind??id,s.designs[id])
  :folded(table,-.625,.136+n*.111,-.232,s.designs[id]?.kind??id,s.designs[id])
 if(!multi||n===g.basket.length-1)barcode(o)
 return o
 })
 const scanner=gun(table,.23,.11),paper=bag(table,.68,.015)
 scanner.name='scanner';scanner.rotation.y=-.32
 // Keep walnut & brass charging dock resting on counter while player lifts wireless scanner
 const dockHost=group(table,.23,.06,.11);dockHost.rotation.y=-.32
 const mountDock=tpl=>{if(!tpl||!dockHost.parent)return;const dMesh=clonePropGLB(tpl);dMesh.traverse(o=>{if(o.isMesh&&o.name!=='Scanner_WalnutDock')o.visible=false});dMesh.scale.setScalar(1.04);dMesh.position.set(0,.002,-.045);const collar=new T.Mesh(new T.TorusGeometry(.044,.005,10,26),brassMat);collar.rotation.x=pi/2;collar.position.set(0,.021,.015);dMesh.add(collar);dockHost.add(dMesh)}
 if(scannerTpl)mountDock(scannerTpl);else scannerReady.then(mountDock)
 shade(table,-.28,.17,.76,.51,.003)
 let ticket=s.ticket?.n===g.n?s.ticket:null
 const stackX=-.245
 function next(slot){
 const id=g.basket[slot],item=multi?bundle:pieces[slot]
 const batchMode=multi&&slot===0
 const progress=batchMode?('共 '+pieces.length+' 件　'+window.itemName(id)+(pieces.length>1?' 等':'')):((slot+1)+' / '+pieces.length+'　'+window.itemName(id))
 const total=ticket?'　已扫 ¥'+ticket.value:''
 const startPos=batchMode?pos(-.625,.221,-.232):pos(-.625,item.position.y+.085,-.232)
 carry(item,startPos,pos(-.32,.095,.19),progress+(batchMode?' · 整叠拖到柜台光圈':' · 拖到柜台光圈')+total,async()=>{
 item.rotation.set(0,0,0);await fly(item,pos(-.32,.014,.19),175,.03)
 const tagY=batchMode?(.148+(pieces.length-1)*.105):.148
 const tag=pos(-.233,tagY,.24)
 carry(scanner,pos(.23,.273,.11),tag,progress+(batchMode?' · 扫一次完成整单计价':' · 扫码枪对准条码，停到变绿')+total,async()=>{
 if(!await submit('scan',{gesture:'barcode',slot,sku:id,token:ticket?.token,...(batchMode?{batch:true}:{})}))return
 window.sfx?.play('scan')
 ticket=data.shop.ticket
 scanner.rotation.set(0,-.32,0)
 const expectScanned=batchMode?pieces.length:(slot+1)
 if(!ticket||ticket.n!==g.n||ticket.scanned!==expectScanned){close();return}
 const key=serial
 await Promise.all([fly(scanner,pos(.23,.06,.11),220,.05),fly(item,pos(.045,.014+(batchMode?0:slot*.11),-.26),255,.04)])
 if(serial!==key)return
 if(expectScanned<pieces.length)return next(expectScanned)
 finishScanning()
 },{scan:true})
 })
 }
 function finishScanning(){
  if(ticket.paid)return bagItems({method:ticket.method,amount:ticket.value,change:ticket.method==='cash'?Math.round((ticket.tender-ticket.value)*10)/10:0})
  payment(ticket,k,async proof=>{
   if(data.purchasing&&!await submit('pay',{token:ticket.token,...proof}))return
   bagItems(proof)
  })
 }
 function bagItems(proof){
 if(multi){
  bundle.position.set(stackX,.014,.18)
  bundle.rotation.set(0,0,0);bundle.scale.set(1,1,.76)
 }else{
  pieces.forEach((o,n)=>{
  o.position.set(stackX-.11*n,.014+(pieces.length-n-1)*.105,.18-.052*n)
  o.rotation.set(0,0,0);o.scale.z=.76
  })
 }
 function pack(n){
 const batchPack=multi&&n===0
 const obj=batchPack?bundle:pieces[n],sku=g.basket[n]
 const start=obj.position.clone().add(pos(0,.092,0))
 carry(obj,start,pos(.68,.455,.015),batchPack?('整叠装袋 共 '+pieces.length+' 件 · 放进纸袋'):('装袋 '+(n+1)+' / '+pieces.length+'　'+window.itemName(sku)+' · 放进纸袋'),async()=>{
 const key=serial
 obj.rotation.set(0,0,0);obj.scale.z=.53
 await fly(obj,pos(.68,.51,.015),145,.05)
 if(key!==serial||!await submit('pack',{token:ticket.token,...proof,slot:n,sku,gesture:'insert',...(batchPack?{batch:true}:{})}))return
 window.sfx?.play('bag')
 await fly(obj,pos(.68,.045+(batchPack?0:n*.091),.015),200,0)
 if(key!==serial)return
 paper.attach(obj)
 if(!batchPack&&n+1<pieces.length)return pack(n+1)
 deliver()
 },{radius:.19})
 }
 function deliver(){
 carry(paper,pos(.68,.243,.015),pos(-.635,.351,-.252),'已装 '+pieces.length+' 件 · 递给客人',async()=>{
 const key=serial
 if(await submit('收银',{gesture:'bag',token:ticket.token,...proof})){
 window.sfx?.play('cash')
 if(key!==serial||action!=='收银')return
 if(typeof coach!=='undefined'&&coach?.step===3){cue('首单成交！离开工位后可以自由探索，或去电脑补货。');return}
 // The server receipt remains visible while the next customer approaches.
 await sleep(260)
 if(key===serial&&action==='收银')checkout()
 }
 },{radius:.205})
 }
 if(multi&&ticket.packed>=pieces.length){
  bundle.scale.z=.53;bundle.position.set(.68,.045,.015);paper.attach(bundle)
 }else if(!multi){
  for(let n=0;n<ticket.packed;n++){
   pieces[n].scale.z=.53
   pieces[n].position.set(.68,.045+n*.091,.015)
   paper.attach(pieces[n])
  }
 }
 if(ticket.packed===pieces.length)deliver()
 else pack(ticket.packed)
 }
 const scanned=ticket?.scanned||0
 if(multi&&scanned>=pieces.length)bundle.position.set(.045,.014,-.26)
 else if(!multi)for(let n=0;n<scanned;n++)pieces[n].position.set(.045,.014+n*.11,-.26)
 if(scanned===pieces.length)finishScanning()
 else next(scanned)
 }

 // Game tender only. The phone graphic carries no account or payment data.
 const terminal=document.createElement('section')
 terminal.id='terminal';terminal.hidden=true;div.append(terminal)
 let paymentKey=null
 function payment(t,k,done){
 document.querySelector('#toast').textContent=''
 cue('共 '+(t.lines.length+(t.addOn?1:0))+' 件'+(t.addOn?' · 含已递出商品 ¥'+t.addOn:'')+' · 合计 ¥'+t.value.toFixed(2))
 const cash=t.method==='cash',qr=t.method==='qr',change=cash?Math.round((t.tender-t.value)*10)/10:0
 const title=cash?'现金找零':qr?'扫码收款':'信用卡 · POS'
 const amount=cash?change:t.value
 const device=group(table,-.48,.28,-.04)
 device.rotation.x=-.46
 // Chamfered obsidian & brushed-brass payment stand / card (replaces sharp flat box)
 if(qr){
  meshWith(device,beveledBoxGeo(.218,.382,.024,.022,.005),obsidianMat,0,0,0)
  meshWith(device,new T.BoxGeometry(.222,.386,.010),brassMat,0,0,-.006)
  meshWith(device,new T.BoxGeometry(.196,.344,.004),screenGlassMat,0,-.006,.011)
  // Walnut easel foot under QR plaque
  const foot=meshWith(device,beveledBoxGeo(.14,.055,.046,.010,.004),walnutMat,0,-.195,-.024)
  foot.rotation.x=.46
  label(device,'付款码',0,.136,.015,.185,.048,'#163a35','#f6ebd4')
 }else if(cash){
  meshWith(device,beveledBoxGeo(.215,.142,.018,.012,.004),new T.MeshStandardMaterial({color:'#9e3f3b',roughness:.58,metalness:.06}),0,0,0)
  meshWith(device,new T.BoxGeometry(.196,.122,.004),brassMat,0,0,.008)
  label(device,'¥'+t.tender,0,0,.013,.182,.055,'#9e3f3b','#fff5e0')
 }else{
  // Boutique black & brass VIP card resting on contactless reader
  meshWith(device,beveledBoxGeo(.196,.126,.010,.014,.003),obsidianMat,0,0,0)
  meshWith(device,new T.BoxGeometry(.032,.024,.003),brassMat,-.055,.008,.006)
  label(device,'F L E U R · VIP',0,-.028,.007,.168,.038,'#1d2326','#e7cc8c')
 }
 terminal.hidden=false
 terminal.className=cash?'cashDrawer':''
 terminal.innerHTML='<header><b>人靠衣装</b><span>'+title+'</span></header><canvas hidden width="100" height="100"></canvas>'+
 '<div class="display"><small>'+(cash?'应收 ¥'+t.value+'　已收 ¥'+t.tender:'请输入收款金额')+'</small>'+
 '<strong>'+(cash?'应找':'应收')+'　¥'+amount.toFixed(2)+'</strong></div>'+
 (cash?'<div class="notes"></div><div class="row"><output></output><button id="undo">撤回</button></div>':'<input type="text" inputmode="decimal" autocomplete="off" maxlength="7" aria-label="收款金额" placeholder="¥ 0.00">')+
 '<button class="gold">'+(cash?'交付找零':'确认收款')+'</button>'
 if(!qr&&!cash){
  const posUnit=group(table,.21,.10,.24)
  // Chamfered obsidian POS terminal with brushed-brass card-slot trim, thermal paper lip & tactile sculpted keypad
  const bodyGeo=beveledBoxGeo(.242,.314,.132,.024,.008)
  meshWith(posUnit,bodyGeo,obsidianMat,0,.01,0).rotation.x=pi/2
  meshWith(posUnit,new T.BoxGeometry(.248,.014,.308),brassMat,0,.066,0)
  meshWith(posUnit,new T.BoxGeometry(.192,.008,.108),screenGlassMat,0,.076,-.082)
  meshWith(posUnit,new T.BoxGeometry(.148,.022,.026),tagPaperMat,0,.082,-.144)
  label(posUnit,'¥ '+t.value,0,.083,-.082,.178,.072,'#163a35','#f7ecd3').rotation.x=-pi/2
  const keyGeo=beveledBoxGeo(.044,.026,.014,.005,.0025)
  for(let i=0;i<12;i++){
   const kMat=i===11?brassMat:i===9?new T.MeshStandardMaterial({color:'#9e3f3b',roughness:.45}):tagPaperMat
   const kM=meshWith(posUnit,keyGeo,kMat,(i%3-1)*.058,.079,.008+Math.floor(i/3)*.038)
   kM.rotation.x=pi/2
  }
  device.position.set(.21,.166,.078)
 }
 if(qr){
 const c=terminal.querySelector('canvas'),ctx=c.getContext('2d')
 ctx.fillStyle='white';ctx.fillRect(0,0,100,100);ctx.fillStyle='#173632'
 for(let i=0;i<21;i++)for(let j=0;j<21;j++){
 let x=i>13?20-i:i,y=j>13?20-j:j
 if((x<7&&y<7&&(i<7||j<7))?[0,2,3].includes(Math.min(x,y,6-x,6-y)):(i*j+i*3+j+t.n)%7<3)ctx.fillRect(8+4*i,8+4*j,4,4)
 }
 const tile=box(device,white,0,-.015,.017,.19,.19,.004)
 tile.material=new T.MeshBasicMaterial({map:new T.CanvasTexture(c)})
 device.userData.dispose=()=>{tile.material.map.dispose();tile.material.dispose()}
 }
 terminal.querySelector('.display').title=t.lines.map(([id,p])=>window.itemName(id)+' ¥'+p).join(' / ')
 const field=terminal.querySelector('input'),ok=terminal.querySelector('.gold')
 const picked=[]
 let paid=0
 function display(){
 const left=Math.round(amount*10)-paid
 terminal.querySelector('output').textContent='已取 ¥'+(paid/10).toFixed(2)+(left?'　'+(left>0?'还差':'多取')+' ¥'+Math.abs(left)/10:'　✓ 正确')
 terminal.querySelector('#undo').disabled=!picked.length
 ok.disabled=!!left
 for(const b of terminal.querySelectorAll('.notes button')){
 const n=picked.filter(v=>v===+b.value).length
 b.querySelector('i').textContent=n?'×'+n:''
 }
 }
 if(cash){
 for(const v of [100,50,20,10,5,1,.5,.1]){
 const b=document.createElement('button')
 b.value=Math.round(v*10);b.className=v<=1?'coin':'note'
 b.innerHTML='<span>¥'+v+'</span><i></i>';b.onclick=()=>{picked.push(+b.value);paid+=+b.value;display()}
 terminal.querySelector('.notes').append(b)
 }
 terminal.querySelector('#undo').onclick=()=>{paid-=picked.pop()||0;display()}
 display()
 }else{
 field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();ok.click()}}
 field.focus({preventScroll:true})
 }
 paymentKey=true
 ok.onclick=()=>{
 if(cash?paid!==Math.round(amount*10):!/^\d{1,3}(?:\.\d{1,2})?$/.test(field.value)||Number(field.value)!==amount){
 notify('请按显示屏金额输入');field?.select();return
 }
 terminal.hidden=true;paymentKey=null;device.userData.dispose?.();device.removeFromParent()
 done({method:t.method,amount:t.value,change})
 }
 }

 function design(){
 let k=0,spec,model=group(table,-.6,.88,.012)
 // Tiered walnut & brushed-brass Parisian atelier garment display stand + sculpted hanger
 meshWith(table,new T.CylinderGeometry(.172,.186,.024,28),walnutMat,-.6,.012,-.126)
 meshWith(table,new T.CylinderGeometry(.138,.148,.018,28),brassMat,-.6,.031,-.126)
 meshWith(table,new T.CylinderGeometry(.013,.015,.985,16),brassMat,-.6,.51,-.126)
 meshWith(table,new T.SphereGeometry(.024,14,12),brassMat,-.6,1.01,-.126)
 const armBar=meshWith(table,new T.CylinderGeometry(.012,.012,.19,14),brassMat,-.6,1.0,-.034)
 armBar.rotation.x=pi/2
 meshWith(table,new T.SphereGeometry(.018,12,10),brassMat,-.6,1.0,.058)
 mountHanger(table,-.6,.93,.02,0,.76)
 shade(table,-.6,-.126,.57,.46,.004)
 const swatches=['#ae4136','#1f5850','#cd8e46','#48567e','#a26c84','#eddbca']
 const render=()=>{
 clear(model)
 garment(model,k,spec.color,0,spec);model.scale.setScalar(.73)
 }
 function select(){
 spec=structuredClone(data.shop.designs[k]||{color:shadeColors[k],pattern:0,length:1,sleeve:1,trim:1,motif:''})
 spec.motif??=''
 render()
 }
 select()
 carry(model,pos(-.6,.62,.012),pos(.13,.185,.14),'线轴选色 · 将样衣拖入机台',make)
 // Turned walnut-flange atelier silk thread spools with brass center spindles (clickable color swatches)
 for(let i=0;i<6;i++){
  const sx=-.84+i*.138,sz=.365
  const spoolGroup=group(table,sx,0,sz)
  const threadMat=textile(swatches[i])
  const mat=threadMat?.isMaterial?threadMat:new T.MeshStandardMaterial({color:swatches[i],roughness:.76,metalness:.04})
  meshWith(spoolGroup,new T.CylinderGeometry(.054,.057,.018,22),walnutMat,0,.010,0)
  const core=meshWith(spoolGroup,new T.CylinderGeometry(.047,.047,.146,24),mat,0,.091,0)
  for(const ry of [.044,.076,.108,.138]){
   const rib=new T.Mesh(new T.TorusGeometry(.0472,.0028,8,24),mat)
   rib.rotation.x=pi/2;rib.position.y=ry;spoolGroup.add(rib)
  }
  meshWith(spoolGroup,new T.CylinderGeometry(.057,.054,.018,22),walnutMat,0,.172,0)
  meshWith(spoolGroup,new T.CylinderGeometry(.012,.012,.026,14),brassMat,0,.186,0)
  const el={obj:spoolGroup,fn:async()=>{spec.color=swatches[i];dye.value=spec.color;render()}}
  items.push(el)
 }
 const dye=document.createElement('input')
 dye.type='color';dye.value=spec.color;dye.title='选择布料颜色';dye.oninput=()=>{spec.color=dye.value;render()}
 options.append(dye)
 function option(text,fn){
 let el=document.createElement('button');el.textContent=text;el.onclick=()=>fn(el);options.append(el);return el
 }
 let type=option(names[k],el=>{k=(k+1)%6;select();spec.motif=paths.join('.');render();paint();el.textContent=names[k];dye.value=spec.color;refresh()})
 let fields=[['pattern',['素面','条纹','格纹','波点']],['sleeve',['无袖','短袖','长袖']],['length',['短款','标准衣长','长款']],['trim',['同色边','白边','金边']]]
 let controls=fields.map(([attr,names])=>option(names[spec[attr]],el=>{spec[attr]=(spec[attr]+1)%names.length;render();refresh()}))
 function refresh(){controls.forEach((el,i)=>{el.textContent=fields[i][1][spec[fields[i][0]]];el.disabled=i===1&&k===1})}
 const title=document.createElement('input')
 title.id='patternName';title.maxLength=12;title.placeholder='给新款命名';title.setAttribute('aria-label','原创款名')
 options.prepend(title)
 title.onkeydown=e=>e.stopPropagation()
 const panel=document.createElement('div');panel.id='inkStudio';panel.hidden=true;options.append(panel)
 panel.innerHTML='<div class="inkTop">手绘印花 <button type="button" aria-label="撤销笔画">↶</button><button type="button">清空</button><button type="button">完成</button></div><canvas width="768" height="768" id="motif"></canvas><div class="palette"></div>'
 const board=panel.querySelector('canvas'),swatch=panel.querySelector('.palette')
 let paths=[],tone=0,weight=1,activeStroke=null
 function paint(){
 const ctx=board.getContext('2d');ctx.clearRect(0,0,768,768);board.style.background=spec.color
 window.drawPrint(ctx,paths.join('.'),768)
 }
 function syncPrint(){
 spec.motif=paths.join('.');paint();render()
 }
 panel.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{if(i===0)paths.pop();if(i===1)paths=[];if(i===2)panel.hidden=true;syncPrint()})
 for(const [i,color] of window.inks.entries()){
 const b=document.createElement('button');b.style.background=color;b.title=['奶白','金线','绯红','松绿','墨黑'][i]
 b.classList.toggle('on',!i);b.onclick=()=>{tone=i;swatch.querySelector('.on')?.classList.remove('on');b.classList.add('on')};swatch.append(b)
 }
 const width=document.createElement('select')
 width.innerHTML='<option>细笔</option><option selected>中笔</option><option>粗笔</option>'
 width.onchange=()=>weight=width.selectedIndex;swatch.append(width)
 const hex=n=>Math.max(0,Math.min(255,Math.round(n*255))).toString(16).padStart(2,'0')
 function ink(e){
 const r=board.getBoundingClientRect(),v=hex((e.clientX-r.left)/r.width)+hex((e.clientY-r.top)/r.height)
 if(paths.join('.').length>2596)return
 const j=paths.length-1
 if(paths[j].endsWith(v))return
 paths[j]+=v;paint()
 }
 const bloom=document.createElement('button')
 bloom.textContent='✿';bloom.title='添加花形印章'
 bloom.onclick=()=>{
 let path=''+tone+weight
 for(let i=0;i<=125;i++){
 const a=i*2*pi/125,r=.27+.135*Math.cos(a*5)
 path+=hex(.5+r*Math.sin(a))+hex(.5-r*Math.cos(a))
 }
 if(paths.join('.').length+path.length>=2598)return notify('印花已满，先撤回一笔')
 paths.push(path);syncPrint()
 }
 panel.querySelector('.inkTop').prepend(bloom)
 board.onpointerdown=e=>{
 if(activeStroke!==null)return
 if(paths.join('.').length>2592)return notify('画布已满，可撤销上一笔')
 activeStroke=e.pointerId;board.setPointerCapture(activeStroke);paths.push(''+tone+weight);ink(e)
 }
 board.onpointermove=e=>{if(e.pointerId===activeStroke)ink(e)}
 board.onpointerup=board.onpointercancel=board.onlostpointercapture=e=>{if(e.pointerId===activeStroke){activeStroke=null;syncPrint()}}
 option('手绘印花',()=>{library.hidden=true;panel.hidden=!panel.hidden;paint()})
 const library=document.createElement('div');library.id='patterns';library.hidden=true;options.append(library)
 option('★ 版型册',()=>{
 panel.hidden=true;library.hidden=!library.hidden
 library.replaceChildren()
 if(data.shop.designs.length===6){library.textContent='确认上新后，版型会自动保存在这里。';return}
 for(let j=6;j<data.shop.designs.length;j++){
 const q=data.shop.designs[j],b=document.createElement('button')
 b.innerHTML=window.productIcon(q.kind,q.color)+'<span>'+window.itemName(j)+'<small>库存 '+data.shop.stock[j]+' · 复产 10 件</small></span>'
 b.onclick=()=>{
 if(busy)return
 k=q.kind;spec=structuredClone(q);render()
 cue('正在复产 · '+window.itemName(j))
 const key=serial
 make(j).catch(()=>{if(key===serial)close()})
 }
 library.append(b)
 }
 })
 refresh()
 async function make(repeat){
 const saved=Number.isInteger(repeat),name=title.value.trim()
 if(!saved&&name&&!/^[一-鿿A-Za-z0-9 ·_-]{1,12}$/.test(name)){notify('请使用中文、字母、数字或短横线');close();return}
 const key=serial
 cue(saved?'正在复产 · '+window.itemName(repeat):'正在缝制 · 自动送料')
 model.position.set(-.6,.88,.012);model.rotation.set(0,0,0);model.visible=false
 let cloth=folded(table,-.46,.042,.05,k,spec)
 await fly(cloth,pos(.15,.128,.063))
 if(key!==serial)return
 await operateMachine(cloth,2600)
 if(key!==serial)return
 cloth.visible=false;model.visible=true
 if(saved){if(await submit('reproduce',{i:repeat,gesture:'sew'}))close();return}
 cue('检查样衣 · '+(name||'原创 '+(data.shop.price.length-5)))
 pin(model,'确认上新 · 保存版型并生产 10 件',async()=>{if(await submit('design',{i:k,design:spec,name,gesture:'sew'}))close()},.075)
 }
 }

 function sidewalk(a){
 const item=group(table)
 if(a==='扩建'){
  // Architectural 3D cutaway blueprint preview: 12m x 3m glowing expansion bay (+60㎡) + advancing new storefront line
  const bayMat=new T.MeshBasicMaterial({color:'#1d6b7a',transparent:true,opacity:.36,depthWrite:false})
  const gridMat=new T.MeshBasicMaterial({color:'#e8f7f5',transparent:true,opacity:.68,depthWrite:false})
  const wallGhostMat=new T.MeshBasicMaterial({color:'#46d6c8',transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide})
  const beamGlowMat=new T.MeshBasicMaterial({color:'#ffd36e'})
  // Blueprint footprint slab (z = 0..3.0 in local space, right in front of storefront z = 5.0)
  const floorGrid=group(item,0,.045,0)
  meshWith(floorGrid,new T.BoxGeometry(11.8,.018,3.0),bayMat,0,0,1.5)
  for(let gx=-5.5;gx<=5.5;gx+=1.1)meshWith(floorGrid,new T.BoxGeometry(.024,.024,3.0),gridMat,gx,.01,1.5)
  for(let gz=0;gz<=3.01;gz+=.75)meshWith(floorGrid,new T.BoxGeometry(11.8,.024,.024),gridMat,0,.01,gz)
  // Old storefront baseline (z = 0.05) + glowing side wall guides
  meshWith(item,new T.BoxGeometry(11.8,.05,.07),cream,0,.06,.05)
  const leftSide=meshWith(item,new T.BoxGeometry(.08,2.6,.2),wallGhostMat,-5.88,1.3,.1)
  const rightSide=meshWith(item,new T.BoxGeometry(.08,2.6,.2),wallGhostMat,5.88,1.3,.1)
  const leftRail=meshWith(item,new T.BoxGeometry(.07,.06,.2),beamGlowMat,-5.88,.08,.1)
  const rightRail=meshWith(item,new T.BoxGeometry(.07,.06,.2),beamGlowMat,5.88,.08,.1)
  // Advancing new door-line ghost wall + brass corner pillars + floating architectural dimension board
  const newDoor=group(item,0,0,.35)
  meshWith(newDoor,new T.BoxGeometry(11.8,.07,.12),beamGlowMat,0,.08,0)
  meshWith(newDoor,new T.BoxGeometry(11.8,2.6,.04),wallGhostMat,0,1.35,0)
  meshWith(newDoor,new T.BoxGeometry(11.8,.07,.09),beamGlowMat,0,2.68,0)
  for(const sx of [-5.88,5.88])meshWith(newDoor,new T.CylinderGeometry(.065,.065,2.72,14),brassMat,sx,1.36,0)
  const banner=group(newDoor,0,2.2,.08)
  meshWith(banner,new T.BoxGeometry(3.8,.62,.06),new T.MeshStandardMaterial({color:'#163f36',roughness:.5}),0,0,0)
  meshWith(banner,new T.BoxGeometry(3.88,.68,.04),brassMat,0,0,-.02)
  label(banner,'扩建预览 · 96㎡ → 156㎡（纵深 +3.0m）',0,0,.04,3.68,.48,'#163f36','#ffe6a6')
  // Beveled walnut drafting table + brass tape measure centered in the new expansion bay
  const desk=group(item,0,.12,1.5)
  meshWith(desk,beveledBoxGeo(2.1,.92,.12,.03,.01),walnutMat,0,.08,0).rotation.x=pi/2
  const bpMat=new T.MeshStandardMaterial({color:'#1e4d5f',roughness:.72,metalness:.04})
  meshWith(desk,new T.BoxGeometry(1.76,.014,.74),bpMat,0,.15,0)
  for(let i=-6;i<=6;i++)box(desk,cream,i*.125,.16,0,.005,.004,.64)
  for(let j=-2;j<=2;j++)box(desk,cream,0,.16,j*.13,1.58,.004,.005)
  const tapeCase=meshWith(desk,new T.CylinderGeometry(.062,.062,.04,20),brassMat,-.78,.18,0)
  tapeCase.rotation.x=pi/2
  let tape=meshWith(desk,new T.BoxGeometry(.05,.008,.07),beamGlowMat,-.72,.178,0)
  const updateSpan=u=>{
   const zPos=.35+2.65*u
   newDoor.position.z=zPos
   for(const m of [leftSide,rightSide,leftRail,rightRail]){m.scale.z=Math.max(1,zPos/.2);m.position.z=zPos/2}
  }
  updateSpan(0)
  cue('3D 建筑透视预览 · 拖动空白处可旋转视角 · 点「拉出卷尺」放线至新门线（+60㎡，开业补贴 ¥200）')
  pin(desk,'第 1 步：拉出卷尺放线',async()=>{
   await animate(950,t=>{
    tape.scale.x=1+30*t;tape.position.x=-.72+.75*t
    updateSpan(t)
   })
   cue('新门线已放好（96㎡ → 156㎡ · 货架上限 +6 · 客流承载提升）· 点下方确认扩建')
   pin(newDoor,'第 2 步：确认扩建 −¥200',async()=>{if(await submit('expand',{gesture:'build'}))close()},.45)
  },.42)
 }else{
  // Beveled walnut A-frame sidewalk poster stand with brushed-brass corner brackets & megaphone
  meshWith(item,beveledBoxGeo(1.00,1.04,.064,.024,.008),walnutMat,0,.52,0)
  for(const sx of [-.47,.47])for(const sy of [.04,.99])meshWith(item,new T.BoxGeometry(.06,.06,.072),brassMat,sx,sy,0)
  label(item,'春 日 新 款',0,.73,.038,.90,.21,sage)
  label(item,'F L E U R',0,.37,.038,.89,.40,'#e8d5b3','#4a2d18')
  const horn=group(item,.62,.42,.2)
  meshWith(horn,new T.CylinderGeometry(.036,.038,.16,16),brassMat,0,0,0)
  meshWith(horn,new T.CylinderGeometry(.108,.040,.19,20),new T.MeshStandardMaterial({color:'#b95f3c',roughness:.38,metalness:.22}),0,.10,.08).rotation.x=pi/2
  item.scale.y=.15
  cue('在店门前拉起新款海报，吹响街头喇叭')
  pin(item,'展开海报并拿喇叭',async()=>{
   await animate(660,t=>{item.scale.y=.15+.85*t;horn.rotation.z=.22*Math.sin(t*18)})
   cue('举起喇叭向街上的客人吆喝宣传')
   pin(item,'喇叭吆喝迎客',async()=>{if(await submit('宣传'))close()},.55)
  },.25)
 }
 }
 function begin(a){
 close();action=a
 const title=({收银:'收银台',裁剪:'改衣台',设计:'原创设计'})[a]
 div.classList.toggle('sideDesk',!!title)
 document.querySelector('#deskTitle').textContent=title||''
 document.body.classList.add('working');document.querySelector('#toast').textContent=''
 phase='';root.visible=true
 if(a==='裁剪'){
 locateStation(-3.65,.967,-3.8,0)
 repair()
 }else if(a==='设计'){
 sample.visible=false
 locateStation(studio.position.x,studio.position.y,studio.position.z,studio.rotation.y)
 design()
 }else if(a==='整理'){
 locateStation(2.22,0,-3.155,0);sortReturns()
 }else if(a==='收银'){
 locateStation(0,1.08,-3.38,0)
 checkout()
 }else if(a==='扩建'){
 locateStation(0,0,5.0+(data.shop.expanded?3:0),0)
 sidewalk(a)
 }else{
 locateStation(0,0,4.48+(data.shop.expanded?3:0),pi)
 sidewalk(a)
 }
 }
 document.querySelector('#leaveDesk').onclick=close
 addEventListener('keydown',e=>{if(e.code==='Escape'&&action)close()})
 speech.onclick=()=>window.station('裁剪')
 function refreshAvatars(){
  if(cashierBoy&&!cashierBoy.isSkinned&&data){
   const pos=buyer.position.clone(),rot=buyer.rotation.clone(),vis=buyer.visible
   scene.remove(buyer);clear(buyer)
   cashierBoy=person(buyerId);buyer=cashierBoy.root
   buyer.position.copy(pos);buyer.rotation.copy(rot);buyer.visible=vis
  }
  if(client&&!client.isSkinned&&data){
   const pos=client.root.position.clone(),rot=client.root.rotation.clone(),vis=client.root.visible
   scene.remove(client.root);clear(client.root)
   client=person(2+data.shop.cut);client.root.scale.setScalar(1.02)
   client.root.position.copy(pos);client.root.rotation.copy(rot);client.root.visible=vis
  }
  for(const e of leaving){
   if(e.w&&!e.w.isSkinned){
    const pos=e.w.root.position.clone(),rot=e.w.root.rotation.clone(),vis=e.w.root.visible,bagVis=!!e.w.bag?.visible
    scene.remove(e.w.root);clear(e.w.root)
    e.w=person(2+(data?.shop?.cut||0));e.w.root.scale.setScalar(1.02)
    e.w.root.position.copy(pos);e.w.root.rotation.copy(rot);e.w.root.visible=vis
    if(e.w.bag)e.w.bag.visible=bagVis
   }
  }
  if(cashierBoy&&!cashierBoy.isSkinned){
   const pos=cashierBoy.root.position.clone(),rot=cashierBoy.root.rotation.clone(),vis=cashierBoy.root.visible
   const par=cashierBoy.root.parent||scene
   par.remove(cashierBoy.root);clear(cashierBoy.root)
   cashierBoy=person(buyerId||0);buyer=cashierBoy.root
   if(par!==scene)par.add(buyer)
   buyer.position.copy(pos);buyer.rotation.copy(rot);buyer.visible=vis
  }
 }
 return {begin,update,frame,refreshAvatars,cartHit:()=>!!ray.intersectObject(returnCart,true).length,departing:()=>leaving.map(e=>e.w.root.position.toArray()),studioHit:()=>!!ray.intersectObject(studio,true).length,engaged:()=>!!drag||busy||!!paymentKey,grip:()=>!!grab,down,move,up,close,active:()=>action,client:()=>client}
}
