#!/usr/bin/env python3
"""
swap_cast_tex_glb.py — Safely replaces head and/or body baseColor PNG inside a .plain.glb,
keeping all skins, morphs, animations, and UVs intact.
Usage: python swap_cast_tex_glb.py <in.glb> <out.glb> <head.png> <body.png>
"""
import json
import struct
import sys


def pad4(b: bytes, fill: bytes = b"\x00") -> bytes:
    rem = len(b) % 4
    return b if rem == 0 else b + fill * (4 - rem)


def read_glb(path: str):
    with open(path, "rb") as f:
        data = f.read()
    magic, ver, length = struct.unpack_from("<III", data, 0)
    assert magic == 0x46546C67, f"Not a GLB: {path}"
    off = 12
    gltf = None
    bin_buf = b""
    while off < length:
        clen, ctype = struct.unpack_from("<II", data, off)
        off += 8
        chunk = data[off:off + clen]
        off += clen
        if ctype == 0x4E4F534A:
            gltf = json.loads(chunk.decode("utf-8"))
        elif ctype == 0x004E4942:
            bin_buf = chunk
    return gltf, bytearray(bin_buf)


def write_glb(path: str, gltf: dict, bin_buf: bytearray):
    j = pad4(json.dumps(gltf, separators=(",", ":")).encode("utf-8"), b" ")
    b = pad4(bytes(bin_buf), b"\x00")
    total = 12 + 8 + len(j) + 8 + len(b)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(j), 0x4E4F534A))
        f.write(j)
        f.write(struct.pack("<II", len(b), 0x004E4942))
        f.write(b)


def find_img(gltf: dict, mat_substr: str):
    for mat in gltf.get("materials", []):
        if mat_substr in mat.get("name", "").lower():
            ti = mat.get("pbrMetallicRoughness", {}).get("baseColorTexture")
            if ti is not None:
                tex = gltf["textures"][ti["index"]]
                src = tex.get("source")
                if src is None:
                    src = tex.get("extensions", {}).get("EXT_texture_webp", {}).get("source")
                return src
    return None


def replace_img(gltf, bin_buf, img_idx, png_path):
    with open(png_path, "rb") as f:
        raw = f.read()
    while len(bin_buf) % 4 != 0:
        bin_buf.append(0)
    bv_off = len(bin_buf)
    bin_buf.extend(raw)
    new_bv = len(gltf["bufferViews"])
    gltf["bufferViews"].append({"buffer": 0, "byteOffset": bv_off, "byteLength": len(raw)})
    gltf["buffers"][0]["byteLength"] = len(bin_buf)
    im = gltf["images"][img_idx]
    im["bufferView"] = new_bv
    im["mimeType"] = "image/png"
    im.pop("uri", None)


def main():
    in_glb, out_glb, head_png, body_png = sys.argv[1:5]
    gltf, bin_buf = read_glb(in_glb)
    hi = find_img(gltf, "head")
    bi = find_img(gltf, "body")
    assert hi is not None and bi is not None, f"Missing head/body img in {in_glb}"
    replace_img(gltf, bin_buf, hi, head_png)
    replace_img(gltf, bin_buf, bi, body_png)
    write_glb(out_glb, gltf, bin_buf)
    print(f"[SwapCastTex] {out_glb} <- head[{hi}]={head_png}, body[{bi}]={body_png}")


if __name__ == "__main__":
    main()
