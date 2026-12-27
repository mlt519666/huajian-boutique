#!/usr/bin/env python3
"""
render_cast_02_03_04.py — Stage 9 Mother-Portrait Facial Transfer & Quiet-Luxury Outfit Tailoring
for Cast 02 (Kenji male stylist), 03 (Mei sweet guest + tattoo removal), 04 (Sophia VIP silk).
Outputs:
  .studio-vendor/tmp-interm/cast_out/{kenji_02,mei_03,sophia_04}_{head,body}.png
  .studio-vendor/tmp-interm/cast_audit/{kenji_02,mei_03,sophia_04}_audit.png
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import gaussian_filter, binary_dilation, binary_closing, binary_fill_holes

SRC_DIR = r"E:\huajian-boutique\.studio-vendor\tmp-interm\cast_src"
OUT_DIR = r"E:\huajian-boutique\.studio-vendor\tmp-interm\cast_out"
AUD_DIR = r"E:\huajian-boutique\.studio-vendor\tmp-interm\cast_audit"
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(AUD_DIR, exist_ok=True)


def sample_bilinear(arr, xs, ys):
    h, w, _ = arr.shape
    xc = np.clip(xs, 0, w - 1.001)
    yc = np.clip(ys, 0, h - 1.001)
    x0 = np.floor(xc).astype(np.int32)
    y0 = np.floor(yc).astype(np.int32)
    dx = (xc - x0)[..., None]
    dy = (yc - y0)[..., None]
    return (
        arr[y0, x0] * (1 - dx) * (1 - dy)
        + arr[y0, x0 + 1] * dx * (1 - dy)
        + arr[y0 + 1, x0] * (1 - dx) * dy
        + arr[y0 + 1, x0 + 1] * dx * dy
    )


def ellipse_mask(size, cx, cy, rx, ry, sigma=0.0):
    im = Image.new("L", size, 0)
    ImageDraw.Draw(im).ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=255)
    a = np.asarray(im, dtype=np.float32) / 255.0
    return np.clip(gaussian_filter(a, sigma=sigma) if sigma > 0 else a, 0.0, 1.0)


def recolor_iris_espresso(out, sclera_box_slice, sx0, sy0, tint_rgb=(70, 44, 29)):
    H, W, _ = out.shape
    yy, xx = np.mgrid[0:H, 0:W]
    sb = out[sclera_box_slice]
    by, bx = np.where(sb.mean(axis=2) > 145.0)
    if len(bx) < 40:
        return out
    cx0 = sx0 + float(np.median(bx))
    cy0 = sy0 + float(np.median(by))
    rx0, rx1 = max(0, int(cx0 - 28)), min(W, int(cx0 + 28))
    ry0, ry1 = max(0, int(cy0 - 28)), min(H, int(cy0 + 28))
    sub = gaussian_filter(out[ry0:ry1, rx0:rx1].mean(axis=2), sigma=1.5)
    py_rel, px_rel = np.unravel_index(np.argmin(sub), sub.shape)
    icx, icy = rx0 + float(px_rel), ry0 + float(py_rel)
    d = np.sqrt((xx - icx) ** 2 + (yy - icy) ** 2)
    ang = np.arctan2(yy - icy, xx - icx)
    valid = out.mean(axis=2) > 12.0
    ring = (np.clip((d - 7.5) / 3.0, 0, 1) * np.clip((30.0 - d) / 3.5, 0, 1)) * valid
    limb = (np.clip((d - 23.0) / 3.0, 0, 1) * np.clip((30.5 - d) / 2.2, 0, 1)) * valid
    fiber = 0.88 + 0.16 * np.sin(ang * 22.0) * np.sin(ang * 7.0 + 0.8)
    glow = np.clip((20.0 - d) / 10.0, 0, 1)
    esp = np.stack([(tint_rgb[0] + 18 * glow) * fiber, (tint_rgb[1] + 12 * glow) * fiber, (tint_rgb[2] + 7 * glow) * fiber], axis=2)
    out = out * (1 - ring[..., None] * 0.92) + esp * (ring[..., None] * 0.92)
    out = out * (1 - limb[..., None] * 0.68) + np.array([22.0, 15.0, 11.0]) * (limb[..., None] * 0.68)
    pupil = np.clip((8.8 - d) / 2.0, 0, 1) * valid
    out = out * (1 - pupil[..., None] * 0.88) + np.array([10.0, 8.0, 8.0]) * (pupil[..., None] * 0.88)
    return np.clip(out, 0, 255)


def transfer_face(key, src_path, dst_path, landmarks, eye_holes, face_ellipse, erase_necklace=False):
    src = np.asarray(Image.open(src_path).convert("RGB"), dtype=np.float32)
    dst = np.asarray(Image.open(dst_path).convert("RGB"), dtype=np.float32)
    H, W, _ = dst.shape
    out = dst.copy()

    src_pts = np.array([p[0] for p in landmarks], dtype=np.float64)
    dst_pts = np.array([p[1] for p in landmarks], dtype=np.float64)
    rbf = RBFInterpolator(dst_pts, src_pts, kernel="thin_plate_spline", smoothing=1.8)

    x0, y0, x1, y1 = 300, 150, 724, 540
    gx, gy = np.meshgrid(np.arange(x0, x1, dtype=np.float64), np.arange(y0, y1, dtype=np.float64))
    mapped = rbf(np.stack([gx.ravel(), gy.ravel()], axis=1)).reshape(y1 - y0, x1 - x0, 2)
    warped = sample_bilinear(src, mapped[..., 0], mapped[..., 1])

    fcx, fcy, frx, fry = face_ellipse
    mask = ellipse_mask((W, H), fcx, fcy, frx, fry, sigma=20.0)
    mask *= np.clip((np.arange(H)[:, None] - 204.0) / 46.0, 0.0, 1.0)
    eh_sum = np.zeros((H, W), dtype=np.float32)
    for ecx, ecy, erx, ery in eye_holes:
        eh_sum += ellipse_mask((W, H), ecx, ecy, erx, ery, sigma=3.0)
    mask *= (1.0 - 0.94 * np.clip(eh_sum, 0, 1))

    # Match surrounding skin tone toward mother portrait cheek median
    s_ch = np.concatenate([warped[170:215, 110:150].reshape(-1, 3), warped[170:215, 275:315].reshape(-1, 3)], axis=0)
    d_ch = np.concatenate([dst[y0 + 170:y0 + 215, x0 + 110:x0 + 150].reshape(-1, 3), dst[y0 + 170:y0 + 215, x0 + 275:x0 + 315].reshape(-1, 3)], axis=0)
    mother_skin = np.median(s_ch, axis=0)
    old_skin = np.median(d_ch, axis=0)
    dist_sk = np.linalg.norm(dst - old_skin[None, None, :], axis=2)
    gsk = np.clip((55.0 - dist_sk) / 32.0, 0, 1) * np.clip((dst.mean(axis=2) - 70.0) / 38.0, 0, 1)
    gsk[765:, :] = 0.0
    gsk = gaussian_filter(gsk, sigma=2.2)
    ratio = np.clip(mother_skin / np.maximum(old_skin, 1.0), 0.84, 1.24)
    out = out * (1 - gsk[..., None] * 0.78) + np.clip(out * ratio[None, None, :], 0, 255) * (gsk[..., None] * 0.78)

    b_roi = mask[y0:y1, x0:x1, None]
    out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1 - b_roi) + warped * b_roi

    for ecx, ecy, _, _ in eye_holes:
        sock = ellipse_mask((W, H), ecx, ecy + 1, 22, 9.0, sigma=2.0)
        out = out * (1 - sock[..., None] * 0.68) + np.array([40.0, 24.0, 20.0]) * (sock[..., None] * 0.68)

    if erase_necklace:
        ny0, ny1, nx0, nx1 = 590, 750, 180, 845
        nr = out[ny0:ny1, nx0:nx1].copy()
        vn = nr.mean(axis=2) > 30.0
        r_n, g_n, b_n = nr[..., 0], nr[..., 1], nr[..., 2]
        sat_n = np.maximum(np.maximum(r_n, g_n), b_n) - np.minimum(np.minimum(r_n, g_n), b_n)
        py, px = np.mgrid[ny0:ny1, nx0:nx1]
        bad = vn & ((sat_n < 48.0) | ((r_n - b_n) < 42.0))
        cl = (px >= 210) & (px <= 470) & (np.abs(py - (612.0 + (px - 210.0) * (76.0 / 260.0))) < 11.0)
        cr = (px >= 554) & (px <= 814) & (np.abs(py - (688.0 - (px - 554.0) * (76.0 / 260.0))) < 11.0)
        pend = (np.abs(px - 512) < 46) & (py > 668) & (py < 744)
        bm = binary_dilation(bad | cl | cr | pend, iterations=5) & vn
        wmap = (vn & (~bm)).astype(np.float32)
        num = np.stack([gaussian_filter(nr[..., c] * wmap, sigma=18.0) for c in range(3)], axis=2)
        den = gaussian_filter(wmap, sigma=18.0)[..., None]
        healed = np.where(den > 1e-4, num / np.maximum(den, 1e-4), nr)
        ha = gaussian_filter(bm.astype(np.float32), sigma=2.2) * vn.astype(np.float32)
        out[ny0:ny1, nx0:nx1] = nr * (1 - ha[..., None]) + healed * ha[..., None]
        for ex, ey in ((262, 389), (762, 389)):
            ef = np.median(out[ey - 16:ey - 8, ex - 6:ex + 6].reshape(-1, 3), axis=0)
            em = ellipse_mask((W, H), ex, ey, 11, 11, sigma=3.5)
            out = out * (1 - em[..., None] * 0.88) + ef * (em[..., None] * 0.88)

    out = recolor_iris_espresso(out, (slice(865, 995), slice(195, 345)), 195, 865)
    out_u8 = np.clip(out, 0, 255).astype(np.uint8)
    res_im = Image.fromarray(out_u8, "RGB")
    out_p = os.path.join(OUT_DIR, f"{key}_head.png")
    res_im.save(out_p)

    # Save side-by-side audit comparison
    p1c = Image.open(src_path).convert("RGB").crop((100, 120, 350, 380)).resize((300, 300), Image.Resampling.LANCZOS)
    oldc = Image.open(dst_path).convert("RGB").crop((332, 166, 692, 526)).resize((300, 300), Image.Resampling.LANCZOS)
    newc = res_im.crop((332, 166, 692, 526)).resize((300, 300), Image.Resampling.LANCZOS)
    aud = Image.new("RGB", (900, 300), (24, 24, 24))
    aud.paste(p1c, (0, 0)); aud.paste(oldc, (300, 0)); aud.paste(newc, (600, 0))
    aud.save(os.path.join(AUD_DIR, f"{key}_audit.png"))
    print(f"[CastFace] Saved {out_p} & audit sheet (mother={mother_skin.round(1)}, old={old_skin.round(1)})")


def tailor_kenji_body():
    im = Image.open(os.path.join(SRC_DIR, "kenji_02_body.png")).convert("RGB")
    arr = np.asarray(im, dtype=np.float32)
    H, W, _ = arr.shape
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    lum = arr.mean(axis=2)
    yy, xx = np.mgrid[0:H, 0:W]

    # Protect hands (bottom left/right) and dark leather shoes strictly on lower side regions (never cut across lower vest!)
    is_hand = (yy > 410) & ((xx < 126) | (xx > 386)) & (r > b + 16)
    is_shoe = (yy > 415) & (((xx > 108) & (xx < 178)) | ((xx > 334) & (xx < 404))) & (lum < 65)
    # Center shirt/neck V opening + crisp Oxford collar wings -> crisp white Oxford shirt
    is_vneck = (yy > 215) & (yy < 310) & (xx > 220) & (xx < 292) & (lum > 72)
    is_collar = (yy > 110) & (yy < 325) & ((xx > 130) & (xx < 192) | (xx > 320) & (xx < 382)) & (lum > 105)
    # Note: Rocketbox m008_body UV puts TROUSERS on upper sides (y < 220) and SLEEVES on mid sides (y >= 225)!
    is_trousers = (yy < 220) & ((xx < 152) | (xx > 360)) & (lum > 12)
    is_sleeves = (yy >= 225) & (yy < 430) & ((xx < 160) | (xx > 352)) & (lum > 12) & (~is_hand)
    # Torso jacket/vest (center panel) -> rich caramel-camel knit vest (#966742)
    is_vest = (xx >= 158) & (xx <= 354) & (yy < 445) & (lum > 12) & (~is_vneck) & (~is_collar) & (~is_shoe)

    out = arr.copy()
    norm_l = np.clip(lum / 56.0, 0.48, 1.48)
    if np.any(is_vest):
        out[is_vest] = np.clip(np.stack([152 * norm_l[is_vest], 104 * norm_l[is_vest], 66 * norm_l[is_vest]], axis=-1), 0, 255)
    if np.any(is_sleeves):
        sl_l = np.clip(lum / 54.0, 0.78, 1.12)
        out[is_sleeves] = np.clip(np.stack([236 * sl_l[is_sleeves], 233 * sl_l[is_sleeves], 226 * sl_l[is_sleeves]], axis=-1), 0, 255)
    if np.any(is_collar):
        out[is_collar] = np.array([240.0, 237.0, 230.0], dtype=np.float32)
    if np.any(is_vneck):
        out[is_vneck] = np.clip(out[is_vneck] * np.array([1.22, 1.22, 1.20]) + 45.0, 0, 255)
    if np.any(is_trousers):
        tr_l = np.clip(lum / 52.0, 0.65, 1.25)
        out[is_trousers] = np.clip(np.stack([62 * tr_l[is_trousers], 64 * tr_l[is_trousers], 69 * tr_l[is_trousers]], axis=-1), 0, 255)
    if np.any(is_shoe):
        out[is_shoe] = np.clip(out[is_shoe] * np.array([1.55, 1.12, 0.78]) + np.array([26, 16, 10]), 0, 255)

    out_im = Image.fromarray(out.astype(np.uint8), "RGB").resize((1024, 1024), Image.Resampling.LANCZOS)
    out_im.save(os.path.join(OUT_DIR, "kenji_02_body.png"))
    print("[CastBody] Saved kenji_02_body.png (white Oxford + caramel knit vest + charcoal trousers + brown Derby)")


def tailor_mei_body():
    im = Image.open(os.path.join(SRC_DIR, "mei_03_body.png")).convert("RGB")
    arr = np.asarray(im, dtype=np.float32)
    H, W, _ = arr.shape
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    lum = arr.mean(axis=2)
    yy, xx = np.mgrid[0:H, 0:W]

    out = arr.copy()
    # 1. Seamlessly erase the dark dragon/floral tattoo on left arm (x in [120..176], y in [172..236])
    ty0, ty1, tx0, tx1 = 172, 236, 120, 176
    t_roi = out[ty0:ty1, tx0:tx1].copy()
    t_lum = t_roi.mean(axis=2)
    skin_ref = np.median(out[150:170, 120:175].reshape(-1, 3), axis=0)
    is_tat = binary_dilation((t_lum < skin_ref.mean() - 18.0) | ((t_roi[..., 0] - t_roi[..., 2]) < 12.0), iterations=2)
    w_good = (~is_tat).astype(np.float32)
    num = np.stack([gaussian_filter(t_roi[..., c] * w_good, sigma=8.0) for c in range(3)], axis=2)
    den = gaussian_filter(w_good, sigma=8.0)[..., None]
    healed = np.where(den > 1e-4, num / np.maximum(den, 1e-4), skin_ref)
    ta = gaussian_filter(is_tat.astype(np.float32), sigma=1.4)[..., None]
    out[ty0:ty1, tx0:tx1] = t_roi * (1 - ta) + healed * ta

    # 2. Remove purple arm band strip on left wrist (x in [18..48], y in [150..255])
    wb_roi = out[150:255, 18:48].copy()
    is_band = (wb_roi[..., 2] > wb_roi[..., 1] + 8) | (wb_roi.mean(axis=2) < 95)
    wb_good = (~is_band).astype(np.float32)
    num = np.stack([gaussian_filter(wb_roi[..., c] * wb_good, sigma=6.0) for c in range(3)], axis=2)
    den = gaussian_filter(wb_good, sigma=6.0)[..., None]
    out[150:255, 18:48] = np.where(den > 1e-4, num / np.maximum(den, 1e-4), skin_ref)

    # 3. Convert ALL purple/plum dress/top pixels cleanly to luminous ivory linen (#f3ede2)
    is_purple = (r > g + 14) & (b > g + 8) & (lum > 35)
    is_purple = binary_fill_holes(binary_closing(is_purple, iterations=2))
    # Also catch dark violet/indigo bottom trim & residual plum border patches along dress edges
    is_violet = (b > r + 4) & (b > g + 10) & (yy > 400) & (lum > 25)
    is_plum_edge = (r > g + 3) & (b > g + 3) & (lum > 10) & (lum < 95) & (xx > 140) & (xx < 372) & (yy > 15) & ((yy < 138) | (yy > 265))
    garment = is_purple | is_violet | is_plum_edge
    if np.any(garment):
        gl = np.clip(lum[garment] / 118.0, 0.78, 1.12)
        out[garment] = np.clip(np.stack([242 * gl, 236 * gl, 224 * gl], axis=-1), 0, 255)

    # 3b. Match bare chest/arm skin smoothly to mei_03_head lower-chest border RGB (kills pentagonal seam!)
    mei_head_path = os.path.join(OUT_DIR, "mei_03_head.png")
    if os.path.exists(mei_head_path):
        mh_arr = np.asarray(Image.open(mei_head_path).convert("RGB"), dtype=np.float32)
        npatch = mh_arr[680:760, 340:680].reshape(-1, 3)
        npatch_valid = npatch[npatch.mean(axis=1) > 90]
        target_skin = np.median(npatch_valid, axis=0) if len(npatch_valid) else np.array([188.0, 139.0, 106.0], dtype=np.float32)
    else:
        target_skin = np.array([188.0, 139.0, 106.0], dtype=np.float32)
    is_chest_bare = (r - b >= 18) & (r > 120) & (~garment) & (yy > 85) & (yy < 310)
    if np.any(is_chest_bare):
        src_med = np.median(out[is_chest_bare], axis=0)
        gain = np.clip(target_skin / np.maximum(src_med, 40.0), 0.88, 1.24)
        w_sk = gaussian_filter(is_chest_bare.astype(np.float32), sigma=1.6) * is_chest_bare.astype(np.float32)
        out = np.clip(out * (1.0 - w_sk[..., None]) + np.clip(out * gain[None, None, :], 0, 255) * w_sk[..., None], 0, 255)
        # Soften harsh dark center shadow dip across upper sternum (xx in 195..317, yy in 140..255)
        st_y0, st_y1, st_x0, st_x1 = 140, 255, 195, 317
        st_mask = is_chest_bare[st_y0:st_y1, st_x0:st_x1]
        if np.any(st_mask):
            st_roi = out[st_y0:st_y1, st_x0:st_x1]
            st_l = st_roi.mean(axis=2)
            t_l = float(target_skin.mean())
            st_soft = np.clip(st_roi * np.clip(t_l / np.maximum(st_l, 80.0), 0.96, 1.14)[..., None], 0, 255)
            sm_w = (gaussian_filter(st_mask.astype(np.float32), sigma=2.2) * st_mask.astype(np.float32))[..., None]
            out[st_y0:st_y1, st_x0:st_x1] = st_roi * (1.0 - sm_w * 0.65) + st_soft * (sm_w * 0.65)

    # 4. Soften harsh dark charcoal trousers/flats -> quiet-lux warm taupe-sand (#8a7e72), erasing dark bottom blotches
    is_pants = (yy > 255) & ((xx < 155) | (xx > 355)) & (lum > 8)
    if np.any(is_pants):
        smooth_pl = gaussian_filter(np.maximum(lum, 26.0), sigma=1.4)
        pl = np.clip(smooth_pl[is_pants] / 38.0, 0.80, 1.24)
        out[is_pants] = np.clip(np.stack([132 * pl, 122 * pl, 112 * pl], axis=-1), 0, 255)

    out_im = Image.fromarray(out.astype(np.uint8), "RGB").resize((1024, 1024), Image.Resampling.LANCZOS)
    out_im.save(os.path.join(OUT_DIR, "mei_03_body.png"))
    print("[CastBody] Saved mei_03_body.png (tattoo erased + luminous ivory linen + warm taupe bottoms)")


def tailor_sophia_body():
    im = Image.open(os.path.join(SRC_DIR, "sophia_04_body.png")).convert("RGB")
    arr = np.asarray(im, dtype=np.float32)
    H, W, _ = arr.shape
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    lum = arr.mean(axis=2)
    yy, xx = np.mgrid[0:H, 0:W]

    # Protect skin hands & chest V-neck skin triangle
    is_hand = (yy < 135) & ((xx < 105) | (xx > 407)) & (r > b + 16)
    is_chest_skin = (yy > 224) & (yy < 285) & (xx > 222) & (xx < 290) & (r > b + 18)
    # White shirt triangle below skin -> soft ivory silk
    is_vshirt = (yy > 268) & (yy < 328) & (xx > 234) & (xx < 278) & (lum > 105)
    # Rest of pinstripe dark suit -> luminous champagne-peach / terracotta silk (#d49078)
    is_suit = (lum > 12) & (~is_hand) & (~is_chest_skin) & (~is_vshirt)

    out = arr.copy()
    if np.any(is_suit):
        # Smooth out crisp pinstripe contrast so suit reads as sleek flowing silk satin!
        smooth_l = gaussian_filter(lum, sigma=1.6)
        sl = np.clip(smooth_l[is_suit] / 48.0, 0.72, 1.24)
        out[is_suit] = np.clip(np.stack([212 * sl, 146 * sl, 120 * sl], axis=-1), 0, 255)
    if np.any(is_vshirt):
        out[is_vshirt] = np.clip(np.array([244, 236, 224], dtype=np.float32), 0, 255)
    # Soft nude-beige kitten heels on the two horizontal shoe bars (y in [235..285], sides)
    is_heel_bar = (yy >= 240) & (yy <= 286) & ((xx < 158) | (xx > 356)) & (lum > 80)
    if np.any(is_heel_bar):
        out[is_heel_bar] = np.array([216, 192, 168], dtype=np.float32)

    out_im = Image.fromarray(out.astype(np.uint8), "RGB").resize((1024, 1024), Image.Resampling.LANCZOS)
    out_im.save(os.path.join(OUT_DIR, "sophia_04_body.png"))
    print("[CastBody] Saved sophia_04_body.png (champagne-peach terracotta silk + ivory trim + nude heels)")


def main():
    # 02 Kenji Male Stylist
    transfer_face(
        "kenji_02",
        os.path.join(SRC_DIR, "p1_kenji_02.png"),
        os.path.join(SRC_DIR, "kenji_02_head.png"),
        landmarks=[
            ((158, 210), (408, 248)), ((184, 204), (442, 244)), ((208, 210), (482, 248)),
            ((248, 210), (544, 248)), ((274, 204), (582, 244)), ((298, 210), (616, 248)),
            ((164, 232), (412, 286)), ((183, 231), (444, 283)), ((202, 233), (473, 287)),
            ((250, 233), (551, 287)), ((270, 231), (582, 283)), ((288, 232), (612, 286)),
            ((226, 230), (512, 286)), ((226, 276), (512, 344)), ((204, 280), (478, 356)), ((248, 280), (546, 356)),
            ((194, 312), (460, 412)), ((258, 312), (564, 412)), ((226, 304), (512, 400)), ((226, 326), (512, 426)),
            ((226, 366), (512, 488)), ((144, 265), (362, 346)), ((308, 265), (662, 346)),
            ((156, 318), (376, 426)), ((296, 318), (648, 426)),
            ((226, 175), (512, 202)), ((170, 180), (420, 212)), ((282, 180), (604, 212)),
        ],
        eye_holes=[(444, 288, 24, 11), (582, 288, 24, 11)],
        face_ellipse=(512, 344, 134, 160),
        erase_necklace=False,
    )
    tailor_kenji_body()

    # 03 Mei Sweet Guest
    transfer_face(
        "mei_03",
        os.path.join(SRC_DIR, "p1_mei_03.png"),
        os.path.join(SRC_DIR, "mei_03_head.png"),
        landmarks=[
            ((158, 216), (418, 248)), ((180, 211), (446, 244)), ((204, 218), (478, 249)),
            ((244, 218), (544, 249)), ((266, 211), (574, 244)), ((288, 216), (604, 248)),
            ((166, 238), (410, 286)), ((184, 236), (440, 284)), ((202, 239), (470, 286)),
            ((244, 239), (550, 286)), ((262, 236), (580, 284)), ((280, 238), (610, 286)),
            ((224, 238), (512, 284)), ((224, 278), (512, 342)), ((206, 282), (482, 354)), ((242, 282), (542, 354)),
            ((192, 308), (460, 412)), ((256, 308), (564, 412)), ((224, 302), (512, 400)), ((224, 326), (512, 428)),
            ((224, 366), (512, 488)), ((150, 280), (376, 348)), ((298, 280), (648, 348)),
            ((166, 326), (392, 424)), ((282, 326), (632, 424)),
        ],
        eye_holes=[(440, 288, 24, 11), (580, 288, 24, 11)],
        face_ellipse=(512, 348, 120, 152),
        erase_necklace=False,
    )
    tailor_mei_body()

    # 04 Sophia VIP Woman
    transfer_face(
        "sophia_04",
        os.path.join(SRC_DIR, "p1_sophia_04.png"),
        os.path.join(SRC_DIR, "sophia_04_head.png"),
        landmarks=[
            ((156, 180), (406, 258)), ((182, 174), (448, 249)), ((208, 182), (486, 256)),
            ((242, 182), (538, 256)), ((268, 174), (578, 249)), ((296, 180), (616, 258)),
            ((164, 204), (411, 288)), ((184, 201), (441, 283)), ((204, 205), (470, 287)),
            ((244, 205), (554, 287)), ((264, 201), (582, 283)), ((284, 204), (611, 288)),
            ((224, 204), (512, 286)), ((224, 254), (512, 340)), ((202, 260), (480, 356)), ((246, 260), (544, 356)),
            ((194, 290), (460, 414)), ((256, 290), (564, 414)), ((224, 284), (512, 406)), ((224, 306), (512, 434)),
            ((224, 336), (512, 496)), ((146, 244), (358, 348)), ((302, 244), (666, 348)),
            ((158, 292), (370, 436)), ((290, 292), (654, 436)),
            ((224, 146), (512, 198)), ((170, 152), (418, 208)), ((278, 152), (606, 208)),
        ],
        eye_holes=[(441, 290, 24, 10), (582, 290, 24, 10)],
        face_ellipse=(512, 344, 132, 166),
        erase_necklace=True,
    )
    tailor_sophia_body()


if __name__ == "__main__":
    main()
