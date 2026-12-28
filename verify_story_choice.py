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
                              env=dict(os.environ,SHOP_DB=str(Path(tmp)/'save.sqlite')))
        try:
            time.sleep(1)
            browser=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
            for width,height in [(1280,800),(844,390)]:
                page=browser.new_page(viewport=dict(width=width,height=height),has_touch=height<500,is_mobile=height<500)

                page.set_default_timeout(20000)
                errors=[]
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.goto(f'http://127.0.0.1:{port}/?showcase=1',wait_until='domcontentloaded')
                page.wait_for_function('s?.stories?.includes(0)')
                page.evaluate('openPage("剧情")')
                page.locator('[data-a="storyChoice:0:b"]').click()
                page.locator('[data-a="confirmStory:0:b"]').click()
                page.wait_for_function("s.storyChoices?.[0]==='b'")
                assert page.locator('[data-a="storyChoice:0:a"]').is_disabled()
                page.locator('.orderBook summary').click()
                assert '三日守约' in page.locator('.orderBook').inner_text()
                for action in ('close','open'):
                    assert page.evaluate("action=>sync({...jobContext(),action})",action)
                page.evaluate('openPage("经营")')
                assert '每日订单' in page.locator('.dailyOrder').inner_text()
                assert page.evaluate("()=>sync({...jobContext(),action:'close'})")
                page.evaluate('openPage("日报")')
                assert '已截止' in page.locator('.dailyOrder').inner_text()
                assert not errors,errors
                page.close()
                print(width,height,'choice OK')
            browser.close()
        finally:
            proc.terminate()
            proc.wait()

if __name__=='__main__':
    run()
