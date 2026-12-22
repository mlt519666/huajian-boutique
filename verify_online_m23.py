"""Live two-client Playwright E2E against the Cloudflare Durable Object M2/M3 Worker."""
import json
import os
import urllib.request
from playwright.sync_api import sync_playwright

BASE = os.getenv('ONLINE_URL', 'https://yizhuang-m23-online.pig-ong.workers.dev').rstrip('/')


def reset_demo():
    req = urllib.request.Request(BASE + '/demo/reset?json=1', headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=25) as r:
        data = json.loads(r.read().decode('utf-8'))
        assert data.get('ok') is True, data


def main():
    reset_demo()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='msedge', args=['--enable-unsafe-swiftshader'])
            ctx_a = browser.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True)
            ctx_b = browser.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True)
            a = ctx_a.new_page()
            b = ctx_b.new_page()
            a.set_default_timeout(25000)
            b.set_default_timeout(25000)
            err_a, err_b = [], []
            a.on('pageerror', lambda e: err_a.append(str(e)))
            b.on('pageerror', lambda e: err_b.append(str(e)))
            a.on('response', lambda r: print('A HTTP', r.status, r.url) if r.status >= 400 and '/api' not in r.url else None)
            b.on('response', lambda r: print('B HTTP', r.status, r.url) if r.status >= 400 and '/api' not in r.url else None)

            # 1. Host logs into VIP full-spec account
            a.goto(BASE + '/demo/vip-host')
            a.wait_for_function("window.floor3d && s?.setup && d?.cash === 128800")
            host_info = a.evaluate("({name: d.name, pid: d.pid, cash: d.cash, speed: d.speedLevel, branches: d.count, floors: Object.keys(s.floorMeta).length, staff: s.staff.length, friends: d.friends.length})")
            print('VIP Host loaded:', host_info, flush=True)
            assert host_info['floors'] == 5 and host_info['branches'] == 3 and host_info['speed'] == 5 and host_info['friends'] >= 1

            # 2. Live 8-floor expansion (5F + 6F + 7F) + persistence across reload
            a.evaluate('''async () => {
                await sync({...jobContext(), action: 'preview_floor', styleId: 'f_jewel_versailles', template: 'T02'});
                for (const sid of ['f_jewel_versailles', 'f_general_milan', 'f_general_liuli']) {
                    // Do not fire all three construction requests inside the 25 ms action throttle.
                    await new Promise(resolve => setTimeout(resolve, 100))
                    await sync({...jobContext(), action: 'build_floor', styleId: sid, confirmLock: true});
                }
            }''')
            a.wait_for_function("Object.keys(s.floorMeta).length === 8 && s.usedStyleIds.length === 7")
            a.reload()
            a.wait_for_function("window.floor3d && Object.keys(s.floorMeta).length === 8 && s.usedStyleIds.length === 7")
            print('8-floor Durable Object expansion & reload persistence OK', flush=True)

            # 3. Host creates exclusive invite link -> Friend (separate browser context) opens link & collaborates
            a.evaluate("sync({...jobContext(), action: 'create_invite_link', service: '服务台服务', wage: 35, duration: 300})")
            a.wait_for_function("d.inviteLinks && d.inviteLinks.length >= 1")
            token = a.evaluate("d.inviteLinks[0].token")
            room_hash = a.evaluate("location.hash")
            print('Host created invite link OK', flush=True)

            # Friend signs into demo friend account, then visits Host's invite link
            b.goto(BASE + '/demo/vip-friend')
            b.wait_for_function("window.floor3d && s?.setup && d?.name")
            friend_pid = b.evaluate("d.pid")
            print('VIP Friend loaded:', b.evaluate("d.name"), friend_pid, flush=True)

            b.goto(f"{BASE}/?invite={token}{room_hash}")
            b.wait_for_function("window.floor3d && d?.activeInvite?.service === '服务台服务'")
            print('Friend joined Host room via exclusive invite link OK', flush=True)

            # Friend sends preset phrase -> Host sees it live from Durable Object
            b.evaluate("sync({...jobContext(), action: 'send_phrase', phrase: '补货'})")
            a.wait_for_function("d.coopPhrases?.some(x => x.text === '补货')")
            print('Live cross-client preset phrase sync OK', flush=True)

            # Friend completes service_desk -> authoritative wage + subsidy + intimacy +10
            b_cash0 = b.evaluate("d.cash")
            b.evaluate("floor3d.pose = () => [0.68, -2.1, 0]; sync({...jobContext(), action: 'service_desk'})")
            b.wait_for_function(f"d.activeInvite === null && d.cash > {b_cash0 + 35}")
            a.wait_for_function("d.friends.some(f => f.intimacy >= 70)")
            print('Two-client authoritative settlement, subsidy & intimacy sync OK', flush=True)

            assert not err_a and not err_b, (err_a, err_b)
            a.screenshot(path='.local/online-host.png')
            b.screenshot(path='.local/online-friend.png')
            browser.close()
    finally:
        # Leave VIP demo room spotless for the user
        reset_demo()
        print('VIP demo room reset to fresh full-spec state OK', flush=True)


if __name__ == '__main__':
    main()
