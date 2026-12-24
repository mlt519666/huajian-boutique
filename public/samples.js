// High-Precision Blender 4.2.3 Sculpted Catalog Turntable & Single-Item Inspect Renderer
// Upgrades ALL 280 Store PC SKUs (核心6 / 女装80 / 男装72 / 童装60 / 饰包鞋50 / 珠宝18) to sculpted GLBs + Calibrated Parisian PBR!
import * as T from './three.module.min.js'
import { loadGLB, clonePropGLB } from './glb.js'

const GLB_VER = '15'
const CAT_KEYS = ['shirt', 'coat', 'dress', 'skirt', 'trousers', 'bag', 'shoe', 'accessories', 'jewelry']
const catGLBs = {}
let _pbrRef = null
let _preloadStarted = false
const _waiters = []

export function setCatalogPBR(pbrLib) {
  _pbrRef = pbrLib
}

export function preloadCatalogGLBs() {
  if (_preloadStarted) return
  _preloadStarted = true
  for (const k of CAT_KEYS) {
    loadGLB(new URL(`./models/cat_${k}.glb?v=${GLB_VER}`, import.meta.url).href)
      .then(g => {
        catGLBs[k] = g
        for (const fn of [..._waiters]) fn(k)
      })
      .catch(e => console.warn('Catalog GLB load fallback:', k, e))
  }
  for (const [k, file] of [['hero_hanger', 'hanger_walnut_brass.glb'], ['hero_blouse', 'garment_blouse_linen.glb']]) {
    loadGLB(new URL(`./models/${file}?v=${GLB_VER}`, import.meta.url).href)
      .then(g => {
        catGLBs[k] = g
        for (const fn of [..._waiters]) fn(k)
      })
      .catch(e => console.warn('Hero GLB load fallback:', k, e))
  }
}

export function onCatalogGLBReady(fn) {
  _waiters.push(fn)
  return () => {
    const idx = _waiters.indexOf(fn)
    if (idx >= 0) _waiters.splice(idx, 1)
  }
}

function derivePaletteColor(item) {
  const i = item?.id ?? 0
  const n = item?.name || ''
  if (/白衬衫|婚纱|月白/.test(n)) return '#efeae0'
  if (/牛仔/.test(n)) return item.dept === 2 ? '#597ea8' : /水洗/.test(n) ? '#7a98b8' : '#355070'
  if (i === 64 || /小黑裙|黑/.test(n)) return '#2c292b'
  return item?.color || '#b89f86'
}

