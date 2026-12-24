"""
Blender 4.2 LTS high-craft stylized boutique character builder for 《人靠衣装》.
v2 Polish:
- Smooth organic limbs with rounded joint overlaps & control rings (ZERO puppet-pinched elbow/knee/wrist seams!)
- Natural relaxed arm hang, sloped shoulders, tailored blazer hem & flush lapels, clean belt clearance, athletic/feminine/child proportions.
- Compact ~140-190 KB GLB per archetype (4 total < 700 KB) for instant WebGL / TapTap H5 / Cloudflare Workers loading.
"""
import json
import math
import struct
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

ROOT = Path(__file__).resolve().parents[1]
ASSETS_DIR = Path(__file__).resolve().parent
TEX_DIR = ASSETS_DIR / 'textures'
BLEND_OUT = ASSETS_DIR / 'out'
GLB_OUT = ROOT / 'public' / 'models'
PREVIEW_OUT = ROOT / '.local' / 'blender_characters_lineup.png'

BLEND_OUT.mkdir(parents=True, exist_ok=True)
GLB_OUT.mkdir(parents=True, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(h, a=1.0):
    h = h.lstrip('#')
    r = srgb_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, a)


def make_mat(name, color_hex, roughness=0.60, metallic=0.0, image_path=None, multiply_tint=False, spec=0.38):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    if 'Specular IOR Level' in bsdf.inputs:
        bsdf.inputs['Specular IOR Level'].default_value = spec
    if image_path:
        tex_node = nt.nodes.new('ShaderNodeTexImage')
        img = bpy.data.images.load(str(image_path), check_existing=True)
        img.pack()
        tex_node.image = img
        tex_node.extension = 'REPEAT'
        if multiply_tint:
            mix = nt.nodes.new('ShaderNodeMix')
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs[0].default_value = 1.0
            rgba_ins = [inp for inp in mix.inputs if inp.type == 'RGBA']
            rgba_outs = [out for out in mix.outputs if out.type == 'RGBA']
            nt.links.new(tex_node.outputs['Color'], rgba_ins[0])
            rgba_ins[1].default_value = hex_rgba(color_hex)
            nt.links.new(rgba_outs[0], bsdf.inputs['Base Color'])
        else:
            nt.links.new(tex_node.outputs['Color'], bsdf.inputs['Base Color'])
    else:
        bsdf.inputs['Base Color'].default_value = hex_rgba(color_hex)
    return mat


def make_empty(name, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_size = 0.08
    obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation, 'XYZ')
    bpy.context.collection.objects.link(obj)
    if parent:
        obj.parent = parent
    return obj


def shade_smooth_obj(obj):
    if obj.type != 'MESH':
        return
    for p in obj.data.polygons:
        p.use_smooth = True


def add_subsurf(obj, levels=1):
    mod = obj.modifiers.new(name='Subsurf', type='SUBSURF')
    mod.levels = levels
    mod.render_levels = levels
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    shade_smooth_obj(obj)


def create_sphere(name, rx, ry, rz, mat, parent, location=(0, 0, 0), u_seg=16, v_seg=12):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u_seg, v_segments=v_seg, radius=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * rx, v.co.y * ry, v.co.z * rz))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    shade_smooth_obj(obj)
    return obj


def create_loft_mesh(name, rings, segments=18, cap_bottom=True, cap_top=True, mat=None, parent=None, location=(0, 0, 0), subsurf=1, pleat_amp=0.0, pleat_freq=14):
    """Organic multi-ring lofted mesh with smooth normals (Z-up, -Y forward)."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    ring_verts = []
    for r_idx, ring in enumerate(rings):
        z, rx, ry = ring[0], ring[1], ring[2]
        yo = ring[3] if len(ring) > 3 else 0.0
        xo = ring[4] if len(ring) > 4 else 0.0
        verts = []
        for s in range(segments):
            ang = 2.0 * math.pi * s / segments
            pleat = 1.0 + (pleat_amp * (1.0 - r_idx / max(1, len(rings) - 1)) * math.cos(pleat_freq * ang)) if pleat_amp else 1.0
            vx = xo + math.cos(ang) * rx * pleat
            vy = yo + math.sin(ang) * ry * pleat
            verts.append(bm.verts.new((vx, vy, z)))
        ring_verts.append(verts)

    uv_layer = bm.loops.layers.uv.new('UVMap')
    num_r = max(1, len(ring_verts) - 1)
    for r in range(len(ring_verts) - 1):
        a, b = ring_verts[r], ring_verts[r + 1]
        v0, v1 = r / num_r, (r + 1) / num_r
        for s in range(segments):
            sn = (s + 1) % segments
            u0, u1 = s / segments, (s + 1) / segments
            f = bm.faces.new((a[s], a[sn], b[sn], b[s]))
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    if cap_bottom:
        center = bm.verts.new((rings[0][4] if len(rings[0]) > 4 else 0.0,
                               rings[0][3] if len(rings[0]) > 3 else 0.0,
                               rings[0][0]))
        a = ring_verts[0]
        for s in range(segments):
            sn = (s + 1) % segments
            f = bm.faces.new((a[sn], a[s], center))
            for lp in f.loops:
                lp[uv_layer].uv = (0.5, 0.02)

    if cap_top:
        center = bm.verts.new((rings[-1][4] if len(rings[-1]) > 4 else 0.0,
                               rings[-1][3] if len(rings[-1]) > 3 else 0.0,
                               rings[-1][0]))
        b = ring_verts[-1]
        for s in range(segments):
            sn = (s + 1) % segments
            f = bm.faces.new((b[s], b[sn], center))
            for lp in f.loops:
                lp[uv_layer].uv = (0.5, 0.98)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    if subsurf > 0:
        add_subsurf(obj, subsurf)
    else:
        shade_smooth_obj(obj)
    return obj


def create_sculpted_head(name, head_scale, face_mat, skin_mat, parent, is_man=False, is_kid=False):
    """Refined stylized almond head with smooth jawline, subtle nose bridge, and crisp front-projected UVs."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=26, v_segments=20, radius=1.0)

    rx = (0.104 if is_man else (0.100 if is_kid else 0.095)) * head_scale
    ry = (0.112 if is_man else (0.104 if is_kid else 0.106)) * head_scale
    rz = (0.124 if is_man else (0.109 if is_kid else 0.117)) * head_scale

    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        if z < 0.0:
            t = min(1.0, -z)
            if is_kid:
                jaw_x = 1.0 - 0.16 * (t ** 1.6)
                jaw_y = 1.0 - 0.16 * (t ** 1.5)
            elif is_man:
                jaw_x = 1.0 - 0.25 * (t ** 1.7)
                jaw_y = 1.0 - 0.18 * (t ** 1.6)
            else:
                jaw_x = 1.0 - 0.34 * (t ** 1.55)
                jaw_y = 1.0 - 0.22 * (t ** 1.5)
            x *= jaw_x
            y *= jaw_y
            if y < 0 and z < -0.55:
                y -= 0.05 * (1.0 - abs(x)) * (-z - 0.55)
        elif y > 0:
            y *= 1.05

        if y < -0.55 and abs(x) < 0.22 and -0.32 < z < 0.14:
            nx = max(0.0, 1.0 - (x / 0.19) ** 2)
            nz = max(0.0, 1.0 - ((z + 0.11) / 0.22) ** 2)
            nose_bump = (0.088 if is_man else (0.055 if is_kid else 0.072)) * (nx ** 1.8) * (nz ** 1.5)
            y -= nose_bump

        v.co = Vector((x * rx, y * ry, z * rz))

    uv_layer = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            nx, ny, nz = co.x / rx, co.y / ry, co.z / rz
            if ny < -0.22:
                # Map front face into Top-Left Quadrant [0,0.5]x[0.5,1.0] of 2x2 expression atlas
                u_local = max(0.04, min(0.96, 0.5 + nx * 0.315))
                v_local = max(0.04, min(0.96, 0.50 + nz * 0.325))
                u = u_local * 0.5
                v_coord = 0.5 + v_local * 0.5
            else:
                # Pure skin corner that stays pure skin under all 4 quadrant UV offsets
                u, v_coord = 0.02, 0.98
            loop[uv_layer].uv = (u, v_coord)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(face_mat)
    obj.parent = parent
    shade_smooth_obj(obj)

    for side, tag in ((-1, 'L'), (1, 'R')):
        ear = create_sphere(f'Ear_{tag}', 0.011 * head_scale, 0.018 * head_scale, 0.022 * head_scale,
                            skin_mat, parent, (side * rx * 0.95, 0.008 * head_scale, -0.008 * head_scale), 10, 8)
        ear.rotation_euler = Euler((0.0, side * 0.14, side * 0.22), 'XYZ')

    for side, tag in ((-1, 'L'), (1, 'R')):
        lid = create_sphere(f'Lid_{tag}', 0.024 * head_scale, 0.006 * head_scale, 0.014 * head_scale,
                            skin_mat, parent, (side * rx * 0.39, -ry * 0.94, rz * 0.01), 10, 8)
        lid.rotation_euler = Euler((0.0, 0.0, -side * 0.25), 'XYZ')

    return obj, (rx, ry, rz)


