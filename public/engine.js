// ============================================================================
// 人靠衣装 · FLEUR ATELIER (M5.0 Photorealistic Parisian Boutique Edition)
// 100% Photographic Spaces · Image #2 Minimalist Cream-Linen HUD · Zero AI Slop
// Full Cloud Auth + Cloud Save + Multiplayer Co-op + 10 TapTap Rewarded Ads
// ============================================================================

const SCENES = {
  hall: {
    label: '主店全景',
    img: 'assets/scene_hall.webp',
    cue: '',
  },
  counter: {
    label: '实体收银台',
    img: 'assets/scene_counter.webp',
    imgIdle: 'assets/scene_counter_clean.webp',
    cue: '移动指针或手指将红光对准牛皮纸条码吊牌，稳住即可滴声扫码入账',
  },
  hands: {
    label: '挂架选款',
    img: 'assets/scene_hands.webp',
    cue: '近距离检视亚麻面料与印花工艺，可实时切换面料或调整吊牌售价',
  },
  customer: {
    label: '顾客接待',
    img: 'assets/scene_customer.webp',
    cue: '根据顾客的穿搭偏好与预算推荐合适款式，满意后将直接前往试衣或结账',
  },
  fitting: {
    label: '试衣沙龙',
    img: 'assets/scene_fitting.webp',
    cue: '点击右侧黄铜推轮回收车整理试衣间衣物，或点落地镜查看试穿状态',
  },
  atelier: {
    label: '原创工坊',
    img: 'assets/scene_atelier.webp',
    cue: '点击复古缝纫机完成顾客改衣工单，或点亚麻人台进入手绘印花画板',
  },
  facade: {
    label: '临街门头',
    img: 'assets/scene_facade.webp',
    cue: '点击门前黑板更新今日特惠，或迎客招揽春日街客流与管理多楼层扩建',
  },
}

const FLOOR_HALL_IMAGES = {
  1: 'assets/scene_hall.webp',
  2: 'assets/scene_panorama.webp',
  3: 'assets/scene_counter_clean.webp',
  4: 'assets/scene_fitting.webp',
  0: 'assets/scene_atelier.webp',
}

const APPAREL = [
  { id: 0, code: 'AP01', name: '碎花亚麻短衫', en: 'Floral Linen Top', fabric: '水洗棉麻', cost: 34, price: 88, stock: 6, style: '田园碎花' },
  { id: 1, code: 'AP02', name: '法式泡泡袖衬衫', en: 'Puff Sleeve Shirt', fabric: '天然纯棉', cost: 42, price: 118, stock: 5, style: '法式通勤' },
  { id: 2, code: 'AP03', name: '绞花粗针织开衫', en: 'Cable Knit Cardigan', fabric: '美利奴羊毛', cost: 58, price: 158, stock: 4, style: '温柔秋冬' },
  { id: 3, code: 'AP04', name: '青瓷提花马甲', en: 'Sage Jacquard Vest', fabric: '新中式提花', cost: 48, price: 136, stock: 4, style: '东方雅致' },
  { id: 4, code: 'AP05', name: '青黛高腰牛仔裙', en: 'Indigo A-Line Skirt', fabric: '水洗丹宁', cost: 46, price: 128, stock: 5, style: '复古休闲' },
  { id: 5, code: 'AP06', name: '象牙白细百褶长裙', en: 'Ivory Pleated Midi', fabric: '垂感雪纺', cost: 54, price: 148, stock: 5, style: '优雅约会' },
  { id: 6, code: 'AP07', name: '暖棕毛呢阔腿裤', en: 'Wool Wide Trousers', fabric: '精纺毛呢', cost: 64, price: 176, stock: 3, style: '利落廓形' },
  { id: 7, code: 'AP08', name: '香槟改良真丝旗袍', en: 'Silk Atelier Qipao', fabric: '真丝素绉缎', cost: 88, price: 248, stock: 3, style: '高定礼服' },
  { id: 8, code: 'AP10', name: '卡其双排扣长风衣', en: 'Classic Trench Coat', fabric: '挺括斜纹棉', cost: 108, price: 298, stock: 2, style: '巴黎街拍' },
  { id: 9, code: 'AP09', name: '南法亚麻连衣裙', en: 'Linen Midi', fabric: '水洗亚麻', cost: 62, price: 168, stock: 6, style: '南法度假' },
  { id: 10, code: 'AP11', name: '真丝植物印花方巾', en: 'Botanical Silk Scarf', fabric: '桑蚕丝', cost: 26, price: 78, stock: 7, style: '精致配饰' },
  { id: 11, code: 'AP12', name: '刺绣亚麻托特包', en: 'Embroidered Tote', fabric: '重磅亚麻', cost: 44, price: 126, stock: 4, style: '手工皮具' },
]

const FABRICS = [
  { code: 'FB01', name: '天然水洗棉麻', desc: '呼吸肌理 · 哑光柔绒', tint: '#EFE6D6' },
  { code: 'FB02', name: '真丝素绉缎', desc: '珠光流转 · 礼服首选', tint: '#EBD7B7' },
  { code: 'FB03', name: '法式粗花呢', desc: '立体交织 · 复古名媛', tint: '#CBB89E' },
  { code: 'FB04', name: '绞花针织毛线', desc: '蓬松暖感 · 秋冬主打', tint: '#E2D4BF' },
  { code: 'FB05', name: '深翡翠丝绒', desc: '丝滑光泽 · 沙龙垂坠', tint: '#1E443B' },
  { code: 'FB06', name: '斜纹风衣棉', desc: '挺括防风 · 经典廓形', tint: '#C9B18F' },
]

const DEVICES = [
  { code: 'EQ01', name: '复古烤漆缝纫机', price: 320, bonus: '改衣收益 +25%' },
  { code: 'EQ02', name: '亚麻打版人台', price: 240, bonus: '原创印花溢价 +15%' },
  { code: 'EQ03', name: '柜台复古电脑', price: 280, bonus: '进货补仓效率提升' },
  { code: 'EQ04', name: '无线黄铜扫码枪', price: 190, bonus: '扫码锁定时长减半' },
  { code: 'EQ05', name: '斜屏金属 POS 机', price: 260, bonus: '刷卡结账零找零' },
  { code: 'EQ06', name: '复古黄铜迎客铃', price: 150, bonus: '高峰客流 +20%' },
  { code: 'EQ11', name: '立式黄铜挂烫机', price: 360, bonus: '试穿成交率 +18%' },
  { code: 'EQ12', name: '缎带烫金包装台', price: 340, bonus: '礼盒小费 +¥24/单' },
]

const PROPS = [
  { code: 'PR01', name: '双层黄铜龙门衣架', price: 220, bonus: '陈列容量 +6 件' },
  { code: 'PR02', name: '胡桃木弧顶发光展柜', price: 380, bonus: '店铺口碑 +8' },
  { code: 'PR03', name: '卡拉拉大理石叠衣桌', price: 420, bonus: '主厅氛围 +12' },
  { code: 'PR04', name: '旋转丝巾黄铜树架', price: 260, bonus: '配饰连带率 +20%' },
  { code: 'PR07', name: '黄铜拱形落地全身镜', price: 290, bonus: '试衣满意度 +15%' },
  { code: 'PR08', name: '复古丝绒换鞋凳', price: 210, bonus: '等待耐心 +30%' },
  { code: 'PR11', name: '法式复古圆形帽盒叠组', price: 160, bonus: '壁龛美感 +6' },
  { code: 'PR13', name: '雕塑感琴叶榕陶盆', price: 180, bonus: '自然采光质感 +6' },
  { code: 'PR14', name: '36色渐变线轴矩阵墙', price: 310, bonus: '工坊高级感 +10' },
]

const FLOORS = [
  { floor: 1, label: '1F', name: '巴黎奥斯曼女装主厅', style: '奶油灰泥 · 人字拼木', cost: 0, unlocked: true },
  { floor: 2, label: '2F', name: '轻奢羊绒与针织沙龙', style: '胡桃木 · 暖羊绒', cost: 1200, unlocked: false },
  { floor: 3, label: '3F', name: '香槟真丝礼服馆', style: '翡翠绿 · 鎏金拱廊', cost: 2400, unlocked: false },
  { floor: 4, label: '4F', name: '试衣定制与皮具廊', style: '丝绒垂帘 · 拱形镜廊', cost: 3800, unlocked: false },
  { floor: 0, label: 'B1', name: '春日街高定秀场工坊', style: '剧场聚光 · 裁缝工坊', cost: 5200, unlocked: false },
]

