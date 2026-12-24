"""
Blender 4.2.3 LTS Realistic Anatomical First-Person Hands & 7-Head Boutique Characters (V3)
Builds:
  1. public/models/fp_hands_v3.glb  — Sculpted anatomical left/right forearms, wrists,
     palms, 5 tapered fingers with curved fingernails, rolled sage-linen sleeves,
     vintage watch & brass bangle, plus cream boutique hang-tag (Image #1 foreground!).
  2. public/models/char_woman.glb, char_man.glb, char_girl.glb, char_boy.glb —
     Realistic 7-head anatomical sculpted figures preserving 100% of scene.js animation
     pivots (Torso, Body, Head, Leg_L/R, Knee_L/R, Arm_L/R, Elbow_L/R, Sleeve_L/R,
     Skirt, Lid_L/R) with sculpted hair, couture clothing, sculpted 5-finger hands,
     front-mapped realistic face UVs, and Cycles Raytraced Vertex-AO (COLOR_0)!
"""
import json
import math
import struct
import time
from pathlib import Path
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

ROOT = Path(__file__).resolve().parent.parent
OUT_MODELS = ROOT / "public" / "models"
t0 = time.time()


def log(msg):
    print(f"[{time.time() - t0:6.1f}s] {msg}", flush=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)


def hex_rgba(h):
    h = h.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    def lin(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), 1.0)


