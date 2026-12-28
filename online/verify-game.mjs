import assert from 'node:assert/strict'
import {play,inventoryAudit} from './game.mjs'
import {validateConfigs} from '../config/validate.mjs'

const cfgSummary=validateConfigs()
assert.equal(cfgSummary.balance,'2.0.0')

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
const order={i:0,qty:3,pos:[.68,-2.5],key:'first-order'}
run('buy',order)
assert.equal(run('buy',order).orders.length,1)
assert.equal(full().cash,778)
assert.equal(run().stock[0],0)
const incoming=run().orders[0].id
const receipt={orderId:incoming,pos:[-3.95,-2.42]}
assert.throws(()=>run('accept_delivery',receipt))
now+=8
assert.equal(run().stock[0],0)
assert.equal(full().inventoryAudit.transit,3)
assert.equal(full().inventoryAudit.balanced,true)
assert.throws(()=>run('accept_delivery',{orderId:incoming}))
assert.equal(run('accept_delivery',receipt).stock[0],3)
assert.throws(()=>run('accept_delivery',receipt))
assert.equal(full().inventoryAudit.transit,0)
assert.equal(full().inventoryAudit.balanced,true)
assert.equal(run().trials[2].state,'left')
now+=7
assert.equal(run().trials[3].state,'returning')
now+=45
assert.equal(run().shelf[0],2)
assert.throws(()=>run('整理',{id:2,i:0,gesture:'sort'}))
run('整理',{id:2,i:0,gesture:'sort',pos:[2.12,-2.12]})
assert.throws(()=>run('整理',{id:2,i:0,gesture:'sort',pos:[2.12,-2.12]}))
assert.throws(()=>run('pickup',{i:0}))
const box=run('pickup',{i:0,pos:[-3.95,-2.42]}).cargo.id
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
 assert.throws(()=>run('pay',{...p,amount:0}))
 assert.throws(()=>run('pack',{...p,gesture:'insert',slot:0,sku:ticket.lines[0][0]}))
 const before=full().cash
 assert.equal(run('pay',p).ticket.paid,true)
 assert.throws(()=>run('pay',p))
 assert.throws(()=>run('scan',{n,value,gesture:'barcode',slot:0,sku:0}))
 assert.throws(()=>run('self_checkout',p))
 assert.throws(()=>run('close'))
 world=JSON.parse(JSON.stringify(world))
 assert.equal(full().cash,before)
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
assert.equal(run().level,4)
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
// V1.2: offline-safe clock, ambiance, showcase flagship, photo wall & tea bar
const el0=run().clockElapsed
now+=3600
assert.equal(run().closed,false)
assert.ok(run().clockElapsed-el0<=5)
run('clock',{speed:0})
const el1=run().clockElapsed
now+=3
assert.equal(run().clockElapsed,el1)
run('clock',{speed:2,skip:60})
assert.ok(run().clockElapsed>=el1+60)
run('ambiance',{lightMode:3})
assert.equal(run().lightMode,3)
assert.throws(()=>run('ambiance',{theme:9}),e=>e.code==='E_IRREVERSIBLE')
const vip=full('showcase',{pos:[0,0]})
assert.equal(vip.cash,28800)
assert.equal(vip.count,3)
assert.equal(vip.shop.level,8)
assert.equal(vip.shop.floors,4)
assert.equal(vip.shop.hasBasement,true)
assert.equal(vip.shop.scale,2)
assert.equal(vip.shop.extUnlocked.length,274)
assert.equal(vip.shop.staff.length,6)
assert.ok(vip.shop.arrivals.length>=vip.shop.sold+vip.shop.lost+4)
assert.ok(vip.incomingInvites.length>=1)
assert.equal(vip.inventoryAudit.balanced,true)
const afterTea=full('serve_tea',{day:vip.shop.day,n:vip.guest.n,value:vip.shop.price[vip.guest.i],pos:[4.5,6.0]})
assert.equal(afterTea.shop.teaCount,1)
const afterSd=full('service_desk',{day:vip.shop.day,n:vip.guest.n,value:vip.shop.price[vip.guest.i],pos:[.68,-2.1]})
assert.equal(afterSd.shop.serviceDeskCount,1)
now+=13
full('switch_floor',{floor:3})
assert.throws(()=>full('serve_tea',{pos:[4.5,6]}),/靠近香氛茶歇/)
assert.equal(full('serve_tea',{pos:[3.5,3.5]}).shop.teaCount,2)
full('switch_floor',{floor:1})
// V2.0 《人靠衣装》: 8-floor B1(3-of-1) + 1~7F(7 non-repeatable styles), invite-only friends, custody, transfer, crisis branch sale
assert.equal(full('switch_floor',{floor:0}).shop.currentFloor,0)
assert.equal(full('switch_floor',{floor:2}).shop.currentFloor,2)
assert.equal(full('hire_staff',{role:'stylist',floor:2}).shop.staff.length,7)
assert.equal(full('buy_fixture_ext',{k:55}).shop.extOwned[55],3)
assert.ok(full('buy_ext',{id:262,qty:4}).shop.extShelf[262]>6)
assert.equal(full('price_ext',{id:262,value:188.5}).shop.extPrice[262],188.5)
assert.ok(full('claim_commission',{id:3}).shop.commissions.includes(3))
assert.throws(()=>full('build_floor',{styleId:'b1_launch',confirmLock:true}))
assert.throws(()=>full('build_floor',{styleId:'men_savile',confirmLock:true}))
assert.throws(()=>full('build_floor',{styleId:'jewelry_vault',confirmLock:false}))
for(const [sid,fl] of [['jewelry_vault',5],['omni_minimal',6],['omni_guofeng',7]]){
 const b=full('build_floor',{styleId:sid,confirmLock:true}).shop
 assert.ok(b.floorMeta[fl].locked&&b.floorMeta[fl].readyAt>now)
 assert.throws(()=>full('switch_floor',{floor:fl}))
 assert.throws(()=>full('skip_build',{floor:fl}),/未启用/)
 now=b.floorMeta[fl].readyAt+1
 assert.equal(full('switch_floor',{floor:fl}).shop.currentFloor,fl)
}
assert.equal(Object.keys(play(world,'test',null,now,new Map()).shop.floorMeta).length,8)
assert.throws(()=>full('build_floor',{zone:'women',blueprint:0,confirmLock:true}))
now+=30
assert.equal(full('b1_event',{event:'celebrity'}).shop.b1EventCount,1)
// Invite-only friend co-op parity in JS engine
const live=new Map()
const fB=play(world,'friendB',null,now,live)
assert.throws(()=>full('invite_friend',{toUid:'friendB',service:'服务台服务',wage:30,duration:300}))
full('friend_request',{pid:fB.pid})
play(world,'friendB',{action:'friend_accept',fromUid:'test'},now,live)
full('invite_friend',{toUid:'friendB',service:'服务台服务',wage:30,duration:300})
assert.throws(()=>full('invite_friend',{toUid:'friendB',service:'理货',wage:25,duration:300}))
const inc=play(world,'friendB',null,now,live).incomingInvites[0]
const bCash0=play(world,'friendB',null,now,live).cash
play(world,'friendB',{action:'accept_invite',inviteId:inc.id},now,live)
const bDone=play(world,'friendB',{action:'service_desk',day:play(world,'test',null,now,live).shop.day,at:0,job:inc.id,pos:[.68,-2.1]},now+15,live)
assert.equal(bDone.activeInvite,null)
assert.equal(bDone.cash,Math.round((bCash0+30+inc.subsidy)*10)/10)
assert.equal(bDone.friends.find(x=>x.uid==='test').intimacy,10)
// Branch transfer state machine & irreversible crisis sale
const tfOut=full('transfer_stock',{to:1,i:0,qty:4,transitSec:10})
const tid=tfOut.transfers.at(-1).id
assert.throws(()=>full('receive_transfer',{transferId:tid}),e=>e.code==='E_IN_TRANSIT')
now+=15
full('receive_transfer',{transferId:tid})
assert.throws(()=>full('receive_transfer',{transferId:tid}),e=>e.code==='E_DUPLICATE')
assert.equal(play(world,'test',null,now,live).inventoryAudit.balanced,true)
// Ch4 Tag mismatch & High-Value glass cabinet lock
assert.throws(()=>full('place_floor',{floor:2,items:[[13,-3.5,-1.5,0,262]],isExt:true}),e=>e.code==='E_HIGH_VALUE_UNLOCK')
full('place_floor',{floor:2,items:[[39,-3.5,-1.5,0,262]],isExt:true})
assert.throws(()=>full('place_floor',{floor:2,items:[[27,-3.5,-1.5,0,52]],isExt:true}),e=>e.code==='E_TAG_MISMATCH')
// Ch6 Unvisited branch clock stays frozen & global staff transfer
now+=4
const b1Before=play(world,'test',null,now,live)
assert.ok(b1Before.shop.clockElapsed>120)
const moveSid=b1Before.shop.staff.at(-1).id
full('transfer_staff',{id:moveSid,to:2})
assert.equal(full('switch',{to:2,requireCustodian:true}).shop.clockElapsed,0)
// Switch back to flagship & test irreversible crisis sale
full('switch',{at:2,to:0,requireCustodian:true})
assert.throws(()=>full('sell_branch',{idx:1,confirmIrreversible:false}),e=>e.code==='E_IRREVERSIBLE')
const afterSell=full('sell_branch',{idx:1,confirmIrreversible:true})
assert.ok(afterSell.soldBranches.includes(1))
assert.throws(()=>full('switch',{to:1,requireCustodian:true}))
// Ch1 Daily Subsidy 5-cap + Ch5 Closing Guard + Staff Daily Wages & Fire + Negative Cash Clearance
const starter=full('starter',{})
assert.equal(starter.cash,880)
assert.equal(starter.shop.floors,1)
assert.ok(starter.guest.segment&&starter.guest.segmentName)
full('invite_friend',{toUid:'friendB',service:'理货',wage:20,duration:300})
assert.throws(()=>full('close',{}),e=>e.code==='E_IN_TRANSIT')
const pInvId=play(world,'test',null,now,live).outgoingInvites.at(-1).id
full('cancel_invite',{inviteId:pInvId})
full('hire_staff',{role:'cashier',floor:1})
full('hire_staff',{role:'stylist',floor:1})
full('buy',{i:0,qty:14,pos:[.68,-2.5]})
now+=10
full('accept_delivery',{orderId:run().orders[0].id,pos:[-3.95,-2.42]})
const closedRes=full('close',{})
assert.equal(closedRes.shop.bill.staffWage,180)
assert.ok(closedRes.cash<0)
full('open',{})
assert.throws(()=>full('buy',{day:2,i:0,qty:1,pos:[.68,-2.5]}),e=>e.code==='E_INSUFFICIENT_FUNDS')
for(let k=0;k<14;k++)full('clearance_liquidate',{day:2,i:0,qty:1})
assert.ok(play(world,'test',null,now,live).cash>0)
const fireSid=play(world,'test',null,now,live).shop.staff[0].id
full('fire_staff',{day:2,id:fireSid})
assert.equal(play(world,'test',null,now,live).shop.staff.length,1)
// Reset to flagship with plenty of cash for speed upgrade + 5-cap platform subsidy verification
full('showcase',{day:2,pos:[0,0]})
assert.equal(full('upgrade_speed',{}).speedLevel,4)
// 5-cap platform subsidy (friendB already got 1 above -> 4 more get subsidy, 6th gets 0)
for(let r=0;r<5;r++){
 full('invite_friend',{toUid:'friendB',service:'服务台服务',wage:20,duration:300})
 const incR=play(world,'friendB',null,now,live).incomingInvites[0]
 const bc0=play(world,'friendB',null,now,live).cash
 play(world,'friendB',{action:'accept_invite',inviteId:incR.id},now,live)
 now+=15
 const doneR=play(world,'friendB',{action:'service_desk',day:play(world,'test',null,now,live).shop.day,at:0,job:incR.id,pos:[.68,-2.1]},now,live)
 const diff=Math.round((doneR.cash-bc0)*10)/10
 if(r<4)assert.ok(diff>20)
 else assert.equal(diff,20)
}
assert.equal(play(world,'friendB',null,now,live).subsidyLeftToday,0)
console.log('M1-B JS replay OK (subsidy 5-cap, E_* error codes, closing guard, staff wages/fire, 7 segments, f_* styles, global shared matrix, frozen branch clock, 5 events)')
world={users:{},jobs:[]};now=2000
run('setup',{i:0,x:-3,z:1,r:0,theme:0})
const bulk={...order,key:'next',delivery:'next_day'}
assert.throws(()=>run('buy',{...bulk,qty:2}))
const delayed=run('buy',bulk).orders[0]
assert.equal(full().cash,788.2)
now+=12
assert.throws(()=>run('accept_delivery',{...receipt,orderId:delayed.id}))
const report=run('close').bill
assert.equal(report.cost,0)
assert.equal(report.cashOpen,880)
assert.equal(report.cashClose,708.2)
assert.equal(report.orders,91.8)
assert.equal(report.assets,102)
assert.equal(report.incoming,91.8)
assert.equal(report.audit.transit,3)
assert.equal(run('open').orders[0].arrived,true)
const accepted=full('accept_delivery',{...receipt,orderId:delayed.id,day:2})
assert.equal(accepted.shop.stock[0],3)
assert.equal(accepted.shop.bill.audit.transit,3)
assert.ok(Math.abs(accepted.shop.averageCost[0]-32.3)<1e-9)
assert.equal(accepted.inventoryAudit.balanced,true)
const mismatch=structuredClone(accepted.shop)
mismatch.stock[0]--;mismatch.stock[1]++
assert.equal(inventoryAudit(mismatch).balanced,false)
run('clearance_liquidate',{day:2,i:0,qty:1})
assert.equal(run('close',{day:2}).bill.cost,32.3)
console.log('Next day, weighted costs and SKU imbalance checks OK')
world={users:{},jobs:[]};now=5000
run('setup',{i:0,x:-3,z:1,r:0,theme:0})
const first={n:0,value:68,gesture:'barcode',slot:0,sku:0}
const old=run('scan',first).ticket
now+=151
assert.equal(run().ticket,null)
assert.throws(()=>run('pay',{...first,token:old.token,amount:68,method:'qr',change:0}))
const current=run('scan',first).ticket
const proof={n:0,value:68,token:current.token,amount:68,method:'qr',change:0}
run('pay',proof)
for(let i=0;i<3;i++)run('clock',{skip:180})
now+=200
assert.equal(run().closed,false)
assert.equal(run().ticket.paid,true)
assert.throws(()=>run('price',{i:0,value:69}))
assert.throws(()=>run('skip',proof))
run('pack',{...proof,gesture:'insert',slot:0,sku:0})
run('收银',{...proof,gesture:'bag'})
const closing=full()
assert.equal(closing.shop.closed,true)
assert.equal(closing.shop.bill.net,-46)
assert.equal(closing.shop.bill.cashClose,868)
assert.deepEqual(closing.shop.bill.top,[0,1])
assert.equal(closing.shop.bill.audit.balanced,true)
console.log('Price expiry and deferred settlement OK')

