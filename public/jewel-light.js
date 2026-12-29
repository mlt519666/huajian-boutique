const wear=new Map()
let night=false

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

// Only the display lighting changes. No animated glints or projected textures.
export function studioEffects(scene,holder,code,overlay){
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
  const ambient=scene.environmentIntensity
  let advance=null
  function lighting(){
    overlay.classList.toggle('fiNight',night)
    for(const [l,intensity] of lamps){
      const key=l.isDirectionalLight && l.position.x<0
      l.intensity=intensity*(night ? (key ? 1.12 : .48) : 1)
    }
    scene.environmentIntensity=night ? ambient*.68 : ambient
    for(const m of materials)if(m.uniforms?.night)m.uniforms.night.value=Number(night)
  }
  return {
    controls(card){
      const strip=document.createElement('div')
      strip.className='fiLab'
      strip.innerHTML='<button type="button">柔光</button><button type="button">暗背景侧光</button><label>模拟佩戴 <output></output><input aria-label="模拟佩戴天数" type="range" min="0" max="365"></label><div><button type="button">演示</button> <button type="button">翻新</button></div>'
      card.querySelector('.fi-price-row').after(strip)
      const [soft,side,play,reset]=strip.querySelectorAll('button')
      const range=strip.querySelector('input')
      const sync=()=>{
        soft.setAttribute('aria-pressed',!night)
        side.setAttribute('aria-pressed',night)
        lighting()
      }
      soft.onclick=()=>{night=false;sync()}
      side.onclick=()=>{night=true;sync()}
      const change=days=>{
        wear.set(code,days)
        range.value=days
        strip.querySelector('output').textContent=days+' 天'
        for(const paint of painters)paint(days)
        for(const m of materials){
          if(m.roughnessMap)m.roughness=m.userData.polished+days/365*.11
          if(m.clearcoatRoughnessMap)m.clearcoatRoughness=m.userData.coat+days/365*.12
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
    tick(dt){advance?.(dt)},
    dispose(){
      overlay.classList.remove('fiNight')
      for(const [l,intensity] of lamps)l.intensity=intensity
      scene.environmentIntensity=ambient
    }
  }
}
