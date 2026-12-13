"""
GeoVault — Milestone M11 Blender 5.3 Headless Artifact & Dome Optimizer/Sculptor (`build_artifacts_m11.py`).

Tasks:
  T11.1 — Optimize 2 oversized GLBs below 150 KB (< 153,600 bytes):
    - public/models/artifacts/dong_son_bronze_drum.glb (< 2,500 tris, < 150 KB, preserving 14-ray Ngọc Lũ sunburst, 4 braided handles, 4 rim frogs & bronze patina)
    - public/models/museum/rotunda_dome.glb (< 150 KB, preserving 16 vaulted bronze ribs, dome shell, oculus skylight & 3-tier 24-arm chandelier)

  T11.2 — Craft & export the remaining 16/24 Vietnamese historical artifacts (< 2,500 tris, < 150 KB each):
    Đông Sơn (5):
      1. dong_son_plowshare.glb      — Lưỡi Cày Đồng Cổ Loa
      2. dong_son_battle_axe.glb     — Rìu Chiến Đông Sơn (Rìu Chiến Hài)
      3. dong_son_bronze_mirror.glb  — Gương Đồng Chim Lạc
      4. dong_son_earring.glb        — Khuyên Tai Hai Đầu Thú (ngọc bích xanh)
      5. dong_son_arrowheads.glb     — Mũi Tên Đồng Ba Cạnh Cổ Loa
    Chăm Pa (5):
      6. champa_garuda_relief.glb    — Phù Điêu Chim Thần Garuda (Tháp Mẫm)
      7. champa_linga_yoni.glb       — Linga–Yoni Đá Chạm (Mỹ Sơn)
      8. champa_kosa_mask.glb        — Mặt Nạ Nghi Lễ Kosa Vàng
      9. champa_go_sanh_vase.glb     — Bình Gốm Gò Sành (men nâu vàng)
     10. champa_gold_coin.glb        — Tiền Vàng Hội An Cổ (Thương cảng Đại Chiêm)
    Hoàng Thành Cố Đô (6):
     11. imperial_royal_scroll.glb   — Tranh Cuộn Hoàng Triều
     12. imperial_bodhi_leaf.glb     — Lá Đề Rồng Thời Lý (đất nung)
     13. imperial_ceremonial_sword.glb — Kiếm Nghi Lễ Nạm Ngọc
     14. imperial_jade_pendant.glb   — Ngọc Bội Long Phụng
     15. imperial_celadon_plate.glb  — Đĩa Gốm Men Ngọc Thời Trần
     16. imperial_bronze_coin.glb    — Tiền Đồng Thái Bình Hưng Bảo (tròn lỗ vuông)

Convention:
  - Blender +Z up -> exported with `export_yup=True` -> glTF/Three.js +Y up.
  - Front face oriented toward Blender `-Y` -> glTF `+Z` (directly facing Three.js preview camera).
  - Origin at bottom-center `(0, 0, 0)`, artifacts fit comfortably within `0.6m × 0.6m × 0.6m`.
  - All objects per asset are joined into a single multi-material mesh before GLB export for minimal size and 1 draw call per material.
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
ARTIFACTS_DIR = os.path.join(ROOT_DIR, "public", "models", "artifacts")
MUSEUM_DIR = os.path.join(ROOT_DIR, "public", "models", "museum")
os.makedirs(ARTIFACTS_DIR, exist_ok=True)
os.makedirs(MUSEUM_DIR, exist_ok=True)

MAX_BYTES = 153600  # 150 KB strict ceiling
MAX_ARTIFACT_TRIS = 2500

EXPORT_REPORT = []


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


def artifact_mats():
    return {
        "obsidian": make_mat("Obsidian", (0.048, 0.040, 0.035), metallic=0.28, roughness=0.36),
        "rosewood": make_mat("Rosewood", (0.16, 0.065, 0.042), metallic=0.08, roughness=0.34),
        "ivory": make_mat("Ivory", (0.93, 0.89, 0.78), metallic=0.02, roughness=0.26),
        "bronze": make_mat("Bronze", (0.62, 0.44, 0.19), metallic=0.88, roughness=0.30),
        "bronze_dark": make_mat("BronzeDark", (0.28, 0.20, 0.09), metallic=0.84, roughness=0.40),
        "bronze_mirror": make_mat("BronzeMirror", (0.86, 0.80, 0.66), metallic=0.98, roughness=0.06),
        "patina": make_mat("Patina", (0.16, 0.38, 0.31), metallic=0.52, roughness=0.46),
        "gold": make_mat("Gold", (0.94, 0.72, 0.20), metallic=0.95, roughness=0.18),
        "gold_deep": make_mat("GoldDeep", (0.76, 0.52, 0.13), metallic=0.92, roughness=0.26),
        "electrum": make_mat("Electrum", (0.95, 0.81, 0.36), metallic=0.95, roughness=0.16),
        "steel": make_mat("ForgedSteel", (0.78, 0.81, 0.84), metallic=0.96, roughness=0.14),
        "sandstone": make_mat("Sandstone", (0.66, 0.46, 0.30), metallic=0.04, roughness=0.72),
        "sandstone_dark": make_mat("SandstoneDark", (0.42, 0.27, 0.16), metallic=0.05, roughness=0.78),
        "blue_stone": make_mat("MySonBlueStone", (0.34, 0.37, 0.38), metallic=0.08, roughness=0.56),
        "blue_stone_hi": make_mat("MySonStoneLight", (0.48, 0.50, 0.48), metallic=0.06, roughness=0.48),
        "terracotta": make_mat("ThangLongTerracotta", (0.66, 0.30, 0.17), metallic=0.05, roughness=0.64),
        "terracotta_hi": make_mat("TerracottaOchre", (0.78, 0.45, 0.22), metallic=0.08, roughness=0.52),
        "terracotta_dark": make_mat("TerracottaDark", (0.38, 0.17, 0.10), metallic=0.05, roughness=0.72),
        "go_sanh_glaze": make_mat("GoSanhGlaze", (0.48, 0.29, 0.12), metallic=0.08, roughness=0.22),
        "go_sanh_clay": make_mat("GoSanhClay", (0.36, 0.23, 0.16), metallic=0.02, roughness=0.80),
        "celadon": make_mat(
            "TranCeladon",
            (0.36, 0.68, 0.54),
            metallic=0.06,
            roughness=0.12,
            emission=(0.14, 0.36, 0.26),
            emission_strength=0.12,
        ),
        "celadon_deep": make_mat("TranCeladonDeep", (0.22, 0.48, 0.38), metallic=0.06, roughness=0.14),
        "biscuit": make_mat("PorcelainBiscuit", (0.82, 0.77, 0.68), metallic=0.02, roughness=0.74),
        "jade": make_mat(
            "DongSonJade",
            (0.18, 0.68, 0.52),
            metallic=0.10,
            roughness=0.16,
            emission=(0.08, 0.45, 0.34),
            emission_strength=0.28,
        ),
        "jade_white": make_mat(
            "ImperialJade",
            (0.62, 0.86, 0.74),
            metallic=0.08,
            roughness=0.14,
            emission=(0.24, 0.62, 0.48),
            emission_strength=0.22,
        ),
        "crimson": make_mat("ImperialCrimson", (0.52, 0.07, 0.09), metallic=0.14, roughness=0.28),
        "silk_gold": make_mat("RoyalSilk", (0.89, 0.80, 0.58), metallic=0.06, roughness=0.58),
        "ruby": make_mat(
            "Ruby",
            (0.78, 0.08, 0.14),
            metallic=0.10,
            roughness=0.14,
            emission=(0.65, 0.06, 0.10),
            emission_strength=0.38,
        ),
    }


def dome_mats():
    return {
        "obsidian": make_mat("Obsidian", (0.045, 0.038, 0.032), metallic=0.25, roughness=0.38),
        "bronze": make_mat("AntiqueBronze", (0.58, 0.40, 0.16), metallic=0.88, roughness=0.28),
        "bronze_dark": make_mat("DarkBronze", (0.28, 0.19, 0.08), metallic=0.84, roughness=0.36),
        "gold": make_mat("BurnishedGold", (0.88, 0.65, 0.18), metallic=0.92, roughness=0.22),
        "glow_warm": make_mat(
            "GlowWarm",
            (1.0, 0.94, 0.78),
            metallic=0.0,
            roughness=0.2,
            emission=(1.0, 0.85, 0.48),
            emission_strength=2.6,
        ),
    }


def link_obj(name, mesh, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True):
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    obj.data.materials.append(mat)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def make_box(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, bevel_segs=1, smooth=False):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0.0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel,
            segments=bevel_segs,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, rot=rot, smooth=smooth)


def make_cyl(name, r1, r2, h, segs, mat, loc=(0, 0, 0), rot=(0, 0, 0), cap_ends=True, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=cap_ends, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h
    )
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, rot=rot, smooth=smooth)


def make_sphere(name, r, u_segs, v_segs, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u_segs, v_segments=v_segs, radius=r)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, rot=rot, smooth=True)


def make_torus(
    name,
    R,
    r,
    maj_s,
    min_s,
    mat,
    loc=(0, 0, 0),
    rot=(0, 0, 0),
    arc_start=0.0,
    arc_end=math.tau,
    cap_ends=False,
    scale=(1, 1, 1),
):
    bm = bmesh.new()
    full = abs((arc_end - arc_start) - math.tau) < 1e-4
    ring_count = maj_s if full else maj_s + 1
    rings = []
    for i in range(ring_count):
        t = i / maj_s
        th = arc_start + t * (arc_end - arc_start)
        ct, st = math.cos(th), math.sin(th)
        ring = []
        for j in range(min_s):
            ph = (j / min_s) * math.tau
            cp, sp = math.cos(ph), math.sin(ph)
            rad = R + r * cp
            ring.append(bm.verts.new((rad * ct * scale[0], rad * st * scale[1], r * sp * scale[2])))
        rings.append(ring)
    seg_loops = maj_s if full else maj_s
    for i in range(seg_loops):
        r0 = rings[i]
        r1 = rings[(i + 1) % maj_s] if full else rings[i + 1]
        for j in range(min_s):
            jn = (j + 1) % min_s
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
    if not full and cap_ends and len(rings) >= 2:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, rot=rot, smooth=True)


def make_v_ridge_ring(name, R, width_r, height_z, segs, mat, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Ultra-lean 2-face-per-segment outward V-bevel decorative ring (4 tris/seg instead of 16)."""
    bm = bmesh.new()
    top_ring = []
    mid_ring = []
    bot_ring = []
    for i in range(segs):
        a = (i / segs) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        top_ring.append(bm.verts.new((R * ca, R * sa, height_z)))
        mid_ring.append(bm.verts.new(((R + width_r) * ca, (R + width_r) * sa, 0.0)))
        bot_ring.append(bm.verts.new((R * ca, R * sa, -height_z)))
    for i in range(segs):
        inext = (i + 1) % segs
        bm.faces.new((bot_ring[i], bot_ring[inext], mid_ring[inext], mid_ring[i]))
        bm.faces.new((mid_ring[i], mid_ring[inext], top_ring[inext], top_ring[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, rot=rot, smooth=True)


def make_flat_ridge_ring(name, r_in, r_out, z_lift, segs, mat, loc=(0, 0, 0)):
    """Ultra-lean 2-face-per-segment raised concentric ring on flat top surface (4 tris/seg)."""
    bm = bmesh.new()
    r_mid = 0.5 * (r_in + r_out)
    in_ring, mid_ring, out_ring = [], [], []
    for i in range(segs):
        a = (i / segs) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        in_ring.append(bm.verts.new((r_in * ca, r_in * sa, 0.0)))
        mid_ring.append(bm.verts.new((r_mid * ca, r_mid * sa, z_lift)))
        out_ring.append(bm.verts.new((r_out * ca, r_out * sa, 0.0)))
    for i in range(segs):
        inext = (i + 1) % segs
        bm.faces.new((in_ring[i], mid_ring[i], mid_ring[inext], in_ring[inext]))
        bm.faces.new((mid_ring[i], out_ring[i], out_ring[inext], mid_ring[inext]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, smooth=True)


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


def make_extruded_poly(name, pts_xz, thickness_y, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel_taper=0.0, smooth=False):
    """Extrude a 2D polygon in XZ along Y (-t/2..+t/2), optional edge bevel taper."""
    bm = bmesh.new()
    hy = thickness_y * 0.5
    n = len(pts_xz)
    if bevel_taper > 0.0:
        # 3-layer profile: front bevel inner, mid outer, back bevel inner
        cx = sum(p[0] for p in pts_xz) / n
        cz = sum(p[1] for p in pts_xz) / n
        s = 1.0 - bevel_taper
        front = [bm.verts.new((cx + (x - cx) * s, -hy, cz + (z - cz) * s)) for x, z in pts_xz]
        mid = [bm.verts.new((x, 0.0, z)) for x, z in pts_xz]
        back = [bm.verts.new((cx + (x - cx) * s, hy, cz + (z - cz) * s)) for x, z in pts_xz]
        bm.faces.new(list(reversed(front)))
        bm.faces.new(back)
        for i in range(n):
            inext = (i + 1) % n
            bm.faces.new((front[i], front[inext], mid[inext], mid[i]))
            bm.faces.new((mid[i], mid[inext], back[inext], back[i]))
    else:
        front = [bm.verts.new((x, -hy, z)) for x, z in pts_xz]
        back = [bm.verts.new((x, hy, z)) for x, z in pts_xz]
        bm.faces.new(list(reversed(front)))
        bm.faces.new(back)
        for i in range(n):
            inext = (i + 1) % n
            bm.faces.new((front[i], front[inext], back[inext], back[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, loc=loc, rot=rot, smooth=smooth)


def make_tube_along_points(name, pts, radii, ring_segs, mat, cap_ends=True, smooth=True):
    """Sweep a circular cross-section along 3D polyline `pts` with per-point radius."""
    bm = bmesh.new()
    rings = []
    n = len(pts)
    prev_up = Vector((0, 0, 1))
    for i, p in enumerate(pts):
        pos = Vector(p)
        if i == 0:
            tangent = (Vector(pts[1]) - pos).normalized()
        elif i == n - 1:
            tangent = (pos - Vector(pts[i - 1])).normalized()
        else:
            tangent = (Vector(pts[i + 1]) - Vector(pts[i - 1])).normalized()
        if tangent.length < 1e-6:
            tangent = Vector((0, 0, 1))
        # Stable frame
        ref = prev_up if abs(tangent.dot(prev_up)) < 0.92 else Vector((1, 0, 0))
        side = tangent.cross(ref).normalized()
        up = side.cross(tangent).normalized()
        prev_up = up
        r = radii[i] if isinstance(radii, (list, tuple)) else radii
        ring = []
        for j in range(ring_segs):
            a = (j / ring_segs) * math.tau
            offset = (side * math.cos(a) + up * math.sin(a)) * r
            ring.append(bm.verts.new(pos + offset))
        rings.append(ring)
    for i in range(n - 1):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(ring_segs):
            jn = (j + 1) % ring_segs
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    if cap_ends and len(rings) >= 2:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, smooth=smooth)


def join_and_export_glb(out_dir, filename, max_tris=MAX_ARTIFACT_TRIS):
    mesh_objs = [o for o in bpy.context.collection.objects if o.type == "MESH"]
    assert mesh_objs, f"No meshes in scene for {filename}"

    bpy.ops.object.select_all(action="DESELECT")
    for o in mesh_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = mesh_objs[0]

    # Apply transforms and join into 1 clean multi-material mesh
    if len(mesh_objs) > 1:
        bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    joined.name = os.path.splitext(filename)[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Remove unused UV layers to keep GLB compact (materials are pure Principled BSDF PBR)
    while joined.data.uv_layers:
        joined.data.uv_layers.remove(joined.data.uv_layers[0])

    # Measure world bounding box (Blender Z = glTF Y up)
    verts_world = [joined.matrix_world @ v.co for v in joined.data.vertices]
    xs = [v.x for v in verts_world]
    ys = [v.y for v in verts_world]
    zs = [v.z for v in verts_world]
    dim_x, dim_y, dim_z = max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs)
    min_z = min(zs)

    # Count exact triangulated triangles
    bm = bmesh.new()
    bm.from_mesh(joined.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    tri_count = len(bm.faces)
    vert_count = len(bm.verts)
    bm.free()

    out_path = os.path.join(out_dir, filename)
    bpy.ops.object.select_all(action="DESELECT")
    joined.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_texcoords=False,
    )

    byte_size = os.path.getsize(out_path)
    with open(out_path, "rb") as fh:
        magic = fh.read(4)
    assert magic == b"glTF", f"Invalid GLB header for {filename}"

    rel = os.path.relpath(out_path, ROOT_DIR).replace("\\", "/")
    ok_size = byte_size < MAX_BYTES
    ok_tris = (max_tris is None) or (tri_count < max_tris)
    status = "OK" if (ok_size and ok_tris) else "OVER_BUDGET"
    EXPORT_REPORT.append((rel, byte_size, tri_count, vert_count, max_tris, status, (dim_x, dim_y, dim_z, min_z)))
    print(
        f"[{status}] {rel}: {byte_size} bytes ({byte_size/1024.0:.1f} KB) | "
        f"{tri_count} tris | {vert_count} verts | dims=({dim_x:.2f}x{dim_y:.2f}x{dim_z:.2f}m, z0={min_z:.3f})"
    )


# ===========================================================================
# T11.1 — OPTIMIZED HERO ASSETS (< 150 KB)
# ===========================================================================

def build_optimized_dong_son_bronze_drum():
    """T11.1: Heger I Ngọc Lũ bronze drum optimized < 2,500 tris & < 150 KB."""
    reset_scene()
    m = artifact_mats()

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
    make_lathe("DrumBody", profile, 26, m["bronze"])

    # Patina & Gold decorative ribs along waist & shoulder (lean V-ridge rings)
    for bz, br in [(0.14, 0.170), (0.24, 0.156), (0.37, 0.244)]:
        make_v_ridge_ring(f"PatinaRing_{bz}", br, 0.007, 0.007, 20, m["patina"], loc=(0, 0, bz))
    for bz, br in [(0.02, 0.212), (0.31, 0.192), (0.458, 0.266)]:
        make_v_ridge_ring(f"GoldRib_{bz}", br, 0.006, 0.006, 20, m["gold_deep"], loc=(0, 0, bz))

    # Tympanum patina surface + Raised 14-Ray Ngọc Lũ Sun Star Relief + 3 Concentric Engraved Rings
    make_cyl("TympanumPatina", 0.245, 0.245, 0.005, 26, m["patina"], loc=(0, 0, 0.473))
    make_sphere("SunBoss", 0.042, 12, 6, m["gold"], loc=(0, 0, 0.474), scale=(1, 1, 0.32))
    for r in range(14):
        a = (r / 14) * math.tau
        make_cyl(
            f"SunRay_{r}",
            0.011,
            0.001,
            0.088,
            3,
            m["gold"],
            loc=(math.cos(a) * 0.072, math.sin(a) * 0.072, 0.476),
            rot=(0, math.pi / 2, a),
            cap_ends=False,
            smooth=False,
        )
    for ring_r in (0.128, 0.178, 0.232):
        make_flat_ridge_ring(f"TopBand_{ring_r}", ring_r - 0.005, ring_r + 0.005, 0.0045, 20, m["gold"], loc=(0, 0, 0.475))

    # 4 Symmetrical Braided Double Handles (Quai Kép — outer half-arches)
    for i in range(4):
        a = (i / 4) * math.tau + math.pi / 4
        for offset in (-0.016, 0.016):
            tx, ty = -math.sin(a) * offset, math.cos(a) * offset
            hx = math.cos(a) * 0.228 + tx
            hy = math.sin(a) * 0.228 + ty
            make_torus(
                f"Handle_{i}_{offset}",
                0.044,
                0.0085,
                7,
                4,
                m["gold_deep"],
                loc=(hx, hy, 0.345),
                rot=(math.pi / 2, 0, a + math.pi / 2),
                arc_start=-math.pi * 0.55,
                arc_end=math.pi * 0.55,
                cap_ends=False,
            )

    # 4 Iconic Đông Sơn Perimeter Bronze Frogs on Tympanum Rim
    for i in range(4):
        a = (i / 4) * math.tau
        fx, fy = math.cos(a) * 0.228, math.sin(a) * 0.228
        make_sphere(f"FrogBody_{i}", 0.020, 8, 4, m["gold"], loc=(fx, fy, 0.485), scale=(1.2, 0.9, 0.65))
        make_sphere(
            f"FrogHead_{i}",
            0.012,
            6,
            4,
            m["gold"],
            loc=(fx - math.sin(a) * 0.018, fy + math.cos(a) * 0.018, 0.493),
        )

    join_and_export_glb(ARTIFACTS_DIR, "dong_son_bronze_drum.glb", max_tris=MAX_ARTIFACT_TRIS)


def build_optimized_rotunda_dome():
    """T11.1: 16-rib imperial rotunda dome + oculus + 3-tier 24-arm chandelier optimized < 150 KB."""
    reset_scene()
    m = dome_mats()

    # Main carved cornice ring at z=0 (world y = surfaceY + 5.4)
    make_torus("BaseRing", 6.35, 0.24, 32, 8, m["bronze"], loc=(0, 0, 0.0))
    make_torus("BaseInnerRing", 6.08, 0.10, 32, 6, m["gold"], loc=(0, 0, 0.12))

    # 16 Vaulted Curved Bronze Ribs arching cleanly from R=6.25 (z=0) to R=2.55 (z=3.05)
    num_ribs = 16
    for i in range(num_ribs):
        ang = (i / num_ribs) * math.tau
        bm = bmesh.new()
        steps = 6
        rings = []
        for s in range(steps + 1):
            t = s / steps
            rad = 6.25 * (1 - t) + 2.55 * t + math.sin(t * math.pi) * 0.55
            z = 3.05 * math.sin(t * math.pi * 0.5)
            w = 0.13 * (1 - 0.3 * t)
            d = 0.18 * (1 - 0.25 * t)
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

    # Dark vaulted Dome Shell behind ribs
    shell_profile = [
        (6.42, -0.05),
        (6.15, 0.95),
        (5.45, 1.90),
        (4.30, 2.65),
        (2.65, 3.12),
    ]
    make_lathe("DomeShell", shell_profile, 24, m["obsidian"], cap_ends=False)

    # Skylight Oculus Ring + Warm Glow Disc at z=3.05
    make_torus("OculusRing", 2.62, 0.16, 28, 8, m["gold"], loc=(0, 0, 3.05))
    make_cyl("OculusGlowDisc", 2.50, 2.50, 0.08, 24, m["glow_warm"], loc=(0, 0, 3.15))

    # 3-Tier Grand Antique Bronze Chandelier (24 glowing lanterns: 8 + 10 + 6)
    make_cyl("ChandelierRod", 0.055, 0.055, 4.5, 8, m["bronze_dark"], loc=(0, 0, 0.85))
    make_lathe(
        "ChandelierFinial",
        [(0.01, -1.78), (0.14, -1.62), (0.24, -1.42), (0.14, -1.24), (0.07, -1.10)],
        12,
        m["gold"],
    )

    tiers = [
        (0.55, 1.55, 8),    # upper ring
        (-0.35, 2.15, 10),  # main grand ring
        (-1.05, 1.20, 6),   # lower jewel ring
    ]
    for ti, (tz, tr, count) in enumerate(tiers):
        make_torus(f"ChanRing_{ti}", tr, 0.055, 24, 6, m["bronze"], loc=(0, 0, tz))
        make_torus(f"ChanTrim_{ti}", tr, 0.022, 24, 4, m["gold"], loc=(0, 0, tz + 0.05))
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
                bevel=0.0,
            )
        for li in range(count):
            a = (li / count) * math.tau
            lx, ly = math.cos(a) * tr, math.sin(a) * tr
            make_cyl(f"LanternCup_{ti}_{li}", 0.07, 0.09, 0.06, 6, m["gold"], loc=(lx, ly, tz + 0.06), cap_ends=False)
            make_cyl(f"LanternGlow_{ti}_{li}", 0.055, 0.065, 0.22, 6, m["glow_warm"], loc=(lx, ly, tz + 0.20), cap_ends=False)
            make_cyl(f"LanternCap_{ti}_{li}", 0.08, 0.015, 0.07, 6, m["bronze"], loc=(lx, ly, tz + 0.34), cap_ends=True)

    join_and_export_glb(MUSEUM_DIR, "rotunda_dome.glb", max_tris=None)


# ===========================================================================
# T11.2 — CHAPTER 1: ĐÔNG SƠN (5 ARTIFACTS)
# ===========================================================================

def build_dong_son_plowshare():
    """1. Lưỡi Cày Đồng Cổ Loa — Butterfly-wing socketed bronze plowshare."""
    reset_scene()
    m = artifact_mats()

    # Museum stand plinth + twin support pins
    make_box("Plinth", 0.24, 0.14, 0.034, m["obsidian"], loc=(0, 0, 0.017), bevel=0.005)
    make_box("PlinthTrim", 0.25, 0.15, 0.008, m["gold_deep"], loc=(0, 0, 0.036), bevel=0.002)
    for sx in (-0.065, 0.065):
        make_cyl(f"Pin_{sx}", 0.009, 0.009, 0.08, 8, m["bronze_dark"], loc=(sx, 0, 0.075))

    # Sculpted Cổ Loa butterfly-wing plowshare blade (z = 0.06..0.46)
    # Iconic V-point bottom, sweeping curved butterfly wings, concave top shoulders
    blade_pts = [
        (0.00, 0.065),
        (0.085, 0.145),
        (0.165, 0.245),
        (0.215, 0.345),
        (0.200, 0.395),
        (0.125, 0.385),
        (0.065, 0.365),
        (0.055, 0.475),
        (-0.055, 0.475),
        (-0.065, 0.365),
        (-0.125, 0.385),
        (-0.200, 0.395),
        (-0.215, 0.345),
        (-0.165, 0.245),
        (-0.085, 0.145),
    ]
    make_extruded_poly("PlowBlade", blade_pts, 0.022, m["bronze"], bevel_taper=0.09, smooth=False)

    # Raised central socketed tang sleeve ("họng tra cán") z = 0.23..0.52
    socket_prof = [
        (0.012, 0.17),
        (0.030, 0.26),
        (0.044, 0.36),
        (0.050, 0.46),
        (0.056, 0.51),
        (0.048, 0.525),
    ]
    make_lathe("SocketTang", socket_prof, 16, m["bronze"], loc=(0, 0.010, 0))
    # Socket collar rings + recessed dark opening at top
    make_torus("SocketCollar1", 0.054, 0.007, 18, 6, m["gold_deep"], loc=(0, 0.010, 0.495))
    make_torus("SocketCollar2", 0.049, 0.0055, 18, 6, m["patina"], loc=(0, 0.010, 0.445))
    make_cyl("SocketHole", 0.032, 0.032, 0.012, 12, m["obsidian"], loc=(0, 0.010, 0.522))

    # Central reinforcing spine & decorative patina recessed wing ribs on front (-Y)
    make_cyl("CentralSpine", 0.014, 0.004, 0.28, 6, m["gold_deep"], loc=(0, -0.012, 0.23))
    for side in (-1, 1):
        wing_inlay = [
            (side * 0.045, 0.18),
            (side * 0.135, 0.27),
            (side * 0.165, 0.345),
            (side * 0.075, 0.330),
        ]
        make_extruded_poly(f"PatinaWing_{side}", wing_inlay, 0.025, m["patina"], bevel_taper=0.12)

    join_and_export_glb(ARTIFACTS_DIR, "dong_son_plowshare.glb")


def build_dong_son_battle_axe():
    """2. Rìu Chiến Đông Sơn (Rìu Chiến Hài) — Boot-shaped asymmetrical bronze battle axe."""
    reset_scene()
    m = artifact_mats()

    # Museum stand plinth + twin angled cradle supports
    make_box("Plinth", 0.28, 0.13, 0.032, m["obsidian"], loc=(0, 0, 0.016), bevel=0.005)
    make_box("PlinthTrim", 0.29, 0.14, 0.007, m["gold_deep"], loc=(0, 0, 0.035), bevel=0.002)
    make_cyl("PostLeft", 0.009, 0.009, 0.14, 8, m["bronze_dark"], loc=(-0.09, 0, 0.105))
    make_cyl("PostRight", 0.009, 0.009, 0.11, 8, m["bronze_dark"], loc=(0.08, 0, 0.090))

    # Iconic asymmetric boot/shoe-shaped ("lưỡi xéo hình chiếc hài") axe blade
    axe_pts = [
        (-0.075, 0.365),   # socket neck left
        (0.065, 0.365),    # socket neck right
        (0.095, 0.275),    # instep curve
        (0.185, 0.220),    # sweeping toe upper edge
        (0.225, 0.155),    # pointed toe tip
        (0.165, 0.100),    # curved cutting edge right
        (0.045, 0.085),    # cutting edge mid
        (-0.085, 0.105),   # cutting edge left
        (-0.185, 0.155),   # swept heel tip
        (-0.165, 0.225),   # heel upper edge
        (-0.095, 0.275),   # back neck curve
    ]
    make_extruded_poly("AxeBlade", axe_pts, 0.026, m["bronze"], bevel_taper=0.14, smooth=False)

    # Burnished bevel edge accent along curved cutting edge
    edge_pts = [
        (0.215, 0.155),
        (0.160, 0.106),
        (0.045, 0.092),
        (-0.080, 0.112),
        (-0.175, 0.155),
        (-0.155, 0.178),
        (-0.065, 0.138),
        (0.048, 0.122),
        (0.145, 0.134),
        (0.192, 0.168),
    ]
    make_extruded_poly("EdgeHighlight", edge_pts, 0.014, m["gold"], bevel_taper=0.15)

    # Oval-section socket sleeve ("họng tra cán") rising z = 0.34..0.52
    socket_prof = [
        (0.068, 0.34),
        (0.062, 0.40),
        (0.065, 0.46),
        (0.074, 0.51),
        (0.068, 0.525),
    ]
    obj_sock = make_lathe("AxeSocket", socket_prof, 18, m["bronze"])
    obj_sock.scale = (1.0, 0.62, 1.0)
    make_torus("SocketRing1", 0.068, 0.008, 18, 6, m["gold_deep"], loc=(0, 0, 0.495), scale=(1.0, 0.64, 1.0))
    make_torus("SocketRing2", 0.064, 0.0065, 18, 6, m["patina"], loc=(0, 0, 0.435), scale=(1.0, 0.64, 1.0))
    make_torus("SocketRing3", 0.066, 0.0065, 18, 6, m["gold_deep"], loc=(0, 0, 0.375), scale=(1.0, 0.64, 1.0))
    # Socket interior recess
    hole = make_cyl("SocketCavity", 0.045, 0.045, 0.012, 14, m["obsidian"], loc=(0, 0, 0.522))
    hole.scale = (1.0, 0.58, 1.0)

    # Decorative carved patina cheek medallion & gold border band
    cheek_pts = [
        (-0.085, 0.215),
        (0.085, 0.215),
        (0.125, 0.165),
        (-0.115, 0.165),
    ]
    make_extruded_poly("CheekPatina", cheek_pts, 0.029, m["patina"], bevel_taper=0.10)
    for dx in (-0.055, 0.0, 0.055):
        make_sphere(f"MotifBoss_{dx}", 0.012, 8, 5, m["gold"], loc=(dx, -0.016, 0.192), scale=(1.3, 0.5, 0.8))
        make_sphere(f"MotifBossBack_{dx}", 0.012, 8, 5, m["gold"], loc=(dx, 0.016, 0.192), scale=(1.3, 0.5, 0.8))

    join_and_export_glb(ARTIFACTS_DIR, "dong_son_battle_axe.glb")


def build_dong_son_bronze_mirror():
    """3. Gương Đồng Chim Lạc — Round polished high-tin bronze mirror with ornate back relief."""
    reset_scene()
    m = artifact_mats()

    # Museum cradle stand
    make_box("StandBase", 0.24, 0.14, 0.032, m["obsidian"], loc=(0, 0, 0.016), bevel=0.005)
    make_box("StandGold", 0.25, 0.15, 0.007, m["gold_deep"], loc=(0, 0, 0.035), bevel=0.002)
    for side in (-1, 1):
        make_box(
            f"CradleArm_{side}",
            0.022,
            0.042,
            0.135,
            m["bronze_dark"],
            loc=(side * 0.105, 0.0, 0.095),
            rot=(0, side * 0.24, 0),
            bevel=0.004,
        )

    cz = 0.285
    R = 0.215
    # Main heavy bronze mirror body facing -Y (front) / +Y (ornate back)
    make_cyl("MirrorDisc", R, R, 0.020, 32, m["bronze"], loc=(0, 0, cz), rot=(math.pi / 2, 0, 0))
    # Thick beveled bronze outer rim
    make_torus("MirrorRim", R, 0.015, 32, 8, m["gold_deep"], loc=(0, 0, cz), rot=(math.pi / 2, 0, 0))

    # Front (-Y): Mirror-polished high-tin silver-bronze reflective face
    make_cyl("ReflectiveFace", R - 0.018, R - 0.018, 0.006, 32, m["bronze_mirror"], loc=(0, -0.011, cz), rot=(math.pi / 2, 0, 0))

    # Back (+Y): Patina recessed panel + concentric relief rings + central cord-loop boss + 8 Lạc bird motifs
    make_cyl("BackPatina", R - 0.022, R - 0.022, 0.005, 28, m["patina"], loc=(0, 0.010, cz), rot=(math.pi / 2, 0, 0))
    make_sphere("CentralBoss", 0.036, 12, 6, m["gold"], loc=(0, 0.014, cz), scale=(1.0, 0.65, 1.0))
    make_torus("BossLoop", 0.022, 0.006, 12, 5, m["bronze_dark"], loc=(0, 0.028, cz), rot=(0, math.pi / 2, 0))

    for rr in (0.082, 0.142, 0.188):
        make_torus(f"BackRing_{rr}", rr, 0.0055, 28, 5, m["gold"], loc=(0, 0.013, cz), rot=(math.pi / 2, 0, 0))

    # 8 stylized Lạc bird wing chevrons radiating in the middle band (R = 0.09..0.14)
    for i in range(8):
        a = (i / 8) * math.tau
        bx = math.cos(a) * 0.114
        bz = cz + math.sin(a) * 0.114
        make_cyl(
            f"LacMotif_{i}",
            0.014,
            0.003,
            0.042,
            3,
            m["gold"],
            loc=(bx, 0.016, bz),
            rot=(0, -a + math.pi / 2, 0),
            smooth=False,
        )

    join_and_export_glb(ARTIFACTS_DIR, "dong_son_bronze_mirror.glb")


def build_dong_son_earring():
    """4. Khuyên Tai Hai Đầu Thú — Nephrite jade bicephalous animal earring (Đông Sơn – Sa Huỳnh)."""
    reset_scene()
    m = artifact_mats()

    # Museum stand + slim gilded support stem
    make_box("Plinth", 0.20, 0.13, 0.032, m["obsidian"], loc=(0, 0, 0.016), bevel=0.005)
    make_box("PlinthTrim", 0.21, 0.14, 0.007, m["gold_deep"], loc=(0, 0, 0.035), bevel=0.002)
    make_cyl("SupportPin", 0.007, 0.007, 0.115, 8, m["gold_deep"], loc=(0, 0.012, 0.092))

    cz = 0.275
    # Thick split C-shaped green nephrite jade ring (gap cleanly at top)
    make_torus(
        "JadeRingBody",
        0.105,
        0.026,
        24,
        10,
        m["jade"],
        loc=(0, 0, cz),
        rot=(math.pi / 2, 0, 0),
        arc_start=math.pi * 0.62,
        arc_end=math.tau + math.pi * 0.38,
        cap_ends=True,
    )

    # Symmetrical sculpted twin animal heads projecting left & right from the ring flanks
    for side in (-1, 1):
        # Neck & jawline flare
        make_cyl(
            f"HeadNeck_{side}",
            0.032,
            0.024,
            0.085,
            10,
            m["jade"],
            loc=(side * 0.135, 0, cz - 0.025),
            rot=(0, side * (math.pi * 0.42), 0),
        )
        # Tapered animal snout & jaw
        make_sphere(
            f"Snout_{side}",
            0.026,
            10,
            6,
            m["jade"],
            loc=(side * 0.185, 0, cz - 0.035),
            scale=(1.45, 0.72, 0.85),
        )
        # Raised brow / eye ridge
        make_sphere(
            f"Brow_{side}",
            0.015,
            8,
            5,
            m["jade_white"],
            loc=(side * 0.155, -0.014, cz - 0.008),
            scale=(1.1, 0.7, 0.9),
        )
        make_sphere(
            f"BrowBack_{side}",
            0.015,
            8,
            5,
            m["jade_white"],
            loc=(side * 0.155, 0.014, cz - 0.008),
            scale=(1.1, 0.7, 0.9),
        )
        # Iconic sweeping curved horns curling upward & outward
        horn_pts = [
            (side * 0.125, 0.0, cz + 0.005),
            (side * 0.155, 0.0, cz + 0.055),
            (side * 0.195, 0.0, cz + 0.105),
            (side * 0.220, 0.0, cz + 0.145),
            (side * 0.195, 0.0, cz + 0.175),
        ]
        horn_r = [0.017, 0.015, 0.012, 0.008, 0.004]
        make_tube_along_points(f"Horn_{side}", horn_pts, horn_r, 8, m["jade"])

        # Lower cheek pendant flare (authentic Sa Huỳnh–Đông Sơn ear-lobe chin scroll)
        chin_pts = [
            (side * 0.115, 0.0, cz - 0.055),
            (side * 0.145, 0.0, cz - 0.095),
            (side * 0.115, 0.0, cz - 0.125),
        ]
        make_tube_along_points(f"ChinScroll_{side}", chin_pts, [0.014, 0.011, 0.006], 7, m["jade"])

    # Delicate gilded museum clasp collar at bottom of ring
    make_torus("MountClasp", 0.028, 0.005, 12, 6, m["gold"], loc=(0, 0, cz - 0.105), rot=(0, math.pi / 2, 0))

    join_and_export_glb(ARTIFACTS_DIR, "dong_son_earring.glb")


def build_dong_son_arrowheads():
    """5. Mũi Tên Đồng Ba Cạnh — Trio of Cổ Loa three-winged bronze arrowheads on museum mount."""
    reset_scene()
    m = artifact_mats()

    # Stepped obsidian & bronze museum display base
    make_box("PlinthBase", 0.28, 0.14, 0.032, m["obsidian"], loc=(0, 0, 0.016), bevel=0.005)
    make_box("PlinthStep", 0.22, 0.10, 0.022, m["bronze_dark"], loc=(0, 0, 0.043), bevel=0.004)
    make_box("PlinthTrim", 0.23, 0.11, 0.006, m["gold_deep"], loc=(0, 0, 0.056), bevel=0.0015)

    def add_trilobate_arrowhead(tag, base_loc, tilt_y, scale_h):
        # Build one sharp 3-winged Cổ Loa bronze arrowhead (total length ~0.44m * scale_h)
        bx, by, bz = base_loc
        rot = (0.0, tilt_y, 0.0)
        mat_rot = Euler(rot, "XYZ").to_matrix()

        def world_pt(lx, ly, lz):
            v = mat_rot @ Vector((lx, ly, lz))
            return (bx + v.x, by + v.y, bz + v.z)

        # Slender bronze tang shaft (z = 0..0.19)
        tang_h = 0.19 * scale_h
        make_cyl(
            f"Tang_{tag}",
            0.006,
            0.010,
            tang_h,
            8,
            m["bronze_dark"],
            loc=world_pt(0, 0, tang_h * 0.5),
            rot=rot,
        )
        # Neck collar ring
        make_torus(
            f"Collar_{tag}",
            0.013,
            0.0045,
            12,
            5,
            m["gold_deep"],
            loc=world_pt(0, 0, tang_h),
            rot=rot,
        )

        # 3-Winged aerodynamic blade (z = tang_h .. tang_h + 0.27*scale_h)
        bm = bmesh.new()
        z0 = tang_h
        z_mid = tang_h + 0.055 * scale_h
        z_tip = tang_h + 0.275 * scale_h
        r_inner = 0.011
        r_wing = 0.042 * scale_h
        r_mid_inner = 0.009

        # 6-point star cross-section (3 sharp wing fins + 3 concave flute valleys)
        def make_star_ring(z, r_in, r_out):
            ring = []
            for k in range(6):
                a = (k / 6) * math.tau + math.pi / 6
                rr = r_out if (k % 2 == 0) else r_in
                ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), z)))
            return ring

        r_bot = make_star_ring(z0, r_inner * 0.85, r_wing * 0.72)
        r_max = make_star_ring(z_mid, r_mid_inner, r_wing)
        v_tip = bm.verts.new((0.0, 0.0, z_tip))
        bm.faces.new(list(reversed(r_bot)))
        for k in range(6):
            kn = (k + 1) % 6
            bm.faces.new((r_bot[k], r_bot[kn], r_max[kn], r_max[k]))
            bm.faces.new((r_max[k], r_max[kn], v_tip))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(f"ArrowHead_{tag}")
        bm.to_mesh(mesh)
        bm.free()
        link_obj(f"ArrowHead_{tag}", mesh, m["bronze"], loc=base_loc, rot=rot, smooth=False)

        # Patina core accent along the 3 flutes
        make_cyl(
            f"PatinaCore_{tag}",
            0.011,
            0.002,
            0.18 * scale_h,
            6,
            m["patina"],
            loc=world_pt(0, 0, z0 + 0.105 * scale_h),
            rot=rot,
            smooth=False,
        )

    add_trilobate_arrowhead("Center", (0.0, 0.0, 0.056), 0.0, 1.04)
    add_trilobate_arrowhead("Left", (-0.068, 0.008, 0.056), -0.26, 0.90)
    add_trilobate_arrowhead("Right", (0.068, 0.008, 0.056), 0.26, 0.90)

    join_and_export_glb(ARTIFACTS_DIR, "dong_son_arrowheads.glb")


