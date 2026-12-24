import {loadGLB,cloneCharacterGLB,clonePropGLB,groundObject} from './glb.js'
import {sampleModel} from './samples.js'
import {createWorkshop} from './workshop.js'
import * as T from './three.module.min.js'
// Non-blocking progressive preload of Blender 4.2 character & boutique GLB assets (upgrades live scene per-model immediately!)
const GLB_VER='19'
const charGLBs={},propGLBs={}
let upgradeReadyCB=null,upgradePropCB=null
for(const k of ['woman','man','boy','girl']){
 loadGLB(new URL('./models/char_'+k+'.glb?v='+GLB_VER,import.meta.url).href)
  .then(g=>{charGLBs[k]=g;upgradeReadyCB?.()})
  .catch(e=>console.warn('GLB character load fallback:',k,e))
}
for(const k of ['facade','counter','chandelier','rack','arch_rack','double_rack','round_rack','kids_rack','cabinet','arch_cabinet','table','step_stand','jewelry_case','fitting_room','tailor_bench','kiosk','tea_bar','mannequin','island','mirror','streetlamp','bench','photo_wall','gacha','sofa','planter','scarf_stand','vintage_trunk','jute_rug','gift_boxes','sketch_frame','spool_rack','sewing_machine','retro_pc','scanner_gun','pos_terminal','bell_phone','steamer','ribbon_rack']){
 loadGLB(new URL('./models/prop_'+k+'.glb?v='+GLB_VER,import.meta.url).href)
  .then(g=>{propGLBs[k]=g;upgradePropCB?.(k)})
  .catch(e=>console.warn('GLB boutique prop fallback:',k,e))
}
const canvas=document.querySelector('#world'), R=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
R.toneMapping=T.AgXToneMapping||T.ACESFilmicToneMapping
R.toneMappingExposure=.96
R.outputColorSpace=T.SRGBColorSpace
const scene=new T.Scene(), camera=new T.PerspectiveCamera(70,1,.035,65), ray=new T.Raycaster()
scene.background=new T.Color(0xe8dfd2)
scene.fog=new T.FogExp2(0xede5d8,.0042)
const pi=Math.PI, sin=Math.sin,cos=Math.cos, clamp=T.MathUtils.clamp, V=T.Vector3
const maxAniso=Math.min(16,R.capabilities.getMaxAnisotropy?.()||8)

// =============================================================================
// ARCHVIZ 1K PHOTOGRAPHIC PBR & COUTURE V3 GARMENT ASSET PIPELINE
// (Pure frontend visual upgrade — 0 gameplay/story/coordinate changes!)
// =============================================================================
const pbrLoader=new T.TextureLoader()
const fleurPBR={}
const coutureTemplates=new Map()
const COUTURE_KEYS=['Garment_TerracottaFloral','Garment_LinenMidi','Garment_CableCardigan','Garment_PleatedDress','Garment_CamelTrench','Garment_SageVest']
const mirrorMatRegistry=new Set()
const archNicheSlots=[]
const archNicheGarments=new T.Group()
const sunbeamUniforms=[]
let mirrorEnvRT=null,mirrorCaptureTimer=null,coutureReadyCB=null