world={users:{},jobs:[]};now=6000
run('setup',{i:0,x:-3,z:1,r:0,theme:0})
const cancelMe=run('buy',bulk).orders[0]
const cancel={orderId:cancelMe.id,key:'cancel-1',pos:bulk.pos}
assert.throws(()=>run('cancel_order',{...cancel,pos:[0,4]}))
assert.equal(full('cancel_order',cancel).cash,870.8)
assert.equal(full('cancel_order',cancel).cash,870.8)
assert.equal(full().inventoryAudit.transit,0)
assert.equal(run().books.entries.length,2)
assert.equal(run().books.entries[1].ref,run().books.entries[0].ref)
assert.throws(()=>run('cancel_order',{...cancel,key:'new'}))
assert.equal(full('buy',bulk).cash,870.8)
const partial=run('buy',{...bulk,key:'partial',qty:18}).orders[0]
const firstDay=run('close').bill
assert.equal(firstDay.cost,0)
assert.equal(firstDay.rent,0)
assert.equal(firstDay.net,-9.2)
assert.equal(firstDay.cashClose,320)
assert.equal(firstDay.entries.reduce((sum,e)=>sum+Math.round(e.delta*10),8800),3200)
run('open')
assert.throws(()=>run('cancel_order',{...cancel,day:2,key:'late',orderId:partial.id}))
const receivePartial={day:2,orderId:partial.id,pos:[-3.95,-2.42],key:'accept-partial',shipped:0,refund:999}
for(let i=0;i<2;i++){
 world=JSON.parse(JSON.stringify(world))
 const v=full('accept_delivery',receivePartial)
 assert.equal(v.cash,411.8)
 assert.equal(v.shop.stock[0],15)
 assert.equal(v.inventoryAudit.transit,0)
 assert.equal(v.inventoryAudit.balanced,true)
 assert.equal(v.shop.books.entries.length,1)
 assert.equal(v.shop.books.entries[0].delta,91.8)
 assert.equal(v.shop.orderHistory.at(-1).status,'PARTIAL_REFUND')
}
assert.equal(run('close',{day:2}).bill.assets,561)
world={users:{},jobs:[]};now=7000
run('setup',{i:0,x:-3,z:1,r:0,theme:0})
const express=run('buy',order).orders[0]
assert.equal(full('cancel_order',{...cancel,orderId:express.id}).cash,880)
const late=run('buy',{...order,key:'express2'}).orders[0]
now+=8
assert.throws(()=>run('cancel_order',{...cancel,orderId:late.id}))
assert.equal(full().inventoryAudit.transit,3)
assert.equal(full().queueStatus[0].seconds,47)
now+=50
assert.equal(full().queueStatus[0].seconds,0)
assert.equal(run().lost,0)
console.log('Refund, replay, arrival cutoff, cash and queue checks OK')

