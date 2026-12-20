import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
const root=new URL('../',import.meta.url)
const get=path=>readFileSync(new URL(path,root))
const lessons=get('public/field.js').toString().split('const data=`')[1].split('`.split')[0].split(/\r?\n/).map(line=>line.split('|'))
const photos={}
const url='https://yizhuang-m41-play.pig-ong.workers.dev/manual.html'
let md='# 人靠衣装 · 店长实操图解\n\n[打开动态手册]('+url+') · [模拟收银练习]('+url+'#checkout) · [返回玩法说明书](PLAY_GUIDE.md)\n\n部分工位沿用早期版本截图，实际位置以游戏界面为准。\n'
let group
for(const [g,key,title,marker,...steps] of lessons){
 if(group!==g){group=g;md+='\n## '+['入门与存档','进货与成交','店务与创作','扩建与协作'][g]+'\n'}
 const path='lessons/'+key+'.webp'
 photos['/'+path]=get('public/'+path).toString('base64')
 md+='\n### ['+title+']('+url+'#'+key+')\n\n!['+title+'](../public/'+path+')\n\n'+steps.map((step,i)=>(i+1)+'. '+step).join('\n')+'\n'
}
writeFileSync(new URL('docs/ILLUSTRATED_GUIDE.md',root),md)
mkdirSync(new URL('.local/fieldbook/',root),{recursive:true})
writeFileSync(new URL('.local/fieldbook/index.js',root),'const photos='+JSON.stringify(photos)+`
export default {fetch(req){
 const src=photos[new URL(req.url).pathname]
 if(!src)return new Response('Not found',{status:404})
 return new Response(Uint8Array.from(atob(src),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/webp','Cache-Control':'public,max-age=86400','Access-Control-Allow-Origin':'*'}})
}}
`)
console.log('Built illustrated guide and image Worker:',Object.keys(photos).length)
