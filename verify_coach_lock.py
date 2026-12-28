"""Verify strict tutorial spotlight lock, gray-out styling, click blocking, and cash-spend protection."""
import os
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from playwright.sync_api import sync_playwright


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


def main():
    out = Path('.local/coach_lock')
    out.mkdir(parents=True, exist_ok=True)
    port = free_port()
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        proc = subprocess.Popen(
            [sys.executable, 'server.py', '--port', str(port)],
            env=dict(os.environ, SHOP_DB=tmp + '/coach.db'),
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        try:
            for _ in range(120):
                try:
                    with socket.create_connection(('127.0.0.1', port), timeout=0.25):
                        break
                except OSError:
                    time.sleep(0.1)
            browser = pw.chromium.launch(channel='msedge', args=['--enable-unsafe-swiftshader'])
            page = browser.new_page(viewport={'width': 1180, 'height': 640})
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{port}/')
            page.wait_for_function('window.floor3d && modal.open', timeout=90000)
            page.click('button[data-a="openStep:2"]')
            page.wait_for_selector('button[data-a="setup"]', timeout=10000)
            page.click('button[data-a="setup"]')
            page.wait_for_function('coach?.quick && coach.step===2 && document.body.classList.contains("coachLock")',timeout=120000)
            page.evaluate('startPractice()')
            page.wait_for_function('coach?.step === 0 && document.body.classList.contains("coachLock")', timeout=30000)

            # 1. Step 0: HUD buttons grayed out & blocked; forced JS click cannot open ops drawer or floors
            hud_info = page.evaluate('''() => {
                const ops = getComputedStyle(document.querySelector('#opsBtn'))
                const fl = getComputedStyle(document.querySelector('#flBtn'))
                const pad = getComputedStyle(document.querySelector('#pad'))
                document.querySelector('#flBtn').click()
                document.querySelector('#opsBtn').click()
                return {
                    opsOpacity: parseFloat(ops.opacity),
                    opsPointer: ops.pointerEvents,
                    opsFilter: ops.filter,
                    flOpacity: parseFloat(fl.opacity),
                    padOpacity: parseFloat(pad.opacity),
                    modalOpen: modal.open,
                    opsDrawerOpen: !document.querySelector('#opsDrawer').hidden,
                }
            }''')
            assert hud_info['opsOpacity'] < 0.4 and hud_info['opsPointer'] == 'none', hud_info
            assert 'grayscale' in hud_info['opsFilter'], hud_info
            assert hud_info['padOpacity'] > 0.9 and not hud_info['modalOpen'] and not hud_info['opsDrawerOpen'], hud_info

            # 2. Hard cash-spending guard blocks unguided spending even if invoked directly
            spend_blocked = page.evaluate('''async () => {
                const before = d.cash
                const r1 = await sync({...jobContext(), action: 'buy', i: 0, qty: 20, delivery: 'instant'})
                const r2 = await sync({...jobContext(), action: 'upgrade_speed'})
                const r3 = await sync({...jobContext(), action: 'expand_scale'})
                return { before, after: d.cash, r1, r2, r3 }
            }''')
            assert spend_blocked['before'] == spend_blocked['after'] == 880, spend_blocked
            assert spend_blocked['r1'] is False and spend_blocked['r2'] is False and spend_blocked['r3'] is False, spend_blocked

            # 3. Step 3 (Open Map): ONLY map button is bright; #coachBackdrop visible
            page.evaluate('coach.step = 3; coachSave(); renderOnboardPopup()')
            page.wait_for_timeout(300)
            step3 = page.evaluate('''() => ({
                backdropVisible: !document.querySelector('#coachBackdrop').hidden,
                mapBright: parseFloat(getComputedStyle(document.querySelector('#head [data-a="菜单"]')).opacity),
                cashDim: parseFloat(getComputedStyle(document.querySelector('#head [data-a="经营"]')).opacity),
            })''')
            assert step3['backdropVisible'] and step3['mapBright'] > 0.9 and step3['cashDim'] < 0.4, step3
            page.screenshot(path=out / '01-step3-hud-lock.png')

            # 4. Step 5 (PC ordering modal): ONLY .orderBtn is bright; +/setQty10/tabs grayed & blocked
            page.evaluate('floor3d.teleport(...dest("电脑")); coach.step = 5; coachSave(); openPage("电脑"); renderOnboardPopup()')
            page.wait_for_timeout(400)
            step5 = page.evaluate('''() => {
                const ord = document.querySelector('#panel .orderBtn')
                const more = document.querySelector('#panel [data-a="more"]')
                const qty10 = document.querySelector('#panel [data-a="setQty10"]')
                const qtyEl = document.querySelector('#qty0')
                more.click()
                if (qty10) qty10.click()
                return {
                    modalLocked: modal.classList.contains('coachModalLock'),
                    ordOpacity: parseFloat(getComputedStyle(ord).opacity),
                    ordPointer: getComputedStyle(ord).pointerEvents,
                    moreOpacity: parseFloat(getComputedStyle(more).opacity),
                    morePointer: getComputedStyle(more).pointerEvents,
                    qtyVal: qtyEl ? qtyEl.value : null,
                    hasSkipInline: !!document.querySelector('#coachLine .coachSkipInline'),
                }
            }''')
            assert step5['modalLocked'] and step5['ordOpacity'] > 0.9 and step5['ordPointer'] == 'auto', step5
            assert step5['moreOpacity'] < 0.4 and step5['morePointer'] == 'none' and step5['qtyVal'] == '3', step5
            assert step5['hasSkipInline'], step5
            page.screenshot(path=out / '02-step5-pc-lock.png')

            # A completed purchase closes and immediately reopens the same dialog.
            page.click('#panel .orderBtn')
            page.wait_for_function('d.cash===778 && modal.open && page==="电脑"',timeout=30000)
            page.wait_for_selector('#turntable canvas.sampleReady',timeout=30000)
            page.wait_for_timeout(2100)
            page.locator('#turntable canvas').screenshot(path=out / '02b-reopened.png')
            page.screenshot(path=out / '02c-order-confirmed.png')
            from PIL import Image
            with Image.open(out / '02b-reopened.png') as shot:
                # Fabric must add dark pixels beyond the light beige backdrop.
                dark=sum(1 for r,g,b in shot.convert('RGB').getdata() if max(r,g,b)<175 or r-g>65)
                print('reopened product pixels',dark,flush=True)
                assert dark>shot.width*shot.height*.015, 'empty product turntable'

            # 5. Step 12 (Staff modal): ONLY hireStaff:cashier bright; other hires grayed & blocked
            page.evaluate('coach.step = 12; coachSave(); openPage("staff"); renderOnboardPopup()')
            page.wait_for_timeout(400)
            step12 = page.evaluate('''() => {
                const cashHire = document.querySelector('#panel [data-a="hireStaff:cashier"]')
                const otherHire = document.querySelector('#panel [data-a="hireStaff:stylist"]') || document.querySelector('#panel [data-a="hireStaff:tailor"]')
                return {
                    cashOp: parseFloat(getComputedStyle(cashHire).opacity),
                    otherOp: otherHire ? parseFloat(getComputedStyle(otherHire).opacity) : 0,
                    otherPtr: otherHire ? getComputedStyle(otherHire).pointerEvents : 'none',
                }
            }''')
            assert step12['cashOp'] > 0.9 and step12['otherOp'] < 0.4 and step12['otherPtr'] == 'none', step12
            page.screenshot(path=out / '03-step12-staff-lock.png')

            # 6. Skip tutorial unlocks everything immediately
            page.click('#coachLine .coachSkipInline')
            page.wait_for_function('!document.body.classList.contains("coachLock") && !modal.classList.contains("coachModalLock")', timeout=10000)
            assert not errors, errors
            browser.close()
            print('COACH_LOCK_VERIFICATION_OK', flush=True)
        finally:
            proc.terminate()
            proc.wait()


if __name__ == '__main__':
    main()