// Display capacity, tag rules, allocation and legacy shelf migration
const SD=globalThis.ShopDisplay
assert.equal(SD.capacity(0),6)
assert.equal(SD.capacity(6),8)
assert.equal(SD.capacity(7),1)
assert.equal(SD.capacity(49),2) // duo_mannequin (FIXTURES_60[47])
assert.equal(SD.capacity(35),8) // TABLE_SHOW clamped to 8
assert.equal(SD.capacity(13),12) // double_rack
assert.equal(SD.capacity(4),0) // plant
assert.deepEqual(SD.allocation([[7,-3,1,0,0],[0,3,1,0,0]],[6]),[1,5])
assert.deepEqual(SD.allocation([[7,-3,1,0,0],[0,3,1,0,0]],[0]),[0,0])
world={users:{},jobs:[]};now=8000
run('setup',{i:0,x:-3,z:1,r:0,theme:0})
const s8=world.users.test.shops[0]
s8.level=3;s8.suppliers.push(2);s8.owned[5]=1;s8.extOwned[17]=1
assert.throws(()=>run('layout',{revision:0,theme:0,items:[[0,-3,1,0,2]]}),e=>e.code==='E_TAG_MISMATCH')
assert.throws(()=>run('layout',{revision:0,theme:0,items:[[6,-3,1,0,2]]}),e=>e.code==='E_TAG_MISMATCH')
run('layout',{revision:0,theme:0,items:[[7,-3,1,0,2],[19,3,1,0,2]]})
// Legacy save migration: excess shelf above new mannequin capacity (2 -> 1) returns to warehouse
const s9=world.users.test.shops[0]
s9.layout=[[7,-3,1,0,0]];s9.shelf[0]=2;s9.stock[0]=1;s9.ledgerIn[0]=3;s9.ledgerSold[0]=0;s9.trials={};s9.arrivals=[now+999]
delete s9.displayVersion
const migrated=full()
assert.equal(migrated.shop.shelf[0],1)
assert.equal(migrated.shop.stock[0],2)
assert.equal(migrated.shop.displayVersion,1)
assert.equal(migrated.inventoryAudit.balanced,true)
console.log('Display capacity, tag matching, allocation and migration checks OK')