const AD_PERKS = [
  { id: 'ad_relief', title: '救急周转补贴', desc: '立即领取 +¥320 营业现金（自愿激励）', reward: '+¥320', cash: 320 },
  { id: 'ad_daily_bonus', title: '每日精品津贴', desc: '领取今日双倍开店礼金 +¥260', reward: '+¥260', cash: 260 },
  { id: 'ad_airdrop_orders', title: '爆款紧急空投', desc: '全店热门款各免费补货 +2 件', reward: '全店补货', stock: 2 },
  { id: 'ad_rush_promo', title: '春日街午后热潮', desc: '立刻吸引 3 位高消费顾客到店选购', reward: '+3 位顾客', rush: true },
  { id: 'ad_vip_visit', title: 'VIP 贵宾预约', desc: '邀约高预算法式贵宾（小费翻倍）', reward: 'VIP 到店', vip: true },
  { id: 'ad_fabric', title: '高定面料礼盒', desc: '解锁全 6 种精选面料 +¥180 研发费', reward: '面料+¥180', cash: 180 },
  { id: 'ad_gacha', title: '巴黎灵感礼袋', desc: '随机抽取 ¥240–¥460 精品店惊喜礼金', reward: '惊喜礼金', gacha: true },
  { id: 'ad_staff_boost', title: '店员高效协理', desc: '本营业日全单结算收益额外 +20%', reward: '收益+20%', boost: true },
  { id: 'ad_offline_double', title: '打烊收益翻倍', desc: '今日小票净利润结算额外加赠 +¥280', reward: '+¥280', cash: 280 },
  { id: 'skip_build', title: '扩建秒速竣工', desc: '加速新楼层装修，立享 +¥220 补贴', reward: '加速+¥220', cash: 220 },
]

const CUSTOMERS = [
  {
    name: '克莱尔 · Claire',
    budget: 180,
    wantIds: [9, 0, 5],
    quote: '“午好！我周末要去左岸露台喝咖啡，想挑一件透气又显气质的亚麻连衣裙或碎花短衫，预算大约 ¥180 左右。”',
  },
  {
    name: '苏菲 · Sophie',
    budget: 160,
    wantIds: [1, 2, 4],
    quote: '“你家橱窗的奶油色搭配太温柔了！我想找一件日常通勤也能穿的法式衬衫或针织开衫。”',
  },
  {
    name: '艾米丽 · Émilie',
    budget: 280,
    wantIds: [7, 8, 6],
    quote: '“下周有一场晚宴，想看看你们家质感最好、剪裁挺括的真丝旗袍或者经典长风衣。”',
  },
]

// ============================================================================
// STATE + REAL CLOUD AUTH / CLOUD SAVE / MULTIPLAYER CO-OP SYNC
// ============================================================================
const STORAGE_KEY = 'fleur_atelier_m5_state'
const IS_STANDALONE = location.protocol === 'file:' || Boolean(window.TAPTAP_OFFLINE_H5)

const state = {
  cam: 'hall',
  lightMode: 0,
  day: 1,
  minutes: 600,
  cash: 880,
  todayRevenue: 342,
  todayCost: 136,
  todayOrders: 2,
  satisfaction: 96,
  currentFloor: 1,
  selectedSku: 9,
  selectedFabric: 0,
  boostMult: 1,
  returnsWaiting: 3,
  pendingCheckout: {
    active: true,
    customer: '克莱尔 · Claire',
    skuId: 0,
    qty: 1,
    total: 168,
    paid: 200,
    scanned: false,
  },
  customerIdx: 0,
  ownedDevices: ['EQ01', 'EQ02', 'EQ04'],
  ownedProps: ['PR01', 'PR03', 'PR07'],
  claimedAds: {},
  items: structuredClone(APPAREL),
  floors: structuredClone(FLOORS),
  customMotifDataUrl: '',
  // Cloud & Co-op runtime metadata (never overwrites gameplay if offline)
  backendConnected: false,
  auth: { loggedIn: false, username: '', displayName: '春日街店主' },
  coopRoom: null, // { code, host, members: [], helps: [] }
}

function serializeSave() {
  return {
    day: state.day,
    minutes: state.minutes,
    cash: state.cash,
    todayRevenue: state.todayRevenue,
    todayCost: state.todayCost,
    todayOrders: state.todayOrders,
    satisfaction: state.satisfaction,
    currentFloor: state.currentFloor,
    selectedSku: state.selectedSku,
    selectedFabric: state.selectedFabric,
    lightMode: state.lightMode,
    returnsWaiting: state.returnsWaiting,
    boostMult: state.boostMult,
    ownedDevices: state.ownedDevices,
    ownedProps: state.ownedProps,
    claimedAds: state.claimedAds,
    items: state.items.map(i => ({ id: i.id, price: i.price, stock: i.stock })),
    floors: state.floors.map(f => ({ floor: f.floor, unlocked: f.unlocked })),
    customMotifDataUrl: state.customMotifDataUrl,
  }
}

function hydrateSave(saved) {
  if (!saved || typeof saved !== 'object') return
  for (const k of ['day', 'minutes', 'cash', 'todayRevenue', 'todayCost', 'todayOrders', 'satisfaction', 'currentFloor', 'selectedSku', 'selectedFabric', 'lightMode', 'returnsWaiting', 'boostMult', 'customMotifDataUrl']) {
    if (saved[k] !== undefined) state[k] = saved[k]
  }
  if (Array.isArray(saved.ownedDevices)) state.ownedDevices = saved.ownedDevices
  if (Array.isArray(saved.ownedProps)) state.ownedProps = saved.ownedProps
  if (saved.claimedAds && typeof saved.claimedAds === 'object') state.claimedAds = saved.claimedAds
  if (Array.isArray(saved.items)) {
    for (const s of saved.items) {
      const target = state.items.find(x => x.id === s.id)
      if (target) {
        if (typeof s.price === 'number') target.price = s.price
        if (typeof s.stock === 'number') target.stock = s.stock
      }
    }
  }
  if (Array.isArray(saved.floors)) {
    for (const sf of saved.floors) {
      const target = state.floors.find(x => x.floor === sf.floor)
      if (target && typeof sf.unlocked === 'boolean') target.unlocked = sf.unlocked
    }
  }
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) hydrateSave(JSON.parse(raw))
  } catch {}
}

let cloudSaveTimer = null
function saveState(immediateCloud = false) {
  const snap = serializeSave()
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(snap)) } catch {}
  if (IS_STANDALONE || !state.backendConnected) return
  clearTimeout(cloudSaveTimer)
  const push = async () => {
    try {
      await apiPost({ action: 'v2_save', state: snap })
    } catch {}
  }
  if (immediateCloud) push()
  else cloudSaveTimer = setTimeout(push, 600)
}

function genKey() {
  return 'v2_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8)
}

async function apiGet() {
  if (IS_STANDALONE) return null
  try {
    const r = await fetch('/api', { credentials: 'same-origin' })
    if (!r.ok) return null
    const d = await r.json()
    state.backendConnected = true
    if (d.v2) hydrateSave(d.v2)
    if (d.v2Room) state.coopRoom = d.v2Room
    return d
  } catch {
    state.backendConnected = false
    return null
  }
}

async function apiPost(body) {
  if (IS_STANDALONE) return null
  const r = await fetch('/api', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, key: genKey() }),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error || '请求失败')
  state.backendConnected = true
  if (d.v2Room) state.coopRoom = d.v2Room
  return d
}

async function fetchAuthMe() {
  if (IS_STANDALONE) return
  try {
    const r = await fetch('/auth/me', { credentials: 'same-origin' })
    if (!r.ok) return
    const u = await r.json()
    const acc = u.user || u
    state.auth = {
      loggedIn: Boolean(u.loggedIn),
      username: acc.username || '',
      displayName: acc.displayName || acc.username || '春日街店主',
    }
  } catch {}
}

// ============================================================================
// TAPTAP MINI-GAME REWARDED-VIDEO AD SDK BRIDGE (100% VOLUNTARY, ZERO INTRUSIVE)
// ============================================================================
function playRewardedAd(slotId, onComplete, onCancel) {
  // 1. Native TapTap Mini-Game / H5 Ad SDK Hook (automatically activates when launched inside TapTap!)
  try {
    const sdk = window.TapTapAd || window.taptap || window.tt
    if (sdk && typeof sdk.createRewardedVideoAd === 'function') {
      const ad = sdk.createRewardedVideoAd({ adUnitId: slotId })
      const handleClose = res => {
        ad.offClose?.(handleClose)
        if (!res || res.isEnded) onComplete()
        else onCancel?.('视频未完整观看，暂未发放奖励')
      }
      ad.onClose?.(handleClose)
      ad.show().catch(() => {
        ad.load?.().then(() => ad.show()).catch(() => onComplete())
      })
      return
    }
  } catch {}
  // 2. Standalone Web / Local Preview Graceful Voluntary Simulation
  setTimeout(() => onComplete(), 520)
}

// ============================================================================
// CRISP TACTILE WEB AUDIO FOLEY
// ============================================================================
let audioCtx = null
function getAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)()
  if (audioCtx.state === 'suspended') audioCtx.resume()
  return audioCtx
}
function playTone(freqs, dur = 0.14, gainVal = 0.06, type = 'sine') {
  try {
    const ac = getAudio()
    freqs.forEach((f, idx) => {
      const o = ac.createOscillator()
      const g = ac.createGain()
      o.type = type
      o.frequency.setValueAtTime(f, ac.currentTime + idx * 0.06)
      g.gain.setValueAtTime(gainVal, ac.currentTime + idx * 0.06)
      g.gain.exponentialRampToValueAtTime(0.0008, ac.currentTime + idx * 0.06 + dur)
      o.connect(g)
      g.connect(ac.destination)
      o.start(ac.currentTime + idx * 0.06)
      o.stop(ac.currentTime + idx * 0.06 + dur + 0.02)
    })
  } catch {}
}
const sfx = {
  click: () => playTone([520], 0.045, 0.03, 'triangle'),
  scan: () => playTone([1040, 1480], 0.12, 0.07, 'sine'),
  cash: () => playTone([880, 1175, 1568], 0.16, 0.06, 'triangle'),
  bell: () => playTone([1318, 1760], 0.34, 0.055, 'sine'),
  stitch: () => playTone([320, 420, 340], 0.06, 0.035, 'square'),
}

