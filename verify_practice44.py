"""Standalone training is available before registration and survives reload."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge')
 p=b.new_page(viewport={'width':360,'height':740},has_touch=True,is_mobile=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 remote='--remote' in sys.argv
 if remote:
  p.goto('https://tinyurl.com/2adoa6n5',timeout=65000,wait_until='domcontentloaded')
  assert p.url.startswith('https://yizhuang-play43.pages.dev/') and 'M4.4' in p.title(),p.title()
  print('Redirect reached M4.4',flush=True)
  p=b.new_page(viewport={'width':360,'height':740},has_touch=True,is_mobile=True)
  p.on('pageerror',lambda e:errors.append(str(e)))
 url='https://yizhuang-play43.pages.dev/manual.html' if remote else Path('public/manual.html').resolve().as_uri()
 p.goto(url+'#practice',timeout=65000,wait_until='domcontentloaded')
 def tap(a):p.locator('[data-lab="'+a+'"]').tap(timeout=10000)
 def title():return p.locator('#rehearsal h3').inner_text(timeout=6000)
 assert title()=='找到收银台'
 tap('c2');tap('ok')
 assert title()=='留足日薪'
 p.reload(wait_until='domcontentloaded')
 assert title()=='留足日薪'
 tap('back');assert title()=='选对岗位'
 tap('c3')
 for _ in range(5):tap('ok')
 assert title()=='找到收银台'
 tap('pause')
 p.locator('[data-field=lab]').tap()
 assert title()=='找到收银台'
 assert not errors,errors
 print('Direct practice, chapter selection, reload, pause, replay and unfinished steps OK')
 b.close()
