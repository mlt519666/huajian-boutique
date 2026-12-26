import { escapeHtml, formatYuan } from './hud';
import { iconSvg, waxSealSvg } from './icons';

export interface DialoguePayload {
  speaker: string;
  text: string;
  durationMs?: number;
}

export interface PostcardPayload {
  title: string;
  body: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  onPrimary?: () => void;
  onSecondary?: () => void;
}

export interface DailyReceiptSummary {
  day: number;
  salesCount: number;
  revenue: number;
  breathingBonus: number;
  cost: number;
  wage: number;
  rent: number;
  /** Verified Known-Totals net value; will be cross-checked against component sum. */
  net: number;
}

const MAX_DIALOGUE_CHARS = 28;
const MAX_POSTCARD_CHARS = 90;

/**
 * Contract 04 narrative & receipt cards:
 * - Tailless warm-paper micro-dialogue strip (<= 28 chars, 4.2s auto-fade)
 * - Wax-seal postcard (<= 90 chars, minimal SVG #9c302d F roundel)
 * - Known-Totals daily receipt (zero count-up animation, tabular-nums)
 */
export class NarrativeCards {
  private readonly dialogueEl: HTMLDivElement;
  private readonly backdropEl: HTMLDivElement;
  private readonly modalEl: HTMLElement;
  private dialogueTimer: number | null = null;
  private primaryHandler: (() => void) | undefined;
  private secondaryHandler: (() => void) | undefined;

  constructor(parent: HTMLElement) {
    this.dialogueEl = document.createElement('div');
    this.dialogueEl.className = 'fleur-dialogue fleur-cjk';
    this.dialogueEl.dataset.open = 'false';
    this.dialogueEl.setAttribute('role', 'status');
    this.dialogueEl.addEventListener('click', () => this.hideDialogue());

    this.backdropEl = document.createElement('div');
    this.backdropEl.className = 'fleur-backdrop';
    this.backdropEl.dataset.open = 'false';
    this.backdropEl.addEventListener('click', () => this.closeModal());

    this.modalEl = document.createElement('section');
    this.modalEl.className = 'fleur-modal-card fleur-cjk';
    this.modalEl.dataset.open = 'false';
    this.modalEl.setAttribute('role', 'dialog');
    this.modalEl.setAttribute('aria-modal', 'true');

    parent.append(this.dialogueEl, this.backdropEl, this.modalEl);
  }

  public showDialogue(payload: DialoguePayload): void {
    const trimmed = Array.from(payload.text).slice(0, MAX_DIALOGUE_CHARS).join('');
    this.dialogueEl.innerHTML = `<b>${escapeHtml(payload.speaker)}</b><span>${escapeHtml(trimmed)}</span>`;
    this.dialogueEl.dataset.open = 'true';
    if (this.dialogueTimer !== null) window.clearTimeout(this.dialogueTimer);
    this.dialogueTimer = window.setTimeout(() => this.hideDialogue(), payload.durationMs ?? 4200);
  }

  public hideDialogue(): void {
    if (this.dialogueTimer !== null) {
      window.clearTimeout(this.dialogueTimer);
      this.dialogueTimer = null;
    }
    this.dialogueEl.dataset.open = 'false';
  }

  public showPostcard(payload: PostcardPayload): void {
    const body = Array.from(payload.body).slice(0, MAX_POSTCARD_CHARS).join('');
    this.primaryHandler = payload.onPrimary;
    this.secondaryHandler = payload.onSecondary;

    const secBtn = payload.secondaryLabel
      ? `<button type="button" class="fleur-btn-paper" data-modal-secondary>${escapeHtml(payload.secondaryLabel)}</button>`
      : '';

    this.modalEl.innerHTML =
      `${waxSealSvg(34)}` +
      `<h3>${escapeHtml(payload.title)}</h3>` +
      `<p>${escapeHtml(body)}</p>` +
      `<div class="fleur-modal-actions">${secBtn}` +
      `<button type="button" class="fleur-btn-emerald" data-modal-primary>${iconSvg('check', 16)}<span>${escapeHtml(payload.primaryLabel ?? '收下')}</span></button>` +
      `</div>`;
    this.bindModalButtons();
    this.openModal();
  }

  public showReceipt(summary: DailyReceiptSummary, onNextDay?: () => void): void {
    const computedNet = summary.revenue + summary.breathingBonus - summary.cost - summary.wage - summary.rent;
    const netValue = Math.abs(computedNet - summary.net) < 0.001 ? summary.net : computedNet;
    this.primaryHandler = onNextDay;
    this.secondaryHandler = undefined;

    this.modalEl.innerHTML =
      `${waxSealSvg(34)}` +
      `<h3>第 ${summary.day} 天 · 日结小票</h3>` +
      `<div class="fleur-ledger-row"><span>成交笔数</span><b class="fleur-tabular">${summary.salesCount}</b></div>` +
      `<div class="fleur-ledger-row"><span>营业收入</span><b class="fleur-tabular">${formatYuan(summary.revenue)}</b></div>` +
      `<div class="fleur-ledger-row"><span>陈列呼吸度溢价</span><b class="fleur-tabular">+${formatYuan(summary.breathingBonus)}</b></div>` +
      `<div class="fleur-ledger-row"><span>售出成本</span><b class="fleur-tabular">-${formatYuan(summary.cost)}</b></div>` +
      `<div class="fleur-ledger-row"><span>员工薪资</span><b class="fleur-tabular">-${formatYuan(summary.wage)}</b></div>` +
      `<div class="fleur-ledger-row"><span>1F 日租</span><b class="fleur-tabular">-${formatYuan(summary.rent)}</b></div>` +
      `<hr class="fleur-receipt-rule">` +
      `<div class="fleur-ledger-row total"><span>本日净利</span><b class="fleur-tabular">${formatYuan(netValue)}</b></div>` +
      `<div class="fleur-modal-actions">` +
      `<button type="button" class="fleur-btn-emerald" data-modal-primary>${iconSvg('check', 16)}<span>${onNextDay ? `第 ${summary.day + 1} 天开门` : '收好小票'}</span></button>` +
      `</div>`;
    this.bindModalButtons();
    this.openModal();
  }

  public closeModal(): void {
    this.backdropEl.dataset.open = 'false';
    this.modalEl.dataset.open = 'false';
  }

  public destroy(): void {
    this.hideDialogue();
    this.dialogueEl.remove();
    this.backdropEl.remove();
    this.modalEl.remove();
  }

  private openModal(): void {
    this.hideDialogue();
    this.backdropEl.dataset.open = 'true';
    this.modalEl.dataset.open = 'true';
  }

  private bindModalButtons(): void {
    this.modalEl.querySelector('[data-modal-primary]')?.addEventListener('click', () => {
      const fn = this.primaryHandler;
      this.closeModal();
      fn?.();
    });
    this.modalEl.querySelector('[data-modal-secondary]')?.addEventListener('click', () => {
      const fn = this.secondaryHandler;
      this.closeModal();
      fn?.();
    });
  }
}
