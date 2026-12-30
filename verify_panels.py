"""Responsive smoke checks on isolated full-store saves."""
from pathlib import Path
import os,subprocess,sys,tempfile,time
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
cmd="""import server,os
from unittest.mock import patch
server.init()
os.chdir(server.ROOT/'public')
draws=iter([9999,0,0])
with patch.object(server.secrets,'randbelow',lambda stop:next(draws,0) if stop==10000 else 0):
 server.ThreadingHTTPServer(('127.0.0.1',8799),server.Handler).serve_forever()
"""
with tempfile.TemporaryDirectory() as tmp:
 srv=subprocess.Popen([sys.executable,'-c',cmd],env={**os.environ,'SHOP_DB':str(Path(tmp)/'play.sqlite')},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  time.sleep(1)
  with sync_playwright() as pw:
   b=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
   page=b.new_page(viewport={'width':1080,'height':620},has_touch=True)
   page.set_default_timeout(40000)
   errors=[]
   page.on('pageerror',lambda e:(errors.append(str(e)),print('pageerror',e)))

   page.goto('http://127.0.0.1:8799/?showcase=1&v=36')
   page.wait_for_function('window.floor3d&&s?.scale===2')
   for width,height in [(360,780),(844,390),(1280,820)]:
    page.set_viewport_size(dict(width=width,height=height))
    checks=page.evaluate('''()=>{
      const issues=[]
      for(const a of 'floors staff commissions fashion_show ambiance 时间 经营 audio self_checkout poster 推销 gacha photo serve_tea service_desk 剧情 perks 关店 帮助 guide account 联机 分店 showcaseConfirm 商城 电脑'.split(' ')){
       openPage(a)
       const box=document.querySelector('#panel')
       if(!modal.open||box.dataset.view!==a)issues.push([a,'missing'])
       if(modal.scrollWidth>modal.clientWidth+1)issues.push([a,modal.scrollWidth-modal.clientWidth,[...box.querySelectorAll('*')].filter(n=>n.getBoundingClientRect().right>modal.getBoundingClientRect().right).slice(0,2).map(n=>n.className)])
       for(const btn of box.querySelectorAll('button'))if(btn.clientWidth&&btn.scrollWidth>btn.clientWidth+2)issues.push([a,btn.textContent.slice(0,14),btn.scrollWidth-btn.clientWidth])
       modal.close()
      }
      openPage('floors')
      return issues
    }''')
    print(width,checks[:30])
    page.screenshot(path=str(root/'.local'/('floors'+str(width)+'.png')))
    if width<height:
     assert page.locator('#rotateGate').is_visible()
     page.evaluate('modal.close()')
     errors.extend(checks)
     continue
    if width==1280:
     for name,key in [('staff1280','staff'),('coop1280','联机'),('branch1280','分店'),('manage1280','经营'),('mkt1280','商城')]:
      page.evaluate(f"openPage({key!r})")
      page.screenshot(path=str(root/'.local'/(name+'.png')))
     page.evaluate("openPage('floors')")
    assert page.locator('.elvInfo small').first.is_visible()
    page.locator('[data-a="pickFloorTab:b1"]').click()
    assert page.locator('[data-a="pickFloorTab:b1"]').evaluate("e=>e.classList.contains('picked')")
    page.evaluate('modal.close()')
    errors.extend(checks)
   assert not errors, errors[:10]
   b.close()
 finally:
  srv.terminate();srv.wait()
