"""
GeoVault — Blender 4/5 Headless Architectural & Prop Sculptor (`build_museum_assets.py`).
Builds & exports 7 museum-grade GLB hero assets into `public/models/museum/`:
  1. rotunda_dome.glb      — 16-rib vaulted bronze dome + lotus skylight + 3-tier 24-arm chandelier
  2. rotunda_pillar.glb    — Stepped beveled basalt base + 16-flute classical column + lotus bronze capital
  3. arch_dong_son.glb     — Đông Sơn carved basalt-bronze portal arch + 14-ray 3D sun emblem + drum finials
  4. arch_cham_pa.glb      — Mỹ Sơn stepped terracotta brick tower arch with ogee pointed vault
  5. arch_imperial.glb     — Huế Imperial Citadel double-tiered curved dragon-eave gate + crimson pillars
  6. luxury_vitrine.glb    — 3-tier beveled obsidian-bronze pedestal + slim brass frame + overhead spotlight
  7. guardian_brazier.glb  — 3-legged antique bronze incense tripod cauldron with cloud handles & glowing coals

Coordinate convention: Blender +Z up -> exported with `export_yup=True` -> Three.js +Y up, origin bottom-center (0,0,0).
"""

import math
import os
import bpy
import bmesh
from mathutils import Matrix, Vector

OUT_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "public", "models", "museum")
)
os.makedirs(OUT_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_mat(
    name,
    color,
    metallic=0.0,
    roughness=0.5,
    emission=None,
    emission_strength=0.0,
    alpha=1.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    if emission is not None and emission_strength > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def palette():
    return {
        "obsidian": make_pbr_mat("Obsidian", (0.045, 0.038, 0.032), metallic=0.25, roughness=0.38),
        "basalt": make_pbr_mat("Basalt", (0.085, 0.075, 0.068), metallic=0.15, roughness=0.55),
        "bronze": make_pbr_mat("AntiqueBronze", (0.58, 0.40, 0.16), metallic=0.88, roughness=0.28),
        "bronze_dark": make_pbr_mat("DarkBronze", (0.28, 0.19, 0.08), metallic=0.84, roughness=0.36),
        "gold": make_pbr_mat("BurnishedGold", (0.88, 0.65, 0.18), metallic=0.92, roughness=0.22),
        "patina": make_pbr_mat("VerdigrisPatina", (0.14, 0.34, 0.28), metallic=0.55, roughness=0.48),
        "terracotta": make_pbr_mat("ChamTerracotta", (0.42, 0.16, 0.09), metallic=0.04, roughness=0.72),
        "terracotta_hi": make_pbr_mat("ChamSandstone", (0.58, 0.28, 0.14), metallic=0.06, roughness=0.62),
        "crimson": make_pbr_mat("ImperialCrimson", (0.34, 0.045, 0.055), metallic=0.15, roughness=0.26),
        "roof_tile": make_pbr_mat("ImperialGoldTile", (0.62, 0.42, 0.11), metallic=0.45, roughness=0.32),
        "velvet": make_pbr_mat("MuseumVelvet", (0.11, 0.07, 0.05), metallic=0.0, roughness=0.88),
        "glow_warm": make_pbr_mat(
            "GlowWarm",
            (1.0, 0.94, 0.78),
            metallic=0.0,
            roughness=0.2,
            emission=(1.0, 0.85, 0.48),
            emission_strength=2.6,
        ),
        "glow_amber": make_pbr_mat(
            "GlowAmber",
            (1.0, 0.72, 0.22),
            metallic=0.0,
            roughness=0.2,
            emission=(1.0, 0.62, 0.12),
            emission_strength=2.4,
        ),
        "glow_jade": make_pbr_mat(
            "GlowJade",
            (0.28, 0.88, 0.78),
            metallic=0.1,
            roughness=0.2,
            emission=(0.18, 0.85, 0.74),
            emission_strength=2.2,
        ),
        "ember": make_pbr_mat(
            "IncenseEmber",
            (0.95, 0.35, 0.06),
            metallic=0.0,
            roughness=0.4,
            emission=(1.0, 0.42, 0.06),
            emission_strength=3.2,
        ),
    }


def link_obj(name, mesh, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True):
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    if mat is not None:
        obj.data.materials.append(mat)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def add_bevel(obj, width=0.02, segments=2):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(32)
    return mod


def make_box(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.015):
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


def make_cylinder(name, r_bottom, r_top, height, segs, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r_bottom,
        radius2=r_top,
        depth=height,
    )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = link_obj(name, mesh, mat, loc=loc, rot=rot, smooth=True)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=2)
    return obj


def make_torus(name, major_r, minor_r, major_segs, minor_segs, mat, loc=(0, 0, 0), rot=(0, 0, 0)):
    bm = bmesh.new()
    rings = []
    for i in range(major_segs):
        theta = (i / major_segs) * math.tau
        ct, st = math.cos(theta), math.sin(theta)
        ring = []
        for j in range(minor_segs):
            phi = (j / minor_segs) * math.tau
            cp, sp = math.cos(phi), math.sin(phi)
            r = major_r + minor_r * cp
            v = bm.verts.new((r * ct, r * st, minor_r * sp))
            ring.append(v)
        rings.append(ring)
    for i in range(major_segs):
        r0 = rings[i]
        r1 = rings[(i + 1) % major_segs]
        for j in range(minor_segs):
            jn = (j + 1) % minor_segs
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, rot=rot, smooth=True)