// M1-C persistence guards: device clock rollback, unknown legacy assets -> pendingRecovery, daily report advice
world={users:{},jobs:[]};now=9000
run('setup',{i:0,x:-3,z:1,r:0,theme:0})
const sC=world.users.test.shops[0]
sC.layout.push([999,3,1,0],[0,3,-1.5,0,99])
const afterRec=full()
assert.equal(afterRec.shop.pendingRecovery.length,2)
assert.equal(afterRec.shop.layout.length,1)
// Clock rollback by 1 hour must not rewind clockElapsed or freeze active timers
now+=3
const beforeBack=run('buy',{i:0,qty:3,pos:[.68,-2.5],key:'rb-1'})
const elBefore=beforeBack.clockElapsed
now-=3600
const afterBack=run()
assert.ok(afterBack.clockRollbackCount>=1)
assert.ok(afterBack.clockElapsed>=elBefore)
assert.ok(afterBack.orders[0].at<=now+10)
now+=9
assert.equal(run().orders[0].arrived,true)
// Daily report advice populated on close
const closedC=run('close')
assert.ok(Array.isArray(closedC.bill.advice)&&closedC.bill.advice.length>=1)
console.log('Config schema, clock rollback, pendingRecovery and daily advice checks OK')

// M2 Invite-only co-op hardening: expiry, revoke, room lock, station lock, kick+cargo return, blocklist, preset phrases
world={users:{},jobs:[]};now=12000
const m2Live=new Map()
const act=(uid,action,params={})=>{
 const copy=structuredClone(world)
 const res=play(copy,uid,action?{action,day:1,at:0,job:null,pos:[.05,-1.98],...params}:null,now,m2Live,null)
 world=copy
 return res
}
act('host','setup',{i:0,x:-3,z:1,r:0,theme:0})
const guestA=act('guestA',null),guestB=act('guestB',null)
act('guestA','setup',{i:0,x:-3,z:1,r:0,theme:0})
act('guestB','setup',{i:0,x:-3,z:1,r:0,theme:0})
// 1. Invite link creation, revocation & idempotent refund
const cash0=act('host',null).cash
const lk1=act('host','create_invite_link',{service:'收银',wage:40,duration:300,ttlSec:60}).inviteLinks[0]
assert.equal(act('host',null).cash,cash0-40)
act('host','revoke_invite_link',{token:lk1.token})
assert.equal(act('host',null).cash,cash0)
assert.throws(()=>act('host','revoke_invite_link',{token:lk1.token}),e=>e.code==='E_DUPLICATE')
assert.throws(()=>act('guestA','join_invite_link',{token:lk1.token}),e=>e.code==='E_INVITE_INVALID')
// 2. Invite link TTL expiry & automatic single-shot refund
const lk2=act('host','create_invite_link',{service:'理货',wage:30,duration:300,ttlSec:30}).inviteLinks[0]
assert.equal(act('host',null).cash,cash0-30)
now+=35
assert.throws(()=>act('guestA','join_invite_link',{token:lk2.token}),e=>e.code==='E_INVITE_EXPIRED')
assert.equal(act('host',null).cash,cash0)
// 3. Room lock blocks invite creation and link joining
const lk3=act('host','create_invite_link',{service:'理货',wage:25,duration:300}).inviteLinks[0]
act('host','toggle_room_lock',{locked:true})
assert.throws(()=>act('guestA','join_invite_link',{token:lk3.token}),e=>e.code==='E_PERMISSION')
assert.throws(()=>act('host','create_invite_link',{service:'收银',wage:25,duration:300}),e=>e.code==='E_PERMISSION')
act('host','toggle_room_lock',{locked:false})
// 4. Join link, single-occupancy station lock, permission isolation & preset phrase
act('guestA','join_invite_link',{token:lk3.token})
assert.throws(()=>act('guestA','buy',{i:0,qty:3,pos:[.68,-2.5],job:act('guestA',null).activeInvite.id}),e=>e.code==='E_PERMISSION')
assert.throws(()=>act('guestA','toggle_room_lock',{}),e=>e.code==='E_PERMISSION')
assert.throws(()=>act('guestA','send_phrase',{phrase:'随便聊两句'}),e=>e.code==='E_PERMISSION')
assert.equal(act('guestA','send_phrase',{phrase:'补货'}).coopPhrases.at(-1).text,'补货')
const lkSame=act('host','create_invite_link',{service:'理货',wage:25,duration:300}).inviteLinks[0]
assert.throws(()=>act('guestB','join_invite_link',{token:lkSame.token}),e=>e.code==='E_PERMISSION')
act('host','revoke_invite_link',{token:lkSame.token})
// 5. Kick collaborator mid-cargo returns cargo safely & refunds escrowed wage once
world.users.host.shops[0].stock[0]=3
world.users.host.shops[0].ledgerIn[0]=6
const invA=act('guestA',null).activeInvite
act('guestA','pickup',{i:0,pos:[-4.85,-2.52],job:invA.id})
assert.equal(act('host',null).shop.cargo.left,3)
act('host','kick_invite',{inviteId:invA.id})
assert.equal(act('host',null).shop.cargo,null)
assert.equal(act('host',null).shop.stock[0],3)
assert.equal(act('host',null).cash,cash0)
assert.equal(act('guestA',null).activeInvite,null)
assert.equal(act('host',null).inventoryAudit.balanced,true)
// 6. Block user terminates friendship & rejects friend requests, unblock restores
act('host','block_user',{targetUid:'guestA'})
assert.throws(()=>act('guestA','friend_request',{pid:act('host',null).pid}),e=>e.code==='E_PERMISSION')
act('host','unblock_user',{targetUid:'guestA'})
act('guestA','friend_request',{pid:act('host',null).pid})
console.log('M2 invite-only co-op (expiry, revoke, room lock, station lock, kick cargo rollback, blocklist, preset phrases) OK')

