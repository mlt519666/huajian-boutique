import * as T from './three.module.min.js'

const V=()=>new T.Vector3()
const wear=new Map()
let night=false,twinkle=true

// Draw additional contact marks over a pristine, immutable copy of the UV map.
function patina(texture,code){
  const canvas=texture.image,ctx=canvas.getContext('2d'),n=canvas.width
  const original=ctx.getImageData(0,0,n,n)
  return days=>{
    ctx.putImageData(original,0,0)
    let seed=5357+Number(code.slice(3))
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    ctx.save()
    ctx.setTransform(n/512,0,0,n/512,0,0)
    ctx.fillStyle='rgba(255,255,255,'+(days/730)+')'
    ctx.fillRect(0,0,512,512)
    for(let i=0;i<days*5;i++){
      const x=rand()*512,y=(i%3?256+108*(rand()-rand()):512*rand())
      const len=2+rand()*26,dy=(rand()-.5)*len
      ctx.strokeStyle=i%4?'#ffffffa0':'#56565685'
      ctx.lineWidth=.55+rand()*1.4
      for(const u of [x,x-512])for(const v of [y,y-512,y+512]){
        ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(u+len,v+dy);ctx.stroke()
      }
    }
    ctx.restore()
    texture.needsUpdate=true
  }
}

// Stable surface samples in holder space. Sample actual instances, not their bounding spheres.
function surface(holder,low){
  const samples=[],matrix=new T.Matrix4(),local=new T.Matrix4(),normal=new T.Matrix3()
  holder.updateWorldMatrix(true,true)
  const inv=holder.matrixWorld.clone().invert()
  let seed=197
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  holder.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material,kind=m.userData.optic
    if(!kind || (kind==="metal" && o.count>16))return
    const g=o.geometry,pos=g.attributes.position,nor=g.attributes.normal
    const count=o.isInstancedMesh?o.count:1
    const base=inv.clone().multiply(o.matrixWorld)
    // Weight large solitaires above tiny melee stones in the same instanced batch.
    const weights=Array.from({length:count},(_,k)=>{
      if(kind!=='cut')return 1
      o.getMatrixAt(k,local)
      return local.getMaxScaleOnAxis()**2
    })
    const sum=weights.reduce((a,b)=>a+b,0)
    const budget=(low?800:2400)*(kind==='metal'?.12:1)
    for(let k=0;k<count;k++){
      matrix.copy(base)
      if(o.isInstancedMesh){o.getMatrixAt(k,local);matrix.multiply(local)}
      normal.getNormalMatrix(matrix)
      const cut=kind==='cut',size=g.index?g.index.count:pos.count
      const steps=Math.max(3,Math.floor(budget*weights[k]/sum))
      const ring=m.userData.ring
      const frame=(ring||cut)?new T.Matrix4().extractRotation(matrix):null
      const inverse=frame?frame.clone().transpose():null
      const faces=m.uniforms?.faces?.value
      const point=j=>V().fromBufferAttribute(pos,j)
      for(let i=0;i<steps;i++){
        const f=3*Math.floor(rand()*size/3)
        const [a,b,c]=[f,f+1,f+2].map(j=>g.index?g.index.getX(j):j)
        const va=point(a),vb=point(b),vc=point(c)
        const r=Math.sqrt(rand()),s=rand()
        const mix=(x,y,z)=>x.clone().multiplyScalar(1-r).addScaledVector(y,r*(1-s)).addScaledVector(z,r*s)
        const p=mix(va,vb,vc)
        const read=j=>V().fromBufferAttribute(nor,j)
        const n=cut?vb.sub(va).cross(vc.sub(va)).normalize():mix(read(a),read(b),read(c)).normalize()
        samples.push({p:p.clone().applyMatrix4(matrix),n:n.applyNormalMatrix(normal),kind,
          origin:frame?p:null,ring,frame,inverse,faces,scale:matrix.getMaxScaleOnAxis(),phase:rand()*6.28})
      }
    }
  })
  return samples
}

