import {DurableObject} from 'cloudflare:workers'
import {play} from './game.mjs'
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
export default {
 async fetch(req,env){
 const url=new URL(req.url)
 if(url.pathname!='/api')return new Response('Not found',{status:404})
 if(!['GET','POST'].includes(req.method)||req.method==='POST'&&(req.headers.get('Origin')!==url.origin||req.headers.get('Content-Type')!=='application/json'||!(+req.headers.get('Content-Length')<=4096)))return reply({error:'请求不合法'},400)
 const key=req.headers.get('X-Boutique')
 if(!/^[0-9a-f]{32}$/.test(key||''))return reply({error:'请从试玩入口进入'},400)
 return env.SHOP.get(env.SHOP.idFromName(key)).fetch(req)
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
 async fetch(req){
 const match=(req.headers.get('Cookie')||'').match(/(?:^|; )boutique=([0-9a-f-]{36})(?:;|$)/)
 const u=match?.[1]||crypto.randomUUID()
 const q=new URL(req.url).searchParams,now=Date.now()/1000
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
 if(!match)res.headers.set('Set-Cookie','boutique='+u+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000')
 return res
 }catch(e){const out={error:/^[\u3400-\u9fff]/.test(e.message)?e.message:'操作已失效，请重试'};if(e.code)out.code=e.code;return reply(out,409)}
 }
}
