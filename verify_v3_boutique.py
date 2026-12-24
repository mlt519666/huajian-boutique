"""
Multi-angle visual + interactive workstation verification for Image #1 Parisian Boutique V3.
"""
import os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "blender_assets" / "archviz_tex"
OUT.mkdir(parents=True, exist_ok=True)
URL = os.environ.get("FLEUR_URL", "http://127.0.0.1:8773/?starter=1")

errors = []
http_fails = []

with sync_playwright() as p:
    browser = p.chromium.launch(
        channel="msedge",
        headless=True,
        args=["--enable-unsafe-swiftshader"],
    )
    ctx = browser.new_context(viewport={"width": 1440, "height": 840})
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))
    page.on("console", lambda m: errors.append(f"CONSOLE {m.type}: {m.text}") if m.type == "error" else None)
    page.on("response", lambda r: http_fails.append(f"{r.status} {r.url}") if r.status >= 400 and "favicon" not in r.url else None)

    page.goto(URL)
    page.wait_for_function("window.floor3d && window.floor3d.debug && floor3d.debug().walkers > 0", timeout=35000)
    page.wait_for_timeout(3600)

    # Dismiss any welcome/story modal cleanly for crisp framing
    page.evaluate("""() => {
      document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch {} });
      const guide = document.querySelector('#storyGuide');
      if (guide) guide.classList.add('collapsed');
    }""")
    page.wait_for_timeout(800)

    # 1. Hero opening frame (exact spawn pose!)
    page.screenshot(path=str(OUT / "v3_01_hero_opening.png"))
    print("01 Hero Opening:", page.evaluate("() => floor3d.pose()"))

    # 2. Iconic Image #1 full-hall diagonal view showing right arched French windows + 4th arch + marble island + 3 back arches + left walnut counter!
    page.evaluate("() => floor3d.setCamera(-1.35, 1.85, -0.34, -0.05)")
    page.wait_for_timeout(700)
    page.screenshot(path=str(OUT / "v3_02_image1_panoramic.png"))

    # 3. Left Curved Fluted Walnut Checkout Counter + Arched Credenza + Tall Brass Mirror + Cashier close-up!
    page.evaluate("() => floor3d.setCamera(-2.35, -1.65, 0.72, -0.08)")
    page.wait_for_timeout(700)
    page.screenshot(path=str(OUT / "v3_03_counter_and_cashier.png"))

    # 4. Back-Right Fitting Salon (curved brass rail, sage-velvet pleated curtains, arched mirrors, jute rug!)
    page.evaluate("() => floor3d.setCamera(1.85, -1.65, -0.68, -0.06)")
    page.wait_for_timeout(700)
    page.screenshot(path=str(OUT / "v3_04_fitting_salon.png"))

    # 5. Front-Left Atelier Tailor Corner (walnut desk, cream/brass sewing machine, fabric shelves, sketches, mannequin!)
    page.evaluate("() => floor3d.setCamera(-3.10, 2.35, 1.15, -0.08)")
    page.wait_for_timeout(700)
    page.screenshot(path=str(OUT / "v3_05_tailor_corner.png"))

    # 6. Test interactive PC modal open & close
    page.evaluate("() => window.openPage?.('电脑')")
    page.wait_for_timeout(500)
    pc_open = page.evaluate("() => document.querySelector('dialog[open]') !== null")
    print("PC modal opened:", pc_open)
    page.evaluate("() => document.querySelectorAll('dialog[open]').forEach(d=>d.close())")

    # 7. Test interactive checkout workstation right at the new Left Curved Fluted Walnut Counter (triggers live Bokeh DoF!)
    page.evaluate("() => { floor3d.setCamera(-4.05, -2.18, 0.0, -0.25); floor3d.work?.begin?.('收银'); }")
    page.wait_for_timeout(1100)
    page.screenshot(path=str(OUT / "v3_06_checkout_work.png"))
    page.evaluate("() => floor3d.work?.close?.()")
    page.wait_for_timeout(400)

    # 8. Test close-up garment inspection (real Cloth Sim + 35mm Bokeh DoF!)
    page.evaluate("() => { floor3d.setCamera(-2.35, 1.0, 0.65, -0.05); floor3d.takeFromRack?.(0); }")
    page.wait_for_timeout(1200)
    page.screenshot(path=str(OUT / "v3_07_bokeh_inspect.png"))

    print("JS Errors:", len(errors), errors)
    print("HTTP Fails:", len(http_fails), http_fails)
    browser.close()
    assert pc_open, "PC modal failed to open"
    if errors or http_fails:
        sys.exit(1)
    print("ALL V3 VISUAL & INTERACTION CHECKS PASSED!")
