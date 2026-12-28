"""Side-by-side draw count and pixel checks in one paused JS turn, no live saves."""
import base64
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

COMPARE = """
window.compareInterior=()=>{
 const gl=R.getContext(), w=gl.drawingBufferWidth, h=gl.drawingBufferHeight
 const capture=fn=>{
  fn()
  const bytes=new Uint8Array(w*h*4)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
  return {bytes,tri:R.info.render.triangles,calls:R.info.render.calls,image:canvas.toDataURL().split(',')[1]}
 }
 const pair=(shadow=false)=>{
  const a=capture(()=>{R.shadowMap.needsUpdate=shadow;renderStore(camera,true,false)})
  const b=capture(()=>{R.shadowMap.needsUpdate=shadow;renderStore(camera)})
  let changed=0
  for(let i=0;i<a.bytes.length;i+=4)
   if([0,1,2].some(c=>Math.abs(a.bytes[i+c]-b.bytes[i+c])>8))changed++
  if(changedCast.length||culledCast.length)throw Error('unrestored cast')
  return {calls:[a.calls,b.calls],triangles:[a.tri,b.tri],changed,pixels:w*h,images:[a.image,b.image]}
 }
 const pose=camera.clone()
 try{
  const entrance=pair(),shadow=pair(true)
  const positions=[]
  for(const dx of [-.8,-.4,0,.4,.8]){
   camera.position.x=pose.position.x+dx
   renderStore(camera)
   positions.push(R.info.render.calls)
  }
  camera.copy(pose)
  const sample=displayItems.find(a=>a.node.visible&&a.node.parent)
  const target=sample.node.getWorldPosition(new V())
  camera.position.copy(target).add(new V(0,.05,1.7))
  camera.lookAt(target.add(new V(0,-.32,0)))
  const center=new T.Box3().setFromObject(sample.node).getCenter(new V())
  const picker=new T.Raycaster(camera.position,center.sub(camera.position).normalize())
  const hit=()=>picker.intersectObject(sample.node,true)[0]?.object.id
  const selected=hit(),rack=pair()
  if(!selected||selected!==hit())throw Error('picking changed')
  sample.node.visible=false
  let hidden
  try{hidden=pair()}finally{sample.node.visible=true}
  return {entrance,shadow,rack,hidden,positions,multi:R.extensions.has('WEBGL_multi_draw')}
 }finally{camera.copy(pose)}
}
window.lodReady=farReady
"""

if __name__ == '__main__':
    out=Path('.local/t5')
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        proc=subprocess.Popen([sys.executable,'server.py','--port','18752'],
                              env=dict(os.environ,SHOP_DB=tmp+'/qa.db'))
        try:
            browser=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
            page=browser.new_page(viewport={'width':844,'height':390},has_touch=True)
            errors=[]
            page.on('pageerror',lambda e:(print(e,flush=True),errors.append(str(e))))
            page.on('console',lambda m:print(m.text[:350],flush=True) if m.type=='error' else None)
            def inject(route):
                response=route.fetch()
                route.fulfill(response=response,body=response.text().replace(
                    "window.floor3d=actions",COMPARE+"\nwindow.floor3d=actions"))
            page.route('**/scene.js*',inject)
            fallback='--no-multi' in sys.argv
            if fallback:
                page.add_init_script('''const p=WebGL2RenderingContext.prototype,old=p.getExtension
                p.getExtension=function(name){return name==='WEBGL_multi_draw'?null:old.call(this,name)}''')
                out=out/'single'
                out.mkdir(exist_ok=True)
            page.goto('http://127.0.0.1:18752/?showcase=1')
            page.wait_for_function('window.floor3d && window.fullShopReady && floor3d.perf().glbsLoaded>=27',timeout=150000)
            matched=page.evaluate('lodReady')
            print('Matched primitives',matched,flush=True)
            assert matched==30
            page.wait_for_timeout(3000)
            result=page.evaluate("compareInterior()")
            for key in ('entrance','shadow','rack','hidden'):
                data=result[key]
                for name,image in zip(('before','after'),data.pop('images')):
                    (out/f'interior-{key}-{name}.png').write_bytes(base64.b64decode(image))
            print(result,flush=True)
            for key in ('entrance','shadow','rack','hidden'):
                data=result[key]
                assert data['calls'][0]>=data['calls'][1], data
                assert data['changed']/data['pixels']<.015,data
            assert result['entrance']['calls'][0]>result['entrance']['calls'][1]
            if result['multi']:assert max(result['positions']+[result[k]['calls'][1] for k in ('entrance','shadow')])<500
            assert (out/'interior-rack-after.png').read_bytes()!=(out/'interior-hidden-after.png').read_bytes()
            if fallback:assert not result['multi']
            assert not errors,errors
            browser.close()
        finally:
            proc.terminate()
            proc.wait()
