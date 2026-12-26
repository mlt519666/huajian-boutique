/**
 * FLEUR 1F · Procedural Web Audio Foley Engine (`apps/fleur-1f/src/audio/foleyEngine.ts`)
 * Contract 04 §6 & studio/research/09-audio-foley.md:
 * - Zero AudioContext / fetch / decodeAudioData at import or construction (0 KB first-screen block).
 * - First-gesture lazy unlock with iOS Safari 16.4+/18+ `navigator.audioSession.type = 'playback'`.
 * - Pure Web Audio synthesis: parquet/rug/sprint footsteps, fabric, paper, brass chime, waxSeal, uiToggle, ambient.
 */

export const AUDIO_MUTED_STORAGE_KEY = 'fleur.vs1f.audio.muted';

export type FoleyEventName = 'footstep' | 'fabric' | 'paper' | 'chime' | 'waxSeal' | 'uiToggle';
export type FootstepSurface = 'parquet' | 'rug';
export type FabricKind = 'silk' | 'wool' | 'cotton';

export interface FootstepOptions { surface?: FootstepSurface; sprint?: boolean; intensity?: number; pan?: number; distance?: number; }
export interface FabricOptions { kind?: FabricKind; intensity?: number; pan?: number; }
export interface FoleyToneOptions { intensity?: number; pan?: number; active?: boolean; }
export interface FoleyDebugSnapshot {
  unlocked: boolean; muted: boolean; loadedBytes: 0; eventCount: number; lastEvent: string | null;
  ctxState: AudioContextState | 'uninitialized'; activeVoices: number;
}
export type FoleyMuteListener = (muted: boolean) => void;
type WindowWithAudio = Window & { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext; __fleurAudioDebug?: FoleyDebugSnapshot; };
type NavigatorWithSession = Navigator & { audioSession?: { type: string } };

const MAX_VOICES = 12;
const MAX_DIST_M = 8;
const AMBIENT_GAIN = 0.024;
const MASTER_GAIN = 0.78;
const GESTURES = ['pointerdown', 'touchstart', 'keydown'] as const;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const rnd = (lo: number, hi: number): number => lo + Math.random() * (hi - lo);

function readMute(): boolean {
  if (typeof window === 'undefined') return false;
  try { return window.localStorage.getItem(AUDIO_MUTED_STORAGE_KEY) === '1'; } catch { return false; }
}
function writeMute(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem(AUDIO_MUTED_STORAGE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
}

function makeNoiseBuffer(ctx: AudioContext, sec: number, kind: 'pink' | 'brown' | 'white'): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * sec));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'white') d[i] = w;
    else if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.1; }
    else {
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    }
  }
  return buf;
}

function makeRoomIR(ctx: AudioContext, sec = 0.34): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * sec));
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      lp = lp * 0.62 + (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * 0.38;
      d[i] = lp * 0.55;
    }
  }
  return buf;
}

function envAD(ctx: AudioContext, start: number, peak: number, attack: number, end: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(peak, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + end);
  return g;
}

function triggerTone(
  ctx: AudioContext, dest: AudioNode, type: OscillatorType, start: number,
  hzStart: number, hzEnd: number, peak: number, attack: number, dur: number,
): void {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(hzStart, start);
  if (hzEnd !== hzStart) osc.frequency.exponentialRampToValueAtTime(hzEnd, start + dur * 0.82);
  osc.connect(envAD(ctx, start, peak, attack, dur)).connect(dest);
  osc.start(start);
  osc.stop(start + dur + 0.03);
}

