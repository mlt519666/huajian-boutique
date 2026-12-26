import { iconSvg } from './icons';

export interface PrintCanvasModalOptions {
  parent: HTMLElement;
  onApply: (encoded: string, name: string, previewCanvas: HTMLCanvasElement) => void;
  onClose?: () => void;
  onPrintPressSound?: () => void;
}

const YARN_INKS = ['#fff0ca', '#e1a83e', '#9c302d', '#145a4c', '#242834'] as const;
const YARN_NAMES = ['奶白', '金线', '绯红', '松绿', '墨黑'] as const;
const NIB_WIDTHS = [0.012, 0.026, 0.05] as const;
const CLOTH_BASES: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: '#f3ede2', label: '米白' },
  { hex: '#19493F', label: '墨绿' },
  { hex: '#8e3b36', label: '陶红' },
];
const MAX_POINTS = 600;
const SILENT_MAX_CHARS = 2596;

/**
 * Contract 04 600-point hand-drawn print studio drawer.
 * - Pure opaque solid fabric canvas (never blurred)
 * - BORROW-01: 1px brass drafting crosshair guide inside canvas
 * - FIX-02: Ivory #F4F0E8 text & check SVG inside deep emerald apply button
 * - FIX-03: Zero developer debug labels (shows player-facing 笔触余量 NNN / 600 only)
 */
export class PrintCanvasModal {
  private readonly backdrop: HTMLDivElement;
  private readonly drawer: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly frameEl: HTMLDivElement;
  private readonly nameInput: HTMLInputElement;
  private readonly charCountEl: HTMLSpanElement;
  private readonly pointCountEl: HTMLElement;
  private readonly fillEl: HTMLDivElement;
  private readonly opts: PrintCanvasModalOptions;

  private paths: string[] = [];
  private tone = 0;
  private weight = 1;
  private clothHex = '#19493F';
  private activePointerId: number | null = null;
  private composing = false;
  private isOpen = false;

