# Phase M3 Implementation Plan — Tactile 3D FPS Visuals, Procedural Audio & Base Camp Hub

> **Milestone:** M3 (`T3.1` → `T3.5`)  
> **Tracks:** Track B (`src/scene/`, `src/audio/`) + Track C (`src/ui/`)  
> **Source of Truth:** [spec.md](../spec.md), [game-play.md](../game-play.md), [AGENTS.md](../AGENTS.md), [SKILL.md](../SKILL.md)  
> **Hard Guardrails:**
> - **60 FPS WebGL2:** Max **1 dynamic `THREE.SpotLight`** (handheld Flashlight, `castShadow = false`). **Zero** `THREE.PointLight` per Cave Illuminator (all cave lighting flows through `voxelLighting.ts` BFS vertex colors).
> - **Zero React State Voxels:** `VoxelWorldRenderer`, `PlacedEntities`, `DigParticles`, and `FirstPersonRig` read mutable typed arrays / queues from `src/store/worldRuntime.ts` inside `useFrame` — never store voxel arrays or 60 Hz particles in Zustand.
> - **Dirty Chunk Throttling:** Rebuild at most **4 dirty chunks per frame** (`MAX_CHUNKS_PER_FRAME = 4`), sorted nearest-to-player first.
> - **Hybrid 3D Asset Policy:** Terrain is 100% Procedural Smooth Voxel (Marching Cubes). Hero assets (Tools, Chests, Camp Props) go through `GlbWithFallback` (`public/models/<category>/<id>.glb` + mandatory procedural fallback; zero 404 console spam when `public/models/` is empty).
> - **Strict `.dispose()` Lifecycle:** Every manually allocated `BufferGeometry`, `Material`, and `CanvasTexture` is disposed on chunk rebuild, seed/chapter reset, and unmount.

---

## 0. Cross-Track Integration Contracts (Track A → Track B/C)

Synced 1:1 with `src/types/game.ts`, `src/data/*.ts`, `plans/phase-m1-voxel.md` (T1.5), and `plans/phase-m2-gameplay.md` (T2.4). Track B/C consumes these exact types from `src/store/worldRuntime.ts` and `src/store/useGameStore.ts`:

```ts
// Consumed inside useFrame via worldRuntime.drainFxQueue() / drainAudioQueue() — ZERO React re-renders
export interface DigFxEvent {
  kind: 'debris' | 'spark' | 'coin' | 'shard' | 'clay_dust' | 'explosion';
  position: Vec3Tuple;
  normal?: Vec3Tuple;
  colorHex: string;
  count: number;
  amountRf?: number;
  amountKp?: number;
}

export interface AudioEvent {
  kind:
    | 'dig_hit' | 'dig_carve' | 'clay_buffer' | 'clay_damage'
    | 'brush_sweep' | 'chest_extracted' | 'radar_ping'
    | 'coin_drop' | 'shard_drop' | 'bomb_tick' | 'bomb_explode'
    | 'unbox_fanfare' | 'tool_switch' | 'flashlight_toggle'
    | 'ladder_place' | 'illuminator_place' | 'spray_use' | 'ui_click';
  stratumId?: StratumId;
  proximity?: number;     // 0..1 for radar_ping
  progress?: number;      // 0..1 for bomb_tick
  isSeismic?: boolean;
  rarity?: ArtifactRarity;
}

// Exact union shared with useGameStore.ts (T2.4)
export type ActiveModalId =
  | null
  | 'chest_unbox'
  | 'forge_shop'
  | 'lore_desk'
  | 'chapter_map'
  | 'artifact_inspect'
  | 'coop_lobby';

export type InteractableKind =
  | 'appraisal_desk'
  | 'forge_shop'
  | 'lore_desk'
  | 'museum_portal'
  | 'chapter_map'
  | 'museum_pedestal'
  | 'placed_ladder';

export interface WorldInteractable {
  id: string;
  kind: InteractableKind;
  position: Vec3Tuple;
  radiusM: number;
  labelVi: string;
  artifactId?: string;
}

export interface CrosshairTarget {
  kind: 'none' | 'stratum' | 'chest_clay' | 'interactable';
  distance: number;
  stratumId?: StratumId;
  digProgress?: number;     // 0..1
  chestId?: string;
  chestTier?: ChestTier;
  clayRemaining?: number;   // 0..100
  integrity?: number;       // 20..100
  interactableKind?: InteractableKind;
  interactableId?: string;
  labelVi?: string;
}
```

---

## 1. Task T3.1 — `VoxelWorldRenderer.tsx` & `textures.ts`

### 1.1 Target Files
- `src/scene/textures.ts`
- `src/scene/VoxelWorldRenderer.tsx`

### 1.2 Procedural Texture Factory (`src/scene/textures.ts`)
Zero external PNG/JPG dependencies. All textures are deterministic `CanvasTexture` instances cached by key and tracked in a registry for clean disposal.

| Texture Factory | Resolution | Format / Filter | Purpose |
| :--- | :---: | :--- | :--- |
| `getRockRoughnessTexture()` | `256×256` | `RepeatWrapping`, `LinearMipmapLinearFilter` | Subtle mineral grain (`0.76..0.96` roughness) so Smooth Voxel walls catch the handheld `SpotLight` organically |
| `getRockBumpTexture()` | `256×256` | `RepeatWrapping`, `LinearMipmapLinearFilter` | Layered sedimentary micro-noise (`bumpScale: 0.14`) without UV seam artifacts |
| `getSprayDecalTexture(symbol, colorHex)` | `128×128` | `ClampToEdgeWrapping`, alpha channel | Renders crisp neon-bordered `→`, `X`, or `★` symbols with subtle spray-overspray speckles |
| `getWoodPlankTexture(tintHex)` | `256×256` | `RepeatWrapping` | Camp tables, chest planks, ladder rungs |
| `getMetalBrushedTexture(tintHex)` | `128×128` | `RepeatWrapping` | Anvil, pickaxe heads, museum plaques |
| `disposeAllProceduralTextures()` | — | Lifecycle helper | Iterates cache `Map<string, THREE.CanvasTexture>`, calls `.dispose()`, clears cache |

