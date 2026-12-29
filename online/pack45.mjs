import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
const {buildSync}=createRequire(import.meta.url)('esbuild')
const offline=process.argv.includes('--offline')
const dir=offline?'.local/fleur-private11/dist/':'public/'
const read=f=>readFileSync(dir+f,'utf8')
const embed=(folder,type)=>Object.fromEntries(readdirSync(dir+folder).filter(x=>/\.(glb|webp)$/.test(x)).map(x=>[x,'data:'+type+';base64,'+readFileSync(dir+folder+'/'+x).toString('base64')]))
const inline=code=>code.replace(/<\/script/gi,'<\\/script')
const globals=offline?'window.packedModels='+JSON.stringify(embed('models','model/gltf-binary'))+';window.packedLessons='+JSON.stringify(embed('lessons','image/webp'))+';':''
const mod=buildSync({entryPoints:[dir+'scene.js'],bundle:true,minify:true,format:'esm',write:false,legalComments:'inline',plugins:[]}).outputFiles[0].text
let html=read('index.html').replace('V2.0',offline?'M4.5 本机单人版':'M4.5 直达版').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
html=html.replace(/<script src="(.*?)"><\/script>/g,(_,name)=>{
 let js=read(name)
 if(offline&&name==='app.js')js=js.replaceAll('crypto.randomUUID()',"(crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join(''))").replace("if(a==='account'||a==='guide')","if(a==='联机'||a==='account')return toast('离线单人版 · 进度仅保存在本机浏览器');if(a==='account'||a==='guide')")
 if(offline&&name==='field.js')js=js.replace("base+k+'.webp'","window.packedLessons[k+'.webp']").replace("game?'<a href=","game?'':false?'<a href=").replace("'<a href=\"/#\">进入游戏</a>'","''")
 return '<script>'+inline(js)+'</script>'
})
const backup=offline?'':'<script>setTimeout(()=>{const el=document.getElementById("load");if(el.style.display!=="none"){el.style.pointerEvents="auto";el.innerHTML=\'<a style="color:white" href="/">连接较慢，点此切换到常规入口</a>\'}},18000)</script>'
html=html.replace('<script type="module" src="scene.js"></script>',()=>backup+'<script type="module">'+inline(mod)+'</script>')
if(offline)html=html.replace('<script>',()=>'<script>'+globals+'</script><script>')
writeFileSync(offline?'../人靠衣装-M4.5-离线试玩.html':'.local/pages43/play.html',html)
