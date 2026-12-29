import {studioEffects} from './jewel-light.js?v=3'
import {buildJewel,polishMap} from './jewelry-studio.js?v=5'
// FLEUR · Dual-Mode 360° Atelier Inspect Studio
// Mode 1 (Walk-up Single-Item, V): Appears when aiming/near a rack — inspects ONLY THAT ONE ITEM!
// Mode 2 (All-Store Master Inspect Station, 🏛 全店检视台 / B): Browse & 360° inspect ALL 280+ store items & original designs!
import * as T from './three.module.min.js'
import { initParisianPBR, loadGLB, applyCalibratedPropPBR, guardRestoredContext } from './glb.js'
import { sampleModel, setCatalogPBR, describeItemCraft } from './samples.js?v=m43r6'
import { makeCanvas, buildParisianStudioEnv } from './materials-pbr.js'

const lowMemory = (navigator.deviceMemory || 8) <= 4 || (!navigator.deviceMemory && navigator.maxTouchPoints > 0 && (navigator.hardwareConcurrency || 8) <= 4)

const styleEl = document.createElement('style')
styleEl.textContent = `
#fleurInspectBtn {
  position: fixed; left: 22px; bottom: 26px; z-index: 25;
  display: none; align-items: center; gap: 7px;
  padding: 8px 14px; border-radius: 8px; cursor: pointer;
  background: rgba(250, 246, 238, 0.96); color: #231e18;
  border: 1px solid #c7a466;
  box-shadow: 0 4px 14px rgba(28, 22, 16, 0.14);
  font: 600 13px/1 "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  transition: transform .15s ease, background .15s ease;
}
#fleurInspectBtn.near { display: inline-flex; }
#fleurInspectBtn:hover { transform: translateY(-1px); background: #fffdf8; }
#fleurInspectBtn:active { transform: scale(0.97); }
#fleurInspectBtn .fi-btn-price { color: #8c6a35; font-family: "Cascadia Mono", "Consolas", monospace; }

#fleurMasterStationBtn {
  position: fixed; right: 86px; top: 18px; z-index: 25;
  display: inline-flex; align-items: center; gap: 6px; height: 39px;
  padding: 0 13px; border-radius: 8px; cursor: pointer;
  background: rgba(250, 246, 238, 0.96); color: #231e18;
  border: 1px solid #c7a466;
  box-shadow: 0 3px 12px rgba(28, 22, 16, 0.12);
  font: 600 13px/1 "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  transition: transform .14s ease, background .14s ease;
}
#fleurMasterStationBtn:hover { transform: translateY(-1px); background: #fffdf8; }
#fleurMasterStationBtn:active { transform: scale(0.97); }
body.editing #fleurInspectBtn, body.working #fleurInspectBtn,
body.editing #fleurMasterStationBtn, body.working #fleurMasterStationBtn { display: none !important; }
@media (max-width: 720px) {
  #fleurInspectBtn { left: 14px; bottom: 112px; padding: 7px 12px; font-size: 12px; }
  #fleurMasterStationBtn { right: 12px; top: calc(54px + env(safe-area-inset-top)); height: 32px; padding: 0 10px; font-size: 11.5px; }
}

#fleurInspectOverlay {
  position: fixed; inset: 0; z-index: 60; display: none;
  background: radial-gradient(circle at 46% 48%, rgba(56, 48, 41, 0.80), rgba(24, 20, 16, 0.94));
  backdrop-filter: blur(14px);
}
#fleurInspectOverlay.open.fiNight {background:radial-gradient(ellipse at center,#11252b,#05090f 67%);backdrop-filter:none}
#fleurInspectOverlay.fiNight .fi-card,#fleurInspectOverlay.fiNight .fi-master-drawer {filter:brightness(.81)}
.fiLab{display:grid;grid-template-columns:1fr 1fr auto;gap:6px;margin:10px 0 14px;align-items:center}
.fiLab button{font:inherit;font-size:12px;font-weight:600;cursor:pointer;color:#453a2b;background:#f8f4eb;border:1px solid #bbab90;border-radius:5px;padding:6px 4px}
.fiLab button[aria-pressed=true]{background:#164839;color:#fff;border-color:#164839}
.fiLab button:disabled{opacity:.55}
.fiLab>div{display:flex;gap:4px}
.fiLab label{grid-column:1/3;font-size:12px;color:#66553d}
.fiLab>button{grid-column:1/-1}
.fiLab output{float:right;font-variant-numeric:tabular-nums}
.fiLab input{display:block;width:100%;accent-color:#164839;margin:4px 0}
#fleurInspectOverlay.open { display: block; }
#fleurInspectCanvas { position: absolute; inset: 0; width: 100%; height: 100%; cursor: grab; }
#fleurInspectCanvas{touch-action:none}
#fleurInspectOverlay.exhibit{background:radial-gradient(ellipse at 50% 43%,#52645a,#22342e 50%,#101a18)}
#fleurInspectOverlay.exhibit .fi-master-drawer{display:flex;border-radius:8px}
.exhibit #fiSearchInput,.exhibit #fiDeptTabs,.exhibit .fi-count-bar{display:none}
#fiExhibits{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;color:#203b32}
#fiExhibits h4{margin:14px 8px 5px;font-size:12px;letter-spacing:2px;color:#826338}
#fiExhibits h4:first-child{margin-top:4px}
#fiExhibits button{display:flex;align-items:center;gap:9px;width:100%;min-height:42px;background:none;box-shadow:none;border:0;border-bottom:1px solid #d8cebc;border-radius:0;text-align:left;font-size:13px;color:#293c34;padding:5px 9px;white-space:normal}
#fiExhibits button span{font:12px Georgia;color:#926a35}
#fiExhibits button:hover{background:#e2d8c5}
#fiExhibits button[aria-pressed=true]{background:#164839;color:#fffaf0;border-radius:5px}
#fiExhibits button[aria-pressed=true] span{color:#eecf92}
.exhibit #fiItemList{display:none}
.exhibit #fiDetailCard{border-radius:8px}
#fiDetailCard .jadeMemory{font:15px/1.7 Georgia,serif;color:#245744;margin:12px 0}
@media(max-height:500px){
 .exhibit #fiExhibits button{min-height:44px;padding:3px 5px;font-size:12px}
 .exhibit #fiMasterDrawer,.exhibit #fiDetailCard{width:24vw}
}
#fleurInspectCanvas:active { cursor: grabbing; }

.fi-topbar {
  position: absolute; top: 16px; left: 20px; right: 20px;
  display: flex; justify-content: space-between; align-items: center; gap: 10px; pointer-events: none; z-index: 3;
}
.fi-topbar > * { pointer-events: auto; }
.fi-brand-pill {
  background: rgba(246, 241, 232, 0.95); color: #2b241e;
  border: 1px solid rgba(190, 158, 104, 0.68); border-radius: 999px;
  padding: 8px 18px; font: 600 12.5px/1.2 "Georgia", "PingFang SC", "Microsoft YaHei", sans-serif;
  letter-spacing: 0.04em; box-shadow: 0 6px 20px rgba(18, 14, 10, 0.24);
}
.fi-close {
  background: #2b241e; color: #f6f0e4; border: 1px solid rgba(198, 164, 106, 0.70);
  border-radius: 999px; padding: 9px 18px; cursor: pointer; font-weight: 600; font-size: 13px;
}
.fi-close:hover { background: #3b3128; }

/* Left All-Store Master Catalog Drawer (ONLY shown in Master Station Mode!) */
.fi-master-drawer {
  position: absolute; left: 20px; top: 68px; bottom: 76px; width: 288px; z-index: 3;
  display: none; flex-direction: column; gap: 9px;
  background: rgba(246, 241, 232, 0.95); color: #2b241e;
  border: 1px solid rgba(190, 158, 104, 0.65); border-radius: 16px;
  padding: 13px; box-shadow: 0 16px 40px rgba(14, 10, 6, 0.34);
  font-family: "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
}
#fleurInspectOverlay.master .fi-master-drawer { display: flex; }
.fi-search {
  width: 100%; padding: 8px 11px; border-radius: 9px; font-size: 12.5px;
  border: 1px solid rgba(164, 138, 96, 0.45); background: #fffdf8; color: #2b241e; outline: none;
}
.fi-search:focus { border-color: #b48a46; }
.fi-dept-tabs { display: flex; flex-wrap: wrap; gap: 5px; }
.fi-dept-tabs button {
  padding: 4px 9px; border-radius: 7px; font-size: 11.5px; font-weight: 600; cursor: pointer;
  background: rgba(43, 36, 30, 0.06); color: #463a2e; border: 1px solid rgba(43, 36, 30, 0.10); box-shadow: none;
}
.fi-dept-tabs button.on { background: #2b241e; color: #f6f0e4; border-color: #2b241e; }
.fi-count-bar { font-size: 11px; color: #7e6d59; display: flex; justify-content: space-between; }
.fi-item-list {
  flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 5px; padding-right: 3px;
}
.fi-item-row {
  display: flex; align-items: center; gap: 8px; width: 100%; text-align: left;
  padding: 7px 9px; border-radius: 9px; cursor: pointer;
  background: rgba(255, 253, 248, 0.78); color: #2b241e;
  border: 1px solid rgba(180, 152, 108, 0.25); box-shadow: none;
  justify-content: flex-start;
}
.fi-item-row:hover { background: #fffdf9; border-color: rgba(180, 152, 108, 0.65); }
.fi-item-row.on { background: #2b241e; color: #f8f2e6; border-color: #2b241e; }
.fi-item-row .fi-dot { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; border: 1px solid rgba(0,0,0,0.22); }
.fi-item-row .fi-rn { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12.5px; font-weight: 600; }
.fi-item-row .fi-rp { font-size: 11.5px; font-family: "Cascadia Mono", monospace; color: #8c6a35; flex-shrink: 0; }
.fi-item-row.on .fi-rp { color: #f0cf88; }

/* Right-side Editorial Boutique Hang-Tag Detail Card */
.fi-card {
  position: absolute; right: 22px; top: 50%; transform: translateY(-50%); z-index: 3;
  width: min(326px, calc(100vw - 36px)); max-height: calc(100vh - 150px); overflow-y: auto;
  background: rgba(246, 241, 232, 0.95); color: #2b241e;
  border: 1px solid rgba(190, 158, 104, 0.65); border-radius: 16px;
  padding: 19px 19px 17px; box-shadow: 0 18px 46px rgba(14, 10, 6, 0.34);
  font-family: "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
}
.fi-kicker {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 11px; letter-spacing: 0.14em; color: #8b7355; text-transform: uppercase; margin-bottom: 6px;
}
.fi-item-name {
  margin: 0 0 10px; font-size: 20px; font-weight: 700; color: #241e18;
  font-family: "Georgia", "Songti SC", "PingFang SC", serif;
}
.fi-price-row {
  display: flex; align-items: baseline; justify-content: space-between;
  padding: 10px 12px; border-radius: 10px; background: rgba(43, 36, 30, 0.05);
  border: 1px solid rgba(188, 156, 104, 0.32); margin-bottom: 12px;
}
.fi-price-main { font: 700 22px/1 "Georgia", "Cascadia Mono", serif; color: #7c5b28; }
.fi-stock-meta { font-size: 12px; color: #675a4b; }
.fi-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 13px; }
.fi-tag {
  font-size: 11.5px; font-weight: 600; color: #463a2e;
  background: rgba(255, 252, 246, 0.85); border: 1px solid rgba(182, 154, 110, 0.45);
  border-radius: 6px; padding: 3px 8px;
}
.fi-sec { border-top: 1px solid rgba(43, 36, 30, 0.10); padding-top: 10px; margin-top: 10px; }
.fi-sec-title { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; color: #826b4f; margin-bottom: 5px; }
.fi-sec-body { font-size: 12.5px; line-height: 1.55; color: #362e26; margin: 0; }
.fi-swatch-row { display: flex; align-items: center; gap: 8px; margin-top: 6px; font-size: 12px; color: #5b4e40; }
.fi-swatch-dot { width: 15px; height: 15px; border-radius: 50%; border: 1.5px solid rgba(43, 36, 30, 0.25); }

.fi-view-dock {
  position: absolute; bottom: 18px; left: 50%; transform: translateX(-50%); z-index: 3;
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center; justify-content: center;
  background: rgba(246, 241, 232, 0.95); border: 1px solid rgba(190, 158, 104, 0.68);
  border-radius: 999px; padding: 6px 10px; box-shadow: 0 10px 28px rgba(14, 10, 6, 0.28);
  max-width: 94vw;
}
.fi-view-dock button {
  border: 1px solid rgba(45, 38, 30, 0.14); background: #fffdf8; color: #362e26;
  border-radius: 999px; padding: 6px 13px; font-size: 12px; font-weight: 600; cursor: pointer; box-shadow: none;
}
.fi-view-dock button.on { background: #2b241e; color: #f6f0e4; border-color: #2b241e; }
.fi-sep { width: 1px; height: 18px; background: rgba(45, 38, 30, 0.16); margin: 0 2px; }

@media (max-width: 960px) {
  .fi-master-drawer { width: 220px; }
  .fi-card { width: 256px; padding: 13px; }
}
@media (max-width: 720px) {
  .fi-master-drawer { top: 62px; bottom: auto; left: 12px; right: 12px; width: auto; height: 190px; }
  .fi-card { top: auto; bottom: 68px; right: 12px; left: 12px; width: auto; transform: none; max-height: 28vh; padding: 12px; }
}
`
document.head.appendChild(styleEl)

