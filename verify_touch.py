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
  p=browser.new_page(viewport={'width':width,'height':height},is_mobile=True,has_touch=True)
  p.set_default_timeout(48000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('response',lambda r:print(r.status,r.url.split('?')[0],flush=True) if r.status>=400 else None)
  p.goto(base+'/',wait_until='domcontentloaded',timeout=60000)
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
  p.screenshot(path=f'.local/entry-{width}.png')
  assert p.locator('[data-a=quickStart]').bounding_box()['y']<height-48
  click('quickStart')
  step(0)
  c=p.context.new_cdp_session(p)
  def swipe(x,y,dx,dy):
   for i in range(7):
    c.send('Input.dispatchTouchEvent',dict(type='touchStart' if not i else 'touchMove',touchPoints=[dict(x=x+dx*i/6,y=y+dy*i/6,id=1)]))
    p.wait_for_timeout(45)
   p.wait_for_timeout(420)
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
  click('菜单');p.screenshot(path=f'.local/map-{width}.png');p.locator('.mapPin[data-a="电脑"]').tap()
  step(3)
  click('practice:route');wait("nearTask('电脑')<.55")
  click('task');step(4)
  click('buy0');step(5)
  if p.evaluate('modal.open'):click('exit')
  click('practice:route')
  wait("nearTask('补货')<.45")
  wait("s.stock[0]>0||s.orders.some(q=>q.arrived)")
  click('task')
  if p.evaluate('s.orders.some(q=>q.arrived)'):p.locator('[data-a^="accept:"]').first.tap()
  step(6)
  click('crate0');step(7)
  click('practice:route');wait("floor3d.byRack(0)")
  click('bulk');step(8)
  click('经营');step(9)
  click('exit')
  click('practice:lab')
  box=p.locator('#rehearsal')
  def lab(a):
   box.locator('[data-lab="'+a+'"]').tap()
  lab('wrong')
  assert box.locator('[role=status]').inner_text()
  lab('ok')
  lab('pause')
  p.wait_for_selector('#rehearsal',state='detached')
  click('practice:lab')
  for n in range(1,20):
   assert f'{n+1} / 20' in box.inner_text(),(n,box.inner_text())
   assert box.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
   if n in [1,3,8,13,18]:p.screenshot(path=f'.local/lab-{width}-{n}.png')
   if n in [1,2,4,5]:
    if n==1:
     a,b=[box.locator('[data-lab='+x+']').bounding_box() for x in ['source','target']]
     x,y=a['x']+a['width']/2,a['y']+a['height']/2
     swipe(x,y,b['x']+b['width']/2-x,b['y']+b['height']/2-y)
    else:lab('source');lab('target')
    continue
   if n==3:
    for v in ['20','20','reset','20','10','1','1']:lab(v)
   if n==6:
    box.locator('input').fill('68');lab('ok')
    box.locator('input').fill('86')
   lab('ok')
  assert '四课练习完成' in box.inner_text()
  lab('done');wait("d.guideSeen")
  print('20 management drills OK',flush=True)
  assert not errors,errors
  print('Guided first order OK',flush=True)
 finally:
  if 'p' in globals() and not p.is_closed():
   print(p.evaluate("()=>[typeof coach!=='undefined'&&coach?.step,window.floor3d?.pose(),document.body.innerText.slice(-300)]"))
   p.screenshot(path=f'.local/result-{width}.png')
  if srv:srv.terminate();srv.wait()
