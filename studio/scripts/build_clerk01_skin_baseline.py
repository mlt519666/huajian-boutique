"""
Build `clerk_01` (Slot 01 女店长) Skin Baseline from Round 3 `sophia_formal` (17-char-pipeline-clipping).

Palette locked to Boss-approved `01 女店长` master sheet & `17b-character-cast-and-skinning-bible.md`:
  - Blazer (torso, sleeves, lapels) : Warm Oatmeal Linen   #c8bba8 (with subtle woven linen slub)
  - Inner silk blouse               : Ivory White Silk     #f2ede4 (with soft fold shading & lapel AO)
  - Silk scarf tie (V-neck chest)   : Deep Forest Green    #122b26 (sculpted 2D silk knot + twin tails;
                                      optional --scarf-on-neck collar ribbon; GPU 7 upgrades to 3D mesh)
  - Trousers (straight-leg pants)   : Taupe-Grey Wool      #6f655c (with subtle wool twill grain)
  - Loafers (shoes)                 : Dark Espresso Leather #3e2e25 (with natural sheen preservation)
  - Head skin & lips                : Warm natural Left Bank skin + bean-paste rose matte lip (#c47c7b)
                                      (preserves normal maps, cornea layer, morph targets, and 13 animations!)

SAFETY:
  - NEVER overwrites `assets-bench/characters/sophia_formal.glb`!
  - Waits for `06`'s Round 3 uncompressed GLB via `--input` (defaults to `.studio-vendor/tmp-interm/sophia_v2.raw.glb`
    for dry-run/preview checks).
  - Exports uncompressed `.studio-vendor/tmp-interm/clerk_01_skin_baseline.raw.glb` (hand off to `05` for meshopt/quantize).
"""
import argparse
import io
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter

sys.path.insert(0, str(Path(__file__).resolve().parent))
import process_animations_and_face as paf

