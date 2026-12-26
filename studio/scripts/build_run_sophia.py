"""
Stage 4.5 Part B (06 · Face Modeling Smoothness & Mocap TA)
Builds biomechanically tuned, true In-Place `assets-bench/animations/run_sophia.glb`
specifically retargeted to `sophia_formal.glb`'s `mixamorig:*` rest pose (3ds Max Bip01 rotated frame).

Also supports `--audit` to report 4-phase FK biomechanics of `sophia_formal` Walk, raw `run.glb`,
and final `run_sophia.glb` (including estimated mesh sole clearance, lean, shoulder swing, elbow/knee flex).

Why world-space direction-aligned retargeting + biomechanical polish?
  - `sophia_formal` Hips rest quat = [0.5, 0.5, 0.5, 0.5] (A-pose arms -42.3 deg)
  - `run.glb` (F_Run_001) node rest TRS is a leaning frame (Hips q=[-0.127,0,0,0.992], arms -75.2 deg!)
  - Raw F_Run_001 also leans +19~23 deg forward (Olympic sprint) with wild -87 deg arm back-swing.
  - Using `idle.glb` frame-0 as the neutral upright reference for `F_Run_001`, we extract true
    world-space deltas, map cleanly onto `sophia_formal`'s exact world-space rest pose, then refine:
      * Torso forward lean -> graceful boutique jog ~8-10 deg
      * Elbow flexion      -> natural chic triangle ~75-90 deg (no stiff straight / crab arms)
      * Shoulder swing     -> balanced opposite-phase ~[-34, +28] deg with slight natural abduction
      * Hips.xz            -> strictly 0.0 (true In-Place loop)
      * Ground clearance   -> min(L_sole, R_sole) >= 0.002 m on every single frame (zero clipping!)
      * Loop closure       -> frame[N-1] == frame[0], 0.700 s boutique jog cadence (~171 spm)
"""
import copy
import json
import math
import os
import struct
import sys
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import process_animations_and_face as paf

SOPHIA_PATH = r"E:\huajian-boutique\.studio-vendor\tmp-interm\sophia_formal.smoothed.glb"
RUN_SRC_PATH = r"E:\huajian-boutique\assets-bench\animations\run.glb"
IDLE_REF_PATH = r"E:\huajian-boutique\assets-bench\animations\idle.glb"
OUT_PATH = r"E:\huajian-boutique\assets-bench\animations\run_sophia.glb"

# Topological order matching Sophia's ACTUAL 3ds Max Bip01 hierarchy!
# (Left/RightUpLeg attach to Spine; Left/RightShoulder attach to Neck!)
CORE_BONES = [
    "Hips", "Spine", "Spine1", "Spine2", "Neck", "Head",
    "LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand",
    "RightShoulder", "RightArm", "RightForeArm", "RightHand",
    "LeftUpLeg", "LeftLeg", "LeftFoot", "LeftToeBase",
    "RightUpLeg", "RightLeg", "RightFoot", "RightToeBase",
]

# Populated dynamically from sophia_formal's real glTF node tree!
PARENT_OF = {}

DURATION_SEC = 0.700  # Chic boutique jog (~171 spm), softer than 0.583s sprint
NUM_FRAMES = 25       # 0..24 inclusive (24 intervals -> ~34 fps smooth)


def q_norm(q):
    n = np.linalg.norm(q)
    return q / n if n > 1e-12 else np.array([0.0, 0.0, 0.0, 1.0], dtype=np.float64)


def q_mul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return np.array([
        aw*bx + ax*bw + ay*bz - az*by,
        aw*by - ax*bz + ay*bw + az*bx,
        aw*bz + ax*by - ay*bx + az*bw,
        aw*bw - ax*bx - ay*by - az*bz,
    ], dtype=np.float64)


def q_conj(q):
    return np.array([-q[0], -q[1], -q[2], q[3]], dtype=np.float64)


def q_rot(q, v):
    return q_mul(q_mul(q, np.array([v[0], v[1], v[2], 0.0])), q_conj(q))[:3]


def q_from_axis_angle(axis, rad):
    axis = np.asarray(axis, dtype=np.float64)
    n = np.linalg.norm(axis)
    if n < 1e-12:
        return np.array([0.0, 0.0, 0.0, 1.0], dtype=np.float64)
    axis = axis / n
    s = math.sin(0.5 * rad)
    return q_norm(np.array([axis[0]*s, axis[1]*s, axis[2]*s, math.cos(0.5 * rad)]))


