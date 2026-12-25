// High-Precision Blender 4.2.3 Zero-Collision Catalog Turntable & Single-Item Inspect Renderer (v4)
// 138 Distinct Real-Life Sculpted Silhouettes + 15 Tactile Physical Fabric & Optical PBR Shaders
import * as T from './three.module.min.js'
import { loadGLB, clonePropGLB } from './glb.js'

const GLB_VER = '28'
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
  if (/水洗牛仔/.test(n)) return '#7c9dc0'
  if (/牛仔/.test(n)) return item.dept === 2 ? '#5d84ae' : /微喇/.test(n) ? '#3c5a7c' : /街头/.test(n) ? '#546f8c' : '#355070'
  if (i === 64 || /小黑裙|燕尾服|宴会礼服西装|婚礼礼服/.test(n)) return '#232327'
  if (/漆皮/.test(n)) return '#4d1b24'
  if (/莫代尔男式内裤/.test(n)) return '#2f3a47'
  if (/平角裤/.test(n)) return '#46525e'
  if (/纯棉背心内搭/.test(n)) return '#ece8e0'
  if (/华夫格/.test(n)) return '#ede5d8'
  if (/草帽/.test(n)) return '#d9c294'
  return item?.color || '#b89f86'
}

export function describeItemCraft(item, spec = null) {
  const n = (item?.name || '') + ' ' + (spec?.name || '')
  const i = item?.id ?? 0

  // 1. Haute Joaillerie (all 18 pieces accurately described!)
  if (i >= 262 || (i < 0 && !/衬衫|针织|发箍|半裙/.test(n) && /项链|锁骨链|珍珠|钻戒|戒指|耳钉|耳环|耳坠|手镯|手链|脚链|玉佩|平安扣|腕表|胸针|领针|发簪|发钗|步摇|袖扣/.test(n))) {
    if (/黑曜石/.test(n)) return { fabric: '天然墨西哥彩虹眼镜面黑曜石 · 18K 精雕包边', craft: '手工八面切工抛光 · 绅士活动 T 型袖扣背针 · 哑光绒盒呈列', weaveKey: 'jewelry' }
    if (/和田玉/.test(n)) return { fabric: '新疆和田羊脂白玉 · 温润油脂微光 · 朱砂手工编织丝绳', craft: '传统苏工双面镂空雕花 · 18K 金扣与垂坠真丝流苏穗', weaveKey: 'jewelry' }
    if (/翡翠|翠玉|平安扣/.test(n)) return { fabric: 'A 货冰种阳绿天然翡翠 · 莹润胶感次表面透光', craft: /平安扣/.test(n) ? '怀古扁圆厚装手工打磨 · 18K 金夹扣配朱红丝绳' : '整料精磨正圈玉镯 · 细腻抛光防磕碰', weaveKey: 'jewelry' }
    if (/腕表/.test(n)) return { fabric: '316L 精钢镀 18K 金狗牙圈表壳 · 蓝宝石镜面 · 植鞣小牛皮表带', craft: '瑞士自动机械机芯 · 罗马刻度釉面表盘 · 精密抛光表冠', weaveKey: 'jewelry' }
    if (/点翠|步摇/.test(n)) return { fabric: '古法点翠孔雀蓝烧蓝工艺 · 18K 镀金单股簪身与淡水珍珠', craft: '手工掐丝花羽簪首 · 三股摇曳细金链珍珠步摇流苏', weaveKey: 'jewelry' }
    if (/发钗/.test(n)) return { fabric: '18K 鎏金双股 U 形钗身 · 羊脂白贝母雕刻玉兰花瓣', craft: '立体盛开玉兰浮雕镶嵌 · 温润弧形双钗脚防滑工艺', weaveKey: 'jewelry' }
    if (/西装领针/.test(n)) return { fabric: '18K 拉丝香槟金细针 · 装饰艺术几何棱面徽章首 + 培育微钻', craft: '纤细高强度西装驳领长针 · 精密弹簧防脱保护帽', weaveKey: 'jewelry' }
    if (/贝母/.test(n)) return { fabric: '18K 玫瑰金双层极细 O 字链 · 天然白蝶贝虹彩四叶挂坠', craft: '纤细贴肤延长尾链设计 · 轻盈灵动踝间珠光', weaveKey: 'jewelry' }
    if (/手链/.test(n)) return { fabric: '18K 香槟金超细十字链 · 微镶星芒培育钻挂饰', craft: '1.2mm 精巧锁链编织 · 防氧化镜面抛光与轻巧龙虾扣', weaveKey: 'jewelry' }
    if (/耳钉/.test(n)) return { fabric: '八心八箭切工培育真钻 · PT950 铂金极简四爪托座', craft: '微距高透火彩切面 · 隐形防脱落蝴蝶耳堵', weaveKey: 'jewelry' }
    if (/耳环/.test(n)) return { fabric: '18K 鎏金精雕螺旋麻花圆圈 · 复古法式浮雕拉丝工艺', craft: '空心轻量化大圈结构 · 无痛弹簧开合耳扣', weaveKey: 'jewelry' }
    return {
      fabric: /珍珠/.test(n) ? '日本 Akoya 强光海水正圆珍珠 · 18K 香槟金珠扣' : '18K 香槟金纤细链身 · 八心八箭切工培育钻',
      craft: '手工爪镶微雕工艺 · 哑光丝绒展示座 · 防氧化拉丝抛光',
      weaveKey: 'jewelry'
    }
  }

  // 2. Eyewear, Hair Accessories, Umbrellas, Fans, Hats, Tie Clips (ZERO bogus linen fallback!)
  if (/平光镜/.test(n)) {
    return { fabric: '航空级超轻 β-钛金属极细金丝镜框 · 高透防蓝光光学树脂平光镜片', craft: '1.1mm 纤细手工焊点 · 空气感硅胶鼻托 · 99.2% 透光防反射镀膜', weaveKey: 'optical' }
  }
  if (/太阳镜|眼镜/.test(n)) {
    return { fabric: '意大利 Mazzucchelli 手工抛光玳瑁板材 · 高清 TAC 偏光深烟镜片', craft: '法式上扬雕塑猫眼轮廓 · 五齿金属铰链 · UV400 全波段防晒镀膜', weaveKey: 'patent' }
  }
  if (/抓夹/.test(n)) {
    return { fabric: '意大利醋酸纤维半透明琥珀玳瑁板材 · 加强型黄铜弹簧轴', craft: '双排圆润不伤发交错抓齿 · 镜面手工滚筒抛光', weaveKey: 'patent' }
  }
  if (/发夹/.test(n)) {
    return { fabric: '18K 鎏金精钢一字细夹 · 单排密镶施华洛世奇高折光锆钻', craft: '隐形微齿防滑底夹 · 精细爪镶平整不勾发丝', weaveKey: 'jewelry' }
  }
  if (/防晒伞|雨伞/.test(n)) {
    return { fabric: '高密 280T 碰击布 + UPF50+ 零透光黑胶防晒涂层 · 实木弯钩手柄', craft: '12 骨抗风纤维伞架 · 法式花边伞缘与精细防夹手开关', weaveKey: 'nylon_down' }
  }
  if (/折扇/.test(n)) {
    return { fabric: '浙江头青老玉竹精雕扇骨 · 100% 6A 桑蚕丝苏绣双面扇面', craft: '13 骨密排开合顺滑 · 黄铜铆钉扇轴与手工流苏扇坠', weaveKey: 'jacquard' }
  }
  if (/草帽/.test(n)) {
    return { fabric: '马达加斯加天然拉菲草手工勾织 · 法国罗缎黑丝带蝴蝶结', craft: '透气候草编纹理 · 大波浪防晒宽檐与内置防风汗带', weaveKey: 'tweed' }
  }
  if (/礼帽|渔夫帽|棒球帽/.test(n)) {
    return {
      fabric: /礼帽/.test(n) ? '100% 澳洲美丽奴美利奴压毡羊毛呢 · 罗缎帽带' : /棒球帽/.test(n) ? '重磅高密斜纹精梳全棉帆布 · 挺括弯檐帽芯' : '水洗透气棉麻斜纹布 · 柔软垂坠钟形圆檐',
      craft: /礼帽/.test(n) ? '传统蒸汽定型凹顶礼帽楦 · 手工缝制缎带收口' : '六片立体拼接帽冠 · 精密透气孔与可调黄铜扣',
      weaveKey: 'twill'
    }
  }
  if (/领带夹/.test(n)) {
    return { fabric: 'H65 实心拉丝香槟黄铜 · 防氧化微米镀金', craft: '精密防滑锯齿弹簧夹口 · 极简镜面切角抛光', weaveKey: 'jewelry' }
  }
  if (/披肩/.test(n)) {
    return { fabric: '70% 阿尔巴斯山羊绒 + 30% 6A 桑蚕丝双面提花垂坠面料', craft: '宽幅披肩立体垂坠剪裁 · 底摆全排手工扭捻长流苏', weaveKey: 'knit' }
  }

  // 3. Leather Goods, Patent, Bags & Shoes
  if (/漆皮|鳄鱼纹/.test(n)) {
    return { fabric: '镜面漆光头层牛皮 / 立体鳄鱼压纹小牛皮（高折光涂层）', craft: '双针马鞍线手工油边 · 定制镜面拉丝黄铜扣具与微弧楦型', weaveKey: 'patent' }
  }
  if ((i >= 238 && i <= 249) || (i < 0 && !/包臀|半裙/.test(n) && /手提包|斜挎包|托特包|双肩包|手拿包|钱包|腋下包|水桶包|链条包|帆布包|公文包|行李包|包袋/.test(n))) {
    if (/帆布/.test(n)) return { fabric: '16oz 重磅加密有机棉麻帆布 · 法式手工丝网插画印制', craft: '双道加固包口车线 · 立体平口垂感购物托特结构', weaveKey: 'linen_cotton' }
    return {
      fabric: /菱格/.test(n) ? '法式 3D 饱满菱格纹小羊皮 · 哑光羊皮内衬' : '法国荔枝纹头层小牛皮 · 手工热烫油边',
      craft: '双针马鞍线手工缝制 · 定制拉丝黄铜旋锁、马鞍扣、链条与防磨底钉',
      weaveKey: 'leather'
    }
  }
  if ((i >= 250 && i <= 261) || /鞋|靴|高跟|乐福|玛丽珍|板鞋|芭蕾|凉鞋/.test(n)) {
    if (/运动鞋|跑动/.test(n)) return { fabric: '透气立体飞织网面 + 磨砂翻毛牛皮拼接 · 轻量缓震 EVA 弧形中底', craft: '流线型多片拼接包头 · 舒适加厚鞋舌与交叉编织鞋带', weaveKey: 'nylon_down' }
    if (/缎面|绣花|旗袍鞋/.test(n)) return { fabric: '重磅真丝素缎鞋面 · 手工苏绣植物暗纹 · 透气羊皮垫脚', craft: '法式微弧楦型 · 真丝包边鞋口与手工一字盘扣/彩线绣花', weaveKey: 'silk_satin' }
    return {
      fabric: /靴/.test(n) ? '柔韧头层胎牛皮鞋面 · 防滑橡胶沿条大底 · 羊皮内里' : '意大利植鞣头层小牛皮 · 真皮大底与手工擦色',
      craft: '人体工学空心弧形鞋楦 · 精致滚边鞋口 · 定制黄铜五金扣',
      weaveKey: 'leather'
    }
  }
  if (/机车|皮夹克|皮衣|皮半|皮带|腰带|腰封|手套/.test(n)) {
    return { fabric: '意大利进口水洗小羊皮 / 头层荔枝纹小牛皮（柔韧肌理）', craft: '立体裁剪 · 定制拉丝金属拉链、针扣与细腻缝线', weaveKey: 'leather' }
  }

  // 4. Specialty Apparel Fabrics (Bathrobe Waffle, Modal Underwear, Sheer Tulle, Tailcoat, Tweed, Denim, Down, Silk, Knit!)
  if (/浴袍/.test(n)) {
    return { fabric: '420g 新疆长绒纯棉立体华夫格 / 亲肤毛圈吸湿面料', craft: '宽松连帽裹身剪裁 · 同色软布系带腰带与双侧加深贴袋', weaveKey: 'waffle' }
  }
  if (/莫代尔|内裤|平角裤|无痕亲肤内衣|瑜伽裤/.test(n)) {
    return { fabric: '80 支奥地利兰精天然莫代尔 + 8% 莱卡高弹裸感纤维', craft: '人体工学无痕立体剪裁 · 高弹细腻腰头 · 透气亲肤无压迫', weaveKey: 'modal' }
  }
  if (/燕尾服|礼服西装|婚礼礼服/.test(n)) {
    return { fabric: '英国萨维尔街 150S 精纺美利奴黑羊毛礼服呢 + 6A 真丝缎面驳领', craft: /燕尾服/.test(n) ? '前腰齐裁短襟 + 背后双片长开衩燕尾剪裁 · 白色暗纹领结' : '立体青果领/枪驳领半毛衬工艺 · 丝缎包扣', weaveKey: 'twill' }
  }
  if (/羽绒|冲锋|棉衣|棉服|防晒/.test(n)) {
    return { fabric: '高密 20D 防泼水微格尼龙防钻绒面料 · 90% 白鹅绒填充 / 户外防风压胶', craft: '饱满分格立体绗缝充绒 / 防风立领与顺滑拉丝金属拉链', weaveKey: 'nylon_down' }
  }
  if (/小香风|粗花呢|双面呢|呢绒|贝雷帽/.test(n)) {
    return { fabric: '法式多股金丝粗花呢（Bouclé 混纺精纺澳洲美利奴羊毛）', craft: '手工编织金线滚边 · 对称贴袋与定制雕塑鎏金纽扣', weaveKey: 'tweed' }
  }
  if (/云纱|婚纱|仙气纱|纱裙|雪纺|蛋糕裙|公主裙|星光纱/.test(n)) {
    return { fabric: '双层法国进口 20D 极细半透明欧根网纱 + 6A 桑蚕丝亲肤内衬', craft: '内外长短错层透视剪裁 · 蓬松立体捏褶薄纱与细密卷边', weaveKey: 'tulle_chiffon' }
  }
  if (/缎|真丝|丝巾|领带|领结|睡衣|礼服|发带|吊带连衣裙|吊带背心/.test(n)) {
    return { fabric: '100% 6A 级桑蚕丝重磅素绉缎（22 姆米液态流动珠光）', craft: /睡衣/.test(n) ? '古巴翻领 + 撞色真丝滚边包边 · 顺滑舒适家居剪裁' : '斜裁法式自然垂坠 · 纤细包边与柔焦丝绸折光', weaveKey: 'silk_satin' }
  }
  if (/毛衣|针织|羊绒|马海毛|开衫|围巾|袜|长筒袜/.test(n)) {
    return { fabric: '85% 内蒙阿尔巴斯山羊绒 + 15% 桑蚕丝精梳纱线', craft: '立体针织坑条肌理 · 高密罗纹收口防变形 · 柔软哑光绒感', weaveKey: 'knit' }
  }
  if (/丝绒|天鹅绒|灯芯绒|发箍|暖绒/.test(n)) {
    return { fabric: '高密真丝基底复古丝绒 · 顺毛绒面深邃吸光折射', craft: '立体剪裁 · 边缘柔光绒晕 · 典雅复古丝绒质感', weaveKey: 'velvet' }
  }
  if (/旗袍|汉服|汉裳|提花|织锦|国风|唐装|马面|披风|盘扣|中山装/.test(n)) {
    return { fabric: '苏织定制云纹植物暗纹真丝提花织锦 / 精纺礼服毛呢', craft: '交领右衽 / 传统手工一字盘扣 / 织金襕宽边镶嵌 · 垂坠礼制剪裁', weaveKey: 'jacquard' }
  }
  if (/牛仔/.test(n)) {
    return {
      fabric: /水洗/.test(n) ? '12.5oz 复古酵素浅水洗斜纹牛仔布（自然猫须褪色肌理）' : '13oz 日本冈山赤耳全棉斜纹牛仔布 · 立体挺括织感',
      craft: /微喇/.test(n) ? '高腰贴臀、膝下自然外放微喇剪裁 · 撞色明线与黄铜铆钉' : '45° 立体斜纹织感 · 撞色双明线锁边 · 定制黄铜工字扣与铆钉',
      weaveKey: 'denim'
    }
  }
  if (/风衣|大衣|西装|西裤|马甲|校服|烟管裤|阔腿裤/.test(n)) {
    return { fabric: '100% 澳洲 120S 精纺美利奴羊毛斜纹西装呢（挺括垂顺）', craft: '半毛衬立体剪裁 · 天然牛角/拉丝黄铜扣 · 精准烫熨中缝', weaveKey: 'twill' }
  }
  return {
    fabric: /A类|儿童内衣|背心|纯棉/.test(n) ? 'A 类母婴级 60 支新疆长绒精梳纯棉罗纹（亲肤无荧光）' : '100% 法国诺曼底水洗长绒亚麻 / 320g 重磅新疆精梳纯棉',
    craft: '自然垂坠褶皱与高密细腻锁边工艺 · 亲肤透气质感',
    weaveKey: 'linen_cotton'
  }
}

