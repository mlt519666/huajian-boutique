def center(a,sel):
    node=a.locator(sel)
    node.wait_for()
    b=node.bounding_box()
    return (b['x']+b['width']/2,b['y']+b['height']/2)
def drag(a,scan=False,rotate=False):
    a.wait_for_timeout(400)
    x,y=center(a,'.pickRing')
    a.mouse.move(x,y)
    a.mouse.down()
    a.mouse.move(x+12,y-5,steps=2)
    if rotate:a.mouse.wheel(0,100)
    dest=center(a,'.dropRing')
    a.mouse.move(*dest,steps=7)
    a.wait_for_timeout(900 if scan else 140)
    a.mouse.up()
    a.wait_for_timeout(400)
import subprocess,sys
from playwright.sync_api import sync_playwright
proc=subprocess.Popen([sys.executable,'-m','http.server','18773','--bind','127.0.0.1','--directory','.local/m1/dist'],stderr=subprocess.DEVNULL)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
  a=b.new_page(viewport={'width':915,'height':412},has_touch=True,is_mobile=True)
  a.set_default_timeout(24000)
  errors=[]
  a.on('pageerror',lambda e: errors.append(str(e)))
  a.on('response',lambda r:print(r.status,r.url) if r.status>=400 else None)
  import os
  a.goto(os.getenv('GAME_URL','http://127.0.0.1:18773/'))
  try:
   a.locator('[data-a=setup]').click()
   a.wait_for_function('s?.setup && window.floor3d')
   session=a.context.new_cdp_session(a)
   def swipe(dx,dy):
    for kind,x,y in [('touchStart',610,170),('touchMove',610+dx,170+dy),('touchEnd',0,0)]:
     session.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[dict(x=x,y=y)] if x else []))
    a.wait_for_timeout(150)
    return a.evaluate('[+floor3d.pose()[2],floor3d.debug().pitch]')
   y,p=a.evaluate('[+floor3d.pose()[2],floor3d.debug().pitch]')
   assert swipe(70,0)[0]>y
   assert abs(swipe(-70,0)[0]-y)<.01
   assert swipe(0,-60)[1]>p
   assert abs(swipe(0,60)[1]-p)<.01
   print('Touch directions OK',flush=True)
   def approach():
    a.wait_for_function('s?.setup && window.floor3d')
    a.keyboard.down('w')
    try:
     a.wait_for_function('Number(floor3d.pose()[1]) < -1.69')
    finally:
     a.keyboard.up('w')
    a.wait_for_timeout(950)
   def till():
    if float(a.evaluate('floor3d.pose()[1]'))>0: approach()
    a.evaluate('modal.close()')
    a.keyboard.press('e')
    a.wait_for_function("floor3d.work.active()==='收银' && !floor3d.debug().aligning")
   approach()
   a.evaluate("sync({...jobContext(),action:'price',i:0,value:50})")
   a.wait_for_function('s.price[0]===50')
   till()
   drag(a)
   drag(a,scan=True)
   a.locator('#terminal input').fill('50')
   a.locator('#terminal .gold').click()
   a.wait_for_function('s.ticket?.paid')
   a.reload()
   till()
   a.wait_for_function("document.querySelector('#cue').innerText.includes('装袋')")
   drag(a)
   a.wait_for_function('s.ticket?.packed===1')
   a.reload()
   till()
   a.wait_for_function("document.querySelector('#cue').innerText.includes('递给')")
   drag(a)
   a.wait_for_function('s.sold===1 && d.cash===930 && d.inventoryAudit.balanced')
   print('Resume paid, packed and handover OK',flush=True)

   a.wait_for_function('g.ok',timeout=30000)
   if a.evaluate('g.ok'):
    drag(a)
    drag(a,scan=True)
    a.wait_for_function("s.ticket?.n===1 && s.ticket.scanned===1")
    print('Next customer OK')
   assert not errors
  finally:
   print(ascii(errors[:3]))
   a.screenshot(path='.local/checkout-b.png')
finally: proc.terminate()
