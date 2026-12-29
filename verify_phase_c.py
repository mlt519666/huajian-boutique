from verify_batch3_ux_diag import free_port, wait_port, sync_playwright
import os, sys, tempfile, subprocess
from pathlib import Path

def verify():
    port=free_port()
    out=Path('.local/phase_c')
    out.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        proc=subprocess.Popen([sys.executable,'server.py','--port',str(port)],env=dict(os.environ,SHOP_DB=tmp+'/test.db'))
        try:
            wait_port(port)
            browser=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
            page=browser.new_page(viewport={'width':1280,'height':720})
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda m:errors.append(m.text) if 'Shader Error' in m.text or 'GL_INVALID' in m.text else None)
            samples=set()
            page.on('response',lambda r:samples.add(r.url) if '/sfx/' in r.url and r.status==200 else None)
            page.goto(f'http://127.0.0.1:{port}/')
            page.click('[data-a="openStep:2"]',timeout=60000)
            page.click('[data-a="setup"]')
            page.wait_for_function('window.fullShopReady && !modal.open && coach?.quick',timeout=120000)
            print(page.inner_text('#onboardPopup'),flush=True)
            assert '/ 5' in page.inner_text('#onboardPopup')
            page.screenshot(path=out/'welcome.png')
            page.wait_for_function("!!window.inspectHeirloom")
            page.wait_for_selector('#onboardPopup [data-a="heirloom"]',timeout=30000)
            assert len(samples)==5,samples
            unlocked=page.evaluate('JSON.stringify(s.extUnlocked)')
            page.click('#onboardPopup [data-a="heirloom"]')
            page.wait_for_selector('#fleurInspectOverlay.open')
            page.wait_for_timeout(2000)
            assert '传家珍宝' in page.inner_text('#fiTopBanner')
            assert page.evaluate('JSON.stringify(s.extUnlocked)')==unlocked
            page.screenshot(path=out/'heirloom.png')
            assert '独立绒袋' in page.inner_text('#fiDetailCard')
            assert '冰种翡翠手镯' in page.inner_text('#fiDetailCard')
            rows=page.locator('#fiExhibits button')
            assert rows.count()==18
            page.click('#fiViewDock [data-cam=collar]')
            page.wait_for_timeout(750)
            page.screenshot(path=out/'jade-close.png')
            for i in range(18):
                rows.nth(i).click()
                assert rows.nth(i).inner_text().split()[-1] in page.inner_text('#fiDetailCard')
                if i==9:assert '戒圈' in page.inner_text('#fiDetailCard')
                if i!=0:
                    page.wait_for_timeout(500)
                    page.screenshot(path=out/f'jewel-{i}.png')
                    if i in (6,9,17):
                        for cam in ('collar','fabric'):
                            page.click(f'#fiViewDock [data-cam={cam}]')
                            page.wait_for_timeout(750)
                            assert page.locator(f'#fiViewDock [data-cam={cam}].on').count()==1
                            page.screenshot(path=out/f'jewel-{i}-{cam}.png')
            page.set_viewport_size({'width':844,'height':390})
            rows.first.click()
            page.wait_for_timeout(450)
            page.screenshot(path=out/'jade-mobile.png')
            assert page.evaluate('JSON.stringify(s.extUnlocked)')==unlocked
            page.click('#fiCloseBtn')
            page.set_viewport_size({'width':1280,'height':720})
            page.click('[data-a="practice:walk"]')
            page.wait_for_function("atTill()",timeout=45000)
            # Exercise the normal command path with scripted gestures, no teleport.
            paid=page.evaluate('''async () => {
                beginCheckout()
                const sku=g.i,slot=0,cash=d.cash
                if(!await workAction('scan',{sku,slot,gesture:'barcode'}))return false
                const {token,method,value:amount}=s.ticket
                const proof={token,method,amount,change:0}
                if(!await workAction('pack',{...proof,sku,slot,gesture:'insert'}))return false
                if(!await workAction('收银',{...proof,gesture:'bag'}))return false
                return s.sold===1 && d.cash===cash+s.saleDetail.total
            }''')
            assert paid, page.inner_text('#toast')
            page.wait_for_function("coach.step===4 && !document.body.classList.contains('coachLock')")
            page.screenshot(path=out/'first-sale.png')
            if page.evaluate('coach.fold'):
                page.click('[data-a="practice:fold"]')
            page.click('[data-a="dismissOnboard"]')
            page.wait_for_selector('#chapterTrack [data-a="heirloom"]')
            page.evaluate("openPage('剧情')")
            assert '第一位挑剔顾客' in page.inner_text('#panel')
            assert '顾客预算' in page.inner_text('#panel')
            page.wait_for_function("document.querySelector('.storyPortraitS1')?.naturalWidth>0")
            page.screenshot(path=out/'story.png')
            page.set_viewport_size({'width':844,'height':390})
            page.evaluate("openPage('journal')")
            assert '顾清韵初审' in page.inner_text('#panel')
            page.screenshot(path=out/'journal.png')
            assert not errors,errors
            print('PHASE_C_BROWSER_OK')
            browser.close()
        finally:
            proc.terminate()
            proc.wait()

if __name__=='__main__':
    verify()