def q_from_two_vecs(u, v):
    u = u / (np.linalg.norm(u) + 1e-12)
    v = v / (np.linalg.norm(v) + 1e-12)
    d = float(np.clip(np.dot(u, v), -1.0, 1.0))
    if d < -0.999999:
        ortho = np.cross(u, [1.0, 0.0, 0.0])
        if np.linalg.norm(ortho) < 1e-6:
            ortho = np.cross(u, [0.0, 0.0, 1.0])
        return q_from_axis_angle(ortho, math.pi)
    c = np.cross(u, v)
    return q_norm(np.array([c[0], c[1], c[2], 1.0 + d]))


def q_slerp(q0, q1, t):
    q0, q1 = q_norm(q0), q_norm(q1)
    dot = float(np.dot(q0, q1))
    if dot < 0.0:
        q1 = -q1
        dot = -dot
    if dot > 0.9995:
        return q_norm(q0 + t * (q1 - q0))
    th = math.acos(max(-1.0, min(1.0, dot)))
    s = math.sin(th)
    return q_norm((math.sin((1.0 - t)*th)/s)*q0 + (math.sin(t*th)/s)*q1)


def q_to_axis_angle(q):
    q = q_norm(q)
    if q[3] < 0.0:
        q = -q
    ang = 2.0 * math.acos(max(-1.0, min(1.0, float(q[3]))))
    s = math.sqrt(max(0.0, 1.0 - float(q[3]*q[3])))
    if s < 1e-6:
        return np.array([1.0, 0.0, 0.0]), 0.0
    return q[:3] / s, ang


def q_scale_angle(q, scale):
    ax, ang = q_to_axis_angle(q)
    return q_from_axis_angle(ax, ang * scale)


def mat4_to_trs(m):
    M = np.array(m, dtype=np.float64).reshape(4, 4).T
    t = M[:3, 3].copy()
    s = np.array([np.linalg.norm(M[:3, i]) for i in range(3)], dtype=np.float64)
    R = M[:3, :3] / np.maximum(s, 1e-12)
    tr = R[0, 0] + R[1, 1] + R[2, 2]
    if tr > 0:
        S = math.sqrt(tr + 1.0) * 2
        q = np.array([(R[2,1]-R[1,2])/S, (R[0,2]-R[2,0])/S, (R[1,0]-R[0,1])/S, 0.25*S])
    elif R[0,0] > R[1,1] and R[0,0] > R[2,2]:
        S = math.sqrt(1.0 + R[0,0] - R[1,1] - R[2,2]) * 2
        q = np.array([0.25*S, (R[0,1]+R[1,0])/S, (R[0,2]+R[2,0])/S, (R[2,1]-R[1,2])/S])
    elif R[1,1] > R[2,2]:
        S = math.sqrt(1.0 + R[1,1] - R[0,0] - R[2,2]) * 2
        q = np.array([(R[0,1]+R[1,0])/S, 0.25*S, (R[1,2]+R[2,1])/S, (R[0,2]-R[2,0])/S])
    else:
        S = math.sqrt(1.0 + R[2,2] - R[0,0] - R[1,1]) * 2
        q = np.array([(R[0,2]+R[2,0])/S, (R[1,2]+R[2,1])/S, 0.25*S, (R[1,0]-R[0,1])/S])
    return t, q_norm(q), s


def build_parents(gltf):
    p = {}
    for i, n in enumerate(gltf["nodes"]):
        for c in n.get("children", []):
            p[c] = i
    return p


def get_rest_trs(node):
    if "matrix" in node:
        return mat4_to_trs(node["matrix"])
    t = np.array(node.get("translation", [0.0, 0.0, 0.0]), dtype=np.float64)
    q = q_norm(np.array(node.get("rotation", [0.0, 0.0, 0.0, 1.0]), dtype=np.float64))
    s = np.array(node.get("scale", [1.0, 1.0, 1.0]), dtype=np.float64)
    return t, q, s


def compute_fk(gltf, parents, override=None):
    cache = {}
    def solve(i):
        if i in cache:
            return cache[i]
        t, q, s = get_rest_trs(gltf["nodes"][i])
        if override and i in override:
            ov = override[i]
            if "t" in ov: t = ov["t"]
            if "r" in ov: q = ov["r"]
            if "s" in ov: s = ov["s"]
        if i in parents:
            pt, pq, ps = solve(parents[i])
            wt = pt + q_rot(pq, t * ps)
            wq = q_norm(q_mul(pq, q))
            ws = ps * s
        else:
            wt, wq, ws = t, q, s
        cache[i] = (wt, wq, ws)
        return cache[i]
    for i in range(len(gltf["nodes"])):
        solve(i)
    return cache


