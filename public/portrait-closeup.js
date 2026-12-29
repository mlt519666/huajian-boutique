// Step 3 · Parisian Couture Bottom-Right Cinema Portrait Close-up Frame
// Non-intrusive, zero-blocking overlay (`pointer-events: none` on shell) synced with
// checkout counter, staff panel, tailor/stylist interactions & VIP commission dialogs.

const PORTRAIT_CATALOG = {
  staff_female: {
    src: '/portraits/staff_female_welcome.webp',
    name: '沈念安',
    role: '旗舰店长 · 收银迎宾',
    badgeColor: '#1f4e43',
    defaultLine: '欢迎光临「人靠衣装」，为您核对尺码与结账装袋。',
    lines: {
      counter: '欢迎光临，请将挑选好的衣饰交给我扫码装袋。',
      staff: '今日全层排班已就绪，可随时调度或安排特训提升收益。',
      tailor: '高定改衣单已登记，确保袖长与腰线严丝合缝。',
      stylist: '这季亚麻与真丝叠穿非常衬肤色，要为您搭配试穿吗？',
      barista: '为您奉上现萃洋甘菊花茶，请移步休憩区稍候。',
    },
  },
  staff_male: {
    src: '/portraits/staff_male_ready.webp',
    name: '程慕远',
    role: '陈列理货 · 仓储补货',
    badgeColor: '#7a5233',
    defaultLine: '新到货箱已核对完毕，我立刻为您按品类补满货架。',
    lines: {
      merchandiser: '收货区货箱已就位，正在搬箱逐件陈列上架。',
      staff: '各层库存与断码情况已同步，随时听候调派补货。',
      counter: '已核对库存条码，可立刻为您办理收银结账。',
    },
  },
  cust_qipao: {
    src: '/portraits/cust_qipao_browse.webp',
    name: '林大小姐',
    role: '新中式 / 礼服 VIP 贵宾',
    badgeColor: '#9c5a46',
    defaultLine: '这件桃香槟真丝提花旗袍光泽很温润，我想细看下盘扣工艺。',
    lines: {
      commissions: '下周晚宴需要一套高定礼服，期待您店里的新品。',
      counter: '这件质感很合心意，麻烦帮我仔细包装一下。',
      browse: '暗纹提花在自然光下很有质感，试穿效果比想象中更修身。',
    },
  },
  cust_commute: {
    src: '/portraits/cust_commute_browse.webp',
    name: '苏晴',
    role: '法式通勤常客',
    badgeColor: '#416375',
    defaultLine: '日常通勤最看重面料透气与剪裁，今天想挑一件百搭短衫。',
    lines: {
      counter: '买单效率好快，下次还带朋友一起来逛！',
      browse: '这家店的亚麻与碎花配色好柔和，很适合平时上班穿。',
    },
  },
}

const MALE_NAMES = ['陆景明', '周屿白', '程慕远', '江砚辞', '陆清晏', '温知行', '苏景淮', '周明礼']

function pickProfileForStaff(roleId, nameText = '') {
  const isMale = roleId === 'merchandiser' || MALE_NAMES.some((n) => nameText.includes(n))
  const base = isMale ? PORTRAIT_CATALOG.staff_male : PORTRAIT_CATALOG.staff_female
  const roleNames = {
    cashier: '收银专员 · 礼宾结账',
    merchandiser: '陈列理货 · 搬箱补货',
    tailor: '高级裁缝 · 量体改衣',
    stylist: '导购造型 · 穿搭顾问',
    promoter: '迎宾礼宾 · 客流接待',
    barista: '香氛茶歇 · 宾客奉茶',
  }
  return {
    key: isMale ? 'staff_male' : 'staff_female',
    src: base.src,
    name: nameText || base.name,
    role: roleNames[roleId] || base.role,
    badgeColor: base.badgeColor,
    line: base.lines[roleId] || base.lines.staff || base.defaultLine,
  }
}

class PortraitCloseupController {
  constructor() {
    this.el = document.getElementById('portraitCloseup')
    this.manualLock = null
    this.manualUntil = 0
    this.dismissedKey = ''
    this.currentKey = ''
    this.zoomed = false
    this.preloaded = new Set()
    if (!this.el) return
    this.el.innerHTML =
      '<div class="pcFrame">' +
      '<div class="pcPhotoWrap">' +
      '<img class="pcPhoto" id="pcPhoto" alt="" decoding="async">' +
      '<div class="pcVignette"></div>' +
      '<button type="button" class="pcZoom" id="pcZoom" aria-label="推近镜头" title="平滑推近 3D 半身镜头">推近</button>' +
      '<button type="button" class="pcClose" id="pcClose" aria-label="收起特写框" title="收起特写">×</button>' +
      '<div class="pcTag" id="pcTag"></div>' +
      '</div>' +
      '<div class="pcMeta">' +
      '<div class="pcNameRow"><strong id="pcName"></strong><span class="pcBadge" id="pcBadge"></span></div>' +
      '<p class="pcLine" id="pcLine"></p>' +
      '</div></div>'
    this.photoEl = this.el.querySelector('#pcPhoto')
    this.tagEl = this.el.querySelector('#pcTag')
    this.nameEl = this.el.querySelector('#pcName')
    this.badgeEl = this.el.querySelector('#pcBadge')
    this.lineEl = this.el.querySelector('#pcLine')
    this.zoomBtn = this.el.querySelector('#pcZoom')
    this.zoomBtn?.addEventListener('click', (e) => {
      e.stopPropagation()
      this.setZoom(!this.zoomed)
    })
    this.el.querySelector('#pcClose')?.addEventListener('click', (e) => {
      e.stopPropagation()
      this.dismissedKey = this.currentKey || 'manual'
      this.manualLock = null
      this.hide()
    })
    this._bindInteractions()
    this._timer = setInterval(() => this.pollContext(), 280)
  }

