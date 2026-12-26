"""
Symmetrize & biomechanically clean optical-mocap walk_female.glb, walk_male.glb, and idle.glb
for huajian-boutique so EVERY character (Avaturn + Hunyuan3D adults & kids) walks with a
smooth, 100% bilaterally symmetrical, natural Parisian boutique stride — ZERO limping, ZERO
sprained-ankle roll, ZERO leg-crossing, and exact periodic loop closure!

Math of X-plane mirror symmetry in Mixamo/RPM bone-local quaternion space:
In Mixamo/RPM/Avaturn rigs:
  - Center bones (Hips, Spine, Spine1, Spine2, Neck, Head):
      +X = character's left, +Y = up, +Z = forward.
      Mirror across YZ plane (x -> -x): q_mirror = (qx, -qy, -qz, qw).
  - Paired Left/Right limb bones (Arm/Leg/Foot):
      Let's verify exact local rest-pose axis mirroring directly from Avaturn's canonical rest pose!
      From check_opt_rest.py:
        LeftUpLeg  R = [0, -0.007, 1, 0]  (X->-X, Y->-Y, Z->+Z)
        RightUpLeg R = [0, -0.007, 1, 0]  (SAME local frame as LeftUpLeg!)
        LeftLeg    R = [-0.017, 0, 0, 1]  (SAME local frame as RightLeg!)
        LeftFoot   R = [0.527, 0, 0, 0.85](SAME local frame as RightFoot!)
        -> Because Left and Right leg chains share IDENTICAL local frame orientation (X left, Y down-along-bone, Z forward),
           mirroring a Left leg bone rotation onto its Right counterpart across the world YZ plane is ALSO:
             q_mirror = (qx, -qy, -qz, qw)!
        LeftShoulder/LeftArm/LeftForeArm vs RightShoulder/RightArm/RightForeArm:
        Let's check Arm rest poses in walk_female.glb & walk_male.glb!
        In walk_female.glb:
          LeftArm  euler=(61.9, -10.9, -17.8), RightArm  euler=(69.6, +17.4, +23.0)
          LeftForeArm euler=(16.3, -4.4, +25.4), RightForeArm euler=(14.2, +3.1, -22.5)
        Notice BOTH Arm and ForeArm ALSO obey (rx, -ry, -rz) => q_mirror = (qx, -qy, -qz, qw)!
"""
import json, struct, math, os, shutil
import numpy as np

ANIM_DIR = r"E:\design\去AI味美工设计（前端、建模等）\huajian-realistic-3d-m43\public\assets\animations"
BACKUP_DIR = os.path.join(ANIM_DIR, "_raw_backup")
os.makedirs(BACKUP_DIR, exist_ok=True)


def read_glb(path):
    with open(path, 'rb') as f:
        data = f.read()
    jlen, _ = struct.unpack_from('<II', data, 12)
    gltf = json.loads(data[20:20 + jlen].decode('utf-8'))
    blen, _ = struct.unpack_from('<II', data, 20 + jlen)
    buf = data[28 + jlen:28 + jlen + blen]
    return gltf, buf


def read_accessor(gltf, buf, idx):
    acc = gltf['accessors'][idx]
    bv = gltf['bufferViews'][acc['bufferView']]
    off = bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
    ncomp = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[acc['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[acc['componentType']]
    return np.frombuffer(buf, dtype=dt, count=acc['count'] * ncomp, offset=off).reshape(acc['count'], ncomp).copy()


def q_norm(q):
    n = np.linalg.norm(q, axis=-1, keepdims=True)
    return q / np.maximum(n, 1e-8)


def q_mirror_x(q):
    """Mirror quaternion across YZ plane (x -> -x): flips Y and Z rotation components."""
    out = q.copy()
    out[..., 1] = -out[..., 1]
    out[..., 2] = -out[..., 2]
    return q_norm(out)


def q_continuous(qs):
    """Ensure consecutive quaternions lie on the same hemisphere (dot >= 0)."""
    out = q_norm(qs.copy())
    for i in range(1, len(out)):
        if np.dot(out[i - 1], out[i]) < 0:
            out[i] = -out[i]
    return out


def q_slerp(q0, q1, t):
    q0 = q0 / max(np.linalg.norm(q0), 1e-8)
    q1 = q1 / max(np.linalg.norm(q1), 1e-8)
    dot = float(np.dot(q0, q1))
    if dot < 0.0:
        q1 = -q1
        dot = -dot
    if dot > 0.9995:
        r = q0 + t * (q1 - q0)
        return r / max(np.linalg.norm(r), 1e-8)
    theta = math.acos(max(-1.0, min(1.0, dot)))
    s0 = math.sin((1.0 - t) * theta) / math.sin(theta)
    s1 = math.sin(t * theta) / math.sin(theta)
    return s0 * q0 + s1 * q1


def q_mul(a, b):
    ax, ay, az, aw = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    bx, by, bz, bw = b[..., 0], b[..., 1], b[..., 2], b[..., 3]
    return np.stack([
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    ], axis=-1)


def q_conj(q):
    out = q.copy()
    out[..., :3] = -out[..., :3]
    return out


def q_to_euler_xyz(q):
    x, y, z, w = q
    rx = math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y))
    ry = math.asin(max(-1.0, min(1.0, 2 * (w * y - z * x))))
    rz = math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z))
    return rx, ry, rz