# ===========================================================================
# T11.2 — CHAPTER 2: CHĂM PA (5 ARTIFACTS)
# ===========================================================================

def build_champa_garuda_relief():
    """6. Phù Điêu Chim Thần Garuda — Tháp Mẫm sandstone high-relief stele."""
    reset_scene()
    m = artifact_mats()

    # Stepped Chăm temple pedestal plinth
    make_box("Plinth1", 0.42, 0.20, 0.045, m["sandstone_dark"], loc=(0, 0, 0.0225), bevel=0.008)
    make_box("Plinth2", 0.36, 0.16, 0.030, m["sandstone"], loc=(0, 0, 0.060), bevel=0.006)

    # Arched backing stele slab (z = 0.075..0.53)
    stele_pts = [
        (-0.165, 0.075),
        (0.165, 0.075),
        (0.175, 0.28),
        (0.150, 0.40),
        (0.085, 0.49),
        (0.000, 0.54),
        (-0.085, 0.49),
        (-0.150, 0.40),
        (-0.175, 0.28),
    ]
    make_extruded_poly("SteleBack", stele_pts, 0.068, m["sandstone"], loc=(0, 0.02, 0), bevel_taper=0.06)

    # Sculpted Heroic Garuda on front (-Y) face
    # Powerful torso & pleated Chăm loincloth
    make_cyl("GarudaTorso", 0.052, 0.066, 0.14, 12, m["sandstone"], loc=(0, -0.028, 0.26))
    make_cyl("GarudaWaist", 0.068, 0.048, 0.10, 12, m["sandstone_dark"], loc=(0, -0.028, 0.155))
    # Gilded Chăm royal pectoral collar & belt
    make_torus("Pectoral", 0.062, 0.011, 14, 6, m["gold_deep"], loc=(0, -0.028, 0.315))
    make_torus("Belt", 0.056, 0.009, 14, 6, m["gold"], loc=(0, -0.028, 0.205))

    # Garuda Head, fierce brows, hooked golden eagle beak & tiered crown
    make_sphere("GarudaHead", 0.046, 12, 7, m["sandstone"], loc=(0, -0.036, 0.375), scale=(1.05, 0.95, 1.0))
    make_cyl(
        "GarudaBeak",
        0.022,
        0.003,
        0.065,
        6,
        m["gold"],
        loc=(0, -0.082, 0.365),
        rot=(math.pi * 0.62, 0, 0),
        smooth=False,
    )
    make_lathe(
        "GarudaCrown",
        [(0.046, 0.405), (0.038, 0.445), (0.024, 0.485), (0.006, 0.525)],
        12,
        m["gold"],
        loc=(0, -0.034, 0),
    )

    # Outstretched Layered Feathered Wings (left & right)
    for side in (-1, 1):
        wing_pts = [
            (side * 0.055, 0.32),
            (side * 0.145, 0.39),
            (side * 0.225, 0.38),
            (side * 0.205, 0.30),
            (side * 0.175, 0.23),
            (side * 0.115, 0.19),
            (side * 0.055, 0.21),
        ]
        make_extruded_poly(f"WingMain_{side}", wing_pts, 0.032, m["sandstone_dark"], loc=(0, -0.020, 0), bevel_taper=0.14)
        # Raised gold feather-tip ridges
        for fi, (fx, fz, fl) in enumerate([(0.135, 0.345, 0.075), (0.155, 0.295, 0.082), (0.135, 0.245, 0.070)]):
            make_box(
                f"Feather_{side}_{fi}",
                fl,
                0.016,
                0.018,
                m["gold_deep"],
                loc=(side * fx, -0.036, fz),
                rot=(0, side * (0.28 - fi * 0.14), 0),
            )
        # Coiled Naga serpent hoods conquered beneath Garuda's talons
        make_torus(
            f"NagaCoil_{side}",
            0.038,
            0.014,
            12,
            6,
            m["sandstone_dark"],
            loc=(side * 0.105, -0.036, 0.115),
            rot=(math.pi / 2, 0, 0),
        )
        make_sphere(f"NagaCrest_{side}", 0.016, 8, 5, m["jade"], loc=(side * 0.138, -0.044, 0.138))

    join_and_export_glb(ARTIFACTS_DIR, "champa_garuda_relief.glb")


