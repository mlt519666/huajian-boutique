import { Component, type ReactNode, useCallback, useEffect, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { benchController } from './bench/api';
import type { CameraPresetId } from './bench/types';
import { CameraRig } from './scene/CameraRig';
import { Characters, type CharacterRuntimeHandle } from './scene/Characters';
import { Lights } from './scene/Lights';
import { RenderStatsDriver } from './scene/RenderStatsDriver';
import { StoreStage } from './scene/StoreStage';
import { useSceneStore } from './store/sceneStore';

class SceneErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(err: Error) {
    return { error: err.message };
  }
  componentDidCatch(err: Error) {
    benchController.recordError(`SceneErrorBoundary: ${err.message}`);
  }
  render() {
    if (this.state.error) {
      return <div className="error-banner">Render Error: {this.state.error}</div>;
    }
    return this.props.children;
  }
}

function MinimalHud() {
  const hudVisible = useSceneStore((s) => s.hudVisible);
  const mode = useSceneStore((s) => s.mode);
  const stageReady = useSceneStore((s) => s.stageReady);
  const cameraPreset = useSceneStore((s) => s.cameraPreset);
  const hudDrawCalls = useSceneStore((s) => s.hudDrawCalls);
  const hudTris = useSceneStore((s) => s.hudTris);
  const hudFps = useSceneStore((s) => s.hudFps);
  const hudVramMiB = useSceneStore((s) => s.hudVramMiB);
  const hudBackend = useSceneStore((s) => s.hudBackend);

  if (!hudVisible) return null;

  return (
    <>
      <div className="hud-corner hud-tl">
        FLEUR / R3F v9.8.2 · {hudBackend.toUpperCase()} · {mode} · P{stageReady} · {cameraPreset}
      </div>
      <div className="hud-corner hud-br">
        {hudFps} FPS · {hudDrawCalls} DC · {hudTris} TRI · {hudVramMiB.toFixed(1)} MiB
      </div>
    </>
  );
}

export function App() {
  const handlesRef = useRef<Map<string, CharacterRuntimeHandle>>(new Map());
  const activeAnimCountRef = useRef(0);
  const applyCameraRef = useRef<(presetId: CameraPresetId) => void>(() => {});
  const orbitTourActiveRef = useRef(false);
  const orbitTourElapsedRef = useRef(0);
  const phase2FlagsRef = useRef({ fixtures: false, chars: false });

  useEffect(() => {
    benchController.markShellVisible();
  }, []);

  const checkPhase2Done = useCallback(() => {
    if (phase2FlagsRef.current.fixtures && phase2FlagsRef.current.chars) {
      benchController.markStageReady(2);
    }
  }, []);

  const onPhase2FixturesReady = useCallback(() => {
    phase2FlagsRef.current.fixtures = true;
    checkPhase2Done();
  }, [checkPhase2Done]);

  const onPhase2CharactersReady = useCallback(() => {
    phase2FlagsRef.current.chars = true;
    checkPhase2Done();
  }, [checkPhase2Done]);

  return (
    <div className="app-root">
      <SceneErrorBoundary>
        <Canvas
          shadows="percentage"
          dpr={[1, 2]}
          camera={{ position: [0.0, 3.15, 4.65], fov: 58, near: 0.08, far: 60 }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.0,
            outputColorSpace: THREE.SRGBColorSpace,
          }}
          onCreated={({ gl }) => {
            gl.shadowMap.enabled = true;
            gl.shadowMap.type = THREE.PCFShadowMap;
            gl.info.autoReset = false;
          }}
        >
          <Lights />
          <StoreStage onPhase2FixturesReady={onPhase2FixturesReady} />
          <Characters
            handlesRef={handlesRef}
            onPhase2CharactersReady={onPhase2CharactersReady}
            activeAnimCountRef={activeAnimCountRef}
          />
          <CameraRig
            handlesRef={handlesRef}
            orbitTourActiveRef={orbitTourActiveRef}
            orbitTourElapsedRef={orbitTourElapsedRef}
            applyCameraRef={applyCameraRef}
          />
          <RenderStatsDriver
            handlesRef={handlesRef}
            activeAnimCountRef={activeAnimCountRef}
            applyCameraRef={applyCameraRef}
            orbitTourActiveRef={orbitTourActiveRef}
            orbitTourElapsedRef={orbitTourElapsedRef}
          />
        </Canvas>
      </SceneErrorBoundary>
      <MinimalHud />
    </div>
  );
}
export default App;
