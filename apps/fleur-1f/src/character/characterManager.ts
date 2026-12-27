/**
 * characterManager.ts — Unified manager for player 01 (hot-swap 3DGS / Mesh & cinema / mobile_64mb)
 * plus shared-geometry NPC roster (1 Kenji, 3-4 Mei across 5 tint variants, 1 VIP Sophia)
 * and optional visiting friend shadow synced via LoopbackJitterTransport.
 */
import * as THREE from 'three';
import type { CustomerAgent } from '../gameplay/customerAI.ts';
import type { FriendShadowPose } from '../gameplay/multiplayerBridge.ts';
import { GsplatCharacter } from './gsplatCharacter.ts';
import { attachLiteraryGlasses, attachVipKellyBag } from './castAccessories.ts';
import {
  MeshCharacterInstance,
  loadGltfCached,
  resolveClerkModelUrl,
  type CharacterBones,
  type QualityTier,
} from './meshCharacter.ts';
import {
  GUEST_MEI_TINT_VARIANTS,
  applySkinTint,
  getSkinTintPreset,
} from './skinningTints.ts';

export type CharRenderMode = '3dgs' | 'mesh' | 'trackA' | 'trackB';

export interface CharacterManagerInitOpts {
  readonly scene: THREE.Scene;
  readonly initialMode?: CharRenderMode;
  readonly qualityTier?: QualityTier;
  readonly guestCount?: number;
}

function hasSemanticMaterial(root: THREE.Object3D, pattern: RegExp): boolean {
  let found = false;
  root.traverse((obj) => {
    if (found) return;
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (pattern.test(m?.name ?? '')) {
        found = true;
        return;
      }
    }
  });
  return found;
}

export class CharacterManager {
  private readonly scene: THREE.Scene;
  private readonly playerGroup = new THREE.Group();
  private readonly npcGroup = new THREE.Group();
  private readonly friendGroup = new THREE.Group();

  private activeMode: CharRenderMode = 'mesh';
  private qualityTier: QualityTier = 'cinema';
  private playerMesh: MeshCharacterInstance | null = null;
  private playerGsplat: GsplatCharacter | null = null;
  private gsplatReady = false;
  private activeAssetUri = '';
  private gsBobTime = 0;
  private gsMoveWeight = 0;
  private gsRunWeight = 0;