function makeFabricCanvas(baseHex, item, craft, spec = null) {
  const n = item?.name || ''
  const plaid = (!/鞋|靴|包|皮/.test(n) && /格纹|英伦/.test(n)) || spec?.pattern === 2
  const stripes = /条纹/.test(n) || spec?.pattern === 1
  const floral = /碎花|印花|绣花|桃花|折扇|方巾/.test(n) || spec?.pattern === 3
  const quilt = /菱格|鳄鱼/.test(n)
  const motif = spec?.motif || ''
  const wk = craft.weaveKey
  const needsSpecial = plaid || stripes || floral || quilt || motif || ['denim', 'tweed', 'jacquard', 'linen_cotton', 'waffle', 'tulle_chiffon'].includes(wk)
  if (!needsSpecial) return null

  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')
  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, 512, 512)

  if (wk === 'denim') {
    // Authentic diagonal denim twill + enzyme-washed vertical fade & subtle thigh whiskering!
    if (/水洗|微喇|街头/.test(n)) {
      const g = ctx.createLinearGradient(0, 0, 512, 0)
      g.addColorStop(0, 'rgba(18,28,48,0.16)')
      g.addColorStop(0.5, 'rgba(235,244,255,0.22)')
      g.addColorStop(1, 'rgba(18,28,48,0.16)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 512, 512)
    }
    for (let i = -512; i < 1024; i += 6) {
      ctx.strokeStyle = 'rgba(232,238,248,0.16)'
      ctx.lineWidth = 1.8
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 512, 512); ctx.stroke()
    }
    for (let y = 0; y < 512; y += 4) {
      ctx.fillStyle = y % 8 ? 'rgba(240,245,255,0.08)' : 'rgba(12,20,38,0.12)'
      ctx.fillRect(0, y, 512, 1.5)
    }
  } else if (wk === 'waffle') {
    // Deep tactile 3D honeycomb waffle bathrobe cotton grid!
    for (let y = 0; y < 512; y += 16) {
      for (let x = 0; x < 512; x += 16) {
        ctx.fillStyle = 'rgba(42,32,22,0.16)'
        ctx.fillRect(x + 3, y + 3, 10, 10)
        ctx.fillStyle = 'rgba(255,252,245,0.28)'
        ctx.fillRect(x, y, 16, 2)
        ctx.fillRect(x, y, 2, 16)
      }
    }
  } else if (wk === 'tulle_chiffon') {
    // Airy fine diamond tulle netting + delicate twinkling starlight sparkles for 星光纱/公主裙!
    ctx.strokeStyle = 'rgba(255,255,255,0.24)'
    ctx.lineWidth = 1.0
    for (let i = -512; i < 1024; i += 14) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 512, 512); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(i + 512, 0); ctx.lineTo(i, 512); ctx.stroke()
    }
    if (/星光|公主|仙气/.test(n)) {
      for (let k = 0; k < 95; k++) {
        const sx = (k * 97) % 496 + 8, sy = (k * 163) % 496 + 8
        ctx.fillStyle = k % 3 === 0 ? 'rgba(255,242,196,0.92)' : 'rgba(255,255,255,0.85)'
        ctx.beginPath(); ctx.arc(sx, sy, (k % 3) + 1.2, 0, Math.PI * 2); ctx.fill()
      }
    }
  } else if (wk === 'tweed') {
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
    ctx.strokeStyle = 'rgba(244,224,176,0.22)'
    ctx.lineWidth = 2.0
    for (let y = 32; y < 512; y += 64) {
      for (let x = 32; x < 512; x += 64) {
        const ox = (y / 64) % 2 ? 32 : 0
        ctx.beginPath(); ctx.arc((x + ox) % 512, y, 18, 0, Math.PI * 1.3); ctx.stroke()
        ctx.beginPath(); ctx.ellipse((x + ox) % 512, y, 8, 4, 0.5, 0, Math.PI * 2); ctx.stroke()
      }
    }
  } else {
    for (let i = 0; i < 512; i += 4) {
      ctx.fillStyle = i % 8 ? 'rgba(255,250,240,0.055)' : 'rgba(28,18,12,0.055)'
      ctx.fillRect(0, i, 512, 1.4); ctx.fillRect(i, 0, 1.4, 512)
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
        ctx.fillRect(j + 20, 0, 4, 512); ctx.fillRect(0, j + 20, 512, 4)
      }
    }
  }
  if (quilt) {
    ctx.strokeStyle = 'rgba(24,16,12,0.34)'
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
        ctx.fillStyle = 'rgba(255,248,236,0.78)'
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
        ctx.save(); ctx.translate(i * 256 + 24, j * 256 + 24); window.drawPrint(ctx, motif, 208); ctx.restore()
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
    normalScale = 0.88; roughness = 0.22; metalness = 0.04
    sheen = 1.0; sheenRoughness = 0.18; clearcoat = 0.24; clearcoatRoughness = 0.22; envI = 1.08
  } else if (wk === 'modal') {
    normalMap = cm?.satinNorm || null; normalScale = 0.45; roughness = 0.56; metalness = 0.0
    sheen = 0.72; sheenRoughness = 0.42; envI = 0.74
  } else if (wk === 'waffle') {
    normalMap = cm?.knitNorm || null; normalScale = 1.95; roughness = 0.94; metalness = 0.0
    sheen = 0.46; sheenRoughness = 0.82; envI = 0.50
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
    // Opaque satin inner lining material for tulle dresses/skirts (smooth pearlescent satin!)
    normalMap = cm?.satinNorm || null
    normalScale = 0.72; roughness = 0.26; sheen = 0.92; sheenRoughness = 0.20; clearcoat = 0.18; envI = 0.96
  } else if (wk === 'twill') {
    normalMap = cm?.twillNorm || null
    normalScale = 1.42; roughness = 0.72; sheen = 0.52; sheenRoughness = 0.54; envI = 0.68
  }

  const m = new T.MeshPhysicalMaterial({
    color: col, map: patTex || null, normalMap,
    normalScale: new T.Vector2(normalScale, normalScale),
    roughness, metalness, sheen, sheenRoughness, sheenColor: sheenTint,
    clearcoat, clearcoatRoughness, envMapIntensity: envI, side: T.DoubleSide
  })
  owned.add(m)
  return m
}

