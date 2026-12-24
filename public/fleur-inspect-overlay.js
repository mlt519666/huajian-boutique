// FLEUR · Proximity-Triggered Single-Item 360° Atelier Inspect Studio
// ONLY appears when standing next to a stocked rack/fixture (<= 2.35m) or holding an item!
// Inspects ONLY THAT ONE SINGLE ITEM with real sculpted Blender PBR, Price, Fabric, Tags & Macro Detail Presets!
import * as T from './three.module.min.js'
import { initParisianPBR, loadGLB, applyCalibratedPropPBR } from './glb.js'
import { sampleModel, preloadCatalogGLBs, setCatalogPBR, describeItemCraft } from './samples.js'
import { makeCanvas } from './materials-pbr.js'

const styleEl = document.createElement('style')
styleEl.textContent = `
#fleurInspectBtn {
  position: fixed; left: 22px; bottom: 26px; z-index: 6;
  display: none; align-items: center; gap: 8px;
  padding: 9px 16px; border-radius: 999px; cursor: pointer;
  background: rgba(244, 239, 230, 0.94); color: #2b2520;
  border: 1px solid rgba(186, 154, 100, 0.72);
  box-shadow: 0 6px 20px rgba(28, 22, 16, 0.18);
  font: 600 13px/1 "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  backdrop-filter: blur(8px); transition: transform .15s ease, opacity .18s ease;
}
#fleurInspectBtn.near { display: inline-flex; }
#fleurInspectBtn:hover { transform: translateY(-1px); background: #faf6ee; }
#fleurInspectBtn:active { transform: scale(0.97); }
#fleurInspectBtn .fi-btn-price { color: #8c6a35; font-family: "Cascadia Mono", "Consolas", monospace; }
body.editing #fleurInspectBtn, body.working #fleurInspectBtn { display: none !important; }
@media (max-width: 720px) { #fleurInspectBtn { left: 14px; bottom: 112px; padding: 7px 12px; font-size: 12px; } }

#fleurInspectOverlay {
  position: fixed; inset: 0; z-index: 60; display: none;
  background: radial-gradient(circle at 42% 48%, rgba(54, 47, 40, 0.78), rgba(28, 24, 20, 0.92));
  backdrop-filter: blur(14px);
}
#fleurInspectOverlay.open { display: block; }
#fleurInspectCanvas { position: absolute; inset: 0; width: 100%; height: 100%; cursor: grab; }
#fleurInspectCanvas:active { cursor: grabbing; }

.fi-topbar {
  position: absolute; top: 18px; left: 22px; right: 22px;
  display: flex; justify-content: space-between; align-items: center; gap: 10px; pointer-events: none;
}
.fi-topbar > * { pointer-events: auto; }
.fi-brand-pill {
  background: rgba(244, 239, 230, 0.93); color: #2b241e;
  border: 1px solid rgba(186, 154, 100, 0.65); border-radius: 999px;
  padding: 8px 18px; font: 600 12.5px/1.2 "Georgia", "PingFang SC", "Microsoft YaHei", sans-serif;
  letter-spacing: 0.04em; box-shadow: 0 6px 20px rgba(18, 14, 10, 0.22);
}
.fi-close {
  background: #2b241e; color: #f4eee2; border: 1px solid rgba(196, 162, 104, 0.65);
  border-radius: 999px; padding: 9px 18px; cursor: pointer; font-weight: 600; font-size: 13px;
}
.fi-close:hover { background: #3b3128; }

/* Right-side Editorial Boutique Hang-Tag Detail Card (Single Item Only!) */
.fi-card {
  position: absolute; right: 26px; top: 50%; transform: translateY(-50%);
  width: min(336px, calc(100vw - 36px)); max-height: calc(100vh - 150px); overflow-y: auto;
  background: rgba(245, 240, 231, 0.95); color: #2b241e;
  border: 1px solid rgba(188, 156, 104, 0.62); border-radius: 16px;
  padding: 20px 20px 18px; box-shadow: 0 18px 46px rgba(14, 10, 6, 0.34);
  font-family: "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
}
.fi-kicker {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 11px; letter-spacing: 0.14em; color: #8b7355; text-transform: uppercase; margin-bottom: 6px;
}
.fi-item-name {
  margin: 0 0 10px; font-size: 21px; font-weight: 700; color: #241e18;
  font-family: "Georgia", "Songti SC", "PingFang SC", serif;
}
.fi-price-row {
  display: flex; align-items: baseline; justify-content: space-between;
  padding: 10px 12px; border-radius: 10px; background: rgba(43, 36, 30, 0.05);
  border: 1px solid rgba(188, 156, 104, 0.32); margin-bottom: 12px;
}
.fi-price-main { font: 700 22px/1 "Georgia", "Cascadia Mono", serif; color: #7c5b28; }
.fi-stock-meta { font-size: 12px; color: #675a4b; }
.fi-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
.fi-tag {
  font-size: 11.5px; font-weight: 600; color: #463a2e;
  background: rgba(255, 252, 246, 0.85); border: 1px solid rgba(182, 154, 110, 0.45);
  border-radius: 6px; padding: 3px 8px;
}
.fi-sec { border-top: 1px solid rgba(43, 36, 30, 0.10); padding-top: 11px; margin-top: 11px; }
.fi-sec-title { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; color: #826b4f; margin-bottom: 5px; }
.fi-sec-body { font-size: 12.5px; line-height: 1.55; color: #362e26; margin: 0; }
.fi-swatch-row { display: flex; align-items: center; gap: 8px; margin-top: 6px; font-size: 12px; color: #5b4e40; }
.fi-swatch-dot { width: 15px; height: 15px; border-radius: 50%; border: 1.5px solid rgba(43, 36, 30, 0.25); }

/* Bottom slim camera-angle & detail macro dock ONLY for this single item (NO other items!) */
.fi-view-dock {
  position: absolute; bottom: 20px; left: 50%; transform: translateX(-50%);
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center; justify-content: center;
  background: rgba(244, 239, 230, 0.94); border: 1px solid rgba(188, 156, 104, 0.65);
  border-radius: 999px; padding: 6px 10px; box-shadow: 0 10px 28px rgba(14, 10, 6, 0.28);
  max-width: 94vw;
}
.fi-view-dock button {
  border: 1px solid rgba(45, 38, 30, 0.14); background: #fbf8f2; color: #362e26;
  border-radius: 999px; padding: 6px 13px; font-size: 12px; font-weight: 600; cursor: pointer;
}
.fi-view-dock button.on { background: #2b241e; color: #f6f0e4; border-color: #2b241e; }
.fi-sep { width: 1px; height: 18px; background: rgba(45, 38, 30, 0.16); margin: 0 2px; }

@media (max-width: 860px) {
  .fi-card { top: auto; bottom: 72px; right: 12px; left: 12px; width: auto; transform: none; max-height: 36vh; padding: 14px; }
}
`
document.head.appendChild(styleEl)

