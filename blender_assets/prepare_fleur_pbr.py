"""
Prepare photographic PBR texture sets (Albedo + Sobel Normal + Roughness + Alpha Cutouts)
from generated studio swatches into public/assets/fleur_pbr/ for both Blender Cycles baking
and real-time Three.js WebGL2 PBR rendering.
"""
import glob
import os
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ART_DIR = Path(r"C:\Users\mm\AppData\Roaming\orca\agy-sessions\20e4f62048458c9f2a202e0c0fca1296\brain\0276d1a5-632a-46b0-9692-f8e2745ed557")
ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "assets" / "fleur_pbr"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def find_latest(pattern):
    matches = sorted(glob.glob(str(ART_DIR / pattern)))
    if not matches:
        raise FileNotFoundError(f"Missing generated texture matching {pattern}")
    return Path(matches[-1])


def make_seamless_blend(arr, border_frac=0.14):
    """Subtle mirror-edge cosine blend to eliminate visible tile seams on organic surfaces."""
    h, w, c = arr.shape
    bw = max(8, int(w * border_frac))
    bh = max(8, int(h * border_frac))
    # Shift by half-tile and blend seam strips smoothly
    shifted = np.roll(np.roll(arr, h // 2, axis=0), w // 2, axis=1)
    y = np.linspace(-1.0, 1.0, h, dtype=np.float32)[:, None]
    x = np.linspace(-1.0, 1.0, w, dtype=np.float32)[None, :]
    # Keep center of original intact, fade edges into shifted center
    wx = np.clip((1.0 - np.abs(x)) / (border_frac * 2.0), 0.0, 1.0)
    wy = np.clip((1.0 - np.abs(y)) / (border_frac * 2.0), 0.0, 1.0)
    wx = 0.5 - 0.5 * np.cos(wx * np.pi)
    wy = 0.5 - 0.5 * np.cos(wy * np.pi)
    mask = (wx * wy)[:, :, None]
    return arr * mask + shifted * (1.0 - mask)


def height_to_normal(gray, strength=2.2):
    """Convert [0..1] grayscale height field into tangent-space OpenGL normal map RGB uint8."""
    # Sobel with wrap padding for tileable normal maps
    p = np.pad(gray, 1, mode='wrap')
    gx = (
        (p[:-2, 2:] + 2.0 * p[1:-1, 2:] + p[2:, 2:])
        - (p[:-2, :-2] + 2.0 * p[1:-1, :-2] + p[2:, :-2])
    )
    gy = (
        (p[2:, :-2] + 2.0 * p[2:, 1:-1] + p[2:, 2:])
        - (p[:-2, :-2] + 2.0 * p[:-2, 1:-1] + p[:-2, 2:])
    )
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(gray)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-8
    out = np.stack([
        (nx / norm) * 0.5 + 0.5,
        (ny / norm) * 0.5 + 0.5,
        (nz / norm) * 0.5 + 0.5,
    ], axis=-1)
    return (np.clip(out, 0.0, 1.0) * 255.0).astype(np.uint8)


def save_pbr_set(name, src_path, size=1024, seamless=False, norm_strength=2.0, rough_base=0.65, rough_amp=0.14, invert_rough=True):
    im = Image.open(src_path).convert("RGB").resize((size, size), Image.Resampling.LANCZOS)
    arr = np.asarray(im, dtype=np.float32) / 255.0
    if seamless:
        arr = make_seamless_blend(arr, 0.14)

    albedo_u8 = (np.clip(arr, 0.0, 1.0) * 255.0).astype(np.uint8)
    Image.fromarray(albedo_u8).save(OUT_DIR / f"{name}_albedo.jpg", quality=92, optimize=True)

    # High-pass luminance for clean normal + roughness maps
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    blur = np.asarray(
        Image.fromarray((np.clip(lum, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius=max(4, size // 64))),
        dtype=np.float32,
    ) / 255.0
    detail = np.clip(0.5 + (lum - blur) * 2.2, 0.0, 1.0)

    normal_u8 = height_to_normal(detail, strength=norm_strength)
    Image.fromarray(normal_u8).save(OUT_DIR / f"{name}_normal.jpg", quality=90, optimize=True)

    # Roughness map (darker seams/pores -> rougher; polished tops -> smoother)
    r_signal = (1.0 - detail) if invert_rough else detail
    rough = np.clip(rough_base + (r_signal - 0.5) * 2.0 * rough_amp, 0.06, 0.98)
    rough_u8 = (rough * 255.0).astype(np.uint8)
    Image.fromarray(rough_u8, mode="L").save(OUT_DIR / f"{name}_rough.jpg", quality=88, optimize=True)
    print(f"OK PBR set: {name} ({size}x{size}) from {src_path.name}")


def process_eucalyptus(src_path):
    im = Image.open(src_path).convert("RGB").resize((1024, 1024), Image.Resampling.LANCZOS)
    arr = np.asarray(im, dtype=np.float32) / 255.0
    # Pure white background keying + soft defringing
    # Distance from white (1,1,1) combined with color saturation
    dist_white = np.sqrt(((1.0 - arr) ** 2).sum(axis=-1))
    sat = arr.max(axis=-1) - arr.min(axis=-1)
    # Background is very bright & desaturated
    alpha = np.clip((dist_white - 0.09) / 0.16 + sat * 1.4, 0.0, 1.0)
    # Slight smooth threshold for crisp botanical silhouette
    alpha = np.clip((alpha - 0.25) / 0.55, 0.0, 1.0)
    # Defringe white halo on semi-transparent leaf borders by pulling edge RGB toward matte sage
    edge = (alpha > 0.02) & (alpha < 0.85)
    defringed = arr.copy()
    sage = np.array([0.36, 0.45, 0.37], dtype=np.float32)
    defringed[edge] = defringed[edge] * 0.45 + sage * 0.55
    rgba = np.concatenate([defringed, alpha[:, :, None]], axis=-1)
    out = Image.fromarray((np.clip(rgba, 0.0, 1.0) * 255.0).astype(np.uint8), mode="RGBA")
    out.save(OUT_DIR / "eucalyptus_atlas.png", optimize=True)
    print("OK Alpha cutout: eucalyptus_atlas.png")


def process_jute_rug(src_path):
    im = Image.open(src_path).convert("RGB").resize((1024, 1024), Image.Resampling.LANCZOS)
    arr = np.asarray(im, dtype=np.float32) / 255.0
    h, w, _ = arr.shape
    dist_white = np.sqrt(((1.0 - arr) ** 2).sum(axis=-1))
    # Also apply a clean circular mask in case edges touch white
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    rad = np.hypot((xx - w * 0.5) / (w * 0.475), (yy - h * 0.5) / (h * 0.475))
    circle_alpha = np.clip((1.02 - rad) / 0.05, 0.0, 1.0)
    key_alpha = np.clip((dist_white - 0.10) / 0.14, 0.0, 1.0)
    alpha = np.minimum(circle_alpha, key_alpha)
    rgba = np.concatenate([arr, alpha[:, :, None]], axis=-1)
    Image.fromarray((np.clip(rgba, 0.0, 1.0) * 255.0).astype(np.uint8), mode="RGBA").save(OUT_DIR / "jute_rug.png", optimize=True)
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    Image.fromarray(height_to_normal(lum, strength=2.6)).save(OUT_DIR / "jute_rug_normal.jpg", quality=88, optimize=True)
    print("OK Alpha cutout: jute_rug.png")


def process_facade(src_path):
    im = Image.open(src_path).convert("RGB").resize((1600, 900), Image.Resampling.LANCZOS)
    im.save(OUT_DIR / "paris_facade.jpg", quality=92, optimize=True)
    print("OK Facade backdrop: paris_facade.jpg")


def main():
    save_pbr_set("oak_herringbone", find_latest("oak_herringbone_albedo_*.jpg"), size=1024, seamless=False, norm_strength=2.2, rough_base=0.38, rough_amp=0.18, invert_rough=True)
    save_pbr_set("venetian_plaster", find_latest("parisian_limestone_limewash_albedo_*.jpg"), size=1024, seamless=True, norm_strength=1.15, rough_base=0.84, rough_amp=0.08, invert_rough=True)
    save_pbr_set("calacatta_marble", find_latest("calacatta_marble_albedo_*.jpg"), size=1024, seamless=True, norm_strength=0.65, rough_base=0.22, rough_amp=0.09, invert_rough=True)
    save_pbr_set("walnut_wood", find_latest("american_walnut_albedo_*.jpg"), size=1024, seamless=True, norm_strength=2.0, rough_base=0.40, rough_amp=0.14, invert_rough=True)
    save_pbr_set("terracotta_linen", find_latest("terracotta_linen_embroidery_texture_*.jpg"), size=1024, seamless=False, norm_strength=2.8, rough_base=0.86, rough_amp=0.10, invert_rough=True)
    save_pbr_set("cable_knit", find_latest("oatmeal_cable_knit_wool_albedo_*.jpg"), size=1024, seamless=False, norm_strength=3.4, rough_base=0.92, rough_amp=0.06, invert_rough=True)
    save_pbr_set("washed_linen", find_latest("*linen*albedo*.jpg"), size=1024, seamless=True, norm_strength=2.8, rough_base=0.88, rough_amp=0.10, invert_rough=True)
    save_pbr_set("sage_velvet", find_latest("*velvet*.jpg"), size=1024, seamless=True, norm_strength=1.8, rough_base=0.82, rough_amp=0.10, invert_rough=True)
    save_pbr_set("trench_twill", find_latest("*twill*.jpg"), size=1024, seamless=False, norm_strength=3.2, rough_base=0.76, rough_amp=0.14, invert_rough=True)
    save_pbr_set("ivory_pleat", find_latest("*pleat*.jpg"), size=1024, seamless=False, norm_strength=4.2, rough_base=0.78, rough_amp=0.16, invert_rough=True)
    save_pbr_set("sage_jacquard", find_latest("*jacquard*.jpg"), size=1024, seamless=True, norm_strength=3.0, rough_base=0.74, rough_amp=0.16, invert_rough=True)
    process_eucalyptus(find_latest("eucalyptus_branches_sprite_sheet_*.jpg"))
    process_jute_rug(find_latest("*jute*.jpg"))
    process_facade(find_latest("parisian_haussmann_facade_*.jpg"))
    print("ALL FLEUR PBR ASSETS READY IN:", OUT_DIR)


if __name__ == "__main__":
    main()
