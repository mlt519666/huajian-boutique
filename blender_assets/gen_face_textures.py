"""Generate crisp 512x512 (2x supersampled) stylized fashion-boutique character face textures.
Key art-direction rules:
- Almond-shaped eyes with iris filling vertical height (no stark white ring below iris -> natural, warm, attractive).
- Rich iris gradient + deep pupil + crisp dual specular catchlights + sleek curved lashes.
- Clean, warm skin tone with delicate cheek blush (woman/kids) and zero blotchy shading rings.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent / 'textures'
OUT.mkdir(parents=True, exist_ok=True)


def draw_face(filename, skin_rgb, style='woman'):
    W = H = 1024
    img = Image.new('RGBA', (W, H), (*skin_rgb, 255))

    # Soft peach cheek blush for woman, boy, girl (none for man)
    if style in ('woman', 'boy', 'girl'):
        blush = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        bd = ImageDraw.Draw(blush, 'RGBA')
        alpha = 62 if style == 'girl' else (48 if style == 'boy' else 40)
        for cx in (330, 694):
            bd.ellipse((cx - 66, 560, cx + 66, 628), fill=(242, 134, 136, alpha))
        blush = blush.filter(ImageFilter.GaussianBlur(34))
        img = Image.alpha_composite(img, blush)

    is_kid = style in ('boy', 'girl')
    is_man = style == 'man'
    eye_y = 512 if is_kid else 498
    eye_dx = 114 if is_kid else 112
    # Sleek almond proportions (wider than tall!)
    ew = 64 if is_kid else (60 if style == 'woman' else 56)
    eh = 46 if is_kid else (40 if style == 'woman' else 31)

    iris_rx = 39 if is_kid else (34 if style == 'woman' else 28)
    iris_ry = 43 if is_kid else (38 if style == 'woman' else 30)

    iris_top = (38, 28, 28) if is_man else ((46, 30, 32) if style == 'woman' else (42, 30, 26))
    iris_mid = (78, 56, 48) if is_man else ((116, 72, 62) if style == 'woman' else (112, 74, 52))
    iris_low = (128, 96, 78) if is_man else ((182, 126, 98) if style == 'woman' else (178, 128, 86))

    # Draw each eye into a clipped almond mask so iris never overflows the eyelids!
    for side in (-1, 1):
        cx = 512 + side * eye_dx
        cy = eye_y

        eye_layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        ed = ImageDraw.Draw(eye_layer, 'RGBA')
        # Sclera fill
        ed.ellipse((cx - ew, cy - eh, cx + ew, cy + eh), fill=(252, 249, 246, 255))
        # Subtle upper sclera shadow
        ed.rectangle((cx - ew, cy - eh, cx + ew, cy - int(eh * 0.28)), fill=(224, 216, 214, 120))
        # Layered rich gradient iris (vertically centered slightly high so bottom edge meets lower lid cleanly!)
        iy = cy + 2
        ed.ellipse((cx - iris_rx, iy - iris_ry, cx + iris_rx, iy + iris_ry), fill=(*iris_top, 255))
        ed.ellipse((cx - iris_rx + 5, iy - iris_ry + 14, cx + iris_rx - 5, iy + iris_ry - 2), fill=(*iris_mid, 255))
        ed.ellipse((cx - iris_rx + 10, iy + 2, cx + iris_rx - 10, iy + iris_ry - 4), fill=(*iris_low, 255))
        # Crisp deep pupil
        pr = int(iris_rx * 0.46)
        ed.ellipse((cx - pr, iy - pr, cx + pr, iy + pr), fill=(24, 18, 20, 255))
        # Glossy catchlights
        hl1 = 12 if is_kid else (10 if style == 'woman' else 8)
        hl2 = 5 if is_kid else 4
        ed.ellipse((cx - int(iris_rx * 0.44) - hl1, iy - int(iris_ry * 0.36) - hl1,
                    cx - int(iris_rx * 0.44) + hl1, iy - int(iris_ry * 0.36) + hl1), fill=(255, 255, 255, 250))
        ed.ellipse((cx + int(iris_rx * 0.36) - hl2, iy + int(iris_ry * 0.36) - hl2,
                    cx + int(iris_rx * 0.36) + hl2, iy + int(iris_ry * 0.36) + hl2), fill=(255, 252, 245, 230))

        # Almond eye mask
        mask = Image.new('L', (W, H), 0)
        md = ImageDraw.Draw(mask)
        md.ellipse((cx - ew, cy - eh, cx + ew, cy + eh), fill=255)
        img.paste(eye_layer, (0, 0), mask)

        d = ImageDraw.Draw(img, 'RGBA')
        # Sleek upper lash arc
        lash_w = 12 if style == 'woman' else (10 if style == 'girl' else 8)
        d.arc((cx - ew - 3, cy - eh - 2, cx + ew + 3, cy + eh + 8), 192, 348, fill=(34, 24, 24, 255), width=lash_w)
        # Subtle lower lid shadow line (soft, never harsh)
        d.arc((cx - ew + 10, cy - eh + 6, cx + ew - 10, cy + eh + 2), 25, 155, fill=(140, 96, 84, 115), width=4)
        # Delicate winged outer lash for woman & girl
        if style in ('woman', 'girl'):
            ox = cx + side * (ew - 1)
            oy = cy - int(eh * 0.16)
            d.line((ox, oy, ox + side * 14, oy - 9), fill=(34, 24, 24, 245), width=6)
        # Soft double-eyelid crease
        d.arc((cx - ew + 10, cy - eh - 14, cx + ew - 10, cy + eh - 6), 205, 335, fill=(154, 102, 86, 110), width=4)

        # Eyebrow (refined & natural)
        brow_y = cy - eh - (26 if is_kid else 30)
        brow_w = 12 if is_man else (8 if style == 'woman' else 9)
        brow_col = (48, 34, 28, 235) if is_man else (76, 52, 42, 220)
        if is_man:
            d.line((cx - side * 52, brow_y + 5, cx + side * 16, brow_y - 3, cx + side * 56, brow_y + 3),
                   fill=brow_col, width=brow_w, joint='curve')
        else:
            d.arc((cx - 52, brow_y - 8, cx + 52, brow_y + 30), 208, 332, fill=brow_col, width=brow_w)

    d = ImageDraw.Draw(img, 'RGBA')
    # Subtle stylized nose tip shadow
    d.arc((496, 570, 528, 594), 25, 155, fill=(166, 108, 88, 125), width=4)

    # Mouth / warm smile
    my = 648 if is_kid else 646
    if style == 'woman':
        # Soft coral-rose lip with natural glossy touch
        d.chord((468, my - 8, 556, my + 24), 6, 174, fill=(214, 118, 116, 205))
        d.arc((464, my - 22, 560, my + 12), 20, 160, fill=(152, 74, 72, 220), width=5)
        d.ellipse((498, my + 6, 526, my + 14), fill=(250, 198, 194, 130))
    elif is_man:
        # Clean confident male smile
        d.arc((462, my - 20, 562, my + 14), 22, 158, fill=(138, 86, 72, 210), width=6)
    else:
        # Cute warm happy kid smile
        d.arc((468, my - 24, 556, my + 16), 18, 162, fill=(152, 76, 68, 230), width=6)
        d.chord((476, my - 2, 548, my + 22), 12, 168, fill=(224, 126, 122, 175))

    out = img.convert('RGB').resize((256, 256), Image.Resampling.LANCZOS)
    out.save(OUT / filename, optimize=True)
    print('Saved', OUT / filename)


if __name__ == '__main__':
    draw_face('face_woman.png', (238, 202, 178), 'woman')
    draw_face('face_man.png', (226, 188, 162), 'man')
    draw_face('face_boy.png', (240, 204, 180), 'boy')
    draw_face('face_girl.png', (242, 206, 182), 'girl')
