"""Three uncached Edge contexts plus first-time shop setup, simulated 5 Mbps / 80 ms."""
from pathlib import Path
import subprocess,sys,tempfile,os
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    proc = subprocess.Popen([sys.executable, "server.py", "--port", "18865"],
                            env=dict(os.environ, SHOP_DB=tmp+"/test.db"))
    try:
        browser = pw.chromium.launch(channel="msedge",args=["--enable-unsafe-swiftshader"])
        results=[]
        for i in range(4):
            page=browser.new_page(viewport=dict(width=844,height=390),has_touch=True)
            errors=[]
            page.on("pageerror", lambda error: errors.append(str(error)))
            cdp=page.context.new_cdp_session(page)
            cdp.send("Network.enable")
            cdp.send("Network.setCacheDisabled",dict(cacheDisabled=True))
            cdp.send("Network.emulateNetworkConditions",dict(offline=False,latency=80,downloadThroughput=625000,uploadThroughput=250000))
            page.goto("http://127.0.0.1:18865/"+("?showcase=1" if i<3 else ""),wait_until="commit")
            if i==3:
                page.locator("[data-a=quickStart]").tap(timeout=10000)
                page.wait_for_function("s.setup&&!modal.open",timeout=5000)
            page.wait_for_selector("#earlyStore canvas",timeout=6500)
            page.keyboard.down("w")
            page.wait_for_function("firstFloor.pose.z<4.24+(s.scale>=2?6:s.expanded?3:0)",timeout=3000)
            page.keyboard.up("w")
            page.locator("#earlyStock").tap(timeout=3000)
            assert page.locator("#earlyStore aside").is_visible()
            ready,active=page.evaluate("[performance.getEntriesByName('store-interactive')[0].startTime,performance.now()]")
            print(i,"draw / moved + stock (ms)",round(ready),round(active),errors)
            if i<3: results.append(active)
            assert not errors,errors
            page.close()
        browser.close()
        assert max(results)<3000,results
    finally:
        proc.terminate()
        proc.wait()