def create_hair_strand(name, pts, radii, mat, parent, resolution=3):
    """Silky tapered 3D NURBS hair lock converted cleanly to smooth mesh."""
    curve_data = bpy.data.curves.new(name=name + '_c', type='CURVE')
    curve_data.dimensions = '3D'
    curve_data.resolution_u = resolution
    curve_data.bevel_depth = 1.0
    curve_data.bevel_resolution = 1
    curve_data.use_fill_caps = True

    spline = curve_data.splines.new('NURBS')
    spline.points.add(len(pts) - 1)
    for i, (pt, rad) in enumerate(zip(pts, radii)):
        spline.points[i].co = (pt[0], pt[1], pt[2], 1.0)
        spline.points[i].radius = rad
    spline.use_endpoint_u = True
    spline.order_u = min(4, len(pts))

    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    obj.parent = parent

    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj.select_set(False)
    # Assign clean vertical hair UVs so hair_sheen.png renders silky strands & angel-ring sheen
    me = obj.data
    if me.vertices:
        zs = [v.co.z for v in me.vertices]
        zmin, zmax = min(zs), max(zs)
        zspan = max(1e-4, zmax - zmin)
        uv_lay = me.uv_layers.new(name='UVMap') if not me.uv_layers else me.uv_layers.active
        for poly in me.polygons:
            for li in poly.loop_indices:
                vco = me.vertices[me.loops[li].vertex_index].co
                u = (math.atan2(vco.x, vco.y) / (2.0 * math.pi)) % 1.0
                v = max(0.02, min(0.98, (vco.z - zmin) / zspan))
                uv_lay.data[li].uv = (u, v)
    shade_smooth_obj(obj)
    return obj


