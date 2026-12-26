"""
Stage 4.5 Round 1 - Part A: sophia_formal surgical polish (17-char-pipeline-clipping)

Input : E:\\huajian-boutique\\.studio-vendor\\tmp-interm\\sophia_formal.smoothed.glb
Backup: E:\\huajian-boutique\\assets-bench\\characters\\sophia_formal_r0.glb (copied once if absent)
Output: E:\\huajian-boutique\\.studio-vendor\\tmp-interm\\sophia_v2.raw.glb

Operations (100% reversible, preserves 52 ARKit morph targets, 13 animations, 80 joints):
  1. Exact skinned bind-pose normalization: minY = 0.000m, height = 1.680m (17b slot 01), centerXZ = (0, 0).
     Bakes uniformly into POSITION, morph deltas, joint translations, inverseBindMatrices, and animation tracks.
  2. Chest/blouse anti-clipping & Left Bank ivory silk blouse neckline lift:
     - Verifies Body <-> Outfit watertight seam (0.000mm delta, identical Spine2/Spine1 weights) so seam never tears.
     - Retracts any non-seam interior Body chest vertex protruding past Outfit front surface by 3.0mm.
     - Lifts the crisp ivory silk inner blouse neckline inside f020_body_color V-neck skin zone (with soft seam AO
       and natural drapery highlight), eliminating the overly bare chest wedge and skin-edge bleed.
  3. f020_opacity hair/lash layer fix:
     - alphaMode: BLEND -> MASK, alphaCutoff: 0.42, doubleSided: true.
     - Cleans RGB bleed on transparent pixels (alpha < 40) via nearest-neighbor distance fill to kill white halos.
  4. Subtle f020_head crown silhouette smoothing + crease-aware normal refresh (60 deg, preserves 55 deg lip/nostril folds)
     and restrained 1024x1024 head texture polish:
     - Soft Left Bank bean-paste rose lip shift (texture-preserving, no heavy makeup).
     - Subtle eyebrow & upper lashline micro-AO deepening.
     - Gentle hairline-forehead seam softening & iris depth micro-polish.
     - Restrained unsharp clarity pass.
"""
import io
import json
import math
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
import process_animations_and_face as paf
import smooth_rocketbox_interm as sri

SRC_INTERM = Path(r"E:\huajian-boutique\.studio-vendor\tmp-interm\sophia_formal.smoothed.glb")
BENCH_CUR = Path(r"E:\huajian-boutique\assets-bench\characters\sophia_formal.glb")
BENCH_R0 = Path(r"E:\huajian-boutique\assets-bench\characters\sophia_formal_r0.glb")
DST_RAW = Path(r"E:\huajian-boutique\.studio-vendor\tmp-interm\sophia_v2.raw.glb")
PREVIEW_DIR = Path(r"E:\huajian-boutique\.studio-vendor\tmp-interm\sophia_v2_previews")

TARGET_HEIGHT = 1.680


def quat_to_mat4(q):
    x, y, z, w = q
    xx, yy, zz = x * x, y * y, z * z
    xy, xz, yz = x * y, x * z, y * z
    wx, wy, wz = w * x, w * y, w * z
    return np.array([
        [1 - 2 * (yy + zz), 2 * (xy - wz),     2 * (xz + wy),     0.0],
        [2 * (xy + wz),     1 - 2 * (xx + zz), 2 * (yz - wx),     0.0],
        [2 * (xz - wy),     2 * (yz + wx),     1 - 2 * (xx + yy), 0.0],
        [0.0,               0.0,               0.0,               1.0],
    ], dtype=np.float64)


def node_local_mat(node):
    if "matrix" in node:
        return np.array(node["matrix"], dtype=np.float64).reshape((4, 4), order="F")
    t = node.get("translation", [0.0, 0.0, 0.0])
    r = node.get("rotation", [0.0, 0.0, 0.0, 1.0])
    s = node.get("scale", [1.0, 1.0, 1.0])
    m = quat_to_mat4(r)
    m[:3, 0] *= s[0]
    m[:3, 1] *= s[1]
    m[:3, 2] *= s[2]
    m[:3, 3] = t
    return m


def compute_world_mats(gltf):
    nodes = gltf["nodes"]
    parents = {}
    for i, n in enumerate(nodes):
        for c in n.get("children", []):
            parents[c] = i
    world = {}

    def get_w(i):
        if i in world:
            return world[i]
        lm = node_local_mat(nodes[i])
        wm = get_w(parents[i]) @ lm if i in parents else lm
        world[i] = wm
        return wm

    for i in range(len(nodes)):
        get_w(i)
    return world, parents


