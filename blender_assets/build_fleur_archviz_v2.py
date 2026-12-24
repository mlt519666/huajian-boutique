"""
Blender 4.2.3 LTS ArchViz Dual-UV Vertical Slice Builder for 《人靠衣装 · FLEUR》
Builds a museum-grade Parisian Haussmann boutique faithful to Reference Images #1-#4:
  - Main Sunlit Hall: 3 deep recessed arched plaster niches + right-wall 4th niche
    between 2 tall arched Parisian French windows with wrought-iron Juliet balconies,
    stepped Haussmann crown moldings & skirting boards, smoked European oak herringbone
    floor, ornate plaster ceiling rosette, 6-globe milk-glass brass Sputnik chandelier.
  - Left Zone: Curved fluted American walnut checkout counter with brass trim & POS,
    arched back passage with kraft wrapping dispenser, deep emerald FLEUR accent wall
    with 3D gold lettering, arched wall mirror.
  - Center Hero: Honed Calacatta white marble oval island with ceramic stoneware vase,
    3D botanical silver-dollar eucalyptus branches, folded knitwear & brass jewelry trays.
  - Back-Left Fitting Salon (Image #4 Panel 02): Curved brass curtain track, arched
    floor mirror, tufted linen bench, woven round jute rug, warm side lamp.
  - Front-Left Atelier Corner (Image #4 Panel 03): Walnut tailoring desk, retro sage
    sewing machine, thread spool rack, rolled fabric shelf, linen dress-form mannequin.
  - Dual-UV Pipeline:
      UV0 ("UVMap")    = Clean world-scale tiled UVs for crisp 1K photographic PBR maps
      UV1 ("LightMap") = Packed non-overlapping UVs baked via Cycles Path-Traced GI
                         (Direct + Indirect irradiance + soft sunbeams + Contact AO + OIDN)
  - Outputs:
      public/models/fleur_archviz_v2.glb          (Room shell + furniture + static props)
      public/models/fleur_garments_v2.glb         (Sculpted draped garments on walnut hangers)
      public/assets/fleur_pbr/lm_shell.jpg        (2048x2048 Cycles irradiance lightmap)
      public/assets/fleur_pbr/lm_furniture.jpg    (1024x1024 Cycles irradiance lightmap)
      blender_assets/archviz_tex/fleur_v2_check.png (Beauty verification render)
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


def load_img(filename, colorspace="sRGB"):
    p = PBR_DIR / filename
    img = bpy.data.images.load(str(p), check_existing=True)
    img.colorspace_settings.name = colorspace
    return img


def make_pbr_mat(name, base_hex=None, albedo_file=None, rough=0.65, metal=0.0,
                 emissive_hex=None, emissive_str=0.0, alpha_file=None, alpha_clip=False):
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
            c = hex_rgba(base_hex)
            mix.inputs["B"].default_value = c
            nt.links.new(tex.outputs["Color"], mix.inputs["A"])
            nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
        else:
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        if alpha_file or alpha_clip:
            nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    elif base_hex:
        bsdf.inputs["Base Color"].default_value = hex_rgba(base_hex)

    if emissive_hex and emissive_str > 0:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emissive_hex)
        bsdf.inputs["Emission Strength"].default_value = emissive_str

    return mat


def hex_rgba(h):
    h = h.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    # sRGB to linear
    def lin(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), 1.0)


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
    """profile: list of (radius, z) from bottom to top."""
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
                         loc=(0, 0, 0), rot=(0, 0, 0), arch_segs=28, uv_scale=0.45):
    """
    Create a thick architectural wall panel with a TRUE arched opening (clean watertight
    quads around the semicircular arch, deep reveal jambs, no boolean artifacts!).
    Local axes: X in [-width/2, +width/2], Y in [-depth/2, +depth/2], Z in [0, height].
    """
    hw = width * 0.5
    ahw = arch_w * 0.5
    hd = depth * 0.5
    bm = bmesh.new()

    # Build front (y = -hd) and back (y = +hd) faces cleanly in 4 clean strips:
    # 1. Left pier: x in [-hw, -ahw], z in [0, height]
    # 2. Right pier: x in [ahw, hw], z in [0, height]
    # 3. Sill panel (if sill_z > 0): x in [-ahw, ahw], z in [0, sill_z]
    # 4. Arch spandrel above semicircle: radial fan from arch curve up to top rectangle!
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
        bm.faces.new((v000, v100, v101, v001))  # front
        bm.faces.new((v110, v010, v011, v111))  # back
        bm.faces.new((v010, v000, v001, v011))  # left
        bm.faces.new((v100, v110, v111, v101))  # right
        bm.faces.new((v001, v101, v111, v011))  # top
        bm.faces.new((v010, v110, v100, v000))  # bottom

    add_box_part(-hw, -ahw, -hd, hd, 0.0, height)
    add_box_part(ahw, hw, -hd, hd, 0.0, height)
    if sill_z > 0.005:
        add_box_part(-ahw, ahw, -hd, hd, 0.0, sill_z)

    # Semicircular arch spandrel from angle pi (left) to 0 (right)
    # Map each arch angle to a corresponding outer point on the top border (x in [-ahw, ahw], z = height)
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
        # Front spandrel quad
        bm.faces.new((inner_f[i], inner_f[i + 1], outer_f[i + 1], outer_f[i]))
        # Back spandrel quad
        bm.faces.new((inner_b[i + 1], inner_b[i], outer_b[i], outer_b[i + 1]))
        # Inner curved soffit (underside of arch!)
        bm.faces.new((inner_f[i + 1], inner_f[i], inner_b[i], inner_b[i + 1]))
        # Top cap
        bm.faces.new((outer_f[i], outer_f[i + 1], outer_b[i + 1], outer_b[i]))

    # Side vertical edges of spandrel at x = -ahw and x = +ahw
    bm.faces.new((inner_b[0], inner_f[0], outer_f[0], outer_b[0]))
    bm.faces.new((inner_f[-1], inner_b[-1], outer_b[-1], outer_f[-1]))

    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    return new_mesh_obj(name, bm, mat, loc=loc, rot=rot, smooth=False, uv_scale=uv_scale)


def make_molding_strip(name, length, profile_yz, mat, loc=(0, 0, 0), rot=(0, 0, 0), uv_scale=1.0):
    """Extrude a crisp architectural molding profile (list of (y, z)) along X in [-length/2, length/2]."""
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


def make_oval_island(name, length_y, width_x, height_z, mat, loc=(0, 0, 0), segs=48, uv_scale=0.65):
    """Sculpted Calacatta marble oval/stadium island with softly eased top lip & chamfered body."""
    bm = bmesh.new()
    straight = max(0.05, (length_y - width_x) * 0.5)
    r = width_x * 0.5

    def ring_pts(rad_scale, z_val):
        pts = []
        rr = r * rad_scale
        st = straight * (0.98 + 0.02 * rad_scale)
        half = segs // 2
        for i in range(half):
            a = -math.pi * 0.5 + math.pi * i / (half - 1)
            pts.append((rr * math.cos(a), st + rr * math.sin(a), z_val))
        for i in range(half):
            a = math.pi * 0.5 + math.pi * i / (half - 1)
            pts.append((rr * math.cos(a), -st + rr * math.sin(a), z_val))
        return pts

    # Recessed plinth -> main marble monolith -> slight stepped overhang slab with soft chamfer!
    levels = [
        (0.92, 0.00),
        (0.92, 0.04),
        (0.97, 0.045),
        (0.97, height_z - 0.055),
        (1.015, height_z - 0.048),
        (1.02, height_z - 0.012),
        (1.005, height_z),
    ]
    rings = []
    for rs, zv in levels:
        rings.append([bm.verts.new(p) for p in ring_pts(rs, zv)])

    n = len(rings[0])
    for li in range(len(rings) - 1):
        r0, r1 = rings[li], rings[li + 1]
        for i in range(n):
            ni = (i + 1) % n
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    # Clean radial triangle fan for top & bottom caps (zero concave/sliver N-gon triangulation cracks!)
    top_c = bm.verts.new((0.0, 0.0, height_z))
    bot_c = bm.verts.new((0.0, 0.0, 0.0))
    for i in range(n):
        ni = (i + 1) % n
        bm.faces.new((rings[-1][i], rings[-1][ni], top_c))
        bm.faces.new((rings[0][ni], rings[0][i], bot_c))

    # Custom cylindrical + top planar UV so marble veins flow seamlessly without distortion!
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        if abs(f.normal.z) > 0.7:
            for l in f.loops:
                l[uv_layer].uv = (l.vert.co.x * uv_scale + 0.5, l.vert.co.y * uv_scale + 0.5)
        else:
            for l in f.loops:
                ang = math.atan2(l.vert.co.y, l.vert.co.x)
                l[uv_layer].uv = (ang * 0.42, l.vert.co.z * uv_scale)
    return new_mesh_obj(name, bm, mat, loc=loc, smooth=True, auto_uv=False)


def make_curved_fluted_counter(M, shell_list, furn_list):
    """
    Image #1 iconic curved fluted American walnut checkout counter on the left!
    Sweeps along X = -2.35 from Y = -2.0 forward to Y = +0.55 and curves gracefully into the left wall.
    """
    # Build curved path points (counter outer front face in world XY)
    path = []
    # Straight front-left run from Y=-2.1 to Y=0.35 at X=-2.25
    for i in range(16):
        t = i / 15.0
        path.append(Vector((-2.25, -2.10 + t * 2.45, 0.0)))
    # Smooth 90-degree rounded corner curving toward left wall X=-3.75 around center (-2.85, 0.35)
    for i in range(1, 13):
        a = (math.pi * 0.5) * (i / 12.0)
        path.append(Vector((-2.85 + 0.60 * math.cos(a), 0.35 + 0.60 * math.sin(a), 0.0)))
    # Final return run into left wall X=-3.75 at Y=0.95
    for i in range(1, 6):
        t = i / 5.0
        path.append(Vector((-2.85 - t * 0.90, 0.95, 0.0)))

    counter_w = 0.64
    counter_h = 0.94

    def offset_path(pts, dist):
        out = []
        n = len(pts)
        for i in range(n):
            p0 = pts[max(0, i - 1)]
            p1 = pts[min(n - 1, i + 1)]
            tang = (p1 - p0).normalized()
            # Inward normal toward left (-X / -Y)
            norm = Vector((-tang.y, tang.x, 0.0)).normalized()
            out.append(pts[i] + norm * dist)
        return out

    # Main walnut body + top slab + brass trim + brass plinth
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
    p_plinth_out = offset_path(path, 0.04)
    p_slab_out = offset_path(path, -0.045)
    p_brass_out = offset_path(path, -0.028)

    furn_list.append(extrude_ribbon("Counter_BrassPlinth", p_plinth_out, p_in, 0.00, 0.075, M["brass"], smooth=True))
    furn_list.append(extrude_ribbon("Counter_WalnutBody", path, p_in, 0.075, counter_h - 0.055, M["walnut"], smooth=True))
    furn_list.append(extrude_ribbon("Counter_BrassInlay", p_brass_out, p_in, counter_h - 0.058, counter_h - 0.038, M["brass"], smooth=True))
    furn_list.append(extrude_ribbon("Counter_WalnutTop", p_slab_out, p_in, counter_h - 0.038, counter_h, M["walnut"], smooth=True))

    # Crisp vertical fluted walnut half-rounds wrapping the ENTIRE curved exterior!
    # Resample arc length evenly at 0.048m spacing for authentic luxury millwork flutes
    cum = [0.0]
    for i in range(1, len(path)):
        cum.append(cum[-1] + (path[i] - path[i - 1]).length)
    total_len = cum[-1]
    flute_count = int(total_len / 0.052)
    bm_f = bmesh.new()
    for fi in range(flute_count):
        s = (fi + 0.5) * (total_len / flute_count)
        # Interpolate along path
        idx = 0
        while idx < len(cum) - 2 and cum[idx + 1] < s:
            idx += 1
        seg_len = max(1e-5, cum[idx + 1] - cum[idx])
        frac = (s - cum[idx]) / seg_len
        pos = path[idx].lerp(path[idx + 1], frac)
        tang = (path[idx + 1] - path[idx]).normalized()
        out_n = Vector((tang.y, -tang.x, 0.0)).normalized()
        cpos = pos + out_n * 0.004
        # Add 8-sided vertical cylinder flute
        mat_xform = Matrix.Translation((cpos.x, cpos.y, 0.075 + (counter_h - 0.133) * 0.5))
        bmesh.ops.create_cone(bm_f, cap_ends=True, cap_tris=False, segments=10,
                              radius1=0.023, radius2=0.023, depth=counter_h - 0.135, matrix=mat_xform)
    furn_list.append(new_mesh_obj("Counter_WalnutFlutes", bm_f, M["walnut"], smooth=True, uv_scale=1.1))

    # Antique Brass POS Terminal + Card Reader + Cream Receipts on the Counter!
    furn_list.append(make_box("POS_Base", 0.24, 0.28, 0.06, M["brass_dark"], loc=(-2.52, -0.35, counter_h + 0.03), rot=(0, 0, -0.18), bevel=0.008, smooth=True))
    furn_list.append(make_cylinder("POS_Neck", 0.022, 0.026, 0.16, M["brass"], loc=(-2.53, -0.35, counter_h + 0.12), rot=(0, 0.22, -0.18)))
    furn_list.append(make_box("POS_ScreenFrame", 0.025, 0.24, 0.17, M["brass"], loc=(-2.50, -0.35, counter_h + 0.22), rot=(0, 0.45, -0.18), bevel=0.006, smooth=True))
    furn_list.append(make_box("POS_ScreenGlass", 0.006, 0.21, 0.145, M["dark_glass"], loc=(-2.486, -0.35, counter_h + 0.22), rot=(0, 0.45, -0.18)))
    furn_list.append(make_box("POS_Reader", 0.11, 0.075, 0.032, M["brass_dark"], loc=(-2.44, -0.68, counter_h + 0.016), rot=(0, 0.16, 0.12), bevel=0.005, smooth=True))
    furn_list.append(make_box("Counter_Receipt1", 0.14, 0.18, 0.004, M["cream_paper"], loc=(-2.46, -1.05, counter_h + 0.003), rot=(0, 0, 0.24)))
    furn_list.append(make_box("Counter_Receipt2", 0.11, 0.15, 0.004, M["cream_paper"], loc=(-2.42, -1.24, counter_h + 0.003), rot=(0, 0, -0.14)))

    # Back Walnut Credenza with Brass Kraft Wrapping Paper Dispenser (Image #1 left background!)
    furn_list.append(make_box("Credenza_Body", 0.52, 1.32, 0.84, M["walnut"], loc=(-3.50, -0.55, 0.42), bevel=0.012, smooth=True, uv_scale=0.9))
    furn_list.append(make_box("Credenza_Top", 0.56, 1.38, 0.04, M["walnut"], loc=(-3.49, -0.55, 0.86), bevel=0.008, smooth=True, uv_scale=0.9))
    for dy in (-0.34, 0.34):
        for dz in (0.28, 0.60):
            furn_list.append(make_box(f"Credenza_Drawer_{dy}_{dz}", 0.02, 0.58, 0.24, M["walnut"], loc=(-3.23, -0.55 + dy, dz), bevel=0.005))
            furn_list.append(make_cylinder(f"Credenza_Knob_{dy}_{dz}", 0.014, 0.014, 0.022, M["brass"], loc=(-3.21, -0.55 + dy, dz), rot=(0, math.pi / 2, 0), segs=12))
    # Brass wrapping paper stand + cream paper roll
    furn_list.append(make_box("Wrap_Base", 0.22, 0.72, 0.018, M["brass"], loc=(-3.44, -0.55, 0.89), bevel=0.003))
    for dy in (-0.33, 0.33):
        furn_list.append(make_cylinder(f"Wrap_Post_{dy}", 0.01, 0.01, 0.22, M["brass"], loc=(-3.44, -0.55 + dy, 1.00), segs=12))
    furn_list.append(make_cylinder("Wrap_PaperRoll", 0.072, 0.072, 0.62, M["cream_paper"], loc=(-3.44, -0.55, 1.04), rot=(math.pi / 2, 0, 0), segs=24))


def make_french_window_assembly(name, center_y, wall_x, M, furn_list):
    """
    Tall arched Parisian French window with molded cream casements, crisp muntins,
    brass cremone lock hardware, stepped wainscot sill, and ornate dark wrought-iron Juliet balcony!
    """
    win_w = 1.54
    sill_z = 0.50
    spring_z = 2.52
    r = win_w * 0.5
    wx = wall_x + 0.06  # recessed inside thick right wall

    # Molded cream window sill & stepped dado apron beneath window (proud of inner plaster face wall_x - 0.19)
    furn_list.append(make_box(f"{name}_Sill", 0.44, win_w + 0.16, 0.055, M["trim_cream"], loc=(wall_x + 0.01, center_y, sill_z), bevel=0.008))
    furn_list.append(make_box(f"{name}_DadoFrame", 0.032, win_w - 0.10, 0.28, M["trim_cream"], loc=(wall_x - 0.212, center_y, 0.29), bevel=0.006))

    # Outer vertical jambs + center meeting stile
    for dy in (-r + 0.035, 0.0, r - 0.035):
        thick_y = 0.065 if dy != 0 else 0.055
        furn_list.append(make_box(f"{name}_Stile_{dy:.2f}", 0.055, thick_y, spring_z - sill_z, M["trim_cream"],
                                  loc=(wx, center_y + dy, (sill_z + spring_z) * 0.5), bevel=0.005))
    # Horizontal transom & muntin bars
    for mz in (sill_z + 0.035, 1.12, 1.78, spring_z):
        furn_list.append(make_box(f"{name}_Bar_{mz:.2f}", 0.042, win_w - 0.04, 0.032 if mz < spring_z else 0.05, M["trim_cream"],
                                  loc=(wx, center_y, mz), bevel=0.004))

    # Arched top fanlight frame + radial muntin spokes
    segs = 20
    for i in range(segs):
        a0 = math.pi * i / segs
        a1 = math.pi * (i + 1) / segs
        am = 0.5 * (a0 + a1)
        seg_l = r * (a1 - a0) + 0.012
        fy = center_y - (r - 0.025) * math.cos(am)
        fz = spring_z + (r - 0.025) * math.sin(am)
        furn_list.append(make_box(f"{name}_ArchRim_{i}", 0.052, seg_l, 0.045, M["trim_cream"],
                                  loc=(wx, fy, fz), rot=(am - math.pi * 0.5, 0, 0), bevel=0.004))
    for spoke_a in (math.pi * 0.25, math.pi * 0.50, math.pi * 0.75):
        sy = center_y - (r * 0.48) * math.cos(spoke_a)
        sz = spring_z + (r * 0.48) * math.sin(spoke_a)
        furn_list.append(make_box(f"{name}_Spoke_{spoke_a:.2f}", 0.03, r * 0.94, 0.022, M["trim_cream"],
                                  loc=(wx, sy, sz), rot=(spoke_a, 0, 0)))

    # Polished Brass Cremone Bolt vertical lock rod & Parisian handle!
    furn_list.append(make_cylinder(f"{name}_CremoneRod", 0.007, 0.007, spring_z - sill_z - 0.06, M["brass"],
                                   loc=(wx - 0.035, center_y, (sill_z + spring_z) * 0.5), segs=10))
    furn_list.append(make_box(f"{name}_CremoneBox", 0.024, 0.036, 0.11, M["brass"], loc=(wx - 0.04, center_y, 1.38), bevel=0.004))
    furn_list.append(make_box(f"{name}_Handle", 0.045, 0.016, 0.085, M["brass"], loc=(wx - 0.065, center_y + 0.015, 1.36), bevel=0.004))

    # Parisian Dark Wrought-Iron Juliet Balcony Railing just outside the window!
    bx = wall_x + 0.26
    furn_list.append(make_box(f"{name}_BalTop", 0.024, win_w + 0.04, 0.026, M["wrought_iron"], loc=(bx, center_y, sill_z + 0.62)))
    furn_list.append(make_box(f"{name}_BalMid", 0.020, win_w + 0.04, 0.018, M["wrought_iron"], loc=(bx, center_y, sill_z + 0.50)))
    furn_list.append(make_box(f"{name}_BalBot", 0.020, win_w + 0.04, 0.018, M["wrought_iron"], loc=(bx, center_y, sill_z + 0.05)))
    for bi in range(11):
        by = center_y - r + 0.08 + bi * ((win_w - 0.16) / 10.0)
        furn_list.append(make_cylinder(f"{name}_BalBar_{bi}", 0.006, 0.006, 0.57, M["wrought_iron"],
                                       loc=(bx, by, sill_z + 0.335), segs=8))


def make_folded_stack(name, center, count, colors_mats, furn_list, rot_z=0.0):
    """Soft pillowed folded sweater/linen stack on the marble island or niche shelves."""
    x, y, z0 = center
    for i in range(count):
        m = colors_mats[i % len(colors_mats)]
        sx = 0.34 - i * 0.008
        sy = 0.27 - i * 0.006
        sz = 0.044
        dz = z0 + sz * 0.5 + i * (sz * 0.93)
        yaw = rot_z + (i - 1) * 0.035
        furn_list.append(make_box(f"{name}_{i}", sx, sy, sz, m, loc=(x, y, dz), rot=(0, 0, yaw), bevel=0.016, segs=3, uv_scale=2.2, smooth=True))


def make_leather_handbag(name, loc, rot_z, M, furn_list):
    """Structured French minimalist leather tote bag on the upper niche oak shelves."""
    x, y, z = loc
    furn_list.append(make_box(f"{name}_Body", 0.30, 0.13, 0.24, M["leather_taupe"], loc=(x, y, z + 0.12), rot=(0, 0, rot_z), bevel=0.022, segs=3, smooth=True))
    furn_list.append(make_box(f"{name}_Flap", 0.306, 0.136, 0.09, M["leather_taupe"], loc=(x, y, z + 0.20), rot=(0, 0, rot_z), bevel=0.014, segs=2, smooth=True))
    furn_list.append(make_box(f"{name}_Clasp", 0.032, 0.015, 0.038, M["brass"], loc=(x - 0.07 * math.sin(rot_z), y - 0.07 * math.cos(rot_z), z + 0.155), rot=(0, 0, rot_z), bevel=0.003))
    # Arched handle
    for side in (-1, 1):
        for hi in range(9):
            a = math.pi * hi / 8.0
            lx = 0.075 * math.cos(a)
            ly = side * 0.038
            lz = 0.24 + 0.085 * math.sin(a)
            wx = x + lx * math.cos(rot_z) - ly * math.sin(rot_z)
            wy = y + lx * math.sin(rot_z) + ly * math.cos(rot_z)
            furn_list.append(make_sphere(f"{name}_H_{side}_{hi}", 0.0085, M["leather_taupe"], loc=(wx, wy, z + lz), segs=8))


def make_eucalyptus_vase(loc, M, furn_list):
    """Matte cream ceramic stoneware vase + lush 3D curved botanical eucalyptus branches (alpha cutout!)."""
    x, y, z0 = loc
    vase_prof = [
        (0.068, 0.00), (0.095, 0.04), (0.118, 0.11), (0.115, 0.19),
        (0.088, 0.26), (0.064, 0.31), (0.070, 0.335), (0.056, 0.335), (0.050, 0.28),
    ]
    furn_list.append(make_lathe("Island_CeramicVase", vase_prof, 28, M["stoneware"], loc=(x, y, z0), uv_scale=2.0, smooth=True))

    # Build 11 organically splayed, gently arched 3D botanical branch cards from the 3-branch eucalyptus atlas!
    # Atlas has 3 vertical branches: U in [0.02..0.32], [0.33..0.67], [0.68..0.98]
    u_ranges = [(0.04, 0.31), (0.33, 0.67), (0.69, 0.96)]
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rng = np.random.default_rng(42)
    for bi in range(11):
        u0, u1 = u_ranges[bi % 3]
        ang = (bi / 11.0) * 2.0 * math.pi + rng.uniform(-0.22, 0.22)
        tilt = rng.uniform(0.18, 0.56) if bi > 2 else rng.uniform(0.05, 0.22)
        h_len = rng.uniform(0.38, 0.54)
        w_card = h_len * 0.44
        # 5 vertical segments with gentle natural arch bend!
        rows = 5
        verts_l, verts_r = [], []
        ca, sa = math.cos(ang), math.sin(ang)
        # Card plane rotated around Z by ang + slight twist
        twist = ang + rng.uniform(-0.55, 0.55)
        tx, ty = -math.sin(twist), math.cos(twist)
        for ri in range(rows + 1):
            t = ri / rows
            # Curve outward quadratically like real flexible eucalyptus stems
            radial = (t * math.sin(tilt) + 0.16 * (t ** 2)) * h_len
            vz = z0 + 0.26 + t * math.cos(tilt) * h_len - 0.06 * (t ** 2) * h_len
            cx = x + ca * radial
            cy = y + sa * radial
            half_w = w_card * 0.5 * (0.65 + 0.45 * math.sin(t * math.pi))
            verts_l.append(bm.verts.new((cx - tx * half_w, cy - ty * half_w, vz)))
            verts_r.append(bm.verts.new((cx + tx * half_w, cy + ty * half_w, vz)))
        for ri in range(rows):
            v0 = ri / rows
            v1 = (ri + 1) / rows
            f = bm.faces.new((verts_l[ri], verts_r[ri], verts_r[ri + 1], verts_l[ri + 1]))
            uvs = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
            for loop, uv in zip(f.loops, uvs):
                loop[uv_layer].uv = uv
    obj = new_mesh_obj("Island_EucalyptusFoliage", bm, M["eucalyptus"], smooth=True, auto_uv=False)
    furn_list.append(obj)


def make_sputnik_chandelier(loc, M, furn_list):
    """Image #1 iconic 6-globe frosted milk-glass & brushed-brass Sputnik chandelier + plaster rosette."""
    x, y, ceil_z = loc
    # Ornate French plaster ceiling rosette medallion
    ros_prof = [
        (0.56, 0.00), (0.56, -0.022), (0.50, -0.036), (0.43, -0.024),
        (0.35, -0.044), (0.24, -0.028), (0.14, -0.048), (0.06, -0.056),
    ]
    furn_list.append(make_lathe("Ceiling_Rosette", ros_prof, 36, M["trim_cream"], loc=(x, y, ceil_z), smooth=True))
    for i in range(16):
        a = i * 2.0 * math.pi / 16.0
        furn_list.append(make_sphere(f"Rosette_Petal_{i}", 0.048, M["trim_cream"],
                                     loc=(x + 0.41 * math.cos(a), y + 0.41 * math.sin(a), ceil_z - 0.026),
                                     scale=(1.35, 0.68, 0.30), segs=10))
    # Brushed brass canopy & drop rod (generous drop so all 6 milk-glass globes frame like Image #1!)
    furn_list.append(make_lathe("Chand_Canopy", [(0.072, -0.03), (0.052, -0.085), (0.015, -0.10), (0.015, -1.04)],
                                20, M["brass"], loc=(x, y, ceil_z), smooth=True))
    hub_z = ceil_z - 1.06
    furn_list.append(make_sphere("Chand_Hub", 0.046, M["brass"], loc=(x, y, hub_z), segs=18))
    for i in range(6):
        a = i * math.pi / 3.0 + 0.32
        rad = 0.48 if i % 2 == 0 else 0.42
        dz = 0.06 if i % 2 == 0 else -0.08
        gx, gy, gz = x + rad * math.cos(a), y + rad * math.sin(a), hub_z + dz
        # Brass arm
        mid = Vector(((x + gx) * 0.5, (y + gy) * 0.5, (hub_z + gz) * 0.5))
        dv = Vector((gx - x, gy - y, gz - hub_z))
        arm_len = dv.length
        quat = Vector((0, 0, 1)).rotation_difference(dv.normalized())
        furn_list.append(make_cylinder(f"Chand_Arm_{i}", 0.0085, 0.0085, arm_len, M["brass"],
                                       loc=mid, rot=quat.to_euler(), segs=12))
        furn_list.append(make_sphere(f"Chand_Collar_{i}", 0.024, M["brass"], loc=(x + 0.80 * (gx - x), y + 0.80 * (gy - y), hub_z + 0.80 * dz), segs=12))
        furn_list.append(make_sphere(f"Chand_Globe_{i}", 0.118, M["milk_glass"], loc=(gx, gy, gz), segs=22))


