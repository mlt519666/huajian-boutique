import {play} from './game.mjs'

// A preview save belongs to one browser and cannot grant online rewards.
const key='yizhuang-m1-v1'
const live=new Map()
const unavailable=new Set(['showcase','starter','create_invite_link','invite_friend','join_invite_link','friend_request'])
window.previewRequest=async (_,options)=>{
 const update=()=>{
  try{
   const raw=localStorage.getItem(key)
   let state
   try{state=raw?JSON.parse(raw):{version:1,users:{},jobs:[]}}catch{throw Error('本地存档损坏，已保留原档未覆盖')}
   if(state.version!==1 || !state.users || !Array.isArray(state.jobs)) throw Error('存档版本不兼容，原档已保留')
   const command=options.body?JSON.parse(options.body):null
   if(unavailable.has(command?.action)) throw Error('联机功能需连接云端服后使用')
   state.adConfig={enabled:true,dailyLimit:5}
   const result=play(state,'owner',command,Date.now()/1000,live,null)
   const next=JSON.stringify(state)
   if(next!==raw)localStorage.setItem(key,next)
   return Response.json(result)
  }catch(e){
   const error=e.name==='QuotaExceededError'?'存储空间不足，本次操作未保存':e.message
   if(!document.querySelector('#head').children.length)document.querySelector('#load').textContent=error
   return Response.json({error})
  }
 }
 return navigator.locks?navigator.locks.request(key,update):update()
}
sync()