const triggerBtn = document.createElement('button')
triggerBtn.id = 'fleurInspectBtn'
triggerBtn.type = 'button'
triggerBtn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span id="fiBtnTxt">近景检视</span>'
document.body.appendChild(triggerBtn)

const masterBtn = document.createElement('button')
masterBtn.id = 'fleurMasterStationBtn'
masterBtn.type = 'button'
masterBtn.title = '打开全店藏品汇总检视台（可检视全店 280+ 商品与精模）'
masterBtn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h18M5 9v10M10 9v10M14 9v10M19 9v10M2 19h20M12 3 3 9h18Z"/></svg><span>全店检视台</span>'
masterBtn.setAttribute("aria-label","全店检视台")
document.body.appendChild(masterBtn)

const overlay = document.createElement('div')
overlay.id = 'fleurInspectOverlay'
overlay.innerHTML = `
  <canvas id="fleurInspectCanvas"></canvas>
  <div class="fi-topbar">
    <div class="fi-brand-pill" id="fiTopBanner">FLEUR · 单品 360° 工艺与面料检视台（拖动旋转 · 滚轮放大）</div>
    <button class="fi-close" id="fiCloseBtn" type="button">返回店铺 (ESC)</button>
  </div>
  <aside class="fi-master-drawer" id="fiMasterDrawer">
    <div id="fiExhibits" hidden></div>
    <input class="fi-search" id="fiSearchInput" type="search" placeholder="搜索款号 / 品名 / 类别..." />
    <div class="fi-dept-tabs" id="fiDeptTabs"></div>
    <div class="fi-count-bar"><span id="fiListCount">全店藏品</span><span>点击任意单品 360° 精模检视</span></div>
    <div class="fi-item-list" id="fiItemList"></div>
  </aside>
  <aside class="fi-card" id="fiDetailCard"></aside>
  <div class="fi-view-dock" id="fiViewDock">
    <button data-cam="full" class="on" type="button">全身轮廓</button>
    <button data-cam="collar" type="button">领口 / 五金细节</button>
    <button data-cam="fabric" type="button">面料织纹特写</button>
    <button data-cam="back" type="button">背面剪裁</button>
    <span class="fi-sep"></span>
    <button id="fiSpinBtn" class="on" type="button">缓转: 开</button>
  </div>
`
document.body.appendChild(overlay)

