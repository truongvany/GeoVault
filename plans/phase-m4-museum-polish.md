# Phase M4 Implementation Plan — 3 Chapters, 24 Procedural 3D Artifacts, 3D Museum & Polish

> **Milestone:** M4 (`T4.1` → `T4.4`)  
> **Tracks:** Track B (`src/scene/`) + Track C (`src/ui/`) + QA/Polish  
> **Source of Truth:** [game-play.md](../game-play.md) §5, [spec.md](../spec.md), [AGENTS.md](../AGENTS.md), [SKILL.md](../SKILL.md) §1 & §6  
> **Hard Guardrails:**
> - **Hybrid BlenderMCP Policy:** All 24 artifacts render via `GlbWithFallback` reading `public/models/manifest.json`. With `public/models/` empty, all 24 procedural 3D recipes render crisp, recognizable Vietnamese cultural treasures at `0ms` load time. When `.glb` assets (`300–2,500 tris`, `< 150 KB`, origin bottom-center `(0,0,0)`, fits `0.6³m`) are exported from BlenderMCP, they drop in automatically.
> - **60 FPS Museum + Selective Bloom:** Single `<EffectComposer multisampling={0}>` with `<Bloom luminanceThreshold={1.0} mipmapBlur intensity={0.65} />`. Zero per-pedestal `PointLight` (24 pedestals share baked/hemisphere/directional fill + emissive S-grade halos).
> - **Zero Memory Leaks:** Switching Chapters and triggering *"Mở Khu Khai Quật Mới"* 10× consecutively must yield `deltaGeometries <= 2` and `deltaTextures === 0`.

---

## 1. Task T4.1 — `ArtifactModels.tsx` (24 Procedural 3D Recipes + GLB Manifest Fallback)

### 1.1 Target Files
- `public/models/manifest.json` (empty-ready manifest for BlenderMCP GLB overrides)
- `src/scene/ArtifactModels.tsx`
- `src/scene/artifactTextures.ts` (procedural `CanvasTexture` traditional Vietnamese motif generator)

### 1.2 Normalization & Caching Rules
- **Bounding Box Contract:** Every procedural artifact group fits strictly within `[-0.28..+0.28]` on X/Z and `[0.00..0.56]` on Y, with **pivot origin at bottom center `(0, 0, 0)`** — identical to BlenderMCP export convention in `SKILL.md` §1.3 so swapping procedural ↔ `.glb` never floats or sinks into glass pedestals.
- **Zero Per-Frame Allocations:** Geometries, materials, and motif `CanvasTexture`s are cached per `meshKind` in a module-level registry (`artifactResourceCache`) with a `disposeArtifactModelCache()` cleanup function.
- **`public/models/manifest.json` Schema:**
  ```json
  {
    "version": 1,
    "artifacts": {},
    "chests": {},
    "tools": {},
    "camp": {}
  }
  ```
  When an artist exports e.g. `public/models/artifacts/dong_son_bronze_drum.glb` via `ahujasid/mcp-for-blender`, adding `"dong_son_bronze_drum": "/models/artifacts/dong_son_bronze_drum.glb"` to `manifest.json` activates the GLB automatically in both `MuseumScene` and `ChestUnboxModal`.

### 1.3 Complete 24 Procedural 3D Recipes (100% Aligned with `src/data/artifacts.ts` `meshKind` & `game-play.md` §5)

#### Chapter 1 — Thung lũng Văn Lang – Đông Sơn (`dong_son`, 8 Artifacts)

