"""
Blender 4.2 LTS Phase 3 final hero boutique props for 《人靠衣装》:
  1. prop_photo_wall.glb - Couture floral arch photo wall with sculpted roses, brass arch & studio ring light
  2. prop_gacha.glb      - Art-Deco fluted emerald & brass boutique capsule gacha machine with crystal dome
  3. prop_sofa.glb       - Channel-tufted rose-velvet Parisian boutique lounge sofa with bolster cushions
  4. prop_planter.glb    - Fluted Calacatta marble classical urn planter with sculpted botanical foliage
"""
import math
import sys
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Euler

ASSETS_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(ASSETS_DIR))
from build_boutique import (
    ROOT, TEX_DIR,
    clear_scene, make_mat, make_empty, shade_smooth, apply_box_uv,
    create_beveled_box, create_lathe, create_tube, create_rounded_rect_loft,
    save_asset, make_boutique_palette, setup_studio, link_blend,
)


def hero_palette():
    M = make_boutique_palette()
    M['blush'] = make_mat('Mat_Blush', '#ecc9cf', roughness=0.72, image_path=TEX_DIR / 'velvet_plush.png', multiply_tint=True, spec=0.25)
    M['bloom_rose'] = make_mat('Mat_BloomRose', '#db6e84', roughness=0.58, spec=0.35)
    M['bloom_pink'] = make_mat('Mat_BloomPink', '#f4b8c8', roughness=0.58, spec=0.35)
    M['bloom_cream'] = make_mat('Mat_BloomCream', '#fff1de', roughness=0.56, spec=0.35)
    M['leaf_dark'] = make_mat('Mat_LeafDark', '#2b5438', roughness=0.44, spec=0.48)
    M['leaf_mid'] = make_mat('Mat_LeafMid', '#44764c', roughness=0.46, spec=0.45)
    M['soil'] = make_mat('Mat_Soil', '#3b2b1f', roughness=0.88, spec=0.12)
    M['caps'] = [
        make_mat('Mat_Cap0', '#e86f60', roughness=0.22, spec=0.75),
        make_mat('Mat_Cap1', '#f3c658', roughness=0.22, spec=0.75),
        make_mat('Mat_Cap2', '#64b596', roughness=0.22, spec=0.75),
        make_mat('Mat_Cap3', '#6b8ec8', roughness=0.22, spec=0.75),
        make_mat('Mat_Cap4', '#d88cb8', roughness=0.22, spec=0.75),
        make_mat('Mat_Cap5', '#f5e4bc', roughness=0.22, spec=0.75),
    ]
    return M


def create_sphere(name, rx, ry, rz, mat, parent, loc=(0, 0, 0), rot=(0, 0, 0), u_seg=12, v_seg=8):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u_seg, v_segments=v_seg, radius=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * rx, v.co.y * ry, v.co.z * rz))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, 1.0)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    shade_smooth(obj, True)
    return obj


