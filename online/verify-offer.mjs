import assert from 'node:assert/strict'
import {play} from './game.mjs'
let world={users:{},jobs:[]},now=1000
function cmd(action,p={}){
 const w=structuredClone(world)
 const result=play(w,'owner',{action,at:0,day:1,job:null,pos:[.05,-1.98],...p},now,new Map(),null)
 world=w
 return result
}
const save=Math.random
try{
 const initial=cmd('starter'),args={i:0,slot:0,ext:false}
 assert.throws(()=>cmd('推销',{...args,mode:'sample'}))
 const take=cmd('推销',{...args,mode:'sample',pos:[-3,1.8]})
 const offer={...args,mode:'offer',target:0,point:[0,-2],sample:take.offerResult.token}
 assert.throws(()=>cmd('推销',{...offer,point:[4,3]}))
 Math.random=()=>.99
 const no=cmd('推销',offer)
 assert.equal(no.offerResult.accepted,false)
 assert.equal(no.shop.shelf[0],take.shop.shelf[0])
 assert.throws(()=>cmd('推销',offer))
 Math.random=()=>0
 now+=3
 const yes=cmd('推销',offer)
 assert.equal(yes.offerResult.accepted,true)
 assert.equal(yes.cash,initial.cash)
 assert.equal(yes.inventoryAudit.balanced,true)
 assert.throws(()=>cmd('推销',offer))
 const w=structuredClone(world)
 const skipped=cmd('skip',{n:0})
 assert.equal(skipped.shop.shelf[0],take.shop.shelf[0])
 assert.equal(skipped.inventoryAudit.balanced,true)
 world=w
 const {ticket}=cmd('scan',{n:0,value:68,gesture:'barcode',slot:0,sku:0}).shop
 assert.equal(ticket.value,136)
 const payment={n:0,value:68,gesture:'bag',token:ticket.token,method:ticket.method,amount:ticket.value,change:0}
 cmd('pay',payment)
 cmd('pack',{...payment,gesture:'insert',slot:0,sku:0})
 const sale=cmd('收银',payment)
 assert.equal(sale.cash,initial.cash+136)
 assert.equal(sale.shop.ledgerSold[0],2)
 assert.ok(sale.inventoryAudit.balanced)
 assert.throws(()=>cmd('收银',payment))
 world={users:{},jobs:[]}
 const start=cmd('starter')
 world.users.owner.shops[0].staff=[{id:'guide',role:'stylist',level:1,xp:0,floor:1},{id:'door',role:'promoter',level:1,xp:0,floor:1}]
 const guide={...args,mode:'guide',employee:'guide',target:0,floor:1}
 assert.throws(()=>cmd('推销',{...guide,employee:'door'}))
 assert.throws(()=>cmd('推销',{...guide,floor:2}))
 const desk=cmd('推销',{mode:'desk',employee:'door',floor:1})
 assert.ok(desk.shop.careUntil>now)
 assert.throws(()=>cmd('推销',{mode:'desk',employee:'door',floor:1}))
 const held=cmd('推销',guide)
 assert.equal(held.shop.offers[0].seller,'guide')
 assert.equal(held.cash,start.cash)
 assert.throws(()=>cmd('推销',guide))
 const pending=structuredClone(world)
 assert.equal(cmd('skip',{n:0}).shop.staff[0].paidSales,undefined)
 world=pending
 const bill=cmd('scan',{n:0,value:68,gesture:'barcode',slot:0,sku:0}).shop.ticket
 const pay={...payment,token:bill.token,method:bill.method,amount:bill.value}
 cmd('pay',pay)
 cmd('pack',{...pay,gesture:'insert',slot:0,sku:0})
 const settled=cmd('收银',pay)
 assert.equal(settled.shop.staff[0].paidSales,68)
 assert.equal(settled.cash,start.cash+136)
 assert.equal(settled.shop.staff[0].paidItems,1)
 assert.ok(settled.inventoryAudit.balanced)
 assert.throws(()=>cmd('收银',pay))
 console.log('Staff floor, role, cooldown, skip and sales attribution OK')
 const vip=cmd('showcase')
 const slot=vip.shop.layout.findIndex(a=>a[0]===39)
 const prop={i:262,slot,ext:true,pos:[4.5,8]}
 const sample=cmd('推销',{...prop,mode:'sample'}).offerResult.token
 const accept=cmd('推销',{...prop,mode:'offer',target:-1,point:[4,7],sample})
 assert.equal(accept.shop.extShelf[262],5)
 assert.ok(accept.inventoryAudit.balanced)
 // Jewelry unlock, S/M/L size, outfit pairing bonus, and full-role staff duties
 const unlocked=cmd('unlock_case')
 assert.ok(['S','M','L'].includes(unlocked.guest.size))
 assert.ok(unlocked.shop.caseUnlockedUntil>now)
 world.users.owner.shops[0].staff[3].floor=1
 const tidied=cmd('staff_duty',{kind:'tidy',employee:'st4',floor:1})
 assert.equal(tidied.shop.trials['2'].state,'tidied')
 assert.ok(tidied.inventoryAudit.balanced)
 now+=20
 const sh0=world.users.owner.shops[0]
 sh0.shelf[0]=Math.max(0,sh0.shelf[0]-2)
 sh0.stock[0]+=2
 const restocked=cmd('staff_duty',{kind:'restock',employee:'st4',floor:1})
 assert.ok(restocked.shop.staff[3].restocked>0)
 assert.ok(restocked.inventoryAudit.balanced)
 const tailored=cmd('staff_duty',{kind:'tailor',employee:'st3',floor:1})
 assert.ok(tailored.cash>restocked.cash && tailored.shop.staff[2].paidSales>0)
 assert.throws(()=>cmd('staff_duty',{kind:'tailor',employee:'st3',floor:1}))
 const headN=tailored.guest.n
 world.users.owner.shops[0].arrivals[headN]=now-40
 const paired=cmd('推销',{mode:'guide',employee:'st2',floor:1,i:262,slot,ext:true,target:headN})
 assert.equal(paired.offerResult.paired,true)
 assert.equal(paired.shop.offers[headN].pairBonus,12)
 const rung=cmd('staff_duty',{kind:'cashier',employee:'st1',floor:1})
 assert.ok(rung.cash>paired.cash && rung.shop.staff[0].paidSales>0 && rung.shop.staff[1].paidSales>0)
 assert.ok(rung.inventoryAudit.balanced)
 // Real S/M/L sizes, after-sales (exchange + refund), co-op decor toggle & ad relief
 const s0=rung.shop.sizes[0]
 assert.equal(s0.S+s0.M+s0.L,rung.shop.shelf[0])
 const ex=cmd('resolve_after_sales',{mode:'exchange'})
 assert.equal(ex.cash,rung.cash+15)
 assert.equal(ex.shop.afterSales,null)
 assert.ok(ex.inventoryAudit.balanced)
 world.users.owner.shops[0].afterSales={id:'as_ref',sku:0,size:'M',swapTo:'L',kind:'exchange',price:68,guest:'周小姐'}
 const stBefore=world.users.owner.shops[0].stock[0]
 const rf=cmd('resolve_after_sales',{mode:'refund'})
 assert.equal(rf.shop.stock[0],stBefore+1)
 assert.ok(rf.inventoryAudit.balanced)
 assert.equal(cmd('toggle_coop_decor').coopDecorAllowed,true)
 assert.equal(cmd('toggle_coop_decor').coopDecorAllowed,false)
 assert.throws(()=>cmd('ad_relief',{receiptId:'rcpt_rich'}))
 world.users.owner.cash=50
 const r1=cmd('ad_relief',{receiptId:'rcpt_001'})
 assert.equal(r1.cash,230)
 world.users.owner.cash=50
 assert.throws(()=>cmd('ad_relief',{receiptId:'rcpt_001'}))
 assert.equal(cmd('ad_relief',{receiptId:'rcpt_002'}).adReliefLeftToday,1)
 console.log('Full-role staff duties, jewelry unlock, S/M/L sizes, after-sales, co-op perm and ad relief OK')
 console.log('Reject, cooldown, stock reservation, replay, skip, paid add-on and accessory OK')
}finally{Math.random=save}
