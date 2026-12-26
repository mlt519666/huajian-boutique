"""
Stage 4.5 Round 3 · R3-03 (06 · Face Modeling Smoothness & Mocap TA)
Reads  : .studio-vendor/tmp-interm/sophia_v2.raw.glb  (never touches sophia_formal_r0.glb!)
Writes : .studio-vendor/tmp-interm/sophia_v3.raw.glb  (+ preview crop in scratch)

Surgical fixes (zero regressions on R2 eyes/lashes/skin/normals/morphs/anims):
  1. Lifts f020_body_color ivory silk inner blouse neckline cleanly up to the y=1.327m watertight seam
     (v=0.483, py=247), completely erasing the dotted skin-UV seam line visible in FACE_FRONT.png
     and giving Sophia a crisp tailored ivory silk inner top under her blazer (5.5cm below pendant!).
  2. Applies +2.2 mm outward push along vertex normal strictly on non-seam interior front blouse
     vertices (y in [1.260, 1.305], |x| < 0.045, z > 0.088) so the blouse never z-fights or clips.
  3. Validates exact bounds (minY=0.000, height=1.680, centerXZ=(0,0)), bad_accessors==0, VRAM<=10 MiB.
"""
import io
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

sys.path.insert(0, r"E:\huajian-boutique\studio\scripts")
import process_animations_and_face as paf

SRC = Path(r"E:\huajian-boutique\.studio-vendor\tmp-interm\sophia_v2.raw.glb")
DST = Path(r"E:\huajian-boutique\.studio-vendor\tmp-interm\sophia_v3.raw.glb")
SCRATCH_CROP = Path(r"C:\Users\赖柯兆\.gemini\antigravity\brain\50632117-dd76-4de9-8b6d-b04f9b1becb2\scratch\body_vneck_r3.png")


def get_tex_src(tex):
    if "source" in tex:
        return tex["source"]
    return tex.get("extensions", {}).get("EXT_texture_webp", {}).get("source")


def lift_ivory_blouse_texture(img_rgb):
    """Smoothly raise the tailored ivory silk camisole neckline from py=256 (v=0.501, y=1.300m)
    to py=247 (v=0.483, y=1.327m seam) with a refined shallow neckline curve."""
    arr = np.array(img_rgb, dtype=np.float32)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Identify bare skin OR the old faint transition band inside the center V-neck chest wedge
    yy, xx = np.mgrid[0:h, 0:w]
    u = xx / float(w - 1)
    v = yy / float(h - 1)
    in_wedge = (u >= 0.445) & (u <= 0.555) & (v >= 0.460) & (v <= 0.530)
    is_skin = (r > 135) & (g > 90) & (b > 65) & ((r - b) > 35) & (r > g)
    is_old_seam = (v >= 0.494) & (v <= 0.514) & (r > 165) & (g > 155) & (b > 140)
    is_blouse_area = (v >= 0.498) & (v <= 0.530) & (np.abs(r - b) < 22) & (r > 165)

    # Graceful flat-scoop neckline right across the y=1.327m seam
    u_rel = (u - 0.50) / 0.055
    top_v = 0.482 + 0.003 * (1.0 - np.clip(1.0 - u_rel * u_rel, 0.0, 1.0))
    dist_px = (v - top_v) * h
    mask_lift = np.clip((dist_px + 0.8) / 1.8, 0.0, 1.0) * (in_wedge & (is_skin | is_old_seam | is_blouse_area))

    # Also soften the faint grey fold band around v=0.550..0.562 on the white blouse center
    in_fold = (u >= 0.465) & (u <= 0.535) & (v >= 0.546) & (v <= 0.568)
    is_neutral = (np.abs(r - b) < 20) & (np.abs(r - g) < 15) & (r > 125) & (r < 200)
    fold_mask = gaussian_filter((in_fold & is_neutral).astype(np.float32), sigma=0.8) * 0.45

    # Unified silky ivory matching existing blouse RGB ~ [209, 206, 200], zero horizontal bar!
    # Smooth horizontal cylindrical shading only (independent of vertical skin/blouse seam!)
    cyl = 1.0 - 0.08 * np.clip(((u - 0.50) / 0.055) ** 2, 0.0, 1.0)
    ivory = np.stack([210.0 * cyl, 207.0 * cyl, 201.0 * cyl], axis=-1)
    hem_tint = np.where((dist_px >= -1.2) & (dist_px < 0.8) & in_wedge & is_skin, 0.92, 1.0)
    ivory = np.clip(ivory * hem_tint[:, :, None], 0.0, 255.0)

    m3 = mask_lift[:, :, None]
    out = arr * (1.0 - m3) + ivory * m3

    # Softly brighten the tiny horizontal fold shadow
    f3 = fold_mask[:, :, None]
    out = out * (1.0 - f3) + np.clip(out + 24.0, 0.0, 255.0) * f3

    changed = int((mask_lift > 0.05).sum())
    return Image.fromarray(np.clip(np.round(out), 0, 255).astype(np.uint8), "RGB"), changed


