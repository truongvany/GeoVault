---
name: blender-mcp-craft
description: GeoVault Blender + ahujasid/mcp-for-blender 3D hero asset pipeline for museum architecture, props, and Vietnamese historical artifacts exported as optimized GLB files.
---

# GeoVault BlenderMCP 3D Asset Pipeline

## Interactive Connection (`ahujasid/mcp-for-blender`)
1. Addon source is installed at `tools/mcp-for-blender/addon.py` inside the workspace.
2. In Blender: `Edit > Preferences > Add-ons > Install...` -> select `tools/mcp-for-blender/addon.py` -> enable **Interface: Blender MCP** -> click **Connect to Claude/MCP server** in the 3D Viewport `N` sidebar.
3. MCP server command: `uvx blender-mcp`.

## Automated Headless Pipeline (`bpy` + `bmesh`)
- Scripts live in `scripts/blender/`:
  - `build_museum_assets.py` -> exports 7 architectural & prop `.glb` assets to `public/models/museum/`
  - `build_hero_artifacts.py` -> exports 8 flagship Vietnamese artifact `.glb` assets to `public/models/artifacts/`
- Run with:
  ```powershell
  blender --background --python scripts/blender/build_museum_assets.py
  blender --background --python scripts/blender/build_hero_artifacts.py
  ```

## GeoVault GLB Export Standards
- **Origin:** Bottom-center `(0, 0, 0)` with `+Y` up (glTF 2.0 standard).
- **Scale:** Artifacts fit inside `0.6m × 0.6m × 0.6m`; architectural assets use exact world meters matching `MuseumScene.tsx`.
- **Shading & Materials:** Always apply smooth normals / bevel modifiers and Principled BSDF metallic/roughness PBR materials (antique bronze patina `#B88A3E`, obsidian basalt `#14110F`, Chăm terracotta `#9A4628`, imperial crimson lacquer `#6E1418`, gilded gold `#EAB308`, Đông Sơn jade `#2DD4BF`).
- **Registration:** Every exported `.glb` is registered in `public/models/manifest.json` and loaded reactively via `GlbWithFallback.tsx` with mandatory procedural fallback.
