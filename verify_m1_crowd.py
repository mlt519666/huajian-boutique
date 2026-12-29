import subprocess,sys
from playwright.sync_api import sync_playwright
proc=subprocess.Popen([sys.executable,'-m','http.server','18778','--bind','127.0.0.1','--directory','.local/m1/dist'],stderr=subprocess.DEVNULL)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
  a=b.new_page(viewport={'width':915,'height':412},has_touch=True,is_mobile=True)
  a.set_default_timeout(35000)
  errors=[]
  a.on('pageerror',lambda e: errors.append(str(e)))
  a.on('response',lambda r:print(r.status,r.url) if r.status>=400 else None)
  a.goto('http://127.0.0.1:18778/?showcase=1')
  try:
   a.locator('[data-a=setup]').click()
   a.wait_for_function('s?.setup && window.floor3d')


   a.evaluate("sync({...jobContext(),action:'rush'})")
   a.wait_for_function('s.peak && s.arrivals.length>=10')
   samples=[]
   for _ in range(26):
    a.wait_for_timeout(750)
    samples.append(a.evaluate('floor3d.debug().crowd'))
   peak=max(map(len,samples))
   queue=max(sum('排队' in row[2] for row in sample) for sample in samples)
   print('Samples',len(samples),'visible peak',peak,'queue',queue)
   assert peak>=5 and queue>=3
   assert all(abs(x)<5.05 and z>=-4.5 for sample in samples for x,z,_ in sample)
   assert a.evaluate('s.lost===0 && d.inventoryAudit.balanced')
   assert not errors
  finally:
   print(ascii(errors[:3]))
   a.screenshot(path='.local/queue-b.png')
finally:proc.terminate()
