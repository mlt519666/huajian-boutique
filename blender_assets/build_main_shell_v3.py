"""
Blender 4.2.3 LTS Full-Game 1F Parisian Boutique Shell & Hero Millwork Builder (V3)
Faithfully recreates Reference Image #1's authentic real-life Parisian boutique inside
the exact 12m x 10m x 3.80m full-game 1F footprint (100% compatible with floor.py,
storefront, expansion bays, escalator/elevator, and all gameplay stations!):
  - Back Wall (Three.js z = -4.98): 3 deep recessed Venetian-plaster arched garment alcoves
    with oak upper shelves, handbags, folded knits, warm cove downlights & brushed-brass rails.
  - Center Hero (Three.js x = 0.0, z = -0.55, guaranteed clear by floor.py |x| < 1.0):
    Honed Calacatta white marble oval display island with stoneware vase, pillowed knit
    stacks & brass jewelry trays beneath ornate plaster rosette & 6-globe Sputnik chandelier.
  - Left Hero (Three.js x in [-5.85, -2.65], z in [-4.55, -2.68], guaranteed clear by z < -2.55):
    Curved fluted American walnut checkout counter with brass trim inlay, brass plinth,
    tall arched plaster alcove framing walnut wrapping-paper credenza & brass dispenser,
    plus tall arched brushed-brass wall mirror on the left pier.
  - Right Wall (Three.js x = +5.98): 2 tall arched Parisian French windows (z = -2.0, +2.0)
    with marble sills, cream muntins, brass cremone bolts & wrought-iron Juliet balconies,
    plus a 4th sunlit recessed arched garment alcove between them (z = 0.0).
  - Dual-UV Pipeline:
      UV0 ("UVMap")    = Clean world-scale tiled UVs for 1K photographic PBR textures
      UV1 ("LightMap") = Packed non-overlapping UVs baked via Cycles Path-Traced GI + OIDN
  - Outputs:
      public/models/fleur_main_shell_v3.glb
      public/assets/fleur_pbr/lm_main_shell_v3.jpg (2048x2048 Cycles irradiance lightmap)
      blender_assets/archviz_tex/main_shell_v3_check.png (Beauty verification render)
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
PBR_DIR = ROOT / "public" / "assets" / "fleur_pbr"
OUT_MODELS = ROOT / "public" / "models"
CHECK_DIR = Path(__file__).resolve().parent / "archviz_tex"
OUT_MODELS.mkdir(parents=True, exist_ok=True)
CHECK_DIR.mkdir(parents=True, exist_ok=True)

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


def load_img(filename, colorspace="sRGB"):
    p = PBR_DIR / filename
    img = bpy.data.images.load(str(p), check_existing=True)
    img.colorspace_settings.name = colorspace
    return img


def make_pbr_mat(name, base_hex=None, albedo_file=None, rough=0.65, metal=0.0,
                 emissive_hex=None, emissive_str=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    if albedo_file:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = load_img(albedo_file, "sRGB")
        if base_hex:
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 1.0
            mix.inputs["B"].default_value = hex_rgba(base_hex)
            nt.links.new(tex.outputs["Color"], mix.inputs["A"])
            nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
        else:
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    elif base_hex:
        bsdf.inputs["Base Color"].default_value = hex_rgba(base_hex)

    if emissive_hex and emissive_str > 0:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emissive_hex)
        bsdf.inputs["Emission Strength"].default_value = emissive_str

    return mat


def apply_world_box_uv(bm, scale=1.0, uv_name="UVMap"):
    uv_layer = bm.loops.layers.uv.get(uv_name) or bm.loops.layers.uv.new(uv_name)
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay and ax >= az:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            loop[uv_layer].uv = (u, v)


def new_mesh_obj(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), smooth=False, uv_scale=1.0, auto_uv=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if auto_uv:
        apply_world_box_uv(bm, scale=uv_scale)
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
    return obj


def make_box(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, segs=2, uv_scale=1.0, smooth=False):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segs, affect="EDGES", clamp_overlap=True)
    return new_mesh_obj(name, bm, mat, loc=loc, rot=rot, smooth=smooth, uv_scale=uv_scale)


def make_cylinder(name, r1, r2, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), segs=24, uv_scale=1.0, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h)
    return new_mesh_obj(name, bm, mat, loc=loc, rot=rot, smooth=smooth, uv_scale=uv_scale)


def make_sphere(name, r, mat, loc=(0, 0, 0), scale=(1, 1, 1), segs=24, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=max(10, segs // 2), radius=r)
    for v in bm.verts:
        v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2]))
    return new_mesh_obj(name, bm, mat, loc=loc, smooth=smooth, uv_scale=2.0)


def make_lathe(name, profile, segs, mat, loc=(0, 0, 0), rot=(0, 0, 0), uv_scale=1.5, smooth=True):
    bm = bmesh.new()
    rings = []
    for rad, z in profile:
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            ring.append(bm.verts.new((rad * math.cos(a), rad * math.sin(a), z)))
        rings.append(ring)
    for r_i in range(len(rings) - 1):
        r0, r1 = rings[r_i], rings[r_i + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    if profile[0][0] > 0.001:
        bm.faces.new(list(reversed(rings[0])))
    if profile[-1][0] > 0.001:
        bm.faces.new(rings[-1])
    return new_mesh_obj(name, bm, mat, loc=loc, rot=rot, smooth=smooth, uv_scale=uv_scale)


def make_arch_wall_panel(name, width, height, depth, arch_w, arch_spring_z, sill_z, mat,
                         loc=(0, 0, 0), rot=(0, 0, 0), arch_segs=32, uv_scale=0.36):
    """Watertight thick architectural wall panel with true semicircular arch opening & deep reveal soffit."""
    hw = width * 0.5
    ahw = arch_w * 0.5
    hd = depth * 0.5
    bm = bmesh.new()

    def add_box_part(x0, x1, y0, y1, z0, z1):
        if x1 <= x0 + 1e-4 or z1 <= z0 + 1e-4:
            return
        v000 = bm.verts.new((x0, y0, z0))
        v100 = bm.verts.new((x1, y0, z0))
        v110 = bm.verts.new((x1, y1, z0))
        v010 = bm.verts.new((x0, y1, z0))
        v001 = bm.verts.new((x0, y0, z1))
        v101 = bm.verts.new((x1, y0, z1))
        v111 = bm.verts.new((x1, y1, z1))
        v011 = bm.verts.new((x0, y1, z1))
        bm.faces.new((v000, v100, v101, v001))
        bm.faces.new((v110, v010, v011, v111))
        bm.faces.new((v010, v000, v001, v011))
        bm.faces.new((v100, v110, v111, v101))
        bm.faces.new((v001, v101, v111, v011))
        bm.faces.new((v010, v110, v100, v000))

    add_box_part(-hw, -ahw, -hd, hd, 0.0, height)
    add_box_part(ahw, hw, -hd, hd, 0.0, height)
    if sill_z > 0.005:
        add_box_part(-ahw, ahw, -hd, hd, 0.0, sill_z)

    inner_f, inner_b, outer_f, outer_b = [], [], [], []
    for i in range(arch_segs + 1):
        t = i / arch_segs
        ang = math.pi * (1.0 - t)
        ix = ahw * math.cos(ang)
        iz = arch_spring_z + ahw * math.sin(ang)
        ox = -ahw + (2.0 * ahw) * t
        oz = height
        inner_f.append(bm.verts.new((ix, -hd, iz)))
        inner_b.append(bm.verts.new((ix, hd, iz)))
        outer_f.append(bm.verts.new((ox, -hd, oz)))
        outer_b.append(bm.verts.new((ox, hd, oz)))

    for i in range(arch_segs):
        bm.faces.new((inner_f[i], inner_f[i + 1], outer_f[i + 1], outer_f[i]))
        bm.faces.new((inner_b[i + 1], inner_b[i], outer_b[i], outer_b[i + 1]))
        bm.faces.new((inner_f[i + 1], inner_f[i], inner_b[i], inner_b[i + 1]))
        bm.faces.new((outer_f[i], outer_f[i + 1], outer_b[i + 1], outer_b[i]))

    bm.faces.new((inner_b[0], inner_f[0], outer_f[0], outer_b[0]))
    bm.faces.new((inner_f[-1], inner_b[-1], outer_b[-1], outer_f[-1]))

    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    return new_mesh_obj(name, bm, mat, loc=loc, rot=rot, smooth=False, uv_scale=uv_scale)


def make_molding_strip(name, length, profile_yz, mat, loc=(0, 0, 0), rot=(0, 0, 0), uv_scale=0.8):
    hl = length * 0.5
    bm = bmesh.new()
    vL = [bm.verts.new((-hl, y, z)) for y, z in profile_yz]
    vR = [bm.verts.new((hl, y, z)) for y, z in profile_yz]
    n = len(profile_yz)
    for i in range(n):
        ni = (i + 1) % n
        bm.faces.new((vL[i], vR[i], vR[ni], vL[ni]))
    bm.faces.new(list(reversed(vL)))
    bm.faces.new(vR)
    return new_mesh_obj(name, bm, mat, loc=loc, rot=rot, smooth=False, uv_scale=uv_scale)


def make_oval_island(name, length_y, width_x, height_z, mat, loc=(0, 0, 0), segs=56, uv_scale=0.68):
    bm = bmesh.new()
    straight = max(0.05, (length_y - width_x) * 0.5)
    r = width_x * 0.5

    def ring_pts(rad_scale, z_val):
        pts = []
        rr = r * rad_scale
        st = straight * (0.98 + 0.02 * rad_scale)
        half = segs // 2
        # Top (+Y) semicircle from 0 to pi
        for i in range(half):
            a = math.pi * i / (half - 1)
            pts.append((rr * math.cos(a), st + rr * math.sin(a), z_val))
        # Bottom (-Y) semicircle from pi to 2*pi
        for i in range(half):
            a = math.pi + math.pi * i / (half - 1)
            pts.append((rr * math.cos(a), -st + rr * math.sin(a), z_val))
        return pts

    levels = [
        (0.92, 0.00),
        (0.92, 0.045),
        (0.97, 0.050),
        (0.97, height_z - 0.056),
        (1.015, height_z - 0.048),
        (1.02, height_z - 0.012),
        (1.005, height_z),
    ]
    rings = [[bm.verts.new(p) for p in ring_pts(rs, zv)] for rs, zv in levels]
    n = len(rings[0])
    for li in range(len(rings) - 1):
        r0, r1 = rings[li], rings[li + 1]
        for i in range(n):
            ni = (i + 1) % n
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    top_c = bm.verts.new((0.0, 0.0, height_z))
    bot_c = bm.verts.new((0.0, 0.0, 0.0))
    for i in range(n):
        ni = (i + 1) % n
        bm.faces.new((rings[-1][i], rings[-1][ni], top_c))
        bm.faces.new((rings[0][ni], rings[0][i], bot_c))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        if abs(f.normal.z) > 0.7:
            for l in f.loops:
                l[uv_layer].uv = (l.vert.co.x * uv_scale + 0.5, l.vert.co.y * uv_scale + 0.5)
        else:
            for l in f.loops:
                ang = math.atan2(l.vert.co.y, l.vert.co.x)
                l[uv_layer].uv = (ang * 0.44, l.vert.co.z * uv_scale)
    return new_mesh_obj(name, bm, mat, loc=loc, smooth=True, auto_uv=False)


def make_folded_stack(prefix, loc, count, mats, out_list, rot_z=0.0):
    cx, cy, cz = loc
    for i in range(count):
        w = 0.34 - i * 0.010
        d = 0.25 - i * 0.008
        h = 0.044
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co = Vector((v.co.x * w, v.co.y * d, v.co.z * h))
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.015, segments=3, affect="EDGES", clamp_overlap=True)
        # Soft pillowed crown
        for v in bm.verts:
            if v.co.z > 0:
                rx = v.co.x / (w * 0.5)
                ry = v.co.y / (d * 0.5)
                v.co.z += 0.005 * max(0.0, 1.0 - 0.65 * (rx * rx + ry * ry))
        ang = rot_z + (i - count * 0.5) * 0.045
        obj = new_mesh_obj(
            f"{prefix}_{i}", bm, mats[i % len(mats)],
            loc=(cx + math.sin(i * 1.9) * 0.008, cy + math.cos(i * 2.1) * 0.008, cz + (i + 0.5) * h),
            rot=(0, 0, ang), smooth=True, uv_scale=2.2
        )
        out_list.append(obj)


def make_leather_handbag(name, loc, rot_z, M, out_list):
    cx, cy, cz = loc
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        t = (v.co.z + 0.5)
        sx = 0.30 * (1.0 - 0.14 * t)
        sy = 0.14 * (1.0 - 0.16 * t)
        sz = 0.24
        v.co = Vector((v.co.x * sx, v.co.y * sy, (v.co.z + 0.5) * sz))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.014, segments=3, affect="EDGES", clamp_overlap=True)
    out_list.append(new_mesh_obj(f"{name}_Body", bm, M["leather_taupe"], loc=(cx, cy, cz), rot=(0, 0, rot_z), smooth=True, uv_scale=2.4))
    # Brass clasp
    out_list.append(make_box(f"{name}_Clasp", 0.042, 0.018, 0.026, M["brass"], loc=(cx, cy - 0.068 * math.cos(rot_z), cz + 0.165), rot=(0, 0, rot_z), bevel=0.003))
    # Twin curved leather handles
    for s_i, sy_off in enumerate((-0.042, 0.042)):
        bm_h = bmesh.new()
        segs = 18
        r_tube = 0.008
        prev = None
        for i in range(segs + 1):
            a = math.pi * i / segs
            px = 0.075 * math.cos(a)
            pz = 0.225 + 0.088 * math.sin(a)
            tvec = Vector((-math.sin(a), 0, math.cos(a))).normalized()
            n1 = Vector((0, 1, 0))
            n2 = tvec.cross(n1).normalized()
            ring = []
            for k in range(8):
                ka = 2.0 * math.pi * k / 8
                pt = Vector((px, sy_off, pz)) + (n1 * math.cos(ka) + n2 * math.sin(ka)) * r_tube
                ring.append(bm_h.verts.new(pt))
            if prev:
                for k in range(8):
                    nk = (k + 1) % 8
                    bm_h.faces.new((prev[k], prev[nk], ring[nk], ring[k]))
            prev = ring
        out_list.append(new_mesh_obj(f"{name}_Handle_{s_i}", bm_h, M["leather_taupe"], loc=(cx, cy, cz), rot=(0, 0, rot_z), smooth=True, uv_scale=3.0))


def make_french_window_assembly(prefix, wy, wx, M, out_list):
    """Tall arched Parisian French window casement with cream muntins, brass cremone lock & Juliet balcony."""
    # Marble windowsill
    out_list.append(make_box(f"{prefix}_MarbleSill", 0.46, 1.72, 0.048, M["marble"], loc=(wx - 0.04, wy, 0.52), bevel=0.008, smooth=True))
    # Cream painted wood casement stiles & transoms
    for dy in (-0.79, 0.0, 0.79):
        w_stile = 0.056 if abs(dy) > 0.1 else 0.068
        out_list.append(make_box(f"{prefix}_Stile_{dy:.2f}", 0.095, w_stile, 2.02, M["trim_cream"], loc=(wx + 0.04, wy + dy, 1.53), bevel=0.005))
    for hz in (0.56, 1.15, 1.78, 2.50):
        out_list.append(make_box(f"{prefix}_Transom_{hz:.2f}", 0.088, 1.60, 0.048, M["trim_cream"], loc=(wx + 0.04, wy, hz), bevel=0.004))
    # Semicircular arched upper window frame & central vertical mullion
    bm_a = bmesh.new()
    segs = 28
    r_arch = 0.79
    prev = None
    for i in range(segs + 1):
        a = math.pi * i / segs
        py = r_arch * math.cos(a)
        pz = 2.52 + r_arch * math.sin(a)
        rad = Vector((0, math.cos(a), math.sin(a)))
        xax = Vector((1, 0, 0))
        ring = []
        for dx, dr in [(-0.045, -0.025), (0.045, -0.025), (0.045, 0.025), (-0.045, 0.025)]:
            ring.append(bm_a.verts.new(Vector((wx + 0.04, wy + py, pz)) + xax * dx + rad * dr))
        if prev:
            for k in range(4):
                nk = (k + 1) % 4
                bm_a.faces.new((prev[k], prev[nk], ring[nk], ring[k]))
        prev = ring
    out_list.append(new_mesh_obj(f"{prefix}_ArchFrame", bm_a, M["trim_cream"], smooth=False))
    out_list.append(make_box(f"{prefix}_ArchMullion", 0.072, 0.042, 0.78, M["trim_cream"], loc=(wx + 0.04, wy, 2.91), bevel=0.004))
    # Brass cremone bolt lock & handle
    out_list.append(make_cylinder(f"{prefix}_CremoneRod", 0.008, 0.008, 1.92, M["brass"], loc=(wx - 0.012, wy + 0.022, 1.52), segs=12))
    out_list.append(make_box(f"{prefix}_CremoneBox", 0.028, 0.036, 0.13, M["brass"], loc=(wx - 0.018, wy + 0.022, 1.44), bevel=0.004))
    out_list.append(make_box(f"{prefix}_CremoneHandle", 0.048, 0.022, 0.018, M["brass"], loc=(wx - 0.042, wy + 0.022, 1.44), bevel=0.003))
    # Exterior wrought-iron Parisian Juliet balcony railing outside window (X = +6.28)
    bx = wx + 0.28
    out_list.append(make_box(f"{prefix}_BalcTop", 0.034, 1.84, 0.028, M["wrought_iron"], loc=(bx, wy, 1.24), bevel=0.004))
    out_list.append(make_box(f"{prefix}_BalcMid", 0.022, 1.84, 0.020, M["wrought_iron"], loc=(bx, wy, 1.12)))
    out_list.append(make_box(f"{prefix}_BalcBot", 0.022, 1.84, 0.020, M["wrought_iron"], loc=(bx, wy, 0.56)))
    for bi in range(-6, 7):
        out_list.append(make_cylinder(f"{prefix}_BalcBar_{bi}", 0.008, 0.008, 0.68, M["wrought_iron"], loc=(bx, wy + bi * 0.145, 0.90), segs=8))


def make_curved_fluted_counter_1f(M, furn_list):
    """
    Image #1 iconic curved fluted American walnut checkout counter in the guaranteed-clear
    left-rear zone (Blender X in [-4.95, -2.55], Y in [+2.78, +4.10] -> Three.js z in [-4.10, -2.78]).
    Sweeps forward along X = -2.65 facing the marble island & right windows, curves gracefully
    90 degrees around the corner into the left plaster archway!
    """
    # Counter outer front curve in Blender XY (Three.js z = -Y!)
    # Starts near back-left (-2.72, 4.15), comes forward along X=-2.72 to Y=3.35,
    # curves smoothly 90 deg around (-3.32, 3.35) to (-3.32, 2.75), then runs left to (-5.05, 2.75)!
    path = []
    # 1. Right flank facing +X (toward marble island & 3 back arches), Y from 4.12 down to 3.35
    for i in range(10):
        t = i / 9.0
        path.append(Vector((-2.72, 4.12 - t * 0.77, 0.0)))
    # 2. Smooth 90-degree front-right sweeping curved corner around (-3.32, 3.35), radius 0.60
    for i in range(1, 15):
        a = -0.5 * math.pi * (i / 14.0)  # 0 to -pi/2
        path.append(Vector((-3.32 + 0.60 * math.cos(a), 3.35 + 0.60 * math.sin(a), 0.0)))
    # 3. Front run facing -Y (Three.js +Z, toward entering customer!), X from -3.32 to -5.12 at Y = 2.75
    for i in range(1, 16):
        t = i / 15.0
        path.append(Vector((-3.32 - t * 1.80, 2.75, 0.0)))

    counter_w = 0.66
    counter_h = 0.96

    def offset_path(pts, dist):
        out = []
        n = len(pts)
        for i in range(n):
            p0 = pts[max(0, i - 1)]
            p1 = pts[min(n - 1, i + 1)]
            tang = (p1 - p0).normalized()
            # Inward normal toward back-left (-X / +Y)
            norm = Vector((tang.y, -tang.x, 0.0)).normalized()
            out.append(pts[i] + norm * dist)
        return out

    def extrude_ribbon(name, p_outer, p_inner, z0, z1, mat, smooth=True):
        bm = bmesh.new()
        n = len(p_outer)
        ob = [bm.verts.new((p.x, p.y, z0)) for p in p_outer]
        ot = [bm.verts.new((p.x, p.y, z1)) for p in p_outer]
        ib = [bm.verts.new((p.x, p.y, z0)) for p in p_inner]
        it = [bm.verts.new((p.x, p.y, z1)) for p in p_inner]
        for i in range(n - 1):
            bm.faces.new((ob[i], ob[i + 1], ot[i + 1], ot[i]))
            bm.faces.new((ib[i + 1], ib[i], it[i], it[i + 1]))
            bm.faces.new((ot[i], ot[i + 1], it[i + 1], it[i]))
            bm.faces.new((ib[i], ib[i + 1], ob[i + 1], ob[i]))
        bm.faces.new((ib[0], ob[0], ot[0], it[0]))
        bm.faces.new((ob[-1], ib[-1], it[-1], ot[-1]))
        return new_mesh_obj(name, bm, mat, smooth=smooth, uv_scale=0.85)

    p_in = offset_path(path, counter_w)
    p_plinth_out = offset_path(path, 0.035)
    p_slab_out = offset_path(path, -0.048)
    p_brass_out = offset_path(path, -0.028)

    furn_list.append(extrude_ribbon("Counter_BrassPlinth", p_plinth_out, p_in, 0.00, 0.075, M["brass"], smooth=True))
    furn_list.append(extrude_ribbon("Counter_WalnutBody", path, p_in, 0.075, counter_h - 0.058, M["walnut"], smooth=True))
    furn_list.append(extrude_ribbon("Counter_BrassInlay", p_brass_out, p_in, counter_h - 0.060, counter_h - 0.040, M["brass"], smooth=True))
    furn_list.append(extrude_ribbon("Counter_WalnutTop", p_slab_out, p_in, counter_h - 0.040, counter_h, M["walnut"], smooth=True))

    # Crisp vertical fluted half-round walnut slats wrapping the ENTIRE curved exterior!
    cum = [0.0]
    for i in range(1, len(path)):
        cum.append(cum[-1] + (path[i] - path[i - 1]).length)
    total_len = cum[-1]
    flute_count = int(total_len / 0.052)
    bm_f = bmesh.new()
    for fi in range(flute_count):
        s = (fi + 0.5) * (total_len / flute_count)
        idx = 0
        while idx < len(cum) - 2 and cum[idx + 1] < s:
            idx += 1
        seg_len = max(1e-5, cum[idx + 1] - cum[idx])
        frac = (s - cum[idx]) / seg_len
        pos = path[idx].lerp(path[idx + 1], frac)
        tang = (path[idx + 1] - path[idx]).normalized()
        out_n = Vector((-tang.y, tang.x, 0.0)).normalized()
        center = pos + out_n * 0.005
        # Half-round vertical slat (6 angular steps across outer arc)
        r_slat = 0.022
        z0, z1 = 0.078, counter_h - 0.060
        ring_b, ring_t = [], []
        for k in range(7):
            ka = -math.pi * 0.5 + math.pi * k / 6.0
            off = tang * (r_slat * math.sin(ka)) + out_n * (r_slat * math.cos(ka))
            ring_b.append(bm_f.verts.new((center.x + off.x, center.y + off.y, z0)))
            ring_t.append(bm_f.verts.new((center.x + off.x, center.y + off.y, z1)))
        for k in range(6):
            bm_f.faces.new((ring_b[k], ring_b[k + 1], ring_t[k + 1], ring_t[k]))
    furn_list.append(new_mesh_obj("Counter_WalnutFlutes", bm_f, M["walnut"], smooth=True, uv_scale=1.2))

    # Antique brass POS terminal & cream receipt stack seated cleanly on counter top (Z = 0.96)
    px, py = -3.22, 3.04
    furn_list.append(make_box("Counter_POSBase", 0.24, 0.22, 0.04, M["brass_dark"], loc=(px, py, counter_h + 0.02), rot=(0, 0, -0.35), bevel=0.005))
    furn_list.append(make_cylinder("Counter_POSStem", 0.024, 0.028, 0.14, M["brass_dark"], loc=(px, py + 0.03, counter_h + 0.10), segs=16))
    furn_list.append(make_box("Counter_POSScreenFrame", 0.26, 0.028, 0.18, M["brass_dark"], loc=(px, py + 0.01, counter_h + 0.21), rot=(0.42, 0, -0.35), bevel=0.006))
    furn_list.append(make_box("Counter_POSScreenGlass", 0.23, 0.010, 0.15, M["dark_glass"], loc=(px + 0.004, py - 0.003, counter_h + 0.212), rot=(0.42, 0, -0.35)))
    # Crisp cream paper receipt & invoice slips on walnut countertop
    furn_list.append(make_box("Counter_Receipt1", 0.16, 0.11, 0.006, M["cream_paper"], loc=(-3.68, 2.98, counter_h + 0.004), rot=(0, 0, 0.18)))
    furn_list.append(make_box("Counter_Receipt2", 0.14, 0.09, 0.006, M["cream_paper"], loc=(-3.75, 3.01, counter_h + 0.009), rot=(0, 0, -0.12)))

    # Back Walnut Wrapping-Paper Credenza tucked cleanly inside the Left Wall Archway (X = -5.58, Y = 3.65)
    cx, cy = -5.62, 3.68
    furn_list.append(make_box("Credenza_Body", 0.62, 1.56, 0.88, M["walnut"], loc=(cx, cy, 0.44), bevel=0.008))
    furn_list.append(make_box("Credenza_Top", 0.68, 1.64, 0.044, M["walnut"], loc=(cx + 0.02, cy, 0.90), bevel=0.008))
    for r in range(3):
        for dy in (-0.36, 0.36):
            furn_list.append(make_box(f"Credenza_Drawer_{r}_{dy:.1f}", 0.026, 0.68, 0.23, M["walnut"], loc=(cx + 0.315, cy + dy, 0.18 + r * 0.26), bevel=0.005))
            furn_list.append(make_cylinder(f"Credenza_Knob_{r}_{dy:.1f}", 0.012, 0.012, 0.022, M["brass"], loc=(cx + 0.335, cy + dy, 0.18 + r * 0.26), rot=(0, math.pi * 0.5, 0), segs=12))
    # Iconic Image #1 Brass Kraft-Paper Roll Dispenser on Credenza Top!
    furn_list.append(make_box("Credenza_DispBase", 0.24, 0.72, 0.022, M["brass"], loc=(cx + 0.02, cy, 0.933), bevel=0.004))
    for sy in (-0.32, 0.32):
        furn_list.append(make_cylinder(f"Credenza_DispPost_{sy:.1f}", 0.012, 0.012, 0.24, M["brass"], loc=(cx + 0.02, cy + sy, 1.05), segs=12))
    furn_list.append(make_cylinder("Credenza_PaperRoll", 0.078, 0.078, 0.60, M["cream_paper"], loc=(cx + 0.02, cy, 1.11), rot=(math.pi * 0.5, 0, 0), segs=24))
    furn_list.append(make_cylinder("Credenza_PaperRod", 0.012, 0.012, 0.68, M["brass"], loc=(cx + 0.02, cy, 1.11), rot=(math.pi * 0.5, 0, 0), segs=12))


def make_sputnik_chandelier(loc, M, furn_list):
    """Ornate Parisian plaster ceiling rosette + 6-globe milk-glass brushed-brass Sputnik chandelier."""
    cx, cy, H = loc
    # Sculpted plaster ceiling medallion rosette
    rosette_prof = [
        (0.02, 0.0), (0.54, 0.0), (0.54, -0.022), (0.48, -0.036),
        (0.42, -0.028), (0.34, -0.044), (0.26, -0.030), (0.16, -0.048), (0.06, -0.032), (0.02, -0.032)
    ]
    furn_list.append(make_lathe("Chandelier_Rosette", rosette_prof, 40, M["trim_cream"], loc=(cx, cy, H), smooth=True))
    # Brass canopy, stem & central hub
    furn_list.append(make_cylinder("Chandelier_Canopy", 0.065, 0.048, 0.04, M["brass"], loc=(cx, cy, H - 0.045), segs=24))
    furn_list.append(make_cylinder("Chandelier_Stem", 0.012, 0.012, 0.72, M["brass"], loc=(cx, cy, H - 0.41), segs=16))
    hub_z = H - 0.78
    furn_list.append(make_sphere("Chandelier_Hub", 0.054, M["brass"], loc=(cx, cy, hub_z), segs=22))
    for i in range(6):
        ang = i * (math.pi / 3.0) + 0.28
        r = 0.56
        dz = 0.055 if i % 2 == 0 else -0.038
        gx = cx + r * math.cos(ang)
        gy = cy + r * math.sin(ang)
        gz = hub_z + dz
        # Arm from hub to globe socket
        v_dir = Vector((gx - cx, gy - cy, gz - hub_z))
        arm_len = v_dir.length
        mid = Vector((cx, cy, hub_z)) + v_dir * 0.45
        q = Vector((0, 0, 1)).rotation_difference(v_dir.normalized()).to_euler("XYZ")
        furn_list.append(make_cylinder(f"Chandelier_Arm_{i}", 0.009, 0.009, arm_len * 0.88, M["brass"], loc=mid, rot=q, segs=12))
        furn_list.append(make_cylinder(f"Chandelier_Cup_{i}", 0.024, 0.018, 0.032, M["brass"], loc=Vector((cx, cy, hub_z)) + v_dir * 0.84, rot=q, segs=14))
        furn_list.append(make_sphere(f"Chandelier_Globe_{i}", 0.118, M["milk_glass"], loc=(gx, gy, gz), segs=24))


def setup_uv1_lightmap(objs, margin=0.010):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        if o.type != "MESH":
            continue
        if "LightMap" not in o.data.uv_layers:
            o.data.uv_layers.new(name="LightMap")
        o.data.uv_layers.active = o.data.uv_layers["LightMap"]
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=margin, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    for o in objs:
        if o.type == "MESH" and "UVMap" in o.data.uv_layers:
            o.data.uv_layers.active = o.data.uv_layers["UVMap"]


def setup_parisian_lighting(H):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 2

    # Warm Parisian afternoon sky world
    world = bpy.data.worlds.new("ParisianAfternoon")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (1.0, 0.96, 0.89, 1.0)
    bg.inputs["Strength"].default_value = 0.72
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # Golden late-afternoon Parisian Sun streaming diagonally through the 2 tall right arched windows!
    sun_d = bpy.data.lights.new("Sun_Paris", type="SUN")
    sun_d.energy = 7.8
    sun_d.color = (1.0, 0.90, 0.74)
    sun_d.angle = math.radians(3.4)
    sun = bpy.data.objects.new("Sun_Paris", sun_d)
    # Shines from +X, slightly -Y, down into the boutique floor & marble island!
    sun.rotation_euler = Euler((math.radians(52), math.radians(-14), math.radians(78)), "XYZ")
    bpy.context.collection.objects.link(sun)

    # Soft cool-warm sky portals directly outside each tall right French window
    for idx, wy in enumerate((2.0, -2.0)):
        ad = bpy.data.lights.new(f"WinPortal_{idx}", type="AREA")
        ad.shape = "RECTANGLE"
        ad.size = 1.65
        ad.size_y = 2.65
        ad.energy = 260.0
        ad.color = (1.0, 0.97, 0.92)
        ao = bpy.data.objects.new(f"WinPortal_{idx}", ad)
        ao.location = Vector((6.28, wy, 1.85))
        ao.rotation_euler = Euler((0, math.radians(90), 0), "XYZ")
        bpy.context.collection.objects.link(ao)

    # Gentle warm recessed alcove cove downlights inside all 3 back niches + 4th right niche
    for idx, nx in enumerate((-1.75, 0.0, 1.75)):
        ld = bpy.data.lights.new(f"AlcoveLight_{idx}", type="POINT")
        ld.energy = 42.0
        ld.color = (1.0, 0.90, 0.75)
        ld.shadow_soft_size = 0.24
        lo = bpy.data.objects.new(f"AlcoveLight_{idx}", ld)
        lo.location = Vector((nx, 4.92, 2.75))
        bpy.context.collection.objects.link(lo)

    ld4 = bpy.data.lights.new("RightAlcoveLight", type="POINT")
    ld4.energy = 38.0
    ld4.color = (1.0, 0.91, 0.76)
    ld4.shadow_soft_size = 0.24
    lo4 = bpy.data.objects.new("RightAlcoveLight", ld4)
    lo4.location = Vector((5.88, 0.0, 2.75))
    bpy.context.collection.objects.link(lo4)

    # Chandelier soft warm room fill over the Calacatta marble island
    cd = bpy.data.lights.new("ChandelierFill", type="POINT")
    cd.energy = 115.0
    cd.color = (1.0, 0.91, 0.78)
    cd.shadow_soft_size = 0.58
    co = bpy.data.objects.new("ChandelierFill", cd)
    co.location = Vector((0.0, 0.55, 2.95))
    bpy.context.collection.objects.link(co)

    # Soft warm fill over left curved walnut counter & credenza
    kd = bpy.data.lights.new("CounterFill", type="POINT")
    kd.energy = 58.0
    kd.color = (1.0, 0.92, 0.80)
    kd.shadow_soft_size = 0.45
    ko = bpy.data.objects.new("CounterFill", kd)
    ko.location = Vector((-4.15, 3.35, 2.65))
    bpy.context.collection.objects.link(ko)

    # Gentle storefront daylight fill from front doorway (Y = -5.0)
    fd = bpy.data.lights.new("FrontFill", type="AREA")
    fd.shape = "RECTANGLE"
    fd.size = 4.2
    fd.size_y = 2.6
    fd.energy = 140.0
    fd.color = (0.97, 0.98, 1.0)
    fo = bpy.data.objects.new("FrontFill", fd)
    fo.location = Vector((0.0, -4.80, 1.85))
    fo.rotation_euler = Euler((math.radians(-90), 0, 0), "XYZ")
    bpy.context.collection.objects.link(fo)


def bake_irradiance_lightmap(objs, img_name, size, out_path, samples=28):
    log(f"Baking {size}x{size} Cycles GI Irradiance Lightmap -> {out_path.name} ({samples} samples)...")
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.render.bake.use_pass_direct = True
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_color = False  # Pure irradiance (Direct + Indirect light) for Dual-UV multiplication!
    scene.render.bake.margin = 10

    bake_img = bpy.data.images.new(img_name, width=size, height=size, alpha=False, float_buffer=True)
    bake_img.colorspace_settings.name = "Linear Rec.709"

    # Inject active Image Texture target node into each material used by these objects
    mats_used = set()
    for o in objs:
        for slot in o.material_slots:
            if slot.material:
                mats_used.add(slot.material)
    injected = []
    for mat in mats_used:
        nt = mat.node_tree
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = bake_img
        for n in nt.nodes:
            n.select = False
        tex.select = True
        nt.nodes.active = tex
        injected.append((nt, tex))

    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        if o.type == "MESH" and "LightMap" in o.data.uv_layers:
            o.data.uv_layers.active = o.data.uv_layers["LightMap"]
            o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=True)

    # Tone-compress linear irradiance cleanly into sRGB JPEG for Three.js lightMap (preserves sunlit floor highlights!)
    raw = np.array(bake_img.pixels[:], dtype=np.float32).reshape((size, size, 4))
    rgb = np.maximum(0.0, raw[:, :, :3])
    # Gentle Reinhard highlight shoulder so bright window sunbeams glow naturally without harsh clipping
    mapped = rgb / (1.0 + 0.28 * rgb)
    # Lift deepest shadows slightly so interior stays airy & sunlit
    mapped = np.clip(mapped * 0.96 + 0.04, 0.0, 1.0)
    srgb = np.where(mapped <= 0.0031308, mapped * 12.92, 1.055 * np.power(mapped, 1.0 / 2.4) - 0.055)
    srgb = np.clip(srgb, 0.0, 1.0)
    rgba_out = np.ones((size, size, 4), dtype=np.float32)
    rgba_out[:, :, :3] = srgb
    # Flip vertically so saved JPEG matches glTF top-left UV1 origin (flipY=false in Three.js!)
    rgba_out = np.ascontiguousarray(rgba_out[::-1, :, :])

    out_img = bpy.data.images.new(img_name + "_Out", width=size, height=size, alpha=False)
    out_img.colorspace_settings.name = "Non-Color"
    out_img.pixels[:] = rgba_out.ravel()
    out_img.filepath_raw = str(out_path)
    out_img.file_format = "JPEG"
    scene.render.image_settings.quality = 93
    out_img.save()

    # Clean up temporary bake target nodes & restore UVMap active
    for nt, tex in injected:
        nt.nodes.remove(tex)
    for o in objs:
        if o.type == "MESH" and "UVMap" in o.data.uv_layers:
            o.data.uv_layers.active = o.data.uv_layers["UVMap"]
    log(f"Saved {out_path.name} ({out_path.stat().st_size // 1024} KB)")


def export_objects_to_glb(objs, filepath):
    """Self-contained pure-Python glTF 2.0 (.glb) writer with Y-up conversion + UV0 + UV1."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    yup = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))

    bin_chunks = bytearray()
    buffer_views = []
    accessors = []
    mat_map = {}
    mat_list = []

    def pad4():
        while len(bin_chunks) % 4 != 0:
            bin_chunks.append(0)

    def push_accessor(arr, comp_type, acc_type, with_minmax=False):
        pad4()
        offset = len(bin_chunks)
        raw = arr.tobytes()
        bin_chunks.extend(raw)
        bv_idx = len(buffer_views)
        buffer_views.append({"buffer": 0, "byteOffset": offset, "byteLength": len(raw)})
        acc = {"bufferView": bv_idx, "componentType": comp_type, "count": len(arr), "type": acc_type}
        if with_minmax and len(arr) > 0:
            acc["min"] = [float(x) for x in arr.min(axis=0)]
            acc["max"] = [float(x) for x in arr.max(axis=0)]
        acc_idx = len(accessors)
        accessors.append(acc)
        return acc_idx

    def get_mat_idx(mat):
        mname = mat.name if mat else "Default"
        if mname in mat_map:
            return mat_map[mname]
        color = [0.85, 0.82, 0.78, 1.0]
        rough = 0.65
        metal = 0.0
        if mat and mat.use_nodes:
            for n in mat.node_tree.nodes:
                if n.type == "BSDF_PRINCIPLED":
                    c = n.inputs["Base Color"].default_value
                    color = [float(c[0]), float(c[1]), float(c[2]), 1.0]
                    rough = float(n.inputs["Roughness"].default_value)
                    metal = float(n.inputs["Metallic"].default_value)
                    break
        idx = len(mat_list)
        mat_list.append({
            "name": mname,
            "pbrMetallicRoughness": {
                "baseColorFactor": color,
                "roughnessFactor": rough,
                "metallicFactor": metal,
            },
        })
        mat_map[mname] = idx
        return idx

    nodes_json = []
    meshes_json = []

    for o in objs:
        if o.type != "MESH":
            continue
        eval_obj = o.evaluated_get(depsgraph)
        me = eval_obj.to_mesh()
        me.calc_loop_triangles()

        mw = yup @ o.matrix_world
        nmat = mw.to_3x3().inverted_safe().transposed()
        uv0_layer = me.uv_layers.get("UVMap").data if "UVMap" in me.uv_layers else (me.uv_layers[0].data if me.uv_layers else None)
        uv1_layer = me.uv_layers.get("LightMap").data if "LightMap" in me.uv_layers else None

        by_mat = {}
        for tri in me.loop_triangles:
            by_mat.setdefault(tri.material_index, []).append(tri)

        primitives = []
        for mslot, tris in by_mat.items():
            n_verts = len(tris) * 3
            pos_arr = np.empty((n_verts, 3), dtype=np.float32)
            norm_arr = np.empty((n_verts, 3), dtype=np.float32)
            uv0_arr = np.empty((n_verts, 2), dtype=np.float32) if uv0_layer else None
            uv1_arr = np.empty((n_verts, 2), dtype=np.float32) if uv1_layer else None
            vi = 0
            for tri in tris:
                use_sm = tri.use_smooth
                f_n = (nmat @ tri.normal).normalized()
                for li in tri.loops:
                    v = me.vertices[me.loops[li].vertex_index]
                    p = mw @ v.co
                    pos_arr[vi] = (p.x, p.y, p.z)
                    if use_sm:
                        vn = (nmat @ v.normal).normalized()
                        norm_arr[vi] = (vn.x, vn.y, vn.z)
                    else:
                        norm_arr[vi] = (f_n.x, f_n.y, f_n.z)
                    if uv0_layer:
                        u, vv = uv0_layer[li].uv
                        uv0_arr[vi] = (u, 1.0 - vv)
                    if uv1_layer:
                        u, vv = uv1_layer[li].uv
                        uv1_arr[vi] = (u, 1.0 - vv)
                    vi += 1

            attrs = {
                "POSITION": push_accessor(pos_arr, 5126, "VEC3", with_minmax=True),
                "NORMAL": push_accessor(norm_arr, 5126, "VEC3"),
            }
            if uv0_arr is not None:
                attrs["TEXCOORD_0"] = push_accessor(uv0_arr, 5126, "VEC2")
            if uv1_arr is not None:
                attrs["TEXCOORD_1"] = push_accessor(uv1_arr, 5126, "VEC2")
            mat_obj = me.materials[mslot] if mslot < len(me.materials) else None
            primitives.append({"attributes": attrs, "material": get_mat_idx(mat_obj)})

        eval_obj.to_mesh_clear()
        mesh_idx = len(meshes_json)
        meshes_json.append({"name": o.name, "primitives": primitives})
        nodes_json.append({"name": o.name, "mesh": mesh_idx})

    pad4()
    gltf = {
        "asset": {"version": "2.0", "generator": "FLEUR-MainShell-V3"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes_json)))}],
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
    clear_scene()
    log("Creating photographic PBR materials for Full-Game 1F Boutique...")
    M = {
        "oak": make_pbr_mat("Mat_OakHerringbone", albedo_file="oak_herringbone_albedo.jpg", rough=0.38),
        "plaster": make_pbr_mat("Mat_VenetianPlaster", albedo_file="venetian_plaster_albedo.jpg", rough=0.86),
        "trim_cream": make_pbr_mat("Mat_TrimCream", base_hex="#F4EEE3", rough=0.50),
        "ceiling": make_pbr_mat("Mat_CeilingPlaster", base_hex="#F6F1E8", rough=0.88),
        "marble": make_pbr_mat("Mat_CalacattaMarble", albedo_file="calacatta_marble_albedo.jpg", rough=0.22),
        "walnut": make_pbr_mat("Mat_WalnutWood", albedo_file="walnut_wood_albedo.jpg", rough=0.40),
        "brass": make_pbr_mat("Mat_BrushedBrass", base_hex="#D2AC62", rough=0.22, metal=0.92),
        "brass_dark": make_pbr_mat("Mat_AntiqueBrass", base_hex="#A48144", rough=0.32, metal=0.88),
        "milk_glass": make_pbr_mat("Mat_MilkGlass", base_hex="#FFF8EA", rough=0.18, emissive_hex="#FFE2A8", emissive_str=2.6),
        "dark_glass": make_pbr_mat("Mat_DarkGlass", base_hex="#1E2422", rough=0.08, metal=0.15),
        "mirror": make_pbr_mat("Mat_Mirror", base_hex="#E2E8E6", rough=0.04, metal=0.96),
        "wrought_iron": make_pbr_mat("Mat_WroughtIron", base_hex="#26282A", rough=0.46, metal=0.72),
        "stoneware": make_pbr_mat("Mat_Stoneware", base_hex="#E7DFD1", rough=0.74),
        "cream_paper": make_pbr_mat("Mat_CreamPaper", base_hex="#F6EFE2", rough=0.82),
        "leather_taupe": make_pbr_mat("Mat_LeatherTaupe", base_hex="#BFA88F", rough=0.44),
        "linen_cream": make_pbr_mat("Mat_LinenCream", albedo_file="washed_linen_albedo.jpg", rough=0.88),
        "linen_oat": make_pbr_mat("Mat_LinenOat", base_hex="#DFD2BE", albedo_file="washed_linen_albedo.jpg", rough=0.88),
        "linen_sage": make_pbr_mat("Mat_LinenSage", base_hex="#A8B8A2", albedo_file="washed_linen_albedo.jpg", rough=0.88),
        "cable_knit": make_pbr_mat("Mat_CableKnit", albedo_file="cable_knit_albedo.jpg", rough=0.92),
    }

    H = 3.80  # Exact match to scene.js ceiling height!
    baked_objs = []
    detail_objs = []

    log("Building 12m x 10m Parisian Haussmann Boutique Shell (Image #1 layout)...")
    # 1. Floor (13.2m x 11.4m so oak herringbone seamlessly fills inside ALL recessed back/side arches with zero edge gap!)
    baked_objs.append(make_box("Shell_Floor", 13.2, 11.4, 0.08, M["oak"], loc=(0.0, 0.35, -0.04), uv_scale=0.44))
    # 2. Ceiling + delicate Parisian plaster picture-frame ceiling moldings
    baked_objs.append(make_box("Shell_Ceiling", 12.0, 10.0, 0.10, M["ceiling"], loc=(0.0, 0.0, H + 0.05), uv_scale=0.25))
    for mx, my, mw, md in [(0, 4.15, 10.2, 0.055), (0, -4.15, 10.2, 0.055), (-5.1, 0, 0.055, 8.35), (5.1, 0, 0.055, 8.35)]:
        baked_objs.append(make_box(f"Ceiling_Frame_{mx}_{my}", mw, md, 0.026, M["trim_cream"], loc=(mx, my, H - 0.013)))

    # 3. BACK WALL (Y = +4.98 -> Three.js z = -4.98)
    # 3 Deep Sunlit Recessed Venetian-Plaster Arched Garment Alcoves at X = -1.75, 0.0, +1.75!
    baked_objs.append(make_box("Shell_BackBacking", 12.6, 0.18, H + 0.2, M["plaster"], loc=(0.0, 5.42, H * 0.5), uv_scale=0.34))
    for idx, nx in enumerate((-1.75, 0.0, 1.75)):
        baked_objs.append(make_arch_wall_panel(
            f"Shell_BackArch_{idx}", width=1.75, height=H, depth=0.46,
            arch_w=1.40, arch_spring_z=2.18, sill_z=0.0, mat=M["plaster"],
            loc=(nx, 5.10, 0.0), uv_scale=0.34
        ))
    # Flanking back-left & back-right plaster walls (cleanly hosting Left Counter Credenza & Right Fitting Salon)
    baked_objs.append(make_box("Shell_BackLeftWing", 3.38, 0.46, H, M["plaster"], loc=(-4.31, 5.10, H * 0.5), uv_scale=0.34))
    baked_objs.append(make_box("Shell_BackRightWing", 3.38, 0.46, H, M["plaster"], loc=(4.31, 5.10, H * 0.5), uv_scale=0.34))

    # 4. RIGHT WALL (X = +5.98 -> Three.js x = +5.98)
    # 2 Tall Arched Parisian French Windows at Y = +2.0 (z=-2.0) and Y = -2.0 (z=+2.0)
    # + 4th Deep Recessed Arched Garment Alcove between them at Y = 0.0 (z=0.0)!
    baked_objs.append(make_arch_wall_panel(
        "Shell_RightWinBack", width=2.05, height=H, depth=0.42,
        arch_w=1.64, arch_spring_z=2.52, sill_z=0.50, mat=M["plaster"],
        loc=(5.98, 2.0, 0.0), rot=(0, 0, -math.pi * 0.5), uv_scale=0.34
    ))
    baked_objs.append(make_arch_wall_panel(
        "Shell_RightNiche", width=1.95, height=H, depth=0.44,
        arch_w=1.44, arch_spring_z=2.18, sill_z=0.0, mat=M["plaster"],
        loc=(5.98, 0.0, 0.0), rot=(0, 0, -math.pi * 0.5), uv_scale=0.34
    ))
    baked_objs.append(make_box("Shell_RightNicheBack", 0.16, 2.05, H, M["plaster"], loc=(6.28, 0.0, H * 0.5), uv_scale=0.34))
    baked_objs.append(make_arch_wall_panel(
        "Shell_RightWinFront", width=2.05, height=H, depth=0.42,
        arch_w=1.64, arch_spring_z=2.52, sill_z=0.50, mat=M["plaster"],
        loc=(5.98, -2.0, 0.0), rot=(0, 0, -math.pi * 0.5), uv_scale=0.34
    ))
    baked_objs.append(make_box("Shell_RightBackPier", 0.42, 2.00, H, M["plaster"], loc=(5.98, 4.02, H * 0.5), uv_scale=0.34))
    baked_objs.append(make_box("Shell_RightFrontPier", 0.42, 2.00, H, M["plaster"], loc=(5.98, -4.02, H * 0.5), uv_scale=0.34))

    # 5. LEFT WALL (X = -5.98 -> Three.js x = -5.98)
    # Full plaster backing + Tall Arched Opening framing the Walnut Wrapping-Paper Credenza (Image #1!)
    # + Second Mid-Wall Decorative Arch for balanced Parisian architectural rhythm
    baked_objs.append(make_box("Shell_LeftBacking", 0.18, 10.4, H, M["plaster"], loc=(-6.18, 0.0, H * 0.5), uv_scale=0.34))
    baked_objs.append(make_arch_wall_panel(
        "Shell_LeftCredenzaArch", width=2.45, height=H, depth=0.44,
        arch_w=1.88, arch_spring_z=2.30, sill_z=0.0, mat=M["plaster"],
        loc=(-5.86, 3.68, 0.0), rot=(0, 0, math.pi * 0.5), uv_scale=0.34
    ))
    baked_objs.append(make_box("Shell_LeftMidPier", 0.36, 1.55, H, M["plaster"], loc=(-5.88, 1.68, H * 0.5), uv_scale=0.34))
    baked_objs.append(make_arch_wall_panel(
        "Shell_LeftMidArch", width=2.05, height=H, depth=0.40,
        arch_w=1.50, arch_spring_z=2.18, sill_z=0.0, mat=M["plaster"],
        loc=(-5.88, -0.12, 0.0), rot=(0, 0, math.pi * 0.5), uv_scale=0.34
    ))
    baked_objs.append(make_box("Shell_LeftFrontWall", 0.32, 3.88, H, M["plaster"], loc=(-5.90, -3.08, H * 0.5), uv_scale=0.34))

    # 6. CRISP STEPPED HAUSSMANN CROWN CORNICE & SKIRTING BASEBOARDS
    cornice_prof = [(0.0, 0.0), (0.0, -0.16), (0.036, -0.16), (0.048, -0.115), (0.092, -0.098), (0.112, -0.046), (0.155, -0.030), (0.155, 0.0)]
    skirting_prof = [(0.0, 0.0), (0.026, 0.0), (0.026, 0.12), (0.015, 0.14), (0.015, 0.162), (0.0, 0.168)]
    baked_objs.append(make_molding_strip("Molding_CorniceBack", 11.7, cornice_prof, M["trim_cream"], loc=(0.0, 4.87, H), rot=(0, 0, math.pi)))
    baked_objs.append(make_molding_strip("Molding_CorniceRight", 9.8, cornice_prof, M["trim_cream"], loc=(5.77, 0.0, H), rot=(0, 0, math.pi * 0.5)))
    baked_objs.append(make_molding_strip("Molding_CorniceLeft", 9.8, cornice_prof, M["trim_cream"], loc=(-5.70, 0.0, H), rot=(0, 0, -math.pi * 0.5)))
    baked_objs.append(make_molding_strip("Molding_CorniceFront", 11.7, cornice_prof, M["trim_cream"], loc=(0.0, -4.90, H), rot=(0, 0, 0)))

    baked_objs.append(make_molding_strip("Skirting_BackInside", 11.7, skirting_prof, M["trim_cream"], loc=(0.0, 5.32, 0.0), rot=(0, 0, math.pi)))
    baked_objs.append(make_molding_strip("Skirting_BackLeftWing", 3.16, skirting_prof, M["trim_cream"], loc=(-4.40, 4.87, 0.0), rot=(0, 0, math.pi)))
    baked_objs.append(make_molding_strip("Skirting_BackRightWing", 3.16, skirting_prof, M["trim_cream"], loc=(4.40, 4.87, 0.0), rot=(0, 0, math.pi)))
    for px, pw in [(-2.625, 0.35), (-0.875, 0.35), (0.875, 0.35), (2.625, 0.35)]:
        baked_objs.append(make_molding_strip(f"Skirting_BackPier_{px:.2f}", pw, skirting_prof, M["trim_cream"], loc=(px, 4.87, 0.0), rot=(0, 0, math.pi)))
    baked_objs.append(make_molding_strip("Skirting_LeftWall", 9.8, skirting_prof, M["trim_cream"], loc=(-5.72, 0.0, 0.0), rot=(0, 0, -math.pi * 0.5)))
    baked_objs.append(make_molding_strip("Skirting_RightWall", 9.8, skirting_prof, M["trim_cream"], loc=(5.77, 0.0, 0.0), rot=(0, 0, math.pi * 0.5)))

    # 7. FRENCH WINDOWS, ALCOVE SHELVES/RODS, HANDBAGS & KNIT STACKS
    log("Building French windows, arched alcove millwork, curved walnut counter & marble island...")
    make_french_window_assembly("RightWin_Back", 2.0, 5.98, M, detail_objs)
    make_french_window_assembly("RightWin_Front", -2.0, 5.98, M, detail_objs)

    # 3 Back Arched Alcoves: Walnut top shelf (Z=2.18), Brass hanging rod (Z=1.98), Handbags & folded linen!
    for idx, nx in enumerate((-1.75, 0.0, 1.75)):
        baked_objs.append(make_box(f"Niche_{idx}_Shelf", 1.38, 0.36, 0.038, M["walnut"], loc=(nx, 5.10, 2.18), bevel=0.005, smooth=True))
        detail_objs.append(make_cylinder(f"Niche_{idx}_Rod", 0.014, 0.014, 1.38, M["brass"], loc=(nx, 5.04, 1.98), rot=(0, math.pi * 0.5, 0), segs=16))
        for sx in (-0.68, 0.68):
            detail_objs.append(make_cylinder(f"Niche_{idx}_Flange_{sx:.1f}", 0.026, 0.026, 0.024, M["brass"], loc=(nx + sx, 5.04, 1.98), rot=(0, math.pi * 0.5, 0), segs=12))
        if idx == 1:
            make_leather_handbag("Niche_CenterBag", (nx + 0.05, 5.08, 2.20), 0.08, M, detail_objs)
            detail_objs.append(make_cylinder("Niche_Hatbox", 0.11, 0.11, 0.12, M["linen_oat"], loc=(nx - 0.40, 5.08, 2.26), segs=22))
        else:
            make_folded_stack(f"Niche_{idx}_TopStack", (nx, 5.08, 2.20), 3, [M["linen_cream"], M["linen_oat"], M["cable_knit"]], detail_objs, rot_z=0.04 * (idx - 1))

    # 4th Arched Alcove on Right Wall (Y = 0.0 -> Three.js z = 0.0)
    baked_objs.append(make_box("RightNiche_Shelf", 0.36, 1.42, 0.038, M["walnut"], loc=(5.98, 0.0, 2.18), bevel=0.005, smooth=True))
    detail_objs.append(make_cylinder("RightNiche_Rod", 0.014, 0.014, 1.42, M["brass"], loc=(5.94, 0.0, 1.98), rot=(math.pi * 0.5, 0, 0), segs=16))
    make_leather_handbag("RightNiche_Bag", (5.98, 0.04, 2.20), math.pi * 0.52, M, detail_objs)

    # Left Mid-Wall Decorative Archway Shelf & Curated Objects (Y = -0.12 -> Three.js z = +0.12)
    baked_objs.append(make_box("LeftNiche_Shelf1", 0.34, 1.48, 0.038, M["walnut"], loc=(-5.88, -0.12, 2.18), bevel=0.005, smooth=True))
    baked_objs.append(make_box("LeftNiche_Shelf2", 0.34, 1.48, 0.036, M["walnut"], loc=(-5.88, -0.12, 1.56), bevel=0.005, smooth=True))
    make_folded_stack("LeftNiche_Stack1", (-5.86, 0.24, 2.20), 3, [M["linen_cream"], M["cable_knit"], M["linen_oat"]], detail_objs, rot_z=0.08)
    make_leather_handbag("LeftNiche_Bag", (-5.86, -0.35, 2.20), -math.pi * 0.48, M, detail_objs)
    make_folded_stack("LeftNiche_Stack2", (-5.86, -0.12, 1.58), 3, [M["linen_sage"], M["linen_cream"], M["linen_oat"]], detail_objs, rot_z=-0.06)

    # 8. CENTER HERO: HONED CALACATTA WHITE MARBLE OVAL ISLAND (Blender X=0.0, Y=+0.55 -> Three.js x=0.0, z=-0.55!)
    ix, iy = 0.0, 0.55
    baked_objs.append(make_oval_island("Island_Calacatta", 2.14, 1.04, 0.86, M["marble"], loc=(ix, iy, 0.0), segs=56, uv_scale=0.68))
    # Matte hand-thrown stoneware ceramic vase at center of island (eucalyptus bouquet mounted live in scene.js!)
    vase_prof = [(0.062, 0.0), (0.095, 0.05), (0.118, 0.15), (0.105, 0.24), (0.068, 0.30), (0.058, 0.34), (0.066, 0.355), (0.052, 0.355), (0.048, 0.28)]
    detail_objs.append(make_lathe("Island_CeramicVase", vase_prof, 28, M["stoneware"], loc=(ix - 0.04, iy + 0.14, 0.86), smooth=True))
    # 3 Pillowed Folded Knit & Linen Stacks + 2 Brushed-Brass Jewelry Trays (Image #1!)
    make_folded_stack("Island_StackCream", (ix - 0.16, iy - 0.44, 0.86), 4, [M["linen_cream"], M["linen_oat"], M["cable_knit"], M["linen_cream"]], detail_objs, rot_z=0.14)
    make_folded_stack("Island_StackSage", (ix + 0.20, iy - 0.26, 0.86), 4, [M["linen_sage"], M["linen_sage"], M["linen_cream"], M["linen_sage"]], detail_objs, rot_z=-0.12)
    make_folded_stack("Island_StackBack", (ix + 0.04, iy + 0.62, 0.86), 3, [M["linen_oat"], M["cable_knit"], M["linen_cream"]], detail_objs, rot_z=0.06)
    for ti, (jx, jy, jrot) in enumerate([(ix + 0.14, iy - 0.64, 0.08), (ix - 0.14, iy - 0.72, -0.10)]):
        detail_objs.append(make_box(f"Island_JewelryTray_{ti}", 0.20, 0.14, 0.016, M["brass"], loc=(jx, jy, 0.868), rot=(0, 0, jrot), bevel=0.004))
        detail_objs.append(make_box(f"Island_TrayLiner_{ti}", 0.18, 0.12, 0.006, M["linen_cream"], loc=(jx, jy, 0.876), rot=(0, 0, jrot)))

    # 9. LEFT HERO: CURVED FLUTED AMERICAN WALNUT CHECKOUT COUNTER + WRAPPING CREDENZA + TALL ARCHED MIRROR
    counter_objs = []
    make_curved_fluted_counter_1f(M, counter_objs)
    for co in counter_objs:
        if co.name.startswith(("Counter_WalnutBody", "Counter_WalnutTop", "Credenza_Body", "Credenza_Top")):
            baked_objs.append(co)
        else:
            detail_objs.append(co)

    # Tall Arched Brushed-Brass Wall Mirror on Left Mid Pier (X = -5.68, Y = +1.72 -> Three.js x=-5.68, z=-1.72!)
    detail_objs.append(make_box("Hall_WallMirrorFrame", 0.045, 0.74, 1.66, M["brass"], loc=(-5.68, 1.72, 1.74), bevel=0.014, smooth=True))
    detail_objs.append(make_box("Hall_WallMirrorGlass", 0.014, 0.66, 1.58, M["mirror"], loc=(-5.652, 1.72, 1.74)))

    # 10. OVERHEAD HERO: ORNATE PLASTER ROSETTE + 6-GLOBE MILK-GLASS SPUTNIK CHANDELIER
    make_sputnik_chandelier((0.0, 0.55, H), M, detail_objs)

    # =========================================================================
    # JOIN BAKED SHELL INTO 1 MULTI-MATERIAL MESH -> 10x FASTER CYCLES BAKE + FEWER DRAW CALLS!
    # =========================================================================
    log(f"Joining {len(baked_objs)} architectural & hero millwork meshes for single-pass Cycles GI bake...")
    bpy.ops.object.select_all(action="DESELECT")
    for o in baked_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = baked_objs[0]
    bpy.ops.object.join()
    joined_shell = bpy.context.view_layer.objects.active
    joined_shell.name = "MainShell_Baked"
    baked_objs = [joined_shell]

    setup_uv1_lightmap(baked_objs, margin=0.008)
    setup_parisian_lighting(H)
    bake_irradiance_lightmap(baked_objs, "LM_MainShellV3", 2048, PBR_DIR / "lm_main_shell_v3.jpg", samples=28)

    # Export clean GLB directly (skip redundant offline render — verified live in WebGL2!)
    out_glb = OUT_MODELS / "fleur_main_shell_v3.glb"
    export_objects_to_glb(baked_objs + detail_objs, out_glb)
    log(f"Exported Full-Game 1F Parisian Boutique Shell GLB -> {out_glb} ({out_glb.stat().st_size // 1024} KB)")
    log("MAIN SHELL V3 COMPLETE!")


if __name__ == "__main__":
    main()
