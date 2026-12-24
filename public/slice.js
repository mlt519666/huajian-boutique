import * as T from './three.module.min.js'
import { loadGLB, cloneCharacterGLB } from './glb.js'

// =============================================================================
// 1. RENDERER & FILM-GRADE PARISIAN STUDIO LIGHTING SETUP
// =============================================================================
const canvas = document.getElementById('world')
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2))
renderer.setSize(innerWidth, innerHeight, false)
renderer.outputColorSpace = T.SRGBColorSpace
renderer.toneMapping = T.AgXToneMapping || T.ACESFilmicToneMapping
renderer.toneMappingExposure = 0.96
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap

const scene = new T.Scene()
scene.background = new T.Color('#eae1d3')
scene.fog = new T.FogExp2('#eae1d3', 0.0045)

const camera = new T.PerspectiveCamera(54, innerWidth / innerHeight, 0.04, 60)

// Warm sunlit Parisian studio PMREM IBL for live brass, marble clearcoat, walnut sheen & mirrors
function buildParisianEnv(ren) {
  const pmrem = new T.PMREMGenerator(ren)
  const es = new T.Scene()
  es.background = new T.Color('#6b5e4d')
  const addP = (col, mul, w, h, pos, rot) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(mul), side: T.DoubleSide })
    )
    m.position.set(...pos)
    m.rotation.set(...rot)
    es.add(m)
  }
  // Bright sunlit right French windows
  addP('#fff8ea', 5.2, 7.5, 6.5, [6.2, 2.2, 0.2], [0, -Math.PI / 2, 0])
  // Soft warm Parisian ceiling skylight bounce
  addP('#fff1d8', 2.4, 8.0, 8.0, [0, 5.5, 0], [Math.PI / 2, 0, 0])
  // Cream limestone left & back walls
  addP('#efe5d4', 1.65, 8.5, 5.2, [-6.0, 2.2, 0], [0, Math.PI / 2, 0])
  addP('#f3eadb', 1.55, 8.5, 5.2, [0, 2.2, -6.0], [0, 0, 0])
  addP('#f5ecde', 1.75, 8.5, 5.2, [0, 2.2, 6.0], [0, Math.PI, 0])
  // Honey smoked oak floor bounce
  addP('#a67d54', 1.1, 12.0, 12.0, [0, -3.2, 0], [-Math.PI / 2, 0, 0])
  const rt = pmrem.fromScene(es, 0.032)
  pmrem.dispose()
  return rt.texture
}

const studioEnv = buildParisianEnv(renderer)
scene.environment = studioEnv
scene.environmentIntensity = 0.72

// Subtle real-time directional + fill lights preserve the rich Cycles-baked GI lightmap shadows & warm oak contrast!
const hemi = new T.HemisphereLight('#fff5e4', '#7e5f40', 0.16)
scene.add(hemi)

const sun = new T.DirectionalLight('#ffebd0', 0.84)
sun.position.set(7.5, 5.2, -1.8)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.camera.near = 1.0
sun.shadow.camera.far = 18.0
sun.shadow.camera.left = -5.5
sun.shadow.camera.right = 5.5
sun.shadow.camera.top = 5.5
sun.shadow.camera.bottom = -5.5
sun.shadow.bias = -0.0004
scene.add(sun)

const chandLight = new T.PointLight('#ffe0a8', 0.55, 8.5, 1.8)
chandLight.position.set(0.20, 2.55, -0.45)
scene.add(chandLight)

const fittingLight = new T.PointLight('#ffdda2', 0.45, 4.5, 2.0)
fittingLight.position.set(-3.52, 0.92, -2.76)
scene.add(fittingLight)

// =============================================================================
// 2. PHOTOGRAPHIC PBR TEXTURE + CYCLES IRRADIANCE LIGHTMAP LOADER
// =============================================================================
const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy?.() || 8)
const texLoader = new T.TextureLoader()
const loadTex = (url, { srgb = true, repeat = true, flipY = false, channel = 0 } = {}) =>
  new Promise((resolve, reject) => {
    texLoader.load(
      url,
      (t) => {
        t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace
        t.wrapS = t.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping
        t.flipY = flipY
        t.anisotropy = maxAniso
        if (channel > 0) t.channel = channel
        t.needsUpdate = true
        resolve(t)
      },
      undefined,
      reject
    )
  })

const P = 'assets/fleur_pbr/'
const loadSub = document.getElementById('loadSub')
loadSub.textContent = '正在载入 1K 实拍 PBR 材质与 Cycles 光照烘焙图…'

const [
  oakAlb, oakNorm, oakRough,
  plasterAlb, plasterNorm, plasterRough,
  marbleAlb, marbleNorm, marbleRough,
  walnutAlb, walnutNorm, walnutRough,
  linenAlb, linenNorm, linenRough,
  knitAlb, knitNorm, knitRough,
  terraAlb, terraNorm, terraRough,
  velvetAlb, velvetNorm, velvetRough,
  twillAlb, twillNorm, twillRough,
  pleatAlb, pleatNorm, pleatRough,
  jacqAlb, jacqNorm, jacqRough,
  eucTex, juteTex, juteNorm, facadeTex,
  lmShell, lmFurn,
] = await Promise.all([
  loadTex(P + 'oak_herringbone_albedo.jpg'), loadTex(P + 'oak_herringbone_normal.jpg', { srgb: false }), loadTex(P + 'oak_herringbone_rough.jpg', { srgb: false }),
  loadTex(P + 'venetian_plaster_albedo.jpg'), loadTex(P + 'venetian_plaster_normal.jpg', { srgb: false }), loadTex(P + 'venetian_plaster_rough.jpg', { srgb: false }),
  loadTex(P + 'calacatta_marble_albedo.jpg'), loadTex(P + 'calacatta_marble_normal.jpg', { srgb: false }), loadTex(P + 'calacatta_marble_rough.jpg', { srgb: false }),
  loadTex(P + 'walnut_wood_albedo.jpg'), loadTex(P + 'walnut_wood_normal.jpg', { srgb: false }), loadTex(P + 'walnut_wood_rough.jpg', { srgb: false }),
  loadTex(P + 'washed_linen_albedo.jpg'), loadTex(P + 'washed_linen_normal.jpg', { srgb: false }), loadTex(P + 'washed_linen_rough.jpg', { srgb: false }),
  loadTex(P + 'cable_knit_albedo.jpg'), loadTex(P + 'cable_knit_normal.jpg', { srgb: false }), loadTex(P + 'cable_knit_rough.jpg', { srgb: false }),
  loadTex(P + 'terracotta_linen_albedo.jpg'), loadTex(P + 'terracotta_linen_normal.jpg', { srgb: false }), loadTex(P + 'terracotta_linen_rough.jpg', { srgb: false }),
  loadTex(P + 'sage_velvet_albedo.jpg'), loadTex(P + 'sage_velvet_normal.jpg', { srgb: false }), loadTex(P + 'sage_velvet_rough.jpg', { srgb: false }),
  loadTex(P + 'trench_twill_albedo.jpg'), loadTex(P + 'trench_twill_normal.jpg', { srgb: false }), loadTex(P + 'trench_twill_rough.jpg', { srgb: false }),
  loadTex(P + 'ivory_pleat_albedo.jpg'), loadTex(P + 'ivory_pleat_normal.jpg', { srgb: false }), loadTex(P + 'ivory_pleat_rough.jpg', { srgb: false }),
  loadTex(P + 'sage_jacquard_albedo.jpg'), loadTex(P + 'sage_jacquard_normal.jpg', { srgb: false }), loadTex(P + 'sage_jacquard_rough.jpg', { srgb: false }),
  loadTex(P + 'eucalyptus_atlas.png', { repeat: false }),
  loadTex(P + 'jute_rug.png', { repeat: false }), loadTex(P + 'jute_rug_normal.jpg', { srgb: false, repeat: false }),
  loadTex(P + 'paris_facade.jpg', { repeat: false, flipY: true }),
  loadTex(P + 'lm_shell.jpg', { srgb: true, repeat: false, flipY: false, channel: 1 }),
  loadTex(P + 'lm_furniture.jpg', { srgb: true, repeat: false, flipY: false, channel: 1 }),
])

// Track all lightmapped materials & live-reflection mirrors
const lightmappedMats = []
const milkGlassMats = []
const mirrorMats = []

