import * as THREE from 'three';
import type { BenchLayout, BenchMode, LayoutFixture } from '../types';
import type { EcsWorld } from '../ecs/world';
import { type BenchAssetLoader, disposeObjectSubtree } from './loader';

const DEG2RAD = Math.PI / 180;

export async function fetchBenchLayout(): Promise<BenchLayout> {
  const resp = await fetch('/studio/benchmarks/layout-f1-bench.json', { cache: 'no-store' });
  if (!resp.ok) throw new Error(`Failed to fetch layout JSON: HTTP ${resp.status}`);
  return (await resp.json()) as BenchLayout;
}

function tuneMaterialForMode(mat: THREE.Material, mode: BenchMode, isStaticArch: boolean, mesh?: THREE.Mesh): void {
  const std = mat as THREE.MeshStandardMaterial;
  if (!std.isMeshStandardMaterial) return;
  const isGlass = /glass|vitrine|display_glass/i.test(std.name) || (std.transparent && std.opacity < 0.85);
  if (isGlass && mesh) {
    // Transparent display glass layer above lashes (20) and wet cornea domes (25)
    mesh.renderOrder = 30;
  }
  if (isStaticArch) {
    // Soften overly bright cool-white plaster/floor into warm #EFEAE0 stone tone
    if (/plaster|wall|floor|limestone|stone|ceil/i.test(std.name) || (!isGlass && std.color.r > 0.88 && std.color.g > 0.88 && std.color.b > 0.86)) {
      std.color.multiply(new THREE.Color(0xefeae0));
    }
    if (std.roughness < 0.35 && !/glass|mirror|brass|gold|chrome|metal/i.test(std.name)) {
      std.roughness = 0.76;
    }
  }
  if (mode === 'enhanced') {
    const phys = mat as THREE.MeshPhysicalMaterial;
    if (phys.isMeshPhysicalMaterial && 'diffuseRoughness' in phys) {
      if (!/glass|mirror|brass|gold|metal/i.test(phys.name)) {
        phys.diffuseRoughness = 0.55;
      }
    }
  }
}

function stripTrianglesInBox(mesh: THREE.Mesh, box: THREE.Box3): number {
  const geo = mesh.geometry;
  const posAttr = geo.attributes.position;
  if (!posAttr) return 0;
  mesh.updateWorldMatrix(true, false);
  const matWorld = mesh.matrixWorld;
  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const centroid = new THREE.Vector3();
  const index = geo.index;
  const triCount = index ? Math.floor(index.count / 3) : Math.floor(posAttr.count / 3);
  if (triCount === 0) return 0;

  const keptIndices: number[] = [];
  let removed = 0;
  for (let t = 0; t < triCount; t++) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    v0.fromBufferAttribute(posAttr, i0).applyMatrix4(matWorld);
    v1.fromBufferAttribute(posAttr, i1).applyMatrix4(matWorld);
    v2.fromBufferAttribute(posAttr, i2).applyMatrix4(matWorld);
    centroid.copy(v0).add(v1).add(v2).multiplyScalar(1 / 3);
    if (box.containsPoint(centroid)) {
      removed++;
    } else {
      keptIndices.push(i0, i1, i2);
    }
  }
  if (removed > 0) {
    geo.setIndex(keptIndices);
    geo.computeBoundingSphere();
  }
  return removed;
}

export function hideShellObstructionsForPolish(shellRoot: THREE.Object3D): {
  hiddenNodes: string[];
  strippedTrisByMesh: Record<string, number>;
} {
  const hiddenNodes: string[] = [];
  const strippedTrisByMesh: Record<string, number> = {};
  const islandZone = new THREE.Box3(new THREE.Vector3(-1.6, 0.6, -1.5), new THREE.Vector3(1.6, 1.5, 1.5));

  shellRoot.updateMatrixWorld(true);
  shellRoot.traverse((obj) => {
    const name = obj.name || '';
    // Hide all baked island/stack/tray/vase/chandelier remnants while preserving floor, walls, arches, windows & far counter
    if (/island|folded|tray|shirt|vase|stack|platter|dish|chandelier|niche_centerbag|topstack/i.test(name)) {
      obj.visible = false;
      hiddenNodes.push(name);
      return;
    }
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const matNames = mats.map((m) => m?.name || '').join(',');
    // Hide baked white marble center island plinth
    if (/calacattamarble/i.test(matNames) && /mainshell/i.test(mesh.parent?.name || name)) {
      mesh.visible = false;
      hiddenNodes.push(`${name || 'mesh'}[${matNames}]`);
      return;
    }
    // Strip any merged island tray/folded remnants whose centroid lies inside the central island zone
    if (!/oakherringbone|ceilingplaster|mirror/i.test(matNames)) {
      const removed = stripTrianglesInBox(mesh, islandZone);
      if (removed > 0) {
        strippedTrisByMesh[`${name || 'mesh'}[${matNames}]`] = removed;
      }
    }
  });
  console.info('[polish] hidden shell nodes:', hiddenNodes, 'strippedTris:', strippedTrisByMesh);
  return { hiddenNodes, strippedTrisByMesh };
}

