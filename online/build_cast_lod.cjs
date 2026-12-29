// Run from the project root with meshoptimizer@0.24.0 installed for the build only.
const fs = require('node:fs')
const simplify = process.argv[2] ? require(require('node:path').resolve(process.argv[2])) : require('meshoptimizer').MeshoptSimplifier
const dir = 'public/assets/characters/opt/'
const files = new Set([...fs.readFileSync('public/scene.js','utf8').matchAll(/'(\w+_lod1\.glb)'/g)].map(m=>m[1]))
const chunks = []
async function build(){
 await simplify.ready
 for(const file of files){
  const b=fs.readFileSync(dir+file), end=20+b.readUInt32LE(12)
  const doc=JSON.parse(b.toString('utf8',20,end))
  function read(id,width){
   const a=doc.accessors[id], v=doc.bufferViews[a.bufferView]
   const Type=({5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType]
   if(!Type||a.sparse||v.byteStride&&v.byteStride!==width*Type.BYTES_PER_ELEMENT)throw Error(file)
   return new Type(b.buffer,b.byteOffset+end+8+(v.byteOffset||0)+(a.byteOffset||0),a.count*width)
  }
  let before=0,after=0
  for(const mesh of doc.meshes)for(const p of mesh.primitives){
   const idx=read(p.indices,1), pos=read(p.attributes.POSITION,3)
   before+=idx.length
   let out=idx
   if(idx.length>=2400&&!p.targets?.length&&pos.length/3<65535){
    const uv=read(p.attributes.TEXCOORD_0,2)
    const [result]=simplify.simplifyWithAttributes(Uint32Array.from(idx),pos,3,uv,2,[.1,.1],null,3*Math.floor(idx.length*.38/3),.006,['LockBorder'])
    if(result.length>0&&result.length<idx.length*.9){
     out=result
     let key=pos.length/3
     for(const i of idx)key=Math.imul(key^i,16777619)
     const header=new Uint32Array([key,idx.length,out.length])
     chunks.push(Buffer.from(header.buffer),Buffer.from(Uint16Array.from(out).buffer))
    }
   }
   after+=out.length
  }
  console.log(file,before/3,after/3)
 }
 fs.writeFileSync(dir+'cast_lod2.bin',Buffer.concat(chunks))
}
build().catch(err=>{console.error(err);process.exitCode=1})
