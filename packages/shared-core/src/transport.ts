// packages/shared-core/src/transport.ts
// TransportAdapter v1.0, LocalTransport, 24B DataView Pose codec, and
// deterministic LoopbackJitterTransport (150ms RTT / ±60ms jitter / 3% drop / 5s disconnect / 20% duplicate opId).
import { computeSnapshotHash } from './balance.js';
import { applyEnvelope, createInitialState } from './decider.js';
import type { FleurPersistenceRepository } from './storage.js';
import type {
  Command,
  CommandEnvelope,
  DispatchResult,
  DomainEvent,
  GameState,
  ReliableRoomEvent,
  SignatureGarmentPacket,
  SyncConnectionState,
  SyncHealthSnapshot,
  VolatilePoseFrame,
} from './types.js';

export interface TransportAdapter<TState = GameState, TDomainEvent = DomainEvent> {
  readonly mode: 'local' | 'jitter_sim' | 'remote_ws' | 'remote_wt';
  dispatch(envelope: CommandEnvelope<Command>): Promise<DispatchResult<TDomainEvent>>;
  subscribe(listener: (stateVersion: number, events: readonly TDomainEvent[]) => void): () => void;
  getReadOnlyState(): Readonly<TState>;
  flushOutbox(): Promise<{ acked: number; duplicates: number; remaining: number }>;
  joinRoom(roomId: string, floorId: string, sessionToken?: string): Promise<{ ok: boolean; resumeSeq: number }>;
  leaveRoom(): Promise<void>;
  sendVolatilePose(frame: VolatilePoseFrame): void;
  onVolatilePose(listener: (frame: VolatilePoseFrame) => void): () => void;
  sendReliableRoomEvent<T>(event: Omit<ReliableRoomEvent<T>, 'roomSeq' | 'serverTimeMs'>): Promise<{ ok: boolean; roomSeq: number }>;
  onReliableRoomEvent(listener: (event: ReliableRoomEvent) => void): () => void;
  requestResync(lastRoomSeq: number): Promise<void>;
  publishSignatureGarment(packet: SignatureGarmentPacket): Promise<{ ok: boolean; signatureId: string; etag: string }>;
  fetchStreetFeed(cursor?: string, limit?: number): Promise<{ items: SignatureGarmentPacket[]; nextCursor?: string }>;
  getSyncHealth(): SyncHealthSnapshot;
  onSyncHealthChange(listener: (health: SyncHealthSnapshot) => void): () => void;
  onAppVisibilityChange(visible: boolean): void;
  dispose(): void;
}

export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputJsonSchema: Record<string, unknown>;
  readonly readOnlyHint: boolean;
  readonly idempotentHint: boolean;
}

export interface McpBridgeInterface {
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, args: unknown, meta: { actorId: string; commandId: string }): Promise<{ isError: boolean; content: unknown }>;
}

