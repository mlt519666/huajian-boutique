import * as T from './three.module.min.js'
const canvas=document.querySelector('#world'), R=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
const scene=new T.Scene(), camera=new T.PerspectiveCamera(68,1,.035,60), ray=new T.Raycaster()
scene.background=new T.Color(0xded9cb)
const pi=Math.PI, sin=Math.sin,cos=Math.cos, clamp=T.MathUtils.clamp, V=T.Vector3
const mats=new Map(),cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,16,12),rod=new T.CylinderGeometry(1,1,1,16)
function mat(c){
 if(typeof c!='string')return c
 if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:c==gold?.36:.78,metalness:c==gold?.34:0}))
 return mats.get(c)
}
const gold='#c69450',ink='#2a302e',cream='#fff2da',walnut='#955b37',oak='#cc9661',sage='#24584f',white='#fffaf2'
const palettes=[['#b94536','#d3816c','#e7b29a','#f5dec0','#f9ede3','#933840'],['#19364b','#365977','#80999f','#bfd1ca','#607e86','#294860'],['#ac794b','#f6ddb3','#e0b47a','#98623e','#caa87c','#745448']]
function group(parent,x=0,y=0,z=0){
 let m=new T.Group();m.position.set(x,y,z);parent.add(m);return m
}
function mesh(p,g,c,x,y,z,w=1,h=1,d=1){
 const m=new T.Mesh(g,mat(c));m.scale.set(w,h,d);m.position.set(x,y,z);p.add(m);return m
}
function box(p,c,x,y,z,w,h,d){return mesh(p,cube,c,x,y,z,w,h,d)}
function oval(p,c,x,y,z,w,h,d){return mesh(p,ball,c,x,y,z,w,h,d)}
function cyl(p,c,x,y,z,w,h,d=w){return mesh(p,rod,c,x,y,z,w,h,d)}
function link(p,c,a,b,r){
 let x=new V(...a),y=new V(...b),m=cyl(p,c,...x.clone().lerp(y,.5).toArray(),r,x.distanceTo(y))
 m.quaternion.setFromUnitVectors(new V(0,1,0),y.sub(x).normalize());return m
}
const profiles=new Map()
function form(p,c,points,x=0,y=0,z=0,depth=.65){
 let id=points.join()
 if(!profiles.has(id))profiles.set(id,new T.LatheGeometry(points.map(([a,b])=>new T.Vector2(a,b)),20))
 return mesh(p,profiles.get(id),c,x,y,z,1,1,depth)
}
function texture(w,h,paint){
 let el=document.createElement('canvas');el.width=w;el.height=h;paint(el.getContext('2d'),w,h)
 let t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
const plane=new T.PlaneGeometry(1,1),labels=new Map()
function label(p,text,x,y,z,w,h,bg='',fg='#ffedc0',family='Georgia'){
 let id=[text,w,h,bg,fg].join()
 if(!labels.has(id)){
 let map=texture(768,Math.round(768*h/w),(ctx,W,H)=>{
 if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,W,H)}
 ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 '+H*.68+'px '+family+',Microsoft YaHei,sans-serif'
 ctx.fillText(text,W/2,H*.53,W*.92)
 })
 labels.set(id,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
 }
 return mesh(p,plane,labels.get(id),x,y,z,w,h)
}
const blur=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(128,128,c=>{
 let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#261809aa');g.addColorStop(.58,'#36271355');g.addColorStop(1,'#503c2800');c.fillStyle=g;c.fillRect(0,0,128,128)
})})
function shade(p,x,z,w,d,y=.012){mesh(p,plane,blur,x,y,z,w,d).rotation.x=-pi/2}
function grain(wood){
 let map=texture(512,512,(c,W,H)=>{
 c.fillStyle=wood?'#c28e63':'#e5dacc';c.fillRect(0,0,W,H)
 for(let j=0;j<3600;j++){
 c.fillStyle=Math.random()>.5?'#6d482910':'#ffffff22';c.fillRect(Math.random()*W,Math.random()*H,wood?Math.random()*190:Math.random()*6,Math.random()*3)
 }
 if(!wood){c.strokeStyle='#b9ab98';c.lineWidth=3;c.strokeRect(0,0,W,H)}
 })
 map.wrapS=map.wrapT=T.RepeatWrapping
 return map
}
const wood=new T.MeshStandardMaterial({map:grain(true)}),tiles=grain(false);tiles.repeat.set(10,9)
const stone=new T.MeshStandardMaterial({map:tiles,roughness:.44}),lamp=new T.MeshBasicMaterial({color:0xfff4d2})
const sky=new T.HemisphereLight(0xfff9ee,0xf2d9cc,1.74);scene.add(sky)
const sun=new T.DirectionalLight(0xfff1d8,1.65);sun.position.set(-4,9,6);scene.add(sun)
for(let x of [-3,3]){let l=new T.PointLight(0xffe2b3,9,6,1.6);l.position.set(x,3,-2);scene.add(l)}
// Batch repeated geometry. Material and primitive buffers stay shared across edits.
function batch(root){
 root.updateWorldMatrix(true,true)
 const inv=root.matrixWorld.clone().invert(),sets=new Map()
 root.traverse(m=>{
 if(!m.isMesh||m.material.transparent)return
 let k=m.geometry.uuid+m.material.uuid
 if(!sets.has(k))sets.set(k,[])
 sets.get(k).push(m)
 })
 for(let ms of sets.values()){
 if(ms.length<3)continue
 let batch=new T.InstancedMesh(ms[0].geometry,ms[0].material,ms.length)
 ms.forEach((m,i)=>{batch.setMatrixAt(i,inv.clone().multiply(m.matrixWorld));m.removeFromParent()})
 root.add(batch)
 }
}
function clear(p){p.traverse(o=>{if(o.isInstancedMesh)o.dispose()});p.clear()}
function plant(p,x,z,size=1){
 const g=group(p,x,0,z);g.scale.setScalar(size)
 shade(g,0,0,1.35,1.1)
 form(g,'#d8c6aa',[[.2,0],[.26,.51],[.24,.54],[.22,.51]],0,0,0,1);cyl(g,'#463628',0,.5,0,.22,.025)
 for(let k=0;k<23;k++){
 let a=k*2.4,h=.72+(k%7)*.15,r=.42-(k%7)*.031
 link(g,'#576438',[0,.48,0],[sin(a)*r,h,cos(a)*r],.012)
 let leaf=oval(g,['#486336','#3b633b','#779454'][k%3],sin(a)*r,h,cos(a)*r,.108,.32,.027)
 leaf.rotation.order='YXZ';leaf.rotation.set(1.25-k%7*.14,a,0)
 }
}
function garment(p,k,c,y=0){
 let g=group(p,0,y,0)
 link(g,gold,[0,.12,0],[-.22,0,0],.012);link(g,gold,[0,.12,0],[.22,0,0],.012)
 cyl(g,gold,0,.14,0,.011,.09)
 if(k==1){
 form(g,c,[[.32,-.79],[.33,-.78],[.24,-.29],[.19,0],[.16,.018],[.001,.018]],0,0,0,.37)
 cyl(g,'#3c4651',0,0,0,.194,.052,.074)
 }else{
 form(g,c,[[k?.31:.22,k?-1.02:-.58],[.216,-.46],[.174,-.28],[.224,-.04],[.206,.012],[.09,.068],[.07,.062]],0,0,0,.4)
 for(let a of [-1,1]){
 let arm=cyl(g,c,.247*a,-.138,0,.077,.32,.071);arm.rotation.z=a*.41
 }
 cyl(g,c,0,.063,0,.09,.052,.057)
 for(let i=0;i<4;i++)oval(g,cream,k?.065:0,-.02-i*.105,.083,.009,.01,.007)
 if(k)link(g,gold,[0,.041,.072],[.11,-.14,.081],.005)
 }
 return g
}
function rack(p,k,count,price){
 shade(p,0,0,3.35,1.58)
 box(p,wood,0,.085,0,2,.15,.79);box(p,gold,0,.17,0,1.96,.028,.76)
 for(let a of [-.91,.91]){
 cyl(p,gold,a,.935,0,.026,1.56);oval(p,gold,a,1.73,0,.044,.044,.044)
 }
 link(p,gold,[-.92,1.71,0],[.92,1.71,0],.027)
 for(let i=0;i<count;i++){
 let g=group(p,(i-(count-1)/2)*Math.min(.44,1.4/Math.max(1,count-1)),1.53,0);g.rotation.y=-.61
 garment(g,k,palettes[k][i])
 }
 for(let a of [0,pi]){
 let g=group(p);g.rotation.y=a
 box(g,gold,0,1.87,0,.94,.265,.043)
 label(g,['短 衫','半 裙','旗 袍'][k]+'    ¥'+price,0,1.87,.025,.91,.24,'#20453e','#fff2ce')
 }
}
const fitting=[]
const main=group(scene), ceiling=group(scene), decor=group(scene), structure=group(scene)
function room(){
 mesh(main,plane,stone,0,0,.4,12,10.8).rotation.x=-pi/2
 box(ceiling,'#eee4d6',0,3.87,0,12,.12,10)
 for(let z of [-3,-.3,2.75]){
 box(ceiling,ink,0,3.76,z,11,.07,.072)
 for(let x of [-4,-2,0,2,4]){
 cyl(ceiling,ink,x,3.62,z,.09,.24);cyl(ceiling,lamp,x,3.495,z,.079,.018)
 }
 }
 for(let x of [-1,0,1]){
 cyl(ceiling,gold,x,3.27,-3.35,.008,1.14);oval(ceiling,lamp,x,2.68,-3.35,.146,.15,.146)
 }
 for(let side of [-1,1]){
 let g=group(main,side*5.97,0,0);g.rotation.y=-side*pi/2
 box(g,'#efdfc8',0,1.9,0,10,3.8,.12)
 for(let j=-1;j<2;j++){
 let shelf=group(g,j*2.89,0,.08)
 box(shelf,wood,0,1.62,0,2.85,3.22,.08)
 box(shelf,'#e4cbae',0,1.64,.045,2.72,3.1,.05)
 for(let a of [-1.395,1.395])box(shelf,wood,a,1.6,.29,.08,3.2,.59)
 for(let y of [.42,1,2.56,3.17]){
 box(shelf,wood,0,y,.32,2.86,.07,.62)
 box(shelf,lamp,0,y-.04,.54,2.75,.026,.036)
 }
 box(shelf,wood,0,.21,.3,2.78,.41,.57)
 link(shelf,gold,[-1.36,2.36,.35],[1.36,2.36,.35],.023)
 for(let i=0;i<11;i++){
 let a=group(shelf,i*.237-1.18,2.18,.37)
 a.rotation.y=-1.1
 garment(a,j+1,palettes[j+1][Math.floor(i/2)])
 }
 for(let i=0;i<5;i++){
 for(let n=0;n<4;n++)box(shelf,palettes[j+1][(i+n%2)%6],i*.52-1.04,.51+n*.115,.36,.45,.108,.51)
 box(shelf,i%2?walnut:cream,i*.52-1.04,2.77,.34,.465,.32,.45)
 box(shelf,gold,i*.52-1.04,2.79,.57,.11,.044,.01)
 }
 }
 }
 // Counter and terminal
 shade(main,0,-3.46,4.9,2.35)
 box(main,walnut,0,.49,-3.48,3.12,.98,.87)
 for(let i=-25;i<=25;i++)box(main,wood,i*.06,.51,-3.022,.043,.88,.07)
 box(main,gold,0,.09,-3.47,3.18,.07,.99)
 box(main,cream,0,1.02,-3.48,3.31,.11,1.04)
 box(main,ink,.63,1.13,-3.42,.35,.12,.24)
 box(main,ink,.63,1.31,-3.42,.53,.33,.065).rotation.x=-.2
 label(main,'FLEUR',.63,1.31,-3.368,.46,.14,'#203831')
 label(main,'收 银 台',0,.61,-2.975,1.2,.32,'#26493e')
 const vase=group(main,-1.19,1.07,-3.38);plant(vase,0,0,.36)
 for(let i=0;i<2;i++){
 let g=group(main,3.05+i*1.45,0,-4.14)
 box(g,wood,0,1.37,-.72,1.43,2.74,.12)
 for(let x of [-.71,.71])box(g,wood,x,1.34,0,.06,2.68,1.54)
 box(g,wood,0,2.68,0,1.46,.14,1.54)
 label(g,'试 衣 间  0'+(i+1),0,2.48,.791,1.33,.29,'#534233')
 fitting.push(label(g,'试 穿 中',0,1.7,.814,.88,.24,'#254d40'))
 for(let n=0;n<18;n++)cyl(g,n%2?'#b08063':'#ce9b78',-.64+n*.075,1.21,.695,.067,2.26,.09)
 }
 // Work table
 box(main,wood,-3.76,.91,-3.89,2.43,.11,1)
 for(let x of [-4.8,-2.72])box(main,walnut,x,.46,-3.88,.09,.92,.87)
 for(let i=0;i<7;i++)box(main,palettes[0][i%6],-4.52,1.01+i*.08,-3.92,.58,.076,.65)
 box(main,cream,-3.29,1.03,-3.8,.7,.14,.37);box(main,cream,-3.06,1.18,-3.8,.19,.41,.3)
 box(main,cream,-3.3,1.37,-3.8,.63,.17,.29);cyl(main,ink,-3.53,1.2,-3.8,.016,.25)
 label(main,'裁 剪 工 坊',-3.8,2.26,-4.88,2,.43,'#534233')
 plant(main,-2,-3.67,.94);plant(main,1.9,-3.66,.83)
 // Glazed storefront with sunlit pavement and trees
 box(main,'#d1c9b4',0,-.06,8,28,.1,8)
 for(let i=-2;i<=2;i++){
 box(main,i%2?'#ded5c6':'#f7edd7',i*5,2.6,11,4.96,6,.25)
 for(let k=0;k<3;k++)box(main,'#789698',i*5-1.6+k*1.6,1.6,10.84,1.4,2.7,.12)
 box(main,'#737d67',i*5,3,10.3,5,.15,1.4).rotation.x=.19
 cyl(main,walnut,i*5+1,1.4,8.5,.13,2.8)
 oval(main,'#839454',i*5+1,3,8.5,1.8,1.43,1.56)
 }
 for(let x of [-5.9,-3,-1,1,3,5.9])box(main,ink,x,1.9,4.94,.085,3.8,.09)
 box(main,ink,0,3,4.94,12,.1,.1)
 for(let x of [-3.55,3.55])box(main,'#895637',x,.23,4.93,5,.46,.12)
 label(main,'出 口   /   EXIT',0,3.25,4.865,1.3,.32,'#24493e').rotation.y=pi
 batch(main);batch(ceiling)
}
room()
function backdrop(t){
 clear(structure)
 const tone=[sage,'#83453b','#394251'][t]
 box(structure,'#e6cfae',0,1.9,-5,12,3.8,.14)
 box(structure,tone,0,1.9,-4.88,4.46,3.8,.15)
 for(let x of [-2.2,-2.08,2.08,2.2])box(structure,gold,x,1.9,-4.785,.025,3.8,.036)
 label(structure,'F L E U R',0,2.48,-4.772,3.04,.69)
 label(structure,'花   间   衣   铺',0,1.98,-4.77,1.76,.284)
 for(let i=0;i<6;i++){
 let a=i*pi/3
 let e=oval(structure,gold,sin(a)*.137,3.088+cos(a)*.137,-4.762,.062,.135,.018);e.rotation.z=-a
 }
 batch(structure)
}