// M3 Vertical Space, Branch Transfer Safety & TapTap Rewarded Construction Ad Receipt Contract
world={users:{},jobs:[]};now=15000
const m3Live=new Map()
const m3=(action,params={})=>{
 const copy=structuredClone(world)
 const res=play(copy,'m3owner',action?{action,day:1,at:0,job:null,pos:[.05,-1.98],...params}:null,now,m3Live,null)
 world=copy
 return res
}
m3('setup',{i:0,x:-3,z:1,r:0,theme:0})
world.users.m3owner.cash=25000
// Preview must not debit or lock style
const cashPre=m3(null).cash
m3('preview_floor',{styleId:'f_men_british',template:'T02'})
assert.equal(m3(null).cash,cashPre)
assert.equal(m3(null).shop.usedStyleIds.includes('f_men_british'),false)
// Build floor with confirmLock creates buildId + audit & rejects entry/staff while constructing
assert.throws(()=>m3('build_floor',{styleId:'f_men_british',confirmLock:false}),e=>e.code==='E_IRREVERSIBLE')
const b2=m3('build_floor',{styleId:'f_men_british',confirmLock:true}).shop
const b2Meta=b2.floorMeta['2']
assert.ok(b2Meta.buildId&&b2Meta.readyAt>now)
assert.equal(b2.floorAudit.at(-1).buildId,b2Meta.buildId)
assert.throws(()=>m3('switch_floor',{floor:2}),e=>e.code==='E_IN_TRANSIT')
assert.throws(()=>m3('hire_staff',{role:'stylist',floor:2}),e=>e.code==='E_IN_TRANSIT')
// Default ad skip must be disabled
assert.throws(()=>m3('skip_build',{floor:2,receipt:{receiptId:'rc-00001',buildId:b2Meta.buildId,floor:2,branch:0}}),e=>e.code==='E_PERMISSION')
// Enable trusted server-side ad verification contract (with daily limit 1 for test)
const adCfg={enabled:true,dailyLimit:1,verifyReceipt:(rc)=>rc.sig==='ok'}
const m3Ad=(action,params={})=>{
 const copy=structuredClone(world);copy.adConfig=adCfg
 const res=play(copy,'m3owner',action?{action,day:1,at:0,job:null,pos:[.05,-1.98],...params}:null,now,m3Live,null)
 delete copy.adConfig;world=copy
 return res
}
// Forged signature & wrong buildId rejected
assert.throws(()=>m3Ad('skip_build',{floor:2,receipt:{receiptId:'rc-bad01',buildId:b2Meta.buildId,floor:2,branch:0,sig:'forged'}}),e=>e.code==='E_PERMISSION')
assert.throws(()=>m3Ad('skip_build',{floor:2,receipt:{receiptId:'rc-bad02',buildId:'bld_wrong',floor:2,branch:0,sig:'ok'}}),e=>e.code==='E_PERMISSION')
// Valid receipt completes floor once; replay is idempotent without double counting
const goodRc={receiptId:'rc-valid1',buildId:b2Meta.buildId,floor:2,branch:0,sig:'ok'}
m3Ad('skip_build',{floor:2,receipt:goodRc})
assert.equal(world.users.m3owner.adSkipCountToday,1)
assert.equal(m3('switch_floor',{floor:2}).shop.currentFloor,2)
m3Ad('skip_build',{floor:2,receipt:goodRc})
assert.equal(world.users.m3owner.adSkipCountToday,1)
// Second construction hits dailyLimit=1 -> rejected, natural completion still works and late callback does not error
const b3=m3('build_floor',{styleId:'f_kids_cloud',confirmLock:true}).shop.floorMeta['3']
assert.throws(()=>m3Ad('skip_build',{floor:3,receipt:{receiptId:'rc-limit',buildId:b3.buildId,floor:3,branch:0,sig:'ok'}}),e=>e.code==='E_PERMISSION')
now=b3.readyAt+1
m3Ad('skip_build',{floor:3,receipt:{receiptId:'rc-late1',buildId:b3.buildId,floor:3,branch:0,sig:'ok'}})
assert.equal(world.users.m3owner.adSkipCountToday,1)
assert.equal(m3('switch_floor',{floor:3}).shop.currentFloor,3)
// Branch transfer in-transit blocks distress sale until cancelled/received
m3('assign_custodian',{staffId:'__auto__'})
m3('branch',{v2Check:false})
m3('setup',{at:1,i:0,x:-3,z:1,r:0,theme:0})
m3('switch',{at:1,to:0})
world.users.m3owner.shops[0].stock[0]=4;world.users.m3owner.shops[0].ledgerIn[0]=7
const trM3=m3('transfer_stock',{to:1,i:0,qty:2,transitSec:30}).transfers.at(-1)
assert.throws(()=>m3('sell_branch',{idx:1,confirmIrreversible:true}),e=>e.code==='E_IN_TRANSIT')
m3('cancel_transfer',{transferId:trM3.id})
assert.equal(world.users.m3owner.shops[0].stock[0],4)
const soldM3=m3('sell_branch',{idx:1,confirmIrreversible:true})
assert.ok(soldM3.soldBranches.includes(1))
assert.ok(soldM3.shop.floorAudit.some(x=>x.action==='sell_branch'&&x.idx===1))
assert.equal(soldM3.inventoryAudit.balanced,true)
console.log('M3 vertical floors, branch transfer guard and rewarded ad receipt contract OK')

