"""
Process generated French floral cotton-linen dress PBR + synthesize high-res 1024px
photorealistic human skin micro-pore PBR (Albedo + Pore Normal + Oil/Matte Roughness)
and soft editorial realistic human face UV maps (iris highlights, natural lashes,
arched brows, soft nose/lip/cheek shading) into public/assets/fleur_pbr/.
"""
import glob
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART_DIR = Path(r"C:\Users\mm\AppData\Roaming\orca\agy-sessions\20e4f62048458c9f2a202e0c0fca1296\brain\0276d1a5-632a-46b0-9692-f8e2745ed557")
ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "assets" / "fleur_pbr"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def height_to_normal(gray, strength=2.0):
    p = np.pad(gray, 1, mode="wrap")
    gx = (p[:-2, 2:] + 2.0 * p[1:-1, 2:] + p[2:, 2:]) - (p[:-2, :-2] + 2.0 * p[1:-1, :-2] + p[2:, :-2])
    gy = (p[2:, :-2] + 2.0 * p[2:, 1:-1] + p[2:, 2:]) - (p[:-2, :-2] + 2.0 * p[:-2, 1:-1] + p[:-2, 2:])
    nx, ny, nz = -gx * strength, gy * strength, np.ones_like(gray)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-8
    out = np.stack([(nx / norm) * 0.5 + 0.5, (ny / norm) * 0.5 + 0.5, (nz / norm) * 0.5 + 0.5], axis=-1)
    return (np.clip(out, 0.0, 1.0) * 255.0).astype(np.uint8)


def process_floral_dress():
    matches = sorted(glob.glob(str(ART_DIR / "french_floral_cotton_linen_albedo_*.jpg")))
    if not matches:
        raise FileNotFoundError("Missing french_floral_cotton_linen_albedo")
    im = Image.open(matches[-1]).convert("RGB").resize((1024, 1024), Image.Resampling.LANCZOS)
    arr = np.asarray(im, dtype=np.float32) / 255.0
    im.save(OUT_DIR / "floral_dress_albedo.jpg", quality=92, optimize=True)
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    blur = np.asarray(Image.fromarray((lum * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius=8)), dtype=np.float32) / 255.0
    detail = np.clip(0.5 + (lum - blur) * 2.0, 0.0, 1.0)
    Image.fromarray(height_to_normal(detail, strength=2.4)).save(OUT_DIR / "floral_dress_normal.jpg", quality=90, optimize=True)
    rough = np.clip(0.86 + (0.5 - detail) * 0.16, 0.2, 0.98)
    Image.fromarray((rough * 255).astype(np.uint8), mode="L").save(OUT_DIR / "floral_dress_rough.jpg", quality=88, optimize=True)
    print("OK floral_dress PBR")


def gen_human_skin_pbr(size=1024):
    """Synthesize natural multi-scale human skin micro-pore Albedo, Normal & Roughness maps."""
    rng = np.random.default_rng(2026)
    # Multi-octave organic skin micro-relief (micro-pores + subtle criss-cross skin lines + soft subsurface mottling)
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    base_noise = rng.normal(0.0, 1.0, (size, size)).astype(np.float32)
    # Fine pores (1-2px) + medium dermal texture (4-8px) + broad subtle warm/cool vascular mottling (32-64px)
    n_fine = np.asarray(Image.fromarray(np.clip(base_noise * 45 + 128, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius=1.1)), dtype=np.float32) / 255.0 - 0.5
    n_med = np.asarray(Image.fromarray(np.clip(base_noise * 65 + 128, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius=4.5)), dtype=np.float32) / 255.0 - 0.5
    n_broad = np.asarray(Image.fromarray(np.clip(base_noise * 95 + 128, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius=28.0)), dtype=np.float32) / 255.0 - 0.5

    # Delicate dermal criss-cross micro-grooves (realistic back-of-hand & forearm skin grain!)
    g1 = np.sin(2 * math.pi * (x * 46.0 + y * 24.0 + n_med * 3.5))
    g2 = np.sin(2 * math.pi * (x * 38.0 - y * 30.0 + n_med * 3.0))
    pores = -np.maximum(0.0, n_fine * 3.0 - 0.18) * 0.55
    height = np.clip(0.5 + 0.18 * n_fine + 0.25 * n_med + 0.08 * g1 * g2 + pores, 0.0, 1.0)

    # Warm healthy fair-medium human skin albedo with delicate rose/peach capillary variation
    r = np.clip(0.895 + 0.045 * n_broad + 0.018 * n_med + 0.012 * (height - 0.5), 0.0, 1.0)
    g = np.clip(0.735 + 0.028 * n_broad + 0.014 * n_med + 0.014 * (height - 0.5), 0.0, 1.0)
    b = np.clip(0.628 + 0.020 * n_broad + 0.012 * n_med + 0.014 * (height - 0.5), 0.0, 1.0)
    albedo = (np.stack([r, g, b], axis=-1) * 255.0).astype(np.uint8)
    Image.fromarray(albedo).save(OUT_DIR / "human_skin_albedo.jpg", quality=92, optimize=True)

    normal = height_to_normal(height, strength=1.55)
    Image.fromarray(normal).save(OUT_DIR / "human_skin_normal.jpg", quality=90, optimize=True)

    # Skin specular roughness (pores slightly rougher, skin ridges softly satin ~0.46-0.62)
    rough = np.clip(0.54 - (height - 0.5) * 0.22 + n_broad * 0.08, 0.34, 0.78)
    Image.fromarray((rough * 255.0).astype(np.uint8), mode="L").save(OUT_DIR / "human_skin_rough.jpg", quality=88, optimize=True)
    print("OK human_skin PBR (1024x1024)")


