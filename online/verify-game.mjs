import assert from 'node:assert/strict'
import {play} from './game.mjs'

let world={users:{},jobs:[]},now=1000
function run(action,params={}){
 const copy=structuredClone(world)
 const result=play(copy,'test',action?{action,day:1,at:0,job:null,pos:[.05,-1.98],...params}:null,now,new Map(),null)
 world=copy
 return result.shop
}
run('setup',{i:0,x:-3,z:1,r:0,theme:0})
assert.throws(()=>run('supplier',{i:1}))
assert.throws(()=>run('fixture',{i:1}))
assert.throws(()=>run('buy',{i:1,qty:3,pos:[0,4.25]}))
run('buy',{i:0,qty:3,pos:[0,4.25]})
assert.equal(run().stock[0],0)
now+=60
assert.throws(()=>run('pickup',{i:0}))
const box=run('pickup',{i:0,pos:[0,4.25]}).cargo.id
const rack={i:0,pos:[-3,1.75],box,left:3}
assert.equal(run('补货',{...rack,gesture:'swipe'}).shelf[0],4)
assert.throws(()=>run('补货',{...rack,gesture:'bulk'}))
assert.equal(run('补货',{...rack,left:2,gesture:'bulk'}).shelf[0],6)
run('宣传',{pos:[0,4.25]})
for(const [n,method] of ['qr','cash','pos'].entries()){
 const value=[68,67.4,60][n]
 run('price',{i:0,value})
 const {ticket}=run('scan',{n,value,gesture:'barcode'})
 assert.equal(ticket.method,method)
 const p={n,value,gesture:'bag',token:ticket.token,method,amount:value,change:n===1?32.6:0}
 for(const bad of [{method:'wrong'},{amount:0},{change:1},{token:'stale'}])assert.throws(()=>run('收银',{...p,...bad}))
 assert.equal(run('收银',p).sold,n+1)
 assert.throws(()=>run('收银',p))
}
assert.equal(run().sales,195.4)
now+=24
for(let n=3;n<17;n++){now+=8;run('skip',{n})}
assert.equal(run().lost,14)
const pos=[-3.65,-2.03]
for(let i=1;i<=4;i++){
 now+=7
 for(let a of ['talk','receive','place'])run(a,{pos})
 run('stitch',{kind:i%4,pos});now+=3;run('裁剪',{pos})
}
assert.equal(run().level,3)
run('supplier',{i:2})
run('fixture',{i:1})
const design={color:'#feaa33',length:1,sleeve:0,trim:1,pattern:1,motif:Array(12).fill(0)}
assert.throws(()=>run('design',{i:0,pos,gesture:'sew',design}))
assert.throws(()=>run('talk',{pos:[3.15,3.32]}))
run('design',{i:0,pos:[3.15,3.32],gesture:'sew',design})
assert.equal(run().stock[3],10)
assert.throws(()=>run('buy',{i:3,qty:2,pos:[0,4.25]}))
run('layout',{revision:0,theme:0,items:[[3,-3,1,0,3]]})
assert.equal(run().shelf[0],0)
assert.equal(run().stock[0],3)
console.log('Stock, till validation and replay OK')
