from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge')
 a=b.new_page(viewport={'width':1440,'height':900})
 errors=[]
 a.on('pageerror',lambda e:errors.append(str(e)))
 a.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
 a.goto(sys.argv[1] if len(sys.argv)>1 else Path('docs/frontend-review-2026-12-29/R6.html').resolve().as_uri())
 print(errors,flush=True)

 a.set_default_timeout(14000)
 for k in 'G1 G2 G3 G4 G5 G6 G7 G8 O1 O2 O3 O4 O5 O6 O7 O8'.split():
  a.evaluate('k=>location.hash=k',k)
  a.wait_for_function('k=>document.querySelector("h1").textContent.startsWith(k)',arg=k)
  if k=='O4':
   a.locator('#extra button').first.click()
   a.locator('input').press('ArrowRight')
  if k in ['G2','G4','G6','O3','O4','O5','O6','O7','O8']:
   a.locator('#grid').click()
   a.wait_for_function("[...document.querySelectorAll('#image img')].every(x=>x.naturalWidth>0)")
   assert a.locator('#image figure').count()==4
   if k=='O8':assert a.locator('#image .motion').count()==3
   a.locator('#image img').first.click()
   a.keyboard.press('ArrowRight')
   a.keyboard.press('Escape')
   a.locator('.choice').first.click()
  else:
   a.wait_for_function("document.querySelector('#image img').naturalWidth>0")
  a.set_viewport_size({'width':390,'height':844})
  assert a.evaluate('document.documentElement.scrollWidth<=390'),k
  a.set_viewport_size({'width':1440,'height':900})
 a.reload()
 assert a.locator('#progress').inner_text().startswith('9 / 9')
 a.select_option('#who','2')
 assert a.locator('#progress').inner_text().startswith('0 / 9')
 a.select_option('#who','1')
 print(a.locator('#progress').inner_text(),errors)
 with a.expect_download() as file:a.locator('#save').click()
 result=file.value.path().read_text('utf8')
 assert len(result.splitlines())==18
 assert not errors