function makeArchMat(matName, isShell, hasUV1 = true) {
  const lm = hasUV1 ? (isShell ? lmShell : lmFurn) : null
  const lmIntensity = isShell ? 1.28 : 1.18

  const register = (m) => {
    if (m.lightMap) lightmappedMats.push({ mat: m, baseLm: m.lightMapIntensity })
    return m
  }

  switch (matName) {
    case 'Mat_OakHerringbone':
      return register(new T.MeshPhysicalMaterial({
        color: '#dfcbb2', map: oakAlb, normalMap: oakNorm, normalScale: new T.Vector2(0.72, 0.72),
        roughnessMap: oakRough, roughness: 0.74, metalness: 0.0,
        clearcoat: 0.28, clearcoatRoughness: 0.30,
        lightMap: lm, lightMapIntensity: lmIntensity * 1.12, envMapIntensity: 0.92,
      }))
    case 'Mat_VenetianPlaster':
      return register(new T.MeshStandardMaterial({
        color: '#f2eadc', map: plasterAlb, normalMap: plasterNorm, normalScale: new T.Vector2(0.52, 0.52),
        roughnessMap: plasterRough, roughness: 0.92, metalness: 0.0,
        lightMap: lm, lightMapIntensity: lmIntensity * 1.08, envMapIntensity: 0.35,
      }))
    case 'Mat_CeilingPlaster':
      return register(new T.MeshStandardMaterial({
        color: '#f7f2e8', normalMap: plasterNorm, normalScale: new T.Vector2(0.22, 0.22),
        roughness: 0.92, metalness: 0.0,
        lightMap: lm, lightMapIntensity: lmIntensity * 1.10, envMapIntensity: 0.35,
      }))
    case 'Mat_TrimCream':
      return register(new T.MeshStandardMaterial({
        color: '#f5efe4', roughness: 0.48, metalness: 0.0,
        lightMap: lm, lightMapIntensity: lmIntensity * 1.06, envMapIntensity: 0.55,
      }))
    case 'Mat_CalacattaMarble':
      return register(new T.MeshPhysicalMaterial({
        map: marbleAlb, normalMap: marbleNorm, normalScale: new T.Vector2(0.26, 0.26),
        roughnessMap: marbleRough, roughness: 0.52, metalness: 0.0,
        clearcoat: 0.45, clearcoatRoughness: 0.20,
        lightMap: lm, lightMapIntensity: lmIntensity * 1.04, envMapIntensity: 1.05,
      }))
    case 'Mat_WalnutWood':
      return register(new T.MeshPhysicalMaterial({
        map: walnutAlb, normalMap: walnutNorm, normalScale: new T.Vector2(0.58, 0.58),
        roughnessMap: walnutRough, roughness: 0.68, metalness: 0.0,
        clearcoat: 0.24, clearcoatRoughness: 0.36,
        lightMap: lm, lightMapIntensity: lmIntensity * 1.05, envMapIntensity: 0.82,
      }))
    case 'Mat_BrushedBrass':
      return new T.MeshStandardMaterial({
        color: '#d4ae64', roughness: 0.22, metalness: 0.94, envMapIntensity: 1.75,
      })
    case 'Mat_AntiqueBrass':
      return new T.MeshStandardMaterial({
        color: '#a88446', roughness: 0.32, metalness: 0.90, envMapIntensity: 1.55,
      })
    case 'Mat_MilkGlass': {
      const m = new T.MeshPhysicalMaterial({
        color: '#fff9ed', emissive: new T.Color('#ffe0a2'), emissiveIntensity: 1.35,
        roughness: 0.16, metalness: 0.0, clearcoat: 0.5, clearcoatRoughness: 0.18,
      })
      milkGlassMats.push(m)
      return m
    }
    case 'Mat_Mirror': {
      const m = new T.MeshPhysicalMaterial({
        color: '#f2f0ea', roughness: 0.03, metalness: 0.96, clearcoat: 0.65, clearcoatRoughness: 0.04, envMapIntensity: 1.35,
      })
      mirrorMats.push(m)
      return m
    }
    case 'Mat_DarkGlass':
      return new T.MeshPhysicalMaterial({
        color: '#1b2220', roughness: 0.08, metalness: 0.15, clearcoat: 0.85, clearcoatRoughness: 0.08,
      })
    case 'Mat_WroughtIron':
      return new T.MeshStandardMaterial({
        color: '#26282a', roughness: 0.46, metalness: 0.72, envMapIntensity: 1.1,
      })
    case 'Mat_EmeraldWall':
      return register(new T.MeshStandardMaterial({
        color: '#1d4439', normalMap: plasterNorm, normalScale: new T.Vector2(0.28, 0.28),
        roughness: 0.82, metalness: 0.0,
        lightMap: lm, lightMapIntensity: lmIntensity * 1.05, envMapIntensity: 0.48,
      }))
    case 'Mat_SageEnamel':
      return register(new T.MeshPhysicalMaterial({
        color: '#8ca38c', roughness: 0.26, metalness: 0.08, clearcoat: 0.45, clearcoatRoughness: 0.22,
        lightMap: lm, lightMapIntensity: lmIntensity, envMapIntensity: 1.0,
      }))
    case 'Mat_Stoneware':
      return register(new T.MeshStandardMaterial({
        color: '#eae2d4', normalMap: plasterNorm, normalScale: new T.Vector2(0.35, 0.35),
        roughness: 0.74, metalness: 0.0,
        lightMap: lm, lightMapIntensity: lmIntensity * 1.04, envMapIntensity: 0.55,
      }))
    case 'Mat_LeatherTaupe':
      return register(new T.MeshPhysicalMaterial({
        color: '#bfa88f', roughness: 0.44, metalness: 0.02, clearcoat: 0.22, clearcoatRoughness: 0.40,
        lightMap: lm, lightMapIntensity: lmIntensity, envMapIntensity: 0.85,
      }))
    case 'Mat_CreamPaper':
      return register(new T.MeshStandardMaterial({
        color: '#f7f0e3', roughness: 0.82, lightMap: lm, lightMapIntensity: lmIntensity,
      }))
    case 'Mat_LinenCream':
      return register(new T.MeshPhysicalMaterial({
        map: linenAlb, normalMap: linenNorm, normalScale: new T.Vector2(0.55, 0.55),
        roughnessMap: linenRough, roughness: 0.92, sheen: 0.48, sheenRoughness: 0.82, sheenColor: new T.Color('#f7efe0'),
        lightMap: lm, lightMapIntensity: lmIntensity * 1.04, envMapIntensity: 0.45,
      }))
    case 'Mat_LinenOat':
      return register(new T.MeshPhysicalMaterial({
        color: '#dfd2be', map: linenAlb, normalMap: linenNorm, normalScale: new T.Vector2(0.55, 0.55),
        roughnessMap: linenRough, roughness: 0.92, sheen: 0.45, sheenRoughness: 0.82, sheenColor: new T.Color('#efe4d0'),
        lightMap: lm, lightMapIntensity: lmIntensity * 1.04, envMapIntensity: 0.45,
      }))
    case 'Mat_LinenSage':
      return register(new T.MeshPhysicalMaterial({
        color: '#a9baa2', map: linenAlb, normalMap: linenNorm, normalScale: new T.Vector2(0.55, 0.55),
        roughnessMap: linenRough, roughness: 0.92, sheen: 0.48, sheenRoughness: 0.80, sheenColor: new T.Color('#d2dfd0'),
        lightMap: lm, lightMapIntensity: lmIntensity * 1.04, envMapIntensity: 0.45,
      }))
    case 'Mat_TerracottaLinen':
      return register(new T.MeshPhysicalMaterial({
        map: terraAlb, normalMap: terraNorm, normalScale: new T.Vector2(0.62, 0.62),
        roughnessMap: terraRough, roughness: 0.90, sheen: 0.45, sheenRoughness: 0.80, sheenColor: new T.Color('#e3a78f'),
        lightMap: lm, lightMapIntensity: lmIntensity, envMapIntensity: 0.45,
      }))
    case 'Mat_CableKnit':
      return register(new T.MeshPhysicalMaterial({
        map: knitAlb, normalMap: knitNorm, normalScale: new T.Vector2(0.85, 0.85),
        roughnessMap: knitRough, roughness: 0.96, sheen: 0.58, sheenRoughness: 0.86, sheenColor: new T.Color('#f5ede0'),
        lightMap: lm, lightMapIntensity: lmIntensity * 1.04, envMapIntensity: 0.42,
      }))
    case 'Mat_Eucalyptus':
      return new T.MeshStandardMaterial({
        map: eucTex, alphaTest: 0.36, side: T.DoubleSide, roughness: 0.72, metalness: 0.0, envMapIntensity: 0.55,
      })
    case 'Mat_JuteRug':
      return register(new T.MeshStandardMaterial({
        map: juteTex, normalMap: juteNorm, normalScale: new T.Vector2(0.75, 0.75),
        alphaTest: 0.32, roughness: 0.96, metalness: 0.0,
        lightMap: lm, lightMapIntensity: lmIntensity * 1.05, envMapIntensity: 0.32,
      }))
    default:
      return register(new T.MeshStandardMaterial({
        color: '#e8e0d2', roughness: 0.75, lightMap: lm, lightMapIntensity: lmIntensity,
      }))
  }
}