| # | Artifact (`id` / `nameVi`) | Rarity | `meshKind` (`src/data/artifacts.ts`) | Procedural Geometry & `CanvasTexture` Recipe |
| :-: | :--- | :-: | :--- | :--- |
| 1 | `ds_ngoc_lu_drum` · **Trống Đồng Ngọc Lũ** | HT | `dong_son_bronze_drum` | `LatheGeometry` waisted cylindrical body (flared rim, concave waist, splayed foot) + 4 twin loop handles (`TorusGeometry`) + 4 tiny perimeter frog bosses + `CanvasTexture` 14-point central sun star & flying Lac birds on tympanum (`#8C6F3B` antique bronze + `#3D6B5E` verdigris patina) |
| 2 | `ds_figurine_dagger` · **Dao Găm Cán Tượng Người** | ST | `dong_son_dagger` | `ExtrudeGeometry` symmetric leaf-shaped bronze blade with raised mid-rib + sculpted low-poly Dong Son standing figure hilt (triangular headdress, folded arms, patterned tunic) resting at 15° on miniature display cradle |
| 3 | `ds_dao_thinh_jar` · **Thạp Đồng Đào Thịnh** | ST | `dong_son_bronze_jar` | `LatheGeometry` slightly tapered cylindrical jar + domed lid with central finial + 2 U-shaped side handles + banded geometric spiral `CanvasTexture` |
| 4 | `ds_co_loa_plowshare` · **Lưỡi Cày Đồng Cổ Loa** | H | `dong_son_plowshare` | `ExtrudeGeometry` iconic heart/butterfly-wing bronze plowshare + tubular upper socket + raised Y-ridge spine (`#7C6843` patinated bronze) |
| 5 | `ds_battle_axe` · **Rìu Chiến Đông Sơn** | H | `dong_son_battle_axe` | `ExtrudeGeometry` distinctive asymmetrical curved boot-shaped axe blade + oval haft socket + incised geometric warrior-boat `CanvasTexture` |
| 6 | `ds_lac_bird_mirror` · **Gương Đồng Chim Lạc** | H | `dong_son_bronze_mirror` | Vertical beveled `CylinderGeometry` bronze disc on brass display easel; glossy reflective front face (`metalness: 0.92, roughness: 0.14`) and ornate rear `CanvasTexture` with Lac bird ring & central cord boss |
| 7 | `ds_two_headed_earring` · **Khuyên Tai Hai Đầu Thú** | PT | `dong_son_earring` | Split `TorusGeometry` translucent nephrite jade ring (`#34D399`, `roughness: 0.22`) capped with twin mirrored horned-animal head `ExtrudeGeometry` finials |
| 8 | `ds_three_edged_arrow` · **Mũi Tên Đồng Ba Cạnh** | PT | `dong_son_arrowheads` | Fan of 3 three-winged flanged pyramidal bronze arrowheads (`ConeGeometry(r, h, 3)` + stem shafts) arranged radially on a low dark-wood display block |

#### Chapter 2 — Kinh thành Chăm Pa & Thương Cảng Cổ (`cham_pa`, 8 Artifacts)

| # | Artifact (`id` / `nameVi`) | Rarity | `meshKind` (`src/data/artifacts.ts`) | Procedural Geometry & `CanvasTexture` Recipe |
| :-: | :--- | :-: | :--- | :--- |
| 9 | `cp_apsara_statue` · **Tượng Vũ Nữ Apsara** | HT | `champa_apsara` | Tiered sandstone lotus plinth (`#D6B28D`) + sinuous low-poly dancer silhouette (curved waist, poised raised arms, draped sampot skirt, tiered Mukuta crown with `#F59E0B` gilded trim) |
| 10 | `cp_golden_crown` · **Vương Miện Vàng Chăm Pa** | HT | `champa_golden_crown` | Tiered conical `LatheGeometry` royal crown (`#FACC15`, `metalness: 0.94, roughness: 0.20`) surrounded by 8 curved repoussé gold leaf petals + glowing crimson ruby apex (`#E11D48`) |
| 11 | `cp_tra_kieu_pedestal` · **Đài Thờ Trà Kiệu** | ST | `champa_tra_kieu_altar` | Multi-stepped square sandstone altar pedestal (`BoxGeometry` tiers) with corner pilasters, lotus-petal molding & sculpted relief frieze `CanvasTexture` |
| 12 | `cp_garuda_relief` · **Phù Điêu Chim Thần Garuda** | ST | `champa_garuda_relief` | Arched sandstone-terracotta stele backing (`#B46945`) + high-relief spread layered wings (`ExtrudeGeometry`), hooked eagle beak, chest necklace & gripping talons |
| 13 | `cp_linga_yoni` · **Linga–Yoni Đá Chạm** | H | `champa_linga_yoni` | Dark volcanic basalt (`#44403C`, `roughness: 0.78`) square Yoni pedestal with projecting drainage spout + central tripartite Linga (square base, octagonal middle, rounded domed crown) |
| 14 | `cp_kosa_mask` · **Mặt Nạ Nghi Lễ Kosa** | H | `champa_kosa_mask` | Curved hammered-gold ceremonial facial casing (`CylinderGeometry` open arc, `metalness: 0.92`) with raised brow ridges, forehead third eye, stylized mustache & ornate conical crown |
| 15 | `cp_go_sanh_vase` · **Bình Gốm Gò Sành** | PT | `champa_go_sanh_vase` | `LatheGeometry` broad-shouldered stoneware jar with narrow flanged neck, twin shoulder lugs & warm eel-skin/brown ash-glaze `CanvasTexture` (`#78350F` → `#A16207`) |
| 16 | `cp_hoi_an_gold_coin` · **Tiền Vàng Hội An Cổ** | PT | `champa_gold_coin` | Trio of angled hammered gold trade coins (`CylinderGeometry`) resting on a deep burgundy display cushion (`#7F1D1D`) with stamped merchant emblem `CanvasTexture` |