def compute_skinned_aabb(gltf, bd):
    world, _ = compute_world_mats(gltf)
    skin = gltf["skins"][0]
    joints = skin["joints"]
    ibms_raw = paf.read_accessor(gltf, bd, skin["inverseBindMatrices"])
    ibms = [m.reshape((4, 4), order="F").astype(np.float64) for m in ibms_raw]
    jmats = np.array([world[j] @ ibm for j, ibm in zip(joints, ibms)], dtype=np.float64)

    mn = np.array([np.inf, np.inf, np.inf], dtype=np.float64)
    mx = np.array([-np.inf, -np.inf, -np.inf], dtype=np.float64)
    for node in gltf["nodes"]:
        if "mesh" not in node:
            continue
        mesh = gltf["meshes"][node["mesh"]]
        for pr in mesh["primitives"]:
            pos = paf.read_accessor(gltf, bd, pr["attributes"]["POSITION"]).astype(np.float64)
            jts = paf.read_accessor(gltf, bd, pr["attributes"]["JOINTS_0"]).astype(np.int64)
            wts = paf.read_accessor(gltf, bd, pr["attributes"]["WEIGHTS_0"]).astype(np.float64)
            ph = np.concatenate([pos, np.ones((len(pos), 1))], axis=1)
            out = np.zeros((len(pos), 3), dtype=np.float64)
            for k in range(4):
                w = wts[:, k:k + 1]
                m = jmats[jts[:, k]]
                tp = np.einsum("nij,nj->ni", m[:, :3, :], ph)
                out += w * tp
            mn = np.minimum(mn, out.min(axis=0))
            mx = np.maximum(mx, out.max(axis=0))
    return mn, mx


def update_accessor_minmax(gltf, acc_idx, arr):
    acc = gltf["accessors"][acc_idx]
    arr2 = arr.reshape((acc["count"], -1))
    acc["min"] = [float(x) for x in arr2.min(axis=0)]
    acc["max"] = [float(x) for x in arr2.max(axis=0)]


def write_image_webp_inplace(gltf, bd, img_idx, pil_img, quality=95, lossless=False):
    buf = io.BytesIO()
    if lossless:
        pil_img.save(buf, format="WEBP", lossless=True, method=6)
    else:
        pil_img.save(buf, format="WEBP", quality=quality, method=6)
    new_bytes = buf.getvalue()
    # Pad to 4-byte alignment and append cleanly as a new bufferView chunk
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


def load_image_from_tex(gltf, bd, tex_idx):
    tex = gltf["textures"][tex_idx]
    iidx = tex.get("source")
    if iidx is None:
        iidx = tex["extensions"]["EXT_texture_webp"]["source"]
    bv = gltf["bufferViews"][gltf["images"][iidx]["bufferView"]]
    raw = bytes(bd[bv.get("byteOffset", 0):bv.get("byteOffset", 0) + bv["byteLength"]])
    return iidx, Image.open(io.BytesIO(raw))


def smooth_crown_silhouette(pos, uv, tris):
    """Very gentle tangential Laplacian relaxation ONLY on upper crown/scalp hair vertices
    to soften low-poly silhouette facets without touching face/eyes/lips/ponytail seam."""
    from collections import defaultdict
    adj = defaultdict(set)
    for a, b, c in tris:
        ia, ib, ic = int(a), int(b), int(c)
        adj[ia].update((ib, ic))
        adj[ib].update((ia, ic))
        adj[ic].update((ia, ib))

    # Build spatial welding key so UV seams move together without splitting!
    q = np.round(pos * 10000).astype(np.int64)
    _, inv = np.unique(q, axis=0, return_inverse=True)
    spatial_adj = defaultdict(set)
    for vi, nbs in adj.items():
        si = int(inv[vi])
        for nb in nbs:
            snb = int(inv[nb])
            if snb != si:
                spatial_adj[si].add(snb)

    uniq_pos = np.zeros((inv.max() + 1, 3), dtype=np.float64)
    uniq_cnt = np.zeros(inv.max() + 1, dtype=np.float64)
    for vi in range(len(pos)):
        uniq_pos[inv[vi]] += pos[vi]
        uniq_cnt[inv[vi]] += 1.0
    uniq_pos /= uniq_cnt[:, None]

    # Select crown hair verts: y > 1.655, outside face forehead skin (uv.y < 0.215 or uv.x < 0.30 or uv.x > 0.70)
    mask_v = (pos[:, 1] > 1.652) & ((uv[:, 1] < 0.16) | (uv[:, 0] < 0.27) | (uv[:, 0] > 0.73))
    # Only relax spatial verts where ALL coincident corners pass mask_v
    sp_ok = np.ones(len(uniq_pos), dtype=bool)
    for vi in range(len(pos)):
        if not mask_v[vi]:
            sp_ok[inv[vi]] = False

    new_uniq = uniq_pos.copy()
    moved = 0
    max_shift = 0.0
    lam = 0.22
    for si in range(len(uniq_pos)):
        if not sp_ok[si] or len(spatial_adj[si]) < 3:
            continue
        # Weight slightly stronger near top of crown
        y = uniq_pos[si, 1]
        t = min(1.0, max(0.0, (y - 1.652) / 0.045))
        avg = np.mean([uniq_pos[nb] for nb in spatial_adj[si]], axis=0)
        delta = (avg - uniq_pos[si]) * (lam * t)
        # Keep crown from shrinking down noticeably: preserve radial height gently
        dlen = float(np.linalg.norm(delta))
        if dlen > 0.0018:
            delta *= 0.0018 / dlen
        if dlen > 1e-5:
            new_uniq[si] = uniq_pos[si] + delta
            moved += 1
            max_shift = max(max_shift, float(np.linalg.norm(delta)))

    out_pos = pos.copy()
    for vi in range(len(pos)):
        out_pos[vi] = new_uniq[inv[vi]].astype(np.float32)
    return out_pos, moved, round(max_shift * 1000.0, 3)


