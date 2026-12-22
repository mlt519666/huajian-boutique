import tempfile,subprocess,sys,time,os
from playwright.sync_api import sync_playwright
from pathlib import Path
remote='--remote' in sys.argv
with tempfile.TemporaryDirectory() as t,sync_playwright() as pw:
 srv=None if remote else subprocess.Popen([sys.executable,'server.py','--port','18648'],env=dict(os.environ,SHOP_DB=t+'/t.sqlite'),stderr=subprocess.DEVNULL)
 try:
  b=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
  p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
  errors=[];parts=[];failed=set()
  p.on('pageerror',lambda e:(errors.append(str(e)),print(str(e)[:120],flush=True)))
  def intercept(route):
   path=route.request.url.split('/',3)[3]
   if path in ('auth/me','api') and path not in failed:
    failed.add(path)
    return route.abort()
   if path.startswith('parts/'):
    parts.append(path)
    if '--continue' in sys.argv and path==parts[0] and parts.count(path)<=3:return route.abort()
    if len(parts)==1:return route.fulfill(body='incomplete')
    if len(parts)==2:return route.abort()
   if not remote and (path.startswith('parts/') or path=='go'):return route.fulfill(path='.local/pages43/'+('go.html' if path=='go' else path))
   route.continue_()
  p.route('**/*',intercept)
  time.sleep(1)
  p.goto(('https://yizhuang-play43.pages.dev' if remote else 'http://127.0.0.1:18648')+'/go',wait_until='domcontentloaded')
  if '--continue' in sys.argv:
   p.get_by_role('button',name='继续下载').click(timeout=80000)
  p.wait_for_function('window.floor3d&&modal.open',timeout=85000)
  assert len(failed)==2
  print('Recovered auth, save and two failed parts',len(parts),flush=True)
  assert parts.count(parts[0])>=2 and parts.count(parts[1])>=2
  p.locator('[data-a=quickStart]').tap()
  p.wait_for_function('s.setup&&d.cash===880')
  pid=p.evaluate('d.pid')
  parts.clear()
  p.reload(wait_until='domcontentloaded')
  p.wait_for_function('window.floor3d&&s?.setup',timeout=50000)
  assert p.evaluate('d.pid')==pid and not parts and not errors,(len(parts),errors)
  print('Reload retained game without requesting any parts')
  b.close()
 finally:
  if srv:srv.terminate()