  setZoom(on) {
    this.zoomed = !!on
    if (this.zoomBtn) {
      this.zoomBtn.textContent = this.zoomed ? '全景' : '推近'
      this.zoomBtn.classList.toggle('active', this.zoomed)
    }
    window.floor3d?.setPortraitZoom?.(this.zoomed ? 1.36 : 1.0)
  }

  preload(src) {
    if (!src || this.preloaded.has(src)) return
    this.preloaded.add(src)
    const img = new Image()
    img.src = src
  }

  show(keyOrProfile, opts = {}) {
    if (!this.el) return
    const profile = typeof keyOrProfile === 'string'
      ? { key: keyOrProfile, ...(PORTRAIT_CATALOG[keyOrProfile] || PORTRAIT_CATALOG.staff_female) }
      : keyOrProfile
    if (!profile || !profile.src) return
    const sig = `${profile.key || ''}:${profile.name || ''}:${opts.context || ''}`
    if (opts.auto && this.dismissedKey === sig) return
    if (opts.manual) {
      this.dismissedKey = ''
      this.manualLock = { ...profile, ...opts }
      this.manualUntil = Date.now() + (opts.durationMs || 9000)
    }
    const finalSrc = opts.src || profile.src
    const finalName = opts.name || profile.name
    const finalRole = opts.role || profile.role
    const finalLine = opts.line || (opts.context && profile.lines?.[opts.context]) || profile.line || profile.defaultLine || ''
    const finalTag = opts.tag || (opts.context === 'counter' ? '收银特写' : opts.context === 'staff' ? '在岗团队' : opts.context === 'commissions' ? 'VIP 委托' : '高定特写')

    this.preload(finalSrc)
    if (this.photoEl.getAttribute('src') !== finalSrc) {
      this.photoEl.classList.remove('ready')
      this.photoEl.onload = () => this.photoEl.classList.add('ready')
      this.photoEl.setAttribute('src', finalSrc)
      if (this.photoEl.complete) this.photoEl.classList.add('ready')
    }
    this.nameEl.textContent = finalName
    this.badgeEl.textContent = finalRole
    this.badgeEl.style.background = opts.badgeColor || profile.badgeColor || '#1f4e43'
    this.tagEl.textContent = finalTag
    this.lineEl.textContent = finalLine
    this.currentKey = sig
    this.el.hidden = false
    if (typeof this.el.showPopover === 'function') {
      try {
        // Re-promote above any newly opened modal <dialog> in Top Layer!
        const dlgOpen = !!document.querySelector('dialog[open]')
        if (dlgOpen && this.el.matches(':popover-open')) this.el.hidePopover()
        if (!this.el.matches(':popover-open')) this.el.showPopover()
      } catch (_) {}
    }
    requestAnimationFrame(() => this.el.classList.add('open'))
  }

  hide() {
    if (this.zoomed) this.setZoom(false)
    if (!this.el || this.el.hidden) return
    this.el.classList.remove('open')
    if (typeof this.el.hidePopover === 'function') {
      try {
        if (this.el.matches(':popover-open')) this.el.hidePopover()
      } catch (_) {}
    }
    this.el.hidden = true
  }

