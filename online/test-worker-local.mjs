import {readFileSync,writeFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
const path=new URL('../.local/m23/',import.meta.url)
const harness=new URL('test-worker.mjs',path)
writeFileSync(harness,readFileSync(new URL('worker.js',path),'utf8').replace(/^import .*cloudflare:workers'.*/m,'class DurableObject {constructor(ctx){this.ctx=ctx}}'))
const {default:worker,Boutique}=await import(harness)
const rooms=new Map()
const SHOP={idFromName:x=>x,get(id){
 if(!rooms.has(id)){
  const db=new DatabaseSync(':memory:')
  const sql={exec(q,...args){const rows=db.prepare(q).all(...args);return {toArray:()=>rows}}}
  const transactionSync=fn=>{
   db.exec('BEGIN')
   try{const out=fn();db.exec('COMMIT');return out}
   catch(e){db.exec('ROLLBACK');throw e}
  }
  rooms.set(id,new Boutique({storage:{sql,transactionSync}},{SHOP}))
 }
 return rooms.get(id)
}}
createServer(async(req,res)=>{
 try{
  const chunks=[]
  for await(const chunk of req)chunks.push(chunk)
  const request=new Request('http://127.0.0.1:18796'+req.url,{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined})
  const out=await worker.fetch(request,{SHOP})
  res.statusCode=out.status
  for(const [key,value] of out.headers)if(key!=='set-cookie')res.setHeader(key,value)
  res.setHeader('set-cookie',out.headers.getSetCookie().map(c=>c.replace('; Secure','')))
  if(req.url==='/app.js')res.end((await out.text()).replace("location.protocol==='https:'","true"))
  else res.end(Buffer.from(await out.arrayBuffer()))
 }catch(e){console.error(e);res.writeHead(500);res.end()}
}).listen(18796,'127.0.0.1')
