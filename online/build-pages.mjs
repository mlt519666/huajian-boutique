import {readFileSync,writeFileSync,cpSync,mkdirSync} from 'node:fs'
import {createRequire} from 'node:module'
const {buildSync}=createRequire(import.meta.url)('esbuild')
const dir='.local/pages43'
mkdirSync(dir,{recursive:true})
cpSync('public',dir,{recursive:true,filter:path=>!path.endsWith('shop.png')})
buildSync({entryPoints:['public/scene.js'],bundle:true,minify:true,format:'esm',outfile:dir+'/store43.js',legalComments:'inline'})
const loader=`<script>
(()=>{
 const el=document.querySelector('#load')
 const recovery=msg=>{
  if(el.style.display==='none')return
  el.style.pointerEvents='auto'
  el.style.zIndex=999
  el.innerHTML='<div style="text-align:center;padding:22px;color:white">'+msg+'<p><button onclick="location.reload()">重新加载</button> <a href="/manual.html" style="color:white">先看图解</a></p></div>'
 }
 window.addEventListener('error',e=>{if(e.target instanceof HTMLScriptElement)recovery('游戏资源下载失败，请检查网络后重试。')},true)
 setTimeout(()=>recovery('加载时间较长，可以继续等待或重试。'),15000)
 window.startShop=async()=>{
  try{await import('./scene.js')}
  catch(err){
   if(err instanceof TypeError && /fetch|module|load/i.test(err.message)){
    el.textContent='正在重试下载 3D 场景…'
    try{await import('./store43.js');return}catch(second){console.warn(second)}
   }
   recovery('场景启动失败，请检查网络及浏览器 WebGL 2 支持。')
  }
 }
})()
</script>`
const html=readFileSync('public/index.html','utf8').replace('V2.0','M4.5').replace(/<script src="(?:vendor\/first-floor\.js[^"]*"><\/script><script src=")?catalog\.js[^"]*">/,m=>loader+m).replace(/<script>\s*\{\s*let booted=false[\s\S]*?<\/script><\/html>/,'<script type="module">startShop()</script></html>').replace(/<script type="module" src="scene\.js[^"]*"><\/script>/,'<script type="module">startShop()</script>')
writeFileSync(dir+'/index.html',html)
writeFileSync(dir+'/app.js',readFileSync('public/app.js','utf8').replace(/^setTimeout\(.*未能启动 3D 场景.*$/m,''))
writeFileSync(dir+'/_worker.js',`export default {
 async fetch(req,env){
  const {pathname}=new URL(req.url)
  if(pathname==='/api'||pathname.startsWith('/auth/')||pathname.startsWith('/demo/'))return env.GAME.fetch(req)
  return env.ASSETS.fetch(req)
 }
}`)

await import('./pack45.mjs')
import {buildConnected} from './build-connected.mjs'
buildConnected(dir)
import {buildResume} from './build-resume.mjs'
buildResume(dir)
