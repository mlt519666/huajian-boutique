"""
Generate real 53-bone skinned LOD1 (~9k-11k tris) & LOD2 (~3.5k-4.5k tris) GLBs
for all 5 huajian-boutique characters inside Blender 4.2.3 (zero Windows MAX_PATH bug!).
"""
import os
import sys
import bpy

SCRIPTS_ROOT = r"E:\design\去AI味美工设计（前端、建模等）\blender_scripts"
sys.path.insert(0, SCRIPTS_ROOT)
import build_style_a_characters as base
import build_game_characters as gc

GAME_TEX = gc.GAME_TEX
GAME_OUT = gc.GAME_OUT


def decimate_scene_for_lod(ratio, drop_hair_cards=False):
    for obj in list(bpy.data.objects):
        if obj.type != "MESH":
            continue
        nm = obj.name.lower()
        if drop_hair_cards and "haircard" in nm:
            bpy.data.objects.remove(obj, do_unlink=True)
            continue
        if "eye" in nm or "lash" in nm:
            r = max(0.55, ratio)
        elif "haircard" in nm:
            r = max(0.35, ratio * 0.85)
        else:
            r = ratio
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        mod = obj.modifiers.new("LODDecimate", "DECIMATE")
        mod.decimate_type = "COLLAPSE"
        mod.ratio = r
        bpy.ops.object.modifier_move_to_index(modifier="LODDecimate", index=0)
        bpy.ops.object.modifier_apply(modifier="LODDecimate")


