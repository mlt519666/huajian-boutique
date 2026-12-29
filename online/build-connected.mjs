import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createRequire} from 'node:module'
const {buildSync,transformSync}=createRequire(import.meta.url)('esbuild')
export function buildConnected(out){
 mkdirSync(out,{recursive:true})
 const read=f=>readFileSync('public/'+f,'utf8')
 const scripts=['vendor/first-floor.js','catalog.js','display.js','audio.js','field.js','app.js','tasks.js']
 let code=scripts.map(read).join('\n;\n')
 code=code.replace(/^setTimeout\(.*未能启动 3D 场景.*$/m,'')
 writeFileSync(out+'/client.js',transformSync(code,{minifyWhitespace:true,minifySyntax:true,target:'es2020',charset:'utf8'}).code)
 buildSync({entryPoints:['public/scene.js'],bundle:true,minify:true,format:'esm',outfile:out+'/shop.js',target:'es2020',charset:'utf8',legalComments:'inline'})
 const html=read('index.html').replace(/<link rel="stylesheet" href="style\.css[^"]*">/,()=>'<style>'+read('style.css')+'</style>').replace(/<script src="(?:vendor\/first-floor\.js[^"]*"><\/script><script src=")?catalog\.js[^"]*">.*<\/html>/s,`<script>
 const intro=document.getElementById('load')
 function retryStore(message){
  if(intro.style.display==='none')return
  intro.style.cssText='display:grid;text-align:center;z-index:999;pointer-events:auto;color:white'
  intro.innerHTML='<div>人靠衣装 · 云端联机<p>'+message+'</p><button onclick="location.reload()">重新加载</button> <a href="/manual.html" style="color:white">玩法图解</a></div>'
 }
 setTimeout(()=>retryStore('连接较慢，可以继续等候或重试。'),18000)
 </script><script src="/client.js" onerror="retryStore('游戏资源加载失败，请重试。')"></script>
 <script type="module">import('/shop.js').catch(()=>retryStore('请检查网络，使用支持 WebGL 2 的浏览器。'))</script></html>`)
 writeFileSync(out+'/mobile.html',html)
}