def build_hair(style, head_empty, hdim, hair_mat, accent_mat):
    rx, ry, rz = hdim
    hair_grp = make_empty('Hair', (0, 0, 0), parent=head_empty)

    # Clean sculpted hair skull cap — stays strictly above jawline so zero dark poke-through under chin!
    cap_mesh = bpy.data.meshes.new('HairCap')
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=22, v_segments=16, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        # Keep lower-front completely inside the head; keep nape cleanly above neck
        if z < -0.35:
            z = -0.35 + (z + 0.35) * 0.25
        if y < -0.05 and z < 0.38:
            t = max(0.0, min(1.0, (0.38 - z) / 0.85))
            y = y * (1.0 - 0.90 * t)
            x = x * (1.0 - 0.35 * t)
        vol = 1.09 if style in ('woman', 'girl') else 1.07
        v.co = Vector((x * rx * vol, y * ry * vol + 0.010, z * rz * vol + 0.012))
    cap_uv = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        for lp in f.loops:
            co = lp.vert.co
            u = (math.atan2(co.x, co.y) / (2.0 * math.pi)) % 1.0
            v = max(0.02, min(0.98, (co.z / max(1e-4, rz * 1.15) + 0.65) / 1.65))
            lp[cap_uv].uv = (u, v)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(cap_mesh)
    bm.free()
    cap_obj = bpy.data.objects.new('HairCap', cap_mesh)
    bpy.context.collection.objects.link(cap_obj)
    cap_obj.data.materials.append(hair_mat)
    cap_obj.parent = hair_grp
    shade_smooth_obj(cap_obj)

    if style == 'woman':
        for i in range(-4, 5):
            u = i / 4.0
            sx = u * rx * 0.74
            create_hair_strand(
                f'Bang_{i}',
                [(sx * 0.45, -ry * 0.20, rz * 1.06),
                 (sx * 0.92, -ry * 0.92, rz * 0.72),
                 (sx * 1.05 + 0.014, -ry * 1.04, rz * 0.32 - abs(u) * 0.022)],
                [0.011, 0.020, 0.005], hair_mat, hair_grp
            )
        for side in (-1, 1):
            create_hair_strand(
                f'SideLock_{side}',
                [(side * rx * 0.74, -ry * 0.22, rz * 0.94),
                 (side * rx * 1.12, -ry * 0.54, rz * 0.22),
                 (side * rx * 1.15, -ry * 0.38, -rz * 0.65),
                 (side * rx * 1.02, -ry * 0.20, -rz * 1.25)],
                [0.015, 0.025, 0.022, 0.007], hair_mat, hair_grp
            )
        for i in range(-4, 5):
            a = i * 0.26
            bx = math.sin(a) * rx * 1.14
            by = math.cos(a) * ry * 1.08
            wave = 0.015 * (1 if i % 2 == 0 else -1)
            create_hair_strand(
                f'BackWave_{i}',
                [(bx * 0.55, by * 0.45, rz * 0.98),
                 (bx * 1.02, by * 1.06, rz * 0.16),
                 (bx * 1.08 + wave, by * 1.16, -rz * 0.72),
                 (bx * 1.12 - wave, by * 1.04, -rz * 1.56)],
                [0.017, 0.031, 0.029, 0.009], hair_mat, hair_grp
            )
        clip = create_sphere('HairClip', 0.018, 0.006, 0.007, accent_mat, hair_grp, (rx * 0.86, -ry * 0.70, rz * 0.48), 10, 8)
        clip.rotation_euler = Euler((0.2, -0.3, 0.65), 'XYZ')

    elif style == 'man':
        for i in range(-3, 5):
            u = i / 4.0
            sx = u * rx * 0.76
            create_hair_strand(
                f'ManTop_{i}',
                [(sx * 0.5, ry * 0.25, rz * 1.05),
                 (sx * 0.90 + 0.010, -ry * 0.48, rz * 1.06 - abs(u) * 0.014),
                 (sx * 1.02 + 0.020, -ry * 0.96, rz * 0.48 - abs(u) * 0.020)],
                [0.014, 0.023, 0.008], hair_mat, hair_grp
            )
        for side in (-1, 1):
            create_hair_strand(
                f'ManSide_{side}',
                [(side * rx * 0.85, 0.0, rz * 0.78),
                 (side * rx * 1.06, -ry * 0.20, rz * 0.24),
                 (side * rx * 1.02, -ry * 0.12, -rz * 0.16)],
                [0.015, 0.021, 0.008], hair_mat, hair_grp
            )
        for i in range(-3, 4):
            a = i * 0.30
            bx = math.sin(a) * rx * 1.05
            by = math.cos(a) * ry * 1.06
            create_hair_strand(
                f'ManBack_{i}',
                [(bx * 0.6, by * 0.55, rz * 0.88),
                 (bx * 1.02, by * 1.04, rz * 0.10),
                 (bx * 0.88, by * 0.94, -rz * 0.48)],
                [0.015, 0.025, 0.009], hair_mat, hair_grp
            )

    elif style == 'boy':
        for i in range(-4, 5):
            u = i / 4.0
            sx = u * rx * 0.76
            create_hair_strand(
                f'BoyBang_{i}',
                [(sx * 0.4, -ry * 0.15, rz * 1.06),
                 (sx * 0.92, -ry * 0.88, rz * 0.74),
                 (sx * 1.02, -ry * 1.05, rz * 0.34 + (0.012 if i % 2 else -0.006))],
                [0.012, 0.021, 0.006], hair_mat, hair_grp
            )
        create_hair_strand(
            'BoyTuft',
            [(0.0, 0.0, rz * 1.04), (0.018, -0.02, rz * 1.24), (0.042, -0.045, rz * 1.18)],
            [0.013, 0.017, 0.005], hair_mat, hair_grp
        )
        for i in range(-3, 4):
            a = i * 0.32
            bx = math.sin(a) * rx * 1.06
            by = math.cos(a) * ry * 1.05
            create_hair_strand(
                f'BoyBack_{i}',
                [(bx * 0.6, by * 0.55, rz * 0.92),
                 (bx * 1.04, by * 1.06, rz * 0.12),
                 (bx * 0.92, by * 0.96, -rz * 0.38)],
                [0.015, 0.024, 0.009], hair_mat, hair_grp
            )

    else:  # girl
        for i in range(-4, 5):
            u = i / 4.0
            sx = u * rx * 0.74
            create_hair_strand(
                f'GirlBang_{i}',
                [(sx * 0.4, -ry * 0.18, rz * 1.06),
                 (sx * 0.90, -ry * 0.90, rz * 0.74),
                 (sx * 0.98, -ry * 1.05, rz * 0.34)],
                [0.011, 0.019, 0.006], hair_mat, hair_grp
            )
        for side in (-1, 1):
            for k in range(3):
                off = (k - 1) * 0.017
                create_hair_strand(
                    f'Pigtail_{side}_{k}',
                    [(side * rx * 0.92, ry * 0.18, rz * 0.56),
                     (side * rx * 1.38 + off, ry * 0.26, rz * 0.38),
                     (side * rx * 1.54 + off, ry * 0.34, -rz * 0.22),
                     (side * rx * 1.44 + off * 1.2, ry * 0.30, -rz * 0.82)],
                    [0.015, 0.030, 0.027, 0.009], hair_mat, hair_grp
                )
            for bside in (-1, 1):
                bow = create_sphere(f'Bow_{side}_{bside}', 0.020, 0.012, 0.012, accent_mat, hair_grp,
                                    (side * rx * 1.06, ry * 0.15 + bside * 0.018, rz * 0.58), 10, 8)
                bow.rotation_euler = Euler((0.0, side * 0.35, bside * 0.35), 'XYZ')