**Implementation detail for seamless rock shading without heavy UV unwrapping:**
- Because Marching Cubes vertices sit in world coordinates `(x, y, z)`, generate lightweight box-projected UVs directly during `VoxelWorldRenderer` buffer upload (using dominant axis of vertex normal: `|nx| > |ny| && |nx| > |nz| ? [z*0.35, y*0.35] : |ny| > |nz| ? [x*0.35, z*0.35] : [x*0.35, y*0.35]`).
- Cost: `< 0.15ms` per chunk, zero custom GLSL compilation stalls, works natively with `MeshStandardMaterial` roughness/bump maps and vertex colors!

### 1.3 `VoxelWorldRenderer.tsx` Architecture
- **World Dimensions:** `64 × 48 × 64` voxels split into `4 × 3 × 4 = 48` chunks (`16³` each).
- **Pre-created Slot Refs:** Maintain a fixed array `meshRefs = useRef<(THREE.Mesh | null)[]>(new Array(48).fill(null))` and `geomRefs = useRef<(THREE.BufferGeometry | null)[]>(new Array(48).fill(null))`.
- **Single Shared Terrain Material:**
  ```ts
  const terrainMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    vertexColors: true,       // Encodes Stratum palette × (ambient 0.05 + sunLight + warm torchLight)
    roughness: 0.88,
    metalness: 0.08,
    roughnessMap: getRockRoughnessTexture(),
    bumpMap: getRockBumpTexture(),
    bumpScale: 0.14,
    side: THREE.FrontSide,
  }), []);
  ```
- **Initial World Build (Seed/Chapter Change):**
  - Subscribe ONLY to `currentSiteSeed` and `currentChapter` (atomic Zustand selectors).
  - On change:
    1. Call `disposeWorldMeshes()` — disposes all 48 existing `BufferGeometry` objects and resets `mesh.visible = false`.
    2. Mark all 48 chunks dirty in `worldRuntime.voxelWorld.dirtyChunks` (so the throttled loader streams them in cleanly, or build initial visible top/spawn chunks synchronously on frame 0 and stream remaining underground chunks at 8/frame during the initial 150ms fade-in).
- **Dirty Chunk Throttling (`MAX_CHUNKS_PER_FRAME = 4`):**
  ```ts
  const MAX_CHUNKS_PER_FRAME = 4;

  useFrame(({ camera }) => {
    const world = worldRuntime.voxelWorld;
    if (!world || world.dirtyChunks.size === 0) return;

    // 1. Copy and sort dirty chunk indices by squared distance to camera
    //    Ensures the carved rock directly in front of the pickaxe updates on frame 0!
    const px = camera.position.x;
    const py = camera.position.y;
    const pz = camera.position.z;

    const candidates = Array.from(world.dirtyChunks);
    if (candidates.length > MAX_CHUNKS_PER_FRAME) {
      candidates.sort((a, b) => chunkDistSq(a, px, py, pz) - chunkDistSq(b, px, py, pz));
    }

    const batchCount = Math.min(candidates.length, MAX_CHUNKS_PER_FRAME);
    for (let i = 0; i < batchCount; i++) {
      const chunkIdx = candidates[i];
      world.dirtyChunks.delete(chunkIdx);
      rebuildSingleChunk(chunkIdx);
    }
  });
  ```
- **Chunk Geometry Swap & `.dispose()` Contract:**
  ```ts
  function rebuildSingleChunk(chunkIdx: number) {
    const { cx, cy, cz } = unpackChunkIndex(chunkIdx); // 4×3×4
    const mesh = meshRefs.current[chunkIdx];
    if (!mesh) return;

    const raw = buildChunkMeshData(worldRuntime.voxelWorld, cx, cy, cz, currentChapterPalette);
    const oldGeom = geomRefs.current[chunkIdx];

    if (raw.vertexCount === 0) {
      if (oldGeom) {
        oldGeom.dispose();
        geomRefs.current[chunkIdx] = null;
      }
      mesh.visible = false;
      return;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(raw.positions, 3));
    geom.setAttribute('normal', new THREE.BufferAttribute(raw.normals, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(raw.colors, 3));
    geom.setAttribute('uv', new THREE.BufferAttribute(computeBoxUvs(raw.positions, raw.normals, raw.vertexCount), 2));
    geom.computeBoundingSphere();

    mesh.geometry = geom;
    mesh.visible = true;
    geomRefs.current[chunkIdx] = geom;

    if (oldGeom) {
      oldGeom.dispose(); // Zero WebGL buffer leaks
    }
  }
  ```
- **Unmount Cleanup:**
  - `useEffect(() => () => { disposeWorldMeshes(); terrainMaterial.dispose(); }, [terrainMaterial]);`

### 1.4 Acceptance Criteria (`T3.1`)
- Smooth Voxel tunnel renders with crisp 4-stratum differentiation (`#D4A359`, `#8B4513`, `#78716C`, `#CBD5E1`+`#7DD3FC`), warm torch vertex colors, and zero seams at chunk boundaries (`x/y/z = 16, 32`).
- Single pickaxe carve updates target chunk on the very next frame (`< 3ms`).
- Seismic bomb dirtying 8 chunks spreads rebuild across 2 frames (`4 + 4`) with zero visible frame hitch (`>= 60 FPS`).
- `renderer.info.memory.geometries` stays constant across 20 consecutive carves and map resets.

---

## 2. Task T3.2 — `FirstPersonRig.tsx`, `HeldToolModels.tsx` & `GlbWithFallback.tsx`