let initialized = false, isOpen = false, isMasterMode = false, contextLost = false, rafId = 0
let renderer, scene, camera, pbr, stageEnv, pivot, stageHolder
let releaseCurrent = null, heroHanger = null, heroBlouse = null
let yaw = 0.16, pitch = 0.05, dist = 1.08, targetY = 0.0, targetX = 0.0
let autoSpin = true, cachedNearTarget = null
let jewelViews=null,lightLab=null
let exhibitIndex = -1, exhibits = [], jadeActive = false
const exhibitList = document.getElementById('fiExhibits')
let masterItems = [], masterDept = -1, masterQuery = '', activeMasterUid = ''

function buildDefaultEmbroidery() {
  return makeCanvas(320, 140, c => {
    for (let i = 0; i < 7; i++) {
      const x = 32 + i * 42, sc = 0.85 + (i % 3) * 0.14
      c.strokeStyle = c.fillStyle = i % 3 === 1 ? '#F2D8A2' : '#FFF6E2'
      c.lineWidth = 2.0 * sc; c.lineCap = 'round'
      c.beginPath(); c.moveTo(x, 128); c.quadraticCurveTo(x - 5 * sc, 102, x + 3 * sc, 72); c.stroke()
      for (let l = 0; l < 3; l++) {
        const ly = 114 - l * 13 * sc
        for (const s of [-1, 1]) {
          c.beginPath(); c.ellipse(x + s * 6 * sc, ly, 5.2 * sc, 2.0 * sc, s * -0.55, 0, Math.PI * 2); c.fill()
        }
      }
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2
        c.beginPath(); c.ellipse(x + 3 * sc + Math.cos(a) * 6 * sc, 68 + Math.sin(a) * 6 * sc, 4.1 * sc, 2.2 * sc, a, 0, Math.PI * 2); c.fill()
      }
    }
  })
}
const defaultDecal = buildDefaultEmbroidery()