def make_fleur_gold_sign(wall_x, center_y, z, M, furn_list):
    """Deep Emerald Feature Wall Panel + 3D Extruded Brushed-Gold FLEUR Serif Lettering (Image #4 Panel 01!)."""
    # Emerald accent panel tucked behind the counter / left-back zone
    furn_list.append(make_box("Emerald_AccentWall", 0.035, 2.35, 3.25, M["emerald_wall"],
                              loc=(wall_x + 0.02, center_y, 1.78), bevel=0.005))
    # 3D Extruded "FLEUR" text mesh using Blender's built-in font curve!
    curve = bpy.data.curves.new(name="FleurSignCurve", type="FONT")
    curve.body = "FLEUR"
    curve.align_x = "CENTER"
    curve.align_y = "CENTER"
    curve.size = 0.34
    curve.space_character = 1.24
    curve.extrude = 0.014
    curve.bevel_depth = 0.0025
    curve.bevel_resolution = 2
    txt_obj = bpy.data.objects.new("FLEUR_GoldSign", curve)
    txt_obj.location = Vector((wall_x + 0.055, center_y, z))
    txt_obj.rotation_euler = Euler((math.pi * 0.5, 0.0, math.pi * 0.5), "XYZ")
    bpy.context.collection.objects.link(txt_obj)
    bpy.context.view_layer.objects.active = txt_obj
    txt_obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    txt_mesh = bpy.context.active_object
    txt_mesh.data.materials.append(M["brass"])
    txt_mesh.select_set(False)
    furn_list.append(txt_mesh)


