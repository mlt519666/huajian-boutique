"""Measure the active shop texture caches in an isolated Edge session."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys,socket,subprocess,tempfile,time,json

PROBE="""
window.textureProbe=()=>{
 const gl=R.getContext()
 const texBytes=t=>{
  if(!t)return 0
  let size=0
  if(t.isCompressedTexture){
   for(const level of t.mipmaps)size+=level.data.byteLength
  }else if(t.image&&(t.image.width||t.image.naturalWidth)){
   let w=t.image.width||t.image.naturalWidth,h=t.image.height||t.image.naturalHeight
   for(;;){
    size+=w*h*4
    if(!t.generateMipmaps||(w===1&&h===1))break
    w=Math.max(1,w>>1);h=Math.max(1,h>>1)
   }
  }
  return size
 }
 const stats=cache=>{
  let bytes=0,resident=0,uploaded=0,compressed=0
  for(const m of cache.values()){
   const t=m.map
   if(t.isCompressedTexture)compressed++
   const size=texBytes(t)
   bytes+=size
   if(R.properties.has(t)&&R.properties.get(t).__webglTexture){resident+=size;uploaded++}
  }
  return {count:cache.size,bytes,uploaded,resident,compressed}
 }
 const seen=new Set(),skeletons=new Set()
 let sceneTexBytes=0,sceneTexResident=0,sceneTexCount=0
 const visitTex=t=>{
  if(!t||seen.has(t))return
  seen.add(t)
  const size=texBytes(t)
  if(!size)return
  sceneTexCount++
  sceneTexBytes+=size
  if(R.properties.has(t)&&R.properties.get(t).__webglTexture)sceneTexResident+=size
 }
 scene.traverse(o=>{
  if(o.isSkinnedMesh&&o.skeleton)skeletons.add(o.skeleton)
  if(!o.material)return
  for(const m of (Array.isArray(o.material)?o.material:[o.material])){
   for(const k of ['map','normalMap','roughnessMap','metalnessMap','bumpMap','aoMap','emissiveMap','alphaMap'])visitTex(m[k])
  }
 })
 return {labels:stats(labels),cloth:stats(clothMaps),
   sceneTex:{count:sceneTexCount,bytes:sceneTexBytes,resident:sceneTexResident},
   skeletons:skeletons.size,upgrading:avatarUpgradePending,gpuTextures:R.info.memory.textures,
   surface:[gl.drawingBufferWidth,gl.drawingBufferHeight],shadow:sun.shadow.mapSize.x,
   etc:R.extensions.has('WEBGL_compressed_texture_etc'),bc:R.extensions.has('WEBGL_compressed_texture_s3tc_srgb'),
   glError:gl.getError(),restores:contextRestores}
}
window.gpuRenderer=R
window.lodReady=farReady
"""

mode=sys.argv[1] if len(sys.argv)>1 else 'low'
out=Path('.local/t5')
out.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 with socket.socket() as sock:
  sock.bind(('127.0.0.1',0))
  port=sock.getsockname()[1]
 proc=subprocess.Popen([sys.executable,'server.py','--port',str(port)],env=dict(os.environ,SHOP_DB=tmp+'/qa.db'))
 try:
  time.sleep(1)
  browser=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
  page=browser.new_page(viewport={'width':844,'height':390},device_scale_factor=2,has_touch=True,is_mobile=True)
  errors=[]
  gl_warnings=[]
  page.on('pageerror',lambda e:(errors.append(str(e)),print(e,flush=True)))
  page.on('console',lambda m:(gl_warnings.append(m.text[:200]),print(m.text[:200],flush=True)) if 'INVALID_' in m.text else (print(m.text[:200],flush=True) if m.type=='error' else None))
  page.add_init_script("Object.defineProperty(navigator,'deviceMemory',{get:()=>"+('8' if mode=='normal' else '2')+"})")
  if mode=='fallback':
   page.add_init_script('''const p=WebGL2RenderingContext.prototype,old=p.getExtension
   p.getExtension=function(n){return n.includes('compressed_texture_s3tc')?null:old.call(this,n)}''')
  def inject(route):
   response=route.fetch()
   scene=response.text()
   if mode=='baseline':
    scene=subprocess.check_output(['git','show','c5bde6e:public/scene.js']).decode()
   route.fulfill(response=response,body=scene.replace('window.floor3d=actions',PROBE+'\nwindow.floor3d=actions'))
  page.route('**/scene.js*',inject)
  if mode=='baseline':
   for rel in ('materials-pbr.js','glb.js','vendor/SkeletonUtils.js','char-asset-pipeline.js','fleur-cast-book.js','fleur-inspect-overlay.js'):
    body=subprocess.check_output(['git','show',f'c5bde6e:public/{rel}']).decode()
    def make_route(b):
     return lambda route:route.fulfill(status=200,content_type='application/javascript',body=b)
    page.route(f'**/{rel}*',make_route(body))
  page.goto(f'http://127.0.0.1:{port}/?showcase=1')
  page.wait_for_function('window.fullShopReady && floor3d.perf().glbsLoaded>=27',timeout=180000)
  page.evaluate('lodReady')
  page.wait_for_function('!textureProbe().upgrading && textureProbe().skeletons>=20',timeout=60000)
  page.wait_for_timeout(1500)
  result=page.evaluate('textureProbe()')
  print(mode,result,flush=True)
  (out/f'texture-{mode}.json').write_text(json.dumps(result))
  page.screenshot(path=out/f'texture-{mode}.jpg',scale='css')
  assert not errors and not result['glError'] and not gl_warnings,(errors,gl_warnings)
  if mode!='baseline':
   assert page.evaluate('floor3d.perf().lowMemory')==(mode!='normal')
   assert bool(result['cloth']['compressed'])==page.evaluate('floor3d.perf().useBC1')
   assert result['shadow']==(1024 if mode=='normal' else 512)
   assert result['cloth']['bytes']+result['labels']['bytes']<90000000
  if mode=='low':
   page.evaluate('''() => {
    const {getRoster}=fleurCastBook
    window.bookIds=getRoster().filter(c=>c.unlocked && c.model).map(c=>c.id)
   }''')
   for cycle in (1, 2):
    page.evaluate('''()=>{window.loss=window.loss||gpuRenderer.getContext().getExtension("WEBGL_lose_context");loss.loseContext()}''')
    page.wait_for_function('gpuRenderer.getContext().isContextLost()')
    page.wait_for_timeout(450)
    page.evaluate('loss.restoreContext()')
    page.wait_for_function(f'floor3d.perf().contextRestores==={cycle} && floor3d.perf().textures>50 && floor3d.perf().triangles>0',timeout=100000)
    page.wait_for_timeout(300)
    restored=page.evaluate('textureProbe()')
    print(f'RESTORE_{cycle}',restored,flush=True)
    assert restored['glError']==0 and restored['cloth']['uploaded'] and not errors and not gl_warnings,(cycle,restored['glError'],errors,gl_warnings)
   # Exercise secondary overlays (Cast Book + Master Inspect) and verify low-memory shrink & zero errors
   page.evaluate('window.fleurCastBook?.open?.()')
   page.wait_for_function("document.querySelector('#fleurCastOverlay')?.classList.contains('open')",timeout=30000)
   page.wait_for_timeout(1500)
   cast_open=page.evaluate("(()=>{const c=document.getElementById('fleurCastCanvas');return [c.width,c.height]})()")
   page.evaluate('fleurCastBook.select(bookIds[1])')
   page.wait_for_function("!document.querySelector('#fcbStageStatus').classList.contains('show')")
   cast_mem_light=page.evaluate('fleurCastBook.memory()')
   page.click('#fcbQuality')
   page.wait_for_function("!document.querySelector('#fcbStageStatus').classList.contains('show')")
   cast_mem_hd=page.evaluate('fleurCastBook.memory()')
   page.evaluate('()=>{fleurCastBook.select(bookIds[2]);fleurCastBook.close()}')
   page.wait_for_timeout(800)
   cast_mem_closed=page.evaluate('fleurCastBook.memory()')
   cast_closed=page.evaluate("(()=>{const c=document.getElementById('fleurCastCanvas');return [c.width,c.height]})()")
   page.evaluate("document.querySelector('#fleurMasterStationBtn')?.click()")
   page.wait_for_function("document.querySelector('#fleurInspectOverlay')?.classList.contains('open')",timeout=30000)
   page.wait_for_timeout(1200)
   insp_open=page.evaluate("(()=>{const c=document.getElementById('fleurInspectCanvas');return [c.width,c.height]})()")
   page.evaluate("document.querySelector('#fiCloseBtn')?.click()")
   page.wait_for_timeout(300)
   insp_closed=page.evaluate("(()=>{const c=document.getElementById('fleurInspectCanvas');return [c.width,c.height]})()")
   print('OVERLAYS',{'cast':[cast_open,cast_closed],'castMem':{'light':cast_mem_light,'hd':cast_mem_hd,'closed':cast_mem_closed},'inspect':[insp_open,insp_closed]},flush=True)
   assert cast_open[0]>10 and cast_closed[0]<=2 and insp_open[0]>10 and insp_closed[0]<=2
   assert cast_mem_light['lightweight'] and not cast_mem_hd['lightweight']
   assert cast_mem_closed['cachedModels']==0 and cast_mem_closed['geometries']<=3 and cast_mem_closed['textures']<cast_mem_hd['textures'],(cast_mem_light,cast_mem_hd,cast_mem_closed)
   assert not errors and not gl_warnings,(errors,gl_warnings)
  browser.close()
 finally:
  proc.terminate()
  proc.wait()
