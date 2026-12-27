/**
 * corneaAndShaders.ts — Stage 8 material & ocular realism helpers split out of meshCharacter.ts.
 * - Pre-integrated WebGL2 skin SSS wrap lighting + dual-lobe anisotropic hair sheen
 * - Clean lash alpha cutout (alphaTest 0.45 removes stray lower-lash 1px specks)
 * - Wet corneal domes (opacity 0.22, roughness 0.01, clearcoat 1.0, ior 1.44, envMapIntensity 4.0)
 * - Subtle 64x64 Parisian arched-window catchlight decal at 10 o'clock (renderOrder 26, hidden on blink)
 */
import * as THREE from 'three';
import { applyAaaFabricSheen, applyAaaHairShader, applyAaaSkinShader } from './aaaShaders.ts';

export function enhanceCharacterMaterials(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) mesh.frustumCulled = false;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (mats.some((m) => /opacity|hair_?card|lash|eyelash/i.test(m?.name || ''))) mesh.renderOrder = 20;

    const out = mats.map((m) => {
      const std = m as THREE.MeshStandardMaterial;
      if (!std.isMeshStandardMaterial) return m;
      const nm = std.name || '';
      const meshNm = mesh.name || '';

      if (/wolf3d_eye|eye(?:ball|cornea)|cornea|iris/i.test(nm)) {
        const eye = m instanceof THREE.MeshPhysicalMaterial
          ? m
          : new THREE.MeshPhysicalMaterial({ name: nm, color: std.color.clone(), map: std.map, normalMap: std.normalMap });
        eye.roughness = 0.04;
        eye.metalness = 0;
        eye.roughnessMap = null;
        eye.ior = 1.44;
        eye.clearcoat = 1.0;
        eye.clearcoatRoughness = 0.015;
        eye.envMapIntensity = 2.8;
        return eye;
      }
      if (/opacity|lash|eyelash/i.test(nm)) {
        std.alphaTest = 0.45;
        std.transparent = false;
        std.depthWrite = true;
        std.side = THREE.DoubleSide;
        std.roughness = Math.max(std.roughness ?? 0.62, 0.56);
        return std;
      }
      if (/hair|chignon|bang/i.test(nm) || /hair|chignon/i.test(meshNm)) {
        const isCard = /card|strand|wispy|bang/i.test(nm) || /card|strand/i.test(meshNm) || Boolean(std.alphaMap);
        const hair = m instanceof THREE.MeshPhysicalMaterial
          ? m
          : new THREE.MeshPhysicalMaterial({
              name: nm,
              color: std.color.clone(),
              map: std.map,
              normalMap: std.normalMap,
              alphaMap: std.alphaMap,
              roughness: std.roughness,
            });
        applyAaaHairShader(hair, isCard);
        return hair;
      }
      if (/dress_silk/i.test(nm)) {
        return applyAaaFabricSheen(std, 'dress_silk');
      }
      if (/scarf|silk|blouse|tie/i.test(nm) || /scarf|blouse/i.test(meshNm)) {
        return applyAaaFabricSheen(std, 'silk');
      }
      if (/blazer|jacket|coat|trouser|pants|wool|linen|dress|vest|shirt/i.test(nm) || /blazer|trouser/i.test(meshNm)) {
        return applyAaaFabricSheen(std, 'wool');
      }
      if (/shoes|leather|loafer|flat|heel|derby/i.test(nm)) {
        std.roughness = Math.max(std.roughness ?? 0.34, 0.30);
        std.metalness = 0.04;
        return std;
      }
      if (/f020_head|f003_head|wolf3d_skin|skin_head|body_skin|\bskin\b/i.test(nm) && !/body_outfit|outfit|suit/i.test(nm)) {
        const skin = m instanceof THREE.MeshPhysicalMaterial
          ? m
          : new THREE.MeshPhysicalMaterial({
              name: nm,
              color: std.color.clone(),
              map: std.map,
              normalMap: std.normalMap,
              normalScale: std.normalScale.clone(),
              roughnessMap: std.roughnessMap,
              metalnessMap: std.metalnessMap,
              side: std.side,
            });
        applyAaaSkinShader(skin, /head|face|skin_head/i.test(nm) ? 0.54 : 0.42);
        return skin;
      }
      return m;
    });
    mesh.material = Array.isArray(mesh.material) ? out : out[0]!;
  });
}

let sharedCatchlightTex: THREE.CanvasTexture | null = null;
let catchlightRefCount = 0;