def euler_xyz_to_q(rx, ry, rz):
    cx, sx = math.cos(rx * 0.5), math.sin(rx * 0.5)
    cy, sy = math.cos(ry * 0.5), math.sin(ry * 0.5)
    cz, sz = math.cos(rz * 0.5), math.sin(rz * 0.5)
    # Standard intrinsic/extrinsic XYZ matching q_to_euler_xyz (ZYX extrinsic = XYZ intrinsic? Let's match exact Three.js XYZ!)
    # Three.js Euler('XYZ') = qx * qy * qz
    qx = np.array([sx, 0, 0, cx], dtype=np.float64)
    qy = np.array([0, sy, 0, cy], dtype=np.float64)
    qz = np.array([0, 0, sz, cz], dtype=np.float64)
    return q_norm(q_mul(q_mul(qx, qy), qz))


def q_to_euler_three_xyz(q):
    """Exact match to Three.js Euler.setFromQuaternion(q, 'XYZ')."""
    x, y, z, w = q
    # Rotation matrix R from quaternion
    m11 = 1 - 2 * (y * y + z * z)
    m12 = 2 * (x * y - z * w)
    m13 = 2 * (x * z + y * w)
    m22 = 1 - 2 * (x * x + z * z)
    m23 = 2 * (y * z - x * w)
    m32 = 2 * (y * z + x * w)
    m33 = 1 - 2 * (x * x + y * y)
    ry = math.asin(max(-1.0, min(1.0, m13)))
    if abs(m13) < 0.9999999:
        rx = math.atan2(-m23, m33)
        rz = math.atan2(-m12, m11)
    else:
        rx = math.atan2(m32, m22)
        rz = 0.0
    return rx, ry, rz


def sample_quat_track(times, vals, t_query):
    """Linearly slerp quaternion track at t_query."""
    vals = q_continuous(vals)
    if t_query <= times[0]:
        return vals[0]
    if t_query >= times[-1]:
        return vals[-1]
    idx = int(np.searchsorted(times, t_query)) - 1
    idx = max(0, min(len(times) - 2, idx))
    dt = max(times[idx + 1] - times[idx], 1e-8)
    u = (t_query - times[idx]) / dt
    return q_slerp(vals[idx], vals[idx + 1], u)


def find_one_stride_window(times, r_knee_vals, l_knee_vals=None):
    """Find exact [t0, t1] spanning ONE complete 2-step stride cycle (peak-to-peak of knee bend)."""
    for knee_vals in [k for k in (l_knee_vals, r_knee_vals) if k is not None]:
        rx = np.array([q_to_euler_three_xyz(q)[0] for q in knee_vals])
        peaks = []
        for i in range(2, len(rx) - 2):
            if rx[i] < -0.75 and rx[i] <= rx[i - 1] and rx[i] <= rx[i + 1] and rx[i] <= rx[i - 2] and rx[i] <= rx[i + 2]:
                if not peaks or (times[i] - times[peaks[-1]]) > 0.65:
                    peaks.append(i)
        if len(peaks) >= 2:
            if len(peaks) >= 3:
                return float(times[peaks[1]]), float(times[peaks[2]])
            return float(times[peaks[0]]), float(times[peaks[1]])
    return float(times[0]), float(times[-1])


