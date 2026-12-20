/**
 * Build the authoritative M2/M3 Cloudflare Durable Object online preview bundle (.local/m23/).
 * Keeps all 8 validated PRD config tables inlined and serves static client assets + /api + /demo/* routes.
 */
import { mkdirSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { validateConfigs } from '../config/validate.mjs'

validateConfigs()

const root = new URL('../', import.meta.url)
const out = new URL('.local/m23/', root)
mkdirSync(out, { recursive: true })

const read = p => readFileSync(new URL(p, root), 'utf8')
const write = (name, body) => writeFileSync(new URL(name, out), body, 'utf8')

// Copy shared browser/worker modules
copyFileSync(new URL('public/catalog.js', root), new URL('catalog.js', out))
copyFileSync(new URL('public/display.js', root), new URL('display.js', out))

// Build self-contained game.js with all JSON configs inlined for Cloudflare Workers ES module runtime
const gameJs = read('online/game.mjs')
  .replace("import '../public/catalog.js'", "import './catalog.js'")
  .replace("import '../public/display.js'", "import './display.js'")
  .replace("import purchasing from '../config/suppliers.json' with {type:'json'}", () => 'const purchasing=' + read('config/suppliers.json'))
  .replace("import balanceCfg from '../config/balance.json' with {type:'json'}", () => 'const balanceCfg=' + read('config/balance.json'))
  .replace("import inviteCfg from '../config/online_invite.json' with {type:'json'}", () => 'const inviteCfg=' + read('config/online_invite.json'))
  .replace("import floorsCfg from '../config/floors_styles.json' with {type:'json'}", () => 'const floorsCfg=' + read('config/floors_styles.json'))
  .replace("import branchesCfg from '../config/branches.json' with {type:'json'}", () => 'const branchesCfg=' + read('config/branches.json'))
write('game.js', gameJs)

// Bundle static client files + binary Blender GLB character models
const staticNames = [
  'index.html', 'catalog.js', 'display.js', 'audio.js', 'app.js',
  'tasks.js', 'scene.js', 'style.css', 'samples.js', 'glb.js', 'workshop.js',
  'three.core.min.js', 'three.module.min.js'
]
const assets = {}
for (const name of staticNames) {
  let body = read('public/' + name)
  if (name === 'index.html') {
    body = body
      .replace('V2.0', 'M2/M3 线上联机预览')
      .replace('width=device-width', 'viewport-fit=cover,width=device-width')
  }
  assets['/' + name] = body
}
assets['/THREE-LICENSE.txt'] = read('THREE-LICENSE.txt')
const binAssets = {}
for (const m of ['char_woman.glb', 'char_man.glb', 'char_boy.glb', 'char_girl.glb', 'prop_facade.glb', 'prop_counter.glb', 'prop_chandelier.glb', 'prop_rack.glb', 'prop_jewelry_case.glb', 'prop_fitting_room.glb', 'prop_tailor_bench.glb', 'prop_kiosk.glb', 'prop_tea_bar.glb', 'prop_mannequin.glb', 'prop_island.glb', 'prop_mirror.glb', 'prop_streetlamp.glb', 'prop_bench.glb', 'prop_photo_wall.glb', 'prop_gacha.glb', 'prop_sofa.glb', 'prop_planter.glb']) {
  binAssets['/models/' + m] = readFileSync(new URL('public/models/' + m, root)).toString('base64')
}
write('assets.js', `export const assets=${JSON.stringify(assets)}\nexport const binAssets=${JSON.stringify(binAssets)}\n`)

// Authoritative Cloudflare Durable Object Worker
const workerJs = `import {DurableObject} from 'cloudflare:workers'
import {play} from './game.js'
import {assets,binAssets} from './assets.js'

const DEMO_ROOM='a2300000000000000000000000000001'
const VIP_HOST='11111111-1111-4111-8111-111111111111'
const VIP_FRIEND='22222222-2222-4222-8222-222222222222'

const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
const mime=key=>key.endsWith('.js')?'text/javascript':key.endsWith('.css')?'text/css':key.endsWith('.html')?'text/html':'text/plain'

export default {
 async fetch(req,env){
  const url=new URL(req.url)
  // Dedicated full-spec VIP & friend demo login routes (isolated to DEMO_ROOM)
  if(url.pathname==='/demo/vip-host'||url.pathname==='/demo/vip-friend'){
   const uid=url.pathname==='/demo/vip-host'?VIP_HOST:VIP_FRIEND
   const stub=env.SHOP.get(env.SHOP.idFromName(DEMO_ROOM))
   await stub.fetch(new Request(url.origin+'/__seed_vip',{method:'POST'}))
   return new Response(null,{status:302,headers:{
    'Location':'/#'+DEMO_ROOM,
    'Set-Cookie':'boutique_demo='+uid+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000',
    'Cache-Control':'no-store'
   }})
  }
  if(url.pathname==='/demo/reset'){
   const stub=env.SHOP.get(env.SHOP.idFromName(DEMO_ROOM))
   await stub.fetch(new Request(url.origin+'/__reset_vip',{method:'POST'}))
   if(url.searchParams.get('json')==='1')return reply({ok:true,room:DEMO_ROOM})
   return new Response(null,{status:302,headers:{'Location':'/demo/vip-host','Cache-Control':'no-store'}})
  }
  if(url.pathname==='/api'){
   if(!['GET','POST'].includes(req.method)||req.method==='POST'&&(req.headers.get('Origin')!==url.origin||req.headers.get('Content-Type')!=='application/json'||!(+req.headers.get('Content-Length')<=4096)))return reply({error:'请求不合法'},400)
   const key=req.headers.get('X-Boutique')
   if(!/^[0-9a-f]{32}$/.test(key||''))return reply({error:'请从试玩入口进入'},400)
   return env.SHOP.get(env.SHOP.idFromName(key)).fetch(req)
  }
  const assetKey=url.pathname==='/'?'/index.html':url.pathname
  if(Object.hasOwn(assets,assetKey)){
   return new Response(assets[assetKey],{headers:{'Content-Type':mime(assetKey)+'; charset=utf-8','Cache-Control':'no-cache'}})
  }
  if(Object.hasOwn(binAssets,assetKey)){
   const raw=atob(binAssets[assetKey]),bytes=new Uint8Array(raw.length)
   for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
   return new Response(bytes,{headers:{'Content-Type':'model/gltf-binary','Cache-Control':'no-cache'}})
  }
  return new Response('Not found',{status:404})
 }
}

export class Boutique extends DurableObject{
 constructor(ctx,env){
  super(ctx,env)
  this.live=new Map()
  this.limit=new Map()
  this.sql=ctx.storage.sql
  this.sql.exec('CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY,data TEXT)')
  this.sql.exec('CREATE TABLE IF NOT EXISTS receipt(actor TEXT, nonce TEXT, body TEXT, PRIMARY KEY(actor,nonce))')
 }
 seedVip(force=false){
  const now=Date.now()/1000
  this.ctx.storage.transactionSync(()=>{
   const before=force?null:this.sql.exec('SELECT data FROM state WHERE id=1').toArray()[0]?.data
   const world=before?JSON.parse(before):{users:{},jobs:[]}
   if(force){this.sql.exec('DELETE FROM receipt');this.live.clear()}
   if(!world.users[VIP_HOST]?.shops?.[0]?.setup){
    play(world,VIP_HOST,{action:'showcase',pos:[0,0]},now,this.live,null)
    const host=world.users[VIP_HOST]
    host.name='林主理人 · 满配旗舰'
    host.cash=128800
    host.speedLevel=5
    host.shops[0].last='👑 满配旗舰体验号就绪：¥128,800 · 5层已完工（可继续扩建至8层满层）· 3店连锁 · 已加协店好友！'
   }
   if(!world.users[VIP_FRIEND]?.shops?.[0]?.setup){
    play(world,VIP_FRIEND,{action:'setup',i:0,x:-3,z:1,r:0,theme:1,day:1,at:0,job:null,pos:[0,0]},now,this.live,null)
    const fr=world.users[VIP_FRIEND]
    fr.name='苏主理人 · 协店好友'
    fr.cash=18800
    fr.speedLevel=5
    fr.shops[0].last='🤝 协店好友号就绪：打开【🤝 好友】接受邀请，或直接打开房主的专属邀请链接进店协店！'
   }
   const host=world.users[VIP_HOST],fr=world.users[VIP_FRIEND]
   host.friends??={};fr.friends??={}
   host.friends[VIP_FRIEND]??={intimacy:60,since:now}
   fr.friends[VIP_HOST]??={intimacy:60,since:now}
   this.sql.exec('INSERT OR REPLACE INTO state VALUES(1,?)',JSON.stringify(world))
  })
 }
 async fetch(req){
  const url=new URL(req.url)
  if(url.pathname==='__seed_vip'||url.pathname==='/__seed_vip'){this.seedVip(false);return reply({ok:true})}
  if(url.pathname==='__reset_vip'||url.pathname==='/__reset_vip'){this.seedVip(true);return reply({ok:true})}
  const cookies=req.headers.get('Cookie')||''
  const demo=req.headers.get('X-Boutique')===DEMO_ROOM
  const match=demo?cookies.match(/(?:^|; )boutique_demo=([0-9a-f-]{36})(?:;|$)/):cookies.match(/(?:^|; )boutique=([0-9a-f-]{36})(?:;|$)/)
  const u=match?.[1]||crypto.randomUUID()
  const q=url.searchParams,now=Date.now()/1000
  if((this.limit.get(u)||0)>now)return reply({error:'操作太频繁'},429)
  const pose=q.has('room')?{room:q.get('room'),pos:['x','z','yaw'].map(k=>Number(q.get(k)))}:null
  try{
   const raw=req.method==='POST'?await req.text():''
   if(raw.length>4096)return reply({error:'请求太大'},413)
   let p=raw?JSON.parse(raw):null
   if(p&&(typeof p.key!=='string'||p.key.length>80||!p.key))return reply({error:'操作编号无效'},400)
   const res=this.ctx.storage.transactionSync(()=>{
    const before=this.sql.exec('SELECT data FROM state WHERE id=1').toArray()[0]?.data
    const world=before?JSON.parse(before):{users:{},jobs:[]}
    if(p){
     const old=this.sql.exec('SELECT body FROM receipt WHERE actor=? AND nonce=?',u,p.key).toArray()[0]
     if(old){if(old.body!==raw){const err=Error('操作编号冲突');err.code='E_REPLAY';throw err}p=null}
     else this.sql.exec('INSERT INTO receipt VALUES (?,?,?)',u,p.key,raw)
    }
    const result=play(world,u,p,now,this.live,pose)
    const next=JSON.stringify(world)
    if(before!==next)this.sql.exec('INSERT OR REPLACE INTO state VALUES(1,?)',next)
    return reply(result)
   })
   this.limit.set(u,now+.025)
   if(!match)res.headers.set('Set-Cookie',(demo?'boutique_demo=':'boutique=')+u+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000')
   return res
  }catch(e){const out={error:/^[\\u3400-\\u9fff]/.test(e.message)?e.message:'操作已失效，请重试'};if(e.code)out.code=e.code;return reply(out,409)}
 }
}
`
write('worker.js', workerJs)
console.log('Built M2/M3 Durable Object online bundle in .local/m23/')
