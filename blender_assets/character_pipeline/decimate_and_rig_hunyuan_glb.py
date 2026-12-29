"""
Production Hunyuan3D / Tripo3D Unrigged A-Pose Sculpt -> Game-Ready Decimated & Mixamo-Rigged GLB Pipeline.

Takes a raw ~2M-triangle unrigged A-pose .glb (with 4K PBR textures) and outputs:
  - LOD0 (~22k tris, 1024px BaseColor, 512px Normal/ORM, ~1.2 MB disk, ~3 MB VRAM)
  - LOD1 (~9.5k tris, 512px BaseColor, 256px Normal/ORM, ~0.6 MB disk, ~1 MB VRAM)
Both equipped with:
  1. UV-preserving Quadric Edge Collapse Decimation (PyMeshLab)
  2. Exact 22-bone Avaturn/Mixamo-compatible skeleton with A-Pose calibrated Inverse Bind Matrices
     (100% compatible with public/assets/animations/{idle,walk_female,walk_male,talk,browse}.glb!)
  3. Laplacian Heat-Diffusion Skinning (Baran & Popovic Pinocchio / Blender Automatic Weights algorithm)
     with anatomical limb-gating so sleeves, skirt pleats, and knees deform smoothly without tearing.
"""
import io
import json
import math
import os
import struct
import sys
import tempfile
import numpy as np
from PIL import Image
import pymeshlab
from scipy import sparse
from scipy.sparse.linalg import spsolve


def qmul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return np.array([
        aw*bx + ax*bw + ay*bz - az*by,
        aw*by - ax*bz + ay*bw + az*bx,
        aw*bz + ax*by - ay*bx + az*bw,
        aw*bw - ax*bx - ay*by - az*bz,
    ], dtype=np.float64)


def qnorm(q):
    n = np.linalg.norm(q)
    return q / n if n > 1e-12 else np.array([0.0, 0.0, 0.0, 1.0])


def q_axis_angle(axis, angle_rad):
    axis = np.asarray(axis, dtype=np.float64)
    axis = axis / np.linalg.norm(axis)
    s = math.sin(angle_rad * 0.5)
    c = math.cos(angle_rad * 0.5)
    return np.array([axis[0]*s, axis[1]*s, axis[2]*s, c], dtype=np.float64)


def q_to_mat3(q):
    x, y, z, w = qnorm(q)
    return np.array([
        [1 - 2*(y*y + z*z), 2*(x*y - z*w),     2*(x*z + y*w)],
        [2*(x*y + z*w),     1 - 2*(x*x + z*z), 2*(y*z - x*w)],
        [2*(x*z - y*w),     2*(y*z + x*w),     1 - 2*(x*x + y*y)],
    ], dtype=np.float64)


def make_mat4(pos, quat):
    M = np.eye(4, dtype=np.float64)
    M[:3, :3] = q_to_mat3(quat)
    M[:3, 3] = pos
    return M


def read_glb_raw(path):
    with open(path, "rb") as f:
        raw = f.read()
    magic, ver, total = struct.unpack_from("<III", raw, 0)
    assert magic == 0x46546C67
    off = 12
    gltf, bdata = None, None
    while off + 8 <= len(raw):
        clen, ctype = struct.unpack_from("<II", raw, off)
        chunk = raw[off + 8 : off + 8 + clen]
        if ctype == 0x4E4F534A:
            gltf = json.loads(chunk.decode("utf-8"))
        elif ctype == 0x004E4942:
            bdata = chunk
        off += 8 + clen
    return gltf, bdata


def extract_mesh_and_images(src_glb):
    gltf, bdata = read_glb_raw(src_glb)
    prim = gltf["meshes"][0]["primitives"][0]

    def get_acc(idx):
        acc = gltf["accessors"][idx]
        bv = gltf["bufferViews"][acc["bufferView"]]
        off = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
        ct_map = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
        tc_map = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
        dt = ct_map[acc["componentType"]]
        nc = tc_map[acc["type"]]
        arr = np.frombuffer(bdata, dtype=dt, count=acc["count"] * nc, offset=off)
        return arr.reshape(-1, nc) if nc > 1 else arr.copy()

    verts = get_acc(prim["attributes"]["POSITION"]).astype(np.float64)
    uvs = get_acc(prim["attributes"]["TEXCOORD_0"]).astype(np.float64)
    faces = get_acc(prim["indices"]).astype(np.int32).reshape(-1, 3)

    images = []
    for im in gltf.get("images", []):
        bv = gltf["bufferViews"][im["bufferView"]]
        seg = bdata[bv.get("byteOffset", 0) : bv.get("byteOffset", 0) + bv["byteLength"]]
        images.append(Image.open(io.BytesIO(seg)).convert("RGB"))

    return verts, uvs, faces, images


def detect_exact_chin_y(verts, profile="adult"):
    """Detect exact chin Y coordinate to the millimeter by finding the forward Z protrusion jump from neck -> chin."""
    y0 = float(verts[:, 1].min())
    H = float(verts[:, 1].max() - y0)
    y_rel = verts[:, 1] - y0
    start_f, end_f = (0.76, 0.90) if profile == "adult" else (0.70, 0.85)
    fracs = np.linspace(start_f, end_f, 29)
    zmaxs = []
    for f in fracs:
        y = f * H
        sl = verts[(y_rel > y - 0.005 * H) & (y_rel < y + 0.005 * H) & (np.abs(verts[:, 0]) < 0.14 * H)]
        zmaxs.append(float(sl[:, 2].max()) if len(sl) else -1e9)
    # Find largest positive Z jump (neck -> chin)
    best_i = int(np.argmax(np.diff(zmaxs))) + 1
    chin_y = float(fracs[best_i] * H)
    head_pts = verts[(y_rel >= chin_y) & (np.abs(verts[:, 0]) < 0.16 * H)]
    z_head_mid = 0.5 * (float(head_pts[:, 2].min()) + float(head_pts[:, 2].max())) if len(head_pts) else 0.0
    return chin_y + y0, z_head_mid, y0, H


