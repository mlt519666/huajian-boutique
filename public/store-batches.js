import {mergeGeometries} from './vendor/BufferGeometryUtils.js'
import * as T from './three.module.min.js'

// A transient colour/shadow pass. Do not replace nodes in the interactive scene.
export function storeBatches(renderer,scene,tintFor,groundMaterials){
 const multi=renderer.extensions.has('WEBGL_multi_draw')
 const fixed=new Map()
 const cache=new Map(),active=[],hidden=[],layer=new T.Group()
 const matrix=new T.Matrix4(),color=new T.Color(),white=new T.Color(0xffffff)
 const frustum=new T.Frustum(),vp=new T.Matrix4()
 let frame=0
 function collect(m){
  if(!m.isMesh||m.isSkinnedMesh||m.isBatchedMesh||m.morphTargetInfluences||m.morphTexture||
     m.layers.mask!==1||m.customDepthMaterial||m.customDistanceMaterial||m.count===0)return
  const mat=m.material,g=m.geometry
  if(Array.isArray(mat)||!mat.visible||mat.transmission||mat.transparent&&!groundMaterials.has(mat)||
     g.drawRange.start||g.drawRange.count!==Infinity||g.isInstancedBufferGeometry||
     m.renderOrder&&!groundMaterials.has(mat))return
  // Outside-camera objects stay on their original layers for shadow maps.
  if(m.frustumCulled&&!frustum.intersectsObject(m))return
  if(m.matrixWorld.determinant()<=0)return
  const material=tintFor(mat)
  const a=g.attributes
  const compatible=!!g.index&&a.position&&a.normal&&a.uv&&
    !a.color&&!a.uv1&&!a.tangent&&Object.keys(a).length===3&&
    a.position.array instanceof Float32Array&&a.normal.array instanceof Float32Array&&a.uv.array instanceof Float32Array
  const shared=multi&&compatible
  const key=material.id+'/'+Number(m.castShadow)+Number(m.receiveShadow)+'/'+(shared?'multi':g.id)
  let b=cache.get(key)
  if(!b){
   b={material,shared,compatible,parts:[],ids:new Map(),mesh:null,frame:0,capacity:0}
   cache.set(key,b)
  }
  if(b.frame!==frame){
   b.frame=frame;b.count=0;active.push(b)
  }
  b.parts.push(m)
  b.count+=m.isInstancedMesh?m.count:1
 }
 function allocate(b){
  const first=b.parts[0],ids=b.ids
  b.mesh?.dispose()
  // Retain recently seen geometry across small camera movements, but bound
  // stale geometry after a store rebuild or a long change in viewpoint.
  if(ids.size>2*b.parts.length||frame-b.built>120)ids.clear()
  b.built=frame
  b.capacity=Math.max(4,2**Math.ceil(Math.log2(b.count)))
  if(b.shared){
   let vertices=0,indices=0
   for(const {geometry:g} of b.parts)ids.set(g,0)
   for(const g of ids.keys()){vertices+=g.attributes.position.count;indices+=g.index.count}
   const batch=new T.BatchedMesh(b.capacity,vertices,indices,b.material)
   b.mesh=batch
   for(const g of ids.keys())ids.set(g,batch.addGeometry(g))
   for(let i=0;i<b.capacity;i++)batch.addInstance(0)
   batch.sortObjects=false
  }else{
   b.mesh=new T.InstancedMesh(first.geometry,b.material,b.capacity)
   b.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }
  b.mesh.frustumCulled=false
  b.mesh.castShadow=first.castShadow
  b.mesh.receiveShadow=first.receiveShadow
  b.mesh.renderOrder=first.renderOrder
 }
 // Without multi-draw, combine only stationary, single-use geometry.
 // A change of visibility or transform immediately returns to the originals.
 function stationary(m){
  const key=m.material.id+'/'+Number(m.castShadow)+Number(m.receiveShadow)
  let group=fixed.get(key)
  if(!group){
   group={parts:[],saved:[],mesh:null,frame:0}
   fixed.set(key,group)
  }
  group.frame=frame
  group.parts.push(m)
 }
 function mergeStationary(group){
  const {parts,saved}=group
  if(parts.length<2)return
  if(parts.length!==saved.length||parts.some((m,i)=>m.geometry!==saved[i].geometry||!m.matrixWorld.equals(saved[i].world))){
   group.mesh?.geometry.dispose()
   group.mesh=null
   saved.length=0
   for(const m of parts)saved.push({geometry:m.geometry,world:m.matrixWorld.clone()})
   return
  }
  if(!group.mesh){
   const first=parts[0]
   const geometry=mergeGeometries(saved.map(s=>s.geometry.clone().applyMatrix4(s.world)))
   if(!geometry)return
   group.mesh=new T.Mesh(geometry,first.material)
   group.mesh.castShadow=first.castShadow
   group.mesh.receiveShadow=first.receiveShadow
  }
  layer.add(group.mesh)
  for(const m of parts){hidden.push(m);m.layers.mask=0}
 }
 function submit(b){
  if(b.parts.length<2){
   const m=b.parts[0]
   if(!multi&&b.compatible&&!m.isInstancedMesh&&!m.material.transparent&&
      m.geometry.attributes.position.count<=4096)stationary(m)
   return
  }
  if(!b.mesh||b.count>b.capacity||b.shared&&b.parts.some(m=>!b.ids.has(m.geometry)))allocate(b)
  const mesh=b.mesh
  let n=0
  for(const m of b.parts){
   const id=b.ids.get(m.geometry)
   const tint=b.material===m.material?white:m.material.color
   for(let i=0,end=m.isInstancedMesh?m.count:1;i<end;i++){
    if(m.isInstancedMesh){m.getMatrixAt(i,matrix);matrix.premultiply(m.matrixWorld)}
    else matrix.copy(m.matrixWorld)
    if(b.shared){
     mesh.setVisibleAt(n,true)
     mesh.setGeometryIdAt(n,id)
    }
    mesh.setMatrixAt(n,matrix)
    if(m.instanceColor){m.getColorAt(i,color);mesh.setColorAt(n,color.multiply(tint))}
    else mesh.setColorAt(n,tint)
    n++
   }
   hidden.push(m);m.layers.mask=0
  }
  if(b.shared){
   for(;n<b.capacity;n++)mesh.setVisibleAt(n,false)
  }else{
   mesh.count=n
   mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
  layer.add(mesh)
 }
 function draw(view){
  frame++
  scene.updateMatrixWorld()
  view.updateWorldMatrix(true,false)
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse))
  const auto=scene.matrixWorldAutoUpdate
  try{
   scene.traverseVisible(collect)
   for(const b of active)submit(b)
   for(const group of fixed.values())if(group.frame===frame)mergeStationary(group)
   scene.add(layer)
   layer.updateMatrixWorld(true)
   scene.matrixWorldAutoUpdate=false
   renderer.render(scene,view)
  }finally{
   scene.matrixWorldAutoUpdate=auto
   scene.remove(layer);layer.clear()
   for(const m of hidden)m.layers.mask=1
   for(const b of active)b.parts.length=0
   active.length=hidden.length=0
   for(const [key,group] of fixed){
    group.parts.length=0
    if(frame-group.frame>=60){group.mesh?.geometry.dispose();fixed.delete(key)}
   }
   if(frame%60===0)for(const [key,b] of cache)if(frame-b.frame>=60){
    b.mesh?.dispose();cache.delete(key)
   }
  }
 }
 draw.reset=(dispose=true)=>{
  if(dispose)for(const b of cache.values()){try{b.mesh?.dispose()}catch{}}
  cache.clear()
  if(dispose)for(const group of fixed.values()){try{group.mesh?.geometry?.dispose()}catch{}}
  fixed.clear()
 }
 return draw
}
