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
#fleurInspectOverlay.open { display: block; }
#fleurInspectCanvas { position: absolute; inset: 0; width: 100%; height: 100%; cursor: grab; }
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
  cv.addEventListener('pointerup', () => { drag = false })
  cv.addEventListener('wheel', e => { dist = T.MathUtils.clamp(dist * (1 + e.deltaY * 0.0007), 0.36, 2.2) }, { passive: true })
  window.addEventListener('resize', fitStudio)
  const observer=new ResizeObserver(fitStudio)
  overlay.querySelectorAll('.fi-master-drawer,.fi-card,.fcb-drawer,.fcb-card').forEach(el=>observer.observe(el))
}

function renderDetailCard(tgt) {
  const card = document.getElementById('fiDetailCard')
  const catItem = tgt.catalogItem || { id: tgt.sku >= 0 ? tgt.sku : 0, name: tgt.name, color: tgt.color || '#b89f86' }
  const jewelry = catItem.dept === 4
  const views = jewelry ? ['整体造型','链身细节','镶嵌特写','背面结构'] : ['全身轮廓','领口 / 五金细节','面料织纹特写','背面剪裁']
  document.querySelectorAll('#fiViewDock button[data-cam]').forEach((button,i)=>{ button.textContent=views[i] })
  const craft = describeItemCraft(catItem, tgt.spec)
  const code = tgt.code || (tgt.sku >= 0 && tgt.sku < 6 ? `F0${tgt.sku + 1}` : tgt.sku >= 6 ? `AT-${tgt.sku}` : 'ATELIER')
  const priceText = tgt.heirloom ? '家藏' : tgt.price ? `¥ ${tgt.price}` : '精品陈列展品'
  const stockText = tgt.heirloom ? '非卖品' : tgt.sku >= 0 ? `在架 ${tgt.onShelf ?? 0} 件 · 总库存 ${tgt.stock ?? 0} 件` : '货架精选陈列单品'
  const tags = tgt.tags && tgt.tags.length ? tgt.tags : ['巴黎左岸静奢', '实品精模', '360° 工艺检视']
  const colorHex = tgt.color || catItem.color || '#b89f86'

  card.innerHTML = `
    <div class="fi-kicker">
      <span>FLEUR · SAINT-GERMAIN</span>
      <span>${code}</span>
    </div>
    <h3 class="fi-item-name">${tgt.name || '精品单品'}</h3>
    <div class="fi-price-row">
      <span class="fi-price-main">${priceText}</span>
      <span class="fi-stock-meta">${stockText}</span>
    </div>
    <div class="fi-tags">${tags.map(t => `<span class="fi-tag">${t}</span>`).join('')}</div>
    <div class="fi-sec">
      <div class="fi-sec-title">${jewelry ? '金属与宝石 MATERIAL' : '面料与材质 FABRIC'}</div>
      <p class="fi-sec-body">${craft.fabric}</p>
      <div class="fi-swatch-row" ${jewelry ? 'style="display:none"' : ''}>
        <span class="fi-swatch-dot" style="background:${colorHex};"></span>
        <span>低饱和主色 ${colorHex.toUpperCase()}${tgt.spec?.motif ? ' · 含原创手绘印花' : ''}</span>
      </div>
    </div>
    <div class="fi-sec">
      <div class="fi-sec-title">${jewelry ? '镶嵌与抛光' : '剪裁与细节工艺'} CRAFTSMANSHIP</div>
      <p class="fi-sec-body">${craft.craft}</p>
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

function mountTarget(tgt) {
  if (releaseCurrent) { releaseCurrent(); releaseCurrent = null }
  stageHolder.clear()

  // Center cleanly between left drawer (in master mode) and right detail card!
  targetX = 0
  targetY = 0.0
  yaw = 0.16; pitch = 0.05; dist = 1.4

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
    if (autoSpin) yaw += dt * 0.24
    pivot.rotation.y += (yaw - pivot.rotation.y) * Math.min(1, dt * 8)
    pivot.rotation.x += (pitch - pivot.rotation.x) * Math.min(1, dt * 8)
    pivot.position.x += (targetX - pivot.position.x) * Math.min(1, dt * 8)
  }
  camera.position.set(0, targetY + 0.02, dist)
  camera.lookAt(0, targetY, 0)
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

window.inspectHeirloom = () => {
  const jewel = window.__fleurStudioAPI?.getAllCatalogItems?.().find(item => item.dept === 5)
  if (jewel) {
    // Preview a copy only. The catalogue and shop permissions stay unchanged.
    const preview = openSingleInspect({...jewel,locked:false,heirloom:true,fixtureHint:'绒面颈架'})
    document.getElementById('fiTopBanner').textContent = '外婆的传家珍宝 · 仅供鉴赏 · 拖动旋转'
    return preview
  }
  return openMasterStation()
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
  overlay.classList.remove('open', 'master')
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
  if (cam === 'full') { yaw = 0.16; pitch = 0.05; dist = 1.4; targetY = 0.0 }
  else if (cam === 'collar') { autoSpin = false; yaw = 0.06; pitch = 0.10; dist = 0.52; targetY = 0.16 }
  else if (cam === 'fabric') { autoSpin = false; yaw = -0.18; pitch = 0.02; dist = 0.42; targetY = -0.04 }
  else if (cam === 'back') { autoSpin = false; yaw = Math.PI + 0.12; pitch = 0.06; dist = 1.4; targetY = 0.0 }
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
