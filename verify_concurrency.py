"""Full-module & multiplayer concurrency race verification (local SQLite server + remote Durable Object)."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from ad_test_fixture import TEST_KEY, issue
import json, os, subprocess, sys, tempfile, time, urllib.error, urllib.request, uuid

REMOTE = '--remote' in sys.argv
BASE = 'https://yizhuang-m23-online.pig-ong.workers.dev' if REMOTE else 'http://127.0.0.1:18791'
ROOM = uuid.uuid4().hex


class Client:
    def __init__(self, base, room):
        self.base = base
        self.room = room
        self.cookies = {}

    def call(self, action=None, **fields):
        headers = {'User-Agent': 'Mozilla/5.0', 'Origin': self.base}
        if REMOTE:
            headers['X-Boutique'] = self.room
        if self.cookies:
            headers['Cookie'] = '; '.join(f'{k}={v}' for k, v in self.cookies.items())
        data = None
        if action is not None:
            payload = dict(at=0, job=None, day=1, pos=[0.05, -1.98], action=action, key=fields.pop('key', uuid.uuid4().hex))
            payload.update(fields)
            data = json.dumps(payload).encode('utf-8')
            headers['Content-Type'] = 'application/json'
        req = urllib.request.Request(self.base + '/api', data=data, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=25) as r:
                self._store_cookies(r.headers)
                return r.status, json.loads(r.read().decode('utf-8'))
        except urllib.error.HTTPError as e:
            self._store_cookies(e.headers)
            return e.code, json.loads(e.read().decode('utf-8'))

    def _store_cookies(self, hdrs):
        for raw in hdrs.get_all('Set-Cookie') or []:
            part = raw.split(';', 1)[0]
            if '=' in part:
                k, v = part.split('=', 1)
                self.cookies[k.strip()] = v.strip()


def run_suite():
    host, f1, f2 = Client(BASE, ROOM), Client(BASE, ROOM), Client(BASE, ROOM)
    st, h = host.call('showcase')
    assert st == 200 and h['shop']['scale'] == 2, (st, h)
    st1, s1 = f1.call('starter')
    st2, s2 = f2.call('starter')
    assert st1 == 200 and st2 == 200 and len({h['pid'], s1['pid'], s2['pid']}) == 3
    print('1. Three isolated accounts initialized OK', flush=True)

    # Race 1: Two friends simultaneously claim the SAME single-use invite link
    st, lk = host.call('create_invite_link', service='服务台服务', wage=35, duration=300)
    assert st == 200 and lk['inviteLinks'], (st, lk)
    token = lk['inviteLinks'][0]['token']
    with ThreadPoolExecutor(max_workers=2) as pool:
        fut1 = pool.submit(f1.call, 'join_invite_link', token=token)
        fut2 = pool.submit(f2.call, 'join_invite_link', token=token)
        r1, r2 = fut1.result(), fut2.result()
    codes = sorted([r1[0], r2[0]])
    assert codes == [200, 409], (r1, r2)
    winner, winner_res = (f1, r1[1]) if r1[0] == 200 else (f2, r2[1])
    inv_id = winner_res['activeInvite']['id']
    print('2. Concurrent single-use invite link race (1 win / 1 reject) OK', flush=True)

    # Race 2: Friend decor permission enforcement + non-terminating layout + theme lock + optimistic revision race
    _, h_now = host.call()
    items = h_now['shop']['layout']
    rev = h_now['shop']['revision']
    theme = h_now['shop']['theme']
    # Denied while coopDecorAllowed is False
    st, err = winner.call('layout', job=inv_id, items=items, revision=rev, theme=theme)
    assert st == 409 and err.get('code') == 'E_PERMISSION', (st, err)
    # Host enables coopDecorAllowed
    st, tog = host.call('toggle_coop_decor')
    assert st == 200 and tog['coopDecorAllowed'] is True, (st, tog)
    # Friend still cannot change theme
    st, err = winner.call('layout', job=inv_id, items=items, revision=rev, theme=(theme + 1) % 10)
    assert st == 409, (st, err)
    # Host and Friend race to save layout on the SAME revision -> strictly 1 wins, 1 conflicts, shift stays active!
    with ThreadPoolExecutor(max_workers=2) as pool:
        fa = pool.submit(host.call, 'layout', items=items, revision=rev, theme=theme)
        fb = pool.submit(winner.call, 'layout', job=inv_id, items=items, revision=rev, theme=theme)
        la, lb = fa.result(), fb.result()
    assert sorted([la[0], lb[0]]) == [200, 409], (la, lb)
    # Verify friend shift is STILL active after layout!
    _, w_check = winner.call()
    assert w_check['activeInvite'] is not None and w_check['activeInvite']['id'] == inv_id, w_check
    print('3. Co-op decor permission, theme lock, revision race & shift preservation OK', flush=True)

    # Race 3: Close shop blocked while friend shift is active
    st, err = host.call('close')
    assert st == 409 and err.get('code') == 'E_IN_TRANSIT', (st, err)

    # Race 4: Host and Friend simultaneously resolve the SAME after-sales ticket -> strictly 1 succeeds, cash goes to Host!
    _, h_pre = host.call()
    _, w_pre = winner.call()
    host_cash_before = h_pre['cash']
    winner_cash_before = w_pre['cash']
    with ThreadPoolExecutor(max_workers=2) as pool:
        fa = pool.submit(host.call, 'resolve_after_sales', mode='exchange')
        fb = pool.submit(winner.call, 'resolve_after_sales', job=inv_id, mode='exchange')
        aa, ab = fa.result(), fb.result()
    assert sorted([aa[0], ab[0]]) == [200, 409], (aa, ab)
    _, h_post = host.call()
    _, w_post = winner.call()
    assert h_post['shop']['afterSales'] is None and h_post['inventoryAudit']['balanced']
    # Verify exact single after_sales +15 credit to Host (accounting for any live self-checkout tick during remote latency)
    sales_delta = round(h_post['shop']['sales'] - h_pre['shop']['sales'], 1)
    cash_delta = round(h_post['cash'] - host_cash_before, 1)
    assert sales_delta >= 15 and cash_delta == sales_delta, (cash_delta, sales_delta, h_post['cash'], host_cash_before)
    assert h_post['shop']['vipPoints'] >= h_pre['shop']['vipPoints'] + 25, (h_pre['shop']['vipPoints'], h_post['shop']['vipPoints'])
    entries = (h_post['shop'].get('books') or {}).get('entries')
    if entries is not None:
        after_logs = [e for e in entries if e.get('kind') == 'after_sales']
        assert len(after_logs) == 1 and after_logs[0]['delta'] == 15, after_logs
    if ab[0] == 200:
        # Friend won after-sales -> Host received the ¥15 add-on, Friend received wage+subsidy (not the ¥15)
        assert w_post['activeInvite'] is None and w_post['cash'] >= winner_cash_before + 35
    else:
        # Host won after-sales -> finish friend shift cleanly via service_desk
        st, done = winner.call('service_desk', job=inv_id, pos=[0.68, -2.1])
        assert st == 200 and done['activeInvite'] is None
    print('4. Concurrent after-sales race, host wallet attribution & shift settlement OK', flush=True)

    # Race 5: Concurrent duplicate co-op rating -> strictly 1 succeeds (+5 intimacy), 1 rejected (409 E_DUPLICATE or 429 burst)
    with ThreadPoolExecutor(max_workers=2) as pool:
        r1 = pool.submit(host.call, 'rate_coop', inviteId=inv_id)
        r2 = pool.submit(host.call, 'rate_coop', inviteId=inv_id)
        ra, rb = r1.result(), r2.result()
    codes5 = sorted([ra[0], rb[0]])
    assert codes5[0] == 200 and codes5[1] in (409, 429), (ra, rb)
    st_rep, _ = host.call('rate_coop', inviteId=inv_id)
    assert st_rep in (409, 429), st_rep
    print('5. Concurrent mutual rating idempotency OK', flush=True)

    if REMOTE:
        print('6. Skipped signed reward race outside the isolated local test provider')
        return
    subject=host.call()[1]['adSubject']
    def reward(action, tag):
        return host.call(action,receipt=issue(action,subject,time.time(),tag))
    # Race 6: TapTap voluntary rewarded-ad slots (ad_rush_promo, ad_gacha, close -> ad_daily_bonus -> open rollover)
    with ThreadPoolExecutor(max_workers=2) as pool:
        r1 = pool.submit(reward, 'ad_rush_promo', 'rush_rcpt_1')
        r2 = pool.submit(reward, 'ad_rush_promo', 'rush_rcpt_1')
        pa, pb = r1.result(), r2.result()
    codes6 = sorted([pa[0], pb[0]])
    assert codes6[0] == 200 and codes6[1] in (409, 429), (pa, pb)
    time.sleep(0.35)
    st_rep_ad, rep_ad = reward('ad_rush_promo', 'rush_rcpt_1')
    assert st_rep_ad == 409 and rep_ad.get('code') == 'E_REPLAY', (st_rep_ad, rep_ad)
    # Place gacha machine on 1F via layout before testing ad_gacha
    _, h_g = host.call()
    st, lay_res = host.call('layout', items=h_g['shop']['layout'] + [[9, -1.5, 4.5, 0]], revision=h_g['shop']['revision'], theme=h_g['shop']['theme'])
    assert st == 200, (st, lay_res)
    time.sleep(45)  # real global cooldown
    st, g1 = reward('ad_gacha', 'gacha_rcpt_1')
    assert st == 200 and g1['adGachaLeftToday'] == 1, (st, g1)
    st, cl = host.call('close')
    assert st == 200 and cl['shop']['closed'] is True, (st, cl)
    time.sleep(45)
    with ThreadPoolExecutor(max_workers=2) as pool:
        b1 = pool.submit(reward, 'ad_daily_bonus', 'bonus_rcpt_1')
        b2 = pool.submit(reward, 'ad_daily_bonus', 'bonus_rcpt_2')
        ba, bb = b1.result(), b2.result()
    codes_b = sorted([ba[0], bb[0]])
    assert codes_b[0] == 200 and codes_b[1] in (409, 429), (ba, bb)
    time.sleep(0.35)
    st_rep_b, rep_b = reward('ad_daily_bonus', 'bonus_rcpt_3')
    assert st_rep_b == 409, (st_rep_b, rep_b)
    vip_pts_before = host.call()[1]['shop']['vipPoints']
    st, d2 = host.call('open')
    assert st == 200 and d2['shop']['day'] == 2, (st, d2)
    assert d2['shop']['vipPoints'] == vip_pts_before and d2['coopDecorAllowed'] is True
    assert sum(d2['shop']['sizes']['0'].values()) == d2['shop']['shelf'][0]
    assert d2['inventoryAudit']['balanced'] is True
    print('6. Voluntary TapTap ad slots race, daily caps & Day-2 state preservation OK', flush=True)


if __name__ == '__main__':
    if REMOTE:
        run_suite()
        print('REMOTE CONCURRENCY SUITE PASSED OK!')
    else:
        with tempfile.TemporaryDirectory() as tmp:
            proc = subprocess.Popen(
                [sys.executable, 'server.py', '--port', '18791'],
                env={**os.environ, 'SHOP_AD_SECRET':TEST_KEY, 'SHOP_DB': str(Path(tmp) / 'conc.sqlite')},
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
            )
            try:
                time.sleep(1.1)
                run_suite()
                print('LOCAL CONCURRENCY SUITE PASSED OK!')
            finally:
                proc.terminate()
                proc.wait()
