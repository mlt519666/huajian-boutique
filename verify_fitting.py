"""Follow a customer from selection through a fitting, without fast-forwarding."""
from playwright.sync_api import sync_playwright
import subprocess,os,sys,tempfile,time
with tempfile.TemporaryDirectory() as t,sync_playwright() as pw:
 proc=subprocess.Popen([sys.executable,'server.py','--port','18766'],env=dict(os.environ,SHOP_DB=t+'/test.db'))
 try:
    browser=pw.chromium.launch(channel='msedge',headless=True,args=['--enable-unsafe-swiftshader'])
    a=browser.new_page(viewport={'width':1150,'height':721})
    a.on('pageerror',lambda x:print('error',x))
    a.goto('http://127.0.0.1:18766/')
    a.locator('[data-a=setup]').click()
    a.wait_for_function('s.setup')
    a.wait_for_function("window.floor3d && d && floor3d.debug().walkers>0")
    start=time.monotonic()
    seen={}
    states=set()
    while time.monotonic()-start<28:
        states.update(a.evaluate("Object.values(s.trials).map(t=>t.state)"))
        for guest in a.evaluate('floor3d.debug().outfits'):
            i=guest['id']
            record=seen.setdefault(i,[])
            for k in ['held','entered','worn']:
                if guest[k] and k not in record and (k=='entered' or guest['visible']):
                    record.append(k)
                    if k=='worn' and 'held' in record:
                        a.screenshot(path='fitting.png')
        a.wait_for_timeout(240)
    print('outfits',seen,states)
    assert {'left','returning','back'}<=states
    assert any(v==['held','entered','worn'] for v in seen.values())
    browser.close()
 finally:
    proc.terminate()
    proc.wait()
