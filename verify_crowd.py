from playwright.sync_api import sync_playwright
import subprocess,os,sys,tempfile,time,math
with tempfile.TemporaryDirectory() as t,sync_playwright() as pw:
 proc=subprocess.Popen([sys.executable,'server.py','--port','18768'],env=dict(os.environ,SHOP_DB=t+'/test.db'))
 try:
    browser=pw.chromium.launch(channel='msedge',headless=True,args=['--enable-unsafe-swiftshader'])
    a=browser.new_page(viewport={'width':1024,'height':680})
    a.set_default_timeout(12000)
    a.on('pageerror',lambda x:print('error',x))
    import socket
    for _ in range(100):
        try:
            with socket.create_connection(('127.0.0.1',18768),timeout=.25):break
        except OSError:time.sleep(.1)
    a.goto('http://127.0.0.1:18768')
    a.locator('[data-a=setup]').click()
    a.wait_for_function('s.setup')
    a.locator('[data-a=菜单]').click()
    a.locator('[data-a="rush"]').click()

    start=time.monotonic()
    samples=[]
    while time.monotonic()-start<32:
        a.wait_for_timeout(500)
        c=a.evaluate('floor3d.debug().crowd')
        distances=[math.dist(p[:2],q[:2]) for i,p in enumerate(c) for q in c[i+1:]]
        samples.append((len(c),min(distances,default=10)))
    assert samples and max(n for n,_ in samples)>4
    print('samples',len(samples),'peak',max(samples),'closest',min(v for _,v in samples),'below 0.35',sum(v<.35 for _,v in samples))
    print(c)
    browser.close()
 finally:
    proc.terminate()
    proc.wait()
