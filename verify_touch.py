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
  click('exit');click('dismissOnboard');wait("d.guideSeen")
  assert not errors,errors
  print('Guided first order OK',flush=True)
 finally:
  if 'p' in globals() and not p.is_closed():
   print(p.evaluate("()=>[typeof coach!=='undefined'&&coach?.step,window.floor3d?.pose(),document.body.innerText.slice(-300)]"))
   p.screenshot(path=f'.local/result-{width}.png')
  if srv:srv.terminate();srv.wait()
