// Lightweight, zero-dependency glTF 2.0 binary (.glb) loader for Three.js.
// Supports hierarchical nodes, PBR MeshStandardMaterial, embedded PNG/JPEG textures, and indexed/non-indexed meshes.
import * as T from './three.module.min.js'
import { buildParisianStudioEnv, createBoutiqueMaterials, createFabricLibrary, makeCanvas, toTex } from './materials-pbr.js'

let _pbrLib = null
// Guard against Three.js retaining pre-loss dispose listeners that try to delete dead handles in a restored WebGL context.
export function guardRestoredContext(renderer) {
  const gl = renderer?.getContext?.()
  if (!gl || gl.__boutiqueDeleteGuarded) return
  gl.__boutiqueDeleteGuarded = true
  const pairs = [
    ['deleteBuffer', 'isBuffer'],
    ['deleteTexture', 'isTexture'],
    ['deleteVertexArray', 'isVertexArray'],
    ['deleteFramebuffer', 'isFramebuffer'],
    ['deleteRenderbuffer', 'isRenderbuffer'],
    ['deleteProgram', 'isProgram'],
    ['deleteShader', 'isShader'],
  ]
  for (const [del, check] of pairs) {
    if (typeof gl[del] !== 'function' || typeof gl[check] !== 'function') continue
    const orig = gl[del].bind(gl)
    const test = gl[check].bind(gl)
    gl[del] = (obj) => { if (obj && test(obj)) orig(obj) }
  }
}