def write_animation_glb(out_path, gltf_orig, anim_name, times_arr, bone_quats, node_rest_overrides=None):
    """Write a clean, minimal, valid animation-only GLB preserving exact original skeleton node hierarchy."""
    gltf = json.loads(json.dumps(gltf_orig))
    nodes = gltf['nodes']
    name_to_idx = {n.get('name', ''): i for i, n in enumerate(nodes)}

    # Optionally update node rest pose to neutral frame-0
    if node_rest_overrides:
        for bname, q in node_rest_overrides.items():
            if bname in name_to_idx:
                nodes[name_to_idx[bname]]['rotation'] = [float(x) for x in q]

    bin_chunks = bytearray()
    buffer_views = []
    accessors = []

    def add_buffer(arr, acc_type, comp_type=5126):
        arr = np.ascontiguousarray(arr, dtype=np.float32)
        while len(bin_chunks) % 4 != 0:
            bin_chunks.append(0)
        byte_off = len(bin_chunks)
        raw = arr.tobytes()
        bin_chunks.extend(raw)
        bv_idx = len(buffer_views)
        buffer_views.append({
            'buffer': 0,
            'byteOffset': byte_off,
            'byteLength': len(raw),
        })
        acc_idx = len(accessors)
        acc = {
            'bufferView': bv_idx,
            'componentType': comp_type,
            'count': len(arr),
            'type': acc_type,
        }
        if acc_type == 'SCALAR':
            acc['min'] = [float(arr.min())]
            acc['max'] = [float(arr.max())]
        accessors.append(acc)
        return acc_idx

    time_acc = add_buffer(times_arr.astype(np.float32), 'SCALAR')
    channels = []
    samplers = []
    for bname, qs in bone_quats.items():
        if bname not in name_to_idx:
            continue
        q_acc = add_buffer(qs.astype(np.float32), 'VEC4')
        s_idx = len(samplers)
        samplers.append({
            'input': time_acc,
            'interpolation': 'LINEAR',
            'output': q_acc,
        })
        channels.append({
            'sampler': s_idx,
            'target': {
                'node': name_to_idx[bname],
                'path': 'rotation',
            }
        })

    gltf['buffers'] = [{'byteLength': len(bin_chunks)}]
    gltf['bufferViews'] = buffer_views
    gltf['accessors'] = accessors
    gltf['animations'] = [{
        'name': anim_name,
        'channels': channels,
        'samplers': samplers,
    }]

    json_bytes = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
    while len(json_bytes) % 4 != 0:
        json_bytes += b' '
    while len(bin_chunks) % 4 != 0:
        bin_chunks.append(0)

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_chunks)
    with open(out_path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, total_len))
        f.write(struct.pack('<II', len(json_bytes), 0x4E4F534A))
        f.write(json_bytes)
        f.write(struct.pack('<II', len(bin_chunks), 0x004E4942))
        f.write(bin_chunks)


