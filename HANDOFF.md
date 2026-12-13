# HANDOFF.md — Bàn Giao Trạng Thái Dự Án GeoVault

> **Cập nhật lần cuối:** 2026-12-13  
> **Giai đoạn hiện tại:** **M0 → M11 hoàn tất 100% & đã xác minh (15/15 file / 106/106 tests pass; `tsc` 0 lỗi; `npm run build` OK; 39/39 Blender GLBs `< 150 KB`; Landing entry 197 KB gzip; 0 lỗi console / 0 lỗi 404)** — Toàn bộ checklist trong [TASK.md](file:///y:/Thuc_tap/GeoVault/TASK.md) đã đạt `[x]`.  
> **Trạng thái nghiệm thu:** Sản phẩm sẵn sàng bàn giao / demo / triển khai production (WebGL2 60 FPS, `0 <pointLight>`, `1 <spotLight>`, Hybrid Blender GLB + Procedural Fallback toàn diện).

---

## 1. Tóm Tắt Kiến Trúc & Phạm Vi Đã Triển Khai

Toàn bộ sản phẩm **GeoVault (Kho Tàng Địa Tầng)** đã hoàn thành đầy đủ từ **M0 → M7** (+ Đảo Test Sandbox) theo đúng kỷ luật 3-Track trong [PLAN.md](file:///y:/Thuc_tap/GeoVault/PLAN.md) và thông số trong [spec.md](file:///y:/Thuc_tap/GeoVault/spec.md):

- **Milestone M0 (`T0.1`–`T0.4`) — Scaffold & Data Contracts:**
  - `src/types/game.ts`, `src/data/strata.ts`, `src/data/equipment.ts`, `src/data/dropTables.ts`, `src/data/chapters.ts` (3 Chương), `src/data/artifacts.ts` (24 Cổ vật Lịch sử Việt Nam), `src/data/loreQuizzes.ts` (18 câu đố sử liệu).
- **Milestone M1 (`T1.1`–`T1.6`) — Smooth Voxel Engine & FPS Physics (Track A):**
  - `prng.ts`, `voxelWorld.ts` (`64×48×64`, 48 chunks `16³`, seam-safe dirty propagation), `voxelLighting.ts` (packed 1-byte BFS sunlight + 7m illuminator), `marchingCubesTables.ts` & `marchingCubes.ts` (`17³` sampling, `< 3ms`/chunk, 0 seam), `siteGenerator.ts`, `fpsPhysics.ts` (capsule collision, `0.6m` auto-step, `3.0m` ladder climb, `1.5s` `[H]` recall, `StaticPhysicsRegion` nối liền Trại ↔ Bảo Tàng 3D).
- **Milestone M2 (`T2.1`–`T2.4`) — Mining, Integrity Buffer, Toolkit & Store (Track A):**
  - `miningEngine.ts`, `chestEngine.ts` (Buffer Đất sét nhát đầu `0` damage, gọt Bay–Chổi, mở Rương Hạng `S/A/B` + 3 nhánh trùng lặp), `radarEngine.ts`, `bombEngine.ts`, `fieldToolsEngine.ts`, `worldRuntime.ts`, `useGameStore.ts` (`geovault_save_v1` persistence + `pendingCampChests` overflow).
- **Milestone M3 (`T3.1`–`T3.5`) — Tactile 3D FPS Scene, Audio & Base Camp (Track B + C):**
  - `VoxelWorldRenderer.tsx` (max 4 dirty chunks/frame + `.dispose()`), `textures.ts`, `GlbWithFallback.tsx`, `HeldToolModels.tsx`, `FirstPersonRig.tsx` (1 `SpotLight` duy nhất `castShadow={false}`), `PlacedEntities.tsx` (0 `PointLight`), `DigParticles.tsx` (`InstancedMesh`), `CampScene.tsx`, `soundSynth.ts` (Web Audio API procedural), `ExplorerHud.tsx`, `ChestUnboxModal.tsx` (tích hợp `ArtifactPreviewCanvas` 360°), `ForgeShopModal.tsx`.
- **Milestone M4 (`T4.1`–`T4.4`) — 24 3D Artifacts, 3-Hall 3D Museum & Chapters:**
  - `public/models/manifest.json`, `artifactTextures.ts`, `ArtifactModels.tsx` (24 procedural 3D recipes + GLB fallback + `ArtifactPreviewCanvas`), `MuseumScene.tsx` (3 Sảnh Đông Sơn / Chăm Pa / Hoàng Thành, 24 bục kính, Selective Bloom Hạng S, 0 `PointLight`), `ArtifactInspectHud.tsx`, `ChapterMapModal.tsx` (3 Chương + nút *Mở Khu Khai Quật Mới*), `LoreDeskModal.tsx` (18 câu đố + Radar Rare/Royal hint), `DevMemoryTelemetry` (`window.__GEOVAULT_MEM__`).
- **Milestone M5 (`T5.1`–`T5.4`) — Cloudflare Worker, D1 Cloud Save & Co-op 2–4 Players:**
  - `worker/package.json`, `worker/tsconfig.json`, `worker/wrangler.jsonc`, `worker/schema.sql` (`players`, `museum_entries`, leaderboard index), `worker/src/index.ts` (SHA-256 auth, `409 Conflict` guard, D1 batch, Leaderboard, Room router), `worker/src/ExcavationRoomDO.ts` (WebSocket Hibernation API, max 4 players, 30m idle alarm, deterministic `WorldOp[]`, authoritative **Instanced Chest Loot**).
  - `src/net/coopClient.ts` (18 Hz pose throttle, `clientOpId` dedup, exponential backoff reconnect, 5s debounced Cloud Save, graceful Solo offline fallback), `src/scene/RemotePlayers.tsx` (interpolated low-poly teammates, 0 dynamic lights, `.dispose()` nameplate), `src/ui/CoopLobbyModal.tsx`, `README.md`.
- **Milestone M6 (`T6.1`–`T6.5`) & Đảo Test Sandbox:**
  - `src/store/authStore.ts` (Hybrid D1 + Multi-Account LocalStorage, cô lập `geovault_save_v1_<userId>`), `src/ui/IslandSelectView.tsx`, `src/ui/WarehouseView.tsx`, `src/ui/MuseumGalleryView.tsx`, `src/scene/RadarPulseOverlay.tsx` (3D radar waves, 0 `PointLight`, `.dispose()`), 4-strata 512×512 procedural atlas + `stratumWeights`, Đèn pin nâng cấp, Radar HUD 360° + tiếng "pip" liên tục, và **Đảo Test** (`generateTestSite()` 4 hang 4 tầng đất, 4 rương, sandbox toolbar không ảnh hưởng save thật).
- **Milestone M7 (`T7.1`–`T7.5`) — Brand Logo, Figma Design, Heritage Landing Page, 2.2s Intro & Reimagined Hub:**
  - Figma Design File (Brand Logo + Landing + Auth + Heritage Hub): `https://www.figma.com/design/HHOT2BRtiNyqh4iH0AUy8a`
  - `index.html`, `src/index.css` (`Cormorant Garamond` + `Be Vietnam Pro`, GPU keyframes + `prefers-reduced-motion`), `src/ui/components/GeoVaultLogo.tsx`, `src/ui/components/HeritageBackdrop.tsx`, `src/ui/LandingPage.tsx`, `src/ui/AuthScreen.tsx`, `src/ui/HubEntranceIntro.tsx`, `src/ui/MainHubScreen.tsx`, `src/App.tsx`.
- **Milestone M7.5 (`T7.6`–`T7.10`) — Blender 3D Museum, Scroll-Motion Landing, Pause/Settings, Sound Studio & Taste Hub:**
  - 7 `.glb` kiến trúc Bảo Tàng + 8 `.glb` cổ vật trong `public/models/` & `MuseumScene.tsx` + `museumEffects.ts`.
  - Trang chủ cuộn Scroll-Motion phi-3D (`LandingPage.tsx`, 4 artwork `public/images/landing/*.jpg`, `AuthModal.tsx`).
  - `settingsStore.ts` + `PauseSettingsModal.tsx` (2 cột: Âm thanh, Đồ họa, Điều khiển, Hồ sơ) + `settingsStore.test.ts`.
  - GeoVault Sound Studio (`AudioStudioScreen.tsx`, `musicEngine.ts`, `wavExporter.ts`, `audioCatalog.ts`, 14 file Velvet Chill `.mp3`, `audioStudio.test.ts`).
  - Tái thiết kế `WarehouseView.tsx` (Xưởng Rèn 2 cột + `EquipmentBlueprints.tsx`) & `MainHubScreen.tsx` chuẩn Taste Skill (đã nghiệm thu thực tế `1280×720` & `390×844`).

- **Milestone M8 (`T8.1`–`T8.3`) — Runtime Stability, 3D UX & Code-Splitting (Đã xác minh 100%):**
  - Đã triệt tiêu vòng đệ quy vô hạn âm thanh `musicEngine.ts` ↔ `soundSynth.unlockAudio` (`0` lỗi stack overflow / `0` bão request MP3), sửa kẹt Pointer Lock / z-index `Bản Đồ Núi 3D` / khóa canvas `h-dvh w-screen` / neo HUD góc phải / nút thoát Bảo Tàng 3D về `hubSection = 'home'`, và Code-Splitting (`React.lazy` + `manualChunks`) giảm Landing bundle còn **196 KB gzip** (15/15 file, 105/105 tests, 0 lỗi audio/console).
- **Milestone M9 (`T9.1`–`T9.4`) — Đồng Bộ Thẩm Mỹ Taste Skill & Khôi Phục Bàn Tư Liệu (Đã xác minh 100%):**
  - `IslandSelectView.tsx` dùng ảnh di chỉ thật, bỏ CTA trùng, thêm chú giải 4 tầng & lối tắt Radar Rương Hiếm, `MainHubScreen.tsx` reset `scrollTop = 0` khi đổi tab + hiện dải `RF·KP` gọn trên mobile `390×844`.
  - `WarehouseView.tsx` tinh gọn trên `1280×720`, sạch box-in-box, thống nhất tên/phím `Thuốc Nổ Thường` & `Bom Địa Chấn`.
  - `MuseumGalleryView.tsx` tích hợp 2 tab *Bộ sưu tập (24)* + *Thư viện & Đố sử liệu (18)* (nhận `+KP` & gợi ý Radar `hintedChestId`) cùng manh mối khảo cổ thật cho 24 cổ vật chưa mở.
  - Hoàn thiện `LandingPage.tsx`, `AudioStudioScreen.tsx` & nút ẩn/hiện mật khẩu đồng nhất ở `EmbeddedAuthCard.tsx`.
- **Milestone M10 (`T10.1`–`T10.2`) — Bảng Tổng Kết Chuyến Khai Quật (Đã xác minh 100%):**
  - Track A `ExpeditionSummary` trong `src/types/game.ts`, `src/store/useGameStore.ts` & `src/engine/__tests__/gameStore.test.ts` tích lũy tự động độ sâu tối đa, thời gian, số hốc đào, `RF` và danh sách Rương (bỏ qua trên Đảo Test); kết quả kiểm thử **15/15 files, 106/106 tests pass, 0 lỗi console, Landing bundle 197 KB gzip**.
  - Track C `ExpeditionSummaryModal.tsx` chuẩn Editorial Museum hiển thị tổng kết mỗi lần rút về Sảnh Chính kèm CTA mở Rương tại Kho & cảnh báo độ bền Cuốc `< 35%`.
- **Milestone M11 (`T11.1`–`T11.4`) — Hoàn Thiện Toàn Bộ Tài Sản 3D Hero Bằng BlenderMCP (`39/39 .glb < 150 KB`, Đã xác minh 100%):**
  - **T11.1:** Tối ưu `dong_son_bronze_drum.glb` (`205.7 KB` → `53.7 KB`, `2376 tris`) và `rotunda_dome.glb` (`347.7 KB` → `110.9 KB`, giữ đủ 16 sườn vòm + oculus + đèn chùm 3 tầng).
  - **T11.2:** Sản xuất & xuất đủ 16 cổ vật còn lại bằng Blender 5.3 (`scripts/blender/build_artifacts_m11.py`) đạt **24/24 cổ vật `.glb`** (`< 2,500 tris`, `< 150 KB/file`).
  - **T11.3:** Sản xuất & xuất 3 bậc Rương (`common.glb`, `rare.glb`, `royal.glb`) + 5 công cụ cầm tay (`pickaxe.glb`, `trowel_brush.glb`, `radar.glb`, `flashlight.glb`, `bomb.glb`) qua `scripts/blender/build_props_m11.py`, đấu nối `<GlbWithFallback />` trong `PlacedEntities.tsx` & `HeldToolModels.tsx` (giữ tint/emissive theo cấp `Lv.1–Lv.5`, Radar LED động, Đèn Pin tay trái, 0 `<pointLight>`, 1 `<spotLight>`) và đăng ký đủ **39/39 `.glb`** trong `public/models/manifest.json`.
  - **T11.4:** Xác minh toàn diện trên Chrome `1280×720` (Gallery 360°, Bảo Tàng 3D, Đảo Test): **39/39 GLBs `< 150 KB`**, **15/15 files / 106/106 tests pass**, `tsc` & `npm run build` sạch (`Landing entry 197 KB gzip`), **0 console errors / 0 model 404s**.

---

## 2. Trạng Thái Hoàn Thiện & Bảo Trì

- Toàn bộ lộ trình **M0 → M11** trong [TASK.md](file:///y:/Thuc_tap/GeoVault/TASK.md) đã hoàn thành 100% (`0` task tồn đọng).
- Mọi thay đổi sau này cần duy trì kỷ luật 3-Track trong [AGENTS.md](file:///y:/Thuc_tap/GeoVault/AGENTS.md), giữ `0 <pointLight>` / `1 <spotLight>`, mọi `.glb` trong `public/models/` `< 150 KB`, và chạy đủ `npx tsc --noEmit`, `npx vitest run`, `npm run build`.