// ============================================================================
// DOM REFS & HUD SYNC
// ============================================================================
const $ = s => document.querySelector(s)
const viewportEl = $('#sceneViewport')
const layerA = $('#sceneLayerA')
const layerB = $('#sceneLayerB')
const diegeticEl = $('#diegeticOverlay')
const hotspotsEl = $('#hotspotsLayer')
const deskOverlayEl = $('#deskOverlay')
const cueBarEl = $('#cueBar')
const toastEl = $('#toast')
const modalBackdrop = $('#modalBackdrop')
const modalKicker = $('#modalKicker')
const modalTitle = $('#modalTitle')
const modalTabs = $('#modalTabs')
const modalBody = $('#modalBody')
const modalFoot = $('#modalFoot')

let activeLayer = 0
let toastTimer = null

function toast(msg) {
  toastEl.textContent = msg
  toastEl.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600)
}

function fmtClock(mins) {
  const h = Math.floor(mins / 60) % 24
  const m = Math.floor(mins % 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function updateHud(persist = true) {
  const fl = state.floors.find(f => f.floor === state.currentFloor) || state.floors[0]
  $('#hudDay').textContent = `第 ${state.day} 天`
  $('#hudClock').textContent = fmtClock(state.minutes)
  $('#hudCash').textContent = `¥ ${Math.round(state.cash).toLocaleString('en-US')}`
  document.body.dataset.light = String(state.lightMode)
  document.body.dataset.floor = String(state.currentFloor)

  document.querySelectorAll('#camRail button').forEach(b => {
    b.classList.toggle('on', b.dataset.cam === state.cam)
  })
  document.querySelectorAll('#bottomDock button').forEach(b => {
    const active =
      (b.dataset.tool === 'wardrobe' && state.cam === 'hands') ||
      (b.dataset.tool === 'atelier' && state.cam === 'atelier') ||
      (b.dataset.tool === 'checkout' && state.cam === 'counter')
    b.classList.toggle('on', active)
  })
  const pillBrand = $('.pill-brand')
  if (pillBrand) pillBrand.textContent = state.currentFloor === 1 ? '人靠衣装' : `人靠衣装 · ${fl.label}`
  if (persist) saveState()
}

// ============================================================================
// 2.5D DEPTH PARALLAX + REAL-TIME PARISIAN SUNBEAMS & DUST MOTES
// ============================================================================
const fxCanvas = $('#fxCanvas')
const fxCtx = fxCanvas.getContext('2d')
let fxW = 1600, fxH = 900
const motes = Array.from({ length: 46 }, (_, i) => ({
  x: (i * 97 % 100) / 100,
  y: (i * 61 % 100) / 100,
  r: 1.1 + (i % 4) * 0.75,
  vx: -0.004 - (i % 5) * 0.0012,
  vy: 0.003 + (i % 3) * 0.0015,
  phase: i * 0.7,
}))

function resizeFx() {
  const rect = viewportEl.getBoundingClientRect()
  fxW = Math.max(640, Math.round(rect.width))
  fxH = Math.max(360, Math.round(rect.height))
  fxCanvas.width = fxW
  fxCanvas.height = fxH
}
window.addEventListener('resize', resizeFx)
resizeFx()

let targetPx = 0, targetPy = 0, curPx = 0, curPy = 0
window.addEventListener('pointermove', e => {
  if (!modalBackdrop.hidden) return
  const nx = (e.clientX / window.innerWidth) * 2 - 1
  const ny = (e.clientY / window.innerHeight) * 2 - 1
  targetPx = -nx * 14
  targetPy = -ny * 8
})

function renderFx(now) {
  curPx += (targetPx - curPx) * 0.08
  curPy += (targetPy - curPy) * 0.08
  viewportEl.style.setProperty('--px', `${curPx.toFixed(2)}px`)
  viewportEl.style.setProperty('--py', `${curPy.toFixed(2)}px`)

  fxCtx.clearRect(0, 0, fxW, fxH)
  const isNight = state.lightMode === 2

  if (!isNight && state.cam !== 'facade') {
    const beamAlpha = state.lightMode === 1 ? 0.075 : 0.052
    fxCtx.save()
    fxCtx.globalCompositeOperation = 'screen'
    const fromRight = state.cam === 'hall' || state.cam === 'atelier'
    const xStart = fromRight ? fxW * 0.94 : fxW * 0.08
    const dir = fromRight ? -1 : 1
    for (let i = 0; i < 3; i++) {
      const shimmer = 0.85 + 0.15 * Math.sin(now * 0.0007 + i * 1.4)
      const grad = fxCtx.createLinearGradient(xStart, fxH * (0.08 + i * 0.12), xStart + dir * fxW * 0.56, fxH * 0.92)
      grad.addColorStop(0, `rgba(255, 240, 200, ${(beamAlpha * shimmer).toFixed(4)})`)
      grad.addColorStop(0.55, `rgba(255, 232, 185, ${(beamAlpha * 0.42 * shimmer).toFixed(4)})`)
      grad.addColorStop(1, 'rgba(255, 224, 170, 0)')
      fxCtx.fillStyle = grad
      fxCtx.beginPath()
      const ox = xStart + dir * (i * fxW * 0.07)
      fxCtx.moveTo(ox, fxH * 0.04)
      fxCtx.lineTo(ox + dir * fxW * 0.14, fxH * 0.04)
      fxCtx.lineTo(ox + dir * fxW * 0.56, fxH * 0.96)
      fxCtx.lineTo(ox + dir * fxW * 0.34, fxH * 0.96)
      fxCtx.closePath()
      fxCtx.fill()
    }
    fxCtx.restore()
  }

  if ((state.cam === 'hall' && state.currentFloor === 1) || state.cam === 'counter') {
    const cx = state.cam === 'hall' ? fxW * 0.495 : fxW * 0.595
    const cy = state.cam === 'hall' ? fxH * 0.19 : fxH * 0.15
    const pulse = 1 + 0.05 * Math.sin(now * 0.0018)
    const g = fxCtx.createRadialGradient(cx, cy, 4, cx, cy, fxW * 0.16 * pulse)
    g.addColorStop(0, isNight ? 'rgba(255, 222, 152, 0.28)' : 'rgba(255, 238, 198, 0.15)')
    g.addColorStop(0.5, isNight ? 'rgba(255, 206, 130, 0.10)' : 'rgba(255, 224, 168, 0.04)')
    g.addColorStop(1, 'rgba(255, 210, 140, 0)')
    fxCtx.fillStyle = g
    fxCtx.fillRect(cx - fxW * 0.18, cy - fxW * 0.18, fxW * 0.36, fxW * 0.36)
  }

  if (!isNight && state.cam !== 'facade') {
    for (const m of motes) {
      m.x = (m.x + m.vx * 0.016 + 1) % 1
      m.y = (m.y + m.vy * 0.016 + 1) % 1
      const alpha = (0.18 + 0.22 * Math.sin(now * 0.0016 + m.phase)) * (state.lightMode === 1 ? 1.25 : 1)
      const px = m.x * fxW, py = m.y * fxH
      const mg = fxCtx.createRadialGradient(px, py, 0, px, py, m.r * 3.2)
      mg.addColorStop(0, `rgba(255, 245, 214, ${alpha.toFixed(3)})`)
      mg.addColorStop(1, 'rgba(255, 240, 200, 0)')
      fxCtx.fillStyle = mg
      fxCtx.beginPath()
      fxCtx.arc(px, py, m.r * 3.2, 0, Math.PI * 2)
      fxCtx.fill()
    }
  }
  requestAnimationFrame(renderFx)
}
requestAnimationFrame(renderFx)

// ============================================================================
// CAMERA SWITCHING & WORLD-SPACE DIEGETIC CALLOUTS
// ============================================================================
function setCue(txt, ok = false) {
  if (!txt) { cueBarEl.hidden = true; return }
  cueBarEl.hidden = false
  cueBarEl.textContent = txt
  cueBarEl.classList.toggle('ok', ok)
}

function makeCallout({ x, y, text, price = '', sub = '', dir = 'right', pulse = false, onClick }) {
  const el = document.createElement('button')
  el.className = `callout-tag ${dir}${pulse ? ' pulse' : ''}`
  el.style.left = `${x}%`
  el.style.top = `${y}%`
  el.innerHTML = `
    <span class="callout-dot"></span>
    <span class="callout-line"></span>
    <span class="callout-card">
      <span>${text}</span>
      ${price ? `<span class="price">${price}</span>` : ''}
      ${sub ? `<span class="sub">${sub}</span>` : ''}
    </span>
  `
  el.addEventListener('click', e => {
    e.stopPropagation()
    sfx.click()
    onClick?.()
  })
  hotspotsEl.appendChild(el)
}

function resolveSceneImage(camKey) {
  const cfg = SCENES[camKey]
  if (camKey === 'hall') return FLOOR_HALL_IMAGES[state.currentFloor] || cfg.img
  if (camKey === 'counter' && !state.pendingCheckout.active && cfg.imgIdle) return cfg.imgIdle
  return cfg.img
}

function switchCam(camKey) {
  if (!SCENES[camKey]) return
  state.cam = camKey
  const imgUrl = resolveSceneImage(camKey)

  viewportEl.classList.add('dolly-in')
  setTimeout(() => viewportEl.classList.remove('dolly-in'), 260)

  const nextEl = activeLayer === 0 ? layerB : layerA
  const prevEl = activeLayer === 0 ? layerA : layerB
  nextEl.style.backgroundImage = `url("${imgUrl}")`
  nextEl.classList.add('active')
  prevEl.classList.remove('active')
  activeLayer = 1 - activeLayer

  renderSceneInteractive()
  updateHud(false)
}

function renderSceneInteractive() {
  diegeticEl.innerHTML = ''
  hotspotsEl.innerHTML = ''
  deskOverlayEl.innerHTML = ''
  deskOverlayEl.hidden = true
  setCue(SCENES[state.cam]?.cue || '')

  const sku = state.items[state.selectedSku] || state.items[9]
  const curFl = state.floors.find(f => f.floor === state.currentFloor) || state.floors[0]

  if (state.cam === 'hall') {
    if (state.currentFloor === 1) {
      diegeticEl.innerHTML = `
        <div class="hand-tag-ink">
          ${sku.name}
          <small>¥ ${sku.price} · 余 ${sku.stock} 件</small>
        </div>
      `
      makeCallout({
        x: 84.5, y: 43.2,
        text: `${sku.name} ·`,
        price: `¥ ${sku.price}`,
        dir: 'right',
        pulse: true,
        onClick: () => openQuickPriceModal(sku.id),
      })
      makeCallout({
        x: 18.5, y: 55.5,
        text: state.pendingCheckout.active ? '收银结账' : '实体收银台',
        price: state.pendingCheckout.active ? '待扫码' : '',
        dir: 'right',
        pulse: state.pendingCheckout.active,
        onClick: () => switchCam('counter'),
      })
      makeCallout({
        x: 61.5, y: 47.0,
        text: '接待顾客',
        sub: '穿搭推荐',
        dir: 'left',
        onClick: () => switchCam('customer'),
      })
      makeCallout({
        x: 34.5, y: 42.5,
        text: '挂架选款',
        sub: '面料印花',
        dir: 'right',
        onClick: () => switchCam('hands'),
      })
    } else {
      // Dedicated Upper Floor / B1 Runway Showroom callouts!
      if (state.currentFloor === 3) {
        diegeticEl.innerHTML = `
          <div class="wall-brass-sign">
            <span class="cn">人 靠 衣 装 · ${curFl.label}</span>
            <span class="en">${curFl.name}</span>
          </div>
        `
      }
      setCue(`${curFl.label}「${curFl.name}」实景展厅 · ${curFl.style}`)
      makeCallout({
        x: 32, y: 50,
        text: `${curFl.label} 专柜选款`,
        price: `${sku.name} ¥${sku.price}`,
        pulse: true,
        onClick: () => openWardrobeModal(),
      })
      makeCallout({
        x: 70, y: 46,
        text: '黄铜电梯 · 返回 1F / 切换楼层',
        dir: 'left',
        onClick: () => openLedgerModal('floors'),
      })
    }
  } else if (state.cam === 'counter') {
    if (!state.pendingCheckout.active) {
      diegeticEl.innerHTML = `
        <div class="wall-brass-sign">
          <span class="cn">人 靠 衣 装</span>
          <span class="en">F L E U R &nbsp; A T E L I E R</span>
        </div>
      `
      makeCallout({
        x: 50, y: 66,
        text: '呼叫下一位结账顾客',
        price: '+订单',
        pulse: true,
        onClick: () => spawnNextCheckout(),
      })
      makeCallout({
        x: 10.5, y: 61,
        text: '复古收银机',
        sub: '今日小票',
        onClick: () => openLedgerModal('receipt'),
      })
    } else {
      mountCheckoutScanner()
    }
  } else if (state.cam === 'hands') {
    if (state.customMotifDataUrl) {
      diegeticEl.innerHTML = `<img class="hands-print-overlay" src="${state.customMotifDataUrl}" alt="" />`
    }
    makeCallout({
      x: 67, y: 40,
      text: `${sku.name} ·`,
      price: `¥ ${sku.price}`,
      pulse: true,
      onClick: () => openQuickPriceModal(sku.id),
    })
    makeCallout({
      x: 24, y: 58,
      text: '手绘专属印花',
      sub: FABRICS[state.selectedFabric].name,
      dir: 'right',
      onClick: () => openAtelierModal('print'),
    })
    makeCallout({
      x: 78, y: 76,
      text: '补货上架',
      price: `+3件 (¥${sku.cost * 3})`,
      dir: 'left',
      onClick: () => restockItem(sku.id, 3),
    })
  } else if (state.cam === 'customer') {
    mountCustomerConsultation()
  } else if (state.cam === 'fitting') {
    makeCallout({
      x: 83, y: 54,
      text: '黄铜试衣回收车',
      price: state.returnsWaiting > 0 ? `待整理 ×${state.returnsWaiting}` : '已整洁',
      dir: 'left',
      pulse: state.returnsWaiting > 0,
      onClick: () => {
        if (state.returnsWaiting > 0) {
          const tip = state.returnsWaiting * 18
          state.cash += tip
          state.todayRevenue += tip
          state.satisfaction = Math.min(100, state.satisfaction + 2)
          state.returnsWaiting = 0
          sfx.cash()
          toast(`已将试穿衣物抚平挂回原架，口碑提升 +¥${tip}`)
          renderSceneInteractive()
          updateHud()
        } else {
          toast('试衣沙龙整洁如新，顾客试穿体验极佳')
        }
      },
    })
    makeCallout({
      x: 41, y: 48,
      text: '拱形落地试衣镜',
      sub: '查看货架搭配',
      dir: 'right',
      onClick: () => openWardrobeModal(),
    })
  } else if (state.cam === 'atelier') {
    makeCallout({
      x: 43, y: 58,
      text: '复古缝纫机 · 顾客改衣',
      price: '+¥58',
      pulse: true,
      onClick: () => openAtelierModal('alter'),
    })
    makeCallout({
      x: 77, y: 47,
      text: '亚麻打版人台',
      sub: '手绘原创印花',
      dir: 'left',
      onClick: () => openAtelierModal('print'),
    })
    makeCallout({
      x: 19, y: 31,
      text: '30色线轴与面料库',
      sub: '6种真实面料',
      dir: 'right',
      onClick: () => openAtelierModal('fabrics'),
    })
  } else if (state.cam === 'facade') {
    diegeticEl.innerHTML = `
      <div class="facade-brass-sign"><span class="cn">人 靠 衣 装</span></div>
      <div class="facade-chalk">今日推荐<br/>${sku.name}<br/>¥ ${sku.price}</div>
    `
    makeCallout({
      x: 24, y: 74,
      text: '春日街迎客黑板',
      sub: '招揽客流',
      pulse: true,
      onClick: () => {
        sfx.bell()
        state.minutes += 15
        spawnNextCheckout(true)
        toast('敲响门头黄铜迎客铃！新一批巴黎街客正步入店内')
        updateHud()
      },
    })
    makeCallout({
      x: 72, y: 54,
      text: '多楼层扩建蓝图',
      sub: `当前 ${curFl.label}`,
      dir: 'left',
      onClick: () => openLedgerModal('floors'),
    })
  }
}

// ============================================================================
// INTERACTIVE BARCODE LASER SCANNER & CASH CHANGE DRAWER
// ============================================================================
function mountCheckoutScanner() {
  const ck = state.pendingCheckout
  const item = state.items[ck.skuId] || state.items[0]
  deskOverlayEl.hidden = false
  deskOverlayEl.innerHTML = `
    <div class="scan-overlay" id="scanPad">
      <svg class="scan-svg" viewBox="0 0 1000 562" preserveAspectRatio="none">
        <line id="laserLine" x1="628" y1="382" x2="532" y2="424" stroke="#FF4455" stroke-width="2.6" stroke-linecap="round" opacity="0.88" />
        <circle id="laserDot" cx="532" cy="424" r="5" fill="#FF4455" opacity="0.92" />
      </svg>
      <div id="scanTarget" class="scan-target" title="将扫码红光移至此处并停留"></div>
      <div class="scan-progress"><i id="scanBar"></i></div>
      <div class="checkout-panel">
        <h3>${ck.customer} · 收银结账</h3>
        <p>${item.name} × ${ck.qty} · 应收 <strong class="tabular" style="color:var(--emerald)">¥ ${ck.total}</strong></p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn" id="btnQuickScan">${ck.scanned ? '打开找零收银匣' : '一键对准扫码'}</button>
          <button class="btn sec" id="btnCardPay">刷卡直接入账</button>
        </div>
      </div>
    </div>
  `
  const pad = $('#scanPad')
  const line = $('#laserLine')
  const dot = $('#laserDot')
  const target = $('#scanTarget')
  const bar = $('#scanBar')

  let holdPct = ck.scanned ? 100 : 0
  let locked = false

  function completeScan() {
    if (ck.scanned) return
    ck.scanned = true
    bar.style.width = '100%'
    target.classList.add('lock')
    line.setAttribute('stroke', '#4AE298')
    dot.setAttribute('fill', '#4AE298')
    sfx.scan()
    setCue(`✓ 条码核验通过！${item.name} ¥${ck.total} — 请完成找零或刷卡入账`, true)
    const btn = $('#btnQuickScan')
    if (btn) btn.textContent = '打开找零收银匣'
    setTimeout(() => openCashDrawerModal(), 360)
  }

  pad.addEventListener('pointermove', e => {
    const rect = pad.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width
    const ny = (e.clientY - rect.top) / rect.height
    const tx = nx * 1000, ty = ny * 562
    line.setAttribute('x2', tx.toFixed(1))
    line.setAttribute('y2', ty.toFixed(1))
    dot.setAttribute('cx', tx.toFixed(1))
    dot.setAttribute('cy', ty.toFixed(1))

    const hit = Math.abs(nx - 0.532) < 0.068 && Math.abs(ny - 0.755) < 0.085
    locked = hit
    target.classList.toggle('lock', hit || ck.scanned)
    line.setAttribute('stroke', hit || ck.scanned ? '#4AE298' : '#FF4455')
    dot.setAttribute('fill', hit || ck.scanned ? '#4AE298' : '#FF4455')
  })

  function tickScan() {
    if (state.cam !== 'counter' || !state.pendingCheckout.active) return
    if (!ck.scanned) {
      if (locked) {
        holdPct = Math.min(100, holdPct + 4.4)
        if (holdPct >= 100) completeScan()
      } else {
        holdPct = Math.max(0, holdPct - 1.8)
      }
      bar.style.width = `${holdPct}%`
    }
    requestAnimationFrame(tickScan)
  }
  requestAnimationFrame(tickScan)

  $('#btnQuickScan').addEventListener('click', e => {
    e.stopPropagation()
    if (!ck.scanned) completeScan()
    else openCashDrawerModal()
  })
  $('#btnCardPay').addEventListener('click', e => {
    e.stopPropagation()
    finishCheckout(0)
  })
}

function finishCheckout(bonusTip = 0) {
  const ck = state.pendingCheckout
  if (!ck.active) return
  const earned = Math.round(ck.total * state.boostMult) + bonusTip
  const item = state.items[ck.skuId] || state.items[0]
  if (item.stock > 0) item.stock -= 1
  state.cash += earned
  state.todayRevenue += earned
  state.todayOrders += 1
  state.minutes += 18
  state.returnsWaiting = Math.min(6, state.returnsWaiting + 1)
  ck.active = false
  ck.scanned = false
  sfx.cash()
  closeModal()
  toast(`成交入账 +¥${earned}！纸袋已递交顾客`)
  switchCam('counter')
  updateHud()
  saveState(true)
}

function spawnNextCheckout(silent = false) {
  const stocked = state.items.filter(i => i.stock > 0)
  const item = stocked[Math.floor(Math.random() * stocked.length)] || state.items[0]
  const cust = CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)]
  const total = item.price
  const paid = Math.ceil((total + 12) / 50) * 50
  state.pendingCheckout = {
    active: true,
    customer: cust.name,
    skuId: item.id,
    qty: 1,
    total,
    paid,
    scanned: false,
  }
  if (!silent) switchCam('counter')
}