const triggerBtn = document.createElement('button')
triggerBtn.id = 'fleurInspectBtn'
triggerBtn.type = 'button'
triggerBtn.innerHTML = '<span>🔍</span><span id="fiBtnTxt">近景检视</span>'
document.body.appendChild(triggerBtn)

const overlay = document.createElement('div')
overlay.id = 'fleurInspectOverlay'
overlay.innerHTML = `
  <canvas id="fleurInspectCanvas"></canvas>
  <div class="fi-topbar">
    <div class="fi-brand-pill">FLEUR · 单品 360° 工艺与面料检视台（拖动旋转 · 滚轮放大）</div>
    <button class="fi-close" id="fiCloseBtn" type="button">返回货架 (ESC)</button>
  </div>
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

let initialized = false, isOpen = false, rafId = 0
let renderer, scene, camera, pbr, pivot, stageHolder
let releaseCurrent = null, heroHanger = null, heroBlouse = null
let yaw = 0.16, pitch = 0.05, dist = 1.08, targetY = 0.0, targetX = 0.0
let autoSpin = true, cachedNearTarget = null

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

async function initStage() {
  if (initialized) return
  initialized = true
  const cv = document.getElementById('fleurInspectCanvas')
  renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.85))
  renderer.setSize(window.innerWidth, window.innerHeight, false)
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.90
  pbr = initParisianPBR(renderer)
  setCatalogPBR(pbr)
  preloadCatalogGLBs()

  scene = new T.Scene()
  scene.environment = pbr.envTex
  scene.environmentIntensity = 0.66
  camera = new T.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.02, 24)

  scene.add(new T.HemisphereLight(0xfcf4e6, 0x8f7e6a, 0.72))
  const key = new T.DirectionalLight(0xffeed6, 1.78)
  key.position.set(-2.4, 2.6, 2.6); scene.add(key)
  const rim = new T.DirectionalLight(0xffe1b8, 0.85)
  rim.position.set(2.4, 1.4, -2.2); scene.add(rim)
  const fill = new T.DirectionalLight(0xe2ebf5, 0.34)
  fill.position.set(2.0, -0.4, 2.0); scene.add(fill)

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
  cv.addEventListener('wheel', e => { dist = T.MathUtils.clamp(dist * (1 + e.deltaY * 0.0007), 0.38, 2.2) }, { passive: true })
  window.addEventListener('resize', () => {
    if (!renderer) return
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(window.innerWidth, window.innerHeight, false)
  })
}

function renderDetailCard(tgt) {
  const card = document.getElementById('fiDetailCard')
  const catItem = tgt.catalogItem || { id: tgt.sku >= 0 ? tgt.sku : 0, name: tgt.name, color: tgt.color || '#b89f86' }
  const craft = describeItemCraft(catItem, tgt.spec)
  const code = tgt.code || (tgt.sku >= 0 && tgt.sku < 6 ? `F0${tgt.sku + 1}` : tgt.sku >= 6 ? `AT-${tgt.sku}` : 'ATELIER')
  const priceText = tgt.price ? `¥ ${tgt.price}` : '精品陈列展品'
  const stockText = tgt.sku >= 0 ? `在架 ${tgt.onShelf ?? 0} 件 · 总库存 ${tgt.stock ?? 0} 件` : '货架精选陈列单品'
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
      <div class="fi-sec-title">面料与材质 FABRIC</div>
      <p class="fi-sec-body">${craft.fabric}</p>
      <div class="fi-swatch-row">
        <span class="fi-swatch-dot" style="background:${colorHex};"></span>
        <span>低饱和主色 ${colorHex.toUpperCase()}${tgt.spec?.motif ? ' · 含原创手绘印花' : ''}</span>
      </div>
    </div>
    <div class="fi-sec">
      <div class="fi-sec-title">剪裁与细节工艺 CRAFTSMANSHIP</div>
      <p class="fi-sec-body">${craft.craft}</p>
    </div>
    <div class="fi-sec">
      <div class="fi-sec-title">陈列与护理标签 CARE & DISPLAY</div>
      <p class="fi-sec-body">${tgt.fixtureHint ? `推荐陈列：${tgt.fixtureHint} · ` : ''}建议冷水手洗或专业干洗，低温蒸汽熨烫保持垂坠褶皱。</p>
    </div>
  `
}