function bend(d,n,eta){
  const c=-d.dot(n),q=1-eta*eta*(1-c*c)
  return q<0?null:d.clone().multiplyScalar(eta).addScaledVector(n,eta*c-Math.sqrt(q))
}

// Forward ray from a lit triangle through the cut, including internal reflection.
function exitCut(sample,incident,eta){
  const {origin,frame,inverse,faces}=sample
  const p=origin.clone()
  let d=bend(incident,sample.n,1/eta).transformDirection(inverse)
  for(let bounce=0;bounce<4;bounce++){
    let t=4,hit
    for(const f of faces){
      const den=d.dot(f)
      if(den<=.00001)continue
      const h=(f.w-p.dot(f))/den
      if(h>.00001&&h<t){t=h;hit=f}
    }
    if(!hit)return
    p.addScaledVector(d,t)
    const n=V().copy(hit).negate(),out=bend(d,n,eta)
    if(out)return [sample.p.clone().add(p.sub(origin).applyMatrix4(frame).multiplyScalar(sample.scale)),out.transformDirection(frame)]
    d.reflect(n)
  }
}

// The bangle and the bi disc have circular and elliptical cross-sections.
// Solve the exit in object space, where the two surfaces are known analytically.
function exitJade(sample,incident){
  const {ring,origin,frame,inverse,scale}=sample
  const [major,radius,depth]=ring
  const d=bend(incident,sample.n,1/1.62).transformDirection(inverse)
  const v=V()
  function field(t){
    v.copy(origin).addScaledVector(d,t)
    if(depth!==radius)v.set(v.x,v.z,v.y)
    return ((Math.hypot(v.x,v.y)-major)/radius)**2+(v.z/depth)**2-1
  }
  let a=0,b=radius*.24
  while(field(b)<0&&b<radius*4){a=b;b+=radius*.24}
  if(b>=radius*4)return
  for(let i=0;i<10;i++){
    const mid=(a+b)*.5
    if(field(mid)<0)a=mid
    else b=mid
  }
  field(b)
  const k=(1-major/Math.hypot(v.x,v.y))/(radius*radius)
  const normal=V().set(v.x*k,v.y*k,v.z/(depth*depth)).normalize().negate()
  if(depth!==radius)normal.set(normal.x,normal.z,normal.y)
  const out=bend(d,normal,1.62)
  if(out)return [sample.p.clone().addScaledVector(d.transformDirection(frame),b*scale),out.transformDirection(frame)]
}

const spectrum=['#ff4535','#ff9426','#ffe854','#4bff93','#34d5ff','#577bff','#b56bff']

