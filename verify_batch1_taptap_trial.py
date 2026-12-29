"""Batch 1 verification: TapTap One-Click Login + Flagship 1-Day Ad Trial (API contract + Edge E2E)."""
import hashlib
import hmac
import http.client
import json
import os
import secrets
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

AD_SECRET = 'batch1_test_ad_secret_0123456789abcdef'
TAP_CID = 'tap_test_client_001'
TAP_SEC = 'tap_test_secret_0123456789abcdef'


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


def http_json(port, method, path, body=None, cookies=None, headers=None):
    conn = http.client.HTTPConnection('127.0.0.1', port, timeout=10)
    hdrs = dict(headers or {})
    if cookies:
        hdrs['Cookie'] = '; '.join(f'{k}={v}' for k, v in cookies.items())
    raw = None
    if body is not None:
        raw = json.dumps(body).encode('utf-8')
        hdrs['Content-Type'] = 'application/json'
    conn.request(method, path, raw, hdrs)
    res = conn.getresponse()
    data = res.read()
    set_cookies = {}
    for k, v in res.getheaders():
        if k.lower() == 'set-cookie':
            pair = v.split(';', 1)[0]
            if '=' in pair:
                ck, cv = pair.split('=', 1)
                set_cookies[ck.strip()] = cv.strip()
    conn.close()
    try:
        parsed = json.loads(data.decode('utf-8')) if data else None
    except Exception:
        parsed = data.decode('utf-8', 'ignore')
    return res.status, parsed, set_cookies


def wait_server(port):
    for _ in range(60):
        try:
            st, _, _ = http_json(port, 'GET', '/api/health')
            if st == 200:
                return
        except Exception:
            time.sleep(0.15)
    raise RuntimeError(f'Server on {port} failed to start')


def test_production_security():
    """Verify production mode rejects preview endpoints and unsigned TapTap logins, accepts signed TapTap."""
    port = free_port()
    with tempfile.TemporaryDirectory() as tmp:
        env = dict(os.environ, SHOP_DB=tmp + '/prod.db', SHOP_AD_SECRET=AD_SECRET,
                   SHOP_TAPTAP_CLIENT_ID=TAP_CID, SHOP_TAPTAP_CLIENT_SECRET=TAP_SEC)
        env.pop('SHOP_PREVIEW_SANDBOX', None)
        proc = subprocess.Popen([sys.executable, 'server.py', '--port', str(port)], env=env)
        try:
            wait_server(port)
            # 1. Preview endpoints disabled in production
            st, _, _ = http_json(port, 'POST', '/api/preview_ad_receipt', {'action': 'ad_flagship_trial'})
            assert st == 404, f'Expected 404 in prod, got {st}'
            st, _, _ = http_json(port, 'POST', '/auth/taptap', {'mode': 'preview'})
            assert st == 403, f'Expected 403 for preview mode in prod, got {st}'

            # 2. Unsigned / bad signature TapTap login rejected
            ts = int(time.time())
            nonce = 'nonce_' + secrets.token_hex(12)
            st, _, _ = http_json(port, 'POST', '/auth/taptap', {'openId': 'u_001', 'ts': ts, 'nonce': nonce, 'sig': '0' * 64})
            assert st == 401, f'Expected 401 for forged TapTap sig, got {st}'

            # 3. Guest opens store, then binds with valid signed TapTap one-click login
            st, d0, ck = http_json(port, 'GET', '/api')
            assert st == 200 and d0['taptapLoginAvailable'] and not d0['previewSandbox']
            st, _, ck2 = http_json(port, 'POST', '/api',
                                   {'action': 'setup', 'i': 0, 'x': -3, 'z': 1, 'r': 0, 'theme': 0, 'at': 0, 'day': 1, 'job': None, 'key': 'k_setup'},
                                   cookies=ck)
            assert st == 200
            ck.update(ck2)

            sig = hmac.new(TAP_SEC.encode(), f'{TAP_CID}|tap_open_123|{ts}|{nonce}'.encode(), hashlib.sha256).hexdigest()
            st, res, ck3 = http_json(port, 'POST', '/auth/taptap',
                                     {'openId': 'tap_open_123', 'nickname': '苏掌柜', 'ts': ts, 'nonce': nonce, 'sig': sig, 'bindCurrent': True},
                                     cookies=ck, headers={'Idempotency-Key': 'idem_tap_001'})
            assert st == 200 and res['ok'] and res['migrated'] and res['user']['provider'] == 'taptap', res
            ck.update(ck3)

            # 4. /auth/me reports TapTap provider, password login rejected, passwordless DELETE works
            st, me, _ = http_json(port, 'GET', '/auth/me', cookies=ck)
            assert st == 200 and me['loggedIn'] and me['user']['provider'] == 'taptap'
            st, _, _ = http_json(port, 'POST', '/auth/login', {'username': me['user']['username'], 'password': 'anypassword'})
            assert st == 401
            st, del_res, _ = http_json(port, 'POST', '/auth/delete', {'confirmTapDelete': True, 'confirmText': 'DELETE'}, cookies=ck)
            assert st == 200 and del_res['ok'], del_res
            print('PROD_TAPTAP_SECURITY_OK', flush=True)
        finally:
            proc.terminate()
            proc.wait()


