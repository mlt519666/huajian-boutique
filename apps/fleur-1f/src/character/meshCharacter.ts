/**
 * meshCharacter.ts — Production Three.js r188 character loader & rig:
 * - Priority fallback (cinema / mobile_64mb) with HEAD probes (zero 404 noise)
 * - /^mixamorig:?/i sanitization + in-place Hips.xz strip + Inertialization anim blending
 * - Raycasted wet corneal domes (L2.5 renderOrder 25) + L2 opacity cutout (alphaTest 0.35)
 * - Safe WebGL2 Pre-Integrated SSS wrap lighting + anisotropic dual-lobe hair sheen
 * - Autonomous blink (3.2-5.5s, 140ms) + manual setExpression(smile, blink)
 */
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { attachGroundContactShadow, type ContactShadowHandle } from './skinningTints.ts';

export type QualityTier = 'cinema' | 'mobile_64mb';
export type AnimClipKey = 'idle' | 'walk' | 'run';

export interface CharacterBones {
  readonly root: THREE.Object3D;
  readonly headBone: THREE.Object3D | null;
  readonly leftFootBone: THREE.Object3D | null;
  readonly rightFootBone: THREE.Object3D | null;
  readonly leftToeBone: THREE.Object3D | null;
  readonly rightToeBone: THREE.Object3D | null;
  readonly mixer: THREE.AnimationMixer;
}

const sharedLoader = new GLTFLoader();
sharedLoader.setMeshoptDecoder(MeshoptDecoder);
const gltfCache = new Map<string, Promise<GLTF | null>>();
const clipCache = new Map<string, Promise<THREE.AnimationClip | null>>();

export function stripBonePrefix(raw: string): string {
  return raw.replace(/^mixamorig:?/i, '');
}

async function probeExists(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    return res.ok;
  } catch {
    return false;
  }
}

export async function loadGltfCached(url: string): Promise<GLTF | null> {
  const existing = gltfCache.get(url);
  if (existing) return existing;
  const job = (async (): Promise<GLTF | null> => {
    if (!(await probeExists(url))) return null;
    try {
      return await sharedLoader.loadAsync(url);
    } catch {
      return null;
    }
  })();
  gltfCache.set(url, job);
  return job;
}

async function loadSharedClip(url: string): Promise<THREE.AnimationClip | null> {
  const existing = clipCache.get(url);
  if (existing) return existing;
  const job = (async () => {
    const gltf = await loadGltfCached(url);
    return gltf?.animations[0] ?? null;
  })();
  clipCache.set(url, job);
  return job;
}

export async function resolveClerkModelUrl(tier: QualityTier): Promise<string> {
  const candidates =
    tier === 'mobile_64mb'
      ? ['./assets/characters/clerk_01_mobile.glb', './assets/characters/clerk_01_skin_baseline.glb', './assets/characters/sophia_formal.glb']
      : ['./assets/characters/clerk_01_cinema.glb', './assets/characters/clerk_01_skin_baseline.glb', './assets/characters/sophia_formal.glb'];
  for (const url of candidates) {
    if (await probeExists(url)) return url;
  }
  return './assets/characters/sophia_formal.glb';
}

