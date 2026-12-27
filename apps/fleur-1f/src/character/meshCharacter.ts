/**
 * meshCharacter.ts — Production Three.js r188 character loader & rig:
 * - Priority fallback (cinema / mobile_64mb) with HEAD probes (zero 404 noise)
 * - /^mixamorig:?/i sanitization + in-place Hips.xz strip + Inertialization anim blending
 * - Cornea/SSS/hair shaders delegated to corneaAndShaders.ts (keeps module < 260 lines)
 * - Autonomous blink (3.2-5.5s, 140ms) + manual setExpression(smile, blink)
 */
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { attachCorneaDomes, enhanceCharacterMaterials, type CorneaRigHandle } from './corneaAndShaders.ts';
import { retargetClipToRig, stripBonePrefix } from './retargetRig.ts';
import { attachGroundContactShadow, type ContactShadowHandle } from './skinningTints.ts';
import { SpringBoneSolver } from './springBone.ts';

export { stripBonePrefix };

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
interface LoadedClipEntry {
  clip: THREE.AnimationClip;
  sourceScene: THREE.Object3D;
}
const clipCache = new Map<string, Promise<LoadedClipEntry | null>>();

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

async function loadSharedClip(url: string): Promise<LoadedClipEntry | null> {
  const existing = clipCache.get(url);
  if (existing) return existing;
  const job = (async (): Promise<LoadedClipEntry | null> => {
    const gltf = await loadGltfCached(url);
    const clip = gltf?.animations[0];
    if (!gltf || !clip) return null;
    return { clip, sourceScene: gltf.scene };
  })();
  clipCache.set(url, job);
  return job;
}

