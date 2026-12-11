# HANDOFF.md — Bàn Giao Trạng Thái Dự Án GeoVault

> **Cập nhật lần cuối:** 2026-12-11  
> **Giai đoạn hiện tại:** **M0 → M6 hoàn tất & đã xác minh (12 file / 79 tests pass; `tsc` 0 lỗi; `npm run build` OK)** — **Milestone M6 (`T6.1`–`T6.5`)**: Đăng Nhập/Đăng Ký Hybrid (`authStore.ts`, cô lập RF/KP/Bảo tàng theo `geovault_save_v1_<userId>`), Sảnh Chính (`MainHubScreen`, `IslandSelectView`, `WarehouseView`, `MuseumGalleryView`), Texture 4 tầng 512² + `stratumWeights`, Đèn pin mạnh hơn, Radar GPR 3D + HUD 360° + tiếng "pip" (0.95s → 0.16s). Test M6: `src/engine/__tests__/authAndRadar.test.ts`.

---

## 1. Tóm Tắt Kiến Trúc & Phạm Vi Đã Triển Khai

Toàn bộ sản phẩm **GeoVault (Kho Tàng Địa Tầng)** đã hoàn thành đầy đủ từ **M0 → M5** theo đúng kỷ luật 3-Track trong [PLAN.md](file:///y:/Thuc_tap/GeoVault/PLAN.md) và thông số trong [spec.md](file:///y:/Thuc_tap/GeoVault/spec.md):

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

---

## 2. Bước Tiếp Theo Tùy Chọn Cho Người Dùng

1. **Chơi thử ngay (Solo 100% offline):** Chạy `npm run dev` và mở `http://localhost:5173`.
2. **Bật Co-op & Cloud Save (Cloudflare):** Xem hướng dẫn nhanh trong [README.md](file:///y:/Thuc_tap/GeoVault/README.md) (`cd worker; npm install; npx wrangler d1 execute geovault-db --local --file=./schema.sql; npm run dev`).
3. **Thay thế dần model `.glb` bằng BlenderMCP (`ahujasid/mcp-for-blender`):** Xuất `.glb` vào `public/models/` và khai báo trong `public/models/manifest.json` — hệ thống tự ưu tiên `.glb` và fallback procedural mượt mà.
