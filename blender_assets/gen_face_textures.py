"""Generate high-craft rendered textures for Blender characters:
1. 512x512 2x2 Facial Expression Atlas per archetype (happy, excited/starry, curious/browsing, annoyed/impatient)
   - Quadrant (0,0) Top-Left:     happy   (warm smiling eyes, gentle smile)
   - Quadrant (1,0) Top-Right:    excited (sparkling starry eyes / delighted open smile, rosy glow)
   - Quadrant (0,1) Bottom-Left:  curious (thoughtful raised brow, side glance, cute 'o' / pensive mouth)
   - Quadrant (1,1) Bottom-Right: annoyed (slanted furrowed brows, half-lidded impatient eyes, pout/frown)
2. 256x256 Silky Hair Strand + Angel-Ring Sheen texture (grayscale-tinted so any hair color multiplies cleanly!)
3. 256x256 Woven Boutique Fabric + Soft AO shading texture (gives blouses, blazers, skirts real rendered depth!)
"""
import math
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent / 'textures'
OUT.mkdir(parents=True, exist_ok=True)


def render_single_expression(skin_rgb, style='woman', expr='happy'):
    W = H = 512  # 2x supersampled per quadrant -> downscaled to 256x256 inside 512x512 atlas
    img = Image.new('RGBA', (W, H), (*skin_rgb, 255))

    is_kid = style in ('boy', 'girl')
    is_man = style == 'man'

    # Subtle sunlit cheek warmth (natural editorial tone, zero cartoon pink blobs)
    blush = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    bd = ImageDraw.Draw(blush, 'RGBA')
    base_a = 34 if style == 'girl' else (26 if style == 'boy' else (28 if style == 'woman' else 14))
    if expr == 'excited':
        base_a = min(48, base_a + 14)
    elif expr == 'annoyed':
        base_a = max(10, base_a - 10)
    for cx in (176, 336):
        bd.ellipse((cx - 34, 276, cx + 34, 308), fill=(214, 128, 112, base_a))
    blush = blush.filter(ImageFilter.GaussianBlur(20))
    img = Image.alpha_composite(img, blush)

    # Refined 6.5-head natural facial geometry (eliminates oversized doll eyes)
    eye_y = 252 if is_kid else 248
    eye_dx = 54 if is_kid else 56
    ew = 22 if is_kid else (21 if style == 'woman' else 20)
    eh = 13 if is_kid else (11 if style == 'woman' else 9)

    iris_rx = 12 if is_kid else (10 if style == 'woman' else 9)
    iris_ry = 12 if is_kid else (10 if style == 'woman' else 9)

    # Natural warm chestnut / espresso iris palettes
    palettes = {
        'woman': ((46, 30, 22), (96, 62, 44), (146, 102, 74)),
        'man':   ((34, 24, 20), (70, 50, 38), (112, 86, 68)),
        'boy':   ((40, 28, 22), (88, 60, 42), (138, 100, 68)),
        'girl':  ((48, 30, 24), (102, 64, 48), (154, 108, 82)),
    }
    iris_top, iris_mid, iris_low = palettes[style]
    d = ImageDraw.Draw(img, 'RGBA')

    for side in (-1, 1):
        cx = 256 + side * eye_dx
        cy = eye_y

        if expr == 'excited' and style in ('woman', 'girl', 'boy'):
            # Joyful sparkling starry eyes (wider highlight + bright star catchlight!)
            eye_layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
            ed = ImageDraw.Draw(eye_layer, 'RGBA')
            ed.ellipse((cx - ew, cy - eh - 2, cx + ew, cy + eh + 1), fill=(254, 251, 248, 255))
            iy = cy + 1
            ed.ellipse((cx - iris_rx - 1, iy - iris_ry - 1, cx + iris_rx + 1, iy + iris_ry + 1), fill=(*iris_top, 255))
            ed.ellipse((cx - iris_rx + 2, iy - iris_ry + 7, cx + iris_rx - 2, iy + iris_ry - 1), fill=(*iris_mid, 255))
            ed.ellipse((cx - iris_rx + 4, iy + 2, cx + iris_rx - 4, iy + iris_ry - 2), fill=(*iris_low, 255))
            pr = int(iris_rx * 0.42)
            ed.ellipse((cx - pr, iy - pr, cx + pr, iy + pr), fill=(22, 16, 20, 255))
            # Sparkling 4-point star highlight!
            sx, sy = cx - int(iris_rx * 0.35), iy - int(iris_ry * 0.28)
            ed.polygon([(sx, sy - 8), (sx + 2, sy - 2), (sx + 8, sy), (sx + 2, sy + 2),
                        (sx, sy + 8), (sx - 2, sy + 2), (sx - 8, sy), (sx - 2, sy - 2)], fill=(255, 255, 255, 255))
            ed.ellipse((cx + int(iris_rx * 0.32) - 3, iy + int(iris_ry * 0.32) - 3,
                        cx + int(iris_rx * 0.32) + 3, iy + int(iris_ry * 0.32) + 3), fill=(255, 252, 228, 240))
            mask = Image.new('L', (W, H), 0)
            ImageDraw.Draw(mask).ellipse((cx - ew, cy - eh - 2, cx + ew, cy + eh + 1), fill=255)
            img.paste(eye_layer, (0, 0), mask)
            d = ImageDraw.Draw(img, 'RGBA')
            lash_w = 4 if style == 'woman' else 3
            d.arc((cx - ew - 1, cy - eh - 2, cx + ew + 1, cy + eh + 3), 192, 348, fill=(40, 26, 20, 240), width=lash_w)
        else:
            # Refined natural almond eye
            gaze_dx = 4 if expr == 'curious' else 0
            gaze_dy = -1 if expr == 'curious' else (1 if expr == 'annoyed' else 0)
            eye_layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
            ed = ImageDraw.Draw(eye_layer, 'RGBA')
            ed.ellipse((cx - ew, cy - eh, cx + ew, cy + eh), fill=(250, 245, 239, 255))
            ed.rectangle((cx - ew, cy - eh, cx + ew, cy - int(eh * 0.25)), fill=(214, 204, 196, 110))
            ix, iy = cx + gaze_dx, cy + gaze_dy
            ed.ellipse((ix - iris_rx, iy - iris_ry, ix + iris_rx, iy + iris_ry), fill=(*iris_top, 255))
            ed.ellipse((ix - iris_rx + 2, iy - iris_ry + 4, ix + iris_rx - 2, iy + iris_ry - 1), fill=(*iris_mid, 255))
            ed.ellipse((ix - iris_rx + 3, iy + 1, ix + iris_rx - 3, iy + iris_ry - 1), fill=(*iris_low, 255))
            pr = int(iris_rx * 0.48)
            ed.ellipse((ix - pr, iy - pr, ix + pr, iy + pr), fill=(26, 18, 16, 255))
            hl1 = 3
            ed.ellipse((ix - int(iris_rx * 0.38) - hl1, iy - int(iris_ry * 0.30) - hl1,
                        ix - int(iris_rx * 0.38) + hl1, iy - int(iris_ry * 0.30) + hl1), fill=(255, 255, 255, 242))
            mask = Image.new('L', (W, H), 0)
            md = ImageDraw.Draw(mask)
            md.ellipse((cx - ew, cy - eh, cx + ew, cy + eh), fill=255)
            if expr == 'annoyed':
                poly = [(cx - ew - 4, cy - eh - 4), (cx + ew + 4, cy - eh - 4),
                        (cx + ew + 4, cy - (2 if side > 0 else 6)),
                        (cx - ew - 4, cy - (6 if side > 0 else 2))]
                md.polygon(poly, fill=0)
            img.paste(eye_layer, (0, 0), mask)
            d = ImageDraw.Draw(img, 'RGBA')
            lash_w = 4 if style == 'woman' else 3
            if expr == 'annoyed':
                d.line((cx - side * (ew + 1), cy - 2, cx + side * (ew + 1), cy - 7), fill=(42, 28, 22, 245), width=lash_w)
            else:
                d.arc((cx - ew - 1, cy - eh - 1, cx + ew + 1, cy + eh + 3), 192, 348, fill=(42, 28, 22, 240), width=lash_w)

        # Delicate natural eyelid crease
        if expr != 'annoyed':
            d.arc((cx - ew + 3, cy - eh - 6, cx + ew - 3, cy + eh - 2), 205, 335, fill=(154, 108, 86, 85), width=2)

        # Natural feathered eyebrows
        brow_y = cy - eh - (12 if is_kid else 14)
        brow_w = 5 if is_man else 4
        brow_col = (48, 34, 28, 235) if is_man else (76, 52, 42, 225)
        if expr == 'annoyed':
            # Furrowed V-angled brows
            d.line((cx - side * 26, brow_y + 7, cx + side * 26, brow_y - 4), fill=brow_col, width=brow_w + 1)
        elif expr == 'curious':
            # Asymmetric inquisitive brow (one raised higher!)
            lift = -7 if side > 0 else 2
            d.arc((cx - 26, brow_y - 5 + lift, cx + 26, brow_y + 15 + lift), 205, 335, fill=brow_col, width=brow_w)
        elif expr == 'excited':
            # High joyful curved brows
            d.arc((cx - 26, brow_y - 10, cx + 26, brow_y + 12), 202, 338, fill=brow_col, width=brow_w)
        else:
            if is_man:
                d.line((cx - side * 26, brow_y + 3, cx + side * 8, brow_y - 2, cx + side * 28, brow_y + 2),
                       fill=brow_col, width=brow_w, joint='curve')
            else:
                d.arc((cx - 26, brow_y - 4, cx + 26, brow_y + 15), 208, 332, fill=brow_col, width=brow_w)

    # Natural warm rose-terracotta lips & delicate nose shadow
    d.line((256, 258, 259, 279, 252, 286), fill=(158, 108, 82, 115), width=3)

    # Expressive mouths (subtle natural scale)
    my = 318 if is_kid else 316
    if expr == 'excited':
        d.chord((232, my - 5, 280, my + 16), 4, 176, fill=(192, 96, 94, 225))
        d.arc((232, my - 5, 280, my + 16), 4, 176, fill=(138, 62, 58, 220), width=2)
    elif expr == 'curious':
        d.line((242, my + 4, 270, my + 2), fill=(148, 86, 74, 215), width=3)
    elif expr == 'annoyed':
        d.arc((236, my + 3, 276, my + 22), 202, 338, fill=(142, 74, 68, 225), width=3)
    else:
        if style == 'woman':
            d.chord((234, my - 3, 278, my + 10), 6, 174, fill=(186, 102, 96, 205))
            d.arc((233, my - 9, 279, my + 5), 20, 160, fill=(142, 70, 66, 215), width=2)
        elif is_man:
            d.arc((234, my - 8, 278, my + 5), 22, 158, fill=(134, 84, 70, 210), width=3)
        else:
            d.arc((236, my - 10, 276, my + 6), 18, 162, fill=(148, 76, 68, 220), width=3)

    return img.convert('RGB').resize((256, 256), Image.Resampling.LANCZOS)