def build_lod_variant(role, suffix, ratio, drop_hair_cards=False):
    def tx(fn):
        return os.path.join(GAME_TEX, fn)

    base.clear_scene()
    is_male = role in ("hero_staff_male", "cust_man_base")
    targets = gc.get_male_targets() if is_male else gc.get_beauty_targets("manager" if role == "hero_staff_female" else "customer")
    target_h = 1.78 if is_male else 1.66
    heel_lift = 0.012 if is_male else (0.040 if role == "hero_cust_qipao" else 0.008)

    skin_file = "skin_male_albedo.jpg" if is_male else ("skin_manager_albedo.jpg" if role == "hero_staff_female" else "skin_customer_albedo.jpg")
    hair_tex = "hair_espresso_albedo.jpg" if role in ("hero_staff_female", "hero_staff_male") else "hair_chestnut_albedo.jpg"
    hair_card_tex = "hair_card_espresso.png" if role in ("hero_staff_female", "hero_staff_male") else "hair_card_chestnut.png"

    mats = {
        "skin": base.make_pbr_mat(f"Skin_{role}", rough=0.46, sheen=0.14, albedo_path=tx(skin_file), double_sided=False),
        "eye": base.make_pbr_mat(f"Eye_{role}", rough=0.04, coat=1.0, albedo_path=tx("eye_style_a.png"), double_sided=False),
        "lash": base.make_pbr_mat(f"Eyelash_{role}", base_color=(0.04, 0.028, 0.022, 1.0), rough=0.42),
        "hair": base.make_pbr_mat("Mat_Hair" if role.startswith("cust_") else f"Hair_{role}", rough=0.40, sheen=0.22,
                                  albedo_path=tx(hair_tex), normal_path=None if drop_hair_cards else tx("hair_strand_normal.jpg"), normal_strength=0.50),
        "hair_card": base.make_pbr_mat("HairCard_Tint" if role.startswith("cust_") else f"HairCard_{role}", rough=0.36, sheen=0.26,
                                       albedo_path=tx(hair_card_tex), normal_path=None if drop_hair_cards else tx("hair_card_normal.jpg"), normal_strength=0.55,
                                       double_sided=True, alpha_mask=True, alpha_cutoff=0.36),
        "linen": base.make_pbr_mat("OatmealLinen", rough=0.78, sheen=0.35, albedo_path=tx("fabric_oatmeal_linen_albedo.jpg")),
        "blouse": base.make_pbr_mat("CreamSilkBlouse", base_color=(0.94, 0.90, 0.83, 1.0), rough=0.32, sheen=0.40),
        "emerald_silk": base.make_pbr_mat("EmeraldSilk", base_color=(0.05, 0.22, 0.16, 1.0), rough=0.26, sheen=0.55),
        "wool": base.make_pbr_mat("TaupeWool", rough=0.82, sheen=0.26, albedo_path=tx("fabric_taupe_wool_albedo.jpg")),
        "leather_dark": base.make_pbr_mat("EspressoLeather", base_color=(0.12, 0.085, 0.068, 1.0), rough=0.30, coat=0.35),
        "leather_brown": base.make_pbr_mat("BurnishedBrownLeather", base_color=(0.28, 0.16, 0.095, 1.0), rough=0.32, coat=0.35),
        "brass": base.make_pbr_mat("BrushedBrass", base_color=(0.82, 0.67, 0.36, 1.0), rough=0.25, metal=0.92),
        "apricot_brocade": base.make_pbr_mat("ApricotSilkBrocade", rough=0.30, sheen=0.55, albedo_path=tx("fabric_apricot_brocade_albedo.jpg")),
        "apricot_piping": base.make_pbr_mat("ApricotSilkPiping", base_color=(0.74, 0.38, 0.27, 1.0), rough=0.26, sheen=0.45),
        "beige_leather": base.make_pbr_mat("BeigeLeather", base_color=(0.82, 0.72, 0.60, 1.0), rough=0.34, coat=0.25),
        "navy_leather": base.make_pbr_mat("NavyTogoCalfskin", rough=0.36, coat=0.20, albedo_path=tx("leather_navy_pebbled_albedo.jpg")),
        "white_shirt": base.make_pbr_mat("WhiteOxfordShirt", base_color=(0.95, 0.94, 0.91, 1.0), rough=0.68, sheen=0.22),
        "caramel_vest": base.make_pbr_mat("CaramelWoolVest", rough=0.80, sheen=0.32, albedo_path=tx("fabric_caramel_vest_albedo.jpg")),
        "charcoal_wool": base.make_pbr_mat("CharcoalWoolTrousers", rough=0.82, sheen=0.24, albedo_path=tx("fabric_charcoal_trousers_albedo.jpg")),
        "top_tint": base.make_pbr_mat("Mat_Top", base_color=(0.88, 0.85, 0.82, 1.0), rough=0.72, sheen=0.28, albedo_path=tx("fabric_neutral_weave_albedo.jpg")),
        "bottom_tint": base.make_pbr_mat("Mat_Bottom", base_color=(0.86, 0.84, 0.82, 1.0), rough=0.78, sheen=0.24, albedo_path=tx("fabric_neutral_weave_albedo.jpg")),
        "accent_tint": base.make_pbr_mat("Mat_Accent", base_color=(0.82, 0.68, 0.44, 1.0), rough=0.38, metal=0.15),
    }

    body_obj, eye_obj, lash_obj, bl_all, vg_data = base.build_body_and_eyes(
        role, targets, target_h, mats["skin"], mats["eye"], mats["lash"], heel_lift=heel_lift
    )
    if is_male or drop_hair_cards:
        bpy.data.objects.remove(lash_obj, do_unlink=True)
        lash_obj = None

    arm_obj = base.build_armature(role, bl_all, vg_data, body_obj)
    base.bind_to_bone(eye_obj, arm_obj, "head")
    if lash_obj:
        base.bind_to_bone(lash_obj, arm_obj, "head")

    hm = base.measure_head(body_obj, eye_obj, arm_obj)
    bag_obj = None

    if role == "hero_staff_female":
        for h_o in base.build_manager_hair(body_obj, hm, mats["hair"], mats["hair_card"], mats["emerald_silk"]):
            base.bind_to_bone(h_o, arm_obj, "head")
        base.build_manager_outfit(body_obj, arm_obj, mats)
        z_ank = arm_obj.data.bones["foot_l"].head_local.z + 0.02
        z_nk = arm_obj.data.bones["neck_01"].head_local.z - 0.02
        wr_l = arm_obj.data.bones["hand_l"].head_local
        wr_r = arm_obj.data.bones["hand_r"].head_local
        sh_z = arm_obj.data.bones["upperarm_l"].head_local.z
        gc.cull_occluded_body_faces(
            body_obj,
            lambda c: (
                (z_ank < c.z < z_nk and abs(c.x) < 0.20 and not (c.y < -0.02 and c.z > sh_z - 0.14 and abs(c.x) < 0.085))
                or (abs(c.x) >= 0.17 and c.z > sh_z - 0.40 and (c - wr_l).length > 0.08 and (c - wr_r).length > 0.08)
            )
        )
    elif role == "hero_staff_male":
        for h_o in gc.build_male_short_hair(body_obj, hm, mats["hair"], mats["hair_card"]):
            base.bind_to_bone(h_o, arm_obj, "head")
        gc.build_male_staff_outfit(body_obj, arm_obj, mats, is_tintable=False)
    elif role == "hero_cust_qipao":
        for h_o in base.build_customer_hair(body_obj, hm, mats["hair"], mats["hair_card"]):
            base.bind_to_bone(h_o, arm_obj, "head")
        bag_obj, _ = base.build_customer_outfit(body_obj, arm_obj, mats)
        z_mc = target_h * 0.295
        z_nk = arm_obj.data.bones["neck_01"].head_local.z - 0.015
        gc.cull_occluded_body_faces(body_obj, lambda c: (z_mc < c.z < z_nk and abs(c.x) < 0.20))
    elif role == "cust_woman_base":
        for h_o in base.build_customer_hair(body_obj, hm, mats["hair"], mats["hair_card"]):
            base.bind_to_bone(h_o, arm_obj, "head")
        gc.build_everyday_woman_outfit(body_obj, arm_obj, mats)
    elif role == "cust_man_base":
        for h_o in gc.build_male_short_hair(body_obj, hm, mats["hair"], mats["hair_card"]):
            base.bind_to_bone(h_o, arm_obj, "head")
        gc.build_male_staff_outfit(body_obj, arm_obj, mats, is_tintable=True)

    decimate_scene_for_lod(ratio, drop_hair_cards=drop_hair_cards)
    gc.create_game_animations(arm_obj, role, bag_obj=bag_obj)
    gc.export_glb_all_anims(os.path.join(GAME_OUT, f"{role}_{suffix}.glb"))


if __name__ == "__main__":
    for role in ("hero_staff_female", "hero_staff_male", "hero_cust_qipao", "cust_woman_base", "cust_man_base"):
        build_lod_variant(role, "lod1", ratio=0.28, drop_hair_cards=False)
        build_lod_variant(role, "lod2", ratio=0.14, drop_hair_cards=True)
    print("ALL 10 SKINNED LOD1 + LOD2 CHARACTER GLBS EXPORTED SUCCESSFULLY!")
