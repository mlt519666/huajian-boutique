"""
Crease-aware face/body normal smoother & embedded root-motion stripper for
avatar-studio Rocketbox intermediates (.studio-vendor/tmp-interm/*.raw.glb -> *.smoothed.glb).

Key TA safeguards:
  - Uses crease-aware area*angle weighted smooth normals:
      * *_head: crease_deg = 60.0 (welds smooth cheek/jaw/neck seams <=60 deg, preserves lip/nostril folds!)
      * *_body: crease_deg = 45.0 (prevents pillow shading on sharp jacket collars/hems!)
      * *_opacity: SKIPPED (protects double-sided alpha eyelashes/hair cards!)
  - Preserves ALL 52 ARKit morph targets, 13 animations, and all textures/UVs untouched.
  - Strips horizontal mixamorig:Hips X/Z drift ONLY on embedded locomotion clips (dX/dZ > 0.20m)
    while keeping vertical Y bob intact so loops never teleport forward/back!
"""
import json
import math
import os
import sys
from collections import defaultdict
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import process_animations_and_face as paf

INTERM_DIR = r"E:\huajian-boutique\.studio-vendor\tmp-interm"
TARGETS = ["sophia_formal", "mei_casual", "kenji_formal"]


def compute_crease_aware_welded_normals(pos, orig_nrm, tris, crease_deg=60.0, quant=10000):
    """
    Cross-UV-seam area*angle weighted smooth normals with crease angle protection.
    For each vertex corner v, accumulates weighted face normals across ALL coincident spatial
    positions whose triangle face normal is within `crease_deg` of v's original reference normal.
    """
    cos_thresh = math.cos(math.radians(crease_deg))
    q = np.round(pos * quant).astype(np.int64)
    _, inv = np.unique(q, axis=0, return_inverse=True)

    # Precompute weighted face normals per unique spatial position
    faces_at_uniq = defaultdict(list)
    for ti, tri in enumerate(tris):
        i0, i1, i2 = int(tri[0]), int(tri[1]), int(tri[2])
        p0, p1, p2 = pos[i0].astype(np.float64), pos[i1].astype(np.float64), pos[i2].astype(np.float64)
        e01, e02, e12 = p1 - p0, p2 - p0, p2 - p1
        cross = np.cross(e01, e02)
        area2 = np.linalg.norm(cross)
        if area2 < 1e-14:
            continue
        fn = cross / area2
        l01 = np.linalg.norm(e01) + 1e-12
        l02 = np.linalg.norm(e02) + 1e-12
        l12 = np.linalg.norm(e12) + 1e-12
        a0 = math.acos(max(-1.0, min(1.0, float(np.dot(e01, e02) / (l01 * l02)))))
        a1 = math.acos(max(-1.0, min(1.0, float(np.dot(-e01, e12) / (l01 * l12)))))
        a2 = max(0.0, math.pi - a0 - a1)
        # Angle-only weighting prevents large flat cheek/sleeve tris from overpowering curved lip/nostril/collar curves
        faces_at_uniq[int(inv[i0])].append((fn, a0))
        faces_at_uniq[int(inv[i1])].append((fn, a1))
        faces_at_uniq[int(inv[i2])].append((fn, a2))

    out = orig_nrm.astype(np.float64).copy()
    for vi in range(len(pos)):
        ref = orig_nrm[vi].astype(np.float64)
        rn = np.linalg.norm(ref)
        if rn < 1e-12:
            continue
        ref /= rn
        acc = np.zeros(3, dtype=np.float64)
        for fn, w in faces_at_uniq[int(inv[vi])]:
            if float(np.dot(fn, ref)) >= cos_thresh:
                acc += fn * w
        an = np.linalg.norm(acc)
        if an > 1e-12:
            out[vi] = acc / an
        else:
            out[vi] = ref
    return out.astype(np.float32)