def make_fitting_salon(M, furn_list):
    """Image #4 Panel 02: Back-left Fitting Salon (curved brass track, arched mirror, tufted bench, round jute rug, warm lamp)."""
    # Corner at X = -3.75, Y = +3.95; center of salon around (-2.95, 2.95)
    cx, cy = -3.05, 3.05
    # Woven round braided jute rug (alpha cutout quad slightly above floor!)
    bm_r = bmesh.new()
    r = 0.72
    v0 = bm_r.verts.new((cx - r, cy - r, 0.006))
    v1 = bm_r.verts.new((cx + r, cy - r, 0.006))
    v2 = bm_r.verts.new((cx + r, cy + r, 0.006))
    v3 = bm_r.verts.new((cx - r, cy + r, 0.006))
    f = bm_r.faces.new((v0, v1, v2, v3))
    uv = bm_r.loops.layers.uv.new("UVMap")
    for l, co in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        l[uv].uv = co
    furn_list.append(new_mesh_obj("Fitting_JuteRug", bm_r, M["jute_rug"], smooth=False, auto_uv=False))

    # Full-length arched brushed-brass floor mirror angled in the back-left corner
    mx, my = -3.45, 3.42
    mrot = (0.04, 0.0, -math.pi * 0.25)
    furn_list.append(make_box("Fitting_MirrorFrame", 0.74, 0.035, 1.88, M["brass"], loc=(mx, my, 0.96), rot=mrot, bevel=0.012, smooth=True))
    furn_list.append(make_box("Fitting_MirrorGlass", 0.67, 0.012, 1.80, M["mirror"], loc=(mx + 0.015, my - 0.015, 0.96), rot=mrot))

    # Tufted cream linen bench
    bx, by = -2.82, 3.55
    furn_list.append(make_box("Fitting_BenchCushion", 0.86, 0.40, 0.14, M["linen_cream"], loc=(bx, by, 0.44), rot=(0, 0, -0.05), bevel=0.045, segs=3, smooth=True, uv_scale=1.8))
    for lx in (-0.36, 0.36):
        for ly in (-0.15, 0.15):
            furn_list.append(make_cylinder(f"Bench_Leg_{lx}_{ly}", 0.014, 0.024, 0.38, M["walnut"], loc=(bx + lx, by + ly, 0.19), segs=12))

    # Curved ceiling-suspended brass curtain track (quarter-circle arc!)
    arc_r = 1.28
    ax0, ay0 = -3.72, 3.85
    for i in range(18):
        a0 = -math.pi * 0.5 * (i / 18.0)
        a1 = -math.pi * 0.5 * ((i + 1) / 18.0)
        am = 0.5 * (a0 + a1)
        px, py = ax0 + arc_r * math.cos(am), ay0 + arc_r * math.sin(am)
        seg_l = arc_r * (abs(a1 - a0)) + 0.01
        furn_list.append(make_cylinder(f"CurtainTrack_{i}", 0.012, 0.012, seg_l, M["brass"],
                                       loc=(px, py, 2.78), rot=(math.pi * 0.5, 0, am), segs=10))
    # Ceiling drop rod holding track
    furn_list.append(make_cylinder("CurtainTrack_Drop", 0.010, 0.010, 0.88, M["brass"],
                                   loc=(ax0 + arc_r * 0.707, ay0 - arc_r * 0.707, 3.22), segs=10))

    # Small brass side table + warm glowing linen shade lamp
    tx, ty = -3.52, 2.76
    furn_list.append(make_cylinder("Fitting_TableTop", 0.20, 0.20, 0.018, M["marble"], loc=(tx, ty, 0.58), segs=24))
    furn_list.append(make_cylinder("Fitting_TableRim", 0.206, 0.206, 0.024, M["brass"], loc=(tx, ty, 0.576), segs=24))
    furn_list.append(make_cylinder("Fitting_TableLeg", 0.014, 0.014, 0.56, M["brass"], loc=(tx, ty, 0.28), segs=12))
    furn_list.append(make_cylinder("Fitting_TableBase", 0.14, 0.14, 0.016, M["brass"], loc=(tx, ty, 0.01), segs=20))
    furn_list.append(make_lathe("Fitting_LampBase", [(0.055, 0.0), (0.072, 0.08), (0.032, 0.18)], 18, M["stoneware"], loc=(tx, ty, 0.59)))
    furn_list.append(make_cylinder("Fitting_LampShade", 0.11, 0.085, 0.16, M["milk_glass"], loc=(tx, ty, 0.83), segs=22))


