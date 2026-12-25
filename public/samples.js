// High-Precision Blender 4.2.3 Sculpted Catalog Turntable & Single-Item Inspect Renderer
// 54 Distinct Real-Life Sculpted Silhouettes + 11 Tactile Physical Fabric PBR Shaders (Bag-Level Micro-Relief Precision!)
import * as T from './three.module.min.js'
import { loadGLB, clonePropGLB } from './glb.js'

const GLB_VER = '26'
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
  if (i === 64 || /小黑裙|黑/.test(n)) return '#262426'
  if (/漆皮/.test(n)) return '#4d1b24'
  return item?.color || '#b89f86'
}

export function describeItemCraft(item, spec = null) {
  const n = (item?.name || '') + ' ' + (spec?.name || '')
  const i = item?.id ?? 0
  if (i >= 262 || (i < 0 && !/衬衫|针织|发箍|半裙/.test(n) && /项链|珍珠|钻戒|戒指|耳钉|耳环|耳坠|手镯|手链|脚链|玉佩|平安扣|腕表|胸针|领针|发簪|发钗|步摇|袖扣/.test(n))) {
    return {
      fabric: /玉|翡翠/.test(n) ? 'A货冰糯种翡翠 · 18K 拉丝金镶嵌' : /表/.test(n) ? '316L 镀18K金狗牙圈表壳 · 蓝宝石镜面 · 植鞣小牛皮表带' : /簪|钗|步摇/.test(n) ? '古法花丝点翠工艺 · 18K 镀金与淡水强光珍珠步摇' : '淡水强光珍珠 / 八心八箭切工锆钻 · 18K 香槟金',
      craft: '手工爪镶微雕工艺 · 哑光丝绒展示座 · 防氧化拉丝抛光',
      weaveKey: 'jewelry'
    }
  }
  if (/漆皮|鳄鱼纹/.test(n)) {
    return {
      fabric: '镜面漆光头层牛皮 / 立体鳄鱼压纹小牛皮（高折光涂层）',
      craft: '双针马鞍线手工油边 · 定制镜面拉丝黄铜扣具与微弧楦型',
      weaveKey: 'patent'
    }
  }
  if ((i >= 238 && i <= 249) || (i < 0 && !/包臀|半裙/.test(n) && /手提包|斜挎包|托特包|双肩包|手拿包|钱包|腋下包|水桶包|链条包|帆布包|公文包|行李包|包袋/.test(n))) {
    if (/帆布/.test(n)) {
      return {
        fabric: '16oz 重磅加密棉麻帆布 · 植鞣小牛皮提手滚边',
        craft: '立体加固底托 · 双道加密车线 · 复古做旧黄铜铆钉',
        weaveKey: 'linen_cotton'
      }
    }
    return {
      fabric: /菱格/.test(n) ? '法式 3D 饱满菱格纹小羊皮 · 哑光羊皮内衬' : '法国荔枝纹头层小牛皮 · 手工热烫油边',
      craft: '双针马鞍线手工缝制 · 定制拉丝黄铜旋锁、链条与底座防磨钉',
      weaveKey: 'leather'
    }
  }
  if ((i >= 250 && i <= 261) || /鞋|靴|高跟|乐福|玛丽珍|板鞋|芭蕾|凉鞋/.test(n)) {
    if (/运动鞋|跑动/.test(n)) {
      return {
        fabric: '透气立体飞织网面 + 磨砂翻毛牛皮拼接 · 轻量缓震 EVA 厚底',
        craft: '流线型多片拼接包头 · 舒适加厚鞋舌与交叉编织鞋带',
        weaveKey: 'nylon_down'
      }
    }
    if (/缎面|绣花|旗袍鞋/.test(n)) {
      return {
        fabric: '重磅真丝素缎鞋面 · 手工苏绣植物暗纹 · 透气羊皮垫脚',
        craft: '法式尖头微弧楦型 · 真丝包边鞋口与手工一字盘扣饰件',
        weaveKey: 'silk_satin'
      }
    }
    return {
      fabric: /靴/.test(n) ? '柔韧胎牛皮鞋面 · 锯齿防滑橡胶大底 · 羊皮内里' : '意大利植鞣头层小牛皮 · 真皮大底与手工擦色',
      craft: '人体工学微弧高拱楦型 · 手工滚边鞋口 · 拉丝黄铜马衔扣',
      weaveKey: 'leather'
    }
  }
  if (/机车|皮夹克|皮衣|皮半|皮带|腰带|腰封|手套/.test(n)) {
    return {
      fabric: '意大利进口水洗绵羊皮 / 头层荔枝纹小牛皮（柔韧肌理）',
      craft: '不对称斜门襟金属拉链 · 定制铆钉驳领与腰部金属针扣',
      weaveKey: 'leather'
    }
  }
  if (/羽绒|冲锋|棉衣|棉服|防晒/.test(n)) {
    return {
      fabric: '高密 20D 防泼水微格尼龙防钻绒面料 · 90% 白鹅绒填充',
      craft: '5 层饱满分格立体绗缝充绒 · 防风立领与顺滑拉丝金属拉链',
      weaveKey: 'nylon_down'
    }
  }
  if (/小香风|粗花呢|双面呢|呢绒|贝雷帽/.test(n)) {
    return {
      fabric: '法式多股金丝粗花呢（Bouclé 混纺精纺澳洲美利奴羊毛）',
      craft: '手工编织金线滚边 · 4 枚对称贴袋与定制雕塑鎏金纽扣',
      weaveKey: 'tweed'
    }
  }
  if (/云纱|婚纱|仙气纱|纱裙|雪纺|蛋糕裙|公主裙/.test(n)) {
    return {
      fabric: '多层法式高定欧根纱 / 轻盈 6A 桑蚕丝双乔雪纺（珠光微透）',
      craft: '多层立体捏褶大裙摆 · 细密卷边工艺与轻盈垂坠流光质感',
      weaveKey: 'tulle_chiffon'
    }
  }
  if (/缎|真丝|丝巾|领带|领结|睡衣|礼服/.test(n)) {
    return {
      fabric: '100% 6A 级桑蚕丝重磅素缎（22 姆米液态流动珠光）',
      craft: '法式来去缝暗线包边 · 斜裁自然垂坠 · 高光柔焦丝绸折光',
      weaveKey: 'silk_satin'
    }
  }
  if (/毛衣|针织|羊绒|马海毛|开衫|围巾|袜/.test(n)) {
    return {
      fabric: '85% 内蒙阿尔巴斯山羊绒 + 15% 桑蚕丝精梳粗针纱线',
      craft: '立体绞花凹凸针织肌理 · 高密罗纹收口防变形 · 暖绒哑光手感',
      weaveKey: 'knit'
    }
  }
  if (/丝绒|天鹅绒|灯芯绒|发箍|暖绒/.test(n)) {
    return {
      fabric: '高密真丝基底复古丝绒 · 顺毛绒面深邃吸光折射',
      craft: '立体省道收腰剪裁 · 边缘柔光绒晕 · 典雅复古丝绒质感',
      weaveKey: 'velvet'
    }
  }
  if (/旗袍|汉服|汉裳|提花|织锦|国风|唐装|马面|披风|盘扣|折扇/.test(n)) {
    return {
      fabric: '苏织定制云纹植物暗纹真丝提花织锦（经纬织金肌理）',
      craft: '交领右衽 / 传统手工一字盘扣 / 织金襕宽边镶嵌 · 垂坠礼制剪裁',
      weaveKey: 'jacquard'
    }
  }
  if (/牛仔/.test(n)) {
    return {
      fabric: '13oz 日本冈山赤耳全棉斜纹牛仔布 · 酵素复古水洗肌理',
      craft: '45° 立体斜纹织感 · 撞色双明线锁边 · 定制黄铜工字扣与铆钉',
      weaveKey: 'denim'
    }
  }
  if (/风衣|大衣|西装|西裤|马甲|校服/.test(n)) {
    return {
      fabric: '100% 澳洲 120S 精纺美利奴羊毛斜纹西装呢（挺括垂顺）',
      craft: '半毛衬立体垫肩驳领 · 天然牛角/拉丝黄铜扣 · 精准烫熨中缝',
      weaveKey: 'twill'
    }
  }
  return {
    fabric: '100% 法国诺曼底水洗长绒亚麻 / 320g 重磅新疆精梳纯棉',
    craft: '定制胡桃木弧形衣架 · 自然垂坠褶皱与高密锁边织感',
    weaveKey: 'linen_cotton'
  }
}

