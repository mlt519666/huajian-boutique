import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface BoutiqueControls {
  orbit: OrbitControls;
  update(dt: number): void;
  setPoseImmediate(pos: THREE.Vector3, target: THREE.Vector3, fovDeg?: number): void;
  setEnabled(enabled: boolean): void;
  dispose(): void;
}

export function createBoutiqueControls(
  camera: THREE.PerspectiveCamera,
  domElement: HTMLElement,
): BoutiqueControls {
  const orbit = new OrbitControls(camera, domElement);
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.085;
  orbit.rotateSpeed = 0.65;
  orbit.panSpeed = 0.65;
  orbit.zoomSpeed = 0.8;
  orbit.minDistance = 0.35;
  orbit.maxDistance = 12.0;
  orbit.maxPolarAngle = Math.PI * 0.56;
  orbit.minPolarAngle = 0.12;
  orbit.target.set(0, 1.15, -1.8);
  orbit.update();

  const keys = new Set<string>();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const move = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  let enabled = true;
  let manualBypassFrames = 0;

  const onKeyDown = (e: KeyboardEvent): void => {
    keys.add(e.code);
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    keys.delete(e.code);
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return {
    orbit,
    setEnabled(val: boolean): void {
      enabled = val;
      orbit.enabled = val;
    },
    setPoseImmediate(pos: THREE.Vector3, target: THREE.Vector3, fovDeg?: number): void {
      const wasDamping = orbit.enableDamping;
      orbit.enableDamping = false;
      camera.position.copy(pos);
      orbit.target.copy(target);
      if (fovDeg !== undefined && Math.abs(camera.fov - fovDeg) > 0.01) {
        camera.fov = fovDeg;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(target);
      orbit.update();
      camera.updateMatrixWorld();
      orbit.enableDamping = wasDamping;
      // Avoid damping drift during benchmark captures
      manualBypassFrames = 10;
    },
    update(dt: number): void {
      if (!enabled) return;
      if (manualBypassFrames > 0) {
        manualBypassFrames--;
        return;
      }

      if (keys.size > 0) {
        const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 4.2 : 2.2;
        camera.getWorldDirection(forward);
        forward.y = 0;
        if (forward.lengthSq() > 1e-6) forward.normalize();
        right.crossVectors(forward, up).normalize();
        move.set(0, 0, 0);

        if (keys.has('KeyW') || keys.has('ArrowUp')) move.add(forward);
        if (keys.has('KeyS') || keys.has('ArrowDown')) move.sub(forward);
        if (keys.has('KeyD') || keys.has('ArrowRight')) move.add(right);
        if (keys.has('KeyA') || keys.has('ArrowLeft')) move.sub(right);

        if (move.lengthSq() > 0) {
          move.normalize().multiplyScalar(speed * Math.min(dt, 0.05));
          camera.position.add(move);
          orbit.target.add(move);
          // Clamp softly inside 1F boutique interior
          camera.position.x = THREE.MathUtils.clamp(camera.position.x, -6.1, 6.1);
          camera.position.z = THREE.MathUtils.clamp(camera.position.z, -5.6, 5.0);
        }
      }
      orbit.update();
    },
    dispose(): void {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      orbit.dispose();
    },
  };
}