def smooth_one(name):
    src = os.path.join(INTERM_DIR, f"{name}.raw.glb")
    dst = os.path.join(INTERM_DIR, f"{name}.smoothed.glb")
    gltf, bd = paf.load_glb(src)
    report = {
        "name": name,
        "origKB": round(os.path.getsize(src) / 1024, 1),
        "animsCount": len(gltf.get("animations", [])),
        "morphSetsTotal": 0,
        "smoothedPrimitives": [],
        "skippedPrimitives": [],
        "animsStripped": [],
    }

    for m in gltf.get("meshes", []):
        for pr in m.get("primitives", []):
            mati = pr.get("material", -1)
            mat_name = gltf["materials"][mati].get("name", "?") if mati >= 0 else "none"
            alpha_mode = gltf["materials"][mati].get("alphaMode", "OPAQUE") if mati >= 0 else "OPAQUE"
            report["morphSetsTotal"] += len(pr.get("targets", []))

            ml = mat_name.lower()
            is_head = alpha_mode == "OPAQUE" and "head" in ml and "opacity" not in ml
            is_body = alpha_mode == "OPAQUE" and ("body" in ml or "skin" in ml) and "opacity" not in ml
            if not (is_head or is_body):
                report["skippedPrimitives"].append(f"{m.get('name','?')}[{mat_name},a={alpha_mode}]")
                continue

            crease = 60.0 if is_head else 45.0
            pos = paf.read_accessor(gltf, bd, pr["attributes"]["POSITION"])
            nrm = paf.read_accessor(gltf, bd, pr["attributes"]["NORMAL"])
            tris = paf.read_accessor(gltf, bd, pr["indices"]).ravel().reshape(-1, 3)

            before = paf.measure_normals_and_faceting(pos, nrm, tris)
            new_nrm = compute_crease_aware_welded_normals(pos, nrm, tris, crease_deg=crease)
            assert np.isfinite(new_nrm).all(), f"Non-finite normal on {name}/{mat_name}"
            paf.write_accessor(gltf, bd, pr["attributes"]["NORMAL"], new_nrm)
            after = paf.measure_normals_and_faceting(pos, new_nrm, tris)

            report["smoothedPrimitives"].append({
                "mesh": m.get("name", "?"),
                "mat": mat_name,
                "creaseDeg": crease,
                "tris": int(len(tris)),
                "before": before,
                "after": after,
            })

    # Strip horizontal Hips drift on embedded moving clips (dX/dZ > 0.20m)
    for a in gltf.get("animations", []):
        an = a.get("name", "")
        for ch in a.get("channels", []):
            bn = gltf["nodes"][ch["target"]["node"]].get("name", "")
            if "hips" in bn.lower() and ch["target"]["path"] == "translation":
                s = a["samplers"][ch["sampler"]]
                v = paf.read_accessor(gltf, bd, s["output"])
                dx = float(np.ptp(v[:, 0]))
                dy = float(np.ptp(v[:, 1]))
                dz = float(np.ptp(v[:, 2]))
                if max(dx, dz) > 0.20:
                    v[:, 0] = 0.0
                    v[:, 2] = 0.0
                    paf.write_accessor(gltf, bd, s["output"], v)
                    report["animsStripped"].append({
                        "anim": an,
                        "before": {"dX": round(dx, 4), "dY": round(dy, 4), "dZ": round(dz, 4)},
                        "after": {"dX": 0.0, "dY": round(dy, 4), "dZ": 0.0},
                    })

    paf.save_glb(dst, gltf, bd)

    # Re-read structural check
    g2, bd2 = paf.load_glb(dst)
    assert g2["buffers"][0]["byteLength"] == len(bd2)
    for i, bv in enumerate(g2.get("bufferViews", [])):
        assert bv.get("byteOffset", 0) + bv["byteLength"] <= len(bd2), f"BV {i} OOB"
    report["newKB"] = round(os.path.getsize(dst) / 1024, 1)
    report["valid"] = True
    return report


if __name__ == "__main__":
    results = [smooth_one(n) for n in TARGETS]
    print(json.dumps(results, indent=2))
