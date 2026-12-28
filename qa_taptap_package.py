"""Verify the packaged static client, serving API calls only from a temporary Python game."""
import json
import os
import socket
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
    public = Path(tmp)/'public'
    z.extractall(public)
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port=sock.getsockname()[1]
    bootstrap = (
        "import server, os, sys; server.init(); server._serving=True; os.chdir(sys.argv[1]); "
        "server.BoutiqueHTTPServer(('127.0.0.1',int(sys.argv[2])),server.Handler).serve_forever()"
    )
    proc = subprocess.Popen([sys.executable,'-c',bootstrap,str(public),str(port)],
                            env=dict(os.environ,SHOP_DB=tmp+'/qa.db'))
    try:
        browser = pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width':844,'height':390},has_touch=True)
        errors = []
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('response',lambda r:errors.append((urlsplit(r.url).path,r.status)) if r.status>=400 else None)
        page.goto(f'http://127.0.0.1:{port}/?showcase=1')
        page.wait_for_function('window.fullShopReady && floor3d.perf().glbsLoaded>=27 && floor3d.perf().castLod.available>=11',timeout=150000)
        page.wait_for_timeout(3300)
        print(page.evaluate("[performance.getEntriesByName('store-interactive')[0]?.startTime,floor3d.perf().glbsLoaded,floor3d.perf().castLod]"))
        assert not errors,errors
        browser.close()
        print('H5_ARCHIVE_SMOKE_OK')
    finally:
        proc.terminate()
        proc.wait()