function loadPBRTex(file,{srgb=true,repeat=true,rx=1,ry=1,flipY=true,channel=0}={}){
 const t=pbrLoader.load(new URL('./assets/fleur_pbr/'+file,import.meta.url).href,()=>{t.needsUpdate=true;scheduleMirrorCapture()})
 t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace
 t.wrapS=t.wrapT=repeat?T.RepeatWrapping:T.ClampToEdgeWrapping
 t.repeat.set(rx,ry);t.flipY=flipY;t.anisotropy=maxAniso
 if(channel>0)t.channel=channel
 return t
}
fleurPBR.oakAlb=loadPBRTex('oak_herringbone_albedo.jpg',{rx:4.8,ry:4.0})
fleurPBR.oakNorm=loadPBRTex('oak_herringbone_normal.jpg',{srgb:false,rx:4.8,ry:4.0})
fleurPBR.oakRough=loadPBRTex('oak_herringbone_rough.jpg',{srgb:false,rx:4.8,ry:4.0})
fleurPBR.oakBayAlb=loadPBRTex('oak_herringbone_albedo.jpg',{rx:4.8,ry:1.2})
fleurPBR.oakBayNorm=loadPBRTex('oak_herringbone_normal.jpg',{srgb:false,rx:4.8,ry:1.2})
fleurPBR.oakBayRough=loadPBRTex('oak_herringbone_rough.jpg',{srgb:false,rx:4.8,ry:1.2})
fleurPBR.plasterAlb=loadPBRTex('venetian_plaster_albedo.jpg',{rx:2.0,ry:1.4})
fleurPBR.plasterNorm=loadPBRTex('venetian_plaster_normal.jpg',{srgb:false,rx:2.0,ry:1.4})
fleurPBR.plasterRough=loadPBRTex('venetian_plaster_rough.jpg',{srgb:false,rx:2.0,ry:1.4})
fleurPBR.marbleAlb=loadPBRTex('calacatta_marble_albedo.jpg',{rx:1.5,ry:1.2})
fleurPBR.marbleNorm=loadPBRTex('calacatta_marble_normal.jpg',{srgb:false,rx:1.5,ry:1.2})
fleurPBR.marbleRough=loadPBRTex('calacatta_marble_rough.jpg',{srgb:false,rx:1.5,ry:1.2})
fleurPBR.walnutAlb=loadPBRTex('walnut_wood_albedo.jpg',{rx:1.6,ry:1.6})
fleurPBR.walnutNorm=loadPBRTex('walnut_wood_normal.jpg',{srgb:false,rx:1.6,ry:1.6})
fleurPBR.walnutRough=loadPBRTex('walnut_wood_rough.jpg',{srgb:false,rx:1.6,ry:1.6})
fleurPBR.velvetAlb=loadPBRTex('sage_velvet_albedo.jpg',{rx:2.2,ry:2.4})
fleurPBR.velvetNorm=loadPBRTex('sage_velvet_normal.jpg',{srgb:false,rx:2.2,ry:2.4})
fleurPBR.velvetRough=loadPBRTex('sage_velvet_rough.jpg',{srgb:false,rx:2.2,ry:2.4})
fleurPBR.linenAlb=loadPBRTex('washed_linen_albedo.jpg',{rx:1,ry:1,flipY:false})
fleurPBR.linenNorm=loadPBRTex('washed_linen_normal.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.linenRough=loadPBRTex('washed_linen_rough.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.knitAlb=loadPBRTex('cable_knit_albedo.jpg',{rx:1,ry:1,flipY:false})
fleurPBR.knitNorm=loadPBRTex('cable_knit_normal.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.knitRough=loadPBRTex('cable_knit_rough.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.terraAlb=loadPBRTex('terracotta_linen_albedo.jpg',{rx:1,ry:1,flipY:false})
fleurPBR.terraNorm=loadPBRTex('terracotta_linen_normal.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.terraRough=loadPBRTex('terracotta_linen_rough.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.twillAlb=loadPBRTex('trench_twill_albedo.jpg',{rx:1,ry:1,flipY:false})
fleurPBR.twillNorm=loadPBRTex('trench_twill_normal.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.twillRough=loadPBRTex('trench_twill_rough.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.pleatAlb=loadPBRTex('ivory_pleat_albedo.jpg',{rx:1,ry:1,flipY:false})
fleurPBR.pleatNorm=loadPBRTex('ivory_pleat_normal.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.pleatRough=loadPBRTex('ivory_pleat_rough.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.jacqAlb=loadPBRTex('sage_jacquard_albedo.jpg',{rx:1,ry:1,flipY:false})
fleurPBR.jacqNorm=loadPBRTex('sage_jacquard_normal.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.jacqRough=loadPBRTex('sage_jacquard_rough.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.eucTex=loadPBRTex('eucalyptus_atlas.png',{repeat:false,flipY:true})
fleurPBR.juteTex=loadPBRTex('jute_rug.png',{repeat:false,flipY:true})
fleurPBR.juteNorm=loadPBRTex('jute_rug_normal.jpg',{srgb:false,repeat:false,flipY:true})
fleurPBR.facadeTex=loadPBRTex('paris_facade.jpg',{repeat:false,flipY:true})
// Realistic Human Skin, Editorial Face UV & Parisian Floral Sundress PBR Maps (1024px)
fleurPBR.skinAlb=loadPBRTex('human_skin_albedo.jpg',{rx:2.4,ry:2.4,flipY:false})
fleurPBR.skinNorm=loadPBRTex('human_skin_normal.jpg',{srgb:false,rx:2.4,ry:2.4,flipY:false})
fleurPBR.skinRough=loadPBRTex('human_skin_rough.jpg',{srgb:false,rx:2.4,ry:2.4,flipY:false})
fleurPBR.floralAlb=loadPBRTex('floral_dress_albedo.jpg',{rx:2.2,ry:2.2,flipY:false})
fleurPBR.floralNorm=loadPBRTex('floral_dress_normal.jpg',{srgb:false,rx:2.2,ry:2.2,flipY:false})
fleurPBR.floralRough=loadPBRTex('floral_dress_rough.jpg',{srgb:false,rx:2.2,ry:2.2,flipY:false})
fleurPBR.faceReal={
 woman:loadPBRTex('face_woman_real.jpg?v=12',{repeat:false,flipY:false}),
 man:loadPBRTex('face_man_real.jpg?v=12',{repeat:false,flipY:false}),
 girl:loadPBRTex('face_girl_real.jpg?v=12',{repeat:false,flipY:false}),
 boy:loadPBRTex('face_boy_real.jpg?v=12',{repeat:false,flipY:false}),
}
fleurPBR.lmMainShellV3=loadPBRTex('lm_main_shell_v3.jpg?v=16',{repeat:false,flipY:true,channel:1})
// Dedicated world-scaled 1:1 PBR copies for Cycles Dual-UV fleur_main_shell_v3.glb (UV0 is already world-scaled!)
fleurPBR.shellOakAlb=loadPBRTex('oak_herringbone_albedo.jpg',{rx:1,ry:1,flipY:false})
fleurPBR.shellOakNorm=loadPBRTex('oak_herringbone_normal.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.shellOakRough=loadPBRTex('oak_herringbone_rough.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.shellPlasterAlb=loadPBRTex('venetian_plaster_albedo.jpg',{rx:1,ry:1,flipY:false})
fleurPBR.shellPlasterNorm=loadPBRTex('venetian_plaster_normal.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.shellPlasterRough=loadPBRTex('venetian_plaster_rough.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.shellMarbleAlb=loadPBRTex('calacatta_marble_albedo.jpg',{rx:1,ry:1,flipY:false})
fleurPBR.shellMarbleNorm=loadPBRTex('calacatta_marble_normal.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.shellMarbleRough=loadPBRTex('calacatta_marble_rough.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.shellWalnutAlb=loadPBRTex('walnut_wood_albedo.jpg',{rx:1,ry:1,flipY:false})
fleurPBR.shellWalnutNorm=loadPBRTex('walnut_wood_normal.jpg',{srgb:false,rx:1,ry:1,flipY:false})
fleurPBR.shellWalnutRough=loadPBRTex('walnut_wood_rough.jpg',{srgb:false,rx:1,ry:1,flipY:false})

// Shared Couture V3 Hardware & Bespoke PBR Cloth Materials (with Cycles Vertex-AO COLOR_0!)
const coutureHangerWalnut=new T.MeshPhysicalMaterial({map:fleurPBR.walnutAlb,normalMap:fleurPBR.walnutNorm,normalScale:new T.Vector2(.7,.7),roughnessMap:fleurPBR.walnutRough,roughness:.42,clearcoat:.32,clearcoatRoughness:.28,vertexColors:true,envMapIntensity:.92})
const coutureHangerBrass=new T.MeshStandardMaterial({color:'#d8b36a',roughness:.18,metalness:.95,envMapIntensity:1.85})
const coutureHornBtn=new T.MeshPhysicalMaterial({color:'#432717',roughness:.18,metalness:.04,clearcoat:.85,clearcoatRoughness:.14,vertexColors:true,envMapIntensity:1.25})
const couturePearlBtn=new T.MeshPhysicalMaterial({color:'#f7f1e6',roughness:.14,metalness:.06,clearcoat:.90,clearcoatRoughness:.10,iridescence:.45,vertexColors:true,envMapIntensity:1.35})
const coutureSageKnot=new T.MeshPhysicalMaterial({color:'#6e866c',map:fleurPBR.jacqAlb,normalMap:fleurPBR.jacqNorm,normalScale:new T.Vector2(.85,.85),roughness:.68,sheen:.72,sheenColor:new T.Color('#bcd1b9'),vertexColors:true})
const coutureClothCache=new Map()
function getCoutureClothMat(kind,tintHex=''){
 const key=kind+':'+(tintHex||'')
 if(coutureClothCache.has(key))return coutureClothCache.get(key)
 const presets=[
  {map:fleurPBR.terraAlb,normalMap:fleurPBR.terraNorm,roughnessMap:fleurPBR.terraRough,ns:1.12,r:.90,sh:.60,shr:.76,sc:'#ebb49d',col:'#ffffff'},
  {map:fleurPBR.linenAlb,normalMap:fleurPBR.linenNorm,roughnessMap:fleurPBR.linenRough,ns:1.05,r:.92,sh:.56,shr:.80,sc:'#fcf5e8',col:'#f5efe4'},
  {map:fleurPBR.knitAlb,normalMap:fleurPBR.knitNorm,roughnessMap:fleurPBR.knitRough,ns:1.28,r:.96,sh:.66,shr:.85,sc:'#f8f0e2',col:'#ffffff'},
  {map:fleurPBR.pleatAlb,normalMap:fleurPBR.pleatNorm,roughnessMap:fleurPBR.pleatRough,ns:1.35,r:.80,sh:.66,shr:.66,sc:'#faf4e8',col:'#ffffff'},
  {map:fleurPBR.twillAlb,normalMap:fleurPBR.twillNorm,roughnessMap:fleurPBR.twillRough,ns:1.18,r:.78,sh:.48,shr:.72,sc:'#e6d2b5',col:'#ffffff'},
  {map:fleurPBR.jacqAlb,normalMap:fleurPBR.jacqNorm,roughnessMap:fleurPBR.jacqRough,ns:1.22,r:.76,sh:.64,shr:.64,sc:'#c8d9c5',col:'#ffffff'},
 ]
 const p=presets[kind%6]
 const col=new T.Color(p.col)
 if(tintHex){
  const tc=new T.Color(tintHex),hsl={h:0,s:0,l:0};tc.getHSL(hsl)
  // Softly blend player dye tint while keeping photorealistic fabric texture crisp!
  tc.setHSL(hsl.h,Math.min(.42,hsl.s),Math.max(.36,Math.min(.92,hsl.l+.14)))
  col.lerp(tc,.58)
 }
 const m=new T.MeshPhysicalMaterial({
  color:col,map:p.map,normalMap:p.normalMap,normalScale:new T.Vector2(p.ns,p.ns),
  roughnessMap:p.roughnessMap,roughness:p.r,sheen:p.sh,sheenRoughness:p.shr,sheenColor:new T.Color(p.sc),
  vertexColors:true,side:T.DoubleSide,envMapIntensity:.54
 })
 coutureClothCache.set(key,m)
 return m
}
const eucBotanicalMat=new T.MeshStandardMaterial({map:fleurPBR.eucTex,alphaTest:.36,side:T.DoubleSide,roughness:.70,metalness:0,envMapIntensity:.55})
const juteRugMat=new T.MeshStandardMaterial({map:fleurPBR.juteTex,normalMap:fleurPBR.juteNorm,normalScale:new T.Vector2(.8,.8),alphaTest:.32,roughness:.96,metalness:0,envMapIntensity:.32})
const stackPBRMats=[
 new T.MeshPhysicalMaterial({map:fleurPBR.knitAlb,normalMap:fleurPBR.knitNorm,normalScale:new T.Vector2(.95,.95),roughnessMap:fleurPBR.knitRough,roughness:.95,sheen:.62,sheenColor:new T.Color('#f7efe2'),envMapIntensity:.42}),
 new T.MeshPhysicalMaterial({color:'#f4ede1',map:fleurPBR.linenAlb,normalMap:fleurPBR.linenNorm,normalScale:new T.Vector2(.7,.7),roughnessMap:fleurPBR.linenRough,roughness:.92,sheen:.52,sheenColor:new T.Color('#faf3e6'),envMapIntensity:.42}),
 new T.MeshPhysicalMaterial({color:'#a4b69f',map:fleurPBR.linenAlb,normalMap:fleurPBR.linenNorm,normalScale:new T.Vector2(.7,.7),roughnessMap:fleurPBR.linenRough,roughness:.92,sheen:.55,sheenColor:new T.Color('#d2dfd0'),envMapIntensity:.42}),
 new T.MeshPhysicalMaterial({color:'#dfd1bc',map:fleurPBR.linenAlb,normalMap:fleurPBR.linenNorm,normalScale:new T.Vector2(.7,.7),roughnessMap:fleurPBR.linenRough,roughness:.92,sheen:.50,sheenColor:new T.Color('#efe4d0'),envMapIntensity:.42}),
 new T.MeshPhysicalMaterial({map:fleurPBR.velvetAlb,normalMap:fleurPBR.velvetNorm,normalScale:new T.Vector2(.7,.7),roughnessMap:fleurPBR.velvetRough,roughness:.84,sheen:.85,sheenColor:new T.Color('#a7bfa7'),envMapIntensity:.48}),
]
function buildEucalyptusBouquet(parent,x,y,z,scale=1){
 const uRanges=[[0.04,0.31],[0.33,0.67],[0.69,0.96]]
 const pos=[],uvs=[],idx=[]
 let vBase=0
 for(let bi=0;bi<11;bi++){
  const [u0,u1]=uRanges[bi%3]
  const ang=(bi/11)*pi*2+sin(bi*7.3)*.22
  const tilt=bi>2?(.22+(bi%4)*.11):(.06+(bi%3)*.06)
  const hLen=(.36+(bi%3)*.065)*scale,wCard=hLen*.45
  const ca=cos(ang),sa=sin(ang),twist=ang+sin(bi*4.1)*.52
  const tx=-sin(twist),tz=cos(twist),rows=4
  for(let ri=0;ri<=rows;ri++){
   const t=ri/rows
   const rad=(t*sin(tilt)+.15*t*t)*hLen
   const vy=y+t*cos(tilt)*hLen-.05*t*t*hLen
   const cx=x+ca*rad,cz=z+sa*rad
   const hw=wCard*.5*(.65+.45*sin(t*pi))
   pos.push(cx-tx*hw,vy,cz-tz*hw, cx+tx*hw,vy,cz+tz*hw)
   uvs.push(u0,t, u1,t)
  }
  for(let ri=0;ri<rows;ri++){
   const a=vBase+ri*2,b=a+1,c=a+2,d=a+3
   idx.push(a,b,d, a,d,c)
  }
  vBase+=(rows+1)*2
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
 geo.setIndex(idx);geo.computeVertexNormals()
 const m=new T.Mesh(geo,eucBotanicalMat);m.userData.noBatch=true;parent.add(m);return m
}
const v5PropMatCache=new Map()
function getV5PropMat(mn,hasAO){
 const key=mn+(hasAO?':ao':'')
 if(v5PropMatCache.has(key))return v5PropMatCache.get(key)
 let m=null
 if(mn==='Mat_V5_Walnut'){
  m=new T.MeshPhysicalMaterial({color:'#c8a686',map:fleurPBR.shellWalnutAlb,normalMap:fleurPBR.shellWalnutNorm,normalScale:new T.Vector2(.62,.62),roughnessMap:fleurPBR.shellWalnutRough,roughness:.44,clearcoat:.24,clearcoatRoughness:.32,vertexColors:hasAO,envMapIntensity:.92})
 }else if(mn==='Mat_V5_Oak'){
  m=new T.MeshPhysicalMaterial({color:'#efe0c8',map:fleurPBR.shellOakAlb,normalMap:fleurPBR.shellOakNorm,normalScale:new T.Vector2(.52,.52),roughnessMap:fleurPBR.shellOakRough,roughness:.56,clearcoat:.16,clearcoatRoughness:.38,vertexColors:hasAO,envMapIntensity:.78})
 }else if(mn==='Mat_V5_Marble'){
  m=new T.MeshPhysicalMaterial({color:'#ffffff',map:fleurPBR.shellMarbleAlb,normalMap:fleurPBR.shellMarbleNorm,normalScale:new T.Vector2(.30,.30),roughnessMap:fleurPBR.shellMarbleRough,roughness:.24,clearcoat:.46,clearcoatRoughness:.18,vertexColors:hasAO,envMapIntensity:1.12})
 }else if(mn==='Mat_V5_Plaster'){
  m=new T.MeshStandardMaterial({color:'#f4ede2',map:fleurPBR.shellPlasterAlb,normalMap:fleurPBR.shellPlasterNorm,normalScale:new T.Vector2(.34,.34),roughnessMap:fleurPBR.shellPlasterRough,roughness:.88,metalness:0,vertexColors:hasAO,envMapIntensity:.48})
 }else if(mn==='Mat_V5_Brass'){
  m=new T.MeshStandardMaterial({color:'#e0c27e',roughness:.22,metalness:.93,vertexColors:hasAO,envMapIntensity:1.75})
 }else if(mn==='Mat_V5_AntiqueBrass'){
  m=new T.MeshStandardMaterial({color:'#c69f58',roughness:.30,metalness:.90,vertexColors:hasAO,envMapIntensity:1.52})
 }else if(mn==='Mat_V5_Linen'||mn==='Mat_V5_LinenSage'||mn==='Mat_V5_LinenOat'){
  const col=mn==='Mat_V5_LinenSage'?'#a4b7a0':(mn==='Mat_V5_LinenOat'?'#dfd0b8':'#f4ede0')
  m=new T.MeshPhysicalMaterial({color:col,map:fleurPBR.linenAlb,normalMap:fleurPBR.linenNorm,normalScale:new T.Vector2(.82,.82),roughnessMap:fleurPBR.linenRough,roughness:.91,sheen:.55,sheenRoughness:.80,sheenColor:new T.Color('#f7f0e2'),vertexColors:hasAO,envMapIntensity:.46})
 }else if(mn==='Mat_V5_Knit'){
  m=new T.MeshPhysicalMaterial({color:'#f6efe3',map:fleurPBR.knitAlb,normalMap:fleurPBR.knitNorm,normalScale:new T.Vector2(1.05,1.05),roughnessMap:fleurPBR.knitRough,roughness:.95,sheen:.64,sheenRoughness:.84,sheenColor:new T.Color('#faf2e4'),vertexColors:hasAO,envMapIntensity:.44})
 }else if(mn==='Mat_V5_Velvet'){
  m=new T.MeshPhysicalMaterial({color:'#b4c7b4',map:fleurPBR.velvetAlb,normalMap:fleurPBR.velvetNorm,normalScale:new T.Vector2(.70,.70),roughnessMap:fleurPBR.velvetRough,roughness:.84,sheen:.88,sheenRoughness:.54,sheenColor:new T.Color('#c2d6c2'),vertexColors:hasAO,envMapIntensity:.52})
 }else if(mn==='Mat_V5_Ceramic'){
  m=new T.MeshPhysicalMaterial({color:'#efe7da',roughness:.58,metalness:.02,clearcoat:.22,clearcoatRoughness:.42,vertexColors:hasAO,envMapIntensity:.72})
 }else if(mn==='Mat_V5_WarmLED'){
  m=new T.MeshStandardMaterial({color:'#fff8e8',emissive:'#ffe8bd',emissiveIntensity:1.25,roughness:.20,metalness:0})
 }
 if(m)v5PropMatCache.set(key,m)
 return m
}
function upgradePropPBR(root){
 root.traverse(o=>{
  if(!o.isMesh||!o.material)return
  const mn=o.material.name||''
  const hasAO=!!o.geometry?.attributes?.color
  if(mn.startsWith('Mat_V5_')){
   const vm=getV5PropMat(mn,hasAO)
   if(vm){o.material=vm;o.castShadow=true;o.receiveShadow=true;return}
  }
  if(hasAO&&!o.material.vertexColors){o.material.vertexColors=true;o.material.needsUpdate=true}
  if(/Mat_(Walnut|Wood|Oak)/i.test(mn)){
   o.material.map=fleurPBR.walnutAlb;o.material.normalMap=fleurPBR.walnutNorm;o.material.normalScale=new T.Vector2(.58,.58)
   o.material.roughnessMap=fleurPBR.walnutRough;o.material.roughness=.54;o.material.color.set('#b89578')
   o.material.needsUpdate=true
  }else if(/Mat_.*Marble/i.test(mn)){
   o.material.map=fleurPBR.marbleAlb;o.material.normalMap=fleurPBR.marbleNorm;o.material.normalScale=new T.Vector2(.28,.28)
   o.material.roughnessMap=fleurPBR.marbleRough;o.material.roughness=.34;o.material.color.set('#ffffff')
   o.material.needsUpdate=true
  }else if(/Mat_Velvet/i.test(mn)){
   o.material.map=fleurPBR.velvetAlb;o.material.normalMap=fleurPBR.velvetNorm;o.material.normalScale=new T.Vector2(.65,.65)
   o.material.roughnessMap=fleurPBR.velvetRough;o.material.roughness=.84;o.material.color.set('#b4c7b4')
   o.material.needsUpdate=true
  }else if(/Mat_Linen/i.test(mn)){
   o.material.map=fleurPBR.linenAlb;o.material.normalMap=fleurPBR.linenNorm;o.material.normalScale=new T.Vector2(.55,.55)
   o.material.roughnessMap=fleurPBR.linenRough;o.material.roughness=.90;o.material.needsUpdate=true
  }else if(mn==='Mat_Mirror'){
   o.material.color.set('#f0eee8');o.material.roughness=.035;o.material.metalness=.96;o.material.envMapIntensity=1.35
   if(mirrorEnvRT)o.material.envMap=mirrorEnvRT.texture
   mirrorMatRegistry.add(o.material);o.material.needsUpdate=true
  }
 })
}
function scheduleMirrorCapture(){
 clearTimeout(mirrorCaptureTimer)
 mirrorCaptureTimer=setTimeout(()=>{
  if(contextLost||!mirrorMatRegistry.size)return
  try{
   if(!mirrorEnvRT)mirrorEnvRT=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
   const cc=new T.CubeCamera(.2,28,mirrorEnvRT)
   cc.position.set(0.4,1.55,0.2)
   scene.add(cc);cc.update(R,scene);scene.remove(cc)
   for(const mm of mirrorMatRegistry){mm.envMap=mirrorEnvRT.texture;mm.needsUpdate=true}
  }catch{}
 },280)
}
loadGLB(new URL('./models/fleur_garments_v2.glb?v=16',import.meta.url).href).then(pack=>{
 for(const ch of pack.children)coutureTemplates.set(ch.name,ch)
 coutureReadyCB?.()
}).catch(e=>console.warn('Couture V3 garments fallback:',e))
const mats=new Map(),cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,18,12),rod=new T.CylinderGeometry(1,1,1,16)
// Procedural Architectural Parisian Studio IBL Environment Map for tactile brass, marble, walnut, glass & linen reflections
function makeStudioEnv(renderer){
 const pmrem=new T.PMREMGenerator(renderer)
 const envScene=new T.Scene()
 envScene.background=new T.Color(0x52483c)
 const addPanel=(col,x,y,z,w,h,d,em=1)=>{
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:new T.Color(col).multiplyScalar(em)}))
  m.position.set(x,y,z);envScene.add(m)
 }
 // Warm Parisian ceiling skylight + tall sunlit right-wall French windows + storefront sky + plaster & oak bounce
 addPanel(0xfff6e4,0,6.8,0,13,.4,13,2.8)
 addPanel(0xfff9ee,7.8,2.8,1.2,.4,5.2,9.5,4.2)
 addPanel(0xfff5e0,0,3.2,8.8,11,5.2,.4,3.4)
 addPanel(0xf5ead8,-7.2,2.6,-1,.4,4.8,10,1.75)
 addPanel(0xf3e7d4,0,2.6,-7.5,11,4.8,.4,1.55)
 addPanel(0x9e7750,0,-5.5,0,16,.4,16,1.10)
 const rt=pmrem.fromScene(envScene,.028)
 pmrem.dispose()
 return rt.texture
}
let studioEnv=makeStudioEnv(R)
scene.environment=studioEnv
scene.environmentIntensity=.56
// Route B Upgrade: Replace procedural box IBL with real photographed Poly Haven CC0 warm sunlit interior HDRI!
pbrLoader.load(new URL('./assets/fleur_pbr/paris_studio_env.jpg?v=14',import.meta.url).href,envTex=>{
 try{
  envTex.colorSpace=T.SRGBColorSpace
  envTex.mapping=T.EquirectangularReflectionMapping
  const pmrem=new T.PMREMGenerator(R)
  pmrem.compileEquirectangularShader()
  const rt=pmrem.fromEquirectangular(envTex)
  pmrem.dispose();envTex.dispose()
  studioEnv?.dispose?.()
  studioEnv=rt.texture
  scene.environment=studioEnv
  scene.environmentIntensity=.62
  scheduleMirrorCapture()
 }catch(e){console.warn('PolyHaven IBL fallback:',e)}
})
const sceneBootAt=performance.now()
let contextLost=false,contextRestores=0
const frameTimes=[]
canvas.addEventListener('webglcontextlost',e=>{
 e.preventDefault();contextLost=true
 window.feedback?.('⏳ 正在恢复 3D 画面…')
},false)
canvas.addEventListener('webglcontextrestored',()=>{
 contextLost=false;contextRestores++
 try{studioEnv?.dispose?.();studioEnv=makeStudioEnv(R);scene.environment=studioEnv}catch{}
 scene.traverse(o=>{
  const ms=Array.isArray(o.material)?o.material:[o.material]
  for(const m of ms){
   if(!m)continue
   if(m.map)m.map.needsUpdate=true
   if(m.bumpMap)m.bumpMap.needsUpdate=true
   m.needsUpdate=true
  }
 })
 last=performance.now()
 requestAnimationFrame(render)
 window.feedback?.('✨ 3D 画面已恢复')
},false)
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
   roughness:isGold?.22:isInk?.34:isHair?.56:isSkin?.62:c===walnut?.44:.68,
   metalness:isGold?.84:isInk?.28:isHair?.02:0,
   envMapIntensity:isGold?1.45:isInk?1.1:isHair?.42:isSkin?.38:.65
  }))
 }
 return mats.get(c)
}
const gold='#c29855',ink='#272623',cream='#f6efe2',walnut='#684126',oak='#ae8257',sage='#1f4038',white='#faf5eb'
const palettes=[
 ['#ad6b55','#c9917a','#e2c3ae','#ede2d0','#f2eadc','#8f5349','#ba7c67','#d6ab96'],
 ['#3f5569','#576f83','#7f939e','#c5d0cd','#6d818b','#334759','#5d7488','#96a7ae'],
 ['#9e7b57','#e3cfb0','#c8a97e','#876548','#bda180','#6e5749','#b89167','#dcc49f'],
 ['#b8959e','#dfd0d5','#9c7a86','#ece2da','#836673','#c8adb6','#b39ba4','#e4d4d9'],
 ['#2c4a41','#4d695e','#798979','#3c4c44','#ae9e85','#223933','#5e786d','#939f8f'],
 ['#d5dbd9','#b7c6c9','#829aa1','#e8dfd0','#9eb2b6','#617b83','#c6d2d5','#e0e6e5']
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
function oval(p,c,x,y,z,w,h,d){return mesh(p,ball,c,x,y,z,w,h,d)}
function cyl(p,c,x,y,z,w,h,d=w){return mesh(p,rod,c,x,y,z,w,h,d)}
function link(p,c,a,b,r){
 let x=new V(...a),y=new V(...b),m=cyl(p,c,...x.clone().lerp(y,.5).toArray(),r,x.distanceTo(y))
 m.quaternion.setFromUnitVectors(new V(0,1,0),y.sub(x).normalize());return m
}
const profiles=new Map()
function form(p,c,points,x=0,y=0,z=0,depth=.65){
 let id=points.join()
 if(!profiles.has(id))profiles.set(id,new T.LatheGeometry(points.map(([a,b])=>new T.Vector2(a,b)),36))
 return mesh(p,profiles.get(id),c,x,y,z,1,1,depth)
}
function texture(w,h,paint){
 let el=document.createElement('canvas');el.width=w;el.height=h;paint(el.getContext('2d'),w,h)
 let t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;t.anisotropy=maxAniso;return t
}
const plane=new T.PlaneGeometry(1,1),labels=new Map(),proximityLabels=[]
const linenSignBgs=new Set(['#1c443c','#1e4d42','#1f4038','#253a34','#174a43','#1a443b','#1a473e','#18352f','#1b3932','#215145','#24584f','#254d40','#5c3b20','#5c3522','#6b3c22','#753721','#664124','#6a3d24','#6d2638'])
function label(p,text,x,y,z,w,h,bg='',fg='#ffedc0',family='Georgia'){
 const toLinen=bg&&linenSignBgs.has(bg.toLowerCase())
 const effBg=toLinen?'#faf6ec':bg
 const effFg=toLinen?'#23201b':fg
 let id=[text,w,h,effBg,effFg].join()
 if(!labels.has(id)){
 let map=texture(1024,Math.max(64,Math.round(1024*h/w)),(ctx,W,H)=>{
 ctx.clearRect(0,0,W,H)
 if(effBg){
  const r=Math.min(H*.28,W*.09)
  ctx.beginPath();ctx.roundRect(4,4,W-8,H-8,r)
  ctx.fillStyle=effBg;ctx.fill()
  if(toLinen){
   ctx.strokeStyle='#c69753';ctx.lineWidth=Math.max(4,H*.042)
   ctx.beginPath();ctx.roundRect(ctx.lineWidth,ctx.lineWidth,W-ctx.lineWidth*2,H-ctx.lineWidth*2,Math.max(2,r-2));ctx.stroke()
   ctx.strokeStyle='#e4d5b7';ctx.lineWidth=Math.max(2,H*.018)
   ctx.beginPath();ctx.roundRect(ctx.lineWidth*2.4,ctx.lineWidth*2.4,W-ctx.lineWidth*4.8,H-ctx.lineWidth*4.8,Math.max(2,r-5));ctx.stroke()
  }else{
   const sheen=ctx.createLinearGradient(0,0,0,H*.55)
   sheen.addColorStop(0,'rgba(255,244,214,.14)');sheen.addColorStop(1,'rgba(255,244,214,0)')
   ctx.fillStyle=sheen;ctx.fill()
   ctx.strokeStyle='#c69753aa';ctx.lineWidth=Math.max(4,H*.042)
   ctx.beginPath();ctx.roundRect(ctx.lineWidth,ctx.lineWidth,W-ctx.lineWidth*2,H-ctx.lineWidth*2,Math.max(2,r-2));ctx.stroke()
  }
 }
 ctx.shadowColor=toLinen?'rgba(255,255,255,.35)':'rgba(12,9,5,.42)';ctx.shadowBlur=toLinen?0:H*.09;ctx.shadowOffsetY=toLinen?0:H*.035
 ctx.fillStyle=effFg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 '+H*.56+'px '+family+',"Songti SC","PingFang SC","Microsoft YaHei",sans-serif'
 ctx.fillText(text,W/2,H*.53,W*.88)
 })
 labels.set(id,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
 }
 return mesh(p,plane,labels.get(id),x,y,z,w,h)
}
function proxLabel(p,text,x,y,z,w,h,bg='',fg='#ffedc0',maxDist=3.4){
 const m=label(p,text,x,y,z,w,h,bg,fg)
 m.userData.racked=true
 proximityLabels.push({mesh:m,w,h,maxDist,cur:0})
 return m
}
const blur=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(256,256,c=>{
 let g=c.createRadialGradient(128,128,0,128,128,128);g.addColorStop(0,'#2416097a');g.addColorStop(.45,'#2e1e1042');g.addColorStop(.78,'#3a281818');g.addColorStop(1,'#503c2800');c.fillStyle=g;c.fillRect(0,0,256,256)
})})
const floorAOMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(64,256,c=>{
 const g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,'rgba(32,20,10,.26)');g.addColorStop(.45,'rgba(38,24,12,.09)');g.addColorStop(1,'rgba(48,32,16,0)');c.fillStyle=g;c.fillRect(0,0,64,256)
})})
const lightPoolMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,map:texture(256,256,c=>{
 const g=c.createRadialGradient(128,128,0,128,128,128);g.addColorStop(0,'rgba(255,235,192,.14)');g.addColorStop(.55,'rgba(255,224,168,.06)');g.addColorStop(1,'rgba(255,220,160,0)');c.fillStyle=g;c.fillRect(0,0,256,256)
})})
function shade(p,x,z,w,d,y=.012){mesh(p,plane,blur,x,y,z,w,d).rotation.x=-pi/2}
function heightMapToNormal(canvasEl,strength=1.35,rx=1,ry=1){
 const w=canvasEl.width,h=canvasEl.height,src=canvasEl.getContext('2d').getImageData(0,0,w,h).data
 const out=document.createElement('canvas');out.width=w;out.height=h
 const ctx=out.getContext('2d'),dst=ctx.createImageData(w,h)
 const s=(x,y)=>src[(((y+h)%h)*w+((x+w)%w))*4]/255
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const dx=(s(x+1,y-1)+2*s(x+1,y)+s(x+1,y+1)-(s(x-1,y-1)+2*s(x-1,y)+s(x-1,y+1)))*strength
  const dy=(s(x-1,y+1)+2*s(x,y+1)+s(x+1,y+1)-(s(x-1,y-1)+2*s(x,y-1)+s(x+1,y-1)))*strength
  const l=Math.hypot(dx,dy,1)||1,i=(y*w+x)*4
  dst.data[i]=((-dx/l)*.5+.5)*255;dst.data[i+1]=((-dy/l)*.5+.5)*255;dst.data[i+2]=((1/l)*.5+.5)*255;dst.data[i+3]=255
 }
 ctx.putImageData(dst,0,0)
 const t=new T.CanvasTexture(out);t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=maxAniso;return t
}
function grain(isWood){
 const map=texture(512,512,(c,W,H)=>{
  if(isWood){
   c.fillStyle='#8b5c39';c.fillRect(0,0,W,H)
   for(let y=0;y<H;y++){
    const b=sin(y*.05)*12+sin(y*.18)*5
    c.fillStyle=`rgb(${(134+b)|0},${(88+b*.65)|0},${(54+b*.42)|0})`;c.fillRect(0,y,W,1)
   }
   for(let j=0;j<1200;j++){
    c.fillStyle=j%3?'rgba(42,22,10,.14)':'rgba(222,178,132,.09)'
    c.fillRect(Math.random()*W,Math.random()*H,45+Math.random()*140,1.4)
   }
  }else{
   // True Parisian Smoked White-Oak Herringbone Parquet (muted natural European oak)
   c.fillStyle='#9a7955';c.fillRect(0,0,W,H)
   const cols=8,rows=16,cw=W/cols,rh=H/rows
   for(let r=-2;r<rows+2;r++){
    for(let col=0;col<cols;col++){
     const even=col%2===0,shade=((r*37+col*19)%21)-10
     const bR=154+shade,bG=123+shade*.80,bB=90+shade*.60
     c.save();c.beginPath()
     const x0=col*cw,y0=r*rh+(even?0:rh*.5)
     if(even){c.moveTo(x0,y0);c.lineTo(x0+cw,y0+rh);c.lineTo(x0+cw,y0+rh*2);c.lineTo(x0,y0+rh)}
     else{c.moveTo(x0,y0+rh);c.lineTo(x0+cw,y0);c.lineTo(x0+cw,y0+rh);c.lineTo(x0,y0+rh*2)}
     c.closePath();c.fillStyle=`rgb(${bR|0},${bG|0},${bB|0})`;c.fill()
     c.strokeStyle='rgba(58,38,20,.30)';c.lineWidth=1.4;c.stroke();c.restore()
    }
   }
   for(let i=0;i<1500;i++){
    c.fillStyle=i%2?'rgba(58,38,20,.055)':'rgba(235,214,182,.055)'
    c.fillRect(Math.random()*W,Math.random()*H,16+Math.random()*38,1.2)
   }
  }
 })
 map.wrapS=map.wrapT=T.RepeatWrapping
 return map
}
const hbHeightCanvas=(()=>{
 const el=document.createElement('canvas');el.width=256;el.height=256
 const c=el.getContext('2d'),cols=8,rows=16,cw=256/cols,rh=256/rows
 c.fillStyle='#c4c4c4';c.fillRect(0,0,256,256);c.strokeStyle='#383838';c.lineWidth=2
 for(let r=-2;r<rows+2;r++)for(let col=0;col<cols;col++){
  const even=col%2===0,x0=col*cw,y0=r*rh+(even?0:rh*.5)
  c.beginPath()
  if(even){c.moveTo(x0,y0);c.lineTo(x0+cw,y0+rh);c.lineTo(x0+cw,y0+rh*2);c.lineTo(x0,y0+rh)}
  else{c.moveTo(x0,y0+rh);c.lineTo(x0+cw,y0);c.lineTo(x0+cw,y0+rh);c.lineTo(x0,y0+rh*2)}
  c.closePath();c.stroke()
 }
 return el
})()
const hbNormal=heightMapToNormal(hbHeightCanvas,1.38,3.5,2.92)
const hbRoughTex=(()=>{
 const el=document.createElement('canvas');el.width=256;el.height=256
 const c=el.getContext('2d'),cols=8,rows=16,cw=256/cols,rh=256/rows
 c.fillStyle='#5c5c5c';c.fillRect(0,0,256,256)
 for(let r=-2;r<rows+2;r++)for(let col=0;col<cols;col++){
  const even=col%2===0,x0=col*cw,y0=r*rh+(even?0:rh*.5),v=82+((r*29+col*13)%26)
  c.fillStyle=`rgb(${v},${v},${v})`;c.beginPath()
  if(even){c.moveTo(x0,y0);c.lineTo(x0+cw,y0+rh);c.lineTo(x0+cw,y0+rh*2);c.lineTo(x0,y0+rh)}
  else{c.moveTo(x0,y0+rh);c.lineTo(x0+cw,y0);c.lineTo(x0+cw,y0+rh);c.lineTo(x0,y0+rh*2)}
  c.closePath();c.fill();c.strokeStyle='#cfcfcf';c.lineWidth=2.2;c.stroke()
 }
 const t=new T.CanvasTexture(el);t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(3.5,2.92);t.anisotropy=maxAniso;return t
})()
const plasterCanvas=(()=>{
 const el=document.createElement('canvas');el.width=256;el.height=256
 const c=el.getContext('2d');c.fillStyle='#808080';c.fillRect(0,0,256,256)
 for(let i=0;i<600;i++){const v=(124+Math.random()*8)|0;c.fillStyle=`rgba(${v},${v},${v},.14)`;c.fillRect(Math.random()*256,Math.random()*256,14+Math.random()*28,3+Math.random()*8)}
 return el
})()
const plasterNormal=heightMapToNormal(plasterCanvas,.14,1,1)
const plasterCreamMap=texture(512,512,(c,W,H)=>{
 const bg=c.createLinearGradient(0,0,0,H)
 bg.addColorStop(0,'#f6f1e7');bg.addColorStop(.55,'#f3ece0');bg.addColorStop(1,'#eee5d6')
 c.fillStyle=bg;c.fillRect(0,0,W,H)
 for(let i=0;i<160;i++){
  const warm=i%2===0,x=Math.random()*W,y=Math.random()*H,rad=48+Math.random()*110
  const g=c.createRadialGradient(x,y,4,x,y,rad)
  g.addColorStop(0,warm?'rgba(255,250,242,.11)':'rgba(226,214,196,.08)');g.addColorStop(1,'rgba(0,0,0,0)')
  c.fillStyle=g;c.beginPath();c.arc(x,y,rad,0,pi*2);c.fill()
 }
});plasterCreamMap.wrapS=plasterCreamMap.wrapT=T.RepeatWrapping;plasterCreamMap.repeat.set(1,1)
const marbleMap=texture(512,512,(c,W,H)=>{
 c.fillStyle='#f6f2ea';c.fillRect(0,0,W,H)
 for(let i=0;i<22;i++){
  c.strokeStyle=i%3?'rgba(154,145,134,.20)':'rgba(196,176,144,.16)';c.lineWidth=1+Math.random()*2.6;c.beginPath()
  let x=Math.random()*W,y=0;c.moveTo(x,y)
  while(y<H){x+=(Math.random()-.45)*44;y+=22+Math.random()*26;c.lineTo(x,y)}
  c.stroke()
 }
});marbleMap.wrapS=marbleMap.wrapT=T.RepeatWrapping;marbleMap.repeat.set(1.6,1.2)
const plasterCreamMat=new T.MeshStandardMaterial({color:'#f4ede0',map:fleurPBR.plasterAlb,normalMap:fleurPBR.plasterNorm,normalScale:new T.Vector2(.42,.42),roughnessMap:fleurPBR.plasterRough,roughness:.92,metalness:0,envMapIntensity:.44})
const plasterAlcoveMat=new T.MeshStandardMaterial({color:'#e7dccb',map:fleurPBR.plasterAlb,normalMap:fleurPBR.plasterNorm,normalScale:new T.Vector2(.36,.36),roughnessMap:fleurPBR.plasterRough,roughness:.93,metalness:0,envMapIntensity:.40})
const plasterEmeraldMap=texture(512,512,(c,W,H)=>{
 c.fillStyle='#1d443c';c.fillRect(0,0,W,H)
 for(let i=0;i<220;i++){
  const warm=i%2===0,x=Math.random()*W,y=Math.random()*H,rad=42+Math.random()*95
  const g=c.createRadialGradient(x,y,4,x,y,rad)
  g.addColorStop(0,warm?'rgba(42,92,80,.18)':'rgba(14,34,29,.16)');g.addColorStop(1,'rgba(0,0,0,0)')
  c.fillStyle=g;c.beginPath();c.arc(x,y,rad,0,pi*2);c.fill()
 }
});plasterEmeraldMap.wrapS=plasterEmeraldMap.wrapT=T.RepeatWrapping;plasterEmeraldMap.repeat.set(2,1)
const plasterEmeraldMat=new T.MeshStandardMaterial({color:'#1d4439',map:fleurPBR.plasterAlb,normalMap:fleurPBR.plasterNorm,normalScale:new T.Vector2(.35,.35),roughnessMap:fleurPBR.plasterRough,roughness:.84,metalness:0,envMapIntensity:.44})
const glowSpriteTex=texture(128,128,(c,W,H)=>{
 const g=c.createRadialGradient(W/2,H/2,4,W/2,H/2,W/2)
 g.addColorStop(0,'rgba(255,242,205,.88)');g.addColorStop(.35,'rgba(255,220,156,.34)');g.addColorStop(1,'rgba(255,205,130,0)')
 c.fillStyle=g;c.fillRect(0,0,W,H)
})
const fleurBrassTex=texture(1024,256,(c,W,H)=>{
 c.clearRect(0,0,W,H);c.textAlign='center';c.textBaseline='middle'
 c.shadowColor='rgba(6,16,13,.46)';c.shadowBlur=12;c.shadowOffsetY=5
 const g=c.createLinearGradient(0,48,0,204)
 g.addColorStop(0,'#f4dca0');g.addColorStop(.5,'#cfa054');g.addColorStop(1,'#9c7232')
 c.fillStyle=g;c.font='600 132px Georgia,"Times New Roman",serif'
 c.fillText('F L E U R',W/2,H/2)
})
const sunPoolMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,map:texture(256,256,(c,W,H)=>{
 const g=c.createRadialGradient(128,128,12,128,128,124)
 g.addColorStop(0,'rgba(255,244,214,.22)');g.addColorStop(.5,'rgba(255,236,194,.11)');g.addColorStop(1,'rgba(255,232,184,0)')
 c.fillStyle=g;c.fillRect(0,0,W,H)
})})
let sunMoteGeo=null,sunMoteCount=0
const marbleMat=new T.MeshPhysicalMaterial({map:fleurPBR.marbleAlb,normalMap:fleurPBR.marbleNorm,normalScale:new T.Vector2(.28,.28),roughnessMap:fleurPBR.marbleRough,roughness:.44,metalness:.02,clearcoat:.52,clearcoatRoughness:.18,envMapIntensity:1.18})
const woodMap=fleurPBR.walnutAlb,tiles=fleurPBR.oakAlb
const wood=new T.MeshPhysicalMaterial({color:'#c29e80',map:fleurPBR.walnutAlb,normalMap:fleurPBR.walnutNorm,normalScale:new T.Vector2(.62,.62),roughnessMap:fleurPBR.walnutRough,roughness:.58,metalness:.02,clearcoat:.26,clearcoatRoughness:.34,envMapIntensity:.90})
const stone=new T.MeshPhysicalMaterial({color:'#e6d4be',map:fleurPBR.oakAlb,normalMap:fleurPBR.oakNorm,normalScale:new T.Vector2(.68,.68),roughnessMap:fleurPBR.oakRough,roughness:.76,metalness:.01,clearcoat:.26,clearcoatRoughness:.32,envMapIntensity:.92})
const lamp=new T.MeshStandardMaterial({color:0xfff9e8,emissive:0xffdf9e,emissiveIntensity:1.25,roughness:.18})
const sky=new T.HemisphereLight(0xfcfaf6,0x8d765c,.46);scene.add(sky)
const sun=new T.DirectionalLight(0xfff1dc,2.35);sun.position.set(11.0,5.6,1.6);scene.add(sun)
const fillLight=new T.DirectionalLight(0xe4edf8,.30);fillLight.position.set(-5.8,4.6,-5.4);scene.add(fillLight)
const roomLights=[]
for(let x of [-3.2,0,3.2]){let l=new T.PointLight(0xfff0da,x?.68:.84,10.5,1.65);l.position.set(x,3.05,x?-1.8:-.4);scene.add(l);roomLights.push(l)}
let appliedLight=-1
function applyLightMode(m=0){
 if(appliedLight===m)return
 appliedLight=m
 const presets=[
  {bg:'#e2ecf0',fog:0xf0ebe2,sky:0xfcfaf6,gnd:0x8d765c,si:.46,sun:0xfff1dc,suni:2.35,pt:0xfff0da,pti:.72,exp:1.06},
  {bg:'#dfa879',fog:0xe0b588,sky:0xffd29a,gnd:0x6e4a2f,si:.34,sun:0xffad58,suni:2.35,pt:0xffbe68,pti:1.45,exp:1.02},
  {bg:'#141d2c',fog:0x162030,sky:0x5e7ca8,gnd:0x283240,si:.28,sun:0x8aa8f0,suni:.72,pt:0xffc278,pti:3.4,exp:1.08},
  {bg:'#edd5df',fog:0xefdbe3,sky:0xffebf2,gnd:0x8a6978,si:.42,sun:0xffd2e2,suni:1.95,pt:0xffc8dc,pti:1.25,exp:1.04}
 ]
 const cfg=presets[m]||presets[0]
 scene.background=new T.Color(cfg.bg)
 scene.fog.color.setHex(cfg.fog)
 sky.color.setHex(cfg.sky);sky.groundColor.setHex(cfg.gnd);sky.intensity=cfg.si
 sun.color.setHex(cfg.sun);sun.intensity=cfg.suni
 R.toneMappingExposure=cfg.exp
 for(const l of roomLights){l.color.setHex(cfg.pt);l.intensity=cfg.pti}
}
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-10,right:10,bottom:-10,top:10,near:.5,far:28})
sun.shadow.normalBias=.016;sun.shadow.bias=-.00022;sun.shadow.radius=3.0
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
const decorPaint=new T.MeshStandardMaterial({roughness:.68,envMapIntensity:.65})
function batch(root,staticDecor=false){
 root.updateWorldMatrix(true,true)
 const inv=root.matrixWorld.clone().invert(),sets=new Map(),painted=new Set()
 root.traverse(m=>{
 if(!m.isMesh||m.isInstancedMesh||m.material.transparent||m.userData.racked||m.userData.noBatch)return
 const material=m.material
 const byTint=staticDecor&&material.isMeshStandardMaterial&&material.roughness===.68&&!material.metalness&&!material.map&&!material.emissive.getHex()&&material.envMapIntensity===.65
 if(byTint)painted.add(m)
 let k=m.geometry.uuid+(byTint?decorPaint:material).uuid
 if(!sets.has(k))sets.set(k,[])
 sets.get(k).push(m)
 })
 for(let ms of sets.values()){
 if(ms.length<(staticDecor?2:3))continue
 const byTint=painted.has(ms[0])
 let batch=new T.InstancedMesh(ms[0].geometry,byTint?decorPaint:ms[0].material,ms.length)
 ms.forEach((m,i)=>{
  batch.setMatrixAt(i,inv.clone().multiply(m.matrixWorld))
  if(byTint)batch.setColorAt(i,m.material.color)
  m.removeFromParent()
 })
 root.add(batch)
 }
}
function clear(p){p.traverse(o=>{if(o.isInstancedMesh)o.dispose();else if(o.isMesh&&o.material?.name==='Mat_Face'){o.material.map?.dispose?.();o.material.dispose?.()}});p.clear()}
// Per-floor GPU VRAM hygiene: prune unreferenced floor-local label/cloth CanvasTextures on floor rebuilds!
function pruneFloorVRAM(){
 const liveMats=new Set()
 scene.traverse(o=>{
  if(!o.material)return
  if(Array.isArray(o.material))o.material.forEach(m=>liveMats.add(m))
  else liveMats.add(o.material)
 })
 if(labels.size>96){
  for(const [k,m] of labels){
   if(liveMats.has(m))continue
   m.map?.dispose?.();m.dispose();labels.delete(k)
   if(labels.size<=72)break
  }
 }
 if(clothMaps.size>36){
  for(const [k,m] of clothMaps){
   if(liveMats.has(m))continue
   m.map?.dispose?.();m.dispose();clothMaps.delete(k)
   if(clothMaps.size<=28)break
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
const weaveNormalCanvas=(()=>{
 const el=document.createElement('canvas');el.width=128;el.height=128
 const c=el.getContext('2d');c.fillStyle='#808080';c.fillRect(0,0,128,128)
 for(let y=0;y<128;y+=4)for(let x=0;x<128;x+=4){
  const odd=((x+y)>>2)&1
  c.fillStyle=odd?'#b8b8b8':'#4c4c4c';c.fillRect(x,y,2,4)
  c.fillStyle=odd?'#505050':'#b0b0b0';c.fillRect(x+2,y,2,4)
 }
 return el
})()
const weaveNormalTex=heightMapToNormal(weaveNormalCanvas,1.45,7,7)
// Fig 4: 6 Dedicated Tactile PBR Fabric Normal Maps (0:Linen, 1:Jacquard Silk, 2:Boucle Tweed, 3:Cable Knit, 4:Emerald Velvet, 5:Khaki Twill)
const fabricNormals=(()=>{
 const mk=(fn,str,rx,ry)=>{
  const el=document.createElement('canvas');el.width=128;el.height=128
  fn(el.getContext('2d'));return heightMapToNormal(el,str,rx,ry)
 }
 return [
  weaveNormalTex,
  mk(c=>{c.fillStyle='#808080';c.fillRect(0,0,128,128);c.fillStyle='#b8b8b8';for(let y=16;y<128;y+=32)for(let x=16;x<128;x+=32){c.beginPath();c.ellipse(x,y,9,5,pi/4,0,pi*2);c.fill();c.beginPath();c.ellipse(x,y,5,9,pi/4,0,pi*2);c.fill()}},.95,4,4),
  mk(c=>{c.fillStyle='#787878';c.fillRect(0,0,128,128);for(let y=0;y<128;y+=6)for(let x=0;x<128;x+=6){c.fillStyle=((x+y)%12)?'#c8c8c8':'#383838';c.fillRect(x,y,4,3);c.fillStyle=((x*3+y)%12)?'#a8a8a8':'#4e4e4e';c.fillRect(x+2,y+3,3,3)}},1.85,6,6),
  mk(c=>{c.fillStyle='#606060';c.fillRect(0,0,128,128);for(let x=0;x<128;x+=16){c.strokeStyle='#e2e2e2';c.lineWidth=4.5;c.beginPath();for(let y=0;y<=128;y+=8)c.lineTo(x+8+sin(y*.24)*4.5,y);c.stroke();c.strokeStyle='#c2c2c2';c.lineWidth=2.5;c.beginPath();for(let y=0;y<=128;y+=8)c.lineTo(x+8-sin(y*.24)*4.5,y);c.stroke()}},2.1,5,5),
  mk(c=>{c.fillStyle='#808080';c.fillRect(0,0,128,128);for(let i=0;i<600;i++){c.fillStyle=i%2?'#929292':'#6e6e6e';c.fillRect(Math.random()*128,Math.random()*128,2,2)}},.55,8,8),
  mk(c=>{c.fillStyle='#808080';c.fillRect(0,0,128,128);c.strokeStyle='#b6b6b6';c.lineWidth=2;for(let i=-128;i<256;i+=6){c.beginPath();c.moveTo(i,0);c.lineTo(i+128,128);c.stroke()}},1.25,8,8),
 ]
})()
const fabricSpecs=[
 {r:.90,sh:.44,shr:.80,ns:.48,cc:0},
 {r:.42,sh:.78,shr:.45,ns:.32,cc:.14},
 {r:.94,sh:.56,shr:.82,ns:.68,cc:0},
 {r:.95,sh:.68,shr:.86,ns:.85,cc:0},
 {r:.80,sh:.92,shr:.55,ns:.28,cc:0},
 {r:.74,sh:.36,shr:.72,ns:.44,cc:0},
]
function textile(color,pattern=0,motif='',fabricKind=-1){
 const fk=fabricKind>=0?(fabricKind%6):(pattern===3?1:pattern===2?2:0)
 let id=color+':'+pattern+':'+motif+':'+fk
 if(clothMaps.has(id))return clothMaps.get(id)
 const res=motif?1024:512
 // Soften cartoon hex into natural woven linen/wool editorial hue
 const tc=new T.Color(color),hsl={h:0,s:0,l:0};tc.getHSL(hsl)
 if(hsl.s>.38)hsl.s=.38+(hsl.s-.38)*.28
 tc.setHSL(hsl.h,hsl.s,Math.max(.18,Math.min(.88,hsl.l)))
 const softHex='#'+tc.getHexString()
 const map=texture(res,res,(c,w,h)=>{
 c.scale(res/512,res/512);w=h=512
 c.fillStyle=softHex;c.fillRect(0,0,w,h)
 // Authentic woven linen slubbing, cable knit, bouclé tweed or twill weave micro-texture
 for(let y=0;y<512;y+=3){
  const slub=(y*17%7===0)?.075:.035
  c.fillStyle=`rgba(255,250,240,${slub})`;c.fillRect(0,y,w,1)
  c.fillStyle=`rgba(34,24,16,${slub*1.1})`;c.fillRect(0,y+1,w,1)
 }
 for(let x=0;x<512;x+=4){
  c.fillStyle='rgba(255,248,236,.038)';c.fillRect(x,0,1,h)
  c.fillStyle='rgba(30,20,12,.042)';c.fillRect(x+2,0,1,h)
 }
 if(fk===3){
  for(let x=0;x<512;x+=28){c.fillStyle='rgba(255,252,244,.12)';c.fillRect(x,0,10,512);c.fillStyle='rgba(38,26,14,.10)';c.fillRect(x+12,0,5,512)}
 }else if(fk===5){
  c.strokeStyle='rgba(40,28,16,.07)';c.lineWidth=1.5
  for(let i=-512;i<1024;i+=10){c.beginPath();c.moveTo(i,0);c.lineTo(i+512,512);c.stroke()}
 }
 for(let k=0;k<900;k++){
  c.fillStyle=k%2?'rgba(255,250,240,.06)':'rgba(44,32,22,.055)'
  c.fillRect(Math.random()*512,Math.random()*512,2+Math.random()*14,1.2)
 }
 c.fillStyle='rgba(247,238,220,.45)'
 for(let i=0;i<512;i+=32){
 if(pattern===1||pattern===2){c.fillRect(i,0,pattern===1?2.5:2,h);if(pattern===1)c.fillRect(i+5,0,1,h)}
 if(pattern===2){c.fillRect(0,i,w,2.5);c.fillStyle='rgba(36,28,24,.16)';c.fillRect(0,i+8,w,6);c.fillRect(i+9,0,4,h);c.fillStyle='rgba(247,238,220,.45)'}
 if(pattern===3)for(let z=16;z<512;z+=32){
  const cx=i+(z%64===16?8:24)
  for(let pet=0;pet<5;pet++){const pa=pet*pi*.4;c.beginPath();c.arc(cx+cos(pa)*4.0,z+sin(pa)*4.0,2.0,0,pi*2);c.fill()}
  c.fillStyle='rgba(232,204,148,.65)';c.beginPath();c.arc(cx,z,1.8,0,pi*2);c.fill();c.fillStyle='rgba(247,238,220,.45)'
 }
 }
 })
 if(motif){
 const ctx=map.image.getContext('2d')
 ctx.setTransform(1,0,0,1,0,0)
 for(let i=0;i<4;i++)for(let j=0;j<3;j++){
 ctx.save();ctx.translate(i*256+15,j*341+55)
 window.drawPrint(ctx,motif,226);ctx.restore()
 }
 }
 const fs=fabricSpecs[fk]
 let m=new T.MeshPhysicalMaterial({map,normalMap:fabricNormals[fk],normalScale:new T.Vector2(fs.ns,fs.ns),side:T.DoubleSide,roughness:fs.r,metalness:0,sheen:fs.sh,sheenRoughness:fs.shr,sheenColor:new T.Color('#f4ead8'),clearcoat:fs.cc,clearcoatRoughness:.35,envMapIntensity:fk===1?.78:.48})
 clothMaps.set(id,m)
 if(clothMaps.size>48){
 const live=new Set()
 scene.traverse(o=>{if(o.material)live.add(o.material)})
 for(const [key,old] of clothMaps){
 if(old===m||live.has(old)||old.map.image.width<1024)continue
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
 const segs=56
 for(let j=0;j<profile.length;j++){
 const [a,y]=profile[j],v=j/(profile.length-1)
 for(let i=0;i<=segs;i++){
 let u=i/segs,theta=u*2*pi,fold=sin(theta*13+v*1.23)+.35*sin(theta*17-v)
 let b=a*(1+pleat*(1-v*.82)*fold+.009*sin(theta*7+.6+v*12)*(1-v)+.006*cos(theta*4-7*v)*sin(3.14159*v))
 pts.push(b*sin(theta),y+.013*(1-v)*sin(theta*5)+.006*sin(theta*2+v)*sin(pi*v),b*cos(theta)*depth)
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
function garment(p,k,c,y=0,spec=null,worn=false){
 if(k>=10)return accessoryModel(p,k,c,y-.18)
 // Upgrade hanging garments to Haute-Couture V3 3D Sculpted Models + 1K Macro PBR + Cycles Vertex-AO!
 if(!worn&&k>=0&&k<6&&!spec?.motif&&coutureTemplates.size>=6){
  const tpl=coutureTemplates.get(COUTURE_KEYS[k%6])
  if(tpl){
   const g=group(p,0,y,0)
   const clone=tpl.clone(true)
   const clothMat=getCoutureClothMat(k,spec?.color||'')
   clone.traverse(o=>{
    if(!o.isMesh)return
    const mn=o.material?.name||''
    if(mn==='Mat_WalnutWood')o.material=coutureHangerWalnut
    else if(mn==='Mat_BrushedBrass')o.material=coutureHangerBrass
    else if(mn==='Mat_HornButton')o.material=coutureHornBtn
    else if(mn==='Mat_PearlButton')o.material=couturePearlBtn
    else if(mn==='Mat_SageKnot')o.material=coutureSageKnot
    else o.material=clothMat
    o.castShadow=true;o.receiveShadow=true;o.userData.noBatch=true
   })
   // Seat curved brass hook 100% flush onto the brass hanging rail!
   clone.position.set(0,.142,0)
   const lenMul=[.88,1,1.10][spec?.length??1]
   clone.scale.set(.96,.96*lenMul,.96)
   g.add(clone)
   return g
  }
 }
 let g=group(p,0,y,0),trim=[c,cream,gold][spec?.trim??1]
 // Map each garment silhouette to its Fig 4 authentic PBR fabric (0:Floral Linen, 1:Denim Twill, 2:Champagne Jacquard, 3:Silk Pleat, 4:Khaki Twill, 5:Sage Jacquard)
 const fk=[0,5,1,1,5,2][k]??0
 let fabric=textile(c,spec?.pattern??(k===0||k===2?3:0),spec?.motif,fk)
 let len=[.8,1,1.19][spec?.length??1]*([.58,.8,1.02,1.12,1.04,1.08][k]??.95), hem=[.238,.303,.303,.348,.292,.332][k]??.29
 if(!worn){
 // Sculpted curved walnut wooden hanger + brushed-brass hook (Image #2 / #3)
 for(const a of [-1,1]){
  link(g,walnut,[0,.112,0],[a*.135,.046,0],.014)
  link(g,walnut,[a*.135,.046,0],[a*.215,-.004,0],.012)
 }
 link(g,walnut,[-.165,.006,0],[.165,.006,0],.0065)
 cyl(g,gold,0,.138,0,.007,.068)
 const hk=mesh(g,new T.TorusGeometry(.026,.0045,8,18,pi*1.32),gold,.005,.192,0)
 hk.rotation.z=-.35
 }
 for(let n=-8;n<=8;n++){
 const a=n*.152,rad=hem*(1+.012*sin(a*13))
 const seam=oval(g,trim,rad*sin(a),-len+.026,rad*cos(a)*.46,.009,.0019,.0023)
 seam.rotation.y=a
 }
 if(k===1||k===2){
 for(let side of [-1,1])for(let j=0;j<8;j++){
 const y=-len*(.935+.018*sin(j*.8))
 const x=side*(.023+.026*j)
 oval(g,trim,x,y,.46*Math.sqrt(Math.max(.002,hem*hem-x*x)),.006,.009,.005).rotation.z=side*j*.58
 }
 }
 const edging=mesh(g,new T.TorusGeometry(hem,.0032,5,48),trim,0,-len+.018,0)
 edging.rotation.x=pi/2;edging.scale.y=.45;edging.userData.hem=true
 if(k==1){
 // Fig 4: Sculpted A-Line Denim Skirt (contoured waistband, belt loops, center seam & flared volume)
 drape(g,fabric,[[hem,-len],[.296,-len*.85],[.268,-len*.63],[.218,-len*.22],[.182,-.03],[.186,0]],.46,.082)
 cyl(g,fabric,0,-.016,0,.194,.048,.092)
 oval(g,gold,0,-.014,.094,.012,.012,.007)
 link(g,trim,[0,-.038,.093],[0,-len+.02,hem*.45],.0035)
 for(let i=-1;i<=1;i++)box(g,fabric,i*.106,-.02,.082,.015,.054,.011)
 }else if(k===3){
 // Fig 4: Sculpted Cream Knife-Pleated Maxi Dress/Skirt (crisp accordion pleats + waist sash!)
 drape(g,fabric,[[hem+.02,-len],[hem,-len*.76],[.26,-len*.45],[.18,-.22],[.205,-.10],[.212,-.03],[.188,.02],[.078,.068]],.46,.115)
 cyl(g,gold,0,-.29,0,.190,.038,.090)
 for(const side of [-1,1])oval(g,trim,side*.045,-.30,.095,.046,.026,.015).rotation.z=side*.35
 if(spec?.sleeve!==0)for(let a of [-1,1]){
  let arm=group(g,.185*a,-.024,0);arm.rotation.z=a*.34
  drape(arm,fabric,[[.064,-.24],[.074,-.12],[.080,-.04],[.050,.018],[.022,.024]],.92,.04)
 }
 cyl(g,trim,0,.06,0,.085,.028,.049)
 }else{
 drape(g,fabric,[[hem,-len],[hem-.008,-len+.036],[.22,-len*.68],[.174,-.292],[.19,-.22],[.215,-.12],[.219,-.04],[.195,.017],[.079,.068]],.46,.039)
 if(spec?.sleeve!==0&&k!==5)for(let a of [-1,1]){
 let arm=group(g,.189*a,-.026,0);arm.rotation.z=a*(spec?.sleeve===2||k===4?.21:.37)
 let l=(spec?.sleeve===2||k===4)?.57:.26
 drape(arm,fabric,[[.067,-l],[.072,-l+.03],[.075,-l*.49],[.083,-.045],[.051,.018],[.022,.025]],.92)
 cyl(arm,trim,0,-l,0,.068,.014,.064)
 if(k===4)cyl(arm,walnut,0,-l+.045,0,.071,.024,.067)
 }
 cyl(g,trim,0,.06,0,.085,.028,.049)
 for(let n=0;n<16;n++){
 const t=n*pi/8
 oval(g,gold,.084*sin(t),.067,.049*cos(t),.003,.002,.003)
 }
 for(let a of [-1,1]){
 let lapel=box(g,trim,a*.052,.013,.069,.066,.099,.009);lapel.rotation.z=-a*.64
 if(k===4)box(g,fabric,a*.14,.045,.025,.095,.016,.055).rotation.z=-a*.18
 }
 for(let i=0;i<5;i++){
 let b=k===2?.068:0,h=-.044-i*.08
 oval(g,gold,b,h,.105,.008,.009,.006)
 if(k===2||k===5){
 for(let side of [-1,1]){
 const knot=mesh(g,new T.TorusGeometry(.011,.0024,6,14),trim,b+side*.016,h,.106)
 knot.scale.set(1.5,.68,1)
 }
 }
 if(k)box(g,trim,b,h,.101,.046,.006,.008)
 }
 link(g,trim,[k===2?.068:0,-.38,.095],[k===2?.068:0,.023,.095],.003)
 if(!k){
 box(g,fabric,-.12,-.169,.093,.092,.102,.008)
 box(g,trim,-.12,-.12,.101,.095,.007,.006)
 }
 if(k===2)for(let n=0;n<3;n++){
 for(let a=0;a<5;a++){
 let v=a*1.257
 oval(g,trim,-.125+.016*sin(v),-.468-n*.064+.016*cos(v),.094,.008,.011,.004).rotation.z=-v
 }}
 if(k===4){
 // Fig 4: Trench Coat Storm Flap, Belted Waist & Double-Breasted Horn Buttons
 box(g,fabric,.075,-.06,.106,.13,.13,.012)
 cyl(g,fabric,0,-.35,0,.208,.048,.100)
 box(g,walnut,0,-.35,.106,.058,.042,.014)
 box(g,gold,0,-.35,.111,.042,.028,.006)
 for(let i=0;i<4;i++)for(const side of [-1,1])oval(g,walnut,side*.054,-.08-i*.095,.105,.011,.011,.007)
 }
 if(k===5){
 // Fig 4: Sage Green Frog-Knot Vest / Modern Chinese Waistcoat
 link(g,trim,[-.09,.04,.076],[.12,-.28,.098],.014)
 link(g,trim,[.09,.04,.076],[-.06,-.16,.092],.012)
 cyl(g,gold,0,-.32,0,.196,.042,.096)
 }
 }
 drape(g,trim,[[hem+.001,-len-.003],[hem+.001,-len+.012]],.463,k===1?.08:k===3?.11:.037)
 return g
}
function parcel(parent){
 let g=group(parent)
 box(g,'#b77a47',0,0,0,.69,.4,.48)
 box(g,'#e3b678',0,.2,0,.698,.016,.49)
 box(g,'#97643a',0,.212,0,.694,.009,.051)
 for(let x of [-.23,.23])box(g,'#d8a365',x,0,0,.039,.434,.495)
 label(g,'人 靠 衣 装',0,.035,.243,.375,.11,'#ecd4aa','#523723')
 label(g,'人 靠 衣 装',0,.222,.11,.31,.088,'#efe3c9','#422d22').rotation.x=-pi/2
 return g
}
const storefront=group(scene),extension=group(scene),extension2=group(scene),extraCeiling=group(scene),extraCeiling2=group(scene)
const deliveries=[]
let baySign
let packing=''
function receive(s){
 const quantities=s.stock.slice()
 for(const q of s.orders)if(q.arrived)quantities[q.i]+=q.qty
 const key=quantities.join()
 if(key===packing)return
 packing=key
 baySign.visible=quantities.some(Boolean)
 const waiting=quantities.map((n,i)=>i).filter(i=>quantities[i])
 deliveries.forEach((p,n)=>{
 const i=waiting[n]
 p.visible=i!==undefined;p.userData.sku=i
 p.userData.ticket?.removeFromParent()
 if(!p.visible)return
 const text=i<6?shortNames[i]:'原创 '+(i-5)
 p.userData.ticket=label(p,text,0,-.095,.251,.34,.117,sage)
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
    box(wall,wood,0,y,.21,2.49,.045,.45)
    box(wall,lamp,0,y-.026,.38,2.39,.016,.024)
   }
   for(let j=-2;j<=2;j++){
    foldedStack(wall,j*.45,1.023,.24,3,j+2)
    ribbonBox(wall,j*.45,1.595,.24,j+3)
   }
  }
  batch(wing,true)
 }
 for(let i=0;i<3;i++){
 let p=parcel(storefront);p.position.set(-1.07,.218+i*.43,3.56);p.rotation.y=.95
 p.visible=false
 p.traverse(m=>m.userData.racked=true);deliveries.push(p)
 }
 baySign=label(storefront,'收 货 区',-1.07,1.46,3.56,.61,.16,sage)
 baySign.rotation.y=.95
}


const displayItems=[],priceTags=[],allPriceTags=[]
function rack(p,k,count,price,live=true){
 shade(p,0,0,2.85,1.38)
 if(propGLBs.rack){
  p.add(groundObject(clonePropGLB(propGLBs.rack),0))
 }else{
  box(p,wood,0,.085,0,2,.15,.79);box(p,gold,0,.17,0,1.96,.028,.76)
  for(let a of [-.91,.91]){
  cyl(p,gold,a,.935,0,.026,1.56);oval(p,gold,a,1.73,0,.044,.044,.044)
  }
  link(p,gold,[-.92,1.64,0],[.92,1.64,0],.024)
 }
 const hangZ=0,hangY=propGLBs.rack?1.52:1.442
 for(let i=0;i<count;i++){
 let g=group(p,-.66+i*.264,hangY,hangZ);g.rotation.y=-.73+.085*sin(i*3.7)
 let spec=data.shop.designs[k];garment(g,spec?.kind??k,spec?.color||palettes[k%6][i%8],0,spec)
 if(live){
  batch(g);g.traverse(m=>m.userData.racked=true);displayItems.push({node:g,k,home:g.position.clone()})
 }
 }
 if(!live)return
 const plateZ=0,plateY=propGLBs.rack?1.84:1.91
 cyl(p,gold,0,propGLBs.rack?1.73:plateY-.08,plateZ,.009,propGLBs.rack?.125:.07)
 for(let a of [0,pi]){
 let g=group(p,0,0,plateZ);g.rotation.y=a
 box(g,cream,0,plateY,0,.53,.132,.012)
 const plate=label(g,(k>=6?window.itemName(k):shortNames[k])+' · ¥'+price,0,plateY,.009,.53,.132,k>=6?'#664124':'#1c443c',k>=6?'#ffe39a':'#fff2ce')
 plate.userData.sku=k;allPriceTags.push(plate)
 if(k>=6)priceTags.push(plate)
 }
}
const fitting=[],curtains=[],furnishings=[],storyStars=[]
function prop(place,x,y,z,turn=0){
 const p=group(scene,x,y,z);p.rotation.y=turn;p.userData.place=place
 furnishings.push(p);return p
}
const main=group(scene), legacyShell1F=group(scene), mainShellV3=group(scene), ceiling=group(scene), decor=group(scene), structure=group(scene)
const archCounter=group(scene), archChandelier=group(scene), archFitting=group(scene), archTailor=group(scene), archFacade=group(storefront), archStreetLamps=group(storefront), archBenches=group(storefront), archSalonDecor=group(scene)
let mainShellV3Ready=false
// One finish per architectural surface. A theme change recolours the existing
// instances, including the extended bays, without rebuilding their geometry.
const panelFinish=new T.MeshStandardMaterial({color:sage,map:fleurPBR.plasterAlb,normalMap:fleurPBR.plasterNorm,normalScale:new T.Vector2(.30,.30),roughnessMap:fleurPBR.plasterRough,roughness:.88,metalness:0,envMapIntensity:.45})
const trimFinish=new T.MeshStandardMaterial({color:gold,roughness:.24,metalness:.88,envMapIntensity:1.45})
const velvetDrapeA=new T.MeshPhysicalMaterial({color:'#a4baa4',map:fleurPBR.velvetAlb,normalMap:fleurPBR.velvetNorm,normalScale:new T.Vector2(.75,.75),roughnessMap:fleurPBR.velvetRough,roughness:.84,sheen:.92,sheenRoughness:.52,sheenColor:new T.Color('#b5cbb5'),envMapIntensity:.52})
const velvetDrapeB=new T.MeshPhysicalMaterial({color:'#8da68f',map:fleurPBR.velvetAlb,normalMap:fleurPBR.velvetNorm,normalScale:new T.Vector2(.75,.75),roughnessMap:fleurPBR.velvetRough,roughness:.86,sheen:.86,sheenRoughness:.56,sheenColor:new T.Color('#9db59f'),envMapIntensity:.48})
const bayTiles=fleurPBR.oakBayAlb
const bayNormal=fleurPBR.oakBayNorm
const bayStone=stone.clone()
bayStone.map=bayTiles;bayStone.normalMap=bayNormal;bayStone.roughnessMap=fleurPBR.oakBayRough
const fittingMirror=new T.MeshPhysicalMaterial({color:'#f2f0ea',metalness:.96,roughness:.035,clearcoat:.65,clearcoatRoughness:.04,envMapIntensity:1.35})
mirrorMatRegistry.add(fittingMirror)
const linen=['#b88c74','#dfd0ba','#eae1d0','#728577','#4c5d6b','#a99176']
const entryDoors=[]
const rugFace=new T.MeshStandardMaterial({roughness:.96,map:texture(512,256,(c,w,h)=>{
 c.fillStyle='#183731';c.fillRect(0,0,w,h)
 for(let y=0;y<h;y+=4){c.fillStyle='#ffffff12';c.fillRect(0,y,w,1)}
 c.strokeStyle=c.fillStyle='#f7da9f'
 for(const edge of [11,16])c.strokeRect(edge,edge,w-edge*2,h-edge*2)
 c.textAlign='center';c.font='bold 43px "Microsoft YaHei", sans-serif'
 c.fillText('人  靠  衣  装',256,130)
 c.font='19px Georgia';c.fillText('A T E L I E R',256,167)
 for(const x of [75,437]){
  c.save();c.translate(x,125);c.rotate(pi/4)
  c.fillRect(-4,-4,8,8);c.strokeRect(-10,-10,20,20);c.restore()
 }
})})
function foldedStack(p,x,y,z,count,offset){
 // Soft photographic cable-knit, washed-linen & sage-velvet folded stacks!
 for(let j=0;j<count;j++){
  const fm=stackPBRMats[(j+offset)%stackPBRMats.length],cy=y+.042+j*.083
  box(p,fm,x,cy,z-.02,.392,.079,.34)
  cyl(p,fm,x,cy,z+.15,.04,.389).rotation.z=pi/2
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
  box(v,walnut,0,.295,0,1.22,.57,.39)
  box(v,gold,0,.581,0,1.24,.032,.41)
  box(v,cream,0,.622,0,1.2,.054,.376)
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
function room(){
 mesh(legacyShell1F,plane,stone,0,0,0,12,10).rotation.x=-pi/2

 // Subtle architectural wall-base Ambient Occlusion strips & warm French-window sunlit parquet pools
 const aoBack=mesh(legacyShell1F,plane,floorAOMat,0,.004,-4.55,11.4,.95);aoBack.rotation.x=-pi/2
 for(const side of [-1,1]){
  const aoSide=mesh(legacyShell1F,plane,floorAOMat,side*5.22,.004,0,10,.9);aoSide.rotation.set(-pi/2,0,side*pi/2,'YXZ')
 }
 for(const wz of [-2.0,2.0]){
  const sunPatch=mesh(main,plane,sunPoolMat,3.35,.007,wz,4.1,2.25)
  sunPatch.rotation.set(-pi/2,0,-.18,'YXZ')
  // Smooth GLSL Gradient Parisian Tyndall Sunbeam Shafts (zero harsh plane edges!)
  const u={uColor:{value:new T.Color('#ffe8bc')},uOpacity:{value:.095},uTime:{value:0}}
  sunbeamUniforms.push(u)
  const shaftMat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:u,
   vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
   fragmentShader:'uniform vec3 uColor;uniform float uOpacity;uniform float uTime;varying vec2 vUv;void main(){float fx=smoothstep(0.0,0.28,vUv.x)*(1.0-smoothstep(0.55,1.0,vUv.x));float fy=smoothstep(0.0,0.28,vUv.y)*smoothstep(1.0,0.70,vUv.y);float st=0.80+0.20*sin(vUv.y*12.0+uTime*0.4);gl_FragColor=vec4(uColor,fx*fy*st*uOpacity);}'
  })
  const shaft=new T.Mesh(new T.PlaneGeometry(4.0,2.75),shaftMat)
  shaft.position.set(4.12,1.76,wz);shaft.rotation.set(.14,.18,.56)
  scene.add(shaft)
 }
 // Gently drifting soft circular golden bokeh dust motes in right-window afternoon light
 sunMoteCount=88
 sunMoteGeo=new T.BufferGeometry()
 const mp=new Float32Array(sunMoteCount*3)
 for(let i=0;i<sunMoteCount;i++){
  mp[i*3]=1.4+Math.random()*4.1;mp[i*3+1]=.55+Math.random()*2.55;mp[i*3+2]=-3.2+Math.random()*6.4
 }
 sunMoteGeo.setAttribute('position',new T.BufferAttribute(mp,3))
 scene.add(new T.Points(sunMoteGeo,new T.PointsMaterial({map:glowSpriteTex,color:'#fff2cf',size:.042,transparent:true,opacity:.54,depthWrite:false,blending:T.AdditiveBlending})))
 box(ceiling,'#f7f3eb',0,3.87,0,12,.12,10)
 // Subtle Haussmann ceiling plaster picture-frame moldings
 for(const [bx,bz,bw,bd] of [[0,-3.95,9.2,.05],[0,3.95,9.2,.05],[-4.6,0,.05,7.9],[4.6,0,.05,7.9]]){
  box(ceiling,'#fbf8f2',bx,3.805,bz,bw,.024,bd)
 }
 // Parisian Haussmann Tall Arched French Windows on Right Wall (+ Photographic Sunlit Parisian Limestone Street Facade Outside!)
 const frenchGlass=new T.MeshPhysicalMaterial({color:'#eef7fa',roughness:.06,metalness:.06,transmission:.72,transparent:true,opacity:.14,ior:1.48,thickness:.04,envMapIntensity:1.75,depthWrite:false})
 const parisIron='#26282a'
 const parisFacadeMesh=new T.Mesh(new T.PlaneGeometry(16.5,9.2),new T.MeshBasicMaterial({map:fleurPBR.facadeTex,color:'#fffbf2'}))
 parisFacadeMesh.position.set(11.2,2.75,0);parisFacadeMesh.rotation.y=-pi/2;main.add(parisFacadeMesh)
 // Authentic wrought-iron Juliet balcony railings right outside the two right arched French windows!
 for(const wz of [-2.0,2.0]){
  const bal=group(legacyShell1F,6.22,0,wz)
  box(bal,parisIron,0,1.18,0,.03,.03,1.72);box(bal,parisIron,0,1.06,0,.024,.02,1.72);box(bal,parisIron,0,.62,0,.024,.02,1.72)
  for(let bi=-5;bi<=5;bi++)cyl(bal,parisIron,0,.90,bi*.15,.008,.58)
 }
 // One solid lintel with a curved soffit over each open bay.
 const lintels=new Map()
 function bay(parent,x,width,rise,depth,windowBay=false){
  const p=group(parent,x),r=width/2-.125,key=[width,rise,depth].join()
  if(!lintels.has(key)){
   const outline=new T.Shape()
   outline.moveTo(-width/2,0);outline.lineTo(-r,0)
   outline.absarc(0,0,r,pi,0,true)
   outline.lineTo(width/2,0);outline.lineTo(width/2,3.8-rise);outline.lineTo(-width/2,3.8-rise)
   outline.closePath()
   const geo=new T.ExtrudeGeometry(outline,{depth,curveSegments:32,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:2})
   const uvAttr=geo.attributes.uv
   if(uvAttr){for(let u=0;u<uvAttr.count;u++)uvAttr.setXY(u,uvAttr.getX(u)*.25,uvAttr.getY(u)*.25);uvAttr.needsUpdate=true}
   lintels.set(key,geo)
  }
  mesh(p,lintels.get(key),plasterCreamMat,0,rise,0)
  for(const side of [-1,1]){
   box(p,plasterCreamMat,side*(r+.0625),rise/2,depth/2,.125,rise,depth)
   box(p,cream,side*(r+.0625),.084,depth/2,.135,.168,depth+.045)
  }
  if(windowBay){
   box(p,plasterCreamMat,0,.28,depth/2,r*2,.56,depth)
   box(p,marbleMat,0,.57,depth/2,r*2,.046,depth+.09)
   for(const u of [-r,0,r])box(p,cream,u,(rise+.57)/2,.07,.058,rise-.57,.12)
   mesh(p,new T.TorusGeometry(r,.039,8,48,pi),cream,0,rise,.07)
   box(p,cream,0,rise+r/2,.07,.047,r,.10)
   for(const y of [1.12,1.72,rise])box(p,cream,0,y,.07,2*r,.046,.105)
   box(p,frenchGlass,0,(rise+r+.57)/2,.01,2*r,rise+r-.57,.01)
   for(const u of [-.052,.052])cyl(p,gold,u,1.46,.15,.012,.16)
  }else{
   box(p,plasterAlcoveMat,0,1.9,-.05,width,3.8,.1)
   cyl(p,lamp,0,rise+r-.019,depth*.51,.058,.019)
  }
  return p
 }
 function collection(p,index,r){
  const colors=['#ded0bc','#b8a086','#f3ece0','#b5b8a4','#cfb395','#e7dac6']
  box(p,wood,0,2.28,.28,r*2,.041,.5)
  link(p,gold,[-r,2.055,.33],[r,2.055,.33],.016)
  if(index%2)foldedStack(p,-.12,2.301,.29,3,index)
  else{
   const bag=group(p,.08,2.305,.31)
   form(bag,'#b89878',[[.19,0],[.205,.024],[.17,.238],[.148,.25],[.14,.228]],0,0,0,.44)
   for(const z of [-.048,.048])mesh(bag,new T.TorusGeometry(.09,.012,8,24,pi),walnut,0,.24,z)
   box(bag,gold,0,.19,.078,.052,.037,.012)
  }
  for(let i=0;i<6;i++){
   const k=[4,1,2,3,0,5][(i+index)%6],c=colors[(i+index*2)%6]
   const lx=(i-2.5)*(2*r-.52)/5
   // Record arched-niche hanger slot so Couture V3 garments swap cleanly into every wall niche!
   const anchor=group(p,lx,1.857,.33)
   anchor.rotation.y=-.92+.10*sin(i*4+index)
   archNicheSlots.push({anchor,k,c,i,index})
   garment(anchor,k,c,0,{trim:0,length:i%3===0?2:1,pattern:i===2?3:0,sleeve:i%2?2:1})
   anchor.traverse(o=>{o.userData.noBatch=true})
  }
 }
 function credenzaBay(p,index,withUpperDisplay=true){
  box(p,wood,0,1.01,.48,1.98,.06,.89)
  box(p,walnut,0,.49,.43,1.92,.98,.78)
  for(let j=0;j<3;j++)for(const x of [-.46,.46]){
   box(p,wood,x,.21+j*.303,.831,.9,.285,.045)
   box(p,gold,x,.24+j*.303,.87,.155,.018,.035)
  }
  box(p,wood,0,2.34,.24,1.74,.042,.44)
  foldedStack(p,-.38,2.362,.23,3,index)
  const bag=group(p,.36,2.366,.24)
  form(bag,index%2?'#c4a685':'#a98667',[[.17,0],[.185,.022],[.15,.22],[.13,.23],[.12,.21]],0,0,0,.42)
  for(const z of [-.044,.044])mesh(bag,new T.TorusGeometry(.08,.011,8,20,pi),walnut,0,.22,z)
  if(withUpperDisplay){
   box(p,wood,0,1.76,.22,1.74,.038,.40)
   foldedStack(p,.36,1.78,.22,2,index+3)
   // Framed atelier couture print & ceramic vessel on mid shelf so left wall has rich lived-in depth
   box(p,walnut,-.36,2.04,.06,.48,.48,.03)
   box(p,cream,-.36,2.04,.08,.40,.40,.012)
   oval(p,'#b89c7c',-.36,2.02,.09,.07,.13,.008)
   form(p,'#e8dfd0',[[.048,1.78],[.078,1.86],[.066,1.98],[.035,2.03],[.042,2.06]],.02,0,.22,.9)
  }
 }
 const rear=group(legacyShell1F,0,0,-4.99)
 // Legacy rear wall used only on B1/2F/3F/4F (1F uses Cycles-baked Image #1 mainShellV3!)
 box(rear,plasterEmeraldMat,0,1.9,.08,4.05,3.8,.16)
 box(rear,cream,0,.085,.175,4.08,.17,.04)
 const fleurWallSign=new T.Mesh(new T.PlaneGeometry(2.35,.58),new T.MeshBasicMaterial({map:fleurBrassTex,transparent:true,depthWrite:false}))
 fleurWallSign.position.set(0,2.46,.172);rear.add(fleurWallSign)
 // Subtle brushed-brass FLEUR crest above the left counter archway on 1F!
 const fleurArchSign=new T.Mesh(new T.PlaneGeometry(1.45,.36),new T.MeshBasicMaterial({map:fleurBrassTex,transparent:true,depthWrite:false}))
 fleurArchSign.position.set(-5.64,2.85,-3.68);fleurArchSign.rotation.y=pi/2;mainShellV3.add(fleurArchSign)
 for(const side of [-1,1]){
  box(rear,plasterCreamMat,side*4.02,1.9,.03,4.0,3.8,.1)
  box(rear,cream,side*4.02,.085,.095,4.0,.17,.04)
  const wall=group(legacyShell1F,side*5.99,0,0);wall.rotation.y=-side*pi/2
  for(let i=-2;i<=2;i++){
   const win=side===1&&Math.abs(i)===1
   const p=bay(wall,i*2,2,2.42,.54,win)
   if(win)continue
   if(side===1){
    if(i===-2||i===0)collection(p,i+3,.875)
    else credenzaBay(p,i+4,false)
   }else{
    if(i===-2||i===2)collection(p,i+4,.875)
    else credenzaBay(p,i+2,true)
   }
  }
  if(side===-1)box(wall,wood,0,1.008,.63,5.95,.062,.57)
  for(const [y,d,h] of [[3.51,.56,.052],[3.61,.60,.15],[3.70,.67,.055],[3.77,.76,.078]]){
   box(wall,cream,0,y,d/2,10,h,d)
   if(side===1)box(rear,cream,0,y,d/2,12,h,d)
  }
 }
 // Legacy counter fallback (hidden on 1F once mainShellV3 curved fluted walnut counter loads!)
 shade(legacyShell1F,0,-3.46,4.9,2.35)
 box(archCounter,walnut,0,.49,-3.48,3.12,.98,.87)
 for(let i=-25;i<=25;i++)box(archCounter,wood,i*.06,.51,-3.022,.043,.88,.07)
 box(archCounter,gold,0,.09,-3.47,3.18,.07,.99)
 box(archCounter,lamp,0,.952,-3,3.1,.018,.039)
 box(archCounter,trimFinish,0,.989,-3.48,3.345,.017,1.05)
 box(archCounter,marbleMat,0,1.02,-3.48,3.31,.11,1.04)
 // Interactive Counter Props cleanly arranged along the Left Curved Fluted Walnut Counter (y = 0.96)
 const concierge=prop('service_desk',-3.42,.96,-2.92)
 box(concierge,gold,0,.018,0,.40,.036,.11)
 proxLabel(concierge,'礼宾服务',0,.12,.018,.40,.145,'#174a43','#fff0c5',3.4)
 const pc=prop('电脑',-2.98,.96,-3.52,pi/2)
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
 const bell=prop('高峰',-3.82,.96,-2.92)
 cyl(bell,ink,0,.024,0,.126,.044)
 oval(bell,gold,0,.058,0,.108,.072,.108)
 cyl(bell,walnut,0,.132,0,.018,.045)
 cyl(bell,gold,0,.162,0,.045,.014)
 proxLabel(bell,'高峰铃',0,.22,0,.22,.07,sage,'#ffe6a6',3.2)
 const tagger=prop('定价',-4.18,.96,-2.94)
 box(tagger,walnut,0,.022,0,.24,.042,.15)
 for(const s of [-.088,.088])cyl(tagger,gold,s,.128,0,.01,.20)
 link(tagger,gold,[-.094,.225,0],[.094,.225,0],.011)
 for(let i=0;i<3;i++){
 const tx=(i-1)*.058
 box(tagger,['#f5e4c2','#e9b6a4','#b6d8cc'][i],tx,.138,.006,.046,.080,.01)
 oval(tagger,gold,tx,.168,.012,.007,.007,.005)
 }
 proxLabel(tagger,'价签',0,.275,0,.20,.068,'#5c3b20','#ffe8ad',3.2)
 const phone=prop('联机',-4.88,.96,-3.02)
 box(phone,sage,0,.045,0,.27,.086,.21)
 cyl(phone,gold,0,.055,.110,.048,.015).rotation.x=pi/2
 cyl(phone,cream,0,.055,.118,.032,.008).rotation.x=pi/2
 for(const s of [-.07,.07])oval(phone,gold,s,.10,-.02,.04,.032,.04)
 box(phone,ink,0,.138,0,.33,.048,.062)
 for(const side of [-1,1])oval(phone,ink,.13*side,.108,0,.054,.044,.048)
 proxLabel(phone,'好友协作',0,.205,0,.26,.068,'#18352f','#ffe49e',3.2)
 const book=prop('经营',-4.54,.96,-2.96)
 box(book,'#7c3d2b',0,.026,0,.32,.044,.36)
 box(book,cream,-.068,.052,0,.13,.015,.31)
 box(book,cream,.068,.052,0,.13,.015,.31)
 box(book,'#b53b2c',0,.06,.04,.017,.008,.29)
 for(let c=0;c<4;c++)cyl(book,gold,.12,.064+c*.013,.10,.026,.010)
 proxLabel(book,'账本',0,.145,0,.21,.068,'#753721','#ffe8b0',3.2)
 const toolkit=prop('edit',-5.65,1.58,.32,pi/2)
 box(toolkit,sage,0,.112,0,.58,.26,.36)
 box(toolkit,gold,0,.228,0,.595,.025,.37)
 for(let sign of [-1,1])cyl(toolkit,gold,sign*.118,.295,0,.014,.11)
 link(toolkit,ink,[-.12,.35,0],[.12,.35,0],.022)
 cyl(toolkit,walnut,-.16,.29,-.05,.016,.24).rotation.z=.32
 box(toolkit,'#d79e65',-.21,.40,-.05,.10,.048,.048)
 cyl(toolkit,gold,.16,.28,-.04,.013,.20).rotation.z=-.28
 cyl(toolkit,'#f4d48c',.21,.37,-.04,.032,.13).rotation.z=pi/2
 proxLabel(toolkit,'装修布局',0,.115,.20,.36,.105,'#1b3932','#ffe5a4',3.5)
 const tillRoll=prop('日报',-2.98,.96,-4.02,pi/2)
 box(tillRoll,ink,0,.082,0,.24,.155,.22)
 box(tillRoll,'#55d694',-.07,.135,.114,.020,.020,.01)
 box(tillRoll,white,0,.215,.016,.155,.19,.008)
 proxLabel(tillRoll,'日报',0,.25,.022,.14,.06,'#f9edcd','#3b2d20',3.2)
 for(let i=0;i<3;i++)box(tillRoll,sage,0,.198-i*.021,.022,.098,.006,.004)
 const flyer=prop('商城',-5.68,1.02,-1.04,pi/2)
 for(const s of [-.22,.22])link(flyer,walnut,[s,0,.16],[s*.85,.52,-.06],.020)
 link(flyer,walnut,[0,0,-.20],[0,.50,-.06],.020)
 box(flyer,wood,0,.30,.04,.72,.50,.055)
 box(flyer,cream,-.16,.31,.072,.28,.38,.016)
 box(flyer,cream,.16,.31,.072,.28,.38,.016)
 for(let k=0;k<3;k++)box(flyer,['#d77d68','#58839b','#bf804c'][k],-.23+k*.078,.33,.086,.060,.11,.012)
 box(flyer,sage,.16,.32,.086,.20,.15,.012)
 box(flyer,gold,.16,.41,.086,.20,.018,.014)
 proxLabel(flyer,'货源与设施',0,.59,.06,.62,.13,sage,'#ffe6a6',3.6)
 const storyBoard=prop('剧情',-5.68,1.56,-2.52,pi/2)
 box(storyBoard,walnut,0,.25,0,.68,.48,.065)
 const radio=prop('audio',5.52,1.24,4.08,-pi/2)
 box(radio,walnut,0,0,0,.62,.36,.18)
 box(radio,gold,0,0,.095,.56,.30,.016)
 box(radio,sage,0,0,.108,.52,.26,.018)
 for(const x of [-.17,.17]){
  const speaker=cyl(radio,'#30291e',x,0,.132,.14,.03)
  speaker.rotation.x=pi/2
 }
 label(radio,'♫',0,.01,.142,.12,.15,'','#ffe9aa')
 const dimmer=prop('ambiance',5.68,1.48,-1.00,-pi/2)
 box(dimmer,walnut,0,0,0,.24,.46,.05)
 box(dimmer,gold,0,0,.028,.20,.40,.01)
 for(let n=0;n<4;n++)oval(dimmer,['#fff0c2','#ffb866','#7da2ff','#ffb6d2'][n],-.045+(n%2)*.09,.07-Math.floor(n/2)*.14,.038,.034,.034,.014)
 proxLabel(dimmer,'光影与风格',0,.29,.035,.46,.11,sage,'#ffe6a6',3.5)
 const floorPanel=prop('floors',5.68,1.48,-3.12,-pi/2)
 box(floorPanel,ink,0,0,0,.24,.50,.05)
 box(floorPanel,gold,0,0,.028,.20,.44,.01)
 for(let f=0;f<3;f++)oval(floorPanel,f===0?'#8ef2bd':'#ffe39b',0,.11-f*.11,.038,.032,.032,.014)
 proxLabel(floorPanel,'楼层与电梯',0,.32,.035,.46,.11,'#1a443b','#ffe7a8',3.5)
 const staffDesk=prop('staff',-5.04,.96,-3.38)
 box(staffDesk,walnut,0,.04,0,.26,.075,.18)
 box(staffDesk,gold,0,.105,0,.22,.075,.028)
 proxLabel(staffDesk,'员工',0,.195,0,.20,.068,'#215145','#ffe8ad',3.2)
 const commBoard=prop('commissions',-5.68,1.58,1.72,pi/2)
 box(commBoard,walnut,0,0,0,.64,.5,.06)
 box(commBoard,'#f4e5c8',0,0,.034,.56,.42,.012)
 oval(commBoard,'#b53b3b',0,-.08,.046,.055,.055,.016)
 proxLabel(commBoard,'VIP 委托',0,.32,.04,.52,.12,'#5c3522','#ffe6a6',3.5)
 const runwayProp=prop('fashion_show',5.52,1.04,4.56,-pi/2)
 box(runwayProp,'#8f2d3e',0,.04,0,.38,.08,.52)
 for(const s of [-.14,.14])cyl(runwayProp,gold,s,.26,0,.014,.42)
 link(runwayProp,gold,[-.14,.46,0],[.14,.46,0],.016)
 proxLabel(runwayProp,'主题活动',0,.58,0,.44,.12,'#6d2638','#ffe8ad',3.5)
 box(storyBoard,gold,0,.25,.036,.62,.42,.012)
 proxLabel(storyBoard,'荣誉指引',0,.34,.052,.50,.12,'#5c3522','#ffe6a8',3.5)
 for(let st=0;st<5;st++){
 const starMesh=oval(storyBoard,new T.MeshStandardMaterial({color:'#6a5c4a',roughness:.35,metalness:.4}),(st-2)*.10,.15,.058,.035,.035,.014)
 storyStars.push(starMesh)
 }
 const branchModel=prop('分店',5.52,1.04,3.42,-pi/2)
 box(branchModel,walnut,0,.035,0,.68,.07,.44)
 box(branchModel,cream,0,.24,-.02,.54,.34,.28)
 box(branchModel,sage,0,.43,-.02,.58,.08,.32)
 for(let a=-3;a<=3;a++)box(branchModel,a%2?sage:'#f5e2ba',a*.076,.34,.15,.074,.03,.12).rotation.x=.26
 box(branchModel,'#78a7a3',-.14,.19,.128,.16,.16,.016)
 box(branchModel,'#78a7a3',.14,.19,.128,.16,.16,.016)
 box(branchModel,walnut,0,.17,.128,.09,.20,.018)
 proxLabel(branchModel,'连锁分店',0,.58,.02,.46,.12,sage,'#ffe8aa',3.5)
 const pitchStand=prop('推销',5.52,1.04,3.02,-pi/2)
 cyl(pitchStand,walnut,0,.03,0,.20,.05)
 cyl(pitchStand,gold,0,.34,0,.018,.60)
 link(pitchStand,gold,[-.19,.62,0],[.19,.62,0],.016)
 const pitchSample=garment(pitchStand,0,'#d77d68',.57)
 pitchSample.scale.setScalar(.38)
 proxLabel(pitchStand,'穿搭推荐',0,.78,0,.42,.11,'#6a3d24','#ffebb4',3.5)
 proxLabel(main,'胡桃木收银台',-3.95,1.28,-2.72,.68,.14,'#1e4d42','#ffe4a8',4.0)
 // Image #1 (02 Fitting Salon): Open Parisian Curved-Brass Ceiling Rail + Deep Emerald Pleated Velvet Curtains + Arched Brass Mirrors (Back-Right Clear of Back Arch #3!)
 for(let i=0;i<2;i++){
  const fx=3.55+i*1.40,fz=-4.22
  const g=group(archFitting,fx,0,fz)
  // Tall arched brushed-brass mirror mounted on the warm cream plaster rear wall
  box(g,gold,0,1.06,-.66,.74,1.50,.032)
  mesh(g,new T.TorusGeometry(.37,.022,10,32,pi),gold,0,1.81,-.66)
  box(g,fittingMirror,0,1.06,-.642,.68,1.44,.014)
  const mArch=new T.Mesh(new T.CircleGeometry(.34,28,0,pi),fittingMirror)
  mArch.position.set(0,1.81,-.634);g.add(mArch)
  // Brushed-brass suspended ceiling curtain rail aligned directly over the pleated velvet curtain rings
  link(g,gold,[-.68,2.41,.68],[.68,2.41,.68],.020)
  for(const sx of [-.68,.68]){
   link(g,gold,[sx,2.41,-.66],[sx,2.41,.68],.018)
   cyl(g,gold,sx,3.12,.68,.011,1.42)
  }
  cyl(g,gold,0,3.12,.68,.011,1.42)
  cyl(g,gold,.52,1.68,-.66,.012,.22)
  oval(g,lamp,.52,1.82,-.64,.055,.075,.055)
  const fLabelHost=group(main,fx,0,fz)
  proxLabel(fLabelHost,'试衣沙龙 0'+(i+1),0,2.58,.76,.56,.12,'#1e4d42','#ffe4a8',4.2)
  shade(main,fx,-3.52,1.58,.86)
  fitting.push(label(fLabelHost,'试 穿 中',0,1.72,.78,.78,.20,'#254d40'))
  const halves=[]
  for(const sign of [-1,1]){
   const curtain=group(scene,fx+sign*.64,0,-3.54)
   for(let n=0;n<8;n++){
    const x=-sign*(.041+n*.079)
    const fold=n%2?.026:-.014
    cyl(curtain,n%2?velvetDrapeA:velvetDrapeB,x,1.21,fold,.066,2.34,.056)
    cyl(curtain,gold,x,2.39,fold,.022,.024,.022)
   }
   batch(curtain);halves.push(curtain)
  }
  curtains.push(halves)
 }
 // Warm boutique side table + glowing linen table lamp between the two fitting mirrors
 const fTable=group(archFitting,4.25,0,-4.48)
 cyl(fTable,gold,0,.32,0,.016,.62);cyl(fTable,marbleMat,0,.64,0,.20,.025);cyl(fTable,gold,0,.02,0,.15,.03)
 form(fTable,'#ece4d6',[[.05,.65],[.075,.73],[.052,.82]],0,0,0,1)
 cyl(fTable,lamp,0,.92,0,.11,.17,.11)
 // Image #4 (03 Atelier Design Corner): Front-Left Solid-Walnut Tailor Table + Floating Floral Fabric Shelves + Pinned Sketches!
 const tailorDesk=group(archTailor,-5.25,0,3.35);tailorDesk.rotation.y=pi/2
 box(tailorDesk,wood,0,.86,0,2.10,.08,.92)
 box(tailorDesk,walnut,0,.76,0,1.98,.12,.80)
 for(const lx of [-.92,.92])for(const lz of [-.36,.36])cyl(tailorDesk,walnut,lx,.41,lz,.034,.82)
 for(const dx of [-.48,.48]){
  box(tailorDesk,wood,dx,.76,.41,.78,.09,.022)
  oval(tailorDesk,gold,dx,.76,.435,.018,.018,.014)
 }
 const tailorWall=group(archTailor,-5.72,0,3.35);tailorWall.rotation.y=pi/2
 for(const [sx,sw] of [[-.48,1.02],[.64,.76]]){
  box(tailorWall,walnut,sx,2.24,.16,sw,.042,.32)
  for(const br of [-sw*.36,sw*.36])box(tailorWall,walnut,sx+br,2.14,.12,.032,.18,.22)
  for(let r=0;r<2;r++){
   const boltCol=r===0?'#e6dac6':'#d4baa4'
   cyl(tailorWall,boltCol,sx,2.32+r*.11,.16,.056,sw-.14).rotation.z=pi/2
  }
 }
 for(const [px,py,pw,ph,pc] of [[-.62,1.56,.32,.42,'#faf5ea'],[-.20,1.72,.26,.34,'#f4ece0'],[.18,1.52,.28,.38,'#e8dcc8'],[.64,1.62,.24,.44,'#c8ad8d']]){
  box(tailorWall,pc,px,py,.02,pw,ph,.01)
  oval(tailorWall,gold,px,py+ph*.42,.03,.01,.01,.008)
  if(pc.startsWith('#f'))oval(tailorWall,'#b8886e',px,py-.02,.028,pw*.22,ph*.28,.006)
 }
 proxLabel(main,'裁缝改衣工坊',-5.25,2.58,3.35,.72,.14,'#1e4d42','#ffe4a8',4.4).rotation.y=pi/2
 const tailorForm=group(archTailor,-5.22,0,1.98)
 cyl(tailorForm,walnut,0,.48,0,.018,.94);cyl(tailorForm,walnut,0,.04,0,.20,.05)
 form(tailorForm,'#ede4d4',[[.01,.94],[.15,.98],[.13,1.14],[.165,1.34],[.15,1.46],[.055,1.52]],0,0,0,.72)
 oval(tailorForm,gold,0,1.56,0,.032,.048,.032)
 shade(main,-5.25,3.35,1.25,2.35)
 plant(main,-2.48,-4.32,.80)
 // Image #1 (04 Street Storefront & Facade): Deep Emerald Parisian Wood Storefront + Cream/Sage Striped Awning + Gold FLEUR + Rose Boxes!
 box(storefront,'#cfc6b2',0,-.06,8,28,.1,8)
 frontWindows()
 for(let x of [-5.9,-3,-1,1,3,5.9])box(storefront,plasterEmeraldMat,x,1.9,4.96,.18,3.8,.16)
 box(storefront,plasterEmeraldMat,0,3.34,4.98,12,.86,.18)
 box(storefront,gold,0,2.92,5.08,12,.045,.06)
 box(storefront,gold,0,3.72,5.08,12,.045,.06)
 // Embossed gold FLEUR storefront fascia sign facing street (+Z)
 const frontFleur=new T.Mesh(new T.PlaneGeometry(2.4,.52),new T.MeshBasicMaterial({map:fleurBrassTex,transparent:true,depthWrite:false}))
 frontFleur.position.set(0,3.32,5.09);storefront.add(frontFleur)
 // Striped cream & sage Parisian canvas awning projecting over display windows
 for(let s=-14;s<=14;s++){
  const st=box(storefront,s%2?cream:'#5b7667',s*.38,2.68,5.66,.37,.045,1.34)
  st.rotation.x=.34
 }
 const winGlass=new T.MeshStandardMaterial({color:'#e5f4f6',transparent:true,opacity:.14,roughness:.05,metalness:.16,envMapIntensity:1.8,depthWrite:false})
 for(let [gx,gw] of [[-4.45,2.76],[-2,1.88],[2,1.88],[4.45,2.76]])box(storefront,winGlass,gx,1.68,4.96,gw,2.42,.024)
 for(let x of [-3.55,3.55])box(storefront,plasterEmeraldMat,x,.24,4.96,4.9,.48,.16)
 // Exterior flower boxes with cream-white Parisian roses above awning
 for(const wx of [-3.5,3.5]){
  box(storefront,plasterEmeraldMat,wx,3.96,5.16,2.1,.24,.28)
  for(let r=-4;r<=4;r++){
   oval(storefront,'#476645',wx+r*.22,4.16,5.16,.14,.12,.14)
   if(r%2===0)oval(storefront,'#faf4e8',wx+r*.22,4.24,5.24,.065,.06,.065)
  }
 }
 label(storefront,'出 口   /   EXIT',0,3.25,4.85,1.15,.26,'#24493e').rotation.y=pi
 addBay();batch(storefront,true)
 // Ornate Haussmann Plaster Ceiling Medallion Rosette + 6-Globe Milk-Glass & Brushed-Brass Sputnik Chandelier with Additive Glow Halos!
 const milkGlow=new T.MeshPhysicalMaterial({color:'#fffaf0',emissive:'#ffdf9e',emissiveIntensity:1.45,roughness:.22,metalness:0,clearcoat:.45,clearcoatRoughness:.2})
 for(const z of [-.74]){
 cyl(archChandelier,plasterCreamMat,0,3.82,z,.52,.032)
 mesh(archChandelier,new T.TorusGeometry(.48,.026,10,36),plasterCreamMat,0,3.80,z).rotation.x=pi/2
 mesh(archChandelier,new T.TorusGeometry(.30,.022,10,32),plasterCreamMat,0,3.79,z).rotation.x=pi/2
 for(let ri=0;ri<12;ri++){
  const ra=ri*pi/6
  oval(archChandelier,plasterCreamMat,.38*cos(ra),3.795,z+.38*sin(ra),.055,.018,.085).rotation.y=-ra
 }
 cyl(archChandelier,gold,0,3.44,z,.018,.74)
 oval(archChandelier,gold,0,3.06,z,.056,.056,.056)
 for(let j=0;j<6;j++){
 const a=j*pi/3+.3,r=.56,y=3.06+(j%2?.055:-.035)
 const gx=r*cos(a),gz=z+r*sin(a)
 link(archChandelier,gold,[0,3.06,z],[gx,y,gz],.011)
 cyl(archChandelier,gold,gx*.82,y*.98+3.06*.02,z+(gz-z)*.82,.024,.032)
 oval(archChandelier,milkGlow,gx,y,gz,.122,.122,.122)
 const halo=new T.Sprite(new T.SpriteMaterial({map:glowSpriteTex,transparent:true,opacity:.52,blending:T.AdditiveBlending,depthWrite:false}))
 halo.position.set(gx,y,gz);halo.scale.set(.58,.58,1);main.add(halo)
 }
 }
 batch(main,true);batch(legacyShell1F,true);batch(ceiling,true);shadows(main);shadows(legacyShell1F)
 ceiling.traverse(m=>{if(m.isMesh)m.castShadow=false})
 extraCeiling.traverse(m=>{if(m.isMesh)m.castShadow=false})
 extraCeiling2.traverse(m=>{if(m.isMesh)m.castShadow=false})
}
room()
 const outer=group(storefront),noticeBoard=group(storefront,1.56,.03,5.64),posterStand=prop('poster',-2.05,.03,5.58)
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
 box(posterSheet,cream,0,-.52,0,.92,1.04,.025)
 box(posterSheet,col,0,-.34,.016,.84,.54,.012)
 label(posterSheet,'人 靠 衣 装  ·  春 日 推 荐',0,-.13,.026,.82,.12,sage,'#ffe6a6')
 label(posterSheet,title,0,-.42,.028,.82,.19,'',white)
 label(posterSheet,sub,0,-.72,.028,.82,.14,'#fff4db','#4e3622')
 if(i!==undefined){
 const mini=garment(posterSheet,s.designs[i]?.kind??i,col,-.28,s.designs[i])
 mini.position.set(0,-.24,.09);mini.scale.setScalar(.28)
 }
 }
function street(){
 scene.background=new T.Color('#d1e7ec')
 // Extended sidewalk + asphalt road + opposite sidewalk
 mesh(outer,plane,stone,0,-.014,6.4,34,3.4).rotation.x=-pi/2
 box(outer,'#4d5259',0,-.028,8.7,38,.04,2.8)
 mesh(outer,plane,stone,0,-.014,10.6,34,1.6).rotation.x=-pi/2
 // Road curbs, dashed center lane & zebra crosswalk in front of our entrance
 for(const cz of [7.35,10.05])box(outer,'#cfc5b2',0,.03,cz,34,.09,.16)
 for(let lx=-14;lx<=14;lx+=2.4)box(outer,'#f4eedc',lx,-.002,8.7,1.2,.01,.12)
 for(let cz=7.65;cz<=9.75;cz+=.35)box(outer,'#fff9eb',0,-.001,cz,1.8,.01,.18)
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
 const conv=group(outer,-9.4,0,4.95)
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
 const bak=group(outer,9.4,0,4.95)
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
 box(outer,i%2?'#efe5d4':'#f7f0e2',x,2.6,11.6,5.5,5.4,.35)
 box(outer,'#d6eef2',x,1.5,11.38,3.6,2.1,.08)
 label(outer,sname,x,3.52,11.35,4.2,.62,sbg,sfg).rotation.y=pi
 for(let j=-3;j<=3;j++){
 box(outer,j%2?'#f8e1bc':sbg,x+j*.74,2.96,10.82,.74,.16,1.32).rotation.x=-.22
 }
 if(i!==0){
  cyl(outer,walnut,x+2.4,1.4,10.2,.12,2.8)
  for(let k=0;k<9;k++){
  let a=k*2.399
  oval(outer,['#51754b','#74924c','#859e58'][k%3],x+2.4+sin(a)*.95,3.05+.48*cos(k),10.2+cos(a)*.85,.62,.66,.58)
  }
 }
 }
 batch(outer,true);shadows(outer)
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
 const show1FShell=(fl===1)&&mainShellV3Ready
 mainShellV3.visible=show1FShell
 legacyShell1F.visible=!show1FShell
 ceiling.visible=!show1FShell
 archCounter.visible=!show1FShell
 archChandelier.visible=!show1FShell
 archFitting.visible=(fl===1)
 archTailor.visible=(fl===1)
 archSalonDecor.visible=(fl===1)
 const fm=data?.shop?.floorMeta?.[String(fl)]
 const activeTheme=fm&&fl!==1?(fm.theme??t):t
 const th=(BD?.DECOR_THEMES||[])[activeTheme%10]||{wall:sage,trim:gold,floor:'#d8c5a5',accent:'#ffe6a8',style:'华丽美观',name:'翡翠鎏金'}
 panelFinish.color.set(fl===0?'#461d2f':th.wall)
 trimFinish.color.set(th.trim)
 // Keep herringbone oak parquet warm & sunlit on default 1F theme (crisp 1K photographic oak tone!)
 stone.color.set(fl===0?'#4a4144':(activeTheme===0&&fl===1?'#e6d4be':(th.floor||'#f4e9d8')))
 bayStone.color.copy(stone.color)
 if(fl===0)box(structure,'#231c24',0,1.9,-5,12,3.8,.14)
 if(activeTheme===6||activeTheme===7||activeTheme===8||fl===0){
  for(const sx of [-4.9,4.9]){
   cyl(structure,th.trim,sx,1.9,-4.72,.14,3.6)
   box(structure,th.wall,sx,3.55,-4.72,.38,.28,.38)
  }
  for(let n=-2;n<=2;n++)oval(structure,th.trim,n*.85,3.52,-4.76,.14,.14,.03)
 }else if(activeTheme===9){
  for(const sx of [-3.8,3.8])box(structure,'#252a30',sx,1.9,-4.78,.05,3.6,.06)
 }
 const zSpec=BD?.FLOOR_ZONES?.find(z=>z.key===fm?.zone)
 const flLabel=fm?.label||(fl===0?'B1':fl+'F')
 const bpName=fm&&BD?.FLOOR_BLUEPRINTS?.[fm.zone]?.[fm.blueprint]?.name||''
 const subTitle=fl===1?('1F 女装 · '+th.name):(flLabel+' · '+(zSpec?.name||'精品展厅')+(bpName?' · '+bpName:''))
 const titleColor=fl!==0&&[3,6,9].includes(activeTheme)?ink:th.accent||'#ffedc0'
 if(fl!==1)label(structure,subTitle,0,3.5,-4.39,2.2,.17,'',ink)
 // B1 Underground Fashion Show & Design Exhibition Hall: clean architectural floor medallion & overhead rig (red carpet rolls out ONLY during live events!)
 if(fl===0){
  cyl(structure,'#252930',0,.012,1.2,1.65,.02)
  cyl(structure,gold,0,.016,1.2,1.72,.012)
  cyl(structure,'#2e343d',0,.02,1.2,1.42,.014)
  label(structure,'B1 · 时尚活动中心',0,.032,1.2,1.5,.32,'#252930','#f4da9b').rotation.x=-pi/2
  box(structure,ink,0,3.52,1.2,2.4,.08,7.8)
  for(let k=-2;k<=3;k++)for(const sx of [-.95,.95])oval(structure,lamp,sx,3.44,k*1.3,.075,.075,.075)
  for(const sx of [-3.4,3.4]){
   cyl(structure,walnut,sx,.26,-3.1,.52,.52);cyl(structure,gold,sx,.53,-3.1,.54,.04)
   const exG=group(structure,sx,1.65,-3.1);garment(exG,sx<0?5:3,sx<0?'#2e6a5c':'#c8526a',0,null,true);exG.scale.setScalar(1.05)
   label(structure,sx<0?'✦ 原创高定展':'✦ 霓裳秀款展',sx,.28,-2.56,.82,.2,'#3a1926','#ffe6a8')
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
  // Upper stainless landing deck (cleanly before storefront wall)
  box(esc,steelMat,0,2.12,1.04,1.2,.16,.38)
  for(let st=0;st<11;st++){
   const step=box(esc,'#3d444a',0,.08+st*.19,-.92+st*.18,.96,.085,.22)
   box(step,'#f0b92b',0,.046,-.095,.94,.012,.024)
   box(step,steelMat,0,.044,.01,.92,.01,.16)
   step.userData.escStep=st;step.userData.racked=true
  }
  label(esc,'⬆ 3D 实景自动扶梯 → '+nextMeta.label,0,2.78,-.25,1.62,.3,'#18473d','#ffe8a8')
 }
 if(tr.elevator){
  const elv=group(structure,ELV_X,0,elvTz)
  elv.userData.walkTransit='elv'
  // Exterior travertine boarding mat & brass floor guide strip
  box(elv,'#e6bf6e',0,.016,-.92,1.24,.024,.58)
  label(elv,'🛗 步入观光梯 → '+nextMeta.label,0,.034,-.92,1.16,.3,'#19493f','#ffe7a4').rotation.x=-pi/2
  // Full height architectural steel & champagne-gold elevator shaft + rear guide rails & hoist cables
  for(const sx of [-.68,.68])for(const sz of [-.66,.66])box(elv,gold,sx,1.92,sz,.075,3.84,.075)
  for(const sy of [.05,2.46,3.78]){
   box(elv,gold,0,sy,-.66,1.44,.08,.08);box(elv,gold,0,sy,.66,1.44,.08,.08)
   box(elv,gold,-.68,sy,0,.08,.08,1.38);box(elv,gold,.68,sy,0,.08,.08,1.38)
  }
  for(const rx of [-.34,.34])box(elv,steelMat,rx,1.92,.59,.04,3.76,.04)
  for(const cx of [-.14,0,.14])cyl(elv,steelMat,cx,3.0,.18,.008,1.6)
  // Right-jamb brushed gold call-button console with glowing up/down rings
  box(elv,steelMat,.75,1.22,-.66,.12,.34,.04)
  oval(elv,'#6ff2b2',.75,1.28,-.685,.026,.026,.012)
  oval(elv,'#ffd86e',.75,1.16,-.685,.026,.026,.012)
  // Digital LED floor transom display above doors
  box(elv,ink,0,2.62,-.67,.82,.26,.05)
  label(elv,'🛗 '+flLabel+'  ▶  '+nextMeta.label,0,2.62,-.70,.76,.21,'#142422','#7bf7c6')
  // Illuminated panoramic glass cab with travertine floor, brass handrails & ceiling light ring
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
  // Smooth bi-parting automatic glass doors facing -Z
  const dL=box(cab,safetyGlass,-.30,1.2,-.59,.57,2.22,.038);dL.userData.elvDoorL=true;dL.userData.racked=true
  const dR=box(cab,safetyGlass,.30,1.2,-.59,.57,2.22,.038);dR.userData.elvDoorR=true;dR.userData.racked=true
  box(dL,gold,.275,0,0,.028,2.22,.048);box(dR,gold,-.275,0,0,.028,2.22,.048)
  box(dL,rubberMat,.29,0,0,.012,2.22,.044);box(dR,rubberMat,-.29,0,0,.012,2.22,.044)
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

const MALE_STAFF_NAMES=['陆景明','周屿白','程慕远','江砚辞']
const EXPR_UV={happy:[0,0],excited:[.5,0],curious:[0,.5],annoyed:[.5,.5]}
function setExpression(av,expr){
 if(!av||!av.faceMat||!av.faceMat.map)return
 const key=EXPR_UV[expr]?expr:'happy'
 if(av.expr===key)return
 av.expr=key
 if(av.faceMat.userData?.realFace){av.faceMat.map.offset.set(0,0);return}
 const [ox,oy]=EXPR_UV[key]
 av.faceMat.map.offset.set(ox,oy)
}
function buildGLBPerson(id,staff,demoType){
 const tmpl=charGLBs[demoType]
 if(!tmpl)return null
 const isKid=demoType==='boy'||demoType==='girl',isMan=demoType==='man'
 const root=group(scene)
 const {root:glbRoot,materials:matList}=cloneCharacterGLB(tmpl)
 root.add(glbRoot)
 // Image #1 authentic Parisian boutique wardrobe + natural skin tones!
 const skinTints=['#fff3ea','#f8e2d2','#efd3be','#fbe8da','#f4d9c4']
 const topPalette=staff?[sage]:isMan?['#e8dfd2','#535d56','#3d4a56','#877564','#494e54','#c9baa4']:isKid?['#d49b80','#89a2b0','#dfc69c','#dbaeb2','#96ad9a','#b2a5ba']:['#ffffff','#f6ede0','#f5e6db','#e4d4be','#d5c3ae','#b5c4b2']
 const botPalette=isMan?['#2e353b','#4c433a','#323f4c','#5e5348']:isKid?['#4c6175','#725f52','#926d75','#506b5f']:['#f6efe4','#645447','#404d57','#7a6658']
 const hairPalette=['#4f3324','#2c201b','#6f4a36','#3b271e','#5c3d2d']
 const accPalette=staff?['#d4ad64']:['#c9a05c','#9e6d53','#7a8f7c','#b89566','#8e6c64']
 const skinTint=skinTints[Math.abs(id)%skinTints.length]
 const topCol=topPalette[Math.abs(id)%topPalette.length]
 const botCol=botPalette[Math.floor(Math.abs(id)/2)%botPalette.length]
 const hairCol=hairPalette[Math.abs(id)%hairPalette.length]
 const accCol=accPalette[Math.abs(id)%accPalette.length]
 const useFloralDress=(demoType==='woman'&&!staff&&(Math.abs(id)%3!==2))
 let faceMat=null
 glbRoot.traverse(o=>{
  if(!o.isMesh||!o.material)return
  const m=o.material
  const hasVCol=!!o.geometry?.attributes?.color
  if(m.name==='Mat_Face'){
   const fm=new T.MeshPhysicalMaterial({
    color:skinTint,map:fleurPBR.faceReal[demoType]||fleurPBR.faceReal.woman,
    normalMap:fleurPBR.skinNorm,normalScale:new T.Vector2(.28,.28),
    roughnessMap:fleurPBR.skinRough,roughness:.68,metalness:0,
    sheen:.28,sheenColor:new T.Color('#ffcbb2'),sheenRoughness:.76,
    vertexColors:hasVCol,envMapIntensity:.26
   })
   fm.name='Mat_Face';fm.userData.realFace=true
   o.material=fm;faceMat=fm
  }else if(m.name==='Mat_Skin'){
   const sm=new T.MeshPhysicalMaterial({
    color:skinTint,map:fleurPBR.skinAlb,normalMap:fleurPBR.skinNorm,normalScale:new T.Vector2(.56,.56),
    roughnessMap:fleurPBR.skinRough,roughness:.72,metalness:0,
    sheen:.30,sheenColor:new T.Color('#ffcbb2'),sheenRoughness:.74,
    vertexColors:hasVCol,envMapIntensity:.24
   })
   sm.name='Mat_Skin';o.material=sm
  }else if(m.name==='Mat_Hair'){
   const hm=new T.MeshPhysicalMaterial({
    color:hairCol,roughness:.44,metalness:.02,sheen:.36,sheenColor:new T.Color('#c8a88d'),
    sheenRoughness:.54,vertexColors:hasVCol,envMapIntensity:.58
   })
   hm.name='Mat_Hair';o.material=hm
  }else if(m.name==='Mat_Top'){
   const tm=new T.MeshPhysicalMaterial({
    color:useFloralDress?'#fffaf2':topCol,
    map:useFloralDress?fleurPBR.floralAlb:isMan?fleurPBR.twillAlb:fleurPBR.linenAlb,
    normalMap:useFloralDress?fleurPBR.floralNorm:isMan?fleurPBR.twillNorm:fleurPBR.linenNorm,
    normalScale:new T.Vector2(.88,.88),
    roughnessMap:useFloralDress?fleurPBR.floralRough:isMan?fleurPBR.twillRough:fleurPBR.linenRough,
    roughness:.88,sheen:.52,sheenColor:new T.Color('#f6ece0'),sheenRoughness:.78,
    vertexColors:hasVCol,envMapIntensity:.46
   })
   tm.name='Mat_Top';o.material=tm
  }else if(m.name==='Mat_Bottom'){
   const bm=new T.MeshPhysicalMaterial({
    color:useFloralDress?'#fffaf2':botCol,
    map:useFloralDress?fleurPBR.floralAlb:fleurPBR.twillAlb,
    normalMap:useFloralDress?fleurPBR.floralNorm:fleurPBR.twillNorm,
    normalScale:new T.Vector2(.85,.85),
    roughnessMap:useFloralDress?fleurPBR.floralRough:fleurPBR.twillRough,
    roughness:.86,sheen:.46,sheenColor:new T.Color('#ece2d5'),sheenRoughness:.78,
    vertexColors:hasVCol,envMapIntensity:.44
   })
   bm.name='Mat_Bottom';o.material=bm
  }else if(m.name==='Mat_Accent'){
   m.color.set(accCol);m.vertexColors=hasVCol;m.needsUpdate=true
  }else if(m.name==='Mat_Shoes'){
   m.roughness=.38;m.vertexColors=hasVCol;m.needsUpdate=true
  }
 })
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
 const bag=group(bagHost,.075,isKid?-.22:-.32,.04)
 box(bag,'#c89964',0,-.115,0,.16,.285,.32)
 for(const a of [-1,1])link(bag,walnut,[0,.13,0],[0,0,a*.115],.012)
 label(bag,'衣装',.083,-.123,0,.255,.079,'','#513923').rotation.y=pi/2
 bag.visible=false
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
function person(id,staff,forcedType){
 let demoType=forcedType
 if(!demoType){
  if(staff){
   const sName=typeof staff==='string'?staff:''
   demoType=MALE_STAFF_NAMES.some(n=>sName.includes(n))?'man':'woman'
  }else{
   // Real-life mall & boutique mix: women, men, boys & girls
   demoType=['woman','man','woman','boy','man','girl','woman','man'][Math.abs(id)%8]
  }
 }
 const glbAv=buildGLBPerson(id,staff,demoType)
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
 const bag=group(elbows[1],.095,-.399,.045)
 box(bag,'#c89964',0,-.115,0,.16,.285,.32)
 for(let a of [-1,1])link(bag,walnut,[0,.13,0],[0,0,a*.115],.012)
 label(bag,'衣装',.083,-.123,0,.255,.079,'','#513923').rotation.y=pi/2
 bag.visible=false
 if(typeof staff=='string')label(root,staff,0,1.99,0,.85,.26,'#19493f')
 root.scale.set(width,height,width)
 batch(head)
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
let data,layout=[],draft=null,sel=-1,signature='',theme=0,edit=false,goal=[],yaw=-.16,pitch=-.04,player=new V(-1.05,1.56,1.42),stamp=0
const keys=new Set(),stick={x:0,z:0}
let hit=[],pointer=null,selectedBox
const product=a=>a[4]??(a[0]<3?a[0]:-1)
// The terminal faces local +Z. Only meshes that change after instancing stay separate.
const kioskLED=['#75efbd','#ffd66b','#6deaff','#ffcc56','#a6ed92','#9cf5bd'].map(color=>new T.MeshBasicMaterial({color}))
function selfTerminal(g){
 shade(g,0,0,1.38,1.35)
 const stand=group(g)
 const display=group(stand,0,1.408,-.113)
 display.rotation.x=-.146
 if(propGLBs.kiosk){
  stand.add(clonePropGLB(propGLBs.kiosk))
  label(stand,'衣 装',0,.407,.325,.179,.069,'','#654020')
 }else{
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
  label(stand,'衣 装',0,.407,.325,.179,.069,'','#654020')
  box(stand,ink,.074,1.044,.129,.343,.02,.279)
  box(stand,'#386266',.074,1.056,.129,.304,.01,.239)
  const reader=group(stand,-.239,1.101,.167)
  reader.rotation.x=-.61
  box(reader,ink,0,0,0,.14,.218,.068)
  box(reader,'#79ccbc',0,.032,.036,.113,.103,.01)
  for(let i=0;i<3;i++)box(reader,i===2?gold:cream,-.038+i*.038,-.057,.039,.028,.023,.009)
  box(stand,steelMat,0,1.359,-.196,.095,.675,.082)
  box(display,ink,0,0,0,.656,.474,.075)
  box(display,'#174641',0,0,.041,.602,.414,.014)
  box(display,gold,0,-.166,.052,.464,.01,.015)
 }
 label(display,'自 助 收 银',0,.116,.052,.538,.113,'','#fff2cb')
 const status=['欢迎自助结账','顾客前往中','扫描商品','扫码付款','整理装袋','支付成功'].map((text,n)=>{
  const panel=label(display,text,0,-.048,.054,.526,.131,n===3?'#f2c875':'#dff5e7','#173830')
  panel.visible=!n
  return panel
 })
 const signal=box(stand,kioskLED[0],0,1.677,-.153,.535,.035,.053)
 const beam=box(stand,kioskLED[2],.074,1.067,.13,.298,.01,.014)
 const slip=box(stand,white,0,.802,.299,.181,.104,.006)
 slip.rotation.x=-.42
 for(const m of [signal,beam,slip])m.userData.racked=true
 beam.visible=slip.visible=false
 batch(stand)
 stand.traverse(m=>{if(m.isMesh)m.userData.racked=true})
 g.userData.kiosk={stand,status,signal,beam,slip,stage:0}
}
function showTerminal(k,stage,now){
 if(k.stage!==stage){
  k.status[k.stage].visible=false
  k.stage=stage;k.status[stage].visible=true
  k.signal.material=kioskLED[stage]
  k.beam.visible=stage===2;k.slip.visible=stage===5
 }
 if(stage===2)k.beam.position.z=.13+.105*sin(now*9)
}
function fixtureModel(g,k,id,count,price,live=g.parent===decor){
 if(k===6){
 // Image #1 (01 Main Store Panorama) & Image #4 Signature: Sculptural Oval Calacatta Marble & Fluted Walnut Island!
 shade(g,0,0,2.55,1.35)
 if(propGLBs.island){
  g.add(groundObject(clonePropGLB(propGLBs.island),0))
  buildEucalyptusBouquet(g,0,1.13,-.04,1.06)
 }else{
  const ped=new T.Mesh(new T.CylinderGeometry(.56,.58,.80,40),marbleMat)
  ped.scale.set(1.48,1,.68);ped.position.y=.40;g.add(ped)
  const trim=new T.Mesh(new T.CylinderGeometry(.575,.575,.04,40),mat(gold))
  trim.scale.set(1.49,1,.69);trim.position.y=.02;g.add(trim)
  const slab=new T.Mesh(new T.CylinderGeometry(.64,.64,.062,40),marbleMat)
  slab.scale.set(1.52,1,.74);slab.position.y=.83;g.add(slab)
  form(g,'#ece4d6',[[.055,.86],[.10,.94],[.105,1.06],[.06,1.15],[.048,1.19]],0,0,-.04,1)
  buildEucalyptusBouquet(g,0,1.14,-.04,1.08)
  for(const tx of [-.18,.18]){
   box(g,gold,tx,.872,.26,.22,.022,.14)
   box(g,cream,tx,.878,.26,.19,.014,.11)
  }
  for(const [sx,sz,idxs] of [[-.52,-.14,[0,1,2]],[.52,-.14,[3,0]]]){
   idxs.forEach((mi,ci)=>{
    const fmat=stackPBRMats[mi%stackPBRMats.length],cy=.882+ci*.044
    box(g,fmat,sx,cy,sz,.34,.040,.24)
    cyl(g,fmat,sx,cy,sz+.118,.020,.338).rotation.z=pi/2
   })
  }
 }
 // Live clickable stock folded stacks flanking the trays (1K photographic linen/knit PBR tinted to live SKU!)
 if(id>=0&&count>0){
  const spec=data?.shop?.designs?.[id]
  const stackN=Math.min(4,Math.max(1,Math.ceil(count/2)))
  for(const side of [-1,1]){
   const stackG=group(g,side*.50,.862,.14)
   for(let n=0;n<stackN;n++){
    const col=spec?.color||palettes[id%6][(n+(side>0?3:0))%8]
    const useKnit=n%2===0&&!spec?.motif
    const fmat=spec?.motif?textile(col,spec?.pattern??0,spec?.motif,0):new T.MeshPhysicalMaterial({
     color:new T.Color(col).lerp(new T.Color('#f4ede0'),.35),
     map:useKnit?fleurPBR.knitAlb:fleurPBR.linenAlb,
     normalMap:useKnit?fleurPBR.knitNorm:fleurPBR.linenNorm,
     normalScale:new T.Vector2(useKnit?.95:.75,useKnit?.95:.75),
     roughnessMap:useKnit?fleurPBR.knitRough:fleurPBR.linenRough,
     roughness:.92,sheen:.58,sheenRoughness:.82,sheenColor:new T.Color('#f7efe0'),envMapIntensity:.45
    })
    const cy=.023+n*.044
    box(stackG,fmat,0,cy,-.01,.32,.040,.22)
    cyl(stackG,fmat,0,cy,.10,.020,.318).rotation.z=pi/2
   }
   if(live){
    stackG.traverse(m=>m.userData.racked=true);displayItems.push({node:stackG,k:id,home:stackG.position.clone()})
   }
  }
 }
 if(id>=0&&live){
  for(const a of [0,pi]){
   const p2=group(g);p2.rotation.y=a
   box(p2,cream,0,.925,.39,.40,.105,.010)
   const plate=label(p2,(id>=6?window.itemName(id):shortNames[id])+' · ¥'+price,0,.925,.398,.40,.105,id>=6?'#664124':'#1c443c',id>=6?'#ffe39a':'#fff2ce')
   plate.userData.sku=id;allPriceTags.push(plate)
   if(id>=6)priceTags.push(plate)
  }
 }
 return
 }
 if(k===7){
 shade(g,0,0,1.5,1.5)
 if(propGLBs.mannequin){
  const mq=groundObject(clonePropGLB(propGLBs.mannequin),0)
  if(id>=0&&count>0){const bust=mq.getObjectByName('CoutureBust');if(bust)bust.visible=false}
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
 if(live){
  dress.traverse(m=>m.userData.racked=true);displayItems.push({node:dress,k:id,home:dress.position.clone()})
 }
 }
 if(!live)return
 const plate=label(g,(id>=6?window.itemName(id):shortNames[id])+' ¥'+price,0,.14,.485,.74,.18,id>=6?'#664124':'#1c443c','#ffe7a8')
 plate.userData.sku=id;allPriceTags.push(plate)
 if(id>=6)priceTags.push(plate)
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
  const mir=groundObject(clonePropGLB(propGLBs.mirror),0)
  mir.traverse(o=>{
   if(!o.isMesh)return
   if(o.name==='MirrorArchTop')o.visible=false
   if(o.material?.name==='Mat_Mirror'){o.material=fittingMirror}
  })
  g.add(mir)
  // Crisp vertical arched mirror glass top with real CubeCamera boutique reflection!
  const archGlass=new T.Mesh(new T.CircleGeometry(.32,28,0,pi),fittingMirror)
  archGlass.position.set(0,1.48,0);g.add(archGlass)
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
 const markPick=(node,lbl)=>{
  if(!live||!node)return
  node.traverse(m=>{m.userData.racked=true})
  displayItems.push({node,k:-1,home:node.position.clone(),homeRot:node.rotation.clone(),homeScale:node.scale.clone(),label:lbl})
 }
 if(fx.id===49){
  if(propGLBs.sketch_frame){
   const sf=groundObject(clonePropGLB(propGLBs.sketch_frame),0);sf.scale.setScalar(1.55);g.add(sf)
  }else{
   box(g,walnut,0,.06,0,.72,.12,.46)
   cyl(g,gold,0,.49,0,.036,.78)
   box(g,gold,0,1.26,0,.76,1.1,.068)
   box(g,panelFinish,0,1.26,.038,.695,1.035,.02)
   label(g,'本 季 精 选',0,1.634,.054,.59,.14,'#253a34')
   const sample=garment(g,3,'#ebae99',1.41,{sleeve:0,trim:2})
   sample.scale.setScalar(.46);sample.position.z=.12
   box(g,gold,0,.846,.054,.51,.012,.012)
  }
 }else if(fx.id===51){
  // Gift wrapping worktop, paper rolls, ribbon spools and a dispenser.
  box(g,wood,0,.444,0,1.89,.88,.702)
  box(g,cream,0,.924,0,1.97,.084,.758)
  if(propGLBs.ribbon_rack){const rr=groundObject(clonePropGLB(propGLBs.ribbon_rack),.966);rr.position.x=.48;g.add(rr)}
  if(propGLBs.gift_boxes){const gb=groundObject(clonePropGLB(propGLBs.gift_boxes),.966);gb.position.x=-.46;gb.scale.setScalar(.85);g.add(gb)}
  for(const side of [-1,1]){
   box(g,panelFinish,.464*side,.462,.353,.897,.78,.023)
   box(g,gold,.135*side,.629,.383,.143,.026,.038)
   cyl(g,gold,.82*side,1.172,-.23,.021,.42)
  }
  link(g,gold,[-.84,1.361,-.23],[.84,1.361,-.23],.019)
  for(let j=-3;j<=3;j++)cyl(g,linen[(j+3)%linen.length],j*.215,1.361,-.23,.093,.2).rotation.z=pi/2
  if(!propGLBs.gift_boxes){ribbonBox(g,-.56,.969,.013,2);ribbonBox(g,0,.969,.013,1)}
  box(g,ink,.612,1.029,.11,.318,.122,.195)
  cyl(g,gold,.614,1.121,.105,.096,.068).rotation.x=pi/2
 }else if(fx.id===52){
  box(g,c,0,.07,0,.81,.14,.62)
  for(const side of [-1,1])box(g,c,.36*side,.89,0,.046,1.56,.54)
  for(let j=0;j<3;j++){
   const y=.18+.527*j
   box(g,wood,0,y,0,.78,.047,.58)
   for(let n=-2;n<=2;n++){
    const z=.066*n
    box(g,n%2?cream:panelFinish,0,y+.188,z,.498,.332,.062)
    for(const s of [-1,1])link(g,gold,[s*.094,y+.352,z],[0,y+.441,z],.009)
   }
  }
 }else if(fx.id===58){
  box(g,c,0,.97,0,1.86,1.92,.686)
  box(g,ink,0,.974,.345,1.79,1.845,.019)
  for(const side of [-1,1]){
   box(g,c,side*.45,.973,.363,.872,1.82,.024)
   box(g,steelMat,side*.121,.997,.393,.038,.264,.045)
   for(let n=0;n<4;n++)box(g,ink,side*.45,1.49+n*.067,.378,.476,.022,.009)
  }
  label(g,'清 洁 用 具',0,1.329,.385,.67,.148,'#253a34')
 }else if(sh==='arch_rack'){
  if(propGLBs.arch_rack){
   g.add(groundObject(clonePropGLB(propGLBs.arch_rack),0))
  }else if(propGLBs.rack){
   g.add(groundObject(clonePropGLB(propGLBs.rack),0))
  }else{
   box(g,walnut,0,.08,0,1.9,.14,.74);box(g,c,0,.16,0,1.86,.03,.7)
   for(const s of [-.86,.86])cyl(g,c,s,.96,0,.028,1.58)
   mesh(g,new T.TorusGeometry(.86,.028,12,36,pi),c,0,1.74,0)
  }
  for(let n=0;n<4;n++){const m=group(g,-.54+n*.36,1.55,0);m.rotation.y=-.5;garment(m,(fx.id+n)%6,palettes[(fx.id+n)%6][n%8]);m.scale.setScalar(.96);markPick(m,fx.name+' · 礼服成衣')}
 }else if(sh==='double_rack'){
  if(propGLBs.double_rack){
   g.add(groundObject(clonePropGLB(propGLBs.double_rack),0))
  }else{
   box(g,walnut,0,.07,0,1.92,.14,.78);box(g,gold,0,.15,0,1.88,.025,.74)
   for(const sz of [-.22,.22]){
    for(const sx of [-.86,.86])cyl(g,c,sx,.94,sz,.024,1.56)
    link(g,c,[-.86,1.65,sz],[.86,1.65,sz],.024)
   }
  }
  for(const sz of [-.22,.22]){
   for(let n=0;n<4;n++){const m=group(g,-.54+n*.36,1.52,sz);m.rotation.y=sz>0?-.45:.45;garment(m,(fx.id+n)%6,palettes[(fx.id+n)%6][n%8]);m.scale.setScalar(.86);markPick(m,fx.name+' · 精选成衣')}
  }
 }else if(sh==='pants_rack'){
  box(g,walnut,0,.07,0,1.88,.14,.72)
  for(const sx of [-.84,.84])cyl(g,c,sx,.62,0,.028,1.08)
  link(g,gold,[-.84,1.14,0],[.84,1.14,0],.028)
  for(let n=0;n<8;n++){
   const px=-.68+n*.195
   link(g,steelMat,[px,1.14,-.24],[px,1.14,.24],.012)
   const pg=group(g,px,.82,0)
   box(pg,textile(['#2b3e52','#4a5562','#6e5a46','#24303c','#8a7a68'][n%5],n%2),0,0,0,.085,.62,.42)
   markPick(pg,fx.name+' · 精选裤装')
  }
 }else if(sh==='kids_rack'){
  if(propGLBs.kids_rack){
   g.add(groundObject(clonePropGLB(propGLBs.kids_rack),0))
  }else{
   box(g,cream,0,.06,0,1.78,.12,.68);box(g,c,0,.13,0,1.74,.03,.64)
   for(const sx of [-.78,.78])cyl(g,c,sx,.72,0,.026,1.18)
   link(g,c,[-.78,1.26,0],[.78,1.26,0],.026)
  }
  for(let n=0;n<5;n++){const m=group(g,-.56+n*.28,1.15,0);m.rotation.y=-.5;garment(m,n%4,['#f2b866','#e98c9a','#73b7d4','#88c498','#d59be0'][n]);m.scale.setScalar(.72);markPick(m,fx.name+' · 萌趣童装')}
 }else if(sh==='grid_shelf'){
  if(propGLBs.arch_cabinet){
   g.add(groundObject(clonePropGLB(propGLBs.arch_cabinet),0))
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
   g.add(clonePropGLB(propGLBs.jewelry_case))
  }else{
   box(g,c,0,.48,0,.84,.96,.72);box(g,gold,0,.98,0,.86,.045,.74)
   box(g,'#122b25',0,1.02,0,.76,.03,.64)
   const gl=new T.MeshStandardMaterial({color:'#e8f8fb',transparent:true,opacity:.24,roughness:.04,metalness:.16,envMapIntensity:1.95,depthWrite:false})
   box(g,gl,0,1.36,0,.8,.66,.68)
   for(const sx of [-.39,.39])for(const sz of [-.33,.33])cyl(g,gold,sx,1.36,sz,.014,.66)
   box(g,lamp,0,1.66,0,.64,.02,.04)
  }
  const j1=group(g,-.06,1.25,0);accessoryModel(j1,13,'#e6c05a',0).scale.setScalar(.86);markPick(j1,'💎 珍珠项链首饰')
  const j2=group(g,.21,1.14,.11);accessoryModel(j2,14,'#d4a644',0);markPick(j2,'💎 鎏金耳饰戒指盒')
 }else if(sh==='shoe_rack'){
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
 }else if(sh==='bag_rack'){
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
 }else if(sh==='warehouse_rack'){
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
 }else if(sh==='garment_cart'){
  for(const sx of [-.8,.8])for(const sz of [-.24,.24])cyl(g,ink,sx,.05,sz,.05,.04).rotation.z=pi/2
  box(g,steelMat,0,.12,0,1.76,.045,.58)
  for(const sx of [-.82,.82])cyl(g,steelMat,sx,.9,0,.022,1.52)
  link(g,steelMat,[-.82,1.65,0],[.82,1.65,0],.022)
  for(let n=0;n<5;n++){const m=group(g,-.56+n*.28,1.48,0);m.rotation.y=-.5;garment(m,(fx.id+n)%6,palettes[(fx.id+n)%6][n%8]);m.scale.setScalar(.86);markPick(m,'🛒 理货挂车成衣')}
 }else if(sh==='clearance_bin'){
  if(propGLBs.vintage_trunk){
   const trk=groundObject(clonePropGLB(propGLBs.vintage_trunk),0);trk.scale.setScalar(1.35);g.add(trk)
  }else{
   box(g,walnut,0,.18,0,1.86,.36,.74);box(g,c,0,.58,0,1.9,.42,.78);box(g,gold,0,.81,0,1.92,.04,.8)
   for(let n=0;n<9;n++){
    const fg=group(g,-.68+(n%3)*.68,.84+Math.floor(n/3)*.065,-.16+Math.floor(n/3)*.16)
    fg.rotation.y=(n%3-.5)*.22
    box(fg,textile(palettes[n%6][n%8],n%2),0,0,0,.44,.07,.32)
    markPick(fg,'🔥 特惠清仓单品')
   }
   label(g,'🔥 特惠清仓',0,.58,.4,.84,.22,'#a62c24','#ffe8a4')
  }
 }else if(sh==='fire_ext'){
  box(g,steelMat,0,.04,0,.44,.08,.44);box(g,steelMat,0,.54,-.18,.38,1.0,.05)
  cyl(g,'#c92a22',0,.36,.02,.1,.52);cyl(g,gold,0,.66,.02,.04,.1);link(g,ink,[.04,.64,.02],[.11,.36,.08],.014)
  label(g,'🧯 消防安全',0,.86,-.14,.34,.12,'#b5261e','#fff4d6')
 }else if(sh==='round_rack'){
  if(propGLBs.round_rack){
   g.add(groundObject(clonePropGLB(propGLBs.round_rack),0))
  }else{
   cyl(g,walnut,0,.09,0,.72,.16);cyl(g,c,0,.95,0,.04,1.65)
   mesh(g,new T.TorusGeometry(.44,.022,12,40),c,0,1.645,0).rotation.x=pi/2
  }
  for(let n=0;n<4;n++){const a=n*pi/2,m=group(g,.44*cos(a),1.52,.44*sin(a));m.rotation.y=-a;garment(m,(fx.id+n)%6,palettes[(fx.id+n)%6][n%8]);m.scale.setScalar(.84);markPick(m,fx.name+' · 旋转陈列衣')}
 }else if(sh==='glass_case'){
  box(g,c,0,.48,0,.84,.96,.72);box(g,gold,0,.98,0,.86,.04,.74)
  const gl=new T.MeshStandardMaterial({color:'#e5f7fa',transparent:true,opacity:.28,roughness:.06,metalness:.14,envMapIntensity:1.8,depthWrite:false})
  box(g,gl,0,1.38,0,.8,.76,.68)
  for(const sx of [-.39,.39])for(const sz of [-.33,.33])cyl(g,gold,sx,1.38,sz,.014,.76)
  const gg=group(g,0,1.28,0);accessoryModel(gg,10+(fx.id%5),c,0);markPick(gg,'💎 玻璃展柜珍品')
 }else if(sh==='step_stand'){
  if(propGLBs.step_stand){
   g.add(groundObject(clonePropGLB(propGLBs.step_stand),0))
   const tiers=[[-.52,.575,.23],[0,.815,.01],[.36,1.055,-.21]]
   tiers.forEach(([tx,ty,tz],n)=>{const sg=group(g,tx,ty,tz);accessoryModel(sg,12,(n%2?c:'#d9788e'),0);markPick(sg,'👜 阶梯展台包袋')})
  }else{
   box(g,walnut,0,.22,0,1.9,.44,.76);box(g,c,0,.58,-.12,1.6,.28,.46);box(g,gold,0,.82,-.24,1.2,.2,.24)
   for(let n=0;n<3;n++){const sg=group(g,(n-1)*.52,.58+n*.18,0);accessoryModel(sg,12,(n%2?c:'#d9788e'),0);markPick(sg,'👜 阶梯展台包袋')}
  }
 }else if(sh==='tower'){
  if(propGLBs.scarf_stand){
   g.add(groundObject(clonePropGLB(propGLBs.scarf_stand),0))
  }else{
   cyl(g,walnut,0,.1,0,.44,.2);cyl(g,gold,0,.98,0,.04,1.76)
   for(let l=0;l<3;l++){
    cyl(g,c,0,.55+l*.45,0,.38-l*.05,.04)
    const tg=group(g,0,.72+l*.45,0);accessoryModel(tg,10+((fx.id+l)%5),c,0).scale.setScalar(.75);markPick(tg,'🧣 精致服饰配件')
   }
  }
 }else if(sh==='duo_mannequin'){
  box(g,walnut,0,.1,0,1.9,.2,.76);box(g,gold,0,.21,0,1.92,.03,.78)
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
  if(propGLBs.table){
   g.add(groundObject(clonePropGLB(propGLBs.table),0))
  }else{
   cyl(g,gold,0,.28,0,.14,.52);cyl(g,c,0,.56,0,.48,.06);cyl(g,gold,0,.54,0,.49,.02)
   oval(g,'#d97890',0,.68,0,.12,.14,.12)
  }
 }else if(sh==='lamp'){
  cyl(g,gold,0,.06,0,.26,.1);cyl(g,gold,0,.95,0,.03,1.72)
  oval(g,lamp,0,1.82,0,.22,.28,.22);mesh(g,new T.TorusGeometry(.24,.02,10,32),c,0,1.78,0).rotation.x=pi/2
 }else if(sh==='fountain'){
  cyl(g,cream,0,.35,0,.46,.7);cyl(g,'#9ed8e0',0,.72,0,.4,.06);cyl(g,gold,0,.98,0,.1,.52)
  for(let n=0;n<6;n++)oval(g,c,.22*cos(n),1.15,.22*sin(n),.1,.1,.1)
 }else if(sh==='screen'){
  for(let n=-1;n<=1;n++){
   box(g,c,n*.62,.96,Math.abs(n)*.08,.56,1.86,.06)
   box(g,gold,n*.62,.96,Math.abs(n)*.08+.035,.48,1.72,.012)
  }
 }else if(sh==='carpet'){
  if(propGLBs.jute_rug){
   g.add(groundObject(clonePropGLB(propGLBs.jute_rug),.005))
  }else{
   box(g,c,0,.02,0,1.95,.035,.86);box(g,gold,0,.025,0,1.82,.038,.74)
  }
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
  if(propGLBs.planter)g.add(groundObject(clonePropGLB(propGLBs.planter),0))
  else plant(g,0,0,1.15)
 }else if(sh==='bench'){
  if(propGLBs.bench)g.add(groundObject(clonePropGLB(propGLBs.bench),0))
  else{box(g,walnut,0,.19,0,1.9,.28,.68);box(g,c,0,.4,0,1.94,.18,.74)}
 }else if(sh==='cabinet'){
  if(propGLBs.cabinet){
   g.add(groundObject(clonePropGLB(propGLBs.cabinet),0))
   for(let n=0;n<4;n++){const m=group(g,-.54+n*.36,1.52,.02);m.rotation.y=-.5;garment(m,(fx.id+n)%6,palettes[(fx.id+n)%6][n%8]);markPick(m,fx.name+' · 高定成衣')}
  }else if(propGLBs.arch_cabinet){
   g.add(groundObject(clonePropGLB(propGLBs.arch_cabinet),0))
  }else{
   rack(g,fx.id%6,4,128,false)
  }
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
 label(g,'☕ 香氛茶歇',0,.56,.348,.68,.18,'#153a33','#ffe49e')
 for(let s=0;s<3;s++){
 const puff=oval(g,new T.MeshBasicMaterial({color:0xfff6e5,transparent:true,opacity:.5}),.18+(s-1)*.04,1.22+s*.1,.08,.045,.045,.045)
 puff.userData.steam=s;puff.userData.racked=true
 }
 }
}
function priceTag(g,id,price,y=1.86,z=.024){
 if(id<0)return
 for(const a of [0,pi]){
  const p2=group(g);p2.rotation.y=a
  const plate=label(p2,(id>=6?window.itemName(id):shortNames[id])+' · ¥'+price,0,y,z,.88,.22,id>=6?'#664124':'#20453e',id>=6?'#ffe39a':'#fff2ce')
  plate.userData.sku=id;allPriceTags.push(plate)
  if(id>=6)priceTags.push(plate)
 }
}
function pushDisplayGarment(g,id,x,y,z,rotY=-.55,scale=1,worn=false,idx=0){
 const spec=data?.shop?.designs?.[id]
 const m=group(g,x,y,z);m.rotation.y=rotY
 garment(m,spec?.kind??id,spec?.color||palettes[id%6][idx%8],0,spec,worn)
 if(scale!==1)m.scale.setScalar(scale)
 batch(m);m.traverse(n=>n.userData.racked=true)
 displayItems.push({node:m,k:id,home:m.position.clone()})
}
function storeDisplay(g,k,id,count,price){
 const fx=BD.FIXTURES_60[k-2],c=fx.color||gold,sh=fx.shape
 if(sh==='mannequin'){fixtureModel(g,7,id,count,price);return}
 if(sh==='island'){fixtureModel(g,6,id,count,price);return}
 if(sh==='rack'){rack(g,id,count,price);return}
 shade(g,0,0,smallKinds.includes(k)?1.4:2.8,1.4)
 if(sh==='arch_rack'){
  if(propGLBs.arch_rack){
   g.add(groundObject(clonePropGLB(propGLBs.arch_rack),0))
  }else{
   box(g,walnut,0,.08,0,1.9,.14,.74);box(g,c,0,.16,0,1.86,.03,.7)
   for(const s of [-.86,.86])cyl(g,c,s,.96,0,.028,1.58)
   mesh(g,new T.TorusGeometry(.86,.028,12,36,pi),c,0,1.74,0)
  }
  const span=count>1?1.24/(count-1):0
  for(let n=0;n<count;n++)pushDisplayGarment(g,id,count>1?-.62+n*span:0,1.55,0,-.5,.96,false,n)
  priceTag(g,id,price,propGLBs.arch_rack?2.22:1.92,.03)
 }else if(sh==='double_rack'){
  if(propGLBs.double_rack){
   g.add(groundObject(clonePropGLB(propGLBs.double_rack),0))
  }else{
   box(g,walnut,0,.07,0,1.92,.14,.78);box(g,gold,0,.15,0,1.88,.025,.74)
   for(const sz of [-.22,.22]){
    for(const sx of [-.86,.86])cyl(g,c,sx,.94,sz,.024,1.56)
    link(g,c,[-.86,1.65,sz],[.86,1.65,sz],.024)
   }
  }
  const per=Math.ceil(count/2)
  for(let n=0;n<count;n++){
   const rail=n<per?-.22:.22,idx=n<per?n:n-per,len=n<per?per:count-per
   const span=len>1?1.32/(len-1):0
   pushDisplayGarment(g,id,len>1?-.66+idx*span:0,1.52,rail,rail>0?-.45:.45,.86,false,n)
  }
  priceTag(g,id,price,propGLBs.double_rack?1.96:1.88,.04)
 }else if(sh==='round_rack'){
  if(propGLBs.round_rack){
   g.add(groundObject(clonePropGLB(propGLBs.round_rack),0))
  }else{
   cyl(g,walnut,0,.09,0,.72,.16);cyl(g,c,0,.95,0,.04,1.65)
   mesh(g,new T.TorusGeometry(.44,.022,12,40),c,0,1.645,0).rotation.x=pi/2
  }
  for(let n=0;n<count;n++){
   const a=n*2*pi/Math.max(1,count)
   pushDisplayGarment(g,id,.44*cos(a),1.52,.44*sin(a),-a,.84,false,n)
  }
  priceTag(g,id,price,1.96,.03)
 }else if(sh==='duo_mannequin'){
  box(g,walnut,0,.1,0,1.9,.2,.76);box(g,gold,0,.21,0,1.92,.03,.78)
  for(let n=0;n<2;n++){
   const s=n?-0.48:0.48
   cyl(g,gold,s,.82,0,.03,1.06)
   form(g,'#e7d7bf',[[.07,1.04],[.16,1.12],[.13,1.25],[.17,1.44],[.15,1.53],[.05,1.59]],s,0,0,.68)
   if(n<count)pushDisplayGarment(g,id,s,1.55,0,0,.92,true,n)
  }
  priceTag(g,id,price,.18,.4)
 }else if(sh==='kids_rack'||sh==='garment_cart'){
  if(sh==='kids_rack'){
   if(propGLBs.kids_rack){
    g.add(groundObject(clonePropGLB(propGLBs.kids_rack),0))
   }else{
    box(g,cream,0,.06,0,1.78,.12,.68);box(g,c,0,.13,0,1.74,.03,.64)
    for(const sx of [-.78,.78])cyl(g,c,sx,.72,0,.026,1.18)
    link(g,c,[-.78,1.26,0],[.78,1.26,0],.026)
   }
  }else{
   for(const sx of [-.8,.8])for(const sz of [-.24,.24])cyl(g,ink,sx,.05,sz,.05,.04).rotation.z=pi/2
   box(g,steelMat,0,.12,0,1.76,.045,.58)
   for(const sx of [-.82,.82])cyl(g,steelMat,sx,.9,0,.022,1.52)
   link(g,steelMat,[-.82,1.65,0],[.82,1.65,0],.022)
  }
  const span=count>1?1.24/(count-1):0,y=sh==='kids_rack'?1.15:1.48,sc=sh==='kids_rack'?.72:.86
  for(let n=0;n<count;n++)pushDisplayGarment(g,id,count>1?-.62+n*span:0,y,0,-.5,sc,false,n)
  priceTag(g,id,price,sh==='kids_rack'?1.46:1.84,.03)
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
 }else if(sh==='cabinet'&&propGLBs.cabinet){
  g.add(groundObject(clonePropGLB(propGLBs.cabinet),0))
  const nVis=Math.min(6,count),span=nVis>1?1.24/(nVis-1):0
  for(let n=0;n<nVis;n++)pushDisplayGarment(g,id,nVis>1?-.62+n*span:0,1.52,.02,-.55,1,false,n)
  priceTag(g,id,price,2.16,.04)
 }else if(sh==='step_stand'&&propGLBs.step_stand){
  g.add(groundObject(clonePropGLB(propGLBs.step_stand),0))
  const tiers=[[-.52,.575,.23],[0,.815,.01],[.36,1.055,-.21],[-.24,.815,.01],[.46,.575,.23],[-.36,1.055,-.21]]
  for(let n=0;n<Math.min(count,tiers.length);n++){
   const [tx,ty,tz]=tiers[n]
   pushDisplayGarment(g,id,tx,ty,tz,0,.78,false,n)
  }
  priceTag(g,id,price,1.34,-.21)
 }else if(sh==='table'&&propGLBs.table){
  g.add(groundObject(clonePropGLB(propGLBs.table),0))
  priceTag(g,id,price,1.16,.02)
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
function rebuild(items,t){
 const curFloor=data?.shop?.currentFloor??1
 const activeItems=edit||curFloor===1?items:(data?.shop?.floorLayouts?.[String(curFloor)]||[])
 let key=JSON.stringify([activeItems,t,curFloor,data.shop.scale,data.shop.transit,data.shop.floorMeta,data.shop.shelf,data.shop.price,data.shop.designs,data.shop.expanded,edit,sel])
 if(key===signature)return
 signature=key
 if(grip)putDown()
 extend(data.shop.expanded,data.shop.scale||0);clear(decor);displayItems.length=priceTags.length=allPriceTags.length=0;backdrop(t);layout=activeItems;hit=[]
 const amounts=ShopDisplay.allocation(activeItems,data.shop.shelf)
 activeItems.forEach(([k,x,z,r],i)=>{
 const startIndex=displayItems.length
 const g=group(decor,x,0,z);g.rotation.y=r*pi/2
 const id=product(activeItems[i])
 const small=smallKinds.includes(k)
 if(k>=6){
 const qty=amounts[i]
 if(curFloor===1&&k>=13&&id>=0&&ShopDisplay.capacity(k))storeDisplay(g,k,id,qty,data.shop.price[id])
 else fixtureModel(g,k,id,qty,id>=0?data.shop.price[id]:0)
 }else if(id>=0){
 if(k===3&&propGLBs.cabinet){
  shade(g,0,0,2.6,1.35)
  g.add(groundObject(clonePropGLB(propGLBs.cabinet),0))
  const nVis=Math.min(6,amounts[i]),span=nVis>1?1.24/(nVis-1):0
  for(let n=0;n<nVis;n++)pushDisplayGarment(g,id,nVis>1?-.62+n*span:0,1.52,.02,-.55,1,false,n)
  priceTag(g,id,data.shop.price[id],2.16,.04)
 }else if(k===3&&propGLBs.arch_cabinet){
  shade(g,0,0,2.2,1.2)
  g.add(groundObject(clonePropGLB(propGLBs.arch_cabinet),0))
  priceTag(g,id,data.shop.price[id],2.14,.04)
 }else{
  rack(g,id,amounts[i],data.shop.price[id])
  if(k===3){
  for(const side of [-1,1]){
  box(g,walnut,.96*side,1,0,.071,1.96,.79)
  box(g,gold,.96*side,1,.4,.022,1.96,.02)
  }
  box(g,wood,0,1.99,0,2.04,.093,.84)
  box(g,lamp,0,1.93,.27,1.87,.017,.034)
  }
 }
 }else if(k===3){
  if(propGLBs.arch_cabinet){shade(g,0,0,2.0,1.2);g.add(groundObject(clonePropGLB(propGLBs.arch_cabinet),0))}
  else{box(g,wood,0,.75,0,2,.085,.8);for(let side of [-1,1])box(g,walnut,side*.84,.36,0,.11,.73,.7)}
 }else if(k===4){
  if(propGLBs.planter){shade(g,0,0,1.4,1.15);g.add(groundObject(clonePropGLB(propGLBs.planter),0))}
  else plant(g,0,0)
 }
 else{
  shade(g,0,0,2.9,1.5)
  if(propGLBs.bench)g.add(groundObject(clonePropGLB(propGLBs.bench),0))
  else if(propGLBs.sofa)g.add(groundObject(clonePropGLB(propGLBs.sofa),0))
  else{box(g,walnut,0,.19,0,1.94,.3,.69);box(g,'#b5825c',0,.405,0,2,.17,.78)}
 }
 let h=id>=0||k>=8?2:k==4?1.6:k==3?1.17:.5
 let w=small?.8:2
 for(let j=startIndex;j<displayItems.length;j++){displayItems[j].slot=i;displayItems[j].piece=j-startIndex}
 hit.push({i,k:id,fixture:k,turn:r*pi/2,x,z,w:small?.4:(r%2?.4:1),d:small?.4:(r%2?1:.4),h,kiosk:g.userData.kiosk})
 if(edit&&i===sel){
 box(g,new T.MeshBasicMaterial({color:0xffba46,transparent:true,opacity:.45}),0,.029,0,w+.22,.036,small?1.04:1.04)
 }
 })
 batch(decor);shadows(decor);pruneFloorVRAM()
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
 if(deliveries[0].visible&&Math.abs(x+1.07)<.53&&Math.abs(z-3.56-depth)<.51)return false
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
 if(Math.abs(x)>5.04||z>9.22+depth||z< -4.42)return false
 if(z>4.58+depth&&z<5.32+depth&&Math.abs(x)>.74)return false
 // Image #1 1F collisions: Center Calacatta Marble Oval Island, Left Curved Walnut Counter, Back-Right Fitting Salon, Front-Left Tailor Corner!
 if((data?.shop?.currentFloor??1)===1){
  if(Math.abs(x)<.70&&z>-1.76&&z<.68)return false
  if(x<-2.44&&z<-2.54&&z>-4.36)return false
  if(x>2.88&&z<-3.42)return false
  if(x<-4.52&&z>2.22&&z<4.42)return false
 }else{
  if(z< -2.79&&(Math.abs(x)<1.88&&z> -4.21||x>1.6||x< -1.6))return false
 }
 return !hit.some(a=>Math.abs(x-a.x)<a.w+.24&&Math.abs(z-a.z)<a.d+.24)
}
const point=(x,z)=>new V(x,0,z)
function route(x,z,X,Z,avoid=[]){
 let start=[Math.round(x*4),Math.round(z*4)],nodes=[[...start,null]],seen=new Set([start.join()]),best=0,dist=Infinity
 for(let i=0;i<nodes.length;i++){
 let [a,b]=nodes[i],d=(a/4-X)**2+(b/4-Z)**2
 if(d<dist){dist=d;best=i}
 if(d<.021)break
 for(let [m,n] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
 let u=a+m,v=b+n,k=u+','+v
 if(m&&n&&(!free(u/4,b/4)||!free(a/4,v/4)))continue
 if(seen.has(k)||!free(u/4,v/4)||!free((a+m*.5)/4,(b+n*.5)/4))continue
 if(avoid.some(o=>Math.hypot(u/4-o.x,v/4-o.z)<(o.radius??.56)))continue
 seen.add(k);nodes.push([u,v,i])
 }
 }
 let out=[]
 while(best){let [a,b,i]=nodes[best];out.push(point(a/4,b/4));best=i}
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
function avatar(w,dist,dt,angle){
 const spd=dt>.001?dist/dt:0
 const moving=spd>.14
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
 const avoid=[]
 if(Math.hypot(player.x-X,player.z-Z)>.73&&Math.hypot(player.x-p.x,player.z-p.z)>.45)
  avoid.push({x:player.x,z:player.z,radius:player.z>3.5+depth?.47:.68})
 for(const other of walkers.values()){
  if(other===w||!other.root.visible||other.path?.length)continue
  const {x,z}=other.root.position
  if(Math.hypot(x-X,z-Z)>.52&&Math.hypot(x-p.x,z-p.z)>.48)avoid.push({x,z,radius:.39})
 }
 const detour=route(p.x,p.z,X,Z,avoid),end=detour.at(-1)||p
 return Math.hypot(end.x-X,end.z-Z)<.24?detour:route(p.x,p.z,X,Z)
}
// Local separation is cosmetic. Work order and queue ownership remain server decisions.
function steer(w,dt,speed){
 const p=w.root.position
 if(!free(p.x,p.z)){
 let spot=route(0,0,p.x,p.z).at(-1)||point(0,0)
 p.copy(spot);w.routeKey='';w.path=[]
 }
 const others=[player];if(work.client()?.root.visible)others.push(work.client().root.position)
 for(let m of [...walkers.values(),...peers.values()]){
 if(m!==w&&m.root.visible&&m.root.position.distanceToSquared(p)<1.9)others.push(m.root.position)
 }
 let dest=w.path[0]
 while(dest&&p.distanceTo(dest)<.11){w.path.shift();dest=w.path[0];w.stall=0;w.closest=Infinity}
 if(!dest){
  const tooClose=others.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<(o===player?.64:.54))
  if(!tooClose)return 0
 }
 let dx=dest?dest.x-p.x:0,dz=dest?dest.z-p.z:0
 let l=Math.hypot(dx,dz)||1,travel=Math.min(l,dt*speed)
 let bx=p.x,bz=p.z,best=Infinity
 for(let ang of [0,.47,-.47,.97,-.97,1.57,-1.57,2.45,-2.45,pi,7]){
 let x=p.x,z=p.z
 if(ang!==7){
 let d=dest?travel:dt*.6
 x+=d*(cos(ang)*(dest?dx/l:1)-sin(ang)*dz/l);z+=d*(sin(ang)*(dest?dx/l:1)+cos(ang)*dz/l)
 }
 if(!free(x,z))continue
 let score=dest?Math.hypot(dest.x-x,dest.z-z):Math.hypot(x-p.x,z-p.z)*.35
 for(let o of others){
 let gap=Math.hypot(o.x-x,o.z-z),radius=o===player?(w.inService&&z>3.5+depth?.52:.72):w.inService?.54:.64
 score+=Math.max(0,radius-gap)*4.8+Math.max(0,radius+.14-gap)*.42
 }
 if(score<best){best=score;bx=x;bz=z}
 }
 let dist=Math.hypot(bx-p.x,bz-p.z)
 p.x=bx;p.z=bz
 if(dest){
 // A blocked waypoint, not elapsed walking time, triggers a new route.
 const remaining=p.distanceTo(dest)
 if(remaining+.025<(w.closest??Infinity)){w.closest=remaining;w.stall=0}
 else w.stall=(w.stall||0)+dt
 if(w.stall>(w.inService ? .47 : 1.1)){
  const last=w.path.at(-1)
  if(w.inService)w.path=servicePath(w,last.x,last.z)
  else{
   const alt=route(p.x,p.z,last.x,last.z,others)
   w.path=alt.length&&alt.at(-1).distanceTo(last)<.42?alt:route(p.x,p.z,last.x,last.z)
  }
  w.stall=0;w.closest=Infinity
 }
 }
 return dist
}


function shoppingSpot(i,id){
 let options=hit.filter(h=>h.k==i),a=options[Math.floor(id/3)%options.length]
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
  const end=route(1.15,1.5,x,z).at(-1)
  if(end&&Math.hypot(end.x-x,end.z-z)<.19)return [x,z,Math.atan2(a.x-x,a.z-z)]
 }
 return [1.15,-.55,Math.atan2(a.x-1.15,a.z+.55)]
}
function dressGuest(w,k,s,id,age,phase,dt,extras){
 const design=s.designs[k],kind=design?.kind??k
 const look=JSON.stringify([k,design,extras])
 if(!w.outfit||w.outfit.key!==look){
 if(w.outfit){w.outfit.bundle.removeFromParent();w.outfit.held.removeFromParent();w.outfit.worn.removeFromParent()}
 const color=design?.color||palettes[k][Math.floor(id/3)%3]
 const clothMat=textile(color,design?.pattern??0,design?.motif)
 const isChild=w.demoType==='boy'||w.demoType==='girl'
 const held=group(w.root,isChild?.11:.13,isChild?.66:1.00,isChild?.17:.20)
 if(isChild)held.scale.setScalar(.74)
 // Neatly folded draped boutique garment held snugly in the shopper's forearm (zero floating hanger or counter clipping!)
 box(held,clothMat,0,0,0,.22,.058,.17)
 cyl(held,clothMat,0,0,.082,.029,.22).rotation.z=pi/2
 box(held,cream,0,.034,0,.048,.012,.175)
 box(held,gold,0,.037,0,.022,.01,.18)
 const wornY=w.isGLB?(isChild?(kind===1?.64:.92):w.demoType==='man'?(kind===1?1.02:1.45):(kind===1?.98:1.35)):(kind===1?.99:1.367)
 const worn=group(w.torso,0,wornY,0)
 garment(worn,kind,color,0,design,true)
 const wornScale=w.isGLB&&isChild?.68:1
 worn.scale.set((kind===1?1.04:1.00)*wornScale,(kind===2?.91:.94)*wornScale,(kind===1?1.24:1.34)*wornScale)
 const bundle=group(w.torso,isChild?-.16:-.245,isChild?.72:1.127,isChild?.19:.238)
 if(isChild)bundle.scale.setScalar(.72)
 extras.forEach((j,n)=>{
 const q=s.designs[j]
 const g=group(bundle,0,.065*n,0)
 const cloth=textile(q?.color||palettes[j][0],q?.pattern,q?.motif)
 box(g,cloth,0,0,0,.35,.052,.23)
 box(g,cream,.1,.032,.047,.075,.01,.075)
 box(g,gold,-.08,.032,.09,.035,.01,.02)
 })
 w.outfit={held,worn,bundle,key:look}
 }
 const o=w.outfit
 o.bundle.visible=extras.length>0&&phase!=='离店'
 o.bundle.children.forEach((piece,n)=>{
 const t=clamp((age-(n?8.25:6.35))/.65,0,1)
 piece.visible=t>0
 piece.position.set(.065*(1-t),.065*n+.13*sin(t*pi),.25*(1-t))
 if(t>0&&t<1)w.elbows[0].rotation.x=-t
 if(t>0&&phase==='挑选'){
 const stock=displayItems.filter(a=>a.k===extras[n]&&!a.claim&&a!==grip?.a)
 if(stock.length>1){stock[0].claim=true;stock[0].node.visible=false}
 }
 })
 if(o.bundle.visible&&age>6.35){w.arms[0].rotation.x=-.74;w.elbows[0].rotation.x=-1.05}
 const atShelf=phase==='挑选'&&w.path.length===0
 if(atShelf&&!w.reached)w.reached=age
 const reached=age-(w.reached??age)
 const inCubicle=phase==='试穿'&&!w.path.length
 const shelf=displayItems.filter(a=>a.k===k&&!a.claim&&a!==grip?.a)
 if((atShelf&&reached>.44)||age>=9)w.selected=shelf.length>0
 if(inCubicle&&age>=12)w.entered=true
 if((age>=17&&w.entered||w.modeling)&&w.selected)w.changed=true
 if(phase==='自助结账'||phase==='离店')w.changed=false
 if(!w.selected)w.changed=false
 o.held.visible=(w.selected||!!s.offers?.[id]&&!s.offers[id].ext)&&!w.changed&&phase!=='离店'
 if(o.held.visible){
 let blend=phase==='挑选'?clamp((reached-.44)*1.9,0,1):1
 const isKidG=w.demoType==='boy'||w.demoType==='girl'
 const armY=isKidG?.72:w.demoType==='man'?1.08:.98
 o.held.position.set(isKidG?.10:.14,armY+Math.sin(w.step)*.015,isKidG?.15:.21)
 if(blend<1&&shelf.length){
 const rackPoint=shelf[0].node.getWorldPosition(new V())
 o.held.position.lerp(w.root.worldToLocal(rackPoint),1-blend)
 }
 o.held.rotation.set(.12,-.25,sin(w.step)*.035)
 w.arms[1].rotation.x=-.62
 w.elbows[1].rotation.x=-.88
 }
 if(w.isGLB){
  // Never slap a stiff hanger-garment shell over our realistic 7-head sculpted GLB humans!
  o.worn.visible=false
  if(w.skirt)w.skirt.visible=true
  w.body.visible=true
  w.sleeves.forEach(m=>m.visible=true)
 }else{
  o.worn.visible=!!w.changed
  if(w.skirt)w.skirt.visible=!(w.changed&&kind!==0)
  w.body.visible=kind===1||!w.changed
  w.sleeves.forEach(m=>m.visible=kind===1||!w.changed)
 }
 if(w.selected&&phase!=='离店'&&phase!=='排队'&&phase!=='自助结账'){
 if(shelf.length>1){
 const a=shelf[Math.floor(id/3)%shelf.length];a.claim=true;a.node.visible=false
 }
 }
}


let streetPromoter=person(7,'宣传员')
streetPromoter.root.visible=false
const mega=group(streetPromoter.elbows[1],0,-.24,.08)
cyl(mega,gold,0,0,0,.032,.11);cyl(mega,'#c4623e',0,.03,.1,.095,.19,.035).rotation.x=pi/2
const soundRings=[0,1,2].map(n=>{
 const ring=mesh(mega,new T.TorusGeometry(.09+n*.06,.01,6,20),gold,0,.03,.24+n*.08)
 ring.material=new T.MeshBasicMaterial({color:'#ffe08c',transparent:true,opacity:.8})
 return ring
})
const promoterSign=label(streetPromoter.root,'新品特惠 · 欢迎进店！',0,2.24,0,1.5,.28,'#18443a','#ffe7a8')

let pitchStaff=person(5,'推销顾问')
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
 // Shoppers queue neatly facing the Left Curved Fluted Walnut Checkout Counter (zero marble island overlap!)
 for(const [qx,qz,qa] of [[-3.75,-2.16,pi],[-2.95,-2.16,pi],[-2.15,-2.16,-pi/2],[-1.55,-1.55,-pi*.75],[-1.55,-.65,pi],[-1.55,.25,pi],[-1.55,1.15,pi],[-1.55,2.05,pi],[-.95,2.55,pi],[-.95,3.45,pi]])add(qx,qz,qa)
 for(let j=0;cells.length<count&&j<6;j++)add(1.15,-2.25+j,j?pi:-pi/2)
 for(let z=4.5;cells.length<count&&z<4.56+depth;z+=1)
  for(const x of [-.95,.95,1.65])add(x,z,pi)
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
 w.outfit.held.visible=w.outfit.bundle.visible=false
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
 const pick=basket[Math.min(basket.length-1,age<4?0:age<6.8?1:2)]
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
 X=3.55+id%2*1.40;Z=-2.52;angle=sin(age*3)*.45;phase='展示'
 }else if(age>9&&carryingTrial){
 X=3.55+id%2*1.40;Z=-2.62;angle=pi;phase='试穿'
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
 w.stall=0;w.closest=Infinity;w.routeKey=key;w.path=w.inService?servicePath(w,X,Z):route(p.x,p.z,X,Z)
 if(age<6&&phase=='挑选'&&!w.started){w.started=true;walk(p,w.path,age*1.15)}
 if(depart&&!w.exiting){w.exiting=true;walk(p,w.path,Math.max(0,out)*1.78)}
 if(lane&&!w.kioskAction&&now>lane.started+.5)walk(p,w.path,Math.min(1.6,now-lane.started)*1.48)
 }
 const x=p.x,z=p.z
 const elapsed=w.inService?clamp(now-(w.lastTime??now),dt,.48):dt
 w.lastTime=now
 const frames=Math.max(1,Math.ceil(elapsed/.09))
 const speed=lane?clamp(1.12*Math.hypot(p.x-X,p.z-Z)/Math.max(.28,lane.arriveAt-now),1.48,2.08):depart?1.78:1.48
 let distance=0
 for(let j=0;j<frames;j++)distance+=steer(w,elapsed/frames,speed)
 if(lane&&withinReach(lane,p)&&now>=lane.arriveAt)angle=Math.atan2(lane.x-p.x,lane.z-p.z)
 else if(distance>elapsed*.22&&w.path.length)angle=Math.atan2(p.x-x,p.z-z)
 const nearCamera=!edit&&Math.hypot(player.x-p.x,player.z-p.z)<(w.inService?.36:.42)
 w.root.visible=(data.shop.currentFloor??1)===1&&!(depart&&!w.path.length||nearCamera)
 const booth=id%2
 const inside=phase==='试穿'&&Math.hypot(p.x-X,p.z-Z)<.42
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
 if(phase=='挑选'&&!distance){w.arms[0].rotation.x=-.88+sin(now*2)*.15;w.elbows[0].rotation.x=-.73+cos(now*2)*.08;w.head.rotation.x=.17;w.head.rotation.y=.18*sin(now*1.4+id)}
 const trying=inside&&basket.length>1&&age>12&&age<16.32
 const shown=trying?basket.at(-1):i
 dressGuest(w,shown,s,id,age,phase,dt,lane?[]:trying?basket.slice(0,-1):basket.slice(1))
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
 if(inside&&age>=12)w.outfit.held.visible=false
 if(phase==='放回'&&w.path.length===0){
 w.arms[0].rotation.x=-1.21+.08*sin(now*3.2);w.elbows[0].rotation.x=-.35
 const last=w.outfit.bundle.children.at(-1)
 if(last){
 const rack=hit.find(h=>h.k===trial.i)
 if(rack)last.position.lerp(w.outfit.bundle.worldToLocal(new V(rack.x,1.43,rack.z)),clamp((age-22.8)/1.2,0,1))
 }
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
 if(!w.greeting)say(w,reply)
 const curMood=pitchRec?'happy':(data.queueStatus?.[id]?.mood??guestMoodLocal(s,id,now))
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
 mg.scale.setScalar(.72);mg.position.y=-.08
 }
 pitchHold.rotation.y=.25*sin(pt*2.4)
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
// Fixed contract FOV (70° landscape / 86° portrait) matching verify_camera.py & 45°–100° zoom envelope
const baseFov=()=>innerHeight>innerWidth?86:70
// =============================================================================
// ROUTE B WEBGL2 CINEMA POST-PROCESSING PIPELINE
// Real-time Linear HDR Shallow Depth-of-Field Bokeh + Warm Sun Highlight Bloom +
// ACES Filmic Contrast & Parisian Editorial Color Grade + 35mm Lens Vignette!
// =============================================================================
const cinemaPost=(()=>{
 const postScene=new T.Scene(),postCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={
  tColor:{value:null},tDepth:{value:null},
  uRes:{value:new T.Vector2(1280,720)},
  uNear:{value:.035},uFar:{value:65.0},
  uFocus:{value:3.2},uAperture:{value:.0018},
  uBloom:{value:.34},uExposure:{value:1.08},uTime:{value:0},
 }
 const postMat=new T.ShaderMaterial({
  depthTest:false,depthWrite:false,uniforms,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}',
  fragmentShader:`
   precision highp float;
   uniform sampler2D tColor;
   uniform sampler2D tDepth;
   uniform vec2 uRes;
   uniform float uNear, uFar, uFocus, uAperture, uBloom, uExposure, uTime;
   varying vec2 vUv;
   float linDepth(float d){
    float z = d * 2.0 - 1.0;
    return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear - z * (uFar - uNear)));
   }
   vec3 acesFilm(vec3 x){
    const float a=2.51, b=0.03, c=2.43, d=0.59, e=0.14;
    return clamp((x*(a*x+b))/(x*(c*x+d)+e), 0.0, 1.0);
   }
   void main(){
    vec2 px = 1.0 / max(uRes, vec2(1.0));
    vec3 center = texture2D(tColor, vUv).rgb;
    float d0 = linDepth(texture2D(tDepth, vUv).r);
    // Optical Circle of Confusion (CoC) around focus distance; foreground hands stay sharp during close inspect!
    float coc = clamp(abs(d0 - uFocus) / max(0.35, d0) * uAperture * 900.0, 0.0, 7.5);
    vec3 acc = center;
    float wSum = 1.0;
    vec3 bloomAcc = vec3(0.0);
    // 16-tap Golden-Angle Spiral Bokeh + Soft Sunlit Highlight Bloom!
    const float GA = 2.39996323;
    for(int i = 1; i <= 16; i++){
     float fi = float(i);
     float rad = sqrt(fi / 16.0);
     float ang = fi * GA;
     vec2 dir = vec2(cos(ang), sin(ang));
     // Optical Bokeh sampling
     if(coc > 0.25){
      vec2 suv = clamp(vUv + dir * rad * coc * px, vec2(0.001), vec2(0.999));
      vec3 sCol = texture2D(tColor, suv).rgb;
      float sd = linDepth(texture2D(tDepth, suv).r);
      // Prevent foreground sharp silhouettes from bleeding into background blur
      float fgGuard = (sd + 0.18 < d0) ? 0.15 : 1.0;
      float luma = dot(sCol, vec3(0.299, 0.587, 0.114));
      float bokehW = fgGuard * (1.0 + smoothstep(0.9, 2.2, luma) * 1.4);
      acc += sCol * bokehW;
      wSum += bokehW;
     }
     // Wide soft golden highlight bloom halo (windows, Sputnik chandelier globes, brass glint)
     vec2 buv = clamp(vUv + dir * rad * 18.0 * px, vec2(0.001), vec2(0.999));
     vec3 bCol = texture2D(tColor, buv).rgb;
     float bLum = max(bCol.r, max(bCol.g, bCol.b));
     bloomAcc += bCol * smoothstep(0.92, 1.85, bLum) * (1.15 - rad * 0.65);
    }
    vec3 col = acc / wSum;
    col += (bloomAcc / 16.0) * uBloom * vec3(1.06, 0.98, 0.86);
    // Filmic Exposure + ACES Tone Mapping + Rich Warm Parisian Contrast S-Curve!
    col *= uExposure;
    col = acesFilm(col);
    // Clean Parisian editorial split-tone: neutral-warm alabaster walls, rich walnut shadows, soft golden window glow (matches Image #1!)
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 shadowTint = vec3(0.98, 0.97, 0.96);
    vec3 highTint   = vec3(1.01, 1.00, 0.98);
    col *= mix(shadowTint, highTint, smoothstep(0.15, 0.85, lum));
    // Crisp photographic contrast S-curve (eliminates flat milky WebGL wash without over-saturating!)
    col = clamp(mix(col, col * col * (3.0 - 2.0 * col), 0.18), 0.0, 1.0);
    // Subtle 35mm cinema lens vignette
    vec2 vig = (vUv - 0.5) * vec2(1.22, 1.0);
    col *= 1.0 - dot(vig, vig) * 0.20;
    // Ultra-fine organic film grain (breaks flat digital gradients)
    float gr = fract(sin(dot(gl_FragCoord.xy + fract(uTime * 1.37) * 97.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    col = clamp(col + gr * 0.011, 0.0, 1.0);
    // Linear -> sRGB display encoding
    col = pow(col, vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, 1.0);
   }
  `
 })
 postScene.add(new T.Mesh(new T.PlaneGeometry(2,2),postMat))
 let rt=null,curFocus=3.2,curAp=.0016
 function ensureRT(w,h){
  if(rt&&rt.width===w&&rt.height===h)return rt
  rt?.depthTexture?.dispose?.();rt?.dispose?.()
  const dt=new T.DepthTexture(w,h)
  dt.type=T.UnsignedIntType
  rt=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true,depthTexture:dt})
  return rt
 }
 return {
  resize(w,h){const dpr=R.getPixelRatio();ensureRT(Math.max(1,Math.round(w*dpr)),Math.max(1,Math.round(h*dpr)))},
  render(sc,cam,dtSec,tMs,inspecting){
   try{
    const sz=R.getDrawingBufferSize(new T.Vector2())
    if(sz.x<2||sz.y<2){R.render(sc,cam);return}
    const target=ensureRT(sz.x,sz.y)
    // Tack-sharp crystal clarity while walking (including foreground CC0 hands!), creamy 35mm f/1.8 Bokeh DoF when inspecting/holding garments or at close workstations!
    const wantFocus=inspecting?.66:3.6
    const wantAp=inspecting?.0085:0.0
    const lerpK=1-Math.exp(-6*Math.max(.001,dtSec))
    curFocus=T.MathUtils.lerp(curFocus,wantFocus,lerpK)
    curAp=T.MathUtils.lerp(curAp,wantAp,lerpK)
    uniforms.tColor.value=target.texture
    uniforms.tDepth.value=target.depthTexture
    uniforms.uRes.value.set(sz.x,sz.y)
    uniforms.uNear.value=cam.near||.035
    uniforms.uFar.value=cam.far||65
    uniforms.uFocus.value=curFocus
    uniforms.uAperture.value=curAp
    uniforms.uExposure.value=R.toneMappingExposure||1.05
    uniforms.uTime.value=tMs*.001
    R.setRenderTarget(target)
    R.clear()
    R.render(sc,cam)
    R.setRenderTarget(null)
    R.render(postScene,postCam)
   }catch{
    R.setRenderTarget(null)
    R.render(sc,cam)
   }
  }
 }
})()
function resize(){
 const W=Math.max(1,Math.round(visualViewport?.width||innerWidth)),H=Math.max(1,Math.round(visualViewport?.height||innerHeight))
 R.setPixelRatio(Math.min(devicePixelRatio||1,2,Math.sqrt(4200000/(W*H))));R.setSize(W,H,false)
 cinemaPost.resize(W,H)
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
 for(const o of deliveries)if(o.visible)box(p,'#cd995d',o.position.x,o.position.y+.06,o.position.z+depth,.74,.41,.59).rotation.y=o.rotation.y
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
let previewRenderer,previewStage,previewEnv,spinView,previewEye,spinStart,turnOffset=0
function preview(id,host){
 // Non-map previews (#turntable in 店务电脑 & 设施商城) display real studio material photography (Image #1 editorial standard!)
 if(id!==-1&&host){
  viewMap=false
  let photoSrc='assets/thumbs/AP01.webp',fabricIdx=0,fabricLabel='天然水洗棉麻'
  const fbMeta=[['FB01','天然水洗棉麻'],['FB02','真丝素绉缎'],['FB03','法式粗花呢'],['FB04','绞花针织毛线'],['FB05','深翡翠丝绒'],['FB06','斜纹风衣棉']]
  if(id&&typeof id==='object'){
   if(id.type==='extSku'){
    const item=BD?.CATALOG_200?.[id.id]
    photoSrc=window.realThumbForItem?window.realThumbForItem(item||id.id):photoSrc
    fabricIdx=(id.id||0)%fbMeta.length
   }else if(id.type==='extFix'){
    const fx=BD?.FIXTURES_60?.[id.k]
    photoSrc=window.realThumbForFixture?window.realThumbForFixture(fx||id.k):'assets/thumbs/PR01.webp'
    fabricIdx=-1
   }
  }else if(typeof id==='number'){
   photoSrc=window.realThumbForItem?window.realThumbForItem(id):photoSrc
   fabricIdx=id<6?id%fbMeta.length:-1
  }
  const fbChip=fabricIdx>=0?'<div class="studioFabricChip"><img src="assets/thumbs/'+fbMeta[fabricIdx][0]+'.webp" alt=""><span>'+fbMeta[fabricIdx][1]+'</span></div>':'<div class="studioFabricChip"><span>法式实景陈设 · 原物材质</span></div>'
  host.innerHTML='<div class="studioShowcase"><img class="heroPhoto" src="'+photoSrc+'" alt="">'+fbChip+'</div>'
  return
 }
 if(!previewRenderer){
 previewRenderer=new T.WebGLRenderer({antialias:true,alpha:true})
 previewRenderer.toneMapping=T.ACESFilmicToneMapping
 previewRenderer.toneMappingExposure=1.0
 previewRenderer.outputColorSpace=T.SRGBColorSpace
 previewRenderer.setPixelRatio(Math.min(devicePixelRatio,2))
 previewRenderer.setSize(560,490,false)
 previewEye=new T.OrthographicCamera(-1.65,1.65,1.55,-1.34,.1,20)
 previewEye.position.set(0,2.72,6);previewEye.lookAt(0,.98,0)
 previewStage=new T.Scene()
 previewEnv=makeStudioEnv(previewRenderer)
 previewStage.environment=previewEnv
 previewStage.add(new T.HemisphereLight(0xfff7df,0xd2bba0,1.6))
 const light=new T.DirectionalLight(0xffe8c4,2.1);light.position.set(4,6,4);previewStage.add(light)
 const rim=new T.DirectionalLight(0xd9e8ff,.85);rim.position.set(-5,4,-4);previewStage.add(rim)
 cyl(previewStage,gold,0,-.06,0,1.33,.13)
 cyl(previewStage,stone,0,.014,0,1.31,.044)
 spinView=group(previewStage)
 }
 releaseSample?.();releaseSample=null
 showSample=id?.type==='extSku'||(typeof id==='number'&&id>=0&&id<6)
 dragged=false
 previewEye.position.set(0,showSample?1.95:2.72,6)
 previewEye.lookAt(0,showSample?1.22:.98,0)
 previewRenderer.toneMappingExposure=showSample?.79:1
 for(const o of previewStage.children)if(o.isMesh)o.visible=!showSample
 clear(spinView);turnOffset=0;spinStart=performance.now()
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
 batch(podium)
 let x=0
 host.onpointerdown=e=>{host.setPointerCapture(e.pointerId);x=e.clientX;turnOffset=spinView.rotation.y;dragged=true}
 host.onpointermove=e=>{if(host.hasPointerCapture(e.pointerId)){turnOffset+=(e.clientX-x)*.022;x=e.clientX}}
}
function previewFrame(t){
 if(!previewRenderer?.domElement.isConnected||!document.querySelector('dialog[open]'))return
 if(viewMap){
 const dot=overviewModel.getObjectByName('you')
 if(dot)dot.position.y=.24+sin(t*.004)*.08
 previewRenderer.render(overviewModel,overviewEye);return
 }
 const a=(t-spinStart)*.001
 spinView.rotation.y=turnOffset+(dragged?0:showSample?.13*sin(a*.64)+.085:sin(a*.9)*.73+.17)
 spinView.position.y=showSample?0:.044+sin(a*2.8)*.024
 spinView.scale.setScalar(showSample?1:1-.32*Math.exp(-a*7))
 previewRenderer.render(previewStage,previewEye)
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
let focusMove=null,lastDesk='',stoppedAt=null,walkingInput=false
function stopMotion(){
 velX=velZ=stick.x=stick.z=0;goal=[];stopAt=null;keys.clear()
 pad.firstChild.style.transform='';pad.classList.remove('moving')
 braked=false;walkingInput=false;cancelFocus()
}
function cancelFocus(){focusMove=null;stoppedAt=null}
function faceTarget(name,x,y,z,explicit=false){
 const dx=x-player.x,dz=z-player.z
 const angle=Math.atan2(dx,-dz)-yaw
 const turn=Math.atan2(sin(angle),cos(angle))
 const tilt=clamp(Math.atan2(y-player.y,Math.hypot(dx,dz)),-1.15,1.05)-pitch
 if(!explicit&&(Math.abs(turn)>.98||Math.abs(tilt)>.72))return
 if(Math.max(Math.abs(turn),Math.abs(tilt))<.013)return
 focusMove={name,from:yaw,level:pitch,turn,tilt,elapsed:0,duration:clamp(.22+Math.abs(turn)*.19,.22,.74)}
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
  stoppedAt=null
  let closest=Infinity,station=null
  for(const [name,[x,z,r]] of Object.entries(stationViews)){
   const d=Math.hypot(player.x-x,player.z-z)
   if(d<r&&d<closest){station=name;closest=d}
  }
  if(station)faceDesk(station)
  else if(deliveries[0]?.visible&&Math.hypot(player.x+1.07,player.z-(3.56+depth))<1.35){
   faceTarget('收货区',-1.07,.72,3.56+depth)
  }else{
   const cargo=heldCargo()
   const stands=hit.filter(b=>b.k>=0&&(!cargo||b.k===cargo.i))
   let rackDist=Infinity,rack=null
   for(const b of stands){
    const d=Math.hypot(player.x-b.x,player.z-b.z)
    if(d<(cargo?1.55:1.45)&&d<rackDist){rack=b;rackDist=d}
   }
   if(rack)faceTarget('摊位',rack.x,1.24,rack.z)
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
 [[-4.05,-2.18,.28],[3.12,-2.35,.31],[-3.25,-2.18,.27],[-4.15,3.35,.32],[3.15,3.32,.35],[-1.07,3.56+depth,deliveries[0].visible?1.08:0]]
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
// Sculpted Realistic First-Person Hands GLB (Image #1 foreground hands holding cream boutique hang-tag + 1K skin pore PBR + rolled sage-linen cuffs!)
const fpHandsRig=group(camera)
fpHandsRig.visible=false
let fpHandL=null,fpHandR=null,fpHangTag=null,fpHandsV3Ready=false
loadGLB(new URL('./models/fp_hands_v3.glb?v='+GLB_VER,import.meta.url).href).then(pack=>{
 const skMat=new T.MeshPhysicalMaterial({
  color:'#ecc4aa',map:fleurPBR.skinAlb,normalMap:fleurPBR.skinNorm,normalScale:new T.Vector2(.68,.68),
  roughnessMap:fleurPBR.skinRough,roughness:.74,metalness:0,
  sheen:.32,sheenColor:new T.Color('#ffc8ae'),sheenRoughness:.74,vertexColors:true,envMapIntensity:.22
 })
 const nlMat=new T.MeshPhysicalMaterial({color:'#f2d6c8',roughness:.30,metalness:.01,clearcoat:.52,clearcoatRoughness:.22,envMapIntensity:.55})
 const slMat=new T.MeshPhysicalMaterial({color:'#8b9d85',map:fleurPBR.linenAlb,normalMap:fleurPBR.linenNorm,normalScale:new T.Vector2(.88,.88),roughnessMap:fleurPBR.linenRough,roughness:.90,sheen:.52,sheenColor:new T.Color('#d8e2d2'),vertexColors:true,envMapIntensity:.44})
 const cfMat=new T.MeshPhysicalMaterial({color:'#efe6d8',map:fleurPBR.linenAlb,normalMap:fleurPBR.linenNorm,normalScale:new T.Vector2(.75,.75),roughnessMap:fleurPBR.linenRough,roughness:.88,vertexColors:true,envMapIntensity:.44})
 const brMat=new T.MeshStandardMaterial({color:'#d4af63',roughness:.20,metalness:.92,envMapIntensity:1.65})
 const leMat=new T.MeshStandardMaterial({color:'#5a3822',roughness:.48,metalness:.04,vertexColors:true})
 const tgMat=new T.MeshPhysicalMaterial({color:'#f7f0e2',map:fleurPBR.linenAlb,normalMap:fleurPBR.linenNorm,normalScale:new T.Vector2(.28,.28),roughness:.86,vertexColors:true,envMapIntensity:.42})
 pack.traverse(o=>{
  if(!o.isMesh||!o.material)return
  const mn=o.material.name||''
  if(mn==='Mat_HumanSkin')o.material=skMat
  else if(mn==='Mat_Nail')o.material=nlMat
  else if(mn==='Mat_SleeveLinen')o.material=slMat
  else if(mn==='Mat_SleeveCuff'||mn==='Mat_CuffLinen')o.material=cfMat
  else if(mn==='Mat_BrushedBrass'||mn==='Mat_BrassWatch')o.material=brMat
  else if(mn==='Mat_LeatherStrap')o.material=leMat
  else if(mn==='Mat_TagPaper'||mn==='Mat_HangTag')o.material=tgMat
  o.frustumCulled=false
 })
 fpHandsRig.add(pack)
 fpHandL=pack.getObjectByName('FP_Hand_L')
 fpHandR=pack.getObjectByName('FP_Hand_R')
 fpHangTag=pack.getObjectByName('FP_HangTag')
 // Image #1 foreground pose: smooth CC0 Blender Studio sculpted hands gently framing & holding the cream boutique hang-tag (zero finger distortion!)
 if(fpHandL){fpHandL.position.set(-.096,-.018,.020);fpHandL.rotation.set(.15,-.30,-.34)}
 if(fpHandR){fpHandR.position.set(.096,-.020,.020);fpHandR.rotation.set(.15,.30,.34)}
 if(fpHangTag){fpHangTag.position.set(0,.004,-.132);fpHangTag.rotation.set(-.20,.02,-.05)}
 fpHandsRig.position.set(0,-.155,-.350)
 fpHandsRig.rotation.set(.08,0,0)
 fpHandsRig.scale.setScalar(.86)
 fpHandsV3Ready=true
}).catch(e=>console.warn('FP hands V3 load fallback:',e))

// Upgraded Procedural Fallback First-Person Hands (used during sample/grip manipulation!)
const fpSkinMat=new T.MeshPhysicalMaterial({color:'#f2d4be',map:fleurPBR.skinAlb,normalMap:fleurPBR.skinNorm,normalScale:new T.Vector2(.44,.44),roughnessMap:fleurPBR.skinRough,roughness:.50,metalness:0,sheen:.38,sheenColor:new T.Color('#ffcab0'),sheenRoughness:.68,envMapIntensity:.48})
const fpNailMat=new T.MeshPhysicalMaterial({color:'#f6ddd0',roughness:.18,clearcoat:.75,clearcoatRoughness:.14})
const fpSleeveMat=new T.MeshPhysicalMaterial({color:'#8b9d85',map:fleurPBR.linenAlb,normalMap:fleurPBR.linenNorm,normalScale:new T.Vector2(.7,.7),roughness:.88,sheen:.44,sheenColor:new T.Color('#d8e2d2')})
const fpCuffMat=new T.MeshPhysicalMaterial({color:'#f0e6d6',map:fleurPBR.linenAlb,normalMap:fleurPBR.linenNorm,normalScale:new T.Vector2(.5,.5),roughness:.86})
const hands=[-1,1].map(side=>{
 const h=group(camera)
 h.scale.set(side*.92,.92,.92)
 // Tailored sage-green linen sleeve + rolled cream inner cuff
 const sleeve=new T.Mesh(new T.CylinderGeometry(.039,.048,.24,20),fpSleeveMat)
 sleeve.rotation.x=pi/2;sleeve.position.set(.014,-.012,.165);h.add(sleeve)
 h.userData.sleeve=sleeve
 const cuff=new T.Mesh(new T.CylinderGeometry(.038,.040,.032,20),fpCuffMat)
 cuff.rotation.x=pi/2;cuff.position.set(.014,-.010,.048);h.add(cuff)
 // Wrist + vintage gold watch (left) / brushed-gold bangle (right)
 const wrist=new T.Mesh(new T.CylinderGeometry(.024,.029,.056,18),fpSkinMat)
 wrist.rotation.x=pi/2-.12;wrist.position.set(.012,-.008,.020);h.add(wrist)
 if(side<0){
  const strap=new T.Mesh(new T.TorusGeometry(.028,.0038,8,22),mat(walnut))
  strap.position.set(.012,-.007,.016);strap.rotation.x=-.12;h.add(strap)
  cyl(h,gold,.012,.018,.014,.014,.006)
  cyl(h,cream,.012,.019,.014,.011,.0065)
 }else{
  const bangle=new T.Mesh(new T.TorusGeometry(.030,.0034,8,24),mat(gold))
  bangle.position.set(.012,-.007,.020);bangle.rotation.x=-.12;h.add(bangle)
 }
 // Sculpted palm + thenar pad + 3-segment tapered fingers with pale fingernails
 const palm=new T.Mesh(new T.CapsuleGeometry(.028,.042,8,16),fpSkinMat)
 palm.scale.set(1.25,.50,1.05);palm.rotation.x=pi/2;palm.position.set(.005,-.004,-.028);h.add(palm)
 oval(h,fpSkinMat,-.020,-.010,-.022,.020,.013,.028)
 for(let i=0;i<4;i++){
  const l1=[.024,.028,.026,.020][i],l2=[.016,.019,.017,.014][i],l3=[.012,.014,.013,.011][i]
  const fx=-.022+i*.0165
  const p1=new T.Mesh(new T.CapsuleGeometry(.0076,l1,8,12),fpSkinMat)
  p1.position.set(fx,-.003,-.066-l1*.34);p1.rotation.x=pi/2+.14;h.add(p1)
  const p2=new T.Mesh(new T.CapsuleGeometry(.0066,l2,8,12),fpSkinMat)
  p2.position.set(fx,-.009,-.071-l1-l2*.3);p2.rotation.x=pi/2+.40;h.add(p2)
  const p3=new T.Mesh(new T.CapsuleGeometry(.0056,l3,8,12),fpSkinMat)
  const z3=-.074-l1-l2-l3*.2
  p3.position.set(fx,-.017,z3);p3.rotation.x=pi/2+.64;h.add(p3)
  oval(h,fpNailMat,fx,-.013,z3-.004,.0048,.002,.0062)
 }
 const th1=new T.Mesh(new T.CapsuleGeometry(.0088,.026,8,12),fpSkinMat)
 th1.position.set(-.034,-.005,-.034);th1.rotation.set(pi/2+.16,0,-.64);h.add(th1)
 const th2=new T.Mesh(new T.CapsuleGeometry(.0074,.017,8,12),fpSkinMat)
 th2.position.set(-.048,-.009,-.054);th2.rotation.set(pi/2+.32,0,-.44);h.add(th2)
 h.rotation.set(-.22,side*.36,-side*.22)
 return h
})
// A display copy stays in hand across shelf rebuilds. Only an accepted offer reserves stock.
let sample=null,offering=false,handoff=null
const offerPanel=document.createElement('div')
offerPanel.id='offerPanel';offerPanel.hidden=true
offerPanel.innerHTML='<span></span><button type="button">递给顾客</button><button type="button">放回</button>'
document.querySelector('.play').append(offerPanel)
const [offerButton,returnButton]=offerPanel.querySelectorAll('button')
offerButton.onclick=()=>sendOffer(nearbyShopper())
returnButton.onclick=()=>{if(!offering)dropSample()}
function sampleInfo(a){
 const s=data.shop,fixture=hit[a.slot],ext=a.k<0
 if(!fixture)return null
 if(!ext)return (s.currentFloor??1)===1&&s.shelf[a.k]>0?{i:a.k,ext,slot:a.slot,name:window.itemName(a.k)}:null
 const shape=BD.FIXTURES_60[fixture.fixture-2]?.shape
 const choices=BD.CATALOG_200.filter(it=>s.extShelf?.[it.id]>0&&ShopDisplay.offerMatch(shape,it))
 const item=choices[a.piece%choices.length]
 return item?{i:item.id,ext,slot:a.slot,name:item.name}:null
}
function disposeSample(m){
 if(!m)return
 m.removeFromParent();clear(m)
}
function dropSample(){
 disposeSample(sample?.model)
 sample=null;offerPanel.hidden=true
}
function sampleContext(){
 return [data.room,data.at,data.shop.day,data.shop.currentFloor,data.activeInvite?.id,data.work?.id].join('/')
}
async function takeSample(a){
 if(sample||offering||!a||heldCargo()||a.claim||!displayItems.includes(a))return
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
  sample={...info,token:result.token,model,scale,ctx,piece:a.piece,started:performance.now()}
  offerPanel.firstChild.textContent=info.name
  offerPanel.hidden=false
  window.sfx?.play('pickup')
  window.feedback('用轮盘走近顾客，点顾客递出商品')
 }finally{offering=false}
}
function offerCandidates(){
 const list=[]
 for(const [id,av] of walkers){
  if(!av.root.visible||av.inService||av.cabinZ||data.shop.offers?.[id]||data.shop.ticket?.n===id||['trying','returning'].includes(data.shop.trials[id]?.state))continue
  list.push({id,av})
 }
 for(const o of (data.shop.currentFloor===1?transitShoppers:upperShoppers)){
  if(!o.av.root.visible||o.phase.startsWith('ride')||o.phase==='leave'||o.phase==='exit'||o.bought)continue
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
  disposeSample(handoff?.model)
  scene.attach(current.model)
  handoff={av,model:current.model,start:performance.now(),origin:current.model.position.clone(),scale:current.scale}
  sample=null;offerPanel.hidden=true
  window.sfx?.play('story')
  window.feedback('顾客接过了'+current.name+' · ¥'+result.price+' 待结账')
 }finally{offering=false}
}
function updateOffer(t){
 if(handoff){
  const {model,av,start,origin,scale}=handoff,u=clamp((t-start)/520,0,1)
  if(!av.root.visible||!av.root.parent||t-start>4700||edit||work.active()){
   disposeSample(model);handoff=null
  }else{
   const end=av.root.localToWorld(new V(-.23,av.demoType==='girl'||av.demoType==='boy'?.81:1.09,.38))
   model.position.lerpVectors(origin,end,u);model.position.y+=.15*sin(u*pi)
   model.scale.setScalar(scale*(1+u*.8));model.rotation.y=av.root.rotation.y
   av.arms[0].rotation.x=-1.05;av.elbows[0].rotation.x=-.55
   if(av.outfit)av.outfit.held.visible=false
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
 offerButton.disabled=offering||!nearbyShopper()
 returnButton.disabled=offering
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
 rising.push({m,origin,start:performance.now()+n--*80})
 }
}
function animateStock(t){
 for(let i=rising.length-1;i>=0;i--){
 const {m,start,origin}=rising[i]
 if(!displayItems.includes(m)||m===grip?.a){rising.splice(i,1);continue}
 const u=clamp((t-start)/440,0,1)
 m.node.position.copy(origin).lerp(m.home,u*(2-u));m.node.position.y+=.21*sin(pi*u)
 m.node.scale.setScalar(.36+.64*u)
 if(u===1)rising.splice(i,1)
 }
}
const heldCargo=()=>data?.shop.cargo&&data.shop.cargo.job===(data.work?.id||null)?data.shop.cargo:null
const byRack=i=>hit.some(a=>a.k===i&&Math.hypot(player.x-a.x,player.z-a.z)<1.4)
function garmentAt(){
 let nearest=2.15,match=null
 for(const a of displayItems){
 if(!a.node.visible||a.claim||rising.some(r=>r.m===a))continue
 const h=ray.intersectObject(a.node,true)[0]
 if(h&&h.distance<nearest){nearest=h.distance;match=a}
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
 grip={a,obj,parts,x:e.clientX,y:e.clientY,angle:0,swing:0,v:0}
 goal=[]
 window.sfx?.play('pickup')
 window.feedback?.(sampleInfo(a)?'拖至屏幕下方拿在手上 · 可走近顾客推荐':'松手放回展品')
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
 if(near&&h.k>=0){
 if(h.k===a.k){
 const q=ray.ray.intersectPlane(new T.Plane(new V(0,1,0),-1.35),new V())
 if(q&&Math.hypot(q.x-h.x,q.z-h.z)<1.3){
 q.y=1.53
 if(h.w>.5){q.z=h.z;q.x=clamp(q.x,h.x-.82,h.x+.82)}
 else {q.x=h.x;q.z=clamp(q.z,h.z-.82,h.z+.82)}
 obj.position.copy(obj.parent.worldToLocal(q))
 obj.rotation.y+=angle
 }
 }
 return
 }
 const surface=near&&[3,5].includes(h.fixture)
 if(surface)v.set(h.x,h.fixture===3?.93:.535,h.z)
 else {
 const delta=v.clone().sub(new V(player.x,0,player.z)).clampLength(0,2)
 v.set(player.x+delta.x,.13,player.z+delta.z)
 if(!free(v.x,v.z))return
 }
 obj.position.copy(obj.parent.worldToLocal(v))
 obj.rotation.set(-pi/2,0,angle+yaw,'YXZ')
}
function updateHands(t,dt,held){
 animateStock(t)
 forearm.visible=!!grip
 hands[1].userData.sleeve.visible=!grip
 hands[1].scale.setScalar(grip?.68:.86)
 const sx=Math.min(.244,camera.aspect*.21)
 const showHands=!!(grip||sample)
 // Display realistic sculpted Image #1 foreground hands holding cream hang-tag while browsing the boutique!
 const showBrowseRig=fpHandsV3Ready&&!showHands&&!work.active()&&!held&&!edit&&!watching&&!ride&&!(data?.shop?.closed)
 fpHandsRig.visible=showBrowseRig
 if(showBrowseRig){
  const sway=t*.0014
  const walkBob=(Math.abs(velX)+Math.abs(velZ))>.05?sin(t*.011)*.007:0
  fpHandsRig.position.set(.004*sin(sway*.8),-.158+.0035*sin(sway)+walkBob,-.355)
  fpHandsRig.rotation.set(.08+.012*sin(sway*.9),.010*cos(sway*.7),.006*sin(sway*.6))
  if(fpHangTag)fpHangTag.rotation.z=-.07+.020*sin(sway*1.1)
 }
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
 obj.scale.setScalar(a.k<0?.62:.49)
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
let shopZoom=1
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
  work.down(e);return
 }
 if(editingControls||!data||pointer||multiTouch.size)return
 canvas.setPointerCapture(e.pointerId)
 let v=cast(e),i=hitItem()
 pointer={x:e.clientX,y:e.clientY,id:e.pointerId,drag:false,i}
 if(!edit&&!work.active()&&!heldCargo()&&!data.shop.closed){
 if(Math.hypot(player.x+1.07,player.z-3.56-depth)<1.41){
 pointer.crate=deliveries.find(m=>m.visible&&ray.intersectObject(m,true).length)?.userData.sku
 }
 if(!sample&&!offering)pointer.garment=garmentAt()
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
 if(!pointer.drag&&Math.hypot(dx,dy)<(e.pointerType==="touch"?8:4))return
 if(!pointer.drag&&pointer.garment&&displayItems.includes(pointer.garment))lift(pointer.garment,e)
 pointer.drag=true;pointer.x=e.clientX;pointer.y=e.clientY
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
  const piece=grip.a
  if(sampleInfo(piece)&&e.clientY>innerHeight*.64){putDown();takeSample(piece);return}
  return putDown(e)
 }
 if(work.active())return
 if(stockY-e.clientY>Math.min(61,innerHeight*.12))return window.stockUp('swipe')
 if(!drag&&crate>=0)return window.takeBox(crate)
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
 if(picked&&!sample&&!heldCargo()&&(!tag||tag.distance>1.85)&&sampleInfo(picked))return takeSample(picked)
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
 else window.feedback('请用移动轮盘走近货架后拖动拾取端详，或点价签调价')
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
addEventListener('blur',()=>{if(stickPointer!==null)pad.onpointercancel({pointerId:stickPointer});keys.clear();putDown();pointer=null;multiTouch.clear();stopMotion()})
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
const runwayModels=[
 person(11,'✨ 高定女模','woman'),
 person(13,'✨ 绅士男模','man'),
 person(14,'✨ 霓裳主秀','woman')
]
// Dress runway models in clean couture pieces (hide base uniform torso/belt/sleeves to prevent clipping!)
const runwayOutfits=[
 [3,'#c8526a',{sleeve:1,trim:2}],
 [4,'#2b3e52',{sleeve:2,trim:1}],
 [5,'#2a6a61',{sleeve:2,trim:2}]
]
runwayModels.forEach((m,i)=>{
 if(m.isGLB){
  const hideNames=new Set(['Body','Skirt','Belt','Buckle','BlouseCollar','ShirtV','Tie','Sleeve_L','Sleeve_R','Shoulder_L','Shoulder_R'])
  m.torso.traverse(ch=>{if(hideNames.has(ch.name)||ch.name.startsWith('Btn_'))ch.visible=false})
 }else{
  const keep=new Set([m.head,...m.arms])
  m.torso.children.forEach(ch=>{if(!keep.has(ch)&&!(ch.isMesh&&ch.position.y>1.4))ch.visible=false})
  m.sleeves.forEach(s=>{s.visible=false})
 }
 if(m.skirt)m.skirt.visible=false
 const [kind,col,spec]=runwayOutfits[i]
 const couture=garment(m.torso,kind,col,m.demoType==='man'?1.44:1.36,spec,true)
 couture.scale.setScalar(m.demoType==='man'?1.06:1.02)
 m.root.scale.multiplyScalar(1.04)
 runwayGroup.add(m.root)
 m.root.position.set(0,0,-2.4)
 m.posedCycle=-1
})
let runwayRoll=0,wasShowLive=false,lastCheerAt=0,lastFlashAt=0
// 10 lively 3D street pedestrians strolling along Spring Street sidewalks (past 便利店, 人靠衣装, 面包房 & opposite shops)
const streetWalkers=Array.from({length:10},(_,i)=>{
 const av=person(30+i)
 const lane=i<6?(6.05+(i%3)*.34):(10.25+(i%2)*.35)
 const dir=i%2?1:-1,x=-13+i*2.9,spd=1.15+(i%4)*.18
 av.bag.visible=i%3===0
 av.root.position.set(x,0,lane)
 av.root.rotation.y=dir>0?pi/2:-pi/2
 outer.add(av.root)
 return {av,lane,dir,spd,x}
})
// 2 vintage pastel street cars cruising gently along Spring Street boulevard
function makeCar(color){
 const c=group(outer)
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
function pickBrowseSpot(seed){
 const stands=hit.filter(b=>b.k>=0)
 if(stands.length){
  const b=stands[seed%stands.length]
  for(const [ox,oz,ang] of [[.85,0,-pi/2],[-.85,0,pi/2],[0,.85,pi],[0,-.85,0]]){
   if(free(b.x+ox,b.z+oz))return [b.x+ox,b.z+oz,ang]
  }
 }
 const fallback=[[-1.5,1,pi/2],[1.5,1,-pi/2],[-1.5,-1,pi/2],[1.5,-1,-pi/2],[0,2.2,pi]]
 const f=fallback[seed%fallback.length]
 return free(f[0],f[1])?f:[0,1.2,pi]
}
let upperShopperZone=''
function zoneDemographics(zone){
 if(zone==='men')return ['man','man','man','woman']
 if(zone==='kids')return ['boy','girl','woman','man']
 if(zone==='jewelry'||zone==='accessories')return ['woman','man','woman','man']
 return ['woman','man','boy','girl']
}
const upperShoppers=Array.from({length:4},(_,i)=>{
 const av=person(42+i);av.root.visible=false;av.bag.visible=i%2===0
 return {av,phase:'wait',timer:i*1.6,path:[],aim:pi,idx:i,stops:0}
})
function syncUpperDemographics(zone){
 if(!zone||zone===upperShopperZone)return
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
 if(role==='cashier')return [-3.95,-3.88,0]
 if(role==='tailor')return [-4.42,3.35,-pi/2]
 if(role==='promoter'&&data?.shop?.currentFloor===1)return [1.45,-2.15,0]
 if(role==='barista')return [2.25,-2.15,0]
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
 return {x:1.15,z:-.55,aim:0,sku:chosen.k,rx:chosen.x,rz:chosen.z}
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
  if(r.accepted)clearStaffGarment(st)
 }finally{st.reporting=false}
}
async function reportDuty(st,kind){
 const s=data?.shop,fl=s?.currentFloor??1
 if(!s||s.closed||data.work||data.activeInvite||work.active()||edit||st.reporting||!window.dutyCommand||fl!==1)return
 const record=s.staff?.find(e=>e.id===st.id)
 if(!record||data.now<(record.serviceAt||0))return
 st.reporting=true
 try{
  const ok=await window.dutyCommand({kind,employee:st.id,floor:fl,automatic:true})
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
 const activity=st.visit?.kind||({to_rack:'前往货架',pick_garment:'取衣',to_customer:'走向顾客',pitching:'搭配推荐',return_rack:'归还样品'})[st.pitchPhase]||'值守'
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
 const fl=s.currentFloor??1,list=(s.staff||[]).filter(st=>(st.floor??1)===fl)
 const keep=new Set(list.map(st=>st.id))
 for(const [sid,stObj] of staffAvatars){if(!keep.has(sid)){scene.remove(stObj.av.root);clear(stObj.av.root);staffAvatars.delete(sid)}}
 list.forEach((st,idx)=>{
  if(!staffAvatars.has(st.id)){
   const roleName=BD?.STAFF_ROLES?.find(r=>r.id===st.role)?.name||st.role
   const av=person(20+idx,true,MALE_STAFF_NAMES.includes(st.name)?'man':'woman')
   const [hx,hz,ha]=staffHome(st.role,idx)
   av.root.position.set(hx,0,hz);av.root.rotation.y=ha
   const holdMount=group(av.elbows[0]||av.torso,.06,-.20,.22)
   staffAvatars.set(st.id,{av,id:st.id,name:st.name,roleName,role:st.role,idx,path:[],wait:st.role==='stylist'||st.role==='promoter'?2.2:4+idx*1.5,aim:ha,stepCount:0,holdMount,pitchPhase:'idle',pitchRack:null,pitchTarget:null,pitchTimer:0,heldSku:-1,pitchBubble:null})
  }
  const entry=staffAvatars.get(st.id)
  updateBadge(entry,idx,st.name+' · '+entry.roleName+' Lv.'+st.level)
 })
}
function burst(x,y,z,color='#ffd972'){
 for(let n=0;n<10;n++){
 const m=oval(scene,new T.MeshBasicMaterial({color,transparent:true,opacity:1}),x,y,z,.045,.045,.045)
 const a=n*pi*.2
 particles.push({m,vx:cos(a)*.9,vy:1.4+Math.random()*.9,vz:sin(a)*.9,life:1})
 }
}
const work=createWorkshop({T,scene,canvas,camera,group,box,oval,cyl,label,link,shade,clear,garment,person,parcel,textile,wood,gold,cream,ink,sage,white,ray,player,route,walk,avatar,notify:window.feedback,send:window.workAction})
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
 const list=hit.filter(h=>h.fixture!==8).map(describeStop)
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
 const p=o.av.root.position
 for(const a of [0,pi/2,-pi/2,pi,pi/4,-pi/4]){
  const dx=sin(h.turn+a),dz=cos(h.turn+a),offset=other&&h.shape==="desk"?1:0
  const x=Math.round((h.x+offset+dx*(h.w+.48))*4)/4,z=Math.round((h.z-.45*offset+dz*(h.d+.48))*4)/4
  if(!free(x,z)||other&&Math.hypot(x-other.x,z-other.z)<.8)continue
  const path=route(p.x,p.z,x,z),end=path.at(-1)||p
  if(Math.hypot(end.x-x,end.z-z)<.18)return {o,x,z,path,aim:Math.atan2(-dx,-dz)}
 }
}
function finishVisit(v){
 for(const {o} of v.party){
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
 const partner=staffOnly?null:employee||(peer?(guests[1]||(floor===1?transitShoppers:upperShoppers).find(o=>o!==lead&&!o.visit&&o.av.root.visible&&['pause_browse','browse'].includes(o.phase))):null)
 const second=partner&&approach(partner,h,first)
 if(second)party.push(second)
 const v={...h,party,floor,age:0,travel:0}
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
  av.root.visible=Math.hypot(player.x-p.x,player.z-p.z)>.4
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
  av.head.rotation.x=.12*sin(t*5+i)
  av.arms[0].rotation.x=-ease*(.88+.19*sin(t*4))
  av.elbows[0].rotation.x=-.54*ease
  if(seated){
   const a=v.turn
   m.aim=a
   p.set(m.x+(v.x+.15*sin(a)-m.x)*ease,-.31*ease,m.z+(v.z+.15*cos(a)-m.z)*ease)
   av.legs.forEach((leg,j)=>{leg.rotation.x=-1.45*ease;av.knees[j].rotation.x=1.4*ease})
   av.head.rotation.x=v.shape==='sofa'?.35:.08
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

function render(t){
 if(contextLost)return
 const rawMs=t-last
 if(rawMs>0&&rawMs<250){frameTimes.push(rawMs);if(frameTimes.length>60)frameTimes.shift()}
 let dt=clamp((t-last)/1000,0,.1);last=t
 const held=heldCargo()
 load.visible=!!held&&!work.active()
 load.position.y=-.47
 const spdLv=Math.min(5,Math.max(1,data?.speedLevel||1))
 const basePace=BD?.SPEED_LEVELS?.[spdLv-1]?.speed||3.0
 let pace=held?basePace*.74:basePace
 extraCeiling.visible=depth>=3;extraCeiling2.visible=depth>=6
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
 if(gap<.015){goal=[];stopAt=null}
 walk(player,goal,Math.max(0,Math.min(dt*pace,gap)))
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
 updateFocus(t,dt)
 if(!ride)floorGlide=T.MathUtils.lerp(floorGlide,0,1-Math.exp(-6.5*dt))
 for(const item of furnishings)item.visible=(!work.active()||work.active()!=='收银'||!['电脑','定价','联机','经营','高峰','日报'].includes(item.userData.place))&&(curFl===1||['ambiance','floors','staff','commissions','fashion_show','商城','分店','经营'].includes(item.userData.place))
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
 // Animate lively Spring Street pedestrians & pastel cars!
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
   ts.bought=false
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
  const moved=walk(p,ts.path,1.38*dt)
  const heading=moved>dt*.18?Math.atan2(p.x-ox,p.z-oz):ts.aim
  avatar(ts.av,moved,dt,heading)
  setExpression(ts.av,ts.av.bag.visible?'excited':ts.phase==='pause_browse'?'curious':(idx%2?'happy':'curious'))
  ts.av.root.visible=Math.hypot(player.x-p.x,player.z-p.z)>.48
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
 // Animate upper-floor shoppers on 2F~7F & B1 (walk from escalator/elevator to racks, pause & browse, never orbit circles!)
 upperShoppers.forEach((us,idx)=>{
  if(us.visit)return
  const vis=curFl!==1&&!work.active()&&data?.shop?.setup&&!data?.shop?.closed
  if(!vis){us.av.root.visible=false;us.phase='wait';us.timer=idx*.9;return}
  const p=us.av.root.position
  if(us.phase==='wait'){
   us.bought=false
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
  const moved=walk(p,us.path,1.32*dt)
  const heading=moved>dt*.18?Math.atan2(p.x-ox,p.z-oz):us.aim
  avatar(us.av,moved,dt,heading)
  setExpression(us.av,us.phase==='browse'?(idx%2?'curious':'excited'):us.av.bag.visible?'excited':'happy')
  us.av.root.visible=Math.hypot(player.x-p.x,player.z-p.z)>.48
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
  const moved=walk(p,stObj.path,1.22*dt)
  const heading=moved>dt*.18?Math.atan2(p.x-ox,p.z-oz):stObj.aim
  avatar(av,moved,dt,heading)
  av.root.visible=!work.active()&&Math.hypot(player.x-p.x,player.z-p.z)>.48
  // Hold garment pose while carrying or presenting!
  if(stObj.heldSku>=0){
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
  if(!stObj.path.length){
   if(stObj.pitchPhase==='to_rack'){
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
      stObj.path=free(tx,tz)?route(p.x,p.z,tx,tz):[];stObj.aim=0;stObj.wait=7+stObj.idx*1.5
      if(curFl===1&&!data.shop.ticket&&data.guest?.ok&&data.now>=(data.shop.arrivals?.[data.guest.n]??Infinity)+34)reportDuty(stObj,'cashier')
     }else if(role==='tailor'||role==='barista'){
      const [hx,hz,ha]=staffHome(role,stObj.idx)
      stObj.path=Math.hypot(p.x-hx,p.z-hz)>.25?route(p.x,p.z,hx,hz):[];stObj.aim=ha;stObj.wait=9
      if(role==='tailor'&&curFl===1&&!data.shop.repair)reportDuty(stObj,'tailor')
     }else if(role==='stylist'&&triggerStaffPitch(stObj)){
      // Autonomous garment-pickup & customer pitch started!
     }else{
      const [bx,bz,ba]=pickBrowseSpot(stObj.idx*7+stObj.stepCount)
      stObj.path=route(p.x,p.z,bx,bz);stObj.aim=ba;stObj.wait=5.5+(stObj.stepCount%3)*1.6
      if(role==='merchandiser'&&curFl===1){
       const hasLeft=Object.values(data.shop.trials||{}).some(t=>t.state==='left')
       const hasStock=(data.shop.stock||[]).some(v=>v>0)
       if(hasLeft)reportDuty(stObj,'tidy')
       else if(hasStock)reportDuty(stObj,'restock')
      }
     }
    }
   }
  }
  setExpression(av,stObj.pitchPhase==='pitching'?'excited':(stObj.pitchPhase==='pick_garment'||stObj.pitchPhase==='to_rack')?'curious':'happy')
 }
 // Sync upper-floor customer demographics with current floor zone (men/kids/women/jewelry/accessories)
 const curZone=data?.shop?.floorMeta?.[String(curFl)]?.zone
 if(curFl!==1&&curZone)syncUpperDemographics(curZone)
 // Gently drift sunlit Parisian golden dust motes
 if(sunMoteGeo){
  const mp=sunMoteGeo.attributes.position.array
  for(let i=0;i<sunMoteCount;i++){
   mp[i*3+1]+=dt*.016
   mp[i*3]+=sin(t*.0005+i)*dt*.006
   if(mp[i*3+1]>3.1)mp[i*3+1]=.55
  }
  sunMoteGeo.attributes.position.needsUpdate=true
 }
 for(const u of sunbeamUniforms)u.uTime.value=t*.001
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
 // Fit the scanner, paper bag and customer in portrait, then restore the player's zoom.
 const deskZoom=work.active()==='收银'?Math.min(1,camera.aspect*1.28):shopZoom
 if(camera.zoom!==deskZoom){camera.zoom=deskZoom;camera.updateProjectionMatrix()}
 work.frame(t,dt)
 if(grip)document.querySelector('#thought').hidden=true
 updateHands(t,dt,held)
 updateOffer(t)
 // Keep only one nearby exchange readable. Hide plaques while people speak.
 let speaker=null,best=5.5
 const view=serviceCamera(dt)
 const visibleLine=av=>{
  const line=av.speech||av.pitchLine
  if(!line)return
  line.visible=false
  if(!av.root.visible||work.active()||edit)return
  if(watching&&watching.av!==av&&watching.pitchTarget?.av!==av&&!watching.visit?.party.some(m=>m.o.av===av))return
  if(watching?.av===av&&av.pitchLine&&watching.pitchTimer<2.25)return
  const dist=view.position.distanceTo(av.root.position)
  if(dist>=best||dist<1.1)return
  const ndc=av.root.position.clone();ndc.y+=line.position.y;ndc.project(view)
  if(ndc.z<0||ndc.z>1||Math.abs(ndc.x)>.82||Math.abs(ndc.y)>.73)return
  best=dist;speaker=line
 }
 for(const st of staffAvatars.values()){
  st.av.pitchLine=st.pitchBubble
  visibleLine(st.av)
  if(st.badge)st.badge.visible=!st.av.speech&&!st.pitchBubble&&player.distanceTo(st.av.root.position)<2.7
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
 // Smooth proximity-driven reveal for Tier-3 secondary prop labels & rack price tags (zero long-range visual clutter!)
 const wp=new V()
 for(const pl of proximityLabels){
  pl.mesh.getWorldPosition(wp)
  const dist=view.position.distanceTo(wp)
  const want=(!work.active()&&!edit&&dist<pl.maxDist)?1:0
  pl.cur=T.MathUtils.lerp(pl.cur,want,1-Math.exp(-10*dt))
  pl.mesh.visible=pl.cur>.04
  if(pl.mesh.visible)pl.mesh.scale.set(pl.w*pl.cur,pl.h*pl.cur,1)
 }
 for(const pt of allPriceTags){
  if(!pt.userData.baseScale)pt.userData.baseScale=[pt.scale.x,pt.scale.y]
  pt.getWorldPosition(wp)
  const dist=view.position.distanceTo(wp)
  const want=(edit||(!work.active()&&dist<3.85))?1:0
  pt.userData.proxCur=T.MathUtils.lerp(pt.userData.proxCur??want,want,1-Math.exp(-10*dt))
  pt.visible=pt.userData.proxCur>.04
  if(pt.visible)pt.scale.set(pt.userData.baseScale[0]*pt.userData.proxCur,pt.userData.baseScale[1]*pt.userData.proxCur,1)
 }
 camera.visible=!watching
 const isInspecting=!!(grip||sample||work.active())
 cinemaPost.render(scene,view,dt,t,isInspecting)
 camera.visible=true
 requestAnimationFrame(render)
}
requestAnimationFrame(render)
function exitEdit(){
 edit=false;sel=-1;document.body.classList.remove('editing')
 rebuild(data.shop.layout,data.shop.theme)
}
const actions={
 watchEmployee,
 takeFromRack(i){
  const nearby=displayItems.find(a=>a.k===i&&!a.claim&&a.node.visible&&a.node.getWorldPosition(new V()).distanceTo(player)<=2.4)
  if(nearby)return takeSample(nearby)
  const rack=hit.find(a=>a.k===i)
  if(rack)faceTarget('推销',rack.x,1.25,rack.z,true)
  window.feedback('请走近该款货架，点衣服拿取')
 },
 canTellStory(){return !watching&&!sample&&!offering&&!edit&&!ride&&!grip&&!work.active()&&(data?.shop?.currentFloor??1)===1},
 update(d){
 if(data&&(data.room!=d.room||data.shop.day!=d.shop.day||data.at!==d.at)){
 watchEmployee(null);dropSample()
 stopMotion()
 for(let w of [...walkers.values(),...peers.values()])scene.remove(w.root)
 walkers.clear();peers.clear();edit=false;sel=-1;document.body.classList.remove('editing')
 player.set(-1.05,1.56,1.42+(d.shop.expanded?2.2:0));yaw=-.16;pitch=-.04;goal=[]
 }
 if(!data&&(d.shop.expanded||d.shop.scale))player.z+=(d.shop.scale>=2?6:3)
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
 // Add camera debug helper for multi-angle verification (read-only visual testing)
 setCamera(x,z,yYaw,pPitch){player.set(x,1.56,z);yaw=yYaw;pitch=pPitch;goal=[]},
 pose(){return [player.x,player.z,yaw%(2*pi)].map(n=>n.toFixed(3))},
 fov:()=>camera.fov,zoom:()=>camera.zoom,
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
   geometries:R.info.memory.geometries,
   textures:R.info.memory.textures,
   labelCache:labels.size,
   clothCache:clothMaps.size,
   bootMs:Math.round(performance.now()-sceneBootAt),
   contextRestores,
   glbsLoaded:Object.keys(charGLBs).length+Object.keys(propGLBs).length
  }
 },
 debug(){return {aligning:focusMove?.name||null,computer:furnishings.find(o=>o.userData.place==='电脑').localToWorld(new V(0,.39,.06)).project(camera).toArray(),exits:work.departing(),tags:priceTags.map(o=>o.getWorldPosition(new V()).project(camera).toArray()),pitch,eye:camera.position.toArray(),grip:!!grip,angle:grip?.angle,
 deliveries:deliveries.filter(m=>m.visible).map(o=>o.getWorldPosition(new V()).project(camera).toArray()),
 samples:displayItems.filter(a=>!a.claim).map(a=>a.node.localToWorld(new V(0,-.18,0)).project(camera).toArray()),yaw,player:player.toArray(),edit,sel,walkers:walkers.size,peers:peers.size,calls:R.info.render.calls,
 outfits:[...walkers].map(([id,w])=>({id,phase:w.routeKey,expr:w.expr||'happy',uv:w.faceMat?.map?.offset?.toArray()||null,held:!!w.outfit?.held.visible,worn:!!w.outfit?.worn.visible,entered:!!w.entered,visible:w.root.visible,service:w.kioskAction,bag:w.bag.visible,x:w.root.position.x,z:w.root.position.z})),
 expressions:{
  street:streetWalkers.map(sw=>({type:sw.av.demoType,expr:sw.av.expr,uv:sw.av.faceMat?.map?.offset?.toArray()||null})),
  staff:[...staffAvatars.values()].map(st=>({id:st.id,phase:st.pitchPhase,expr:st.av.expr,uv:st.av.faceMat?.map?.offset?.toArray()||null})),
  runway:runwayModels.map(m=>({type:m.demoType,expr:m.expr,uv:m.faceMat?.map?.offset?.toArray()||null}))
 },
 propsLoaded:Object.keys(propGLBs).sort(),
 crowd:[...walkers.values()].filter(w=>w.root.visible).map(w=>[w.root.position.x,w.root.position.z,w.routeKey])}}
}
window.floor3d=actions
function swapAvatarGLB(oldAv,id,staff,forcedType){
 if(!oldAv||oldAv.isGLB||!charGLBs[forcedType||oldAv.demoType])return oldAv
 const parent=oldAv.root.parent||scene
 const pos=oldAv.root.position.clone(),rot=oldAv.root.rotation.clone(),vis=oldAv.root.visible,bagVis=!!oldAv.bag?.visible,prevExpr=oldAv.expr
 const next=person(id,staff,forcedType||oldAv.demoType)
 if(parent!==scene)parent.add(next.root)
 next.root.position.copy(pos);next.root.rotation.copy(rot);next.root.visible=vis
 if(next.bag)next.bag.visible=bagVis
 if(prevExpr)setExpression(next,prevExpr)
 parent.remove(oldAv.root);clear(oldAv.root)
 return next
}
upgradeReadyCB=()=>{
 // Upgrade street pedestrians, transit shoppers, upper-floor shoppers, runway models, walkers & hired staff in-place!
 streetWalkers.forEach((sw,i)=>{sw.av=swapAvatarGLB(sw.av,30+i,null,sw.av.demoType)})
 transitShoppers.forEach((ts,i)=>{ts.av=swapAvatarGLB(ts.av,60+i,null,ts.av.demoType)})
 upperShoppers.forEach((us,i)=>{us.av=swapAvatarGLB(us.av,42+i,null,us.av.demoType)})
 runwayModels.forEach((m,i)=>{
  const labels=['✨ 高定女模','✨ 绅士男模','✨ 霓裳主秀'],types=['woman','man','woman']
  const next=swapAvatarGLB(m,11+i*2,labels[i],types[i])
  if(next!==m){
   const hideNames=new Set(['Body','Skirt','Belt','Buckle','BlouseCollar','ShirtV','Tie','Sleeve_L','Sleeve_R','Shoulder_L','Shoulder_R'])
   next.torso.traverse(ch=>{if(hideNames.has(ch.name)||ch.name.startsWith('Btn_'))ch.visible=false})
   if(next.skirt)next.skirt.visible=false
   const [kind,col,spec]=runwayOutfits[i]
   const couture=garment(next.torso,kind,col,next.demoType==='man'?1.44:1.36,spec,true)
   couture.scale.setScalar(next.demoType==='man'?1.06:1.02)
   next.root.scale.multiplyScalar(1.04)
   next.posedCycle=-1
   runwayModels[i]=next
  }
 })
 for(const [wid,w] of walkers){
  if(!w.isGLB&&charGLBs[w.demoType]){
   const next=swapAvatarGLB(w,wid,null,w.demoType)
   next.routeKey='';next.path=[];next.spot=w.spot;next.spotKey=w.spotKey;next.pick=w.pick;next.entered=w.entered;next.selected=w.selected;next.changed=w.changed
   walkers.set(wid,next)
  }
 }
 for(const stObj of staffAvatars.values()){
  if(!stObj.av.isGLB&&charGLBs[stObj.av.demoType]){
   const sku=stObj.heldSku
   clearStaffGarment(stObj)
   const roleName=stObj.roleName
   stObj.av=swapAvatarGLB(stObj.av,20+stObj.idx,true,stObj.av.demoType)
   updateBadge(stObj,stObj.badgeSlot,stObj.badgeTitle)
   stObj.holdMount=group(stObj.av.elbows[0]||stObj.av.torso,.06,-.20,.22)
   if(sku>=0)mountStaffGarment(stObj,sku)
  }
 }
 if(!streetPromoter.isGLB&&charGLBs[streetPromoter.demoType]){
  mega.removeFromParent();promoterSign.removeFromParent()
  streetPromoter=swapAvatarGLB(streetPromoter,7,'宣传员',streetPromoter.demoType)
  ;(streetPromoter.elbows[1]||streetPromoter.torso).add(mega)
  streetPromoter.root.add(promoterSign)
 }
 if(!pitchStaff.isGLB&&charGLBs[pitchStaff.demoType]){
  pitchHold.removeFromParent();pitchSign.removeFromParent()
  pitchStaff=swapAvatarGLB(pitchStaff,5,'推销顾问',pitchStaff.demoType)
  ;(pitchStaff.elbows[0]||pitchStaff.torso).add(pitchHold)
  pitchStaff.root.add(pitchSign)
 }
}
if(Object.keys(charGLBs).length>0)upgradeReadyCB()
function refreshSalonDecor(){
 clear(archSalonDecor)
 // Photographic round braided natural jute rug right in front of the Back-Right Fitting Salon (Image #4 Panel 02!)
 const photoRug=new T.Mesh(new T.PlaneGeometry(1.95,1.95),juteRugMat)
 photoRug.rotation.x=-pi/2;photoRug.position.set(4.25,.009,-2.65);photoRug.receiveShadow=true;archSalonDecor.add(photoRug)
 if(propGLBs.steamer){
  const st=groundObject(clonePropGLB(propGLBs.steamer),0);st.position.set(-5.20,st.position.y,4.28);st.rotation.y=pi/2+.25;upgradePropPBR(st);archSalonDecor.add(st)
 }
 if(propGLBs.spool_rack){
  const sr=clonePropGLB(propGLBs.spool_rack);sr.position.set(-5.70,1.62,2.52);sr.rotation.y=pi/2;upgradePropPBR(sr);archSalonDecor.add(sr)
 }
 if(propGLBs.gift_boxes){
  const gb=groundObject(clonePropGLB(propGLBs.gift_boxes),.96);gb.position.set(-5.05,gb.position.y,-3.62);gb.scale.setScalar(.66);upgradePropPBR(gb);archSalonDecor.add(gb)
 }
 if(propGLBs.sketch_frame){
  const sf=groundObject(clonePropGLB(propGLBs.sketch_frame),1.58);sf.position.set(-5.68,sf.position.y,-.55);sf.rotation.y=pi/2;sf.scale.setScalar(.74);upgradePropPBR(sf);archSalonDecor.add(sf)
 }
 if(propGLBs.ribbon_rack){
  const rr=groundObject(clonePropGLB(propGLBs.ribbon_rack),.96);rr.position.set(-3.04,rr.position.y,-4.15);rr.rotation.y=pi/2;rr.scale.setScalar(.76);upgradePropPBR(rr);archSalonDecor.add(rr)
 }
 if(propGLBs.vintage_trunk){
  const vt=groundObject(clonePropGLB(propGLBs.vintage_trunk),0);vt.position.set(-5.25,vt.position.y,1.15);vt.rotation.y=pi/2;vt.scale.setScalar(.74);upgradePropPBR(vt);archSalonDecor.add(vt)
 }
 if(propGLBs.retro_pc){
  const pcHost=furnishings.find(o=>o.userData.place==='电脑')
  if(pcHost&&!pcHost.userData.glbUpgraded){
   pcHost.userData.glbUpgraded=true
   for(const ch of [...pcHost.children])if(!ch.userData.racked)pcHost.remove(ch)
   const m=groundObject(clonePropGLB(propGLBs.retro_pc),0);m.scale.setScalar(.82);upgradePropPBR(m);pcHost.add(m)
  }
 }
 if(propGLBs.bell_phone){
  const phHost=furnishings.find(o=>o.userData.place==='联机')
  if(phHost&&!phHost.userData.glbUpgraded){
   phHost.userData.glbUpgraded=true
   for(const ch of [...phHost.children])if(!ch.userData.racked)phHost.remove(ch)
   const m=groundObject(clonePropGLB(propGLBs.bell_phone),0);m.scale.setScalar(1.02);upgradePropPBR(m);phHost.add(m)
  }
 }
 shadows(archSalonDecor)
 scheduleMirrorCapture()
}
// Load Full-Game 1F Parisian Boutique Architectural Shell V3 (Dual-UV Cycles 2K Irradiance Lightmap + Image #1 Layout!)
loadGLB(new URL('./models/fleur_main_shell_v3.glb?v='+GLB_VER,import.meta.url).href).then(shellPack=>{
 const lm=fleurPBR.lmMainShellV3
 const mkLM=(opts,hasUV1)=>hasUV1?{...opts,lightMap:lm,lightMapIntensity:.98}:opts
 shellPack.traverse(o=>{
  if(!o.isMesh||!o.material)return
  const mn=o.material.name||''
  const hasUV1=!!o.geometry?.attributes?.uv1
  if(mn==='Mat_OakHerringbone'){
   o.material=new T.MeshPhysicalMaterial(mkLM({color:'#ffffff',map:fleurPBR.shellOakAlb,normalMap:fleurPBR.shellOakNorm,normalScale:new T.Vector2(.68,.68),roughnessMap:fleurPBR.shellOakRough,roughness:.72,clearcoat:.28,clearcoatRoughness:.30,envMapIntensity:.88},hasUV1))
  }else if(mn==='Mat_VenetianPlaster'){
   o.material=new T.MeshStandardMaterial(mkLM({color:'#f6f0e4',map:fleurPBR.shellPlasterAlb,normalMap:fleurPBR.shellPlasterNorm,normalScale:new T.Vector2(.42,.42),roughnessMap:fleurPBR.shellPlasterRough,roughness:.92,metalness:0,envMapIntensity:.40},hasUV1))
  }else if(mn==='Mat_TrimCream'||mn==='Mat_CeilingPlaster'){
   o.material=new T.MeshStandardMaterial(mkLM({color:'#f7f2e8',roughness:mn==='Mat_CeilingPlaster'?.92:.52,metalness:0,envMapIntensity:.38},hasUV1))
  }else if(mn==='Mat_CalacattaMarble'){
   o.material=new T.MeshPhysicalMaterial(mkLM({color:'#ffffff',map:fleurPBR.shellMarbleAlb,normalMap:fleurPBR.shellMarbleNorm,normalScale:new T.Vector2(.28,.28),roughnessMap:fleurPBR.shellMarbleRough,roughness:.36,clearcoat:.56,clearcoatRoughness:.16,envMapIntensity:1.12},hasUV1))
  }else if(mn==='Mat_WalnutWood'){
   o.material=new T.MeshPhysicalMaterial(mkLM({color:'#c6a07e',map:fleurPBR.shellWalnutAlb,normalMap:fleurPBR.shellWalnutNorm,normalScale:new T.Vector2(.62,.62),roughnessMap:fleurPBR.shellWalnutRough,roughness:.54,clearcoat:.32,clearcoatRoughness:.28,envMapIntensity:.88},hasUV1))
  }else if(mn==='Mat_BrushedBrass'||mn==='Mat_AntiqueBrass'){
   o.material=new T.MeshStandardMaterial({color:mn==='Mat_BrushedBrass'?'#d8b468':'#aa8646',roughness:mn==='Mat_BrushedBrass'?.20:.30,metalness:.93,envMapIntensity:1.65})
  }else if(mn==='Mat_MilkGlass'){
   o.material=new T.MeshPhysicalMaterial({color:'#fffaf0',emissive:'#ffdf9e',emissiveIntensity:1.55,roughness:.20,clearcoat:.45,clearcoatRoughness:.18})
  }else if(mn==='Mat_Mirror'){
   o.material=fittingMirror
  }else if(mn==='Mat_WroughtIron'){
   o.material=new T.MeshStandardMaterial({color:'#26282a',roughness:.44,metalness:.76,envMapIntensity:1.05})
  }else if(mn==='Mat_CableKnit'){
   o.material=stackPBRMats[0]
  }else if(mn==='Mat_LinenCream'){
   o.material=stackPBRMats[1]
  }else if(mn==='Mat_LinenSage'){
   o.material=stackPBRMats[2]
  }else if(mn==='Mat_LinenOat'){
   o.material=stackPBRMats[3]
  }else if(mn==='Mat_LeatherTaupe'){
   o.material=new T.MeshPhysicalMaterial({color:'#bfa68b',roughness:.46,clearcoat:.18,clearcoatRoughness:.40,envMapIntensity:.75})
  }else if(mn==='Mat_Stoneware'){
   o.material=new T.MeshStandardMaterial({color:'#eae2d4',roughness:.76,envMapIntensity:.45})
  }else if(mn==='Mat_CreamPaper'){
   o.material=new T.MeshStandardMaterial({color:'#f7f0e2',roughness:.84,envMapIntensity:.38})
  }
  o.receiveShadow=true
  o.castShadow=o.name!=='MainShell_Baked'
 })
 mainShellV3.add(shellPack)
 // Lush 3D curved photographic silver-dollar eucalyptus seated inside the stoneware vase on the marble oval island!
 buildEucalyptusBouquet(mainShellV3,-.04,1.16,-.69,1.08)
 // Subtle warm additive glow halos on the 6 milk-glass Sputnik chandelier globes!
 for(let j=0;j<6;j++){
  const a=j*(pi/3)+.28,r=.56,dz=j%2===0?.055:-.038
  const halo=new T.Sprite(new T.SpriteMaterial({map:glowSpriteTex,transparent:true,opacity:.48,blending:T.AdditiveBlending,depthWrite:false}))
  halo.position.set(r*cos(a),3.02+dz,-.55-r*sin(a));halo.scale.set(.56,.56,1);mainShellV3.add(halo)
 }
 // Mount 24 Couture V3 Sculpted Garments directly onto the 3 Back Arched Alcoves + 4th Right Wall Arched Alcove!
 // Pure neutral-white base tint so every bespoke 1K photographic fabric (terracotta floral, ivory pleat, cable knit, camel trench, sage jacquard) stays luminous like Image #2!
 const alcovePalette=['#ffffff','#ffffff','#ffffff','#ffffff','#ffffff','#ffffff']
 for(let ai=0;ai<3;ai++){
  const nx=[-1.75,0,1.75][ai]
  for(let gi=0;gi<6;gi++){
   const k=[1,2,3,4,0,5][(gi+ai*2)%6],c=alcovePalette[(gi+ai)%6]
   const anchor=group(mainShellV3,nx+(gi-2.5)*.205,1.98,-5.04)
   anchor.rotation.y=-.86+.08*sin(gi*3+ai)
   archNicheSlots.push({anchor,k,c,i:gi,index:ai})
   garment(anchor,k,c,0,{trim:0,length:gi%3===0?2:1,pattern:0,sleeve:1})
  }
 }
 for(let gi=0;gi<6;gi++){
  const k=[1,4,2,3,0,5][gi],c=alcovePalette[(gi+1)%6]
  const anchor=group(mainShellV3,5.94,1.98,(gi-2.5)*.205)
  anchor.rotation.y=-pi/2-.84+.08*sin(gi*2.7)
  archNicheSlots.push({anchor,k,c,i:gi,index:3})
  garment(anchor,k,c,0,{trim:0,length:gi%2===0?2:1,pattern:0,sleeve:1})
 }
 mainShellV3Ready=true
 const fl=data?.shop?.currentFloor??1
 const show1F=(fl===1)
 mainShellV3.visible=show1F;legacyShell1F.visible=!show1F;ceiling.visible=!show1F;archCounter.visible=!show1F;archChandelier.visible=!show1F
 scheduleMirrorCapture()
}).catch(e=>console.warn('MainShell V3 load fallback:',e))
coutureReadyCB=()=>{
 // Hot-swap every arched-niche wall display & live shop floor rack to Couture V3 sculpted 3D garments!
 for(const slot of archNicheSlots){
  clear(slot.anchor)
  garment(slot.anchor,slot.k,slot.c,0,{trim:0,length:slot.i%3===0?2:1,pattern:0,sleeve:1})
 }
 if(data&&!edit&&!grip){signature='';rebuild(layout,theme)}
 scheduleMirrorCapture()
}
if(coutureTemplates.size>=6)coutureReadyCB()
upgradePropCB=(k)=>{
 if(k==='counter'&&propGLBs.counter){
  clear(archCounter)
  const m=groundObject(clonePropGLB(propGLBs.counter),0);m.position.set(0,m.position.y,-3.48)
  upgradePropPBR(m)
  archCounter.add(m);shadows(archCounter);scheduleMirrorCapture()
 }else if(k==='chandelier'&&propGLBs.chandelier){
  clear(archChandelier)
  for(const z of [-.74]){const m=clonePropGLB(propGLBs.chandelier);m.position.set(0,3.82,z);archChandelier.add(m)}
  scheduleMirrorCapture()
 }else if(k==='fitting_room'&&propGLBs.fitting_room){
  // Keep open Parisian curved-brass Fitting Salon (02 Fitting Salon) instead of boxy wooden booths!
  shadows(archFitting)
 }else if(k==='tailor_bench'&&propGLBs.tailor_bench){
  // Keep open Parisian Atelier Design Corner (03 Atelier Design Corner) instead of boxy backboard!
  shadows(archTailor)
 }else if(k==='facade'&&propGLBs.facade){
  // Keep emerald Parisian storefront with striped awning & rose boxes (04 Street Storefront)!
  shadows(storefront)
 }else if(k==='streetlamp'&&propGLBs.streetlamp){
  clear(archStreetLamps)
  for(const lx of [-12.5,-6.2,6.2,12.5]){const m=groundObject(clonePropGLB(propGLBs.streetlamp),0);m.position.set(lx,m.position.y,7.05);archStreetLamps.add(m)}
  shadows(archStreetLamps)
 }else if(k==='bench'&&propGLBs.bench){
  clear(archBenches)
  for(const bx of [-3.4,3.4]){const m=groundObject(clonePropGLB(propGLBs.bench),0);m.position.set(bx,m.position.y,7.05);m.rotation.y=pi;upgradePropPBR(m);archBenches.add(m)}
  shadows(archBenches)
  if(data&&!edit&&!grip){signature='';rebuild(layout,theme)}
 }else if(['jute_rug','steamer','spool_rack','gift_boxes','sketch_frame','pos_terminal','ribbon_rack','vintage_trunk','retro_pc','bell_phone'].includes(k)){
  refreshSalonDecor()
  if(['sketch_frame','ribbon_rack','vintage_trunk','jute_rug'].includes(k)&&data&&!edit&&!grip){signature='';rebuild(layout,theme)}
 }else if(['rack','arch_rack','double_rack','round_rack','kids_rack','cabinet','arch_cabinet','table','step_stand','scarf_stand','jewelry_case','kiosk','tea_bar','mannequin','island','mirror','photo_wall','gacha','sofa','planter'].includes(k)&&propGLBs[k]){
  upgradePropPBR(propGLBs[k])
  signature='';rebuild(layout,theme);scheduleMirrorCapture()
 }
}
refreshSalonDecor()
for(const k of Object.keys(propGLBs))upgradePropCB(k)
scheduleMirrorCapture()
window.dispatchEvent(new Event('floorready'))