// =============================================================================
// 3. LOAD ARCHVIZ BOUTIQUE GLB + PARISIAN COURTYARD EXTERIOR + VOLUMETRIC RAYS
// =============================================================================
loadSub.textContent = '正在装配法式拱门大厅、试衣沙龙与裁缝工坊…'
const boutiqueRoot = await loadGLB('models/fleur_archviz_v2.glb?v=2')

const matCache = new Map()
let eucMesh = null
let sewWheel = null
const clickableZones = []

boutiqueRoot.traverse((o) => {
  if (!o.isMesh) return
  const name = o.name || ''
  const isShell = name.startsWith('Shell_') || name.startsWith('Molding_') || name.startsWith('Skirting_')
  const hasUV1 = !!o.geometry.attributes.uv1
  const rawMatName = o.material?.name || 'default'
  const key = rawMatName + (isShell ? ':S' : hasUV1 ? ':F' : ':N')
  if (!matCache.has(key)) matCache.set(key, makeArchMat(rawMatName, isShell, hasUV1))
  o.material = matCache.get(key)
  if (!isShell && rawMatName !== 'Mat_JuteRug' && rawMatName !== 'Mat_Eucalyptus') {
    o.castShadow = true
    o.receiveShadow = true
  } else {
    o.receiveShadow = true
  }
  if (name.includes('Eucalyptus')) eucMesh = o
  if (name.includes('Sew_Wheel')) sewWheel = o
  if (name.startsWith('Counter_') || name.startsWith('POS_')) {
    o.userData.interact = { type: 'counter' }
    clickableZones.push(o)
  } else if (name.startsWith('Sew_') || name.startsWith('Atelier_')) {
    o.userData.interact = { type: 'atelier' }
    clickableZones.push(o)
  } else if (name.startsWith('Island_')) {
    o.userData.interact = { type: 'island' }
    clickableZones.push(o)
  }
})
scene.add(boutiqueRoot)

// Bright sunlit Parisian Haussmann limestone facade seen OUTSIDE the 2 tall arched right French windows!
// (Real 3D parallax as you walk across the boutique!)
const facadePlane = new T.Mesh(
  new T.PlaneGeometry(14.5, 8.2),
  new T.MeshBasicMaterial({ map: facadeTex, color: new T.Color('#fffcf5') })
)
facadePlane.position.set(8.6, 2.55, 0.25)
facadePlane.rotation.y = -Math.PI / 2
scene.add(facadePlane)

// Subtle glass window reflection panes inside the two right arched windows
const glassMat = new T.MeshPhysicalMaterial({
  color: '#f5fbff', transparent: true, opacity: 0.11, roughness: 0.06, metalness: 0.08,
  envMapIntensity: 1.6, depthWrite: false,
})
for (const wz of [-1.55, 1.85]) {
  const gp = new T.Mesh(new T.PlaneGeometry(1.48, 2.65), glassMat)
  gp.position.set(4.06, 1.84, wz)
  gp.rotation.y = -Math.PI / 2
  scene.add(gp)
}

// Volumetric Tyndall Afternoon Sunbeams streaming diagonally from the 2 tall arched right French windows!
function makeSunbeam(zCenter) {
  const geo = new T.PlaneGeometry(3.8, 2.6)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: {
      uColor: { value: new T.Color('#ffe8bc') },
      uOpacity: { value: 0.12 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float fadeX = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.45, 1.0, vUv.x));
        float fadeY = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float streak = 0.78 + 0.22 * sin(vUv.y * 14.0 + uTime * 0.35);
        float a = fadeX * fadeY * streak * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  })
  const m = new T.Mesh(geo, mat)
  m.position.set(2.35, 1.48, zCenter)
  m.rotation.set(0.18, 0.22, 0.56)
  scene.add(m)
  return m
}
const sunbeams = [makeSunbeam(-1.45), makeSunbeam(1.75)]

// Floating golden dust motes drifting lazily through the afternoon sunbeams
const moteCount = 110
const motePos = new Float32Array(moteCount * 3)
const moteSeed = new Float32Array(moteCount)
for (let i = 0; i < moteCount; i++) {
  motePos[i * 3] = -0.2 + Math.random() * 4.0
  motePos[i * 3 + 1] = 0.45 + Math.random() * 2.55
  motePos[i * 3 + 2] = -2.6 + Math.random() * 5.0
  moteSeed[i] = Math.random() * 100
}
const moteGeo = new T.BufferGeometry()
moteGeo.setAttribute('position', new T.BufferAttribute(motePos, 3))
// Soft radial circular bokeh glow sprite for golden dust motes (no harsh squares!)
const moteCvs = document.createElement('canvas'); moteCvs.width = 32; moteCvs.height = 32
const mctx = moteCvs.getContext('2d')
const mg = mctx.createRadialGradient(16, 16, 1, 16, 16, 15)
mg.addColorStop(0, 'rgba(255,248,224,1)')
mg.addColorStop(0.45, 'rgba(255,238,196,0.45)')
mg.addColorStop(1, 'rgba(255,238,196,0)')
mctx.fillStyle = mg; mctx.fillRect(0, 0, 32, 32)
const moteSprite = new T.CanvasTexture(moteCvs)
const moteMat = new T.PointsMaterial({
  map: moteSprite, color: '#fff3d4', size: 0.036, transparent: true, opacity: 0.52,
  depthWrite: false, blending: T.AdditiveBlending,
})
const motes = new T.Points(moteGeo, moteMat)
scene.add(motes)

// =============================================================================
// 4. INTERACTIVE 3D CURVED SAGE-VELVET FITTING CURTAIN (IMAGE #4 PANEL 02!)
// =============================================================================
const curtainGroup = new T.Group()
scene.add(curtainGroup)
const curtainMat = new T.MeshPhysicalMaterial({
  map: velvetAlb, normalMap: velvetNorm, normalScale: new T.Vector2(0.75, 0.75),
  roughnessMap: velvetRough, roughness: 0.84, metalness: 0.0,
  sheen: 0.92, sheenRoughness: 0.52, sheenColor: new T.Color('#a7bfa7'),
  side: T.DoubleSide, envMapIntensity: 0.55,
})