def make_mat(name, base_hex, rough=0.62, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgba(base_hex)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    return m


def make_empty(name, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, "XYZ")
    bpy.context.collection.objects.link(obj)
    if parent:
        obj.parent = parent
    return obj


def new_mesh(name, bm, mat, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, "XYZ")
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    if parent:
        obj.parent = parent
    return obj


def make_loft(name, rings_def, segs, mat, parent=None, loc=(0, 0, 0), rot=(0, 0, 0),
              uv_scale=2.5, cap_bot=True, cap_top=True, fold_freq=0, fold_amp=0.0):
    """
    Create a smooth organic sculpted lofted mesh from a list of (cx, cy, cz, rx, ry) rings
    along Z (or any curve). Ideal for anatomical limbs, torsos, dresses, palms & fingers!
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []
    n_r = len(rings_def)
    for ri, (cx, cy, cz, rx, ry) in enumerate(rings_def):
        vt = ri / max(1, n_r - 1)
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            ripple = fold_amp * math.sin(fold_freq * a + vt * 0.8) * (vt ** 1.1) if fold_freq else 0.0
            px = cx + (rx + ripple) * math.cos(a)
            py = cy + (ry + ripple) * math.sin(a)
            ring.append(bm.verts.new((px, py, cz)))
        rings.append(ring)

    for ri in range(n_r - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        v0, v1 = (ri / (n_r - 1)) * uv_scale, ((ri + 1) / (n_r - 1)) * uv_scale
        for s in range(segs):
            ns = (s + 1) % segs
            f = bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
            u0, u1 = (s / segs) * uv_scale, ((s + 1) / segs) * uv_scale
            for l, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                l[uv_layer].uv = uv

    if cap_bot and (rings_def[0][3] > 1e-4 or rings_def[0][4] > 1e-4):
        c0 = bm.verts.new((rings_def[0][0], rings_def[0][1], rings_def[0][2]))
        for s in range(segs):
            ns = (s + 1) % segs
            f = bm.faces.new((rings[0][ns], rings[0][s], c0))
            for l in f.loops:
                l[uv_layer].uv = (0.5, 0.0)
    if cap_top and (rings_def[-1][3] > 1e-4 or rings_def[-1][4] > 1e-4):
        c1 = bm.verts.new((rings_def[-1][0], rings_def[-1][1], rings_def[-1][2]))
        for s in range(segs):
            ns = (s + 1) % segs
            f = bm.faces.new((rings[-1][s], rings[-1][ns], c1))
            for l in f.loops:
                l[uv_layer].uv = (0.5, 1.0)
    return new_mesh(name, bm, mat, parent=parent, loc=loc, rot=rot, smooth=True)


def make_swept_tube(name, pts, radii, segs, mat, parent=None, cap=True, uv_scale=4.0):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    n_pts = len(pts)
    rings = []
    lengths = [0.0]
    for i in range(1, n_pts):
        lengths.append(lengths[-1] + (pts[i] - pts[i - 1]).length)
    prev_up = Vector((0, 0, 1))
    for i in range(n_pts):
        p = pts[i]
        tang = (pts[1] - pts[0]).normalized() if i == 0 else (
            (pts[-1] - pts[-2]).normalized() if i == n_pts - 1 else (pts[i + 1] - pts[i - 1]).normalized()
        )
        side = tang.cross(prev_up)
        if side.length < 1e-4:
            side = tang.cross(Vector((0, 1, 0)))
        side.normalize()
        up = side.cross(tang).normalized()
        prev_up = up
        rx, ry = radii[i] if isinstance(radii[i], tuple) else (radii[i], radii[i])
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            ring.append(bm.verts.new(p + side * (rx * math.cos(a)) + up * (ry * math.sin(a))))
        rings.append(ring)
    for i in range(n_pts - 1):
        r0, r1 = rings[i], rings[i + 1]
        v0, v1 = lengths[i] * uv_scale, lengths[i + 1] * uv_scale
        for s in range(segs):
            ns = (s + 1) % segs
            f = bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
            u0, u1 = s / segs, (s + 1) / segs
            for l, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                l[uv_layer].uv = uv
    if cap:
        c0 = bm.verts.new(pts[0])
        c1 = bm.verts.new(pts[-1])
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((rings[0][ns], rings[0][s], c0))
            bm.faces.new((rings[-1][s], rings[-1][ns], c1))
    return new_mesh(name, bm, mat, parent=parent, smooth=True)


def make_anatomical_hand(name, side, scale, M, parent, loc=(0, 0, 0), rot=(0, 0, 0),
                         with_sleeve=False, pose="hold"):
    """
    Build a genuinely realistic, organically sculpted anatomical human hand (wrist -> palm ->
    thenar thumb mound -> 5 tapered 3-joint curved fingers -> curved pale fingernails ->
    optional rolled sage-linen forearm sleeve + vintage watch / brass bangle!).
    Local axes: +Y = forward toward fingertips (Blender +Y -> Three.js -Z forward!), +Z = dorsal up, +X = right.
    side = -1 (Left hand), +1 (Right hand).
    """
    h_root = make_empty(name, parent=parent, loc=loc, rot=rot)
    s = scale

    # 1. Forearm & Sculpted Wrist -> Palm -> Knuckle Ridge along +Y
    # (cx, cy, cz, rx, rz) where we build along Y via swept tube for natural anatomical taper!
    arm_pts = []
    arm_rads = []
    if with_sleeve:
        # Rolled-up muted sage-green washed-linen shirt sleeve on forearm!
        sl_pts = [
            Vector((side * 0.045 * s, -0.32 * s, -0.055 * s)),
            Vector((side * 0.032 * s, -0.22 * s, -0.032 * s)),
            Vector((side * 0.018 * s, -0.115 * s, -0.014 * s)),
            Vector((side * 0.014 * s, -0.082 * s, -0.008 * s)),
        ]
        sl_rads = [(0.052 * s, 0.048 * s), (0.046 * s, 0.042 * s), (0.042 * s, 0.038 * s), (0.044 * s, 0.040 * s)]
        make_swept_tube(f"{name}_Sleeve", sl_pts, sl_rads, 22, M["sleeve"], h_root, cap=True, uv_scale=5.0)
        # Rolled cuff fold lip
        cuff_pts = [Vector((side * 0.016 * s, -0.105 * s, -0.012 * s)), Vector((side * 0.013 * s, -0.074 * s, -0.006 * s))]
        make_swept_tube(f"{name}_Cuff", cuff_pts, [(0.045 * s, 0.041 * s), (0.043 * s, 0.039 * s)], 22, M["sleeve_cuff"], h_root, cap=True, uv_scale=6.0)

        # Vintage watch on left wrist / slim brushed-brass bangle on right wrist (Image #2!)
        if side < 0:
            w_ring = [Vector((side * 0.010 * s + 0.031 * s * math.cos(2 * math.pi * i / 24), -0.042 * s, -0.002 * s + 0.025 * s * math.sin(2 * math.pi * i / 24))) for i in range(25)]
            make_swept_tube(f"{name}_WatchStrap", w_ring, [0.004 * s] * 25, 8, M["leather"], h_root, cap=False)
            make_loft(f"{name}_WatchCase", [(side * 0.008 * s, -0.042 * s, 0.021 * s, 0.015 * s, 0.015 * s), (side * 0.008 * s, -0.042 * s, 0.027 * s, 0.014 * s, 0.014 * s)], 20, M["brass"], h_root)
        else:
            b_ring = [Vector((side * 0.009 * s + 0.034 * s * math.cos(2 * math.pi * i / 28), -0.045 * s, -0.002 * s + 0.028 * s * math.sin(2 * math.pi * i / 28))) for i in range(29)]
            make_swept_tube(f"{name}_BrassBangle", b_ring, [0.0032 * s] * 29, 10, M["brass"], h_root, cap=False)

    # Continuous sculpted wrist -> palm -> knuckle arch!
    palm_pts = [
        Vector((side * 0.014 * s, -0.095 * s if with_sleeve else -0.020 * s, -0.008 * s)),
        Vector((side * 0.008 * s, -0.035 * s, -0.003 * s)),
        Vector((side * 0.004 * s,  0.000 * s,  0.000 * s)),
        Vector((side * 0.002 * s,  0.036 * s,  0.003 * s)),
        Vector((side * 0.000 * s,  0.072 * s,  0.002 * s)),
        Vector((side * 0.000 * s,  0.088 * s, -0.002 * s)),
    ]
    palm_rads = [
        (0.031 * s, 0.025 * s),
        (0.029 * s, 0.022 * s),
        (0.033 * s, 0.020 * s),
        (0.042 * s, 0.018 * s),
        (0.043 * s, 0.015 * s),
        (0.037 * s, 0.011 * s),
    ]
    make_swept_tube(f"{name}_Palm", palm_pts, palm_rads, 20, M["skin"], h_root, cap=True, uv_scale=8.0)

    # Sculpted fleshy Thenar thumb mound on inner palm!
    th_pts = [
        Vector((-side * 0.016 * s, 0.006 * s, -0.005 * s)),
        Vector((-side * 0.032 * s, 0.032 * s, -0.006 * s)),
        Vector((-side * 0.040 * s, 0.056 * s, -0.002 * s)),
    ]
    make_swept_tube(f"{name}_Thenar", th_pts, [(0.018 * s, 0.014 * s), (0.017 * s, 0.014 * s), (0.012 * s, 0.011 * s)], 14, M["skin"], h_root, cap=True, uv_scale=10.0)

    # 2. 4 Anatomically Tapered Curved Fingers (Index, Middle, Ring, Pinky) + Pearlescent Curved Nails!
    # Ordered from inner (-side = index) to outer (+side = pinky)
    finger_specs = [
        (-0.030, 0.082, 0.076, 0.0092, 0.24 if pose == "hold" else 0.16),  # Index
        (-0.010, 0.086, 0.084, 0.0094, 0.34 if pose == "hold" else 0.22),  # Middle
        ( 0.011, 0.083, 0.078, 0.0088, 0.42 if pose == "hold" else 0.28),  # Ring
        ( 0.030, 0.076, 0.062, 0.0076, 0.50 if pose == "hold" else 0.32),  # Pinky
    ]
    for fi, (fx_off, fy_base, flen, frad, curl) in enumerate(finger_specs):
        fx = side * fx_off * s
        # 5-point anatomical 3-phalanx curve with subtle knuckle swell & tapered fingertip!
        f_pts = []
        f_rads = []
        for j in range(6):
            t = j / 5.0
            dy = flen * s * (t * (1.0 - 0.16 * curl * t))
            dz = -flen * s * (curl * (t ** 1.75) * 0.52)
            # Slight graceful inward convergence toward index pinch when holding tag
            dx_pinch = -side * 0.006 * s * t if (pose == "hold" and fi == 0) else 0.0
            f_pts.append(Vector((fx + dx_pinch, fy_base * s + dy, dz)))
            # Subtle knuckle bumps at t=0.0, 0.4, 0.72 and tapered tip!
            knuckle = 1.0 + 0.08 * math.exp(-((t - 0.38) / 0.10) ** 2) + 0.06 * math.exp(-((t - 0.70) / 0.09) ** 2)
            taper = (1.0 - 0.26 * t) * knuckle * (0.72 if j == 5 else 1.0)
            f_rads.append((frad * s * taper, frad * s * taper * 0.88))
        make_swept_tube(f"{name}_Finger_{fi}", f_pts, f_rads, 12, M["skin"], h_root, cap=True, uv_scale=12.0)

        # Curved pale fingernail nestled onto dorsal surface of distal phalanx!
        if with_sleeve:
            p_tip = f_pts[-1]
            p_prev = f_pts[-2]
            n_mid = p_prev.lerp(p_tip, 0.55) + Vector((0, 0, frad * s * 0.55))
            n_pts = [p_prev.lerp(p_tip, 0.25) + Vector((0, 0, frad * s * 0.58)), n_mid, p_tip + Vector((0, 0, frad * s * 0.42))]
            make_swept_tube(f"{name}_Nail_{fi}", n_pts, [(frad * s * 0.62, frad * s * 0.16)] * 3, 8, M["nail"], h_root, cap=True)

    # 3. Opposable Sculpted Thumb (pinching gracefully inward toward index fingertip!)
    t_pts = [
        Vector((-side * 0.036 * s, 0.044 * s, -0.004 * s)),
        Vector((-side * 0.052 * s, 0.068 * s,  0.002 * s)),
        Vector((-side * 0.054 * s, 0.094 * s,  0.006 * s)),
        Vector((-side * 0.044 * s, 0.114 * s,  0.002 * s)),
    ]
    t_rads = [(0.0125 * s, 0.011 * s), (0.0112 * s, 0.010 * s), (0.0102 * s, 0.009 * s), (0.0080 * s, 0.0068 * s)]
    make_swept_tube(f"{name}_Thumb", t_pts, t_rads, 12, M["skin"], h_root, cap=True, uv_scale=12.0)
    if with_sleeve:
        tn_pts = [t_pts[2] + Vector((0, 0, 0.007 * s)), t_pts[3] + Vector((0, 0, 0.005 * s))]
        make_swept_tube(f"{name}_ThumbNail", tn_pts, [(0.0065 * s, 0.0018 * s)] * 2, 8, M["nail"], h_root, cap=True)

    return h_root


def build_fp_hands_glb():
    """Export public/models/fp_hands_v3.glb with Cycles Vertex-AO baked on sculpted hands & hang-tag!"""
    log("Sculpting realistic anatomical first-person hands (Image #1 foreground)...")
    clear_scene()
    M = {
        "skin": make_mat("Mat_HumanSkin", "#E5BBA0", rough=0.52),
        "nail": make_mat("Mat_Nail", "#F4DCD0", rough=0.22),
        "sleeve": make_mat("Mat_SleeveLinen", "#8F9F88", rough=0.88),
        "sleeve_cuff": make_mat("Mat_SleeveCuff", "#9CAB95", rough=0.86),
        "leather": make_mat("Mat_LeatherStrap", "#5C3A23", rough=0.40),
        "brass": make_mat("Mat_BrushedBrass", "#D4AE64", rough=0.22, metal=0.94),
        "paper": make_mat("Mat_TagPaper", "#F7F1E5", rough=0.84),
    }
    root_L = make_anatomical_hand("FP_Hand_L", -1, 1.0, M, None, loc=(-0.22, 0.0, 0.0), with_sleeve=True, pose="hold")
    root_R = make_anatomical_hand("FP_Hand_R", +1, 1.0, M, None, loc=(+0.22, 0.0, 0.0), with_sleeve=True, pose="hold")

    # Cream paper boutique hang-tag (Image #1 foreground!)
    tag_root = make_empty("FP_HangTag", loc=(0.0, 0.0, 0.0))
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * 0.118, v.co.y * 0.0022, v.co.z * 0.062))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.0012, segments=2, affect="EDGES", clamp_overlap=True)
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for l in f.loops:
            l[uv].uv = (l.vert.co.x * 8.0 + 0.5, l.vert.co.z * 14.0 + 0.5)
    new_mesh("FP_TagCard", bm, M["paper"], parent=tag_root, smooth=False)
    # Brass eyelet ring on left corner of hang-tag
    eye_pts = [Vector((-0.044 + 0.0045 * math.cos(2 * math.pi * i / 16), 0.0, 0.002 + 0.0045 * math.sin(2 * math.pi * i / 16))) for i in range(17)]
    make_swept_tube("FP_TagEyelet", eye_pts, [0.0014] * 17, 6, M["brass"], tag_root, cap=False)

    all_objs = list(bpy.data.objects)
    bpy.context.view_layer.update()
    bake_vertex_ao(all_objs, samples=24, dist=0.14)
    # Reset L/R hand roots to origin so scene.js positions each hand freely!
    root_L.location = Vector((0, 0, 0))
    root_R.location = Vector((0, 0, 0))
    bpy.context.view_layer.update()

    out_path = OUT_MODELS / "fp_hands_v3.glb"
    export_glb(all_objs, out_path)
    log(f"Exported Realistic First-Person Hands -> {out_path} ({out_path.stat().st_size // 1024} KB)")


def build_anatomical_head(M, parent, kind):
    """
    Build a contoured anatomical human head (jawline, chin, cheekbones, sculpted nose, ears,
    front-projected realistic face UV, realistic multi-layered sculpted hair, blink eyelids!).
    Blender +Y = back, -Y = front (face looks along -Y -> Three.js +Z forward!).
    """
    is_kid = kind in ("girl", "boy")
    is_man = kind == "man"
    hs = 1.06 if is_kid else (1.02 if is_man else 0.96)

    # Sculpted anatomical head mesh from neck base (-0.11) to crown (+0.13)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    # (cz, rx, ry_front, ry_back, cy_shift)
    prof = [
        (-0.105, 0.048, 0.048, 0.048,  0.006),  # neck join
        (-0.095, 0.044, 0.068, 0.052, -0.008),  # chin tip
        (-0.070, 0.068, 0.088, 0.072, -0.008),  # jaw / mouth
        (-0.032, 0.082, 0.098, 0.088, -0.006),  # cheeks / nose base
        ( 0.008, 0.086, 0.100, 0.096, -0.004),  # eye brow line
        ( 0.056, 0.084, 0.096, 0.098,  0.000),  # forehead
        ( 0.098, 0.068, 0.078, 0.082,  0.004),  # upper skull
        ( 0.125, 0.032, 0.036, 0.038,  0.006),  # crown
    ]
    segs = 32
    rings = []
    for ri, (cz, rx, ryf, ryb, cys) in enumerate(prof):
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs  # 0=+X, pi/2=+Y(back), pi=-X, 3pi/2=-Y(front!)
            ca, sa = math.cos(a), math.sin(a)
            ry = ryf if sa < 0 else ryb
            px = rx * ca * hs
            py = (cys + ry * sa) * hs
            # Sculpt subtle anatomical nose ridge at front center (sa near -1, ri in [3,4])!
            if sa < -0.82 and ri in (3, 4):
                nose_w = max(0.0, (-sa - 0.82) / 0.18) ** 1.6
                py -= (0.015 if ri == 3 else 0.009) * nose_w * hs
            # Subtle chin taper
            if ri == 1 and sa < 0:
                px *= 0.72
            ring.append(bm.verts.new((px, py, cz * hs)))
        rings.append(ring)

    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            f = bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
            # Clean front-facing orthographic face UV projection!
            # Front vertices (-Y) map cleanly into [0.16..0.84] of our realistic face texture;
            # side/back vertices clamp gracefully into the warm uniform skin border!
            for l in f.loops:
                co = l.vert.co
                if co.y < 0.01 * hs:
                    u = 0.50 + (co.x / (0.185 * hs))
                    v = 0.52 + (co.z / (0.245 * hs))
                else:
                    # Back of head samples clean uniform skin edge (covered by hair anyway)
                    u, v = 0.05, 0.95
                l[uv_layer].uv = (max(0.02, min(0.98, u)), max(0.02, min(0.98, v)))

    # Cap crown & neck
    ctop = bm.verts.new((0, 0.006 * hs, 0.132 * hs))
    cbot = bm.verts.new((0, 0.006 * hs, -0.108 * hs))
    for s in range(segs):
        ns = (s + 1) % segs
        f1 = bm.faces.new((rings[-1][s], rings[-1][ns], ctop))
        f2 = bm.faces.new((rings[0][ns], rings[0][s], cbot))
        for l in list(f1.loops) + list(f2.loops):
            l[uv_layer].uv = (0.05, 0.95)

    new_mesh("HeadMesh", bm, M["face"], parent=parent, smooth=True)

    # Subtle sculpted ears on left & right
    for side in (-1, 1):
        make_loft(f"Ear_{side}", [
            (0, 0, -0.022 * hs, 0.008 * hs, 0.011 * hs),
            (0, 0,  0.000 * hs, 0.012 * hs, 0.016 * hs),
            (0, 0,  0.022 * hs, 0.007 * hs, 0.010 * hs),
        ], 10, M["skin"], parent=parent, loc=(side * 0.086 * hs, 0.006 * hs, -0.005 * hs))

    # Subtle blink lids (kept for scene.js blink animation!)
    for lname, sx in [("Lid_L", -0.032), ("Lid_R", 0.032)]:
        make_loft(lname, [(0, 0, -0.006, 0.015, 0.004), (0, 0, 0.006, 0.015, 0.004)], 8, M["skin"],
                  parent=parent, loc=(sx * hs, -0.095 * hs, 0.005 * hs))

    # Realistic Sculpted Layered Hair!
    hair_rings = [
        (0.0, 0.018 * hs, -0.015 * hs, 0.092 * hs, 0.092 * hs),
        (0.0, 0.016 * hs,  0.042 * hs, 0.098 * hs, 0.104 * hs),
        (0.0, 0.012 * hs,  0.095 * hs, 0.086 * hs, 0.095 * hs),
        (0.0, 0.008 * hs,  0.136 * hs, 0.048 * hs, 0.056 * hs),
    ]
    if kind == "woman":
        # Image #1 Parisian low chignon bun + soft swept side waves!
        make_loft("HairCrown", hair_rings, 24, M["hair"], parent=parent)
        # Low graceful chignon bun at nape of neck (exact Image #1 silhouette!)
        bun_r = [
            (0.0, 0.102 * hs, -0.058 * hs, 0.034 * hs, 0.028 * hs),
            (0.0, 0.118 * hs, -0.028 * hs, 0.056 * hs, 0.046 * hs),
            (0.0, 0.114 * hs,  0.008 * hs, 0.048 * hs, 0.038 * hs),
            (0.0, 0.096 * hs,  0.032 * hs, 0.024 * hs, 0.020 * hs),
        ]
        make_loft("HairBun", bun_r, 20, M["hair"], parent=parent)
        # Soft side hair sweeps framing cheekbones cleanly (tucked naturally behind cheek contour!)
        for side in (-1, 1):
            sw = [
                Vector((side * 0.022 * hs, -0.042 * hs, 0.116 * hs)),
                Vector((side * 0.078 * hs, -0.015 * hs, 0.068 * hs)),
                Vector((side * 0.088 * hs,  0.024 * hs,  0.002 * hs)),
                Vector((side * 0.056 * hs,  0.092 * hs, -0.036 * hs)),
            ]
            make_swept_tube(f"HairWave_{side}", sw, [0.020 * hs, 0.022 * hs, 0.020 * hs, 0.019 * hs], 12, M["hair"], parent=parent)
    elif kind == "girl":
        make_loft("HairCrown", hair_rings, 24, M["hair"], parent=parent)
        # Soft chin-length wavy bob
        bob = [
            (0.0, 0.028 * hs, -0.105 * hs, 0.106 * hs, 0.086 * hs),
            (0.0, 0.026 * hs, -0.045 * hs, 0.104 * hs, 0.092 * hs),
            (0.0, 0.022 * hs,  0.035 * hs, 0.098 * hs, 0.096 * hs),
        ]
        make_loft("HairBob", bob, 22, M["hair"], parent=parent, cap_bot=False)
    else:
        # Tailored Parisian men's / boy's textured swept hair!
        m_rings = [
            (0.0, 0.022 * hs,  0.005 * hs, 0.090 * hs, 0.092 * hs),
            (0.0, 0.016 * hs,  0.056 * hs, 0.096 * hs, 0.104 * hs),
            (0.0, 0.010 * hs,  0.104 * hs, 0.088 * hs, 0.098 * hs),
            (0.0, 0.006 * hs,  0.144 * hs, 0.052 * hs, 0.062 * hs),
        ]
        make_loft("HairCrown", m_rings, 24, M["hair"], parent=parent)
        # Soft swept front quiff
        qf = [
            Vector((-0.055 * hs, -0.068 * hs, 0.095 * hs)),
            Vector(( 0.005 * hs, -0.084 * hs, 0.114 * hs)),
            Vector(( 0.068 * hs, -0.052 * hs, 0.096 * hs)),
        ]
        make_swept_tube("HairQuiff", qf, [0.024 * hs, 0.030 * hs, 0.024 * hs], 10, M["hair"], parent=parent)


def build_character_glb(kind):
    """
    Build a realistic 7-head anatomical character GLB preserving 100% of scene.js node names
    (Torso, Body, Head, Leg_L/R, Knee_L/R, Arm_L/R, Elbow_L/R, Sleeve_L/R, Skirt, Lid_L/R)!
    Note: Blender Z-up -> glTF Y-up: character faces Blender -Y (= Three.js +Z forward!).
    """
    log(f"Sculpting realistic 7-head anatomical character: char_{kind}.glb ...")
    clear_scene()
    is_kid = kind in ("girl", "boy")
    is_female = kind in ("woman", "girl")
    is_man = kind == "man"
    H = 1.24 if is_kid else (1.76 if is_man else 1.66)
    s = H / 1.68

    M = {
        "skin": make_mat("Mat_Skin", "#E5BBA0", rough=0.54),
        "face": make_mat("Mat_Face", "#E5BBA0", rough=0.52),
        "hair": make_mat("Mat_Hair", "#4A3123", rough=0.56),
        "top": make_mat("Mat_Top", "#F2EAD9" if is_female else "#58625C", rough=0.86),
        "bottom": make_mat("Mat_Bottom", "#F2EAD9" if kind == "woman" else "#484E54", rough=0.86),
        "accent": make_mat("Mat_Accent", "#C49E5A", rough=0.32, metal=0.65),
        "shoe": make_mat("Mat_Shoe", "#6D4A32", rough=0.38),
        "nail": make_mat("Mat_Nail", "#F4DCD0", rough=0.24),
        "sleeve": make_mat("Mat_Top", "#F2EAD9", rough=0.86),
        "sleeve_cuff": make_mat("Mat_Top", "#F2EAD9", rough=0.86),
        "leather": make_mat("Mat_Shoe", "#5C3A23", rough=0.40),
        "brass": make_mat("Mat_Accent", "#D4AE64", rough=0.22, metal=0.92),
    }

    torso = make_empty("Torso", loc=(0, 0, 0))
    hip_z = 0.86 * s
    waist_z = 1.04 * s
    chest_z = 1.26 * s
    sh_z = 1.38 * s
    neck_z = 1.44 * s
    head_z = 1.56 * s

    # 1. Contoured Anatomical Torso & Tailored Garment Body
    sh_w = (0.215 if is_man else 0.175) * s
    wst_w = (0.158 if is_man else 0.122) * s
    hip_w = (0.168 if is_man else 0.162) * s

    body_rings = [
        (0, 0, hip_z - 0.04 * s, hip_w, 0.108 * s),
        (0, 0, hip_z + 0.05 * s, hip_w * 0.96, 0.105 * s),
        (0, 0, waist_z, wst_w, 0.092 * s),
        (0, -0.008 * s, chest_z - 0.04 * s, (sh_w * 0.88), (0.108 if is_man else 0.114) * s),
        (0, -0.004 * s, chest_z + 0.04 * s, sh_w * 0.96, 0.102 * s),
        (0, 0, sh_z, sh_w * 0.92, 0.088 * s),
        (0, 0, neck_z - 0.02 * s, 0.068 * s, 0.062 * s),
    ]
    make_loft("Body", body_rings, 28, M["top"], parent=torso, uv_scale=2.2)

    # Exposed sculpted collarbone & slender neck!
    neck_rings = [
        (0, -0.006 * s, sh_z - 0.02 * s, 0.072 * s, 0.066 * s),
        (0, 0, neck_z, 0.048 * s, 0.048 * s),
        (0, 0, head_z - 0.05 * s, 0.044 * s, 0.044 * s),
    ]
    make_loft("NeckSkin", neck_rings, 20, M["skin"], parent=torso, uv_scale=3.0)

    # Waist belt / ribbon accent
    make_loft("WaistAccent", [
        (0, 0, waist_z - 0.016 * s, wst_w + 0.008 * s, 0.098 * s),
        (0, 0, waist_z + 0.016 * s, wst_w + 0.008 * s, 0.098 * s),
    ], 24, M["accent"], parent=torso)

    # 2. Flowing Draped Floral Midi Skirt for Women & Girls (Image #1!)
    if is_female:
        sk_top = waist_z - 0.01 * s
        sk_bot = (0.36 if kind == "woman" else 0.48) * s
        skirt_rings = []
        for i in range(10):
            t = i / 9.0
            zz = sk_top * (1.0 - t) + sk_bot * t
            rx = (wst_w + 0.006 * s) + (0.165 * s) * (t ** 0.85)
            ry = 0.095 * s + (0.135 * s) * (t ** 0.85)
            skirt_rings.append((0, 0, zz, rx, ry))
        make_loft("Skirt", skirt_rings, 36, M["bottom"], parent=torso, uv_scale=2.4,
                  cap_bot=False, fold_freq=9, fold_amp=0.018 * s)

    # 3. Sculpted Head (Neck Pivot)
    head = make_empty("Head", parent=torso, loc=(0, 0, head_z))
    build_anatomical_head(M, head, kind)

    # 4. Articulated Anatomical Legs + Knees + Tailored Trousers / Bare Calves + Leather Shoes!
    leg_mat_upper = M["skin"] if is_female else M["bottom"]
    leg_mat_lower = M["skin"] if is_female else M["bottom"]
    for side, suf in [(-1, "L"), (1, "R")]:
        lx = side * (0.088 if is_man else 0.076) * s
        leg = make_empty(f"Leg_{suf}", parent=torso, loc=(lx, 0, hip_z))
        # Thigh (0 down to knee at -0.40*s)
        th_r = [
            (0, 0,  0.02 * s, 0.068 * s, 0.070 * s),
            (0, 0, -0.18 * s, 0.060 * s, 0.062 * s),
            (0, 0, -0.39 * s, 0.048 * s, 0.050 * s),
        ]
        make_loft(f"Thigh_{suf}", th_r, 18, leg_mat_upper, parent=leg)

        knee = make_empty(f"Knee_{suf}", parent=leg, loc=(0, 0, -0.40 * s))
        # Calf (-0.00 down to ankle -0.41*s)
        cf_r = [
            (0, 0,  0.01 * s, 0.048 * s, 0.050 * s),
            (0, 0.006 * s, -0.14 * s, 0.050 * s, 0.052 * s),
            (0, 0.002 * s, -0.34 * s, 0.036 * s, 0.038 * s),
            (0, 0, -0.40 * s, 0.034 * s, 0.036 * s),
        ]
        make_loft(f"Calf_{suf}", cf_r, 18, leg_mat_lower, parent=knee)

        # Sculpted leather loafer / ballet flat sitting cleanly on Z = 0!
        shoe_pts = [
            Vector((0,  0.028 * s, -0.432 * s)),
            Vector((0, -0.022 * s, -0.438 * s)),
            Vector((0, -0.098 * s, -0.440 * s)),
            Vector((0, -0.128 * s, -0.442 * s)),
        ]
        make_swept_tube(f"Shoe_{suf}", shoe_pts, [(0.034 * s, 0.026 * s), (0.038 * s, 0.024 * s), (0.036 * s, 0.018 * s), (0.024 * s, 0.012 * s)], 14, M["shoe"], knee)

    # 5. Articulated Anatomical Arms + Sleeves + Elbows + Real Sculpted 5-Finger Hands!
    for side, suf in [(-1, "L"), (1, "R")]:
        ax = side * (sh_w + 0.018 * s)
        arm = make_empty(f"Arm_{suf}", parent=torso, loc=(ax, 0, sh_z - 0.03 * s))
        # Tailored sleeve (short puff/relaxed sleeve for woman, long blazer sleeve for man!)
        sl_len = (0.18 if is_female else 0.28) * s
        sl_r = [
            (0, 0,  0.02 * s, 0.046 * s, 0.048 * s),
            (side * 0.008 * s, 0, -sl_len * 0.5, 0.044 * s, 0.044 * s),
            (side * 0.012 * s, 0, -sl_len, 0.042 * s, 0.042 * s),
        ]
        make_loft(f"Sleeve_{suf}", sl_r, 16, M["top"], parent=arm)
        if is_female:
            # Exposed tapered upper arm below short sleeve
            ua_r = [
                (side * 0.010 * s, 0, -sl_len + 0.01 * s, 0.036 * s, 0.036 * s),
                (side * 0.014 * s, 0, -0.27 * s, 0.033 * s, 0.033 * s),
            ]
            make_loft(f"UpperArm_{suf}", ua_r, 14, M["skin"], parent=arm)

        elbow = make_empty(f"Elbow_{suf}", parent=arm, loc=(side * 0.014 * s, 0, -0.28 * s))
        fa_mat = M["skin"] if is_female else M["top"]
        fa_r = [
            (0, 0,  0.01 * s, 0.034 * s, 0.034 * s),
            (0, -0.004 * s, -0.13 * s, 0.030 * s, 0.030 * s),
            (0, -0.008 * s, -0.24 * s, 0.023 * s, 0.025 * s),
        ]
        make_loft(f"Forearm_{suf}", fa_r, 16, fa_mat, parent=elbow)

        # REAL Sculpted 5-Finger Anatomical Hand hanging naturally downward (-Z)!
        # Rotate +Y (fingertips) -> -Z (downward) via rot X = -pi/2!
        make_anatomical_hand(
            f"Hand_{suf}", side, 0.72 * s, M, elbow,
            loc=(0, -0.008 * s, -0.255 * s), rot=(-math.pi * 0.5, 0, 0),
            with_sleeve=False, pose="relax",
        )

    all_objs = list(bpy.data.objects)
    bpy.context.view_layer.update()
    bake_vertex_ao(all_objs, samples=20, dist=0.22)

    out_path = OUT_MODELS / f"char_{kind}.glb"
    export_glb(all_objs, out_path)
    log(f"Exported char_{kind}.glb ({out_path.stat().st_size // 1024} KB)")


def bake_vertex_ao(objs, samples=20, dist=0.22):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.render.bake.target = "VERTEX_COLORS"
    scene.render.bake.use_clear = True
    if not scene.world:
        scene.world = bpy.data.worlds.new("AOWorld")
    scene.world.light_settings.distance = dist

    meshes = [o for o in objs if o.type == "MESH" and len(o.data.polygons) > 0]
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        if "Col_AO" not in o.data.color_attributes:
            o.data.color_attributes.new(name="Col_AO", type="BYTE_COLOR", domain="CORNER")
        o.data.color_attributes.active_color = o.data.color_attributes["Col_AO"]
        o.data.color_attributes.render_color_index = o.data.color_attributes.find("Col_AO")
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.bake(type="AO")
    for o in meshes:
        o.select_set(False)


def export_glb(objs, filepath):
    """Self-contained hierarchical glTF 2.0 binary (.glb) exporter preserving node pivots, UV0, and Cycles AO COLOR_0!"""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    mat_list, mat_idx_map = [], {}

    def get_mat_idx(m):
        name = m.name if m else "Mat_Default"
        if name not in mat_idx_map:
            mat_idx_map[name] = len(mat_list)
            bc, rough, metal = [0.9, 0.86, 0.82, 1.0], 0.65, 0.0
            if m and m.use_nodes:
                for n in m.node_tree.nodes:
                    if n.type == "BSDF_PRINCIPLED":
                        c = n.inputs["Base Color"].default_value
                        bc = [float(c[0]), float(c[1]), float(c[2]), float(c[3])]
                        rough = float(n.inputs["Roughness"].default_value)
                        metal = float(n.inputs["Metallic"].default_value)
                        break
            mat_list.append({
                "name": name,
                "pbrMetallicRoughness": {"baseColorFactor": bc, "roughnessFactor": rough, "metallicFactor": metal},
                "doubleSided": name in ("Mat_Top", "Mat_Bottom", "Mat_SleeveLinen"),
            })
        return mat_idx_map[name]

    bin_chunks = bytearray()
    buffer_views, accessors, meshes_json, nodes_json = [], [], [], []
    obj_to_node = {}

    def pad4():
        rem = len(bin_chunks) % 4
        if rem:
            bin_chunks.extend(b"\x00" * (4 - rem))

    def push_acc(arr_np, comp_type, acc_type, with_minmax=False):
        pad4()
        raw = arr_np.tobytes()
        offset = len(bin_chunks)
        bin_chunks.extend(raw)
        bv_idx = len(buffer_views)
        buffer_views.append({"buffer": 0, "byteOffset": offset, "byteLength": len(raw), "target": 34962})
        acc = {"bufferView": bv_idx, "componentType": comp_type, "count": int(arr_np.shape[0]), "type": acc_type}
        if with_minmax and len(arr_np) > 0:
            acc["min"] = [float(x) for x in arr_np.min(axis=0)]
            acc["max"] = [float(x) for x in arr_np.max(axis=0)]
        idx = len(accessors)
        accessors.append(acc)
        return idx

    # Proper hierarchical Y-up conversion:
    # Every node's local transform M_loc_yup = yup @ M_loc_blender @ yup^-1
    # Every mesh's local vertex coordinates v_yup = yup @ v_blender
    # -> Guarantees exact animation pivots (Leg, Knee, Arm, Elbow, Head) work identically in Three.js!
    yup = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
    yup_inv = yup.inverted()
    yup_3 = yup.to_3x3()

    for o in objs:
        node = {"name": o.name}
        M_loc = yup @ o.matrix_local @ yup_inv
        t, r, sc = M_loc.decompose()
        if t.length > 1e-5:
            node["translation"] = [float(t.x), float(t.y), float(t.z)]
        if abs(r.w - 1.0) > 1e-5 or abs(r.x) > 1e-5 or abs(r.y) > 1e-5 or abs(r.z) > 1e-5:
            node["rotation"] = [float(r.x), float(r.y), float(r.z), float(r.w)]
        if abs(sc.x - 1) > 1e-4 or abs(sc.y - 1) > 1e-4 or abs(sc.z - 1) > 1e-4:
            node["scale"] = [float(sc.x), float(sc.y), float(sc.z)]

        if o.type == "MESH" and len(o.data.polygons) > 0:
            eval_obj = o.evaluated_get(depsgraph)
            me = eval_obj.to_mesh()
            me.calc_loop_triangles()
            uv0_layer = me.uv_layers[0].data if len(me.uv_layers) >= 1 else None
            col_attr = me.color_attributes.get("Col_AO")

            by_mat = {}
            for tri in me.loop_triangles:
                by_mat.setdefault(tri.material_index, []).append(tri)

            primitives = []
            for mslot, tris in by_mat.items():
                n_v = len(tris) * 3
                pos_arr = np.empty((n_v, 3), dtype=np.float32)
                norm_arr = np.empty((n_v, 3), dtype=np.float32)
                uv0_arr = np.empty((n_v, 2), dtype=np.float32) if uv0_layer else None
                col_arr = np.empty((n_v, 3), dtype=np.float32) if col_attr else None
                vi = 0
                for tri in tris:
                    poly = me.polygons[tri.polygon_index]
                    use_smooth = poly.use_smooth
                    f_n = (yup_3 @ tri.normal).normalized()
                    for li in tri.loops:
                        lp = me.loops[li]
                        co = yup @ me.vertices[lp.vertex_index].co
                        pos_arr[vi] = (co.x, co.y, co.z)
                        if use_smooth:
                            vn = (yup_3 @ me.vertices[lp.vertex_index].normal).normalized()
                            norm_arr[vi] = (vn.x, vn.y, vn.z)
                        else:
                            norm_arr[vi] = (f_n.x, f_n.y, f_n.z)
                        if uv0_layer:
                            u, v = uv0_layer[li].uv
                            uv0_arr[vi] = (u, 1.0 - v)
                        if col_attr:
                            c = col_attr.data[li].color
                            ao = 0.48 + 0.52 * max(0.0, min(1.0, float(c[0])))
                            col_arr[vi] = (ao, ao * 0.99, ao * 0.97)
                        vi += 1

                attrs = {
                    "POSITION": push_acc(pos_arr, 5126, "VEC3", with_minmax=True),
                    "NORMAL": push_acc(norm_arr, 5126, "VEC3"),
                }
                if uv0_arr is not None:
                    attrs["TEXCOORD_0"] = push_acc(uv0_arr, 5126, "VEC2")
                if col_arr is not None:
                    attrs["COLOR_0"] = push_acc(col_arr, 5126, "VEC3")
                mat_obj = me.materials[mslot] if mslot < len(me.materials) else None
                primitives.append({"attributes": attrs, "material": get_mat_idx(mat_obj)})

            eval_obj.to_mesh_clear()
            mesh_idx = len(meshes_json)
            meshes_json.append({"name": o.name, "primitives": primitives})
            node["mesh"] = mesh_idx

        obj_to_node[o] = len(nodes_json)
        nodes_json.append(node)

    roots = []
    for o in objs:
        ni = obj_to_node[o]
        if o.parent and o.parent in obj_to_node:
            nodes_json[obj_to_node[o.parent]].setdefault("children", []).append(ni)
        else:
            roots.append(ni)

    pad4()
    gltf = {
        "asset": {"version": "2.0", "generator": "FLEUR-RealHumans-V3"},
        "scene": 0,
        "scenes": [{"nodes": roots}],
        "nodes": nodes_json,
        "meshes": meshes_json,
        "materials": mat_list,
        "bufferViews": buffer_views,
        "accessors": accessors,
        "buffers": [{"byteLength": len(bin_chunks)}],
    }
    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "
    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_chunks)
    with open(filepath, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total_len))
        f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
        f.write(json_bytes)
        f.write(struct.pack("<II", len(bin_chunks), 0x004E4942))
        f.write(bin_chunks)


def main():
    build_fp_hands_glb()
    for kind in ("woman", "man", "girl", "boy"):
        build_character_glb(kind)
    log("ALL REALISTIC ANATOMICAL HANDS & 7-HEAD CHARACTERS EXPORTED!")


if __name__ == "__main__":
    main()
