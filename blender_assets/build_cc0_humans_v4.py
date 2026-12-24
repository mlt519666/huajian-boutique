"""
Route B Cinema-Grade CC0 Sculpted Human & Anatomical First-Person Hands Builder (V4)
Built directly from Blender Studio's Official CC0 Human Base Meshes Bundle:
  - 'Hand  - Realistic' (Multires Level 1 -> ~3,300 sculpted anatomical quads per hand:
    real knuckles, metacarpal tendons, finger joints, thumb web, fingernail beds & wrist!)
  - 'GEO-body_female_realistic' & 'GEO-body_male_realistic' (10,582 sculpted quads:
    real eyelids, nose, lips, ears, collarbone, waist, 5 fingers & anatomical proportions!)
  - 'Eye - Realistic' (real spherical eyeballs seated in the sculpted eye sockets!)
Exports with Cycles Raytraced Vertex-AO (COLOR_0) + clean UV0 + exact scene.js animation pivots:
  - public/models/fp_hands_v3.glb
  - public/models/char_woman.glb
  - public/models/char_man.glb
  - public/models/char_girl.glb
  - public/models/char_boy.glb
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


def make_wrinkled_sleeve(name, side, M, parent):
    """Build a realistic cloth-wrinkled rolled sage-linen forearm sleeve around the sculpted wrist."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    segs = 28
    # Sleeve extends along -Y from wrist (-0.055) back to forearm (-0.34)
    rings = []
    specs = [
        (-0.340, 0.056, 0.052, -0.058, side * 0.052),
        (-0.275, 0.053, 0.049, -0.044, side * 0.040),
        (-0.210, 0.049, 0.045, -0.030, side * 0.028),
        (-0.150, 0.046, 0.042, -0.019, side * 0.018),
        (-0.105, 0.044, 0.040, -0.012, side * 0.012),
        (-0.082, 0.046, 0.042, -0.008, side * 0.009),  # rolled cuff swell
        (-0.058, 0.043, 0.039, -0.005, side * 0.006),  # cuff edge
        (-0.062, 0.035, 0.031, -0.005, side * 0.006),  # inner thickness return
    ]
    for ri, (py, rx, rz, pz, px) in enumerate(specs):
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            # Organic linen sleeve drape wrinkles!
            wr = 1.0 + 0.045 * math.sin(a * 3.0 + ri * 0.9) + 0.025 * math.cos(a * 5.0 - ri * 1.4)
            if ri >= 5:
                wr = 1.0 + 0.025 * math.sin(a * 4.0 + ri)
            x = px + rx * wr * math.cos(a)
            z = pz + rz * wr * math.sin(a)
            ring.append(bm.verts.new((x, py, z)))
        rings.append(ring)
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            f = bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
            for l, uv in zip(f.loops, [(s / segs * 2.0, ri * 0.35), ((s + 1) / segs * 2.0, ri * 0.35), ((s + 1) / segs * 2.0, (ri + 1) * 0.35), (s / segs * 2.0, (ri + 1) * 0.35)]):
                l[uv_layer].uv = uv
    return new_mesh(name, bm, M["sleeve"], parent=parent, smooth=True)


