import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {
  type AssetBudgetManager,
  disposeObjectSubtree,
  estimateObjectVramBytes,
} from './assetBudget';
import {
  buildVipFittingRoomCurtain,
  configureMeshLayer,
  createHerringboneParquetTextures,
  hangGarmentOnRail,
  isGlassMaterial,
  type FleurLayoutData,
  type LayoutFixtureEntry,
  type ParquetTextureSet,
} from './boutiqueCraft';
export type { FleurLayoutData, LayoutFixtureEntry };
import {
  applyBoutiquePbr,
  buildEastWindowSunbeams,
  createBoutiquePbrSet,
  type BoutiquePbrSet,
} from './boutiquePbr';

const DEG2RAD = Math.PI / 180;

export interface PrintApplyOptions {
  /** Subtle tint multiplier to keep printed ink from blowing out highlights. */
  opacity?: number;
  /** Slight roughness shift to stay true to matte linen/silk weave (default keeps fabric feel). */
  roughnessDelta?: number;
}

interface PrintSlotTarget {
  material: THREE.MeshStandardMaterial;
  originalMap: THREE.Texture | null;
  originalColor: THREE.Color;
  originalRoughness: number;
}

export interface FleurSceneShellHandle {
  readonly shellGroup: THREE.Group;
  readonly fixturesGroup: THREE.Group;
  readonly garmentsGroup: THREE.Group;
  readonly fixturesById: Map<string, THREE.Object3D>;
  getLayout(): FleurLayoutData;
  getInteriorBounds(): THREE.Box3;
  loadShell(): Promise<THREE.Group>;
  loadFixtures(): Promise<Map<string, THREE.Object3D>>;
  loadRackGarments(): Promise<number>;
  applyPrintTexture(canvasTexture: THREE.CanvasTexture | null, options?: PrintApplyOptions): number;
  dispose(): void;
}

async function loadGltf(loader: GLTFLoader, url: string): Promise<GLTF> {
  const resp = await fetch(url, { cache: 'no-cache' });
  if (!resp.ok) throw new Error(`Failed to fetch GLB (${resp.status}): ${url}`);
  const buffer = await resp.arrayBuffer();
  const baseDir = url.slice(0, url.lastIndexOf('/') + 1);
  return new Promise<GLTF>((resolve, reject) => {
    loader.parse(buffer, baseDir, resolve, reject);
  });
}

export interface CreateSceneShellOptions {
  scene: THREE.Scene;
  budget?: AssetBudgetManager;
  quality?: 'cinema' | 'mobile_64mb';
  assetsBaseUrl?: string;
  layoutUrl?: string;
}