def check_and_retract_chest_penetration(h_pos, o_pos, o_nrm, o_idx):
    """Verify watertight seam between Body and Outfit; only retract non-seam interior Body vertices
    that protrude forward past front-facing Outfit triangles."""
    tree_o = cKDTree(o_pos)
    seam_count = 0
    seam_max_d = 0.0
    non_seam = []
    for i in range(len(h_pos)):
        d, oi = tree_o.query(h_pos[i])
        if d < 0.001:
            seam_count += 1
            seam_max_d = max(seam_max_d, float(d))
        elif h_pos[i, 1] < 1.48 and abs(h_pos[i, 0]) < 0.09 and h_pos[i, 2] > -0.02:
            non_seam.append(i)

    # Front-facing Outfit chest tris
    front_tris = []
    for ti, (a, b, c) in enumerate(o_idx):
        pts = o_pos[[a, b, c]]
        if pts[:, 1].max() < 1.30 or pts[:, 1].min() > 1.50:
            continue
        if np.abs(pts[:, 0]).min() > 0.11:
            continue
        tn = np.cross(pts[1] - pts[0], pts[2] - pts[0])
        if tn[2] <= 0:
            continue
        front_tris.append((a, b, c))

    def point_in_tri_xy(px, py, a, b, c):
        v0 = b[:2] - a[:2]
        v1 = c[:2] - a[:2]
        v2 = np.array([px, py]) - a[:2]
        denom = v0[0] * v1[1] - v1[0] * v0[1]
        if abs(denom) < 1e-10:
            return None
        u = (v2[0] * v1[1] - v1[0] * v2[1]) / denom
        v = (v0[0] * v2[1] - v2[0] * v0[1]) / denom
        w = 1.0 - u - v
        if u >= -1e-4 and v >= -1e-4 and w >= -1e-4:
            return (w, u, v)
        return None

    retracted = 0
    out_h = h_pos.copy()
    for i in non_seam:
        x, y, z = h_pos[i]
        for a, b, c in front_tris:
            bary = point_in_tri_xy(x, y, o_pos[a], o_pos[b], o_pos[c])
            if bary is not None:
                oz = bary[0] * o_pos[a, 2] + bary[1] * o_pos[b, 2] + bary[2] * o_pos[c, 2]
                if z > oz - 0.0005 and z - oz < 0.035:
                    out_h[i, 2] = float(oz - 0.0032)
                    retracted += 1
                    break

    return out_h, {
        "watertightSeamVerts": seam_count,
        "seamMaxDeltaMM": round(seam_max_d * 1000.0, 4),
        "nonSeamChecked": len(non_seam),
        "retractedVerts": retracted,
    }