  private staffKenji: MeshCharacterInstance | null = null;
  private vipSophia: MeshCharacterInstance | null = null;
  private readonly guestNpcs: MeshCharacterInstance[] = [];
  private friendShadowMesh: THREE.Mesh | null = null;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.playerGroup.name = 'fleur_player_01';
    this.npcGroup.name = 'fleur_boutique_npcs';
    this.friendGroup.name = 'fleur_friend_shadow';
    this.scene.add(this.playerGroup, this.npcGroup, this.friendGroup);
  }

  public static async create(opts: CharacterManagerInitOpts): Promise<CharacterManager> {
    const mgr = new CharacterManager(opts.scene);
    mgr.qualityTier = opts.qualityTier ?? 'cinema';
    if (opts.initialMode === 'trackA' || opts.initialMode === 'trackB') {
      mgr.activeMode = opts.initialMode;
    }
    await mgr.loadPlayerMesh(mgr.qualityTier, mgr.activeMode === '3dgs' ? 'mesh' : mgr.activeMode);
    if (opts.initialMode === '3dgs') {
      await mgr.setCharMode('3dgs');
    }
    await mgr.loadNpcRoster(opts.guestCount ?? 4);
    mgr.buildFriendShadowPlaceholder();
    return mgr;
  }

  private async loadPlayerMesh(tier: QualityTier, track: 'mesh' | 'trackA' | 'trackB' = 'mesh'): Promise<void> {
    const prevPos = this.playerMesh?.root.position.clone() ?? new THREE.Vector3(0, 0, 1.35);
    const prevYaw = this.playerMesh?.root.rotation.y ?? 0;
    const prevAnim = this.playerMesh?.getAnimState() ?? null;

    const url = await resolveClerkModelUrl(tier, track);
    const next = await MeshCharacterInstance.create(url, { attachCornea: false });
    if (!next) return;

    const isGen3dClerk = hasSemanticMaterial(next.root, /skin_head|blazer_wool/i);
    if (track === 'mesh' && !isGen3dClerk) {
      applySkinTint(next.root, getSkinTintPreset('clerk_01_oatmeal'));
    }
    next.root.position.copy(prevPos);
    next.root.rotation.y = prevYaw;
    if (prevAnim) {
      next.setAnimWeights(prevAnim.weights[0], prevAnim.weights[1], prevAnim.weights[2]);
      next.setAnimPhase(prevAnim.phase);
    }

    if (this.playerMesh) {
      this.playerMesh.dispose();
    }
    this.playerMesh = next;
    this.playerGroup.add(next.root, next.shadow.mesh);
    this.activeAssetUri = next.assetUri;
    this.syncVisibility();
  }

  private async loadNpcRoster(guestCount: number): Promise<void> {
    const clampedGuests = Math.max(3, Math.min(4, guestCount));
    const isMobile = this.qualityTier === 'mobile_64mb';
    const loadNpc = async (mobUrl: string, cinUrl: string) => {
      if (isMobile) {
        const m = await loadGltfCached(mobUrl);
        if (m) return { url: mobUrl, gltf: m };
      }
      const c = await loadGltfCached(cinUrl);
      return c ? { url: cinUrl, gltf: c } : null;
    };
    const [kenjiRes, meiRes, sophiaRes] = await Promise.all([
      loadNpc('./assets/characters/kenji_formal_mobile.glb', './assets/characters/kenji_formal.glb'),
      loadNpc('./assets/characters/mei_casual_mobile.glb', './assets/characters/mei_casual.glb'),
      loadNpc('./assets/characters/sophia_formal_mobile.glb', './assets/characters/sophia_formal.glb'),
    ]);

    if (kenjiRes) {
      const kenji = await MeshCharacterInstance.create(kenjiRes.url, {
        cloneFrom: kenjiRes.gltf,
        isMale: true,
        attachCornea: false,
      });
      if (kenji) {
        if (!hasSemanticMaterial(kenji.root, /vest_wool|skin_head/i)) {
          applySkinTint(kenji.root, getSkinTintPreset('staff_02_kenji'));
        }
        kenji.root.position.set(-3.9, 0, -4.65);
        kenji.root.rotation.y = 0;
        this.npcGroup.add(kenji.root, kenji.shadow.mesh);
        this.staffKenji = kenji;
      }
    }

    // 1 shared Mei GLTF geometry -> 4 quiet-lux tint variants (zero duplicate VRAM!)
    if (meiRes) {
      const spots: Array<[number, number, number]> = [
        [0.55, -3.25, Math.PI],
        [2.55, 2.05, 1.7],
        [-4.35, -1.72, -Math.PI / 2],
        [2.2, 0.25, 1.25],
      ];
      for (let i = 0; i < clampedGuests; i++) {
        const guest = await MeshCharacterInstance.create(meiRes.url, {
          cloneFrom: meiRes.gltf,
          attachCornea: false,
        });
        if (!guest) continue;
        const variant = GUEST_MEI_TINT_VARIANTS[i % GUEST_MEI_TINT_VARIANTS.length]!;
        applySkinTint(guest.root, variant);
        if (i === 0 && !hasSemanticMaterial(guest.root, /dress_linen/i)) {
          attachLiteraryGlasses(guest.root);
        }
        const [x, z, yaw] = spots[i]!;
        guest.root.position.set(x, 0, z);
        guest.root.rotation.y = yaw;
        const heightScale = [0.96, 1.0, 1.02, 0.98][i % 4]!;
        guest.root.scale.setScalar(heightScale);
        guest.setAnimPhase(i * 0.27);
        this.npcGroup.add(guest.root, guest.shadow.mesh);
        this.guestNpcs.push(guest);
      }
    }

    if (sophiaRes) {
      const vip = await MeshCharacterInstance.create(sophiaRes.url, {
        cloneFrom: sophiaRes.gltf,
        attachCornea: false,
      });
      if (vip) {
        if (!hasSemanticMaterial(vip.root, /dress_silk|bag_leather/i)) {
          applySkinTint(vip.root, getSkinTintPreset('vip_04_sophia'));
          attachVipKellyBag(vip.root);
        }
        vip.root.position.set(-1.75, 0, 2.25);
        vip.root.rotation.y = 0.35;
        vip.setAnimPhase(0.42);
        this.npcGroup.add(vip.root, vip.shadow.mesh);
        this.vipSophia = vip;
      }
    }
  }

  private buildFriendShadowPlaceholder(): void {
    const geo = new THREE.CapsuleGeometry(0.18, 1.18, 6, 12);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xc9b89c,
      transparent: true,
      opacity: 0.36,
      roughness: 0.72,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.78;
    mesh.visible = false;
    this.friendGroup.add(mesh);
    this.friendShadowMesh = mesh;
  }

  private syncVisibility(): void {
    const useGsplat = this.activeMode === '3dgs' && this.gsplatReady && this.playerGsplat !== null;
    if (this.playerMesh) {
      this.playerMesh.root.visible = !useGsplat;
      this.playerMesh.shadow.mesh.visible = true;
    }
    if (this.playerGsplat) {
      this.playerGsplat.group.visible = useGsplat;
      if (useGsplat) this.activeAssetUri = this.playerGsplat.uri;
      else if (this.playerMesh) this.activeAssetUri = this.playerMesh.assetUri;
    }
  }

  public async setCharMode(mode: CharRenderMode): Promise<boolean> {
    if (mode === 'mesh' || mode === 'trackA' || mode === 'trackB') {
      this.activeMode = mode;
      await this.loadPlayerMesh(this.qualityTier, mode);
      this.syncVisibility();
      return true;
    }
    if (!this.playerGsplat) {
      this.playerGsplat = new GsplatCharacter();
      this.playerGroup.add(this.playerGsplat.group);
    }
    if (!this.gsplatReady) {
      const res = await this.playerGsplat.load('./assets/characters/clerk_01_3dgs/model.ply');
      this.gsplatReady = res.ok;
      if (!res.ok) {
        this.activeMode = 'mesh';
        this.syncVisibility();
        return false;
      }
    }
    this.activeMode = '3dgs';
    this.syncVisibility();
    return true;
  }

  public async setQualityTier(tier: QualityTier): Promise<void> {
    if (this.qualityTier === tier) return;
    this.qualityTier = tier;
    await this.loadPlayerMesh(tier, this.activeMode === '3dgs' ? 'mesh' : this.activeMode);
  }

  public getActiveMode(): CharRenderMode {
    if (this.activeMode === '3dgs') return this.gsplatReady ? '3dgs' : 'mesh';
    return this.activeMode;
  }

  public getActiveAssetUri(): string {
    return this.activeAssetUri;
  }

  public getSplatCount(): number {
    return this.playerGsplat?.count ?? 0;
  }

  public getPlayerBones(): CharacterBones | null {
    return this.playerMesh?.getBones() ?? null;
  }

  public getPlayerRoot(): THREE.Object3D | null {
    return this.playerMesh?.root ?? null;
  }

  public getCastAnchors(): Record<'kenji' | 'mei' | 'sophia', { x: number; z: number; yaw: number } | null> {
    const pick = (inst: MeshCharacterInstance | null) =>
      inst ? { x: inst.root.position.x, z: inst.root.position.z, yaw: inst.root.rotation.y } : null;
    return {
      kenji: pick(this.staffKenji),
      mei: pick(this.guestNpcs[0] ?? null),
      sophia: pick(this.vipSophia),
    };
  }

  public setPlayerTransform(x: number, y: number, z: number, yawRad: number): void {
    if (this.playerMesh) {
      this.playerMesh.root.position.set(x, y, z);
      this.playerMesh.root.rotation.y = yawRad;
      this.playerMesh.shadow.setPositionXZ(x, z);
    }
    if (this.playerGsplat) {
      this.playerGsplat.group.position.set(x, y, z);
      this.playerGsplat.group.rotation.y = yawRad;
    }
  }

  public setPlayerAnimWeights(idleW: number, walkW: number, runW: number, timeScale = 1): void {
    this.playerMesh?.setAnimWeights(idleW, walkW, runW, timeScale);
    this.gsMoveWeight = Math.min(1, walkW + runW);
    this.gsRunWeight = runW;
  }

  public setExpression(smile: number | null, blink: number | null): void {
    this.playerMesh?.setExpression(smile, blink);
  }

  public syncCustomers(agents: readonly CustomerAgent[]): void {
    for (let i = 0; i < Math.min(agents.length, this.guestNpcs.length); i++) {
      const a = agents[i]!;
      const npc = this.guestNpcs[i]!;
      npc.root.position.set(a.position.x, 0, a.position.z);
      npc.root.rotation.y = a.yawRad;
      npc.setAnimWeights(a.animState === 'idle' ? 1 : 0, a.animState === 'walk' ? 1 : 0, 0);
    }
  }

  public syncFriendShadow(pose: FriendShadowPose): void {
    if (!this.friendShadowMesh) return;
    this.friendShadowMesh.visible = pose.visible;
    if (pose.visible) {
      this.friendGroup.position.set(pose.x, 0, pose.z);
      this.friendGroup.rotation.y = pose.yawRad;
    }
  }

  public update(dt: number, camera?: THREE.PerspectiveCamera, viewportW = 1280, viewportH = 720): void {
    this.playerMesh?.update(dt);
    this.staffKenji?.update(dt);
    this.vipSophia?.update(dt);
    for (const g of this.guestNpcs) g.update(dt);
    if (this.activeMode === '3dgs' && this.gsplatReady && this.playerGsplat && camera && this.playerMesh) {
      if (this.gsMoveWeight > 0.05) {
        this.gsBobTime += dt * (this.gsRunWeight > 0.3 ? 11.0 : 7.0);
        this.playerGsplat.group.position.y += Math.abs(Math.sin(this.gsBobTime)) * (this.gsRunWeight > 0.3 ? 0.032 : 0.016) * this.gsMoveWeight;
        this.playerGsplat.group.rotation.x = (this.gsRunWeight > 0.3 ? 0.10 : 0.03) * this.gsMoveWeight;
      } else {
        this.playerGsplat.group.rotation.x = 0;
      }
      this.playerGsplat.updateFromDriver(camera, viewportW, viewportH);
    }
  }

  public dispose(): void {
    this.playerMesh?.dispose();
    this.playerGsplat?.dispose();
    this.staffKenji?.dispose();
    this.vipSophia?.dispose();
    for (const g of this.guestNpcs) g.dispose();
    this.guestNpcs.length = 0;
    if (this.friendShadowMesh) {
      this.friendShadowMesh.geometry.dispose();
      (this.friendShadowMesh.material as THREE.Material).dispose();
      this.friendShadowMesh = null;
    }
    this.scene.remove(this.playerGroup, this.npcGroup, this.friendGroup);
  }
}
