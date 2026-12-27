import { iconSvg, type IconName } from './icons';

export interface ContextAction {
  id: string;
  label: string;
  icon: IconName;
  hotkey?: string;
}

export interface HangTagData {
  name: string;
  fabricNote: string;
  priceYuan: number;
  stockText: string;
}

export interface JoystickVector {
  x: number;
  y: number;
}

export interface FleurHudOptions {
  parent: HTMLElement;
  initialCash: number;
  onOpenLedger: () => void;
  onContextAction: (actionId: string) => void;
  onExitInspect: () => void;
  onJoystickMove?: (vec: JoystickVector) => void;
}

/**
 * Contract 04 resting HUD: strictly <= 4 visible control groups.
 * 1) Top-left FLEUR + cash (tabular-nums)
 * 2) Top-right (desktop) / Bottom-right safe zone (mobile FIX-01) 店务册 button
 * 3) Bottom-right contextual station button (hidden when roaming)
 * 4) Mobile-only Ø96px touch joystick (desktop shows 4px center reticle only)
 */
export class FleurHud {
  public readonly root: HTMLDivElement;
  private readonly cashEl: HTMLSpanElement;
  private readonly contextWrap: HTMLDivElement;
  private readonly contextBtn: HTMLButtonElement;
  private readonly reticleEl: HTMLDivElement;
  private readonly hangTagEl: HTMLDivElement;
  private readonly joystickEl: HTMLDivElement;
  private readonly knobEl: HTMLElement;

  private activeAction: ContextAction | null = null;
  private joystickPointerId: number | null = null;
  private readonly maxRadius = 32;
  private readonly deadzone = 0.08;
  private readonly opts: FleurHudOptions;

  constructor(opts: FleurHudOptions) {
    this.opts = opts;
    this.root = document.createElement('div');
    this.root.className = 'fleur-ui-root';
    this.root.dataset.inspect = 'false';
    this.root.dataset.drawerOpen = 'false';

    this.reticleEl = document.createElement('div');
    this.reticleEl.className = 'fleur-reticle';
    this.reticleEl.dataset.hit = 'false';

    // Group 1: Top-left brand + formatted cash
    const status = document.createElement('div');
    status.className = 'fleur-hud-group fleur-hud-status';
    const brand = document.createElement('span');
    brand.className = 'fleur-brand-mark';
    brand.setAttribute('translate', 'no');
    brand.textContent = 'FLEUR';
    const sep = document.createElement('span');
    sep.className = 'fleur-hud-sep';
    sep.setAttribute('aria-hidden', 'true');
    this.cashEl = document.createElement('span');
    this.cashEl.className = 'fleur-hud-cash fleur-tabular';
    this.cashEl.textContent = formatYuan(opts.initialCash);
    status.append(brand, sep, this.cashEl);

    // Group 2: Store Book trigger (FIX-01 mobile drops to bottom thumb safe zone via CSS)
    const menuWrap = document.createElement('div');
    menuWrap.className = 'fleur-hud-group fleur-hud-menu';
    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'fleur-btn-paper';
    menuBtn.setAttribute('aria-label', '打开店务册');
    menuBtn.innerHTML = `${iconSvg('sliders-horizontal', 16)}<span>店务册</span>`;
    menuBtn.addEventListener('click', () => this.opts.onOpenLedger());
    menuWrap.appendChild(menuBtn);

    // Group 3: Contextual station action (FIX-02 ivory text & icon)
    this.contextWrap = document.createElement('div');
    this.contextWrap.className = 'fleur-hud-group fleur-hud-context';
    this.contextWrap.dataset.visible = 'false';
    this.contextBtn = document.createElement('button');
    this.contextBtn.type = 'button';
    this.contextBtn.className = 'fleur-btn-emerald';
    this.contextBtn.addEventListener('click', () => {
      if (this.activeAction) this.opts.onContextAction(this.activeAction.id);
    });
    this.contextWrap.appendChild(this.contextBtn);

    // Group 4: Mobile-only touch joystick
    this.joystickEl = document.createElement('div');
    this.joystickEl.className = 'fleur-hud-group fleur-hud-joystick';
    this.joystickEl.setAttribute('aria-label', '移动轮盘');
    this.knobEl = document.createElement('i');
    this.knobEl.className = 'fleur-hud-joystick-knob';
    this.joystickEl.appendChild(this.knobEl);
    this.bindJoystick();

    // Clean-screen inspect exit chip
    const exitWrap = document.createElement('div');
    exitWrap.className = 'fleur-hud-group fleur-inspect-exit';
    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'fleur-btn-paper';
    exitBtn.innerHTML = `${iconSvg('eye-slash', 16)}<span>退出净屏</span>`;
    exitBtn.addEventListener('click', () => this.opts.onExitInspect());
    exitWrap.appendChild(exitBtn);

    // Diegetic HangTag Mobile Fallback Strip
    this.hangTagEl = document.createElement('div');
    this.hangTagEl.className = 'fleur-hangtag-strip';
    this.hangTagEl.dataset.open = 'false';
    this.hangTagEl.setAttribute('role', 'region');
    this.hangTagEl.setAttribute('aria-label', '吊牌详情');

    this.root.append(
      this.reticleEl,
      status,
      menuWrap,
      this.contextWrap,
      this.joystickEl,
      exitWrap,
      this.hangTagEl,
    );
    opts.parent.appendChild(this.root);
  }