DEFAULT_IN = Path(r"E:\huajian-boutique\.studio-vendor\tmp-interm\sophia_v2.raw.glb")
DEFAULT_OUT = Path(r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_skin_baseline.raw.glb")
DEFAULT_PREVIEW = Path(r"E:\huajian-boutique\.studio-vendor\tmp-interm\clerk_01_previews")

# Approved 01 女店长 palette (RGB 0..255)
COL_OATMEAL = np.array([200.0, 187.0, 168.0], dtype=np.float32)   # #c8bba8
COL_IVORY = np.array([242.0, 237.0, 228.0], dtype=np.float32)     # #f2ede4
COL_SCARF = np.array([18.0, 43.0, 38.0], dtype=np.float32)        # #122b26
COL_SCARF_HI = np.array([34.0, 74.0, 65.0], dtype=np.float32)     # silk specular sheen
COL_TROUSER = np.array([111.0, 101.0, 92.0], dtype=np.float32)    # #6f655c
COL_LOAFER = np.array([62.0, 46.0, 37.0], dtype=np.float32)       # #3e2e25
COL_LIP_ROSE = np.array([196.0, 124.0, 123.0], dtype=np.float32)  # bean-paste rose matte


def load_image_from_tex(gltf, bd, tex_idx):
    tex = gltf["textures"][tex_idx]
    iidx = tex.get("source")
    if iidx is None:
        iidx = tex["extensions"]["EXT_texture_webp"]["source"]
    bv = gltf["bufferViews"][gltf["images"][iidx]["bufferView"]]
    raw = bytes(bd[bv.get("byteOffset", 0):bv.get("byteOffset", 0) + bv["byteLength"]])
    return iidx, Image.open(io.BytesIO(raw))


def write_image_webp(gltf, bd, img_idx, pil_img, quality=95):
    buf = io.BytesIO()
    pil_img.save(buf, format="WEBP", quality=quality, method=6)
    new_bytes = buf.getvalue()
    while len(bd) % 4 != 0:
        bd.extend(b"\x00")
    offset = len(bd)
    bd.extend(new_bytes)
    new_len = len(new_bytes)
    while len(bd) % 4 != 0:
        bd.extend(b"\x00")
    im_obj = gltf["images"][img_idx]
    bv = gltf["bufferViews"][im_obj["bufferView"]]
    bv["byteOffset"] = offset
    bv["byteLength"] = new_len
    im_obj["mimeType"] = "image/webp"
    gltf["buffers"][0]["byteLength"] = len(bd)
    return new_len


def make_linen_weave(H, W, seed=17):
    """Subtle orthogonal oatmeal linen slub weave centered around 1.0 (±4%)."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:H, 0:W]
    warp = np.sin(xx * 2.0 * np.pi / 3.0) * 0.018
    weft = np.sin(yy * 2.0 * np.pi / 3.0 + (xx % 2) * np.pi) * 0.018
    slub_x = gaussian_filter(rng.normal(0.0, 0.025, (H, W)).astype(np.float32), sigma=(0.4, 3.2))
    slub_y = gaussian_filter(rng.normal(0.0, 0.020, (H, W)).astype(np.float32), sigma=(3.0, 0.4))
    return np.clip(1.0 + warp + weft + slub_x + slub_y, 0.92, 1.08)


def make_wool_twill(H, W):
    """Fine diagonal wool twill grain for #6f655c trousers (±3%)."""
    yy, xx = np.mgrid[0:H, 0:W]
    twill = np.sin((xx + yy) * 2.0 * np.pi / 4.0) * 0.016
    fine = np.sin((xx - yy) * 2.0 * np.pi / 8.0) * 0.008
    return np.clip(1.0 + twill + fine, 0.94, 1.06)


def recolor_body_clerk01(pil_img):
    """Recolor f020_body_color UV islands strictly by verified sophia_uv_height_map coordinates."""
    arr = np.array(pil_img.convert("RGB"), dtype=np.float32)
    H, W, _ = arr.shape
    yy, xx = np.mgrid[0:H, 0:W]
    u = xx / (W - 1.0)
    v = yy / (H - 1.0)

    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
    maxc = np.max(arr, axis=2)
    minc = np.min(arr, axis=2)
    neutral = (maxc - minc) < 28.0
    non_black_bg = maxc > 4.0

    # Hands skin mask in top corners (MUST PRESERVE untouched!)
    is_hand_corner = ((u < 0.21) | (u > 0.79)) & (v < 0.275) & ((r - b) > 12.0)

    # Verified UV island masks (from map_sophia_body_uv.py)
    is_shoe_island = (
        (((u >= 0.145) & (u <= 0.310)) | ((u >= 0.690) & (u <= 0.855)))
        & (v >= 0.005) & (v <= 0.275) & non_black_bg & (~is_hand_corner)
    )
    is_trouser_island = (
        ((u <= 0.305) | (u >= 0.695))
        & (v >= 0.485) & (v <= 0.995) & non_black_bg
    )
    # V-neck opening (ivory silk blouse + forest-green scarf tie; extend v_min to 0.438 to protect upper neck skin bleed!)
    in_vneck_protect = (u >= 0.435) & (u <= 0.565) & (v >= 0.438) & (v <= 0.632)
    is_vneck_skin_all = in_vneck_protect & ((r - b) > 16.0) & (r > 90.0) & (g > 55.0)
    in_vneck = (u >= 0.440) & (u <= 0.560) & (v >= 0.478) & (v <= 0.632)
    is_vneck_skin = in_vneck & ((r - b) > 18.0) & (r > 95.0) & (g > 60.0)
    is_vneck_ivory = in_vneck & neutral & (lum > 0.36)

    # Blazer: center torso + sleeves + narrow side strips (everything fabric not in shoe/trouser/hand/vneck/neck-bleed)
    is_blazer = (
        non_black_bg & (~is_hand_corner) & (~is_shoe_island) & (~is_trouser_island)
        & (~is_vneck_skin_all) & (~is_vneck_ivory)
    )
    # Exclude pure white skin-gap or stray non-fabric highlights inside center button placket
    is_button = (u >= 0.46) & (u <= 0.54) & (v >= 0.64) & (v <= 0.78) & (lum < 0.04)
    is_blazer = is_blazer & (~is_button)

    out = arr.copy()
    weave = make_linen_weave(H, W)
    twill = make_wool_twill(H, W)

    # 1. Blazer -> Warm Oatmeal Linen #c8bba8
    # Original pinstripe charcoal is very dark (~0.08..0.22) with bright thin stripes (~0.45..0.60).
    # Soft-compress original luminance so folds survive while bright pinstripes melt into subtle linen slub!
    blazer_lum_base = np.clip(lum / 0.22, 0.0, 1.8)
    blazer_fold = 0.68 + 0.34 * gaussian_filter(np.clip(lum, 0.0, 0.30) / 0.20, sigma=2.2)
    # Blend only 18% of high-frequency original brightness so stripes become faint luxury texture
    stripe_soft = np.clip(0.86 + 0.14 * np.clip(blazer_lum_base, 0.5, 1.3), 0.75, 1.12)
    blazer_rgb = COL_OATMEAL[None, None, :] * (blazer_fold * stripe_soft * weave)[:, :, None]
    # Keep dark lapel crease shadow crisp near inner V-neck edge
    lapel_shadow = 1.0 - 0.12 * np.exp(-(((np.abs(u - 0.50) - 0.056) / 0.012) ** 2)) * ((v >= 0.46) & (v <= 0.66))
    blazer_rgb *= lapel_shadow[:, :, None]

    # Feather blazer edge slightly inside mask to avoid jagged color bleed
    bm = gaussian_filter(is_blazer.astype(np.float32), sigma=0.6) * is_blazer.astype(np.float32)
    out = out * (1.0 - bm[:, :, None]) + np.clip(blazer_rgb, 0, 255) * bm[:, :, None]

    # 2. Trousers -> Taupe-Grey Wool #6f655c
    tr_fold = np.clip(0.66 + 0.46 * gaussian_filter(np.clip(lum, 0.0, 0.35) / 0.22, sigma=2.0), 0.58, 1.12)
    tr_stripe_soft = np.clip(0.90 + 0.10 * np.clip(lum / 0.18, 0.5, 1.35), 0.82, 1.08)
    tr_rgb = COL_TROUSER[None, None, :] * (tr_fold * tr_stripe_soft * twill)[:, :, None]
    tm = gaussian_filter(is_trouser_island.astype(np.float32), sigma=0.6) * is_trouser_island.astype(np.float32)
    out = out * (1.0 - tm[:, :, None]) + np.clip(tr_rgb, 0, 255) * tm[:, :, None]

    # 3. Loafers -> Dark Espresso Leather #3e2e25 (preserve gloss highlights!)
    sh_shade = np.clip(0.55 + 0.85 * np.clip(lum, 0.0, 0.65), 0.45, 1.45)
    sh_rgb = COL_LOAFER[None, None, :] * sh_shade[:, :, None]
    sm = gaussian_filter(is_shoe_island.astype(np.float32), sigma=0.6) * is_shoe_island.astype(np.float32)
    out = out * (1.0 - sm[:, :, None]) + np.clip(sh_rgb, 0, 255) * sm[:, :, None]

    # 4. Inner Blouse -> Crisp Ivory White Silk #f2ede4 (lift clean neckline to v=0.498)
    dx = (u - 0.500) / 0.048
    v_top = 0.498 - 0.006 * np.clip(dx * dx, 0.0, 1.0)
    cam_alpha = np.clip(((v - v_top) * H + 1.5) / 3.0, 0.0, 1.0)
    blouse_mask = (is_vneck_ivory | (is_vneck_skin & (cam_alpha > 0.0))).astype(np.float32)
    blouse_mask = np.where(is_vneck_ivory, 1.0, cam_alpha * is_vneck_skin.astype(np.float32))
    blouse_mask = gaussian_filter(blouse_mask, sigma=0.6) * (is_vneck_ivory | is_vneck_skin).astype(np.float32)
    silk_shade = np.clip(0.76 + 0.28 * lum, 0.68, 1.03)
    lapel_ao = np.clip(1.0 - 0.20 * np.power(np.clip(np.abs(dx), 0.0, 1.2), 2.2), 0.74, 1.0)
    ivory_rgb = COL_IVORY[None, None, :] * (silk_shade * lapel_ao)[:, :, None]
    out = out * (1.0 - blouse_mask[:, :, None]) + np.clip(ivory_rgb, 0, 255) * blouse_mask[:, :, None]

    # 5. Deep Forest Green Silk Scarf Tie #122b26 draped down blouse center V-neck
    # Small tailored knot centered at (u=0.500, v=0.520) + two softly flaring silk tails to v=0.618
    in_blouse_area = (blouse_mask > 0.35) | (is_vneck_ivory & (v >= 0.500))
    knot_d = ((u - 0.500) / 0.0145) ** 2 + ((v - 0.522) / 0.0125) ** 2
    knot_m = np.clip(1.0 - (knot_d - 0.72) / 0.35, 0.0, 1.0)
    # Left & right asymmetrical silk scarf tails (subtle drape motion)
    tail_prog = np.clip((v - 0.524) / 0.092, 0.0, 1.0)
    tail_l_cx = 0.493 - 0.008 * tail_prog
    tail_r_cx = 0.507 + 0.009 * tail_prog
    tail_hw = 0.0085 + 0.0045 * tail_prog
    tail_l = ((np.abs(u - tail_l_cx) <= tail_hw) & (v >= 0.522) & (v <= 0.612)).astype(np.float32)
    tail_r = ((np.abs(u - tail_r_cx) <= tail_hw * 0.92) & (v >= 0.522) & (v <= 0.602)).astype(np.float32)
    scarf_raw = np.maximum(knot_m, np.maximum(tail_l, tail_r)) * in_blouse_area.astype(np.float32)
    scarf_mask = gaussian_filter(scarf_raw, sigma=0.75) * in_blouse_area.astype(np.float32)

    # Silk highlight ribbon along fold crests (subtle satin sheen)
    sheen_l = np.exp(-(((u - (tail_l_cx - 0.002)) / 0.0038) ** 2)) * np.clip(tail_l, 0, 1)
    sheen_r = np.exp(-(((u - (tail_r_cx + 0.001)) / 0.0036) ** 2)) * np.clip(tail_r, 0, 1)
    sheen_k = np.exp(-(((u - 0.497) / 0.0065) ** 2 + ((v - 0.517) / 0.005) ** 2))
    sheen = np.clip(0.55 * (sheen_l + sheen_r) + 0.85 * sheen_k, 0.0, 1.0)
    scarf_rgb = COL_SCARF[None, None, :] * (1.0 - sheen[:, :, None]) + COL_SCARF_HI[None, None, :] * sheen[:, :, None]

    # Soft contact drop shadow under scarf onto ivory silk blouse
    shadow_shift = np.roll(scarf_mask, shift=2, axis=0)
    shadow_under = np.clip(gaussian_filter(shadow_shift, sigma=1.8) - scarf_mask, 0.0, 1.0) * blouse_mask
    out *= (1.0 - 0.16 * shadow_under)[:, :, None]
    out = out * (1.0 - scarf_mask[:, :, None]) + np.clip(scarf_rgb, 0, 255) * scarf_mask[:, :, None]

    stats = {
        "blazerPx": int((bm > 0.2).sum()),
        "trouserPx": int((tm > 0.2).sum()),
        "loaferPx": int((sm > 0.2).sum()),
        "blousePx": int((blouse_mask > 0.2).sum()),
        "scarfPx": int((scarf_mask > 0.2).sum()),
    }
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), mode="RGB"), stats


