/**
 * `?debug=colliders` / `C`-key diagnostic overlay (L4 renderOrder: 40, depthWrite: false).
 * - Red translucent boxes: static obstacle colliders (walls, baked shell, fixtures)
 * - Green floor tiles: WalkableGrid cells
 * - Blue wireframes: 6 interactive business trigger zones
 * - Orange polyline: live A* navigation path
 * - Player capsule ring: flashes bright orange-red during active wall/obstacle sliding
 */

import * as THREE from 'three';
import {
  PLAYER_CAPSULE_RADIUS,
  STATIC_COLLIDERS,
  TRIGGER_ZONES,
} from './colliders.ts';
import type { NavPoint, WalkableGrid } from './navGrid.ts';

const L4_RENDER_ORDER = 40;

export function shouldEnableColliderDebugFromUrl(
  search: string = typeof window !== 'undefined' ? window.location.search : '',
): boolean {
  const params = new URLSearchParams(search);
  const val = params.get('debug');
  return val === 'colliders' || val === '1' || val === 'true';
}

export class ColliderDebugOverlay {
  readonly group = new THREE.Group();

  private readonly navGrid: WalkableGrid;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private pathLine: THREE.Line;
  private pathGeo: THREE.BufferGeometry;
  private capsuleRing: THREE.Mesh;
  private capsuleMat: THREE.MeshBasicMaterial;
  private visible = false;

  constructor(navGrid: WalkableGrid, initialVisible: boolean = false) {
    this.navGrid = navGrid;
    this.group.name = 'FLEUR_ColliderDebugOverlay';
    this.group.renderOrder = L4_RENDER_ORDER;

    this.buildObstacles();
    this.buildWalkableTiles();
    this.buildTriggerZones();

    // Live A* path polyline (orange)
    this.pathGeo = new THREE.BufferGeometry();
    const pathMat = new THREE.LineBasicMaterial({
      color: 0xff9500,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      depthTest: false,
    });
    this.pathLine = new THREE.Line(this.pathGeo, pathMat);
    this.pathLine.renderOrder = L4_RENDER_ORDER + 2;
    this.pathLine.frustumCulled = false;
    this.pathLine.raycast = () => {};
    this.group.add(this.pathLine);
    this.disposables.push(this.pathGeo, pathMat);

    // Player capsule projection ring
    const ringGeo = new THREE.RingGeometry(
      PLAYER_CAPSULE_RADIUS - 0.035,
      PLAYER_CAPSULE_RADIUS,
      28,
    );
    ringGeo.rotateX(-Math.PI / 2);
    this.capsuleMat = new THREE.MeshBasicMaterial({
      color: 0x007aff,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.capsuleRing = new THREE.Mesh(ringGeo, this.capsuleMat);
    this.capsuleRing.renderOrder = L4_RENDER_ORDER + 2;
    this.capsuleRing.raycast = () => {};
    this.group.add(this.capsuleRing);
    this.disposables.push(ringGeo, this.capsuleMat);

    this.setVisible(initialVisible);
  }

  private buildObstacles(): void {
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0xff3b30,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    });
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0xff3b30,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.disposables.push(fillMat, edgeMat);

    for (let i = 0; i < STATIC_COLLIDERS.length; i++) {
      const c = STATIC_COLLIDERS[i];
      const h = Math.min(c.height, 2.2);
      const boxGeo = new THREE.BoxGeometry(c.halfW * 2, h, c.halfD * 2);
      const mesh = new THREE.Mesh(boxGeo, fillMat);
      mesh.position.set(c.cx, h * 0.5, c.cz);
      mesh.rotation.y = c.rotY;
      mesh.renderOrder = L4_RENDER_ORDER;
      mesh.raycast = () => {};

      const edgeGeo = new THREE.EdgesGeometry(boxGeo);
      const wire = new THREE.LineSegments(edgeGeo, edgeMat);
      wire.position.copy(mesh.position);
      wire.rotation.copy(mesh.rotation);
      wire.renderOrder = L4_RENDER_ORDER + 1;
      wire.raycast = () => {};

      this.group.add(mesh, wire);
      this.disposables.push(boxGeo, edgeGeo);
    }
  }

  private buildWalkableTiles(): void {
    const cells = this.navGrid.getWalkableCells();
    if (cells.length === 0) return;

    const tileSize = this.navGrid.cellSize * 0.82;
    const tileGeo = new THREE.PlaneGeometry(tileSize, tileSize);
    tileGeo.rotateX(-Math.PI / 2);
    const tileMat = new THREE.MeshBasicMaterial({
      color: 0x34c759,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const inst = new THREE.InstancedMesh(tileGeo, tileMat, cells.length);
    inst.renderOrder = L4_RENDER_ORDER - 1;
    inst.raycast = () => {};

    const dummy = new THREE.Object3D();
    for (let i = 0; i < cells.length; i++) {
      dummy.position.set(cells[i].x, 0.012, cells[i].z);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;

    this.group.add(inst);
    this.disposables.push(tileGeo, tileMat);
  }

  private buildTriggerZones(): void {
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0x007aff,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.disposables.push(edgeMat);

    for (let i = 0; i < TRIGGER_ZONES.length; i++) {
      const t = TRIGGER_ZONES[i];
      const w = t.maxX - t.minX;
      const d = t.maxZ - t.minZ;
      const h = 0.35;
      const boxGeo = new THREE.BoxGeometry(w, h, d);
      const edgeGeo = new THREE.EdgesGeometry(boxGeo);
      const wire = new THREE.LineSegments(edgeGeo, edgeMat);
      wire.position.set((t.minX + t.maxX) * 0.5, h * 0.5 + 0.01, (t.minZ + t.maxZ) * 0.5);
      wire.renderOrder = L4_RENDER_ORDER + 1;
      wire.raycast = () => {};
      this.group.add(wire);
      this.disposables.push(boxGeo, edgeGeo);
    }
  }

  isVisible(): boolean {
    return this.visible;
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.group.visible = visible;
  }

  toggle(): boolean {
    this.setVisible(!this.visible);
    return this.visible;
  }

  /** Attaches keyboard shortcut (`C` key) and returns a cleanup disposer. */
  bindKeyboardToggle(): () => void {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'c' || e.key === 'C') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        this.toggle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }

  /** Updates live player ring color/position and active A* path polyline. */
  update(
    playerX: number,
    playerY: number,
    playerZ: number,
    blocked: boolean,
    activePath: readonly NavPoint[],
  ): void {
    if (!this.visible) return;

    this.capsuleRing.position.set(playerX, playerY + 0.025, playerZ);
    this.capsuleMat.color.setHex(blocked ? 0xff4500 : 0x007aff);

    if (activePath.length === 0) {
      this.pathLine.visible = false;
      return;
    }

    const pts = new Float32Array((activePath.length + 1) * 3);
    pts[0] = playerX;
    pts[1] = playerY + 0.06;
    pts[2] = playerZ;
    for (let i = 0; i < activePath.length; i++) {
      const o = (i + 1) * 3;
      pts[o] = activePath[i].x;
      pts[o + 1] = 0.06;
      pts[o + 2] = activePath[i].z;
    }
    this.pathGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.pathGeo.computeBoundingSphere();
    this.pathLine.visible = true;
  }

  dispose(): void {
    for (let i = 0; i < this.disposables.length; i++) {
      this.disposables[i].dispose();
    }
    this.group.clear();
  }
}
