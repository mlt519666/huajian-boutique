import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { benchController } from '../bench/api';
import {
  ASSETS_BASE,
  ENABLED_FIXTURES,
  GARMENT_ASSETS,
  SHELL_ASSET_URL,
  disposeObject3D,
  loadGlbTracked,
} from '../bench/assets';
import { useSceneStore } from '../store/sceneStore';

function applyShadowFlags(root: THREE.Object3D, cast: boolean, receive: boolean): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const mat of mats) {
      if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const std = mat as THREE.MeshStandardMaterial;
        if (std.map) std.map.colorSpace = THREE.SRGBColorSpace;
      }
    }
  });
}

function createContactShadowMaterial(): THREE.MeshBasicMaterial {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(38, 30, 24, 0.28)');
    grad.addColorStop(0.55, 'rgba(38, 30, 24, 0.12)');
    grad.addColorStop(1, 'rgba(38, 30, 24, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
}

export interface StoreStageProps {
  onPhase2FixturesReady: () => void;
}

export function StoreStage({ onPhase2FixturesReady }: StoreStageProps) {
  const disposed = useSceneStore((s) => s.disposed);
  const garmentIndex = useSceneStore((s) => s.garmentIndex);

  const [shellRoot, setShellRoot] = useState<THREE.Object3D | null>(null);
  const [fixtures, setFixtures] = useState<Array<{ id: string; root: THREE.Object3D; pos: [number, number, number]; rotY: number; scale: number }>>([]);
  const [garments, setGarments] = useState<Array<{ id: string; root: THREE.Object3D; pos: [number, number, number]; rotY: number; scale: number }>>([]);
  const [shadowMat, setShadowMat] = useState<THREE.MeshBasicMaterial | null>(null);

  useEffect(() => {
    const mat = createContactShadowMaterial();
    setShadowMat(mat);
    return () => {
      mat.map?.dispose();
      mat.dispose();
    };
  }, []);

  // Phase 1: 1F Architectural shell
  useEffect(() => {
    if (disposed) return;
    let alive = true;
    loadGlbTracked(
      'arch/fleur_main_shell_v3',
      SHELL_ASSET_URL,
      1,
      (e) => benchController.recordTiming(e),
      (m) => benchController.recordError(m),
    )
      .then((gltf) => {
        if (!alive) return;
        const clone = gltf.scene.clone(true);
        applyShadowFlags(clone, false, true);
        setShellRoot(clone);
        benchController.markStageReady(1);
        // Fire first-draw right after React commits shell and next frame submits draw
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (alive) benchController.markFirstDraw();
          });
        });
      })
      .catch(() => {
        if (alive) benchController.markStageReady(1);
      });

    return () => {
      alive = false;
    };
  }, [disposed]);

  // Phase 2: Enabled fixtures from layout-f1-bench.json (no duplicate counter/chandelier/facade)
  useEffect(() => {
    if (disposed || !shellRoot) return;
    let alive = true;

    Promise.all(
      ENABLED_FIXTURES.map(async (fx) => {
        try {
          const gltf = await loadGlbTracked(
            fx.id,
            `${ASSETS_BASE}/${fx.file}`,
            2,
            (e) => benchController.recordTiming(e),
            (m) => benchController.recordError(m),
          );
          const root = gltf.scene.clone(true);
          applyShadowFlags(root, fx.id !== 'fx_jute_rug_center', true);
          return {
            id: fx.id,
            root,
            pos: fx.position,
            rotY: (fx.rotationYDeg * Math.PI) / 180,
            scale: fx.scale,
          };
        } catch {
          return null;
        }
      }),
    ).then((loaded) => {
      if (!alive) return;
      setFixtures(loaded.filter((x): x is NonNullable<typeof x> => x !== null));
      onPhase2FixturesReady();
    });

    return () => {
      alive = false;
    };
  }, [disposed, shellRoot, onPhase2FixturesReady]);

  // Phase 3: Staggered garment showcase loading (yields between assets to keep 1% low FPS high)
  useEffect(() => {
    if (disposed || !shellRoot || fixtures.length === 0) return;
    let alive = true;
    const loadedItems: Array<{ id: string; root: THREE.Object3D; pos: [number, number, number]; rotY: number; scale: number }> = [];

    (async () => {
      for (const g of GARMENT_ASSETS) {
        if (!alive) return;
        await new Promise<void>((r) => setTimeout(r, 80));
        try {
          const gltf = await loadGlbTracked(
            `garments/${g.id}`,
            `${ASSETS_BASE}/${g.file}`,
            3,
            (e) => benchController.recordTiming(e),
            (m) => benchController.recordError(m),
          );
          if (!alive) return;
          const root = gltf.scene.clone(true);
          applyShadowFlags(root, true, true);
          loadedItems.push({
            id: g.id,
            root,
            pos: g.position,
            rotY: (g.rotYDeg * Math.PI) / 180,
            scale: g.scale,
          });
          setGarments([...loadedItems]);
        } catch {
          // Recorded in waterfall errors
        }
      }
      if (alive) benchController.markStageReady(3);
    })();

    return () => {
      alive = false;
    };
  }, [disposed, shellRoot, fixtures.length]);

  useEffect(() => {
    return () => {
      if (shellRoot) disposeObject3D(shellRoot);
    };
  }, [shellRoot]);

  if (disposed) return null;

  return (
    <group name="fleur-store-stage">
      {shellRoot && <primitive object={shellRoot} name="arch-shell" />}

      {fixtures.map((fx) => (
        <group
          key={fx.id}
          name={fx.id}
          position={fx.pos}
          rotation={[0, fx.rotY, 0]}
          scale={fx.scale}
        >
          <primitive object={fx.root} dispose={null} />
          {shadowMat && fx.id !== 'fx_jute_rug_center' && (
            <mesh
              position={[0, 0.004, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              scale={[1.4, 0.9, 1]}
              material={shadowMat}
              renderOrder={1}
            >
              <planeGeometry args={[1, 1]} />
            </mesh>
          )}
        </group>
      ))}

      {/* Phase 3 garments: swap-garment-cycle highlights active slot cleanly */}
      {garments.map((g, i) => (
        <primitive
          key={g.id}
          object={g.root}
          dispose={null}
          name={`garment-${g.id}`}
          position={g.pos}
          rotation={[0, g.rotY + (i === garmentIndex ? 0.35 : 0), 0]}
          scale={i === garmentIndex ? g.scale * 1.06 : g.scale * 0.98}
        />
      ))}
    </group>
  );
}
