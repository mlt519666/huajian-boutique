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
    // Keep elapsed animation time when skipping mixer evaluations. Clamp
    // each input frame before accumulation, otherwise a 15 Hz step loses time.
    this.accDt += Math.min(dt, 0.1)
    if (this.tier === 'crowd' && distSq > 110 && this.accDt < 1/15 - 1e-8) return
    const stepDt = this.accDt
    this.accDt = 0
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
      if (carryBox) desired = this.isWalking ? 'walk' : 'idle'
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

const V=T.Vector3, Q=T.Quaternion
const pos=o=>o.getWorldPosition(new V())
const local=(av,o)=>av.root.worldToLocal(pos(o))
const ease=t=>T.MathUtils.smoothstep(t,0,1)

// Overrides live for a single frame. Restore even when a distant mixer skips a tick.
export function restorePose(av){
 if(!av.poseBackup)return
 for(const [bone,q] of av.poseBackup)bone.quaternion.copy(q)
 av.poseBackup.clear()
}
function turn(av,bone,world,weight){
 const saved=av.poseBackup??=new Map()
 if(!saved.has(bone))saved.set(bone,bone.quaternion.clone())
 const parent=bone.parent.getWorldQuaternion(new Q()).invert()
 bone.quaternion.slerp(parent.multiply(world),weight)
}
function aim(av,bone,end,direction,weight){
 if(!bone||!end||!weight)return
 const from=pos(end).sub(pos(bone)).normalize()
 const to=direction.normalize().applyQuaternion(av.root.getWorldQuaternion(new Q()))
 turn(av,bone,new Q().setFromUnitVectors(from,to).multiply(bone.getWorldQuaternion(new Q())),weight)
}

// Solve shoulder and elbow in character coordinates, with the elbow outside the ribs.
export function reach(av,side,target,weight=1){
 const b=av.rigBones,arm=b?.['upperarm_'+side],elbow=b?.['lowerarm_'+side],hand=b?.['hand_'+side]
 if(!arm||!elbow||!hand||!weight)return
 const a=local(av,arm),e=local(av,elbow),h=local(av,hand)
 const u=a.distanceTo(e),v=e.distanceTo(h),dir=target.clone().sub(a)
 if(!dir.lengthSq()||Math.min(u,v)<.01)return
 const d=T.MathUtils.clamp(dir.length(),Math.abs(u-v)+.001,u+v-.001)
 const along=(u*u-v*v+d*d)/(2*d)
 dir.normalize()
 const pole=new V(side==='l'?.65:-.65,-1,-.38)
 pole.addScaledVector(dir,-pole.dot(dir)).normalize()
 const bend=dir.multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,u*u-along*along)))
 aim(av,arm,elbow,bend,weight)
 aim(av,elbow,hand,target.clone().sub(local(av,elbow)),weight)
}
// Flex around the palm's transverse axis, derived from each rig's own knuckles.
export function grasp(av,side,direction){
 const hand=av.rigBones?.['hand_'+side]
 if(!hand)return
 const fingers=hand.children.filter(b=>/Index1|Middle1|Ring1|Pinky1/i.test(b.name))
 if(fingers.length<3)return
 const middle=fingers.find(b=>/middle/i.test(b.name))
 const index=fingers.find(b=>/index/i.test(b.name))
 const little=fingers.find(b=>/pinky/i.test(b.name))
 if(!middle||!index||!little)return
 aim(av,hand,middle,direction,1)
 const axis=pos(index).sub(pos(little)).normalize().multiplyScalar(side==='l'?-1:1)
 for(let joint of fingers){
  for(const angle of [.72,.92,.42]){
   if(!joint?.isBone)break
   turn(av,joint,new Q().setFromAxisAngle(axis,angle).multiply(joint.getWorldQuaternion(new Q())),1)
   joint=joint.children[0]
  }
 }
}
export function seatPose(av,seat,m,t){
 const b=av.rigBones,p=av.root.position,a=seat.turn
 const down=ease((Math.min(t,5.8-t)-.22)/.87)
 const align=ease(t/.30)
 av.root.rotation.y=m.aim+Math.atan2(Math.sin(a-m.aim),Math.cos(a-m.aim))*align
 const f=new V(Math.sin(a),0,Math.cos(a))
 const height=seat.seatHeight??.44
 const small=av.demoType==='boy'||av.demoType==='girl'
 const offset=small?.177:.085
 const hip=b?.thigh_l?local(av,b.thigh_l):new V(0,.9,0)
 const start=new V(m.x,0,m.z)
 let lift=0
 const end=new V(seat.x,height+(small?.082:.109)-hip.y,seat.z).addScaledVector(f,offset-hip.z)
 p.copy(start).lerp(end,down)
 av.seated=true
 if(!b){
  av.legs.forEach((leg,j)=>{leg.rotation.x=-1.45*down;av.knees[j].rotation.x=1.4*down})
  return
 }
 for(const side of ['l','r']){
  const sign=side==='l'?1:-1
  const thigh=b['thigh_'+side],calf=b['calf_'+side],foot=b['foot_'+side]
  if(!thigh||!calf||!foot)continue
  const footQ=foot.getWorldQuaternion(new Q())
  const length=pos(thigh).distanceTo(pos(calf))
  const restAnkle=local(av,foot).y
  const shin=pos(calf).distanceTo(pos(foot))
  const drop=small?.015:local(av,thigh).y+end.y-shin*.986-restAnkle
  aim(av,thigh,calf,new V(sign*.055,-T.MathUtils.clamp(drop/length,-.20,.34),1),down)
  aim(av,calf,foot,new V(0,-1,.17),down)
  turn(av,foot,footQ,1)
  lift=Math.max(lift,restAnkle-pos(foot).y)
  reach(av,side,new V(sign*(small?.12:.156),hip.y+(small?.075:.095),small?.215:.29),down)
 }
 // Keep soles above the floor during the bend, before the pelvis reaches the cushion.
 p.y+=lift
 fitSeatSurface(av,seat,t,down,height)
}

