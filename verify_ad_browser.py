from ad_test_fixture import issue, TEST_KEY
from pathlib import Path
import os
import socket
import subprocess
import sys
import tempfile
import time
from playwright.sync_api import sync_playwright


def run():
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            port=sock.getsockname()[1]
        proc=subprocess.Popen([sys.executable,'server.py','--port',str(port)],
                              env=dict(os.environ,SHOP_DB=str(Path(tmp)/'save.sqlite'),SHOP_AD_SECRET=TEST_KEY))
        try:
            time.sleep(1)
            browser=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
            for width,height in [(1280,800),(844,390)]:
                page=browser.new_page(viewport=dict(width=width,height=height),has_touch=height<500,is_mobile=height<500)

                page.expose_function('issueInTest',lambda a,u:issue(a,u,time.time()))
                page.goto(f'http://127.0.0.1:{port}/?starter=1',wait_until='domcontentloaded')
                page.wait_for_function('window.taptapBridge && s?.setup && d.adConfigured',timeout=60000)
                assert not page.evaluate('adAvailable()')
                # Render a synthetic next-day guest without mutating the saved game.
                assert page.evaluate('''()=>{
                    const old=g, at=s.arrivals[old.n]
                    try{
                        g={...old,weather:'晴热',season:'夏',weatherBonus:4,regularSku:old.i}
                        s.arrivals[old.n]=d.now-25
                        const html=manage()
                        return ['今日晴热','回头客','含天气 +¥4'].every(t=>html.includes(t))
                    }finally{g=old;s.arrivals[old.n]=at}
                }''')
                page.evaluate('''()=>{
                    window.tap={createRewardedVideoAd:()=>({
                       onClose(cb){this.cb=cb},
                       show(){this.cb({isEnded:true})}
                    })}
                    taptapBridge.setPrivacyConsent(true)
                    if(adAvailable())throw Error("missing trusted provider")
                    window.TAPTAP_AD_CONFIG={getVerifiedReceipt:ctx=>issueInTest(ctx.action,ctx.userId)}
                    openPage("perks")
                }''')
                assert page.locator('[data-reward=ad_rush_promo] .adTag').inner_text().strip()=='广告'
                with page.expect_response(lambda r:r.url.endswith('/api') and r.request.method=='POST' and r.request.post_data_json.get('action')=='ad_rush_promo') as result:
                    page.locator('[data-reward=ad_rush_promo]').evaluate('el=>el.click()')
                assert result.value.status==200,result.value.status
                page.wait_for_function('d.adBudget.globalLeft===13')
                page.evaluate('openPage("perks")')
                button=page.locator('[data-reward=ad_rush_promo]')
                assert button.is_disabled() and ':' in button.inner_text()
                page.evaluate('taptapBridge.setPrivacyConsent(false)')
                assert not page.evaluate('adAvailable()')
                page.close()
                print(width,height,'signed mock + cooldown + consent gates OK')
            browser.close()
        finally:
            proc.terminate()
            proc.wait()

if __name__=='__main__':
    run()