def make_atelier_corner(M, furn_list):
    """Image #4 Panel 03: Front-left Atelier Design Corner (walnut sewing table, retro sage sewing machine, spool rack, dress-form mannequin)."""
    # Placed cleanly along front-left wall (X = -3.25, Y = -2.85)
    tx, ty = -3.22, -2.85
    # Walnut tailoring worktable
    furn_list.append(make_box("Atelier_TableTop", 0.68, 1.24, 0.048, M["walnut"], loc=(tx, ty, 0.76), bevel=0.008, smooth=True, uv_scale=0.9))
    furn_list.append(make_box("Atelier_Apron", 0.60, 1.14, 0.09, M["walnut"], loc=(tx, ty, 0.70), bevel=0.005))
    for lx in (-0.28, 0.28):
        for ly in (-0.54, 0.54):
            furn_list.append(make_box(f"Atelier_Leg_{lx}_{ly}", 0.052, 0.052, 0.74, M["walnut"], loc=(tx + lx, ty + ly, 0.37), bevel=0.006))

    # Retro Sage-and-Cream Sewing Machine on desk
    sx, sy, sz = tx + 0.04, ty + 0.05, 0.785
    furn_list.append(make_box("Sew_Bed", 0.19, 0.38, 0.045, M["trim_cream"], loc=(sx, sy, sz + 0.022), bevel=0.008, smooth=True))
    furn_list.append(make_box("Sew_Pillar", 0.11, 0.10, 0.21, M["sage_enamel"], loc=(sx, sy + 0.12, sz + 0.14), bevel=0.016, smooth=True))
    furn_list.append(make_box("Sew_Arm", 0.10, 0.32, 0.085, M["sage_enamel"], loc=(sx, sy, sz + 0.22), bevel=0.016, smooth=True))
    furn_list.append(make_box("Sew_Head", 0.095, 0.08, 0.11, M["trim_cream"], loc=(sx, sy - 0.13, sz + 0.17), bevel=0.012, smooth=True))
    furn_list.append(make_cylinder("Sew_Wheel", 0.048, 0.048, 0.022, M["brass"], loc=(sx, sy + 0.18, sz + 0.21), rot=(math.pi * 0.5, 0, 0), segs=18))

    # Wall-mounted wooden Thread Spool Rack (20 colorful thread spools!)
    rx, ry, rz = -3.72, -2.55, 1.48
    furn_list.append(make_box("SpoolRack_Back", 0.024, 0.44, 0.52, M["walnut"], loc=(rx, ry, rz), bevel=0.004))
    spool_mats = [M["linen_terracotta"], M["sage_enamel"], M["linen_cream"], M["brass"], M["linen_oat"]]
    for row in range(4):
        for col in range(5):
            furn_list.append(make_cylinder(f"Spool_{row}_{col}", 0.016, 0.016, 0.055, spool_mats[(row + col) % len(spool_mats)],
                                           loc=(rx + 0.032, ry - 0.16 + col * 0.08, rz - 0.16 + row * 0.11),
                                           rot=(0, math.pi * 0.36, 0), segs=10))

    # Oak wall shelf with rolled floral fabrics above table
    furn_list.append(make_box("Atelier_Shelf", 0.24, 0.92, 0.032, M["walnut"], loc=(-3.64, -3.05, 1.88), bevel=0.005))
    furn_list.append(make_cylinder("Atelier_Bolt1", 0.058, 0.058, 0.68, M["linen_cream"], loc=(-3.64, -3.05, 1.96), rot=(math.pi * 0.5, 0, 0.04), segs=16))
    furn_list.append(make_cylinder("Atelier_Bolt2", 0.054, 0.054, 0.64, M["linen_terracotta"], loc=(-3.62, -3.02, 2.06), rot=(math.pi * 0.5, 0, -0.05), segs=16))

    # Linen Dress-Form Mannequin beside the tailoring table!
    mx, my = -2.78, -3.35
    furn_list.append(make_cylinder("Mannequin_Pole", 0.016, 0.016, 0.92, M["wrought_iron"], loc=(mx, my, 0.46), segs=12))
    furn_list.append(make_cylinder("Mannequin_Base", 0.17, 0.19, 0.03, M["wrought_iron"], loc=(mx, my, 0.015), segs=20))
    torso_prof = [
        (0.05, 0.82), (0.175, 0.86), (0.195, 0.98), (0.142, 1.14),
        (0.168, 1.28), (0.182, 1.38), (0.145, 1.46), (0.068, 1.50), (0.058, 1.55),
    ]
    furn_list.append(make_lathe("Mannequin_Torso", torso_prof, 26, M["linen_oat"], loc=(mx, my, 0.0), smooth=True))
    furn_list.append(make_lathe("Mannequin_Finial", [(0.048, 1.55), (0.022, 1.58), (0.034, 1.62), (0.010, 1.66)], 14, M["walnut"], loc=(mx, my, 0.0), smooth=True))


