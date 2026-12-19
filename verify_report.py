import subprocess,sys
from playwright.sync_api import sync_playwright
proc=subprocess.Popen([sys.executable,'-m','http.server','18776','--bind','127.0.0.1','--directory','.local/m1/dist'],stderr=subprocess.DEVNULL)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
  a=b.new_page(viewport={'width':915,'height':412},has_touch=True,is_mobile=True)
  a.set_default_timeout(12000)
  errors=[]
  a.on('pageerror',lambda e: errors.append(str(e)))
  a.on('response',lambda r:print(r.status,r.url) if r.status>=400 else None)
  a.goto('http://127.0.0.1:18776/?showcase=1')
  try:
   a.locator('[data-a=setup]').click()
   a.wait_for_function('s?.setup && window.floor3d')

   a.evaluate("sync({...jobContext(),action:'close'})")
   a.wait_for_function("s.closed && document.querySelector('#panel').innerText.includes('现金流')")
   assert a.evaluate("s.bill.cashClose===800 && s.bill.net===-80 && s.bill.audit.balanced")
   assert a.locator('#panel').get_by_text('库存资产 · 按成本计价').is_visible()
   a.locator('[data-a=open]').click()
   a.wait_for_function('s.day===2')
   assert a.evaluate('s.books.cash===800 && s.bill.cashClose===800')
   assert not errors
   print('Daily report OK')
  finally:
   print(errors[:3])
finally: proc.terminate()