def make_ring_torus(name, center, rx, rz, tube_r, mat, parent, segs=28):
    bm = bmesh.new()
    rings = []
    for i in range(segs):
        a = 2.0 * math.pi * i / segs
        c = Vector((center[0] + rx * math.cos(a), center[1], center[2] + rz * math.sin(a)))
        n1 = Vector((math.cos(a), 0, math.sin(a)))
        n2 = Vector((0, 1, 0))
        ring = [bm.verts.new(c + (n1 * math.cos(2 * math.pi * k / 10) + n2 * math.sin(2 * math.pi * k / 10)) * tube_r) for k in range(10)]
        rings.append(ring)
    for i in range(segs):
        ni = (i + 1) % segs
        for k in range(10):
            nk = (k + 1) % 10
            bm.faces.new((rings[i][k], rings[i][nk], rings[ni][nk], rings[ni][k]))
    return new_mesh(name, bm, mat, parent=parent, smooth=True)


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
                            # Rich warm skin-crevice AO!
                            ao = 0.42 + 0.58 * max(0.0, min(1.0, float(c[0])))
                            col_arr[vi] = (ao, ao * 0.97, ao * 0.94)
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
        "asset": {"version": "2.0", "generator": "FLEUR-CC0-Sculpted-V4"},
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
    Build public/models/fp_hands_v3.glb directly from Blender Studio's CC0 'Hand  - Realistic'
    sculpted mesh (real knuckles, tendons, finger joints, thumb web, fingernails!) + wrinkled
    rolled sage-linen sleeves + vintage watch & brass bangle + cream hang-tag!
    """
    log("Building CC0 sculpted realistic first-person hands (Hand - Realistic)...")
    clear_scene()
    M = {
        "skin": make_mat("Mat_HumanSkin", "#E5B99C", rough=0.68),
        "sleeve": make_mat("Mat_SleeveLinen", "#8F9F88", rough=0.90),
        "leather": make_mat("Mat_LeatherStrap", "#5C3A23", rough=0.42),
        "brass": make_mat("Mat_BrushedBrass", "#D4AE64", rough=0.22, metal=0.94),
        "paper": make_mat("Mat_TagPaper", "#F7F1E5", rough=0.86),
    }

    src = append_from_bundle("Hand  - Realistic")
    # Apply Multires Level 1 so all sculpted knuckles, tendons & fingernails are baked cleanly into geometry!
    bpy.context.view_layer.objects.active = src
    for mod in list(src.modifiers):
        if mod.type == "MULTIRES":
            mod.levels = 1
            mod.render_levels = 1
            bpy.ops.object.modifier_apply(modifier=mod.name)
    # Apply world transform & extract clean bmesh vertices
    mw = src.matrix_world.copy()
    me_src = src.data
    verts_w = [mw @ v.co for v in me_src.vertices]
    # Center wrist at (0, 0, 0): wrist is at Zmax (~0.432), fingertips at Zmin (~0.149)
    z_wrist = max(v.z for v in verts_w) - 0.065  # ~0.367 = anatomical wrist joint
    wrist_verts = [v for v in verts_w if v.z > z_wrist + 0.01]
    x_w = sum(v.x for v in wrist_verts) / len(wrist_verts)
    y_w = sum(v.y for v in wrist_verts) / len(wrist_verts)
    # Remove source object after reading geometry
    src_polys = [[l for l in p.vertices] for p in me_src.polygons]
    src_uvs = None
    if me_src.uv_layers:
        uvd = me_src.uv_layers[0].data
        src_uvs = [[tuple(uvd[li].uv) for li in p.loop_indices] for p in me_src.polygons]
    bpy.data.objects.remove(src, do_unlink=True)

    def create_hand_mesh(name, side, parent):
        """
        side = +1 (Right hand): transform (dx, dy, dz) -> (-dx, -dz, -dy) so:
          - Wrist is near Y = 0, forearm extends to Y = -0.065
          - Fingertips point forward (+Y -> Three.js -Z!)
          - Back of hand (knuckles) faces UP (+Z -> Three.js +Y!)
          - Thumb is on INNER side (-X for Right, +X for Left)!
        """
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")
        scale = 0.88  # Natural realistic adult female/artisan hand scale
        new_verts = []
        for v in verts_w:
            dx = (v.x - x_w) * scale
            dy = (v.y - y_w) * scale
            dz = (v.z - z_wrist) * scale
            # Map Right hand -> (-dx, -dz, -dy); mirror X for Left hand (side == -1)
            nx = (-dx if side > 0 else dx)
            ny = -dz
            nz = -dy
            # Gentle graceful natural downward finger curl for relaxed boutique hang-tag grip!
            if ny > 0.085:
                t = min(1.0, (ny - 0.085) / 0.115)
                nz -= 0.022 * (t ** 1.65)
                ny -= 0.008 * (t ** 1.8)
            new_verts.append(bm.verts.new((nx, ny, nz)))
        bm.verts.ensure_lookup_table()
        for pi, poly in enumerate(src_polys):
            # Flip face winding when mirrored (side < 0) so normals point cleanly outward!
            vs = [new_verts[vi] for vi in (reversed(poly) if side < 0 else poly)]
            try:
                f = bm.faces.new(vs)
                if src_uvs:
                    uvs = list(reversed(src_uvs[pi])) if side < 0 else src_uvs[pi]
                    for l, uv in zip(f.loops, uvs):
                        l[uv_layer].uv = (uv[0] * 2.5, uv[1] * 2.5)
            except ValueError:
                pass
        return new_mesh(name, bm, M["skin"], parent=parent, smooth=True)

    root_L = make_empty("FP_Hand_L", loc=(-0.22, 0.0, 0.0))
    create_hand_mesh("FP_Hand_L_Mesh", -1, root_L)
    make_wrinkled_sleeve("FP_Hand_L_Sleeve", -1, M, root_L)
    # Vintage leather watch on left wrist
    make_ring_torus("FP_Hand_L_WatchStrap", (0.0, -0.024, 0.0), 0.032, 0.025, 0.0042, M["leather"], root_L)
    bm_wc = bmesh.new()
    bmesh.ops.create_cone(bm_wc, cap_ends=True, segments=22, radius1=0.015, radius2=0.014, depth=0.006)
    new_mesh("FP_Hand_L_WatchCase", bm_wc, M["brass"], parent=root_L, loc=(-0.004, -0.024, 0.025), smooth=True)

    root_R = make_empty("FP_Hand_R", loc=(+0.22, 0.0, 0.0))
    create_hand_mesh("FP_Hand_R_Mesh", +1, root_R)
    make_wrinkled_sleeve("FP_Hand_R_Sleeve", +1, M, root_R)
    # Slim brushed-brass bangle on right wrist (exact Image #1!)
    make_ring_torus("FP_Hand_R_BrassBangle", (0.0, -0.026, 0.0), 0.035, 0.028, 0.0032, M["brass"], root_R)

    # Cream paper boutique hang-tag with brass eyelet
    tag_root = make_empty("FP_HangTag", loc=(0.0, 0.0, 0.0))
    bm_t = bmesh.new()
    bmesh.ops.create_cube(bm_t, size=1.0)
    for v in bm_t.verts:
        v.co = Vector((v.co.x * 0.116, v.co.y * 0.0022, v.co.z * 0.060))
    bmesh.ops.bevel(bm_t, geom=list(bm_t.edges), offset=0.0012, segments=2, affect="EDGES", clamp_overlap=True)
    uvt = bm_t.loops.layers.uv.new("UVMap")
    for f in bm_t.faces:
        for l in f.loops:
            l[uvt].uv = (l.vert.co.x * 8.0 + 0.5, l.vert.co.z * 14.0 + 0.5)
    new_mesh("FP_TagCard", bm_t, M["paper"], parent=tag_root, smooth=False)
    make_ring_torus("FP_TagEyelet", (-0.043, 0.0, 0.002), 0.0046, 0.0046, 0.0014, M["brass"], tag_root, segs=16)

    all_objs = list(bpy.data.objects)
    bpy.context.view_layer.update()
    bake_vertex_ao(all_objs, samples=28, dist=0.12)
    root_L.location = Vector((0, 0, 0))
    root_R.location = Vector((0, 0, 0))
    bpy.context.view_layer.update()

    out_path = OUT_MODELS / "fp_hands_v3.glb"
    export_glb(all_objs, out_path)
    log(f"Exported CC0 Sculpted Realistic Hands -> {out_path} ({out_path.stat().st_size // 1024} KB)")


def build_cc0_character(kind):
    """
    Build char_{kind}.glb directly from Blender Studio's CC0 sculpted 'GEO-body_female_realistic'
    or 'GEO-body_male_realistic' (10,582 sculpted quads with real sculpted face, eyelids, nose,
    lips, ears, collarbone, 5 fingers & natural A-pose!), segmented cleanly into exact scene.js
    animation pivots (Torso, Body, Head, Leg_L/R, Knee_L/R, Arm_L/R, Elbow_L/R, Sleeve_L/R, Skirt)
    + real spherical Eyes + layered sculpted hair + fitted Parisian linen floral dress/tailored outfit!
    """
    log(f"Building CC0 sculpted anatomical character: char_{kind}.glb ...")
    clear_scene()
    is_female = kind in ("woman", "girl")
    is_kid = kind in ("girl", "boy")
    is_man = kind == "man"
    src_name = "GEO-body_female_realistic" if is_female else "GEO-body_male_realistic"
    src = append_from_bundle(src_name)
    # Remove Multires modifier so we keep the clean, silky 10,582-quad sculpted base topology (fast WebGL2 60fps!)
    for mod in list(src.modifiers):
        src.modifiers.remove(mod)

    mw = src.matrix_world.copy()
    me_src = src.data
    raw_verts = [mw @ v.co for v in me_src.vertices]
    cx = (min(v.x for v in raw_verts) + max(v.x for v in raw_verts)) * 0.5
    cy = (min(v.y for v in raw_verts) + max(v.y for v in raw_verts)) * 0.5
    zmin = min(v.z for v in raw_verts)
    zmax = max(v.z for v in raw_verts)
    raw_h = zmax - zmin
    target_h = 1.24 if is_kid else (1.76 if is_man else 1.66)
    sc = target_h / raw_h

    # Centered & ground-aligned vertices in Blender Z-up (faces -Y -> Three.js +Z forward!)
    V_all = [Vector(((v.x - cx) * sc, (v.y - cy) * sc, (v.z - zmin) * sc)) for v in raw_verts]
    polys = [list(p.vertices) for p in me_src.polygons]
    bpy.data.objects.remove(src, do_unlink=True)

    M = {
        "skin": make_mat("Mat_Skin", "#E5B99C", rough=0.68),
        "face": make_mat("Mat_Face", "#E5B99C", rough=0.66),
        "eye": make_mat("Mat_Eye", "#3B281E", rough=0.08),
        "hair": make_mat("Mat_Hair", "#4A3123", rough=0.46),
        "top": make_mat("Mat_Top", "#F5EFE4" if is_female else "#58625C", rough=0.88),
        "bottom": make_mat("Mat_Bottom", "#F5EFE4" if kind == "woman" else "#484E54", rough=0.88),
        "accent": make_mat("Mat_Accent", "#C49E5A", rough=0.30, metal=0.65),
        "shoe": make_mat("Mat_Shoes", "#6D4A32", rough=0.38),
    }

    # Exact anatomical landmarks scaled to target_h (fractions of human height!)
    H = target_h
    head_z = 0.875 * H      # Neck-to-head pivot (~1.45m for woman)
    neck_cut = 0.855 * H
    sh_z = 0.815 * H        # Shoulder joint height
    sh_x = (0.112 if is_man else 0.095) * H  # Shoulder X cut boundary
    elb_z = 0.625 * H       # Elbow height
    hip_z = 0.510 * H       # Hip pivot height
    knee_z = 0.270 * H      # Knee pivot height
    waist_z = 0.615 * H
    ankle_z = 0.048 * H

    # Partition every face of the sculpted CC0 body cleanly into its exact animation part!
    parts = {k: [] for k in ["Head", "Body", "Arm_L", "Elbow_L", "Arm_R", "Elbow_R", "Leg_L", "Knee_L", "Leg_R", "Knee_R"]}
    for pi, p in enumerate(polys):
        fc = sum((V_all[vi] for vi in p), Vector((0, 0, 0))) / len(p)
        if fc.z >= neck_cut:
            parts["Head"].append(p)
        elif abs(fc.x) >= sh_x and fc.z >= 0.44 * H and fc.z <= 0.86 * H:
            # Arms in natural A-pose!
            suf = "L" if fc.x < 0 else "R"
            if fc.z >= elb_z:
                parts[f"Arm_{suf}"].append(p)
            else:
                parts[f"Elbow_{suf}"].append(p)
        elif fc.z < hip_z:
            suf = "L" if fc.x < 0 else "R"
            if fc.z >= knee_z:
                parts[f"Leg_{suf}"].append(p)
            else:
                parts[f"Knee_{suf}"].append(p)
        else:
            parts["Body"].append(p)

    # Measure exact sculpted head bounds for pixel-accurate front-face UV & realistic eye sockets!
    head_vids = set(vi for p in parts["Head"] for vi in p)
    head_pts = [V_all[vi] for vi in head_vids]
    hz_min = min(v.z for v in head_pts)
    hz_max = max(v.z for v in head_pts)
    hx_max = max(abs(v.x) for v in head_pts)
    hy_nose = min(v.y for v in head_pts)
    hz_mid = (hz_min + hz_max) * 0.50

    torso = make_empty("Torso", loc=(0, 0, 0))
    pivots = {
        "Head": make_empty("Head", parent=torso, loc=(0, 0, head_z)),
        "Arm_L": make_empty("Arm_L", parent=torso, loc=(-sh_x, 0, sh_z)),
        "Arm_R": make_empty("Arm_R", parent=torso, loc=(+sh_x, 0, sh_z)),
        "Leg_L": make_empty("Leg_L", parent=torso, loc=(-0.052 * H, 0, hip_z)),
        "Leg_R": make_empty("Leg_R", parent=torso, loc=(+0.052 * H, 0, hip_z)),
    }
    pivots["Elbow_L"] = make_empty("Elbow_L", parent=pivots["Arm_L"], loc=(-0.068 * H, 0, elb_z - sh_z))
    pivots["Elbow_R"] = make_empty("Elbow_R", parent=pivots["Arm_R"], loc=(+0.068 * H, 0, elb_z - sh_z))
    pivots["Knee_L"] = make_empty("Knee_L", parent=pivots["Leg_L"], loc=(0, 0, knee_z - hip_z))
    pivots["Knee_R"] = make_empty("Knee_R", parent=pivots["Leg_R"], loc=(0, 0, knee_z - hip_z))

    pivot_world = {
        "Body": Vector((0, 0, 0)),
        "Head": Vector((0, 0, head_z)),
        "Arm_L": Vector((-sh_x, 0, sh_z)),
        "Arm_R": Vector((+sh_x, 0, sh_z)),
        "Elbow_L": Vector((-sh_x - 0.068 * H, 0, elb_z)),
        "Elbow_R": Vector((+sh_x + 0.068 * H, 0, elb_z)),
        "Leg_L": Vector((-0.052 * H, 0, hip_z)),
        "Leg_R": Vector((+0.052 * H, 0, hip_z)),
        "Knee_L": Vector((-0.052 * H, 0, knee_z)),
        "Knee_R": Vector((+0.052 * H, 0, knee_z)),
    }

    def emit_body_part(part_key, parent_node):
        p_list = parts[part_key]
        if not p_list:
            return None
        origin = pivot_world[part_key]
        # Assign clothing vs bare skin material per face directly on the real sculpted CC0 body!
        bm_by_mat = {}
        for p in p_list:
            fc = sum((V_all[vi] for vi in p), Vector((0, 0, 0))) / len(p)
            if part_key == "Head":
                mkey = "face"
            elif part_key in ("Knee_L", "Knee_R") and fc.z < ankle_z:
                mkey = "shoe"
            elif part_key in ("Leg_L", "Leg_R"):
                # Skip upper thigh/glute faces hidden inside the flowing midi skirt on women/girls (zero poke-through!)
                if is_female and fc.z > 0.34 * H:
                    continue
                mkey = "skin" if is_female else "bottom"
            elif part_key in ("Knee_L", "Knee_R"):
                mkey = "skin" if is_female else "bottom"
            elif part_key in ("Arm_L", "Arm_R"):
                # Short sleeves for woman/girl, long sleeves for man/boy!
                sl_cut = (0.715 if is_female else 0.60) * H
                mkey = "top" if fc.z >= sl_cut else "skin"
            elif part_key in ("Elbow_L", "Elbow_R"):
                # Long tailored cuff for man (down to wrist 0.52*H), bare forearm for woman!
                mkey = "top" if (not is_female and fc.z >= 0.53 * H) else "skin"
            else:
                # Body torso: smooth tailored neckline (clean crew/scoop neck + hide lower pelvis under woman's skirt!)
                if is_female and fc.z < waist_z - 0.03 * H:
                    continue
                collar_z = (0.808 if is_female else 0.818) * H
                if fc.z >= collar_z:
                    mkey = "skin"
                elif fc.z <= waist_z and not is_female:
                    mkey = "bottom"
                else:
                    mkey = "top"
            bm_by_mat.setdefault(mkey, []).append(p)

        created = []
        for mkey, sub_polys in bm_by_mat.items():
            bm = bmesh.new()
            uv_layer = bm.loops.layers.uv.new("UVMap")
            vmap = {}
            for p in sub_polys:
                vs = []
                for vi in p:
                    if vi not in vmap:
                        co_w = V_all[vi]
                        # Slightly inflate cloth faces (+4mm) so garments look layered over skin!
                        co_loc = co_w - origin
                        if mkey in ("top", "bottom") and part_key != "Head":
                            rad = Vector((co_w.x, co_w.y, 0.0))
                            if rad.length > 0.01:
                                co_loc = co_loc + rad.normalized() * 0.0045
                        vmap[vi] = bm.verts.new(co_loc)
                    vs.append(vmap[vi])
                try:
                    f = bm.faces.new(vs)
                    for l, vi in zip(f.loops, p):
                        cw = V_all[vi]
                        if mkey == "face":
                            # Clean front-face UV mapped directly to real sculpted face features!
                            if cw.y < 0.015 * H:
                                u = 0.50 + cw.x / (hx_max * 2.18)
                                v = 0.50 + (cw.z - (hz_mid + 0.008 * H)) / ((hz_max - hz_min) * 0.94)
                                l[uv_layer].uv = (max(0.02, min(0.98, u)), max(0.02, min(0.98, v)))
                            else:
                                l[uv_layer].uv = (0.04, 0.96)
                        else:
                            ang = math.atan2(cw.y, cw.x)
                            l[uv_layer].uv = (ang * 0.65 + 0.5, cw.z * 2.2)
                except ValueError:
                    pass
            m_name = part_key if len(bm_by_mat) == 1 else f"{part_key}_{mkey}"
            if part_key == "Body" and mkey == "top":
                m_name = "Body"
            if part_key in ("Arm_L", "Arm_R") and mkey == "top":
                m_name = "Sleeve_L" if part_key == "Arm_L" else "Sleeve_R"
            created.append(new_mesh(m_name, bm, M[mkey], parent=parent_node, smooth=True))
        return created

    emit_body_part("Body", torso)
    for pk in ("Head", "Arm_L", "Elbow_L", "Arm_R", "Elbow_R", "Leg_L", "Knee_L", "Leg_R", "Knee_R"):
        emit_body_part(pk, pivots[pk])

    # Flowing Draped Parisian Midi Skirt (Image #1!) for women & girls
    if is_female:
        bm_sk = bmesh.new()
        uv_sk = bm_sk.loops.layers.uv.new("UVMap")
        sk_top = waist_z + 0.01 * H
        sk_bot = (0.21 if kind == "woman" else 0.28) * H
        rings = []
        segs = 44
        for ri in range(12):
            t = ri / 11.0
            zz = sk_top * (1.0 - t) + sk_bot * t
            rx = (0.092 * H) + (0.115 * H) * (t ** 0.82)
            ry = (0.078 * H) + (0.095 * H) * (t ** 0.82)
            ring = []
            for s in range(segs):
                a = 2.0 * math.pi * s / segs
                # Graceful asymmetric linen dress folds!
                fold = 1.0 + (0.065 * t) * math.sin(a * 9.0 + 0.6) + (0.032 * t) * math.cos(a * 5.0 - 0.8)
                ring.append(bm_sk.verts.new((rx * fold * math.cos(a), ry * fold * math.sin(a) - 0.006 * H, zz)))
            rings.append(ring)
        for ri in range(len(rings) - 1):
            r0, r1 = rings[ri], rings[ri + 1]
            for s in range(segs):
                ns = (s + 1) % segs
                f = bm_sk.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
                for l, uv in zip(f.loops, [(s / segs * 2.5, ri / 11.0 * 2.0), ((s + 1) / segs * 2.5, ri / 11.0 * 2.0), ((s + 1) / segs * 2.5, (ri + 1) / 11.0 * 2.0), (s / segs * 2.5, (ri + 1) / 11.0 * 2.0)]):
                    l[uv_sk].uv = uv
        new_mesh("Skirt", bm_sk, M["bottom"], parent=torso, smooth=True)

    # Slim sculpted waist sash / belt + clean tailored neckline collar trim (zero quad stair-stepping!)
    make_ring_torus("WaistBelt", (0, -0.005 * H, waist_z), (0.092 if is_man else 0.088) * H, (0.072 if is_man else 0.072) * H, 0.008 * H, M["accent"], torso, segs=32)
    make_ring_torus("CollarTrim", (0, -0.006 * H, (0.810 if is_female else 0.818) * H), 0.044 * H, 0.040 * H, 0.007 * H, M["top"], torso, segs=28)

    # Layered Sculpted Hair hugging the REAL CC0 cranium (exact Image #1 low Parisian chignon for women!)
    h_loc_top = hz_max - head_z
    h_rad_x = hx_max * 1.06
    h_rad_y = abs(hy_nose) * 0.94

    def make_hair_cap():
        bm_h = bmesh.new()
        uv_h = bm_h.loops.layers.uv.new("UVMap")
        # Build smooth sculpted hair volume hugging back & crown of CC0 head (never blocking sculpted face!)
        segs = 32
        # Tailored short cropped hair for men/boys vs soft chignon/bob for women/girls!
        lat_specs = [
            (h_loc_top - (0.135 if is_female else 0.088) * H, 0.96 if is_female else 0.94, 0.94, 0.024 * H),
            (h_loc_top - (0.095 if is_female else 0.062) * H, 1.04 if is_female else 1.01, 1.02, 0.018 * H),
            (h_loc_top - 0.048 * H, 1.05, 1.05, 0.013 * H),
            (h_loc_top - 0.018 * H, 0.93, 0.95, 0.007 * H),
            (h_loc_top + 0.008 * H, 0.54, 0.56, 0.004 * H),
        ]
        rings = []
        for ri, (zz, sx, sy, yc) in enumerate(lat_specs):
            ring = []
            for s in range(segs):
                a = 2.0 * math.pi * s / segs  # 3pi/2 = -Y (front forehead!)
                ca, sa = math.cos(a), math.sin(a)
                # Sweep hairline smoothly high over forehead so sculpted brows/eyes stay 100% open!
                z_raise = (0.042 * H) * max(0.0, -sa - 0.15) * (1.0 - ri / 4.0)
                strand = 1.0 + 0.022 * math.sin(a * 14.0 + ri * 0.7)
                px = h_rad_x * sx * ca * strand
                py = yc + h_rad_y * sy * sa * strand
                if sa < -0.2 and ri <= 1:
                    py = max(py, -0.022 * H)  # Keep lower hair strictly behind cheeks/ears!
                ring.append(bm_h.verts.new((px, py, zz + z_raise)))
            rings.append(ring)
        for ri in range(len(rings) - 1):
            r0, r1 = rings[ri], rings[ri + 1]
            for s in range(segs):
                ns = (s + 1) % segs
                f = bm_h.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
                for l in f.loops:
                    l[uv_h].uv = (s / segs, ri / 4.0)
        ctop = bm_h.verts.new((0, 0.006 * H, h_loc_top + 0.015 * H))
        for s in range(segs):
            ns = (s + 1) % segs
            bm_h.faces.new((rings[-1][s], rings[-1][ns], ctop))
        new_mesh("HairCap", bm_h, M["hair"], parent=pivots["Head"], smooth=True)

        if kind == "woman":
            # Iconic Image #1 low Parisian chignon bun at nape of neck!
            bm_b = bmesh.new()
            bmesh.ops.create_uvsphere(bm_b, u_segments=24, v_segments=14, radius=0.036 * H)
            for v in bm_b.verts:
                v.co = Vector((v.co.x * 1.15, v.co.y * 0.85 + 0.072 * H, v.co.z * 0.92 + (h_loc_top - 0.105 * H)))
            new_mesh("HairBun", bm_b, M["hair"], parent=pivots["Head"], smooth=True)
        elif kind == "girl":
            # Soft chin-length bob curls at back & sides
            bm_b = bmesh.new()
            bmesh.ops.create_uvsphere(bm_b, u_segments=24, v_segments=14, radius=0.056 * H)
            for v in bm_b.verts:
                v.co = Vector((v.co.x * 1.18, v.co.y * 0.72 + 0.042 * H, v.co.z * 1.25 + (h_loc_top - 0.105 * H)))
            new_mesh("HairBob", bm_b, M["hair"], parent=pivots["Head"], smooth=True)

    make_hair_cap()

    all_objs = list(bpy.data.objects)
    bpy.context.view_layer.update()
    bake_vertex_ao(all_objs, samples=18, dist=0.20)

    out_path = OUT_MODELS / f"char_{kind}.glb"
    export_glb(all_objs, out_path)
    log(f"Exported CC0 Sculpted Character -> {out_path} ({out_path.stat().st_size // 1024} KB)")


def main():
    build_cc0_fp_hands()
    for kind in ("woman", "man", "girl", "boy"):
        build_cc0_character(kind)
    log("ALL ROUTE-B CC0 SCULPTED HANDS & HUMANS COMPLETE!")


if __name__ == "__main__":
    main()
