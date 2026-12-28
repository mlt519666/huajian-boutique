/**
 * Production Real-Asset 3D Character Pipeline for huajian-boutique (preview/qa-m43 compatible).
 * STRICT RULE: Zero procedural geometry humans. Loads ONLY external artist-authored GLB/VRM/FBX->GLB
 * assets (CC4 / MetaHuman / Daz / ReadyPlayerMe / Mixamo), with automatic:
 *   1. GLTF/GLB loading (+ Draco / Meshopt / KTX2 hooks when decoders are present)
 *   2. Universal Skeleton Mapping (CC4 CC_Base_*, Mixamo mixamorig:*, UE/MetaHuman, Rigify)
 *   3. Cross-Character Optical Motion-Capture Clip Retargeting (e.g. Mixamo Walk/Idle -> any CC4/Mixamo rig)
 *   4. Modular Accessory / Garment Bone Sockets (hand_l handbag, hand_r box/scanner, head hat/hair, chest badge)
 *   5. Photoreal Material Upgrade (Skin Pseudo-SSS, Corneal Eye Clearcoat, Hair-Card Alpha Sheen, Silk/Wool/Leather PBR)
 *   6. Multi-Level LOD & Per-Floor VRAM Estimator + Clamped LookAt Head IK
 *   7. Live Drag-and-Drop .glb Hot-Swap for CC4/MD/Mixamo artist verification
 */
import * as T from './three.module.min.js'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { cloneSkinnedHierarchy } from './vendor/SkeletonUtils.js'

export const UNIVERSAL_BONE_ALIASES = {
  hips:       ['mixamorig:Hips', 'mixamorigHips', 'CC_Base_Hip', 'CC_Base_Pelvis', 'pelvis', 'Hips', 'hips'],
  spine:      ['mixamorig:Spine', 'mixamorigSpine', 'CC_Base_Waist', 'spine_01', 'Spine'],
  spine1:     ['mixamorig:Spine1', 'mixamorigSpine1', 'CC_Base_Spine01', 'spine_02', 'Spine1'],
  chest:      ['mixamorig:Spine2', 'mixamorigSpine2', 'CC_Base_Spine02', 'spine_03', 'UpperChest', 'Chest'],
  neck:       ['mixamorig:Neck', 'mixamorigNeck', 'CC_Base_NeckTwist01', 'neck_01', 'Neck'],
  head:       ['mixamorig:Head', 'mixamorigHead', 'CC_Base_Head', 'head', 'Head'],
  shoulder_l: ['mixamorig:LeftShoulder', 'mixamorigLeftShoulder', 'CC_Base_L_Clavicle', 'clavicle_l', 'LeftShoulder'],
  shoulder_r: ['mixamorig:RightShoulder', 'mixamorigRightShoulder', 'CC_Base_R_Clavicle', 'clavicle_r', 'RightShoulder'],
  upperarm_l: ['mixamorig:LeftArm', 'mixamorigLeftArm', 'CC_Base_L_Upperarm', 'upperarm_l', 'LeftUpperArm'],
  upperarm_r: ['mixamorig:RightArm', 'mixamorigRightArm', 'CC_Base_R_Upperarm', 'upperarm_r', 'RightUpperArm'],
  lowerarm_l: ['mixamorig:LeftForeArm', 'mixamorigLeftForeArm', 'CC_Base_L_Forearm', 'lowerarm_l', 'LeftLowerArm'],
  lowerarm_r: ['mixamorig:RightForeArm', 'mixamorigRightForeArm', 'CC_Base_R_Forearm', 'lowerarm_r', 'RightLowerArm'],
  hand_l:     ['mixamorig:LeftHand', 'mixamorigLeftHand', 'CC_Base_L_Hand', 'hand_l', 'LeftHand'],
  hand_r:     ['mixamorig:RightHand', 'mixamorigRightHand', 'CC_Base_R_Hand', 'hand_r', 'RightHand'],
  thigh_l:    ['mixamorig:LeftUpLeg', 'mixamorigLeftUpLeg', 'CC_Base_L_Thigh', 'thigh_l', 'LeftUpperLeg'],
  thigh_r:    ['mixamorig:RightUpLeg', 'mixamorigRightUpLeg', 'CC_Base_R_Thigh', 'thigh_r', 'RightUpperLeg'],
  calf_l:     ['mixamorig:LeftLeg', 'mixamorigLeftLeg', 'CC_Base_L_Calf', 'calf_l', 'LeftLowerLeg'],
  calf_r:     ['mixamorig:RightLeg', 'mixamorigRightLeg', 'CC_Base_R_Calf', 'calf_r', 'RightLowerLeg'],
  foot_l:     ['mixamorig:LeftFoot', 'mixamorigLeftFoot', 'CC_Base_L_Foot', 'foot_l', 'LeftFoot'],
  foot_r:     ['mixamorig:RightFoot', 'mixamorigRightFoot', 'CC_Base_R_Foot', 'foot_r', 'RightFoot'],
}

// Build reverse lookup: normalized bone name -> canonical slot
const _CANONICAL_LOOKUP = new Map()
for (const [slot, names] of Object.entries(UNIVERSAL_BONE_ALIASES)) {
  for (const n of names) {
    _CANONICAL_LOOKUP.set(n.toLowerCase(), slot)
    _CANONICAL_LOOKUP.set(n.toLowerCase().replace(/^mixamorig:?/, ''), slot)
    _CANONICAL_LOOKUP.set(n.toLowerCase().replace(/^cc_base_/, ''), slot)
  }
}