function acquireCatchlightTexture(): THREE.CanvasTexture {
  catchlightRefCount++;
  if (sharedCatchlightTex) return sharedCatchlightTex;

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    // Soft ambient bloom around the Parisian arched window reflection
    const glow = ctx.createRadialGradient(size * 0.36, size * 0.34, 2, size * 0.36, size * 0.34, size * 0.34);
    glow.addColorStop(0.0, 'rgba(255, 250, 240, 0.85)');
    glow.addColorStop(0.45, 'rgba(255, 248, 234, 0.22)');
    glow.addColorStop(1.0, 'rgba(255, 248, 234, 0.0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    // Crisp luminous Parisian arched-window catchlight at 10 o'clock (matches Stage 4.5 R3 bright wet eyes)
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 1.0)';
    ctx.beginPath();
    ctx.arc(24, 21, 10.5, Math.PI, 0, false);
    ctx.lineTo(34.5, 31.5);
    ctx.lineTo(13.5, 31.5);
    ctx.closePath();
    ctx.fill();

    // Secondary micro bounce glint at 4 o'clock for moist eye depth
    const sub = ctx.createRadialGradient(42, 42, 0.8, 42, 42, 6.0);
    sub.addColorStop(0.0, 'rgba(255, 248, 232, 0.92)');
    sub.addColorStop(1.0, 'rgba(255, 248, 232, 0.0)');
    ctx.fillStyle = sub;
    ctx.beginPath();
    ctx.arc(42, 42, 6.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sharedCatchlightTex = tex;
  return tex;
}

function releaseCatchlightTexture(): void {
  catchlightRefCount = Math.max(0, catchlightRefCount - 1);
  if (catchlightRefCount === 0 && sharedCatchlightTex) {
    sharedCatchlightTex.dispose();
    sharedCatchlightTex = null;
  }
}

export interface CorneaRigHandle {
  setBlink(f: number): void;
  dispose(): void;
}

export function attachCorneaDomes(
  root: THREE.Object3D,
  leftEye: THREE.Object3D,
  rightEye: THREE.Object3D,
): CorneaRigHandle {
  root.updateMatrixWorld(true);
  const rq = new THREE.Quaternion();
  root.getWorldQuaternion(rq);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rq).normalize();
  const heads: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const ms = Array.isArray(m.material) ? m.material : [m.material];
    if (ms.some((mat) => /f020_head|f003_head|head/i.test(mat?.name || '') && !/opacity/i.test(mat?.name || ''))) {
      heads.push(m);
    }
  });

  const radius = 0.0124;
  const geo = new THREE.SphereGeometry(radius, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56);
  geo.rotateX(Math.PI / 2);

  const matL = new THREE.MeshPhysicalMaterial({
    color: 0x181310,
    transparent: true,
    opacity: 0.22,
    roughness: 0.01,
    metalness: 0,
    ior: 1.44,
    clearcoat: 1.0,
    clearcoatRoughness: 0.01,
    envMapIntensity: 4.0,
    depthWrite: false,
  });
  const matR = matL.clone();

  const catchTex = acquireCatchlightTexture();
  const catchGeo = new THREE.PlaneGeometry(0.0076, 0.0076);
  const catchMatL = new THREE.MeshBasicMaterial({
    map: catchTex,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    depthTest: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const catchMatR = catchMatL.clone();

  const ray = new THREE.Raycaster();
  const mount = (
    bone: THREE.Object3D,
    corneaMat: THREE.MeshPhysicalMaterial,
    catchMat: THREE.MeshBasicMaterial,
    name: string,
  ): { dome: THREE.Mesh; glint: THREE.Mesh } => {
    const ew = new THREE.Vector3();
    bone.getWorldPosition(ew);
    let surf = ew.clone().addScaledVector(fwd, 0.011);
    if (heads.length) {
      ray.set(ew.clone().addScaledVector(fwd, 0.14), fwd.clone().negate());
      const hit = ray.intersectObjects(heads, false)[0];
      if (hit) surf = hit.point.clone();
    }
    const invBone = bone.matrixWorld.clone().invert();
    const bq = new THREE.Quaternion();
    bone.getWorldQuaternion(bq);
    const localQ = bq.invert().multiply(rq);

    const centerW = surf.clone().addScaledVector(fwd, -radius * 0.78);
    const dome = new THREE.Mesh(geo, corneaMat);
    dome.name = name;
    dome.renderOrder = 25;
    dome.frustumCulled = false;
    dome.position.copy(centerW.applyMatrix4(invBone));
    dome.quaternion.copy(localQ);
    dome.scale.set(0.96, 0.96, 0.62);
    bone.add(dome);

    const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(rq).normalize();
    const upVec = new THREE.Vector3(0, 1, 0).applyQuaternion(rq).normalize();
    const glintW = surf
      .clone()
      .addScaledVector(fwd, 0.0024)
      .addScaledVector(rightVec, -0.0014)
      .addScaledVector(upVec, 0.0016);
    const glint = new THREE.Mesh(catchGeo, catchMat);
    glint.name = `${name}_catchlight`;
    glint.renderOrder = 27;
    glint.frustumCulled = false;
    glint.position.copy(glintW.applyMatrix4(invBone));
    glint.quaternion.copy(localQ);
    bone.add(glint);

    return { dome, glint };
  };

  const left = mount(leftEye, matL, catchMatL, 'cornea_L');
  const right = mount(rightEye, matR, catchMatR, 'cornea_R');

  return {
    setBlink(f: number): void {
      const c = THREE.MathUtils.clamp(f, 0, 1);
      const open = c < 0.72;
      left.dome.visible = right.dome.visible = open;
      left.glint.visible = right.glint.visible = c < 0.45;
      const fade = Math.max(0, 1 - c * 1.25);
      matL.opacity = matR.opacity = 0.22 * fade;
      catchMatL.opacity = catchMatR.opacity = 0.82 * Math.max(0, 1 - c * 2.2);
    },
    dispose(): void {
      left.dome.parent?.remove(left.dome);
      right.dome.parent?.remove(right.dome);
      left.glint.parent?.remove(left.glint);
      right.glint.parent?.remove(right.glint);
      geo.dispose();
      catchGeo.dispose();
      matL.dispose();
      matR.dispose();
      catchMatL.dispose();
      catchMatR.dispose();
      releaseCatchlightTexture();
    },
  };
}
