/**
 * retargetRig.ts — World-space rest-pose-aware retargeting for heterogeneous Mixamo/Bip01/MPFB2 rigs.
 * Converts local quaternion tracks from any source animation rig (RPM Y-up, etc.) into the exact
 * local frame of any target skeleton (e.g. Hunyuan3D Bip01-permuted Hips or MPFB2 A-pose Hips),
 * and rescales Hips.position delta so feet remain strictly grounded at y = 0.000m.
 */
import * as THREE from 'three';

export function stripBonePrefix(raw: string): string {
  return raw.replace(/^mixamorig:?/i, '');
}

function collectBoneMaps(root: THREE.Object3D): {
  byName: Map<string, THREE.Object3D>;
  worldRest: Map<string, THREE.Quaternion>;
} {
  root.updateMatrixWorld(true);
  const byName = new Map<string, THREE.Object3D>();
  const worldRest = new Map<string, THREE.Quaternion>();
  const q = new THREE.Quaternion();
  root.traverse((o) => {
    if (!o.name) return;
    const clean = stripBonePrefix(o.name);
    byName.set(o.name, o);
    if (!byName.has(clean)) byName.set(clean, o);
    o.getWorldQuaternion(q);
    worldRest.set(clean, q.clone());
  });
  return { byName, worldRest };
}

/**
 * Retargets an external AnimationClip (from `sourceScene`) onto `targetRoot` using world-space
 * delta rotations: `qTgtLocal = inv(qTgtParentWorldRest) * (qSrcWorldAnim * inv(qSrcWorldRest)) * qTgtWorldRest`.
 */
