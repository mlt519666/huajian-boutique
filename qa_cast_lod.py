"""Side-by-side draw count and pixel checks in one paused JS turn, no live saves."""
import base64
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

COMPARE = """
window.compareCast=()=>{
 const gl=R.getContext(), w=gl.drawingBufferWidth, h=gl.drawingBufferHeight
 const capture=fn=>{
  fn()
  const bytes=new Uint8Array(w*h*4)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
  return {bytes,tri:R.info.render.triangles,calls:R.info.render.calls,image:canvas.toDataURL().split(',')[1]}
 }
 const pair=()=>{
  R.shadowMap.needsUpdate=false
  const a=capture(()=>renderStore(camera,false,false)),b=capture(()=>renderStore(camera,true,false))
  let changed=0
  for(let i=0;i<a.bytes.length;i+=4)
   if([0,1,2].some(c=>Math.abs(a.bytes[i+c]-b.bytes[i+c])>8))changed++
  if(changedCast.length||culledCast.length)throw Error('unrestored cast')
  return {calls:[a.calls,b.calls],triangles:[a.tri,b.tri],changed,pixels:w*h,images:[a.image,b.image]}
 }
 let elapsed=0,updates=0
 const ctrl=new SkinnedAvatarController({mixer:{update(dt){elapsed+=dt;updates++}}},{tier:'crowd'})
 elapsed=updates=0
 for(let n=0;n<60;n++)ctrl.update(1/60,{distSq:144})
 if(updates!==15||Math.abs(elapsed-1)>1e-6)throw Error('lost far animation time')
 ctrl.update(1/60,{distSq:144})
 ctrl.update(1/60,{distSq:1})
 if(Math.abs(elapsed-62/60)>1e-6)throw Error('lost transition time')
 const pose=camera.clone(),old=farStreet.visible
 try{
  const entrance=pair()
  farStreet.visible=true
  camera.position.copy(farStreet.localToWorld(new V(-6,1.55,6.9)))
  camera.lookAt(farStreet.localToWorld(new V(3,1.2,9.2)))
  const street=pair()
  const candidate=streetWalkers.find(w=>castRoots.get(w.av.root)?.meshes.some(m=>farGeometry.has(m.geometry)))
  if(!candidate)throw Error('No upgraded pedestrian')
  const root=candidate.av.root,entry=castRoots.get(root),center=root.getWorldPosition(new V())
  center.y+=1
  const saved=entry.meshes.map(m=>m.geometry)
  const sequence=[]
  for(const distance of [8,7,6,7,8]){
   camera.position.copy(center).add(new V(0,0,-distance))
   camera.lookAt(center)
   renderStore(camera)
   sequence.push(entry.far)
   if(entry.meshes.some((m,i)=>m.geometry!==saved[i]))throw Error('geometry leaked')
  }
  return {entrance,street,sequence}
 }finally{
  farStreet.visible=old
  camera.copy(pose)
 }
}
window.lodReady=farReady
"""

if __name__ == '__main__':
    out=Path('.local/t5')
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        proc=subprocess.Popen([sys.executable,'server.py','--port','18748'],
                              env=dict(os.environ,SHOP_DB=tmp+'/qa.db'))
        try:
            browser=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
            page=browser.new_page(viewport={'width':844,'height':390},has_touch=True)
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            def inject(route):
                response=route.fetch()
                route.fulfill(response=response,body=response.text().replace(
                    "window.floor3d=actions",COMPARE+"\nwindow.floor3d=actions"))
            page.route('**/scene.js*',inject)
            fallback='--fallback' in sys.argv
            if fallback:
                page.route('**/cast_lod2.bin*',lambda route:route.fulfill(status=503,body='unavailable'))
            page.goto('http://127.0.0.1:18748/?showcase=1')
            page.wait_for_function('window.floor3d && window.fullShopReady && floor3d.perf().glbsLoaded>=27',timeout=150000)
            matched=page.evaluate('lodReady')
            print('Matched primitives',matched,flush=True)
            if fallback:
                assert matched==0 and not errors,errors
                assert page.evaluate('floor3d.perf().triangles>0 && floor3d.perf().castLod.reducedMeshes===0')
                print('CAST_ORIGINAL_FALLBACK_OK')
                browser.close()
                sys.exit(0)
            assert matched==31
            page.wait_for_timeout(3000)
            result=page.evaluate("compareCast()")
            for key in ('entrance','street'):
                data=result[key]
                for name,image in zip(('before','after'),data.pop('images')):
                    (out/f'cast-{key}-{name}.png').write_bytes(base64.b64decode(image))
            print(result)
            for key in ('entrance','street'):
                data=result[key]
                assert data['calls'][0]>=data['calls'][1], data
                assert data['changed']/data['pixels']<.015,data
                assert data['triangles'][0]>=data['triangles'][1]
            assert result['street']['triangles'][0]>result['street']['triangles'][1]
            assert result['sequence']==[True,True,False,False,True]
            assert not errors,errors
            browser.close()
        finally:
            proc.terminate()
            proc.wait()
