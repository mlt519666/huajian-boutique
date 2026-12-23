import {cpSync} from 'node:fs'
import {mkdirSync,copyFileSync,readFileSync,writeFileSync} from 'node:fs'
import {validateConfigs} from '../config/validate.mjs'
validateConfigs()
const root=new URL('../',import.meta.url)
const out=new URL('.local/m1/',root)
for(const dir of ['dist/public/models/','dist/online/','.openai/'])mkdirSync(new URL(dir,out),{recursive:true})
const write=(path,body)=>writeFileSync(new URL(path,out),body)
for(const path of ['THREE-LICENSE.txt','online/game.mjs','online/preview.mjs',...['field.js','catalog.js','display.js','app.js','tasks.js','style.css','scene.js','audio.js','samples.js','glb.js','workshop.js','three.module.min.js','three.core.min.js','models/char_woman.glb','models/char_man.glb','models/char_boy.glb','models/char_girl.glb','models/prop_facade.glb','models/prop_counter.glb','models/prop_chandelier.glb','models/prop_rack.glb','models/prop_jewelry_case.glb','models/prop_fitting_room.glb','models/prop_tailor_bench.glb','models/prop_kiosk.glb','models/prop_tea_bar.glb','models/prop_mannequin.glb','models/prop_island.glb','models/prop_mirror.glb','models/prop_streetlamp.glb','models/prop_bench.glb','models/prop_photo_wall.glb','models/prop_gacha.glb','models/prop_sofa.glb','models/prop_planter.glb'].map(f=>'public/'+f)])
 if(path.endsWith('.mjs'))write('dist/'+path.replace('.mjs','.js'),readFileSync(new URL(path,root),'utf8').replace('./game.mjs','./game.js').replace("import purchasing from '../config/suppliers.json' with {type:'json'}",()=> 'const purchasing='+readFileSync(new URL('config/suppliers.json',root),'utf8')).replace("import balanceCfg from '../config/balance.json' with {type:'json'}",()=> 'const balanceCfg='+readFileSync(new URL('config/balance.json',root),'utf8')).replace("import inviteCfg from '../config/online_invite.json' with {type:'json'}",()=> 'const inviteCfg='+readFileSync(new URL('config/online_invite.json',root),'utf8')).replace("import floorsCfg from '../config/floors_styles.json' with {type:'json'}",()=> 'const floorsCfg='+readFileSync(new URL('config/floors_styles.json',root),'utf8')).replace("import branchesCfg from '../config/branches.json' with {type:'json'}",()=> 'const branchesCfg='+readFileSync(new URL('config/branches.json',root),'utf8')))
 else copyFileSync(new URL(path,root),new URL('dist/'+path,out))
write('dist/manual.html',readFileSync(new URL('public/manual.html',root),'utf8').replace('src="field.js"','src="public/field.js"'))
write('dist/legal.html',readFileSync(new URL('public/legal.html',root),'utf8'))
write('dist/manifest.json',readFileSync(new URL('public/manifest.json',root),'utf8'))
write('dist/taptap-ad-config.js',`// TapTap 小游戏激励视频配置（按 TapTap H5 文档，H5 直连可留空 adUnitId；如后台分配了专用广告位 ID，填入下方即可生效）
window.TAPTAP_AD_CONFIG = {
  adUnitId: ''
};
`)
cpSync(new URL('public/lessons/',root),new URL('dist/lessons/',out),{recursive:true})
const html=readFileSync(new URL('public/index.html',root),'utf8')
write('dist/index.html',html.replace('<link rel="manifest" href="manifest.json">','<link rel="manifest" href="../manifest.json">').replace('<meta charset','<base href="./public/"><style>html.tap #head{padding-right:112px;padding-top:env(safe-area-inset-top)}html.tap #head .round{margin-right:104px}#head .headLeft>button:nth-child(n+4),[data-a="联机"],[data-a="showcaseConfirm"],[data-a="分店"],[data-a="floors"]:not(#flBtn),[data-a="fashion_show"]{display:none!important}#head #flBtn{pointer-events:none}</style><meta charset').replace('<script src="catalog.js">','<script>window.singlePreview=true;if(window.tap)document.documentElement.classList.add("tap")</script><script src="../taptap-ad-config.js"></script><script src="catalog.js">').replace('<script type="module" src="scene.js"></script>','<script type="module">import "../online/preview.js";import "./scene.js"</script>'))
write('.openai/hosting.json',JSON.stringify({project_id:'appgprj_6b26651106b48191be10546f9f291215'}))
import {readdirSync} from 'node:fs'
const assets={},bins={}
for(const name of readdirSync(new URL('dist/',out),{recursive:true})){
 const path=name.replaceAll('\\','/')
 if(path.startsWith('server/'))continue
 if(/\.(html|css|js|txt)$/.test(path))assets['/'+path]=readFileSync(new URL('dist/'+path,out),'utf8')
 else if(path.endsWith('.glb')||path.endsWith('.webp'))bins['/'+path]=readFileSync(new URL('dist/'+path,out)).toString('base64')
}
mkdirSync(new URL('dist/server/',out),{recursive:true})
write('dist/server/index.js',`const files=${JSON.stringify(assets)}
const bins=${JSON.stringify(bins)}
export default {fetch(req){
 const url=new URL(req.url),key=url.pathname==='/'?'/index.html':url.pathname
 if(Object.hasOwn(bins,key)){
  const raw=atob(bins[key]),bytes=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  return new Response(bytes,{headers:{'Content-Type':key.endsWith('.webp')?'image/webp':'model/gltf-binary','Cache-Control':'no-cache'}})
 }
 if(!Object.hasOwn(files,key))return new Response('Missing',{status:404})
 const type=key.endsWith('.js')?'text/javascript':key.endsWith('.css')?'text/css':key.endsWith('.html')?'text/html':'text/plain'
 return new Response(files[key],{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache'}})
}}`)