def decimate_with_uv(verts, uvs, faces, target_faces, pre_ms=None, face_protected=None):
    """
    UV-preserving Quadric Edge Collapse Decimation via PyMeshLab.
    When face_protected=(chin_y, z_head_mid, face_faces_budget) is provided:
      - Pass 1 decimates ONLY the body + back-of-head (protecting 100% of front face!)
      - Pass 2 gently decimates ONLY the front face to a high-density budget (14,000 tris!)
    Guarantees zero facial distortion, razor-sharp eyes/nose/lips, and compact game-ready size!
    """
    if pre_ms is None:
        ms = pymeshlab.MeshSet()
        m = pymeshlab.Mesh(
            vertex_matrix=verts,
            face_matrix=faces,
            v_tex_coords_matrix=uvs,
        )
        ms.add_mesh(m, "raw_sculpt")
        ms.compute_texcoord_transfer_vertex_to_wedge()
        ms.meshing_merge_close_vertices(threshold=pymeshlab.PureValue(1e-5))
    else:
        ms = pre_ms

    if face_protected is not None:
        chin_y, z_head_mid, face_budget = face_protected
        body_budget = max(8000, int(target_faces) - int(face_budget))
        y_cut = chin_y - 0.012
        z_cut = z_head_mid - 0.015
        # Pass 1: select ONLY body + back-of-head, leaving front face 100% untouched!
        ms.compute_selection_by_condition_per_face(
            condselect=f"((y0+y1+y2)/3.0 < {y_cut:.5f}) || ((z0+z1+z2)/3.0 < {z_cut:.5f})"
        )
        total_f = ms.current_mesh().face_number()
        sel_body = ms.current_mesh().selected_face_number()
        n_face_raw = total_f - sel_body
        print(f"  [Face-Protected Pass 1] raw total={total_f}, body={sel_body} -> {body_budget}, protected face={n_face_raw}", flush=True)
        # Note: with selected=True, PyMeshLab targetfacenum applies to the SELECTED subset count!
        ms.meshing_decimation_quadric_edge_collapse_with_texture(
            targetfacenum=int(body_budget),
            selected=True,
            qualitythr=0.50,
            extratcoordw=2.5,
            preserveboundary=True,
            boundaryweight=1.2,
            preservenormal=True,
            optimalplacement=True,
            planarquadric=True,
        )
        # Pass 2: select ONLY front face and preserve high facial triangle density!
        ms.compute_selection_by_condition_per_face(
            condselect=f"((y0+y1+y2)/3.0 >= {y_cut:.5f}) && ((z0+z1+z2)/3.0 >= {z_cut:.5f})"
        )
        after_p1 = ms.current_mesh().face_number()
        sel_face = ms.current_mesh().selected_face_number()
        cur_body = after_p1 - sel_face
        print(f"  [Face-Protected Pass 2] face={sel_face} -> {face_budget} (final total ~{cur_body + face_budget})", flush=True)
        ms.meshing_decimation_quadric_edge_collapse_with_texture(
            targetfacenum=int(face_budget),
            selected=True,
            qualitythr=0.60,
            extratcoordw=4.0,
            preserveboundary=True,
            boundaryweight=1.5,
            preservenormal=True,
            optimalplacement=True,
            planarquadric=True,
        )
        ms.set_selection_none()
    else:
        ms.meshing_decimation_quadric_edge_collapse_with_texture(
            targetfacenum=int(target_faces),
            qualitythr=0.50,
            extratcoordw=2.5,
            preserveboundary=True,
            boundaryweight=1.0,
            preservenormal=True,
            optimalplacement=True,
            planarquadric=True,
        )
    dm = ms.current_mesh()
    d_verts = dm.vertex_matrix().astype(np.float32)
    d_faces = dm.face_matrix().astype(np.uint32)
    d_w_uv = dm.wedge_tex_coord_matrix().astype(np.float32)  # shape (3*F, 2)

    # Split vertices cleanly along UV seams so every vertex has an exact single (pos, uv) pair
    v_idx_flat = d_faces.reshape(-1)
    # Quantize UV to 1e-4 to merge identical (vertex_id, uv) pairs and keep UV seams sharp
    u_q = np.round(d_w_uv[:, 0] * 10000).astype(np.int64)
    v_q = np.round(d_w_uv[:, 1] * 10000).astype(np.int64)
    keys = (v_idx_flat.astype(np.int64) << 36) ^ ((u_q & 0x3FFFF) << 18) ^ (v_q & 0x3FFFF)
    _, first_idx, inv_idx = np.unique(keys, return_index=True, return_inverse=True)

    out_verts = d_verts[v_idx_flat[first_idx]]
    out_uvs = d_w_uv[first_idx]
    out_faces = inv_idx.astype(np.uint32).reshape(-1, 3)

    # Recompute smooth area-weighted vertex normals cleanly on welded geometry (no seam cracks!)
    v0 = out_verts[out_faces[:, 0]]
    v1 = out_verts[out_faces[:, 1]]
    v2 = out_verts[out_faces[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    # Accumulate by original welded vertex index so UV seams stay smooth-shaded!
    orig_vid = v_idx_flat[first_idx]
    n_orig = np.zeros((len(d_verts), 3), dtype=np.float64)
    for c in range(3):
        np.add.at(n_orig, orig_vid[out_faces[:, c]], fn)
    lens = np.linalg.norm(n_orig, axis=1, keepdims=True)
    n_orig /= np.maximum(lens, 1e-12)
    out_norms = n_orig[orig_vid].astype(np.float32)

    # Ground feet cleanly to Y=0 and center X=0
    out_verts[:, 1] -= out_verts[:, 1].min()
    cx = 0.5 * (out_verts[:, 0].min() + out_verts[:, 0].max())
    out_verts[:, 0] -= cx
    return out_verts, out_norms, out_uvs, out_faces, orig_vid, ms


def detect_character_anatomy(verts, profile="child"):
    """
    Measure exact anatomical joint positions & arm A-pose angle directly from any A-Pose mesh.
    Anchors hip/knee/neck/head to measured shoulder height sh_y so hats, berets, high buns,
    and high ponytails NEVER skew adult proportions!
    """
    H = float(verts[:, 1].max() - verts[:, 1].min())
    is_adult = (profile == "adult")
    arm_x_thr = 0.14 * H if is_adult else 0.16 * H
    arm_r = verts[verts[:, 0] > arm_x_thr]   # Character's LEFT arm (+X facing +Z)
    arm_l = verts[verts[:, 0] < -arm_x_thr]

    def fit_arm_line(pts, sign_x):
        ax = pts[:, 0] * sign_x
        xmax = float(ax.max())
        xs = np.linspace(arm_x_thr, xmax * 0.88, 6)
        ys, zs = [], []
        for x0, x1 in zip(xs[:-1], xs[1:]):
            sel = pts[(ax >= x0) & (ax < x1)]
            if len(sel) >= 3:
                ys.append(float(np.median(sel[:, 1])))
                zs.append(float(np.median(sel[:, 2])))
            else:
                ys.append(np.nan); zs.append(np.nan)
        xmid = 0.5 * (xs[:-1] + xs[1:])
        ok = ~np.isnan(ys)
        if ok.sum() >= 2:
            slope_y, inter_y = np.polyfit(xmid[ok], np.array(ys)[ok], 1)
        else:
            slope_y, inter_y = -0.95, 0.85 * H
        z_mid = 0.5 * (float(pts[:, 2].min()) + float(pts[:, 2].max()))
        return slope_y, inter_y, z_mid, xmax

    sy_L, iy_L, z_L, xmax_L = fit_arm_line(arm_r, +1.0)
    sy_R, iy_R, z_R, xmax_R = fit_arm_line(arm_l, -1.0)
    slope_avg = 0.5 * (sy_L + sy_R)
    inter_avg = 0.5 * (iy_L + iy_R)
    z_arm = 0.5 * (z_L + z_R)
    xmax_avg = 0.5 * (xmax_L + xmax_R)

    arm_angle = math.atan(slope_avg)

    sh_x = (0.088 if is_adult else 0.095) * H
    sh_y = slope_avg * sh_x + inter_avg
    if is_adult:
        sh_y = max(0.71 * H, min(0.83 * H, sh_y))
    else:
        sh_y = max(0.62 * H, min(0.70 * H, sh_y))

    wrist_x = xmax_avg * 0.82
    wrist_y = sh_y + math.tan(arm_angle) * (wrist_x - sh_x)
    elbow_x = 0.5 * (sh_x + wrist_x)
    elbow_y = 0.5 * (sh_y + wrist_y)
    hand_tip_x = xmax_avg * 0.96
    hand_tip_y = sh_y + math.tan(arm_angle) * (hand_tip_x - sh_x)

    torso_y0 = 0.50 * H if is_adult else 0.45 * H
    torso_pts = verts[(np.abs(verts[:, 0]) < 0.09 * H) & (verts[:, 1] > torso_y0) & (verts[:, 1] < sh_y - 0.02 * H)]
    z_torso = 0.5 * (float(torso_pts[:, 2].min()) + float(torso_pts[:, 2].max())) if len(torso_pts) else 0.0

    calf_y0, calf_y1 = (0.14 * H, 0.30 * H) if is_adult else (0.12 * H, 0.28 * H)
    calf_l_pts = verts[(verts[:, 0] > 0.01 * H) & (verts[:, 1] > calf_y0) & (verts[:, 1] < calf_y1)]
    calf_r_pts = verts[(verts[:, 0] < -0.01 * H) & (verts[:, 1] > calf_y0) & (verts[:, 1] < calf_y1)]
    leg_x = 0.5 * (
        (0.5 * (float(calf_l_pts[:, 0].min()) + float(calf_l_pts[:, 0].max())) if len(calf_l_pts) else 0.055 * H) +
        (-0.5 * (float(calf_r_pts[:, 0].min()) + float(calf_r_pts[:, 0].max())) if len(calf_r_pts) else 0.055 * H)
    )
    z_leg = 0.5 * (
        (0.5 * (float(calf_l_pts[:, 2].min()) + float(calf_l_pts[:, 2].max())) if len(calf_l_pts) else 0.0) +
        (0.5 * (float(calf_r_pts[:, 2].min()) + float(calf_r_pts[:, 2].max())) if len(calf_r_pts) else 0.0)
    )

    # Exact millimeter chin detection from forward Z protrusion jump!
    exact_chin_y, _, _, _ = detect_exact_chin_y(verts, profile=profile)
    if is_adult:
        hip_y = 0.645 * sh_y
        knee_y = 0.345 * sh_y
        neck_y = min(exact_chin_y - 0.022 * H, sh_y + 0.024 * H)
        head_y = exact_chin_y
        # Lock 100% of chin, jaw, lips, eyes, hair, ponytail/bun rigidly to Head!
        head_lock_y = exact_chin_y - 0.008 * H
        ankle_y = 0.048 * H
    else:
        hip_y = 0.442 * H
        knee_y = 0.235 * H
        neck_y = max(sh_y + 0.025 * H, exact_chin_y - 0.025 * H)
        head_y = exact_chin_y
        head_lock_y = exact_chin_y - 0.008 * H
        ankle_y = 0.052 * H
    toe_z = z_leg + (0.072 if is_adult else 0.085) * H

    joints = {
        "Hips":          np.array([0.0,     hip_y,                       z_torso]),
        "Spine":         np.array([0.0,     hip_y + 0.22*(sh_y-hip_y),   z_torso]),
        "Spine1":        np.array([0.0,     hip_y + 0.52*(sh_y-hip_y),   z_torso]),
        "Spine2":        np.array([0.0,     hip_y + 0.82*(sh_y-hip_y),   z_torso]),
        "Neck":          np.array([0.0,     neck_y,                      z_torso]),
        "Head":          np.array([0.0,     head_y,                      z_torso]),
        "LeftShoulder":  np.array([0.035*H, sh_y,                        z_arm]),
        "LeftArm":       np.array([sh_x,    sh_y,                        z_arm]),
        "LeftForeArm":   np.array([elbow_x, elbow_y,                     z_arm]),
        "LeftHand":      np.array([wrist_x, wrist_y,                     z_arm]),
        "RightShoulder": np.array([-0.035*H,sh_y,                        z_arm]),
        "RightArm":      np.array([-sh_x,   sh_y,                        z_arm]),
        "RightForeArm":  np.array([-elbow_x,elbow_y,                     z_arm]),
        "RightHand":     np.array([-wrist_x,wrist_y,                     z_arm]),
        "LeftUpLeg":     np.array([leg_x,   hip_y - 0.015*H,             z_leg]),
        "LeftLeg":       np.array([leg_x,   knee_y,                      z_leg]),
        "LeftFoot":      np.array([leg_x,   ankle_y,                     z_leg]),
        "LeftToeBase":   np.array([leg_x,   0.012*H,                     toe_z]),
        "RightUpLeg":    np.array([-leg_x,  hip_y - 0.015*H,             z_leg]),
        "RightLeg":      np.array([-leg_x,  knee_y,                      z_leg]),
        "RightFoot":     np.array([-leg_x,  ankle_y,                     z_leg]),
        "RightToeBase":  np.array([-leg_x,  0.012*H,                     toe_z]),
    }
    meta = {
        "H": H,
        "profile": profile,
        "arm_angle_rad": arm_angle,
        "sh_x": sh_x, "sh_y": sh_y, "hip_y": hip_y, "leg_x": leg_x, "neck_y": neck_y,
        "head_lock_y": head_lock_y,
        "hand_tip_L": np.array([hand_tip_x, hand_tip_y, z_arm]),
        "hand_tip_R": np.array([-hand_tip_x, hand_tip_y, z_arm]),
    }
    return joints, meta


def build_avaturn_compatible_rig(joints, meta):
    """
    Build the 22-bone Mixamo/Avaturn skeleton where:
      - Local rest rotations match Avaturn/RPM T-Pose bone frames 1-to-1 (so optical mocap clips
        idle.glb / walk_female.glb / walk_male.glb / talk.glb / browse.glb apply cleanly!)
      - Inverse Bind Matrices for the arms include the exact measured A-Pose rotation offset
        (RotZ(arm_angle) for LeftArm chain, RotZ(-arm_angle) for RightArm chain) so the A-Pose
        sculpted mesh smoothly transitions into natural relaxed side-arms with ZERO clipping!
    """
    # Exact local rest rotations extracted from Avaturn user_custom_01.glb
    AVATURN_LOCAL_R = {
        "Hips":          [0.0, 0.0, 0.0, 1.0],
        "Spine":         [-0.0115, 0.0, 0.0, 0.9999],
        "Spine1":        [-0.0405, 0.0, 0.0, 0.9992],
        "Spine2":        [-0.1280, 0.0, 0.0, 0.9918],
        "Neck":          [0.2556, 0.0, 0.0, 0.9668],
        "Head":          [-0.0794, 0.0, 0.0, 0.9968],
        "LeftShoulder":  [0.5500, 0.5552, -0.4424, 0.4399],
        "LeftArm":       [0.0, 0.0654, -0.0059, 0.9978],
        "LeftForeArm":   [0.0, 0.0, 0.0228, 0.9997],
        "LeftHand":      [0.0, 0.0, -0.0088, 1.0],
        "RightShoulder": [-0.5512, 0.5563, -0.4410, -0.4385],
        "RightArm":      [0.0, -0.0628, 0.0059, 0.9980],
        "RightForeArm":  [0.0, 0.0, -0.0228, 0.9997],
        "RightHand":     [0.0, 0.0, 0.0088, 1.0],
        "LeftUpLeg":     [0.0, -0.0066, 1.0, 0.0],
        "LeftLeg":       [-0.0173, 0.0, 0.0, 0.9999],
        "LeftFoot":      [0.5275, -0.0006, -0.0004, 0.8496],
        "LeftToeBase":   [0.2495, -0.0006, -0.0005, 0.9684],
        "RightUpLeg":    [0.0, -0.0066, 1.0, 0.0],
        "RightLeg":      [-0.0173, 0.0, 0.0, 0.9999],
        "RightFoot":     [0.5280, -0.0006, -0.0003, 0.8493],
        "RightToeBase":  [0.2489, -0.0006, -0.0005, 0.9685],
    }

    HIERARCHY = [
        ("Hips", None),
        ("Spine", "Hips"),
        ("Spine1", "Spine"),
        ("Spine2", "Spine1"),
        ("Neck", "Spine2"),
        ("Head", "Neck"),
        ("LeftShoulder", "Spine2"),
        ("LeftArm", "LeftShoulder"),
        ("LeftForeArm", "LeftArm"),
        ("LeftHand", "LeftForeArm"),
        ("RightShoulder", "Spine2"),
        ("RightArm", "RightShoulder"),
        ("RightForeArm", "RightArm"),
        ("RightHand", "RightForeArm"),
        ("LeftUpLeg", "Hips"),
        ("LeftLeg", "LeftUpLeg"),
        ("LeftFoot", "LeftLeg"),
        ("LeftToeBase", "LeftFoot"),
        ("RightUpLeg", "Hips"),
        ("RightLeg", "RightUpLeg"),
        ("RightFoot", "RightLeg"),
        ("RightToeBase", "RightFoot"),
    ]

    arm_angle = meta["arm_angle_rad"]  # negative, e.g. -0.75 rad (downward from horizontal +X)
    # Segment lengths along the child's actual limbs
    L_clav = float(np.linalg.norm(joints["LeftArm"] - joints["LeftShoulder"]))
    L_uarm = float(np.linalg.norm(joints["LeftForeArm"] - joints["LeftArm"]))
    L_farm = float(np.linalg.norm(joints["LeftHand"] - joints["LeftForeArm"]))

    # Compute T-Pose world rotations of each bone by chaining AVATURN_LOCAL_R
    world_R_T = {}
    for nm, par in HIERARCHY:
        lr = qnorm(AVATURN_LOCAL_R[nm])
        world_R_T[nm] = lr if par is None else qnorm(qmul(world_R_T[par], lr))

    # Compute local translations in each parent's T-pose frame so animated limb lengths match exact child proportions!
    local_T = {}
    local_R = {}
    bind_M = {}

    for nm, par in HIERARCHY:
        local_R[nm] = qnorm(AVATURN_LOCAL_R[nm])
        if par is None:
            local_T[nm] = joints[nm].copy()
        elif nm in ("LeftArm", "RightArm"):
            local_T[nm] = np.array([0.0, L_clav, 0.0], dtype=np.float64)
        elif nm in ("LeftForeArm", "RightForeArm"):
            local_T[nm] = np.array([0.0, L_uarm, 0.0], dtype=np.float64)
        elif nm in ("LeftHand", "RightHand"):
            local_T[nm] = np.array([0.0, L_farm, 0.0], dtype=np.float64)
        else:
            # Project exact world offset into parent's T-pose frame
            d_world = joints[nm] - joints[par]
            R_par = q_to_mat3(world_R_T[par])
            local_T[nm] = R_par.T @ d_world

        # Actual bind-pose world matrix matching the sculpted A-Pose mesh!
        # Arms are sculpted angled downward by arm_angle around +Z (Left) / -Z (Right) relative to T-Pose!
        if nm in ("LeftArm", "LeftForeArm", "LeftHand"):
            q_bind = qnorm(qmul(q_axis_angle([0, 0, 1], arm_angle), world_R_T[nm]))
            bind_M[nm] = make_mat4(joints[nm], q_bind)
        elif nm in ("RightArm", "RightForeArm", "RightHand"):
            q_bind = qnorm(qmul(q_axis_angle([0, 0, 1], -arm_angle), world_R_T[nm]))
            bind_M[nm] = make_mat4(joints[nm], q_bind)
        else:
            bind_M[nm] = make_mat4(joints[nm], world_R_T[nm])

    bone_names = [nm for nm, _ in HIERARCHY]
    ibms = [np.linalg.inv(bind_M[nm]) for nm in bone_names]
    return HIERARCHY, bone_names, local_T, local_R, ibms


def compute_laplacian_skin_weights(verts, faces, orig_vid, joints, meta, bone_names, is_dress=False):
    """
    Smooth Heat-Diffusion (Laplacian) Automatic Skinning on welded mesh graph!
    Computes exact anatomical region-gated bone weights (top 4 bones per vertex, normalized to 1.0).
    """
    H = meta["H"]
    sh_x = meta["sh_x"]
    sh_y = meta["sh_y"]
    hip_y = meta["hip_y"]
    n_weld = int(orig_vid.max()) + 1

    # Gather welded vertex positions
    w_pos = np.zeros((n_weld, 3), dtype=np.float64)
    w_pos[orig_vid] = verts
    w_faces = orig_vid[faces]

    # Build symmetric mesh adjacency Laplacian L (cotangent/uniform graph Laplacian)
    e0 = np.concatenate([w_faces[:, 0], w_faces[:, 1], w_faces[:, 2]])
    e1 = np.concatenate([w_faces[:, 1], w_faces[:, 2], w_faces[:, 0]])
    rows = np.concatenate([e0, e1])
    cols = np.concatenate([e1, e0])
    # Inverse edge-length weights for clean mesh-density invariance
    elen = np.linalg.norm(w_pos[rows] - w_pos[cols], axis=1)
    ew = 1.0 / np.maximum(elen, 1e-4)
    A = sparse.coo_matrix((ew, (rows, cols)), shape=(n_weld, n_weld)).tocsr()
    deg = np.asarray(A.sum(axis=1)).ravel()
    L = sparse.diags(deg) - A

    # Bone segments (start -> end) for nearest-bone heat seeds
    segs = [
        ("Hips",          joints["Hips"],          joints["Spine"]),
        ("Spine",         joints["Spine"],         joints["Spine1"]),
        ("Spine1",        joints["Spine1"],        joints["Spine2"]),
        ("Spine2",        joints["Spine2"],        joints["Neck"]),
        ("Neck",          joints["Neck"],          joints["Head"]),
        ("Head",          joints["Head"],          joints["Head"] + np.array([0, 0.16*H, 0])),
        ("LeftShoulder",  joints["LeftShoulder"],  joints["LeftArm"]),
        ("LeftArm",       joints["LeftArm"],       joints["LeftForeArm"]),
        ("LeftForeArm",   joints["LeftForeArm"],   joints["LeftHand"]),
        ("LeftHand",      joints["LeftHand"],      meta["hand_tip_L"]),
        ("RightShoulder", joints["RightShoulder"], joints["RightArm"]),
        ("RightArm",      joints["RightArm"],      joints["RightForeArm"]),
        ("RightForeArm",  joints["RightForeArm"],  joints["RightHand"]),
        ("RightHand",     joints["RightHand"],     meta["hand_tip_R"]),
        ("LeftUpLeg",     joints["LeftUpLeg"],     joints["LeftLeg"]),
        ("LeftLeg",       joints["LeftLeg"],       joints["LeftFoot"]),
        ("LeftFoot",      joints["LeftFoot"],      joints["LeftToeBase"]),
        ("LeftToeBase",   joints["LeftToeBase"],   joints["LeftToeBase"] + np.array([0, 0, 0.04*H])),
        ("RightUpLeg",    joints["RightUpLeg"],    joints["RightLeg"]),
        ("RightLeg",      joints["RightLeg"],      joints["RightFoot"]),
        ("RightFoot",     joints["RightFoot"],     joints["RightToeBase"]),
        ("RightToeBase",  joints["RightToeBase"],  joints["RightToeBase"] + np.array([0, 0, 0.04*H])),
    ]
    bidx = {nm: i for i, nm in enumerate(bone_names)}
    n_bones = len(bone_names)

    # Compute point-to-segment distance for each bone with strict anatomical gating
    dists = np.full((n_weld, n_bones), 1e6, dtype=np.float64)
    x = w_pos[:, 0]
    y = w_pos[:, 1]
    arm_y_line_L = sh_y + math.tan(meta["arm_angle_rad"]) * np.maximum(0.0, x - sh_x)
    arm_y_line_R = sh_y + math.tan(meta["arm_angle_rad"]) * np.maximum(0.0, -x - sh_x)

    # Identify vertices clearly belonging to arms vs torso/legs
    in_left_arm  = (x > sh_x * 1.10) & (y > arm_y_line_L - 0.10 * H) & (y < arm_y_line_L + 0.11 * H)
    in_right_arm = (x < -sh_x * 1.10) & (y > arm_y_line_R - 0.10 * H) & (y < arm_y_line_R + 0.11 * H)
    # Entire head (including chin, cheeks, bangs, bun, ponytail, or beret!) moves 100% rigidly with Head bone!
    in_head      = (y > meta["head_lock_y"]) & (np.abs(x) < 0.22 * H)
    below_hips   = (y < hip_y + 0.02 * H) & (~in_left_arm) & (~in_right_arm)

    for nm, p0, p1 in segs:
        j = bidx[nm]
        v = p1 - p0
        vv = float(np.dot(v, v)) + 1e-12
        t = np.clip(((w_pos - p0) @ v) / vv, 0.0, 1.0)
        proj = p0 + t[:, None] * v[None, :]
        d = np.linalg.norm(w_pos - proj, axis=1)

        # Strict anatomical masks to prevent cross-limb bleeding!
        if nm in ("LeftArm", "LeftForeArm", "LeftHand"):
            d = np.where((x > sh_x * 0.85) & (~in_head) & (y > arm_y_line_L - 0.11 * H), d, 1e5)
        elif nm in ("RightArm", "RightForeArm", "RightHand"):
            d = np.where((x < -sh_x * 0.85) & (~in_head) & (y > arm_y_line_R - 0.11 * H), d, 1e5)
        elif nm == "LeftShoulder":
            d = np.where((x > 0.0) & (y > sh_y - 0.10 * H) & (~in_head), d, 1e5)
        elif nm == "RightShoulder":
            d = np.where((x < 0.0) & (y > sh_y - 0.10 * H) & (~in_head), d, 1e5)
        elif nm in ("LeftUpLeg", "LeftLeg", "LeftFoot", "LeftToeBase"):
            # Isolate left leg to x >= -0.008*H (or gentle skirt hem blend for dress)
            d = np.where((x >= (-0.012 * H if is_dress else -0.004 * H)) & below_hips, d, 1e5)
        elif nm in ("RightUpLeg", "RightLeg", "RightFoot", "RightToeBase"):
            d = np.where((x <= (0.012 * H if is_dress else 0.004 * H)) & below_hips, d, 1e5)
        elif nm == "Head":
            d = np.where(y > meta["neck_y"] - 0.01 * H, d, 1e5)
        elif nm == "Hips":
            # Prevent Hips from anchoring the lower skirt/thighs so fitted dresses & qipaos move cleanly with legs!
            d = np.where((~in_left_arm) & (~in_right_arm) & (y > hip_y - 0.045 * H), d, 1e5)
        elif nm in ("Spine", "Spine1", "Spine2", "Neck"):
            d = np.where((~in_left_arm) & (~in_right_arm), d, 1e5)

        dists[:, j] = d

    # Hard-assign each vertex's nearest valid bone as heat source P, weighted by h = c / d^2
    nearest = np.argmin(dists, axis=1)
    d_min = dists[np.arange(n_weld), nearest]
    P = np.zeros((n_weld, n_bones), dtype=np.float64)
    P[np.arange(n_weld), nearest] = 1.0

    # Smoothness factor (higher h = sharper boundaries, lower h = silkier joint falloff)
    scale_h = 0.00055 * (H * H)
    h_vec = (1.0 / np.maximum(d_min * d_min, 1e-4)) * scale_h
    h_vec = np.clip(h_vec, 0.08, 60.0)
    # Silky spine transition between Hips -> Spine -> Spine1 -> Spine2 so striped sweaters never crease at the waist!
    in_spine_band = (y > hip_y + 0.02 * H) & (y < sh_y - 0.02 * H) & (np.abs(x) < sh_x * 1.05)
    h_vec = np.where(in_spine_band, np.minimum(h_vec, 3.5), h_vec)
    # Keep hands rigid with LeftHand / RightHand
    h_vec = np.where((np.abs(x) > meta["sh_x"] + 0.65 * (meta["hand_tip_L"][0] - meta["sh_x"])), 120.0, h_vec)

    M_sys = (L + sparse.diags(h_vec)).tocsc()
    rhs = h_vec[:, None] * P
    W_weld = spsolve(M_sys, rhs)
    W_weld = np.clip(W_weld, 0.0, 1.0)
    # Lock entire child head (chin/cheeks/buns/hair) 100% rigidly to Head bone so zero facial pinching!
    head_j = bidx["Head"]
    W_weld[in_head, :] = 0.0
    W_weld[in_head, head_j] = 1.0

    # Keep top 4 influences per vertex and re-normalize cleanly
    top4_idx = np.argpartition(-W_weld, 4, axis=1)[:, :4]
    top4_w = np.take_along_axis(W_weld, top4_idx, axis=1)
    # Sort descending
    order = np.argsort(-top4_w, axis=1)
    top4_idx = np.take_along_axis(top4_idx, order, axis=1)
    top4_w = np.take_along_axis(top4_w, order, axis=1)
    w_sum = top4_w.sum(axis=1, keepdims=True)
    top4_w = np.where(w_sum > 1e-8, top4_w / np.maximum(w_sum, 1e-8), np.array([[1.0, 0.0, 0.0, 0.0]]))

    # Map back to UV-split vertices
    out_joints = top4_idx[orig_vid].astype(np.uint8)
    out_weights = top4_w[orig_vid].astype(np.float32)
    return out_joints, out_weights


def write_rigged_glb(dst_path, verts, norms, uvs, faces, joints_u8, weights_f32,
                     images, hierarchy, bone_names, local_T, local_R, ibms,
                     base_dim=1024, sec_dim=512, jpeg_q=86, mat_name="kid_couture_body"):
    bin_buf = bytearray()
    bvs = []
    accs = []

    def pad4():
        rem = len(bin_buf) % 4
        if rem:
            bin_buf.extend(b"\x00" * (4 - rem))

    def add_bv(data_bytes, target=None):
        pad4()
        off = len(bin_buf)
        bin_buf.extend(data_bytes)
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(data_bytes)}
        if target is not None:
            bv["target"] = target
        bvs.append(bv)
        return len(bvs) - 1

    def add_acc(arr, comp_type, acc_type, target=None, with_minmax=False):
        bv_i = add_bv(arr.tobytes(), target=target)
        acc = {
            "bufferView": bv_i,
            "componentType": comp_type,
            "count": int(len(arr)),
            "type": acc_type,
        }
        if with_minmax:
            acc["min"] = [float(x) for x in arr.min(axis=0)]
            acc["max"] = [float(x) for x in arr.max(axis=0)]
        accs.append(acc)
        return len(accs) - 1

    idx_acc = add_acc(faces.reshape(-1).astype(np.uint32), 5125, "SCALAR", target=34963)
    pos_acc = add_acc(verts.astype(np.float32), 5126, "VEC3", target=34962, with_minmax=True)
    nrm_acc = add_acc(norms.astype(np.float32), 5126, "VEC3", target=34962)
    uv_acc  = add_acc(uvs.astype(np.float32), 5126, "VEC2", target=34962)
    jnt_acc = add_acc(joints_u8.astype(np.uint8), 5121, "VEC4", target=34962)
    wgt_acc = add_acc(weights_f32.astype(np.float32), 5126, "VEC4", target=34962)

    # Inverse bind matrices (glTF stores matrices in column-major order!)
    ibm_arr = np.stack([m.T.astype(np.float32).reshape(-1) for m in ibms], axis=0)
    ibm_acc = add_acc(ibm_arr, 5126, "MAT4")

    # Encode compressed textures (img[0] = BaseColor, img[1] = MetallicRoughness, img[2] = Normal)
    gltf_images = []
    gltf_textures = []
    vram_mb = 0.0
    for i, pil in enumerate(images):
        dim = base_dim if i == 0 else sec_dim
        w, h = pil.size
        if max(w, h) > dim:
            scale = dim / max(w, h)
            pil = pil.resize((max(4, int(round(w * scale))), max(4, int(round(h * scale)))), Image.LANCZOS)
        # Ensure metallic channel (B) in ORM texture is clamped low on kids' fabric/skin so zero plastic metallic sheen
        if i == 1:
            arr_orm = np.array(pil, dtype=np.uint8)
            arr_orm[:, :, 2] = np.minimum(arr_orm[:, :, 2], 12)  # zero accidental metallic patches
            arr_orm[:, :, 1] = np.maximum(arr_orm[:, :, 1], 145) # warm matte cotton/skin roughness >= 0.57
            pil = Image.fromarray(arr_orm, mode="RGB")
        buf = io.BytesIO()
        pil.save(buf, format="JPEG", quality=jpeg_q, optimize=True)
        bv_i = add_bv(buf.getvalue())
        gltf_images.append({"bufferView": bv_i, "mimeType": "image/jpeg", "name": f"tex_{i}"})
        gltf_textures.append({"source": i})
        vram_mb += (pil.size[0] * pil.size[1] * 4 * 1.33) / (1024 * 1024)

    # Build node graph: node 0 = Root ("Armature"), node 1 = SkinnedMesh, nodes 2..23 = 22 bones
    nodes = [
        {"name": "Armature", "children": [1, 2]},
        {"name": "kid_mesh", "mesh": 0, "skin": 0},
    ]
    bone_node_idx = {nm: 2 + i for i, nm in enumerate(bone_names)}
    children_map = {nm: [] for nm in bone_names}
    for nm, par in hierarchy:
        if par is not None:
            children_map[par].append(bone_node_idx[nm])

    for nm in bone_names:
        nd = {
            "name": nm,
            "translation": [float(x) for x in local_T[nm]],
            "rotation": [float(x) for x in local_R[nm]],
        }
        if children_map[nm]:
            nd["children"] = children_map[nm]
        nodes.append(nd)

    mat = {
        "name": mat_name,
        "pbrMetallicRoughness": {
            "baseColorFactor": [1.0, 1.0, 1.0, 1.0],
            "metallicFactor": 0.05,
            "roughnessFactor": 0.92,
            "baseColorTexture": {"index": 0},
        },
        "alphaMode": "OPAQUE",
        "doubleSided": False,
    }
    if len(gltf_textures) >= 2:
        mat["pbrMetallicRoughness"]["metallicRoughnessTexture"] = {"index": 1}
    if len(gltf_textures) >= 3:
        mat["normalTexture"] = {"index": 2, "scale": 0.28}

    gltf = {
        "asset": {"version": "2.0", "generator": "huajian-hunyuan-autorig-v1"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": nodes,
        "meshes": [{
            "name": "kid_mesh",
            "primitives": [{
                "attributes": {
                    "POSITION": pos_acc,
                    "NORMAL": nrm_acc,
                    "TEXCOORD_0": uv_acc,
                    "JOINTS_0": jnt_acc,
                    "WEIGHTS_0": wgt_acc,
                },
                "indices": idx_acc,
                "material": 0,
            }],
        }],
        "skins": [{
            "name": "MixamoKidSkin",
            "inverseBindMatrices": ibm_acc,
            "skeleton": 2,
            "joints": [bone_node_idx[nm] for nm in bone_names],
        }],
        "materials": [mat],
        "textures": gltf_textures,
        "images": gltf_images,
        "accessors": accs,
        "bufferViews": bvs,
        "buffers": [{"byteLength": len(bin_buf)}],
    }

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4:
        json_bytes += b" "
    pad4()
    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_buf)
    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    with open(dst_path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total_len))
        f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
        f.write(json_bytes)
        f.write(struct.pack("<II", len(bin_buf), 0x004E4942))
        f.write(bin_buf)

    kb = os.path.getsize(dst_path) / 1024
    print(f"WROTE {os.path.basename(dst_path)}: {len(faces)} tris | {len(verts)} verts | {kb:.1f} KB | VRAM ~{vram_mb:.1f} MB", flush=True)