export function normalizeBoneToSlot(boneName) {
  if (!boneName) return null
  const low = boneName.toLowerCase()
  if (_CANONICAL_LOOKUP.has(low)) return _CANONICAL_LOOKUP.get(low)
  const stripped = low.replace(/^mixamorig:?/, '').replace(/^cc_base_/, '').replace(/^def-/, '')
  return _CANONICAL_LOOKUP.get(stripped) || null
}

/**
 * Resolve all canonical bones + build exact bone map on any loaded CC4 / Mixamo / UE / VRM character.
 */
export function resolveUniversalSkeleton(root) {
  const bySlot = {}
  const allBones = new Map()
  root.traverse((o) => {
    if (o.isBone || (o.name && /^(mixamorig:?|cc_base_)?(hips|pelvis|spine|chest|neck|head|left|right)/i.test(o.name))) {
      allBones.set(o.name, o)
      const slot = normalizeBoneToSlot(o.name)
      if (slot && !bySlot[slot]) bySlot[slot] = o
    }
  })
  return { bySlot, allBones }
}

/**
 * True World-Space Rest-Pose Quaternion Retargeter!
 * Retargets any optical motion-capture AnimationClip (Mixamo Soldier/Xbot, ActorCore, CC4)
 * cleanly onto ANY target skeleton (Michelle.glb, CC4 CC_Base_*, ReadyPlayerMe, MetaHuman)
 * even when Armature root rotations (Z-up vs Y-up) or bone local axes differ!
 *
 * Formula per bone keyframe:
 *   q_delta_world = Q_srcParentW * (q_key * Q_srcRest^-1) * Q_srcParentW^-1
 *   q_tgt_key     = (Q_tgtParentW^-1 * q_delta_world * Q_tgtParentW) * Q_tgtRest
 */
