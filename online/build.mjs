import {mkdirSync,copyFileSync} from 'node:fs'
const out=new URL('../.local/dist11/',import.meta.url)
mkdirSync(out,{recursive:true})
for(let name of ['index.html','catalog.js','display.js','app.js','audio.js','scene.js','tasks.js','style.css','three.core.min.js','three.module.min.js','samples.js','workshop.js'])
 copyFileSync(new URL('../public/'+name,import.meta.url),new URL(name,out))
copyFileSync(new URL('../THREE-LICENSE.txt',import.meta.url),new URL('THREE-LICENSE.txt',out))
