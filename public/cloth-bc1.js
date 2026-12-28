import * as T from './three.module.min.js'

// Opaque, power-of-two weave tiles only. Preserve the CanvasTexture UV orientation.
// Choose endpoints along the light/dark thread axis, then the nearest palette entry.
function encode(pixels,n){
 const blocks=Math.ceil(n/4)
 const out=new Uint8Array(blocks*blocks*8),view=new DataView(out.buffer)
 const rgb=new Int32Array(12),offsets=new Uint32Array(16)
 let at=0
 for(let y=0;y<n;y+=4)for(let x=0;x<n;x+=4){
  let dark=1024,light=-1,lo=0,hi=0
  for(let i=0;i<16;i++){
   const row=n-1-Math.min(n-1,y+(i>>2)),col=Math.min(n-1,x+(i&3))
   const k=offsets[i]=(row*n+col)*4
   if(pixels[k+3]!==255)return null
   const l=pixels[k]+pixels[k+1]*2+pixels[k+2]
   if(l<dark){dark=l;lo=k}
   if(l>light){light=l;hi=k}
  }
  let a=rgb565(pixels,hi),b=rgb565(pixels,lo)
  if(a<b){const swap=a;a=b;b=swap}
  for(let j=0;j<2;j++){
   const v=j?b:a
   rgb[j*3]=Math.round((v>>11)*255/31)
   rgb[j*3+1]=Math.round(((v>>5)&63)*255/63)
   rgb[j*3+2]=Math.round((v&31)*255/31)
  }
  for(let j=0;j<3;j++){
   rgb[6+j]=(2*rgb[j]+rgb[3+j])/3
   rgb[9+j]=(rgb[j]+2*rgb[3+j])/3
  }
  let codes=0
  if(a!==b)for(let i=0;i<16;i++){
   let best=Infinity,which=0
   const k=offsets[i]
   for(let j=0;j<4;j++){
    const r=pixels[k]-rgb[3*j],g=pixels[k+1]-rgb[3*j+1],b=pixels[k+2]-rgb[3*j+2]
    const e=r*r+g*g+b*b
    if(e<best){best=e;which=j}
   }
   codes|=which<<(2*i)
  }
  view.setUint16(at,a,true);view.setUint16(at+2,b,true);view.setUint32(at+4,codes,true)
  at+=8
 }
 return out
}
function rgb565(p,k){
 return Math.round(p[k]*31/255)<<11|Math.round(p[k+1]*63/255)<<5|Math.round(p[k+2]*31/255)
}
export function compressWeave(source){
 const width=source.width
 if(width!==source.height||width!==128)return null
 const levels=[],scratch=document.createElement('canvas')
 scratch.width=scratch.height=width
 const ctx=scratch.getContext('2d',{willReadFrequently:true})
 if(!ctx)return null
 for(let n=width;n;n>>=1){
  ctx.drawImage(source,0,0,n,n)
  const data=encode(ctx.getImageData(0,0,n,n).data,n)
  if(!data)return null
  levels.push({width:n,height:n,data})
 }
 const t=new T.CompressedTexture(levels,width,width,T.RGB_S3TC_DXT1_Format)
 t.colorSpace=T.SRGBColorSpace
 t.minFilter=T.LinearMipmapLinearFilter
 t.needsUpdate=true
 return t
}
