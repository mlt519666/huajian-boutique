// Step 2 · Full Action State Machine (CC4/Mixamo/HM08_Game53) + Head LookAt IK + Crowd Throttling
import * as T from './three.module.min.js'

const _tmpQ = new T.Quaternion()
const _euler = new T.Euler()

const ACTION_ALIASES = {
  idle: ['Idle', 'idle', 'Idle_Welcome', 'Idle_Browse', 'Idle_Ready', 'Stand'],
  walk: ['Walk', 'walk', 'Walk_Bag', 'Walking', 'Run'],
  carry_box: ['CarryBox', 'carry_box', 'Carry_Crate', 'Pick_Crate'],
  hold_bag: ['HoldBag', 'hold_bag', 'Walk_Bag', 'Idle_Browse'],
  checkout: ['Checkout', 'checkout', 'Checkout_Scan', 'scan', 'Scan'],
  talk: ['Talk', 'talk', 'Pitch_Present', 'Welcome'],
  hand_over: ['HandOver', 'hand_over', 'Hand_Bag'],
  browse: ['Browse', 'browse', 'Inspect_Rack'],
  fitting: ['Fitting', 'fitting', 'Tailor_Measure'],
}

export class SkinnedAvatarController {
  constructor(rig, opts = {}) {
    this.root = rig.root
    this.mixer = rig.mixer
    this.actions = rig.actions || {}
    this.bones = rig.bones || {}
    this.morphMeshes = rig.morphMeshes || []
    this.current = ''
    this.tier = opts.tier || 'hero'
    this.phaseOffset = Math.random() * 1.8
    this.accDt = 0
    this.elapsed = this.phaseOffset
    this.lookYaw = 0
    this.lookPitch = 0
    // Velocity smoothing & hysteresis prevent 1-frame steer() pauses from flickering walk<->idle (limping!)
    this.smoothSpeed = 0
    this.isWalking = false
    this.stopHold = 0
    this.lastWalkElapsed = -10
    this.hipRestY = this.bones.hips ? this.bones.hips.position.y : null
    this.play('idle', 0)
    if (this.mixer && this.phaseOffset > 0) this.mixer.update(this.phaseOffset)
  }

  _setMorph(name, val) {
    for (const m of this.morphMeshes) {
      const idx = m.morphTargetDictionary?.[name]
      if (idx !== undefined) m.morphTargetInfluences[idx] = val
    }
  }

  resolveAction(stateName) {
    const key = (stateName || 'idle').toLowerCase()
    const candidates = ACTION_ALIASES[key] || [stateName]
    for (const c of candidates) {
      if (this.actions[c]) return { name: c, action: this.actions[c] }
    }
    const fallbackKey = Object.keys(this.actions)[0]
    return fallbackKey ? { name: fallbackKey, action: this.actions[fallbackKey] } : null
  }

  play(stateName, fade = 0.22, { preservePhase = false } = {}) {
    const hit = this.resolveAction(stateName)
    if (!hit) return
    if (this.current === hit.name) return
    const prev = this.actions[this.current]
    if (preservePhase && hit.action.time > 0) {
      hit.action.enabled = true
      hit.action.paused = false
    } else {
      hit.action.reset()
    }
    hit.action.setEffectiveWeight(1)
    hit.action.play()
    if (prev && prev !== hit.action && fade > 0) {
      prev.crossFadeTo(hit.action, fade, false)
    }
    this.current = hit.name
  }

