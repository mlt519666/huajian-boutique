"""
Stage 2.5 Asset Processor (06 · Face Modeling Smoothness & Mocap TA)
Pure Python 3.10 + numpy (zero global installs, idempotent, preserves glTF 2.0 alignment).

Outputs:
  1. assets-bench/animations/*.glb       - All 6 animations converted to true In-Place (Hips X/Z = 0, Y bob preserved)
  2. assets-bench/characters/hero_legacy_smoothed.glb
     - Source: assets-harvested/characters/cust_female_lod0.glb
     - Cross-UV-seam soft normal weld + area*angle weighted smooth normals on Wolf3D_Head (nrmDisc>30 -> 0)
     - Wolf3D_Eye dead-eye fix: roughnessFactor=0.06, detach MR texture if any, add KHR_materials_clearcoat & ior
     - Remove Wolf3D_Glasses node reference from scene graph (aligns with glass-free portrait)
     - Prune non-core morph targets identically across all head meshes (keeps core ARKit blink/gaze/smile/brow/jaw)
  3. assets-bench/characters/cust_man_base_smoothed.glb
     - Source: assets-harvested/characters/cust_man_base_lod1.glb
     - Boundary-locked Taubin (lambda=0.45, mu=-0.48, N=5) + area*angle weighted smooth normals
"""
import copy
import glob
import json
import math
import os
import struct
from collections import defaultdict
import numpy as np

ROOT = r"E:\huajian-boutique"
ANIM_SRC = os.path.join(ROOT, "assets-harvested", "animations")
ANIM_DST = os.path.join(ROOT, "assets-bench", "animations")
CHAR_SRC = os.path.join(ROOT, "assets-harvested", "characters")
CHAR_DST = os.path.join(ROOT, "assets-bench", "characters")

CORE_ARKIT_KEEP = {
    "eyeBlinkLeft", "eyeBlinkRight", "eyesClosed", "eyesLookUp", "eyesLookDown",
    "eyeLookDownLeft", "eyeLookDownRight", "eyeLookUpLeft", "eyeLookUpRight",
    "eyeLookInLeft", "eyeLookInRight", "eyeLookOutLeft", "eyeLookOutRight",
    "eyeSquintLeft", "eyeSquintRight", "eyeWideLeft", "eyeWideRight",
    "browDownLeft", "browDownRight", "browInnerUp", "browOuterUpLeft", "browOuterUpRight",
    "cheekSquintLeft", "cheekSquintRight", "cheekPuff",
    "jawOpen", "jawForward", "jawLeft", "jawRight",
    "mouthOpen", "mouthClose", "mouthSmile", "mouthSmileLeft", "mouthSmileRight",
    "mouthFrownLeft", "mouthFrownRight", "mouthPucker", "mouthFunnel",
}

CTYPE_INFO = {
    5120: ("b", 1), 5121: ("B", 1),
    5122: ("h", 2), 5123: ("H", 2),
    5125: ("I", 4), 5126: ("f", 4),
}
NCOMP_INFO = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT2": 4, "MAT3": 9, "MAT4": 16}


def load_glb(path):
    with open(path, "rb") as f:
        raw = f.read()
    magic, ver, _ = struct.unpack_from("<III", raw, 0)
    assert magic == 0x46546C67 and ver == 2, f"Invalid GLB v2: {path}"
    off = 12
    gltf, bd = None, bytearray()
    while off + 8 <= len(raw):
        cl, ct = struct.unpack_from("<II", raw, off)
        chunk = raw[off + 8 : off + 8 + cl]
        if ct == 0x4E4F534A:
            gltf = json.loads(chunk.decode("utf-8"))
        elif ct == 0x004E4942:
            bd = bytearray(chunk)
        off += 8 + cl
    assert gltf is not None
    return gltf, bd


def save_glb(path, gltf, bd):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    while len(bd) % 4 != 0:
        bd.append(0)
    gltf["buffers"][0]["byteLength"] = len(bd)
    jb = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(jb) % 4 != 0:
        jb += b" "
    total = 12 + 8 + len(jb) + 8 + len(bd)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(jb), 0x4E4F534A))
        f.write(jb)
        f.write(struct.pack("<II", len(bd), 0x004E4942))
        f.write(bd)