### 2.1 Target Files
- `src/scene/GlbWithFallback.tsx` (shared Hybrid BlenderMCP Asset wrapper)
- `src/scene/HeldToolModels.tsx`
- `src/scene/FirstPersonRig.tsx`

### 2.2 Hybrid Asset Wrapper (`src/scene/GlbWithFallback.tsx`)
Per `AGENTS.md` §2.4 and `SKILL.md` §1.4: game MUST run 100% with `public/models/` empty and upgrade seamlessly whenever `.glb` files are exported via BlenderMCP (`ahujasid/mcp-for-blender`).

```tsx
// Static manifest imported or loaded once at boot from /models/manifest.json
// Prevents browser 404 console errors when .glb assets have not yet been exported
export interface ModelManifest {
  artifacts: Record<string, string>; // meshKind -> "/models/artifacts/<meshKind>.glb"
  chests: Record<string, string>;    // ChestTier -> "/models/chests/<tier>.glb"
  tools: Record<string, string>;     // e.g. "pickaxe_lv1" -> "/models/tools/pickaxe_lv1.glb"
  camp: Record<string, string>;      // e.g. "forge_anvil" -> "/models/camp/forge_anvil.glb"
}

interface GlbWithFallbackProps {
  category: keyof ModelManifest;
  assetKey: string;
  fallback: React.ReactNode;
  scale?: number | [number, number, number];
  position?: [number, number, number];
  rotation?: [number, number, number];
}
```
- **Behavior:**
  1. Look up `url = modelManifest[category]?.[assetKey]`.
  2. If `!url` → render `<group>{fallback}</group>` immediately (zero network requests, zero `Suspense` flash).
  3. If `url` exists → render `<ModelErrorBoundary fallback={fallback}><Suspense fallback={fallback}><GlbInstance url={url} /></Suspense></ModelErrorBoundary>`.
  4. `GlbInstance` calls `useGLTF(url)`, clones `scene` once via `useMemo`, and disposes cloned materials/geometries cleanly on unmount (note: do NOT dispose shared geometries cached by `useGLTF`, only dispose materials if cloned per-instance).

### 2.3 Pointer Lock State Machine (`FirstPersonRig.tsx`)
Strict 3-state machine stored in `useGameStore` (`uiMode: 'exploring' | 'modal' | 'paused'`):

```mermaid
stateDiagram-v2
    [*] --> paused: App Boot (Click to Start)
    paused --> exploring: Click Canvas / "Tiếp tục" -> canvas.requestPointerLock()
    exploring --> paused: ESC key / browser pointerlockchange(null) while activeModal === null
    exploring --> modal: Press [E] on Camp Station or Museum Pedestal -> document.exitPointerLock()
    modal --> exploring: Close Modal + Click "Tiếp tục" (user gesture -> requestPointerLock())
    modal --> paused: Press ESC to close Modal (returns to Resume overlay cleanly)
```

**Browser-Safety Rules (Chrome / Edge / Firefox):**
1. **NEVER** call `requestPointerLock()` inside `useEffect` or `setTimeout` — ONLY inside a direct DOM `onClick` user gesture handler.
2. Wrap `canvas.requestPointerLock()` in `try { const p = el.requestPointerLock?.(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch {}` to swallow Firefox/Chrome `SecurityError` when ESC was just pressed (`< 1.2s` browser cooldown).
3. On `pointerlockchange`:
   - If `document.pointerLockElement === gl.domElement` → `setUiMode('exploring')`.
   - If `document.pointerLockElement === null` and `activeModal === null` → clear all held keys + stop primary click + `setUiMode('paused')`.
4. Mouse look sensitivity (`0.0022 rad/px`), pitch clamped strictly to `[-1.48, +1.48]` radians (`±85°`) to prevent gimbal flip.

### 2.4 Complete Keybinding Dispatch (`spec.md` §1.2 & `KEYBINDINGS` in `src/data/equipment.ts` — Zero Conflicts)
All key codes are imported from `KEYBINDINGS` / `KEYBINDING_BY_ACTION` in `src/data/equipment.ts` (zero hardcoded key duplication in `FirstPersonRig.tsx` or `ExplorerHud.tsx`).

| Key (`e.code`) | State / Action | Rules & Guards |
| :--- | :--- | :--- |
| `KeyW/A/S/D` | Movement input vector | Active only when `uiMode === 'exploring'` |
| `Space` | Jump / Climb ladder up | Handled in `fpsPhysics.ts`; dismounts ladder when paired with opposite movement |
| `ShiftLeft/Right` | Sprint (`1.35×` speed) | Disabled on ladder; `0.7×` precision walk when `activeTool === 'trowel_brush'` |
| `Mouse0` (Left Click) | Use active tool | Hold for continuous `pickaxe` swings or `trowel_brush` cleaning; single-fire on press for `radar`, `ladder`, `illuminator`, `spray_paint`, `bomb` |
| `Digit1` | `setActiveTool('pickaxe')` | Triggers equip animation + `tool_switch` audio |
| `Digit2` | `setActiveTool('trowel_brush')` | Precision mode for `preservation_clay` |
| `KeyQ` | Trigger GPR Radar pulse | Works from any tool (briefly raises Radar or fires ping immediately via `radarEngine.scan()`) |
| `KeyE` | Context Interact / Flashlight | If crosshair target is `interactable` (`<= 3.2m`) → interact (open Camp Modal / Inspect Pedestal); else → `toggleFlashlight()` |
| `KeyF` | Equip / Place Rope Ladder | Tap `F` equips/places `ladder` (`3.0m` along wall normal); hold `F` (`0.6s`) while aiming at placed ladder retrieves it |
| `KeyX` | Retrieve Placed Ladder | Instant retrieve when crosshair aims at `placed_ladder` (`<= 3.2m`) |
| `KeyT` | Equip / Place Cave Illuminator | Places permanent lantern on solid rock (`<= 3.2m`), calls `voxelLighting.addLightSource()` |
| `KeyR` | Equip / Use Spray Paint | Sprays current symbol/color decal on rock (`1` charge from `spray_paint_charges`) |
| `KeyG` | Equip / Attach Micro Bomb | Attaches `bomb_standard` or `bomb_seismic` (`2.5s` fuse) to rock surface |
| `Tab` / Mouse Wheel | Cycle Sub-Mode | When `spray_paint` active: cycles `→` / `X` / `★` & 4 neon colors (`Shift+Tab` or wheel for color). When `bomb` active: toggles `bomb_standard` ↔ `bomb_seismic`. `e.preventDefault()` on `Tab`. |
| `KeyB` | Consume Battery Pack | Instant `+50%` `flashlightBattery` (clamped `100%`) if `consumables.battery_pack > 0 && battery < 100` |
| `KeyH` | Hold `1.5s` Emergency Retreat | Hold progress `0 → 1` shown on HUD ring; on completion teleports player to Base Camp spawn, keeps all `chestBag` & `rf`, resets `velocity = 0` |