// XZ collision discs. Seated people, remote peers and the player are fixed obstacles.
export function separatePeople(actors,player,free){
 const list=[{p:player,r:.30,fixed:true}]
 for(const {av,fixed} of actors){
  if(!av?.root.visible||av.cabinZ||!av.root.parent)continue
  const p=av.root.position
  if(!av.seated&&Math.abs(p.y)>.18)continue
  const child=av.demoType==='boy'||av.demoType==='girl'
  // Sweep short walk steps, slide along a clear axis and reject a blocked corner.
  const last=av.safePosition
  if(!fixed&&!av.seated&&last&&last.distanceToSquared(p)<.64){
   const steps=Math.ceil(last.distanceTo(p)/.07)
   for(let i=1;i<=steps;i++){
    const x=last.x+(p.x-last.x)*i/steps,z=last.z+(p.z-last.z)*i/steps
    if(free(x,z))continue
    if(free(last.x,p.z))p.x=last.x
    else if(free(p.x,last.z))p.z=last.z
    else {p.x=last.x;p.z=last.z}
    break
   }
  }
  const r=av.seated ? .49 : av.carryBox || av.presenting ? .49 : av.cart?.root.visible ? .445 : child ? .245 : .31
  list.push({av,p,r,fixed:fixed||av.seated})
  if(av.seated){
   const knee=p.clone().add(new V(0,0,child?.30:.44).applyQuaternion(av.root.quaternion))
   list.push({p:knee,r:.25,fixed:true})
  }
 }
 function push(actor,x,z){
  if(actor.fixed)return false
  const p=actor.p
  for(const [dx,dz] of [[x,z],[x,0],[0,z]]){
   if((dx||dz)&&free(p.x+dx,p.z+dz)&&free(p.x+dx*.5,p.z+dz*.5)){p.x+=dx;p.z+=dz;return true}
  }
  return false
 }
 for(let pass=0;pass<14;pass++){
  let moved=false
  for(let i=1;i<list.length;i++)for(let j=0;j<i;j++){
   const a=list[i],b=list[j],limit=a.r+b.r
   if(a.fixed&&b.fixed)continue
   let x=a.p.x-b.p.x,z=a.p.z-b.p.z
   if(Math.abs(x)>=limit||Math.abs(z)>=limit)continue
   const d=Math.hypot(x,z)
   if(d>=limit-.0005)continue
   if(!d){x=Math.cos(i*2.4);z=Math.sin(i*2.4)}
   const step=(limit-d)/(d||1)*(a.fixed||b.fixed?1:.5)
   const first=push(a,x*step,z*step)
   const second=push(b,-x*step,-z*step)
   // Transfer the blocked half to the other participant beside walls.
   if(!a.fixed&&!b.fixed&&first!==second){
    if(first)push(a,x*step,z*step)
    else push(b,-x*step,-z*step)
   }
   moved ||= first||second
  }
  if(!moved)break
 }
 for(const {av,p,fixed} of list){
  if(av&&!fixed&&free(p.x,p.z))(av.safePosition??=new V()).copy(p)
 }
}
// Correct only the seated instance. Project garment vertices in world space,
// invert the local skin deformation and write the correction to a private buffer.
// This keeps shadow and color passes in agreement and leaves the shared GLB intact.
export function releaseSeatSurface(av){
 if(!av.seatMeshes)return
 for(const [mesh,source] of av.seatMeshes){
  mesh.geometry.dispose()
  mesh.geometry=source
 }
 av.seatMeshes=null
 av.seatSample=null
}
function fitSeatSurface(av,seat,t,weight,height){
 if(weight<.97){
  releaseSeatSurface(av)
  return
 }
 if(av.seatSample!=null&&t>=av.seatSample&&t-av.seatSample<.45)return
 av.seatSample=t
 const copies=av.seatMeshes??=new Map()
 av.root.updateMatrixWorld(true)
 const normal=new V(Math.sin(seat.turn),0,Math.cos(seat.turn))
 const world=new V(),v=new V(),start=new V(),basis=new T.Matrix3(),offset=new V()
 av.glbRoot.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||/hair|eye|teeth|head|glasses|shoe/i.test(mesh.material?.name||""))return
  const source=copies.get(mesh)||mesh.geometry
  const attr=source.attributes.position
  let changed=false
  if(copies.has(mesh))mesh.geometry.attributes.position.array.set(attr.array)
  for(let i=0;i<attr.count;i++){
   start.fromBufferAttribute(attr,i)
   mesh.applyBoneTransform(i,world.copy(start)).applyMatrix4(mesh.matrixWorld)
   if(world.y>=height+.004||world.y<height-.18)continue
   const x=world.x-seat.x,z=world.z-seat.z
   const forward=x*normal.x+z*normal.z
   if(forward<-.245||forward>.379||Math.abs(x*normal.z-z*normal.x)>.74)continue
   const dy=(height+.004-world.y)*(1-T.MathUtils.smoothstep(forward,.345,.379))
   // The four weighted bone transforms form an affine mapping at a fixed vertex.
   for(let axis=0;axis<3;axis++){
    v.copy(start).setComponent(axis,start.getComponent(axis)+1)
    mesh.applyBoneTransform(i,v).applyMatrix4(mesh.matrixWorld).sub(world)
    v.toArray(basis.elements,axis*3)
   }
   offset.set(0,dy,0).applyMatrix3(basis.invert())
   if(offset.lengthSq()>.08)continue
   if(!copies.has(mesh)){
    copies.set(mesh,source)
    mesh.geometry=source.clone()
   }
   v.copy(start).add(offset)
   mesh.geometry.attributes.position.setXYZ(i,v.x,v.y,v.z)
   changed=true
  }
  if(changed||copies.has(mesh))mesh.geometry.attributes.position.needsUpdate=true
 })
}