export class FoleyEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientSrc: AudioBufferSourceNode | null = null;
  private ambientLfo: OscillatorNode | null = null;
  private buffers: { pink: AudioBuffer; brown: AudioBuffer; white: AudioBuffer } | null = null;

  private unlocked = false;
  private muted: boolean;
  private disposed = false;
  private eventCount = 0;
  private lastEvent: string | null = null;
  private activeVoices = 0;
  private listeners = new Set<FoleyMuteListener>();
  private lastAt = new Map<string, number>();

  private readonly onGesture = (): void => { this.unlock(); };
  private readonly onVisibility = (): void => {
    if (typeof document === 'undefined' || !this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    this.ambientGain.gain.cancelScheduledValues(now);
    if (document.hidden || this.muted) this.ambientGain.gain.setTargetAtTime(0, now, 0.25);
    else if (this.unlocked) {
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
      this.ambientGain.gain.setTargetAtTime(AMBIENT_GAIN, now, 0.65);
    }
  };

  constructor(options?: { autoBind?: boolean }) {
    this.muted = readMute();
    this.syncDebug();
    if (typeof window !== 'undefined' && options?.autoBind !== false) {
      for (const e of GESTURES) window.addEventListener(e, this.onGesture, { passive: true });
      if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVisibility);
    }
  }

  public isUnlocked(): boolean { return this.unlocked; }
  public isMuted(): boolean { return this.muted; }
  public getDebugSnapshot(): FoleyDebugSnapshot {
    return { unlocked: this.unlocked, muted: this.muted, loadedBytes: 0, eventCount: this.eventCount, lastEvent: this.lastEvent, ctxState: this.ctx ? this.ctx.state : 'uninitialized', activeVoices: this.activeVoices };
  }
  public subscribe(listener: FoleyMuteListener): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  public setMuted(next: boolean): void {
    if (this.muted === next) return;
    this.muted = next;
    writeMute(next);
    if (this.ctx && this.masterGain && this.ambientGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(next ? 0 : MASTER_GAIN, now, 0.04);
      this.ambientGain.gain.cancelScheduledValues(now);
      this.ambientGain.gain.setTargetAtTime(next ? 0 : AMBIENT_GAIN, now, next ? 0.12 : 0.7);
    }
    this.syncDebug();
    for (const cb of this.listeners) cb(this.muted);
  }

  public toggleMute(): boolean {
    const next = !this.muted;
    this.setMuted(next);
    if (!next) { this.unlock(); this.playUiToggle({ active: true }); }
    return next;
  }

  public unlock(): boolean {
    if (this.disposed || typeof window === 'undefined') return false;
    const nav = window.navigator as NavigatorWithSession;
    if (nav.audioSession) { try { nav.audioSession.type = 'playback'; } catch { /* unsupported */ } }
    let ctx = this.ctx;
    if (!ctx) {
      const win = window as WindowWithAudio;
      const Ctor = win.AudioContext ?? win.webkitAudioContext;
      if (!Ctor) return false;
      ctx = new Ctor({ latencyHint: 'interactive' });
      ctx.onstatechange = () => this.syncDebug();
      this.ctx = ctx; this.setupGraph(ctx);
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    if (!this.unlocked) { this.unlocked = true; this.warmUp(ctx); this.startAmbient(ctx); this.detachGestures(); }
    this.syncDebug();
    return true;
  }

  public play(event: FoleyEventName, opts?: FootstepOptions & FabricOptions & FoleyToneOptions): void {
    switch (event) {
      case 'footstep': this.playFootstep(opts); break;
      case 'fabric': this.playFabric(opts); break;
      case 'paper': this.playPaper(opts); break;
      case 'chime': this.playChime(opts); break;
      case 'waxSeal': this.playWaxSeal(opts); break;
      case 'uiToggle': this.playUiToggle(opts); break;
    }
  }

  public playFootstep(opts: FootstepOptions = {}): void {
    const surface: FootstepSurface = opts.surface ?? 'parquet';
    const sprint = Boolean(opts.sprint);
    const dist = opts.distance ?? 0;
    if (dist > MAX_DIST_M || !this.canPlay(`step:${surface}`, sprint ? 70 : 95)) return;
    const ctx = this.ctx; if (!ctx) return;
    const now = ctx.currentTime;
    const dScale = dist > 0 ? clamp(1 - dist / MAX_DIST_M, 0.08, 1) : 1;
    const amp = clamp((opts.intensity ?? 1) * (sprint ? 1.28 : 0.92) * dScale, 0.05, 1.35);
    const j = rnd(0.95, 1.05), out = this.route(ctx, opts.pan ?? 0, 0.14);

    if (surface === 'parquet') {
      triggerTone(ctx, out, 'triangle', now, (sprint ? 198 : 172) * j, 64 * j, 0.18 * amp, 0.004, 0.095);
      this.burst(ctx, out, 'pink', 'bandpass', (sprint ? 1050 : 760) * rnd(0.88, 1.12), 0, 1.6, 0.11 * amp, 0.003, sprint ? 0.055 : 0.07);
      this.trackVoice(0.13);
    } else {
      this.burst(ctx, out, 'pink', 'bandpass', (sprint ? 290 : 225) * rnd(0.86, 1.14), 0, 0.85, (sprint ? 0.19 : 0.14) * amp, 0.012, sprint ? 0.12 : 0.155);
      this.trackVoice(0.18);
    }
    this.record(`footstep:${surface}${sprint ? ':sprint' : ''}`);
  }

  public playFabric(opts: FabricOptions = {}): void {
    const kind: FabricKind = opts.kind ?? 'cotton';
    if (!this.canPlay('fabric', 110)) return;
    const ctx = this.ctx; if (!ctx) return;
    const amp = clamp(opts.intensity ?? 1, 0.1, 1.2);
    const sHz = kind === 'silk' ? 3200 : kind === 'wool' ? 520 : 1250;
    const eHz = kind === 'silk' ? 2100 : kind === 'wool' ? 340 : 880;
    const dur = kind === 'wool' ? 0.28 : kind === 'silk' ? 0.21 : 0.22;
    this.burst(ctx, this.route(ctx, opts.pan ?? 0, 0.16), kind === 'wool' ? 'brown' : 'pink', 'bandpass',
      sHz * rnd(0.9, 1.1), eHz * rnd(0.9, 1.1), kind === 'silk' ? 1.15 : 0.9, (kind === 'silk' ? 0.085 : 0.115) * amp, 0.038, dur);
    this.trackVoice(dur + 0.04);
    this.record(`fabric:${kind}`);
  }

  public playPaper(opts: FoleyToneOptions = {}): void {
    if (!this.canPlay('paper', 85)) return;
    const ctx = this.ctx; if (!ctx) return;
    const now = ctx.currentTime, amp = clamp(opts.intensity ?? 1, 0.1, 1.2);
    const out = this.route(ctx, opts.pan ?? 0, 0.12);
    const hpf = ctx.createBiquadFilter(); hpf.type = 'highpass'; hpf.frequency.value = 1150; hpf.connect(out);
    const src = this.noise(ctx, 'white'), bpf = ctx.createBiquadFilter(), g = ctx.createGain();
    bpf.type = 'bandpass'; bpf.Q.value = 1.1;
    bpf.frequency.setValueAtTime(2200 * rnd(0.92, 1.08), now);
    bpf.frequency.exponentialRampToValueAtTime(1450 * rnd(0.9, 1.1), now + 0.16);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075 * amp, now + 0.016);
    g.gain.linearRampToValueAtTime(0.035 * amp, now + 0.065);
    g.gain.linearRampToValueAtTime(0.068 * amp, now + 0.095);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
    src.connect(bpf).connect(g).connect(hpf);
    src.start(now, rnd(0, 0.5), 0.23);
    this.trackVoice(0.24);
    this.record('paper');
  }

  public playChime(opts: FoleyToneOptions = {}): void {
    if (!this.canPlay('chime', 240)) return;
    const ctx = this.ctx; if (!ctx) return;
    const now = ctx.currentTime, amp = clamp(opts.intensity ?? 1, 0.1, 1.1);
    const lpf = ctx.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = 2300;
    lpf.connect(this.route(ctx, opts.pan ?? 0, 0.28));
    // Warm brushed-brass register harmonic chord (no arcade coin ping).
    const parts: ReadonlyArray<readonly [number, number, number]> = [[587.33, 0.065, 0.95], [880.0, 0.032, 0.68], [1174.66, 0.014, 0.42]];
    parts.forEach(([hz, peak, dur], i) => {
      const f = hz * rnd(0.996, 1.004);
      triggerTone(ctx, lpf, i === 0 ? 'sine' : 'triangle', now + i * 0.045, f, f, peak * amp, 0.008, dur);
    });
    this.trackVoice(1.05);
    this.record('chime');
  }

  public playWaxSeal(opts: FoleyToneOptions = {}): void {
    if (!this.canPlay('waxSeal', 180)) return;
    const ctx = this.ctx; if (!ctx) return;
    const amp = clamp(opts.intensity ?? 1, 0.1, 1.2), out = this.route(ctx, opts.pan ?? 0, 0.16);
    triggerTone(ctx, out, 'sine', ctx.currentTime, 118 * rnd(0.96, 1.04), 52, 0.24 * amp, 0.005, 0.17);
    this.burst(ctx, out, 'pink', 'lowpass', 1600, 420, 0.7, 0.095 * amp, 0.012, 0.21);
    this.trackVoice(0.24);
    this.record('waxSeal');
  }

  public playUiToggle(opts: FoleyToneOptions = {}): void {
    if (!this.canPlay('uiToggle', 45)) return;
    const ctx = this.ctx; if (!ctx) return;
    const amp = clamp(opts.intensity ?? 1, 0.1, 1.1);
    const hz = (opts.active === false ? 880 : 1280) * rnd(0.94, 1.06);
    this.burst(ctx, this.route(ctx, 0, 0.06), 'white', 'bandpass', hz, 0, 1.9, 0.048 * amp, 0.0015, 0.022);
    this.trackVoice(0.035);
    this.record('uiToggle');
  }

  public dispose(): void {
    this.disposed = true;
    this.detachGestures();
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVisibility);
    try { this.ambientSrc?.stop(); } catch { /* noop */ }
    try { this.ambientLfo?.stop(); } catch { /* noop */ }
    this.ambientSrc = null; this.ambientLfo = null;
    if (this.ctx) { void this.ctx.close().catch(() => {}); this.ctx = null; }
    this.listeners.clear();
    this.syncDebug();
  }

  private setupGraph(ctx: AudioContext): void {
    const master = ctx.createGain(); master.gain.value = this.muted ? 0 : MASTER_GAIN;
    const hpf = ctx.createBiquadFilter(); hpf.type = 'highpass'; hpf.frequency.value = 40;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 16; comp.ratio.value = 3;
    comp.attack.value = 0.006; comp.release.value = 0.14;
    const dry = ctx.createGain(); dry.gain.value = 1;
    const wet = ctx.createGain(); wet.gain.value = 0.85;
    const conv = ctx.createConvolver(); conv.buffer = makeRoomIR(ctx);
    dry.connect(hpf); wet.connect(conv).connect(hpf);
    hpf.connect(comp).connect(master).connect(ctx.destination);
    this.masterGain = master; this.dryBus = dry; this.wetBus = wet;
    this.buffers = { pink: makeNoiseBuffer(ctx, 2.2, 'pink'), brown: makeNoiseBuffer(ctx, 3.0, 'brown'), white: makeNoiseBuffer(ctx, 1.0, 'white') };
  }

  private warmUp(ctx: AudioContext): void {
    try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(0); } catch { /* noop */ }
  }

  private startAmbient(ctx: AudioContext): void {
    if (!this.buffers || !this.dryBus || this.ambientSrc) return;
    const src = ctx.createBufferSource(); src.buffer = this.buffers.brown; src.loop = true;
    const lpf = ctx.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = 260;
    const lfo = ctx.createOscillator(), lfoGain = ctx.createGain();
    lfo.type = 'sine'; lfo.frequency.value = 0.07; lfoGain.gain.value = 55;
    lfo.connect(lfoGain).connect(lpf.frequency);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, ctx.currentTime);
    if (!this.muted && (typeof document === 'undefined' || !document.hidden)) {
      g.gain.setTargetAtTime(AMBIENT_GAIN, ctx.currentTime + 0.15, 0.85);
    }
    src.connect(lpf).connect(g).connect(this.dryBus);
    src.start(0); lfo.start(0);
    this.ambientSrc = src; this.ambientLfo = lfo; this.ambientGain = g;
  }

  private route(ctx: AudioContext, pan: number, wetSend: number): AudioNode {
    const input = ctx.createGain(), dry = this.dryBus ?? ctx.destination;
    const tail: AudioNode = typeof ctx.createStereoPanner === 'function' && pan !== 0
      ? (() => { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); input.connect(p); return p; })()
      : input;
    tail.connect(dry);
    if (this.wetBus && wetSend > 0) {
      const send = ctx.createGain(); send.gain.value = wetSend;
      tail.connect(send).connect(this.wetBus);
    }
    return input;
  }

  private noise(ctx: AudioContext, kind: 'pink' | 'brown' | 'white'): AudioBufferSourceNode {
    const src = ctx.createBufferSource(); src.buffer = this.buffers?.[kind] ?? makeNoiseBuffer(ctx, 0.6, kind); return src;
  }
  private burst(
    ctx: AudioContext, dest: AudioNode, kind: 'pink' | 'brown' | 'white', filterType: BiquadFilterType,
    hzStart: number, hzEnd: number, q: number, peak: number, attack: number, dur: number,
  ): void {
    const now = ctx.currentTime, src = this.noise(ctx, kind), f = ctx.createBiquadFilter();
    f.type = filterType; f.Q.value = q; f.frequency.setValueAtTime(hzStart, now);
    if (hzEnd > 0) f.frequency.exponentialRampToValueAtTime(hzEnd, now + dur);
    src.connect(f).connect(envAD(ctx, now, peak, attack, dur)).connect(dest);
    src.start(now, rnd(0, 0.5), dur + 0.03);
  }
  private canPlay(key: string, cooldownMs: number): boolean {
    if (this.disposed || this.muted || !this.unlocked || !this.ctx || this.activeVoices >= MAX_VOICES) return false;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (this.lastAt.get(key) ?? -Infinity) < cooldownMs) return false;
    this.lastAt.set(key, now); return true;
  }
  private trackVoice(sec: number): void {
    this.activeVoices += 1; this.syncDebug();
    setTimeout(() => { this.activeVoices = Math.max(0, this.activeVoices - 1); this.syncDebug(); }, Math.ceil(sec * 1000));
  }
  private record(name: string): void { this.eventCount += 1; this.lastEvent = name; this.syncDebug(); }
  private detachGestures(): void {
    if (typeof window !== 'undefined') for (const e of GESTURES) window.removeEventListener(e, this.onGesture);
  }
  private syncDebug(): void {
    if (typeof window !== 'undefined') (window as WindowWithAudio).__fleurAudioDebug = this.getDebugSnapshot();
  }
}

let shared: FoleyEngine | null = null;
export function getFoleyEngine(): FoleyEngine { return (shared ??= new FoleyEngine()); }