// Render into the space left between the actual panels, including on rotation.
function fitStudio(){
  if(!renderer || !camera || !overlay.classList.contains('open')) return
  const cv=renderer.domElement
  const portrait=innerWidth<=innerHeight
  const bounds=selector=>overlay.querySelector(selector).getBoundingClientRect()
  const drawer=bounds('.fi-master-drawer,.fcb-drawer')
  const card=bounds('.fi-card,.fcb-card')
  const top=portrait ? Math.max(54,drawer.bottom)+6 : 46
  const left=portrait ? 0 : drawer.right
  const width=Math.max(1,portrait ? innerWidth : card.left-left)
  const height=Math.max(1,(portrait ? card.top : innerHeight-54)-top)
  Object.assign(cv.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'})
  renderer.setSize(width,height,false)
  camera.aspect=width/height
  camera.updateProjectionMatrix()
}
async function initStage() {
  if (initialized) return
  initialized = true
  const cv = document.getElementById('fleurInspectCanvas')
  renderer = new T.WebGLRenderer({ canvas: cv, antialias: !lowMemory, alpha: true, powerPreference: lowMemory ? 'default' : 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowMemory ? 1.15 : 1.85))
  renderer.setSize(window.innerWidth, window.innerHeight, false)
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.96
  pbr = initParisianPBR(renderer, { lowMemory })
  setCatalogPBR(pbr)
  stageEnv = buildParisianStudioEnv(renderer)

  scene = new T.Scene()
  scene.environment = stageEnv
  scene.environmentIntensity = 0.86
  camera = new T.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.02, 24)

  cv.addEventListener('webglcontextlost', e => {
    e.preventDefault()
    contextLost = true
    cancelAnimationFrame(rafId)
  }, false)
  cv.addEventListener('webglcontextrestored', () => {
    contextLost = false
    guardRestoredContext(renderer)
    renderer.resetState()
    try { stageEnv = buildParisianStudioEnv(renderer); scene.environment = stageEnv } catch {}
    scene.traverse(o => {
      const ms = Array.isArray(o.material) ? o.material : [o.material]
      for (const m of ms) {
        if (!m) continue
        for (const v of Object.values(m)) if (v?.isTexture) v.needsUpdate = true
        m.needsUpdate = true
      }
    })
    if (isOpen) {
      prevT = null
      rafId = requestAnimationFrame(loop)
    }
  }, false)

  // Bag-Level Specular & Micro-Relief 3-Point Atelier Lighting!
  scene.add(new T.HemisphereLight(0xfffaf0, 0x7c6c5a, 0.74))
  const key = new T.DirectionalLight(0xfff2dc, 2.15)
  key.position.set(-2.4, 2.8, 2.6); scene.add(key)
  const rim = new T.DirectionalLight(0xffe0b0, 1.15)
  rim.position.set(2.4, 1.6, -2.2); scene.add(rim)
  const specAccent = new T.DirectionalLight(0xeef4ff, 0.52)
  specAccent.position.set(1.8, 2.4, 2.2); scene.add(specAccent)

  pivot = new T.Group()
  stageHolder = new T.Group()
  pivot.add(stageHolder)
  scene.add(pivot)

  try {
    const [hg, bl] = await Promise.all([
      loadGLB(new URL('./models/hanger_walnut_brass.glb', import.meta.url).href),
      loadGLB(new URL('./models/garment_blouse_linen.glb', import.meta.url).href),
    ])
    applyCalibratedPropPBR(hg, 'hanger_walnut_brass.glb')
    bl.traverse(o => {
      if (!o.isMesh) return
      const mn = (o.material?.name || o.name || '').toLowerCase()
      if (mn.includes('piping') || mn.includes('cream')) o.material = pbr.MAT.creamCloth
      else o.material = pbr.FAB.garmentMat
    })
    heroHanger = hg
    heroBlouse = bl
  } catch (e) { console.warn('Hero inspect blouse fallback:', e) }

  let drag = false, lx = 0, ly = 0
  cv.addEventListener('pointerdown', e => { drag = true; lx = e.clientX; ly = e.clientY; cv.setPointerCapture(e.pointerId) })
  cv.addEventListener('pointermove', e => {
    if (!drag) return
    yaw += (e.clientX - lx) * 0.009
    pitch = T.MathUtils.clamp(pitch + (e.clientY - ly) * 0.006, -0.60, 0.65)
    lx = e.clientX; ly = e.clientY
  })
  for(const event of ['pointerup','lostpointercapture','pointercancel'])cv.addEventListener(event,()=>{drag=false})
  cv.addEventListener('wheel', e => { dist = T.MathUtils.clamp(dist * (1 + e.deltaY * 0.0007), 0.36, 2.2) }, { passive: true })
  window.addEventListener('resize', fitStudio)
  const observer=new ResizeObserver(fitStudio)
  overlay.querySelectorAll('.fi-master-drawer,.fi-card,.fcb-drawer,.fcb-card').forEach(el=>observer.observe(el))
}