export function describeItemCraft(item, spec = null) {
  const n = (item?.name || '') + ' ' + (spec?.name || '')
  const i = item?.id ?? 0
  if (i >= 262 || /项链|珍珠|钻戒|戒指|耳|手镯|手链|玉|表|胸针|发簪/.test(n)) {
    return {
      fabric: /玉|翡翠/.test(n) ? 'A货冰糯种翡翠 · 18K 拉丝金镶嵌' : /表/.test(n) ? '316L 镀18K金表壳 · 蓝宝石镜面 · 植鞣小牛皮表带' : '淡水强光珍珠 / 八心八箭切工锆钻 · 18K 香槟金',
      craft: '手工爪镶微雕工艺 · 哑光丝绒礼盒展示座 · 防氧化拉丝抛光',
      weaveKey: 'jewelry'
    }
  }
  if ((i >= 238 && i <= 249) || /包|托特|手提|斜挎|水桶|双肩/.test(n)) {
    return {
      fabric: /菱格|鳄鱼/.test(n) ? '压纹头层小牛皮 · 哑光羊皮内衬' : '法国荔枝纹头层小牛皮 · 手工油边',
      craft: '双针马鞍线手工缝制 · 定制拉丝黄铜旋锁与底座防磨钉',
      weaveKey: 'leather'
    }
  }
  if ((i >= 250 && i <= 261) || /鞋|靴|高跟|乐福|玛丽珍|板鞋/.test(n)) {
    return {
      fabric: /靴/.test(n) ? '柔韧胎牛皮鞋面 · 透气羊皮垫脚' : '意大利植鞣小牛皮 · 真皮大底',
      craft: '人体工学微弧楦型 · 手工滚边鞋口 · 拉丝黄铜马衔扣饰件',
      weaveKey: 'leather'
    }
  }
  if (/缎|丝|绸|礼服|雪纺|婚纱/.test(n)) {
    return {
      fabric: '100% 6A 级桑蚕丝重磅真丝缎（22 姆米）',
      craft: '法式来去缝暗线包边 · 低饱和珠光微哑光泽 · 自然垂坠斜裁',
      weaveKey: 'satin'
    }
  }
  if (/毛衣|针织|羊绒|马海毛|开衫/.test(n)) {
    return {
      fabric: '85% 内蒙山羊绒 + 15% 桑蚕丝混纺精梳纱线',
      craft: '12 针细密绞花针织 · 罗纹收口防变形 · 轻盈蓬松哑光手感',
      weaveKey: 'knit'
    }
  }
  if (/丝绒|天鹅绒|灯芯绒/.test(n)) {
    return {
      fabric: '高密真丝基底复古丝绒 · 顺毛绒面折射',
      craft: '立体省道收腰剪裁 · 暗扣门襟 · 柔焦复古丝光质感',
      weaveKey: 'velvet'
    }
  }
  if (/旗袍|汉服|汉裳|提花|织锦|国风|唐装|马面/.test(n)) {
    return {
      fabric: '定制植物暗纹真丝提花锦缎（高密提花织造）',
      craft: '传统手工一字盘扣 / 滚边镶嵌 · 垂坠自然褶皱剪裁',
      weaveKey: 'jacquard'
    }
  }
  if (/牛仔/.test(n)) {
    return {
      fabric: '12oz 日本赤耳全棉斜纹牛仔布 · 酵素柔洗',
      craft: '撞色双明线锁边 · 定制哑光复古黄铜铆钉与工字扣',
      weaveKey: 'twill'
    }
  }
  if (/风衣|大衣|西装|西裤|夹克|外套|裤/.test(n)) {
    return {
      fabric: '100% 澳洲精纺美利奴羊毛斜纹呢（防皱垂顺）',
      craft: '半毛衬立体驳领 · 天然牛角/拉丝黄铜双排扣 · 精准烫熨中缝',
      weaveKey: 'twill'
    }
  }
  return {
    fabric: '100% 法国诺曼底水洗长绒亚麻（60S 高支透气）',
    craft: '定制胡桃木弧形衣架 · 自然垂坠褶皱与手工奶油锁边滚边',
    weaveKey: 'linen'
  }
}

function makePatternCanvas(baseHex, item, spec = null) {
  const n = item?.name || ''
  const plaid = /格纹|华夫/.test(n) || spec?.pattern === 2
  const stripes = /条纹/.test(n) || spec?.pattern === 1
  const floral = /碎花|印花|织锦|星光|绣花|桃花/.test(n) || spec?.pattern === 3
  const quilt = /菱格|鳄鱼/.test(n)
  const motif = spec?.motif || ''
  if (!plaid && !stripes && !floral && !quilt && !motif) return null

  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')
  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, 512, 512)

  // Subtle organic woven micro-slub
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 ? 'rgba(255,250,240,0.035)' : 'rgba(28,18,12,0.038)'
    ctx.fillRect(0, y, 512, 1.5)
  }

  if (stripes || plaid) {
    const step = plaid ? 64 : 44
    for (let j = 0; j < 512; j += step) {
      ctx.fillStyle = plaid ? 'rgba(250,242,226,0.28)' : 'rgba(252,246,235,0.42)'
      if (plaid || /衬/.test(n)) ctx.fillRect(j, 0, plaid ? 10 : 7, 512)
      if (plaid || !/衬/.test(n)) ctx.fillRect(0, j, 512, plaid ? 10 : 9)
      if (plaid) {
        ctx.fillStyle = 'rgba(42,34,28,0.18)'
        ctx.fillRect(j + 20, 0, 4, 512)
        ctx.fillRect(0, j + 20, 512, 4)
      }
    }
  }
  if (quilt) {
    ctx.strokeStyle = 'rgba(34,24,18,0.28)'
    ctx.lineWidth = 3.5
    for (let a = -512; a < 1024; a += 56) {
      for (const v of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(a, 0); ctx.lineTo(a + 512 * v, 512); ctx.stroke()
      }
    }
  }
  if (floral && !motif) {
    for (let y = 38; y < 512; y += 72) {
      for (let x = (y % 144 === 38 ? 24 : 60); x < 512; x += 72) {
        ctx.fillStyle = 'rgba(252,245,232,0.72)'
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2
          ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 6.5, y + Math.sin(a) * 6.5, 4.5, 2.5, a, 0, Math.PI * 2); ctx.fill()
        }
        ctx.fillStyle = 'rgba(212,175,102,0.85)'
        ctx.beginPath(); ctx.arc(x, y, 2.8, 0, Math.PI * 2); ctx.fill()
      }
    }
  }
  if (motif && typeof window.drawPrint === 'function') {
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        ctx.save()
        ctx.translate(i * 256 + 24, j * 256 + 24)
        window.drawPrint(ctx, motif, 208)
        ctx.restore()
      }
    }
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

