// Zero-dependency Web Audio synthesizer for gentle boutique BGM and tactile interaction SFX.
window.sfx=(()=>{
 const Ctx=window.AudioContext||window.webkitAudioContext
 const samples=new Map()
 async function preloadSample(c,name){
  try{
   const response=await fetch('/sfx/'+name+'.wav?v=1')
   if(response.ok)samples.set(name,await c.decodeAudioData(await response.arrayBuffer()))
  }catch{} // Unsupported codec or offline. Keep the oscillator fallback.
 }
 let ctx=null,master=null,bgmTimer=null,step=0,unlocked=false,showMode=false
 const cfg={bgm:true,sfx:true,vol:.45}
 try{Object.assign(cfg,JSON.parse(localStorage.getItem('fleur-audio-v1')||'{}'))}catch{}
 const save=()=>{try{localStorage.setItem('fleur-audio-v1',JSON.stringify(cfg))}catch{}}
 function ensure(){
  if(!Ctx)return null
  if(!ctx){
   ctx=new Ctx()
   master=ctx.createGain()
   master.gain.value=cfg.vol
   master.connect(ctx.destination)
   for(const name of ['hang','bag','scan','cash','sew'])preloadSample(ctx,name)
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  return ctx
 }
 function tone(freq,dur=.16,type='sine',vol=.22,delay=0,slide=null){
  const c=ensure();if(!c)return
  const t=c.currentTime+delay
  const osc=c.createOscillator(),gain=c.createGain()
  osc.type=type;osc.frequency.setValueAtTime(freq,t)
  if(slide)osc.frequency.exponentialRampToValueAtTime(slide,t+dur)
  gain.gain.setValueAtTime(.0001,t)
  gain.gain.linearRampToValueAtTime(vol,t+.015)
  gain.gain.exponentialRampToValueAtTime(.0001,t+dur)
  osc.connect(gain);gain.connect(master)
  osc.start(t);osc.stop(t+dur+.02)
 }
 function noise(dur=.08,vol=.12,delay=0,high=1800){
  const c=ensure();if(!c)return
  const len=Math.max(1,Math.floor(c.sampleRate*dur))
  const buf=c.createBuffer(1,len,c.sampleRate),ch=buf.getChannelData(0)
  for(let i=0;i<len;i++)ch[i]=(Math.random()*2-1)*Math.exp(-i/(len*.45))
  const src=c.createBufferSource();src.buffer=buf
  const flt=c.createBiquadFilter();flt.type='bandpass';flt.frequency.value=high
  const gain=c.createGain();gain.gain.value=vol
  src.connect(flt);flt.connect(gain);gain.connect(master)
  src.start(c.currentTime+delay)
 }
 // Gentle pentatonic guzheng/rhodes boutique melody + chic runway show beat
 const melody=[523.25,659.25,783.99,659.25,587.33,523.25,440,523.25,659.25,783.99,880,783.99,659.25,587.33,523.25,0]
 const bass=[261.63,0,196,0,220,0,196,0,261.63,0,220,0,174.61,0,196,0]
 const runwayBass=[110,110,130.81,146.83,110,110,164.81,146.83]
 const runwayLead=[440,0,523.25,659.25,587.33,0,659.25,783.99]
 function tickBgm(){
  if(!cfg.bgm||document.hidden||!unlocked)return
  if(showMode){
   const k=step%8
   // Upbeat chic fashion-week catwalk pulse: deep kick + crisp hi-hat + bass + shimmer chord
   if(k%2===0)tone(92,.14,'sine',.14,0,46)
   if(k%2===1)noise(.045,.075,0,5200)
   if(k===2||k===6)noise(.09,.11,0,1900)
   tone(runwayBass[k],.24,'triangle',.09,0)
   if(runwayLead[k])tone(runwayLead[k],.22,'sine',.055,0)
   step=(step+1)%16
   return
  }
  const n=melody[step%melody.length],b=bass[step%bass.length]
  if(n)tone(n,.52,'triangle',.062,0)
  if(b)tone(b,.95,'sine',.048,0)
  step=(step+1)%melody.length
 }
 function startBgm(){
  if(bgmTimer)clearInterval(bgmTimer)
  bgmTimer=setInterval(tickBgm,showMode?290:580)
 }
 function stopBgm(){
  if(bgmTimer){clearInterval(bgmTimer);bgmTimer=null}
 }
 let bgPaused=false
 function setPaused(paused){
  const next=!!paused
  if(bgPaused===next)return
  bgPaused=next
  if(next){
   stopBgm()
   if(ctx&&ctx.state==='running')ctx.suspend().catch(()=>{})
  }else{
   if(ctx&&ctx.state==='suspended')ctx.resume().catch(()=>{})
   if(cfg.bgm&&unlocked)startBgm()
  }
 }
 function setShowMode(active){
  const next=!!active
  if(showMode===next)return
  showMode=next
  if(cfg.bgm&&unlocked&&!bgPaused)startBgm()
 }
 function cheerBurst(strength=1){
  // Layered crowd applause + excited cheers (filtered pink-like bursts + rhythmic claps)
  for(let i=0;i<7;i++){
   noise(.16+Math.random()*.12,.09*strength,i*.095,1200+i*180)
  }
  noise(.65,.13*strength,.04,950)
  tone(523.25,.22,'triangle',.07*strength,.06,659.25)
  tone(659.25,.26,'sine',.07*strength,.18,880)
 }
 function unlock(){
  unlocked=true;ensure()
  if(cfg.bgm)startBgm()
 }
 addEventListener('pointerdown',unlock,{once:true,passive:true})
 addEventListener('keydown',unlock,{once:true,passive:true})
 function play(name){
  if(!cfg.sfx||!unlocked)return
  try{
   if(samples.has(name)){
    const c=ensure(),src=c.createBufferSource()
    src.buffer=samples.get(name);src.connect(master);src.start()
    return
   }
   if(name==='click')tone(620,.055,'triangle',.12,0,460)
   else if(name==='scan'){tone(1320,.07,'square',.09,0);tone(1760,.08,'sine',.11,.05)}
   else if(name==='cash'){tone(880,.11,'triangle',.16,0);tone(1174.66,.12,'triangle',.18,.08);tone(1567.98,.26,'sine',.18,.16)}
   else if(name==='bag')noise(.12,.16,0,1400)
   else if(name==='hang'){tone(740,.08,'triangle',.13,0,980);tone(1046,.12,'sine',.1,.05)}
   else if(name==='sew'){for(let i=0;i<4;i++)tone(260+i*25,.045,'square',.06,i*.07)}
   else if(name==='gacha'){for(let i=0;i<5;i++)tone(440+i*110,.09,'triangle',.15,i*.065);tone(1046.5,.34,'sine',.2,.34)}
   else if(name==='camera'){noise(.06,.22,0,2600);tone(980,.06,'sine',.1,.02,420)}
   else if(name==='tea'){noise(.14,.09,0,900);tone(523.25,.2,'sine',.12,.06);tone(659.25,.28,'sine',.12,.14)}
   else if(name==='promo'){tone(587.33,.14,'sawtooth',.08,0);tone(880,.28,'triangle',.14,.12)}
   else if(name==='story'){[523.25,659.25,783.99,1046.5].forEach((f,i)=>tone(f,.26,'triangle',.16,i*.085))}
   else if(name==='open'){tone(440,.14,'triangle',.12,0);tone(659.25,.24,'sine',.14,.1)}
   else if(name==='runway_start'){
    [392,523.25,659.25,783.99,1046.5].forEach((f,i)=>tone(f,.26,'triangle',.15,i*.07))
    cheerBurst(1.1)
   }
   else if(name==='cheer')cheerBurst(.9)
   else if(name==='flash'){noise(.04,.16,0,3400);tone(1480,.035,'sine',.07,.01,620)}
   else if(name==='pickup'){tone(560,.06,'triangle',.11,0,740)}
   else if(name==='error')tone(220,.14,'sawtooth',.08,0,165)
  }catch{}
 }
 return {
  play,
  unlock,
  setShowMode,
  setPaused,
  isPaused:()=>bgPaused,
  state:()=>({...cfg}),
  toggleBgm(){this.set({bgm:!cfg.bgm})},
  toggleSfx(){this.set({sfx:!cfg.sfx})},
  setVolume(v){this.set({vol:Math.max(0,Math.min(1,+v||0))})},
  set(next){
   Object.assign(cfg,next);save()
   if(master)master.gain.value=cfg.vol
   if(cfg.bgm&&unlocked)startBgm();else stopBgm()
  }
 }
})()
