import json, os, socket, sqlite3, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
OUT = ROOT / ".local" / "phase_d"
OUT.mkdir(parents=True, exist_ok=True)

def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]

def wait_ready(port):
    for _ in range(60):
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/health", timeout=1) as r:
                if r.status == 200:
                    return
        except Exception:
            time.sleep(0.25)
    raise RuntimeError("server not ready")

def main():
    port = free_port()
    tmp = tempfile.TemporaryDirectory()
    db_path = Path(tmp.name) / "perks.sqlite"
    env = os.environ.copy()
    env.update(SHOP_PREVIEW_SANDBOX="1",SHOP_AD_SECRET=os.urandom(32).hex())
    env["SHOP_DIAGNOSTICS"] = "1"
    env["BOUTIQUE_DB"] = str(db_path)
    wrapper = (
        f"import os, sys; sys.path.insert(0, r'{ROOT}'); "
        f"import server; server.DB = r'{db_path}'; server.init(); server._serving = True; "
        f"os.chdir(r'{ROOT / 'public'}'); "
        f"srv = server.BoutiqueHTTPServer(('127.0.0.1', {port}), server.Handler); srv.serve_forever()"
    )
    proc = subprocess.Popen([sys.executable, "-c", wrapper], env=env)
    errors = []
    try:
        wait_ready(port)
        with sync_playwright() as p:
            browser = p.chromium.launch(channel="msedge", headless=True, args=["--enable-unsafe-swiftshader"])
            ctx = browser.new_context(viewport={"width": 960, "height": 640})
            page = ctx.new_page()
            page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
            page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)

            page.goto(f"http://127.0.0.1:{port}/", wait_until="domcontentloaded", timeout=30000)
            page.wait_for_function("() => Array.isArray(window.STORY_ARCS) && window.STORY_ARCS.length === 7", timeout=20000)

            # Enter shop via quick start setup so HUD & story journal are active
            page.click("[data-a='openStep:2']", timeout=20000)
            page.click("[data-a='setup']", timeout=15000)
            page.wait_for_function("() => window.fullShopReady && !document.querySelector('dialog[open]')", timeout=60000)
            time.sleep(0.5)
            # Finish onboarding before testing reward controls.
            page.evaluate("() => { document.querySelector('[data-a=\"dismissOnboard\"]')?.click() }")
            time.sleep(0.4)


            for day in (1,2,3):
                if day>1:
                    page.goto('about:blank')
                    proc.terminate()
                    proc.wait(timeout=5)
                    with sqlite3.connect(db_path) as conn:
                        raw=json.loads(conn.execute('SELECT data FROM state').fetchone()[0])
                        for user in raw['users'].values():
                            user.update(guideCompleted=True,brandReviews=8)
                            if day==2:user.update(cash=20)
                            user['shops'][0].update(day=day,reviews=8)
                        conn.execute('UPDATE state SET data=?',(json.dumps(raw),))
                    conn.close()
                    proc=subprocess.Popen([sys.executable,'-c',wrapper],env=env)
                    wait_ready(port)
                    page.goto(f'http://127.0.0.1:{port}/')
                    page.wait_for_function('() => window.fullShopReady',timeout=60000)
                page.evaluate("() => openPage('perks')")
                page.wait_for_selector('.perkFold',timeout=5000)
                if day==1:page.locator('.perkFold summary').evaluate("e=>e.click()")
                panel=page.locator('#panel')
                body=panel.inner_text()
                print("day",day,"visible rewards",panel.locator("[data-reward]").count(),flush=True)
                page.screenshot(path=str(OUT/f'perks-day{day}.png'))
                assert '试玩演示' in body
                assert panel.locator('[data-reward=ad_vip_visit]').count()==int(day==3)
                assert panel.locator('[data-reward=ad_fabric]').count()==int(day>=2)
                if day==1:
                    assert '经营第 2 天开放' in body
                if day==2:
                    assert '补给 1 卷面料' in body
                    relief=panel.locator('[data-reward=ad_relief]')
                    assert '¥85' in relief.inner_text()
                    relief.click(timeout=18000)
                    peer=ctx.request.get(f'http://127.0.0.1:{port}/api').json()
                    assert peer['adPending'] and peer['adBudget']['globalLeft']==7
                    assert peer['adBudget']['cashLeft']==75
                    refused=ctx.request.post(f'http://127.0.0.1:{port}/api',data={'action':'ad_relief','key':'direct-no-reserve'})
                    assert refused.status==409 and refused.json()['code']=='E_AD_RESERVATION'
                    page.click('#pvAdCancel',timeout=18000)
                    page.wait_for_function('d.adBudget.globalLeft===8 && d.cash===20 && !d.adPending',timeout=10000)
                    def drop_settlement_response(route):
                        body=route.request.post_data_json if route.request.method=='POST' else None
                        if body and body.get('action')=='settle_ad':
                            route.fetch()  # Commit, then lose the response on both client retry attempts.
                            route.abort('failed')
                        else:route.continue_()
                    page.route('**/api',drop_settlement_response)
                    relief.click(timeout=18000)
                    page.wait_for_function('d.adBudget.globalLeft===7 && d.cash===105',timeout=24000)
                    assert page.evaluate('d.adBudget.cashLeft===75')
                    page.wait_for_function('!watchingReward',timeout=10000)
                    assert page.evaluate("!!sessionStorage.getItem('pendingAdSettlement')")
                    page.unroute('**/api',drop_settlement_response)
                    page.evaluate('() => recoverAdReward()')
                    assert page.evaluate("!sessionStorage.getItem('pendingAdSettlement') && d.cash===105")
                    # Two intentional failed responses, with no unrelated browser errors.
                    injected=[e for e in errors if e=='console.error: Failed to load resource: net::ERR_FAILED']
                    assert len(injected)==2,errors
                    errors[:]=[e for e in errors if e not in injected]
                if day==3:
                    assert '邀约探店 +¥75' in body
                    assert panel.locator('[data-reward=ad_vip_visit]').is_disabled()
            browser.close()
        assert not errors, f"Browser console/page errors: {errors}"
        print("PERKS_E2E_OK")
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=3)
        except Exception:
            proc.kill()
        tmp.cleanup()

if __name__ == "__main__":
    main()