def build_expression_atlas(filename, skin_rgb, style):
    """Compose 512x512 2x2 expression atlas:
    (0,0)=happy, (256,0)=excited, (0,256)=curious, (256,256)=annoyed.
    """
    atlas = Image.new('RGB', (512, 512), skin_rgb)
    layout = [('happy', 0, 0), ('excited', 256, 0), ('curious', 0, 256), ('annoyed', 256, 256)]
    for expr, ox, oy in layout:
        tile = render_single_expression(skin_rgb, style, expr)
        atlas.paste(tile, (ox, oy))
    atlas.save(OUT / filename, optimize=True)
    print('Saved 4-expression atlas:', OUT / filename)


def build_hair_sheen_texture():
    """Silky anisotropic hair strand + angel-ring sheen luminance map (multiplies cleanly with any Mat_Hair color)."""
    W = H = 256
    img = Image.new('RGB', (W, H), (210, 210, 210))
    px = img.load()
    rng = random.Random(42)
    strands = [rng.uniform(-16, 16) for _ in range(W)]
    for y in range(H):
        v = y / (H - 1)
        # Soft root-to-tip shading + bright silky angel-ring halo band around v=0.34
        halo = 46.0 * math.exp(-((v - 0.34) / 0.11) ** 2)
        halo2 = 18.0 * math.exp(-((v - 0.72) / 0.16) ** 2)
        grad = 192.0 + 18.0 * (1.0 - abs(v - 0.45) * 1.4)
        for x in range(W):
            s = strands[x] * (0.7 + 0.3 * math.sin(v * 9.0 + x * 0.2))
            val = int(max(135, min(255, grad + halo + halo2 + s)))
            px[x, y] = (val, int(val * 0.99), int(val * 0.97))
    img = img.filter(ImageFilter.GaussianBlur(0.6))
    img.save(OUT / 'hair_sheen.png', optimize=True)
    print('Saved hair sheen texture')