def read_accessor(gltf, bd, idx):
    acc = gltf["accessors"][idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    dt, sz = CTYPE_INFO[acc["componentType"]]
    nc = NCOMP_INFO[acc["type"]]
    cnt = acc["count"]
    stride = bv.get("byteStride", sz * nc)
    base = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    fmt = "<" + dt * nc
    out = np.zeros((cnt, nc), dtype=np.float32 if acc["componentType"] == 5126 else np.int64)
    for i in range(cnt):
        out[i] = struct.unpack_from(fmt, bd, base + i * stride)
    return out


def write_accessor(gltf, bd, idx, arr):
    acc = gltf["accessors"][idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    dt, sz = CTYPE_INFO[acc["componentType"]]
    nc = NCOMP_INFO[acc["type"]]
    cnt = acc["count"]
    assert arr.shape == (cnt, nc), f"Shape mismatch {arr.shape} vs {(cnt, nc)}"
    stride = bv.get("byteStride", sz * nc)
    base = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    fmt = "<" + dt * nc
    for i in range(cnt):
        struct.pack_into(fmt, bd, base + i * stride, *arr[i].tolist())
    acc["min"] = [float(x) for x in arr.min(axis=0)]
    acc["max"] = [float(x) for x in arr.max(axis=0)]


def measure_normals_and_faceting(pos, nrm, tris):
    q = np.round(pos * 10000).astype(np.int64)
    uniq, inv, counts = np.unique(q, axis=0, return_inverse=True, return_counts=True)
    buckets = defaultdict(list)
    for vi, u in enumerate(inv):
        if counts[u] > 1:
            buckets[int(u)].append(nrm[vi])
    d30 = d60 = 0
    for ns in buckets.values():
        if len(ns) < 2:
            continue
        n0 = ns[0] / (np.linalg.norm(ns[0]) + 1e-8)
        ma = max(
            math.degrees(math.acos(max(-1.0, min(1.0, float(np.dot(n0, nk / (np.linalg.norm(nk) + 1e-8)))))))
            for nk in ns[1:]
        )
        if ma > 30:
            d30 += 1
        if ma > 60:
            d60 += 1
    v0, v1, v2 = pos[tris[:, 0]], pos[tris[:, 1]], pos[tris[:, 2]]
    fnrm = np.cross(v1 - v0, v2 - v0)
    fnrm /= (np.linalg.norm(fnrm, axis=1, keepdims=True) + 1e-9)
    vn_avg = (nrm[tris[:, 0]] + nrm[tris[:, 1]] + nrm[tris[:, 2]]) / 3.0
    vn_avg /= (np.linalg.norm(vn_avg, axis=1, keepdims=True) + 1e-9)
    fang = np.degrees(np.arccos(np.clip(np.sum(fnrm * vn_avg, axis=1), -1.0, 1.0)))
    return {
        "seamCount": int((counts > 1).sum()),
        "nrmDisc30": d30,
        "nrmDisc60": d60,
        "facetP50": round(float(np.median(fang)), 2),
        "facetP95": round(float(np.percentile(fang, 95)), 2),
    }


def compute_welded_weighted_normals(pos, tris, quant=10000):
    """Cross-UV-seam welded area*angle weighted smooth normals."""
    q = np.round(pos * quant).astype(np.int64)
    _, inv = np.unique(q, axis=0, return_inverse=True)
    n_uniq = int(inv.max()) + 1
    accum = np.zeros((n_uniq, 3), dtype=np.float64)

    for tri in tris:
        i0, i1, i2 = int(tri[0]), int(tri[1]), int(tri[2])
        p0, p1, p2 = pos[i0].astype(np.float64), pos[i1].astype(np.float64), pos[i2].astype(np.float64)
        e01, e02, e12 = p1 - p0, p2 - p0, p2 - p1
        cross = np.cross(e01, e02)
        area2 = np.linalg.norm(cross)
        if area2 < 1e-14:
            continue
        fn = cross / area2  # unit normal
        # Corner angles (weight = area * corner_angle)
        l01 = np.linalg.norm(e01) + 1e-12
        l02 = np.linalg.norm(e02) + 1e-12
        l12 = np.linalg.norm(e12) + 1e-12
        a0 = math.acos(max(-1.0, min(1.0, float(np.dot(e01, e02) / (l01 * l02)))))
        a1 = math.acos(max(-1.0, min(1.0, float(np.dot(-e01, e12) / (l01 * l12)))))
        a2 = max(0.0, math.pi - a0 - a1)
        area = 0.5 * area2
        accum[inv[i0]] += fn * (area * a0)
        accum[inv[i1]] += fn * (area * a1)
        accum[inv[i2]] += fn * (area * a2)

    norms = np.linalg.norm(accum, axis=1, keepdims=True)
    valid = norms[:, 0] > 1e-14
    accum[valid] /= norms[valid]
    accum[~valid] = np.array([0.0, 1.0, 0.0])
    return accum[inv].astype(np.float32)


def taubin_smooth_welded(pos, tris, lam=0.45, mu=-0.48, iters=5, quant=10000):
    """Boundary-locked & non-shrinking Taubin smoothing on welded vertex positions."""
    q = np.round(pos * quant).astype(np.int64)
    uniq_pos, inv = np.unique(q, axis=0, return_inverse=True)
    n_u = len(uniq_pos)
    cur = np.zeros((n_u, 3), dtype=np.float64)
    cnt = np.zeros(n_u, dtype=np.float64)
    for vi, u in enumerate(inv):
        cur[u] += pos[vi]
        cnt[u] += 1.0
    cur /= cnt[:, None]

    # Build adjacency and detect open boundary edges (lock them!)
    edge_cnt = defaultdict(int)
    adj = [set() for _ in range(n_u)]
    wt = inv[tris]
    for a, b, c in wt:
        ia, ib, ic = int(a), int(b), int(c)
        for u, v in ((ia, ib), (ib, ic), (ic, ia)):
            if u == v:
                continue
            adj[u].add(v)
            adj[v].add(u)
            edge_cnt[(min(u, v), max(u, v))] += 1

    locked = np.zeros(n_u, dtype=bool)
    for (u, v), ec in edge_cnt.items():
        if ec == 1:
            locked[u] = True
            locked[v] = True
    # Also lock isolated/seam-split verts to preserve UV continuity
    counts_orig = np.bincount(inv, minlength=n_u)
    locked |= (counts_orig > 1)

    def step(pts, factor):
        nxt = pts.copy()
        for i in range(n_u):
            if locked[i] or not adj[i]:
                continue
            nbrs = list(adj[i])
            avg = pts[nbrs].mean(axis=0)
            nxt[i] = pts[i] + factor * (avg - pts[i])
        return nxt

    for _ in range(iters):
        cur = step(cur, lam)
        cur = step(cur, mu)
    return cur[inv].astype(np.float32), int(locked.sum()), n_u


def process_animations():
    os.makedirs(ANIM_DST, exist_ok=True)
    results = []
    for src in sorted(glob.glob(os.path.join(ANIM_SRC, "*.glb"))):
        fn = os.path.basename(src)
        dst = os.path.join(ANIM_DST, fn)
        gltf, bd = load_glb(src)
        nodes = gltf.get("nodes", [])
        before = {}
        after = {}
        for anim in gltf.get("animations", []):
            for ch in anim.get("channels", []):
                nm = nodes[ch["target"]["node"]].get("name", "")
                if nm.lower() in ("hips", "pelvis") and ch["target"]["path"] == "translation":
                    s = anim["samplers"][ch["sampler"]]
                    arr = read_accessor(gltf, bd, s["output"])
                    before = {
                        "dx": round(float(arr[:, 0].max() - arr[:, 0].min()), 4),
                        "dy": round(float(arr[:, 1].max() - arr[:, 1].min()), 4),
                        "dz": round(float(arr[:, 2].max() - arr[:, 2].min()), 4),
                        "yLoopErr": round(float(abs(arr[-1, 1] - arr[0, 1])), 4),
                    }
                    arr[:, 0] = 0.0
                    arr[:, 2] = 0.0
                    write_accessor(gltf, bd, s["output"], arr)
                    after = {
                        "dx": round(float(arr[:, 0].max() - arr[:, 0].min()), 4),
                        "dy": round(float(arr[:, 1].max() - arr[:, 1].min()), 4),
                        "dz": round(float(arr[:, 2].max() - arr[:, 2].min()), 4),
                        "yLoopErr": round(float(abs(arr[-1, 1] - arr[0, 1])), 4),
                    }
        save_glb(dst, gltf, bd)
        results.append({"file": fn, "before": before, "after": after, "bytes": os.path.getsize(dst)})
    return results


def prune_unused_buffer_views_and_compact(gltf, bd):
    """Rebuild bufferViews/BIN strictly for referenced accessors and images (clean glTF compaction)."""
    used_accs = set()
    for m in gltf.get("meshes", []):
        for pr in m.get("primitives", []):
            if "indices" in pr:
                used_accs.add(pr["indices"])
            for ai in pr.get("attributes", {}).values():
                used_accs.add(ai)
            for t in pr.get("targets", []):
                for ai in t.values():
                    used_accs.add(ai)
    for sk in gltf.get("skins", []):
        if "inverseBindMatrices" in sk:
            used_accs.add(sk["inverseBindMatrices"])
    for an in gltf.get("animations", []):
        for s in an.get("samplers", []):
            used_accs.add(s["input"])
            used_accs.add(s["output"])

    used_bvs = set()
    for ai in used_accs:
        acc = gltf["accessors"][ai]
        if "bufferView" in acc:
            used_bvs.add(acc["bufferView"])
    for im in gltf.get("images", []):
        if "bufferView" in im:
            used_bvs.add(im["bufferView"])

    new_bd = bytearray()
    bv_remap = {}
    new_bvs = []
    for old_i, bv in enumerate(gltf.get("bufferViews", [])):
        if old_i not in used_bvs:
            continue
        while len(new_bd) % 4 != 0:
            new_bd.append(0)
        bo = bv.get("byteOffset", 0)
        bl = bv["byteLength"]
        nbv = copy.deepcopy(bv)
        nbv["byteOffset"] = len(new_bd)
        new_bd.extend(bd[bo : bo + bl])
        bv_remap[old_i] = len(new_bvs)
        new_bvs.append(nbv)

    for ai in used_accs:
        acc = gltf["accessors"][ai]
        if "bufferView" in acc:
            acc["bufferView"] = bv_remap[acc["bufferView"]]
    for im in gltf.get("images", []):
        if "bufferView" in im:
            im["bufferView"] = bv_remap[im["bufferView"]]

    # Rebuild accessors strictly from referenced indices (eliminates orphan out-of-bounds accessors!)
    new_accs = []
    acc_remap = {}
    for old_ai in sorted(used_accs):
        acc_remap[old_ai] = len(new_accs)
        new_accs.append(gltf["accessors"][old_ai])
    gltf["accessors"] = new_accs

    for m in gltf.get("meshes", []):
        for pr in m.get("primitives", []):
            if "indices" in pr:
                pr["indices"] = acc_remap[pr["indices"]]
            for k in list(pr.get("attributes", {}).keys()):
                pr["attributes"][k] = acc_remap[pr["attributes"][k]]
            for t in pr.get("targets", []):
                for k in list(t.keys()):
                    t[k] = acc_remap[t[k]]
    for sk in gltf.get("skins", []):
        if "inverseBindMatrices" in sk:
            sk["inverseBindMatrices"] = acc_remap[sk["inverseBindMatrices"]]
    for an in gltf.get("animations", []):
        for s in an.get("samplers", []):
            s["input"] = acc_remap[s["input"]]
            s["output"] = acc_remap[s["output"]]

    gltf["bufferViews"] = new_bvs

    # Strict full-table accessor bounds assertion (bad_accessors == 0)
    for ai, acc in enumerate(gltf["accessors"]):
        if "bufferView" not in acc:
            continue
        bv = gltf["bufferViews"][acc["bufferView"]]
        _, sz = CTYPE_INFO[acc["componentType"]]
        nc = NCOMP_INFO[acc["type"]]
        stride = bv.get("byteStride", sz * nc)
        need = acc.get("byteOffset", 0) + (max(0, acc["count"] - 1) * stride + sz * nc if acc["count"] > 0 else 0)
        assert need <= bv["byteLength"], f"Accessor {ai} OOB: need {need} > bv {acc['bufferView']} len {bv['byteLength']}"
    return new_bd


def process_hero_legacy():
    src = os.path.join(CHAR_SRC, "cust_female_lod0.glb")
    dst = os.path.join(CHAR_DST, "hero_legacy_smoothed.glb")
    gltf, bd = load_glb(src)
    orig_bytes = os.path.getsize(src)
    report = {"file": os.path.basename(dst), "origKB": round(orig_bytes / 1024, 1)}

    # 1) Cross-UV-seam weld & area*angle weighted smooth normals on Wolf3D_Head (+ check Body)
    for m in gltf["meshes"]:
        if m.get("name") in ("Wolf3D_Head", "Wolf3D_Body"):
            pr = m["primitives"][0]
            pos = read_accessor(gltf, bd, pr["attributes"]["POSITION"])
            nrm = read_accessor(gltf, bd, pr["attributes"]["NORMAL"])
            tris = read_accessor(gltf, bd, pr["indices"]).ravel().reshape(-1, 3)
            before = measure_normals_and_faceting(pos, nrm, tris)
            new_nrm = compute_welded_weighted_normals(pos, tris)
            write_accessor(gltf, bd, pr["attributes"]["NORMAL"], new_nrm)
            after = measure_normals_and_faceting(pos, new_nrm, tris)
            report[m["name"]] = {"before": before, "after": after}

    # 2) Fix Wolf3D_Eye dead eyes (roughness 1.0 -> 0.06, detach MR tex, add clearcoat & ior)
    exts = set(gltf.get("extensionsUsed", []))
    for mat in gltf.get("materials", []):
        if mat.get("name") == "Wolf3D_Eye":
            pbr = mat.setdefault("pbrMetallicRoughness", {})
            report["eyeBefore"] = {
                "roughness": pbr.get("roughnessFactor"),
                "hasMR": "metallicRoughnessTexture" in pbr,
            }
            pbr["roughnessFactor"] = 0.06
            pbr["metallicFactor"] = 0.0
            pbr.pop("metallicRoughnessTexture", None)
            mat.setdefault("extensions", {})
            mat["extensions"]["KHR_materials_clearcoat"] = {
                "clearcoatFactor": 1.0,
                "clearcoatRoughnessFactor": 0.04,
            }
            mat["extensions"]["KHR_materials_ior"] = {"ior": 1.38}
            exts.update(["KHR_materials_clearcoat", "KHR_materials_ior"])
            report["eyeAfter"] = {
                "roughness": pbr["roughnessFactor"],
                "clearcoat": 1.0,
                "ior": 1.38,
            }
    if exts:
        gltf["extensionsUsed"] = sorted(exts)

    # 3) Remove Wolf3D_Glasses node reference cleanly from scene & parent children
    glass_nodes = {i for i, n in enumerate(gltf["nodes"]) if "glasses" in n.get("name", "").lower()}
    removed_refs = 0
    for sc in gltf.get("scenes", []):
        if "nodes" in sc:
            old_len = len(sc["nodes"])
            sc["nodes"] = [ni for ni in sc["nodes"] if ni not in glass_nodes]
            removed_refs += old_len - len(sc["nodes"])
    for n in gltf["nodes"]:
        if "children" in n:
            old_len = len(n["children"])
            n["children"] = [ci for ci in n["children"] if ci not in glass_nodes]
            removed_refs += old_len - len(n["children"])
    for gi in glass_nodes:
        gltf["nodes"][gi].pop("mesh", None)
        gltf["nodes"][gi]["scale"] = [0.0, 0.0, 0.0]
    report["glassesRemovedRefs"] = removed_refs

    # 4) Prune non-core morph targets identically across all 4 head meshes
    head_mesh = next(m for m in gltf["meshes"] if m.get("name") == "Wolf3D_Head")
    all_tnames = head_mesh.get("extras", {}).get("targetNames", [])
    keep_idx = [i for i, nm in enumerate(all_tnames) if nm in CORE_ARKIT_KEEP]
    kept_names = [all_tnames[i] for i in keep_idx]
    report["morphBefore"] = len(all_tnames)
    report["morphAfter"] = len(kept_names)
    for m in gltf["meshes"]:
        if m.get("extras", {}).get("targetNames") and len(m["extras"]["targetNames"]) == len(all_tnames):
            m["extras"]["targetNames"] = list(kept_names)
            if "weights" in m and len(m["weights"]) == len(all_tnames):
                m["weights"] = [m["weights"][i] for i in keep_idx]
            for pr in m["primitives"]:
                if "targets" in pr and len(pr["targets"]) == len(all_tnames):
                    new_tgts = []
                    for i in keep_idx:
                        # Strip MORPH_NORMAL/MORPH_TANGENT if any ever existed
                        t = {k: v for k, v in pr["targets"][i].items() if k == "POSITION"}
                        new_tgts.append(t)
                    pr["targets"] = new_tgts

    # 5) Compact binary chunk to actually drop pruned morph bytes!
    new_bd = prune_unused_buffer_views_and_compact(gltf, bd)
    save_glb(dst, gltf, new_bd)
    report["newKB"] = round(os.path.getsize(dst) / 1024, 1)
    return report


def process_cust_man_smoothed():
    src = os.path.join(CHAR_SRC, "cust_man_base_lod1.glb")
    dst = os.path.join(CHAR_DST, "cust_man_base_smoothed.glb")
    gltf, bd = load_glb(src)
    report = {"file": os.path.basename(dst), "origKB": round(os.path.getsize(src) / 1024, 1)}
    for m in gltf["meshes"]:
        if "body" in m.get("name", "").lower():
            pr = m["primitives"][0]
            pos = read_accessor(gltf, bd, pr["attributes"]["POSITION"])
            nrm = read_accessor(gltf, bd, pr["attributes"]["NORMAL"])
            tris = read_accessor(gltf, bd, pr["indices"]).ravel().reshape(-1, 3)
            before = measure_normals_and_faceting(pos, nrm, tris)
            new_pos, n_locked, n_u = taubin_smooth_welded(pos, tris, lam=0.45, mu=-0.48, iters=5)
            new_nrm = compute_welded_weighted_normals(new_pos, tris)
            write_accessor(gltf, bd, pr["attributes"]["POSITION"], new_pos)
            write_accessor(gltf, bd, pr["attributes"]["NORMAL"], new_nrm)
            after = measure_normals_and_faceting(new_pos, new_nrm, tris)
            report[m["name"]] = {"lockedVerts": f"{n_locked}/{n_u}", "before": before, "after": after}
    save_glb(dst, gltf, bd)
    report["newKB"] = round(os.path.getsize(dst) / 1024, 1)
    return report


def main():
    only_hero = "--only-hero" in sys.argv
    if not only_hero:
        print("=== ANIMATION IN-PLACE CONVERSION ===")
        for r in process_animations():
            print(f"  {r['file']} ({r['bytes']/1024:.1f}KB): {r['before']} -> {r['after']}")
    print("\n=== HERO LEGACY SMOOTHED ===")
    print(json.dumps(process_hero_legacy(), indent=2))
    if not only_hero:
        print("\n=== CUST MAN LOD1 TAUBIN SMOOTHED ===")
        print(json.dumps(process_cust_man_smoothed(), indent=2))


if __name__ == "__main__":
    import sys
    main()
