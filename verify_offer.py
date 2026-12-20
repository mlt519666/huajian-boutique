"""Isolated Edge test. Only test scenes use fixed decision draws and camera placement."""
from pathlib import Path
import os,subprocess,sys,tempfile,time
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
hook="""
window.offerTest={
 pose(x,z,y=0,tilt=-.23){stopMotion();player.set(x,1.61,z);yaw=y;pitch=tilt},
 get heldCenter(){
  if(!sample)return null
  const center=new T.Box3().setFromObject(sample.model).getCenter(new V()).project(camera)
  return center.toArray()
 },
 get state(){return [sample?.name,!!handoff,offering,document.querySelector('#toast').textContent]},
 findPiece(ext){
  for(let y=160;y<450;y+=15)for(let x=400;x<800;x+=14){
   const e={clientX:x,clientY:y}
   cast(e)
   const a=garmentAt(),inf=a&&sampleInfo(a)
   if(inf&&inf.ext===ext&&!ray.intersectObjects(allPriceTags,false).length)return [x,y,inf.name]
  }
 },
 seeGuest(){
  const av=walkers.get(data.guest.n),p=av.root.position
  this.pose(p.x,p.z+1.45,0,-.3)
 },
 get watch(){return watching?.pitchPhase}
}
"""
cmd="""import server,os
from unittest.mock import patch
server.init()
os.chdir(server.ROOT/'public')
draws=iter([9999,0,0])
with patch.object(server.secrets,'randbelow',lambda stop:next(draws,0) if stop==10000 else 0):
 server.ThreadingHTTPServer(('127.0.0.1',8796),server.Handler).serve_forever()
"""
with tempfile.TemporaryDirectory() as tmp:
 srv=subprocess.Popen([sys.executable,'-c',cmd],env={**os.environ,'SHOP_DB':str(Path(tmp)/'play.sqlite')},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  time.sleep(1)
  with sync_playwright() as pw:
   b=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
   page=b.new_page(viewport={'width':1080,'height':620},has_touch=True)
   page.set_default_timeout(40000)
   errors=[]
   page.on('pageerror',lambda e:(errors.append(str(e)),print('pageerror',e)))
   page.route('**/scene.js*',lambda r:r.fulfill(content_type='text/javascript; charset=utf-8',body=(root/'public/scene.js').read_text('utf8')+hook))
   page.goto('http://127.0.0.1:8796/?starter=1')
   page.wait_for_function('window.offerTest&&s?.setup&&floor3d.perf().glbsLoaded===22')
   ev=page.evaluate
   def pick(ext):
    page.wait_for_timeout(800)
    hit=ev(f'offerTest.findPiece({str(ext).lower()})')
    print('pick',hit)
    assert hit
    page.mouse.click(*hit[:2])
    page.wait_for_timeout(1200)
    print('after pickup',ev('offerTest.state'))
    page.wait_for_function("offerTest.state[0] && !offerTest.state[2]",timeout=6000)
   ev('offerTest.pose(-3,2.5)')
   pick(False)
   print('Model on screen',ev('offerTest.heldCenter'))
   assert all(abs(v)<1 for v in ev('offerTest.heldCenter'))
   old=ev('floor3d.pose()')
   box=page.locator('#pad').bounding_box()
   x,y=box['x']+box['width']/2,box['y']+box['height']/2
   page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+44,y);page.wait_for_timeout(620);page.mouse.up()
   print('wheel',old,ev('floor3d.pose()'))
   assert ev('floor3d.pose()')[0]!=old[0] and ev('!!offerTest.state[0]')
   for attempt in range(2):
    ev('offerTest.seeGuest()')
    page.wait_for_timeout(550)
    page.screenshot(path=str(root/'.local'/f'offer{attempt}.png'))
    if attempt:page.locator('#offerPanel button').first.click(timeout=5000)
    else:page.mouse.click(540,310)
    page.wait_for_timeout(800)
    print('outcome',ev('[offerTest.state,s.offers,d.inventoryAudit.balanced]'))
    assert ev('d.inventoryAudit.balanced')
    if not attempt:
     assert ev('!!offerTest.state[0]&&!Object.keys(s.offers||{}).length')
     page.wait_for_timeout(2300)
    else:assert ev('!offerTest.state[0]&&Object.keys(s.offers).length===1')
   ev("()=>sync({...jobContext(),action:'showcase'})")
   page.wait_for_function('s.scale===2')
   ev('offerTest.pose(3.05,8,Math.PI/2,-.24)')
   pick(True)
   page.locator('#offerPanel button').last.click()
   assert ev('!offerTest.state[0]')
   page.locator('#staffBtn').click()
   page.locator('[data-a="observe:st2"]').click()
   page.wait_for_function("offerTest.watch==='pitching'",timeout=45000)
   page.wait_for_function("s.staff.some(e=>e.role==='stylist'&&e.services>0)",timeout=70000)
   print('Staff reported',ev('s.staff.map(e=>[e.role,e.services])'))
   page.screenshot(path=str(root/'.local'/'staff35.png'))
   page.locator('#staffView').click()
   assert not errors,errors
   print('Physical offer and staff camera OK')
   b.close()
 finally:
  srv.terminate();srv.wait()