def build_arm(side, tag, parent, top_mat, skin_mat, accent_mat, arm_pos, upper_len, fore_len, sleeve_ratio=0.44, radius_scale=1.0, long_sleeve=False):
    # Natural relaxed outward hang (~5 degrees) so arms never look like stiff vertical poles!
    arm_empty = make_empty(f'Arm_{tag}', arm_pos, rotation=(0.0, -side * 0.09, 0.0), parent=parent)
    r = 0.041 * radius_scale

    # Rounded shoulder cap tucked cleanly inside torso shoulder slope & flush with sleeve
    create_sphere(f'Shoulder_{tag}', r * 1.13, r * 1.12, r * 1.10, top_mat, arm_empty, (-side * r * 0.12, 0.0, -0.008 * radius_scale), 14, 10)

    # Sleeve with control rings near cuff (zero sausage pinch!)
    s_len = upper_len * (1.00 if long_sleeve else sleeve_ratio)
    create_loft_mesh(
        f'Sleeve_{tag}',
        [(-s_len, r * (1.01 if long_sleeve else 1.06), r * (1.01 if long_sleeve else 1.06)),
         (-s_len + 0.015 * radius_scale, r * (1.04 if long_sleeve else 1.12), r * (1.04 if long_sleeve else 1.12)),
         (-s_len * 0.50, r * 1.12, r * 1.11),
         (-0.008 * radius_scale, r * 1.13, r * 1.12)],
        segments=14, cap_bottom=not long_sleeve, cap_top=True, mat=top_mat, parent=arm_empty, subsurf=0
    )

    if not long_sleeve:
        # Smooth continuous upper arm extending cleanly INTO the elbow joint sphere
        create_loft_mesh(
            f'UpperArm_{tag}',
            [(-upper_len - 0.012 * radius_scale, r * 0.78, r * 0.78),
             (-upper_len * 0.55, r * 0.84, r * 0.84),
             (-s_len + 0.025 * radius_scale, r * 0.88, r * 0.88)],
            segments=14, cap_bottom=True, cap_top=True, mat=skin_mat, parent=arm_empty, subsurf=0
        )

    elbow_empty = make_empty(f'Elbow_{tag}', (side * 0.004 * radius_scale, -0.004 * radius_scale, -upper_len), parent=arm_empty)
    fore_mat = top_mat if long_sleeve else skin_mat

    # Seamless rounded elbow joint sphere (eliminates ALL elbow gap/pinch!)
    create_sphere(f'ElbowJoint_{tag}', r * (1.02 if long_sleeve else 0.79), r * (1.02 if long_sleeve else 0.79), r * (1.02 if long_sleeve else 0.79), fore_mat, elbow_empty, (0, 0, 0), 12, 10)

    # Smooth tapered forearm extending cleanly into wrist
    fore_end = -fore_len * (0.86 if long_sleeve else 1.02)
    create_loft_mesh(
        f'Forearm_{tag}',
        [(fore_end, r * (0.84 if long_sleeve else 0.62), r * (0.84 if long_sleeve else 0.62)),
         (-fore_len * 0.52, r * (0.93 if long_sleeve else 0.72), r * (0.93 if long_sleeve else 0.72)),
         (0.002 * radius_scale, r * (0.98 if long_sleeve else 0.77), r * (0.98 if long_sleeve else 0.77))],
        segments=14, cap_bottom=True, cap_top=True, mat=fore_mat, parent=elbow_empty, subsurf=0
    )
    if long_sleeve:
        create_loft_mesh(
            f'Cuff_{tag}',
            [(-fore_len * 0.96, r * 0.78, r * 0.78), (-fore_len * 0.82, r * 0.86, r * 0.86)],
            segments=14, mat=accent_mat, parent=elbow_empty, subsurf=0
        )

    # Smooth wrist bridge + stylized soft hand (zero wrist gap!)
    hz = -fore_len
    create_sphere(f'Wrist_{tag}', r * 0.58, r * 0.62, r * 0.62, skin_mat, elbow_empty, (0, 0, hz + 0.006 * radius_scale), 10, 8)
    create_loft_mesh(
        f'Hand_{tag}',
        [(hz - 0.078 * radius_scale, r * 0.34, r * 0.54, -0.004 * radius_scale),
         (hz - 0.044 * radius_scale, r * 0.52, r * 0.76, -0.002 * radius_scale),
         (hz - 0.010 * radius_scale, r * 0.56, r * 0.72, 0.0),
         (hz + 0.012 * radius_scale, r * 0.54, r * 0.60, 0.0)],
        segments=12, mat=skin_mat, parent=elbow_empty, subsurf=0
    )
    thumb = create_sphere(f'Thumb_{tag}', r * 0.24, r * 0.28, r * 0.44, skin_mat, elbow_empty,
                          (-side * 0.020 * radius_scale, -0.022 * radius_scale, hz - 0.024 * radius_scale), 8, 8)
    thumb.rotation_euler = Euler((0.42, side * 0.32, 0.0), 'XYZ')
    return arm_empty, elbow_empty


def build_leg(side, tag, parent, thigh_mat, calf_mat, shoe_mat, sock_mat, hip_pos, thigh_len, calf_len, radius_scale=1.0, show_sock=False):
    leg_empty = make_empty(f'Leg_{tag}', hip_pos, parent=parent)
    r = 0.064 * radius_scale

    # Smooth continuous thigh (no Subsurf cap pinch!)
    create_loft_mesh(
        f'Thigh_{tag}',
        [(-thigh_len - 0.016 * radius_scale, r * 0.78, r * 0.80),
         (-thigh_len * 0.52, r * 0.92, r * 0.95),
         (-thigh_len * 0.12, r * 1.04, r * 1.06),
         (0.04 * radius_scale, r * 0.98, r * 1.00)],
        segments=16, mat=thigh_mat, parent=leg_empty, subsurf=0
    )

    knee_empty = make_empty(f'Knee_{tag}', (0.0, 0.0, -thigh_len), parent=leg_empty)

    # Seamless rounded knee joint sphere (eliminates knee puppet pinch!)
    create_sphere(f'KneeJoint_{tag}', r * 0.78, r * 0.80, r * 0.78, calf_mat, knee_empty, (0, 0, 0), 12, 10)

    ankle_z = -calf_len + 0.058 * radius_scale
    create_loft_mesh(
        f'Calf_{tag}',
        [(ankle_z, r * 0.56, r * 0.60),
         (-calf_len * 0.62, r * 0.72, r * 0.77, 0.007 * radius_scale),
         (-calf_len * 0.24, r * 0.78, r * 0.82, 0.004 * radius_scale),
         (0.015 * radius_scale, r * 0.77, r * 0.79)],
        segments=16, mat=calf_mat, parent=knee_empty, subsurf=0
    )

    if show_sock and sock_mat:
        create_loft_mesh(
            f'Sock_{tag}',
            [(ankle_z - 0.006, r * 0.60, r * 0.64),
             (-calf_len * 0.54, r * 0.75, r * 0.80, 0.007 * radius_scale)],
            segments=16, mat=sock_mat, parent=knee_empty, subsurf=0
        )

    # Sleek boutique shoe grounded cleanly at z = -calf_len
    sz = -calf_len
    create_loft_mesh(
        f'Shoe_{tag}',
        [(sz + 0.003, r * 0.78, r * 1.46, -0.036 * radius_scale),
         (sz + 0.024 * radius_scale, r * 0.84, r * 1.54, -0.038 * radius_scale),
         (sz + 0.052 * radius_scale, r * 0.74, r * 1.22, -0.020 * radius_scale),
         (sz + 0.076 * radius_scale, r * 0.64, r * 0.76, 0.0)],
        segments=14, mat=shoe_mat, parent=knee_empty, subsurf=0
    )
    return leg_empty, knee_empty


