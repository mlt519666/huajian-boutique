import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'

export function buildResume(out){
 const dir=out+'/parts'
 mkdirSync(dir,{recursive:true})
 function parts(text){
  const zipped=gzipSync(text,{level:9}),ids=[]
  for(let i=0;i<zipped.length;i+=24576){
   const part=zipped.subarray(i,i+24576)
   const id=createHash('sha256').update(part).digest('hex')
   writeFileSync(dir+'/'+id+'.bin',part)
   ids.push(id)
  }
  return ids
 }
 const read=p=>readFileSync(p,'utf8')
 const css=parts(read('public/style.css'))
 const client=parts(read(out+'/client.js'))
 const scene=parts(read(out+'/shop.js').replaceAll('import.meta.url','location.origin+"/"'))
 const html=read('public/index.html').replace(/<link rel="stylesheet" href="style\.css[^"]*">/,'<style>body{margin:0;background:#163f36}#load{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;color:#fff5da;text-align:center;background:#163f36;font:16px/2 system-ui}#load progress{width:min(75vw,320px);accent-color:#eab864}#load button{padding:12px 20px;border-radius:12px;border:0;background:#ffe4ae;color:#214a3b}</style>').replace(/<script src="(?:vendor\/first-floor\.js[^"]*"><\/script><script src=")?catalog\.js[^"]*">.*$/s,()=>'<script type="module">('+boot.toString()+')('+JSON.stringify([css,client,scene])+')</script></html>')
 writeFileSync(out+'/go.html',html)
 console.log('Mobile boot',Buffer.byteLength(html),'bytes',css.length+client.length+scene.length,'parts')
}

async function boot(groups){
 if(!window.DecompressionStream||!crypto.subtle||!AbortSignal.timeout){
  location.replace('/mobile'+location.search+location.hash);return
 }
 const el=document.getElementById('load')
 el.style.pointerEvents='auto'
 el.innerHTML='<div><h2>人靠衣装</h2><progress></progress><p></p><button hidden>继续下载</button></div>'
 const status=el.querySelector('p'),bar=el.querySelector('progress'),button=el.querySelector('button')
 const chunks=new Map(),ids=groups.flat()
 let cache
 try{cache=await caches.open('store-resume-v1')}catch{}
 bar.max=ids.length
 function progress(){
  bar.value=chunks.size
  status.textContent='正在准备店铺　'+chunks.size+' / '+ids.length
 }
 async function get(id,round){
  const url='/parts/'+id+'.bin'
  const saved=round===0&&await cache?.match(url).catch(()=>null)
  const res=saved||await fetch(url,{signal:AbortSignal.timeout(11000),cache:round?'reload':'default'})
  if(!res.ok)throw Error('network')
  const data=await res.arrayBuffer()
  const sum=await crypto.subtle.digest('SHA-256',data)
  if(Array.from(new Uint8Array(sum),v=>v.toString(16).padStart(2,'0')).join('')!==id){
   await cache?.delete(url);throw Error('incomplete')
  }
  chunks.set(id,data);progress()
  if(!saved)await cache?.put(url,new Response(data)).catch(()=>{})
 }
 async function load(){
  button.hidden=true;progress()
  for(let round=0;round<3&&chunks.size<ids.length;round++){
   const todo=ids.filter(id=>!chunks.has(id))
   async function worker(){while(todo.length)try{await get(todo.shift(),round)}catch{}}
   await Promise.all(Array.from({length:4},worker))
  }
  if(chunks.size<ids.length){
   status.textContent='已保留 '+chunks.size+' / '+ids.length+' 份资源，网络恢复后可继续。'
   button.hidden=false;return
  }
  button.onclick=()=>location.reload();button.textContent='重新连接'
  status.textContent='正在准备游戏…'
  let slow
  let ready
  const connected=new Promise(resolve=>{ready=resolve})
  window.gameStartup={ready,async read(path,label,headers={}){
   this.started=true
   let attempt=0
   for(;;){
    status.textContent=label+(attempt?' · 重试 '+attempt:'…')
    try{
     const r=await fetch(path,{credentials:'same-origin',headers,cache:'no-store',signal:AbortSignal.timeout(12500)})
     if(r.ok||r.status===401){
      const data=await r.clone().json()
      if(!data.error||r.status===401)return r
     }
    }catch{}
    if(++attempt%3===0){
     status.textContent=label+'未成功，已保留游戏资源。'
     button.textContent='重新连接';button.hidden=false
     await new Promise(resolve=>{button.onclick=resolve})
     button.hidden=true;button.onclick=()=>location.reload()
    }
    await new Promise(resolve=>setTimeout(resolve,700))
   }
  }}
  try{
   const [css,client,scene]=await Promise.all(groups.map(async list=>{
    const data=new Blob(list.map(id=>chunks.get(id)))
    return new Response(data.stream().pipeThrough(new DecompressionStream('gzip'))).text()
   }))
   const style=document.createElement('style');style.textContent=css;document.head.append(style)
   const script=document.createElement('script');script.textContent=client;document.body.append(script)
   if(!window.gameStartup.started)throw Error('init')
   await connected
   status.textContent='正在启动 3D 店铺…'
   slow=setTimeout(()=>{status.textContent='场景加载较慢，可继续等待或重连。';button.hidden=false},18000)
   const url=URL.createObjectURL(new Blob([scene],{type:'text/javascript'}))
   try{await import(url)}finally{URL.revokeObjectURL(url)}
  }catch{
   clearTimeout(slow);status.textContent='无法启动场景，请使用支持 WebGL 2 的系统浏览器。';button.hidden=false
  }
 }
 button.onclick=load
 await load()
}