export function studioEffects(scene,holder,camera,code,low,overlay){
  const samples=surface(holder,low)
  const materials=new Set(),maps=new Set()
  holder.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material
    materials.add(m)
    const map=m.roughnessMap||m.clearcoatRoughnessMap
    if(map?.isCanvasTexture)maps.add(map)
  })
  const painters=[...maps].map(tex=>patina(tex,code))
  const lamps=scene.children.filter(o=>o.isLight).map(l=>[l,l.intensity])
  const beam=new T.DirectionalLight(0xfff6e9,1)
  beam.position.set(-.32,.54,1)
  scene.add(beam)
  const resolution=low?144:256
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=resolution
  const ctx=canvas.getContext('2d')
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  const wall=new T.Mesh(new T.PlaneGeometry(1.6,1.6),new T.MeshBasicMaterial({
    map:tex,transparent:true,depthWrite:false,toneMapped:false
  }))
  wall.position.z=-.44
  wall.renderOrder=-1
  scene.add(wall)
  const dots=new T.BufferGeometry()
  const stars=samples.filter((s,i)=>i%Math.max(1,Math.ceil(samples.length/(s.kind==='cut'?290:920)))===0)
  dots.setAttribute('position',new T.Float32BufferAttribute(stars.flatMap(s=>s.p.toArray()),3))
  dots.setAttribute('surfaceN',new T.Float32BufferAttribute(stars.flatMap(s=>s.n.toArray()),3))
  dots.setAttribute('glint',new T.Float32BufferAttribute(stars.flatMap(s=>[s.phase,s.kind==='cut'?1:s.kind==='pearl'?.54:.73]),2))
  const sparkle=new T.Points(dots,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock:{value:0},dark:{value:0},pixels:{value:1}},
    vertexShader:`
      attribute vec3 surfaceN;
      attribute vec2 glint;
      uniform float clock,dark,pixels;
      varying float gain,phase;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 n=normalize(normalMatrix*surfaceN),v=normalize(-p.xyz);
        vec3 h=normalize(v+normalize(vec3(-.32,.54,1.)));
        float light=max(dot(n,h),0.);
        float flash=pow(.5+.5*cos(clock*2.8+glint.x),10.);
        gain=pow(light,glint.y>.95?6.:28.)*flash*glint.y*(.85+.48*dark)*smoothstep(.18,.65,dot(n,v));
        phase=glint.x;
        gl_Position=projectionMatrix*p;
        gl_Position.z-=.00024*gl_Position.w;
        gl_PointSize=pixels*(16.+78.*min(1.,gain));
        if(gain<.075)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      varying float gain,phase;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float a=.24+.10*sin(phase);
        vec2 q=abs(mat2(cos(a),sin(a),-sin(a),cos(a))*uv);
        float r=length(q);
        float rays=exp(-min(q.x,q.y)*85.)*pow(max(0.,1.-r),2.);
        float halo=.32*exp(-r*6.)+exp(-r*36.);
        gl_FragColor=vec4(mix(vec3(.72,.88,1.),vec3(1.,.91,.71),.5+.5*sin(phase)),gain*(halo+2.1*rays));
      }`
  }))
  sparkle.renderOrder=4
  holder.add(sparkle)
  const stamps=new Map()
  function stamp(color){
    if(stamps.has(color))return stamps.get(color)
    const c=document.createElement('canvas')
    c.width=c.height=32
    const g=c.getContext('2d'),r=g.createRadialGradient(16,16,0,16,16,16)
    r.addColorStop(0,color);r.addColorStop(.45,color+'66');r.addColorStop(1,color+'00')
    g.fillStyle=r;g.fillRect(0,0,32,32);stamps.set(color,c)
    return c
  }
  let last='',elapsed=0,advance=null
  function project(){
    holder.updateWorldMatrix(true,false)
    const rot=new T.Matrix4().extractRotation(holder.matrixWorld)
    const incoming=beam.position.clone().normalize().negate().transformDirection(rot.clone().transpose())
    ctx.clearRect(0,0,resolution,resolution)
    ctx.globalCompositeOperation='lighter'
    const step=Math.max(1,Math.ceil(samples.length/(low?1250:4000)))
    for(let i=0;i<samples.length;i+=step){
      const sample=samples[i],{kind,n}=sample
      const cosine=-incoming.dot(n)
      if(cosine<=0)continue
      let p=sample.p.clone(),d,color,spread
      if(kind==='cut'){
        const band=Math.floor(sample.phase*7/6.29)
        const ray=exitCut(sample,incoming,2.407+.044*band/6)
        if(!ray)continue
        ;[p,d]=ray
        color=spectrum[band];spread=.042
      }else if(kind==='jade'){
        if(sample.ring){
          const result=exitJade(sample,incoming)
          if(!result)continue
          ;[p,d]=result
        }else d=bend(incoming,n,1/1.62)
        color=sample.ring?'#56efab':'#f2e6c6';spread=.073
      }else{
        d=incoming.clone().reflect(n)
        color=kind==='pearl'?'#ffe6d7':'#ffcb7c';spread=.083
      }
      p.applyMatrix4(holder.matrixWorld)
      d.transformDirection(rot)
      if(d.z>-.04)continue
      p.addScaledVector(d,(wall.position.z-p.z)/d.z)
      const w=resolution*spread/1.6
      const weight=kind==='cut'?1:kind==='jade'?.36:.14
      ctx.globalAlpha=Math.min(1,(night?.53:.24)*weight*cosine*(low?1.6:1))
      ctx.drawImage(stamp(color),resolution*(.5+p.x/1.6)-w/2,resolution*(.5-p.y/1.6)-w/2,w,w)
    }
    const fade=ctx.createRadialGradient(resolution/2,resolution/2,resolution*.18,resolution/2,resolution/2,resolution*.48)
    fade.addColorStop(0,'white')
    fade.addColorStop(1,'transparent')
    ctx.globalAlpha=1
    ctx.globalCompositeOperation='destination-in'
    ctx.fillStyle=fade
    ctx.fillRect(0,0,resolution,resolution)
    tex.needsUpdate=true
  }
  function lighting(){
    overlay.classList.toggle('fiNight',night)
    for(const [l,intensity] of lamps)l.intensity=intensity*(night?.21:1)
    beam.intensity=night?2.6:.55
    scene.environmentIntensity=night?.23:.86
    for(const m of materials)if(m.uniforms?.night)m.uniforms.night.value=Number(night)
    sparkle.material.uniforms.dark.value=Number(night)
    sparkle.visible=twinkle
    wall.material.opacity=night?.86:.52
    last=''
  }
  lighting()
  return {
    controls(card){
      const strip=document.createElement('div')
      strip.className='fiLab'
      strip.innerHTML='<button type="button">暗场火彩</button><button type="button">星闪</button><label>模拟佩戴 <output></output><input aria-label="模拟佩戴天数" type="range" min="0" max="365"></label><div><button type="button">演示</button> <button type="button">翻新</button></div>'
      card.querySelector('.fi-price-row').after(strip)
      const [light,flash,play,reset]=strip.querySelectorAll('button')
      const range=strip.querySelector('input')
      const sync=()=>{
        light.setAttribute('aria-pressed',night)
        flash.setAttribute('aria-pressed',twinkle)
        lighting()
      }
      light.onclick=()=>{night=!night;sync()}
      flash.onclick=()=>{twinkle=!twinkle;sync()}
      const change=days=>{
        wear.set(code,days)
        range.value=days
        strip.querySelector('output').textContent=days+' 天'
        for(const paint of painters)paint(days)
        for(const m of materials){
          if(m.roughnessMap)m.roughness=m.userData.polished+days/365*.18
          if(m.clearcoatRoughnessMap)m.clearcoatRoughness=m.userData.coat+days/365*.32
        }
        reset.disabled=!days
      }
      for(const m of materials){m.userData.polished=m.roughness;m.userData.coat=m.clearcoatRoughness}
      const stop=()=>{advance=null;play.textContent='演示'}
      play.onclick=()=>{
        if(advance){stop();return}
        let days=+range.value>=365?0:+range.value
        play.textContent='暂停'
        advance=dt=>{
          days+=dt*55
          if(days>=365){change(365);stop()}
          else if(days-range.value>=5||days<range.value)change(Math.floor(days))
        }
      }
      range.oninput=()=>{stop();change(+range.value)}
      reset.onclick=()=>{stop();change(0)}
      change(wear.get(code)||0)
      sync()
    },
    tick(dt,renderer){
      elapsed+=dt
      advance?.(dt)
      sparkle.material.uniforms.clock.value=elapsed
      sparkle.material.uniforms.pixels.value=renderer.getPixelRatio()*Math.min(1,window.innerHeight/680)
      const pose=holder.parent.rotation.toArray().slice(0,2).map(x=>x.toFixed(2)).join(',')+holder.parent.position.x.toFixed(2)
      if(pose!==last&&(!last||elapsed-wall.userData.at>(low?.12:.065))){
        project();last=pose;wall.userData.at=elapsed
      }
    },
    dispose(){
      overlay.classList.remove('fiNight')
      for(const [l,intensity] of lamps)l.intensity=intensity
      scene.environmentIntensity=.86
      scene.remove(beam,wall)
      holder.remove(sparkle)
      wall.geometry.dispose();wall.material.dispose();tex.dispose()
      dots.dispose();sparkle.material.dispose()
    }
  }
}
