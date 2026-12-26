import { useEffect, useMemo } from 'react';
import { Environment, Lightformer } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { isCharacterPreset } from '../bench/cameras';
import { useSceneStore } from '../store/sceneStore';

export function Lights() {
  const mode = useSceneStore((s) => s.mode);
  const cameraPreset = useSceneStore((s) => s.cameraPreset);
  const isCharCloseUp = isCharacterPreset(cameraPreset);
  const isMobile = typeof window !== 'undefined' && window.innerWidth <= 500;
  const shadowSize = isMobile ? 1024 : 1536;

  const { gl } = useThree();
  const dirTarget = useMemo(() => {
    const obj = new THREE.Object3D();
    obj.position.set(0, 0.8, 0);
    return obj;
  }, []);

  useEffect(() => {
    gl.toneMapping =
      mode === 'enhanced' ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.0;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFShadowMap;
    return () => {
      dirTarget.removeFromParent();
    };
  }, [gl, mode, dirTarget]);

  // 3000K balanced portrait rig for 6-preset character exam vs Scheme A parity store rig
  const keyColor = isCharCloseUp ? '#ffd9a8' : '#fff1d8';
  const keyIntensity = isCharCloseUp ? 2.1 : 1.8;
  const hemiIntensity = isCharCloseUp ? 1.15 : 1.44;
  const fillLightIntensity = isCharCloseUp ? 0.65 : 0;

  return (
    <group name="fleur-lights">
      <color attach="background" args={['#ded9cb']} />
      <primitive object={dirTarget} />

      {/* Scheme A: Hemisphere Light — Sky #FFFAF0 / Ground #C3B8AD / 1.44 */}
      <hemisphereLight args={['#fffaf0', '#c3b8ad', hemiIntensity]} />

      {/* Scheme A: Main Directional Light (-4, 9, 6) -> (0, 0.8, 0) */}
      <directionalLight
        color={keyColor}
        intensity={keyIntensity}
        position={[-4, 9, 6]}
        target={dirTarget}
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-radius={3}
        shadow-normalBias={0.009}
        shadow-bias={-0.00032}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-near={0.4}
        shadow-camera-far={26}
      />

      {/* Scheme A: Two warm pendant PointLights (#FFDFB5, intensity 5.7, distance 6, decay 1.6) */}
      <pointLight
        color="#ffdfb5"
        intensity={5.7}
        distance={6}
        decay={1.6}
        position={[-3, 3, -2]}
      />
      <pointLight
        color="#ffdfb5"
        intensity={5.7}
        distance={6}
        decay={1.6}
        position={[3, 3, -2]}
      />

      {/* Character 6-preset 3000K soft frontal fill (disabled in shop parity shots) */}
      {isCharCloseUp && (
        <directionalLight
          color="#ffe3bf"
          intensity={fillLightIntensity}
          position={[2.5, 2.2, 4.0]}
        />
      )}

      {/* Enhanced mode boutique focal accents (strictly isolated from parity scoring) */}
      {mode === 'enhanced' && !isCharCloseUp && (
        <>
          <pointLight color="#ffdcb0" intensity={4.0} distance={5} decay={2} position={[0, 3.5, 0.35]} />
          <pointLight color="#e8f0ff" intensity={3.2} distance={8} decay={1.5} position={[5.9, 2.1, 2.0]} />
          <pointLight color="#e8f0ff" intensity={2.8} distance={8} decay={1.5} position={[5.9, 2.1, -2.0]} />
        </>
      )}

      {/* Zero-CDN procedural warm-white studio Environment via Lightformers */}
      <Environment resolution={128} frames={1} environmentIntensity={isCharCloseUp ? 0.55 : 0.45}>
        <Lightformer
          form="rect"
          intensity={1.6}
          color="#fff6e8"
          scale={[12, 10, 1]}
          position={[0, 6, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.9}
          color="#eef3ff"
          scale={[8, 4, 1]}
          position={[8, 2.5, 0]}
          rotation={[0, -Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#ffe7c7"
          scale={[10, 4, 1]}
          position={[-8, 2.5, 2]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <Lightformer
          form="ring"
          intensity={0.9}
          color="#d8cdc0"
          scale={[10, 10, 1]}
          position={[0, -3, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>
    </group>
  );
}
