import * as THREE from 'three';
import type { GaitClipName, GaitPoseResult } from '../types';
import type { BenchAssetLoader } from './loader';
import { findBone, retargetClipToSkeleton } from './characterRig';

export interface LoadedRunSource {
  clip: THREE.AnimationClip;
  source: 'run_sophia' | 'run_glb' | 'procedural-fallback';
}

function buildProceduralJogClip(targetRoot: THREE.Object3D): THREE.AnimationClip {
  const duration = 0.8;
  const times = [0, 0.2, 0.4, 0.6, 0.8];
  const tracks: THREE.KeyframeTrack[] = [];

  const qFromEuler = (x: number, y: number, z: number): number[] => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'XYZ'));
    return [q.x, q.y, q.z, q.w];
  };

  const addRot = (candidates: string[], eulers: Array<[number, number, number]>): void => {
    const bone = findBone(targetRoot, candidates);
    if (!bone) return;
    const vals: number[] = [];
    for (const [x, y, z] of eulers) vals.push(...qFromEuler(x, y, z));
    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone.name}.quaternion`, times, vals));
  };

  addRot(['LeftUpLeg'], [[0.45, 0, 0], [0.05, 0, 0], [-0.45, 0, 0], [0.1, 0, 0], [0.45, 0, 0]]);
  addRot(['RightUpLeg'], [[-0.45, 0, 0], [0.1, 0, 0], [0.45, 0, 0], [0.05, 0, 0], [-0.45, 0, 0]]);
  addRot(['LeftLeg'], [[-0.25, 0, 0], [-0.75, 0, 0], [-0.55, 0, 0], [-0.95, 0, 0], [-0.25, 0, 0]]);
  addRot(['RightLeg'], [[-0.55, 0, 0], [-0.95, 0, 0], [-0.25, 0, 0], [-0.75, 0, 0], [-0.55, 0, 0]]);
  addRot(['LeftArm'], [[-0.45, 0, 0.2], [0.0, 0, 0.2], [0.55, 0, 0.2], [0.0, 0, 0.2], [-0.45, 0, 0.2]]);
  addRot(['RightArm'], [[0.55, 0, -0.2], [0.0, 0, -0.2], [-0.45, 0, -0.2], [0.0, 0, -0.2], [0.55, 0, -0.2]]);

  return new THREE.AnimationClip('procedural_run_fallback', duration, tracks);
}

/**
 * Safely probes optional run animations (run_sophia.glb -> run.glb -> procedural fallback)
 * without emitting console errors if run_sophia.glb has not been generated yet.
 */
export async function loadOptionalRunClip(
  loader: BenchAssetLoader,
  targetRoot: THREE.Object3D,
): Promise<LoadedRunSource> {
  const tryLoad = async (
    id: string,
    url: string,
    source: 'run_sophia' | 'run_glb',
  ): Promise<LoadedRunSource | null> => {
    try {
      const head = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      if (!head.ok) return null;
      const res = await loader.loadGltf(id, url, 2);
      const raw = res.gltf.animations[0];
      if (!raw) return null;
      return { clip: retargetClipToSkeleton(raw, targetRoot), source };
    } catch {
      return null;
    }
  };

  const sophiaRun = await tryLoad('anim_run_sophia', '/assets-bench/animations/run_sophia.glb', 'run_sophia');
  if (sophiaRun) return sophiaRun;

  const genericRun = await tryLoad('anim_run_glb', '/assets-bench/animations/run.glb', 'run_glb');
  if (genericRun) return genericRun;

  return { clip: buildProceduralJogClip(targetRoot), source: 'procedural-fallback' };
}

export function computeFootGroundMetrics(
  clip: GaitClipName,
  normalizedPhase: number,
  animTimeSec: number,
  root: THREE.Object3D,
  sceneRoot: THREE.Object3D,
  leftFootBone: THREE.Object3D | null,
  rightFootBone: THREE.Object3D | null,
  leftToeBone: THREE.Object3D | null,
  rightToeBone: THREE.Object3D | null,
  soleOffsetM: number,
  source: GaitPoseResult['source'],
): GaitPoseResult {
  // Update entire scene hierarchy after mixer.update(0) so bone world matrices are exact
  sceneRoot.updateMatrixWorld(true);
  const tmp = new THREE.Vector3();

  const sampleSoleY = (footBone: THREE.Object3D | null, toeBone: THREE.Object3D | null): number => {
    let minRaw = Infinity;
    if (toeBone) {
      toeBone.getWorldPosition(tmp);
      minRaw = Math.min(minRaw, tmp.y);
    }
    if (footBone) {
      footBone.getWorldPosition(tmp);
      // Ankle joint sits higher than toe ball; account for heel/ankle offset when foot is angled
      minRaw = Math.min(minRaw, tmp.y - 0.048);
    }
    if (!Number.isFinite(minRaw)) return 0;
    return minRaw - soleOffsetM;
  };

  let leftY = sampleSoleY(leftFootBone, leftToeBone);
  let rightY = sampleSoleY(rightFootBone, rightToeBone);
  let minFootY = Math.min(leftY, rightY);

  // Only shift root vertically if sole genuinely penetrates below floor Y=0 or floats egregiously on idle/walk
  let groundOffsetApplied = 0;
  if (minFootY < -0.002) {
    groundOffsetApplied = -minFootY;
    root.position.y += groundOffsetApplied;
    sceneRoot.updateMatrixWorld(true);
    leftY += groundOffsetApplied;
    rightY += groundOffsetApplied;
    minFootY = Math.min(leftY, rightY);
  } else if ((clip === 'idle' || clip === 'walk') && minFootY > 0.14) {
    groundOffsetApplied = -minFootY;
    root.position.y += groundOffsetApplied;
    sceneRoot.updateMatrixWorld(true);
    leftY += groundOffsetApplied;
    rightY += groundOffsetApplied;
    minFootY = Math.min(leftY, rightY);
  }

  return {
    clip,
    normalizedPhase: Number(normalizedPhase.toFixed(3)),
    animTimeSec: Number(animTimeSec.toFixed(3)),
    leftFootY: Number(leftY.toFixed(4)),
    rightFootY: Number(rightY.toFixed(4)),
    minFootY: Number(minFootY.toFixed(4)),
    leftFootGrounded: leftY <= 0.045,
    rightFootGrounded: rightY <= 0.045,
    groundOffsetApplied: Number(groundOffsetApplied.toFixed(4)),
    source,
  };
}