function buildPleatedVelvetPanel(side) {
  const segU = 30, segV = 18
  const geo = new T.BufferGeometry()
  const positions = new Float32Array((segU + 1) * (segV + 1) * 3)
  const uvs = new Float32Array((segU + 1) * (segV + 1) * 2)
  const indices = []
  for (let v = 0; v <= segV; v++) {
    for (let u = 0; u <= segU; u++) {
      const idx = (v * (segU + 1) + u)
      uvs[idx * 2] = (u / segU) * 2.2
      uvs[idx * 2 + 1] = (v / segV) * 2.6
    }
  }
  for (let v = 0; v < segV; v++) {
    for (let u = 0; u < segU; u++) {
      const a = v * (segU + 1) + u
      const b = a + 1
      const c = a + (segU + 1)
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  geo.setAttribute('position', new T.BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  const mesh = new T.Mesh(geo, curtainMat)
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.userData.interact = { type: 'curtain' }
  clickableZones.push(mesh)
  curtainGroup.add(mesh)
  return { mesh, geo, segU, segV, side }
}

const velvetPanels = [buildPleatedVelvetPanel('left'), buildPleatedVelvetPanel('right')]
let curtainClosed = 0.0 // 0 = gracefully parted & tied back like Image #4, 1 = drawn closed!
let curtainTarget = 0.0

function updateVelvetCurtains(time) {
  // Blender corner (-3.72, 3.85) -> Three.js (-3.72, z=-3.85), arc radius 1.28, angle from 0 (+X) to +pi/2 (+Z)
  const ax = -3.72, az = -3.85, arcR = 1.28
  for (const p of velvetPanels) {
    const pos = p.geo.attributes.position
    const isLeft = p.side === 'left'
    const span = 0.24 + curtainClosed * 0.25 // fraction of quarter-circle arc
    const aStart = isLeft ? 0.04 : (Math.PI * 0.5 - 0.04 - span * Math.PI * 0.5)
    const aEnd = isLeft ? (0.04 + span * Math.PI * 0.5) : (Math.PI * 0.5 - 0.04)
    const tieStrength = (1.0 - curtainClosed) * 0.14
    for (let vi = 0; vi <= p.segV; vi++) {
      const vt = vi / p.segV // 0 = top rod y=2.76, 1 = floor y=0.03
      const y = 2.75 - vt * 2.72
      // Tie-back waist pinch around vt = 0.58 when parted!
      const pinch = Math.exp(-Math.pow((vt - 0.58) / 0.20, 2)) * tieStrength
      for (let ui = 0; ui <= p.segU; ui++) {
        const ut = ui / p.segU
        let ang = aStart + (aEnd - aStart) * ut
        // Pull inner edge outward when tied back
        if (isLeft) ang -= pinch * ut * 1.15
        else ang += pinch * (1.0 - ut) * 1.15
        const pleat = Math.sin(ut * Math.PI * 10.0) * (0.042 + 0.014 * (1.0 - curtainClosed))
        const breeze = Math.sin(time * 1.3 + ut * 5.0 + vt * 2.0) * 0.009 * vt
        const r = arcR + pleat + breeze
        const x = ax + r * Math.cos(ang)
        const z = az + r * Math.sin(ang)
        const idx = vi * (p.segU + 1) + ui
        pos.setXYZ(idx, x, y, z)
      }
    }
    pos.needsUpdate = true
    p.geo.computeVertexNormals()
  }
}

// =============================================================================
// 5. 24 LIVE SWAYING SCULPTED 3D GARMENTS ACROSS ALL 4 ARCHED NICHES!
// =============================================================================
loadSub.textContent = '正在挂放 24 件高精定制成衣与 Cycles AO 质感…'
const garmentsPack = await loadGLB('models/fleur_garments_v2.glb?v=7')

// Curated Apparel Catalog — EVERY garment has its own bespoke macro photographic PBR set + Cycles Vertex-AO!
const CATALOG = [
  {
    key: 'Garment_TerracottaFloral', name: '碎花刺绣亚麻短衫', en: 'Embroidered Linen Top',
    fabric: '水洗赤陶亚麻 · 植物手绣', cost: 42, price: 148, stock: 5,
    swatch: P + 'terracotta_linen_albedo.jpg',
    makeMat: () => new T.MeshPhysicalMaterial({
      map: terraAlb, normalMap: terraNorm, normalScale: new T.Vector2(1.18, 1.18),
      roughnessMap: terraRough, roughness: 0.90, sheen: 0.62, sheenRoughness: 0.76, sheenColor: new T.Color('#ebb49d'),
      vertexColors: true, side: T.DoubleSide, envMapIntensity: 0.52,
    }),
  },
  {
    key: 'Garment_LinenMidi', name: '南法亚麻连衣裙', en: 'Linen Midi',
    fabric: '法国天然亚麻 · 衬衫领珍珠扣系带', cost: 62, price: 168, stock: 6,
    swatch: P + 'washed_linen_albedo.jpg',
    makeMat: () => new T.MeshPhysicalMaterial({
      color: '#f5efe4', map: linenAlb, normalMap: linenNorm, normalScale: new T.Vector2(1.12, 1.12),
      roughnessMap: linenRough, roughness: 0.92, sheen: 0.58, sheenRoughness: 0.80, sheenColor: new T.Color('#fcf5e8'),
      vertexColors: true, side: T.DoubleSide, envMapIntensity: 0.48,
    }),
  },
  {
    key: 'Garment_CableCardigan', name: '绞花粗针织开衫', en: 'Cable Knit Cardigan',
    fabric: '美利奴羊毛 · V领罗纹琥珀扣', cost: 58, price: 188, stock: 4,
    swatch: P + 'cable_knit_albedo.jpg',
    makeMat: () => new T.MeshPhysicalMaterial({
      map: knitAlb, normalMap: knitNorm, normalScale: new T.Vector2(1.32, 1.32),
      roughnessMap: knitRough, roughness: 0.96, sheen: 0.68, sheenRoughness: 0.85, sheenColor: new T.Color('#f8f0e2'),
      vertexColors: true, side: T.DoubleSide, envMapIntensity: 0.44,
    }),
  },
  {
    key: 'Garment_PleatedDress', name: '象牙白细百褶长裙', en: 'Ivory Pleated Dress',
    fabric: '真丝微绉雪纺 · 48道立体刀褶', cost: 54, price: 178, stock: 5,
    swatch: P + 'ivory_pleat_albedo.jpg',
    makeMat: () => new T.MeshPhysicalMaterial({
      map: pleatAlb, normalMap: pleatNorm, normalScale: new T.Vector2(1.42, 1.42),
      roughnessMap: pleatRough, roughness: 0.80, sheen: 0.68, sheenRoughness: 0.66, sheenColor: new T.Color('#faf4e8'),
      vertexColors: true, side: T.DoubleSide, envMapIntensity: 0.58,
    }),
  },
  {
    key: 'Garment_CamelTrench', name: '经典双排扣风衣', en: 'Camel Trench Coat',
    fabric: '高支45°卡其斜纹棉 · 戗驳领玳瑁扣腰带', cost: 78, price: 248, stock: 3,
    swatch: P + 'trench_twill_albedo.jpg',
    makeMat: () => new T.MeshPhysicalMaterial({
      map: twillAlb, normalMap: twillNorm, normalScale: new T.Vector2(1.22, 1.22),
      roughnessMap: twillRough, roughness: 0.78, sheen: 0.48, sheenRoughness: 0.72, sheenColor: new T.Color('#e6d2b5'),
      vertexColors: true, side: T.DoubleSide, envMapIntensity: 0.54,
    }),
  },
  {
    key: 'Garment_SageVest', name: '青瓷提花盘扣马甲', en: 'Sage Jacquard Vest',
    fabric: '新中式青瓷提花织锦 · 立领手工盘扣', cost: 46, price: 136, stock: 4,
    swatch: P + 'sage_jacquard_albedo.jpg',
    makeMat: () => new T.MeshPhysicalMaterial({
      map: jacqAlb, normalMap: jacqNorm, normalScale: new T.Vector2(1.28, 1.28),
      roughnessMap: jacqRough, roughness: 0.76, sheen: 0.64, sheenRoughness: 0.64, sheenColor: new T.Color('#c8d9c5'),
      vertexColors: true, side: T.DoubleSide, envMapIntensity: 0.56,
    }),
  },
]

const hangerWalnutMat = new T.MeshPhysicalMaterial({
  map: walnutAlb, normalMap: walnutNorm, normalScale: new T.Vector2(0.75, 0.75),
  roughnessMap: walnutRough, roughness: 0.42, clearcoat: 0.34, clearcoatRoughness: 0.28,
  vertexColors: true, envMapIntensity: 0.92,
})
const hangerBrassMat = new T.MeshStandardMaterial({
  color: '#d8b36a', roughness: 0.18, metalness: 0.95, envMapIntensity: 1.85,
})
const hornBtnMat = new T.MeshPhysicalMaterial({
  color: '#432717', roughness: 0.18, metalness: 0.04, clearcoat: 0.85, clearcoatRoughness: 0.14,
  vertexColors: true, envMapIntensity: 1.25,
})
const pearlBtnMat = new T.MeshPhysicalMaterial({
  color: '#f7f1e6', roughness: 0.14, metalness: 0.06, clearcoat: 0.90, clearcoatRoughness: 0.10,
  iridescence: 0.45, vertexColors: true, envMapIntensity: 1.35,
})
const sageKnotMat = new T.MeshPhysicalMaterial({
  color: '#6e866c', map: jacqAlb, normalMap: jacqNorm, normalScale: new T.Vector2(0.9, 0.9),
  roughness: 0.68, sheen: 0.72, sheenColor: new T.Color('#bcd1b9'), vertexColors: true,
})

// Extract garment templates by name
const garmentTemplates = new Map()
for (const child of garmentsPack.children) {
  garmentTemplates.set(child.name, child)
}

function assignGarmentMaterials(g, clothMat, interactiveInfo = null) {
  g.traverse((o) => {
    if (!o.isMesh) return
    const mn = o.material?.name || ''
    if (mn === 'Mat_WalnutWood') o.material = hangerWalnutMat
    else if (mn === 'Mat_BrushedBrass') o.material = hangerBrassMat
    else if (mn === 'Mat_HornButton') o.material = hornBtnMat
    else if (mn === 'Mat_PearlButton') o.material = pearlBtnMat
    else if (mn === 'Mat_SageKnot') o.material = sageKnotMat
    else o.material = clothMat
    o.castShadow = true
    o.receiveShadow = true
    if (interactiveInfo) {
      o.userData.interact = interactiveInfo
      clickableZones.push(o)
    }
  })
}

function createGarmentInstance(itemIdx) {
  const item = CATALOG[itemIdx]
  const tpl = garmentTemplates.get(item.key)
  const g = tpl.clone(true)
  assignGarmentMaterials(g, item.makeMat(), { type: 'garment', itemIdx, root: g })
  return g
}

// Hang 24 lush curated garments across the 3 back arches + 1 right sunlit arch!
// Blender Y = +4.12 -> Three.js Z = -4.12; rod height = 1.94m!
const hangingGarments = []
const backNichePlans = [
  { x: -1.75, items: [1, 3, 2, 0, 4, 1] },
  { x: 0.00,  items: [4, 1, 2, 5, 3, 1] },
  { x: 1.75,  items: [3, 0, 1, 2, 4, 5] },
]
for (const niche of backNichePlans) {
  niche.items.forEach((itemIdx, i) => {
    const g = createGarmentInstance(itemIdx)
    const gx = niche.x - 0.50 + i * 0.20
    g.position.set(gx, 1.94, -4.12)
    // Slight angled turn so each garment shows its 3D sculpted drape (like real curated racks!)
    const baseYaw = 0.62 + (i % 3 - 1) * 0.14
    g.rotation.y = baseYaw
    scene.add(g)
    hangingGarments.push({
      group: g, baseYaw, swayVel: 0, swayAng: 0,
      phase: Math.random() * 6.28, itemIdx,
    })
  })
}
// Right sunlit arched niche (Blender X=4.00, Y=-0.15 -> Three.js X=4.00, Z=+0.15), with hero Linen Midi right in front!
const rightItems = [4, 2, 3, 0, 5, 1]
rightItems.forEach((itemIdx, i) => {
  const g = createGarmentInstance(itemIdx)
  const gz = -0.38 + i * 0.175
  g.position.set(4.00, 1.94, gz)
  // Last garment (Linen Midi!) faces gently toward the room just like Image #1!
  const baseYaw = i === rightItems.length - 1 ? -Math.PI * 0.48 : -Math.PI * 0.5 + 0.52
  g.rotation.y = baseYaw
  scene.add(g)
  hangingGarments.push({
    group: g, baseYaw, swayVel: 0, swayAng: 0,
    phase: Math.random() * 6.28, itemIdx,
  })
})

// =============================================================================
// 6. LIVING ANIMATED CUSTOMER BROWSING THE MARBLE ISLAND (IMAGE #1!)
// =============================================================================
// Keep boutique 100% unified at photorealistic architectural quality (no low-poly cartoon doll!)
const customer = null

// One-shot real-scene CubeCamera capture so the tall arched brass mirrors reflect the ACTUAL 3D boutique!
if (mirrorMats.length > 0) {
  const cubeRT = new T.WebGLCubeRenderTarget(256, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter })
  const cubeCam = new T.CubeCamera(0.15, 25, cubeRT)
  cubeCam.position.set(-2.15, 1.55, -1.55)
  scene.add(cubeCam)
  cubeCam.update(renderer, scene)
  scene.remove(cubeCam)
  for (const mm of mirrorMats) {
    mm.envMap = cubeRT.texture
    mm.needsUpdate = true
  }
}

// =============================================================================
// 7. INTERACTIVE LIVE 3D GARMENT TACTILE INSPECTOR (STUDIO-GRADE RAKING LIGHT!)
// =============================================================================
const inspectCanvas = document.getElementById('inspectCanvas')
const inspectUI = document.getElementById('inspectUI')
const insRenderer = new T.WebGLRenderer({ canvas: inspectCanvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
insRenderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2))
insRenderer.setSize(innerWidth, innerHeight, false)
insRenderer.outputColorSpace = T.SRGBColorSpace
insRenderer.toneMapping = T.AgXToneMapping || T.ACESFilmicToneMapping
insRenderer.toneMappingExposure = 1.06
insRenderer.shadowMap.enabled = true
insRenderer.shadowMap.type = T.PCFShadowMap

const insScene = new T.Scene()
insScene.environment = buildParisianEnv(insRenderer)
insScene.environmentIntensity = 0.78
// Studio fashion photography 3-point raking light so every twill rib, cable knit, lapel shadow & horn button POPS!
insScene.add(new T.HemisphereLight('#fff9ee', '#7e6348', 0.62))
const insSun = new T.DirectionalLight('#fff0d6', 2.45)
insSun.position.set(2.8, 1.9, 2.0)
insSun.castShadow = true
insSun.shadow.mapSize.set(1024, 1024)
insSun.shadow.bias = -0.0005
insScene.add(insSun)
const insFill = new T.DirectionalLight('#e8eff8', 0.55)
insFill.position.set(-2.4, 0.8, 1.6)
insScene.add(insFill)
const insRim = new T.DirectionalLight('#ffe0ad', 1.15)
insRim.position.set(-1.6, 1.8, -2.2)
insScene.add(insRim)

const insCam = new T.PerspectiveCamera(36, innerWidth / innerHeight, 0.05, 10)
insCam.position.set(0, -0.34, 1.56)
insCam.lookAt(0, -0.36, 0)

let inspectOpen = false
let inspectIdx = 0
let insGroup = null
let insClothMesh = null
let insBasePos = null
let insRotY = 0.08, insRotX = 0.04, insTargetRotY = 0.08, insTargetRotX = 0.04
const pinch = { active: false, u: 0, v: 0, pullX: 0, pullY: 0, pullZ: 0, currX: 0, currY: 0, currZ: 0 }

function loadInspectGarment(idx) {
  inspectIdx = idx
  const item = CATALOG[idx]
  if (insGroup) insScene.remove(insGroup)
  const tpl = garmentTemplates.get(item.key)
  insGroup = tpl.clone(true)
  const clothMat = item.makeMat()
  insClothMesh = null
  insBasePos = null
  insGroup.traverse((o) => {
    if (!o.isMesh) return
    const mn = o.material?.name || ''
    if (mn === 'Mat_WalnutWood') o.material = hangerWalnutMat
    else if (mn === 'Mat_BrushedBrass') o.material = hangerBrassMat
    else if (mn === 'Mat_HornButton') o.material = hornBtnMat
    else if (mn === 'Mat_PearlButton') o.material = pearlBtnMat
    else if (mn === 'Mat_SageKnot') o.material = sageKnotMat
    else {
      o.geometry = o.geometry.clone()
      o.material = clothMat
      if (o.name.includes('Cloth')) {
        insClothMesh = o
        insBasePos = new Float32Array(o.geometry.attributes.position.array)
      }
    }
    o.castShadow = true
    o.receiveShadow = true
  })
  // Frame vertical hanging garment right in the center like Image #2 close-up (curved brass hook + full hem visible!)
  const isLong = item.key === 'Garment_LinenMidi' || item.key === 'Garment_PleatedDress' || item.key === 'Garment_CamelTrench'
  insGroup.scale.setScalar(isLong ? 0.72 : 1.02)
  insGroup.position.set(0, isLong ? 0.09 : -0.01, 0)
  insScene.add(insGroup)
  insTargetRotY = 0.08
  insTargetRotX = 0.04

  document.getElementById('insName').textContent = `${item.name} · ${item.en}`
  document.getElementById('insSub').textContent = `${item.fabric} · 在架 ${item.stock} 件`
  document.getElementById('insPrice').textContent = `¥ ${item.price}`
  renderInspectSwatches()
}

function renderInspectSwatches() {
  const el = document.getElementById('insSwatches')
  el.innerHTML = CATALOG.map((c, i) =>
    `<button class="${i === inspectIdx ? 'on' : ''}" data-si="${i}">${c.name.slice(0, 4)}</button>`
  ).join('')
}
document.getElementById('insSwatches').addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (b) loadInspectGarment(+b.dataset.si)
})

