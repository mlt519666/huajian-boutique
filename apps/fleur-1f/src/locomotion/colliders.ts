/**
 * 1F Saint-Germain Boutique — Single-Source Collision Geometry & Sweep-and-Slide Solver.
 * Anchored to `studio/benchmarks/layout-f1-bench.json` (Y-up, meters, right-handed).
 */

export type ColliderKind = 'wall' | 'baked' | 'fixture';

export interface BoxCollider2D {
  readonly id: string;
  readonly kind: ColliderKind;
  readonly label: string;
  readonly cx: number;
  readonly cz: number;
  readonly halfW: number;
  readonly halfD: number;
  readonly rotY: number;
  readonly height: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export type TriggerZoneId =
  | 'atelier_design'
  | 'rack_powerwall'
  | 'cashier'
  | 'fitting_room'
  | 'jewelry_case'
  | 'entrance';

export interface TriggerZone2D {
  readonly id: TriggerZoneId;
  readonly label: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly interactPoint: { readonly x: number; readonly z: number };
}

export interface Vec2XZ {
  x: number;
  z: number;
}

export interface CapsuleMoveResult {
  readonly x: number;
  readonly z: number;
  readonly blocked: boolean;
  readonly hitIds: readonly string[];
  readonly pushX: number;
  readonly pushZ: number;
}

export const PLAYER_CAPSULE_RADIUS = 0.28;

/** Exact interior floor bounds matching `fleur_main_shell_v3.glb`. */
export const INTERIOR_BOUNDS = { minX: -5.6, maxX: 5.6, minZ: -5.0, maxZ: 4.9 } as const;

/** Circular jute rug from `layout-f1-bench.json` (`fx_jute_rug_center`). */
export const JUTE_RUG = { cx: 0.03, cz: -0.53, radius: 1.06, elevationM: 0.029 } as const;

const ISLAND_MARGIN = 0.08;

function makeBox(
  id: string, kind: ColliderKind, label: string,
  cx: number, cz: number, width: number, depth: number, rotYDeg: number, height: number,
): BoxCollider2D {
  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const rotY = (rotYDeg * Math.PI) / 180;
  const c = Math.abs(Math.cos(rotY));
  const s = Math.abs(Math.sin(rotY));
  const extX = c * halfW + s * halfD;
  const extZ = s * halfW + c * halfD;
  return {
    id, kind, label, cx, cz, halfW, halfD, rotY, height,
    minX: cx - extX, maxX: cx + extX, minZ: cz - extZ, maxZ: cz + extZ,
  };
}

function makeAABB(
  id: string, kind: ColliderKind, label: string,
  minX: number, maxX: number, minZ: number, maxZ: number, height: number,
): BoxCollider2D {
  return makeBox(id, kind, label, (minX + maxX) * 0.5, (minZ + maxZ) * 0.5, maxX - minX, maxZ - minZ, 0, height);
}

/**
 * Single source of truth for all static 1F obstacles.
 * VIP fitting room uses 3 thin walls leaving the -X doorway open so avatars can enter.
 */
export const STATIC_COLLIDERS: readonly BoxCollider2D[] = [
  // Four outer walls enclosing [-5.6, 5.6] x [-5.0, 4.9]
  makeAABB('wall_north', 'wall', '北墙', -5.9, 5.9, -5.3, -5.0, 3.9),
  makeAABB('wall_south', 'wall', '南墙(入口)', -5.9, 5.9, 4.9, 5.2, 3.9),
  makeAABB('wall_west', 'wall', '西墙(镜面)', -5.9, -5.6, -5.3, 5.2, 3.9),
  makeAABB('wall_east', 'wall', '东墙(拱窗)', 5.6, 5.9, -5.3, 5.2, 3.9),

  // Baked shell anchors
  makeAABB('baked_island', 'baked', '中央展示岛', -0.39 - ISLAND_MARGIN, 0.39 + ISLAND_MARGIN, -1.3 - ISLAND_MARGIN, 0.25 + ISLAND_MARGIN, 1.22),
  makeAABB('baked_counter', 'baked', '收银台', -5.12, -2.69, -4.12, -2.72, 1.26),
  makeAABB('baked_credenza', 'baked', '收银边柜', -5.72, -5.27, -4.38, -2.98, 1.19),

  // Placed fixtures from layout-f1-bench.json
  makeBox('fx_arch_rack_powerwall', 'fixture', '北墙主推拱架', 0.0, -4.55, 1.86, 0.68, 0, 2.13),
  makeBox('fx_arch_cabinet_ne', 'fixture', '北东叠衣拱柜', 2.5, -4.75, 1.96, 0.7, 0, 2.06),
  makeBox('fx_atelier_design_table_placeholder', 'fixture', '东窗原创设计台', 3.95, 0.0, 1.91, 0.92, -90, 1.17),
  makeBox('fx_double_rack_front_right', 'fixture', '右前双面成衣架', 3.85, 2.85, 1.9, 0.76, -18, 1.76),
  makeBox('fx_jewelry_case_front_left', 'fixture', '左前珠宝展柜', -4.85, 1.9, 0.87, 0.75, 90, 2.05),
  makeBox('fx_bench_lounge', 'fixture', '休息长凳', -2.65, 1.5, 1.88, 0.7, 90, 0.54),

  // VIP fitting room at (5.1, -4.5), rotY -90°, doorway open on -X
  makeAABB('fx_fitting_room_north', 'fixture', 'VIP试衣间北壁', 4.32, 5.6, -5.0, -4.9, 3.71),
  makeAABB('fx_fitting_room_south', 'fixture', 'VIP试衣间南壁', 4.32, 5.6, -3.85, -3.75, 3.71),
  makeAABB('fx_fitting_room_east', 'fixture', 'VIP试衣间背壁', 5.5, 5.6, -5.0, -3.75, 3.71),
];

/** Blue business interaction trigger zones (6 core zones). */
export const TRIGGER_ZONES: readonly TriggerZone2D[] = [
  { id: 'atelier_design', label: '原创设计台', minX: 2.5, maxX: 3.49, minZ: -1.05, maxZ: 1.05, interactPoint: { x: 3.95, z: 0.0 } },
  { id: 'rack_powerwall', label: '主推拱架', minX: -1.05, maxX: 1.05, minZ: -4.21, maxZ: -3.1, interactPoint: { x: 0.0, z: -4.55 } },
  { id: 'cashier', label: '收银装袋台', minX: -4.95, maxX: -2.8, minZ: -2.72, maxZ: -1.65, interactPoint: { x: -3.91, z: -3.42 } },
  { id: 'fitting_room', label: 'VIP试衣间', minX: 3.65, maxX: 5.45, minZ: -4.88, maxZ: -3.86, interactPoint: { x: 4.9, z: -4.38 } },
  { id: 'jewelry_case', label: '珠宝展柜', minX: -4.47, maxX: -3.35, minZ: 1.35, maxZ: 2.45, interactPoint: { x: -4.85, z: 1.9 } },
  { id: 'entrance', label: '门厅减压区', minX: -1.5, maxX: 1.5, minZ: 3.35, maxZ: 4.82, interactPoint: { x: 0.0, z: 4.4 } },
];

export function isOnRug(x: number, z: number): boolean {
  const dx = x - JUTE_RUG.cx;
  const dz = z - JUTE_RUG.cz;
  return dx * dx + dz * dz <= JUTE_RUG.radius * JUTE_RUG.radius;
}

export function sampleFloorHeight(x: number, z: number): number {
  return isOnRug(x, z) ? JUTE_RUG.elevationM : 0.0;
}

export function getActiveTriggerZones(x: number, z: number): TriggerZone2D[] {
  const hits: TriggerZone2D[] = [];
  for (let i = 0; i < TRIGGER_ZONES.length; i++) {
    const t = TRIGGER_ZONES[i];
    if (x >= t.minX && x <= t.maxX && z >= t.minZ && z <= t.maxZ) hits.push(t);
  }
  return hits;
}

/** Computes minimum translation vector pushing circle (x, z, radius) out of an OBB collider. */
function circleVsOBB(x: number, z: number, radius: number, box: BoxCollider2D): { px: number; pz: number } | null {
  if (x + radius <= box.minX || x - radius >= box.maxX || z + radius <= box.minZ || z - radius >= box.maxZ) {
    return null;
  }
  const dx = x - box.cx;
  const dz = z - box.cz;
  const cos = Math.cos(box.rotY);
  const sin = Math.sin(box.rotY);
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;

  const clampedX = Math.max(-box.halfW, Math.min(box.halfW, lx));
  const clampedZ = Math.max(-box.halfD, Math.min(box.halfD, lz));
  const diffX = lx - clampedX;
  const diffZ = lz - clampedZ;
  const distSq = diffX * diffX + diffZ * diffZ;

  let localPushX = 0;
  let localPushZ = 0;
  if (distSq > 1e-10) {
    if (distSq >= radius * radius) return null;
    const dist = Math.sqrt(distSq);
    const pen = radius - dist;
    localPushX = (diffX / dist) * pen;
    localPushZ = (diffZ / dist) * pen;
  } else {
    const penX = box.halfW - Math.abs(lx) + radius;
    const penZ = box.halfD - Math.abs(lz) + radius;
    if (penX < penZ) localPushX = lx >= 0 ? penX : -penX;
    else localPushZ = lz >= 0 ? penZ : -penZ;
  }
  return { px: localPushX * cos + localPushZ * sin, pz: -localPushX * sin + localPushZ * cos };
}

/** Returns true if a circle of `radius` centered at `(x, z)` intersects any obstacle or leaves bounds. */
export function isInsideObstacle(x: number, z: number, radius: number = PLAYER_CAPSULE_RADIUS): boolean {
  const r = Math.max(0, radius - 1e-4);
  if (
    x - r < INTERIOR_BOUNDS.minX || x + r > INTERIOR_BOUNDS.maxX ||
    z - r < INTERIOR_BOUNDS.minZ || z + r > INTERIOR_BOUNDS.maxZ
  ) return true;
  for (let i = 0; i < STATIC_COLLIDERS.length; i++) {
    if (circleVsOBB(x, z, r, STATIC_COLLIDERS[i]) !== null) return true;
  }
  return false;
}

function clampToInterior(x: number, z: number, radius: number): Vec2XZ {
  return {
    x: Math.max(INTERIOR_BOUNDS.minX + radius, Math.min(INTERIOR_BOUNDS.maxX - radius, x)),
    z: Math.max(INTERIOR_BOUNDS.minZ + radius, Math.min(INTERIOR_BOUNDS.maxZ - radius, z)),
  };
}

/**
 * Zero-tunneling Sweep-and-Slide solver for a vertical capsule projected onto XZ.
 * Substeps motion so high-speed sprint never jumps through thin walls or rack corners.
 */
export function resolveCapsuleMove(from: Vec2XZ, delta: Vec2XZ, radius: number = PLAYER_CAPSULE_RADIUS): CapsuleMoveResult {
  const dist = Math.hypot(delta.x, delta.z);
  const steps = Math.max(1, Math.ceil(dist / Math.max(0.05, radius * 0.45)));
  const stepX = delta.x / steps;
  const stepZ = delta.z / steps;

  let x = from.x;
  let z = from.z;
  let totalPushX = 0;
  let totalPushZ = 0;
  const hitSet = new Set<string>();

  for (let s = 0; s < steps; s++) {
    x += stepX;
    z += stepZ;
    for (let iter = 0; iter < 4; iter++) {
      let moved = false;
      for (let i = 0; i < STATIC_COLLIDERS.length; i++) {
        const box = STATIC_COLLIDERS[i];
        const mtv = circleVsOBB(x, z, radius, box);
        if (mtv !== null) {
          x += mtv.px;
          z += mtv.pz;
          totalPushX += mtv.px;
          totalPushZ += mtv.pz;
          hitSet.add(box.id);
          moved = true;
        }
      }
      const clamped = clampToInterior(x, z, radius);
      if (clamped.x !== x || clamped.z !== z) {
        totalPushX += clamped.x - x;
        totalPushZ += clamped.z - z;
        x = clamped.x;
        z = clamped.z;
        hitSet.add('interior_bounds');
        moved = true;
      }
      if (!moved) break;
    }
  }
  return { x, z, blocked: hitSet.size > 0, hitIds: Array.from(hitSet), pushX: totalPushX, pushZ: totalPushZ };
}

/** Horizontal 2D slab raycast against static OBB/AABB colliders (used by CameraRig wall pull-in). */
export function raycastHorizontalObstacles(
  originX: number, originZ: number, dirX: number, dirZ: number,
  maxDist: number, includeFixtures: boolean = false,
): number {
  let closest = maxDist;
  for (let i = 0; i < STATIC_COLLIDERS.length; i++) {
    const box = STATIC_COLLIDERS[i];
    if (!includeFixtures && box.kind === 'fixture') continue;
    const dx = originX - box.cx;
    const dz = originZ - box.cz;
    const cos = Math.cos(box.rotY);
    const sin = Math.sin(box.rotY);
    const ox = dx * cos - dz * sin;
    const oz = dx * sin + dz * cos;
    const rdx = dirX * cos - dirZ * sin;
    const rdz = dirX * sin + dirZ * cos;

    let tMin = 0;
    let tMax = closest;
    if (Math.abs(rdx) < 1e-8) {
      if (ox < -box.halfW || ox > box.halfW) continue;
    } else {
      const inv = 1 / rdx;
      let t1 = (-box.halfW - ox) * inv;
      let t2 = (box.halfW - ox) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) continue;
    }
    if (Math.abs(rdz) < 1e-8) {
      if (oz < -box.halfD || oz > box.halfD) continue;
    } else {
      const inv = 1 / rdz;
      let t1 = (-box.halfD - oz) * inv;
      let t2 = (box.halfD - oz) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) continue;
    }
    if (tMin > 0 && tMin < closest) closest = tMin;
  }
  return closest;
}
