"""
GeoVault — Blender 4/5 Headless Hero Vietnamese Artifacts Sculptor (`build_hero_artifacts.py`).
Builds & exports 8 flagship Vietnamese historical artifact GLBs into `public/models/artifacts/`:
  1. dong_son_bronze_drum.glb  — Heger I 3-part sculpted bronze drum + 4 braided handles + 4 rim frogs + 14-ray relief
  2. dong_son_bronze_jar.glb   — Đào Thịnh ceremonial jar with domed lid, handles & relief rings
  3. dong_son_dagger.glb       — Anthropomorphic-hilt bronze dagger with beveled ridge blade
  4. champa_golden_crown.glb   — Tiered gold Chăm Pa royal crown with lotus petals & jade gem
  5. champa_apsara.glb         — Arched Mỹ Sơn sandstone relief stele with sculpted Apsara dancer
  6. champa_tra_kieu_altar.glb — Stepped carved Trà Kiệu ceremonial sandstone altar
  7. imperial_gold_seal.glb    — Emperor's golden square seal with coiled 3D dragon handle
  8. imperial_chu_dau_vase.glb — Smooth lathe-sculpted Chu Đậu porcelain pear vase with lotus collar

All artifacts are normalized to fit within `0.6m × 0.6m × 0.6m` with origin at bottom-center `(0, 0, 0)` (+Y up in glTF).
"""

import math
import os
import bpy
import bmesh

OUT_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "public", "models", "artifacts")
)
os.makedirs(OUT_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, metallic=0.0, roughness=0.4, emission=None, emission_strength=0.0):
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


def mats():
    return {
        "bronze": make_mat("Bronze", (0.62, 0.44, 0.19), metallic=0.88, roughness=0.30),
        "bronze_dark": make_mat("BronzeDark", (0.30, 0.22, 0.10), metallic=0.84, roughness=0.40),
        "patina": make_mat("Patina", (0.16, 0.36, 0.30), metallic=0.55, roughness=0.48),
        "gold": make_mat("Gold", (0.94, 0.72, 0.20), metallic=0.95, roughness=0.18),
        "gold_deep": make_mat("GoldDeep", (0.76, 0.52, 0.12), metallic=0.92, roughness=0.26),
        "sandstone": make_mat("Sandstone", (0.66, 0.46, 0.30), metallic=0.04, roughness=0.72),
        "sandstone_dark": make_mat("SandstoneDark", (0.44, 0.28, 0.17), metallic=0.05, roughness=0.78),
        "porcelain": make_mat("Porcelain", (0.92, 0.90, 0.85), metallic=0.04, roughness=0.16),
        "cobalt": make_mat("CobaltBlue", (0.10, 0.26, 0.56), metallic=0.08, roughness=0.18),
        "jade": make_mat(
            "Jade",
            (0.16, 0.72, 0.58),
            metallic=0.12,
            roughness=0.16,
            emission=(0.12, 0.65, 0.52),
            emission_strength=0.45,
        ),
        "ruby": make_mat(
            "Ruby",
            (0.75, 0.08, 0.14),
            metallic=0.1,
            roughness=0.14,
            emission=(0.65, 0.06, 0.10),
            emission_strength=0.4,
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


def add_bevel(obj, width=0.008, segments=2):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(30)


def make_box(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.008):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = link_obj(name, mesh, mat, loc=loc, rot=rot, smooth=False)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=2)
    return obj


def make_cyl(name, r1, r2, h, segs, mat, loc=(0, 0, 0), rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h
    )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, rot=rot, smooth=True)