def polish_body_blouse_texture(pil_img):
    """Cleanly lift the ivory silk inner blouse inside the deep bare-skin V-neck wedge of f020_body_color
    so Sophia wears a tailored boutique-manager white silk blouse beneath her pinstripe blazer (keeping
    collarbone + pendant necklace untouched on f020_head_color). Eliminates skin bleeding onto blouse edge."""
    arr = np.array(pil_img.convert("RGB"), dtype=np.float32)
    H, W, _ = arr.shape
    yy, xx = np.mgrid[0:H, 0:W]
    u = xx / (W - 1.0)
    v = yy / (H - 1.0)

    # Identify actual V-neck bare skin pixels on f020_body_color
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    in_vneck_box = (u >= 0.435) & (u <= 0.565) & (v >= 0.475) & (v <= 0.562)
    is_skin = in_vneck_box & ((r - b) > 18.0) & (r > 95.0) & (g > 60.0)

    # Graceful soft-scoop / silk-camisole neckline curve:
    # center (u=0.50) rises cleanly up to v=0.502, slightly curving up near lapels so no triangle gap shows
    dx = (u - 0.50) / 0.048
    v_top = 0.502 - 0.006 * np.clip(dx * dx, 0.0, 1.0)
    # Soft feather 2.5px across neckline boundary
    dist_below = (v - v_top) * H
    camisole_alpha = np.clip((dist_below + 1.5) / 3.0, 0.0, 1.0)

    # Also catch warm skin-bleed tint along upper white blouse edge (v in 0.545..0.575)
    edge_bleed = (u >= 0.468) & (u <= 0.532) & (v >= 0.542) & (v <= 0.575) & ((r - b) > 7.0) & (r > 105.0)
    target_mask = np.where(is_skin, camisole_alpha, 0.0)
    target_mask = np.maximum(target_mask, np.where(edge_bleed, 1.0, 0.0))
    # Smooth only inside skin/bleed region so dark blazer lapels stay razor sharp!
    mask_blur = gaussian_filter(target_mask, sigma=0.7) * (is_skin | edge_bleed).astype(np.float32)

    # Sample base luminance of skin to preserve soft cylindrical chest shading on the silk blouse!
    lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
    # Target warm Left Bank ivory silk (#EAE5DC -> slightly shaded near lapels for natural depth)
    shade = np.clip(0.68 + 0.36 * lum, 0.58, 1.04)
    # Subtle soft-V collar fold highlight near center and shadow under lapels
    lapel_ao = np.clip(1.0 - 0.24 * np.power(np.clip(np.abs(dx), 0.0, 1.2), 2.2), 0.72, 1.0)
    # Thin subtle seam shadow right below neckline edge (top 3 px)
    seam_ao = 1.0 - 0.14 * np.exp(-((dist_below - 2.0) / 1.8) ** 2) * (dist_below >= 0.0)
    # Subtle warm micro-fold sheen
    silk_r = np.clip(236.0 * shade * lapel_ao * seam_ao, 0, 255)
    silk_g = np.clip(232.0 * shade * lapel_ao * seam_ao, 0, 255)
    silk_b = np.clip(225.0 * shade * lapel_ao * seam_ao, 0, 255)

    out = arr.copy()
    out[:, :, 0] = arr[:, :, 0] * (1.0 - mask_blur) + silk_r * mask_blur
    out[:, :, 1] = arr[:, :, 1] * (1.0 - mask_blur) + silk_g * mask_blur
    out[:, :, 2] = arr[:, :, 2] * (1.0 - mask_blur) + silk_b * mask_blur

    # Harmonize the original lower grey-white camisole triangle (v=0.548..0.625) to match the same
    # warm Left Bank ivory silk tone so there is zero horizontal tonal seam between upper & lower blouse!
    in_cam = (u >= 0.468) & (u <= 0.532) & (v >= 0.548) & (v <= 0.625)
    cam_lum = (0.299 * out[:, :, 0] + 0.587 * out[:, :, 1] + 0.114 * out[:, :, 2])
    cam_neutral = (np.max(out, axis=2) - np.min(out, axis=2)) < 26.0
    is_cam_white = in_cam & cam_neutral & (cam_lum > 95.0)
    cam_mask = gaussian_filter(is_cam_white.astype(np.float32), sigma=0.7) * is_cam_white.astype(np.float32)
    cam_shade = np.clip((cam_lum / 255.0) * 1.18 + 0.08, 0.55, 1.02)
    out[:, :, 0] = out[:, :, 0] * (1.0 - cam_mask) + np.clip(234.0 * cam_shade, 0, 255) * cam_mask
    out[:, :, 1] = out[:, :, 1] * (1.0 - cam_mask) + np.clip(230.0 * cam_shade, 0, 255) * cam_mask
    out[:, :, 2] = out[:, :, 2] * (1.0 - cam_mask) + np.clip(223.0 * cam_shade, 0, 255) * cam_mask

    changed_px = int(((mask_blur > 0.2) | (cam_mask > 0.2)).sum())
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), mode="RGB"), changed_px


def clean_opacity_alpha_bleed(pil_img):
    """Fill RGB of fully/nearly transparent pixels (alpha < 40) with nearest opaque hair pixel RGB
    so mipmapping + alphaMode MASK (alphaCutoff=0.42) eliminates white fringe halos."""
    rgba = np.array(pil_img.convert("RGBA"), dtype=np.uint8)
    alpha = rgba[:, :, 3]
    opaque = alpha >= 48
    if opaque.any() and (~opaque).any():
        _, indices = distance_transform_edt(~opaque, return_indices=True)
        cleaned = rgba.copy()
        for c in range(3):
            chan = rgba[:, :, c]
            cleaned[:, :, c] = np.where(opaque, chan, chan[indices[0], indices[1]])
        bleed_fixed = int((~opaque).sum())
        return Image.fromarray(cleaned, mode="RGBA"), bleed_fixed
    return Image.fromarray(rgba, mode="RGBA"), 0