#### Chapter 3 — Hoàng Thành Cố Đô (`imperial_citadel`, 8 Artifacts)

| # | Artifact (`id` / `nameVi`) | Rarity | `meshKind` (`src/data/artifacts.ts`) | Procedural Geometry & `CanvasTexture` Recipe |
| :-: | :--- | :-: | :--- | :--- |
| 17 | `ic_imperial_gold_seal` · **Ấn Vàng Hoàng Đế Chi Bảo** | HT | `imperial_gold_seal` | Two-tiered solid gold square seal base (`#FACC15`, `metalness: 0.95, roughness: 0.16`) + sinuous coiled Imperial Dragon handle (`TubeGeometry` along `CatmullRomCurve3` + sculpted dragon head/horns) + underside red-ink seal script `CanvasTexture` |
| 18 | `ic_royal_scroll` · **Tranh Cuộn Hoàng Triều** | HT | `imperial_royal_scroll` | Semi-unrolled golden-ivory silk panel tilted on wooden display lectern, framed by twin lacquered wooden rollers with jade end-caps + crisp `CanvasTexture` golden dragon, clouds & imperial seal |
| 19 | `ic_chu_dau_vase` · **Bình Gốm Hoa Lam Chu Đậu** | ST | `imperial_chu_dau_vase` | Classic pear-shaped porcelain vase (`LatheGeometry`, `#F8FAFC`, `roughness: 0.15`) wrapped in procedural cobalt-blue (`#1D4ED8`) chrysanthemum, lotus petal & cloud `CanvasTexture` |
| 20 | `ic_ly_dragon_bodhi_leaf` · **Lá Đề Rồng Thời Lý** | ST | `imperial_bodhi_leaf` | `ExtrudeGeometry` pointed Bodhi-leaf architectural roof finial (`#B45309` glazed terracotta) framing a sinuous S-curved Ly-dynasty dragon relief inside |
| 21 | `ic_ceremonial_sword` · **Kiếm Nghi Lễ Nạm Ngọc** | H | `imperial_ceremonial_sword` | Double-edged polished steel blade (`#E2E8F0`) + gilded dragon crossguard + emerald jade-inlaid hilt resting diagonally across a crimson-lacquered twin-fork sword stand |
| 22 | `ic_dragon_phoenix_jade` · **Ngọc Bội Long Phụng** | H | `imperial_jade_pendant` | Translucent imperial emerald jade circular bi-disc (`#10B981`, `roughness: 0.16`) with etched dragon-phoenix `CanvasTexture` suspended from a miniature wooden stand + crimson silk tassel |
| 23 | `ic_tran_celadon_plate` · **Đĩa Gốm Men Ngọc Thời Trần** | PT | `imperial_celadon_plate` | Shallow fluted celadon-green glazed porcelain dish (`LatheGeometry`, `#6EE7B7`/`#047857`, `roughness: 0.18`) tilted on an easel with incised central lotus `CanvasTexture` |
| 24 | `ic_thai_binh_coin` · **Tiền Đồng Thái Bình Hưng Bảo** | PT | `imperial_bronze_coin` | Oversized museum display bronze cash coin (`ExtrudeGeometry` ring with exact square central hole) + crisp 4-character `CanvasTexture` (`Thái Bình Hưng Bảo`) mounted vertically on stand |

