import { useCallback, useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { resolveCharacterSpec } from '../bench/assets';
import {
  SHOP_CAMERAS,
  computeCharacterCameraPose,
  isCharacterPreset,
  isShopPreset,
} from '../bench/cameras';
import type { CameraPresetId } from '../bench/types';
import { useSceneStore } from '../store/sceneStore';
import type { CharacterRuntimeHandle } from './Characters';

const POS_OUT: [number, number, number] = [0, 3.15, 4.65];
const TGT_OUT: [number, number, number] = [0, 1.15, -1.8];
const HEAD_WORLD_SCRATCH = new THREE.Vector3();

export interface CameraRigProps {
  handlesRef: React.MutableRefObject<Map<string, CharacterRuntimeHandle>>;
  orbitTourActiveRef: React.MutableRefObject<boolean>;
  orbitTourElapsedRef: React.MutableRefObject<number>;
  applyCameraRef: React.MutableRefObject<(presetId: CameraPresetId) => void>;
}

export function CameraRig({
  handlesRef,
  orbitTourActiveRef,
  orbitTourElapsedRef,
  applyCameraRef,
}: CameraRigProps) {
  const { camera, size } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const cameraPreset = useSceneStore((s) => s.cameraPreset);
  const cameraSeq = useSceneStore((s) => s.cameraSeq);
  const activeCharId = useSceneStore((s) => s.activeCharId);

  const applyCameraImmediate = useCallback(
    (presetId: CameraPresetId) => {
      const persp = camera as THREE.PerspectiveCamera;
      const isMobile = size.width <= 500 || size.height > size.width;

      if (isShopPreset(presetId)) {
        const spec = SHOP_CAMERAS[presetId];
        persp.position.set(spec.position[0], spec.position[1], spec.position[2]);
        persp.fov = isMobile && spec.mobileFov ? spec.mobileFov : spec.fov;
        persp.updateProjectionMatrix();
        if (controlsRef.current) {
          controlsRef.current.target.set(spec.target[0], spec.target[1], spec.target[2]);
          controlsRef.current.update();
        } else {
          persp.lookAt(spec.target[0], spec.target[1], spec.target[2]);
        }
        return;
      }

      if (isCharacterPreset(presetId)) {
        const charSpec = resolveCharacterSpec(activeCharId);
        const handle = handlesRef.current.get(charSpec.id);
        let hx = charSpec.position[0];
        let hy = 1.56;
        let hz = charSpec.position[2];
        let rx = charSpec.position[0];
        let rz = charSpec.position[2];

        if (handle) {
          handle.root.updateMatrixWorld(true);
          rx = handle.spec.position[0];
          rz = handle.spec.position[2];
          if (handle.headBone) {
            handle.headBone.getWorldPosition(HEAD_WORLD_SCRATCH);
            hx = HEAD_WORLD_SCRATCH.x;
            hy = HEAD_WORLD_SCRATCH.y + 0.04;
            hz = HEAD_WORLD_SCRATCH.z;
          } else {
            hx = rx;
            hy = 1.54;
            hz = rz;
          }
        }

        const fov = computeCharacterCameraPose(
          presetId,
          rx,
          rz,
          hx,
          hy,
          hz,
          charSpec.rotationYDeg,
          POS_OUT,
          TGT_OUT,
        );
        persp.position.set(POS_OUT[0], POS_OUT[1], POS_OUT[2]);
        persp.fov = fov;
        persp.updateProjectionMatrix();
        if (controlsRef.current) {
          controlsRef.current.target.set(TGT_OUT[0], TGT_OUT[1], TGT_OUT[2]);
          controlsRef.current.update();
        } else {
          persp.lookAt(TGT_OUT[0], TGT_OUT[1], TGT_OUT[2]);
        }
      }
    },
    [camera, size.width, size.height, activeCharId, handlesRef],
  );

  useEffect(() => {
    applyCameraRef.current = applyCameraImmediate;
  }, [applyCameraImmediate, applyCameraRef]);

  useEffect(() => {
    applyCameraImmediate(cameraPreset);
  }, [cameraPreset, cameraSeq, applyCameraImmediate]);

  // Zero-allocation orbit tour during runPerfCapture(..., 'orbit_tour')
  useFrame((_, rawDelta) => {
    if (!orbitTourActiveRef.current) return;
    const delta = Math.min(rawDelta, 0.1);
    orbitTourElapsedRef.current += delta;
    const angle = orbitTourElapsedRef.current * 0.42;
    const radius = 4.65;
    const camX = Math.sin(angle) * radius * 0.62;
    const camZ = Math.cos(angle) * radius * 0.72 + 1.0;
    const camY = 2.45 + Math.sin(angle * 0.7) * 0.45;
    camera.position.set(camX, camY, camZ);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 1.12, -1.2);
      controlsRef.current.update();
    } else {
      camera.lookAt(0, 1.12, -1.2);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={false}
      enablePan
      maxPolarAngle={Math.PI * 0.495}
      minDistance={0.32}
      maxDistance={12.0}
      target={[0, 1.15, -1.8]}
    />
  );
}