def make_lathe(name, profile_rz, segs, mat, loc=(0, 0, 0), rot=(0, 0, 0), cap_ends=True):
    """profile_rz: list of (radius, z) from bottom to top."""
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        ring = []
        rr = max(0.0005, r)
        for i in range(segs):
            a = (i / segs) * math.tau
            ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), z)))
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


def export_all_glb(filename):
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
    size_kb = os.path.getsize(out_path) / 1024.0
    print(f"[EXPORTED] {filename}: {size_kb:.1f} KB")


# ---------------------------------------------------------------------------
# 1. ROTUNDA DOME + 3-TIER ANTIQUE BRONZE CHANDELIER (origin at y=5.4m cornice -> local z=0..3.6m, chandelier hangs z=-1.8..+2.8m)
# ---------------------------------------------------------------------------
def build_rotunda_dome():
    reset_scene()
    m = palette()

    # Main carved cornice ring at z=0 (world y = surfaceY + 5.4)
    make_torus("BaseRing", 6.35, 0.24, 48, 12, m["bronze"], loc=(0, 0, 0.0))
    make_torus("BaseInnerRing", 6.08, 0.10, 48, 10, m["gold"], loc=(0, 0, 0.12))

    # 16 Vaulted Curved Bronze Ribs arching from R=6.25 (z=0) to R=2.6 (z=3.0)
    num_ribs = 16
    for i in range(num_ribs):
        ang = (i / num_ribs) * math.tau
        bm = bmesh.new()
        steps = 10
        rings = []
        for s in range(steps + 1):
            t = s / steps
            rad = 6.25 * (1 - t) + 2.55 * t + math.sin(t * math.pi) * 0.55
            z = 3.05 * math.sin(t * math.pi * 0.5)
            w = 0.13 * (1 - 0.3 * t)
            d = 0.18 * (1 - 0.25 * t)
            # Local tangent direction
            cx, cy = rad * math.cos(ang), rad * math.sin(ang)
            tx, ty = -math.sin(ang), math.cos(ang)
            nx, ny = math.cos(ang), math.sin(ang)
            v0 = bm.verts.new((cx - tx * w, cy - ty * w, z - d * 0.5))
            v1 = bm.verts.new((cx + tx * w, cy + ty * w, z - d * 0.5))
            v2 = bm.verts.new((cx + tx * w + nx * d * 0.5, cy + ty * w + ny * d * 0.5, z + d * 0.5))
            v3 = bm.verts.new((cx - tx * w + nx * d * 0.5, cy - ty * w + ny * d * 0.5, z + d * 0.5))
            rings.append((v0, v1, v2, v3))
        for s in range(steps):
            r0, r1 = rings[s], rings[s + 1]
            for j in range(4):
                jn = (j + 1) % 4
                bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(f"Rib_{i}")
        bm.to_mesh(mesh)
        bm.free()
        link_obj(f"Rib_{i}", mesh, m["bronze"], smooth=True)

    # Dome Shell (dark vaulted ceiling panels behind ribs)
    shell_profile = [
        (6.42, -0.05),
        (6.15, 0.95),
        (5.45, 1.90),
        (4.30, 2.65),
        (2.65, 3.12),
    ]
    make_lathe("DomeShell", shell_profile, 32, m["obsidian"], cap_ends=False)

    # Skylight Oculus Ring + Lotus Petals at z=3.05
    make_torus("OculusRing", 2.62, 0.16, 40, 12, m["gold"], loc=(0, 0, 3.05))
    make_cylinder("OculusGlowDisc", 2.50, 2.50, 0.08, 36, m["glow_warm"], loc=(0, 0, 3.15))

    # 3-Tier Grand Antique Bronze Chandelier hanging down to z=-1.55 (world y ~ 3.85m above floor)
    make_cylinder("ChandelierRod", 0.055, 0.055, 4.5, 12, m["bronze_dark"], loc=(0, 0, 0.85))
    # Central bronze finial orb
    make_lathe(
        "ChandelierFinial",
        [(0.01, -1.78), (0.14, -1.62), (0.24, -1.42), (0.14, -1.24), (0.07, -1.10)],
        18,
        m["gold"],
    )

    tiers = [
        (0.55, 1.55, 12),   # upper ring (z=0.55, R=1.55, 12 lanterns)
        (-0.35, 2.15, 16),  # main grand ring (z=-0.35, R=2.15, 16 lanterns)
        (-1.05, 1.20, 8),   # lower jewel ring (z=-1.05, R=1.20, 8 lanterns)
    ]
    for ti, (tz, tr, count) in enumerate(tiers):
        make_torus(f"ChanRing_{ti}", tr, 0.055, 36, 10, m["bronze"], loc=(0, 0, tz))
        make_torus(f"ChanTrim_{ti}", tr, 0.022, 36, 8, m["gold"], loc=(0, 0, tz + 0.05))
        # Radial spokes connecting to central rod
        for s in range(4):
            a = (s / 4) * math.tau + ti * 0.4
            make_box(
                f"Spoke_{ti}_{s}",
                tr,
                0.035,
                0.04,
                m["bronze_dark"],
                loc=(math.cos(a) * tr * 0.5, math.sin(a) * tr * 0.5, tz),
                rot=(0, 0, a),
                bevel=0.005,
            )
        # Glowing glass lanterns around the ring
        for li in range(count):
            a = (li / count) * math.tau
            lx, ly = math.cos(a) * tr, math.sin(a) * tr
            make_cylinder(f"LanternCup_{ti}_{li}", 0.07, 0.09, 0.06, 10, m["gold"], loc=(lx, ly, tz + 0.06))
            make_cylinder(f"LanternGlow_{ti}_{li}", 0.055, 0.065, 0.22, 10, m["glow_warm"], loc=(lx, ly, tz + 0.20))
            make_cylinder(f"LanternCap_{ti}_{li}", 0.08, 0.015, 0.07, 10, m["bronze"], loc=(lx, ly, tz + 0.34))

    export_all_glb("rotunda_dome.glb")


