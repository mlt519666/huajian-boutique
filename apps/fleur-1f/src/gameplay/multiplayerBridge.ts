// apps/fleur-1f/src/gameplay/multiplayerBridge.ts
// Zero-server local loopback multiplayer preview using LoopbackJitterTransport:
// 10-20 Hz pose frames, 100ms Hermite position interpolation + shortest-arc yaw Slerp,
// <= 150ms extrapolation clamp, < 2 KB print sync events, and telemetry for the ledger drawer.
import {
  LoopbackJitterTransport,
  decodeVectorPrint,
  type DecodedVectorPrint,
  type SignatureGarmentPacket,
  type VolatilePoseFrame,
} from '@fleur/shared-core';

export interface FriendShadowPose {
  readonly visible: boolean;
  readonly x: number;
  readonly z: number;
  readonly yawRad: number;
  readonly speed: number;
  readonly animCode: 0 | 1 | 2 | 3;
}

export interface NetTelemetrySnapshot {
  readonly enabled: boolean;
  readonly rttMs: number;
  readonly jitterMs: number;
  readonly droppedPoses: number;
  readonly duplicatedDeliveries: number;
  readonly interpolationDelayMs: number;
  readonly syncedPrintCount: number;
  readonly lastPrintId: string | null;
}

const INTERP_DELAY_MS = 100;
const MAX_EXTRAP_MS = 150;
const MAX_BUFFER = 16;

function slerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

/** Cubic Hermite interpolation for smooth turning paths under 4G jitter. */
function hermite(p0: number, v0: number, p1: number, v1: number, dtSec: number, u: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = u3 - 2 * u2 + u;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = u3 - u2;
  return h00 * p0 + h10 * v0 * dtSec + h01 * p1 + h11 * v1 * dtSec;
}

export class MultiplayerPreviewBridge {
  private readonly transport: LoopbackJitterTransport;
  private readonly poseBuffer: VolatilePoseFrame[] = [];
  private enabled = false;
  private simTimeMs = 0;
  private emitTimerMs = 0;
  private roomSeq = 0;
  private phaseRad = 0;
  private syncedPrintCount = 0;
  private lastPrintId: string | null = null;
  private readonly printListeners = new Set<(print: DecodedVectorPrint, packet: SignatureGarmentPacket) => void>();

  constructor(seed = 20261227) {
    this.transport = new LoopbackJitterTransport(undefined, {
      seed,
      rttMs: 150,
      jitterMs: 60,
      dropRate: 0.03,
      duplicateOpRate: 0.2,
      fastVirtualClock: true,
    });
    this.transport.onVolatilePose((frame) => this.pushPose(frame));
    this.transport.onReliableRoomEvent((ev) => {
      if (ev.kind === 'outfit_swap' && typeof ev.payload === 'object' && ev.payload !== null) {
        const pkt = ev.payload as SignatureGarmentPacket;
        const dec = decodeVectorPrint(pkt.vectorPayloadB64Url);
        if (dec.ok) {
          this.syncedPrintCount++;
          this.lastPrintId = pkt.signatureId;
          for (const l of this.printListeners) l(dec.value, pkt);
        }
      }
    });
  }

  setFriendShadowEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.poseBuffer.length = 0;
    }
  }

  isEnabled(): boolean { return this.enabled; }

  private pushPose(frame: VolatilePoseFrame): void {
    if (this.poseBuffer.length > 0 && frame.serverTimeMs < this.poseBuffer[this.poseBuffer.length - 1]!.serverTimeMs) {
      // Insert ordered by serverTimeMs, ignore very stale duplicates
      const idx = this.poseBuffer.findIndex((f) => f.serverTimeMs > frame.serverTimeMs);
      if (idx === -1) return;
      this.poseBuffer.splice(idx, 0, frame);
    } else {
      this.poseBuffer.push(frame);
    }
    if (this.poseBuffer.length > MAX_BUFFER) {
      this.poseBuffer.shift();
    }
  }

  /** Steps the virtual visiting friend shadow at 15 Hz (66.7ms) through the jitter simulator. */
  update(dtSec: number): FriendShadowPose {
    const dtMs = Math.max(0, Math.min(dtSec * 1000, 100));
    this.simTimeMs += dtMs;
    if (!this.enabled) {
      return { visible: false, x: 0, z: 0, yawRad: 0, speed: 0, animCode: 0 };
    }

    this.emitTimerMs += dtMs;
    this.phaseRad += (dtMs / 1000) * 0.42;

    if (this.emitTimerMs >= 66.7) {
      this.emitTimerMs -= 66.7;
      // Gentle elliptical stroll around center island (never clips props)
      const rx = 2.05;
      const rz = 2.25;
      const cx = 0.05;
      const cz = -0.35;
      const x = cx + Math.cos(this.phaseRad) * rx;
      const z = cz + Math.sin(this.phaseRad) * rz;
      const vx = -Math.sin(this.phaseRad) * rx * 0.42;
      const vz = Math.cos(this.phaseRad) * rz * 0.42;
      const speed = Math.hypot(vx, vz);
      this.transport.sendVolatilePose({
        peerId: 'friend_shadow_mei',
        roomSeq: ++this.roomSeq,
        inputSeq: this.roomSeq,
        serverTimeMs: this.simTimeMs,
        floorId: '1F',
        posX: x,
        posZ: z,
        velX: vx,
        velZ: vz,
        yawRad: Math.atan2(vx, vz),
        moveSpeed: speed,
        animCode: speed > 0.1 ? 1 : 0,
        inertializeSeq: 0,
      });
    }

    return this.sampleInterpolatedPose();
  }

  private sampleInterpolatedPose(): FriendShadowPose {
    if (this.poseBuffer.length === 0) {
      return { visible: false, x: 0, z: 0, yawRad: 0, speed: 0, animCode: 0 };
    }
    const renderTime = this.simTimeMs - INTERP_DELAY_MS;
    const latest = this.poseBuffer[this.poseBuffer.length - 1]!;

    // Short packet-loss extrapolation clamped strictly at <= 150ms
    if (renderTime >= latest.serverTimeMs) {
      const extrapMs = Math.min(MAX_EXTRAP_MS, renderTime - latest.serverTimeMs);
      const extrapSec = extrapMs / 1000;
      const damped = extrapMs >= MAX_EXTRAP_MS ? 0 : 0.85;
      return {
        visible: true,
        x: latest.posX + latest.velX * extrapSec * damped,
        z: latest.posZ + latest.velZ * extrapSec * damped,
        yawRad: latest.yawRad,
        speed: extrapMs >= MAX_EXTRAP_MS ? 0 : latest.moveSpeed,
        animCode: extrapMs >= MAX_EXTRAP_MS ? 0 : latest.animCode,
      };
    }

    // Find bracketing frames [p0, p1]
    for (let i = 0; i < this.poseBuffer.length - 1; i++) {
      const p0 = this.poseBuffer[i]!;
      const p1 = this.poseBuffer[i + 1]!;
      if (renderTime >= p0.serverTimeMs && renderTime <= p1.serverTimeMs) {
        const spanMs = Math.max(1, p1.serverTimeMs - p0.serverTimeMs);
        const u = (renderTime - p0.serverTimeMs) / spanMs;
        const dtSec = spanMs / 1000;
        const x = hermite(p0.posX, p0.velX, p1.posX, p1.velX, dtSec, u);
        const z = hermite(p0.posZ, p0.velZ, p1.posZ, p1.velZ, dtSec, u);
        const yawRad = slerpAngle(p0.yawRad, p1.yawRad, u);
        const speed = p0.moveSpeed + (p1.moveSpeed - p0.moveSpeed) * u;
        return { visible: true, x, z, yawRad, speed, animCode: speed > 0.1 ? 1 : 0 };
      }
    }

    const first = this.poseBuffer[0]!;
    return { visible: true, x: first.posX, z: first.posZ, yawRad: first.yawRad, speed: first.moveSpeed, animCode: first.animCode };
  }

  /** Syncs a < 2 KB encoded vector signature print over the reliable simulated channel. */
  async syncSignaturePrint(packet: SignatureGarmentPacket): Promise<boolean> {
    if (packet.byteLength > 2048 || packet.pointCount > 600) return false;
    const pub = await this.transport.publishSignatureGarment(packet);
    if (!pub.ok) return false;
    await this.transport.sendReliableRoomEvent({
      eventId: `sync_${packet.signatureId}_${Date.now()}`,
      roomId: 'fleur_1f_salon',
      floorId: '1F',
      senderId: packet.authorId,
      kind: 'outfit_swap',
      payload: packet,
    });
    return true;
  }

  onSyncedPrint(listener: (print: DecodedVectorPrint, packet: SignatureGarmentPacket) => void): () => void {
    this.printListeners.add(listener);
    return () => this.printListeners.delete(listener);
  }

  getTelemetry(): NetTelemetrySnapshot {
    const s = this.transport.getStats();
    const h = this.transport.getSyncHealth();
    return {
      enabled: this.enabled,
      rttMs: h.rttMs,
      jitterMs: h.jitterMs,
      droppedPoses: s.droppedPoses,
      duplicatedDeliveries: s.duplicatedDeliveries,
      interpolationDelayMs: INTERP_DELAY_MS,
      syncedPrintCount: this.syncedPrintCount,
      lastPrintId: this.lastPrintId,
    };
  }

  dispose(): void {
    this.printListeners.clear();
    this.transport.dispose();
  }
}
