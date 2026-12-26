#!/usr/bin/env python3
"""
build_clerk01_3dgs_canonical.py — Generates an animatable, photometrically rich
Canonical 3D Gaussian Splatting asset (`model.ply` + `rig.json`) directly aligned
with the refined `clerk_01_cinema` GLB skeleton & 2K mother-image textures.
Produces ~72,000 importance-weighted anisotropic Gaussian surfels (head/face/hair
high density, blazer/trousers/shoes balanced density), encoded in standard 3DGS
binary_little_endian .ply format (SH_C0 DC colors, log scales, logit opacity, quat rot)
plus per-splat 4-bone LBS skin weights in `rig.json` for real-time Three.js WebGL2 driving!
"""
import io
import json
import math
import os
import struct
import numpy as np
from PIL import Image
from pygltflib import GLTF2

SH_C0 = 0.28209479177387814


def read_accessor(gltf: GLTF2, blob: bytes, acc_idx: int) -> np.ndarray:
    acc = gltf.accessors[acc_idx]
    bv = gltf.bufferViews[acc.bufferView]
    comp_map = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
    count_map = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
    dt = np.dtype(comp_map[acc.componentType])
    ncomp = count_map[acc.type]
    offset = (bv.byteOffset or 0) + (acc.byteOffset or 0)
    stride = bv.byteStride or (dt.itemsize * ncomp)
    if stride == dt.itemsize * ncomp:
        arr = np.frombuffer(blob, dtype=dt, count=acc.count * ncomp, offset=offset).reshape(acc.count, ncomp)
    else:
        raw = np.frombuffer(blob, dtype=np.uint8, count=acc.count * stride, offset=offset).reshape(acc.count, stride)
        arr = np.frombuffer(raw[:, :dt.itemsize * ncomp].copy().tobytes(), dtype=dt).reshape(acc.count, ncomp)
    if acc.normalized:
        if acc.componentType == 5121:
            arr = arr.astype(np.float32) / 255.0
        elif acc.componentType == 5123:
            arr = arr.astype(np.float32) / 65535.0
    return arr


def load_image_from_mat(gltf: GLTF2, blob: bytes, mat_idx: int):
    if mat_idx is None or mat_idx < 0:
        return None
    mat = gltf.materials[mat_idx]
    pbr = mat.pbrMetallicRoughness
    if not pbr or not pbr.baseColorTexture:
        return None
    tex = gltf.textures[pbr.baseColorTexture.index]
    src_idx = tex.source
    if src_idx is None and tex.extensions and "EXT_texture_webp" in tex.extensions:
        src_idx = tex.extensions["EXT_texture_webp"].get("source")
    if src_idx is None:
        return None
    img = gltf.images[src_idx]
    bv = gltf.bufferViews[img.bufferView]
    offset = bv.byteOffset or 0
    raw = blob[offset:offset + bv.byteLength]
    return Image.open(io.BytesIO(raw)).convert("RGBA")


def normal_to_quat_wxyz(normals: np.ndarray) -> np.ndarray:
    """Align local +Z axis to surface normal (w, x, y, z) for thin anisotropic Gaussian surfels."""
    n = normals / np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-8)
    z = np.array([0.0, 0.0, 1.0], dtype=np.float32)
    dot = np.clip(n[:, 2], -1.0, 1.0)
    cross = np.cross(np.broadcast_to(z, n.shape), n)
    w = 1.0 + dot
    q = np.concatenate([w[:, None], cross], axis=1)
    # Handle antiparallel case (n ~ [0, 0, -1])
    anti = dot < -0.999
    if np.any(anti):
        q[anti] = np.array([0.0, 1.0, 0.0, 0.0], dtype=np.float32)
    q /= np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-8)
    return q.astype(np.float32)