export function initParisianPBR(renderer, opts = {}) {
  if (_pbrLib) return _pbrLib
  const aniso = Math.min(opts.lowMemory ? 2 : 8, renderer.capabilities.getMaxAnisotropy?.() || 4)
  const MAT = createBoutiqueMaterials(renderer, opts)
  const FAB = createFabricLibrary(renderer, opts)
  const MAT_EXTRA = {
    crystalGlass: new T.MeshPhysicalMaterial({
      color: '#eef7fa', roughness: 0.05, metalness: 0.08,
      transparent: true, opacity: 0.24, depthWrite: false,
      clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.9, side: T.DoubleSide
    }),
    mirrorGlass: new T.MeshStandardMaterial({
      color: '#e8eef2', roughness: 0.03, metalness: 0.98, envMapIntensity: 1.95
    }),
    emeraldVelvet: new T.MeshPhysicalMaterial({
      color: '#c9bfb0', normalMap: MAT.calMaps.twillNorm, normalScale: new T.Vector2(0.55, 0.55),
      roughness: 0.84, metalness: 0.0,
      sheen: 0.62, sheenRoughness: 0.46, sheenColor: new T.Color('#f5efe4'),
      side: T.DoubleSide, envMapIntensity: 0.48
    }),
    juteRug: new T.MeshStandardMaterial({
      map: toTex(makeCanvas(256, 256, (c, W, H) => {
        c.fillStyle = '#cdb48d'; c.fillRect(0, 0, W, H)
        for (let r = 8; r < W; r += 8) {
          c.strokeStyle = r % 16 ? 'rgba(130,98,62,0.28)' : 'rgba(246,232,202,0.32)'
          c.lineWidth = 2.4; c.beginPath(); c.arc(W / 2, H / 2, r * 0.5, 0, Math.PI * 2); c.stroke()
        }
      }, opts.lowMemory ? 0.5 : 1), true, [1, 1], aniso),
      roughness: 0.92, envMapIntensity: 0.35
    }),
    leaf: new T.MeshStandardMaterial({ color: '#4c6d52', roughness: 0.68, side: T.DoubleSide, envMapIntensity: 0.5 }),
    blushVelvet: MAT.creamBoucle,
    blushRose: new T.MeshStandardMaterial({ color: '#e6b2b0', roughness: 0.68, envMapIntensity: 0.45 }),
    castIron: new T.MeshStandardMaterial({ color: '#242928', roughness: 0.38, metalness: 0.72, envMapIntensity: 1.05 }),
    bark: new T.MeshStandardMaterial({ color: '#5c402c', roughness: 0.88 }),
    camelLeather: new T.MeshPhysicalMaterial({ color: '#bc8552', normalMap: MAT.calMaps.leatherNorm, normalScale: new T.Vector2(0.55, 0.55), roughness: 0.38, clearcoat: 0.22, clearcoatRoughness: 0.38, side: T.DoubleSide, envMapIntensity: 0.72 }),
    emeraldLeather: new T.MeshPhysicalMaterial({ color: '#19473a', normalMap: MAT.calMaps.leatherNorm, normalScale: new T.Vector2(0.55, 0.55), roughness: 0.34, clearcoat: 0.26, clearcoatRoughness: 0.32, side: T.DoubleSide, envMapIntensity: 0.78 }),
    creamLeather: new T.MeshPhysicalMaterial({ color: '#f4ede0', normalMap: MAT.calMaps.leatherNorm, normalScale: new T.Vector2(0.48, 0.48), roughness: 0.36, clearcoat: 0.22, clearcoatRoughness: 0.36, side: T.DoubleSide, envMapIntensity: 0.72 }),
    blushLeather: new T.MeshPhysicalMaterial({ color: '#daa99f', normalMap: MAT.calMaps.leatherNorm, normalScale: new T.Vector2(0.52, 0.52), roughness: 0.40, clearcoat: 0.18, clearcoatRoughness: 0.40, side: T.DoubleSide, envMapIntensity: 0.68 }),
    navyLeather: new T.MeshPhysicalMaterial({ color: '#1b2c40', normalMap: MAT.calMaps.leatherNorm, normalScale: new T.Vector2(0.52, 0.52), roughness: 0.34, clearcoat: 0.25, clearcoatRoughness: 0.32, side: T.DoubleSide, envMapIntensity: 0.76 }),
    darkLeather: new T.MeshPhysicalMaterial({ color: '#3b2416', normalMap: MAT.calMaps.leatherNorm, normalScale: new T.Vector2(0.45, 0.45), roughness: 0.38, clearcoat: 0.20, clearcoatRoughness: 0.38, side: T.DoubleSide, envMapIntensity: 0.68 }),
    terracottaCloth: new T.MeshPhysicalMaterial({ color: '#b25641', normalMap: MAT.calMaps.twillNorm, normalScale: new T.Vector2(0.75, 0.75), roughness: 0.82, sheen: 0.65, sheenRoughness: 0.52, sheenColor: new T.Color('#e9b19d'), side: T.DoubleSide, envMapIntensity: 0.45 }),
    camelTwill: new T.MeshPhysicalMaterial({ color: '#ba9066', normalMap: MAT.calMaps.twillNorm, normalScale: new T.Vector2(0.72, 0.72), roughness: 0.84, sheen: 0.38, sheenColor: new T.Color('#ebd0b2'), side: T.DoubleSide, envMapIntensity: 0.45 }),
    charcoalTwill: new T.MeshPhysicalMaterial({ color: '#383a3e', normalMap: MAT.calMaps.twillNorm, normalScale: new T.Vector2(0.72, 0.72), roughness: 0.84, sheen: 0.32, sheenColor: new T.Color('#80848a'), side: T.DoubleSide, envMapIntensity: 0.45 }),
    packingTape: new T.MeshStandardMaterial({ color: '#a87d4a', roughness: 0.34, metalness: 0.04, envMapIntensity: 0.75 }),
    lightOak: new T.MeshStandardMaterial({ color: '#b89268', roughness: 0.48, metalness: 0.02, envMapIntensity: 0.55 }),
  }
  const envTex = buildParisianStudioEnv(renderer)
  _pbrLib = { MAT, MAT_EXTRA, FAB, envTex }
  return _pbrLib
}

