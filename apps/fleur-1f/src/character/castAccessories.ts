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

  // Sculpted beveled tapered trapezoid Kelly body (0.24m base -> 0.20m top, 0.095m depth)
  const trapShape = new THREE.Shape();
  trapShape.moveTo(-0.12, -0.095);
  trapShape.lineTo(0.12, -0.095);
  trapShape.lineTo(0.10, 0.088);
  trapShape.lineTo(-0.10, 0.088);
  trapShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(trapShape, {
    depth: 0.083,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 3,
  });
  bodyGeo.center();
  bodyGeo.rotateY(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, leatherMat);
  body.position.set(0, -0.175, 0);
  body.castShadow = true;

  // Tapered saddle flap overlapping front upper face
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-0.104, -0.036);
  flapShape.lineTo(0.104, -0.036);
  flapShape.lineTo(0.096, 0.032);
  flapShape.lineTo(-0.096, 0.032);
  flapShape.closePath();

  const flapGeo = new THREE.ExtrudeGeometry(flapShape, {
    depth: 0.089,
    bevelEnabled: true,
    bevelThickness: 0.0045,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  flapGeo.center();
  flapGeo.rotateY(Math.PI / 2);
  const flap = new THREE.Mesh(flapGeo, leatherMat);
  flap.position.set(0, -0.118, 0);

  // Twin leather sangles straps + brushed brass turn-lock plaque + miniature hanging padlock
  const sanglesL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, 0.088), leatherMat);
  sanglesL.position.set(0.050, -0.132, -0.050);
  const sanglesR = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, 0.088), leatherMat);
  sanglesR.position.set(0.050, -0.132, 0.050);
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.022, 0.038), brassMat);
  plaque.position.set(0.052, -0.132, 0);
  const turnLock = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.012, 10), brassMat);
  turnLock.rotation.z = Math.PI / 2;
  turnLock.position.set(0.056, -0.132, 0);
  const padlock = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.016, 0.012), brassMat);
  padlock.position.set(0.055, -0.148, 0.008);
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.004, 0.0012, 6, 10, Math.PI), brassMat);
  bail.rotation.y = Math.PI / 2;
  bail.position.set(0.055, -0.140, 0.008);

  // Slender arched rolled-leather top handle & brass bridge brackets
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.0062, 10, 24, Math.PI), leatherMat);
  handle.rotation.y = Math.PI / 2;
  handle.position.set(0, -0.082, 0);
  const anchorL = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.012, 0.012), brassMat);
  anchorL.position.set(0, -0.082, -0.048);
  const anchorR = anchorL.clone();
  anchorR.position.set(0, -0.082, 0.048);

  bag.add(body, flap, sanglesL, sanglesR, plaque, turnLock, padlock, bail, handle, anchorL, anchorR);

  // Compute bone-local orientation so bag hangs naturally vertical toward -Y regardless of hand pose
  const invBoneMat = hand.matrixWorld.clone().invert();
  const handWorld = new THREE.Vector3();
  hand.getWorldPosition(handWorld);
  const hangOffsetW = new THREE.Vector3(0.02, -0.01, 0.0);
  const rq = new THREE.Quaternion();
  root.getWorldQuaternion(rq);
  const bq = new THREE.Quaternion();
  hand.getWorldQuaternion(bq);
  const yawDisplay = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4);
  bag.position.copy(handWorld.add(hangOffsetW).applyMatrix4(invBoneMat));
  bag.quaternion.copy(bq.invert().multiply(rq).multiply(yawDisplay));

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