def build_sculpted_garment(name, style, mat, M, loc=(0, 0, 0), rot_z=0.0):
    """
    Create a genuinely realistic sculpted 3D draped garment hanging on a carved American walnut
    hanger with brushed-brass hook! Real collarbone slope, organic gravity folds/pleats,
    rounded sleeves, waist cinch/belt, clean UVs mapped directly to photographic fabric textures!
    """
    parent = bpy.data.objects.new(name, None)
    parent.location = Vector(loc)
    parent.rotation_euler = Euler((0, 0, rot_z), "XYZ")
    bpy.context.collection.objects.link(parent)

    # Carved Walnut Hanger + Curved Brushed-Brass Hook (origin = hook contact point on brass rod!)
    bm_h = bmesh.new()
    h_pts = [(-0.21, 0, -0.155), (-0.11, 0, -0.105), (0.0, 0, -0.082), (0.11, 0, -0.105), (0.21, 0, -0.155)]
    for i in range(len(h_pts) - 1):
        p0, p1 = Vector(h_pts[i]), Vector(h_pts[i + 1])
        mid = (p0 + p1) * 0.5
        dv = p1 - p0
        q = Vector((1, 0, 0)).rotation_difference(dv.normalized())
        mat_x = Matrix.Translation(mid) @ q.to_matrix().to_4x4()
        bmesh.ops.create_cube(bm_h, size=1.0, matrix=mat_x @ Matrix.Diagonal((dv.length + 0.014, 0.020, 0.032, 1.0)))
    # Horizontal trouser/stabilizer walnut bar inside hanger (matches Image #2!)
    bmesh.ops.create_cube(bm_h, size=1.0, matrix=Matrix.Translation((0, 0, -0.152)) @ Matrix.Diagonal((0.34, 0.012, 0.012, 1.0)))
    bmesh.ops.bevel(bm_h, geom=list(bm_h.edges), offset=0.004, segments=2, affect="EDGES", clamp_overlap=True)
    hanger = new_mesh_obj(f"{name}_Hanger", bm_h, M["walnut"], smooth=True, uv_scale=2.0)
    hanger.parent = parent

    # Curved authentic brass question-mark hanger hook!
    bm_hk = bmesh.new()
    hook_pts = [(0.0, 0.0, -0.082), (0.0, 0.0, -0.052)]
    for hi in range(11):
        ha = -math.pi * 0.45 + math.pi * 1.35 * (hi / 10.0)
        hook_pts.append((0.028 * math.cos(ha), 0.0, -0.018 + 0.032 * math.sin(ha)))
    for i in range(len(hook_pts) - 1):
        p0, p1 = Vector(hook_pts[i]), Vector(hook_pts[i + 1])
        mid = (p0 + p1) * 0.5
        dv = p1 - p0
        q = Vector((0, 0, 1)).rotation_difference(dv.normalized())
        bmesh.ops.create_cone(bm_hk, cap_ends=True, segments=8, radius1=0.0036, radius2=0.0036, depth=dv.length + 0.003,
                              matrix=Matrix.Translation(mid) @ q.to_matrix().to_4x4())
    hook = new_mesh_obj(f"{name}_Hook", bm_hk, M["brass"], smooth=True, uv_scale=4.0)
    hook.parent = parent

    # High-resolution sculpted 3D draped garment shell (organic scoop neckline + tailored shoulder slope + natural folds!)
    is_dress = style in ("linen_midi", "pleated_dress", "trench")
    is_blouse = style in ("terracotta_floral", "puff_blouse")
    length = 1.04 if is_dress else (0.58 if is_blouse else 0.70)
    u_segs = 44
    v_segs = 30

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []
    for vi in range(v_segs + 1):
        v = vi / v_segs  # 0 = collar/shoulders, 1 = bottom hem
        z = -0.112 - v * length

        if style == "linen_midi":
            wx = 0.195 + v * 0.05 if v < 0.14 else (0.185 - 0.045 * math.sin(min(1, (v - 0.14) / 0.30) * math.pi * 0.5) if v < 0.38 else 0.145 + (v - 0.38) * 0.24)
            wy = 0.044 + v * 0.066
            fold_freq, fold_amp = 7.0, 0.017 * (v ** 1.15)
        elif style == "pleated_dress":
            wx = 0.19 + v * 0.04 if v < 0.15 else (0.16 + (v - 0.15) * 0.26)
            wy = 0.042 + v * 0.070
            fold_freq, fold_amp = 16.0, 0.015 * (v ** 1.05)
        elif style == "trench":
            wx = 0.215 if v < 0.20 else (0.20 + (v - 0.20) * 0.14)
            wy = 0.056 + v * 0.048
            fold_freq, fold_amp = 5.0, 0.015 * (v ** 1.2)
        elif style == "cable_cardigan":
            wx = 0.21 + v * 0.025
            wy = 0.054 + v * 0.022
            fold_freq, fold_amp = 6.0, 0.011 * (v ** 1.1)
        else:  # terracotta_floral / puff_blouse / vest
            wx = 0.195 + 0.03 * math.sin(min(1.0, v * 4.0) * math.pi * 0.5) + v * 0.048
            wy = 0.042 + v * 0.044
            fold_freq, fold_amp = 7.0, 0.017 * (v ** 1.05)

        ring = []
        for ui in range(u_segs):
            u = ui / u_segs
            ang = 2.0 * math.pi * u
            ca, sa = math.cos(ang), math.sin(ang)
            ripple = fold_amp * (0.62 * math.sin(fold_freq * ang + 0.6 * v) + 0.38 * math.cos((fold_freq - 2.0) * ang - 0.5))
            # Natural curved hanger shoulder slope on outer sides (|ca| near 1)
            shoulder_slope = -0.046 * (ca ** 2) * max(0.0, 1.0 - v * 2.8)
            # Graceful deep round scoop neckline in front/back center (|sa| near 1) so wooden hanger shows clearly like Image #2!
            neck_w = max(0.0, 1.0 - (ca / 0.58) ** 2)
            neck_dip = -0.095 * (neck_w ** 1.35) * ((1.0 - v) ** 3.2) * (1.0 if sa < 0 else 0.55)
            px = (wx + ripple * 0.6) * ca
            py = (wy + ripple) * sa
            ring.append(bm.verts.new((px, py, z + shoulder_slope + neck_dip)))
        rings.append(ring)

    for vi in range(v_segs):
        r0, r1 = rings[vi], rings[vi + 1]
        for ui in range(u_segs):
            nui = (ui + 1) % u_segs
            f = bm.faces.new((r0[ui], r0[nui], r1[nui], r1[ui]))
            # Clean front-projected textile UV so embroidery borders sit cleanly at the hem (v near 0 in image)!
            u0 = ui / u_segs
            u1 = (ui + 1) / u_segs
            tv0 = 1.0 - (vi / v_segs)
            tv1 = 1.0 - ((vi + 1) / v_segs)
            for loop, uv in zip(f.loops, [(u0 * 2.0, tv0), (u1 * 2.0, tv0), (u1 * 2.0, tv1), (u0 * 2.0, tv1)]):
                loop[uv_layer].uv = uv

    # Add sculpted hanging sleeves on left & right shoulders (except sleeveless vest)
    if style != "sage_vest":
        sleeve_len = 0.52 if style in ("trench", "cable_cardigan") else 0.24
        for side in (-1, 1):
            s_rings = []
            for si in range(9):
                st = si / 8.0
                sx = side * (0.195 + st * 0.055)
                sz = -0.145 - st * sleeve_len
                srx = 0.052 - st * 0.012
                sry = 0.044 - st * 0.008
                sr = []
                for sui in range(12):
                    sa = 2.0 * math.pi * sui / 12.0
                    sr.append(bm.verts.new((sx + srx * math.cos(sa), sry * math.sin(sa), sz)))
                s_rings.append(sr)
            for si in range(8):
                a0, a1 = s_rings[si], s_rings[si + 1]
                for sui in range(12):
                    ns = (sui + 1) % 12
                    f = bm.faces.new((a0[sui], a0[ns], a1[ns], a1[sui]))
                    for l in f.loops:
                        l[uv_layer].uv = (l.vert.co.x * 2.0 + 0.5, 0.72 + l.vert.co.z * 0.4)

    cloth = new_mesh_obj(f"{name}_Cloth", bm, mat, smooth=True, auto_uv=False)
    cloth.parent = parent

    # Optional waist tie belt on linen midi dress & trench coat!
    if style in ("linen_midi", "trench"):
        belt = make_cylinder(f"{name}_Belt", 0.158, 0.162, 0.036, mat, loc=(0, 0, -0.115 - length * 0.36), segs=24, smooth=True)
        belt.scale = (1.0, 0.44, 1.0)
        belt.parent = parent

    return parent