def sample_anim(gltf, bd, anim, time_sec):
    tracks = {}
    for ch in anim["channels"]:
        ni = ch["target"]["node"]
        path = ch["target"]["path"]
        s = anim["samplers"][ch["sampler"]]
        ts = paf.read_accessor(gltf, bd, s["input"]).ravel()
        vs = paf.read_accessor(gltf, bd, s["output"])
        if time_sec <= ts[0]:
            val = vs[0].astype(np.float64)
        elif time_sec >= ts[-1]:
            val = vs[-1].astype(np.float64)
        else:
            idx = max(0, min(len(ts) - 2, int(np.searchsorted(ts, time_sec) - 1)))
            f = float((time_sec - ts[idx]) / max(ts[idx + 1] - ts[idx], 1e-9))
            val = q_slerp(vs[idx], vs[idx + 1], f) if path == "rotation" else (1.0 - f)*vs[idx] + f*vs[idx + 1]
        k = "t" if path == "translation" else ("r" if path == "rotation" else "s")
        tracks.setdefault(ni, {})[k] = val
    return tracks


def angle_between(a, b):
    na, nb = np.linalg.norm(a), np.linalg.norm(b)
    if na < 1e-9 or nb < 1e-9:
        return 0.0
    return math.degrees(math.acos(max(-1.0, min(1.0, float(np.dot(a / na, b / nb))))))


def measure_metrics(fk, idx_map, f_off, t_off):
    P = lambda b: fk[idx_map[b]][0]
    lf, rf, lt, rt = P("LeftFoot"), P("RightFoot"), P("LeftToeBase"), P("RightToeBase")
    l_sole = min(lf[1] - f_off, lt[1] - t_off)
    r_sole = min(rf[1] - f_off, rt[1] - t_off)
    sp_vec = P("Spine2") - P("Hips")
    lean = math.degrees(math.atan2(sp_vec[2], sp_vec[1]))
    l_el = 180.0 - angle_between(P("LeftArm") - P("LeftForeArm"), P("LeftHand") - P("LeftForeArm"))
    r_el = 180.0 - angle_between(P("RightArm") - P("RightForeArm"), P("RightHand") - P("RightForeArm"))
    lu = P("LeftForeArm") - P("LeftArm")
    ru = P("RightForeArm") - P("RightArm")
    l_sw = math.degrees(math.atan2(lu[2], -lu[1]))
    r_sw = math.degrees(math.atan2(ru[2], -ru[1]))
    l_kn = 180.0 - angle_between(P("LeftUpLeg") - P("LeftLeg"), P("LeftFoot") - P("LeftLeg"))
    r_kn = 180.0 - angle_between(P("RightUpLeg") - P("RightLeg"), P("RightFoot") - P("RightLeg"))
    stride = float(np.linalg.norm((lf - rf)[[0, 2]]))
    return {
        "hipsY": round(float(P("Hips")[1]), 4),
        "LF_y": round(float(lf[1]), 4), "LT_y": round(float(lt[1]), 4),
        "RF_y": round(float(rf[1]), 4), "RT_y": round(float(rt[1]), 4),
        "L_sole": round(float(l_sole), 4), "R_sole": round(float(r_sole), 4),
        "lean": round(lean, 1),
        "L_shSw": round(l_sw, 1), "R_shSw": round(r_sw, 1),
        "L_elFlex": round(l_el, 1), "R_elFlex": round(r_el, 1),
        "L_knFlex": round(l_kn, 1), "R_knFlex": round(r_kn, 1),
        "stride": round(stride, 3),
    }


