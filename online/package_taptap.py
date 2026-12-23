"""Build the TapTap H5 archive after node online/build-preview.mjs."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
root=Path(__file__).resolve().parents[1]
dist=root/'.local/m1/dist'
target=root.parent/'人靠衣装-M4.8-TapTap-H5.zip'
files=['index.html','manual.html','legal.html','manifest.json','taptap-ad-config.js','public/field.js','THREE-LICENSE.txt','online/game.js','online/preview.js']
files+=['public/'+name for name in ('app.js','scene.js','catalog.js','display.js','style.css','audio.js','samples.js','glb.js','workshop.js','tasks.js','three.core.min.js','three.module.min.js','models/char_woman.glb','models/char_man.glb','models/char_boy.glb','models/char_girl.glb','models/prop_facade.glb','models/prop_counter.glb','models/prop_chandelier.glb','models/prop_rack.glb','models/prop_jewelry_case.glb','models/prop_fitting_room.glb','models/prop_tailor_bench.glb','models/prop_kiosk.glb','models/prop_tea_bar.glb','models/prop_mannequin.glb','models/prop_island.glb','models/prop_mirror.glb','models/prop_streetlamp.glb','models/prop_bench.glb','models/prop_photo_wall.glb','models/prop_gacha.glb','models/prop_sofa.glb','models/prop_planter.glb')]
files += ['lessons/'+f.name for f in (root/'public/lessons').glob('*.webp')]
folder='renkaoyizhuang'
with ZipFile(target,'w',compression=ZIP_DEFLATED) as z:
    for name in files:
        z.write(dist/name,f'{folder}/{name}')
with ZipFile(target) as z:
    expected={f'{folder}/{name}' for name in files}
    assert z.testzip() is None and set(z.namelist())==expected
    assert '人靠衣装'.encode('utf-8') in z.read(f'{folder}/index.html')
print(target.name,target.stat().st_size)
