import {compressWeave} from './cloth-bc1.js'
import {storeBatches} from './store-batches.js?v=m43r3'
import {loadGLB,cloneCharacterGLB,clonePropGLB,groundObject,initParisianPBR,guardRestoredContext} from './glb.js'
import {RealCharacterPipeline,classifyCharacterMaterial,disposeCharacterRig} from './char-asset-pipeline.js?v=m43r8'
import {SkinnedAvatarController,seatPose,restorePose,releaseSeatSurface,reach,grasp,separatePeople} from './char-anim.js'
import {buildParisianStudioEnv} from './materials-pbr.js'
import {sampleModel,setCatalogPBR} from './samples.js?v=m43r6'
import {createWorkshop} from './workshop.js?v=m43r8'
import * as T from './three.module.min.js'
const makeStudioEnv=buildParisianStudioEnv
const lowMemory=(navigator.deviceMemory||8)<=4||(!navigator.deviceMemory&&navigator.maxTouchPoints>0&&(navigator.hardwareConcurrency||8)<=4)
const canvas=document.querySelector('#world'), R=new T.WebGLRenderer({canvas,antialias:!lowMemory,powerPreference:lowMemory?'default':'high-performance'})
const useBC1=lowMemory&&R.extensions.has('WEBGL_compressed_texture_s3tc')&&R.extensions.has('WEBGL_compressed_texture_s3tc_srgb')
R.toneMapping=T.ACESFilmicToneMapping
R.toneMappingExposure=0.98
R.outputColorSpace=T.SRGBColorSpace
const pbrLib=initParisianPBR(R,{lowMemory})
setCatalogPBR(pbrLib)

// Non-blocking progressive preload of REAL external artist-authored GLB characters (Avaturn / AvatarSDK / RPM)
// + real studio optical motion capture clips (public/assets/animations/*.glb) + Plan E+B bisque porcelain preset!
const GLB_VER='34'
const charGLBs={},skinnedCharGLBs={},propGLBs={}
let upgradeReadyCB=null,upgradePropCB=null
const realCharPipe=new RealCharacterPipeline({textureLimit:lowMemory?384:0})
// Priority-ordered & deduplicated custom GLB roster (all 15 custom characters; share one GLB per character to cut public bandwidth by >50%)
const SKINNED_SPECS=[
 ['cust_woman_base','user_custom_01_lod1.glb'],
 ['hero_staff_female','user_custom_04_lod1.glb'],
 ['cust_man_mature','user_custom_07_lod1.glb'],
 ['hero_cust_qipao','user_custom_03_lod1.glb'],
 ['cust_man_base','user_custom_02_lod1.glb'],
 ['hero_staff_male','user_custom_05_lod1.glb'],
 ['hero_staff_stylist','staff_stylist_lod1.glb'],
 ['hero_staff_barista','staff_barista_lod1.glb'],
 ['hero_staff_promoter','staff_promoter_lod1.glb'],
 ['hero_staff_tailor','staff_tailor_lod1.glb'],
 ['cust_woman_qipao','cust_qipao_lady_lod1.glb'],
 ['cust_woman_mature','user_custom_06_lod1.glb'],
 ['cust_girl_base','kid_girl_lod1.glb'],
 ['cust_boy_base','kid_boy_lod1.glb'],
 ['cust_mystery_vip','cust_mystery_vip_lod1.glb'],
 ['hero_staff_female_lod1','user_custom_04_lod1.glb'],
 ['hero_staff_male_lod1','user_custom_05_lod1.glb'],
 ['hero_cust_qipao_lod1','user_custom_03_lod1.glb'],
 ['crowd_woman','user_custom_01_lod1.glb'],
 ['crowd_woman_vip','user_custom_03_lod1.glb'],
 ['crowd_woman_mature','user_custom_06_lod1.glb'],
 ['crowd_woman_qipao','cust_qipao_lady_lod1.glb'],
 ['crowd_man','user_custom_02_lod1.glb'],
 ['crowd_girl','kid_girl_lod1.glb'],
 ['crowd_boy','kid_boy_lod1.glb'],
 ['crowd_man_mature','user_custom_07_lod1.glb'],
]
// Deduplicate GLB downloads by filename so shared hero/crowd rigs only transfer once!
const rawCharFileCache=new Map()
const loadSharedCharGLB=fn=>{
 if(!rawCharFileCache.has(fn)){
  rawCharFileCache.set(fn,realCharPipe.loadRawGLB(new URL('./assets/characters/opt/'+fn+'?v=35',import.meta.url).href))
 }
 return rawCharFileCache.get(fn)
}
// Bind each file to all its roles as soon as its motions are ready.
const motionReady=Promise.allSettled([
 realCharPipe.registerSharedMotionPack(new URL('./assets/animations/idle.glb?v=sym2',import.meta.url).href,{idle:'*'}),
 realCharPipe.registerSharedMotionPack(new URL('./assets/animations/walk_female.glb?v=sym2',import.meta.url).href,{walk:'*',walk_female:'*'}),
 realCharPipe.registerSharedMotionPack(new URL('./assets/animations/walk_male.glb?v=sym2',import.meta.url).href,{walk_male:'*'}),
 realCharPipe.registerSharedMotionPack(new URL('./assets/animations/talk.glb?v=sym2',import.meta.url).href,{talk:'*',checkout:'*',hand_over:'*',fitting:'*'}),
 realCharPipe.registerSharedMotionPack(new URL('./assets/animations/browse.glb?v=sym2',import.meta.url).href,{browse:'*'}),
])
const files=[...new Set(SKINNED_SPECS.map(([,file])=>file))]
let upgradeFrame=0
async function loadCast(file){
  try{
   const model=await loadSharedCharGLB(file)
   await motionReady
   for(const [key,fn] of SKINNED_SPECS)if(fn===file)skinnedCharGLBs[key]=model
   if(!upgradeFrame)upgradeFrame=requestAnimationFrame(()=>{upgradeFrame=0;upgradeReadyCB?.()})
  }catch(e){console.warn('Character fallback',file,e)}
}
loadCast(files[0])
// Load core 1F storefront props immediately; stagger secondary props slightly so starter character GLBs aren't starved on slower links
const CORE_PROPS=['facade','counter','chandelier','rack','fitting_room','tailor_bench','mirror','mannequin','sofa','shoe_rack']
const EXTRA_PROPS=['jewelry_case','kiosk','tea_bar','island','streetlamp','bench','photo_wall','gacha','planter','bag_rack','pants_rack','grid_shelf','garment_cart','warehouse_rack','escalator','elevator']
const loadPropByKey=k=>loadGLB(new URL('./models/prop_'+k+'.glb?v='+GLB_VER,import.meta.url).href)
 .then(g=>{propGLBs[k]=g;upgradePropCB?.(k)})
 .catch(e=>console.warn('GLB boutique prop fallback:',k,e))
CORE_PROPS.forEach(loadPropByKey)
// Queue remaining cast with 2 or 3 workers + short main-thread yields; avatar swaps remain time-sliced per frame.
const shopReady=new Promise(resolve=>window.fullShopReady?resolve():addEventListener('shopready',resolve,{once:true}))
const castLoaded=shopReady.then(async()=>{
 const q=files.slice(1)
 async function castWorker(){
  while(q.length){
   await loadCast(q.shift())
   await new Promise(r=>setTimeout(r,20))
  }
 }
 await Promise.all(Array.from({length:lowMemory?2:3},castWorker))
})
// Do not queue every secondary fixture ahead of the visible cast on HTTP/1.1; yield between prop decodes to prevent stalls.
async function loadSecondaryProps(){
 const queue=EXTRA_PROPS.slice()
 async function worker(){
  while(queue.length){
   await loadPropByKey(queue.shift())
   await new Promise(r=>setTimeout(r,55))
  }
 }
 await Promise.all([worker(),worker()])
}
// Let visible characters finish first, but keep furniture progressing on a stalled link.
shopReady.then(()=>Promise.race([castLoaded,new Promise(resolve=>setTimeout(resolve,6500))])).then(loadSecondaryProps)
loadGLB(new URL('./models/scanner_wireless_brass.glb?v='+GLB_VER,import.meta.url).href)
 .then(g=>{propGLBs.scanner=g;upgradePropCB?.('counter')})
 .catch(e=>console.warn('GLB scanner load fallback:',e))
const scene=new T.Scene(), camera=new T.PerspectiveCamera(68,1,.035,65), ray=new T.Raycaster()
scene.background=new T.Color(0xe5ddd0)
scene.fog=new T.FogExp2(0xefe7da,.0075)
const pi=Math.PI, sin=Math.sin,cos=Math.cos, clamp=T.MathUtils.clamp, V=T.Vector3
const maxAniso=Math.min(lowMemory?2:16,R.capabilities.getMaxAnisotropy?.()||8)
const mats=new Map(),cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,12,8),rod=new T.CylinderGeometry(1,1,1,12)
// Shared indexed 1x1x1 chamfered unit geometry (position/normal/uv only) so beveled furniture batches with WEBGL_multi_draw.
const bevelCube=(()=>{
 const e=.46,c=.04,s=new T.Shape()
 s.moveTo(-e+c,-e);s.lineTo(e-c,-e);s.lineTo(e,-e+c);s.lineTo(e,e-c)
 s.lineTo(e-c,e);s.lineTo(-e+c,e);s.lineTo(-e,e-c);s.lineTo(-e,-e+c);s.closePath()
 const g=new T.ExtrudeGeometry(s,{depth:.92,bevelEnabled:true,bevelThickness:.04,bevelSize:.04,bevelSegments:1,curveSegments:1})
 g.center();g.computeBoundingBox()
 const sz=g.boundingBox.getSize(new T.Vector3())
 g.scale(1/sz.x,1/sz.y,1/sz.z)
 const idx=new Uint16Array(g.attributes.position.count)
 for(let i=0;i<idx.length;i++)idx[i]=i
 g.setIndex(new T.BufferAttribute(idx,1))
 return g
})()
let studioEnv=pbrLib.envTex
scene.environment=studioEnv
scene.environmentIntensity=0.68
const sceneBootAt=performance.now()
let contextLost=false,contextRestores=0,pendingRestoreAck=false,renderFrame=0
const frameTimes=[]
const RESTORE_TEX_KEYS=['map','normalMap','roughnessMap','metalnessMap','aoMap','bumpMap','alphaMap','emissiveMap']
canvas.addEventListener('webglcontextlost',e=>{
 e.preventDefault();resetStoreSample();contextLost=true;pendingRestoreAck=false;cancelAnimationFrame(renderFrame)
 window.feedback?.('⏳ 正在恢复 3D 画面…')
},false)
canvas.addEventListener('webglcontextrestored',()=>{
 cancelAnimationFrame(renderFrame)
 contextLost=true
 try{
  // Drop lost-context GPU wrappers without invoking stale dispose handlers on the restored context.
  guardRestoredContext(R)
  drawInterior?.reset?.(false)
  if(reflected){reflected.material=silver;reflected=null}
  reflectionTarget=null;reflectionMaterial=null
  R.resetState()
  R.shadowMap.needsUpdate=true;lastReflection=-Infinity
  adaptSum=adaptFrames=0;frameTimes.length=0
  // Rebuild PMREM environment in the restored context without deleting dead handles from the lost context.
  try{studioEnv=makeStudioEnv(R);scene.environment=pbrLib.envTex=studioEnv}catch{}
  for(const rb of railBatches){
   if(rb?.mesh?.instanceMatrix)rb.mesh.instanceMatrix.needsUpdate=true
   if(rb?.mesh?.instanceColor)rb.mesh.instanceColor.needsUpdate=true
  }
  const seenTex=new Set(),seenSkel=new Set()
  scene.traverse(o=>{
   if(o.isSkinnedMesh&&o.skeleton&&!seenSkel.has(o.skeleton)){
    seenSkel.add(o.skeleton)
    if(o.skeleton.boneTexture)o.skeleton.boneTexture.needsUpdate=true
   }
   const ms=Array.isArray(o.material)?o.material:[o.material]
   for(const m of ms){
    if(!m)continue
    for(const k of RESTORE_TEX_KEYS){
     const tx=m[k]
     if(tx&&!seenTex.has(tx)){seenTex.add(tx);tx.needsUpdate=true}
    }
    m.needsUpdate=true
   }
  })
  const gl=R.getContext()
  for(let k=0;k<8&&gl&&gl.getError()!==0;k++){}
 }finally{
  contextLost=false
  pendingRestoreAck=true
  last=performance.now()
  renderFrame=requestAnimationFrame(render)
 }
 window.feedback?.('✨ 3D 画面已恢复')
},false)
const flatTints=new WeakSet()
const eyeMat=new T.MeshStandardMaterial({color:'#2c1c14',roughness:.12,metalness:.15,envMapIntensity:1.6})
const skinSet=new Set(['#ca906f','#e7b994','#ad7151','#e9b490','#dc9e78','#dfa881','#e5ad86','#f2c6a0'])
const hairSet=new Set(['#382720','#1f1818','#674032','#291d18','#48342b','#302423'])
function mat(c){
 if(typeof c!='string')return c
 if(!mats.has(c)){
  const isGold=c===gold||c==='#d4af66'||c==='#c9a35a'||c==='#e5b84b'||c==='#dfb25c'||c==='#e6bf6e'
  const isInk=c===ink||c==='#2c3238'||c==='#252a30'
  const isSkin=skinSet.has(c),isHair=hairSet.has(c)
  mats.set(c,new T.MeshStandardMaterial({
   color:c,
   roughness:isGold?.28:isInk?.44:isHair?.60:isSkin?.64:c===walnut?.48:.76,
   metalness:isGold?.84:isInk?.22:isHair?.02:0,
   envMapIntensity:isGold?1.15:isInk?.75:isHair?.36:isSkin?.34:.50
  }))
  flatTints.add(mats.get(c))
 }
 return mats.get(c)
}
const gold='#c5a46b',ink='#2f2b26',cream='#f6f1e7',walnut='#8b6344',oak='#cbb89c',sage='#8d8575',white='#faf7f0'
// Style A Saint-Germain Quiet Luxury curated low-saturation garment palettes (Celine / Sezane)
const palettes=[
 ['#f4ede2','#e5d7c3','#c9b399','#a68d74','#8b7866','#e9dfd0','#d6c4ae','#b89f86'],
 ['#e8ecea','#cfd8d4','#95a39c','#66756f','#4a5853','#dfe5e2','#b4c0ba','#7b8a83'],
 ['#f2ece3','#dfd1bc','#bfa88c','#997f62','#735e48','#e8dcc9','#ceb99f','#a88f72'],
 ['#eee8e2','#d8cdc4','#b8a89d','#948377','#73645a','#e4dcd4','#c7bab0','#a6968b'],
 ['#e5e9ec','#c4ced6','#8e9ca8','#5d6d7a','#3e4c58','#d6dde3','#a7b4bf','#748492'],
 ['#f5eee8','#e3cfc4','#c7a596','#a47d6e','#856154','#ecdfd6','#d6bab0','#b59082']
]
const BD=window.BOUTIQUE_DATA
const shortNames=['短衫','半裙','旗袍','长裙','风衣','汉裳']
const smallShapes=new Set(['plant','mannequin','kiosk','gacha','mirror','photo','tea','glass_case','jewelry_case','fire_ext','tower','lamp','table','fountain'])
const steelMat=new T.MeshStandardMaterial({color:'#c8cfd4',roughness:.24,metalness:.88,envMapIntensity:1.5})
const rubberMat=new T.MeshStandardMaterial({color:'#1f2328',roughness:.52,metalness:.1,envMapIntensity:.45})
const ESC_X=-4.25,ELV_X=2.45
const displayKinds=[0,1,2,3,6,7,...(BD?BD.FIXTURES_60.slice(11).filter(f=>f.cap>0).map(f=>f.id+2):[])]
const smallKinds=[4,7,8,9,10,11,12,...(BD?BD.FIXTURES_60.slice(11).filter(f=>smallShapes.has(f.shape)).map(f=>f.id+2):[])]
function makeMoodMat(kind){
 const map=texture(192,192,(c,W,H)=>{
 c.clearRect(0,0,W,H)
 const bg=kind==='happy'?'#effdf5':kind==='neutral'?'#fff7e2':'#ffe8e5'
 const stroke=kind==='happy'?'#2d8a64':kind==='neutral'?'#c58a2c':'#c83e32'
 c.fillStyle=bg;c.strokeStyle=stroke;c.lineWidth=8
 c.beginPath();c.roundRect(18,14,156,136,40);c.fill();c.stroke()
 c.beginPath();c.moveTo(78,148);c.lineTo(96,176);c.lineTo(114,148);c.closePath();c.fill();c.stroke()
 c.fillStyle=bg;c.fillRect(72,138,48,14)
 c.strokeStyle=kind==='happy'?'#1b5c42':kind==='neutral'?'#6e4d17':'#8f221b';c.fillStyle=c.strokeStyle;c.lineWidth=8;c.lineCap='round'
 if(kind==='happy'){
 c.fillStyle='#ffadad88';c.beginPath();c.arc(54,88,12,0,pi*2);c.arc(138,88,12,0,pi*2);c.fill()
 c.beginPath();c.arc(64,68,14,pi*1.12,pi*1.88);c.stroke()
 c.beginPath();c.arc(128,68,14,pi*1.12,pi*1.88);c.stroke()
 c.fillStyle='#c94c4c';c.beginPath();c.arc(96,92,28,0,pi);c.closePath();c.fill();c.stroke()
 }else if(kind==='neutral'){
 c.beginPath();c.arc(66,68,8,0,pi*2);c.arc(126,68,8,0,pi*2);c.fill()
 c.beginPath();c.moveTo(64,104);c.lineTo(128,104);c.stroke()
 }else{
 c.beginPath();c.moveTo(48,54);c.lineTo(78,66);c.moveTo(144,54);c.lineTo(114,66);c.stroke()
 c.beginPath();c.arc(66,76,7,0,pi*2);c.arc(126,76,7,0,pi*2);c.fill()
 c.beginPath();c.arc(96,120,24,pi*1.15,pi*1.85);c.stroke()
 c.strokeStyle='#e03a2d';c.lineWidth=6
 c.beginPath();c.moveTo(142,32);c.lineTo(150,42);c.lineTo(160,34);c.moveTo(150,46);c.lineTo(158,56);c.stroke()
 }
 })
 return new T.SpriteMaterial({map,transparent:true,depthWrite:false})
}
const moodMats={happy:makeMoodMat('happy'),neutral:makeMoodMat('neutral'),angry:makeMoodMat('angry')}
function group(parent,x=0,y=0,z=0){
 let m=new T.Group();m.position.set(x,y,z);parent.add(m);return m
}
function mesh(p,g,c,x,y,z,w=1,h=1,d=1){
 const m=new T.Mesh(g,mat(c));m.scale.set(w,h,d);m.position.set(x,y,z);p.add(m);return m
}
function box(p,c,x,y,z,w,h,d){return mesh(p,cube,c,x,y,z,w,h,d)}
function bevelBox(p,c,x,y,z,w,h,d){return mesh(p,bevelCube,c,x,y,z,w,h,d)}
function oval(p,c,x,y,z,w,h,d){return mesh(p,ball,c,x,y,z,w,h,d)}
function cyl(p,c,x,y,z,w,h,d=w){return mesh(p,rod,c,x,y,z,w,h,d)}
function link(p,c,a,b,r){
 let x=new V(...a),y=new V(...b),m=cyl(p,c,...x.clone().lerp(y,.5).toArray(),r,x.distanceTo(y))
 m.quaternion.setFromUnitVectors(new V(0,1,0),y.sub(x).normalize());return m
}
const profiles=new Map()
function form(p,c,points,x=0,y=0,z=0,depth=.65){
 let id=points.join()
 if(!profiles.has(id))profiles.set(id,new T.LatheGeometry(points.map(([a,b])=>new T.Vector2(a,b)),20))
 return mesh(p,profiles.get(id),c,x,y,z,1,1,depth)
}
function texture(w,h,paint){
 let el=document.createElement('canvas');el.width=w;el.height=h;paint(el.getContext('2d'),w,h)
 let t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;t.anisotropy=maxAniso;return t
}
const plane=new T.PlaneGeometry(1,1),labels=new Map(),proximityLabels=[],decorProxLabels=[]
function label(p,text,x,y,z,w,h,bg='',fg='#6d583a',family='Georgia'){
 // Style A Saint-Germain Minimalist Editorial Plaques: harmonize loud green/red signs into warm limestone ivory + champagne brass hairline!
 let effBg=bg, effFg=fg
 if(bg&&bg!=='transparent'&&!['#185a78','#e85f5c','#6e3522','#142422'].includes(bg)){
  effBg='#f6f1e7'
  effFg='#2c2620'
 }
 let id=[text,w,h,effBg,effFg].join()
 if(!labels.has(id)){
 const width=Math.min(lowMemory?512:1024,Math.max(lowMemory?192:320,Math.ceil(w*(lowMemory?320:512)/32)*32))
 let map=texture(width,Math.max(48,Math.min(1024,Math.round(width*h/w))),(ctx,W,H)=>{
 ctx.clearRect(0,0,W,H)
 if(effBg){
  const r=Math.min(H*.18,W*.05)
  ctx.beginPath();ctx.roundRect(4,4,W-8,H-8,r)
  ctx.fillStyle=effBg;ctx.fill()
  ctx.strokeStyle='#c5a46b';ctx.lineWidth=Math.max(1,H*.028)
  ctx.beginPath();ctx.roundRect(ctx.lineWidth,ctx.lineWidth,W-ctx.lineWidth*2,H-ctx.lineWidth*2,Math.max(2,r-2));ctx.stroke()
 }
 ctx.shadowColor=effBg?'rgba(0,0,0,0)':'rgba(40,30,18,.18)';ctx.shadowBlur=H*.05;ctx.shadowOffsetY=H*.02
 ctx.fillStyle=effFg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 '+H*.56+'px '+family+',"PingFang SC","Microsoft YaHei",sans-serif'
 ctx.fillText(text,W/2,H*.53,W*.86)
 })
 labels.set(id,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
 }
 return mesh(p,plane,labels.get(id),x,y,z,w,h)
}
function proxLabel(p,text,x,y,z,w,h,bg='',fg='#2c2620',maxDist=2.2){
 const m=label(p,text,x,y,z,w,h,bg,fg)
 m.userData.racked=true;m.visible=false
 proximityLabels.push({mesh:m,w,h,d:1,maxDist:Math.min(maxDist,2.2),cur:0})
 return m
}
function addDecorProx(m,w=1,h=1,maxDist=2.25,d=1){
 m.traverse(o=>{o.userData.racked=true})
 m.visible=false
 decorProxLabels.push({mesh:m,w,h,d,maxDist,cur:0})
 return m
}
const blur=new T.MeshBasicMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,map:texture(256,256,c=>{
 let g=c.createRadialGradient(128,128,0,128,128,128);g.addColorStop(0,'rgba(24,14,6,.58)');g.addColorStop(.38,'rgba(30,18,9,.36)');g.addColorStop(.72,'rgba(42,28,16,.13)');g.addColorStop(1,'rgba(56,40,24,0)');c.fillStyle=g;c.fillRect(0,0,256,256)
})})
// Grounded dual-ring foot AO contact shadow specifically tuned so characters sit physically IN the oak floor layer
const charContactShadowMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,map:texture(256,256,c=>{
 // Outer soft body-occlusion ambient pool
 let g1=c.createRadialGradient(128,128,12,128,128,126)
 g1.addColorStop(0,'rgba(22,13,6,.62)')
 g1.addColorStop(.36,'rgba(28,17,8,.38)')
 g1.addColorStop(.70,'rgba(38,24,12,.14)')
 g1.addColorStop(1,'rgba(48,32,18,0)')
 c.fillStyle=g1;c.fillRect(0,0,256,256)
 // Tight inner shoe-contact AO core for unmistakable floor grounding
 let g2=c.createRadialGradient(128,128,0,128,128,58)
 g2.addColorStop(0,'rgba(16,9,3,.36)')
 g2.addColorStop(.55,'rgba(20,12,5,.14)')
 g2.addColorStop(1,'rgba(20,12,5,0)')
 c.fillStyle=g2;c.fillRect(0,0,256,256)
})})
const floorAOMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(64,256,c=>{
 const g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,'rgba(32,20,10,.26)');g.addColorStop(.45,'rgba(38,24,12,.09)');g.addColorStop(1,'rgba(48,32,16,0)');c.fillStyle=g;c.fillRect(0,0,64,256)
})})
const lightPoolMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,map:texture(256,256,c=>{
 const g=c.createRadialGradient(128,128,0,128,128,128);g.addColorStop(0,'rgba(255,235,192,.14)');g.addColorStop(.55,'rgba(255,224,168,.06)');g.addColorStop(1,'rgba(255,220,160,0)');c.fillStyle=g;c.fillRect(0,0,256,256)
})})
function shade(p,x,z,w,d,y=.012){mesh(p,plane,blur,x,y,z,w,d).rotation.x=-pi/2}
function grain(isWood){
 const size=lowMemory?512:1024
 const map=texture(size,size,(c,W,H)=>{
  if(size!==1024){c.scale(size/1024,size/1024);W=H=1024}
  if(isWood){
   c.fillStyle='#bd885c';c.fillRect(0,0,W,H)
   // Layered organic French oak wood fibers & subtle plank joints
   for(let y=0;y<H;y+=2){
    const wave=sin(y*.025)*12+sin(y*.07)*4
    c.fillStyle=y%4?'rgba(95,56,28,.08)':'rgba(255,232,196,.06)'
    c.fillRect(0,y,W,2)
    if(y%256<3){c.fillStyle='rgba(66,38,18,.26)';c.fillRect(0,y,W,2)}
   }
   for(let j=0;j<2400;j++){
    const x=Math.random()*W,y=Math.random()*H,len=80+Math.random()*260
    c.fillStyle=Math.random()>.5?'rgba(84,48,22,.08)':'rgba(255,238,210,.07)'
    c.fillRect(x,y,len,1.5+Math.random()*2)
   }
  }else{
   // High-res veined warm Italian travertine marble tile
   const g=c.createLinearGradient(0,0,W,H)
   g.addColorStop(0,'#ece2d3');g.addColorStop(.5,'#e4d8c6');g.addColorStop(1,'#ebe0cf')
   c.fillStyle=g;c.fillRect(0,0,W,H)
   c.lineCap='round'
   for(let v=0;v<18;v++){
    c.beginPath()
    let x=Math.random()*W,y=Math.random()*H
    c.moveTo(x,y)
    for(let s=0;s<9;s++){x+=60+Math.random()*90;y+=(Math.random()-.42)*70;c.lineTo(x,y)}
    c.strokeStyle=v%3?'rgba(176,156,128,.16)':'rgba(255,250,240,.28)'
    c.lineWidth=2+Math.random()*5;c.stroke()
   }
   for(let j=0;j<3200;j++){
    c.fillStyle=Math.random()>.5?'rgba(148,132,108,.07)':'rgba(255,252,245,.09)'
    c.fillRect(Math.random()*W,Math.random()*H,2+Math.random()*5,2+Math.random()*4)
   }
   // Crisp architectural bevel grout lines (2x2 tiles per 1024px)
   c.strokeStyle='rgba(164,146,120,.55)';c.lineWidth=4
   c.strokeRect(2,2,W-4,H-4)
   c.beginPath();c.moveTo(W/2,0);c.lineTo(W/2,H);c.moveTo(0,H/2);c.lineTo(W,H/2);c.stroke()
   c.strokeStyle='rgba(255,250,242,.45)';c.lineWidth=2
   c.strokeRect(6,6,W-12,H-12)
  }
 })
 map.wrapS=map.wrapT=T.RepeatWrapping
 return map
}
const woodMap=grain(true)
const wood=new T.MeshStandardMaterial({map:woodMap,bumpMap:woodMap,bumpScale:.015,roughness:.48,metalness:.03,envMapIntensity:.68})
const stone=new T.MeshStandardMaterial({map:pbrLib.MAT.calMaps.hbAlbedo,normalMap:pbrLib.MAT.calMaps.hbNorm,normalScale:new T.Vector2(0.82,0.82),roughnessMap:pbrLib.MAT.calMaps.hbRough,color:'#f4f0e8',roughness:1.0,metalness:.03,envMapIntensity:.76})
const lamp=new T.MeshStandardMaterial({color:0xfff9ee,emissive:0xffebc2,emissiveIntensity:1.05,roughness:.24})
const sky=new T.HemisphereLight(0xfffbf4,0xa99b88,.70);scene.add(sky)
const sun=new T.DirectionalLight(0xfff6e8,1.82);sun.position.set(-3.8,7.8,8.4);scene.add(sun)
const fillLight=new T.DirectionalLight(0xedf2f8,.32);fillLight.position.set(5.5,4.6,-6.2);scene.add(fillLight)
const roomLights=[]
for(let x of [-3.2,0,3.2]){let l=new T.PointLight(0xfff0d6,x?2.25:2.45,10.8,1.55);l.position.set(x,3.12,x?-1.8:1.4);scene.add(l);roomLights.push(l)}
let appliedLight=-1
const LIGHT_TUNE_KEY='fleur-light-tune-v1'
let lightTune=(()=>{
 try{
  const raw=JSON.parse(localStorage.getItem(LIGHT_TUNE_KEY)||'null')
  if(raw&&Number.isFinite(raw.temp)&&Number.isFinite(raw.bright)){
   return {temp:Math.max(0,Math.min(100,Math.round(raw.temp))),bright:Math.max(55,Math.min(135,Math.round(raw.bright)))}
  }
 }catch{}
 return {temp:50,bright:100}
})()
function applyLightMode(m=0,force=false){
 if(appliedLight===m&&!force)return
 appliedLight=m
 const presets=[
  {bg:'#ebe6de',fog:0xf0ebe3,sky:0xfffbf4,gnd:0xa99b88,si:.70,sun:0xfff6e8,suni:1.82,pt:0xfff0d6,pti:2.30,exp:.96},
  {bg:'#ece6dc',fog:0xf1ebe1,sky:0xfff9ef,gnd:0xae9f8a,si:.68,sun:0xfff1da,suni:1.86,pt:0xffecd0,pti:2.48,exp:.95},
  {bg:'#182234',fog:0x1b2436,sky:0x7b98c4,gnd:0x2b3644,si:.52,sun:0x9eb8ff,suni:.90,pt:0xffc88a,pti:5.8,exp:1.00},
  {bg:'#f1e6eb',fog:0xf4eaee,sky:0xfff6f9,gnd:0xb5a2aa,si:.68,sun:0xffe8f0,suni:1.74,pt:0xffe4ee,pti:2.35,exp:.95}
 ]
 const cfg=presets[m]||presets[0]
 const bScale=lightTune.bright/100
 const tNorm=(lightTune.temp-50)/50 // -1 warm .. 0 neutral .. +1 cool
 const warmTint=new T.Color(0xffcfa0),coolTint=new T.Color(0xc8e0ff)
 const tintColor=(hex,strength)=>{
  const c=new T.Color(hex)
  if(tNorm<-0.01)c.lerp(warmTint,Math.min(0.45,-tNorm*strength))
  else if(tNorm>0.01)c.lerp(coolTint,Math.min(0.45,tNorm*strength))
  return c
 }
 scene.background=tintColor(cfg.bg,0.16)
 scene.fog.color.copy(tintColor(cfg.fog,0.16))
 sky.color.copy(tintColor(cfg.sky,0.34));sky.groundColor.setHex(cfg.gnd);sky.intensity=cfg.si*(0.75+0.25*bScale)
 sun.color.copy(tintColor(cfg.sun,0.42));sun.intensity=cfg.suni*bScale
 R.toneMappingExposure=Math.max(0.55,Math.min(1.42,cfg.exp*(0.55+0.45*bScale)))
 const ptCol=tintColor(cfg.pt,0.46)
 for(const l of roomLights){l.color.copy(ptCol);l.intensity=cfg.pti*bScale}
 R.shadowMap.needsUpdate=true
}
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=true
sun.castShadow=true;sun.shadow.mapSize.setScalar(lowMemory?512:1024)
Object.assign(sun.shadow.camera,{left:-12.5,right:12.5,bottom:-12.5,top:12.5,near:.5,far:32})
sun.shadow.normalBias=.024;sun.shadow.bias=-.00022;sun.shadow.radius=2.2
let shadowFrameTick=0
const markShadowsDirty=()=>{R.shadowMap.needsUpdate=true}
function shadows(obj){
 obj.traverse(m=>{
 if(!m.isMesh||m.material.transparent)return
 m.receiveShadow=true
 m.castShadow=m.geometry!==plane&&m.scale.y<3.35
 })
}
// Batch repeated geometry. Material and primitive buffers stay shared across edits.
// Only static décor can share a white material with per-instance tints.
// Moving parts, themes and textured surfaces keep their own materials.
const tintBatchMats=new Map()
function getTintBatchMat(material){
 const key=`${material.roughness.toFixed(2)}_${material.metalness.toFixed(2)}_${(material.envMapIntensity??1).toFixed(2)}`
 let shared=tintBatchMats.get(key)
 if(!shared){
  shared=new T.MeshStandardMaterial({roughness:material.roughness,metalness:material.metalness,envMapIntensity:material.envMapIntensity??1})
  tintBatchMats.set(key,shared)
 }
 return shared
}
function batch(root,staticDecor=false){
 root.updateWorldMatrix(true,true)
 const inv=root.matrixWorld.clone().invert(),sets=new Map(),painted=new Map()
 root.traverse(m=>{
 if(!m.isMesh||m.isInstancedMesh||m.material.transparent||m.userData.racked)return
 let vis=true,cur=m
 while(cur&&cur!==root.parent){if(!cur.visible){vis=false;break}cur=cur.parent}
 if(!vis)return
 const material=m.material
 const canTint=staticDecor&&material.isMeshStandardMaterial&&!material.map&&!material.normalMap&&!material.bumpMap&&!material.roughnessMap&&!material.metalnessMap&&!material.emissive.getHex()
 const batchMat=canTint?getTintBatchMat(material):material
 if(canTint)painted.set(m,batchMat)
 let k=m.geometry.uuid+batchMat.uuid
 if(!sets.has(k))sets.set(k,[])
 sets.get(k).push(m)
 })
 for(let ms of sets.values()){
 if(ms.length<2)continue
 const batchMat=painted.get(ms[0])||ms[0].material
 const byTint=painted.has(ms[0])
 let inst=new T.InstancedMesh(ms[0].geometry,batchMat,ms.length)
 ms.forEach((m,i)=>{
  inst.setMatrixAt(i,inv.clone().multiply(m.matrixWorld))
  if(byTint)inst.setColorAt(i,m.material.color)
  m.removeFromParent()
 })
 root.add(inst)
 }
}
// Keep the pickable garment graph intact. Only the main colour pass borrows
// instance buffers. Cloned samples, mirrors and raycasts see the originals.
let railBatches=[]
function prepareRailInstances(){
 const sets=new Map()
 railBatches=[]
 for(const {node} of displayItems)node.traverse(m=>{
  if(!m.isMesh||m.isSkinnedMesh||m.morphTargetInfluences||m.morphTexture||
     m.children.length||Array.isArray(m.material)||m.material.transparent||
     m.layers.mask!==1||m.renderOrder!==0)return
  const key=[m.geometry.id,m.material.id,m.castShadow,m.receiveShadow,!!m.instanceColor].join('/')
  if(!sets.has(key))sets.set(key,[])
  sets.get(key).push(m)
 })
 for(const parts of sets.values()){
  if(parts.length<3)continue
  const first=parts[0],capacity=parts.reduce((n,m)=>n+(m.instanceMatrix?.count??1),0)
  const mesh=new T.InstancedMesh(first.geometry,first.material,capacity)
  mesh.visible=false
  mesh.castShadow=first.castShadow
  mesh.receiveShadow=first.receiveShadow
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  decor.add(mesh)
  railBatches.push({parts,mesh})
 }
}
const railFrustum=new T.Frustum()
const railInverse=new T.Matrix4(),railLocal=new T.Matrix4(),borrowed=[]
const railPart=new T.Matrix4(),railColor=new T.Color()
// Keep the original rig, weights, materials and texture coordinates. Only the
// main view borrows a shorter index buffer. The gallery and picking stay full.
const castRoots=new WeakMap(),farGeometry=new WeakMap()
const castSphere=new T.Sphere(new V(),1.85),castEye=new V(),castClip=new T.Frustum(),castVP=new T.Matrix4()
const changedCast=[],culledCast=[]
function readFarIndices(buffer){
 const data=new DataView(buffer),indices=new Map()
 for(let at=0;at<data.byteLength;){
  const key=data.getUint32(at,true),size=data.getUint32(at+4,true),count=data.getUint32(at+8,true)
  at+=12
  if(!count||count%3||count>=size)throw Error('Invalid LOD count')
  indices.set(key+'/'+size,new Uint16Array(buffer,at,count))
  at+=count*2
 }
 return indices
}
const castStats={available:0,reducedMeshes:0,culledRigs:0}
const farReady=castLoaded.then(async()=>{
 const response=await fetch(new URL('./assets/characters/opt/cast_lod2.bin?v=1',import.meta.url),{priority:'low'})
 if(!response.ok)throw Error(response.status)
 const indices=readFarIndices(await response.arrayBuffer())
 let matched=0
 for(const model of new Set(Object.values(skinnedCharGLBs))){
  model.scene.traverse(m=>{
   const g=m.geometry
   if(!m.isMesh||!g.index||g.index.count<2400||g.groups.length||farGeometry.has(g))return
   let key=g.attributes.position.count
   for(const i of g.index.array)key=Math.imul(key^i,16777619)
   const reduced=indices.get((key>>>0)+'/'+g.index.count)
   if(!reduced||reduced.some(i=>i>=g.attributes.position.count))return
   const far=new T.BufferGeometry()
   far.attributes=g.attributes
   far.morphAttributes=g.morphAttributes
   far.morphTargetsRelative=g.morphTargetsRelative
   far.setIndex(new T.BufferAttribute(reduced,1))
   farGeometry.set(g,far)
   matched++
  })
 }
 castStats.available=matched
 return matched
}).catch(e=>{console.warn('Using original cast geometry',e);return 0})
function prepareCast(parent,allowCull){
 if(!parent.visible)return
 for(const root of parent.children){
  const entry=castRoots.get(root)
  if(!entry||!root.visible||!entry.rig.visible)continue
  root.getWorldPosition(castSphere.center)
  castSphere.center.y+=1
  if(allowCull&&!castClip.intersectsSphere(castSphere)){
   culledCast.push(entry.rig)
   entry.rig.visible=false
   continue
  }
  // Separate thresholds prevent oscillation as a customer walks past a rack.
  entry.far=castSphere.center.distanceToSquared(castEye)>(entry.far?42.25:56.25)
  if(entry.far)for(const mesh of entry.meshes){
   const far=farGeometry.get(mesh.geometry)
   if(!far)continue
   changedCast.push(mesh,mesh.geometry)
   mesh.geometry=far
  }
 }
}
const drawInterior=storeBatches(R,scene,
 mat=>flatTints.has(mat)?getTintBatchMat(mat):mat,
 new Set([blur,charContactShadowMat,floorAOMat,lightPoolMat]))
function renderStore(view,castDetail=true,interior=true){
 castStats.reducedMeshes=castStats.culledRigs=0
 if(!castDetail||edit||grip||work.active()||view!==camera)return renderRails(view)
 view.getWorldPosition(castEye)
 castClip.setFromProjectionMatrix(castVP.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse))
 const allowCull=!R.shadowMap.needsUpdate
 try{
  prepareCast(scene,allowCull)
  if(storefront.visible&&outer.visible)prepareCast(farStreet,allowCull)
  castStats.reducedMeshes=changedCast.length/2
  castStats.culledRigs=culledCast.length
  if(interior)drawInterior(view)
  else renderRails(view)
 }finally{
  for(let i=0;i<changedCast.length;i+=2)changedCast[i].geometry=changedCast[i+1]
  for(const rig of culledCast)rig.visible=true
  changedCast.length=culledCast.length=0
 }
}
function renderRails(view){
 if(!railBatches.length||!decor.visible||grip||edit)return R.render(scene,view)
 decor.updateWorldMatrix(true,true)
 view.updateWorldMatrix(true,false)
 railFrustum.setFromProjectionMatrix(railLocal.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse))
 railInverse.copy(decor.matrixWorld).invert()
 try{
  for(const {parts,mesh} of railBatches){
   mesh.count=0
   for(const m of parts){
    if(m.geometry!==mesh.geometry||m.material!==mesh.material||m.layers.mask!==1)continue
    let p=m
    while(p&&p!==decor&&p.visible)p=p.parent
    if(p!==decor||m.frustumCulled&&!railFrustum.intersectsObject(m))continue
    railLocal.multiplyMatrices(railInverse,m.matrixWorld)
    if(railLocal.determinant()<=0)continue
    if(m.isInstancedMesh){
     for(let i=0;i<m.count;i++){
      m.getMatrixAt(i,railPart)
      mesh.setMatrixAt(mesh.count,railPart.premultiply(railLocal))
      if(m.instanceColor){
       m.getColorAt(i,railColor)
       mesh.setColorAt(mesh.count,railColor)
      }
      mesh.count++
     }
    }else mesh.setMatrixAt(mesh.count++,railLocal)
    borrowed.push(m)
    m.layers.mask=0
   }
   if(mesh.count){
    mesh.instanceMatrix.needsUpdate=true
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    mesh.computeBoundingSphere()
    mesh.visible=true
   }
  }
  R.render(scene,view)
 }finally{
  for(const m of borrowed)m.layers.mask=1
  borrowed.length=0
  for(const {mesh} of railBatches)mesh.visible=false
 }
}
function clear(p){
 disposeCharacterRig(p)
 p.traverse(o=>{if(o.isInstancedMesh)o.dispose();else if(o.isMesh&&o.material?.name==='Mat_Face'){o.material.map?.dispose?.();o.material.dispose?.()}})
 p.clear()
}
// Per-floor GPU VRAM hygiene: prune unreferenced floor-local label/cloth CanvasTextures on floor rebuilds!
function pruneFloorVRAM(){
 const liveMats=new Set()
 scene.traverse(o=>{
  if(!o.material)return
  if(Array.isArray(o.material))o.material.forEach(m=>liveMats.add(m))
  else liveMats.add(o.material)
 })
 if(labels.size>(lowMemory?60:96)){
  for(const [k,m] of labels){
   if(liveMats.has(m))continue
   m.map?.dispose?.();m.dispose();labels.delete(k)
   if(labels.size<=(lowMemory?44:72))break
  }
 }
 if(clothMaps.size>(lowMemory?24:36)){
  for(const [k,m] of clothMaps){
   if(liveMats.has(m))continue
   m.map?.dispose?.();m.dispose();clothMaps.delete(k)
   if(clothMaps.size<=(lowMemory?16:28))break
  }
 }
}
function plant(p,x,z,size=1){
 const g=group(p,x,0,z);g.scale.setScalar(size)
 shade(g,0,0,1.4,1.15)
 form(g,'#dfd0b8',[[.19,0],[.24,.18],[.27,.46],[.26,.54],[.22,.54],[.21,.49]],0,0,0,1)
 mesh(g,new T.TorusGeometry(.245,.014,10,32),gold,0,.535,0).rotation.x=pi/2
 cyl(g,'#3b2c20',0,.5,0,.22,.025)
 for(let k=0;k<28;k++){
 let a=k*2.399,tier=k%8,h=.76+tier*.135,r=.38-tier*.028
 link(g,'#4a5c32',[0,.48,0],[sin(a)*r,h,cos(a)*r],.009)
 const leaf=oval(g,['#3a5b33','#2d5332','#587b40','#476c39'][k%4],sin(a)*r,h,cos(a)*r,.088,.34,.016)
 leaf.rotation.order='YXZ';leaf.rotation.set(.78-tier*.075,a,0)
 }
}
const clothMaps=new Map(),drapes=new Map()
function textile(color,pattern=0,motif=''){
 let id=color+':'+pattern+':'+motif
 if(clothMaps.has(id))return clothMaps.get(id)
 // Weave repeats on the UV grid. A custom print must retain its complete layout.
 const res=motif?(lowMemory?512:1024):(lowMemory?128:192)
 let map=texture(res,res,(c,w,h)=>{
 if(motif){c.scale(res/512,res/512);w=h=512}
 c.fillStyle=color;c.fillRect(0,0,w,h)
 // Fine silk/linen twill micro-weave
 for(let x=0;x<w;x+=3){
 c.fillStyle='rgba(255,255,255,.042)';c.fillRect(x,0,1,h)
 c.fillStyle='rgba(30,14,8,.048)';c.fillRect(0,x,w,1)
 }
 c.strokeStyle='rgba(255,255,255,.028)';c.lineWidth=1
 for(let d=-w;d<w;d+=10){c.beginPath();c.moveTo(d,0);c.lineTo(d+w,h);c.stroke()}
 c.fillStyle='#fff2d980'
 for(let i=0;i<w;i+=32){
 if(pattern===1||pattern===2){c.fillRect(i,0,pattern===1?3:2,h);if(pattern===1)c.fillRect(i+6,0,1,h)}
 if(pattern===2){c.fillRect(0,i,w,3);c.fillStyle='#201a2433';c.fillRect(0,i+8,w,7);c.fillRect(i+9,0,5,h);c.fillStyle='#fff2d980'}
 if(pattern===3)for(let z=16;z<h;z+=32){
  const cx=i+(z%64===16?8:24)
  for(let pet=0;pet<5;pet++){const pa=pet*pi*.4;c.beginPath();c.arc(cx+cos(pa)*4.2,z+sin(pa)*4.2,2.2,0,pi*2);c.fill()}
  c.fillStyle='#f7d88b99';c.beginPath();c.arc(cx,z,2,0,pi*2);c.fill();c.fillStyle='#fff2d980'
 }
 }
 })
 if(motif){
 const ctx=map.image.getContext('2d')
 ctx.setTransform(res/1024,0,0,res/1024,0,0)
 for(let i=0;i<4;i++)for(let j=0;j<3;j++){
 ctx.save();ctx.translate(i*256+15,j*341+55)
 window.drawPrint(ctx,motif,226);ctx.restore()
 }
 }
 if(!motif){
  if(useBC1){
   const compressed=compressWeave(map.image)
   if(compressed){map.dispose();map=compressed}
  }
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(512/res,512/res)
 }
 let m=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.007,side:T.DoubleSide,roughness:.66,metalness:.03,envMapIntensity:.75})
 clothMaps.set(id,m)
 if(clothMaps.size>48){
 const live=new Set()
 scene.traverse(o=>{if(o.material)live.add(o.material)})
 for(const [key,old] of clothMaps){
 if(old===m||live.has(old)||old.map.image.width<512)continue
 old.map.dispose();old.dispose();clothMaps.delete(key)
 if(clothMaps.size<=36)break
 }
 }
 return m
}
function drape(p,c,profile,depth,pleat=.035){
 let key=JSON.stringify([profile,depth,pleat])
 if(!drapes.has(key)){
 let pts=[],uv=[],index=[]
 const segs=32
 // Subdivide long panels only. Preserve cuffs, hems and the authored silhouettes.
 const rings=[profile[0]]
 for(let j=1;j<profile.length;j++){
  const [r0,y0]=profile[j-1],[r1,y1]=profile[j],n=Math.ceil(Math.abs(y1-y0)/.115)||1
  for(let h=1;h<=n;h++)rings.push([r0+(r1-r0)*h/n,y0+(y1-y0)*h/n])
 }
 for(let j=0;j<rings.length;j++){
 const [a,y]=rings[j],v=j/(rings.length-1)
 for(let i=0;i<=segs;i++){
 let u=i/segs,theta=u*2*pi,fold=sin(theta*13+v*.8)+.35*sin(theta*17-v)
 let b=a*(1+pleat*(1-v*.82)*fold+.009*sin(theta*7+.6+v*12)*(1-v)+.006*cos(theta*4-7*v)*sin(3.14159*v))
 b+=a*.022*sin(pi*v)**2*sin(theta*5+v*17+.85*sin(theta*3))*cos(theta*2-v*6)
 pts.push(b*sin(theta),y+.005*(1-v)*sin(theta*8),b*cos(theta)*depth)
 uv.push(u,(y-profile[0][1])/(profile.at(-1)[1]-profile[0][1]))
 let n=j*(segs+1)+i
 if(i<segs&&j>0)index.push(n-(segs+1),n-segs,n,n,n-segs,n+1)
 }
 }
 let geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(pts,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(index);geom.computeVertexNormals()
 drapes.set(key,geom)
 }
 return mesh(p,drapes.get(key),c,0,0,0)
}
function accessoryModel(p,kind,color='#d9a653',y=0,item=null){
 const g=group(p,0,y,0)
 const silk=textile(color,3)
 const nm=((item?.name||'')+' '+(item?.sub||''))
 if(/平安扣|玉佩/.test(nm)){
  link(g,gold,[0,.23,0],[0,.12,0],.012)
  mesh(g,new T.TorusGeometry(.096,.052,16,36),color,0,0,0)
  return g
 }
 if(/发簪|发钗|步摇/.test(nm)){
  link(g,gold,[-.16,-.18,0],[.12,.14,0],.012)
  for(let j=0;j<5;j++)cyl(g,color,.12+.045*cos(j*1.257),.14+.045*sin(j*1.257),0,.032,.055)
  link(g,gold,[.16,.14,0],[.16,-.04,0],.006)
  return g
 }
 // Shoes / heels / boots
 if(/高跟|细跟|粗跟|玛丽珍|鞋|靴|乐福|板鞋|运动鞋/.test(nm)){
  const heel=/高跟|细跟|粗跟|玛丽珍/.test(nm),boot=/靴/.test(nm)
  for(const s of [-1,1]){
   const sx=s*.095
   box(g,'#241d18',sx,-.12,.02,.092,.028,.24)
   box(g,silk,sx,-.075,.05,.088,.075,.16)
   if(boot){cyl(g,silk,sx,.04,-.035,.046,.18)}
   else if(heel){
    box(g,silk,sx,-.045,-.06,.07,.09,.08)
    cyl(g,'#241d18',sx,-.11,-.082,.012,.09)
   }else{
    box(g,silk,sx,-.07,-.04,.086,.065,.11)
   }
   box(g,gold,sx,-.04,.08,.04,.016,.024)
  }
  return g
 }
 // Wristwatch
 if(/腕表|手表|机械表/.test(nm)){
  box(g,silk,0,.11,0,.078,.11,.026)
  box(g,silk,0,-.11,0,.078,.11,.026)
  cyl(g,gold,0,0,0,.078,.032).rotation.x=pi/2
  cyl(g,'#faf3e4',0,0,.014,.064,.012).rotation.x=pi/2
  box(g,ink,0,.02,.024,.008,.038,.006)
  box(g,ink,.018,0,.024,.032,.008,.006)
  return g
 }
 // Belt
 if(/腰带|皮带|腰封/.test(nm)){
  mesh(g,new T.TorusGeometry(.13,.026,10,32),silk,0,-.02,0).rotation.x=pi/2
  box(g,gold,0,-.02,.14,.078,.062,.022)
  box(g,'#231b14',0,-.02,.152,.042,.034,.01)
  return g
 }
 // Ring
 if(/戒指|钻戒|指环/.test(nm)){
  mesh(g,new T.TorusGeometry(.095,.018,12,32),gold,0,-.03,0)
  oval(g,new T.MeshStandardMaterial({color:'#eef8ff',roughness:.04,metalness:.3,envMapIntensity:2.2}),0,.085,0,.042,.042,.042)
  return g
 }
 // Earrings
 if(/耳钉|耳环|耳坠|耳饰/.test(nm)){
  for(const s of [-1,1]){
   oval(g,gold,s*.085,.08,0,.022,.022,.018)
   oval(g,new T.MeshStandardMaterial({color,roughness:.12,metalness:.35,envMapIntensity:1.9}),s*.085,-.03,0,.038,.065,.022)
   link(g,gold,[s*.085,.06,0],[s*.085,.02,0],.006)
  }
  return g
 }
 // Bracelet / bangle / jade
 if(/手链|手镯|脚链/.test(nm)){
  mesh(g,new T.TorusGeometry(.115,.024,12,32),new T.MeshStandardMaterial({color,roughness:.15,metalness:.25,envMapIntensity:1.7}),0,0,0)
  oval(g,gold,0,.115,0,.026,.026,.026)
  return g
 }
 // Backpack
 if(/双肩包|背包/.test(nm)){
  box(g,silk,0,-.01,0,.26,.32,.14)
  box(g,color,0,-.06,.076,.2,.14,.045)
  box(g,gold,0,.01,.095,.08,.014,.014)
  mesh(g,new T.TorusGeometry(.055,.012,8,20,pi),gold,0,.16,0)
  return g
 }
 // Baseball cap
 if(/棒球帽|鸭舌帽/.test(nm)){
  oval(g,silk,0,.02,-.02,.15,.11,.16)
  box(g,silk,0,-.03,.13,.19,.018,.15)
  oval(g,gold,0,.125,-.02,.018,.012,.018)
  return g
 }
 if(kind===10){
  mesh(g,new T.TorusGeometry(.085,.012,10,28),gold,0,.11,0).rotation.x=pi/2
  box(g,silk,-.055,-.07,.02,.17,.36,.022).rotation.z=.19
  box(g,silk,.065,-.11,.032,.15,.4,.022).rotation.z=-.15
  cyl(g,gold,0,.04,.035,.046,.055)
 }else if(kind===11){
  cyl(g,walnut,0,-.15,0,.085,.03);cyl(g,gold,0,-.03,0,.02,.24)
  cyl(g,silk,0,.085,0,.235,.018)
  oval(g,silk,0,.145,0,.145,.098,.145)
  cyl(g,gold,0,.105,0,.15,.026)
  oval(g,cream,.13,.11,.08,.045,.028,.02)
 }else if(kind===12){
  // Quilted luxury leather handbag with brass turn-lock & feet
  box(g,silk,0,-.02,0,.33,.24,.14)
  box(g,color,0,.04,.065,.32,.11,.03)
  box(g,gold,0,.01,.084,.055,.044,.018)
  oval(g,gold,0,.01,.095,.014,.014,.012)
  for(const s of [-.11,.11])cyl(g,gold,s,-.145,0,.014,.02)
  const h=mesh(g,new T.TorusGeometry(.085,.012,10,28,pi),gold,0,.1,0);h.scale.y=1.15
  box(g,cream,0,-.13,0,.34,.018,.15)
 }else if(kind===13){
  // Velvet jewelry bust with dual-strand luminous pearls & crystal drop
  form(g,'#1b352f',[[.165,-.23],[.145,-.09],[.085,.07],[.062,.17],[.045,.2]],0,0,0,.62)
  const pearl=new T.MeshStandardMaterial({color:'#fff9ee',roughness:.16,metalness:.18,envMapIntensity:1.5})
  for(let n=-5;n<=5;n++){
   const a=n*.19
   oval(g,pearl,.102*sin(a),.03-cos(a)*.062,.096*cos(a),.015,.015,.015)
   oval(g,pearl,.114*sin(a),-.005-cos(a)*.072,.104*cos(a),.012,.012,.012)
  }
  oval(g,new T.MeshStandardMaterial({color,roughness:.12,metalness:.35,envMapIntensity:1.8}),0,-.075,.11,.032,.046,.018)
 }else{
  box(g,'#1c322d',0,-.1,0,.3,.085,.22);box(g,gold,0,-.056,0,.305,.012,.225)
  const lensMat=new T.MeshStandardMaterial({color:'#1d242a',roughness:.08,metalness:.45,envMapIntensity:1.7})
  for(const s of [-1,1]){
   oval(g,lensMat,s*.075,.02,.04,.065,.048,.014)
   mesh(g,new T.TorusGeometry(.054,.008,10,28),gold,s*.075,.02,.044)
  }
  link(g,gold,[-.024,.03,.044],[.024,.03,.044],.008)
  cyl(g,gold,0,-.02,-.045,.064,.042);cyl(g,color,0,-.016,-.045,.052,.044)
 }
 return g
}
function trousersModel(p,c,y=0,shorts=false,pattern=0){
 const g=group(p,0,y,0),fabric=textile(c,pattern)
 link(g,gold,[-.17,.08,0],[.17,.08,0],.01)
 box(g,fabric,0,-.05,0,.33,.16,.13)
 box(g,gold,0,.02,.068,.06,.028,.01)
 const legLen=shorts?.30:.82
 for(const s of [-1,1]){
  cyl(g,fabric,s*.085,-.11-legLen/2,0,.076,legLen,.072)
 }
 return g
}
const torusCache=new Map()
function torusGeo(r,tube,rs=6,ts=18,arc=pi*2){
 const k=`${r.toFixed(4)}_${tube.toFixed(4)}_${rs}_${ts}_${arc.toFixed(3)}`
 let g=torusCache.get(k)
 if(!g){g=new T.TorusGeometry(r,tube,rs,ts,arc);torusCache.set(k,g)}
 return g
}
const hangerHookGeo=(()=>{
 const pts=[new V(0,.102,0),new V(0,.175,0)]
 for(let a=0;a<=8;a++){const t=a*.44;pts.push(new V(.027*(1-cos(t)),.177+.034*sin(t),0))}
 return new T.TubeGeometry(new T.CatmullRomCurve3(pts),14,.0055,6,false)
})()
function garment(p,k,c,y=0,spec=null,worn=false,skipHanger=false){
 if(k>=10)return accessoryModel(p,k,c,y-.18)
 let g=group(p,0,y,0),trim=[c,cream,gold][spec?.trim??1]
 let fabric=textile(c,spec?.pattern??0,spec?.motif)
 let len=[.8,1,1.19][spec?.length??1]*([.58,.8,1.02,1.12,1.04,1.08][k]??.95), hem=[.238,.303,.303,.348,.292,.332][k]??.29
 if(!worn&&!skipHanger){
 for(let a of [-1,1])link(g,walnut,[0,.115,0],[a*.22,0,0],.018)
 mesh(g,hangerHookGeo,gold,0,0,0)
 }
 const edging=mesh(g,torusGeo(hem,.0042,5,20),trim,0,-len+.018,0)
 edging.rotation.x=pi/2;edging.scale.y=.45;edging.userData.hem=true
 if(k==1){
 drape(g,fabric,[[hem,-len],[.292,-len*.85],[.264,-len*.63],[.215,-len*.22],[.18,-.03],[.185,0]],.45,.089)
 cyl(g,trim,0,-.014,0,.192,.041,.089)
 for(let i=-1;i<=1;i++)box(g,c,i*.106,-.02,.079,.012,.051,.008)
 }else{
 drape(g,fabric,[[hem,-len],[hem-.008,-len+.036],[.22,-len*.68],[.174,-.292],[.19,-.22],[.215,-.12],[.219,-.04],[.195,.017],[.079,.068]],.46,.039)
 if(spec?.sleeve!==0)for(let a of [-1,1]){
 let arm=group(g,.189*a,-.026,0);arm.rotation.z=a*(spec?.sleeve===2?.21:.37)
 let l=spec?.sleeve===2?.57:.26
 drape(arm,fabric,[[.067,-l],[.072,-l+.03],[.075,-l*.49],[.083,-.045],[.051,.018],[.022,.025]],.92)
 cyl(arm,trim,0,-l,0,.068,.014,.064)
 }
 cyl(g,trim,0,.06,0,.085,.028,.049)
 const neckRim=mesh(g,torusGeo(.084,.0032,5,16),gold,0,.067,0)
 neckRim.rotation.x=pi/2;neckRim.scale.y=.58
 for(let a of [-1,1]){
 let lapel=box(g,trim,a*.052,.013,.069,.066,.099,.009);lapel.rotation.z=-a*.64
 }
 for(let i=0;i<5;i++){
 let b=k?.068:0,h=-.044-i*.08
 oval(g,gold,b,h,.105,.008,.009,.006)
 if(k===2){
 for(let side of [-1,1]){
 const knot=mesh(g,torusGeo(.009,.002,5,10),trim,b+side*.013,h,.106)
 knot.scale.set(1.44,.63,1)
 }
 }
 if(k)box(g,trim,b,h,.101,.046,.006,.008)
 }
 link(g,trim,[k?.068:0,-.38,.095],[k?.068:0,.023,.095],.003)
 if(!k){
 box(g,fabric,-.12,-.169,.093,.092,.102,.008)
 box(g,trim,-.12,-.12,.101,.095,.007,.006)
 }
 if(k===2)for(let n=0;n<3;n++){
 for(let a=0;a<5;a++){
 let v=a*1.257
 oval(g,trim,-.125+.016*sin(v),-.468-n*.064+.016*cos(v),.094,.008,.011,.004).rotation.z=-v
 }}
 if(k===3){
 cyl(g,gold,0,-.31,0,.192,.042,.092)
 for(const side of [-1,1])oval(g,trim,side*.045,-.315,.096,.042,.024,.014).rotation.z=side*.35
 }
 if(k===4){
 cyl(g,walnut,0,-.35,0,.205,.046,.098)
 box(g,gold,0,-.35,.102,.056,.038,.012)
 for(let i=0;i<4;i++)for(const side of [-1,1])oval(g,gold,side*.052,-.08-i*.095,.102,.009,.009,.006)
 }
 if(k===5){
 link(g,trim,[-.09,.04,.076],[.12,-.28,.098],.014)
 link(g,trim,[.09,.04,.076],[-.06,-.16,.092],.012)
 cyl(g,gold,0,-.32,0,.196,.056,.096)
 oval(g,'#66b59a',.055,-.43,.102,.018,.028,.008)
 link(g,gold,[.055,-.34,.101],[.055,-.49,.103],.003)
 }
 }
 drape(g,trim,[[hem+.001,-len-.003],[hem+.001,-len+.012]],.463,k===1?.08:.037)
 return g
}
function parcel(parent){
 let g=group(parent)
 bevelBox(g,'#b77a47',0,0,0,.69,.4,.48)
 bevelBox(g,'#e3b678',0,.2,0,.698,.018,.49)
 box(g,'#97643a',0,.212,0,.694,.009,.051)
 for(let x of [-.23,.23])box(g,'#d8a365',x,0,0,.039,.434,.495)
 label(g,'人 靠 衣 装',0,.035,.243,.375,.11,'#ecd4aa','#523723')
 label(g,'人 靠 衣 装',0,.222,.11,.31,.088,'#efe3c9','#422d22').rotation.x=-pi/2
 return g
}
const BAY_X=-4.85,BAY_Z=-2.52,BAY_STAND_X=-3.95,BAY_STAND_Z=-2.42
const storefront=group(scene),extension=group(scene),extension2=group(scene),extraCeiling=group(scene),extraCeiling2=group(scene),bayDock=group(scene,BAY_X,0,BAY_Z)
const deliveries=[]
let baySign
let packing=''
function receive(s){
 const fl=s.currentFloor??1
 bayDock.visible=fl!==0
 if(fl===0){
  const key='B1'
  if(key===packing)return
  packing=key
  baySign.visible=false
  deliveries.forEach(p=>{p.visible=false;p.userData.sku=-1;p.userData.ticket?.removeFromParent()})
  return
 }
 if(fl===1){
  const quantities=s.stock.slice()
  for(const q of s.orders)if(q.arrived)quantities[q.i]+=q.qty
  const key='1F|'+quantities.join()
  if(key===packing)return
  packing=key
  baySign.visible=quantities.some(Boolean)
  const waiting=quantities.map((n,i)=>i).filter(i=>quantities[i])
  deliveries.forEach((p,n)=>{
   const i=waiting[n]
   p.visible=i!==undefined;p.userData.sku=i;p.userData.extFloor=false
   p.userData.ticket?.removeFromParent()
   if(!p.visible)return
   const text=i<6?shortNames[i]:'原创 '+(i-5)
   p.userData.ticket=label(p,text,0,-.095,.251,.34,.117,sage)
  })
  return
 }
 // Upper floors (2F–7F): ONLY display waiting stock crates belonging to THIS floor's department (never other floors' boxes!)
 const fm=s.floorMeta?.[String(fl)]
 const zoneToDept={women:0,men:1,kids:2,acc:3,jewelry:4}
 const targetDept=fm?.zone in zoneToDept?zoneToDept[fm.zone]:-1
 const extStock=s.extStock||{}
 const waitingExt=[]
 if(targetDept>=0&&Array.isArray(BD?.CATALOG_200)){
  for(const it of BD.CATALOG_200){
   if(it.id<6||it.dept!==targetDept)continue
   if((extStock[String(it.id)]||extStock[it.id]||0)>0)waitingExt.push(it)
  }
 }
 const key=fl+'|'+targetDept+'|'+waitingExt.slice(0,3).map(x=>x.id).join(',')
 if(key===packing)return
 packing=key
 baySign.visible=waitingExt.length>0
 deliveries.forEach((p,n)=>{
  const it=waitingExt[n]
  p.visible=!!it;p.userData.sku=it?it.id:-1;p.userData.extFloor=true
  p.userData.ticket?.removeFromParent()
  if(!it)return
  const shortLbl=(it.name||'货箱').slice(0,5)
  p.userData.ticket=label(p,shortLbl,0,-.095,.251,.38,.117,sage)
 })
}
let depth=0
function extend(enabled,scale=0){
 depth=scale>=2?6:(enabled?3:0)
 storefront.position.z=depth
 extension.visible=depth>=3
 extension2.visible=depth>=6
 extraCeiling.visible=depth>=3
 extraCeiling2.visible=depth>=6
}
function addBay(){
 mesh(extension,plane,bayStone,0,0,6.5,12,3).rotation.x=-pi/2
 box(extraCeiling,cream,0,3.86,6.48,12,.12,3.1)
 for(let x of [-5.96,5.96]){
 box(extension,wood,x,1.93,6.48,.12,3.86,3.1)
 for(let n=0;n<12;n++)box(extension,walnut,x*.985,1.8,5.14+n*.24,.08,3.6,.052)
 cyl(extraCeiling,lamp,x*.52,3.74,6.5,.31,.095)
 }
 mesh(extension2,plane,bayStone,0,0,9.5,12,3).rotation.x=-pi/2
 box(extraCeiling2,cream,0,3.86,9.48,12,.12,3.1)
 for(let x of [-5.96,5.96]){
 box(extension2,wood,x,1.93,9.48,.12,3.86,3.1)
 for(let n=0;n<12;n++)box(extension2,gold,x*.985,1.8,8.14+n*.24,.06,3.6,.042)
 cyl(extraCeiling2,lamp,x*.52,3.74,9.5,.31,.095)
 }
 for(const [wing,mid] of [[extension,6.5],[extension2,9.5]]){
  for(const side of [-1,1]){
   const wall=group(wing,side*5.8,0,mid)
   wall.rotation.y=-side*pi/2
   // Wall-mounted sample shelves stay beyond the walkable envelope.
   box(wall,panelFinish,0,1.54,0,2.4,1.05,.08)
   for(const y of [1,1.57,2.09]){
    bevelBox(wall,wood,0,y,.21,2.49,.045,.45)
    box(wall,lamp,0,y-.026,.38,2.39,.016,.024)
   }
   for(let j=-2;j<=2;j++){
    foldedStack(wall,j*.45,1.023,.24,3,j+2)
    ribbonBox(wall,j*.45,1.595,.24,j+3)
   }
  }
  batch(wing,true)
  shadows(wing)
 }
 // Back-of-house receiving pallet plinth (beveled walnut & brushed brass) tucked neatly out of the entrance sightline.
 shade(bayDock,0,0,1.08,1.22,.008)
 bevelBox(bayDock,walnut,0,.042,0,.76,.084,.96)
 bevelBox(bayDock,trimFinish,0,.086,0,.78,.014,.98)
 for(const sz of [-.38,.38])bevelBox(bayDock,gold,0,.016,sz,.72,.032,.07)
 batch(bayDock,true);shadows(bayDock)
 for(let i=0;i<3;i++){
 let p=parcel(scene);p.position.set(BAY_X,.288+i*.43,BAY_Z);p.rotation.y=pi/2
 p.visible=false
 p.traverse(m=>m.userData.racked=true);deliveries.push(p)
 }
 baySign=label(scene,'后 场 收 货',BAY_X,1.54,BAY_Z,.66,.16,sage)
 baySign.rotation.y=pi/2
}


const displayItems=[],inspectOnlyItems=[],priceTags=[],allPriceTags=[],decorDisposers=[]
function rack(p,k,count,price,live=true){
 shade(p,0,0,2.85,1.38)
 if(propGLBs.rack){
  const rk=groundObject(clonePropGLB(propGLBs.rack),0)
  // Physically remove decorative dresses on dynamic SKU racks so batch(decor) can NEVER resurrect them!
  const toStrip=[]
  rk.traverse(o=>{if(o.name&&(o.name.startsWith('Pick_RackDress_')||o.name.startsWith('RackDress')||o.name.startsWith('RackHanger')))toStrip.push(o)})
  for(const o of toStrip)o.removeFromParent()
  p.add(rk)
 }else{
  bevelBox(p,wood,0,.085,0,2,.15,.79);bevelBox(p,gold,0,.17,0,1.96,.028,.76)
  for(let a of [-.91,.91]){
  cyl(p,gold,a,.935,0,.026,1.56);oval(p,gold,a,1.73,0,.044,.044,.044)
  }
  link(p,gold,[-.92,1.64,0],[.92,1.64,0],.024)
 }
 for(let i=0;i<count;i++){
 const gx=count===1?0:-.66+1.32*i/(count-1)
 const ext=p.userData.goods?.[i]
 const useSharedHanger=!(ext&&ext.kind===1&&/裤/.test(ext.name))
 if(useSharedHanger){
  const hh=group(p,gx,1.442,0);hh.rotation.y=-.58
  hangingHanger(hh,ext?.dept===1?.235:ext?.dept===2?.19:.22,ext?.dept===2?'#d4a678':walnut)
 }
 let g=group(p,gx,1.442,0);g.rotation.y=-.58
 if(ext)displayApparel(g,ext,useSharedHanger)
 else {let spec=data.shop.designs[k];garment(g,spec?.kind??k,spec?.color||palettes[k%6][i%8],0,spec,false,useSharedHanger)}
 batch(g,true);g.traverse(m=>m.userData.racked=true)
 if(live)displayItems.push({node:g,k,inspectSku:ext?.id,home:g.position.clone()})
 else inspectOnlyItems.push({node:g,k,label:shortNames[k%6]||'精选成衣'})
 }
 if(!live||k<0)return
 const tagGroup=group(p,0,1.88,0)
 cyl(tagGroup,gold,0,-.065,0,.012,.06)
 for(let a of [0,pi]){
 let g=group(tagGroup);g.rotation.y=a
 box(g,gold,0,.02,0,.58,.15,.026)
 const plate=label(g,(k>=6?window.itemName(k):shortNames[k])+'  ¥'+price,0,.02,.016,.55,.13,'#f6f1e7','#2c2620')
 plate.userData.sku=k;allPriceTags.push(plate)
 if(k>=6)priceTags.push(plate)
 }
 addDecorProx(tagGroup,1,1,2.25,1)
}
const fitting=[],curtains=[],furnishings=[],storyStars=[]
let fittingRugMat=null,fittingRugMesh=null
function prop(place,x,y,z,turn=0){
 const p=group(scene,x,y,z);p.rotation.y=turn;p.userData.place=place
 furnishings.push(p);return p
}
const main=group(scene), legacyRoom=group(scene), archShell=group(scene), ceiling=group(scene), decor=group(scene), structure=group(scene)
const archCounter=group(scene), archChandelier=group(scene), archFitting=group(scene), archTailor=group(scene), archFacade=group(storefront), archStreetLamps=group(storefront), archBenches=group(storefront)
// One finish per architectural surface. A theme change recolours the existing
// instances, including the extended bays, without rebuilding their geometry.
const panelFinish=new T.MeshStandardMaterial({color:'#e5dfd4',roughness:.90})
const trimFinish=new T.MeshStandardMaterial({color:'#c4a468',roughness:.36,metalness:.72})
const bayHbAlbedo=pbrLib.MAT.calMaps.hbAlbedo.clone();bayHbAlbedo.repeat.set(5,1.6);bayHbAlbedo.needsUpdate=true
const bayHbNorm=pbrLib.MAT.calMaps.hbNorm.clone();bayHbNorm.repeat.set(5,1.6);bayHbNorm.needsUpdate=true
const bayHbRough=pbrLib.MAT.calMaps.hbRough.clone();bayHbRough.repeat.set(5,1.6);bayHbRough.needsUpdate=true
const bayMarbleAlbedo=pbrLib.MAT.calMaps.marbleTileAlbedo.clone();bayMarbleAlbedo.repeat.set(4,1.3);bayMarbleAlbedo.needsUpdate=true
const bayMarbleNorm=pbrLib.MAT.calMaps.marbleTileNorm.clone();bayMarbleNorm.repeat.set(4,1.3);bayMarbleNorm.needsUpdate=true
const bayStone=stone.clone()
bayStone.map=bayHbAlbedo;bayStone.normalMap=bayHbNorm;bayStone.roughnessMap=bayHbRough
const fittingMirror=new T.MeshStandardMaterial({color:'#e4e8e6',metalness:.92,roughness:.10})
const linen=['#e6dfd3','#d5c8b6','#c2b59f','#a4a092','#888378','#b89f8d']
const entryDoors=[]
const rugFace=new T.MeshStandardMaterial({roughness:.94,map:texture(512,256,(c,w,h)=>{
 c.fillStyle='#ebe3d4';c.fillRect(0,0,w,h)
 for(let y=0;y<h;y+=4){c.fillStyle='rgba(120,104,84,0.06)';c.fillRect(0,y,w,1)}
 c.strokeStyle='#b8965d';c.lineWidth=3
 for(const edge of [12,18])c.strokeRect(edge,edge,w-edge*2,h-edge*2)
 c.fillStyle='#3a3128';c.textAlign='center';c.font='600 40px Georgia,"Songti SC",serif'
 c.fillText('F L E U R',256,126)
 c.font='17px Georgia';c.fillStyle='#78654d';c.fillText('CHUNRI ATELIER  ·  春日街高定馆',256,166)
})})
function aisle(p,z,length){
 for(const side of [-1,1]){
  box(p,panelFinish,1.25*side,.003,z,.095,.004,length)
  for(const x of [1.19,1.31])box(p,trimFinish,side*x,.006,z,.022,.006,length)
  for(let j=.5;j<length;j++)box(p,trimFinish,side*1.25,.008,z-length/2+j,.063,.004,.063).rotation.y=pi/4
 }
}
function foldedStack(p,x,y,z,count,offset){
 // Rolled front edge, folded face and alternating colourways.
 for(let j=0;j<count;j++){
  const c=linen[(j+offset)%linen.length],cy=y+.042+j*.083
  box(p,c,x,cy,z-.02,.392,.079,.34)
  cyl(p,c,x,cy,z+.15,.04,.389).rotation.z=pi/2
 }
 box(p,cream,x+.098,y+count*.083-.036,z+.19,.045,.054,.012)
}
function ribbonBox(p,x,y,z,variation){
 const c=variation%2?cream:panelFinish
 const h=.17+(variation%3)*.055
 box(p,c,x,y+h*.5,z,.395,h,.31)
 box(p,c,x,y+h,z,.413,.042,.325)
 box(p,trimFinish,x,y+h*.51,z,.034,h+.049,.336)
 box(p,trimFinish,x,y+h+.024,z,.405,.008,.028)
}
function stockAlcove(p,index){
 // Distinguish fixed sample storage from live, individually priced racks.
 for(let j=-2;j<=2;j++){
  foldedStack(p,j*.485,.456,.344,3+(j+2+index)%3,index+j+2)
  if((j+index)%2)ribbonBox(p,j*.485,2.596,.328,index+j+2)
  else{
   const x=j*.485
   box(p,panelFinish,x,2.756,.344,.374,.32,.195)
   box(p,trimFinish,x,2.761,.444,.1,.057,.006)
   for(const s of [-1,1])link(p,trimFinish,[x+s*.087,2.919,.422],[x,3.03,.422],.009)
  }
 }
 // Curated travertine ceramic amphora + dried stems on alternate shelf ledges
 const vx=(index%2?1:-1)*1.02
 form(p,index%2?'#dfd3c1':'#c6a791',[[.055,0],[.095,.055],[.105,.135],[.064,.225],[.045,.275],[.062,.315]],vx,2.596,.36,.95)
 for(let st=0;st<3;st++)link(p,'#9d8364',[vx,2.88,.36],[vx+(st-1)*.075,3.08+st*.022,.36+(st%2?.04:-.03)],.0055)
 for(let j=-1;j<=1;j++){
  box(p,walnut,j*.89,.212,.597,.878,.327,.022)
  box(p,wood,j*.89,.212,.614,.848,.3,.019)
  box(p,trimFinish,j*.89,.25,.648,.198,.024,.038)
 }
}
function frontWindows(){
 const glass=new T.MeshStandardMaterial({color:'#bee9ea',transparent:true,opacity:.12,roughness:.08,metalness:.17,depthWrite:false,envMapIntensity:1.5})
 box(storefront,ink,0,2.83,4.86,2.15,.19,.22)
 box(storefront,lamp,0,2.73,4.825,1.91,.018,.09)
 box(storefront,rubberMat,0,2.78,4.73,.26,.088,.06)
 mesh(storefront,plane,rugFace,0,.016,4.4,1.78,.92).rotation.x=-pi/2
 for(const side of [-1,1]){
  const door=group(storefront,side*.49,0,4.798)
  box(door,glass,0,1.36,0,.974,2.67,.027)
  for(const x of [-.478,.478])box(door,ink,x,1.36,0,.024,2.68,.046)
  for(const y of [.07,2.68])box(door,gold,0,y,0,.98,.07,.05)
  for(const y of [.93,1.01])box(door,gold,0,y,0,.95,.018,.034)
  for(let j=-2;j<=2;j++)box(door,cream,j*.115,1.24,0,.044,.044,.031).rotation.z=pi/4
  batch(door)
  // Exclude moving parts from the fixed façade batch.
  door.traverse(m=>m.userData.racked=true)
  entryDoors.push(door)
  // Shallow projecting display cases fit outside the escalator and the lift.
  const v=group(storefront,side*3.706,0,5.11)
  bevelBox(v,walnut,0,.295,0,1.22,.57,.39)
  bevelBox(v,gold,0,.581,0,1.24,.032,.41)
  bevelBox(v,cream,0,.622,0,1.2,.054,.376)
  box(v,sage,0,1.773,-.159,1.18,2.24,.035)
  for(const x of [-.595,.595]){
   box(v,gold,x,1.713,.191,.019,2.3,.026)
   box(v,gold,x*.825,1.5,-.123,.021,1.68,.012)
  }
  mesh(v,new T.TorusGeometry(.491,.012,6,32,pi),gold,0,2.34,-.123)
  box(v,lamp,0,2.876,.079,1.16,.03,.16)
  box(v,glass,0,1.73,.21,1.2,2.29,.018)
  const mannequin=group(v,0,.649,.024)
  mannequin.scale.setScalar(1.08)
  cyl(mannequin,walnut,0,.028,0,.2,.056,.122)
  cyl(mannequin,gold,0,.67,0,.018,1.3)
  cyl(mannequin,cream,0,1.4,0,.066,.153,.053)
  cyl(mannequin,gold,0,1.48,0,.072,.018,.059)
  garment(mannequin,side===1?2:4,side===1?'#b24144':'#dfb176',1.32,{trim:2,pattern:side===1?2:0,sleeve:side===1?1:2},true)
  if(side<0){
   cyl(mannequin,walnut,0,1.012,0,.198,.044,.103)
   box(mannequin,gold,0,1.012,.106,.072,.05,.01)
  }
 }
}
function senseEntrance(dt){
 const near=p=>Math.abs(p.x)<1.23&&Math.abs(p.z-depth-4.798)<1.52
 let open=near(player)
 if(!open)for(const visitors of [walkers,peers]){
  for(const w of visitors.values())if(w.root.visible&&near(w.root.position)){open=true;break}
  if(open)break
 }
 if(!open)open=transitShoppers.some(w=>w.av.root.visible&&near(w.av.root.position))
 const x=T.MathUtils.lerp(entryDoors[1].position.x,open?1.505:.49,1-Math.exp(-(open?12:5)*dt))
 entryDoors[0].position.x=-x
 entryDoors[1].position.x=x
}
// A continuous pleated panel shares its UVs and seam profile with the moving hem.
function fittingPanel(parent,side){
 const cols=80,rows=18,positions=[],uv=[],tri=[]
 function sample(u,v){
  const phase=u*8*pi+.19*v*v*sin(5*u)
  return [-side*(.003+u*.654),2.203-v*2.09+.008*v*v*cos(phase),
   (.041+.013*v)*sin(phase)+.008*sin(phase*2)+.018*v*v]
 }
 for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
  const u=x/cols,v=y/rows
  positions.push(...sample(u,v));uv.push(u,1-v)
  if(x&&y){
   const i=y*(cols+1)+x,j=i-cols-1
   if(side>0)tri.push(j-1,j,i,j-1,i,i-1)
   else tri.push(j-1,i,j,j-1,i-1,i)
  }
 }
 const cloth=new T.BufferGeometry()
 cloth.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 cloth.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 cloth.setIndex(tri);cloth.computeVertexNormals()
 mesh(parent,cloth,pbrLib.MAT.oatmealLinen,0,0,0)
 for(const v of [.025,.968,.976]){
  const path=new T.CatmullRomCurve3(Array.from({length:cols+1},(_,i)=>new V(...sample(i/cols,v))))
  mesh(parent,new T.TubeGeometry(path,80,.0035,5,false),v===.976?trimFinish:'#a48869',0,0,.003)
 }
 for(let n=0;n<8;n++){
  const x=-side*(.041+n*.081)
  box(parent,trimFinish,x,2.265,0,.036,.033,.041)
  cyl(parent,gold,x,2.228,0,.007,.055)
  box(parent,'#b49774',x,2.199,0,.03,.027,.025)
 }
}
// Rounded concentric profiles follow the imported glass and are shared between floor rebuilds.
const mirrorEdges=[.365,.389].map((r,i)=>{
 const path=new T.CurvePath()
 path.add(new T.LineCurve3(new V(-r,.07,0),new V(-r,1.65,0)))
 for(let j=0;j<32;j++){
  const point=k=>new V(-r*cos(pi*k/32),1.65+r*sin(pi*k/32),0)
  path.add(new T.LineCurve3(point(j),point(j+1)))
 }
 path.add(new T.LineCurve3(new V(r,1.65,0),new V(r,.07,0)))
 return new T.TubeGeometry(path,160,i?.009:.005,8,false)
})
// One small planar reflection shared by the closest front-facing shop mirror.
const mirrors=[],reflectionEye=new T.PerspectiveCamera()
const silver=new T.MeshBasicMaterial({color:'#d9ded7'})
const mirrorSurface=(()=>{
 const outline=new T.Shape()
 outline.moveTo(-.355,.065);outline.lineTo(.355,.065);outline.lineTo(.355,1.65)
 outline.absarc(0,1.65,.355,0,pi,false);outline.closePath()
 const geo=new T.ShapeGeometry(outline,32)
 const {position:p,uv}=geo.attributes
 for(let i=0;i<p.count;i++)uv.setXY(i,.5-p.getX(i)/.71,(p.getY(i)-.065)/1.94)
 return geo
})()
let reflectionTarget,reflectionMaterial,reflected,lastReflection=-Infinity
const _mirrorCenter=new V(),_mirrorEye=new V(),_mirrorAt=new V(),_mirrorCamPos=new V()
function reflectShop(view,now){
 if(!mirrors.length||work.active()||edit)return
 let selected=null,best=3.65
 const center=_mirrorCenter,eye=_mirrorEye,at=view.getWorldPosition(_mirrorAt)
 for(const m of mirrors){
  const distance=m.localToWorld(center.set(0,1.1,0)).distanceTo(at)
  if(distance>best||m.worldToLocal(eye.copy(at)).z<.18)continue
  center.project(view)
  if(center.z< -1||center.z>1||Math.abs(center.x)>1.22||Math.abs(center.y)>1.6)continue
  selected=m;best=distance
 }
 if(reflected&&reflected!==selected)reflected.material=silver
 if(!selected){reflected=null;return}
 const changed=selected!==reflected
 const interval=lowMemory?(walkingInput?900:600):(walkingInput?650:380)
 if(!changed&&now-lastReflection<interval)return
 lastReflection=now
 if(!reflectionTarget)reflectionTarget=new T.WebGLRenderTarget(lowMemory?96:144,lowMemory?240:360)
 const m=selected
 m.worldToLocal(eye.copy(at))
 reflectionEye.position.copy(m.localToWorld(_mirrorCamPos.set(eye.x,eye.y,-eye.z)))
 m.getWorldQuaternion(reflectionEye.quaternion)
 reflectionEye.rotateY(pi)
 reflectionEye.near=eye.z
 reflectionEye.far=36
 // The glass itself is the off-axis near plane, clipping the wall behind it.
 reflectionEye.projectionMatrix.makePerspective(eye.x-.355,eye.x+.355,2.005-eye.y,.065-eye.y,eye.z,36)
 reflectionEye.projectionMatrixInverse.copy(reflectionEye.projectionMatrix).invert()
 const old=R.getRenderTarget(),shadowUpdate=R.shadowMap.autoUpdate,shadowNeeds=R.shadowMap.needsUpdate
 const hiddenStreet=[]
 for(const sw of streetWalkers){if(sw.av?.root?.visible){sw.av.root.visible=false;hiddenStreet.push(sw.av.root)}}
 m.visible=false;R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=false
 try{
  R.setRenderTarget(reflectionTarget);R.render(scene,reflectionEye)
 }finally{
  R.setRenderTarget(old);R.shadowMap.autoUpdate=shadowUpdate;R.shadowMap.needsUpdate=shadowNeeds;m.visible=true
  for(const r of hiddenStreet)r.visible=true
 }
 if(!reflectionMaterial)reflectionMaterial=new T.MeshBasicMaterial({map:reflectionTarget.texture})
 m.material=reflectionMaterial;reflected=m
}
function room(){
 mesh(main,plane,stone,0,0,0,12,10).rotation.x=-pi/2
 // Subtle architectural wall-base Ambient Occlusion strips & warm chandelier floor pools
 const aoBack=mesh(main,plane,floorAOMat,0,.004,-4.55,11.4,.95);aoBack.rotation.x=-pi/2
 for(const side of [-1,1]){
  const aoSide=mesh(main,plane,floorAOMat,side*5.22,.004,0,10,.9);aoSide.rotation.set(-pi/2,0,side*pi/2,'YXZ')
 }
 for(const [px,pz,pw,pd] of [[0,-1.1,5.2,4.4],[0,1.8,5.4,4.4],[-2.6,3.2,3.6,3.2],[2.6,3.2,3.6,3.2]]){
  mesh(main,plane,lightPoolMat,px,.007,pz,pw,pd).rotation.x=-pi/2
 }
 box(ceiling,'#f0ece4',0,3.87,0,12,.12,10)
 for(let z of [-3,-.3,2.75]){
 box(ceiling,ink,0,3.76,z,11,.07,.072)
 for(let x of [-4,-2,0,2,4]){
 const spot=group(ceiling,x,3.727,z)
 spot.rotation.z=x*.074
 cyl(spot,ink,0,-.115,0,.09,.24)
 cyl(spot,trimFinish,0,-.215,0,.093,.023)
 cyl(spot,lamp,0,-.24,0,.079,.018)
 }
 }
 for(let x of [-1.44,1.44]){
 cyl(ceiling,gold,x,3.27,-3.35,.008,1.14)
 cyl(ceiling,gold,x,2.845,-3.35,.056,.136)
 oval(ceiling,lamp,x,2.68,-3.35,.146,.15,.146)
 }
 for(let side of [-1,1]){
 let g=group(legacyRoom,side*5.97,0,0);g.rotation.y=-side*pi/2
 box(g,'#ece7de',0,1.9,0,10,3.8,.12)
 for(let j=-1;j<2;j++){
 let shelf=group(g,j*2.89,0,.08)
 box(shelf,wood,0,1.62,0,2.85,3.22,.08)
 box(shelf,'#e4ded3',0,1.64,.045,2.72,3.1,.05)
 for(let a of [-1.395,1.395])box(shelf,wood,a,1.6,.29,.08,3.2,.59)
 for(let y of [.42,1,2.56,3.17]){
 box(shelf,wood,0,y,.32,2.86,.07,.62)
 box(shelf,lamp,0,y-.04,.54,2.75,.026,.036)
 }
 box(shelf,wood,0,.21,.3,2.78,.41,.57)
 box(shelf,panelFinish,0,1.78,.101,2.54,1.39,.032)
 for(let a of [-1,1]){
 box(shelf,trimFinish,a*1.22,1.78,.13,.019,1.32,.015)
 box(shelf,trimFinish,0,1.78+a*.65,.13,2.44,.019,.015)
 }
 const titles=side===1?['楼 层 导 览','品 牌 工 坊','']:['专 属 委 托','创 意 选 品','成 长 手 册']
 if(titles[j+1])label(shelf,titles[j+1],0,2.237,.13,1.66,.216,'#253a34')
 stockAlcove(shelf,j+(side===1?4:1))
 }
 }
 // Counter and terminal (Blender fluted-oak & marble GLB swaps cleanly into archCounter)
 shade(main,0,-3.46,4.9,2.35)
 box(archCounter,walnut,0,.49,-3.48,3.12,.98,.87)
 for(let i=-25;i<=25;i++)box(archCounter,wood,i*.06,.51,-3.022,.043,.88,.07)
 box(archCounter,gold,0,.09,-3.47,3.18,.07,.99)
 box(archCounter,lamp,0,.952,-3,3.1,.018,.039)
 box(archCounter,trimFinish,0,.989,-3.48,3.345,.017,1.05)
 box(archCounter,cream,0,1.02,-3.48,3.31,.11,1.04)
 const concierge=prop('service_desk',.26,1.075,-3.10)
 box(concierge,gold,0,.018,0,.44,.036,.12)
 proxLabel(concierge,'礼宾服务',0,.12,.018,.42,.155,'#174a43','#fff0c5',3.4)
 const pc=prop('电脑',.92,1.075,-3.44)
 shade(pc,.06,.06,.82,.61,.004)
 box(pc,ink,0,.022,0,.42,.04,.25)
 cyl(pc,gold,0,.151,0,.039,.26)
 box(pc,ink,0,.383,0,.82,.534,.067)
 box(pc,'#295752',0,.385,.036,.762,.481,.014)
 label(pc,'人 靠 衣 装   /   店务电脑',0,.517,.046,.654,.11,'#153833')
 label(pc,'选 款 订 货',0,.266,.047,.53,.096,'#eecb85','#42301f')
 for(let i=0;i<3;i++){
 const item=garment(pc,i,palettes[i][1],.442)
 item.scale.setScalar(.108);item.position.set((i-1)*.168,.441,.066)
 }
 box(pc,ink,-.018,.023,.261,.58,.032,.149)
 for(let i=0;i<11;i++)for(let j=0;j<3;j++)box(pc,'#857965',-.266+i*.049,.044,.217+j*.041,.039,.012,.03)
 oval(pc,ink,.37,.035,.257,.045,.033,.068)
 batch(pc)
 const bell=prop('高峰',-.06,1.075,-3.44)
 cyl(bell,ink,0,.024,0,.136,.046)
 oval(bell,gold,0,.061,0,.116,.079,.116)
 cyl(bell,walnut,0,.14,0,.019,.049)
 cyl(bell,gold,0,.172,0,.048,.014)
 proxLabel(bell,'高峰铃',0,.23,0,.24,.074,sage,'#ffe6a6',3.2)
 const tagger=prop('定价',-.38,1.075,-3.46)
 box(tagger,walnut,0,.022,0,.26,.044,.16)
 for(const s of [-.095,.095])cyl(tagger,gold,s,.135,0,.01,.21)
 link(tagger,gold,[-.1,.235,0],[.1,.235,0],.011)
 for(let i=0;i<3;i++){
 const tx=(i-1)*.062
 box(tagger,['#f5e4c2','#e9b6a4','#b6d8cc'][i],tx,.145,.006,.048,.084,.01)
 oval(tagger,gold,tx,.175,.012,.007,.007,.005)
 }
 proxLabel(tagger,'价签',0,.285,0,.21,.072,'#5c3b20','#ffe8ad',3.2)
 const phone=prop('联机',-1.04,1.075,-3.40)
 box(phone,sage,0,.045,0,.29,.09,.23)
 cyl(phone,gold,0,.055,.118,.052,.016).rotation.x=pi/2
 cyl(phone,cream,0,.055,.127,.034,.008).rotation.x=pi/2
 for(const s of [-.075,.075])oval(phone,gold,s,.105,-.02,.042,.034,.042)
 box(phone,ink,0,.145,0,.35,.052,.066)
 for(const side of [-1,1])oval(phone,ink,.14*side,.112,0,.058,.048,.052)
 proxLabel(phone,'好友协作',0,.215,0,.28,.072,'#18352f','#ffe49e',3.2)
 const book=prop('经营',-.70,1.075,-3.40)
 box(book,'#7c3d2b',0,.028,0,.34,.048,.38)
 box(book,cream,-.072,.056,0,.14,.016,.33)
 box(book,cream,.072,.056,0,.14,.016,.33)
 box(book,'#b53b2c',0,.064,.04,.018,.008,.31)
 for(let c=0;c<4;c++)cyl(book,gold,.13,.068+c*.014,.11,.028,.011)
 proxLabel(book,'账本',0,.15,0,.22,.072,'#753721','#ffe8b0',3.2)
 const toolkit=prop('edit',-5.18,1.04,1.05,pi/2)
 box(toolkit,sage,0,.112,0,.64,.29,.42)
 box(toolkit,gold,0,.228,0,.655,.027,.431)
 for(let sign of [-1,1])cyl(toolkit,gold,sign*.128,.307,0,.015,.122)
 link(toolkit,ink,[-.13,.366,0],[.13,.366,0],.025)
 cyl(toolkit,walnut,-.18,.31,-.06,.018,.26).rotation.z=.32
 box(toolkit,'#d79e65',-.23,.43,-.06,.11,.052,.052)
 cyl(toolkit,gold,.18,.3,-.05,.014,.22).rotation.z=-.28
 cyl(toolkit,'#f4d48c',.23,.4,-.05,.034,.14).rotation.z=pi/2
 proxLabel(toolkit,'装修布局',0,.115,.22,.38,.11,'#1b3932','#ffe5a4',3.5)
 const tillRoll=prop('日报',1.42,1.075,-3.30)
 box(tillRoll,ink,0,.082,0,.26,.165,.24)
 box(tillRoll,'#55d694',-.08,.14,.122,.022,.022,.01)
 box(tillRoll,white,0,.224,.017,.166,.2,.008)
 proxLabel(tillRoll,'日报',0,.26,.024,.15,.064,'#f9edcd','#3b2d20',3.2)
 for(let i=0;i<3;i++)box(tillRoll,sage,0,.205-i*.022,.024,.106,.006,.004)
 const flyer=prop('商城',-5.2,1.04,-1.04,pi/2)
 for(const s of [-.24,.24])link(flyer,walnut,[s,0,.18],[s*.85,.56,-.06],.022)
 link(flyer,walnut,[0,0,-.22],[0,.54,-.06],.022)
 box(flyer,wood,0,.32,.04,.78,.54,.06)
 box(flyer,cream,-.17,.33,.076,.31,.42,.018)
 box(flyer,cream,.17,.33,.076,.31,.42,.018)
 for(let k=0;k<3;k++)box(flyer,['#d77d68','#58839b','#bf804c'][k],-.25+k*.085,.35,.09,.065,.12,.012)
 box(flyer,sage,.17,.34,.09,.22,.16,.012)
 box(flyer,gold,.17,.44,.09,.22,.02,.014)
 proxLabel(flyer,'货源与设施',0,.63,.06,.66,.14,sage,'#ffe6a6',3.6)
 const storyBoard=prop('剧情',-5.18,1.16,-3.05,pi/2)
 box(storyBoard,walnut,0,.25,0,.72,.52,.07)
 const radio=prop('audio',5.12,1.26,.46,-pi/2)
 box(radio,walnut,0,0,0,.73,.42,.20)
 box(radio,gold,0,0,.105,.67,.36,.018)
 box(radio,sage,0,0,.12,.63,.32,.02)
 for(const x of [-.2,.2]){
  const speaker=cyl(radio,'#30291e',x,0,.148,.18,.035)
  speaker.rotation.x=pi/2
 }
 label(radio,'♫',0,.01,.16,.14,.18,'','#ffe9aa')
 const dimmer=prop('ambiance',5.18,1.38,-1.1,-pi/2)
 box(dimmer,walnut,0,0,0,.46,.56,.06)
 box(dimmer,gold,0,0,.035,.4,.5,.012)
 for(let n=0;n<4;n++)oval(dimmer,['#fff0c2','#ffb866','#7da2ff','#ffb6d2'][n],-.11+(n%2)*.22,.08-Math.floor(n/2)*.18,.048,.052,.052,.02)
 proxLabel(dimmer,'光影与风格',0,.34,.04,.52,.12,sage,'#ffe6a6',3.5)
 const floorPanel=prop('floors',5.18,1.38,-2.35,-pi/2)
 box(floorPanel,ink,0,0,0,.42,.62,.06)
 box(floorPanel,gold,0,0,.032,.36,.56,.012)
 for(let f=0;f<3;f++)oval(floorPanel,f===0?'#8ef2bd':'#ffe39b',0,.14-f*.14,.046,.042,.042,.016)
 proxLabel(floorPanel,'楼层与电梯',0,.38,.04,.50,.12,'#1a443b','#ffe7a8',3.5)
 const staffDesk=prop('staff',-1.36,1.075,-3.38)
 box(staffDesk,walnut,0,.04,0,.28,.08,.2)
 box(staffDesk,gold,0,.11,0,.24,.08,.03)
 proxLabel(staffDesk,'员工',0,.205,0,.22,.072,'#215145','#ffe8ad',3.2)
 const commBoard=prop('commissions',-5.18,1.32,2.6,pi/2)
 box(commBoard,walnut,0,0,0,.64,.5,.06)
 box(commBoard,'#f4e5c8',0,0,.034,.56,.42,.012)
 oval(commBoard,'#b53b3b',0,-.08,.046,.055,.055,.016)
 proxLabel(commBoard,'VIP 委托',0,.32,.04,.52,.12,'#5c3522','#ffe6a6',3.5)
 const runwayProp=prop('fashion_show',5.36,1.04,2.02,-pi/2)
 box(runwayProp,walnut,0,.04,0,.44,.08,.56)
 box(runwayProp,gold,0,.085,0,.46,.014,.58)
 for(const s of [-.16,.16])cyl(runwayProp,gold,s,.28,0,.015,.42)
 link(runwayProp,gold,[-.16,.48,0],[.16,.48,0],.017)
 box(runwayProp,pbrLib.MAT_EXTRA.emeraldVelvet,0,.28,0,.30,.36,.024)
 proxLabel(runwayProp,'主题活动',0,.58,0,.44,.12,'#6d2638','#ffe8ad',3.5)
 box(storyBoard,gold,0,.25,.036,.66,.46,.012)
 proxLabel(storyBoard,'荣誉指引',0,.34,.052,.52,.13,'#5c3522','#ffe6a8',3.5)
 for(let st=0;st<5;st++){
 const starMesh=oval(storyBoard,new T.MeshStandardMaterial({color:'#6a5c4a',roughness:.35,metalness:.4}),(st-2)*.11,.15,.058,.038,.038,.014)
 storyStars.push(starMesh)
 }
 const branchModel=prop('分店',5.36,1.04,-.05,-pi/2)
 box(branchModel,walnut,0,.035,0,.78,.07,.48)
 box(branchModel,cream,0,.26,-.02,.62,.38,.32)
 box(branchModel,sage,0,.47,-.02,.66,.09,.36)
 for(let a=-3;a<=3;a++)box(branchModel,a%2?sage:'#f5e2ba',a*.088,.37,.17,.086,.032,.14).rotation.x=.26
 box(branchModel,'#78a7a3',-.16,.21,.146,.18,.18,.016)
 box(branchModel,'#78a7a3',.16,.21,.146,.18,.18,.016)
 box(branchModel,walnut,0,.18,.146,.1,.22,.018)
 proxLabel(branchModel,'连锁分店',0,.62,.02,.48,.13,sage,'#ffe8aa',3.5)
 const pitchStand=prop('推销',5.36,1.04,.92,-pi/2)
 cyl(pitchStand,walnut,0,.03,0,.24,.06)
 cyl(pitchStand,gold,0,.38,0,.022,.68)
 link(pitchStand,gold,[-.22,.7,0],[.22,.7,0],.018)
 const pitchSample=garment(pitchStand,0,'#d77d68',.64)
 pitchSample.scale.setScalar(.42)
 proxLabel(pitchStand,'穿搭推荐',0,.86,0,.44,.12,'#6a3d24','#ffebb4',3.5)
 label(main,'收 银 台',0,.61,-2.956,1.10,.26,'#f6f1e7','#2c2620')
 const vase=group(main,-1.39,1.07,-3.53);plant(vase,0,0,.27)
 for(let i=0;i<2;i++){
 const fx=3.05+i*1.45
 let g=group(archFitting,fx,0,-4.14)
 box(g,wood,0,1.37,-.72,1.43,2.74,.12)
 for(let x of [-.71,.71])box(g,wood,x,1.34,0,.06,2.68,1.54)
 box(g,wood,0,2.68,0,1.46,.14,1.54)
 box(g,panelFinish,0,2.54,.778,1.427,.41,.091)
 box(g,trimFinish,0,2.756,.796,1.448,.027,.135)
 box(g,trimFinish,0,2.327,.801,1.433,.02,.126)
 box(g,trimFinish,0,1.325,-.635,.86,2.2,.029)
 box(g,fittingMirror,0,1.325,-.61,.81,2.12,.023)
 box(g,walnut,0,.04,0,1.39,.08,1.5)
 box(g,lamp,0,2.587,0,.52,.037,.35)
 for(const side of [-1,1]){
  box(g,walnut,side*.685,1.175,.782,.07,2.35,.098)
  box(g,lamp,side*.685,1.172,.836,.026,2.11,.013)
  box(g,trimFinish,side*.544,1.443,-.6,.067,.127,.048)
  link(g,trimFinish,[side*.544,1.423,-.59],[side*.544,1.496,-.502],.024)
 }
 // Keep the rail in the fixed wall assembly across the GLB swap.
 box(main,walnut,fx,2.309,-3.446,1.376,.056,.092)
 for(const dz of [-.026,.026])box(main,trimFinish,fx,2.283,-3.446+dz,1.35,.021,.015)
 for(const end of [-1,1])box(main,gold,fx+.659*end,2.287,-3.445,.037,.08,.101)
 const fLabelHost=group(main,fx,0,-4.14)
 label(fLabelHost,'试 衣 间  0'+(i+1),0,2.54,.834,1.02,.20,'#f6f1e7','#2c2620')
 shade(main,fx,-3.36,2.1,.94)
 fitting.push(label(fLabelHost,'试 穿 中',0,1.7,.814,.80,.22,'#f6f1e7','#2c2620'))
 const halves=[]
 for(const sign of [-1,1]){
 const curtain=group(scene,fx+sign*.65,0,-3.445)
 fittingPanel(curtain,sign)
 batch(curtain);halves.push(curtain)
 }
 curtains.push(halves)
 }
 // Zone-coordinated woven oval rug grounding the fitting-room lounge area across 1F~7F
 const makeFittingRugTex=(base,weave,outerRing,innerRing)=>{
  const sz=lowMemory?128:256
  return texture(sz,sz,(c,w,h)=>{
   if(sz!==256){c.scale(sz/256,sz/256);w=h=256}
   c.fillStyle=base;c.fillRect(0,0,w,h)
   c.strokeStyle=weave;c.lineWidth=2
   for(let y=0;y<h;y+=6){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
   for(let x=0;x<w;x+=8){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}
   c.strokeStyle=outerRing;c.lineWidth=10;c.beginPath();c.arc(w/2,h/2,w*.43,0,pi*2);c.stroke()
   c.strokeStyle=innerRing;c.lineWidth=4;c.beginPath();c.arc(w/2,h/2,w*.39,0,pi*2);c.stroke()
  })
 }
 const fittingRugMaps={
  women:makeFittingRugTex('#ebe0cd','rgba(168,148,118,.18)','#6d7f74','#c7a66d'),
  men:makeFittingRugTex('#dbd5ca','rgba(64,76,90,.18)','#2c3e4f','#b69159'),
  kids:makeFittingRugTex('#f4ebdb','rgba(180,158,128,.16)','#70988a','#d88a70'),
  accessories:makeFittingRugTex('#efe6d8','rgba(176,154,116,.18)','#1f4a40','#cfa866'),
  jewelry:makeFittingRugTex('#ece3d4','rgba(176,154,116,.18)','#1b3b34','#d4af68')
 }
 fittingRugMat=new T.MeshStandardMaterial({map:fittingRugMaps.women,roughness:.94,metalness:0,envMapIntensity:.3})
 fittingRugMesh=mesh(main,new T.CylinderGeometry(1.18,1.18,.012,32),fittingRugMat,3.775,.006,-2.62)
 fittingRugMesh.scale.set(1.12,1,.68);fittingRugMesh.receiveShadow=true;fittingRugMesh.castShadow=false
 fittingRugMesh.userData.racked=true
 main.userData.fittingRugMaps=fittingRugMaps
 // Work table & spool cabinet (Blender couture tailor bench & wall gallery swaps cleanly into archTailor)
 box(archTailor,wood,-3.76,.91,-3.89,2.43,.11,1)
 for(let x of [-4.8,-2.72])box(archTailor,walnut,x,.46,-3.88,.09,.92,.87)
 const tailor=group(archTailor,-3.76,0,-4.86)
 box(tailor,wood,0,1.984,0,2.32,1.878,.055)
 box(tailor,walnut,0,1.958,.036,2.21,1.68,.033)
 label(main,'顾 客 改 衣 台',-3.76,2.74,-4.732,1.62,.24,'#f6f1e7','#2c2620')
 for(const y of [1.264,1.831]){
  box(tailor,wood,0,y,.163,2.15,.063,.344)
  box(tailor,trimFinish,0,y,.337,2.16,.02,.02)
 }
 for(let j=0;j<10;j++){
  const x=-.92+j*.204,h=.29+(j%3)*.053
  cyl(tailor,linen[j%linen.length],x,1.298+h/2,.162,.084,h)
  cyl(tailor,cream,x,1.302+h,.162,.041,.02)
  for(const y of [1.882,2.104])cyl(tailor,oak,x,y,.165,.056,.028)
  cyl(tailor,linen[(j+3)%linen.length],x,1.988,.165,.074,.21)
 }
 for(const x of [-4.465,-3.055]){
  box(archTailor,walnut,x,.471,-3.86,.57,.819,.84)
  for(let j=0;j<3;j++){
   box(archTailor,wood,x,.217+j*.254,-3.42,.54,.231,.026)
   box(archTailor,gold,x,.231+j*.254,-3.393,.16,.018,.043)
  }
 }
 shade(main,-3.76,-3.74,3.8,1.93)
 plant(main,-2,-3.67,.94);plant(main,1.77,-4.4,.6)
 // Glazed storefront with sunlit pavement and trees
 box(storefront,'#d1c9b4',0,-.06,8,28,.1,8)
 frontWindows()
 for(let x of [-5.9,-3,-1,1,3,5.9])box(storefront,ink,x,1.9,4.94,.085,3.8,.09)
 box(storefront,ink,0,3,4.94,12,.1,.1)
 const winGlass=new T.MeshStandardMaterial({color:'#e5f4f6',transparent:true,opacity:.14,roughness:.05,metalness:.16,envMapIntensity:1.8,depthWrite:false})
 for(let [gx,gw] of [[-4.45,2.82],[-2,1.92],[2,1.92],[4.45,2.82]])box(storefront,winGlass,gx,1.72,4.94,gw,2.46,.024)
 for(let x of [-3.55,3.55])box(storefront,'#895637',x,.23,4.93,5,.46,.12)
 label(storefront,'出 口   /   EXIT',0,3.25,4.865,1.3,.32,'#24493e').rotation.y=pi
 addBay();batch(storefront,true)
 // Brass inlays, a stepped cornice and two tiers of opal pendants (legacyRoom only when Haussmann shell inactive!)
 for(const side of [-1,1]){
 for(const y of [3.24,3.34,3.71]){
 box(legacyRoom,gold,side*5.53,y,0,.16,.044,9.92)
 box(legacyRoom,gold,0,y,-4.83,11.1,.044,.12)
 }
 box(legacyRoom,panelFinish,side*5.63,3.51,0,.23,.53,9.95)
 for(let n=0;n<26;n++)box(legacyRoom,gold,side*5.49,3.51,n*.39-4.88,.032,.33,.015)
 }
 // Opaque pearlescent pendants (replaced cleanly by sculpted Blender chandelier GLB in archChandelier)
 const crystalMat=new T.MeshStandardMaterial({color:'#fffaf0',roughness:.08,metalness:.35,envMapIntensity:2})
 for(const z of [-1.19,1.58]){
 cyl(archChandelier,gold,0,3.8,z,.22,.06)
 cyl(archChandelier,gold,0,3.55,z,.024,.52)
 for(const radius of [.78,.42]){
 const y=radius>.6?3.34:3.11
 mesh(archChandelier,new T.TorusGeometry(radius,.024,14,64),gold,0,y,z).rotation.x=pi/2
 for(let j=0;j<12;j++){
 const a=j*pi/6,x=radius*cos(a),v=z+radius*sin(a)
 if(j%3===0)link(archChandelier,gold,[0,3.75,z],[x,y,v],.008)
 cyl(archChandelier,gold,x,y-.068,v,.012,.14)
 oval(archChandelier,lamp,x,y-.156,v,.046,.095,.046)
 oval(archChandelier,crystalMat,x,y-.26,v,.022,.058,.022)
 }
 }
 }
 batch(main,true);batch(legacyRoom,true);batch(ceiling,true);batch(archCounter,true);batch(archChandelier,true);batch(archFitting,true);batch(archTailor,true);shadows(main);shadows(legacyRoom)
 ceiling.traverse(m=>{if(m.isMesh)m.castShadow=false})
 extraCeiling.traverse(m=>{if(m.isMesh)m.castShadow=false})
 extraCeiling2.traverse(m=>{if(m.isMesh)m.castShadow=false})
}
room()
 const outer=group(storefront),farStreet=group(outer),noticeBoard=group(storefront,1.56,.03,5.64),posterStand=prop('poster',-2.05,.03,5.58)
 storefront.add(posterStand)
 let posterSheet=group(posterStand,0,1.76,0),posterSig=''
 function updatePoster(s){
 const key=JSON.stringify([s.poster,s.price,s.designs])
 if(key===posterSig)return
 posterSig=key
 clear(posterSheet)
 const info=s.poster
 const i=info?.i
 const col=i!==undefined?(s.designs[i]?.color||palettes[i%6][0]):'#d79e65'
 const title=i!==undefined?window.itemName(i):'点击悬挂店外海报'
 const sub=i!==undefined?'特惠热卖 · ¥'+s.price[i]:'悬挂海报 · 吸引街客'
 box(posterSheet,cream,0,-.52,0,.92,1.06,.025)
 box(posterSheet,col,0,-.30,.016,.84,.44,.012)
 label(posterSheet,'人 靠 衣 装  ·  春 日 推 荐',0,-.11,.026,.82,.11,sage,'#ffe6a6')
 label(posterSheet,title,0,-.62,.028,.82,.15,'#233b34','#fff6e2')
 label(posterSheet,sub,0,-.82,.028,.82,.13,'#fff4db','#4e3622')
 if(i!==undefined){
 const mini=garment(posterSheet,s.designs[i]?.kind??i,col,-.25,s.designs[i])
 mini.position.set(0,-.23,.085);mini.scale.setScalar(.24)
 }
 }
function street(){
 scene.background=new T.Color('#d1e7ec')
 // Extended sidewalk + asphalt road + opposite sidewalk
 mesh(farStreet,plane,stone,0,-.014,6.4,34,3.4).rotation.x=-pi/2
 box(farStreet,'#4d5259',0,-.028,8.7,38,.04,2.8)
 mesh(farStreet,plane,stone,0,-.014,10.6,34,1.6).rotation.x=-pi/2
 // Road curbs, dashed center lane & zebra crosswalk in front of our entrance
 for(const cz of [7.35,10.05])box(farStreet,'#cfc5b2',0,.03,cz,34,.09,.16)
 for(let lx=-14;lx<=14;lx+=2.4)box(farStreet,'#f4eedc',lx,-.002,8.7,1.2,.01,.12)
 for(let cz=7.65;cz<=9.75;cz+=.35)box(farStreet,'#fff9eb',0,-.001,cz,1.8,.01,.18)
 // Our store facade (sculpted Parisian Blender facade GLB swaps cleanly into archFacade)
 for(let x of [-5.65,-3.1,-1.07,1.07,3.1,5.65]){
 box(archFacade,sage,x,1.55,5,.119,3.1,.16)
 }
 for(let x of [-3.41,3.41]){
 box(archFacade,sage,x,.26,5,4.78,.51,.16)
 box(archFacade,gold,x,.514,5.09,4.77,.024,.06)
 box(outer,new T.MeshBasicMaterial({color:0xb2d3d5,transparent:true,opacity:.095,depthWrite:false}),x,1.74,5,4.47,2.45,.02)
 }
 box(archFacade,sage,0,3.48,5,12,.94,.25)
 label(outer,'人  靠  衣  装',0,3.60,5.158,3.10,.50,'','#ffe0a3')
 label(outer,'M A I S O N    ·    A T E L I E R',0,3.24,5.158,2.48,.18,'','#ffe0a3')
 for(const side of [-1,1]){
  for(const y of [3.48,3.544])box(outer,gold,side*3.625,y,5.155,3.859,.017,.03)
  box(outer,gold,side*1.603,3.512,5.155,.114,.114,.023).rotation.z=pi/4
 }
 for(let i=-15;i<=15;i++){
 const c=i%2?sage:'#eee2bf'
 box(archFacade,c,i*.385,2.962,5.46,.386,.057,1.05).rotation.x=.25
 box(archFacade,c,i*.385,2.76,5.96,.386,.19,.04)
 }
 for(let x of [-4.7,4.7]){
 plant(outer,x,5.67,1.36)
 box(archFacade,ink,x,2.21,5.21,.21,.46,.25)
 box(archFacade,lamp,x,2.21,5.36,.162,.318,.078)
 }
 // LEFT NEIGHBOR: 24H 晴空便利店 (Convenience Store)
 const conv=group(farStreet,-9.4,0,4.95)
 box(conv,'#f2f6f8',0,1.95,-1.5,6.6,3.9,3.1)
 box(conv,'#23789c',0,3.52,.12,6.6,.88,.24)
 box(conv,'#5ec492',0,3.12,.14,6.6,.14,.25)
 box(conv,'#f29b4b',0,3.0,.14,6.6,.1,.25)
 label(conv,'24H  晴 空 便 利 店  ·  MART',0,3.54,.26,5.8,.54,'#185a78','#ffffff')
 box(conv,'#dff3f7',-.8,1.5,.06,4.2,2.2,.08)
 // Colorful 3D drink & snack shelves visible inside convenience store window
 for(let row=0;row<3;row++){
  box(conv,'#d8e2e6',-.8,.82+row*.56,-.35,3.8,.08,.35)
  for(let b=0;b<10;b++)cyl(conv,['#e85f5c','#f2c44d','#49b682','#5398e0','#f29b4b'][b%5],-2.35+b*.34,.98+row*.56,-.35,.06,.24)
 }
 box(conv,'#1c4f63',2.2,1.35,.06,1.3,2.5,.1)
 label(conv,'OPEN 24H',2.2,2.3,.14,1.1,.28,'#e85f5c','#fff6d6')
 // Outdoor beverage vending machine
 box(conv,'#2882a6',-2.7,.92,.55,.85,1.82,.56)
 box(conv,'#eaf8fc',-2.7,1.18,.84,.68,.92,.04)
 for(let r=0;r<3;r++)for(let c=0;c<4;c++)box(conv,['#e85f5c','#49b682','#f2c44d','#5398e0'][(r+c)%4],-2.92+c*.15,1.44-r*.24,.87,.09,.16,.04)
 box(conv,ink,-2.7,.34,.84,.58,.24,.04)

 // RIGHT NEIGHBOR: 麦香法式面包房 (Artisan Bakery & Café)
 const bak=group(farStreet,9.4,0,4.95)
 box(bak,'#f6ead8',0,1.95,-1.5,6.6,3.9,3.1)
 box(bak,'#8c4a32',0,3.52,.12,6.6,.88,.24)
 label(bak,'🥐  麦 香 面 包 房  ·  BAKERY',0,3.54,.26,5.8,.54,'#6e3522','#ffe8b0')
 for(let i=-8;i<=8;i++){
  const col=i%2?'#b8543c':'#faf0dc'
  box(bak,col,i*.38,2.96,.55,.38,.06,1.02).rotation.x=.26
 }
 box(bak,'#fcecd2',.7,1.5,.06,4.2,2.2,.08)
 // Golden bread & pastry shelves inside bakery window
 for(let row=0;row<3;row++){
  box(bak,walnut,.7,.84+row*.54,-.32,3.8,.08,.36)
  for(let b=0;b<7;b++)oval(bak,['#d69448','#e8b366','#c4723c','#f2d29b'][b%4],-.85+b*.52,.98+row*.54,-.32,.14,.09,.1)
 }
 box(bak,walnut,-2.2,1.35,.06,1.3,2.5,.1)
 // Outdoor bistro tables + striped umbrellas + bakery A-frame sign
 for(const tx of [1.2,2.8]){
  cyl(bak,ink,tx,.42,1.15,.04,.82);cyl(bak,cream,tx,.82,1.15,.44,.05)
  cyl(bak,gold,tx,1.52,1.15,.03,1.5)
  cyl(bak,'#c45d42',tx,2.22,1.15,.85,.14)
  for(const cx of [-.52,.52]){cyl(bak,walnut,tx+cx,.24,1.15,.16,.44);box(bak,'#d8a26a',tx+cx,.46,1.15,.34,.06,.34)}
 }
 box(bak,walnut,-1.1,.52,.85,.62,.92,.14)
 label(bak,'🥐 现烤可颂 ¥18',-1.1,.62,.94,.56,.26,'#2a3530','#ffe6a6')

 // Vintage cast-iron streetlamps & benches along the boulevard (Blender Parisian GLBs swap cleanly!)
 for(const lx of [-12.5,-6.2,6.2,12.5]){
  cyl(archStreetLamps,ink,lx,1.75,7.05,.06,3.5)
  cyl(archStreetLamps,ink,lx,.18,7.05,.18,.36)
  oval(archStreetLamps,lamp,lx,3.55,7.05,.22,.26,.22)
 }
 for(const bx of [-3.4,3.4]){
  box(archBenches,walnut,bx,.32,7.05,1.4,.08,.42)
  box(archBenches,walnut,bx,.58,7.22,1.4,.32,.06)
  for(const s of [-.58,.58])box(archBenches,ink,bx+s,.22,7.05,.08,.44,.38)
 }
 for(const [x,action,title] of [[-2.22,'宣传','新款推广'],[2.22,'扩建','扩建图纸']]){
 const sign=prop(action,x,1.58,4.88,pi)
 storefront.add(sign)
 box(sign,wood,0,0,0,1.04,.78,.066)
 box(sign,gold,0,0,.036,.99,.73,.012)
 label(sign,title,0,.18,.046,.94,.29,sage)
 if(action==='宣传'){
 const shirt=garment(sign,0,'#bc6545',-.068)
 shirt.position.z=.1;shirt.scale.setScalar(.36)
 }else{
 box(sign,'#26465b',0,-.154,.052,.94,.347,.022)
 for(let i=-3;i<=3;i++)box(sign,'#c5d8dc',i*.118,-.154,.068,.006,.33,.006)
 for(let i=-1;i<=1;i++)box(sign,white,0,-.154+.092*i,.069,.92,.008,.008)
 }
 }
 for(let x of [-.39,.39])box(noticeBoard,walnut,x,.61,0,.045,1.22,.055)
 box(noticeBoard,wood,0,.759,0,.89,.99,.094)
 for(let x of [-.54,.54])cyl(posterStand,gold,x,.96,0,.028,1.92)
 link(posterStand,gold,[-.56,1.82,0],[.56,1.82,0],.03)
 for(let x of [-.32,.32])cyl(posterStand,gold,x,1.79,0,.012,.09)
 box(posterStand,walnut,0,.05,0,1.22,.1,.38)
 box(noticeBoard,'#163d35',0,.759,.058,.796,.911,.04)
 label(noticeBoard,'营业时间',0,1.073,.092,.75,.16)
 label(noticeBoard,'人 靠 衣 装',0,.401,.092,.6,.091)
 const oppShops=[
  ['🌸 繁花花艺屋','#7a4b58','#e9b4c0'],
  ['☕ 街角手冲咖啡','#46372e','#c9a070'],
  ['🍦 仲夏手工冰激凌','#2d6d75','#a4dde3'],
  ['📚 慢时光独立书店','#374c63','#c4d5e8'],
  ['🍰 蜜糖甜品工坊','#8c4a52','#f5ccd4']
 ]
 for(let i=-2;i<=2;i++){
 let x=i*5.6
 const [sname,sbg,sfg]=oppShops[i+2]
 box(farStreet,i%2?'#efe5d4':'#f7f0e2',x,2.6,11.6,5.5,5.4,.35)
 box(farStreet,'#d6eef2',x,1.5,11.38,3.6,2.1,.08)
 label(farStreet,sname,x,3.52,11.35,4.2,.62,sbg,sfg).rotation.y=pi
 for(let j=-3;j<=3;j++){
 box(farStreet,j%2?'#f8e1bc':sbg,x+j*.74,2.96,10.82,.74,.16,1.32).rotation.x=-.22
 }
 if(i!==0){
  cyl(farStreet,walnut,x+2.4,1.4,10.2,.12,2.8)
  for(let k=0;k<9;k++){
  let a=k*2.399
  oval(farStreet,['#51754b','#74924c','#859e58'][k%3],x+2.4+sin(a)*.95,3.05+.48*cos(k),10.2+cos(a)*.85,.62,.66,.58)
  }
 }
 }
 batch(farStreet,true)
 batch(outer,true)
 batch(archFacade,true)
 batch(noticeBoard,true)
 batch(posterStand,true)
}
let boardKey='',signTime,signStatus
function updateBoard(s){
 const key=s.hours.join()+s.closed
 if(key===boardKey)return
 boardKey=key
 if(signTime){signTime.removeFromParent();signStatus.removeFromParent()}
 const fmt=m=>[Math.floor(m/60),m%60].map(v=>String(v).padStart(2,'0')).join(':')
 signTime=label(noticeBoard,s.hours.map(fmt).join(' – '),0,.848,.093,.747,.169)
 signStatus=label(noticeBoard,s.closed?'已打烊':'营业中',0,.61,.092,.5,.168,'#e5cc98','#163a32')
}


street()
function backdrop(t){
 clear(structure)
 const fl=data?.shop?.currentFloor??1
 const fm=data?.shop?.floorMeta?.[String(fl)]
 const activeTheme=fm&&fl!==1?(fm.theme??t):t
 const th=(BD?.DECOR_THEMES||[])[activeTheme%10]||{wall:sage,trim:gold,floor:'#d8c5a5',accent:'#ffe6a8',style:'华丽美观',name:'翡翠鎏金'}
 // Style A: Saint-Germain Quiet Luxury architectural palette across ALL floors (B1 + 1F~7F)
 panelFinish.color.set(fl===0?'#504740':'#dfd6c6')
 trimFinish.color.set('#c5a46b')
 const useMarble=(fl===2||fl===3||fl===5||fl===7)
 if(fl===0){
  stone.map=pbrLib.MAT.calMaps.hbAlbedo;stone.normalMap=pbrLib.MAT.calMaps.hbNorm;stone.roughnessMap=pbrLib.MAT.calMaps.hbRough;stone.normalScale.set(0.80,0.80)
  stone.color.set('#7a7066');stone.roughness=0.88;stone.metalness=0.05;stone.envMapIntensity=0.95
  bayStone.map=bayHbAlbedo;bayStone.normalMap=bayHbNorm;bayStone.roughnessMap=bayHbRough;bayStone.normalScale.set(0.80,0.80)
  bayStone.color.copy(stone.color);bayStone.roughness=stone.roughness;bayStone.metalness=stone.metalness
 }else if(useMarble){
  stone.map=pbrLib.MAT.calMaps.marbleTileAlbedo;stone.normalMap=pbrLib.MAT.calMaps.marbleTileNorm;stone.roughnessMap=null;stone.normalScale.set(0.45,0.45)
  stone.color.set('#f6f2eb');stone.roughness=0.34;stone.metalness=0.04;stone.envMapIntensity=0.72
  bayStone.map=bayMarbleAlbedo;bayStone.normalMap=bayMarbleNorm;bayStone.roughnessMap=null;bayStone.normalScale.set(0.45,0.45)
  bayStone.color.copy(stone.color);bayStone.roughness=stone.roughness;bayStone.metalness=stone.metalness
 }else{
  stone.map=pbrLib.MAT.calMaps.hbAlbedo;stone.normalMap=pbrLib.MAT.calMaps.hbNorm;stone.roughnessMap=pbrLib.MAT.calMaps.hbRough;stone.normalScale.set(0.82,0.82)
  stone.color.set('#f4f0e8');stone.roughness=1.0;stone.metalness=0.03;stone.envMapIntensity=0.76
  bayStone.map=bayHbAlbedo;bayStone.normalMap=bayHbNorm;bayStone.roughnessMap=bayHbRough;bayStone.normalScale.set(0.82,0.82)
  bayStone.color.copy(stone.color);bayStone.roughness=stone.roughness;bayStone.metalness=stone.metalness
 }
 stone.needsUpdate=true;bayStone.needsUpdate=true
 if(fittingRugMesh&&fittingRugMat){
  fittingRugMesh.visible=fl!==0
  const maps=main.userData.fittingRugMaps
  if(maps){
   const nextMap=maps[fm?.zone]||maps.women
   if(fittingRugMat.map!==nextMap){fittingRugMat.map=nextMap;fittingRugMat.needsUpdate=true}
  }
 }
 const useShell=false
 const zSpec=BD?.FLOOR_ZONES?.find(z=>z.key===fm?.zone)
 const flLabel=fm?.label||(fl===0?'B1':fl+'F')
 const bpName=fm&&BD?.FLOOR_BLUEPRINTS?.[fm.zone]?.[fm.blueprint]?.name||''
 archShell.visible=false
 legacyRoom.visible=true
 ceiling.visible=true
 if(!useShell){
  // Satin-Matte Scheme A Saint-Germain Limestone-Ivory Feature Wall (balanced luminosity!)
  box(structure,fl===0?'#322c27':'#efeae1',0,1.9,-5,12,3.8,.14)
  box(structure,fl===0?'#403832':'#e6e0d4',0,1.9,-4.88,4.6,3.8,.15)
  for(let x of [-2.28,-2.12,2.12,2.28])box(structure,trimFinish,x,1.9,-4.785,.024,3.8,.032)
  const subTitle=fl===1?'1F 春日街 · 梧桐洋房高定馆':(flLabel+' · '+(zSpec?.name||'精品展厅')+(bpName?' · '+bpName:''))
  const titleColor=fl===0?'#e8d5b0':'#8b6d3f'
  label(structure,fl===0?'F L E U R  ·  B1 霓裳秀场':'F L E U R  ·  人 靠 衣 装',0,2.52,-4.772,2.45,.42,'',titleColor)
  label(structure,subTitle,0,2.08,-4.77,2.2,.20,'',fl===0?'#d9c7a3':'#6d5f4e')
  for(const side of [-1,1]){
   for(let k=0;k<5;k++)box(structure,trimFinish,side*(1.767+k*.073),1.884,-4.776,.026,2.844-k*.146,.044)
   box(structure,lamp,side*1.701,1.884,-4.791,.019,2.844,.017)
  }
  for(let i=0;i<6;i++){
  let a=i*pi/3
  let e=oval(structure,th.trim,sin(a)*.137,3.12+cos(a)*.137,-4.762,.062,.135,.018);e.rotation.z=-a
  }
 }
 // B1 Underground Fashion Show & Design Exhibition Hall: clean architectural floor medallion & overhead rig (red carpet rolls out ONLY during live events!)
 if(fl===0){
  mesh(structure,new T.CylinderGeometry(1.74,1.76,.014,40),gold,0,.007,1.2)
  mesh(structure,new T.CylinderGeometry(1.62,1.64,.014,40),'#252930',0,.017,1.2)
  mesh(structure,new T.CylinderGeometry(1.42,1.44,.012,40),'#2e343d',0,.028,1.2)
  label(structure,'B1 · 时尚活动中心',0,.038,1.2,1.5,.32,'#252930','#f4da9b').rotation.x=-pi/2
  box(structure,ink,0,3.52,1.2,2.4,.08,7.8)
  for(let k=-2;k<=3;k++)for(const sx of [-.95,.95])oval(structure,lamp,sx,3.44,k*1.3,.075,.075,.075)
  for(const sx of [-3.4,3.4]){
   mesh(structure,new T.CylinderGeometry(.52,.55,.50,28),walnut,sx,.25,-3.1)
   mesh(structure,new T.CylinderGeometry(.54,.55,.04,28),trimFinish,sx,.52,-3.1)
   const exG=group(structure,sx,1.65,-3.1);garment(exG,sx<0?5:3,sx<0?'#2e6a5c':'#c8526a',0,null,true);exG.scale.setScalar(1.05)
   label(structure,sx<0?'✦ 原创高定展':'✦ 霓裳秀款展',sx,.27,-2.52,.78,.18,'#263430','#f4da9b')
  }
 }
 const tr=data?.shop?.transit||{}
 const readyFls=Object.values(data?.shop?.floorMeta||{'1':{floor:1,label:'1F',readyAt:0}}).filter(m=>(data?.now||0)>=(m.readyAt||0)).sort((a,b)=>a.floor-b.floor)
 const curIdx=Math.max(0,readyFls.findIndex(m=>m.floor===fl))
 const nextMeta=readyFls[(curIdx+1)%Math.max(1,readyFls.length)]||{floor:1,label:'1F'}
 const escTz=3.62+(depth||0),elvTz=3.92+(depth||0)
 const safetyGlass=new T.MeshStandardMaterial({color:'#ccecf2',transparent:true,opacity:.24,roughness:.04,metalness:.16,envMapIntensity:1.9,depthWrite:false})
 if(tr.escalator){
  const esc=group(structure,ESC_X,0,escTz)
  esc.userData.walkTransit='esc'
  // Architectural stainless boarding deck & yellow safety comb-plate facing interior (-Z)!
  box(esc,steelMat,0,.025,-1.28,1.2,.05,.62)
  box(esc,'#f0b92b',0,.052,-.96,1.02,.014,.09)
  box(esc,'#e6bf6e',0,.016,-1.68,1.16,.024,.56)
  label(esc,'⬆ 踏上扶梯 → '+nextMeta.label,0,.034,-1.68,1.1,.3,'#19493f','#ffe7a4').rotation.x=-pi/2
  if(propGLBs.escalator){
   const m=clonePropGLB(propGLBs.escalator)
   m.rotation.y=pi
   m.scale.set(1.02,0.68,0.48)
   groundObject(m,0)
   m.traverse(o=>{o.userData.racked=true})
   esc.add(m)
  }else{
   // Inclined brushed steel side trusses, glass balustrades, moving black rubber handrails & warm LED strip
   for(const sx of [-.56,.56]){
    const truss=box(esc,steelMat,sx,.58,.02,.12,.68,2.15);truss.rotation.x=-.62
    const skirt=box(esc,ink,sx*.92,.48,.02,.04,.42,2.08);skirt.rotation.x=-.62
    const led=box(esc,lamp,sx*.89,.68,.02,.018,.028,2.04);led.rotation.x=-.62
    const bal=box(esc,safetyGlass,sx,1.22,.02,.032,.88,2.12);bal.rotation.x=-.62
    for(const cz of [-.75,0,.75])cyl(esc,steelMat,sx,1.0+cz*.45,cz,.022,.09).rotation.z=pi/2
    link(esc,rubberMat,[sx,.96,-1.04],[sx,2.38,1.0],.042)
    link(esc,gold,[sx,.92,-1.04],[sx,2.34,1.0],.024)
    cyl(esc,rubberMat,sx,.96,-1.04,.044,.08).rotation.z=pi/2
    cyl(esc,steelMat,sx,.48,-1.08,.045,.96)
   }
   box(esc,steelMat,0,2.12,1.04,1.2,.16,.38)
   for(let st=0;st<11;st++){
    const step=box(esc,'#3d444a',0,.08+st*.19,-.92+st*.18,.96,.085,.22)
    box(step,'#f0b92b',0,.046,-.095,.94,.012,.024)
    box(step,steelMat,0,.044,.01,.92,.01,.16)
    step.userData.escStep=st;step.userData.racked=true
   }
  }
  label(esc,'⬆ 3D 实景自动扶梯 → '+nextMeta.label,0,2.78,-.25,1.62,.3,'#18473d','#ffe8a8')
 }
 if(tr.elevator){
  const elv=group(structure,ELV_X,0,elvTz)
  elv.userData.walkTransit='elv'
  // Exterior travertine boarding mat & brass floor guide strip
  box(elv,'#e6bf6e',0,.016,-.92,1.24,.024,.58)
  label(elv,'🛗 步入观光梯 → '+nextMeta.label,0,.034,-.92,1.16,.3,'#19493f','#ffe7a4').rotation.x=-pi/2
  if(propGLBs.elevator){
   const em=clonePropGLB(propGLBs.elevator)
   em.rotation.y=pi
   groundObject(em,0)
   em.traverse(o=>{o.userData.racked=true})
   elv.add(em)
   const elvGlow=new T.PointLight(0xffe1a6,2.4,4.8,1.7);elvGlow.position.set(0,2.15,0);elv.add(elvGlow)
   label(elv,'🛗 '+flLabel+'  ▶  '+nextMeta.label,0,2.62,-.72,.76,.21,'#142422','#f4d694')
   const cab=group(elv,0,0,0);cab.userData.elevCab=true
   const dL=box(cab,safetyGlass,-.30,1.2,-.59,.57,2.22,.032);dL.userData.elvDoorL=true;dL.userData.racked=true
   const dR=box(cab,safetyGlass,.30,1.2,-.59,.57,2.22,.032);dR.userData.elvDoorR=true;dR.userData.racked=true
   box(dL,gold,.275,0,0,.028,2.22,.044);box(dR,gold,-.275,0,0,.028,2.22,.044)
  }else{
   for(const sx of [-.68,.68])for(const sz of [-.66,.66])box(elv,gold,sx,1.92,sz,.075,3.84,.075)
   for(const sy of [.05,2.46,3.78]){
    box(elv,gold,0,sy,-.66,1.44,.08,.08);box(elv,gold,0,sy,.66,1.44,.08,.08)
    box(elv,gold,-.68,sy,0,.08,.08,1.38);box(elv,gold,.68,sy,0,.08,.08,1.38)
   }
   for(const rx of [-.34,.34])box(elv,steelMat,rx,1.92,.59,.04,3.76,.04)
   for(const cx of [-.14,0,.14])cyl(elv,steelMat,cx,3.0,.18,.008,1.6)
   box(elv,steelMat,.75,1.22,-.66,.12,.34,.04)
   oval(elv,'#6ff2b2',.75,1.28,-.685,.026,.026,.012)
   oval(elv,'#ffd86e',.75,1.16,-.685,.026,.026,.012)
   box(elv,ink,0,2.62,-.67,.82,.26,.05)
   label(elv,'🛗 '+flLabel+'  ▶  '+nextMeta.label,0,2.62,-.70,.76,.21,'#142422','#7bf7c6')
   const cab=group(elv,0,0,0);cab.userData.elevCab=true
   box(cab,steelMat,0,.04,0,1.26,.08,1.22)
   box(cab,'#254a41',0,.088,0,1.16,.024,1.12)
   box(cab,gold,0,2.38,0,1.28,.09,1.24)
   mesh(cab,new T.TorusGeometry(.36,.025,10,32),lamp,0,2.31,0).rotation.x=pi/2
   box(cab,safetyGlass,0,1.2,.58,1.18,2.24,.035)
   box(cab,safetyGlass,-.60,1.2,0,.035,2.24,1.18)
   box(cab,safetyGlass,.60,1.2,0,.035,2.24,1.18)
   link(cab,gold,[-.55,.98,.53],[.55,.98,.53],.018)
   link(cab,gold,[-.55,.98,-.46],[-.55,.98,.53],.018)
   link(cab,gold,[.55,.98,-.46],[.55,.98,.53],.018)
   const dL=box(cab,safetyGlass,-.30,1.2,-.59,.57,2.22,.038);dL.userData.elvDoorL=true;dL.userData.racked=true
   const dR=box(cab,safetyGlass,.30,1.2,-.59,.57,2.22,.038);dR.userData.elvDoorR=true;dR.userData.racked=true
   box(dL,gold,.275,0,0,.028,2.22,.048);box(dR,gold,-.275,0,0,.028,2.22,.048)
   box(dL,rubberMat,.29,0,0,.012,2.22,.044);box(dR,rubberMat,-.29,0,0,.012,2.22,.044)
  }
 }
 // A child stripe cannot leave its tread, and the cabin rails must lift
 // together with the handrails. Batch each moving assembly in local space.
 const animated=[]
 structure.traverse(o=>{
  if(o.userData.escStep!==undefined||o.userData.elevCab)animated.push(o)
 })
 for(const assembly of animated){
  if(assembly.userData.elevCab){
   for(const door of assembly.children)if(door.userData.elvDoorL||door.userData.elvDoorR)door.traverse(o=>o.userData.racked=true)
   batch(assembly)
  }
  assembly.traverse(o=>o.userData.racked=true)
 }
 batch(structure)
}

const MALE_STAFF_NAMES=['陆景明','周屿白','程慕远','江砚辞','温知行','苏景淮','周明礼']
const STAFF_ROLE_SKIN={
 cashier:'hero_staff_female',
 merchandiser:'hero_staff_male',
 stylist:'hero_staff_stylist',
 barista:'hero_staff_barista',
 promoter:'hero_staff_promoter',
 tailor:'hero_staff_tailor',
}
const EXPR_UV={happy:[0,0],excited:[.5,0],curious:[0,.5],annoyed:[.5,.5]}
function setExpression(av,expr){
 if(!av||!av.faceMat||!av.faceMat.map)return
 const key=EXPR_UV[expr]?expr:'happy'
 if(av.expr===key)return
 av.expr=key
 const [ox,oy]=EXPR_UV[key]
 av.faceMat.map.offset.set(ox,oy)
}
const customerLooks=['cust_woman_qipao','hero_cust_qipao','cust_woman_mature','cust_woman_base','cust_man_base','cust_man_mature','cust_girl_base','cust_boy_base']
function mysteryGuestUnlocked(s=data?.shop){
 return !!(s&&((s.level||1)>=3||(s.stories||[]).includes(1)||(s.floors||1)>=2))
}
function customerProfile(id){
 const s=data?.shop
 if(id===0&&s?.regular?.profile!=null)return s.regular.profile
 if(mysteryGuestUnlocked(s)&&Number.isInteger(id)&&id>=0&&id%5===2)return 10
 return (id+(s?.day||1)-1)%8
}
function pickSkinnedKey(id,staff,demoType,isCrowd=false,staffRole=''){
 if(!staff&&!isCrowd&&Number.isInteger(id)&&id>=0){
  const prof=customerProfile(id)
  if(prof===10){
   if(skinnedCharGLBs.cust_mystery_vip)return 'cust_mystery_vip'
   if(skinnedCharGLBs.hero_cust_qipao)return 'hero_cust_qipao'
  }
  const key=customerLooks[prof]
  if(key&&skinnedCharGLBs[key])return key
 }
 const anyWoman=()=>skinnedCharGLBs.cust_woman_base?'cust_woman_base':(skinnedCharGLBs.hero_cust_qipao?'hero_cust_qipao':(skinnedCharGLBs.cust_woman_qipao?'cust_woman_qipao':(skinnedCharGLBs.hero_staff_female?'hero_staff_female':null)))
 const anyMan=()=>skinnedCharGLBs.cust_man_base?'cust_man_base':(skinnedCharGLBs.hero_staff_male?'hero_staff_male':(skinnedCharGLBs.cust_man_mature?'cust_man_mature':null))
 if(staff){
  const roleKey=staffRole&&STAFF_ROLE_SKIN[staffRole]
  if(roleKey&&skinnedCharGLBs[roleKey])return roleKey
  if(isCrowd){
   if(demoType==='man')return skinnedCharGLBs.hero_staff_male_lod1?'hero_staff_male_lod1':(skinnedCharGLBs.hero_staff_male?'hero_staff_male':anyMan())
   return skinnedCharGLBs.hero_staff_female_lod1?'hero_staff_female_lod1':(skinnedCharGLBs.hero_staff_female?'hero_staff_female':anyWoman())
  }
  if(demoType==='man')return skinnedCharGLBs.hero_staff_male?'hero_staff_male':(skinnedCharGLBs.hero_staff_male_lod1?'hero_staff_male_lod1':anyMan())
  return skinnedCharGLBs.hero_staff_female?'hero_staff_female':(skinnedCharGLBs.hero_staff_female_lod1?'hero_staff_female_lod1':anyWoman())
 }
 if(isCrowd){
  if(demoType==='boy')return skinnedCharGLBs.crowd_boy?'crowd_boy':(skinnedCharGLBs.cust_boy_base?'cust_boy_base':anyMan())
  if(demoType==='girl')return skinnedCharGLBs.crowd_girl?'crowd_girl':(skinnedCharGLBs.cust_girl_base?'cust_girl_base':anyWoman())
  if(demoType==='man'){
   if(Math.abs(id)%2===1&&skinnedCharGLBs.crowd_man_mature)return 'crowd_man_mature'
   return skinnedCharGLBs.crowd_man?'crowd_man':anyMan()
  }
  const wMod=Math.abs(id)%4
  if(wMod===0&&skinnedCharGLBs.crowd_woman_vip)return 'crowd_woman_vip'
  if(wMod===2&&skinnedCharGLBs.crowd_woman_mature)return 'crowd_woman_mature'
  if(wMod===3&&skinnedCharGLBs.crowd_woman_qipao)return 'crowd_woman_qipao'
  return skinnedCharGLBs.crowd_woman?'crowd_woman':anyWoman()
 }
 if(demoType==='woman'){
  const wMod=Math.abs(id)%4
  if(wMod===0&&skinnedCharGLBs.hero_cust_qipao)return 'hero_cust_qipao'
  if(wMod===2&&skinnedCharGLBs.cust_woman_mature)return 'cust_woman_mature'
  if(wMod===3&&skinnedCharGLBs.cust_woman_qipao)return 'cust_woman_qipao'
  return anyWoman()
 }
 if(demoType==='man'){
  if(Math.abs(id)%2===1&&skinnedCharGLBs.cust_man_mature)return 'cust_man_mature'
  return anyMan()
 }
 if(demoType==='girl')return skinnedCharGLBs.cust_girl_base?'cust_girl_base':(skinnedCharGLBs.crowd_girl?'crowd_girl':anyWoman())
 if(demoType==='boy')return skinnedCharGLBs.cust_boy_base?'cust_boy_base':(skinnedCharGLBs.crowd_boy?'crowd_boy':anyMan())
 return null
}
// Shared cached geometries & PBR materials for artisanal Parisian FLEUR carried shopping bags (zero boxy cardboard!)
const npcKraftOuterMat=new T.MeshStandardMaterial({color:'#c89b6b',roughness:.84,metalness:.02})
const npcKraftCuffMat=new T.MeshStandardMaterial({color:'#d4ad80',roughness:.80,metalness:.02})
const npcKraftInnerMat=new T.MeshStandardMaterial({color:'#7c5636',roughness:.92,metalness:.0})
const npcCordMat=new T.MeshStandardMaterial({color:'#69452a',roughness:.76,metalness:.06})
const npcBrassMat=new T.MeshStandardMaterial({color:'#c9a45c',metalness:.82,roughness:.26})
const npcTagPaperMat=new T.MeshStandardMaterial({color:'#fbf6ea',roughness:.74,metalness:.02})
const npcBagBodyGeo=new T.BoxGeometry(.138,.256,.278)
const npcBagCuffGeo=new T.BoxGeometry(.144,.028,.284)
const npcBagInnerGeo=new T.BoxGeometry(.124,.012,.262)
const npcBagPleatGeo=new T.BoxGeometry(.005,.246,.007)
const npcBagHandleGeo=new T.TubeGeometry(new T.QuadraticBezierCurve3(new V(0,-.016,-.082),new V(0,.104,0),new V(0,-.016,.082)),16,.0052,8,false)
const npcBagEyeletGeo=new T.TorusGeometry(.0065,.0018,6,14)
const npcBagFrameGeo=new T.BoxGeometry(.004,.064,.198)
const npcBagCardGeo=new T.BoxGeometry(.005,.056,.190)
function makeBoutiqueBag(parent,x,y,z,scale=1){
 const bag=group(parent,x,y,z)
 const add=(geo,mat,px,py,pz)=>{const m=new T.Mesh(geo,mat);m.position.set(px,py,pz);m.castShadow=true;m.receiveShadow=true;bag.add(m);return m}
 add(npcBagBodyGeo,npcKraftOuterMat,0,-.138,0)
 add(npcBagCuffGeo,npcKraftCuffMat,0,-.022,0)
 add(npcBagInnerGeo,npcKraftInnerMat,0,-.010,0)
 for(const sz of [-1,1]){
  const pl=add(npcBagPleatGeo,npcKraftInnerMat,0,-.138,sz*.140);pl.rotation.y=pi/4
 }
 for(const sx of [-1,1]){
  add(npcBagHandleGeo,npcCordMat,sx*.070,0,0)
  for(const sz of [-.082,.082]){
   const eye=new T.Mesh(npcBagEyeletGeo,npcBrassMat)
   eye.rotation.y=pi/2;eye.position.set(sx*.073,-.020,sz);bag.add(eye)
  }
  add(npcBagFrameGeo,npcBrassMat,sx*.071,-.140,0)
  add(npcBagCardGeo,npcTagPaperMat,sx*.072,-.140,0)
  const lbl=label(bag,'F L E U R',sx*.076,-.140,0,.176,.046,'','#3a2a1a')
  lbl.rotation.y=sx>0?pi/2:-pi/2
 }
 if(scale!==1)bag.scale.setScalar(scale)
 bag.visible=false
 return bag
}
function buildSkinnedPerson(id,staff,demoType,skinKey){
 const tmpl=skinnedCharGLBs[skinKey]
 if(!tmpl)return null
 const isKid=demoType==='boy'||demoType==='girl',isMan=skinKey==='hero_staff_barista'||skinKey==='hero_staff_male'||skinKey==='hero_staff_male_lod1'||demoType==='man'||demoType==='boy'
 const isHero=skinKey.startsWith('hero_')
 const isCrowd=skinKey.startsWith('crowd_')
 const tier=isHero?'hero':isCrowd?'crowd':'shopper'
 const isMysteryLook=skinKey==='cust_mystery_vip'
 const isVipLook=isMysteryLook||skinKey==='hero_cust_qipao'||skinKey==='hero_cust_qipao_lod1'||skinKey==='crowd_woman_vip'
 const isMatureLook=skinKey.includes('mature')
 const isUnifiedAtlas=isKid||skinKey.includes('qipao')||skinKey.includes('teen')
 const staffHeights={hero_staff_stylist:1.68,hero_staff_barista:1.79,hero_staff_promoter:1.70,hero_staff_tailor:1.66,hero_staff_female:1.67,hero_staff_male:1.80}
 const targetHeightM=staffHeights[skinKey]||(isMysteryLook?1.71:isKid?([1.18,1.24,1.28][Math.abs(id)%3]):isMan?(isMatureLook?([1.81,1.83,1.85][Math.abs(id)%3]):([1.77,1.80,1.82][Math.abs(id)%3])):isVipLook?([1.69,1.71,1.73][Math.abs(id)%3]):skinKey.includes('qipao')?([1.67,1.69,1.71][Math.abs(id)%3]):isMatureLook?([1.63,1.65,1.67][Math.abs(id)%3]):([1.60,1.62,1.64][Math.abs(id)%3]))
 const root=group(scene)
 const rig=realCharPipe.buildRigInstance(tmpl,{tier,targetHeightM,materialPreset:'atelier_eb'})
 // Use masculine optical-mocap walk for male characters & feminine optical-mocap walk for female characters!
 if(isMan&&rig.actions.walk_male)rig.actions.walk=rig.actions.walk_male
 root.add(rig.root)
 // Subtle Parisian quiet-luxury outfit tint variety for plain everyday outfits (preserve signature VIP / mature / unified-atlas palettes!)
 if(!isHero&&!isUnifiedAtlas&&!isVipLook&&!isMatureLook){
  const fabricTints=isMan?['#d8d2c8','#c5cfd6','#d6cfc2','#b8c2bc','#d1c6be']:isKid?['#f5dec8','#d2e4f0','#f3e5c2','#edd4dc','#d1e6d8']:['#efe3dc','#d6e0e6','#ebd6cc','#e6dccb','#d3dfd7','#dfd5e2']
  const tint=new T.Color(fabricTints[Math.abs(id)%fabricTints.length])
  rig.root.traverse(o=>{
   if(!o.isMesh||!o.material)return
   const applyTint=m=>{
    if(!m)return m
    if(classifyCharacterMaterial(m.name||'',o.name||'',m)==='fabric'){
     const c=m.clone(); c.color.multiply(tint); c.userData.__ownedMat=true
     if(m.userData?.__ownedMat)m.dispose()
     return c
    }
    return m
   }
   o.material=Array.isArray(o.material)?o.material.map(applyTint):applyTint(o.material)
  })
 }
 // Dual-ring physical floor contact AO shadow tightly hugging y=0.004 so feet never look pasted-on!
 const cs=mesh(root,plane,charContactShadowMat,0,.004,0,isKid?.58:.76,isKid?.50:.66)
 cs.rotation.x=-pi/2
 cs.renderOrder=1
 // Real bone-tracked attachment hosts (shopping bag hangs plumb-vertical directly from animated hand_r!)
 const torso=group(root)
 const head=rig.bones.head||group(torso,0,isKid?1.12:1.58,0)
 const armL=group(torso,.22,isKid?.92:1.34,0), armR=group(torso,-.22,isKid?.92:1.34,0)
 const elbowL=group(armL,0,isKid?-.18:-.28,.04), elbowR=group(armR,0,isKid?-.18:-.28,.04)
 const bag=makeBoutiqueBag(root,isKid?-.19:-.27,isKid?.48:.72,.05,isKid?.84:1)
 if(typeof staff==='string')label(root,staff,0,isMan?2.04:1.94,0,.76,.22,'#19493f')
 root.userData.blink=id*.623
 let moodSprite=null
 if(!staff){
  moodSprite=new T.Sprite(moodMats.happy)
  moodSprite.position.set(0,isKid?1.44:isMan?2.02:1.92,0)
  moodSprite.scale.set(.25,.25,1);moodSprite.visible=false
  root.add(moodSprite)
 }
 const animCtrl=new SkinnedAvatarController(rig,{tier})
 const meshes=[]
 rig.root.traverse(o=>{if(o.isMesh)meshes.push(o)})
 castRoots.set(root,{rig:rig.root,meshes,far:false})
 return {
  root,shadow:cs,glbRoot:rig.root,rigBones:rig.bones,faceMat:null,expr:'happy',lids:[],moodSprite,
  legs:[],arms:[armL,armR],body:torso,bag,head,torso,knees:[],elbows:[elbowL,elbowR],sleeves:[],skirt:null,
  demoType,staffFlag:staff,skinKey,isGLB:true,isSkinned:true,animCtrl,carryBox:false,animState:'',step:0
 }
}
function buildGLBPerson(id,staff,demoType,isCrowd=false,staffRole=''){
 const sk=pickSkinnedKey(id,staff,demoType,isCrowd,staffRole)
 if(sk){
  const skAv=buildSkinnedPerson(id,staff,demoType,sk)
  if(skAv){skAv.staffRole=staffRole;return skAv}
 }
 const tmpl=charGLBs[demoType]
 if(!tmpl)return null
 const isKid=demoType==='boy'||demoType==='girl',isMan=demoType==='man'
 const root=group(scene)
 const {root:glbRoot,materials:matList}=cloneCharacterGLB(tmpl)
 root.add(glbRoot)
 const topPalette=staff?[sage]:isMan?['#2c3e52','#3b4d42','#5a463a','#2e323c','#496278','#7c6854']:isKid?['#e88b5a','#5998c5','#f2c14e','#e48ca5','#6db588','#8f7bc7']:['#d98490','#4f7588','#c26658','#e5c8a4','#6a856f','#9f789a']
 const botPalette=isMan?['#222b36','#3b352f','#26384a','#4d453d']:isKid?['#385980','#5e4a3d','#96546a','#3d6658']:['#4e3b38','#2c3c4c','#5e4a44','#3b4a42']
 const hairPalette=['#3d2820','#1f1818','#654032','#2a1e1a','#52372a']
 const accPalette=staff?['#e6c57a']:['#d9b566','#b5463a','#e08a5a','#62a09a','#c97c98']
 const topCol=topPalette[Math.abs(id)%topPalette.length]
 const botCol=botPalette[Math.floor(Math.abs(id)/2)%botPalette.length]
 const hairCol=hairPalette[Math.abs(id)%hairPalette.length]
 const accCol=accPalette[Math.abs(id)%accPalette.length]
 let faceMat=null
 for(const m of matList){
  if(m.name==='Mat_Face')faceMat=m
  else if(m.name==='Mat_Hair')m.color.set(hairCol)
  else if(m.name==='Mat_Top')m.color.set(topCol)
  else if(m.name==='Mat_Bottom')m.color.set(botCol)
  else if(m.name==='Mat_Accent')m.color.set(accCol)
 }
 const torso=glbRoot.getObjectByName('Torso')||glbRoot
 const head=glbRoot.getObjectByName('Head')||torso
 const body=glbRoot.getObjectByName('Body')||torso
 const skirt=glbRoot.getObjectByName('Skirt')||null
 const legs=[glbRoot.getObjectByName('Leg_L'),glbRoot.getObjectByName('Leg_R')].filter(Boolean)
 const knees=[glbRoot.getObjectByName('Knee_L'),glbRoot.getObjectByName('Knee_R')].filter(Boolean)
 const arms=[glbRoot.getObjectByName('Arm_L'),glbRoot.getObjectByName('Arm_R')].filter(Boolean)
 const elbows=[glbRoot.getObjectByName('Elbow_L'),glbRoot.getObjectByName('Elbow_R')].filter(Boolean)
 const sleeves=[glbRoot.getObjectByName('Sleeve_L'),glbRoot.getObjectByName('Sleeve_R')].filter(Boolean)
 const lids=[glbRoot.getObjectByName('Lid_L'),glbRoot.getObjectByName('Lid_R')].filter(Boolean)
 for(const l of lids)l.visible=false
 // Subtle organic height variety while keeping Blender proportions crisp
 const sc=isKid?([.96,1.0,1.04][Math.abs(id)%3]):([.97,1.0,1.03][Math.abs(id)%3])
 glbRoot.scale.setScalar(sc)
 groundObject(glbRoot,0)
 shade(root,0,0,isKid?.62:.82,isKid?.50:.62)
 const bagHost=elbows[1]||torso
 const bag=makeBoutiqueBag(bagHost,.075,isKid?-.22:-.32,.04,isKid?.88:1.06)
 if(typeof staff==='string')label(root,staff,0,isMan?2.04:1.94,0,.76,.22,'#19493f')
 root.userData.blink=id*.623
 let moodSprite=null
 if(!staff){
  moodSprite=new T.Sprite(moodMats.happy)
  moodSprite.position.set(0,isKid?1.44:isMan?2.02:1.92,0)
  moodSprite.scale.set(.25,.25,1);moodSprite.visible=false
  root.add(moodSprite)
 }
 shadows(root)
 const avObj={root,glbRoot,faceMat,expr:'happy',lids,moodSprite,legs,arms,body,bag,head,torso,knees,elbows,sleeves,skirt,demoType,isGLB:true,step:0}
 if(!staff){
  const initExpr=['happy','curious','excited','happy'][Math.abs(id)%4]
  setExpression(avObj,initExpr)
 }
 return avObj
}
function person(id,staff,forcedType,isCrowd=false,staffRole=''){
 let demoType=forcedType
 if(!demoType){
  if(staff){
   const sName=typeof staff==='string'?staff:''
   demoType=(staffRole==='barista'||staffRole==='merchandiser'||MALE_STAFF_NAMES.some(n=>sName.includes(n)))?'man':'woman'
  }else{
   // Real-life mall & boutique mix: women, men, boys & girls (+ mystery VIP woman)
   const prof=customerProfile(Math.abs(id))
   demoType=prof===10?'woman':(['woman','woman','woman','woman','man','man','girl','boy'][prof]||'woman')
  }
 }
 const glbAv=buildGLBPerson(id,staff,demoType,isCrowd,staffRole)
 if(glbAv)return glbAv
 const root=group(scene),torso=group(root)
 const skin=['#ca906f','#e7b994','#ad7151','#e9b490','#d9a682'][id%5]
 const hair=['#382720','#1f1818','#674032','#291d18','#4c3328'][id%5]
 const isKid=demoType==='boy'||demoType==='girl'
 const female=demoType==='woman'||demoType==='girl'
 const isMan=demoType==='man'
 const height=isKid?([.66,.70,.73,.68][id%4]):isMan?([1.05,1.08,1.04,1.07][id%4]):([.96,1.01,.98,1.02,.95][id%5])
 const width=isKid?([.74,.78,.72,.76][id%4]):isMan?([1.06,1.10,1.04,1.08][id%4]):([.94,.99,.96,1.01][id%4])
 const styleVar=Math.abs(id)%4
 const topPalette=staff?[sage]:isMan?['#2c3e52','#3b4d42','#5a463a','#2e323c','#496278','#8b7660']:isKid?['#e88b5a','#5998c5','#f2c14e','#e48ca5','#6db588','#8f7bc7']:['#e9b58d','#41677c','#b74a3a','#e7cfb4','#6a8167','#c97c8e']
 const bottomPalette=isMan?['#222b36','#3b352f','#26384a','#4d453d']:isKid?['#385980','#5e4a3d','#c96b7c','#3d6658']:['#253949','#624339','#33363d','#856454']
 const top=topPalette[id%topPalette.length]
 const bottom=bottomPalette[Math.floor(id/2)%bottomPalette.length]
 shade(root,0,0,.92,.69)
 // Torso silhouette: men have broader athletic shoulders & straight waist; women tapered; kids softer
 const shoulderW=isMan?.228:isKid?.188:.195
 const waistW=isMan?.178:isKid?.168:.142
 const body=drape(torso,textile(top,(isKid&&id%2===0)||id%5===2?1:0),[[.177,.891],[.188,.956],[waistW,1.063],[isMan?.198:.169,1.179],[isMan?.222:.193,1.275],[shoulderW,1.345],[isMan?.195:.173,1.38],[.082,1.415]],.689)
 cyl(torso,skin,0,1.427,0,.061,.17,.068)
 const head=group(torso,0,1.59,.006)
 if(isKid)head.scale.setScalar(1.16)
 for(const a of [-1,1]){
  oval(head,skin,.054*a,-.043,.087,.04,.033,.028)
  oval(head,'#713c32',a*.009,-.052,.138,.004,.002,.002)
 }
 form(head,skin,[[.019,-.141],[.061,-.126],[.087,-.092],[.106,-.038],[.11,.011],[.107,.088],[.088,.118],[.02,.145]],0,0,.008,1.08)
 // Hairstyles differentiated cleanly by Woman / Man / Boy / Girl
 if(demoType==='woman'){
  oval(head,hair,0,.072,-.024,.12,.104,.139)
  oval(head,hair,0,.009,-.079,.119,.139,.079)
  for(const a of [-1,1]){
   for(let n=0;n<4;n++)oval(head,hair,a*(.093+.006*n),-.049+n*.004,-.013*n,.028,.139+n*.008,.056).rotation.z=a*.062
  }
  if(styleVar===0){
   // Long flowing waves
   const backHair=form(head,hair,[[.085,-.235],[.124,-.14],[.128,-.02],[.118,.075],[.06,.115]],0,0,-.038,.74)
   backHair.rotation.x=.14
   for(let n=-2;n<=2;n++)oval(head,hair,n*.032,-.08,-.094,.044,.165+.008*(3-Math.abs(n)),.042).rotation.x=.22
  }else if(styleVar===2){
   // Elegant high bun / updo
   oval(head,hair,0,.135,-.11,.078,.074,.074)
   mesh(head,new T.TorusGeometry(.058,.01,8,20),gold,0,.122,-.105).rotation.x=pi/2
  }else if(styleVar===3){
   // Chic French beret
   const beret=oval(head,['#8b2c3b','#24463d','#c69b54','#384f68'][id%4],.018,.135,-.015,.142,.056,.142)
   beret.rotation.z=-.24
  }else{
   // Chin-length chic bob
   for(const a of [-1,1])for(let l=0;l<3;l++)oval(head,hair,a*(.09+.01*l),-.065-.01*l,-.035+l*.016,.028,.145,.068).rotation.z=a*.07
  }
  for(let i=-5;i<=5;i++){
   let a=i*.243
   oval(head,hair,.092*sin(a),.122-.044*Math.abs(i)/5,.099*cos(a)-.01,.029,.054,.035).rotation.z=-.67+.16*a
  }
 }else if(isMan){
  // Clean masculine short hair: side-part, crew cut, swept-back, or baseball cap
  oval(head,hair,0,.076,-.02,.116,.092,.128)
  oval(head,hair,0,.028,-.072,.114,.098,.072)
  if(styleVar===0){
   // Side-part business hair
   oval(head,hair,.028,.118,.032,.092,.042,.085).rotation.z=-.18
   oval(head,hair,-.058,.102,.025,.055,.036,.075).rotation.z=.22
  }else if(styleVar===1){
   // Neat short buzz / crew cut
   oval(head,hair,0,.095,.012,.112,.064,.118)
  }else if(styleVar===2){
   // Swept-back textured executive cut
   for(let i=-3;i<=3;i++)oval(head,hair,i*.026,.116-.004*Math.abs(i),.028,.026,.042,.078).rotation.x=-.32
  }else{
   // Trendy baseball cap
   const capCol=['#24364a','#2f4a3c','#4a3730','#2a2d34'][id%4]
   oval(head,capCol,0,.098,-.01,.122,.072,.128)
   const brim=box(head,capCol,0,.055,.118,.165,.016,.115)
   brim.rotation.x=.14
  }
 }else if(demoType==='boy'){
  // Cute boy short hair or colorful kid cap
  oval(head,hair,0,.075,-.02,.118,.094,.13)
  oval(head,hair,0,.028,-.072,.114,.095,.072)
  if(styleVar%2===0){
   for(let i=-4;i<=4;i++)oval(head,hair,i*.023,.108,.078-.005*Math.abs(i),.022,.042,.034).rotation.z=-.15*i
  }else{
   const capCol=['#d95843','#3b7ab8','#e3a73b','#489668'][id%4]
   oval(head,capCol,0,.098,-.01,.124,.074,.13)
   box(head,capCol,0,.056,.118,.165,.016,.112).rotation.x=.12
  }
 }else{
  // Girl: adorable twin pigtails with colorful ribbons OR bob with hairband
  oval(head,hair,0,.072,-.024,.12,.102,.136)
  oval(head,hair,0,.016,-.076,.118,.116,.076)
  for(let i=-4;i<=4;i++)oval(head,hair,i*.022,.102,.088-.006*Math.abs(i),.021,.042,.032)
  const ribCol=['#ef7b95','#f4bd4f','#66b8d9','#b888dc'][id%4]
  if(styleVar%2===0){
   for(const a of [-1,1]){
    oval(head,hair,a*.135,.015,-.03,.046,.12,.046).rotation.z=a*.28
    oval(head,ribCol,a*.12,.075,-.02,.032,.024,.024)
   }
  }else{
   mesh(head,new T.TorusGeometry(.116,.014,8,24,pi),ribCol,0,.055,.01).rotation.z=0
   for(const a of [-1,1])oval(head,hair,a*.102,-.035,-.01,.03,.11,.052).rotation.z=a*.06
  }
 }
 // Facial features: women get soft blush/lip/lashes; men get bold brows & natural lip; kids get rosy cute cheeks & simple smile
 for(const sign of [-1,1]){
  if(demoType==='woman'||isKid)oval(head,'#e7a199',.064*sign,-.036,.106,.024,.012,.008)
  oval(head,'#b06c55',.108*sign,-.019,.012,.009,.018,.012)
  oval(head,'#fff5ea',sign*.043,.001,.116,.021,.007,.005)
  oval(head,eyeMat,sign*.043,.001,.121,.0085,.0085,.003)
  oval(head,white,sign*.043+.002,.004,.124,.0027,.0027,.001)
  oval(head,hair,sign*.044,.023,.114,.026,isMan?.0065:.004,.005).rotation.z=-sign*(isMan?.06:.12)
  oval(head,skin,sign*.108,-.019,0,.022,.033,.02)
  if(demoType==='woman'){
   oval(head,hair,sign*.044,.009,.117,.021,.0017,.003).rotation.z=sign*.1
   if(id%2===0){
    link(head,gold,[sign*.119,-.053,.009],[sign*.119,-.086,.013],.002)
    oval(head,cream,sign*.119,-.086,.013,.009,.014,.009)
   }
   oval(head,gold,sign*.119,-.055,.009,.009,.016,.009)
  }
 }
 oval(head,skin,0,-.023,.122,.014,.033,.017)
 oval(head,skin,0,-.045,.129,.018,.013,.015)
 const lipCol=demoType==='woman'?'#b55d55':isKid?'#c77f72':'#a46f5c'
 oval(head,lipCol,0,-.069,.11,.024,.0055,.005)
 if(demoType==='woman')oval(head,'#c77768',0,-.076,.107,.021,.005,.004)
 oval(head,skin,0,-.101,.08,.046,.024,.02)
 // Optional eyewear: women round gold frames; men rectangular dark frames
 if(demoType==='woman'&&id%4===0){
  for(const a of [-1,1]){
   const lens=mesh(head,new T.TorusGeometry(.03,.0026,6,24),gold,a*.043,-.001,.127)
   lens.scale.y=.77
   link(head,gold,[a*.071,.009,.124],[a*.113,.012,-.012],.002)
   link(head,gold,[a*.014,.001,.126],[0,.008,.129],.002)
  }
 }else if(isMan&&styleVar===0){
  for(const a of [-1,1]){
   box(head,ink,a*.044,.002,.127,.052,.034,.006)
   box(head,'#dceef5',a*.044,.002,.129,.044,.025,.003)
   link(head,ink,[a*.07,.008,.125],[a*.11,.01,-.01],.0022)
  }
  box(head,ink,0,.006,.127,.018,.004,.005)
 }
 // Outfit upper details: suit tie for men, collar/necklace for women, cute overalls/collar for kids
 if(isMan&&!staff&&styleVar===0){
  // Men's business suit white shirt V + silk necktie
  box(torso,white,0,1.25,.126,.085,.28,.02)
  box(torso,'#8e2c36',0,1.21,.139,.032,.25,.012)
  box(torso,'#8e2c36',0,1.35,.142,.042,.038,.014)
  for(const a of [-1,1]){
   const lapel=box(torso,top,a*.068,1.27,.132,.058,.24,.018);lapel.rotation.z=a*.22
  }
 }else if(isMan&&!staff&&styleVar===2){
  // Men's streetwear hoodie collar + front pocket
  cyl(torso,cream,0,1.375,.02,.108,.055)
  box(torso,top,0,1.03,.132,.22,.12,.025)
  for(const a of [-1,1])link(torso,cream,[a*.032,1.36,.118],[a*.036,1.22,.138],.005)
 }else if(isKid){
  // Kids cheerful graphic chest stripe / overalls straps
  box(torso,cream,0,1.22,.132,.22,.048,.016)
  if(styleVar%2===1){
   for(const a of [-1,1])box(torso,bottom,a*.085,1.15,.128,.042,.36,.018)
  }
 }else{
  for(const a of [-1,1]){
   let collar=box(torso,cream,a*.053,1.363,.102,.054,.113,.013);collar.rotation.z=-a*.57
  }
  for(let i=0;i<4;i++)oval(torso,cream,0,1.286-.068*i,.137-i*.009,.007,.007,.008)
 }
 const legs=[],arms=[],knees=[],elbows=[],sleeves=[]
 // Skirt only for some women & girls (not every woman, and never men/boys!)
 const wearsSkirt=(demoType==='woman'&&styleVar%2===0)||(demoType==='girl')
 const skirt=wearsSkirt?drape(torso,textile(bottom),[[.222,.505],[.21,.62],[.198,.867],[.178,.97]],.75,.049):null
 const shorts=demoType==='boy'&&styleVar%2===0
 if(!isKid){
  cyl(torso,'#493327',0,.971,0,.204,.05,.152)
  box(torso,gold,0,.97,.137,.049,.032,.008)
 }
 if(staff)box(torso,cream,.093,1.298,.124,.083,.046,.014)
 const shoeCol=isKid?'#f4f2ec':isMan&&styleVar===2?'#eef0f2':'#382a25'
 for(let a of [-1,1]){
  let leg=group(root,a*(isMan?.096:.089),.91,0),arm=group(torso,a*(isMan?.222:.202),1.345,0)
  legs.push(leg);arms.push(arm)
  let knee=group(leg,0,-.421,0),elbow=group(arm,a*.019,-.312,.012)
  knees.push(knee);elbows.push(elbow)
  form(leg,bottom,[[.061,-.46],[.068,-.35],[.079,-.18],[.09,-.035],[.077,.027]],0,0,0,1.13)
  const bareShin=wearsSkirt||shorts
  form(knee,bareShin?skin:bottom,[[.041,-.414],[bareShin?.036:.061,-.36],[.058,-.169],[.056,-.075],[.059,.012]],0,0,0,1.17)
  if(!bareShin)cyl(knee,bottom,0,-.345,0,.068,.037,.077)
  if(isKid)cyl(knee,white,0,-.34,0,.048,.11,.048)
  oval(knee,shoeCol,0,-.427,.038,.067,.056,.126)
  oval(knee,isKid?'#d96254':'#211e1a',0,-.462,.038,.068,.024,.133)
  sleeves.push(form(arm,textile(top),[[.05,-.175],[.056,-.11],[.064,-.02],[.056,.042],[.025,.06],[0,.064]],0,0,0,1.06))
  // Long sleeves for men's suits/hoodies
  if(isMan&&(styleVar===0||styleVar===2)){
   link(arm,top,[0,-.15,0],[a*.019,-.314,.012],.048)
   form(elbow,top,[[.033,-.205],[.038,-.14],[.046,-.04],[.046,0]],0,0,0,1.04)
  }else{
   link(arm,skin,[0,-.15,0],[a*.019,-.314,.012],.043)
   form(elbow,skin,[[.025,-.242],[.031,-.185],[.042,-.052],[.042,0]],0,0,0,1.04)
  }
  oval(elbow,skin,0,0,0,.043,.044,.043)
  if(a===1&&!isKid)cyl(elbow,isMan?ink:gold,0,-.207,0,.035,.016)
  oval(elbow,skin,0,-.257,0,.026,.045,.039)
  for(let finger=0;finger<4;finger++){
   let z=.026-finger*.017,l=[.047,.055,.05,.041][finger]
   oval(elbow,skin,-a*.004,-.282-l/2,z,.011,l*.65,.009).rotation.z=-a*.17
  }
  oval(elbow,skin,-.022*a,-.249,.027,.014,.031,.016)
  arm.rotation.z=a*.071
 }
 // Accessories: women pearls/handbag; kids cute backpack; men messenger bag
 if(demoType==='woman'&&!staff&&id%2===0){
  for(let l=-4;l<=4;l++)oval(torso,gold,l*.016,1.32+.003*l*l,.136-.001*l*l,.006,.006,.005)
  oval(torso,cream,0,1.304,.143,.012,.015,.006)
 }
 if(isKid){
  const packCol=demoType==='boy'?['#3b7ab8','#e06a4a','#4e996b'][id%3]:['#f08aa6','#f2c35a','#b487d9'][id%3]
  box(torso,packCol,0,1.16,-.16,.24,.28,.12)
  box(torso,cream,0,1.10,-.225,.16,.11,.025)
 }else if(!staff&&id%4===2){
  link(torso,walnut,[-.144,1.376,.11],[.184,.96,.126],.012)
  box(torso,isMan?'#2b333d':'#8f5537',.181,.878,.11,.133,.177,.116)
  box(torso,gold,.181,.898,.171,.04,.018,.013)
 }
 const bag=makeBoutiqueBag(elbows[1],.095,-.399,.045,1.06)
 if(typeof staff=='string')label(root,staff,0,1.99,0,.85,.26,'#19493f')
 root.scale.set(width,height,width)
 // Collapse procedural placeholder sub-meshes into instanced draw calls while preserving limb animation hierarchy!
 batch(head,true)
 const skipTemp=[]
 for(const g of [head,...arms,skirt,body].filter(Boolean))g.traverse(o=>{if(o.isMesh&&!o.userData.racked){o.userData.racked=true;skipTemp.push(o)}})
 batch(torso,true)
 for(const o of skipTemp)o.userData.racked=false
 for(const k of knees)batch(k,true)
 const bagTemp=[]
 bag.traverse(o=>{if(o.isMesh&&!o.userData.racked){o.userData.racked=true;bagTemp.push(o)}})
 for(const e of elbows)batch(e,true)
 for(const o of bagTemp)o.userData.racked=false
 const lids=[-1,1].map(sign=>oval(head,skin,sign*.043,.001,.126,.024,.009,.004))
 root.userData.blink=id*.623
 let moodSprite=null
 if(!staff){
  moodSprite=new T.Sprite(moodMats.happy)
  moodSprite.position.set(0,2.08,0);moodSprite.scale.set(.44,.44,1);moodSprite.visible=false
  root.add(moodSprite)
 }
 shadows(root)
 return {root,lids,moodSprite,legs,arms,body,bag,head,torso,knees,elbows,sleeves,skirt,demoType,step:0}
}


const walkers=new Map(), peers=new Map()
let data,layout=[],draft=null,sel=-1,signature='',theme=0,edit=false,goal=[],yaw=0,pitch=-.19,player=new V(.06,1.61,4.27),stamp=0
const keys=new Set(),stick={x:0,z:0}
let hit=[],pointer=null,selectedBox
const product=a=>a[4]??(a[0]<3?a[0]:-1)
// The terminal faces local +Z. Only meshes that change after instancing stay separate.
const kioskLED=['#75efbd','#ffd66b','#6deaff','#ffcc56','#a6ed92','#9cf5bd'].map(color=>new T.MeshBasicMaterial({color}))
const kioskStageInfo=[
 ['欢迎自助结账','将吊牌条码对准下方感应区','#75efbd'],
 ['顾客前往中','自助收银台准备就绪','#ffd66b'],
 ['正在扫描商品','已识别吊牌 · 正在核价','#6deaff'],
 ['请扫码付款','支持微信 / 支付宝 / 会员卡','#f4c86a'],
 ['请取走购物袋','小票已打印 · 欢迎再次光临','#a6ed92'],
 ['支付成功','感谢惠顾 FLEUR 花间衣铺','#9cf5bd']
]
const kioskScreenMats=kioskStageInfo.map(([title,sub,accent],idx)=>{
 const cv=document.createElement('canvas');cv.width=320;cv.height=240
 const c=cv.getContext('2d')
 const bg=c.createLinearGradient(0,0,0,240)
 bg.addColorStop(0,'#122e28');bg.addColorStop(1,'#1a3d35')
 c.fillStyle=bg;c.fillRect(0,0,320,240)
 c.strokeStyle='rgba(204,167,104,.55)';c.lineWidth=3;c.strokeRect(10,10,300,220)
 c.fillStyle='#e8cfa0';c.font='600 13px "Noto Sans SC",sans-serif';c.textAlign='left'
 c.fillText('FLEUR · 自助收银终端',22,34)
 c.fillStyle=accent;c.beginPath();c.arc(292,29,5,0,pi*2);c.fill()
 c.strokeStyle='rgba(232,207,160,.25)';c.lineWidth=1;c.beginPath();c.moveTo(22,46);c.lineTo(298,46);c.stroke()
 c.fillStyle='rgba(255,250,240,.08)';c.fillRect(22,58,276,84)
 c.strokeStyle='rgba(232,207,160,.22)';c.strokeRect(22,58,276,84)
 c.fillStyle='#fff6e4';c.font='700 24px "Noto Sans SC",sans-serif';c.textAlign='center'
 c.fillText(title,160,97)
 c.fillStyle='#cddcd4';c.font='400 12px "Noto Sans SC",sans-serif'
 c.fillText(sub,160,124)
 // Minimalist barcode / QR cue card
 c.fillStyle='#f8f3e8';c.fillRect(118,156,84,48)
 c.fillStyle='#1b2e2a'
 if(idx===3){
  for(let r=0;r<5;r++)for(let col=0;col<5;col++)if((r+col)%2===0||(r===0&&col<2)||(r===4&&col>2))c.fillRect(138+col*9,161+r*8,7,6)
 }else{
  for(let b=0;b<14;b++)c.fillRect(126+b*5,163,b%3===0?3:1.8,32)
 }
 // Step indicator dots
 for(let s=0;s<6;s++){
  c.fillStyle=s===idx?accent:'rgba(255,255,255,.22)'
  c.beginPath();c.arc(120+s*16,217,s===idx?4:2.5,0,pi*2);c.fill()
 }
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return new T.MeshStandardMaterial({map:tex,roughness:.24,metalness:.06,emissive:'#0d241f',emissiveMap:tex,emissiveIntensity:.55})
})
function selfTerminal(g){
 shade(g,0,0,1.38,1.35)
 const stand=group(g)
 let screenMesh=null,signal=null,beam=null,slip=null
 if(propGLBs.kiosk){
  const km=clonePropGLB(propGLBs.kiosk)
  stand.add(km)
  km.updateMatrixWorld(true)
  let glowObj=null,frameObj=null,pedObj=null
  km.traverse(o=>{
   if(!o.isMesh)return
   if(o.name==='Kiosk_GlowScreen')glowObj=o
   else if(o.name==='Kiosk_BrassFrame')frameObj=o
   else if(o.name==='Kiosk_WalnutPedestal')pedObj=o
  })
  const bScreen=glowObj?new T.Box3().setFromObject(glowObj):new T.Box3(new V(-.26,1.08,.04),new V(.26,1.44,.12))
  const bFrame=frameObj?new T.Box3().setFromObject(frameObj):bScreen
  const bPed=pedObj?new T.Box3().setFromObject(pedObj):new T.Box3(new V(-.34,0,-.3),new V(.34,.96,.3))
  if(glowObj)glowObj.material=new T.MeshStandardMaterial({color:'#162c27',roughness:.3,metalness:.1})
  const sw=Math.max(.34,bScreen.max.x-bScreen.min.x-.025),sh=Math.max(.26,bScreen.max.y-bScreen.min.y-.025)
  const scx=(bScreen.min.x+bScreen.max.x)/2,scy=(bScreen.min.y+bScreen.max.y)/2
  screenMesh=mesh(stand,plane,kioskScreenMats[0],scx,scy,bScreen.max.z+.006,sw,sh)
  const fy=bFrame.max.y+.014,fz=(bFrame.min.z+bFrame.max.z)/2
  box(stand,trimFinish,scx,fy-.002,fz,sw*.76,.024,.032)
  signal=box(stand,kioskLED[0],scx,fy+.012,fz,sw*.68,.014,.02)
  const py=bPed.max.y+.006,pz=Math.min(bPed.max.z-.09,.17)
  box(stand,ink,.06,py,pz,.31,.014,.22)
  box(stand,trimFinish,.06,py+.008,pz,.322,.004,.232)
  box(stand,'#1c3e3a',.06,py+.011,pz,.26,.004,.175)
  beam=box(stand,kioskLED[2],.06,py+.016,pz,.23,.007,.011)
  slip=box(stand,white,-.18,py-.14,bPed.max.z+.01,.14,.09,.005)
  slip.rotation.x=-.42
 }else{
  const display=group(stand,0,1.408,-.113)
  display.rotation.x=-.146
  box(stand,ink,0,.052,0,.69,.1,.6)
  box(stand,sage,0,.54,0,.61,.92,.52)
  box(stand,gold,0,.14,0,.62,.035,.53)
  box(stand,cream,0,.997,0,.72,.082,.66)
  box(stand,walnut,0,.944,0,.68,.036,.61)
  for(const x of [-.274,.274])box(stand,gold,x,.55,.263,.014,.75,.012)
  box(stand,ink,0,.8,.268,.31,.055,.026)
  box(stand,walnut,0,.485,.266,.413,.394,.024)
  for(let j=0;j<3;j++){
   const z=.285+j*.014
   box(stand,'#d4ab78',0,.433-j*.014,z,.326,.257,.014)
   for(const dx of [-.07,.07])link(stand,walnut,[dx,.537-j*.014,z],[0,.624-j*.014,z],.008)
  }
  box(stand,ink,.074,1.044,.129,.343,.02,.279)
  box(stand,'#224a45',.074,1.056,.129,.304,.01,.239)
  const reader=group(stand,-.239,1.101,.167)
  reader.rotation.x=-.61
  box(reader,ink,0,0,0,.14,.218,.068)
  box(reader,'#79ccbc',0,.032,.036,.113,.103,.01)
  for(let i=0;i<3;i++)box(reader,i===2?gold:cream,-.038+i*.038,-.057,.039,.028,.023,.009)
  box(stand,steelMat,0,1.359,-.196,.095,.675,.082)
  box(display,ink,0,0,0,.656,.474,.075)
  screenMesh=mesh(display,plane,kioskScreenMats[0],0,0,.042,.59,.41)
  signal=box(stand,kioskLED[0],0,1.677,-.153,.46,.022,.034)
  beam=box(stand,kioskLED[2],.074,1.067,.13,.26,.009,.012)
  slip=box(stand,white,0,.802,.299,.16,.095,.006)
  slip.rotation.x=-.42
 }
 const beamBaseZ=beam.position.z
 for(const m of [screenMesh,signal,beam,slip])m.userData.racked=true
 beam.visible=slip.visible=false
 batch(stand)
 stand.traverse(m=>{if(m.isMesh)m.userData.racked=true})
 g.userData.kiosk={stand,screenMesh,signal,beam,beamBaseZ,slip,stage:0}
}
function showTerminal(k,stage,now){
 if(k.stage!==stage){
  k.stage=stage
  if(k.screenMesh)k.screenMesh.material=kioskScreenMats[stage]||kioskScreenMats[0]
  k.signal.material=kioskLED[stage]
  k.beam.visible=stage===2;k.slip.visible=stage===5
 }
 if(stage===2)k.beam.position.z=(k.beamBaseZ??.13)+.075*sin(now*9)
}
function fixtureModel(g,k,id,count,price,live=g.parent===decor){
 if(k===6){
 shade(g,0,0,3.1,1.5)
 if(propGLBs.island){
  const isl=groundObject(clonePropGLB(propGLBs.island),0)
  // Physically strip static decorative stacks when displaying live SKU stacks so zero overlap or batch resurrection occurs!
  if(count>0){const rm=[];isl.traverse(o=>{if(o.name&&o.name.toLowerCase().includes('fold'))rm.push(o)});for(const o of rm)o.removeFromParent()}
  g.add(isl)
 }else{
  bevelBox(g,walnut,0,.43,0,1.94,.82,.78);bevelBox(g,gold,0,.85,0,1.98,.032,.82);bevelBox(g,cream,0,.88,0,1.92,.04,.76)
  for(let a of [-.22,.22])cyl(g,gold,a,1.29,0,.018,.82)
  link(g,gold,[-.24,1.65,0],[.24,1.65,0],.018)
 }
 for(let side of [-1,1])for(let n=0;n<Math.min(4,Math.floor((count-1+(side<0?1:0))/2));n++){
 const col=data?.shop?.designs?.[id]?.color||palettes[id%6][(n+(side>0?4:0))%8]
 const slab=mesh(g,foldedSlabGeo,col,side*.56,.89+n*.05,0,.82,1,.88)
 slab.rotation.y=(n%2?1:-1)*.04
 }
 if(id>=0){
 if(count>0){
 const spec=data?.shop?.designs?.[id]
 const topG=group(g,0,1.505,0);garment(topG,spec?.kind??id,spec?.color||palettes[id%6][0],0,spec);topG.scale.setScalar(.72)
 topG.traverse(m=>m.userData.racked=true)
 if(live)displayItems.push({node:topG,k:id,home:topG.position.clone()})
 else inspectOnlyItems.push({node:topG,k:id,label:shortNames[id%6]||'中岛主打成衣'})
 }
 if(!live)return
 const tagG=group(g,0,1.86,0)
 for(let a of [0,pi]){
 let p2=group(tagG);p2.rotation.y=a
 const plate=label(p2,(id>=6?window.itemName(id):shortNames[id])+'  ¥'+price,0,0,.024,.56,.135,'#f6f1e7','#2c2620')
 plate.userData.sku=id;allPriceTags.push(plate)
 if(id>=6)priceTags.push(plate)
 }
 addDecorProx(tagG,1,1,2.25,1)
 }
 return
 }
 if(k===7){
 shade(g,0,0,1.5,1.5)
 if(propGLBs.mannequin){
  const mq=groundObject(clonePropGLB(propGLBs.mannequin),0)
  if(id>=0&&count>0){const bust=mq.getObjectByName('CoutureBust');if(bust)bust.removeFromParent()}
  g.add(mq)
 }else{
  cyl(g,walnut,0,.1,0,.44,.2);cyl(g,gold,0,.22,0,.46,.04);cyl(g,cream,0,.25,0,.42,.04)
  cyl(g,gold,0,.78,0,.032,1.02)
  form(g,'#e5d5bc',[[.07,1.04],[.16,1.12],[.13,1.25],[.17,1.44],[.15,1.53],[.05,1.59]],0,0,0,.68)
  oval(g,gold,0,1.64,0,.052,.072,.052)
 }
 if(id>=0){
 if(count>0){
 const spec=data?.shop?.designs?.[id]
 const dress=group(g,0,1.55,0);garment(dress,spec?.kind??id,spec?.color||palettes[id%6][0],0,spec,true);dress.scale.setScalar(.96)
 dress.traverse(m=>m.userData.racked=true)
 if(live)displayItems.push({node:dress,k:id,home:dress.position.clone()})
 else inspectOnlyItems.push({node:dress,k:id,label:shortNames[id%6]||'模特主打款'})
 }
 if(!live)return
 const plate=label(g,(id>=6?window.itemName(id):shortNames[id])+' ¥'+price,0,.14,.485,.56,.14,'#f6f1e7','#2c2620')
 plate.userData.sku=id;allPriceTags.push(plate)
 if(id>=6)priceTags.push(plate)
 addDecorProx(plate,.56,.14,2.25,1)
 }
 return
 }
 if(k===8)return selfTerminal(g)
 if(k===9){
 shade(g,0,0,1.4,1.4)
 if(propGLBs.gacha){
  g.add(clonePropGLB(propGLBs.gacha))
 }else{
  box(g,sage,0,.44,0,.62,.88,.58);box(g,gold,0,.05,0,.66,.09,.62)
  cyl(g,gold,0,.44,.3,.095,.05).rotation.x=pi/2
  box(g,ink,0,.22,.28,.22,.18,.08)
  const dome=mesh(g,ball,new T.MeshStandardMaterial({color:'#e7f7f4',roughness:.06,metalness:.14,transparent:true,opacity:.32,envMapIntensity:1.9}),0,1.24,0,.35,.35,.35)
  dome.userData.racked=true
  const caps=['#e66c5c','#f4c85b','#67b495','#6b8cc7','#d48bb8','#f5e4b8']
  for(let n=0;n<14;n++){
  const a=n*2.39,r=.14+(n%3)*.06,y=1.05+(n%4)*.11
  oval(g,caps[n%caps.length],r*sin(a),y,r*cos(a),.078,.078,.078)
  }
  cyl(g,gold,0,1.59,0,.15,.07);oval(g,gold,0,1.65,0,.06,.06,.06)
 }
 label(g,'花 间 扭 蛋',0,.82,.29,.52,.13,'#153a33','#ffe49e')
 return
 }
 if(k===10){
 shade(g,0,0,1.3,1.1)
 if(propGLBs.mirror){
  g.add(clonePropGLB(propGLBs.mirror))
  if(live)mirrors.push(mesh(g,mirrorSurface,silver,0,0,.067))
  mirrorEdges.forEach((geo,i)=>mesh(g,geo,i?trimFinish:gold,0,0,.078))
  for(const side of [-1,1]){
   cyl(g,trimFinish,.392*side,1.04,0,.026,.04).rotation.z=pi/2
   box(g,walnut,.31*side,.028,-.1,.115,.05,.49)
   box(g,trimFinish,.31*side,.03,.145,.116,.042,.012)
  }
 }else{
  box(g,walnut,0,.06,0,.78,.12,.42);box(g,gold,0,1.02,0,.72,1.82,.07)
  box(g,fittingMirror,0,1.02,.038,.62,1.72,.018)
  for(const side of [-1,1]){
   box(g,lamp,side*.332,1.02,.039,.013,1.72,.013)
   link(g,walnut,[side*.245,.11,-.17],[side*.245,.97,-.037],.022)
  }
  box(g,trimFinish,0,1.947,0,.75,.034,.095)
 }
 return
 }
 if(k===11){
 shade(g,0,0,1.6,1.6)
 if(propGLBs.photo_wall){
  g.add(clonePropGLB(propGLBs.photo_wall))
 }else{
  box(g,'#8c3846',0,.02,0,.9,.04,.9)
  box(g,cream,0,1.02,-.24,.84,1.96,.1)
  box(g,'#e9cbd2',0,1.02,-.18,.74,1.82,.04)
  const blooms=['#e27b8f','#f6bfd0','#fff0e0','#d45873','#f2a5b6']
  for(let n=0;n<14;n++){
  const a=-pi*.05+n*pi*1.1/13
  oval(g,blooms[n%blooms.length],.38*cos(a),1.48+.42*sin(a),-.13,.095,.095,.065)
  }
  cyl(g,gold,.34,.72,.26,.016,1.4)
  const ring=mesh(g,new T.TorusGeometry(.16,.018,12,36),lamp,.34,1.46,.26)
  ring.userData.racked=true
 }
 label(g,'人 靠 衣 装',0,1.25,-.175,.58,.16,'#8c3846','#ffe6b0')
 label(g,'📷 打卡花墙',0,.48,-.175,.56,.14,sage,'#ffe6a6')
 return
 }
 if(k>=13&&BD?.FIXTURES_60?.[k-2]){
 const fx=BD.FIXTURES_60[k-2],c=fx.color||gold,sh=fx.shape
 shade(g,0,0,smallKinds.includes(k)?1.4:2.8,1.4)
 const markPick=(node,lbl,inspectSku=-1)=>{
  if(!live||!node)return
  node.traverse(m=>{m.userData.racked=true})
  // Capture the mesh's real surface tint so 360° inspect matches the exact item color on the shelf!
  let pickColor=null
  node.traverse(m=>{if(!pickColor&&m.isMesh&&m.material?.color&&!/brass|gold|sole|wood|hanger/i.test(m.name))pickColor='#'+m.material.color.getHexString()})
  displayItems.push({node,k:-1,inspectSku,pickColor,home:node.position.clone(),homeRot:node.rotation.clone(),homeScale:node.scale.clone(),label:lbl})
 }
 const markGlbPickables=(root,lbl,skuPool=null)=>{
  let idx=0
  root.traverse(o=>{
   if(o.name&&o.name.startsWith('Pick_')){
    const sId=skuPool&&skuPool.length?skuPool[idx%skuPool.length]:-1
    const sName=sId>=0?(BD?.CATALOG_200?.[sId]?.name||lbl):lbl
    markPick(o,sName,sId);idx++
   }
  })
 }
 if(fx.id===49){
  bevelBox(g,walnut,0,.06,0,.72,.12,.46)
  cyl(g,gold,0,.49,0,.036,.78)
  bevelBox(g,gold,0,1.26,0,.76,1.1,.068)
  box(g,panelFinish,0,1.26,.038,.695,1.035,.02)
  label(g,'本 季 精 选',0,1.634,.054,.59,.14,'#253a34')
  const sample=garment(g,3,'#ebae99',1.41,{sleeve:0,trim:2})
  sample.scale.setScalar(.46);sample.position.z=.12
  box(g,gold,0,.846,.054,.51,.012,.012)
 }else if(fx.id===51){
  // Gift wrapping worktop, paper rolls, ribbon spools and a dispenser.
  bevelBox(g,wood,0,.444,0,1.89,.88,.702)
  bevelBox(g,cream,0,.924,0,1.97,.084,.758)
  for(const side of [-1,1]){
   box(g,panelFinish,.464*side,.462,.353,.897,.78,.023)
   box(g,gold,.135*side,.629,.383,.143,.026,.038)
   cyl(g,gold,.82*side,1.172,-.23,.021,.42)
  }
  link(g,gold,[-.84,1.361,-.23],[.84,1.361,-.23],.019)
  for(let j=-3;j<=3;j++)cyl(g,linen[(j+3)%linen.length],j*.215,1.361,-.23,.093,.2).rotation.z=pi/2
  ribbonBox(g,-.56,.969,.013,2);ribbonBox(g,0,.969,.013,1)
  bevelBox(g,ink,.612,1.029,.11,.318,.122,.195)
  cyl(g,gold,.614,1.121,.105,.096,.068).rotation.x=pi/2
 }else if(fx.id===52){
  bevelBox(g,c,0,.07,0,.81,.14,.62)
  for(const side of [-1,1])bevelBox(g,c,.36*side,.89,0,.046,1.56,.54)
  for(let j=0;j<3;j++){
   const y=.18+.527*j
   bevelBox(g,wood,0,y,0,.78,.047,.58)
   for(let n=-2;n<=2;n++){
    const z=.066*n
    box(g,n%2?cream:panelFinish,0,y+.188,z,.498,.332,.062)
    for(const s of [-1,1])link(g,gold,[s*.094,y+.352,z],[0,y+.441,z],.009)
   }
  }
 }else if(fx.id===58){
  bevelBox(g,c,0,.97,0,1.86,1.92,.686)
  box(g,ink,0,.974,.345,1.79,1.845,.019)
  for(const side of [-1,1]){
   bevelBox(g,c,side*.45,.973,.363,.872,1.82,.024)
   box(g,steelMat,side*.121,.997,.393,.038,.264,.045)
   for(let n=0;n<4;n++)box(g,ink,side*.45,1.49+n*.067,.378,.476,.022,.009)
  }
  label(g,'清 洁 用 具',0,1.329,.385,.67,.148,'#253a34')
 }else if(sh==='arch_rack'){
  if(propGLBs.rack){
   const m=groundObject(clonePropGLB(propGLBs.rack),0)
   g.add(m)
   markGlbPickables(m,fx.name+' · 礼服成衣',[3,63,2,64,5,72])
  }else{
   bevelBox(g,walnut,0,.08,0,1.9,.14,.74);bevelBox(g,c,0,.16,0,1.86,.03,.7)
   for(const s of [-.86,.86])cyl(g,c,s,.96,0,.028,1.58)
   mesh(g,new T.TorusGeometry(.86,.028,12,36,pi),c,0,1.74,0)
   for(let n=0;n<4;n++){const m=group(g,-.54+n*.36,1.442,0);m.rotation.y=-.5;garment(m,(fx.id+n)%6,palettes[(fx.id+n)%6][n%8]);markPick(m,fx.name+' · 礼服成衣')}
  }
 }else if(sh==='double_rack'){
  bevelBox(g,walnut,0,.07,0,1.92,.14,.78);bevelBox(g,gold,0,.15,0,1.88,.025,.74)
  for(const sz of [-.22,.22]){
   for(const sx of [-.86,.86])cyl(g,c,sx,.94,sz,.024,1.56)
   link(g,c,[-.86,1.7,sz],[.86,1.7,sz],.024)
   for(let n=0;n<4;n++){const m=group(g,-.54+n*.36,1.52,sz);m.rotation.y=sz>0?-.45:.45;garment(m,(fx.id+n)%6,palettes[(fx.id+n)%6][n%8]);m.scale.setScalar(.86);markPick(m,fx.name+' · 精选成衣')}
  }
 }else if(sh==='pants_rack'){
  if(propGLBs.pants_rack){
   const m=clonePropGLB(propGLBs.pants_rack);m.scale.set(1.24,1.06,1.12);g.add(groundObject(m,0));markGlbPickables(m,fx.name+' · 精选裤装',[53,56,58,52,105,111])
  }else{
   bevelBox(g,walnut,0,.07,0,1.88,.14,.72)
   for(const sx of [-.84,.84])cyl(g,c,sx,.62,0,.028,1.08)
   link(g,gold,[-.84,1.14,0],[.84,1.14,0],.028)
   for(let n=0;n<8;n++){
    const px=-.68+n*.195
    link(g,steelMat,[px,1.14,-.24],[px,1.14,.24],.012)
    const pg=group(g,px,.82,0)
    box(pg,textile(['#2b3e52','#4a5562','#6e5a46','#24303c','#8a7a68'][n%5],n%2),0,0,0,.085,.62,.42)
    markPick(pg,fx.name+' · 精选裤装')
   }
  }
 }else if(sh==='kids_rack'){
  bevelBox(g,cream,0,.06,0,1.78,.12,.68);bevelBox(g,c,0,.13,0,1.74,.03,.64)
  for(const sx of [-.78,.78])cyl(g,c,sx,.72,0,.026,1.18)
  link(g,c,[-.78,1.3,0],[.78,1.3,0],.026)
  for(let n=0;n<5;n++){const m=group(g,-.56+n*.28,1.15,0);m.rotation.y=-.5;garment(m,n%4,['#f2b866','#e98c9a','#73b7d4','#88c498','#d59be0'][n]);m.scale.setScalar(.72);markPick(m,fx.name+' · 萌趣童装')}
 }else if(sh==='grid_shelf'){
  if(propGLBs.grid_shelf){
   const m=clonePropGLB(propGLBs.grid_shelf);m.scale.set(1.24,1.04,1.16);g.add(groundObject(m,0));markGlbPickables(m,fx.name+' · 叠装服饰')
  }else{
   box(g,c,0,.95,0,1.9,.08,.68);box(g,walnut,0,.06,0,1.94,.12,.72);box(g,c,0,1.86,0,1.92,.08,.7)
   for(const sy of [.65,1.25])box(g,c,0,sy,0,1.88,.04,.66)
   for(const sx of [-.92,-.31,.31,.92])box(g,c,sx,.96,0,.05,1.8,.66)
   const cols=['#e6b89c','#6b8f7e','#d9788e','#486d87','#f2d79c','#9e7bb5']
   for(let row=0;row<3;row++)for(let col=0;col<3;col++){
    const stackG=group(g,-.61+col*.61,.2+row*.6,0)
    for(let s=0;s<3;s++)box(stackG,textile(cols[(row*3+col+s)%6]),0,s*.075,0,.42,.062,.44)
    markPick(stackG,fx.name+' · 叠装服饰')
   }
  }
 }else if(sh==='jewelry_case'){
  if(propGLBs.jewelry_case){
   const jc=clonePropGLB(propGLBs.jewelry_case)
   g.add(jc)
   jc.traverse(o=>{if(o.isMesh&&/pearl|neck|ring|gem/i.test(o.name))markPick(o,'💎 精品珠宝首饰')})
  }else{
   box(g,c,0,.48,0,.84,.96,.72);box(g,gold,0,.98,0,.86,.045,.74)
   box(g,'#122b25',0,1.02,0,.76,.03,.64)
   const gl=new T.MeshStandardMaterial({color:'#e8f8fb',transparent:true,opacity:.24,roughness:.04,metalness:.16,envMapIntensity:1.95,depthWrite:false})
   box(g,gl,0,1.36,0,.8,.66,.68)
   for(const sx of [-.39,.39])for(const sz of [-.33,.33])cyl(g,gold,sx,1.36,sz,.014,.66)
   box(g,lamp,0,1.66,0,.64,.02,.04)
   const j1=group(g,-.06,1.25,0);accessoryModel(j1,13,'#e6c05a',0).scale.setScalar(.86);markPick(j1,'💎 珍珠项链首饰')
   const j2=group(g,.21,1.14,.11);accessoryModel(j2,14,'#d4a644',0);markPick(j2,'💎 鎏金耳饰戒指盒')
  }
 }else if(sh==='shoe_rack'){
  if(propGLBs.shoe_rack){
   const m=clonePropGLB(propGLBs.shoe_rack);m.scale.set(1.26,1.08,1.18);g.add(groundObject(m,0));markGlbPickables(m,'👟 精品鞋履',[250,252,255,259,253,258])
  }else{
   box(g,walnut,0,.07,0,1.9,.14,.72);box(g,gold,0,.15,0,1.86,.024,.68)
   for(const sx of [-.86,.86])box(g,c,sx,.85,0,.06,1.56,.64)
   const sCols=['#c94b58','#2b3036','#d8a962','#f2ece2','#4a6984','#8c4a32']
   for(let row=0;row<3;row++){
    const shf=box(g,c,0,.42+row*.44,0,1.76,.035,.54);shf.rotation.x=.22
    for(let col=0;col<5;col++){
     const pair=group(g,-.68+col*.34,.42+row*.44,0)
     pair.rotation.x=.22
     for(const side of [-1,1]){
      const shoe=group(pair,side*.068,.021,0)
      shoe.rotation.y=side*.095
      const upper=sCols[(row*5+col)%6]
      box(shoe,ink,0,.012,0,.105,.024,.235)
      box(shoe,upper,0,.051,.026,.102,.055,.174)
      box(shoe,upper,0,row===2?.117:.066,-.068,.099,row===2?.186:.085,.115)
      box(shoe,row===2?gold:cream,0,row===2?.152:.081,.006,.091,.014,.026)
     }
     markPick(pair,'👟 精品鞋履')
    }
   }
  }
 }else if(sh==='bag_rack'){
  if(propGLBs.bag_rack){
   const m=clonePropGLB(propGLBs.bag_rack);m.scale.set(1.26,1.06,1.04);g.add(groundObject(m,0));markGlbPickables(m,'👜 奢华皮具包袋',[238,246,240,245])
  }else{
   box(g,walnut,0,.08,0,1.9,.16,.72);box(g,gold,0,.17,0,1.86,.025,.68)
   for(const sx of [-.88,.88])cyl(g,gold,sx,.96,0,.028,1.68)
   for(let row=0;row<3;row++){
    box(g,cream,0,.52+row*.52,0,1.8,.045,.58)
    for(let col=0;col<3;col++){
     const bagG=group(g,(col-1)*.56,.72+row*.52,0)
     accessoryModel(bagG,12,['#b5463a','#2c4c42','#d4a052','#8f3c52','#34526b','#d9986a'][(row*3+col)%6],0).scale.setScalar(.84)
     markPick(bagG,'👜 奢华皮具包袋')
    }
   }
  }
 }else if(sh==='warehouse_rack'){
  if(propGLBs.warehouse_rack){
   const m=clonePropGLB(propGLBs.warehouse_rack);m.scale.set(1.08,0.98,1.12);g.add(groundObject(m,0));markGlbPickables(m,fx.id===56?'🧵 高定面料布卷':'📦 仓储库存纸箱')
  }else{
   for(const sx of [-.88,.88])for(const sz of [-.32,.32])box(g,c,sx,.95,sz,.05,1.9,.05)
   for(let row=0;row<3;row++){
    box(g,steelMat,0,.38+row*.58,0,1.84,.04,.68)
    if(fx.id===56){
     for(let j=0;j<7;j++){
      const x=(j-3)*.237,y=.508+row*.58
      const rollG=group(g,x,y,0)
      cyl(rollG,linen[(row+j)%6],0,0,0,.108,.545).rotation.x=pi/2
      cyl(rollG,cream,0,0,.278,.049,.014).rotation.x=pi/2
      cyl(rollG,walnut,0,0,.286,.034,.013).rotation.x=pi/2
      markPick(rollG,'🧵 高定面料布卷')
     }
    }else for(let col=0;col<3;col++){
     const x=-.56+col*.56,y=.58+row*.58
     const boxG=group(g,x,y,0)
     box(boxG,row%2?'#c69058':'#b07846',0,0,0,.46,.34,.48)
     box(boxG,oak,0,0,.002,.07,.347,.486)
     box(boxG,cream,.114,.037,.245,.115,.074,.008)
     markPick(boxG,'📦 仓储库存纸箱')
    }
   }
   if(fx.id===54)for(const sign of [-1,1])link(g,steelMat,[sign*.84,.16,-.324],[-sign*.84,1.86,-.324],.028)
  }
 }else if(sh==='garment_cart'){
  if(propGLBs.garment_cart){
   const m=clonePropGLB(propGLBs.garment_cart);m.scale.set(1.28,0.96,1.04);g.add(groundObject(m,0));markGlbPickables(m,'🛒 理货挂车成衣')
  }else{
   for(const sx of [-.8,.8])for(const sz of [-.24,.24])cyl(g,ink,sx,.05,sz,.05,.04).rotation.z=pi/2
   box(g,steelMat,0,.12,0,1.76,.045,.58)
   for(const sx of [-.82,.82])cyl(g,steelMat,sx,.9,0,.022,1.52)
   link(g,steelMat,[-.82,1.65,0],[.82,1.65,0],.022)
   for(let n=0;n<5;n++){const m=group(g,-.56+n*.28,1.48,0);m.rotation.y=-.5;garment(m,(fx.id+n)%6,palettes[(fx.id+n)%6][n%8]);m.scale.setScalar(.86);markPick(m,'🛒 理货挂车成衣')}
  }
 }else if(sh==='clearance_bin'){
  bevelBox(g,walnut,0,.18,0,1.86,.36,.74);bevelBox(g,c,0,.58,0,1.9,.42,.78);bevelBox(g,gold,0,.81,0,1.92,.04,.8)
  for(let n=0;n<9;n++){
   const fg=group(g,-.68+(n%3)*.68,.84+Math.floor(n/3)*.065,-.16+Math.floor(n/3)*.16)
   fg.rotation.y=(n%3-.5)*.22
   mesh(fg,foldedSlabGeo,textile(palettes[n%6][n%8],n%2),0,0,0,.86,1.25,.84)
   markPick(fg,'🔥 特惠清仓单品')
  }
  label(g,'🔥 特惠清仓',0,.58,.4,.84,.22,'#a62c24','#ffe8a4')
 }else if(sh==='fire_ext'){
  bevelBox(g,steelMat,0,.04,0,.44,.08,.44);box(g,steelMat,0,.54,-.18,.38,1.0,.05)
  cyl(g,'#c92a22',0,.36,.02,.1,.52);cyl(g,gold,0,.66,.02,.04,.1);link(g,ink,[.04,.64,.02],[.11,.36,.08],.014)
  label(g,'🧯 消防安全',0,.86,-.14,.34,.12,'#b5261e','#fff4d6')
 }else if(sh==='round_rack'){
  cyl(g,walnut,0,.09,0,.72,.16);cyl(g,c,0,.95,0,.04,1.65)
  mesh(g,new T.TorusGeometry(.56,.024,12,40),c,0,1.68,0).rotation.x=pi/2
  for(let n=0;n<4;n++){const a=n*pi/2,m=group(g,.46*cos(a),1.52,.46*sin(a));m.rotation.y=-a;garment(m,(fx.id+n)%6,palettes[(fx.id+n)%6][n%8]);m.scale.setScalar(.85);markPick(m,fx.name+' · 旋转陈列衣')}
 }else if(sh==='glass_case'){
  bevelBox(g,c,0,.48,0,.84,.96,.72);bevelBox(g,gold,0,.98,0,.86,.04,.74)
  const gl=new T.MeshStandardMaterial({color:'#e5f7fa',transparent:true,opacity:.28,roughness:.06,metalness:.14,envMapIntensity:1.8,depthWrite:false})
  box(g,gl,0,1.38,0,.8,.76,.68)
  for(const sx of [-.39,.39])for(const sz of [-.33,.33])cyl(g,gold,sx,1.38,sz,.014,.76)
  const gg=group(g,0,1.08,0)
  gg.userData.racked=true
  const gSku=[263,270,279,242][fx.id%4]
  const gIt=BD?.CATALOG_200?.[gSku]||{id:gSku,name:'💎 玻璃展柜珍品',color:c,dept:4}
  const rel=sampleModel(gg,gIt,['necklace','ring','watch','bag'][fx.id%4])
  if(live&&rel)decorDisposers.push(rel)
  gg.scale.setScalar(.22)
  if(live){
   gg.traverse(m=>{m.userData.racked=true})
   displayItems.push({node:gg,k:-1,inspectSku:gSku,home:gg.position.clone(),homeRot:gg.rotation.clone(),homeScale:gg.scale.clone(),label:gIt.name})
  }
 }else if(sh==='step_stand'){
  if(propGLBs.bag_rack){
   const m=clonePropGLB(propGLBs.bag_rack);m.scale.set(1.22,1.02,1.02);g.add(groundObject(m,0));markGlbPickables(m,'👜 阶梯展台包袋',[238,246,240,245])
  }else{
   box(g,walnut,0,.22,0,1.9,.44,.76);box(g,c,0,.58,-.12,1.6,.28,.46);box(g,gold,0,.82,-.24,1.2,.2,.24)
   for(let n=0;n<3;n++){const sg=group(g,(n-1)*.52,.58+n*.18,0);accessoryModel(sg,12,(n%2?c:'#d9788e'),0);markPick(sg,'👜 阶梯展台包袋')}
  }
 }else if(sh==='tower'){
  // Saint-Germain quiet-luxury 3-tier travertine & brushed-brass accessory etagere (replaces bright pink discs)
  const smoothPlinth=new T.CylinderGeometry(.40,.43,.15,28),smoothCap=new T.CylinderGeometry(.36,.40,.035,28)
  const travertine=new T.MeshStandardMaterial({color:'#efe7d9',roughness:.56,metalness:.03,envMapIntensity:.62})
  mesh(g,smoothPlinth,walnut,0,.075,0)
  mesh(g,smoothCap,walnut,0,.165,0)
  mesh(g,torusGeo(.405,.011,8,28),trimFinish,0,.152,0).rotation.x=pi/2
  mesh(g,torusGeo(.43,.010,8,28),trimFinish,0,.014,0).rotation.x=pi/2
  cyl(g,trimFinish,0,1.02,0,.03,1.72)
  oval(g,gold,0,1.89,0,.044,.044,.044)
  const towerSkus=[217,215,238] // Sculpted silk scarf, Parisian wide-brim straw hat, Kelly leather handbag
  const towerLabels=['🧣 法式真丝方巾','👒 海岛编织草帽','👜 轻奢皮质手提包']
  for(let l=0;l<3;l++){
   const rad=.37-l*.052,ty=.56+l*.44
   mesh(g,new T.CylinderGeometry(rad,rad-.01,.036,28),travertine,0,ty,0)
   mesh(g,torusGeo(rad,.009,7,28),trimFinish,0,ty+.014,0).rotation.x=pi/2
   mesh(g,torusGeo(.048,.009,6,18),gold,0,ty-.022,0).rotation.x=pi/2
   const tg=group(g,0,ty+.022,0)
   tg.userData.racked=true
   const skuId=towerSkus[l],catIt=BD?.CATALOG_200?.[skuId]||{id:skuId,name:towerLabels[l],color:'#c9b296',dept:3}
   const rel=sampleModel(tg,catIt,['scarf','hat','bag'][l])
   if(live&&rel)decorDisposers.push(rel)
   tg.scale.setScalar(.18)
   if(live){
    tg.traverse(m=>{m.userData.racked=true})
    displayItems.push({node:tg,k:-1,inspectSku:skuId,home:tg.position.clone(),homeRot:tg.rotation.clone(),homeScale:tg.scale.clone(),label:towerLabels[l]})
   }
  }
 }else if(sh==='duo_mannequin'){
  bevelBox(g,walnut,0,.1,0,1.9,.2,.76);bevelBox(g,gold,0,.21,0,1.92,.03,.78)
  for(const s of [-.48,.48]){
   cyl(g,gold,s,.82,0,.03,1.06)
   form(g,'#e7d7bf',[[.07,1.04],[.16,1.12],[.13,1.25],[.17,1.44],[.15,1.53],[.05,1.59]],s,0,0,.68)
   const d=group(g,s,1.55,0);garment(d,s<0?2:4,s<0?c:'#2f495e',0,null,true);d.scale.setScalar(.92);markPick(d,'👗 双人橱窗高定款')
  }
 }else if(sh==='sofa'){
  if(propGLBs.sofa){
   g.add(clonePropGLB(propGLBs.sofa))
  }else{
   box(g,walnut,0,.203,0,1.908,.134,.71)
   box(g,gold,0,.281,0,1.922,.026,.739)
   for(const side of [-1,1]){
    for(const z of [-.289,.289])cyl(g,gold,.796*side,.081,z,.033,.157)
    box(g,c,.476*side,.383,0,.933,.18,.737)
    cyl(g,c,.476*side,.379,.348,.088,.932).rotation.z=pi/2
    for(let j=-1;j<=1;j++)cyl(g,gold,side*.476+j*.207,.477,0,.014,.01)
   }
  }
 }else if(sh==='table'){
  cyl(g,gold,0,.28,0,.14,.52);cyl(g,c,0,.56,0,.48,.06);cyl(g,gold,0,.54,0,.49,.02)
  oval(g,'#d97890',0,.68,0,.12,.14,.12)
 }else if(sh==='lamp'){
  cyl(g,gold,0,.06,0,.26,.1);cyl(g,gold,0,.95,0,.03,1.72)
  oval(g,lamp,0,1.82,0,.22,.28,.22);mesh(g,new T.TorusGeometry(.24,.02,10,32),c,0,1.78,0).rotation.x=pi/2
 }else if(sh==='fountain'){
  cyl(g,cream,0,.35,0,.46,.7);cyl(g,'#9ed8e0',0,.72,0,.4,.06);cyl(g,gold,0,.98,0,.1,.52)
  for(let n=0;n<6;n++)oval(g,c,.22*cos(n),1.15,.22*sin(n),.1,.1,.1)
 }else if(sh==='screen'){
  for(let n=-1;n<=1;n++){
   bevelBox(g,c,n*.62,.96,Math.abs(n)*.08,.56,1.86,.06)
   box(g,gold,n*.62,.96,Math.abs(n)*.08+.035,.48,1.72,.012)
  }
 }else if(sh==='carpet'){
  bevelBox(g,c,0,.02,0,1.95,.035,.86);box(g,gold,0,.025,0,1.82,.038,.74)
 }else if(sh==='mannequin'){
  fixtureModel(g,7,fx.id%6,2,168,false)
 }else if(sh==='island'){
  fixtureModel(g,6,fx.id%6,6,142,false)
 }else if(sh==='kiosk'){
  fixtureModel(g,8,-1,0,0)
 }else if(sh==='gacha'){
  fixtureModel(g,9,-1,0,0)
 }else if(sh==='mirror'){
  fixtureModel(g,10,-1,0,0)
 }else if(sh==='photo'){
  fixtureModel(g,11,-1,0,0)
 }else if(sh==='plant'){
  plant(g,0,0,1.15)
 }else if(sh==='bench'){
  bevelBox(g,walnut,0,.19,0,1.9,.28,.68);bevelBox(g,c,0,.4,0,1.94,.18,.74)
 }else{
  rack(g,fx.id%6,4,128,false)
 }
 return
 }
 if(k===12){
 shade(g,0,0,1.5,1.5)
 if(propGLBs.tea_bar){
  g.add(clonePropGLB(propGLBs.tea_bar))
 }else{
  box(g,sage,0,.48,0,.84,.96,.68);box(g,gold,0,.05,0,.88,.09,.72);box(g,cream,0,.99,0,.88,.07,.72)
  box(g,ink,-.18,1.2,-.08,.32,.36,.26);box(g,gold,-.18,1.39,-.08,.34,.04,.28)
  box(g,steelMat,-.18,1.255,.094,.275,.043,.119)
  cyl(g,ink,-.18,1.219,.113,.035,.048)
  for(const x of [-.25,-.178,-.106])cyl(g,lamp,x,1.314,.053,.016,.018).rotation.x=pi/2
  box(g,steelMat,-.18,1.054,.124,.275,.032,.192)
  cyl(g,cream,.18,1.08,.08,.07,.1);cyl(g,gold,.26,1.08,.08,.025,.06)
  cyl(g,'#aa6938',.18,1.131,.08,.06,.004)
  cyl(g,cream,.18,1.035,.08,.114,.016)
  cyl(g,'#d4a357',.22,1.16,-.12,.06,.16)
 }
 const teaLbl=label(g,'香氛茶歇',0,.56,.348,.52,.13,'#f6f1e7','#2c2620')
 addDecorProx(teaLbl,.52,.13,2.2,1)
 for(let s=0;s<3;s++){
 const puff=oval(g,new T.MeshBasicMaterial({color:0xfff6e5,transparent:true,opacity:.5}),.18+(s-1)*.04,1.22+s*.1,.08,.045,.045,.045)
 puff.userData.steam=s;puff.userData.racked=true
 }
 }
}
function priceTag(g,id,price,y=1.86,z=.024){
 if(id<0)return
 const tagG=group(g,0,y,0)
 for(const a of [0,pi]){
  const p2=group(tagG);p2.rotation.y=a
  const plate=label(p2,(id>=6?window.itemName(id):shortNames[id])+'  ¥'+price,0,0,z,.62,.15,'#f6f1e7','#2c2620')
  plate.userData.sku=id;allPriceTags.push(plate)
  if(id>=6)priceTags.push(plate)
 }
 addDecorProx(tagG,1,1,2.25,1)
}
function hangingTrousers(parent,it){
 const fabric=textile(it.color,it.pattern??0),wide=/宽松|阔腿/.test(it.name)
 link(parent,gold,[0,.10,0],[0,.20,0],.009)
 link(parent,walnut,[-.235,.10,0],[.235,.10,0],.015)
 for(const sign of [-1,1]){
  box(parent,gold,sign*.161,.053,0,.034,.102,.025)
  const leg=group(parent,sign*.107,-.128,0)
  leg.rotation.z=sign*.028
  const ankle=wide?.111:.081
  drape(leg,fabric,[[ankle,-.837],[ankle+.005,-.796],[.098,-.48],[.109,-.245],[.113,0]],.52,.008)
  cyl(leg,fabric,0,-.822,0,ankle+.003,.026,ankle*.53)
  link(parent,trimFinish,[sign*.18,-.027,.055],[sign*.117,-.103,.065],.003)
 }
 drape(parent,fabric,[[.215,-.16],[.219,-.082],[.19,0]],.32,.006)
 cyl(parent,fabric,0,-.01,0,.196,.045,.066)
 oval(parent,gold,0,-.01,.068,.011,.011,.006)
}
function hangingHanger(parent,span=.22,woodMat=walnut){
 for(const a of [-1,1])link(parent,woodMat,[0,.115,0],[a*span,.012,0],.017)
 mesh(parent,hangerHookGeo,gold,0,0,0)
}
function hangingMensTop(parent,it,skipHanger=false){
 const fabric=textile(it.color||'#334556',it.pattern??0)
 const labelText=(it.sub||'')+(it.name||'')
 const isCoat=/大衣|风衣/.test(labelText)
 const isTailored=/西装|夹克|马甲|燕尾|礼服/.test(labelText)||isCoat
 const isShort=/短袖|T恤|POLO|背心/.test(labelText)
 const len=isCoat?.96:isTailored?.74:.68
 if(!skipHanger)hangingHanger(parent,.235,walnut)
 // Structured broad-shouldered straight menswear block (zero skirt flare, zero lace scallops)
 drape(parent,fabric,[[.216,-len],[.214,-len+.05],[.208,-len*.5],[.224,-.12],[.232,-.02],[.202,.034],[.088,.072]],.42,.007)
 // Crisp hem fold
 cyl(parent,fabric,0,-len+.01,0,.216,.022,.092)
 // Structured sleeves
 if(!/马甲|背心/.test(labelText)){
  const sl=isShort?.24:(isCoat?.62:.57)
  for(const side of [-1,1]){
   const arm=group(parent,side*.216,-.016,0);arm.rotation.z=side*(isShort?.24:.15)
   drape(arm,fabric,[[.064,-sl],[.068,-sl+.03],[.073,-sl*.5],[.084,-.04],[.064,.02],[.028,.028]],.86,.004)
   cyl(arm,fabric,0,-sl+.01,0,.066,.024,.062)
   if(isTailored)for(let b=0;b<2;b++)oval(arm,ink,side*.052,-sl+.045+b*.026,.026,.005,.005,.004)
  }
 }
 if(isTailored){
  // Crisp dress shirt V-insert + tailored notched lapels + pocket square
  box(parent,'#f4efe4',0,-.055,.072,.108,.22,.018)
  box(parent,'#233342',0,-.082,.083,.026,.155,.008)
  for(const side of [-1,1]){
   const lap=box(parent,fabric,side*.066,-.072,.088,.062,.235,.014)
   lap.rotation.z=-side*.24;lap.rotation.y=side*.12
   box(parent,trimFinish,side*.125,-.36,.09,.088,.014,.01)
  }
  // Breast welt pocket + folded ivory pocket square
  box(parent,fabric,.108,-.158,.094,.074,.014,.012)
  box(parent,'#f7f1e3',.108,-.144,.095,.052,.018,.006)
  // Horn buttons
  const btns=/双排/.test(labelText)?[[-.042,-.24],[.042,-.24],[-.042,-.36],[.042,-.36]]:[[0,-.24],[0,-.36]]
  for(const [bx,by] of btns)oval(parent,ink,bx,by,.097,.009,.009,.005)
 }else{
  // Crisp menswear shirt / knit collar + center placket + matte buttons
  cyl(parent,fabric,0,.062,0,.092,.034,.054)
  if(/衬衫|POLO/.test(labelText)){
   for(const side of [-1,1]){
    const col=box(parent,fabric,side*.054,.04,.068,.062,.054,.012)
    col.rotation.z=-side*.48
   }
  }else{
   const rib=mesh(parent,new T.TorusGeometry(.088,.012,8,24),fabric,0,.06,0)
   rib.rotation.x=pi/2;rib.scale.y=.56
  }
  box(parent,fabric,0,-.22,.091,.034,.42,.008)
  for(let i=0;i<4;i++)oval(parent,'#d8cebe',0,-.05-i*.108,.097,.0065,.0065,.004)
  box(parent,fabric,.102,-.17,.09,.076,.082,.009)
 }
}
function hangingKidsTop(parent,it,skipHanger=false){
 const fabric=textile(it.color||'#f0b599',it.pattern??0)
 const labelText=(it.sub||'')+(it.name||'')
 const isDress=/裙/.test(labelText)
 const isShort=/短袖|T恤|背心|夏/.test(labelText)
 const len=isDress?.84:.56,hem=isDress?.285:.208
 if(!skipHanger)hangingHanger(parent,.19,'#d4a678')
 drape(parent,fabric,[[hem,-len],[hem-.006,-len+.03],[.195,-len*.55],[.186,-.15],[.194,-.02],[.17,.026],[.076,.062]],.48,.014)
 // Contrast soft ribbed hem trim
 const hemRing=mesh(parent,new T.TorusGeometry(hem-.002,.007,6,32),cream,0,-len+.012,0)
 hemRing.rotation.x=pi/2;hemRing.scale.y=.48
 // Sleeves
 const sl=isShort?.18:.42
 for(const side of [-1,1]){
  const arm=group(parent,side*.182,-.018,0);arm.rotation.z=side*(isShort?.32:.22)
  drape(arm,fabric,[[.055,-sl],[.059,-sl+.02],[.064,-sl*.5],[.07,-.03],[.052,.015],[.022,.02]],.9,.005)
  cyl(arm,cream,0,-sl+.008,0,.058,.018,.055)
 }
 // Soft rounded Peter-Pan collar + playful wood buttons
 for(const side of [-1,1]){
  const tab=oval(parent,cream,side*.052,.036,.072,.048,.032,.012)
  tab.rotation.z=-side*.36
 }
 const btnCount=isDress?3:4
 for(let i=0;i<btnCount;i++)oval(parent,'#d7b488',0,-.035-i*.088,.094,.009,.009,.006)
 if(isDress){
  // Soft grosgrain waist ribbon
  cyl(parent,cream,0,-.29,0,.198,.036,.098)
  for(const side of [-1,1])oval(parent,'#d48d7a',side*.032,-.29,.102,.028,.017,.01)
 }else{
  // Rounded cute chest pocket
  oval(parent,cream,.082,-.18,.09,.038,.038,.008)
 }
}
function displayApparel(parent,it,skipHanger=false){
 if(it.kind===1&&/裤/.test(it.name))return hangingTrousers(parent,it)
 if(it.dept===1)return hangingMensTop(parent,it,skipHanger)
 if(it.dept===2)return hangingKidsTop(parent,it,skipHanger)
 const suit=it.sub==='西装'||it.sub==='夹克'
 garment(parent,it.kind<6?it.kind:0,it.color||palettes[0][0],0,suit?{sleeve:2,length:0,trim:0}:null,false,skipHanger)
}
function pushDisplayGarment(g,id,x,y,z,rotY=-.55,scale=1,worn=false,idx=0){
 const spec=data?.shop?.designs?.[id]
 const ext=g.userData.goods?.[idx]
 const useSharedHanger=!worn&&!(ext&&ext.kind===1&&/裤/.test(ext.name))
 if(useSharedHanger){
  const hh=group(g,x,y,z);hh.rotation.y=rotY;if(scale!==1)hh.scale.setScalar(scale)
  hangingHanger(hh,ext?.dept===1?.235:ext?.dept===2?.19:.22,ext?.dept===2?'#d4a678':walnut)
 }
 const m=group(g,x,y,z);m.rotation.y=rotY
 if(ext&&!worn)displayApparel(m,ext,useSharedHanger)
 else if(ext)garment(m,ext.kind<6?ext.kind:0,ext.color||palettes[0][idx%8],0,null,worn,useSharedHanger)
 else garment(m,spec?.kind??id,spec?.color||palettes[id%6][idx%8],0,spec,worn,useSharedHanger)
 if(scale!==1)m.scale.setScalar(scale)
 batch(m,true);m.traverse(n=>n.userData.racked=true)
 displayItems.push({node:m,k:id,inspectSku:ext?.id,home:m.position.clone()})
}
function storeDisplay(g,k,id,count,price){
 const fx=BD.FIXTURES_60[k-2],c=fx.color||gold,sh=fx.shape
 if(sh==='mannequin'){fixtureModel(g,7,id,count,price);return}
 if(sh==='island'&&ShopDisplay.capacity(k)<=8){fixtureModel(g,6,id,count,price);return}
 if(sh==='rack'){rack(g,id,count,price);return}
 shade(g,0,0,smallKinds.includes(k)?1.4:2.8,1.4)
 if(sh==='arch_rack'){
  box(g,walnut,0,.08,0,1.9,.14,.74);box(g,c,0,.16,0,1.86,.03,.7)
  for(const s of [-.86,.86])cyl(g,c,s,.96,0,.028,1.58)
  mesh(g,new T.TorusGeometry(.86,.028,12,36,pi),c,0,1.74,0)
  link(g,gold,[-.86,1.64,0],[.86,1.64,0],.02)
  const span=count>1?1.32/(count-1):0
  for(let n=0;n<count;n++)pushDisplayGarment(g,id,count>1?-.66+n*span:0,1.442,0,-.5,.96,false,n)
  priceTag(g,id,price,1.92,.03)
 }else if(sh==='double_rack'){
  box(g,walnut,0,.07,0,1.92,.14,.78);box(g,gold,0,.15,0,1.88,.025,.74)
  for(const sz of [-.22,.22]){
   for(const sx of [-.86,.86])cyl(g,c,sx,.94,sz,.024,1.56)
   link(g,c,[-.86,1.7,sz],[.86,1.7,sz],.024)
  }
  const per=Math.ceil(count/2)
  for(let n=0;n<count;n++){
   const rail=n<per?-.22:.22,idx=n<per?n:n-per,len=n<per?per:count-per
   const span=len>1?1.36/(len-1):0
   pushDisplayGarment(g,id,len>1?-.68+idx*span:0,1.52,rail,rail>0?-.45:.45,.86,false,n)
  }
  priceTag(g,id,price,1.88,.25)
 }else if(sh==='round_rack'){
  cyl(g,walnut,0,.09,0,.72,.16);cyl(g,c,0,.95,0,.04,1.65)
  mesh(g,new T.TorusGeometry(.56,.024,12,40),c,0,1.68,0).rotation.x=pi/2
  for(let n=0;n<count;n++){
   const a=n*2*pi/Math.max(1,count)
   pushDisplayGarment(g,id,.46*cos(a),1.52,.46*sin(a),-a,.84,false,n)
  }
  priceTag(g,id,price,1.92,.03)
 }else if(sh==='duo_mannequin'){
  bevelBox(g,walnut,0,.1,0,1.9,.2,.76);bevelBox(g,gold,0,.21,0,1.92,.03,.78)
  for(let n=0;n<2;n++){
   const s=n?-0.48:0.48
   cyl(g,gold,s,.82,0,.03,1.06)
   form(g,'#e7d7bf',[[.07,1.04],[.16,1.12],[.13,1.25],[.17,1.44],[.15,1.53],[.05,1.59]],s,0,0,.68)
   if(n<count)pushDisplayGarment(g,id,s,1.55,0,0,.92,true,n)
  }
  priceTag(g,id,price,.18,.4)
 }else if(sh==='kids_rack'||sh==='garment_cart'){
  if(sh==='kids_rack'){
   box(g,cream,0,.06,0,1.78,.12,.68);box(g,c,0,.13,0,1.74,.03,.64)
   for(const sx of [-.78,.78])cyl(g,c,sx,.72,0,.026,1.18)
   link(g,c,[-.78,1.3,0],[.78,1.3,0],.026)
  }else{
   for(const sx of [-.8,.8])for(const sz of [-.24,.24])cyl(g,ink,sx,.05,sz,.05,.04).rotation.z=pi/2
   box(g,steelMat,0,.12,0,1.76,.045,.58)
   for(const sx of [-.82,.82])cyl(g,steelMat,sx,.9,0,.022,1.52)
   link(g,steelMat,[-.82,1.65,0],[.82,1.65,0],.022)
  }
  const span=count>1?1.24/(count-1):0,y=sh==='kids_rack'?1.15:1.48,sc=sh==='kids_rack'?.72:.86
  for(let n=0;n<count;n++)pushDisplayGarment(g,id,count>1?-.62+n*span:0,y,0,-.5,sc,false,n)
  priceTag(g,id,price,sh==='kids_rack'?1.48:1.84,.03)
 }else if(sh==='glass_case'||sh==='jewelry_case'){
  if(propGLBs.jewelry_case){
   g.add(clonePropGLB(propGLBs.jewelry_case))
  }else{
   box(g,c,0,.48,0,.84,.96,.72);box(g,gold,0,.98,0,.86,.04,.74)
   const gl=new T.MeshStandardMaterial({color:'#e5f7fa',transparent:true,opacity:.26,roughness:.05,metalness:.15,envMapIntensity:1.9,depthWrite:false})
   box(g,gl,0,1.38,0,.8,.76,.68)
   for(const sx of [-.39,.39])for(const sz of [-.33,.33])cyl(g,gold,sx,1.38,sz,.014,.76)
  }
  const cols=Math.min(2,count)
  for(let n=0;n<count;n++){
   const col=cols>1?(n%2-.5)*.32:0,row=Math.floor(n/2)
   pushDisplayGarment(g,id,col,1.18+Math.min(2,row)*.18,(row%2-.5)*.14,0,.46,false,n)
  }
  priceTag(g,id,price,.58,.37)
 }else{
  rack(g,id,Math.min(6,count),price)
  if(count>6){
   const extra=count-6,span=extra>1?1.32/(extra-1):0
   for(let n=0;n<extra;n++)pushDisplayGarment(g,id,extra>1?-.66+n*span:0,1.18,.22,-.45,.72,false,n+6)
  }
  if(sh==='cabinet'){
   for(const side of [-1,1]){box(g,walnut,.96*side,1,0,.071,1.96,.79);box(g,gold,.96*side,1,.4,.022,1.96,.02)}
   box(g,wood,0,1.99,0,2.04,.093,.84);box(g,lamp,0,1.93,.27,1.87,.017,.034)
  }
 }
}
// Keep the extended catalog separate from original designs sharing the same numeric IDs.
function extendedRails(items,shop,floor){
 const {rails,wall}=ShopDisplay.assortment(items,shop,floor)
 let cursor=0
 // Wall bays show a selection from the remaining assortment, even on a full 1F layout.
 const zone=shop.floorMeta?.[floor]?.zone
 if((zone==='accessories'||zone==='jewelry')&&!wall.length){
  const dept=zone==='jewelry'?4:3
  const pool=BD.CATALOG_200.filter(it=>it.dept===dept&&shop.extUnlocked?.includes(it.id))
  const fallbackPool=pool.length?pool:BD.CATALOG_200.filter(it=>it.dept===dept)
  let piIdx=0
  for(const side of [-1,1])for(const z of [0,2.89,-2.89]){
   const it=fallbackPool[(piIdx++)%Math.max(1,fallbackPool.length)]
   if(!it)break
   const bay=group(decor,side*5.48,0,z)
   bay.rotation.y=-side*pi/2
   // Floating walnut & brushed-brass gallery shelf inside 4F/5F wall alcove
   box(bay,walnut,0,1.56,.14,1.38,.045,.26)
   box(bay,trimFinish,0,1.585,.14,1.40,.01,.275)
   box(bay,cream,0,1.596,.14,.52,.018,.22)
   for(const sx of [-.48,.48])box(bay,trimFinish,sx,1.50,.06,.024,.10,.14)
   const piece=group(bay,0,1.615,.15)
   const hint=it.dept===4?'jewelry':/包/.test(it.name)?'bag':/帽/.test(it.name)?'hat':/巾|披肩/.test(it.name)?'scarf':/鞋|靴/.test(it.name)?'shoe':'bag'
   const rel=sampleModel(piece,it,hint)
  if(rel)decorDisposers.push(rel)
   piece.scale.setScalar(it.dept===4?.24:.20)
   piece.traverse(o=>o.userData.racked=true)
   inspectOnlyItems.push({node:piece,k:-1,inspectSku:it.id,label:it.name})
  }
  return rails
 }
 for(const side of [-1,1])for(const z of [0,2.89,-2.89]){
  const it=wall[cursor++]
  if(!it)return rails
  const bay=group(decor,side*5.48,0,z)
  bay.rotation.y=-side*pi/2
  link(bay,gold,[-1.28,2.13,0],[1.28,2.13,0],.015)
  const cloth=group(bay,0,1.98,0)
  cloth.scale.setScalar(.78)
  displayApparel(cloth,it)
  batch(cloth,true);cloth.traverse(o=>o.userData.racked=true)
  inspectOnlyItems.push({node:cloth,k:-1,inspectSku:it.id,label:it.name})
 }
 return rails
}
// Soft beveled rounded-corner folded garment geometry (shared across shelves to avoid sharp box bricks).
const foldedSlabGeo=(()=>{
 const w=.52,d=.38,r=.055,sh=new T.Shape()
 sh.moveTo(-w/2+r,-d/2);sh.lineTo(w/2-r,-d/2);sh.quadraticCurveTo(w/2,-d/2,w/2,-d/2+r)
 sh.lineTo(w/2,d/2-r);sh.quadraticCurveTo(w/2,d/2,w/2-r,d/2)
 sh.lineTo(-w/2+r,d/2);sh.quadraticCurveTo(-w/2,d/2,-w/2,d/2-r)
 sh.lineTo(-w/2,-d/2+r);sh.quadraticCurveTo(-w/2,-d/2,-w/2+r,-d/2)
 const g=new T.ExtrudeGeometry(sh,{depth:.024,bevelEnabled:true,bevelThickness:.011,bevelSize:.014,bevelSegments:3,curveSegments:8})
 g.rotateX(pi/2);g.center()
 return g
})()
function departmentDisplay(g,rail,zone){
 const kids=zone==='kids',paint=kids?'#70988a':'#283d4e'
 if(kids&&rail.shape==='grid_shelf'){
  shade(g,0,0,2.26,1.12)
  bevelBox(g,paint,0,.83,-.32,1.88,1.58,.055)
  for(const side of [-1,1])bevelBox(g,wood,.91*side,.82,0,.065,1.64,.72)
  for(const y of [.16,.62,1.08,1.54]){
   bevelBox(g,wood,0,y,0,1.86,.06,.71)
   box(g,trimFinish,0,y,.36,1.86,.013,.014)
  }
  rail.goods.forEach((it,i)=>{
   const m=group(g,i%2?.435:-.435,.215+Math.floor(i/2)*.46,.028)
   const fab=textile(it.color,it.pattern??0)
   for(let layer=0;layer<3;layer++){
    const slab=mesh(m,foldedSlabGeo,fab,layer===1?.006:-.004,layer*.046,layer===2?.005:0)
    slab.rotation.y=(layer-1)*.024
   }
   box(m,cream,0,.118,0,.086,.012,.412)
   box(m,cream,0,.048,.208,.086,.138,.009)
   box(m,cream,0,.048,-.208,.086,.138,.009)
   box(m,trimFinish,0,.056,.216,.062,.034,.008)
   m.traverse(o=>o.userData.racked=true)
   displayItems.push({node:m,k:-1,inspectSku:it.id,home:m.position.clone()})
  })
  label(g,'PETIT   /   03',0,1.68,.18,.77,.153,cream,paint)
  return true
 }
 if(!['cabinet','pants_rack','kids_rack'].includes(rail.shape))return false
 const h=kids?1.32:1.73
 shade(g,0,0,2.25,1.12)
 bevelBox(g,wood,0,.085,0,1.93,.17,.77)
 box(g,paint,0,.113,.382,1.9,.093,.021)
 bevelBox(g,trimFinish,0,.175,0,1.935,.015,.78)
 for(const side of [-1,1]){
  const x=side*.882
  cyl(g,paint,x,h/2+.08,0,.035,h-.1)
  for(const y of [.22,h-.055])cyl(g,trimFinish,x,y,0,.043,.05)
  if(kids){
   oval(g,side<0?'#c97359':'#e4bb69',x,h+.046,0,.067,.067,.067)
   for(let i=0;i<10;i++)box(g,cream,x,.28+i*.09,.036,i%5?.018:.043,.005,.006)
  }else{
   bevelBox(g,walnut,x,1,-.284,.065,1.72,.064)
   link(g,trimFinish,[x,h,-.284],[x,h,.02],.017)
  }
 }
 link(g,gold,[-.89,h,0],[.89,h,0],.02)
 if(!kids){
  bevelBox(g,paint,0,1.852,-.115,1.89,.106,.51)
  box(g,trimFinish,0,1.867,.143,1.88,.012,.012)
  box(g,lamp,0,1.792,.04,1.59,.015,.034)
 }
 const n=rail.goods.length
 for(let i=0;i<n;i++)pushDisplayGarment(g,-1,n===1?0:-.663+1.326*i/(n-1),h-(kids?.143:.18),0,-.53,kids?.72:.93,false,i)
 label(g,kids?'PETIT   /   03':'ATELIER   /   02',0,kids?.115:1.853,kids?.402:.158,.76,kids?.088:.102,cream,paint)
 return true
}
function rebuild(items,t){
 const curFloor=data?.shop?.currentFloor??1
 const activeItems=edit||curFloor===1?items:(data?.shop?.floorLayouts?.[String(curFloor)]||[])
 let key=JSON.stringify([activeItems,t,curFloor,data.shop.scale,data.shop.transit,data.shop.floorMeta,data.shop.shelf,data.shop.extShelf,data.shop.extUnlocked,data.shop.price,data.shop.designs,data.shop.expanded,edit,sel])
 if(key===signature)return
 signature=key
 if(grip)putDown()
 markShadowsDirty()
 while(decorDisposers.length)decorDisposers.pop()?.()
 extend(data.shop.expanded,data.shop.scale||0);clear(decor);mirrors.length=0;reflected=null;displayItems.length=inspectOnlyItems.length=priceTags.length=allPriceTags.length=decorProxLabels.length=0;backdrop(t);layout=activeItems;hit=[]
 const amounts=ShopDisplay.allocation(activeItems,data.shop.shelf)
 const rails=extendedRails(activeItems,data.shop,curFloor)
 activeItems.forEach(([k,x,z,r],i)=>{
 const startIndex=displayItems.length
 const g=group(decor,x,0,z);g.rotation.y=r*pi/2
 const rail=rails[i],id=rail?-1:product(activeItems[i])
 const small=smallKinds.includes(k)
 if(rail){
  g.userData.goods=rail.goods
  const zone=data.shop.floorMeta?.[curFloor]?.zone
  if(!(['men','kids'].includes(zone)&&departmentDisplay(g,rail,zone))){
   if(rail.shape==='rack')rack(g,-1,rail.goods.length,0)
   else storeDisplay(g,k,-1,rail.goods.length,0)
  }
 }else if(k>=6){
 const qty=amounts[i]
 if(curFloor===1&&k>=13&&id>=0&&ShopDisplay.capacity(k))storeDisplay(g,k,id,qty,data.shop.price[id])
 else fixtureModel(g,k,id,qty,id>=0?data.shop.price[id]:0)
 }else if(id>=0){
 rack(g,id,amounts[i],data.shop.price[id])
 if(k===3){
 for(const side of [-1,1]){
 bevelBox(g,walnut,.96*side,1,0,.071,1.96,.79)
 box(g,gold,.96*side,1,.4,.022,1.96,.02)
 }
 bevelBox(g,wood,0,1.99,0,2.04,.093,.84)
 box(g,lamp,0,1.93,.27,1.87,.017,.034)
 }
 }else if(k===3){
 bevelBox(g,wood,0,.75,0,2,.085,.8)
 for(let side of [-1,1])bevelBox(g,walnut,side*.84,.36,0,.11,.73,.7)
 }else if(k===4){
  if(propGLBs.planter){shade(g,0,0,1.4,1.15);g.add(clonePropGLB(propGLBs.planter))}
  else plant(g,0,0)
 }
 else{
  shade(g,0,0,2.9,1.5)
  if(propGLBs.sofa)g.add(clonePropGLB(propGLBs.sofa))
  else{bevelBox(g,walnut,0,.19,0,1.94,.3,.69);bevelBox(g,'#b5825c',0,.405,0,2,.17,.78)}
 }
 let h=id>=0||k>=8?2:k==4?1.6:k==3?1.17:.5
 let w=small?.8:2
 const displayedCount=displayItems.length-startIndex
 for(let j=startIndex;j<displayItems.length;j++){displayItems[j].slot=i;displayItems[j].piece=j-startIndex}
 hit.push({i,k:id,fixture:k,turn:r*pi/2,x,z,w:small?.4:(r%2?.4:1),d:small?.4:(r%2?1:.4),h,kiosk:g.userData.kiosk,displayedCount})
 if(edit&&i===sel){
 box(g,new T.MeshBasicMaterial({color:0xffba46,transparent:true,opacity:.45}),0,.029,0,w+.22,.036,small?1.04:1.04)
 }
 })
 batch(decor,true);shadows(decor);prepareRailInstances();pruneFloorVRAM()
 if(!free(player.x,player.z)){player.x=0;player.z=4}
 if(goal.length){
 const end=goal.at(-1)
 goal=route(player.x,player.z,end.x,end.z)
 }
 for(let w of walkers.values())w.routeKey=''
}
function free(x,z){
 if(z>=5.32+depth){
  if(Math.abs(x)>12.8||z>10.2+depth)return false
  if(Math.abs(x-1.56)<.69&&Math.abs(z-5.64-depth)<.37)return false
  return true
 }
 if(x>4.08&&z>1.94&&z<4.69)return false
 if(deliveries[0].visible&&Math.abs(x-BAY_X)<.56&&Math.abs(z-BAY_Z)<.52)return false
 // Zero-clipping solid walls for 3D Escalator side trusses & Glass Elevator rear/side shaft!
 const tr=data?.shop?.transit||{}
 if(tr.escalator){
  const ez=3.62+depth
  if(Math.abs(x-ESC_X)<.78&&z>ez-.95&&z<ez+1.22)return false
 }
 if(tr.elevator){
  const lz=3.92+depth
  if(Math.abs(x-ELV_X)<.86&&z>lz+.44&&z<lz+.88)return false
  if((Math.abs(x-(ELV_X-.7))<.22||Math.abs(x-(ELV_X+.7))<.22)&&z>lz-.58&&z<lz+.84)return false
 }
 if(Math.abs(x)>5.04||z>9.22+depth||z< -4.48)return false
 if(z>4.58+depth&&z<5.32+depth&&Math.abs(x)>.74)return false
 if(z< -2.79&&(Math.abs(x)<1.88&&z> -4.21||x>1.6||x< -1.6))return false
 return !hit.some(a=>Math.abs(x-a.x)<a.w+.29&&Math.abs(z-a.z)<a.d+.29)
}
const point=(x,z)=>new V(x,0,z)
// Collect all currently visible people on the active floor as dynamic routing/steering obstacles
function collectObstacles(excludeAv,nearPos=null,goalX=null,goalZ=null){
 const out=[]
 const nearSq=nearPos?5.2:Infinity
 const add=(p,r,isPlayer=false)=>{
  if(!p)return
  if(nearPos){
   const dx=p.x-nearPos.x,dz=p.z-nearPos.z
   if(dx*dx+dz*dz>nearSq)return
  }
  if(goalX!==null&&Math.hypot(p.x-goalX,p.z-goalZ)<.44)return
  out.push({x:p.x,z:p.z,radius:r,isPlayer})
 }
 add(player,player.z>3.5+depth?.48:.56,true)
 const wc=work.client?.()
 if(wc?.root?.visible&&wc!==excludeAv)add(wc.root.position,.48)
 for(const m of walkers.values())if(m!==excludeAv&&m.root.visible&&!m.cabinZ)add(m.root.position,m.seated?.54:.48)
 for(const m of peers.values())if(m!==excludeAv&&m.root.visible)add(m.root.position,.48)
 for(const st of staffAvatars.values())if(st.av!==excludeAv&&st.av.root.visible)add(st.av.root.position,.48)
 for(const ts of transitShoppers)if(ts.av!==excludeAv&&ts.av.root.visible&&ts.phase!=='ride_up'&&ts.phase!=='ride_down')add(ts.av.root.position,ts.av.seated?.54:.46)
 for(const us of upperShoppers)if(us.av!==excludeAv&&us.av.root.visible)add(us.av.root.position,us.av.seated?.54:.46)
 if(pitchStaff&&pitchStaff!==excludeAv&&pitchStaff.root.visible)add(pitchStaff.root.position,.46)
 if(streetPromoter&&streetPromoter!==excludeAv&&streetPromoter.root.visible)add(streetPromoter.root.position,.46)
 return out
}
function route(x,z,X,Z,avoid=[]){
 const start=[Math.round(x*4),Math.round(z*4)]
 // Filter dynamic obstacles right on top of start or destination so endpoints stay reachable
 const activeAvoid=avoid.length?avoid.filter(o=>Math.hypot(x-o.x,z-o.z)>.38&&Math.hypot(X-o.x,Z-o.z)>.42):[]
 if(!activeAvoid.length){
  let nodes=[[...start,null]],seen=new Set([start.join()]),best=0,dist=Infinity
  for(let i=0;i<nodes.length;i++){
   let [a,b]=nodes[i],d=(a/4-X)**2+(b/4-Z)**2
   if(d<dist){dist=d;best=i}
   if(d<.021)break
   for(let [m,n] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
    let u=a+m,v=b+n,k=u+','+v
    if(m&&n&&(!free(u/4,b/4)||!free(a/4,v/4)))continue
    if(seen.has(k)||!free(u/4,v/4)||!free((a+m*.5)/4,(b+n*.5)/4))continue
    seen.add(k);nodes.push([u,v,i])
   }
  }
  let out=[]
  while(best){let [a,b,i]=nodes[best];out.push(point(a/4,b/4));best=i}
  return out.reverse()
 }
 // Weighted A* with soft repulsion around blocking people so NPCs reliably detour via another aisle instead of deadlocking
 const gx=X*4,gz=Z*4
 const nodes=[[start[0],start[1],-1,0]]
 const bestCost=new Map([[start.join(),0]])
 const heap=[[Math.hypot(start[0]-gx,start[1]-gz),0]]
 const pushHeap=(f,idx)=>{
  heap.push([f,idx])
  let c=heap.length-1
  while(c>0){const p=(c-1)>>1;if(heap[p][0]<=heap[c][0])break;[heap[p],heap[c]]=[heap[c],heap[p]];c=p}
 }
 const popHeap=()=>{
  const top=heap[0],last=heap.pop()
  if(heap.length){
   heap[0]=last;let c=0
   for(;;){
    let l=c*2+1,r=l+1,s=c
    if(l<heap.length&&heap[l][0]<heap[s][0])s=l
    if(r<heap.length&&heap[r][0]<heap[s][0])s=r
    if(s===c)break
    ;[heap[c],heap[s]]=[heap[s],heap[c]];c=s
   }
  }
  return top
 }
 let best=0,dist=Infinity,expansions=0
 while(heap.length&&expansions<2600){
  const [,i]=popHeap()
  const [a,b,,g]=nodes[i]
  if(g>(bestCost.get(a+','+b)??Infinity)+1e-4)continue
  expansions++
  const d=(a/4-X)**2+(b/4-Z)**2
  if(d<dist){dist=d;best=i}
  if(d<.021)break
  for(const [m,n] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
   const u=a+m,v=b+n
   if(m&&n&&(!free(u/4,b/4)||!free(a/4,v/4)))continue
   if(!free(u/4,v/4)||!free((a+m*.5)/4,(b+n*.5)/4))continue
   let step=m&&n?1.414:1
   const wx=u/4,wz=v/4
   for(const o of activeAvoid){
    const r=o.radius??.52
    const gap=Math.hypot(wx-o.x,wz-o.z)
    if(gap<r)step+=16
    else if(gap<r+.28)step+=4.2
   }
   const ng=g+step,k=u+','+v
   if(ng>=(bestCost.get(k)??Infinity))continue
   bestCost.set(k,ng)
   const ni=nodes.length
   nodes.push([u,v,i,ng])
   pushHeap(ng+Math.hypot(u-gx,v-gz),ni)
  }
 }
 const out=[]
 while(best>0){const [a,b,prev]=nodes[best];out.push(point(a/4,b/4));best=prev}
 return out.reverse()
}
function walk(pos,path,speed){
 let moved=0
 while(path.length&&speed>0){
 let q=path[0],r=Math.hypot(q.x-pos.x,q.z-pos.z),len=Math.min(r,speed)
 if(r>.0001){pos.x+=(q.x-pos.x)*len/r;pos.z+=(q.z-pos.z)*len/r}
 moved+=len;speed-=len
 if(r<=len+.001)path.shift();else break
 }
 return moved
}
const _bonePos=new V()
function avatar(w,dist,dt,angle){
 restorePose(w)
 const spd=dt>.001?dist/dt:0
 const moving=spd>.14
 if(w.animCtrl){
  const origin=w.root.parent===scene?w.root.position:w.root.getWorldPosition(_bonePos)
  const dx=player.x-origin.x,dz=player.z-origin.z
  w.animCtrl.update(dt,{moving,carryBox:!!w.carryBox,state:w.animState||'',speed:spd,distSq:dx*dx+dz*dz,playerPos:player,charRoot:w.root})
  const y=w.root.rotation.y;w.root.rotation.y+=Math.atan2(sin(angle-y),cos(angle-y))*Math.min(1,dt*8.5)
  // Keep kraft shopping bag hanging plumb-vertical right below the animated right hand bone!
  if(w.bag?.visible&&w.rigBones?.hand_r){
   w.rigBones.hand_r.getWorldPosition(_bonePos)
   w.root.worldToLocal(_bonePos)
   w.bag.position.set(_bonePos.x,_bonePos.y-.04,_bonePos.z+.02)
  }
  return
 }
 const amp=moving?clamp(spd/1.45,.22,1)*.41:0
 if(moving)w.step+=dist*4.45
 const blink=performance.now()*.001+w.root.userData.blink
 for(const lid of w.lids)lid.visible=blink%4.2<.119
 const a=moving?sin(w.step)*amp:0,f=1-Math.exp(-15*dt)
 w.legs.forEach((m,i)=>{
 m.rotation.x=T.MathUtils.lerp(m.rotation.x,i?a:-a,f)
 w.knees[i].rotation.x=T.MathUtils.lerp(w.knees[i].rotation.x,moving?Math.max(0,cos(w.step)*(i?-1:1))*amp*1.12:0,f)
 w.arms[i].rotation.x=T.MathUtils.lerp(w.arms[i].rotation.x,-m.rotation.x*.78,f)
 w.elbows[i].rotation.x=T.MathUtils.lerp(w.elbows[i].rotation.x,-.14-Math.abs(a)*.28,f)
 })
 const breath=performance.now()*.0025+w.step
 w.torso.position.y=Math.abs(a)*.024+sin(breath)*.003
 w.torso.rotation.z=T.MathUtils.lerp(w.torso.rotation.z,-a*.045+.003*sin(breath),f)
 w.head.rotation.y=T.MathUtils.lerp(w.head.rotation.y,.06*sin(breath*.7)-a*.09,f)
 w.torso.rotation.y=-a*.16
 w.head.rotation.z=moving?sin(w.step*.48)*Math.abs(a)*.028:0
 w.head.rotation.x=T.MathUtils.lerp(w.head.rotation.x,0,f)
 const y=w.root.rotation.y;w.root.rotation.y+=Math.atan2(sin(angle-y),cos(angle-y))*Math.min(1,dt*8.5)
}
// Plan a crossing between people in line, instead of walking into the nearest stationary shopper.
function servicePath(w,X,Z){
 const p=w.root.position
 const avoid=collectObstacles(w,null,X,Z)
 const detour=route(p.x,p.z,X,Z,avoid),end=detour.at(-1)||p
 return Math.hypot(end.x-X,end.z-Z)<.36?detour:route(p.x,p.z,X,Z)
}
// Local separation & active detouring. Work order and queue ownership remain server decisions.
function steer(w,dt,speed){
 const p=w.root.position
 if(!free(p.x,p.z)){
  let spot=route(0,0,p.x,p.z).at(-1)||point(0,0)
  p.copy(spot);w.routeKey='';w.path=[]
 }
 const others=collectObstacles(w,p)
 let dest=w.path[0]
 while(dest&&p.distanceTo(dest)<.13){w.path.shift();dest=w.path[0];w.stall=0;w.closest=Infinity}
 if(!dest){
  const tooClose=others.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<(o.isPlayer?.62:.52))
  if(!tooClose)return 0
 }
 let dx=dest?dest.x-p.x:0,dz=dest?dest.z-p.z:0
 let l=Math.hypot(dx,dz)||1,travel=Math.min(l,dt*speed)
 let bx=p.x,bz=p.z,best=Infinity
 // Right-hand passing bias + standstill penalty break symmetric head-on aisle deadlocks cleanly
 for(const ang of [0,.42,-.42,.86,-.86,1.38,-1.38,1.92,-1.92,2.48,-2.48,pi,7]){
  let x=p.x,z=p.z
  if(ang!==7){
   let d=dest?travel:dt*.6
   x+=d*(cos(ang)*(dest?dx/l:1)-sin(ang)*dz/l);z+=d*(sin(ang)*(dest?dx/l:1)+cos(ang)*dz/l)
  }
  if(!free(x,z))continue
  let score=dest?Math.hypot(dest.x-x,dest.z-z):Math.hypot(x-p.x,z-p.z)*.35
  if(dest&&ang===7)score+=.16
  if(dest&&ang>0&&ang<pi)score-=.025
  for(const o of others){
   const gap=Math.hypot(o.x-x,o.z-z)
   const radius=o.isPlayer?(w.inService&&z>3.5+depth?.52:.72):(w.inService?.54:.62)
   score+=Math.max(0,radius-gap)*4.8+Math.max(0,radius+.15-gap)*.45
  }
  if(score<best){best=score;bx=x;bz=z}
 }
 let dist=Math.hypot(bx-p.x,bz-p.z)
 p.x=bx;p.z=bz
 if(dest){
  // A blocked waypoint quickly triggers a full weighted detour via another aisle.
  const remaining=p.distanceTo(dest)
  if(remaining+.025<(w.closest??Infinity)){w.closest=remaining;w.stall=0}
  else w.stall=(w.stall||0)+dt
  if(w.stall>(w.inService ? .35 : .55)){
   const last=w.path.at(-1)
   const allObs=collectObstacles(w,null,last.x,last.z)
   const alt=route(p.x,p.z,last.x,last.z,allObs)
   if(alt.length&&alt.at(-1).distanceTo(last)<.52)w.path=alt
   else w.path=route(p.x,p.z,last.x,last.z)
   w.stall=0;w.closest=Infinity
  }
 }
 return dist
}
// Obstacle-aware steering & automatic alternate-aisle rerouting for staff, transit shoppers & upper-floor shoppers
function steerActor(actor,dt,speed){
 if(!actor?.path?.length)return 0
 const av=actor.av,p=av.root.position
 const others=collectObstacles(av,p)
 let dest=actor.path[0]
 while(dest&&p.distanceTo(dest)<.14){actor.path.shift();dest=actor.path[0];actor.stall=0;actor.closest=Infinity}
 if(!dest)return 0
 // Fast path when nobody is within 1.15m
 if(!others.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<1.15)){
  actor.stall=0;actor.closest=Infinity
  return walk(p,actor.path,speed*dt)
 }
 const dx=dest.x-p.x,dz=dest.z-p.z,l=Math.hypot(dx,dz)||1,travel=Math.min(l,dt*speed)
 let bx=p.x,bz=p.z,best=Infinity
 for(const ang of [0,.45,-.45,.92,-.92,1.45,-1.45,2.1,-2.1,pi,7]){
  let x=p.x,z=p.z
  if(ang!==7){x+=travel*(cos(ang)*dx/l-sin(ang)*dz/l);z+=travel*(sin(ang)*dx/l+cos(ang)*dz/l)}
  if(!free(x,z))continue
  let score=Math.hypot(dest.x-x,dest.z-z)+(ang===7?.16:0)+(ang>0&&ang<pi?-.025:0)
  for(const o of others){
   const gap=Math.hypot(o.x-x,o.z-z),radius=o.isPlayer?.68:.58
   score+=Math.max(0,radius-gap)*4.6+Math.max(0,radius+.14-gap)*.42
  }
  if(score<best){best=score;bx=x;bz=z}
 }
 const dist=Math.hypot(bx-p.x,bz-p.z)
 p.x=bx;p.z=bz
 const remaining=p.distanceTo(dest)
 if(remaining+.025<(actor.closest??Infinity)){actor.closest=remaining;actor.stall=0}
 else actor.stall=(actor.stall||0)+dt
 if(actor.stall>.55){
  const last=actor.path.at(-1)
  const alt=route(p.x,p.z,last.x,last.z,collectObstacles(av,null,last.x,last.z))
  if(alt.length&&alt.at(-1).distanceTo(last)<.52)actor.path=alt
  actor.stall=0;actor.closest=Infinity
 }
 return dist
}


function shoppingSpot(i,id){
 let options=hit.filter(h=>h.k==i&&h.displayedCount>0),a=options[Math.floor(id/3)%options.length]
 if(!a)return [0,1,0]
 let dx=a.w<.5?.75:0,dz=dx?0:.75
 const choices=[]
 for(const sign of [1,-1]){
  for(const offset of [0,.5,-.5]){
   const x=a.x+dx*sign+(dz?offset:0),z=a.z+dz*sign+(dx?offset:0)
   if(!free(x,z))continue
   const occupied=[...walkers].some(([other,w])=>other!==id&&w.spot&&w.routeKey?.endsWith('挑选')&&Math.hypot(w.spot[0]-x,w.spot[1]-z)<.55)
   choices.push({x,z,score:(occupied?4:0)+(Math.hypot(x-player.x,z-player.z)<1?2:0)+Math.abs(offset)})
  }
 }
 for(const {x,z} of choices.sort((p,q)=>p.score-q.score)){
  const end=route(0,0,x,z).at(-1)
  if(end&&Math.hypot(end.x-x,end.z-z)<.19)return [x,z,Math.atan2(a.x-x,a.z-z)]
 }
 return [0,0,Math.atan2(a.x,a.z)]
}
function makeBasket(w){
 const root=group(w.root)
 const small=['boy','girl'].includes(w.demoType)
 const scale=small?.72:1
 root.scale.setScalar(scale)
 // Open willow basket with leather handles, brass rivets and a dark lining.
 const weave='#b38152',rim='#805336',leather='#563528'
 box(root,rim,0,-.315,0,.35,.021,.238)
 box(root,'#443029',0,-.30,0,.33,.012,.223)
 for(const side of [-1,1]){
  for(let j=0;j<5;j++){
   const y=-.294+.029*j,c=j%2?'#d4ad77':weave
   box(root,c,0,y,side*(.114+.002*j),.35+j*.006,.028,.012)
   box(root,c,side*(.17+.003*j),y,0,.012,.028,.23+j*.004)
  }
  for(const x of [-.163,-.08,0,.08,.163]){
   link(root,'#9e6b3d',[x*.94,-.307,side*.122],[x,-.155,side*.132],.009)
  }
  box(root,rim,0,-.155,side*.124,.38,.022,.018)
  box(root,rim,side*.182,-.155,0,.018,.022,.24)
  for(const x of [-.13,.13]){
   link(root,leather,[x,-.195,side*.134],[x*.32,0,0],.017)
   oval(root,gold,x,-.19,side*.144,.015,.015,.008)
  }
 }
 link(root,leather,[-.052,0,0],[.052,0,0],.024)
 batch(root)
 return {root,scale,items:[],pickup:null}
}
function discardPickup(cart){
 const m=cart.pickup?.model
 if(m){clear(m);m.removeFromParent()}
 const folded=cart.pickup?.fold
 if(folded&&folded.parent!==cart.root){clear(folded);folded.removeFromParent()}
 cart.pickup=null
}
// Estimate the palm grip once in bind space, including models with no finger bones.
const gripOffsets=new WeakMap()
function palmPoint(w,hand){
 let grip=gripOffsets.get(hand)
 if(!grip){
  grip=new V()
  let count=0
  w.glbRoot.traverse(mesh=>{
   if(!mesh.isSkinnedMesh||count)return
   const j=mesh.skeleton.bones.indexOf(hand)
   if(j<0)return
   const {position,skinIndex,skinWeight}=mesh.geometry.attributes
   const point=new V()
   for(let i=0;i<position.count;i++){
    if(skinIndex.getX(i)!==j||skinWeight.getX(i)<.55)continue
    point.fromBufferAttribute(position,i).applyMatrix4(mesh.bindMatrix).applyMatrix4(mesh.skeleton.boneInverses[j])
    grip.add(point)
    count++
   }
  })
  if(count)grip.divideScalar(count)
  gripOffsets.set(hand,grip)
 }
 return w.root.worldToLocal(hand.localToWorld(grip.clone()))
}
function staffGrip(av,mount,crate=false){
 if(!av.isSkinned||!av.rigBones.hand_l||!av.rigBones.hand_r)return
 if(mount.parent!==av.root)av.root.add(mount)
 mount.rotation.set(0,0,0)
 const palm=(side,target,dir)=>{
  const hand=av.rigBones['hand_'+side]
  const wrist=target.clone()
  for(let i=0;i<2;i++){
   reach(av,side,wrist)
   if(!i)grasp(av,side,dir)
   wrist.add(target.clone().sub(palmPoint(av,hand)))
  }
  return palmPoint(av,hand)
 }
 if(crate){
  const shoulder=av.root.worldToLocal(av.rigBones.upperarm_l.getWorldPosition(new V()))
  mount.position.set(0,shoulder.y-.315,.35)
  for(const sign of [-1,1]){
   palm(sign>0?'l':'r',new V(sign*.236,mount.position.y-.04,.35),new V(-sign*.25,.12,1))
  }
 }else{
  const at=palm('l',new V(.06,1.34,.41),new V(-1,.22,.24))
  mount.position.copy(at).y-=.11
  palm('r',mount.position.clone().add(new V(-.155,0,0)),new V(.68,.5,.5))
 }
}
function carryBasket(w,cart){
 const hand=w.rigBones?.hand_l
 const scale=cart.scale
 if(!hand){
  w.arms[0].rotation.x=-.34
  w.elbows[0].rotation.x=-.79
  const palm=w.elbows[0].localToWorld(new V(0,-.31*scale,0))
  cart.root.position.copy(w.root.worldToLocal(palm))
  return
 }
 reach(w,'l',new V(.31,1.12,.26).multiplyScalar(scale))
 grasp(w,'l',new V(-.15,-.82,.36))
 cart.root.position.copy(palmPoint(w,hand))
 cart.root.position.y-=.012*scale
 cart.root.rotation.y=-.12
}
function foldedPiece(parent,k,variant=0){
 const spec=data.shop.designs[k]
 const fabric=textile(spec?.color||palettes[k%6][variant%8],spec?.pattern??0,spec?.motif)
 const piece=group(parent)
 box(piece,fabric,0,0,0,.288,.048,.181)
 cyl(piece,fabric,0,0,.087,.044,.285).rotation.z=pi/2
 box(piece,cream,.072,.026,.024,.039,.004,.055)
 return piece
}
function acceptGarment(av,k){
 const cart=av.cart??=makeBasket(av)
 if(cart.offered)cart.offered.removeFromParent()
 cart.offered=foldedPiece(cart.root,k)
 cart.offered.position.y=-.178+.044*cart.items.length
 cart.offered.visible=false
 cart.receivedAt=performance.now()
}
function releaseBasket(av){
 if(!av.cart)return
 discardPickup(av.cart)
 clear(av.cart.root);av.cart.root.removeFromParent();av.cart=null
}
function shopWithBasket(w,plan,phase,dt,s){
 const shopping=phase==='挑选',leaving=phase==='离店',paying=phase==='自助结账'
 if(!w.cart&&(!plan.length||leaving||paying))return
 const cart=w.cart??=makeBasket(w)
 if(leaving||paying||w.cabinZ||edit){
  cart.root.visible=false
  discardPickup(cart)
  return
 }
 // A plan can change on price edits or stock updates. Release just the invalid suffix.
 const mismatch=cart.items.findIndex((m,i)=>plan[i]!==m.k)
 if(mismatch>=0)for(const m of cart.items.splice(mismatch)){
  const src=displayItems.find(a=>a.slot===m.slot&&a.piece===m.piece&&a.k===m.k)
  if(src){src.claim=false;src.node.visible=true}
  m.fold.removeFromParent()
 }
 const k=plan[cart.items.length]
 if(cart.pickup&&(!shopping||cart.pickup.k!==k))discardPickup(cart)
 cart.root.visible=!!(plan.length||cart.items.length||cart.offered)
 if(!cart.root.visible)return
 const scale=cart.scale
 carryBasket(w,cart)
 if(cart.offered&&performance.now()-cart.receivedAt<1150)return
 if(phase==='排队'&&k!=null){
  // Restore completed baskets on a late join without playing a remote pickup.
  const src=displayItems.find(a=>a.k===k&&!a.claim&&a!==grip?.a&&a.node.visible)
  if(src){
   const fold=foldedPiece(cart.root,k,src.piece)
   fold.position.y=-.182+.045*cart.items.length
   cart.items.push({slot:src.slot,piece:src.piece,k,taken:true,fold})
   src.claim=true
  }
  return
 }
 if(cart.release>0){
  cart.release=Math.max(0,cart.release-dt)
  reach(w,'r',cart.root.position.clone().add(new V(-.08,.12,0)),T.MathUtils.smoothstep(cart.release,0,.42))
  return
 }
 if(!shopping||k==null)return
 if(!cart.pickup){
  if(w.path.length&&Math.hypot(w.root.position.x-w.spot[0],w.root.position.z-w.spot[1])>.33)return
  const choices=[]
  for(const a of displayItems){
   if(a.k!==k||a.claim||sample&&sample.slot===a.slot&&sample.piece===a.piece||!a.node.visible||a===grip?.a||rising.some(r=>r.m===a))continue
   const p=w.root.worldToLocal(a.node.getWorldPosition(new V()))
   const dist=Math.hypot(p.x+.18,p.z)
   if(dist<1.16&&p.z>.12)choices.push({a,dist})
  }
  const a=choices.sort((x,y)=>x.dist-y.dist)[0]?.a
  if(!a)return
  a.claim=true
  cart.pickup={k,slot:a.slot,piece:a.piece,time:0,taken:false}
 }
 const action=cart.pickup
 const src=displayItems.find(a=>a.slot===action.slot&&a.piece===action.piece&&a.k===k)
 if(!src||src===grip?.a||(sample&&sample.slot===src.slot&&sample.piece===src.piece)){discardPickup(cart);return}
 const anchor=w.root.worldToLocal(src.node.getWorldPosition(new V()))
 const time=action.time+=dt
 const smooth=(a,b)=>T.MathUtils.smoothstep(time,a,b)
 const lift=smooth(.46,1.12),drop=smooth(1.12,1.89),fold=smooth(1.03,1.58)
 const dest=cart.root.position.clone()
 dest.y+=(-.182+.045*cart.items.length)*scale
 const target=anchor.clone().lerp(new V(-.13,1.37,.50).multiplyScalar(scale),lift)
 target.y+=.095*sin(lift*pi)
 target.lerp(dest.clone().add(new V(-.045,.11,.015)),drop)
 target.y+=.09*sin(drop*pi)
 if(w.rigBones?.hand_r)reach(w,'r',target,smooth(0,.43)*(1-smooth(1.8,2.08)))
 else {
  w.arms[1].rotation.x=-1.42*smooth(0,.45)+drop*.88
  w.elbows[1].rotation.x=-.22-drop*.7
 }
 if(time<.46)return
 if(!action.taken){
  action.taken=true
  src.node.visible=false
  const model=action.model=src.node.clone(true)
  model.visible=true
  w.root.add(model)
  action.rotation=src.node.getWorldQuaternion(new T.Quaternion()).premultiply(w.root.getWorldQuaternion(new T.Quaternion()).invert())
  action.scale=src.node.getWorldScale(new V())
  action.fold=foldedPiece(w.root,k,src.piece)
 }
 const palm=w.rigBones?.hand_r?palmPoint(w,w.rigBones.hand_r):target
 const point=anchor.lerp(palm,smooth(.46,.80))
 action.model.position.copy(point)
 action.model.quaternion.copy(action.rotation).slerp(new T.Quaternion(),lift)
 action.model.scale.copy(action.scale).multiplyScalar(1-fold)
 action.fold.position.copy(point).lerp(dest,smooth(1.38,1.88))
 action.fold.scale.setScalar(scale*fold)
 if(time>=1.89){
  cart.release=.42
  cart.root.add(action.fold)
  action.fold.position.set(0,-.182+.045*cart.items.length,0)
  action.fold.scale.setScalar(1)
  cart.items.push({slot:action.slot,piece:action.piece,k,taken:true,fold:action.fold})
  discardPickup(cart)
 }
}

function dressGuest(w,k,s,id,age,phase){
 const design=s.designs[k],kind=design?.kind??k
 const look=JSON.stringify([k,design])
 if(!w.outfit||w.outfit.key!==look){
 if(w.outfit)w.outfit.worn.removeFromParent()
 const color=design?.color||palettes[k][Math.floor(id/3)%3]
 const wornY=w.isGLB?(w.demoType==='boy'||w.demoType==='girl'?(kind===1?.64:.92):w.demoType==='man'?(kind===1?1.02:1.45):(kind===1?.98:1.35)):(kind===1?.99:1.367)
 const worn=group(w.torso,0,wornY,0)
 if(!w.isSkinned)garment(worn,kind,color,0,design,true)
 const wornScale=w.isGLB&&(w.demoType==='boy'||w.demoType==='girl')?.68:1
 worn.scale.set((kind===1?1.04:1.00)*wornScale,(kind===2?.91:.94)*wornScale,(kind===1?1.24:1.34)*wornScale)
 w.outfit={worn,key:look}
 }
 const o=w.outfit
 const atShelf=phase==='挑选'&&w.path.length===0
 if(atShelf&&!w.reached)w.reached=age
 const reached=age-(w.reached??age)
 const inCubicle=phase==='试穿'&&!w.path.length
 const shelf=displayItems.filter(a=>a.k===k&&!a.claim&&a!==grip?.a)
 const hasTrial=!!(s.trials?.[id]&&['trying','returning'].includes(s.trials[id].state))
 if((atShelf&&reached>.44)||age>=9||hasTrial)w.selected=shelf.length>0||hasTrial||!!w.cart?.items?.length
 if(inCubicle&&age>=12)w.entered=true
 if((age>=15&&w.entered||w.modeling)&&w.selected)w.changed=true
 if(phase==='自助结账'||phase==='离店')w.changed=false
 if(!w.selected)w.changed=false
 o.worn.visible=!!w.changed
 if(w.skirt)w.skirt.visible=!(w.changed&&kind!==0)
 w.body.visible=kind===1||!w.changed
 w.sleeves.forEach(m=>m.visible=kind===1||!w.changed)

}


let streetPromoter=person(7,true,'woman',false,'promoter')
streetPromoter.root.visible=false
const mega=group(streetPromoter.elbows[1],0,-.24,.08)
cyl(mega,gold,0,0,0,.032,.11);cyl(mega,'#c4623e',0,.03,.1,.095,.19,.035).rotation.x=pi/2
const soundRings=[0,1,2].map(n=>{
 const ring=mesh(mega,torusGeo(.09+n*.06,.01,6,18),gold,0,.03,.24+n*.08)
 ring.material=new T.MeshBasicMaterial({color:'#ffe08c',transparent:true,opacity:.8})
 return ring
})
mega.visible=!streetPromoter.isSkinned
const promoterSign=label(streetPromoter.root,'新品特惠 · 欢迎进店',0,2.08,0,.96,.19,'#18443a','#ffe7a8')

let pitchStaff=person(5,'推销顾问','woman',false,'stylist')
pitchStaff.root.visible=false
const pitchHold=group(pitchStaff.elbows[0],0,-.22,.22)
let pitchLastSku=-1
const pitchSign=label(pitchStaff.root,'这件新款很衬您！',0,2.24,0,1.38,.28,'#6a3d24','#ffebb4')

function guestMoodLocal(s,id,now){
 const arrived=s.arrivals[id]+24
 if(now<arrived)return 'happy'
 const bonus=Math.min(18,5*s.layout.filter(a=>[4,5,10].includes(a[0])).length)
 const wait=now-(s.peak?Math.max(s.peak,arrived):arrived)
 if(s.peak)return wait<16+bonus?'happy':wait<35+bonus?'neutral':'angry'
 return wait<26+bonus?'happy':wait<55+bonus?'neutral':'angry'
}
// Position the queue in clear floor cells. Keep the terminal approach and exit unobstructed.
function queueCells(lanes,count){
 const cells=[]
 const add=(x,z,angle)=>{
  if(!free(x,z)||lanes.some(l=>Math.hypot(x-l.tx,z-l.tz)<.72))return
  cells.push([x,z,angle])
 }
 for(let j=0;j<7;j++)add(-.5,-2.5+j,pi)
 for(let j=0;j<7;j++)add(.5,3.5-j,j?0:-pi/2)
 for(let j=0;cells.length<count&&j<7;j++)add(1.5,-2.5+j,j?pi:-pi/2)
 for(let z=4.5;cells.length<count&&z<4.56+depth;z+=1)
  for(const x of [-.5,.5,1.5])add(x,z,pi)
 return cells
}
function withinReach(lane,p){
 // Let customers lean in from the side if the player is standing at the reader.
 return p&&Math.hypot(p.x-lane.tx,p.z-lane.tz)<.79&&Math.hypot(p.x-lane.x,p.z-lane.z)<1.04
}
function terminalStage(k,lane,now,dt,depart){
 const p=lane&&walkers.get(lane.n)?.root.position
 const ready=lane&&withinReach(lane,p)
 const turn=lane?Math.atan2((ready?p.x:lane.tx)-lane.x,(ready?p.z:lane.tz)-lane.z)-lane.rot*pi/2:0
 // The screen swivels to whichever side is accessible after a layout change.
 const delta=turn-k.stand.rotation.y
 k.stand.rotation.y+=Math.atan2(sin(delta),cos(delta))*Math.min(1,dt*7)
 const stage=!lane?(depart?5:0):!ready||now<lane.arriveAt?1:now<lane.payAt-.95?2:now<lane.payAt?3:4
 showTerminal(k,stage,now)
}
function operateTerminal(w,lane,stage,now,s){
 w.kioskAction=['','前往自助机','扫描商品','扫码付款','整理装袋'][stage]
 if(!w.purchase||w.purchase.started!==lane.started){
  if(w.purchase){w.purchase.stack.removeFromParent();w.purchase.phone.removeFromParent()}
  // A separate shopping stack lets the guest put down garments without attaching the shelf's meshes.
  const stack=group(w.root)
  for(const [sku] of lane.lines){
   const fabric=s.designs[sku]?.color||palettes[sku%6][0]
   const y=stack.children.length*.029
   box(stack,fabric,0,y,0,.34,.056,.225)
   box(stack,cream,.086,y+.032,.042,.09,.008,.062)
  }
  const phone=group(w.elbows[1],0,-.275,.046)
  phone.rotation.x=.85
  box(phone,ink,0,0,0,.089,.152,.013)
  box(phone,kioskLED[2],0,.004,.008,.076,.126,.005)
  box(phone,white,0,.022,.012,.055,.055,.004)
  w.purchase={stack,phone,started:lane.started}
 }
 const {stack,phone}=w.purchase
 const scanning=stage===2,paying=stage===3,packing=stage===4
 const reach=scanning?(.5-.5*cos((now-lane.arriveAt)*2*pi*lane.lines.length/Math.max(1,lane.payAt-.95-lane.arriveAt))):paying?1:packing?1-clamp((now-lane.payAt)/1.45,0,1):0
 stack.visible=true
 stack.position.set(-.112,1.125-.035*reach,.314+.266*reach)
 phone.visible=paying
 w.head.rotation.x=paying?.14:.23
 w.arms[0].rotation.x=-.65-.49*reach
 w.elbows[0].rotation.x=-.96+.54*reach
 w.arms[1].rotation.x=paying?-1.04:-.62-.47*reach
 w.elbows[1].rotation.x=paying?-.72:-.89+.56*reach
}
function animatePeople(dt){
 if(!data)return
 let s=data.shop,g=data.guest,now=data.now+(performance.now()-stamp)/1000
 for(const st of staffAvatars.values())if(st.role==='cashier'&&st.av.speech&&now%10>=2)say(st.av,'')
 const openings=[0,0]
 fitting.forEach(m=>m.visible=false)
 for(const w of walkers.values())if(w.cabinZ){w.root.position.z+=w.cabinZ;w.cabinZ=0}
 for(const a of displayItems){a.node.visible=true;a.claim=false}
 if((s.currentFloor??1)===1){
  for(const [id,w] of walkers){
   if(!w.cart||s.depart.some(d=>d[0]===id)||id<g.n&&!s.selfLanes?.some(l=>l.n===id))continue
   for(const item of [...w.cart.items,w.cart.pickup]){
    if(!item)continue
    let a=displayItems.find(a=>a.slot===item.slot&&a.piece===item.piece&&a.k===item.k&&!a.claim)
    if(!a&&item.fold&&item!==w.cart.pickup){
     a=displayItems.find(a=>a.k===item.k&&!a.claim&&a!==grip?.a)
     if(a){item.slot=a.slot;item.piece=a.piece}
    }
    // Basket reservations block picking. Only hide during the actual lift.
    // Completed baskets do not reduce server shelf counts until checkout.
    if(a){a.claim=true;a.node.visible=item!==w.cart.pickup||!item.taken}
   }
  }
 }
 const all=[...new Set(s.layout.map(product).filter(i=>i>=0))]
 const requested=id=>{const first=(id+s.day-1)%all.length;return all.slice(first).concat(all.slice(0,first)).find(j=>s.shelf[j]>0)??all[first]}
 const lanes=s.selfLanes||[],assigned=new Map(lanes.map(l=>[l.n,l]))
 const diverted=new Set([...(s.selfDone||[]),...assigned.keys()])
 const cells=queueCells(lanes,s.arrivals.length-g.n)
 for(const h of hit)if(h.kiosk){
  const lane=lanes.find(l=>l.x===h.x&&l.z===h.z)
  const recent=s.depart.some(a=>a[3]===h.x&&a[4]===h.z&&now-a[1]<1.2)
  terminalStage(h.kiosk,lane,now,dt,recent)
 }
 const active=s.arrivals.slice(g.n).map((_,i)=>i+g.n)
 for(const id of new Set([...walkers.keys(),...active,...assigned.keys(),...s.depart.map(d=>d[0])])){
 let w=walkers.get(id),age=now-s.arrivals[id],lane=assigned.get(id)
 // Keep walking to the street if the server has already discarded the departure record.
 const depart=s.depart.find(a=>a[0]===id)||(!lane&&(id<g.n||diverted.has(id))&&w?.departure),out=depart&&now-depart[1]
 let i=lane?.lines[0]?.[0]??requested(id)
 const basket=[i],limit=id%6===4?3:id%3===1?2:1
 for(let n=1;n<=all.length*limit&&basket.length<limit;n++){
 const j=all[(all.indexOf(i)+n)%all.length]
 if(s.shelf[j]>basket.filter(k=>k===j).length&&s.price[j]<=base[s.designs[j]?.kind??j]+s.boost)basket.push(j)
 }
 const trial=s.trials[id]
 const carryingTrial=trial&&['trying','returning'].includes(trial.state)
 if(carryingTrial)basket.push(trial.i)
 if(s.offers?.[id]&&!s.offers[id].ext&&!lane&&!carryingTrial){i=s.offers[id].i;basket[0]=i}
 const plan=lane?.lines?.map(row=>row[0])??data.shoppingPlans?.[id]??(id===g.n?(g.ok&&!g.reservedOnly?g.basket??basket:[]):basket)
 const pick=plan[Math.min(plan.length-1,w?.cart?.items.length||0)]??i
 if(!s.setup||s.closed||age<0||!lane&&(depart?out>15:diverted.has(id)||id<g.n)){
 if(w){scene.remove(w.root);clear(w.root);walkers.delete(id)}
 continue
 }
 let q=id-g.n,X,Z,angle
 for(const n of diverted)if(n>=g.n&&n<id)q--
 let phase='挑选'
 if(depart){X=-.5;Z=7.5+depth;angle=0;phase='离店'}
 else if(lane){
  X=lane.tx;Z=lane.tz;angle=Math.atan2(lane.x-X,lane.z-Z);phase='自助结账'
 }
 else if(trial?.state==='returning'){
 if(w?.returnKey!==signature+':'+trial.i&&w){w.returnSpot=shoppingSpot(trial.i,id);w.returnKey=signature+':'+trial.i}
 ;[X,Z,angle]=w?.returnSpot||shoppingSpot(trial.i,id)
 phase='放回'
 }else if(age>=20){
 ;[X,Z,angle]=cells[q]||[0,3.5+depth,pi];phase='排队'
 }else if(age>=18&&carryingTrial){
 X=3.05+id%2*1.45;Z=-2.49;angle=sin(age*3)*.45;phase='展示'
 }else if(age>7.5&&carryingTrial){
 X=3.05+id%2*1.45;Z=-2.59;angle=pi;phase='试穿'
 }else{
 if(!w?.spot||w.spotKey!==signature||w.pick!==pick){
 const spot=shoppingSpot(pick,id)
 if(!w){w=person(id);walkers.set(id,w);w.fresh=true}
 w.spot=spot;w.spotKey=signature;w.pick=pick
 }
 ;[X,Z,angle]=w.spot
 }
 if(!w||w.fresh){
 if(!w){w=person(id);walkers.set(id,w)}
 w.fresh=false
 if(depart)w.root.position.set(depart[6]??-.5,0,depart[7]??-2.5)
 else if(lane&&now<lane.arriveAt){
  const origin=cells[Math.max(0,q)]||cells[0]||[-.5,-2.5]
  w.root.position.set(origin[0],0,origin[1])
 }else w.root.position.set(age>=6?X:.38,0,age>=6?Z:6.95+depth)
 w.root.rotation.y=age>=6?angle:pi
 }
 if(depart)w.departure=depart
 w.inService=!!lane||!!depart
 let p=w.root.position,key=[X,Z,phase].join()
 if(w.routeKey!==key){
 w.stall=0;w.closest=Infinity;w.routeKey=key;w.path=w.inService?servicePath(w,X,Z):route(p.x,p.z,X,Z,collectObstacles(w,null,X,Z))
 if(age<6&&phase=='挑选'&&!w.started){w.started=true;walk(p,w.path,age*1.15)}
 if(depart&&!w.exiting){w.exiting=true;walk(p,w.path,Math.max(0,out)*1.78)}
 if(lane&&!w.kioskAction&&now>lane.started+.5)walk(p,w.path,Math.min(1.6,now-lane.started)*1.48)
 }
 const x=p.x,z=p.z
 // During asset compilation a long frame can outlast the walk to a fitting booth.
 // Integrate the missing time through the same short collision-aware steps.
 const toBooth=phase==='试穿'
 const elapsed=clamp(now-(w.lastTime??now),dt,toBooth?Math.min(6.5,age-7):.48)
 w.lastTime=now
 const frames=Math.max(1,Math.ceil(elapsed/.09))
 const speed=lane?clamp(1.12*Math.hypot(p.x-X,p.z-Z)/Math.max(.28,lane.arriveAt-now),1.48,2.08):depart?1.78:toBooth?1.95:1.48
 let distance=0
 for(let j=0;j<frames;j++)distance+=steer(w,elapsed/frames,speed)
 if(lane&&withinReach(lane,p)&&now>=lane.arriveAt)angle=Math.atan2(lane.x-p.x,lane.z-p.z)
 else if(distance>elapsed*.22&&w.path.length)angle=Math.atan2(p.x-x,p.z-z)
 const nearCamera=Math.hypot(player.x-p.x,player.z-p.z)<(work.active() ? .36 : camera.aspect<1 ? .83 : .62)
 w.root.visible=(data.shop.currentFloor??1)===1&&!(depart&&!w.path.length||nearCamera)
 const booth=id%2
 if(w.selected&&!w.selectedAt)w.selectedAt=performance.now()
 const inside=phase==='试穿'&&w.selected&&performance.now()-w.selectedAt>=450&&Math.hypot(p.x-X,p.z-Z)<.62
 w.modeling=inside&&basket.length>1&&age>=13.45&&age<=15.65
 if(inside){
 w.entered=true
 const entrance=clamp((age-10.7)/1.1,0,1),exit=clamp((18-age)/1.05,0,1)
 const peek=basket.length>1?clamp(Math.min((age-13.15)/.68,(16.18-age)/.63),0,1):0
 const back=Math.min(entrance,exit,1-peek)
 w.cabinZ=back*1.44;p.z-=w.cabinZ
 openings[booth]=Math.max(openings[booth],clamp(2.45-back*2.65,0,1))
 fitting[booth].visible=back>.85
 if(!distance)angle=.43*sin(age*2.4)
 }
 w.bag.visible=!!depart?.[2]
 avatar(w,distance,elapsed,angle)
 const shelfHasPick=(s.shelf?.[pick]??0)>0
 if(phase=='挑选'&&!distance){
  if(shelfHasPick){
   w.arms[0].rotation.x=-.88+sin(now*2)*.15;w.elbows[0].rotation.x=-.73+cos(now*2)*.08;w.head.rotation.x=.17;w.head.rotation.y=.18*sin(now*1.4+id)
  }else{
   w.arms[0].rotation.x=-.12;w.elbows[0].rotation.x=-.15;w.head.rotation.x=.06;w.head.rotation.y=.38*sin(now*6.0+id)
  }
 }
 const trying=inside&&basket.length>1&&age>12&&age<16.32
 const shown=trying?basket.at(-1):i
 dressGuest(w,shown,s,id,age,phase)
 if((s.currentFloor??1)===1)shopWithBasket(w,plan,phase,elapsed,s)
 const accessory=s.offers?.[id]?.ext?s.offers[id]:null
 if(accessory&&!w.accessory){
  w.accessory=group(w.root,-.265,1.08,.26)
  accessoryModel(w.accessory,BD.CATALOG_200[accessory.i].dept===4?13:12,'#e7be74',0,BD.CATALOG_200[accessory.i])
  w.accessory.scale.setScalar(.7)
 }
 if(w.accessory)w.accessory.visible=!!accessory&&!inside&&handoff?.av!==w&&!depart
 if(lane){
  const machine=hit.find(h=>h.kiosk&&h.x===lane.x&&h.z===lane.z)
  operateTerminal(w,lane,machine?.kiosk.stage||1,now,s)
 }else{
  w.kioskAction=''
  if(w.purchase)w.purchase.stack.visible=w.purchase.phone.visible=false
 }
 if(phase==='放回'&&w.path.length===0){
 w.arms[0].rotation.x=-1.21+.08*sin(now*3.2);w.elbows[0].rotation.x=-.35
 }
 if(phase==='展示'){w.head.rotation.x=.22+.08*sin(now*2.1);w.head.rotation.y=.22*sin(now*1.8);w.elbows[1].rotation.x=-.87;w.arms[1].rotation.z=.3}
 else w.arms[1].rotation.z=w.isGLB?0:.071
 const pitchRec=staffPitchReact.get(id)
 if(pitchRec&&!distance&&!inside&&!depart){
  const toStaff=Math.atan2(pitchRec.x-p.x,pitchRec.z-p.z)
  const dAng=toStaff-w.root.rotation.y
  w.root.rotation.y+=Math.atan2(sin(dAng),cos(dAng))*Math.min(1,elapsed*6)
  w.head.rotation.x=.06+.10*sin(now*5.0)
  w.head.rotation.y=.10*sin(now*2.4)
 }
 if(phase=='排队'&&!distance){w.head.rotation.y=sin(now*1.3+id)*.25;w.elbows[1].rotation.x=q===0?-1.16:-.35}
 let reply=''
 if(!q&&phase==='排队'&&!distance&&w.root.visible){
  const cashier=[...staffAvatars.values()].find(o=>o.role==='cashier')
  if(cashier&&Math.hypot(p.x-cashier.av.root.position.x,p.z-cashier.av.root.position.z)<2.6){
   cashier.av.arms[0].rotation.x=-.9+.15*sin(now*4)
   const beat=now%10
   say(cashier.av,beat<2?'您好，请出示商品':'')
   if(beat>=2&&beat<4)reply='麻烦帮我装袋'
  }
 }
 w.waiting=phase==='排队'&&!distance&&w.root.visible
 if(w.waiting&&q>0){
  const neighbor=walkers.get(id+(q===1?1:-1))
  if((q===1||q===2)&&neighbor?.waiting&&neighbor.root.position.distanceTo(p)<1.65){
   const beat=now%16
   if(beat<5){
    const np=neighbor.root.position
    w.head.rotation.y=clamp(Math.atan2(np.x-p.x,np.z-p.z)-w.root.rotation.y,-.68,.68)
    if(q===1&&beat<2.5)reply='你也选了这款？'
    if(q===2&&beat>=2.5)reply='是呀，面料很软！'
   }
  }
 }
 if(pitchRec&&!w.greeting&&!distance&&!inside&&!depart&&pitchRec.until-performance.now()<2300)reply='我看看款式'
 if(w.waiting&&q<2&&performance.now()<serviceUntil){
  reply='谢谢招待！';w.head.rotation.x=.18*sin(now*5)
 }
 if(phase==='挑选'&&!distance&&!shelfHasPick&&!reply)reply='货架空了，等理货员补货吧'
 if(!w.greeting)say(w,reply)
 const curMood=pitchRec?'happy':(!shelfHasPick&&phase==='挑选'?'angry':(data.queueStatus?.[id]?.mood??guestMoodLocal(s,id,now)))
 // Dynamic live facial expressions synced to shopper emotions, browsing, try-on & staff pitches
 const liveExpr=(pitchRec||phase==='展示'||(depart&&w.bag?.visible))?'excited'
  :curMood==='angry'?'annoyed'
  :(phase==='挑选'||curMood==='neutral')?((Math.floor(now/5+id)%2===0)?'curious':'happy')
  :(depart&&!w.bag?.visible)?'curious':'happy'
 setExpression(w,liveExpr)
 if(w.moodSprite){
 const mood=curMood
 const showMood=!w.speech&&Math.hypot(player.x-p.x,player.z-p.z)<3.4&&(!!pitchRec||(!depart&&!lane&&!inside&&mood!=='happy'))
 w.moodSprite.visible=showMood&&w.root.visible
 if(showMood){
 if(w.moodSprite.material!==moodMats[mood])w.moodSprite.material=moodMats[mood]
 const baseMoodY=w.isGLB?(w.demoType==='boy'||w.demoType==='girl'?1.44:w.demoType==='man'?2.02:1.92):2.02
 w.moodSprite.position.y=baseMoodY+.03*sin(now*3.4+id)
 }
 }
 }
 const promoOn=s.setup&&!s.closed&&s.promoUntil>now
 streetPromoter.root.visible=promoOn&&(s.currentFloor??1)===1
 if(promoOn){
 setExpression(streetPromoter,'excited')
 const pt=performance.now()*.001
 streetPromoter.root.position.set(-1.35+.85*sin(pt*.75),0,6.18+depth)
 avatar(streetPromoter,Math.abs(cos(pt*.75))*.75*dt,dt,.45*sin(pt*.9))
 streetPromoter.arms[1].rotation.x=-1.28+.14*sin(pt*4.5)
 streetPromoter.elbows[1].rotation.x=-.62
 soundRings.forEach((ring,idx)=>{
 const phase=(pt*1.8+idx/3)%1
 ring.scale.setScalar(.7+phase*1.7)
 ring.position.z=.22+phase*.36
 ring.material.opacity=Math.max(0,.9-phase)
 })
 }
 const pitchOn=s.setup&&!s.closed&&s.pitchUntil>now
 pitchStaff.root.visible=pitchOn&&!work.active()&&(s.currentFloor??1)===1
 if(pitchStaff.root.visible){
 setExpression(pitchStaff,'excited')
 const pt=performance.now()*.001
 const targetGuest=[...walkers.values()].find(v=>v.root.visible&&v.root.position.z<3.8)
 const gx=targetGuest?clamp(targetGuest.root.position.x+.72,-4.2,4.2):1.2
 const gz=targetGuest?clamp(targetGuest.root.position.z+.42,-1.6,3.1):.6
 const prevP=pitchStaff.root.position.clone()
 pitchStaff.root.position.lerp(point(gx,gz),1-Math.exp(-dt*3.2))
 const lookAng=targetGuest?Math.atan2(targetGuest.root.position.x-pitchStaff.root.position.x,targetGuest.root.position.z-pitchStaff.root.position.z):0
 avatar(pitchStaff,pitchStaff.root.position.distanceTo(prevP),dt,lookAng)
 pitchStaff.arms[0].rotation.x=-1.15+.1*sin(pt*3.2)
 pitchStaff.elbows[0].rotation.x=-.42
 const ps=s.pitchSku??0
 if(pitchLastSku!==ps){
 pitchLastSku=ps;clear(pitchHold)
 const sp=s.designs[ps],mg=garment(pitchHold,sp?.kind??ps,sp?.color||palettes[ps%6][0],0,sp)
 mg.scale.setScalar(.72);mg.position.y=0
 }
 pitchStaff.presenting=true;staffGrip(pitchStaff,pitchHold)
 }
 curtains.forEach((halves,i)=>halves.forEach(half=>{
 half.scale.x=T.MathUtils.lerp(half.scale.x,1-openings[i]*.79,1-Math.exp(-11*dt))
 }))
 for(let [role,w] of peers)if(!data.peers.some(p=>p.role===role)){scene.remove(w.root);peers.delete(role)}
 for(let {role,pos:[x,z,a]} of data.peers){
 if(!peers.has(role)){
 let w=person(3,role);peers.set(role,w);w.root.position.set(x,0,z)
 w.box=parcel(w.root);w.box.position.set(0,1.04,.4);w.box.scale.setScalar(.8)
 }
 let w=peers.get(role),p=w.root.position,prev=p.clone()
 w.box.visible=!!s.cargo&&(s.cargo.job?'补货':'店长')===role
 p.lerp(point(x,z),1-Math.exp(-dt*8));avatar(w,p.distanceTo(prev),dt,pi-a)
 w.root.visible=edit||Math.hypot(player.x-x,player.z-z)>.5
 }
}
// Adaptive landscape FOV for crisp, natural framing across all aspect ratios.
const baseFov=()=>{
 const W=Math.max(1,innerWidth),H=Math.max(1,innerHeight),aspect=W/H
 if(H>W)return Math.min(98,74+(1-aspect)*44)
 return Math.round(Math.max(58,Math.min(74,81-aspect*7.5)))
}
let dprScale=1,baseDpr=1,adaptFrames=0,adaptSum=0,lastW=1,lastH=1
function resize(){
 const W=Math.max(1,Math.round(visualViewport?.width||innerWidth)),H=Math.max(1,Math.round(visualViewport?.height||innerHeight))
 lastW=W;lastH=H
 baseDpr=Math.min(devicePixelRatio||1,lowMemory?1.15:1.5,Math.sqrt((lowMemory?800000:1650000)/(W*H)))
 R.setPixelRatio(baseDpr*dprScale);R.setSize(W,H,false)
 camera.aspect=W/H;camera.fov=baseFov();camera.updateProjectionMatrix()
}
resize();addEventListener('resize',resize);addEventListener('orientationchange',()=>setTimeout(resize,120));visualViewport?.addEventListener('resize',resize)
function cast(e){
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
 let v=new V()
 return ray.ray.intersectPlane(new T.Plane(new V(0,1,0),0),v)
}
function hitItem(){
 let best=Infinity,choice=-1
 for(let a of hit){
 let b=new T.Box3(new V(a.x-a.w,0,a.z-a.d),new V(a.x+a.w,a.h,a.z+a.d))
 let v=ray.ray.intersectBox(b,new V())
 if(v&&v.distanceTo(camera.position)<best){choice=a.i;best=v.distanceTo(camera.position)}
 }
 return choice
}
let overviewModel=null,overviewEye=null,viewMap=false
function displayStore(){
 if(overviewModel)clear(overviewModel)
 overviewModel=new T.Scene()
 if(previewEnv)overviewModel.environment=previewEnv
 // Keep fixture, player and entrance coordinates in world metres. Tilt the
 // overview to frame longer plans, then unproject screen taps with this camera.
 const mid=depth/2,length=10+depth,front=5+depth
 overviewEye=new T.OrthographicCamera(-7.4,7.4,depth?5.43:5.12,-4.6,.1,60)
 overviewEye.position.set(0,15,mid+Math.sqrt((length*15/7.8)**2-225))
 overviewEye.lookAt(0,0,mid)
 overviewEye.updateMatrixWorld()
 overviewModel.add(new T.HemisphereLight(0xfff2dd,0xd9b28d,2.2))
 const sun=new T.DirectionalLight(0xffedd1,2.15);sun.position.set(-5,8,6);overviewModel.add(sun)
 const p=group(overviewModel)
 box(p,walnut,0,-.18,mid,12.4,.32,length+.5)
 box(p,'#eddbbb',0,0,mid,12.18,.1,length+.32)
 for(let a=-5;a<=5;a++)box(p,'#d9bf98',a,.053,mid,.016,.008,length)
 for(let a=-4;a<front;a++)box(p,'#d9bf98',0,.053,a,12,.008,.016)
 box(p,panelFinish,0,.76,-5,12.25,1.46,.2)
 box(p,sage,0,.06,front-.6,1.78,.012,.92)
 for(const a of [-1,1]){
 box(p,panelFinish,1.25*a,.06,mid,.09,.012,length)
 box(p,wood,6*a,.62,mid,.19,1.16,length)
 box(p,trimFinish,6*a,1.23,mid,.22,.06,length)
 box(p,wood,3.45*a,.31,front,5,.56,.15)
 for(let n=0;n<length/2;n++)box(p,panelFinish,a*5.84,.61,-4+n*2,.16,1,1.82)
 }
 if(data.shop.transit?.escalator){
  for(let i=0;i<9;i++){
   const h=.16+i*.17
   box(p,ink,ESC_X,h/2,depth+2.77+i*.21,1.08,h,.21)
   box(p,gold,ESC_X,h,depth+2.67+i*.21,1.08,.02,.035)
  }
 }
 if(data.shop.transit?.elevator){
  box(p,steelMat,ELV_X,.14,depth+3.92,1.46,.2,1.36)
  for(const sign of [-1,1])box(p,trimFinish,ELV_X+.68*sign,.79,depth+3.92,.064,1.56,1.35)
  box(p,'#93c6ce',ELV_X,.79,depth+4.58,1.38,1.56,.05)
 }
 box(p,wood,-3.7,.55,-3.85,2.46,1,1)
 box(p,cream,-3.7,1.24,-3.85,1,.4,.52)
 box(p,walnut,0,.58,-3.43,3.19,1.15,.96)
 box(p,cream,0,1.16,-3.43,3.29,.085,1)
 box(p,ink,.68,1.51,-3.43,.88,.59,.08)
 box(p,'#7c3d2b',-.76,1.25,-3.24,.34,.1,.38)
 box(p,sage,-1.14,1.28,-3.21,.3,.14,.24)
 box(p,gold,-.42,1.35,-3.22,.28,.24,.14)
 box(p,white,1.38,1.32,-3.24,.24,.24,.2)
 box(p,wood,-5.3,1.1,-1.04,.35,.68,.84)
 box(p,sage,-5.3,1.02,1.05,.45,.42,.68)
 box(p,cream,5.3,1.15,-.95,.46,.48,.76)
 box(p,gold,5.3,1.22,.95,.36,.64,.36)
 for(let x of [3.04,4.53]){
 box(p,wood,x,1,-4.2,1.46,1.9,1.5)
 for(let l=-4;l<=4;l++)cyl(p,l%2?'#a55443':'#823e35',x+l*.15,.93,-3.45,.086,1.75)
 box(p,panelFinish,x,1.775,-3.43,1.398,.206,.103)
 }
 box(p,wood,5,.5,3.42,1,.9,2.23)
 box(p,sage,4.49,.52,3.42,.06,.75,2.16)
 box(p,cream,4.97,1.19,3.64,.44,.47,.85)
 for(const o of deliveries)if(o.visible)box(p,'#cd995d',o.position.x,o.position.y+.06,o.position.z,.74,.41,.59).rotation.y=o.rotation.y
 const stock=ShopDisplay.allocation(layout,data.shop.shelf)
 for(const [index,a] of layout.entries()){
 const [kind,x,z,r]=a,g=group(p,x,.06,z);g.rotation.y=r*pi/2
 const item=product(a)
 if(kind===4){plant(g,0,0,.88);continue}
 if(kind===7){cyl(g,gold,0,.15,0,.38,.28);cyl(g,item>=0?(data.shop.designs[item]?.color||palettes[item%6][0]):cream,0,.86,0,.22,.96);continue}
 if(kind===8){box(g,sage,0,.7,0,.62,1.3,.52);box(g,gold,0,1.4,.04,.5,.44,.08);continue}
 if(kind===9){box(g,sage,0,.45,0,.58,.86,.54);oval(g,'#f4c85b',0,1.18,0,.34,.34,.34);continue}
 if(kind===10){box(g,gold,0,.95,0,.68,1.76,.12);continue}
 if(kind===11){box(g,'#e08398',0,.95,0,.76,1.82,.18);continue}
 if(kind===12){box(g,sage,0,.52,0,.78,.96,.66);box(g,cream,0,1.04,0,.8,.08,.68);continue}
 box(g,wood,0,.12,0,2,.18,.78)
 if(kind===5){box(g,'#b87d58',0,.45,0,2,.25,.76);continue}
 if(kind===6){box(g,walnut,0,.48,0,1.9,.76,.74);continue}
 for(const sign of [-1,1])box(g,kind===3?walnut:gold,sign*.94,.96,0,.075,1.78,kind===3?.77:.075)
 box(g,gold,0,1.74,0,1.93,.06,.06)
 if(item>=0)for(let n=0;n<Math.min(6,stock[index]);n++){
 box(g,data.shop.designs[item]?.color||palettes[item%6][n%8],-.7+.28*n,1.09,0,.21,.94,.52).rotation.y=-.32
 }
 }
 const you=group(p,clamp(player.x,-5.9,5.9),.14,clamp(player.z,-4.5,front));you.name='you'
 cyl(you,sage,0,.02,0,.34,.075);cyl(you,'#fff6cc',0,.07,0,.22,.04)
 you.traverse(m=>m.userData.racked=true)
 batch(p,true)
}
function objectAt(e){
 const objects=furnishings.filter(o=>o.visible)
 const nearest=ray.intersectObjects(objects,true)[0]
 if(nearest){
 let obj=nearest.object
 while(obj&&!obj.userData.place)obj=obj.parent
 if(obj)return obj.userData.place
 }
 return ''
}

let releaseSample,showSample=false,dragged=false
let previewRenderer,previewStage,previewEnv,spinView,previewEye,spinStart,turnOffset=0,previewLost=false
function releasePreviewHost(event){
 // A purchase may reopen the dialog before its queued close event runs.
 if(event.target.open&&previewRenderer?.domElement.isConnected)return
 releaseSample?.();releaseSample=null
 if(spinView)clear(spinView)
 if(overviewModel){clear(overviewModel);overviewModel=null}
 if(lowMemory&&previewRenderer)previewRenderer.setSize(1,1,false)
}
document.querySelector('dialog')?.addEventListener('close',releasePreviewHost)
function preview(id,host){
 if(!previewRenderer){
 previewRenderer=new T.WebGLRenderer({antialias:!lowMemory,alpha:true,powerPreference:lowMemory?'default':'high-performance'})
 previewRenderer.toneMapping=T.ACESFilmicToneMapping
 previewRenderer.toneMappingExposure=1.0
 previewRenderer.outputColorSpace=T.SRGBColorSpace
 previewRenderer.setPixelRatio(Math.min(devicePixelRatio,lowMemory?1:2))
 previewRenderer.setSize(560,490,false)
 previewRenderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();previewLost=true;previewRenderer.domElement.classList.remove('sampleReady')},false)
 previewRenderer.domElement.addEventListener('webglcontextrestored',()=>{
  previewLost=false
  guardRestoredContext(previewRenderer)
  previewRenderer.resetState()
  try{previewEnv=makeStudioEnv(previewRenderer);previewStage.environment=previewEnv;if(overviewModel)overviewModel.environment=previewEnv}catch{}
 },false)
 previewEye=new T.OrthographicCamera(-1.65,1.65,1.55,-1.34,.1,20)
 previewEye.position.set(0,2.72,6);previewEye.lookAt(0,.98,0)
 previewStage=new T.Scene()
 previewEnv=makeStudioEnv(previewRenderer)
 previewStage.environment=previewEnv
 previewStage.environmentIntensity=0.68
 previewStage.add(new T.HemisphereLight(0xfbf3e4,0x9e8c76,0.92))
 const light=new T.DirectionalLight(0xffecd2,1.88);light.position.set(3.6,5.6,4.8);previewStage.add(light)
 const rim=new T.DirectionalLight(0xe0ecfa,.78);rim.position.set(-4.8,3.6,-3.8);previewStage.add(rim)
 cyl(previewStage,gold,0,-.06,0,1.33,.13)
 cyl(previewStage,stone,0,.014,0,1.31,.044)
 spinView=group(previewStage)
 }
 releaseSample?.();releaseSample=null
 showSample=id?.type==='extSku'||(typeof id==='number'&&id>=0&&id<6)
 dragged=false
 previewEye.position.set(0,showSample?1.52:2.72,6)
 previewEye.lookAt(0,showSample?1.22:.98,0)
 previewRenderer.toneMappingExposure=showSample?.88:.86
 for(const o of previewStage.children)if(o.isMesh)o.visible=!showSample
 clear(spinView);turnOffset=0;spinStart=performance.now()
 previewRenderer.domElement.classList.remove('sampleReady')
 host.append(previewRenderer.domElement)
 viewMap=id===-1
 previewRenderer.setSize(viewMap?740:560,viewMap?478:490,false)
 if(viewMap){
 displayStore()
 previewRenderer.domElement.onpointerup=e=>{
 const bounds=e.currentTarget.getBoundingClientRect()
 const mapRay=new T.Raycaster()
 mapRay.setFromCamera({x:2*(e.clientX-bounds.left)/bounds.width-1,y:1-2*(e.clientY-bounds.top)/bounds.height},overviewEye)
 const spot=mapRay.ray.intersectPlane(new T.Plane(new V(0,1,0),-.05),new V())
 if(!spot||Math.abs(spot.x)>5.12||spot.z< -2.8||spot.z>4.65+depth)return
 document.querySelector('dialog').close()
 actions.goto(spot.x,spot.z)
 }
 return
 }
 previewRenderer.domElement.onpointerup=null
 const podium=group(spinView)
 if(id&&typeof id==='object'){
  if(id.type==='extSku'){
   const item=BD?.CATALOG_200?.[id.id]
   if(item)releaseSample=sampleModel(podium,item,id.shape)
  }else if(id.type==='extFix'){
   const k=id.k
   if(k<11){preview(k+6,host);return}
   fixtureModel(podium,k+2,-1,4,128)
   podium.scale.setScalar(.86)
  }
 }else if(id<6){
 const item=BD.CATALOG_200[id]
 releaseSample=sampleModel(podium,item,['tee','skirt','qipao','gown','coat','hanfu'][id])
 }else{
 const fk=id-6
 if(fk===2)plant(podium,0,0,1.24)
 else if(fk===3){
 for(const a of [-1,1])box(podium,walnut,.79*a,.27,0,.12,.58,.68)
 box(podium,wood,0,.49,0,1.96,.17,.85)
 box(podium,'#b57651',0,.655,0,1.96,.22,.86)
 for(let i=-2;i<=2;i++)oval(podium,gold,.37*i,.68,.429,.021,.021,.011)
 }else if(fk>=4){
 fixtureModel(podium,fk+2,fk===4?0:fk===5?2:-1,6,68)
 podium.scale.setScalar(fk===4?.88:fk===9?.84:fk===10?1.08:1.05)
 }else{
 const cabinet=fk===1
 box(podium,wood,0,.115,0,2.09,.19,.81)
 box(podium,gold,0,.218,0,2.07,.024,.81)
 for(let a of [-1,1]){
 if(cabinet)box(podium,walnut,.99*a,1,0,.106,1.93,.81)
 cyl(podium,gold,.947*a,1,0,.03,1.8)
 }
 if(cabinet)box(podium,wood,0,1.99,0,2.15,.118,.87)
 link(podium,gold,[-.95,1.8,0],[.95,1.8,0],.03)
 for(let j=0;j<4;j++){
 const g=group(podium,(j-1.5)*.39,1.61,0);g.rotation.y=-.54
 garment(g,j%6,palettes[j%6][j])
 }
 }
 }
 if(!showSample)batch(podium)
 let x=0
 host.onpointerdown=e=>{host.setPointerCapture(e.pointerId);x=e.clientX;turnOffset=spinView.rotation.y;dragged=true}
 host.onpointermove=e=>{if(host.hasPointerCapture(e.pointerId)){turnOffset+=(e.clientX-x)*.022;x=e.clientX}}
}
function previewFrame(t){
 if(previewLost||!previewRenderer?.domElement.isConnected||!document.querySelector('dialog[open]'))return
 if(viewMap){
 if(!overviewModel)displayStore()
 const dot=overviewModel.getObjectByName('you')
 if(dot)dot.position.y=.24+sin(t*.004)*.08
 previewRenderer.render(overviewModel,overviewEye);return
 }
 const a=(t-spinStart)*.001
 spinView.rotation.y=turnOffset+(dragged?0:showSample?.13*sin(a*.64)+.085:sin(a*.9)*.73+.17)
 spinView.position.y=showSample?0:.044+sin(a*2.8)*.024
 spinView.scale.setScalar(showSample?1:1-.32*Math.exp(-a*7))
 previewRenderer.render(previewStage,previewEye)
 if(showSample)previewRenderer.domElement.classList.toggle('sampleReady',previewRenderer.info.render.calls>0)
}
const spots=document.querySelector('#spots')
function buildSpots(){
 spots.replaceChildren()
 if(sel<0)return
 for(const [x,z] of [[-3,1],[3,1],[-3,-1.5],[3,-1.5],[-3,3.5],...(depth?[[3,6],[-3,6]]:[])]){
 if(hit.some(b=>Math.abs(x-b.x)<b.w+1.18&&Math.abs(z-b.z)<b.d+.58))continue
 const el=document.createElement('button')
 el.className='dropSpot';el.textContent='＋';el.title='放到这里'
 el.point=new V(x,.08,z)
 el.onclick=()=>moveItem(el.point)
 spots.append(el)
 }
}
function showSpots(){
 if(!edit)return
 if(sel>=0){
 const a=hit[sel],q=new V(a.x,1,a.z)
 camera.worldToLocal(q)
 const arrow=q.z>0||Math.abs(q.x)>-q.z*camera.aspect*Math.tan(camera.fov*pi/360)/camera.zoom?(q.x>0?'向右转 →':'← 向左转'):''
 const hint=document.querySelector('#choice')
 if(arrow)hint.textContent=arrow+' · 查看摆放'
 else if(hint.textContent.includes('查看摆放'))hint.textContent='拖动实物或点金色落位'
 }
 for(const el of spots.children){
 const q=el.point.clone().project(camera)
 el.hidden=q.z>1||Math.abs(q.x)>.94||Math.abs(q.y)>.69
 el.style.left=(q.x+1)*50+'%';el.style.top=(1-q.y)*50+'%'
 }
}
let stopAt=null,braked=false
// Anchor is the actual working surface, distinct from the standing zone.
// [standing X,Z, radius, focus X,Y,Z]
const stationViews={
 收银:[.05,-1.98,.58,0,1.24,-3.38],
 电脑:[.68,-1.96,.45,.84,1.42,-3.42],
 裁剪:[-3.65,-2.03,.63,-3.65,1.17,-3.8],
 整理:[2.12,-2.12,.53,2.22,.97,-3.155],
 设计:[3.15,3.32,.65,4.87,1.18,3.32]
}
let focusMove=null,lastDesk='',stoppedAt=null,walkingInput=false,autoArrived=false
function stopMotion(){
 velX=velZ=stick.x=stick.z=0;goal=[];stopAt=null;keys.clear()
 pad.firstChild.style.transform='';pad.classList.remove('moving')
 braked=false;walkingInput=false;autoArrived=false;cancelFocus()
}
function cancelFocus(){focusMove=null;stoppedAt=null;autoArrived=false}
function faceTarget(name,x,y,z,explicit=false){
 const dx=x-player.x,dz=z-player.z
 const angle=Math.atan2(dx,-dz)-yaw
 const turn=Math.atan2(sin(angle),cos(angle))
 const tilt=clamp(Math.atan2(y-player.y,Math.hypot(dx,dz)),-1.15,1.05)-pitch
 if(!explicit&&(Math.abs(turn)>.98||Math.abs(tilt)>.72))return
 if(Math.max(Math.abs(turn),Math.abs(tilt))<.013)return
 focusMove={name,from:yaw,level:pitch,turn,tilt,elapsed:0,duration:clamp(.20+Math.abs(turn)*.11,.20,.52)}
}
function faceDesk(name,explicit=false){
 const spot=stationViews[name]
 if(!spot)return
 const [,,,x,y,z]=spot
 faceTarget(name,x,y,z,explicit)
}
function updateFocus(t,dt){
 const desk=work.active()||''
 if(desk!==lastDesk){
  stopMotion();lastDesk=desk
  if(desk)faceDesk(desk,true)
 }
 if(edit||ride||grip||editingControls||document.querySelector('dialog[open]')){cancelFocus();return}
 if(!desk&&stoppedAt!==null&&t-stoppedAt>=180&&!pointer){
  const explicit=autoArrived
  stoppedAt=null;autoArrived=false
  let closest=Infinity,station=null
  for(const [name,[x,z,r]] of Object.entries(stationViews)){
   const d=Math.hypot(player.x-x,player.z-z)
   if(d<r&&d<closest){station=name;closest=d}
  }
  const cargo=heldCargo()
  const bayDist=!cargo&&deliveries[0]?.visible?Math.hypot(player.x-BAY_STAND_X,player.z-BAY_STAND_Z):Infinity
  if(cargo){
   const stands=hit.filter(b=>b.k===cargo.i)
   let rackDist=Infinity,rack=null
   for(const b of stands){
    const d=Math.hypot(player.x-b.x,player.z-b.z)
    if(d<1.85&&d<rackDist){rack=b;rackDist=d}
   }
   if(rack)faceTarget('摊位',rack.x,1.24,rack.z,true)
  }else if(pitchGuide?.rack&&Math.hypot(player.x-pitchGuide.rack.x,player.z-pitchGuide.rack.z)<2.1){
   faceTarget('推销',pitchGuide.rack.x,1.24,pitchGuide.rack.z,true)
  }else if(bayDist<.95&&bayDist<=closest){
   faceTarget('收货区',BAY_X,.78,BAY_Z,explicit)
  }else if(station)faceDesk(station,explicit)
  else if(deliveries[0]?.visible&&Math.hypot(player.x-BAY_X,player.z-BAY_Z)<1.48){
   faceTarget('收货区',BAY_X,.78,BAY_Z,explicit)
  }else{
   const stands=hit.filter(b=>b.k>=0)
   let rackDist=Infinity,rack=null
   for(const b of stands){
    const d=Math.hypot(player.x-b.x,player.z-b.z)
    if(d<1.45&&d<rackDist){rack=b;rackDist=d}
   }
   if(rack)faceTarget('摊位',rack.x,1.24,rack.z,explicit)
  }
 }
 const f=focusMove
 if(!f)return
 f.elapsed+=Math.min(dt,.05)
 const u=Math.min(1,f.elapsed/f.duration),ease=u*u*(3-2*u)
 yaw=f.from+f.turn*ease;pitch=f.level+f.tilt*ease
 if(u===1)focusMove=null
}

function brake(dx,dz){
 if(edit||grip)return false
 const places=heldCargo()?hit.filter(b=>b.k===heldCargo().i).map(b=>[b.x,b.z,1.08]):
 [[.05,-1.98,.28],[2.12,-2.12,.31],[.68,-1.96,.27],[-3.65,-2.03,.29],[3.15,3.32,.35],[BAY_STAND_X,BAY_STAND_Z,deliveries[0].visible?1.05:0]]
 return places.some(([x,z,r])=>Math.hypot(player.x-x,player.z-z)>r&&Math.hypot(player.x+dx-x,player.z+dz-z)<=r)
}

function updateEdit(){
 const picker=document.querySelector('#furniture'),merch=document.querySelector('#merch'),which=picker.value
 picker.innerHTML=fixtures.map((n,i)=>'<option value="'+i+'">'+n+' · 可用 '+(data.shop.owned[i]-draft.filter(a=>Math.max(0,a[0]-2)===i).length)+'</option>').join('')
 picker.value=which||'0'
 if(!merch.options.length)merch.innerHTML=stockOptions()
 if(sel>=0&&product(draft[sel])>=0)merch.value=product(draft[sel])

 rebuild(draft,theme)
 window.showBuilder(draft,sel);buildSpots()
}
function moveItem(v){
 if(!v||sel<0)return
 draft[sel][1]=Math.round(clamp(v.x,-5,5)*2)/2;draft[sel][2]=Math.round(clamp(v.z,-3,4.5+depth)*2)/2
 updateEdit()
}
const hands=[-1,1].map(side=>{
 const h=group(camera),skin='#e0a884'
 h.scale.set(side*.86,.86,.86)
 const sleeve=link(h,sage,[.11,-.145,.24],[.035,-.035,.072],.052)
 h.userData.sleeve=sleeve
 link(h,cream,[.044,-.05,.09],[.029,-.029,.06],.043)
 link(h,gold,[.033,-.034,.067],[.029,-.029,.06],.045)
 oval(h,skin,0,0,.012,.042,.022,.064)
 oval(h,skin,-.04,.001,-.004,.018,.019,.036).rotation.y=.65
 oval(h,skin,-.056,.005,-.026,.012,.012,.022).rotation.y=.46
 for(let i=0;i<4;i++){
 const x=(i-1.5)*.019,z=-[.084,.092,.085,.071][i]
 oval(h,skin,x,0,-.043,.01,.012,.022)
 link(h,skin,[x,0,-.05],[x-.005,.005,z],.009)
 oval(h,skin,x-.005,.004,z,.009,.01,.011)
 link(h,skin,[x-.005,.005,z],[x-.01,-.013,z-.019],.0085)
 oval(h,skin,x-.01,-.013,z-.019,.0085,.0095,.0095)
 oval(h,'#f3c9b2',x-.01,-.007,z-.024,.006,.007,.0035)
 }
 h.rotation.set(-.29,side*.52,-side*.59);batch(h)
 return h
})
// A display copy stays in hand across shelf rebuilds. Only an accepted offer reserves stock.
let sample=null,offering=false,handoff=null,pitchGuide=null,pitchSeek=null
const offerPanel=document.createElement('div')
offerPanel.id='offerPanel';offerPanel.hidden=true
offerPanel.innerHTML='<div class="offerMeta"><b class="offerStep">2 / 2 · 持衣推销</b><span id="offerTitle"></span><small id="offerHint">走近在逛顾客，点击顾客或点下方按钮递出</small></div><div class="offerBtns"><button type="button">递给顾客</button><button type="button" class="offerSeekBtn">带我找顾客</button><button type="button">放回</button></div>'
document.querySelector('.play').append(offerPanel)
const [offerButton,findShopperButton,returnButton]=offerPanel.querySelectorAll('button')
const offerTitleEl=offerPanel.querySelector('#offerTitle')
const offerHintEl=offerPanel.querySelector('#offerHint')
const pitchGuideEl=document.createElement('aside')
pitchGuideEl.id='pitchGuide';pitchGuideEl.hidden=true
pitchGuideEl.setAttribute('aria-label','持衣推销操作指引')
pitchGuideEl.innerHTML='<div class="pgTop"><b>1 / 2 · 持衣推销取样</b><button type="button" data-pg="cancel">取消</button></div>'+
 '<div class="pgTrack"><i style="width:50%"></i></div>'+
 '<div class="pgGesture"><span class="pgSwipeBadge"><i>⬇</i> 按住衣服向下划拉</span><span class="pgOr">或</span><span class="pgTapBadge">👆 轻点衣服</span></div>'+
 '<p class="pgHint" id="pgHint"></p>'+
 '<div class="pgActions"><button type="button" data-pg="aim">正对货架</button><button type="button" class="pgPrimary" data-pg="grab">快捷取一件</button></div>'
document.querySelector('.play').append(pitchGuideEl)
const pgHintEl=pitchGuideEl.querySelector('#pgHint')
const gripDropEl=document.createElement('div')
gripDropEl.id='gripDropZone';gripDropEl.hidden=true
gripDropEl.innerHTML='<span>⬇ 继续按住往下拖到这里松手，拿取样衣去推销</span>'
document.querySelector('.play').append(gripDropEl)
function clearPitchGuide(){
 pitchGuide=null;pitchSeek=null
 pitchGuideEl.hidden=true
}
function rackFrontSpot(a){
 if(!a)return [0,1.2]
 const vertical=a.w<a.d
 let best=null
 for(const dist of [1.08,.92,.78]){
  for(const side of [1,-1]){
   const x=a.x+(vertical?side*dist:0),z=a.z+(vertical?0:side*dist)
   if(!free(x,z))continue
   const path=route(player.x,player.z,x,z),last=path.at(-1)||player
   if(Math.hypot(last.x-x,last.z-z)<.24){
    const score=Math.hypot(x,z-.5)*.22+path.length*.12
    if(!best||score<best[2])best=[x,z,score]
   }
  }
  if(best)break
 }
 return best?best.slice(0,2):actions.rackPlace(a.k)
}
function findRackPiece(sku,rack){
 const inRack=rack?displayItems.find(a=>a.k===sku&&!a.claim&&a.node.visible&&a.slot===rack.i):null
 if(inRack)return inRack
 const freeAny=displayItems.find(a=>a.k===sku&&!a.claim&&a.node.visible)
 if(freeAny)return freeAny
 const visInRack=rack?displayItems.find(a=>a.k===sku&&a.node.visible&&a.slot===rack.i):null
 return visInRack||displayItems.find(a=>a.k===sku&&a.node.visible)||displayItems.find(a=>a.k===sku)||null
}
function guideToNearestShopper(){
 const list=offerCandidates()
 if(!list.length){window.feedback('店内暂无在逛顾客，请稍候新客人进店');return false}
 list.sort((a,b)=>a.av.root.position.distanceTo(player)-b.av.root.position.distanceTo(player))
 const target=list[0],p=target.av.root.position
 const dx=player.x-p.x,dz=player.z-p.z,len=Math.max(.01,Math.hypot(dx,dz))
 let sx=p.x+(dx/len)*1.25,sz=p.z+(dz/len)*1.25
 if(!free(sx,sz)){
  const tries=[[0,1.2],[0,-1.2],[1.2,0],[-1.2,0],[.9,.9],[-.9,.9],[.9,-.9],[-.9,-.9]]
  const ok=tries.find(([ox,oz])=>free(p.x+ox,p.z+oz))
  if(ok){sx=p.x+ok[0];sz=p.z+ok[1]}else{sx=p.x;sz=p.z}
 }
 pitchSeek={target,at:performance.now()}
 actions.goto(sx,sz)
 window.feedback('正在带您走向附近顾客…')
 return true
}
pitchGuideEl.onclick=e=>{
 const act=e.target.closest('button')?.dataset.pg
 if(!act)return
 if(act==='cancel'){clearPitchGuide();stopMotion();return}
 if(act==='aim'&&pitchGuide?.rack){
  faceTarget('推销',pitchGuide.rack.x,1.24,pitchGuide.rack.z,true)
  window.feedback('已将视角对准货架正面')
  return
 }
 if(act==='grab'&&pitchGuide){
  const piece=findRackPiece(pitchGuide.sku,pitchGuide.rack)
  if(!piece){clearPitchGuide();window.feedback('该货架暂无现货，请先补货上架');return}
  takeSample(piece,true)
 }
}
offerButton.onclick=()=>sendOffer(nearbyShopper())
findShopperButton.onclick=()=>guideToNearestShopper()
returnButton.onclick=()=>{if(!offering)dropSample()}
function sampleInfo(a){
 const s=data.shop,fixture=hit[a.slot],ext=a.k<0
 if(!fixture)return null
 if(!ext)return (s.currentFloor??1)===1&&s.shelf[a.k]>0?{i:a.k,ext,slot:a.slot,name:window.itemName(a.k)}:null
 const shape=BD.FIXTURES_60[fixture.fixture-2]?.shape
 const choices=BD.CATALOG_200.filter(it=>s.extShelf?.[it.id]>0&&ShopDisplay.offerMatch(shape,it))
 const item=a.node.parent.userData.goods ? BD.CATALOG_200[a.inspectSku] : choices[a.piece%choices.length]
 return item?{i:item.id,ext,slot:a.slot,name:item.name}:null
}
function disposeSample(m){
 if(!m)return
 m.removeFromParent();clear(m)
}
function dropSample(){
 disposeSample(sample?.model)
 sample=null;pitchSeek=null;offerPanel.hidden=true
}
function sampleContext(){
 return [data.room,data.at,data.shop.day,data.shop.currentFloor,data.activeInvite?.id,data.work?.id].join('/')
}
async function takeSample(a,allowClaimed=false){
 if(sample||offering||!a||heldCargo()||(!allowClaimed&&a.claim)||!displayItems.includes(a))return
 const info=sampleInfo(a)
 if(!info){window.feedback('这件是陈列样品，暂无对应现货');return}
 const ctx=sampleContext(),model=group(camera),copy=a.node.clone(true)
 model.visible=false;copy.visible=true;copy.position.set(0,0,0);copy.rotation.set(0,0,0)
 const bounds=new T.Box3().setFromObject(copy)
 copy.position.sub(bounds.getCenter(new V()));model.add(copy)
 const size=bounds.getSize(new V()),scale=(info.ext?.158:.243)/Math.max(.01,size.x,size.y,size.z)
 model.scale.setScalar(scale)
 offering=true
 try{
  const result=await window.offerCommand({...info,mode:'sample'})
  if(!result?.token||ctx!==sampleContext()||data.shop.closed){disposeSample(model);return}
  clearPitchGuide()
  sample={...info,token:result.token,model,scale,ctx,piece:a.piece,started:performance.now()}
  offerTitleEl.textContent=info.name
  offerPanel.hidden=false
  window.sfx?.play('pickup')
  window.feedback('已拿取「'+info.name+'」！走近在逛顾客点对方，或点「带我找顾客」递出')
 }finally{offering=false}
}
function offerCandidates(){
 const list=[]
 for(const [id,av] of walkers){
  if(!av.root.visible||av.inService||av.cabinZ||data.shop.offers?.[id]||data.shop.ticket?.n===id||['trying','returning'].includes(data.shop.trials[id]?.state))continue
  list.push({id,av})
 }
 for(const o of (data.shop.currentFloor===1?transitShoppers:upperShoppers)){
  if(o.av.seated||!o.av.root.visible||o.phase.startsWith('ride')||o.phase==='leave'||o.phase==='exit'||o.bought)continue
  list.push({id:-1-o.idx,av:o.av,ambient:o})
 }
 return list
}
function closeEnough(av){
 const p=av.root.position
 if(Math.abs(p.x)>5.4||p.z>5+depth||p.z< -3||Math.hypot(player.x-p.x,player.z-p.z)>2.05)return false
 for(let j=1;j<5;j++){
  const x=player.x+(p.x-player.x)*j/5,z=player.z+(p.z-player.z)*j/5
  if(hit.some(h=>Math.abs(x-h.x)<h.w&&Math.abs(z-h.z)<h.d))return false
 }
 return true
}
function nearbyShopper(){
 let best=null,score=Infinity
 for(const c of offerCandidates()){
  if(!closeEnough(c.av))continue
  const p=c.av.root.position.clone();p.y+=1.05;p.project(camera)
  if(p.z<0||p.z>1||Math.abs(p.x)>.92)continue
  const rank=Math.abs(p.x)+c.av.root.position.distanceTo(player)*.12
  if(rank<score){score=rank;best=c}
 }
 return best
}
async function sendOffer(target){
 if(!sample||offering)return
 if(!target||!closeEnough(target.av)){window.feedback('靠近正在选购的顾客，面对面递出');return}
 const current=sample,{id,av,ambient}=target,p=av.root.position
 offering=true
 try{
  const result=await window.offerCommand({mode:'offer',i:current.i,slot:current.slot,ext:current.ext,sample:current.token,target:id,point:[p.x,p.z]})
  if(!result||current!==sample)return
  const accepted=result.accepted
  av.greeting=performance.now()+2400
  av.declined=!accepted
  av.offerLine=accepted?'谢谢，帮我一起结账！':'我再看看，谢谢'
  if(!accepted){window.feedback('顾客婉拒了，可以推荐给另一位');return}
  if(ambient)ambient.bought=true
  if(!current.ext)acceptGarment(av,current.i)
  disposeSample(handoff?.model)
  scene.attach(current.model)
  handoff={av,model:current.model,start:performance.now(),origin:current.model.position.clone(),scale:current.scale}
  sample=null;offerPanel.hidden=true
  window.sfx?.play('story')
  window.feedback('顾客接过了'+current.name+' · ¥'+result.price+' 待结账')
 }finally{offering=false}
}
function isSampleDropReady(y,startY){
 return y>innerHeight*.55||(y-startY)>=Math.min(48,innerHeight*.08)
}
function updatePitchGuide(t){
 const showDrop=!!(grip&&sampleInfo(grip.a)&&!edit&&!work.active())
 gripDropEl.hidden=!showDrop
 if(showDrop){
  const ready=isSampleDropReady(grip.y,grip.startY??grip.y)
  gripDropEl.classList.toggle('ready',ready)
  const info=sampleInfo(grip.a)
  gripDropEl.firstChild.textContent=ready?'✓ 松手！立即拿起「'+(info?.name||'样衣')+'」去推销':'⬇ 向下轻划（或拖至下方）松手，立即拿起样衣去推销'
 }
 if(pitchGuide){
  if(sample||edit||work.active()||heldCargo()||data?.shop?.closed||(data?.shop?.currentFloor??1)!==1||!(data?.shop?.shelf?.[pitchGuide.sku]>0)){
   clearPitchGuide()
  }else{
   const {rack,spot,name}=pitchGuide
   const dist=Math.hypot(player.x-spot[0],player.z-spot[1])
   if(!pitchGuide.arrived&&(dist<.14||!goal.length)){
    pitchGuide.arrived=true
    stopMotion()
    faceTarget('推销',rack.x,1.24,rack.z,true)
    pitchGuide.aimed=true
   }
   pitchGuideEl.hidden=!!document.querySelector('dialog[open]')
   pitchGuideEl.classList.toggle('arrived',!!pitchGuide.arrived)
   const msg=pitchGuide.arrived
    ?'已正对「'+name+'」货架正面！按住衣服向下拖到屏幕下方，或轻点衣服拿样；也可点「快捷取一件」。'
    :'正在自动走向「'+name+'」货架正面并调整视角（约 '+dist.toFixed(1)+'m）…'
   if(pgHintEl.textContent!==msg)pgHintEl.textContent=msg
  }
 }
 if(pitchSeek&&sample){
  const av=pitchSeek.target?.av
  if(!av?.root?.visible||t-pitchSeek.at>12000){pitchSeek=null}
  else{
   const p=av.root.position
   if(!goal.length||Math.hypot(player.x-p.x,player.z-p.z)<1.8){
    stopMotion()
    faceTarget('顾客',p.x,1.32,p.z,true)
    pitchSeek=null
   }
  }
 }
}
function updateOffer(t){
 updatePitchGuide(t)
 if(handoff){
  const {model,av,start,origin,scale}=handoff,u=clamp((t-start)/520,0,1)
  if(!av.root.visible||!av.root.parent||t-start>(av.cart?.offered?1150:4700)||edit||work.active()){
   disposeSample(model);handoff=null
  }else{
   const end=av.root.localToWorld(new V(-.23,av.demoType==='girl'||av.demoType==='boy'?.81:1.09,.38))
   const drop=av.cart?.offered?T.MathUtils.smoothstep(t-start,520,1130):0
   if(drop)end.lerp(av.cart.offered.getWorldPosition(new V()),drop)
   model.position.lerpVectors(origin,end,u);model.position.y+=.15*sin(u*pi)+.08*sin(drop*pi)
   model.scale.setScalar(scale*(1+u*.8)*(1-drop*.85));model.rotation.y=av.root.rotation.y
   av.arms[0].rotation.x=-1.05;av.elbows[0].rotation.x=-.55
  }
 }
 if(!sample)return
 const {model,ctx,slot,piece,started}=sample
 if(ctx!==sampleContext()||edit||work.active()||heldCargo()||data.shop.closed||t-started>295000){dropSample();return}
 if(!offering&&!(sample.ext?data.shop.extShelf[sample.i]:data.shop.shelf[sample.i])){
  dropSample();window.feedback('该款已售罄，请换一件');return
 }
 const source=displayItems.find(o=>o.slot===slot&&o.piece===piece)
 if(source){source.node.visible=false;source.claim=true}
 const hand=hands[1],x=Math.min(.215,camera.aspect*.156)
 const u=clamp((t-started)/300,0,1)
 model.visible=true;model.position.set(x,-.159+.008*sin(t*.005)-.2*(1-u),-.51)
 model.rotation.set(-.1,-.38,.03*sin(t*.004))
 hand.position.set(x+.016,sample.ext?-.187:-.231,-.407);hand.rotation.x=-.68
 const near=nearbyShopper(),cands=offerCandidates()
 offerButton.disabled=offering||!near
 findShopperButton.disabled=offering||!cands.length
 returnButton.disabled=offering
 const hint=near?'顾客就在眼前！点「递给顾客」或直接轻点顾客':cands.length?'用轮盘走近在逛顾客，或点「带我找顾客」自动带路':'店内暂无在逛顾客，可稍候新客人或放回样衣'
 if(offerHintEl.textContent!==hint)offerHintEl.textContent=hint
}

let grip=null,twist=null
const forearm=cyl(camera,sage,0,0,0,.039,1)
const rising=[]
function showStock(i,n){
 const rack=hit.filter(o=>o.k===i).sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z))[0]
 if(!rack)return
 const a=displayItems.filter(a=>a.k===i&&a.node.parent.position.x===rack.x&&a.node.parent.position.z===rack.z)
 for(const m of a.slice(-n)){
 const origin=m.node.parent.worldToLocal(camera.localToWorld(new V(0,-.32,-.53)))
 rising.push({m,origin,scale:m.node.scale.clone(),start:performance.now()+n--*80})
 }
}
function animateStock(t){
 for(let i=rising.length-1;i>=0;i--){
  const r=rising[i],{start,st}=r
  let m=r.m
  if(st&&!displayItems.includes(m)){
   const next=displayItems.find(a=>a.k===m.k&&a.slot===m.slot&&a.piece===m.piece)
   if(next){m=r.m=next;r.scale=m.node.scale.clone()}
  }
 if(!displayItems.includes(m)||m===grip?.a){rising.splice(i,1);continue}
  if(st){
   m.node.visible=t>=start
   if(t<start-310)continue
   if(!r.presented){
    r.presented=true
    mountStaffGarment(st,m.k)
    say(st.av,'逐件上架 '+r.step+'/'+r.total)
   }
   if(t<start)continue
   if(!r.origin){
    r.origin=m.node.parent.worldToLocal(st.holdMount.getWorldPosition(new V()))
    clearStaffGarment(st)
   }
  }
  const origin=r.origin
  const u=clamp((t-start)/440,0,1)
 m.node.position.copy(origin).lerp(m.home,u*(2-u));m.node.position.y+=.21*sin(pi*u)
  m.node.scale.copy(r.scale).multiplyScalar(.36+.64*u)
 if(u===1)rising.splice(i,1)
 }
}
const heldCargo=()=>data?.shop.cargo&&data.shop.cargo.job===(data.work?.id||null)?data.shop.cargo:null
const byRack=i=>hit.some(a=>a.k===i&&Math.hypot(player.x-a.x,player.z-a.z)<1.4)
function garmentAt(allowClaimed=false,e=null){
 let nearest=2.95,match=null
 for(const a of displayItems){
 if(!a.node.visible||(!allowClaimed&&a.claim)||rising.some(r=>r.m===a))continue
 const h=ray.intersectObject(a.node,true)[0]
 if(h&&h.distance<nearest){nearest=h.distance;match=a}
 }
 if(!match&&pitchGuide?.arrived&&e){
  const inZone=e.clientX>innerWidth*.12&&e.clientX<innerWidth*.88&&e.clientY>innerHeight*.22&&e.clientY<innerHeight*.96
  if(inZone)match=findRackPiece(pitchGuide.sku,pitchGuide.rack)
 }
 return match
}
function lift(a,e){
 // Keep a separate drape buffer for the moving sample only.
 const obj=a.node,parts=[]
 obj.traverse(m=>{
 if(m.userData.hem)m.visible=false
 if(!m.isMesh||m.isInstancedMesh||!m.geometry.index||m.geometry.attributes.position.count%73)return
 const base=m.geometry
 m.geometry=base.clone();parts.push({m,base})
 })
 // Normalize handheld world scale so 0.18-scale tower/cabinet models NEVER explode to fill the screen!
 obj.updateWorldMatrix(true,true)
 const bBox=new T.Box3().setFromObject(obj),bSz=bBox.getSize(new V())
 const curMax=Math.max(0.08,bSz.x,bSz.y,bSz.z)
 const baseS=(a.homeScale?.x||obj.scale.x||1)
 const heldScale=a.k<0?clamp(baseS*(0.30/curMax),0.06,0.72):clamp(baseS*0.49,0.08,0.55)
 grip={a,obj,parts,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,angle:0,swing:0,v:0,heldScale}
 goal=[]
 window.sfx?.play('pickup')
 window.feedback?.(sampleInfo(a)?'拖至屏幕下方拿在手上 · 可走近顾客推荐':'端详中 · 松手自动归回展架')
}
function putDown(e){
 if(!grip)return
 const {obj,parts,a,angle}=grip
 obj.traverse(m=>{if(m.userData.hem)m.visible=true})
 for(const {m,base} of parts){m.geometry.dispose();m.geometry=base}
 grip=twist=null
 const v=e&&cast(e),h=e&&hit[hitItem()]
 if(a.homeScale)obj.scale.copy(a.homeScale);else obj.scale.setScalar(1)
 if(a.homeRot)obj.rotation.copy(a.homeRot);else obj.rotation.set(0,-.61,0)
 obj.position.copy(a.home)
 if(!v||a.k<0)return
 const near=h&&Math.hypot(h.x-player.x,h.z-player.z)<2.6
 if(near&&h.k>=0&&h.k===a.k){
  const q=ray.ray.intersectPlane(new T.Plane(new V(0,1,0),-1.35),new V())
  if(q&&Math.hypot(q.x-h.x,q.z-h.z)<1.3){
   q.y=1.53
   if(h.w>.5){q.z=h.z;q.x=clamp(q.x,h.x-.82,h.x+.82)}
   else {q.x=h.x;q.z=clamp(q.z,h.z-.82,h.z+.82)}
   obj.position.copy(obj.parent.worldToLocal(q))
   obj.rotation.y+=angle
  }
 }
 // Always return cleanly to shelf home when released outside its rack (never drop items onto the boutique floor!)
}
function updateHands(t,dt,held){
 forearm.visible=!!grip
 hands[1].userData.sleeve.visible=!grip
 hands[1].scale.setScalar(grip?.68:.86)
 const sx=Math.min(.244,camera.aspect*.21)
 const showHands=!!(grip||sample)
 for(const [n,h] of hands.entries()){
 h.visible=showHands&&!held&&!(n&&work.grip())
 h.rotation.set(-.29,(n?1:-1)*.52,(n?-1:1)*.59)
 h.position.set((n?1:-1)*sx,-.308-.015*n,-.438)
 h.position.multiplyScalar(Math.tan(camera.fov*pi/360)/.727);h.position.z=-.438
 }
 if(!grip)return
 const {obj,parts,angle,x,y,a}=grip
 const q=new V(x/innerWidth*2-1,1-y/innerHeight*2,.5).unproject(camera)
 camera.worldToLocal(q);q.multiplyScalar(-.98/q.z)
 q.y=clamp(q.y+.18,-.21,.34)
 q.multiplyScalar(.49)
 obj.scale.setScalar(grip.heldScale??(a.k<0?.35:.49))
 hands[1].rotation.set(-.52,.58,-.69)
 hands[1].position.copy(q).add(new V(.049,.061,.056))
 hands[1].updateMatrix()
 const start=new V(.03,-.03,.062).applyMatrix4(hands[1].matrix),end=new V(.47,-.39,-.24)
 forearm.position.copy(start).lerp(end,.5);forearm.scale.y=start.distanceTo(end)
 forearm.quaternion.setFromUnitVectors(new V(0,1,0),end.sub(start).normalize())
 obj.position.copy(obj.parent.worldToLocal(camera.localToWorld(q)))
 obj.quaternion.copy(obj.parent.getWorldQuaternion(new T.Quaternion()).invert()).multiply(new T.Quaternion().setFromAxisAngle(new V(0,1,0),angle-yaw))
 for(let left=dt;left>0;left-=.012){
 const d=Math.min(.012,left)
 grip.v-=d*(39*grip.swing+4.9*grip.v)
 grip.swing=clamp(grip.swing+d*grip.v,-.26,.26)
 }
 obj.rotateZ(grip.swing*.38)
 for(const {m,base} of parts){
 const src=base.attributes.position,out=m.geometry.attributes.position
 for(let i=0;i<src.count;i++){
 const w=Math.max(0,-src.getY(i)),s=grip.swing*w*w
 out.setXYZ(i,src.getX(i)+s,src.getY(i)+s*s*.5,src.getZ(i)+s*.21*sin(w*8+t*.009))
 }
 out.needsUpdate=true
 }
}
function roll(angle){if(grip){grip.angle+=angle;grip.v+=angle*.65}}
addEventListener('wheel',e=>{
 if(grip&&!document.querySelector('dialog[open]')){e.preventDefault();roll(Math.sign(e.deltaY)*.22)}
 else if(e.target===canvas&&!e.ctrlKey&&!edit&&!editingControls&&!work.active()&&data){
  e.preventDefault()
  setZoom(camera.zoom*Math.exp(-e.deltaY*.001))
 }
},{passive:false})
let shopZoom=1,portraitZoomTarget=1
function setZoom(value){
 shopZoom=camera.zoom=Math.max(.7,Math.min(1.3,value))
 camera.updateProjectionMatrix()
}
const multiTouch=new Map()
function span(){
 const [a,b]=multiTouch.values()
 return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
}
canvas.onpointerdown=e=>{
 if(watching){watchEmployee(null);return}
 if(!grip&&e.pointerType==='touch'&&(multiTouch.size||pointer&&pointer.id!==e.pointerId)){
  canvas.setPointerCapture(e.pointerId)
  if(pointer)multiTouch.set(pointer.id,pointer)
  multiTouch.set(e.pointerId,{x:e.clientX,y:e.clientY});pointer=null;return
 }
 if(grip&&pointer&&e.pointerId!==pointer.id){
 canvas.setPointerCapture(e.pointerId)
 twist={id:e.pointerId,start:grip.angle,a:Math.atan2(e.clientY-grip.y,e.clientX-grip.x)};return
 }
 if(work.active()){
  if(focusMove){pointer=null;return}
  if(work.active()==='扩建'){
   if(work.down(e))return
   canvas.setPointerCapture(e.pointerId)
   pointer={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,id:e.pointerId,drag:false,expandOrbit:true}
   return
  }
  work.down(e);return
 }
 if(editingControls||!data||pointer||multiTouch.size)return
 canvas.setPointerCapture(e.pointerId)
 let v=cast(e),i=hitItem()
 pointer={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,id:e.pointerId,drag:false,i}
 if(!edit&&!work.active()&&!heldCargo()&&!data.shop.closed){
 if(Math.hypot(player.x-BAY_X,player.z-BAY_Z)<1.55){
 pointer.crate=deliveries.find(m=>m.visible&&ray.intersectObject(m,true).length)?.userData.sku
 }
 if(!sample&&!offering)pointer.garment=garmentAt(!!pitchGuide?.arrived,e)
 }
 if(!edit&&heldCargo()&&byRack(heldCargo().i)&&e.clientY>innerHeight*.52)pointer.stockY=e.clientY
 if(edit&&i>=0){sel=i;updateEdit()}
}
const hoverBox=document.querySelector('#propHover')
const hoverLabels={audio:'音乐与音效',剧情:'剧情回顾',电脑:'🖥 店务电脑 · 选款订货与批发商',定价:'🏷 价签架 · 调整商品吊牌',联机:'🤝 好友邀请电话 · 仅限好友协作',经营:'📒 经营账本 · 五账库存与移速升级',日报:'🧾 小票机 · 营业日报对账',高峰:'🔔 高峰铃 · 摇铃迎客',商城:'🛍 招商图册 · 设施与工坊',edit:'🔨 装修箱 · 货架摆放与布局',分店:'🗺 全局分店地图 · 托管/调拨/开分店',推销:'📣 推销架 · 持衣推销宣传',poster:'🖼 店外海报 · 吸引客流',宣传:'📢 街头喇叭 · 新品推广',扩建:'📐 扩建图纸 · 扩建规模与8层楼',ambiance:'💡 光影氛围调节',时间:'🕰 门外营业牌 · 营业时间设置',floors:'🛗 8层扩建 · B1活动层与7风格楼层',staff:'👥 员工管理 · 排班与原店托管',commissions:'📜 经营任务委托',fashion_show:'✨ B1 地下层活动 · 走秀/发布会/名人宣传',service_desk:'🛎 服务台 · 礼宾接待与安抚排队'}
function updateHover(e){
 if(!hoverBox)return
 if(e.pointerType==='touch'||edit||work.active()||pointer||editingControls||document.querySelector('dialog[open]')||!data){hoverBox.hidden=true;canvas.style.cursor='';return}
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
 let tip=''
 const tag=ray.intersectObjects(allPriceTags,false)[0]
 if(tag&&tag.distance<4.5)tip='🏷 点击调价 · '+window.itemName(tag.object.userData.sku)
 if(!tip){
 const dev=objectAt(e)
 if(dev&&hoverLabels[dev])tip=hoverLabels[dev]
 }
 if(!tip&&baySign.visible&&ray.intersectObject(baySign,true).length)tip='📦 收货区 · 点击扛箱上架'
 if(!tip&&deliveries.some(m=>m.visible&&ray.intersectObject(m,true).length))tip='📦 待上架纸箱 · 走近点击搬运'
 if(!tip){
 const staffMeshList=[...staffAvatars.values()].filter(st=>st.av.root.visible).map(st=>st.av.root)
 const stHit=staffMeshList.length?ray.intersectObjects(staffMeshList,true)[0]:null
 if(stHit&&stHit.distance<5.2){
  let rootObj=stHit.object;while(rootObj.parent&&rootObj.parent!==scene)rootObj=rootObj.parent
  const stFound=[...staffAvatars.values()].find(st=>st.av.root===rootObj)
  if(stFound)tip=stFound.name+' · '+stFound.roleName
 }
 }
 if(!tip){
 const pickHover=garmentAt()
 if(pickHover?.label)tip='✋ 拖动拿起端详 · '+pickHover.label
 }
 if(!tip){
 const idx=hitItem()
 if(idx>=0){
  const fk=hit[idx].fixture,fx=fk>=13?BD?.FIXTURES_60?.[fk-2]:null
  if(fk===4||fk===5)tip=fk===4?'邀请顾客赏花':'邀请顾客坐下休息'
  else if(fk===8)tip='自助收银机 · 点击查看机位状态'
  else if(fk===9)tip='🎁 花间扭蛋机 · 点击抽取幸运奖励'
  else if(fk===10)tip='🪞 艺术落地镜 · 提升试穿舒适度与耐心'
  else if(fk===11)tip='📷 打卡花墙 · 点击拍照留念吸引客流'
  else if(fk===12)tip='🛎 服务台茶歇 · 礼宾接待与安抚排队'
  else if(fx){
   if(fx.shape==='warehouse_rack')tip='📦 '+fx.name+' · 拖动搬起货箱/布卷 · 点击管理仓库库存'
   else if(fx.shape==='jewelry_case'||fx.shape==='glass_case')tip='💎 '+fx.name+' · 拖动拿起首饰端详 · 点击开启专柜管理'
   else if(fx.shape==='bag_rack'||fx.shape==='step_stand')tip='👜 '+fx.name+' · 拖动拿起包袋端详 · 点击管理箱包'
   else if(fx.shape==='shoe_rack')tip='👟 '+fx.name+' · 拖动拿起鞋履端详 · 点击管理鞋履'
   else if(fx.shape==='tower')tip='🧣 '+fx.name+' · 拖动拿起配饰端详 · 点击管理配饰'
   else if(fx.shape==='clearance_bin')tip='🔥 '+fx.name+' · 点击进入特惠清仓'
   else if(fx.shape==='garment_cart')tip='🛒 '+fx.name+' · 拖动拿起成衣 · 点击快速补货理货'
   else tip='🛍 '+fx.name+' · 拖动拾取商品端详 · 点击查看专柜'
  }
 }
 }
 if(tip){
 hoverBox.hidden=false;hoverBox.textContent=tip.split(' · ')[0]
 hoverBox.style.left=Math.min(innerWidth-120,Math.max(120,e.clientX))+'px'
 hoverBox.style.top=Math.max(58,e.clientY-24)+'px'
 canvas.style.cursor='pointer'
 }else{hoverBox.hidden=true;canvas.style.cursor=''}
}
canvas.onpointermove=e=>{
 if(multiTouch.has(e.pointerId)){
  const zoomable=multiTouch.size===2&&!edit&&!editingControls&&!work.active()
  const old=zoomable?span():1
  multiTouch.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if(zoomable)setZoom(camera.zoom*span()/old)
  return
 }
 if(twist?.id===e.pointerId){grip.angle=twist.start+Math.atan2(e.clientY-grip.y,e.clientX-grip.x)-twist.a;return}
 if(work.active()&&!pointer)return work.move(e)
 if(!pointer){updateHover(e);return}
 if(pointer.id!==e.pointerId)return
 if(hoverBox)hoverBox.hidden=true
 let dx=e.clientX-pointer.x,dy=e.clientY-pointer.y
 if(!pointer.drag&&Math.hypot(e.clientX-pointer.startX,e.clientY-pointer.startY)<(e.pointerType==="touch"?12:7))return
 if(!pointer.drag&&pointer.garment&&displayItems.includes(pointer.garment)){
  lift(pointer.garment,e)
  grip.startX=pointer.startX;grip.startY=pointer.startY
 }
 pointer.drag=true;pointer.x=e.clientX;pointer.y=e.clientY
 if(pointer.expandOrbit){expandOrbit=clamp(expandOrbit-dx*.0052,-.95,.95);return}
 if(grip){grip.x=e.clientX;grip.y=e.clientY;grip.v=clamp(grip.v-dx*.019,-2,2);return}
 if(pointer.stockY&&pointer.stockY>e.clientY+3)return
 if(edit&&pointer.i>=0){moveItem(cast(e));return}
 // Ch1/Ch3 PRD: Single wheel moves; swiping/dragging screen adjusts camera yaw & pitch (no click-to-move)
 cancelFocus();yaw+=dx*.0036;pitch=clamp(pitch-dy*.0031,-1.15,1.05)
}
canvas.onpointercancel=e=>{if(multiTouch.delete(e.pointerId))return;if(work.active())work.up(e);putDown();pointer=null}
canvas.onpointerup=e=>{
 if(multiTouch.delete(e.pointerId))return
 if(twist?.id===e.pointerId){twist=null;return}
 if(work.active()&&!pointer)return work.up(e)
 if(!pointer||pointer.id!==e.pointerId)return
 let {drag,i,crate,stockY,garment:picked}=pointer;pointer=null
 if(grip){
  const piece=grip.a,startY=grip.startY??pointer?.startY??e.clientY
  if(sampleInfo(piece)&&isSampleDropReady(e.clientY,startY)){putDown();takeSample(piece,!!pitchGuide);return}
  return putDown(e)
 }
 if(work.active())return
 if(stockY-e.clientY>Math.min(61,innerHeight*.12))return window.stockUp('swipe')
 if(!drag&&crate>=0){
  if((data?.shop?.currentFloor??1)!==1)return window.station('补货')
  return window.takeBox(crate)
 }
 if(drag)return
 let v=cast(e)
 if(edit){if(i<0)moveItem(v);return}
 // Pick the closest person only if a fixture or counter device is not in front.
 let blocker=ray.intersectObjects(furnishings.filter(o=>o.visible),true)[0]?.distance??Infinity
 if(i>=0&&hit[i]){
  const a=hit[i],v=ray.ray.intersectBox(new T.Box3(new V(a.x-a.w,0,a.z-a.d),new V(a.x+a.w,a.h,a.z+a.d)),new V())
  if(v)blocker=Math.min(blocker,v.distanceTo(camera.position))
 }
 const staffRoots=[...staffAvatars.values()].filter(st=>st.av.root.visible).map(st=>st.av.root)
 const staffClick=staffRoots.length?ray.intersectObjects(staffRoots,true)[0]:null
 const people=[...walkers.values(),...transitShoppers.map(o=>o.av),...upperShoppers.map(o=>o.av)]
 const npcHit=ray.intersectObjects(people.filter(w=>w.root.visible).map(w=>w.root),true)[0]
 if(staffClick&&staffClick.distance<Math.min(blocker,npcHit?.distance??Infinity)&&!heldCargo()){
  let rootObj=staffClick.object;while(rootObj.parent&&rootObj.parent!==scene)rootObj=rootObj.parent
  const stFound=[...staffAvatars.values()].find(st=>st.av.root===rootObj)
  if(stFound){
   if(stFound.role==='cashier'){window.station('收银');return}
   if(stFound.role==='tailor'){window.station('裁剪');return}
   if(stFound.visit){window.feedback('正在接待顾客 · '+stFound.visit.kind);return}
   if(stFound.role!=='stylist'){
    const h=visitTargets().find(a=>a.role===stFound.role)
    if(h)requestVisit(h)
    else window.feedback(stFound.roleName+'正在值守')
    return
   }
   if(triggerStaffPitch(stFound)){
    window.sfx?.play('promo')
    window.feedback('👔 已安排「'+stFound.name+'」去货架取衣，走向顾客持衣推销！')
   }else{
    window.feedback('👔 「'+stFound.name+'」正在岗值守（待有顾客进店后将自动持衣推销）')
   }
   return
  }
 }
 // Click NPC customer/staff to interact directly!
 if(npcHit&&npcHit.distance<blocker&&!heldCargo()){
  let obj=npcHit.object
  while(obj.parent&&obj.parent!==scene)obj=obj.parent
  const guest=people.find(a=>a.root===obj)
  if(sample)return sendOffer(offerCandidates().find(c=>c.av===guest))
  if(guest?.waiting&&guest===walkers.get(data.guest.n)){window.station('收银');return}
  if(guest){guest.greeting=performance.now()+2400;window.feedback('欢迎光临！')}

  return
 }
 const tag=ray.intersectObjects(allPriceTags,false)[0]
 if(picked&&!sample&&!heldCargo()&&(!tag||tag.distance>1.85)){
  if(sampleInfo(picked))return takeSample(picked,!!pitchGuide)
  // Direct tap on any display bag/shoe/scarf/hat/jewelry opens its 360° HD single-item inspect studio!
  if(window.__fleurInspectItem)return window.__fleurInspectItem(picked)
 }
 if(tag&&!heldCargo()){
 if(tag.distance<=1.85)return window.editLabel(tag.object.userData.sku)
 window.feedback('请用移动轮盘走近价签后再点击调价')
 return
 }
 if(!heldCargo()&&i<0){
 const device=objectAt(e)
 if(device){if(device==='service_desk')requestVisit({i:-1});return window.prop(device)}
 if((data.shop.currentFloor??1)===1&&ray.intersectObjects(curtains.flat(),true).length)return window.station('整理')
 if(work.cartHit())return window.station('整理')
 }
 if(!heldCargo()&&work.studioHit()&&hitItem()<0)return window.station('设计')
 if(!heldCargo()&&baySign.visible&&ray.intersectObject(baySign,true).length)return window.station('补货')
 if(!heldCargo()&&(data?.shop?.floors||1)>1){
  const th=ray.intersectObject(structure,true)[0]
  if(th){
   let o=th.object;while(o&&!o.userData.walkTransit)o=o.parent
   if(o?.userData.walkTransit==='esc'||o?.userData.walkTransit==='elv'){window.prop('floors');return}
  }
 }
 if(player.z>5.17+depth&&ray.intersectObject(noticeBoard,true).length){window.storeHours();return}
 if(i>=0&&!heldCargo()&&hit[i].fixture!==8){
  requestVisit(hit[i])
  if([4,5,10].includes(hit[i].fixture))return
 }
 if(i>=0&&hit[i].fixture===8&&!heldCargo()){window.station('self_checkout');return}
 if(i>=0&&hit[i].fixture===9&&!heldCargo()){window.prop('gacha');return}
 if(i>=0&&hit[i].fixture===11&&!heldCargo()){window.prop('photo');return}
 if(i>=0&&hit[i].fixture===12&&!heldCargo()){window.prop('serve_tea');return}
 if(i>=0&&!heldCargo()&&hit[i].fixture>=13){
  const dist=Math.hypot(player.x-hit[i].x,player.z-hit[i].z)
  if(dist>2.65){window.feedback('请使用移动轮盘走近该货架/专柜后再互动（还差 '+(dist-2.2).toFixed(1)+'m）');return}
  window.inspectFixture?.(hit[i].fixture,hit[i].k)
  return
 }
 if(i>=0&&hit[i].k>=0){
 if(heldCargo())window.station('补货',hit[i].k)
 else{
  const dist=Math.hypot(player.x-hit[i].x,player.z-hit[i].z)
  if(dist>2.65){window.feedback('请使用移动轮盘走近该货架后再互动或补货（还差 '+(dist-2.2).toFixed(1)+'m）');return}
  window.inspectFixture?.(hit[i].fixture,hit[i].k)
 }
 return
 }
 let back=ray.ray.intersectPlane(new T.Plane(new V(0,0,1),3),new V())
 if(back&&back.y>=0&&back.y<1.8&&player.z<4.8+depth){
 if(Math.abs(back.x)<1.7)return window.station('收银')
 if(back.x< -2.45&&back.x> -5.25)return window.station('裁剪')
 }
 // V2.0 PRD: Click-to-move on floor is strictly disabled! Movement uses wheel only.
}
addEventListener('keydown',e=>{
 if(watching){watchEmployee(null);return}
 if(editingControls||document.querySelector('dialog[open]')||work.active())return
 if(grip&&['KeyQ','KeyR'].includes(e.code)){roll(e.code==='KeyQ'?-.22:.22);return}
 if(e.code=='KeyR'&&edit&&!e.repeat)actions.rotate()
 if(e.code=='KeyE'&&!edit&&!e.repeat)window.station('E')
 keys.add(e.code)
})
addEventListener('keyup',e=>keys.delete(e.code))
function clearStoreInput(){
 if(stickPointer!==null)pad.onpointercancel({pointerId:stickPointer})
 keys.clear();putDown();pointer=null;multiTouch.clear();stopMotion()
}
addEventListener('blur',clearStoreInput)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)clearStoreInput()
 last=performance.now()
 adaptFrames=adaptSum=0
 frameTimes.length=0
 resetStoreSample()
})
let pad=document.querySelector('#pad')
let stickPointer=null
pad.onpointerdown=e=>{
 if(stickPointer!==null)return
 stickPointer=e.pointerId;pad.setPointerCapture(e.pointerId);pad.onpointermove(e)
}
pad.onpointermove=e=>{
 if(e.pointerId!==stickPointer||!pad.hasPointerCapture(e.pointerId))return
 const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2
 const dist=Math.hypot(x,z),reach=r.width*.318,dead=reach*.16,amount=clamp((dist-dead)/(reach-dead),0,1)
 stick.x=x/Math.max(1,dist)*amount;stick.z=z/Math.max(1,dist)*amount
 pad.firstChild.style.transform='translate('+stick.x*reach+'px,'+stick.z*reach+'px)'
 pad.style.setProperty('--heading',Math.atan2(z,x)+'rad')
 pad.classList.toggle('moving',amount>0)
}
pad.onlostpointercapture=pad.onpointerup=pad.onpointercancel=e=>{
 if(e.pointerId!==stickPointer)return
 stickPointer=null;stick.x=stick.z=0;pad.firstChild.style.transform='';pad.classList.remove('moving')}
let last=performance.now(),rackNear=false
scene.add(camera)
const load=group(camera,0,-.47,-.94),crate=parcel(load)
for(let a of [-1,1]){
 link(load,sage,[a*.32,-.28,.62],[a*.35,-.08,.13],.075)
 oval(load,'#dfa881',a*.348,-.05,.097,.052,.071,.108)
 for(let n=0;n<4;n++)oval(load,'#dfa881',a*.348,.007-n*.032,.189,.022,.018,.065)
 oval(load,'#e5ad86',a*.337,.032,.107,.041,.032,.067)
}
const beacon=group(scene)
cyl(beacon,gold,0,.028,0,.26,.033)
cyl(beacon,cream,0,.052,0,.15,.021)

const particles=[],staffAvatars=new Map()
// Retractable 3D Fashion Runway with velvet ropes, sweeping volumetric spotlights, camera flashes & 3 graceful models
const runwayGroup=group(scene);runwayGroup.visible=false
const runwayStage=group(runwayGroup)
box(runwayStage,'#8b2438',0,.018,0,1.52,.028,5.8)
box(runwayStage,gold,0,.022,0,1.62,.02,5.92)
const runwayLedMat=new T.MeshBasicMaterial({color:'#ffe49e',transparent:true,opacity:.85})
for(const sx of [-.78,.78])box(runwayStage,runwayLedMat,sx,.036,0,.028,.014,5.75)
for(let n=-2;n<=2;n++)for(const s of [-.86,.86]){
 cyl(runwayStage,gold,s,.36,n*1.35,.024,.72)
 oval(runwayStage,gold,s,.74,n*1.35,.045,.045,.045)
 if(n<2)link(runwayStage,'#9e253b',[s,.58,n*1.35],[s,.58,(n+1)*1.35],.018)
}
// Overhead volumetric stage spotlight cones (additive glow following models!)
const runwayBeams=[]
const beamGeo=new T.ConeGeometry(1.18,3.6,24,1,true)
const beamCols=['#ffe9b3','#ffc8d8','#d6f0ff','#ffe3a1']
for(let i=0;i<4;i++){
 const bmMat=new T.MeshBasicMaterial({color:beamCols[i],transparent:true,opacity:.14,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
 const pivot=group(runwayGroup,(i%2?1:-1)*1.35,3.55,i<2?-1.1:1.3)
 const cone=new T.Mesh(beamGeo,bmMat)
 cone.position.y=-1.8
 pivot.add(cone)
 runwayBeams.push({pivot,mat:bmMat,baseX:(i%2?1:-1)*1.35,baseZ:i<2?-1.1:1.3})
}
// Camera flash halos along both sides of the front pose mark
const runwayFlashes=[]
for(let i=0;i<6;i++){
 const fMat=new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending})
 const fm=new T.Mesh(ball,fMat)
 fm.scale.setScalar(.24)
 fm.position.set((i%2?1:-1)*(1.22+(i%3)*.12),1.35+(i%2)*.18,1.55+Math.floor(i/2)*.55)
 runwayGroup.add(fm)
 runwayFlashes.push({mesh:fm,mat:fMat,life:0})
}
const runwayModels=[]
// Dress runway models in clean couture pieces (lazy-created on first B1 / fashion show visit to save 1F boot cost!)
const runwayOutfits=[
 [3,'#c8526a',{sleeve:1,trim:2}],
 [4,'#2b3e52',{sleeve:2,trim:1}],
 [5,'#2a6a61',{sleeve:2,trim:2}]
]
function ensureRunwayModels(){
 if(runwayModels.length)return
 const specs=[[11,'✨ 高定女模','woman'],[13,'✨ 绅士男模','man'],[14,'✨ 霓裳主秀','woman']]
 specs.forEach(([id,title,type],i)=>{
  const m=person(id,title,type)
  if(m.isGLB){
   const hideNames=new Set(['Body','Skirt','Belt','Buckle','BlouseCollar','ShirtV','Tie','Sleeve_L','Sleeve_R','Shoulder_L','Shoulder_R'])
   m.torso.traverse(ch=>{if(hideNames.has(ch.name)||ch.name.startsWith('Btn_'))ch.visible=false})
  }else if(!m.isSkinned){
   const keep=new Set([m.head,...m.arms])
   m.torso.children.forEach(ch=>{if(!keep.has(ch)&&!(ch.isMesh&&ch.position.y>1.4))ch.visible=false})
   m.sleeves.forEach(s=>{s.visible=false})
  }
  if(m.skirt)m.skirt.visible=false
  if(!m.isSkinned){
   const [kind,col,spec]=runwayOutfits[i]
   const couture=garment(m.torso,kind,col,m.demoType==='man'?1.44:1.36,spec,true)
   couture.scale.setScalar(m.demoType==='man'?1.06:1.02)
  }
  m.root.scale.multiplyScalar(1.04)
  runwayGroup.add(m.root)
  m.root.position.set(0,0,-2.4)
  m.posedCycle=-1
  runwayModels.push(m)
 })
 upgradeReadyCB?.()
}
let runwayRoll=0,wasShowLive=false,lastCheerAt=0,lastFlashAt=0
// 10 lively 3D street pedestrians strolling along Spring Street sidewalks (past 便利店, 人靠衣装, 面包房 & opposite shops)
const streetWalkers=Array.from({length:10},(_,i)=>{
 const av=person(30+i)
 const lane=i<6?(6.05+(i%3)*.34):(10.25+(i%2)*.35)
 const dir=i%2?1:-1,x=-13+i*2.9,spd=1.15+(i%4)*.18
 av.bag.visible=i%3===0
 av.root.position.set(x,0,lane)
 av.root.rotation.y=dir>0?pi/2:-pi/2
 farStreet.add(av.root)
 return {av,lane,dir,spd,x}
})
// 2 vintage pastel street cars cruising gently along Spring Street boulevard
function makeCar(color){
 const c=group(farStreet)
 box(c,color,0,.44,0,2.35,.52,1.12)
 box(c,cream,-.12,.86,0,1.35,.42,1.02)
 box(c,'#bde3ec',-.12,.86,0,1.25,.34,1.05)
 for(const wx of [-.75,.75])for(const wz of [-.54,.54])cyl(c,ink,wx,.22,wz,.22,.16).rotation.x=pi/2
 for(const hz of [-.36,.36]){oval(c,lamp,1.18,.46,hz,.06,.1,.1);oval(c,'#e04a3f',-1.18,.46,hz,.05,.09,.1)}
 return c
}
const streetCars=[
 {mesh:makeCar('#7cb5a8'),z:8.15,dir:1,x:-12,spd:3.1},
 {mesh:makeCar('#e3a28c'),z:9.25,dir:-1,x:11,spd:2.7}
]
streetCars.forEach(c=>{c.mesh.position.set(c.x,0,c.z);c.mesh.rotation.y=c.dir>0?0:pi})
// Real waypoint-driven upper-floor shoppers (enter from escalator/elevator, browse racks, pause, leave)
function hasRealMerchandise(b){
 if(!b)return false
 const fl=data?.shop?.currentFloor??1
 if(fl===1&&b.k>=0)return (data?.shop?.shelf?.[b.k]??0)>0&&(b.displayedCount??0)>0
 return (b.displayedCount??0)>0
}
function pickBrowseSpot(seed){
 const stocked=hit.filter(b=>hasRealMerchandise(b))
 const stands=stocked.length?stocked:hit.filter(b=>[4,5,10,11,12].includes(b.fixture))
 if(stands.length){
  const b=stands[Math.abs(seed)%stands.length]
  for(const [ox,oz,ang] of [[.85,0,-pi/2],[-.85,0,pi/2],[0,.85,pi],[0,-.85,0]]){
   if(free(b.x+ox,b.z+oz))return [b.x+ox,b.z+oz,ang]
  }
 }
 const fallback=[[-1.5,1,pi/2],[1.5,1,-pi/2],[-1.5,-1,pi/2],[1.5,-1,-pi/2],[0,2.2,pi]]
 const f=fallback[Math.abs(seed)%fallback.length]
 return free(f[0],f[1])?f:[0,1.2,pi]
}
function pickRestockRack(seed){
 const fl=data?.shop?.currentFloor??1
 const s=data?.shop
 if(!s||fl!==1)return null
 const before=ShopDisplay.allocation(layout,s.shelf)
 const racks=hit.filter(h=>{
  if(h.k<0||!s.stock[h.k]||!ShopDisplay.capacity(h.fixture))return false
  const next=s.shelf.slice()
  next[h.k]++
  return ShopDisplay.allocation(layout,next)[h.i]>before[h.i]
 }).sort((a,b)=>before[a.i]-before[b.i])
 for(const h of racks){
  for(const [ox,oz] of [[0,h.d+.49],[0,-h.d-.49],[h.w+.49,0],[-h.w-.49,0]]){
   if(free(h.x+ox,h.z+oz))return {x:h.x+ox,z:h.z+oz,aim:Math.atan2(-ox,-oz),sku:h.k,rx:h.x,rz:h.z,fixture:h.fixture,slot:h.i}
  }
 }
 return null
}
let upperShopperZone=''
function zoneDemographics(zone){
 if(zone==='men')return ['man','man','man','woman']
 if(zone==='kids')return ['boy','girl','woman','man']
 if(zone==='jewelry'||zone==='accessories')return ['woman','man','woman','man']
 return ['woman','man','boy','girl']
}
const upperShoppers=[]
function ensureUpperShoppers(zone){
 if(upperShoppers.length)return
 const kinds=zoneDemographics(zone)
 for(let i=0;i<4;i++){
  const av=person(42+i,null,kinds[i%kinds.length]);av.root.visible=false;av.bag.visible=i%2===0
  upperShoppers.push({av,phase:'wait',timer:i*1.6,path:[],aim:pi,idx:i,stops:0})
 }
 upperShopperZone=zone||''
 upgradeReadyCB?.()
}
function syncUpperDemographics(zone){
 if(!zone)return
 ensureUpperShoppers(zone)
 if(zone===upperShopperZone)return
 upperShopperZone=zone
 const kinds=zoneDemographics(zone)
 upperShoppers.forEach((us,i)=>{
  const nextType=kinds[i%kinds.length]
  if(us.av.demoType===nextType)return
  const vis=us.av.root.visible,pos=us.av.root.position.clone(),rot=us.av.root.rotation.y
  scene.remove(us.av.root);clear(us.av.root)
  us.av=person(42+i*3+(zone.charCodeAt(0)%5),null,nextType)
  us.av.root.position.copy(pos);us.av.root.rotation.y=rot;us.av.root.visible=vis
  us.av.bag.visible=i%2===0
 })
}
// Real 1F ambient entry/exit & vertical transit shoppers (enter from street, browse, ride escalator/elevator up or down, exit with bag)
const transitShoppers=Array.from({length:4},(_,i)=>{
 const av=person(60+i);av.root.visible=false
 return {av,idx:i,dir:i%2===0?'up':'down',mode:i<2?'escalator':'elevator',phase:'idle',timer:i*2.2,path:[],aim:0,rideT:0}
})
let velX=0,velZ=0,floorGlide=0,prevFloor=1,ride=null,rideCooldown=0
function staffHome(role,idx){
 if(role==='cashier')return [-.45,-4.28,0]
 if(role==='tailor')return [-3.35,-2.35,pi]
 if(role==='promoter'&&data?.shop?.currentFloor===1)return [1.55,-2.25,0]
 if(role==='barista')return [2.15,-2.15,0]
 return pickBrowseSpot(idx+3)
}
const PITCH_LINES=[
 '这款「{name}」很衬您的气质！',
 '新到「{name}」，面料很舒适~',
 '为您推荐「{name}」，欢迎试穿！',
 '这件「{name}」今天超受欢迎！'
]
const staffPitchReact=new Map() // guestId -> {x,z,until}
function pickPitchRack(seed,preferredSku=-1){
 const racks=hit.filter(h=>h.k>=0&&(!data?.shop?.shelf||data.shop.shelf[h.k]>0))
 const pool=preferredSku>=0?racks.filter(r=>r.k===preferredSku):racks
 if(preferredSku>=0&&!pool.length)return null
 const chosen=(pool.length?pool:racks)[Math.abs(seed)%Math.max(1,(pool.length?pool:racks).length)]
 if(!chosen)return null
 for(const [ox,oz] of [[0,.82],[0,-.82],[.82,0],[-.82,0]]){
  if(free(chosen.x+ox,chosen.z+oz))return {x:chosen.x+ox,z:chosen.z+oz,aim:Math.atan2(chosen.x-(chosen.x+ox),chosen.z-(chosen.z+oz)),sku:chosen.k,rx:chosen.x,rz:chosen.z}
 }
 return {x:0,z:0,aim:0,sku:chosen.k,rx:chosen.x,rz:chosen.z}
}
function pickPitchCustomer(fromPos){
 const fl=data?.shop?.currentFloor??1
 if(fl===1){
  const cands=[...walkers.entries()].filter(([n,w])=>!data.shop.offers?.[n]&&data.shop.ticket?.n!==n&&w.root.visible&&!w.inService&&w.root.position.z>-2.75&&w.root.position.z<4.6+depth&&!w.cabinZ&&!w.exiting)
  if(!cands.length)return null
  cands.sort((a,b)=>a[1].root.position.distanceTo(fromPos)-b[1].root.position.distanceTo(fromPos))
  return {kind:'walker',id:cands[0][0],av:cands[0][1]}
 }
 const cands=upperShoppers.filter(u=>!u.bought&&u.av.root.visible&&!u.visit&&u.phase!=='leave'&&u.phase!=='wait')
 if(!cands.length)return null
 cands.sort((a,b)=>a.av.root.position.distanceTo(fromPos)-b.av.root.position.distanceTo(fromPos))
 return {kind:'upper',id:cands[0].idx,av:cands[0].av}
}
function clearStaffGarment(stObj){
 if(stObj.holdMount)clear(stObj.holdMount)
 if(stObj.pitchBubble){stObj.pitchBubble.removeFromParent();stObj.pitchBubble=null}
 stObj.heldSku=-1
}
function mountStaffGarment(stObj,sku){
 clearStaffGarment(stObj)
 const s=data?.shop
 const spec=s?.designs?.[sku]
 const col=spec?.color||palettes[sku%6]?.[0]||'#d77d68'
 const g=garment(stObj.holdMount,spec?.kind??(sku%6),col,0,spec)
 g.scale.setScalar(.74)
 stObj.heldSku=sku
}
function showStaffPitchBubble(stObj,sku){
 if(stObj.pitchBubble){stObj.pitchBubble.removeFromParent();stObj.pitchBubble=null}
 const nm=window.itemName?window.itemName(sku):(shortNames[sku%6]||'新品')
 const txt=PITCH_LINES[(stObj.stepCount+sku)%PITCH_LINES.length].replace('{name}',nm)
 stObj.pitchBubble=label(stObj.av.root,txt,0,stObj.av.demoType==='man'?2.34:2.24,0,1.25,.20,'#6e3b24','#ffedc0')
}
async function reportService(st,mode,tgt){
 const s=data.shop,staff=s.staff?.find(e=>e.id===st.id)
 if(!staff||staff.serviceAt>data.now||st.reporting||data.work||data.activeInvite||s.closed||document.hidden)return
 const fields={mode,employee:st.id,floor:s.currentFloor??1,automatic:true}
 if(tgt){
  const rack=st.pitchRack,h=hit.find(a=>a.k===rack.sku&&a.x===rack.rx&&a.z===rack.rz)
  if(!h||!s.shelf[h.k]||sample||offering||!offerCandidates().some(c=>c.av===tgt.av))return
  Object.assign(fields,{i:h.k,slot:h.i,ext:false,target:tgt.kind==='walker'?tgt.id:-1-tgt.id})
 }
 st.reporting=true
 try{
  const r=await window.offerCommand(fields)
  if(!r||!tgt||!pitchable(tgt))return
  tgt.av.greeting=performance.now()+2200
  tgt.av.declined=!r.accepted
  tgt.av.offerLine=r.accepted?(r.paired?'这件正好配成一套！':'这件也帮我结账'):'我再考虑一下'
  if(r.accepted&&tgt.kind==='upper')upperShoppers[tgt.id].bought=true
  if(r.accepted){acceptGarment(tgt.av,fields.i);clearStaffGarment(st)}
 }finally{st.reporting=false}
}
async function reportDuty(st,kind){
 const s=data?.shop,fl=s?.currentFloor??1
 if(!s||s.closed||data.work||data.activeInvite||work.active()||edit||st.reporting||!window.dutyCommand||fl!==1)return
 const record=s.staff?.find(e=>e.id===st.id)
 if(!record||data.now<(record.serviceAt||0))return
 st.reporting=true
 try{
  const rack=kind==='restock'?st.restockRack:null
   const before=rack&&ShopDisplay.allocation(layout,s.shelf)
   const ok=await window.dutyCommand({kind,employee:st.id,floor:fl,automatic:true,...(rack?{sku:rack.sku,slot:rack.slot}:{})})
   if(rack){
    if(!ok||st.restockRack!==rack||data.shop.currentFloor>1)return
    const pieces=displayItems.filter(m=>m.k===rack.sku&&m.slot===rack.slot&&m.piece>=before[m.slot])
    const start=performance.now()
    st.restockTimer=.85*pieces.length+.12
    st.restockPhase='stock_item'
    for(const [j,m] of pieces.entries()){
     m.node.visible=false
     rising.push({m,st,scale:m.node.scale.clone(),start:start+310+j*850,step:j+1,total:pieces.length})
    }
    return
   }
  if(ok){
   const p=st.av.root.position
   burst(p.x,1.55,p.z,'#ffe28a')
   const lines={cashier:'已为客人结账',tidy:'试衣间已整理',restock:'已自动补架',tailor:'改衣完工交付'}
   say(st.av,lines[kind]||'服务完成')
   setTimeout(()=>{if(!st.visit)say(st.av,'')},2400)
  }
 }finally{st.reporting=false}
}
function pitchable(t){
 return t?.av.root.visible&&!t.av.exiting&&!t.av.inService&&!t.av.cabinZ&&
  (t.kind==='walker'?walkers.get(t.id)===t.av:!upperShoppers[t.id]?.visit)
}
function followShopper(st){
 const p=st.av.root.position
 const target=pitchable(st.pitchTarget)?st.pitchTarget:pickPitchCustomer(p)
 if(!target||st.replans++>=5)return false
 const gp=target.av.root.position
 for(const [dx,dz] of [[.9,.32],[-.9,.32],[0,.95],[0,-.95],[.68,.68],[-.68,.68]]){
  const x=gp.x+dx,z=gp.z+dz
  if(!free(x,z))continue
  const path=route(p.x,p.z,x,z),end=path.at(-1)||p
  if(Math.hypot(end.x-x,end.z-z)>.24)continue
  st.path=path;st.pitchTarget=target;st.aim=Math.atan2(-dx,-dz)
  st.pitchPhase='to_customer'
  return true
 }
 return false
}
function triggerStaffPitch(stObj,preferredSku=-1){
 if(stObj.visit||stObj.role!=='stylist')return false
 if(!data?.shop?.setup||data.shop.closed)return false
 const target=pickPitchCustomer(stObj.av.root.position)
 const rackSpot=pickPitchRack(stObj.idx+stObj.stepCount,preferredSku)
 if(!target||!rackSpot)return false
 clearStaffGarment(stObj)
 stObj.pitchPhase='to_rack'
 stObj.pitchRack=rackSpot
 stObj.pitchTarget=target
 stObj.path=route(stObj.av.root.position.x,stObj.av.root.position.z,rackSpot.x,rackSpot.z)
 stObj.aim=rackSpot.aim
 stObj.wait=0
 return true
}
// One shared atlas for up to twelve employee badges, including level changes.
// Staff view never moves the player or bypasses reach checks.
const staffEye=new T.PerspectiveCamera(54,1,.045,60)
const expandEye=new T.PerspectiveCamera(56,1,.08,90)
let expandOrbit=.42
let watching=null
const watchButton=document.createElement('button')
watchButton.id='staffView';watchButton.hidden=true;watchButton.onclick=()=>watchEmployee(null)
document.body.append(watchButton)
function watchEmployee(id){
 const st=staffAvatars.get(id)
 watching=st||null;watchButton.hidden=!watching
 document.body.classList.toggle('observing',!!watching)
 if(!st)return
 stopMotion()
 if(st.role==='stylist'&&st.pitchPhase==='idle')triggerStaffPitch(st)
 if(!st.visit&&['barista','promoter','merchandiser'].includes(st.role)){
  const h=visitTargets().find(o=>o.role===st.role)
  if(h)requestVisit(h)
  else window.feedback('本层没有对应设施，可在员工管理中调层')
 }
}
function serviceCamera(dt){
 if(work.active()==='扩建'){
  const baseZ=5.0+depth
  const target=new V(0,.35,baseZ+.65)
  const radius=4.85
  expandEye.position.set(Math.sin(expandOrbit)*radius,7.35,baseZ+.65+Math.cos(expandOrbit)*radius)
  expandEye.aspect=camera.aspect
  expandEye.updateProjectionMatrix()
  expandEye.lookAt(target)
  expandEye.updateMatrixWorld()
  return expandEye
 }
 const st=watching
 if(!st)return camera
 if(staffAvatars.get(st.id)!==st||work.active()||edit||ride||data.shop.closed||sample||document.querySelector('dialog[open]')){
  watchEmployee(null);return camera
 }
 const av=st.av,p=av.root.position
 av.root.visible=true
 const partner=st.visit?.party.find(m=>m.o!==st)?.o.av||((st.pitchPhase==='pitching')?st.pitchTarget?.av:null)
 const center=p.clone()
 if(partner&&p.distanceTo(partner.root.position)<3){
  center.lerp(partner.root.position,.5);partner.root.visible=true
 }
 center.y=1.23
 const activity=st.visit?.kind||({to_bay:'前往收货区',pick_crate:'搬起货箱',carry_to_rack:'搬箱补货',stock_item:'逐件上架'})[st.restockPhase]||({to_rack:'前往货架',pick_garment:'取衣',to_customer:'走向顾客',pitching:'搭配推荐',return_rack:'归还样品'})[st.pitchPhase]||'值守'
 const title=st.name+' · '+activity+'  ×'
 if(watchButton.textContent!==title)watchButton.textContent=title
 // Prefer a side view of both faces. Reject sightlines that pass through racks.
 let eye=null,best=Infinity
 const axis=partner?partner.root.position.clone().sub(p).normalize():null
 for(let i=0;i<16;i++){
  const a=i*pi/8,dx=sin(a),dz=cos(a)
  const candidate=new V(center.x+2.75*dx,2.47,center.z+2.75*dz)
  if(Math.abs(candidate.x)>5.1||candidate.z< -4.25||candidate.z>4.9+depth)continue
  let score=axis?Math.abs(axis.x*dx+axis.z*dz)*3:1-cos(a-av.root.rotation.y)
  for(const dest of partner?[p,partner.root.position]:[p]){
   for(let k=1;k<10;k++){
    const u=k/10,x=dest.x+(candidate.x-dest.x)*u,z=dest.z+(candidate.z-dest.z)*u
    if(hit.some(h=>h.h>1.05+u*1.4&&Math.abs(x-h.x)<h.w+.12&&Math.abs(z-h.z)<h.d+.12)){score+=10;break}
   }
  }
  if(i===st.viewAngle)score-=1.3
  if(score<best){best=score;eye=candidate;st.nextViewAngle=i}
 }
 st.viewAngle=st.nextViewAngle
 if(!eye)eye=new V(center.x,3.1,center.z+1.8)
 staffEye.position.lerp(eye,staffEye.position.distanceTo(eye)>3?1:1-Math.exp(-dt*7))
 staffEye.aspect=camera.aspect;staffEye.updateProjectionMatrix();staffEye.lookAt(center);staffEye.updateMatrixWorld()
 return staffEye
}
const badges=texture(512,12*96,()=>{})
badges.generateMipmaps=false;badges.minFilter=T.LinearFilter
const badgeMat=new T.MeshBasicMaterial({map:badges})
const badgePlanes=[]
function updateBadge(st,slot,title){
 if(st.badgeTitle===title&&st.badgeSlot===slot&&st.badge?.parent===st.av.root)return
 st.badge?.removeFromParent()
 const ctx=badges.image.getContext('2d'),top=slot*96
 ctx.fillStyle='#19493f';ctx.fillRect(0,top,512,96)
 ctx.font='600 48px Microsoft YaHei, sans-serif';ctx.fillStyle='#ffedc0'
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(title,256,top+48,490)
 badges.needsUpdate=true
 if(!badgePlanes[slot]){
  const g=plane.clone(),uv=g.attributes.uv
  for(let j=0;j<uv.count;j++)uv.setY(j,1-(slot+.96-.92*uv.getY(j))/12)
  badgePlanes[slot]=g
 }
 st.badge=mesh(st.av.root,badgePlanes[slot],badgeMat,0,st.av.demoType==='man'?2.04:1.94,0,1.16,.215,1)
 st.badgeTitle=title;st.badgeSlot=slot
}
function syncStaff(s){
 const fl=s.currentFloor??1
 const hired=(s.staff||[]).filter(st=>(st.floor??1)===fl)
 const list=[...hired]
 // Ensure every active upper floor (2F~7F) ALWAYS has a live uniformed counter cashier & active box-carrying restocker!
 if(fl>=2&&s.setup){
  const floorCashiers={2:'周屿白',3:'许知意',4:'叶清欢',5:'沈书瑶',6:'顾明川',7:'林星晚'}
  const floorRestockers={2:'程慕远',3:'江砚辞',4:'陆清晏',5:'温知行',6:'苏景淮',7:'周明礼'}
  if(!list.some(st=>st.role==='cashier')){
   list.push({id:'res_cash_'+fl,name:floorCashiers[fl]||'楼层收银',role:'cashier',level:5,floor:fl,resident:true})
  }
  if(!list.some(st=>st.role==='merchandiser')){
   list.push({id:'res_merch_'+fl,name:floorRestockers[fl]||'楼层理货',role:'merchandiser',level:5,floor:fl,resident:true})
  }
 }
 const keep=new Set(list.map(st=>st.id))
 for(const [sid,stObj] of staffAvatars){if(!keep.has(sid)){scene.remove(stObj.av.root);clear(stObj.av.root);staffAvatars.delete(sid)}}
 list.forEach((st,idx)=>{
  if(!staffAvatars.has(st.id)){
   const roleName=BD?.STAFF_ROLES?.find(r=>r.id===st.role)?.name||st.role
   const demoGender=(st.role==='merchandiser'||st.role==='barista'||(st.role==='cashier'&&MALE_STAFF_NAMES.includes(st.name)))?'man':'woman'
   const av=person(20+idx+(fl*3),true,demoGender,false,st.role)
   const [hx,hz,ha]=staffHome(st.role,idx)
   av.root.position.set(hx,0,hz);av.root.rotation.y=ha
   const holdMount=group(av.elbows[0]||av.torso,.06,-.20,.22)
   // Real visible 3D kraft cargo crate carried in both hands by merchandisers during restock!
   const crateMount=group(av.torso,0,1.08,.36)
   const carriedBox=parcel(crateMount)
   carriedBox.scale.setScalar(.66)
   crateMount.visible=false
   staffAvatars.set(st.id,{av,id:st.id,name:st.name,roleName,role:st.role,idx,resident:!!st.resident,path:[],wait:st.role==='merchandiser'?0.8:(st.role==='stylist'||st.role==='promoter'?2.2:4+idx*1.5),aim:ha,stepCount:0,holdMount,crateMount,pitchPhase:'idle',pitchRack:null,pitchTarget:null,pitchTimer:0,heldSku:-1,pitchBubble:null,restockPhase:'idle',restockRack:null,restockTimer:0,restockStep:0})
  }
  const entry=staffAvatars.get(st.id)
  updateBadge(entry,idx,st.name+' · '+entry.roleName+(st.resident?' (当班)':' Lv.'+st.level))
 })
}
function burst(x,y,z,color='#ffd972'){
 for(let n=0;n<10;n++){
 const m=oval(scene,new T.MeshBasicMaterial({color,transparent:true,opacity:1}),x,y,z,.045,.045,.045)
 const a=n*pi*.2
 particles.push({m,vx:cos(a)*.9,vy:1.4+Math.random()*.9,vz:sin(a)*.9,life:1})
 }
}
const work=createWorkshop({T,scene,canvas,camera,activeCam:()=>work.active()==='扩建'?expandEye:camera,group,box,oval,cyl,label,link,shade,clear,batch,garment,person,parcel,textile,wood,gold,cream,ink,sage,white,ray,player,route,walk,avatar,notify:window.feedback,send:window.workAction})
// Visits use the existing ambient shoppers. Never divert a paid order or a fitting.
const visits=new Set()
let requestExpiry=0,retryVisitAt=0,visitKey='',rotationIndex=0,requestedStop=null,lastService='',serviceUntil=0
const activities={
 cabinet:['看陈列','看看这一层？','叠得好整齐'],
 island:['选面料','摸摸这件吧','手感真柔软'],
 pants_rack:['选裤装','试试直筒款？','这条长度刚好'],
 kids_rack:['挑童装','这件很轻薄','穿起来很舒服'],
 tower:['搭配配饰','要试试配饰吗？','很配我的外套'],
 screen:['选发饰','这个颜色呢？','正好配裙子'],
 glass_case:['赏陈列','看看这件？','细节真漂亮'],
 duo_mannequin:['看套装','一起试试吗？','我喜欢这一套'],
 table:['看展品','新品在这里','想试试同款'],
 tea:['奉茶','请尝尝花茶','谢谢，真香！','barista'],
 desk:['礼宾','试衣间在右边','谢谢指路！','promoter'],
 bench:['休息','请坐一会儿','坐着真舒服'],
 sofa:['试鞋','这双合脚吗？','鞋底很软呢'],
 mirror:['照镜','看看侧面吧','这身很合适'],
 photo:['合影','看镜头，笑一笑','拍得真好！'],
 gacha:['扭蛋','试试手气吧','抽到喜欢的颜色！'],
 plant:['赏花','这边好清新','好喜欢这盆绿植'],
 jewelry_case:['试戴','试试这条项链','很衬肤色呢'],
 shoe_rack:['选鞋','这双怎么样？','有我的尺码吗？'],
 bag_rack:['试包','配这套刚好','喜欢这个包！'],
 mannequin:['看搭配','这套很适合你','我想试试看'],
 clearance_bin:['挑折扣款','这边有特价','找到好物了！'],
 warehouse_rack:['盘货','正在清点库存','库存核对中','merchandiser'],
 garment_cart:['理货','正在整理挂衣','按款式整理','merchandiser'],
 fire_ext:['巡检','检查安全设备','检查通道','merchandiser'],
 wrap:['包装','需要礼盒吗？','请系上丝带'],
 supplies:['备袋','清点包装袋','补充耗材','merchandiser'],
 clean:['清洁','整理清洁工具','检查用品','merchandiser'],
 pickup:['取衣','试试改好的衣服','长度刚刚好','tailor'],
 sign:['看活动','新品发布开始了','去看看吧！'],
 rack:['挑选','你喜欢哪件？','这款颜色不错']
}
function describeStop(h){
 const k=h.fixture,fx=BD?.FIXTURES_60?.[k-2]
 const shape=({51:'sign',53:'wrap',54:'supplies',59:'pickup',60:'clean'})[k]||fx?.shape||'rack'
 const [kind,ask,reply,role]=activities[shape]||activities.rack
 return {...h,shape,kind,ask,reply,role}
}
function visitTargets(){
 const merchShapes=new Set(['rack','cabinet','island','pants_rack','kids_rack','tower','screen','glass_case','duo_mannequin','table','jewelry_case','shoe_rack','bag_rack','mannequin','clearance_bin'])
 const list=hit.filter(h=>h.fixture!==8).map(describeStop).filter(h=>{
  // NEVER send shoppers to inspect empty air on unstocked display racks!
  if((merchShapes.has(h.shape)||h.k>=0)&&!hasRealMerchandise(h))return false
  return true
 })
 if(data?.shop?.currentFloor===1)list.push({i:-1,x:.85,z:-3,w:.45,d:.4,turn:0,shape:'desk',kind:'礼宾',ask:activities.desk[1],reply:activities.desk[2],role:'promoter'})
 const order=['tea','bench','sofa','desk','mirror','photo','gacha','plant']
 const rank=h=>order.includes(h.shape)?order.indexOf(h.shape):10
 return list.sort((a,b)=>rank(a)-rank(b))
}
function requestVisit(h){
 const target=visitTargets().find(o=>o.i===h.i)
 if(!target)return
 if(target.role==='merchandiser'&&![...staffAvatars.values()].some(o=>o.role===target.role)){
  window.feedback('请在本层安排理货员进行'+target.kind);return
 }
 requestedStop=target.i;retryVisitAt=0;requestExpiry=performance.now()+30000
 window.feedback('已安排 · '+target.kind)
}
function say(av,line){
 if((av.line||'')===line&&!line)return
 if(av.line!==line){
  av.speech?.removeFromParent()
  av.line=line
  av.speech=line?label(av.root,line,0,2.33,0,1.08,.19,'#174a43','#fff0c5'):null
 }
 if(av.speech){
  av.speech.position.y=av.root.position.y<-.1?2.02:2.33
  av.speech.quaternion.copy(av.root.quaternion).invert().multiply(camera.quaternion)
 }
}
function approach(o,h,other){
 const seat=h.shape==='bench'||h.shape==='sofa'
 const p=o.av.root.position
 for(const a of seat?[0]:[0,pi/2,-pi/2,pi,pi/4,-pi/4]){
  const dx=sin(h.turn+a),dz=cos(h.turn+a),offset=other&&h.shape==="desk"?1:0
  const x=Math.round((h.x+offset+dx*(h.w+.48))*4)/4,z=Math.round((h.z-.45*offset+dz*(h.d+.48))*4)/4
  if(!free(x,z)||other&&Math.hypot(x-other.x,z-other.z)<.8)continue
  const path=route(p.x,p.z,x,z),end=path.at(-1)||p
  if(Math.hypot(end.x-x,end.z-z)<.18)return {o,x,z,path,aim:Math.atan2(-dx,-dz)}
 }
}
function finishVisit(v){
 for(const {o,x,z} of v.party){
  if(o.av.seated){
   releaseSeatSurface(o.av)
   restorePose(o.av)
   o.av.seated=false
   o.av.root.position.set(x,0,z)
   if(o.av.shadow)o.av.shadow.visible=true
  }
  say(o.av,'');o.visit=null;o.av.root.position.y=0
  if(o.av.cup)o.av.cup.visible=false
  o.path=[]
  if(o.role){o.wait=.2;continue}
  if(v.floor===1&&o.dir==='down'&&o.av.bag.visible){
   o.phase='exit';o.path=route(o.av.root.position.x,o.av.root.position.z,0,7.55+depth)
  }else{o.phase=v.floor===1?'pause_browse':'browse';o.timer=1.2}
 }
 visits.delete(v)
}
function startVisit(h,guests,floor){
 const employee=[...staffAvatars.values()].find(o=>!o.visit&&o.pitchPhase==='idle'&&o.role===h.role)
 const staffOnly=h.role==='merchandiser'
 const lead=staffOnly?employee:guests[0]
 if(!lead)return false
 const first=approach(lead,h)
 if(!first)return false
 const party=[first]
 const peer=['photo','rack','mirror','wrap','bag_rack','shoe_rack'].includes(h.shape)
 const partner=staffOnly||h.shape==="bench"||h.shape==="sofa"?null:employee||(peer?(guests[1]||(floor===1?transitShoppers:upperShoppers).find(o=>o!==lead&&!o.visit&&o.av.root.visible&&['pause_browse','browse'].includes(o.phase))):null)
 const second=partner&&approach(partner,h,first)
 if(second)party.push(second)
 const seatHeight=h.fixture===5||h.shape==='sofa' ? (propGLBs.sofa ? .44 : .48) : .49
 const v={...h,seatHeight,party,floor,age:0,travel:0}
 for(const m of party)m.o.visit=v
 visits.add(v)
 return true
}
function playVisit(v,dt){
 let ready=true
 for(const m of v.party){
  const av=m.o.av,p=av.root.position,x=p.x,z=p.z
  const moved=walk(p,m.path,dt*1.65)
  if(m.path.length)ready=false
  av.root.visible=true
  avatar(av,moved,dt,moved?Math.atan2(p.x-x,p.z-z):m.aim)
 }
 if(!ready){if((v.travel+=dt)>18)finishVisit(v);return}
 const t=v.age+=dt
 if(t>5.8){finishVisit(v);return}
 if(!v.reported&&t>=3&&['tea','desk'].includes(v.shape)&&v.party[1]?.o.role===v.role){
  v.reported=true
  reportService(v.party[1].o,v.shape)
 }
 const seated=v.shape==='bench'||v.shape==='sofa'
 const ease=clamp(Math.min(t,5.8-t)*2,0,1)
 for(const [i,m] of v.party.entries()){
  const av=m.o.av,p=av.root.position,other=v.party[1-i]
  if(other&&!seated)m.aim=Math.atan2(other.x-m.x,other.z-m.z)
  setExpression(av,t<2?'curious':'excited')
  if(!seated)av.head.rotation.x=.12*sin(t*5+i)
  av.arms[0].rotation.x=-ease*(.88+.19*sin(t*4))
  av.elbows[0].rotation.x=-.54*ease
  if(seated){
   seatPose(av,v,m,t)
   if(av.shadow)av.shadow.visible=false
  }else if(v.shape==='tea'){
   if(!av.cup){
    av.cup=group(av.elbows[0],0,-.27,.05)
    cyl(av.cup,'#fff2dc',0,0,0,.13,.12)
    cyl(av.cup,'#b46629',0,.062,0,.11,.006)
   }
   av.cup.visible=i?t<2.2:t>=2.2
   av.arms[0].rotation.x=i?-1.25:-.75
   av.elbows[0].rotation.x=!i&&t>2.4?-1.48:-.44
  }else if(['tower','jewelry_case','screen'].includes(v.shape)){
   av.elbows[0].rotation.x=-1.6*ease;av.head.rotation.x=.32
  }else if(v.shape==='shoe_rack'||v.shape==='plant'){
   av.head.rotation.x=.43*ease;av.elbows[0].rotation.x=-.35
  }else if(v.shape==='photo'||v.shape==='mirror'){
   av.arms[1].rotation.x=-1.8*ease
   av.torso.rotation.y=.35*sin(t*2)
  }else if(v.shape==='gacha')av.elbows[0].rotation.x=-.7+.36*sin(t*9)
  if(!av.greeting)say(av,i?(t<2.3?v.ask:''):(t>=2.3||!other?v.reply:''))
 }
}
function updateVisits(dt,floor){
 const s=data?.shop,key=JSON.stringify([floor,layout])
 const enabled=s?.setup&&!s.closed&&!edit&&!work.active()
 if(!enabled||key!==visitKey){
  if(key!==visitKey)for(const o of [...upperShoppers,...transitShoppers])o.timer=o.idx*.85
  for(const v of visits)finishVisit(v)
  if(key!==visitKey){
   for(const o of upperShoppers)o.phase='wait'
   for(const o of transitShoppers)o.phase='idle'
  }
  rotationIndex=0;requestedStop=null;visitKey=key
  if(!enabled)return
 }
 const service=[s.teaCount,s.serviceDeskCount].join()
 if(lastService&&service!==lastService){
  const tea=service.split(',')[0]!==lastService.split(',')[0]
  requestedStop=tea?hit.find(h=>h.fixture===12)?.i??null:-1
  requestExpiry=performance.now()+30000;serviceUntil=performance.now()+3500
 }
 lastService=service
 for(const v of visits){
  if(v.party.some(m=>m.o.role&&staffAvatars.get(m.o.id)!==m.o))finishVisit(v)
  else playVisit(v,dt)
 }
 if(performance.now()>requestExpiry)requestedStop=null
 if(visits.size>=3)return
 const guests=(floor===1?transitShoppers:upperShoppers).filter(o=>!o.visit&&o.av.root.visible&&['enter_browse','walk','ride_done'].includes(o.phase))
 if(!guests.length&&requestedStop===null)return
 if(requestedStop!==null&&performance.now()<retryVisitAt)return
 const list=visitTargets()
 if(requestedStop!==null){
  const h=list.find(h=>h.i===requestedStop)
  if(!h||[...visits].some(v=>v.i===h.i)||startVisit(h,guests,floor))requestedStop=null
  else retryVisitAt=performance.now()+750
  return
 }
 for(let n=0;n<list.length;n++){
  const h=list[rotationIndex++%list.length]
  if(![...visits].some(v=>v.i===h.i)&&startVisit(h,guests,floor)){
   // Revisit staffed counters between the display stops, even in a long layout.
   if(rotationIndex>=7&&rotationIndex%3===1){
    const staffed=list.filter(t=>['tea','desk'].includes(t.shape)&&[...staffAvatars.values()].some(st=>st.role===t.role&&!st.visit)&&![...visits].some(v=>v.i===t.i))
    if(staffed.length){requestedStop=staffed[Math.floor(rotationIndex/3)%staffed.length].i;requestExpiry=performance.now()+12000}
   }
   break
  }
 }
}

const _renderLastPlayer=new V(),_renderKnees=new V(),_renderNdc=new V(),_renderWp=new V()
let _cachedThought=null,_cachedInspect=null,_cachedCast=null
// Count actual shop renders. Interruptions restart the contiguous 60 s window.
let warmStart=null,sampleStart=null,sampleFrames=0,sampled=false,lastBenchPaint=0
const bench=new URLSearchParams(location.search).get('bench')==='1'?document.createElement('output'):null
if(bench){
 bench.id='storeBench'
 bench.textContent='进入卖场后开始测量'
 document.body.append(bench)
}
function resetStoreSample(){
 warmStart=sampleStart=null
 sampleFrames=0
 if(bench&&!sampled)bench.textContent='回到卖场后重新测量'
}
addEventListener('resize',resetStoreSample)
function countStoreFrame(t){
 if(sampled||!window.fullShopReady)return
 if(!data?.shop?.setup){resetStoreSample();return}
 if(warmStart===null)warmStart=t
 if(t-warmStart<10000){
  if(bench&&t-lastBenchPaint>=1000){
   lastBenchPaint=t
   bench.textContent='卖场预热 · '+Math.ceil((10000-t+warmStart)/1000)+' 秒后开始测量'
  }
  return
 }
 if(sampleStart===null){sampleStart=t;return}
 const elapsed=t-sampleStart
 const fps=Math.min(360,Math.round(++sampleFrames*10000/Math.max(1,elapsed))/10)
 if(bench&&(t-lastBenchPaint>=1000||elapsed>=60000)){
  lastBenchPaint=t
  bench.textContent=[elapsed>=60000?'测量完成':Math.floor(elapsed/1000)+' / 60 秒',fps+' FPS',
   R.domElement.width+'×'+R.domElement.height,R.info.memory.textures+' 张纹理',useBC1?'BC1':'普通纹理'].join(' · ')
 }
 if(elapsed>=60000){
  sampled=true
  window.shopEvent?.('store_fps_60s',undefined,Math.round(fps))
 }
}
function render(t){
 if(contextLost)return
 if(document.hidden){
  resetStoreSample()
  renderFrame=requestAnimationFrame(render)
  return
 }
 _cachedInspect||=document.querySelector('#fleurInspectOverlay')
 _cachedCast||=document.querySelector('#fleurCastOverlay')
 const covered=_cachedInspect?.classList.contains('open')||_cachedCast?.classList.contains('open')
 if(covered){
  resetStoreSample()
  if(!pendingRestoreAck&&t-last<100){
   renderFrame=requestAnimationFrame(render)
   return
  }
 }
 const rawMs=t-last
 if(!covered&&rawMs>0&&rawMs<250){
  frameTimes.push(rawMs);if(frameTimes.length>60)frameTimes.shift()
  adaptSum+=rawMs;adaptFrames++
  if(adaptFrames>=24){
   const avg=adaptSum/adaptFrames;adaptSum=0;adaptFrames=0
   if(avg>44&&dprScale>.72){
    dprScale=Math.max(.7,+(dprScale-.12).toFixed(2))
    R.setPixelRatio(baseDpr*dprScale);R.setSize(lastW,lastH,false)
   }else if(avg<22&&dprScale<1){
    dprScale=Math.min(1,+(dprScale+.08).toFixed(2))
    R.setPixelRatio(baseDpr*dprScale);R.setSize(lastW,lastH,false)
   }
  }
 }
 let dt=clamp((t-last)/1000,0,.1);last=t
 drainAvatarQueue(rawMs)
 const lastPlayer=_renderLastPlayer.copy(player)
 const held=heldCargo()
 load.visible=!!held&&!work.active()
 load.position.y=-.47
 const spdLv=Math.min(5,Math.max(1,data?.speedLevel||1))
 const basePace=BD?.SPEED_LEVELS?.[spdLv-1]?.speed||3.0
 let pace=held?basePace*.74:basePace
 const expandView=work.active()==='扩建'
 ceiling.visible=!expandView
 archChandelier.visible=!expandView&&(data?.shop?.currentFloor??1)===1
 extraCeiling.visible=!expandView&&depth>=3;extraCeiling2.visible=!expandView&&depth>=6
 if(rideCooldown>0)rideCooldown=Math.max(0,rideCooldown-dt)
 const curFl=data?.shop?.currentFloor??1,tr=data?.shop?.transit||{},escTz=3.62+depth,elvTz=3.92+depth
 // Walk-on 3D Escalator & Walk-in 3D Glass Elevator (ZERO button click, ZERO clipping!)
 if(ride){
  ride.t+=dt/ride.dur
  const u=clamp(ride.t,0,1)
  if(ride.type==='escalator'){
   player.x=T.MathUtils.lerp(ride.startX,ESC_X,Math.min(1,u*3))
   player.z=T.MathUtils.lerp(ride.startZ,escTz-1.85,u)
   if(u<.55){floorGlide=ride.dir*(u/.55)*1.75}
   else{
    if(!ride.switched){ride.switched=true;window.rideFloor?.(ride.targetFloor)}
    floorGlide=-ride.dir*((1-u)/.45)*1.35
   }
  }else{
   // Elevator: 0..0.25 doors close, 0.25..0.75 glass cabin rises/descends, 0.75..1.0 doors open & step out
   player.x=T.MathUtils.lerp(player.x,ELV_X,Math.min(1,dt*8))
   if(u<.75)player.z=T.MathUtils.lerp(player.z,elvTz,Math.min(1,dt*8))
   else player.z=T.MathUtils.lerp(elvTz,elvTz-1.35,(u-.75)/.25)
   if(u>=.25&&u<.55)floorGlide=ride.dir*((u-.25)/.3)*2.1
   else if(u>=.55&&u<.75){
    if(!ride.switched){ride.switched=true;window.rideFloor?.(ride.targetFloor)}
    floorGlide=-ride.dir*((.75-u)/.2)*1.6
   }else if(u>=.75){floorGlide=0}
  }
  if(u>=1){ride=null;rideCooldown=2.4;floorGlide=0}
 }else if(!editingControls&&!document.querySelector('dialog[open]')){
 let k=a=>+keys.has(a)
 let x=stick.x+k('KeyD')-k('KeyA'),z=stick.z+k('KeyS')-k('KeyW')
 if(x||z){walkingInput=true;cancelFocus()}
 else if(walkingInput){walkingInput=false;stoppedAt=t}
 if(k('ArrowRight')||k('ArrowLeft')||k('ArrowUp')||k('ArrowDown'))cancelFocus()
 yaw+=(k('ArrowRight')-k('ArrowLeft'))*1.9*dt
 pitch=clamp(pitch+(k('ArrowUp')-k('ArrowDown'))*dt,-1.15,1.05)
 if(work.active()){goal=[];velX=velZ=0}
 else if(x||z){
 goal=[]
 const mag=Math.max(1,Math.hypot(x,z)),a=yaw
 const tx=(x*cos(a)-z*sin(a))/mag*pace,tzVel=(x*sin(a)+z*cos(a))/mag*pace
 const damp=1-Math.exp(-15*dt)
 velX=T.MathUtils.lerp(velX,tx,damp);velZ=T.MathUtils.lerp(velZ,tzVel,damp)
 const dx=velX*dt,dz=velZ*dt
 if(!braked){
 braked=brake(dx,dz)
 if(free(player.x+dx,player.z))player.x+=dx;else velX*=.2
 if(free(player.x,player.z+dz))player.z+=dz;else velZ*=.2
 }
 if(braked)velX=velZ=0
 }else{
 braked=false
 const damp=1-Math.exp(-32*dt)
 velX=T.MathUtils.lerp(velX,0,damp);velZ=T.MathUtils.lerp(velZ,0,damp)
 if(Math.hypot(velX,velZ)>.06&&!goal.length){
  const dx=velX*dt,dz=velZ*dt
  if(free(player.x+dx,player.z))player.x+=dx
  if(free(player.x,player.z+dz))player.z+=dz
 }
 const gap=stopAt?Math.hypot(player.x-stopAt.x,player.z-stopAt.z)-(stopAt.radius??.12):Infinity
 if(gap<.015){goal=[];stopAt=null;autoArrived=true;stoppedAt=t-200}
 walk(player,goal,Math.max(0,Math.min(dt*pace,gap)))
 if(!goal.length&&stopAt){stopAt=null;autoArrived=true;stoppedAt=t-200}
 }
 // Auto-board when walking directly onto Escalator comb-plate or into Glass Elevator cabin!
 const readyFls=Object.values(data?.shop?.floorMeta||{}).filter(m=>(data?.now||0)>=(m.readyAt||0)).sort((a,b)=>a.floor-b.floor)
 if(data&&readyFls.length>1&&!work.active()&&!edit&&!held&&rideCooldown<=0){
  const curIdx=Math.max(0,readyFls.findIndex(m=>m.floor===curFl))
  const nextMeta=readyFls[(curIdx+1)%readyFls.length],nextFloor=nextMeta.floor,dir=nextFloor>curFl?1:-1
  if(tr.escalator&&Math.hypot(player.x-ESC_X,player.z-(escTz-1.32))<.82){
   goal=[];velX=velZ=0
   ride={type:'escalator',t:0,dur:1.55,startX:player.x,startZ:player.z,dir,targetFloor:nextFloor,switched:false}
   window.sfx?.play('open');window.feedback?.('⬆ 正在搭乘 3D 实景扶梯前往 '+nextMeta.label+'…')
  }else if(tr.elevator&&Math.hypot(player.x-ELV_X,player.z-elvTz)<.68){
   goal=[];velX=velZ=0;rideCooldown=3.5
   window.sfx?.play('scan');window.prop?.('floors')
   window.feedback?.('🛗 已步入观光电梯 · 请选择目标楼层（B1 / 1F~7F）')
  }
 }
 }
 if(!ride&&!edit&&lastPlayer.distanceToSquared(player)<.64){
  const blocks=(p,r)=>Math.hypot(p.x-player.x,p.z-player.z)<r&&
    Math.hypot(p.x-player.x,p.z-player.z)<Math.hypot(p.x-lastPlayer.x,p.z-lastPlayer.z)
  for(const v of visits)for(const {o} of v.party){
   if(!o.av.seated)continue
   const knees=o.av.root.localToWorld(new V(0,0,.42))
   if(blocks(knees,.55)){player.x=lastPlayer.x;player.z=lastPlayer.z;goal=[]}
  }
  for(const w of peers.values())if(blocks(w.root.position,.56)){player.x=lastPlayer.x;player.z=lastPlayer.z;goal=[]}
 }
 updateFocus(t,dt)
 if(!ride)floorGlide=T.MathUtils.lerp(floorGlide,0,1-Math.exp(-6.5*dt))
 for(const item of furnishings)item.visible=(!work.active()||work.active()!=='收银'||!['电脑','定价','联机','经营','高峰','日报','service_desk','staff'].includes(item.userData.place))&&(curFl===1||['ambiance','floors','staff','commissions','fashion_show','商城','分店','经营'].includes(item.userData.place))
 const idleSc=archCounter.getObjectByName('idleCounterScanner')
 if(idleSc)idleSc.visible=work.active()!=='收银'
 const inRange=!!held&&byRack(held.i)
 if(inRange!==rackNear){rackNear=inRange;taskHud();applyControls()}
 beacon.visible=!!goal.length&&!edit
 if(goal.length)beacon.position.copy(goal.at(-1))
 camera.position.set(player.x,player.y+floorGlide,player.z);camera.rotation.set(pitch,-yaw,0,'YXZ')
 camera.updateMatrixWorld()
 posterSheet.rotation.x=.055*sin(t*.0026)
 const shopperNearElv=transitShoppers.some(ts=>ts.av.root.visible&&ts.mode==='elevator'&&(ts.phase==='ride_up'||ts.phase==='ride_down')&&(ts.rideT<.26||ts.rideT>.76))
 const nearElv=tr.elevator&&(Math.hypot(player.x-ELV_X,player.z-(elvTz-.82))<2.15||shopperNearElv)
 const doorOpen=ride?.type==='elevator'?(ride.t<.18||ride.t>.76?1:0):(nearElv?1:0)
 structure.traverse(o=>{
  if(o.userData.escStep!==undefined){const ph=(t*.00052+o.userData.escStep/11)%1;o.position.y=.08+ph*2.02;o.position.z=-.94+ph*1.92}
  if(o.userData.elevCab){o.position.y=ride?.type==='elevator'?floorGlide:0}
  if(o.userData.elvDoorL){o.position.x=T.MathUtils.lerp(o.position.x,-.30-doorOpen*.36,1-Math.exp(-9*dt))}
  if(o.userData.elvDoorR){o.position.x=T.MathUtils.lerp(o.position.x,.30+doorOpen*.36,1-Math.exp(-9*dt))}
 })
 // Cull exterior street buildings, cars, street promoter & 10 pedestrians when on upper floors or facing deep inside the shop!
 const showStreet=curFl===1&&(cos(yaw)<.35||player.z>4.85+depth||work.active()==='宣传'||work.active()==='扩建'||edit)
 farStreet.visible=archStreetLamps.visible=archBenches.visible=showStreet
 if(streetPromoter?.root)streetPromoter.root.visible=showStreet&&!!data?.shop?.setup&&!data?.shop?.closed
 if(showStreet){
  for(const sw of streetWalkers){
   sw.x+=sw.dir*sw.spd*dt
   if(sw.x>15.5){sw.x=15.5;sw.dir=-1}
   if(sw.x<-15.5){sw.x=-15.5;sw.dir=1}
   sw.av.root.position.set(sw.x,0,sw.lane)
   avatar(sw.av,sw.spd*dt,dt,sw.dir>0?pi/2:-pi/2)
  }
  for(const sc of streetCars){
   sc.x+=sc.dir*sc.spd*dt
   if(sc.x>17)sc.x=-17
   if(sc.x<-17)sc.x=17
   sc.mesh.position.x=sc.x
  }
 }
 // Animate real 1F entry/exit + Escalator & Elevator riding shoppers (zero circling, zero moonwalk)
 const multiFloor=Object.keys(data?.shop?.floorMeta||{'1':1}).length>1&&(tr.escalator||tr.elevator)
 const showTransit=curFl===1&&!work.active()&&data?.shop?.setup&&!data?.shop?.closed
 updateVisits(dt,curFl)
 transitShoppers.forEach((ts,idx)=>{
  if(ts.visit)return
  if(ts.phase==='ride_done')ts.phase='exit'
  const activeSlot=showTransit&&(multiFloor||idx<2)
  if(!activeSlot){ts.av.root.visible=false;ts.phase='idle';return}
  const useEsc=tr.escalator&&(!tr.elevator||idx%2===0)
  ts.mode=useEsc?'escalator':'elevator'
  const p=ts.av.root.position
  if(ts.phase==='idle'){
   releaseBasket(ts.av);ts.bought=false
   ts.av.root.visible=false;ts.timer-=dt
   if(ts.timer<=0){
    if(multiFloor&&ts.dir==='down'){
     ts.av.bag.visible=true;ts.phase='ride_down';ts.rideT=0
     if(useEsc){p.set(ESC_X,2.10,escTz+.98);ts.aim=pi}
     else{p.set(ELV_X,2.95,elvTz);ts.aim=pi}
     ts.av.root.rotation.y=ts.aim;ts.av.root.visible=true
    }else{
     ts.av.bag.visible=false;ts.phase='enter_browse'
     const sx=(idx%2?.42:-.38),sz=7.25+depth
     p.set(sx,0,sz);ts.av.root.rotation.y=pi
     const [bx,bz,ba]=pickBrowseSpot(idx*3+Math.floor(t*.0001))
     ts.aim=ba;ts.path=route(sx,sz,bx,bz);ts.av.root.visible=true
    }
   }
   return
  }
  if(ts.phase==='ride_up'){
   ts.rideT+=dt/3.2
   if(ts.rideT>=1){ts.phase='idle';ts.timer=4.2+idx*1.4;ts.av.root.visible=false;return}
   if(useEsc){
    p.set(ESC_X,.08+ts.rideT*2.02,T.MathUtils.lerp(escTz-.94,escTz+.98,ts.rideT))
    avatar(ts.av,0,dt,0)
   }else{
    const lift=clamp((ts.rideT-.2)/.65,0,1)
    p.set(ELV_X,lift*3.1,elvTz)
    avatar(ts.av,0,dt,pi)
   }
   ts.av.root.visible=true;return
  }
  if(ts.phase==='ride_down'){
   ts.rideT+=dt/3.2
   if(ts.rideT>=1){
    const startX=useEsc?ESC_X:ELV_X,startZ=useEsc?escTz-1.35:elvTz-.85
    p.set(startX,0,startZ)
    ts.phase='ride_done';ts.path=route(startX,startZ,-.45+(idx%2)*.9,7.55+depth);ts.aim=0
    return
   }
   if(useEsc){
    p.set(ESC_X,.08+(1-ts.rideT)*2.02,T.MathUtils.lerp(escTz+.98,escTz-.94,ts.rideT))
    avatar(ts.av,0,dt,pi)
   }else{
    const lift=clamp((ts.rideT-.15)/.65,0,1)
    p.set(ELV_X,(1-lift)*2.95,elvTz)
    avatar(ts.av,0,dt,pi)
   }
   ts.av.root.visible=true;return
  }
  const ox=p.x,oz=p.z
  const moved=steerActor(ts,dt,1.38)
  const heading=moved>dt*.18?Math.atan2(p.x-ox,p.z-oz):ts.aim
  avatar(ts.av,moved,dt,heading)
  setExpression(ts.av,ts.av.bag.visible?'excited':ts.phase==='pause_browse'?'curious':(idx%2?'happy':'curious'))
  ts.av.root.visible=true
  if(!ts.path.length){
   if(ts.phase==='enter_browse'){
    ts.phase='pause_browse';ts.timer=3.0+(idx%2)*1.5
   }else if(ts.phase==='pause_browse'){
    ts.timer-=dt
    if(ts.timer<=0){
     if(multiFloor){
      const tx=useEsc?ESC_X:ELV_X,tz=useEsc?escTz-1.32:elvTz-.75
      ts.phase='to_transit';ts.path=route(p.x,p.z,tx,tz);ts.aim=0
     }else{
      ts.av.bag.visible=idx%2===0;ts.phase='exit';ts.path=route(p.x,p.z,-.52+idx*.35,7.6+depth);ts.aim=0
     }
    }
   }else if(ts.phase==='to_transit'){
    ts.phase='ride_up';ts.rideT=0
   }else if(ts.phase==='exit'){
    ts.phase='idle';ts.timer=3.8+idx*1.6;ts.av.root.visible=false
   }
  }
 })
 // Animate upper-floor shoppers on 2F~7F & B1 (lazy-created on first visit off 1F!)
 if(curFl!==1&&!work.active()&&data?.shop?.setup&&!data?.shop?.closed)ensureUpperShoppers(data?.shop?.floorMeta?.[String(curFl)]?.zone)
 upperShoppers.forEach((us,idx)=>{
  if(us.visit)return
  const vis=curFl!==1&&!work.active()&&data?.shop?.setup&&!data?.shop?.closed
  if(!vis){us.av.root.visible=false;us.phase='wait';us.timer=idx*.9;return}
  const p=us.av.root.position
  if(us.phase==='wait'){
   releaseBasket(us.av);us.bought=false
   us.timer-=dt
   if(us.timer<=0){
    const sx=idx%2===0&&tr.escalator?ESC_X:ELV_X,sz=idx%2===0&&tr.escalator?escTz-1.35:elvTz-.85
    p.set(free(sx,sz)?sx:0,0,free(sx,sz)?sz:2.8)
    const [bx,bz,ba]=pickBrowseSpot(idx*2+curFl)
    us.aim=ba;us.path=route(p.x,p.z,bx,bz);us.phase='walk';us.stops=0;us.av.root.visible=true
   }
   return
  }
  const ox=p.x,oz=p.z
  const moved=steerActor(us,dt,1.32)
  const heading=moved>dt*.18?Math.atan2(p.x-ox,p.z-oz):us.aim
  avatar(us.av,moved,dt,heading)
  setExpression(us.av,us.phase==='browse'?(idx%2?'curious':'excited'):us.av.bag.visible?'excited':'happy')
  us.av.root.visible=true
  if(!us.path.length){
   if(us.phase==='walk'){us.phase='browse';us.timer=4.2+(idx%3)*1.4}
   else if(us.phase==='browse'){
    us.timer-=dt
    if(us.timer<=0){
     us.stops++
     if(us.stops>=2){
      const tx=idx%2===0&&tr.escalator?ESC_X:ELV_X,tz=idx%2===0&&tr.escalator?escTz-1.35:elvTz-.85
      us.path=route(p.x,p.z,free(tx,tz)?tx:0,free(tx,tz)?tz:2.8);us.aim=0;us.phase='leave'
     }else{
      const [bx,bz,ba]=pickBrowseSpot(idx*5+us.stops+Math.floor(t*.0002))
      us.aim=ba;us.path=route(p.x,p.z,bx,bz);us.phase='walk'
     }
    }
   }else if(us.phase==='leave'){
    us.av.root.visible=false;us.phase='wait';us.timer=3.2+idx*1.1
   }
  }
 })
 decor.traverse(o=>{if(o.userData.steam!==undefined){const ph=(t*.0012+o.userData.steam/3)%1;o.position.y=1.16+ph*.48;o.scale.setScalar(.03+ph*.043);o.material.opacity=Math.max(0,.62-ph*.62)}})
 // Animate 3D Hired Staff: workstation roles + lively garment-pickup -> walk to customer -> pitch -> return interaction!
 const nowMs=performance.now()
 for(const [gid,rec] of staffPitchReact){if(nowMs>rec.until)staffPitchReact.delete(gid)}
 for(const stObj of staffAvatars.values()){
  if(stObj.visit)continue
  const {av,role}=stObj,p=av.root.position
  const ox=p.x,oz=p.z
  const moved=steerActor(stObj,dt,1.22)
  const heading=moved>dt*.18?Math.atan2(p.x-ox,p.z-oz):stObj.aim
  av.carryBox=!!(stObj.crateMount&&stObj.crateMount.visible)
  av.animState=av.carryBox?'':(stObj.pitchPhase==='pitching'?'talk':stObj.restockPhase==='stock_item'?'hand_over':role==='cashier'&&!stObj.path.length?'checkout':role==='tailor'&&!stObj.path.length?'fitting':'')
  avatar(av,moved,dt,heading)
  av.root.visible=!work.active()&&Math.hypot(player.x-p.x,player.z-p.z)>.48
  // Hold garment OR carry 3D cargo crate pose while restocking! (Legacy Euler arms only when not skinned)
  if(!av.isSkinned){
   if(stObj.crateMount&&stObj.crateMount.visible){
    av.arms[0].rotation.x=-.96+.04*sin(t*.006);av.elbows[0].rotation.x=-.72
    if(av.arms[1]){av.arms[1].rotation.x=-.96-.04*sin(t*.006);av.elbows[1].rotation.x=-.72}
   }else if(stObj.restockPhase==='stock_item'){
    const liftCycle=sin(t*.0055)
    av.arms[0].rotation.x=-1.18+.38*liftCycle;av.elbows[0].rotation.x=-.42-.25*liftCycle
    if(av.arms[1]){av.arms[1].rotation.x=-.72;av.elbows[1].rotation.x=-.55}
    stObj.holdMount.rotation.y=.22*sin(t*.004)
   }else if(stObj.heldSku>=0){
    if(stObj.pitchPhase==='pitching'){
     av.arms[0].rotation.x=-1.08+.08*sin(t*.0045)
     av.elbows[0].rotation.x=-.48
     if(av.arms[1]){av.arms[1].rotation.x=-.68+.06*cos(t*.004);av.elbows[1].rotation.x=-.62}
     stObj.holdMount.rotation.y=.32*sin(t*.0032)
    }else{
     av.arms[0].rotation.x=-.78
     av.elbows[0].rotation.x=-.62
     stObj.holdMount.rotation.y=.08*sin(t*.004)
    }
   }
  }
  if(!stObj.path.length){
   if(stObj.restockPhase==='to_bay'){
    // Arrived at back-of-house receiving bay: face the pallet & lift real 3D kraft cargo crate!
    stObj.restockPhase='pick_crate';stObj.restockTimer=1.0
    stObj.aim=-pi/2;say(av,'搬起货箱准备补货')
   }else if(stObj.restockPhase==='pick_crate'){
    av.arms[0].rotation.x=-.75;av.elbows[0].rotation.x=-.35
    if(av.arms[1]){av.arms[1].rotation.x=-.75;av.elbows[1].rotation.x=-.35}
    stObj.restockTimer-=dt
    if(stObj.restockTimer<=0){
     if(stObj.crateMount)stObj.crateMount.visible=true
     const rk=stObj.restockRack||pickRestockRack(stObj.stepCount)
     if(rk){
      stObj.restockRack=rk
      stObj.restockPhase='carry_to_rack'
      stObj.path=route(p.x,p.z,rk.x,rk.z)
      stObj.aim=rk.aim
      const nm=rk.sku>=0&&window.itemName?window.itemName(rk.sku):'新品货架'
      say(av,'搬箱前往「'+nm+'」上架')
     }else{
      if(stObj.crateMount)stObj.crateMount.visible=false
      stObj.restockPhase='idle';stObj.wait=2.5;say(av,'')
     }
    }
   }else if(stObj.restockPhase==='carry_to_rack'){
    stObj.crateMount.visible=false
    const rk=stObj.restockRack
    stObj.aim=rk.aim
    stObj.restockPhase='confirming'
    say(av,'核对货架库存')
    const close=Math.hypot(p.x-rk.x,p.z-rk.z)<.6
    ;(close?reportDuty(stObj,'restock'):Promise.resolve()).finally(()=>{
     if(stObj.restockPhase==='confirming'){
      stObj.restockPhase='idle';stObj.wait=2;stObj.restockRack=null;say(av,'')
     }
    })
   }else if(stObj.restockPhase==='confirming'){
    continue
   }else if(stObj.restockPhase==='stock_item'){
    stObj.restockTimer-=dt
    if(stObj.restockTimer<=0){
     clearStaffGarment(stObj)
     stObj.restockPhase='idle';stObj.restockRack=null;stObj.wait=2.4;stObj.stepCount++
     say(av,'')
    }
   }else if(stObj.pitchPhase==='to_rack'){
    if(Math.hypot(p.x-stObj.pitchRack.x,p.z-stObj.pitchRack.z)>.32){
     stObj.pitchPhase='idle';stObj.wait=1;continue
    }
    // Reached rack: pick up real 3D garment into hand, then walk to nearby customer!
    stObj.pitchPhase='pick_garment';stObj.pitchTimer=.75
    stObj.aim=stObj.pitchRack.aim
   }else if(stObj.pitchPhase==='pick_garment'){
    av.arms[0].rotation.x=-.95;av.elbows[0].rotation.x=-.35
    stObj.pitchTimer-=dt
    if(stObj.pitchTimer<=0){
     mountStaffGarment(stObj,stObj.pitchRack.sku)
     stObj.replans=0
     if(!followShopper(stObj)){
      clearStaffGarment(stObj);stObj.pitchPhase='idle';stObj.wait=2
     }
    }
   }else if(stObj.pitchPhase==='to_customer'){
    // Arrived beside customer: face them, present garment & display pitch speech bubble!
    const tgt=stObj.pitchTarget
    if(pitchable(tgt)&&(p.distanceTo(tgt.av.root.position)>1.48||p.distanceTo(tgt.av.root.position)<.48)&&followShopper(stObj))continue
    if(pitchable(tgt)&&p.distanceTo(tgt.av.root.position)<=1.48){
     const gp=tgt.av.root.position
     stObj.aim=Math.atan2(gp.x-p.x,gp.z-p.z)
     stObj.pitchPhase='pitching';stObj.pitchTimer=4.6
     showStaffPitchBubble(stObj,stObj.heldSku)
     burst((p.x+gp.x)*.5,1.45,(p.z+gp.z)*.5,'#ffe28a')
     if(tgt.kind==='walker')staffPitchReact.set(tgt.id,{x:p.x,z:p.z,until:nowMs+4700})
    }else{
     stObj.pitchPhase='return_rack'
     stObj.path=route(p.x,p.z,stObj.pitchRack.x,stObj.pitchRack.z)
     stObj.aim=stObj.pitchRack.aim
    }
   }else if(stObj.pitchPhase==='pitching'){
    const tgt=stObj.pitchTarget
    if(!pitchable(tgt)||p.distanceTo(tgt.av.root.position)>1.7){
     stObj.pitchBubble?.removeFromParent();stObj.pitchBubble=null
     if(followShopper(stObj))continue
     stObj.pitchTimer=0
    }else{
     const gp=tgt.av.root.position
     stObj.aim=Math.atan2(gp.x-p.x,gp.z-p.z)
     if(tgt.kind==='walker')staffPitchReact.set(tgt.id,{x:p.x,z:p.z,until:nowMs+Math.max(300,stObj.pitchTimer*1000)})
    }
    if(stObj.pitchTimer>2.4&&stObj.pitchTimer-dt<=2.4)reportService(stObj,'guide',tgt)
    stObj.pitchTimer-=dt
    if(stObj.pitchTimer<=0){
     if(stObj.pitchBubble){stObj.pitchBubble.removeFromParent();stObj.pitchBubble=null}
     stObj.pitchPhase='return_rack'
     stObj.path=route(p.x,p.z,stObj.pitchRack.x,stObj.pitchRack.z)
     stObj.aim=stObj.pitchRack.aim
    }
   }else if(stObj.pitchPhase==='return_rack'){
    clearStaffGarment(stObj)
    stObj.pitchPhase='idle';stObj.pitchTarget=null;stObj.pitchRack=null
    stObj.wait=3.8+(stObj.idx%3)*1.2;stObj.stepCount++
   }else{
    stObj.wait-=dt
    if(stObj.wait<=0){
     stObj.stepCount++
     if(role==='cashier'){
      const tx=stObj.stepCount%2?-.48:.48,tz=-4.28
      stObj.path=free(tx,tz)?route(p.x,p.z,tx,tz):[];stObj.aim=0;stObj.wait=6+stObj.idx*1.2
      if(curFl===1&&!stObj.resident&&!data.shop.ticket&&data.guest?.ok&&data.now>=(data.shop.arrivals?.[data.guest.n]??Infinity)+34)reportDuty(stObj,'cashier')
      else if(curFl>=2){
       say(av,stObj.stepCount%2?'欢迎光临本层精品区':'收银台随时为您结账')
       setTimeout(()=>{if(!stObj.visit)say(av,'')},2600)
      }
     }else if(role==='tailor'||role==='barista'){
      const [hx,hz,ha]=staffHome(role,stObj.idx)
      stObj.path=Math.hypot(p.x-hx,p.z-hz)>.25?route(p.x,p.z,hx,hz):[];stObj.aim=ha;stObj.wait=9
      if(role==='tailor'&&curFl===1&&!data.shop.repair)reportDuty(stObj,'tailor')
     }else if(role==='stylist'&&triggerStaffPitch(stObj)){
      // Autonomous garment-pickup & customer pitch started!
     }else if(role==='merchandiser'){
      const hasLeft=curFl===1&&Object.values(data.shop.trials||{}).some(t=>t.state==='left')
      if(hasLeft&&!stObj.resident){
       reportDuty(stObj,'tidy');stObj.wait=3.0
      }else{
       const rk=!stObj.resident&&data.now>=(data.shop.staff.find(e=>e.id===stObj.id)?.serviceAt||0)&&pickRestockRack(stObj.stepCount)
       const bayX=free(BAY_STAND_X,BAY_STAND_Z)?BAY_STAND_X:-3.6,bayZ=free(BAY_STAND_X,BAY_STAND_Z)?BAY_STAND_Z:-2.35
       if(rk){
        stObj.restockRack=rk
        stObj.restockPhase='to_bay'
        stObj.path=route(p.x,p.z,bayX,bayZ)
        stObj.aim=-pi/2
        say(av,'去后场收货区搬箱')
       }else{
        const [bx,bz,ba]=pickBrowseSpot(stObj.idx*7+stObj.stepCount)
        stObj.path=route(p.x,p.z,bx,bz);stObj.aim=ba;stObj.wait=4.5
       }
      }
     }else{
      const [bx,bz,ba]=pickBrowseSpot(stObj.idx*7+stObj.stepCount)
      stObj.path=route(p.x,p.z,bx,bz);stObj.aim=ba;stObj.wait=5.5+(stObj.stepCount%3)*1.6
     }
    }
   }
  }
  setExpression(av,stObj.pitchPhase==='pitching'?'excited':(stObj.pitchPhase==='pick_garment'||stObj.pitchPhase==='to_rack')?'curious':'happy')
 }
 // Sync upper-floor customer demographics with current floor zone (men/kids/women/jewelry/accessories)
 const curZone=data?.shop?.floorMeta?.[String(curFl)]?.zone
 if(curFl!==1&&curZone)syncUpperDemographics(curZone)
 // Animate retractable 3D Runway Fashion Show (floor-aware, graceful ~0.95 m/s pace, pose pause, spotlights, flashes & cheers!)
 const nowSec=data?(data.now+(performance.now()-stamp)/1000):0
 const showLive=!!(data&&!data.shop.closed&&(data.shop.showUntil||0)>nowSec&&!work.active())
 const showFloor=data?.shop?.showFloor??(data?.shop?.hasBasement?0:1)
 const showHere=showLive&&curFl===showFloor
 window.sfx?.setShowMode(showLive)
 if(wasShowLive&&!showLive&&data&&!data.shop.closed){
  window.sfx?.play('cheer')
  window.feedback?.('👏 活动圆满落幕，红毯与舞台灯光已收起')
 }
 wasShowLive=showLive
 runwayRoll=T.MathUtils.lerp(runwayRoll,showHere?1:0,1-Math.exp(-5.5*dt))
 if(runwayRoll<.015){
  runwayRoll=0;runwayGroup.visible=false
 }else{
  ensureRunwayModels()
  runwayGroup.visible=true
  // On B1: grand full runway (z=-1.6..+4.2); on 1F pop-up: rear-center (z=+0.7..+4.1), NEVER covering the cashier counter front!
  const isB1=curFl===0
  const centerZ=isB1?1.3:2.4,zScale=isB1?1:.58
  runwayGroup.position.set(0,0,centerZ)
  runwayStage.scale.set(1,clamp(runwayRoll*1.2,0.01,1),zScale*runwayRoll)
  runwayLedMat.opacity=.55+.35*sin(t*.007)
  // Smooth graceful catwalk choreography: 16s loop (~0.95 m/s stride + 2.4s front pose with flashbulbs & applause!)
  const halfLen=2.55*zScale
  let leadZ=0
  runwayModels.forEach((m,idx)=>{
   m.root.visible=showHere&&runwayRoll>.45
   if(!m.root.visible)return
   const loopSec=16.5,raw=(t*.001)/loopSec+idx/runwayModels.length
   const cycle=Math.floor(raw),ph=raw-cycle
   const prevZ=m.root.position.z,prevX=m.root.position.x
   let z=-halfLen,x=idx%2?.24:-.24,ang=0,posing=false
   if(ph<.40){
    // Graceful walk out from backstage to pose mark (~0.95 m/s)
    const u=ph/.40
    z=T.MathUtils.lerp(-halfLen,halfLen,u);x=-.22;ang=0
   }else if(ph<.56){
    // Front pose pause (2.6s) — slight graceful turns for photographers!
    const u=(ph-.40)/.16
    z=halfLen;x=-.12+sin(u*pi)*.12;ang=sin(u*pi*2)*.42;posing=true
    if(m.posedCycle!==cycle){
     m.posedCycle=cycle
     if(t-lastFlashAt>700){
      lastFlashAt=t;window.sfx?.play('flash')
      runwayFlashes.forEach((f,fi)=>{if(fi%2===idx%2)f.life=.95})
     }
     if(t-lastCheerAt>4500){lastCheerAt=t;window.sfx?.play('cheer')}
    }
   }else if(ph<.62){
    // Smooth 180° pivot turn
    const u=(ph-.56)/.06
    z=halfLen;x=T.MathUtils.lerp(-.12,.24,u);ang=u*pi
   }else if(ph<.96){
    // Poised return walk
    const u=(ph-.62)/.34
    z=T.MathUtils.lerp(halfLen,-halfLen,u);x=.24;ang=pi
   }else{
    // Backstage turn
    const u=(ph-.96)/.04
    z=-halfLen;x=T.MathUtils.lerp(.24,-.22,u);ang=pi+u*pi
   }
   if(idx===0)leadZ=z
   m.root.position.set(x,0,z)
   const moved=Math.hypot(x-prevX,z-prevZ)
   avatar(m,posing?0:moved,dt,ang)
   setExpression(m,posing?'excited':'happy')
   if(posing){
    // Confident fashion-week hip pose & smiling head turn
    m.arms[0].rotation.z=-.38;m.elbows[0].rotation.x=-.82
    m.arms[1].rotation.z=.22;m.elbows[1].rotation.x=-.28
    m.torso.rotation.y=.18*sin(t*.004+idx)
    m.head.rotation.y=-.14*sin(t*.004+idx)
   }
  })
  // Sweeping volumetric spotlights tracking runway + pulsing flashes
  runwayBeams.forEach((b,i)=>{
   const sweepX=sin(t*.0014+i*1.6)*.55
   const sweepZ=i<2?leadZ*.55:cos(t*.0012+i)*1.3*zScale
   b.pivot.rotation.z=Math.atan2(sweepX-b.baseX,3.55)*.65
   b.pivot.rotation.x=-Math.atan2(sweepZ-b.baseZ,3.55)*.55
   b.mat.opacity=(showHere?.15:.0)*runwayRoll*(.82+.18*sin(t*.005+i))
  })
  for(const f of runwayFlashes){
   f.life=Math.max(0,f.life-dt*3.8)
   f.mat.opacity=f.life*runwayRoll*.85
   f.mesh.scale.setScalar(.18+f.life*.22)
  }
 }
 for(let i=particles.length-1;i>=0;i--){
 const p=particles[i];p.life-=dt*1.35
 p.m.position.x+=p.vx*dt;p.m.position.y+=p.vy*dt;p.m.position.z+=p.vz*dt;p.vy-=2.1*dt
 p.m.material.opacity=Math.max(0,p.life)
 if(p.life<=0){scene.remove(p.m);p.m.material.dispose();particles.splice(i,1)}
 }
 showSpots();previewFrame(t)
 animatePeople(dt)
 for(const o of [...transitShoppers,...upperShoppers]){
  const av=o.av
  if(!av.cart)continue
  av.cart.root.visible=!av.seated
  if(!av.seated){av.bag.visible=false;carryBasket(av,av.cart)}
 }
 for(const av of [...walkers.values(),...transitShoppers.map(o=>o.av),...upperShoppers.map(o=>o.av)]){
  const cart=av.cart
  if(!cart?.offered||!av.root.visible||av.seated)continue
  const elapsed=performance.now()-cart.receivedAt
  cart.offered.visible=elapsed>=1100
  if(elapsed<1250){
   const target=new V(-.18,1.18,.46).multiplyScalar(cart.scale)
   target.lerp(cart.root.position,T.MathUtils.smoothstep(elapsed,520,1080))
   reach(av,'r',target,T.MathUtils.smoothstep(elapsed,0,350)*(1-T.MathUtils.smoothstep(elapsed,1050,1250)))
  }
 }
 if(!edit&&!ride&&data?.shop?.setup){
  const actors=[{av:pitchStaff},{av:streetPromoter},...transitShoppers,...upperShoppers,...staffAvatars.values(),
    ...[...walkers.values()].map(av=>({av})),...[...peers.values()].map(av=>({av,fixed:true}))]
  for(const st of staffAvatars.values()){
   const av=st.av
   av.carryBox=!!st.crateMount?.visible
   av.presenting=st.heldSku>=0
   if(av.carryBox)staffGrip(av,st.crateMount,true)
   else if(av.presenting)staffGrip(av,st.holdMount)
  }
  animateStock(t)
  separatePeople(actors,player,free)
 }
 for(const a of [...walkers.values(),...transitShoppers.map(o=>o.av),...upperShoppers.map(o=>o.av)]){
  if(!a.greeting)continue
  if(performance.now()<a.greeting){
   say(a,a.offerLine||'您好，想看看新款')
   const facing=Math.atan2(player.x-a.root.position.x,player.z-a.root.position.z)
   a.root.rotation.y+=Math.atan2(sin(facing-a.root.rotation.y),cos(facing-a.root.rotation.y))*Math.min(1,dt*12)
   if(a.declined)a.head.rotation.y=.4*sin(t*.012)
   else a.head.rotation.x=.16*sin(t*.009)
  }
  else{say(a,'');a.greeting=0;a.offerLine='';a.declined=false}
 }
 senseEntrance(dt)
 if(work.active()){
 for(let w of [...walkers.values(),...peers.values()]){
 const loc=camera.worldToLocal(w.root.position.clone().add(new V(0,1.15,0)))
 if(loc.z> -1.8&&Math.abs(loc.x)<1.1)w.root.visible=false
 }
 }
 // Fit the scanner, paper bag and customer in portrait, then restore the player's zoom (supports smooth portrait push-in!).
 const targetZoom=work.active()==='收银'?Math.min(1,camera.aspect*1.28):(shopZoom*portraitZoomTarget)
 const nextZoom=T.MathUtils.lerp(camera.zoom,targetZoom,Math.min(1,dt*8.5))
 if(Math.abs(camera.zoom-nextZoom)>.0008){camera.zoom=nextZoom;camera.updateProjectionMatrix()}
 const view=serviceCamera(dt)
 work.frame(t,dt)
 if(grip){if(!_cachedThought)_cachedThought=document.querySelector('#thought');if(_cachedThought)_cachedThought.hidden=true}
 updateHands(t,dt,held)
 updateOffer(t)
 // Keep only one nearby exchange readable. Hide plaques while people speak.
 let speaker=null,best=5.5
 const visibleLine=av=>{
  const line=av.speech||av.pitchLine
  if(!line)return
  line.visible=false
  if(!av.root.visible||work.active()||edit)return
  if(watching&&watching.av!==av&&watching.pitchTarget?.av!==av&&!watching.visit?.party.some(m=>m.o.av===av))return
  if(watching?.av===av&&av.pitchLine&&watching.pitchTimer<2.25)return
  const dist=view.position.distanceTo(av.root.position)
  if(dist>=best||dist<1.1)return
  const ndc=_renderNdc.copy(av.root.position);ndc.y+=line.position.y;ndc.project(view)
  if(ndc.z<0||ndc.z>1||Math.abs(ndc.x)>.82||Math.abs(ndc.y)>.73)return
  best=dist;speaker=line
 }
 for(const st of staffAvatars.values()){
  st.av.pitchLine=st.pitchBubble
  visibleLine(st.av)
  if(st.badge){
   const bd=view.position.distanceTo(st.av.root.position)
   const showBadge=!work.active()&&!edit&&!st.av.speech&&!st.pitchBubble&&bd>1.45&&bd<3.1
   st.badge.visible=showBadge
   if(showBadge){
    const bh=Math.min(.14,20*bd/(innerHeight*camera.projectionMatrix.elements[5]))
    st.badge.scale.set(bh*5.2,bh,1)
    st.badge.quaternion.copy(st.badge.parent.quaternion).invert().multiply(view.quaternion)
   }
  }
 }
 for(const av of walkers.values())visibleLine(av)
 for(const o of transitShoppers)visibleLine(o.av)
 for(const o of upperShoppers)visibleLine(o.av)
 if(speaker){
  // Cap angular size as the camera approaches the speaker.
  const height=Math.min(.21,26*best/(innerHeight*camera.projectionMatrix.elements[5]))
  speaker.scale.set(height*6,height,1)
  speaker.quaternion.copy(speaker.parent.quaternion).invert().multiply(view.quaternion)
  speaker.visible=true
 }
 // Smooth 2.2m whisper proximity-driven reveal for ALL interior plaques & rack price tags (zero long-range game-UI clutter!)
 const wp=_renderWp
 for(const list of [proximityLabels,decorProxLabels]){
  for(const pl of list){
   if(!pl.mesh.parent)continue
   pl.mesh.getWorldPosition(wp)
   const dist=view.position.distanceTo(wp)
   const want=(!work.active()&&!edit&&dist<pl.maxDist)?1:0
   pl.cur=T.MathUtils.lerp(pl.cur,want,1-Math.exp(-10*dt))
   pl.mesh.visible=pl.cur>.04
   if(pl.mesh.visible)pl.mesh.scale.set(pl.w*pl.cur,pl.h*pl.cur,(pl.d??1)*pl.cur)
  }
 }
 camera.visible=!watching
 if(!covered){
  if(++shadowFrameTick%(lowMemory?8:4)===0)R.shadowMap.needsUpdate=true
  reflectShop(view,t);renderStore(view)
  countStoreFrame(t)
 }
 if(pendingRestoreAck){pendingRestoreAck=false;contextRestores++}
 camera.visible=true
 renderFrame=requestAnimationFrame(render)
}
renderFrame=requestAnimationFrame(render)
function exitEdit(){
 edit=false;sel=-1;document.body.classList.remove('editing')
 rebuild(data.shop.layout,data.shop.theme)
}
const actions={
 watchEmployee,
 takeFromRack(i){
  if(sample){window.feedback('手里已捧着「'+sample.name+'」，请先递给顾客或放回');return}
  const racks=hit.filter(a=>a.k===i).sort((a,b)=>{
   const da=(b.displayedCount>0?1:0)-(a.displayedCount>0?1:0)
   return da||Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z)
  })
  const rack=racks[0]
  if(!rack){window.feedback('当前楼层未摆放该款货架，请先到装修布局配架');return}
  const spot=rackFrontSpot(rack)
  const name=window.itemName(i)
  pitchGuide={sku:i,name,rack,spot,arrived:false,aimed:false}
  const dist=Math.hypot(player.x-spot[0],player.z-spot[1])
  if(dist<.42){
   pitchGuide.arrived=true
   stopMotion()
   faceTarget('推销',rack.x,1.24,rack.z,true)
   pitchGuide.aimed=true
   window.feedback('已正对「'+name+'」货架！按住衣服向下划拉，或轻点衣服拿样')
  }else{
   actions.goto(spot[0],spot[1])
   window.feedback('正在自动走向「'+name+'」货架正面…')
  }
  updatePitchGuide(performance.now())
 },
 guideToInspectRack(){
  const stocked=hit.filter(a=>a.k>=0&&a.displayedCount>0).sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z))
  const rack=stocked[0]||hit.find(a=>a.k>=0)
  if(!rack){window.feedback('当前楼层暂无货架，可先按 B 打开全店 360° 检视总台');return false}
  const spot=rackFrontSpot(rack)
  actions.goto(spot[0],spot[1])
  const dist=Math.hypot(player.x-spot[0],player.z-spot[1])
  if(dist<.45){stopMotion();faceTarget('摊位',rack.x,1.24,rack.z,true)}
  window.feedback('已带您前往货架正面 · 走近后点左下角「🔍 检视 (V)」即可 360° 端详细节')
  return true
 },
 pitchState(){
  const r=pitchGuide?.rack||null
  let dot=null
  if(r){
   const dx=r.x-player.x,dz=r.z-player.z,len=Math.hypot(dx,dz)||1
   dot=Number(((sin(yaw)*dx+(-cos(yaw))*dz)/len).toFixed(4))
  }
  return {
   guideActive:!!pitchGuide,
   arrived:!!pitchGuide?.arrived,
   focusing:!!focusMove,
   sku:pitchGuide?.sku??null,
   rack:r?[r.x,r.z,r.w,r.d]:null,
   spot:pitchGuide?.spot||null,
   goalLen:goal.length,
   stopAt:stopAt?[stopAt.x,stopAt.z]:null,
   player:[Number(player.x.toFixed(3)),Number(player.z.toFixed(3))],
   dot,
   hasSample:!!sample,
   sampleName:sample?.name||null,
   offerOpen:!offerPanel.hidden,
   guideOpen:!pitchGuideEl.hidden
  }
 },
 canTellStory(){return !watching&&!sample&&!offering&&!edit&&!ride&&!grip&&!work.active()&&(data?.shop?.currentFloor??1)===1},
 update(d){
 if(data&&(data.room!=d.room||data.shop.day!=d.shop.day||data.at!==d.at||!!data.flagshipTrial?.active!==!!d.flagshipTrial?.active)){
 watchEmployee(null);dropSample();clearPitchGuide()
 stopMotion()
 for(let w of [...walkers.values(),...peers.values()])scene.remove(w.root)
 walkers.clear();peers.clear();edit=false;sel=-1;document.body.classList.remove('editing')
 player.set(0,1.61,4.27+(d.shop.expanded?3:0));yaw=0;pitch=-.19;goal=[]
 }
 if(!data&&!entryPose&&(d.shop.expanded||d.shop.scale))player.z+=(d.shop.scale>=2?6:3)
 const nextFl=d.shop.currentFloor??1
 if(data&&nextFl!==prevFloor){
  if(!ride){floorGlide=nextFl>prevFloor?-.85:.85;player.set(0,1.61,3.4);yaw=0;goal=[]}
  prevFloor=nextFl
 }
 prevFloor=nextFl
 data=d;receive(d.shop);syncStaff(d.shop);stamp=performance.now();work.update(d);updateBoard(d.shop);updatePoster(d.shop);applyLightMode(d.shop.lightMode??0)
 storyStars.forEach((m,idx)=>{const lit=d.shop.stories.includes(idx);m.material.color.set(lit?'#ffd76a':'#6a5c4a');m.material.emissive?.set(lit?'#8a5a10':'#000000')})
 if(!edit)rebuild(d.shop.layout,d.shop.theme)
 },
 work,
 preview,
 dress(id){if(sel>=0&&displayKinds.includes(draft[sel][0]))actions.assign(id);else window.showBuilder(draft,sel)},
 goto(x,z){
 stopAt={x,z};goal=route(player.x,player.z,x,z)
 },
 stop:stopMotion,
 recenter(){
  if(edit||work.active())return false
  cancelFocus();stopMotion()
  pitch=-.14
  const dx=-player.x,dz=player.z+2.6
  yaw=Math.hypot(dx,dz)>.35?Math.atan2(dx,dz):0
  return true
 },
 teleport(x,z,lookX=null,lookZ=null){
  if(edit||work.active()||grip)return false
  cancelFocus();stopMotion()
  let tx=Number(x)||0,tz=Number(z)||0
  if(!free(tx,tz)){
   const tries=[[0,0],[0,.55],[0,-.55],[.55,0],[-.55,0],[.55,.55],[-.55,.55]]
   const hitSpot=tries.find(([ox,oz])=>free(tx+ox,tz+oz))
   if(hitSpot){tx+=hitSpot[0];tz+=hitSpot[1]}
  }
  player.set(tx,1.61,tz)
  pitch=-.14
  if(lookX!=null&&lookZ!=null&&Math.hypot(lookX-tx,tz-lookZ)>.15){
   yaw=Math.atan2(lookX-tx,tz-lookZ)
  }else yaw=0
  return true
 },
 lessonPoint(name,sku){
  const station=stationViews[name]
  const rack=name==='rack'&&hit.filter(a=>a.k===sku).sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z))[0]
  const q=rack?new V(rack.x,1.52,rack.z):station?new V(...station.slice(3)):new V(BAY_X,1.05,BAY_Z)
  const eye=camera.worldToLocal(q.clone())
  q.project(camera)
  const side=eye.z>=0||Math.abs(q.x)>1?(eye.x<0?'左侧 · ':'右侧 · '):''
  return [side?(eye.x<0?0:innerWidth):(1+q.x)*innerWidth/2,side?innerHeight*.55:(1-q.y)*innerHeight/2,side]
 },
 rackPlace(i){
 let best=null
 for(let a of hit.filter(a=>a.k===i))for(let side of [1,-1]){
 let x=a.x+(a.w<.5?.75*side:0),z=a.z+(a.w<.5?0:.75*side)
 if(!free(x,z))continue
 let path=route(player.x,player.z,x,z),last=path.at(-1)||player
 if(Math.hypot(last.x-x,last.z-z)<.22&&(!best||path.length<best[2]))best=[x,z,path.length]
 }
 return best?best.slice(0,2):shoppingSpot(i,0).slice(0,2)
 },
 outside(){goal=route(player.x,player.z,0,6.65+depth)},
 byRack,showStock,
 getLightTune(){return {...lightTune}},
 setLightTune(patch={}){
  if(Number.isFinite(patch.temp))lightTune.temp=Math.max(0,Math.min(100,Math.round(patch.temp)))
  if(Number.isFinite(patch.bright))lightTune.bright=Math.max(55,Math.min(135,Math.round(patch.bright)))
  try{localStorage.setItem(LIGHT_TUNE_KEY,JSON.stringify(lightTune))}catch{}
  applyLightMode(appliedLight<0?0:appliedLight,true)
  return {...lightTune}
 },
 resetLightTune(){
  return actions.setLightTune({temp:50,bright:100})
 },
 pose(){return [player.x,player.z,yaw%(2*pi)].map(n=>n.toFixed(3))},
 castStatus(){
  const activeSkins=new Set()
  for(const st of staffAvatars.values())if(st.av?.skinKey)activeSkins.add(st.av.skinKey)
  for(const w of walkers.values())if(w?.skinKey)activeSkins.add(w.skinKey)
  for(const sw of streetWalkers)if(sw?.av?.skinKey)activeSkins.add(sw.av.skinKey)
  return {
   day:data?.shop?.day??1,
   floor:data?.shop?.currentFloor??1,
   floorsUnlocked:data?.shop?.floorsUnlocked??1,
   arrivalsCount:data?.shop?.arrivals?.length??0,
   servedCount:data?.shop?.served??0,
   loadedKeys:Object.keys(skinnedCharGLBs),
   activeSkins:[...activeSkins],
   mysteryUnlocked:mysteryGuestUnlocked(),
  }
 },
 fov:()=>camera.fov,zoom:()=>camera.zoom,
 setPortraitZoom(mul=1){portraitZoomTarget=clamp(Number(mul)||1,1,1.45)},
 nearbyActor(){
  if(work.active()||edit)return null
  const dir=new V();camera.getWorldDirection(dir)
  const fLen=Math.hypot(dir.x,dir.z)||1
  const fwdX=dir.x/fLen,fwdZ=dir.z/fLen
  let best=null,bestScore=99
  const evalActor=(av,meta,maxDist)=>{
   if(!av?.root?.visible)return
   const dx=av.root.position.x-player.x,dz=av.root.position.z-player.z
   const dist=Math.hypot(dx,dz)
   if(dist<0.45||dist>maxDist)return
   const dot=(dx*fwdX+dz*fwdZ)/dist
   if(dot<0.76)return
   const score=dist*(1.6-dot)
   if(score<bestScore){bestScore=score;best={...meta,dist:Number(dist.toFixed(2)),skinKey:av.skinKey||''}}
  }
  for(const st of staffAvatars.values()){
   const act=st.restockPhase==='carry_to_rack'?'搬箱前往货架补货':st.restockPhase==='stock_item'?'正在逐件整理上架':st.pitchPhase==='pitching'?'为顾客推介穿搭':st.role==='cashier'?'收银台值守迎宾':st.role==='tailor'?'裁缝台改衣量体':'巡店礼宾服务'
   evalActor(st.av,{kind:'staff',id:st.id,name:st.name,role:st.role,roleName:st.roleName,activity:act},st.role==='cashier'?5.6:3.8)
  }
  for(const [wid,w] of walkers){
   if(!w.entered)continue
   evalActor(w,{kind:'customer',id:String(wid),demoType:w.demoType,phase:w.routeKey||'浏览',isVip:w.skinKey==='hero_cust_qipao'||w.skinKey==='cust_mystery_vip'},3.1)
  }
  return best
 },
 edit(){document.querySelector('#merch').innerHTML=stockOptions();edit=true;draft=structuredClone(data.shop.layout);theme=data.shop.theme;actions.rev=data.shop.revision;goal=[];document.body.classList.add('editing');updateEdit()},
 rotate(){if(sel>=0){draft[sel][3]=(draft[sel][3]+1)%4;updateEdit()}},
 assign(id){
 if(sel<0||!displayKinds.includes(draft[sel][0]))return window.feedback('请先点选一组可陈列服装的货架或模特台')
 const why=ShopDisplay.reason(draft[sel][0],BD.CATALOG_200[data.shop.designs[id]?.kind??id])
 if(why)return window.feedback(why)
 draft[sel][4]=id;updateEdit()
 },
 add(k,id){
 const ownedQty=k<data.shop.owned.length?data.shop.owned[k]:(data.shop.extOwned?.[k]||0)
 if(draft.length>=18+depth*3||draft.filter(a=>Math.max(0,a[0]-2)===k).length>=ownedQty)return false
 const [x,z]=[[3,1],[-3,1],[-3,-1.5],[3,-1.5],[-3,3.5],[3,-1.5],[2.5,1.5],[-2.5,2],[2,5.5],[3.5,6],[-3.5,6],[3.5,8.5],[-3.5,8.5]].find(([x,z])=>!hit.some(a=>Math.abs(a.x-x)<2.2&&Math.abs(a.z-z)<1.5))||[3,1]
 const item=[k===0?0:k+2,x,z,0]
 if(displayKinds.includes(item[0])){
  const skus=data.shop.price.map((_,i)=>i).filter(i=>i>=6||data.shop.suppliers.includes(i))
  const valid=i=>i>=0&&!ShopDisplay.reason(item[0],BD.CATALOG_200[data.shop.designs[i]?.kind??i])
  const chosen=valid(id)?id:skus.find(valid)
  if(chosen!==undefined)item.push(chosen)
  else if(k===0){window.feedback('没有适合该衣架的款式');return true}
 }
 sel=draft.push(item)-1;updateEdit();return true
 },
 remove(){if(sel>=0){draft.splice(sel,1);sel=-1;updateEdit()}},
 theme(){theme=(theme+1)%10;updateEdit()},
 burst,
 triggerPitch(sku=-1){
  const list=[...staffAvatars.values()]
  const chosen=list.find(st=>st.role==='stylist')
  return chosen?triggerStaffPitch(chosen,sku):false
 },
 revert:exitEdit,
 payload(){return {action:'layout',items:draft,theme,revision:actions.rev}},
 perf(){
  const sorted=[...frameTimes].sort((a,b)=>a-b)
  const avg=sorted.length?sorted.reduce((s,v)=>s+v,0)/sorted.length:16.7
  const p95=sorted.length?sorted[Math.min(sorted.length-1,Math.floor(sorted.length*.95))]:16.7
  return {
   fps:Math.round(1000/Math.max(1,avg)),
   p95Ms:Number(p95.toFixed(1)),
   calls:R.info.render.calls,
   triangles:R.info.render.triangles,
   castLod:{...castStats},
   geometries:R.info.memory.geometries,
   textures:R.info.memory.textures,
   lowMemory,useBC1,
   labelCache:labels.size,
   clothCache:clothMaps.size,
   bootMs:Math.round(performance.now()-sceneBootAt),
   contextRestores,
   glbsLoaded:Object.keys(charGLBs).length+Object.keys(propGLBs).length
  }
 },
 debug(){return {reserved:displayItems.filter(a=>a.claim).length,rails:hit.map(h=>displayItems.filter(a=>a.slot===h.i&&a.node.visible).map(a=>a.k<0?a.inspectSku:a.k)),aligning:focusMove?.name||null,computer:furnishings.find(o=>o.userData.place==='电脑').localToWorld(new V(0,.39,.06)).project(camera).toArray(),exits:work.departing(),tags:priceTags.map(o=>o.getWorldPosition(new V()).project(camera).toArray()),pitch,eye:camera.position.toArray(),grip:!!grip,angle:grip?.angle,
 deliveries:deliveries.filter(m=>m.visible).map(o=>o.getWorldPosition(new V()).project(camera).toArray()),
 samples:displayItems.filter(a=>!a.claim).map(a=>a.node.localToWorld(new V(0,-.18,0)).project(camera).toArray()),yaw,player:player.toArray(),edit,sel,walkers:walkers.size,peers:peers.size,calls:R.info.render.calls,
 outfits:[...walkers].map(([id,w])=>({id,phase:w.routeKey,expr:w.expr||'happy',uv:w.faceMat?.map?.offset?.toArray()||null,basket:w.cart?.items.map(m=>m.k),pickup:w.cart?.pickup?.time,held:!!(w.cart?.pickup?.taken||w.cart?.items?.length||(w.selected&&!w.entered&&!w.changed)),worn:!!w.outfit?.worn.visible,entered:!!w.entered,visible:w.root.visible,service:w.kioskAction,bag:w.bag.visible,x:w.root.position.x,z:w.root.position.z})),
 expressions:{
  street:streetWalkers.map(sw=>({type:sw.av.demoType,expr:sw.av.expr,uv:sw.av.faceMat?.map?.offset?.toArray()||null})),
  staff:[...staffAvatars.values()].map(st=>({id:st.id,phase:st.pitchPhase,expr:st.av.expr,uv:st.av.faceMat?.map?.offset?.toArray()||null})),
  runway:runwayModels.map(m=>({type:m.demoType,expr:m.expr,uv:m.faceMat?.map?.offset?.toArray()||null}))
 },
 propsLoaded:Object.keys(propGLBs).sort(),
 crowd:[...walkers.values()].filter(w=>w.root.visible).map(w=>[w.root.position.x,w.root.position.z,w.routeKey])}}
}
const entryPose=window.firstFloor?.finish()
if(entryPose){
 player.x=entryPose.x;player.z=entryPose.z;yaw=entryPose.yaw;pitch=entryPose.pitch
 entryPose.pressed.forEach(code=>keys.add(code))
}
window.floor3d=actions
function swapAvatarGLB(oldAv,id,staff,forcedType,isCrowd=false,staffRole=''){
 const dt=forcedType||oldAv?.demoType
 const wantSkinned=pickSkinnedKey(id,staff,dt,isCrowd,staffRole)
 if(!oldAv)return oldAv
 if(oldAv.isSkinned&&(!wantSkinned||oldAv.skinKey===wantSkinned))return oldAv
 if(!wantSkinned&&(oldAv.isGLB||!charGLBs[dt]))return oldAv
 const parent=oldAv.root.parent||scene
 const pos=oldAv.root.position.clone(),rot=oldAv.root.rotation.clone(),vis=oldAv.root.visible,bagVis=!!oldAv.bag?.visible,prevExpr=oldAv.expr
 const next=person(id,staff,dt,isCrowd,staffRole)
 if(parent!==scene)parent.add(next.root)
 next.root.position.copy(pos);next.root.rotation.copy(rot);next.root.visible=vis
 if(next.bag)next.bag.visible=bagVis
 if(oldAv.cart){
  next.cart=oldAv.cart
  for(const node of [next.cart.root,next.cart.pickup?.model,next.cart.pickup?.fold]){
   if(node)next.root.add(node)
  }
  if(handoff?.av===oldAv)handoff.av=next
 }
 if(prevExpr)setExpression(next,prevExpr)
 releaseSeatSurface(oldAv)
 parent.remove(oldAv.root);clear(oldAv.root)
 return next
}
// Time-sliced avatar upgrade queue: prevents multi-second frame freezes when many GLB rigs arrive at once.
let avatarUpgradePending=false
function upgradeOneAvatar(){
 for(const [wid,w] of walkers){
  const want=pickSkinnedKey(wid,null,w.demoType)
  if((!w.isSkinned&&(want||(!w.isGLB&&charGLBs[w.demoType])))||(w.isSkinned&&want&&w.skinKey!==want)){
   const next=swapAvatarGLB(w,wid,null,w.demoType)
   next.routeKey='';next.path=[];next.lastTime=w.lastTime;next.started=w.started;next.cabinZ=w.cabinZ;next.spot=w.spot;next.spotKey=w.spotKey;next.pick=w.pick;next.entered=w.entered;next.selected=w.selected;next.changed=w.changed
   walkers.set(wid,next)
   return true
  }
 }
 for(const stObj of staffAvatars.values()){
  const want=pickSkinnedKey(20+stObj.idx,true,stObj.av.demoType,false,stObj.role)
  if((!stObj.av.isSkinned&&(want||(!stObj.av.isGLB&&charGLBs[stObj.av.demoType])))||(stObj.av.isSkinned&&want&&stObj.av.skinKey!==want)){
   const sku=stObj.heldSku
   const crateVis=!!stObj.crateMount?.visible
   clearStaffGarment(stObj)
   stObj.crateMount?.removeFromParent()
   stObj.av=swapAvatarGLB(stObj.av,20+stObj.idx,true,stObj.av.demoType,false,stObj.role)
   updateBadge(stObj,stObj.badgeSlot,stObj.badgeTitle)
   stObj.holdMount=group(stObj.av.elbows[0]||stObj.av.torso,.06,-.20,.22)
   stObj.crateMount=group(stObj.av.torso,0,1.08,.36)
   const carriedBox=parcel(stObj.crateMount)
   carriedBox.scale.setScalar(.66)
   stObj.crateMount.visible=crateVis
   if(sku>=0)mountStaffGarment(stObj,sku)
   return true
  }
 }
 {
  const wantProm=pickSkinnedKey(7,true,streetPromoter.demoType,false,'promoter')
  if((!streetPromoter.isSkinned&&(wantProm||(!streetPromoter.isGLB&&charGLBs[streetPromoter.demoType])))||(streetPromoter.isSkinned&&wantProm&&streetPromoter.skinKey!==wantProm)){
   mega.removeFromParent();promoterSign.removeFromParent()
   streetPromoter=swapAvatarGLB(streetPromoter,7,true,streetPromoter.demoType,false,'promoter')
   mega.visible=!streetPromoter.isSkinned
   if(!streetPromoter.isSkinned)(streetPromoter.elbows[1]||streetPromoter.torso).add(mega)
   streetPromoter.root.add(promoterSign)
   return true
  }
 }
 {
  const wantPitch=pickSkinnedKey(5,'推销顾问',pitchStaff.demoType,false,'stylist')
  if((!pitchStaff.isSkinned&&(wantPitch||(!pitchStaff.isGLB&&charGLBs[pitchStaff.demoType])))||(pitchStaff.isSkinned&&wantPitch&&pitchStaff.skinKey!==wantPitch)){
   pitchHold.removeFromParent();pitchSign.removeFromParent()
   pitchStaff=swapAvatarGLB(pitchStaff,5,'推销顾问',pitchStaff.demoType,false,'stylist')
   ;(pitchStaff.elbows[0]||pitchStaff.torso).add(pitchHold)
   pitchStaff.root.add(pitchSign)
   return true
  }
 }
 for(let i=0;i<streetWalkers.length;i++){
  const sw=streetWalkers[i],next=swapAvatarGLB(sw.av,30+i,null,sw.av.demoType,true)
  if(next!==sw.av){sw.av=next;return true}
 }
 for(let i=0;i<transitShoppers.length;i++){
  const ts=transitShoppers[i],next=swapAvatarGLB(ts.av,60+i,null,ts.av.demoType,true)
  if(next!==ts.av){ts.av=next;return true}
 }
 for(let i=0;i<upperShoppers.length;i++){
  const us=upperShoppers[i],next=swapAvatarGLB(us.av,42+i,null,us.av.demoType,true)
  if(next!==us.av){us.av=next;return true}
 }
 const runwayLabels=['✨ 高定女模','✨ 绅士男模','✨ 霓裳主秀'],runwayTypes=['woman','man','woman']
 for(let i=0;i<runwayModels.length;i++){
  const m=runwayModels[i],next=swapAvatarGLB(m,11+i*2,runwayLabels[i],runwayTypes[i],true)
  if(next!==m){
   if(!next.isSkinned){
    const hideNames=new Set(['Body','Skirt','Belt','Buckle','BlouseCollar','ShirtV','Tie','Sleeve_L','Sleeve_R','Shoulder_L','Shoulder_R'])
    next.torso.traverse(ch=>{if(hideNames.has(ch.name)||ch.name.startsWith('Btn_'))ch.visible=false})
    if(next.skirt)next.skirt.visible=false
    const [kind,col,spec]=runwayOutfits[i]
    const couture=garment(next.torso,kind,col,next.demoType==='man'?1.44:1.36,spec,true)
    couture.scale.setScalar(next.demoType==='man'?1.06:1.02)
   }
   next.root.scale.multiplyScalar(1.04)
   next.posedCycle=-1
   runwayModels[i]=next
   return true
  }
 }
 work.refreshAvatars?.()
 return false
}
let avatarUpgradeSkipped=0
function drainAvatarQueue(prevFrameMs){
 if(!avatarUpgradePending)return
 if(prevFrameMs>110&&++avatarUpgradeSkipped<6)return
 avatarUpgradeSkipped=0
 const t0=performance.now()
 const budget=prevFrameMs<28?8:4
 let done=0
 while(done<2&&(done===0||performance.now()-t0<budget)){
  if(!upgradeOneAvatar()){avatarUpgradePending=false;break}
  done++
 }
 if(done)markShadowsDirty()
}
upgradeReadyCB=()=>{avatarUpgradePending=true}
if(Object.keys(charGLBs).length>0||Object.keys(skinnedCharGLBs).length>0)upgradeReadyCB()
let propRefresh=0
const propNeedsFloorRebuild=k=>{
 if(!data)return false
 if(k==='rack')return layout.some(([fk])=>fk<=3||(BD.FIXTURES_60[Math.max(0,fk-2)]?.shape==='rack'))
 const shapeMap={jewelry_case:['jewelry_case','glass_case'],kiosk:['kiosk'],tea_bar:['tea','tea_bar'],mannequin:['mannequin','duo_mannequin'],island:['island'],mirror:['mirror'],photo_wall:['photo','photo_wall'],gacha:['gacha'],sofa:['sofa'],planter:['plant'],shoe_rack:['shoe_rack'],bag_rack:['bag_rack'],pants_rack:['pants_rack'],grid_shelf:['grid_shelf'],garment_cart:['garment_cart'],warehouse_rack:['warehouse_rack']}
 const shapes=shapeMap[k]
 if(!shapes)return true
 return layout.some(([fk])=>{
  const sh=BD.FIXTURES_60[Math.max(0,fk-2)]?.shape
  return shapes.includes(sh)||(k==='island'&&fk===6)||(k==='mannequin'&&fk===7)||(k==='kiosk'&&fk===8)||(k==='mirror'&&fk===11)||(k==='sofa'&&fk===10)||(k==='planter'&&fk===9)
 })
}
upgradePropCB=(k)=>{
 markShadowsDirty()
 if(k==='sg_shell'&&propGLBs.sg_shell){
  clear(archShell)
  const m=clonePropGLB(propGLBs.sg_shell)
  m.traverse(o=>{
   if(o.isMesh){
    o.receiveShadow=true
    o.castShadow=!/gypsum|ceiling|daylight|glass|led/i.test(o.name)
   }
  })
  archShell.add(m)
  // Twin warm recessed cove PointLights inside the back walnut display niches + FLEUR wall-wash + chandelier warm halo!
  for(const nx of [-2.34,2.34]){
   const nl=new T.PointLight(0xffdaa0,1.75,4.0,1.7);nl.position.set(nx,2.05,-4.35);archShell.add(nl)
  }
  for(const wx of [-0.75,0.75]){
   const wl=new T.PointLight(0xffe9ca,1.25,4.2,1.7);wl.position.set(wx,3.25,-4.05);archShell.add(wl)
  }
  const cl=new T.PointLight(0xffe4b8,1.55,7.8,1.6);cl.position.set(0,2.85,-0.85);archShell.add(cl)
  if(data)backdrop(theme)
 }else if(k==='counter'&&propGLBs.counter){
  clear(archCounter)
  const m=clonePropGLB(propGLBs.counter);m.scale.set(1.26,1.04,1.08);groundObject(m,0);m.position.set(0,m.position.y,-3.48)
  // Hide decorative tabletop props inside counter GLB so interactive phone/book/PC/bell never clip or overlap!
  m.traverse(o=>{if(o.isMesh&&/register|cash|fold|garment|bag|kraft|key|display|screen|drawer|paper/i.test(o.name))o.visible=false})
  archCounter.add(m)
  if(propGLBs.scanner){const sc=clonePropGLB(propGLBs.scanner);sc.name='idleCounterScanner';sc.position.set(0.56,1.075,-3.14);sc.rotation.y=-0.35;archCounter.add(sc)}
  shadows(archCounter)
 }else if(k==='chandelier'&&propGLBs.chandelier){
  clear(archChandelier)
  for(const z of [-1.19,1.58]){const m=clonePropGLB(propGLBs.chandelier);m.scale.set(1.28,1.15,1.28);m.position.set(0,3.8,z);archChandelier.add(m)}
 }else if(k==='fitting_room'&&propGLBs.fitting_room){
  clear(archFitting)
  for(let i=0;i<2;i++){
   const m=clonePropGLB(propGLBs.fitting_room);m.scale.set(1.0,1.06,1.0);groundObject(m,0);m.position.set(3.05+i*1.45,m.position.y,-4.14)
   // Hide static curtain inside GLB so the animated oatmeal-linen curtains never clip/overlap!
   m.traverse(o=>{if(o.isMesh&&/curtain|drape/i.test(o.name))o.visible=false})
   archFitting.add(m)
  }
  shadows(archFitting)
 }else if(k==='tailor_bench'&&propGLBs.tailor_bench){
  clear(archTailor)
  const m=clonePropGLB(propGLBs.tailor_bench);m.scale.set(1.12,1.04,1.08);groundObject(m,0);m.position.set(-3.76,m.position.y,-3.89)
  // Hide static decorative sewing machine inside tailor desk GLB so the live animated Blender sewing machine never overlaps!
  m.traverse(o=>{if(o.isMesh&&/machine|sew|wheel|needle/i.test(o.name))o.visible=false})
  archTailor.add(m);shadows(archTailor)
 }else if(k==='facade'&&propGLBs.facade){
  clear(archFacade)
  const m=clonePropGLB(propGLBs.facade);m.scale.set(1.52,1.38,1.0);m.position.set(0,0,5);archFacade.add(m);shadows(archFacade)
 }else if(k==='streetlamp'&&propGLBs.streetlamp){
  clear(archStreetLamps)
  for(const lx of [-12.5,-6.2,6.2,12.5]){const m=groundObject(clonePropGLB(propGLBs.streetlamp),0);m.position.set(lx,m.position.y,7.05);archStreetLamps.add(m)}
  shadows(archStreetLamps)
 }else if(k==='bench'&&propGLBs.bench){
  clear(archBenches)
  for(const bx of [-3.4,3.4]){const m=groundObject(clonePropGLB(propGLBs.bench),0);m.position.set(bx,m.position.y,7.05);m.rotation.y=pi;archBenches.add(m)}
  shadows(archBenches)
 }else if(['escalator','elevator'].includes(k)&&data){
  backdrop(theme)
 }else if(['rack','jewelry_case','kiosk','tea_bar','mannequin','island','mirror','photo_wall','gacha','sofa','planter','shoe_rack','bag_rack','pants_rack','grid_shelf','garment_cart','warehouse_rack'].includes(k)&&data&&!edit&&!grip&&propNeedsFloorRebuild(k)){
  if(!propRefresh)propRefresh=setTimeout(()=>{
   propRefresh=0
   if(!data||edit||grip)return
   signature=''
   rebuild(data.shop.layout,data.shop.theme)
  },220)
 }
}
for(const k of Object.keys(propGLBs))upgradePropCB(k)
// Proximity-Only Single-Item 360° Inspect Studio Bridge API (read-only!)
function isWorldVisible(o){
 let cur=o
 while(cur){if(!cur.visible)return false;cur=cur.parent}
 return true
}
function isDescendantOf(obj,root){
 let cur=obj
 while(cur){if(cur===root)return true;cur=cur.parent}
 return false
}
window.__fleurStudioAPI={
 buildInspectEntry(item){
  if(!data?.shop||!item)return null
  const s=data.shop
  const deptNames=['女装区','男装区','童装区','饰包鞋区','珠宝高定']
  const sku=item.k>=0?item.k:(item.inspectSku>=0?item.inspectSku:-1)
  if(sku>=0){
   if(item.k<0&&!(sku<6?s.suppliers:s.extUnlocked)?.includes(sku))return null
   const spec=item.k>=0?s.designs?.[sku]||null:null
   const isOrig=sku>=6&&spec&&typeof spec==='object'
   const catItem=BD?.CATALOG_200?.[sku]||null
   const kind=isOrig?(spec.kind??0):(sku<6?sku:(catItem?.kind??0))
   const name=isOrig?(spec.name||window.itemName?.(sku)||'原创高定'):(catItem?.name||window.itemName?.(sku)||shortNames[sku%6]||'精品单品')
   const price=(sku<6||isOrig)?(s.price?.[sku]??catItem?.price??98):(s.extPrice?.[String(sku)]??catItem?.price??98)
   const onShelf=(sku<6||isOrig)?(s.shelf?.[sku]??0):(s.extShelf?.[String(sku)]??0)
   const stock=onShelf+((sku<6||isOrig)?(s.stock?.[sku]??0):(s.extStock?.[String(sku)]??0))
   const col=isOrig?(spec.color||palettes[sku%6][0]):(catItem?.color||palettes[sku%6][0])
   const tags=[]
   if(isOrig)tags.push('品牌原创高定')
   else if(catItem){
    tags.push(sku<6?'核心精选':(deptNames[catItem.dept]||'精品单品'))
    if(catItem.sub)tags.push(catItem.sub)
    if(catItem.season)tags.push(catItem.season)
   }else tags.push('巴黎左岸静奢','主打成衣')
   const fixObj=catItem?.fix!==undefined?BD?.FIXTURES_60?.[catItem.fix]:null
   return {
    mode:'sku',sku,name,price,onShelf,stock,kind,color:col,spec,catalogItem:catItem,
    code:isOrig?('ORIG-'+(sku-5)):(catItem?.code||('F0'+(sku+1))),
    shape:isOrig?['tee','skirt','qipao','gown','coat','hanfu'][kind]:null,
    tags,fixtureHint:fixObj?.name||'法式拱形黄铜衣架',node:item.node
   }
  }
  return {
   mode:'mesh',sku:-1,name:item.label||'货架精选单品',price:null,onShelf:1,stock:1,
   color:'#c2a584',tags:['实体货架展品','精雕陈列单品'],fixtureHint:'精品展架',node:item.node
  }
 },
 getNearbyRackInspectTarget(){
  if(!data?.shop||work.active()||edit)return null
  if(grip?.a)return this.buildInspectEntry(grip.a)
  const pool=inspectOnlyItems.length?displayItems.concat(inspectOnlyItems):displayItems
  const visiblePool=pool.filter(it=>it.node&&it.node.parent&&isWorldVisible(it.node))
  if(!visiblePool.length)return null
  // Multi-ray 9-point crosshair cone locked STRICTLY to the aimed fixture (never jumps to a different rack!)
  const conePts=[[0,0],[0.032,0],[-0.032,0],[0,0.038],[0,-0.038],[0.022,0.028],[-0.022,0.028],[0.022,-0.028],[-0.022,-0.028]]
  ray.setFromCamera({x:0,y:0},camera)
  const centerDecorHits=ray.intersectObject(decor,true).filter(h=>isWorldVisible(h.object)&&!h.object.material?.transparent)
  // Identify the EXACT top-level fixture directly under center crosshair (if within 4.0m)
  let aimedFixture=null
  if(centerDecorHits.length&&centerDecorHits[0].distance<=4.0){
   aimedFixture=centerDecorHits[0].object
   while(aimedFixture.parent&&aimedFixture.parent!==decor)aimedFixture=aimedFixture.parent
  }
  const sameFixturePool=aimedFixture?visiblePool.filter(it=>isDescendantOf(it.node,aimedFixture)):[]
  const searchPool=sameFixturePool.length?sameFixturePool:visiblePool
  let best=null,bestDist=4.0
  for(const [nx,ny] of conePts){
   ray.setFromCamera({x:nx,y:ny},camera)
   const penalty=(nx===0&&ny===0)?0:0.15
   for(const item of searchPool){
    const hits=ray.intersectObject(item.node,true)
    if(!hits.length)continue
    const rawD=hits[0].distance
    if(rawD>4.0)continue
    let fixtureRoot=item.node
    while(fixtureRoot.parent&&fixtureRoot.parent!==decor)fixtureRoot=fixtureRoot.parent
    const blocker=centerDecorHits.find(ch=>!isDescendantOf(ch.object,fixtureRoot))
    if(blocker&&rawD>blocker.distance+0.28)continue
    const score=rawD+penalty
    if(score<bestDist){bestDist=score;best=item}
   }
   if(best&&nx===0&&ny===0&&bestDist<3.2)break
  }
  if(!best&&sameFixturePool.length){
   // Aimed at a valid fixture's frame/shelf: pick the closest item ON THAT EXACT FIXTURE ONLY!
   const hitPt=centerDecorHits[0].point,cen=new V(),tmpBox=new T.Box3()
   let bestD=Infinity
   for(const item of sameFixturePool){
    tmpBox.setFromObject(item.node)
    if(tmpBox.isEmpty())item.node.getWorldPosition(cen)
    else tmpBox.getCenter(cen)
    const d=cen.distanceTo(hitPt)
    if(d<bestD){bestD=d;best=item}
   }
  }
  if(!best&&!aimedFixture){
   // Only when NOT aiming at any rack, gently lock to closest item strictly directly ahead (<= 2.2m, dot >= 0.72)
   const pPos=new V(player.x,1.25,player.z),cen=new V(),camDir=new V(),tmpBox=new T.Box3()
   camera.getWorldDirection(camDir)
   let bestScore=Infinity
   for(const item of visiblePool){
    tmpBox.setFromObject(item.node)
    if(tmpBox.isEmpty())continue
    tmpBox.getCenter(cen)
    const dd=cen.distanceTo(pPos)
    if(dd>2.2)continue
    const dir=cen.clone().sub(camera.position).normalize()
    const dot=dir.dot(camDir)
    if(dot<0.72)continue
    const score=dd+(1-dot)*2.4
    if(score<bestScore){bestScore=score;best=item}
   }
  }
  return best?this.buildInspectEntry(best):null
 },
 getAllCatalogItems(){
  const s=data?.shop||{}
  const deptNames=['核心精选','女装区','男装区','童装区','饰包鞋区','珠宝高定']
  const list=[]
  const cat200=BD?.CATALOG_200||[]
  for(let i=0;i<cat200.length;i++){
   const it=cat200[i]
   const uiDept=i<6?0:((it.dept??0)+1) // 0:核心6, 1:女装, 2:男装, 3:童装, 4:饰包鞋, 5:珠宝
   const price=(i<6?s.price?.[i]:s.extPrice?.[String(i)])??it.price??98
   const onShelf=(i<6?s.shelf?.[i]:s.extShelf?.[String(i)])??0
   const inStock=(i<6?s.stock?.[i]:s.extStock?.[String(i)])??0
   const tags=[deptNames[uiDept]||'精品单品']
   if(it.sub)tags.push(it.sub)
   if(it.season)tags.push(it.season)
   const fixObj=it.fix!==undefined?BD?.FIXTURES_60?.[it.fix]:null
   list.push({
    locked:!(i<6?s.suppliers:s.extUnlocked)?.includes(i),uid:'cat-'+i,mode:'sku',sku:i,name:it.name,code:it.code||('S'+String(i).padStart(3,'0')),
    dept:uiDept,deptName:deptNames[uiDept]||'精品单品',
    price,onShelf,stock:onShelf+inStock,kind:i<6?i:(it.kind??0),
    color:it.color||'#b89f86',spec:i<6?(s.designs?.[i]||null):null,
    catalogItem:it,shape:null,
    tags,fixtureHint:fixObj?.name||'法式精品陈列架'
   })
  }
  // Append player's custom original studio designs (i >= 6 in s.designs) with unique uid so they NEVER collide with U01/U02!
  if(Array.isArray(s.designs)){
   for(let i=6;i<s.designs.length;i++){
    const sp=s.designs[i]
    if(!sp||typeof sp!=='object')continue
    const price=s.price?.[i]??168,onShelf=s.shelf?.[i]??0,inStock=s.stock?.[i]??0
    list.unshift({
     uid:'orig-'+i,mode:'sku',sku:i,name:sp.name||('原创高定 #'+(i-5)),code:'ORIG-'+(i-5),
     dept:6,deptName:'原创高定',price,onShelf,stock:onShelf+inStock,
     kind:sp.kind??0,color:sp.color||'#b5463a',spec:sp,
     catalogItem:{id:-100-i,name:sp.name||'原创高定',color:sp.color||'#b5463a',dept:0},
     shape:['tee','skirt','qipao','gown','coat','hanfu'][sp.kind??0],
     tags:['原创设计工坊','限量手绘高定'],fixtureHint:'法式拱形黄铜衣架'
    })
   }
  }
  return list
 }
}
window.dispatchEvent(new Event('floorready'))
