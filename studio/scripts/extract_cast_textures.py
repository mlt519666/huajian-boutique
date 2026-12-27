#!/usr/bin/env python3
"""
extract_cast_textures.py — Extracts baseColor head & body PNGs from cast smoothed GLBs
(handling EXT_texture_webp source pointers cleanly) for Stage 9 mother-portrait projection.
"""
import io
import json
import os
import struct
from PIL import Image

OUT_DIR = r"E:\huajian-boutique\.studio-vendor\tmp-interm\cast_src"
os.makedirs(OUT_DIR, exist_ok=True)

CAST = [
    ("kenji_02", r"E:\huajian-boutique\.studio-vendor\tmp-interm\kenji_formal.smoothed.glb"),
    ("mei_03", r"E:\huajian-boutique\.studio-vendor\tmp-interm\mei_casual.smoothed.glb"),
    ("sophia_04", r"E:\huajian-boutique\.studio-vendor\tmp-interm\sophia_formal.smoothed.glb"),
]


def read_glb(p):
    with open(p, "rb") as f:
        data = f.read()
    jlen, _ = struct.unpack_from("<II", data, 12)
    g = json.loads(data[20:20 + jlen])
    boff = 20 + jlen + 8
    return g, data[boff:]


def get_tex_img_idx(g, tex_idx):
    tex = g["textures"][tex_idx]
    src = tex.get("source")
    if src is None:
        src = tex.get("extensions", {}).get("EXT_texture_webp", {}).get("source")
    return src


for key, path in CAST:
    g, bin_buf = read_glb(path)
    for m in g.get("materials", []):
        mname = m.get("name", "").lower()
        if "head" in mname or "body" in mname:
            bc = m.get("pbrMetallicRoughness", {}).get("baseColorTexture")
            if not bc:
                continue
            idx = get_tex_img_idx(g, bc["index"])
            if idx is None:
                continue
            bv = g["bufferViews"][g["images"][idx]["bufferView"]]
            raw = bin_buf[bv.get("byteOffset", 0):bv.get("byteOffset", 0) + bv["byteLength"]]
            im = Image.open(io.BytesIO(raw)).convert("RGB")
            kind = "head" if "head" in mname else "body"
            out_p = os.path.join(OUT_DIR, f"{key}_{kind}.png")
            im.save(out_p)
            print(f"[Extract] {key}_{kind}.png -> {im.size} (img[{idx}], mat={m.get('name')})")