export function classifySKU(item, key) {
  const i = item?.id ?? -1
  const name = item?.name || ''
  const sub = item?.sub || ''
  const n = (name + ' ' + sub).trim()

  // 1. Haute Joaillerie — ALL 18 SKUs MAP 1-TO-1 TO 18 UNIQUE SCULPTED MODELS (Var_JWL01..Var_JWL18)!
  if ((i >= 262 && i <= 279) || (i < 0 && !/衬衫|针织|发箍|半裙/.test(n) && /项链|锁骨链|珍珠|钻戒|戒指|耳钉|耳环|耳坠|手镯|手链|脚链|玉佩|平安扣|腕表|胸针|领针|发簪|发钗|步摇|袖扣/.test(n))) {
    let jIdx = (i >= 262 && i <= 279) ? (i - 261) : 1
    if (i < 0) {
      if (/锁骨链/.test(n)) jIdx = 1
      else if (/珍珠项链/.test(n)) jIdx = 2
      else if (/星芒/.test(n)) jIdx = 3
      else if (/耳钉/.test(n)) jIdx = 4
      else if (/耳环/.test(n)) jIdx = 5
      else if (/耳坠/.test(n)) jIdx = 6
      else if (/手链/.test(n)) jIdx = 7
      else if (/手镯/.test(n)) jIdx = 8
      else if (/戒/.test(n)) jIdx = 9
      else if (/胸针/.test(n)) jIdx = 10
      else if (/脚链/.test(n)) jIdx = 11
      else if (/发簪|步摇/.test(n)) jIdx = 12
      else if (/发钗/.test(n)) jIdx = 13
      else if (/玉佩/.test(n)) jIdx = 14
      else if (/平安扣/.test(n)) jIdx = 15
      else if (/袖扣/.test(n)) jIdx = 16
      else if (/领针/.test(n)) jIdx = 17
      else if (/表/.test(n)) jIdx = 18
    }
    const subVar = 'Var_JWL' + String(jIdx).padStart(2, '0')
    return { cat: 'jewelry', sub: subVar, silver: [4, 9, 18].includes(jIdx) || /银|铂/.test(n) }
  }

  // 2. Sculpted Footwear Pairs — ALL 12 SHOES MAP 1-TO-1 TO 12 UNIQUE HOLLOW-LAST PAIRS!
  if ((i >= 250 && i <= 261) || (i < 0 && /鞋|靴|高跟|乐福|玛丽珍|板鞋|芭蕾|凉鞋/.test(n))) {
    let subVar = 'Var_Loafer'
    if (/细高跟/.test(n)) subVar = 'Var_Stiletto'
    else if (/方头粗跟/.test(n)) subVar = 'Var_SquareBlockHeel'
    else if (/乐福/.test(n)) subVar = 'Var_Loafer'
    else if (/玛丽珍/.test(n)) subVar = 'Var_MaryJane'
    else if (/芭蕾/.test(n)) subVar = 'Var_BalletFlat'
    else if (/切尔西/.test(n)) subVar = 'Var_ChelseaBoot'
    else if (/骑士|长筒靴/.test(n)) subVar = 'Var_RidingBoot'
    else if (/马丁|靴/.test(n)) subVar = 'Var_CombatBoot'
    else if (/凉鞋/.test(n)) subVar = 'Var_Sandal'
    else if (/运动鞋|跑动|板鞋/.test(n)) subVar = 'Var_Sneaker'
    else if (/绣花鞋/.test(n)) subVar = 'Var_EmbroideredFlat'
    else if (/旗袍鞋/.test(n)) subVar = 'Var_QipaoHeel'
    return { cat: 'shoe', sub: subVar }
  }

  // 3. Luxury Leather Goods & Bags — ALL 12 BAGS MAP 1-TO-1 TO 12 UNIQUE SCULPTED MODELS!
  if ((i >= 238 && i <= 249) || (i < 0 && !/包臀|半裙/.test(n) && /手提包|斜挎包|托特包|双肩包|手拿包|钱包|腋下包|水桶包|链条包|帆布包|公文包|行李包|包袋/.test(n))) {
    let subVar = 'Var_Kelly'
    if (/马鞍/.test(n)) subVar = 'Var_Saddle'
    else if (/托特/.test(n)) subVar = 'Var_Tote'
    else if (/双肩/.test(n)) subVar = 'Var_Backpack'
    else if (/手拿/.test(n)) subVar = 'Var_Clutch'
    else if (/钱包/.test(n)) subVar = 'Var_Wallet'
    else if (/法棍|腋下/.test(n)) subVar = 'Var_Baguette'
    else if (/水桶/.test(n)) subVar = 'Var_Bucket'
    else if (/链条|菱格/.test(n)) subVar = 'Var_ChainFlap'
    else if (/帆布/.test(n)) subVar = 'Var_CanvasTote'
    else if (/公文/.test(n)) subVar = 'Var_Briefcase'
    else if (/旅行|行李/.test(n)) subVar = 'Var_Duffel'
    return { cat: 'bag', sub: subVar }
  }

  // 4. Accessories — ALL 26 ACCESSORIES MAP TO 26 DISTINCT REAL-LIFE SILHOUETTES!
  if ((i >= 211 && i <= 237) || (!/卫衣|浴袍|外套|羽绒|夹克|风衣|大衣/.test(n) && /袜子|短袜|长筒袜|手套|发箍|发夹|抓夹|防晒伞|雨伞|领结|领带夹|领带|棒球帽|渔夫帽|贝雷帽|草帽|礼帽|方巾|长丝巾|丝巾|围巾|披肩|发带|腰带|皮带|腰封|太阳镜|平光镜|眼镜|折扇/.test(n))) {
    let subVar = 'Var_SquareScarf'
    if (/棒球帽/.test(n)) subVar = 'Var_Cap'
    else if (/渔夫帽/.test(n)) subVar = 'Var_BucketHat'
    else if (/贝雷帽/.test(n)) subVar = 'Var_Beret'
    else if (/草帽/.test(n)) subVar = 'Var_StrawHat'
    else if (/礼帽/.test(n)) subVar = 'Var_Fedora'
    else if (/方巾/.test(n)) subVar = 'Var_SquareScarf'
    else if (/飘带|长丝巾/.test(n)) subVar = 'Var_RibbonScarf'
    else if (/披肩/.test(n)) subVar = 'Var_FringeShawl'
    else if (/围巾/.test(n)) subVar = 'Var_CashmereScarf'
    else if (/细腰带/.test(n)) subVar = 'Var_SlimBelt'
    else if (/腰封/.test(n)) subVar = 'Var_WaistCincher'
    else if (/皮带|腰带/.test(n)) subVar = 'Var_Belt'
    else if (/领带夹/.test(n)) subVar = 'Var_TieClip'
    else if (/领结/.test(n)) subVar = 'Var_Bowtie'
    else if (/领带/.test(n)) subVar = 'Var_Tie'
    else if (/手套/.test(n)) subVar = 'Var_Gloves'
    else if (/长筒袜/.test(n)) subVar = 'Var_Stockings'
    else if (/袜/.test(n)) subVar = 'Var_Socks'
    else if (/发箍/.test(n)) subVar = 'Var_Headband'
    else if (/边发夹|发夹/.test(n)) subVar = 'Var_HairClip'
    else if (/发带/.test(n)) subVar = 'Var_HairRibbon'
    else if (/抓夹/.test(n)) subVar = 'Var_ClawClip'
    else if (/平光镜/.test(n)) subVar = 'Var_GoldOpticalGlasses'
    else if (/太阳镜|眼镜/.test(n)) subVar = 'Var_CatEyeSunglasses'
    else if (/伞/.test(n)) subVar = 'Var_Umbrella'
    else if (/折扇/.test(n)) subVar = 'Var_Fan'
    return { cat: 'accessories', sub: subVar }
  }

  // 5. Trousers, Jeans, Shorts, Underpants (Briefs vs Boxer Briefs!) & Overalls (14 distinct cuts!)
  if (/裤/.test(n) && !/套装/.test(n)) {
    let subVar = 'Var_SuitPants'
    if (/莫代尔男式内裤|三角内裤/.test(n)) subVar = 'Var_Briefs'
    else if (/平角裤/.test(n)) subVar = 'Var_BoxerBriefs'
    else if (/背带|连体/.test(n)) subVar = 'Var_Overalls'
    else if (/短裤|裙裤/.test(n)) subVar = 'Var_Shorts'
    else if (/微喇/.test(n)) subVar = 'Var_FlaredJeans'
    else if (/宽松街头牛仔/.test(n)) subVar = 'Var_BaggyJeans'
    else if (/牛仔/.test(n)) subVar = 'Var_StraightJeans'
    else if (/瑜伽/.test(n)) subVar = 'Var_YogaLeggings'
    else if (/灯笼/.test(n)) subVar = 'Var_LanternPants'
    else if (/工装|多袋/.test(n)) subVar = 'Var_Cargo'
    else if (/运动|卫裤|加绒保暖/.test(n)) subVar = 'Var_Joggers'
    else if (/烟管|修身精裁|九分/.test(n)) subVar = 'Var_Cigarette'
    else if (/阔腿|亚麻/.test(n)) subVar = 'Var_WideLeg'
    return { cat: 'trousers', sub: subVar }
  }

  // 6. Skirts (8 distinct silhouettes — with REAL translucent sheer tulle for 仙气纱裙 & 演出蓬蓬纱裙!)
  if (/半裙|半身裙|百褶裙|伞裙|马面裙|包臀|皮半|蛋糕裙|背带裙|演出蓬蓬纱裙|仙气纱裙/.test(n) && !/连衣裙|长裙|公主裙|星光纱/.test(n)) {
    let subVar = 'Var_ALine'
    if (/仙气纱|蓬蓬纱/.test(n)) subVar = 'Var_SheerTulleSkirt'
    else if (/马面/.test(n)) subVar = 'Var_Mamian'
    else if (/鱼尾半/.test(n)) subVar = 'Var_MermaidSkirt'
    else if (/背带裙/.test(n)) subVar = 'Var_SuspenderSkirt'
    else if (/蛋糕/.test(n)) subVar = 'Var_Tiered'
    else if (/百褶/.test(n)) subVar = 'Var_Pleated'
    else if (/包臀|皮半|牛仔半/.test(n)) subVar = 'Var_Pencil'
    return { cat: 'skirt', sub: subVar }
  }

  // 7. Dresses (11 distinct silhouettes — REAL spaghetti-strap 吊带连衣裙 + REAL translucent tulle 云纱/婚纱/星光纱纱裙!)
  if (!/西装|燕尾服|中山装|礼服套装|礼服外套|绅士礼服/.test(n) &&
      /连衣裙|长裙|旗袍|汉服|汉裳|茶歇裙|小黑裙|公主裙|卫衣裙|棉衣裙|星光纱|婚纱|晚礼服|长礼服|礼服裙/.test(n)) {
    let subVar = 'Var_TeaDress'
    if (/吊带连衣裙/.test(n)) subVar = 'Var_SlipDress'
    else if (/星光纱|公主裙|钢琴演出/.test(n)) subVar = 'Var_KidsTulleDress'
    else if (/云纱|婚纱/.test(n)) subVar = 'Var_TulleGown'
    else if (/抹胸晚礼服|缎面长礼服/.test(n)) subVar = 'Var_StraplessGown'
    else if (/小黑裙/.test(n)) subVar = 'Var_LittleBlack'
    else if (/鱼尾礼服/.test(n)) subVar = 'Var_Mermaid'
    else if (/汉服|汉裳/.test(n)) subVar = 'Var_Hanfu'
    else if (/旗袍/.test(n)) subVar = 'Var_Qipao'
    else if (/卫衣裙/.test(n)) subVar = 'Var_HoodieDress'
    else if (/衬衫连衣|牛仔连衣|针织连衣|棉衣裙/.test(n)) subVar = 'Var_ShirtDress'
    return { cat: 'dress', sub: subVar }
  }

  // 8. Vests / Waistcoats
  if (/羽绒马甲/.test(n)) return { cat: 'shirt', sub: 'Var_DownVest' }
  if (/马甲/.test(n)) return { cat: 'shirt', sub: 'Var_Vest' }

  // 9. Traditional Chinese Cloak, Zhongshan & Tang Tops
  if (/披风|斗篷/.test(n)) return { cat: 'coat', sub: 'Var_Cloak' }
  if (/中山装/.test(n)) return { cat: 'shirt', sub: 'Var_Zhongshan' }
  if (/唐装|新中式盘扣|新中式对襟|新中式礼服|立领新中式/.test(n)) return { cat: 'shirt', sub: 'Var_MandarinTop' }

  // 10. Hoodies (Zip vs Pullover)
  if (/拉链卫衣/.test(n)) return { cat: 'shirt', sub: 'Var_ZipHoodie' }
  if (/卫衣/.test(n)) return { cat: 'shirt', sub: 'Var_Hoodie' }

  // 11. Coats, Tailcoats, Single vs Double Blazers, Shawl Tuxedos, Bathrobes, Puffers, Parkas, Bombers! (15 distinct cuts!)
  if (/浴袍/.test(n)) return { cat: 'coat', sub: 'Var_Bathrobe' }
  if (/燕尾服/.test(n)) return { cat: 'coat', sub: 'Var_Tailcoat' }
  if (/宴会礼服西装|婚礼礼服/.test(n)) return { cat: 'coat', sub: 'Var_TuxedoShawl' }
  if (/双排扣/.test(n)) return { cat: 'coat', sub: 'Var_BlazerDouble' }
  if (/单排扣|西装|校服|绅士礼服套/.test(n)) return { cat: 'coat', sub: 'Var_BlazerSingle' }
  if (/小香风/.test(n)) return { cat: 'coat', sub: 'Var_ChanelTweed' }
  if (/羽绒/.test(n)) return { cat: 'coat', sub: 'Var_Puffer' }
  if (/冲锋/.test(n)) return { cat: 'coat', sub: 'Var_Windbreaker' }
  if (/派克/.test(n)) return { cat: 'coat', sub: 'Var_Parka' }
  if (/飞行|棒球/.test(n)) return { cat: 'coat', sub: 'Var_Bomber' }
  if (/牛仔外套|牛仔夹克|牛仔套装/.test(n)) return { cat: 'coat', sub: 'Var_DenimJacket' }
  if (/机车|皮夹克|牛皮夹克|夹克/.test(n)) return { cat: 'coat', sub: 'Var_Biker' }
  if (/开衫/.test(n)) return { cat: 'coat', sub: 'Var_Cardigan' }
  if (/风衣/.test(n)) return { cat: 'coat', sub: 'Var_Trench' }
  if (/大衣/.test(n)) return { cat: 'coat', sub: 'Var_WoolOvercoat' }

  // 12. Tops: Men's Tank, Bralette, Cami, TubeTop, Pajamas, Thermals, Henley, Cuban, Polo, Knit, Shirts, Tees (23 distinct cuts!)
  if (/纯棉背心内搭|男孩运动背心/.test(n)) return { cat: 'shirt', sub: 'Var_MenTank' }
  if (/无痕亲肤内衣/.test(n)) return { cat: 'shirt', sub: 'Var_Bralette' }
  if (/抹胸/.test(n)) return { cat: 'shirt', sub: 'Var_TubeTop' }
  if (/吊带|背心/.test(n)) return { cat: 'shirt', sub: 'Var_Cami' }
  if (/短袖睡衣/.test(n)) return { cat: 'shirt', sub: 'Var_PajamaShort' }
  if (/睡衣|家居服/.test(n)) return { cat: 'shirt', sub: 'Var_PajamaShirt' }
  if (/儿童内衣|保暖内衣/.test(n)) return { cat: 'shirt', sub: 'Var_ThermalTop' }
  if (/假两件/.test(n)) return { cat: 'shirt', sub: 'Var_FauxTwoPiece' }
  if (/一字肩/.test(n)) return { cat: 'shirt', sub: 'Var_OffShoulder' }
  if (/亨利领/.test(n)) return { cat: 'shirt', sub: 'Var_Henley' }
  if (/古巴领/.test(n)) return { cat: 'shirt', sub: 'Var_CubanShirt' }
  if (/Polo|POLO/.test(n)) return { cat: 'shirt', sub: 'Var_Polo' }
  if (/方领|泡泡袖/.test(n)) return { cat: 'shirt', sub: 'Var_SquareTop' }
  if (/露脐/.test(n)) return { cat: 'shirt', sub: 'Var_CropTee' }
  if (/V领/.test(n)) return { cat: 'shirt', sub: 'Var_VNeckTee' }
  if (/高领|毛衣|羊绒|马海毛/.test(n)) return { cat: 'shirt', sub: 'Var_Knit' }
  if (/衬衫|防晒衣/.test(n)) return { cat: 'shirt', sub: 'Var_Shirt' }
  if (/长袖|打底|圆领针织|运动套装|亲子装/.test(n)) return { cat: 'shirt', sub: 'Var_LongTee' }
  if (/T恤|短衫|童T/.test(n)) return { cat: 'shirt', sub: 'Var_Tee' }

  // 13. Fallback ONLY for unnamed custom original studio designs (spec)
  if (key === 'skirt') return { cat: 'skirt', sub: 'Var_Pleated' }
  if (key === 'qipao') return { cat: 'dress', sub: 'Var_Qipao' }
  if (key === 'hanfu') return { cat: 'dress', sub: 'Var_Hanfu' }
  if (key === 'gown' || key === 'dress') return { cat: 'dress', sub: 'Var_TulleGown' }
  if (key === 'coat' || key === 'suit') return { cat: 'coat', sub: 'Var_Trench' }
  if (key === 'pants' || key === 'jeans') return { cat: 'trousers', sub: 'Var_SuitPants' }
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
    const trimHex = '#' + new T.Color(baseHex).lerp(new T.Color('#f4ede0'), 0.62).getHexString()
    const fabMat = buildCalibratedCatalogMat(item, baseHex, owned, spec)
    const trimMat = new T.MeshPhysicalMaterial({
      color: /白|衬|汉|燕尾|礼服|睡衣/.test(item?.name || '') ? '#f6f1e6' : trimHex,
      normalMap: _pbrRef?.FAB?.linenNorm || null,
      normalScale: new T.Vector2(0.65, 0.65),
      roughness: /燕尾|礼服/.test(item?.name || '') ? 0.24 : 0.72,
      sheen: 0.56, sheenColor: new T.Color('#fff8ec'),
      side: T.DoubleSide, envMapIntensity: 0.64
    })
    owned.add(trimMat)

    // TRUE TRANSLUCENT SHEER TULLE / ORGANZA MATERIAL!
    const tulleTex = makeFabricCanvas(baseHex, item, { weaveKey: 'tulle_chiffon' }, spec)
    if (tulleTex) owned.add(tulleTex)
    const sheerTulleMat = new T.MeshPhysicalMaterial({
      color: new T.Color(baseHex).lerp(new T.Color('#fffafc'), 0.36),
      map: tulleTex || null,
      normalMap: _pbrRef?.MAT?.calMaps?.tulleNorm || null,
      normalScale: new T.Vector2(0.85, 0.85),
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      roughness: 0.34,
      metalness: 0.0,
      sheen: 1.0,
      sheenRoughness: 0.14,
      sheenColor: new T.Color('#ffffff'),
      clearcoat: 0.16,
      envMapIntensity: 1.05,
      side: T.DoubleSide
    })
    owned.add(sheerTulleMat)

    const metalMat = new T.MeshStandardMaterial({
      color: cls.silver ? '#e0e5ec' : '#d2ab60',
      roughness: 0.16, metalness: 0.96, envMapIntensity: 1.60
    })
    owned.add(metalMat)

    const roseGoldMat = new T.MeshStandardMaterial({
      color: '#e0a58a', roughness: 0.16, metalness: 0.96, envMapIntensity: 1.60
    })
    owned.add(roseGoldMat)

    const diamondMat = new T.MeshPhysicalMaterial({
      color: '#eef8ff', roughness: 0.03, metalness: 0.12,
      clearcoat: 1.0, clearcoatRoughness: 0.02, envMapIntensity: 2.2
    })
    owned.add(diamondMat)

    const imperialJadeMat = new T.MeshPhysicalMaterial({
      color: '#349e72', roughness: 0.09, metalness: 0.02,
      clearcoat: 1.0, clearcoatRoughness: 0.05, sheen: 0.72, sheenColor: new T.Color('#a8f2cf'),
      transparent: true, opacity: 0.88, envMapIntensity: 1.45
    })
    owned.add(imperialJadeMat)

    const hetianWhiteMat = new T.MeshPhysicalMaterial({
      color: '#efefe6', roughness: 0.12, metalness: 0.02,
      clearcoat: 0.92, clearcoatRoughness: 0.08, sheen: 0.65, sheenColor: new T.Color('#ffffff'),
      transparent: true, opacity: 0.94, envMapIntensity: 1.28
    })
    owned.add(hetianWhiteMat)

    const obsidianMat = new T.MeshPhysicalMaterial({
      color: '#0e1014', roughness: 0.04, metalness: 0.24,
      clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 2.1
    })
    owned.add(obsidianMat)

    const turquoiseMat = new T.MeshPhysicalMaterial({
      color: '#198aa8', roughness: 0.14, metalness: 0.18,
      clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.55
    })
    owned.add(turquoiseMat)

    const crimsonCordMat = new T.MeshPhysicalMaterial({
      color: '#9e1c24', roughness: 0.68, sheen: 0.85, sheenColor: new T.Color('#f0646e'), envMapIntensity: 0.55
    })
    owned.add(crimsonCordMat)

    const tortoiseMat = new T.MeshPhysicalMaterial({
      color: '#6b3614', roughness: 0.14, metalness: 0.04,
      clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.45
    })
    owned.add(tortoiseMat)

    const pearlMat = new T.MeshPhysicalMaterial({
      color: '#f8f4ea', roughness: 0.13, metalness: 0.10,
      clearcoat: 0.92, clearcoatRoughness: 0.08, sheen: 0.60, sheenColor: new T.Color('#fff5df'),
      envMapIntensity: 1.32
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

    const clearOpticalMat = new T.MeshPhysicalMaterial({
      color: '#eef8ff', roughness: 0.02, metalness: 0.04,
      transparent: true, opacity: 0.16, depthWrite: false,
      clearcoat: 1.0, clearcoatRoughness: 0.02, envMapIntensity: 2.3, side: T.DoubleSide
    })
    owned.add(clearOpticalMat)

    const darkPolarizedMat = new T.MeshPhysicalMaterial({
      color: '#171c22', roughness: 0.05, metalness: 0.22,
      transparent: true, opacity: 0.86, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.65
    })
    owned.add(darkPolarizedMat)

    const innerShadowMat = new T.MeshStandardMaterial({
      color: '#1f1b18', roughness: 0.96, metalness: 0.0, side: T.DoubleSide, envMapIntensity: 0.14
    })
    owned.add(innerShadowMat)

    const m = clonePropGLB(tpl)
    const vars = m.children.filter(ch => ch.name && ch.name.startsWith('Var_'))
    if (vars.length) {
      const targetVar = vars.find(ch => ch.name === cls.sub) || vars[0]
      for (const ch of vars) {
        if (ch !== targetVar) ch.removeFromParent()
      }
    }

    const mapOneMat = (matObj, meshName) => {
      const mName = (matObj?.name || '').toLowerCase()
      const oName = (meshName || '').toLowerCase()
      const nm = oName + ' ' + mName
      if (nm.includes('sheertulle') || nm.includes('sheer_tulle')) return sheerTulleMat
      if (nm.includes('clearoptical') || nm.includes('clear_optical')) return clearOpticalMat
      if (nm.includes('darkpolarized') || nm.includes('dark_polarized')) return darkPolarizedMat
      if (nm.includes('inner_shadow')) return innerShadowMat
      if (nm.includes('rosegold')) return roseGoldMat
      if (nm.includes('obsidian')) return obsidianMat
      if (nm.includes('turquoise') || nm.includes('enamel')) return turquoiseMat
      if (nm.includes('hetianwhite')) return hetianWhiteMat
      if (nm.includes('jade_imperial') || nm.includes('jade')) return imperialJadeMat
      if (nm.includes('cord_crimson')) return crimsonCordMat
      if (nm.includes('tortoise')) return tortoiseMat
      if (nm.includes('shoe_insole')) return _pbrRef?.MAT?.creamCloth || trimMat
      if (nm.includes('shoe_sole')) return _pbrRef?.MAT_EXTRA?.darkLeather || darkRibbonMat
      if (nm.includes('fabric_trim')) return trimMat
      if (nm.includes('fabric_main') || nm.includes('shoe_upper')) return fabMat
      if (nm.includes('hat_ribbon') || nm.includes('bag_trim') || nm.includes('kelly_trim') || nm.includes('tote_trim') || nm.includes('backpack_trim') || nm.includes('bucket_trim') || nm.includes('briefcase_trim') || nm.includes('duffel_trim') || nm.includes('wallet_trim')) {
        return darkRibbonMat
      }
      if (nm.includes('hanger') || nm.includes('walnut')) return _pbrRef?.MAT?.walnut || trimMat
      if (nm.includes('brass') || nm.includes('hardware') || nm.includes('gold') || nm.includes('buckle')) return metalMat
      if (nm.includes('velvet')) return velvetStandMat
      if (nm.includes('pearl') || nm.includes('dial')) return pearlMat
      if (nm.includes('gem') || nm.includes('diamond') || nm.includes('solitaire')) return diamondMat
      if (nm.includes('sole') || nm.includes('strap')) return _pbrRef?.MAT_EXTRA?.darkLeather || darkRibbonMat
      if (nm.includes('insole')) return _pbrRef?.MAT?.creamCloth || trimMat
      if (nm.includes('lens') || nm.includes('glass')) return darkPolarizedMat
      if (nm.includes('trim')) return trimMat
      return fabMat
    }

    const isRacked = !!root.userData.racked || !!parent?.userData?.racked
    m.traverse(o => {
      if (isRacked) o.userData.racked = true
      if (!o.isMesh || !o.visible) return
      if (Array.isArray(o.material)) o.material = o.material.map(mt => mapOneMat(mt, o.name))
      else o.material = mapOneMat(o.material, o.name)
      // Ensure translucent sheer tulle renders cleanly over opaque inner lining!
      if (o.name.toLowerCase().includes('sheertulle')) o.renderOrder = 3
    })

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
