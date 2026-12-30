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
   out=root/'docs/frontend-review-2026-12-29'
   for w,h in [(844,390),(1280,720)]:
    page.set_viewport_size(dict(width=w,height=h))
    page.evaluate("openPage('staff')")
    page.locator('#seeJobs').click()
    assert page.locator('[data-a="hireStaff:cashier"]').is_visible()
    print(page.evaluate("[s.staff.length,document.querySelectorAll('[data-profile]').length]"))
    for key in ['job-cashier','job-tailor']:
     page.locator('[data-profile='+key+']').click()
     assert page.locator('.hireTile:visible').count()==1
    page.locator('[data-profile]').first.click()
    page.wait_for_timeout(400)
    if w==1280:page.screenshot(path=out/'r4-staff.jpg')
    page.evaluate("modal.close()")
    for k,name in [('收银','cash'),('裁剪','alter'),('设计','design'),('装修','build')]:
     page.evaluate("k=>floor3d.teleport(...({收银:[0,-2.05,0,-3.38],裁剪:[-3.65,-2.35,-3.65,-3.8],设计:[3.5,3.32,4.87,3.32],装修:[0,3,0,-3]})[k])",k)
     page.evaluate("a=>a==='装修'?floor3d.edit():floor3d.work.begin(a)",k)
     page.wait_for_timeout(2400)
     assert page.evaluate("()=>{let el=document.querySelector('.editing #buildTray,.working #deskTray');return el.clientWidth>=176&&el.clientWidth>=el.scrollWidth}")
     if k!='装修':assert page.locator('.pickRing').count()>0
     print(w,k,page.evaluate("()=>{let el=document.querySelector('.editing #buildTray,.working #deskTray');return [el?.clientWidth,el?.scrollWidth,el?.innerText.slice(0,70),document.querySelectorAll('.pickRing').length]}"))
     if w==1280:page.screenshot(path=out/('r4-'+name+'.jpg'))
     page.evaluate("if(document.body.classList.contains('editing'))floor3d.revert?.();document.body.classList.remove('editing');floor3d.work.close()")
   page.evaluate("s.staff=[];openPage('staff')")
   assert page.locator('[data-a="hireStaff:cashier"]').is_visible()
   page.locator('[data-profile=job-tailor]').click()
   assert page.evaluate("s.staff.length===0")
   assert not errors,errors
 finally:
  srv.terminate();srv.wait()