### 1.4 Component Export API (`src/scene/ArtifactModels.tsx`)
```tsx
export interface ArtifactModelProps {
  meshKind: string;
  rarity?: ArtifactRarity;
  grade?: QualityGrade;
  autoRotate?: boolean;
  scale?: number;
}

export function ArtifactModel({ meshKind, rarity, grade, autoRotate, scale = 1 }: ArtifactModelProps): JSX.Element
```
- Internally wraps `GlbWithFallback` (`category="artifacts"`, `assetKey={meshKind}`, `fallback={<ProceduralArtifact meshKind={meshKind} />}`).
- Used identically in **MuseumScene** pedestals AND inside **ChestUnboxModal** / **ArtifactInspectHud** (via an inline lightweight `<Canvas>` preview or shared scene modal stage so players can spin their freshly unboxed artifact 360°!).

---

## 2. Task T4.2 — `MuseumScene.tsx`, Selective Bloom & `ArtifactInspectHud.tsx`

### 2.1 Target Files
- `src/scene/MuseumScene.tsx`
- `src/ui/ArtifactInspectHud.tsx`

### 2.2 Spatial Architecture — Seamless 3-Hall FPS Gallery
Attached directly north of the Surface Base Camp archway (`z <= 10`), reading `const surfaceY = getChapter(currentChapter).depthConfig.surfaceY` (`43` in `src/data/chapters.ts`) so the Museum floor is flush at `y = surfaceY` and the player walks smoothly from Camp straight into the Museum without a loading screen:

```text
                       [Hall 2: Chăm Pa — 8 Pedestals]
                          (x: 22..42, z: -26..-10)
                                     │
 [Hall 3: Hoàng Thành] ──── [Central Foyer] ──── [Hall 1: Đông Sơn]
  (x: 4..20, z: -10..6)      (x: 22..42,          (x: 44..60, z: -10..6)
   8 Pedestals                z: -10..6)            8 Pedestals
                             Progress Plaque
                                  (X/24)
                                     │
                             [Camp Archway]
                          (x: 32, y: surfaceY, z: 10)
```

- **Collision Integration (`fpsPhysics.ts`):**
  - Register Museum outer walls, interior partitions, and 24 pedestal base cylinders as static AABB colliders in `worldRuntime.staticColliders[]` (pure data boxes, checked in `fpsPhysics.ts` alongside voxel `density`).
  - Floor plane at `y = surfaceY` (`43.0`) prevents falling even outside the `64×48×64` voxel grid bounds (`z < 0`) so the Museum wing extends cleanly beyond the mine footprint without wasting underground voxel memory!
- **Hall Aesthetic Differentiation:**
  - **Hall 1 (Đông Sơn):** Warm teak pillars (`#78350F`), bronze floor inlay strips, warm amber ambient tint.
  - **Hall 2 (Chăm Pa):** Carved sandstone arches (`#D6B28D`), terracotta tile floor border, warm sunset accents.
  - **Hall 3 (Hoàng Thành):** Crimson lacquer columns (`#991B1B`), gilded frieze trims (`#FACC15`), jade floor accents.