export function retargetClipToRig(
  clip: THREE.AnimationClip,
  targetRoot: THREE.Object3D,
  sourceScene?: THREE.Object3D | null,
): THREE.AnimationClip {
  const tgt = collectBoneMaps(targetRoot);
  const src = sourceScene ? collectBoneMaps(sourceScene) : null;

  // Fallback simple name-match retarget for embedded clips sharing the exact target rig
  if (!src) {
    const tracks: THREE.KeyframeTrack[] = [];
    for (const tr of clip.tracks) {
      const dot = tr.name.indexOf('.');
      if (dot <= 0) continue;
      const bName = tr.name.slice(0, dot);
      const prop = tr.name.slice(dot);
      const target = tgt.byName.get(bName) ?? tgt.byName.get(stripBonePrefix(bName));
      if (!target) continue;
      const cloned = tr.clone();
      if (stripBonePrefix(target.name) === 'Hips' && prop === '.position') {
        const vals = cloned.values as Float32Array;
        for (let i = 0; i < vals.length; i += 3) {
          vals[i] = 0;
          vals[i + 2] = 0;
        }
      }
      cloned.name = `${target.name}${prop}`;
      tracks.push(cloned);
    }
    return new THREE.AnimationClip(`${clip.name}_rt`, clip.duration, tracks);
  }

  const srcHips = src.byName.get('Hips');
  const tgtHips = tgt.byName.get('Hips');
  const srcHipsPos = srcHips ? srcHips.position.clone() : new THREE.Vector3(0, 1.0, 0);
  const tgtHipsPos = tgtHips ? tgtHips.position.clone() : new THREE.Vector3(0, 0.92, 0);
  const hipYScale = srcHipsPos.y > 0.1 ? tgtHipsPos.y / srcHipsPos.y : 1.0;

  // Compute source & target Armature world rotation (in case Hips sits under an Armature node)
  const qSrcW = new THREE.Quaternion();
  const qSrcParentW = new THREE.Quaternion();
  const qTgtW = new THREE.Quaternion();
  const qTgtParentW = new THREE.Quaternion();
  const qTgtParentInv = new THREE.Quaternion();
  const qSrcInv = new THREE.Quaternion();
  const qLocal = new THREE.Quaternion();
  const qSrcAnimW = new THREE.Quaternion();
  const qDeltaW = new THREE.Quaternion();
  const qTgtAnimW = new THREE.Quaternion();
  const qOutLocal = new THREE.Quaternion();

  const tracks: THREE.KeyframeTrack[] = [];
  for (const tr of clip.tracks) {
    const dot = tr.name.indexOf('.');
    if (dot <= 0) continue;
    const rawBone = tr.name.slice(0, dot);
    const prop = tr.name.slice(dot);
    const clean = stripBonePrefix(rawBone);
    const target = tgt.byName.get(rawBone) ?? tgt.byName.get(clean);
    const source = src.byName.get(rawBone) ?? src.byName.get(clean);
    if (!target) continue;

    // Skip non-Hips translation tracks so target proportions never distort
    if (prop === '.position') {
      if (clean !== 'Hips') continue;
      const cloned = tr.clone();
      const vals = cloned.values as Float32Array;
      for (let i = 0; i < vals.length; i += 3) {
        const dy = (vals[i + 1]! - srcHipsPos.y) * hipYScale;
        vals[i] = tgtHipsPos.x;
        vals[i + 1] = tgtHipsPos.y + dy;
        vals[i + 2] = tgtHipsPos.z;
      }
      cloned.name = `${target.name}.position`;
      tracks.push(cloned);
      continue;
    }

    if (prop === '.quaternion' && source) {
      source.getWorldQuaternion(qSrcW);
      if (source.parent) source.parent.getWorldQuaternion(qSrcParentW);
      else qSrcParentW.identity();
      target.getWorldQuaternion(qTgtW);
      if (target.parent) target.parent.getWorldQuaternion(qTgtParentW);
      else qTgtParentW.identity();

      qSrcInv.copy(qSrcW).invert();
      qTgtParentInv.copy(qTgtParentW).invert();

      // Optional automatic A-pose arm relaxation so arms hang naturally beside hips at idle/walk/run
      const qRelax = new THREE.Quaternion();
      if ((clean === 'LeftArm' || clean === 'RightArm') && target.children.length > 0) {
        const forearm = target.children.find((c) => /forearm/i.test(c.name)) ?? target.children[0]!;
        const pArm = new THREE.Vector3();
        const pChild = new THREE.Vector3();
        target.getWorldPosition(pArm);
        forearm.getWorldPosition(pChild);
        const armDir = pChild.sub(pArm);
        if (armDir.lengthSq() > 1e-5) {
          armDir.normalize();
          const down = new THREE.Vector3(0, -1, 0);
          const outwardAngle = Math.acos(THREE.MathUtils.clamp(armDir.dot(down), -1, 1));
          if (outwardAngle > THREE.MathUtils.degToRad(14)) {
            const relaxAxis = new THREE.Vector3().crossVectors(armDir, down);
            if (relaxAxis.lengthSq() > 1e-5) {
              relaxAxis.normalize();
              const targetPull = Math.min(outwardAngle - THREE.MathUtils.degToRad(8), THREE.MathUtils.degToRad(26));
              qRelax.setFromAxisAngle(relaxAxis, targetPull);
            }
          }
        }
      }

      // Convert every keyframe quaternion cleanly via world-space delta (+ optional downward arm relax)
      const vals = new Float32Array(tr.values.length);
      for (let i = 0; i < tr.values.length; i += 4) {
        qLocal.set(tr.values[i]!, tr.values[i + 1]!, tr.values[i + 2]!, tr.values[i + 3]!);
        qSrcAnimW.copy(qSrcParentW).multiply(qLocal);
        qDeltaW.copy(qSrcAnimW).multiply(qSrcInv);
        qTgtAnimW.copy(qDeltaW).multiply(qRelax).multiply(qTgtW);
        qOutLocal.copy(qTgtParentInv).multiply(qTgtAnimW).normalize();
        vals[i] = qOutLocal.x;
        vals[i + 1] = qOutLocal.y;
        vals[i + 2] = qOutLocal.z;
        vals[i + 3] = qOutLocal.w;
      }
      tracks.push(new THREE.QuaternionKeyframeTrack(`${target.name}.quaternion`, tr.times.slice(), vals));
    }
  }

  return new THREE.AnimationClip(`${clip.name}_wdelta`, clip.duration, tracks);
}