def build_photo_wall():
    """1. Couture Floral Arch Photo Wall with sculpted blooms & brass studio ring light (k===11)."""
    clear_scene()
    M = hero_palette()
    root = make_empty('PhotoWallRoot')

    # Plush rounded rose-velvet & brass floor platform rug (0.94 x 0.94m)
    create_rounded_rect_loft('PhotoRug', [(0.0, 0.47, 0.47), (0.032, 0.46, 0.46)],
                             corner_r=0.14, seg_per_corner=4, mat=M['velvet_rose'], parent=root)
    create_rounded_rect_loft('PhotoRugRim', [(0.025, 0.44, 0.44), (0.040, 0.44, 0.44)],
                             corner_r=0.12, seg_per_corner=4, mat=M['brass'], parent=root)

    # Arched blush-velvet photo backdrop wall at Blender Y=+0.24 (Three.js z=-0.24)
    wy = 0.24
    # Extruded arched wall mesh
    mesh = bpy.data.meshes.new('PhotoBackdrop')
    bm = bmesh.new()
    prof = [(-0.42, 0.03), (0.42, 0.03), (0.42, 1.56)]
    for k in range(1, 12):
        a = math.pi * k / 12.0
        prof.append((math.cos(a) * 0.42, 1.56 + math.sin(a) * 0.42))
    prof.append((-0.42, 1.56))
    front = [bm.verts.new((px, wy - 0.055, pz)) for px, pz in prof]
    back = [bm.verts.new((px, wy + 0.055, pz)) for px, pz in prof]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    n = len(prof)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[i], back[i], back[j], front[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, 0.9)
    bm.to_mesh(mesh)
    bm.free()
    wall_obj = bpy.data.objects.new('PhotoBackdrop', mesh)
    bpy.context.collection.objects.link(wall_obj)
    wall_obj.data.materials.append(M['blush'])
    wall_obj.parent = root
    shade_smooth(wall_obj, False)

    # Gleaming brushed-brass U-arch surround framing the floral wall
    arch_pts = [(-0.43, wy - 0.02, 0.04), (-0.43, wy - 0.02, 0.85), (-0.43, wy - 0.02, 1.56)]
    for k in range(1, 12):
        a = math.pi - (math.pi * k / 12.0)
        arch_pts.append((math.cos(a) * 0.43, wy - 0.02, 1.56 + math.sin(a) * 0.43))
    arch_pts.extend([(0.43, wy - 0.02, 1.56), (0.43, wy - 0.02, 0.85), (0.43, wy - 0.02, 0.04)])
    create_tube('PhotoBrassArch', arch_pts, radius=0.026, mat=M['brass'], parent=root, resolution=4, bevel_res=2)

    # Sculpted rose/peony blooms & botanical leaves cascading across the upper arch
    bloom_mats = [M['bloom_rose'], M['bloom_pink'], M['bloom_cream']]
    for i in range(15):
        a = -0.10 * math.pi + (1.20 * math.pi) * (i / 14.0)
        bx = math.cos(a) * 0.40
        bz = 1.54 + math.sin(a) * 0.41
        r = 0.078 + (i % 3) * 0.016
        create_sphere(f'Bloom_{i}', r, r * 0.65, r, bloom_mats[i % 3], root, (bx, wy - 0.085, bz), u_seg=10, v_seg=7)
        if i % 2 == 0:
            create_sphere(f'Leaf_{i}', 0.07, 0.02, 0.035, M['leaf_mid'], root,
                          (bx * 1.12, wy - 0.07, bz - 0.02), rot=(0, a * 0.6, 0.4), u_seg=8, v_seg=6)

    # Slender brushed-brass studio selfie ring light on tripod at (0.34, -0.26) -> Three.js (0.34, y, +0.26)
    rx, ry = 0.34, -0.26
    create_lathe('RingStand', [(0.015, 0.04), (0.013, 1.32)], segments=10, mat=M['brass'], parent=root, loc=(rx, ry, 0.0))
    for k in range(3):
        a = k * 2.0 * math.pi / 3.0
        create_tube(f'Tripod_{k}', [(rx, ry, 0.32), (rx + math.cos(a) * 0.14, ry + math.sin(a) * 0.14, 0.035)],
                    radius=0.010, mat=M['brass'], parent=root, resolution=2, bevel_res=1)
    ring_pts = [(rx + math.cos(2 * math.pi * k / 20) * 0.16, ry, 1.48 + math.sin(2 * math.pi * k / 20) * 0.16) for k in range(21)]
    create_tube('RingGlow', ring_pts, radius=0.018, mat=M['lamp'], parent=root, resolution=2, bevel_res=1)

    save_asset('prop_photo_wall', root)