def build_character(style):
    clear_scene()
    is_man = style == 'man'
    is_kid = style in ('boy', 'girl')

    skin_hex = {'woman': '#e6bfa3', 'man': '#dbb296', 'boy': '#e8c2a6', 'girl': '#eac5aa'}[style]
    hair_hex = {'woman': '#462c1f', 'man': '#261d19', 'boy': '#30241e', 'girl': '#4b3022'}[style]
    # Parisian sunlit linen / oatmeal / charcoal / terracotta boutique wardrobe
    top_hex = {'woman': '#efe5d4', 'man': '#464d47', 'boy': '#8ca092', 'girl': '#e5d4c0'}[style]
    bot_hex = {'woman': '#5c4d42', 'man': '#2c3135', 'boy': '#4c5761', 'girl': '#8b6f5c'}[style]
    acc_hex = {'woman': '#c9a05c', 'man': '#7c533c', 'boy': '#c9a05c', 'girl': '#b88573'}[style]
    shoe_hex = {'woman': '#4a3529', 'man': '#2b221e', 'boy': '#ebe5da', 'girl': '#543b30'}[style]

    mat_skin = make_mat('Mat_Skin', skin_hex, roughness=0.52, spec=0.34)
    mat_face = make_mat('Mat_Face', skin_hex, roughness=0.50, image_path=TEX_DIR / f'face_{style}.png', multiply_tint=False, spec=0.32)
    mat_hair = make_mat('Mat_Hair', hair_hex, roughness=0.42, image_path=TEX_DIR / 'hair_sheen.png', multiply_tint=True, spec=0.52)
    mat_top = make_mat('Mat_Top', top_hex, roughness=0.82, image_path=TEX_DIR / 'fabric_weave.png', multiply_tint=True, spec=0.22)
    mat_bottom = make_mat('Mat_Bottom', bot_hex, roughness=0.84, image_path=TEX_DIR / 'fabric_weave.png', multiply_tint=True, spec=0.20)
    mat_accent = make_mat('Mat_Accent', acc_hex, roughness=0.28, metallic=0.65 if style == 'woman' else 0.12, spec=0.70)
    mat_white = make_mat('Mat_White', '#f4eee2', roughness=0.80, image_path=TEX_DIR / 'fabric_weave.png', multiply_tint=True, spec=0.24)
    mat_shoe = make_mat('Mat_Shoe', shoe_hex, roughness=0.36, spec=0.48)

    root = make_empty('Root', (0, 0, 0))
    torso = make_empty('Torso', (0, 0, 0), parent=root)

    # Refined 6.5-head natural adult proportions (eliminates cartoon bobble-heads!)
    if style == 'woman':
        hip_z, thigh_l, calf_l = 0.90, 0.45, 0.45
        arm_z, upper_l, fore_l, arm_x = 1.32, 0.275, 0.245, 0.154
        neck_z, head_z, head_s, rad_s = 1.40, 1.565, 0.86, 0.78
    elif style == 'man':
        hip_z, thigh_l, calf_l = 0.95, 0.475, 0.475
        arm_z, upper_l, fore_l, arm_x = 1.41, 0.295, 0.265, 0.196
        neck_z, head_z, head_s, rad_s = 1.495, 1.665, 0.87, 0.94
    elif style == 'boy':
        hip_z, thigh_l, calf_l = 0.60, 0.30, 0.30
        arm_z, upper_l, fore_l, arm_x = 0.91, 0.195, 0.175, 0.124
        neck_z, head_z, head_s, rad_s = 0.98, 1.125, 0.88, 0.66
    else:  # girl
        hip_z, thigh_l, calf_l = 0.58, 0.29, 0.29
        arm_z, upper_l, fore_l, arm_x = 0.88, 0.19, 0.17, 0.118
        neck_z, head_z, head_s, rad_s = 0.95, 1.09, 0.87, 0.64

    # 1. Refined Fashion Torso & Tailored Outfits
    if style == 'woman':
        body_rings = [
            (0.88, 0.152, 0.110, 0.004),
            (0.96, 0.140, 0.102, 0.002),
            (1.05, 0.120, 0.090, 0.000),
            (1.16, 0.150, 0.118, -0.012),
            (1.26, 0.162, 0.110, -0.005),
            (1.33, 0.168, 0.096, 0.000),
            (1.38, 0.126, 0.082, 0.002),
            (1.40, 0.062, 0.058, 0.002),
        ]
        create_loft_mesh('Body', body_rings, segments=20, mat=mat_top, parent=torso, subsurf=0)
        skirt_rings = [
            (0.48, 0.252, 0.214, 0.004),
            (0.65, 0.216, 0.178, 0.004),
            (0.82, 0.180, 0.140, 0.003),
            (0.96, 0.148, 0.110, 0.002),
            (1.03, 0.126, 0.096, 0.000),
        ]
        create_loft_mesh('Skirt', skirt_rings, segments=28, cap_bottom=False, mat=mat_bottom, parent=torso, subsurf=0, pleat_amp=0.036, pleat_freq=14)
        # Clean belt with generous radial clearance (ZERO z-fighting!)
        create_loft_mesh('Belt', [(0.99, 0.138, 0.106), (1.032, 0.134, 0.103)], segments=20, mat=mat_shoe, parent=torso, subsurf=0)
        create_sphere('Buckle', 0.022, 0.010, 0.016, mat_accent, torso, (0, -0.106, 1.011), 10, 8)
        # Chic crisp ivory blouse collar sitting cleanly around neck (zero body intersection)
        create_loft_mesh('BlouseCollar', [(1.362, 0.130, 0.106, -0.004), (1.398, 0.072, 0.066, 0.002)], segments=18, mat=mat_white, parent=torso, subsurf=0)

    elif style == 'man':
        # Athletic V-tapered blazer with tailored lower hem overhanging hips cleanly!
        body_rings = [
            (0.83, 0.182, 0.132, 0.004),  # tailored blazer hem below belt
            (0.95, 0.172, 0.124, 0.002),
            (1.06, 0.166, 0.120, 0.000),  # crisp tailored waist
            (1.24, 0.198, 0.130, -0.004),
            (1.38, 0.216, 0.126, 0.000),  # broad clean shoulders
            (1.46, 0.168, 0.104, 0.002),
            (1.49, 0.072, 0.068, 0.002),
        ]
        create_loft_mesh('Body', body_rings, segments=20, mat=mat_top, parent=torso, subsurf=0)
        # Flush white shirt V-front & slim silk tie (clean, tailored, zero chunky tubes!)
        create_loft_mesh('ShirtV', [(1.22, 0.026, 0.012), (1.38, 0.062, 0.018), (1.46, 0.068, 0.018)], segments=12, mat=mat_white, parent=torso, location=(0, -0.114, 0), subsurf=0)
        create_loft_mesh('Tie', [(1.14, 0.019, 0.007), (1.30, 0.015, 0.007), (1.43, 0.022, 0.010)], segments=10, mat=mat_accent, parent=torso, location=(0, -0.129, 0), subsurf=0)
        # Subtle gold blazer buttons
        for bz in (1.02, 1.12):
            create_sphere(f'Btn_{bz}', 0.010, 0.005, 0.010, mat_accent, torso, (0.024, -0.126, bz), 8, 6)

    elif style == 'boy':
        body_rings = [
            (0.57, 0.126, 0.098, 0.002),
            (0.66, 0.122, 0.094, 0.000),
            (0.78, 0.124, 0.096, -0.002),
            (0.89, 0.136, 0.094, 0.000),
            (0.95, 0.106, 0.080, 0.002),
            (0.98, 0.056, 0.054, 0.002),
        ]
        create_loft_mesh('Body', body_rings, segments=18, mat=mat_top, parent=torso, subsurf=0)
        create_loft_mesh('HoodCollar', [(0.935, 0.082, 0.080, 0.010), (0.985, 0.088, 0.084, 0.012)], segments=16, mat=mat_white, parent=torso, subsurf=0)
        create_loft_mesh('ChestStripe', [(0.74, 0.127, 0.099), (0.80, 0.128, 0.100)], segments=18, mat=mat_white, parent=torso, subsurf=0)
        create_loft_mesh('Backpack', [(0.64, 0.076, 0.042), (0.76, 0.090, 0.052), (0.86, 0.078, 0.044)], segments=14, mat=mat_accent, parent=torso, location=(0, 0.124, 0), subsurf=0)

    else:  # girl
        body_rings = [
            (0.58, 0.120, 0.092, 0.002),
            (0.67, 0.114, 0.088, 0.000),
            (0.77, 0.118, 0.090, -0.002),
            (0.87, 0.128, 0.088, 0.000),
            (0.92, 0.102, 0.076, 0.002),
            (0.95, 0.054, 0.052, 0.002),
        ]
        create_loft_mesh('Body', body_rings, segments=18, mat=mat_top, parent=torso, subsurf=0)
        skirt_rings = [
            (0.36, 0.198, 0.172, 0.004),
            (0.49, 0.166, 0.140, 0.003),
            (0.62, 0.132, 0.106, 0.002),
            (0.68, 0.120, 0.094, 0.000),
        ]
        create_loft_mesh('Skirt', skirt_rings, segments=26, cap_bottom=False, mat=mat_bottom, parent=torso, subsurf=0, pleat_amp=0.042, pleat_freq=14)
        create_loft_mesh('PeterCollar', [(0.892, 0.098, 0.088), (0.934, 0.068, 0.064)], segments=16, mat=mat_white, parent=torso, subsurf=0)
        create_loft_mesh('WaistSash', [(0.652, 0.138, 0.114), (0.692, 0.130, 0.104)], segments=20, mat=mat_accent, parent=torso, subsurf=0)
        create_loft_mesh('Backpack', [(0.63, 0.072, 0.040), (0.74, 0.084, 0.048), (0.84, 0.072, 0.042)], segments=14, mat=mat_accent, parent=torso, location=(0, 0.120, 0), subsurf=0)

    # 2. Smooth Neck
    neck_r = 0.042 if is_man else (0.034 if is_kid else 0.035)
    create_loft_mesh(
        'Neck',
        [(neck_z - 0.03, neck_r * 1.15, neck_r * 1.12),
         (neck_z + 0.04, neck_r * 0.96, neck_r * 0.96),
         (head_z - 0.05, neck_r * 0.92, neck_r * 0.92)],
        segments=14, mat=mat_skin, parent=torso, subsurf=0
    )

    # 3. Sculpted Almond Head + Painted Stylized Face + Flowing Curve Hair
    head_empty = make_empty('Head', (0, -0.006, head_z), parent=torso)
    _, hdim = create_sculpted_head('HeadMesh', head_s, mat_face, mat_skin, head_empty, is_man=is_man, is_kid=is_kid)
    build_hair(style, head_empty, hdim, mat_hair, mat_accent)

    # 4. Seamless Sculpted Arms & Hands
    for side, tag in ((-1, 'L'), (1, 'R')):
        build_arm(
            side, tag, torso, mat_top, mat_skin, mat_white,
            arm_pos=(side * arm_x, 0.0, arm_z),
            upper_len=upper_l, fore_len=fore_l,
            sleeve_ratio=0.48 if style == 'woman' else 0.42,
            radius_scale=rad_s,
            long_sleeve=is_man
        )

    # 5. Seamless Sculpted Legs & Shoes
    leg_x = 0.088 if is_man else (0.062 if is_kid else 0.072)
    thigh_mat = mat_skin if style in ('woman', 'girl') else mat_bottom
    calf_mat = mat_bottom if is_man else mat_skin
    for side, tag in ((-1, 'L'), (1, 'R')):
        build_leg(
            side, tag, root, thigh_mat, calf_mat, mat_shoe, mat_white,
            hip_pos=(side * leg_x, 0.0, hip_z),
            thigh_len=thigh_l, calf_len=calf_l,
            radius_scale=rad_s,
            show_sock=is_kid
        )

    blend_path = BLEND_OUT / f'char_{style}.blend'
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))

    glb_path = GLB_OUT / f'char_{style}.glb'
    export_scene_to_glb(glb_path, root)
    size_kb = glb_path.stat().st_size / 1024.0
    print(f'Built {glb_path.name}: {size_kb:.1f} KB (saved source {blend_path.name})')


