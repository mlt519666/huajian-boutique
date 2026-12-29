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
  'index.html', 'manual.html', 'vendor/first-floor.js', 'field.js', 'catalog.js', 'display.js', 'audio.js', 'app.js',
  'tasks.js', 'scene.js','store-batches.js','cloth-bc1.js','vendor/BufferGeometryUtils.js', 'style.css', 'samples.js', 'glb.js', 'workshop.js',
  'three.core.min.js', 'three.module.min.js'
]
const assets = {}
for (const name of staticNames) {
  let body = read('public/' + name)
  if (name === 'index.html') {
    body = body.replace('V2.0', 'M4.2 手机实操版')
  }
  if(name==='field.js')body=body.replace("const base='/lessons/'","const base='https://yizhuang-m41-images.pig-ong.workers.dev/lessons/'")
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
const AUTH_ROOM='00000000000000000000000000000a07'
const CLOUD_WORLD='c100d000000000000000000000000001'
const VIP_HOST='11111111-1111-4111-8111-111111111111'
const VIP_FRIEND='22222222-2222-4222-8222-222222222222'

const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
const mime=key=>key.endsWith('.js')?'text/javascript':key.endsWith('.css')?'text/css':key.endsWith('.html')?'text/html':'text/plain'
const toHex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('')
const fromHex=h=>new Uint8Array((h.match(/.{2}/g)||[]).map(x=>parseInt(x,16)))
const randHex=n=>toHex(crypto.getRandomValues(new Uint8Array(n)))
async function hashPassword(password,saltHex){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits'])
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:fromHex(saltHex),iterations:100000,hash:'SHA-256'},key,256)
 return toHex(bits)
}
function safeEq(a,b){
 if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false
 let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i)
 return d===0
}
const getCookie=(req,name)=>{
 const c=req.headers.get('Cookie')||''
 const m=c.match(new RegExp('(?:^|; )'+name+'=([^;]+)'))
 return m?m[1]:''
}
const authCall=(env,origin,path,body)=>env.SHOP.get(env.SHOP.idFromName(AUTH_ROOM)).fetch(new Request(origin+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})}))
const worldCall=(env,origin,room,path,body)=>env.SHOP.get(env.SHOP.idFromName(room)).fetch(new Request(origin+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})}))