function buildCalibratedCatalogMat(item, baseHex, owned, spec = null) {
  const craft = describeItemCraft(item, spec)
  const pbr = _pbrRef
  const patTex = makePatternCanvas(baseHex, item, spec)
  if (patTex) owned.add(patTex)

  const col = new T.Color(patTex ? '#ffffff' : baseHex)
  const sheenTint = new T.Color(baseHex).lerp(new T.Color('#fff7ea'), 0.62)

  if (craft.weaveKey === 'leather') {
    const m = new T.MeshPhysicalMaterial({
      color: col,
      map: patTex || null,
      normalMap: pbr?.MAT?.calMaps?.leatherNorm || null,
      normalScale: new T.Vector2(0.88, 0.88),
      roughness: 0.36,
      metalness: 0.02,
      clearcoat: 0.28,
      clearcoatRoughness: 0.32,
      envMapIntensity: 0.84,
      side: T.DoubleSide
    })
    owned.add(m); return m
  }

  let normalMap = pbr?.FAB?.linenNorm || null
  let normalScale = 1.15, roughness = 0.78, sheen = 0.56, sheenRoughness = 0.62, clearcoat = 0.0
  if (craft.weaveKey === 'satin') {
    normalMap = pbr?.FAB?.FABRICS?.jacquard?.normalMap || pbr?.FAB?.linenNorm || null
    normalScale = 0.58; roughness = 0.32; sheen = 0.92; sheenRoughness = 0.24; clearcoat = 0.16
  } else if (craft.weaveKey === 'knit') {
    normalMap = pbr?.MAT?.calMaps?.knitNorm || null
    normalScale = 1.25; roughness = 0.86; sheen = 0.62; sheenRoughness = 0.74
  } else if (craft.weaveKey === 'velvet') {
    normalMap = pbr?.FAB?.FABRICS?.velvet?.normalMap || null
    normalScale = 0.85; roughness = 0.68; sheen = 1.0; sheenRoughness = 0.26
  } else if (craft.weaveKey === 'jacquard') {
    normalMap = pbr?.FAB?.FABRICS?.jacquard?.normalMap || null
    normalScale = 0.78; roughness = 0.46; sheen = 0.84; sheenRoughness = 0.32; clearcoat = 0.08
  } else if (craft.weaveKey === 'twill') {
    normalMap = pbr?.MAT?.calMaps?.twillNorm || null
    normalScale = 1.05; roughness = 0.74; sheen = 0.48; sheenRoughness = 0.58
  }

  const m = new T.MeshPhysicalMaterial({
    color: col,
    map: patTex || null,
    normalMap,
    normalScale: new T.Vector2(normalScale, normalScale),
    roughness,
    metalness: 0.0,
    sheen,
    sheenRoughness,
    sheenColor: sheenTint,
    clearcoat,
    clearcoatRoughness: 0.36,
    envMapIntensity: 0.66,
    side: T.DoubleSide
  })
  owned.add(m)
  return m
}

