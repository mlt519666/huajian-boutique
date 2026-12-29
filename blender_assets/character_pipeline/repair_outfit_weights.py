"""Run from project root after exporting these four fixed A-pose assets.
Only packed skin attributes are replaced. Requires NumPy.
"""

import json
import struct
from pathlib import Path
import numpy as np


def load(f):
    data = bytearray(Path(f).read_bytes())
    n = struct.unpack_from("<I", data, 12)[0]
    g = json.loads(data[20 : 20 + n])
    p = g["meshes"][0]["primitives"][0]

    def acc(i):
        a = g["accessors"][i]
        v = g["bufferViews"][a["bufferView"]]
        if "byteStride" in v or "sparse" in a:
            raise ValueError("Expected tightly packed GLB")
        return np.frombuffer(
            data,
            dtype={5121: "u1", 5123: "<u2", 5126: "<f4"}[a["componentType"]],
            offset=28 + n + v.get("byteOffset", 0) + a.get("byteOffset", 0),
            count=a["count"] * {"VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]],
        ).reshape(a["count"], -1)

    pos, j, w = [acc(p["attributes"][k]) for k in ["POSITION", "JOINTS_0", "WEIGHTS_0"]]
    skin = g["skins"][0]
    names = [g["nodes"][i]["name"] for i in skin["joints"]]
    ib = acc(skin["inverseBindMatrices"]).reshape(-1, 4, 4)
    h = np.ptp(pos[:, 1])
    off = [0, pos[:, 1].min(), 0]
    return data, (pos - off) / h, j, w, names, (np.linalg.inv(ib)[:, 3, :3] - off) / h


def smooth(x, lo, hi):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def repair(f):
    data, v, j, w, n, b = load(f)
    if np.ptp(v[:, 0]) < 0.5 or n[:4] != ["Hips", "Spine", "Spine1", "Spine2"]:
        raise ValueError("Expected full A-pose and 22-bone export")
    child = "kid_" in f
    dress = "boy" not in f
    x, y, z = v.T
    u = abs(x)
    W = np.zeros((len(v), len(n)))

    def put(name, value):
        W[:, n.index(name)] = value

    def joint(name):
        return b[n.index(name)]

    sy = joint("LeftArm")[1]
    hip = joint("Hips")[1]
    knee = joint("LeftLeg")[1]
    neck = joint("Neck")[1]
    # Separate sleeves from the torso along the armpit, taper towards the shoulder.
    pit = 0.59 if child else 0.69
    center = 0.121 if child else 0.098
    boundary = center + np.clip(pit - y, 0, 0.20) * (0.55 if child else 0.40)
    band = 0.009 + 0.031 * smooth(y, pit - 0.016, sy)
    arm = smooth(u, boundary - band, boundary + band) * smooth(
        y, sy + 0.057, sy + 0.008
    )
    head = smooth(y, neck - 0.006, neck + 0.028)
    arm *= 1 - head
    leg = smooth(y, hip + 0.018, hip - 0.085) * (1 - arm)
    body = 1 - arm - leg - head
    put("Head", head)
    prev = body
    for name, nextname in [
        ("Hips", "Spine"),
        ("Spine", "Spine1"),
        ("Spine1", "Spine2"),
        ("Spine2", "Neck"),
    ]:
        h = joint(nextname)[1]
        follow = body * smooth(y, h - 0.064, h + 0.025)
        put(name, prev - follow)
        prev = follow
    put("Neck", prev)
    # Blend across the fabric panel at the centre, keep separate legs below hem.
    width = 0.006 + (0.09 if dress else 0.035) * smooth(y, knee + 0.018, knee + 0.055)
    left = smooth(x, -width, width)
    for side, sign, share in [("Left", 1, left), ("Right", -1, 1 - left)]:
        a = arm * (sign * x > 0)
        wrist = joint(side + "Hand")
        direction = wrist - joint(side + "Arm")
        t = (v - joint(side + "Arm")) @ direction / (direction @ direction)
        lower = smooth(t, 0.36, 0.64)
        hand = smooth(t, 0.88, 1.08)
        put(side + "Arm", a * (1 - lower))
        put(side + "ForeArm", a * (lower - hand))
        put(side + "Hand", a * hand)
        shin = smooth(y, knee + 0.035, knee - 0.045)
        foot = smooth(y, 0.089, 0.043)
        put(side + "UpLeg", leg * share * (1 - shin))
        put(side + "Leg", leg * share * (shin - foot))
        put(side + "Foot", leg * share * foot)
    assert np.allclose(W.sum(1), 1) and W.min() > -1e-6
    j[:] = np.argsort(-W, axis=1)[:, :4]
    w[:] = np.take_along_axis(W, j, axis=1)
    w[:] /= w.sum(1, keepdims=True)
    torso = (u < 0.07) & (y > hip + 0.04) & (y < sy - 0.025)
    assert torso.any() and np.all(j[torso, 0] <= 3)
    assert np.isfinite(w).all() and np.allclose(w.sum(1), 1)
    if Path(f).read_bytes() != data:
        tmp = Path(f).with_suffix(".glb.tmp")
        tmp.write_bytes(data)
        tmp.replace(f)


if __name__ == "__main__":
    for name in ["cust_qipao_lady", "kid_boy", "kid_girl", "cust_teen_girl"]:
        for lod in [0, 1]:
            repair(f"public/assets/characters/opt/{name}_lod{lod}.glb")