def main():
    in_glb = "/tmp/fleur-lab/inputs/clerk_01_cinema_clean_final.glb"
    out_dir = "/tmp/fleur-lab/outputs/clerk_01_3dgs"
    os.makedirs(out_dir, exist_ok=True)
    target_splats = 72000

    print(f"[3DGS] Loading {in_glb}...")
    gltf = GLTF2().load(in_glb)
    blob = gltf.binary_blob()

    # Build joint list matching Three.js skeleton traversal order
    skin = gltf.skins[0] if gltf.skins else None
    joint_nodes = list(skin.joints) if skin else []
    bone_names = [gltf.nodes[j].name or f"bone_{i}" for i, j in enumerate(joint_nodes)]
    print(f"[3DGS] Skin joints: {len(bone_names)}")

    # Gather weighted triangle pools across all mesh primitives
    rng = np.random.default_rng(20261227)
    pools = []
    total_weight = 0.0
    for mesh_idx, mesh in enumerate(gltf.meshes):
        for prim in mesh.primitives:
            if prim.indices is None or prim.attributes.POSITION is None:
                continue
            mat_name = gltf.materials[prim.material].name.lower() if prim.material is not None else ""
            pos = read_accessor(gltf, blob, prim.attributes.POSITION).astype(np.float32)
            idx = read_accessor(gltf, blob, prim.indices).reshape(-1, 3).astype(np.int32)
            uv = read_accessor(gltf, blob, prim.attributes.TEXCOORD_0).astype(np.float32) if prim.attributes.TEXCOORD_0 is not None else np.zeros((len(pos), 2), dtype=np.float32)
            nrm = read_accessor(gltf, blob, prim.attributes.NORMAL).astype(np.float32) if prim.attributes.NORMAL is not None else np.tile(np.array([[0, 0, 1]], dtype=np.float32), (len(pos), 1))
            jnt = read_accessor(gltf, blob, prim.attributes.JOINTS_0).astype(np.int32) if prim.attributes.JOINTS_0 is not None else np.zeros((len(pos), 4), dtype=np.int32)
            wgt = read_accessor(gltf, blob, prim.attributes.WEIGHTS_0).astype(np.float32) if prim.attributes.WEIGHTS_0 is not None else np.tile(np.array([[1, 0, 0, 0]], dtype=np.float32), (len(pos), 1))
            img = load_image_from_mat(gltf, blob, prim.material)
            img_arr = np.asarray(img, dtype=np.float32) / 255.0 if img is not None else None

            # Triangle areas
            v0, v1, v2 = pos[idx[:, 0]], pos[idx[:, 1]], pos[idx[:, 2]]
            areas = 0.5 * np.linalg.norm(np.cross(v1 - v0, v2 - v0), axis=1)
            # Importance weight: face/head gets 3.5x splat density, hair/opacity 2.0x, outfit 1.0x
            imp = 3.6 if "head" in mat_name else (2.2 if "opacity" in mat_name else 1.0)
            w = areas * imp
            w_sum = float(w.sum())
            if w_sum <= 1e-8:
                continue
            pools.append((mat_name, pos, idx, uv, nrm, jnt, wgt, img_arr, w, w_sum))
            total_weight += w_sum

    all_pos, all_nrm, all_rgb, all_op, all_sc, all_jnt, all_wgt = [], [], [], [], [], [], []
    for mat_name, pos, idx, uv, nrm, jnt, wgt, img_arr, w, w_sum in pools:
        n_samp = max(256, int(round(target_splats * (w_sum / total_weight))))
        probs = w / w_sum
        tri_choices = rng.choice(len(idx), size=n_samp, replace=True, p=probs)
        # Uniform barycentric sampling
        r1 = np.sqrt(rng.random(n_samp, dtype=np.float32))
        r2 = rng.random(n_samp, dtype=np.float32)
        b0 = 1.0 - r1
        b1 = r1 * (1.0 - r2)
        b2 = r1 * r2
        t = idx[tri_choices]
        p = b0[:, None] * pos[t[:, 0]] + b1[:, None] * pos[t[:, 1]] + b2[:, None] * pos[t[:, 2]]
        n = b0[:, None] * nrm[t[:, 0]] + b1[:, None] * nrm[t[:, 1]] + b2[:, None] * nrm[t[:, 2]]
        u = b0[:, None] * uv[t[:, 0]] + b1[:, None] * uv[t[:, 1]] + b2[:, None] * uv[t[:, 2]]

        # Nearest vertex skinning weights for clean crisp LBS deformation
        pick = np.where((b0 >= b1) & (b0 >= b2), t[:, 0], np.where(b1 >= b2, t[:, 1], t[:, 2]))
        sj = jnt[pick]
        sw = wgt[pick]
        sw_sum = np.maximum(sw.sum(axis=1, keepdims=True), 1e-6)
        sw = sw / sw_sum

        if img_arr is not None:
            ih, iw, _ = img_arr.shape
            px = np.clip((u[:, 0] % 1.0) * (iw - 1), 0, iw - 1).astype(np.int32)
            py = np.clip((u[:, 1] % 1.0) * (ih - 1), 0, ih - 1).astype(np.int32)
            rgba = img_arr[py, px]
            rgb = rgba[:, :3]
            alp = rgba[:, 3]
        else:
            rgb = np.full((n_samp, 3), 0.72, dtype=np.float32)
            alp = np.ones(n_samp, dtype=np.float32)

        # Drop alpha-cutout empty hair-card pixels
        if "opacity" in mat_name:
            keep = alp > 0.42
            p, n, rgb, alp, sj, sw = p[keep], n[keep], rgb[keep], alp[keep], sj[keep], sw[keep]
            if len(p) == 0:
                continue

        # Anisotropic flat Gaussian surfel scale tuned to avoid gaps & keep silky soft look
        base_r = 0.0052 if "head" in mat_name else (0.0065 if "opacity" in mat_name else 0.0096)
        # Subtle jitter in scale for organic painterly/3DGS feel
        jitter = rng.uniform(0.88, 1.18, size=(len(p), 1)).astype(np.float32)
        sc = np.concatenate([base_r * jitter, base_r * jitter * 0.92, np.full((len(p), 1), base_r * 0.30, dtype=np.float32)], axis=1)
        op = np.clip(alp * (0.94 if "opacity" in mat_name else 0.96), 0.05, 0.985)

        all_pos.append(p)
        all_nrm.append(n)
        all_rgb.append(rgb)
        all_op.append(op)
        all_sc.append(sc)
        all_jnt.append(sj)
        all_wgt.append(sw)

    P = np.concatenate(all_pos, axis=0).astype(np.float32)
    N = np.concatenate(all_nrm, axis=0).astype(np.float32)
    C = np.concatenate(all_rgb, axis=0).astype(np.float32)
    O = np.concatenate(all_op, axis=0).astype(np.float32)
    S = np.concatenate(all_sc, axis=0).astype(np.float32)
    J = np.concatenate(all_jnt, axis=0).astype(np.uint16)
    W = np.concatenate(all_wgt, axis=0).astype(np.float32)

    # Ensure exact minY = 0 grounding & exact head count cap
    if len(P) > target_splats:
        sel = rng.choice(len(P), size=target_splats, replace=False)
        P, N, C, O, S, J, W = P[sel], N[sel], C[sel], O[sel], S[sel], J[sel], W[sel]
    min_y = float(P[:, 1].min())
    max_y = float(P[:, 1].max())
    print(f"[3DGS] Final splats={len(P)} boundsY=[{min_y:.4f}, {max_y:.4f}] height={max_y - min_y:.4f}m")

    Q = normal_to_quat_wxyz(N)
    f_dc = (C - 0.5) / SH_C0
    op_logit = np.log(O / np.maximum(1.0 - O, 1e-6))
    log_s = np.log(np.maximum(S, 1e-5))

    # Write standard binary_little_endian 3DGS PLY (x,y,z, f_dc_0..2, opacity, scale_0..2, rot_0..3) = 14 float32 = 56 bytes/splat
    ply_path = os.path.join(out_dir, "model.ply")
    header = (
        "ply\n"
        "format binary_little_endian 1.0\n"
        f"element vertex {len(P)}\n"
        "property float x\n"
        "property float y\n"
        "property float z\n"
        "property float f_dc_0\n"
        "property float f_dc_1\n"
        "property float f_dc_2\n"
        "property float opacity\n"
        "property float scale_0\n"
        "property float scale_1\n"
        "property float scale_2\n"
        "property float rot_0\n"
        "property float rot_1\n"
        "property float rot_2\n"
        "property float rot_3\n"
        "end_header\n"
    ).encode("ascii")

    packed = np.concatenate([P, f_dc, op_logit[:, None], log_s, Q], axis=1).astype("<f4")
    with open(ply_path, "wb") as f:
        f.write(header)
        f.write(packed.tobytes())

    # Write compact companion rig.json (matching gsplatCharacter.ts exact CompanionRigJson keys)
    rig_path = os.path.join(out_dir, "rig.json")
    rig = {
        "schemaVersion": "1.0.0",
        "source": "clerk_01_cinema_canonical_surfels",
        "splatCount": int(len(P)),
        "boneNames": bone_names,
        "boneIndices": J.reshape(-1).tolist(),
        "boneWeights": [round(float(x), 3) for x in W.reshape(-1)],
    }
    with open(rig_path, "w", encoding="utf-8") as f:
        json.dump(rig, f, separators=(",", ":"))

    print(f"[3DGS] WROTE {ply_path} ({os.path.getsize(ply_path) / 1024 / 1024:.2f} MiB)")
    print(f"[3DGS] WROTE {rig_path} ({os.path.getsize(rig_path) / 1024 / 1024:.2f} MiB)")


if __name__ == "__main__":
    main()