function person(id,staff){
 const root=group(scene),torso=group(root),skin=['#d79d78','#ebba96','#b97852','#edb890'][id%4],hair=['#39251c','#211918','#71412b'][id%3]
 let top=staff?sage:['#eab083','#466e79','#b44e3d','#ead7b4','#768358','#ab7467'][id%6]
 const bottom=id%2?'#263b4a':'#634b40'
 shade(root,0,0,1.02,.68)
 const body=form(torso,top,[[.16,.86],[.19,.94],[.144,1.08],[.19,1.29],[.2,1.36],[.11,1.41],[.04,1.415]],0,0,0,.66)
 cyl(torso,skin,0,1.435,0,.065,.143)
 const head=group(torso,0,1.579,.006)
 oval(head,skin,0,.005,0,.113,.143,.119)
 oval(head,skin,0,-.044,.022,.095,.096,.099)
 oval(head,hair,0,.066,-.029,.128,.12,.143)
 oval(head,hair,0,-.007,-.081,.128,.161,.087)
 oval(head,skin,0,-.022,.118,.016,.029,.02)
 oval(head,'#974f42',0,-.068,.112,.026,.006,.006)
 if(id%3===0)oval(head,hair,0,.065,-.163,.09,.093,.09)
 for(let a of [-1,1]){
 oval(head,'#31201d',a*.046,.005,.11,.011,.007,.005)
 oval(head,hair,a*.046,.03,.109,.029,.005,.005)
 oval(head,skin,a*.111,-.017,0,.022,.036,.02)
 if(id%2===0)oval(head,hair,a*.105,-.055,-.036,.042,.192,.086)
 }
 const legs=[],arms=[]
 if(id%2===0)form(torso,bottom,[[.235,.524],[.188,.84],[.161,.99]],0,0,0,.79)
 if(staff)box(torso,cream,.093,1.298,.115,.083,.046,.014)
 for(let a of [-1,1]){
 let leg=group(root,a*.089,.91,0),arm=group(root,a*.202,1.345,0)
 legs.push(leg);arms.push(arm)
 form(leg,bottom,[[.054,-.84],[.069,-.49],[.071,-.38],[.091,-.11],[.085,.018]],0,0,0,1.14)
 oval(leg,'#392e29',0,-.854,.038,.068,.057,.131)
 oval(arm,top,0,-.093,0,.065,.158,.082)
 link(arm,skin,[0,-.18,0],[a*.02,-.39,.02],.046)
 link(arm,skin,[a*.02,-.39,.02],[a*.009,-.57,.078],.037)
 oval(arm,skin,a*.009,-.61,.078,.033,.078,.045)
 arm.rotation.z=a*.078
 }
 const bag=group(arms[1],.095,-.74,.094)
 box(bag,'#cf9556',0,-.115,0,.16,.285,.32)
 for(let a of [-1,1])link(bag,walnut,[0,.13,0],[0,0,a*.115],.012)
 bag.visible=false
 if(typeof staff=='string')label(root,staff,0,1.99,0,.85,.26,'#19493f')
 root.scale.setScalar(.95+id%4*.025)
 return {root,legs,arms,body,bag,head,torso,step:0}
}
const walkers=new Map(), peers=new Map()
let data,layout=[],draft=null,sel=-1,signature='',theme=0,edit=false,overview=false,goal=[],yaw=0,pitch=-.095,player=new V(.06,1.61,4.27),stamp=0
const keys=new Set(),stick={x:0,z:0}
let hit=[],pointer=null,selectedBox
function rebuild(items,t){
 let key=JSON.stringify([items,t,data.shop.shelf,data.shop.price,edit,sel])
 if(key===signature)return
 signature=key
 clear(decor);backdrop(t);layout=items;hit=[]
 items.forEach(([k,x,z,r],i)=>{
 let g=group(decor,x,0,z);g.rotation.y=r*pi/2
 if(k<3){
 let copies=items.filter(a=>a[0]==k).length,rank=items.slice(0,i).filter(a=>a[0]==k).length
 rack(g,k,Math.ceil((data.shop.shelf[k]-rank)/copies),data.shop.price[k])
 }else if(k===3){
 shade(g,0,0,3,1.4)
 box(g,wood,0,.75,0,2,.085,.8)
 for(let x of [-.84,.84])box(g,walnut,x,.36,0,.11,.73,.7)
 box(g,wood,0,.15,0,1.85,.07,.7)
 for(let j=0;j<3;j++)for(let n=0;n<4;n++)box(g,palettes[j][n],(j-1)*.62,.83+.078*n,0,.54,.075,.61)
 }else if(k===4)plant(g,0,0)
 else{
 shade(g,0,0,2.9,1.5)
 box(g,walnut,0,.19,0,1.94,.3,.69);box(g,'#b5825c',0,.405,0,2,.17,.78)
 }
 let h=k<3?2:k==4?1.6:k==3?1.17:.5
 let w=k==4?.8:2
 hit.push({i,k,x,z,w:r%2?.4:w/2,d:r%2?w/2:.4,h})
 if(edit&&i===sel){
 box(g,new T.MeshBasicMaterial({color:0xffba46,transparent:true,opacity:.45}),0,.029,0,w+.22,.036,1.04)
 }
 })
 batch(decor)
 if(!free(player.x,player.z)){player.x=0;player.z=4}
 goal=[]
 for(let w of walkers.values())w.routeKey=''
}
function free(x,z){
 if(Math.abs(x)>5.04||z>4.58||z< -4.48)return false
 if(z< -2.79&&(Math.abs(x)<1.88&&z> -4.21||x>1.6||x< -1.6))return false
 return !hit.some(a=>Math.abs(x-a.x)<a.w+.24&&Math.abs(z-a.z)<a.d+.24)
}
const point=(x,z)=>new V(x,0,z)
function route(x,z,X,Z){
 let start=[Math.round(x*4),Math.round(z*4)],nodes=[[...start,null]],seen=new Set([start.join()]),best=0,dist=Infinity
 for(let i=0;i<nodes.length;i++){
 let [a,b]=nodes[i],d=(a/4-X)**2+(b/4-Z)**2
 if(d<dist){dist=d;best=i}
 if(d<.021)break
 for(let [m,n] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
 let u=a+m,v=b+n,k=u+','+v
 if(seen.has(k)||!free(u/4,v/4)||!free((a+m*.5)/4,(b+n*.5)/4))continue
 seen.add(k);nodes.push([u,v,i])
 }
 }
 let out=[]
 while(best){let [a,b,i]=nodes[best];out.push(point(a/4,b/4));best=i}
 return out.reverse()
}
function walk(pos,path,speed){
 let moved=0
 while(path.length&&speed>0){
 let q=path[0],r=Math.hypot(q.x-pos.x,q.z-pos.z),len=Math.min(r,speed)
 if(r>.0001){pos.x+=(q.x-pos.x)*len/r;pos.z+=(q.z-pos.z)*len/r}
 moved+=len;speed-=len
 if(r<=len+.001)path.shift();else break
 }
 return moved
}
function avatar(w,dist,dt,angle){
 if(dist>.0001)w.step+=dist*5.5
 let a=dist>.0001?sin(w.step)*.44:0
 w.legs.forEach((m,i)=>{m.rotation.x=T.MathUtils.lerp(m.rotation.x,i?a:-a,Math.min(1,dt*19));w.arms[i].rotation.x=-m.rotation.x*.82})
 w.torso.position.y=dist?Math.abs(a)*.048:0
 const y=w.root.rotation.y;w.root.rotation.y+=Math.atan2(sin(angle-y),cos(angle-y))*Math.min(1,dt*12)
}
function shoppingSpot(i,id){
 let options=hit.filter(h=>h.k==i),a=options[Math.floor(id/3)%options.length]
 if(!a)return [0,1,0]
 let dx=a.w<.5?.75:0,dz=dx?0:.75
 let sign=free(a.x+dx,a.z+dz)?1:-1
 return [a.x+dx*sign,a.z+dz*sign,Math.atan2(-dx*sign,-dz*sign)]
}
function animatePeople(dt){
 if(!data)return
 let s=data.shop,g=data.guest,now=data.now+(performance.now()-stamp)/1000
 fitting.forEach(m=>m.visible=false)
 for(let id=0;id<12;id++){
 let age=now-s.arrivals[id],depart=s.depart.find(a=>a[0]==id),out=depart&&now-depart[1]
 let w=walkers.get(id),i=(id+s.day-1)%3
 if(age<0||id<g.n&&(!depart||out>9)){
 if(w){scene.remove(w.root);walkers.delete(id)}
 continue
 }
 let [X,Z,angle]=shoppingSpot(i,id),q=id-g.n
 let phase='挑选'
 if(depart){X=-.67;Z=4.48;angle=0;phase='离店'}
 else if(age>=18){
 X=q<7?-.32:.54;Z=-2.45+(q<7?q:12-q)*.82;angle=pi;phase='排队'
 }else if(age>9){
 X=3.05+id%2*1.45;Z=-2.59;angle=pi;phase='试穿'
 }
 if(!w){
 w=person(id);walkers.set(id,w)
 w.root.position.set(age>=6?X:.34,0,age>=6?Z:4.48)
 w.root.rotation.y=angle
 }
 let p=w.root.position,key=[X,Z,phase].join()
 if(w.routeKey!==key){
 w.routeKey=key;w.path=route(p.x,p.z,X,Z)
 if(age<6&&phase=='挑选')walk(p,w.path,age*1.29)
 }
 const x=p.x,z=p.z
 let distance=walk(p,w.path,dt*(phase=='离店'?1.72:1.41))
 if(distance)angle=Math.atan2(p.x-x,p.z-z)
 w.root.visible=!(phase=='试穿'&&!w.path.length&&age>14||depart&&!w.path.length||(!edit&&!overview&&Math.hypot(player.x-p.x,player.z-p.z)<.5))
 if(phase=='试穿'&&age>14&&!w.path.length)fitting[id%2].visible=true
 if(age>17)w.body.material=mat(palettes[i][id%6])
 w.bag.visible=!!depart?.[2]
 avatar(w,distance,dt,angle)
 if(phase=='挑选'&&!distance){w.arms[0].rotation.x=-1.12+sin(now*2)*.12;w.head.rotation.x=.14}
 }
 for(let [role,w] of peers)if(!data.peers.some(p=>p.role===role)){scene.remove(w.root);peers.delete(role)}
 for(let {role,pos:[x,z,a]} of data.peers){
 if(!peers.has(role)){
 let w=person(3,role);peers.set(role,w);w.root.position.set(x,0,z)
 }
 let w=peers.get(role),p=w.root.position,prev=p.clone()
 p.lerp(point(x,z),1-Math.exp(-dt*8));avatar(w,p.distanceTo(prev),dt,pi-a)
 w.root.visible=overview||edit||Math.hypot(player.x-x,player.z-z)>.5
 }
}
function resize(){
 const W=innerWidth,H=innerHeight
 R.setPixelRatio(Math.min(devicePixelRatio,1.45,Math.sqrt(2150000/W/H)));R.setSize(W,H,false)
 camera.aspect=W/H;camera.fov=H>W?86:72;camera.updateProjectionMatrix()
}
resize();addEventListener('resize',resize)
function cast(e){
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
 let v=new V()
 return ray.ray.intersectPlane(new T.Plane(new V(0,1,0),0),v)
}
function hitItem(){
 let best=Infinity,choice=-1
 for(let a of hit){
 let b=new T.Box3(new V(a.x-a.w,0,a.z-a.d),new V(a.x+a.w,a.h,a.z+a.d))
 let v=ray.ray.intersectBox(b,new V())
 if(v&&v.distanceTo(camera.position)<best){choice=a.i;best=v.distanceTo(camera.position)}
 }
 return choice
}
function updateEdit(){
 rebuild(draft,theme)
 document.querySelector('#choice').textContent=sel<0?'选择家具':['短衫架','半裙架','旗袍架','陈列台','绿植','长凳'][draft[sel][0]]
}
function moveItem(v){
 if(!v||sel<0)return
 draft[sel][1]=Math.round(clamp(v.x,-5,5)*2)/2;draft[sel][2]=Math.round(clamp(v.z,-3,4.5)*2)/2
 updateEdit()
}
canvas.onpointerdown=e=>{
 if(!data||pointer)return
 canvas.setPointerCapture(e.pointerId)
 let v=cast(e),i=hitItem()
 pointer={x:e.clientX,y:e.clientY,id:e.pointerId,drag:false,i}
 if(edit&&i>=0){sel=i;updateEdit()}
}
canvas.onpointermove=e=>{
 if(!pointer||pointer.id!==e.pointerId)return
 let dx=e.clientX-pointer.x,dy=e.clientY-pointer.y
 if(!pointer.drag&&Math.hypot(dx,dy)<4)return
 pointer.drag=true;pointer.x=e.clientX;pointer.y=e.clientY
 if(edit){if(pointer.i>=0)moveItem(cast(e));return}
 if(!overview){yaw+=dx*.005;pitch=clamp(pitch-dy*.004,-1.34,1.18)}
}
canvas.onpointercancel=()=>pointer=null
canvas.onpointerup=e=>{
 if(!pointer||pointer.id!==e.pointerId)return
 let {drag,i}=pointer;pointer=null
 if(drag)return
 let v=cast(e)
 if(edit){if(i<0)moveItem(v);return}
 if(i>=0&&hit[i].k<3){window.station('补货',hit[i].k);return}
 let back=ray.ray.intersectPlane(new T.Plane(new V(0,0,1),3),new V())
 if(back&&back.y>=0&&back.y<1.8){
 if(Math.abs(back.x)<1.7)return window.station('收银')
 if(back.x< -2.45&&back.x> -5.25)return window.station('裁剪')
 }
 if(v)goal=route(player.x,player.z,v.x,v.z)
}
addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]'))return
 if(e.code=='KeyR'&&edit&&!e.repeat)actions.rotate()
 if(e.code=='KeyE'&&!edit&&!e.repeat)window.station('收银')
 keys.add(e.code)
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>{keys.clear();pointer=null;stick.x=stick.z=0})
let pad=document.querySelector('#pad')
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);pad.onpointermove(e)}
pad.onpointermove=e=>{
 if(!pad.hasPointerCapture(e.pointerId))return
 let r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2,l=Math.max(29,Math.hypot(x,z))
 stick.x=x/l;stick.z=z/l
 pad.firstChild.style.transform='translate('+stick.x*27+'px,'+stick.z*27+'px)'
}
pad.onpointerup=pad.onpointercancel=()=>{stick.x=stick.z=0;pad.firstChild.style.transform=''}
let last=performance.now()
const localAvatar=person(4,true)
let marker=localAvatar.root;cyl(marker,'#e9b455',0,.01,0,.33,.018)
function render(t){
 let dt=clamp((t-last)/1000,0,.1);last=t
 let bird=overview||edit
 if(!edit&&!document.querySelector('dialog[open]')){
 let k=a=>+keys.has(a)
 let x=stick.x+k('KeyD')-k('KeyA'),z=stick.z+k('KeyS')-k('KeyW')
 if(!bird){yaw+=(k('ArrowRight')-k('ArrowLeft'))*dt*1.8;pitch=clamp(pitch+(k('ArrowUp')-k('ArrowDown'))*dt,-1.3,1.15)}
 if(x||z){
 goal=[]
 let a=bird?0:yaw,l=dt*3.15/Math.max(1,Math.hypot(x,z)),dx=(x*cos(a)-z*sin(a))*l,dz=(x*sin(a)+z*cos(a))*l
 if(free(player.x+dx,player.z))player.x+=dx
 if(free(player.x,player.z+dz))player.z+=dz
 }else walk(player,goal,dt*3)
 }
 ceiling.visible=!bird;marker.visible=bird&&!edit
 let mx=player.x-marker.position.x,mz=player.z-marker.position.z
 marker.position.set(player.x,0,player.z)
 if(marker.visible)avatar(localAvatar,Math.hypot(mx,mz),dt,mx||mz?Math.atan2(mx,mz):marker.rotation.y)
 if(bird){
 let h=Math.max(6.55,6.45/camera.aspect)/Math.tan(camera.fov*pi/360)
 camera.position.set(0,h+.85,.72);camera.lookAt(0,0,0)
 }else{
 camera.position.copy(player);camera.rotation.set(pitch,-yaw,0,'YXZ')
 }
 animatePeople(dt)
 R.render(scene,camera)
 requestAnimationFrame(render)
}
requestAnimationFrame(render)
function exitEdit(){
 edit=false;sel=-1;document.body.classList.remove('editing')
 rebuild(data.shop.layout,data.shop.theme)
}
const actions={
 update(d){
 if(data&&(data.room!=d.room||data.shop.day!=d.shop.day)){
 for(let w of [...walkers.values(),...peers.values()])scene.remove(w.root)
 walkers.clear();peers.clear();edit=false;sel=-1;document.body.classList.remove('editing')
 player.set(0,1.61,4.27);yaw=0;pitch=-.095;goal=[]
 }
 data=d;stamp=performance.now()
 if(!edit)rebuild(d.shop.layout,d.shop.theme)
 },
 view(){overview=!overview;return overview},
 pose(){return [player.x,player.z,yaw%(2*pi)].map(n=>n.toFixed(3))},
 edit(){edit=true;draft=structuredClone(data.shop.layout);theme=data.shop.theme;actions.rev=data.shop.revision;goal=[];document.body.classList.add('editing');updateEdit()},
 rotate(){if(sel>=0){draft[sel][3]=(draft[sel][3]+1)%4;updateEdit()}},
 add(k){if(draft.length>=14)return false;sel=draft.push([k,-2,3,0])-1;updateEdit();return true},
 remove(){if(sel>=0){draft.splice(sel,1);sel=-1;updateEdit()}},
 theme(){theme=(theme+1)%3;updateEdit()},
 revert:exitEdit,
 payload(){return {action:'layout',items:draft,theme,revision:actions.rev}},
 debug(){return {yaw,player:player.toArray(),edit,sel,walkers:walkers.size,peers:peers.size,calls:R.info.render.calls}}
}
window.floor3d=actions
window.dispatchEvent(new Event('floorready'))
