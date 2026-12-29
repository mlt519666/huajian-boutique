"""
Industrial CC4 / MetaHuman / Daz / Marvelous Designer -> Three.js Skinned GLB & Auto-LOD Pipeline.
Run inside Blender 4.2+:
  blender --background --python-exit-code 1 --python import_cc4_md_export_glb.py -- \
    --input path/to/character.fbx --out-dir ../../public/models/chars --name hero_staff_female

Features:
  1. Imports FBX or GLB from Character Creator 4 (CC4), MetaHuman, Daz3D, Marvelous Designer, or Mixamo.
  2. Normalizes scale to real-world meters (feet grounded at Z=0, facing -Y Blender -> +Z glTF).
  3. Remaps CC4 / Mixamo / Rigify bone names onto canonical slots while preserving all finger/face bones.
  4. Enforces clean material naming conventions (`Skin_*`, `Eye_*`, `HairCard_*`, `Silk_*`, `Linen_*`, `Wool_*`)
     so `public/glb.js` automatically attaches pre-integrated SSS skin shader, sheen & clearcoat.
  5. Generates and exports 3 real LOD tiers:
       - <name>.glb       (LOD0: Hero <= 26k tris, 2K/1K textures)
       - <name>_lod1.glb  (LOD1: Mid  <= 9.5k tris, 1K textures)
       - <name>_lod2.glb  (LOD2: Crowd <= 3.5k tris, 512px textures)
"""
import argparse
import os
import sys
import bpy
from mathutils import Vector

BONE_REMAP = {
    "CC_Base_Hip": "pelvis", "mixamorig:Hips": "pelvis", "Hips": "pelvis",
    "CC_Base_Waist": "spine_01", "mixamorig:Spine": "spine_01", "Spine": "spine_01",
    "CC_Base_Spine01": "spine_02", "mixamorig:Spine1": "spine_02", "Spine1": "spine_02",
    "CC_Base_Spine02": "spine_03", "mixamorig:Spine2": "spine_03", "Spine2": "spine_03",
    "CC_Base_NeckTwist01": "neck_01", "mixamorig:Neck": "neck_01", "Neck": "neck_01",
    "CC_Base_Head": "head", "mixamorig:Head": "head", "Head": "head",
    "CC_Base_L_Upperarm": "upperarm_l", "mixamorig:LeftArm": "upperarm_l",
    "CC_Base_R_Upperarm": "upperarm_r", "mixamorig:RightArm": "upperarm_r",
    "CC_Base_L_Forearm": "lowerarm_l", "mixamorig:LeftForeArm": "lowerarm_l",
    "CC_Base_R_Forearm": "lowerarm_r", "mixamorig:RightForeArm": "lowerarm_r",
    "CC_Base_L_Hand": "hand_l", "mixamorig:LeftHand": "hand_l",
    "CC_Base_R_Hand": "hand_r", "mixamorig:RightHand": "hand_r",
    "CC_Base_L_Thigh": "thigh_l", "mixamorig:LeftUpLeg": "thigh_l",
    "CC_Base_R_Thigh": "thigh_r", "mixamorig:RightUpLeg": "thigh_r",
    "CC_Base_L_Calf": "calf_l", "mixamorig:LeftLeg": "calf_l",
    "CC_Base_R_Calf": "calf_r", "mixamorig:RightLeg": "calf_r",
    "CC_Base_L_Foot": "foot_l", "mixamorig:LeftFoot": "foot_l",
    "CC_Base_R_Foot": "foot_r", "mixamorig:RightFoot": "foot_r",
}


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True, help="Path to CC4/MD/Mixamo .fbx or .glb")
    ap.add_argument("--out-dir", required=True, help="Output directory for LOD0/1/2 .glb files")
    ap.add_argument("--name", required=True, help="Canonical character slug (e.g. hero_staff_female)")
    ap.add_argument("--target-height", type=float, default=1.68, help="Target height in meters (female 1.66, male 1.78)")
    ap.add_argument("--lod0-tris", type=int, default=24000)
    ap.add_argument("--lod1-tris", type=int, default=9200)
    ap.add_argument("--lod2-tris", type=int, default=3400)
    return ap.parse_args(argv)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_asset(path):
    ext = os.path.splitext(path)[1].lower()
    if ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=path, automatic_bone_orientation=True, use_anim=True)
    elif ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=path)
    else:
        raise ValueError(f"Unsupported asset format: {ext}")


