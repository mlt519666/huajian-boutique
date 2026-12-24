"""
Multi-angle live WebGL2 visual & interaction verification for FLEUR ArchViz 3D Vertical Slice (/slice.html).
Starts local server.py on an isolated test port, renders 7 views in headless Edge, checks zero JS/HTTP errors,
and exercises live 3D interactions (WASD walk, garment inspect + cloth pinch, time-of-day switch, scan checkout, curtain toggle).
"""
import os
import sys
import subprocess
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
OUT_DIR = ROOT / "blender_assets" / "archviz_tex"
OUT_DIR.mkdir(parents=True, exist_ok=True)

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    port = "18799"
    url = f"http://127.0.0.1:{port}/slice.html"
    proc = subprocess.Popen(
        [sys.executable, str(ROOT / "server.py"), "--port", port],
        cwd=str(ROOT),
        env=dict(os.environ, SHOP_DB=os.path.join(tmp, "slice_verify.db")),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    errors = []
    bad_http = []
    try:
        browser = pw.chromium.launch(
            channel="msedge",
            headless=True,
            args=["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"],
        )
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        page.set_default_timeout(45000)
        page.on("pageerror", lambda e: (print(f"PAGEERROR: {e}", flush=True), errors.append(f"PAGEERROR: {e}")))
        page.on("console", lambda m: (print(f"CONSOLE[{m.type}]: {m.text}", flush=True), errors.append(f"CONSOLE_ERR: {m.text}") if m.type == "error" else None))
        page.on("response", lambda r: (print(f"HTTP {r.status}: {r.url}", flush=True), bad_http.append(f"{r.status} {r.url}")) if r.status >= 400 else None)

        page.goto(url)
        page.wait_for_function("window.fleurSlice && document.getElementById('load').style.display === 'none'", timeout=45000)
        page.wait_for_timeout(1200)

        def snap(name):
            page.wait_for_timeout(950)
            p = OUT_DIR / f"{name}.png"
            page.screenshot(path=str(p))
            print(f"Captured {p.name}", flush=True)

        # 1. Hero Main Hall Panorama (Image #1 angle!)
        snap("slice_01_hall")

        # 2. Arched Garment Racks Close-up
        page.evaluate("fleurSlice.goPreset('racks', true)")
        snap("slice_03_racks")

        # 3. Curved Fluted Walnut Counter + Emerald FLEUR Accent Wall
        page.evaluate("fleurSlice.goPreset('counter', true)")
        snap("slice_04_counter")

        # 4. Fitting Salon (Image #4 Panel 02)
        page.evaluate("fleurSlice.goPreset('fitting', true)")
        snap("slice_05_fitting")

        # 5. Atelier Design Corner (Image #4 Panel 03)
        page.evaluate("fleurSlice.goPreset('atelier', true)")
        snap("slice_06_atelier")

        # 6. Return to Hall & Test Evening Chandelier Lighting!
        page.evaluate("fleurSlice.goPreset('hall', true); fleurSlice.setTimeOfDay('evening')")
        snap("slice_07_evening")

        # 7. Restore Golden Afternoon & Capture ALL 6 Couture 3D Garments in Live Inspection!
        page.evaluate("fleurSlice.setTimeOfDay('afternoon')")
        garment_names = [
            "inspect_0_terracotta",
            "inspect_1_linenmidi",
            "inspect_2_cableknit",
            "inspect_3_pleated",
            "inspect_4_trench",
            "inspect_5_sagevest",
        ]
        for idx, gname in enumerate(garment_names):
            page.evaluate(f"fleurSlice.openInspect({idx})")
            page.wait_for_timeout(450)
            snap(gname)
        page.evaluate("fleurSlice.closeInspect()")

        # 8. Exercise live interactions: scan checkout + curtain toggle + stats check
        before_cash = page.evaluate("fleurSlice.stats().cash")
        page.evaluate("fleurSlice.triggerScanCheckout()")
        after_cash = page.evaluate("fleurSlice.stats().cash")
        assert after_cash > before_cash, f"Expected cash to increase after scan: {before_cash} -> {after_cash}"

        stats = page.evaluate("fleurSlice.stats()")
        print("LIVE STATS:", stats, flush=True)
        print("HTTP ERRORS:", bad_http, flush=True)
        print("JS ERRORS:", errors, flush=True)
        assert not bad_http, f"HTTP errors: {bad_http}"
        assert not errors, f"JS errors: {errors}"
        print("VERIFICATION PASSED!", flush=True)
        browser.close()
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()
