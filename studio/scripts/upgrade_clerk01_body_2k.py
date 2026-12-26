#!/usr/bin/env python3
"""
upgrade_clerk01_body_2k.py — Upscales clerk_01_r3_body_color.png to 2048x2048
and blends the REAL photographic emerald knotted silk scarf (#122b26) + ivory blouse lapels
cropped from panel1_front.png directly into the V-neck opening of f020_body_color.
Replaces the ugly floating 3D rubber-tube scarf completely!
"""
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
from scipy.ndimage import gaussian_filter, binary_fill_holes, binary_closing

SRC_PANEL = r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_panels\panel1_front.png"
BODY_IN = r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_previews\clerk_01_r3_body_color.png"
BODY_2K = r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_body_2k.png"
BODY_1K = r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_body_1k.png"
CHECK_OUT = r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_body_vneck_check.png"


def main():
    panel = Image.open(SRC_PANEL).convert("RGB")
    body = Image.open(BODY_IN).convert("RGB").resize((2048, 2048), Image.Resampling.LANCZOS)
    b_arr = np.asarray(body, dtype=np.float32)

    # Locate exact white V-neck / green scarf pixels in body UV (scaled 4x from 512 -> 2048)
    # In 512 body UV: V-neck sits roughly around x=[220..290], y=[225..330] -> 2048: x=[880..1160], y=[900..1320]
    roi_x0, roi_x1, roi_y0, roi_y1 = 910, 1140, 940, 1280
    roi = b_arr[roi_y0:roi_y1, roi_x0:roi_x1].copy()
    r, g, b = roi[..., 0], roi[..., 1], roi[..., 2]
    # Existing white shirt or dark green scarf area inside the blazer lapels
    is_white_shirt = (r > 205) & (g > 200) & (b > 190)
    is_green_scarf = (g > r + 4) & (g < 125) & (r < 95)
    # Close tiny gaps & fill interior holes so zero white loop cuts across the silk scarf!
    is_vneck = binary_fill_holes(binary_closing(is_white_shirt | is_green_scarf, iterations=4))
    # Remove any isolated dark speck pixels along the V-neck perimeter
    dark_specks = (r < 60) & (g < 50) & (b < 45)
    is_vneck = is_vneck & (~dark_specks | binary_fill_holes(is_vneck))

    ys, xs = np.where(is_vneck)
    if len(xs) > 100:
        vx0, vx1 = roi_x0 + int(xs.min()), roi_x0 + int(xs.max())
        vy0, vy1 = roi_y0 + int(ys.min()), roi_y0 + int(ys.max())
    else:
        vx0, vx1, vy0, vy1 = 956, 1084, 964, 1252
    print(f"[Body2K] Detected V-neck shirt+scarf box in 2K UV: x=[{vx0},{vx1}] y=[{vy0},{vy1}]")

    # Crop exact knotted emerald silk scarf + crisp ivory blouse collar directly from mother portrait panel1!
    # Start at y=446 (below jaw shadow) down to y=592 so the whole knot & tails sit crisply on the chest!
    scarf_crop = panel.crop((152, 446, 296, 592)).resize((vx1 - vx0, vy1 - vy0), Image.Resampling.LANCZOS)
    s_arr = np.asarray(scarf_crop, dtype=np.float32)

    # Also clean black boundary specks in the ROI before blending
    oat_median = np.array([196.0, 184.0, 165.0], dtype=np.float32)
    speck_mask = (b_arr[roi_y0:roi_y1, roi_x0:roi_x1].mean(axis=2) < 42.0)
    b_arr[roi_y0:roi_y1, roi_x0:roi_x1][speck_mask] = oat_median

    # Blend ONLY inside the exact solid feathered V-neck shirt+scarf mask
    mask_full = np.zeros((2048, 2048), dtype=np.float32)
    mask_full[roi_y0:roi_y1, roi_x0:roi_x1] = is_vneck.astype(np.float32)
    mask_crop = mask_full[vy0:vy1, vx0:vx1]
    sr, sg, sb = s_arr[..., 0], s_arr[..., 1], s_arr[..., 2]
    em_mask = (sg > sr + 8) & (sg < 110)
    s_arr[em_mask] *= np.array([0.82, 0.98, 0.95])  # deep emerald #122b26 tone

    alpha = gaussian_filter(mask_crop, sigma=1.6)[..., None]
    target = b_arr[vy0:vy1, vx0:vx1]
    b_arr[vy0:vy1, vx0:vx1] = target * (1.0 - alpha) + s_arr * alpha

    # Add ultra-subtle linen weave grain to oatmeal blazer & taupe trousers (excludes skin/shoes/emerald)
    yy, xx = np.mgrid[0:2048, 0:2048]
    weave = (np.sin(xx * 0.95) * 0.5 + np.sin(yy * 0.85) * 0.5) * 2.2
    lum_b = b_arr.mean(axis=2)
    sat_b = b_arr.max(axis=2) - b_arr.min(axis=2)
    fabric_m = ((lum_b > 75) & (lum_b < 225) & (sat_b < 48)).astype(np.float32)
    fabric_m[0:480, :] = 0.0  # exclude top hand/shoe zone
    b_arr = np.clip(b_arr + (weave * fabric_m)[..., None], 0, 255)

    out2k = Image.fromarray(b_arr.astype(np.uint8), "RGB").filter(ImageFilter.UnsharpMask(radius=0.8, percent=25, threshold=2))
    out2k.save(BODY_2K)
    out2k.resize((1024, 1024), Image.Resampling.LANCZOS).save(BODY_1K)

    # Save visual check crop
    chk = out2k.crop((800, 820, 1248, 1340))
    chk.save(CHECK_OUT)
    print(f"[Body2K] SAVED {BODY_2K}, {BODY_1K}, {CHECK_OUT}")


if __name__ == "__main__":
    main()
