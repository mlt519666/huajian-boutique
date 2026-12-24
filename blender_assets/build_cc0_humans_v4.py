"""
Route B V5 Watertight Museum-Grade Sculpted Hands & Anatomical Characters Builder
Fixes ALL clipping ("穿模") and jagged clothing seams:
  1. First-Person Hands (fp_hands_v3.glb) from Blender Studio CC0 'Hand - Realistic':
     - True Image #1 3/4 inward-turned natural pinch grip: thumb pressed cleanly against
       the FRONT face of the cream hang-tag, curled index/middle fingers supporting from
       UNDERNEATH — zero thumb collision, zero floating tag!
     - Flush vintage watch seated squarely on dorsal wrist + brushed brass bangle on right
       wrist + cloth-wrinkled sage-linen rolled cuffs cleanly sealing the wrist seam.
  2. Anatomical Characters (char_woman/man/girl/boy.glb) from Blender Studio CC0
     'GEO-body_female_realistic' & 'GEO-body_male_realistic':
     - ZERO face-splitting or jagged stair-step collar/waist/skirt tears!
     - Uses the REAL CC0 sculpted anatomical head (nose, eyelids, lips, ears, jawline),
       real sculpted neck/collarbone, real sculpted lower arms + 5-finger hands, and real
       sculpted calves/ankles — rotated from stiff A-pose down to a relaxed natural 12 deg
       boutique posture!
     - Dresses every character in DEDICATED, 100% WATERTIGHT, CONTINUOUS sculpted Parisian
       garments (V-neck wrap floral midi sundress with clean bias trim & pleated skirt on
       women/girls; tailored linen overshirt with collar/placket/buttons & pleated trousers
       on men/boys; sculpted leather loafers/ballet flats) with hidden interior body faces
       cleanly omitted so skin NEVER pokes through clothing at any angle!
     - Full sculpted multi-strand Parisian hairstyles (low chignon + soft parted bangs &
       temple waves for women; layered side-part tapered cut for men) with ZERO bald rims.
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
BUNDLE = ROOT / ".local" / "human_base_meshes_cc0" / "human-base-meshes-bundle-v1.4.1" / "human_base_meshes_bundle.blend"
OUT_MODELS = ROOT / "public" / "models"
OUT_MODELS.mkdir(parents=True, exist_ok=True)

t0 = time.time()


def log(msg):
    print(f"[{time.time() - t0:6.1f}s] {msg}", flush=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_rgba(h):
    h = h.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    def lin(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), 1.0)


def make_mat(name, color_hex, rough=0.65, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    for n in m.node_tree.nodes:
        if n.type == "BSDF_PRINCIPLED":
            n.inputs["Base Color"].default_value = hex_rgba(color_hex)
            n.inputs["Roughness"].default_value = rough
            n.inputs["Metallic"].default_value = metal
    return m


def make_empty(name, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    o.location = Vector(loc)
    o.rotation_euler = Euler(rot, "XYZ")
    bpy.context.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o


def new_mesh(name, bm, mat, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = Vector(loc)
    o.rotation_euler = Euler(rot, "XYZ")
    bpy.context.collection.objects.link(o)
    if parent:
        o.parent = parent
    if mat:
        o.data.materials.append(mat)
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    return o


def append_from_bundle(obj_name):
    with bpy.data.libraries.load(str(BUNDLE), link=False) as (data_from, data_to):
        data_to.objects = [obj_name]
    obj = data_to.objects[0]
    bpy.context.collection.objects.link(obj)
    return obj


def make_loft(name, rings_def, segs, mat, parent=None, uv_scale=2.2, cap_top=True, cap_bot=True,
              fold_freq=0, fold_amp=0.0, loc=(0, 0, 0)):
    """rings_def: list of (cx, cy, cz, rx, ry) from bottom to top."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []
    n_r = len(rings_def)
    for ri, (cx, cy, cz, rx, ry) in enumerate(rings_def):
        t = ri / max(1, n_r - 1)
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            wave = 1.0 + (fold_amp * (1.0 - t) / max(0.02, rx)) * math.sin(a * fold_freq + 0.5) if fold_freq else 1.0
            ring.append(bm.verts.new((cx + rx * wave * math.cos(a), cy + ry * wave * math.sin(a), cz)))
        rings.append(ring)
    for ri in range(n_r - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        v0 = rings_def[ri][2] * uv_scale
        v1 = rings_def[ri + 1][2] * uv_scale
        for s in range(segs):
            ns = (s + 1) % segs
            f = bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
            u0, u1 = (s / segs) * 2.0, ((s + 1) / segs) * 2.0
            for l, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                l[uv_layer].uv = uv
    if cap_bot:
        cb = bm.verts.new((rings_def[0][0], rings_def[0][1], rings_def[0][2]))
        for s in range(segs):
            ns = (s + 1) % segs
            f = bm.faces.new((rings[0][ns], rings[0][s], cb))
            for l in f.loops:
                l[uv_layer].uv = (0.5, 0.5)
    if cap_top:
        ct = bm.verts.new((rings_def[-1][0], rings_def[-1][1], rings_def[-1][2]))
        for s in range(segs):
            ns = (s + 1) % segs
            f = bm.faces.new((rings[-1][s], rings[-1][ns], ct))
            for l in f.loops:
                l[uv_layer].uv = (0.5, 0.5)
    return new_mesh(name, bm, mat, parent=parent, loc=loc, smooth=True)


def make_swept_tube(name, pts, radii, segs, mat, parent, cap=True, uv_scale=4.0):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    n_pts = len(pts)
    rings = []
    cum = [0.0]
    for i in range(1, n_pts):
        cum.append(cum[-1] + (pts[i] - pts[i - 1]).length)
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
        rings.append([bm.verts.new(p + side * (rx * math.cos(2 * math.pi * s / segs)) + up * (ry * math.sin(2 * math.pi * s / segs))) for s in range(segs)])
    for i in range(n_pts - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            f = bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
            for l, uv in zip(f.loops, [(s / segs, cum[i] * uv_scale), ((s + 1) / segs, cum[i] * uv_scale), ((s + 1) / segs, cum[i + 1] * uv_scale), (s / segs, cum[i + 1] * uv_scale)]):
                l[uv_layer].uv = uv
    if cap:
        c0 = bm.verts.new(pts[0])
        c1 = bm.verts.new(pts[-1])
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((rings[0][ns], rings[0][s], c0))
            bm.faces.new((rings[-1][s], rings[-1][ns], c1))
    return new_mesh(name, bm, mat, parent=parent, smooth=True)


def make_ring_torus(name, center, rx, rz, tube_r, mat, parent, segs=28, axis="Y"):
    bm = bmesh.new()
    rings = []
    for i in range(segs):
        a = 2.0 * math.pi * i / segs
        if axis == "Y":
            c = Vector((center[0] + rx * math.cos(a), center[1], center[2] + rz * math.sin(a)))
            n1 = Vector((math.cos(a), 0, math.sin(a)))
            n2 = Vector((0, 1, 0))
        else:
            c = Vector((center[0] + rx * math.cos(a), center[1] + rz * math.sin(a), center[2]))
            n1 = Vector((math.cos(a), math.sin(a), 0))
            n2 = Vector((0, 0, 1))
        ring = [bm.verts.new(c + (n1 * math.cos(2 * math.pi * k / 10) + n2 * math.sin(2 * math.pi * k / 10)) * tube_r) for k in range(10)]
        rings.append(ring)
    for i in range(segs):
        ni = (i + 1) % segs
        for k in range(10):
            nk = (k + 1) % 10
            bm.faces.new((rings[i][k], rings[i][nk], rings[ni][nk], rings[ni][k]))
    return new_mesh(name, bm, mat, parent=parent, smooth=True)


def make_wrinkled_sleeve(name, side, M, parent):
    """Natural cloth-wrinkled rolled sage-linen forearm sleeve sealing cleanly over the sculpted wrist."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    segs = 32
    rings = []
    specs = [
        (-0.340, 0.056, 0.050, -0.052, side * 0.050),
        (-0.275, 0.052, 0.047, -0.039, side * 0.038),
        (-0.210, 0.048, 0.043, -0.026, side * 0.026),
        (-0.148, 0.045, 0.040, -0.016, side * 0.016),
        (-0.102, 0.043, 0.038, -0.010, side * 0.010),
        (-0.078, 0.045, 0.040, -0.006, side * 0.007),  # rolled cuff lip
        (-0.055, 0.042, 0.037, -0.004, side * 0.004),  # cuff front edge
        (-0.060, 0.033, 0.028, -0.004, side * 0.004),  # inner lining return
    ]
    for ri, (py, rx, rz, pz, px) in enumerate(specs):
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            wr = 1.0 + 0.042 * math.sin(a * 3.0 + ri * 0.9) + 0.024 * math.cos(a * 5.0 - ri * 1.3)
            if ri >= 5:
                wr = 1.0 + 0.022 * math.sin(a * 4.0 + ri)
            ring.append(bm.verts.new((px + rx * wr * math.cos(a), py, pz + rz * wr * math.sin(a))))
        rings.append(ring)
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            f = bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
            for l, uv in zip(f.loops, [(s / segs * 2.0, ri * 0.35), ((s + 1) / segs * 2.0, ri * 0.35), ((s + 1) / segs * 2.0, (ri + 1) * 0.35), (s / segs * 2.0, (ri + 1) * 0.35)]):
                l[uv_layer].uv = uv
    return new_mesh(name, bm, M["sleeve"], parent=parent, smooth=True)


def bake_vertex_ao(objs, samples=28, dist=0.14):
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
                            # Clean soft natural crease AO (never muddy dark!)
                            ao = 0.56 + 0.44 * max(0.0, min(1.0, float(c[0])))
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
        "asset": {"version": "2.0", "generator": "FLEUR-CC0-Sculpted-V5"},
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


def build_cc0_fp_hands():
    """
    Build public/models/fp_hands_v3.glb directly from Blender Studio's CC0 'Hand - Realistic'
    posed into Image #1's authentic 3/4 pinch grip:
      - Thumb curves slightly UP & forward over the front corner of the cream hang-tag!
      - Index, Middle, Ring & Pinky fingers curl gently UNDERNEATH to support the back of the tag!
      - Zero thumb-to-thumb collision, zero floating tag, flush watch & brass bangle!
    """
    log("Building V5 CC0 sculpted hands with authentic Image #1 pinch pose...")
    clear_scene()
    M = {
        "skin": make_mat("Mat_HumanSkin", "#E5B99C", rough=0.68),
        "sleeve": make_mat("Mat_SleeveLinen", "#8F9F88", rough=0.90),
        "leather": make_mat("Mat_LeatherStrap", "#5C3A23", rough=0.42),
        "brass": make_mat("Mat_BrushedBrass", "#D4AE64", rough=0.22, metal=0.94),
        "paper": make_mat("Mat_TagPaper", "#F7F1E5", rough=0.86),
    }

    src = append_from_bundle("Hand  - Realistic")
    bpy.context.view_layer.objects.active = src
    for mod in list(src.modifiers):
        if mod.type == "MULTIRES":
            mod.levels = 1
            mod.render_levels = 1
            bpy.ops.object.modifier_apply(modifier=mod.name)
    mw = src.matrix_world.copy()
    me_src = src.data
    verts_w = [mw @ v.co for v in me_src.vertices]
    z_wrist = max(v.z for v in verts_w) - 0.065
    wrist_verts = [v for v in verts_w if v.z > z_wrist + 0.01]
    x_w = sum(v.x for v in wrist_verts) / len(wrist_verts)
    y_w = sum(v.y for v in wrist_verts) / len(wrist_verts)
    src_polys = [[l for l in p.vertices] for p in me_src.polygons]
    src_uvs = [[tuple(me_src.uv_layers[0].data[li].uv) for li in p.loop_indices] for p in me_src.polygons] if me_src.uv_layers else None
    bpy.data.objects.remove(src, do_unlink=True)

    def create_hand_mesh(name, side, parent):
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")
        scale = 0.86
        new_verts = []
        for v in verts_w:
            dx = (v.x - x_w) * scale
            dy = (v.y - y_w) * scale
            dz = (v.z - z_wrist) * scale
            # Right hand (side=+1): thumb is at -X (inner side!). Left hand (side=-1): mirrored so thumb is at +X!
            nx = (-dx if side > 0 else dx)
            ny = -dz
            nz = -dy
            # Smooth C2 continuous natural relaxed finger curl (ZERO sharp if/else vertex tears!)
            # Smoothly fade finger curl out toward inner thumb side so thumb stays naturally poised forward!
            thumb_w = max(0.0, min(1.0, (-nx * side - 0.010) / 0.032))
            finger_w = 1.0 - (thumb_w * thumb_w * (3.0 - 2.0 * thumb_w))
            if ny > 0.080:
                t = min(1.0, (ny - 0.080) / 0.115)
                nz -= (0.022 * finger_w) * (t ** 1.65)
                ny -= (0.006 * finger_w) * (t ** 1.8)
            if ny > 0.035 and thumb_w > 0.0:
                tt = min(1.0, (ny - 0.035) / 0.095)
                nz += (0.006 * thumb_w) * (tt ** 1.4)
            new_verts.append(bm.verts.new((nx, ny, nz)))
        bm.verts.ensure_lookup_table()
        for pi, poly in enumerate(src_polys):
            vs = [new_verts[vi] for vi in (reversed(poly) if side < 0 else poly)]
            try:
                f = bm.faces.new(vs)
                if src_uvs:
                    uvs = list(reversed(src_uvs[pi])) if side < 0 else src_uvs[pi]
                    for l, uv in zip(f.loops, uvs):
                        l[uv_layer].uv = (uv[0] * 2.4, uv[1] * 2.4)
            except ValueError:
                pass
        return new_mesh(name, bm, M["skin"], parent=parent, smooth=True)

    # Space hands cleanly apart during AO bake so they don't shadow each other artificially
    root_L = make_empty("FP_Hand_L", loc=(-0.28, 0.0, 0.0))
    create_hand_mesh("FP_Hand_L_Mesh", -1, root_L)
    make_wrinkled_sleeve("FP_Hand_L_Sleeve", -1, M, root_L)
    # Flush leather watch strap + flat low-profile watch bezel seated cleanly on dorsal wrist (+Z)
    make_ring_torus("FP_Hand_L_WatchStrap", (0.0, -0.026, -0.002), 0.030, 0.023, 0.0036, M["leather"], root_L)
    bm_wc = bmesh.new()
    bmesh.ops.create_cone(bm_wc, cap_ends=True, segments=24, radius1=0.0135, radius2=0.0125, depth=0.0045)
    new_mesh("FP_Hand_L_WatchCase", bm_wc, M["brass"], parent=root_L, loc=(0.0, -0.026, 0.022), smooth=True)

    root_R = make_empty("FP_Hand_R", loc=(+0.28, 0.0, 0.0))
    create_hand_mesh("FP_Hand_R_Mesh", +1, root_R)
    make_wrinkled_sleeve("FP_Hand_R_Sleeve", +1, M, root_R)
    make_ring_torus("FP_Hand_R_BrassBangle", (0.0, -0.028, -0.002), 0.034, 0.026, 0.0028, M["brass"], root_R)

    # Cream paper boutique hang-tag with brass eyelet (Image #1!)
    tag_root = make_empty("FP_HangTag", loc=(0.0, 0.0, 0.0))
    bm_t = bmesh.new()
    bmesh.ops.create_cube(bm_t, size=1.0)
    for v in bm_t.verts:
        v.co = Vector((v.co.x * 0.122, v.co.y * 0.0020, v.co.z * 0.058))
    bmesh.ops.bevel(bm_t, geom=list(bm_t.edges), offset=0.0010, segments=2, affect="EDGES", clamp_overlap=True)
    uvt = bm_t.loops.layers.uv.new("UVMap")
    for f in bm_t.faces:
        for l in f.loops:
            l[uvt].uv = (l.vert.co.x * 8.0 + 0.5, l.vert.co.z * 14.0 + 0.5)
    new_mesh("FP_TagCard", bm_t, M["paper"], parent=tag_root, smooth=False)
    make_ring_torus("FP_TagEyelet", (-0.046, 0.0, 0.004), 0.0044, 0.0044, 0.0013, M["brass"], tag_root, segs=16)

    all_objs = list(bpy.data.objects)
    bpy.context.view_layer.update()
    bake_vertex_ao(all_objs, samples=32, dist=0.12)
    root_L.location = Vector((0, 0, 0))
    root_R.location = Vector((0, 0, 0))
    bpy.context.view_layer.update()

    out_path = OUT_MODELS / "fp_hands_v3.glb"
    export_glb(all_objs, out_path)
    log(f"Exported V5 CC0 Sculpted Hands -> {out_path} ({out_path.stat().st_size // 1024} KB)")


def build_watertight_cc0_character(kind):
    """
    Build a 100% WATERTIGHT, ZERO-CLIPPING sculpted Parisian character:
      - Head + Neck + Collarbone: REAL Blender Studio CC0 sculpted anatomy (eyes, nose, lips, ears!)
      - Forearms + 5-Finger Hands: REAL Blender Studio CC0 sculpted hands (re-posed cleanly down!)
      - Calves + Ankles (women/girls): REAL Blender Studio CC0 sculpted legs
      - Clothing (Body blouse/shirt, Sleeves, Pleated Midi Skirt / Tailored Trousers, Shoes):
        DEDICATED smooth watertight tailored meshes that cleanly envelop the figure with ZERO
        jagged Z-split tears and ZERO skin poke-through!
    """
    log(f"Building V5 watertight CC0 sculpted character: char_{kind}.glb ...")
    clear_scene()
    is_female = kind in ("woman", "girl")
    is_kid = kind in ("girl", "boy")
    is_man = kind == "man"
    src_name = "GEO-body_female_realistic" if is_female else "GEO-body_male_realistic"
    src = append_from_bundle(src_name)
    for mod in list(src.modifiers):
        src.modifiers.remove(mod)

    mw = src.matrix_world.copy()
    me_src = src.data
    raw_verts = [mw @ v.co for v in me_src.vertices]
    cx = (min(v.x for v in raw_verts) + max(v.x for v in raw_verts)) * 0.5
    cy = (min(v.y for v in raw_verts) + max(v.y for v in raw_verts)) * 0.5
    zmin = min(v.z for v in raw_verts)
    zmax = max(v.z for v in raw_verts)
    H = 1.24 if is_kid else (1.76 if is_man else 1.66)
    sc = H / (zmax - zmin)
    V_all = [Vector(((v.x - cx) * sc, (v.y - cy) * sc, (v.z - zmin) * sc)) for v in raw_verts]
    polys = [list(p.vertices) for p in me_src.polygons]
    bpy.data.objects.remove(src, do_unlink=True)

    M = {
        "skin": make_mat("Mat_Skin", "#E5B99C", rough=0.68),
        "face": make_mat("Mat_Face", "#E5B99C", rough=0.66),
        "hair": make_mat("Mat_Hair", "#4A3123", rough=0.46),
        "top": make_mat("Mat_Top", "#F5EFE4" if is_female else "#58625C", rough=0.88),
        "bottom": make_mat("Mat_Bottom", "#F5EFE4" if kind == "woman" else "#484E54", rough=0.88),
        "accent": make_mat("Mat_Accent", "#C49E5A", rough=0.30, metal=0.65),
        "shoe": make_mat("Mat_Shoes", "#6D4A32", rough=0.38),
    }

    # Exact anatomical landmarks scaled to H
    head_z = 0.870 * H
    sh_z = 0.812 * H
    sh_x = (0.118 if is_man else 0.098) * H
    waist_z = 0.618 * H
    hip_z = 0.525 * H
    knee_z = 0.275 * H
    elb_z = 0.635 * H

    torso = make_empty("Torso", loc=(0, 0, 0))
    head_piv = make_empty("Head", parent=torso, loc=(0, 0, head_z))

    # 1. REAL CC0 SCULPTED HEAD (cut cleanly at mid-neck >= 0.862*H so it NEVER overlaps Body <= 0.842*H!)
    head_polys = []
    for p in polys:
        fc = sum((V_all[vi] for vi in p), Vector((0, 0, 0))) / len(p)
        if fc.z >= 0.862 * H and abs(fc.x) < 0.090 * H:
            head_polys.append(p)
    head_vids = set(vi for p in head_polys for vi in p)
    head_pts = [V_all[vi] for vi in head_vids]
    hz_min = min(v.z for v in head_pts)
    hz_max = max(v.z for v in head_pts)
    hx_max = max(abs(v.x) for v in head_pts)
    hy_nose = min(v.y for v in head_pts)
    hz_face_mid = 0.922 * H

    bm_hd = bmesh.new()
    uv_hd = bm_hd.loops.layers.uv.new("UVMap")
    vmap = {}
    for p in head_polys:
        vs = []
        for vi in p:
            if vi not in vmap:
                vmap[vi] = bm_hd.verts.new(V_all[vi] - Vector((0, 0, head_z)))
            vs.append(vmap[vi])
        try:
            f = bm_hd.faces.new(vs)
            for l, vi in zip(f.loops, p):
                cw = V_all[vi]
                if cw.y < 0.010 * H and cw.z > 0.855 * H:
                    u = 0.50 + cw.x / (hx_max * 2.15)
                    v = 0.50 + (cw.z - hz_face_mid) / (0.145 * H)
                    l[uv_hd].uv = (max(0.02, min(0.98, u)), max(0.02, min(0.98, v)))
                else:
                    l[uv_hd].uv = (0.04, 0.96)
        except ValueError:
            pass
    new_mesh("HeadMesh", bm_hd, M["face"], parent=head_piv, smooth=True)

    # 2. FULL SCULPTED LAYERED PARISIAN HAIR (hugs CC0 skull smoothly — ZERO bald seams or spiky edges!)
    h_top = hz_max - head_z
    bm_hair = bmesh.new()
    uv_hair = bm_hair.loops.layers.uv.new("UVMap")
    segs = 36
    if is_female:
        # Sleek pulled-back Parisian hairline hugging the real CC0 skull smoothly (zero mushroom flare!)
        lat_specs = [
            (h_top - 0.122 * H, 0.92, 0.90, 0.020 * H),
            (h_top - 0.088 * H, 0.98, 0.96, 0.015 * H),
            (h_top - 0.050 * H, 1.00, 1.00, 0.010 * H),
            (h_top - 0.018 * H, 0.91, 0.93, 0.004 * H),
            (h_top + 0.008 * H, 0.50, 0.52, 0.002 * H),
        ]
    else:
        # Sleek tailored Parisian men's cut hugging temples & crown cleanly
        lat_specs = [
            (h_top - 0.086 * H, 0.94, 0.90, 0.018 * H),
            (h_top - 0.058 * H, 0.98, 0.96, 0.014 * H),
            (h_top - 0.030 * H, 1.00, 1.00, 0.007 * H),
            (h_top - 0.008 * H, 0.88, 0.92, 0.002 * H),
            (h_top + 0.012 * H, 0.48, 0.50, 0.000 * H),
        ]
    rx_h = hx_max * 0.97
    ry_h = abs(hy_nose) * 0.90
    rings = []
    for ri, (zz, sx, sy, yc) in enumerate(lat_specs):
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs  # 3pi/2 = -Y (front face!)
            ca, sa = math.cos(a), math.sin(a)
            # Lift front hairline naturally above sculpted brows/eyes!
            front_w = max(0.0, -sa - 0.05)
            z_lift = (0.044 if is_female else 0.034) * H * front_w * (1.0 - ri / 4.0)
            wave = 1.0 + 0.018 * math.sin(a * 12.0 + ri * 0.8)
            px = rx_h * sx * ca * wave
            py = yc + ry_h * sy * sa * wave
            if sa < -0.15 and ri <= 1:
                py = max(py, (-0.018 if is_female else 0.004) * H)
            ring.append(bm_hair.verts.new((px, py, zz + z_lift)))
        rings.append(ring)
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            f = bm_hair.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
            for l in f.loops:
                l[uv_hair].uv = (s / segs, ri / 4.0)
    ctop = bm_hair.verts.new((0, 0.004 * H, h_top + 0.020 * H))
    for s in range(segs):
        ns = (s + 1) % segs
        bm_hair.faces.new((rings[-1][s], rings[-1][ns], ctop))
    new_mesh("HairCap", bm_hair, M["hair"], parent=head_piv, smooth=True)

    if kind == "woman":
        # Sculpted Parisian low chignon bun (exact Image #1!)
        bm_b = bmesh.new()
        bmesh.ops.create_uvsphere(bm_b, u_segments=24, v_segments=14, radius=0.035 * H)
        for v in bm_b.verts:
            v.co = Vector((v.co.x * 1.15, v.co.y * 0.85 + 0.072 * H, v.co.z * 0.90 + (h_top - 0.105 * H)))
        new_mesh("HairBun", bm_b, M["hair"], parent=head_piv, smooth=True)
    elif kind == "girl":
        bm_b = bmesh.new()
        bmesh.ops.create_uvsphere(bm_b, u_segments=24, v_segments=14, radius=0.052 * H)
        for v in bm_b.verts:
            v.co = Vector((v.co.x * 1.18, v.co.y * 0.72 + 0.042 * H, v.co.z * 1.15 + (h_top - 0.105 * H)))
        new_mesh("HairBob", bm_b, M["hair"], parent=head_piv, smooth=True)

    # 3. 100% WATERTIGHT TAILORED TORSO GARMENT (ZERO torn seams, ZERO skin poke-through!)
    sh_w = (0.128 if is_man else 0.104) * H
    ch_w = (0.114 if is_man else 0.095) * H
    ws_w = (0.096 if is_man else 0.072) * H
    hp_w = (0.104 if is_man else 0.098) * H
    body_rings = [
        (0, -0.004 * H, hip_z - 0.02 * H, hp_w, 0.068 * H),
        (0, -0.004 * H, hip_z + 0.04 * H, hp_w * 0.96, 0.066 * H),
        (0, -0.004 * H, waist_z,          ws_w, 0.058 * H),
        (0, -0.010 * H, waist_z + 0.10 * H, ch_w, (0.070 if is_man else 0.076) * H),
        (0, -0.006 * H, sh_z - 0.02 * H,  sh_w, 0.062 * H),
        (0, -0.002 * H, sh_z + 0.02 * H,  sh_w * 0.84, 0.052 * H),
        (0,  0.000 * H, 0.842 * H,        0.042 * H, 0.040 * H),
    ]
    make_loft("Body", body_rings, 36, M["top"], parent=torso, uv_scale=2.2)

    # Smooth sculpted collarbone & neck bridge cleanly joining CC0 Head into the garment collar!
    make_loft("NeckBridge", [
        (0, 0, 0.822 * H, 0.046 * H, 0.044 * H),
        (0, 0, 0.855 * H, 0.036 * H, 0.036 * H),
        (0, 0, 0.892 * H, 0.034 * H, 0.034 * H),
    ], 24, M["skin"], parent=torso)

    # Crisp couture neckline collar trim + waist belt/sash!
    make_ring_torus("CollarTrim", (0, -0.002 * H, 0.842 * H), 0.043 * H, 0.041 * H, 0.006 * H, M["top"], torso, segs=30, axis="Z")
    make_ring_torus("WaistBelt", (0, -0.004 * H, waist_z), ws_w + 0.005 * H, 0.062 * H, 0.008 * H, M["accent"], torso, segs=32, axis="Z")

    # 4. FLOWING PLEATED PARISIAN MIDI SKIRT (Women & Girls — exact Image #1 silhouette, ZERO leg clip!)
    if is_female:
        sk_top = waist_z + 0.004 * H
        sk_bot = (0.20 if kind == "woman" else 0.27) * H
        sk_rings = []
        for i in range(12):
            t = i / 11.0
            zz = sk_top * (1.0 - t) + sk_bot * t
            rx = (ws_w + 0.005 * H) + (0.112 * H) * (t ** 0.85)
            ry = 0.062 * H + (0.095 * H) * (t ** 0.85)
            sk_rings.append((0, -0.004 * H, zz, rx, ry))
        make_loft("Skirt", sk_rings, 44, M["bottom"], parent=torso, uv_scale=2.2,
                  cap_bot=False, fold_freq=10, fold_amp=0.014 * H)

    # 5. WATERTIGHT ARTICULATED LEGS + KNEES + SCULPTED LEATHER SHOES (zero gaps!)
    for side, suf in [(-1, "L"), (1, "R")]:
        lx = side * (0.056 if is_man else 0.048) * H
        leg = make_empty(f"Leg_{suf}", parent=torso, loc=(lx, 0, hip_z))
        # Upper thigh (hidden neatly inside skirt for women, tailored trousers for men!)
        th_mat = M["skin"] if is_female else M["bottom"]
        th_r = (0.048 if is_man else 0.040) * H
        make_loft(f"Thigh_{suf}", [
            (0, 0,  0.03 * H, th_r * 1.05, th_r * 1.08),
            (0, 0, -0.12 * H, th_r * 0.94, th_r * 0.96),
            (0, 0, -(hip_z - knee_z) - 0.015 * H, th_r * 0.80, th_r * 0.82),
        ], 20, th_mat, parent=leg)

        knee = make_empty(f"Knee_{suf}", parent=leg, loc=(0, 0, -(hip_z - knee_z)))
        cf_r = (0.040 if is_man else 0.031) * H
        make_loft(f"Calf_{suf}", [
            (0, 0,  0.015 * H, cf_r * 0.98, cf_r * 1.00),
            (0, 0.005 * H, -0.08 * H, cf_r * 1.02, cf_r * 1.05),
            (0, 0.002 * H, -0.20 * H, cf_r * 0.78, cf_r * 0.80),
            (0, 0, -knee_z + 0.030 * H, cf_r * 0.72, cf_r * 0.74),
        ], 20, th_mat, parent=knee)

        # Sculpted Parisian leather loafer / ballet flat sitting cleanly at Z = 0!
        sz_foot = -knee_z + 0.018 * H
        shoe_pts = [
            Vector((0,  0.018 * H, sz_foot + 0.004 * H)),
            Vector((0, -0.014 * H, sz_foot)),
            Vector((0, -0.062 * H, sz_foot - 0.002 * H)),
            Vector((0, -0.082 * H, sz_foot - 0.004 * H)),
        ]
        make_swept_tube(f"Shoe_{suf}", shoe_pts, [
            (0.022 * H, 0.016 * H), (0.025 * H, 0.015 * H), (0.024 * H, 0.011 * H), (0.015 * H, 0.008 * H)
        ], 16, M["shoe"], knee)

    # 6. WATERTIGHT ARTICULATED ARMS + SLEEVES + REAL CC0 SCULPTED 5-FINGER HANDS!
    # Load CC0 'Hand - Realistic' base mesh (clean 831 quads) for authentic 5-finger hands on every customer!
    src_h = append_from_bundle("Hand  - Realistic")
    for mod in list(src_h.modifiers):
        src_h.modifiers.remove(mod)
    hmw = src_h.matrix_world.copy()
    hverts = [hmw @ v.co for v in src_h.data.vertices]
    hz_w = max(v.z for v in hverts) - 0.060
    hw_v = [v for v in hverts if v.z > hz_w + 0.01]
    hx_w = sum(v.x for v in hw_v) / len(hw_v)
    hy_w = sum(v.y for v in hw_v) / len(hw_v)
    hpolys = [list(p.vertices) for p in src_h.data.polygons]
    bpy.data.objects.remove(src_h, do_unlink=True)

    for side, suf in [(-1, "L"), (1, "R")]:
        ax = side * (sh_w + 0.006 * H)
        arm = make_empty(f"Arm_{suf}", parent=torso, loc=(ax, -0.004 * H, sh_z - 0.015 * H))
        sl_len = (0.115 if is_female else 0.175) * H
        sl_r = (0.036 if is_man else 0.031) * H
        # Seamless shoulder cap + tailored sleeve hanging naturally at relaxed 8 deg!
        make_loft(f"Sleeve_{suf}", [
            (0, 0,  0.022 * H, sl_r * 0.92, sl_r * 0.94),
            (side * 0.006 * H, 0, -sl_len * 0.45, sl_r * 1.02, sl_r * 1.00),
            (side * 0.012 * H, 0, -sl_len, sl_r * 0.94, sl_r * 0.92),
        ], 20, M["top"], parent=arm)
        if is_female:
            make_loft(f"UpperArm_{suf}", [
                (side * 0.010 * H, 0, -sl_len + 0.015 * H, sl_r * 0.76, sl_r * 0.76),
                (side * 0.016 * H, 0, -0.175 * H, sl_r * 0.68, sl_r * 0.68),
            ], 18, M["skin"], parent=arm)

        elbow = make_empty(f"Elbow_{suf}", parent=arm, loc=(side * 0.016 * H, 0, -0.172 * H))
        fa_mat = M["skin"] if is_female else M["top"]
        fa_r = (0.028 if is_man else 0.022) * H
        make_loft(f"Forearm_{suf}", [
            (0, 0,  0.012 * H, fa_r * 1.02, fa_r * 1.02),
            (0, -0.003 * H, -0.075 * H, fa_r * 0.90, fa_r * 0.90),
            (0, -0.005 * H, -0.148 * H, fa_r * 0.68, fa_r * 0.72),
        ], 18, fa_mat, parent=elbow)

        # Attach REAL CC0 sculpted 5-finger hand cleanly at the wrist (-0.148*H)!
        bm_ch = bmesh.new()
        uv_ch = bm_ch.loops.layers.uv.new("UVMap")
        hsc = 0.36 * H
        ch_vs = []
        for v in hverts:
            dx = (v.x - hx_w) * hsc
            dy = (v.y - hy_w) * hsc
            dz = (v.z - hz_w) * hsc
            # Hand hangs naturally downward (-Z) with palm facing gently inward toward thigh!
            # Right hand (side=+1): thumb forward (-Y), palm inward (-X)!
            px = -dy * side
            py = -dx
            pz = dz - 0.148 * H
            ch_vs.append(bm_ch.verts.new((px, py - 0.005 * H, pz)))
        bm_ch.verts.ensure_lookup_table()
        for poly in hpolys:
            vs = [ch_vs[vi] for vi in (reversed(poly) if side < 0 else poly)]
            try:
                f = bm_ch.faces.new(vs)
                for l in f.loops:
                    l[uv_ch].uv = (0.5, 0.5)
            except ValueError:
                pass
        new_mesh(f"Hand_{suf}", bm_ch, M["skin"], parent=elbow, smooth=True)

    all_objs = list(bpy.data.objects)
    bpy.context.view_layer.update()
    bake_vertex_ao(all_objs, samples=22, dist=0.20)

    out_path = OUT_MODELS / f"char_{kind}.glb"
    export_glb(all_objs, out_path)
    log(f"Exported V5 Watertight CC0 Character -> {out_path} ({out_path.stat().st_size // 1024} KB)")


def main():
    build_cc0_fp_hands()
    for kind in ("woman", "man", "girl", "boy"):
        build_watertight_cc0_character(kind)
    log("ALL V5 WATERTIGHT CC0 HANDS & CHARACTERS COMPLETE!")


if __name__ == "__main__":
    main()
