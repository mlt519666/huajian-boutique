import assert from 'node:assert/strict'
import {play} from './game.mjs'

let world={users:{},jobs:[]},now=1000
function run(action,params={}){
 const copy=structuredClone(world)
 const result=play(copy,'test',action?{action,day:1,at:0,job:null,pos:[.05,-1.98],...params}:null,now,new Map(),null)
 world=copy
 return result.shop
}
run()
now+=60
assert.throws(()=>run('pickup',{i:0}))
const box=run('pickup',{i:0,pos:[0,4.25]}).cargo.id
const rack={i:0,pos:[-3,1.75],box,left:3}
assert.equal(run('补货',{...rack,gesture:'swipe'}).shelf[0],4)
assert.throws(()=>run('补货',{...rack,gesture:'bulk'}))
assert.equal(run('补货',{...rack,left:2,gesture:'bulk'}).shelf[0],6)
run('宣传',{pos:[0,4.25]})
for(const [n,method] of ['qr','cash','pos'].entries()){
 const value=[68,88,118][n]
 const {ticket}=run('scan',{n,value,gesture:'barcode'})
 assert.equal(ticket.method,method)
 const p={n,value,gesture:'bag',token:ticket.token,method,amount:value,change:n===1?12:0}
 for(const bad of [{method:'wrong'},{amount:0},{change:1},{token:'stale'}])assert.throws(()=>run('收银',{...p,...bad}))
 assert.equal(run('收银',p).sold,n+1)
 assert.throws(()=>run('收银',p))
}
assert.equal(run().sales,274)
console.log('Stock, till validation and replay OK')