### 2.3 24 Pedestals & Single-Loop Animation
- Each pedestal occupies a deterministic slot `(chapterId, index 0..7)` mapped to `ARTIFACTS_BY_CHAPTER[chapterId][index]`.
- **Pedestal Visuals:**
  - Marble/wood base (`0.9m` tall) + transparent glass display case (`MeshPhysicalMaterial` or lightweight `MeshStandardMaterial({ transparent: true, opacity: 0.18, roughness: 0.1, depthWrite: false })` — prefer `MeshStandardMaterial` over heavy `transmission` to maintain 60 FPS!).
  - **Undiscovered State:** Dark translucent silhouette (`#1E293B`, `opacity: 0.35`) + small brass nameplate reading `"??? · Chưa khai quật"`.
  - **Discovered State:** Renders `<ArtifactModel meshKind={artifact.meshKind} />` mounted on a turntable ref rotated inside **one single shared `useFrame`** (`turntable.rotation.y += dt * 0.45`) for all discovered pedestals.
  - **Grade S Selective Bloom Aura:** If `museumEntry.bestGrade === 'S'`:
    - Golden base halo ring (`TorusGeometry(0.36, 0.018, 8, 32)`) with `emissive: '#FACC15'`, `emissiveIntensity: 1.7`, `toneMapped={false}`.
    - Subtle floating golden star crest above the display box (`emissiveIntensity: 1.5`, `toneMapped={false}`).
- **Post-Processing Pipeline (`App.tsx` / Scene root):**
  ```tsx
  <EffectComposer multisampling={0} enableNormalPass={false}>
    <Bloom
      luminanceThreshold={1.0}
      luminanceSmoothing={0.25}
      mipmapBlur
      intensity={0.62}
    />
  </EffectComposer>
  ```
  - Only HDR materials with `emissiveIntensity > 1.0` & `toneMapped={false}` bloom:
    1. Grade S artifact halos in Museum
    2. `sealed_monolith` glowing veins & sparks
    3. `preservation_clay` Buffer warning rim
    4. Cave Illuminator lantern cores & Spray Paint neon decals
    5. Pickaxe Lv.5 Diamond head & Royal Chest trim

### 2.4 `ArtifactInspectHud.tsx` — FPS Pedestal Inspection
- Every pedestal registers an interactable sphere `(x, surfaceY + 1.2, z, r = 0.75)` in `worldRuntime.interactables` with `{ kind: 'museum_pedestal', id: artifact.id }`.
- When player aims at a pedestal within `3.2m`:
  - Crosshair displays:
    - Discovered: `"[E] Giám định: Trống Đồng Ngọc Lũ (Hạng S)"`
    - Undiscovered: `"Chưa khai quật — Tìm tại Chương 1: Văn Lang – Đông Sơn"`
- Pressing `[E]` on a discovered pedestal:
  1. Exits Pointer Lock (`openModal('artifact_inspect', artifact.id)` → sets `uiMode = 'modal'`, `activeModal = 'artifact_inspect'`, `inspectedArtifactId = artifact.id`).
  2. Opens `ArtifactInspectHud.tsx` showing:
     - Interactive 3D orbital viewer (`OrbitControls` inside a compact `320×320` preview card, or camera focus mode) displaying the exact `<ArtifactModel />`.
     - Full Vietnamese **Thẻ Bách Khoa Sử Học**: `nameVi`, `chapterNameVi`, `rarity` badge, `eraVi`, `materialVi`, 3–4 line `summaryVi`.
     - Player discovery stats: Best Grade (`S / A / B`) with S-grade glow badge, `Đã khai quật: X lần`, `Phát hiện lần đầu: DD/MM/YYYY`, and hint if Grade `< S` (`"Mở thêm Rương Hạng S để nâng cấp hào quang hiện vật!"`).
     - Close button (`[ESC]` or `[E]`) returns cleanly to Museum FPS view.

---

## 3. Task T4.3 — `ChapterMapModal.tsx` & `LoreDeskModal.tsx`

### 3.1 Target Files
- `src/ui/ChapterMapModal.tsx`
- `src/ui/LoreDeskModal.tsx`