function classifySKU(item, key) {
  const i = item?.id ?? 0
  const n = item?.name || ''
  if ((i >= 250 && i <= 261) || /鞋|靴|高跟|乐福|玛丽珍|板鞋/.test(n)) {
    return { cat: 'shoe', isBoot: /靴/.test(n) }
  }
  if ((i >= 238 && i <= 249) || /包|托特|手提|斜挎|水桶|双肩/.test(n)) {
    return { cat: 'bag' }
  }
  if ((i >= 262 && i <= 279) || /项链|珍珠|钻戒|戒指|耳|手镯|手链|玉|表|胸针|发簪/.test(n)) {
    let sub = 'Var_Necklace'
    if (i === 279 || /表/.test(n)) sub = 'Var_Watch'
    else if (i === 270 || /戒/.test(n)) sub = 'Var_Ring'
    else if ([265, 266, 267, 277].includes(i) || /耳/.test(n)) sub = 'Var_Earrings'
    else if ([268, 269, 275, 276].includes(i) || /镯|手链|脚链|玉/.test(n)) sub = 'Var_Bracelet'
    return { cat: 'jewelry', sub, silver: [265, 268, 270, 279].includes(i) || /银|铂|钻/.test(n) }
  }
  if ((i >= 211 && i <= 237) || /帽|丝巾|围巾|领带|腰带|皮带|墨镜|眼镜|伞|扇/.test(n)) {
    let sub = 'Var_Hat'
    if ([217, 218, 219, 220, 224, 225, 232].includes(i) || /巾|领带|披肩|蝴蝶结/.test(n)) sub = 'Var_Scarf'
    else if ([221, 222, 223].includes(i) || /腰带|皮带|腰封/.test(n)) sub = 'Var_Belt'
    else if ([234, 235].includes(i) || /镜/.test(n)) sub = 'Var_Glasses'
    return { cat: 'accessories', sub }
  }
  if (['pants', 'jeans', 'cargo', 'shorts', 'boxers', 'overalls', 'jumpsuit'].includes(key) || (/裤/.test(n) && !/套装/.test(n))) {
    return { cat: 'trousers', isShort: /短裤|裙裤|平角|内裤/.test(n) }
  }
  if (key === 'skirt' || (/半裙|百褶|伞裙|马面|包臀|皮半|纱裙/.test(n) && !/连衣裙/.test(n))) {
    return { cat: 'skirt' }
  }
  if (['dress', 'qipao', 'gown', 'hoodDress', 'hanfu'].includes(key) || /连衣裙|长裙|礼服|婚纱|旗袍|汉服|汉裳|茶歇裙|小黑裙/.test(n)) {
    return { cat: 'dress', sleeveless: /吊带|抹胸|礼服|婚纱/.test(n) }
  }
  if (['coat', 'suit'].includes(key) || /风衣|大衣|西装|夹克|外套|羽绒|冲锋|小香风|开衫|棒球|唐装|中山|派克|棉衣/.test(n)) {
    return { cat: 'coat' }
  }
  return {
    cat: 'shirt',
    isShort: /短袖|短衫|T恤|Polo|POLO|吊带|背心|童T|短款/.test(n) || i === 0,
    hasCollar: /衬|Polo|POLO|夹克|学院|睡衣/.test(n)
  }
}