def recolor_head_clerk01(pil_img, scarf_on_neck=False):
    """Warm natural Left Bank skin harmony + bean-paste rose matte lip (#c47c7b).
    Preserves iris, catchlight, ears, hair detail, and UV seams strictly."""
    arr = np.array(pil_img.convert("RGB"), dtype=np.float32)
    H, W, _ = arr.shape
    yy, xx = np.mgrid[0:H, 0:W]
    u = xx / (W - 1.0)
    v = yy / (H - 1.0)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Exclude eyeball atlas & mouth interior corners
    is_eye_atlas = (u >= 0.18) & (u <= 0.37) & (v >= 0.83)
    is_teeth_atlas = (u < 0.20) & (v >= 0.56)
    is_skin_tone = ((r - b) > 18.0) & (r > 90.0) & (~is_eye_atlas) & (~is_teeth_atlas) & (v >= 0.12) & (v <= 0.86)

    # Very gentle warm-ivory natural balance (East Asian Left Bank luminosity, +2% warm neutral, zero yellow cast)
    skin_m = gaussian_filter(is_skin_tone.astype(np.float32), sigma=1.5) * is_skin_tone.astype(np.float32)
    out = arr.copy()
    out[:, :, 0] = arr[:, :, 0] * (1.0 - 0.12 * skin_m) + np.clip(arr[:, :, 0] * 1.02 + 2.0, 0, 255) * (0.12 * skin_m)
    out[:, :, 1] = arr[:, :, 1] * (1.0 - 0.12 * skin_m) + np.clip(arr[:, :, 1] * 1.015 + 1.5, 0, 255) * (0.12 * skin_m)
    out[:, :, 2] = arr[:, :, 2] * (1.0 - 0.12 * skin_m) + np.clip(arr[:, :, 2] * 0.995, 0, 255) * (0.12 * skin_m)

    # Bean-paste rose matte lip shift (idempotent: moves hue smoothly toward #c47c7b at moderate weight)
    lip_box = ((u - 0.500) / 0.052) ** 2 + ((v - 0.4055) / 0.0155) ** 2
    lip_sp = np.clip(1.0 - lip_box, 0.0, 1.0)
    lip_ch = np.clip((r - g - 28.0) / 26.0, 0.0, 1.0)
    lip_m = gaussian_filter(lip_sp * lip_ch, sigma=2.0) * 0.28
    # Luminance-preserving tint toward bean-paste rose
    lum_lip = (0.299 * out[:, :, 0] + 0.587 * out[:, :, 1] + 0.114 * out[:, :, 2])
    target_lum = float(0.299 * COL_LIP_ROSE[0] + 0.587 * COL_LIP_ROSE[1] + 0.114 * COL_LIP_ROSE[2])
    l_ratio = np.clip(lum_lip / max(target_lum, 1.0), 0.65, 1.35)
    for c in range(3):
        tgt_c = np.clip(COL_LIP_ROSE[c] * l_ratio, 0, 255)
        out[:, :, c] = out[:, :, c] * (1.0 - lip_m) + tgt_c * lip_m

    # Optional neck ribbon loop (default False — GPU 7 builds true 3D silk scarf!)
    ribbon_px = 0
    if scarf_on_neck:
        rib = (u >= 0.20) & (u <= 0.80) & (v >= 0.695) & (v <= 0.722) & is_skin_tone
        rm = gaussian_filter(rib.astype(np.float32), sigma=1.2)
        for c in range(3):
            out[:, :, c] = out[:, :, c] * (1.0 - rm) + COL_SCARF[c] * rm
        ribbon_px = int((rm > 0.2).sum())

    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), mode="RGB"), {
        "skinBalancedPx": int((skin_m > 0.2).sum()),
        "lipRosePx": int((lip_m > 0.05).sum()),
        "neckRibbonPx": ribbon_px,
    }


