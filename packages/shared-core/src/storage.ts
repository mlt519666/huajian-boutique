// packages/shared-core/src/storage.ts
// Dexie v4 local persistence: snapshots + eventLog + seenCommands + signatureGarments + streetBookmarks + outbox.
import Dexie, { type Table } from 'dexie';
import { computeSnapshotHash } from './balance.js';
import type { CommandEnvelope, DomainEvent, GameState, StreetVisitCard, VectorSignatureGarment } from './types.js';

export interface SnapshotRow {
  readonly id: string; // 'latest' or `v:${version}`
  readonly version: number;
  readonly snapshotHash: string;
  readonly savedAtMs: number;
  readonly state: GameState;
}

export interface EventLogRow {
  readonly seq?: number;
  readonly stateVersion: number;
  readonly opId: string;
  readonly tsMs: number;
  readonly event: DomainEvent;
}

export interface SeenCommandRow {
  readonly opId: string;
  readonly stateVersion: number;
  readonly snapshotHash: string;
  readonly tsMs: number;
}

export interface OutboxRow {
  readonly localSeq?: number;
  readonly opId: string;
  readonly envelope: CommandEnvelope;
  readonly status: 'pending' | 'acked' | 'duplicate_ack';
  readonly createdAtMs: number;
  readonly attempts: number;
}

export interface FleurDatabaseOptions {
  readonly name?: string;
  readonly indexedDB?: IDBFactory;
  readonly IDBKeyRange?: typeof IDBKeyRange;
}

export class FleurDatabase extends Dexie {
  snapshots!: Table<SnapshotRow, string>;
  eventLog!: Table<EventLogRow, number>;
  seenCommands!: Table<SeenCommandRow, string>;
  signatureGarments!: Table<VectorSignatureGarment, string>;
  streetBookmarks!: Table<StreetVisitCard, string>;
  outbox!: Table<OutboxRow, number>;

  constructor(opts: FleurDatabaseOptions = {}) {
    super(opts.name ?? 'fleur_boutique_v2', {
      indexedDB: opts.indexedDB,
      IDBKeyRange: opts.IDBKeyRange,
    });

    this.version(1).stores({
      snapshots: 'id, version, savedAtMs',
      eventLog: '++seq, stateVersion, opId, tsMs',
      seenCommands: 'opId, stateVersion, tsMs',
      signatureGarments: 'sigId, baseSkuId, createdAtDay',
      streetBookmarks: 'shareCodeId, savedAtMs',
      outbox: '++localSeq, &opId, status, createdAtMs',
    });
  }
}

export class FleurPersistenceRepository {
  private readonly compactEveryEvents: number;

  constructor(
    public readonly db: FleurDatabase,
    opts: { compactEveryEvents?: number } = {},
  ) {
    this.compactEveryEvents = opts.compactEveryEvents ?? 200;
  }

  /** Atomically persists state snapshot, emitted events, idempotency key, and retention indexes. */
  async commitResult(params: {
    readonly state: GameState;
    readonly opId: string;
    readonly events: readonly DomainEvent[];
    readonly tsMs: number;
    readonly enqueueOutbox?: CommandEnvelope;
  }): Promise<{ snapshotHash: string; compacted: boolean }> {
    const snapshotHash = computeSnapshotHash(params.state);
    let compacted = false;

    await this.db.transaction(
      'rw',
      [
        this.db.snapshots,
        this.db.eventLog,
        this.db.seenCommands,
        this.db.signatureGarments,
        this.db.streetBookmarks,
        this.db.outbox,
      ],
      async () => {
        await this.db.seenCommands.put({
          opId: params.opId,
          stateVersion: params.state.version,
          snapshotHash,
          tsMs: params.tsMs,
        });

        for (const ev of params.events) {
          await this.db.eventLog.add({
            stateVersion: params.state.version,
            opId: params.opId,
            tsMs: params.tsMs,
            event: ev,
          });
          if (ev.type === 'SIGNATURE_GARMENT_SAVED') {
            await this.db.signatureGarments.put(ev.garment);
          } else if (ev.type === 'STREET_CARD_IMPORTED') {
            await this.db.streetBookmarks.put(ev.card);
          }
        }

        await this.db.snapshots.put({
          id: 'latest',
          version: params.state.version,
          snapshotHash,
          savedAtMs: params.tsMs,
          state: params.state,
        });

        if (params.enqueueOutbox) {
          const existing = await this.db.outbox.where('opId').equals(params.enqueueOutbox.opId).first();
          if (!existing) {
            await this.db.outbox.add({
              opId: params.enqueueOutbox.opId,
              envelope: params.enqueueOutbox,
              status: 'pending',
              createdAtMs: params.tsMs,
              attempts: 0,
            });
          }
        }

        const logCount = await this.db.eventLog.count();
        if (logCount >= this.compactEveryEvents) {
          const overflow = logCount - Math.floor(this.compactEveryEvents / 2);
          const oldKeys = await this.db.eventLog.orderBy('seq').limit(overflow).primaryKeys();
          if (oldKeys.length > 0) {
            await this.db.eventLog.bulkDelete(oldKeys);
            compacted = true;
          }
        }
      },
    );

    return { snapshotHash, compacted };
  }

  async loadLatestState(): Promise<GameState | null> {
    const row = await this.db.snapshots.get('latest');
    return row ? row.state : null;
  }

  async hasSeenOp(opId: string): Promise<boolean> {
    const found = await this.db.seenCommands.get(opId);
    return Boolean(found);
  }

  async listSignatureGarments(): Promise<VectorSignatureGarment[]> {
    return this.db.signatureGarments.orderBy('createdAtDay').reverse().toArray();
  }

  async listStreetBookmarks(): Promise<StreetVisitCard[]> {
    return this.db.streetBookmarks.orderBy('savedAtMs').reverse().toArray();
  }

  async listPendingOutbox(limit = 25): Promise<OutboxRow[]> {
    return this.db.outbox.where('status').equals('pending').limit(limit).sortBy('localSeq');
  }

  async markOutboxAcked(opId: string, duplicate = false): Promise<void> {
    const row = await this.db.outbox.where('opId').equals(opId).first();
    if (row && row.localSeq !== undefined) {
      await this.db.outbox.update(row.localSeq, {
        status: duplicate ? 'duplicate_ack' : 'acked',
        attempts: row.attempts + 1,
      });
    }
  }

  async clearAll(): Promise<void> {
    await Promise.all([
      this.db.snapshots.clear(),
      this.db.eventLog.clear(),
      this.db.seenCommands.clear(),
      this.db.signatureGarments.clear(),
      this.db.streetBookmarks.clear(),
      this.db.outbox.clear(),
    ]);
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
    try {
      return await navigator.storage.persist();
    } catch {
      return false;
    }
  }
  return false;
}
