import {cpSync} from 'node:fs'
import {mkdirSync,copyFileSync} from 'node:fs'
const out=new URL('../.local/dist11/',import.meta.url)
mkdirSync(new URL('vendor/',out),{recursive:true})
mkdirSync(new URL('models/',out),{recursive:true})
for(let name of ['index.html','manual.html','field.js','catalog.js','display.js','app.js','audio.js','scene.js','store-batches.js','cloth-bc1.js','vendor/BufferGeometryUtils.js','tasks.js','style.css','three.core.min.js','three.module.min.js','samples.js','glb.js','workshop.js','models/char_woman.glb','models/char_man.glb','models/char_boy.glb','models/char_girl.glb','models/prop_facade.glb','models/prop_counter.glb','models/prop_chandelier.glb','models/prop_rack.glb','models/prop_jewelry_case.glb','models/prop_fitting_room.glb','models/prop_tailor_bench.glb','models/prop_kiosk.glb','models/prop_tea_bar.glb','models/prop_mannequin.glb','models/prop_island.glb','models/prop_mirror.glb','models/prop_streetlamp.glb','models/prop_bench.glb','models/prop_photo_wall.glb','models/prop_gacha.glb','models/prop_sofa.glb','models/prop_planter.glb'])
 copyFileSync(new URL('../public/'+name,import.meta.url),new URL(name,out))
copyFileSync(new URL('../THREE-LICENSE.txt',import.meta.url),new URL('THREE-LICENSE.txt',out))

cpSync(new URL('../public/lessons/',import.meta.url),new URL('lessons/',out),{recursive:true})