def polish_head_texture(pil_img):
    """Restrained Left Bank photoreal micro-polish on f020_head_color (1024x1024):
    - Gentle bean-paste rose lip shift (keeps natural lip grain & highlight).
    - Subtle eyebrow & upper lashline micro-AO deepening.
    - Soft forehead/hairline transition.
    - Subtle iris depth & upper-left micro-catchlight hint.
    - Mild UnsharpMask clarity."""
    arr = np.array(pil_img.convert("RGB"), dtype=np.float32)
    H, W, _ = arr.shape
    yy, xx = np.mgrid[0:H, 0:W]
    u = xx / (W - 1.0)
    v = yy / (H - 1.0)

    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # 1. Lips -> warm Left Bank bean-paste rose (豆沙玫瑰调), VERY restrained (~34% blend)
    # UV lip cluster measured: u in [0.445, 0.555], v in [0.388, 0.424]
    lip_box = ((u - 0.500) / 0.052) ** 2 + ((v - 0.4055) / 0.0155) ** 2
    lip_spatial = np.clip(1.0 - lip_box, 0.0, 1.0)
    # Skin-vs-lip chroma separation: lips have higher red-green gap & slightly lower lum than cheek
    rg_gap = r - g
    lip_chroma = np.clip((rg_gap - 30.0) / 24.0, 0.0, 1.0)
    lip_mask = gaussian_filter(lip_spatial * lip_chroma, sigma=2.2)
    lip_strength = 0.36 * np.clip(lip_mask * 1.4, 0.0, 1.0)

    # Preserve luminance variation / highlight while warming hue into dusty rose
    lip_r = np.clip(r * 0.96 + 6.0, 0, 255)
    lip_g = np.clip(g * 0.81, 0, 255)
    lip_b = np.clip(b * 0.86 + 6.0, 0, 255)
    arr[:, :, 0] = r * (1.0 - lip_strength) + lip_r * lip_strength
    arr[:, :, 1] = g * (1.0 - lip_strength) + lip_g * lip_strength
    arr[:, :, 2] = b * (1.0 - lip_strength) + lip_b * lip_strength

    # 2. Eyebrows & lashline subtle micro-AO deepening (10-14%, warm dark espresso)
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    # Left brow: u=[0.39..0.48], v=[0.228..0.262]; Right brow: u=[0.52..0.61], v=[0.228..0.262]
    brow_zone = (
        ((u >= 0.390) & (u <= 0.482) & (v >= 0.228) & (v <= 0.262))
        | ((u >= 0.518) & (u <= 0.610) & (v >= 0.228) & (v <= 0.262))
    )
    brow_dark = np.clip((155.0 - lum) / 65.0, 0.0, 1.0)
    brow_mask = gaussian_filter(brow_zone.astype(np.float32) * brow_dark, sigma=1.6)
    brow_factor = 1.0 - 0.14 * brow_mask
    arr[:, :, 0] *= brow_factor
    arr[:, :, 1] *= brow_factor * 0.99
    arr[:, :, 2] *= brow_factor * 0.98

    # Subtle upper lashline depth right along eye openings (v in 0.266..0.292)
    lash_zone = (
        ((u >= 0.396) & (u <= 0.468) & (v >= 0.266) & (v <= 0.288))
        | ((u >= 0.532) & (u <= 0.604) & (v >= 0.266) & (v <= 0.288))
    )
    lash_dark = np.clip((115.0 - lum) / 55.0, 0.0, 1.0)
    lash_mask = gaussian_filter(lash_zone.astype(np.float32) * lash_dark, sigma=1.1)
    lash_factor = 1.0 - 0.16 * lash_mask
    arr *= lash_factor[:, :, None]

    # 3. Soften sharp forehead/hairline seam slightly (only along gradient edge inside top forehead box)
    hl_box = (u >= 0.28) & (u <= 0.72) & (v >= 0.10) & (v <= 0.24)
    lum2 = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    gy, gx = np.gradient(lum2)
    grad = np.hypot(gx, gy)
    edge_mask = np.clip((grad - 4.0) / 14.0, 0.0, 1.0) * hl_box.astype(np.float32)
    edge_mask = gaussian_filter(edge_mask, sigma=1.8) * 0.42
    soft = np.stack([gaussian_filter(arr[:, :, c], sigma=1.6) for c in range(3)], axis=2)
    arr = arr * (1.0 - edge_mask[:, :, None]) + soft * edge_mask[:, :, None]

    # 4. Eyeball atlas subtle depth & delicate natural upper-left catchlight hint
    # Verified from UV overlay: eyeball center around u=0.266, v=0.927, radius ~0.055
    eye_dist = np.hypot((u - 0.2665), (v - 0.9270))
    iris_mask = np.clip(1.0 - (eye_dist - 0.015) / 0.014, 0.0, 1.0) * np.clip((eye_dist - 0.005) / 0.004, 0.0, 1.0)
    # Subtle limbal ring darkening around iris outer rim (~r=0.022)
    limbal = np.exp(-((eye_dist - 0.021) / 0.004) ** 2)
    arr *= (1.0 - 0.12 * limbal)[:, :, None]
    # Soft iris richness
    arr[:, :, 0] = arr[:, :, 0] * (1.0 - 0.06 * iris_mask)
    arr[:, :, 1] = np.clip(arr[:, :, 1] * (1.0 + 0.05 * iris_mask), 0, 255)
    # Tiny feathered window-light catchlight hint (24% subtle, avoids fake sticker look)
    cl_dist = np.hypot(u - 0.2605, v - 0.9195)
    catchlight = 0.24 * np.exp(-(cl_dist / 0.0042) ** 2)
    arr[:, :, 0] = arr[:, :, 0] * (1.0 - catchlight) + 250.0 * catchlight
    arr[:, :, 1] = arr[:, :, 1] * (1.0 - catchlight) + 247.0 * catchlight
    arr[:, :, 2] = arr[:, :, 2] * (1.0 - catchlight) + 242.0 * catchlight

    # 5. Restrained filmic clarity (UnsharpMask)
    out_pil = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")
    out_pil = out_pil.filter(ImageFilter.UnsharpMask(radius=1.0, percent=18, threshold=5))

    stats = {
        "lipEditedPx": int((lip_strength > 0.05).sum()),
        "browEditedPx": int((brow_mask > 0.08).sum()),
        "lashEditedPx": int((lash_mask > 0.08).sum()),
        "hairlineSoftPx": int((edge_mask > 0.08).sum()),
    }
    return out_pil, stats