function mountSingleTarget(tgt) {
  if (releaseCurrent) { releaseCurrent(); releaseCurrent = null }
  stageHolder.clear()

  // Offset slightly left on desktop so the right-side detail card never obscures the garment!
  const desktopShift = window.innerWidth > 860 ? -0.15 : 0.0
  targetX = desktopShift
  targetY = 0.0
  yaw = 0.16; pitch = 0.05; dist = 1.08

  if (tgt.mode === 'sku' && tgt.sku >= 0) {
    const isClassicBlouse = (tgt.kind === 0 && heroHanger && heroBlouse)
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
      const catItem = tgt.catalogItem || { id: tgt.sku, name: tgt.name, color: tgt.color || '#b89f86', dept: 0 }
      releaseCurrent = sampleModel(catWrap, catItem, tgt.shape || ['tee', 'skirt', 'qipao', 'gown', 'coat', 'hanfu'][tgt.kind ?? 0], tgt.spec)
      // sampleModel centers around y=1.24 with height ~2.2; normalize cleanly into inspect stage!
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

let prevT = null
function loop(now) {
  if (!isOpen) return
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

async function openInspect() {
  const api = window.__fleurStudioAPI
  const tgt = api?.getNearbyRackInspectTarget?.() || cachedNearTarget
  if (!tgt) return
  overlay.classList.add('open')
  isOpen = true
  prevT = null
  document.querySelectorAll('#fiViewDock button[data-cam]').forEach(b => b.classList.toggle('on', b.dataset.cam === 'full'))
  await initStage()
  mountSingleTarget(tgt)
  rafId = requestAnimationFrame(loop)
}

function closeInspect() {
  isOpen = false
  cancelAnimationFrame(rafId)
  overlay.classList.remove('open')
}

// Responsive 100ms aim + proximity polling: highlights enlarged crosshair when locked onto an item!
setInterval(() => {
  const focusEl = document.getElementById('focus')
  if (isOpen || document.querySelector('dialog[open]')) {
    triggerBtn.classList.remove('near')
    if (focusEl) focusEl.classList.remove('locked')
    return
  }
  const tgt = window.__fleurStudioAPI?.getNearbyRackInspectTarget?.() || null
  cachedNearTarget = tgt
  if (focusEl) focusEl.classList.toggle('locked', !!tgt)
  if (tgt) {
    const pStr = tgt.price ? ` <span class="fi-btn-price">¥${tgt.price}</span>` : ''
    document.getElementById('fiBtnTxt').innerHTML = `检视 · ${tgt.name}${pStr} (V)`
    triggerBtn.classList.add('near')
  } else {
    triggerBtn.classList.remove('near')
  }
}, 100)

triggerBtn.addEventListener('click', openInspect)
document.getElementById('fiCloseBtn').addEventListener('click', closeInspect)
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
  if (cam === 'full') { yaw = 0.16; pitch = 0.05; dist = 1.08; targetY = 0.0 }
  else if (cam === 'collar') { autoSpin = false; yaw = 0.06; pitch = 0.10; dist = 0.54; targetY = 0.16 }
  else if (cam === 'fabric') { autoSpin = false; yaw = -0.18; pitch = 0.02; dist = 0.44; targetY = -0.05 }
  else if (cam === 'back') { autoSpin = false; yaw = Math.PI + 0.12; pitch = 0.06; dist = 1.04; targetY = 0.0 }
  const sp = document.getElementById('fiSpinBtn')
  sp.textContent = autoSpin ? '缓转: 开' : '缓转: 关'
  sp.classList.toggle('on', autoSpin)
})

window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && isOpen) { e.preventDefault(); closeInspect() }
  else if ((e.key === 'v' || e.key === 'V') && !isOpen && !document.querySelector('dialog[open]') && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
    if (cachedNearTarget || window.__fleurStudioAPI?.getNearbyRackInspectTarget?.()) openInspect()
  }
})
