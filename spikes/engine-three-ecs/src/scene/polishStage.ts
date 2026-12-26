import * as THREE from 'three';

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
