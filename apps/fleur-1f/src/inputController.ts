/**
 * inputController.ts — Keyboard, right-drag orbit, left-click A* navigation, and resize bindings
 * extracted from main.ts (Stage 8 S8-5).
 */
import * as THREE from 'three';
import type { CameraPreset, CameraRig } from './locomotion/cameraRig.ts';
import { getActiveTriggerZones } from './locomotion/colliders.ts';
import type { GaitController } from './locomotion/gaitController.ts';

export interface InputControllerDeps {
  readonly canvas: HTMLCanvasElement;
  readonly camera: THREE.PerspectiveCamera;
  readonly cameraRig: CameraRig;
  readonly gait: GaitController;
  readonly onResize: (w: number, h: number) => void;
  readonly onPresetChanged: (preset: CameraPreset) => void;
  readonly onToggleColliders: () => void;
  readonly onClearCameraOverride: () => void;
  readonly onInteractZone: (zoneId: string) => void;
}

export interface InputFrame {
  readonly forward: number;
  readonly right: number;
  readonly sprint: boolean;
}

export class InputController {
  private readonly keys = new Set<string>();
  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private rightDragging = false;
  private lastPtrX = 0;
  private lastPtrY = 0;

  constructor(private readonly deps: InputControllerDeps) {
    this.bind();
  }

  public sampleMovement(joyX: number, joyY: number): InputFrame {
    const fwd =
      (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0) -
      (this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0) -
      joyY;
    const rgt =
      (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0) -
      (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0) +
      joyX;
    return {
      forward: Math.max(-1, Math.min(1, fwd)),
      right: Math.max(-1, Math.min(1, rgt)),
      sprint: this.keys.has('shift'),
    };
  }

  private bind(): void {
    const { canvas, camera, cameraRig, gait } = this.deps;

    window.addEventListener('keydown', (e) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === 'v') {
        this.deps.onClearCameraOverride();
        this.deps.onPresetChanged(cameraRig.cyclePreset());
      } else if (k === 'c') {
        this.deps.onToggleColliders();
      } else if (k === 'e') {
        const z = getActiveTriggerZones(gait.x, gait.z)[0];
        if (z) this.deps.onInteractZone(z.id);
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 2) {
        this.rightDragging = true;
        this.lastPtrX = e.clientX;
        this.lastPtrY = e.clientY;
      } else if (e.button === 0 && !cameraRig.isCleanInspectMode()) {
        const ndc = new THREE.Vector2(
          (e.clientX / window.innerWidth) * 2 - 1,
          -(e.clientY / window.innerHeight) * 2 + 1,
        );
        this.raycaster.setFromCamera(ndc, camera);
        const hit = new THREE.Vector3();
        if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
          this.deps.onClearCameraOverride();
          if (cameraRig.getPreset() !== 'follow') {
            cameraRig.setPreset('follow');
            this.deps.onPresetChanged('follow');
          }
          gait.setMoveTarget(hit.x, hit.z);
        }
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.rightDragging) return;
      this.deps.onClearCameraOverride();
      cameraRig.addOrbitDelta(e.clientX - this.lastPtrX, e.clientY - this.lastPtrY);
      this.lastPtrX = e.clientX;
      this.lastPtrY = e.clientY;
    });
    window.addEventListener('pointerup', () => {
      this.rightDragging = false;
    });
    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
      camera.updateProjectionMatrix();
      this.deps.onResize(window.innerWidth, window.innerHeight);
    });
  }
}
