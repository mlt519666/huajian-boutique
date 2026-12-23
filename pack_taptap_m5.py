"""Build clean, ultra-lightweight TapTap H5 Mini-Game ZIP for 《人靠衣装 · M5.0 实体实景版》."""
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PUB = ROOT / "public"
OUT_ZIP = ROOT.parent / "人靠衣装-M5.0-实体实景版-TapTap-H5.zip"

FILES = ["style.css", "engine.js", "legal.html", "manual.html", "manifest.json"]

TOP = "fleur-atelier"

with zipfile.ZipFile(OUT_ZIP, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
    # Inject offline H5 flag into TapTap standalone index.html inside single top-level folder required by TapTap
    idx = (PUB / "index.html").read_text(encoding="utf-8")
    idx = idx.replace(
        '<script type="module" src="engine.js"></script>',
        '<script>window.TAPTAP_OFFLINE_H5=true;</script>\n  <script type="module" src="engine.js"></script>',
    )
    zf.writestr(f"{TOP}/index.html", idx.encode("utf-8"))
    for name in FILES:
        p = PUB / name
        if p.exists():
            zf.write(p, arcname=f"{TOP}/{name}")
    for asset in sorted((PUB / "assets").rglob("*.webp")):
        rel = asset.relative_to(PUB).as_posix()
        zf.write(asset, arcname=f"{TOP}/{rel}")

size_mb = OUT_ZIP.stat().st_size / (1024 * 1024)
print(f"PACKED {OUT_ZIP.name}: {OUT_ZIP.stat().st_size:,} bytes ({size_mb:.2f} MB)")