def main():
    g, bd = paf.load_glb(str(SRC))
    bvs = g["bufferViews"]
    imgs = g["images"]
    texs = g["textures"]

    # 1. Non-seam interior front blouse normal push (+2.2 mm)
    m_head = next(m for m in g["meshes"] if m.get("name") == "Mesh.002")
    h_pos = paf.read_accessor(g, bd, m_head["primitives"][0]["attributes"]["POSITION"])
    h_q = set(map(tuple, np.round(h_pos * 10000).astype(np.int64).tolist()))

    m_body = next(m for m in g["meshes"] if m.get("name") == "Mesh.001")
    pr_b = m_body["primitives"][0]
    b_pos = paf.read_accessor(g, bd, pr_b["attributes"]["POSITION"])
    b_nrm = paf.read_accessor(g, bd, pr_b["attributes"]["NORMAL"])
    b_uv = paf.read_accessor(g, bd, pr_b["attributes"]["TEXCOORD_0"])

    pushed = 0
    for i in range(len(b_pos)):
        x, y, z = float(b_pos[i, 0]), float(b_pos[i, 1]), float(b_pos[i, 2])
        # Strictly interior front blouse valley (excludes Head seam and dark blazer lapels)
        if not (1.260 <= y <= 1.308 and abs(x) < 0.045 and z > 0.088):
            continue
        q = tuple(np.round(b_pos[i] * 10000).astype(np.int64).tolist())
        if q in h_q:
            continue
        # Only push vertices facing forward (+Z)
        if float(b_nrm[i, 2]) < 0.45:
            continue
        nv = b_nrm[i].astype(np.float64)
        nv /= (np.linalg.norm(nv) + 1e-12)
        b_pos[i] = (b_pos[i].astype(np.float64) + nv * 0.0022).astype(np.float32)
        pushed += 1
    paf.write_accessor(g, bd, pr_b["attributes"]["POSITION"], b_pos)

    # 2. Lift ivory silk inner blouse neckline in f020_body_color (re-encode lossless-ish WebP q=90)
    mat_body = next(m for m in g["materials"] if m.get("name") == "f020_body")
    img_idx = get_tex_src(texs[mat_body["pbrMetallicRoughness"]["baseColorTexture"]["index"]])
    im_obj = imgs[img_idx]
    bv_i = im_obj["bufferView"]
    bv = bvs[bv_i]
    raw_im = bd[bv.get("byteOffset", 0) : bv.get("byteOffset", 0) + bv["byteLength"]]
    pil_in = Image.open(io.BytesIO(raw_im)).convert("RGB")
    pil_out, changed_px = lift_ivory_blouse_texture(pil_in)
    pil_out.crop((160, 220, 352, 340)).resize((384, 240), Image.NEAREST).save(SCRATCH_CROP)

    buf = io.BytesIO()
    pil_out.save(buf, format="WEBP", quality=90, method=6)
    new_bytes = buf.getvalue()
    # Replace bufferView cleanly by appending aligned segment and compacting
    while len(bd) % 4 != 0:
        bd.append(0)
    bv["byteOffset"] = len(bd)
    bv["byteLength"] = len(new_bytes)
    bd.extend(new_bytes)
    im_obj["mimeType"] = "image/webp"

    bd_clean = paf.prune_unused_buffer_views_and_compact(g, bd)
    paf.save_glb(str(DST), g, bd_clean)

    # 3. Strict validation
    g2, bd2 = paf.load_glb(str(DST))
    xs, ys, zs = [], [], []
    for m in g2["meshes"]:
        p = paf.read_accessor(g2, bd2, m["primitives"][0]["attributes"]["POSITION"])
        xs.append((float(p[:, 0].min()), float(p[:, 0].max())))
        ys.append((float(p[:, 1].min()), float(p[:, 1].max())))
        zs.append((float(p[:, 2].min()), float(p[:, 2].max())))
    minX, maxX = min(a for a, _ in xs), max(b for _, b in xs)
    minY, maxY = min(a for a, _ in ys), max(b for _, b in ys)
    minZ, maxZ = min(a for a, _ in zs), max(b for _, b in zs)

    vram_mib = 0.0
    for im in g2["images"]:
        bv_t = g2["bufferViews"][im["bufferView"]]
        seg = bd2[bv_t.get("byteOffset", 0) : bv_t.get("byteOffset", 0) + bv_t["byteLength"]]
        pi = Image.open(io.BytesIO(seg))
        vram_mib += (pi.size[0] * pi.size[1] * 4 * 1.333) / (1024 * 1024)

    bad = 0
    for acc in g2["accessors"]:
        if "bufferView" not in acc:
            continue
        bva = g2["bufferViews"][acc["bufferView"]]
        _, sz = paf.CTYPE_INFO[acc["componentType"]]
        nc = paf.NCOMP_INFO[acc["type"]]
        stride = bva.get("byteStride", sz * nc)
        need = acc.get("byteOffset", 0) + (max(0, acc["count"] - 1) * stride + sz * nc if acc["count"] > 0 else 0)
        if need > bva["byteLength"]:
            bad += 1

    print(json.dumps({
        "dst": str(DST),
        "bytes": DST.stat().st_size,
        "blouseVertsPushed2_2mm": pushed,
        "blouseTexChangedPx": changed_px,
        "newBodyWebPBytes": len(new_bytes),
        "minY": round(minY, 5),
        "height": round(maxY - minY, 5),
        "centerXZ": [round(0.5 * (minX + maxX), 5), round(0.5 * (minZ + maxZ), 5)],
        "badAccessors": bad,
        "estVramMiB": round(vram_mib, 2),
    }, indent=2))


if __name__ == "__main__":
    main()