def export_scene_to_glb(filepath, root_obj):
    """Spec-compliant glTF 2.0 binary (.glb) exporter reading Blender evaluated meshes, smooth normals, UVs, PBR materials & packed textures."""
    M_CONV = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
    M_CONV_INV = M_CONV.inverted()

    bin_chunks = bytearray()
    buffer_views, accessors, images, textures, materials, meshes, nodes = [], [], [], [], [], [], []
    mat_map = {}
    tex_map = {}

    def pad4(buf):
        rem = len(buf) % 4
        if rem:
            buf.extend(b'\x00' * (4 - rem))

    def add_view(data_bytes, target=None):
        pad4(bin_chunks)
        offset = len(bin_chunks)
        bin_chunks.extend(data_bytes)
        bv = {'buffer': 0, 'byteOffset': offset, 'byteLength': len(data_bytes)}
        if target is not None:
            bv['target'] = target
        idx = len(buffer_views)
        buffer_views.append(bv)
        return idx

    def add_accessor(data_bytes, comp_type, acc_type, count, target=None, mins=None, maxs=None):
        bv_idx = add_view(data_bytes, target)
        acc = {'bufferView': bv_idx, 'componentType': comp_type, 'count': count, 'type': acc_type}
        if mins is not None:
            acc['min'] = mins
        if maxs is not None:
            acc['max'] = maxs
        idx = len(accessors)
        accessors.append(acc)
        return idx

    def get_material_idx(bmat):
        if bmat is None:
            return None
        if bmat.name in mat_map:
            return mat_map[bmat.name]
        bsdf = bmat.node_tree.nodes.get('Principled BSDF') if bmat.use_nodes else None
        pbr = {'roughnessFactor': 0.65, 'metallicFactor': 0.0}
        if bsdf:
            pbr['roughnessFactor'] = float(bsdf.inputs['Roughness'].default_value)
            pbr['metallicFactor'] = float(bsdf.inputs['Metallic'].default_value)
            bc_in = bsdf.inputs['Base Color']
            if bc_in.is_linked:
                src = bc_in.links[0].from_node
                tex_node = None
                tint_col = [1.0, 1.0, 1.0, 1.0]
                if src.type == 'TEX_IMAGE' and src.image:
                    tex_node = src
                elif src.type == 'MIX':
                    for inp in src.inputs:
                        if inp.type != 'RGBA':
                            continue
                        if inp.is_linked and inp.links[0].from_node.type == 'TEX_IMAGE':
                            tex_node = inp.links[0].from_node
                        elif not inp.is_linked:
                            col = inp.default_value
                            tint_col = [float(col[0]), float(col[1]), float(col[2]), float(col[3])]
                if tex_node and tex_node.image:
                    img_path = Path(bpy.path.abspath(tex_node.image.filepath))
                    key = str(img_path)
                    tex_idx = tex_map.get(key)
                    if tex_idx is None:
                        png_bytes = img_path.read_bytes()
                        bv_idx = add_view(png_bytes)
                        img_idx = len(images)
                        images.append({'bufferView': bv_idx, 'mimeType': 'image/png'})
                        tex_idx = len(textures)
                        textures.append({'source': img_idx})
                        tex_map[key] = tex_idx
                    pbr['baseColorTexture'] = {'index': tex_idx}
                    pbr['baseColorFactor'] = tint_col
            else:
                col = bc_in.default_value
                pbr['baseColorFactor'] = [float(col[0]), float(col[1]), float(col[2]), float(col[3])]
        m_idx = len(materials)
        materials.append({'name': bmat.name, 'pbrMetallicRoughness': pbr, 'doubleSided': False})
        mat_map[bmat.name] = m_idx
        return m_idx

    depsgraph = bpy.context.evaluated_depsgraph_get()

    def export_mesh(obj):
        ev = obj.evaluated_get(depsgraph)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        uv_layer = me.uv_layers.active.data if me.uv_layers.active else None

        pos_list, nrm_list, uv_list, idx_list = [], [], [], []
        vert_cache = {}
        min_p = [1e9, 1e9, 1e9]
        max_p = [-1e9, -1e9, -1e9]

        for tri in me.loop_triangles:
            for li in tri.loops:
                vi = me.loops[li].vertex_index
                co = me.vertices[vi].co
                px, py, pz = float(co.x), float(co.z), float(-co.y)
                no = me.loops[li].normal if tri.use_smooth else tri.normal
                nx, ny, nz = float(no.x), float(no.z), float(-no.y)
                if uv_layer:
                    uv = uv_layer[li].uv
                    u, v = float(uv.x), float(1.0 - uv.y)
                else:
                    u, v = 0.0, 0.0
                key = (vi, round(nx, 3), round(ny, 3), round(nz, 3), round(u, 3), round(v, 3))
                out_i = vert_cache.get(key)
                if out_i is None:
                    out_i = len(pos_list) // 3
                    vert_cache[key] = out_i
                    pos_list.extend((px, py, pz))
                    nrm_list.extend((nx, ny, nz))
                    uv_list.extend((u, v))
                    min_p[0] = min(min_p[0], px); min_p[1] = min(min_p[1], py); min_p[2] = min(min_p[2], pz)
                    max_p[0] = max(max_p[0], px); max_p[1] = max(max_p[1], py); max_p[2] = max(max_p[2], pz)
                idx_list.append(out_i)

        ev.to_mesh_clear()
        vcount = len(pos_list) // 3
        if vcount == 0:
            return None

        pos_bytes = struct.pack(f'<{len(pos_list)}f', *pos_list)
        nrm_bytes = struct.pack(f'<{len(nrm_list)}f', *nrm_list)
        uv_bytes = struct.pack(f'<{len(uv_list)}f', *uv_list)
        if vcount < 65535:
            idx_bytes = struct.pack(f'<{len(idx_list)}H', *idx_list)
            idx_comp = 5123
        else:
            idx_bytes = struct.pack(f'<{len(idx_list)}I', *idx_list)
            idx_comp = 5125

        attrs = {
            'POSITION': add_accessor(pos_bytes, 5126, 'VEC3', vcount, 34962, min_p, max_p),
            'NORMAL': add_accessor(nrm_bytes, 5126, 'VEC3', vcount, 34962),
            'TEXCOORD_0': add_accessor(uv_bytes, 5126, 'VEC2', vcount, 34962),
        }
        prim = {'attributes': attrs, 'indices': add_accessor(idx_bytes, idx_comp, 'SCALAR', len(idx_list), 34963)}
        mat_idx = get_material_idx(obj.data.materials[0] if obj.data.materials else None)
        if mat_idx is not None:
            prim['material'] = mat_idx

        m_idx = len(meshes)
        meshes.append({'name': obj.name, 'primitives': [prim]})
        return m_idx

    def visit_node(obj):
        m_gltf = M_CONV @ obj.matrix_local @ M_CONV_INV
        t, r, s = m_gltf.decompose()
        node = {'name': obj.name}
        if t.length > 1e-6:
            node['translation'] = [round(t.x, 6), round(t.y, 6), round(t.z, 6)]
        if abs(r.w - 1.0) > 1e-6 or abs(r.x) > 1e-6 or abs(r.y) > 1e-6 or abs(r.z) > 1e-6:
            node['rotation'] = [round(r.x, 6), round(r.y, 6), round(r.z, 6), round(r.w, 6)]
        if (s - Vector((1, 1, 1))).length > 1e-5:
            node['scale'] = [round(s.x, 6), round(s.y, 6), round(s.z, 6)]

        if obj.type == 'MESH':
            mi = export_mesh(obj)
            if mi is not None:
                node['mesh'] = mi

        idx = len(nodes)
        nodes.append(node)
        child_indices = [visit_node(ch) for ch in obj.children]
        if child_indices:
            node['children'] = child_indices
        return idx

    root_idx = visit_node(root_obj)
    pad4(bin_chunks)

    gltf = {
        'asset': {'version': '2.0', 'generator': 'Renkaoyizhuang Blender 4.2 Character Builder'},
        'scene': 0,
        'scenes': [{'nodes': [root_idx]}],
        'nodes': nodes,
        'meshes': meshes,
        'materials': materials,
        'accessors': accessors,
        'bufferViews': buffer_views,
        'buffers': [{'byteLength': len(bin_chunks)}],
    }
    if images:
        gltf['images'] = images
    if textures:
        gltf['textures'] = textures

    json_bytes = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
    while len(json_bytes) % 4:
        json_bytes += b' '

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_chunks)
    with open(filepath, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total_len))
        f.write(struct.pack('<II', len(json_bytes), 0x4E4F534A))
        f.write(json_bytes)
        f.write(struct.pack('<II', len(bin_chunks), 0x004E4942))
        f.write(bin_chunks)