def build_champa_linga_yoni():
    """7. Linga–Yoni Đá Chạm — Mỹ Sơn carved blue-grey sandstone pedestal with spout & 3-part Linga."""
    reset_scene()
    m = artifact_mats()

    # Stepped Square Yoni Altar Pedestal (z = 0..0.24)
    make_box("YoniFoot", 0.36, 0.36, 0.048, m["blue_stone"], loc=(0, 0.02, 0.024), bevel=0.008)
    make_box("YoniMolding1", 0.31, 0.31, 0.032, m["blue_stone_hi"], loc=(0, 0.02, 0.064), bevel=0.006)
    make_box("YoniWaist", 0.25, 0.25, 0.072, m["blue_stone"], loc=(0, 0.02, 0.116), bevel=0.006)
    make_box("YoniShoulder", 0.32, 0.32, 0.036, m["blue_stone_hi"], loc=(0, 0.02, 0.170), bevel=0.006)
    make_box("YoniTopBasin", 0.35, 0.35, 0.042, m["blue_stone"], loc=(0, 0.02, 0.208), bevel=0.008)

    # Raised drainage rim border around top basin
    for sx in (-0.155, 0.155):
        make_box(f"RimSide_{sx}", 0.030, 0.33, 0.022, m["blue_stone_hi"], loc=(sx, 0.02, 0.236), bevel=0.004)
    make_box("RimBack", 0.33, 0.030, 0.022, m["blue_stone_hi"], loc=(0, 0.175, 0.236), bevel=0.004)
    # Front split rim flanking the sacred spout
    for sx in (-0.105, 0.105):
        make_box(f"RimFront_{sx}", 0.11, 0.030, 0.022, m["blue_stone_hi"], loc=(sx, -0.135, 0.236), bevel=0.004)

    # Iconic Protruding Yoni Drainage Spout ("vòi thoát nước thiêng") toward -Y
    make_box("SpoutBase", 0.105, 0.135, 0.042, m["blue_stone"], loc=(0, -0.205, 0.206), bevel=0.006)
    for sx in (-0.042, 0.042):
        make_box(f"SpoutWall_{sx}", 0.022, 0.135, 0.024, m["blue_stone_hi"], loc=(sx, -0.205, 0.234), bevel=0.003)
    # Recessed water-channel groove
    make_box("SpoutChannel", 0.056, 0.15, 0.008, m["obsidian"], loc=(0, -0.20, 0.226))

    # Central 3-Part Shiva Linga Shaft (Square Brahma -> Octagonal Vishnu -> Smooth Rounded Rudra)
    make_box("LingaBrahma", 0.125, 0.125, 0.065, m["blue_stone_hi"], loc=(0, 0.02, 0.258), bevel=0.005)
    make_cyl("LingaVishnu", 0.066, 0.062, 0.085, 8, m["blue_stone"], loc=(0, 0.02, 0.330), smooth=False)
    make_torus("LingaCollar", 0.063, 0.007, 20, 6, m["gold_deep"], loc=(0, 0.02, 0.372))
    # Rounded glossy Rudra upper cylinder + hemispherical dome
    rudra_prof = [
        (0.058, 0.372),
        (0.058, 0.455),
        (0.054, 0.480),
        (0.042, 0.502),
        (0.022, 0.516),
        (0.003, 0.522),
    ]
    make_lathe("LingaRudra", rudra_prof, 24, m["blue_stone_hi"], loc=(0, 0.02, 0))

    join_and_export_glb(ARTIFACTS_DIR, "champa_linga_yoni.glb")


