from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('requestfailed',lambda req:errors.append(req.url[:84]))
 p.goto(next(Path('..').resolve().glob('*M4.5*html')).as_uri(),wait_until='domcontentloaded')
 p.wait_for_function('window.floor3d&&modal.open',timeout=35000)
 p.locator('[data-a=quickStart]').tap()
 p.wait_for_function('s.setup&&coach')
 print(p.evaluate('[d.cash,coach.step]'),flush=True)
 p.reload()
 p.wait_for_function('window.floor3d&&s?.setup')
 assert p.evaluate('s.setup && d.cash===880')
 assert p.locator('[data-field=lab],#rehearsal').count()==0
 p.evaluate("openPage('guide')")
 p.locator('[data-field=store]').tap()
 p.wait_for_function('!modal.open&&coach?.step===2')
 assert not errors,errors
 print('Offline save, return to real store and no failed requests OK')
 b.close()
