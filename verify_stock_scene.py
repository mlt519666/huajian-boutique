"""Render the same six-skirt queue against a selected scene revision. Local fixture only."""
import base64, os, sys, tempfile, subprocess, socket
from pathlib import Path
from playwright.sync_api import sync_playwright

probe = '''
window.railProbe=(n)=>{
 const snap=structuredClone(d)
 snap.shop.shelf[1]=n
 snap.shop.arrivals=Array.from({length:6},(_,i)=>snap.now-60+i)
 snap.shoppingPlans=Array.from({length:6},()=>[1])
 actions.update(snap)
 for(let i=0;i<4;i++)animatePeople(.016)
 const debug=actions.debug()
 camera.position.set(-3,1.58,2.58)
 camera.lookAt(-3,1.12,1)
 if(typeof renderStore==='function')renderStore(camera)
 else R.render(scene,camera)
 return [debug.rails[0].length,debug.reserved,canvas.toDataURL().split(',')[1]]
}
window.railPose=()=>{player.set(-3,1.58,2.58);yaw=0;pitch=-.23}
'''
with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port=str(sock.getsockname()[1])
    proc=subprocess.Popen([sys.executable,'server.py','--port',port],env=dict(os.environ,SHOP_DB=temp+'/test.sqlite'),stdout=subprocess.DEVNULL)
    try:
        browser=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
        p=browser.new_page(viewport=dict(width=1280,height=800))
        failures=[]
        p.on('pageerror',lambda e:failures.append(str(e)))
        before='--baseline' in sys.argv
        def inject(r):
            res=r.fetch()
            src=subprocess.check_output(['git','show','1ad1b29:public/scene.js']).decode() if before else res.text()
            # Apply the legacy final-frame display fallback before the fixed camera capture.
            fixture=probe
            if before:
                sample=src[src.index(' // The last reserved piece'):src.index(' if(!_cachedInspect)')]
                fixture=probe.replace(' const debug=',sample+' const debug=')
            r.fulfill(response=res,body=src.replace('window.floor3d=actions',fixture+'\nwindow.floor3d=actions'))
        p.route('**/scene.js*',inject)
        p.goto('http://127.0.0.1:'+port+'/?fresh=1')
        p.wait_for_function('window.fullShopReady && window.railProbe',timeout=90000)
        out=Path('.local')
        out.mkdir(exist_ok=True)
        p.screenshot(path=out/'desktop-entry.jpg')
        p.locator('[data-a="openStep:2"]').click()
        p.screenshot(path=out/'desktop-options.jpg')
        p.locator('.setupOptions summary').click()
        p.locator('[data-a=pickSource1]').click()
        p.locator('[data-a=setup]').click()
        p.wait_for_function('s.setup && s.shelf[1]===3 && !modal.open')
        p.locator('[data-a=dismissOnboard]').first.click()
        p.wait_for_timeout(900)
        p.evaluate('railPose()')
        p.wait_for_timeout(400)
        for n in (6,5,0):
            result=p.evaluate('railProbe('+str(n)+')')
            label='before' if before else 'after'
            (out/f'skirt-{label}-{n}.png').write_bytes(base64.b64decode(result.pop()))
            print(n,result,flush=True)
            if not before:assert result==[n,n],result
        assert not failures,failures
        browser.close()
    finally:
        proc.terminate()
        proc.wait()