### 2.5 Single Dynamic `SpotLight` Flashlight (WebGL2 Guardrail)
- Mounted inside the camera group in `FirstPersonRig.tsx` (`<spotLight ref={lightRef} ... />` + `<object3D ref={targetRef} position={[0, -0.05, -10]} />`).
- **Hard constraint:** `castShadow={false}` (0 shadow map renders).
- **Level Scaling (`spec.md` §2.4):**
  - Distance: `[8, 11, 14, 17, 20][flashlightLevel - 1]` meters
  - Intensity: `[3.2, 3.8, 4.5, 5.2, 6.0][flashlightLevel - 1]`
  - Angle: `0.56 rad` (~32° half-cone), `penumbra: 0.45`, `decay: 1.5`, color `#FFF4E0`.
- **Battery Drain & Flicker:**
  - Drain rate per second when `flashlightOn && !inBaseCamp`: `100 / durationSec` (`durationSec = [240, 360, 480, 600, 720]`).
  - When `0 < battery < 20`: `flicker = 0.55 + 0.45 * Math.sin(t * 27) * Math.cos(t * 11.3)` (subtle urgent warning flicker without triggering photosensitive flashing — frequency capped and floor kept `>= 0.45`).
  - When `battery <= 0` or `!flashlightOn`: switch `SpotLight` to emergency near-field safety cone (`distance = FLASHLIGHT_EMERGENCY_RANGE_M` (`2.0m`), `intensity = 0.45`) so player can always navigate out or press `[B]`/`[H]`.
  - **Auto-Recharge at Camp:** Delegates directly to `isInCampZone(playerPos)` from `src/engine/siteGenerator.ts` (within `CAMP_ZONE_RADIUS` of `worldRuntime.campCenter` at `y >= surfaceY - 2`), restoring `flashlightBattery = 100` via `tickFlashlight()`.

### 2.6 `HeldToolModels.tsx` — Procedural First-Person Viewmodels
Mounted to camera at local offset `[0.34, -0.28, -0.52]` (bottom-right FPS stance), rendered via `GlbWithFallback` (`tools/pickaxe_lv1..5`, `tools/trowel_brush`, `tools/radar`, `tools/spray_paint`, `tools/bomb`, `tools/ladder`, `tools/illuminator`).

- **Pickaxe 5 Visual Tiers (instant visual progression):**
  - **Lv.1 (Sắt Thực Địa):** Dark wood shaft (`#6B4423`), matte iron head (`#64748B`, `metalness: 0.55, roughness: 0.65`).
  - **Lv.2 (Đồng Thau):** Bound leather grip, warm bronze head (`#D97706`, `metalness: 0.78, roughness: 0.35`) with beveled collar.
  - **Lv.3 (Thép Rèn):** Reinforced ash shaft, bright forged steel twin-pick head (`#E2E8F0`, `metalness: 0.88, roughness: 0.25`) + brass rivets.
  - **Lv.4 (Hợp Kim Titan):** Carbon-wrapped shaft, angular titanium-blue head (`#38BDF8`, `metalness: 0.90, roughness: 0.20`) + subtle cyan edge glow (`emissive: #0EA5E9`, `emissiveIntensity: 0.8`).
  - **Lv.5 (Kim Cương Khảo Cổ):** Gilded dark alloy shaft, faceted crystalline cyan-amethyst diamond pick head (`accentColor: '#A855F7'` + cyan facets `#67E8F9`, `emissive: #A855F7`, `emissiveIntensity: 1.45`, `toneMapped={false}` — triggers Selective Bloom!).
- **Trowel & Brush (`trowel_brush`):** Steel pointed archaeological trowel angled slightly left + wooden-handled bristle brush sweeping smoothly side-to-side while holding Mouse0.
- **Radar GPR (`radar`):** Compact handheld detector box with dual copper coil rings + 5-bar LED strip whose emissive color updates from dim green → bright cyan → pulsing gold (`emissiveIntensity: 1.8`) synced to nearest chest proximity.
- **Spray Paint (`spray_paint`):** Pressurized canister tinted to active neon spray color (`SPRAY_COLORS`: `#22D3EE / #FACC15 / #4ADE80 / #FB7185` from `src/data/equipment.ts`) with white nozzle cap.
- **Bomb (`bomb`):** Standard (`#DC2626` red casing + fuse cap) vs Seismic (`#0284C7` blue/silver shock cylinder + glowing cyan core ring).
- **Procedural Motion (in `useFrame`, zero React state):**
  - Walk bob (`Math.sin(walkPhase) * 0.015`, `Math.abs(Math.cos(walkPhase)) * 0.018`).
  - Pickaxe swing curve: wind-up (`0..0.25`) → fast strike (`0.25..0.55`) → impact recoil & follow-through (`0.55..1.0`), locked to `pickaxe.swingSpeed`.
  - Micro camera screen-shake (`0.012 rad` decay over `90ms`) when striking `ancient_limestone` or `sealed_monolith`.

