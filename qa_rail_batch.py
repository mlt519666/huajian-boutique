"""Side-by-side draw count and pixel checks in one paused JS turn, no live saves."""
import base64
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

COMPARE = """
window.compareRails=()=>{
 const gl=R.getContext(), w=gl.drawingBufferWidth, h=gl.drawingBufferHeight
 const capture=fn=>{
  fn()
  const bytes=new Uint8Array(w*h*4)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
  return {bytes,calls:R.info.render.calls,image:canvas.toDataURL().split(',')[1]}
 }
 const pair=()=>{
  const a=capture(()=>R.render(scene,camera))
  // Previous pass skipped all nested instance buffers and groups under three.
  const active=railBatches
  let prev
  try{
   railBatches=active.map(({parts,mesh})=>({mesh,parts:parts.filter(m=>!m.isInstancedMesh)})).filter(b=>b.parts.length>=3)
   prev=capture(()=>renderStore(camera,false))
  }finally{railBatches=active}
  const b=capture(()=>renderStore(camera,false))
  let changed=0
  for(let i=0;i<a.bytes.length;i+=4){
   if([0,1,2].some(c=>Math.abs(a.bytes[i+c]-b.bytes[i+c])>8))changed++
  }
  return {calls:[a.calls,b.calls],previous:prev.calls,changed,pixels:w*h,images:[a.image,b.image]}
 }
 const sample=displayItems.find(a=>a.node.visible&&railBatches.some(({parts})=>parts.some(m=>a.node.getObjectById(m.id))))
 if(!sample)throw Error('No batched garment')
 const entrance=pair(),pose=camera.clone()
 try{
  const target=sample.node.getWorldPosition(new V())
  camera.position.copy(target).add(new V(0,.05,1.7))
  camera.lookAt(target.add(new V(0,-.32,0)))
  const visible=pair()
  sample.node.visible=false
  const hidden=pair()
  return {entrance,visible,hidden,groups:railBatches.length}
 }finally{
  sample.node.visible=true
  camera.copy(pose)
 }
}
"""

if __name__ == '__main__':
    out=Path('.local/t5')
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        proc=subprocess.Popen([sys.executable,'server.py','--port','18733'],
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
            page.goto('http://127.0.0.1:18733/?showcase=1')
            page.wait_for_function('window.floor3d && window.fullShopReady && floor3d.perf().glbsLoaded>=8',timeout=90000)
            result=page.evaluate("compareRails()")
            for key in ('entrance','visible','hidden'):
                data=result[key]
                for name,image in zip(('before','after'),data.pop('images')):
                    (out/f'{key}-{name}.png').write_bytes(base64.b64decode(image))
            print(result)
            for key in ('entrance','visible','hidden'):
                data=result[key]
                assert data['calls'][0]>=data['calls'][1], data
                assert data['changed']/data['pixels']<.001,data
            assert result['entrance']['previous']>result['entrance']['calls'][1]
            assert (out/'visible-after.png').read_bytes()!=(out/'hidden-after.png').read_bytes()
            assert not errors,errors
            browser.close()
        finally:
            proc.terminate()
            proc.wait()
