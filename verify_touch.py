"""Test the actual guided route without teleporting the player."""
from playwright.sync_api import sync_playwright
import sys, os, tempfile, subprocess, time
width,height=map(int,sys.argv[1].split('x'))
remote='--remote' in sys.argv
import socket
with socket.socket() as probe:
 probe.bind(('127.0.0.1',0))
 port=str(probe.getsockname()[1])
base='https://yizhuang-play43.pages.dev' if remote else 'http://127.0.0.1:'+port
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 srv=None if remote else subprocess.Popen([sys.executable,'server.py','--port',port],env=dict(os.environ,SHOP_DB=tmp+'/test.sqlite'),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  if srv:
   for _ in range(150):
    if srv.poll() is not None:raise RuntimeError('test server exited')
    try:
     with socket.create_connection(('127.0.0.1',int(port)),timeout=.25):break
    except OSError:time.sleep(.1)
   else:raise TimeoutError('local server not ready')
  browser=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
  record='--record' in sys.argv
  p=browser.new_page(record_video_dir='.local/movie' if record else None,record_video_size=dict(width=width,height=height) if record else None,viewport={'width':width,'height':height},is_mobile=True,has_touch=True)
  p.set_default_timeout(48000)
  errors=[]
  p.on('pageerror',lambda e:(print(e,flush=True),errors.append(str(e))))
  p.on('response',lambda r:print(r.status,r.url.split('?')[0],flush=True) if r.status>=400 else None)
  start=time.monotonic()
  p.goto(base+('/play' if remote else '/'),wait_until='domcontentloaded',timeout=60000)
  wait=p.wait_for_function
  def click(a):
   p.locator('[data-a="'+a+'"]:visible').first.tap()
  def step(n):
   wait('coach?.step==='+str(n))
   print('step',n+1,flush=True)
   p.wait_for_timeout(350)
   if n in [3,4,6,7,9]:p.screenshot(path=f'.local/touch{width}-{n}.png')
   assert p.evaluate("()=>{const e=document.querySelector('#onboardPopup');return e.hidden||e.scrollHeight<=e.clientHeight+1}"),n
  wait("window.floor3d&&modal.open")
  if width<height:
   p.locator('#rotateGate[open]').wait_for()
   width,height=height,width
   p.set_viewport_size(dict(width=width,height=height))
   p.locator('#rotateGate').wait_for(state='detached')
  p.screenshot(path=f'.local/entry-{width}.png')
  assert p.locator('[data-a="openStep:2"]').bounding_box()['y']<height-44
  click('openStep:2')
  p.locator('[data-a="setup"]:visible').wait_for()
  click('setup')
  p.wait_for_function('coach?.quick', timeout=120000)
  p.evaluate('startPractice()')
  step(0)
  print('seconds to shop',time.monotonic()-start)
  c=p.context.new_cdp_session(p)
  def swipe(x,y,dx,dy):
   for i in range(7):
    c.send('Input.dispatchTouchEvent',dict(type='touchStart' if not i else 'touchMove',touchPoints=[dict(x=x+dx*i/6,y=y+dy*i/6,id=1)]))
    p.wait_for_timeout(45)
   p.wait_for_timeout(920)
   c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
  p.wait_for_timeout(500)
  p.screenshot(path=f'.local/coach-{width}.png')
  click('practice:fold')
  click('practice:fold')
  pad=p.locator('#pad').bounding_box()
  swipe(pad['x']+pad['width']/2,pad['y']+pad['height']/2,0,-48)
  step(1)
  swipe(width*.81,height*.54,-74,2)
  step(2)
  # Phase 4: First barcode checkout happens right at Step 3 (within first 90s)!
  p.locator('#lessonPin:visible').wait_for()
  p.screenshot(path=f'.local/checkout-{width}.png')
  p.locator('#lessonPin').tap()
  wait("nearTask('收银')<.75")
  p.locator('[data-a="practice:till"]').wait_for()
  click('practice:till')
  wait("floor3d.work.active()==='收银' && !floor3d.debug().aligning")
  def drag(scan=False):
   p.wait_for_timeout(500)
   def point(sel):
    node=p.locator(sel).first
    node.wait_for(state='visible',timeout=12000)
    rect=node.bounding_box()
    return rect['x']+rect['width']/2,rect['y']+rect['height']/2
   x,y=point('.pickRing')
   def touch(kind,x,y):c.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[dict(x=x,y=y,id=1)]))
   touch('touchStart',x,y)
   touch('touchMove',x+5,y-2)
   u,v=point('.dropRing')
   assert 0<u<width and 0<v<height,(u,v)
   for f in range(1,8):touch('touchMove',x+(u-x)*f/7,y+(v-y)*f/7)
   p.wait_for_timeout(1100 if scan else 260)
   c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
   p.wait_for_timeout(500)
  print('basket',p.evaluate('g.basket'),flush=True)
  for n in range(p.evaluate('g.basket.length')):
   drag();drag(True)
   wait('s.ticket?.scanned>='+str(n+1))
  p.locator('#terminal input').fill(str(p.evaluate('s.ticket.value')))
  p.locator('#terminal .gold').tap()
  wait("document.querySelector('#cue').innerText.includes('装袋')")
  for n in range(p.evaluate('g.basket.length')):
   drag();wait('s.ticket?.packed>='+str(n+1))
  drag();step(3)
  p.locator('#leaveDesk').tap()
  p.locator('#head [data-a=菜单].practiceFocus').wait_for()
  p.screenshot(path=f'.local/next-{width}.png')
  click('菜单');p.screenshot(path=f'.local/map-{width}.png');p.locator('.mapPin[data-a="电脑"]').tap()
  # The map pin starts navigation and opens the computer on arrival.
  wait("coach.step>=4")
  wait("modal.open&&page==='电脑'||nearTask('电脑')<.55")
  if not p.evaluate("modal.open"):
   p.wait_for_timeout(900)
   if not p.evaluate("modal.open"):click('task')
  step(5)
  click('buy0');step(6)
  if p.evaluate('modal.open'):click('exit')
  click('practice:route')
  wait("nearTask('补货')<.45")
  wait("s.stock[0]>0||s.orders.some(q=>q.arrived)")
  click('task')
  if p.evaluate('s.orders.some(q=>q.arrived)'):p.locator('[data-a^="accept:"]').first.tap()
  step(7)
  wait("!awaitDelivery && document.querySelector('[data-a=crate0].practiceFocus')")
  click('crate0');step(8)
  click('practice:route');wait("floor3d.byRack(0)")
  click('bulk');step(9)
  wait("document.querySelector('#head .hudCash.practiceFocus') && floor3d.debug().rails.flat().filter(i=>i===0).length===s.shelf[0]")
  print('rack vs shelf',p.evaluate("[floor3d.debug().rails,s.shelf[0]]"))
  click('经营');step(10)
  click('exit')
  click('practice:关店');click('close');step(11)
  wait("modal.open&&page==='日报'&&s.closed")
  print('seconds to close',time.monotonic()-start)
  click('open');step(12)
  click('practice:staff');click('hireStaff:cashier');step(13)
  wait('s.staff.length===1')
  click('exit');click('practice:floors');click('expandScale');step(14)
  wait('s.scale===1')
  click('exit');click('practice:finish');wait("d.guideSeen")
  assert p.evaluate("s.day===2&&s.bill.sold>=1&&s.staff.length===1&&s.scale===1")
  wait("storiesData[0].steps()[1].ok&&document.querySelector('#chapterTrack:not([hidden])')")
  print('Real checkout, closing, next day, hiring and expansion OK',flush=True)
  assert not errors,errors
  print('Guided first order OK',flush=True)
 finally:
  if 'p' in globals() and not p.is_closed():
   print(p.evaluate("()=>[typeof coach!=='undefined'&&coach?.step,window.floor3d?.pose(),document.body.innerText.slice(-300)]"))
   p.screenshot(path=f'.local/result-{width}.png')
  if 'record' in globals() and record and 'p' in globals():p.context.close()
  if srv:srv.terminate();srv.wait()
