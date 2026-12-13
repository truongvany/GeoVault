"""
GeoVault — Blender 4/5 Headless Chest Tiers & Held Tools Sculptor (`build_props_m11.py`).
Builds & exports 3 Chest Tiers (`public/models/chests/`) and 5 Held Tools (`public/models/tools/`):

Chests (origin at bottom-center (0, 0, 0), +Y up in glTF, front clasp facing +Z in glTF / -Y in Blender):
  1. common.glb  — Rương Gỗ Khảm Đồng Thường (Ironwood planks, 3 riveted bronze straps, brass clasp)
  2. rare.glb    — Rương Đồng Chạm Hoa Văn Hiếm (Cast bronze, jade verdigris patina panels, gold trim & jade cabochon)
  3. royal.glb   — Rương Hoàng Gia Long Phụng (Imperial crimson lacquer, gilded gold crest & dragon curls, 14-ray sun & jade gem)

Held Tools (glTF +Y up, -Z forward away from camera = Blender +Y):
  1. pickaxe.glb      — Cuốc Địa Chất Khảo Cổ (Turned wood handle, leather grip, bolted collar, beveled pick + chisel, core gem)
  2. trowel_brush.glb — Bộ Bay & Chổi Khảo Cổ (Pointed leaf steel trowel with S-neck + soft conservation brush)
  3. radar.glb        — Máy Dò Radar GPR Cầm Tay (Beveled chassis, brass rails, recessed screen, live LED bar, twin copper coils)
  4. flashlight.glb   — Đèn Pin Khảo Cổ Thân Kim Loại (Machined metal barrel, cooling fins, crenellated bezel, glowing front lens)
  5. bomb.glb         — Khối Thuốc Nổ / Bom Địa Chấn Thực Địa (Ribbed demolition canister, steel caps, glowing charge ring & top LED)

Guardrails:
  - Every exported `.glb` strictly < 2,500 triangles and < 150 KB (`153,600` bytes).
  - Meaningful mesh names preserved for runtime tier/variant/LED material tinting in Three.js.
"""

import math
import os
import bpy
import bmesh

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
CHESTS_DIR = os.path.join(ROOT_DIR, "public", "models", "chests")
TOOLS_DIR = os.path.join(ROOT_DIR, "public", "models", "tools")
os.makedirs(CHESTS_DIR, exist_ok=True)
os.makedirs(TOOLS_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, metallic=0.0, roughness=0.45, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and emission_strength > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def palette():
    return {
        # Heritage woods & leathers
        "ironwood": make_mat("Ironwood", (0.28, 0.15, 0.07), metallic=0.06, roughness=0.72),
        "ironwood_dark": make_mat("IronwoodDark", (0.17, 0.08, 0.035), metallic=0.05, roughness=0.78),
        "walnut": make_mat("Walnut", (0.26, 0.13, 0.06), metallic=0.05, roughness=0.66),
        "cedar": make_mat("Cedar", (0.44, 0.22, 0.09), metallic=0.04, roughness=0.64),
        "leather": make_mat("Leather", (0.14, 0.07, 0.035), metallic=0.04, roughness=0.84),
        "bristle": make_mat("Bristle", (0.76, 0.62, 0.38), metallic=0.02, roughness=0.90),
        "bristle_dark": make_mat("BristleDark", (0.58, 0.44, 0.24), metallic=0.02, roughness=0.92),
        # Metals & patinas
        "bronze": make_mat("Bronze", (0.56, 0.39, 0.16), metallic=0.86, roughness=0.32),
        "bronze_dark": make_mat("BronzeDark", (0.30, 0.20, 0.08), metallic=0.82, roughness=0.40),
        "brass": make_mat("Brass", (0.76, 0.56, 0.24), metallic=0.88, roughness=0.25),
        "copper": make_mat("Copper", (0.78, 0.40, 0.16), metallic=0.90, roughness=0.24),
        "gold": make_mat("Gold", (0.94, 0.72, 0.20), metallic=0.95, roughness=0.18),
        "gold_glow": make_mat(
            "GoldGlow",
            (0.98, 0.84, 0.40),
            metallic=0.88,
            roughness=0.18,
            emission=(0.95, 0.68, 0.14),
            emission_strength=0.85,
        ),
        "patina": make_mat("Patina", (0.14, 0.36, 0.30), metallic=0.52, roughness=0.44),
        "steel": make_mat("Steel", (0.78, 0.82, 0.86), metallic=0.90, roughness=0.22),
        "dark_iron": make_mat("DarkIron", (0.15, 0.17, 0.20), metallic=0.82, roughness=0.42),
        "slate_metal": make_mat("SlateMetal", (0.11, 0.14, 0.19), metallic=0.62, roughness=0.38),
        "screen_dark": make_mat("ScreenDark", (0.04, 0.06, 0.10), metallic=0.20, roughness=0.14),
        # Lacquers, gems & emissives
        "crimson_lacquer": make_mat("CrimsonLacquer", (0.44, 0.05, 0.06), metallic=0.18, roughness=0.18),
        "crimson_deep": make_mat("CrimsonDeep", (0.24, 0.02, 0.03), metallic=0.14, roughness=0.24),
        "jade_glow": make_mat(
            "JadeGlow",
            (0.24, 0.86, 0.74),
            metallic=0.15,
            roughness=0.14,
            emission=(0.12, 0.78, 0.65),
            emission_strength=1.4,
        ),
        "cyan_led": make_mat(
            "CyanLed",
            (0.18, 0.84, 0.96),
            metallic=0.10,
            roughness=0.15,
            emission=(0.14, 0.82, 0.96),
            emission_strength=1.3,
        ),
        "bomb_red": make_mat("BombRed", (0.68, 0.10, 0.10), metallic=0.55, roughness=0.36),
        "bomb_led": make_mat(
            "BombLed",
            (0.96, 0.32, 0.38),
            metallic=0.10,
            roughness=0.16,
            emission=(0.95, 0.24, 0.30),
            emission_strength=1.5,
        ),
        "lens_warm": make_mat(
            "LensWarm",
            (1.0, 0.96, 0.86),
            metallic=0.05,
            roughness=0.10,
            emission=(1.0, 0.92, 0.74),
            emission_strength=2.0,
        ),
    }


def link_obj(name, mesh, mat, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True):
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def add_bevel(obj, width=0.008, segments=1):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(32)


def make_box(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.006, smooth=False):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = link_obj(name, mesh, mat, loc=loc, rot=rot, smooth=smooth)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=1)
    return obj