export function applyCalibratedPropPBR(group, fname = '') {
  if (!_pbrLib) return group
  const { MAT, MAT_EXTRA } = _pbrLib
  group.traverse(o => {
    if (!o.isMesh) return
    o.castShadow = true; o.receiveShadow = true
    const mn = (o.material?.name || o.name || '').toLowerCase()
    if (mn.includes('daylight') || mn.includes('windowdaylight')) {
      o.material = MAT.daylightWindow; o.castShadow = false; o.receiveShadow = false
    } else if (mn.includes('crystal') || (mn.includes('glass') && !mn.includes('milk') && !mn.includes('mirror'))) {
      o.material = MAT_EXTRA.crystalGlass; o.castShadow = false
    } else if (mn.includes('mirror')) o.material = MAT_EXTRA.mirrorGlass
    else if (mn.includes('limewash')) o.material = MAT.limewashPlaster
    else if (mn.includes('gypsum')) o.material = MAT.gypsumTrim
    else if (mn.includes('travertine')) o.material = MAT.travertine
    else if (mn.includes('oatmeal')) o.material = MAT.oatmealLinen
    else if (mn.includes('boucle')) o.material = MAT.creamBoucle
    else if (mn.includes('blush') && mn.includes('velvet')) o.material = MAT_EXTRA.blushVelvet
    else if (mn.includes('blush') && (mn.includes('rose') || mn.includes('capsule'))) o.material = MAT_EXTRA.blushRose
    else if (mn.includes('velvet') && !mn.includes('cream')) o.material = MAT_EXTRA.emeraldVelvet
    else if (mn.includes('darkleather') || mn.includes('sole')) o.material = MAT_EXTRA.darkLeather
    else if (mn.includes('leather') && mn.includes('emerald')) o.material = MAT_EXTRA.emeraldLeather
    else if (mn.includes('leather') && mn.includes('cream')) o.material = MAT_EXTRA.creamLeather
    else if (mn.includes('leather') && mn.includes('blush')) o.material = MAT_EXTRA.blushLeather
    else if (mn.includes('leather') && mn.includes('navy')) o.material = MAT_EXTRA.navyLeather
    else if (mn.includes('leather') && mn.includes('camel')) o.material = MAT_EXTRA.camelLeather
    else if (mn.includes('twill') && mn.includes('camel')) o.material = MAT_EXTRA.camelTwill
    else if (mn.includes('twill') && mn.includes('charcoal')) o.material = MAT_EXTRA.charcoalTwill
    else if (mn.includes('twill') && mn.includes('navy')) o.material = MAT.navyCloth
    else if (mn.includes('twill') && mn.includes('cream')) o.material = MAT.creamCloth
    else if (mn.includes('wicker') || mn.includes('basket')) o.material = MAT.wicker
    else if (mn.includes('tape')) o.material = MAT_EXTRA.packingTape
    else if (mn.includes('bolt') && mn.includes('emerald')) o.material = MAT_EXTRA.emeraldVelvet
    else if (mn.includes('bolt') && mn.includes('terra')) o.material = MAT_EXTRA.terracottaCloth
    else if (mn.includes('emerald')) o.material = fname.includes('facade') ? MAT.plasterEmerald : MAT.oatmealLinen
    else if (mn.includes('iron') || mn.includes('steel') || mn.includes('step')) o.material = MAT_EXTRA.castIron
    else if (mn.includes('oak')) o.material = MAT_EXTRA.lightOak
    else if (mn.includes('bark')) o.material = MAT_EXTRA.bark
    else if (mn.includes('rug') || mn.includes('jute')) o.material = MAT_EXTRA.juteRug
    else if (mn.includes('leaf') || mn.includes('eucalyptus') || mn.includes('foliage') || mn.includes('olive')) o.material = MAT_EXTRA.leaf
    else if (mn.includes('floor') || mn.includes('herringbone')) o.material = MAT.floor
    else if (mn.includes('plaster') || mn.includes('rosette') || mn.includes('limestone')) o.material = MAT.plasterCream
    else if (mn.includes('walnut') || mn.includes('wood') || mn.includes('loafer')) o.material = MAT.walnut
    else if (mn.includes('marble')) o.material = MAT.marble
    else if (mn.includes('antiquebrass')) o.material = MAT.antiqueBrass
    else if (mn.includes('brass') || mn.includes('bangle') || mn.includes('hook')) o.material = MAT.brass
    else if (mn.includes('charcoal') || mn.includes('key') || mn.includes('plate')) o.material = MAT.charcoal
    else if (mn.includes('milkglass')) o.material = MAT.milkGlass
    else if (mn.includes('kraft') || mn.includes('carton') || mn.includes('bag')) o.material = MAT.kraft
    else if (mn.includes('skin')) o.material = MAT.skin
    else if (mn.includes('nail')) o.material = MAT.nail
    else if (mn.includes('pearl') || mn.includes('vase') || mn.includes('ceramic') || mn.includes('label') || (mn.includes('enamel') && mn.includes('cream'))) o.material = MAT.ceramic
    else if (mn.includes('sage') && mn.includes('enamel')) o.material = MAT.plasterEmerald
    else if (mn.includes('sleeve') || mn.includes('sage')) o.material = MAT.sageSleeve
    else if (mn.includes('blush')) o.material = MAT.blushCloth
    else if (mn.includes('navy') || mn.includes('skirt')) o.material = MAT.navyCloth
    else if (mn.includes('collar') || mn.includes('piping') || mn.includes('cream') || mn.includes('mannequin')) o.material = MAT.creamCloth
    else if (mn.includes('hero_garment') || mn.includes('linen_blouse') || mn.includes('folded')) o.material = MAT_EXTRA.terracottaCloth
  })
  return group
}

