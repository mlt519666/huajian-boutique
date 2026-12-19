import subprocess,sys
from playwright.sync_api import sync_playwright
proc=subprocess.Popen([sys.executable,'-m','http.server','18777','--bind','127.0.0.1','--directory','.local/m1/dist'],stderr=subprocess.DEVNULL)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
  a=b.new_page(viewport={'width':915,'height':412},has_touch=True,is_mobile=True)
  a.set_default_timeout(12000)
  errors=[]
  a.on('pageerror',lambda e: errors.append(str(e)))
  a.on('response',lambda r:print(r.status,r.url) if r.status>=400 else None)
  import os
  a.goto(os.getenv('GAME_URL','http://127.0.0.1:18777/'))
  try:
   a.locator('[data-a=setup]').click()
   a.wait_for_function('s?.setup && window.floor3d')


   def click(k):
    a.locator('[data-a="'+k+'"]').first.click()
   a.evaluate("floor3d.pose=()=>[.68,-2.5,0];atTask('电脑')")
   click('pcDept:-2')
   click('buy0')
   a.wait_for_function("s.orders.length===1")
   click('orderLog')
   a.locator('[data-a^="askVoid:"]').click()
   a.locator('[data-a^="voidOrder:"]').click()
   a.wait_for_function("s.orders.length===0 && d.cash===870.8")
   print('Cancellation OK',flush=True)
   click('backDesk')
   a.locator('#qty0').fill('18')
   click('buy0')
   a.wait_for_function('s.orders.length===1 && s.orders[0].qty===18')
   a.evaluate("modal.close();sync({...jobContext(),action:'close'})")
   a.wait_for_function('s.closed && modal.open')
   assert a.evaluate('s.bill.fees===9.2 && s.bill.cost===0 && s.bill.net===-89.2')
   click('open')
   a.wait_for_function('s.day===2')
   a.evaluate("floor3d.pose=()=>[0,4.25,0];atTask('补货')")
   a.locator('[data-a^="accept:"]').click()
   a.wait_for_function('s.stock[0]===15 && d.inventoryAudit.balanced && d.cash===331.8')
   a.evaluate("modal.close();openPage('经营')")
   a.locator('.cashLog summary').click()
   assert '91.8' in a.locator('.cashLog').inner_text()
   a.reload()
   a.wait_for_function('s?.stock[0]===15 && s.books.entries.length===1 && d.cash===331.8')
   assert not errors
   print('Receipt, refund, audit, ledger and reload OK')
  finally:
   print(ascii(errors[:3]))
   a.screenshot(path='.local/orders-b.png')
finally:proc.terminate()