export function sampleModel(parent, item, key, spec = null) {
  preloadCatalogGLBs()
  const owned = new Set()
  const root = new T.Group()
  parent.add(root)
  let disposed = false
  let unsub = null

  function mountSculpted() {
    if (disposed) return false
    const cls = classifySKU(item, key)
    const tpl = catGLBs[cls.cat]
    if (!tpl) return false

    root.clear()
    const baseHex = derivePaletteColor(item)
    const trimHex = '#' + new T.Color(baseHex).lerp(new T.Color('#f4ede0'), 0.55).getHexString()
    const fabMat = buildCalibratedCatalogMat(item, baseHex, owned, spec)
    const trimMat = new T.MeshPhysicalMaterial({
      color: /白|衬/.test(item?.name || '') ? '#f6f1e6' : trimHex,
      normalMap: _pbrRef?.FAB?.linenNorm || null,
      normalScale: new T.Vector2(0.45, 0.45),
      roughness: 0.76, sheen: 0.42, sheenColor: new T.Color('#fff8ec'),
      side: T.DoubleSide, envMapIntensity: 0.44
    })
    owned.add(trimMat)

    const metalMat = new T.MeshStandardMaterial({
      color: cls.silver ? '#dde2e8' : '#cfa85e',
      roughness: 0.20, metalness: 0.94, envMapIntensity: 1.48
    })
    owned.add(metalMat)

    const gemMat = new T.MeshPhysicalMaterial({
      color: cls.silver ? '#d9f0fb' : baseHex,
      roughness: 0.08, metalness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.05,
      envMapIntensity: 1.55
    })
    owned.add(gemMat)

    const pearlMat = new T.MeshPhysicalMaterial({
      color: '#f8f4ea', roughness: 0.16, metalness: 0.10,
      clearcoat: 0.85, clearcoatRoughness: 0.12, sheen: 0.5, sheenColor: new T.Color('#fff5df'),
      envMapIntensity: 1.15
    })
    owned.add(pearlMat)

    const velvetStandMat = new T.MeshPhysicalMaterial({
      color: '#282421', roughness: 0.90, sheen: 0.55, sheenRoughness: 0.5,
      sheenColor: new T.Color('#6b5e54'), envMapIntensity: 0.32
    })
    owned.add(velvetStandMat)

    const m = clonePropGLB(tpl)

    // Toggle variant sub-groups cleanly per SKU!
    if (cls.cat === 'shirt') {
      m.traverse(o => {
        if (o.name === 'Sleeve_Long') o.visible = !cls.isShort
        else if (o.name === 'Sleeve_Short') o.visible = cls.isShort
        else if (o.name === 'Cuff_Trim') o.visible = !cls.isShort
        else if (o.name === 'Collar_Shirt') o.visible = cls.hasCollar
      })
    } else if (cls.cat === 'trousers') {
      m.traverse(o => {
        if (o.name === 'Trousers_LowerLegs') o.visible = !cls.isShort
      })
    } else if (cls.cat === 'dress') {
      m.traverse(o => {
        if (o.name === 'Sleeve_Flutter') o.visible = !cls.sleeveless
      })
    } else if (cls.cat === 'shoe') {
      m.traverse(o => {
        if (o.name === 'Shoe_BootShaft') o.visible = !!cls.isBoot
      })
    } else if (cls.cat === 'accessories' || cls.cat === 'jewelry') {
      for (const ch of [...m.children]) {
        if (ch.name.startsWith('Var_') && ch.name !== cls.sub) ch.removeFromParent()
      }
    }

    const darkRibbonMat = new T.MeshPhysicalMaterial({
      color: '#32261e', roughness: 0.62, sheen: 0.55, sheenColor: new T.Color('#8a725e'),
      envMapIntensity: 0.44, side: T.DoubleSide
    })
    owned.add(darkRibbonMat)

    // Apply calibrated Parisian PBR materials to every mesh in the sculpted GLB!
    m.traverse(o => {
      if (!o.isMesh || !o.visible) return
      const nm = (o.name + ' ' + (o.material?.name || '')).toLowerCase()
      if (nm.includes('hat_ribbon')) {
        o.material = darkRibbonMat
      } else if (nm.includes('hanger') || nm.includes('walnut')) {
        o.material = _pbrRef?.MAT?.walnut || trimMat
      } else if (nm.includes('brass') || nm.includes('hardware') || nm.includes('gold') || nm.includes('buckle') || nm.includes('frame') || nm.includes('bandgold') || nm.includes('casegold')) {
        o.material = metalMat
      } else if (nm.includes('velvet')) {
        o.material = velvetStandMat
      } else if (nm.includes('pearl') || nm.includes('dial')) {
        o.material = pearlMat
      } else if (nm.includes('gem') || nm.includes('solitaire') || nm.includes('bracelet_body')) {
        o.material = gemMat
      } else if (nm.includes('sole') || nm.includes('outsole') || nm.includes('strap')) {
        o.material = _pbrRef?.MAT_EXTRA?.darkLeather || trimMat
      } else if (nm.includes('insole')) {
        o.material = _pbrRef?.MAT?.creamCloth || trimMat
      } else if (nm.includes('lens') || nm.includes('glass')) {
        const gm = new T.MeshPhysicalMaterial({ color: '#1b2024', roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.78, clearcoat: 1.0, envMapIntensity: 1.4 })
        owned.add(gm); o.material = gm
      } else if (nm.includes('trim') || nm.includes('collar') || nm.includes('cuff') || nm.includes('waistband') || nm.includes('lapel') || nm.includes('sash') || nm.includes('ribbon') || nm.includes('straps')) {
        o.material = trimMat
      } else {
        o.material = fabMat
      }
    })

    // Normalize scale & center cleanly inside the turntable!
    m.updateWorldMatrix(true, true)
    const box = new T.Box3().setFromObject(m)
    const size = new T.Vector3(), center = new T.Vector3()
    box.getSize(size); box.getCenter(center)
    const scale = Math.min(2.22 / Math.max(0.05, size.y), 2.38 / Math.max(0.05, size.x), 2.25 / Math.max(0.05, size.z))
    m.scale.setScalar(scale)
    m.position.set(-center.x * scale, -center.y * scale + 1.24, -center.z * scale)
    root.add(m)
    return true
  }

  if (!mountSculpted()) {
    unsub = onCatalogGLBReady(() => {
      if (mountSculpted() && unsub) { unsub(); unsub = null }
    })
  }

  return () => {
    disposed = true
    if (unsub) { unsub(); unsub = null }
    root.removeFromParent()
    for (const o of owned) o.dispose?.()
  }
}