def test_browser_e2e_preview():
    """Full browser E2E in preview sandbox mode: TapTap login -> 1-day flagship trial -> bonus carryover + no-ad starter."""
    out = Path('.local/batch1')
    out.mkdir(parents=True, exist_ok=True)
    port = free_port()
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        env = dict(os.environ, SHOP_DB=tmp + '/preview.db', SHOP_AD_SECRET=AD_SECRET, SHOP_PREVIEW_SANDBOX='1')
        proc = subprocess.Popen([sys.executable, 'server.py', '--port', str(port)], env=env)
        try:
            wait_server(port)
            browser = pw.chromium.launch(channel='msedge', args=['--enable-unsafe-swiftshader'])
            ctx = browser.new_context(viewport={'width': 1180, 'height': 640})
            page = ctx.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('dialog', lambda dlg: dlg.accept())

            page.goto(f'http://127.0.0.1:{port}/')
            page.wait_for_selector('button[data-a="authTapTap:login"]', timeout=45000)
            # Layer 1 is strictly authentication only (no ad card or showcase clutter)
            assert page.locator('button[data-a="openAdFlagshipTrial"]').count() == 0
            assert page.locator('dialog button[data-a="showcase"]').count() == 0
            page.screenshot(path=out / '01-login-dual-choice.png')

            # Step 1: TapTap One-Click Login (preview sandbox)
            page.click('button[data-a="authTapTap:login"]')
            page.wait_for_selector('.authLoggedBar', timeout=15000)
            assert not page.locator('button[data-a="openAdFlagshipTrial"]').count()
            page.screenshot(path=out / '02-taptap-logged-in.png')

            page.click('button[data-a="setup"]')
            page.wait_for_function('window.fullShopReady && !modal.open && coach',timeout=120000)
            page.evaluate('coach.step=14;coachSave();renderOnboardPopup()')
            page.click('[data-a="practice:finish"]')
            page.wait_for_selector('[data-a="laterTrial"]')
            page.screenshot(path=out / '02b-invitation.png')
            assert page.evaluate("document.querySelector('#trialBanner img').naturalWidth>0 && trialEntry.hidden")
            page.wait_for_selector('#trialEntry:visible',timeout=25000)
            page.wait_for_timeout(550)
            assert page.evaluate("trialBanner.hidden && opsDrawer.hidden && !watchingReward")
            page.screenshot(path=out / '02d-entry.png')
            page.set_viewport_size({'width':740,'height':360})
            page.wait_for_timeout(450)
            page.screenshot(path=out / '02e-small.png')
            page.click('#trialEntry')
            page.wait_for_selector('#panel .trialPhoto')
            page.screenshot(path=out / '02f-details.png')
            assert page.evaluate("document.querySelector('#panel [data-a=openAdFlagshipTrial]').getBoundingClientRect().bottom<=innerHeight")
            page.click('#panel [data-a="exit"]')
            page.set_viewport_size({'width':1180,'height':640})
            page.click('#opsBtn')
            page.click('#perkBtn')
            page.evaluate('document.querySelector("#panel [data-a=openAdFlagshipTrial]").click();document.querySelector("#pvAdCancel").click()')
            assert page.evaluate('!d.flagshipTrial && d.flagshipTrialEligible && !watchingReward')
            page.screenshot(path=out / '02c-perks.png')
            page.click('#panel button[data-a="openAdFlagshipTrial"]')
            page.wait_for_selector('#previewAdDlg[open]', timeout=15000)
            page.wait_for_selector('#trialBanner:not([hidden])', timeout=60000)
            page.wait_for_function('window.fullShopReady', timeout=120000)
            page.wait_for_timeout(1200)
            banner_txt = page.locator('#trialBanner').inner_text()
            assert '旗舰店' in banner_txt and '120' in banner_txt, banner_txt
            page.screenshot(path=out / '03-flagship-trial-live.png')

            assert page.evaluate('d.flagshipTrial.expiresAt - d.flagshipTrial.startedAt === 600')
            assert page.locator('#trialLeft').is_visible()
            # Step 3: Finish the active trial manually and restore the shop.
            page.click('#trialBanner button[data-a="finishFlagshipTrial"]')
            page.wait_for_function('document.querySelector("#trialBanner").hidden === true', timeout=15000)
            page.wait_for_timeout(1200)
            state_after = page.evaluate('fetch("/api").then(r=>r.json())')
            assert state_after['flagshipTrial'] is None
            assert state_after['flagshipTrialDone']['bonus'] >= 120.0
            assert state_after['cash'] == round(880.0 + state_after['flagshipTrialDone']['bonus'], 1), state_after['cash']
            assert state_after['brandLevel'] == 1
            assert len(state_after['shop']['floorMeta']) == 1
            assert not state_after['flagshipTrialEligible'] and not page.locator('#trialEntry').is_visible()
            page.screenshot(path=out / '04-starter-with-bonus.png')

            # Step 4: Fresh visitor chooses NO-AD starter via 2-layer flow -> clean ¥880 starter shop
            ctx2 = browser.new_context(viewport={'width': 1180, 'height': 640})
            p2 = ctx2.new_page()
            p2.on('pageerror', lambda e: errors.append(str(e)))
            p2.add_init_script("window.syncFailures=[];const log=console.error;console.error=(...xs)=>{for(const x of xs)if(x instanceof Error)syncFailures.push(x.stack);log(...xs)}")
            p2.goto(f'http://127.0.0.1:{port}/')
            p2.wait_for_selector('button[data-a="openStep:2"]', timeout=45000)
            p2.click('button[data-a="openStep:2"]')
            p2.wait_for_selector('button[data-a="setup"]', timeout=15000)
            p2.click('button[data-a="setup"]')
            p2.wait_for_function('!document.querySelector("dialog[open]")', timeout=15000)
            st2 = p2.evaluate('fetch("/api").then(r=>r.json())')
            assert st2['shop']['setup'] and st2['cash'] == 880.0 and st2['brandLevel'] == 1, st2['cash']

            p2.wait_for_selector('[data-a="dismissOnboard"]')
            p2.click('[data-a="dismissOnboard"]')
            p2.wait_for_function('d.guideSeen && !d.guideCompleted')
            assert not p2.locator('#trialBanner:visible').count()
            # In this disposable test database only, advance the deadline during renovation.
            p2.click('#trialEntry')
            p2.click('#panel [data-a="openAdFlagshipTrial"]')
            p2.wait_for_selector('#trialLeft',timeout=60000)
            p2.evaluate("floor3d.edit()")
            p2.wait_for_selector('body.editing',state='attached')
            import sqlite3
            from contextlib import closing
            with closing(sqlite3.connect(tmp+'/preview.db')) as db, db:
                db.execute('BEGIN IMMEDIATE')
                world=json.loads(db.execute('SELECT data FROM state').fetchone()[0])
                trial=next(u['flagshipTrial'] for u in world['users'].values() if u.get('flagshipTrial'))
                trial['expiresAt']=time.time()+3
                db.execute('UPDATE state SET data=?',(json.dumps(world),))
            p2.wait_for_function("d.flagshipTrialDone?.automatic && !document.body.classList.contains('editing')",timeout=40000)
            assert p2.evaluate('!d.flagshipTrial && d.cash===880+d.flagshipTrialDone.bonus && !s.isFlagshipTrial')
            assert not p2.evaluate('syncFailures'),p2.evaluate('syncFailures')
            p2.wait_for_function("trialBanner.hidden && !document.body.classList.contains('editing')")
            p2.wait_for_timeout(1500)
            p2.screenshot(path=out/'05-auto-return.png')
            assert not errors, errors
            ctx.close()
            ctx2.close()
            browser.close()
            print('BROWSER_BATCH1_E2E_OK', flush=True)
        finally:
            proc.terminate()
            proc.wait()


if __name__ == '__main__':
    test_production_security()
    test_browser_e2e_preview()
    print('ALL_BATCH1_TESTS_OK')