def setup_uv1_lightmap(objs, margin=0.018):
    """Pack clean non-overlapping UV1 ('LightMap') across a group of objects for Cycles irradiance baking."""
    bpy.ops.object.select_all(action="DESELECT")
    valid = [o for o in objs if o.type == "MESH" and len(o.data.polygons) > 0]
    for o in valid:
        if "LightMap" not in o.data.uv_layers:
            o.data.uv_layers.new(name="LightMap")
        o.data.uv_layers.active = o.data.uv_layers["LightMap"]
        o.select_set(True)
    bpy.context.view_layer.objects.active = valid[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=margin, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    for o in valid:
        # Keep UV0 as active render UV, LightMap as UV1 (TEXCOORD_1 in glTF!)
        o.data.uv_layers.active_index = 0
        o.data.uv_layers[0].active_render = True
        o.select_set(False)


def bake_irradiance_lightmap(objs, img_name, size, out_path, samples=40):
    """
    Bake PURE Cycles Path-Traced Irradiance (Direct + Indirect GI + Window Sunbeams + Contact AO)
    into UV1 ('LightMap') using OIDN denoising, WITHOUT baking base albedo color!
    """
    log(f"Baking Cycles Irradiance Lightmap {img_name} ({size}x{size}, {samples} spp)...")
    lm_img = bpy.data.images.new(img_name, width=size, height=size, alpha=False, float_buffer=True)
    lm_img.colorspace_settings.name = "sRGB"

    valid = [o for o in objs if o.type == "MESH" and len(o.data.polygons) > 0]
    # Add temporary bake target Image Texture node using UV1 to every material on valid objects
    temp_nodes = []
    seen_mats = set()
    for o in valid:
        o.data.uv_layers.active = o.data.uv_layers["LightMap"]
        for m in o.data.materials:
            if not m or m.name in seen_mats or not m.use_nodes:
                continue
            seen_mats.add(m.name)
            nt = m.node_tree
            node = nt.nodes.new("ShaderNodeTexImage")
            node.image = lm_img
            node.select = True
            nt.nodes.active = node
            temp_nodes.append((nt, node))

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 5
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 2
    scene.cycles.transmission_bounces = 2
    scene.cycles.transparent_max_bounces = 4
    scene.cycles.sample_clamp_direct = 10.0
    scene.cycles.sample_clamp_indirect = 4.5

    scene.render.bake.use_pass_direct = True
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_color = False  # PURE LIGHTING ONLY! Preserves crisp 1K tiled PBR maps!
    scene.render.bake.margin = 10
    scene.render.bake.use_clear = True

    bpy.ops.object.select_all(action="DESELECT")
    for o in valid:
        o.select_set(True)
    bpy.context.view_layer.objects.active = valid[0]

    bpy.ops.object.bake(type="DIFFUSE")

    # Clean up temporary bake nodes & restore UV0 active
    for nt, node in temp_nodes:
        nt.nodes.remove(node)
    for o in valid:
        o.data.uv_layers.active_index = 0
        o.select_set(False)

    # Save gently tone-balanced sRGB lightmap JPEG natively via Blender Image API (zero PIL dependency!)
    px = np.array(lm_img.pixels[:], dtype=np.float32).reshape((size, size, 4))[:, :, :3]
    # Gentle filmic highlight rolloff for pure linear irradiance -> displayable LDR lightmap
    px = np.maximum(px, 0.0) * 1.18
    px = px / (1.0 + 0.30 * px)
    px_srgb = np.power(np.clip(px, 0.0, 1.0), 1.0 / 2.2)
    out_rgba = np.ones((size, size, 4), dtype=np.float32)
    out_rgba[:, :, :3] = px_srgb
    out_img = bpy.data.images.new(img_name + "_LDR", width=size, height=size, alpha=False)
    out_img.colorspace_settings.name = "Non-Color"
    out_img.pixels.foreach_set(out_rgba.ravel())
    out_img.filepath_raw = str(out_path)
    out_img.file_format = "JPEG"
    bpy.context.scene.render.image_settings.quality = 93
    out_img.save()
    bpy.data.images.remove(out_img)
    log(f"Saved lightmap -> {out_path}")


def setup_parisian_lighting():
    """
    Reproduce Image #1's iconic golden sunlit Parisian afternoon atmosphere:
      - Bright diagonal afternoon sun streaming through the 2 tall right arched French windows
      - Cool-warm Parisian daylight sky portals right outside each arched window
      - Soft warm recessed cove lights tucked inside each of the 4 arched plaster niches
      - Gentle warm chandelier point glow under the 6 milk-glass globes
      - Soft warm ambient sky bounce outside
    """
    scene = bpy.context.scene
    world = bpy.data.worlds.new("ParisWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = hex_rgba("#EAE3D6")
    bg.inputs["Strength"].default_value = 0.65

    def add_light(name, ltype, energy, color_hex, loc, rot=(0, 0, 0), size=1.0, size_y=None, angle=0.04):
        ld = bpy.data.lights.new(name=name, type=ltype)
        ld.energy = energy
        ld.color = hex_rgba(color_hex)[:3]
        if ltype == "SUN":
            ld.angle = angle  # soft natural sun penumbra!
        elif ltype == "AREA":
            ld.shape = "RECTANGLE" if size_y else "SQUARE"
            ld.size = size
            if size_y:
                ld.size_y = size_y
        elif ltype == "POINT":
            ld.shadow_soft_size = size
        lo = bpy.data.objects.new(name, ld)
        lo.location = Vector(loc)
        lo.rotation_euler = Euler(rot, "XYZ")
        bpy.context.collection.objects.link(lo)
        return lo

    # 1. Iconic Afternoon Parisian Sun streaming diagonally from right (+X) slightly behind (+Y) downward onto the floor & marble island!
    add_light("Paris_AfternoonSun", "SUN", 6.2, "#FFF2D6", (8.0, 2.0, 6.0),
              rot=(math.radians(22), math.radians(56), math.radians(-18)), angle=math.radians(3.2))

    # 2. Tall Daylight Sky Portals right outside the 2 arched right French windows
    for wy in (1.35, -1.65):
        add_light(f"Window_Portal_{wy:.1f}", "AREA", 240.0, "#FFF9EE", (4.55, wy, 1.95),
                  rot=(0.0, math.radians(90), 0.0), size=2.35, size_y=1.45)

    # 3. Soft warm recessed niche cove lights inside the 3 back arches + 1 right arch!
    for nx in (-1.75, 0.0, 1.75):
        add_light(f"Niche_Cove_{nx:.1f}", "AREA", 28.0, "#FFE4B5", (nx, 4.18, 2.68),
                  rot=(math.radians(15), 0, 0), size=0.90, size_y=0.22)
    add_light("RightNiche_Cove", "AREA", 24.0, "#FFE4B5", (4.16, -0.15, 2.66),
              rot=(0, math.radians(-15), 0), size=0.22, size_y=0.80)

    # 4. Warm Sputnik Chandelier overhead soft glow + subtle Fitting Salon lamp glow
    add_light("Chandelier_Glow", "POINT", 75.0, "#FFE5B8", (0.18, 0.45, 2.75), size=0.38)
    add_light("Fitting_LampGlow", "POINT", 24.0, "#FFDFAC", (-3.52, 2.76, 0.85), size=0.18)

    # 5. Soft entrance bounce fill from front storefront (-Y) so foreground counter & left zone read richly
    add_light("Front_StorefrontFill", "AREA", 95.0, "#FFF4E4", (-0.5, -3.55, 2.15),
              rot=(math.radians(-78), 0, 0), size=3.4, size_y=2.2)


def export_objects_to_glb(objs, filepath):
    """
    Self-contained, ultra-fast glTF 2.0 binary (.glb) exporter with zero Windows MAX_PATH
    addon issues. Exports POSITION, NORMAL, TEXCOORD_0 (UV0), TEXCOORD_1 (UV1 LightMap),
    exact material names, and parent-child transforms cleanly in Y-up glTF space!
    """
    depsgraph = bpy.context.evaluated_depsgraph_get()
    # Collect unique materials
    mat_list = []
    mat_idx_map = {}
    def get_mat_idx(m):
        name = m.name if m else "Mat_Default"
        if name not in mat_idx_map:
            mat_idx_map[name] = len(mat_list)
            bc = [0.9, 0.88, 0.84, 1.0]
            rough, metal = 0.65, 0.0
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
                "pbrMetallicRoughness": {
                    "baseColorFactor": bc,
                    "roughnessFactor": rough,
                    "metallicFactor": metal,
                },
                "doubleSided": name in ("Mat_Eucalyptus", "Mat_JuteRug"),
            })
        return mat_idx_map[name]

    bin_chunks = bytearray()
    buffer_views = []
    accessors = []
    meshes_json = []
    nodes_json = []
    obj_to_node = {}

    def pad4():
        rem = len(bin_chunks) % 4
        if rem:
            bin_chunks.extend(b"\x00" * (4 - rem))

    def push_accessor(arr_np, comp_type, acc_type, target=34962, with_minmax=False):
        pad4()
        raw = arr_np.tobytes()
        offset = len(bin_chunks)
        bin_chunks.extend(raw)
        bv_idx = len(buffer_views)
        bv = {"buffer": 0, "byteOffset": offset, "byteLength": len(raw)}
        if target:
            bv["target"] = target
        buffer_views.append(bv)
        acc = {
            "bufferView": bv_idx,
            "componentType": comp_type,
            "count": int(arr_np.shape[0]),
            "type": acc_type,
        }
        if with_minmax and len(arr_np) > 0:
            acc["min"] = [float(x) for x in arr_np.min(axis=0)]
            acc["max"] = [float(x) for x in arr_np.max(axis=0)]
        acc_idx = len(accessors)
        accessors.append(acc)
        return acc_idx

    # Blender Z-up -> glTF Y-up conversion matrix: (x, y, z) -> (x, z, -y)
    yup = Matrix((
        (1, 0, 0, 0),
        (0, 0, 1, 0),
        (0, -1, 0, 0),
        (0, 0, 0, 1),
    ))

    # Build node list preserving parent hierarchy (for garments!) or baking world transform cleanly for flat scene objects
    obj_set = set(objs)
    for o in objs:
        node = {"name": o.name}
        is_root = (o.parent is None) or (o.parent not in obj_set)
        if o.type == "MESH" and len(o.data.polygons) > 0:
            eval_obj = o.evaluated_get(depsgraph)
            me = eval_obj.to_mesh()
            me.calc_loop_triangles()
            # Transform vertices to Y-up space cleanly (when parent is at origin with identity rot,
            # yup @ o.matrix_world maps Blender Z-up -> glTF Y-up for both roots AND garment children!)
            M_xform = yup @ o.matrix_world
            M_norm = M_xform.to_3x3().inverted_safe().transposed()
            uv0_layer = me.uv_layers[0].data if len(me.uv_layers) >= 1 else None
            uv1_layer = me.uv_layers["LightMap"].data if "LightMap" in me.uv_layers else None

            # Group triangles by material slot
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
                    poly = me.polygons[tri.polygon_index]
                    use_smooth = poly.use_smooth
                    f_n = (M_norm @ tri.normal).normalized()
                    for li in tri.loops:
                        lp = me.loops[li]
                        co = M_xform @ me.vertices[lp.vertex_index].co
                        pos_arr[vi] = (co.x, co.y, co.z)
                        if use_smooth:
                            vn = (M_norm @ me.vertices[lp.vertex_index].normal).normalized()
                            norm_arr[vi] = (vn.x, vn.y, vn.z)
                        else:
                            norm_arr[vi] = (f_n.x, f_n.y, f_n.z)
                        if uv0_layer:
                            u, v = uv0_layer[li].uv
                            uv0_arr[vi] = (u, 1.0 - v)  # glTF top-left UV origin!
                        if uv1_layer:
                            u, v = uv1_layer[li].uv
                            uv1_arr[vi] = (u, 1.0 - v)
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
            node["mesh"] = mesh_idx
        elif not is_root:
            # Empty child transform
            M_loc = yup @ o.matrix_local @ yup.inverted()
            t, r, s = M_loc.decompose()
            node["translation"] = [float(t.x), float(t.y), float(t.z)]
            node["rotation"] = [float(r.x), float(r.y), float(r.z), float(r.w)]
            node["scale"] = [float(s.x), float(s.y), float(s.z)]
        elif o.type == "EMPTY":
            M_w = yup @ o.matrix_world @ yup.inverted()
            t, r, s = M_w.decompose()
            node["translation"] = [float(t.x), float(t.y), float(t.z)]
            node["rotation"] = [float(r.x), float(r.y), float(r.z), float(r.w)]
            node["scale"] = [float(s.x), float(s.y), float(s.z)]

        obj_to_node[o] = len(nodes_json)
        nodes_json.append(node)

    roots = []
    for o in objs:
        ni = obj_to_node[o]
        if o.parent and o.parent in obj_to_node:
            pnode = nodes_json[obj_to_node[o.parent]]
            pnode.setdefault("children", []).append(ni)
        else:
            roots.append(ni)

    pad4()
    gltf = {
        "asset": {"version": "2.0", "generator": "FLEUR-ArchViz-DirectGLB"},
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
    clear_scene()
    log("Creating photographic PBR materials...")
    M = {
        "oak": make_pbr_mat("Mat_OakHerringbone", albedo_file="oak_herringbone_albedo.jpg", rough=0.38),
        "plaster": make_pbr_mat("Mat_VenetianPlaster", albedo_file="venetian_plaster_albedo.jpg", rough=0.86),
        "trim_cream": make_pbr_mat("Mat_TrimCream", base_hex="#F4EEE3", rough=0.52),
        "ceiling": make_pbr_mat("Mat_CeilingPlaster", base_hex="#F5F0E6", rough=0.88),
        "marble": make_pbr_mat("Mat_CalacattaMarble", albedo_file="calacatta_marble_albedo.jpg", rough=0.22),
        "walnut": make_pbr_mat("Mat_WalnutWood", albedo_file="walnut_wood_albedo.jpg", rough=0.40),
        "brass": make_pbr_mat("Mat_BrushedBrass", base_hex="#CFA860", rough=0.24, metal=0.92),
        "brass_dark": make_pbr_mat("Mat_AntiqueBrass", base_hex="#A48144", rough=0.32, metal=0.88),
        "milk_glass": make_pbr_mat("Mat_MilkGlass", base_hex="#FFF8EA", rough=0.18, emissive_hex="#FFE2A8", emissive_str=2.6),
        "dark_glass": make_pbr_mat("Mat_DarkGlass", base_hex="#1E2422", rough=0.08, metal=0.15),
        "mirror": make_pbr_mat("Mat_Mirror", base_hex="#E2E8E6", rough=0.05, metal=0.96),
        "wrought_iron": make_pbr_mat("Mat_WroughtIron", base_hex="#26282A", rough=0.46, metal=0.72),
        "emerald_wall": make_pbr_mat("Mat_EmeraldWall", base_hex="#1D4439", rough=0.82),
        "sage_enamel": make_pbr_mat("Mat_SageEnamel", base_hex="#8EA38E", rough=0.28, metal=0.08),
        "stoneware": make_pbr_mat("Mat_Stoneware", base_hex="#E7DFD1", rough=0.74),
        "cream_paper": make_pbr_mat("Mat_CreamPaper", base_hex="#F6EFE2", rough=0.82),
        "leather_taupe": make_pbr_mat("Mat_LeatherTaupe", base_hex="#BFA88F", rough=0.44),
        "linen_cream": make_pbr_mat("Mat_LinenCream", albedo_file="washed_linen_albedo.jpg", rough=0.88),
        "linen_oat": make_pbr_mat("Mat_LinenOat", base_hex="#DFD2BE", albedo_file="washed_linen_albedo.jpg", rough=0.88),
        "linen_sage": make_pbr_mat("Mat_LinenSage", base_hex="#A8B8A2", albedo_file="washed_linen_albedo.jpg", rough=0.88),
        "linen_terracotta": make_pbr_mat("Mat_TerracottaLinen", albedo_file="terracotta_linen_albedo.jpg", rough=0.86),
        "linen_camel": make_pbr_mat("Mat_LinenCamel", base_hex="#CBB18F", albedo_file="washed_linen_albedo.jpg", rough=0.84),
        "cable_knit": make_pbr_mat("Mat_CableKnit", albedo_file="cable_knit_albedo.jpg", rough=0.92),
        "sage_velvet": make_pbr_mat("Mat_SageVelvet", albedo_file="sage_velvet_albedo.jpg", rough=0.82),
        "eucalyptus": make_pbr_mat("Mat_Eucalyptus", albedo_file="eucalyptus_atlas.png", rough=0.68, alpha_clip=True),
        "jute_rug": make_pbr_mat("Mat_JuteRug", albedo_file="jute_rug.png", rough=0.94, alpha_clip=True),
    }

    shell_objs = []
    furn_objs = []

    H = 3.65  # Authentic Parisian Haussmann ceiling height!

    # =========================================================================
    # 1. ROOM SHELL: HERRINGBONE FLOOR, CEILING, ARCHED BACK & RIGHT WALLS
    # =========================================================================
    log("Building Haussmann architectural shell...")
    # Floor (X in [-4.0, +4.4], Y in [-4.0, +4.4]) — UV scale 0.48 gives realistic ~14cm oak planks!
    shell_objs.append(make_box("Shell_Floor", 8.4, 8.4, 0.08, M["oak"], loc=(0.2, 0.2, -0.04), uv_scale=0.46))
    # Ceiling
    shell_objs.append(make_box("Shell_Ceiling", 8.4, 8.4, 0.10, M["ceiling"], loc=(0.2, 0.2, H + 0.05), uv_scale=0.30))

    # Back Wall (Y = +4.0) with 3 Deep Arched Plaster Niches at X = -1.75, 0.0, +1.75!
    # Solid back enclosure behind the 0.42m deep niches at Y = +4.42
    shell_objs.append(make_box("Shell_BackBacking", 8.6, 0.16, H + 0.2, M["plaster"], loc=(0.2, 4.44, H * 0.5), uv_scale=0.35))
    # 3 Arched wall modules spanning X from -2.625 to +2.625 (each 1.75m wide, arch 1.38m wide!)
    for idx, nx in enumerate((-1.75, 0.0, 1.75)):
        shell_objs.append(make_arch_wall_panel(
            f"Shell_BackArch_{idx}", width=1.75, height=H, depth=0.42,
            arch_w=1.38, arch_spring_z=2.12, sill_z=0.0, mat=M["plaster"],
            loc=(nx, 4.15, 0.0), uv_scale=0.35
        ))
    # Left & right corner piers flanking the 3 back arches
    shell_objs.append(make_box("Shell_BackLeftCorner", 1.38, 0.42, H, M["plaster"], loc=(-3.31, 4.15, H * 0.5), uv_scale=0.35))
    shell_objs.append(make_box("Shell_BackRightCorner", 1.48, 0.42, H, M["plaster"], loc=(3.36, 4.15, H * 0.5), uv_scale=0.35))

    # Right Wall (X = +4.0) with 2 TALL ARCHED FRENCH WINDOWS (Y = +1.35 & Y = -1.65)
    # and 1 recessed Arched Garment Niche between them (Y = -0.15)!
    # Note: Panel rotated +90 deg around Z maps local +X -> world +Y, local +Y -> world -X
    # Right window 1 (back-right, Y = +1.50, width = 1.90, arch_w = 1.54, sill_z = 0.50)
    shell_objs.append(make_arch_wall_panel(
        "Shell_RightWinBack", width=1.95, height=H, depth=0.38,
        arch_w=1.54, arch_spring_z=2.52, sill_z=0.50, mat=M["plaster"],
        loc=(4.02, 1.55, 0.0), rot=(0, 0, -math.pi * 0.5), uv_scale=0.35
    ))
    # Right niche between windows (Y = -0.15, width = 1.45, arch_w = 1.18, backed at X = +4.42!)
    shell_objs.append(make_arch_wall_panel(
        "Shell_RightNiche", width=1.45, height=H, depth=0.38,
        arch_w=1.18, arch_spring_z=2.12, sill_z=0.0, mat=M["plaster"],
        loc=(4.02, -0.15, 0.0), rot=(0, 0, -math.pi * 0.5), uv_scale=0.35
    ))
    shell_objs.append(make_box("Shell_RightNicheBack", 0.14, 1.48, H, M["plaster"], loc=(4.28, -0.15, H * 0.5), uv_scale=0.35))
    # Right window 2 (front-right, Y = -1.85, width = 1.95, arch_w = 1.54, sill_z = 0.50)
    shell_objs.append(make_arch_wall_panel(
        "Shell_RightWinFront", width=1.95, height=H, depth=0.38,
        arch_w=1.54, arch_spring_z=2.52, sill_z=0.50, mat=M["plaster"],
        loc=(4.02, -1.85, 0.0), rot=(0, 0, -math.pi * 0.5), uv_scale=0.35
    ))
    # Right wall corner extensions
    shell_objs.append(make_box("Shell_RightBackPier", 0.38, 1.55, H, M["plaster"], loc=(4.02, 3.30, H * 0.5), uv_scale=0.35))
    shell_objs.append(make_box("Shell_RightFrontPier", 0.38, 1.25, H, M["plaster"], loc=(4.02, -3.45, H * 0.5), uv_scale=0.35))

    # Left Wall (X = -3.80) + Arched Partition Opening framing the Walnut Counter & Back Credenza (Image #1!)
    shell_objs.append(make_box("Shell_LeftWall", 0.22, 8.4, H, M["plaster"], loc=(-3.88, 0.2, H * 0.5), uv_scale=0.35))
    # Iconic left foreground plaster arch framing the counter alcove (X = -2.45, Y = -0.55)
    shell_objs.append(make_arch_wall_panel(
        "Shell_LeftCounterArch", width=2.55, height=H, depth=0.34,
        arch_w=1.95, arch_spring_z=2.25, sill_z=0.0, mat=M["plaster"],
        loc=(-2.65, -0.55, 0.0), rot=(0, 0, math.pi * 0.5), uv_scale=0.35
    ))

    # Front Storefront Wall (Y = -3.90) with wide glazed doorway letting gentle daylight in
    shell_objs.append(make_box("Shell_FrontWallL", 2.4, 0.26, H, M["plaster"], loc=(-2.7, -3.95, H * 0.5), uv_scale=0.35))
    shell_objs.append(make_box("Shell_FrontWallR", 2.4, 0.26, H, M["plaster"], loc=(2.9, -3.95, H * 0.5), uv_scale=0.35))
    shell_objs.append(make_box("Shell_FrontHeader", 3.4, 0.26, 0.85, M["plaster"], loc=(0.1, -3.95, H - 0.425), uv_scale=0.35))

    # Crisp Stepped Parisian Haussmann Crown Cornice (`moulure`) & Skirting Baseboard (`plinthe`)!
    cornice_prof = [(0.0, 0.0), (0.0, -0.15), (0.035, -0.15), (0.045, -0.11), (0.085, -0.095), (0.105, -0.045), (0.145, -0.03), (0.145, 0.0)]
    skirting_prof = [(0.0, 0.0), (0.024, 0.0), (0.024, 0.115), (0.014, 0.132), (0.014, 0.150), (0.0, 0.155)]
    # Back, Right, Left, Front crown moldings
    shell_objs.append(make_molding_strip("Molding_CorniceBack", 7.8, cornice_prof, M["trim_cream"], loc=(0.1, 3.94, H), rot=(0, 0, math.pi)))
    shell_objs.append(make_molding_strip("Molding_CorniceRight", 7.8, cornice_prof, M["trim_cream"], loc=(3.83, 0.1, H), rot=(0, 0, math.pi * 0.5)))
    shell_objs.append(make_molding_strip("Molding_CorniceLeft", 7.8, cornice_prof, M["trim_cream"], loc=(-3.77, 0.1, H), rot=(0, 0, -math.pi * 0.5)))
    shell_objs.append(make_molding_strip("Molding_CorniceFront", 7.8, cornice_prof, M["trim_cream"], loc=(0.1, -3.82, H), rot=(0, 0, 0)))

    # Crisp Stepped Skirting Baseboards along niche backs, piers & walls (NO fat round tubes!)
    shell_objs.append(make_molding_strip("Skirting_BackInside", 7.8, skirting_prof, M["trim_cream"], loc=(0.1, 4.35, 0.0), rot=(0, 0, math.pi)))
    shell_objs.append(make_molding_strip("Skirting_LeftWall", 7.8, skirting_prof, M["trim_cream"], loc=(-3.76, 0.1, 0.0), rot=(0, 0, -math.pi * 0.5)))
    shell_objs.append(make_molding_strip("Skirting_RightWall", 7.8, skirting_prof, M["trim_cream"], loc=(3.83, 0.1, 0.0), rot=(0, 0, math.pi * 0.5)))
    # Niche pier front skirting segments
    for px, pw in [(-2.62, 0.36), (-0.875, 0.37), (0.875, 0.37), (2.95, 1.02)]:
        shell_objs.append(make_molding_strip(f"Skirting_BackPier_{px:.2f}", pw, skirting_prof, M["trim_cream"], loc=(px, 3.94, 0.0), rot=(0, 0, math.pi)))

    # =========================================================================
    # 2. FURNITURE, FIXTURES & CURATED DECOR (ALL 4 REFERENCE ZONES!)
    # =========================================================================
    log("Building bespoke Parisian furniture & curated props...")
    # Tall Right French Window Casements, Cremone Bolts & Wrought-Iron Juliet Balconies
    make_french_window_assembly("RightWin_Back", 1.55, 4.02, M, furn_objs)
    make_french_window_assembly("RightWin_Front", -1.85, 4.02, M, furn_objs)

    # 3 Back Arched Niches: Oak Top Shelves, Brass Hanging Rods, Folded Linen & Handbags!
    for idx, nx in enumerate((-1.75, 0.0, 1.75)):
        # Top walnut/oak shelf inside niche
        furn_objs.append(make_box(f"Niche_{idx}_Shelf", 1.36, 0.34, 0.036, M["walnut"], loc=(nx, 4.16, 2.14), bevel=0.005, smooth=True))
        # Brass rod + end wall flanges
        furn_objs.append(make_cylinder(f"Niche_{idx}_Rod", 0.013, 0.013, 1.36, M["brass"], loc=(nx, 4.12, 1.94), rot=(0, math.pi * 0.5, 0), segs=16))
        for sx in (-0.67, 0.67):
            furn_objs.append(make_cylinder(f"Niche_{idx}_Flange_{sx:.1f}", 0.026, 0.026, 0.024, M["brass"], loc=(nx + sx, 4.12, 1.94), rot=(0, math.pi * 0.5, 0), segs=12))
        # Upper shelf curated decor (folded linen stacks + leather handbag!)
        if idx == 1:
            make_leather_handbag("Niche_CenterBag", (nx + 0.04, 4.14, 2.16), 0.08, M, furn_objs)
            furn_objs.append(make_cylinder("Niche_Hatbox", 0.10, 0.10, 0.11, M["linen_oat"], loc=(nx - 0.38, 4.14, 2.215), segs=22))
        else:
            make_folded_stack(f"Niche_{idx}_TopStack", (nx, 4.14, 2.16), 3, [M["linen_cream"], M["linen_oat"], M["cable_knit"]], furn_objs, rot_z=0.04 * (idx - 1))

    # 4th Arched Niche on Right Wall (Y = -0.15): Shelf, Handbag, Brass Rod!
    furn_objs.append(make_box("RightNiche_Shelf", 0.32, 1.16, 0.036, M["walnut"], loc=(4.04, -0.15, 2.14), bevel=0.005, smooth=True))
    furn_objs.append(make_cylinder("RightNiche_Rod", 0.013, 0.013, 1.16, M["brass"], loc=(4.00, -0.15, 1.94), rot=(math.pi * 0.5, 0, 0), segs=16))
    make_leather_handbag("RightNiche_Bag", (4.04, -0.12, 2.16), math.pi * 0.52, M, furn_objs)

    # Center Hero: Honed Calacatta White Marble Oval Island + Eucalyptus Vase + Knit Stacks + Brass Trays!
    ix, iy = 0.22, 0.25
    furn_objs.append(make_oval_island("Island_Calacatta", 2.04, 0.96, 0.86, M["marble"], loc=(ix, iy, 0.0), segs=56, uv_scale=0.68))
    make_eucalyptus_vase((ix - 0.04, iy + 0.14, 0.86), M, furn_objs)
    make_folded_stack("Island_StackCream", (ix - 0.12, iy - 0.42, 0.86), 4, [M["linen_cream"], M["linen_oat"], M["cable_knit"], M["linen_cream"]], furn_objs, rot_z=0.14)
    make_folded_stack("Island_StackSage", (ix + 0.20, iy - 0.24, 0.86), 4, [M["linen_sage"], M["linen_sage"], M["linen_cream"], M["linen_sage"]], furn_objs, rot_z=-0.12)
    make_folded_stack("Island_StackBack", (ix - 0.06, iy + 0.62, 0.86), 3, [M["linen_oat"], M["cable_knit"], M["linen_cream"]], furn_objs, rot_z=0.06)
    # 2 Brushed Brass Jewelry Trays seated cleanly inside the oval marble slab!
    for ti, (jx, jy, jrot) in enumerate([(ix + 0.11, iy - 0.56, 0.08), (ix - 0.16, iy - 0.62, -0.10)]):
        furn_objs.append(make_box(f"Island_JewelryTray_{ti}", 0.19, 0.13, 0.016, M["brass"], loc=(jx, jy, 0.868), rot=(0, 0, jrot), bevel=0.004))
        furn_objs.append(make_box(f"Island_TrayLiner_{ti}", 0.17, 0.11, 0.006, M["linen_cream"], loc=(jx, jy, 0.876), rot=(0, 0, jrot)))

    # Left Hero: Curved Fluted American Walnut Checkout Counter + POS + Back Credenza + Mirror + Emerald FLEUR Sign
    make_curved_fluted_counter(M, shell_objs, furn_objs)
    # Tall Arched Wall Mirror beside counter (Image #1!)
    furn_objs.append(make_box("Hall_WallMirrorFrame", 0.04, 0.68, 1.56, M["brass"], loc=(-2.46, 1.48, 1.72), bevel=0.012, smooth=True))
    furn_objs.append(make_box("Hall_WallMirrorGlass", 0.012, 0.62, 1.48, M["mirror"], loc=(-2.435, 1.48, 1.72)))
    # Deep Emerald FLEUR Accent Wall + Gold Lettering on Left Wall (Image #4 Panel 01!)
    make_fleur_gold_sign(-3.76, 1.55, 2.48, M, furn_objs)

    # Overhead Hero: Ornate Rosette + 6-Globe Milk-Glass Sputnik Chandelier
    make_sputnik_chandelier((0.20, 0.45, H), M, furn_objs)

    # Back-Left Zone: 02 Fitting Salon (Image #4 Panel 02!)
    make_fitting_salon(M, furn_objs)

    # Front-Left Zone: 03 Atelier Design Corner (Image #4 Panel 03!)
    make_atelier_corner(M, furn_objs)

    # =========================================================================
    # 3. DUAL-UV PACKING + CYCLES RAYTRACED IRRADIANCE BAKING (OIDN)
    # =========================================================================
    # Bake only hero large furniture into lm_furniture.jpg so marble island, walnut counter,
    # shelves, credenza, emerald wall & benches get huge crisp GI lightmap texel density!
    hero_furn_prefixes = (
        "Island_Calacatta", "Island_Stack", "Island_CeramicVase",
        "Counter_Walnut", "Credenza_", "Emerald_AccentWall",
        "Niche_", "RightNiche_", "Fitting_Bench", "Fitting_JuteRug",
        "Atelier_Table", "Atelier_Apron", "Atelier_Shelf", "Mannequin_Torso",
    )
    hero_furn_objs = [o for o in furn_objs if any(o.name.startswith(p) for p in hero_furn_prefixes)]
    log(f"Packing UV1 LightMap islands: {len(shell_objs)} shell objs + {len(hero_furn_objs)} hero furniture objs...")
    setup_uv1_lightmap(shell_objs, margin=0.012)
    setup_uv1_lightmap(hero_furn_objs, margin=0.008)

    log("Setting up Parisian Golden Afternoon Cycles lighting...")
    setup_parisian_lighting()

    # Bake Shell Irradiance (2048x2048) & Hero Furniture Irradiance (1024x1024)
    bake_irradiance_lightmap(shell_objs, "LM_Shell", 2048, PBR_DIR / "lm_shell.jpg", samples=28)
    bake_irradiance_lightmap(hero_furn_objs, "LM_Furniture", 1024, PBR_DIR / "lm_furniture.jpg", samples=24)

    # Quick Cycles beauty check camera render (exact Image #1 angle!)
    log("Rendering Cycles beauty check from Image #1 hero angle...")
    cam_data = bpy.data.cameras.new("HeroCam")
    cam_data.lens = 28.0
    cam_obj = bpy.data.objects.new("HeroCam", cam_data)
    cam_obj.location = Vector((-0.65, -2.55, 1.54))
    direction = Vector((0.45, 1.80, 1.42)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam_obj)
    scene = bpy.context.scene
    scene.camera = cam_obj
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.cycles.samples = 24
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.render.filepath = str(CHECK_DIR / "fleur_v2_cycles_check.png")
    bpy.ops.render.render(write_still=True)
    log("Rendered beauty check -> blender_assets/archviz_tex/fleur_v2_cycles_check.png")

    # Export clean lightweight ArchViz Scene GLB directly (zero addon path-length bugs, exact UV0 + UV1!)
    glb_scene_path = OUT_MODELS / "fleur_archviz_v2.glb"
    export_objects_to_glb(shell_objs + furn_objs, glb_scene_path)
    log(f"Exported ArchViz Boutique GLB -> {glb_scene_path} ({glb_scene_path.stat().st_size // 1024} KB)")

    # =========================================================================
    # 4. EXPORT SEPARATE HIGH-DETAIL SCULPTED INTERACTIVE 3D GARMENTS GLB!
    # =========================================================================
    log("Building sculpted draped 3D garments GLB...")
    clear_scene()
    M2 = {
        "walnut": make_pbr_mat("Mat_WalnutWood", base_hex="#684329", rough=0.40),
        "brass": make_pbr_mat("Mat_BrushedBrass", base_hex="#CFA860", rough=0.24, metal=0.92),
        "linen_cream": make_pbr_mat("Mat_LinenCream", base_hex="#F2EBE0", rough=0.88),
        "linen_oat": make_pbr_mat("Mat_LinenOat", base_hex="#E2D5C0", rough=0.88),
        "linen_sage": make_pbr_mat("Mat_LinenSage", base_hex="#A4B59E", rough=0.88),
        "linen_terracotta": make_pbr_mat("Mat_TerracottaLinen", base_hex="#C27457", rough=0.86),
        "linen_camel": make_pbr_mat("Mat_LinenCamel", base_hex="#CEB390", rough=0.84),
        "cable_knit": make_pbr_mat("Mat_CableKnit", base_hex="#EAE1D2", rough=0.92),
    }
    garment_defs = [
        ("Garment_TerracottaFloral", "terracotta_floral", M2["linen_terracotta"]),
        ("Garment_LinenMidi", "linen_midi", M2["linen_cream"]),
        ("Garment_CableCardigan", "cable_cardigan", M2["cable_knit"]),
        ("Garment_PleatedDress", "pleated_dress", M2["linen_oat"]),
        ("Garment_CamelTrench", "trench", M2["linen_camel"]),
        ("Garment_SageVest", "sage_vest", M2["linen_sage"]),
    ]
    g_all = []
    for idx, (gname, style, gmat) in enumerate(garment_defs):
        root_g = build_sculpted_garment(gname, style, gmat, M2, loc=(0, 0, 0))
        g_all.append(root_g)
        for ch in list(bpy.data.objects):
            if ch.parent == root_g:
                g_all.append(ch)

    glb_g_path = OUT_MODELS / "fleur_garments_v2.glb"
    export_objects_to_glb(g_all, glb_g_path)
    log(f"Exported Sculpted Garments GLB -> {glb_g_path} ({glb_g_path.stat().st_size // 1024} KB)")
    log("ALL BLENDER ARCHVIZ V2 ASSETS COMPLETE!")


def export_garments_only():
    """Fast 1-second re-export of high-detail sculpted 3D garments GLB (correct Y-up vertical hang!)."""
    log("Building sculpted draped 3D garments GLB (Y-up vertical)...")
    clear_scene()
    M2 = {
        "walnut": make_pbr_mat("Mat_WalnutWood", base_hex="#684329", rough=0.40),
        "brass": make_pbr_mat("Mat_BrushedBrass", base_hex="#CFA860", rough=0.24, metal=0.92),
        "linen_cream": make_pbr_mat("Mat_LinenCream", base_hex="#F2EBE0", rough=0.88),
        "linen_oat": make_pbr_mat("Mat_LinenOat", base_hex="#E2D5C0", rough=0.88),
        "linen_sage": make_pbr_mat("Mat_LinenSage", base_hex="#A4B59E", rough=0.88),
        "linen_terracotta": make_pbr_mat("Mat_TerracottaLinen", base_hex="#C27457", rough=0.86),
        "linen_camel": make_pbr_mat("Mat_LinenCamel", base_hex="#CEB390", rough=0.84),
        "cable_knit": make_pbr_mat("Mat_CableKnit", base_hex="#EAE1D2", rough=0.92),
    }
    garment_defs = [
        ("Garment_TerracottaFloral", "terracotta_floral", M2["linen_terracotta"]),
        ("Garment_LinenMidi", "linen_midi", M2["linen_cream"]),
        ("Garment_CableCardigan", "cable_cardigan", M2["cable_knit"]),
        ("Garment_PleatedDress", "pleated_dress", M2["linen_oat"]),
        ("Garment_CamelTrench", "trench", M2["linen_camel"]),
        ("Garment_SageVest", "sage_vest", M2["linen_sage"]),
    ]
    g_all = []
    for idx, (gname, style, gmat) in enumerate(garment_defs):
        root_g = build_sculpted_garment(gname, style, gmat, M2, loc=(0, 0, 0))
        g_all.append(root_g)
        for ch in list(bpy.data.objects):
            if ch.parent == root_g:
                g_all.append(ch)
    bpy.context.view_layer.update()
    glb_g_path = OUT_MODELS / "fleur_garments_v2.glb"
    export_objects_to_glb(g_all, glb_g_path)
    log(f"Exported Sculpted Garments GLB -> {glb_g_path} ({glb_g_path.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    import sys
    if "--garments-only" in sys.argv:
        export_garments_only()
    else:
        main()