function openCashDrawerModal() {
  const ck = state.pendingCheckout
  const need = Math.max(0, ck.paid - ck.total)
  let given = 0
  const bills = [50, 20, 10, 5, 2, 1]

  openModal({
    kicker: 'CHECKOUT REGISTER · 法式现金收银匣',
    title: '精准找零与递袋',
    render: () => {
      modalBody.innerHTML = `
        <div class="lcd-box">
          <div>
            <small style="color:var(--ink-muted)">顾客实付 ¥${ck.paid} · 应收 ¥${ck.total}</small>
            <div style="font-size:13px;color:var(--ink-soft)">需找零 <strong class="tabular">¥ ${need}</strong></div>
          </div>
          <div class="val tabular" id="chgVal">已取 ¥ 0</div>
        </div>
        <div class="bill-grid">
          ${bills.map(b => `<button class="bill-btn" data-b="${b}">+ ¥${b}</button>`).join('')}
          <button class="bill-btn" id="btnResetChg" style="background:#EFE4D4">重取</button>
          <button class="bill-btn" id="btnExactChg" style="background:#E6F2EC;color:#1A473A">一键精准</button>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button class="btn sec" id="btnCancelChg">返回扫码</button>
          <button class="btn" id="btnDeliverBag" disabled>确认找零并递交牛皮纸袋</button>
        </div>
      `
      const syncChg = () => {
        $('#chgVal').textContent = `已取 ¥ ${given}`
        const ok = given === need
        $('#btnDeliverBag').disabled = !ok
        $('#chgVal').style.color = ok ? '#1B6645' : (given > need ? '#A53D2A' : 'var(--emerald-deep)')
      }
      modalBody.querySelectorAll('[data-b]').forEach(b => b.addEventListener('click', () => {
        sfx.click()
        given += Number(b.dataset.b)
        syncChg()
      }))
      $('#btnResetChg').addEventListener('click', () => { given = 0; syncChg() })
      $('#btnExactChg').addEventListener('click', () => { sfx.click(); given = need; syncChg() })
      $('#btnCancelChg').addEventListener('click', closeModal)
      $('#btnDeliverBag').addEventListener('click', () => finishCheckout(12))
      syncChg()
    },
  })
}