### 3.2 `ChapterMapModal.tsx` — 3 Chapters + "Mở Khu Khai Quật Mới"
- **Data Source:** `CHAPTERS` (`src/data/chapters.ts`), `ARTIFACTS` (`src/data/artifacts.ts`), and atomic selectors from `useGameStore` (`kp`, `unlockedChapters`, `currentChapter`, `currentSiteSeed`, `museum`).
- **3 Chapter Cards:**
  1. **Chương 1: Thung lũng Văn Lang – Đông Sơn** (`0 KP` — Unlocked by default)
  2. **Chương 2: Kinh thành Chăm Pa & Thương Cảng Cổ** (`350 KP`)
  3. **Chương 3: Hoàng Thành Cố Đô** (`900 KP`)
- **Each Card Displays:**
  - Stratum color strip showing the chapter's 4 geological strata tints.
  - Collection progress bar: `X / 8 Cổ vật` + count of Grade S displays (`★ Y Hạng S`).
  - Current status action:
    - **Locked:** Progress bar `currentKp / requiredKp KP` + **"Mở Khóa Chương"** button enabled once `kp >= requiredKp` (unlocks chapter permanently without deducting cumulative `kp`, per `game-play.md` §1.1 & §5).
    - **Unlocked (Inactive):** **"Chuyển tới Di Chỉ này"** button → sets `currentChapter`, generates/loads seed, triggers `disposeWorldMeshes()` + rebuilds `VoxelWorld`, teleports player to Base Camp spawn.
    - **Active Chapter:** Highlighted active badge + current Site Seed display (`#SEED`).
- **"Mở Khu Khai Quật Mới" (Reset Procedural Seed):**
  - Prominent button at the bottom of the active chapter panel (with confirmation warning only if unextracted chests remain or bomb active — safe instant click otherwise).
  - Calls `generateNewSiteSeed()`: increments/rolls fresh deterministic `siteSeed`, calls `disposeWorldMeshes()`, regenerates `VoxelWorld` + `14–18` fresh buried chests, clears placed cave entities & `hintedChestId`, preserves 100% of `rf`, `kp`, `equipment`, `consumables`, `chestBag`, and `museum`!

### 3.3 `LoreDeskModal.tsx` — Optional Historical Reading & Quick Quiz
- **Data Source:** `LORE_QUIZZES` (`src/data/loreQuizzes.ts` — 18 questions, 6 per chapter).
- **Design Principle (`game-play.md` §4):** 100% optional, fast, rewarding, never blocks mining.
- **UI Flow:**
  1. Shows current chapter title + count of completed quizzes (`X / 6`) + current Radar Hint status (`hintedChestId ? "Đã đánh dấu 1 Rương Hiếm trên Radar!" : "Trả lời đúng 1 câu để nhận Tọa độ Gợi ý Rương Hiếm"`).
  2. Displays a concise **Trích đoạn Sử liệu** (2–3 sentences of authentic Vietnamese archaeological context) paired with a 4-option multiple-choice question.
  3. On selecting an answer:
     - **Correct:** Shows green `explanationVi` highlight; if first time answering this quiz ID → awards **`+quiz.kpReward KP`** (`claimLoreQuizReward(quiz.id)`). If `quiz.grantsChestHint`, also assigns `hintedChestId` to the closest unextracted `royal_chest` or `rare_chest` in the current mine seed (even on replay quizzes if player currently has `hintedChestId === null`, max 1 active hint per site seed so Radar hints stay useful on new seeds!).
     - **Incorrect:** Shows red highlight + concise historical explanation + **"Thử câu khác"** button (no penalty!).
  4. **Next Question** button cycles through unanswered questions in the current chapter first.

---

## 4. Task T4.4 — WebGL Memory Audit, 60 FPS Profiling & Balance Tuning