// Notes are keyed by catalogue code, independent of the exhibition order.
const jewelNotes={
 JWL01:['18K 金细链，中央一颗亮色主石。','沿链身转到侧面，观察细爪如何托起主石。'],
 JWL02:['海水珍珠 · 乳白珠层映出柔和的暖光。','顺着弧线观察珠粒之间的间隔和光泽变化。'],
 JWL03:['金色细链与星芒形吊坠。','斜看星角，棱边的反光会依次亮起。'],
 JWL04:['培育钻石 · 明亮切面与浅色金属耳托。','两枚耳钉成对陈列，侧面可见托座的高度。'],
 JWL05:['鎏金耳环 · 金面与雕花的暗部相衬。','缓转耳环，细看外沿的纹样和内圈轮廓。'],
 JWL06:['细长金属耳坠，末端缀有珍珠。','从正面看左右对称，侧看珍珠与吊杆的连接。'],
 JWL07:['星河手链 · 金属细链间点缀亮石。','转过光源，细看链节上断续的亮点。'],
 JWL09:['钻石主石与浅色金属戒圈，戒肩点缀小钻。','高爪托起主石，侧面可见主石下方的透光空间。'],
 JWL10:['山茶花胸针 · 金属花瓣衬托珍珠。','倾斜花面，比较花心的柔光与花瓣边缘的锐光。'],
 JWL11:['细脚链 · 贝母在斜光下泛出柔和珠光。','沿链身看贝母与金属衔接处的细小转折。'],
 JWL12:['点翠步摇 · 青蓝花饰与金色簪身。','从侧面观察簪头的层次与垂饰的长短。'],
 JWL13:['玉兰发钗 · 金色枝梗托起玉兰花。','转动发钗，看花瓣从花苞向外舒展。'],
 JWL14:['和田玉佩 · 暖白玉色配编绳。','镂空处透出背景，玉边留有柔和的圆角。'],
 JWL15:['翠玉平安扣 · 青绿色玉面，中间留圆孔。','内外两圈同心，弧面从外缘向孔口平缓过渡。'],
 JWL16:['黑曜石袖扣 · 深色石面嵌入金属包边。','转至背面观察袖扣的固定结构。'],
 JWL17:['鎏金领针 · 细长针身与装饰针头。','侧光下，细看针头边缘和针身的收束。'],
 JWL18:['机械腕表 · 金属表壳配皮质表带。','观察表圈、表冠和表耳之间的层次。']
}
function renderDetailCard(tgt) {
  const card = document.getElementById('fiDetailCard')
  const catItem = tgt.catalogItem || { id: tgt.sku >= 0 ? tgt.sku : 0, name: tgt.name, color: tgt.color || '#b89f86' }
  const jewelry = catItem.dept === 4
  const views = jewelViews ? ['整体造型',jewelViews[0][0],jewelViews[1][0],'背面结构'] : jadeActive ? ['整镯','玉纹特写','内圈弧面','背面'] : jewelry ? ['整体造型','上部细节','工艺特写','背面结构'] : ['全身轮廓','领口 / 五金细节','面料织纹特写','背面剪裁']
  document.querySelectorAll('#fiViewDock button[data-cam]').forEach((button,i)=>{ button.textContent=views[i] })
  const note=jewelNotes[tgt.code || catItem.code]
  const craft=note?{fabric:note[0],craft:note[1]}:describeItemCraft(catItem,tgt.spec)
  const code = tgt.code || (tgt.sku >= 0 && tgt.sku < 6 ? `F0${tgt.sku + 1}` : tgt.sku >= 6 ? `AT-${tgt.sku}` : 'ATELIER')
  const priceText = tgt.heirloom ? '外婆家藏' : tgt.exhibit ? '特展藏品' : tgt.price ? `¥ ${tgt.price}` : '精品陈列展品'
  const stockText = tgt.exhibit ? '仅供鉴赏' : tgt.sku >= 0 ? `在架 ${tgt.onShelf ?? 0} 件 · 总库存 ${tgt.stock ?? 0} 件` : '货架精选陈列单品'
  const tags = tgt.tags && tgt.tags.length ? tgt.tags : ['巴黎左岸静奢', '实品精模', '360° 工艺检视']
  const colorHex = tgt.color || catItem.color || '#b89f86'

  card.innerHTML = `
    <div class="fi-kicker">
      <span>${tgt.exhibit ? '春日街 · 珠宝特展' : 'FLEUR · SAINT-GERMAIN'}</span>
      <span>${code}</span>
    </div>
    <h3 class="fi-item-name">${tgt.name || '精品单品'}</h3>
    <div class="fi-price-row">
      <span class="fi-price-main">${priceText}</span>
      <span class="fi-stock-meta">${stockText}</span>
    </div>
    ${tgt.heirloom ? '<p class="jadeMemory">开店那天，外婆把这只镯子放进了我的针线匣。她说，迎着光转一转，就能看见里面的春天。</p>' : ''}
    <div class="fi-tags">${tags.map(t => `<span class="fi-tag">${t}</span>`).join('')}</div>
    <div class="fi-sec">
      <div class="fi-sec-title">${jewelry ? '金属与宝石 MATERIAL' : '面料与材质 FABRIC'}</div>
      <p class="fi-sec-body">${jadeActive?'冰种翡翠 · 浅青底色里浮着浓绿的花，细看可见丝缕状白棉。':craft.fabric}</p>
      <div class="fi-swatch-row" ${jewelry ? 'style="display:none"' : ''}>
        <span class="fi-swatch-dot" style="background:${colorHex};"></span>
        <span>低饱和主色 ${colorHex.toUpperCase()}${tgt.spec?.motif ? ' · 含原创手绘印花' : ''}</span>
      </div>
    </div>
    <div class="fi-sec">
      <div class="fi-sec-title">${jadeActive ? '琢磨与抛光' : jewelry ? '镶嵌与抛光' : '剪裁与细节工艺'} CRAFTSMANSHIP</div>
      <p class="fi-sec-body">${jadeActive?'整料取环，外缘饱满，内圈收圆。转动镯身，可沿弧面观察连续的抛光亮线。':craft.craft}</p>
    </div>
    <div class="fi-sec">
      <div class="fi-sec-title">陈列与护理标签 CARE & DISPLAY</div>
      <p class="fi-sec-body">${tgt.fixtureHint ? `推荐陈列：${tgt.fixtureHint} · ` : ''}${jewelry ? '佩戴后用软布轻拭，收进独立绒袋，避免与其他首饰摩擦。' : '建议冷水手洗或专业干洗，低温蒸汽熨烫保持垂坠褶皱。'}</p>
    </div>
  `
}

// Auto-detect if a raw shelf mesh should be rendered via our HD sculpted Blender catalog GLB (never flat boards or twisted handles!)
function resolveSculptedFallback(tgt) {
  if (tgt.mode === 'sku' && tgt.sku >= 0) return null
  const nm = tgt.name || ''
  if (/包|袋/.test(nm)) return { id: 238, name: nm, color: tgt.color || '#214536', dept: 3, shape: 'bag' }
  if (/鞋|靴/.test(nm)) return { id: 252, name: nm, color: tgt.color || '#613c2a', dept: 3, shape: 'shoe' }
  if (/围巾|丝巾|配件|帽|带|镜/.test(nm)) return { id: /帽/.test(nm) ? 215 : /带/.test(nm) ? 221 : 217, name: nm, color: tgt.color || '#b7c7c4', dept: 3, shape: /帽/.test(nm) ? 'hat' : 'scarf' }
  if (/珠宝|项链|珍珠|戒指|耳|表/.test(nm)) return { id: /戒/.test(nm) ? 270 : /表/.test(nm) ? 279 : 263, name: nm, color: tgt.color || '#d9c6a3', dept: 4, shape: 'necklace' }
  if (/礼服|连衣裙|成衣|童装/.test(nm)) return { id: 3, name: nm, color: tgt.color || '#c7a49a', dept: 0, shape: 'gown' }
  if (/裤/.test(nm)) return { id: 54, name: nm, color: tgt.color || '#4a5058', dept: 1, shape: 'pants' }
  return null
}