def build_gacha():
    """2. Art-Deco fluted emerald & brass boutique capsule gacha machine (k===9)."""
    clear_scene()
    M = hero_palette()
    root = make_empty('GachaRoot')

    # Stepped brass & walnut octagonal base + fluted emerald pedestal (0..0.90m)
    create_lathe('GachaBase', [(0.34, 0.0), (0.34, 0.06), (0.31, 0.11), (0.29, 0.13)], segments=20, mat=M['brass'], parent=root)
    create_lathe('GachaBody', [(0.265, 0.12), (0.275, 0.16), (0.275, 0.84), (0.265, 0.88)], segments=24, mat=M['emerald_flute'], parent=root, uv_repeat_u=2.4)
    create_lathe('GachaCollar', [(0.31, 0.87), (0.325, 0.91), (0.30, 0.945)], segments=20, mat=M['brass'], parent=root)

    # Front brushed-brass rotary coin crank & curved capsule chute on -Y (Three.js +Z)
    create_beveled_box('ChuteFrame', 0.22, 0.06, 0.18, M['brass'], root, (0.0, -0.27, 0.42), bevel=0.008)
    create_beveled_box('ChuteRecess', 0.17, 0.065, 0.13, M['ink'], root, (0.0, -0.276, 0.415), bevel=0.006)
    create_lathe('CrankPlate', [(0.085, 0.0), (0.085, 0.025), (0.075, 0.035)], segments=16, mat=M['brass'], parent=root,
                 loc=(0.0, -0.275, 0.68), rot=(math.pi * 0.5, 0, 0))
    create_beveled_box('CrankHandle', 0.13, 0.04, 0.028, M['brass'], root, (0.0, -0.315, 0.68), rot=(0, 0.35, 0), bevel=0.006)

    # 12 colorful pastel/gold surprise capsules clustered cleanly inside dome (Z=1.00..1.44)
    for n in range(12):
        a = n * 2.39
        rad = 0.12 + (n % 3) * 0.055
        cz = 1.04 + (n % 4) * 0.095
        create_sphere(f'Capsule_{n}', 0.072, 0.072, 0.072, M['caps'][n % len(M['caps'])], root,
                      (math.sin(a) * rad, math.cos(a) * rad, cz), u_seg=10, v_seg=8)

    # Crystal glass sphere dome + Art-Deco champagne-brass pagoda crown finial
    create_sphere('GachaDome', 0.34, 0.34, 0.34, M['glass'], root, (0.0, 0.0, 1.24), u_seg=22, v_seg=16)
    create_lathe('GachaCrown', [(0.20, 1.54), (0.21, 1.57), (0.14, 1.62), (0.06, 1.67), (0.04, 1.71), (0.0, 1.74)],
                 segments=18, mat=M['brass'], parent=root)

    save_asset('prop_gacha', root)


def build_sofa():
    """3. Channel-tufted rose-velvet Parisian boutique lounge sofa (1.94 x 0.78 x 0.86m)."""
    clear_scene()
    M = hero_palette()
    root = make_empty('SofaRoot')

    # Tapered champagne-brass legs + beveled walnut base plinth rail
    for sx in (-0.82, 0.82):
        for sy in (-0.28, 0.28):
            create_lathe(f'SofaLeg_{sx}_{sy}', [(0.020, 0.0), (0.032, 0.17)], segments=10, mat=M['brass'], parent=root, loc=(sx, sy, 0.0))
    create_rounded_rect_loft('SofaPlinth', [(0.16, 0.94, 0.36), (0.24, 0.95, 0.37)],
                             corner_r=0.10, seg_per_corner=4, mat=M['walnut'], parent=root)
    create_rounded_rect_loft('SofaBrassStrip', [(0.235, 0.955, 0.375), (0.26, 0.955, 0.375)],
                             corner_r=0.10, seg_per_corner=4, mat=M['brass'], parent=root)

    # Twin plush rose-velvet seat cushions (Z=0.26..0.46)
    for side in (-1, 1):
        create_rounded_rect_loft(f'SeatCushion_{side}',
                                 [(0.26, 0.45, 0.35), (0.30, 0.47, 0.37), (0.43, 0.47, 0.37), (0.465, 0.44, 0.34)],
                                 corner_r=0.10, seg_per_corner=4, mat=M['velvet_rose'], parent=root, loc=(side * 0.465, -0.02, 0.0))

    # 7 vertical scalloped velvet backrest channels curving softly across the back (Y=+0.26)
    for i in range(-3, 4):
        bx = i * 0.245
        bz_top = 0.84 - (abs(i) ** 1.5) * 0.012
        create_rounded_rect_loft(f'BackChannel_{i}',
                                 [(0.42, 0.12, 0.10), (0.48, 0.132, 0.115), (bz_top - 0.05, 0.132, 0.115), (bz_top, 0.11, 0.095)],
                                 corner_r=0.065, seg_per_corner=3, mat=M['velvet_rose'], parent=root, loc=(bx, 0.27, 0.0))

    # Curved wrap-around velvet armrests + cream velvet bolster pillows
    for side in (-1, 1):
        create_rounded_rect_loft(f'ArmRest_{side}',
                                 [(0.26, 0.11, 0.34), (0.32, 0.125, 0.36), (0.64, 0.125, 0.35), (0.68, 0.10, 0.31)],
                                 corner_r=0.075, seg_per_corner=3, mat=M['velvet_rose'], parent=root, loc=(side * 0.86, 0.0, 0.0))
        create_lathe(f'Bolster_{side}', [(0.0, -0.22), (0.082, -0.19), (0.092, 0.0), (0.082, 0.19), (0.0, 0.22)],
                     segments=14, mat=M['velvet_cream'], parent=root, loc=(side * 0.68, 0.04, 0.54), rot=(math.pi * 0.5, 0, side * 0.18))

    save_asset('prop_sofa', root)