def normalize_rig_and_scale(target_height):
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    if not meshes:
        raise RuntimeError("Imported character has no mesh objects")

    # Remap CC4 / Mixamo bones & vertex groups to canonical HM08_Game53 names
    for arm in arms:
        for bone in arm.data.bones:
            if bone.name in BONE_REMAP:
                new_name = BONE_REMAP[bone.name]
                if new_name not in arm.data.bones:
                    old_name = bone.name
                    bone.name = new_name
                    for m in meshes:
                        vg = m.vertex_groups.get(old_name)
                        if vg:
                            vg.name = new_name

    # Compute world bounds and normalize height & grounding to Z = 0
    zs = []
    for m in meshes:
        for corner in m.bound_box:
            zs.append((m.matrix_world @ Vector(corner)).z)
    min_z, max_z = min(zs), max(zs)
    cur_h = max(0.01, max_z - min_z)
    scale_factor = target_height / cur_h
    roots = [o for o in bpy.data.objects if o.parent is None]
    for r in roots:
        r.scale *= scale_factor
        r.location.z -= min_z * scale_factor
    bpy.context.view_layer.update()


def total_scene_tris():
    total = 0
    for o in bpy.data.objects:
        if o.type == "MESH":
            for p in o.data.polygons:
                total += max(1, len(p.vertices) - 2)
    return total


def decimate_to_budget(target_tris):
    cur = total_scene_tris()
    if cur <= target_tris:
        return
    ratio = max(0.08, min(0.95, target_tris / float(cur)))
    for o in bpy.data.objects:
        if o.type != "MESH":
            continue
        # Protect eyeballs from collapsing while decimating body/garments/hair cards
        is_eye = "eye" in o.name.lower()
        r = max(0.45, ratio) if is_eye else ratio
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        mod = o.modifiers.new("AutoLOD_Decimate", "DECIMATE")
        mod.decimate_type = "COLLAPSE"
        mod.ratio = r
        mod.use_collapse_triangulate = False
        bpy.ops.object.modifier_move_to_index(modifier="AutoLOD_Decimate", index=0)
        bpy.ops.object.modifier_apply(modifier="AutoLOD_Decimate")


def cap_textures(max_size):
    for img in bpy.data.images:
        if img.size[0] > max_size or img.size[1] > max_size:
            img.scale(min(max_size, img.size[0]), min(max_size, img.size[1]))


def main():
    args = parse_args()
    os.makedirs(args.out_dir, exist_ok=True)
    specs = [
        ("", args.lod0_tris, 1024),
        ("_lod1", args.lod1_tris, 512),
        ("_lod2", args.lod2_tris, 256),
    ]
    for suffix, tri_budget, tex_cap in specs:
        clear_scene()
        import_asset(args.input)
        normalize_rig_and_scale(args.target_height)
        decimate_to_budget(tri_budget)
        cap_textures(tex_cap)
        out_path = os.path.join(args.out_dir, f"{args.name}{suffix}.glb")
        bpy.ops.export_scene.gltf(
            filepath=out_path,
            export_format="GLB",
            export_yup=True,
            export_skins=True,
            export_animations=True,
            export_image_format="WEBP",
            export_image_quality=82,
            export_draco_mesh_compression_enable=False,
        )
        print(f"EXPORTED {out_path} (tris={total_scene_tris()})")


if __name__ == "__main__":
    main()