// A continuous polished cross section, with clouding sampled in object space
// so the colour stays in the stone while the studio highlights move.
function mountJade(){
  const geo=new T.TorusGeometry(.306,.059,lowMemory?40:72,lowMemory?192:320)
  geo.scale(1,1,1.12)
  const pos=geo.attributes.position, colors=[]
  const deep=new T.Color('#035035'), light=new T.Color('#64c695'), silk=new T.Color('#d5eed5')
  const c=new T.Color()
  const wave=(x,y,z)=>Math.sin(x+Math.sin(y*1.7))*Math.cos(y+Math.sin(z*2.1))*Math.sin(z+x*.65)
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const u=12*x+4*y,v=8*y-6*x,w=14*z+1.1
    const cloud=wave(u,v,w)+.45*wave(u*2,v*2,w*2)+.19*wave(u*5,v*5,w*4)
    const field=.42+.21*Math.sin(u-v*.4)+.29*cloud+.075*wave(u*10,v*8,w*8)
    const vein=Math.pow(Math.max(0,Math.cos(11*v+2*Math.sin(u*3)+w*3+cloud*4)),10)
    c.copy(deep).lerp(light,T.MathUtils.clamp(field,0,1)).lerp(silk,vein*.085)
    colors.push(c.r,c.g,c.b)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const jade=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.21,clearcoat:1,clearcoatRoughness:.105,ior:1.52,envMapIntensity:1.15})
  const polish=polishMap(lowMemory)
  jade.clearcoatRoughnessMap=polish
  jade.clearcoatRoughness=.20
  jade.ior=1.62
  if(!lowMemory)Object.assign(jade,{transmission:.17,thickness:.105,attenuationDistance:.2,attenuationColor:new T.Color(0x82dbab)})
  jade.userData.optic="jade"
  jade.userData.ring=[.306,.059,.059]
  jade.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=1.0-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight+=diffuseColor.rgb*(0.13+0.64*edge*edge);
      #include <opaque_fragment>`)
  }
  const stone=new T.Mesh(geo,jade)
  stone.position.y=.041
  stageHolder.add(stone)
  const lacquer=new T.MeshStandardMaterial({color:0x321e18,roughness:.32})
  const brass=new T.MeshStandardMaterial({color:0xc99c58,metalness:.82,roughness:.29})
  const velvet=new T.MeshStandardMaterial({color:0x192a23,roughness:.97})
  function tier(radius,top,bottom,material){
    const bevel=Math.min(.007,(top-bottom)*.3)
    const profile=[[0,bottom],[radius-bevel,bottom],[radius,bottom+bevel],[radius,top-bevel],[radius-bevel,top],[0,top]]
    const piece=new T.Mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),96),material)
    piece.scale.z=.66
    stageHolder.add(piece)
  }
  tier(.214,-.362,-.39,lacquer)
  tier(.203,-.357,-.363,brass)
  tier(.196,-.329,-.357,lacquer)
  tier(.182,-.321,-.329,velvet)
  for(const x of [-.116,.116]){
    const rest=new T.Mesh(new T.CylinderGeometry(.022,.028,.028,32),brass)
    rest.position.set(x,-.309,0)
    stageHolder.add(rest)
  }
  return ()=>{
    stageHolder.children.forEach(o=>o.geometry.dispose())
    polish.dispose()
    for(const mat of [jade,lacquer,brass,velvet])mat.dispose()
  }
}

function fitLightLab(code){
  lightLab=studioEffects(scene,stageHolder,camera,code,lowMemory,overlay)
  const release=releaseCurrent
  releaseCurrent=()=>{lightLab.dispose();lightLab=null;release()}
  lightLab.controls(document.getElementById('fiDetailCard'))
}

function mountTarget(tgt) {
  if (releaseCurrent) { releaseCurrent(); releaseCurrent = null }
  stageHolder.clear()

  // Center cleanly between left drawer (in master mode) and right detail card!
  targetX = 0
  targetY = 0.0
  yaw = 0.16; pitch = 0.05; dist = 1.4

  jewelViews=null
  pivot.position.x=0
  jadeActive=tgt.catalogItem?.code==='JWL08'||tgt.code==='JWL08'
  for(const b of overlay.querySelectorAll('[data-cam]'))b.classList.toggle('on',b.dataset.cam==='full')
  if(jadeActive){
    releaseCurrent=mountJade()
    yaw=.16; pitch=.09
    pivot.rotation.set(pitch,yaw,0)
    renderDetailCard(tgt)
    fitLightLab("JWL08")
    return
  }
  const jewelCode=tgt.code||tgt.catalogItem?.code
  if(Object.hasOwn(jewelNotes,jewelCode)){
    const jewel=buildJewel(stageHolder,jewelCode,lowMemory)
    releaseCurrent=jewel.dispose
    jewelViews=jewel.views
    yaw=.12;pitch=jewelCode==='JWL09'?.29:.04
    pivot.rotation.set(pitch,yaw,0)
    renderDetailCard(tgt)
    fitLightLab(jewelCode)
    return
  }
  const upgradedFallback = resolveSculptedFallback(tgt)
  if ((tgt.mode === 'sku' && tgt.sku >= 0) || upgradedFallback) {
    const isClassicBlouse = (!upgradedFallback && tgt.sku === 0 && heroHanger && heroBlouse)
    if (isClassicBlouse) {
      const decal = (tgt.spec?.motif && typeof window.drawPrint === 'function')
        ? makeCanvas(320, 140, ctx => { ctx.save(); ctx.translate(90, 0); window.drawPrint(ctx, tgt.spec.motif, 140); ctx.restore() })
        : defaultDecal
      pbr.FAB.syncDecal(decal, tgt.color || '#b26856')
      const slvMap = ['Short', '3Q', 'Long']
      const slv = slvMap[tgt.spec?.sleeve ?? 0] || 'Short'
      heroBlouse.traverse(o => {
        if (!o.isMesh) return
        const fn = `${o.parent?.name || ''}/${o.name}`
        if (fn.includes('Sleeve_Short')) o.visible = slv === 'Short'
        else if (fn.includes('Sleeve_3Q')) o.visible = slv === '3Q'
        else if (fn.includes('Sleeve_Long')) o.visible = slv === 'Long'
        else if (fn.includes('Piping_Cream')) o.visible = (tgt.spec?.trim ?? 1) === 1
      })
      const grp = new T.Group()
      grp.add(heroHanger.clone(true), heroBlouse)
      grp.updateWorldMatrix(true, true)
      const box = new T.Box3().setFromObject(grp), sz = new T.Vector3(), cen = new T.Vector3()
      box.getSize(sz); box.getCenter(cen)
      const sc = 0.66 / Math.max(sz.x, sz.y, sz.z, 0.08)
      grp.scale.setScalar(sc)
      grp.position.set(-cen.x * sc, -cen.y * sc, -cen.z * sc)
      stageHolder.add(grp)
    } else {
      const catWrap = new T.Group()
      const catItem = upgradedFallback || tgt.catalogItem || { id: tgt.sku, name: tgt.name, color: tgt.color || '#b89f86', dept: 0 }
      const shapeKey = upgradedFallback?.shape || tgt.shape || (tgt.dept === 6 ? ['tee', 'skirt', 'qipao', 'gown', 'coat', 'hanfu'][tgt.kind ?? 0] : null)
      releaseCurrent = sampleModel(catWrap, catItem, shapeKey, tgt.spec)
      catWrap.scale.setScalar(0.30)
      catWrap.position.set(0, -1.24 * 0.30, 0)
      stageHolder.add(catWrap)
    }
  } else if (tgt.node) {
    const clone = tgt.node.clone(true)
    clone.position.set(0, 0, 0); clone.rotation.set(0, 0, 0); clone.scale.set(1, 1, 1)
    clone.updateWorldMatrix(true, true)
    const box = new T.Box3().setFromObject(clone), sz = new T.Vector3(), cen = new T.Vector3()
    box.getSize(sz); box.getCenter(cen)
    const sc = 0.62 / Math.max(sz.x, sz.y, sz.z, 0.08)
    clone.scale.setScalar(sc)
    clone.position.set(-cen.x * sc, -cen.y * sc, -cen.z * sc)
    stageHolder.add(clone)
  }

  renderDetailCard(tgt)
}

