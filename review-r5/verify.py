from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge')
 a=b.new_page(viewport={'width':1440,'height':900})
 errors=[]
 a.on('pageerror',lambda e:errors.append(str(e)))
 a.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
 a.goto(sys.argv[1] if len(sys.argv)>1 else Path('docs/frontend-review-2026-12-29/R5.html').resolve().as_uri())
 print(errors,flush=True)

 a.set_default_timeout(14000)
 for k in 'G1 G2 G3 G4 G5 G6 G7 G8 O1 O2 O3 O4 O5 O6 O7 O8'.split():
  a.evaluate('k=>location.hash=k',k)
  a.wait_for_function('k=>document.querySelector("h1").textContent.startsWith(k)',arg=k)
  if k=='O4':
   a.locator('#extra button').first.click()
   a.locator('input').press('ArrowRight')
  if k=='O8':
   a.locator('#extra button').first.click()
   a.locator('.demo').wait_for()
  if k!='O2':a.locator('#grid').click()
  a.wait_for_function("[...document.querySelectorAll('#image img')].every(x=>x.naturalWidth>0)")
  if k not in ['G3','O2']:
   assert a.locator('#image img').count()==4
   a.locator('#image img').first.click()
   a.keyboard.press('ArrowRight')
   a.keyboard.press('Escape')
   a.locator('.choice').first.click()
  a.set_viewport_size({'width':390,'height':844})
  assert a.evaluate('document.documentElement.scrollWidth<=390'),k
  a.set_viewport_size({'width':1440,'height':900})
 a.reload()
 print(a.locator('#progress').inner_text(),errors)
 with a.expect_download() as file:a.locator('#save').click()
 print(len(file.value.path().read_text('utf8').splitlines()))
 assert not errors

