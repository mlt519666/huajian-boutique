"""Generate compact, high-craft procedural PBR textures for Blender boutique architecture & interior props."""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

OUT = Path(__file__).resolve().parent / 'textures'
OUT.mkdir(parents=True, exist_ok=True)


def save_png(arr, name):
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB')
    path = OUT / name
    img.save(path, optimize=True)
    print(f'Generated {name}: {path.stat().st_size / 1024:.1f} KB')


def gen_marble_vein():
    """256x256 warm Calacatta cream marble with organic flowing gold-taupe veins."""
    n = 256
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n
    # Multi-octave periodic domain-warped sine turbulence
    w1 = np.sin(2 * math.pi * (x * 2 + y * 1) + 1.4 * np.sin(2 * math.pi * (y * 2 - x)))
    w2 = np.sin(2 * math.pi * (x * 4 - y * 3 + 0.35 * w1))
    w3 = np.sin(2 * math.pi * (x * 7 + y * 5 + 0.25 * w2))
    vein = np.abs(np.sin(math.pi * (x * 1.5 + y * 1.0 + 0.28 * w1 + 0.12 * w2 + 0.05 * w3)))
    sharp_vein = np.exp(-((vein / 0.085) ** 2))
    soft_cloud = 0.5 + 0.5 * (0.6 * w1 + 0.4 * w2)

    # Warm ivory base -> taupe-gold mineral veins
    r = 247 - 12 * soft_cloud - 38 * sharp_vein
    g = 240 - 14 * soft_cloud - 42 * sharp_vein
    b = 226 - 16 * soft_cloud - 46 * sharp_vein
    arr = np.stack([r, g, b], axis=-1)
    save_png(arr, 'marble_vein.png')


def gen_fluted_wood():
    """256x256 warm boutique fluted oak paneling with deep AO grooves and subtle vertical grain."""
    n = 256
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n
    # 16 vertical architectural flutes across U
    flute_phase = 2 * math.pi * x * 16.0
    ridge = 0.5 + 0.5 * np.cos(flute_phase)
    # Soft studio AO in valleys + bright warm highlight on convex ribs
    shade = 0.72 + 0.28 * (ridge ** 0.65)
    # Subtle wood grain & vertical top-bottom grounding AO
    grain = 0.97 + 0.03 * np.sin(2 * math.pi * (x * 48 + 0.4 * np.sin(2 * math.pi * y * 3)))
    vert_ao = 0.90 + 0.10 * np.sin(math.pi * np.clip(y * 0.85 + 0.12, 0.0, 1.0))
    lum = shade * grain * vert_ao
    # Multiply-friendly bright neutral-warm map (tinted by baseColorFactor in Blender/Three)
    r = 250 * lum
    g = 244 * lum
    b = 234 * lum
    save_png(np.stack([r, g, b], axis=-1), 'fluted_wood.png')


def gen_awning_stripe():
    """256x256 Parisian boutique emerald & warm cream woven canvas awning stripes."""
    n = 256
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n
    # 12 alternating crisp stripes across U
    stripe = ((np.floor(x * 12.0).astype(np.int32)) % 2 == 0)
    # Subtle woven canvas micro-texture
    weave = 0.96 + 0.04 * (np.sin(2 * math.pi * x * 96) * np.sin(2 * math.pi * y * 96))
    # Subtle gold piping pinstripe along stripe borders
    edge_dist = np.abs((x * 12.0) - np.round(x * 12.0))
    piping = edge_dist < 0.045
    # Top-to-bottom sun-fade gradient
    grad = 0.90 + 0.10 * (1.0 - y * 0.6)

    r = np.where(stripe, 32.0, 245.0)
    g = np.where(stripe, 86.0, 234.0)
    b = np.where(stripe, 74.0, 206.0)
    r = np.where(piping, 212.0, r) * weave * grad
    g = np.where(piping, 176.0, g) * weave * grad
    b = np.where(piping, 102.0, b) * weave * grad
    save_png(np.stack([r, g, b], axis=-1), 'awning_stripe.png')


def gen_velvet_plush():
    """256x256 plush boutique velvet sheen with vertical drapery fold shading (multiply-tintable)."""
    n = 256
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n
    fold = 0.5 + 0.5 * np.sin(2 * math.pi * x * 6.0)
    # Velvet rim-like soft sheen + subtle vertical luster
    sheen = 0.78 + 0.22 * (fold ** 0.8) + 0.08 * np.exp(-((y - 0.58) / 0.24) ** 2)
    micro = 0.985 + 0.015 * np.sin(2 * math.pi * (x * 64 + y * 32))
    v = np.clip(sheen * micro, 0.0, 1.0)
    r = 252 * v
    g = 248 * v
    b = 246 * v
    save_png(np.stack([r, g, b], axis=-1), 'velvet_plush.png')


def gen_brass_brushed():
    """128x128 fine brushed satin champagne-gold brass texture."""
    n = 128
    rng = np.random.default_rng(42)
    # Horizontal brushed hairline streaks
    streaks = rng.normal(0.0, 1.0, (n, 8)).astype(np.float32)
    img = Image.fromarray(np.clip(128 + streaks * 40, 0, 255).astype(np.uint8), 'L').resize((n, n), Image.BILINEAR)
    img = img.filter(ImageFilter.GaussianBlur(radius=0.6))
    s = np.asarray(img, dtype=np.float32) / 255.0
    lum = 0.88 + 0.16 * s
    r = 242 * lum
    g = 212 * lum
    b = 148 * lum
    save_png(np.stack([r, g, b], axis=-1), 'brass_brushed.png')


if __name__ == '__main__':
    gen_marble_vein()
    gen_fluted_wood()
    gen_awning_stripe()
    gen_velvet_plush()
    gen_brass_brushed()