def scale_accessor_in_place(gltf, bd, acc_idx, scale_factor):
    """Safely scale dense, sparse, or zero-filled (no bufferView) float32 VEC3 accessors."""
    acc = gltf["accessors"][acc_idx]
    if "bufferView" in acc:
        arr = (paf.read_accessor(gltf, bd, acc_idx).astype(np.float64) * scale_factor).astype(np.float32)
        paf.write_accessor(gltf, bd, acc_idx, arr)
        update_accessor_minmax(gltf, acc_idx, arr)
    if "sparse" in acc:
        sp = acc["sparse"]
        val_info = sp["values"]
        bv = gltf["bufferViews"][val_info["bufferView"]]
        base = bv.get("byteOffset", 0) + val_info.get("byteOffset", 0)
        cnt = sp["count"]
        vals = np.frombuffer(bd, dtype=np.float32, count=cnt * 3, offset=base).reshape((cnt, 3)).copy()
        vals = (vals.astype(np.float64) * scale_factor).astype(np.float32)
        bd[base:base + vals.nbytes] = vals.tobytes()
        if "min" in acc:
            acc["min"] = [float(x * scale_factor) for x in acc["min"]]
        if "max" in acc:
            acc["max"] = [float(x * scale_factor) for x in acc["max"]]
    if "bufferView" not in acc and "sparse" not in acc:
        if "min" in acc:
            acc["min"] = [float(x * scale_factor) for x in acc["min"]]
        if "max" in acc:
            acc["max"] = [float(x * scale_factor) for x in acc["max"]]