// ============================================================================
// CUSTOMER STYLING CONSULTATION
// ============================================================================
function mountCustomerConsultation() {
  const c = CUSTOMERS[state.customerIdx % CUSTOMERS.length]
  const picks = [state.items[c.wantIds[0]], state.items[c.wantIds[1]], state.items[(c.wantIds[2] + 3) % state.items.length]]
  deskOverlayEl.hidden = false
  deskOverlayEl.innerHTML = `
    <div class="dialogue-card">
      <div class="dialogue-meta">
        <span class="dialogue-name">${c.name}</span>
        <span class="dialogue-budget">预算约 ¥${c.budget}</span>
      </div>
      <p class="dialogue-quote">${c.quote}</p>
      <div class="rec-grid">
        ${picks.map(it => `
          <button class="rec-card" data-rec="${it.id}">
            <img src="assets/thumbs/${it.code}.webp" alt="${it.name}" />
            <strong>${it.name}</strong>
            <span>¥${it.price} · 余${it.stock}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `
  deskOverlayEl.querySelectorAll('[data-rec]').forEach(btn => btn.addEventListener('click', () => {
    const id = Number(btn.dataset.rec)
    const it = state.items[id]
    const match = c.wantIds.includes(id)
    const tip = match ? 28 : 10
    state.selectedSku = id
    state.satisfaction = Math.min(100, state.satisfaction + (match ? 3 : 1))
    state.pendingCheckout = {
      active: true,
      customer: c.name,
      skuId: id,
      qty: 1,
      total: it.price + tip,
      paid: Math.ceil((it.price + tip + 12) / 50) * 50,
      scanned: false,
    }
    state.customerIdx = (state.customerIdx + 1) % CUSTOMERS.length
    sfx.bell()
    toast(match ? `搭配极合心意！${c.name} 决定立刻买单（含搭配小费 +¥${tip}）` : `${c.name} 很喜欢你的推荐，已携衣前往收银台`)
    switchCam('counter')
  }))
}

// ============================================================================
// PARISIAN ATELIER LEDGER MODALS
// ============================================================================
function openModal({ kicker, title, tabs = null, activeTab = '', render, footHtml = '' }) {
  modalKicker.textContent = kicker
  modalTitle.textContent = title
  if (tabs) {
    modalTabs.hidden = false
    modalTabs.innerHTML = tabs.map(t => `<button data-tab="${t.key}" class="${t.key === activeTab ? 'on' : ''}">${t.label}</button>`).join('')
    modalTabs.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      sfx.click()
      modalTabs.querySelectorAll('button').forEach(x => x.classList.remove('on'))
      b.classList.add('on')
      render(b.dataset.tab)
    }))
  } else {
    modalTabs.hidden = true
    modalTabs.innerHTML = ''
  }
  if (footHtml) {
    modalFoot.hidden = false
    modalFoot.innerHTML = footHtml
  } else {
    modalFoot.hidden = true
  }
  modalBackdrop.hidden = false
  render(activeTab)
}

function closeModal() { modalBackdrop.hidden = true }
$('#modalClose').addEventListener('click', () => { sfx.click(); closeModal() })
modalBackdrop.addEventListener('click', e => { if (e.target === modalBackdrop) closeModal() })

function restockItem(id, qty = 3) {
  const it = state.items[id]
  const cost = it.cost * qty
  if (state.cash < cost) {
    toast('现金不足，可前往右上角「福利」领取救急补贴或先完成收银')
    return false
  }
  state.cash -= cost
  state.todayCost += cost
  it.stock += qty
  sfx.click()
  toast(`已补货「${it.name}」+${qty} 件（成本 -¥${cost}）`)
  updateHud()
  if (state.cam === 'hall' || state.cam === 'hands') renderSceneInteractive()
  return true
}

function openQuickPriceModal(id) {
  const it = state.items[id]
  state.selectedSku = id
  openModal({
    kicker: `GARMENT HANGTAG · ${it.en.toUpperCase()}`,
    title: `${it.name} · 吊牌定价与补货`,
    render: () => {
      const margin = it.price - it.cost
      modalBody.innerHTML = `
        <div style="display:grid;grid-template-columns:180px 1fr;gap:18px;align-items:center">
          <img src="assets/thumbs/${it.code}.webp" alt="${it.name}" style="width:100%;border-radius:6px;border:1px solid #DFD1B4" />
          <div>
            <div style="font-size:12.5px;color:var(--ink-muted);margin-bottom:6px">面料：${it.fabric} · 风格：${it.style}</div>
            <div class="lcd-box" style="margin-bottom:10px">
              <span>吊牌零售价（进价 ¥${it.cost} · 毛利 ¥${margin}）</span>
              <span class="val tabular">¥ ${it.price}</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
              <button class="btn sec sm" id="qpM10">- ¥10</button>
              <button class="btn sec sm" id="qpP10">+ ¥10</button>
              <button class="btn sec sm" id="qpP20">+ ¥20</button>
              <button class="btn gold sm" id="qpRestock">补货 +3 件（¥${it.cost * 3}）</button>
            </div>
            <div style="display:flex;gap:8px">
              <button class="btn" id="qpInspect">切换至手部近距检视</button>
              <button class="btn sec" id="qpDone">完成并返回大厅</button>
            </div>
          </div>
        </div>
      `
      const adj = delta => {
        it.price = Math.max(it.cost + 10, Math.min(580, it.price + delta))
        sfx.click()
        openQuickPriceModal(id)
        renderSceneInteractive()
        updateHud()
      }
      $('#qpM10').addEventListener('click', () => adj(-10))
      $('#qpP10').addEventListener('click', () => adj(10))
      $('#qpP20').addEventListener('click', () => adj(20))
      $('#qpRestock').addEventListener('click', () => { if (restockItem(id, 3)) openQuickPriceModal(id) })
      $('#qpInspect').addEventListener('click', () => { closeModal(); switchCam('hands') })
      $('#qpDone').addEventListener('click', () => { closeModal(); renderSceneInteractive() })
    },
  })
}

function openWardrobeModal() {
  openModal({
    kicker: 'CURATED COLLECTION · 12 款实拍服饰货盘',
    title: '精品选款、调价与补货',
    render: () => {
      modalBody.innerHTML = `
        <div class="item-grid">
          ${state.items.map(it => `
            <div class="item-card">
              <img class="thumb" src="assets/thumbs/${it.code}.webp" alt="${it.name}" />
              <div class="info">
                <h4>${it.name}</h4>
                <div class="meta"><span>${it.fabric}</span><b>¥${it.price}</b></div>
                <div class="meta"><span>进价 ¥${it.cost}</span><span>在架 ${it.stock} 件</span></div>
                <div class="actions">
                  <button class="btn sec sm" data-price="${it.id}">调价/展示</button>
                  <button class="btn sm" data-buy="${it.id}">补货+3</button>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      `
      modalBody.querySelectorAll('[data-price]').forEach(b => b.addEventListener('click', () => openQuickPriceModal(Number(b.dataset.price))))
      modalBody.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => { if (restockItem(Number(b.dataset.buy), 3)) openWardrobeModal() }))
    },
  })
}

