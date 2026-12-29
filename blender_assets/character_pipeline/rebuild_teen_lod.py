"""Rebuild the damaged teen LOD from the full A-pose, retaining its bind matrices."""

import numpy as np
import pymeshlab as ml
from decimate_and_rig_hunyuan_glb import (
    read_glb_raw,
    extract_mesh_and_images,
    decimate_with_uv,
    write_rigged_glb,
)
from repair_outfit_weights import repair
from pathlib import Path


def rebuild():
    src = "public/assets/characters/opt/cust_teen_girl_lod0.glb"
    dst = Path(src.replace("lod0", "lod1"))
    tmp = str(dst.with_suffix(".tmp.glb"))
    g, d = read_glb_raw(src)
    v, u, f, images = extract_mesh_and_images(src)
    # Protect hands at the outer ends of the A-pose during simplification.
    ms = ml.MeshSet()
    ms.add_mesh(ml.Mesh(vertex_matrix=v, face_matrix=f, v_tex_coords_matrix=u))
    ms.compute_texcoord_transfer_vertex_to_wedge()
    ms.meshing_merge_close_vertices(threshold=ml.PureValue(1e-5))
    cutoff = float(np.ptp(v[:, 1])) * 0.21
    ms.compute_selection_by_condition_per_face(
        condselect=f"abs((x0+x1+x2)/3.0)<{cutoff:.6f}"
    )
    keep = ms.current_mesh().face_number() - ms.current_mesh().selected_face_number()
    ms.meshing_decimation_quadric_edge_collapse_with_texture(
        targetfacenum=22000 - keep,
        selected=True,
        preserveboundary=True,
        preservenormal=True,
        extratcoordw=2.5,
    )
    ms.set_selection_none()
    v, n, u, f, _, _ = decimate_with_uv(
        v, u, f, ms.current_mesh().face_number(), pre_ms=ms
    )
    skin = g["skins"][0]
    nodes = g["nodes"]
    names = [nodes[i]["name"] for i in skin["joints"]]
    parents = {
        c: a["name"] for a in nodes if a["name"] in names for c in a.get("children", [])
    }
    tree = [(nodes[i]["name"], parents.get(i)) for i in skin["joints"]]
    t, r = [
        {a["name"]: a[k] for a in nodes if a["name"] in names}
        for k in ("translation", "rotation")
    ]
    acc = g["accessors"][skin["inverseBindMatrices"]]
    bv = g["bufferViews"][acc["bufferView"]]
    ib = (
        np.frombuffer(d, "<f4", count=len(names) * 16, offset=bv["byteOffset"])
        .reshape(-1, 4, 4)
        .transpose(0, 2, 1)
    )
    j = np.zeros((len(v), 4), np.uint8)
    w = np.zeros_like(j, dtype=np.float32)
    w[:, 0] = 1
    write_rigged_glb(
        tmp,
        v,
        n,
        u,
        f,
        j,
        w,
        images,
        tree,
        names,
        t,
        r,
        ib,
        512,
        256,
        84,
        "cust_teen_girl_atlas",
    )
    repair(tmp)
    Path(tmp).replace(dst)


if __name__ == "__main__":
    rebuild()
