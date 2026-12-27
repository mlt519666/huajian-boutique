// apps/fleur-1f/src/gameplay/customerAI.ts
// Lightweight boutique customer FSM (entering -> browsing -> fitting -> queueing -> checkout -> leaving)
// with injected A* findPath(from, to) callback anchored to 1F layout-f1-bench.json coordinates.
import { VIP_REGULARS } from '@fleur/shared-core';

export type CustomerState = 'entering' | 'browsing' | 'fitting' | 'queueing' | 'checkout' | 'leaving';

export interface Vec2XZ {
  readonly x: number;
  readonly z: number;
}

export type PathFinderFn = (from: Vec2XZ, to: Vec2XZ) => readonly Vec2XZ[];

export interface CustomerAgent {
  readonly id: string;
  readonly name: string;
  readonly vipId?: string;
  readonly isVip: boolean;
  state: CustomerState;
  position: { x: number; z: number };
  yawRad: number;
  speed: number;
  path: Vec2XZ[];
  waitSec: number;
  browseVisits: number;
  animState: 'idle' | 'walk';
}

export interface CustomerAIEvent {
  readonly type: 'arrived_queue' | 'checkout_triggered' | 'left_store';
  readonly agent: CustomerAgent;
}

/** World coordinates directly aligned with studio/benchmarks/layout-f1-bench.json */
export const FLEUR_1F_ANCHORS = {
  entrance: { x: 0.0, z: 4.45 },
  exit: { x: 0.0, z: 4.8 },
  northRack: { x: 0.35, z: -3.15 },
  rightRack: { x: 2.45, z: 2.15 },
  atelierDesk: { x: 2.35, z: 0.1 },
  jewelryCase: { x: -3.45, z: 1.85 },
  fittingRoom: { x: 3.3, z: -3.6 },
  queueSlots: [
    { x: -2.65, z: -1.95 },
    { x: -1.95, z: -1.4 },
    { x: -1.25, z: -0.9 },
  ] as readonly Vec2XZ[],
} as const;

const BROWSE_SPOTS: readonly Vec2XZ[] = [
  { x: 0.85, z: -3.15 },   // northRack staggered
  { x: 2.75, z: 2.25 },    // rightRack widened clear of Sophia foreground
  { x: 2.35, z: -0.65 },   // atelierDesk staggered back
  { x: -2.85, z: 2.35 },   // jewelryCase staggered (>= 1.05m clear of static vipSophia)
];

const NPC_MIN_SEP_M = 0.95;
const PLAYER_MIN_SEP_M = 0.85;
const STATIC_VIP_POS: Vec2XZ = { x: -1.75, z: 2.25 };
const STATIC_VIP_MIN_SEP_M = 1.25;

/** Default obstacle-aware fallback if caller hasn't mounted an A* grid yet. */
function defaultFindPath(from: Vec2XZ, to: Vec2XZ): readonly Vec2XZ[] {
  const islandDist = Math.hypot((from.x + to.x) * 0.5 - 0.03, (from.z + to.z) * 0.5 + 0.53);
  if (islandDist < 1.35) {
    const detourX = from.x >= 0 ? 1.85 : -1.85;
    return [{ x: detourX, z: -0.53 }, to];
  }
  return [to];
}

function shortestYawStep(current: number, target: number, maxStep: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}

export class CustomerAIController {
  private readonly agents: CustomerAgent[] = [];
  private readonly findPath: PathFinderFn;
  private readonly onEvent: (ev: CustomerAIEvent) => void;
  private spawnCounter = 0;

  constructor(opts: { findPath?: PathFinderFn; onEvent?: (ev: CustomerAIEvent) => void } = {}) {
    this.findPath = opts.findPath ?? defaultFindPath;
    this.onEvent = opts.onEvent ?? (() => {});
  }

