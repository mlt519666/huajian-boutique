#!/usr/bin/env python3
"""
project_clerk01_mother_face.py — Exact Mother-Image Facial Transfer for 01 Boutique Director
Maps panel1_front.png (approved East Asian Parisian Left-Bank director portrait)
onto f020_head_color (1024x1024) via thin-plate spline (RBFInterpolator) + feathered blending:
  1. Preserves 3D eye-socket interiors (true 3D eyeball + wet corneal dome handles gaze/catchlights)
     while transferring delicate brows, eyelids, nose bridge, cheeks, philtrum & rose matte lips.
  2. Recolors the UV eyeball iris island from olive green to clear deep espresso brown (#302018).
  3. Seamlessly removes Sophia's silver diamond necklace & pendant and softens large stud earrings.
  4. Deepens hairline & scalp cap to espresso black-brown (#221a16) to match the 3D low chignon.
Outputs:
  .studio-vendor/tmp-interm/clerk_01_mother_head_1024.png
  .studio-vendor/tmp-interm/clerk_01_mother_head_2048.png
  .studio-vendor/tmp-interm/clerk_01_mother_face_check.png (side-by-side crop audit)
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import gaussian_filter, binary_dilation

SRC_PATH = r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_panels\panel1_front.png"
DST_PATH = r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_previews\clerk_01_r3_head_color.png"
OUT_1024 = r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_mother_head_1024.png"
OUT_2048 = r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_mother_head_2048.png"
OUT_CHECK = r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_mother_face_check.png"

# Exact landmark pairs: (src_x, src_y) in panel1_front (448x756) -> (dst_x, dst_y) in f020_head (1024x1024)
# Note: grid_head_uv.png was cropped at offset (256, 128), so dst = crop_coord + (256, 128).
LANDMARKS = [
    # Left eyebrow (inner, peak, outer)
    ((198, 224), (486, 256)),
    ((170, 217), (448, 249)),
    ((144, 227), (406, 258)),
    # Right eyebrow (inner, peak, outer)
    ((248, 224), (538, 256)),
    ((278, 217), (578, 249)),
    ((304, 227), (616, 258)),
    # Left eye (outer, center-top, inner, upper-lid fold, lower-lid edge)
    ((155, 252), (411, 288)),
    ((177, 250), (441, 283)),
    ((198, 253), (470, 287)),
    ((177, 239), (441, 272)),
    ((177, 260), (441, 298)),
    # Right eye (inner, center-top, outer, upper-lid fold, lower-lid edge)
    ((248, 253), (554, 287)),
    ((269, 250), (582, 283)),
    ((291, 252), (611, 288)),
    ((269, 239), (582, 272)),
    ((269, 260), (582, 298)),
    # Nose bridge, tip, alae
    ((223, 250), (512, 286)),
    ((223, 303), (512, 340)),
    ((201, 308), (480, 356)),
    ((245, 308), (544, 356)),
    # Mouth (left, right, upper lip peak, lower lip bottom)
    ((187, 345), (460, 414)),
    ((259, 345), (564, 414)),
    ((223, 340), (512, 406)),
    ((223, 366), (512, 434)),
    # Chin, cheeks, jawline, forehead anchors
    ((223, 396), (512, 496)),
    ((136, 290), (356, 348)),
    ((310, 290), (668, 348)),
    ((150, 345), (368, 438)),
    ((296, 345), (656, 438)),
    ((223, 175), (512, 194)),
    ((165, 185), (416, 206)),
    ((281, 185), (608, 206)),
]


def sample_bilinear(img_arr: np.ndarray, xs: np.ndarray, ys: np.ndarray) -> np.ndarray:
    h, w, _ = img_arr.shape
    xs_c = np.clip(xs, 0, w - 1.001)
    ys_c = np.clip(ys, 0, h - 1.001)
    x0 = np.floor(xs_c).astype(np.int32)
    y0 = np.floor(ys_c).astype(np.int32)
    dx = (xs_c - x0)[..., None]
    dy = (ys_c - y0)[..., None]
    p00 = img_arr[y0, x0]
    p10 = img_arr[y0, x0 + 1]
    p01 = img_arr[y0 + 1, x0]
    p11 = img_arr[y0 + 1, x0 + 1]
    return (
        p00 * (1 - dx) * (1 - dy)
        + p10 * dx * (1 - dy)
        + p01 * (1 - dx) * dy
        + p11 * dx * dy
    )


def build_polygon_mask(size: tuple[int, int], pts: list[tuple[float, float]], blur_sigma: float = 0.0) -> np.ndarray:
    im = Image.new("L", size, 0)
    d = ImageDraw.Draw(im)
    d.polygon(pts, fill=255)
    arr = np.asarray(im, dtype=np.float32) / 255.0
    if blur_sigma > 0:
        arr = gaussian_filter(arr, sigma=blur_sigma)
    return np.clip(arr, 0.0, 1.0)


def build_ellipse_mask(size: tuple[int, int], cx: float, cy: float, rx: float, ry: float, blur_sigma: float = 0.0) -> np.ndarray:
    im = Image.new("L", size, 0)
    d = ImageDraw.Draw(im)
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=255)
    arr = np.asarray(im, dtype=np.float32) / 255.0
    if blur_sigma > 0:
        arr = gaussian_filter(arr, sigma=blur_sigma)
    return np.clip(arr, 0.0, 1.0)


def main():
    src = np.asarray(Image.open(SRC_PATH).convert("RGB"), dtype=np.float32)
    dst = np.asarray(Image.open(DST_PATH).convert("RGB"), dtype=np.float32)
    H, W, _ = dst.shape
    out = dst.copy()

    # 1. Fit inverse TPS: dst(x, y) -> src(x, y) so we can pull source pixels cleanly
    src_pts = np.array([p[0] for p in LANDMARKS], dtype=np.float64)
    dst_pts = np.array([p[1] for p in LANDMARKS], dtype=np.float64)
    rbf = RBFInterpolator(dst_pts, src_pts, kernel="thin_plate_spline", smoothing=1.5)

    # Only evaluate on face bounding box to keep runtime < 1s
    x0, y0, x1, y1 = 300, 150, 724, 540
    gx, gy = np.meshgrid(np.arange(x0, x1, dtype=np.float64), np.arange(y0, y1, dtype=np.float64))
    query = np.stack([gx.ravel(), gy.ravel()], axis=1)
    mapped = rbf(query).reshape(y1 - y0, x1 - x0, 2)
    warped = sample_bilinear(src, mapped[..., 0], mapped[..., 1])

    # 2. Tighter oval mask so panel1's dark temple hair NEVER bleeds onto cheek edges
    face_mask_full = build_ellipse_mask((W, H), 512, 344, 132, 166, blur_sigma=20.0)
    # Trim mask away from hairline top edge gently
    brow_top_trim = np.clip((np.arange(H)[:, None] - 205.0) / 48.0, 0.0, 1.0)
    # Also softly protect outer forehead corners
    face_mask_full = face_mask_full * brow_top_trim

    # Protect inner eye sockets so the 3D eyeballs & wet corneas sit inside clean dark sockets
    left_eye_hole = build_ellipse_mask((W, H), 441, 290, 24, 10.0, blur_sigma=3.0)
    right_eye_hole = build_ellipse_mask((W, H), 582, 290, 24, 10.0, blur_sigma=3.0)
    eye_hole_mask = np.clip(left_eye_hole + right_eye_hole, 0.0, 1.0)

    # Stronger transfer weight right on brows, upper eyelids, nose, philtrum, lips
    blend = face_mask_full * (1.0 - 0.94 * eye_hole_mask)

    # Compute gentle low-frequency luminance/chroma match toward mother portrait warm ivory-beige
    src_cheek_l = warped[165:210, 105:145]
    src_cheek_r = warped[165:210, 278:318]
    mother_skin = np.median(np.concatenate([src_cheek_l.reshape(-1, 3), src_cheek_r.reshape(-1, 3)], axis=0), axis=0)
    dst_cheek_l = dst[y0 + 165:y0 + 210, x0 + 105:x0 + 145]
    dst_cheek_r = dst[y0 + 165:y0 + 210, x0 + 278:x0 + 318]
    old_skin = np.median(np.concatenate([dst_cheek_l.reshape(-1, 3), dst_cheek_r.reshape(-1, 3)], axis=0), axis=0)
    print(f"[FaceProj] Mother cheek median={mother_skin.round(1)}, Old cheek median={old_skin.round(1)}")

    # Harmonize entire neck/ears/face-edge base tone toward mother_skin before pasting warped face
    skin_diff = (dst - old_skin[None, None, :])
    dist_skin = np.linalg.norm(skin_diff, axis=2)
    global_skin_mask = np.clip((52.0 - dist_skin) / 30.0, 0.0, 1.0)
    global_skin_mask[765:, :] = 0.0
    lum_dst = dst.mean(axis=2)
    global_skin_mask *= np.clip((lum_dst - 72.0) / 36.0, 0.0, 1.0)
    global_skin_mask = gaussian_filter(global_skin_mask, sigma=2.0)

    ratio = np.clip(mother_skin / np.maximum(old_skin, 1.0), 0.85, 1.25)
    out = out * (1.0 - global_skin_mask[..., None] * 0.78) + np.clip(out * ratio[None, None, :], 0, 255) * (global_skin_mask[..., None] * 0.78)

    # Paste warped mother-image face cleanly over face ROI
    b_roi = blend[y0:y1, x0:x1, None]
    out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1.0 - b_roi) + warped * b_roi

    # Darken upper eyelid lash line slightly & refine crisp socket blend around eyeballs
    for ex, ey in ((441, 290), (582, 290)):
        sock = build_ellipse_mask((W, H), ex, ey + 1, 23, 9.2, blur_sigma=2.0)
        dark_sock = np.array([42.0, 25.0, 21.0], dtype=np.float32)
        out = out * (1.0 - sock[..., None] * 0.72) + dark_sock * (sock[..., None] * 0.72)

    # 3. Seamlessly erase Sophia's silver diamond necklace & diagonal chain + pendant
    neck_y0, neck_y1, neck_x0, neck_x1 = 590, 750, 180, 845
    neck_roi = out[neck_y0:neck_y1, neck_x0:neck_x1].copy()
    valid_neck = neck_roi.mean(axis=2) > 30.0
    r_n, g_n, b_n = neck_roi[..., 0], neck_roi[..., 1], neck_roi[..., 2]
    sat_n = np.maximum(np.maximum(r_n, g_n), b_n) - np.minimum(np.minimum(r_n, g_n), b_n)
    py_grid, px_grid = np.mgrid[neck_y0:neck_y1, neck_x0:neck_x1]
    # Silver chain has noticeably lower chroma/warmth than neck skin (warm skin has sat >= 45 and R-B >= 45)
    warm_diff = r_n - b_n
    bad_px = valid_neck & ((sat_n < 48.0) | (warm_diff < 42.0))
    # Explicit diagonal band along left/right silver chain curves + central pendant box
    chain_line_l = (px_grid >= 210) & (px_grid <= 470) & (np.abs(py_grid - (612.0 + (px_grid - 210.0) * (76.0 / 260.0))) < 11.0)
    chain_line_r = (px_grid >= 554) & (px_grid <= 814) & (np.abs(py_grid - (688.0 - (px_grid - 554.0) * (76.0 / 260.0))) < 11.0)
    pendant_box = ((np.abs(px_grid - 512) < 46) & (py_grid > 668) & (py_grid < 744))
    edge_bars = (((px_grid >= 190) & (px_grid <= 218)) | ((px_grid >= 806) & (px_grid <= 834))) & (py_grid < 668)
    bad_mask = binary_dilation(bad_px | chain_line_l | chain_line_r | pendant_box | edge_bars, iterations=5) & valid_neck
    good_skin = valid_neck & (~bad_mask)
    # Normalized convolution (smoothly fill bad_mask from neighboring valid skin without dark edge bleed)
    w_map = good_skin.astype(np.float32)
    num = np.stack([gaussian_filter(neck_roi[..., c] * w_map, sigma=18.0) for c in range(3)], axis=2)
    den = gaussian_filter(w_map, sigma=18.0)[..., None]
    healed = np.where(den > 1e-4, num / np.maximum(den, 1e-4), neck_roi)
    heal_alpha = gaussian_filter(bad_mask.astype(np.float32), sigma=2.2) * valid_neck.astype(np.float32)
    out[neck_y0:neck_y1, neck_x0:neck_x1] = neck_roi * (1.0 - heal_alpha[..., None]) + healed * heal_alpha[..., None]

    # 4. Softly remove large diamond stud earrings on both ears (approx dst (262,389) and (762,389))
    for ex, ey in ((262, 389), (762, 389)):
        ear_fill = np.median(out[ey - 16:ey - 8, ex - 6:ex + 6].reshape(-1, 3), axis=0)
        em = build_ellipse_mask((W, H), ex, ey, 11, 11, blur_sigma=3.5)
        out = out * (1.0 - em[..., None] * 0.90) + ear_fill * (em[..., None] * 0.90)

    # 5. Recolor eyeball iris island accurately by finding white sclera centroid first, NOT black corner!
    yy, xx = np.mgrid[0:H, 0:W]
    sclera_box = out[865:990, 200:340]
    sb_lum = sclera_box.mean(axis=2)
    bright_ys, bright_xs = np.where(sb_lum > 155.0)
    if len(bright_xs) > 50:
        # Center of sclera ring tightly brackets the dark pupil + olive iris
        cx0 = 200.0 + float(np.median(bright_xs))
        cy0 = 865.0 + float(np.median(bright_ys))
        # Refine exact pupil minimum inside 24px of sclera median
        sub_r = 28
        rx0, rx1 = int(cx0 - sub_r), int(cx0 + sub_r)
        ry0, ry1 = int(cy0 - sub_r), int(cy0 + sub_r)
        sub = gaussian_filter(out[ry0:ry1, rx0:rx1].mean(axis=2), sigma=1.5)
        py_rel, px_rel = np.unravel_index(np.argmin(sub), sub.shape)
        iris_cx, iris_cy = rx0 + float(px_rel), ry0 + float(py_rel)
    else:
        iris_cx, iris_cy = 268.0, 922.0
    print(f"[FaceProj] Detected REAL eyeball pupil center at ({iris_cx:.1f}, {iris_cy:.1f})")

    dist_iris = np.sqrt((xx - iris_cx) ** 2 + (yy - iris_cy) ** 2)
    ang_iris = np.arctan2(yy - iris_cy, xx - iris_cx)
    # Match olive-green iris ring (r in [8, 30]) strictly on non-background pixels
    valid_eye = out.mean(axis=2) > 12.0
    iris_ring = (np.clip((dist_iris - 7.5) / 3.0, 0.0, 1.0) * np.clip((30.0 - dist_iris) / 3.5, 0.0, 1.0)) * valid_eye
    limbal = (np.clip((dist_iris - 23.0) / 3.0, 0.0, 1.0) * np.clip((30.5 - dist_iris) / 2.2, 0.0, 1.0)) * valid_eye
    fiber = 0.88 + 0.16 * np.sin(ang_iris * 22.0) * np.sin(ang_iris * 7.0 + 0.8)
    inner_glow = np.clip((20.0 - dist_iris) / 10.0, 0.0, 1.0)
    espresso = np.stack([
        (68.0 + 22.0 * inner_glow) * fiber,
        (42.0 + 13.0 * inner_glow) * fiber,
        (28.0 + 7.0 * inner_glow) * fiber,
    ], axis=2)
    limbal_col = np.array([22.0, 15.0, 11.0], dtype=np.float32)
    out = out * (1.0 - iris_ring[..., None] * 0.94) + espresso * (iris_ring[..., None] * 0.94)
    out = out * (1.0 - limbal[..., None] * 0.72) + limbal_col * (limbal[..., None] * 0.72)
    # Keep tiny crisp dark pupil core
    pupil_core = np.clip((8.8 - dist_iris) / 2.0, 0.0, 1.0) * valid_eye
    out = out * (1.0 - pupil_core[..., None] * 0.90) + np.array([10.0, 8.0, 8.0]) * (pupil_core[..., None] * 0.90)
    # Crisp clean white sclera
    sclera = np.clip((dist_iris - 30.0) / 3.0, 0.0, 1.0) * np.clip((64.0 - dist_iris) / 10.0, 0.0, 1.0)
    sclera_m = sclera * np.clip((out.mean(axis=2) - 125.0) / 45.0, 0.0, 1.0)
    out = np.clip(out * (1.0 - sclera_m[..., None] * 0.25) + np.array([234.0, 226.0, 220.0]) * (sclera_m[..., None] * 0.25), 0, 255)

    # 6. Deepen hairline / hair cap / ponytail texture toward Parisian espresso black-brown (#221a16)
    lum_cur = out.mean(axis=2)
    r_c, g_c, b_c = out[..., 0], out[..., 1], out[..., 2]
    # Hair regions are dark brown (low luminance, low redness delta) and exclude eyeball sclera/mouth
    hair_m = ((lum_cur > 10.0) & (lum_cur < 105.0) & ((r_c - b_c) < 42.0)).astype(np.float32)
    hair_m[400:760, 250:774] = 0.0  # exclude face center/neck
    hair_m = gaussian_filter(hair_m, sigma=1.5)
    out = out * (1.0 - hair_m[..., None] * 0.36) + (out * np.array([0.62, 0.58, 0.58])) * (hair_m[..., None] * 0.36)

    out_u8 = np.clip(out, 0, 255).astype(np.uint8)
    im1024 = Image.fromarray(out_u8, "RGB")
    im1024.save(OUT_1024)
    im2048 = im1024.resize((2048, 2048), Image.Resampling.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.0, percent=35, threshold=2))
    im2048.save(OUT_2048)

    # Build quick side-by-side audit comparison: [Mother panel1 face | Old Sophia UV | New Mother UV]
    p1_crop = Image.open(SRC_PATH).convert("RGB").crop((90, 150, 356, 416)).resize((360, 360), Image.Resampling.LANCZOS)
    old_crop = Image.open(DST_PATH).convert("RGB").crop((332, 166, 692, 526)).resize((360, 360), Image.Resampling.LANCZOS)
    new_crop = im1024.crop((332, 166, 692, 526)).resize((360, 360), Image.Resampling.LANCZOS)
    chk = Image.new("RGB", (360 * 3, 360), (24, 24, 24))
    chk.paste(p1_crop, (0, 0))
    chk.paste(old_crop, (360, 0))
    chk.paste(new_crop, (720, 0))
    chk.save(OUT_CHECK)
    print(f"[FaceProj] SAVED {OUT_1024}, {OUT_2048}, {OUT_CHECK}")


if __name__ == "__main__":
    main()
