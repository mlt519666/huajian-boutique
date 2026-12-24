"""
Blender 4.2.3 LTS — FLEUR Boutique Batch 1 Core Display Racks & Islands Builder (V5 Photoreal)
Sculpts 10 museum-grade Parisian boutique display fixtures with solid beveled geometry,
real fluted American walnut joinery, honed Calacatta marble slabs, brushed champagne brass
swept tubular frames & turned collars, world-scaled box-projected UVs, AND Cycles Raytraced
Vertex-AO (COLOR_0) with floor-contact occlusion!

Outputs (public/models/):
  1. prop_rack.glb          — Single arched brushed-brass hanging rack (rod Y=1.668, Z=0)
  2. prop_arch_rack.glb     — Cathedral arched brushed-brass long-gown rack (rod Y=1.700, Z=0)
  3. prop_double_rack.glb   — Double-sided Parisian gondola rack (rods Y=1.648, Z=±0.22)
  4. prop_round_rack.glb    — Circular carousel garment rack (ring R=0.44, Y=1.645)
  5. prop_kids_rack.glb     — Low-profile petite kids A-frame rack (rod Y=1.260, Z=0)
  6. prop_island.glb        — Oval Calacatta marble + fluted walnut island (top Y=0.860)
  7. prop_table.glb         — Round pedestal Calacatta marble display table (top Y=0.780)
  8. prop_step_stand.glb    — 3-tier waterfall marble & walnut step stand (Y=0.42/0.66/0.90)
  9. prop_cabinet.glb       — Arched walnut & plaster live-hanging boutique cabinet (rod Y=1.668, Z=0.02)
 10. prop_arch_cabinet.glb  — Arched recessed boutique shelving cabinet with folded knits & boxes

Coordinate convention:
  Blender Z-up -> glTF/Three.js Y-up via matrix: (x, y, z)_bl -> (x, z, -y)_gltf
  So Blender +X = Three +X (right), Blender +Z = Three +Y (up), Blender -Y = Three +Z (front)!
"""
import json
import math
import struct
import time
from pathlib import Path
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "models"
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


def make_mat(name, base_hex, rough=0.5, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgba(base_hex)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    return m


def make_palette():
    return {
        "walnut": make_mat("Mat_V5_Walnut", "#8C6242", rough=0.44, metal=0.0),
        "oak": make_mat("Mat_V5_Oak", "#D6BE9B", rough=0.56, metal=0.0),
        "marble": make_mat("Mat_V5_Marble", "#F4F1EB", rough=0.22, metal=0.0),
        "plaster": make_mat("Mat_V5_Plaster", "#EDE6DA", rough=0.88, metal=0.0),
        "brass": make_mat("Mat_V5_Brass", "#DFC07C", rough=0.22, metal=0.93),
        "antique_brass": make_mat("Mat_V5_AntiqueBrass", "#C29B55", rough=0.30, metal=0.90),
        "linen": make_mat("Mat_V5_Linen", "#EFE7DA", rough=0.90, metal=0.0),
        "linen_sage": make_mat("Mat_V5_LinenSage", "#9DB09A", rough=0.90, metal=0.0),
        "linen_oat": make_mat("Mat_V5_LinenOat", "#DACBB4", rough=0.90, metal=0.0),
        "knit": make_mat("Mat_V5_Knit", "#EAE0D0", rough=0.94, metal=0.0),
        "velvet": make_mat("Mat_V5_Velvet", "#6E856F", rough=0.84, metal=0.0),
        "ceramic": make_mat("Mat_V5_Ceramic", "#EFE7D9", rough=0.62, metal=0.02),
        "led": make_mat("Mat_V5_WarmLED", "#FFF5E0", rough=0.20, metal=0.0),
    }


def apply_box_uv(bm, scale=0.85):
    """Assign clean world-scaled box-projected UVs to every face so wood/marble/plaster grain never stretches."""
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            loop[uv_layer].uv = (u, v)


def finalize_bm(name, bm, mat, objs_list, smooth=True, uv_scale=0.85):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, scale=uv_scale)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
        # ArchViz face-area weighted normals: keeps large flat walnut/marble panels razor-flat
        # while letting chamfered bevels & flutes catch silky specular highlights!
        wn = obj.modifiers.new(name="WeightedNormal", type="WEIGHTED_NORMAL")
        wn.weight = 65
        wn.keep_sharp = False
    objs_list.append(obj)
    return obj


def add_bevel_box(bm, cx, cy, cz, sx, sy, sz, bevel=0.008, segs=2):
    """Add a clean chamfered/beveled box into an existing bmesh."""
    ret = bmesh.ops.create_cube(bm, size=1.0)
    verts = ret["verts"]
    mat_t = Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.transform(bm, matrix=mat_t, verts=verts)
    if bevel > 0.0:
        edges = list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(
            bm,
            geom=edges,
            offset=min(bevel, sx * 0.28, sy * 0.28, sz * 0.28),
            segments=segs,
            affect="EDGES",
            clamp_overlap=True,
        )


def add_cyl(bm, cx, cy, cz, radius, height, segs=32, axis="Z", bevel=0.004, scale_xy=(1.0, 1.0)):
    """Add a beveled cylinder or elliptical drum (via scale_xy) into bmesh."""
    temp = bmesh.new()
    ret = bmesh.ops.create_cone(
        temp,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=radius,
        radius2=radius,
        depth=height,
    )
    if scale_xy != (1.0, 1.0):
        bmesh.ops.scale(temp, vec=(scale_xy[0], scale_xy[1], 1.0), verts=temp.verts)
    if bevel > 0.0:
        cap_edges = [
            e for e in temp.edges
            if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4
        ]
        if cap_edges:
            bmesh.ops.bevel(
                temp,
                geom=cap_edges,
                offset=min(bevel, radius * min(scale_xy) * 0.22, height * 0.22),
                segments=2,
                affect="EDGES",
                clamp_overlap=True,
            )
    rot = Matrix.Identity(4)
    if axis == "X":
        rot = Matrix.Rotation(math.pi / 2.0, 4, "Y")
    elif axis == "Y":
        rot = Matrix.Rotation(math.pi / 2.0, 4, "X")
    bmesh.ops.transform(temp, matrix=Matrix.Translation((cx, cy, cz)) @ rot, verts=temp.verts)
    temp.verts.index_update()
    vmap = [bm.verts.new(v.co) for v in temp.verts]
    for f in temp.faces:
        bm.faces.new([vmap[v.index] for v in f.verts])
    temp.free()


def add_lathe(bm, profile_rz, cx=0.0, cy=0.0, cz=0.0, segs=36, scale_xy=(1.0, 1.0), cap_bottom=True, cap_top=True):
    """Build a revolved solid (vases, turned brass collars, finials, stepped plinths) into bmesh."""
    rings = []
    for r, z in profile_rz:
        ring = []
        rr = max(0.0008, r)
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            v = bm.verts.new((cx + rr * math.cos(a) * scale_xy[0], cy + rr * math.sin(a) * scale_xy[1], cz + z))
            ring.append(v)
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
    if cap_bottom and profile_rz[0][0] > 0.002:
        bm.faces.new(list(reversed(rings[0])))
    if cap_top and profile_rz[-1][0] > 0.002:
        bm.faces.new(rings[-1])


