"""Local HTTP contract. Each run uses a fresh database and disposable credentials."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
import http.client
import json
import os
import secrets
import sqlite3
import tempfile
import threading
import unittest
from unittest.mock import patch

import server
from deploy.backup import snapshot


class OpsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.db = Path(self.tmp.name) / 'save.sqlite'
        self.env = patch.dict(os.environ, SHOP_LOCAL_PROXY='0', SHOP_CORS_ORIGINS='https://host.test')
        self.env.start()
        self.addCleanup(self.env.stop)
        self.server = patch.multiple(server, DB=str(self.db), _serving=True)
        self.server.start()
        self.addCleanup(self.server.stop)
        server.init()
        server._buckets.clear()
        self.addCleanup(server._close_cache_locked)
        self.http = server.BoutiqueHTTPServer(('127.0.0.1', 0), server.Handler)
        threading.Thread(target=self.http.serve_forever, args=(.02,), daemon=True).start()
        self.addCleanup(self.http.server_close)
        self.addCleanup(self.http.shutdown)

    def call(self, path, body=None, **headers):
        with closing(http.client.HTTPConnection(*self.http.server_address, timeout=5)) as client:
            client.request('POST' if body is not None else 'GET', path,
                           json.dumps(body) if body is not None else None,
                           {'Content-Type':'application/json', **headers})
            resp = client.getresponse()
            return resp.status, resp.headers, resp.read()

    def test_auth_origin_and_retry(self):
        body = dict(username=secrets.token_hex(5), password=secrets.token_hex(16))
        headers = {'Idempotency-Key':secrets.token_hex(8), 'Origin':'https://host.test'}
        self.assertEqual(self.call('/auth/register', body, Origin='https://unknown.test')[0], 403)
        status, reply, _ = self.call('/auth/register', body, **headers)
        self.assertEqual(status, 200)
        self.assertEqual(reply['Access-Control-Allow-Origin'], headers['Origin'])
        self.assertEqual(self.call('/auth/register', body, **headers)[0], 409)
        self.assertEqual(self.call('/auth/login', body, **headers)[0], 200)
        self.assertEqual(self.call('/auth/login', body, **headers)[0], 409)
        with closing(sqlite3.connect(self.db)) as db:
            self.assertEqual(db.execute('SELECT count(*) FROM sessions').fetchone()[0], 2)

    def test_concurrent_retry_and_restore(self):
        status, headers, _ = self.call('/api')
        self.assertEqual(status, 200)
        cookie = headers['Set-Cookie'].split(';')[0]
        p = dict(action='starter', key=secrets.token_hex(8), day=1, at=0, pos=[0.05,-1.98], job=None)
        with ThreadPoolExecutor(4) as pool:
            status = list(pool.map(lambda _: self.call('/api',p,Cookie=cookie)[0], range(4)))
        self.assertEqual(status, [200]*4)
        self.assertEqual(self.call('/api',dict(p, action='showcase'),Cookie=cookie)[0], 409)
        backup = snapshot(self.db, self.db.parent/'backups')
        with closing(sqlite3.connect(backup)) as copy, closing(sqlite3.connect(self.db)) as live:
            self.assertEqual(copy.execute('SELECT count(*) FROM receipts').fetchone()[0],1)
            self.assertEqual(copy.execute('SELECT data FROM state').fetchone(),live.execute('SELECT data FROM state').fetchone())
        self.assertEqual(self.call('/api/health')[0], 200)
        with patch.object(server,'DB',str(self.db.parent/'missing.sqlite')):
            self.assertEqual(self.call('/api/health')[0], 503)

    def test_events(self):
        body=dict(event='client_error',host='web',value=2)
        with patch.dict(os.environ,SHOP_DIAGNOSTICS='0'):
            self.assertEqual(self.call('/api/client_error',body)[0],404)
        with patch.dict(os.environ,SHOP_DIAGNOSTICS='1'):
            self.assertEqual(self.call('/api')[1]['X-Shop-Diagnostics'],'1')
            self.assertEqual(self.call('/api/client_error',dict(body,stack='disallowed'))[0],400)
            self.assertEqual(self.call('/api/events',dict(event='session_start',host='tap'))[0],202)
            self.assertEqual(self.call('/api/client_error',body)[0],202)
            for action in server.AD_ACTIONS:
                self.assertEqual(self.call('/api/events',dict(event='ad_request',host='tap',action=action))[0],202)

    def test_alert_tail(self):
        from datetime import datetime, timezone
        from deploy.check_ops import count_recent
        now=datetime.now(timezone.utc)
        log=Path(self.tmp.name)/'nginx.log'
        log.write_text(f'{now.isoformat()} /api 500 0.12\n{now.isoformat()} /auth/me 200 1.50\n')
        self.assertEqual(count_recent(log,now),(1,1))

    def test_burst(self):
        with patch.object(server, '_rates', {k:(0,1) for k in server._rates}):
            for path, action in [('/auth/login','login'),('/api','buy'),('/api','ad_relief')]:
                p = dict(action=action, key=secrets.token_hex(8))
                self.assertNotEqual(self.call(path,p)[0],429)
                self.assertEqual(self.call(path,p)[0],429)


if __name__ == '__main__':
    unittest.main()