  /** Seeds 3–5 smooth boutique guests right on frame 1 so the 1F salon feels alive immediately. */
  seedInitialGuests(count = 4): readonly CustomerAgent[] {
    const clamped = Math.max(3, Math.min(5, count));
    for (let i = 0; i < clamped; i++) {
      const vip = i === 0 ? VIP_REGULARS[0] : i === 2 ? VIP_REGULARS[1] : undefined;
      const start = i === 0 ? { x: 0.55, z: 2.3 } : BROWSE_SPOTS[i % BROWSE_SPOTS.length]!;
      const agent = this.spawnCustomer({
        name: vip ? vip.name : `访客 ${i + 1}`,
        vipId: vip?.vipId,
        isVip: Boolean(vip),
        spawnPos: start,
      });
      if (i % 2 === 0) {
        this.assignDestination(agent, BROWSE_SPOTS[(i + 1) % BROWSE_SPOTS.length]!, 'browsing');
      } else {
        agent.waitSec = 1.5 + i * 0.7;
        agent.state = 'browsing';
      }
    }
    return this.agents;
  }

  spawnCustomer(params: { name?: string; vipId?: string; isVip?: boolean; spawnPos?: Vec2XZ } = {}): CustomerAgent {
    const idx = ++this.spawnCounter;
    const pos = params.spawnPos ?? FLEUR_1F_ANCHORS.entrance;
    const agent: CustomerAgent = {
      id: `cust_${idx}`,
      name: params.name ?? `访客 ${idx}`,
      vipId: params.vipId,
      isVip: Boolean(params.isVip),
      state: 'entering',
      position: { x: pos.x, z: pos.z },
      yawRad: Math.PI,
      speed: params.isVip ? 1.15 : 1.05,
      path: [],
      waitSec: 0,
      browseVisits: 0,
      animState: 'idle',
    };
    this.agents.push(agent);
    this.assignDestination(agent, BROWSE_SPOTS[idx % BROWSE_SPOTS.length]!, 'entering');
    return agent;
  }

  /** Fast button helper for player / automated QA: routes a VIP straight to cashier checkout. */
  simulateVipCheckout(vipIndex = 0): CustomerAgent {
    const vip = VIP_REGULARS[vipIndex % VIP_REGULARS.length]!;
    let target = this.agents.find((a) => a.vipId === vip.vipId && a.state !== 'leaving');
    if (!target) {
      target = this.spawnCustomer({ name: vip.name, vipId: vip.vipId, isVip: true, spawnPos: FLEUR_1F_ANCHORS.northRack });
    }
    const slot = this.getQueueSlot(target.id);
    this.assignDestination(target, slot, 'queueing');
    return target;
  }

  completeCheckoutFor(agentId: string): void {
    const agent = this.agents.find((a) => a.id === agentId);
    if (!agent) return;
    this.onEvent({ type: 'checkout_triggered', agent });
    this.assignDestination(agent, FLEUR_1F_ANCHORS.exit, 'leaving');
  }

  getAgents(): readonly CustomerAgent[] { return this.agents; }
  getQueuedAgents(): readonly CustomerAgent[] { return this.agents.filter((a) => a.state === 'queueing' || a.state === 'checkout'); }

  private assignDestination(agent: CustomerAgent, dest: Vec2XZ, nextState: CustomerState): void {
    const route = this.findPath({ x: agent.position.x, z: agent.position.z }, dest);
    agent.path = route.map((p) => ({ x: p.x, z: p.z }));
    agent.state = nextState;
    agent.waitSec = 0;
  }

  private getQueueSlot(agentId: string): Vec2XZ {
    const queued = this.getQueuedAgents();
    const idx = Math.max(0, queued.findIndex((a) => a.id === agentId));
    const slotIdx = Math.min(idx, FLEUR_1F_ANCHORS.queueSlots.length - 1);
    return FLEUR_1F_ANCHORS.queueSlots[slotIdx]!;
  }

