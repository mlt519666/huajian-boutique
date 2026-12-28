"""Batch 3 verification: 2-layer login, recenter & warp fast-travel, checkout assist, and diagnostics API."""
import http.client
import json
import os
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

AD_SECRET = 'batch3_test_ad_secret_0123456789abcdef'


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


def http_req(port, method, path, body=None):
    conn = http.client.HTTPConnection('127.0.0.1', port, timeout=10)
    hdrs = {'Content-Type': 'application/json'} if body is not None else {}
    conn.request(method, path, json.dumps(body).encode() if body is not None else None, hdrs)
    res = conn.getresponse()
    raw = res.read()
    conn.close()
    try:
        data = json.loads(raw.decode('utf-8')) if raw else None
    except Exception:
        data = raw.decode('utf-8', 'ignore')
    return res.status, data


def wait_port(port):
    for _ in range(80):
        try:
            st, _ = http_req(port, 'GET', '/api/health')
            if st == 200:
                return
        except Exception:
            time.sleep(0.1)
    raise RuntimeError(f'Server on {port} did not start')


def test_diagnostics_gating():
    """Verify /api/diagnostics returns 404 when SHOP_DIAGNOSTICS is off, and aggregates cleanly when on."""
    p_off = free_port()
    with tempfile.TemporaryDirectory() as tmp:
        env = dict(os.environ, SHOP_DB=tmp + '/off.db')
        env.pop('SHOP_DIAGNOSTICS', None)
        proc = subprocess.Popen([sys.executable, 'server.py', '--port', str(p_off)], env=env)
        try:
            wait_port(p_off)
            st, _ = http_req(p_off, 'GET', '/api/diagnostics')
            assert st == 404, f'Expected 404 when diagnostics off, got {st}'
        finally:
            proc.terminate()
            proc.wait()

    p_on = free_port()
    with tempfile.TemporaryDirectory() as tmp:
        env = dict(os.environ, SHOP_DB=tmp + '/on.db', SHOP_DIAGNOSTICS='1')
        proc = subprocess.Popen([sys.executable, 'server.py', '--port', str(p_on)], env=env)
        try:
            wait_port(p_on)
            for ev in [
                {'event': 'session_start', 'host': 'web'},
                {'event': 'first_order_done', 'host': 'web', 'value': 42},
                {'event': 'first_order_done', 'host': 'web', 'value': 58},
                {'event': 'fps_sample', 'host': 'web', 'value': 60},
            ]:
                st, _ = http_req(p_on, 'POST', '/api/events', ev)
                assert st == 202, st
            st, diag = http_req(p_on, 'GET', '/api/diagnostics')
            assert st == 200 and diag['ok'] and diag['diagnostics'], diag
            by_ev = {r['event']: r for r in diag['rows']}
            assert by_ev['session_start']['count'] == 1
            assert by_ev['first_order_done']['count'] == 2 and by_ev['first_order_done']['avg'] == 50.0
            assert by_ev['fps_sample']['avg'] == 60.0
            print('DIAGNOSTICS_API_OK', flush=True)
        finally:
            proc.terminate()
            proc.wait()


def test_browser_batch3():
    out = Path('.local/batch3')
    out.mkdir(parents=True, exist_ok=True)
    port = free_port()
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        env = dict(os.environ, SHOP_DB=tmp + '/b3.db', SHOP_AD_SECRET=AD_SECRET,
                   SHOP_PREVIEW_SANDBOX='1', SHOP_DIAGNOSTICS='1')
        proc = subprocess.Popen([sys.executable, 'server.py', '--port', str(port)], env=env)
        try:
            wait_port(port)
            browser = pw.chromium.launch(channel='msedge', args=['--enable-unsafe-swiftshader'])
            page = browser.new_page(viewport={'width': 1180, 'height': 640})
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))

            # 1. Layer 1: Auth ONLY, zero ad offer card, zero vertical scroll!
            page.goto(f'http://127.0.0.1:{port}/')
            page.wait_for_selector('button[data-a="authTapTap:login"]', timeout=45000)
            s1 = page.evaluate('''() => {
                const dlg = document.querySelector('dialog[open]')
                return {
                    hasAdCard: !!document.querySelector('button[data-a="openAdFlagshipTrial"]'),
                    hasGuestNext: !!document.querySelector('button[data-a="openStep:2"]'),
                    scrollH: dlg.scrollHeight,
                    clientH: dlg.clientHeight,
                }
            }''')
            assert not s1['hasAdCard'] and s1['hasGuestNext'], s1
            assert s1['scrollH'] <= s1['clientH'] + 2, f'Layer 1 still overflows: {s1}'
            page.screenshot(path=out / '01-step1-clean-auth.png')

            # 2. Layer 2: Setup + Dual Choice (Flagship Ad Trial vs No-Ad Starter)
            page.click('button[data-a="openStep:2"]')
            page.wait_for_selector('button[data-a="openAdFlagshipTrial"]', timeout=10000)
            page.wait_for_selector('button[data-a="setup"]', timeout=10000)
            page.screenshot(path=out / '02-step2-setup-and-ad.png')

            # 3. Enter starter store, dismiss tutorial to test free-roam Recenter + Warp + Checkout Assist
            page.click('button[data-a="setup"]')
            page.wait_for_function('window.fullShopReady && !modal.open', timeout=120000)
            if page.locator('button[data-a="dismissOnboard"]:visible').count():
                page.click('button[data-a="dismissOnboard"]')
            page.wait_for_timeout(400)

            # Test Recenter View
            recenter_res = page.evaluate('''() => {
                floor3d.recenter()
                return { pitch: floor3d.debug().pitch, pose: floor3d.pose() }
            }''')
            assert abs(recenter_res['pitch'] - (-0.14)) < 0.02, recenter_res

            # Test Warp Menu & Teleport to Design Desk -> then Counter
            page.click('#warpBtn')
            page.wait_for_selector('#warpMenu:not([hidden])', timeout=5000)
            page.screenshot(path=out / '03-hud-recenter-warp.png')
            page.click('#warpMenu button[data-a="warp:设计"]')
            page.wait_for_timeout(300)
            pose_design = page.evaluate('floor3d.pose().map(Number)')
            assert abs(pose_design[0] - 3.15) < 0.8 and abs(pose_design[1] - 3.25) < 0.8, pose_design

            page.click('#warpBtn')
            page.click('#warpMenu button[data-a="warp:收银"]')
            page.wait_for_timeout(300)
            pose_till = page.evaluate('floor3d.pose().map(Number)')
            assert abs(pose_till[0] - 0.05) < 0.8 and abs(pose_till[1] - (-1.98)) < 0.8, pose_till

            # Test Checkout Assist button inside first-person till workbench
            page.evaluate('atTask("收银")')
            page.wait_for_function('floor3d.work.active() === "收银" && !floor3d.debug().aligning', timeout=20000)
            page.wait_for_selector('#assistWork:not([hidden])', timeout=10000)
            page.screenshot(path=out / '04-checkout-assist.png')
            # Click assist twice (1: bring item to counter, 2: scan barcode) -> scanned >= 1!
            page.click('#assistWork')
            page.wait_for_timeout(700)
            page.click('#assistWork')
            page.wait_for_function('s.ticket && s.ticket.scanned >= 1', timeout=15000)

            assert not errors, errors
            browser.close()
            print('BROWSER_BATCH3_OK', flush=True)
        finally:
            proc.terminate()
            proc.wait()


if __name__ == '__main__':
    test_diagnostics_gating()
    test_browser_batch3()
    print('ALL_BATCH3_TESTS_OK')