export default {
 async fetch(req,env){
  const url=new URL(req.url)
  if(url.pathname==='/auth/me'&&req.method==='GET'){
   const token=getCookie(req,'boutique_sess')
   if(!/^[0-9a-f]{48,64}$/.test(token))return reply({loggedIn:false})
   const r=await authCall(env,url.origin,'/__auth_me',{token})
   return reply(await r.json())
  }
  if(url.pathname==='/auth/register'&&req.method==='POST'){
   if(req.headers.get('Origin')!==url.origin||req.headers.get('Content-Type')!=='application/json')return reply({error:'请求不合法'},400)
   const body=await req.json().catch(()=>null)
   if(!body)return reply({error:'参数格式错误'},400)
   const username=String(body.username||'').trim().toLowerCase()
   const password=String(body.password||'')
   const displayName=String(body.displayName||username).trim().slice(0,12)||username
   if(!/^[a-z0-9_-]{3,20}$/.test(username))return reply({error:'账号需为 3–20 位字母、数字、下划线或短横线'},400)
   if(password.length<6||password.length>64)return reply({error:'密码长度需为 6–64 位'},400)
   const guestUid=getCookie(req,'boutique')
   const reqRoom=String(body.room||'').trim()
   const canBind=!!body.bindCurrent&&/^[0-9a-f-]{36}$/.test(guestUid)&&/^[0-9a-f]{32}$/.test(reqRoom)&&reqRoom!==DEMO_ROOM&&reqRoom!==AUTH_ROOM
   // Keep guest saves in place, including pending jobs and receipts.
   if(body.bindCurrent&&!canBind)return reply({error:'当前店铺无法绑定，请返回普通试玩房间'},409)
   const migrated=canBind
   const uid=migrated?guestUid:crypto.randomUUID(),targetRoom=migrated?reqRoom:CLOUD_WORLD
   if(migrated){
    const chk=await worldCall(env,url.origin,targetRoom,'/__has_user',{uid})
    if(!chk.ok||!(await chk.json()).found)return reply({error:'未找到游客存档，请刷新后再试'},409)
   }
   const salt=randHex(16),passhash=await hashPassword(password,salt),token=randHex(32)
   const reg=await authCall(env,url.origin,'/__auth_register',{username,salt,passhash,uid,room:targetRoom,displayName,token})
   const regData=await reg.json()
   if(!reg.ok)return reply(regData,reg.status)
   const res=reply({ok:true,migrated,user:{username,displayName,uid,room:targetRoom}})
   res.headers.append('Set-Cookie','boutique='+uid+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000')
   res.headers.append('Set-Cookie','boutique_sess='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000')
   return res
  }
  if(url.pathname==='/auth/login'&&req.method==='POST'){
   if(req.headers.get('Origin')!==url.origin||req.headers.get('Content-Type')!=='application/json')return reply({error:'请求不合法'},400)
   const body=await req.json().catch(()=>null)
   if(!body)return reply({error:'参数格式错误'},400)
   const username=String(body.username||'').trim().toLowerCase()
   const password=String(body.password||'')
   if(!username||!password)return reply({error:'请输入账号和密码'},400)
   const lk=await (await authCall(env,url.origin,'/__auth_lookup',{username})).json()
   if(!lk.found)return reply({error:'账号或密码错误'},401)
   const calc=await hashPassword(password,lk.salt)
   if(!safeEq(calc,lk.passhash))return reply({error:'账号或密码错误'},401)
   const token=randHex(32)
   await authCall(env,url.origin,'/__auth_session',{token,username,uid:lk.uid,room:lk.room})
   const res=reply({ok:true,user:{username,displayName:lk.displayName,uid:lk.uid,room:lk.room}})
   res.headers.append('Set-Cookie','boutique='+lk.uid+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000')
   res.headers.append('Set-Cookie','boutique_sess='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000')
   return res
  }
  if(url.pathname==='/auth/logout'&&req.method==='POST'){
   if(req.headers.get('Origin')!==url.origin)return reply({error:'请求不合法'},400)
   const token=getCookie(req,'boutique_sess')
   if(token)await authCall(env,url.origin,'/__auth_logout',{token})
   const freshGuest=crypto.randomUUID()
   const res=reply({ok:true})
   res.headers.append('Set-Cookie','boutique_sess=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0')
   res.headers.append('Set-Cookie','boutique='+freshGuest+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000')
   return res
  }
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
   if(!/^[0-9a-f]{32}$/.test(key||'')||key===AUTH_ROOM)return reply({error:'请从试玩入口进入'},400)
   const uid=getCookie(req,'boutique')
   if(key!==DEMO_ROOM&&uid){
    const token=getCookie(req,'boutique_sess')
    const check=await authCall(env,url.origin,'/__authorize',{uid,token})
    if(!check.ok||!(await check.json()).allowed)return reply({error:'登录已失效，请重新登录'},401)
   }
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
  this.sql.exec('CREATE TABLE IF NOT EXISTS accounts(username TEXT PRIMARY KEY, salt TEXT NOT NULL, passhash TEXT NOT NULL, uid TEXT NOT NULL, room TEXT NOT NULL, display_name TEXT NOT NULL, created_at REAL NOT NULL)')
  this.sql.exec('CREATE INDEX IF NOT EXISTS accounts_uid ON accounts(uid)')
  this.sql.exec('CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, username TEXT NOT NULL, uid TEXT NOT NULL, room TEXT NOT NULL, created_at REAL NOT NULL)')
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
  if(url.pathname==='/__auth_me'){
   const {token}=await req.json()
   const row=this.sql.exec('SELECT s.username,s.uid,s.room,a.display_name FROM sessions s JOIN accounts a ON s.username=a.username WHERE s.token=?',token).toArray()[0]
   return reply(row?{loggedIn:true,user:{username:row.username,displayName:row.display_name,uid:row.uid,room:row.room}}:{loggedIn:false})
  }
  if(url.pathname==='/__authorize'){
   const {uid,token}=await req.json()
   const bound=this.sql.exec('SELECT 1 FROM accounts WHERE uid=?',uid).toArray().length
   const allowed=!bound||!!this.sql.exec('SELECT 1 FROM sessions WHERE token=? AND uid=?',token,uid).toArray().length
   return reply({allowed})
  }
  if(url.pathname==='/__auth_register'){
   const b=await req.json(),now=Date.now()/1000
   return this.ctx.storage.transactionSync(()=>{
    if(this.sql.exec('SELECT 1 FROM accounts WHERE uid=?',b.uid).toArray().length)return reply({error:'店铺已绑定，请登录原账号'},409)
    const exists=this.sql.exec('SELECT username FROM accounts WHERE username=?',b.username).toArray()[0]
    if(exists)return reply({error:'该账号已被注册，请直接登录或更换账号'},409)
    this.sql.exec('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)',b.username,b.salt,b.passhash,b.uid,b.room,b.displayName,now)
    this.sql.exec('INSERT INTO sessions VALUES(?,?,?,?,?)',b.token,b.username,b.uid,b.room,now)
    return reply({ok:true})
   })
  }
  if(url.pathname==='/__auth_lookup'){
   const {username}=await req.json()
   const row=this.sql.exec('SELECT username,salt,passhash,uid,room,display_name FROM accounts WHERE username=?',username).toArray()[0]
   return reply(row?{found:true,username:row.username,salt:row.salt,passhash:row.passhash,uid:row.uid,room:row.room,displayName:row.display_name}:{found:false})
  }
  if(url.pathname==='/__auth_session'){
   const b=await req.json(),now=Date.now()/1000
   this.sql.exec('INSERT OR REPLACE INTO sessions VALUES(?,?,?,?,?)',b.token,b.username,b.uid,b.room,now)
   return reply({ok:true})
  }
  if(url.pathname==='/__auth_logout'){
   const {token}=await req.json()
   this.sql.exec('DELETE FROM sessions WHERE token=?',token)
   return reply({ok:true})
  }
  if(url.pathname==='/__has_user'){
   const {uid}=await req.json()
   const before=this.sql.exec('SELECT data FROM state WHERE id=1').toArray()[0]?.data
   return reply({found:!!(before&&JSON.parse(before).users?.[uid])})
  }

  const demo=req.headers.get('X-Boutique')===DEMO_ROOM
  const match=/^([0-9a-f-]{36})$/.exec(getCookie(req,demo?'boutique_demo':'boutique'))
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