  public setCash(yuan: number): void {
    this.cashEl.textContent = formatYuan(yuan);
  }

  public setContextAction(action: ContextAction | null): void {
    this.activeAction = action;
    this.reticleEl.dataset.hit = action ? 'true' : 'false';
    if (!action) {
      this.contextWrap.dataset.visible = 'false';
      return;
    }
    const keyHtml = action.hotkey ? `<span class="fleur-kbd">${escapeHtml(action.hotkey)}</span>` : '';
    this.contextBtn.innerHTML = `${iconSvg(action.icon, 16)}<span>${escapeHtml(action.label)}</span>${keyHtml}`;
    this.contextWrap.dataset.visible = 'true';
  }

  public setDrawerOpen(open: boolean): void {
    this.root.dataset.drawerOpen = open ? 'true' : 'false';
    if (open) this.resetJoystick();
  }

  public setInspectMode(inspect: boolean): void {
    this.root.dataset.inspect = inspect ? 'true' : 'false';
    if (inspect) {
      this.hideHangTagFallback();
      this.resetJoystick();
    }
  }

  public setReticleVisible(visible: boolean): void {
    this.reticleEl.style.opacity = visible ? '' : '0';
  }

  public showHangTagFallback(tag: HangTagData): void {
    this.hangTagEl.innerHTML =
      `<div><strong>${escapeHtml(tag.name)}</strong><small class="fleur-cjk">${escapeHtml(tag.fabricNote)}</small></div>` +
      `<div class="fleur-hangtag-price"><b class="fleur-tabular">${formatYuan(tag.priceYuan)}</b><span>${escapeHtml(tag.stockText)}</span></div>`;
    this.hangTagEl.dataset.open = 'true';
  }

  public hideHangTagFallback(): void {
    this.hangTagEl.dataset.open = 'false';
  }

  public resetJoystick(): void {
    this.joystickPointerId = null;
    this.knobEl.style.transform = 'translate(0px, 0px)';
    this.opts.onJoystickMove?.({ x: 0, y: 0 });
  }

  public destroy(): void {
    this.resetJoystick();
    this.root.remove();
  }

  private bindJoystick(): void {
    const updateFromPointer = (ev: PointerEvent): void => {
      const rect = this.joystickEl.getBoundingClientRect();
      const dx = ev.clientX - (rect.left + rect.width / 2);
      const dy = ev.clientY - (rect.top + rect.height / 2);
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, this.maxRadius);
      const nx = dist > 0.001 ? (dx / dist) * (clamped / this.maxRadius) : 0;
      const ny = dist > 0.001 ? (dy / dist) * (clamped / this.maxRadius) : 0;
      this.knobEl.style.transform = `translate(${nx * this.maxRadius}px, ${ny * this.maxRadius}px)`;
      const rawMag = Math.hypot(nx, ny);
      if (rawMag <= this.deadzone) {
        this.opts.onJoystickMove?.({ x: 0, y: 0 });
        return;
      }
      const curved = Math.pow((rawMag - this.deadzone) / (1 - this.deadzone), 1.35);
      this.opts.onJoystickMove?.({ x: (nx / rawMag) * curved, y: (ny / rawMag) * curved });
    };

    this.joystickEl.addEventListener('pointerdown', (ev: PointerEvent) => {
      if (this.joystickPointerId !== null) return;
      this.joystickPointerId = ev.pointerId;
      this.joystickEl.setPointerCapture(ev.pointerId);
      updateFromPointer(ev);
    });
    this.joystickEl.addEventListener('pointermove', (ev: PointerEvent) => {
      if (ev.pointerId === this.joystickPointerId) updateFromPointer(ev);
    });
    const end = (ev: PointerEvent): void => {
      if (ev.pointerId === this.joystickPointerId) this.resetJoystick();
    };
    this.joystickEl.addEventListener('pointerup', end);
    this.joystickEl.addEventListener('pointercancel', end);
    this.joystickEl.addEventListener('lostpointercapture', end);
  }
}

export function formatYuan(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  if (Number.isInteger(rounded)) return `¥${rounded.toLocaleString('zh-CN')}`;
  return `¥${rounded.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function escapeHtml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
