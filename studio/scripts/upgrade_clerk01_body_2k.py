#!/usr/bin/env python3
"""
upgrade_clerk01_body_2k.py — Upscales clerk_01_r3_body_color.png to 2048x2048
and blends the REAL photographic emerald knotted silk scarf (#122b26) + ivory blouse lapels
cropped from panel1_front.png directly into the V-neck opening of f020_body_color.
Stage 8: seamlessly matches lower-neck skin median RGB from clerk_01_mother_head_2048.png
across the upper collarbone patch (zero rectangular seam!), removes dark lapel specks,
and lifts the emerald scarf knot slightly.
"""
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter, binary_fill_holes, binary_closing, binary_dilation, median_filter

SRC_PANEL = r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_panels\panel1_front.png"
HEAD_2K = r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_mother_head_2048.png"
BODY_IN = r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_previews\clerk_01_r3_body_color.png"
BODY_2K = r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_body_2k.png"
BODY_1K = r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_body_1k.png"
CHECK_OUT = r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_body_vneck_check.png"


def main():
    panel = Image.open(SRC_PANEL).convert("RGB")
    head_arr = np.asarray(Image.open(HEAD_2K).convert("RGB"), dtype=np.float32)
    body = Image.open(BODY_IN).convert("RGB").resize((2048, 2048), Image.Resampling.LANCZOS)
    b_arr = np.asarray(body, dtype=np.float32)

    # Sample true lower-neck skin median RGB from the mother 2K head texture
    neck_patch = head_arr[1420:1470, 900:1140].reshape(-1, 3)
    neck_skin = neck_patch[neck_patch.mean(axis=1) > 80]
    neck_rgb = np.median(neck_skin, axis=0) if len(neck_skin) else np.array([203.0, 159.0, 128.0], dtype=np.float32)
    print(f"[Body2K] Sampled mother head lower-neck RGB: {neck_rgb.round(1)}")

    # Locate exact white V-neck / green scarf pixels in body UV
    roi_x0, roi_x1, roi_y0, roi_y1 = 910, 1140, 940, 1280
    roi = b_arr[roi_y0:roi_y1, roi_x0:roi_x1].copy()
    r, g, b = roi[..., 0], roi[..., 1], roi[..., 2]
    is_white_shirt = (r > 205) & (g > 200) & (b > 190)
    is_green_scarf = (g > r + 4) & (g < 125) & (r < 95)
    is_vneck = binary_fill_holes(binary_closing(is_white_shirt | is_green_scarf, iterations=5))

    ys, xs = np.where(is_vneck)
    if len(xs) > 100:
        vx0, vx1 = roi_x0 + int(xs.min()), roi_x0 + int(xs.max())
        vy0, vy1 = roi_y0 + int(ys.min()), roi_y0 + int(ys.max())
    else:
        vx0, vx1, vy0, vy1 = 956, 1084, 964, 1252
    print(f"[Body2K] Detected V-neck shirt+scarf box in 2K UV: x=[{vx0},{vx1}] y=[{vy0},{vy1}]")

    # Crop scarf cleanly from panel1_front.png (knot + ivory lapels + upper neck skin match)
    scarf_crop = panel.crop((152, 438, 296, 592)).resize((vx1 - vx0, vy1 - vy0), Image.Resampling.LANCZOS)
    s_arr = np.asarray(scarf_crop, dtype=np.float32)

    # Color-match the top neck pixels inside the scarf crop to mother head lower-neck RGB
    top_strip = s_arr[:22, :, :]
    sr_t, sg_t, sb_t = top_strip[..., 0], top_strip[..., 1], top_strip[..., 2]
    skin_top = (sr_t > sb_t + 20) & (sr_t > 135) & (sg_t > 95)
    if np.any(skin_top):
        src_neck = np.median(top_strip[skin_top], axis=0)
        gain = np.clip(neck_rgb / np.maximum(src_neck, 40.0), 0.85, 1.18)
        all_skin = (s_arr[..., 0] > s_arr[..., 2] + 20) & (s_arr[..., 0] > 120) & (s_arr[..., 1] > 80)
        s_arr[all_skin] = np.clip(s_arr[all_skin] * gain, 0, 255)

    # Deepen emerald silk scarf (#122b26 quiet-luxury tone)
    sr, sg, sb = s_arr[..., 0], s_arr[..., 1], s_arr[..., 2]
    em_mask = (sg > sr + 8) & (sg < 115)
    s_arr[em_mask] *= np.array([0.82, 0.98, 0.95])

    # Strictly match ONLY exposed collarbone skin pixels (NEVER touch oatmeal linen blazer!)
    skin_roi = b_arr[915:1005, 920:1130].copy()
    rr, gg, bb = skin_roi[..., 0], skin_roi[..., 1], skin_roi[..., 2]
    # Pure peach skin in body texture has R-B >= 34 (oatmeal linen has R-B ~ 22-30)
    is_chest_skin = (rr - bb >= 34) & (rr > 150) & (gg > 105) & (gg < 195)
    if np.any(is_chest_skin):
        chest_med = np.median(skin_roi[is_chest_skin], axis=0)
        # Stage 10: lift collarbone target +9% to eliminate faint collarbone seam against f020_head SSS
        target_neck = np.clip(neck_rgb * 1.09, 0, 248)
        delta_rgb = target_neck - chest_med
        w_skin = np.clip(gaussian_filter(is_chest_skin.astype(np.float32), sigma=1.8) * is_chest_skin.astype(np.float32), 0.0, 1.0)[..., None]
        skin_roi = np.clip(skin_roi + delta_rgb * w_skin, 0, 255)
        b_arr[915:1005, 920:1130] = skin_roi

    # Clean black/grey boundary specks in ROI without blurring lapels or creating rectangles
    oat_roi = b_arr[roi_y0:roi_y1, roi_x0:roi_x1]
    oat_samples = oat_roi[(~is_vneck) & (oat_roi.mean(axis=2) > 140) & (oat_roi.mean(axis=2) < 195)]
    oat_median = np.median(oat_samples, axis=0) if len(oat_samples) else np.array([182.0, 170.0, 152.0], dtype=np.float32)
    speck_mask = (oat_roi.mean(axis=2) < 55.0) & (~is_vneck)
    oat_roi[speck_mask] = oat_median
    # Remove tiny 1-2px outlined dots along the lapel perimeter
    border_ring = binary_dilation(is_vneck, iterations=5) & (~is_vneck) & (oat_roi.mean(axis=2) < 110.0)
    oat_roi[border_ring] = oat_median
    b_arr[roi_y0:roi_y1, roi_x0:roi_x1] = oat_roi

    # Blend the scarf + ivory collar directly into the exact feathered V-neck mask (zero grey/white top bar!)
    mask_full = np.zeros((2048, 2048), dtype=np.float32)
    mask_full[roi_y0:roi_y1, roi_x0:roi_x1] = is_vneck.astype(np.float32)
    mask_crop = mask_full[vy0:vy1, vx0:vx1]
    alpha = gaussian_filter(mask_crop, sigma=1.4)[..., None]
    target = b_arr[vy0:vy1, vx0:vx1]
    b_arr[vy0:vy1, vx0:vx1] = target * (1.0 - alpha) + s_arr * alpha

    # Feather ONLY the thin skin seam right at y=vy0-6..vy0+10 across center neck skin (avoid white collar edges)
    sy0, sy1 = max(0, vy0 - 6), min(2048, vy0 + 10)
    sx0, sx1 = max(0, vx0 + 22), min(2048, vx1 - 22)
    band = b_arr[sy0:sy1, sx0:sx1]
    br, bg, bb_c = band[..., 0], band[..., 1], band[..., 2]
    band_skin = (br - bb_c >= 24) & (br > 135) & (bg > 90)
    if np.any(band_skin):
        smoothed = np.stack([gaussian_filter(band[..., c], sigma=(3.0, 1.5)) for c in range(3)], axis=-1)
        bw = (gaussian_filter(band_skin.astype(np.float32), sigma=1.5) * band_skin.astype(np.float32))[..., None]
        b_arr[sy0:sy1, sx0:sx1] = band * (1.0 - bw) + smoothed * bw

    # Add ultra-subtle linen weave grain to oatmeal blazer & taupe trousers (excludes skin/shoes/emerald)
    yy, xx = np.mgrid[0:2048, 0:2048]
    weave = (np.sin(xx * 0.95) * 0.5 + np.sin(yy * 0.85) * 0.5) * 2.2
    lum_b = b_arr.mean(axis=2)
    sat_b = b_arr.max(axis=2) - b_arr.min(axis=2)
    fabric_m = ((lum_b > 75) & (lum_b < 225) & (sat_b < 48)).astype(np.float32)
    fabric_m[0:480, :] = 0.0
    b_arr = np.clip(b_arr + (weave * fabric_m)[..., None], 0, 255)

    out2k = Image.fromarray(b_arr.astype(np.uint8), "RGB").filter(ImageFilter.UnsharpMask(radius=0.8, percent=22, threshold=2))
    out2k.save(BODY_2K)
    out2k.resize((1024, 1024), Image.Resampling.LANCZOS).save(BODY_1K)

    # Save visual check crop
    chk = out2k.crop((800, 820, 1248, 1340))
    chk.save(CHECK_OUT)
    print(f"[Body2K] SAVED {BODY_2K}, {BODY_1K}, {CHECK_OUT}")


if __name__ == "__main__":
    main()