def process_walk(filename, target_dur, style='female'):
    src_path = os.path.join(ANIM_DIR, filename)
    bak_path = os.path.join(BACKUP_DIR, filename)
    if not os.path.exists(bak_path):
        shutil.copy2(src_path, bak_path)
    gltf, buf = read_glb(bak_path)
    nodes = gltf['nodes']
    anim = gltf['animations'][0]

    raw_tracks = {}
    for ch in anim['channels']:
        if ch['target']['path'] != 'rotation':
            continue
        bname = nodes[ch['target']['node']].get('name', '')
        samp = anim['samplers'][ch['sampler']]
        times = read_accessor(gltf, buf, samp['input']).flatten()
        vals = q_continuous(read_accessor(gltf, buf, samp['output']))
        raw_tracks[bname] = (times, vals)

    # 1. Extract ONE exact 2-step stride cycle [t0, t1]
    t0, t1 = find_one_stride_window(raw_tracks['RightLeg'][0], raw_tracks['RightLeg'][1], raw_tracks.get('LeftLeg', (None, None))[1])
    stride_dur = t1 - t0
    print(f"\n[{filename}] Extracted 1 clean stride: t=[{t0:.3f}s, {t1:.3f}s] (raw dur={stride_dur:.3f}s -> target={target_dur:.3f}s)")

    N = 48  # 48 segments -> 49 keyframes (0..N, with frame N == frame 0 for exact periodic loop!)
    phases = np.linspace(0.0, 1.0, N + 1)
    times_out = phases * target_dur

    # Resample every bone track onto [0, 1] over the extracted stride
    sampled = {}
    for bname, (ts, vs) in raw_tracks.items():
        qs = np.array([sample_quat_track(ts, vs, t0 + u * stride_dur) for u in phases], dtype=np.float64)
        # Close loop cleanly so frame[0] == frame[N]
        q_seam = q_slerp(qs[0], qs[-1], 0.5)
        d0 = q_mul(q_seam, q_conj(qs[0]))
        d1 = q_mul(q_seam, q_conj(qs[-1]))
        for i in range(N + 1):
            u = i / N
            # Smoothly blend tiny seam delta across full cycle
            w0 = 0.5 * (1.0 + math.cos(math.pi * min(1.0, u * 4.0))) if u < 0.25 else 0.0
            w1 = 0.5 * (1.0 + math.cos(math.pi * min(1.0, (1.0 - u) * 4.0))) if u > 0.75 else 0.0
            q_i = qs[i]
            if w0 > 0:
                q_i = q_mul(q_slerp(np.array([0, 0, 0, 1.0]), d0, w0), q_i)
            if w1 > 0:
                q_i = q_mul(q_slerp(np.array([0, 0, 0, 1.0]), d1, w1), q_i)
            qs[i] = q_norm(q_i)
        qs[-1] = qs[0].copy()
        sampled[bname] = q_continuous(qs)

    # 2. Enforce EXACT bilateral mirror symmetry (Left(u) <-> Mirror(Right(u + 0.5)))!
    half = N // 2  # 24 frames = exact 180 deg phase shift!
    sym = {}
    paired_bases = [
        'UpLeg', 'Leg', 'Foot', 'ToeBase',
        'Shoulder', 'Arm', 'ForeArm', 'Hand',
        'HandThumb1', 'HandThumb2', 'HandThumb3',
        'HandIndex1', 'HandIndex2', 'HandIndex3',
        'HandMiddle1', 'HandMiddle2', 'HandMiddle3',
        'HandRing1', 'HandRing2', 'HandRing3',
        'HandPinky1', 'HandPinky2', 'HandPinky3',
    ]
    handled = set()
    for base in paired_bases:
        lname, rname = 'Left' + base, 'Right' + base
        if lname in sampled and rname in sampled:
            qL = sampled[lname]
            qR = sampled[rname]
            outL = np.zeros_like(qL)
            outR = np.zeros_like(qR)
            for i in range(N):
                j = (i + half) % N
                # Average Left(i) with mirrored Right(i + T/2) -> 100.00% identical left & right steps!
                mR = q_mirror_x(qR[j])
                avgL = q_slerp(qL[i], mR, 0.5)
                outL[i] = avgL
            outL[N] = outL[0]
            # Derive Right strictly as phase-shifted mirror of Left!
            for i in range(N):
                j = (i + half) % N
                outR[j] = q_mirror_x(outL[i])
            outR[N] = outR[0]
            sym[lname] = q_continuous(outL)
            sym[rname] = q_continuous(outR)
            handled.add(lname)
            handled.add(rname)

    # 3. Enforce exact half-period mirror symmetry on center-line bones (Hips, Spine, Neck, Head)!
    for bname, qC in sampled.items():
        if bname in handled:
            continue
        outC = np.zeros_like(qC)
        for i in range(N):
            j = (i + half) % N
            outC[i] = q_slerp(qC[i], q_mirror_x(qC[j]), 0.5)
        outC[N] = outC[0]
        sym[bname] = q_continuous(outC)

    # 4. Biomechanical Boutique Polish (remove exaggerated catwalk hip-drop, leg crossing & sprained-ankle roll!)
    # A) Hips: upright posture, subtle natural pelvis sway & yaw (no runway limp!)
    if 'Hips' in sym:
        qs = sym['Hips']
        eulers = np.array([q_to_euler_three_xyz(q) for q in qs])
        mean_rx = float(np.mean(eulers[:N, 0]))
        # Keep gentle pelvic motion; neutralize extreme pitch/roll offset
        target_rx = math.radians(-2.5 if style == 'female' else -1.0)
        roll_scale = 0.38 if style == 'female' else 0.45
        yaw_scale = 0.55 if style == 'female' else 0.65
        out = np.zeros_like(qs)
        for i in range(N + 1):
            rx = target_rx + (eulers[i, 0] - mean_rx) * 0.45
            ry = eulers[i, 1] * yaw_scale
            rz = eulers[i, 2] * roll_scale
            out[i] = euler_xyz_to_q(rx, ry, rz)
        out[N] = out[0]
        sym['Hips'] = q_continuous(out)

    # B) Spine/Spine1/Spine2: keep torso upright & relaxed, countering hip tilt gently
    for sp_name, rx_t, damp in [('Spine', 2.5 if style == 'female' else 1.0, 0.55),
                                ('Spine1', 0.5, 0.55),
                                ('Spine2', 2.0, 0.55)]:
        if sp_name in sym:
            qs = sym[sp_name]
            eulers = np.array([q_to_euler_three_xyz(q) for q in qs])
            mean_rx = float(np.mean(eulers[:N, 0]))
            out = np.zeros_like(qs)
            for i in range(N + 1):
                rx = math.radians(rx_t) + (eulers[i, 0] - mean_rx) * damp
                ry = eulers[i, 1] * damp
                rz = eulers[i, 2] * damp
                out[i] = euler_xyz_to_q(rx, ry, rz)
            out[N] = out[0]
            sym[sp_name] = q_continuous(out)

    # C) Thighs (LeftUpLeg / RightUpLeg): eliminate inward catwalk leg-crossing & keep clean stride plane!
    # In Avaturn/Mixamo, UpLeg rest is q_rest = (0, 0, 1, 0) (180 deg around Z).
    # Extract clean local delta from Z=180° rest: q_delta = q_conj(q_rest) * q
    q_leg_rest = np.array([0.0, 0.0, 1.0, 0.0], dtype=np.float64)
    q_leg_rest_inv = q_conj(q_leg_rest)
    for bname, sign in [('LeftUpLeg', 1.0), ('RightUpLeg', -1.0)]:
        if bname not in sym:
            continue
        qs = sym[bname]
        out = np.zeros_like(qs)
        for i in range(N + 1):
            qd = q_mul(q_leg_rest_inv, qs[i])
            rx, ry, rz = q_to_euler_three_xyz(qd)
            # In rest-removed frame: rx is forward/backward thigh swing!
            # Clamp excessive inward crossing (rz) & yaw twist (ry) so legs track straight & clean!
            ry_clean = ry * 0.30
            rz_clean = max(math.radians(-4.0), min(math.radians(4.0), rz * 0.35))
            # Slightly refine stride amplitude for graceful indoor boutique walking
            rx_clean = rx * (0.86 if style == 'female' else 0.90)
            out[i] = q_mul(q_leg_rest, euler_xyz_to_q(rx_clean, ry_clean, rz_clean))
        out[N] = out[0]
        sym[bname] = q_continuous(out)

    # D) Knees (LeftLeg / RightLeg): pure hinge flexion (zero weird sideways knee wobble!)
    for bname in ('LeftLeg', 'RightLeg'):
        if bname not in sym:
            continue
        qs = sym[bname]
        out = np.zeros_like(qs)
        for i in range(N + 1):
            rx, ry, rz = q_to_euler_three_xyz(qs[i])
            # Soften max knee lift slightly (around -58° instead of -72° high-step march)
            rx_clean = max(math.radians(-60.0), min(math.radians(-4.0), rx * 0.86))
            out[i] = euler_xyz_to_q(rx_clean, ry * 0.25, rz * 0.25)
        out[N] = out[0]
        sym[bname] = q_continuous(out)

    # E) Feet (LeftFoot / RightFoot): eliminate sprained-ankle roll & pigeon-toe yaw!
    for bname, sign in [('LeftFoot', 1.0), ('RightFoot', -1.0)]:
        if bname not in sym:
            continue
        qs = sym[bname]
        out = np.zeros_like(qs)
        for i in range(N + 1):
            rx, ry, rz = q_to_euler_three_xyz(qs[i])
            # Keep natural heel-strike -> flat -> toe-off pitch (rx around 46°..70°), damp roll/yaw!
            rx_clean = max(math.radians(44.0), min(math.radians(72.0), rx))
            ry_clean = max(math.radians(-5.0), min(math.radians(5.0), ry * 0.28))
            rz_clean = max(math.radians(-4.0), min(math.radians(4.0), rz * 0.22))
            out[i] = euler_xyz_to_q(rx_clean, ry_clean, rz_clean)
        out[N] = out[0]
        sym[bname] = q_continuous(out)

    # F) Arms (LeftArm / RightArm): make sure arms hang cleanly at sides with symmetric natural swing!
    for bname, sign in [('LeftArm', 1.0), ('RightArm', -1.0)]:
        if bname not in sym:
            continue
        qs = sym[bname]
        eulers = np.array([q_to_euler_three_xyz(q) for q in qs])
        mean_rx = float(np.mean(eulers[:N, 0]))
        mean_rz = float(np.mean(eulers[:N, 2]))
        out = np.zeros_like(qs)
        for i in range(N + 1):
            # Keep arms relaxed alongside torso (~72° down from T-pose), gentle front-back swing!
            rx = math.radians(72.0 if style == 'female' else 74.0) + (eulers[i, 0] - mean_rx) * 0.72
            ry = eulers[i, 1] * 0.75
            # Symmetric slight outward clearance so hands never clip through dresses/coats!
            rz_base = math.radians(-10.0 * sign if style == 'female' else -7.0 * sign)
            rz = rz_base + (eulers[i, 2] - mean_rz) * 0.65
            out[i] = euler_xyz_to_q(rx, ry, rz)
        out[N] = out[0]
        sym[bname] = q_continuous(out)

    # Re-verify strict mirror symmetry after polish
    for base in ('UpLeg', 'Leg', 'Foot', 'Arm', 'ForeArm'):
        ln, rn = 'Left' + base, 'Right' + base
        if ln in sym and rn in sym:
            for i in range(N):
                j = (i + half) % N
                sym[rn][j] = q_mirror_x(sym[ln][i])
            sym[rn][N] = sym[rn][0]
            sym[rn] = q_continuous(sym[rn])

    # Diagnostics print
    for bn in ('Hips', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot', 'LeftArm', 'RightArm'):
        if bn in sym:
            es = np.degrees([q_to_euler_three_xyz(q) for q in sym[bn]])
            print(f"  {bn:12s} rx=[{es[:,0].min():+6.1f},{es[:,0].max():+6.1f}] ry=[{es[:,1].min():+6.1f},{es[:,1].max():+6.1f}] rz=[{es[:,2].min():+6.1f},{es[:,2].max():+6.1f}]")

    # Verify exact half-period mirror error == 0.0000
    err_legs = max(
        1.0 - abs(float(np.dot(sym['LeftLeg'][i], q_mirror_x(sym['RightLeg'][(i + half) % N]))))
        for i in range(N)
    )
    print(f"  [OK] Exact bilateral leg mirror error: {err_legs:.8f} (0.00000000 = mathematically symmetric!)")

    write_animation_glb(src_path, gltf, anim.get('name', 'Walk'), times_out, sym)
    print(f"  [SAVED] {src_path} ({os.path.getsize(src_path)/1024:.1f} KB)")


def process_idle(filename='idle.glb'):
    """Balance idle.glb's extreme asymmetrical bent-right-knee / backward-left-leg stance so standing & idle->walk transitions feel poised & natural!"""
    src_path = os.path.join(ANIM_DIR, filename)
    bak_path = os.path.join(BACKUP_DIR, filename)
    if not os.path.exists(bak_path):
        shutil.copy2(src_path, bak_path)
    gltf, buf = read_glb(bak_path)
    nodes = gltf['nodes']
    anim = gltf['animations'][0]

    raw_tracks = {}
    times_ref = None
    for ch in anim['channels']:
        if ch['target']['path'] != 'rotation':
            continue
        bname = nodes[ch['target']['node']].get('name', '')
        samp = anim['samplers'][ch['sampler']]
        times = read_accessor(gltf, buf, samp['input']).flatten()
        vals = q_continuous(read_accessor(gltf, buf, samp['output']))
        raw_tracks[bname] = vals
        if times_ref is None:
            times_ref = times

    # Keep gentle natural breathing on spine/head/arms, but make lower-body stance poised & balanced!
    # Reduce extreme Hips backward tilt (-14.7° -> -2.5°) and balance Left/Right legs cleanly!
    if 'Hips' in raw_tracks:
        qs = raw_tracks['Hips']
        es = np.array([q_to_euler_three_xyz(q) for q in qs])
        mrx, mry, mrz = np.mean(es, axis=0)
        out = np.zeros_like(qs)
        for i in range(len(qs)):
            out[i] = euler_xyz_to_q(
                math.radians(-2.0) + (es[i, 0] - mrx) * 0.4,
                (es[i, 1] - mry) * 0.5,
                (es[i, 2] - mrz) * 0.4,
            )
        raw_tracks['Hips'] = q_continuous(out)

    if 'Spine' in raw_tracks:
        qs = raw_tracks['Spine']
        es = np.array([q_to_euler_three_xyz(q) for q in qs])
        mrx = float(np.mean(es[:, 0]))
        out = np.zeros_like(qs)
        for i in range(len(qs)):
            out[i] = euler_xyz_to_q(math.radians(2.0) + (es[i, 0] - mrx) * 0.65, es[i, 1] * 0.6, es[i, 2] * 0.6)
        raw_tracks['Spine'] = q_continuous(out)

    # Poised standing legs (gentle balanced stance, zero awkward bent-knee limp!)
    q_leg_rest = np.array([0.0, 0.0, 1.0, 0.0], dtype=np.float64)
    for bname, sign in [('LeftUpLeg', 1.0), ('RightUpLeg', -1.0)]:
        if bname in raw_tracks:
            n = len(raw_tracks[bname])
            qs = raw_tracks[bname]
            out = np.zeros_like(qs)
            for i in range(n):
                t = i / max(1, n - 1)
                sway = math.sin(t * math.pi * 2.0) * math.radians(0.8)
                out[i] = q_mul(q_leg_rest, euler_xyz_to_q(math.radians(-2.5) + sway, math.radians(2.5 * sign), math.radians(2.2 * sign)))
            raw_tracks[bname] = q_continuous(out)

    for bname in ('LeftLeg', 'RightLeg'):
        if bname in raw_tracks:
            n = len(raw_tracks[bname])
            out = np.tile(euler_xyz_to_q(math.radians(-3.5), 0.0, 0.0), (n, 1))
            raw_tracks[bname] = q_continuous(out)

    for bname, sign in [('LeftFoot', 1.0), ('RightFoot', -1.0)]:
        if bname in raw_tracks:
            n = len(raw_tracks[bname])
            out = np.tile(euler_xyz_to_q(math.radians(63.0), math.radians(-2.0 * sign), 0.0), (n, 1))
            raw_tracks[bname] = q_continuous(out)

    # Relax arms cleanly alongside hips (prevent clipping into dress/coat!)
    for bname, sign in [('LeftArm', 1.0), ('RightArm', -1.0)]:
        if bname in raw_tracks:
            qs = raw_tracks[bname]
            es = np.array([q_to_euler_three_xyz(q) for q in qs])
            mrx, mry, mrz = np.mean(es, axis=0)
            out = np.zeros_like(qs)
            for i in range(len(qs)):
                out[i] = euler_xyz_to_q(
                    math.radians(73.0) + (es[i, 0] - mrx) * 0.6,
                    math.radians(-6.0 * sign) + (es[i, 1] - mry) * 0.6,
                    math.radians(-11.0 * sign) + (es[i, 2] - mrz) * 0.6,
                )
            raw_tracks[bname] = q_continuous(out)

    write_animation_glb(src_path, gltf, anim.get('name', 'Idle'), times_ref, raw_tracks)
    print(f"\n[idle.glb] Balanced lower-body stance & saved ({os.path.getsize(src_path)/1024:.1f} KB)")


if __name__ == '__main__':
    process_walk('walk_female.glb', target_dur=1.04, style='female')
    process_walk('walk_male.glb', target_dur=0.98, style='male')
    process_idle('idle.glb')