export async function resolveClerkModelUrl(tier: QualityTier, track: 'mesh' | 'trackA' | 'trackB' = 'mesh'): Promise<string> {
  const candidates =
    track === 'trackA'
      ? tier === 'mobile_64mb'
        ? ['./assets/characters/clerk_01_trackA_mobile.glb', './assets/characters/clerk_01_trackA_cinema.glb', './assets/characters/clerk_01_mobile.glb']
        : ['./assets/characters/clerk_01_trackA_cinema.glb', './assets/characters/clerk_01_cinema.glb']
      : track === 'trackB'
        ? tier === 'mobile_64mb'
          ? ['./assets/characters/clerk_01_trackB_mobile.glb', './assets/characters/clerk_01_trackB_cinema.glb', './assets/characters/clerk_01_mobile.glb']
          : ['./assets/characters/clerk_01_trackB_cinema.glb', './assets/characters/clerk_01_cinema.glb']
        : tier === 'mobile_64mb'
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
  private readonly cornea: CorneaRigHandle | null = null;
  private readonly springBones: SpringBoneSolver;
  private readonly morphs: Array<{ mesh: THREE.Mesh; bl: number; br: number; sl: number; sr: number }> = [];
  private curW: [number, number, number] = [1, 0, 0];
  private tgtW: [number, number, number] = [1, 0, 0];
  private timeScale = 1;
  private elapsed = 0;
  private nextBlinkAt = 3.2 + Math.random() * 2.3;
  private blinkElapsed = -1;
  private overrideSmile: number | null = null;
  private overrideBlink: number | null = null;
  private readonly tmpVec = new THREE.Vector3();

  private constructor(
    root: THREE.Object3D,
    assetUri: string,
    clips: Array<{ clip: THREE.AnimationClip; sourceScene?: THREE.Object3D | null }>,
    attachCornea: boolean,
  ) {
    this.root = root;
    this.assetUri = assetUri;
    enhanceCharacterMaterials(root);
    this.mixer = new THREE.AnimationMixer(root);
    this.shadow = attachGroundContactShadow(0.28, 0.24);
    this.headBone = findBone(root, ['Head']);
    this.leftFootBone = findBone(root, ['LeftFoot']);
    this.rightFootBone = findBone(root, ['RightFoot']);
    this.leftToeBone = findBone(root, ['LeftToeBase', 'LeftToe_End']);
    this.rightToeBone = findBone(root, ['RightToeBase', 'RightToe_End']);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.morphTargetDictionary && m.morphTargetInfluences) {
        const d = m.morphTargetDictionary;
        const bl = d.eyeBlinkLeft ?? -1, br = d.eyeBlinkRight ?? -1;
        const sl = d.mouthSmileLeft ?? d.mouthSmile ?? -1, sr = d.mouthSmileRight ?? -1;
        if (bl >= 0 || br >= 0 || sl >= 0 || sr >= 0) this.morphs.push({ mesh: m, bl, br, sl, sr });
      }
    });
    for (const k of ['idle', 'walk', 'run'] as AnimClipKey[]) {
      const rx = k === 'idle' ? /idle/i : k === 'walk' ? /walk/i : /run/i;
      const found = clips.find((c) => rx.test(c.clip.name));
      if (found) {
        const useWorldDelta = Boolean(found.sourceScene) && /track[AB]/i.test(assetUri);
        const rt = retargetClipToRig(found.clip, root, useWorldDelta ? found.sourceScene : null);
        const act = this.mixer.clipAction(rt);
        act.setLoop(THREE.LoopRepeat, Infinity);
        act.play();
        act.setEffectiveWeight(k === 'idle' ? 1 : 0);
        this.actions[k] = act;
      }
    }
    this.mixer.update(0);
    this.springBones = new SpringBoneSolver(root);
    if (attachCornea) {
      const le = findBone(root, ['LeftEye']), re = findBone(root, ['RightEye']);
      if (le && re) this.cornea = attachCorneaDomes(root, le, re);
    }
  }

  public static async create(url: string, opts: { cloneFrom?: GLTF; isMale?: boolean; attachCornea?: boolean } = {}): Promise<MeshCharacterInstance | null> {
    const gltf = opts.cloneFrom ?? (await loadGltfCached(url));
    if (!gltf) return null;
    const root = opts.cloneFrom ? cloneSkinned(gltf.scene) : gltf.scene;
    const extraClips: Array<{ clip: THREE.AnimationClip; sourceScene?: THREE.Object3D | null }> = gltf.animations.map((c) => ({ clip: c, sourceScene: null }));
    const [idle, walk, runS, runG] = await Promise.all([
      loadSharedClip('./assets/animations/idle.glb'),
      loadSharedClip(opts.isMale ? './assets/animations/walk_male.glb' : './assets/animations/walk_female.glb'),
      loadSharedClip('./assets/animations/run_sophia.glb'),
      loadSharedClip('./assets/animations/run.glb'),
    ]);
    if (!extraClips.some((c) => /idle/i.test(c.clip.name)) && idle) extraClips.push(idle);
    if (!extraClips.some((c) => /walk/i.test(c.clip.name)) && walk) extraClips.push(walk);
    if (!extraClips.some((c) => /run/i.test(c.clip.name)) && (runS ?? runG)) extraClips.push((runS ?? runG)!);
    return new MeshCharacterInstance(root, url, extraClips, opts.attachCornea ?? true);
  }

  public getBones(): CharacterBones {
    return { root: this.root, headBone: this.headBone, leftFootBone: this.leftFootBone, rightFootBone: this.rightFootBone, leftToeBone: this.leftToeBone, rightToeBone: this.rightToeBone, mixer: this.mixer };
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
    const alpha = 1 - Math.exp(-10 * safeDt);
    for (let i = 0; i < 3; i++) this.curW[i] = this.curW[i]! + (this.tgtW[i]! - this.curW[i]!) * alpha;
    this.actions.idle?.setEffectiveWeight(this.curW[0]!);
    this.actions.walk?.setEffectiveWeight(this.curW[1]!);
    this.actions.run?.setEffectiveWeight(this.curW[2]!);
    this.mixer.update(safeDt * this.timeScale);
    this.springBones.update(safeDt);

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
