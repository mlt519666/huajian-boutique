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
            lab=page.locator('#fiDetailCard .fiLab')
            buttons=lab.locator('button')
            buttons.nth(1).click()
            assert page.locator('#fleurInspectOverlay.fiNight').count()==1
            page.wait_for_timeout(700)
            page.screenshot(path=out/'night-jade.png')
            buttons.nth(2).click()
            page.wait_for_function("+document.querySelector('.fiLab input').value>0")
            buttons.nth(2).click()
            lab.locator('input').fill('300')
            assert '300' in lab.locator('output').inner_text()
            page.click('#fiViewDock [data-cam=collar]')
            page.wait_for_timeout(750)
            page.screenshot(path=out/'jade-close.png')
            for i in range(18):
                rows.nth(i).click()
                assert '星闪' not in lab.inner_text() and '火彩' not in lab.inner_text()
                assert buttons.nth(1).get_attribute('aria-pressed')=='true'
                assert rows.nth(i).inner_text().split()[-1] in page.inner_text('#fiDetailCard')
                if i==0:
                    assert lab.locator('input').input_value()=='300'
                    buttons.last.click()
                    assert lab.locator('input').input_value()=='0'
                if i==1: assert lab.locator('input').input_value()=='0'
                if i==4:
                    page.click('#fiViewDock [data-cam=fabric]')
                    page.wait_for_timeout(1200)
                    page.screenshot(path=out/'night-pearl.png')
                    page.click('#fiViewDock [data-cam=full]')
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
            rows.nth(6).click()
            page.click('#fiViewDock [data-cam=collar]')
            page.wait_for_timeout(2600)
            page.screenshot(path=out/'night-cut.png')
            for frame in range(3):
                page.wait_for_timeout(450)
                page.screenshot(path=out/f'fire-{frame}.png',clip={'x':312,'y':52,'width':656,'height':601})
            # Compare decoded pixels, allowing a single quantization step per channel.
            import base64
            frames=[base64.b64encode((out/f'fire-{n}.png').read_bytes()).decode() for n in range(3)]
            delta=page.evaluate('''async frames=>{
                const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
                const pixels=[]
                for(const frame of frames){
                    const img=new Image()
                    img.src='data:image/png;base64,'+frame
                    await img.decode()
                    canvas.width=img.width
                    canvas.height=img.height
                    ctx.drawImage(img,0,0)
                    pixels.push(ctx.getImageData(0,0,img.width,img.height).data)
                }
                let max=0
                for(const data of pixels.slice(1))for(let i=0;i<data.length;i++)
                    max=Math.max(max,Math.abs(data[i]-pixels[0][i]))
                return max
            }''',frames)
            print('STILL_MAX_DELTA',delta)
            assert delta<=1,delta
            buttons.first.click()
            assert page.locator('#fleurInspectOverlay.fiNight').count()==0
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