# ---------------------------------------------------------------------------
# 2. SCULPTED FLUTED ROTUNDA PILLAR (height = 5.4m, origin bottom-center)
# ---------------------------------------------------------------------------
def build_rotunda_pillar():
    reset_scene()
    m = palette()

    # 3-Tier Beveled Obsidian & Bronze Plinth
    make_box("PlinthBase", 1.24, 1.24, 0.24, m["obsidian"], loc=(0, 0, 0.12), bevel=0.025)
    make_box("PlinthTrim", 1.12, 1.12, 0.08, m["bronze"], loc=(0, 0, 0.28), bevel=0.015)
    make_box("PlinthMid", 1.00, 1.00, 0.26, m["basalt"], loc=(0, 0, 0.45), bevel=0.02)
    make_torus("BaseTorus", 0.47, 0.065, 32, 10, m["gold"], loc=(0, 0, 0.62))

    # 16-Flute Classical Column Shaft (z = 0.64..4.68)
    bm = bmesh.new()
    flutes = 16
    pts_per_flute = 2
    segs = flutes * pts_per_flute
    z_steps = 8
    rings = []
    for zi in range(z_steps + 1):
        t = zi / z_steps
        z = 0.64 + t * 4.04
        # Classical entasis taper
        base_r = 0.44 * (1 - 0.12 * t) + math.sin(t * math.pi) * 0.025
        ring = []
        for si in range(segs):
            ang = (si / segs) * math.tau
            flute_indent = -0.028 if (si % 2 == 1 and 0.04 < t < 0.96) else 0.0
            r = base_r + flute_indent
            ring.append(bm.verts.new((r * math.cos(ang), r * math.sin(ang), z)))
        rings.append(ring)
    for zi in range(z_steps):
        r0, r1 = rings[zi], rings[zi + 1]
        for si in range(segs):
            sn = (si + 1) % segs
            bm.faces.new((r0[si], r0[sn], r1[sn], r1[si]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shaft_mesh = bpy.data.meshes.new("FlutedShaft")
    bm.to_mesh(shaft_mesh)
    bm.free()
    link_obj("FlutedShaft", shaft_mesh, m["basalt"], smooth=True)

    # Decorative Bronze Mid-Band + Glowing Accent Ring
    make_torus("MidBand", 0.44, 0.04, 32, 10, m["bronze"], loc=(0, 0, 2.65))
    make_torus("MidGlow", 0.445, 0.015, 32, 8, m["glow_amber"], loc=(0, 0, 2.65))

    # Sculpted Lotus Capital (z = 4.68..5.40)
    cap_profile = [
        (0.39, 4.66),
        (0.46, 4.78),
        (0.54, 4.98),
        (0.58, 5.14),
        (0.52, 5.20),
    ]
    make_lathe("LotusCapital", cap_profile, 24, m["bronze"])
    make_torus("CapRing", 0.43, 0.045, 32, 10, m["gold"], loc=(0, 0, 4.70))
    make_box("AbacusTop", 1.20, 1.20, 0.22, m["obsidian"], loc=(0, 0, 5.31), bevel=0.025)
    make_box("AbacusGold", 1.24, 1.24, 0.05, m["gold"], loc=(0, 0, 5.21), bevel=0.01)

    export_all_glb("rotunda_pillar.glb")


# ---------------------------------------------------------------------------
# 3. ĐÔNG SƠN ARCHWAY (spans X = -3.4..+3.4, height = 5.3m, opening X = -2.5..+2.5)
# ---------------------------------------------------------------------------
def build_arch_dong_son():
    reset_scene()
    m = palette()

    # Twin Carved Stone-Bronze Side Pillars
    for side in (-1, 1):
        px = side * 2.95
        make_box(f"DS_Base_{side}", 1.15, 1.15, 0.35, m["obsidian"], loc=(px, 0, 0.175), bevel=0.025)
        make_box(f"DS_Shaft_{side}", 0.86, 0.86, 3.65, m["basalt"], loc=(px, 0, 2.15), bevel=0.025)
        make_box(f"DS_Strip_{side}", 0.10, 0.90, 3.40, m["bronze"], loc=(px, 0, 2.15), bevel=0.01)
        make_box(f"DS_Glow_{side}", 0.04, 0.92, 3.10, m["glow_jade"], loc=(px - side * 0.22, 0, 2.15), bevel=0.005)
        make_box(f"DS_Cap_{side}", 1.12, 1.12, 0.26, m["bronze"], loc=(px, 0, 4.10), bevel=0.02)
        # Mini Sculpted Bronze Drum Finial atop each pillar
        drum_prof = [
            (0.28, 4.24),
            (0.24, 4.46),
            (0.32, 4.66),
            (0.35, 4.74),
        ]
        make_lathe(f"DS_FinialDrum_{side}", drum_prof, 24, m["gold"], loc=(px, 0, 0))

    # Carved Lintel Beam & Arch Crown
    make_box("DS_LintelMain", 6.95, 0.96, 0.56, m["obsidian"], loc=(0, 0, 4.50), bevel=0.03)
    make_box("DS_LintelBronze", 7.15, 1.04, 0.14, m["bronze"], loc=(0, 0, 4.82), bevel=0.02)
    make_box("DS_LintelJade", 6.60, 0.99, 0.06, m["glow_jade"], loc=(0, 0, 4.24), bevel=0.005)

    # Center 14-Ray 3D Ngọc Lũ Sun Medallion Emblem
    make_cylinder("SunDisc", 0.58, 0.58, 0.12, 32, m["bronze_dark"], loc=(0, 0, 4.88), rot=(math.pi / 2, 0, 0))
    make_torus("SunRing", 0.58, 0.045, 32, 10, m["gold"], loc=(0, 0, 4.88), rot=(math.pi / 2, 0, 0))
    make_cylinder("SunCore", 0.18, 0.18, 0.16, 20, m["glow_amber"], loc=(0, 0, 4.88), rot=(math.pi / 2, 0, 0))
    for r in range(14):
        a = (r / 14) * math.tau
        rx = math.cos(a) * 0.36
        rz = 4.88 + math.sin(a) * 0.36
        make_cylinder(
            f"SunRay_{r}",
            0.055,
            0.006,
            0.34,
            4,
            m["gold"],
            loc=(rx, 0.08, rz),
            rot=(0, -a + math.pi / 2, 0),
        )
        make_cylinder(
            f"SunRayBack_{r}",
            0.055,
            0.006,
            0.34,
            4,
            m["gold"],
            loc=(rx, -0.08, rz),
            rot=(0, -a + math.pi / 2, 0),
        )

    export_all_glb("arch_dong_son.glb")


# ---------------------------------------------------------------------------
# 4. CHĂM PA STEPPED TOWER ARCH (Mỹ Sơn style terracotta brick arch)
# ---------------------------------------------------------------------------
def build_arch_cham_pa():
    reset_scene()
    m = palette()

    for side in (-1, 1):
        px = side * 3.05
        make_box(f"CP_Plinth_{side}", 1.35, 1.30, 0.42, m["terracotta"], loc=(px, 0, 0.21), bevel=0.025)
        make_box(f"CP_Pilaster_{side}", 1.05, 1.05, 3.35, m["terracotta"], loc=(px, 0, 2.08), bevel=0.025)
        # Carved sandstone vertical ribs
        make_box(f"CP_Rib_{side}", 0.22, 1.12, 3.20, m["terracotta_hi"], loc=(px, 0, 2.08), bevel=0.015)
        make_box(f"CP_Glow_{side}", 0.05, 1.10, 2.90, m["glow_amber"], loc=(px - side * 0.32, 0, 2.08), bevel=0.005)
        # Stepped Chăm cornice tiers atop pillar
        make_box(f"CP_Step1_{side}", 1.28, 1.24, 0.22, m["terracotta_hi"], loc=(px, 0, 3.86), bevel=0.02)
        make_box(f"CP_Step2_{side}", 1.04, 1.00, 0.20, m["terracotta"], loc=(px, 0, 4.07), bevel=0.02)

    # Stepped Mỹ Sơn Terracotta Superstructure (4 receding tiers)
    tiers = [
        (7.30, 1.22, 0.42, 4.18, m["terracotta"]),
        (6.40, 1.08, 0.34, 4.54, m["terracotta_hi"]),
        (5.10, 0.94, 0.30, 4.84, m["terracotta"]),
        (3.40, 0.80, 0.26, 5.10, m["gold"]),
    ]
    for idx, (w, d, h, z, mat) in enumerate(tiers):
        make_box(f"CP_Crown_{idx}", w, d, h, mat, loc=(0, 0, z), bevel=0.025)

    # Miniature Kala-Makara Corner Turrets + Central Lotus Stupa Finial
    for side in (-1, 1):
        make_cylinder(f"CP_Turret_{side}", 0.26, 0.08, 0.65, 8, m["terracotta_hi"], loc=(side * 3.05, 0, 4.50))
    make_lathe(
        "CP_StupaFinial",
        [(0.34, 5.20), (0.28, 5.38), (0.20, 5.54), (0.12, 5.70), (0.02, 5.88)],
        16,
        m["gold"],
    )
    make_box("CP_WarmStrip", 6.20, 1.14, 0.07, m["glow_amber"], loc=(0, 0, 3.96), bevel=0.005)

    export_all_glb("arch_cham_pa.glb")


# ---------------------------------------------------------------------------
# 5. IMPERIAL CITADEL CURVED-EAVE GATE (Huế Đại Nội double-tier roof)
# ---------------------------------------------------------------------------
def build_arch_imperial():
    reset_scene()
    m = palette()

    # Twin Crimson Lacquered Wooden Columns on Carved Stone Bases
    for side in (-1, 1):
        px = side * 2.95
        make_box(f"IC_StoneBase_{side}", 1.12, 1.12, 0.36, m["obsidian"], loc=(px, 0, 0.18), bevel=0.03)
        make_torus(f"IC_BaseRing_{side}", 0.42, 0.06, 24, 10, m["gold"], loc=(px, 0, 0.40))
        make_cylinder(f"IC_Pillar_{side}", 0.34, 0.31, 3.65, 24, m["crimson"], loc=(px, 0, 2.22))
        make_torus(f"IC_CapRing_{side}", 0.36, 0.055, 24, 10, m["gold"], loc=(px, 0, 3.96))
        make_box(f"IC_Bracket_{side}", 0.85, 0.85, 0.22, m["gold"], loc=(px, 0, 4.14), bevel=0.02)

    # Gilded Crossbeams with Jade Emblem Strip
    make_box("IC_BeamLower", 6.80, 0.72, 0.32, m["crimson"], loc=(0, 0, 4.18), bevel=0.02)
    make_box("IC_BeamGold", 6.90, 0.78, 0.09, m["gold"], loc=(0, 0, 4.38), bevel=0.01)
    make_box("IC_BeamJade", 5.80, 0.76, 0.06, m["glow_jade"], loc=(0, 0, 4.02), bevel=0.005)

    # Curved Swept Double-Tier Imperial Roof (real curved eave wings!)
    def make_curved_roof(name, half_w, half_d, z_base, height, mat_tile, mat_ridge):
        bm = bmesh.new()
        nx = 12
        ny = 4
        grid = []
        for ix in range(nx + 1):
            u = (ix / nx) * 2 - 1  # -1..+1 along X
            # Classic upturned pagoda eaves curve!
            eave_lift = (abs(u) ** 2.6) * 0.48
            x = u * half_w
            row = []
            for iy in range(ny + 1):
                v = (iy / ny) * 2 - 1  # -1..+1 along Y
                y = v * half_d
                slope_z = (1 - abs(v)) * height + eave_lift * (abs(v) * 0.75 + 0.25)
                row.append(bm.verts.new((x, y, z_base + slope_z)))
            grid.append(row)
        for ix in range(nx):
            for iy in range(ny):
                bm.faces.new((grid[ix][iy], grid[ix + 1][iy], grid[ix + 1][iy + 1], grid[ix][iy + 1]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        obj = link_obj(name, mesh, mat_tile, smooth=True)
        sol = obj.modifiers.new(name="Solidify", type="SOLIDIFY")
        sol.thickness = 0.14
        # Gilded roof ridge crest
        make_box(f"{name}_Ridge", half_w * 1.75, 0.14, 0.16, mat_ridge, loc=(0, 0, z_base + height + 0.12), bevel=0.02)
        return obj

    make_curved_roof("IC_RoofLower", 3.95, 1.05, 4.38, 0.48, m["roof_tile"], m["gold"])
    make_curved_roof("IC_RoofUpper", 2.70, 0.78, 4.92, 0.42, m["roof_tile"], m["gold"])
    # Central Imperial Golden Orb Finial
    make_lathe("IC_Finial", [(0.16, 5.42), (0.20, 5.56), (0.14, 5.70), (0.03, 5.82)], 16, m["gold"])

    export_all_glb("arch_imperial.glb")


# ---------------------------------------------------------------------------
# 6. LUXURY BEVELED MUSEUM VITRINE PEDESTAL + FRAME (origin bottom-center)
# ---------------------------------------------------------------------------
def build_luxury_vitrine():
    reset_scene()
    m = palette()

    # 3-Tier Beveled Obsidian & Bronze Pedestal Base (z = 0..1.02)
    make_box("Vit_Base1", 1.24, 1.24, 0.14, m["obsidian"], loc=(0, 0, 0.07), bevel=0.025)
    make_box("Vit_BaseGold1", 1.16, 1.16, 0.04, m["bronze"], loc=(0, 0, 0.16), bevel=0.01)
    make_box("Vit_Body", 0.96, 0.96, 0.74, m["basalt"], loc=(0, 0, 0.55), bevel=0.025)
    # Recessed bronze corner flutes on pedestal body
    for sx in (-1, 1):
        for sy in (-1, 1):
            make_box(
                f"Vit_LegTrim_{sx}_{sy}",
                0.08,
                0.08,
                0.72,
                m["bronze_dark"],
                loc=(sx * 0.46, sy * 0.46, 0.55),
                bevel=0.012,
            )
    make_box("Vit_Cap", 1.06, 1.06, 0.08, m["obsidian"], loc=(0, 0, 0.96), bevel=0.02)
    make_box("Vit_CapTrim", 1.08, 1.08, 0.025, m["gold"], loc=(0, 0, 1.01), bevel=0.008)

    # Raised Velvet Turntable Disc
    make_cylinder("Vit_Velvet", 0.39, 0.37, 0.05, 32, m["velvet"], loc=(0, 0, 1.035), bevel=0.008)

    # Slim Sculpted Brass Corner Mullions + Top Canopy Frame (z = 1.02..2.28)
    for sx in (-1, 1):
        for sy in (-1, 1):
            make_cylinder(
                f"Vit_Mullion_{sx}_{sy}",
                0.016,
                0.016,
                1.24,
                10,
                m["bronze"],
                loc=(sx * 0.47, sy * 0.47, 1.64),
            )
            # Corner bronze knuckle caps
            make_box(
                f"Vit_CornerCap_{sx}_{sy}",
                0.06,
                0.06,
                0.06,
                m["gold"],
                loc=(sx * 0.47, sy * 0.47, 2.25),
                bevel=0.01,
            )

    # Beveled Top Hood Canopy Frame with Recessed Downlight Bezel
    make_box("Vit_TopFrame", 1.02, 1.02, 0.06, m["obsidian"], loc=(0, 0, 2.27), bevel=0.015)
    make_box("Vit_TopGold", 1.05, 1.05, 0.02, m["gold"], loc=(0, 0, 2.24), bevel=0.005)
    make_cylinder("Vit_DownlightGlow", 0.14, 0.14, 0.02, 20, m["glow_warm"], loc=(0, 0, 2.23))

    export_all_glb("luxury_vitrine.glb")


# ---------------------------------------------------------------------------
# 7. GUARDIAN ANTIQUE BRONZE INCENSE BRAZIER / LƯ ĐỒNG CỔ (height ~ 1.45m)
# ---------------------------------------------------------------------------
def build_guardian_brazier():
    reset_scene()
    m = palette()

    # Carved Octagonal Stone Pedestal Stand (z = 0..0.32)
    make_cylinder("Brz_StoneBase", 0.48, 0.44, 0.20, 8, m["obsidian"], loc=(0, 0, 0.10), bevel=0.02)
    make_cylinder("Brz_StoneTop", 0.42, 0.40, 0.10, 8, m["bronze_dark"], loc=(0, 0, 0.25), bevel=0.015)

    # 3 Curved Bronze Tripod Legs (z = 0.28..0.78)
    for i in range(3):
        a = (i / 3) * math.tau + math.pi / 6
        lx, ly = math.cos(a) * 0.22, math.sin(a) * 0.22
        make_cylinder(
            f"Brz_Leg_{i}",
            0.055,
            0.075,
            0.48,
            12,
            m["bronze"],
            loc=(lx, ly, 0.52),
            rot=(math.sin(a) * 0.18, -math.cos(a) * 0.18, 0),
        )
        make_torus(f"Brz_Paw_{i}", 0.05, 0.025, 12, 8, m["gold"], loc=(lx * 1.15, ly * 1.15, 0.31))

    # Sculpted Round Cauldron Belly (z = 0.62..1.18)
    cauldron_profile = [
        (0.06, 0.62),
        (0.24, 0.67),
        (0.36, 0.80),
        (0.39, 0.94),
        (0.34, 1.08),
        (0.30, 1.14),
        (0.36, 1.19),
    ]
    make_lathe("Brz_Cauldron", cauldron_profile, 32, m["bronze"])
    make_torus("Brz_BellyBand", 0.395, 0.025, 32, 10, m["gold"], loc=(0, 0, 0.94))
    make_torus("Brz_PatinaBand", 0.365, 0.02, 32, 8, m["patina"], loc=(0, 0, 0.82))

    # Twin Cloud-Scroll Upright Handles ("Tai Mây")
    for side in (-1, 1):
        make_torus(
            f"Brz_Handle_{side}",
            0.13,
            0.028,
            20,
            10,
            m["gold"],
            loc=(side * 0.38, 0, 1.16),
            rot=(math.pi / 2, 0, 0),
        )

    # Glowing Incense Ember Bed inside Rim
    make_cylinder("Brz_EmberCore", 0.27, 0.24, 0.08, 24, m["ember"], loc=(0, 0, 1.16))

    export_all_glb("guardian_brazier.glb")


if __name__ == "__main__":
    build_rotunda_dome()
    build_rotunda_pillar()
    build_arch_dong_son()
    build_arch_cham_pa()
    build_arch_imperial()
    build_luxury_vitrine()
    build_guardian_brazier()
    print("[DONE] All 7 Museum architectural & prop GLBs exported successfully!")