def make_cyl(name, r1, r2, h, segs, mat, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h
    )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, rot=rot, smooth=smooth)


def make_sphere(name, r, u_segs, v_segs, mat, loc=(0, 0, 0), scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u_segs, v_segments=v_segs, radius=r)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, smooth=True)


def make_torus(name, R, r, maj_s, min_s, mat, loc=(0, 0, 0), rot=(0, 0, 0)):
    bm = bmesh.new()
    rings = []
    for i in range(maj_s):
        th = (i / maj_s) * math.tau
        ct, st = math.cos(th), math.sin(th)
        ring = []
        for j in range(min_s):
            ph = (j / min_s) * math.tau
            cp, sp = math.cos(ph), math.sin(ph)
            rad = R + r * cp
            ring.append(bm.verts.new((rad * ct, rad * st, r * sp)))
        rings.append(ring)
    for i in range(maj_s):
        r0, r1 = rings[i], rings[(i + 1) % maj_s]
        for j in range(min_s):
            jn = (j + 1) % min_s
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, rot=rot, smooth=True)


def make_lathe(name, prof_rz, segs, mat, loc=(0, 0, 0), rot=(0, 0, 0), cap_ends=True):
    bm = bmesh.new()
    rings = []
    for r, z in prof_rz:
        rr = max(0.0004, r)
        ring = [
            bm.verts.new((rr * math.cos(i / segs * math.tau), rr * math.sin(i / segs * math.tau), z))
            for i in range(segs)
        ]
        rings.append(ring)
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        for i in range(segs):
            inext = (i + 1) % segs
            bm.faces.new((r0[i], r0[inext], r1[inext], r1[i]))
    if cap_ends and len(rings) >= 2:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, rot=rot, smooth=True)


