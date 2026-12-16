"""Optional Playwright/Edge check, isolated from saved players."""
import os, sys, subprocess, tempfile
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as t,sync_playwright() as pw:
 proc=subprocess.Popen([sys.executable,'server.py','--port','18766'],env=dict(os.environ,SHOP_DB=t+'/test.db'))
 try:
    browser=pw.chromium.launch(channel='msedge',headless=True,args=['--enable-unsafe-swiftshader'])
    errors=[]
    def page(width,height):
        a=browser.new_page(viewport={'width':width,'height':height})
        a.set_default_timeout(20000)
        a.on('pageerror',lambda x:errors.append(str(x)))
        a.goto('http://127.0.0.1:18766')
        a.wait_for_function('window.floor3d && window.floor3d.debug().walkers>0')
        return a
    def click(p,x):p.locator('[data-a="'+x+'"]').first.click()
    a=page(1280,760)
    a.wait_for_timeout(2900)
    a.screenshot(path='preview.png')
    print(a.evaluate('floor3d.debug()'))
    a.keyboard.down('w')
    a.wait_for_function('floor3d.pose()[1]<4')
    a.keyboard.up('w')
    click(a,'edit')
    a.wait_for_timeout(700)
    a.screenshot(path='layout.png')
    a.mouse.move(472,437)
    a.mouse.down()
    a.mouse.move(437,437,steps=4)
    a.mouse.up()
    print(a.evaluate('floor3d.payload()'))
    click(a,'theme')
    click(a,'save')
    a.wait_for_function('s.theme===1 && s.revision===1 && s.layout[0][1]!==-3')
    a.reload()
    a.wait_for_function('window.floor3d && d && s.theme===1 && floor3d.debug().walkers>0')
    click(a,'联机')
    a.select_option('#role',label='整班收银')
    click(a,'post')
    a.wait_for_function('d.team.length===1')
    b=page(844,390)
    click(b,'联机')
    b.check('#long')
    click(b,'match')
    b.wait_for_function('d.work!==null')
    a.wait_for_function('floor3d.debug().peers===1')
    click(a,'rush')
    a.wait_for_function('s.peak>0')
    click(b,'收银')
    a.wait_for_function('s.sold===1')
    click(b,'leave')
    a.wait_for_function('d.cash===928 && d.team.length===0')
    assert b.evaluate('d.cash')==900
    assert not errors,errors
    print('PASS movement, layout, shift, shared presence, rush, wages')
    browser.close()
 finally:
    proc.terminate()
    proc.wait()