/** Zero-dependency 24-byte DataView codec for L2 high-frequency 10-20 Hz pose frames. */
export function encodePoseFrame24B(frame: VolatilePoseFrame): ArrayBuffer {
  const buf = new ArrayBuffer(24);
  const view = new DataView(buf);
  view.setUint32(0, frame.roomSeq >>> 0, true);
  view.setUint32(4, frame.inputSeq >>> 0, true);
  view.setInt16(8, Math.max(-32768, Math.min(32767, Math.round(frame.posX * 100))), true);
  view.setInt16(10, Math.max(-32768, Math.min(32767, Math.round(frame.posZ * 100))), true);
  view.setInt16(12, Math.max(-32768, Math.min(32767, Math.round(frame.velX * 100))), true);
  view.setInt16(14, Math.max(-32768, Math.min(32767, Math.round(frame.velZ * 100))), true);
  const normYaw = ((frame.yawRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  view.setUint16(16, Math.round((normYaw / (Math.PI * 2)) * 65535), true);
  view.setUint16(18, Math.max(0, Math.min(65535, Math.round(frame.moveSpeed * 1000))), true);
  view.setUint8(20, frame.animCode & 0x03);
  view.setUint8(21, frame.inertializeSeq & 0xff);
  view.setUint16(22, Math.round(frame.serverTimeMs) & 0xffff, true);
  return buf;
}

export function decodePoseFrame24B(buf: ArrayBuffer, peerId: string, floorId: string, baseTimeMs = 0): VolatilePoseFrame {
  const view = new DataView(buf);
  const roomSeq = view.getUint32(0, true);
  const inputSeq = view.getUint32(4, true);
  const posX = view.getInt16(8, true) / 100;
  const posZ = view.getInt16(10, true) / 100;
  const velX = view.getInt16(12, true) / 100;
  const velZ = view.getInt16(14, true) / 100;
  const yawRad = (view.getUint16(16, true) / 65535) * Math.PI * 2;
  const moveSpeed = view.getUint16(18, true) / 1000;
  const animCode = (view.getUint8(20) & 0x03) as 0 | 1 | 2 | 3;
  const inertializeSeq = view.getUint8(21);
  const tLow = view.getUint16(22, true);
  const serverTimeMs = baseTimeMs > 0 ? Math.floor(baseTimeMs / 65536) * 65536 + tLow : tLow;
  return { peerId, roomSeq, inputSeq, serverTimeMs, floorId, posX, posZ, velX, velZ, yawRad, moveSpeed, animCode, inertializeSeq };
}

export class LocalTransport implements TransportAdapter {
  readonly mode = 'local' as const;
  private state: GameState;
  private readonly listeners = new Set<(v: number, e: readonly DomainEvent[]) => void>();
  private readonly poseListeners = new Set<(f: VolatilePoseFrame) => void>();
  private readonly roomListeners = new Set<(e: ReliableRoomEvent) => void>();
  private readonly healthListeners = new Set<(h: SyncHealthSnapshot) => void>();
  private readonly streetItems: SignatureGarmentPacket[] = [];
  private roomSeq = 0;

  constructor(initialState?: GameState, private readonly repo?: FleurPersistenceRepository) {
    this.state = initialState ?? createInitialState();
  }

  async dispatch(envelope: CommandEnvelope<Command>): Promise<DispatchResult<DomainEvent>> {
    const { nextState, result } = applyEnvelope(this.state, envelope);
    if (result.ok && result.events.length > 0) {
      this.state = nextState;
      if (this.repo) {
        await this.repo.commitResult({
          state: nextState,
          opId: envelope.opId || envelope.commandId,
          events: result.events,
          tsMs: envelope.clientTimeMs,
        });
      }
      for (const l of this.listeners) l(nextState.version, result.events);
    }
    return result;
  }

  subscribe(listener: (v: number, e: readonly DomainEvent[]) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getReadOnlyState(): Readonly<GameState> { return this.state; }
  async flushOutbox() { return { acked: 0, duplicates: 0, remaining: 0 }; }
  async joinRoom(_roomId: string, _floorId: string) { return { ok: true, resumeSeq: this.roomSeq }; }
  async leaveRoom() {}
  sendVolatilePose(frame: VolatilePoseFrame): void { for (const l of this.poseListeners) l(frame); }
  onVolatilePose(listener: (f: VolatilePoseFrame) => void): () => void { this.poseListeners.add(listener); return () => this.poseListeners.delete(listener); }
  async sendReliableRoomEvent<T>(event: Omit<ReliableRoomEvent<T>, 'roomSeq' | 'serverTimeMs'>) {
    const full: ReliableRoomEvent<T> = { ...event, roomSeq: ++this.roomSeq, serverTimeMs: Date.now() };
    for (const l of this.roomListeners) l(full);
    return { ok: true, roomSeq: full.roomSeq };
  }
  onReliableRoomEvent(listener: (e: ReliableRoomEvent) => void): () => void { this.roomListeners.add(listener); return () => this.roomListeners.delete(listener); }
  async requestResync() {}
  async publishSignatureGarment(packet: SignatureGarmentPacket) {
    const etag = `"${packet.signatureId}"`;
    this.streetItems.unshift({ ...packet, etag });
    return { ok: true, signatureId: packet.signatureId, etag };
  }
  async fetchStreetFeed(cursor?: string, limit = 20) {
    const start = cursor ? Number(cursor) : 0;
    const items = this.streetItems.slice(start, start + limit);
    return { items, nextCursor: start + limit < this.streetItems.length ? String(start + limit) : undefined };
  }
  getSyncHealth(): SyncHealthSnapshot {
    return { state: 'local_only', rttMs: 0, jitterMs: 0, pendingOutboxCount: 0, reconnectAttempt: 0, lastServerSeq: this.roomSeq };
  }
  onSyncHealthChange(listener: (h: SyncHealthSnapshot) => void): () => void { this.healthListeners.add(listener); return () => this.healthListeners.delete(listener); }
  onAppVisibilityChange(_visible: boolean) {}
  dispose() { this.listeners.clear(); this.poseListeners.clear(); this.roomListeners.clear(); this.healthListeners.clear(); }
}

/** Deterministic mulberry32 PRNG for reproducible CI jitter simulation */
function createPrng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export interface JitterSimOptions {
  readonly seed?: number;
  readonly rttMs?: number;          // default 150ms
  readonly jitterMs?: number;       // default ±60ms
  readonly dropRate?: number;       // default 0.03 (3%)
  readonly duplicateOpRate?: number;// default 0.20 (20%)
  readonly disconnectStartMs?: number;
  readonly disconnectDurationMs?: number; // default 5000ms
  readonly fastVirtualClock?: boolean;    // default true in unit tests (no 5s real sleep)
}

export class LoopbackJitterTransport implements TransportAdapter {
  readonly mode = 'jitter_sim' as const;
  private readonly rng: () => number;
  private readonly opts: Required<JitterSimOptions>;
  private localState: GameState;
  private serverState: GameState;
  private readonly outbox: CommandEnvelope<Command>[] = [];
  private readonly roomLog: ReliableRoomEvent[] = [];
  private readonly streetItems: SignatureGarmentPacket[] = [];
  private readonly listeners = new Set<(v: number, e: readonly DomainEvent[]) => void>();
  private readonly poseListeners = new Set<(f: VolatilePoseFrame) => void>();
  private readonly roomListeners = new Set<(e: ReliableRoomEvent) => void>();
  private readonly healthListeners = new Set<(h: SyncHealthSnapshot) => void>();
  private syncState: SyncConnectionState = 'connected';
  private simClockMs = 0;
  private roomSeq = 0;
  private droppedPoses = 0;
  private duplicatedDeliveries = 0;

  constructor(initialState?: GameState, options: JitterSimOptions = {}) {
    const base = initialState ?? createInitialState();
    this.localState = base;
    this.serverState = base;
    this.opts = {
      seed: options.seed ?? 42,
      rttMs: options.rttMs ?? 150,
      jitterMs: options.jitterMs ?? 60,
      dropRate: options.dropRate ?? 0.03,
      duplicateOpRate: options.duplicateOpRate ?? 0.2,
      disconnectStartMs: options.disconnectStartMs ?? -1,
      disconnectDurationMs: options.disconnectDurationMs ?? 5000,
      fastVirtualClock: options.fastVirtualClock ?? true,
    };
    this.rng = createPrng(this.opts.seed);
  }

  getStats() {
    return {
      droppedPoses: this.droppedPoses,
      duplicatedDeliveries: this.duplicatedDeliveries,
      pendingOutbox: this.outbox.length,
      localHash: computeSnapshotHash(this.localState),
      serverHash: computeSnapshotHash(this.serverState),
    };
  }

  advanceVirtualClock(ms: number): void {
    this.simClockMs += ms;
    const inDrop = this.isDisconnected();
    this.setSyncState(inDrop ? 'offline_queued' : 'connected');
  }

  private isDisconnected(): boolean {
    if (this.opts.disconnectStartMs < 0) return false;
    return this.simClockMs >= this.opts.disconnectStartMs && this.simClockMs < this.opts.disconnectStartMs + this.opts.disconnectDurationMs;
  }

  private setSyncState(next: SyncConnectionState): void {
    if (this.syncState === next) return;
    this.syncState = next;
    const h = this.getSyncHealth();
    for (const l of this.healthListeners) l(h);
  }

  async dispatch(envelope: CommandEnvelope<Command>): Promise<DispatchResult<DomainEvent>> {
    // L1 Local-First 0ms instant commit
    const localOut = applyEnvelope(this.localState, envelope);
    if (!localOut.result.ok) return localOut.result;
    this.localState = localOut.nextState;
    for (const l of this.listeners) l(this.localState.version, localOut.result.events);

    this.outbox.push(envelope);
    if (this.isDisconnected()) {
      this.setSyncState('offline_queued');
      return localOut.result;
    }

    const flush = await this.flushOutbox();
    return {
      ...localOut.result,
      syncStatus: flush.duplicates > 0 ? 'duplicate_ack' : 'acked',
    };
  }

  async flushOutbox(): Promise<{ acked: number; duplicates: number; remaining: number }> {
    if (this.isDisconnected()) return { acked: 0, duplicates: 0, remaining: this.outbox.length };
    this.setSyncState('connected');
    let acked = 0;
    let duplicates = 0;
    while (this.outbox.length > 0) {
      const env = this.outbox.shift()!;
      const delay = Math.max(0, Math.round(this.opts.rttMs / 2 + (this.rng() * 2 - 1) * this.opts.jitterMs));
      if (!this.opts.fastVirtualClock && delay > 0) {
        await new Promise((r) => setTimeout(r, delay));
      }
      const first = applyEnvelope(this.serverState, env);
      this.serverState = first.nextState;
      if (first.result.ok && first.result.syncStatus === 'duplicate_ack') duplicates++;
      else acked++;

      // Deliberately replay duplicate opId to stress-test idempotency
      if (this.rng() < this.opts.duplicateOpRate) {
        this.duplicatedDeliveries++;
        const replay = applyEnvelope(this.serverState, env);
        this.serverState = replay.nextState;
        if (replay.result.ok && replay.result.syncStatus === 'duplicate_ack') duplicates++;
      }
    }
    return { acked, duplicates, remaining: this.outbox.length };
  }

  subscribe(listener: (v: number, e: readonly DomainEvent[]) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getReadOnlyState(): Readonly<GameState> { return this.localState; }
  getServerState(): Readonly<GameState> { return this.serverState; }
  async joinRoom(_roomId: string, _floorId: string) { return { ok: true, resumeSeq: this.roomSeq }; }
  async leaveRoom() {}

  sendVolatilePose(frame: VolatilePoseFrame): void {
    if (this.isDisconnected() || this.rng() < this.opts.dropRate) {
      this.droppedPoses++;
      return;
    }
    const jitter = Math.round((this.rng() * 2 - 1) * this.opts.jitterMs);
    const encoded = encodePoseFrame24B(frame);
    const decoded = decodePoseFrame24B(encoded, frame.peerId, frame.floorId, frame.serverTimeMs + jitter);
    for (const l of this.poseListeners) l(decoded);
  }

  onVolatilePose(listener: (f: VolatilePoseFrame) => void): () => void { this.poseListeners.add(listener); return () => this.poseListeners.delete(listener); }

  async sendReliableRoomEvent<T>(event: Omit<ReliableRoomEvent<T>, 'roomSeq' | 'serverTimeMs'>) {
    const full: ReliableRoomEvent<T> = { ...event, roomSeq: ++this.roomSeq, serverTimeMs: this.simClockMs };
    this.roomLog.push(full);
    if (!this.isDisconnected()) {
      for (const l of this.roomListeners) l(full);
    }
    return { ok: true, roomSeq: full.roomSeq };
  }

  onReliableRoomEvent(listener: (e: ReliableRoomEvent) => void): () => void { this.roomListeners.add(listener); return () => this.roomListeners.delete(listener); }

  async requestResync(lastRoomSeq: number): Promise<void> {
    if (this.isDisconnected()) return;
    for (const ev of this.roomLog) {
      if (ev.roomSeq > lastRoomSeq) {
        for (const l of this.roomListeners) l(ev);
      }
    }
  }

  async publishSignatureGarment(packet: SignatureGarmentPacket) {
    if (packet.byteLength > 2048 || packet.pointCount > 600) {
      return { ok: false, signatureId: packet.signatureId, etag: '' };
    }
    const etag = `"${packet.signatureId}"`;
    this.streetItems.unshift({ ...packet, etag });
    return { ok: true, signatureId: packet.signatureId, etag };
  }

  async fetchStreetFeed(cursor?: string, limit = 20) {
    const start = cursor ? Number(cursor) : 0;
    const items = this.streetItems.slice(start, start + limit);
    return { items, nextCursor: start + limit < this.streetItems.length ? String(start + limit) : undefined };
  }

  getSyncHealth(): SyncHealthSnapshot {
    return {
      state: this.syncState,
      rttMs: this.opts.rttMs,
      jitterMs: this.opts.jitterMs,
      pendingOutboxCount: this.outbox.length,
      reconnectAttempt: this.isDisconnected() ? 1 : 0,
      lastServerSeq: this.roomSeq,
    };
  }

  onSyncHealthChange(listener: (h: SyncHealthSnapshot) => void): () => void { this.healthListeners.add(listener); return () => this.healthListeners.delete(listener); }
  onAppVisibilityChange(visible: boolean): void { this.setSyncState(visible ? (this.isDisconnected() ? 'offline_queued' : 'connected') : 'offline_queued'); }
  dispose(): void { this.listeners.clear(); this.poseListeners.clear(); this.roomListeners.clear(); this.healthListeners.clear(); }
}
