import os, socket, subprocess, sys, time, json, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
OUT = ROOT / '.local' / 'pitch_tour'
OUT.mkdir(parents=True, exist_ok=True)


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


def main():
    port = free_port()
    tmp_dir = tempfile.TemporaryDirectory()
    env = os.environ.copy()
    env['SHOP_DB'] = os.path.join(tmp_dir.name, 'pitch_tour.db')
    env['SHOP_PREVIEW_SANDBOX'] = '1'
    env['SHOP_DIAGNOSTICS'] = '1'
    env['SHOP_AD_SECRET'] = 'verify-pitch-tour-secret'
    proc = subprocess.Popen(
        [sys.executable, 'server.py', '--port', str(port)],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    errors = []
    try:
        # Wait for server
        ready = False
        for _ in range(50):
            try:
                with socket.create_connection(('127.0.0.1', port), timeout=0.4):
                    ready = True
                    break
            except OSError:
                time.sleep(0.15)
        assert ready, f'server.py did not listen on {port}'

        with sync_playwright() as p:
            browser = p.chromium.launch(
                channel='msedge',
                headless=True,
                args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
            )
            ctx = browser.new_context(viewport={'width': 1280, 'height': 720})
            page = ctx.new_page()
            page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
            page.on('console', lambda m: errors.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)

            room = 'a1b2c3d4e5f60718293a4b5c6d7e8f01'
            page.goto(f'http://127.0.0.1:{port}/#{room}', wait_until='domcontentloaded')
            page.wait_for_selector('[data-a="openStep:2"]', timeout=20000)
            page.click('[data-a="openStep:2"]')
            page.wait_for_selector('[data-a="setup"]', timeout=10000)
            page.click('[data-a="setup"]')
            page.wait_for_function('() => window.fullShopReady && window.floor3d && floor3d.perf().glbsLoaded >= 18', timeout=45000)
            # Dismiss initial onboarding so we can freely test pitch, empty states, and menu tour
            page.evaluate('() => dismissOnboard(false)')
            page.wait_for_timeout(400)

            # 1) Test stocked pitch front-face camera & Stage 1/2 gesture tutorial
            # Move player ~1.6m away from rack facing the opposite direction so takeFromRack MUST walk to broad front & turn around!
            page.evaluate('() => { floor3d.teleport(-1.6, 2.9, -1.6, 5.2); openPage("推销"); }')
            page.wait_for_selector('[data-a="pitchSku0"]', timeout=8000)
            page.click('[data-a="pitchSku0"]')
            page.wait_for_timeout(500)
            print('AFTER_CLICK_STATE:', page.evaluate('() => ({ps: floor3d.pitchState(), dlg: document.querySelector("dialog")?.open})'))

            try:
                page.wait_for_function('() => { const s = floor3d.pitchState(); return s.arrived === true && s.dot !== null && s.dot > 0.95; }', timeout=45000)
            except Exception:
                print('TIMEOUT_STATE:', page.evaluate('() => ({ps: floor3d.pitchState(), pose: floor3d.pose()})'))
                raise
            page.wait_for_timeout(250)
            st1 = page.evaluate('() => floor3d.pitchState()')
            print('STAGE1_STATE:', json.dumps(st1, ensure_ascii=False))
            assert st1['guideActive'] and st1['arrived'] and st1['guideOpen'], f'Stage 1 guide missing: {st1}'
            assert st1['dot'] is not None and st1['dot'] > 0.94, f'Camera not facing rack front: dot={st1["dot"]}'
            rx, rz, rw, rd = st1['rack']
            px, pz = st1['player']
            if rw >= rd:
                assert abs(px - rx) < 0.35 and abs(pz - rz) > 0.7, f'Not standing at broad front of horizontal rack: player={(px,pz)}, rack={(rx,rz,rw,rd)}'
            else:
                assert abs(pz - rz) < 0.35 and abs(px - rx) > 0.7, f'Not standing at broad front of vertical rack: player={(px,pz)}, rack={(rx,rz,rw,rd)}'
            page.screenshot(path=str(OUT / '02-pitch-front-stage1.png'))

            # Click quick grab -> Stage 2 holding sample
            page.click('#pitchGuide [data-pg="grab"]')
            page.wait_for_function('() => floor3d.pitchState().hasSample === true && floor3d.pitchState().offerOpen === true', timeout=10000)
            page.wait_for_timeout(350)
            st2 = page.evaluate('() => floor3d.pitchState()')
            btns = page.locator('#offerPanel button').all_text_contents()
            print('STAGE2_STATE:', json.dumps(st2, ensure_ascii=False), 'BTNS:', btns)
            assert btns[0] == '递给顾客' and '带我找顾客' in btns[1] and btns[-1] == '放回', f'Unexpected offerPanel buttons: {btns}'
            page.screenshot(path=str(OUT / '03-pitch-holding-stage2.png'))

            # Drop sample
            page.locator('#offerPanel button').last.click()
            page.wait_for_function('() => !floor3d.pitchState().hasSample', timeout=5000)

            # 2) Test empty pitch modal guided CTA (simulate empty shelf visually & test routing click)
            page.evaluate('() => { s.shelf = s.shelf.map(() => 0); openPage("推销"); }')
            page.wait_for_selector('#panel .guidedEmpty', timeout=5000)
            empty_btns = page.locator('#panel .guidedEmpty button').all_text_contents()
            print('EMPTY_PITCH_BTNS:', empty_btns)
            assert any('电脑订货' in b or '后场' in b for b in empty_btns), f'Missing guided CTA on empty pitch: {empty_btns}'
            page.screenshot(path=str(OUT / '01-empty-pitch-guided.png'))
            page.locator('#panel .guidedEmpty button').first.click()
            page.wait_for_timeout(300)
            assert not page.evaluate('() => document.querySelector("dialog").open'), 'Guided button should close modal and route!'

            # 3) Test other empty states: 日报, self_checkout, commissions
            page.evaluate('() => openPage("日报")')
            page.wait_for_selector('#panel .guidedEmpty', timeout=5000)
            rep_btns = page.locator('#panel .guidedEmpty button').all_text_contents()
            print('EMPTY_REPORT_BTNS:', rep_btns)
            assert any('返回卖场' in b for b in rep_btns), f'Missing report CTA: {rep_btns}'

            page.evaluate('() => openPage("self_checkout")')
            page.wait_for_selector('#panel .guidedEmpty', timeout=5000)
            sc_btns = page.locator('#panel .guidedEmpty button').all_text_contents()
            print('EMPTY_SELF_CHECKOUT_BTNS:', sc_btns)
            assert any('自助机' in b for b in sc_btns), f'Missing self-checkout CTA: {sc_btns}'

            page.evaluate('() => openPage("commissions")')
            page.wait_for_selector('#panel .storyCard button', timeout=5000)
            comm_btns = page.locator('#panel .storyCard button').all_text_contents()
            print('COMMISSION_GUIDE_BTNS:', comm_btns)
            assert len(comm_btns) >= 6, f'Expected guided buttons for unfinished VIP commissions: {comm_btns}'

            # 4) Test Menu & 360° Inspect Feature Tour (from opsDrawer + Step 15/15)
            page.evaluate('() => document.querySelector("dialog").close()')
            page.click('#opsBtn')
            page.wait_for_selector('#opsDrawer [data-a="menuTour"]', timeout=5000)
            page.click('#opsDrawer [data-a="menuTour"]')
            page.wait_for_selector('#panel .menuTourWrap', timeout=5000)
            tour_txt = page.locator('#panel .menuTourWrap').inner_text()
            for kw in ['360° 单品工艺检视', '360° 全店藏品检视总台', '3D 人物图鉴', '一键水平回正视角', '6 大工位快捷瞬切', '持衣推销']:
                assert kw in tour_txt, f'Missing menu tour item: {kw}'
            page.screenshot(path=str(OUT / '04-menu-tour.png'))

            # Launch 360 Master Inspect directly from Menu Tour
            page.click('#panel [data-a="openMasterInspect"]')
            page.wait_for_selector('#fleurInspectOverlay.open', timeout=8000)
            print('MASTER_INSPECT_OPENED: OK')
            page.keyboard.press('Escape')
            page.wait_for_timeout(300)

            # Launch 3D Cast Book directly from Menu Tour
            page.evaluate('() => openPage("menuTour")')
            page.wait_for_selector('#panel [data-a="openCastBook"]', timeout=5000)
            page.click('#panel [data-a="openCastBook"]')
            page.wait_for_selector('#fleurCastOverlay.open', timeout=8000)
            print('CAST_BOOK_OPENED: OK')
            page.keyboard.press('Escape')
            page.wait_for_timeout(300)

            # Verify Step 15/15 tutorial shows 菜单与检视导览 alongside 完成教学
            page.evaluate('() => { onboardDismissed = false; coach = { key: tourKey(), step: 14, fold: false }; coachSave(); renderOnboardPopup(); }')
            page.wait_for_selector('#onboardPopup:not([hidden])', timeout=5000)
            step15_btns = page.locator('#onboardPopup .coachActions button').all_text_contents()
            print('STEP15_BTNS:', step15_btns)
            assert '菜单与检视导览' in step15_btns and step15_btns[-1] == '完成教学', f'Unexpected Step 15 buttons: {step15_btns}'
            page.screenshot(path=str(OUT / '05-step15-tutorial-tour.png'))

            browser.close()

        assert not errors, f'Browser errors detected: {errors}'
        print('ALL_PITCH_AND_TOUR_CHECKS_PASSED')
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()


if __name__ == '__main__':
    main()
