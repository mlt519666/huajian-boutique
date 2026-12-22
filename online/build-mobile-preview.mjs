import {readFileSync,writeFileSync,mkdirSync,cpSync} from 'node:fs'
import {createRequire} from 'node:module'
import {gzipSync} from 'node:zlib'
const {buildSync,transformSync}=createRequire(import.meta.url)('esbuild')
const src='.local/fleur-private11/dist/',out='.local/mobile46/'
mkdirSync(out,{recursive:true})
const read=f=>readFileSync(src+f,'utf8')
for(const name of ['lessons','models','manual.html','field.js','THREE-LICENSE.txt'])cpSync(src+name,out+name,{recursive:true})
const code=['catalog.js','display.js','audio.js','field.js','app.js','tasks.js'].map(f=>read(f)).join('\n;\n')
 .replace("if(a==='account'||a==='guide')","if(a==='联机'||a==='account')return toast('单人试玩 · 仅保存到本机浏览器');if(a==='account'||a==='guide')")
 .replaceAll('crypto.randomUUID()',"(crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join(''))")
 .replace('离线单人版 · 进度仅保存在本机','单人试玩 · 进度保存在当前浏览器')
 .replace(/^setTimeout\(.*未能启动 3D 场景.*$/m,'')
const script=transformSync(code,{minifyWhitespace:true,minifySyntax:true,charset:'utf8',target:'es2020'}).code
writeFileSync(out+'store.js',script)
buildSync({entryPoints:[src+'scene.js'],bundle:true,minify:true,format:'esm',outfile:out+'shop.js',target:'es2020',charset:'utf8',legalComments:'inline'})
const html=read('index.html').replace('V2.0','手机试玩').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>').replace(/<script src="catalog.js">.*<\/html>/s,`<script>
const splash=document.getElementById('load')
function failBoot(message){
 if(splash.style.display==='none')return
 splash.style.cssText='pointer-events:auto;z-index:999;color:white;display:grid;text-align:center'
 splash.innerHTML='<div>人靠衣装 · 手机试玩<p>'+message+'</p><button onclick="location.reload()">重新加载</button> <a style="color:white" href="/manual.html">查看玩法</a></div>'
}
setTimeout(()=>failBoot('加载较慢，可以继续等待或刷新。'),18000)
</script>
<script src="store.js" onerror="failBoot('游戏脚本未下载完成，请重试。')"></script>
<script type="module">import('./shop.js').catch(()=>failBoot('请在支持 WebGL 2 的系统浏览器中打开。'))</script></html>`)
writeFileSync(out+'index.html',html)
for(const f of ['index.html','store.js','shop.js'])console.log(f,gzipSync(readFileSync(out+f)).length)
