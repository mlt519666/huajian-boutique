"""
Blender 4.2 LTS high-craft boutique architecture & luxury interior asset builder for 《人靠衣装》.
Builds 6 sculpted, PBR-textured glTF 2.0 (.glb) assets + editable .blend sources + AgX studio renders:
  1. prop_facade.glb        - Parisian emerald & marble boutique storefront, fluted pilasters, arched windows, scalloped awning & coach lanterns
  2. prop_counter.glb       - Rounded fluted-oak & veined Calacatta marble cashier counter with brushed brass trim & LED reveal
  3. prop_chandelier.glb    - Grand Parisian 2-tier S-scroll brass & frosted tulip-glass crystal chandelier
  4. prop_rack.glb          - Stadium marble plinth & continuous arched brushed-brass boutique garment rack
  5. prop_jewelry_case.glb  - Fluted emerald & brass luxury museum jewelry vitrine with plush velvet risers
  6. prop_fitting_room.glb  - Fluted oak & emerald arched VIP fitting room alcove with gilded oval mirror, sconces & velvet ottoman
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

BLEND_OUT.mkdir(parents=True, exist_ok=True)
GLB_OUT.mkdir(parents=True, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(h, a=1.0):
    h = h.lstrip('#')
    return (
        srgb_to_linear(int(h[0:2], 16) / 255.0),
        srgb_to_linear(int(h[2:4], 16) / 255.0),
        srgb_to_linear(int(h[4:6], 16) / 255.0),
        a,
    )


def make_mat(name, color_hex, roughness=0.55, metallic=0.0, alpha=1.0,
             image_path=None, multiply_tint=False, emissive_hex=None, emissive_strength=0.0,
             double_sided=False, spec=0.45):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Alpha'].default_value = alpha
    if 'Specular IOR Level' in bsdf.inputs:
        bsdf.inputs['Specular IOR Level'].default_value = spec
    if emissive_hex and 'Emission Color' in bsdf.inputs:
        bsdf.inputs['Emission Color'].default_value = hex_rgba(emissive_hex)
        bsdf.inputs['Emission Strength'].default_value = emissive_strength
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
            rgba_ins = [i for i in mix.inputs if i.type == 'RGBA']
            rgba_outs = [o for o in mix.outputs if o.type == 'RGBA']
            nt.links.new(tex_node.outputs['Color'], rgba_ins[0])
            rgba_ins[1].default_value = hex_rgba(color_hex, alpha)
            nt.links.new(rgba_outs[0], bsdf.inputs['Base Color'])
        else:
            nt.links.new(tex_node.outputs['Color'], bsdf.inputs['Base Color'])
    else:
        bsdf.inputs['Base Color'].default_value = hex_rgba(color_hex, alpha)
    mat['double_sided'] = bool(double_sided)
    mat['alpha_val'] = float(alpha)
    if emissive_hex and emissive_strength > 0:
        ec = hex_rgba(emissive_hex)
        mat['emissive_rgb'] = [ec[0] * min(1.0, emissive_strength), ec[1] * min(1.0, emissive_strength), ec[2] * min(1.0, emissive_strength)]
    return mat


def make_empty(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    bpy.context.collection.objects.link(obj)
    if parent:
        obj.parent = parent
    return obj


def shade_smooth(obj, smooth=True):
    if obj.type == 'MESH':
        for p in obj.data.polygons:
            p.use_smooth = smooth


def apply_box_uv(bm, scale=1.0):
    uv_lay = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for lp in f.loops:
            co = lp.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ay >= ax:
                u, v = co.x * scale, co.z * scale
            else:
                u, v = co.y * scale, co.z * scale
            lp[uv_lay].uv = (u, v)


def create_beveled_box(name, sx, sy, sz, mat, parent, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.012, segs=1, uv_scale=0.8):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
    if bevel > 0 and min(sx, sy, sz) > bevel * 2.4:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segs, affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, uv_scale)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    # Crisp flat architectural faces with sharp beveled chamfer highlights (no pillowy normal bloat!)
    shade_smooth(obj, False)
    return obj


def create_lathe(name, profile, segments=20, mat=None, parent=None, loc=(0, 0, 0), rot=(0, 0, 0),
                 cap_bottom=True, cap_top=True, uv_repeat_u=1.0):
    """Profile is list of (radius, z) tuples; creates smooth turned architectural column / vase / bulb / plinth."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        ring = []
        for s in range(segments):
            ang = 2.0 * math.pi * s / segments
            ring.append(bm.verts.new((math.cos(ang) * r, math.sin(ang) * r, z)))
        rings.append(ring)
    uv_lay = bm.loops.layers.uv.verify()
    num_r = max(1, len(rings) - 1)
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        v0, v1 = i / num_r, (i + 1) / num_r
        for s in range(segments):
            sn = (s + 1) % segments
            u0, u1 = (s / segments) * uv_repeat_u, ((s + 1) / segments) * uv_repeat_u
            f = bm.faces.new((a[s], a[sn], b[sn], b[s]))
            f.loops[0][uv_lay].uv = (u0, v0)
            f.loops[1][uv_lay].uv = (u1, v0)
            f.loops[2][uv_lay].uv = (u1, v1)
            f.loops[3][uv_lay].uv = (u0, v1)
    if cap_bottom and profile[0][0] > 1e-4:
        c = bm.verts.new((0, 0, profile[0][1]))
        for s in range(segments):
            sn = (s + 1) % segments
            f = bm.faces.new((rings[0][sn], rings[0][s], c))
            for lp in f.loops:
                lp[uv_lay].uv = (0.5, 0.05)
    if cap_top and profile[-1][0] > 1e-4:
        c = bm.verts.new((0, 0, profile[-1][1]))
        for s in range(segments):
            sn = (s + 1) % segments
            f = bm.faces.new((rings[-1][s], rings[-1][sn], c))
            for lp in f.loops:
                lp[uv_lay].uv = (0.5, 0.95)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    shade_smooth(obj, True)
    return obj