function openInspect(idx = 0) {
  inspectOpen = true
  loadInspectGarment(idx)
  inspectCanvas.style.display = 'block'
  inspectUI.classList.add('open')
  canvas.classList.add('bokeh')
  document.getElementById('tags').style.opacity = '0'
  document.querySelector('.hudTop').style.opacity = '0'
  document.querySelector('.hudTop').style.pointerEvents = 'none'
  document.querySelector('.dock').style.display = 'none'
  document.getElementById('pad').style.display = 'none'
  document.querySelector('.hint').style.display = 'none'
}
function closeInspect() {
  inspectOpen = false
  inspectCanvas.style.display = 'none'
  inspectUI.classList.remove('open')
  canvas.classList.remove('bokeh')
  document.getElementById('tags').style.opacity = '1'
  document.querySelector('.hudTop').style.opacity = '1'
  document.querySelector('.hudTop').style.pointerEvents = ''
  document.querySelector('.dock').style.display = ''
  document.getElementById('pad').style.display = ''
  document.querySelector('.hint').style.display = ''
}
document.getElementById('insClose').onclick = closeInspect
document.getElementById('btnInspect').onclick = () => openInspect(0)

// Interactive cloth pinch-and-ripple + 360° hanger rotation on inspectCanvas!
let insDrag = null
inspectCanvas.addEventListener('pointerdown', (e) => {
  inspectCanvas.setPointerCapture(e.pointerId)
  const ny = e.clientY / innerHeight
  const nx = e.clientX / innerWidth
  // Lower/middle region directly pinches & ripples the 3D cloth hem (Image #2 tactile feel!); outer/upper spins 360°
  const isClothPinch = ny > 0.42 && ny < 0.84 && nx > 0.28 && nx < 0.72
  insDrag = { mode: isClothPinch ? 'pinch' : 'spin', lx: e.clientX, ly: e.clientY, sx: e.clientX, sy: e.clientY }
  if (isClothPinch) {
    pinch.active = true
    pinch.u = (nx - 0.5) * 0.65
    pinch.v = -(ny - 0.34) * 1.15
  }
})
inspectCanvas.addEventListener('pointermove', (e) => {
  if (!insDrag) return
  const dx = e.clientX - insDrag.lx
  const dy = e.clientY - insDrag.ly
  insDrag.lx = e.clientX
  insDrag.ly = e.clientY
  if (insDrag.mode === 'spin') {
    insTargetRotY += dx * 0.011
    insTargetRotX = Math.max(-0.45, Math.min(0.45, insTargetRotX + dy * 0.008))
  } else {
    pinch.pullX = Math.max(-0.18, Math.min(0.18, (e.clientX - insDrag.sx) * 0.0009))
    pinch.pullY = Math.max(-0.12, Math.min(0.18, -(e.clientY - insDrag.sy) * 0.0011))
    pinch.pullZ = 0.14
  }
})
const endInsDrag = () => {
  insDrag = null
  pinch.active = false
  pinch.pullX = pinch.pullY = pinch.pullZ = 0
}
inspectCanvas.addEventListener('pointerup', endInsDrag)
inspectCanvas.addEventListener('pointercancel', endInsDrag)

