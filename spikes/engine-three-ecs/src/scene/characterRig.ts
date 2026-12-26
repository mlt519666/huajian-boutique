import * as THREE from 'three';
import type { AnimStateName, BenchMode } from '../types';
import type { FaceRigComponent } from '../ecs/world';

export function stripMixamoPrefix(name: string): string {
  // Handle both raw glTF "mixamorig:LeftFoot" and Three.js sanitized "mixamorigLeftFoot"
  return name.replace(/^mixamorig:?/i, '');
}

export function retargetClipToSkeleton(clip: THREE.AnimationClip, targetRoot: THREE.Object3D): THREE.AnimationClip {
  const nodeMap = new Map<string, string>();
  targetRoot.traverse((obj) => {
    if (obj.name) {
      nodeMap.set(obj.name, obj.name);
      nodeMap.set(stripMixamoPrefix(obj.name), obj.name);
    }
  });

  const tracks: THREE.KeyframeTrack[] = [];
  for (const track of clip.tracks) {
    const dotIdx = track.name.indexOf('.');
    if (dotIdx <= 0) continue;
    const rawBone = track.name.slice(0, dotIdx);
    const prop = track.name.slice(dotIdx);
    const matchedBone = nodeMap.get(rawBone) ?? nodeMap.get(stripMixamoPrefix(rawBone));
    if (!matchedBone) continue;

    const cloned = track.clone();
    // Strip horizontal root motion from Hips.position to guarantee in-place playback
    if (stripMixamoPrefix(matchedBone) === 'Hips' && prop === '.position') {
      const vals = cloned.values as Float32Array;
      for (let i = 0; i < vals.length; i += 3) {
        vals[i] = 0;
        vals[i + 2] = 0;
      }
    }
    cloned.name = `${matchedBone}${prop}`;
    tracks.push(cloned);
  }

  return new THREE.AnimationClip(`${clip.name}_retargeted`, clip.duration, tracks);
}

export function findBone(root: THREE.Object3D, candidates: string[]): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (found) return;
    const clean = stripMixamoPrefix(obj.name).toLowerCase();
    for (const c of candidates) {
      if (clean === c.toLowerCase()) {
        found = obj;
        return;
      }
    }
  });
  return found;
}

function upgradeToWarmPorcelainSkin(std: THREE.MeshStandardMaterial, isEnhanced: boolean): THREE.MeshPhysicalMaterial {
  const phys = std instanceof THREE.MeshPhysicalMaterial
    ? std
    : new THREE.MeshPhysicalMaterial({
        name: std.name,
        color: std.color.clone(),
        map: std.map,
        normalMap: std.normalMap,
        normalScale: std.normalScale.clone(),
        roughnessMap: std.roughnessMap,
        metalnessMap: std.metalnessMap,
        aoMap: std.aoMap,
        aoMapIntensity: std.aoMapIntensity,
        emissive: std.emissive.clone(),
        emissiveMap: std.emissiveMap,
        emissiveIntensity: std.emissiveIntensity,
        side: std.side,
      });

  // Enforce low-oil soft porcelain skin response (no plastic specular shine)
  phys.roughness = Math.max(std.roughness ?? 0.62, 0.56);
  phys.metalness = 0.0;
  phys.envMapIntensity = 0.55;
  phys.sheen = isEnhanced ? 0.34 : 0.24;
  phys.sheenRoughness = 0.78;
  phys.sheenColor = new THREE.Color(0xffd7be);
  if (isEnhanced && 'diffuseRoughness' in phys) {
    phys.diffuseRoughness = 0.45;
  }
  phys.needsUpdate = true;
  return phys;
}