export function createPolishRulerGroup(centerX = 0, centerZ = 0.25): THREE.Group {
  const group = new THREE.Group();
  group.name = 'polish_floor_ruler';
  const matMajor = new THREE.LineBasicMaterial({ color: 0xb89b6a, transparent: true, opacity: 0.58 });
  const matAxis = new THREE.LineBasicMaterial({ color: 0x9c7f4c, transparent: true, opacity: 0.85 });
  const gridPts: THREE.Vector3[] = [];
  const axisPts: THREE.Vector3[] = [];
  const y = 0.002;
  const half = 1.5;
  // 0.5m muted-gold verification grid (3.0m x 3.0m centered under character)
  for (let i = -3; i <= 3; i++) {
    const d = i * 0.5;
    if (i === 0) {
      axisPts.push(new THREE.Vector3(centerX - half, y, centerZ), new THREE.Vector3(centerX + half, y, centerZ));
      axisPts.push(new THREE.Vector3(centerX, y, centerZ - half), new THREE.Vector3(centerX, y, centerZ + half));
    } else {
      gridPts.push(new THREE.Vector3(centerX - half, y, centerZ + d), new THREE.Vector3(centerX + half, y, centerZ + d));
      gridPts.push(new THREE.Vector3(centerX + d, y, centerZ - half), new THREE.Vector3(centerX + d, y, centerZ + half));
    }
  }
  const gridLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(gridPts), matMajor);
  const axisLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(axisPts), matAxis);
  gridLines.renderOrder = 2;
  axisLines.renderOrder = 3;
  group.add(gridLines, axisLines);
  return group;
}

export async function loadShellPhase1(
  loader: BenchAssetLoader,
  layout: BenchLayout,
  scene: THREE.Scene,
  world: EcsWorld,
  mode: BenchMode,
): Promise<THREE.Group> {
  const url = `/assets-bench/${layout.shell.file}`;
  const { gltf } = await loader.loadGltf('shell', url, 1);
  const root = gltf.scene;
  root.name = 'fleur_shell_v3';
  root.position.set(...layout.shell.position);
  root.rotation.y = layout.shell.rotationYDeg * DEG2RAD;
  root.scale.setScalar(layout.shell.scale);

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    // Static transform optimization for r188
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) tuneMaterialForMode(m, mode, true, mesh);
  });

  scene.add(root);
  root.updateMatrixWorld(true);
  const eid = world.createEntity();
  world.transforms.set(eid, { object: root, static: true });
  return root;
}

export interface LoadedFixtureMap {
  group: THREE.Group;
  byId: Map<string, THREE.Object3D>;
}

export async function loadFixturesPhase2(
  loader: BenchAssetLoader,
  layout: BenchLayout,
  scene: THREE.Scene,
  world: EcsWorld,
  mode: BenchMode,
): Promise<LoadedFixtureMap> {
  const fixturesGroup = new THREE.Group();
  fixturesGroup.name = 'fleur_fixtures';
  const byId = new Map<string, THREE.Object3D>();
  const enabled: LayoutFixture[] = layout.fixtures.filter((f) => f.enabledInBakeoff !== false);

  const results = await Promise.allSettled(
    enabled.map(async (fx) => {
      const { gltf } = await loader.loadGltf(fx.id, `/assets-bench/${fx.file}`, 2);
      return { fx, obj: gltf.scene };
    }),
  );

  for (const res of results) {
    if (res.status !== 'fulfilled') continue;
    const { fx, obj } = res.value;
    obj.name = fx.id;
    obj.position.set(...fx.position);
    obj.rotation.y = fx.rotationYDeg * DEG2RAD;
    obj.scale.setScalar(fx.scale);

    const isRug = fx.id.includes('rug');
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = !isRug;
      mesh.receiveShadow = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) tuneMaterialForMode(m, mode, false, mesh);
    });

    fixturesGroup.add(obj);
    obj.updateMatrixWorld(true);
    byId.set(fx.id, obj);

    const eid = world.createEntity();
    world.transforms.set(eid, { object: obj, static: true });
  }

  scene.add(fixturesGroup);
  return { group: fixturesGroup, byId };
}