---

## 3. Task T3.3 — `PlacedEntities.tsx` & `DigParticles.tsx`

### 3.1 Target Files
- `src/scene/PlacedEntities.tsx`
- `src/scene/DigParticles.tsx`

### 3.2 `PlacedEntities.tsx` — World Entities
Reads `buriedChests`, `placedIlluminators`, `placedLadders`, `sprayMarks`, `activeBombs` (keyed by low-frequency version counter `worldEntitiesVersion` so React only reconciles when an entity is added/removed, while continuous visual updates like clay scale, buffer pulse, and bomb blink happen in `useFrame` via refs!).

1. **Buried Relic Chests (`BuriedChest`):**
   - **Inner Chest Mesh** (`GlbWithFallback` `chests/{common,rare,royal}_chest`):
     - `common_chest`: Oak wood box + iron bands (`#78350F` + `#475569`).
     - `rare_chest`: Lacquered bronze chest + cerulean inlay (`#B45309` + `#38BDF8`, subtle `emissiveIntensity: 0.7`).
     - `royal_chest`: Ornate gilded imperial coffer + jade clasp (`#FACC15` + `#10B981`, `emissive: #F59E0B`, `emissiveIntensity: 1.5`, `toneMapped={false}`).
   - **Preservation Clay Shell (`clayRemaining: 100 -> 0`):**
     - Displaced low-poly `IcosahedronGeometry(1.0, 1)` scaled smoothly by `0.45 + 0.75 * (clayRemaining / 100)`.
     - Default color `#64748B` with warm specular flecks `#FACC15`.
     - When `bufferTriggered === true`: outer fresnel/wireframe rim pulses bright gold (`#FACC15`, `emissiveIntensity: 1.8`, `toneMapped={false}`) so the player immediately sees the protected chest!
   - **Radar Lv.5 X-Ray Outline:** When `radarLevel === 5` and a Radar pulse occurred within the last `6.0s` and `dist <= 30m`, render a translucent wireframe box (`depthTest: false`, `transparent: true`, tier-colored) visible through solid rock!
2. **Cave Illuminators (`PlacedIlluminator`):**
   - Stake + lantern cage oriented along `normal` + glowing core bulb (`#FBBF24`, `emissiveIntensity: 2.2`, `toneMapped={false}`).
   - **STRICTLY ZERO `PointLight`** (light spread is baked into terrain vertex colors by `voxelLighting.ts`).
3. **Rope Ladders (`PlacedLadder`):**
   - Two vertical rope cylinders (`3.0m` tall) + 9 wooden rungs aligned via `quaternion.setFromUnitVectors(UP_OR_BACK, hitNormal)`.
   - Highlight outline when player targets it for `[X]` / hold `[F]` pickup.
4. **Spray Paint Decals (`SprayMark`):**
   - `PlaneGeometry(0.65, 0.65)` positioned at `pos + normal * 0.035`, oriented along `normal`, `polygonOffset: true`, `polygonOffsetFactor: -2`, `transparent: true`, `depthWrite: false`, `emissiveMap` & `emissiveIntensity: 1.4`, `toneMapped={false}` (glows clearly in unlit tunnels!). Uses exact `SPRAY_SYMBOLS` (`'arrow' | 'cross' | 'star'`) and `SPRAY_COLORS` (`'#22D3EE' | '#FACC15' | '#4ADE80' | '#FB7185'`) from `src/data/equipment.ts`.
5. **Active Bombs (`ActiveBomb`):**
   - Attached to wall along `normal`. Status LED blinks at rate `2Hz → 18Hz` across `2.5s` countdown (`#EF4444` standard, `#38BDF8` seismic). On detonation, `bombEngine` pushes `{ kind: 'explosion', position, colorHex, count }` via `worldRuntime.pushFx()` for expanding shockwave sphere + debris/spark shower.

### 3.3 `DigParticles.tsx` — Zero-GC Pooled `InstancedMesh` System
Three pre-allocated `InstancedMesh` pools (**3 draw calls total**, zero React re-renders, zero `new THREE.Vector3()` inside `useFrame`):

| Pool | Max Instances | Geometry | Material / Bloom | Physics Behavior |
| :--- | :---: | :--- | :--- | :--- |
| `debrisPool` | `240` | `DodecahedronGeometry(0.055, 0)` | `MeshStandardMaterial` (per-instance color via `setColorAt` from `ev.colorHex`) | Spawned by `'debris'` & `'clay_dust'`; bursts along `normal + random cone`, gravity `-9.8 m/s²`, tumble spin, scale-down over `0.55s` |
| `sparkPool` | `120` | `BoxGeometry(0.016, 0.016, 0.14)` | `MeshBasicMaterial({ toneMapped: false })` (`#FDBA74` / `#7DD3FC` × 2.5 HDR) | Spawned by `'spark'` & `'explosion'`; high-speed radial streaks (`4–9 m/s`), oriented along velocity vector, sharp drag, `0.28s` life — pops via Selective Bloom! |
| `coinPool` | `40` | `CylinderGeometry(0.085, 0.085, 0.022, 10)` | `MeshStandardMaterial({ color: '#FACC15', metalness: 0.9, roughness: 0.2, emissive: '#F59E0B', emissiveIntensity: 1.2, toneMapped: false })` | Spawned by `'coin'` & `'shard'`; pops upward out of carved pocket (`0.18s`), then smooth Bezier/lerp magnetizes directly toward player chest (`camera.pos - [0, 0.35, 0]`) over `0.45s` spinning rapidly! |

