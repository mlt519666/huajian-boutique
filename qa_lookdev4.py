"""Capture the real renderer using isolated test-only camera positions."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,sys,tempfile,subprocess
out=Path('.local')
out.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 proc=subprocess.Popen([sys.executable,'server.py','--port','18863'],env=dict(os.environ,SHOP_DB=tmp+'/qa.db'))
 try:
  b=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
  p=b.new_page(viewport={'width':960,'height':540})
  errors=[]
  p.on('pageerror',lambda e:(errors.append(str(e)),print(e)))
  def camera(route):
   code=Path('public/scene.js').read_text('utf8')+"""
window.frameDisplay=(fl,x,z,turn)=>{
 const snap=structuredClone(d)
 snap.shop.currentFloor=fl
 floor3d.update(snap)
 player.set(x,1.61,z);yaw=turn;pitch=-.19;goal=[]
}
"""
   route.fulfill(body=code,content_type='text/javascript')
  p.route('**/scene.js?*',camera)
  p.goto('http://127.0.0.1:18863/?showcase=1',wait_until='domcontentloaded')
  p.wait_for_function("window.frameDisplay && s.setup && !modal.open && floor3d.debug().propsLoaded.includes('mirror') && floor3d.debug().propsLoaded.includes('kiosk')",timeout=90000)
  p.add_style_tag(content='body > :not(#world){visibility:hidden!important}')
  p.evaluate("window.sync=async()=>{}")
  for name,fl,x,z,turn in [('kiosk',1,2.0,.05,0),('drape',1,2.2,-.17,.51),('glass',1,3.2,8.35,.49),('tailored',2,-3.4,.83,0),('petit',3,-3.98,.33,.27),('folds',3,-2.35,3.25,0),('salon4',4,0.0,3.2,0),('facade',1,0.0,14.6,0),('runway',0,0.0,4.5,0)]:
   p.evaluate('args=>window.frameDisplay(...args)',[fl,x,z,turn])
   p.wait_for_function('fl=>floor3d.castStatus().floor===fl',arg=fl)
   p.wait_for_timeout(950)
   p.screenshot(path=out/(name+'.jpg'),quality=88,timeout=60000)
   print(name,p.evaluate('[floor3d.pose(),floor3d.debug().rails.slice(0,3)]'))
  assert not errors,errors
  b.close()
 finally:
  proc.terminate()
  proc.wait()
