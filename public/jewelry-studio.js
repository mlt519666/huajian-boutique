import * as T from './three.module.min.js'

// A seeded polish map keeps scuffs fixed to the UVs as the light moves.
// The green channel modulates roughness. Bump uses the same height field.
export function polishMap(low){
  const canvas=document.createElement('canvas'),n=low?256:512
  canvas.width=canvas.height=n
  const ctx=canvas.getContext('2d')
  let seed=8191
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  ctx.fillStyle='#999'
  ctx.fillRect(0,0,n,n)
  ctx.scale(n/512,n/512)
  for(let i=0;i<3200;i++){
    const x=rand()*512,y=rand()*512,len=3+rand()**3*70
    const slope=i%10?rand()*.22-.11:rand()*1.8-.9
    ctx.strokeStyle=i%10?'#ffffff52':'#ffffffff'
    ctx.lineWidth=.65+rand()*.92
    for(const u of [x,x-512])for(const v of [y,y-512,y+512]){
      ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(u+len,v+len*slope);ctx.stroke()
    }
  }
  const tex=new T.CanvasTexture(canvas)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(2,1)
  return tex
}

// Closed convex brilliant. Each plane uses the actual facet winding.
// All instances of this cut have uniform scale, so a rotation suffices.
function brilliant(cut,low){
  const attr=cut.attributes.position, planes=[]
  const at=i=>new T.Vector3().fromBufferAttribute(attr,i)
  for(let i=0;i<attr.count;i+=3){
    const a=at(i),n=at(i+1).sub(a).cross(at(i+2).sub(a)).normalize()
    const p=new T.Vector4(n.x,n.y,n.z,n.dot(a))
    if(!planes.some(q=>q.clone().sub(p).lengthSq()<1e-10))planes.push(p)
  }
  return new T.ShaderMaterial({
    uniforms:{night:{value:0},faces:{value:planes}},
    defines:{FACETS:planes.length,BOUNCES:low?2:5,ECONOMY:low?1:0},
    vertexShader:`
      varying vec3 pos,eye;
      varying mat3 basis;
      void main(){
        mat4 world=modelMatrix*instanceMatrix;
        basis=mat3(world)/length(world[0].xyz);
        pos=position;
        vec4 wp=world*vec4(position,1.);
        eye=transpose(basis)*(cameraPosition-wp.xyz);
        gl_Position=projectionMatrix*viewMatrix*wp;
      }`,
    fragmentShader:`
      uniform float night;
      uniform vec4 faces[FACETS];
      varying vec3 pos,eye;
      varying mat3 basis;
      // Analytic softboxes, dark flags, and two small lights in world space.
      vec3 studio(vec3 v){
        vec3 c=mix(vec3(.12,.075,.05),vec3(.51,.64,.81),.5+.5*v.y);
        c*=.32+.68*smoothstep(.08,.21,abs(v.x+.45*v.z));
        float edgeFlag=abs(v.z-.17*v.x-.23*v.y);
        c+=vec3(1.8,1.65,1.4)*(1.-smoothstep(.035,.08,edgeFlag));
        float strip=abs(v.x-.29*v.y+.42*v.z);
        c+=vec3(2.7,3.,3.5)*(1.-smoothstep(.055,.105,strip));
        c+=vec3(3.5,2.9,2.4)*smoothstep(.78,.87,dot(v,normalize(vec3(-1.,1.,.6))));
        c+=vec3(14.)*pow(max(0.,dot(v,normalize(vec3(.78,.44,.4)))),320.);
        c+=vec3(9.)*pow(max(0.,dot(v,normalize(vec3(-.32,.68,-.64)))),210.);
        if(night>.5){
          float slit=abs(v.x+.31*v.y-.61*v.z);
          float rim=abs(v.y+.41*v.z+.22*v.x);
          c=.08*c+vec3(5.)*(1.-smoothstep(.012,.044,slit))
            +vec3(3.)*(1.-smoothstep(.018,.052,rim));
        }
        return c;
      }
      vec3 traceStone(vec3 incoming,vec3 normalIn,float eta){
        vec3 d=refract(incoming,normalIn,1./eta),p=pos;
        for(int b=0;b<BOUNCES;b++){
          float t=1e4;
          vec3 hit=normalIn;
          for(int i=0;i<FACETS;i++){
            vec4 f=faces[i];
            float den=dot(d,f.xyz);
            if(den>.00001){
              float h=(f.w-dot(p,f.xyz))/den;
              if(h>.00001 && h<t){t=h;hit=f.xyz;}
            }
          }
          if(t>3.)break;
          p+=d*t;
          vec3 outRay=refract(d,-hit,eta);
          if(dot(outRay,outRay)>.5)return studio(basis*outRay);
          d=reflect(d,hit);
        }
        return .42*studio(basis*d);
      }
      void main(){
        vec3 n=normalize(cross(dFdx(pos),dFdy(pos))),v=normalize(eye);
        vec3 internal=traceStone(-v,n,2.417);
        #if ECONOMY == 0
        if(night<.5){
          vec3 split=vec3(traceStone(-v,n,2.407).r,internal.g,traceStone(-v,n,2.451).b);
          internal=mix(internal,split,.72);
        }
        #endif
        if(night>.5){
          // Seven display bands with expanded dispersion for a dark-field demonstration.
          #if ECONOMY == 0
            vec3 fire=vec3(.88,.01,.01)*traceStone(-v,n,2.374).r
              +vec3(.74,.19,.01)*traceStone(-v,n,2.387).r
              +vec3(.55,.53,.01)*traceStone(-v,n,2.402).g
              +vec3(.02,.80,.06)*traceStone(-v,n,2.421).g
              +vec3(.01,.59,.65)*traceStone(-v,n,2.442).b
              +vec3(.01,.09,.95)*traceStone(-v,n,2.468).b
              +vec3(.44,.01,.81)*traceStone(-v,n,2.496).b;
            internal=.59*fire+.10*internal;
          #else
            internal=vec3(traceStone(-v,n,2.38).r,internal.g,traceStone(-v,n,2.49).b);
          #endif
        }
        float fresnel=.172+.828*pow(clamp(1.-dot(n,v),0.,1.),5.);
        gl_FragColor=vec4(mix(internal,studio(basis*reflect(-v,n)),fresnel),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
}

// All coordinates are in the piece's local XY plane. The two landmarks
// are fitted with the same transform as the object, including its depth.
export function buildJewel(holder, code, low) {
  const id=Number(code.slice(3)), pi=Math.PI, tau=2*pi
  const V=(...a)=>new T.Vector3(...a), polar=(r,a,z=0)=>[r*Math.cos(a),r*Math.sin(a),z]
  const group=new T.Group(), resources=new Set(), batches=new Map()
  const own=o=>{resources.add(o);return o}
  const mat=(color,metalness=.9,roughness=.22,extra={})=>own(new T.MeshPhysicalMaterial({
    color,metalness,roughness,envMapIntensity:1.35,...extra
  }))
  const gold=mat(0xefba6c),rose=mat(0xe39776),silver=mat(0xe1e6ee)
  const pearl=mat(0xffecd9,.14,.23,{clearcoat:.7,iridescence:.38,iridescenceIOR:1.35})
  const enamel=mat(0x037987,.19,.21,{clearcoat:1}),blue=mat(0x14365c,.28,.2,{clearcoat:.9})
  const ivory=mat(0xe2efcc,.04,.25,{clearcoat:.86}),jade=mat(id===15?0xffffff:0x268763,.1,.22,{clearcoat:1,vertexColors:id===15})
  const black=mat(0x151720,.3,.15,{clearcoat:1}),leather=mat(0x46271e,0,.64)
  const stone=mat(0xcde7ff,.52,.085,{clearcoat:1,flatShading:true})
  for(const m of [gold,rose,silver])m.userData.optic='metal'
  for(const m of [jade,ivory])m.userData.optic='jade'
  for(const m of [pearl,enamel,black])m.userData.optic='pearl'
  jade.userData.ring=[.157,.109,.063]
  jade.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight+=diffuseColor.rgb*(.11+.54*edge*edge);
      #include <opaque_fragment>`)
  }
  ivory.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight+=diffuseColor.rgb*(.06+.24*edge*edge);
      #include <opaque_fragment>`)
  }
  pearl.iridescence=.46
  pearl.iridescenceThicknessRange=[245,490]
  pearl.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
      vec3 layers=.5+.5*cos(vec3(0.,2.1,4.2)+grazing*10.);
      outgoingLight+=layers*(.04+.125*grazing);
      #include <opaque_fragment>`)
  }
  const polish=own(polishMap(low))
  for(const metal of [gold,rose,silver]){
    metal.roughness*=1.55
    metal.roughnessMap=polish
    if(!low){metal.bumpMap=polish;metal.bumpScale=.0022}
  }
  for(const m of [ivory,jade,pearl,black,enamel]){
    m.clearcoatRoughness=.24
    m.clearcoatRoughnessMap=polish
  }
  if(!low)Object.assign(jade,{ior:1.62,transmission:.16,thickness:.075,attenuationDistance:.18,attenuationColor:new T.Color(0x6acce0)})
  const sphere=own(new T.SphereGeometry(1,low?16:28,low?12:20))
  const polishedSphere=[2,5,6,10,11].includes(id)&&!low?own(new T.SphereGeometry(1,56,40)):sphere
  const cylinder=own(new T.CylinderGeometry(1,1,1,48))
  const cone=own(new T.CylinderGeometry(.065,1,1,24))
  const loop=own(new T.TorusGeometry(1,.14,10,24))
  const axis=V(0,1,0)
  // Repeated links, granules and settings share geometry and one instanced draw.
  function add(g,m,p,scale=[1,1,1],rot=[0,0,0]){
    const q=rot.isQuaternion?rot:new T.Quaternion().setFromEuler(new T.Euler(...rot))
    const key=g.uuid+m.uuid
    if(!batches.has(key))batches.set(key,{g,m,poses:[]})
    batches.get(key).poses.push(new T.Matrix4().compose(V(...p),q,V(...scale)))
  }
  function ball(m,p,r,h=r,d=r,angle=0){add(m===pearl?polishedSphere:sphere,m,p,[r,h,d],[0,0,angle])}
  function bar(m,a,b,r,taper=false){
    const start=V(...a),diff=V(...b).sub(start)
    add(taper?cone:cylinder,m,start.addScaledVector(diff,.5).toArray(),[r,diff.length(),r],new T.Quaternion().setFromUnitVectors(axis,diff.normalize()))
  }
  function ring(m,p,r,t,rot=[0,0,0],sx=1,sy=1){
    add(own(new T.TorusGeometry(r,t,16,low?64:112)),m,p,[sx,sy,1],rot)
  }
  function wire(m,points,r,closed=false){
    const curve=new T.CatmullRomCurve3(points.map(v=>V(...v)),closed)
    add(own(new T.TubeGeometry(curve,Math.max(32,points.length*5),r,10,closed)),m,[0,0,0])
  }
  function disc(m,x,y,z,r,h){bar(m,[x,y,z-h/2],[x,y,z+h/2],r)}
  function circle(n,fn){for(let i=0;i<n;i++)fn(i*tau/n,i)}
  // Table, alternating crown facets, girdle and pavilion.
  const cut=own(new T.BufferGeometry()),points=[]
  function facet(a,b,c){points.push(...a,...b,...c)}
  const edge=(i,r,y)=>[r*Math.cos(i*pi/8),y,r*Math.sin(i*pi/8)]
  for(let i=0;i<16;i++){
    const top=j=>edge(j+.5,.54,.48),rim=j=>edge(j,1,.055),base=j=>edge(j,1,0)
    facet([0,.48,0],top(i+1),top(i))
    facet(top(i),rim(i+1),rim(i))
    facet(top(i),top(i+1),rim(i+1))
    facet(rim(i),rim(i+1),base(i))
    facet(base(i),rim(i+1),base(i+1))
    facet(base(i),base(i+1),[0,-.86,0])
  }
  cut.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const diamond=[1,3,4,6,7,9,17].includes(id)?own(brilliant(cut,low)):null
  if(diamond)diamond.userData.optic="cut"
  function gem(p,r,m=diamond,setting=gold){
    const [x,y,z]=p
    add(cut,m,p,[r,r,r],[pi/2,0,0])
    ring(setting,[x,y,z-.12*r],r*.91,r*.09)
    circle(6,a=>{
      const b=[x+r*.94*Math.cos(a),y+r*.94*Math.sin(a),z+.16*r]
      bar(setting,[x+r*.56*Math.cos(a),y+r*.56*Math.sin(a),z-r*.66],b,r*.055)
      ball(setting,b,r*.085)
    })
  }
  function chain(m,curve,n,size){
    const points=curve.getSpacedPoints(n)
    points.forEach((v,i)=>{
      const t=curve.getTangentAt(i/n)
      add(loop,m,v.toArray(),[size,size*.64,size*.87],[0,0,Math.atan2(t.y,t.x)])
      if(i<n)bar(m,v.toArray(),points[i+1].toArray(),size*.105)
    })
  }
  function flower(x,y,z,r,m,n=7){
    circle(n,a=>{
      ball(m,[x+.6*r*Math.cos(a),y+.6*r*Math.sin(a),z],r*.41,r*.235,r*.14,a)
      ball(gold,[x+.9*r*Math.cos(a),y+.9*r*Math.sin(a),z+.04*r],r*.05)
    })
    ball(pearl,[x,y,z+r*.14],r*.29)
  }
  let views
  if(id<=3){
    const path=new T.CatmullRomCurve3([[-.31,.29,0],[-.25,.05,.016],[-.155,-.13,.03],[0,-.18,.044],[.155,-.13,.03],[.25,.05,.016],[.31,.29,0]].map(p=>V(...p)))
    if(id===2){
      wire(gold,path.points.map(v=>v.toArray()),.005)
      path.getSpacedPoints(28).forEach((p,i)=>{
        ball(pearl,p.toArray(),.019+.007*Math.sin(i*pi/28))
        if(i%4===2)ball(gold,path.getPointAt((i+.5)/28).toArray(),.007)
      })
      ring(gold,[0,-.216,.045],.018,.005)
      ball(pearl,[0,-.272,.045],.034,.052,.034)
    }else{
      chain(id===1?gold:rose,path,78,.0105)
      ring(gold,[0,-.199,.045],.019,.005,[0,.42,0])
      if(id===1){
        gem([0,-.26,.052],.046)
        circle(18,a=>ball(gold,[.057*Math.cos(a),-.26+.057*Math.sin(a),.052],.006))
      }else{
        circle(8,(a,i)=>bar(rose,[0,-.263,.048],[.087*Math.cos(a)*(i%2?.65:1),-.263+.087*Math.sin(a)*(i%2?.65:1),.048],.017,true))
        gem([0,-.263,.064],.028,diamond,rose)
      }
    }
    views=[['链身',-.23,0],['吊坠',0,-.255]]
  }else if(id<=6){
    for(const x of [-.212,.212]){
      const y=id===4?0:.225
      bar(silver,[x,y,0],[x,y,-.156],.009)
      for(const side of [-1,1])ring(silver,[x+side*.019,y,-.117],.022,.006)
      if(id===4){
        gem([x,0,.056],.096,diamond,silver)
        ring(silver,[x,0,.045],.126,.012)
        circle(16,a=>add(cut,diamond,[x+.126*Math.cos(a),.126*Math.sin(a),.058],[.021,.021,.021],[pi/2,0,0]))
      }else if(id===5){
        flower(x,.225,0,.055,gold)
        ring(gold,[x,.153,0],.023,.006,[0,.6,0])
        ring(gold,[x,-.062,0],.155,.009,[0,0,0],1,1.28)
        circle(12,a=>{
          add(loop,gold,[x+.111*Math.cos(a),-.062+.143*Math.sin(a),0],[.04,.024,.026],[0,0,a])
          ball(rose,[x+.077*Math.cos(a),-.062+.096*Math.sin(a),0],.009)
        })
        ball(pearl,[x,-.062,0],.05)
        ring(gold,[x,-.062,0],.075,.007,[0,0,0],1,1.25)
      }else{
        gem([x,y,.015],.037)
        bar(gold,[x,.19,0],[x,-.12,0],.006)
        for(const yy of [.145,.075,.005,-.065])ball(gold,[x,yy,0],.012)
        ring(gold,[x,-.123,0],.021,.005)
        ball(gold,[x,-.157,0],.037,.022,.037)
        ball(pearl,[x,-.224,0],.058,.082,.058)
      }
    }
    views=[['耳托',-.212,id===4?0:.225],['细节',.212,id===4?0:id===5?-.062:-.2]]
  }else if(id===7||id===11){
    const radius=.298, m=id===7?gold:rose
    circle(84,(a,i)=>{
      add(loop,m,polar(radius,a),[.015,.009,.013],[0,0,a+pi/2])
      if(i%12===3){
        const [x,y]=polar(radius,a)
        if(id===7)gem([x,y,.008],.027,diamond,gold)
        else{
          ball(pearl,[x,y,0],.036,.025,.011,a)
          ring(rose,[x,y,0],.029,.004,[0,0,a],1.28,.9)
        }
      }
    })
    ring(m,[0,.304,0],.023,.006)
    wire(m,[[0,-.298,0],[.016,-.346,.007],[.059,-.374,.016]],.004)
    ball(id===7?stone:pearl,[.065,-.38,.016],.016)
    views=[['搭扣',0,.30],['链饰',.29,.065]]
  }else if(id===9){
    ring(silver,[0,-.065,0],.251,.025,[0,0,0],1,1)
    for(const s of [-1,1]){
      wire(silver,[[s*.20,.083,0],[s*.155,.148,0],[s*.066,.237,0]],.013)
      for(let i=0;i<6;i++){
        const a=.68+i*.122
        add(cut,diamond,[s*.255*Math.cos(a),-.065+.255*Math.sin(a),.023],[.013,.013,.013],[pi/2,0,0])
      }
    }
    add(cut,diamond,[0,.267,0],[.128,.128,.128])
    ring(silver,[0,.245,0],.105,.009,[pi/2,0,0])
    circle(6,a=>{
      const p=[.124*Math.cos(a),.284,.124*Math.sin(a)]
      bar(silver,[.043*Math.cos(a),.168,.043*Math.sin(a)],p,.009)
      ball(silver,p,.012)
    })
    views=[['主钻',0,.26],['戒肩',.154,.14]]
  }else if(id===10){
    for(let j=0;j<3;j++){
      const r=.216-j*.057
      circle(10-j*2,a=>{
        a+=j*.37
        const x=r*Math.cos(a),y=r*Math.sin(a),z=j*.047
        ball(j===1?rose:gold,[x,y,z],r*.67,r*.39,.035,a)
        ball(pearl,[x,y,z+.017],r*.60,r*.325,.028,a)
      })
    }
    ball(pearl,[0,0,.155],.078)
    circle(16,a=>ball(gold,polar(.092,a,.146),.012))
    bar(gold,[-.202,0,-.05],[.202,0,-.05],.011)
    for(const x of [-.188,.188])ball(gold,[x,0,-.041],.026)
    views=[['花心',0,0],['花瓣',.177,.091]]
  }
  else if(id===12||id===13){
    const m=id===12?enamel:pearl
    for(const dx of id===12?[0]:[-.034,.034])
      bar(gold,[-.085+dx,.13,0],[.238+dx,-.342,0],.014,true)
    wire(gold,[[-.235,.26,0],[-.107,.153,0],[.018,.15,0],[.139,.248,0]],.009)
    flower(-.095,.163,.018,.119,m,id===12?8:5)
    flower(.071,.213,.003,.076,id===12?blue:m,5)
    for(const [x,y,a] of [[-.2,.28,1.92],[.005,.293,1.1],[.17,.269,.6]]){
      bar(gold,[-.09,.152,-.01],[x,y,-.01],.005)
      ball(gold,[x,y,0],.077,.028,.016,a)
      ball(id===12?blue:ivory,[x,y,.006],.072,.021,.015,a)
    }
    if(id===12){
      for(const [x,y] of [[-.24,-.106],[-.194,-.203],[-.15,-.073]]){
        bar(gold,[-.172,.188,-.015],[x,.147,0],.006)
        chain(gold,new T.LineCurve3(V(x,.147,0),V(x,y,0)),Math.ceil((.147-y)/.018),.012)
        ball(enamel,[x,y-.025,0],.021,.035,.021)
      }
    }
    views=[['花冠',-.1,.165],[id===12?'流苏':'钗身',id===12?-.194:.112,-.13]]
  }else if(id===14||id===15){
    const m=id===14?ivory:jade
    const cord=mat(id===14?0x942b21:0x642820,0,.63)
    for(const s of [-1,1]){
      wire(cord,[[s*.144,.405,0],[s*.048,.289,0],[s*.012,.226,0],[s*.01,.18,0]],.01)
    }
    for(let i=0;i<5;i++)ring(i%2?gold:cord,[0,.226-i*.012,0],.018,.006,[pi/2,0,0])
    ring(gold,[0,.151,0],.035,.008,[0,.67,0])
    if(id===14){
      ring(ivory,[0,-.069,0],.225,.024)
      ring(ivory,[0,-.069,0],.07,.014)
      circle(8,a=>{
        const x=.144*Math.cos(a),y=-.069+.144*Math.sin(a)
        add(loop,ivory,[x,y,0],[.077,.046,.105],[0,0,a])
        ball(ivory,[x,y,.011],.023,.014,.009,a)
        bar(ivory,[x,y,0],[.218*Math.cos(a),-.069+.218*Math.sin(a),0],.008)
      })
      ball(ivory,[0,-.069,0],.066,.066,.033)
      flower(0,-.069,.03,.05,gold)
      ball(cord,[0,-.325,0],.019)
      for(let i=-6;i<=6;i++)bar(cord,[0,-.34,0],[i*.006,-.428+.002*Math.abs(i),0],.004)
    }else{
      const section=[]
      circle(64,a=>section.push(new T.Vector2(.157+.109*Math.cos(a),.063*Math.sin(a))))
      section.push(section[0].clone())
      const bi=own(new T.LatheGeometry(section,128))
      const bp=bi.attributes.position,bc=[]
      const deep=new T.Color('#045438'),light=new T.Color('#64c695'),silk=new T.Color('#d5eed5'),tmp=new T.Color()
      const wave=(x,y,z)=>Math.sin(x+Math.sin(y*1.7))*Math.cos(y+Math.sin(z*2.1))*Math.sin(z+x*.65)
      for(let i=0;i<bp.count;i++){
        const x=bp.getX(i),y=bp.getZ(i),z=bp.getY(i)
        const u=12*x+4*y,v=8*y-6*x,w=14*z+1.1
        const cloud=wave(u,v,w)+.45*wave(u*2,v*2,w*2)+.19*wave(u*5,v*5,w*4)
        const field=.42+.21*Math.sin(u-v*.4)+.29*cloud+.075*wave(u*10,v*8,w*8)
        const vein=Math.pow(Math.max(0,Math.cos(11*v+2*Math.sin(u*3)+w*3+cloud*4)),10)
        tmp.copy(deep).lerp(light,T.MathUtils.clamp(field,0,1)).lerp(silk,vein*.085)
        bc.push(tmp.r,tmp.g,tmp.b)
      }
      bi.setAttribute('color',new T.Float32BufferAttribute(bc,3))
      add(bi,m,[0,-.094,0],[1,1,1],[pi/2,0,0])
      ring(gold,[0,-.094,0],.051,.004,[0,0,0])
      wire(cord,[[0,.18,.01],[0,.106,.074],[0,-.043,.038],[0,-.053,-.023],[0,.092,-.074],[0,.18,-.01]],.008)
      ball(gold,[0,.109,.074],.02)
    }
    views=[['绳结',0,.2],[id===14?'镂雕':'玉面',.118,-.099]]
  }else if(id===16){
    for(const x of [-.195,.195]){
      disc(gold,x,0,0,.149,.045)
      ring(gold,[x,0,.018],.14,.014)
      ball(black,[x,0,.019],.128,.128,.048)
      circle(32,a=>ball(gold,[x+.135*Math.cos(a),.135*Math.sin(a),.031],.006))
      bar(gold,[x,0,0],[x,0,-.149],.02)
      ball(gold,[x,0,-.151],.09,.024,.022)
    }
    views=[['石面',-.195,0],['包边',.251,.08]]
  }else if(id===17){
    bar(gold,[-.141,.163,0],[.166,-.369,0],.01,true)
    bar(gold,[.13,-.31,0],[.173,-.384,0],.019)
    for(let i=0;i<8;i++){
      const x=-.14+.027*i,y=.17+.024*i
      ball(gold,[x,y,0],.141,.027,.019,.48)
      ball(i%2?blue:enamel,[x,y,.009],.131,.019,.016,.48)
    }
    bar(gold,[-.15,.151,.022],[.075,.369,.022],.008)
    gem([-.144,.151,.029],.039)
    views=[['羽纹',-.045,.22],['针帽',.145,-.34]]
  }else if(id===18){
    for(const sign of [-1,1]){
      add(own(new T.BoxGeometry(.206,.24,.034)),leather,[0,.312*sign,0])
      for(const x of [-.089,.089]){
        bar(gold,[x,.167*sign,0],[x,.237*sign,0],.021)
        for(let i=0;i<10;i++)bar(rose,[x,(.239+i*.019)*sign,.018],[x,(.25+i*.019)*sign,.018],.002)
      }
      for(let i=0;i<4;i++)disc(black,0,(.305+.033*i)*sign,.018,.008,.002)
    }
    disc(silver,0,0,0,.226,.082)
    ring(gold,[0,0,.043],.212,.016)
    disc(blue,0,0,.045,.195,.009)
    ring(gold,[0,0,.05],.188,.003)
    circle(60,(a,i)=>{
      const large=i%5===0
      bar(gold,polar(large?.15:.172,a,.054),polar(.18,a,.054),large?.005:.002)
      bar(silver,polar(.224,a,.001),polar(.23,a,.001),.005)
    })
    bar(gold,[.22,0,0],[.257,0,0],.024)
    circle(16,a=>bar(gold,[.232,.024*Math.sin(a),.024*Math.cos(a)],[.257,.024*Math.sin(a),.024*Math.cos(a)],.003))
    ring(gold,[0,-.085,.055],.043,.0025)
    bar(rose,[0,-.085,.057],[.025,-.062,.057],.002)
    bar(gold,[0,0,.063],[-.097,.056,.063],.012,true)
    bar(pearl,[0,0,.073],[.138,.08,.073],.009,true)
    bar(rose,[-.026,.028,.082],[.11,-.121,.082],.003)
    ball(gold,[0,0,.084],.013)
    disc(black,0,0,-.042,.174,.008)
    ring(silver,[0,0,-.048],.17,.005)
    for(const [x,y,r] of [[-.055,.049,.073],[.062,.009,.053],[-.021,-.075,.047]]){
      ring(gold,[x,y,-.052],r,.005)
      circle(8,a=>bar(gold,[x,y,-.052],[x+r*Math.cos(a),y+r*Math.sin(a),-.052],.003))
      ball(rose,[x,y,-.055],.014)
    }
    views=[['表盘',0,0],['表冠',.208,0]]
  }
  for(const {g,m,poses} of batches.values()){
    const mesh=own(new T.InstancedMesh(g,m,poses.length))
    poses.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
    group.add(mesh)
  }
  const bounds=new T.Box3().setFromObject(group),size=bounds.getSize(V()),center=bounds.getCenter(V())
  const scale=.742/Math.max(size.x,size.y,size.z)
  group.scale.setScalar(scale)
  group.position.copy(center).multiplyScalar(-scale)
  holder.add(group)
  return {
    views:views.map(([label,x,y])=>[label,(x-center.x)*scale,(y-center.y)*scale]),
    dispose(){for(const obj of resources)obj.dispose()}
  }
}