- **Queue Drain Pattern:**
  - In `useFrame((_, rawDelta) => ...)`: `dt = Math.min(rawDelta, 0.05)`.
  - Call `const events = worldRuntime.drainFxQueue();`, spawn particles into circular ring indices (`debrisCursor`, `sparkCursor`, `coinCursor`) based on `ev.kind` (`'debris' | 'spark' | 'coin' | 'shard' | 'clay_dust' | 'explosion'`).
  - Update matrices using module-level reusable `DUMMY_OBJ = new THREE.Object3D()` and `TEMP_COLOR = new THREE.Color()`.
  - Set `mesh.instanceMatrix.needsUpdate = true` (and `instanceColor.needsUpdate = true` only when new particles spawned).
  - Dispose all 3 geometries and 3 materials on unmount.

---

## 4. Task T3.4 — `soundSynth.ts` (Web Audio API Procedural Sound Engine)

### 4.1 Target File
- `src/audio/soundSynth.ts`

### 4.2 Audio Graph & Safety Architecture
```text
[Oscillators / NoiseBufferSource]
        │
        ▼ (per-sound BiquadFilter + GainNode envelope)
   [Master GainNode] (volume 0..1, muted toggle)
        │
        ▼
[DynamicsCompressorNode] (threshold -12dB, ratio 8:1 — prevents clipping during bombs/sparks)
        │
        ▼
  [audioCtx.destination]
```
- **Lazy Unlock:** `unlockAudio()` creates `AudioContext` on first user pointer/key gesture and calls `ctx.resume()`. Never throws in headless/SSR/Node environments (guards `typeof window !== 'undefined'`).
- **Pre-generated Reusable Noise Buffers (allocated once):** `whiteNoiseBuffer` (1.0s) and `brownNoiseBuffer` (1.0s) — reused by all dig/brush/explosion sounds with random start offset (`0..0.5s`) for zero audio memory churn.
- **Pitch Jitter:** Every repetitive sound multiplies base frequencies by `jitter(0.06)` (`0.94..1.06`) so continuous digging feels tactile and organic.

### 4.3 Exact Sound Synthesis Matrix

| Method | Trigger | Web Audio Recipe | Duration |
| :--- | :--- | :--- | :---: |
| `playDigHit('alluvial_sand')` | Pickaxe hits Tier 1 | White noise → Bandpass `1200Hz (Q=0.8)` → fast exp decay | `90ms` |
| `playDigHit('rammed_earth')` | Pickaxe hits Tier 2 | Brown noise → Lowpass `420Hz` + Sine `110Hz → 45Hz` | `110ms` |
| `playDigHit('ancient_limestone')` | Pickaxe hits Tier 3 | White noise → Bandpass `2400Hz` (`50ms`) + Triangle `680Hz → 260Hz` | `80ms` |
| `playDigHit('sealed_monolith')` | Pickaxe hits Tier 4 | Inharmonic Sine `1420Hz` + Triangle `2890Hz` (`220ms` ring) + Highpass `4500Hz` spark burst | `230ms` |
| `playDigHit('bedrock')` | Pickaxe hits Bedrock | Dull dual Square/Sine `175Hz + 295Hz` lowpass `600Hz` | `95ms` |
| `playDigCarve(stratumId)` | Voxel pocket breaks | Lowpass brown noise rockfall `320Hz` + pitch-matched crunch | `180ms` |
| `playClayBufferWarning()` | 1st Pickaxe hit on Clay | Soft Sine thud `260Hz → 180Hz` + gentle warning chime `523Hz → 659Hz` | `320ms` |
| `playClayDamage()` | 2nd+ Pickaxe hit on Clay | Sawtooth lowpass `340Hz → 140Hz` crack warning | `180ms` |
| `playBrushSweep()` | Holding Trowel & Brush | Soft white noise → Bandpass `2800Hz (Q=1.4)` smooth bell envelope | `140ms` |
| `playChestExtracted()` | `clayRemaining === 0` | Warm Sine+Triangle triad `523Hz → 659Hz → 784Hz → 1046Hz` | `420ms` |
| `playRadarPing(prox)` | Press `[Q]` | Sine `520Hz + prox * 800Hz` (`520Hz..1320Hz`), echo tap at `+110ms` | `160ms` |
| `playCoinDrop(isShard)` | Lucky Drop | Crisp Sine arpeggio `1318Hz → 1760Hz` (+ `2637Hz` shimmer if Shard) | `150ms` |
| `playBombTick(progress)` | Bomb fuse countdown | Short Sine piezo `880Hz + progress * 660Hz` | `45ms` |
| `playBombExplode(isSeismic)` | Bomb detonates | Sub-sine drop `120Hz → 28Hz` + Brown noise lowpass `650Hz → 120Hz` (longer bass tail for Seismic) | `650ms` |
| `playUnboxFanfare(rarity)` | Chest Unbox reveal | `common`: 2-note warm chime; `rare`: 3-note major; `epic`: 4-note brassy triad; `legendary`: lush 5-note pentatonic Vietnamese gong + shimmer chord | `450–1100ms` |

- **Bridge (`worldRuntime.drainAudioQueue()`):** A lightweight dispatcher in `FirstPersonRig` drains `worldRuntime.drainAudioQueue()` each frame and dispatches every `AudioEvent.kind` (`dig_hit`, `dig_carve`, `clay_buffer`, `clay_damage`, `brush_sweep`, `chest_extracted`, `radar_ping`, `coin_drop`, `shard_drop`, `bomb_tick`, `bomb_explode`, `unbox_fanfare`, `tool_switch`, `flashlight_toggle`, `ladder_place`, `illuminator_place`, `spray_use`, `ui_click`) directly to `soundSynth`.

---

## 5. Task T3.5 — `CampScene.tsx`, `ExplorerHud.tsx`, `ChestUnboxModal.tsx` & `ForgeShopModal.tsx`

### 5.1 Target Files
- `src/scene/CampScene.tsx`
- `src/ui/ExplorerHud.tsx`
- `src/ui/ChestUnboxModal.tsx`
- `src/ui/ForgeShopModal.tsx`

