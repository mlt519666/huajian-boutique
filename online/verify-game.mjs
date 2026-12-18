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
run('ambiance',{lightMode:3,theme:9})
assert.equal(run().lightMode,3)
assert.equal(run().theme,9)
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
 full('skip_build',{floor:fl})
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
// Branch transfer & irreversible crisis sale
full('transfer_stock',{to:1,i:0,qty:4})
assert.equal(play(world,'test',null,now+15,live).inventoryAudit.balanced,true)
assert.throws(()=>full('sell_branch',{idx:1,confirmIrreversible:false}))
const afterSell=full('sell_branch',{idx:1,confirmIrreversible:true})
assert.ok(afterSell.soldBranches.includes(1))
assert.throws(()=>full('switch',{to:1,requireCustodian:true}))
const starter=full('starter',{})
assert.equal(starter.cash,880)
assert.equal(starter.shop.floors,1)
assert.equal(full('upgrade_speed',{}).speedLevel,2)
console.log('V2.0 人靠衣装 Python/JS parity: 8-floor styles, invite-only friends, custody, transfer, crisis sale & five-account conservation OK')
