"""Phase D. Isolated local DB and simulated touch. Never run test writes on public preview."""
import os, subprocess, sys, tempfile, uuid
from pathlib import Path
from playwright.sync_api import sync_playwright
from verify_batch1_taptap_trial import http_json, wait_server, free_port


def accounts(port):
    def call(path,body=None,jar=None,status=200):
        st,res,cookies=http_json(port,'POST' if body else 'GET',path,body,cookies=jar,
                                 headers={'Idempotency-Key':uuid.uuid4().hex})
        assert st==status,(path,st,res.get('error'))
        if jar is not None:jar.update(cookies)
        return res

    def guest():
        jar={}
        call('/api',jar=jar)
        state=call('/api',dict(action='setup',i=0,x=-3,z=1,r=0,theme=0,at=0,day=1,job=None,key=uuid.uuid4().hex),jar)
        return jar,state

    a,original=guest()
    login=dict(mode='preview',previewId=uuid.uuid4().hex,bindCurrent=True)
    assert call('/auth/taptap',login,a)['migrated']
    assert call('/api',jar=a)['pid']==original['pid']
    b,other=guest()
    assert call('/auth/taptap',login,b,409)['code']=='E_SAVE_CONFLICT'
    assert call('/api',jar=b)['pid']==other['pid']
    assert not call('/auth/me',jar=b)['loggedIn']
    c={}
    call('/api',jar=c)
    assert not call('/auth/taptap',login,c)['isNew']
    restored=call('/api',jar=c)
    assert restored['pid']==original['pid'] and restored['shop']['setup']
    cmd=dict(action='daily_checkin',at=0,day=1,job=None,key=uuid.uuid4().hex,expectedShopper=other['adSubject'])
    assert call('/api',cmd,c,409)['code']=='E_SHOPPER_CHANGED'
    assert call('/api',jar=c)['cash']==original['cash']
    uid=dict(username=uuid.uuid4().hex[:14],password=uuid.uuid4().hex)
    assert call('/auth/register',dict(**uid,bindCurrent=True),b)['migrated']
    new={}
    call('/auth/login',uid,new)
    assert call('/api',jar=new)['pid']==other['pid']
    call('/api/events',dict(event='reward_active_10m',host='web',pid='invalid'),status=400)
    for event in ['ad_request','ad_request','ad_complete']:
        call('/api/events',dict(event=event,host='web',action='ad_daily_bonus'),status=202)
    assert call('/api/diagnostics')['daily'][0]['adCompletionRatio']==.5
    print('SAVE_BIND_CONFLICT_SWITCH_OK',flush=True)


def touch(port):
    out=Path('.local/phase_d')
    out.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
        ctx=browser.new_context(viewport=dict(width=375,height=667),is_mobile=True,has_touch=True)
        page=ctx.new_page()
        page.set_default_timeout(60000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_init_script("""Object.defineProperty(navigator,'deviceMemory',{get:()=>2})
        const gl=WebGL2RenderingContext.prototype,ext=gl.getExtension
        gl.getExtension=function(name){return /s3tc/i.test(name)?null:ext.call(this,name)}""")
        page.goto(f'http://127.0.0.1:{port}/?bench=1',wait_until='domcontentloaded')
        page.wait_for_selector('#rotateGate[open]')
        page.set_viewport_size(dict(width=667,height=375))
        page.tap('[data-a="openStep:2"]')
        page.tap('[data-a="setup"]')
        page.wait_for_function('window.fullShopReady && coach?.quick',timeout=120000)
        for width,height in [(667,375),(844,390)]:
            page.set_viewport_size(dict(width=width,height=height))
            page.wait_for_timeout(600)
            bounds=page.eval_on_selector_all('#onboardPopup .coachActions button',
                'buttons=>buttons.map(b=>[b.offsetHeight,b.getBoundingClientRect().right,b.getBoundingClientRect().bottom])')
            print('touch',width,bounds,flush=True)
            assert len(bounds)==3 and all(h>=44 and x<=width and y<=height for h,x,y in bounds)
            page.screenshot(path=out/f'touch-{width}.png')
        page.tap('#onboardPopup [data-a="dismissOnboard"]')
        page.wait_for_function('d.guideSeen && !busy')
        keylist=[]
        def drop_reply(route):
            req=route.request
            if req.method=='POST' and req.post_data_json.get('action')=='daily_checkin':
                keylist.append(req.post_data_json['key'])
                if len(keylist)==1:
                    assert route.fetch().ok
                    return route.abort()
            route.continue_()
        page.route('**/api',drop_reply)
        assert page.evaluate("sync({...jobContext(),action:'daily_checkin'})")
        assert len(keylist)==2 and len(set(keylist))==1
        state=page.evaluate('[d.cash,d.checkin.total,d.pid]')
        assert state[:2]==[900,1],state[:2]
        # A slow read must not overwrite or duplicate a submitted operation.
        cdp=ctx.new_cdp_session(page)
        cdp.send('Network.enable')
        cdp.send('Network.emulateNetworkConditions',dict(offline=False,latency=450,downloadThroughput=128000,uploadThroughput=64000))
        assert page.evaluate('sync(null,true)')
        cdp.send('Network.emulateNetworkConditions',dict(offline=False,latency=0,downloadThroughput=-1,uploadThroughput=-1))
        ctx.set_offline(True)
        page.wait_for_function('!navigator.onLine && networkFailures>0')
        assert not page.evaluate("sync({...jobContext(),action:'buy',i:0,qty:1})")
        ctx.set_offline(False)
        page.wait_for_function('navigator.onLine && networkFailures===0')
        assert page.evaluate('[d.cash,d.checkin.total,d.pid]')==state
        print('REPLAY_AND_RECONNECT_OK',flush=True)
        page.wait_for_selector('#chapterTrack:not([hidden])')
        assert page.evaluate('''() => Array.from(document.querySelectorAll('#chapterTrack button'))
            .every(b=>b.scrollWidth<=b.clientWidth+1)''')
        # Accelerate only the disposable page's reward clock to check the threshold and once-only guard.
        page.evaluate('''() => {
            reportOnce('reward_session')
            rewardClock={start:performance.now(),elapsed:600000}
            updateRewardClock()
            updateRewardClock()
        }''')
        page.wait_for_function("document.querySelector('#storeBench').textContent.includes('测量完成')",timeout=105000)
        perf=page.evaluate('floor3d.perf()')
        assert perf['lowMemory'] and not perf['useBC1']
        print(page.inner_text('#storeBench'),flush=True)
        page.screenshot(path=out/'bench.png')
        page.wait_for_timeout(1000)
        diag=http_json(port,'GET','/api/diagnostics')[1]['daily'][0]['counts']
        for k in ['store_ready_ms','store_fps_60s','connection_restored','guest_start']:assert diag[k]>=1,diag
        assert diag['reward_active_10m']==diag['reward_session']==1,diag
        assert not errors,errors
        browser.close()
        print('PHASE_D_TOUCH_OK')


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        port=free_port()
        proc=subprocess.Popen([sys.executable,'server.py','--port',str(port)],
            env=dict(os.environ,SHOP_DB=tmp+'/d.db',SHOP_PREVIEW_SANDBOX='1',SHOP_DIAGNOSTICS='1'))
        try:
            wait_server(port)
            accounts(port)
            if '--api' not in sys.argv:touch(port)
        finally:
            proc.terminate()
            proc.wait()