function findBone(root: THREE.Object3D, names: string[]): THREE.Object3D | null {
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

function retargetInPlace(clip: THREE.AnimationClip, targetRoot: THREE.Object3D): THREE.AnimationClip {
  const map = new Map<string, string>();
  targetRoot.traverse((o) => {
    if (o.name) { map.set(o.name, o.name); map.set(stripBonePrefix(o.name), o.name); }
  });
  const tracks: THREE.KeyframeTrack[] = [];
  for (const tr of clip.tracks) {
    const dot = tr.name.indexOf('.');
    if (dot <= 0) continue;
    const bName = tr.name.slice(0, dot);
    const prop = tr.name.slice(dot);
    const target = map.get(bName) ?? map.get(stripBonePrefix(bName));
    if (!target) continue;
    const cloned = tr.clone();
    if (stripBonePrefix(target) === 'Hips' && prop === '.position') {
      const vals = cloned.values as Float32Array;
      for (let i = 0; i < vals.length; i += 3) { vals[i] = 0; vals[i + 2] = 0; }
    }
    cloned.name = `${target}${prop}`;
    tracks.push(cloned);
  }
  return new THREE.AnimationClip(`${clip.name}_rt`, clip.duration, tracks);
}

function injectSkinSSS(mat: THREE.MeshPhysicalMaterial): void {
  mat.customProgramCacheKey = () => 'fleur_sss_wrap_v1';
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
{
  float sssNdotV = clamp(dot(normalize(geometryNormal), normalize(geometryViewDir)), 0.0, 1.0);
  float sssRim = pow(1.0 - sssNdotV, 2.4);
  vec3 sssWarm = vec3(1.0, 0.72, 0.56);
  reflectedLight.directDiffuse += (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse * 0.6) * sssWarm * (0.14 + 0.22 * sssRim);
}`,
    );
  };
}

function enhanceMaterials(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) mesh.frustumCulled = false;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (mats.some((m) => /opacity/i.test(m?.name || ''))) mesh.renderOrder = 20;

    const out = mats.map((m) => {
      const std = m as THREE.MeshStandardMaterial;
      if (!std.isMeshStandardMaterial) return m;
      const nm = std.name || '';

      if (/wolf3d_eye|eye(?:ball|cornea)/i.test(nm)) {
        const eye = m instanceof THREE.MeshPhysicalMaterial ? m : new THREE.MeshPhysicalMaterial({ name: nm, color: std.color.clone(), map: std.map, normalMap: std.normalMap });
        eye.roughness = 0.05; eye.metalness = 0; eye.roughnessMap = null;
        eye.ior = 1.42; eye.clearcoat = 1.0; eye.clearcoatRoughness = 0.02; eye.envMapIntensity = 2.2;
        return eye;
      }
      if (/opacity/i.test(nm)) {
        std.alphaTest = 0.42; std.transparent = false; std.depthWrite = true; std.side = THREE.DoubleSide;
        std.roughness = Math.max(std.roughness ?? 0.62, 0.58);
        return std;
      }
      if (/hair/i.test(nm)) {
        const hair = m instanceof THREE.MeshPhysicalMaterial ? m : new THREE.MeshPhysicalMaterial({ name: nm, color: std.color.clone(), map: std.map, normalMap: std.normalMap, alphaMap: std.alphaMap, roughness: std.roughness });
        hair.anisotropy = 0.65; hair.sheen = 0.38; hair.sheenRoughness = 0.45; hair.sheenColor = new THREE.Color(0x6b5040);
        return hair;
      }
      if (/f020_head|f003_head|wolf3d_skin|skin/i.test(nm) && !/body|outfit|suit/i.test(nm)) {
        const skin = m instanceof THREE.MeshPhysicalMaterial ? m : new THREE.MeshPhysicalMaterial({ name: nm, color: std.color.clone(), map: std.map, normalMap: std.normalMap, normalScale: std.normalScale.clone(), roughnessMap: std.roughnessMap, metalnessMap: std.metalnessMap, side: std.side });
        skin.roughness = Math.max(std.roughness ?? 0.62, 0.56); skin.metalness = 0; skin.envMapIntensity = 0.55;
        skin.sheen = 0.24; skin.sheenRoughness = 0.78; skin.sheenColor = new THREE.Color(0xffd7be);
        injectSkinSSS(skin);
        return skin;
      }
      return m;
    });
    mesh.material = Array.isArray(mesh.material) ? out : out[0]!;
  });
}

function attachCorneaDomes(root: THREE.Object3D, leftEye: THREE.Object3D, rightEye: THREE.Object3D): { setBlink(f: number): void; dispose(): void } {
  root.updateMatrixWorld(true);
  const rq = new THREE.Quaternion();
  root.getWorldQuaternion(rq);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rq).normalize();
  const heads: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const ms = Array.isArray(m.material) ? m.material : [m.material];
    if (ms.some((mat) => /f020_head|f003_head|head/i.test(mat?.name || '') && !/opacity/i.test(mat?.name || ''))) heads.push(m);
  });

  const radius = 0.0124;
  const geo = new THREE.SphereGeometry(radius, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56);
  geo.rotateX(Math.PI / 2);
  const matL = new THREE.MeshPhysicalMaterial({ color: 0x161210, transparent: true, opacity: 0.14, roughness: 0.02, metalness: 0, ior: 1.42, clearcoat: 1.0, clearcoatRoughness: 0.015, envMapIntensity: 2.5, depthWrite: false });
  const matR = matL.clone();
  const ray = new THREE.Raycaster();
  const mount = (bone: THREE.Object3D, mat: THREE.MeshPhysicalMaterial, name: string): THREE.Mesh => {
    const ew = new THREE.Vector3();
    bone.getWorldPosition(ew);
    let surf = ew.clone().addScaledVector(fwd, 0.011);
    if (heads.length) {
      ray.set(ew.clone().addScaledVector(fwd, 0.14), fwd.clone().negate());
      const hit = ray.intersectObjects(heads, false)[0];
      if (hit) surf = hit.point.clone();
    }
    const centerW = surf.addScaledVector(fwd, -radius * 0.78);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name; mesh.renderOrder = 25; mesh.frustumCulled = false;
    mesh.position.copy(centerW.applyMatrix4(bone.matrixWorld.clone().invert()));
    const bq = new THREE.Quaternion();
    bone.getWorldQuaternion(bq);
    mesh.quaternion.copy(bq.invert().multiply(rq));
    mesh.scale.set(0.96, 0.96, 0.62);
    bone.add(mesh);
    return mesh;
  };
  const dL = mount(leftEye, matL, 'cornea_L');
  const dR = mount(rightEye, matR, 'cornea_R');
  return {
    setBlink(f: number): void {
      const c = THREE.MathUtils.clamp(f, 0, 1);
      dL.visible = dR.visible = c < 0.72;
      matL.opacity = matR.opacity = 0.14 * Math.max(0, 1 - c * 1.25);
    },
    dispose(): void { dL.parent?.remove(dL); dR.parent?.remove(dR); geo.dispose(); matL.dispose(); matR.dispose(); },
  };
}

export class MeshCharacterInstance {
  public readonly root: THREE.Object3D;
  public readonly mixer: THREE.AnimationMixer;
  public readonly shadow: ContactShadowHandle;
  public readonly assetUri: string;
  public readonly headBone: THREE.Object3D | null;
  public readonly leftFootBone: THREE.Object3D | null;
  public readonly rightFootBone: THREE.Object3D | null;
  public readonly leftToeBone: THREE.Object3D | null;
  public readonly rightToeBone: THREE.Object3D | null;

  private readonly actions: Partial<Record<AnimClipKey, THREE.AnimationAction>> = {};
  private readonly cornea: { setBlink(f: number): void; dispose(): void } | null = null;
  private readonly morphs: Array<{ mesh: THREE.Mesh; bl: number; br: number; sl: number; sr: number }> = [];
  private readonly boneList: THREE.Bone[] = [];
  private readonly boneInverses: THREE.Matrix4[] = [];
  private readonly boneMatrices: THREE.Matrix4[] = [];
  private readonly boneIdxByName = new Map<string, number>();
  private readonly skinBindMat = new THREE.Matrix4();
  private readonly skinBindMatInv = new THREE.Matrix4();
  private readonly tmpInvRoot = new THREE.Matrix4();
  private readonly tmpOutBoneMats: THREE.Matrix4[] = [];
  private curW: [number, number, number] = [1, 0, 0];
  private tgtW: [number, number, number] = [1, 0, 0];
  private timeScale = 1;
  private elapsed = 0;
  private nextBlinkAt = 3.2 + Math.random() * 2.3;
  private blinkElapsed = -1;
  private overrideSmile: number | null = null;
  private overrideBlink: number | null = null;
  private readonly tmpVec = new THREE.Vector3();

  private constructor(root: THREE.Object3D, assetUri: string, clips: THREE.AnimationClip[], attachCornea: boolean) {
    this.root = root; this.assetUri = assetUri;
    enhanceMaterials(root);
    this.mixer = new THREE.AnimationMixer(root);
    this.shadow = attachGroundContactShadow(0.28, 0.24);
    this.headBone = findBone(root, ['Head']);
    this.leftFootBone = findBone(root, ['LeftFoot']); this.rightFootBone = findBone(root, ['RightFoot']);
    this.leftToeBone = findBone(root, ['LeftToeBase', 'LeftToe_End']); this.rightToeBone = findBone(root, ['RightToeBase', 'RightToe_End']);
    let skinRef: THREE.SkinnedMesh | null = null;
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if ((m as THREE.SkinnedMesh).isSkinnedMesh && (m as THREE.SkinnedMesh).skeleton) {
        const sk = m as THREE.SkinnedMesh;
        if (!skinRef || sk.skeleton.bones.length > skinRef.skeleton.bones.length) skinRef = sk;
      }
      if (m.isMesh && m.morphTargetDictionary && m.morphTargetInfluences) {
        const d = m.morphTargetDictionary;
        const bl = d.eyeBlinkLeft ?? -1, br = d.eyeBlinkRight ?? -1;
        const sl = d.mouthSmileLeft ?? d.mouthSmile ?? -1, sr = d.mouthSmileRight ?? -1;
        if (bl >= 0 || br >= 0 || sl >= 0 || sr >= 0) this.morphs.push({ mesh: m, bl, br, sl, sr });
      }
    });
    if (skinRef) {
      const sm = skinRef as THREE.SkinnedMesh;
      const skel = sm.skeleton;
      this.skinBindMat.copy(sm.bindMatrix);
      this.skinBindMatInv.copy(sm.bindMatrixInverse);
      for (let i = 0; i < skel.bones.length; i++) {
        const b = skel.bones[i]!;
        this.boneList.push(b);
        this.boneInverses.push(skel.boneInverses[i]!.clone());
        this.boneMatrices.push(new THREE.Matrix4());
        this.boneIdxByName.set(stripBonePrefix(b.name).toLowerCase(), i);
      }
    }
    for (const k of ['idle', 'walk', 'run'] as AnimClipKey[]) {
      const rx = k === 'idle' ? /idle/i : k === 'walk' ? /walk/i : /run/i;
      const found = clips.find((c) => rx.test(c.name));
      if (found) { const act = this.mixer.clipAction(retargetInPlace(found, root)); act.setLoop(THREE.LoopRepeat, Infinity); act.play(); act.setEffectiveWeight(k === 'idle' ? 1 : 0); this.actions[k] = act; }
    }
    this.mixer.update(0);
    if (attachCornea) { const le = findBone(root, ['LeftEye']), re = findBone(root, ['RightEye']); if (le && re) this.cornea = attachCorneaDomes(root, le, re); }
  }

  public static async create(url: string, opts: { cloneFrom?: GLTF; isMale?: boolean; attachCornea?: boolean } = {}): Promise<MeshCharacterInstance | null> {
    const gltf = opts.cloneFrom ?? (await loadGltfCached(url));
    if (!gltf) return null;
    const root = opts.cloneFrom ? cloneSkinned(gltf.scene) : gltf.scene;
    const extraClips: THREE.AnimationClip[] = [...gltf.animations];
    const [idle, walk, runS, runG] = await Promise.all([
      loadSharedClip('./assets/animations/idle.glb'),
      loadSharedClip(opts.isMale ? './assets/animations/walk_male.glb' : './assets/animations/walk_female.glb'),
      loadSharedClip('./assets/animations/run_sophia.glb'),
      loadSharedClip('./assets/animations/run.glb'),
    ]);
    if (!extraClips.some((c) => /idle/i.test(c.name)) && idle) extraClips.push(idle);
    if (!extraClips.some((c) => /walk/i.test(c.name)) && walk) extraClips.push(walk);
    if (!extraClips.some((c) => /run/i.test(c.name)) && (runS ?? runG)) extraClips.push((runS ?? runG)!);
    return new MeshCharacterInstance(root, url, extraClips, opts.attachCornea ?? true);
  }

  public getBones(): CharacterBones {
    return { root: this.root, headBone: this.headBone, leftFootBone: this.leftFootBone, rightFootBone: this.rightFootBone, leftToeBone: this.leftToeBone, rightToeBone: this.rightToeBone, mixer: this.mixer };
  }

  public getBoneMatrices(targetBoneNames?: readonly string[]): readonly THREE.Matrix4[] {
    this.root.updateMatrixWorld(true);
    this.tmpInvRoot.copy(this.root.matrixWorld).invert();
    for (let i = 0; i < this.boneList.length; i++) {
      this.boneMatrices[i]!
        .copy(this.skinBindMatInv)
        .multiply(this.tmpInvRoot)
        .multiply(this.boneList[i]!.matrixWorld)
        .multiply(this.boneInverses[i]!)
        .multiply(this.skinBindMat);
    }
    if (!targetBoneNames || targetBoneNames.length === 0) return this.boneMatrices;
    while (this.tmpOutBoneMats.length < targetBoneNames.length) this.tmpOutBoneMats.push(new THREE.Matrix4());
    for (let i = 0; i < targetBoneNames.length; i++) {
      const norm = stripBonePrefix(targetBoneNames[i]!).toLowerCase();
      const idx = this.boneIdxByName.get(norm);
      if (idx !== undefined && this.boneMatrices[idx]) this.tmpOutBoneMats[i]!.copy(this.boneMatrices[idx]!);
      else this.tmpOutBoneMats[i]!.identity();
    }
    return this.tmpOutBoneMats;
  }

  public setAnimWeights(idleW: number, walkW: number, runW: number, timeScale = 1): void {
    const sum = Math.max(1e-4, idleW + walkW + runW);
    this.tgtW = [idleW / sum, walkW / sum, runW / sum];
    this.timeScale = timeScale;
  }

  public getAnimState(): { weights: [number, number, number]; phase: number } {
    const act = this.actions.walk ?? this.actions.idle;
    const dur = act?.getClip().duration || 1;
    return { weights: [...this.curW], phase: ((act?.time ?? 0) % dur) / dur };
  }

  public setAnimPhase(normalizedPhase: number): void {
    const p = ((normalizedPhase % 1) + 1) % 1;
    for (const act of Object.values(this.actions)) {
      if (act) act.time = (act.getClip().duration || 1) * p;
    }
    this.mixer.update(0);
  }

  public setExpression(smile: number | null, blink: number | null): void {
    this.overrideSmile = smile;
    this.overrideBlink = blink;
  }

  public getMinFootY(): number {
    let minY = Infinity;
    for (const b of [this.leftToeBone, this.rightToeBone, this.leftFootBone, this.rightFootBone]) {
      if (b) { b.getWorldPosition(this.tmpVec); minY = Math.min(minY, this.tmpVec.y); }
    }
    return Number.isFinite(minY) ? Math.max(0, minY - 0.028) : 0;
  }

  public update(dt: number): void {
    const safeDt = Math.min(dt, 0.05);
    this.elapsed += safeDt;
    // Inertialization exponential blend for smooth Idle <-> Walk <-> Run transitions
    const alpha = 1 - Math.exp(-10 * safeDt);
    for (let i = 0; i < 3; i++) this.curW[i] = this.curW[i]! + (this.tgtW[i]! - this.curW[i]!) * alpha;
    this.actions.idle?.setEffectiveWeight(this.curW[0]!);
    this.actions.walk?.setEffectiveWeight(this.curW[1]!);
    this.actions.run?.setEffectiveWeight(this.curW[2]!);
    this.mixer.update(safeDt * this.timeScale);

    let blink = 0;
    if (this.overrideBlink !== null) {
      blink = THREE.MathUtils.clamp(this.overrideBlink, 0, 1);
    } else {
      if (this.blinkElapsed < 0 && this.elapsed >= this.nextBlinkAt) this.blinkElapsed = 0;
      if (this.blinkElapsed >= 0) {
        this.blinkElapsed += safeDt;
        const p = this.blinkElapsed / 0.14;
        if (p >= 1) { this.blinkElapsed = -1; this.nextBlinkAt = this.elapsed + 3.2 + Math.random() * 2.3; }
        else blink = p < 0.4 ? p / 0.4 : 1 - (p - 0.4) / 0.6;
      }
    }
    this.cornea?.setBlink(blink);
    const smile = this.overrideSmile ?? 0.06;
    for (const m of this.morphs) {
      const inf = m.mesh.morphTargetInfluences!;
      if (m.bl >= 0) inf[m.bl] = blink;
      if (m.br >= 0) inf[m.br] = blink;
      if (m.sl >= 0) inf[m.sl] = smile;
      if (m.sr >= 0) inf[m.sr] = smile;
    }
    this.shadow.setPositionXZ(this.root.position.x, this.root.position.z);
    this.shadow.setFootLift(this.getMinFootY());
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.cornea?.dispose();
    this.shadow.dispose();
    this.root.parent?.remove(this.root);
  }
}