def add_swept_tube(bm, pts, radii, segs=18, closed=False, cap=True):
    """Build a silky-smooth multi-ring swept tube along a 3D polyline (for brass arches, rings, curved rails)."""
    n_pts = len(pts)
    rings = []
    prev_up = Vector((0.0, 1.0, 0.0))
    for i in range(n_pts):
        p = Vector(pts[i])
        if closed:
            p_prev = Vector(pts[(i - 1) % n_pts])
            p_next = Vector(pts[(i + 1) % n_pts])
            tang = (p_next - p_prev).normalized()
        elif i == 0:
            tang = (Vector(pts[1]) - p).normalized()
        elif i == n_pts - 1:
            tang = (p - Vector(pts[-2])).normalized()
        else:
            tang = (Vector(pts[i + 1]) - Vector(pts[i - 1])).normalized()
        side = tang.cross(prev_up)
        if side.length < 1e-4:
            side = tang.cross(Vector((1.0, 0.0, 0.0)))
        side.normalize()
        up = side.cross(tang).normalized()
        prev_up = up

        rad = radii[i] if isinstance(radii, (list, tuple)) else radii
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            co = p + side * (rad * math.cos(a)) + up * (rad * math.sin(a))
            ring.append(bm.verts.new(co))
        rings.append(ring)

    count = n_pts if closed else n_pts - 1
    for i in range(count):
        r0, r1 = rings[i], rings[(i + 1) % n_pts]
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
    if not closed and cap:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])


def add_fluted_drum(bm, cx, cy, z0, z1, rx, ry, n_flutes=48, flute_depth=0.0085):
    """Add an authentic Parisian fluted American walnut oval or round drum (like Image #1 & #4!)."""
    segs = n_flutes * 4
    rings_z = [z0, z0 + 0.006, z1 - 0.006, z1]
    rings = []
    for zi, z in enumerate(rings_z):
        bevel_t = 0.35 if zi in (0, 3) else 1.0
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            # Smooth scalloped half-round reed fluting!
            reed = abs(math.sin(0.5 * n_flutes * a))
            dr = flute_depth * (reed ** 0.72) * bevel_t
            x = cx + (rx + dr) * math.cos(a)
            y = cy + (ry + dr) * math.sin(a)
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])


def add_folded_garment(bm, cx, cy, z_bottom, w=0.33, d=0.23, h=0.044, yaw=0.0):
    """Sculpt a plush, soft-beveled folded knit/linen sweater with a rounded front fold edge (zero boxy bricks!)."""
    temp = bmesh.new()
    # Soft pillowed folded garment slab
    add_bevel_box(temp, 0.0, 0.0, h * 0.5, w, d, h, bevel=h * 0.36, segs=3)
    # Organic subtle pillow crown + gentle fabric ripple
    for v in temp.verts:
        nx = v.co.x / (w * 0.5 + 1e-6)
        ny = v.co.y / (d * 0.5 + 1e-6)
        if v.co.z > h * 0.35:
            crown = 0.006 * max(0.0, 1.0 - 0.55 * (nx * nx + ny * ny))
            ripple = 0.0022 * math.sin(nx * 5.2 + ny * 2.4)
            v.co.z += crown + ripple
        # Slightly tuck back hem
        if ny > 0.75:
            v.co.z *= 0.92
    rot = Matrix.Rotation(yaw, 4, "Z")
    bmesh.ops.transform(temp, matrix=Matrix.Translation((cx, cy, z_bottom)) @ rot, verts=temp.verts)
    temp.verts.index_update()
    # Copy temp into bm
    vmap = [bm.verts.new(v.co) for v in temp.verts]
    for f in temp.faces:
        bm.faces.new([vmap[v.index] for v in f.verts])
    temp.free()