  update(dt, opts = {}) {
    if (!this.mixer) return
    const distSq = opts.distSq ?? 0
    // Throttle distant crowd animation (>10.5m) to ~15Hz to protect mobile FPS
    if (distSq > 110 && this.tier === 'crowd') {
      this.accDt += dt
      if (this.accDt < 0.066) return
      dt = this.accDt
      this.accDt = 0
    }
    const stepDt = Math.min(dt, 0.06)
    this.elapsed += stepDt

    const { moving = false, carryBox = false, state = '', speed = 1.0, playerPos = null, charRoot = null } = opts
    // Smooth speed with hysteresis so single-frame steer() slowdowns never trigger walk->idle->reset-to-frame-0 limping!
    const rawSpd = moving ? Math.max(0.25, speed) : (speed > 0.04 ? speed : 0)
    const alpha = 1 - Math.exp(-10 * stepDt)
    this.smoothSpeed = T.MathUtils.lerp(this.smoothSpeed, rawSpd, alpha)
    if (this.smoothSpeed > 0.16) {
      this.isWalking = true
      this.stopHold = 0
      this.lastWalkElapsed = this.elapsed
    } else if (this.isWalking) {
      this.stopHold += stepDt
      if (this.stopHold > 0.20) {
        this.isWalking = false
      }
    }

    let desired = state
    if (!desired) {
      if (carryBox) desired = this.isWalking ? 'walk' : 'carry_box'
      else if (this.isWalking) desired = 'walk'
      else desired = 'idle'
    }

    const hit = this.resolveAction(desired)
    if (hit) {
      // Preserve stride phase when resuming walk after a short pause (<1.2s) so legs continue naturally left-right-left!
      const isLocomotion = desired === 'walk' || (desired === 'carry_box' && this.isWalking)
      const preservePhase = isLocomotion && (this.elapsed - this.lastWalkElapsed < 1.2)
      this.play(desired, isLocomotion ? 0.22 : 0.28, { preservePhase })
      if (desired === 'carry_box') {
        hit.action.timeScale = this.isWalking ? T.MathUtils.clamp(this.smoothSpeed / 1.32, 0.62, 1.38) : 0.15
      } else if (desired === 'walk') {
        // Lock cadence cleanly to 1-stride natural speed (~1.32 m/s) so feet roll without skating or limping
        hit.action.timeScale = T.MathUtils.clamp(this.smoothSpeed / 1.32, 0.58, 1.42)
      } else {
        hit.action.timeScale = 1.0
      }
    }

    this.mixer.update(stepDt)

    // Subtle biomechanically matched vertical hip stride bob (scales automatically for adults & kids!)
    if (this.bones.hips && this.hipRestY !== null) {
      const walkAct = this.actions.walk || this.actions.Walk
      const walkWeight = walkAct?.isRunning() ? walkAct.getEffectiveWeight() : 0
      const dur = walkAct?.getClip?.()?.duration || 1.0
      const phase = walkAct ? (walkAct.time / dur) * Math.PI * 4.0 : 0
      // Two gentle peaks per full 2-step stride (left mid-stance & right mid-stance), ~1.4% of hip height
      const bobAmp = Math.max(0.006, Math.abs(this.hipRestY) * 0.015) * walkWeight
      const bobY = -Math.cos(phase) * bobAmp
      this.bones.hips.position.y = this.hipRestY + bobY
    }

    // Real ARKit facial micro-life: natural periodic eye blink + warm boutique smile + gentle talking mouth
    if (this.morphMeshes.length > 0 && distSq < 48) {
      const tBlink = this.elapsed % 3.6
      const blink = tBlink < 0.14 ? Math.sin((tBlink / 0.14) * Math.PI) : 0.0
      this._setMorph('eyeBlinkLeft', blink)
      this._setMorph('eyeBlinkRight', blink)
      const smile = 0.22 + 0.04 * Math.sin(this.elapsed * 0.85)
      this._setMorph('mouthSmileLeft', smile)
      this._setMorph('mouthSmileRight', smile)
      this._setMorph('mouthSmile', smile)
      this._setMorph('cheekSquintLeft', smile * 0.5)
      this._setMorph('cheekSquintRight', smile * 0.5)
      this._setMorph('browInnerUp', 0.05)
      const isTalk = desired === 'talk' || desired === 'checkout'
      const jaw = isTalk ? Math.max(0, Math.sin(this.elapsed * 7.2) * 0.12) : 0
      this._setMorph('jawOpen', jaw)
      this._setMorph('mouthOpen', jaw)
    }

    // Subtle procedural upper-body & arm gesture accents for carry_box / checkout / talk / fitting / hand_over / browse
    const headBone = this.bones.head
    const chestBone = this.bones.chest || this.bones.spine
    const armR = this.bones.lowerarm_r
    const armL = this.bones.lowerarm_l
    const uArmL = this.bones.upperarm_l
    const uArmR = this.bones.upperarm_r
    if (carryBox && uArmL && uArmR && armL && armR) {
      // Natural two-hand crate carrying hold layered cleanly over real optical mocap Walk!
      _euler.set(0.45, 0, -0.25, 'XYZ'); _tmpQ.setFromEuler(_euler); uArmL.quaternion.multiply(_tmpQ)
      _euler.set(0.45, 0,  0.25, 'XYZ'); _tmpQ.setFromEuler(_euler); uArmR.quaternion.multiply(_tmpQ)
      _euler.set(0.62, 0,  0.18, 'XYZ'); _tmpQ.setFromEuler(_euler); armL.quaternion.multiply(_tmpQ)
      _euler.set(0.62, 0, -0.18, 'XYZ'); _tmpQ.setFromEuler(_euler); armR.quaternion.multiply(_tmpQ)
    }
    if (chestBone && (desired === 'talk' || desired === 'checkout' || desired === 'fitting' || desired === 'hand_over')) {
      const sway = Math.sin(this.elapsed * 2.6) * 0.032
      _euler.set(0.02 + Math.abs(sway) * 0.45, sway, 0, 'YXZ')
      _tmpQ.setFromEuler(_euler)
      chestBone.quaternion.multiply(_tmpQ)
    }
    if (armR && (desired === 'checkout' || desired === 'hand_over' || desired === 'fitting')) {
      const wave = Math.sin(this.elapsed * (desired === 'fitting' ? 4.2 : 2.2))
      const lift = desired === 'hand_over' ? 0.34 : desired === 'fitting' ? 0.28 + wave * 0.08 : 0.16 + wave * 0.06
      _euler.set(lift, 0, wave * 0.05, 'XYZ')
      _tmpQ.setFromEuler(_euler)
      armR.quaternion.multiply(_tmpQ)
    }
    if (armL && (desired === 'fitting' || desired === 'hand_over')) {
      const wave = Math.cos(this.elapsed * 3.4)
      _euler.set(0.22 + wave * 0.05, 0, -wave * 0.04, 'XYZ')
      _tmpQ.setFromEuler(_euler)
      armL.quaternion.multiply(_tmpQ)
    }
    if (headBone && desired === 'browse' && distSq >= 10.2) {
      const scanYaw = Math.sin(this.elapsed * 1.1) * 0.24
      _euler.set(0.04, scanYaw, 0, 'YXZ')
      _tmpQ.setFromEuler(_euler)
      headBone.quaternion.multiply(_tmpQ)
    }

    // Natural clamped Head LookAt IK when player stands near a Hero/Shopper (< 3.2m)
    if (headBone && playerPos && charRoot && distSq < 10.2 && this.tier !== 'crowd') {
      const dx = playerPos.x - charRoot.position.x
      const dz = playerPos.z - charRoot.position.z
      const worldAng = Math.atan2(dx, dz)
      let relYaw = worldAng - charRoot.rotation.y
      while (relYaw > Math.PI) relYaw -= Math.PI * 2
      while (relYaw < -Math.PI) relYaw += Math.PI * 2
      const inFront = Math.abs(relYaw) < 1.18
      const wantYaw = inFront ? T.MathUtils.clamp(relYaw, -0.46, 0.46) : 0
      const dy = (playerPos.y || 1.6) - 1.56
      const dist = Math.sqrt(Math.max(0.16, dx * dx + dz * dz))
      const wantPitch = inFront ? T.MathUtils.clamp(-Math.atan2(dy, dist) * 0.5, -0.18, 0.18) : 0
      const talkNod = desired === 'talk' ? Math.sin(this.elapsed * 4.2) * 0.055 : 0
      const k = 1 - Math.exp(-7 * stepDt)
      this.lookYaw = T.MathUtils.lerp(this.lookYaw, wantYaw, k)
      this.lookPitch = T.MathUtils.lerp(this.lookPitch, wantPitch + talkNod, k)
      if (Math.abs(this.lookYaw) > 0.004 || Math.abs(this.lookPitch) > 0.004) {
        _euler.set(this.lookPitch, this.lookYaw, 0, 'YXZ')
        _tmpQ.setFromEuler(_euler)
        headBone.quaternion.multiply(_tmpQ)
      }
    }
  }
}