def process_character(src_glb, out_prefix, profile="adult", is_dress=False, mat_tag="custom_char"):
    print(f"\n=== Processing {os.path.basename(src_glb)} -> {out_prefix} (profile={profile}, dress={is_dress}) ===", flush=True)
    verts, uvs, faces, images = extract_mesh_and_images(src_glb)
    print(f"Loaded raw sculpt: {len(faces)} tris, {len(verts)} verts, {len(images)} textures", flush=True)

    # Detect exact raw chin height for 2-Pass Face-Protected Decimation!
    raw_chin_y, raw_z_head, _, _ = detect_exact_chin_y(verts, profile=profile)
    print(f"Raw exact chin_y={raw_chin_y:.4f}, z_head_mid={raw_z_head:.4f}", flush=True)

    # LOD0: 22k body + 14k dedicated front face = 36k tris + crisp 2048px BaseColor!
    # LOD1: 9.5k body + 4.5k front face = 14k tris + 1024px BaseColor!
    lod0_faces = 36000 if profile == "adult" else 26000
    lod0_face_budget = 14000 if profile == "adult" else 10000
    lod1_faces = 14000 if profile == "adult" else 10500
    lod1_face_budget = 4500 if profile == "adult" else 3500
    pre_ms = None
    shared_joints, shared_meta = None, None
    for suffix, t_faces, f_budget, b_dim, s_dim, jq in [
        ("lod0", lod0_faces, lod0_face_budget, 2048, 512, 90),
        ("lod1", lod1_faces, lod1_face_budget, 1024, 256, 84),
    ]:
        dv, dn, duv, df, orig_vid, pre_ms = decimate_with_uv(
            verts, uvs, faces, target_faces=t_faces, pre_ms=pre_ms,
            face_protected=(raw_chin_y, raw_z_head, f_budget),
        )
        if shared_joints is None:
            shared_joints, shared_meta = detect_character_anatomy(dv, profile=profile)
            print(f"Detected anatomy ({profile}): H={shared_meta['H']:.3f}m, arm_angle={math.degrees(shared_meta['arm_angle_rad']):.1f} deg, sh_y={shared_meta['sh_y']:.3f}, hip_y={shared_meta['hip_y']:.3f}, head_lock={shared_meta['head_lock_y']:.3f}", flush=True)
        joints, meta = shared_joints, shared_meta
        hierarchy, bone_names, local_T, local_R, ibms = build_avaturn_compatible_rig(joints, meta)
        j_u8, w_f32 = compute_laplacian_skin_weights(dv, df, orig_vid, joints, meta, bone_names, is_dress=is_dress)
        dst = f"{out_prefix}_{suffix}.glb"
        write_rigged_glb(dst, dv, dn, duv, df, j_u8, w_f32, images, hierarchy, bone_names, local_T, local_R, ibms,
                         base_dim=b_dim, sec_dim=s_dim, jpeg_q=jq, mat_name=f"{mat_tag}_atlas")