export function retargetClipToSkeleton(sourceClip, targetRoot, opts = {}) {
  const { bySlot: tgtBySlot, allBones: tgtAllBones } = resolveUniversalSkeleton(targetRoot)
  const sourceScene = opts.sourceScene || null
  let srcBySlot = {}, srcAllBones = new Map()
  if (sourceScene) {
    sourceScene.updateMatrixWorld(true)
    const r = resolveUniversalSkeleton(sourceScene)
    srcBySlot = r.bySlot
    srcAllBones = r.allBones
  }
  targetRoot.updateMatrixWorld(true)

  // Measure silhouette width at hip & lower-hem bands so arm abduction and long-coat stride
  // automatically clear flared skirts, blazers, and trench coats without clipping.
  const outfit = targetRoot.getObjectByName('kid_mesh')?.material?.name || ''
  const fitted = /^(kid_(girl|boy)|cust_qipao_lady)_(atlas|outfit)$/.test(outfit)
  const clipName = (opts.name || sourceClip.name || '').toLowerCase()
  const isWalkF = clipName === 'walk' || clipName === 'walk_female'
  const isIdle = clipName === 'idle' || clipName === 'browse'
  let hipW = 0, hemW = 0
  if (!opts.hasSkinnedBindPose && (isWalkF || isIdle)) {
    const box = new T.Box3().setFromObject(targetRoot)
    const H = box.max.y - box.min.y
    if (H > 0.2) {
      const p = new T.Vector3()
      targetRoot.traverse((o) => {
        if (!o.isMesh || !o.geometry?.attributes?.position) return
        const pos = o.geometry.attributes.position
        const step = Math.max(1, Math.floor(pos.count / 1200))
        for (let i = 0; i < pos.count; i += step) {
          p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
          const yn = (p.y - box.min.y) / H
          const ax = Math.abs(p.x) / H
          if (ax >= 0.24) continue
          if (yn > 0.38 && yn < 0.54 && ax > hipW) hipW = ax
          if (yn > 0.16 && yn < 0.34 && ax > hemW) hemW = ax
        }
      })
    }
  }
  const longCoat = !fitted && hemW > 0.112
  const wideHip = !fitted && hipW > 0.114
  const armClear = (() => {
    if (opts.hasSkinnedBindPose || (!isWalkF && !isIdle)) return 0
    if (fitted) {
      if (outfit.startsWith('kid_girl')) return isIdle ? 0.24 : 0.28
      if (outfit.startsWith('kid_boy')) return 0.17
      return isIdle ? 0.11 : 0.17
    }
    if (longCoat) return isIdle ? 0.18 : 0.17
    if (wideHip) return isIdle ? 0.13 : 0.13
    return isWalkF ? 0.10 : 0.06
  })()
  const foreArmRelax = (() => {
    if (opts.hasSkinnedBindPose || fitted || (!isWalkF && !isIdle)) return 0
    if (longCoat) return isIdle ? 0.12 : 0.28
    if (wideHip) return isIdle ? 0.10 : 0.26
    return isWalkF ? 0.24 : 0
  })()
  const retargetedTracks = []
  const keepHipPosition = opts.keepHipPosition ?? false
  const qSrcParentW = new T.Quaternion()
  const qSrcParentWInv = new T.Quaternion()
  const qTgtParentW = new T.Quaternion()
  const qTgtParentWInv = new T.Quaternion()
  const qSrcRestInv = new T.Quaternion()
  const qKey = new T.Quaternion()
  const qDeltaLocal = new T.Quaternion()
  const qDeltaWorld = new T.Quaternion()
  const qOut = new T.Quaternion()

  for (const track of sourceClip.tracks) {
    const dotIdx = track.name.lastIndexOf('.')
    if (dotIdx < 0) continue
    const rawNode = track.name.slice(0, dotIdx)
    const prop = track.name.slice(dotIdx + 1)

    if (prop === 'scale') continue
    if (prop === 'position' && !keepHipPosition) continue

    let targetBone = tgtAllBones.get(rawNode) || null
    const slot = normalizeBoneToSlot(rawNode)
    if (!targetBone && slot && tgtBySlot[slot]) targetBone = tgtBySlot[slot]
    if (!targetBone) {
      const bare = rawNode.replace(/^mixamorig:?/, '').replace(/^CC_Base_/, '')
      for (const [bname, bobj] of tgtAllBones.entries()) {
        if (bname.endsWith(bare)) { targetBone = bobj; break }
      }
    }
    if (!targetBone) continue
    if (prop === 'position' && normalizeBoneToSlot(targetBone.name) !== 'hips') continue

    const cloned = track.clone()
    cloned.name = `${targetBone.name}.${prop}`

    // Pure animation-only RPM/Mixamo GLBs (no SkinnedMesh bind pose) store absolute local bone quaternions
    // directly in standard Mixamo/RPM bone space -> apply 1-to-1 directly without subtracting frame-0 pose!
    if (prop === 'quaternion' && sourceScene && opts.hasSkinnedBindPose) {
      let srcBone = srcAllBones.get(rawNode) || (slot ? srcBySlot[slot] : null)
      if (!srcBone) {
        const bare = rawNode.replace(/^mixamorig:?/, '').replace(/^CC_Base_/, '')
        for (const [bname, bobj] of srcAllBones.entries()) {
          if (bname.endsWith(bare)) { srcBone = bobj; break }
        }
      }
      if (srcBone && srcBone.parent && targetBone.parent) {
        srcBone.parent.getWorldQuaternion(qSrcParentW)
        qSrcParentWInv.copy(qSrcParentW).invert()
        targetBone.parent.getWorldQuaternion(qTgtParentW)
        qTgtParentWInv.copy(qTgtParentW).invert()
        qSrcRestInv.copy(srcBone.quaternion).invert()

        const vals = cloned.values
        for (let i = 0; i < vals.length; i += 4) {
          qKey.set(vals[i], vals[i + 1], vals[i + 2], vals[i + 3])
          // Local delta in source parent frame: q_key * q_src_rest^-1
          qDeltaLocal.copy(qKey).multiply(qSrcRestInv)
          // Convert delta into character world frame: Q_srcParentW * qDeltaLocal * Q_srcParentW^-1
          qDeltaWorld.copy(qSrcParentW).multiply(qDeltaLocal).multiply(qSrcParentWInv)
          // Convert delta into target parent frame & apply onto target rest quaternion
          qOut.copy(qTgtParentWInv).multiply(qDeltaWorld).multiply(qTgtParentW).multiply(targetBone.quaternion)
          vals[i] = qOut.x; vals[i + 1] = qOut.y; vals[i + 2] = qOut.z; vals[i + 3] = qOut.w
        }
      }
    }
    if (prop === 'quaternion' && !opts.hasSkinnedBindPose) {
      const isArm = /^(Left|Right)Arm$/.test(targetBone.name)
      const isForeArm = /^(Left|Right)ForeArm$/.test(targetBone.name)
      const isUpLeg = /^(Left|Right)UpLeg$/.test(targetBone.name)
      const isLeg = /^(Left|Right)Leg$/.test(targetBone.name)
      const pitch = (fitted || opts.upright)
        ? (fitted ? { Spine: -0.15, Spine1: -0.09, Neck: 0.15 }
                  : { Spine: -0.12, Spine1: -0.05, Neck: 0.11 })[targetBone.name]
        : 0
      const legDamp = (longCoat && isWalkF) ? (isUpLeg ? 0.42 : (isLeg ? 0.48 : 0)) : 0
      const clearAmt = isArm ? armClear : (isForeArm ? foreArmRelax : 0)
      if (clearAmt || legDamp || pitch) {
        const correction = pitch ? new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), pitch) : null
        for (let i = 0; i < cloned.values.length; i += 4) {
          qKey.fromArray(cloned.values, i)
          if (clearAmt) qKey.slerp(targetBone.quaternion, clearAmt)
          else if (legDamp) qKey.slerp(targetBone.quaternion, legDamp)
          else if (correction) qKey.premultiply(correction)
          qKey.normalize().toArray(cloned.values, i)
        }
      }
    }
    retargetedTracks.push(cloned)
  }

  return new T.AnimationClip(opts.name || sourceClip.name, sourceClip.duration, retargetedTracks)
}

/**
 * Pre-integrated skin pseudo-SSS (wrap diffuse + warm subsurface rim tint).
 */
