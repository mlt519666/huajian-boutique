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

    # Soft cheek blush (stronger when excited, softer when happy, subtle warm flush when annoyed)
    if style in ('woman', 'boy', 'girl') or expr == 'excited':
        blush = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        bd = ImageDraw.Draw(blush, 'RGBA')
        base_a = 64 if style == 'girl' else (50 if style == 'boy' else (44 if style == 'woman' else 24))
        if expr == 'excited':
            base_a = min(92, base_a + 32)
        elif expr == 'annoyed':
            base_a = max(18, base_a - 16)
        for cx in (164, 348):
            bd.ellipse((cx - 36, 278, cx + 36, 314), fill=(242, 128, 134, base_a))
        blush = blush.filter(ImageFilter.GaussianBlur(17))
        img = Image.alpha_composite(img, blush)

    eye_y = 256 if is_kid else 248
    eye_dx = 57 if is_kid else 56
    ew = 32 if is_kid else (30 if style == 'woman' else 28)
    eh = 23 if is_kid else (20 if style == 'woman' else 15)

    iris_rx = 20 if is_kid else (17 if style == 'woman' else 14)
    iris_ry = 22 if is_kid else (19 if style == 'woman' else 15)

    # Distinct warm eye palettes per archetype
    palettes = {
        'woman': ((44, 28, 34), (118, 70, 68), (192, 132, 108)),
        'man':   ((32, 26, 30), (74, 58, 52),  (128, 104, 88)),
        'boy':   ((38, 28, 24), (108, 74, 48), (186, 136, 82)),
        'girl':  ((46, 28, 38), (124, 72, 82), (206, 144, 138)),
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
            lash_w = 6 if style == 'woman' else 5
            d.arc((cx - ew - 2, cy - eh - 3, cx + ew + 2, cy + eh + 4), 192, 348, fill=(32, 22, 24, 255), width=lash_w)
            if style in ('woman', 'girl'):
                ox = cx + side * (ew - 1)
                oy = cy - int(eh * 0.18)
                d.line((ox, oy, ox + side * 8, oy - 5), fill=(32, 22, 24, 245), width=3)
        else:
            # Almond eye (shifted gaze for curious, half-lidded droop for annoyed!)
            gaze_dx = 6 if expr == 'curious' else 0
            gaze_dy = -2 if expr == 'curious' else (2 if expr == 'annoyed' else 1)
            eye_layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
            ed = ImageDraw.Draw(eye_layer, 'RGBA')
            ed.ellipse((cx - ew, cy - eh, cx + ew, cy + eh), fill=(252, 249, 246, 255))
            ed.rectangle((cx - ew, cy - eh, cx + ew, cy - int(eh * 0.25)), fill=(220, 212, 210, 125))
            ix, iy = cx + gaze_dx, cy + gaze_dy
            ed.ellipse((ix - iris_rx, iy - iris_ry, ix + iris_rx, iy + iris_ry), fill=(*iris_top, 255))
            ed.ellipse((ix - iris_rx + 3, iy - iris_ry + 7, ix + iris_rx - 3, iy + iris_ry - 1), fill=(*iris_mid, 255))
            ed.ellipse((ix - iris_rx + 5, iy + 1, ix + iris_rx - 5, iy + iris_ry - 2), fill=(*iris_low, 255))
            pr = int(iris_rx * 0.45)
            ed.ellipse((ix - pr, iy - pr, ix + pr, iy + pr), fill=(24, 18, 20, 255))
            hl1 = 6 if is_kid else (5 if style == 'woman' else 4)
            ed.ellipse((ix - int(iris_rx * 0.42) - hl1, iy - int(iris_ry * 0.34) - hl1,
                        ix - int(iris_rx * 0.42) + hl1, iy - int(iris_ry * 0.34) + hl1), fill=(255, 255, 255, 248))
            if expr != 'annoyed':
                ed.ellipse((ix + int(iris_rx * 0.36) - 2, iy + int(iris_ry * 0.34) - 2,
                            ix + int(iris_rx * 0.36) + 2, iy + int(iris_ry * 0.34) + 2), fill=(255, 252, 245, 230))
            # Half-lidded impatient upper eyelid mask for annoyed!
            mask = Image.new('L', (W, H), 0)
            md = ImageDraw.Draw(mask)
            md.ellipse((cx - ew, cy - eh, cx + ew, cy + eh), fill=255)
            if expr == 'annoyed':
                # Cut diagonal annoyed upper lid
                poly = [(cx - ew - 4, cy - eh - 4), (cx + ew + 4, cy - eh - 4),
                        (cx + ew + 4, cy - (4 if side > 0 else 10)),
                        (cx - ew - 4, cy - (10 if side > 0 else 4))]
                md.polygon(poly, fill=0)
            img.paste(eye_layer, (0, 0), mask)
            d = ImageDraw.Draw(img, 'RGBA')
            lash_w = 6 if style == 'woman' else (5 if style == 'girl' else 4)
            if expr == 'annoyed':
                # Sharp slanted upper eyelid crease
                y_in = cy - 4
                y_out = cy - 11
                d.line((cx - side * (ew + 1), y_in, cx + side * (ew + 1), y_out), fill=(36, 24, 24, 255), width=lash_w)
            else:
                d.arc((cx - ew - 2, cy - eh - 1, cx + ew + 2, cy + eh + 4), 192, 348, fill=(34, 24, 24, 255), width=lash_w)
                if style in ('woman', 'girl'):
                    ox = cx + side * (ew - 1)
                    oy = cy - int(eh * 0.16)
                    d.line((ox, oy, ox + side * 7, oy - 4), fill=(34, 24, 24, 245), width=3)

        # Double eyelid fold
        if expr != 'annoyed':
            d.arc((cx - ew + 5, cy - eh - 7, cx + ew - 5, cy + eh - 3), 205, 335, fill=(154, 102, 86, 105), width=2)

        # Expressive eyebrows!
        brow_y = cy - eh - (13 if is_kid else 15)
        brow_w = 6 if is_man else (4 if style == 'woman' else 5)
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

    # Subtle nose shadow
    d.arc((248, 284, 264, 297), 25, 155, fill=(164, 106, 86, 120), width=2)

    # Expressive mouths!
    my = 324 if is_kid else 323
    if expr == 'excited':
        # Wide joyful open smile!
        d.chord((226, my - 8, 286, my + 24), 4, 176, fill=(218, 96, 102, 235))
        d.chord((234, my + 4, 278, my + 22), 10, 170, fill=(244, 146, 152, 220))
        d.line((228, my + 7, 284, my + 7), fill=(255, 252, 248, 230), width=4)
        d.arc((226, my - 8, 286, my + 24), 4, 176, fill=(144, 62, 66, 230), width=3)
    elif expr == 'curious':
        # Cute thoughtful pursed 'o' or tilted pensive mouth
        if is_man:
            d.line((240, my + 4, 274, my + 1), fill=(138, 84, 70, 215), width=3)
        else:
            d.ellipse((247, my - 1, 265, my + 14), fill=(214, 114, 116, 205), outline=(154, 72, 74, 220), width=2)
    elif expr == 'annoyed':
        # Impatient downturned frown / pout
        d.arc((232, my + 2, 280, my + 28), 200, 340, fill=(142, 74, 68, 235), width=4)
    else:
        # Warm happy boutique smile
        if style == 'woman':
            d.chord((234, my - 4, 278, my + 12), 6, 174, fill=(214, 118, 116, 205))
            d.arc((232, my - 11, 280, my + 6), 20, 160, fill=(152, 74, 72, 220), width=3)
            d.ellipse((249, my + 3, 263, my + 7), fill=(250, 198, 194, 140))
        elif is_man:
            d.arc((231, my - 10, 281, my + 7), 22, 158, fill=(138, 86, 72, 215), width=3)
        else:
            d.arc((234, my - 12, 278, my + 8), 18, 162, fill=(152, 76, 68, 230), width=3)
            d.chord((238, my - 1, 274, my + 11), 12, 168, fill=(224, 126, 122, 175))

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
