"""
Route B Cinema Environment & High-Contrast Lightmap Enhancer (Runs natively in Blender 4.2.3):
1. Converts Poly Haven CC0 sunlit interior HDRI (.local/ph_lythwood_room_1k.hdr) into
   a crisp warm equirectangular reflection texture (public/assets/fleur_pbr/paris_studio_env.jpg).
2. Enhances lm_main_shell_v3.jpg with a high-contrast Parisian golden-afternoon tonal curve
   (deepening warm recessed arch & contact shadows while letting sunlit oak beams glow!).
"""
import shutil
from pathlib import Path
import numpy as np
import bpy

ROOT = Path(__file__).resolve().parent.parent
LOCAL = ROOT / ".local"
PBR = ROOT / "public" / "assets" / "fleur_pbr"
scene = bpy.context.scene
scene.render.image_settings.quality = 93

# 1. Convert Poly Haven CC0 1k HDRI to warm Parisian sunlit equirectangular JPG
hdr_files = list(LOCAL.glob("ph_*_1k.hdr"))
if hdr_files:
    img = bpy.data.images.load(str(hdr_files[0]))
    w, h = img.size
    pix = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))[:, :, :3]
    pix = np.maximum(0.0, pix)
    pix[:, :, 0] *= 1.12
    pix[:, :, 1] *= 1.02
    pix[:, :, 2] *= 0.86
    tm = pix / (1.0 + 0.42 * pix)
    srgb = np.where(tm <= 0.0031308, tm * 12.92, 1.055 * np.power(np.clip(tm, 0, 1), 1.0 / 2.4) - 0.055)
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(srgb, 0.0, 1.0)
    out_img = bpy.data.images.new("ParisEnvOut", width=w, height=h, alpha=False)
    out_img.colorspace_settings.name = "Non-Color"
    out_img.pixels[:] = rgba.ravel()
    out_path = PBR / "paris_studio_env.jpg"
    out_img.filepath_raw = str(out_path)
    out_img.file_format = "JPEG"
    out_img.save()
    print(f"OK Converted Poly Haven CC0 HDRI -> {out_path.name} ({w}x{h}, {out_path.stat().st_size // 1024} KB)")

# 2. High-contrast cinematic golden-hour tonal enhancement on lm_main_shell_v3.jpg (backup original once!)
lm_path = PBR / "lm_main_shell_v3.jpg"
lm_bak = LOCAL / "lm_main_shell_v3_orig.jpg"
if lm_path.exists():
    if not lm_bak.exists():
        shutil.copy2(lm_path, lm_bak)
    lm_img = bpy.data.images.load(str(lm_bak))
    lm_img.colorspace_settings.name = "Non-Color"
    lw, lh = lm_img.size
    arr = np.array(lm_img.pixels[:], dtype=np.float32).reshape((lh, lw, 4))
    rgb = np.clip(arr[:, :, :3], 0.0, 1.0)
    # Filmic contrast S-curve: deepen warm recess & furniture contact shadows (gamma 1.32) while keeping bright sunlit pools!
    rgb_c = np.power(rgb, 1.32)
    # Warm golden sunlit shift (richer amber midtones, warm deep umber shadows)
    rgb_c[:, :, 0] = np.clip(rgb_c[:, :, 0] * 1.06, 0.0, 1.0)
    rgb_c[:, :, 1] = np.clip(rgb_c[:, :, 1] * 0.99, 0.0, 1.0)
    rgb_c[:, :, 2] = np.clip(rgb_c[:, :, 2] * 0.88, 0.0, 1.0)
    out_rgba = np.ones((lh, lw, 4), dtype=np.float32)
    out_rgba[:, :, :3] = rgb_c
    lm_out = bpy.data.images.new("LM_Cinema", width=lw, height=lh, alpha=False)
    lm_out.colorspace_settings.name = "Non-Color"
    lm_out.pixels[:] = out_rgba.ravel()
    lm_out.filepath_raw = str(lm_path)
    lm_out.file_format = "JPEG"
    lm_out.save()
    print(f"OK Enhanced lm_main_shell_v3.jpg with high-contrast Parisian golden-hour curve ({lm_path.stat().st_size // 1024} KB)")