def build_champa_kosa_mask():
    """8. Mặt Nạ Nghi Lễ Kosa — Repoussé gold-electrum Linga sheath with Shiva face & crown."""
    reset_scene()
    m = artifact_mats()

    # Dark sandstone ceremonial pedestal base
    make_cyl("BaseStone", 0.155, 0.145, 0.048, 20, m["sandstone_dark"], loc=(0, 0, 0.024))
    make_v_ridge_ring("BaseGoldRing", 0.146, 0.009, 0.009, 20, m["gold_deep"], loc=(0, 0, 0.050))

    # Cylindrical gold-electrum Kosa sheath body (z = 0.05..0.42)
    kosa_prof = [
        (0.132, 0.052),
        (0.118, 0.082),
        (0.112, 0.180),
        (0.114, 0.310),
        (0.110, 0.385),
        (0.092, 0.420),
    ]
    make_lathe("KosaBody", kosa_prof, 22, m["electrum"])
    make_v_ridge_ring("NeckCollar", 0.118, 0.011, 0.011, 20, m["gold_deep"], loc=(0, 0, 0.090))
    make_v_ridge_ring("DiademBand", 0.114, 0.011, 0.011, 20, m["gold"], loc=(0, 0, 0.365))

    # Sculpted Divine Shiva Face in high relief on front (-Y)
    make_sphere("FaceMask", 0.082, 12, 7, m["gold"], loc=(0, -0.052, 0.245), scale=(0.95, 0.85, 1.25))
    make_box("NoseBridge", 0.018, 0.026, 0.062, m["gold"], loc=(0, -0.126, 0.252), rot=(0.14, 0, 0), bevel=0.004)
    for side in (-1, 1):
        make_box(
            f"Brow_{side}",
            0.044,
            0.014,
            0.010,
            m["gold_deep"],
            loc=(side * 0.032, -0.115, 0.288),
            rot=(0, side * 0.14, side * -0.18),
            bevel=0.002,
        )
        make_sphere(
            f"Eye_{side}",
            0.014,
            8,
            4,
            m["electrum"],
            loc=(side * 0.032, -0.114, 0.268),
            scale=(1.3, 0.6, 0.55),
        )
        make_cyl(f"Ear_{side}", 0.014, 0.010, 0.075, 8, m["gold_deep"], loc=(side * 0.114, -0.022, 0.235))
        make_sphere(f"EarGem_{side}", 0.011, 6, 4, m["ruby"], loc=(side * 0.116, -0.024, 0.188))

    make_sphere("Lips", 0.024, 8, 4, m["gold_deep"], loc=(0, -0.120, 0.198), scale=(1.35, 0.55, 0.50))
    make_sphere("ThirdEye", 0.012, 8, 4, m["jade"], loc=(0, -0.116, 0.308), scale=(0.75, 0.65, 1.35))

    # Ornate Tiered Jatamukuta Chignon Crown (z = 0.39..0.55) + Crescent Moon emblem
    crown_prof = [
        (0.095, 0.385),
        (0.088, 0.425),
        (0.070, 0.468),
        (0.048, 0.508),
        (0.022, 0.542),
        (0.004, 0.558),
    ]
    make_lathe("JataCrown", crown_prof, 16, m["gold"])
    for cz_r, cr in [(0.425, 0.088), (0.468, 0.070), (0.506, 0.048)]:
        make_v_ridge_ring(f"CrownTier_{cz_r}", cr, 0.008, 0.008, 16, m["gold_deep"], loc=(0, 0, cz_r))
    make_torus(
        "ShivaCrescent",
        0.028,
        0.007,
        10,
        4,
        m["jade"],
        loc=(0, -0.088, 0.435),
        rot=(math.pi / 2, 0, 0),
        arc_start=math.pi * 1.15,
        arc_end=math.pi * 1.85,
        cap_ends=True,
    )

    join_and_export_glb(ARTIFACTS_DIR, "champa_kosa_mask.glb")


