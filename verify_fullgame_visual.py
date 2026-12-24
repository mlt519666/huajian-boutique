"""Visual & live gameplay smoke verification for the ArchViz-upgraded full 3D game (/)."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "blender_assets" / "archviz_tex"
URL = os.getenv("DEMO_URL", "http://127.0.0.1:8773/?starter=1")

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="msedge", headless=True, args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    errs, bad = [], []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: bad.append(f"{r.status} {r.url}") if r.status >= 400 else None)

    page.goto(URL)
    page.wait_for_function("window.floor3d && d && floor3d.debug().walkers > 0", timeout=35000)
    page.wait_for_timeout(2800)
    page.screenshot(path=str(OUT / "fullgame_after_hall.png"))
    print("Captured fullgame_after_hall.png", flush=True)

    page.evaluate("floor3d.goto(-2.6, 1.4)")
    page.wait_for_timeout(2200)
    page.screenshot(path=str(OUT / "fullgame_after_racks.png"))
    print("Captured fullgame_after_racks.png", flush=True)

    page.evaluate("floor3d.goto(1.6, 1.2)")
    page.wait_for_timeout(2200)
    page.screenshot(path=str(OUT / "fullgame_after_island.png"))
    print("Captured fullgame_after_island.png", flush=True)

    # Verify core live interactions still work identically (ledger modal + walkers + 32 props)
    page.locator("nav button").last.click()
    page.wait_for_timeout(450)
    m2 = page.evaluate("Boolean(document.querySelector('dialog')?.open)")
    page.keyboard.press("Escape")

    dbg = page.evaluate("floor3d.debug()")
    print("INTERACTIONS_OK:", m2, "WALKERS:", dbg["walkers"], "PROPS:", len(dbg["propsLoaded"]), flush=True)
    print("HTTP_ERRS:", bad, "JS_ERRS:", errs, flush=True)
    browser.close()
    assert m2 and dbg["walkers"] > 0 and len(dbg["propsLoaded"]) >= 30, f"Check failed: {m2}, {dbg}"
    assert not bad, f"HTTP errors: {bad}"
    assert not errs, f"JS errors: {errs}"
    print("FULLGAME VISUAL + INTERACTION VERIFICATION PASSED!", flush=True)