function openAtelierModal(startTab = 'print') {
  openModal({
    kicker: 'PARISIAN ATELIER · 原创印花与改衣工坊',
    title: '面料工艺、手绘印花与缝纫改衣',
    tabs: [
      { key: 'print', label: '手绘印花画板' },
      { key: 'fabrics', label: '6种真实面料' },
      { key: 'alter', label: '复古缝纫改衣' },
    ],
    activeTab: startTab,
    render: tab => {
      if (tab === 'print') {
        modalBody.innerHTML = `
          <div class="atelier-split">
            <div>
              <canvas id="motifCanvas" width="240" height="240"></canvas>
              <div class="swatch-row" id="inkRow">
                ${['#FFF5DC', '#F0C778', '#224D45', '#D68976', '#3A546B'].map((c, i) => `
                  <button class="swatch-dot ${i === 0 ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="画笔颜色"></button>
                `).join('')}
              </div>
            </div>
            <div>
              <h4 style="margin:0 0 6px;font-family:var(--serif);font-size:16px;color:var(--emerald-deep)">绘制春日植物纹样</h4>
              <p style="margin:0 0 12px;font-size:12.5px;color:var(--ink-soft)">在左侧赤陶亚麻画布上手绘或盖印五瓣小花，点击应用即可直接映到「选款」视图的真实亚麻布面上，并提升原创溢价。</p>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
                <button class="btn sec sm" id="btnStampBloom">印上五瓣花</button>
                <button class="btn sec sm" id="btnClearMotif">清空重绘</button>
              </div>
              <button class="btn" id="btnApplyMotif">应用印花到实景样衣（+¥40 研发奖）</button>
            </div>
          </div>
        `
        const c = $('#motifCanvas')
        const ctx = c.getContext('2d')
        let ink = '#FFF5DC', down = false
        const resetBg = () => {
          ctx.fillStyle = '#A84E3C'; ctx.fillRect(0, 0, 240, 240)
          for (let i = 0; i < 240; i += 4) {
            ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(i, 0, 1, 240)
            ctx.fillStyle = 'rgba(25,10,5,0.05)'; ctx.fillRect(0, i, 240, 1)
          }
        }
        const stamp = (cx, cy, r = 24) => {
          ctx.strokeStyle = ink; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath()
          for (let i = 0; i <= 60; i++) {
            const a = (i / 60) * Math.PI * 2, rad = r + r * 0.42 * Math.cos(a * 5)
            const x = cx + Math.sin(a) * rad, y = cy - Math.cos(a) * rad
            i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
          }
          ctx.stroke()
        }
        resetBg()
        stamp(82, 118, 26); stamp(162, 122, 22)

        const pt = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * 240 / r.width, (e.clientY - r.top) * 240 / r.height] }
        c.addEventListener('pointerdown', e => { down = true; c.setPointerCapture(e.pointerId); const [x, y] = pt(e); ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y) })
        c.addEventListener('pointermove', e => { if (!down) return; const [x, y] = pt(e); ctx.lineTo(x, y); ctx.stroke() })
        c.addEventListener('pointerup', () => { down = false })
        $('#inkRow').querySelectorAll('.swatch-dot').forEach(b => b.addEventListener('click', () => {
          $('#inkRow').querySelectorAll('.swatch-dot').forEach(x => x.classList.remove('on'))
          b.classList.add('on'); ink = b.dataset.c
        }))
        $('#btnStampBloom').addEventListener('click', () => { sfx.click(); stamp(42 + Math.random() * 156, 42 + Math.random() * 156, 18 + Math.random() * 10) })
        $('#btnClearMotif').addEventListener('click', () => { sfx.click(); resetBg() })
        $('#btnApplyMotif').addEventListener('click', () => {
          state.customMotifDataUrl = c.toDataURL('image/png')
          state.cash += 40
          state.todayRevenue += 40
          sfx.cash()
          closeModal()
          toast('专属植物印花已印制到样衣，并获得原创补贴 +¥40！')
          switchCam('hands')
          updateHud()
        })
      } else if (tab === 'fabrics') {
        modalBody.innerHTML = `
          <div class="item-grid">
            ${FABRICS.map((f, idx) => `
              <div class="item-card">
                <img class="thumb" src="assets/thumbs/${f.code}.webp" alt="${f.name}" />
                <div class="info">
                  <h4>${f.name}</h4>
                  <div class="meta"><span>${f.desc}</span></div>
                  <div class="actions">
                    <button class="btn ${state.selectedFabric === idx ? '' : 'sec'} sm" data-fb="${idx}">
                      ${state.selectedFabric === idx ? '当前使用中' : '选用此面料'}
                    </button>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        `
        modalBody.querySelectorAll('[data-fb]').forEach(b => b.addEventListener('click', () => {
          state.selectedFabric = Number(b.dataset.fb)
          sfx.click()
          toast(`已切换工坊主力面料为「${FABRICS[state.selectedFabric].name}」`)
          updateHud()
          openAtelierModal('fabrics')
        }))
      } else {
        let pct = 0
        modalBody.innerHTML = `
          <div style="display:grid;grid-template-columns:220px 1fr;gap:18px;align-items:center">
            <img src="assets/thumbs/EQ01.webp" alt="复古缝纫机" style="width:100%;border-radius:6px;border:1px solid #DFD1B4" />
            <div>
              <h4 style="margin:0 0 6px;font-family:var(--serif);font-size:17px;color:var(--emerald-deep)">高腰阔腿裤 · 裤脚精修工单</h4>
              <p style="margin:0 0 12px;font-size:13px;color:var(--ink-soft)">连续踩踏缝纫机推进走线进度，完成后即刻交付顾客赚取改衣工费 <strong>+¥58</strong>。</p>
              <div class="lcd-box" style="margin-bottom:12px">
                <span>细密车线进度</span>
                <span class="val tabular" id="sewPct">0%</span>
              </div>
              <button class="btn" id="btnSewStep">踩动复古缝纫机走线（+25%）</button>
            </div>
          </div>
        `
        $('#btnSewStep').addEventListener('click', () => {
          pct = Math.min(100, pct + 25)
          sfx.stitch()
          $('#sewPct').textContent = `${pct}%`
          if (pct >= 100) {
            state.cash += 58
            state.todayRevenue += 58
            state.minutes += 12
            sfx.cash()
            closeModal()
            toast('改衣工单完美交付！入账改衣费 +¥58')
            updateHud()
          }
        })
      }
    },
  })
}

function openLedgerModal(startTab = 'overview') {
  openModal({
    kicker: 'FLEUR ATELIER LEDGER · 法式手工经营手账',
    title: '店铺经营、扩建、云存档与好友联机',
    tabs: [
      { key: 'overview', label: '经营总览' },
      { key: 'catalog', label: '设备与陈设' },
      { key: 'floors', label: '多楼层扩建' },
      { key: 'receipt', label: '营业日报小票' },
      { key: 'coop', label: '账号与联机' },
    ],
    activeTab: startTab,
    render: tab => {
      if (tab === 'overview') {
        const profit = state.todayRevenue - state.todayCost
        const totalStock = state.items.reduce((s, x) => s + x.stock, 0)
        modalBody.innerHTML = `
          <div class="kpi-strip">
            <div class="kpi-tile"><small>店铺现金</small><strong>¥ ${Math.round(state.cash).toLocaleString('en-US')}</strong></div>
            <div class="kpi-tile"><small>今日营收</small><strong>¥ ${state.todayRevenue}</strong></div>
            <div class="kpi-tile"><small>顾客满意度</small><strong>${state.satisfaction}%</strong></div>
            <div class="kpi-tile"><small>在架现货</small><strong>${totalStock} 件</strong></div>
          </div>
          <div class="lcd-box">
            <div>
              <strong>今日经营净利估算</strong>
              <div style="font-size:12px;color:var(--ink-muted)">成交 ${state.todayOrders} 单 · 待整理试衣间 ${state.returnsWaiting} 件 · 存档：${state.auth.loggedIn ? `云端账号 ${state.auth.displayName}` : (state.backendConnected ? '云端访客自动同步' : '本地即时存档')}</div>
            </div>
            <div class="val tabular">${profit >= 0 ? '+' : ''}¥ ${profit}</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn" id="ovGoReceipt">查看锯齿营业小票并打烊</button>
            <button class="btn sec" id="ovNextCustomer">呼叫新顾客结账</button>
            <button class="btn gold" id="ovPerks">打开 10 项自愿激励福利站</button>
          </div>
          <div class="legal-links">
            <a href="manual.html" target="_blank" rel="noopener">图文玩法说明书</a>
            <a href="legal.html" target="_blank" rel="noopener">隐私政策与用户协议（无内购 · 适龄 8+）</a>
          </div>
        `
        $('#ovGoReceipt').addEventListener('click', () => openLedgerModal('receipt'))
        $('#ovNextCustomer').addEventListener('click', () => { closeModal(); spawnNextCheckout() })
        $('#ovPerks').addEventListener('click', () => openPerksModal())
      } else if (tab === 'catalog') {
        const all = [...DEVICES.map(d => ({ ...d, kind: 'dev' })), ...PROPS.map(p => ({ ...p, kind: 'prop' }))]
        modalBody.innerHTML = `
          <div class="item-grid">
            ${all.map(x => {
              const owned = x.kind === 'dev' ? state.ownedDevices.includes(x.code) : state.ownedProps.includes(x.code)
              return `
                <div class="item-card">
                  <img class="thumb" src="assets/thumbs/${x.code}.webp" alt="${x.name}" />
                  <div class="info">
                    <h4>${x.name}</h4>
                    <div class="meta"><span>${x.bonus}</span><b>¥${x.price}</b></div>
                    <div class="actions">
                      <button class="btn ${owned ? 'sec' : ''} sm" data-buy-asset="${x.kind}:${x.code}:${x.price}" ${owned ? 'disabled' : ''}>
                        ${owned ? '已购置陈列' : '购置进店'}
                      </button>
                    </div>
                  </div>
                </div>
              `
            }).join('')}
          </div>
        `
        modalBody.querySelectorAll('[data-buy-asset]').forEach(b => b.addEventListener('click', () => {
          const [kind, code, priceStr] = b.dataset.buyAsset.split(':')
          const price = Number(priceStr)
          if (state.cash < price) return toast('现金不足，可先收银或前往福利站领取补贴')
          state.cash -= price
          state.todayCost += price
          if (kind === 'dev') state.ownedDevices.push(code)
          else state.ownedProps.push(code)
          sfx.cash()
          toast('新品实体陈设已入驻店面，氛围与收益加成生效！')
          updateHud()
          openLedgerModal('catalog')
        }))
      } else if (tab === 'floors') {
        modalBody.innerHTML = `
          <div class="perks-grid">
            ${state.floors.map(f => `
              <div class="perk-card">
                <div>
                  <h4>${f.label} · ${f.name}</h4>
                  <p>${f.style}${f.unlocked ? ' · 已竣工营业' : ` · 扩建预算 ¥${f.cost}`}</p>
                </div>
                ${f.unlocked
                  ? `<button class="btn ${state.currentFloor === f.floor ? 'sec' : ''} sm" data-fl="${f.floor}">${state.currentFloor === f.floor ? '当前所在' : '切换楼层'}</button>`
                  : `<button class="btn gold sm" data-unlock="${f.floor}">扩建开通</button>`}
              </div>
            `).join('')}
          </div>
        `
        modalBody.querySelectorAll('[data-fl]').forEach(b => b.addEventListener('click', () => {
          state.currentFloor = Number(b.dataset.fl)
          sfx.click()
          closeModal()
          switchCam('hall')
          updateHud()
          toast(`已乘黄铜电梯抵达 ${state.floors.find(x => x.floor === state.currentFloor).label} 实景展厅`)
        }))
        modalBody.querySelectorAll('[data-unlock]').forEach(b => b.addEventListener('click', () => {
          const f = state.floors.find(x => x.floor === Number(b.dataset.unlock))
          if (state.cash < f.cost) return toast(`扩建 ${f.label} 需要 ¥${f.cost}，当前现金不足`)
          state.cash -= f.cost
          f.unlocked = true
          state.currentFloor = f.floor
          sfx.cash()
          closeModal()
          switchCam('hall')
          updateHud()
          toast(`恭喜！${f.label}「${f.name}」正式落成开业！`)
        }))
      } else if (tab === 'receipt') {
        const rent = 80, wage = 20
        const net = state.todayRevenue - state.todayCost - rent - wage
        modalBody.innerHTML = `
          <div class="receipt-paper">
            <div style="text-align:center;margin-bottom:12px">
              <div class="serif" style="font-size:18px;letter-spacing:0.24em;font-weight:700;color:var(--emerald-deep)">人 靠 衣 装</div>
              <small style="color:var(--ink-muted)">FLEUR ATELIER · 第 ${state.day} 天营业结算单 · 成交 ${state.todayOrders} 单</small>
            </div>
            <div class="rc-row"><span>营业收入</span><span class="mono tabular">+${state.todayRevenue.toFixed(2)}</span></div>
            <div class="rc-row"><span>货品与采购成本</span><span class="mono tabular">-${state.todayCost.toFixed(2)}</span></div>
            <div class="rc-row"><span>兼职薪酬</span><span class="mono tabular">-${wage.toFixed(2)}</span></div>
            <div class="rc-row"><span>春日街店铺日租</span><span class="mono tabular">-${rent.toFixed(2)}</span></div>
            <div class="rc-row total"><span>今日净利润</span><span class="mono tabular">¥ ${net.toFixed(2)}</span></div>
            <div style="margin-top:16px">
              <button class="btn" id="btnNextDay" style="width:100%">打烊结算 · 开启第 ${state.day + 1} 天</button>
            </div>
          </div>
        `
        $('#btnNextDay').addEventListener('click', () => {
          state.day += 1
          state.minutes = 600
          state.cash = Math.max(0, state.cash - rent - wage)
          state.todayRevenue = 0
          state.todayCost = 0
          state.todayOrders = 0
          state.boostMult = 1
          state.claimedAds = {}
          sfx.bell()
          closeModal()
          toast(`早安！第 ${state.day} 天巴黎阳光正好，推门迎客！`)
          spawnNextCheckout(true)
          switchCam('hall')
          updateHud()
          saveState(true)
        })
      } else if (tab === 'coop') {
        const rm = state.coopRoom
        modalBody.innerHTML = `
          <div class="auth-grid">
            <div class="ledger-box">
              <h4>云端账号与跨设备存档</h4>
              ${state.auth.loggedIn ? `
                <p style="margin:0 0 10px;font-size:13px;color:var(--ink-soft)">已登录云端店主：<strong>${state.auth.displayName}</strong>（@${state.auth.username}）</p>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <button class="btn sm" id="btnSyncNow">立即云端备份</button>
                  <button class="btn sec sm" id="btnLogout">退出登录</button>
                </div>
              ` : `
                <div class="field-row">
                  <input class="field-input" id="authUser" placeholder="账号（3–20位字母/数字）" autocomplete="username" />
                  <input class="field-input" id="authPass" type="password" placeholder="密码（至少6位）" autocomplete="current-password" />
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <button class="btn sm" id="btnLogin">登录读档</button>
                  <button class="btn sec sm" id="btnRegister">注册新店主</button>
                </div>
              `}
            </div>
            <div class="ledger-box">
              <h4>春日街好友协作沙龙</h4>
              ${rm ? `
                <div style="font-size:12.5px;color:var(--ink-soft);margin-bottom:8px">
                  当前房号：<strong class="mono" style="color:var(--emerald-deep);font-size:15px">${rm.code}</strong>（${(rm.members || []).length} 人在店）
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
                  <button class="btn sm" id="btnCoopRestock">协作补货 +2</button>
                  <button class="btn gold sm" id="btnCoopPromo">联名宣传 +¥80</button>
                  <button class="btn sec sm" id="btnCopyRoom">复制房号</button>
                </div>
                <ul class="coop-log">
                  ${(rm.helps || []).slice(-3).reverse().map(h => `<li>${h.by} · ${h.msg}</li>`).join('') || '<li>等待好友加入或发起协作…</li>'}
                </ul>
              ` : `
                <div class="field-row">
                  <input class="field-input mono" id="coopCodeInput" placeholder="输入好友房号（留空自动创建）" />
                </div>
                <button class="btn sm" id="btnJoinRoom">创建 / 加入好友沙龙</button>
              `}
            </div>
          </div>
        `
        const doAuth = async (url) => {
          const username = $('#authUser')?.value.trim()
          const password = $('#authPass')?.value || ''
          if (!username || password.length < 6) return toast('请输入 3 位以上账号与至少 6 位密码')
          try {
            const r = await fetch(url, {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ username, password, display_name: username }),
            })
            const d = await r.json().catch(() => ({}))
            if (!r.ok) return toast(d.error || '认证失败')
            await fetchAuthMe()
            await apiGet()
            updateHud(false)
            sfx.cash()
            toast(url.includes('register') ? `注册成功！欢迎店主 ${username}` : `欢迎回来，已恢复云端进度！`)
            openLedgerModal('coop')
          } catch {
            toast('当前为离线独立预览，进度已自动保存在本机')
          }
        }
        $('#btnLogin')?.addEventListener('click', () => doAuth('/auth/login'))
        $('#btnRegister')?.addEventListener('click', () => doAuth('/auth/register'))
        $('#btnSyncNow')?.addEventListener('click', async () => {
          saveState(true)
          sfx.click()
          toast('已将当前实体店铺进度备份至云端！')
        })
        $('#btnLogout')?.addEventListener('click', async () => {
          try { await fetch('/auth/logout', { method: 'POST', credentials: 'same-origin' }) } catch {}
          state.auth = { loggedIn: false, username: '', displayName: '春日街店主' }
          toast('已退出云端账号')
          openLedgerModal('coop')
        })
        $('#btnJoinRoom')?.addEventListener('click', async () => {
          const code = $('#coopCodeInput')?.value.trim().toUpperCase() || ''
          if (IS_STANDALONE || !state.backendConnected) {
            state.coopRoom = { code: code || 'FLEUR-8806', host: state.auth.displayName, members: [{ name: state.auth.displayName }], helps: [] }
            toast(`已创建沙龙房号 ${state.coopRoom.code}`)
            return openLedgerModal('coop')
          }
          try {
            await apiPost({ action: 'v2_coop_join', code })
            sfx.bell()
            toast(`已加入好友沙龙 ${state.coopRoom?.code || code}`)
            openLedgerModal('coop')
          } catch (e) { toast(e.message) }
        })
        $('#btnCoopRestock')?.addEventListener('click', async () => {
          state.items.slice(0, 4).forEach(i => { i.stock += 2 })
          if (state.backendConnected) await apiPost({ action: 'v2_coop_help', kind: 'restock' }).catch(() => {})
          sfx.cash(); toast('好友协作补货成功！热销款各 +2 件'); updateHud(); openLedgerModal('coop')
        })
        $('#btnCoopPromo')?.addEventListener('click', async () => {
          state.cash += 80; state.todayRevenue += 80
          if (state.backendConnected) await apiPost({ action: 'v2_coop_help', kind: 'promo' }).catch(() => {})
          sfx.cash(); toast('好友联名宣传生效！入账 +¥80'); updateHud(); openLedgerModal('coop')
        })
        $('#btnCopyRoom')?.addEventListener('click', () => {
          navigator.clipboard?.writeText(rm.code).catch(() => {})
          toast(`已复制协作房号：${rm.code}`)
        })
      }
    },
  })
}

function openPerksModal() {
  openModal({
    kicker: 'VOLUNTARY REWARDED VIDEO · 10 项自愿激励福利站（无强弹广告）',
    title: '店铺自愿福利补给',
    render: () => {
      modalBody.innerHTML = `
        <p style="margin:0 0 12px;font-size:12.5px;color:var(--ink-soft)">本游戏坚持<strong>无内购、无强弹插屏广告</strong>，所有激励视频均需由你主动点击开启，观毕即刻发放对应经营奖励。</p>
        <div class="perks-grid">
          ${AD_PERKS.map(p => {
            const done = !!state.claimedAds[p.id]
            return `
              <div class="perk-card">
                <div>
                  <h4>${p.title}</h4>
                  <p>${p.desc}</p>
                </div>
                <button class="btn ${done ? 'sec' : 'gold'} sm" data-ad="${p.id}" ${done ? 'disabled' : ''}>
                  ${done ? '今日已领' : p.reward}
                </button>
              </div>
            `
          }).join('')}
        </div>
      `
      modalBody.querySelectorAll('[data-ad]').forEach(b => b.addEventListener('click', () => {
        const perk = AD_PERKS.find(x => x.id === b.dataset.ad)
        if (!perk || state.claimedAds[perk.id]) return
        b.disabled = true
        b.textContent = '播放中…'
        playRewardedAd(perk.id, () => {
          state.claimedAds[perk.id] = true
          if (perk.cash) { state.cash += perk.cash; state.todayRevenue += perk.cash }
          if (perk.gacha) {
            const bonus = 240 + Math.floor(Math.random() * 220)
            state.cash += bonus; state.todayRevenue += bonus
          }
          if (perk.stock) state.items.forEach(it => { it.stock += perk.stock })
          if (perk.boost) state.boostMult = 1.2
          if (perk.rush || perk.vip) spawnNextCheckout(true)
          sfx.cash()
          toast(`激励奖励已到账：${perk.title}（${perk.reward}）`)
          updateHud()
          saveState(true)
          openPerksModal()
        }, reason => {
          toast(reason || '激励视频已取消')
          openPerksModal()
        })
      }))
    },
  })
}

// ============================================================================
// WIRE TOP HUD & BOTTOM 4-ICON DOCK EVENTS + BOOT
// ============================================================================
$('#statusPill').addEventListener('click', () => { sfx.click(); openLedgerModal('overview') })
$('#btnPerks').addEventListener('click', () => { sfx.click(); openPerksModal() })
$('#btnLighting').addEventListener('click', () => {
  state.lightMode = (state.lightMode + 1) % 4
  const names = ['午后法式暖阳', '日落琥珀余晖', '晚间沙龙吊灯', '清晨柔白晨光']
  sfx.click()
  updateHud()
  toast(`已切换光影时段：${names[state.lightMode]}`)
})

document.querySelectorAll('#camRail button').forEach(b => b.addEventListener('click', () => {
  sfx.click()
  switchCam(b.dataset.cam)
}))

document.querySelectorAll('#bottomDock button').forEach(b => b.addEventListener('click', () => {
  sfx.click()
  const t = b.dataset.tool
  if (t === 'wardrobe') openWardrobeModal()
  else if (t === 'atelier') { switchCam('atelier'); openAtelierModal('print') }
  else if (t === 'checkout') switchCam('counter')
  else if (t === 'ledger') openLedgerModal('overview')
}))

window.atelierV2 = {
  switchCam,
  openWardrobeModal,
  openAtelierModal,
  openLedgerModal,
  openPerksModal,
  closeModal,
  setLight: m => { state.lightMode = m; updateHud() },
  state,
}

loadLocal()
layerA.style.backgroundImage = `url("${resolveSceneImage('hall')}")`
renderSceneInteractive()
updateHud(false)
;(async () => {
  await fetchAuthMe()
  await apiGet()
  layerA.style.backgroundImage = `url("${resolveSceneImage(state.cam)}")`
  renderSceneInteractive()
  updateHud(false)
})()
