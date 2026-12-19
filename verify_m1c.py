import os, subprocess, sys
from playwright.sync_api import sync_playwright

proc = subprocess.Popen(
    [sys.executable, '-m', 'http.server', '18781', '--bind', '127.0.0.1', '--directory', '.local/m1/dist'],
    stderr=subprocess.DEVNULL,
)
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='msedge', args=['--enable-unsafe-swiftshader'])
        a = b.new_page(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True)
        a.set_default_timeout(20000)
        errors = []
        a.on('pageerror', lambda e: errors.append(str(e)))
        a.on('response', lambda r: print(r.status, r.url) if r.status >= 400 else None)
        a.goto(os.getenv('GAME_URL', 'http://127.0.0.1:18781/'))
        try:
            a.locator('[data-a=setup]').click()
            a.wait_for_function('s?.setup && window.floor3d')

            # 1. Tailoring loop (customer garment must not consume store inventory)
            a.wait_for_function('d.now >= s.clientAt', timeout=10000)
            a.evaluate('''async () => {
                floor3d.pose = () => [-3.65, -2.03, 0];
                for (const action of ['receive', 'place']) await sync({...jobContext(), action});
                await sync({...jobContext(), action: 'stitch', kind: (s.day + s.cut) % 4});
            }''')
            a.wait_for_timeout(2900)
            a.evaluate("sync({...jobContext(), action: '裁剪'})")
            a.wait_for_function('s.cut === 1 && d.cash === 935 && d.inventoryAudit.balanced')
            print('Tailor loop OK', flush=True)

            # 2. Original design (initial 10) + reproduce (+10) + reject wholesale buy of original
            a.evaluate('''async () => {
                floor3d.pose = () => [3.15, 3.32, 0];
                const design = {color: '#2c6b5c', length: 1, sleeve: 1, trim: 1, pattern: 2, motif: '018040955580706555'};
                await sync({...jobContext(), action: 'design', i: 0, name: '青岚袖', gesture: 'sew', design});
                await sync({...jobContext(), action: 'reproduce', i: 6, gesture: 'sew'});
            }''')
            a.wait_for_function("s.designs[6]?.name === '青岚袖' && s.stock[6] === 20 && d.inventoryAudit.balanced")
            buy_err = a.evaluate('''async () => {
                const r = await previewRequest('/api/action', {
                    method: 'POST',
                    body: JSON.stringify({...jobContext(), action: 'buy', i: 6, qty: 3, pos: [.68, -2.5]})
                });
                return (await r.json()).error || '';
            }''')
            assert '原创款仅限店内制作' in buy_err, f'Unexpected error: {buy_err}'
            print('Original design, reproduce and wholesale guard OK', flush=True)

            # 3. Clock pause + reload persistence + clearance liquidation + daily report advice
            a.evaluate("sync({...jobContext(), action: 'clock', speed: 0})")
            a.wait_for_function('s.clockSpeed === 0')
            a.reload()
            a.wait_for_function("s?.cut === 1 && s.stock[6] === 20 && s.clockSpeed === 0 && d.inventoryAudit.balanced")
            a.evaluate("sync({...jobContext(), action: 'clearance_liquidate', i: 6, qty: 2})")
            a.wait_for_function('s.stock[6] === 18 && d.cash === 965 && d.inventoryAudit.balanced')
            a.evaluate("sync({...jobContext(), action: 'close'})")
            a.wait_for_function("s.closed && modal.open && document.querySelector('#panel').innerText.includes('经营建议')")
            assert a.evaluate('Array.isArray(s.bill.advice) && s.bill.advice.length >= 1 && s.bill.audit.balanced')
            print('Clock persistence, clearance liquidation and daily report advice OK', flush=True)

            # 4. Incompatible save version must be preserved untouched (not overwritten)
            corrupt_raw = '{"version":999,"users":{},"jobs":[]}'
            res = a.evaluate(f'''async () => {{
                const prev = localStorage.getItem('yizhuang-m1-v1');
                localStorage.setItem('yizhuang-m1-v1', {corrupt_raw!r});
                const r = await previewRequest('/api/state', {{method: 'POST', body: ''}});
                const data = await r.json();
                const after = localStorage.getItem('yizhuang-m1-v1');
                localStorage.setItem('yizhuang-m1-v1', prev);
                return {{error: data.error, preserved: after === {corrupt_raw!r}}};
            }}''')
            assert res['preserved'] and '版本不兼容' in res['error'], res
            print('Save version rollback guard OK', flush=True)
            assert not errors
        finally:
            print(ascii(errors[:3]))
            a.screenshot(path='.local/m1c.png')
finally:
    proc.terminate()