const COMP_TYPE = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
}
const ELEM_SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }

export async function loadGLB(url) {
  const res = await fetch(window.packedModels?.[url.split('/').pop().split('?')[0]]||url)
  if (!res.ok) throw new Error(`GLB HTTP ${res.status}: ${url}`)
  const buf = await res.arrayBuffer()
  const dv = new DataView(buf)
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('Invalid GLB header')

  let offset = 12
  let json = null
  let bin = null
  while (offset + 8 <= buf.byteLength) {
    const chunkLen = dv.getUint32(offset, true)
    const chunkType = dv.getUint32(offset + 4, true)
    const chunkStart = offset + 8
    if (chunkType === 0x4e4f534a) {
      json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, chunkStart, chunkLen)))
    } else if (chunkType === 0x004e4942) {
      bin = buf.slice(chunkStart, chunkStart + chunkLen)
    }
    offset = chunkStart + chunkLen
  }
  if (!json) throw new Error('GLB missing JSON chunk')

  const bufferViews = json.bufferViews || []
  const accessors = json.accessors || []

  function readAccessor(idx) {
    const acc = accessors[idx]
    const bv = bufferViews[acc.bufferView]
    const Ctor = COMP_TYPE[acc.componentType]
    const numComp = ELEM_SIZE[acc.type]
    const byteOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0)
    const stride = bv.byteStride || 0
    if (!stride || stride === Ctor.BYTES_PER_ELEMENT * numComp) {
      const slice = bin.slice(byteOffset, byteOffset + acc.count * numComp * Ctor.BYTES_PER_ELEMENT)
      return { array: new Ctor(slice), itemSize: numComp, normalized: !!acc.normalized }
    }
    const out = new Ctor(acc.count * numComp)
    const srcView = new DataView(bin)
    for (let i = 0; i < acc.count; i++) {
      const base = byteOffset + i * stride
      for (let c = 0; c < numComp; c++) {
        const p = base + c * Ctor.BYTES_PER_ELEMENT
        out[i * numComp + c] = acc.componentType === 5126 ? srcView.getFloat32(p, true)
          : acc.componentType === 5123 ? srcView.getUint16(p, true)
          : acc.componentType === 5125 ? srcView.getUint32(p, true)
          : srcView.getUint8(p)
      }
    }
    return { array: out, itemSize: numComp, normalized: !!acc.normalized }
  }

  // Decode embedded images into Three.js textures
  const images = await Promise.all((json.images || []).map(async (img) => {
    const bv = bufferViews[img.bufferView]
    const bytes = new Uint8Array(bin, bv.byteOffset || 0, bv.byteLength)
    const blob = new Blob([bytes], { type: img.mimeType || 'image/png' })
    const bmp = await createImageBitmap(blob)
    const tex = new T.Texture(bmp)
    tex.flipY = false
    tex.colorSpace = T.SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }))

  const textures = (json.textures || []).map((t) => {
    const src = t.extensions?.EXT_texture_webp?.source ?? t.source
    const tex = images[src]
    if (tex) {
      tex.wrapS = T.RepeatWrapping
      tex.wrapT = T.RepeatWrapping
      tex.anisotropy = 4
    }
    return tex
  })

  // Build PBR materials (preserve baseColorFactor tint, emissive glow, crystal glass & IBL sheen!)
  const materials = (json.materials || []).map((m) => {
    const pbr = m.pbrMetallicRoughness || {}
    const bc = pbr.baseColorFactor || [1, 1, 1, 1]
    const isTrans = m.alphaMode === 'BLEND' || bc[3] < 0.99
    const isMetal = (pbr.metallicFactor ?? 0) > 0.5 || m.name === 'Mat_Brass' || m.name === 'Mat_Mirror' || m.name === 'Mat_Chrome'
    const isGlass = m.name === 'Mat_Glass' || m.name === 'Mat_Crystal'
    const isFabric = m.name === 'Mat_Top' || m.name === 'Mat_Bottom' || m.name === 'Mat_Skirt' || m.name === 'Mat_Linen'
    const isSkin = m.name === 'Mat_Skin' || m.name === 'Mat_Face'
    const rawRough = pbr.roughnessFactor ?? 0.62
    const mat = new T.MeshStandardMaterial({
      name: m.name || '',
      color: new T.Color().setRGB(bc[0], bc[1], bc[2], T.LinearSRGBColorSpace),
      roughness: isFabric ? Math.min(0.82, Math.max(0.58, rawRough)) : isSkin ? Math.min(0.66, Math.max(0.48, rawRough)) : rawRough,
      metalness: pbr.metallicFactor ?? 0.0,
      transparent: isTrans,
      opacity: bc[3],
      depthWrite: m.name === 'Mat_Glass' ? false : true,
      side: m.doubleSided ? T.DoubleSide : T.FrontSide,
      envMapIntensity: isGlass ? 1.95 : isMetal ? 1.7 : m.name === 'Mat_Hair' ? 1.15 : m.name === 'Mat_Accent' ? 1.4 : m.name === 'Mat_Marble' ? 1.25 : isFabric ? 0.92 : isSkin ? 0.62 : 0.88,
    })
    if (m.emissiveFactor && (m.emissiveFactor[0] > 0 || m.emissiveFactor[1] > 0 || m.emissiveFactor[2] > 0)) {
      mat.emissive = new T.Color().setRGB(m.emissiveFactor[0], m.emissiveFactor[1], m.emissiveFactor[2], T.LinearSRGBColorSpace)
      mat.emissiveIntensity = 1.15
    }
    if (pbr.baseColorTexture) {
      const tex = textures[pbr.baseColorTexture.index]
      if (tex) {
        mat.map = tex
        if (m.name === 'Mat_Face') mat.color.setHex(0xffffff)
      }
    }
    return mat
  })
  const fallbackMat = new T.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.68 })

  // Build mesh templates
  const meshDefs = (json.meshes || []).map((meshDef) => {
    return (meshDef.primitives || []).map((prim) => {
      const geo = new T.BufferGeometry()
      if (prim.attributes.POSITION !== undefined) {
        const a = readAccessor(prim.attributes.POSITION)
        geo.setAttribute('position', new T.BufferAttribute(a.array, a.itemSize, a.normalized))
      }
      if (prim.attributes.NORMAL !== undefined) {
        const a = readAccessor(prim.attributes.NORMAL)
        geo.setAttribute('normal', new T.BufferAttribute(a.array, a.itemSize, a.normalized))
      }
      if (prim.attributes.TEXCOORD_0 !== undefined) {
        const a = readAccessor(prim.attributes.TEXCOORD_0)
        geo.setAttribute('uv', new T.BufferAttribute(a.array, a.itemSize, a.normalized))
      }
      if (prim.indices !== undefined) {
        const a = readAccessor(prim.indices)
        geo.setIndex(new T.BufferAttribute(a.array, 1))
      }
      if (!geo.attributes.normal) geo.computeVertexNormals()
      const mat = prim.material !== undefined ? materials[prim.material] : fallbackMat
      return { geo, mat, name: meshDef.name || '' }
    })
  })

  function buildNode(idx) {
    const def = json.nodes[idx]
    const g = new T.Group()
    g.name = def.name || ''
    if (def.translation) g.position.set(def.translation[0], def.translation[1], def.translation[2])
    if (def.rotation) g.quaternion.set(def.rotation[0], def.rotation[1], def.rotation[2], def.rotation[3])
    if (def.scale) g.scale.set(def.scale[0], def.scale[1], def.scale[2])
    if (def.matrix) {
      const mat4 = new T.Matrix4().fromArray(def.matrix)
      mat4.decompose(g.position, g.quaternion, g.scale)
    }
    if (def.mesh !== undefined) {
      for (const p of meshDefs[def.mesh]) {
        const m = new T.Mesh(p.geo, p.mat)
        m.name = p.name || def.name || ''
        g.add(m)
      }
    }
    for (const childIdx of def.children || []) {
      g.add(buildNode(childIdx))
    }
    return g
  }

  const root = new T.Group()
  const sceneIdx = json.scene ?? 0
  const sceneDef = (json.scenes || [])[sceneIdx] || { nodes: [] }
  for (const nIdx of sceneDef.nodes || []) {
    root.add(buildNode(nIdx))
  }
  const fname = url.split('/').pop().split('?')[0]
  if (_pbrLib && !fname.startsWith('char_') && fname !== 'prop_mannequin.glb' && fname !== 'garment_blouse_linen.glb') {
    applyCalibratedPropPBR(root, fname)
  }
  return root
}