def add_stadium_slab(bm, cx, cy, z0, z1, straight_w, radius, segs_arc=20, bevel=0.010):
    """Build a smooth rounded-end stadium/racetrack slab (authentic Parisian marble & walnut plinths!)."""
    pts_2d = []
    half_s = max(0.0, straight_w * 0.5)
    for i in range(segs_arc + 1):
        a = -math.pi * 0.5 + math.pi * i / segs_arc
        pts_2d.append((half_s + radius * math.cos(a), radius * math.sin(a)))
    for i in range(segs_arc + 1):
        a = math.pi * 0.5 + math.pi * i / segs_arc
        pts_2d.append((-half_s + radius * math.cos(a), radius * math.sin(a)))
    n = len(pts_2d)
    b = min(bevel, (z1 - z0) * 0.28, radius * 0.2)
    z_levels = [(z0, -b * 0.5), (z0 + b, 0.0), (z1 - b, 0.0), (z1, -b * 0.5)]
    rings = []
    for z, inset in z_levels:
        ring = []
        for px, py in pts_2d:
            # Move point slightly inward toward nearest centerline point
            clx = max(-half_s, min(half_s, px))
            dx, dy = px - clx, py
            dl = math.hypot(dx, dy) + 1e-6
            rx = px + (dx / dl) * inset
            ry = py + (dy / dl) * inset
            ring.append(bm.verts.new((cx + rx, cy + ry, z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(n):
            ns = (s + 1) % n
            bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])


# =============================================================================
# 1. prop_rack.glb — Single Parisian Arched Brushed-Brass Boutique Rack
#    Footprint: 1.90m x 0.70m | Hanging rod EXACTLY at Z=1.668m, Y=0.0 (Three Y=1.668, Z=0)
# =============================================================================
def build_prop_rack(M):
    objs = []
    bm_walnut = bmesh.new()
    bm_marble = bmesh.new()
    bm_brass = bmesh.new()
    bm_abrass = bmesh.new()

    # Recessed brushed-brass toe-kick plinth
    add_stadium_slab(bm_abrass, 0.0, 0.0, 0.0, 0.032, 1.18, 0.315, segs_arc=18, bevel=0.004)
    # Sculpted American walnut stadium plinth base
    add_stadium_slab(bm_walnut, 0.0, 0.0, 0.030, 0.132, 1.20, 0.335, segs_arc=20, bevel=0.010)
    # Honed Calacatta marble recessed top inlay slab (y = 0.132..0.156)
    add_stadium_slab(bm_marble, 0.0, 0.0, 0.130, 0.156, 1.16, 0.305, segs_arc=20, bevel=0.006)
    # Perimeter brass collar inlay hugging the marble slab
    add_stadium_slab(bm_brass, 0.0, 0.0, 0.128, 0.144, 1.19, 0.322, segs_arc=20, bevel=0.003)

    # Turned stepped brass floor flanges at x = ±0.84
    flange_prof = [(0.056, 0.0), (0.056, 0.014), (0.044, 0.022), (0.030, 0.036), (0.023, 0.058), (0.017, 0.068)]
    for sx in (-0.84, 0.84):
        add_lathe(bm_abrass, flange_prof, cx=sx, cy=0.0, cz=0.154, segs=24)

    # Continuous silky-smooth swept brushed-brass garment rail frame (left post -> curved elbow -> rod Y=1.668 -> right post)
    rod_z = 1.668
    corner_r = 0.105
    pts = [Vector((-0.84, 0.0, 0.16)), Vector((-0.84, 0.0, rod_z - corner_r))]
    for i in range(1, 12):
        a = math.pi - (math.pi * 0.5) * (i / 12.0)
        pts.append(Vector((-0.84 + corner_r + corner_r * math.cos(a), 0.0, rod_z - corner_r + corner_r * math.sin(a))))
    pts.append(Vector((-0.84 + corner_r, 0.0, rod_z)))
    pts.append(Vector((0.0, 0.0, rod_z)))
    pts.append(Vector((0.84 - corner_r, 0.0, rod_z)))
    for i in range(1, 12):
        a = math.pi * 0.5 - (math.pi * 0.5) * (i / 12.0)
        pts.append(Vector((0.84 - corner_r + corner_r * math.cos(a), 0.0, rod_z - corner_r + corner_r * math.sin(a))))
    pts.append(Vector((0.84, 0.0, rod_z - corner_r)))
    pts.append(Vector((0.84, 0.0, 0.16)))
    add_swept_tube(bm_brass, pts, 0.0165, segs=18, cap=True)

    # Turned brass decorative collar rings & anti-slip garment stoppers on the top bar
    for sx in (-0.72, 0.72):
        add_cyl(bm_abrass, sx, 0.0, rod_z, 0.0225, 0.026, segs=20, axis="X", bevel=0.004)
    # Subtle lower brass stretcher tie-bar behind uprights for architectural rigidity (z = 0.24)
    add_cyl(bm_abrass, 0.0, 0.0, 0.235, 0.010, 1.68, segs=16, axis="X", bevel=0.002)
    for sx in (-0.84, 0.84):
        add_lathe(bm_abrass, [(0.025, -0.024), (0.025, 0.024)], cx=sx, cy=0.0, cz=0.235, segs=20)

    finalize_bm("Rack_Walnut", bm_walnut, M["walnut"], objs, uv_scale=1.1)
    finalize_bm("Rack_Marble", bm_marble, M["marble"], objs, uv_scale=0.9)
    finalize_bm("Rack_Brass", bm_brass, M["brass"], objs, uv_scale=1.5)
    finalize_bm("Rack_AntiqueBrass", bm_abrass, M["antique_brass"], objs, uv_scale=1.5)
    return objs


# =============================================================================
# 2. prop_arch_rack.glb — Parisian Cathedral Arch Gown Rack (礼服/旗袍/唐装/T型长挂架)
#    Footprint: 1.90m x 0.72m | Hanging rod EXACTLY at Z=1.700m, Y=0.0 | Arch apex Z=2.04m
# =============================================================================
def build_prop_arch_rack(M):
    objs = []
    bm_walnut = bmesh.new()
    bm_marble = bmesh.new()
    bm_brass = bmesh.new()
    bm_abrass = bmesh.new()

    # Recessed brass plinth skirt + walnut fluted stadium base + Calacatta marble top slab
    add_stadium_slab(bm_abrass, 0.0, 0.0, 0.0, 0.032, 1.16, 0.32, segs_arc=18, bevel=0.004)
    add_stadium_slab(bm_walnut, 0.0, 0.0, 0.030, 0.135, 1.18, 0.34, segs_arc=20, bevel=0.010)
    add_stadium_slab(bm_marble, 0.0, 0.0, 0.133, 0.160, 1.14, 0.31, segs_arc=20, bevel=0.006)

    flange_prof = [(0.058, 0.0), (0.058, 0.015), (0.044, 0.026), (0.028, 0.044), (0.020, 0.068)]
    for sx in (-0.84, 0.84):
        add_lathe(bm_abrass, flange_prof, cx=sx, cy=0.0, cz=0.158, segs=24)

    # Outer architectural Roman-elliptical swept brushed-brass arch (peaking at Z=2.04m!)
    arch_pts = [Vector((-0.84, 0.0, 0.16)), Vector((-0.84, 0.0, 1.56))]
    for i in range(1, 32):
        a = math.pi * (1.0 - i / 32.0)
        arch_pts.append(Vector((0.84 * math.cos(a), 0.0, 1.56 + 0.48 * math.sin(a))))
    arch_pts.append(Vector((0.84, 0.0, 1.56)))
    arch_pts.append(Vector((0.84, 0.0, 0.16)))
    add_swept_tube(bm_brass, arch_pts, 0.0185, segs=18, cap=True)

    # Inner double-contour delicate brass arch trim (3.8cm inset) for Parisian couture boutique elegance!
    inner_pts = []
    for i in range(29):
        a = math.pi * (1.0 - i / 28.0)
        inner_pts.append(Vector((0.79 * math.cos(a), 0.0, 1.56 + 0.43 * math.sin(a))))
    add_swept_tube(bm_abrass, inner_pts, 0.0075, segs=12, cap=True)

    # Horizontal gown hanging rod at EXACTLY Z = 1.700m, Y = 0.0!
    # At Z=1.700, sin(a) = (1.700-1.56)/0.48 = 0.2917 -> cos(a) = 0.9565 -> x = ±0.803m
    rod_z = 1.700
    add_cyl(bm_brass, 0.0, 0.0, rod_z, 0.016, 1.62, segs=20, axis="X", bevel=0.003)
    for sx in (-0.803, 0.803):
        add_lathe(bm_abrass, [(0.026, -0.022), (0.028, 0.0), (0.026, 0.022)], cx=sx, cy=0.0, cz=rod_z, segs=20)
    # Turned decorative brass apex finial medallion at top of arch
    finial_prof = [(0.018, 0.0), (0.026, 0.016), (0.012, 0.032), (0.022, 0.052), (0.014, 0.072), (0.004, 0.088)]
    add_lathe(bm_abrass, finial_prof, cx=0.0, cy=0.0, cz=2.045, segs=22)

    finalize_bm("ArchRack_Walnut", bm_walnut, M["walnut"], objs, uv_scale=1.1)
    finalize_bm("ArchRack_Marble", bm_marble, M["marble"], objs, uv_scale=0.9)
    finalize_bm("ArchRack_Brass", bm_brass, M["brass"], objs, uv_scale=1.5)
    finalize_bm("ArchRack_AntiqueBrass", bm_abrass, M["antique_brass"], objs, uv_scale=1.5)
    return objs


# =============================================================================
# 3. prop_double_rack.glb — Double-Sided Parisian Gondola Rack (双面中岛挂通架/双杠龙门架)
#    Footprint: 1.92m x 0.78m | TWO parallel rods at Z=1.648m, Y=±0.22m (Three Y=1.648, Z=±0.22)
# =============================================================================
def build_prop_double_rack(M):
    objs = []
    bm_walnut = bmesh.new()
    bm_marble = bmesh.new()
    bm_brass = bmesh.new()
    bm_abrass = bmesh.new()

    # Stepped brass skirt + beveled walnut base + honed Calacatta marble deck
    add_bevel_box(bm_abrass, 0.0, 0.0, 0.016, 1.84, 0.72, 0.032, bevel=0.004)
    add_bevel_box(bm_walnut, 0.0, 0.0, 0.080, 1.90, 0.76, 0.105, bevel=0.010)
    add_bevel_box(bm_marble, 0.0, 0.0, 0.144, 1.86, 0.72, 0.030, bevel=0.006)

    # Twin architectural end-columns (walnut core + brass edge trim) at x = ±0.86
    rod_z = 1.648
    for sx in (-0.86, 0.86):
        add_bevel_box(bm_walnut, sx, 0.0, 0.94, 0.056, 0.135, 1.56, bevel=0.008)
        # Fluted vertical brass accent rails on front/back of each upright
        for sy in (-0.068, 0.068):
            add_cyl(bm_abrass, sx, sy, 0.94, 0.010, 1.54, segs=14, axis="Z", bevel=0.002)
        # Brass capital & base collars
        add_bevel_box(bm_abrass, sx, 0.0, 0.175, 0.076, 0.165, 0.038, bevel=0.005)
        add_bevel_box(bm_abrass, sx, 0.0, 1.715, 0.076, 0.165, 0.036, bevel=0.005)
        # Sculpted horizontal brushed-brass outrigger crossbar holding both hanging rails at Y=±0.22!
        add_cyl(bm_brass, sx, 0.0, rod_z, 0.015, 0.48, segs=18, axis="Y", bevel=0.003)
        for sy in (-0.22, 0.22):
            add_lathe(bm_abrass, [(0.022, -0.018), (0.024, 0.0), (0.022, 0.018)], cx=sx, cy=sy, cz=rod_z, segs=18)

    # Two parallel brushed-brass garment hanging rods at Z = 1.648m, Y = ±0.22m!
    for sy in (-0.22, 0.22):
        add_cyl(bm_brass, 0.0, sy, rod_z, 0.0155, 1.78, segs=20, axis="X", bevel=0.004)
        for sx in (-0.895, 0.895):
            add_cyl(bm_abrass, sx, sy, rod_z, 0.020, 0.018, segs=18, axis="X", bevel=0.004)

    # Slim overhead Calacatta marble & brass top bridge display shelf (Z = 1.745m, depth 0.21m — clear of hangers!)
    add_bevel_box(bm_abrass, 0.0, 0.0, 1.732, 1.82, 0.195, 0.018, bevel=0.004)
    add_bevel_box(bm_marble, 0.0, 0.0, 1.752, 1.84, 0.210, 0.026, bevel=0.006)

    finalize_bm("DoubleRack_Walnut", bm_walnut, M["walnut"], objs, uv_scale=1.1)
    finalize_bm("DoubleRack_Marble", bm_marble, M["marble"], objs, uv_scale=0.9)
    finalize_bm("DoubleRack_Brass", bm_brass, M["brass"], objs, uv_scale=1.5)
    finalize_bm("DoubleRack_AntiqueBrass", bm_abrass, M["antique_brass"], objs, uv_scale=1.5)
    return objs


# =============================================================================
# 4. prop_round_rack.glb — Circular Parisian Carousel Garment Rack (旋转挂衣架)
#    Base R=0.38m | Circular brushed-brass hanging ring EXACTLY at R=0.44m, Z=1.645m
# =============================================================================
def build_prop_round_rack(M):
    objs = []
    bm_walnut = bmesh.new()
    bm_marble = bmesh.new()
    bm_brass = bmesh.new()
    bm_abrass = bmesh.new()

    # Weighted circular brushed-brass skirt + honed Calacatta marble plinth + walnut step
    add_cyl(bm_abrass, 0.0, 0.0, 0.016, 0.365, 0.032, segs=44, bevel=0.004)
    add_cyl(bm_marble, 0.0, 0.0, 0.082, 0.380, 0.105, segs=48, bevel=0.010)
    add_cyl(bm_walnut, 0.0, 0.0, 0.146, 0.285, 0.036, segs=44, bevel=0.007)

    # Sculpted brass base collar + fluted American walnut central column
    col_base = [(0.135, 0.0), (0.135, 0.018), (0.112, 0.038), (0.084, 0.064)]
    add_lathe(bm_abrass, col_base, cx=0.0, cy=0.0, cz=0.162, segs=32)
    add_fluted_drum(bm_walnut, 0.0, 0.0, 0.220, 1.560, 0.068, 0.068, n_flutes=20, flute_depth=0.0055)
    # Upper turned brass hub at Z = 1.645m
    hub_prof = [(0.076, -0.085), (0.082, -0.055), (0.062, -0.025), (0.054, 0.0), (0.062, 0.025), (0.074, 0.058)]
    add_lathe(bm_abrass, hub_prof, cx=0.0, cy=0.0, cz=1.645, segs=32)

    # 4 gracefully arched brushed-brass spider spokes + continuous circular hanging ring (R=0.44m, Z=1.645m!)
    ring_r = 0.440
    ring_z = 1.645
    ring_pts = []
    n_seg = 56
    for i in range(n_seg):
        a = 2.0 * math.pi * i / n_seg
        ring_pts.append(Vector((ring_r * math.cos(a), ring_r * math.sin(a), ring_z)))
    add_swept_tube(bm_brass, ring_pts, 0.0155, segs=18, closed=True)

    for k in range(4):
        a = k * math.pi * 0.5 + math.pi * 0.25
        ca, sa = math.cos(a), math.sin(a)
        spoke = [
            Vector((0.052 * ca, 0.052 * sa, ring_z - 0.028)),
            Vector((0.18 * ca, 0.18 * sa, ring_z - 0.005)),
            Vector((0.32 * ca, 0.32 * sa, ring_z + 0.004)),
            Vector((ring_r * ca, ring_r * sa, ring_z)),
        ]
        add_swept_tube(bm_abrass, spoke, 0.0105, segs=12, cap=True)

    # Top miniature honed Calacatta marble display disc & turned finial above hub (Z=1.70..1.80)
    add_cyl(bm_abrass, 0.0, 0.0, 1.706, 0.225, 0.014, segs=40, bevel=0.003)
    add_cyl(bm_marble, 0.0, 0.0, 1.724, 0.220, 0.024, segs=40, bevel=0.006)
    add_lathe(bm_brass, [(0.022, 0.0), (0.026, 0.018), (0.012, 0.036), (0.020, 0.054), (0.006, 0.072)], cx=0.0, cy=0.0, cz=1.736, segs=22)

    finalize_bm("RoundRack_Walnut", bm_walnut, M["walnut"], objs, uv_scale=1.2)
    finalize_bm("RoundRack_Marble", bm_marble, M["marble"], objs, uv_scale=1.0)
    finalize_bm("RoundRack_Brass", bm_brass, M["brass"], objs, uv_scale=1.5)
    finalize_bm("RoundRack_AntiqueBrass", bm_abrass, M["antique_brass"], objs, uv_scale=1.5)
    return objs


# =============================================================================
# 5. prop_kids_rack.glb — Petite Parisian Kids' Atelier A-Frame Rack (童装矮正挂架)
#    Footprint: 1.74m x 0.66m | Hanging rod EXACTLY at Z=1.260m, Y=0.0
# =============================================================================
def build_prop_kids_rack(M):
    objs = []
    bm_oak = bmesh.new()
    bm_plaster = bmesh.new()
    bm_brass = bmesh.new()
    bm_linen = bmesh.new()

    # Softly rounded warm natural oak & alabaster stadium base plinth
    add_stadium_slab(bm_brass, 0.0, 0.0, 0.0, 0.024, 1.06, 0.29, segs_arc=18, bevel=0.003)
    add_stadium_slab(bm_oak, 0.0, 0.0, 0.022, 0.112, 1.08, 0.315, segs_arc=20, bevel=0.012)
    add_stadium_slab(bm_plaster, 0.0, 0.0, 0.110, 0.130, 1.02, 0.280, segs_arc=20, bevel=0.005)

    # Charming oak A-frame side legs meeting at sculpted brass top brackets (rod Z=1.260!)
    rod_z = 1.260
    for sx in (-0.76, 0.76):
        for sy_bot in (-0.21, 0.21):
            leg_pts = [Vector((sx, sy_bot, 0.125)), Vector((sx, sy_bot * 0.48, 0.70)), Vector((sx, 0.0, rod_z))]
            add_swept_tube(bm_oak, leg_pts, 0.019, segs=16, cap=True)
            # Brass foot boot
            add_cyl(bm_brass, sx, sy_bot, 0.145, 0.024, 0.044, segs=18, bevel=0.004)
        # Side wooden A-brace crossbar at Z=0.45
        add_cyl(bm_oak, sx, 0.0, 0.45, 0.013, 0.32, segs=14, axis="Y", bevel=0.003)
        # Turned brass apex collar housing the hanging bar
        add_cyl(bm_brass, sx, 0.0, rod_z, 0.028, 0.048, segs=20, axis="X", bevel=0.006)

    # Smooth brushed-brass kids hanging rod at EXACTLY Z = 1.260m, Y = 0.0!
    add_cyl(bm_brass, 0.0, 0.0, rod_z, 0.0155, 1.64, segs=20, axis="X", bevel=0.004)
    for sx in (-0.825, 0.825):
        add_lathe(bm_brass, [(0.016, 0.0), (0.022, 0.012), (0.016, 0.026), (0.004, 0.032)], cx=sx, cy=0.0, cz=rod_z, segs=18)

    # Two low woven linen kids storage baskets resting cleanly on plinth (Z=0.13..0.28, far below hanging hem!)
    for bx in (-0.36, 0.36):
        add_bevel_box(bm_linen, bx, 0.0, 0.205, 0.44, 0.36, 0.148, bevel=0.018, segs=3)
        add_bevel_box(bm_oak, bx, 0.0, 0.282, 0.455, 0.375, 0.018, bevel=0.005)

    finalize_bm("KidsRack_Oak", bm_oak, M["oak"], objs, uv_scale=1.2)
    finalize_bm("KidsRack_Plaster", bm_plaster, M["plaster"], objs, uv_scale=1.0)
    finalize_bm("KidsRack_Brass", bm_brass, M["brass"], objs, uv_scale=1.5)
    finalize_bm("KidsRack_Linen", bm_linen, M["linen_oat"], objs, uv_scale=2.2)
    return objs


# =============================================================================
# 6. prop_island.glb — Signature Parisian Oval Calacatta Marble Display Island (Image #1 & #4!)
#    Footprint: 1.92m x 0.92m | Marble top surface EXACTLY at Z=0.860m
#    (Leaves X=±0.50, Y=∓0.14 completely clear for live clickable folded stock stacks!)
# =============================================================================
def build_prop_island(M):
    objs = []
    bm_walnut = bmesh.new()
    bm_marble = bmesh.new()
    bm_brass = bmesh.new()
    bm_abrass = bmesh.new()
    bm_ceramic = bmesh.new()
    bm_velvet = bmesh.new()
    bm_knit = bmesh.new()
    bm_linen = bmesh.new()

    # Recessed brushed-brass oval toe-kick plinth
    add_cyl(bm_abrass, 0.0, 0.0, 0.022, 0.565, 0.044, segs=56, bevel=0.004, scale_xy=(1.44, 0.64))
    # Authentic Parisian fluted American walnut twin-lobed / oval sculptural drum pedestal (Image #2 01 Main Store!)
    add_fluted_drum(bm_walnut, 0.0, 0.0, 0.042, 0.796, 0.795, 0.345, n_flutes=56, flute_depth=0.009)
    # Recessed walnut shadow-reveal neck & brushed-brass floating collar under marble slab
    add_cyl(bm_abrass, 0.0, 0.0, 0.796, 0.575, 0.020, segs=56, bevel=0.003, scale_xy=(1.45, 0.65))

    # Thick cantilevered honed Calacatta white marble oval tabletop (Z=0.802..0.860, top EXACTLY at Z=0.860m!)
    add_cyl(bm_marble, 0.0, 0.0, 0.831, 0.645, 0.058, segs=64, bevel=0.011, scale_xy=(1.48, 0.71))

    # Center artisan ribbed cream stoneware vase (at Y=+0.04 in Blender = Z=-0.04 in Three.js, matching eucalyptus bouquet!)
    vase_prof = [
        (0.058, 0.0), (0.088, 0.045), (0.106, 0.115), (0.104, 0.185),
        (0.080, 0.245), (0.054, 0.285), (0.058, 0.312), (0.046, 0.312), (0.042, 0.255),
    ]
    add_lathe(bm_ceramic, vase_prof, cx=0.0, cy=0.04, cz=0.860, segs=36)

    # Two beveled brushed-brass jewelry trays with sage-velvet liners at front edge (Y=-0.25 Blender = Z=+0.25 Three)
    for tx in (-0.19, 0.19):
        add_bevel_box(bm_brass, tx, -0.25, 0.871, 0.235, 0.145, 0.022, bevel=0.004)
        add_bevel_box(bm_velvet, tx, -0.25, 0.878, 0.205, 0.118, 0.012, bevel=0.003)

    # Back-side ambient luxury folded cable-knit & washed-linen sweaters (at Y=+0.15 Blender = Z=-0.15 Three)
    # Front-side X=±0.50, Y=-0.14 (Z=+0.14 Three) stays 100% open for live clickable stock stacks!
    add_folded_garment(bm_knit, -0.52, 0.14, 0.860, w=0.33, d=0.23, h=0.044, yaw=0.06)
    add_folded_garment(bm_linen, -0.51, 0.14, 0.903, w=0.31, d=0.22, h=0.040, yaw=-0.04)
    add_folded_garment(bm_knit, -0.52, 0.13, 0.942, w=0.29, d=0.21, h=0.038, yaw=0.05)

    add_folded_garment(bm_linen, 0.52, 0.14, 0.860, w=0.33, d=0.23, h=0.042, yaw=-0.05)
    add_folded_garment(bm_knit, 0.51, 0.14, 0.901, w=0.31, d=0.22, h=0.042, yaw=0.07)

    finalize_bm("Island_Walnut", bm_walnut, M["walnut"], objs, uv_scale=1.15)
    finalize_bm("Island_Marble", bm_marble, M["marble"], objs, uv_scale=0.85)
    finalize_bm("Island_Brass", bm_brass, M["brass"], objs, uv_scale=1.5)
    finalize_bm("Island_AntiqueBrass", bm_abrass, M["antique_brass"], objs, uv_scale=1.5)
    finalize_bm("Island_Ceramic", bm_ceramic, M["ceramic"], objs, uv_scale=1.6)
    finalize_bm("Island_Velvet", bm_velvet, M["velvet"], objs, uv_scale=2.0)
    finalize_bm("Island_Knit", bm_knit, M["knit"], objs, uv_scale=2.6)
    finalize_bm("Island_Linen", bm_linen, M["linen_sage"], objs, uv_scale=2.4)
    return objs


# =============================================================================
# 7. prop_table.glb — Round Pedestal Calacatta Marble Display Table (大理石圆形展台)
#    SMALL footprint (0.8m x 0.8m) | Marble top D=0.82m, top EXACTLY at Z=0.780m
# =============================================================================
def build_prop_table(M):
    objs = []
    bm_walnut = bmesh.new()
    bm_marble = bmesh.new()
    bm_brass = bmesh.new()
    bm_abrass = bmesh.new()
    bm_ceramic = bmesh.new()
    bm_velvet = bmesh.new()
    bm_linen = bmesh.new()

    # Stepped brushed-brass base disc + Calacatta weighted plinth
    add_cyl(bm_abrass, 0.0, 0.0, 0.015, 0.285, 0.030, segs=44, bevel=0.004)
    add_cyl(bm_marble, 0.0, 0.0, 0.048, 0.265, 0.042, segs=44, bevel=0.008)
    add_cyl(bm_abrass, 0.0, 0.0, 0.076, 0.215, 0.018, segs=40, bevel=0.003)

    # Fluted American walnut cylindrical drum pedestal
    add_fluted_drum(bm_walnut, 0.0, 0.0, 0.084, 0.722, 0.195, 0.195, n_flutes=28, flute_depth=0.007)
    add_cyl(bm_abrass, 0.0, 0.0, 0.728, 0.225, 0.020, segs=40, bevel=0.004)

    # Thick beveled honed Calacatta white marble tabletop (R=0.41m, Z=0.736..0.780)
    add_cyl(bm_marble, 0.0, 0.0, 0.758, 0.410, 0.044, segs=56, bevel=0.009)
    # Subtle inlaid brass gallery lip around underside
    add_cyl(bm_brass, 0.0, 0.0, 0.738, 0.395, 0.008, segs=56, bevel=0.002)

    # Curated boutique tabletop props: stoneware sculptural bud vase + brass dish + folded silk-linen runner
    vase_prof = [(0.042, 0.0), (0.068, 0.040), (0.074, 0.095), (0.056, 0.155), (0.032, 0.195), (0.036, 0.215), (0.026, 0.215)]
    add_lathe(bm_ceramic, vase_prof, cx=-0.10, cy=0.08, cz=0.780, segs=32)
    add_cyl(bm_brass, 0.14, -0.09, 0.788, 0.095, 0.016, segs=32, bevel=0.004)
    add_cyl(bm_velvet, 0.14, -0.09, 0.793, 0.080, 0.008, segs=28, bevel=0.002)
    add_folded_garment(bm_linen, 0.02, -0.14, 0.780, w=0.26, d=0.18, h=0.034, yaw=0.22)

    finalize_bm("Table_Walnut", bm_walnut, M["walnut"], objs, uv_scale=1.2)
    finalize_bm("Table_Marble", bm_marble, M["marble"], objs, uv_scale=1.0)
    finalize_bm("Table_Brass", bm_brass, M["brass"], objs, uv_scale=1.5)
    finalize_bm("Table_AntiqueBrass", bm_abrass, M["antique_brass"], objs, uv_scale=1.5)
    finalize_bm("Table_Ceramic", bm_ceramic, M["ceramic"], objs, uv_scale=1.6)
    finalize_bm("Table_Velvet", bm_velvet, M["velvet"], objs, uv_scale=2.0)
    finalize_bm("Table_Linen", bm_linen, M["linen_oat"], objs, uv_scale=2.4)
    return objs


# =============================================================================
# 8. prop_step_stand.glb — 3-Tier Architectural Waterfall Marble & Walnut Step Stand (阶梯展示台)
#    Footprint: 1.88m x 0.74m | Clean marble top decks at Z=0.42m, Z=0.66m, Z=0.90m
# =============================================================================
def build_prop_step_stand(M):
    objs = []
    bm_walnut = bmesh.new()
    bm_marble = bmesh.new()
    bm_brass = bmesh.new()
    bm_abrass = bmesh.new()

    # Recessed brass floor skirt
    add_bevel_box(bm_abrass, 0.0, 0.0, 0.018, 1.82, 0.68, 0.036, bevel=0.004)

    # 3 stepped architectural blocks: fluted walnut front paneling + honed Calacatta marble deck slabs + brass inlay trim!
    tiers = [
        # (w, d, cy_bl, z_bot, z_top)  Note: Blender +Y = Three -Z (back!)
        (1.88, 0.74,  0.00, 0.034, 0.420),
        (1.52, 0.48,  0.11, 0.418, 0.660),
        (1.14, 0.28,  0.21, 0.658, 0.900),
    ]
    for w, d, cy, zb, zt in tiers:
        slab_h = 0.034
        body_h = (zt - zb) - slab_h
        body_cz = zb + body_h * 0.5
        # Walnut structural riser block
        add_bevel_box(bm_walnut, 0.0, cy, body_cz, w - 0.03, d - 0.03, body_h, bevel=0.008)
        # Vertical architectural walnut ribs across the front face of each tier!
        n_ribs = int((w - 0.12) / 0.055)
        front_y = cy - (d - 0.03) * 0.5 - 0.004
        for ri in range(n_ribs):
            rx = -((n_ribs - 1) * 0.5) * 0.055 + ri * 0.055
            add_cyl(bm_walnut, rx, front_y, body_cz, 0.011, body_h - 0.016, segs=10, axis="Z", bevel=0.002)
        # Brushed-brass reveal strip directly underneath each marble top slab
        add_bevel_box(bm_brass, 0.0, cy, zt - slab_h - 0.006, w - 0.01, d - 0.01, 0.014, bevel=0.003)
        # Honed Calacatta white marble waterfall deck slab (top at EXACTLY zt!)
        add_bevel_box(bm_marble, 0.0, cy, zt - slab_h * 0.5, w, d, slab_h, bevel=0.007)

    finalize_bm("StepStand_Walnut", bm_walnut, M["walnut"], objs, uv_scale=1.15)
    finalize_bm("StepStand_Marble", bm_marble, M["marble"], objs, uv_scale=0.90)
    finalize_bm("StepStand_Brass", bm_brass, M["brass"], objs, uv_scale=1.5)
    finalize_bm("StepStand_AntiqueBrass", bm_abrass, M["antique_brass"], objs, uv_scale=1.5)
    return objs


# =============================================================================
# 9. prop_cabinet.glb — Parisian Arched Boutique Hanging Wardrobe Cabinet (靠墙层板柜/西装正挂架/抽屉层板柜)
#    Footprint: 1.96m x 0.74m x 2.04m | Live brass hanging rod at Z=1.668m, Y=-0.02 (Three Z=+0.02)
#    Lower fluted credenza drawers Z=0..0.34m | Top display shelf Z=1.82m | Warm recessed LED cornice!
# =============================================================================
def build_prop_cabinet(M):
    objs = []
    bm_walnut = bmesh.new()
    bm_plaster = bmesh.new()
    bm_marble = bmesh.new()
    bm_brass = bmesh.new()
    bm_abrass = bmesh.new()
    bm_led = bmesh.new()
    bm_linen = bmesh.new()
    bm_knit = bmesh.new()

    # Recessed antique-brass base kick + lower credenza cabinet (Z=0..0.34m) with 3 drawers & brass pulls!
    add_bevel_box(bm_abrass, 0.0, 0.0, 0.022, 1.88, 0.68, 0.044, bevel=0.004)
    add_bevel_box(bm_walnut, 0.0, 0.0, 0.185, 1.94, 0.72, 0.285, bevel=0.009)
    # 3 recessed-frame boutique drawers on front (-Y = Three +Z!)
    for di in (-1, 0, 1):
        dx = di * 0.605
        add_bevel_box(bm_walnut, dx, -0.362, 0.185, 0.565, 0.022, 0.225, bevel=0.005)
        # Delicate brass drawer frame bead + sculpted bar pull handle
        add_bevel_box(bm_abrass, dx, -0.372, 0.185, 0.520, 0.008, 0.185, bevel=0.002)
        add_bevel_box(bm_walnut, dx, -0.375, 0.185, 0.502, 0.010, 0.168, bevel=0.003)
        add_cyl(bm_brass, dx, -0.398, 0.205, 0.0085, 0.145, segs=14, axis="X", bevel=0.002)
        for px in (-0.058, 0.058):
            add_cyl(bm_brass, dx + px, -0.386, 0.205, 0.0065, 0.024, segs=12, axis="Y", bevel=0.001)
    # Honed Calacatta marble deck on top of lower drawers (Z=0.326..0.354)
    add_bevel_box(bm_marble, 0.0, 0.0, 0.340, 1.96, 0.74, 0.028, bevel=0.006)

    # Tall Parisian architectural side pilasters & warm Venetian-plaster back wall (open front for hanging clothes!)
    for sx in (-0.93, 0.93):
        add_bevel_box(bm_walnut, sx, 0.02, 1.16, 0.085, 0.68, 1.64, bevel=0.008)
        # Fluted vertical brass inlay strip on front edge of pilasters
        add_bevel_box(bm_abrass, sx, -0.322, 1.16, 0.022, 0.016, 1.60, bevel=0.003)
    # Warm Venetian-plaster back panel (at Y = +0.32 Blender = Z = -0.32 Three, zero clipping with garments!)
    add_bevel_box(bm_plaster, 0.0, 0.315, 1.16, 1.80, 0.048, 1.64, bevel=0.005)
    # Subtle wainscot brass picture molding on interior plaster back wall
    add_bevel_box(bm_abrass, 0.0, 0.289, 1.16, 1.62, 0.010, 1.38, bevel=0.002)
    add_bevel_box(bm_plaster, 0.0, 0.287, 1.16, 1.58, 0.012, 1.34, bevel=0.002)

    # Upper floating walnut shelf at Z=1.80m + stepped walnut crown cornice at Z=1.98..2.04m + warm LED strip!
    add_bevel_box(bm_walnut, 0.0, 0.04, 1.80, 1.82, 0.56, 0.036, bevel=0.006)
    add_bevel_box(bm_led, 0.0, -0.18, 1.778, 1.74, 0.024, 0.012, bevel=0.002)
    add_bevel_box(bm_walnut, 0.0, 0.0, 1.985, 1.98, 0.74, 0.056, bevel=0.008)
    add_bevel_box(bm_walnut, 0.0, -0.01, 2.028, 2.04, 0.78, 0.036, bevel=0.008)
    add_bevel_box(bm_abrass, 0.0, -0.365, 1.965, 1.96, 0.016, 0.016, bevel=0.003)

    # Brushed-brass hanging bar at EXACTLY Z = 1.668m, Y = -0.02m (Three Z = +0.02m) with turned end-rosettes!
    rod_z = 1.668
    rod_y = -0.02
    add_cyl(bm_brass, 0.0, rod_y, rod_z, 0.0155, 1.78, segs=20, axis="X", bevel=0.003)
    for sx in (-0.885, 0.885):
        add_cyl(bm_abrass, sx, rod_y, rod_z, 0.030, 0.018, segs=20, axis="X", bevel=0.004)

    # Tasteful luxury folded sweaters & linen hatboxes perched on the top shelf (Z=1.818..1.94)
    add_folded_garment(bm_knit, -0.58, 0.05, 1.818, w=0.34, d=0.24, h=0.044, yaw=0.04)
    add_folded_garment(bm_linen, -0.57, 0.05, 1.861, w=0.32, d=0.22, h=0.040, yaw=-0.05)
    add_bevel_box(bm_linen, 0.02, 0.06, 1.878, 0.36, 0.28, 0.120, bevel=0.008)
    add_bevel_box(bm_abrass, 0.02, 0.06, 1.878, 0.028, 0.286, 0.126, bevel=0.002)
    add_folded_garment(bm_knit, 0.58, 0.05, 1.818, w=0.34, d=0.24, h=0.044, yaw=-0.06)
    add_folded_garment(bm_linen, 0.59, 0.05, 1.861, w=0.31, d=0.22, h=0.040, yaw=0.03)

    finalize_bm("Cabinet_Walnut", bm_walnut, M["walnut"], objs, uv_scale=1.05)
    finalize_bm("Cabinet_Plaster", bm_plaster, M["plaster"], objs, uv_scale=0.9)
    finalize_bm("Cabinet_Marble", bm_marble, M["marble"], objs, uv_scale=0.9)
    finalize_bm("Cabinet_Brass", bm_brass, M["brass"], objs, uv_scale=1.5)
    finalize_bm("Cabinet_AntiqueBrass", bm_abrass, M["antique_brass"], objs, uv_scale=1.5)
    finalize_bm("Cabinet_LED", bm_led, M["led"], objs, uv_scale=1.0)
    finalize_bm("Cabinet_Linen", bm_linen, M["linen"], objs, uv_scale=2.2)
    finalize_bm("Cabinet_Knit", bm_knit, M["knit"], objs, uv_scale=2.5)
    return objs


# =============================================================================
# 10. prop_arch_cabinet.glb — Parisian Arched Shelving Display Cabinet (grid_shelf / 陈列层板柜)
#     Footprint: 1.86m x 0.66m x 2.04m | Arched Venetian-plaster & walnut niche with 3 shelves & folded knits
# =============================================================================
def build_prop_arch_cabinet(M):
    objs = []
    bm_walnut = bmesh.new()
    bm_plaster = bmesh.new()
    bm_marble = bmesh.new()
    bm_brass = bmesh.new()
    bm_abrass = bmesh.new()
    bm_led = bmesh.new()
    bm_knit = bmesh.new()
    bm_linen = bmesh.new()
    bm_sage = bmesh.new()
    bm_ceramic = bmesh.new()

    # Lower fluted walnut credenza cabinet (Z=0..0.46m) with Calacatta marble deck
    add_bevel_box(bm_abrass, 0.0, 0.0, 0.020, 1.78, 0.60, 0.040, bevel=0.004)
    add_bevel_box(bm_walnut, 0.0, 0.0, 0.235, 1.84, 0.64, 0.395, bevel=0.009)
    # 3 fluted credenza cabinet doors with brass knobs
    for di in (-1, 0, 1):
        dx = di * 0.57
        add_bevel_box(bm_walnut, dx, -0.322, 0.235, 0.535, 0.020, 0.335, bevel=0.005)
        for ri in range(-4, 5):
            add_cyl(bm_walnut, dx + ri * 0.052, -0.334, 0.235, 0.011, 0.295, segs=10, axis="Z", bevel=0.002)
        add_cyl(bm_brass, dx + (0.19 if di == -1 else -0.19), -0.352, 0.26, 0.013, 0.020, segs=16, axis="Y", bevel=0.004)
    add_bevel_box(bm_marble, 0.0, 0.0, 0.448, 1.86, 0.66, 0.030, bevel=0.006)

    # Upper Venetian-plaster architectural frame with arched header & walnut side pilasters (Z=0.46..2.02)
    for sx in (-0.88, 0.88):
        add_bevel_box(bm_walnut, sx, 0.02, 1.24, 0.082, 0.58, 1.56, bevel=0.008)
        add_bevel_box(bm_abrass, sx, -0.272, 1.24, 0.018, 0.012, 1.52, bevel=0.002)
    add_bevel_box(bm_plaster, 0.0, 0.275, 1.24, 1.72, 0.045, 1.56, bevel=0.004)

    # Stepped architectural top cornice
    add_bevel_box(bm_walnut, 0.0, 0.0, 2.00, 1.90, 0.66, 0.052, bevel=0.008)
    add_bevel_box(bm_walnut, 0.0, -0.01, 2.04, 1.96, 0.70, 0.032, bevel=0.008)

    # Swept brushed-brass interior decorative arch inset at top of cabinet opening
    arch_pts = [Vector((-0.82, -0.24, 1.48))]
    for i in range(1, 28):
        a = math.pi * (1.0 - i / 28.0)
        arch_pts.append(Vector((0.82 * math.cos(a), -0.24, 1.48 + 0.46 * math.sin(a))))
    arch_pts.append(Vector((0.82, -0.24, 1.48)))
    add_swept_tube(bm_brass, arch_pts, 0.012, segs=14, cap=True)

    # 3 floating beveled walnut display shelves with recessed warm LED strips underneath
    shelf_zs = (0.90, 1.32, 1.72)
    for sz in shelf_zs:
        add_bevel_box(bm_walnut, 0.0, 0.03, sz, 1.70, 0.48, 0.034, bevel=0.006)
        add_bevel_box(bm_abrass, 0.0, -0.212, sz, 1.68, 0.008, 0.012, bevel=0.002)
        add_bevel_box(bm_led, 0.0, -0.17, sz - 0.020, 1.62, 0.020, 0.010, bevel=0.002)

    # Curated folded sweaters, washed-linen stacks, stoneware ceramic vase & couture boxes across shelves!
    # Bottom marble deck (Z=0.463)
    for ci, bx in enumerate((-0.54, 0.0, 0.54)):
        bms = [bm_knit, bm_linen, bm_sage]
        for s in range(3):
            add_folded_garment(bms[(ci + s) % 3], bx, 0.02, 0.463 + s * 0.043, w=0.36 - s * 0.015, d=0.26, h=0.044, yaw=(s - 1) * 0.04)
    # Shelf 1 (Z=0.917)
    for ci, bx in enumerate((-0.52, 0.52)):
        for s in range(3):
            add_folded_garment(bm_linen if (ci + s) % 2 else bm_knit, bx, 0.02, 0.917 + s * 0.042, w=0.35 - s * 0.012, d=0.25, h=0.043, yaw=(ci - 0.5) * 0.06)
    vase_p = [(0.048, 0.0), (0.078, 0.05), (0.084, 0.13), (0.060, 0.21), (0.036, 0.25), (0.040, 0.27), (0.030, 0.27)]
    add_lathe(bm_ceramic, vase_p, cx=0.0, cy=0.02, cz=0.917, segs=30)
    # Shelf 2 (Z=1.337)
    for s in range(2):
        add_folded_garment(bm_sage if s == 0 else bm_knit, -0.48, 0.02, 1.337 + s * 0.043, w=0.34, d=0.24, h=0.044, yaw=0.05)
    add_bevel_box(bm_linen, 0.04, 0.04, 1.408, 0.38, 0.28, 0.140, bevel=0.009)
    add_bevel_box(bm_brass, 0.04, 0.04, 1.408, 0.028, 0.286, 0.146, bevel=0.002)
    for s in range(3):
        add_folded_garment(bm_knit if s % 2 == 0 else bm_linen, 0.54, 0.02, 1.337 + s * 0.042, w=0.33, d=0.24, h=0.043, yaw=-0.04)
    # Shelf 3 (Z=1.737)
    add_folded_garment(bm_linen, -0.32, 0.04, 1.737, w=0.32, d=0.23, h=0.042, yaw=0.03)
    add_folded_garment(bm_knit, -0.31, 0.04, 1.778, w=0.30, d=0.22, h=0.040, yaw=-0.04)
    add_bevel_box(bm_sage, 0.30, 0.04, 1.797, 0.32, 0.24, 0.118, bevel=0.008)
    add_bevel_box(bm_brass, 0.30, 0.04, 1.797, 0.024, 0.246, 0.124, bevel=0.002)

    finalize_bm("ArchCab_Walnut", bm_walnut, M["walnut"], objs, uv_scale=1.05)
    finalize_bm("ArchCab_Plaster", bm_plaster, M["plaster"], objs, uv_scale=0.9)
    finalize_bm("ArchCab_Marble", bm_marble, M["marble"], objs, uv_scale=0.9)
    finalize_bm("ArchCab_Brass", bm_brass, M["brass"], objs, uv_scale=1.5)
    finalize_bm("ArchCab_AntiqueBrass", bm_abrass, M["antique_brass"], objs, uv_scale=1.5)
    finalize_bm("ArchCab_LED", bm_led, M["led"], objs, uv_scale=1.0)
    finalize_bm("ArchCab_Knit", bm_knit, M["knit"], objs, uv_scale=2.5)
    finalize_bm("ArchCab_Linen", bm_linen, M["linen"], objs, uv_scale=2.3)
    finalize_bm("ArchCab_Sage", bm_sage, M["linen_sage"], objs, uv_scale=2.3)
    finalize_bm("ArchCab_Ceramic", bm_ceramic, M["ceramic"], objs, uv_scale=1.6)
    return objs


# =============================================================================
# CYCLES RAYTRACED VERTEX-AO BAKER (with floor-contact ground plane!) & GLB WRITER
# =============================================================================
def bake_vertex_ao(objs, samples=24):
    """Bake Cycles raytraced Ambient Occlusion into COLOR_0 with an ambient contact floor at Z=0."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.bake_type = "AO"
    scene.render.bake.target = "VERTEX_COLORS"

    # Temporary studio floor plane at Z=0 so every plinth base bakes realistic floor-contact AO!
    bm_floor = bmesh.new()
    bmesh.ops.create_grid(bm_floor, x_segments=1, y_segments=1, size=6.0)
    me_floor = bpy.data.meshes.new("_BakeFloor")
    bm_floor.to_mesh(me_floor)
    bm_floor.free()
    floor_obj = bpy.data.objects.new("_BakeFloor", me_floor)
    bpy.context.collection.objects.link(floor_obj)

    bpy.ops.object.select_all(action="DESELECT")
    meshes = [o for o in objs if o.type == "MESH" and len(o.data.polygons) > 0]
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

    # Remove temporary bake floor before exporting!
    bpy.data.objects.remove(floor_obj, do_unlink=True)
    bpy.data.meshes.remove(me_floor)


def export_glb(objs, filepath):
    """Pure-Python Y-up glTF 2.0 binary (.glb) writer preserving POSITION, NORMAL, TEXCOORD_0 & COLOR_0."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    mat_list, mat_idx_map = [], {}

    def get_mat_idx(m):
        name = m.name if m else "Mat_Default"
        if name not in mat_idx_map:
            mat_idx_map[name] = len(mat_list)
            bc = [0.9, 0.88, 0.84, 1.0]
            rough, metal = 0.5, 0.0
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
                "doubleSided": False,
            })
        return mat_idx_map[name]

    bin_chunks = bytearray()
    buffer_views, accessors, meshes_json, nodes_json = [], [], [], []

    def pad4():
        rem = len(bin_chunks) % 4
        if rem:
            bin_chunks.extend(b"\x00" * (4 - rem))

    def push_accessor(arr_np, comp_type, acc_type, with_minmax=False):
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
        acc_idx = len(accessors)
        accessors.append(acc)
        return acc_idx

    yup = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
    roots = []

    for o in objs:
        if o.type != "MESH" or len(o.data.polygons) == 0:
            continue
        eval_obj = o.evaluated_get(depsgraph)
        me = eval_obj.to_mesh()
        me.calc_loop_triangles()
        M_xform = yup @ o.matrix_world
        M_norm = M_xform.to_3x3().inverted_safe().transposed()
        uv0_layer = me.uv_layers[0].data if len(me.uv_layers) >= 1 else None
        col_attr = me.color_attributes.get("Col_AO")

        by_mat = {}
        for tri in me.loop_triangles:
            by_mat.setdefault(tri.material_index, []).append(tri)

        primitives = []
        for mslot, tris in by_mat.items():
            n_verts = len(tris) * 3
            pos_arr = np.empty((n_verts, 3), dtype=np.float32)
            norm_arr = np.empty((n_verts, 3), dtype=np.float32)
            uv0_arr = np.empty((n_verts, 2), dtype=np.float32) if uv0_layer else None
            col_arr = np.empty((n_verts, 3), dtype=np.float32) if col_attr else None

            vi = 0
            for tri in tris:
                poly = me.polygons[tri.polygon_index]
                use_smooth = poly.use_smooth
                f_n = (M_norm @ tri.normal).normalized()
                for li in tri.loops:
                    lp = me.loops[li]
                    co = M_xform @ me.vertices[lp.vertex_index].co
                    pos_arr[vi] = (co.x, co.y, co.z)
                    if use_smooth:
                        cn = me.corner_normals[li].vector
                        vn = (M_norm @ cn).normalized()
                        norm_arr[vi] = (vn.x, vn.y, vn.z)
                    else:
                        norm_arr[vi] = (f_n.x, f_n.y, f_n.z)
                    if uv0_layer:
                        u, v = uv0_layer[li].uv
                        uv0_arr[vi] = (u, 1.0 - v)
                    if col_attr:
                        c = col_attr.data[li].color
                        # Luminous Parisian editorial AO range [0.56 .. 1.0] — crisp depth without darkening marble/brass!
                        ao = 0.56 + 0.44 * max(0.0, min(1.0, float(c[0])))
                        col_arr[vi] = (ao, ao * 0.994, ao * 0.985)
                    vi += 1

            attrs = {
                "POSITION": push_accessor(pos_arr, 5126, "VEC3", with_minmax=True),
                "NORMAL": push_accessor(norm_arr, 5126, "VEC3"),
            }
            if uv0_arr is not None:
                attrs["TEXCOORD_0"] = push_accessor(uv0_arr, 5126, "VEC2")
            if col_arr is not None:
                attrs["COLOR_0"] = push_accessor(col_arr, 5126, "VEC3")

            mat_obj = me.materials[mslot] if mslot < len(me.materials) else None
            primitives.append({"attributes": attrs, "material": get_mat_idx(mat_obj)})

        eval_obj.to_mesh_clear()
        mesh_idx = len(meshes_json)
        meshes_json.append({"name": o.name, "primitives": primitives})
        roots.append(len(nodes_json))
        nodes_json.append({"name": o.name, "mesh": mesh_idx})

    pad4()
    gltf = {
        "asset": {"version": "2.0", "generator": "FLEUR-Batch1-V5"},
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
    builders = [
        ("prop_rack.glb", build_prop_rack),
        ("prop_arch_rack.glb", build_prop_arch_rack),
        ("prop_double_rack.glb", build_prop_double_rack),
        ("prop_round_rack.glb", build_prop_round_rack),
        ("prop_kids_rack.glb", build_prop_kids_rack),
        ("prop_island.glb", build_prop_island),
        ("prop_table.glb", build_prop_table),
        ("prop_step_stand.glb", build_prop_step_stand),
        ("prop_cabinet.glb", build_prop_cabinet),
        ("prop_arch_cabinet.glb", build_prop_arch_cabinet),
    ]
    for idx, (fname, fn) in enumerate(builders, 1):
        clear_scene()
        M = make_palette()
        log(f"[{idx:2d}/10] Sculpting {fname} ...")
        objs = fn(M)
        bpy.context.view_layer.update()
        bake_vertex_ao(objs, samples=20)
        out_path = OUT_DIR / fname
        export_glb(objs, out_path)
        log(f"        Exported {fname} ({out_path.stat().st_size // 1024} KB)")
    log("Batch 1 complete: all 10 photoreal V5 display fixtures exported!")


if __name__ == "__main__":
    main()