def create_tube(name, pts, radius=0.02, mat=None, parent=None, resolution=6, bevel_res=2, radii=None):
    """Smooth 3D NURBS curved brass tube / arch / scroll arm converted cleanly to mesh with UVs."""
    cd = bpy.data.curves.new(name + '_c', type='CURVE')
    cd.dimensions = '3D'
    cd.resolution_u = resolution
    cd.bevel_depth = radius
    cd.bevel_resolution = bevel_res
    cd.use_fill_caps = True
    sp = cd.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    for i, pt in enumerate(pts):
        sp.points[i].co = (pt[0], pt[1], pt[2], 1.0)
        if radii is not None:
            sp.points[i].radius = radii[i]
    sp.use_endpoint_u = True
    sp.order_u = min(4, len(pts))
    obj = bpy.data.objects.new(name, cd)
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj.select_set(False)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    apply_box_uv(bm, 1.2)
    bm.to_mesh(obj.data)
    bm.free()
    shade_smooth(obj, True)
    return obj


def create_rounded_rect_loft(name, levels, corner_r=0.14, seg_per_corner=5, mat=None, parent=None,
                             loc=(0, 0, 0), uv_scale_u=1.0):
    """Lofted rounded-rectangle prism (for luxury curved marble counters, stadium plinths & trims)."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for z, hx, hy in levels:
        r = min(corner_r, hx * 0.85, hy * 0.85)
        cx, cy = hx - r, hy - r
        ring = []
        corners = [
            (cx, cy, 0.0, math.pi * 0.5),
            (-cx, cy, math.pi * 0.5, math.pi),
            (-cx, -cy, math.pi, math.pi * 1.5),
            (cx, -cy, math.pi * 1.5, math.pi * 2.0),
        ]
        for ox, oy, a0, a1 in corners:
            for k in range(seg_per_corner + 1):
                a = a0 + (a1 - a0) * (k / seg_per_corner)
                ring.append(bm.verts.new((ox + math.cos(a) * r, oy + math.sin(a) * r, z)))
        rings.append(ring)

    nseg = len(rings[0])
    # Arc-length parameterized UVs around the perimeter -> 100% uniform fluted wood spacing on straight fronts & corners!
    arc_u = [0.0]
    ref_r = rings[len(rings) // 2]
    for s in range(nseg):
        p0 = ref_r[s].co
        p1 = ref_r[(s + 1) % nseg].co
        arc_u.append(arc_u[-1] + math.hypot(p1.x - p0.x, p1.y - p0.y))
    total_perim = max(1e-4, arc_u[-1])
    arc_u = [(d / total_perim) * uv_scale_u for d in arc_u]

    uv_lay = bm.loops.layers.uv.verify()
    num_l = max(1, len(rings) - 1)
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        v0, v1 = i / num_l, (i + 1) / num_l
        for s in range(nseg):
            sn = (s + 1) % nseg
            u0, u1 = arc_u[s], arc_u[s + 1]
            f = bm.faces.new((a[s], a[sn], b[sn], b[s]))
            f.loops[0][uv_lay].uv = (u0, v0)
            f.loops[1][uv_lay].uv = (u1, v0)
            f.loops[2][uv_lay].uv = (u1, v1)
            f.loops[3][uv_lay].uv = (u0, v1)

    # Top and bottom caps
    bot_f = bm.faces.new(list(reversed(rings[0])))
    top_f = bm.faces.new(list(rings[-1]))
    for f in (bot_f, top_f):
        for lp in f.loops:
            lp[uv_lay].uv = (lp.vert.co.x * 0.55 + 0.5, lp.vert.co.y * 0.55 + 0.5)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    shade_smooth(obj, True)
    return obj


def export_scene_to_glb(filepath, root_obj):
    """Spec-compliant glTF 2.0 binary (.glb) exporter with texture deduplication, alpha glass & emissive support."""
    M_CONV = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
    M_CONV_INV = M_CONV.inverted()

    bin_chunks = bytearray()
    buffer_views, accessors, images, textures, materials, meshes, nodes = [], [], [], [], [], [], []
    mat_map, tex_map = {}, {}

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
        pbr = {'roughnessFactor': 0.55, 'metallicFactor': 0.0}
        alpha_val = float(bmat.get('alpha_val', 1.0))
        if bsdf:
            pbr['roughnessFactor'] = float(bsdf.inputs['Roughness'].default_value)
            pbr['metallicFactor'] = float(bsdf.inputs['Metallic'].default_value)
            bc_in = bsdf.inputs['Base Color']
            if bc_in.is_linked:
                src = bc_in.links[0].from_node
                tex_node = None
                tint_col = [1.0, 1.0, 1.0, alpha_val]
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
                            tint_col = [float(col[0]), float(col[1]), float(col[2]), alpha_val]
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
                pbr['baseColorFactor'] = [float(col[0]), float(col[1]), float(col[2]), alpha_val]

        m_def = {
            'name': bmat.name,
            'pbrMetallicRoughness': pbr,
            'doubleSided': bool(bmat.get('double_sided', False)),
        }
        if alpha_val < 0.99:
            m_def['alphaMode'] = 'BLEND'
        if 'emissive_rgb' in bmat:
            m_def['emissiveFactor'] = [float(x) for x in bmat['emissive_rgb']]

        m_idx = len(materials)
        materials.append(m_def)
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
        min_p, max_p = [1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]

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
        children = [visit_node(ch) for ch in obj.children]
        if children:
            node['children'] = children
        return idx

    root_idx = visit_node(root_obj)
    pad4(bin_chunks)
    gltf = {
        'asset': {'version': '2.0', 'generator': 'Renkaoyizhuang Blender 4.2 Boutique Builder'},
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


def save_asset(name, root):
    bp = BLEND_OUT / f'{name}.blend'
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    gp = GLB_OUT / f'{name}.glb'
    export_scene_to_glb(gp, root)
    print(f'Built {gp.name}: {gp.stat().st_size / 1024:.1f} KB')


def make_boutique_palette():
    return {
        'emerald': make_mat('Mat_Emerald', '#1e4d42', roughness=0.42, spec=0.50),
        'emerald_flute': make_mat('Mat_EmeraldFlute', '#215448', roughness=0.44, image_path=TEX_DIR / 'fluted_wood.png', multiply_tint=True, spec=0.48),
        'oak_flute': make_mat('Mat_OakFlute', '#cf9c67', roughness=0.48, image_path=TEX_DIR / 'fluted_wood.png', multiply_tint=True, spec=0.42),
        'walnut': make_mat('Mat_Walnut', '#6e4328', roughness=0.44, spec=0.45),
        'marble': make_mat('Mat_Marble', '#fbf5ea', roughness=0.22, image_path=TEX_DIR / 'marble_vein.png', multiply_tint=False, spec=0.68),
        'brass': make_mat('Mat_Brass', '#d8b468', roughness=0.24, metallic=0.86, image_path=TEX_DIR / 'brass_brushed.png', multiply_tint=True, spec=0.80),
        'awning': make_mat('Mat_Awning', '#ffffff', roughness=0.72, image_path=TEX_DIR / 'awning_stripe.png', multiply_tint=False, double_sided=True, spec=0.22),
        'velvet_rose': make_mat('Mat_VelvetRose', '#b86870', roughness=0.78, image_path=TEX_DIR / 'velvet_plush.png', multiply_tint=True, spec=0.25),
        'velvet_cream': make_mat('Mat_VelvetCream', '#f0e5d4', roughness=0.76, image_path=TEX_DIR / 'velvet_plush.png', multiply_tint=True, spec=0.25),
        'velvet_emerald': make_mat('Mat_VelvetEmerald', '#163d34', roughness=0.80, image_path=TEX_DIR / 'velvet_plush.png', multiply_tint=True, spec=0.25),
        'glass': make_mat('Mat_Glass', '#dff5f8', roughness=0.06, metallic=0.10, alpha=0.20, double_sided=True, spec=0.90),
        'mirror': make_mat('Mat_Mirror', '#e2eff2', roughness=0.04, metallic=0.92, spec=0.95),
        'lamp': make_mat('Mat_LampGlow', '#fff6df', roughness=0.22, emissive_hex='#ffe8b2', emissive_strength=1.2, spec=0.60),
        'crystal': make_mat('Mat_Crystal', '#fffbf2', roughness=0.06, metallic=0.22, alpha=0.85, spec=0.95),
        'ink': make_mat('Mat_Ink', '#242b2d', roughness=0.36, metallic=0.25, spec=0.55),
    }


def build_facade():
    """1. Parisian luxury boutique storefront facade (z=5.0 in Three.js, protrudes toward -Y in Blender)."""
    clear_scene()
    M = make_boutique_palette()
    root = make_empty('FacadeRoot')

    # Fluted classical emerald pilasters framing bay windows & entrance doorway
    for px in (-5.78, -3.12, -1.14, 1.14, 3.12, 5.78):
        # Stepped marble plinth base
        create_beveled_box(f'Plinth_{px}', 0.34, 0.28, 0.18, M['marble'], root, (px, -0.05, 0.09), bevel=0.015)
        create_beveled_box(f'PlinthTrim_{px}', 0.30, 0.25, 0.06, M['brass'], root, (px, -0.05, 0.20), bevel=0.01)
        # Fluted emerald shaft
        create_beveled_box(f'Pilaster_{px}', 0.24, 0.22, 2.54, M['emerald_flute'], root, (px, -0.04, 1.49), bevel=0.014, uv_scale=1.1)
        # Brass astragal collar & stepped capital
        create_beveled_box(f'CapRing_{px}', 0.29, 0.25, 0.05, M['brass'], root, (px, -0.05, 2.77), bevel=0.01)
        create_beveled_box(f'Capital_{px}', 0.36, 0.30, 0.16, M['marble'], root, (px, -0.06, 2.88), bevel=0.016)

    # Marble-capped emerald wainscoting under both flanking bay windows (leaves x in [-1.07, 1.07] wide open!)
    for side in (-1, 1):
        cx = side * 3.45
        create_beveled_box(f'WainscotBase_{side}', 4.66, 0.24, 0.48, M['emerald'], root, (cx, -0.03, 0.24), bevel=0.012)
        # Recessed beveled marble inlay frames on wainscoting
        for sub in (-1.15, 1.15):
            create_beveled_box(f'WainscotTrim_{side}_{sub}', 1.85, 0.04, 0.28, M['brass'], root, (cx + sub, -0.155, 0.24), bevel=0.008)
            create_beveled_box(f'WainscotInlay_{side}_{sub}', 1.75, 0.045, 0.21, M['emerald_flute'], root, (cx + sub, -0.16, 0.24), bevel=0.006)
        # Bullnose Calacatta marble window sill
        create_beveled_box(f'WindowSill_{side}', 4.74, 0.34, 0.075, M['marble'], root, (cx, -0.07, 0.515), bevel=0.018)
        create_beveled_box(f'SillBrass_{side}', 4.76, 0.36, 0.022, M['brass'], root, (cx, -0.07, 0.472), bevel=0.006)

        # Arched brass French mullions inside each of the 4 bay window panes!
        for wx, hw in ((side * 4.45, 1.18), (side * 2.13, 0.86)):
            arch_pts = []
            for k in range(11):
                a = math.pi * k / 10.0
                arch_pts.append((wx + math.cos(a) * hw, -0.06, 2.28 + math.sin(a) * 0.46))
            create_tube(f'WinArch_{side}_{wx}', arch_pts, radius=0.022, mat=M['brass'], parent=root, resolution=4, bevel_res=2)
            # Slender vertical mullion bars
            create_beveled_box(f'MullionH_{side}_{wx}', hw * 2.0, 0.035, 0.028, M['brass'], root, (wx, -0.06, 2.28), bevel=0.004)
            create_beveled_box(f'MullionV_{side}_{wx}', 0.028, 0.035, 1.72, M['brass'], root, (wx, -0.06, 1.41), bevel=0.004)

    # Ornate arched brass entrance portal transom above the open double doorway
    door_arch = [(math.cos(math.pi * k / 12.0) * 1.04, -0.09, 2.66 + math.sin(math.pi * k / 12.0) * 0.26) for k in range(13)]
    create_tube('DoorArch', door_arch, radius=0.026, mat=M['brass'], parent=root, resolution=5, bevel_res=2)

    # Grand classical entablature & emerald signboard frieze (keeps front face cleanly behind labels at Y=-0.13)
    create_beveled_box('CorniceLower', 12.24, 0.36, 0.12, M['marble'], root, (0, -0.05, 3.00), bevel=0.02)
    create_beveled_box('SignFrieze', 12.04, 0.24, 0.88, M['emerald'], root, (0, -0.01, 3.50), bevel=0.016)
    create_beveled_box('FriezeGoldBot', 12.12, 0.29, 0.035, M['brass'], root, (0, -0.03, 3.08), bevel=0.008)
    create_beveled_box('FriezeGoldTop', 12.18, 0.32, 0.04, M['brass'], root, (0, -0.04, 3.94), bevel=0.008)
    # Stepped classical Parisian crown cornice
    create_beveled_box('CorniceCrown', 12.42, 0.46, 0.18, M['marble'], root, (0, -0.10, 4.05), bevel=0.025)
    # Central sculptural arched pediment crest crowning the boutique title
    crest_pts = [(math.cos(math.pi * k / 14.0) * 2.15, -0.16, 4.10 + math.sin(math.pi * k / 14.0) * 0.46) for k in range(15)]
    create_tube('PedimentArch', crest_pts, radius=0.055, mat=M['brass'], parent=root, resolution=5, bevel_res=2)
    create_lathe('CrestMedallion', [(0.0, 0.0), (0.14, 0.04), (0.16, 0.14), (0.10, 0.22), (0.04, 0.28), (0.0, 0.31)],
                 segments=16, mat=M['brass'], parent=root, loc=(0, -0.17, 4.54))

    # Sculpted Parisian striped canvas awning with sinusoidal scalloped valance skirt!
    aw_mesh = bpy.data.meshes.new('BoutiqueAwning')
    bm = bmesh.new()
    nx, ny = 60, 7
    uv_lay = bm.loops.layers.uv.verify()
    grid = []
    for iy in range(ny):
        v = iy / (ny - 1)
        row = []
        for ix in range(nx + 1):
            u = ix / nx
            x = -5.92 + u * 11.84
            if iy < 5:
                # Gently curved concave boutique canopy slope
                t = iy / 4.0
                y = -0.13 - t * 0.92
                z = 3.02 - t * 0.28 - 0.035 * math.sin(math.pi * t)
            else:
                # Hanging scalloped valance skirt
                vt = (iy - 4) / 2.0
                y = -1.05
                scallop = 0.065 * abs(math.sin(u * 24.0 * math.pi))
                z = 2.74 - vt * (0.15 + scallop)
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for iy in range(ny - 1):
        for ix in range(nx):
            f = bm.faces.new((grid[iy][ix], grid[iy][ix + 1], grid[iy + 1][ix + 1], grid[iy + 1][ix]))
            u0, u1 = (ix / nx) * 2.5, ((ix + 1) / nx) * 2.5
            v0, v1 = iy / (ny - 1), (iy + 1) / (ny - 1)
            f.loops[0][uv_lay].uv = (u0, v0)
            f.loops[1][uv_lay].uv = (u1, v0)
            f.loops[2][uv_lay].uv = (u1, v1)
            f.loops[3][uv_lay].uv = (u0, v1)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(aw_mesh)
    bm.free()
    aw_obj = bpy.data.objects.new('BoutiqueAwning', aw_mesh)
    bpy.context.collection.objects.link(aw_obj)
    aw_obj.data.materials.append(M['awning'])
    aw_obj.parent = root
    shade_smooth(aw_obj, True)

    # Forged-brass S-scroll awning support brackets
    for bx in (-5.65, -3.12, -1.14, 1.14, 3.12, 5.65):
        create_tube(f'AwningBrk_{bx}', [(bx, -0.15, 2.52), (bx, -0.35, 2.66), (bx, -0.72, 2.70), (bx, -1.00, 2.74)],
                    radius=0.016, mat=M['brass'], parent=root, resolution=4, bevel_res=2)

    # Two Parisian wrought-brass coach lanterns flanking the facade
    for lx in (-4.70, 4.70):
        create_beveled_box(f'LanternPlate_{lx}', 0.14, 0.04, 0.30, M['brass'], root, (lx, -0.16, 2.26), bevel=0.008)
        create_tube(f'LanternArm_{lx}', [(lx, -0.17, 2.34), (lx, -0.30, 2.40), (lx, -0.38, 2.32)],
                    radius=0.014, mat=M['brass'], parent=root, resolution=4, bevel_res=1)
        # Sculpted lantern hood + frosted warm glass body + brass finial
        create_lathe(f'LanternCap_{lx}', [(0.12, 2.26), (0.09, 2.34), (0.03, 2.40), (0.0, 2.43)],
                     segments=6, mat=M['ink'], parent=root, loc=(lx, -0.38, 0))
        create_lathe(f'LanternGlobe_{lx}', [(0.075, 1.98), (0.105, 2.12), (0.105, 2.25)],
                     segments=6, mat=M['lamp'], parent=root, loc=(lx, -0.38, 0))
        create_lathe(f'LanternTip_{lx}', [(0.0, 1.88), (0.04, 1.94), (0.08, 1.98)],
                     segments=6, mat=M['brass'], parent=root, loc=(lx, -0.38, 0))

    save_asset('prop_facade', root)


def build_counter():
    """2. Rounded fluted-oak & Calacatta marble luxury cashier counter (exact 3.32x1.04x1.075m footprint)."""
    clear_scene()
    M = make_boutique_palette()
    root = make_empty('CounterRoot')

    # Recessed brushed-brass & walnut stepped plinth base (0..0.11m)
    create_rounded_rect_loft(
        'CounterKick',
        [(0.0, 1.56, 0.45), (0.095, 1.56, 0.45), (0.105, 1.58, 0.46)],
        corner_r=0.16, seg_per_corner=5, mat=M['brass'], parent=root
    )
    # Sculpted curved-corner fluted oak counter body (0.10..0.96m)
    create_rounded_rect_loft(
        'CounterFlutedBody',
        [(0.10, 1.60, 0.47), (0.13, 1.615, 0.485), (0.94, 1.615, 0.485), (0.96, 1.60, 0.47)],
        corner_r=0.18, seg_per_corner=6, mat=M['oak_flute'], parent=root, uv_scale_u=5.5
    )
    # Recessed warm LED accent reveal beneath the marble overhang
    create_rounded_rect_loft(
        'CounterLED',
        [(0.955, 1.59, 0.47), (0.985, 1.59, 0.47)],
        corner_r=0.16, seg_per_corner=4, mat=M['lamp'], parent=root
    )
    # Brushed brass collar fillet
    create_rounded_rect_loft(
        'CounterBrassRim',
        [(0.982, 1.665, 0.525), (1.002, 1.668, 0.528)],
        corner_r=0.18, seg_per_corner=5, mat=M['brass'], parent=root
    )
    # Thick veined Calacatta marble bullnose slab (top surface precisely Z = 1.075!)
    create_rounded_rect_loft(
        'CounterMarbleTop',
        [(1.000, 1.655, 0.515), (1.018, 1.675, 0.532), (1.060, 1.675, 0.532), (1.075, 1.655, 0.515)],
        corner_r=0.18, seg_per_corner=6, mat=M['marble'], parent=root, uv_scale_u=2.0
    )
    # Front decorative emerald & brass medallion panel framing the "收 银 台" sign
    create_beveled_box('FrontPlaqueFrame', 1.32, 0.036, 0.42, M['brass'], root, (0.0, -0.495, 0.61), bevel=0.01)
    create_beveled_box('FrontPlaqueBg', 1.24, 0.042, 0.35, M['emerald'], root, (0.0, -0.498, 0.61), bevel=0.008)
    # Flanking brass vertical inlay accent strips on the front facade
    for sx in (-1.18, -0.78, 0.78, 1.18):
        create_beveled_box(f'FrontTrim_{sx}', 0.024, 0.024, 0.76, M['brass'], root, (sx, -0.49, 0.53), bevel=0.005)

    save_asset('prop_counter', root)


def build_chandelier():
    """3. Grand Parisian 2-tier S-scroll brass, frosted tulip glass & crystal prism chandelier."""
    clear_scene()
    M = make_boutique_palette()
    root = make_empty('ChandelierRoot')

    # Sculpted ceiling canopy medallion (origin Z=0 at ceiling)
    create_lathe('CeilingCanopy',
                 [(0.24, 0.0), (0.24, -0.025), (0.20, -0.055), (0.12, -0.07), (0.045, -0.09)],
                 segments=20, mat=M['brass'], parent=root)
    # Turned central brass baluster stem & lower crystal finial
    create_lathe('CenterStem',
                 [(0.024, -0.08), (0.024, -0.34), (0.068, -0.38), (0.088, -0.45), (0.052, -0.52),
                  (0.032, -0.60), (0.064, -0.66), (0.046, -0.74), (0.022, -0.80)],
                 segments=18, mat=M['brass'], parent=root)
    create_lathe('BottomCrystal',
                 [(0.0, -0.96), (0.042, -0.87), (0.030, -0.81), (0.015, -0.79)],
                 segments=8, mat=M['crystal'], parent=root)

    # 2 tiers of sweeping S-scroll NURBS brass arms + frosted tulip shades + hanging crystal drops
    tiers = [
        ('Lower', 8, 0.80, -0.46, -0.44),
        ('Upper', 4, 0.44, -0.66, -0.64),
    ]
    for tag, count, rad, z_arm, z_hub in tiers:
        # Decorative brass ring linking the arms
        ring_pts = [(math.cos(2 * math.pi * k / 24) * rad * 0.76, math.sin(2 * math.pi * k / 24) * rad * 0.76, z_arm - 0.02) for k in range(25)]
        create_tube(f'{tag}Ring', ring_pts, radius=0.012, mat=M['brass'], parent=root, resolution=2, bevel_res=1)
        for i in range(count):
            ang = 2.0 * math.pi * i / count + (math.pi / 8 if tag == 'Upper' else 0.0)
            ca, sa = math.cos(ang), math.sin(ang)
            pts = [
                (ca * 0.05, sa * 0.05, z_hub),
                (ca * rad * 0.42, sa * rad * 0.42, z_arm - 0.14),
                (ca * rad * 0.78, sa * rad * 0.78, z_arm - 0.08),
                (ca * rad, sa * rad, z_arm + 0.05),
            ]
            create_tube(f'{tag}Arm_{i}', pts, radius=0.013, mat=M['brass'], parent=root, resolution=4, bevel_res=1)
            lx, ly = ca * rad, sa * rad
            # Brass bobeche candle dish
            create_lathe(f'{tag}Dish_{i}', [(0.016, z_arm + 0.03), (0.056, z_arm + 0.055), (0.048, z_arm + 0.068)],
                         segments=12, mat=M['brass'], parent=root, loc=(lx, ly, 0))
            # Frosted glowing tulip lamp shade
            create_lathe(f'{tag}Tulip_{i}', [(0.024, z_arm + 0.06), (0.054, z_arm + 0.12), (0.062, z_arm + 0.18), (0.046, z_arm + 0.22)],
                         segments=14, mat=M['lamp'], parent=root, loc=(lx, ly, 0), cap_top=False)
            # Faceted hanging crystal teardrop beneath each bobeche
            create_lathe(f'{tag}Drop_{i}', [(0.0, z_arm - 0.10), (0.022, z_arm - 0.045), (0.012, z_arm + 0.01), (0.005, z_arm + 0.03)],
                         segments=6, mat=M['crystal'], parent=root, loc=(lx, ly, 0))

    save_asset('prop_chandelier', root)


def build_rack():
    """4. Luxury stadium Calacatta marble plinth & continuous arched brushed-brass boutique garment rack."""
    clear_scene()
    M = make_boutique_palette()
    root = make_empty('RackRoot')

    # Stadium-shaped beveled Calacatta marble base plinth (1.92 x 0.72 x 0.13m)
    create_rounded_rect_loft(
        'RackPlinthMarble',
        [(0.0, 0.94, 0.34), (0.02, 0.96, 0.36), (0.105, 0.96, 0.36), (0.125, 0.94, 0.34)],
        corner_r=0.28, seg_per_corner=6, mat=M['marble'], parent=root, uv_scale_u=1.6
    )
    # Recessed brushed-brass shadow-line trim collar around plinth
    create_rounded_rect_loft(
        'RackPlinthBrass',
        [(0.122, 0.91, 0.32), (0.145, 0.91, 0.32)],
        corner_r=0.26, seg_per_corner=5, mat=M['brass'], parent=root
    )
    # Warm fluted-oak shoe/bag display inlay pad on plinth center
    create_rounded_rect_loft(
        'RackOakPad',
        [(0.140, 0.78, 0.24), (0.158, 0.77, 0.23)],
        corner_r=0.18, seg_per_corner=4, mat=M['oak_flute'], parent=root
    )

    # Continuous graceful arched tubular brushed-brass outer frame (hanging height Z=1.66)
    arch_pts = [
        (-0.86, 0.0, 0.13),
        (-0.86, 0.0, 1.34),
        (-0.82, 0.0, 1.66),
        (-0.52, 0.0, 1.76),
        (0.0,   0.0, 1.78),
        (0.52,  0.0, 1.76),
        (0.82,  0.0, 1.66),
        (0.86,  0.0, 1.34),
        (0.86,  0.0, 0.13),
    ]
    create_tube('RackArchFrame', arch_pts, radius=0.024, mat=M['brass'], parent=root, resolution=6, bevel_res=2)
    # Straight inner horizontal hanging rail at exact Z=1.64 (garments clip right onto this bar!)
    create_tube('RackHangBar', [(-0.86, 0.0, 1.64), (0.0, 0.0, 1.64), (0.86, 0.0, 1.64)],
                radius=0.017, mat=M['brass'], parent=root, resolution=2, bevel_res=2)
    # Turned brass collar mounts where posts meet the marble plinth + side bag-hook finials
    for side in (-1, 1):
        create_lathe(f'PostFoot_{side}', [(0.056, 0.125), (0.048, 0.16), (0.030, 0.19)],
                     segments=14, mat=M['brass'], parent=root, loc=(side * 0.86, 0.0, 0.0))
        create_lathe(f'SideHook_{side}', [(0.012, 0.0), (0.014, 0.07), (0.026, 0.095), (0.0, 0.115)],
                     segments=10, mat=M['brass'], parent=root, loc=(side * 0.86, 0.0, 1.48), rot=(0, side * math.pi * 0.5, 0))

    save_asset('prop_rack', root)


def build_jewelry_case():
    """5. Luxury fluted emerald, Calacatta marble & beveled glass museum jewelry vitrine (0.86x0.74x1.70m)."""
    clear_scene()
    M = make_boutique_palette()
    root = make_empty('JewelryCaseRoot')

    # Stepped brass & walnut base kick (0..0.10m)
    create_rounded_rect_loft('JewelKick', [(0.0, 0.42, 0.36), (0.09, 0.41, 0.35)],
                             corner_r=0.06, seg_per_corner=4, mat=M['brass'], parent=root)
    # Fluted emerald luxury pedestal body (0.09..0.95m)
    create_rounded_rect_loft('JewelPedestal', [(0.09, 0.40, 0.34), (0.12, 0.415, 0.355), (0.93, 0.415, 0.355), (0.95, 0.40, 0.34)],
                             corner_r=0.06, seg_per_corner=4, mat=M['emerald_flute'], parent=root, uv_scale_u=3.0)
    # Brass corner inlay bands + front emblem
    create_rounded_rect_loft('JewelRimBrass', [(0.945, 0.432, 0.372), (0.975, 0.435, 0.375)],
                             corner_r=0.06, seg_per_corner=4, mat=M['brass'], parent=root)
    create_rounded_rect_loft('JewelMarbleDeck', [(0.972, 0.428, 0.368), (1.015, 0.428, 0.368)],
                             corner_r=0.055, seg_per_corner=4, mat=M['marble'], parent=root)

    # Stepped plush velvet jewelry display risers inside vitrine (Z=1.01..1.14)
    create_rounded_rect_loft('VelvetBasePad', [(1.012, 0.36, 0.30), (1.042, 0.355, 0.295)],
                             corner_r=0.04, seg_per_corner=3, mat=M['velvet_emerald'], parent=root)
    create_rounded_rect_loft('VelvetRiserMain', [(1.040, 0.22, 0.16), (1.105, 0.21, 0.15)],
                             corner_r=0.035, seg_per_corner=3, mat=M['velvet_cream'], parent=root, loc=(-0.06, 0.02, 0))
    create_rounded_rect_loft('VelvetRiserSide', [(1.040, 0.11, 0.11), (1.085, 0.105, 0.105)],
                             corner_r=0.03, seg_per_corner=3, mat=M['velvet_rose'], parent=root, loc=(0.21, -0.11, 0))

    # Slim brushed-brass museum vitrine frame + recessed gallery LED bar + crystal glass hood
    for sx in (-0.395, 0.395):
        for sy in (-0.335, 0.335):
            create_lathe(f'GlassPost_{sx}_{sy}', [(0.013, 1.01), (0.013, 1.68), (0.022, 1.70), (0.0, 1.725)],
                         segments=10, mat=M['brass'], parent=root, loc=(sx, sy, 0))
    # Top brass gallery bezel + warm micro-LED strip
    create_rounded_rect_loft('VitrineCrown', [(1.665, 0.415, 0.355), (1.695, 0.41, 0.35)],
                             corner_r=0.04, seg_per_corner=3, mat=M['brass'], parent=root)
    create_beveled_box('VitrineLED', 0.62, 0.04, 0.018, M['lamp'], root, (0.0, -0.24, 1.655), bevel=0.004)
    # 5 transparent beveled crystal glass panels (hollow inside so pickable jewelry renders cleanly!)
    create_beveled_box('GlassFront', 0.77, 0.012, 0.65, M['glass'], root, (0.0, -0.335, 1.34), bevel=0.0)
    create_beveled_box('GlassBack',  0.77, 0.012, 0.65, M['glass'], root, (0.0,  0.335, 1.34), bevel=0.0)
    create_beveled_box('GlassLeft',  0.012, 0.65, 0.65, M['glass'], root, (-0.395, 0.0, 1.34), bevel=0.0)
    create_beveled_box('GlassRight', 0.012, 0.65, 0.65, M['glass'], root, ( 0.395, 0.0, 1.34), bevel=0.0)
    create_beveled_box('GlassTop',   0.77, 0.65, 0.012, M['glass'], root, (0.0, 0.0, 1.665), bevel=0.0)

    save_asset('prop_jewelry_case', root)


def build_fitting_room():
    """6. Luxury fluted-oak & emerald VIP arched fitting room alcove with gilded oval mirror, sconces & velvet pouf."""
    clear_scene()
    M = make_boutique_palette()
    root = make_empty('FittingRoomRoot')

    # Back wall, left/right fluted oak walls, ceiling canopy, walnut plinth floor (matches 1.46 x 1.54 x 2.78m)
    create_beveled_box('BackWall',  1.44, 0.12, 2.74, M['oak_flute'], root, (0.0, 0.72, 1.37), bevel=0.01, uv_scale=0.9)
    create_beveled_box('LeftWall',  0.08, 1.54, 2.70, M['oak_flute'], root, (-0.70, 0.0, 1.35), bevel=0.01, uv_scale=0.9)
    create_beveled_box('RightWall', 0.08, 1.54, 2.70, M['oak_flute'], root, ( 0.70, 0.0, 1.35), bevel=0.01, uv_scale=0.9)
    create_beveled_box('RoofDeck',  1.48, 1.56, 0.14, M['walnut'], root, (0.0, 0.0, 2.71), bevel=0.014)
    create_beveled_box('FloorBase', 1.40, 1.50, 0.075, M['walnut'], root, (0.0, 0.0, 0.038), bevel=0.01)
    # Plush circular rose-velvet fitting rug on floor
    create_lathe('FittingRug', [(0.52, 0.074), (0.52, 0.092), (0.49, 0.096)],
                 segments=24, mat=M['velvet_cream'], parent=root, loc=(0.0, 0.05, 0.0))

    # Front classical emerald signboard header + stepped brass cornice (leaves front open for animated curtains!)
    create_beveled_box('HeaderBox',   1.46, 0.11, 0.42, M['emerald'], root, (0.0, -0.77, 2.55), bevel=0.012)
    create_beveled_box('HeaderBrassT', 1.50, 0.15, 0.036, M['brass'], root, (0.0, -0.78, 2.765), bevel=0.008)
    create_beveled_box('HeaderBrassB', 1.48, 0.14, 0.032, M['brass'], root, (0.0, -0.78, 2.33), bevel=0.008)
    # Flanking fluted pilasters + glowing vanity vertical LED light bars
    for side in (-1, 1):
        create_beveled_box(f'FrontPilaster_{side}', 0.09, 0.12, 2.35, M['emerald_flute'], root, (side * 0.685, -0.77, 1.175), bevel=0.01)
        create_beveled_box(f'VanityLED_{side}', 0.024, 0.020, 2.08, M['lamp'], root, (side * 0.685, -0.835, 1.175), bevel=0.005)
    # Graceful curved brass curtain valance rod
    create_tube('CurtainRod', [(-0.66, -0.69, 2.29), (0.0, -0.69, 2.29), (0.66, -0.69, 2.29)],
                radius=0.020, mat=M['brass'], parent=root, resolution=2, bevel_res=2)
    # Recessed ceiling warm downlight panel
    create_beveled_box('CeilingLight', 0.56, 0.38, 0.03, M['lamp'], root, (0.0, 0.05, 2.63), bevel=0.006)

    # Sculpted gilded oval full-length boutique mirror on back wall (Y=+0.63)
    mirror_pts = [(math.cos(2 * math.pi * k / 28) * 0.42, 0.63, 1.34 + math.sin(2 * math.pi * k / 28) * 0.98) for k in range(29)]
    create_tube('GildedMirrorFrame', mirror_pts, radius=0.032, mat=M['brass'], parent=root, resolution=3, bevel_res=2)
    # Smooth oval mirror glass plane
    m_mesh = bpy.data.meshes.new('OvalMirrorGlass')
    bm = bmesh.new()
    verts = [bm.verts.new((math.cos(2 * math.pi * k / 28) * 0.40, 0.645, 1.34 + math.sin(2 * math.pi * k / 28) * 0.96)) for k in range(28)]
    bm.faces.new(list(reversed(verts)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, 1.0)
    bm.to_mesh(m_mesh)
    bm.free()
    m_obj = bpy.data.objects.new('OvalMirrorGlass', m_mesh)
    bpy.context.collection.objects.link(m_obj)
    m_obj.data.materials.append(M['mirror'])
    m_obj.parent = root
    shade_smooth(m_obj, True)

    # Two Art-Deco brass & frosted globe sconces flanking the oval mirror
    for side in (-1, 1):
        create_lathe(f'SconceBase_{side}', [(0.045, 0.0), (0.042, 0.03), (0.015, 0.04)],
                     segments=12, mat=M['brass'], parent=root, loc=(side * 0.53, 0.65, 1.56), rot=(math.pi * 0.5, 0, 0))
        create_lathe(f'SconceGlobe_{side}', [(0.0, 1.50), (0.055, 1.56), (0.055, 1.62), (0.0, 1.67)],
                     segments=12, mat=M['lamp'], parent=root, loc=(side * 0.53, 0.58, 0.0))

    # Tufted rose-velvet circular ottoman pouf tucked cleanly in back-left corner
    create_lathe('PoufBrassBase', [(0.19, 0.075), (0.195, 0.125), (0.185, 0.135)],
                 segments=18, mat=M['brass'], parent=root, loc=(-0.44, 0.36, 0.0))
    create_lathe('PoufVelvetBody', [(0.19, 0.13), (0.215, 0.20), (0.22, 0.32), (0.205, 0.39), (0.15, 0.42), (0.0, 0.425)],
                 segments=20, mat=M['velvet_rose'], parent=root, loc=(-0.44, 0.36, 0.0))

    save_asset('prop_fitting_room', root)


def setup_studio(res_x=1280, res_y=640, exposure=0.35):
    clear_scene()
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Punchy'
    except Exception:
        pass
    scene.view_settings.exposure = exposure
    world = bpy.data.worlds.new('StudioWorld')
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = hex_rgba('#f8f1e5')
    bg.inputs['Strength'].default_value = 0.95
    bpy.ops.mesh.primitive_plane_add(size=36, location=(0, 0, 0))
    fl = bpy.context.active_object
    fl.data.materials.append(make_mat('StudioFloor', '#e9decb', roughness=0.38, spec=0.50))
    for name, loc, energy, size, col in [
        ('Key', (-5.0, -9.0, 7.5), 1400.0, 4.5, '#fff6e8'),
        ('Fill', (6.5, -7.5, 5.2), 680.0, 5.5, '#ebf3ff'),
        ('Rim', (0.0, 6.0, 6.8), 850.0, 4.5, '#ffe7c7'),
    ]:
        ld = bpy.data.lights.new(name=name, type='AREA')
        ld.energy = energy; ld.size = size; ld.color = hex_rgba(col)[:3]
        lo = bpy.data.objects.new(name, ld)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector((0, 0, 1.5)) - lo.location).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.collection.objects.link(lo)
    return scene


def link_blend(name, loc=(0, 0, 0), rot=(0, 0, 0)):
    bp = str(BLEND_OUT / f'{name}.blend')
    with bpy.data.libraries.load(bp, link=False) as (df, dt):
        dt.objects = list(df.objects)
    for o in dt.objects:
        if o is None:
            continue
        bpy.context.collection.objects.link(o)
        if o.parent is None:
            o.location = Vector(loc)
            o.rotation_euler = Euler(rot, 'XYZ')


def render_showcases():
    # Showcase 1: Parisian Storefront Facade exterior render
    scene = setup_studio(1280, 640, exposure=0.28)
    link_blend('prop_facade', (0, 0, 0))
    cam_d = bpy.data.cameras.new('Cam')
    cam_d.lens = 36
    cam_o = bpy.data.objects.new('Cam', cam_d)
    cam_o.location = Vector((-1.4, -12.6, 2.55))
    cam_o.rotation_euler = (Vector((0.0, 0.0, 2.20)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(cam_o)
    scene.camera = cam_o
    out1 = ROOT / '.local' / 'blender_facade_render.png'
    scene.render.filepath = str(out1)
    bpy.ops.render.render(write_still=True)
    print('Rendered storefront facade showcase:', out1)

    # Showcase 2: Luxury Boutique Interior Ensemble (Counter + Chandelier + Arch Rack + Jewelry Vitrine + Fitting Room)
    scene = setup_studio(1280, 640, exposure=0.35)
    link_blend('prop_counter',      (0.0,  0.2, 0.0))
    link_blend('prop_chandelier',   (0.0, -0.4, 3.65))
    link_blend('prop_rack',         (-2.7, -0.1, 0.0), (0, 0, 0.25))
    link_blend('prop_jewelry_case', (2.3, -0.35, 0.0), (0, 0, -0.25))
    link_blend('prop_fitting_room', (3.75, 0.55, 0.0), (0, 0, -0.18))
    cam_d = bpy.data.cameras.new('Cam')
    cam_d.lens = 40
    cam_o = bpy.data.objects.new('Cam', cam_d)
    cam_o.location = Vector((-0.3, -8.6, 2.15))
    cam_o.rotation_euler = (Vector((0.45, 0.1, 1.55)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(cam_o)
    scene.camera = cam_o
    out2 = ROOT / '.local' / 'blender_boutique_showcase.png'
    scene.render.filepath = str(out2)
    bpy.ops.render.render(write_still=True)
    print('Rendered boutique interior showcase:', out2)


if __name__ == '__main__':
    build_facade()
    build_counter()
    build_chandelier()
    build_rack()
    build_jewelry_case()
    build_fitting_room()
    render_showcases()