### 4.1 Automated Zero-Memory-Leak Verification Protocol
Add a dev-only telemetry hook (gated behind `import.meta.env.DEV`) exposing `window.__GEOVAULT_MEM__`:
```ts
// Reports live Three.js WebGL resource counts
{
  geometries: gl.info.memory.geometries,
  textures: gl.info.memory.textures,
  drawCalls: gl.info.render.calls,
  triangles: gl.info.render.triangles,
  programs: gl.info.programs?.length ?? 0,
}
```
- **10× Stress Test Procedure:**
  1. Record baseline `{ geometries: g0, textures: t0 }` after initial load.
  2. Loop 10 times: switch `dong_son` → `cham_pa` → `imperial_citadel` → click *"Mở Khu Khai Quật Mới"* → wait 300ms for dirty chunks to finish building.
  3. Record `{ geometries: g10, textures: t10 }`.
  4. **Pass Condition:** `g10 - g0 <= 2` and `t10 - t0 === 0`. Any positive trend indicates a missing `.dispose()` in `VoxelWorldRenderer.tsx`, `PlacedEntities.tsx`, or `textures.ts` and MUST be fixed before signing off `T4.4`.

### 4.2 60 FPS Worst-Case Performance Budget (`1280×720+`)
| Scenario | Target FPS | Frame Time p95 | Max Draw Calls | Notes |
| :--- | :---: | :---: | :---: | :--- |
| Surface Base Camp + 3-Hall Museum (24 artifacts) | `>= 60 FPS` | `< 14.0ms` | `< 95` | 0 per-pedestal `PointLight`, `multisampling={0}` Bloom |
| Underground Tunnel + 25 Placed Illuminators + Flashlight | `>= 60 FPS` | `< 13.5ms` | `< 75` | All 25 illuminators use BFS vertex colors; 1 `SpotLight` only |
| Seismic Bomb Blast (`r = 3.0m`) + 200 Particles | `>= 60 FPS` | `< 16.0ms` | `< 80` | Max 4 dirty chunks/frame (`< 10ms` total MC), 3 `InstancedMesh` pools |
| Initial Production Bundle (`npm run build`) | — | — | — | `< 2.0 MB` gzipped (verify via Vite build report; code-split `MuseumScene` or heavy modals only if needed) |

### 4.3 15-Minute Progression & Economy Balance Tuning Pass
Verify against `spec.md` §2–3 through both Vitest simulation (`src/engine/__tests__/economySimulation.test.ts`) and live 15-minute playtest:
1. **Trip 1 (0–3 min, Pickaxe Lv.1):** Player digs ~35 alluvial/rammed earth pockets + extracts 2–3 Common Chests (Grade S) → earns ~`200–350 RF` (coins + shards + any dupe) + `75–125 KP` → repairs pickaxe (~`30 RF`) and buys **Pickaxe Lv.2 (`300 RF`)** or first batch of Illuminators/Ladders.
2. **Trip 2–3 (3–10 min, Pickaxe Lv.2):** Digs cleanly into Tier 2/3 (`ancient_limestone`: 5 swings / `2.78s`), gathers Rare Chests, accumulates `900 RF` for **Pickaxe Lv.3** and crosses **`350 KP`** (including optional Lore Desk bonuses) to unlock **Chapter 2: Chăm Pa**.
3. **Chapter 2 → Chapter 3 (`900 KP`):** Royal Chests in Tier 4 (`sealed_monolith`) + Grade S discoveries + Lore Desk quizzes naturally bridge `350 → 900 KP` without tedious grinding.
4. **Tuning Guardrail:** Any numeric tweak discovered in playtest MUST be updated in `spec.md` first (per `LESSONS.md` L001) and verified by `dataIntegrity.test.ts`.

### 4.4 M4 Definition of Done
- [ ] All 24 artifacts render distinctly in both `ChestUnboxModal` and `MuseumScene`, aligned at `(0,0,0)` within `0.6³m`.
- [ ] Walking from Base Camp into all 3 Museum halls works seamlessly in FPS with collision, Grade S Selective Bloom halos, and `[E]` inspection via `ArtifactInspectHud`.
- [ ] All 3 Chapters switch cleanly, *"Mở Khu Khai Quật Mới"* regenerates terrain & chests cleanly, and `LoreDeskModal` awards KP + marks a live Radar hint.
- [ ] 10× map reset yields zero geometry/texture leak, steady `60 FPS` at `1280×720+`, and `npx tsc --noEmit`, `npx vitest run`, `npm run build` all pass green.