export function tuneCharacterMaterials(root: THREE.Object3D, mode: BenchMode): void {
  const isEnhanced = mode === 'enhanced';
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
      mesh.frustumCulled = false;
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const hasOpacityLayer = mats.some((m) => /opacity/i.test(m?.name || ''));
    if (hasOpacityLayer) {
      mesh.renderOrder = 20;
    }

    const upgraded = mats.map((mat) => {
      const name = mat.name || '';
      const std = mat as THREE.MeshStandardMaterial;
      if (!std.isMeshStandardMaterial) return mat;

      // Wet glossy cornea for Wolf3D_Eye (clear catchlight from RoomEnvironment IBL)
      if (/wolf3d_eye|eye(?:ball|cornea)/i.test(name)) {
        const eyeMat = mat instanceof THREE.MeshPhysicalMaterial
          ? mat
          : new THREE.MeshPhysicalMaterial({
              name: std.name,
              color: std.color.clone(),
              map: std.map,
              normalMap: std.normalMap,
            });
        eyeMat.roughness = 0.06;
        eyeMat.metalness = 0.0;
        eyeMat.roughnessMap = null;
        eyeMat.ior = 1.4;
        eyeMat.clearcoat = 1.0;
        eyeMat.clearcoatRoughness = 0.03;
        eyeMat.envMapIntensity = 2.0;
        eyeMat.needsUpdate = true;
        return eyeMat;
      }

      // L2 cutout layer for lashes/brows/hair opacity (0.35 balances thin lashes against edge flicker)
      if (/opacity/i.test(name)) {
        std.alphaTest = 0.35;
        std.transparent = false;
        std.depthWrite = true;
        std.side = THREE.DoubleSide;
        std.roughness = Math.max(std.roughness ?? 0.65, 0.58);
        std.needsUpdate = true;
        return std;
      }

      // Warm porcelain skin response for Sophia/Mei/Kenji/Hero head & body
      if (/f020_head|f020_body|f003_head|f003_body|wolf3d_skin|wolf3d_body/i.test(name)) {
        return upgradeToWarmPorcelainSkin(std, isEnhanced);
      }

      if (isEnhanced && /fabric|outfit/i.test(name)) {
        const phys = mat as THREE.MeshPhysicalMaterial;
        if (phys.isMeshPhysicalMaterial && 'diffuseRoughness' in phys) {
          phys.diffuseRoughness = 0.65;
        }
      }

      return mat;
    });

    mesh.material = Array.isArray(mesh.material) ? upgraded : upgraded[0];
  });
}

export function buildFaceRigComponent(charId: string, root: THREE.Object3D): FaceRigComponent {
  const meshes: FaceRigComponent['meshes'] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
    const dict = mesh.morphTargetDictionary;
    const getIdx = (...keys: string[]): number => {
      for (const k of keys) {
        if (k in dict) return dict[k];
      }
      return -1;
    };
    const blinkLeftIdx = getIdx('eyeBlinkLeft', 'EyeBlinkLeft');
    const blinkRightIdx = getIdx('eyeBlinkRight', 'EyeBlinkRight');
    const eyesClosedIdx = getIdx('eyesClosed', 'EyesClosed');
    const lookLeftIdx = getIdx('eyeLookInLeft', 'eyeLookOutRight');
    const lookRightIdx = getIdx('eyeLookOutLeft', 'eyeLookInRight');
    const lookUpIdx = getIdx('eyeLookUpLeft', 'eyesLookUp');
    const lookDownIdx = getIdx('eyeLookDownLeft', 'eyesLookDown');
    const smileIdx = getIdx('mouthSmile', 'mouthSmileLeft');
    const smileRightIdx = getIdx('mouthSmileRight');
    if (blinkLeftIdx >= 0 || blinkRightIdx >= 0 || eyesClosedIdx >= 0 || smileIdx >= 0 || smileRightIdx >= 0) {
      meshes.push({
        mesh,
        blinkLeftIdx,
        blinkRightIdx,
        eyesClosedIdx,
        lookLeftIdx,
        lookRightIdx,
        lookUpIdx,
        lookDownIdx,
        smileIdx,
        smileRightIdx,
      });
    }
  });

  return {
    charId,
    meshes,
    nextBlinkAt: 1.6 + (charId.length % 3) * 0.85,
    blinkElapsed: 0,
    blinkDuration: 0.16,
    blinking: false,
    forcedBlinkTimer: 0,
    gazeYaw: 0,
    gazePitch: 0,
    nextGazeAt: 2.0,
    overrideSmile: null,
    overrideBlink: null,
    corneaRig: null,
  };
}

export function pickBuiltInClip(clips: THREE.AnimationClip[], kind: AnimStateName): THREE.AnimationClip | null {
  const regex =
    kind === 'idle' ? /idle/i :
    kind === 'walk' ? /walk/i :
    kind === 'run' ? /run/i :
    /talk/i;
  return clips.find((c) => regex.test(c.name)) ?? null;
}
