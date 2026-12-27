"""Exercise portrait blocking and landscape resizing without changing any existing shop."""
import os, subprocess, sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    root = sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:18784/'
    proc = None if len(sys.argv)>1 else subprocess.Popen(
        [sys.executable,'server.py','--port','18784'],env=dict(os.environ,SHOP_DB=tmp+'/review.sqlite'))
    try:
        b=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
        out=Path('.local')/('live-wide' if not proc else 'wide')
        out.mkdir(exist_ok=True,parents=True)
        errors=[]
        for touch,views in [(True,[(568,320),(667,375),(844,390),(1024,768),(1180,820)]),
                            (False,[(1280,720),(1920,1080)])]:
            p=b.new_page(viewport=dict(width=390,height=844),has_touch=touch,is_mobile=touch)
            p.set_default_timeout(90000)
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('response',lambda r:errors.append((r.status,r.url.split('?')[0])) if r.status>=400 else None)
            p.goto(root+'?fresh=1',wait_until='domcontentloaded')
            p.wait_for_function('window.floor3d && modal.open && document.querySelector("#rotateGate[open]")')
            p.keyboard.press('Escape')
            assert p.locator('#rotateGate').is_visible() and not p.locator('.openCardA').is_visible()
            p.screenshot(path=out/'rotate.png')
            for w,h in views:
                p.set_viewport_size(dict(width=w,height=h))
                p.locator('[data-a=quickStart]').wait_for()
                p.wait_for_timeout(250)
                print('login',w,p.evaluate('[modal.clientWidth,modal.scrollWidth,document.querySelector("[data-a=quickStart]").getBoundingClientRect().bottom]'),flush=True)
                assert p.evaluate('modal.scrollWidth<=modal.clientWidth+1 && document.querySelector("[data-a=quickStart]").getBoundingClientRect().bottom<=modal.getBoundingClientRect().bottom')
                p.screenshot(path=out/f'login{w}.jpg')
            p.locator('[data-a=quickStart]').click()
            p.wait_for_function('s.setup && !modal.open && document.querySelector(".hudCluster")')
            for w,h in views:
                p.set_viewport_size(dict(width=h,height=w))
                p.locator('#rotateGate').wait_for()
                assert not p.locator('#head').is_visible()
                p.set_viewport_size(dict(width=w,height=h))
                p.locator('#rotateGate').wait_for(state='detached')
                p.wait_for_timeout(480)
                p.screenshot(path=out/f'shop{w}.jpg')
                issues=p.evaluate('''()=>['#world','#pad','#head .hudCash','#opsBtn','#head [data-a=菜单]','#onboardPopup'].filter(q=>{
                  const el=document.querySelector(q),r=el.getBoundingClientRect()
                  return !r.width||r.left< -1||r.top< -1||r.right>innerWidth+1||r.bottom>innerHeight+1||el.scrollWidth>el.clientWidth+2
                })''')
                print('shop',w,issues,flush=True)
                assert not issues
            p.locator('#opsBtn').click()
            p.locator('#opsDrawer [data-a=staff]').click()
            p.locator('img.staffPortrait').first.wait_for()
            assert p.evaluate('modal.scrollWidth<=modal.clientWidth+1')
            p.close()
        assert not errors,errors
        b.close()
        print('LANDSCAPE_OK')
    finally:
        if proc:proc.terminate();proc.wait()
