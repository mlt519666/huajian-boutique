import { escapeHtml, formatYuan } from './hud';
import { iconSvg } from './icons';

export type CharRenderMode = 'gs' | 'mesh';
export type QualityTier = 'cinema' | 'mobile';
export type RewardedAdId = 'AD_RESTOCK_EXPRESS' | 'AD_DAILY_GRANT' | 'AD_VIP_INVITE' | 'AD_PRINT_YARN';
export type LedgerTab = 'ledger' | 'stock' | 'team';

export interface LedgerSnapshot {
  timeText: string;
  cash: number;
  salesCount: number;
  revenue: number;
  breathingBonus: number;
  cost: number;
  rent: number;
  wage: number;
  lowStockItems: ReadonlyArray<{ skuId: string; name: string; stock: number; capacity: number; restockCost: number }>;
  claireHired: boolean;
  visitorShadowOn: boolean;
  muted: boolean;
  charMode: CharRenderMode;
  tier: QualityTier;
  showColliders: boolean;
  adRemaining: Record<RewardedAdId, number>;
}

export interface LedgerDrawerCallbacks {
  onClose?: () => void;
  onToggleMute: (muted: boolean) => void;
  onChangeCharMode: (mode: CharRenderMode) => void;
  onChangeTier: (tier: QualityTier) => void;
  onToggleColliders: (show: boolean) => void;
  onCycleCloseup: () => void;
  onEnterInspect: () => void;
  onOpenPrintStudio: () => void;
  onRestockSku: (skuId: string) => void;
  onHireClaire: () => void;
  onToggleVisitorShadow: (on: boolean) => void;
  onTriggerReceipt: () => void;
  onTriggerAd: (adId: RewardedAdId) => void;
}

const AD_META: Record<RewardedAdId, { title: string; desc: string; cta: string; max: number }> = {
  AD_RESTOCK_EXPRESS: { title: '专车即时调货', desc: '观看短片，本单补货立即到店', cta: '立即调货', max: 5 },
  AD_DAILY_GRANT: { title: '沙龙日常补贴', desc: '观看短片，领取 ¥120 营业备金', cta: '领取补贴', max: 5 },
  AD_VIP_INVITE: { title: '邀约贵宾品鉴', desc: '观看短片，下时段增加 1 位高消费客流', cta: '发出邀约', max: 5 },
  AD_PRINT_YARN: { title: '限量金线补给', desc: '观看短片，解锁本批原创免原料费', cta: '补给金线', max: 5 },
};

const MUTE_KEY = 'fleur.vs1f.audio.muted';

export class LedgerDrawer {
  private readonly backdrop: HTMLDivElement;
  private readonly drawer: HTMLElement;
  private readonly timeEl: HTMLSpanElement;
  private readonly muteBtn: HTMLButtonElement;
  private readonly bodyEl: HTMLDivElement;
  private readonly cb: LedgerDrawerCallbacks;
  private state: LedgerSnapshot;
  private activeTab: LedgerTab = 'ledger';
  private isOpen = false;

