"""End-to-end verification for Account Register/Login, Cloud Save Persistence,
Guest Progress Migration, New-User Onboarding Popup, and 4-Tab In-Game Guide.
Supports both local SQLite server and live Cloudflare Workers (--remote).
"""
from pathlib import Path
import os, subprocess, sys, tempfile, time, uuid
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
REMOTE = '--remote' in sys.argv
WORKER = '--worker-local' in sys.argv
SHOTS = '--screenshots' in sys.argv
BASE = ('https://yizhuang-m42-mobile.pig-ong.workers.dev' if '--mobile' in sys.argv else 'https://yizhuang-m41-play.pig-ong.workers.dev') if REMOTE else 'http://127.0.0.1:18792'


if WORKER: BASE = 'http://127.0.0.1:18796'

def run_suite(restart=None):
    tag = uuid.uuid4().hex[:6]
    user_a = f'shopa_{tag}'
    user_b = f'shopb_{tag}'
    pw_a = uuid.uuid4().hex
    pw_b = uuid.uuid4().hex

    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='msedge', args=['--enable-unsafe-swiftshader'])
        def context():
            if '--mobile' in sys.argv:
                return browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
            return browser.new_context(viewport=dict(width=1280,height=800))
        try:
            # --- 1. Fresh user visits '/' -> sees Welcome & Login/Register screen ---
            ctx1 = context()
            p1 = ctx1.new_page()
            p1.set_default_timeout(50000)
            errors = []
            p1.on('pageerror', lambda e: errors.append(str(e)))
            p1.goto(BASE + '/', wait_until='domcontentloaded')
            p1.wait_for_function("window.floor3d && modal.open && page==='开店'")
            if SHOTS:
                p1.wait_for_timeout(500)
                p1.screenshot(path=str(ROOT / 'docs' / 'screenshots' / '12-login-welcome.png'))

            # Switch to Register tab and create Account A
            p1.locator('[data-a="authTab:register"]').click()
            p1.locator('#openAuthUser').fill(user_a)
            p1.locator('#openAuthPass').fill(pw_a)
            p1.locator('#openAuthNick').fill('苏云舒')
            p1.locator('[data-a="authSubmit:register"]').click()
            p1.wait_for_function("authUser && authUser.username === '" + user_a + "'")
            print('1. Register Account A on Welcome screen OK', flush=True)

            # Start starter store -> New User Onboarding Popup must appear automatically!
            p1.locator('[data-a="setup"]').click()
            p1.wait_for_function("s?.setup && !modal.open")
            p1.wait_for_function("!document.querySelector('#onboardPopup').hidden")
            if SHOTS:
                p1.wait_for_timeout(400)
                p1.screenshot(path=str(ROOT / 'docs' / 'screenshots' / '13-onboard-popup.png'))
            print('2. New-user onboarding popup appeared automatically OK', flush=True)

            # Dismiss onboarding -> persists guideSeen -> reload must NOT show popup again
            p1.locator('[data-a="dismissOnboard"]').last.click()
            p1.wait_for_function("document.querySelector('#onboardPopup').hidden && d.guideSeen === true")
            p1.reload(wait_until='domcontentloaded')
            p1.wait_for_function("window.floor3d && s?.setup && authUser?.username === '" + user_a + "'")
            p1.wait_for_timeout(1200)
            assert p1.evaluate("document.querySelector('#onboardPopup').hidden && d.guideSeen === true")
            print('3. Onboarding dismissed, persisted & no duplicate popup on reload OK', flush=True)

            # Mutate Account A's progress (upgrade speed Lv.1 -> Lv.2, spend cash)
            before_cash = p1.evaluate("d.cash")
            pid_a = p1.evaluate("d.pid")
            p1.evaluate("sync({...jobContext(), action:'upgrade_speed'})")
            p1.wait_for_function("d.speedLevel === 2")
            after_cash = p1.evaluate("d.cash")
            assert after_cash < before_cash, (before_cash, after_cash)
            if p1.evaluate("modal.open"):
                p1.locator('.panelTitle [data-a="exit"]').click()

            # Open 4-tab Gameplay Manual & verify all tabs
            p1.locator('#guideBtn').click()
            p1.wait_for_function("modal.open && page === 'guide'")
            if SHOTS:
                p1.wait_for_timeout(300)
                p1.screenshot(path=str(ROOT / 'docs' / 'screenshots' / '14-play-guide.png'))
            for tab_idx in (1, 2, 3, 0):
                p1.locator(f'[data-a="guideTab:{tab_idx}"]').click()
                assert p1.evaluate(f"guideTab === {tab_idx}")
            p1.locator('.panelTitle [data-a="exit"]').click()
            print('4. In-game 4-tab gameplay manual OK', flush=True)

            # Logout Account A via Account Panel -> browser switches to isolated guest
            p1.locator('#authBtn').click()
            p1.wait_for_function("modal.open && page === 'account'")
            saved_cookies=ctx1.cookies()
            room=p1.evaluate('invite')
            p1.locator('[data-a="authLogout"]').click()
            p1.wait_for_function("authUser === null && d.pid !== '" + pid_a + "'")
            print('5. Logout cleanly isolates browser from Account A save OK', flush=True)
            # Neither the player cookie alone nor a revoked session can access a bound save.
            for cookies in (saved_cookies,[c for c in saved_cookies if not c['name'].endswith('_sess')]):
                probe = pw.request.new_context(extra_http_headers={'X-Boutique':room,'Cookie':'; '.join(c['name']+'='+c['value'] for c in cookies)})
                try:
                    assert probe.get(BASE+'/api').status == 401
                finally:
                    probe.dispose()
            ctx1.close()
            if restart:
                restart()
                print('Restarted local server with same database', flush=True)

            # --- 2. Brand-new incognito context (0 cookies, 0 localStorage) logs in as Account A ---
            ctx2 = context()
            p2 = ctx2.new_page()
            p2.set_default_timeout(50000)
            p2.on('pageerror', lambda e: errors.append(str(e)))
            p2.goto(BASE + '/', wait_until='domcontentloaded')
            p2.wait_for_function("window.floor3d && modal.open && page === '开店'")

            # Negative auth check: wrong password rejected
            p2.locator('#openAuthUser').fill(user_a)
            p2.locator('#openAuthPass').fill('WrongPass123')
            p2.locator('[data-a="authSubmit:login"]').click()
            p2.wait_for_function("document.querySelector('#openAuthMsg')?.textContent?.includes('错误')")

            # Correct password restores exact Account A cloud save!
            p2.locator('#openAuthPass').fill(pw_a)
            p2.locator('[data-a="authSubmit:login"]').click()
            p2.wait_for_function("authUser?.username === '" + user_a + "' && s?.setup && !modal.open")
            restored = p2.evaluate("({pid: d.pid, cash: d.cash, speed: d.speedLevel, guideSeen: d.guideSeen, name: authUser.displayName})")
            assert restored['pid'] == pid_a and restored['cash'] == after_cash and restored['speed'] == 2 and restored['guideSeen'] is True, restored
            assert p2.evaluate("document.querySelector('#onboardPopup').hidden")
            print('6. Fresh browser restored player ID, cash, speed and guide state OK', flush=True)

            # Negative auth check via fetch: duplicate username (409) & short password (400)
            neg = p2.evaluate("""async ([u]) => {
              const dup = await fetch('/auth/register', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({username: u, password: 'Password123'})})
              const bad = await fetch('/auth/register', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({username: 'ab', password: '123'})})
              return [dup.status, bad.status]
            }""", [user_a])
            assert neg == [409, 400], neg
            print('7. Duplicate username (409) and invalid input (400) rejected OK', flush=True)
            ctx2.close()

            # --- 3. Guest plays flagship (?showcase=1&v=40) -> registers Account B binding guest progress ---
            ctx3 = context()
            p3 = ctx3.new_page()
            p3.set_default_timeout(50000)
            p3.on('pageerror', lambda e: errors.append(str(e)))
            p3.goto(BASE + '/?showcase=1&v=40', wait_until='domcontentloaded')
            p3.wait_for_function("window.floor3d && s?.scale === 2")
            # v=40 new user also sees onboarding popup on first visit
            p3.wait_for_function("!document.querySelector('#onboardPopup').hidden")
            p3.locator('[data-a="dismissOnboard"]').last.click()
            p3.wait_for_function("document.querySelector('#onboardPopup').hidden && d.guideSeen === true")

            guest_pid = p3.evaluate("d.pid")
            guest_floors = p3.evaluate("Object.keys(s.floorMeta).length")
            assert guest_floors == 5, guest_floors

            # Register Account B binding current guest flagship save
            p3.locator('#authBtn').click()
            p3.wait_for_function("modal.open && page === 'account'")
            p3.locator('#accRegUser').fill(user_b)
            p3.locator('#accRegPass').fill(pw_b)
            p3.locator('#accRegNick').fill('林旗舰')
            p3.locator('[data-a="authSubmit:register"]').click()
            p3.wait_for_function("authUser?.username === '" + user_b + "' && !modal.open")
            assert p3.evaluate("d.pid") == guest_pid and p3.evaluate("Object.keys(s.floorMeta).length") == 5
            ctx3.close()

            # Fresh incognito context logs in as Account B -> exact 5-floor flagship save restored!
            ctx4 = context()
            p4 = ctx4.new_page()
            p4.set_default_timeout(50000)
            p4.on('pageerror', lambda e: errors.append(str(e)))
            p4.goto(BASE + '/', wait_until='domcontentloaded')
            p4.wait_for_function("window.floor3d && modal.open && page === '开店'")
            p4.locator('#openAuthUser').fill(user_b)
            p4.locator('#openAuthPass').fill(pw_b)
            p4.locator('[data-a="authSubmit:login"]').click()
            p4.wait_for_function("authUser?.username === '" + user_b + "' && s?.scale === 2 && !modal.open")
            b_state = p4.evaluate("({pid: d.pid, floors: Object.keys(s.floorMeta).length, guideSeen: d.guideSeen})")
            assert b_state['pid'] == guest_pid and b_state['floors'] == 5 and b_state['guideSeen'] is True, b_state
            print('8. Guest flagship progress migrated to Account B & restored cross-device OK', flush=True)
            ctx4.close()

            assert not errors, errors
        finally:
            browser.close()


if __name__ == '__main__':
    if REMOTE:
        run_suite()
        print('REMOTE AUTH & GUIDE SUITE PASSED OK!')
    else:
        with tempfile.TemporaryDirectory() as tmp:
            def start():
                return subprocess.Popen(
                    ['node','online/test-worker-local.mjs'] if WORKER else [sys.executable, 'server.py', '--port', '18792'],
                    env={**os.environ, 'SHOP_DB': str(Path(tmp) / 'auth.sqlite')},
                    stdout=subprocess.DEVNULL, stderr=None if WORKER else subprocess.DEVNULL
                )
            def restart():
                global proc
                proc.terminate()
                proc.wait()
                proc=start()
                time.sleep(1.1)
                assert proc.poll() is None
            proc=start()
            try:
                time.sleep(1.1)
                assert proc.poll() is None
                run_suite(None if WORKER else restart)
                print('Worker simulation' if WORKER else 'SQLite', 'AUTH & GUIDE SUITE PASSED OK!')
            finally:
                proc.terminate()
                proc.wait()