  _bindInteractions() {
    // Live-switch portrait when hovering/clicking staff cards or hire tiles inside dialog #panel!
    document.addEventListener('pointerover', (e) => {
      const tile = e.target?.closest?.('#panel .hireTile, #panel .staffItem, #panel .storyCard')
      if (!tile) return
      if (tile.classList.contains('hireTile')) {
        const act = tile.getAttribute('data-a') || ''
        const roleId = act.split(':')[1] || 'cashier'
        this.show(pickProfileForStaff(roleId), { context: 'staff', tag: '岗位预览', auto: true })
      } else if (tile.classList.contains('staffItem')) {
        const nm = tile.querySelector('.staffNameRow b')?.textContent?.trim() || ''
        const badge = tile.querySelector('.staffBadge')?.textContent?.trim() || ''
        const roleId = badge.includes('理货') ? 'merchandiser' : badge.includes('裁缝') ? 'tailor' : badge.includes('导购') ? 'stylist' : badge.includes('茶歇') ? 'barista' : 'cashier'
        this.show(pickProfileForStaff(roleId, nm), { context: 'staff', tag: '在岗员工', auto: true })
      } else if (tile.classList.contains('storyCard')) {
        const npc = tile.querySelector('.npcBadge')?.textContent?.trim() || ''
        if (npc.includes('林')) this.show('cust_qipao', { context: 'commissions', tag: 'VIP 委托', auto: true })
        else if (npc.includes('周')) this.show('staff_male', { name: npc, role: '精英男装委托人', line: '期待贵店为我筹备一套质感出众的商务男装橱窗。', tag: 'VIP 委托', auto: true })
        else if (npc) this.show('cust_commute', { name: npc, role: '精品店委托人', line: tile.querySelector('.quote')?.textContent?.trim() || '', tag: '委托对话', auto: true })
      }
    }, { passive: true })

    // Immediately hide when leaving a desk or entering builder mode
    document.addEventListener('click', (e) => {
      if (e.target?.closest?.('#leaveDesk')) {
        this.manualLock = null
        this.dismissedKey = ''
        this.hide()
      }
    }, { passive: true })
  }

  pollContext() {
    if (!this.el) return
    // Never overlap builder edit mode or genuinely visible fullscreen 3D product inspect overlay
    const inspEl = document.querySelector('#fleurInspectOverlay, .fleur-inspect-backdrop')
    const inspectOpen = !!(inspEl && (inspEl.classList.contains('open') || getComputedStyle(inspEl).display !== 'none') && getComputedStyle(inspEl).visibility !== 'hidden' && parseFloat(getComputedStyle(inspEl).opacity || '1') > 0.05)
    if (document.body.classList.contains('editing') || inspectOpen) {
      this.hide()
      return
    }
    if (this.manualLock && Date.now() < this.manualUntil) {
      this.show(this.manualLock)
      return
    }
    this.manualLock = null

    // 1. Active station work (#work visible): checkout counter / tailor bench / fitting room
    if (document.body.classList.contains('working')) {
      const cueTxt = (document.getElementById('cue')?.textContent || '').trim()
      if (/改衣|裁缝|量体|缝/.test(cueTxt)) {
        this.show(pickProfileForStaff('tailor', '林婉柔'), { context: 'tailor', tag: '改衣工位', auto: true })
        return
      }
      if (/收银|扫码|结账|装袋|找零/.test(cueTxt)) {
        this.show('staff_female', { context: 'counter', tag: '收银台 · 礼宾', auto: true })
        return
      }
      if (/试衣|搭配|推荐/.test(cueTxt)) {
        this.show('cust_qipao', { context: 'browse', tag: '试衣互动', auto: true })
        return
      }
    }

    // 2. Open modal dialog: staff management / VIP commissions
    const dlg = document.querySelector('dialog')
    if (dlg?.open) {
      const heading = (dlg.querySelector('#panel h2, #panel h3, #panel .secHead b')?.textContent || '').trim()
      if (heading.includes('员工') || dlg.querySelector('.staffRoster, .hireGrid2')) {
        if (!this.currentKey.includes(':staff')) {
          this.show(pickProfileForStaff('cashier', '沈念安'), { context: 'staff', tag: '员工团队', auto: true })
        }
        return
      }
      if (heading.includes('委托') || dlg.querySelector('.npcBadge')) {
        if (!this.currentKey.includes(':commissions')) {
          this.show('cust_qipao', { context: 'commissions', tag: 'VIP 委托', auto: true })
        }
        return
      }
      this.hide()
      return
    }

    // 3. Live proximity & gaze-aware close-up when walking up to & facing a 3D staff member or VIP customer!
    const near = window.floor3d?.nearbyActor?.()
    if (near) {
      if (near.kind === 'staff') {
        const prof = pickProfileForStaff(near.role, near.name)
        this.show(prof, {
          context: 'near_' + near.id,
          tag: near.roleName + ' · 近景',
          line: near.activity ? `${near.activity}——有什么需要随时吩咐。` : prof.line,
          auto: true,
        })
        return
      }
      if (near.isVip) {
        this.show('cust_qipao', {
          context: 'near_' + near.id,
          tag: 'VIP 贵宾 · 近景',
          line: '这件真丝提花的版型与光泽很高级，我想多看一会儿。',
          auto: true,
        })
        return
      }
      if (near.demoType === 'woman') {
        this.show('cust_commute', {
          context: 'near_' + near.id,
          tag: '到店顾客 · 近景',
          line: '店里的陈列和灯光都很有质感，正在挑选合适尺码。',
          auto: true,
        })
        return
      }
    }

    // 4. Auto-hide cleanly when back in free 3D roaming so viewport stays unobstructed
    this.dismissedKey = ''
    this.hide()
  }
}

window.portraitCloseup = new PortraitCloseupController()
window.PORTRAIT_CATALOG = PORTRAIT_CATALOG
