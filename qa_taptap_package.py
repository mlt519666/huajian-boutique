"""Verify the packaged static client, serving API calls only from a temporary Python game."""
import json
import mimetypes
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

bundle = Path('.local/taptap')
record = json.loads((bundle/'manifest.json').read_text())
with ZipFile(bundle/'complete.zip') as z, tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    for group in record.keys() - {'complete','excluded'}:
        with ZipFile(bundle/f'{group}.zip') as part:
            assert all(z.read(key)==part.read(key) for key in part.namelist())
    proc = subprocess.Popen([sys.executable,'server.py','--port','18735'],
                            env=dict(os.environ,SHOP_DB=tmp+'/qa.db'))
    try:
        browser = pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width':844,'height':390},has_touch=True)
        errors = []
        page.on('pageerror',lambda e:errors.append(str(e)))
        def serve(route):
            path = urlsplit(route.request.url).path
            if path.startswith(('/api','/auth/')):
                return route.continue_()
            name = path.lstrip('/') or 'index.html'
            if name not in z.namelist():
                errors.append(name)
                return route.fulfill(status=404)
            mime = 'text/javascript' if name.endswith('.js') else mimetypes.guess_type(name)[0]
            route.fulfill(body=z.read(name),content_type=mime or 'application/octet-stream')
        page.route('**/*',serve)
        page.goto('http://127.0.0.1:18735/?showcase=1')
        page.wait_for_function('window.fullShopReady && floor3d.perf().glbsLoaded>=8',timeout=90000)
        page.wait_for_timeout(3300)
        print(page.evaluate("[performance.getEntriesByName('store-interactive')[0]?.startTime,floor3d.perf().glbsLoaded]"))
        assert not errors,errors
        browser.close()
        print('H5_ARCHIVE_SMOKE_OK')
    finally:
        proc.terminate()
        proc.wait()