def main():
    parser = argparse.ArgumentParser(description="Build clerk_01 (Slot 01) skin baseline from sophia_formal GLB.")
    parser.add_argument("--input", type=Path, default=DEFAULT_IN)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--preview-dir", type=Path, default=DEFAULT_PREVIEW)
    parser.add_argument("--scarf-on-neck", action="store_true", help="Also paint thin #122b26 neck ribbon on head UV.")
    parser.add_argument("--dry-run", action="store_true", help="Generate texture previews only, do not write GLB.")
    args = parser.parse_args()

    # Safety guard: NEVER allow overwriting sophia_formal.glb!
    if args.output.name.lower() == "sophia_formal.glb":
        raise SystemExit("REFUSED: output must NOT overwrite sophia_formal.glb!")

    args.preview_dir.mkdir(parents=True, exist_ok=True)
    gltf, bd = paf.load_glb(str(args.input))
    bd = bytearray(bd)

    mat_body = next(m for m in gltf["materials"] if "body" in m.get("name", "").lower())
    mat_head = next(m for m in gltf["materials"] if "head" in m.get("name", "").lower())
    body_tex_idx = mat_body["pbrMetallicRoughness"]["baseColorTexture"]["index"]
    head_tex_idx = mat_head["pbrMetallicRoughness"]["baseColorTexture"]["index"]

    body_img_idx, body_pil = load_image_from_tex(gltf, bd, body_tex_idx)
    head_img_idx, head_pil = load_image_from_tex(gltf, bd, head_tex_idx)

    body_new, body_stats = recolor_body_clerk01(body_pil)
    head_new, head_stats = recolor_head_clerk01(head_pil, scarf_on_neck=args.scarf_on_neck)

    body_new.save(args.preview_dir / "clerk_01_body_color.png")
    head_new.save(args.preview_dir / "clerk_01_head_color.png")

    report = {
        "input": str(args.input),
        "dryRun": args.dry_run,
        "palette": {
            "oatmealBlazer": "#c8bba8",
            "ivorySilkBlouse": "#f2ede4",
            "forestScarf": "#122b26",
            "taupeTrousers": "#6f655c",
            "espressoLoafers": "#3e2e25",
            "beanPasteRoseLip": "#c47c7b",
        },
        "bodyStats": body_stats,
        "headStats": head_stats,
        "previews": [
            str(args.preview_dir / "clerk_01_body_color.png"),
            str(args.preview_dir / "clerk_01_head_color.png"),
        ],
    }

    if not args.dry_run:
        # Enforce FLEUR-ASSET-NORM v1.0 hair/lash alphaMode MASK safeguard if present
        for m in gltf.get("materials", []):
            if "opacity" in m.get("name", "").lower():
                m["alphaMode"] = "MASK"
                m["alphaCutoff"] = 0.42
                m["doubleSided"] = True
        b_bytes = write_image_webp(gltf, bd, body_img_idx, body_new, quality=94)
        h_bytes = write_image_webp(gltf, bd, head_img_idx, head_new, quality=94)
        paf.save_glb(str(args.output), gltf, bytes(bd))
        report["output"] = str(args.output)
        report["outputBytes"] = args.output.stat().st_size
        report["bodyWebPBytes"] = b_bytes
        report["headWebPBytes"] = h_bytes

    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
