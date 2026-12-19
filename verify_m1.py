import subprocess,sys
from playwright.sync_api import sync_playwright
proc=subprocess.Popen([sys.executable,'-m','http.server','18772','--bind','127.0.0.1','--directory','.local/m1/dist'],stderr=subprocess.DEVNULL)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
  a=b.new_page(viewport={'width':915,'height':412},has_touch=True,is_mobile=True)
  a.set_default_timeout(12000)
  errors=[]
  a.on('pageerror',lambda e: errors.append(str(e)))
  a.on('response',lambda r:print(r.status,r.url) if r.status>=400 else None)
  a.goto('http://127.0.0.1:18772/?showcase=1')
  try:
   a.locator('[data-a=setup]').click()
   a.wait_for_function('s?.setup && window.floor3d')
   a.mouse.move(490,210)
   a.mouse.wheel(0,-220)
   a.wait_for_timeout(600)
   print(a.evaluate('[d.cash,s.shelf,d.inventoryAudit,floor3d.zoomPct(),floor3d.pose()]'))
   assert a.evaluate('d.inventoryAudit.balanced && d.cash===880 && floor3d.zoomPct()===105')
   start=a.evaluate('floor3d.pose()')
   a.keyboard.down('w')
   a.wait_for_timeout(950)
   a.keyboard.up('w')
   print(a.evaluate('floor3d.pose()'))
   assert start!=a.evaluate('floor3d.pose()')
   a.reload()
   a.wait_for_function('s?.setup && window.floor3d')
   assert a.evaluate('d.cash===880 && floor3d.zoomPct()===105') and not errors
  finally:
   print(errors[:3])
   a.screenshot(path='.local/m1.png')
finally: proc.terminate()
