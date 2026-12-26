/**
 * 1F WalkableGrid (0.25 m resolution) with 8-neighbor A*, no-corner-cutting,
 * nearest-walkable goal fallback, and line-of-sight String Pulling smoothing.
 * Pre-baked directly from `colliders.ts` single source of truth.
 */

import { INTERIOR_BOUNDS, isInsideObstacle } from './colliders.ts';

export const NAV_CELL_SIZE = 0.25;
export const NAV_DEFAULT_INFLATE = 0.3;

export interface NavPoint {
  readonly x: number;
  readonly z: number;
}

export interface WalkableCell {
  readonly ix: number;
  readonly iz: number;
  readonly x: number;
  readonly z: number;
}

const DIRS_8: readonly [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

export class WalkableGrid {
  readonly cellSize: number;
  readonly inflateRadius: number;
  readonly minX: number;
  readonly minZ: number;
  readonly cols: number;
  readonly rows: number;
  private readonly walkable: Uint8Array;
  private readonly cachedCells: WalkableCell[];

  constructor(
    inflateRadius: number = NAV_DEFAULT_INFLATE,
    cellSize: number = NAV_CELL_SIZE,
  ) {
    this.cellSize = cellSize;
    this.inflateRadius = inflateRadius;
    this.minX = INTERIOR_BOUNDS.minX;
    this.minZ = INTERIOR_BOUNDS.minZ;
    this.cols = Math.floor((INTERIOR_BOUNDS.maxX - INTERIOR_BOUNDS.minX) / cellSize);
    this.rows = Math.floor((INTERIOR_BOUNDS.maxZ - INTERIOR_BOUNDS.minZ) / cellSize);
    this.walkable = new Uint8Array(this.cols * this.rows);
    this.cachedCells = [];
    this.rebake();
  }

  /** Re-bakes walkability flags from the current single-source collider table. */
  rebake(): void {
    this.cachedCells.length = 0;
    for (let iz = 0; iz < this.rows; iz++) {
      const z = this.minZ + (iz + 0.5) * this.cellSize;
      for (let ix = 0; ix < this.cols; ix++) {
        const x = this.minX + (ix + 0.5) * this.cellSize;
        const ok = !isInsideObstacle(x, z, this.inflateRadius);
        this.walkable[iz * this.cols + ix] = ok ? 1 : 0;
        if (ok) {
          this.cachedCells.push({ ix, iz, x, z });
        }
      }
    }
  }

  getWalkableCells(): readonly WalkableCell[] {
    return this.cachedCells;
  }

  isCellWalkable(ix: number, iz: number): boolean {
    if (ix < 0 || iz < 0 || ix >= this.cols || iz >= this.rows) return false;
    return this.walkable[iz * this.cols + ix] === 1;
  }

  worldToCell(x: number, z: number): { ix: number; iz: number } {
    const ix = Math.max(0, Math.min(this.cols - 1, Math.floor((x - this.minX) / this.cellSize)));
    const iz = Math.max(0, Math.min(this.rows - 1, Math.floor((z - this.minZ) / this.cellSize)));
    return { ix, iz };
  }

  cellToWorld(ix: number, iz: number): NavPoint {
    return {
      x: this.minX + (ix + 0.5) * this.cellSize,
      z: this.minZ + (iz + 0.5) * this.cellSize,
    };
  }

  /** Finds the nearest walkable cell via expanding BFS ring search. */
  findNearestWalkable(ix: number, iz: number): { ix: number; iz: number } | null {
    if (this.isCellWalkable(ix, iz)) return { ix, iz };

    const total = this.cols * this.rows;
    const visited = new Uint8Array(total);
    const queueX: number[] = [ix];
    const queueZ: number[] = [iz];
    visited[iz * this.cols + ix] = 1;

    let head = 0;
    while (head < queueX.length) {
      const cx = queueX[head];
      const cz = queueZ[head];
      head++;

      for (let d = 0; d < DIRS_8.length; d++) {
        const nx = cx + DIRS_8[d][0];
        const nz = cz + DIRS_8[d][1];
        if (nx < 0 || nz < 0 || nx >= this.cols || nz >= this.rows) continue;
        const idx = nz * this.cols + nx;
        if (visited[idx]) continue;
        if (this.walkable[idx] === 1) return { ix: nx, iz: nz };
        visited[idx] = 1;
        queueX.push(nx);
        queueZ.push(nz);
      }
    }
    return null;
  }

  /** Checks obstacle-free straight segment with conservative half-cell sampling. */
  isLineWalkable(ax: number, az: number, bx: number, bz: number): boolean {
    const dist = Math.hypot(bx - ax, bz - az);
    const step = this.cellSize * 0.4;
    const samples = Math.max(2, Math.ceil(dist / step));
    for (let i = 1; i < samples; i++) {
      const t = i / samples;
      const sx = ax + (bx - ax) * t;
      const sz = az + (bz - az) * t;
      if (isInsideObstacle(sx, sz, this.inflateRadius * 0.96)) {
        return false;
      }
    }
    return true;
  }

  /**
   * 8-neighbor A* with strict corner-cutting prevention and string-pulling smoothing.
   * Returns waypoints EXCLUDING start, ENDING at resolved goal (empty if unreachable or already there).
   */
  findPath(startX: number, startZ: number, goalX: number, goalZ: number): NavPoint[] {
    const startRaw = this.worldToCell(startX, startZ);
    const goalRaw = this.worldToCell(goalX, goalZ);

    const startCell = this.findNearestWalkable(startRaw.ix, startRaw.iz);
    const goalCell = this.findNearestWalkable(goalRaw.ix, goalRaw.iz);
    if (!startCell || !goalCell) return [];

    const exactGoal = this.cellToWorld(goalCell.ix, goalCell.iz);
    const goalWorld = this.isCellWalkable(goalRaw.ix, goalRaw.iz)
      ? { x: goalX, z: goalZ }
      : exactGoal;

    if (
      startCell.ix === goalCell.ix &&
      startCell.iz === goalCell.iz &&
      Math.hypot(goalWorld.x - startX, goalWorld.z - startZ) < this.cellSize * 0.5
    ) {
      return [];
    }

    // Fast path: direct clear line of sight
    if (this.isLineWalkable(startX, startZ, goalWorld.x, goalWorld.z)) {
      return [goalWorld];
    }

    const total = this.cols * this.rows;
    const gScore = new Float32Array(total);
    gScore.fill(Infinity);
    const fScore = new Float32Array(total);
    fScore.fill(Infinity);
    const cameFrom = new Int32Array(total);
    cameFrom.fill(-1);
    const closed = new Uint8Array(total);
    const inOpen = new Uint8Array(total);

    const startIdx = startCell.iz * this.cols + startCell.ix;
    const goalIdx = goalCell.iz * this.cols + goalCell.ix;
    gScore[startIdx] = 0;
    fScore[startIdx] = octileHeuristic(startCell.ix, startCell.iz, goalCell.ix, goalCell.iz);

    const open: number[] = [startIdx];
    inOpen[startIdx] = 1;

    let found = false;
    while (open.length > 0) {
      let bestPos = 0;
      let current = open[0];
      let bestF = fScore[current];
      for (let i = 1; i < open.length; i++) {
        const cand = open[i];
        if (fScore[cand] < bestF) {
          bestF = fScore[cand];
          current = cand;
          bestPos = i;
        }
      }

      if (current === goalIdx) {
        found = true;
        break;
      }

      // Swap-pop removal
      open[bestPos] = open[open.length - 1];
      open.pop();
      inOpen[current] = 0;
      closed[current] = 1;

      const cx = current % this.cols;
      const cz = Math.floor(current / this.cols);

      for (let d = 0; d < DIRS_8.length; d++) {
        const dx = DIRS_8[d][0];
        const dz = DIRS_8[d][1];
        const cost = DIRS_8[d][2];
        const nx = cx + dx;
        const nz = cz + dz;
        if (!this.isCellWalkable(nx, nz)) continue;

        // Prevent corner cutting across obstacle edges on diagonal steps
        if (dx !== 0 && dz !== 0) {
          if (!this.isCellWalkable(cx + dx, cz) || !this.isCellWalkable(cx, cz + dz)) {
            continue;
          }
        }

        const nIdx = nz * this.cols + nx;
        if (closed[nIdx]) continue;

        const tentativeG = gScore[current] + cost;
        if (tentativeG < gScore[nIdx]) {
          cameFrom[nIdx] = current;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + octileHeuristic(nx, nz, goalCell.ix, goalCell.iz);
          if (!inOpen[nIdx]) {
            open.push(nIdx);
            inOpen[nIdx] = 1;
          }
        }
      }
    }

    if (!found) return [];

    // Reconstruct raw grid path
    const raw: NavPoint[] = [];
    let trace = goalIdx;
    while (trace !== -1 && trace !== startIdx) {
      const tx = trace % this.cols;
      const tz = Math.floor(trace / this.cols);
      raw.push(trace === goalIdx ? goalWorld : this.cellToWorld(tx, tz));
      trace = cameFrom[trace];
    }
    raw.reverse();

    return this.stringPull(startX, startZ, raw);
  }

  private stringPull(startX: number, startZ: number, raw: NavPoint[]): NavPoint[] {
    if (raw.length <= 1) return raw;
    const smoothed: NavPoint[] = [];
    let anchorX = startX;
    let anchorZ = startZ;
    let idx = 0;

    while (idx < raw.length) {
      let furthest = idx;
      for (let probe = raw.length - 1; probe > idx; probe--) {
        if (this.isLineWalkable(anchorX, anchorZ, raw[probe].x, raw[probe].z)) {
          furthest = probe;
          break;
        }
      }
      const nextPt = raw[furthest];
      smoothed.push(nextPt);
      anchorX = nextPt.x;
      anchorZ = nextPt.z;
      idx = furthest + 1;
    }

    return smoothed;
  }
}

function octileHeuristic(ax: number, az: number, bx: number, bz: number): number {
  const dx = Math.abs(bx - ax);
  const dz = Math.abs(bz - az);
  const min = Math.min(dx, dz);
  const max = Math.max(dx, dz);
  return max + (Math.SQRT2 - 1) * min;
}

export function createWalkableGrid(
  inflateRadius: number = NAV_DEFAULT_INFLATE,
): WalkableGrid {
  return new WalkableGrid(inflateRadius, NAV_CELL_SIZE);
}
