# Phase M6 Implementation Plan — Main Hub, Hybrid Auth, Crisp Strata Textures, Stronger Flashlight & 3D/HUD Radar

> **Milestone:** M6 (`T6.1` → `T6.5`)  
> **Trigger:** Playtest feedback & `/grill-me` design lock (2026-12-11)  
> **Hard Guardrails:**
> - **Track A Purity:** `src/types/`, `src/data/`, `src/engine/`, `src/store/` keep ZERO `three`, `@react-three/*`, or direct DOM imports.
> - **60 FPS WebGL2 Budget:** Still strictly **1 `SpotLight`** (`castShadow={false}`) for Flashlight, **0 `PointLight`** for terrain/radar/museum; every custom `ShaderMaterial` / `CanvasTexture` / `BufferGeometry` must `.dispose()` cleanly.
> - **Offline-First Hybrid Auth:** Works 100% offline via multi-account `localStorage` AND syncs cleanly to Cloudflare D1 when `VITE_API_BASE_URL` is configured.

---

## 1. Locked UX & Navigation Flow

```
[AuthScreen: Đăng Nhập / Đăng Ký]
              │ (authenticated)
              ▼
       [MainHubScreen]
   ┌──────────┼──────────┐
   ▼          ▼          ▼
[Đảo Khai Quật]  [Kho Vật Phẩm]   [Bảo Tàng Của Tôi]
 (Chọn 1/3 Đảo    (3 Tabs:          (2 Chế độ:
  → Vào 3D đào,    - Mở Rương 360°   - Thư viện lưới 24 cổ vật
  chỉ giữ điểm     - Sửa/Nâng cấp      + xem 3D 360° + Sử liệu
  hạ cánh gọn      - Mua Vật tư)     - Nút "Tham quan Bảo Tàng 3D"
  + Cột về Sảnh)                       đi bộ FPS 3 sảnh độc lập)
```

---

## 2. Task Breakdown (`T6.1` → `T6.5`)

### T6.1 — Hybrid Auth & Multi-Account Save Isolation (Frontend + Worker D1)
- **Files:** `src/store/authStore.ts`, `src/store/useGameStore.ts`, `src/ui/AuthScreen.tsx`, `worker/schema.sql`, `worker/src/index.ts`
- **Scope:**
  - Add `appScreen: 'auth' | 'hub' | 'island' | 'museum_3d'` and `hubSection: 'home' | 'islands' | 'warehouse' | 'museum'` navigation state.
  - Implement Hybrid Auth (`register(username, password, displayName)`, `login(username, password)`, `logout()`, `restoreSession()`):
    - Local fallback stores salted SHA-256 password hash + account list in `localStorage` (`geovault_accounts_v1`) and scopes game save keys per user (`geovault_save_v1_<userId>`).
    - When `VITE_API_BASE_URL` is set, calls `POST /api/auth/register` and `POST /api/auth/login` backed by Cloudflare D1 (`accounts` table) with automatic local cache fallback on network error.
  - Build polished Vietnamese `AuthScreen.tsx` (tabs Đăng Nhập / Đăng Ký, validation rõ ràng, nút "Chơi nhanh tài khoản Khách" tùy chọn).
- **Done when:** Registering 2 different accounts keeps their `RF`, `KP`, equipment, and museum 100% isolated; logging out and back in restores exact account progress; unit tests pass.

### T6.2 — Main Hub (`MainHubScreen`), Island Selector, Warehouse & 2-Mode Museum
- **Files:** `src/ui/MainHubScreen.tsx`, `src/ui/WarehouseView.tsx`, `src/ui/IslandSelectView.tsx`, `src/ui/MuseumGalleryView.tsx`, `src/scene/CampScene.tsx`, `src/scene/GeoVaultCanvas.tsx`, `src/App.tsx`
- **Scope:**
  - **MainHubScreen:** Top bar (Tên tài khoản, `RF`, `KP`, `X/24 Cổ vật`, Co-op Lobby, Đăng xuất) + 3 prominent cards (**Đảo Khai Quật**, **Kho Vật Phẩm**, **Bảo Tàng Của Tôi**).
  - **IslandSelectView (kích vào Đảo):** Choose among the 3 Chapters (unlock with KP, *Tạo địa đạo mới*), click **"Vào Đảo Khai Quật"** → mounts 3D Island (`appScreen = 'island'`).
  - **WarehouseView (kích vào Kho Vật Phẩm):** Unified 3-tab hub combining **Mở Rương Cổ Vật** (with 360° `ArtifactPreviewCanvas`), **Sửa & Nâng Cấp Trang Bị** (5 slots), and **Mua Vật Tư Tiêu Hao** (6 items).
  - **MuseumGalleryView (kích vào Bảo Tàng Của Tôi):** Filterable grid of all 24 artifacts across 3 Chapters (silhouette if undiscovered, rarity/Grade S badges, click to open 360° `ArtifactInspectHud`), plus button **"Tham quan Bảo Tàng 3D"** (`appScreen = 'museum_3d'`, mounts standalone 3-Hall FPS `MuseumScene` with Return-to-Hub button).
  - **Declutter Island (`CampScene.tsx` & `GeoVaultCanvas.tsx`):** Remove `MuseumScene`, Forge, and Appraisal booths from the Island! Island surface now has only a clean **Landing Pad + Mine Entrance Arch + Return-to-Hub Beacon (`[E]` Trở Về Sảnh Chính)**, while holding `[H]` returns to Landing Pad / Hub.