export interface GarmentCatalogState {
  group: THREE.Group;
  cycleIndex: number;
  swapCycle(): Promise<void>;
  dispose(): void;
}

const GARMENT_FILES = [
  { id: 'cat_shirt', file: 'garments/cat_shirt.glb', pick: ['Var_Shirt', 'Var_Knit', 'Var_Polo', 'Var_Tee'] },
  { id: 'cat_coat', file: 'garments/cat_coat.glb', pick: ['Var_BlazerSingle', 'Var_Trench', 'Var_WoolOvercoat', 'Var_Cardigan'] },
  { id: 'cat_bag', file: 'garments/cat_bag.glb', pick: ['Var_Kelly', 'Var_Tote', 'Var_Saddle', 'Var_ChainFlap'] },
] as const;

function extractVariantClone(root: THREE.Object3D, variantName: string): THREE.Object3D | null {
  const found = root.getObjectByName(variantName);
  if (!found) return null;
  const clone = found.clone(true);
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, 0, 0);
  clone.scale.set(1, 1, 1);
  clone.visible = true;
  return clone;
}

function groundObjectAt(obj: THREE.Object3D, x: number, supportY: number, z: number, rotYDeg: number, scale: number): void {
  obj.scale.setScalar(scale);
  obj.rotation.set(0, rotYDeg * DEG2RAD, 0);
  obj.position.set(x, 0, z);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  if (isFinite(box.min.y)) {
    obj.position.y += supportY - box.min.y;
  } else {
    obj.position.y = supportY;
  }
  obj.updateMatrixWorld(true);
}

function hangObjectAt(obj: THREE.Object3D, x: number, railTopY: number, z: number, rotYDeg: number, scale: number): void {
  obj.scale.setScalar(scale);
  obj.rotation.set(0, rotYDeg * DEG2RAD, 0);
  obj.position.set(x, 0, z);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  if (isFinite(box.max.y)) {
    obj.position.y += railTopY - box.max.y;
  } else {
    obj.position.y = railTopY - 0.6;
  }
  obj.updateMatrixWorld(true);
}

function applyGarmentProps(obj: THREE.Object3D, mode: BenchMode): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) tuneMaterialForMode(m, mode, false, mesh);
  });
}