def build_champa_go_sanh_vase():
    """9. Bình Gốm Gò Sành — Broad-shouldered Chăm stoneware jar with warm caramel-brown glaze."""
    reset_scene()
    m = artifact_mats()

    # Unglazed stoneware clay foot ring (z = 0..0.045)
    foot_prof = [
        (0.105, 0.000),
        (0.114, 0.032),
        (0.125, 0.052),
    ]
    make_lathe("StonewareFoot", foot_prof, 28, m["go_sanh_clay"])

    # Glazed Gò Sành ovoid body, broad rounded shoulder, slender neck & rolled rim (z = 0.048..0.54)
    body_prof = [
        (0.124, 0.048),
        (0.162, 0.125),
        (0.188, 0.225),
        (0.194, 0.315),
        (0.172, 0.388),
        (0.118, 0.438),
        (0.072, 0.468),
        (0.068, 0.500),
        (0.092, 0.528),
        (0.088, 0.542),
        (0.068, 0.538),
    ]
    make_lathe("GoSanhBody", body_prof, 30, m["go_sanh_glaze"])
    # Dark stoneware interior mouth recess
    make_cyl("MouthInterior", 0.064, 0.064, 0.025, 20, m["obsidian"], loc=(0, 0, 0.526))

    # Incised terracotta-brown shoulder rings (corded/wave bands)
    for bz, br in [(0.345, 0.186), (0.388, 0.171), (0.432, 0.124)]:
        make_v_ridge_ring(f"ShoulderBand_{bz}", br, 0.0055, 0.005, 28, m["terracotta_dark"], loc=(0, 0, bz))

    # 4 Authentic Gò Sành Small Arched Loop Lugs ("tai gốm") on upper shoulder
    for i in range(4):
        a = (i / 4) * math.tau + math.pi / 4
        lx = math.cos(a) * 0.148
        ly = math.sin(a) * 0.148
        make_torus(
            f"ShoulderLug_{i}",
            0.024,
            0.008,
            10,
            5,
            m["go_sanh_glaze"],
            loc=(lx, ly, 0.405),
            rot=(math.pi / 2, 0, a + math.pi / 2),
            arc_start=-math.pi * 0.55,
            arc_end=math.pi * 0.55,
        )

    join_and_export_glb(ARTIFACTS_DIR, "champa_go_sanh_vase.glb")


