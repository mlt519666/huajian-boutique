import subprocess,sys
from playwright.sync_api import sync_playwright
import os,tempfile
mode=sys.argv[1] if len(sys.argv)>1 else 'single'
port={'single':18772,'private':18783,'server':18784}[mode]
tmp=tempfile.TemporaryDirectory()
args=['server.py','--port',str(port)] if mode=='server' else ['-m','http.server',str(port),'--bind','127.0.0.1','--directory','.local/m1/dist' if mode=='single' else '.local/fleur-private11/dist']
proc=subprocess.Popen([sys.executable,*args],env=dict(os.environ,SHOP_DB=tmp.name+'/test.db'),stderr=subprocess.DEVNULL)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
  a=b.new_page(viewport={'width':915,'height':412},has_touch=True,is_mobile=True)
  a.set_default_timeout(50000)
  errors=[]
  a.on('pageerror',lambda e: errors.append(str(e)))
  a.on('response',lambda r:print(r.status,r.url) if r.status>=400 else None)
  a.goto(f'http://127.0.0.1:{port}/')
  try:
   a.locator('[data-a=setup]').click()
   a.wait_for_function('s?.setup && window.floor3d')
   a.wait_for_function("floor3d.debug().walkers>0")
   a.locator('[data-a="菜单"]').click()
   a.locator('[data-a="轮盘"]').first.click()
   a.locator('#diameter').fill('132')
   a.locator('[data-a=saveControls]').click()
   assert a.evaluate("getComputedStyle(document.querySelector('#pad')).width==='132px'")
   a.mouse.move(490,210)
   a.mouse.wheel(0,-220)
   a.wait_for_timeout(600)
   print(a.evaluate('[d.cash,s.shelf,d.inventoryAudit.balanced,floor3d.fov(),floor3d.pose()]'))
   assert a.evaluate('d.inventoryAudit.balanced && d.cash===880 && floor3d.fov()===70')
   start=a.evaluate('floor3d.pose()')
   a.keyboard.down('w')
   a.wait_for_timeout(950)
   a.keyboard.up('w')
   print(a.evaluate('floor3d.pose()'))
   assert start!=a.evaluate('floor3d.pose()')
   a.reload()
   a.wait_for_function('s?.setup && window.floor3d')
   assert a.evaluate("getComputedStyle(document.querySelector('#pad')).width==='132px'")
   assert a.evaluate('d.cash===880 && floor3d.fov()===70') and not errors
   # Stub only the station coordinates. Use real UI, storage and game clock.
   a.evaluate("floor3d.pose=()=>[.68,-2.5,0];atTask('电脑')")
   if mode=='single':
    a.locator('[data-a="pcDept:-2"]').click()
    assert '91.8' in a.locator('.orderLabel').inner_text()
    a.locator('[data-a="pcDept:-1"]').click()
   # Simulate a pending status poll during checkout and a second click.
   a.evaluate("busy=true;const b=document.querySelector('[data-a=buy0]');b.click();b.click();setTimeout(()=>busy=false,150)")
   a.wait_for_function('d.cash===778 && (d.inventoryAudit.transit===3 || s.orders.length===1)')
   a.evaluate("modal.close();floor3d.pose=()=>[0,4.25,0];atTask('补货')")
   if mode=='server':
    a.wait_for_function('s.stock[0]===3 && !s.orders.length',timeout=22000)
    a.evaluate("atTask('补货')")
   else:
    a.wait_for_function('s.orders[0]?.arrived && s.stock[0]===0',timeout=22000)
    a.locator('[data-a^="accept:"]').click()
    a.wait_for_function('s.stock[0]===3 && !s.orders.length')
   a.locator('[data-a=crate0]').click()
   a.wait_for_function('s.cargo?.left===3 && d.inventoryAudit.balanced')
   a.reload()
   a.wait_for_function('s?.cargo?.left===3 && d.cash===778 && d.inventoryAudit.balanced')
   assert not errors
   print(f'M1-B ({mode}) order, delivery, acceptance, pickup and reload OK')
  finally:
   print(errors[:3])
   a.screenshot(path=f'.local/m1-{mode}.png')
finally:
 proc.terminate();proc.wait();tmp.cleanup()