def build_planter():
    """4. Fluted Calacatta marble classical urn planter with sculpted Fiddle-Leaf Fig foliage (k===4)."""
    clear_scene()
    M = hero_palette()
    root = make_empty('PlanterRoot')

    # Stepped brass base + classical turned Calacatta marble urn (0..0.56m)
    create_lathe('UrnBaseBrass', [(0.21, 0.0), (0.21, 0.045), (0.185, 0.065)], segments=20, mat=M['brass'], parent=root)
    create_lathe('UrnMarble',
                 [(0.18, 0.06), (0.23, 0.18), (0.275, 0.36), (0.285, 0.49), (0.265, 0.54), (0.235, 0.545)],
                 segments=22, mat=M['marble'], parent=root)
    create_lathe('UrnRimBrass', [(0.275, 0.525), (0.285, 0.55), (0.245, 0.555)], segments=22, mat=M['brass'], parent=root)
    create_lathe('UrnSoil', [(0.225, 0.49), (0.18, 0.525), (0.0, 0.535)], segments=14, mat=M['soil'], parent=root)

    # Sculpted curved woody stems + 18 layered organic Fiddle-Leaf Fig leaves
    stems = [
        [(0.0, 0.0, 0.51), (0.04, 0.03, 0.92), (0.08, 0.05, 1.38)],
        [(0.0, 0.0, 0.51), (-0.06, -0.04, 0.88), (-0.11, -0.08, 1.24)],
        [(0.0, 0.0, 0.51), (0.03, -0.06, 0.82), (0.06, -0.11, 1.12)],
    ]
    for si, pts in enumerate(stems):
        create_tube(f'Stem_{si}', pts, radius=0.015, mat=M['walnut'], parent=root, resolution=3, bevel_res=1)

    for k in range(18):
        a = k * 2.399
        tier = k % 6
        h = 0.72 + tier * 0.145
        rad = 0.30 - tier * 0.025
        lx, ly = math.sin(a) * rad, math.cos(a) * rad
        lm = M['leaf_dark'] if k % 2 == 0 else M['leaf_mid']
        create_sphere(f'FigLeaf_{k}', 0.105, 0.018, 0.22, lm, root,
                      (lx, ly, h), rot=(0.62 - tier * 0.08, 0.0, -a), u_seg=10, v_seg=7)

    save_asset('prop_planter', root)


def render_hero_showcase():
    scene = setup_studio(1280, 640, exposure=0.35)
    link_blend('prop_planter',    (-2.55,  0.0, 0.0))
    link_blend('prop_sofa',       (-0.85,  0.1, 0.0), (0, 0, 0.12))
    link_blend('prop_gacha',      ( 0.95, -0.1, 0.0), (0, 0, -0.12))
    link_blend('prop_photo_wall', ( 2.35,  0.1, 0.0), (0, 0, -0.22))

    cam_d = bpy.data.cameras.new('Cam')
    cam_d.lens = 42
    cam_o = bpy.data.objects.new('Cam', cam_d)
    cam_o.location = Vector((0.0, -7.8, 1.75))
    cam_o.rotation_euler = (Vector((0.0, 0.0, 1.05)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(cam_o)
    scene.camera = cam_o
    out = ROOT / '.local' / 'blender_hero_props_showcase.png'
    scene.render.filepath = str(out)
    bpy.ops.render.render(write_still=True)
    print('Rendered Phase 3 hero props showcase:', out)


if __name__ == '__main__':
    build_photo_wall()
    build_gacha()
    build_sofa()
    build_planter()
    render_hero_showcase()
