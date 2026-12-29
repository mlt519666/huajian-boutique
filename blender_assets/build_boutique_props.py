"""
Blender 4.2 LTS Phase 2 high-craft boutique & Spring Street prop builder for 《人靠衣装》.
Builds 8 sculpted, PBR-textured glTF 2.0 (.glb) assets + editable .blend sources + AgX studio showcase:
  1. prop_tailor_bench.glb  - Couture sewing & alteration bench + dual drawer pedestals + silk-spool wall cabinet
  2. prop_kiosk.glb         - Curved fluted-emerald & marble luxury self-checkout kiosk
  3. prop_tea_bar.glb       - Fluted emerald & marble fragrance + Italian espresso hospitality bar
  4. prop_mannequin.glb     - Stepped marble podium + anatomically sculpted couture dressmaker's bust
  5. prop_island.glb        - Rounded fluted-oak & Calacatta marble center island display table + brass arch
  6. prop_mirror.glb        - Baroque arched gilded boutique floor mirror with pearl vanity bulbs & marble plinth
  7. prop_streetlamp.glb    - Ornate Parisian cast-iron fluted boulevard lamp post with glowing lantern
  8. prop_bench.glb         - Parisian cast-iron scroll & contoured slatted oak boulevard bench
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
    ROOT, TEX_DIR, BLEND_OUT,
    clear_scene, make_mat, make_empty, shade_smooth, apply_box_uv,
    create_beveled_box, create_lathe, create_tube, create_rounded_rect_loft,
    save_asset, make_boutique_palette, setup_studio, link_blend,
)


def extra_palette():
    M = make_boutique_palette()
    M['chrome'] = make_mat('Mat_Chrome', '#dce2e6', roughness=0.14, metallic=0.92, spec=0.90)
    M['linen'] = make_mat('Mat_Linen', '#efe3cf', roughness=0.72, image_path=TEX_DIR / 'fabric_weave.png', multiply_tint=True, spec=0.25)
    M['ceramic'] = make_mat('Mat_Ceramic', '#fbf7f0', roughness=0.18, spec=0.75)
    M['coffee'] = make_mat('Mat_Coffee', '#6b3e24', roughness=0.14, spec=0.80)
    M['cast_iron'] = make_mat('Mat_CastIron', '#222b29', roughness=0.38, metallic=0.62, spec=0.60)
    M['oak_slat'] = make_mat('Mat_OakSlat', '#ba824d', roughness=0.46, spec=0.44)
    M['thread_colors'] = [
        make_mat('Mat_Thread0', '#c45b52', roughness=0.68),
        make_mat('Mat_Thread1', '#e8b99a', roughness=0.68),
        make_mat('Mat_Thread2', '#649287', roughness=0.68),
        make_mat('Mat_Thread3', '#3b5870', roughness=0.68),
        make_mat('Mat_Thread4', '#d8a85e', roughness=0.68),
        make_mat('Mat_Thread5', '#b57b96', roughness=0.68),
    ]
    return M


def build_tailor_bench():
    """1. Couture sewing & alteration bench + wall spool cabinet (origin at (-3.76, 0, -3.89), top at Z=0.965)."""
    clear_scene()
    M = extra_palette()
    root = make_empty('TailorBenchRoot')

    # Sculpted walnut & brass desk top (2.46 x 1.00m, top surface precisely Z = 0.965!)
    create_rounded_rect_loft(
        'TailorTop',
        [(0.865, 1.21, 0.48), (0.885, 1.23, 0.50), (0.945, 1.23, 0.50), (0.965, 1.21, 0.48)],
        corner_r=0.07, seg_per_corner=4, mat=M['oak_flute'], parent=root, uv_scale_u=3.0
    )
    # Recessed Calacatta marble cutting-surface inlay + brass border
    create_rounded_rect_loft(
        'TailorMarbleInlay',
        [(0.960, 0.92, 0.34), (0.968, 0.91, 0.33)],
        corner_r=0.04, seg_per_corner=3, mat=M['marble'], parent=root
    )
    create_rounded_rect_loft(
        'TailorTopBrass',
        [(0.855, 1.20, 0.47), (0.870, 1.205, 0.475)],
        corner_r=0.06, seg_per_corner=3, mat=M['brass'], parent=root
    )

    # Dual fluted-oak 3-drawer pedestals with sculpted brass cup pulls (x = +/-0.72)
    for side in (-1, 1):
        px = side * 0.72
        create_beveled_box(f'PedKick_{side}', 0.58, 0.80, 0.08, M['brass'], root, (px, 0.02, 0.04), bevel=0.008)
        create_beveled_box(f'PedBody_{side}', 0.60, 0.84, 0.78, M['walnut'], root, (px, 0.02, 0.47), bevel=0.012)
        for j in range(3):
            dz = 0.21 + j * 0.255
            create_beveled_box(f'Drawer_{side}_{j}', 0.54, 0.032, 0.225, M['oak_flute'], root, (px, -0.41, dz), bevel=0.008, uv_scale=1.2)
            # Curved brass drawer pull
            create_tube(f'Pull_{side}_{j}',
                        [(px - 0.07, -0.425, dz), (px - 0.05, -0.46, dz), (px + 0.05, -0.46, dz), (px + 0.07, -0.425, dz)],
                        radius=0.009, mat=M['brass'], parent=root, resolution=3, bevel_res=1)

    # Sculpted rose-velvet pin cushion & folded couture fabric stack on right side of bench
    create_lathe('PinCushionBase', [(0.055, 0.966), (0.062, 0.992), (0.056, 1.002)], segments=14, mat=M['brass'], parent=root, loc=(0.86, -0.16, 0.0))
    create_lathe('PinCushionPad', [(0.054, 0.998), (0.066, 1.028), (0.046, 1.055), (0.0, 1.062)], segments=14, mat=M['velvet_rose'], parent=root, loc=(0.86, -0.16, 0.0))
    for k, tc in enumerate((M['velvet_cream'], M['velvet_rose'], M['emerald'])):
        create_rounded_rect_loft(f'BoltFold_{k}', [(0.966 + k * 0.042, 0.16, 0.12), (1.004 + k * 0.042, 0.155, 0.115)],
                                 corner_r=0.025, seg_per_corner=3, mat=tc, parent=root, loc=(-0.92, -0.12, 0.0))

    # Architectural Couture Spool & Silk-Bolt Wall Cabinet (at Blender Y=+0.97 -> Three.js z=-4.86!)
    wy = 0.97
    create_beveled_box('WallFrame', 2.38, 0.10, 1.92, M['oak_flute'], root, (0.0, wy, 1.98), bevel=0.014, uv_scale=0.9)
    create_beveled_box('WallBack', 2.22, 0.06, 1.66, M['emerald'], root, (0.0, wy - 0.04, 1.94), bevel=0.008)
    create_beveled_box('WallHeader', 2.44, 0.16, 0.34, M['emerald'], root, (0.0, wy - 0.03, 2.74), bevel=0.012)
    create_beveled_box('WallCornice', 2.50, 0.22, 0.045, M['brass'], root, (0.0, wy - 0.05, 2.93), bevel=0.008)
    create_beveled_box('WallTrimMid', 2.42, 0.16, 0.030, M['brass'], root, (0.0, wy - 0.04, 2.56), bevel=0.006)
    for sy in (1.26, 1.83):
        create_beveled_box(f'WallShelf_{sy}', 2.18, 0.36, 0.055, M['walnut'], root, (0.0, wy - 0.17, sy), bevel=0.008)
        create_beveled_box(f'WallShelfRim_{sy}', 2.20, 0.024, 0.026, M['brass'], root, (0.0, wy - 0.35, sy), bevel=0.005)
    # 10 colorful rolled couture fabric bolts (lower shelf) & wooden silk thread spools (upper shelf)
    for j in range(10):
        bx = -0.92 + j * 0.204
        tm = M['thread_colors'][j % len(M['thread_colors'])]
        bh = 0.28 + (j % 3) * 0.055
        create_lathe(f'FabricBolt_{j}', [(0.072, 1.29), (0.076, 1.29 + bh), (0.035, 1.30 + bh)],
                     segments=12, mat=tm, parent=root, loc=(bx, wy - 0.16, 0.0))
        create_lathe(f'SpoolWood_{j}', [(0.052, 1.86), (0.052, 1.885), (0.036, 1.89), (0.036, 2.09), (0.052, 2.095), (0.052, 2.12)],
                     segments=10, mat=M['oak_slat'], parent=root, loc=(bx, wy - 0.16, 0.0))
        create_lathe(f'SpoolThread_{j}', [(0.064, 1.89), (0.068, 1.99), (0.064, 2.09)],
                     segments=12, mat=M['thread_colors'][(j + 2) % len(M['thread_colors'])], parent=root, loc=(bx, wy - 0.16, 0.0))

    save_asset('prop_tailor_bench', root)


def build_kiosk():
    """2. Curved fluted-emerald & Calacatta marble luxury self-checkout kiosk (matches selfTerminal coords!)."""
    clear_scene()
    M = extra_palette()
    root = make_empty('KioskRoot')

    # Stepped cast-iron & brass base kick (0..0.11m)
    create_rounded_rect_loft('KioskBase', [(0.0, 0.35, 0.30), (0.09, 0.34, 0.29)],
                             corner_r=0.07, seg_per_corner=4, mat=M['cast_iron'], parent=root)
    create_rounded_rect_loft('KioskBaseBrass', [(0.09, 0.325, 0.275), (0.125, 0.325, 0.275)],
                             corner_r=0.06, seg_per_corner=4, mat=M['brass'], parent=root)
    # Curved-corner fluted emerald pedestal body (0.12..0.95m)
    create_rounded_rect_loft('KioskBody', [(0.12, 0.31, 0.26), (0.15, 0.32, 0.27), (0.93, 0.32, 0.27), (0.95, 0.31, 0.26)],
                             corner_r=0.07, seg_per_corner=5, mat=M['emerald_flute'], parent=root, uv_scale_u=3.0)
    # Recessed walnut bag-dispenser alcove & brass trim frame on front (-Y = Three.js +Z)
    create_beveled_box('BagFrame', 0.44, 0.03, 0.43, M['brass'], root, (0.0, -0.268, 0.485), bevel=0.006)
    create_beveled_box('BagRecess', 0.39, 0.036, 0.38, M['walnut'], root, (0.0, -0.270, 0.485), bevel=0.005)
    for j in range(3):
        create_beveled_box(f'CarryBag_{j}', 0.31, 0.015, 0.25, M['linen'], root, (0.0, -0.292 - j * 0.014, 0.43 - j * 0.012), bevel=0.004)
    # Curved receipt printer lip
    create_beveled_box('PrinterLip', 0.31, 0.04, 0.06, M['cast_iron'], root, (0.0, -0.272, 0.80), bevel=0.008)
    # Bullnose Calacatta marble counter slab (0.95..1.035m)
    create_rounded_rect_loft('KioskBrassRim', [(0.945, 0.355, 0.32), (0.965, 0.36, 0.325)],
                             corner_r=0.08, seg_per_corner=4, mat=M['brass'], parent=root)
    create_rounded_rect_loft('KioskMarbleDeck', [(0.962, 0.36, 0.325), (0.980, 0.37, 0.335), (1.022, 0.37, 0.335), (1.036, 0.36, 0.325)],
                             corner_r=0.08, seg_per_corner=5, mat=M['marble'], parent=root)
    # Optical barcode scanner well (x=+0.074, Three.js z=+0.129 -> Blender y=-0.129)
    create_beveled_box('ScannerBezel', 0.35, 0.28, 0.024, M['cast_iron'], root, (0.074, -0.129, 1.044), bevel=0.005)
    create_beveled_box('ScannerGlass', 0.30, 0.24, 0.012, M['glass'], root, (0.074, -0.129, 1.055), bevel=0.0)
    # Tilted contactless NFC payment terminal cradle (x=-0.239, Three.js z=+0.167 -> Blender y=-0.167)
    create_beveled_box('NFCStand', 0.145, 0.07, 0.22, M['cast_iron'], root, (-0.239, -0.167, 1.101), rot=(-0.61, 0, 0), bevel=0.01)
    create_beveled_box('NFCTrim', 0.152, 0.02, 0.12, M['brass'], root, (-0.239, -0.188, 1.13), rot=(-0.61, 0, 0), bevel=0.004)
    # Curved brushed-chrome & brass upright screen mast
    create_tube('ScreenMast', [(0.0, 0.195, 1.02), (0.0, 0.20, 1.24), (0.0, 0.16, 1.41)],
                radius=0.044, mat=M['chrome'], parent=root, resolution=4, bevel_res=2)
    # Sculpted chamfered champagne-brass & dark-emerald touchscreen housing (at Three.js z=-0.113 -> Blender y=+0.113, rot.x=-0.146!)
    # Note: in Blender -> glTF, rot_x in Three.js = -rot_x? Wait: let's check coordinate conversion M_CONV!
    # Three.js (x, y, z) = Blender (x, z, -y). Rotating around +X by angle a maps +Y->+Z in Blender (y'=y cos a - z sin a, z'=y sin a + z cos a).
    # In Three.js: y_t = z_b, z_t = -y_b. So rot_x(+a) in Blender maps y_t' = y_t cos a - z_t sin a, z_t' = y_t sin a + z_t cos a -> IDENTICAL rot_x(+a) in Three.js!
    create_beveled_box('ScreenShell', 0.68, 0.078, 0.495, M['cast_iron'], root, (0.0, 0.113, 1.408), rot=(-0.146, 0, 0), bevel=0.016)
    create_beveled_box('ScreenGoldBezel', 0.695, 0.032, 0.51, M['brass'], root, (0.0, 0.126, 1.406), rot=(-0.146, 0, 0), bevel=0.010)
    create_beveled_box('ScreenGlassBg', 0.605, 0.016, 0.418, M['emerald'], root, (0.0, 0.073, 1.402), rot=(-0.146, 0, 0), bevel=0.004)

    save_asset('prop_kiosk', root)


def build_tea_bar():
    """3. Luxury fluted-emerald & marble boutique fragrance + Italian espresso hospitality bar (k===12)."""
    clear_scene()
    M = extra_palette()
    root = make_empty('TeaBarRoot')

    # Stepped brass kickplate & rounded fluted-emerald counter body (0.88 x 0.70 x 1.02m)
    create_rounded_rect_loft('TeaKick', [(0.0, 0.43, 0.34), (0.085, 0.425, 0.335)],
                             corner_r=0.09, seg_per_corner=4, mat=M['brass'], parent=root)
    create_rounded_rect_loft('TeaBody', [(0.085, 0.415, 0.325), (0.11, 0.425, 0.335), (0.935, 0.425, 0.335), (0.955, 0.415, 0.325)],
                             corner_r=0.09, seg_per_corner=5, mat=M['emerald_flute'], parent=root, uv_scale_u=3.2)
    create_rounded_rect_loft('TeaBrassRim', [(0.950, 0.445, 0.355), (0.970, 0.45, 0.36)],
                             corner_r=0.09, seg_per_corner=4, mat=M['brass'], parent=root)
    create_rounded_rect_loft('TeaMarbleTop', [(0.968, 0.445, 0.355), (0.985, 0.455, 0.365), (1.015, 0.455, 0.365), (1.028, 0.445, 0.355)],
                             corner_r=0.09, seg_per_corner=5, mat=M['marble'], parent=root)

    # Sculpted Italian brushed-chrome & emerald espresso machine at (-0.18, +0.08, 1.03)
    ex, ey = -0.18, 0.08
    create_beveled_box('EspressoBase', 0.33, 0.28, 0.055, M['chrome'], root, (ex, ey - 0.03, 1.055), bevel=0.008)
    create_beveled_box('EspressoBody', 0.32, 0.24, 0.34, M['emerald'], root, (ex, ey + 0.02, 1.24), bevel=0.016)
    create_beveled_box('EspressoTop', 0.34, 0.26, 0.04, M['brass'], root, (ex, ey + 0.02, 1.42), bevel=0.01)
    # Brushed-chrome group head + portafilter + dual pressure gauges
    create_beveled_box('GroupHead', 0.26, 0.11, 0.065, M['chrome'], root, (ex, ey - 0.13, 1.27), bevel=0.01)
    create_lathe('PortafilterCup', [(0.034, 1.19), (0.038, 1.235)], segments=12, mat=M['chrome'], parent=root, loc=(ex, ey - 0.15, 0.0))
    create_tube('PortafilterHandle', [(ex, ey - 0.16, 1.21), (ex + 0.03, ey - 0.26, 1.20)], radius=0.012, mat=M['walnut'], parent=root, resolution=2, bevel_res=1)
    for gx in (-0.075, 0.075):
        create_lathe(f'Gauge_{gx}', [(0.024, 0.0), (0.024, 0.016), (0.019, 0.019)], segments=12, mat=M['lamp'], parent=root,
                     loc=(ex + gx, ey - 0.105, 1.335), rot=(math.pi * 0.5, 0, 0))
    create_tube('SteamWand', [(ex + 0.11, ey - 0.10, 1.26), (ex + 0.14, ey - 0.15, 1.16)], radius=0.007, mat=M['chrome'], parent=root, resolution=3, bevel_res=1)

    # Porcelain espresso cup & saucer at (+0.18, -0.08, 1.03) -> matches Three.js (0.18, y, +0.08) steam puffs!
    cx, cy = 0.18, -0.08
    create_lathe('Saucer', [(0.055, 1.028), (0.115, 1.045), (0.112, 1.052), (0.055, 1.038)], segments=16, mat=M['ceramic'], parent=root, loc=(cx, cy, 0.0))
    create_lathe('TeaCup', [(0.042, 1.038), (0.064, 1.075), (0.072, 1.132), (0.066, 1.135)], segments=16, mat=M['ceramic'], parent=root, loc=(cx, cy, 0.0))
    create_lathe('CoffeeTop', [(0.062, 1.124), (0.062, 1.128)], segments=14, mat=M['coffee'], parent=root, loc=(cx, cy, 0.0))
    create_tube('CupHandle', [(cx + 0.065, cy, 1.115), (cx + 0.105, cy, 1.10), (cx + 0.095, cy, 1.065), (cx + 0.055, cy, 1.06)],
                radius=0.008, mat=M['brass'], parent=root, resolution=3, bevel_res=1)

    # Sculpted crystal boutique aroma diffuser bottle with wooden fragrance reeds at (+0.23, +0.13, 1.03)
    dx, dy = 0.23, 0.13
    create_lathe('DiffuserBottle', [(0.048, 1.028), (0.064, 1.065), (0.064, 1.155), (0.036, 1.185), (0.024, 1.205)],
                 segments=10, mat=M['brass'], parent=root, loc=(dx, dy, 0.0))
    for k in range(5):
        a = k * 2.0 * math.pi / 5.0
        create_tube(f'Reed_{k}', [(dx, dy, 1.19), (dx + math.cos(a) * 0.065, dy + math.sin(a) * 0.065, 1.33)],
                    radius=0.004, mat=M['walnut'], parent=root, resolution=2, bevel_res=1)

    save_asset('prop_tea_bar', root)


def build_mannequin():
    """4. Stepped Calacatta marble podium & anatomically sculpted couture dressmaker's bust (k===7)."""
    clear_scene()
    M = extra_palette()
    root = make_empty('MannequinRoot')

    # Stepped circular Calacatta marble & brushed-brass museum podium (0..0.26m)
    create_lathe('PodiumWalnutBase', [(0.47, 0.0), (0.47, 0.05), (0.455, 0.065)], segments=28, mat=M['walnut'], parent=root)
    create_lathe('PodiumMarble', [(0.455, 0.06), (0.455, 0.215), (0.44, 0.23)], segments=28, mat=M['marble'], parent=root)
    create_lathe('PodiumBrassRing', [(0.465, 0.205), (0.465, 0.235), (0.43, 0.242)], segments=28, mat=M['brass'], parent=root)
    create_lathe('PodiumTopDeck', [(0.425, 0.238), (0.425, 0.262), (0.415, 0.268)], segments=28, mat=M['velvet_cream'], parent=root)

    # Turned champagne-brass telescopic pole & sculptural base collar (0.26..1.04m)
    create_lathe('PoleBase', [(0.11, 0.265), (0.085, 0.30), (0.048, 0.33), (0.026, 0.36)], segments=18, mat=M['brass'], parent=root)
    create_lathe('PoleShaft', [(0.024, 0.35), (0.022, 0.72), (0.036, 0.745), (0.022, 0.77), (0.020, 1.04)], segments=16, mat=M['brass'], parent=root)

    # Anatomically sculpted linen-wrapped couture dressmaker's bust (Z = 1.00..1.60m, tailored elliptic cross-section!)
    bust_rings = [
        (1.01, 0.135, 0.105, 0.004),
        (1.09, 0.158, 0.120, 0.006),
        (1.18, 0.138, 0.104, 0.002),
        (1.25, 0.114, 0.088, 0.000),  # cinched couture waist
        (1.36, 0.146, 0.115, -0.012), # sculpted bust contour
        (1.45, 0.158, 0.106, -0.004),
        (1.52, 0.154, 0.088, 0.000),  # graceful shoulder line
        (1.57, 0.095, 0.068, 0.002),
        (1.60, 0.050, 0.048, 0.002),
    ]
    mesh = bpy.data.meshes.new('CoutureBust')
    bm = bmesh.new()
    segs = 22
    ring_verts = []
    for z, rx, ry, yo in bust_rings:
        rv = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            rv.append(bm.verts.new((math.cos(a) * rx, yo + math.sin(a) * ry, z)))
        ring_verts.append(rv)
    uv_lay = bm.loops.layers.uv.verify()
    for r in range(len(ring_verts) - 1):
        a, b = ring_verts[r], ring_verts[r + 1]
        v0, v1 = r / (len(ring_verts) - 1), (r + 1) / (len(ring_verts) - 1)
        for s in range(segs):
            sn = (s + 1) % segs
            f = bm.faces.new((a[s], a[sn], b[sn], b[s]))
            f.loops[0][uv_lay].uv = (s / segs, v0)
            f.loops[1][uv_lay].uv = ((s + 1) / segs, v0)
            f.loops[2][uv_lay].uv = ((s + 1) / segs, v1)
            f.loops[3][uv_lay].uv = (s / segs, v1)
    bm.faces.new(list(reversed(ring_verts[0])))
    bm.faces.new(list(ring_verts[-1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    bust_obj = bpy.data.objects.new('CoutureBust', mesh)
    bpy.context.collection.objects.link(bust_obj)
    bust_obj.data.materials.append(M['linen'])
    bust_obj.parent = root
    shade_smooth(bust_obj, True)

    # Turned walnut & brass neck finial crowning the dressmaker's bust
    create_lathe('NeckFinial', [(0.054, 1.595), (0.044, 1.625), (0.026, 1.645), (0.042, 1.675), (0.028, 1.705), (0.0, 1.72)],
                 segments=16, mat=M['brass'], parent=root)

    save_asset('prop_mannequin', root)


def build_island():
    """5. Rounded fluted-oak & Calacatta marble center island display table + brass feature arch (k===6)."""
    clear_scene()
    M = extra_palette()
    root = make_empty('IslandRoot')

    # Recessed brushed-brass base kick (0..0.09m)
    create_rounded_rect_loft('IslandKick', [(0.0, 0.92, 0.36), (0.085, 0.91, 0.35)],
                             corner_r=0.22, seg_per_corner=5, mat=M['brass'], parent=root)
    # Sculpted curved-corner fluted oak table body (0.085..0.82m)
    create_rounded_rect_loft('IslandBody', [(0.085, 0.94, 0.37), (0.115, 0.96, 0.39), (0.80, 0.96, 0.39), (0.82, 0.94, 0.37)],
                             corner_r=0.24, seg_per_corner=6, mat=M['oak_flute'], parent=root, uv_scale_u=4.8)
    # Recessed brass trim band & thick bullnose Calacatta marble top (top precisely Z = 0.90m!)
    create_rounded_rect_loft('IslandBrassRim', [(0.818, 0.985, 0.41), (0.840, 0.99, 0.415)],
                             corner_r=0.24, seg_per_corner=5, mat=M['brass'], parent=root)
    create_rounded_rect_loft('IslandMarbleTop', [(0.838, 0.975, 0.40), (0.855, 0.995, 0.42), (0.888, 0.995, 0.42), (0.902, 0.975, 0.40)],
                             corner_r=0.24, seg_per_corner=6, mat=M['marble'], parent=root, uv_scale_u=2.0)
    # Sculpted brushed-brass center display arch frame (matches hanging topG at y=1.54 and price tag at y=1.86!)
    arch_pts = [
        (-0.24, 0.0, 0.90),
        (-0.24, 0.0, 1.56),
        (-0.20, 0.0, 1.69),
        (0.0,   0.0, 1.72),
        (0.20,  0.0, 1.69),
        (0.24,  0.0, 1.56),
        (0.24,  0.0, 0.90),
    ]
    create_tube('IslandArch', arch_pts, radius=0.017, mat=M['brass'], parent=root, resolution=5, bevel_res=2)
    create_tube('IslandCrossBar', [(-0.24, 0.0, 1.65), (0.0, 0.0, 1.65), (0.24, 0.0, 1.65)],
                radius=0.013, mat=M['brass'], parent=root, resolution=2, bevel_res=2)
    for side in (-1, 1):
        create_lathe(f'IslandArchFoot_{side}', [(0.042, 0.90), (0.036, 0.93), (0.022, 0.955)],
                     segments=12, mat=M['brass'], parent=root, loc=(side * 0.24, 0.0, 0.0))

    save_asset('prop_island', root)


def build_mirror():
    """6. Baroque arched gilded boutique floor mirror with pearl vanity bulbs & marble plinth (k===10)."""
    clear_scene()
    M = extra_palette()
    root = make_empty('MirrorRoot')

    # Beveled Calacatta marble & walnut base plinth
    create_rounded_rect_loft('MirrorPlinth', [(0.0, 0.40, 0.22), (0.02, 0.41, 0.23), (0.095, 0.41, 0.23), (0.11, 0.39, 0.21)],
                             corner_r=0.08, seg_per_corner=4, mat=M['marble'], parent=root)
    create_rounded_rect_loft('MirrorPlinthBrass', [(0.105, 0.38, 0.19), (0.125, 0.38, 0.19)],
                             corner_r=0.07, seg_per_corner=4, mat=M['brass'], parent=root)

    # Continuous sculpted arched gilded brass frame (clean U-arch seated directly into the brass plinth collar!)
    arch_pts = [(-0.35, 0.0, 0.11), (-0.35, 0.0, 0.85), (-0.35, 0.0, 1.56)]
    for k in range(1, 12):
        a = math.pi - (math.pi * k / 12.0)
        arch_pts.append((math.cos(a) * 0.35, 0.0, 1.56 + math.sin(a) * 0.36))
    arch_pts.extend([(0.35, 0.0, 1.56), (0.35, 0.0, 0.85), (0.35, 0.0, 0.11)])
    create_tube('MirrorGildedArch', arch_pts, radius=0.036, mat=M['brass'], parent=root, resolution=4, bevel_res=2)

    # Baroque crown medallion crest atop the mirror arch
    create_lathe('MirrorCrest', [(0.0, 1.94), (0.055, 1.97), (0.040, 2.02), (0.015, 2.06), (0.0, 2.08)],
                 segments=12, mat=M['brass'], parent=root)

    # Arched mirror glass face & walnut backing
    m_mesh = bpy.data.meshes.new('MirrorGlass')
    bm = bmesh.new()
    prof = [(-0.325, -0.018, 0.14), (0.325, -0.018, 0.14), (0.325, -0.018, 1.56)]
    for k in range(1, 12):
        a = math.pi * k / 12.0
        prof.append((math.cos(a) * 0.325, -0.018, 1.56 + math.sin(a) * 0.335))
    prof.append((-0.325, -0.018, 1.56))
    verts = [bm.verts.new(p) for p in prof]
    bm.faces.new(verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, 1.0)
    bm.to_mesh(m_mesh)
    bm.free()
    m_obj = bpy.data.objects.new('MirrorGlass', m_mesh)
    bpy.context.collection.objects.link(m_obj)
    m_obj.data.materials.append(M['mirror'])
    m_obj.parent = root
    shade_smooth(m_obj, False)

    create_beveled_box('MirrorBack', 0.65, 0.025, 1.44, M['walnut'], root, (0.0, 0.02, 0.86), bevel=0.006)
    # 9 warm pearl vanity bulbs tracing the gilded frame
    bulb_pts = [(-0.33, -0.038, 0.55), (-0.33, -0.038, 1.05), (-0.33, -0.038, 1.52),
                (-0.22, -0.038, 1.80), (0.0, -0.038, 1.89), (0.22, -0.038, 1.80),
                (0.33, -0.038, 1.52), (0.33, -0.038, 1.05), (0.33, -0.038, 0.55)]
    for i, bp in enumerate(bulb_pts):
        create_lathe(f'VanityBulb_{i}', [(0.0, -0.022), (0.022, 0.0), (0.0, 0.022)],
                     segments=10, mat=M['lamp'], parent=root, loc=bp)
    # Sleek walnut & brass A-frame rear easel legs
    for side in (-1, 1):
        create_tube(f'EaselLeg_{side}', [(side * 0.25, 0.03, 1.04), (side * 0.25, 0.19, 0.11)],
                    radius=0.018, mat=M['walnut'], parent=root, resolution=2, bevel_res=1)

    save_asset('prop_mirror', root)


def build_streetlamp():
    """7. Ornate Parisian cast-iron fluted boulevard lamp post with twin scroll arms & glowing lantern."""
    clear_scene()
    M = extra_palette()
    root = make_empty('StreetLampRoot')

    # Stepped octagonal Parisian cast-iron base & fluted tapered post (0..3.35m)
    create_lathe('LampPlinth',
                 [(0.22, 0.0), (0.22, 0.16), (0.17, 0.22), (0.15, 0.58), (0.11, 0.66), (0.075, 0.78)],
                 segments=8, mat=M['cast_iron'], parent=root)
    create_lathe('LampCollar', [(0.095, 0.63), (0.095, 0.68)], segments=12, mat=M['brass'], parent=root)
    create_lathe('LampPost',
                 [(0.070, 0.76), (0.056, 2.20), (0.048, 3.15), (0.082, 3.24), (0.068, 3.32)],
                 segments=12, mat=M['cast_iron'], parent=root)
    # Ornate hexagonal Parisian street lantern crown + glowing frosted glass + brass spire finial
    create_lathe('LanternBase', [(0.065, 3.30), (0.145, 3.36), (0.165, 3.39)], segments=6, mat=M['brass'], parent=root)
    create_lathe('LanternGlass', [(0.14, 3.39), (0.185, 3.60), (0.195, 3.74)], segments=6, mat=M['lamp'], parent=root)
    create_lathe('LanternRoof', [(0.23, 3.74), (0.16, 3.85), (0.05, 3.94), (0.0, 4.02)], segments=6, mat=M['cast_iron'], parent=root)
    # Decorative S-scroll wrought-iron cross-bar brackets
    for side in (-1, 1):
        create_tube(f'LampScroll_{side}',
                    [(side * 0.05, 0.0, 2.88), (side * 0.24, 0.0, 2.98), (side * 0.28, 0.0, 3.16), (side * 0.06, 0.0, 3.22)],
                    radius=0.014, mat=M['brass'], parent=root, resolution=4, bevel_res=1)

    save_asset('prop_streetlamp', root)


def build_bench():
    """8. Parisian cast-iron scroll & contoured slatted oak boulevard bench (1.44 x 0.56 x 0.84m)."""
    clear_scene()
    M = extra_palette()
    root = make_empty('BenchRoot')

    # 3 contoured warm oak seat slats + 3 reclined backrest slats
    for i, (sy, sz) in enumerate(((-0.14, 0.42), (0.0, 0.405), (0.14, 0.415))):
        create_beveled_box(f'SeatSlat_{i}', 1.44, 0.11, 0.036, M['oak_slat'], root, (0.0, sy, sz), rot=(0.06 if i == 0 else -0.04, 0, 0), bevel=0.008)
    for i, (sy, sz) in enumerate(((0.22, 0.57), (0.25, 0.70), (0.28, 0.82))):
        create_beveled_box(f'BackSlat_{i}', 1.44, 0.036, 0.095, M['oak_slat'], root, (0.0, sy, sz), rot=(-0.22, 0, 0), bevel=0.008)

    # Ornate curved cast-iron Parisian side frames & scrolled armrests
    for side in (-1, 1):
        sx = side * 0.62
        create_tube(f'BenchLegF_{side}', [(sx, -0.22, 0.0), (sx, -0.18, 0.36), (sx, -0.18, 0.62), (sx, 0.24, 0.62)],
                    radius=0.022, mat=M['cast_iron'], parent=root, resolution=4, bevel_res=1)
        create_tube(f'BenchLegB_{side}', [(sx, 0.24, 0.0), (sx, 0.18, 0.38), (sx, 0.22, 0.58), (sx, 0.29, 0.84)],
                    radius=0.022, mat=M['cast_iron'], parent=root, resolution=4, bevel_res=1)
        create_tube(f'BenchRail_{side}', [(sx, -0.18, 0.38), (sx, 0.0, 0.37), (sx, 0.18, 0.38)],
                    radius=0.020, mat=M['cast_iron'], parent=root, resolution=3, bevel_res=1)
        # Brass scroll boss accent
        create_lathe(f'ArmBoss_{side}', [(0.028, -0.02), (0.028, 0.02)], segments=10, mat=M['brass'], parent=root,
                     loc=(sx, -0.19, 0.62), rot=(0, math.pi * 0.5, 0))

    save_asset('prop_bench', root)


def render_props_showcase():
    scene = setup_studio(1280, 640, exposure=0.35)
    link_blend('prop_tailor_bench', (-3.45,  0.45, 0.0), (0, 0, 0.18))
    link_blend('prop_island',       (-0.85, -0.30, 0.0), (0, 0, 0.08))
    link_blend('prop_mannequin',    ( 0.65, -0.25, 0.0), (0, 0, -0.15))
    link_blend('prop_kiosk',        ( 1.65, -0.25, 0.0), (0, 0, -0.18))
    link_blend('prop_tea_bar',      ( 2.68, -0.20, 0.0), (0, 0, -0.22))
    link_blend('prop_mirror',       ( 3.72,  0.15, 0.0), (0, 0, -0.30))
    link_blend('prop_streetlamp',   (-4.85,  0.10, 0.0), (0, 0, 0.0))
    link_blend('prop_bench',        ( 4.85,  0.20, 0.0), (0, 0, -0.35))

    cam_d = bpy.data.cameras.new('Cam')
    cam_d.lens = 38
    cam_o = bpy.data.objects.new('Cam', cam_d)
    cam_o.location = Vector((0.0, -11.4, 2.35))
    cam_o.rotation_euler = (Vector((0.0, 0.0, 1.55)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(cam_o)
    scene.camera = cam_o
    out = ROOT / '.local' / 'blender_props_showcase.png'
    scene.render.filepath = str(out)
    bpy.ops.render.render(write_still=True)
    print('Rendered Phase 2 boutique props showcase:', out)


if __name__ == '__main__':
    build_tailor_bench()
    build_kiosk()
    build_tea_bar()
    build_mannequin()
    build_island()
    build_mirror()
    build_streetlamp()
    build_bench()
    render_props_showcase()
