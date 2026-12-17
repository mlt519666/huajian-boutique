"""Exercise the actual three-dimensional workstations using a fresh browser identity."""
import os,sys,subprocess,tempfile
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as t,sync_playwright() as pw:
 url=os.getenv('DEMO_URL','http://127.0.0.1:18769')
 proc=None
 if not os.getenv('DEMO_URL'):
    proc=subprocess.Popen([sys.executable,'-m','http.server','18769','--bind','127.0.0.1','--directory','.local/fleur-private11/dist'],stderr=subprocess.DEVNULL,env=dict(os.environ,SHOP_DB=t+'/test.db'))
 errors=[]
 try:
    browser=pw.chromium.launch(channel='msedge',headless=True,args=['--enable-unsafe-swiftshader'])
    def page(width,height,target):
        a=browser.new_page(has_touch=True,is_mobile=True,viewport={'width':width,'height':height})
        a.set_default_timeout(30000)
        a.on('pageerror',lambda e:(print('browser error',e,flush=True),errors.append(str(e))))
        a.on('response',lambda r:print('HTTP',r.status,r.url.split('?')[0],flush=True) if r.status>=400 else None)
        a.goto(target)
        a.wait_for_selector('[data-a=setup]')
        a.locator('[data-a=setup]').click()
        a.wait_for_function("s.setup")
        print('loaded',a.title(),flush=True)
        a.wait_for_function("window.floor3d && d && floor3d.debug().walkers>0")
        return a
    def click(a,k):
        btn=a.locator('[data-a="'+k+'"]').first
        if not btn.is_visible():
            if a.evaluate('modal.open'):a.keyboard.press('Escape')
            a.locator('[data-a="菜单"]').click()
        btn.click()
    def go(a,k):
        click(a,k)
        a.wait_for_function("floor3d.work.active() || (target && nearTask(target)<.45)")
        a.wait_for_timeout(1100)
        before=a.evaluate('floor3d.debug()')
        if not a.evaluate('floor3d.work.active()'):a.keyboard.press('e')
        a.wait_for_function('floor3d.work.active()')
        a.wait_for_timeout(380)
        after=a.evaluate('floor3d.debug()')
        assert all(before[key]==after[key] for key in ('yaw','pitch','eye')), (before,after)
        assert not a.evaluate('modal.open')
    def center(a,sel):
        node=a.locator(sel)
        node.wait_for()
        b=node.bounding_box()
        return (b['x']+b['width']/2,b['y']+b['height']/2)
    def drag(a,scan=False,rotate=False):
        a.wait_for_timeout(400)
        x,y=center(a,'.pickRing')
        a.mouse.move(x,y)
        a.mouse.down()
        a.mouse.move(x+12,y-5,steps=2)
        if rotate:a.mouse.wheel(0,100)
        dest=center(a,'.dropRing')
        a.mouse.move(*dest,steps=7)
        a.wait_for_timeout(900 if scan else 140)
        a.mouse.up()
        a.wait_for_timeout(400)
    def pin(a,k):
        a.locator('#pins button,#choices button').filter(has_text=k).first.click()
        a.wait_for_timeout(220)
    def shot(a,name):
        a.wait_for_timeout(450)
        a.screenshot(path=name+'.png')
    a=page(844,390,url)
    a.wait_for_timeout(1400)
    assert a.locator('#pad').is_visible()
    click(a,'轮盘')
    a.locator('#diameter').fill('132')
    x,y=center(a,'#pad')
    a.mouse.move(x,y)
    a.mouse.down()
    a.mouse.move(151,287,steps=6)
    a.mouse.up()
    a.locator('[data-a=saveControls]').tap()
    assert abs(center(a,'#pad')[0]-151)<3
    a.mouse.move(151,287)
    a.mouse.down()
    a.mouse.move(151,240)
    a.wait_for_timeout(420)
    a.mouse.up()
    assert a.evaluate('floor3d.debug().player[2]<4.25')
    shot(a,'controls')
    assert a.evaluate("getComputedStyle(document.querySelector('#pad')).width==='132px'")
    click(a,'电脑')
    a.wait_for_function("target==='电脑' && nearTask(target)<.26")
    a.keyboard.press('e')
    a.wait_for_selector('[data-a=buy0]')
    shot(a,'.local/phoneStore')
    click(a,'buy0')
    a.wait_for_function("s.stock[0]===3")
    a.keyboard.press('Escape')
    go(a,'整理')
    drag(a)
    a.wait_for_function("s.trials[2].state==='tidied' && !floor3d.work.active()")
    click(a,'补货')
    a.wait_for_function("target==='补货' && nearTask(target)<.2")
    a.keyboard.press('e')
    click(a,'crate0')
    a.wait_for_function("!!s.cargo")
    click(a,'task')
    a.wait_for_selector('[data-a=bulk]')
    click(a,'bulk')
    a.wait_for_function('s.shelf[0]===6')
    for n,method,expr in [(0,'qr','68'),(1,'cash','67.4'),(2,'pos','60')]:
        if n:
            click(a,'经营')
            click(a,'定价')
            a.fill('#v0',expr)
            click(a,'price0')
            a.wait_for_function('s.price[0]==='+expr)
            a.keyboard.press('Escape')
        go(a,'收银')
        drag(a)
        a.wait_for_function("document.querySelector('#cue').textContent.includes('扫码枪')")
        drag(a,scan=True)
        if n==1:
            a.wait_for_function('s.ticket?.scanned===1')
            assert a.locator('#terminal').is_hidden()
            drag(a)
            a.wait_for_function("document.querySelector('#cue').textContent.includes('扫码枪')")
            shot(a,'multi')
            drag(a,scan=True)
        a.wait_for_selector('#terminal:not([hidden])')
        assert a.evaluate('s.ticket.method')==method
        shot(a,'.local/'+method)
        if n==1:
            for v in [500,0,500,100,50]:
                a.locator('#undo' if not v else f'.notes button[value="{v}"]').tap()
            assert a.locator('#terminal .gold').is_disabled()
            for v in [1,1]:
                a.locator(f'.notes button[value="{v}"]').tap()
            assert a.locator('#terminal .gold').is_enabled()
            shot(a,'cash')
        else:
            a.fill('#terminal input',expr)
        a.locator('#terminal .gold').tap()
        for j in range(2 if n==1 else 1):
            if n==1 and j==1:shot(a,'bagging')
            drag(a)
            a.wait_for_function(f's.ticket?.packed==={j+1} && s.sold==={n}')
        drag(a)
        a.wait_for_function('s.sold==='+str(n+1))
        assert a.evaluate("floor3d.work.active()==='收银'")
        a.locator('#leaveDesk').click()
        a.wait_for_function('!floor3d.work.active()')
        print(method,'OK',flush=True)
    a.reload()
    a.wait_for_function('window.floor3d && d && s.sold===3 && s.sales===262.8')
    assert abs(center(a,'#pad')[0]-151)<3
    print('reload OK')
    assert not errors,errors
 except Exception:
    p=locals().get('b',locals().get('a'))
    if p:
        print(p.evaluate('[document.body.innerText,window.floor3d?.debug(),window.floor3d?.work.active()]'),flush=True)
        p.screenshot(path='.local/failed.png')
    raise
 finally:
    if proc:proc.terminate();proc.wait()