### 5.2 `CampScene.tsx` — Surface Base Camp 3D Layout
Positioned dynamically on the flat surface plateau generated by `siteGenerator.ts` using `const surfaceY = getChapter(currentChapter).depthConfig.surfaceY` (`43` in `src/data/chapters.ts`, with `worldRuntime.campCenter = [32, surfaceY, 20]`, `worldRuntime.spawnPoint = [32, surfaceY + 0.2, 22]`, `worldRuntime.entrancePoint = [32, surfaceY, 32]`):

| Station | World Coords (`surfaceY = chapter.depthConfig.surfaceY`, default `43`) | Visual Props (`GlbWithFallback` + Procedural) | Interaction (`[E]` -> `openModal(...)`) |
| :--- | :---: | :--- | :--- |
| **Cửa Hầm Khai Quật** | `(32, surfaceY, 32)` (`worldRuntime.entrancePoint`) | Wooden timber A-frame arch + hanging warm beacon + depth signboard | Walk straight down ramp (`z: 32 → 46`) into Smooth Voxel mine |
| **Bàn Giám Định & Mở Rương** | `(25, surfaceY, 24)` | Expedition tent (`camp/tent`) + wooden appraisal table + magnifying lamp + pulsing gold indicator if `chestBag.length > 0` | `openModal('chest_unbox')` → `ChestUnboxModal` |
| **Xưởng Rèn & Cửa Hàng** | `(39, surfaceY, 24)` | Forge canopy + anvil (`camp/forge_anvil`) + glowing ember brazier (`emissiveIntensity: 1.8`) + supply crates | `openModal('forge_shop')` → `ForgeShopModal` |
| **Bàn Tư Liệu & Đố Nhanh** | `(25, surfaceY, 16)` | Field desk + rolled historical maps + warm desk lantern | `openModal('lore_desk')` → `LoreDeskModal` (M4) |
| **Bảng Chọn Chương** | `(39, surfaceY, 16)` | Wooden expedition noticeboard with 3 pinned chapter region maps | `openModal('chapter_map')` → `ChapterMapModal` (M4) |
| **Lối Vào Bảo Tàng 3D** | `(32, surfaceY, 10)` | Stone-and-timber museum archway with `"BẢO TÀNG GEOVAULT"` plaque | Walk seamlessly north (`z <= 10`) into `MuseumScene` (M4) |

- **Lighting & Sky Atmosphere (Chapter-Aware):**
  - 1 `HemisphereLight` (sky/ground tinted from `chapter.palette.skyTint`) + 1 `DirectionalLight` (warm sun, `castShadow = false` for 60 FPS consistency).
  - Exponential distance fog (`<fogExp2>`) dynamically transitions from sunlit atmospheric haze on the surface (`y >= surfaceY - 2`) to deep cave darkness (`chapter.palette.fogColor`, density `0.045`) as `camera.position.y` descends underground (`y < surfaceY - 3`) — giving instant underground claustrophobic atmosphere!
- **Interactable Registry:** Registers station AABB / sphere hitboxes in `worldRuntime.interactables[]` so `FirstPersonRig` raycast detects `[E]` prompts without coupling to Three.js mesh traversal.

### 5.3 `ExplorerHud.tsx` — Atomic-Selector HUD Layout

**Selector Isolation Rule:** `ExplorerHud.tsx` itself subscribes to **zero** high-frequency state; it composes memoized sub-components:

```text
┌────────────────────────────────────────────────────────────────────────────┐
│ [Top-Left: TopResourceBar]           [Top-Center]    [Top-Right: SiteInfo] │
│  🪙 1,240 RF   📘 185 KP         [BufferWarning]     Chương 1: Đông Sơn    │
│  🧰 Rương: 2/3 (●●○)             [RadarCompass]      Độ sâu: -14m     🔊   │
│                                                                            │
│                                                                            │
│                                  ( + )  ← SmartCrosshair                   │
│                         Đá vôi cổ (Cần Cuốc Lv.3)                          │
│                             [═══════░░░] 68%                               │
│                                                                            │
│                                                      [FloatingToastStack]  │
│                                                      +24 RF · Xu Vàng Cổ   │
│                                                      +45 RF +2 KP · Mảnh   │
│                                                                            │
│ [Bottom-Left: ToolVitalsPanel]                                             │
│  ⛏ Độ bền Cuốc Lv.2: [████████░░] 82%                                      │
│  🔦 Pin Đèn Pin:     [███░░░░░░░] 18%  (Bấm [B] nạp Pin!)                  │
│                                                                            │
│            [Bottom-Center: Hotbar — 100% spec.md §1.2 Keys]                │
│ [1]Cuốc [2]Bay-Chổi [Q]Radar [E]Đèn [F]Thang(4) [T]ĐènCắm(6) [R]Sơn(12)    │
│ [G]Bom(2·Thường) [B]Pin(3) [H]Về Trại (Giữ 1.5s)                           │
└────────────────────────────────────────────────────────────────────────────┘
```

- **State Edge Cases Handled in HUD:**
  - `pickaxeDurability <= 0`: Red pulse on Durability bar + crosshair badge `"Cuốc đã hỏng — Nhấn giữ [H] về Trại sửa!"`.
  - `chestBag.length >= maxChestSlots`: Amber badge `"Ba lô đầy — Về Trại mở Rương!"` when aiming at a Buried Chest.
  - `activeTool === 'spray_paint'`: Mini sub-pill above `[R]` slot showing current symbol (`→` / `X` / `★`) & color dot + `"[Tab] Đổi"`.
  - `activeTool === 'bomb'`: Mini sub-pill above `[G]` slot showing `Thường (r=2.6m)` vs `Địa Chấn (r=3.0m)` + `"[Tab] Đổi"`.
  - `retreatHoldProgress > 0`: Circular radial progress ring around crosshair labeled `"Đang rút lui về Trại..."`.
  - `🔊` audio mute button in the top-right HUD (and inside Pause Overlay) is **click-only** (`toggleSoundMuted()`) — no undocumented keyboard shortcut outside `spec.md §1.2`.
  - `uiMode === 'paused'`: Clean translucent dark glass overlay with **"Tiếp tục khai quật"** (calls `requestPointerLock()`), quick keybinding cheat-sheet, and **"Về Trại ngay"** / **"Âm lượng"** controls.