export function attachPseudoSSS(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      {
        vec3 sssN = normalize(normal);
        vec3 sssV = normalize(vViewPosition);
        float sssRim = pow(1.0 - max(dot(sssN, sssV), 0.0), 2.3);
        reflectedLight.indirectDiffuse += vec3(0.95, 0.39, 0.25) * diffuseColor.rgb * (0.045 + 0.075 * sssRim);
      }`
    )
  }
  mat.customProgramCacheKey = () => 'huajian_real_sss_v2'
}

/**
 * Classify any external GLB material (Avaturn / AvatarSDK / ReadyPlayerMe / CC4 / MetaHuman / Mixamo)
 * cleanly into semantic zones without ever misclassifying leather/calfskin or transparent eyeAO/eyelashes.
 */
export function classifyCharacterMaterial(matName = '', meshName = '', mat = null) {
  const key = `${matName} ${meshName}`.toLowerCase()
  if (/eyeao|eyelash|lash|tearline|occlusion/i.test(key)) return 'lash_or_ao'
  if (/teeth|tongue|mouth_interior/i.test(key)) return 'teeth'
  if (/glasses|visor|frame|lens/i.test(key)) return 'accessory'
  if (/cornea|eyeball|std_eye|wolf3d_eye|\beyes?\b|eyeleft|eyeright/i.test(key)) return 'eye'
  if (/hair|scalp|brow/i.test(key)) return 'hair'
  if (/shoe|footwear|boot|heel|leather|calfskin|bag|belt/i.test(key)) return 'leather'
  if (/_atlas\b|kid_(boy|girl)_outfit/i.test(key)) return 'atlas'
  if (/silk|satin|brocade|qipao|scarf/i.test(key)) return 'silk'
  if (/outfit|look_|cloth|fabric|wool|linen|tweed|blazer|vest|shirt|pants|trouser|skirt|dress|coat|sweater|jacket|top|bottom/i.test(key)) return 'fabric'
  if (/_atlas\b|unified|hunyuan/i.test(key)) return 'atlas'
  if (/^(std_skin|cc_base_body|skin_|wolf3d_skin|wolf3d_body|avatarbody|avatarhead|avaturn_body|body|head)\b|(_skin_|_head_|_body_|avaturn_body)/i.test(matName.toLowerCase()) ||
      /^(body_mesh|head_mesh|avatarbody|avatarhead|avaturn_body|wolf3d_head|wolf3d_body)\b/i.test(meshName.toLowerCase())) {
    return 'skin'
  }
  return 'other'
}

/**
 * Plan E+B Atelier Bisque-Porcelain Sculptural Shader (onBeforeCompile):
 * Harmonizes external GLB skin directly into the Parisian boutique's physical light & shadow layer:
 *   - Softens harsh scan contrast while keeping natural shadow falloff (NO self-lit sticker glow!)
 *   - Subtle warm interior bounce rim so characters sit organically inside the sunlit oak room
 */
export function attachAtelierBisquePorcelainShader(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          // Preserve chromatic warmth (lips/brows/blush) while smoothing harsh scan contrast into warm bisque harmony
          float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          vec3 bisqueTone = vec3(0.92, 0.825, 0.745) * mix(0.66, 0.99, smoothstep(0.10, 0.88, lum));
          float skinMask = smoothstep(0.18, 0.42, lum);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, bisqueTone, 0.13), skinMask);
          // Match warm sunlit boutique exposure so skin never glows brighter than the physical room
          diffuseColor.rgb *= vec3(1.04, 1.025, 1.015);
        }`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          vec3 bpN = normalize(normal);
          vec3 bpV = normalize(vViewPosition);
          float bpNdotV = max(dot(bpN, bpV), 0.0);
          float bpRim = pow(1.0 - bpNdotV, 2.4);
          // Subtle oak-floor warm bounce modulated gently so shadowed sides stay genuinely shaded!
          reflectedLight.indirectDiffuse += vec3(0.92, 0.72, 0.56) * diffuseColor.rgb * (0.105 + 0.045 * bpRim);
        }`
      )
  }
  mat.customProgramCacheKey = () => 'huajian_atelier_eb_bisque_v2'
}

/**
 * Upgrade & switch external GLB materials non-destructively between presets:
 *   - 'atelier_eb' : Plan E+B Sculptural Bisque-Porcelain Skin + Carved Satin Hair + 100% Hyper-Real Couture Fabric/Leather Contrast
 *   - 'photoreal'  : Standard Photoreal Skin Pseudo-SSS + Corneal Eye + Hair Sheen + Fabric PBR
 */
export function applyCharacterMaterialPreset(root, preset = 'atelier_eb', tier = 'hero') {
  const isAtelier = preset === 'atelier_eb'
  const converted = new WeakMap()

  root.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = true
    o.receiveShadow = true
    o.frustumCulled = false
    if (!o.userData.__origMaterial) {
      o.userData.__origMaterial = o.material
    }
    const orig = o.userData.__origMaterial

    const buildOne = (src) => {
      if (!src) return src
      if (converted.has(src)) return converted.get(src)
      const role = classifyCharacterMaterial(src.name || '', o.name || '', src)

      // Preserve delicate transparent lash / EyeAO / glass overlays cleanly
      if (role === 'lash_or_ao' || role === 'accessory') {
        const keep = src.clone()
        keep.envMapIntensity = 0.55
        keep.userData.__ownedMat = true
        converted.set(src, keep)
        return keep
      }

      const common = {
        name: src.name || '',
        color: src.color ? src.color.clone() : new T.Color(0xffffff),
        map: src.map || null,
        normalMap: src.normalMap || null,
        normalScale: src.normalScale ? src.normalScale.clone() : new T.Vector2(1, 1),
        roughness: src.roughness ?? 0.55,
        roughnessMap: src.roughnessMap || null,
        metalness: src.metalness ?? 0.0,
        metalnessMap: src.metalnessMap || null,
        aoMap: src.aoMap || null,
        aoMapIntensity: src.aoMapIntensity ?? 1.0,
        alphaMap: src.alphaMap || null,
        alphaTest: src.alphaTest || 0,
        transparent: src.transparent || false,
        opacity: src.opacity ?? 1.0,
        depthWrite: src.depthWrite ?? true,
        side: src.side,
      }

      let out = src
      if (role === 'skin') {
        if (isAtelier) {
          // PLAN E+B: Warm matte bisque-porcelain skin unified with room lighting & shadow depth
          out = new T.MeshPhysicalMaterial({
            ...common,
            roughness: 0.68,
            roughnessMap: null,
            metalness: 0.0,
            normalScale: new T.Vector2(0.18, 0.18),
            sheen: 0.34,
            sheenColor: new T.Color('#e8bfa6'),
            sheenRoughness: 0.78,
            clearcoat: 0.03,
            clearcoatRoughness: 0.66,
            envMapIntensity: 0.34,
          })
          attachAtelierBisquePorcelainShader(out)
        } else {
          out = new T.MeshPhysicalMaterial({
            ...common,
            sheen: 0.30,
            sheenColor: new T.Color('#eab49b'),
            sheenRoughness: 0.72,
            clearcoat: 0.04,
            clearcoatRoughness: 0.58,
            envMapIntensity: 0.40,
          })
          attachPseudoSSS(out)
        }
      } else if (role === 'eye') {
        out = new T.MeshPhysicalMaterial({
          ...common,
          roughness: isAtelier ? 0.07 : 0.04,
          clearcoat: isAtelier ? 0.85 : 0.95,
          clearcoatRoughness: isAtelier ? 0.06 : 0.04,
          envMapIntensity: isAtelier ? 0.95 : 1.15,
        })
      } else if (role === 'hair') {
        out = new T.MeshPhysicalMaterial({
          ...common,
          side: T.DoubleSide,
          roughness: isAtelier ? 0.46 : Math.min(common.roughness, 0.45),
          sheen: isAtelier ? 0.42 : 0.38,
          sheenColor: new T.Color('#7a5b42'),
          sheenRoughness: 0.50,
          clearcoat: isAtelier ? 0.12 : 0.06,
          clearcoatRoughness: 0.44,
          envMapIntensity: 0.46,
        })
      } else if (role === 'silk') {
        out = new T.MeshPhysicalMaterial({
          ...common,
          roughness: Math.max(0.42, common.roughness),
          sheen: 0.68,
          sheenColor: new T.Color('#f5dcc6'),
          sheenRoughness: 0.40,
          iridescence: 0.10,
          normalScale: isAtelier ? new T.Vector2(1.15, 1.15) : common.normalScale,
          envMapIntensity: 0.58,
        })
      } else if (role === 'fabric') {
        // PLAN E+B CONTRAST: Tactile matte couture linen/wool weave grounded in the same room light envelope
        out = new T.MeshPhysicalMaterial({
          ...common,
          color: common.color.clone().multiply(new T.Color('#f5efe7')),
          roughness: isAtelier ? Math.max(0.78, common.roughness) : Math.max(0.70, common.roughness),
          metalness: isAtelier ? Math.min(0.03, common.metalness) : common.metalness,
          normalScale: isAtelier ? new T.Vector2(1.25, 1.25) : common.normalScale,
          sheen: isAtelier ? 0.52 : 0.36,
          sheenColor: new T.Color('#e6dcd0'),
          sheenRoughness: 0.84,
          envMapIntensity: isAtelier ? 0.36 : 0.44,
        })
      } else if (role === 'atlas') {
        // Unified single-atlas characters (Hunyuan3D kids & qipao lady): lock into IDENTICAL boutique exposure & matte-satin sheen!
        out = new T.MeshPhysicalMaterial({
          ...common,
          color: common.color.clone(),
          normalScale: new T.Vector2(.52, .52),
          aoMapIntensity: .52,
          roughness: Math.max(0.72, common.roughness),
          metalness: 0.0,
          sheen: 0.36,
          sheenColor: new T.Color('#ebdacc'),
          sheenRoughness: 0.80,
          envMapIntensity: 0.38,
        })
      } else if (role === 'leather') {
        out = new T.MeshPhysicalMaterial({
          ...common,
          roughness: isAtelier ? Math.min(0.40, common.roughness) : common.roughness,
          clearcoat: isAtelier ? 0.28 : 0.22,
          clearcoatRoughness: 0.34,
          normalScale: isAtelier ? new T.Vector2(1.15, 1.15) : common.normalScale,
          envMapIntensity: 0.62,
        })
      } else if (role === 'teeth') {
        out = new T.MeshStandardMaterial({
          ...common,
          roughness: 0.32,
          envMapIntensity: 0.40,
        })
      } else {
        out = src.clone()
        out.roughness = Math.max(0.68, out.roughness ?? 0.68)
        out.envMapIntensity = tier === 'crowd' ? 0.38 : 0.44
      }
      if (role === 'skin' || role === 'atlas') {
        if (out.map && out.map.anisotropy < 4) {
          out.map.anisotropy = 4
          out.map.needsUpdate = true
        }
        out.aoMapIntensity = Math.min(out.aoMapIntensity, .6)
        if (role === 'atlas') {
          out.onBeforeCompile = shader => {
            shader.fragmentShader = shader.fragmentShader.replace(
              '#include <lights_fragment_end>',
              '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse += 0.085 * diffuseColor.rgb;'
            )
          }
        }
      }
      if (out !== src) out.userData.__ownedMat = true
      converted.set(src, out)
      return out
    }

    o.material = Array.isArray(orig) ? orig.map(buildOne) : buildOne(orig)
  })
  root.userData.__materialPreset = preset
}

/** Backwards-compatible alias defaulting to Plan E+B Atelier Sculptural preset. */
export function upgradePhotorealMaterials(root, tier = 'hero', preset = 'atelier_eb') {
  applyCharacterMaterialPreset(root, preset, tier)
}

/** Dispose per-instance skeletons (GPU boneTextures) and owned cloned materials without touching shared GLB geometries or textures. */
export function disposeCharacterRig(root) {
  if (!root) return
  const skeletons = new Set()
  const ownedMats = new Set()
  root.traverse((o) => {
    if (o.isSkinnedMesh && o.skeleton) skeletons.add(o.skeleton)
    if (o.isMesh && o.material) {
      const ms = Array.isArray(o.material) ? o.material : [o.material]
      for (const m of ms) {
        if (m?.userData?.__ownedMat) ownedMats.add(m)
      }
    }
  })
  for (const s of skeletons) s.dispose()
  for (const m of ownedMats) m.dispose()
}

/**
 * Normalize external GLB height & ground feet cleanly at Y = 0 regardless of Mixamo cm vs Blender m export!
 */
export function normalizeCharacterScale(root, targetHeightM = 1.68) {
  root.updateMatrixWorld(true)
  const box = new T.Box3().setFromObject(root)
  const size = new T.Vector3()
  box.getSize(size)
  if (size.y > 0.05) {
    const s = targetHeightM / size.y
    root.scale.multiplyScalar(s)
    root.updateMatrixWorld(true)
    const box2 = new T.Box3().setFromObject(root)
    root.position.y -= box2.min.y
    root.updateMatrixWorld(true)
  }
}

/**
 * Estimate live GPU VRAM footprint (geometry + unique textures) to enforce per-floor VRAM budget.
 */
export function estimateCharacterStats(root) {
  let tris = 0
  let geoBytes = 0
  const seenTex = new Set()
  let texBytes = 0
  let meshCount = 0
  root.traverse((o) => {
    if (!o.isMesh) return
    meshCount++
    const g = o.geometry
    if (g) {
      tris += g.index ? g.index.count / 3 : (g.attributes.position?.count || 0) / 3
      for (const attr of Object.values(g.attributes || {})) geoBytes += attr.array?.byteLength || 0
      if (g.index) geoBytes += g.index.array?.byteLength || 0
    }
    const mats = Array.isArray(o.material) ? o.material : [o.material]
    for (const m of mats) {
      if (!m) continue
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'emissiveMap']) {
        const t = m[k]
        if (t && !seenTex.has(t)) {
          seenTex.add(t)
          const w = t.image?.width || 512
          const h = t.image?.height || 512
          texBytes += w * h * 4 * 1.33 // RGBA + mipmap chain estimate
        }
      }
    }
  })
  return {
    meshCount,
    tris: Math.round(tris),
    uniqueTextures: seenTex.size,
    vramMB: Number(((geoBytes + texBytes) / (1024 * 1024)).toFixed(2)),
  }
}

/**
 * Attach any modular accessory GLB/Mesh (Kelly handbag, garment box, badge, hat) to a canonical bone socket.
 */
export function attachModularSocket(rig, socketSlot, propObject, localPos = [0, 0, 0], localRot = [0, 0, 0], scale = 1.0) {
  const bone = rig.bones[socketSlot]
  if (!bone || !propObject) return false
  // Compensate for root scale (e.g. Mixamo cm-scaled rigs where bone space is 100x!)
  const ws = new T.Vector3()
  bone.getWorldScale(ws)
  const inv = ws.x > 0.0001 ? 1.0 / ws.x : 1.0
  const anchor = new T.Group()
  anchor.name = `Socket_${socketSlot}`
  anchor.position.set(localPos[0] * inv, localPos[1] * inv, localPos[2] * inv)
  anchor.rotation.set(localRot[0], localRot[1], localRot[2])
  anchor.scale.setScalar(scale * inv)
  anchor.add(propObject)
  bone.add(anchor)
  return anchor
}

/**
 * Main Real-Asset Character Loader & Retargeting Pipeline.
 */
function collectResources(gltf) {
  const textures = new Set(), materials = new Set(), geometries = new Set()
  for (const scene of gltf.scenes || [gltf.scene]) scene.traverse(node => {
    if (node.geometry) geometries.add(node.geometry)
    if (!node.material) return
    for (const m of Array.isArray(node.material) ? node.material : [node.material]) {
      materials.add(m)
      for (const value of Object.values(m)) if (value?.isTexture) textures.add(value)
    }
  })
  return { textures, materials, geometries }
}

// Resize once before rig cloning. Keep the replacement source for WebGL restoration.
function limitMaps(gltf, limit) {
  const sources = new Set()
  for (const tex of collectResources(gltf).textures) {
    if (sources.has(tex.source) || tex.isCompressedTexture || tex.isDataTexture) continue
    sources.add(tex.source)
    const img = tex.image
    if (!img || Math.max(img.width, img.height) <= limit) continue
    const ratio = limit / Math.max(img.width, img.height)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.width * ratio))
    canvas.height = Math.max(1, Math.round(img.height * ratio))
    const ctx = canvas.getContext('2d')
    if (!ctx) continue
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    if (typeof img.close === 'function') img.close()
    tex.image = canvas
    tex.needsUpdate = true
  }
}

export class RealCharacterPipeline {
  constructor(opts = {}) {
    this.textureLimit = opts.textureLimit || 0
    this.loader = new GLTFLoader()
    if (opts.dracoLoader) this.loader.setDRACOLoader(opts.dracoLoader)
    if (opts.ktx2Loader) this.loader.setKTX2Loader(opts.ktx2Loader)
    if (opts.meshoptDecoder) this.loader.setMeshoptDecoder(opts.meshoptDecoder)
    this.cache = new Map()
    this.sharedClips = new Map()
  }

  async loadRawGLB(url) {
    if (this.cache.has(url)) return this.cache.get(url)
    const p = new Promise((resolve, reject) => {
      this.loader.load(url, resolve, undefined, reject)
    })
    const ready = p.then(gltf => {
      if (this.textureLimit && url.includes('_lod1.glb')) limitMaps(gltf, this.textureLimit)
      return gltf
    })
    this.cache.set(url, ready)
    ready.catch(() => { if (this.cache.get(url) === ready) this.cache.delete(url) })
    return ready
  }

  // Only for an isolated viewer after all clones of this asset have been detached.
  releaseModel(url) {
    const pending = this.cache.get(url)
    if (!pending) return
    this.cache.delete(url)
    pending.then(gltf => {
      const { textures, materials, geometries } = collectResources(gltf)
      for (const item of [...textures, ...materials, ...geometries]) item.dispose()
    }, () => {})
  }

  async loadRawFromFile(file) {
    const buf = await file.arrayBuffer()
    return new Promise((resolve, reject) => {
      this.loader.parse(buf, '', resolve, reject)
    })
  }

  async registerSharedMotionPack(url, clipMap = {}) {
    const gltf = await this.loadRawGLB(url)
    let hasSkinnedBindPose = false
    gltf.scene.traverse((o) => { if (o.isSkinnedMesh) hasSkinnedBindPose = true })
    const restScene = gltf.scene.clone(true)
    restScene.updateMatrixWorld(true)
    for (const clip of gltf.animations || []) {
      this.sharedClips.set(clip.name.toLowerCase(), { clip, sourceScene: restScene, hasSkinnedBindPose })
    }
    for (const [canonical, aliases] of Object.entries(clipMap)) {
      const list = Array.isArray(aliases) ? aliases : [aliases]
      for (const al of list) {
        const hit = al === '*'
          ? (gltf.animations || [])[0]
          : (gltf.animations || []).find((c) => c.name.toLowerCase() === al.toLowerCase())
        if (hit) {
          this.sharedClips.set(canonical, { clip: hit, sourceScene: restScene, hasSkinnedBindPose })
          break
        }
      }
    }
    return gltf.animations || []
  }

  /**
   * Instantiate a character from a URL (prefers productionPath if reachable, cleanly falls back to placeholderPath).
   */
  async spawnCharacter(spec, baseUrl = '') {
    const tryUrl = async (rel) => {
      if (!rel) return null
      const full = new URL(rel, baseUrl || window.location.href).href
      try {
        const res = await fetch(full, { method: 'HEAD' })
        if (res.ok) return full
      } catch {}
      return null
    }
    const prodUrl = await tryUrl(spec.productionPath?.lod0 || spec.productionPath?.lod1)
    const finalUrl = prodUrl || new URL(spec.placeholderPath, baseUrl || window.location.href).href
    const isPlaceholder = !prodUrl
    const gltf = await this.loadRawGLB(finalUrl)
    return this.buildRigInstance(gltf, { ...spec, isPlaceholder, loadedUrl: finalUrl })
  }

  buildRigInstance(gltf, spec = {}) {
    const root = cloneSkinnedHierarchy(gltf.scene)
    normalizeCharacterScale(root, spec.targetHeightM || 1.68)
    applyCharacterMaterialPreset(root, spec.materialPreset || 'atelier_eb', spec.tier || 'hero')

    const { bySlot, allBones } = resolveUniversalSkeleton(root)
    const mixer = new T.AnimationMixer(root)
    const actions = {}

    // 1. Bind native animations embedded inside the character GLB
    for (const clip of gltf.animations || []) {
      const k = clip.name.toLowerCase()
      actions[k] = mixer.clipAction(clip)
    }

    // 2. Retarget missing canonical optical-mocap clips (idle / walk / run / talk)
    for (const [canonical, entry] of this.sharedClips.entries()) {
      if (!actions[canonical]) {
        const rt = retargetClipToSkeleton(entry.clip, root, {
          name: canonical,
          upright: canonical === 'idle' && this.sharedClips.has('walk_female'),
          sourceScene: entry.sourceScene,
          hasSkinnedBindPose: entry.hasSkinnedBindPose,
          keepHipPosition: false,
        })
        if (rt.tracks.length > 0) actions[canonical] = mixer.clipAction(rt)
      }
    }

    // Temper the shared shrug against the fitted idle pose. Clip aliases used
    // at the counter must keep the same gesture as in the cast book.
    const idle = actions.idle?.getClip()
    const talk = this.sharedClips.get('talk')?.clip
    if (idle && talk && this.sharedClips.has('walk_female')) {
      const neutral = new Map(idle.tracks.map(t => [t.name, t.values]))
      const q = new T.Quaternion()
      const rest = new T.Quaternion()
      for (const key of ['talk', 'checkout', 'hand_over', 'fitting']) {
        if (this.sharedClips.get(key)?.clip !== talk || !actions[key]) continue
        const clip = actions[key].getClip()
        if (gltf.animations?.includes(clip)) continue
        for (const track of clip.tracks) {
          const base = neutral.get(track.name)
          if (!base || !track.name.endsWith('.quaternion')) continue
          rest.fromArray(base)
          const amount = /ForeArm|Hand/.test(track.name) ? 0.29 : 0.62
          for (let i = 0; i < track.values.length; i += 4) {
            q.fromArray(track.values, i).slerp(rest, amount).normalize().toArray(track.values, i)
          }
        }
      }
    }

    const stats = estimateCharacterStats(root)
    // Discover ARKit / Viseme facial morph targets for live blinking & warm natural smiles!
    const morphMeshes = []
    root.traverse((o) => {
      if (o.isMesh && o.morphTargetDictionary && o.morphTargetInfluences) {
        morphMeshes.push(o)
      }
    })
    return {
      root,
      mixer,
      actions,
      bones: bySlot,
      boneCount: allBones.size,
      morphMeshes,
      stats,
      isPlaceholder: Boolean(spec.isPlaceholder),
      loadedUrl: spec.loadedUrl || 'local-drop',
      portraitCloseup: spec.portraitCloseup || null,
      role: spec.role || 'External Character',
    }
  }
}

/**
 * Smooth Clamped LookAt Head IK + State Crossfade Controller for Real Mocap Rigs.
 */
export class RealCharacterController {
  constructor(rig) {
    this.rig = rig
    this.current = ''
    this.lookYaw = 0
    this.lookPitch = 0
    this.elapsed = Math.random() * 2.5
    this.hipRestY = rig.bones?.hips ? rig.bones.hips.position.y : null
    this._q = new T.Quaternion()
    this._e = new T.Euler()
    this.play('idle', 0)
  }

  play(state, fade = 0.25) {
    const key = (state || 'idle').toLowerCase()
    const act = this.rig.actions[key] || this.rig.actions.idle || Object.values(this.rig.actions)[0]
    if (!act) return
    const nextName = Object.keys(this.rig.actions).find((k) => this.rig.actions[k] === act) || key
    if (this.current === nextName) return
    const prev = this.rig.actions[this.current]
    act.reset().setEffectiveWeight(1).play()
    if (prev && prev !== act) {
      if (fade > 0) prev.crossFadeTo(act, fade, false)
      else prev.stop()
    }
    this.current = nextName
  }

  _setMorph(name, val) {
    for (const m of this.rig.morphMeshes || []) {
      const idx = m.morphTargetDictionary[name]
      if (idx !== undefined) m.morphTargetInfluences[idx] = val
    }
  }

  update(dt, lookTargetWorld = null) {
    const step = Math.min(dt, 0.05)
    this.elapsed += step
    this.rig.mixer.update(step)

    // Subtle height-scaled vertical hip bob during Walk preview so stride matches real boutique locomotion!
    const hips = this.rig.bones?.hips
    if (hips && this.hipRestY !== null) {
      const walkAct = this.rig.actions.walk
      const w = walkAct?.isRunning() ? walkAct.getEffectiveWeight() : 0
      const dur = walkAct?.getClip?.()?.duration || 1.0
      const phase = walkAct ? (walkAct.time / dur) * Math.PI * 4.0 : 0
      const bobAmp = Math.max(0.006, Math.abs(this.hipRestY) * 0.015) * w
      hips.position.y = this.hipRestY - Math.cos(phase) * bobAmp
    }

    // Real ARKit facial micro-life: natural warm boutique smile + periodic eye blink + subtle speech motion!
    if ((this.rig.morphMeshes || []).length > 0) {
      const tBlink = this.elapsed % 3.6
      const blink = tBlink < 0.14 ? Math.sin((tBlink / 0.14) * Math.PI) : 0.0
      this._setMorph('eyeBlinkLeft', blink)
      this._setMorph('eyeBlinkRight', blink)
      const smile = 0.24 + 0.04 * Math.sin(this.elapsed * 0.9)
      this._setMorph('mouthSmileLeft', smile)
      this._setMorph('mouthSmileRight', smile)
      this._setMorph('mouthSmile', smile)
      this._setMorph('cheekSquintLeft', smile * 0.55)
      this._setMorph('cheekSquintRight', smile * 0.55)
      this._setMorph('browInnerUp', 0.06)
      const isTalk = this.current === 'talk'
      const talkAmt = isTalk ? Math.max(0, Math.sin(this.elapsed * 7.5) * 0.14 + Math.sin(this.elapsed * 13.0) * 0.06) : 0
      this._setMorph('jawOpen', talkAmt)
      this._setMorph('mouthOpen', talkAmt)
    }

    const head = this.rig.bones.head
    if (head && lookTargetWorld) {
      const worldPos = new T.Vector3()
      this.rig.root.getWorldPosition(worldPos)
      const dx = lookTargetWorld.x - worldPos.x
      const dz = lookTargetWorld.z - worldPos.z
      let relYaw = Math.atan2(dx, dz) - this.rig.root.rotation.y
      while (relYaw > Math.PI) relYaw -= Math.PI * 2
      while (relYaw < -Math.PI) relYaw += Math.PI * 2
      const inFront = Math.abs(relYaw) < 1.25
      const wantYaw = inFront ? T.MathUtils.clamp(relYaw, -0.45, 0.45) : 0
      const wantPitch = inFront ? T.MathUtils.clamp(-Math.atan2((lookTargetWorld.y || 1.6) - 1.55, Math.hypot(dx, dz) + 0.4) * 0.45, -0.18, 0.18) : 0
      const k = 1 - Math.exp(-6.5 * step)
      this.lookYaw = T.MathUtils.lerp(this.lookYaw, wantYaw, k)
      this.lookPitch = T.MathUtils.lerp(this.lookPitch, wantPitch, k)
      this._e.set(this.lookPitch, this.lookYaw, 0, 'YXZ')
      this._q.setFromEuler(this._e)
      head.quaternion.multiply(this._q)
    }
  }
}
