import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { benchController } from '../bench/api';
import {
  ASSETS_BASE,
  CHARACTER_CATALOG,
  EXTERNAL_ANIM_FILES,
  loadGlbTracked,
  resolveCharacterSpec,
  stripHorizontalRootMotion,
} from '../bench/assets';
import type { AnimState, CharacterSpec } from '../bench/types';
import { useSceneStore } from '../store/sceneStore';
import {
  type CharacterRuntimeHandle,
  applyWalkBurstOnHandle,
  collectBlinkTargets,
  findFootBone,
  findHeadBone,
  makeContactShadowMaterial,
  pickAction,
  tuneCharacterMaterials,
} from './characterHelpers';

export { type CharacterRuntimeHandle, applyWalkBurstOnHandle };

export interface CharactersProps {
  handlesRef: React.MutableRefObject<Map<string, CharacterRuntimeHandle>>;
  onPhase2CharactersReady: () => void;
  activeAnimCountRef: React.MutableRefObject<number>;
}

export function Characters({
  handlesRef,
  onPhase2CharactersReady,
  activeAnimCountRef,
}: CharactersProps) {
  const disposed = useSceneStore((s) => s.disposed);
  const activeCharId = useSceneStore((s) => s.activeCharId);
  const animState = useSceneStore((s) => s.animState);
  const freezeAtSec = useSceneStore((s) => s.freezeAtSec);
  const paused = useSceneStore((s) => s.paused);
  const blinkSeq = useSceneStore((s) => s.blinkSeq);

  const [loadedList, setLoadedList] = useState<CharacterRuntimeHandle[]>([]);
  const blinkStateRef = useRef({ timer: 2.2, closing: false, progress: 0, lastSeq: 0 });
  const gazeTimeRef = useRef(0);

  const contactMat = useMemo(() => makeContactShadowMaterial(), []);
  useEffect(() => {
    return () => {
      contactMat.map?.dispose();
      contactMat.dispose();
    };
  }, [contactMat]);

  const targetPkSpec = useMemo(() => resolveCharacterSpec(activeCharId), [activeCharId]);

  // Base Phase 2 cast: hero_legacy_smoothed + active PK character (default sophia_formal) + mei_casual
  const castSpecs = useMemo<CharacterSpec[]>(() => {
    const legacy = CHARACTER_CATALOG[0];
    const pkSlot = targetPkSpec.id === legacy.id ? CHARACTER_CATALOG[1] : targetPkSpec;
    const mei = CHARACTER_CATALOG[2];
    const list: CharacterSpec[] = [legacy, pkSlot];
    if (pkSlot.id !== mei.id) list.push(mei);
    return list;
  }, [targetPkSpec]);

  useEffect(() => {
    if (disposed) return;
    let alive = true;

    (async () => {
      const extClips: Partial<Record<AnimState, THREE.AnimationClip>> = {};
      await Promise.all(
        (Object.entries(EXTERNAL_ANIM_FILES) as Array<[AnimState, string]>).map(async ([k, file]) => {
          try {
            const gltf = await loadGlbTracked(
              `anim/${k}`,
              `${ASSETS_BASE}/${file}`,
              2,
              (e) => benchController.recordTiming(e),
              (m) => benchController.recordError(m),
            );
            if (gltf.animations[0]) extClips[k] = stripHorizontalRootMotion(gltf.animations[0]);
          } catch {
            // Logged in bench errors
          }
        }),
      );

      const handles: CharacterRuntimeHandle[] = [];
      for (const spec of castSpecs) {
        if (!alive) return;
        try {
          const gltf = await loadGlbTracked(
            `char/${spec.id}`,
            `${ASSETS_BASE}/${spec.file}`,
            2,
            (e) => benchController.recordTiming(e),
            (m) => benchController.recordError(m),
          );
          if (!alive) return;

          const root = skeletonClone(gltf.scene);
          tuneCharacterMaterials(root);
          const mixer = new THREE.AnimationMixer(root);
          const actions: Partial<Record<AnimState, THREE.AnimationAction>> = {};

          if (spec.usesExternalAnims) {
            if (extClips.idle) actions.idle = mixer.clipAction(extClips.idle);
            if (extClips.walk) actions.walk = mixer.clipAction(extClips.walk);
            if (extClips.talk) actions.talk = mixer.clipAction(extClips.talk);
          } else {
            const idleAct = pickAction(mixer, gltf.animations, /idle/i);
            const walkAct = pickAction(mixer, gltf.animations, /walk/i);
            const talkAct = pickAction(mixer, gltf.animations, /talk|wave|laugh/i);
            if (idleAct) actions.idle = idleAct;
            if (walkAct) actions.walk = walkAct;
            if (talkAct) actions.talk = talkAct;
          }

          const initial = actions.idle ?? actions.walk ?? actions.talk ?? null;
          if (initial) initial.play();

          handles.push({
            spec,
            root,
            headBone: findHeadBone(root),
            leftFoot: findFootBone(root, 'left'),
            rightFoot: findFootBone(root, 'right'),
            mixer,
            actions,
            blinkTargets: collectBlinkTargets(root),
            activeAction: initial,
          });
        } catch {
          // Recorded in waterfall errors
        }
      }

      if (!alive) return;
      handlesRef.current.clear();
      for (const h of handles) handlesRef.current.set(h.spec.id, h);
      activeAnimCountRef.current = handles.length;
      setLoadedList(handles);
      onPhase2CharactersReady();
    })();

    return () => {
      alive = false;
      for (const h of handlesRef.current.values()) {
        h.mixer.stopAllAction();
        h.mixer.uncacheRoot(h.root);
      }
    };
  }, [disposed, castSpecs, handlesRef, activeAnimCountRef, onPhase2CharactersReady]);

  useEffect(() => {
    for (const h of handlesRef.current.values()) {
      const next = h.actions[animState] ?? h.actions.idle ?? null;
      if (!next) continue;
      if (h.activeAction !== next) {
        h.activeAction?.fadeOut(0.18);
        next.reset().fadeIn(0.18).play();
        h.activeAction = next;
      }
      if (freezeAtSec !== null) {
        next.paused = true;
        next.time = freezeAtSec;
        h.mixer.update(0);
      } else {
        next.paused = false;
      }
    }
  }, [animState, freezeAtSec, loadedList, handlesRef]);

  useEffect(() => {
    if (blinkSeq !== blinkStateRef.current.lastSeq) {
      blinkStateRef.current.lastSeq = blinkSeq;
      blinkStateRef.current.closing = true;
      blinkStateRef.current.progress = 0;
    }
  }, [blinkSeq]);

  // Zero-allocation per-frame animation, natural blink, and subtle idle gaze
  useFrame((_, rawDelta) => {
    if (disposed || paused) return;
    const delta = Math.min(rawDelta, 0.05);
    gazeTimeRef.current += delta;

    const bs = blinkStateRef.current;
    let blinkWeight = 0;
    if (bs.closing) {
      bs.progress += delta * 7.5;
      if (bs.progress >= 1.0) {
        blinkWeight = Math.max(0, 2.0 - bs.progress);
        if (bs.progress >= 2.0) {
          bs.closing = false;
          bs.progress = 0;
          bs.timer = 2.8 + (gazeTimeRef.current % 1.9);
          blinkWeight = 0;
        }
      } else {
        blinkWeight = bs.progress;
      }
    } else {
      bs.timer -= delta;
      if (bs.timer <= 0) {
        bs.closing = true;
        bs.progress = 0;
      }
    }

    const headYawSway = Math.sin(gazeTimeRef.current * 0.7) * 0.04;
    for (const h of handlesRef.current.values()) {
      if (freezeAtSec === null) h.mixer.update(delta);
      for (let i = 0; i < h.blinkTargets.length; i++) {
        const bt = h.blinkTargets[i];
        if (bt.mesh.morphTargetInfluences) {
          bt.mesh.morphTargetInfluences[bt.index] = blinkWeight;
        }
      }
      if (h.headBone && animState === 'idle' && freezeAtSec === null) {
        h.headBone.rotation.y = Math.max(-0.08, Math.min(0.08, headYawSway));
      }
    }
  });

  if (disposed) return null;

  return (
    <group name="fleur-characters">
      {loadedList.map((h) => (
        <group
          key={h.spec.id}
          name={`char-${h.spec.id}`}
          position={h.spec.position}
          rotation={[0, (h.spec.rotationYDeg * Math.PI) / 180, 0]}
        >
          <primitive object={h.root} dispose={null} />
          <mesh
            position={[0, 0.004, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={[0.58, 0.58, 1]}
            material={contactMat}
            renderOrder={2}
          >
            <planeGeometry args={[1, 1]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