function makeFabricCanvas(baseHex, item, craft, spec = null) {
  const n = item?.name || ''
  const plaid = (!/鞋|靴|包|皮/.test(n) && /格纹|华夫|英伦/.test(n)) || spec?.pattern === 2
  const stripes = /条纹/.test(n) || spec?.pattern === 1
  const floral = /碎花|印花|绣花|桃花|折扇/.test(n) || spec?.pattern === 3
  const quilt = /菱格|鳄鱼/.test(n)
  const motif = spec?.motif || ''
  const wk = craft.weaveKey
  const needsSpecial = plaid || stripes || floral || quilt || motif || ['denim', 'tweed', 'jacquard', 'linen_cotton'].includes(wk)
  if (!needsSpecial) return null

  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')
  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, 512, 512)

  // Distinct physical yarn / weave visual texture per fabric type!
  if (wk === 'denim') {
    // Authentic indigo warp + raw white diagonal twill weft slub!
    for (let i = -512; i < 1024; i += 6) {
      ctx.strokeStyle = 'rgba(232,238,248,0.16)'
      ctx.lineWidth = 1.8
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 512, 512); ctx.stroke()
    }
    for (let y = 0; y < 512; y += 4) {
      ctx.fillStyle = y % 8 ? 'rgba(240,245,255,0.08)' : 'rgba(12,20,38,0.12)'
      ctx.fillRect(0, y, 512, 1.5)
    }
  } else if (wk === 'tweed') {
    // Iconic Chanel multi-strand bouclé yarn (ivory, warm champagne gold & deep base slubs!)
    for (let y = 0; y < 512; y += 10) {
      ctx.fillStyle = y % 20 === 0 ? 'rgba(252,246,232,0.28)' : 'rgba(220,185,112,0.16)'
      ctx.fillRect(0, y, 512, 3)
      ctx.fillStyle = 'rgba(28,22,18,0.14)'
      ctx.fillRect(0, y + 5, 512, 2)
    }
    for (let x = 0; x < 512; x += 10) {
      ctx.fillStyle = x % 20 === 0 ? 'rgba(255,250,240,0.24)' : 'rgba(218,178,104,0.14)'
      ctx.fillRect(x, 0, 3, 512)
      ctx.fillStyle = 'rgba(24,18,14,0.12)'
      ctx.fillRect(x + 5, 0, 2, 512)
    }
  } else if (wk === 'jacquard') {
    // Woven champagne-gold Chinese cloud & botanical silk damask pattern!
    ctx.strokeStyle = 'rgba(244,224,176,0.22)'
    ctx.lineWidth = 2.0
    for (let y = 32; y < 512; y += 64) {
      for (let x = 32; x < 512; x += 64) {
        const ox = (y / 64) % 2 ? 32 : 0
        ctx.beginPath()
        ctx.arc((x + ox) % 512, y, 18, 0, Math.PI * 1.3)
        ctx.stroke()
        ctx.beginPath()
        ctx.ellipse((x + ox) % 512, y, 8, 4, 0.5, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
  } else {
    // Organic cross-woven flax slub
    for (let i = 0; i < 512; i += 4) {
      ctx.fillStyle = i % 8 ? 'rgba(255,250,240,0.055)' : 'rgba(28,18,12,0.055)'
      ctx.fillRect(0, i, 512, 1.4)
      ctx.fillRect(i, 0, 1.4, 512)
    }
  }

  if (stripes || plaid) {
    const step = plaid ? 64 : 40
    for (let j = 0; j < 512; j += step) {
      ctx.fillStyle = plaid ? 'rgba(252,245,230,0.34)' : 'rgba(252,246,236,0.46)'
      if (plaid || /衬/.test(n)) ctx.fillRect(j, 0, plaid ? 10 : 7, 512)
      if (plaid || !/衬/.test(n)) ctx.fillRect(0, j, 512, plaid ? 10 : 9)
      if (plaid) {
        ctx.fillStyle = 'rgba(38,28,22,0.22)'
        ctx.fillRect(j + 20, 0, 4, 512)
        ctx.fillRect(0, j + 20, 512, 4)
      }
    }
  }
  if (quilt) {
    ctx.strokeStyle = 'rgba(24,16,12,0.32)'
    ctx.lineWidth = 3.5
    for (let a = -512; a < 1024; a += 56) {
      for (const v of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(a, 0); ctx.lineTo(a + 512 * v, 512); ctx.stroke()
      }
    }
  }
  if (floral && !motif) {
    for (let y = 36; y < 512; y += 68) {
      for (let x = (y % 136 === 36 ? 22 : 56); x < 512; x += 68) {
        ctx.fillStyle = 'rgba(255,248,236,0.76)'
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2
          ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 6.5, y + Math.sin(a) * 6.5, 4.6, 2.5, a, 0, Math.PI * 2); ctx.fill()
        }
        ctx.fillStyle = 'rgba(218,176,94,0.88)'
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
  const cm = pbr?.MAT?.calMaps
  const patTex = makeFabricCanvas(baseHex, item, craft, spec)
  if (patTex) owned.add(patTex)

  const col = new T.Color(patTex ? '#ffffff' : baseHex)
  const sheenTint = new T.Color(baseHex).lerp(new T.Color('#fff7ea'), 0.65)
  const wk = craft.weaveKey

  // 11 Physically Distinct Tactile Material Recipes — all tuned to bag-level micro-relief precision!
  let normalMap = pbr?.FAB?.linenNorm || null
  let normalScale = 1.35, roughness = 0.84, metalness = 0.0
  let sheen = 0.48, sheenRoughness = 0.64, clearcoat = 0.0, clearcoatRoughness = 0.30, envI = 0.72

  if (wk === 'patent') {
    normalMap = cm?.leatherNorm || null; normalScale = 1.25; roughness = 0.14; metalness = 0.04
    sheen = 0.0; clearcoat = 1.0; clearcoatRoughness = 0.06; envI = 1.35
  } else if (wk === 'leather') {
    normalMap = cm?.leatherNorm || null; normalScale = 1.45; roughness = 0.30; metalness = 0.02
    sheen = 0.0; clearcoat = 0.34; clearcoatRoughness = 0.24; envI = 0.98
  } else if (wk === 'silk_satin') {
    normalMap = cm?.satinNorm || pbr?.FAB?.FABRICS?.jacquard?.normalMap || null
    normalScale = 0.92; roughness = 0.22; metalness = 0.04
    sheen = 1.0; sheenRoughness = 0.18; clearcoat = 0.24; clearcoatRoughness = 0.22; envI = 1.08
  } else if (wk === 'velvet') {
    normalMap = pbr?.FAB?.FABRICS?.velvet?.normalMap || null
    normalScale = 1.15; roughness = 0.80; sheen = 1.0; sheenRoughness = 0.24; envI = 0.65
  } else if (wk === 'denim') {
    normalMap = cm?.denimNorm || cm?.twillNorm || null
    normalScale = 1.65; roughness = 0.86; sheen = 0.34; sheenRoughness = 0.72; envI = 0.56
  } else if (wk === 'knit') {
    normalMap = cm?.knitNorm || null
    normalScale = 1.85; roughness = 0.92; sheen = 0.72; sheenRoughness = 0.78; envI = 0.54
  } else if (wk === 'tweed') {
    normalMap = cm?.tweedNorm || cm?.knitNorm || null
    normalScale = 1.68; roughness = 0.86; sheen = 0.58; sheenRoughness = 0.65; clearcoat = 0.06; envI = 0.66
  } else if (wk === 'nylon_down') {
    normalMap = cm?.ripstopNorm || null
    normalScale = 1.05; roughness = 0.28; sheen = 0.45; sheenRoughness = 0.34; clearcoat = 0.36; clearcoatRoughness = 0.26; envI = 0.96
  } else if (wk === 'jacquard') {
    normalMap = pbr?.FAB?.FABRICS?.jacquard?.normalMap || null
    normalScale = 1.32; roughness = 0.38; metalness = 0.03
    sheen = 0.90; sheenRoughness = 0.28; clearcoat = 0.14; clearcoatRoughness = 0.32; envI = 0.88
  } else if (wk === 'tulle_chiffon') {
    normalMap = cm?.tulleNorm || null
    normalScale = 1.18; roughness = 0.42; sheen = 0.96; sheenRoughness = 0.20; clearcoat = 0.16; clearcoatRoughness = 0.28; envI = 0.92
  } else if (wk === 'twill') {
    normalMap = cm?.twillNorm || null
    normalScale = 1.42; roughness = 0.72; sheen = 0.52; sheenRoughness = 0.54; envI = 0.68
  }

  const m = new T.MeshPhysicalMaterial({
    color: col,
    map: patTex || null,
    normalMap,
    normalScale: new T.Vector2(normalScale, normalScale),
    roughness,
    metalness,
    sheen,
    sheenRoughness,
    sheenColor: sheenTint,
    clearcoat,
    clearcoatRoughness,
    envMapIntensity: envI,
    side: T.DoubleSide
  })
  owned.add(m)
  return m
}

export function classifySKU(item, key) {
  const i = item?.id ?? -1
  const name = item?.name || ''
  const sub = item?.sub || ''
  const n = (name + ' ' + sub).trim()

  // 1. Haute Joaillerie (7 distinct sculpted silhouettes: strictly id 262..279 or custom jewelry)
  if ((i >= 262 && i <= 279) || (i < 0 && !/衬衫|针织|发箍|半裙/.test(n) && /项链|锁骨链|珍珠|钻戒|戒指|耳钉|耳环|耳坠|手镯|手链|脚链|玉佩|平安扣|腕表|胸针|领针|发簪|发钗|步摇|袖扣/.test(n))) {
    let subVar = 'Var_Necklace'
    if (i === 279 || /表/.test(n)) subVar = 'Var_Watch'
    else if (i === 270 || /戒/.test(n)) subVar = 'Var_Ring'
    else if ([273, 274].includes(i) || /簪|钗|步摇/.test(n)) subVar = 'Var_Hairpin'
    else if ([271, 278].includes(i) || /胸针|领针/.test(n)) subVar = 'Var_Brooch'
    else if ([265, 266, 267, 277].includes(i) || /耳|袖扣/.test(n)) subVar = 'Var_Earrings'
    else if ([268, 269, 272, 275, 276].includes(i) || /镯|手链|脚链|玉/.test(n)) subVar = 'Var_Bracelet'
    return { cat: 'jewelry', sub: subVar, silver: [265, 268, 270, 277, 279].includes(i) || /银|铂|钻/.test(n) }
  }

  // 2. Sculpted Footwear Pairs (6 true anatomical hollow-last silhouettes: 250..261)
  if ((i >= 250 && i <= 261) || (i < 0 && /鞋|靴|高跟|乐福|玛丽珍|板鞋|芭蕾|凉鞋/.test(n))) {
    let subVar = 'Var_Loafer'
    if (/高跟|粗跟|旗袍鞋/.test(n)) subVar = 'Var_Heel'
    else if (/玛丽珍|芭蕾|绣花鞋/.test(n)) subVar = 'Var_MaryJane'
    else if (/靴/.test(n)) subVar = 'Var_Boot'
    else if (/运动鞋|跑动|板鞋/.test(n)) subVar = 'Var_Sneaker'
    else if (/凉鞋/.test(n)) subVar = 'Var_Sandal'
    return { cat: 'shoe', sub: subVar }
  }

  // 3. Luxury Leather Goods & Bags (6 distinct silhouettes: 238..249 — never match 包臀半裙!)
  if ((i >= 238 && i <= 249) || (i < 0 && !/包臀|半裙/.test(n) && /手提包|斜挎包|托特包|双肩包|手拿包|钱包|腋下包|水桶包|链条包|帆布包|公文包|行李包|包袋/.test(n))) {
    let subVar = 'Var_Kelly'
    if (/链条|菱格|斜挎|马鞍/.test(n)) subVar = 'Var_ChainFlap'
    else if (/托特|帆布/.test(n)) subVar = 'Var_Tote'
    else if (/双肩/.test(n)) subVar = 'Var_Backpack'
    else if (/水桶/.test(n)) subVar = 'Var_Bucket'
    else if (/手拿|钱包|法棍|腋下/.test(n)) subVar = 'Var_Clutch'
    return { cat: 'bag', sub: subVar }
  }

  // 4. Accessories (13 distinct silhouettes: 211..237 — socks/gloves/headbands/umbrellas/bowties/hats/scarves/ties/belts/glasses/fans!)
  if ((i >= 211 && i <= 237) || (!/卫衣|浴袍|外套|羽绒|夹克|风衣|大衣/.test(n) && /袜子|短袜|长筒袜|手套|发箍|发夹|抓夹|防晒伞|雨伞|领结|领带|棒球帽|渔夫帽|贝雷帽|草帽|礼帽|丝巾|围巾|披肩|发带|腰带|皮带|腰封|太阳镜|平光镜|眼镜|折扇/.test(n))) {
    let subVar = 'Var_Scarf'
    if (/袜/.test(n)) subVar = 'Var_Socks'
    else if (/手套/.test(n)) subVar = 'Var_Gloves'
    else if (/发箍|发夹|抓夹/.test(n)) subVar = 'Var_Headband'
    else if (/伞/.test(n)) subVar = 'Var_Umbrella'
    else if (/领结/.test(n)) subVar = 'Var_Bowtie'
    else if (/领带/.test(n)) subVar = 'Var_Tie'
    else if (/棒球帽/.test(n)) subVar = 'Var_Cap'
    else if (/贝雷帽/.test(n)) subVar = 'Var_Beret'
    else if (/帽/.test(n)) subVar = 'Var_WideHat'
    else if (/皮带|腰带|腰封/.test(n)) subVar = 'Var_Belt'
    else if (/镜/.test(n)) subVar = 'Var_Glasses'
    else if (/折扇/.test(n)) subVar = 'Var_Fan'
    return { cat: 'accessories', sub: subVar }
  }

  // 5. Trousers, Jeans, Cargo, Shorts, Underpants & Overalls (5 distinct silhouettes)
  if (/裤/.test(n) && !/套装/.test(n)) {
    let subVar = 'Var_Trousers'
    if (/背带|连体/.test(n)) subVar = 'Var_Overalls'
    else if (/短裤|裙裤|平角|内裤/.test(n)) subVar = 'Var_Shorts'
    else if (/工装|多袋|运动|灯笼/.test(n)) subVar = 'Var_Cargo'
    else if (/牛仔/.test(n)) subVar = 'Var_Jeans'
    return { cat: 'trousers', sub: subVar }
  }

  // 6. Skirts (4 distinct silhouettes)
  if (/半裙|半身裙|百褶裙|伞裙|马面裙|包臀|皮半|蛋糕裙|背带裙|演出蓬蓬纱裙/.test(n) && !/连衣裙|长裙|公主裙|星光纱/.test(n)) {
    let subVar = 'Var_Pleated'
    if (/马面/.test(n)) subVar = 'Var_Mamian'
    else if (/包臀|皮半|牛仔半/.test(n)) subVar = 'Var_Pencil'
    else if (/蛋糕|纱裙|伞裙|鱼尾半|背带裙/.test(n)) subVar = 'Var_Tiered'
    return { cat: 'skirt', sub: subVar }
  }

  // 7. Dresses, Hanfu, Qipao & Evening Gowns (6 distinct silhouettes — exclude men's formal suits!)
  if (!/西装|燕尾服|中山装|礼服套装|礼服外套|绅士礼服/.test(n) &&
      /连衣裙|长裙|旗袍|汉服|汉裳|茶歇裙|小黑裙|公主裙|卫衣裙|棉衣裙|星光纱|婚纱|晚礼服|长礼服|礼服裙/.test(n)) {
    let subVar = 'Var_TeaDress'
    if (/汉服|汉裳/.test(n)) subVar = 'Var_Hanfu'
    else if (/旗袍/.test(n)) subVar = 'Var_Qipao'
    else if (/鱼尾礼服|小黑裙/.test(n)) subVar = 'Var_Mermaid'
    else if (/云纱|婚纱|晚礼服|缎面长礼|公主裙|演出礼服|星光纱/.test(n)) subVar = 'Var_Gown'
    else if (/衬衫连衣|卫衣裙|牛仔连衣|针织连衣|棉衣裙/.test(n)) subVar = 'Var_ShirtDress'
    return { cat: 'dress', sub: subVar }
  }

  // 8. Vests / Waistcoats (BEFORE puffer/coats so down vest stays sleeveless!)
  if (/马甲/.test(n)) {
    return { cat: 'shirt', sub: 'Var_Vest' }
  }

  // 9. Traditional Chinese Cloak vs Mandarin / Tang / Zhongshan Tops & Jackets
  if (/披风|斗篷/.test(n)) {
    return { cat: 'coat', sub: 'Var_Cloak' }
  }
  if (/中山装|唐装|新中式盘扣|新中式对襟|新中式礼服|立领新中式/.test(n)) {
    return { cat: 'shirt', sub: 'Var_MandarinTop' }
  }

  // 10. Hoodies (BEFORE coats/suits so hoodie tracksuit renders a real Hoodie!)
  if (/卫衣/.test(n)) {
    return { cat: 'shirt', sub: 'Var_Hoodie' }
  }

  // 11. Coats, Blazers, Chanel Tweed, Puffers, Bikers, Cardigans & Robes (7 distinct silhouettes)
  if (/羽绒|冲锋/.test(n)) return { cat: 'coat', sub: 'Var_Puffer' }
  if (/小香风/.test(n)) return { cat: 'coat', sub: 'Var_ChanelTweed' }
  if (/机车|皮夹克|牛皮夹克|牛仔外套|牛仔夹克|牛仔套装|飞行|棒球|夹克/.test(n)) return { cat: 'coat', sub: 'Var_Biker' }
  if (/开衫/.test(n)) return { cat: 'coat', sub: 'Var_Cardigan' }
  if (/西装|燕尾服|校服|绅士礼服套|婚礼礼服套装|两件套/.test(n)) return { cat: 'coat', sub: 'Var_Blazer' }
  if (/风衣|大衣|浴袍/.test(n)) return { cat: 'coat', sub: 'Var_Trench' }

  // 12. Tops: Strapless TubeTop, FauxTwoPiece, OffShoulder, Camisoles, Polos, Square-Neck, Crop-Top, V-Neck, Knit Sweaters, Shirts, Long-Sleeve & Crewneck Tees (15 distinct silhouettes!)
  if (/抹胸/.test(n)) return { cat: 'shirt', sub: 'Var_TubeTop' }
  if (/假两件/.test(n)) return { cat: 'shirt', sub: 'Var_FauxTwoPiece' }
  if (/一字肩/.test(n)) return { cat: 'shirt', sub: 'Var_OffShoulder' }
  if (/吊带|背心|无痕亲肤内衣/.test(n)) return { cat: 'shirt', sub: 'Var_Cami' }
  if (/Polo|POLO/.test(n)) return { cat: 'shirt', sub: 'Var_Polo' }
  if (/方领|泡泡袖/.test(n)) return { cat: 'shirt', sub: 'Var_SquareTop' }
  if (/露脐/.test(n)) return { cat: 'shirt', sub: 'Var_CropTee' }
  if (/V领|亨利领/.test(n)) return { cat: 'shirt', sub: 'Var_VNeckTee' }
  if (/高领|毛衣|羊绒|马海毛/.test(n)) return { cat: 'shirt', sub: 'Var_Knit' }
  if (/衬衫|防晒衣|睡衣|家居服/.test(n)) return { cat: 'shirt', sub: 'Var_Shirt' }
  if (/长袖|打底|圆领针织|保暖内衣|儿童内衣|运动套装|亲子装/.test(n)) return { cat: 'shirt', sub: 'Var_LongTee' }
  if (/T恤|短衫|童T/.test(n)) return { cat: 'shirt', sub: 'Var_Tee' }

  // 13. Fallback ONLY for unnamed custom original studio designs (spec)
  if (key === 'skirt') return { cat: 'skirt', sub: 'Var_Pleated' }
  if (key === 'qipao') return { cat: 'dress', sub: 'Var_Qipao' }
  if (key === 'hanfu') return { cat: 'dress', sub: 'Var_Hanfu' }
  if (key === 'gown' || key === 'dress') return { cat: 'dress', sub: 'Var_Gown' }
  if (key === 'coat' || key === 'suit') return { cat: 'coat', sub: 'Var_Trench' }
  if (key === 'pants' || key === 'jeans') return { cat: 'trousers', sub: 'Var_Trousers' }
  return { cat: 'shirt', sub: 'Var_Tee' }
}

export function sampleModel(parent, item, key, spec = null) {
  preloadCatalogGLBs()
  const owned = new Set()
  const root = new T.Group()
  if (parent?.userData?.racked) root.userData.racked = true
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
    const trimHex = '#' + new T.Color(baseHex).lerp(new T.Color('#f4ede0'), 0.58).getHexString()
    const fabMat = buildCalibratedCatalogMat(item, baseHex, owned, spec)
    const trimMat = new T.MeshPhysicalMaterial({
      color: /白|衬|汉/.test(item?.name || '') ? '#f6f1e6' : trimHex,
      normalMap: _pbrRef?.FAB?.linenNorm || null,
      normalScale: new T.Vector2(0.72, 0.72),
      roughness: 0.72, sheen: 0.48, sheenColor: new T.Color('#fff8ec'),
      side: T.DoubleSide, envMapIntensity: 0.56
    })
    owned.add(trimMat)

    const metalMat = new T.MeshStandardMaterial({
      color: cls.silver ? '#e0e5ec' : '#d2ab60',
      roughness: 0.18, metalness: 0.95, envMapIntensity: 1.55
    })
    owned.add(metalMat)

    const gemMat = new T.MeshPhysicalMaterial({
      color: /翡翠|玉/.test(item?.name || '') ? '#5ca68c' : (cls.silver ? '#ddf2fc' : baseHex),
      roughness: 0.06, metalness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.04,
      envMapIntensity: 1.65
    })
    owned.add(gemMat)

    const pearlMat = new T.MeshPhysicalMaterial({
      color: '#f8f4ea', roughness: 0.14, metalness: 0.10,
      clearcoat: 0.90, clearcoatRoughness: 0.10, sheen: 0.55, sheenColor: new T.Color('#fff5df'),
      envMapIntensity: 1.25
    })
    owned.add(pearlMat)

    const velvetStandMat = new T.MeshPhysicalMaterial({
      color: '#25211e', roughness: 0.90, sheen: 0.55, sheenRoughness: 0.48,
      sheenColor: new T.Color('#6b5e54'), envMapIntensity: 0.34
    })
    owned.add(velvetStandMat)

    const darkRibbonMat = new T.MeshPhysicalMaterial({
      color: '#34261c', normalMap: _pbrRef?.MAT?.calMaps?.leatherNorm || null,
      normalScale: new T.Vector2(0.85, 0.85), roughness: 0.44, clearcoat: 0.22,
      envMapIntensity: 0.62, side: T.DoubleSide
    })
    owned.add(darkRibbonMat)

    const m = clonePropGLB(tpl)

    // Keep ONLY the exact matched Var_* real-life silhouette!
    const vars = m.children.filter(ch => ch.name && ch.name.startsWith('Var_'))
    if (vars.length) {
      const targetVar = vars.find(ch => ch.name === cls.sub) || vars[0]
      for (const ch of vars) {
        if (ch !== targetVar) ch.removeFromParent()
      }
    }

    const innerShadowMat = new T.MeshStandardMaterial({
      color: '#1f1b18', roughness: 0.96, metalness: 0.0, side: T.DoubleSide, envMapIntensity: 0.14
    })
    owned.add(innerShadowMat)

    const mapOneMat = (matObj, meshName) => {
      const mName = (matObj?.name || '').toLowerCase()
      const oName = (meshName || '').toLowerCase()
      if (mName.includes('inner_shadow')) return innerShadowMat
      if (mName.includes('shoe_insole')) return _pbrRef?.MAT?.creamCloth || trimMat
      if (mName.includes('shoe_sole')) return _pbrRef?.MAT_EXTRA?.darkLeather || darkRibbonMat
      if (mName.includes('fabric_trim')) return trimMat
      if (mName.includes('fabric_main') || mName.includes('shoe_upper')) return fabMat
      const nm = oName + ' ' + mName
      if (nm.includes('hat_ribbon') || nm.includes('bag_trim') || nm.includes('kelly_trim') || nm.includes('tote_trim') || nm.includes('backpack_trim') || nm.includes('bucket_trim')) {
        return darkRibbonMat
      } else if (nm.includes('hanger') || nm.includes('walnut')) {
        return _pbrRef?.MAT?.walnut || trimMat
      } else if (nm.includes('brass') || nm.includes('hardware') || nm.includes('gold') || nm.includes('buckle') || nm.includes('frame') || nm.includes('bandgold') || nm.includes('casegold')) {
        return metalMat
      } else if (nm.includes('velvet')) {
        return velvetStandMat
      } else if (nm.includes('pearl') || nm.includes('dial')) {
        return pearlMat
      } else if (nm.includes('gem') || nm.includes('solitaire') || nm.includes('bracelet_body') || nm.includes('jade')) {
        return gemMat
      } else if (nm.includes('sole') || nm.includes('outsole') || nm.includes('strap')) {
        return _pbrRef?.MAT_EXTRA?.darkLeather || darkRibbonMat
      } else if (nm.includes('insole')) {
        return _pbrRef?.MAT?.creamCloth || trimMat
      } else if (nm.includes('lens') || nm.includes('glass')) {
        const gm = new T.MeshPhysicalMaterial({ color: '#1b2024', roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.78, clearcoat: 1.0, envMapIntensity: 1.4 })
        owned.add(gm); return gm
      } else if (nm.includes('trim')) {
        return trimMat
      }
      return fabMat
    }

    // Apply calibrated Parisian PBR materials to every mesh (including multi-material single-mesh primitives!)
    const isRacked = !!root.userData.racked || !!parent?.userData?.racked
    m.traverse(o => {
      if (isRacked) o.userData.racked = true
      if (!o.isMesh || !o.visible) return
      if (Array.isArray(o.material)) o.material = o.material.map(mt => mapOneMat(mt, o.name))
      else o.material = mapOneMat(o.material, o.name)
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