- **Done when:** Full loop Auth → Hub → Warehouse → Island Select → Dig & Extract Chest → Return to Hub → Open Chest in Warehouse → View in Museum (both Grid & 3D Walk) works seamlessly with zero Pointer Lock bugs.

### T6.3 — Crisp 4-Strata Procedural Textures & Upgraded Flashlight
- **Files:** `src/engine/marchingCubes.ts`, `src/scene/textures.ts`, `src/scene/VoxelWorldRenderer.tsx`, `src/scene/FirstPersonRig.tsx`
- **Scope:**
  - **Distinct Per-Stratum Procedural Textures:**
    - Pass per-vertex `stratumWeight` (or material ID attribute `aMaterialId` / 4-channel blend weight) from `marchingCubes.ts` into `VoxelWorldRenderer.tsx` (100% Track A pure Float32Array).
    - Generate 4 crisp `512×512` procedural texture tiles (`alluvial_sand`: fine granular sand ripples; `rammed_earth`: stratified reddish-brown soil & embedded terracotta brick shards; `ancient_limestone`: bold fractured stone blocks & dark mortar crevices; `sealed_monolith`: deep obsidian-slate stone with bright crystalline cyan veins) + golden-flecked `preservation_clay` pattern packed into a **2×2 Texture Atlas** (single draw call per chunk — zero extra draw calls!).
    - Inject lightweight triplanar/atlas sampling into `MeshStandardMaterial.onBeforeCompile` so each stratum displays unmistakably sharp surface texture, contrast, and deep bump relief (`bumpScale: 0.35`).
  - **Stronger Physically-Correct Flashlight:**
    - Upgrade `FirstPersonRig.tsx` `SpotLight`: `decay={1.15}`, `angle={0.72}`, `penumbra={0.55}`, `FLASHLIGHT_BASE_INTENSITY = [24, 30, 38, 46, 56]`, `distance` boosted by `1.45×` (`18m → 35m`).
    - Raise minimum cave ambient vertex-light floor slightly in `marchingCubes.ts` (`0.08 → 0.14`) so tunnel silhouettes and rock textures remain legible at beam edges while preserving deep cave atmosphere.
- **Done when:** Stepping down the entrance ramp immediately distinguishes all 4 strata by both color AND sharp rock/sand/brick/crystal surface patterns, and the Flashlight illuminates tunnels clearly out to 15–30m at 60 FPS.

### T6.4 — 3D Expanding Radar Rings, 360° HUD Radar Scope & Proximity "Pip" Audio
- **Files:** `src/scene/RadarPulseOverlay.tsx`, `src/scene/FirstPersonRig.tsx`, `src/scene/GeoVaultCanvas.tsx`, `src/ui/ExplorerHud.tsx`, `src/audio/soundSynth.ts`, `src/store/useGameStore.ts`
- **Scope:**
  - **Continuous Radar Mode (`[Q]`):** Pressing `[Q]` equips/toggles active Radar GPR scanning (continuous live scan every `0.2s` while holding Radar, plus instant pulse on `[Q]`).
  - **3D Expanding Coverage Rings (`RadarPulseOverlay.tsx`):** Renders glowing expanding circular wave rings around the player's feet in 3D space matching `scanRadius` + subtle X-ray beacon pulses through rock at detected `BuriedChest` positions (0 `PointLight`s, additive `MeshBasicMaterial` cleanly disposed).
  - **360° Circular HUD Radar Scope (`ExplorerHud.tsx`):** Circular radar dial in bottom-left/top-left when Radar is active: concentric range rings, rotating sweep beam, relative blip dots rotated by player `yaw` (color-coded by chest tier at Lv.4+, pulsing gold for hinted chest), distance readout `Xm`.
  - **Dynamic Proximity "Pip" Audio (`soundSynth.ts` + `FirstPersonRig.tsx`):** While Radar is active and any unextracted chest is within `scanRadius`, fires crisp sonar **"pip"** beeps automatically whose **interval tightens (`0.95s → 0.16s`) and pitch rises (`680 Hz → 1560 Hz`)** as the player approaches the nearest chest!
- **Done when:** Pressing `[Q]` displays both the 3D expanding wave ring around the player and the 360° circular HUD radar scope, with clear accelerating `pip-pip-pip` beeps as you walk closer to a buried chest.

### T6.5 — Verification, Tests & Documentation Sync
- **Files:** `src/engine/__tests__/authAndRadar.test.ts`, `TASK.md`, `HANDOFF.md`, `README.md`
- **Scope:**
  - Unit tests for multi-account save isolation, `aMaterialId` / stratum vertex data in `marchingCubes.ts`, and continuous radar proximity pip interval calculation.
  - Full technical gate: `npx tsc --noEmit` (0 errors), `npx vitest run --no-file-parallelism` (100% pass), `npm run build` (clean), WebGL2 guardrail audit (0 `PointLight`, 1 `SpotLight`).
