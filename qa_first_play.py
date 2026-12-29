import sys, os, subprocess, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('.local')
out.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 proc=subprocess.Popen([sys.executable,'server.py','--port','18862'],env=dict(os.environ,SHOP_DB=tmp+'/qa.db'))
 try:
  b=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
  p=b.new_page(viewport={'width':844,'height':390},has_touch=True)
  errors=[]
  p.on('pageerror',lambda e:(errors.append(str(e)),print('ERROR',e)))
  p.on('console',lambda m:print(m.text[:180]) if m.type in ('error','warning') else None)
  p.on('response',lambda r:print(r.url,r.status) if r.status>=400 else None)
  c=p.context.new_cdp_session(p)
  c.send('Network.enable')
  c.send('Network.emulateNetworkConditions',dict(offline=False,latency=80,downloadThroughput=625000,uploadThroughput=250000))
  p.goto('http://127.0.0.1:18862/?showcase=1',wait_until='commit')
  p.wait_for_selector('#earlyStore canvas',timeout=10000)
  p.keyboard.down('w')
  p.wait_for_function("firstFloor.pose.z<4.24+(s.scale>=2?6:s.expanded?3:0)",timeout=4000)
  p.keyboard.up('w')
  p.locator('#earlyStock').click()
  assert p.locator('#earlyStore aside').is_visible()
  print('ready, motion+stock',p.evaluate("[performance.getEntriesByName('store-interactive')[0].startTime,performance.now(),firstFloor.pose,document.querySelector('#earlyStore aside').innerText.slice(0,40)]"))
  p.screenshot(path=out/'early.jpg')
  p.locator('#earlyClock').click()
  p.wait_for_function('s.clockSpeed===0',timeout=6000)
  print('pause saved',p.evaluate('performance.now()'))
  c.send('Network.emulateNetworkConditions',dict(offline=False,latency=0,downloadThroughput=-1,uploadThroughput=-1))
  p.wait_for_function('window.floor3d && window.fullShopReady',timeout=45000)
  print('HD pose',p.evaluate('[firstFloor.pose,floor3d.pose()]'))
  assert p.evaluate('Math.abs(firstFloor.pose.z-floor3d.pose()[1])<.02')
  assert not errors,errors
  b.close()
 finally:
  proc.terminate()
  proc.wait()
