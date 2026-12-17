import assert from 'node:assert/strict'
import {play} from './game.mjs'

let world={users:{},jobs:[]},now=1000
function run(action,params={}){
 const copy=structuredClone(world)
 const result=play(copy,'test',action?{action,day:1,at:0,job:null,pos:[.05,-1.98],...params}:null,now,new Map(),null)
 world=copy
 return result.shop
}
function full(action,params={}){
 const copy=structuredClone(world)
 const result=play(copy,'test',action?{action,day:1,at:0,job:null,pos:[.05,-1.98],...params}:null,now,new Map(),null)
 world=copy
 return result
}
run('setup',{i:0,x:-3,z:1,r:0,theme:0})
assert.throws(()=>run('supplier',{i:1}))
assert.throws(()=>run('fixture',{i:1}))
assert.throws(()=>run('buy',{i:1,qty:3,pos:[.68,-2.5]}))
run('buy',{i:0,qty:3,pos:[.68,-2.5]})
assert.equal(run().stock[0],0)
now+=8
assert.equal(run().trials[2].state,'left')
now+=7
assert.equal(run().trials[3].state,'returning')
now+=45
assert.equal(run().shelf[0],2)
assert.throws(()=>run('整理',{id:2,i:0,gesture:'sort'}))
run('整理',{id:2,i:0,gesture:'sort',pos:[2.12,-2.12]})
assert.throws(()=>run('整理',{id:2,i:0,gesture:'sort',pos:[2.12,-2.12]}))
assert.throws(()=>run('pickup',{i:0}))
const box=run('pickup',{i:0,pos:[0,4.25]}).cargo.id
const rack={i:0,pos:[-3,1.75],box,left:3}
assert.equal(run('补货',{...rack,gesture:'swipe'}).shelf[0],4)
assert.throws(()=>run('补货',{...rack,gesture:'bulk'}))
assert.equal(run('补货',{...rack,left:2,gesture:'bulk'}).shelf[0],6)
run('宣传',{pos:[0,4.25]})
assert.ok(run().promoUntil>now)
for(const [n,method] of ['qr','cash','pos'].entries()){
 const value=[68,67.4,60][n]
 run('price',{i:0,value})
 let {ticket}=run('scan',{n,value,gesture:'barcode',slot:0,sku:0})
 if(n===1){
 assert.throws(()=>run('收银',{n,value,gesture:'bag',token:ticket.token,method,amount:value,change:32.6}))
 const line={n,value,gesture:'barcode',slot:1,sku:0,token:ticket.token}
 assert.throws(()=>run('scan',{...line,sku:1}))
 ticket=run('scan',line).ticket
 assert.throws(()=>run('scan',line))
 assert.equal(ticket.value,134.8)
 }
 assert.equal(ticket.method,method)
 const p={n,value,gesture:'bag',token:ticket.token,method,amount:ticket.value,change:n===1?65.2:0}
 for(const bad of [{method:'wrong'},{amount:0},{change:1},{token:'stale'}])assert.throws(()=>run('收银',{...p,...bad}))
 for(let slot=0;slot<ticket.lines.length;slot++){
 assert.throws(()=>run('收银',p))
 const item={...p,slot,sku:ticket.lines[slot][0],gesture:'insert'}
 run('pack',item)
 assert.throws(()=>run('pack',item))
 }
 assert.equal(run('收银',p).sold,n+1)
 assert.throws(()=>run('收银',p))
}
assert.equal(run().sales,262.8)
// Peak wait reduces satisfaction and turns mood angry without losing customers
run('rush')
now+=90
const peaked=full()
assert.equal(peaked.shop.lost,0)
assert.equal(peaked.guest.mood,'angry')
assert.ok(peaked.shop.satisfaction<80)
// Poster and in-store garment pitch
run('poster',{i:0,pos:[0,4.25]})
assert.equal(run().poster.i,0)
run('推销',{i:0,pos:[0,0]})
assert.equal(run().pitchCount,1)
// Tailor to Lv.3, unlock supplier, fixtures, self-checkout, gacha and story
const pos=[-3.65,-2.03]
for(let i=1;i<=4;i++){
 now+=7
 for(let a of ['receive','place'])run(a,{pos})
 run('stitch',{kind:i%4,pos});now+=3;run('裁剪',{pos})
}
assert.equal(run().level,3)
run('story',{chapter:0})
assert.throws(()=>run('story',{chapter:0}))
run('supplier',{i:2})
run('fixture',{i:1})
run('fixture',{i:6})
run('fixture',{i:7})
const design={color:'#feaa33',length:1,sleeve:0,trim:1,pattern:1,motif:'01ffff1111'}
assert.throws(()=>run('design',{i:0,pos,gesture:'sew',design}))
assert.throws(()=>run('receive',{pos:[3.15,3.32]}))
run('design',{i:0,pos:[3.15,3.32],gesture:'sew',design})
assert.equal(run().stock[6],10)
assert.throws(()=>run('buy',{i:6,qty:2,pos:[0,4.25]}))
run('layout',{revision:0,theme:0,items:[[3,-3,1,0,6],[8,3,1,0],[9,3,-1.5,0]]})
assert.equal(run().shelf[0],0)
assert.equal(run().stock[0]+Object.values(run().trials).filter(v=>v.state==='left').length,2)
run('reproduce',{i:6,pos:[3.15,3.32],gesture:'sew'})
assert.equal(run().stock[6],20)
assert.throws(()=>run('label',{i:6,pos:[-3,1],name:'<b>',value:90}))
run('label',{i:6,pos:[-3,1],name:'云杉',value:90})
assert.equal(run().designs[6].name,'云杉')
run('gacha',{pos:[3,-1.5]})
assert.equal(run().gachaCount,1)
console.log('V1.1 Stock, mood, promo, equipment, story and replay OK')