  update(dt: number, playerPos?: Vec2XZ): void {
    const stepDt = Math.max(0, Math.min(dt, 0.1));
    for (let i = this.agents.length - 1; i >= 0; i--) {
      const a = this.agents[i]!;
      if (a.path.length > 0) {
        const target = a.path[0]!;
        const dx = target.x - a.position.x;
        const dz = target.z - a.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.08) {
          a.position.x = target.x;
          a.position.z = target.z;
          a.path.shift();
          a.animState = a.path.length > 0 ? 'walk' : 'idle';
        } else {
          const move = Math.min(dist, a.speed * stepDt);
          a.position.x += (dx / dist) * move;
          a.position.z += (dz / dist) * move;
          const desiredYaw = Math.atan2(dx, dz);
          a.yawRad = shortestYawStep(a.yawRad, desiredYaw, 6.0 * stepDt);
          a.animState = 'walk';
        }
        continue;
      }

      a.animState = 'idle';
      a.waitSec += stepDt;

      switch (a.state) {
        case 'entering':
          a.state = 'browsing';
          a.waitSec = 0;
          break;
        case 'browsing':
          if (a.waitSec >= 3.2) {
            a.browseVisits++;
            if (a.browseVisits >= 2) {
              this.assignDestination(a, FLEUR_1F_ANCHORS.fittingRoom, 'fitting');
            } else {
              this.assignDestination(a, BROWSE_SPOTS[(this.spawnCounter + a.browseVisits) % BROWSE_SPOTS.length]!, 'browsing');
            }
          }
          break;
        case 'fitting':
          if (a.waitSec >= 2.8) {
            this.assignDestination(a, this.getQueueSlot(a.id), 'queueing');
          }
          break;
        case 'queueing':
          if (a.waitSec < stepDt * 1.5) {
            this.onEvent({ type: 'arrived_queue', agent: a });
          }
          if (a.waitSec >= 2.2) {
            a.state = 'checkout';
            a.waitSec = 0;
            this.onEvent({ type: 'checkout_triggered', agent: a });
          }
          break;
        case 'checkout':
          if (a.waitSec >= 1.2) {
            this.assignDestination(a, FLEUR_1F_ANCHORS.exit, 'leaving');
          }
          break;
        case 'leaving':
          this.onEvent({ type: 'left_store', agent: a });
          this.agents.splice(i, 1);
          // Maintain a gentle lively salon of 3-5 guests
          if (this.agents.length < 3) {
            const vip = VIP_REGULARS[(this.spawnCounter + 1) % VIP_REGULARS.length]!;
            this.spawnCustomer({
              name: this.spawnCounter % 2 === 0 ? vip.name : `访客 ${this.spawnCounter + 1}`,
              vipId: this.spawnCounter % 2 === 0 ? vip.vipId : undefined,
              isVip: this.spawnCounter % 2 === 0,
            });
          }
          break;
      }
    }

    // Soft separation repulsion prevents shoulder-to-shoulder clipping between shoppers & player
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]!;
      let rx = 0;
      let rz = 0;
      for (let j = i + 1; j < this.agents.length; j++) {
        const b = this.agents[j]!;
        const dx = a.position.x - b.position.x;
        const dz = a.position.z - b.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 1e-4 && d < NPC_MIN_SEP_M) {
          const push = (NPC_MIN_SEP_M - d) * 1.45 * stepDt;
          const nx = dx / d;
          const nz = dz / d;
          rx += nx * push * 0.5;
          rz += nz * push * 0.5;
          b.position.x = Math.max(-5.1, Math.min(5.1, b.position.x - nx * push * 0.5));
          b.position.z = Math.max(-4.6, Math.min(4.6, b.position.z - nz * push * 0.5));
        }
      }
      if (playerPos) {
        const dx = a.position.x - playerPos.x;
        const dz = a.position.z - playerPos.z;
        const d = Math.hypot(dx, dz);
        if (d > 1e-4 && d < PLAYER_MIN_SEP_M) {
          const push = (PLAYER_MIN_SEP_M - d) * 1.8 * stepDt;
          rx += (dx / d) * push;
          rz += (dz / d) * push;
        }
      }
      {
        const dx = a.position.x - STATIC_VIP_POS.x;
        const dz = a.position.z - STATIC_VIP_POS.z;
        const d = Math.hypot(dx, dz);
        if (d > 1e-4 && d < STATIC_VIP_MIN_SEP_M) {
          const push = (STATIC_VIP_MIN_SEP_M - d) * 2.2 * stepDt;
          rx += (dx / d) * push;
          rz += (dz / d) * push;
        }
      }
      if (rx !== 0 || rz !== 0) {
        a.position.x = Math.max(-5.1, Math.min(5.1, a.position.x + rx));
        a.position.z = Math.max(-4.6, Math.min(4.6, a.position.z + rz));
      }
    }
  }
}
