// Lightweight, zero-dependency glTF 2.0 binary (.glb) loader for Three.js.
// Supports hierarchical nodes, PBR MeshStandardMaterial, embedded PNG/JPEG textures, and indexed/non-indexed meshes.
import * as T from './three.module.min.js'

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
    const tex = images[t.source]
    if (tex) {
      tex.wrapS = T.RepeatWrapping
      tex.wrapT = T.RepeatWrapping
      tex.anisotropy = 4
    }
    return tex
  })

// Shared procedural woven-linen micro-normal map so 3D GLB clothing & curtains show real tactile fabric weave
let _glbWeaveNormal = null
function getGlbWeaveNormal() {
  if (_glbWeaveNormal) return _glbWeaveNormal
  const w = 128, h = 128
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#8080ff'; ctx.fillRect(0, 0, w, h)
  for (let y = 0; y < h; y += 4) {
    for (let x = 0; x < w; x += 4) {
      const odd = ((x + y) >> 2) & 1
      ctx.fillStyle = odd ? 'rgb(148,128,248)' : 'rgb(108,128,248)'
      ctx.fillRect(x, y, 2, 4)
      ctx.fillStyle = odd ? 'rgb(128,108,248)' : 'rgb(128,148,248)'
      ctx.fillRect(x + 2, y, 2, 4)
    }
  }
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.NoColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(9, 9)
  _glbWeaveNormal = t
  return t
}

// Harmonize overly saturated cartoon GLB colors into authentic sunlit Parisian editorial tones
function refineTone(col, maxSat = 0.36, minL = 0.14, maxL = 0.86) {
  const hsl = { h: 0, s: 0, l: 0 }
  col.getHSL(hsl)
  if (hsl.s > maxSat) hsl.s = maxSat + (hsl.s - maxSat) * 0.25
  hsl.l = Math.max(minL, Math.min(maxL, hsl.l))
  col.setHSL(hsl.h, hsl.s, hsl.l)
  return col
}

  // Build PBR materials (support KHR_materials_unlit for Cycles-baked GI lightmaps + physical sheen for live PBR!)
  const weaveNorm = getGlbWeaveNormal()
  const materials = (json.materials || []).map((m) => {
    const pbr = m.pbrMetallicRoughness || {}
    const bc = pbr.baseColorFactor || [1, 1, 1, 1]
    const isUnlit = !!(m.extensions && m.extensions.KHR_materials_unlit) || (m.name || '').endsWith('_BakedMat')
    if (isUnlit) {
      const um = new T.MeshBasicMaterial({
        name: m.name || '',
        color: new T.Color().setRGB(bc[0], bc[1], bc[2], T.LinearSRGBColorSpace),
        side: m.doubleSided ? T.DoubleSide : T.FrontSide,
        toneMapped: false,
      })
      if (pbr.baseColorTexture) {
        const tex = textures[pbr.baseColorTexture.index]
        if (tex) {
          tex.anisotropy = 8
          um.map = tex
        }
      }
      return um
    }
    const isTrans = m.alphaMode === 'BLEND' || bc[3] < 0.99
    const isMetal = (pbr.metallicFactor ?? 0) > 0.5 || /Mat_(Brass|Mirror|Chrome)/i.test(m.name || '')
    const isGlass = m.name === 'Mat_Glass' || m.name === 'Mat_Crystal'
    const isMilk = m.name === 'Mat_MilkGlass' || m.name === 'Mat_CreamEnamel'
    const isMarble = m.name === 'Mat_Marble'
    const isLeather = m.name === 'Mat_Leather'
    const isFabric = /Mat_(Top|Bottom|Skirt|Linen|Fabric|Curtain|Cloth|Velvet|Dress|Jute|Rattan|Ribbon|Sp)/i.test(m.name || '')
    const isVelvet = /Velvet/i.test(m.name || '')
    const isSkin = m.name === 'Mat_Skin' || m.name === 'Mat_Face'
    const isWood = /Mat_(Wood|Walnut|Oak|Bench)/i.test(m.name || '')
    const rawRough = pbr.roughnessFactor ?? 0.68
    const baseCol = new T.Color().setRGB(bc[0], bc[1], bc[2], T.LinearSRGBColorSpace)
    if (isFabric) refineTone(baseCol, 0.34, 0.16, 0.86)
    else if (!isSkin && !isMetal && !isGlass && !isMilk && m.name !== 'Mat_Face') refineTone(baseCol, 0.40, 0.12, 0.88)

    const matOpts = {
      name: m.name || '',
      color: baseCol,
      roughness: isFabric ? (isVelvet ? 0.82 : 0.88) : isSkin ? 0.62 : isWood ? 0.42 : isMarble ? 0.18 : isLeather ? 0.36 : isMetal ? 0.24 : isMilk ? 0.22 : Math.max(0.42, rawRough),
      metalness: isFabric || isSkin ? 0.0 : isMetal ? Math.max(0.86, pbr.metallicFactor ?? 0.88) : (pbr.metallicFactor ?? 0.0),
      transparent: isTrans,
      opacity: bc[3],
      depthWrite: m.name === 'Mat_Glass' ? false : true,
      side: m.doubleSided ? T.DoubleSide : T.FrontSide,
      envMapIntensity: isGlass ? 1.9 : isMetal ? 1.55 : m.name === 'Mat_Hair' ? 0.55 : isMarble ? 1.25 : isLeather ? 1.05 : isFabric ? 0.50 : isSkin ? 0.42 : 0.78,
    }
    const mat = (isFabric || isSkin)
      ? new T.MeshPhysicalMaterial({
          ...matOpts,
          sheen: isVelvet ? 0.88 : isFabric ? 0.54 : 0.28,
          sheenRoughness: isVelvet ? 0.58 : isFabric ? 0.78 : 0.72,
          sheenColor: new T.Color(isVelvet ? '#a9bfa4' : isFabric ? '#f4ebdc' : '#f7ccb4'),
          ...(isFabric ? { normalMap: weaveNorm, normalScale: new T.Vector2(0.44, 0.44) } : {}),
        })
      : (isMarble || isWood || isLeather || isMilk || isGlass)
      ? new T.MeshPhysicalMaterial({
          ...matOpts,
          clearcoat: isMarble ? 0.55 : isMilk ? 0.48 : isLeather ? 0.40 : isWood ? 0.26 : 0.2,
          clearcoatRoughness: isMarble ? 0.16 : isMilk ? 0.18 : 0.34,
          ...(isGlass ? { transmission: 0.72, ior: 1.48, thickness: 0.03 } : {}),
        })
      : new T.MeshStandardMaterial(matOpts)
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
      if (prim.attributes.TEXCOORD_1 !== undefined) {
        const a = readAccessor(prim.attributes.TEXCOORD_1)
        geo.setAttribute('uv1', new T.BufferAttribute(a.array, a.itemSize, a.normalized))
      }
      if (prim.attributes.COLOR_0 !== undefined) {
        const a = readAccessor(prim.attributes.COLOR_0)
        geo.setAttribute('color', new T.BufferAttribute(a.array, a.itemSize, a.normalized))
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