def gen_editorial_face(name, skin_rgb, lip_rgb, brow_rgb, iris_rgb, female=True, kid=False, size=1024):
    """Paint a soft, realistic editorial human face UV map over natural human skin pore texture."""
    skin_im = Image.open(OUT_DIR / "human_skin_albedo.jpg").convert("RGB").resize((size, size), Image.Resampling.LANCZOS)
    arr = np.asarray(skin_im, dtype=np.float32) / 255.0
    # Tint skin base cleanly
    scale = np.array(skin_rgb, dtype=np.float32) / np.array([228.0, 187.0, 160.0], dtype=np.float32)
    arr = np.clip(arr * scale[None, None, :], 0.0, 1.0)

    # Add soft volumetric facial lighting/blush/eye-socket/nose shading via radial Gaussians
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size

    def add_blob(cx, cy, rx, ry, col_rgb, alpha):
        nonlocal arr
        d2 = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
        w = np.exp(-d2 * 1.8) * alpha
        c = np.array(col_rgb, dtype=np.float32) / 255.0
        arr = arr * (1.0 - w[:, :, None]) + c[None, None, :] * w[:, :, None]

    # Soft warm rosy cheek blush
    blush_a = 0.22 if female else (0.18 if kid else 0.10)
    add_blob(0.32, 0.56, 0.095, 0.075, (224, 138, 128), blush_a)
    add_blob(0.68, 0.56, 0.095, 0.075, (224, 138, 128), blush_a)
    # Soft eye socket ambient depth
    add_blob(0.37, 0.455, 0.068, 0.036, (162, 118, 98), 0.24)
    add_blob(0.63, 0.455, 0.068, 0.036, (162, 118, 98), 0.24)
    # Subtle nose bridge highlight & nostril underside soft shadow
    add_blob(0.50, 0.52, 0.020, 0.070, (250, 224, 206), 0.20)
    add_blob(0.50, 0.595, 0.042, 0.022, (165, 118, 96), 0.24)
    add_blob(0.478, 0.596, 0.011, 0.008, (128, 86, 68), 0.38)
    add_blob(0.522, 0.596, 0.011, 0.008, (128, 86, 68), 0.38)
    # Subtle philtrum & chin dimple shading
    add_blob(0.50, 0.725, 0.055, 0.020, (170, 124, 102), 0.18)

    im = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8), mode="RGB")
    overlay = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    dr = ImageDraw.Draw(overlay)

    # Soft realistic eyes (almond sclera, shaded iris, dark pupil, warm specular catchlight, upper lash line!)
    eye_y = int(size * (0.470 if kid else 0.458))
    eye_dx = int(size * 0.134)
    ew = int(size * (0.068 if kid else (0.066 if female else 0.062)))
    eh = int(size * (0.036 if kid else (0.032 if female else 0.026)))

    for side in (-1, 1):
        ex = size // 2 + side * eye_dx
        # Almond sclera
        dr.ellipse([ex - ew, eye_y - eh, ex + ew, eye_y + eh], fill=(246, 240, 236, 240))
        # Natural iris + dark outer limbal ring
        ir = int(eh * (1.02 if kid else 0.92))
        dr.ellipse([ex - ir, eye_y - ir, ex + ir, eye_y + ir], fill=(*tuple(int(c * 0.55) for c in iris_rgb), 255))
        dr.ellipse([ex - ir + 3, eye_y - ir + 3, ex + ir - 3, eye_y + ir - 3], fill=(*iris_rgb, 255))
        # Pupil
        pr = max(4, int(ir * 0.48))
        dr.ellipse([ex - pr, eye_y - pr, ex + pr, eye_y + pr], fill=(26, 20, 18, 255))
        # Soft sunlit window catchlights!
        dr.ellipse([ex + int(ir * 0.22), eye_y - int(ir * 0.46), ex + int(ir * 0.56), eye_y - int(ir * 0.14)], fill=(255, 252, 246, 235))
        dr.ellipse([ex - int(ir * 0.40), eye_y + int(ir * 0.20), ex - int(ir * 0.22), eye_y + int(ir * 0.36)], fill=(255, 244, 224, 150))
        # Upper lash line + subtle eyelid crease
        dr.arc([ex - ew - 3, eye_y - eh - 2, ex + ew + 3, eye_y + eh + 2], start=192, end=348, fill=(52, 34, 26, 235), width=max(4, size // 180))
        dr.arc([ex - ew - 2, eye_y - eh - int(eh * 0.65), ex + ew + 2, eye_y + eh], start=205, end=335, fill=(142, 98, 78, 125), width=max(2, size // 320))

        # Sculpted feathered natural eyebrows!
        by = eye_y - int(size * (0.056 if female else 0.048))
        bw_thick = max(7, int(size * (0.011 if female else 0.017)))
        pts = []
        for k in range(11):
            t = k / 10.0
            bx = ex - side * int(ew * 1.15) + side * int(ew * 2.45 * t)
            arch = -int(size * (0.015 if female else 0.008) * math.sin(t * math.pi))
            pts.append((bx, by + arch))
        dr.line(pts, fill=(*brow_rgb, 205), width=bw_thick, joint="curve")

    # Natural smiling lips (upper cupid's bow + fuller lower lip + soft lip corner dimples!)
    ly = int(size * (0.672 if kid else 0.678))
    lw = int(size * (0.078 if kid else (0.090 if female else 0.082)))
    lh = int(size * (0.028 if female else 0.022))
    # Lower lip
    dr.ellipse([size // 2 - lw, ly - int(lh * 0.35), size // 2 + lw, ly + int(lh * 1.25)], fill=(*lip_rgb, 215))
    # Upper lip bow
    dr.ellipse([size // 2 - int(lw * 0.92), ly - int(lh * 0.95), size // 2 + int(lw * 0.12), ly + int(lh * 0.35)], fill=(*tuple(int(c * 0.92) for c in lip_rgb), 220))
    dr.ellipse([size // 2 - int(lw * 0.12), ly - int(lh * 0.95), size // 2 + int(lw * 0.92), ly + int(lh * 0.35)], fill=(*tuple(int(c * 0.92) for c in lip_rgb), 220))
    # Gentle warm smile parting line
    dr.arc([size // 2 - lw - 4, ly - int(lh * 1.1), size // 2 + lw + 4, ly + int(lh * 0.72)], start=14, end=166, fill=(134, 72, 66, 200), width=max(3, size // 260))
    # Soft gloss highlight on lower lip
    dr.ellipse([size // 2 - int(lw * 0.36), ly + int(lh * 0.35), size // 2 + int(lw * 0.36), ly + int(lh * 0.80)], fill=(255, 232, 224, 95))

    overlay = overlay.filter(ImageFilter.GaussianBlur(radius=1.6))
    final = Image.alpha_composite(im.convert("RGBA"), overlay).convert("RGB")
    final.save(OUT_DIR / f"{name}.jpg", quality=92, optimize=True)
    print(f"OK face texture: {name}.jpg")


def main():
    process_floral_dress()
    gen_human_skin_pbr(1024)
    gen_editorial_face("face_woman_real", (234, 196, 170), (198, 118, 110), (88, 56, 42), (108, 72, 48), female=True, kid=False)
    gen_editorial_face("face_man_real",   (222, 182, 154), (176, 114, 102), (62, 44, 34), (78, 54, 40), female=False, kid=False)
    gen_editorial_face("face_girl_real",  (238, 202, 178), (206, 130, 122), (82, 54, 40), (96, 66, 46), female=True, kid=True)
    gen_editorial_face("face_boy_real",   (228, 188, 162), (186, 122, 110), (68, 48, 36), (82, 58, 42), female=False, kid=True)
    print("ALL SKIN, FLORAL DRESS & REALISTIC FACE ASSETS READY!")


if __name__ == "__main__":
    main()
