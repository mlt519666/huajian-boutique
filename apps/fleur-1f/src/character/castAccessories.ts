/**
 * castAccessories.ts — Lightweight procedural signature accessories for Cast 03 & 04 (< 0.05 MiB VRAM):
 * - 04 VIP Sophia: structured deep navy-blue Kelly handbag (#1c2b40) with brass clasp on LeftHand
 * - 03 Sweet Guest Mei: delicate ultra-thin gold-rimmed round literary glasses (#c5a46b) on Head
 */
import * as THREE from 'three';
import { stripBonePrefix } from './meshCharacter.ts';

function findBoneAny(root: THREE.Object3D, names: string[]): THREE.Object3D | null {
  let hit: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (hit) return;
    const clean = stripBonePrefix(obj.name).toLowerCase();
    for (const n of names) {
      if (clean === n.toLowerCase()) { hit = obj; return; }
    }
  });
  return hit;
}

/** Attaches a structured deep-navy Kelly leather handbag with brushed brass clasp to LeftHand bone. */
export function attachVipKellyBag(root: THREE.Object3D): THREE.Group | null {
  const hand = findBoneAny(root, ['LeftHand']);
  if (!hand) return null;
  root.updateMatrixWorld(true);

  const bag = new THREE.Group();
  bag.name = 'vip04_navy_kelly_bag';

  const leatherMat = new THREE.MeshPhysicalMaterial({
    color: 0x1c2b40,
    roughness: 0.42,
    metalness: 0.04,
    clearcoat: 0.25,
    clearcoatRoughness: 0.45,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc5a46b,
    metalness: 0.88,
    roughness: 0.24,
  });

  // Tapered Kelly body (compact quiet-luxury proportions: 28cm x 21cm x 11cm)
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.20, 0.26), leatherMat);
  body.position.set(0, -0.175, 0);
  body.castShadow = true;

  // Front flap & crisp gold turn-lock clasp
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.075, 0.264), leatherMat);
  flap.position.set(0, -0.112, 0);
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.036), brassMat);
  clasp.position.set(0.060, -0.132, 0);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.20), leatherMat);
  strap.position.set(0.056, -0.132, 0);

  // Curved top handle wrapped around wrist/fingers
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.0085, 8, 20, Math.PI), leatherMat);
  handle.rotation.y = Math.PI / 2;
  handle.position.set(0, -0.072, 0);

  bag.add(body, flap, clasp, strap, handle);

  // Compute bone-local orientation so bag hangs naturally vertical toward -Y regardless of hand pose
  const invBoneMat = hand.matrixWorld.clone().invert();
  const handWorld = new THREE.Vector3();
  hand.getWorldPosition(handWorld);
  const hangOffsetW = new THREE.Vector3(0.02, -0.01, 0.0);
  const rq = new THREE.Quaternion();
  root.getWorldQuaternion(rq);
  const bq = new THREE.Quaternion();
  hand.getWorldQuaternion(bq);
  bag.position.copy(handWorld.add(hangOffsetW).applyMatrix4(invBoneMat));
  bag.quaternion.copy(bq.invert().multiply(rq));

  hand.add(bag);
  return bag;
}

/** Attaches ultra-thin gold-rimmed round literary glasses anchored between LeftEye & RightEye on Head. */
export function attachLiteraryGlasses(root: THREE.Object3D): THREE.Group | null {
  const head = findBoneAny(root, ['Head']);
  const leftEye = findBoneAny(root, ['LeftEye']);
  const rightEye = findBoneAny(root, ['RightEye']);
  if (!head || !leftEye || !rightEye) return null;

  root.updateMatrixWorld(true);
  const leW = new THREE.Vector3();
  const reW = new THREE.Vector3();
  leftEye.getWorldPosition(leW);
  rightEye.getWorldPosition(reW);
  const midW = leW.clone().add(reW).multiplyScalar(0.5);
  const halfGap = Math.max(0.026, leW.distanceTo(reW) * 0.5);

  const rq = new THREE.Quaternion();
  root.getWorldQuaternion(rq);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rq).normalize();

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xc5a46b,
    metalness: 0.90,
    roughness: 0.22,
  });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.08,
    roughness: 0.04,
    metalness: 0,
    clearcoat: 1.0,
    depthWrite: false,
  });

  const g = new THREE.Group();
  g.name = 'guest03_literary_glasses';

  const rimR = 0.0175;
  const rimGeo = new THREE.TorusGeometry(rimR, 0.0012, 8, 28);
  const lensGeo = new THREE.CircleGeometry(rimR - 0.001, 24);
  for (const sign of [-1, 1]) {
    const rim = new THREE.Mesh(rimGeo, goldMat);
    rim.position.set(sign * halfGap, 0, 0);
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.set(sign * halfGap, 0, 0);
    lens.renderOrder = 28;
    g.add(rim, lens);

    // Delicate side temple arm curving gently toward ear
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.0018, 0.0018, 0.112), goldMat);
    temple.position.set(sign * (halfGap + rimR - 0.001), 0.002, -0.056);
    g.add(temple);
  }
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0011, 6, 12, Math.PI), goldMat);
  bridge.position.set(0, 0.002, 0.002);
  g.add(bridge);

  const glassesW = midW.addScaledVector(fwd, 0.024);
  const invHead = head.matrixWorld.clone().invert();
  const hq = new THREE.Quaternion();
  head.getWorldQuaternion(hq);
  g.position.copy(glassesW.applyMatrix4(invHead));
  g.quaternion.copy(hq.invert().multiply(rq));

  head.add(g);
  return g;
}