function updateInspectCloth(time, dt) {
  if (!inspectOpen || !insGroup) return
  const k = 1 - Math.exp(-8.0 * dt)
  insRotY += (insTargetRotY - insRotY) * k
  insRotX += (insTargetRotX - insRotX) * k
  insGroup.rotation.y = insRotY + Math.sin(time * 0.8) * 0.025
  insGroup.rotation.x = insRotX

  const pk = 1 - Math.exp(-10.0 * dt)
  pinch.currX += (pinch.pullX - pinch.currX) * pk
  pinch.currY += (pinch.pullY - pinch.currY) * pk
  pinch.currZ += (pinch.pullZ - pinch.currZ) * pk

  if (insClothMesh && insBasePos) {
    const pos = insClothMesh.geometry.attributes.position
    const count = pos.count
    for (let i = 0; i < count; i++) {
      const bx = insBasePos[i * 3]
      const by = insBasePos[i * 3 + 1]
      const bz = insBasePos[i * 3 + 2]
      // Natural gentle air breath increasing smoothly toward hem (more negative y)
      const hemW = Math.max(0, Math.min(1, (-by - 0.12) / 0.85))
      const wave = Math.sin(time * 2.1 + bx * 8.0 + by * 4.5) * 0.006 * hemW
      // Gaussian cloth pinch deformation when user lifts/pinches the fabric hem!
      const dx = bx - pinch.u
      const dy = by - pinch.v
      const g = Math.exp(-(dx * dx + dy * dy) / 0.065) * hemW
      pos.setXYZ(
        i,
        bx + pinch.currX * g,
        by + pinch.currY * g,
        bz + wave + pinch.currZ * g
      )
    }
    pos.needsUpdate = true
    insClothMesh.geometry.computeVertexNormals()
  }
  insRenderer.render(insScene, insCam)
}

// =============================================================================
// 8. CAMERA PRESETS, FIRST-PERSON WALKING, TIME-OF-DAY & TACTILE ACTIONS
// =============================================================================
// Blender (x, y, z) -> Three.js (x, z, -y)
const PRESETS = {
  hall:    { pos: [-0.88, 1.52, 2.98],  yaw: -0.15, pitch: -0.04 }, // Exact Image #1 hero composition (walnut counter L + marble island C + 3 arches B + French windows R)!
  racks:   { pos: [0.25,  1.52, -1.62], yaw: -0.18, pitch: -0.04 }, // Close-up of sunlit arched racks & draped garments!
  island:  { pos: [-1.10, 1.48, 1.28],  yaw: -0.68, pitch: -0.16 }, // Calacatta marble oval island + eucalyptus vase + knit stacks
  counter: { pos: [-0.45, 1.52, 1.72],  yaw:  0.88, pitch: -0.08 }, // Curved fluted walnut counter + brass POS + emerald FLEUR gold wall
  fitting: { pos: [-1.45, 1.50, -1.52], yaw:  0.76, pitch: -0.07 }, // Image #4 Panel 02 Fitting Salon!
  atelier: { pos: [-1.35, 1.48, 2.52],  yaw:  1.42, pitch: -0.14 }, // Image #4 Panel 03 Atelier Design Corner!
}
const player = {
  x: PRESETS.hall.pos[0], y: PRESETS.hall.pos[1], z: PRESETS.hall.pos[2],
  yaw: PRESETS.hall.yaw, pitch: PRESETS.hall.pitch,
}
let camLerp = null

function goPreset(key, instant = false) {
  const p = PRESETS[key]
  if (!p) return
  if (instant) {
    camLerp = null
    player.x = p.pos[0]; player.y = p.pos[1]; player.z = p.pos[2]
    player.yaw = p.yaw; player.pitch = p.pitch
  } else {
    camLerp = { x: p.pos[0], y: p.pos[1], z: p.pos[2], yaw: p.yaw, pitch: p.pitch }
  }
  document.querySelectorAll('#camBar button').forEach((b) => b.classList.toggle('on', b.dataset.cam === key))
}
document.querySelectorAll('#camBar button').forEach((b) => b.addEventListener('click', () => goPreset(b.dataset.cam)))

// Dynamic Time-of-Day Lighting Engine (Morning / Afternoon / Evening!)
const TOD_CONFIGS = {
  morning:   { clock: '09:30', exp: 1.00, lmMul: 1.04, sunCol: '#fff8ec', sunInt: 0.85, beamCol: '#fff6e4', beamOp: 0.09, chandInt: 0.25, milkEm: 0.55, envInt: 0.82, bg: '#f1ece2', facadeTint: '#ffffff' },
  afternoon: { clock: '14:30', exp: 0.96, lmMul: 1.00, sunCol: '#ffebd0', sunInt: 0.72, beamCol: '#ffe6b5', beamOp: 0.11, chandInt: 0.55, milkEm: 1.35, envInt: 0.72, bg: '#eae1d3', facadeTint: '#fff9ed' },
  evening:   { clock: '19:00', exp: 0.82, lmMul: 0.48, sunCol: '#e89855', sunInt: 0.28, beamCol: '#ffbe7d', beamOp: 0.04, chandInt: 2.65, milkEm: 3.40, envInt: 0.36, bg: '#2e2926', facadeTint: '#4f5062' },
}
let activeTod = 'afternoon'
function setTimeOfDay(tod) {
  const c = TOD_CONFIGS[tod]
  if (!c) return
  activeTod = tod
  document.getElementById('clockVal').textContent = c.clock
  document.querySelectorAll('#todBar button').forEach((b) => b.classList.toggle('on', b.dataset.tod === tod))
  renderer.toneMappingExposure = c.exp
  sun.color.set(c.sunCol)
  sun.intensity = c.sunInt
  chandLight.intensity = c.chandInt
  scene.environmentIntensity = c.envInt
  scene.background.set(c.bg)
  scene.fog.color.set(c.bg)
  facadePlane.material.color.set(c.facadeTint)
  for (const m of milkGlassMats) m.emissiveIntensity = c.milkEm
  for (const b of sunbeams) {
    b.material.uniforms.uColor.value.set(c.beamCol)
    b.material.uniforms.uOpacity.value = c.beamOp
  }
  for (const entry of lightmappedMats) {
    entry.mat.lightMapIntensity = entry.baseLm * c.lmMul
  }
  showToast(`已切换自然光影：${tod === 'morning' ? '巴黎晨光 09:30' : tod === 'afternoon' ? '午后丁达尔暖阳 14:30' : '暮色吊灯沙龙 19:00'}`)
}
document.querySelectorAll('#todBar button').forEach((b) => b.addEventListener('click', () => setTimeOfDay(b.dataset.tod)))