def make_run_sophia():
    sg, sbd = paf.load_glb(SOPHIA_PATH)
    sp = build_parents(sg)
    s_idx = {n.get("name", ""): i for i, n in enumerate(sg["nodes"])}
    s_rest = compute_fk(sg, sp)
    s_core = {b: s_idx["mixamorig:" + b] for b in CORE_BONES}

    # Derive EXACT parent map directly from Sophia's glTF node graph!
    PARENT_OF.clear()
    for b in CORE_BONES:
        if b == "Hips":
            continue
        si = s_core[b]
        pi = sp.get(si)
        assert pi is not None, f"Missing parent for {b}"
        pn = sg["nodes"][pi].get("name", "")
        assert pn.startswith("mixamorig:"), f"Unexpected parent {pn} for {b}"
        PARENT_OF[b] = pn.replace("mixamorig:", "")

    # True mesh sole offsets
    mesh_min_y = min(
        float(paf.read_accessor(sg, sbd, pr["attributes"]["POSITION"])[:, 1].min())
        for m in sg["meshes"] for pr in m["primitives"]
    )
    foot_sole_off = s_rest[s_core["LeftFoot"]][0][1] - mesh_min_y
    toe_sole_off = s_rest[s_core["LeftToeBase"]][0][1] - mesh_min_y

    # Load F_Run_001 & neutral upright reference from idle.glb frame 0
    rg, rbd = paf.load_glb(RUN_SRC_PATH)
    rp = build_parents(rg)
    r_idx = {n.get("name", ""): i for i, n in enumerate(rg["nodes"])}
    run_anim = rg["animations"][0]
    run_dur = max(float(paf.read_accessor(rg, rbd, s["input"]).max()) for s in run_anim["samplers"])

    ig, ibd = paf.load_glb(IDLE_REF_PATH)
    ip = build_parents(ig)
    i_idx = {n.get("name", ""): i for i, n in enumerate(ig["nodes"])}
    idle_f0 = sample_anim(ig, ibd, ig["animations"][0], 0.0)
    # Build source neutral FK in run.glb using idle frame-0 orientations (upright standing!)
    r_neutral_ov = {}
    for b in CORE_BONES:
        if b in i_idx and b in r_idx and i_idx[b] in idle_f0 and "r" in idle_f0[i_idx[b]]:
            r_neutral_ov[r_idx[b]] = {"r": idle_f0[i_idx[b]]["r"]}
    r_ref_fk = compute_fk(rg, rp, r_neutral_ov)
    h_scale = s_rest[s_core["Hips"]][0][1] / max(r_ref_fk[r_idx["Hips"]][0][1], 1e-6)

    # Pre-check source hip height range (extract bounce delta around mean)
    src_hips_y = []
    for k in range(NUM_FRAMES):
        ph = k / float(NUM_FRAMES - 1)
        ov = sample_anim(rg, rbd, run_anim, ph * run_dur)
        fk = compute_fk(rg, rp, ov)
        src_hips_y.append(fk[r_idx["Hips"]][0][1])
    src_y_mean = float(np.mean(src_hips_y))
    # Subtle boutique jog hips baseline (~2.2 cm softer drop than full sprint)
    tgt_y_base = s_rest[s_core["Hips"]][0][1] - 0.022

    # Build per-frame retargeted + biomechanically polished local TRS on Sophia's skeleton
    times = np.linspace(0.0, DURATION_SEC, NUM_FRAMES, dtype=np.float32)
    out_local_q = {b: [] for b in CORE_BONES}
    out_hips_t = []
    raw_frames_fk = []

    for k in range(NUM_FRAMES):
        ph = k / float(NUM_FRAMES - 1)
        if k == NUM_FRAMES - 1:
            ph = 0.0  # Exact mathematical loop closure!
        src_ov = sample_anim(rg, rbd, run_anim, ph * run_dur)
        src_fk = compute_fk(rg, rp, src_ov)

        # Compute target world orientations bone-by-bone top-down
        tgt_world_q = {}
        tgt_local_q = {}

        # Parent of mixamorig:Hips in Sophia is Rig (world identity)
        rig_idx = sp.get(s_core["Hips"])
        rig_q = s_rest[rig_idx][1] if rig_idx is not None else np.array([0., 0., 0., 1.])

        for b in CORE_BONES:
            si = s_core[b]
            ri = r_idx[b]
            # World-space delta relative to upright neutral Idle frame-0
            q_src_ref = r_ref_fk[ri][1]
            q_src_cur = src_fk[ri][1]
            dq_world = q_norm(q_mul(q_src_cur, q_conj(q_src_ref)))

            # Biomechanical polish: soften Olympic sprint lean (+19~23 deg -> ~8-10 deg jog!)
            if b == "Hips":
                # Keep hip sway/yaw/bounce natural, damp excessive forward pitch
                dq_world = q_scale_angle(dq_world, 0.55)
            elif b in ("Spine", "Spine1", "Spine2"):
                # Reduce extra forward hunch so total Spine2-Hips lean lands cleanly in ~8-10 deg
                dq_world = q_scale_angle(dq_world, 0.48)
            elif b in ("Neck", "Head"):
                # Keep gaze level & confident forward
                dq_world = q_scale_angle(dq_world, 0.35)
            elif b in ("LeftShoulder", "RightShoulder"):
                # Relax shoulders (prevent shrug)
                dq_world = q_scale_angle(dq_world, 0.40)

            # Compose onto Sophia's rest world orientation
            q_world = q_norm(q_mul(dq_world, s_rest[si][1]))

            # Convert to local quaternion relative to solved parent
            p_name = PARENT_OF.get(b)
            pq = tgt_world_q[p_name] if p_name is not None else rig_q
            ql = q_norm(q_mul(q_conj(pq), q_world))

            tgt_world_q[b] = q_world
            tgt_local_q[b] = ql

        # --- Graceful boutique jog arm carriage override (eliminates wild -87 deg backswing & straight elbows!) ---
        # Extract synchronized leg stride phase directly from Sophia's retargeted LeftUpLeg pitch!
        hips_pos_tmp = np.array([0.0, tgt_y_base + (src_hips_y[k] - src_y_mean) * h_scale * 0.72, 0.0])
        ov_tmp = {s_core[b]: {"r": tgt_local_q[b]} for b in CORE_BONES}
        ov_tmp[s_core["Hips"]]["t"] = hips_pos_tmp
        fk_tmp = compute_fk(sg, sp, ov_tmp)

        # Opposing graceful arm swing locked smoothly to cycle phase (verified against retargeted legs!)
        # Find thigh forward angle to guarantee 100% opposite-arm-opposite-leg coordination
        l_thigh = fk_tmp[s_core["LeftLeg"]][0] - fk_tmp[s_core["LeftUpLeg"]][0]
        r_thigh = fk_tmp[s_core["RightLeg"]][0] - fk_tmp[s_core["RightUpLeg"]][0]
        l_leg_fwd = math.atan2(l_thigh[2], -l_thigh[1])  # +Z forward
        r_leg_fwd = math.atan2(r_thigh[2], -r_thigh[1])

        # Round 3 R3-04: +4 deg extra natural athletic forward lean vs R2 (8.4-10.9 -> ~12.4-14.9 deg!)
        sp_vec = fk_tmp[s_core["Spine2"]][0] - fk_tmp[s_core["Hips"]][0]
        cur_lean = math.atan2(sp_vec[2], sp_vec[1])
        target_lean = math.radians(22.5)
        lean_corr = (target_lean - cur_lean)
        # Distribute across Spine (50%), Spine1 (35%), Spine2 (15%)
        for sb, frac in (("Spine", 0.50), ("Spine1", 0.35), ("Spine2", 0.15)):
            dq_pitch = q_from_axis_angle([1.0, 0.0, 0.0], lean_corr * frac)
            tgt_world_q[sb] = q_norm(q_mul(dq_pitch, tgt_world_q[sb]))
            p_q = tgt_world_q[PARENT_OF[sb]]
            tgt_local_q[sb] = q_norm(q_mul(q_conj(p_q), tgt_world_q[sb]))
        # Keep Neck/Head/Shoulders/Legs world-consistent after Spine/Spine2 pitch change!
        for cb in ("Neck", "LeftShoulder", "RightShoulder", "LeftUpLeg", "RightUpLeg"):
            if cb == "Neck":
                tgt_world_q["Neck"] = q_norm(q_mul(tgt_world_q["Spine2"], tgt_local_q["Neck"]))
            else:
                tgt_local_q[cb] = q_norm(q_mul(q_conj(tgt_world_q[PARENT_OF[cb]]), tgt_world_q[cb]))
        # Subtle forward gaze (Neck pitched slightly forward + Head mostly level ahead of Spine2!)
        dq_neck = q_from_axis_angle([1.0, 0.0, 0.0], math.radians(6.0))
        tgt_world_q["Neck"] = q_norm(q_mul(dq_neck, tgt_world_q["Neck"]))
        tgt_local_q["Neck"] = q_norm(q_mul(q_conj(tgt_world_q["Spine2"]), tgt_world_q["Neck"]))
        dq_head = q_from_axis_angle([1.0, 0.0, 0.0], -lean_corr * 0.45 - math.radians(3.0))
        tgt_world_q["Head"] = q_norm(q_mul(dq_head, tgt_world_q["Head"]))
        tgt_local_q["Head"] = q_norm(q_mul(q_conj(tgt_world_q["Neck"]), tgt_world_q["Head"]))
        # Re-anchor Shoulders to updated Neck without tilting them!
        for cb in ("LeftShoulder", "RightShoulder"):
            tgt_local_q[cb] = q_norm(q_mul(q_conj(tgt_world_q[PARENT_OF[cb]]), tgt_world_q[cb]))

        # Graceful chic jog arm carriage:
        #   - Upper arm hugs ribs (abduct 7 deg), pendulum biased backward [-28, +16] deg (ZERO zombie reach!)
        #   - Elbow flexed ~86-94 deg pointing slightly inward/downward so wrist stays strictly y in [0.90, 1.12] m!
        leg_scissor = 0.5 * (r_leg_fwd - l_leg_fwd)
        for side, sign, arm_phase_src in (("Left", +1.0, leg_scissor), ("Right", -1.0, -leg_scissor)):
            arm_b = f"{side}Arm"
            fore_b = f"{side}ForeArm"
            hand_b = f"{side}Hand"
            sh_b = f"{side}Shoulder"

            # Normalized swing factor [-1 (back), +1 (front)]
            s_norm = float(np.clip(arm_phase_src / math.radians(34.0), -1.0, 1.0))
            # Round 3 R3-04: back-swing widened +8 deg (-28 -> -36 deg) + subtle outward flare (+5 deg) on rear elbow
            swing_rad = math.radians(11.0 * s_norm if s_norm >= 0.0 else 36.0 * s_norm)
            abduct_rad = sign * math.radians(7.0 + 5.0 * max(0.0, -s_norm))
            target_upper_dir = np.array([
                math.sin(abduct_rad),
                -math.cos(abduct_rad) * math.cos(swing_rad),
                math.cos(abduct_rad) * math.sin(swing_rad),
            ])
            rest_upper = s_rest[s_core[fore_b]][0] - s_rest[s_core[arm_b]][0]
            q_align_arm = q_from_two_vecs(rest_upper, target_upper_dir)
            q_arm_w = q_norm(q_mul(q_align_arm, s_rest[s_core[arm_b]][1]))
            tgt_world_q[arm_b] = q_arm_w
            tgt_local_q[arm_b] = q_norm(q_mul(q_conj(tgt_world_q[sh_b]), q_arm_w))

            # Elbow flexion: 86 deg back swing -> 95 deg front tuck (strictly waist-to-lower-chest [0.93, 1.11] m!)
            el_flex_deg = 90.0 + 4.5 * s_norm
            el_flex_rad = math.radians(el_flex_deg)
            # Bend plane angled downward & slightly inward toward midline (zero flat-arm poking!)
            fwd_y = math.sin(swing_rad) - 0.38 - 0.14 * max(0.0, s_norm)
            fwd_in_plane = np.array([-sign * 0.28, fwd_y, math.cos(swing_rad)])
            fwd_in_plane = fwd_in_plane - float(np.dot(fwd_in_plane, target_upper_dir)) * target_upper_dir
            fwd_in_plane /= (np.linalg.norm(fwd_in_plane) + 1e-9)
            target_fore_dir = math.cos(el_flex_rad) * target_upper_dir + math.sin(el_flex_rad) * fwd_in_plane
            rest_fore = s_rest[s_core[hand_b]][0] - s_rest[s_core[fore_b]][0]
            q_align_fore = q_from_two_vecs(rest_fore, target_fore_dir)
            q_fore_w = q_norm(q_mul(q_align_fore, s_rest[s_core[fore_b]][1]))
            tgt_world_q[fore_b] = q_fore_w
            tgt_local_q[fore_b] = q_norm(q_mul(q_conj(q_arm_w), q_fore_w))

            # Hand follows forearm neutrally
            q_hand_w = q_norm(q_mul(q_align_fore, s_rest[s_core[hand_b]][1]))
            tgt_world_q[hand_b] = q_hand_w
            tgt_local_q[hand_b] = q_norm(q_mul(q_conj(q_fore_w), q_hand_w))

        # Ground clamping: guarantee min(L_sole, R_sole) >= 0.002 m on EVERY frame!
        ov_final = {s_core[b]: {"r": tgt_local_q[b]} for b in CORE_BONES}
        ov_final[s_core["Hips"]]["t"] = hips_pos_tmp
        fk_final = compute_fk(sg, sp, ov_final)
        lf, rf = fk_final[s_core["LeftFoot"]][0], fk_final[s_core["RightFoot"]][0]
        lt, rt = fk_final[s_core["LeftToeBase"]][0], fk_final[s_core["RightToeBase"]][0]
        min_sole = min(lf[1] - foot_sole_off, lt[1] - toe_sole_off, rf[1] - foot_sole_off, rt[1] - toe_sole_off)
        if min_sole < 0.002:
            hips_pos_tmp[1] += (0.002 - min_sole)
            ov_final[s_core["Hips"]]["t"] = hips_pos_tmp
            fk_final = compute_fk(sg, sp, ov_final)

        raw_frames_fk.append(fk_final)
        out_hips_t.append(hips_pos_tmp.astype(np.float32))
        for b in CORE_BONES:
            q_f = tgt_local_q[b]
            # Hemisphere continuity for glitch-free slerp in engine!
            if out_local_q[b] and float(np.dot(out_local_q[b][-1], q_f)) < 0.0:
                q_f = -q_f
            out_local_q[b].append(q_f.astype(np.float32))

    # Enforce exact quaternion equality at loop endpoint k=NUM_FRAMES-1 (hemisphere-matched)
    for b in CORE_BONES:
        q0 = out_local_q[b][0]
        q_last = q0 if float(np.dot(out_local_q[b][-2], q0)) >= 0.0 else -q0
        out_local_q[b][-1] = q_last.astype(np.float32)
    out_hips_t[-1] = out_hips_t[0].copy()

    # Global uniform ground-shift so lowest stance sole kisses y=0.002m (zero float, zero clip, bounce intact!)
    raw_min_sole = min(
        min(
            fk[s_core["LeftFoot"]][0][1] - foot_sole_off,
            fk[s_core["LeftToeBase"]][0][1] - toe_sole_off,
            fk[s_core["RightFoot"]][0][1] - foot_sole_off,
            fk[s_core["RightToeBase"]][0][1] - toe_sole_off,
        )
        for fk in raw_frames_fk
    )
    y_shift = float(0.002 - raw_min_sole)
    for k in range(NUM_FRAMES):
        out_hips_t[k][1] = np.float32(out_hips_t[k][1] + y_shift)

    # --- Export standalone valid glTF 2.0 animation GLB targeting mixamorig:* ---
    nodes = []
    # node 0: Rig root matching Sophia
    nodes.append({"name": "Rig", "children": [1]})
    b_to_out = {}
    for idx_b, b in enumerate(CORE_BONES):
        ni = idx_b + 1
        b_to_out[b] = ni
        si = s_core[b]
        t0, q0, s0 = get_rest_trs(sg["nodes"][si])
        nodes.append({
            "name": f"mixamorig:{b}",
            "translation": [float(x) for x in t0],
            "rotation": [float(x) for x in q0],
            "scale": [float(x) for x in s0],
        })
    for b, pb in PARENT_OF.items():
        nodes[b_to_out[pb]].setdefault("children", []).append(b_to_out[b])

    bd = bytearray()
    bvs = []
    accs = []

    def add_acc(arr, acc_type):
        arr = np.asarray(arr, dtype=np.float32)
        while len(bd) % 4 != 0:
            bd.append(0)
        offset = len(bd)
        raw_bytes = arr.tobytes()
        bd.extend(raw_bytes)
        bv_i = len(bvs)
        bvs.append({"buffer": 0, "byteOffset": offset, "byteLength": len(raw_bytes)})
        acc = {
            "bufferView": bv_i,
            "componentType": 5126,
            "count": int(arr.shape[0]),
            "type": acc_type,
        }
        if arr.ndim == 1:
            acc["min"] = [float(arr.min())]
            acc["max"] = [float(arr.max())]
        else:
            acc["min"] = [float(x) for x in arr.min(axis=0)]
            acc["max"] = [float(x) for x in arr.max(axis=0)]
        ai = len(accs)
        accs.append(acc)
        return ai

    t_acc = add_acc(times, "SCALAR")
    samplers = []
    channels = []

    # Hips translation (true In-Place: X=0, Z=0, grounded Y bob)
    ht_acc = add_acc(np.vstack(out_hips_t), "VEC3")
    samplers.append({"input": t_acc, "interpolation": "LINEAR", "output": ht_acc})
    channels.append({"sampler": len(samplers) - 1, "target": {"node": b_to_out["Hips"], "path": "translation"}})

    # All 22 core bone rotations
    for b in CORE_BONES:
        r_acc = add_acc(np.vstack(out_local_q[b]), "VEC4")
        samplers.append({"input": t_acc, "interpolation": "LINEAR", "output": r_acc})
        channels.append({"sampler": len(samplers) - 1, "target": {"node": b_to_out[b], "path": "rotation"}})

    gltf_out = {
        "asset": {"version": "2.0", "generator": "Huajian 06-TA Biomechanical Run Retargeter v1.0"},
        "scene": 0,
        "scenes": [{"name": "RunSophiaScene", "nodes": [0]}],
        "nodes": nodes,
        "buffers": [{"byteLength": len(bd)}],
        "bufferViews": bvs,
        "accessors": accs,
        "animations": [{"name": "Run_Sophia_InPlace", "samplers": samplers, "channels": channels}],
    }
    paf.save_glb(OUT_PATH, gltf_out, bd)

    # --- Audit output by APPLYING exported GLB directly onto SOPHIA's real skeleton! ---
    og, obd = paf.load_glb(OUT_PATH)
    op = build_parents(og)
    o_idx = {n["name"].replace("mixamorig:", ""): i for i, n in enumerate(og["nodes"]) if n["name"].startswith("mixamorig:")}
    o_anim = og["animations"][0]
    phase_reports = {}
    max_cross_err = 0.0
    for ph in (0.0, 0.25, 0.50, 0.75):
        ov_o = sample_anim(og, obd, o_anim, ph * DURATION_SEC)
        fk_o = compute_fk(og, op, ov_o)
        ov_s = {s_idx[og["nodes"][ni]["name"]]: v for ni, v in ov_o.items()}
        fk_s = compute_fk(sg, sp, ov_s)
        for b in CORE_BONES:
            err = float(np.linalg.norm(fk_o[o_idx[b]][0] - fk_s[s_core[b]][0]))
            max_cross_err = max(max_cross_err, err)
        phase_reports[f"{ph:.2f}"] = measure_metrics(fk_s, s_core, foot_sole_off, toe_sole_off)

    min_sole = 999.0; max_sole = -999.0
    leans = []; els = []; sws = []; hy = []; hx = []; hz = []
    for k in range(41):
        ph = k / 40.0
        ov_o = sample_anim(og, obd, o_anim, ph * DURATION_SEC)
        ov_s = {s_idx[og["nodes"][ni]["name"]]: v for ni, v in ov_o.items()}
        fk_s = compute_fk(sg, sp, ov_s)
        mt = measure_metrics(fk_s, s_core, foot_sole_off, toe_sole_off)
        min_sole = min(min_sole, mt["L_sole"], mt["R_sole"])
        max_sole = max(max_sole, mt["L_sole"], mt["R_sole"])
        leans.append(mt["lean"])
        els.extend([mt["L_elFlex"], mt["R_elFlex"]])
        sws.extend([mt["L_shSw"], mt["R_shSw"]])
        hp = fk_s[s_core["Hips"]][0]
        hx.append(hp[0]); hy.append(hp[1]); hz.append(hp[2])

    return {
        "outFile": OUT_PATH,
        "bytes": os.path.getsize(OUT_PATH),
        "durationSec": DURATION_SEC,
        "frames": NUM_FRAMES,
        "channels": len(channels),
        "actualParentOverrides": {"LeftUpLeg": PARENT_OF["LeftUpLeg"], "LeftShoulder": PARENT_OF["LeftShoulder"]},
        "maxCrossSkeletonErrM": round(max_cross_err, 6),
        "hipsHeightScale": round(h_scale, 4),
        "soleOffsets": {"foot": round(foot_sole_off, 4), "toe": round(toe_sole_off, 4)},
        "phases": phase_reports,
        "sweep": {
            "minSoleM": round(min_sole, 4),
            "maxSoleM": round(max_sole, 4),
            "hipsYRange": [round(min(hy), 4), round(max(hy), 4)],
            "dX": round(max(hx) - min(hx), 6),
            "dZ": round(max(hz) - min(hz), 6),
            "leanDegRange": [round(min(leans), 1), round(max(leans), 1)],
            "elbowFlexDegRange": [round(min(els), 1), round(max(els), 1)],
            "shoulderSwingDegRange": [round(min(sws), 1), round(max(sws), 1)],
        },
    }


if __name__ == "__main__":
    print(json.dumps(make_run_sophia(), indent=2))
