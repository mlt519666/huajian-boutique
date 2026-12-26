"""Restore original base-color resolution to the game's packed GLBs without changing UVs."""

import io, json, struct, sys
from pathlib import Path
from PIL import Image, ImageChops, ImageStat


def unpack(path):
    d = path.read_bytes()
    n = struct.unpack_from("<I", d, 12)[0]
    return json.loads(d[20 : 20 + n]), d[28 + n :]


def color(g):
    for m in g["materials"]:
        if (
            m.get("name") in ("Head", "avaturn_body_material", "AvatarHead")
            or len(g["materials"]) == 1
        ):
            tex = m["pbrMetallicRoughness"]["baseColorTexture"]["index"]
            return g["images"][g["textures"][tex]["source"]]["bufferView"]
    raise ValueError("No skin channel")


def image(g, d):
    v = g["bufferViews"][color(g)]
    a = v.get("byteOffset", 0)
    return Image.open(io.BytesIO(d[a : a + v["byteLength"]])).convert("RGB")


def chunk(tag, d):
    return struct.pack("<I", len(d)) + tag + d


def restore(src, dst, size):
    g, d = unpack(dst)
    im = image(*unpack(src))
    old = image(g, d)
    if old.width >= size:
        return
    diff = ImageStat.Stat(
        ImageChops.difference(old.resize((64, 64)), im.resize((64, 64)))
    ).mean
    if max(diff) > 8:
        raise ValueError((dst, diff))
    assert im.width >= size
    im.thumbnail((size, size), Image.Resampling.LANCZOS)
    out = io.BytesIO()
    im.save(out, format="JPEG", quality=94, subsampling=0, optimize=True)
    idx = color(g)
    for item in g["images"]:
        if item["bufferView"] == idx:
            item["mimeType"] = "image/jpeg"
    buf = bytearray()
    for i, v in enumerate(g["bufferViews"]):
        a = v.get("byteOffset", 0)
        payload = out.getvalue() if i == idx else d[a : a + v["byteLength"]]
        v.update(byteOffset=len(buf), byteLength=len(payload))
        buf.extend(payload)
        buf.extend(bytes(-len(buf) % 4))
    g["buffers"][0]["byteLength"] = len(buf)
    js = json.dumps(g, separators=(",", ":")).encode()
    body = chunk(b"JSON", js + b" " * (-len(js) % 4)) + chunk(b"BIN\0", buf)
    dst.write_bytes(struct.pack("<4sII", b"glTF", 2, len(body) + 12) + body)
    print(dst.name, old.width, "->", im.width)


if __name__ == "__main__":
    base = Path("public/assets/characters")
    for src in [*base.glob("user_custom_*.glb"), *base.glob("clerk_*.glb")]:
        for level, size in enumerate((1024, 512)):
            restore(src, base / "opt" / f"{src.stem}_lod{level}.glb", size)
    for name, src in zip(["kid_girl", "kid_boy"], sys.argv[1:]):
        for level, size in enumerate((2048, 1024)):
            restore(Path(src), base / "opt" / f"{name}_lod{level}.glb", size)