// Toast helper & crisp Web Audio scanner chime
let toastTimer = null
function showToast(msg) {
  const el = document.getElementById('toast')
  el.textContent = msg
  el.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400)
}
let audioCtx = null
function playBeep(freq = 1180, dur = 0.09) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)()
    const o = audioCtx.createOscillator()
    const g = audioCtx.createGain()
    o.type = 'sine'
    o.frequency.value = freq
    g.gain.setValueAtTime(0.08, audioCtx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur)
    o.connect(g); g.connect(audioCtx.destination)
    o.start(); o.stop(audioCtx.currentTime + dur)
  } catch {}
}

let cash = 1280
function addCash(delta) {
  cash += delta
  document.getElementById('cashVal').textContent = cash.toLocaleString('en-US')
}

let sewingActive = true

function triggerScanCheckout() {
  const sold = CATALOG[Math.floor(Math.random() * CATALOG.length)]
  playBeep(1320, 0.08)
  setTimeout(() => playBeep(1760, 0.11), 95)
  addCash(sold.price)
  showToast(`扫码收银成功：${sold.name} +¥${sold.price}（已装入牛皮纸礼袋）`)
  goPreset('counter')
}

// 3D-Projected Dot-Leader Callouts (Image #1 signature!)
const CALLOUTS = [
  { pos: new T.Vector3(3.92, 1.48, 0.45),  label: 'Linen Midi', sub: '¥ 168', fn: () => openInspect(1) },
  { pos: new T.Vector3(-0.35, 1.56, -3.95), label: '刺绣亚麻短衫', sub: '点击检视布料', fn: () => openInspect(0) },
  { pos: new T.Vector3(-2.45, 1.24, 0.35),  label: '胡桃木收银台', sub: '扫码结算', fn: triggerScanCheckout },
  { pos: new T.Vector3(-2.65, 1.82, -2.85), label: '试衣沙龙丝绒帘', sub: '点击拉合', fn: () => { curtainTarget = curtainTarget > 0.5 ? 0 : 1; goPreset('fitting'); showToast(curtainTarget > 0.5 ? '已拉合试衣沙龙青绿丝绒帘' : '已拉开试衣沙龙丝绒帘') } },
  { pos: new T.Vector3(-3.18, 1.15, 2.85),  label: '裁缝工坊缝纫机', sub: '点击启停', fn: () => { sewingActive = !sewingActive; goPreset('atelier'); showToast(sewingActive ? '复古缝纫机已启动运转' : '复古缝纫机已暂停') } },
]
const tagLayer = document.getElementById('tags')
const tagEls = CALLOUTS.map((c) => {
  const el = document.createElement('button')
  el.className = 'wTag'
  el.innerHTML = `${c.label} <small>· ${c.sub}</small>`
  el.onclick = c.fn
  tagLayer.appendChild(el)
  return { c, el }
})

// Price & Restock Controls in Inspect Overlay & Curated Collection Modal
document.getElementById('insPriceDown').onclick = () => {
  CATALOG[inspectIdx].price = Math.max(48, CATALOG[inspectIdx].price - 10)
  loadInspectGarment(inspectIdx)
}
document.getElementById('insPriceUp').onclick = () => {
  CATALOG[inspectIdx].price = Math.min(580, CATALOG[inspectIdx].price + 10)
  loadInspectGarment(inspectIdx)
}
document.getElementById('insRestock').onclick = () => {
  const it = CATALOG[inspectIdx]
  if (cash < it.cost * 3) return showToast('店内周转金不足，可先扫码收银')
  addCash(-it.cost * 3)
  it.stock += 3
  playBeep(880, 0.08)
  loadInspectGarment(inspectIdx)
  showToast(`已补货上架：${it.name} +3 件`)
}

const modal = document.getElementById('modal')
const cGrid = document.getElementById('cGrid')
function renderModal() {
  cGrid.innerHTML = CATALOG.map((it, idx) => `
    <div class="cCard">
      <div class="swatch" style="background-image:url('${it.swatch}')"><span>实拍 PBR 面料</span></div>
      <div class="cBody">
        <b>${it.name}</b>
        <div class="cMeta"><span>${it.fabric}</span><strong>¥${it.price}</strong></div>
        <div class="cMeta"><span>在架 ${it.stock} 件 · 进价 ¥${it.cost}</span></div>
        <div class="cActs">
          <button data-act="inspect" data-i="${idx}">3D 摸布检视</button>
          <button class="pri" data-act="buy" data-i="${idx}">补货 +3</button>
        </div>
      </div>
    </div>`).join('')
}
function openWardrobe() { renderModal(); modal.showModal() }
cGrid.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  const i = +b.dataset.i
  if (b.dataset.act === 'inspect') { modal.close(); openInspect(i) }
  else if (b.dataset.act === 'buy') {
    const it = CATALOG[i]
    if (cash < it.cost * 3) return showToast('周转金不足')
    addCash(-it.cost * 3); it.stock += 3; playBeep(920, 0.07); renderModal()
  }
})
document.getElementById('mClose').onclick = () => modal.close()
document.getElementById('btnWardrobe').onclick = openWardrobe
document.getElementById('btnScan').onclick = triggerScanCheckout
document.getElementById('btnBackFull').onclick = () => { location.href = '/?starter=1' }

// =============================================================================
// 9. POINTER RAYCASTING + DRAG-TO-LOOK + WASD + VIRTUAL JOYSTICK
// =============================================================================
const ray = new T.Raycaster()
const ndc = new T.Vector2()
let dragging = false, movedDist = 0, lx = 0, ly = 0

canvas.addEventListener('pointerdown', (e) => {
  dragging = true; movedDist = 0; lx = e.clientX; ly = e.clientY; camLerp = null
  canvas.setPointerCapture(e.pointerId)
})
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return
  const dx = e.clientX - lx, dy = e.clientY - ly
  lx = e.clientX; ly = e.clientY
  movedDist += Math.hypot(dx, dy)
  player.yaw -= dx * 0.0036
  player.pitch = Math.max(-0.52, Math.min(0.42, player.pitch - dy * 0.0030))
})
canvas.addEventListener('pointerup', (e) => {
  dragging = false
  if (movedDist < 7 && !inspectOpen) {
    // True 3D raycast interaction on hanging garments, curtain, sewing machine, counter, customer!
    ndc.x = (e.clientX / innerWidth) * 2 - 1
    ndc.y = -(e.clientY / innerHeight) * 2 + 1
    ray.setFromCamera(ndc, camera)
    const hits = ray.intersectObjects(clickableZones, false)
    if (hits.length > 0) {
      const info = hits[0].object.userData.interact
      if (info?.type === 'garment') {
        const hg = hangingGarments.find((h) => h.group === info.root)
        if (hg) hg.swayVel += 2.2
        openInspect(info.itemIdx)
      } else if (info?.type === 'curtain') {
        curtainTarget = curtainTarget > 0.5 ? 0 : 1
        showToast(curtainTarget > 0.5 ? '已拉合试衣沙龙青绿丝绒帘' : '已拉开试衣沙龙丝绒帘')
      } else if (info?.type === 'counter') {
        triggerScanCheckout()
      } else if (info?.type === 'atelier') {
        sewingActive = !sewingActive
        showToast(sewingActive ? '裁缝工坊复古缝纫机运转中' : '已暂停复古缝纫机')
      } else if (info?.type === 'customer') {
        custState.targetIdx = (custState.targetIdx + 1) % custState.waypoints.length
        showToast(`顾客微笑致意：${custState.waypoints[custState.targetIdx].note}`)
      } else if (info?.type === 'island') {
        showToast('卡拉拉大理石中岛：已抚平羊绒叠装陈列')
      }
    }
  }
})
canvas.addEventListener('pointercancel', () => { dragging = false })