export async function loadGarmentsPhase3(
  loader: BenchAssetLoader,
  scene: THREE.Scene,
  world: EcsWorld,
  fixtures: LoadedFixtureMap,
  mode: BenchMode,
): Promise<GarmentCatalogState> {
  const group = new THREE.Group();
  group.name = 'fleur_garments_phase3';
  scene.add(group);

  // Measure actual table surface heights from loaded fixtures so nothing floats or clips
  const atelierObj = fixtures.byId.get('fx_atelier_design_table_placeholder');
  const atelierTopY = atelierObj ? Math.min(new THREE.Box3().setFromObject(atelierObj).max.y, 0.92) : 0.88;
  const rackObj = fixtures.byId.get('fx_arch_rack_powerwall');
  const rackRailY = rackObj ? Math.min(new THREE.Box3().setFromObject(rackObj).max.y * 0.78, 1.62) : 1.58;
  const dblRackObj = fixtures.byId.get('fx_double_rack_front_right');
  const dblRackRailY = dblRackObj ? Math.min(new THREE.Box3().setFromObject(dblRackObj).max.y * 0.88, 1.52) : 1.48;

  const catalogRoots = new Map<string, THREE.Object3D>();
  const spawned: THREE.Object3D[] = [];
  let cycleIndex = 0;

  const results = await Promise.allSettled(
    GARMENT_FILES.map(async (g) => {
      const { gltf } = await loader.loadGltf(g.id, `/assets-bench/${g.file}`, 3);
      return { id: g.id, scene: gltf.scene };
    }),
  );

  for (const r of results) {
    if (r.status === 'fulfilled') {
      catalogRoots.set(r.value.id, r.value.scene);
    }
  }

  const rebuildActiveSet = (idx: number): void => {
    for (const prev of spawned) {
      group.remove(prev);
      disposeObjectSubtree(prev);
    }
    spawned.length = 0;

    const shirtRoot = catalogRoots.get('cat_shirt');
    const coatRoot = catalogRoots.get('cat_coat');
    const bagRoot = catalogRoots.get('cat_bag');

    // Power wall arch rack garments (clean spacing, no overlap)
    if (shirtRoot) {
      const s1 = GARMENT_FILES[0].pick[idx % GARMENT_FILES[0].pick.length];
      const o1 = extractVariantClone(shirtRoot, s1);
      if (o1) {
        applyGarmentProps(o1, mode);
        hangObjectAt(o1, -0.34, rackRailY, -4.55, 0, 0.92);
        group.add(o1);
        spawned.push(o1);
      }
      const s2 = GARMENT_FILES[0].pick[(idx + 1) % GARMENT_FILES[0].pick.length];
      const o2 = extractVariantClone(shirtRoot, s2);
      if (o2) {
        applyGarmentProps(o2, mode);
        hangObjectAt(o2, 0.34, rackRailY, -4.55, 0, 0.92);
        group.add(o2);
        spawned.push(o2);
      }
    }

    // Coats on front-right double rack
    if (coatRoot) {
      const c1 = GARMENT_FILES[1].pick[idx % GARMENT_FILES[1].pick.length];
      const o1 = extractVariantClone(coatRoot, c1);
      if (o1) {
        applyGarmentProps(o1, mode);
        hangObjectAt(o1, 3.65, dblRackRailY, 2.75, -18, 0.88);
        group.add(o1);
        spawned.push(o1);
      }
      const c2 = GARMENT_FILES[1].pick[(idx + 1) % GARMENT_FILES[1].pick.length];
      const o2 = extractVariantClone(coatRoot, c2);
      if (o2) {
        applyGarmentProps(o2, mode);
        hangObjectAt(o2, 4.18, dblRackRailY, 2.95, -18, 0.88);
        group.add(o2);
        spawned.push(o2);
      }
    }

    // Bags on sunlit atelier display table (grounded flush on tabletop)
    if (bagRoot) {
      const b1 = GARMENT_FILES[2].pick[idx % GARMENT_FILES[2].pick.length];
      const o1 = extractVariantClone(bagRoot, b1);
      if (o1) {
        applyGarmentProps(o1, mode);
        groundObjectAt(o1, 3.92, atelierTopY, -0.36, -65, 0.9);
        group.add(o1);
        spawned.push(o1);
      }
      const b2 = GARMENT_FILES[2].pick[(idx + 1) % GARMENT_FILES[2].pick.length];
      const o2 = extractVariantClone(bagRoot, b2);
      if (o2) {
        applyGarmentProps(o2, mode);
        groundObjectAt(o2, 3.98, atelierTopY, 0.34, -105, 0.88);
        group.add(o2);
        spawned.push(o2);
      }
    }
  };

  rebuildActiveSet(0);

  const eid = world.createEntity();
  world.garmentSlots.set(eid, {
    groupId: 'phase3_catalog_garments',
    variantNames: GARMENT_FILES[0].pick.slice(),
    variantObjects: spawned,
    activeIndex: 0,
  });

  return {
    group,
    get cycleIndex() {
      return cycleIndex;
    },
    async swapCycle(): Promise<void> {
      cycleIndex = (cycleIndex + 1) % 4;
      // Force reload/dispose cycle for honest leak-slope testing
      const fresh = await loader.loadGltf(`cat_bag_swap_${cycleIndex}`, `/assets-bench/garments/cat_bag.glb`, 3);
      const oldBag = catalogRoots.get('cat_bag');
      catalogRoots.set('cat_bag', fresh.gltf.scene);
      rebuildActiveSet(cycleIndex);
      if (oldBag && oldBag !== fresh.gltf.scene) {
        disposeObjectSubtree(oldBag);
      }
    },
    dispose(): void {
      for (const prev of spawned) {
        group.remove(prev);
        disposeObjectSubtree(prev);
      }
      spawned.length = 0;
      for (const root of catalogRoots.values()) {
        disposeObjectSubtree(root);
      }
      catalogRoots.clear();
    },
  };
}
