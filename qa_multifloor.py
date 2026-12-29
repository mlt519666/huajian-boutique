"""Verify T7 back-of-house receiving bay, beveled furniture, and T5 multi-floor VRAM/draw-call stability."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os, socket, subprocess, sys, tempfile, time

PROBE = """
window.multiFloorProbe=()=>{
 const gl=R.getContext()
 const texBytes=t=>{
  if(!t)return 0
  let size=0
  if(t.isCompressedTexture){
   for(const lv of t.mipmaps)size+=lv.data.byteLength
  }else if(t.image&&(t.image.width||t.image.naturalWidth)){
   let w=t.image.width||t.image.naturalWidth,h=t.image.height||t.image.naturalHeight
   for(;;){size+=w*h*4;if(!t.generateMipmaps||(w===1&&h===1))break;w=Math.max(1,w>>1);h=Math.max(1,h>>1)}
  }
  return size
 }
 const seen=new Set(),skeletons=new Set()
 let resident=0,bevelMeshes=0
 scene.traverse(o=>{
  if(o.isSkinnedMesh&&o.skeleton)skeletons.add(o.skeleton)
  if(o.isMesh&&o.geometry===bevelCube)bevelMeshes++
  if(!o.material)return
  for(const m of (Array.isArray(o.material)?o.material:[o.material])){
   for(const k of ['map','normalMap','roughnessMap','metalnessMap','bumpMap','aoMap','emissiveMap','alphaMap']){
    const t=m[k];if(!t||seen.has(t))continue;seen.add(t)
    if(R.properties.has(t)&&R.properties.get(t).__webglTexture)resident+=texBytes(t)
   }
  }
 })
 return {
  floor:data?.shop?.currentFloor??1,
  calls:R.info.render.calls,
  triangles:R.info.render.triangles,
  residentMB:+(resident/1048576).toFixed(2),
  gpuTextures:R.info.memory.textures,
  geometries:R.info.memory.geometries,
  labels:labels.size,
  cloth:clothMaps.size,
  skeletons:skeletons.size,
  bevelMeshes,
  bevelIndexed:!!bevelCube.index,
  bayFreeStand:free(BAY_STAND_X,BAY_STAND_Z),
  bayBlockedCrate:free(BAY_X,BAY_Z),
  bayVisible:!!deliveries[0]?.visible,
  bayPos:deliveries[0]?.position.toArray(),
  glError:gl.getError()
 }
}
window.inspectBackhouseBay=()=>{
 player.x=-2.75;player.z=-2.25;yaw=Math.atan2(BAY_X-player.x,-(BAY_Z-player.z));pitch=-0.12
 renderStore(camera)
 const hit=new T.Raycaster()
 const target=deliveries[0].getWorldPosition(new V())
 hit.set(camera.position,target.sub(camera.position).normalize())
 return {hitCrate:hit.intersectObject(deliveries[0],true).length>0,baySign:baySign.visible}
}
window.resetEntrance=()=>{player.x=0;player.z=4.2+depth;yaw=0;pitch=0;renderStore(camera)}
window.lodReady=farReady
"""

mode = sys.argv[1] if len(sys.argv) > 1 else 'low'
out = Path('.local/t5')
out.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
 with socket.socket() as sock:
  sock.bind(('127.0.0.1', 0))
  port = sock.getsockname()[1]
 proc = subprocess.Popen([sys.executable, 'server.py', '--port', str(port)], env=dict(os.environ, SHOP_DB=tmp + '/qa.db'))
 try:
  time.sleep(1)
  browser = pw.chromium.launch(channel='msedge', args=['--enable-unsafe-swiftshader'])
  page = browser.new_page(viewport={'width': 844, 'height': 390}, device_scale_factor=2, has_touch=True, is_mobile=True)
  errors = []
  page.on('pageerror', lambda e: (errors.append(str(e)), print(e, flush=True)))
  page.on('console', lambda m: print(m.text[:200], flush=True) if m.type == 'error' else None)
  page.add_init_script("Object.defineProperty(navigator,'deviceMemory',{get:()=>" + ('8' if mode == 'normal' else '2') + "})")
  def inject(route):
   res = route.fetch()
   route.fulfill(response=res, body=res.text().replace('window.floor3d=actions', PROBE + '\nwindow.floor3d=actions'))
  page.route('**/scene.js*', inject)
  page.goto(f'http://127.0.0.1:{port}/?showcase=1')
  page.wait_for_function('window.fullShopReady && floor3d.perf().glbsLoaded>=27', timeout=180000)
  page.evaluate('lodReady')
  page.wait_for_timeout(2000)

  # 1. Verify clean 1F entrance + back-of-house receiving bay
  if mode == 'normal':
   page.screenshot(path=out / 't7-entrance-clean.jpg', scale='css')
  f1_start = page.evaluate('multiFloorProbe()')
  assert f1_start['bayFreeStand'] and not f1_start['bayBlockedCrate'] and f1_start['bayVisible'], f1_start
  assert f1_start['bevelIndexed'] and f1_start['bevelMeshes'] > 0, f1_start
  assert f1_start['bayPos'][0] < -4.0 and f1_start['bayPos'][2] < -2.0, f1_start

  if mode == 'normal':
   bay_check = page.evaluate('inspectBackhouseBay()')
   page.wait_for_timeout(300)
   page.screenshot(path=out / 't7-backhouse-bay.jpg', scale='css')
   assert bay_check['hitCrate'] and bay_check['baySign'], bay_check
   page.evaluate('resetEntrance()')
   page.wait_for_timeout(300)

  # 2. Traverse 1F -> 2F -> 3F -> 4F -> B1 -> 1F -> 4F -> 1F and record VRAM + draw calls
  results = [{'tag': '1F_start', **f1_start}]
  for fl, tag in [(2, '2F'), (3, '3F'), (4, '4F'), (0, 'B1'), (1, '1F_return_1'), (4, '4F_again'), (1, '1F_return_2')]:
   page.evaluate(f"sync({{...jobContext(), action:'switch_floor', floor:{fl}}})")
   page.wait_for_function(f"s.currentFloor==={fl}", timeout=20000)
   page.wait_for_timeout(1600)
   st = page.evaluate('multiFloorProbe()')
   results.append({'tag': tag, **st})
   if mode == 'normal' and tag in ('2F', '3F'):
    page.screenshot(path=out / f't7-floor{fl}-bevel.jpg', scale='css')
   assert st['glError'] == 0, st
   assert st['calls'] < 500, st

  print(mode, json.dumps(results, ensure_ascii=False), flush=True)
  (out / f'multifloor-{mode}.json').write_text(json.dumps(results, indent=2), encoding='utf-8')

  # Steady-state round-trip (1F_return_1 -> 4F_again -> 1F_return_2) must not leak textures, geometries, or VRAM
  r1, r2 = results[-3], results[-1]
  assert r2['gpuTextures'] <= r1['gpuTextures'] + 8, (r1, r2)
  assert r2['geometries'] <= r1['geometries'] + 8, (r1, r2)
  assert r2['residentMB'] <= r1['residentMB'] + 1.5, (r1, r2)
  assert not errors, errors
  print(f'MULTIFLOOR_{mode.upper()}_OK', flush=True)
  browser.close()
 finally:
  proc.terminate()
  proc.wait()