export async function createFleurSceneShell(
  options: CreateSceneShellOptions,
): Promise<FleurSceneShellHandle> {
  const assetsBase = (options.assetsBaseUrl ?? '/assets').replace(/\/+$/, '');
  const layoutUrl = options.layoutUrl ?? '/studio/benchmarks/layout-f1-bench.json';
  const resp = await fetch(layoutUrl, { cache: 'no-cache' });
  if (!resp.ok) throw new Error(`Failed to fetch layout JSON (${resp.status}): ${layoutUrl}`);
  const layout = (await resp.json()) as FleurLayoutData;

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);

  const shellGroup = new THREE.Group();
  shellGroup.name = 'fleur_shell_group';
  const fixturesGroup = new THREE.Group();
  fixturesGroup.name = 'fleur_fixtures_group';
  const garmentsGroup = new THREE.Group();
  garmentsGroup.name = 'fleur_rack_garments_group';
  options.scene.add(shellGroup, fixturesGroup, garmentsGroup);

  const fixturesById = new Map<string, THREE.Object3D>();
  const printSlots: PrintSlotTarget[] = [];
  const registeredBudgetKeys: string[] = [];
  let parquetTex: ParquetTextureSet | null = null;
  let parquetFloorMesh: THREE.Mesh | null = null;
  let pbrSet: BoutiquePbrSet | null = null;
  let lightMapTex: THREE.Texture | null = null;
  let sunbeamsGroup: THREE.Group | null = null;
  let curtainGroup: THREE.Group | null = null;

  const trackAsset = (key: string, obj: THREE.Object3D): void => {
    if (!options.budget) return;
    options.budget.acquire(key, { dispose: () => disposeObjectSubtree(obj) }, estimateObjectVramBytes(obj));
    registeredBudgetKeys.push(key);
  };

  const loadShell = async (): Promise<THREE.Group> => {
    const gltf = await loadGltf(loader, `${assetsBase}/${layout.shell.file}`);
    const root = gltf.scene;
    root.name = 'fleur_main_shell_v3';
    root.position.set(...layout.shell.position);
    root.rotation.y = layout.shell.rotationYDeg * DEG2RAD;
    root.scale.setScalar(layout.shell.scale);

    const isMobile = options.quality === 'mobile_64mb';
    if (!pbrSet) pbrSet = createBoutiquePbrSet(isMobile);
    if (!lightMapTex) {
      const lmUrl = `${assetsBase}/arch/fleur_shell_lightmap_${isMobile ? '512' : '1024'}.webp`;
      const probe = await fetch(lmUrl, { method: 'HEAD', cache: 'no-cache' }).catch(() => null);
      if (probe?.ok) {
        const tex = await new THREE.TextureLoader().loadAsync(lmUrl).catch(() => null);
        if (tex) {
          tex.flipY = false;
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.channel = 1;
          tex.needsUpdate = true;
          lightMapTex = tex;
        }
      }
    }
    if (!parquetTex) parquetTex = createHerringboneParquetTextures(isMobile ? 256 : 512, 6, !isMobile);
    if (!parquetFloorMesh) {
      const fGeo = new THREE.PlaneGeometry(13.1, 11.3);
      fGeo.rotateX(-Math.PI / 2);
      const fMat = new THREE.MeshStandardMaterial({
        name: 'fleur_herringbone_oak_floor',
        color: 0xffffff,
        map: parquetTex.colorMap,
        bumpMap: isMobile ? null : parquetTex.bumpMap,
        bumpScale: isMobile ? 0 : 0.015,
        roughness: 0.62,
        metalness: 0.02,
      });
      parquetFloorMesh = new THREE.Mesh(fGeo, fMat);
      parquetFloorMesh.name = 'fleur_herringbone_oak_plane';
      parquetFloorMesh.position.set(0, 0.0005, -0.35);
      parquetFloorMesh.receiveShadow = true;
      parquetFloorMesh.castShadow = false;
      parquetFloorMesh.renderOrder = 1;
      shellGroup.add(parquetFloorMesh);
    }

    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      configureMeshLayer(mesh, true);
    });
    applyBoutiquePbr(root, pbrSet, lightMapTex, isMobile);
    if (!isMobile && !sunbeamsGroup) {
      sunbeamsGroup = buildEastWindowSunbeams();
      shellGroup.add(sunbeamsGroup);
    }

    shellGroup.add(root);
    root.updateMatrixWorld(true);
    trackAsset('shell:fleur_main_shell_v3', root);
    return root;
  };

  const loadFixtures = async (): Promise<Map<string, THREE.Object3D>> => {
    // Deduplication guard: skip fixtures with enabledInBakeoff === false (shell already bakes counter/chandelier)
    const activeFixtures = layout.fixtures.filter((fx) => fx.enabledInBakeoff !== false);
    const settled = await Promise.allSettled(
      activeFixtures.map(async (fx) => {
        const gltf = await loadGltf(loader, `${assetsBase}/${fx.file}`);
        return { fx, obj: gltf.scene };
      }),
    );

    for (const item of settled) {
      if (item.status !== 'fulfilled') continue;
      const { fx, obj } = item.value;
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
        configureMeshLayer(mesh, false);
      });

      fixturesGroup.add(obj);
      if (pbrSet) applyBoutiquePbr(obj, pbrSet, null, options.quality === 'mobile_64mb');
      obj.updateMatrixWorld(true);
      fixturesById.set(fx.id, obj);
      trackAsset(`fixture:${fx.id}`, obj);
    }

    if (!curtainGroup) {
      curtainGroup = buildVipFittingRoomCurtain(fixturesById.get('fx_fitting_room_vip'));
      fixturesGroup.add(curtainGroup);
    }

    return fixturesById;
  };

  const capturePrintSlot = (obj: THREE.Object3D): void => {
    const seen = new Set<string>();
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats: THREE.Material[] = [];

      for (const raw of mats) {
        const std = raw as THREE.MeshStandardMaterial;
        if (!std.isMeshStandardMaterial || isGlassMaterial(std)) {
          nextMats.push(raw);
          continue;
        }
        // Clone sample garment material so applying a custom print never contaminates shared fixtures.
        const cloned = std.clone();
        if (!seen.has(cloned.uuid)) {
          seen.add(cloned.uuid);
          printSlots.push({
            material: cloned,
            originalMap: cloned.map ?? null,
            originalColor: cloned.color.clone(),
            originalRoughness: cloned.roughness,
          });
        }
        nextMats.push(cloned);
      }
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    });
  };

  const loadRackGarments = async (): Promise<number> => {
    const archRack = fixturesById.get('fx_arch_rack_powerwall');
    const dblRack = fixturesById.get('fx_double_rack_front_right');
    const archRailY = archRack ? Math.min(new THREE.Box3().setFromObject(archRack).max.y * 0.78, 1.62) : 1.58;
    const dblRailY = dblRack ? Math.min(new THREE.Box3().setFromObject(dblRack).max.y * 0.88, 1.52) : 1.48;

    let mounted = 0;
    const sources: Array<{ file: string; placements: Array<{ name: string; x: number; y: number; z: number; rotY: number; scale: number }> }> = [
      {
        file: 'garments/cat_shirt.glb',
        placements: [
          { name: 'Var_Shirt', x: -0.34, y: archRailY, z: -4.55, rotY: 0, scale: 0.92 },
          { name: 'Var_Knit', x: 0.34, y: archRailY, z: -4.55, rotY: 0, scale: 0.92 },
        ],
      },
      {
        file: 'garments/cat_coat.glb',
        placements: [
          { name: 'Var_BlazerSingle', x: 3.65, y: dblRailY, z: 2.75, rotY: -18, scale: 0.88 },
          { name: 'Var_Trench', x: 4.18, y: dblRailY, z: 2.95, rotY: -18, scale: 0.88 },
        ],
      },
    ];

    const settled = await Promise.allSettled(
      sources.map(async (src) => ({ src, gltf: await loadGltf(loader, `${assetsBase}/${src.file}`) })),
    );

    for (const item of settled) {
      if (item.status !== 'fulfilled') continue;
      const { src, gltf } = item.value;
      for (const p of src.placements) {
        const node = gltf.scene.getObjectByName(p.name);
        if (!node) continue;
        const clone = node.clone(true);
        clone.visible = true;
        clone.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          configureMeshLayer(mesh, false);
        });
        capturePrintSlot(clone);
        hangGarmentOnRail(clone, p.x, p.y, p.z, p.rotY, p.scale);
        garmentsGroup.add(clone);
        mounted += 1;
      }
      disposeObjectSubtree(gltf.scene);
    }

    if (mounted > 0) {
      trackAsset('garments:rack_samples', garmentsGroup);
    }
    return mounted;
  };

  /**
   * Hot-swap a 600-point CanvasTexture motif onto sample rack garments.
   * Preserves original roughness/sheen/normal so ink integrates into fabric weave without a plastic look.
   * Caller retains ownership of `canvasTexture` for safe repeated hot-swaps.
   */
  const applyPrintTexture = (canvasTexture: THREE.CanvasTexture | null, opts: PrintApplyOptions = {}): number => {
    if (canvasTexture) {
      canvasTexture.colorSpace = THREE.SRGBColorSpace;
      canvasTexture.flipY = false;
      canvasTexture.wrapS = THREE.RepeatWrapping;
      canvasTexture.wrapT = THREE.RepeatWrapping;
      canvasTexture.anisotropy = 4;
      canvasTexture.needsUpdate = true;
    }
    const roughnessDelta = opts.roughnessDelta ?? 0.0;
    const opacity = opts.opacity ?? 1.0;

    for (const slot of printSlots) {
      const mat = slot.material;
      if (!canvasTexture) {
        mat.map = slot.originalMap;
        mat.color.copy(slot.originalColor);
        mat.roughness = slot.originalRoughness;
      } else {
        mat.map = canvasTexture;
        // Blend lightly toward neutral white so dyed ink reads cleanly under 3000K ACES lighting.
        mat.color.copy(slot.originalColor).lerp(new THREE.Color(0xffffff), Math.min(1, 0.72 * opacity));
        // Water-based dye barely changes cloth roughness (prevents glossy sticker artifact).
        mat.roughness = Math.min(0.96, Math.max(0.45, slot.originalRoughness + roughnessDelta));
      }
      mat.needsUpdate = true;
    }
    return printSlots.length;
  };

  const getInteriorBounds = (): THREE.Box3 => {
    const { min, max } = layout.metrics.shellInteriorBoundsM;
    return new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max));
  };

  const dispose = (): void => {
    for (const slot of printSlots) slot.material.map = slot.originalMap;
    if (options.budget) {
      for (const key of registeredBudgetKeys) options.budget.disposeKey(key);
      registeredBudgetKeys.length = 0;
    } else {
      disposeObjectSubtree(shellGroup);
      disposeObjectSubtree(fixturesGroup);
      disposeObjectSubtree(garmentsGroup);
    }
    if (parquetFloorMesh) { parquetFloorMesh.geometry.dispose(); (parquetFloorMesh.material as THREE.Material).dispose(); parquetFloorMesh = null; }
    if (parquetTex) { parquetTex.dispose(); parquetTex = null; }
    if (sunbeamsGroup) { disposeObjectSubtree(sunbeamsGroup); sunbeamsGroup = null; }
    if (lightMapTex) { lightMapTex.dispose(); lightMapTex = null; }
    if (pbrSet) { pbrSet.dispose(); pbrSet = null; }
    if (curtainGroup) { disposeObjectSubtree(curtainGroup); curtainGroup = null; }
    shellGroup.removeFromParent();
    fixturesGroup.removeFromParent();
    garmentsGroup.removeFromParent();
    fixturesById.clear();
    printSlots.length = 0;
  };

  return {
    shellGroup,
    fixturesGroup,
    garmentsGroup,
    fixturesById,
    getLayout: () => layout,
    getInteriorBounds,
    loadShell,
    loadFixtures,
    loadRackGarments,
    applyPrintTexture,
    dispose,
  };
}