  constructor(parent: HTMLElement, initial: LedgerSnapshot, cb: LedgerDrawerCallbacks) {
    this.state = { ...initial, adRemaining: { ...initial.adRemaining } };
    this.cb = cb;

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'fleur-backdrop';
    this.backdrop.dataset.open = 'false';
    this.backdrop.addEventListener('click', () => this.close());

    this.drawer = document.createElement('aside');
    this.drawer.className = 'fleur-drawer';
    this.drawer.dataset.open = 'false';
    this.drawer.setAttribute('aria-label', '店务册');

    const head = document.createElement('div');
    head.className = 'fleur-drawer-head';
    const titleWrap = document.createElement('div');
    titleWrap.className = 'fleur-drawer-title';
    const h2 = document.createElement('h2');
    h2.textContent = '店务册';
    this.timeEl = document.createElement('span');
    this.timeEl.className = 'fleur-drawer-time fleur-tabular';
    this.timeEl.textContent = initial.timeText;
    titleWrap.append(h2, this.timeEl);

    const actions = document.createElement('div');
    actions.className = 'fleur-head-actions';
    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.className = 'fleur-icon-btn';
    this.muteBtn.setAttribute('aria-label', '静音切换');
    this.muteBtn.addEventListener('click', () => {
      const next = !this.state.muted;
      this.state.muted = next;
      try { localStorage.setItem(MUTE_KEY, next ? '1' : '0'); } catch { /* ignore */ }
      this.renderMuteIcon();
      this.cb.onToggleMute(next);
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'fleur-icon-btn';
    closeBtn.setAttribute('aria-label', '关闭店务册');
    closeBtn.innerHTML = iconSvg('x', 17);
    closeBtn.addEventListener('click', () => this.close());
    actions.append(this.muteBtn, closeBtn);
    head.append(titleWrap, actions);

    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'fleur-drawer-body fleur-cjk';

    this.drawer.append(head, this.bodyEl);
    parent.append(this.backdrop, this.drawer);
    this.renderMuteIcon();
    this.renderBody();
  }

  public open(tab?: LedgerTab): void {
    if (tab) this.activeTab = tab;
    this.isOpen = true;
    this.backdrop.dataset.open = 'true';
    this.drawer.dataset.open = 'true';
    this.renderBody();
  }

  public close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.backdrop.dataset.open = 'false';
    this.drawer.dataset.open = 'false';
    this.cb.onClose?.();
  }

  public get openState(): boolean {
    return this.isOpen;
  }

  public update(patch: Partial<LedgerSnapshot>): void {
    this.state = {
      ...this.state,
      ...patch,
      adRemaining: patch.adRemaining ? { ...patch.adRemaining } : this.state.adRemaining,
    };
    this.timeEl.textContent = this.state.timeText;
    this.renderMuteIcon();
    if (this.isOpen) this.renderBody();
  }

  public destroy(): void {
    this.backdrop.remove();
    this.drawer.remove();
  }

  private renderMuteIcon(): void {
    this.muteBtn.setAttribute('aria-pressed', String(this.state.muted));
    this.muteBtn.innerHTML = iconSvg(this.state.muted ? 'speaker-slash' : 'speaker-high', 17);
  }

  private renderAdCard(id: RewardedAdId): string {
    const meta = AD_META[id];
    const left = Math.max(0, this.state.adRemaining[id] ?? 0);
    const dis = left <= 0 ? ' disabled' : '';
    return `<div class="fleur-ad-card">` +
      `<div><strong>${meta.title}</strong><small>${meta.desc}（余 <span class="fleur-tabular">${left}/${meta.max}</span>）</small></div>` +
      `<button type="button" class="fleur-btn-paper" data-ad="${id}"${dis}>${meta.cta}</button>` +
      `</div>`;
  }

  private renderBody(): void {
    const s = this.state;
    const net = s.revenue + s.breathingBonus - s.cost - s.rent - s.wage;

    const showcaseHtml =
      `<div class="fleur-section-label">展示与检视</div>` +
      `<div class="fleur-ctrl-row"><span>角色渲染</span><div class="fleur-seg">` +
      `<button type="button" data-char="gs" aria-pressed="${s.charMode === 'gs'}">3DGS 高斯</button>` +
      `<button type="button" data-char="mesh" aria-pressed="${s.charMode === 'mesh'}">次世代 Mesh</button>` +
      `</div></div>` +
      `<div class="fleur-ctrl-row"><span>画质档位</span><div class="fleur-seg">` +
      `<button type="button" data-tier="cinema" aria-pressed="${s.tier === 'cinema'}">旗舰 Cinema</button>` +
      `<button type="button" data-tier="mobile" aria-pressed="${s.tier === 'mobile'}">移动 64MB</button>` +
      `</div></div>` +
      `<div class="fleur-ctrl-row"><span>碰撞体积透视 (C)</span>` +
      `<button type="button" class="fleur-btn-paper" data-collider style="min-height:32px;padding:0 10px;font-size:11px">` +
      `${iconSvg('bounding-box', 14)}<span>${s.showColliders ? '已开启' : '已隐藏'}</span></button></div>` +
      `<div style="display:flex;gap:8px;margin-top:8px">` +
      `<button type="button" class="fleur-btn-paper" data-closeup style="flex:1;min-height:36px;font-size:12px">${iconSvg('camera', 15)}<span>近景鉴赏 (V)</span></button>` +
      `<button type="button" class="fleur-btn-paper" data-inspect style="flex:1;min-height:36px;font-size:12px">${iconSvg('eye', 15)}<span>净屏检视</span></button>` +
      `</div>`;

    const tabsHtml =
      `<div class="fleur-tabs" role="tablist">` +
      `<button type="button" role="tab" data-tab="ledger" aria-selected="${this.activeTab === 'ledger'}">今日账本</button>` +
      `<button type="button" role="tab" data-tab="stock" aria-selected="${this.activeTab === 'stock'}">货品补架</button>` +
      `<button type="button" role="tab" data-tab="team" aria-selected="${this.activeTab === 'team'}">人事串门</button>` +
      `</div>`;

    let paneHtml = '';
    if (this.activeTab === 'ledger') {
      paneHtml =
        `<div class="fleur-ledger-row"><span>可用资金</span><b class="fleur-tabular">${formatYuan(s.cash)}</b></div>` +
        `<div class="fleur-ledger-row"><span>成交笔数</span><b class="fleur-tabular">${s.salesCount}</b></div>` +
        `<div class="fleur-ledger-row"><span>营业收入</span><b class="fleur-tabular">${formatYuan(s.revenue)}</b></div>` +
        `<div class="fleur-ledger-row"><span>陈列呼吸度溢价</span><b class="fleur-tabular">+${formatYuan(s.breathingBonus)}</b></div>` +
        `<div class="fleur-ledger-row"><span>售出成本</span><b class="fleur-tabular">-${formatYuan(s.cost)}</b></div>` +
        `<div class="fleur-ledger-row"><span>员工薪资</span><b class="fleur-tabular">-${formatYuan(s.wage)}</b></div>` +
        `<div class="fleur-ledger-row"><span>1F 日租</span><b class="fleur-tabular">-${formatYuan(s.rent)}</b></div>` +
        `<div class="fleur-ledger-row total"><span>当前净利</span><b class="fleur-tabular">${formatYuan(net)}</b></div>` +
        `<div style="display:flex;gap:8px;margin-top:12px">` +
        `<button type="button" class="fleur-btn-emerald" data-receipt style="flex:1">${iconSvg('envelope-simple', 16)}<span>日结明信片</span></button>` +
        `</div>` +
        this.renderAdCard('AD_DAILY_GRANT') +
        this.renderAdCard('AD_VIP_INVITE');
    } else if (this.activeTab === 'stock') {
      const items = s.lowStockItems.length
        ? s.lowStockItems
            .map(
              (it) =>
                `<div class="fleur-ctrl-row">` +
                `<div><strong style="font-size:12px;display:block">${escapeHtml(it.name)}</strong>` +
                `<small class="fleur-tabular" style="color:var(--fleur-ink-2)">在架 ${it.stock}/${it.capacity} · 成本 ${formatYuan(it.restockCost)}</small></div>` +
                `<button type="button" class="fleur-btn-paper" data-restock="${escapeHtml(it.skuId)}" style="min-height:32px;padding:0 10px;font-size:11px">${iconSvg('arrows-clockwise', 13)}<span>补架</span></button>` +
                `</div>`,
            )
            .join('')
        : `<p style="font-size:12px;color:var(--fleur-ink-2);margin:6px 0">全店挂杆疏朗充足，保持静奢呼吸感。</p>`;
      paneHtml =
        items +
        `<button type="button" class="fleur-btn-emerald" data-print style="width:100%;margin-top:12px">${iconSvg('paint-brush', 16)}<span>打开 600 点印花工坊</span></button>` +
        this.renderAdCard('AD_RESTOCK_EXPRESS') +
        this.renderAdCard('AD_PRINT_YARN');
    } else {
      paneHtml =
        `<div class="fleur-ctrl-row">` +
        `<div><strong style="font-size:12px;display:block">Claire · 驻店导购</strong>` +
        `<small style="color:var(--fleur-ink-2)">负责温和引流与基础补架（日薪 ¥90）</small></div>` +
        `<button type="button" class="fleur-btn-${s.claireHired ? 'paper' : 'emerald'}" data-hire${s.claireHired ? ' disabled' : ''} style="min-height:34px;padding:0 12px;font-size:12px">` +
        `${iconSvg('user-plus', 14)}<span>${s.claireHired ? '已在岗' : '雇佣'}</span></button></div>` +
        `<div class="fleur-ctrl-row">` +
        `<div><strong style="font-size:12px;display:block">串门联机 · 访客影子</strong>` +
        `<small style="color:var(--fleur-ink-2)">本地回环模拟（零服务器）</small></div>` +
        `<button type="button" class="fleur-btn-paper" data-visitor style="min-height:32px;padding:0 10px;font-size:11px">` +
        `${iconSvg('users', 14)}<span>${s.visitorShadowOn ? '显示中' : '已隐藏'}</span></button></div>`;
    }

    this.bodyEl.innerHTML = showcaseHtml + tabsHtml + paneHtml;
    this.bindBodyEvents();
  }

  private bindBodyEvents(): void {
    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-char]').forEach((b) =>
      b.addEventListener('click', () => {
        const mode = b.dataset.char as CharRenderMode;
        this.state.charMode = mode;
        this.cb.onChangeCharMode(mode);
        this.renderBody();
      }),
    );
    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-tier]').forEach((b) =>
      b.addEventListener('click', () => {
        const tier = b.dataset.tier as QualityTier;
        this.state.tier = tier;
        this.cb.onChangeTier(tier);
        this.renderBody();
      }),
    );
    this.bodyEl.querySelector('[data-collider]')?.addEventListener('click', () => {
      this.state.showColliders = !this.state.showColliders;
      this.cb.onToggleColliders(this.state.showColliders);
      this.renderBody();
    });
    this.bodyEl.querySelector('[data-closeup]')?.addEventListener('click', () => this.cb.onCycleCloseup());
    this.bodyEl.querySelector('[data-inspect]')?.addEventListener('click', () => {
      this.close();
      this.cb.onEnterInspect();
    });
    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        this.activeTab = b.dataset.tab as LedgerTab;
        this.renderBody();
      }),
    );
    this.bodyEl.querySelector('[data-receipt]')?.addEventListener('click', () => {
      this.close();
      this.cb.onTriggerReceipt();
    });
    this.bodyEl.querySelector('[data-print]')?.addEventListener('click', () => {
      this.close();
      this.cb.onOpenPrintStudio();
    });
    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-restock]').forEach((b) =>
      b.addEventListener('click', () => this.cb.onRestockSku(b.dataset.restock ?? '')),
    );
    this.bodyEl.querySelector('[data-hire]')?.addEventListener('click', () => this.cb.onHireClaire());
    this.bodyEl.querySelector('[data-visitor]')?.addEventListener('click', () => {
      this.state.visitorShadowOn = !this.state.visitorShadowOn;
      this.cb.onToggleVisitorShadow(this.state.visitorShadowOn);
      this.renderBody();
    });
    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-ad]').forEach((b) =>
      b.addEventListener('click', () => this.cb.onTriggerAd(b.dataset.ad as RewardedAdId)),
    );
  }
}
