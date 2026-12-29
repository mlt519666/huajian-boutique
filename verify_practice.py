"""Test the actual guided route without teleporting the player."""
from playwright.sync_api import sync_playwright
import sys, os, tempfile, subprocess, time
remote='--remote' in sys.argv
base='https://yizhuang-play43.pages.dev' if remote else 'http://127.0.0.1:18819'
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 srv=None if remote else subprocess.Popen([sys.executable,'server.py','--port','18819'],env=dict(os.environ,SHOP_DB=tmp+'/test.sqlite'),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  browser=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
  p=browser.new_page(viewport={'width':1280,'height':800})
  p.set_default_timeout(45000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('response',lambda r:print(r.status,r.url.split('?')[0],flush=True) if r.status>=400 else None)
  p.goto(base+'/',wait_until='domcontentloaded',timeout=60000)
  wait=p.wait_for_function
  def click(a):
   p.locator('[data-a="'+a+'"]:visible').first.click()
  def step(n):
   wait('coach?.step==='+str(n))
   print('step',n+1,flush=True)
  click('openStep:2')
  click('setup')
  p.wait_for_function('coach?.quick', timeout=120000)
  p.evaluate('startPractice()')
  step(0)
  for key in ['w','ArrowRight']:
   p.keyboard.down(key);p.wait_for_timeout(680);p.keyboard.up(key);p.wait_for_timeout(1100)
  step(2)
  # Front-loaded checkout step: advance to Map -> PC restock loop
  p.evaluate("coach.step=3;coachSave();renderOnboardPopup()")
  step(3)
  click('菜单');p.locator('.mapPin[data-a="电脑"]').click()
  wait("coach.step>=4")
  wait("modal.open&&page==='电脑'||nearTask('电脑')<.55")
  if not p.evaluate("modal.open"):
   p.wait_for_timeout(900)
   if not p.evaluate("modal.open"):click('task')
  step(5)
  click('buy0');wait('coach?.step>=6')
  if p.evaluate('modal.open'):click('exit')
  click('practice:route')
  wait("nearTask('补货')<.45")
  wait("s.stock[0]>0||s.orders.some(q=>q.arrived)")
  click('task')
  if p.evaluate('s.orders.some(q=>q.arrived)'):p.locator('[data-a^="accept:"]').first.click()
  step(7)
  wait("!awaitDelivery && document.querySelector('[data-a=crate0].practiceFocus')")
  click('crate0');step(8)
  click('practice:route');wait("floor3d.byRack(0)")
  click('bulk');step(9)
  click('经营');step(10)
  click('exit');click('dismissOnboard');wait("d.guideSeen")
  assert not errors,errors
  print('Guided first order OK',flush=True)
 finally:
  if 'p' in globals() and not p.is_closed():
   print(errors)
   print(p.evaluate("()=>[typeof coach!=='undefined'&&coach?.step,window.floor3d?.pose(),document.body.innerText.slice(-300)]"))
   p.screenshot(path='.local/practice41.png')
  if srv:srv.terminate();srv.wait()