def build_champa_gold_coin():
    """10. Tiền Vàng Hội An Cổ — Ancient Đại Chiêm maritime gold trade coin on museum cradle."""
    reset_scene()
    m = artifact_mats()

    # Museum obsidian & bronze stand
    make_box("StandBase", 0.24, 0.13, 0.032, m["obsidian"], loc=(0, 0, 0.016), bevel=0.005)
    make_box("StandTrim", 0.25, 0.14, 0.007, m["gold_deep"], loc=(0, 0, 0.035), bevel=0.002)
    for side in (-1, 1):
        make_box(
            f"Prong_{side}",
            0.018,
            0.036,
            0.095,
            m["bronze_dark"],
            loc=(side * 0.085, 0.0, 0.075),
            rot=(0, side * 0.20, 0),
            bevel=0.003,
        )

    def add_gold_coin(tag, center, radius, thickness, rot_euler, segs=24):
        cx, cy, cz = center
        mat_rot = Euler(rot_euler, "XYZ").to_matrix()

        def wpt(lx, ly, lz):
            v = mat_rot @ Vector((lx, ly, lz))
            return (cx + v.x, cy + v.y, cz + v.z)

        # Main hammered gold disc (facing -Y/+Y before rot_euler)
        disc_rot = (rot_euler[0] + math.pi / 2, rot_euler[1], rot_euler[2])
        make_cyl(f"CoinDisc_{tag}", radius, radius, thickness, segs, m["gold"], loc=center, rot=disc_rot)
        make_torus(f"CoinRim_{tag}", radius, thickness * 0.56, segs, 5, m["gold_deep"], loc=center, rot=disc_rot)

        # Lotus medallion & ancient seal relief on both faces (-Y front, +Y back)
        for face_sign in (-1, 1):
            fy = face_sign * (thickness * 0.5 + 0.003)
            make_torus(
                f"InnerRing_{tag}_{face_sign}",
                radius * 0.72,
                0.005,
                max(14, segs - 4),
                4,
                m["electrum"],
                loc=wpt(0, fy, 0),
                rot=disc_rot,
            )
            make_sphere(
                f"CenterLotus_{tag}_{face_sign}",
                radius * 0.24,
                8,
                4,
                m["electrum"],
                loc=wpt(0, fy, 0),
                scale=(1.0, 0.35, 1.0),
            )
            # 8 embossed lotus petals around centerpiece (crisp faceted lozenge bosses)
            for pi in range(8):
                a = (pi / 8) * math.tau
                px = math.cos(a) * radius * 0.46
                pz = math.sin(a) * radius * 0.46
                make_cyl(
                    f"Petal_{tag}_{face_sign}_{pi}",
                    radius * 0.105,
                    radius * 0.035,
                    0.008,
                    4,
                    m["gold_deep"],
                    loc=wpt(px, fy, pz),
                    rot=disc_rot,
                    smooth=False,
                )

    # Primary hero gold coin standing upright + secondary leaning trade coin
    add_gold_coin("Hero", (-0.015, 0.0, 0.255), 0.185, 0.024, (0.0, 0.0, 0.0), segs=24)
    add_gold_coin("Companion", (0.145, -0.028, 0.140), 0.100, 0.018, (-0.18, 0.0, -0.42), segs=18)

    join_and_export_glb(ARTIFACTS_DIR, "champa_gold_coin.glb")


# ===========================================================================
# T11.2 — CHAPTER 3: HOÀNG THÀNH CỐ ĐÔ (6 ARTIFACTS)
# ===========================================================================

