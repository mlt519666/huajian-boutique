"""Exercise anonymous upload on two emulated viewports and reject unexpected payload fields."""
from pathlib import Path
import os
import socket
import subprocess
import sys
import tempfile
import time
from playwright.sync_api import sync_playwright


def run():
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            port=sock.getsockname()[1]
        proc=subprocess.Popen([sys.executable,'server.py','--port',str(port)],
                              env=dict(os.environ,SHOP_DB=str(Path(tmp)/'save.sqlite'),SHOP_DIAGNOSTICS='1'))
        try:
            time.sleep(1)
            browser=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
            for width,height in [(1280,800),(390,844)]:
                page=browser.new_page(viewport=dict(width=width,height=height),has_touch=width<500,is_mobile=width<500)
                events=[]
                def capture(response):
                    if response.url.endswith(('/api/events','/api/client_error')):
                        events.append((response.status,response.request.post_data_json))
                page.on('response',capture)
                page.goto(f'http://127.0.0.1:{port}/?starter=1', wait_until='domcontentloaded')
                page.wait_for_function('window.floor3d && window.taptapBridge && s?.setup',timeout=60000)
                with page.expect_response(lambda r:r.url.endswith('/api/client_error')):
                    page.evaluate("""window.dispatchEvent(new ErrorEvent('error',{message:'not collected',error:new TypeError('omit')}))""")
                assert all(status==202 for status,_ in events), events
                assert {'session_start','guest_start','client_error'} <= {data['event'] for _,data in events},events
                assert all(set(data)<= {'event','host','value'} for _,data in events)
                print('PASS',width,[data['event'] for _,data in events])
                page.close()
            browser.close()
        finally:
            proc.terminate()
            proc.wait()


if __name__=='__main__':
    run()