// Deep-clone a loaded GLB hierarchy, cloning materials per character instance so each shopper can be tinted independently.
export function cloneCharacterGLB(template) {
  const matCache = new Map()
  function cloneNode(src) {
    let dst
    if (src.isMesh) {
      let mat = matCache.get(src.material)
      if (!mat) {
        mat = src.material.clone()
        // Clone Mat_Face texture wrapper so each shopper switches live facial expression independently on GPU!
        if (mat.name === 'Mat_Face' && mat.map) {
          mat.map = mat.map.clone()
          mat.map.needsUpdate = true
        }
        matCache.set(src.material, mat)
      }
      dst = new T.Mesh(src.geometry, mat)
    } else {
      dst = new T.Group()
    }
    dst.name = src.name
    dst.position.copy(src.position)
    dst.quaternion.copy(src.quaternion)
    dst.scale.copy(src.scale)
    for (const ch of src.children) dst.add(cloneNode(ch))
    return dst
  }
  const cloned = cloneNode(template)
  return { root: cloned, materials: [...matCache.values()] }
}

// Fast shared-material clone for Blender architectural & interior boutique props.
export function clonePropGLB(template) {
  return template.clone(true)
}

// Measure world bounding box of a loaded/cloned GLB and snap its lowest point cleanly to targetY (zero floating/sinking).
export function groundObject(obj, targetY = 0) {
  obj.updateWorldMatrix(true, true)
  const box = new T.Box3().setFromObject(obj)
  if (!box.isEmpty() && Number.isFinite(box.min.y)) {
    const dy = targetY - box.min.y
    if (Math.abs(dy) > 0.002 && Math.abs(dy) < 1.2) obj.position.y += dy
  }
  return obj
}