def build_imperial_royal_scroll():
    """11. Tranh Cuộn Hoàng Triều — Semi-unrolled Thăng Long silk scroll with rosewood & ivory rollers."""
    reset_scene()
    m = artifact_mats()

    # Carved rosewood twin-cradle museum display stand (z = 0..0.11)
    make_box("StandBase", 0.44, 0.16, 0.028, m["rosewood"], loc=(0, 0, 0.014), bevel=0.005)
    make_box("StandGold", 0.45, 0.17, 0.007, m["gold_deep"], loc=(0, 0, 0.031), bevel=0.002)
    for sx in (-0.15, 0.15):
        make_box(f"CradlePost_{sx}", 0.032, 0.095, 0.085, m["rosewood"], loc=(sx, 0.01, 0.075), bevel=0.005)
        make_box(f"CradleBack_{sx}", 0.026, 0.026, 0.22, m["rosewood"], loc=(sx, 0.055, 0.18), rot=(-0.24, 0, 0), bevel=0.004)

    # Partially unfurled silk scroll tilted slightly backward (-0.24 rad) so canvas faces camera (-Y)
    tilt = -0.24
    cz = 0.255
    cy = 0.005

    # Curved silk canvas sheet spanning x = -0.19..+0.19, height = 0.26m
    bm = bmesh.new()
    nx, nz = 12, 4
    grid = []
    for ix in range(nx + 1):
        u = (ix / nx) * 2 - 1  # -1..+1
        x = u * 0.19
        # Gentle organic parchment curve bowing slightly forward
        curve_y = -0.016 * (1.0 - u * u)
        row = []
        for iz in range(nz + 1):
            v = (iz / nz) * 2 - 1
            z = v * 0.135
            row.append(bm.verts.new((x, curve_y, z)))
        grid.append(row)
    for ix in range(nx):
        for iz in range(nz):
            bm.faces.new((grid[ix][iz], grid[ix + 1][iz], grid[ix + 1][iz + 1], grid[ix][iz + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # Give slight thickness via manual back layer? Even cleaner: extrude faces 0.006m along +Y
    ret = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces))
    extruded_verts = [e for e in ret["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0.0, 0.007, 0.0), verts=extruded_verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("SilkCanvas")
    bm.to_mesh(mesh)
    bm.free()
    link_obj("SilkCanvas", mesh, m["silk_gold"], loc=(0, cy, cz), rot=(tilt, 0, 0), smooth=True)

    # Top & bottom crimson silk brocade borders + gilded imperial pavilion & river-wave accents on canvas
    mat_t = Euler((tilt, 0, 0), "XYZ").to_matrix()

    def spt(lx, ly, lz):
        v = mat_t @ Vector((lx, ly, lz))
        return (v.x, cy + v.y, cz + v.z)

    for sz in (-0.125, 0.125):
        make_box(f"BrocadeBorder_{sz}", 0.38, 0.011, 0.022, m["crimson"], loc=spt(0, -0.005, sz), rot=(tilt, 0, 0))
        make_box(f"GoldRule_{sz}", 0.38, 0.012, 0.005, m["gold"], loc=spt(0, -0.007, sz - (0.012 if sz > 0 else -0.012)), rot=(tilt, 0, 0))

    # Gilded imperial painting motifs on silk front: imperial palace silhouette + golden sun + river waves
    make_box("PaintRoof1", 0.11, 0.006, 0.016, m["gold"], loc=spt(0.0, -0.018, 0.032), rot=(tilt, 0, 0))
    make_box("PaintRoof2", 0.075, 0.006, 0.014, m["gold"], loc=spt(0.0, -0.018, 0.052), rot=(tilt, 0, 0))
    make_box("PaintHall", 0.085, 0.006, 0.042, m["crimson"], loc=spt(0.0, -0.017, 0.002), rot=(tilt, 0, 0))
    make_sphere("PaintSun", 0.016, 10, 5, m["ruby"], loc=spt(0.11, -0.016, 0.068), scale=(1.0, 0.3, 1.0))
    for wx in (-0.10, 0.0, 0.10):
        make_box(f"PaintWave_{wx}", 0.075, 0.005, 0.009, m["gold_deep"], loc=spt(wx, -0.016, -0.062), rot=(tilt, 0, 0))

    # Left & Right Rolled Scroll Cylinders + Rosewood Rods + Ivory End Caps ("trục gỗ trắc nạm ngà")
    for side in (-1, 1):
        rx = side * 0.205
        # Crimson-backed rolled silk bundle
        make_cyl(f"ScrollRoll_{side}", 0.036, 0.036, 0.275, 16, m["crimson"], loc=spt(rx, 0.016, 0), rot=(tilt, 0, 0))
        make_cyl(f"ScrollInner_{side}", 0.031, 0.031, 0.280, 14, m["silk_gold"], loc=spt(rx, 0.016, 0), rot=(tilt, 0, 0))
        # Rosewood axial rod extending top & bottom
        make_cyl(f"RollerRod_{side}", 0.014, 0.014, 0.355, 12, m["rosewood"], loc=spt(rx, 0.016, 0), rot=(tilt, 0, 0))
        for end_z in (-0.188, 0.188):
            make_cyl(
                f"IvoryCap_{side}_{end_z}",
                0.016,
                0.013,
                0.030,
                12,
                m["ivory"],
                loc=spt(rx, 0.016, end_z),
                rot=(tilt, 0, 0),
            )
            make_torus(
                f"GoldBand_{side}_{end_z}",
                0.016,
                0.0035,
                12,
                5,
                m["gold"],
                loc=spt(rx, 0.016, end_z * 0.90),
                rot=(tilt, 0, 0),
            )

    # Jade scroll toggle & crimson silk tie ribbon on right roller
    make_cyl("JadeToggle", 0.007, 0.007, 0.048, 8, m["jade_white"], loc=spt(0.245, 0.012, -0.02), rot=(tilt, 0.3, 0))

    join_and_export_glb(ARTIFACTS_DIR, "imperial_royal_scroll.glb")


def build_imperial_bodhi_leaf():
    """12. Lá Đề Rồng Thời Lý — Thăng Long terracotta carved Bodhi-leaf roof ornament with Lý dragon."""
    reset_scene()
    m = artifact_mats()

    # Stepped palace roof-ridge tile pedestal base (z = 0..0.09)
    make_box("TilePlinth", 0.30, 0.15, 0.038, m["obsidian"], loc=(0, 0, 0.019), bevel=0.005)
    make_cyl(
        "RidgeTile",
        0.062,
        0.062,
        0.24,
        14,
        m["terracotta_dark"],
        loc=(0, 0, 0.068),
        rot=(0, math.pi / 2, 0),
    )
    make_box("LotusSeat", 0.24, 0.095, 0.034, m["terracotta_hi"], loc=(0, 0, 0.098), bevel=0.006)

    # Iconic Lý Dynasty Pointed Bodhi-Leaf Plaque ("lá đề", z = 0.11..0.55)
    leaf_pts = [
        (-0.115, 0.112),
        (0.115, 0.112),
        (0.175, 0.175),
        (0.195, 0.255),
        (0.172, 0.345),
        (0.118, 0.425),
        (0.052, 0.492),
        (0.000, 0.555),
        (-0.052, 0.492),
        (-0.118, 0.425),
        (-0.172, 0.345),
        (-0.195, 0.255),
        (-0.175, 0.175),
    ]
    make_extruded_poly("BodhiLeafBody", leaf_pts, 0.042, m["terracotta"], bevel_taper=0.08, smooth=False)

    # Inner recessed darker panel on both faces
    inner_pts = [(x * 0.78, 0.125 + (z - 0.112) * 0.80) for x, z in leaf_pts]
    make_extruded_poly("BodhiInnerField", inner_pts, 0.046, m["terracotta_dark"], bevel_taper=0.05)

    # Sculpted Flame-Scroll Border Beads along outer leaf curve
    flame_locs = [
        (0.0, 0.545),
        (-0.065, 0.475), (0.065, 0.475),
        (-0.132, 0.398), (0.132, 0.398),
        (-0.180, 0.305), (0.180, 0.305),
        (-0.184, 0.205), (0.184, 0.205),
    ]
    for idx, (fx, fz) in enumerate(flame_locs):
        make_sphere(f"FlameBead_{idx}", 0.018, 8, 5, m["terracotta_hi"], loc=(fx, 0, fz), scale=(0.95, 1.35, 1.1))

    # Sculpted S-Curved Lý Dynasty Dragon Relief ("rồng thời Lý") on front (-Y) & back (+Y)
    for face_sign in (-1, 1):
        fy = face_sign * 0.028
        dragon_pts = [
            (-0.085, fy, 0.165),
            (0.025, fy, 0.195),
            (0.095, fy, 0.245),
            (0.035, fy, 0.295),
            (-0.075, fy, 0.325),
            (-0.045, fy, 0.385),
            (0.035, fy, 0.415),
        ]
        dragon_r = [0.008, 0.015, 0.019, 0.018, 0.017, 0.015, 0.012]
        make_tube_along_points(f"LyDragon_{face_sign}", dragon_pts, dragon_r, 8, m["gold_deep"])
        # Dragon head crest & flaming pearl
        make_sphere(f"DragonHead_{face_sign}", 0.022, 8, 5, m["gold"], loc=(0.042, fy * 1.1, 0.418), scale=(1.25, 0.8, 0.95))
        make_sphere(f"FlamingPearl_{face_sign}", 0.017, 8, 5, m["jade"], loc=(-0.005, fy * 1.15, 0.365))

    join_and_export_glb(ARTIFACTS_DIR, "imperial_bodhi_leaf.glb")


def build_imperial_ceremonial_sword():
    """13. Kiếm Nghi Lễ Nạm Ngọc — Imperial court sword on crimson lacquer & gold twin-post rack."""
    reset_scene()
    m = artifact_mats()

    # Imperial crimson-lacquer & gold display rack (z = 0..0.24)
    make_box("RackBase", 0.42, 0.13, 0.028, m["obsidian"], loc=(0, 0, 0.014), bevel=0.005)
    make_box("RackGold", 0.43, 0.14, 0.007, m["gold"], loc=(0, 0, 0.031), bevel=0.002)
    make_box("RackPostLeft", 0.028, 0.044, 0.14, m["crimson"], loc=(-0.125, 0, 0.105), bevel=0.004)
    make_box("RackPostRight", 0.028, 0.044, 0.25, m["crimson"], loc=(0.125, 0, 0.160), bevel=0.004)
    for px, pz in [(-0.125, 0.180), (0.125, 0.290)]:
        make_torus(f"RackCradle_{px}", 0.022, 0.006, 10, 5, m["gold"], loc=(px, 0, pz), rot=(math.pi / 2, 0, 0), arc_start=math.pi, arc_end=math.tau)

    # Sword centered at (0, 0, 0.255), tilted at a heroic 26° diagonal angle!
    ang = -0.45  # hilt bottom-left, blade tip upper-right
    origin = Vector((0.0, 0.0, 0.255))
    rot_e = (0.0, ang, 0.0)
    mat_r = Euler(rot_e, "XYZ").to_matrix()

    def spt(lx, ly, lz):
        v = mat_r @ Vector((lx, ly, lz))
        return (origin.x + v.x, origin.y + v.y, origin.z + v.z)

    # Forged steel double-edged blade (local x = -0.08 .. +0.28) with crisp diamond cross-section
    bm = bmesh.new()
    # Cross-section stations along X: (x, half_z_width, half_y_thick)
    stations = [
        (-0.085, 0.024, 0.009),
        (0.050, 0.021, 0.008),
        (0.185, 0.017, 0.0065),
        (0.245, 0.012, 0.0045),
    ]
    rings = []
    for sx, hz, hy in stations:
        rings.append([
            bm.verts.new((sx, 0.0, hz)),
            bm.verts.new((sx, hy, 0.0)),
            bm.verts.new((sx, 0.0, -hz)),
            bm.verts.new((sx, -hy, 0.0)),
        ])
    v_tip = bm.verts.new((0.285, 0.0, 0.0))
    bm.faces.new(list(reversed(rings[0])))
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(4):
            jn = (j + 1) % 4
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    for j in range(4):
        jn = (j + 1) % 4
        bm.faces.new((rings[-1][j], rings[-1][jn], v_tip))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("SwordBlade")
    bm.to_mesh(mesh)
    bm.free()
    link_obj("SwordBlade", mesh, m["steel"], loc=origin, rot=rot_e, smooth=False)

    # Gilded Dragon-Wing Crossguard ("chắn tay") at local x = -0.095
    make_box("GuardCore", 0.032, 0.036, 0.115, m["gold"], loc=spt(-0.095, 0, 0), rot=rot_e, bevel=0.007)
    for sz in (-0.062, 0.062):
        make_sphere(f"GuardTip_{sz}", 0.018, 8, 5, m["gold_deep"], loc=spt(-0.088, 0, sz), scale=(1.2, 0.85, 1.1))
    # Central Jade cabochon inlaid on front & back of crossguard
    for sy in (-0.019, 0.019):
        make_sphere(f"GuardJade_{sy}", 0.015, 10, 6, m["jade"], loc=spt(-0.095, sy, 0), scale=(0.9, 0.55, 1.2))

    # Crimson-lacquer & gold wire-banded hilt grip (local x = -0.11 .. -0.225)
    make_cyl("HiltGrip", 0.015, 0.017, 0.115, 12, m["crimson"], loc=spt(-0.168, 0, 0), rot=(0, ang + math.pi / 2, 0))
    for gx in (-0.132, -0.168, -0.204):
        make_torus(f"GripBand_{gx}", 0.017, 0.004, 12, 5, m["gold"], loc=spt(gx, 0, 0), rot=(0, ang + math.pi / 2, 0))

    # Imperial Lotus Gold Pommel + Ruby Finial Gem (local x = -0.24)
    make_sphere("PommelOrb", 0.026, 12, 6, m["gold"], loc=spt(-0.240, 0, 0), scale=(1.1, 0.9, 1.0))
    make_sphere("PommelRuby", 0.014, 8, 5, m["ruby"], loc=spt(-0.266, 0, 0))

    join_and_export_glb(ARTIFACTS_DIR, "imperial_ceremonial_sword.glb")


def build_imperial_jade_pendant():
    """14. Ngọc Bội Long Phụng — Pierced imperial nephrite jade pendant on rosewood arch frame."""
    reset_scene()
    m = artifact_mats()

    # Rosewood & gold hanging display arch frame (z = 0..0.53)
    make_box("FrameBase", 0.30, 0.13, 0.030, m["rosewood"], loc=(0, 0, 0.015), bevel=0.005)
    make_box("FrameGold", 0.31, 0.14, 0.006, m["gold_deep"], loc=(0, 0, 0.033), bevel=0.0015)
    for sx in (-0.125, 0.125):
        make_cyl(f"FramePost_{sx}", 0.011, 0.010, 0.455, 10, m["rosewood"], loc=(sx, 0, 0.260))
        make_torus(f"PostRing_{sx}", 0.013, 0.0035, 10, 5, m["gold"], loc=(sx, 0, 0.055))
    make_box("FrameTopBeam", 0.31, 0.026, 0.026, m["rosewood"], loc=(0, 0, 0.495), bevel=0.005)
    for sx in (-0.165, 0.165):
        make_sphere(f"BeamFinial_{sx}", 0.015, 8, 5, m["gold"], loc=(sx, 0, 0.502), scale=(1.2, 0.85, 0.85))
    # Suspension silk cord from top beam to jade pendant
    make_cyl("TopCord", 0.004, 0.004, 0.065, 6, m["crimson"], loc=(0, 0, 0.455))

    # Central Openwork Nephrite Jade Bi-Disc ("Ngọc Bội Long Phụng") centered at z = 0.295
    cz = 0.295
    # Outer pierced jade ring
    make_torus("JadeOuterRing", 0.105, 0.024, 28, 10, m["jade_white"], loc=(0, 0, cz), rot=(math.pi / 2, 0, 0), scale=(1.0, 1.0, 0.48))
    # Inner decorative jade ring
    make_torus("JadeInnerRing", 0.056, 0.012, 22, 8, m["jade"], loc=(0, 0, cz), rot=(math.pi / 2, 0, 0), scale=(1.0, 1.0, 0.55))

    # Openwork carved Dragon (left/top) & Phoenix (right/bottom) relief arcs bridging outer & inner rings
    for side in (-1, 1):
        arc_pts = [
            (side * 0.055, 0.0, cz + side * 0.045),
            (side * 0.095, -0.008, cz + side * 0.082),
            (side * 0.128, -0.004, cz + side * 0.025),
            (side * 0.122, 0.004, cz - side * 0.048),
            (side * 0.068, 0.0, cz - side * 0.062),
        ]
        make_tube_along_points(f"JadeMotif_{side}", arc_pts, [0.011, 0.014, 0.015, 0.013, 0.009], 7, m["jade"])
        # Cloud-crest scroll lugs around outer perimeter
        for a_deg in (35, 145):
            a = math.radians(a_deg if side > 0 else -a_deg)
            make_sphere(
                f"CloudCrest_{side}_{a_deg}",
                0.017,
                8,
                5,
                m["jade_white"],
                loc=(math.cos(a) * 0.132, 0, cz + math.sin(a) * 0.132),
                scale=(1.1, 0.52, 1.0),
            )

    # Gold suspension bail + jade bead at top of pendant
    make_sphere("TopGoldBail", 0.015, 8, 5, m["gold"], loc=(0, 0, cz + 0.132))
    # Crimson silk royal knot + hanging silk tassel below pendant (z = 0.06..0.165)
    make_sphere("SilkKnot", 0.015, 8, 5, m["crimson"], loc=(0, 0, cz - 0.138))
    make_cyl("GoldTasselCap", 0.012, 0.015, 0.018, 10, m["gold"], loc=(0, 0, cz - 0.158))
    make_cyl("SilkTassel", 0.022, 0.012, 0.088, 10, m["crimson"], loc=(0, 0, cz - 0.208))

    join_and_export_glb(ARTIFACTS_DIR, "imperial_jade_pendant.glb")


def build_imperial_celadon_plate():
    """15. Đĩa Gốm Men Ngọc Thời Trần — Deep-welled jade-celadon porcelain dish on rosewood easel."""
    reset_scene()
    m = artifact_mats()

    # Rosewood museum plate easel stand (z = 0..0.28)
    make_box("EaselFoot", 0.19, 0.17, 0.022, m["rosewood"], loc=(0, 0.01, 0.011), bevel=0.004)
    for sx in (-0.068, 0.068):
        make_box(f"EaselLegF_{sx}", 0.018, 0.020, 0.27, m["rosewood"], loc=(sx, 0.015, 0.145), rot=(0.24, 0, 0), bevel=0.003)
        make_box(f"EaselLegB_{sx}", 0.016, 0.018, 0.24, m["rosewood"], loc=(sx, 0.085, 0.130), rot=(-0.32, 0, 0), bevel=0.003)
        make_box(f"EaselLip_{sx}", 0.018, 0.048, 0.020, m["gold_deep"], loc=(sx, -0.055, 0.042), bevel=0.003)

    # Trần dynasty celadon plate tilted proudly facing -Y (camera front)
    plate_loc = (0.0, -0.018, 0.268)
    plate_rot = (math.pi * 0.5 - 0.30, 0.0, 0.0)  # +Z axis points toward -Y & slightly up

    # Smooth porcelain cross-section lathe (closed hollow profile: underside foot -> outer wall -> rim -> deep inner well)
    plate_prof = [
        (0.003, -0.032),   # center underside
        (0.086, -0.032),   # inner foot ring
        (0.094, -0.042),   # foot ring bottom
        (0.104, -0.042),   # foot ring outer edge
        (0.112, -0.028),   # lower curve
        (0.168, -0.008),   # outer cavetto wall
        (0.218, 0.024),    # flared rim outer
        (0.224, 0.034),    # rounded lip
        (0.212, 0.038),    # lip inner
        (0.162, 0.008),    # inner cavetto wall
        (0.102, -0.014),   # well slope
        (0.078, -0.018),   # well floor edge
        (0.003, -0.018),   # well center
    ]
    make_lathe("CeladonDish", plate_prof, 32, m["celadon"], loc=plate_loc, rot=plate_rot, cap_ends=False)

    # Authentic unglazed pale biscuit foot ring on back
    mat_p = Euler(plate_rot, "XYZ").to_matrix()

    def ppt(lx, ly, lz):
        v = mat_p @ Vector((lx, ly, lz))
        return (plate_loc[0] + v.x, plate_loc[1] + v.y, plate_loc[2] + v.z)

    make_torus("BiscuitFoot", 0.099, 0.006, 24, 5, m["biscuit"], loc=ppt(0, 0, -0.042), rot=plate_rot)

    # Carved under-glaze lotus medallion in center well + 12 delicate radial lotus-petal ribs
    make_torus("WellRing", 0.086, 0.004, 24, 5, m["celadon_deep"], loc=ppt(0, 0, -0.015), rot=plate_rot)
    make_sphere("LotusCore", 0.022, 10, 5, m["celadon_deep"], loc=ppt(0, 0, -0.016), rot=plate_rot, scale=(1.0, 1.0, 0.25))

    # Build all 12 under-glaze lotus petals in dish local space, then orient with plate_rot
    bm = bmesh.new()
    for i in range(12):
        a = (i / 12) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        tx, ty = -sa, ca
        # Petal along cavetto slope from r=0.092 (z=-0.013) to r=0.175 (z=0.013)
        p0 = bm.verts.new((ca * 0.092 - tx * 0.008, sa * 0.092 - ty * 0.008, -0.012))
        p1 = bm.verts.new((ca * 0.092 + tx * 0.008, sa * 0.092 + ty * 0.008, -0.012))
        p2 = bm.verts.new((ca * 0.168 + tx * 0.015, sa * 0.168 + ty * 0.015, 0.012))
        p3 = bm.verts.new((ca * 0.184, sa * 0.184, 0.020))
        p4 = bm.verts.new((ca * 0.168 - tx * 0.015, sa * 0.168 - ty * 0.015, 0.012))
        bm.faces.new((p0, p1, p2, p3, p4))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("LotusPetals")
    bm.to_mesh(mesh)
    bm.free()
    link_obj("LotusPetals", mesh, m["celadon_deep"], loc=plate_loc, rot=plate_rot, smooth=True)

    join_and_export_glb(ARTIFACTS_DIR, "imperial_celadon_plate.glb")


def build_imperial_bronze_coin():
    """16. Tiền Đồng Thái Bình Hưng Bảo (970 CE) — Cast bronze coin with TRUE through-cut square hole."""
    reset_scene()
    m = artifact_mats()

    # Obsidian & gold museum display stand
    make_box("StandBase", 0.24, 0.13, 0.032, m["obsidian"], loc=(0, 0, 0.016), bevel=0.005)
    make_box("StandTrim", 0.25, 0.14, 0.007, m["gold_deep"], loc=(0, 0, 0.035), bevel=0.002)
    for side in (-1, 1):
        make_box(
            f"Prong_{side}",
            0.018,
            0.038,
            0.092,
            m["bronze_dark"],
            loc=(side * 0.088, 0.0, 0.075),
            rot=(0, side * 0.22, 0),
            bevel=0.003,
        )

    cz = 0.260
    R_out = 0.195
    R_inner_rim = 0.172
    sq_half = 0.056  # true square central aperture half-width
    sq_rim = 0.068
    hy = 0.011       # recessed field half-thickness
    hy_rim = 0.015   # raised rim half-thickness

    # Build true manifold circular coin with square center hole using 32 radial rays (8 per quadrant)!
    bm = bmesh.new()
    segs = 32
    front_in, front_out, back_in, back_out = [], [], [], []
    for i in range(segs):
        a = (i / segs) * math.tau + math.pi / 4  # align corners of square cleanly at i = 0, 8, 16, 24!
        ca, sa = math.cos(a), math.sin(a)
        # Ray intersection with square [-sq_half, sq_half]^2
        m_max = max(abs(ca), abs(sa))
        ix = (ca / m_max) * sq_half
        iz = (sa / m_max) * sq_half
        ox = ca * R_out
        oz = sa * R_out
        front_in.append(bm.verts.new((ix, -hy, cz + iz)))
        front_out.append(bm.verts.new((ox, -hy, cz + oz)))
        back_in.append(bm.verts.new((ix, hy, cz + iz)))
        back_out.append(bm.verts.new((ox, hy, cz + oz)))

    for i in range(segs):
        inext = (i + 1) % segs
        # Front face (-Y)
        bm.faces.new((front_in[i], front_out[i], front_out[inext], front_in[inext]))
        # Back face (+Y)
        bm.faces.new((back_in[i], back_in[inext], back_out[inext], back_out[i]))
        # Outer cylindrical wall
        bm.faces.new((front_out[i], back_out[i], back_out[inext], front_out[inext]))
        # Inner square hole wall
        bm.faces.new((front_in[i], front_in[inext], back_in[inext], back_in[i]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("CoinBody")
    bm.to_mesh(mesh)
    bm.free()
    link_obj("CoinBody", mesh, m["patina"], smooth=False)

    # Raised antique bronze outer circular rim
    make_torus("OuterRim", R_out - 0.010, hy_rim, 32, 8, m["bronze"], loc=(0, 0, cz), rot=(math.pi / 2, 0, 0))

    # Raised antique bronze inner square collar framing the central hole (front & back)
    for side in (-1, 1):
        make_box(f"SqBarH_{side}", sq_rim * 2, hy_rim * 2.05, 0.013, m["bronze"], loc=(0, 0, cz + side * (sq_half + 0.006)), bevel=0.002)
        make_box(f"SqBarV_{side}", 0.013, hy_rim * 2.05, sq_rim * 2, m["bronze"], loc=(side * (sq_half + 0.006), 0, cz), bevel=0.002)

    # 4 Raised Calligraphic Relief Characters ("Thái – Bình – Hưng – Bảo") on front (-Y)
    # Top, Bottom, Right, Left quadrants
    char_quads = [
        ("Thai", 0.0, cz + 0.118),
        ("Binh", 0.0, cz - 0.118),
        ("Hung", 0.118, cz),
        ("Bao", -0.118, cz),
    ]
    for cname, qx, qz in char_quads:
        # Stylized 3-stroke cast bronze seal calligraphy strokes
        make_box(f"CharH1_{cname}", 0.044, 0.008, 0.009, m["gold_deep"], loc=(qx, -hy - 0.003, qz + 0.013))
        make_box(f"CharH2_{cname}", 0.036, 0.008, 0.008, m["gold_deep"], loc=(qx, -hy - 0.003, qz - 0.012))
        make_box(f"CharV_{cname}", 0.009, 0.008, 0.044, m["gold_deep"], loc=(qx, -hy - 0.003, qz))

    # Back (+Y): Single iconic Đinh dynasty reign mark ("Đinh") above the square hole
    make_box("DinhTop", 0.046, 0.008, 0.010, m["gold_deep"], loc=(0.0, hy + 0.003, cz + 0.130))
    make_box("DinhStem", 0.010, 0.008, 0.038, m["gold_deep"], loc=(0.0, hy + 0.003, cz + 0.112))

    join_and_export_glb(ARTIFACTS_DIR, "imperial_bronze_coin.glb")


# ===========================================================================
# MAIN ENTRYPOINT
# ===========================================================================

def main():
    # T11.1 — Optimize 2 oversized GLBs
    build_optimized_dong_son_bronze_drum()
    build_optimized_rotunda_dome()

    # T11.2 — 5 remaining Đông Sơn artifacts
    build_dong_son_plowshare()
    build_dong_son_battle_axe()
    build_dong_son_bronze_mirror()
    build_dong_son_earring()
    build_dong_son_arrowheads()

    # T11.2 — 5 remaining Chăm Pa artifacts
    build_champa_garuda_relief()
    build_champa_linga_yoni()
    build_champa_kosa_mask()
    build_champa_go_sanh_vase()
    build_champa_gold_coin()

    # T11.2 — 6 remaining Hoàng Thành Cố Đô artifacts
    build_imperial_royal_scroll()
    build_imperial_bodhi_leaf()
    build_imperial_ceremonial_sword()
    build_imperial_jade_pendant()
    build_imperial_celadon_plate()
    build_imperial_bronze_coin()

    print("\n=== M11 BLENDER EXPORT SUMMARY ===")
    over = []
    for rel, size, tris, verts, max_t, status, dims in EXPORT_REPORT:
        dx, dy, dz, z0 = dims
        print(
            f"  [{status:11s}] {rel:52s} | {size:6d} B ({size/1024:5.1f} KB) | "
            f"{tris:4d} tris | dims=({dx:.2f}x{dy:.2f}x{dz:.2f}m, z0={z0:.3f})"
        )
        if status != "OK":
            over.append((rel, size, tris, max_t))
    if over:
        raise RuntimeError(f"Some models exceeded budget: {over}")
    print(f"[DONE] Exported & verified {len(EXPORT_REPORT)} GLB files cleanly (< 150 KB each)!")


if __name__ == "__main__":
    main()
