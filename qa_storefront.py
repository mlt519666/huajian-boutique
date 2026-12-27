"""Local browser regression for stock, collection visibility and responsive overlays."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
import subprocess
import sys
import tempfile

out = Path(".local")
out.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    proc = subprocess.Popen([sys.executable, "server.py", "--port", "18861"],
                            env=dict(os.environ, SHOP_DB=tmp+"/test.db"))
    try:
        browser = pw.chromium.launch(channel="msedge", args=["--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport=dict(width=844, height=390), has_touch=True)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto("http://127.0.0.1:18861/?showcase=1", wait_until="domcontentloaded")
        page.wait_for_function("window.floor3d && s.setup && !modal.open", timeout=60000)
        page.wait_for_function("floor3d.castStatus().loadedKeys.length>=23", timeout=60000)
        assert not page.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('/cat_'))")
        sizes = [(844,390),(390,844),(1024,768),(1440,900),(320,568)]
        for width,height in sizes:
            page.set_viewport_size(dict(width=width,height=height))
            page.wait_for_timeout(300)
            assert page.evaluate("""() => {
              const [strip,book,items,map]=['.headLeft','#fleurCastBookBtn','#fleurMasterStationBtn','#head .round'].map(q=>document.querySelector(q).getBoundingClientRect())
              return strip.right<=book.left && book.right<=items.left && items.right<=map.left+1 && map.right<=innerWidth
            }"""),width
            page.screenshot(path=out/f"hud-{width}.jpg")
        page.evaluate("""() => {
          window.testState=structuredClone(d)
          Object.assign(testState.shop,{extUnlocked:[6,7],suppliers:[0,1]})
          floor3d.update(testState)
          document.querySelector('#fleurMasterStationBtn').click()
        }""")
        page.wait_for_selector(".fi-item-row:disabled")
        assert page.locator(".fi-item-row:disabled").count()==276
        assert not page.locator(".fi-item-row:disabled .fi-dot").count()
        for width,height in sizes:
            page.set_viewport_size(dict(width=width,height=height))
            page.wait_for_timeout(600)
            assert page.evaluate("""() => {
              const [drawer,cv,card,dock]=['.fi-master-drawer','#fleurInspectCanvas','.fi-card','.fi-view-dock'].map(q=>document.querySelector(q).getBoundingClientRect())
              return cv.width>100 && cv.height>100 && cv.bottom<=dock.top+2 &&
                (innerWidth>innerHeight ? drawer.right<=cv.left+1 && cv.right<=card.left+1 : drawer.bottom<=cv.top+1 && cv.bottom<=card.top+1)
            }"""),width
            page.screenshot(path=out/f"items-{width}.jpg")
        page.evaluate("""() => {
          document.querySelector('#fiCloseBtn').click()
          testState.shop.extUnlocked.push(8)
          floor3d.update(testState)
          document.querySelector('#fleurMasterStationBtn').click()
        }""")
        page.wait_for_selector('[data-uid="cat-8"]')
        assert page.locator(".fi-item-row:disabled").count()==275
        filled,empty=page.evaluate("""() => {
          document.querySelector('#fiCloseBtn').click()
          const shop=testState.shop
          Object.assign(shop,{currentFloor:2,extUnlocked:[90,94,52],extShelf:{90:2,94:1,52:3}})
          floor3d.update(testState)
          const rails=()=>floor3d.debug().rails.slice(0,2).flat().sort()
          const filled=rails()
          shop.extShelf={}
          floor3d.update(testState)
          return [filled,rails()]
        }""")
        assert filled==[90,90,94] and not empty,(filled,empty)
        assert not errors,errors
        print("PASS",sizes,filled,empty)
        browser.close()
    finally:
        proc.terminate()
        proc.wait()