def build_fabric_weave_texture():
    """Soft woven boutique textile + subtle ambient-occlusion top-to-bottom shading (multiplies cleanly with Mat_Top/Mat_Bottom)."""
    W = H = 256
    img = Image.new('RGB', (W, H), (225, 225, 225))
    px = img.load()
    for y in range(H):
        v = y / (H - 1)
        # Subtle Studio lighting gradient: top lit slightly brighter, lower hem softly shaded
        ao = 238.0 - 34.0 * (v ** 1.3)
        for x in range(W):
            weave = 5.0 * math.sin((x + y) * 1.15) + 3.0 * math.cos((x - y) * 1.15)
            pleat = 7.0 * math.sin(x * math.pi * 16 / W)
            val = int(max(165, min(252, ao + weave + pleat * 0.45)))
            px[x, y] = (val, val, int(val * 0.995))
    img.save(OUT / 'fabric_weave.png', optimize=True)
    print('Saved fabric weave texture')


if __name__ == '__main__':
    build_expression_atlas('face_woman.png', (238, 202, 178), 'woman')
    build_expression_atlas('face_man.png', (226, 188, 162), 'man')
    build_expression_atlas('face_boy.png', (240, 204, 180), 'boy')
    build_expression_atlas('face_girl.png', (242, 206, 182), 'girl')
    build_hair_sheen_texture()
    build_fabric_weave_texture()