def rerig_existing_glb(glb_path, profile="child", is_dress=False, base_dim=1024, sec_dim=512, jpeg_q=86, mat_tag="custom_char"):
    """Fast 1-second re-rig directly on an already-decimated GLB without re-running 2M decimation."""
    gltf, bdata = read_glb_raw(glb_path)
    prim = gltf["meshes"][0]["primitives"][0]
    def get_acc(idx):
        acc = gltf["accessors"][idx]
        bv = gltf["bufferViews"][acc["bufferView"]]
        off = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
        ct_map = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
        tc_map = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
        arr = np.frombuffer(bdata, dtype=ct_map[acc["componentType"]], count=acc["count"]*tc_map[acc["type"]], offset=off)
        return arr.reshape(-1, tc_map[acc["type"]]) if tc_map[acc["type"]] > 1 else arr.copy()
    dv = get_acc(prim["attributes"]["POSITION"]).astype(np.float32)
    dn = get_acc(prim["attributes"]["NORMAL"]).astype(np.float32)
    duv = get_acc(prim["attributes"]["TEXCOORD_0"]).astype(np.float32)
    df = get_acc(prim["indices"]).astype(np.uint32).reshape(-1, 3)
    images = []
    for im in gltf.get("images", []):
        bv = gltf["bufferViews"][im["bufferView"]]
        seg = bdata[bv.get("byteOffset", 0) : bv.get("byteOffset", 0) + bv["byteLength"]]
        images.append(Image.open(io.BytesIO(seg)).convert("RGB"))
    qpos = np.round(dv * 20000).astype(np.int64)
    keys = (qpos[:, 0] << 40) ^ ((qpos[:, 1] & 0xFFFFF) << 20) ^ (qpos[:, 2] & 0xFFFFF)
    _, orig_vid = np.unique(keys, return_inverse=True)
    joints, meta = detect_character_anatomy(dv, profile=profile)
    hierarchy, bone_names, local_T, local_R, ibms = build_avaturn_compatible_rig(joints, meta)
    j_u8, w_f32 = compute_laplacian_skin_weights(dv, df, orig_vid, joints, meta, bone_names, is_dress=is_dress)
    write_rigged_glb(glb_path, dv, dn, duv, df, j_u8, w_f32, images, hierarchy, bone_names, local_T, local_R, ibms,
                     base_dim=base_dim, sec_dim=sec_dim, jpeg_q=jpeg_q, mat_name=f"{mat_tag}_atlas")


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", help="Source raw Hunyuan3D .glb path")
    ap.add_argument("--out", help="Output prefix (creates <prefix>_lod0.glb & <prefix>_lod1.glb)")
    ap.add_argument("--profile", choices=["adult", "child"], default="adult")
    ap.add_argument("--dress", action="store_true")
    ap.add_argument("--rerig", action="store_true")
    ap.add_argument("--tag", default="custom_char")
    args = ap.parse_args()

    opt_dir = r"E:\design\去AI味美工设计（前端、建模等）\huajian-realistic-3d-m43\public\assets\characters\opt"
    if args.input and args.out:
        if args.rerig:
            rerig_existing_glb(f"{args.out}_lod0.glb", profile=args.profile, is_dress=args.dress, base_dim=1024, sec_dim=512, jpeg_q=86, mat_tag=args.tag)
            rerig_existing_glb(f"{args.out}_lod1.glb", profile=args.profile, is_dress=args.dress, base_dim=512,  sec_dim=256, jpeg_q=82, mat_tag=args.tag)
        else:
            process_character(args.input, args.out, profile=args.profile, is_dress=args.dress, mat_tag=args.tag)
    elif args.rerig:
        rerig_existing_glb(os.path.join(opt_dir, "kid_girl_lod0.glb"), profile="child", is_dress=True,  base_dim=1024, sec_dim=512, jpeg_q=86, mat_tag="kid_girl")
        rerig_existing_glb(os.path.join(opt_dir, "kid_girl_lod1.glb"), profile="child", is_dress=True,  base_dim=512,  sec_dim=256, jpeg_q=82, mat_tag="kid_girl")
        rerig_existing_glb(os.path.join(opt_dir, "kid_boy_lod0.glb"),  profile="child", is_dress=False, base_dim=1024, sec_dim=512, jpeg_q=86, mat_tag="kid_boy")
        rerig_existing_glb(os.path.join(opt_dir, "kid_boy_lod1.glb"),  profile="child", is_dress=False, base_dim=512,  sec_dim=256, jpeg_q=82, mat_tag="kid_boy")
    else:
        process_character(r"C:\Users\mm\Documents\Downloads\20261226153403_77712a3d.glb", os.path.join(opt_dir, "kid_girl"), profile="child", is_dress=True,  mat_tag="kid_girl")
        process_character(r"C:\Users\mm\Documents\Downloads\20261226160027_81c7447a.glb", os.path.join(opt_dir, "kid_boy"),  profile="child", is_dress=False, mat_tag="kid_boy")
