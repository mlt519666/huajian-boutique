#!/usr/bin/env python3
"""
swap_body_tex_glb.py — Safely replaces the f020_body baseColor PNG (and optionally f020_head)
inside an uncompressed .plain.glb, keeping all skins, morphs, animations, and UVs intact.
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


def find_basecolor_img_idx(gltf: dict, mat_substr: str):
    for mat in gltf.get("materials", []):
        if mat_substr in mat.get("name", "").lower():
            tex_info = mat.get("pbrMetallicRoughness", {}).get("baseColorTexture")
            if tex_info is not None:
                tex = gltf["textures"][tex_info["index"]]
                src = tex.get("source")
                if src is None:
                    src = tex.get("extensions", {}).get("EXT_texture_webp", {}).get("source")
                return src
    return None


def main():
    in_glb, out_glb, body_png = sys.argv[1], sys.argv[2], sys.argv[3]
    gltf, bin_buf = read_glb(in_glb)
    body_img_idx = find_basecolor_img_idx(gltf, "body")
    assert body_img_idx is not None, "Could not find f020_body baseColor image"
    with open(body_png, "rb") as f:
        png_bytes = f.read()
    # Append new PNG to BIN buffer & repoint bufferView cleanly (avoids shifting offsets)
    while len(bin_buf) % 4 != 0:
        bin_buf.append(0)
    bv_offset = len(bin_buf)
    bin_buf.extend(png_bytes)
    new_bv_idx = len(gltf["bufferViews"])
    gltf["bufferViews"].append({"buffer": 0, "byteOffset": bv_offset, "byteLength": len(png_bytes)})
    gltf["buffers"][0]["byteLength"] = len(bin_buf)
    img = gltf["images"][body_img_idx]
    img["bufferView"] = new_bv_idx
    img["mimeType"] = "image/png"
    img.pop("uri", None)
    write_glb(out_glb, gltf, bin_buf)
    print(f"[SwapBodyTex] img[{body_img_idx}] -> {body_png} ({len(png_bytes)} bytes) => {out_glb}")


if __name__ == "__main__":
    main()