// ============================================================================
// Step 1 · Hybrid Photoreal Skinned Character GLB Loader (HM08_Game53 + Mixamo)
// Additive upgrade: zero breaking changes to legacy loadGLB / cloneCharacterGLB.
// ============================================================================
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { cloneSkinnedHierarchy } from './vendor/SkeletonUtils.js'

export const BONE_ALIAS = {
  pelvis: ['pelvis', 'hips', 'CC_Base_Hip', 'mixamorig:Hips', 'Hips', 'DEF-spine', 'Root'],
  spine: ['spine_02', 'spine_01', 'CC_Base_Spine01', 'CC_Base_Waist', 'mixamorig:Spine1', 'Spine1', 'DEF-spine.002'],
  chest: ['spine_03', 'chest', 'CC_Base_Spine02', 'mixamorig:Spine2', 'Spine2', 'DEF-spine.003'],
  neck: ['neck_01', 'neck', 'CC_Base_NeckTwist01', 'mixamorig:Neck', 'Neck', 'DEF-spine.004'],
  head: ['head', 'Head', 'CC_Base_Head', 'mixamorig:Head', 'DEF-spine.006'],
  hand_l: ['hand_l', 'CC_Base_L_Hand', 'LeftHand', 'mixamorig:LeftHand', 'DEF-hand.L'],
  hand_r: ['hand_r', 'CC_Base_R_Hand', 'RightHand', 'mixamorig:RightHand', 'DEF-hand.R'],
  lowerarm_l: ['lowerarm_l', 'CC_Base_L_Forearm', 'LeftForeArm', 'mixamorig:LeftForeArm', 'DEF-forearm.L'],
  lowerarm_r: ['lowerarm_r', 'CC_Base_R_Forearm', 'RightForeArm', 'mixamorig:RightForeArm', 'DEF-forearm.R'],
}

