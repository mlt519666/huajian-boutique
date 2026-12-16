"""Exercise the actual three-dimensional workstations using a fresh browser identity."""
import os,sys,subprocess,tempfile
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as t,sync_playwright() as pw:
 url=os.getenv('DEMO_URL','http://127.0.0.1:18765')
 proc=None
 if not os.getenv('DEMO_URL'):
    proc=subprocess.Popen([sys.executable,'server.py','--port','18765'],env=dict(os.environ,SHOP_DB=t+'/test.db'))
 errors=[]
 try:
    browser=pw.chromium.launch(channel='msedge',headless=True,args=['--enable-unsafe-swiftshader'])
    def page(width,height,target):
        a=browser.new_page(viewport={'width':width,'height':height})
        a.set_default_timeout(14000)
        a.on('pageerror',lambda e:(print('browser error',e,flush=True),errors.append(str(e))))
        a.goto(target)
        a.wait_for_function("window.floor3d && d && floor3d.debug().walkers>0")
        return a
    def click(a,k):a.locator('[data-a="'+k+'"]').first.click()
    def go(a,k):
        click(a,k)
        a.wait_for_function("floor3d.work.active() || (target && nearTask(target)<.5)")
        if not a.evaluate("floor3d.work.active()"):a.keyboard.press('e')
        a.wait_for_function('floor3d.work.active()')
        assert not a.evaluate('modal.open')
    def pin(a,k):
        a.locator('#pins button,#choices button').filter(has_text=k).first.click()
        a.wait_for_timeout(220)
    def shot(a,name):
        a.wait_for_timeout(450)
        a.screenshot(path=name+'.png')
    a=page(1280,760,url)
    a.wait_for_timeout(2700)
    shot(a,'preview')
    go(a,'裁剪')
    pin(a,'交谈')
    shot(a,'tailor')
    pin(a,'接过衣服')
    pin(a,'放入机台')
    pin(a,'改裤长')
    assert a.evaluate('!s.cut')
    pin(a,'改腰围')
    pin(a,'交还衣物')
    a.wait_for_function('s.cut && d.cash===935')
    print('tailor OK',flush=True)
    go(a,'补货')
    pin(a,'桃花短衫')
    a.wait_for_function('!!s.cargo')
    go(a,'task')
    for k in ['撕开封条','打开后盖','打开前盖']:pin(a,k)
    a.wait_for_function('s.cargo.opened')
    shot(a,'cargo')
    for n in [2,1,0]:
        pin(a,'拿起桃花')
        pin(a,'挂上衣杆')
        a.wait_for_function('(s.cargo?.left||0)==='+str(n))
    assert a.evaluate('s.shelf[0]===6 && s.stock[0]===1')
    print('cargo OK',flush=True)
    go(a,'设计')
    pin(a,'素面')
    shot(a,'design')
    pin(a,'送入机台')
    pin(a,'确认上新')
    a.wait_for_function('s.designs[0]?.pattern===1')
    print('design OK',flush=True)
    click(a,'联机')
    a.select_option('#role',label='整班收银')
    click(a,'post')
    a.wait_for_function('d.team.length===1')
    b=page(930,510,a.url)
    click(b,'联机')
    b.check('#long')
    click(b,'match')
    b.wait_for_function('d.work!==null')
    b.bring_to_front()
    go(b,'task')
    pin(b,'接过商品')
    shot(b,'checkout')
    for k in ['拿扫码枪','扫描条码','拿起衣物','放进纸袋','交袋收款']:pin(b,k)
    b.wait_for_function('s.sold===1&&d.cash===900')
    click(b,'leave')
    b.wait_for_function('!d.work')
    a.bring_to_front()
    a.wait_for_function('d.cash===983 && d.team.length===0')
    print('checkout OK',flush=True)
    assert not errors,errors
 except Exception:
    p=locals().get('b',locals().get('a'))
    if p:
        print(p.evaluate('[document.body.innerText,window.floor3d?.debug(),window.floor3d?.work.active()]'),flush=True)
        p.screenshot(path='.local/failed.png')
    raise
 finally:
    if proc:proc.terminate();proc.wait()