def make_arched_lid(name, width_x, depth_y, arch_h, segs, mat, loc=(0, 0, 0)):
    """Creates a clean half-cylindrical / vaulted chest lid oriented along X with arch height along +Z."""
    bm = bmesh.new()
    half_x = width_x * 0.5
    half_y = depth_y * 0.5
    left_ring = []
    right_ring = []
    for i in range(segs + 1):
        ang = (i / segs) * math.pi  # 0 (+Y) -> pi (-Y)
        py = math.cos(ang) * half_y
        pz = math.sin(ang) * arch_h
        left_ring.append(bm.verts.new((-half_x, py, pz)))
        right_ring.append(bm.verts.new((half_x, py, pz)))
    # Top vault faces
    for i in range(segs):
        bm.faces.new((left_ring[i], right_ring[i], right_ring[i + 1], left_ring[i + 1]))
    # Bottom flat face
    bm.faces.new((left_ring[0], left_ring[-1], right_ring[-1], right_ring[0]))
    # End caps (fan from bottom midpoint for clean normals)
    l_center = bm.verts.new((-half_x, 0.0, 0.0))
    r_center = bm.verts.new((half_x, 0.0, 0.0))
    for i in range(segs):
        bm.faces.new((l_center, left_ring[i + 1], left_ring[i]))
        bm.faces.new((r_center, right_ring[i], right_ring[i + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, smooth=True)


def make_strap_arch(name, width_x, depth_y, arch_h, thickness, body_h, segs, mat, loc=(0, 0, 0)):
    """Creates a fitted metallic reinforcing strap wrapping body sides + arched lid."""
    bm = bmesh.new()
    half_x = width_x * 0.5
    half_y = depth_y * 0.5
    pts = []
    # Front bottom to front top (-Y side)
    pts.append((-half_y, -body_h))
    pts.append((-half_y, 0.0))
    # Arch from -Y (pi) to +Y (0)
    for i in range(1, segs):
        ang = math.pi - (i / segs) * math.pi
        pts.append((math.cos(ang) * half_y, math.sin(ang) * arch_h))
    pts.append((half_y, 0.0))
    pts.append((half_y, -body_h))

    # Build thick extruded ribbon along profile
    rings = []
    for idx, (py, pz) in enumerate(pts):
        # Outward normal approximation
        if idx == 0:
            ny, nz = -1.0, 0.0
        elif idx == len(pts) - 1:
            ny, nz = 1.0, 0.0
        else:
            prev_y, prev_z = pts[idx - 1]
            next_y, next_z = pts[idx + 1]
            ty, tz = next_y - prev_y, next_z - prev_z
            length = max(1e-6, math.hypot(ty, tz))
            # Rotate tangent (-tz, ty) outward
            ny, nz = -tz / length, ty / length
            if py * ny + (pz + 0.05) * nz < 0:
                ny, nz = -ny, -nz
        oy, oz = py + ny * thickness, pz + nz * thickness
        rings.append([
            bm.verts.new((-half_x, py, pz)),
            bm.verts.new((half_x, py, pz)),
            bm.verts.new((half_x, oy, oz)),
            bm.verts.new((-half_x, oy, oz)),
        ])
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(4):
            jn = (j + 1) % 4
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, smooth=False)


def count_scene_tris():
    depsgraph = bpy.context.evaluated_depsgraph_get()
    total = 0
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH":
            continue
        eval_obj = obj.evaluated_get(depsgraph)
        mesh = eval_obj.to_mesh()
        mesh.calc_loop_triangles()
        total += len(mesh.loop_triangles)
        eval_obj.to_mesh_clear()
    return total


def export_glb(out_dir, label, filename):
    bpy.ops.object.select_all(action="SELECT")
    tris = count_scene_tris()
    out_path = os.path.join(out_dir, filename)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    size_bytes = os.path.getsize(out_path)
    status = "OK" if (tris <= 2500 and size_bytes < 153600) else "OVER_BUDGET"
    print(f"[{status}] {label}/{filename}: {tris} tris, {size_bytes/1024.0:.1f} KB ({size_bytes} B)")
    if tris > 2500 or size_bytes >= 153600:
        raise RuntimeError(f"Asset {label}/{filename} exceeded budget: {tris} tris, {size_bytes} B")


# ===========================================================================
# CHEST 1: common.glb — Rương Gỗ Khảm Đồng Thường
# ===========================================================================
def build_chest_common():
    reset_scene()
    m = palette()

    # Timber bottom skids (z = 0..0.04)
    for sx in (-0.28, 0.28):
        make_box(f"Skid_{sx}", 0.08, 0.50, 0.04, m["ironwood_dark"], loc=(sx, 0, 0.02), bevel=0.005)

    # Main ironwood plank body (z = 0.04..0.44)
    make_box("ChestBody", 0.74, 0.48, 0.40, m["ironwood"], loc=(0, 0, 0.24), bevel=0.008)

    # Recessed front & back plank bevel strips for wood joinery silhouette
    for pz in (0.14, 0.24, 0.34):
        make_box(f"FrontPlankGroove_{pz}", 0.70, 0.014, 0.014, m["ironwood_dark"], loc=(0, -0.242, pz), bevel=0)
        make_box(f"BackPlankGroove_{pz}", 0.70, 0.014, 0.014, m["ironwood_dark"], loc=(0, 0.242, pz), bevel=0)

    # Arched timber barrel lid (z = 0.44..0.67)
    make_arched_lid("ChestLid", 0.74, 0.48, 0.22, 10, m["ironwood"], loc=(0, 0, 0.44))

    # 3 Riveted forged bronze reinforcing straps
    for bx in (-0.26, 0.0, 0.26):
        make_strap_arch(f"BronzeStrap_{bx}", 0.056, 0.486, 0.225, 0.014, 0.40, 10, m["bronze"], loc=(bx, 0, 0.44))
        # Raised bronze rivets on front face
        for rz in (0.12, 0.36):
            make_box(f"Rivet_{bx}_{rz}", 0.018, 0.012, 0.018, m["brass"], loc=(bx, -0.258, rz), bevel=0.003)

    # 4 Forged bronze corner brackets
    for cx in (-0.36, 0.36):
        for cy in (-0.23, 0.23):
            make_box(f"Corner_{cx}_{cy}", 0.065, 0.065, 0.11, m["bronze_dark"], loc=(cx, cy, 0.095), bevel=0.005)

    # Side iron carrying rings
    for side in (-1, 1):
        make_box(f"SidePlate_{side}", 0.02, 0.10, 0.08, m["bronze_dark"], loc=(side * 0.375, 0, 0.26), bevel=0.003)
        make_torus(
            f"SideRing_{side}", 0.048, 0.009, 12, 6, m["bronze"],
            loc=(side * 0.39, 0, 0.22), rot=(0, math.pi / 2, 0),
        )

    # Front sculpted brass lockplate & keyhole clasp (facing -Y -> +Z in glTF)
    make_box("LockPlate", 0.14, 0.028, 0.15, m["brass"], loc=(0, -0.252, 0.41), bevel=0.006)
    make_box("LockHasp", 0.055, 0.024, 0.09, m["bronze"], loc=(0, -0.268, 0.445), bevel=0.004)
    make_box("Keyhole", 0.024, 0.012, 0.048, m["dark_iron"], loc=(0, -0.266, 0.37), bevel=0)

    export_glb(CHESTS_DIR, "chests", "common.glb")


# ===========================================================================
# CHEST 2: rare.glb — Rương Đồng Chạm Hoa Văn Hiếm (Bronze, Jade Patina & Gold)
# ===========================================================================
def build_chest_rare():
    reset_scene()
    m = palette()

    # 4 Flared Đông Sơn bronze feet (z = 0..0.06)
    for fx in (-0.31, 0.31):
        for fy in (-0.19, 0.19):
            make_cyl(f"Foot_{fx}_{fy}", 0.058, 0.042, 0.06, 8, m["bronze_dark"], loc=(fx, fy, 0.03))

    # Stepped bronze plinth base (z = 0.06..0.11)
    make_box("PlinthBase", 0.78, 0.52, 0.05, m["bronze_dark"], loc=(0, 0, 0.085), bevel=0.007)

    # Cast-bronze chest body (z = 0.11..0.48)
    make_box("RareBody", 0.74, 0.48, 0.37, m["bronze"], loc=(0, 0, 0.295), bevel=0.009)

    # Verdigris jade-patina engraved relief panels (front, back, sides)
    make_box("PatinaFront", 0.56, 0.018, 0.24, m["patina"], loc=(0, -0.244, 0.295), bevel=0.004)
    make_box("PatinaBack", 0.56, 0.018, 0.24, m["patina"], loc=(0, 0.244, 0.295), bevel=0.004)
    for side in (-1, 1):
        make_box(f"PatinaSide_{side}", 0.018, 0.34, 0.22, m["patina"], loc=(side * 0.374, 0, 0.295), bevel=0.004)

    # Domed bronze lid with patina top inlay (z = 0.48..0.71)
    make_arched_lid("RareLid", 0.74, 0.48, 0.23, 12, m["bronze"], loc=(0, 0, 0.48))
    make_arched_lid("RareLidPatina", 0.52, 0.44, 0.235, 10, m["patina"], loc=(0, 0, 0.482))

    # 2 Ornate gilded-gold strap arches + horizontal gold waist moulding
    for bx in (-0.26, 0.26):
        make_strap_arch(f"GoldStrap_{bx}", 0.062, 0.49, 0.236, 0.015, 0.37, 12, m["gold"], loc=(bx, 0, 0.48))
    make_box("WaistTrim", 0.77, 0.51, 0.032, m["gold"], loc=(0, 0, 0.475), bevel=0.006)

    # Braided gold side handles
    for side in (-1, 1):
        make_torus(
            f"GoldHandle_{side}", 0.056, 0.011, 12, 6, m["gold"],
            loc=(side * 0.39, 0, 0.28), rot=(0, math.pi / 2, 0),
        )

    # Front gilded heritage medallion lock + glowing Đông Sơn Jade cabochon
    make_cyl("MedallionRim", 0.088, 0.088, 0.026, 12, m["gold"], loc=(0, -0.256, 0.45), rot=(math.pi / 2, 0, 0))
    make_sphere("JadeCabochon", 0.048, 12, 8, m["jade_glow"], loc=(0, -0.272, 0.45), scale=(1.0, 0.65, 1.0))

    export_glb(CHESTS_DIR, "chests", "rare.glb")


# ===========================================================================
# CHEST 3: royal.glb — Rương Hoàng Gia Long Phụng (Crimson Lacquer, Gold & Jade)
# ===========================================================================
def build_chest_royal():
    reset_scene()
    m = palette()

    # 4 Carved golden imperial feet (z = 0..0.07)
    for fx in (-0.33, 0.33):
        for fy in (-0.21, 0.21):
            make_cyl(f"RoyalFoot_{fx}_{fy}", 0.064, 0.045, 0.07, 8, m["gold"], loc=(fx, fy, 0.035))

    # Stepped royal plinth (crimson lacquer + gold rim)
    make_box("RoyalPlinthLow", 0.82, 0.56, 0.045, m["gold"], loc=(0, 0, 0.092), bevel=0.007)
    make_box("RoyalPlinthMid", 0.78, 0.52, 0.035, m["crimson_deep"], loc=(0, 0, 0.13), bevel=0.005)

    # Imperial crimson lacquer body (z = 0.145..0.505)
    make_box("RoyalBody", 0.76, 0.50, 0.36, m["crimson_lacquer"], loc=(0, 0, 0.325), bevel=0.009)

    # Gilded corner pillars & recessed imperial front panel frame
    for cx in (-0.37, 0.37):
        for cy in (-0.24, 0.24):
            make_cyl(f"Pillar_{cx}_{cy}", 0.028, 0.028, 0.36, 8, m["gold"], loc=(cx, cy, 0.325))
    make_box("ImperialFrontFrame", 0.54, 0.018, 0.23, m["crimson_deep"], loc=(0, -0.252, 0.325), bevel=0.004)
    make_box("ImperialFrontGoldBorder", 0.58, 0.012, 0.26, m["gold"], loc=(0, -0.248, 0.325), bevel=0.003)

    # Crowned vaulted crimson lacquer lid (z = 0.505..0.735)
    make_arched_lid("RoyalLid", 0.76, 0.50, 0.23, 12, m["crimson_lacquer"], loc=(0, 0, 0.505))
    make_box("LidRimGold", 0.80, 0.54, 0.036, m["gold"], loc=(0, 0, 0.505), bevel=0.006)

    # 3 Sculpted gilded filigree straps
    for bx in (-0.27, 0.0, 0.27):
        make_strap_arch(f"RoyalStrap_{bx}", 0.058, 0.508, 0.236, 0.016, 0.36, 12, m["gold"], loc=(bx, 0, 0.505))

    # Top Long Phụng (Dragon-Phoenix) golden spine crest ridge + curled end finials (z = 0.74..0.81)
    make_box("CrestRidge", 0.66, 0.044, 0.042, m["gold_glow"], loc=(0, 0, 0.755), bevel=0.006)
    for side in (-1, 1):
        make_torus(
            f"DragonFinial_{side}", 0.036, 0.012, 10, 6, m["gold_glow"],
            loc=(side * 0.34, 0, 0.765), rot=(math.pi / 2, 0, 0),
        )
        make_torus(
            f"RoyalHandle_{side}", 0.056, 0.011, 12, 6, m["gold"],
            loc=(side * 0.40, 0, 0.31), rot=(0, math.pi / 2, 0),
        )

    # Grand 14-Ray Imperial Sun Medallion Clasp + Emerald-Jade Jewel
    make_cyl("SunMedallion", 0.098, 0.098, 0.028, 14, m["gold_glow"], loc=(0, -0.268, 0.48), rot=(math.pi / 2, 0, 0))
    for i in range(7):
        ang = (i / 7) * math.pi
        make_box(
            f"SunRayBar_{i}", 0.23, 0.012, 0.014, m["gold_glow"],
            loc=(0, -0.276, 0.48), rot=(0, ang, 0), bevel=0,
        )
    make_sphere("RoyalJadeGem", 0.044, 10, 8, m["jade_glow"], loc=(0, -0.286, 0.48), scale=(1.0, 0.7, 1.0))

    export_glb(CHESTS_DIR, "chests", "royal.glb")


# ===========================================================================
# TOOL 1: pickaxe.glb — Cuốc Địa Chất Khảo Cổ
# ===========================================================================
def build_tool_pickaxe():
    reset_scene()
    m = palette()

    # Ergonomic turned wooden handle shaft along Z (-0.34..+0.24)
    handle_prof = [
        (0.019, -0.34),
        (0.025, -0.31),
        (0.023, -0.20),
        (0.020, -0.05),
        (0.021, 0.14),
        (0.025, 0.22),
        (0.022, 0.25),
    ]
    make_lathe("PickaxeHandle", handle_prof, 12, m["walnut"])

    # Ribbed leather grip wrap (-0.31..-0.13) + bronze pommel end-cap
    make_cyl("PickaxeGrip", 0.0265, 0.0255, 0.17, 12, m["leather"], loc=(0, 0, -0.22))
    make_cyl("PickaxePommel", 0.024, 0.027, 0.026, 12, m["brass"], loc=(0, 0, -0.345))

    # Bolted forged collar & cheek guard at Z = 0.21
    make_box("PickaxeCollar", 0.066, 0.076, 0.088, m["dark_iron"], loc=(0, 0, 0.21), bevel=0.008)
    make_box("PickaxeGuard", 0.076, 0.056, 0.048, m["brass"], loc=(0, 0, 0.155), bevel=0.006)

    # Sculpted curved dual-head geological pick blade (forward +Y pointed pick, rear -Y flat chisel)
    bm = bmesh.new()
    # Cross-section stations along Y: (y, z_center, half_w_x, half_h_z)
    stations = [
        (-0.185, 0.188, 0.028, 0.005),  # Rear chisel sharp edge
        (-0.145, 0.204, 0.026, 0.015),  # Rear chisel taper
        (-0.075, 0.222, 0.024, 0.022),  # Rear neck
        (0.000,  0.226, 0.028, 0.026),  # Center eye hub
        (0.085,  0.220, 0.022, 0.022),  # Forward pick shoulder
        (0.165,  0.198, 0.014, 0.015),  # Forward pick mid-curve
        (0.245,  0.160, 0.005, 0.006),  # Forward pick near-tip
    ]
    rings = []
    for sy, sz, hw, hh in stations:
        # Diamond-beveled 4-point cross-section (top, right, bottom, left)
        rings.append([
            bm.verts.new((0.0, sy, sz + hh)),
            bm.verts.new((hw, sy, sz)),
            bm.verts.new((0.0, sy, sz - hh)),
            bm.verts.new((-hw, sy, sz)),
        ])
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(4):
            jn = (j + 1) % 4
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
    # Sharp front point tip
    tip_v = bm.verts.new((0.0, 0.285, 0.136))
    for j in range(4):
        jn = (j + 1) % 4
        bm.faces.new((rings[-1][j], tip_v, rings[-1][jn]))
    # Close rear chisel face
    bm.faces.new(list(reversed(rings[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("PickaxeBlade")
    bm.to_mesh(mesh)
    bm.free()
    link_obj("PickaxeBlade", mesh, m["steel"], smooth=False)

    # Top inlaid faceted crystal core socket (subtle bronze/iron at Lv.1-3, glowing at Lv.4-5 via runtime tint)
    make_sphere("PickaxeCore", 0.026, 8, 6, m["brass"], loc=(0, 0.015, 0.264), scale=(0.85, 1.15, 0.85))

    export_glb(TOOLS_DIR, "tools", "pickaxe.glb")


# ===========================================================================
# TOOL 2: trowel_brush.glb — Bộ Bay & Chổi Khảo Cổ
# ===========================================================================
def build_tool_trowel_brush():
    reset_scene()
    m = palette()

    handle_prof = [
        (0.004, -0.095),
        (0.013, -0.090),
        (0.018, -0.055),
        (0.016, -0.010),
        (0.013, 0.035),
        (0.015, 0.075),
        (0.008, 0.080),
    ]

    # --- LEFT/FORWARD: Pointed Leaf Archaeological Steel Trowel ---
    tx, ty, tz = -0.072, 0.035, 0.01
    make_lathe("TrowelHandle", handle_prof, 12, m["walnut"], loc=(tx, ty, tz - 0.06))
    make_cyl("TrowelFerrule", 0.015, 0.014, 0.026, 12, m["brass"], loc=(tx, ty, tz + 0.025))
    # Cranked brass S-neck
    make_cyl("TrowelNeck1", 0.006, 0.0055, 0.044, 8, m["brass"], loc=(tx, ty + 0.012, tz + 0.052), rot=(0.45, 0, 0))
    make_cyl("TrowelNeck2", 0.0055, 0.005, 0.048, 8, m["brass"], loc=(tx, ty + 0.040, tz + 0.068), rot=(math.pi / 2 + 0.12, 0, 0))

    # Pointed leaf-shaped steel trowel blade lying flat pointing forward (+Y in Blender -> -Z in Three.js)
    bm = bmesh.new()
    # Outline points in (x, y) from heel to pointed tip
    outline = [
        (0.0, 0.00),
        (0.030, 0.016),
        (0.042, 0.050),
        (0.032, 0.095),
        (0.016, 0.135),
        (0.0, 0.168),
        (-0.016, 0.135),
        (-0.032, 0.095),
        (-0.042, 0.050),
        (-0.030, 0.016),
    ]
    top_v = [bm.verts.new((tx + ox, ty + 0.055 + oy, tz + 0.070)) for ox, oy in outline]
    bot_v = [bm.verts.new((tx + ox, ty + 0.055 + oy, tz + 0.065)) for ox, oy in outline]
    n = len(outline)
    bm.faces.new(top_v)
    bm.faces.new(list(reversed(bot_v)))
    for i in range(n):
        inext = (i + 1) % n
        bm.faces.new((bot_v[i], bot_v[inext], top_v[inext], top_v[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("TrowelBlade")
    bm.to_mesh(mesh)
    bm.free()
    link_obj("TrowelBlade", mesh, m["steel"], smooth=False)

    # --- RIGHT: Soft Archaeological Conservation Brush ---
    bx, by, bz = 0.068, -0.015, -0.015
    make_lathe("BrushHandle", handle_prof, 12, m["cedar"], loc=(bx, by, bz - 0.07))
    make_cyl("BrushFerrule", 0.015, 0.025, 0.040, 12, m["brass"], loc=(bx, by, bz + 0.022))

    # Layered sculpted bristle tuft fanning outward
    bm_b = bmesh.new()
    tuft_specs = [
        (0.0, 0.0, 0.0, 0.0, 0.096, 0.014, 0.020),
        (-0.016, -0.004, 0.06, -0.18, 0.088, 0.009, 0.013),
        (0.016, -0.004, 0.06, 0.18, 0.088, 0.009, 0.013),
        (-0.012, 0.008, -0.10, -0.14, 0.090, 0.009, 0.013),
        (0.012, 0.008, -0.10, 0.14, 0.090, 0.009, 0.013),
        (0.0, -0.010, 0.14, 0.0, 0.086, 0.010, 0.014),
        (0.0, 0.010, -0.14, 0.0, 0.086, 0.010, 0.014),
    ]
    for dx, dy, rx, ry_rot, length, r_bot, r_top in tuft_specs:
        ret = bmesh.ops.create_cone(
            bm_b, cap_ends=True, cap_tris=False, segments=8,
            radius1=r_bot, radius2=r_top, depth=length
        )
        verts = ret["verts"]
        bmesh.ops.rotate(
            bm_b, verts=verts, cent=(0, 0, 0),
            matrix=(
                bpy.mathutils.Euler((rx, ry_rot, 0.0)).to_matrix()
                if hasattr(bpy, "mathutils")
                else __import__("mathutils").Euler((rx, ry_rot, 0.0)).to_matrix()
            ),
        )
        bmesh.ops.translate(bm_b, verts=verts, vec=(bx + dx, by + dy, bz + 0.042 + length * 0.48))
    bmesh.ops.recalc_face_normals(bm_b, faces=bm_b.faces)
    mesh_b = bpy.data.meshes.new("BrushBristles")
    bm_b.to_mesh(mesh_b)
    bm_b.free()
    link_obj("BrushBristles", mesh_b, m["bristle"], smooth=True)

    export_glb(TOOLS_DIR, "tools", "trowel_brush.glb")


# ===========================================================================
# TOOL 3: radar.glb — Máy Dò Radar GPR Cầm Tay
# ===========================================================================
def build_tool_radar():
    reset_scene()
    m = palette()

    # Main rugged handheld GPR chassis (facing player along -Y, antenna pointing +Y)
    make_box("RadarChassis", 0.132, 0.056, 0.182, m["slate_metal"], loc=(0, 0, 0.0), bevel=0.010)
    # Ergonomic lower grip extension
    make_cyl("RadarGrip", 0.024, 0.028, 0.095, 10, m["leather"], loc=(0, -0.004, -0.125))
    # Side brass tactical bumper rails
    for side in (-1, 1):
        make_box(f"RadarTrim_{side}", 0.014, 0.062, 0.156, m["brass"], loc=(side * 0.068, 0, 0.0), bevel=0.004)
    # Recessed sonar screen bezel facing player (-Y -> +Z in Three.js)
    make_box("RadarScreen", 0.104, 0.010, 0.082, m["screen_dark"], loc=(0, -0.029, 0.030), bevel=0.003)
    # Dynamic proximity LED bar + central sonar dot (animated live by HeldToolModels)
    make_box("RadarLed", 0.084, 0.008, 0.028, m["cyan_led"], loc=(0, -0.035, 0.030), bevel=0.002)
    # Control dial buttons below screen
    for bx in (-0.032, 0.0, 0.032):
        make_cyl(f"RadarBtn_{bx}", 0.009, 0.009, 0.010, 8, m["brass"], loc=(bx, -0.031, -0.042), rot=(math.pi / 2, 0, 0))

    # Forward twin-strut antenna bracket + dual concentric copper GPR transceiver coils
    for side in (-1, 1):
        make_cyl(
            f"AntennaStrut_{side}", 0.006, 0.006, 0.085, 8, m["dark_iron"],
            loc=(side * 0.032, 0.032, 0.105), rot=(-0.55, 0, 0),
        )
    make_torus(
        "RadarAntennaOuter", 0.060, 0.009, 20, 8, m["copper"],
        loc=(0, 0.056, 0.136), rot=(-0.45, 0, 0),
    )
    make_torus(
        "RadarAntennaInner", 0.034, 0.007, 16, 8, m["gold"],
        loc=(0, 0.056, 0.136), rot=(-0.45, 0, 0),
    )
    make_sphere("RadarEmitterNode", 0.014, 10, 8, m["cyan_led"], loc=(0, 0.056, 0.136))

    export_glb(TOOLS_DIR, "tools", "radar.glb")


# ===========================================================================
# TOOL 4: flashlight.glb — Đèn Pin Khảo Cổ Thân Kim Loại
# ===========================================================================
def build_tool_flashlight():
    reset_scene()
    m = palette()

    # Lathe barrel along Z then rotated -pi/2 around X so front lens points along +Y (-Z forward in Three.js!)
    barrel_prof = [
        (0.024, -0.115),  # Tail cap base
        (0.028, -0.110),
        (0.028, -0.090),
        (0.025, -0.085),
        (0.025,  0.035),  # Main knurled grip shaft
        (0.029,  0.042),  # Cooling fin 1
        (0.026,  0.049),
        (0.031,  0.056),  # Cooling fin 2
        (0.028,  0.063),
        (0.038,  0.076),  # Flared tactical reflector head
        (0.042,  0.112),
        (0.040,  0.122),  # Front bezel rim
        (0.034,  0.120),  # Recessed reflector bevel
        (0.024,  0.095),
    ]
    make_lathe("FlashlightBody", barrel_prof, 18, m["slate_metal"], rot=(-math.pi / 2, 0, 0))

    # Brass heritage accent rings along body & head
    for py, pr in [(-0.092, 0.029), (0.038, 0.030), (0.110, 0.043)]:
        make_torus(
            f"FlashlightTrim_{py}", pr, 0.0045, 18, 6, m["brass"],
            loc=(0, py, 0), rot=(math.pi / 2, 0, 0),
        )

    # Top tactile brass power switch button
    make_box("FlashlightSwitch", 0.016, 0.026, 0.012, m["gold"], loc=(0, 0.018, 0.027), bevel=0.003)

    # Glowing front convex lens (facing +Y -> -Z forward in Three.js)
    make_cyl("FlashlightLens", 0.033, 0.033, 0.008, 16, m["lens_warm"], loc=(0, 0.114, 0), rot=(math.pi / 2, 0, 0))

    export_glb(TOOLS_DIR, "tools", "flashlight.glb")


# ===========================================================================
# TOOL 5: bomb.glb — Khối Thuốc Nổ / Bom Địa Chấn Thực Địa
# ===========================================================================
def build_tool_bomb():
    reset_scene()
    m = palette()

    # Origin at bottom center (z = 0..0.24) so it sits flush on cave rock surfaces & scales cleanly in hand!
    # Main ribbed demolition canister body (z = 0.02..0.20)
    make_cyl("BombCasing", 0.088, 0.084, 0.175, 16, m["bomb_red"], loc=(0, 0, 0.11))

    # Heavy steel bottom & top bolted end-caps
    make_cyl("BombCapBot", 0.095, 0.092, 0.028, 16, m["dark_iron"], loc=(0, 0, 0.014))
    make_cyl("BombCapTop", 0.092, 0.086, 0.026, 16, m["dark_iron"], loc=(0, 0, 0.205))

    # 4 Vertical stabilizer ribs / clamp bars around canister
    for i in range(4):
        ang = (i / 4) * math.tau + math.pi / 4
        rx, ry = math.cos(ang) * 0.090, math.sin(ang) * 0.090
        make_box(f"BombClamp_{i}", 0.018, 0.018, 0.19, m["slate_metal"], loc=(rx, ry, 0.11), rot=(0, 0, ang), bevel=0.003)

    # Brass compression bands
    for bz in (0.048, 0.172):
        make_torus(f"BombBand_{bz}", 0.090, 0.007, 16, 6, m["brass"], loc=(0, 0, bz))

    # Central emissive charge ring (tinted red vs seismic cyan at runtime)
    make_torus("BombRing", 0.092, 0.011, 18, 8, m["bomb_led"], loc=(0, 0, 0.11))

    # Top detonator collar & blinking countdown LED dome
    make_cyl("BombDetonatorBase", 0.046, 0.038, 0.024, 12, m["brass"], loc=(0, 0, 0.228))
    make_sphere("BombLed", 0.032, 12, 8, m["bomb_led"], loc=(0, 0, 0.246), scale=(1.0, 1.0, 0.85))

    export_glb(TOOLS_DIR, "tools", "bomb.glb")


if __name__ == "__main__":
    build_chest_common()
    build_chest_rare()
    build_chest_royal()
    build_tool_pickaxe()
    build_tool_trowel_brush()
    build_tool_radar()
    build_tool_flashlight()
    build_tool_bomb()
    print("[DONE] All 3 Chest Tiers & 5 Held Tools GLBs exported successfully!")