function renderMasterDrawer() {
  const tabsEl = document.getElementById('fiDeptTabs')
  const listEl = document.getElementById('fiItemList')
  const countEl = document.getElementById('fiListCount')
  const tabs = [
    [-1, '全部'], [0, '核心'], [1, '女装'], [2, '男装'],
    [3, '童装'], [4, '饰包鞋'], [5, '珠宝'], [6, '原创']
  ]
  tabsEl.innerHTML = tabs.map(([d, lbl]) =>
    `<button type="button" data-dept="${d}" class="${masterDept === d ? 'on' : ''}">${lbl}</button>`
  ).join('')

  const q = masterQuery.trim().toLowerCase()
  const filtered = masterItems.filter(it => {
    if (masterDept !== -1 && it.dept !== masterDept) return false
    if (it.locked) return !q
    if (q && !(it.name + ' ' + it.code + ' ' + (it.tags || []).join(' ')).toLowerCase().includes(q)) return false
    return true
  })
  countEl.textContent = `已解锁 ${filtered.filter(it=>!it.locked).length} / ${filtered.length}`
  listEl.innerHTML = filtered.map(it => it.locked
    ? '<button type="button" class="fi-item-row" disabled>暂未解锁，敬请期待</button>'
    : `
    <button type="button" class="fi-item-row ${it.uid === activeMasterUid ? 'on' : ''}" data-uid="${it.uid}">
      <span class="fi-dot" style="background:${it.color || '#b89f86'};"></span>
      <span class="fi-rn">${it.code} · ${it.name}</span>
      <span class="fi-rp">¥${it.price}</span>
    </button>
  `).join('')
}

let prevT = null
function loop(now) {
  if (!isOpen || contextLost) return
  rafId = requestAnimationFrame(loop)
  if (prevT === null) prevT = now
  const dt = Math.max(0.001, Math.min(0.05, (now - prevT) / 1000))
  prevT = now
  if (pivot) {
    if (autoSpin) yaw += dt * (jadeActive ? 0.145 : 0.24)
    const settle=(v,to)=>Math.abs(to-v)<.00001?to:v+(to-v)*Math.min(1,dt*8)
    pivot.rotation.y=settle(pivot.rotation.y,yaw)
    pivot.rotation.x=settle(pivot.rotation.x,pitch)
    pivot.position.x=settle(pivot.position.x,targetX)
  }
  const zoom=(jadeActive||jewelViews||exhibitIndex>=0)?Math.min(1,camera.aspect):1
  if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix()}
  camera.position.set(0, targetY + 0.02, dist)
  camera.lookAt(0, targetY, 0)
  lightLab?.tick(dt)
  renderer.render(scene, camera)
}

let lastLockAt = 0
async function openSingleInspect(explicitTarget = null) {
  const tgt = explicitTarget || cachedNearTarget || window.__fleurStudioAPI?.getNearbyRackInspectTarget?.()
  if (!tgt || tgt.locked) return
  isMasterMode = false
  overlay.classList.remove('master')
  overlay.classList.add('open')
  document.getElementById('fiTopBanner').textContent = 'FLEUR · 货架单品 360° 工艺检视台（拖动旋转 · 滚轮放大）'
  document.querySelectorAll('#fiViewDock button[data-cam]').forEach(b => b.classList.toggle('on', b.dataset.cam === 'full'))
  isOpen = true; prevT = null
  await initStage()
  requestAnimationFrame(fitStudio)
  mountTarget(tgt)
  rafId = requestAnimationFrame(loop)
}

window.__fleurInspectItem = async (rawItem) => {
  const entry = window.__fleurStudioAPI?.buildInspectEntry?.(rawItem)
  if (entry) openSingleInspect(entry)
}

const collections=[
  ['传家之玉',[8,14,15]], ['项链',[1,2,3]], ['耳饰',[4,5,6]],
  ['戒指与链饰',[9,7,11]], ['胸针与发饰',[10,12,13]], ['袖扣与腕表',[16,17,18]]
]
function chooseJewel(index){
  exhibitIndex=index
  const item=exhibits[index]
  document.getElementById('fiTopBanner').textContent='外婆的传家珍宝 · '+(index+1)+' / '+exhibits.length+' · 拖动旋转'
  for(const b of exhibitList.querySelectorAll('button'))b.setAttribute('aria-pressed',String(+b.dataset.jewel===index))
  exhibitList.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest'})
  mountTarget(item)
}
exhibitList.addEventListener('click',e=>{
  const button=e.target.closest('button[data-jewel]')
  if(button)chooseJewel(+button.dataset.jewel)
})
window.inspectHeirloom=async(targetCode=null)=>{
  if(isOpen)return
  const items=window.__fleurStudioAPI?.getAllCatalogItems?.()||[]
  exhibits=[]
  exhibitList.replaceChildren()
  for(const [title,ids] of collections){
    const h=document.createElement('h4')
    h.textContent=title
    exhibitList.append(h)
    for(const id of ids){
      const item=items.find(x=>x.code==='JWL'+String(id).padStart(2,'0'))
      if(!item)continue
      const button=document.createElement('button')
      button.type='button'
      button.dataset.jewel=exhibits.length
      button.innerHTML='<span>'+item.code.slice(-2)+'</span>'
      button.append(item.name)
      exhibitList.append(button)
      exhibits.push({...item,exhibit:true,heirloom:id===8,fixtureHint:id===8?'乌木描金镯座':''})
    }
  }
  if(!exhibits.length)return
  isOpen=true; isMasterMode=false; prevT=null
  overlay.classList.add('open','exhibit')
  exhibitList.hidden=false
  exhibitList.inert=true
  await initStage()
  exhibitList.inert=false
  if(!isOpen||!overlay.classList.contains('exhibit'))return
  exhibitList.scrollTop=0
  autoSpin=true
  const spin=document.getElementById('fiSpinBtn')
  spin.classList.add('on')
  spin.textContent='缓转: 开'
  const wanted=typeof targetCode==='string'&&targetCode?exhibits.findIndex(x=>x.code===targetCode):0
  chooseJewel(wanted>=0?wanted:0)
  fitStudio()
  rafId=requestAnimationFrame(loop)
}

