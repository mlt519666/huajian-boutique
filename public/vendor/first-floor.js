// First playable floor. Only draws the authenticated shop snapshot. One mesh, one draw call.
;window.firstFloor=(()=>{
 const pose={x:.06,z:4.27,yaw:0,pitch:-.19},pressed=new Set()
 let root,canvas,gl,frame,layout=[],signature='',count=0,position,angle,lens,started=false,room,drag,stick,dx=0,dz=0
 const events=new AbortController()
 const listen=(node,name,fn)=>node.addEventListener(name,fn,{signal:events.signal})
 function geometry(shop,depth){
  const vertices=[]
  let ox=0,oz=0,c=1,s=0
  function quad(color,shade,a,b,d,e){
   const n=parseInt(color.slice(1),16)
   for(const [x,y,z] of [a,b,d,a,d,e])vertices.push(ox+x*c+z*s,y,oz+z*c-x*s,(n>>16)*shade/255,((n>>8)&255)*shade/255,(n&255)*shade/255)
  }
  function box(color,x,y,z,w,h,t,top=1){
   const ring=(yy,f)=>[[-1,1],[1,1],[1,-1],[-1,-1]].map(([i,j])=>[x+i*w*f/2,yy,z+j*t*f/2])
   const lo=ring(y-h/2,1),hi=ring(y+h/2,top)
   for(let i=0;i<4;i++){const j=(i+1)%4;quad(color,[.95,.8,.89,.72][i],lo[i],lo[j],hi[j],hi[i])}
   quad(color,1.06,...hi);quad(color,.9,...lo)
  }
  const brass='#ba905b',oak='#8e5b3b',ivory='#fff5e1',green='#25554b',floor='#eadbc3'
  box(floor,0,-.05,depth/2,12,.1,11+depth)
  for(let i=-7;i<=7;i++)box('#cbb99d',i*.8,.001,depth/2,.009,.002,11+depth)
  for(let j=-6;j<7+depth/.8;j++)box('#d6c5ab',0,.002,j*.8,12,.002,.009)
  box(ivory,0,3.8,depth/2,12,.1,11+depth)
  for(const k of [-1,1]){
   box(ivory,0,1.9,k<0?-5:5+depth,12,3.8,.1)
   box(ivory,k*5.7,1.9,depth/2,.1,3.8,11+depth)
   for(let j=-3.6;j<5+depth;j+=2.4){
    box(oak,k*5.58,1.53,j,.1,3,2.3)
    box('#f7e6cf',k*5.5,1.54,j,.15,2.86,2.22)
    for(const y of [.48,2.55,3])box(brass,k*5.36,y,j,.5,.045,2.3)
    for(let i=-1;i<=1;i++)for(let n=0;n<3;n++)box([green,'#bc7661','#f5dfbb'][(i+n+2)%3],k*5.3,.56+n*.105,j+i*.63,.4,.1,.49)
   }
   for(const y of [.14,3.25])box(brass,k*5.59,y,depth/2,.14,.1,11+depth)
  }
  for(let i=-5;i<=5;i++)box(brass,i,1.63,-4.91,.022,3.25,.04)
  box(green,0,1.65,-4.8,3.85,3.3,.15)
  for(let i=-1;i<=1;i++){box(brass,i,.0+3.3,-3,.015,.96,.015);box('#fffbea',i,2.8,-3,.42,.28,.42,.48)}
  box(oak,0,.52,-3.48,3.4,1.04,1)
  for(let i=-20;i<=20;i++)box('#b98961',i*.08,.53,-2.958,.034,.86,.04)
  box(ivory,0,1.09,-3.48,3.58,.12,1.1)
  box('#273434',.68,1.35,-3.5,.54,.4,.06)
  for(let i=0;i<2;i++){
   const x=3.05+1.45*i
   box(oak,x,1.32,-4.14,1.44,2.64,1.5)
   for(let n=0;n<14;n++)box(n%2?'#dfc6ad':'#f3dfc7',x-.6+n*.092,1.19,-3.33,.106,2.15,.08,.85)
   box(brass,x,2.3,-3.31,1.4,.05,.1)
  }
  box(oak,-3.7,.47,-3.95,2.5,.94,1.15)
  box(ivory,-3.7,1,-3.95,2.6,.12,1.19)
  const qty=ShopDisplay.allocation(layout,shop.shelf)
  const {rails}=ShopDisplay.assortment(layout,shop,shop.currentFloor??1)
  layout.forEach(([k,x,z,r,id=k<3?k:-1],i)=>{
   ox=x;oz=z;c=Math.cos(r*Math.PI/2);s=Math.sin(r*Math.PI/2)
   const shape=BOUTIQUE_DATA.FIXTURES_60[Math.max(0,k-2)]?.shape
   const small=['plant','mannequin','kiosk','mirror','jewelry_case','glass_case'].includes(shape)
   const width=small?.74:1.94
   box('#c7b598',0,.012,0,width+.16,.02,.91)
   box(oak,0,.1,0,width,.16,.73)
   box(brass,0,.19,0,width,.02,.73)
   if(shape==='plant'){
    box(ivory,0,.44,0,.42,.53,.42,1.3)
    for(let n=0;n<7;n++)box(n%2?green:'#63825e',.16*Math.sin(n),1,.17*Math.cos(n),.17,.72+.3*Math.sin(n),.17,.24)
   }else if(shape==='mirror'){
    box(brass,0,1.04,0,.73,1.89,.1);box('#c5d7d4',0,1.04,.06,.65,1.8,.03)
   }else if(ShopDisplay.capacity(k)){
    for(const side of [-1,1])box(brass,side*(width/2-.05),.94,0,.035,1.51,.035)
    box(brass,0,1.69,0,width,.035,.035)
    const n=rails[i]?.goods.length??qty[i]
    for(let j=0;j<n;j++){
     const px=(j-(n-1)/2)*Math.min(.32,(width-.45)/Math.max(1,n-1))
     const item=rails[i]?.goods[j]||shop.designs?.[id]||BOUTIQUE_DATA.CATALOG_200[id]
     const color=item?.color||'#d0b39e',length=[.56,.76,1,1.13,.95,1.08][item?.kind]||.72
     box(brass,px,1.61,0,.015,.16,.015)
     box(oak,px,1.53,0,.12,.055,.44,.32)
     box(color,px,1.38,0,.15,.27,.49,.74)
     box(color,px,1.25-length/2,0,.2,length,.54,.63)
     box(brass,px,1.23,0,.145,.024,.389)
    }
   }else{box('#b99773',0,.48,0,width,.7,.62);box(ivory,0,.88,0,width,.09,.7)}
  })
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW)
  count=vertices.length/6
 }
 function setup(){
  root=document.createElement('section');root.id='earlyStore'
  root.innerHTML='<canvas aria-label="店内实时视角"></canvas><header><button id="earlyClock"></button><button id="earlyStock">查看库存</button><small>高清场景载入中</small></header><aside hidden></aside><button aria-label="移动" id="earlyMove">移动</button>'
  document.body.append(root)
  canvas=root.querySelector('canvas')
  gl=canvas.getContext('webgl',{alpha:false,antialias:true})
  if(!gl)throw Error('WebGL unavailable')
  const program=gl.createProgram()
  function shader(type,src){
   const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh)
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
   gl.attachShader(program,sh)
  }
  shader(gl.VERTEX_SHADER,`attribute vec3 p,col;uniform vec2 pos,lens;uniform vec4 a;varying vec3 tint;
   void main(){
    vec2 v=p.xz-pos;
    float x=dot(v,a.xy),d=dot(v,vec2(a.y,-a.x)),y=p.y-1.61;
    float z=d*a.z+y*a.w;
    gl_Position=vec4(x*lens.x,(y*a.z-d*a.w)*lens.y,z*1.005-.16,z);
    tint=mix(col,vec3(1.,.95,.84),clamp(z*.008,0.,.18));
   }`)
  shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);}')
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  for(const [i,name] of ['p','col'].entries()){
   const loc=gl.getAttribLocation(program,name)
   gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,24,i*12)
  }
  position=gl.getUniformLocation(program,'pos');angle=gl.getUniformLocation(program,'a');lens=gl.getUniformLocation(program,'lens')
  listen(window,'keydown',e=>{if(!modal.open)pressed.add(e.code)})
  listen(window,'keyup',e=>pressed.delete(e.code))
  listen(window,'blur',()=>{pressed.clear();dx=dz=0})
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e}
  canvas.onpointermove=e=>{
   if(!drag||drag.pointerId!==e.pointerId)return
   pose.yaw+=(e.clientX-drag.clientX)*.005
   pose.pitch=Math.max(-.8,Math.min(.5,pose.pitch-(e.clientY-drag.clientY)*.005))
   drag=e
  }
  canvas.onlostpointercapture=()=>drag=null
  stick=root.querySelector('#earlyMove')
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
  stick.onpointermove=e=>{
   if(!stick.hasPointerCapture(e.pointerId))return
   const r=stick.getBoundingClientRect()
   dx=(e.clientX-r.left)/r.width*2-1;dz=(e.clientY-r.top)/r.height*2-1
  }
  stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=()=>dx=dz=0
  root.querySelector('#earlyStock').onclick=()=>{const panel=root.querySelector('aside');panel.hidden=!panel.hidden}
  root.querySelector('#earlyClock').onclick=()=>sync({...jobContext(),action:'clock',speed:s.clockSpeed===0?1:0})
 }
 let last=0,depth=0
 function paint(now){
  const dt=Math.min(.08,(now-last)/1000);last=now
  const key=k=>Number(pressed.has(k))
  if(!modal.open){
   pose.yaw+=(key('ArrowRight')-key('ArrowLeft'))*dt*1.9
   const u=dx+key('KeyD')-key('KeyA'),v=dz+key('KeyS')-key('KeyW'),step=dt*3/Math.max(1,Math.hypot(u,v))
   const c=Math.cos(pose.yaw),t=Math.sin(pose.yaw)
   const x=pose.x+(u*c-v*t)*step,z=pose.z+(u*t+v*c)*step
   const clear=(x,z)=>Math.abs(x)<4&&z> -2.65&&z<4.55+depth&&!layout.some(([,a,b,r])=>Math.abs(a-x)<(r%2?.72:1.32)&&Math.abs(b-z)<(r%2?1.32:.72))
   if(clear(x,pose.z))pose.x=x
   if(clear(pose.x,z))pose.z=z
  }
  const w=innerWidth,h=innerHeight
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}
  const fov=w<h?Math.min(98,74+(1-w/h)*44):Math.round(Math.max(58,Math.min(74,81-w/h*7.5)))
  const zoom=1/Math.tan(fov*Math.PI/360)
  gl.uniform2f(position,pose.x,pose.z);gl.uniform2f(lens,zoom*h/w,zoom)
  gl.uniform4f(angle,Math.cos(pose.yaw),Math.sin(pose.yaw),Math.cos(pose.pitch),Math.sin(pose.pitch))
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,count)
  frame=requestAnimationFrame(paint)
 }
 function show(data){
  if(started)return
  const shop=data.shop,fl=shop.currentFloor??1
  if(!root)setup()
  depth=shop.scale>=2?6:shop.expanded?3:0
  const identity=[data.room,data.at,fl].join('/')
  if(room!==identity){pose.z=4.27+depth;pose.x=.06;pose.yaw=0;room=identity}
  layout=fl===1?shop.layout:shop.floorLayouts?.[fl]||[]
  const sig=JSON.stringify([identity,layout,depth,shop.shelf,shop.stock,shop.designs,shop.extShelf,shop.extStock,shop.extUnlocked])
  if(sig!==signature){
   geometry(shop,depth);signature=sig
   const panel=root.querySelector('aside')
   panel.replaceChildren()
   const addRow=(name,n,m)=>{
    const row=document.createElement('div')
    const title=document.createElement('span');title.textContent=name
    const qty=document.createElement('span');qty.textContent='上架 '+n+' · 库存 '+m
    row.append(title,qty)
    panel.append(row)
   }
   shop.shelf.forEach((n,i)=>{
    if(!shop.suppliers.includes(i)&&!shop.designs?.[i]&&!n&&!shop.stock[i])return
    addRow(window.itemName(i),n,shop.stock[i])
   })
   for(const it of BOUTIQUE_DATA.CATALOG_200){
    if(it.id<6||!shop.extUnlocked?.includes(it.id))continue
    const n=shop.extShelf?.[it.id]||0,m=shop.extStock?.[it.id]||0
    if(!(n+m))continue
    addRow(it.name,n,m)
   }
   if(!panel.childElementCount)panel.textContent='暂无商品'
  }
  const clock=root.querySelector('#earlyClock')
  clock.disabled=!!data.work||shop.closed||!shop.setup
  clock.textContent=fl+'F · 第'+shop.day+'天　'+(shop.closed?'已打烊':shop.clockSpeed===0?'继续营业':'暂停营业')
  if(!frame){paint(performance.now());performance.mark('store-interactive')}
  document.querySelector('#load').style.display='none'
 }
 function finish(){
  if(started)return null
  started=true;events.abort();cancelAnimationFrame(frame);root?.remove()
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return frame?{...pose,pressed:[...pressed]}:null
 }
 return {show,finish,pose}
})()
