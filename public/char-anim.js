// Step 2 · Skinned Character Animation State Machine + Head LookAt IK + Distance Throttling
import * as T from './three.module.min.js'

const _tmpV = new T.Vector3()
const _tmpQ = new T.Quaternion()
const _euler = new T.Euler()

export class SkinnedAvatarController {
  constructor(rig, opts = {}) {
    this.root = rig.root
    this.mixer = rig.mixer
    this.actions = rig.actions || {}
    this.bones = rig.bones || {}
    this.current = ''
    this.tier = opts.tier || 'hero'
    this.phaseOffset = Math.random() * 1.8
    this.accDt = 0
    this.lookYaw = 0
    this.lookPitch = 0
    this.play('Idle', 0)
    // Stagger animation phase so crowds never march in robotic lockstep
    if (this.mixer && this.phaseOffset > 0) this.mixer.update(this.phaseOffset)
  }

  play(name, fade = 0.22) {
    const target = this.actions[name] || this.actions.Idle || Object.values(this.actions)[0]
    if (!target) return
    const key = Object.keys(this.actions).find((k) => this.actions[k] === target) || name
    if (this.current === key) return
    const prev = this.actions[this.current]
    target.reset()
    target.setEffectiveWeight(1)
    target.play()
    if (prev && prev !== target && fade > 0) {
      prev.crossFadeTo(target, fade, false)
    }
    this.current = key
  }

  update(dt, opts = {}) {
    if (!this.mixer) return
    const distSq = opts.distSq ?? 0
    // Throttle distant background crowd animation (>11m) to ~15Hz to protect mobile FPS
    if (distSq > 121 && this.tier === 'crowd') {
      this.accDt += dt
      if (this.accDt < 0.066) return
      dt = this.accDt
      this.accDt = 0
    }

    const { moving = false, carryBox = false, speed = 1.0, playerPos = null, charRoot = null } = opts
    if (carryBox && this.actions.CarryBox) {
      this.play('CarryBox', 0.2)
      this.actions.CarryBox.timeScale = moving ? Math.max(0.65, Math.min(1.45, speed * 0.92)) : 0.15
    } else if (moving && this.actions.Walk) {
      this.play('Walk', 0.18)
      this.actions.Walk.timeScale = Math.max(0.65, Math.min(1.55, speed * 0.95))
    } else {
      this.play('Idle', 0.24)
      if (this.actions.Idle) this.actions.Idle.timeScale = 1.0
    }

    this.mixer.update(Math.min(dt, 0.06))

    // Natural clamped Head LookAt IK when player stands near a Hero/Shopper (< 3.2m)
    const headBone = this.bones.head
    if (headBone && playerPos && charRoot && distSq < 10.2) {
      const dx = playerPos.x - charRoot.position.x
      const dz = playerPos.z - charRoot.position.z
      const worldAng = Math.atan2(dx, dz)
      let relYaw = worldAng - charRoot.rotation.y
      while (relYaw > Math.PI) relYaw -= Math.PI * 2
      while (relYaw < -Math.PI) relYaw += Math.PI * 2
      const inFront = Math.abs(relYaw) < 1.15
      const wantYaw = inFront ? T.MathUtils.clamp(relYaw, -0.45, 0.45) : 0
      const dy = (playerPos.y || 1.6) - 1.56
      const dist = Math.sqrt(Math.max(0.16, dx * dx + dz * dz))
      const wantPitch = inFront ? T.MathUtils.clamp(-Math.atan2(dy, dist) * 0.5, -0.18, 0.18) : 0
      const k = 1 - Math.exp(-7 * dt)
      this.lookYaw = T.MathUtils.lerp(this.lookYaw, wantYaw, k)
      this.lookPitch = T.MathUtils.lerp(this.lookPitch, wantPitch, k)
      if (Math.abs(this.lookYaw) > 0.004 || Math.abs(this.lookPitch) > 0.004) {
        _euler.set(this.lookPitch, this.lookYaw, 0, 'YXZ')
        _tmpQ.setFromEuler(_euler)
        headBone.quaternion.multiply(_tmpQ)
      }
    }
  }
}