def make_sphere(name, r, segs, mat, loc=(0, 0, 0), scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=max(8, segs // 2), radius=r)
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


def make_lathe(name, prof_rz, segs, mat, loc=(0, 0, 0), cap_ends=True):
    bm = bmesh.new()
    rings = []
    for r, z in prof_rz:
        rr = max(0.0005, r)
        ring = [bm.verts.new((rr * math.cos(i / segs * math.tau), rr * math.sin(i / segs * math.tau), z)) for i in range(segs)]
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
    return link_obj(name, mesh, mat, loc=loc, smooth=True)


def export_glb(filename):
    bpy.ops.object.select_all(action="SELECT")
    out_path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    print(f"[EXPORTED] artifacts/{filename}: {os.path.getsize(out_path)/1024.0:.1f} KB")


# ---------------------------------------------------------------------------
# 1. TRỐNG ĐỒNG NGỌC LŨ (Heger I + 4 braided handles + 4 perimeter frogs + 14-ray 3D sun relief)
# ---------------------------------------------------------------------------
def build_dong_son_bronze_drum():
    reset_scene()
    m = mats()

    # Smooth Heger I 3-part body (foot -> slender waist -> bulbous shoulder -> overhanging tympanum)
    profile = [
        (0.215, 0.00),
        (0.205, 0.05),
        (0.178, 0.12),
        (0.155, 0.21),
        (0.158, 0.27),
        (0.210, 0.33),
        (0.248, 0.38),
        (0.254, 0.42),
        (0.242, 0.445),
        (0.268, 0.460),
        (0.265, 0.472),
    ]
    make_lathe("DrumBody", profile, 48, m["bronze"])

    # Patina recessed decorative bands along waist & shoulder
    for bz, br in [(0.14, 0.172), (0.24, 0.158), (0.37, 0.246)]:
        make_torus(f"PatinaRing_{bz}", br, 0.007, 48, 8, m["patina"], loc=(0, 0, bz))
    for bz, br in [(0.02, 0.214), (0.31, 0.194), (0.458, 0.268)]:
        make_torus(f"GoldRib_{bz}", br, 0.006, 48, 8, m["gold_deep"], loc=(0, 0, bz))

    # Raised 14-ray Sun Star Relief + Concentric Engraved Rings on Tympanum (z=0.474)
    make_cyl("TympanumPatina", 0.245, 0.245, 0.006, 48, m["patina"], loc=(0, 0, 0.472))
    make_sphere("SunBoss", 0.042, 20, m["gold"], loc=(0, 0, 0.474), scale=(1, 1, 0.32))
    for r in range(14):
        a = (r / 14) * math.tau
        make_cyl(
            f"SunRay_{r}",
            0.011,
            0.001,
            0.088,
            4,
            m["gold"],
            loc=(math.cos(a) * 0.072, math.sin(a) * 0.072, 0.476),
            rot=(0, math.pi / 2, a),
        )
    for ring_r in (0.125, 0.165, 0.210, 0.242):
        make_torus(f"TopBand_{ring_r}", ring_r, 0.0035, 48, 6, m["gold"], loc=(0, 0, 0.476))

    # 4 Symmetrical Braided Double Handles (Quai Kép)
    for i in range(4):
        a = (i / 4) * math.tau + math.pi / 4
        for offset in (-0.016, 0.016):
            tx, ty = -math.sin(a) * offset, math.cos(a) * offset
            hx = math.cos(a) * 0.232 + tx
            hy = math.sin(a) * 0.232 + ty
            make_torus(
                f"Handle_{i}_{offset}",
                0.044,
                0.009,
                18,
                8,
                m["gold_deep"],
                loc=(hx, hy, 0.345),
                rot=(math.pi / 2, 0, a + math.pi / 2),
            )

    # 4 Iconic Đông Sơn Perimeter Bronze Frogs on Tympanum Rim
    for i in range(4):
        a = (i / 4) * math.tau
        fx, fy = math.cos(a) * 0.228, math.sin(a) * 0.228
        make_sphere(f"FrogBody_{i}", 0.020, 12, m["gold"], loc=(fx, fy, 0.486), scale=(1.2, 0.9, 0.65))
        make_sphere(
            f"FrogHead_{i}",
            0.012,
            10,
            m["gold"],
            loc=(fx - math.sin(a) * 0.018, fy + math.cos(a) * 0.018, 0.494),
        )

    export_glb("dong_son_bronze_drum.glb")


# ---------------------------------------------------------------------------
# 2. THẠP ĐỒNG ĐÀO THỊNH (Ceremonial Jar with Domed Lid)
# ---------------------------------------------------------------------------
def build_dong_son_bronze_jar():
    reset_scene()
    m = mats()

    prof = [
        (0.14, 0.00),
        (0.16, 0.06),
        (0.19, 0.18),
        (0.20, 0.30),
        (0.18, 0.38),
        (0.165, 0.40),
    ]
    make_lathe("JarBody", prof, 36, m["bronze"])
    lid_prof = [
        (0.185, 0.395),
        (0.175, 0.43),
        (0.135, 0.48),
        (0.065, 0.515),
        (0.025, 0.535),
    ]
    make_lathe("JarLid", lid_prof, 36, m["patina"])
    make_sphere("LidKnob", 0.028, 14, m["gold"], loc=(0, 0, 0.545))
    for bz, br in [(0.12, 0.176), (0.24, 0.198), (0.35, 0.188), (0.40, 0.188)]:
        make_torus(f"JarBand_{bz}", br, 0.006, 36, 8, m["gold_deep"], loc=(0, 0, bz))
    for side in (-1, 1):
        make_torus(f"JarHandle_{side}", 0.042, 0.009, 16, 8, m["gold"], loc=(side * 0.205, 0, 0.30), rot=(math.pi / 2, 0, 0))

    export_glb("dong_son_bronze_jar.glb")


# ---------------------------------------------------------------------------
# 3. DAO GĂM CÁN TƯỢNG NGƯỜI (Anthropomorphic Bronze Dagger)
# ---------------------------------------------------------------------------
def build_dong_son_dagger():
    reset_scene()
    m = mats()

    # Display stand plinth
    make_box("Stand", 0.18, 0.12, 0.035, m["bronze_dark"], loc=(0, 0, 0.0175), bevel=0.006)
    # Sculpted leaf-shaped beveled bronze blade (z = 0.035..0.34)
    bm = bmesh.new()
    verts = [
        bm.verts.new((0.0, 0.0, 0.04)),         # tip
        bm.verts.new((-0.048, 0.0, 0.22)),
        bm.verts.new((0.0, 0.014, 0.22)),
        bm.verts.new((0.048, 0.0, 0.22)),
        bm.verts.new((0.0, -0.014, 0.22)),
        bm.verts.new((-0.056, 0.0, 0.34)),
        bm.verts.new((0.0, 0.018, 0.34)),
        bm.verts.new((0.056, 0.0, 0.34)),
        bm.verts.new((0.0, -0.018, 0.34)),
    ]
    for i in range(4):
        inext = (i + 1) % 4
        bm.faces.new((verts[0], verts[1 + i], verts[1 + inext]))
        bm.faces.new((verts[1 + i], verts[5 + i], verts[5 + inext], verts[1 + inext]))
    bm.faces.new((verts[5], verts[6], verts[7], verts[8]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("DaggerBlade")
    bm.to_mesh(mesh)
    bm.free()
    link_obj("DaggerBlade", mesh, m["bronze"], smooth=False)

    # Ornate Handguard + Anthropomorphic Sculpted Figure Hilt (z = 0.34..0.56)
    make_box("Guard", 0.145, 0.042, 0.026, m["gold"], loc=(0, 0, 0.35), bevel=0.008)
    make_cyl("FigureTorso", 0.026, 0.032, 0.11, 16, m["patina"], loc=(0, 0, 0.42))
    make_sphere("FigureHead", 0.028, 16, m["gold"], loc=(0, 0, 0.505))
    make_torus("Headdress", 0.036, 0.010, 18, 8, m["gold"], loc=(0, 0, 0.535), rot=(math.pi / 2, 0, 0))
    for side in (-1, 1):
        make_torus(f"Arm_{side}", 0.032, 0.008, 14, 6, m["bronze"], loc=(side * 0.032, 0, 0.44), rot=(math.pi / 2, 0, 0))

    export_glb("dong_son_dagger.glb")


# ---------------------------------------------------------------------------
# 4. VƯƠNG MIỆN VÀNG CHĂM PA (Ornate Golden Crown with Lotus Petals & Jade)
# ---------------------------------------------------------------------------
def build_champa_golden_crown():
    reset_scene()
    m = mats()

    # Velvet display cushion
    make_lathe("Cushion", [(0.19, 0.00), (0.21, 0.05), (0.18, 0.10), (0.04, 0.11)], 28, m["sandstone_dark"])
    # Filigree Crown Base Band
    make_lathe("CrownBand", [(0.165, 0.10), (0.172, 0.15), (0.178, 0.21), (0.168, 0.23)], 36, m["gold"], cap_ends=False)
    make_torus("BandRimLow", 0.170, 0.012, 36, 10, m["gold_deep"], loc=(0, 0, 0.11))
    make_torus("BandRimHigh", 0.176, 0.012, 36, 10, m["gold"], loc=(0, 0, 0.22))

    # 8 Curved Gold Lotus Petals + Front Jade Cabochon
    for i in range(8):
        a = (i / 8) * math.tau
        is_front = i == 0
        h = 0.22 if is_front else 0.15
        px, py = math.cos(a) * 0.165, math.sin(a) * 0.165
        make_cyl(f"Petal_{i}", 0.042 if is_front else 0.032, 0.004, h, 6, m["gold"], loc=(px, py, 0.22 + h * 0.45))
        make_sphere(
            f"Gem_{i}",
            0.018 if is_front else 0.011,
            12,
            m["jade"] if is_front else m["ruby"],
            loc=(math.cos(a) * 0.180, math.sin(a) * 0.180, 0.17),
        )

    # Central Tiered Chăm Spire Finial
    make_lathe(
        "CrownSpire",
        [(0.11, 0.22), (0.09, 0.29), (0.065, 0.36), (0.04, 0.44), (0.008, 0.52)],
        20,
        m["gold"],
    )

    export_glb("champa_golden_crown.glb")


# ---------------------------------------------------------------------------
# 5. PHÙ ĐIÊU APSARA CHĂM PA (Arched Sandstone Relief Stele)
# ---------------------------------------------------------------------------
def build_champa_apsara():
    reset_scene()
    m = mats()

    make_box("StelePlinth", 0.36, 0.18, 0.06, m["sandstone_dark"], loc=(0, 0, 0.03), bevel=0.01)
    make_box("SteleSlab", 0.30, 0.08, 0.34, m["sandstone"], loc=(0, 0, 0.23), bevel=0.015)
    make_cyl("SteleArch", 0.15, 0.15, 0.08, 24, m["sandstone"], loc=(0, 0, 0.40), rot=(math.pi / 2, 0, 0))
    make_torus("ArchHalo", 0.145, 0.015, 24, 8, m["gold_deep"], loc=(0, 0.04, 0.40), rot=(math.pi / 2, 0, 0))
    # Sculpted Apsara Relief Figure
    make_sphere("ApsaraHead", 0.034, 14, m["gold"], loc=(0, 0.055, 0.41))
    make_cyl("ApsaraCrown", 0.024, 0.005, 0.075, 10, m["gold"], loc=(0, 0.055, 0.475))
    make_cyl("ApsaraTorso", 0.032, 0.042, 0.13, 14, m["sandstone"], loc=(0, 0.052, 0.31))
    make_cyl("ApsaraSkirt", 0.075, 0.036, 0.17, 16, m["sandstone_dark"], loc=(0, 0.050, 0.16))
    for side in (-1, 1):
        make_torus(f"ApsaraArm_{side}", 0.052, 0.011, 14, 6, m["gold_deep"], loc=(side * 0.065, 0.052, 0.34), rot=(math.pi / 2, 0, 0))

    export_glb("champa_apsara.glb")


# ---------------------------------------------------------------------------
# 6. ĐÀI THỜ TRÀ KIỆU (Stepped Carved Sandstone Altar)
# ---------------------------------------------------------------------------
def build_champa_tra_kieu_altar():
    reset_scene()
    m = mats()

    make_box("AltarBase1", 0.46, 0.46, 0.08, m["sandstone_dark"], loc=(0, 0, 0.04), bevel=0.012)
    make_box("AltarBase2", 0.38, 0.38, 0.10, m["sandstone"], loc=(0, 0, 0.13), bevel=0.012)
    make_box("AltarWaist", 0.30, 0.30, 0.14, m["sandstone_dark"], loc=(0, 0, 0.25), bevel=0.012)
    make_box("AltarCornice", 0.42, 0.42, 0.07, m["sandstone"], loc=(0, 0, 0.355), bevel=0.012)
    # Lotus petals around top rim
    for i in range(12):
        a = (i / 12) * math.tau
        make_sphere(f"Lotus_{i}", 0.032, 10, m["gold_deep"], loc=(math.cos(a) * 0.16, math.sin(a) * 0.16, 0.40), scale=(1, 1, 0.55))
    make_cyl("AltarTopRing", 0.14, 0.12, 0.09, 24, m["gold"], loc=(0, 0, 0.44))

    export_glb("champa_tra_kieu_altar.glb")


# ---------------------------------------------------------------------------
# 7. ẤN VÀNG HOÀNG ĐẾ (Emperor's Golden Seal with Coiled 3D Dragon Handle!)
# ---------------------------------------------------------------------------
def build_imperial_gold_seal():
    reset_scene()
    m = mats()

    # Heavy Beveled Imperial Gold Seal Block (z = 0..0.16)
    make_box("SealBase", 0.34, 0.34, 0.13, m["gold"], loc=(0, 0, 0.065), bevel=0.014)
    make_box("SealStep", 0.28, 0.28, 0.045, m["gold_deep"], loc=(0, 0, 0.15), bevel=0.01)

    # Sculpted 3D Coiled Imperial Dragon Arch Handle (z = 0.17..0.44)
    bm = bmesh.new()
    segs = 26
    ring_s = 12
    rings = []
    for i in range(segs + 1):
        t = i / segs
        ang = t * math.pi
        # Arch from (-0.10, 0) up to (0, 0.42) down to (+0.10, 0) with sinusoidal dragon S-coil!
        cx = -0.10 + t * 0.20
        cy = math.sin(t * math.tau) * 0.038
        cz = 0.17 + math.sin(ang) * 0.23
        rad = 0.034 * (0.65 + 0.45 * math.sin(ang))
        ring = []
        for j in range(ring_s):
            ph = (j / ring_s) * math.tau
            vx = cx + math.cos(ph) * rad * 0.6
            vy = cy + math.cos(ph) * rad
            vz = cz + math.sin(ph) * rad
            ring.append(bm.verts.new((vx, vy, vz)))
        rings.append(ring)
    for i in range(segs):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(ring_s):
            jn = (j + 1) % ring_s
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("DragonBody")
    bm.to_mesh(mesh)
    bm.free()
    link_obj("DragonBody", mesh, m["gold"], smooth=True)

    # Sculpted Dragon Head + Glowing Jade Pearl
    make_sphere("DragonHead", 0.042, 16, m["gold"], loc=(0.06, 0.02, 0.36), scale=(1.35, 0.9, 0.85))
    make_sphere("DragonPearl", 0.024, 14, m["jade"], loc=(0.0, 0.0, 0.25))

    export_glb("imperial_gold_seal.glb")


# ---------------------------------------------------------------------------
# 8. BÌNH GỐM CHU ĐẬU (Smooth Pear-Shaped Blue-and-White Porcelain Vase)
# ---------------------------------------------------------------------------
def build_imperial_chu_dau_vase():
    reset_scene()
    m = mats()

    prof = [
        (0.095, 0.00),
        (0.110, 0.05),
        (0.175, 0.17),
        (0.190, 0.27),
        (0.150, 0.37),
        (0.078, 0.44),
        (0.068, 0.49),
        (0.105, 0.54),
        (0.098, 0.555),
    ]
    make_lathe("VaseBody", prof, 40, m["porcelain"])
    # Cobalt-blue decorative bands + gilded rim
    for bz, br in [(0.06, 0.115), (0.20, 0.184), (0.31, 0.182), (0.43, 0.084)]:
        make_torus(f"CobaltBand_{bz}", br, 0.006, 40, 8, m["cobalt"], loc=(0, 0, bz))
    make_torus("GoldRim", 0.102, 0.006, 40, 8, m["gold"], loc=(0, 0, 0.548))

    export_glb("imperial_chu_dau_vase.glb")


if __name__ == "__main__":
    build_dong_son_bronze_drum()
    build_dong_son_bronze_jar()
    build_dong_son_dagger()
    build_champa_golden_crown()
    build_champa_apsara()
    build_champa_tra_kieu_altar()
    build_imperial_gold_seal()
    build_imperial_chu_dau_vase()
    print("[DONE] All 8 Flagship Artifact GLBs exported successfully!")