const TINTABLE_MAT_RE = /^(Mat_Top|Mat_Bottom|Mat_Hair|HairCard_Tint|Mat_Accent)$/i

let _skinnedLoader = null
const _skinnedCache = new Map()
let _manifestPromise = null

export function loadCharacterManifest(url = '/models/chars/manifest.json') {
  if (!_manifestPromise) {
    _manifestPromise = fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null)
  }
  return _manifestPromise
}

export function getSkinnedGLTFLoader(opts = {}) {
  if (!_skinnedLoader) {
    _skinnedLoader = new GLTFLoader()
    if (opts.dracoDecoderPath && window.DRACOLoader) {
      const draco = new window.DRACOLoader()
      draco.setDecoderPath(opts.dracoDecoderPath)
      _skinnedLoader.setDRACOLoader(draco)
    }
    if (opts.ktx2TranscoderPath && window.KTX2Loader && opts.renderer) {
      const ktx2 = new window.KTX2Loader()
      ktx2.setTranscoderPath(opts.ktx2TranscoderPath).detectSupport(opts.renderer)
      _skinnedLoader.setKTX2Loader(ktx2)
    }
  }
  return _skinnedLoader
}

// Pre-integrated pseudo-Subsurface Scattering (SSS) wrap-diffuse & warm hemoglobin glow on living human skin
function attachSkinPseudoSSS(mat) {
  mat.customProgramCacheKey = () => 'huajian_skin_sss_v1'
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
       {
         vec3 viewN = normalize(normal);
         vec3 viewV = normalize(vViewPosition);
         float rimSSS = pow(1.0 - max(dot(viewN, viewV), 0.0), 2.4);
         float wrapLum = clamp(dot(reflectedLight.directDiffuse, vec3(0.3, 0.59, 0.11)), 0.0, 1.0);
         vec3 hemoglobin = vec3(0.96, 0.42, 0.28);
         reflectedLight.indirectDiffuse += hemoglobin * diffuseColor.rgb * (0.045 + 0.075 * rimSSS) * (0.55 + 0.45 * wrapLum);
       }`
    )
  }
}

export function upgradeCharacterMaterialPBR(mat, tier = 'hero') {
  if (!mat) return mat
  const nm = mat.name || ''
  if (tier === 'crowd') {
    const lite = mat.clone()
    lite.envMapIntensity = Math.min(lite.envMapIntensity ?? 0.52, 0.48)
    return lite
  }
  const base = {
    name: nm,
    color: mat.color,
    map: mat.map,
    roughness: mat.roughness,
    roughnessMap: mat.roughnessMap,
    metalness: mat.metalness,
    metalnessMap: mat.metalnessMap,
    normalMap: mat.normalMap,
    normalScale: mat.normalScale ? mat.normalScale.clone() : new T.Vector2(1, 1),
    side: mat.side,
    alphaTest: mat.alphaTest,
    transparent: mat.transparent,
  }
  if (/Skin/i.test(nm)) {
    const skinMat = new T.MeshPhysicalMaterial({
      ...base,
      sheen: 0.42,
      sheenColor: new T.Color('#ffcab0'),
      sheenRoughness: 0.68,
      clearcoat: 0.08,
      clearcoatRoughness: 0.52,
      normalScale: new T.Vector2(0.18, 0.18),
      envMapIntensity: 0.48,
    })
    attachSkinPseudoSSS(skinMat)
    return skinMat
  }
  if (/Eye/i.test(nm)) {
    return new T.MeshPhysicalMaterial({
      ...base,
      roughness: 0.04,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.4,
    })
  }
  if (/HairCard/i.test(nm)) {
    return new T.MeshPhysicalMaterial({
      ...base,
      alphaTest: 0.34,
      transparent: false,
      side: T.DoubleSide,
      roughness: 0.36,
      sheen: 0.46,
      sheenColor: new T.Color('#6a4a35'),
      sheenRoughness: 0.44,
      envMapIntensity: 0.68,
    })
  }
  if (/Silk|Satin|Brocade/i.test(nm)) {
    return new T.MeshPhysicalMaterial({
      ...base,
      sheen: 0.85,
      sheenColor: new T.Color(/Emerald/i.test(nm) ? '#6eb89f' : '#ffe3cf'),
      sheenRoughness: 0.36,
      iridescence: 0.12,
      envMapIntensity: 0.85,
    })
  }
  if (/Linen|Wool|Vest|Twill/i.test(nm)) {
    return new T.MeshPhysicalMaterial({
      ...base,
      sheen: 0.52,
      sheenColor: new T.Color('#e9dfd1'),
      sheenRoughness: 0.88,
      envMapIntensity: 0.45,
    })
  }
  return mat
}

export function resolveCharacterBones(root) {
  const byName = new Map()
  root.traverse((o) => {
    if (o.isBone || /pelvis|spine|neck|head|hand|arm|hip/i.test(o.name)) {
      byName.set(o.name, o)
    }
  })
  const resolved = {}
  for (const [slot, candidates] of Object.entries(BONE_ALIAS)) {
    for (const c of candidates) {
      if (byName.has(c)) {
        resolved[slot] = byName.get(c)
        break
      }
    }
  }
  return resolved
}

export async function loadSkinnedCharacterGLB(url) {
  if (_skinnedCache.has(url)) return _skinnedCache.get(url)
  const loader = getSkinnedGLTFLoader()
  const promise = new Promise((resolve, reject) => {
    loader.load(url, (gltf) => {
      resolve({
        scene: gltf.scene,
        animations: gltf.animations || [],
        url,
        sharedMats: new Map(),
      })
    }, undefined, reject)
  })
  _skinnedCache.set(url, promise)
  return promise
}

export function cloneSkinnedCharacter(tmpl, opts = {}) {
  const tier = opts.tier || 'hero'
  const tintable = opts.tintable ?? (tier !== 'hero')
  const root = cloneSkinnedHierarchy(tmpl.scene)
  const materials = []
  const localTintMap = new Map()
  const sharedBucketKey = tier === 'crowd' ? 'crowd' : 'pbr'
  if (!tmpl.sharedMats.has(sharedBucketKey)) tmpl.sharedMats.set(sharedBucketKey, new Map())
  const sharedMap = tmpl.sharedMats.get(sharedBucketKey)

  root.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = tier === 'hero'
    o.receiveShadow = true
    o.frustumCulled = false
    const resolveOne = (srcMat) => {
      if (!srcMat) return srcMat
      // Share upgraded Skin/Eye/Hero fabrics across all instances (ZERO duplicate GPU textures!)
      if (!sharedMap.has(srcMat)) {
        sharedMap.set(srcMat, upgradeCharacterMaterialPBR(srcMat, tier))
      }
      const upgraded = sharedMap.get(srcMat)
      if (tintable && TINTABLE_MAT_RE.test(upgraded.name || '')) {
        if (!localTintMap.has(upgraded)) {
          const instMat = upgraded.clone()
          localTintMap.set(upgraded, instMat)
          materials.push(instMat)
        }
        return localTintMap.get(upgraded)
      }
      if (!materials.includes(upgraded)) materials.push(upgraded)
      return upgraded
    }
    o.material = Array.isArray(o.material) ? o.material.map(resolveOne) : resolveOne(o.material)
  })
  const bones = resolveCharacterBones(root)
  const mixer = new T.AnimationMixer(root)
  const actions = {}
  for (const clip of tmpl.animations || []) {
    actions[clip.name] = mixer.clipAction(clip)
  }
  return { root, materials, bones, mixer, actions, animations: tmpl.animations || [] }
}

export function createCharacterLOD(levels, distances = [0, 3.5, 8.0]) {
  const lod = new T.LOD()
  levels.forEach((obj, idx) => {
    if (obj) lod.addLevel(obj, distances[idx] ?? idx * 4.0)
  })
  return lod
}
