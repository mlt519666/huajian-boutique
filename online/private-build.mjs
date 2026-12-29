import {cpSync} from 'node:fs'
// Private, browser-only preview. No database, Worker, account, server secrets or backend source.
import {readFileSync,writeFileSync,copyFileSync,mkdirSync} from 'node:fs'
const dest=new URL('../.local/fleur-private11/dist/',import.meta.url)
mkdirSync(new URL('models/',dest),{recursive:true})
mkdirSync(new URL('vendor/',dest),{recursive:true})
const client=f=>new URL('../public/'+f,import.meta.url)
const file=(name,body)=>writeFileSync(new URL(name,dest),body)
for(const f of ['index.html','manual.html','vendor/first-floor.js','field.js','catalog.js','display.js','audio.js','scene.js','store-batches.js','cloth-bc1.js','vendor/BufferGeometryUtils.js','style.css','samples.js','glb.js','workshop.js','tasks.js','three.module.min.js','three.core.min.js','models/char_woman.glb','models/char_man.glb','models/char_boy.glb','models/char_girl.glb','models/prop_facade.glb','models/prop_counter.glb','models/prop_chandelier.glb','models/prop_rack.glb','models/prop_jewelry_case.glb','models/prop_fitting_room.glb','models/prop_tailor_bench.glb','models/prop_kiosk.glb','models/prop_tea_bar.glb','models/prop_mannequin.glb','models/prop_island.glb','models/prop_mirror.glb','models/prop_streetlamp.glb','models/prop_bench.glb','models/prop_photo_wall.glb','models/prop_gacha.glb','models/prop_sofa.glb','models/prop_planter.glb'])copyFileSync(client(f),new URL(f,dest))
copyFileSync(new URL('../THREE-LICENSE.txt',import.meta.url),new URL('THREE-LICENSE.txt',dest))
const rules=readFileSync(new URL('game.mjs',import.meta.url),'utf8').replace("import '../public/catalog.js'\n",'').replace("import '../public/display.js'\n",'').replace("import balanceCfg from '../config/balance.json' with {type:'json'}",()=>'const balanceCfg='+readFileSync(new URL('../config/balance.json',import.meta.url),'utf8')).replace("import inviteCfg from '../config/online_invite.json' with {type:'json'}",()=>'const inviteCfg='+readFileSync(new URL('../config/online_invite.json',import.meta.url),'utf8')).replace("import floorsCfg from '../config/floors_styles.json' with {type:'json'}",()=>'const floorsCfg='+readFileSync(new URL('../config/floors_styles.json',import.meta.url),'utf8')).replace("import branchesCfg from '../config/branches.json' with {type:'json'}",()=>'const branchesCfg='+readFileSync(new URL('../config/branches.json',import.meta.url),'utf8')).replace("import purchasing from '../config/suppliers.json' with {type:'json'}",()=>'const purchasing='+readFileSync(new URL('../config/suppliers.json',import.meta.url),'utf8')).replaceAll('export function ','function ')
const local=`const privateGame=(()=>{
${rules}
const key='fleur-save-live',live=new Map()
const actor=crypto.randomUUID()
return async (url,options)=>{
const update=()=>{
 const saved=localStorage.getItem(key)||localStorage.getItem('fleur-save-11')||localStorage.getItem('fleur-save-10')||'{"users":{},"jobs":[]}'
 const world=JSON.parse(saved)
 const u='owner'
 try{
 const p=options.body?JSON.parse(options.body):null
 const result=play(world,u,p,Date.now()/1000,live,null)
 const next=JSON.stringify(world)
 if(next!==localStorage.getItem(key))localStorage.setItem(key,next)
 return Response.json(result)
 }catch(e){return Response.json({error:e.message})}
}
return navigator.locks? navigator.locks.request(key,update):update()
}
})()
`
let app=readFileSync(client('app.js'),'utf8').replace("const online=!window.singlePreview&&location.protocol==='https:'","const online=false").replace("await (window.singlePreview?window.previewRequest:fetch)(url,","await privateGame(url,")
app=app.replace("title='春日街 · 互助大厅'","title='私人试玩 · 单人经营';workPanel(title,'<p>本页的进度只存在当前浏览器。真人联机请使用本地服务版，连接同一台主机。</p>');return")
app=app.replace('if(window.singlePreview)return null','return null').replace('if(window.singlePreview){','if(true){').replace("window.singlePreview?setupCol","true?setupCol").replace("window.singlePreview?'存档':'登录'","'本机'").replace('游客可先玩，换设备前请注册绑定','离线单人版 · 进度仅保存在本机')
file('app.js',local+app.replace("['招工 / 打工'","['试玩说明'"))
file('tasks.js',readFileSync(client('tasks.js'),'utf8').replace("'招工 / 打工'","'试玩说明'"))

cpSync(new URL('../public/lessons/',import.meta.url),new URL('lessons/',dest),{recursive:true})