def render_studio_lineup():
    """Render AgX studio showcase of all 4 Blender characters (full-body + expression close-up) with 4 distinct expressions."""
    clear_scene()
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 640
    scene.render.film_transparent = False
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Punchy'
    except Exception:
        pass
    scene.view_settings.exposure = 0.42

    world = bpy.data.worlds.new('StudioWorld')
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = hex_rgba('#faf2e6')
    bg.inputs['Strength'].default_value = 1.05

    # Warm boutique cyclorama studio floor & subtle backdrop
    bpy.ops.mesh.primitive_plane_add(size=18, location=(0, 0, 0))
    fl = bpy.context.active_object
    fl.data.materials.append(make_mat('Floor', '#eee2d1', roughness=0.42, spec=0.45))

    for name, loc, energy, size, col in [
        ('KeyLight', (-2.4, -4.0, 3.4), 340.0, 2.4, '#fff8ed'),
        ('FillLight', (2.8, -3.4, 2.4), 175.0, 3.2, '#f0f5ff'),
        ('RimLight', (0.0, 2.6, 3.0), 230.0, 2.2, '#ffebd4'),
    ]:
        ld = bpy.data.lights.new(name=name, type='AREA')
        ld.energy = energy
        ld.size = size
        ld.color = hex_rgba(col)[:3]
        lo = bpy.data.objects.new(name, ld)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector((0, 0, 1.05)) - lo.location).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.collection.objects.link(lo)

    # Showcase 4 distinct expressions across the 4 characters:
    # woman = excited (starry eyes), man = happy (warm smile), boy = curious (raised brow), girl = annoyed (cute pout)
    expr_uv = {
        'woman': (0.5, 0.0),    # Top-Right: excited
        'man':   (0.0, 0.0),    # Top-Left: happy
        'boy':   (0.0, -0.5),   # Bottom-Left: curious
        'girl':  (0.5, -0.5),   # Bottom-Right: annoyed
    }
    positions = [('woman', -1.02), ('man', -0.32), ('boy', 0.36), ('girl', 0.96)]
    for style, xpos in positions:
        bp = str(BLEND_OUT / f'char_{style}.blend')
        with bpy.data.libraries.load(bp, link=False) as (data_from, data_to):
            data_to.objects = list(data_from.objects)
        du, dv = expr_uv[style]
        for obj in data_to.objects:
            if obj is None:
                continue
            bpy.context.collection.objects.link(obj)
            if obj.name.startswith('Lid_'):
                obj.hide_render = True
            if obj.name.startswith('HeadMesh') and obj.type == 'MESH' and obj.data.uv_layers.active and (du != 0.0 or dv != 0.0):
                for lp in obj.data.uv_layers.active.data:
                    lp.uv.x += du
                    lp.uv.y += dv
            if obj.parent is None:
                obj.location.x += xpos

    # 1. Full-body framed studio camera (head-to-toe for all 4 characters)
    cam_d = bpy.data.cameras.new('StudioCam')
    cam_d.lens = 46
    cam_o = bpy.data.objects.new('StudioCam', cam_d)
    cam_o.location = Vector((-0.02, -5.25, 1.02))
    cam_o.rotation_euler = (Vector((-0.02, 0.0, 0.96)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(cam_o)
    scene.camera = cam_o

    scene.render.filepath = str(PREVIEW_OUT)
    bpy.ops.render.render(write_still=True)
    print('Rendered studio lineup preview:', PREVIEW_OUT)

    # 2. Close-up portrait showcase highlighting rendered hair sheen & all 4 distinct expressions
    closeup_out = ROOT / '.local' / 'blender_expressions_closeup.png'
    cam_d.lens = 56
    cam_o.location = Vector((-0.02, -3.55, 1.38))
    cam_o.rotation_euler = (Vector((-0.02, 0.0, 1.32)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(closeup_out)
    bpy.ops.render.render(write_still=True)
    print('Rendered expression close-up preview:', closeup_out)


if __name__ == '__main__':
    for st in ('woman', 'man', 'boy', 'girl'):
        build_character(st)
    render_studio_lineup()