const keys = new Set()
addEventListener('keydown', (e) => {
  keys.add(e.code)
  if (e.code === 'Escape' && inspectOpen) closeInspect()
})
addEventListener('keyup', (e) => keys.delete(e.code))

const pad = document.getElementById('pad')
const knob = pad.querySelector('i')
let padPid = null, joyX = 0, joyY = 0
pad.addEventListener('pointerdown', (e) => {
  padPid = e.pointerId; pad.setPointerCapture(padPid); camLerp = null; updatePad(e)
})
pad.addEventListener('pointermove', (e) => { if (e.pointerId === padPid) updatePad(e) })
const endPad = (e) => { if (e.pointerId === padPid) { padPid = null; joyX = joyY = 0; knob.style.transform = '' } }
pad.addEventListener('pointerup', endPad)
pad.addEventListener('pointercancel', endPad)
function updatePad(e) {
  const r = pad.getBoundingClientRect()
  const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2)
  const maxR = r.width * 0.34, len = Math.hypot(dx, dy) || 1
  const cl = Math.min(len, maxR)
  joyX = (dx / len) * (cl / maxR)
  joyY = (dy / len) * (cl / maxR)
  knob.style.transform = `translate(${joyX * maxR}px, ${joyY * maxR}px)`
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight, false)
  insCam.aspect = innerWidth / innerHeight
  insCam.updateProjectionMatrix()
  insRenderer.setSize(innerWidth, innerHeight, false)
})

// Hide loader cleanly
document.getElementById('load').style.display = 'none'

// Expose debug handle for automated multi-angle visual verification
window.fleurSlice = {
  goPreset, setTimeOfDay, openInspect, closeInspect, triggerScanCheckout,
  toggleCurtain: () => { curtainTarget = curtainTarget > 0.5 ? 0 : 1 },
  stats: () => ({ garments: hangingGarments.length, tod: activeTod, cash, inspectOpen }),
}

// =============================================================================
// 10. REAL-TIME 60 FPS ANIMATION & PHYSICS LOOP
// =============================================================================
let last = performance.now()
const projV = new T.Vector3()

function loop(now) {
  requestAnimationFrame(loop)
  const dt = Math.max(0.001, Math.min(0.05, (now - last) / 1000))
  last = now
  const time = now * 0.001

  // 1. Free first-person walking with clean room & oval island collision
  let mx = joyX, my = joyY
  if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1
  if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1
  const mag = Math.hypot(mx, my)
  if (mag > 0.05 && !inspectOpen) {
    camLerp = null
    const spd = 2.45 * Math.min(1, mag) * dt
    const nx = mx / mag, ny = my / mag
    const sinY = Math.sin(player.yaw), cosY = Math.cos(player.yaw)
    const fx = -sinY, fz = -cosY, rx = cosY, rz = -sinY
    let tx = player.x + (fx * -ny + rx * nx) * spd
    let tz = player.z + (fz * -ny + rz * nx) * spd
    tx = Math.max(-1.82, Math.min(3.35, tx))
    tz = Math.max(-3.15, Math.min(3.15, tz))
    // Keep clear of oval Calacatta marble island (Three.js x=0.22, z=-0.25)
    const ix = (tx - 0.22) / 0.84, iz = (tz + 0.25) / 1.38
    if (ix * ix + iz * iz >= 1.0) { player.x = tx; player.z = tz }
  }

  if (camLerp) {
    const k = 1 - Math.exp(-5.2 * dt)
    player.x += (camLerp.x - player.x) * k
    player.y += (camLerp.y - player.y) * k
    player.z += (camLerp.z - player.z) * k
    player.yaw += (camLerp.yaw - player.yaw) * k
    player.pitch += (camLerp.pitch - player.pitch) * k
    if (Math.hypot(camLerp.x - player.x, camLerp.z - player.z) < 0.008 && Math.abs(camLerp.yaw - player.yaw) < 0.004) {
      camLerp = null
    }
  }

  camera.position.set(player.x, player.y, player.z)
  camera.rotation.order = 'YXZ'
  camera.rotation.set(player.pitch, player.yaw, 0)

  // 2. Living hanging garment pendulum sway physics (subtle airflow + proximity brush!)
  for (const hg of hangingGarments) {
    const dist = Math.hypot(player.x - hg.group.position.x, player.z - hg.group.position.z)
    if (dist < 1.15 && mag > 0.08) hg.swayVel += 0.35 * dt
    const targetAng = Math.sin(time * 1.15 + hg.phase) * 0.022
    const acc = (targetAng - hg.swayAng) * 18.0 - hg.swayVel * 3.8
    hg.swayVel = Math.max(-2.5, Math.min(2.5, hg.swayVel + acc * dt))
    hg.swayAng = Math.max(-0.18, Math.min(0.18, hg.swayAng + hg.swayVel * dt))
    hg.group.rotation.z = hg.swayAng
    hg.group.rotation.x = Math.cos(time * 0.85 + hg.phase) * 0.012
  }

  // 3. Smoothly draw/open Fitting Salon sage-velvet drapes
  curtainClosed += (curtainTarget - curtainClosed) * (1 - Math.exp(-4.5 * dt))
  updateVelvetCurtains(time)

  // 4. Subtle botanical eucalyptus breeze & Atelier sewing machine wheel animation
  if (eucMesh) {
    eucMesh.rotation.z = Math.sin(time * 1.1) * 0.014
    eucMesh.rotation.x = Math.cos(time * 0.85) * 0.010
  }
  if (sewWheel && sewingActive) {
    sewWheel.rotation.z += dt * 7.5
  }

  // 5. Living Customer natural breathing & boutique browsing loop
  if (customer) {
    const wp = custState.waypoints[custState.targetIdx]
    const dx = wp.x - custState.x, dz = wp.z - custState.z
    const d = Math.hypot(dx, dz)
    if (d > 0.06) {
      const step = Math.min(d, 0.72 * dt)
      custState.x += (dx / d) * step
      custState.z += (dz / d) * step
      const walkYaw = Math.atan2(dx, dz)
      custState.yaw += Math.atan2(Math.sin(walkYaw - custState.yaw), Math.cos(walkYaw - custState.yaw)) * (1 - Math.exp(-5 * dt))
      customer.position.y = (customer.userData.baseY || 0) + Math.abs(Math.sin(time * 5.2)) * 0.018
    } else {
      custState.yaw += Math.atan2(Math.sin(wp.lookYaw - custState.yaw), Math.cos(wp.lookYaw - custState.yaw)) * (1 - Math.exp(-3 * dt))
      customer.position.y = customer.userData.baseY || 0
      custState.timer -= dt
      if (custState.timer <= 0) {
        custState.timer = 9.0
        custState.targetIdx = (custState.targetIdx + 1) % custState.waypoints.length
      }
    }
    customer.position.x = custState.x
    customer.position.z = custState.z
    customer.rotation.y = custState.yaw + Math.sin(time * 0.9) * 0.03
    customer.scale.y = (customer.userData.baseScaleY || customer.scale.x) * (1.0 + Math.sin(time * 2.0) * 0.004)
  }

  // 6. Volumetric sunbeams & floating golden dust motes
  for (const b of sunbeams) b.material.uniforms.uTime.value = time
  const posArr = moteGeo.attributes.position.array
  for (let i = 0; i < moteCount; i++) {
    posArr[i * 3 + 1] += Math.sin(time * 0.55 + moteSeed[i]) * 0.00055
    posArr[i * 3] -= 0.00035
    if (posArr[i * 3] < -0.5) posArr[i * 3] = 3.85
  }
  moteGeo.attributes.position.needsUpdate = true

  // 7. Project 3D Dot-Leader Callouts cleanly
  if (!inspectOpen) {
    for (const { c, el } of tagEls) {
      projV.copy(c.pos).project(camera)
      const visible = projV.z > -1 && projV.z < 1 && Math.abs(projV.x) < 0.96 && Math.abs(projV.y) < 0.92
      el.style.display = visible ? 'inline-flex' : 'none'
      if (visible) {
        el.style.left = `${(projV.x * 0.5 + 0.5) * innerWidth}px`
        el.style.top = `${(-projV.y * 0.5 + 0.5) * innerHeight}px`
      }
    }
  }

  renderer.render(scene, camera)
  if (inspectOpen) updateInspectCloth(time, dt)
}
requestAnimationFrame(loop)
