"""Exercise the actual three-dimensional workstations using a fresh browser identity."""
import os,sys,subprocess,tempfile
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as t,sync_playwright() as pw:
 url=os.getenv('DEMO_URL','http://127.0.0.1:18764')
 proc=None
 if not os.getenv('DEMO_URL'):
    proc=subprocess.Popen([sys.executable,'-m','http.server','18764','--bind','127.0.0.1','--directory','.local/fleur-private06/dist'],env=dict(os.environ,SHOP_DB=t+'/test.db'))
 errors=[]
 try:
    browser=pw.chromium.launch(channel='msedge',headless=True,args=['--enable-unsafe-swiftshader'])
    def page(width,height,target):
        a=browser.new_page(viewport={'width':width,'height':height})
        a.set_default_timeout(30000)
        a.on('pageerror',lambda e:(print('browser error',e,flush=True),errors.append(str(e))))
        a.goto(target)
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
        if not a.evaluate('floor3d.work.active()'):a.keyboard.press('e')
        a.wait_for_function('floor3d.work.active()')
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
        a.screenshot(path='.local/private-'+name+'.png')
    a=page(1280,760,url)
    a.wait_for_timeout(2700)
    shot(a,'preview')
    click(a,'街道')
    a.wait_for_function('Number(floor3d.pose()[1])>8')
    a.wait_for_timeout(1500)
    shot(a,'street')
    go(a,'裁剪')
    pin(a,'交谈')
    shot(a,'tailor')
    drag(a)
    pin(a,'改裤长')
    assert a.evaluate('!s.cut')
    pin(a,'改腰围')
    drag(a)
    a.wait_for_function('s.cut && d.cash===935')
    print('tailor OK',flush=True)
    go(a,'补货')
    shot(a,'.local/packages')
    a.mouse.move(417,380)
    a.mouse.down()
    a.mouse.move(*center(a,'.dropRing'),steps=7)
    a.mouse.up()
    a.wait_for_function('!!s.cargo')
    go(a,'task')
    for n in range(3):drag(a)
    a.wait_for_function('s.cargo.opened')
    shot(a,'cargo')
    x,y=center(a,'.pickRing')
    a.mouse.move(x,y)
    a.mouse.down()
    a.mouse.move(x+90,y-45,steps=4)
    a.mouse.up()
    a.wait_for_timeout(350)
    assert a.evaluate('s.cargo.left===3 && s.shelf[0]===3')
    a.mouse.move(x,y)
    a.mouse.down()
    a.mouse.move(x-40,y-80,steps=4)
    a.mouse.wheel(0,55)
    a.evaluate("window.dispatchEvent(new Event('blur'))")
    a.mouse.up()
    assert a.evaluate('s.cargo.left===3')

    for n in [2,1,0]:
        drag(a,rotate=True)
        a.wait_for_function('(s.cargo?.left||0)==='+str(n))
    assert a.evaluate('s.shelf[0]===6 && s.stock[0]===1')
    print('cargo OK',flush=True)
    go(a,'设计')
    pin(a,'素面')
    shot(a,'design')
    drag(a)
    pin(a,'确认上新')
    a.wait_for_function('s.designs[0]?.pattern===1')
    print('design OK',flush=True)
    go(a,'收银')
    drag(a)
    drag(a,scan=True)
    a.wait_for_function('!!s.ticket')
    drag(a)
    drag(a)
    a.wait_for_function('s.sold===1&&d.cash===1003')
    a.reload()
    a.wait_for_function('window.floor3d && d && d.cash===1003 && s.shelf[0]===5 && s.cut')
    print('private checkout & reload OK')
    assert not errors,errors
 except Exception:
    p=locals().get('b',locals().get('a'))
    if p:
        print(p.evaluate('[document.body.innerText,window.floor3d?.debug(),window.floor3d?.work.active()]'),flush=True)
        p.screenshot(path='.local/failed.png')
    raise
 finally:
    if proc:proc.terminate();proc.wait()
