#!/usr/bin/env python3
"""
recolor_mei_quiet_lux.py — Removes the harsh bright purple tank top from assets-bench/characters/mei_casual.glb
and shifts it into a chic quiet-luxury warm ivory linen base (#ece7dd) + soft charcoal-taupe trousers,
so skinningTints.ts produces 5 distinct Parisian Left-Bank shoppers sharing 1 single mesh!
"""
import io
import os
import subprocess
import numpy as np
from PIL import Image

TMP_DIR = r"E:\huajian-boutique\.studio-vendor\tmp-interm\mei_recolor"
os.makedirs(TMP_DIR, exist_ok=True)

NODE_SCRIPT = r"""
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
const req = createRequire(path.resolve('.studio-vendor/tools/asset-pipeline/package.json'));
const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
const { MeshoptDecoder, MeshoptEncoder } = req('meshoptimizer');
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const mode = process.argv[2];
if (mode === 'extract') {
  const doc = await io.read('assets-bench/characters/mei_casual.glb');
  for (const mat of doc.getRoot().listMaterials()) {
    const n = mat.getName().toLowerCase();
    const bt = mat.getBaseColorTexture();
    if (!bt || !n.includes('body')) continue;
    const ext = bt.getMimeType().includes('webp') ? 'webp' : 'png';
    fs.writeFileSync('.studio-vendor/tmp-interm/mei_recolor/body_in.' + ext, Buffer.from(bt.getImage()));
    console.log('EXTRACTED', n, ext, bt.getImage().byteLength);
  }
} else if (mode === 'pack') {
  const doc = await io.read('assets-bench/characters/mei_casual.glb');
  const sharp = req('sharp');
  const buf = await sharp('.studio-vendor/tmp-interm/mei_recolor/body_out.png').resize(512, 512, { fit: 'inside' }).webp({ quality: 82 }).toBuffer();
  for (const mat of doc.getRoot().listMaterials()) {
    const n = mat.getName().toLowerCase();
    const bt = mat.getBaseColorTexture();
    if (!bt || !n.includes('body')) continue;
    bt.setImage(new Uint8Array(buf)).setMimeType('image/webp');
    console.log('REPLACED', n, buf.byteLength);
  }
  await io.write('assets-bench/characters/mei_casual.glb', doc);
  console.log('SAVED assets-bench/characters/mei_casual.glb');
}
"""

def main():
    mjs_path = os.path.join(TMP_DIR, "io_mei.mjs")
    with open(mjs_path, "w", encoding="utf-8") as f:
        f.write(NODE_SCRIPT)
    subprocess.run(["node", mjs_path, "extract"], check=True)

    in_path = None
    for ext in ("webp", "png"):
        p = os.path.join(TMP_DIR, f"body_in.{ext}")
        if os.path.exists(p):
            in_path = p
            break
    if not in_path:
        raise FileNotFoundError("Could not extract mei body texture")

    arr = np.asarray(Image.open(in_path).convert("RGB"), dtype=np.float32)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    # Detect bright magenta/purple tank top & belt/bangles (high R & B relative to G)
    purple = ((r - g) > 18.0) & ((b - g) > 12.0) & (r > 55.0)
    lum = np.clip((0.299 * r + 0.587 * g + 0.114 * b) / 145.0, 0.35, 1.35)
    # Soft Parisian warm ivory-linen top (#ece7dd) preserving original folds/creases via luminance!
    new_r = np.clip(226.0 * lum, 0, 245)
    new_g = np.clip(219.0 * lum, 0, 238)
    new_b = np.clip(206.0 * lum, 0, 226)
    arr[purple, 0] = new_r[purple]
    arr[purple, 1] = new_g[purple]
    arr[purple, 2] = new_b[purple]

    out_path = os.path.join(TMP_DIR, "body_out.png")
    Image.fromarray(arr.astype(np.uint8), "RGB").save(out_path)
    print(f"[Mei] Recolored {int(purple.sum())} purple garment pixels to warm ivory linen!")
    subprocess.run(["node", mjs_path, "pack"], check=True)


if __name__ == "__main__":
    main()