### 5.4 `ChestUnboxModal.tsx` — Unboxing Experience & Encyclopedia Card
- **Layout:** Left queue list of `chestBag` (`UnopenedChestItem[]`, showing tier icon, `Integrity %`, and pre-computed Grade badge `S / A / B`). Right main stage:
  1. **Idle / Ready State:** Selected chest card + `"Mở Rương"` button (and `"Mở Tất Cả"` if `chestBag.length > 1`).
  2. **Opening Animation (`0.9s` pure CSS keyframes — 60 FPS zero jank):** Chest trembles → rarity aura beam (`#94A3B8` Common / `#38BDF8` Rare / `#A855F7` Epic / `#FACC15` Legendary) bursts → calls `useGameStore.getState().openNextChest(uid)` + plays `soundSynth.playUnboxFanfare(rarity)`.
  3. **Encyclopedia Reveal Card:**
     - Large artifact emblem/preview (reuses M4 `ArtifactModels` preview once M4 lands; clean stylized rarity crest in M3).
     - Artifact Name (`nameVi`), Rarity pill, Quality Grade badge (`Hạng S` golden glow / `Hạng A` silver / `Hạng B` bronze).
     - **Thẻ Bách Khoa Sử Học:** `Niên đại (eraVi)`, `Chất liệu (materialVi)`, and 3–4 line historical `summaryVi`.
     - **Outcome Pill (all 3 `spec.md` §3.2 cases):**
       - New Discovery: `✨ Cổ vật mới vào Bảo Tàng! +XX KP`
       - Duplicate Higher Grade: `⬆ Nâng cấp Bảo Tàng (B → S)! +XX KP chênh lệch`
       - Duplicate Same/Lower Grade: `🪙 Đã sở hữu — Quy đổi +XXX RF`

### 5.5 `ForgeShopModal.tsx` — Repair, 5 Equipment Tracks & 6 Consumables
- **Header:** Shows live `RF` balance, `KP` balance, and close button (`[ESC]`).
- **Tab 1 — Sửa Chữa & Bảo Trì:**
  - Pickaxe Durability gauge (`current / max`), exact repair cost calculated via `calcRepairCostRf(pickaxeLevel, pickaxeDurability)` from `src/data/equipment.ts` (`Math.ceil(missing * 0.4)` per `spec.md` §2.3), 1-click **"Sửa Đầy Cuốc"** button.
  - Flashlight status indicator: `"Đã sạc đầy 100% miễn phí tại Trại"`.
- **Tab 2 — Nâng Cấp Trang Bị (5 Tracks, Lv.1 → Lv.5):**
  - Cards for **Cuốc Địa Chất** (`Power / Speed / MaxDur / Fortune`), **Bay & Chổi** (`cleanSec`), **Máy Dò Radar GPR** (`scanRadius` + feature unlock text), **Đèn Pin** (`durationSec` + `rangeM`), **Ba Lô** (`chestSlots`).
  - Reads exact stats & `RF` upgrade costs directly from `src/data/equipment.ts` (zero hardcoded balance numbers in Track C!).
  - Disables button with clear `"Thiếu X RF"` or `"Đã đạt cấp tối đa (Lv.5)"`.
- **Tab 3 — Vật Tư Thực Địa (6 Consumables from `spec.md` §2.5):**
  - Grid displaying current stock, keybind pill (`[B]`, `[T]`, `[F]`, `[R]`, `[G]`), Vietnamese description, exact `RF` price (`35 / 40 / 25 / 30 / 80 / 180 RF`), and **Mua ×1** / **Mua ×5** buttons.
  - Note for `spray_paint`: clearly shows `+12 lần xịt / bình (30 RF)`.

---

## 6. M3 Verification Checklist (Definition of Done)

1. **Static Checks:** `npx tsc --noEmit` (0 errors), `npx vitest run` (100% pass), `npm run build` (clean bundle).
2. **Track Boundary Audit:** Verify zero `three` imports in `src/engine/`, `src/data/`, `src/store/`; zero balance constants hardcoded in `src/scene/` or `src/ui/`.
3. **Browser Playtest (3-Minute Core Loop):**
   - Start at Base Camp → walk down ramp into Smooth Voxel mine (`60 FPS`, zero chunk seams).
   - Toggle Flashlight `[E]`, scan Radar `[Q]`, dig Tier 1–3 rock with Pickaxe `[1]`, hear distinct Web Audio per stratum, watch debris/sparks + magnetized Ancient Coins fly in.
   - Hit a chest's `preservation_clay` with Pickaxe → verify **Buffer triggers** (0 integrity loss, soft thud, golden rim + HUD banner).
   - Switch to Trowel & Brush `[2]`, clean clay to `0%` → chest collected at `100%` Integrity (Grade S).
   - Place Illuminator `[T]`, Rope Ladder `[F]`, Spray Mark `[R]`, and Standard Bomb `[G]` → verify all snap cleanly to Smooth Voxel normals and Illuminator lights tunnel via BFS with 0 `PointLight`.
   - Hold `[H]` (`1.5s`) → safely teleport to Camp, open `ChestUnboxModal` `[E]` at Appraisal Desk → receive Dong Son artifact + `KP`, open `ForgeShopModal` `[E]` → repair pickaxe & upgrade to Lv.2 → return underground and verify visibly faster digging.
   - Open/close modals 5× + press `ESC` → Pointer Lock never throws console errors or leaves stuck movement keys.