async function openMasterStation() {
  masterItems = window.__fleurStudioAPI?.getAllCatalogItems?.() || []
  if (!masterItems.length) return
  isMasterMode = true
  overlay.classList.add('master', 'open')
  document.getElementById('fiTopBanner').textContent = `FLEUR · 全店藏品汇总检视总台（共 ${masterItems.length} 款精模 · 拖动旋转 · 滚轮放大）`
  document.querySelectorAll('#fiViewDock button[data-cam]').forEach(b => b.classList.toggle('on', b.dataset.cam === 'full'))
  isOpen = true; prevT = null
  await initStage()
  requestAnimationFrame(fitStudio)
  const initItem = masterItems.find(x => !x.locked && x.uid === activeMasterUid) || masterItems.find(x=>!x.locked)
  activeMasterUid = initItem?.uid || ""
  renderMasterDrawer()
  if(initItem) mountTarget(initItem)
  else {
    releaseCurrent?.()
    releaseCurrent=null
    stageHolder.clear()
    document.getElementById('fiDetailCard').textContent='暂未解锁，敬请期待'
  }
  rafId = requestAnimationFrame(loop)
}

function closeInspect() {
  isOpen = false
  cancelAnimationFrame(rafId)
  if (releaseCurrent) { releaseCurrent(); releaseCurrent = null }
  stageHolder?.clear()
  renderer?.renderLists?.dispose?.()
  if (lowMemory && renderer) renderer.setSize(1, 1, false)
  overlay.classList.remove('open', 'master','exhibit')
  exhibitList.hidden=true
  exhibitIndex=-1
  exhibits=[]
  jadeActive=false
  jewelViews=null
}

// Responsive 100ms aim + proximity polling with 300ms lock hysteresis so clicking the button NEVER drops the target!
setInterval(() => {
  const focusEl = document.getElementById('focus')
  if (isOpen || document.querySelector('dialog[open]')) {
    triggerBtn.classList.remove('near')
    if (focusEl) focusEl.classList.remove('locked')
    return
  }
  const now = performance.now()
  const fresh = window.__fleurStudioAPI?.getNearbyRackInspectTarget?.() || null
  if (fresh) { cachedNearTarget = fresh; lastLockAt = now }
  else if (now - lastLockAt > 300) { cachedNearTarget = null }
  const tgt = cachedNearTarget
  if (focusEl) focusEl.classList.toggle('locked', !!tgt)
  if (tgt) {
    const pStr = tgt.price ? ` <span class="fi-btn-price">¥${tgt.price}</span>` : ''
    document.getElementById('fiBtnTxt').innerHTML = `检视 · ${tgt.name}${pStr} (V)`
    triggerBtn.classList.add('near')
  } else {
    triggerBtn.classList.remove('near')
  }
}, 100)

triggerBtn.addEventListener('click', () => openSingleInspect())
masterBtn.addEventListener('click', openMasterStation)
document.getElementById('fiCloseBtn').addEventListener('click', closeInspect)

document.getElementById('fiSearchInput').addEventListener('input', e => {
  masterQuery = e.target.value || ''
  renderMasterDrawer()
})
document.getElementById('fiDeptTabs').addEventListener('click', e => {
  const b = e.target.closest('button[data-dept]')
  if (!b) return
  masterDept = Number(b.dataset.dept)
  renderMasterDrawer()
})
document.getElementById('fiItemList').addEventListener('click', e => {
  const row = e.target.closest('button[data-uid]')
  if (!row) return
  const uid = row.dataset.uid
  const found = masterItems.find(x => x.uid === uid)
  if (!found || found.locked) return
  activeMasterUid = uid
  document.querySelectorAll('#fiItemList .fi-item-row').forEach(r => r.classList.toggle('on', r.dataset.uid === uid))
  mountTarget(found)
})

document.getElementById('fiViewDock').addEventListener('click', e => {
  const btn = e.target.closest('button')
  if (!btn) return
  if (btn.id === 'fiSpinBtn') {
    autoSpin = !autoSpin
    btn.textContent = autoSpin ? '缓转: 开' : '缓转: 关'
    btn.classList.toggle('on', autoSpin)
    return
  }
  const cam = btn.dataset.cam
  if (!cam) return
  document.querySelectorAll('#fiViewDock button[data-cam]').forEach(b => b.classList.toggle('on', b === btn))
  targetX=0
  if (cam === 'full') { yaw = 0.16; pitch = 0.05; dist = 1.4; targetY = 0.0 }
  else if (cam === 'collar') { autoSpin = false; yaw = 0.06; pitch = 0.10; dist = 0.52; targetY = 0.16 }
  else if (cam === 'fabric') { autoSpin = false; yaw = -0.18; pitch = 0.02; dist = 0.42; targetY = -0.04 }
  else if (cam === 'back') { autoSpin = false; yaw = Math.PI + 0.12; pitch = 0.06; dist = 1.4; targetY = 0.0 }
  if(jadeActive){
    if(cam==='collar'){targetY=.347;dist=.46;pitch=.08}
    if(cam==='fabric'){targetY=-.241;dist=.52;pitch=-.26}
  }
  if(jewelViews&&(cam==='collar'||cam==='fabric')){
    const [,x,y]=jewelViews[cam==='collar'?0:1]
    targetX=-x;targetY=y;yaw=.04;pitch=.045;dist=.55
  }
  const sp = document.getElementById('fiSpinBtn')
  sp.textContent = autoSpin ? '缓转: 开' : '缓转: 关'
  sp.classList.toggle('on', autoSpin)
})

window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && isOpen) { e.preventDefault(); closeInspect() }
  else if (!isOpen && !document.querySelector('dialog[open]') && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
    if (e.key === 'v' || e.key === 'V') {
      if (cachedNearTarget || window.__fleurStudioAPI?.getNearbyRackInspectTarget?.()) openSingleInspect()
    } else if (e.key === 'b' || e.key === 'B') {
      openMasterStation()
    }
  }
})