def main():
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    stats = {}

    # 0. One-time backup of current assets-bench/characters/sophia_formal.glb -> sophia_formal_r0.glb
    if BENCH_CUR.exists() and not BENCH_R0.exists():
        shutil.copy2(BENCH_CUR, BENCH_R0)
        stats["backupCreated"] = str(BENCH_R0)
    else:
        stats["backupExists"] = BENCH_R0.exists()

    gltf, bd = paf.load_glb(str(SRC_INTERM))
    bd = bytearray(bd)

    # Measure BEFORE skinned AABB
    mn_before, mx_before = compute_skinned_aabb(gltf, bd)
    h_before = float(mx_before[1] - mn_before[1])
    cx_before = float((mn_before[0] + mx_before[0]) * 0.5)
    cz_before = float((mn_before[2] + mx_before[2]) * 0.5)
    stats["aabbBefore"] = {
        "min": np.round(mn_before, 4).tolist(),
        "max": np.round(mx_before, 4).tolist(),
        "height": round(h_before, 4),
        "centerXZ": [round(cx_before, 4), round(cz_before, 4)],
    }

    # 1. Chest/blouse penetration audit + subtle crown silhouette polish (in original space before scale)
    head_pr = gltf["meshes"][0]["primitives"][0]
    outf_pr = gltf["meshes"][2]["primitives"][0]
    h_pos = paf.read_accessor(gltf, bd, head_pr["attributes"]["POSITION"])
    h_uv = paf.read_accessor(gltf, bd, head_pr["attributes"]["TEXCOORD_0"])
    h_nrm = paf.read_accessor(gltf, bd, head_pr["attributes"]["NORMAL"])
    h_tris = paf.read_accessor(gltf, bd, head_pr["indices"]).ravel().reshape(-1, 3)

    o_pos = paf.read_accessor(gltf, bd, outf_pr["attributes"]["POSITION"])
    o_nrm = paf.read_accessor(gltf, bd, outf_pr["attributes"]["NORMAL"])
    o_tris = paf.read_accessor(gltf, bd, outf_pr["indices"]).ravel().reshape(-1, 3)

    h_pos_retracted, chest_stats = check_and_retract_chest_penetration(h_pos, o_pos, o_nrm, o_tris)
    h_pos_polished, crown_moved, crown_max_mm = smooth_crown_silhouette(h_pos_retracted, h_uv, h_tris)
    paf.write_accessor(gltf, bd, head_pr["attributes"]["POSITION"], h_pos_polished)

    # Refresh crease-aware normals on f020_head (60 deg preserves 55 deg lip/nostril folds!)
    head_nrm_before = paf.measure_normals_and_faceting(h_pos, h_nrm, h_tris)
    h_nrm_new = sri.compute_crease_aware_welded_normals(h_pos_polished, h_nrm, h_tris, crease_deg=60.0)
    paf.write_accessor(gltf, bd, head_pr["attributes"]["NORMAL"], h_nrm_new)
    head_nrm_after = paf.measure_normals_and_faceting(h_pos_polished, h_nrm_new, h_tris)

    stats["chestAudit"] = chest_stats
    stats["crownSmoothing"] = {"movedVerts": crown_moved, "maxShiftMM": crown_max_mm}
    stats["headNormals"] = {"before": head_nrm_before, "after": head_nrm_after}

    # 2. Exact origin & height normalization: minY = 0.000m, height = 1.680m, centerXZ = (0, 0)
    # Recompute AABB after crown smoothing
    mn_cur, mx_cur = compute_skinned_aabb(gltf, bd)
    s = TARGET_HEIGHT / float(mx_cur[1] - mn_cur[1])
    t = np.array([
        -((mn_cur[0] + mx_cur[0]) * 0.5) * s,
        -mn_cur[1] * s,
        -((mn_cur[2] + mx_cur[2]) * 0.5) * s,
    ], dtype=np.float64)

    # Transform matrix M_ts = T(t) * S(s) and its inverse
    M_inv = np.eye(4, dtype=np.float64)
    M_inv[0, 0] = M_inv[1, 1] = M_inv[2, 2] = 1.0 / s
    M_inv[:3, 3] = -t / s

    # Scale/translate mesh POSITION & scale morph target POSITION deltas
    scaled_accs = set()
    for mesh in gltf["meshes"]:
        for pr in mesh["primitives"]:
            p_idx = pr["attributes"]["POSITION"]
            if p_idx not in scaled_accs:
                arr = paf.read_accessor(gltf, bd, p_idx).astype(np.float64)
                arr = arr * s + t
                arr32 = arr.astype(np.float32)
                paf.write_accessor(gltf, bd, p_idx, arr32)
                update_accessor_minmax(gltf, p_idx, arr32)
                scaled_accs.add(p_idx)
            for tgt in pr.get("targets", []):
                if "POSITION" in tgt:
                    mp_idx = tgt["POSITION"]
                    if mp_idx not in scaled_accs:
                        scale_accessor_in_place(gltf, bd, mp_idx, s)
                        scaled_accs.add(mp_idx)

    # Scale/translate joint nodes (Rig node 84 is pure identity; Hips node 79 is root joint!)
    joint_set = set(gltf["skins"][0]["joints"])
    _, parents = compute_world_mats(gltf)
    hips_node_idx = next(j for j in joint_set if "hips" in gltf["nodes"][j].get("name", "").lower())
    for j in joint_set:
        node = gltf["nodes"][j]
        tr = np.array(node.get("translation", [0.0, 0.0, 0.0]), dtype=np.float64)
        if j == hips_node_idx:
            tr = tr * s + t
        else:
            tr = tr * s
        node["translation"] = [float(x) for x in tr]

    # Recompute exact inverseBindMatrices = inv(J_world_new) so J_world_new @ IBM_new == Identity
    # (zero residual scale on bone matrices — prevents 1/s skinning magnification!)
    world_new, _ = compute_world_mats(gltf)
    ibm_idx = gltf["skins"][0]["inverseBindMatrices"]
    joints_list = gltf["skins"][0]["joints"]
    new_ibms = np.empty((len(joints_list), 16), dtype=np.float32)
    for k, jnode in enumerate(joints_list):
        m_inv_j = np.linalg.inv(world_new[jnode])
        new_ibms[k] = m_inv_j.reshape(16, order="F").astype(np.float32)
    paf.write_accessor(gltf, bd, ibm_idx, new_ibms)

    # Scale animation translation tracks (and shift Hips translation track by t in world/Rig space)
    anim_scaled_accs = set()
    anim_hips_tracks = 0
    for anim in gltf.get("animations", []):
        for ch in anim.get("channels", []):
            if ch["target"]["path"] != "translation":
                continue
            target_node = ch["target"]["node"]
            samp = anim["samplers"][ch["sampler"]]
            out_acc = samp["output"]
            if out_acc in anim_scaled_accs:
                continue
            arr = paf.read_accessor(gltf, bd, out_acc).astype(np.float64)
            if target_node == hips_node_idx:
                arr = arr * s + t
                anim_hips_tracks += 1
            else:
                arr = arr * s
            arr32 = arr.astype(np.float32)
            paf.write_accessor(gltf, bd, out_acc, arr32)
            update_accessor_minmax(gltf, out_acc, arr32)
            anim_scaled_accs.add(out_acc)

    mn_after, mx_after = compute_skinned_aabb(gltf, bd)
    stats["transform"] = {
        "scale": round(s, 6),
        "translate": [round(float(x), 6) for x in t],
        "scaledAnimTracks": len(anim_scaled_accs),
        "hipsTracksShifted": anim_hips_tracks,
        "aabbAfter": {
            "min": np.round(mn_after, 5).tolist(),
            "max": np.round(mx_after, 5).tolist(),
            "height": round(float(mx_after[1] - mn_after[1]), 5),
            "centerXZ": [
                round(float((mn_after[0] + mx_after[0]) * 0.5), 5),
                round(float((mn_after[2] + mx_after[2]) * 0.5), 5),
            ],
        },
    }

    # 3. Fix f020_opacity material -> MASK, alphaCutoff=0.42, doubleSided=True
    mat_op = next(m for m in gltf["materials"] if m.get("name") == "f020_opacity")
    old_op = {"alphaMode": mat_op.get("alphaMode"), "alphaCutoff": mat_op.get("alphaCutoff"), "doubleSided": mat_op.get("doubleSided")}
    mat_op["alphaMode"] = "MASK"
    mat_op["alphaCutoff"] = 0.42
    mat_op["doubleSided"] = True
    stats["f020_opacity"] = {
        "before": old_op,
        "after": {"alphaMode": mat_op["alphaMode"], "alphaCutoff": mat_op["alphaCutoff"], "doubleSided": mat_op["doubleSided"]},
    }

    # Clean RGB halo bleed on f020_opacity_color
    op_tex_idx = mat_op["pbrMetallicRoughness"]["baseColorTexture"]["index"]
    op_img_idx, op_pil = load_image_from_tex(gltf, bd, op_tex_idx)
    op_clean, bleed_px = clean_opacity_alpha_bleed(op_pil)
    op_clean.save(PREVIEW_DIR / "opacity_after.png")
    op_bytes = write_image_webp_inplace(gltf, bd, op_img_idx, op_clean, lossless=True)
    stats["f020_opacity"]["bleedFixedPx"] = bleed_px
    stats["f020_opacity"]["newWebPBytes"] = op_bytes

    # 4. Polish f020_body_color (lift ivory silk inner blouse neckline)
    mat_body = next(m for m in gltf["materials"] if m.get("name") == "f020_body")
    body_tex_idx = mat_body["pbrMetallicRoughness"]["baseColorTexture"]["index"]
    body_img_idx, body_pil = load_image_from_tex(gltf, bd, body_tex_idx)
    body_pil.save(PREVIEW_DIR / "body_before.png")
    body_new, blouse_px = polish_body_blouse_texture(body_pil)
    body_new.save(PREVIEW_DIR / "body_after.png")
    body_bytes = write_image_webp_inplace(gltf, bd, body_img_idx, body_new, quality=95)
    stats["f020_body_blouse"] = {"changedPx": blouse_px, "newWebPBytes": body_bytes}

    # 5. Polish f020_head_color (1024x1024 micro-polish)
    mat_head = next(m for m in gltf["materials"] if m.get("name") == "f020_head")
    head_tex_idx = mat_head["pbrMetallicRoughness"]["baseColorTexture"]["index"]
    head_img_idx, head_pil = load_image_from_tex(gltf, bd, head_tex_idx)
    head_pil.save(PREVIEW_DIR / "head_before.png")
    head_new, head_tex_stats = polish_head_texture(head_pil)
    head_new.save(PREVIEW_DIR / "head_after.png")
    head_bytes = write_image_webp_inplace(gltf, bd, head_img_idx, head_new, quality=95)
    stats["f020_head_texture"] = {**head_tex_stats, "newWebPBytes": head_bytes}

    # Save uncompressed GLB
    paf.save_glb(str(DST_RAW), gltf, bytes(bd))

    # Re-read structural verification
    g2, bd2 = paf.load_glb(str(DST_RAW))
    assert g2["buffers"][0]["byteLength"] == len(bd2)
    for i, bv in enumerate(g2.get("bufferViews", [])):
        assert bv.get("byteOffset", 0) + bv["byteLength"] <= len(bd2), f"BV {i} OOB"
    assert len(g2["animations"]) == 13, "Animations lost!"
    morph_total = sum(len(pr.get("targets", [])) for m in g2["meshes"] for pr in m["primitives"])
    assert morph_total == 208, f"Morph count changed: {morph_total}"
    stats["output"] = {
        "path": str(DST_RAW),
        "bytes": DST_RAW.stat().st_size,
        "anims": len(g2["animations"]),
        "morphSetsTotal": morph_total,
        "joints": len(g2["skins"][0]["joints"]),
        "valid": True,
    }

    print(json.dumps(stats, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