// A second checkout lane must never advance, charge or unlock the manual guest.
{
 let state
 function tick(time,action,data={}){
  // Simulate the storage boundary on every command, including interrupted visits.
  const next=JSON.parse(JSON.stringify(state))
  const answer=play(next,'owner',action?{action,day:1,at:0,job:null,pos:[.68,-2.5],...data}:null,time,new Map())
  assert.equal(answer.inventoryAudit.balanced,true)
  const t=answer.shop
  assert.equal(t.arrivals.length,t.sold+t.lost+4)
  assert.equal(t.selfLanes.some(l=>l.n===answer.guest.n),false)
  assert.ok(!t.selfDone.includes(answer.guest.n))
  state=next
  return answer
 }
 function kioskStore(kiosks=[[8,3,-1.5,0]]){
  state={users:{},jobs:[]}
  const t=tick(100,'setup',{i:0,x:-3,z:1,r:0,theme:0}).shop
  t.shelf[0]=t.ledgerIn[0]=6
  t.owned[6]=kiosks.length
  t.boost=24
  t.trials={2:{state:'none'},3:{state:'none'}}
  tick(100,'layout',{revision:0,theme:0,items:[[0,-3,1,0],...kiosks]})
 }
 kioskStore()
 assert.equal(tick(100).shop.selfLanes.length,0)
 assert.deepEqual(Object.keys(tick(100).queueStatus),['0'])
 const ticket=tick(101,'scan',{n:0,sku:0,slot:0,value:68,gesture:'barcode'}).shop.ticket
 const split=tick(107),lane=split.shop.selfLanes[0]
 assert.deepEqual([lane.n,lane.tx,lane.tz,lane.lines],[1,3,-.75,[[0,68],[0,68]]])
 assert.ok(lane.started<lane.arriveAt&&lane.arriveAt<lane.payAt&&lane.payAt<lane.finishAt)
 assert.deepEqual(Object.keys(split.queueStatus),['0'])
 assert.equal(split.inventoryAudit.self,2)
 assert.equal(tick(lane.payAt).shop.sold,0)
 const done=tick(lane.finishAt)
 assert.deepEqual(done.shop.ticket,ticket)
 assert.deepEqual(done.shop.selfDone,[1])
 assert.equal(done.shop.selfUsed,1)
 assert.equal(done.guest.n,0)
 assert.equal(done.cash,1016)
 assert.equal(done.inventoryAudit.reserved,0)
 assert.equal(done.inventoryAudit.sold,2)
 assert.deepEqual(done.shop.depart[0],[1,lane.finishAt,true,3,-1.5,0,3,-.75])
 assert.equal(tick(lane.finishAt).cash,1016)
 assert.throws(()=>tick(lane.finishAt,'self_checkout',{pos:[3,-1.5]}))
 const details={n:0,value:68,token:ticket.token,method:'qr',amount:68,change:0}
 tick(lane.finishAt,'pay',details)
 tick(lane.finishAt,'pack',{...details,slot:0,sku:0,gesture:'insert'})
 const handoff=tick(lane.finishAt,'收银',{...details,gesture:'bag'})
 assert.deepEqual([handoff.shop.sold,handoff.shop.selfDone,handoff.guest.n],[2,[],2])
 assert.equal(handoff.cash,1084)
 assert.equal(tick(lane.finishAt+4.9).shop.selfLanes.length,0)
 assert.equal(tick(lane.finishAt+5).shop.selfLanes.length,1)
 const closed=tick(lane.finishAt+5,'close')
 assert.equal(closed.shop.selfLanes.length,0)
 assert.equal(closed.shop.bill.sold,2)
 assert.equal(closed.shop.bill.sales,204)
 assert.equal(closed.shop.bill.audit.reserved,0)
 assert.deepEqual(closed.shop.bill.entries.map(e=>[e.kind,e.delta]),[['self_checkout',136],['收银',68]])
 assert.equal(tick(lane.finishAt+6,'open').shop.selfUsed,0)

 // Two distinct machines, one with a blocked front and a clear side.
 kioskStore([[8,3,-1.5,0],[8,3,-.5,1]])
 const both=tick(114).shop.selfLanes
 assert.equal(both.length,2)
 assert.equal(new Set(both.map(l=>l.n)).size,2)
 assert.equal(both[0].tx,3.75)
 assert.equal(tick(Math.max(...both.map(l=>l.finishAt))).shop.selfUsed,2)

 // Layout changes release an unpaid basket, while a paid one is final even if
 // the owner closes during bagging. An in-progress order keeps its quoted price.
 kioskStore()
 const at=tick(107).shop.selfLanes[0]
 const moved=tick(at.arriveAt,'layout',{revision:1,theme:0,items:[[0,-3,1,0]]})
 assert.equal(moved.inventoryAudit.reserved,0)
 assert.equal(tick(at.finishAt).shop.sold,0)
 kioskStore()
 const locked=tick(107).shop.selfLanes[0]
 tick(108,'price',{i:0,value:999})
 const end=tick(locked.payAt,'close')
 assert.equal(end.shop.bill.sales,136)
 assert.equal(end.shop.selfLanes.length,0)
 assert.equal(end.shop.bill.audit.reserved,0)
 assert.equal(tick(locked.finishAt).shop.selfUsed,1)
 kioskStore()
 tick(101,'price',{i:0,value:999})
 assert.equal(tick(126).shop.selfLanes.length,0)
 console.log('Automatic kiosk routing, cooldown, parallel cashier, reservations, price lock, settlement and closing OK')
}