  constructor(opts: PrintCanvasModalOptions) {
    this.opts = opts;

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'fleur-backdrop';
    this.backdrop.dataset.open = 'false';
    this.backdrop.addEventListener('click', () => this.close());

    this.drawer = document.createElement('aside');
    this.drawer.className = 'fleur-drawer';
    this.drawer.dataset.open = 'false';
    this.drawer.setAttribute('aria-label', '手绘印花样册');

    // Header
    const head = document.createElement('div');
    head.className = 'fleur-drawer-head';
    head.innerHTML = `<div class="fleur-drawer-title"><h2>手绘印花样册</h2></div>`;
    const actions = document.createElement('div');
    actions.className = 'fleur-head-actions';
    const undoBtn = this.makeIconBtn('arrow-counter-clockwise', '撤销上一笔', () => {
      this.paths.pop();
      this.renderCanvas();
    });
    const clearBtn = this.makeIconBtn('trash', '清空画布', () => {
      this.paths = [];
      this.renderCanvas();
    });
    const closeBtn = this.makeIconBtn('x', '关闭印花画板', () => this.close());
    actions.append(undoBtn, clearBtn, closeBtn);
    head.appendChild(actions);

    // Body
    const body = document.createElement('div');
    body.className = 'fleur-drawer-body fleur-cjk';

    // A1 borderless name input with IME safety
    const nameWrap = document.createElement('div');
    nameWrap.className = 'fleur-input-wrap';
    this.nameInput = document.createElement('input');
    this.nameInput.type = 'text';
    this.nameInput.className = 'fleur-input-a1';
    this.nameInput.maxLength = 12;
    this.nameInput.value = '春山';
    this.nameInput.placeholder = '给原创款命名';
    this.nameInput.setAttribute('aria-label', '原创款名');
    this.nameInput.spellcheck = false;
    this.charCountEl = document.createElement('span');
    this.charCountEl.className = 'fleur-char-count fleur-tabular';
    this.charCountEl.textContent = '2/12';
    this.nameInput.addEventListener('compositionstart', () => { this.composing = true; });
    this.nameInput.addEventListener('compositionend', () => { this.composing = false; this.syncCharCount(); });
    this.nameInput.addEventListener('input', () => { if (!this.composing) this.syncCharCount(); });
    nameWrap.append(this.nameInput, this.charCountEl);

    // Player-facing stroke meter (FIX-03: no encoded string length debug text!)
    const meter = document.createElement('div');
    meter.className = 'fleur-meter-line';
    const meterLbl = document.createElement('span');
    meterLbl.textContent = '笔触余量';
    this.pointCountEl = document.createElement('b');
    this.pointCountEl.className = 'fleur-tabular';
    this.pointCountEl.textContent = '000 / 600';
    meter.append(meterLbl, this.pointCountEl);

    const track = document.createElement('div');
    track.className = 'fleur-progress-track';
    this.fillEl = document.createElement('div');
    this.fillEl.className = 'fleur-progress-fill';
    track.appendChild(this.fillEl);

    // Solid opaque canvas + BORROW-01 brass drafting crosshair
    this.frameEl = document.createElement('div');
    this.frameEl.className = 'fleur-canvas-frame';
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 512;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;
    const guide = document.createElement('div');
    guide.className = 'fleur-canvas-guide';
    guide.setAttribute('aria-hidden', 'true');
    this.frameEl.append(this.canvas, guide);
    this.bindCanvasPointers();

    // Yarn swatches & nib widths
    const toolRow = document.createElement('div');
    toolRow.className = 'fleur-tool-row';
    const swatches = document.createElement('div');
    swatches.className = 'fleur-swatches';
    swatches.setAttribute('role', 'group');
    swatches.setAttribute('aria-label', '纱线色盘');
    YARN_INKS.forEach((hex, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'fleur-swatch';
      b.style.background = hex;
      b.title = YARN_NAMES[idx];
      b.setAttribute('aria-label', YARN_NAMES[idx]);
      b.setAttribute('aria-pressed', String(idx === this.tone));
      b.addEventListener('click', () => {
        this.tone = idx;
        swatches.querySelectorAll('button').forEach((el, j) => el.setAttribute('aria-pressed', String(j === idx)));
      });
      swatches.appendChild(b);
    });

    const nibSeg = document.createElement('div');
    nibSeg.className = 'fleur-seg';
    nibSeg.setAttribute('role', 'group');
    nibSeg.setAttribute('aria-label', '笔尖粗细');
    ['细笔', '中笔', '粗笔'].forEach((label, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.setAttribute('aria-pressed', String(idx === this.weight));
      b.addEventListener('click', () => {
        this.weight = idx;
        nibSeg.querySelectorAll('button').forEach((el, j) => el.setAttribute('aria-pressed', String(j === idx)));
      });
      nibSeg.appendChild(b);
    });
    toolRow.append(swatches, nibSeg);

    // Cloth base presets
    const clothRow = document.createElement('div');
    clothRow.className = 'fleur-cloth-row';
    const clothLbl = document.createElement('span');
    clothLbl.textContent = '成衣底布';
    const clothWrap = document.createElement('div');
    clothWrap.style.display = 'flex';
    clothWrap.style.gap = '6px';
    CLOTH_BASES.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'fleur-cloth-chip';
      b.setAttribute('aria-pressed', String(c.hex === this.clothHex));
      b.innerHTML = `<i style="background:${c.hex}"></i><span>${c.label}</span>`;
      b.addEventListener('click', () => {
        this.clothHex = c.hex;
        clothWrap.querySelectorAll('button').forEach((el) => el.setAttribute('aria-pressed', String(el === b)));
        this.renderCanvas();
      });
      clothWrap.appendChild(b);
    });
    clothRow.append(clothLbl, clothWrap);

    // Actions (FIX-02 ivory icon & label inside emerald primary button)
    const footer = document.createElement('div');
    footer.className = 'fleur-print-actions';
    const flowerBtn = document.createElement('button');
    flowerBtn.type = 'button';
    flowerBtn.className = 'fleur-btn-paper';
    flowerBtn.innerHTML = `${iconSvg('flower', 16)}<span>花形印章</span>`;
    flowerBtn.addEventListener('click', () => this.addFlowerStamp());

    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'fleur-btn-emerald';
    applyBtn.innerHTML = `${iconSvg('check', 16)}<span>保存并上身</span>`;
    applyBtn.addEventListener('click', () => this.applyToRack());
    footer.append(flowerBtn, applyBtn);

    body.append(nameWrap, meter, track, this.frameEl, toolRow, clothRow, footer);
    this.drawer.append(head, body);
    opts.parent.append(this.backdrop, this.drawer);

    // Seed one refined starter blossom
    this.paths.push(this.buildFlowerPath(0.5, 0.5, 0.24, 0, 0));
    this.renderCanvas();
  }

  public open(): void {
    this.isOpen = true;
    this.backdrop.dataset.open = 'true';
    this.drawer.dataset.open = 'true';
  }

  public close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.backdrop.dataset.open = 'false';
    this.drawer.dataset.open = 'false';
    this.opts.onClose?.();
  }

  public get openState(): boolean {
    return this.isOpen;
  }

  public getEncoded(): string {
    return this.paths.join('.');
  }

  public destroy(): void {
    this.backdrop.remove();
    this.drawer.remove();
  }

  private makeIconBtn(name: 'arrow-counter-clockwise' | 'trash' | 'x', label: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fleur-icon-btn';
    b.setAttribute('aria-label', label);
    b.innerHTML = iconSvg(name, 17);
    b.addEventListener('click', onClick);
    return b;
  }

  private syncCharCount(): void {
    this.charCountEl.textContent = `${this.nameInput.value.length}/12`;
  }

  private countPoints(): number {
    return this.paths.reduce((acc, row) => acc + Math.floor(Math.max(0, row.length - 2) / 4), 0);
  }

  private hexByte(n: number): string {
    return Math.max(0, Math.min(255, Math.round(n * 255))).toString(16).padStart(2, '0');
  }

  private buildFlowerPath(cx: number, cy: number, radius: number, t: number, w: number): string {
    let s = `${t}${w}`;
    for (let i = 0; i <= 72; i += 1) {
      const a = (i * 2 * Math.PI) / 72;
      const r = radius * (0.68 + 0.34 * Math.cos(a * 5));
      s += this.hexByte(cx + r * Math.sin(a)) + this.hexByte(cy - r * Math.cos(a));
    }
    return s;
  }

  private addFlowerStamp(): void {
    const cx = 0.28 + Math.random() * 0.44;
    const cy = 0.28 + Math.random() * 0.44;
    const p = this.buildFlowerPath(cx, cy, 0.16, this.tone, 0);
    if (this.countPoints() + Math.floor((p.length - 2) / 4) > MAX_POINTS || this.getEncoded().length + p.length > SILENT_MAX_CHARS) {
      return;
    }
    this.paths.push(p);
    this.opts.onPrintPressSound?.();
    this.renderCanvas();
  }

  private applyToRack(): void {
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = 512;
    exportCanvas.height = 512;
    const ectx = exportCanvas.getContext('2d');
    if (ectx) {
      ectx.fillStyle = this.clothHex;
      ectx.fillRect(0, 0, 512, 512);
      ectx.drawImage(this.canvas, 0, 0);
    }
    this.opts.onPrintPressSound?.();
    this.opts.onApply(this.getEncoded(), this.nameInput.value.trim() || '春山', exportCanvas);
    this.close();
  }

  private appendPoint(ev: PointerEvent): void {
    if (this.countPoints() >= MAX_POINTS || this.getEncoded().length >= SILENT_MAX_CHARS) return;
    const rect = this.canvas.getBoundingClientRect();
    const pair = this.hexByte((ev.clientX - rect.left) / rect.width) + this.hexByte((ev.clientY - rect.top) / rect.height);
    const idx = this.paths.length - 1;
    if (idx < 0 || this.paths[idx].endsWith(pair)) return;
    this.paths[idx] += pair;
    this.renderCanvas();
  }

  private bindCanvasPointers(): void {
    this.canvas.addEventListener('pointerdown', (ev: PointerEvent) => {
      if (this.activePointerId !== null) return;
      if (this.countPoints() >= MAX_POINTS || this.getEncoded().length >= SILENT_MAX_CHARS) return;
      this.activePointerId = ev.pointerId;
      this.canvas.setPointerCapture(ev.pointerId);
      this.paths.push(`${this.tone}${this.weight}`);
      this.appendPoint(ev);
    });
    this.canvas.addEventListener('pointermove', (ev: PointerEvent) => {
      if (ev.pointerId === this.activePointerId) this.appendPoint(ev);
    });
    const end = (ev: PointerEvent): void => {
      if (ev.pointerId === this.activePointerId) this.activePointerId = null;
    };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
    this.canvas.addEventListener('lostpointercapture', end);
  }

  private renderCanvas(): void {
    const size = this.canvas.width;
    this.frameEl.style.backgroundColor = this.clothHex;
    this.ctx.clearRect(0, 0, size, size);
    this.ctx.save();
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    for (const row of this.paths) {
      if (row.length < 6) continue;
      this.ctx.strokeStyle = YARN_INKS[Number(row[0])] ?? YARN_INKS[0];
      this.ctx.lineWidth = (NIB_WIDTHS[Number(row[1])] ?? NIB_WIDTHS[1]) * size;
      this.ctx.beginPath();
      for (let i = 2; i < row.length; i += 4) {
        const x = (parseInt(row.slice(i, i + 2), 16) * size) / 255;
        const y = (parseInt(row.slice(i + 2, i + 4), 16) * size) / 255;
        if (i === 2) {
          this.ctx.moveTo(x, y);
          this.ctx.lineTo(x + 0.01, y);
        } else {
          this.ctx.lineTo(x, y);
        }
      }
      this.ctx.stroke();
    }
    this.ctx.restore();

    const pts = this.countPoints();
    const warn = pts >= 540;
    this.pointCountEl.textContent = `${String(pts).padStart(3, '0')} / ${MAX_POINTS}`;
    this.pointCountEl.classList.toggle('warn', warn);
    this.fillEl.style.transform = `scaleX(${Math.min(1, pts / MAX_POINTS)})`;
    this.fillEl.style.backgroundColor = warn ? 'var(--fleur-crimson)' : 'var(--fleur-brass)';
  }
}
