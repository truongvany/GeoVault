# TASK.md — Danh Sách Công Việc Chi Tiết (GeoVault)

> **Quy ước sử dụng:**
> - Đánh dấu `[x]` khi hoàn thành cả code lẫn bước kiểm chứng (**Done when**).
> - Luôn tuân thủ kỷ luật 3-Track trong [PLAN.md](file:///y:/Thuc_tap/GeoVault/PLAN.md): **Track A (`src/engine/`, `src/data/`, `src/store/`) cấm import `three` hoặc DOM**.
> - Số liệu, công thức và phím tắt lấy chuẩn duy nhất từ [spec.md](file:///y:/Thuc_tap/GeoVault/spec.md).

---

## Milestone M0 — Scaffold, Data Contracts & Static Game Data

- [x] **T0.1 — Khởi tạo dự án Vite + React + TS + Three.js + Vitest**
  - **Track:** Setup | **Deps:** —
  - **Files:** `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`
  - **Việc cần làm:** Cài đặt `react`, `react-dom`, `three`, `@types/three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, `postprocessing`, `zustand`, `tailwindcss`, `lucide-react`, `vitest`. Bật `strict: true`, `noUnusedLocals: true` trong `tsconfig.json`.
  - **Done when:** `npx tsc --noEmit` và `npm run build` pass không lỗi, trang trắng mở lên chạy được trên dev server.

- [x] **T0.2 — Khóa Data Contracts cốt lõi**
  - **Track:** Data | **Deps:** `T0.1`
  - **Files:** `src/types/game.ts`
  - **Việc cần làm:** Định nghĩa đầy đủ các interface/type: `StratumId`, `StratumDef`, `ChapterId`, `ChapterDef`, `ChestTier`, `BuriedChest`, `UnopenedChestItem`, `ArtifactRarity`, `QualityGrade`, `ArtifactDef`, `MuseumEntry`, `ActiveToolId`, `EquipmentState`, `ConsumablesInventory`, `PlacedLadder`, `PlacedIlluminator`, `SprayMark`, `ActiveBomb`, `PlayerProgress`, `WorldOp`.
  - **Done when:** `npx tsc --noEmit` pass; toàn bộ field khớp 100% mục 5 trong [spec.md](file:///y:/Thuc_tap/GeoVault/spec.md).

- [x] **T0.3 — Khai báo bảng dữ liệu Địa tầng, Trang bị & Vật tư**
  - **Track:** Data | **Deps:** `T0.2`
  - **Files:** `src/data/strata.ts`, `src/data/equipment.ts`, `src/data/dropTables.ts`
  - **Việc cần làm:**
    - Khai báo 4 tầng độ cứng (`alluvial_sand`, `rammed_earth`, `ancient_limestone`, `sealed_monolith`) + `preservation_clay` + `bedrock`.
    - Khai báo bảng 5 cấp **Cuốc**, **Bay–Chổi**, **Radar GPR**, **Đèn Pin**, **Ba lô** và giá 6 vật tư tiêu hao (`battery_pack`, `illuminator`, `ladder`, `spray_paint`, `bomb_standard`, `bomb_seismic`).
    - Khai báo bảng tỷ lệ rơi Xu/Mảnh và bảng xác suất mở 3 bậc Rương theo Hạng `S/A/B`.
  - **Done when:** Có unit test `src/engine/__tests__/dataIntegrity.test.ts` xác nhận mọi tổng xác suất `=== 1.0`, mọi cấp nâng cấp tăng đơn điệu, không trùng ID.

- [x] **T0.4 — Khai báo nội dung 3 Chương Di Chỉ, 24 Cổ Vật & Bàn Tư Liệu**
  - **Track:** Data | **Deps:** `T0.2`
  - **Files:** `src/data/chapters.ts`, `src/data/artifacts.ts`, `src/data/loreQuizzes.ts`
  - **Việc cần làm:**
    - Khai báo 3 Chương (*Văn Lang–Đông Sơn*: `0 KP`, *Chăm Pa*: `350 KP`, *Hoàng Thành Cố Đô*: `900 KP`) kèm bảng màu địa tầng & tỷ lệ phân bố tầng đá riêng từng Chương.
    - Nhập đủ **24 Cổ Vật Lịch Sử** (8 món/Chương) với `eraVi`, `materialVi`, `summaryVi` (3–4 dòng chuẩn xác), `baseKp`, `duplicateRf`, `meshKind`.
    - Nhập tối thiểu **18 câu hỏi nhanh & mẩu sử liệu** (6 câu/Chương) cho Bàn Tư Liệu.
  - **Done when:** Unit test xác nhận đủ 24 cổ vật (đủ 8/Chương), mọi `chapterId` hợp lệ, đủ 18 câu hỏi có đáp án hợp lệ.

---

## Milestone M1 — Smooth Voxel Engine (Marching Cubes), Site Generator & FPS Physics

- [x] **T1.1 — Viết Seeded PRNG & 3D Noise thuần TypeScript**
  - **Track:** Track A (Engine) | **Deps:** `T0.1`
  - **Files:** `src/engine/prng.ts`
  - **Việc cần làm:** Cài đặt `mulberry32(seed)` và hàm 3D Value/Simplex Noise + FBM (Fractal Brownian Motion) mang tính tất định 100% theo `seed` (cần thiết cho cả nút *Mở Khu Khai Quật Mới* lẫn Co-op M5).
  - **Done when:** Unit test chạy 2 lần cùng `seed` trả về chuỗi giá trị giống nhau từng bit.

- [x] **T1.2 — Xây dựng lõi lưu trữ `VoxelWorld` (64×48×64, Chunk 16³)**
  - **Track:** Track A (Engine) | **Deps:** `T0.3`, `T1.1`
  - **Files:** `src/engine/voxelWorld.ts`
  - **Việc cần làm:**
    - Cấp phát `density: Float32Array`, `material: Uint8Array`, `light: Uint8Array` cho lưới `64×48×64`.
    - Viết hàm `sampleDensity(x, y, z)` nội suy tam tuyến (trilinear), `computeNormal(x, y, z)` bằng central differences, `getStratumAt(x, y, z)`, `carveSphere(cx, cy, cz, radius, maxRecLv)` và quản lý `dirtyChunks: Set<number>` (tự động đánh dirty chunk lân cận khi điểm khoét sát biên `0` hoặc `15`).
  - **Done when:** Unit test xác nhận `carveSphere` giảm mật độ đúng vùng bán kính, không phá `bedrock`, và tự đánh dirty chunk hàng xóm khi khoét tại `x = 16`.

- [x] **T1.3 — Xây dựng `voxelLighting.ts` (Ánh sáng BFS mặt trời + Đèn Cắm Hang)**
  - **Track:** Track A (Engine) | **Deps:** `T1.2`
  - **Files:** `src/engine/voxelLighting.ts`
  - **Việc cần làm:** Cài đặt thuật toán BFS flood-fill truyền ánh sáng mặt trời từ tầng đỉnh xuống hang lộ thiên (giá trị `0..15`) và hàm `addLightSource` / `recomputeLightAround(x, y, z)` khi đặt **Đèn Cắm Hang** hoặc khi khoét thông tường hang.
  - **Done when:** Unit test kiểm chứng ánh sáng lan giảm dần đúng bán kính `7` ô quanh Đèn Cắm Hang và thời gian cập nhật cục bộ `< 1.5ms`.

- [x] **T1.4 — Xây dựng thuật toán Marching Cubes (`marchingCubes.ts`)**
  - **Track:** Track A (Engine) | **Deps:** `T1.2`, `T1.3`
  - **Files:** `src/engine/marchingCubesTables.ts`, `src/engine/marchingCubes.ts`
  - **Việc cần làm:**
    - Đưa bảng tra `edgeTable[256]` và `triTable[256][16]` chuẩn Paul Bourke.
    - Viết `buildChunkMeshData(world, cx, cy, cz)` lấy mẫu `17×17×17` (mượn 1 hàng biên chống rách khe), nội suy đỉnh tại `isoLevel = 0.5`, tính pháp tuyến mượt từ gradient `density`, tính màu đỉnh từ `material` × `voxelLight`, dùng pre-allocated scratch buffers.
  - **Done when:** Unit test benchmark xác nhận build 1 chunk `16×16×16` phức tạp tốn **`< 3ms`**, không có `NaN` trong positions/normals, 2 chunk kề nhau khớp khít biên không hở khe.

- [x] **T1.5 — Xây dựng `siteGenerator.ts` (Sinh Địa Đạo 4 Tầng & Rải 3 Bậc Rương)**
  - **Track:** Track A (Engine) | **Deps:** `T0.4`, `T1.2`, `T1.3`
  - **Files:** `src/engine/siteGenerator.ts`
  - **Việc cần làm:**
    - Tạo mặt đất phẳng khu Trại Căn Cứ ở phía trên (`y = 42..44`) + 1 cửa hầm dốc đi thẳng xuống lòng đất.
    - Phân bổ 4 tầng địa chất theo độ sâu kết hợp 3D noise (tầng mặt *Đất bồi*, tầng trên *Đất nện*, tầng giữa *Đá vôi*, lõi sâu *Đá Phong Ấn* + 2 ô đáy `bedrock`), có các hốc hang tự nhiên nối nhánh.
    - Rải `14–18` **Rương Cổ Vật** (Rương Thường ở tầng 2, Rương Hiếm ở tầng 3, Rương Hoàng Gia ở tầng 4) đảm bảo khoảng cách tối thiểu `>= 8m` giữa các Rương, và gán lớp vỏ cầu `preservation_clay` (`r = 1.2m`) xung quanh mỗi Rương.
  - **Done when:** Unit test chạy với 10 seed khác nhau đều sinh ra đủ 3 bậc Rương, cửa hầm thông thoáng không bị bít, tất cả Rương đều nằm trong đúng tầng và có vỏ `preservation_clay`.

- [x] **T1.6 — Xây dựng `fpsPhysics.ts` (Va chạm Smooth Voxel, Auto-step & Leo Thang)**
  - **Track:** Track A (Engine) | **Deps:** `T1.2`
  - **Files:** `src/engine/fpsPhysics.ts`
  - **Việc cần làm:**
    - Viết bộ cập nhật vật lý fixed-timestep cho hình trụ người chơi (`r = 0.35m, h = 1.70m`): di chuyển `WASD`, nhảy `Space`, trọng lực, va chạm tách trục `X → Z → Y` bằng `sampleDensity >= 0.5`.
    - Cài đặt **auto-step** (`<= 0.6m`) để bước mượt qua gờ đá Marching Cubes.
    - Cài đặt trạng thái bám & leo **Thang Dây** (`PlacedLadder`), và cơ chế giữ phím `H` (`1.5s`) dịch chuyển về tọa độ spawn Trại Căn Cứ.
  - **Done when:** Unit test chứng minh người chơi không rơi xuyên sàn, không kẹt khi đi qua bậc `0.5m`, leo lên/xuống được dọc đoạn Thang Dây và `H` đưa đúng về vị trí Trại.

---

## Milestone M2 — Core Mining Loop, Lucky Drops, Integrity Buffer & Field Toolkit

- [x] **T2.1 — Xây dựng `miningEngine.ts` (Raycast, Độ cứng, Độ bền & Lucky Drops)**
  - **Track:** Track A (Engine) | **Deps:** `T0.3`, `T1.2`
  - **Files:** `src/engine/miningEngine.ts`
  - **Việc cần làm:**
    - Viết `raycastWorld(origin, dir, maxDist = 3.4)` phát hiện đất đá hoặc vùng `preservation_clay` quanh `BuriedChest`.
    - Cài đặt đúng công thức trong [spec.md](file:///y:/Thuc_tap/GeoVault/spec.md#L48-L55): `getHardnessPenalty`, `DamagePerSwing`, `SwingsNeeded`, `WearPerSwing`.
    - Tích lũy sát thương theo nhịp vung `1 / swingSpeed`, gọi `carveSphere` khi phá vỡ điểm đào, tung xác suất rơi **Xu Vàng Cổ** & **Mảnh Cổ Đại** theo `pickaxe.fortune` và tầng địa chất.
    - Khóa đào khi `pickaxeDurability <= 0` (trả về mã trạng thái `'broken_pickaxe'`).
  - **Done when:** Unit test xác minh chính xác bảng thời gian đào Lv.1 vs Lv.5 trên cả 4 tầng (sai số `0`), độ bền giảm đúng công thức, và khi `durability = 0` không thể khoét thêm.

- [x] **T2.2 — Xây dựng `chestEngine.ts` (Buffer Đất Sét, Bay–Chổi, Mở Rương & Trùng lặp)**
  - **Track:** Track A (Engine) | **Deps:** `T0.3`, `T0.4`, `T2.1`
  - **Files:** `src/engine/chestEngine.ts`
  - **Việc cần làm:**
    - Xử lý nhát Cuốc trúng `preservation_clay`: lần 1 bật `bufferTriggered = true` (**0 sát thương Integrity**); lần 2+ trừ `-20% Integrity` (sàn `20%`).
    - Xử lý **Bay & Chổi (`2`)**: giảm `clayRemaining` liên tục theo `trowel.cleanSec`; khi `<= 0` chuyển Rương vào `chestBag` (kiểm tra còn slot Ba lô) với `grade` (`S/A/B`) tính từ `integrity`.
    - Viết `openChest(chestItem, chapterId, museum, rng)`: roll độ hiếm có cộng `rarityBoost` theo Hạng `S/A/B`, chọn cổ vật trong Chương, xử lý 3 nhánh: *Cổ vật mới (+KP)* / *Trùng nhưng Hạng cao hơn (nâng cấp + chênh KP)* / *Trùng Hạng <= (quy đổi RF)*.
  - **Done when:** Unit test bao phủ 100% các nhánh: Buffer nhát đầu 0 damage, cuốc tiếp giảm đúng 20% dừng ở 20%, Bay–Chổi thu đủ Integrity 100% Hạng S, mở Rương xử lý đúng cả 3 trường hợp trùng lặp.

- [x] **T2.3 — Xây dựng Bộ Công Cụ Thực Địa (`radarEngine`, `bombEngine`, Pin Đèn, Thang, Sơn)**
  - **Track:** Track A (Engine) | **Deps:** `T1.2`, `T1.3`, `T2.2`
  - **Files:** `src/engine/radarEngine.ts`, `src/engine/bombEngine.ts`
  - **Việc cần làm:**
    - `radarEngine.ts`: Quét tất cả `BuriedChest` chưa khai quật trong `scanRadius` theo cấp Radar (Lv.1–5), tính khoảng cách, góc phương vị, phân màu bậc Rương từ Lv.4+, và luôn hiện hướng tới `hintedChestId` (nếu đã lấy gợi ý tại Bàn Tư Liệu).
    - `bombEngine.ts`: Đếm ngược `2.5s`, nổ `carveSphere` (`r = 2.6m` cho Thường, `r = 3.0m` phá cả Đá Phong Ấn cho Bom Địa Chấn), trừ `-40% Integrity` cho mọi Rương trong bán kính `3.5m` (sàn `20%`).
    - Xử lý tiêu hao **Pin Đèn Pin** theo thời gian bật + hồi `+50%` bằng `battery_pack` + sạc đầy `100%` khi về khu vực Trại.
    - Xử lý đặt/thu hồi **Thang Dây**, đặt **Đèn Cắm Hang** (gọi `voxelLighting`), và đặt **Decal Bình Sơn Đánh Dấu**.
  - **Done when:** Unit test kiểm chứng Radar Lv.1 vs Lv.5, Bom Thường không phá Đá Phong Ấn nhưng Bom Địa Chấn phá được, nổ sát Rương trừ đúng 40% Integrity, Pin Đèn Pin tiêu hao & sạc chuẩn.

- [x] **T2.4 — Xây dựng Zustand Store, Kinh tế & Lưu Tiến Trình `localStorage`**
  - **Track:** Track A (State) | **Deps:** `T2.1`, `T2.2`, `T2.3`
  - **Files:** `src/store/useGameStore.ts`, `src/store/worldRuntime.ts`
  - **Việc cần làm:**
    - Tạo `worldRuntime.ts` giữ instance `VoxelWorld`, `buriedChests`, `placedLadders`, `placedIlluminators`, `sprayMarks`, `activeBombs` và event queue cho Particle/Audio (tách khỏi React render loop).
    - Tạo `useGameStore.ts` quản lý `PlayerProgress`, các action: `repairPickaxe`, `upgradeEquipment`, `buyConsumable`, `openNextChest`, `unlockChapter`, `generateNewSiteSeed`, `claimLoreQuizReward`, `saveToLocalStorage`, `loadFromLocalStorage` (có schema version để tránh crash khi nâng cấp bản sau).
  - **Done when:** Unit test chạy toàn bộ flow kinh tế (nhặt Xu → sửa cuốc → mua đồ → mở Rương → nhận KP → mở Chương 2 → serialize/deserialize `localStorage` vẹn nguyên).

---

## Milestone M3 — Tactile 3D FPS Visuals, Procedural Audio & Base Camp Hub

- [x] **T3.1 — Xây dựng `VoxelWorldRenderer.tsx` (48 Chunk Mesh + Vật liệu Địa tầng)**
  - **Track:** Track B (3D Scene) | **Deps:** `T1.4`, `T2.4`
  - **Files:** `src/scene/VoxelWorldRenderer.tsx`, `src/scene/textures.ts`
  - **Việc cần làm:**
    - Dựng `CanvasTexture` vân đá nhiễu mịn (roughness + bump procedural).
    - Render các chunk lưới Marching Cubes với `vertexColors: true` (kết hợp màu địa tầng + ánh sáng `voxelLight`).
    - Trong `useFrame`, mỗi frame xử lý các chunk nằm trong `worldRuntime.dirtyChunks` (tối đa 4 chunk/frame nếu nổ bom lớn để không khựng FPS), cập nhật `BufferGeometry` và `.dispose()` sạch khi đổi map.
  - **Done when:** Hang đá Smooth Voxel hiện ra mượt trên trình duyệt, không rách khe chunk, đào vào từng hốc cập nhật tức thì ở 60 FPS.

- [x] **T3.2 — Xây dựng `FirstPersonRig.tsx` & `HeldToolModels.tsx` (Camera FPS + Tay Cầm 3D)**
  - **Track:** Track B (3D Scene) | **Deps:** `T1.6`, `T3.1`
  - **Files:** `src/scene/FirstPersonRig.tsx`, `src/scene/HeldToolModels.tsx`
  - **Việc cần làm:**
    - Kết nối Pointer Lock + input bàn phím (`1/2/Q/E/F/T/R/G/B/H`) với `fpsPhysics.ts` và `miningEngine.ts`.
    - Dựng model 3D procedural gắn vào camera cho từng công cụ đang cầm: **Cuốc 5 cấp** (đổi chất liệu/màu sắc/phát sáng từ Sắt → Đồng → Thép → Titan → Kim Cương), **Bay & Chổi**, **Máy Dò Radar** (đèn LED nhấp nháy theo khoảng cách), **Bình Sơn**, **Thuốc Nổ**, kèm hoạt ảnh vung bổ, rung nhẹ camera (screen shake) khi đập đá cứng và **1 `SpotLight` Đèn Pin** nhấp nháy khi pin `< 20%`.
  - **Done when:** Di chuyển FPS, đổi công cụ, vung cuốc, gọt Bay–Chổi và bật/tắt Đèn Pin trong hang tối mượt mà, Pointer Lock nhả/khóa sạch khi mở/đóng UI.

- [x] **T3.3 — Xây dựng `PlacedEntities.tsx` & `DigParticles.tsx` (Rương, Đèn, Thang, Sơn, Bom, Tia Lửa)**
  - **Track:** Track B (3D Scene) | **Deps:** `T2.3`, `T3.1`
  - **Files:** `src/scene/PlacedEntities.tsx`, `src/scene/DigParticles.tsx`
  - **Việc cần làm:**
    - Render `BuriedChest` (3 mẫu Rương Thường / Hiếm / Hoàng Gia) kèm lớp vỏ cầu *Đất sét bảo quản* thu nhỏ dần khi gọt bằng Bay–Chổi và phát viền vàng khi kích hoạt Buffer.
    - Render **Đèn Cắm Hang** (có glow phát sáng), **Thang Dây**, **Decal Bình Sơn** (`→`, `X`, `★` 4 màu neon bằng `CanvasTexture`), **Bom** (đèn đỏ nhấp nháy tăng tốc trong 2.5s + hiệu ứng nổ).
    - Dùng `InstancedMesh` tạo mảnh vỡ đúng màu địa tầng + **tia lửa tóe mạnh** khi đập Đá vôi / Đá Phong Ấn + hiệu ứng Xu Vàng Cổ bay hút về phía người chơi khi rơi Lucky Drop.
  - **Done when:** Đào chạm Rương thấy lớp sét sáng cảnh báo, gọt sạch thấy Rương bật ra, đặt Thang/Đèn/Sơn/Bom đều bám đúng mặt vách đá Smooth Voxel.

- [x] **T3.4 — Xây dựng `soundSynth.ts` (Web Audio API Procedural)**
  - **Track:** Audio | **Deps:** `T2.4`
  - **Files:** `src/audio/soundSynth.ts`
  - **Việc cần làm:** Tổng hợp hoàn toàn bằng Web Audio API (không cần file MP3 nặng): tiếng *xột xoạt* Đất bồi, *bụp* Đất nện, *cốc* Đá vôi, *KENG!* kim loại Đá Phong Ấn, tiếng *bụp* mềm Buffer đất sét, tiếng chổi quét, tiếng *bíp* Radar thay đổi pitch theo khoảng cách, tiếng *leng keng* Xu cổ, tiếng đếm ngược & nổ Bom, fanfare Mở Rương theo độ hiếm.
  - **Done when:** Tất cả hiệu ứng âm thanh phát sạch không rè/clip, tự unlock AudioContext sau cú click đầu tiên và có nút bật/tắt âm lượng trong HUD.

- [x] **T3.5 — Xây dựng `CampScene.tsx`, `ExplorerHud.tsx`, `ChestUnboxModal.tsx` & `ForgeShopModal.tsx`**
  - **Track:** Track B + Track C | **Deps:** `T3.2`, `T3.3`, `T3.4`
  - **Files:** `src/scene/CampScene.tsx`, `src/ui/ExplorerHud.tsx`, `src/ui/ChestUnboxModal.tsx`, `src/ui/ForgeShopModal.tsx`
  - **Việc cần làm:**
    - Dựng Trại Căn Cứ 3D ngoài cửa hầm với các trạm tương tác (`[E]` khi nhìn vào): *Bàn Giám Định & Mở Rương*, *Xưởng Rèn & Cửa Hàng*, *Bàn Tư Liệu*, *Lối vào Bảo Tàng 3D*, *Bảng Chọn Chương*.
    - Dựng `ExplorerHud.tsx`: tâm ngắm thông minh hiển thị tên tầng đá + HP hốc + cấp cuốc đề xuất, thanh **Độ bền Cuốc**, thanh **Pin Đèn Pin**, số `RF`/`KP`, slot Ba lô Rương, thanh Hotbar `1/2/Q/E/F/T/R/G/B/H`, chỉ báo sóng Radar, thông báo nổi khi rơi Xu cổ và banner cảnh báo Buffer Đất sét.
    - Dựng `ChestUnboxModal.tsx` (hiệu ứng mở Rương từng hộp → lật Thẻ Bách Khoa Sử Học 3–4 dòng → hiện Hạng S/A/B + `KP`/`RF`) và `ForgeShopModal.tsx` (Sửa cuốc 1 bấm, nâng cấp 5 trang bị, mua 6 vật tư tiêu hao).
  - **Done when:** Playtest vòng lặp 3 phút đầu hoàn chỉnh: xuống hầm → dò Radar → đào nhặt Xu → chạm Buffer → gọt Bay–Chổi lấy Rương → bấm `H` hoặc leo thang về Trại → mở Rương trúng cổ vật Đông Sơn → nâng Cuốc Lv.2 và cảm nhận ngay tốc độ đào tăng vọt.

---

## Milestone M4 — 3 Chapters, 24 Procedural 3D Artifacts, 3D Museum & Polish

- [x] **T4.1 — Dựng 24 Model 3D Low-Poly Procedural (`ArtifactModels.tsx`)**
  - **Track:** Track B (3D Scene) | **Deps:** `T0.4`, `T3.1`
  - **Files:** `src/scene/ArtifactModels.tsx`
  - **Việc cần làm:** Xây dựng factory `renderArtifactMesh(meshKind)` dựng 24 hình khối procedural đặc trưng kết hợp `CanvasTexture` hoa văn truyền thống (8 món Đông Sơn: *Trống Đồng Ngọc Lũ, Thạp Đồng, Lưỡi Cày, Rìu Chiến, Dao Găm, Khuyên Tai, Mũi Tên, Gương Đồng*; 8 món Chăm Pa: *Apsara, Vương Miện Vàng, Đài Thờ, Garuda, Linga–Yoni, Mặt Nạ Kosa, Bình Gò Sành, Tiền Vàng*; 8 món Hoàng Thành: *Ấn Vàng, Tranh Cuộn, Bình Chu Đậu, Lá Đề Rồng, Kiếm Nghi Lễ, Ngọc Bội, Đĩa Men Ngọc, Tiền Đồng*).
  - **Done when:** Tất cả 24 `meshKind` render rõ nét, dễ phân biệt bằng mắt thường, xoay mượt khi trưng bày và hiển thị đúng trong cả Modal Mở Rương lẫn Bảo Tàng 3D.

- [x] **T4.2 — Xây dựng Bảo Tàng 3D 3 Sảnh (`MuseumScene.tsx`) & `ArtifactInspectHud.tsx`**
  - **Track:** Track B + Track C | **Deps:** `T3.5`, `T4.1`
  - **Files:** `src/scene/MuseumScene.tsx`, `src/ui/ArtifactInspectHud.tsx`
  - **Việc cần làm:**
    - Dựng không gian **Bảo Tàng Cá Nhân 3D** liền kề Trại Căn Cứ chia 3 sảnh (Đông Sơn / Chăm Pa / Hoàng Thành), tổng 24 bục kính có bảng tên & tiến độ `X/24`.
    - Bục chưa tìm thấy hiện bóng mờ (silhouette); bục đã sưu tầm đặt đúng model 3D cổ vật tự xoay chậm, hiện vật **Hạng S** có vòng hào quang Selective Bloom.
    - Người chơi đi bộ FPS tự do trong Bảo tàng, nhìn vào bục bấm `E` mở `ArtifactInspectHud.tsx` đọc **Thẻ Bách Khoa Sử Học** và xem Hạng cao nhất đã đạt.
  - **Done when:** Mở Rương trúng cổ vật mới → đi thẳng vào Bảo Tàng 3D thấy hiện vật đã đặt đúng bục, bấm `E` xem thẻ sử học mượt mà.

- [x] **T4.3 — Xây dựng `ChapterMapModal.tsx` & `LoreDeskModal.tsx` (3 Chương + Reset Seed + Đố Nhanh)**
  - **Track:** Track C (UI) | **Deps:** `T0.4`, `T2.4`, `T3.5`
  - **Files:** `src/ui/ChapterMapModal.tsx`, `src/ui/LoreDeskModal.tsx`
  - **Việc cần làm:**
    - `ChapterMapModal.tsx`: Hiển thị 3 Chương Di chỉ, tiến độ cổ vật từng Chương (`X/8`), nút mở khóa Chương bằng `KP`, và nút **"Mở Khu Khai Quật Mới"** sinh `siteSeed` mới trong cùng Chương.
    - `LoreDeskModal.tsx`: Giao diện đọc nhanh tư liệu lịch sử & trả lời câu hỏi ngắn (tùy chọn) để thưởng `+KP` và gán `hintedChestId` vào 1 Rương Hiếm/Hoàng Gia trên Radar của bản đồ hiện tại.
  - **Done when:** Mở khóa chuyển đổi trơn tru cả 3 Chương (đổi rõ tông màu địa tầng & bảng cổ vật), nút *Mở Khu Khai Quật Mới* tạo hang hoàn toàn mới, trả lời đúng tại Bàn Tư Liệu hiện chấm gợi ý Rương trên Radar.

- [x] **T4.4 — Kiểm Thử Hiệu Năng, Balance Tuning & Zero Memory Leak**
  - **Track:** QA / Polish | **Deps:** `T4.1`, `T4.2`, `T4.3`
  - **Files:** `src/scene/VoxelWorldRenderer.tsx`, `src/data/equipment.ts`, `src/data/dropTables.ts`
  - **Việc cần làm:**
    - Kiểm tra `renderer.info.memory.geometries` và `textures` khi đổi Chương & bấm *Mở Khu Khai Quật Mới* 10 lần liên tiếp → đảm bảo `.dispose()` sạch, không tăng RAM.
    - Đo frame time ở `1280×720+` với 20 Đèn Cắm Hang + nổ Bom Địa Chấn → giữ vững `60 FPS`.
    - Cân chỉnh lại giá sửa Cuốc, tốc độ hao Pin Đèn Pin, tỷ lệ Xu & Rương qua playtest 15 phút để đảm bảo tiến triển từ Cuốc Lv.1 → Lv.3 tự nhiên không bị "khát tiền" hay quá dễ.
  - **Done when:** Zero console error, zero memory leak sau 10 lần đổi map, đạt 60 FPS ổn định, `npx tsc --noEmit`, `vitest run` và `npm run build` đều xanh.

---

## Milestone M5 — Cloud Save, Leaderboards & Co-op 2–4 Players (Cloudflare)

- [x] **T5.1 — Thiết lập Cloudflare Worker & Schema D1 (`worker/`)**
  - **Track:** Backend | **Deps:** `T4.4`
  - **Files:** `worker/wrangler.jsonc`, `worker/schema.sql`, `worker/src/index.ts`
  - **Việc cần làm:** Tạo bảng D1 `players`, `museum_entries`, `leaderboard`; viết API `GET/PUT /api/save` (đồng bộ tiến trình JSON + bảo vệ ghi đè bằng `updatedAt`) và `GET /api/leaderboard` (Top nhà khảo cổ theo số cổ vật & `KP`).
  - **Done when:** Chạy `wrangler dev` local test lưu/tải tiến trình và truy vấn bảng xếp hạng thành công.

- [x] **T5.2 — Xây dựng Durable Object `ExcavationRoomDO.ts` (Co-op 2–4 Người)**
  - **Track:** Backend | **Deps:** `T5.1`
  - **Files:** `worker/src/ExcavationRoomDO.ts`
  - **Việc cần làm:**
    - Quản lý phòng tối đa 4 người theo mã 6 ký tự (`create` / `join`).
    - Giữ `{ chapterId, siteSeed, ops: WorldOp[], chestsState }`; phát broadcast vị trí/hướng nhìn người chơi (15–20 Hz) và mọi `WorldOp` (`carve`, `place_ladder`, `place_illuminator`, `spray`, `bomb`, `chest_damage`, `chest_clean`).
    - Cài đặt **Instanced Chest Loot**: khi 1 Rương đạt `clayRemaining <= 0`, phát sự kiện `chest_extracted` gửi phần Rương riêng tới toàn bộ thành viên trong phòng.
  - **Done when:** Test WebSocket với 2–4 client đồng thời: người mới vào sau replay đủ `ops` ra đúng hình hang đã đào, bóc 1 Rương cả 2–4 client đều nhận 1 bản Rương riêng.

- [x] **T5.3 — Tích hợp Co-op Client, Avatar Đồng Đội 3D & `CoopLobbyModal.tsx`**
  - **Track:** Track B + Track C | **Deps:** `T5.2`
  - **Files:** `src/net/coopClient.ts`, `src/scene/RemotePlayers.tsx`, `src/ui/CoopLobbyModal.tsx`
  - **Việc cần làm:**
    - Kết nối WebSocket gửi `WorldOp` cục bộ và áp dụng `WorldOp` từ đồng đội thẳng vào `worldRuntime.voxelWorld`.
    - Render avatar 3D Low-Poly của đồng đội (đội mũ bảo hộ có đèn chiếu nhỏ + cầm cuốc + bảng tên nổi phía trên) với nội suy chuyển động mượt.
    - Dựng `CoopLobbyModal.tsx` (Tạo phòng lấy mã 6 ký tự, Nhập mã vào phòng, xem danh sách 2–4 thành viên, nút Rời phòng về Solo).
  - **Done when:** Mở 2 tab trình duyệt khác nhau vào cùng 1 mã phòng: thấy nhau di chuyển trong hang Smooth Voxel, đào chung 1 vách đá không lệch mesh, người A bóc Rương người B cũng nhận được Rương vào Ba lô.

- [x] **T5.4 — Deploy Production & Kiểm Thử End-to-End**
  - **Track:** DevOps / QA | **Deps:** `T5.3`
  - **Files:** `worker/wrangler.jsonc`, `README.md`
  - **Việc cần làm:** Deploy Frontend + Cloudflare Worker/D1/DO; viết hướng dẫn chạy local & deploy ngắn gọn trong `README.md`; chạy checklist nghiệm thu cuối cùng đối chiếu [GOAL.md](file:///y:/Thuc_tap/GeoVault/GOAL.md).
  - **Done when:** Bản web chạy trực tuyến ổn định 60 FPS, chơi trọn vẹn cả Solo lẫn Co-op 2–4 người, Cloud Save & Bảng xếp hạng hoạt động bình thường.

---

## Milestone M6 — Sảnh Chính (Main Hub), Đăng Nhập/Đăng Ký, Nâng Cấp Texture Đất Đá, Đèn Pin & Radar 360°

> **Kế hoạch chi tiết:** [plans/phase-m6-hub-visual-upgrade.md](file:///y:/Thuc_tap/GeoVault/plans/phase-m6-hub-visual-upgrade.md)

- [x] **T6.1 — Hệ thống Đăng Nhập / Đăng Ký Hybrid (Cloudflare D1 + Multi-Account LocalStorage)**
  - **Track:** Track A + Track C + Backend | **Deps:** `T5.4`
  - **Files:** `src/store/authStore.ts`, `src/store/useGameStore.ts`, `src/ui/AuthScreen.tsx`, `worker/schema.sql`, `worker/src/index.ts`
  - **Việc cần làm:**
    - Tạo màn hình Đăng nhập / Đăng ký (`AuthScreen.tsx`) với validation rõ ràng, hỗ trợ nhiều tài khoản tách biệt hoàn toàn trên cùng trình duyệt (`geovault_save_v1_<userId>`) khi chơi offline, và đồng bộ API `POST /api/auth/register` & `POST /api/auth/login` trên Cloudflare D1 khi có backend.
    - Thêm state điều hướng màn hình `appScreen: 'auth' | 'hub' | 'island' | 'museum_3d'`.
  - **Done when:** Đăng ký 2 tài khoản khác nhau lưu tiến trình hoàn toàn độc lập; đăng xuất/đăng nhập lại khôi phục đúng `RF`/`KP`/trang bị/Bảo Tàng; unit test pass.

- [x] **T6.2 — Sảnh Chính (Main Hub) tách biệt: Đảo Khai Quật, Kho Vật Phẩm & Bảo Tàng 2 Chế Độ**
  - **Track:** Track B + Track C | **Deps:** `T6.1`
  - **Files:** `src/ui/MainHubScreen.tsx`, `src/ui/IslandSelectView.tsx`, `src/ui/WarehouseView.tsx`, `src/ui/MuseumGalleryView.tsx`, `src/scene/CampScene.tsx`, `src/scene/GeoVaultCanvas.tsx`, `src/App.tsx`
  - **Việc cần làm:**
    - Xây dựng **Sảnh Chính** sau đăng nhập gồm 3 khu vực lớn: **Đảo Khai Quật** (chọn 1/3 Đảo để vào đào), **Kho Vật Phẩm** (Mở Rương 360°, Sửa/Nâng cấp 5 trang bị, Mua 6 vật tư), **Bảo Tàng Của Tôi** (mặc định Thư viện lưới 24 cổ vật + xem 3D 360° + nút *"Tham quan Bảo Tàng 3D"* đi bộ FPS 3 sảnh độc lập).
    - Dọn gọn cảnh trên Đảo: gỡ Bảo Tàng & Xưởng Rèn khỏi Đảo, chỉ giữ điểm hạ cánh gọn + Cửa hầm + Cột Trở Về Sảnh Chính (`[E]` hoặc giữ `[H]`).
  - **Done when:** Chơi trọn luồng Đăng nhập → Sảnh Chính → Kho Vật Phẩm → Chọn Đảo → Xuống hầm đào lấy Rương → Về Sảnh Chính → Mở Rương trong Kho → Xem hiện vật ở Bảo Tàng (cả dạng lưới lẫn 3D FPS).

- [x] **T6.3 — Nâng Cấp Texture 4 Tầng Đất/Đá Sắc Nét (Atlas 512²) & Tăng Cường Ánh Sáng Đèn Pin**
  - **Track:** Track A (`marchingCubes.ts`) + Track B (`textures.ts`, `VoxelWorldRenderer.tsx`, `FirstPersonRig.tsx`) | **Deps:** `T6.2`
  - **Files:** `src/engine/marchingCubes.ts`, `src/scene/textures.ts`, `src/scene/VoxelWorldRenderer.tsx`, `src/scene/FirstPersonRig.tsx`
  - **Việc cần làm:**
    - Xuất thêm thuộc tính tầng vật liệu trên đỉnh từ `marchingCubes.ts` để `VoxelWorldRenderer.tsx` áp dụng **Texture Atlas 2×2 độ phân giải cao** phân biệt rõ rệt 4 tầng: Cát bồi hạt mịn, Đất nện vỉa ngang + gạch vỡ, Đá vôi nứt tảng lớn (bump sâu), Đá Phong Ấn gân tinh thể phát sáng nhẹ + Đất sét bảo quản ánh vàng.
    - Nâng cấp `SpotLight` Đèn Pin theo chuẩn physically-correct (`intensity` 24→56, `decay={1.15}`, `angle={0.72}`, tầm chiếu 18–35m) và nâng nhẹ sàn ánh sáng hang tối (`0.14`) để thấy rõ vân đất đá ở rìa chùm sáng.
  - **Done when:** Xuống hầm phân biệt ngay 4 tầng đất/đá bằng cả màu sắc lẫn vân bề mặt sắc nét; Đèn Pin chiếu sáng rõ ràng xa 15–30m ở 60 FPS (vẫn giữ đúng 1 `SpotLight`, 0 `PointLight`).

- [x] **T6.4 — Nâng Cấp Radar GPR: Vòng Sóng 3D Bao Phủ, Radar Tròn 360° HUD & Tiếng "Pip" Theo Khoảng Cách**
  - **Track:** Track B + Track C + Audio | **Deps:** `T6.2`
  - **Files:** `src/scene/RadarPulseOverlay.tsx`, `src/scene/FirstPersonRig.tsx`, `src/scene/GeoVaultCanvas.tsx`, `src/ui/ExplorerHud.tsx`, `src/audio/soundSynth.ts`
  - **Việc cần làm:**
    - Dựng `RadarPulseOverlay.tsx` vẽ **vòng sóng Radar 3D phát sáng lan tỏa** xung quanh nhân vật đúng bán kính quét `scanRadius` + tín hiệu mờ xuyên vách tại vị trí Rương trong tầm quét (0 `PointLight`).
    - Thêm **Minimap Radar tròn 360°** trên `ExplorerHud.tsx` xoay theo hướng nhìn `yaw`, có tia quét xoay và chấm Rương nhấp nháy theo bậc Rương.
    - Nâng cấp `soundSynth.ts` + `FirstPersonRig.tsx`: khi bật/cầm Radar `[Q]` và có Rương trong tầm quét, tự động kêu **`pip... pip...`** liên tục, nhịp nhanh dần (`0.95s → 0.16s`) và cao độ tăng dần (`680Hz → 1560Hz`) khi lại gần Rương.
  - **Done when:** Bấm `[Q]` dưới hầm thấy ngay vòng sóng 3D bao phủ xung quanh + vòng Radar 360° trên HUD + tiếng `pip-pip-pip` rõ ràng tăng tốc khi tiến gần Rương cổ vật.

- [x] **T6.5 — Kiểm Thử Tổng Thể Milestone M6 & Đồng Bộ Tài Liệu**
  - **Track:** QA / Tests | **Deps:** `T6.1`, `T6.2`, `T6.3`, `T6.4`
  - **Files:** `src/engine/__tests__/authAndRadar.test.ts`, `TASK.md`, `HANDOFF.md`, `README.md`
  - **Việc cần làm:** Viết unit test cho Auth tách tài khoản, thuộc tính tầng địa chất Marching Cubes và công thức nhịp `pip` Radar; chạy trọn bộ `npx tsc --noEmit`, `npx vitest run`, `npm run build` và cập nhật `TASK.md`/`HANDOFF.md`.
  - **Done when:** 0 lỗi TypeScript, 100% unit tests pass, build production sạch, WebGL2 giữ vững 60 FPS (1 `SpotLight`, 0 `PointLight`).

---

## Milestone M7 — Logo Thương Hiệu, Figma Design, Trang Chủ Giới Thiệu, Khai Mở Trống Đồng & Sảnh Chính Di Sản

> **Kế hoạch chi tiết:** [plans/phase-m7-brand-landing-hub.md](file:///y:/Thuc_tap/GeoVault/plans/phase-m7-brand-landing-hub.md)

- [x] **T7.1 — Nạp skill `gemini-frontend-design` (`demolab`) & Thiết kế Logo + Layout trên Figma**
  - **Track:** Design / Figma | **Deps:** `T6.5`
  - **Việc cần làm:** Cài/nạp hướng dẫn `gemini-frontend-design` từ `google-gemini/demolab`; tạo file Figma mới vẽ **Logo GeoVault (Trống Đồng 14 cánh + Chim Lạc + Lõi tinh thể)**, bảng màu **Di Sản Đồng Thau & Hổ Phách Tối** và 3 khung màn hình (Trang Chủ, Đăng Nhập, Sảnh Chính).
  - **Done when:** Có file Figma hoàn chỉnh (Logo + 3 màn hình) và link gửi người dùng.

- [x] **T7.2 — Xây dựng `<GeoVaultLogo />`, Typography 2 Font Di Sản & `<HeritageBackdrop />`**
  - **Track:** Track C (UI) | **Deps:** `T7.1`
  - **Files:** `index.html`, `src/index.css`, `src/ui/components/GeoVaultLogo.tsx`, `src/ui/components/HeritageBackdrop.tsx`
  - **Việc cần làm:** Tích hợp 2 font có chủ đích (Display serif di sản + Be Vietnam Pro), dựng Logo SVG sắc nét và nền khảo cổ có Trống Đồng xoay mờ, hoa văn khắc đá, bụi vàng trôi và parallax chuột mượt (tôn trọng `prefers-reduced-motion`).
  - **Done when:** Logo & nền khảo cổ hiển thị sắc nét, 60 FPS, không gây re-render React.

- [x] **T7.3 — Xây dựng Trang Chủ Giới Thiệu (`LandingPage.tsx`) & Thiết kế lại `AuthScreen.tsx`**
  - **Track:** Track C (UI) | **Deps:** `T7.2`
  - **Files:** `src/ui/LandingPage.tsx`, `src/ui/AuthScreen.tsx`, `src/store/useGameStore.ts`, `src/App.tsx`
  - **Việc cần làm:** Dựng Trang Chủ cuộn mượt 4 phần (Hero Trống Đồng + CTA → 3 Chương Di Chỉ → 4 Tầng Địa Chất & xem 3D Trống Đồng Ngọc Lũ → CTA cuối trang); thiết kế lại `AuthScreen.tsx` đồng bộ phong cách Đồng Thau & Hổ Phách Tối kèm nút quay lại Trang Chủ.
  - **Done when:** Luồng Trang Chủ → Đăng Nhập / Đăng Ký mượt mà, responsive, đẹp mắt.

- [x] **T7.4 — Màn Khai Mở Trống Đồng 2.2s (`HubEntranceIntro.tsx`) & Sảnh Chính Di Sản (`MainHubScreen.tsx`)**
  - **Track:** Track C (UI) | **Deps:** `T7.3`
  - **Files:** `src/ui/HubEntranceIntro.tsx`, `src/ui/MainHubScreen.tsx`
  - **Việc cần làm:** Tạo hiệu ứng khai mở Cinematic 2.2 giây khi đăng nhập thành công (mặt Trống Đồng 14 cánh sáng rực + bụi vàng + nút "Bỏ qua") và thiết kế lại Sảnh Chính với nền Trống Đồng xoay mờ parallax + 3 Cánh Cổng Nghệ Thuật (*Đảo Khai Quật*, *Kho Vật Phẩm*, *Bảo Tàng Của Tôi*).
  - **Done when:** Đăng nhập xong thấy màn khai mở Trống Đồng ấn tượng rồi hé lộ Sảnh Chính di sản đặc sắc.

- [x] **T7.5 — Kiểm Thử & Nghiệm Thu Milestone M7**
  - **Track:** QA / Tests | **Deps:** `T7.4`
  - **Việc cần làm:** Chạy `npx tsc --noEmit`, `npx vitest run`, `npm run build` và cập nhật `TASK.md` / `HANDOFF.md`.
  - **Done when:** 0 lỗi TS, 100% unit tests pass, build production sạch.

---

## Milestone M7.5 — Bổ Sung Đã Hoàn Thành (Bảo Tàng 3D Blender, Scroll-Motion Landing, Pause/Settings, Sound Studio & Taste Hub)

- [x] **T7.6 — Nâng Cấp Đại Bảo Tàng 3D bằng BlenderMCP (7 kiến trúc + 8 cổ vật `.glb`)**
  - **Track:** Track B + 3D Pipeline | **Files:** `public/models/museum/*.glb`, `public/models/artifacts/*.glb`, `public/models/manifest.json`, `src/scene/MuseumScene.tsx`, `src/scene/museumEffects.ts`
- [x] **T7.7 — Trang Chủ Cuộn Scroll-Motion Phi-3D & Modal Đăng Nhập Theo Yêu Cầu**
  - **Track:** Track C | **Files:** `public/images/landing/*.jpg`, `src/ui/LandingPage.tsx`, `src/ui/components/AuthModal.tsx`, `src/ui/components/EmbeddedAuthCard.tsx`
- [x] **T7.8 — Hệ Thống Tạm Dừng & Cài Đặt 2 Cột (Âm thanh, Đồ họa, Điều khiển, Hồ sơ)**
  - **Track:** Track A + Track B + Track C | **Files:** `src/store/settingsStore.ts`, `src/ui/components/PauseSettingsModal.tsx`, `src/engine/__tests__/settingsStore.test.ts`
- [x] **T7.9 — GeoVault Sound Studio & Bộ Nhạc Nền Velvet Chill Orchestra (14 file `.mp3`)**
  - **Track:** Audio + Track C | **Files:** `scripts/audio/master_game_audio.py`, `public/audio/*.mp3`, `src/data/audioCatalog.ts`, `src/audio/musicEngine.ts`, `src/audio/wavExporter.ts`, `src/ui/AudioStudioScreen.tsx`, `src/engine/__tests__/audioStudio.test.ts`
- [x] **T7.10 — Tái Thiết Kế Kho Vật Phẩm (Xưởng Rèn 2 Cột + Blueprint SVG) & Sảnh Chính Chuẩn Taste Skill**
  - **Track:** Track C | **Files:** `src/ui/components/EquipmentBlueprints.tsx`, `src/ui/WarehouseView.tsx`, `src/ui/MainHubScreen.tsx`
  - **Done when:** Đã xác minh thực tế `TSC=0`, `15/15` bộ test (`102/102` tests pass), `BUILD=0` và ảnh chụp `1280×720` / `390×844` sạch lỗi.

---

## Milestone M8 — Sửa Lỗi Runtime Nghiêm Trọng, Trải Nghiệm 3D & Tối Ưu Bundle (Code-Splitting)

- [x] **T8.1 — Sửa Triệt Để Đệ Quy Vô Hạn Âm Thanh (`musicEngine.ts:65` ↔ `soundSynth.unlockAudio`)**
  - **Track:** Audio + Track A Tests | **Deps:** `T7.10`
  - **Files:** `src/audio/musicEngine.ts`, `src/audio/soundSynth.ts`, `src/engine/__tests__/audioStudio.test.ts`
  - **Việc cần làm:**
    - Loại bỏ vòng gọi đệ quy đồng bộ `syncResumePending()` → `startSceneTrack()` → `loadAudioBuffer()` → `soundSynth.unlockAudio()` → `onAudioUnlocked` → `syncResumePending()` xảy ra trước khi `loadingUrls.set()` kịp lưu promise.
    - Đăng ký `loadingUrls` hoặc cờ `startingSceneId` trước mọi thao tác bất đồng bộ, bỏ gọi `unlockAudio()` ngược từ bên trong `loadAudioBuffer()`, đảm bảo mỗi file `/audio/bgm_*.mp3` chỉ `fetch` duy nhất 1 lần.
    - Viết unit test kiểm chứng không xảy ra đệ quy stack overflow hay gọi `fetch` lặp khi `onAudioUnlocked` kích hoạt đồng bộ.
  - **Done when:** Trình duyệt chạy qua tất cả các màn hình có **0 lỗi `RangeError: Maximum call stack size exceeded`**, **0 lỗi `net::ERR_INSUFFICIENT_RESOURCES`**, mỗi track BGM chỉ tải đúng 1 lần, `vitest` pass 100%.

- [x] **T8.2 — Sửa Kẹt Pointer Lock, Z-Index Bản Đồ 3D, Kích Thước Canvas 3D & Điều Hướng Thoát**
  - **Track:** Track B + Track C | **Deps:** `T8.1`
  - **Files:** `src/App.tsx`, `src/scene/GeoVaultCanvas.tsx`, `src/scene/FirstPersonRig.tsx`, `src/ui/ExplorerHud.tsx`, `src/ui/MountainWireframeMap.tsx`, `src/ui/components/PauseSettingsModal.tsx`
  - **Việc cần làm:**
    - Tách trạng thái đóng `PauseSettingsModal` khỏi điều kiện bắt buộc `requestPointerLock()` thành công ngay lập tức: bấm `Tiếp tục khai quật` / `Tiếp tục tham quan` hoặc `ESC` luôn đóng modal sạch (nếu trình duyệt trì hoãn/chặn Pointer Lock thì hiển thị gợi ý nhỏ bấm vào khung 3D để khóa chuột).
    - Sửa lỗi `Bản Đồ Núi 3D` bị vẽ chìm dưới overlay Tạm Dừng (tự đóng Pause khi mở `MountainWireframeMap` và chuẩn hóa thứ bậc `z-index`).
    - Khóa khung chứa canvas WebGL của `Đảo Khai Quật` và `Bảo Tàng 3D` đúng `h-dvh w-screen overflow-hidden` (không tràn thành `1280×800` trên màn `1280×720`).
    - Sửa cụm HUD góc phải trên Đảo (`Bản Đồ Núi 3D`, `Chơi Đơn`, `Tạm Dừng`) neo đúng sát lề phải màn hình, và sửa nút `Về Sảnh Chính` trong `Bảo Tàng 3D` đặt lại `hubSection = 'home'` thay vì dừng ở tab `Bảo tàng`.
  - **Done when:** Kiểm tra trực tiếp trên trình duyệt tại `1280×720`: vào Đảo và Bảo Tàng 3D không bị kẹt Tạm Dừng, mở `Bản Đồ Núi 3D` hiện rõ lên trên, canvas đúng `1280×720`, bấm `Về Sảnh Chính` từ Bảo Tàng 3D mở đúng `Sảnh chính`.

- [x] **T8.3 — Tối Ưu Tải Trang Bằng Code-Splitting (`React.lazy` + `manualChunks`) & Dọn Modal Thừa**
  - **Track:** Perf / Architecture | **Deps:** `T8.2`
  - **Files:** `vite.config.ts`, `src/App.tsx`, `src/ui/ChapterMapModal.tsx`, `src/ui/ForgeShopModal.tsx`, `src/ui/ChestUnboxModal.tsx`
  - **Việc cần làm:**
    - Chuyển `GeoVaultCanvas`, `AudioStudioScreen`, `MuseumGalleryView`, `WarehouseView`, `IslandSelectView` sang `React.lazy()` kèm fallback loading tối giản tông obsidian/đồng thau để Trang Chủ không phải tải Three.js/R3F ngay từ đầu.
    - Cấu hình `build.rolldownOptions.output.manualChunks` (hoặc `codeSplitting`) trong `vite.config.ts` tách riêng vendor Three.js/R3F, Motion và React.
    - Rà soát và dọn gọn các modal legacy không còn đường kích hoạt (`ChapterMapModal`, `ForgeShopModal`, `ChestUnboxModal`) nếu đã thay thế hoàn toàn bởi `IslandSelectView` & `WarehouseView`.
  - **Done when:** `npm run build` sạch, chunk khởi động Trang Chủ giảm dưới `300 KB` gzip (từ `625 KB`), không còn import Three.js ở bundle entry, `tsc` & `vitest` xanh 100%.

---

## Milestone M9 — Đồng Bộ Thẩm Mỹ Taste Skill Toàn Ứng Dụng & Khôi Phục Bàn Tư Liệu

- [x] **T9.1 — Tái Thiết Kế `IslandSelectView.tsx` Chuẩn Editorial & Reset Cuộn Khi Chuyển Tab**
  - **Track:** Track C | **Deps:** `T8.3`
  - **Files:** `src/ui/IslandSelectView.tsx`, `src/ui/MainHubScreen.tsx`
  - **Việc cần làm:**
    - Thay các ô sóng SVG tối trên 3 thẻ Chương bằng ảnh di chỉ thật (`/images/landing/chapter-dong-son.jpg`, `chapter-cham-pa.jpg`, `chapter-imperial.jpg`) kèm gradient hướng editorial đồng bộ với `MainHubScreen.tsx`.
    - Bỏ CTA trùng lặp (`Vào đảo hiện tại` trên header vs `Tiếp tục khai quật` trên thẻ Chương đang chọn), bổ sung chú giải tên 4 tầng địa chất cho thanh màu địa tầng, bỏ cắt chữ `...` trên mô tả và nén chiều cao để dải `Đảo Test` hiển thị gọn hơn trên `1280×720`.
    - Thêm lối tắt gọn *"Lấy gợi ý Radar Rương Hiếm"* dẫn thẳng sang tab Tư Liệu để sử dụng cơ chế `hintedChestId` trước khi xuống hầm.
    - Reset vị trí cuộn của vùng nội dung chính trong `MainHubScreen.tsx` về `scrollTop = 0` mỗi khi `hubSection` thay đổi.
  - **Done when:** Chuyển tab `Đảo khai quật` ↔ `Kho vật phẩm` luôn mở từ đầu trang không bị cắt tiêu đề; 3 thẻ Chương hiển thị ảnh thật đồng bộ với Sảnh Chính, 0 nút trùng, có chú giải 4 tầng rõ ràng.

- [x] **T9.2 — Tinh Gọn `WarehouseView.tsx` Chuẩn Taste Skill & Thống Nhất Tên/Phím Vật Tư**
  - **Track:** Track C | **Deps:** `T9.1`
  - **Files:** `src/ui/WarehouseView.tsx`, `src/data/equipment.ts`
  - **Việc cần làm:**
    - Xóa nhãn `Ngân sách: RF` lặp lại trong header Kho (đã hiện cố định trên thanh điều hướng chính).
    - Gỡ các khung box-in-box thừa ở trạng thái `Ba Lô Rương (0)` trống và banner `Gói Xuất Hành Nhanh`.
    - Nén gọn thanh trạng thái phía trên tab `Xưởng Rèn & Nâng Cấp` để nút CTA `Nâng cấp` nằm trọn phía trên nếp gấp `1280×720`.
    - Thống nhất tên gọi `Thuốc Nổ Thường` (sửa chỗ ghi `Thuốc Nổ Vi Mô` trong mô tả Gói Xuất Hành) và hiển thị rõ sự khác biệt phím/chọn loại giữa `Thuốc Nổ Thường` và `Bom Địa Chấn` (không lặp badge `[G]` gây nhầm lẫn).
  - **Done when:** Cả 3 tab trong Kho hiển thị gọn, sạch box-in-box, nút `Nâng cấp` thấy rõ ngay ở `1280×720`, không sai lệch tên hay nhãn phím.

- [x] **T9.3 — Khôi Phục Bàn Tư Liệu (18 Câu Đố Sử Học) Trong Bảo Tàng & Manh Mối Thật Cho 24 Cổ Vật**
  - **Track:** Track C | **Deps:** `T9.1`
  - **Files:** `src/ui/MuseumGalleryView.tsx`, `src/ui/LoreDeskModal.tsx`, `src/ui/ArtifactInspectHud.tsx`
  - **Việc cần làm:**
    - Tích hợp 2 tab phụ ngay trong `MuseumGalleryView.tsx`: **Bộ sưu tập (24)** và **Thư viện & Đố sử liệu (18)** (tái sử dụng trọn vẹn logic `loreQuizzes.ts` thưởng `+KP` và đánh dấu `hintedChestId` Rương Hiếm/Hoàng Gia trên Radar — giữ nguyên thanh nav chính 4 mục).
    - Nâng cấp lưới 24 ô cổ vật chưa tìm thấy có dấu ấn phân biệt theo Chương & độ hiếm (không còn 24 hộp xám giống hệt nhau) và thu gọn banner tiêu điểm khi chưa mở cổ vật nào.
    - Nâng cấp nút `Xem gợi ý` trên từng thẻ chưa mở để hiển thị **manh mối khảo cổ thật** từ dữ liệu `artifacts.ts` & `chapters.ts` (Chương Di chỉ, Tầng đất mục tiêu, Bậc Rương rơi tốt nhất, Cấp Cuốc đề xuất), đồng thời bỏ nhãn `[ESC / E]` thừa khi mở từ chế độ 2D.
  - **Done when:** Người chơi có thể giải 18 câu đố lịch sử để nhận `+KP` & nhận gợi ý Radar ngay trong Bảo Tàng; bấm `Xem gợi ý` trên bất kỳ cổ vật nào chưa mở đều thấy manh mối cụ thể đúng Chương/tầng.

- [x] **T9.4 — Hoàn Thiện `LandingPage`, `AudioStudioScreen`, `EmbeddedAuthCard` & Mobile Header**
  - **Track:** Track C | **Deps:** `T9.3`
  - **Files:** `src/ui/LandingPage.tsx`, `src/ui/AudioStudioScreen.tsx`, `src/ui/components/EmbeddedAuthCard.tsx`, `src/ui/MainHubScreen.tsx`
  - **Việc cần làm:**
    - `LandingPage.tsx`: Chỉnh cụm CTA Hero nằm gọn 1 hàng trên `1280×720` (không rớt dòng nút `Chơi thử (Khách)`), sửa ngưỡng `viewport` scroll-reveal để không còn khoảng trống trễ ở mốc `-18m`, điều chỉnh vị trí/padding thanh đo độ sâu bên phải để không đè lên bento card ở `-30m`, tránh xuất hiện trùng `<h1>` khi mở intro khách.
    - `AudioStudioScreen.tsx`: Giảm viền hộp lồng hộp quanh nhóm slider và nén bố cục dọc để cả 5 bản nhạc + nút `Lưu cấu hình` + `Xuất Loop 4-Bar (.wav)` + nút `Nghe thử` Foley nằm gọn trên màn `1280×720`.
    - `EmbeddedAuthCard.tsx`: Thêm nút ẩn/hiện mật khẩu (icon mắt) đồng nhất cho ô `Nhập lại mật khẩu`.
    - `MainHubScreen.tsx`: Hiển thị thêm dải số dư `RF · KP` gọn nhẹ trên mobile `390×844` (không gây tràn ngang `<= 390px`).
  - **Done when:** Kiểm tra trực tiếp trên trình duyệt tại `1280×720`, `1440×900` và `390×844` xác nhận mọi màn hình đều sạch lỗi bố cục, không chồng đè, không cắt CTA, 0 console error.

---

## Milestone M10 — Bảng Tổng Kết Chuyến Khai Quật (Expedition Summary)

- [x] **T10.1 — Theo Dõi Thống Kê Chuyến Khai Quật (`ExpeditionStats`) Trong Track A**
  - **Track:** Track A (State/Engine) | **Deps:** `T8.2`
  - **Files:** `src/types/game.ts`, `src/store/useGameStore.ts`, `src/engine/__tests__/gameStore.test.ts`
  - **Việc cần làm:**
    - Định nghĩa `ExpeditionSummary` (`chapterId`, `siteSeed`, `startedAt`, `durationSec`, `maxDepthM`, `voxelsCarved`, `rfEarned`, `chestsExtracted`: danh sách `{ tier, grade }`, `pickaxeDurabilityEndPct`).
    - Cập nhật bộ đếm tự động khi người chơi đào, nhặt Xu/Mảnh `RF`, thu Rương và xuống sâu trên Đảo thường (không ghi đè khi ở `isTestIsland === true`); tạo snapshot `lastExpeditionSummary` khi rút về Sảnh Chính (`returnToHub`) và action `dismissExpeditionSummary`.
    - Viết unit test Vitest xác minh tích lũy số liệu chính xác, tự reset khi vào Đảo mới và không bật trên Đảo Test.
  - **Done when:** `vitest run` pass 100% cho toàn bộ test thống kê chuyến khai quật, 0 import Three.js/DOM trong Track A.

- [x] **T10.2 — Giao Diện Bảng Tổng Kết Chuyến Khai Quật (`ExpeditionSummaryModal.tsx`)**
  - **Track:** Track C | **Deps:** `T10.1`, `T9.4`
  - **Files:** `src/ui/components/ExpeditionSummaryModal.tsx`, `src/ui/MainHubScreen.tsx`, `src/App.tsx`
  - **Việc cần làm:**
    - Dựng modal tổng kết phong cách Editorial Museum (Obsidian & Đồng Thau, chia hairline sạch không box-in-box): hiển thị tên Chương, độ sâu tối đa (`m`), thời gian chuyến đi, số hốc đã đào, tổng `RF` thu được, tóm tắt số Rương Hạng `S / A / B` vừa mang về.
    - Nút hành động thông minh: nếu có Rương trong Ba lô → CTA chính **"Mở Rương tại Kho"** (chuyển thẳng sang `hubSection = 'warehouse'`), CTA phụ **"Ở lại Sảnh Chính"**; nếu Cuốc `< 35%` độ bền → hiển thị nhắc nhẹ đi sửa Cuốc.
  - **Done when:** Hoàn thành 1 chuyến đào thực tế trên Đảo → rút về Sảnh Chính thấy ngay Bảng Tổng Kết chính xác số liệu → bấm đi thẳng Kho Vật Phẩm mượt mà, 0 lỗi console.

---

## Milestone M11 — Hoàn Thiện Toàn Bộ Tài Sản 3D Hero Bằng BlenderMCP (`.glb` < 150 KB)

- [x] **T11.1 — Tối Ưu Dung Lượng Các File `.glb` Hiện Có Dưới Ngưỡng `150 KB`**
  - **Track:** 3D Pipeline (BlenderMCP) | **Deps:** `T8.3`
  - **Files:** `public/models/artifacts/dong_son_bronze_drum.glb`, `public/models/museum/rotunda_dome.glb`, `scripts/blender/`
  - **Việc cần làm:**
    - Giảm số đa giác thừa / nén texture nhúng của `dong_son_bronze_drum.glb` (`205 KB` → `< 150 KB`) và `rotunda_dome.glb` (`347 KB` → `< 150 KB`) bằng BlenderMCP theo chuẩn `blender-mcp-craft` (`< 2,500 tris` cho cổ vật, giữ nguyên chất lượng chi tiết mặt trống 14 cánh và mái vòm 16 sườn).
  - **Done when:** Cả 2 file đạt `< 150 KB`, tải HTTP `200`, hiển thị sắc nét trong Bảo Tàng 3D và xem 360° không giảm chất lượng thị giác.

- [x] **T11.2 — Sản Xuất Đủ 16/24 Cổ Vật Lịch Sử Còn Lại Bằng BlenderMCP (`24/24 .glb`)**
  - **Track:** 3D Pipeline (BlenderMCP) | **Deps:** `T11.1`
  - **Files:** `public/models/artifacts/*.glb`, `public/models/manifest.json`, `src/scene/ArtifactModels.tsx`
  - **Việc cần làm:**
    - Dựng và xuất `.glb` tối ưu (`< 2,500 tris`, `< 150 KB/file`) cho 16 cổ vật còn lại:
      - **Đông Sơn (5 món):** Lưỡi Cày Đồng Cổ Loa, Rìu Chiến Hài, Khuyên Tai Hai Đầu Thú, Mũi Tên Đồng Ba Cạnh, Gương Đồng Hoa Văn.
      - **Chăm Pa (5 món):** Chim Thần Garuda, Bộ Linga–Yoni, Mặt Nạ Kosa Vàng, Bình Gốm Gò Sành, Tiền Vàng Thương Cảng.
      - **Hoàng Thành (6 món):** Tranh Cuộn Hoàng Triều, Lá Đề Rồng Đất Nung, Kiếm Nghi Lễ Triều Đình, Ngọc Bội Phượng Hoàng, Đĩa Men Ngọc Lý–Trần, Tiền Đồng Cổ Đại.
    - Đăng ký đầy đủ 24/24 key trong `public/models/manifest.json` (giữ nguyên Procedural Fallback theo quy tắc Hybrid 3D Policy).
  - **Done when:** Toàn bộ 24/24 cổ vật đều có `.glb` `< 150 KB` tải sạch trong cả `MuseumGalleryView` 360° lẫn `MuseumScene` 3D FPS, 0 lỗi 404.

- [x] **T11.3 — Sản Xuất 3 Bậc Rương Cổ Vật & 5 Công Cụ Cầm Tay Bằng BlenderMCP**
  - **Track:** 3D Pipeline + Track B | **Deps:** `T11.2`
  - **Files:** `public/models/chests/*.glb`, `public/models/tools/*.glb`, `public/models/manifest.json`, `src/scene/PlacedEntities.tsx`, `src/scene/HeldToolModels.tsx`
  - **Việc cần làm:**
    - Dựng và xuất 3 mẫu Rương (`common.glb`, `rare.glb`, `royal.glb`) mang họa tiết Việt cổ rõ khác biệt theo bậc, đấu nối qua `<GlbWithFallback />` trong `PlacedEntities.tsx` và trình mở Rương 360°.
    - Dựng và xuất 5 công cụ cầm tay FPS (`pickaxe.glb`, `trowel_brush.glb`, `radar.glb`, `flashlight.glb`, `bomb.glb`), giữ hệ thống đổi chất liệu/phát sáng theo cấp nâng cấp Lv.1–Lv.5 và hoạt ảnh vung/quét/chiếu sáng mượt trong `HeldToolModels.tsx`.
  - **Done when:** Xuống hầm thấy Rương và Công cụ cầm tay 3D sắc nét chuẩn Blender, vẫn giữ 60 FPS WebGL2 (1 `SpotLight`, 0 `PointLight`) và fallback procedural vẫn hoạt động khi thiếu file.

- [x] **T11.4 — Nghiệm Thu Tổng Thể Toàn Bộ Pipeline 3D & Hiệu Năng WebGL2**
  - **Track:** QA / Perf | **Deps:** `T11.3`
  - **Files:** `TASK.md`, `HANDOFF.md`, `LESSONS.md`
  - **Việc cần làm:**
    - Kiểm tra dung lượng toàn bộ `public/models/**/*.glb` (`< 150 KB/file`), đo bộ nhớ `window.__GEOVAULT_MEM__` qua 10 lần chuyển Đảo / vào Bảo Tàng 3D (0 memory leak, 0 lỗi console, 60 FPS).
    - Chạy `npx tsc --noEmit`, `npx vitest run`, `npm run build` và cập nhật `HANDOFF.md`.
  - **Done when:** Toàn bộ checklist M8–M11 đạt 100%, không còn lỗi runtime hay tồn đọng kỹ thuật.

---

## Milestone M11.5 — Tái Thiết Kế Nhạc Nền Acoustic Thu Âm Thật (FluidSynth + MuseScore General)

- [x] **T11.5 — Tạo Skill `midi-soundfont-bgm` & Render Lại 14 File Âm Thanh Sạch Clip / Hết Ù Rè**
  - **Track:** Audio + Skills | **Deps:** `T11.4`
  - **Files:** `.agents/skills/midi-soundfont-bgm/SKILL.md`, `scripts/audio/master_game_audio.py`, `public/audio/*.mp3`, `public/audio/manifest.json`, `src/data/audioCatalog.ts`, `src/audio/musicEngine.ts`, `src/ui/AudioStudioScreen.tsx`, `.gitignore`
  - **Done when:** 5 bản nhạc nền Piano/Guitar Nylon/Đàn Hạc/Sáo Gỗ + `amb_cave_deep.mp3` giọt nước trong vắt + 8 SFX sạch `0` clip, `0.00%` sub-bass ù `20–60 Hz`, thẩm âm & `tsc`/`vitest`/`build` pass 100%.

---

## Milestone M12 — Nâng Cấp Đồ Họa 3D Chuyên Sâu, Bóng Nắng Mềm, Shader & Bảng Cài Đặt Đồ Họa Hoàn Chỉnh

> **Skills tham chiếu bắt buộc:** `.agents/skills/threejs-lighting`, `.agents/skills/threejs-postprocessing`, `.agents/skills/threejs-shaders`, `.agents/skills/threejs-materials`, `.agents/skills/threejs-react-three-fiber` (nạp từ `CloudAI-X/threejs-skills`).  
> **Hard Guardrails (`AGENTS.md`):** Giữ tuyệt đối `0 <pointLight>` trong `src/scene/*.tsx`, đúng `1 <spotLight>` (Đèn Pin `castShadow={false}`), bóng đổ mặt trời chỉ dùng tối đa `1 <directionalLight>` ngoài trời (`PCFSoftShadowMap`), mọi `ShaderMaterial` / `BufferGeometry` / `Texture` đều `.dispose()` sạch.

- [x] **T12.1 — Mở Rộng `settingsStore.ts` (4 Preset + Tùy Chỉnh) & Thiết Kế Lại Tab Đồ Họa (`PauseSettingsModal.tsx`)**
  - **Track:** Track A + Track C | **Deps:** `T11.5`
  - **Files:** `src/store/settingsStore.ts`, `src/engine/__tests__/settingsStore.test.ts`, `src/ui/components/PauseSettingsModal.tsx`
  - **Việc cần làm:**
    - Mở rộng `GraphicsQuality` thành `'low' | 'medium' | 'high' | 'ultra' | 'custom'` với bảng thông số preset chuẩn hóa:
      - `renderScale`: `0.75`–`2.0` (DPR dựng hình)
      - `shadowQuality`: `'off' | 'medium' | 'high'` (Tắt / `1024px` / `2048px` cho bóng nắng mềm)
      - `viewDistance`: `'near' | 'medium' | 'far'` (điều khiển trực tiếp tầm nhìn & fog)
      - `exposure`: `0.75`–`1.45` (độ sáng / phơi sáng hang tối)
      - `particleDensity`: `'low' | 'medium' | 'high'` (mật độ hạt đào, bụi nắng, cây cỏ)
      - `antialiasing`: `'off' | 'msaa2' | 'msaa4'` (khử răng cưa hậu kỳ đổi trực tiếp không cần reload Canvas!)
      - `colorGrading`: `'heritage' | 'vivid' | 'cinematic'` (bộ màu Di Sản · Thực Địa Sắc Nét · Điện Ảnh)
      - `vignetteEnabled`: `boolean`, `cameraShakeEnabled`: `boolean` (chống say FPS), `showGpuTelemetry`: `boolean` (FPS + Draw Calls + Triangles)
    - Tự động chuyển nhãn preset sang `'custom'` khi người chơi kéo tay bất kỳ mục con nào, và cập nhật đầy đủ các mục con khi bấm chọn 1 trong 4 preset (`Thấp · Trung bình · Cao · Cực đại`).
    - Thiết kế lại tab **Đồ họa** trong `PauseSettingsModal.tsx` gọn gàng theo chuẩn Editorial Taste Skill (chia nhóm hairline rõ ràng: *Chất lượng tổng thể*, *Ánh sáng & Hiển thị*, *Hậu kỳ & Thoải mái*, *Giám sát GPU*, không box-in-box rối mắt).
    - Viết unit test Track A trong `settingsStore.test.ts` kiểm chứng sanitize/clamp, chuyển đổi 4 preset → `custom` và tương thích ngược dữ liệu `geovault_settings_v1` cũ.
  - **Done when:** `npx tsc --noEmit` & `vitest` pass 100%, chỉnh bất kỳ thanh trượt/nút nào đều lưu bền vững và tự chuyển `custom` chính xác.

- [x] **T12.2 — Đấu Nối Trực Tiếp 100% Cài Đặt Đồ Họa Vào `GeoVaultCanvas.tsx`, Bóng Nắng Mềm & Hậu Kỳ Điện Ảnh**
  - **Track:** Track B | **Deps:** `T12.1`
  - **Files:** `src/scene/GeoVaultCanvas.tsx`, `src/scene/CampScene.tsx`, `src/scene/FirstPersonRig.tsx`
  - **Việc cần làm:**
    - Bật `<Canvas shadows="percentage">` / `THREE.PCFSoftShadowMap` khi `shadowQuality !== 'off'`, cấu hình bóng đổ cho **1 `<directionalLight>` mặt trời duy nhất** ngoài đảo với shadow camera frustum ôm gọn hòn đảo (`±38m`, `shadow-mapSize` `1024` hoặc `2048`, `shadow-bias={-0.0004}`, `shadow-normalBias={0.03}`), giữ Đèn Pin `SpotLight` `castShadow={false}` và `0 <pointLight>`.
    - Đồng bộ live `gl.toneMappingExposure` theo `exposure` (chỉnh sáng tối trong hang tức thì, không cần tải lại màn hình!), live `dpr` theo `renderScale`, live `fog` theo `viewDistance`.
    - Nâng cấp chuỗi `<EffectComposer>` trong `GeoVaultCanvas.tsx`: hỗ trợ live `multisampling` (`0 / 2 / 4`) theo `antialiasing`, `Bloom`, `Vignette` bật/tắt độc lập, và `BrightnessContrast` + `HueSaturation` / `ToneMapping` cho 3 bộ màu `heritage / vivid / cinematic` (áp dụng cả khi tắt Bloom nếu người chơi bật Color Grading/AA/Vignette!).
    - Nối `cameraShakeEnabled` vào `FirstPersonRig.tsx` (tắt toàn bộ screen shake & view bobbing khi người chơi tắt để chống say FPS).
    - Nâng cấp `FpsCounterOverlay` khi bật `showGpuTelemetry`: hiển thị gọn `FPS · Draw Calls · Tris · DPR` đọc từ `gl.info.render` (cập nhật mỗi `400ms`, zero GC).
  - **Done when:** Đổi trực tiếp `shadowQuality`, `exposure`, `renderScale`, `viewDistance`, `colorGrading`, `antialiasing`, `vignetteEnabled`, `cameraShakeEnabled`, `showGpuTelemetry` ngay trong menu Pause thấy thay đổi lập tức trên cảnh 3D ở 60 FPS.

- [x] **T12.3 — Dựng Mặt Nước Biển & Gợn Sóng Quanh Chân Đảo (`IslandWater.tsx` — Custom GLSL Shader)**
  - **Track:** Track B (GLSL Shader) | **Deps:** `T12.2`
  - **Files:** `src/scene/IslandWater.tsx` (mới), `src/scene/GeoVaultCanvas.tsx`, `src/scene/SkyDome.tsx`
  - **Việc cần làm:**
    - Dựng mặt nước bao quanh chân đảo khai quật bằng `ShaderMaterial` GLSL tùy biến (theo `threejs-shaders` skill): 2 lớp sóng Gerstner/sine hữu cơ, hiệu ứng phản chiếu góc nghiêng Fresnel theo màu nắng & bầu trời của từng Chương (*Đông Sơn*, *Chăm Pa*, *Hoàng Thành*), viền bọt trắng mịn nơi nước tiếp giáp chân núi đá, và phản chiếu lấp lánh nhẹ hướng mặt trời (`0 <pointLight>`, `.dispose()` sạch geometry/material khi unmount).
    - Tự động đơn giản hóa shader sóng khi `graphicsQuality === 'low'` để giữ 60 FPS trên máy yếu.
    - Nâng cấp `SkyDome.tsx` đồng bộ màu chân trời với mặt nước & sương mù `viewDistance` cho cảm giác chiều sâu không gian liền mạch.
  - **Done when:** Đứng trên sườn đảo nhìn ra xung quanh thấy mặt nước gợn sóng lấp lánh phản chiếu ánh nắng đúng tông màu từng Chương, viền bờ mượt không nhấp nháy z-fighting, 0 memory leak khi đổi Chương.

- [x] **T12.4 — Nâng Cấp Vật Liệu 4 Tầng Đất Đá Sắc Nét, Bóng Đổ Địa Hình & Vết Nứt Đào Bám Mặt Đá**
  - **Track:** Track B (Materials / Shaders) | **Deps:** `T12.2`
  - **Files:** `src/scene/VoxelWorldRenderer.tsx`, `src/scene/textures.ts`, `src/scene/DigCrackOverlay.tsx`, `src/scene/IslandFoliage.tsx`
  - **Việc cần làm:**
    - Nâng cấp shader triplanar trong `VoxelWorldRenderer.tsx` & `textures.ts`: bổ sung chi tiết **micro-normal / bump sắc nét hơn** cho 4 tầng (*Cát bồi*, *Đất nện gạch cổ*, *Đá vôi nứt tảng*, *Đá Phong Ấn tinh thể*) để khi rọi Đèn Pin trong hang tối thấy rõ gờ đá, độ nhám tương phản và ánh lấp lánh khoáng thạch ở tầng 4; bật `castShadow` & `receiveShadow` có điều kiện theo `shadowQuality !== 'off'`.
    - Nối `particleDensity` vào `IslandFoliage.tsx` (cỏ/cây/đá cuội co giãn mượt `40% / 75% / 100%` + bật `castShadow` cho thân/tán cây khi `shadowQuality !== 'off'`).
    - Thiết kế lại `DigCrackOverlay.tsx`: thay các đường nét vàng phẳng cũ bằng **mạng vết nứt tối tự nhiên có viền đá sứt sáng** (`CanvasTexture` 4 giai đoạn nứt từ `25% → 95%`), bám sát theo pháp tuyến vách đá Smooth Voxel + hơi lõm nhẹ vào trong để nhìn chân thực như đang bổ nứt khối đá thật!
  - **Done when:** Rọi Đèn Pin thấy rõ độ nổi khối 4 tầng đất đá; bổ cuốc thấy vết nứt đá tối tự nhiên lan rộng theo từng nhát bổ thay vì nét vàng phẳng; cây cối và sườn núi ngoài trời có bóng nắng mềm sắc nét.

- [x] **T12.5 — Hạt Môi Trường Sống Động (`AmbientMotes.tsx`) & Điều Tiết `DigParticles.tsx` Theo Mật Độ Hạt**
  - **Track:** Track B | **Deps:** `T12.2`
  - **Files:** `src/scene/AmbientMotes.tsx` (mới), `src/scene/DigParticles.tsx`, `src/scene/GeoVaultCanvas.tsx`
  - **Việc cần làm:**
    - Tạo `AmbientMotes.tsx` dùng 1 `InstancedMesh` duy nhất (`0 <pointLight>`, zero allocation trong `useFrame`, `.dispose()` sạch): ngoài mặt đất tạo hạt phấn hoa/bụi nắng bay chậm lấp lánh dưới trời; khi đi sâu xuống hầm chuyển mượt sang hạt bụi khoáng lơ lửng dịu nhẹ tạo chiều sâu không gian khi rọi Đèn Pin.
    - Điều tiết số lượng hạt trong cả `AmbientMotes.tsx` và `DigParticles.tsx` theo `particleDensity` (`low: 35%`, `medium: 70%`, `high: 100%`).
  - **Done when:** Đứng ngoài đảo thấy bụi nắng nhẹ, xuống hầm thấy bụi khoáng trong luồng Đèn Pin; hạ `particleDensity` về `Thấp` giảm ngay số hạt & draw cost mà vẫn mượt 60 FPS.

- [x] **T12.6 — Kiểm Chứng Tổng Thể Milestone M12 (Automated Gate + Trình Duyệt Thực Tế & GPU Telemetry)**
  - **Track:** QA / Perf | **Deps:** `T12.1`, `T12.2`, `T12.3`, `T12.4`, `T12.5`
  - **Files:** `TASK.md`, `HANDOFF.md`, `LESSONS.md`
  - **Việc cần làm:**
    - Chạy `npx tsc --noEmit`, `npx vitest run`, `npm run build` — xác nhận 0 lỗi TS, 100% unit tests pass, bundle gọn.
    - Kiểm tra `AGENTS.md` guardrails: `0 <pointLight>`, đúng `1 <spotLight>` (`castShadow={false}`), `0` bare `useGameStore()`, Track A thuần TS.
    - Kiểm tra trực tiếp trên Chrome (`1280×720`): mở tab **Đồ họa** test chuyển 4 preset (`Thấp → Trung bình → Cao → Cực đại → Tùy chỉnh`), bật `GPU Telemetry`, kiểm chứng mặt nước GLSL quanh đảo, bóng nắng mềm, vết nứt đào mới, bụi ánh sáng, đổi 3 bộ Color Grading và đổi Chương 5 lần liên tiếp (`0` memory leak, `0` console error, giữ vững 60 FPS).
    - Đánh dấu `[x]` toàn bộ `T12.1`–`T12.6` trong `TASK.md` và cập nhật `HANDOFF.md`.
  - **Done when:** Toàn bộ M12 đạt 100% cả tự động lẫn kiểm chứng hình ảnh trực tiếp trên trình duyệt.

---

## Milestone M13 — Radar Tự Dò "Nóng – Lạnh" Thuần Túy & Tái Thiết Kế Địa Chất Hòn Đảo (Vỏ Đá Cấp 4 + Mạch Hầm Đất 1→2→3)

> **Skills tham chiếu:** `.agents/skills/procedural-gen/SKILL.md` & `.agents/skills/level-design/SKILL.md` (nạp từ `gamedev-skills/awesome-gamedev-agent-skills`).

- [x] **T13.1 — Chuyển Radar Sang Chế Độ Tự Dò "Nóng – Lạnh" Thuần Túy (Bỏ X-Ray 3D, Chấm Tọa Độ & Gợi Ý Bàn Tư Liệu)**
  - **Track:** Track A + Track B + Track C | **Deps:** `T12.6`
  - **Files:** `src/data/equipment.ts`, `src/engine/radarEngine.ts`, `src/scene/RadarPulseOverlay.tsx`, `src/ui/ExplorerHud.tsx`, `src/ui/MountainWireframeMap.tsx`, `src/ui/IslandSelectView.tsx`, `src/ui/LoreDeskModal.tsx`, `src/ui/MuseumGalleryView.tsx`, `src/store/useGameStore.ts`
  - **Việc cần làm:**
    - Xóa toàn bộ viên kim cương X-ray 3D xuyên tường khỏi `RadarPulseOverlay.tsx` (chỉ giữ vòng sóng sonar 3D lan tỏa quanh chân người chơi đúng bán kính quét).
    - Trong `radarEngine.ts` & `equipment.ts`: bỏ `showsDirection` / `showsXrayOutline` / `worldPosition` / mũi tên hướng / chấm tọa độ; Radar tăng dần độ nhạy theo cấp (`Lv.1`: bán kính `6m` + nhịp `pip` & vạch cường độ; `Lv.2`: `10m` + báo số lượng tín hiệu; `Lv.3`: `15m` + hiện khoảng cách gần đúng `m`; `Lv.4`: `22m` + màu LED theo bậc Rương; `Lv.5`: `30m` + dải cảm biến mật độ siêu nhạy).
    - Đổi `RadarCompassWidget` & `RadarScopeWidget` trong `ExplorerHud.tsx` thành **Máy đo xung Nóng–Lạnh** (không chấm tọa độ 360°, không mũi tên la bàn, không dòng "↑ Trên / ↓ Dưới / Ngang").
    - Bỏ cơ chế gắn `hintedChestId` từ Bàn Tư Liệu (câu đố lịch sử vẫn thưởng `+KP` nguyên vẹn, bỏ nút "Lấy gợi ý Radar Rương Hiếm" ở `IslandSelectView`, bỏ ghim Rương gợi ý khỏi `MountainWireframeMap`).
  - **Done when:** Bật Radar `[Q]` chỉ còn vòng sóng tỏa quanh chân + máy đo cường độ Nóng–Lạnh + nhịp `pip` tăng tốc; tuyệt đối không còn kim cương X-ray 3D hay chấm tọa độ nào lộ vị trí kho báu.

- [x] **T13.2 — Tái Thiết Kế Địa Chất Hòn Đảo (`siteGenerator.ts`): Vỏ Đá Cấp 4 + 3–4 Cửa Lộ Mạch Đất Cấp 1 → 2 → 3 + Hốc Bí Mật Đá Cấp 4**
  - **Track:** Track A (`siteGenerator.ts`) | **Deps:** `T13.1`
  - **Files:** `src/engine/siteGenerator.ts`
  - **Việc cần làm:**
    - Đổi toàn bộ **vỏ ngoài sườn núi & khối bao quanh các tầng hầm** thành **Đá Phong Ấn — Đá Cấp 4 (`sealed_monolith`)** (giữ sàn Đá Đen `bedrock` ở `y <= surfaceY - 3` và vành chân đồi ngoài bán kính núi).
    - Áp dụng `procedural-gen` & `level-design`: sinh **3–4 tuyến mạch hầm đất chính** bắt đầu từ các điểm lộ mạch **Đất Cấp 1 (`alluvial_sand`)** rõ rệt ở chân sườn núi + **nhánh rẽ giao nhau nhiều tầng độ cao**, cứng dần theo chiều sâu dọc đường hầm:
      - Đoạn cửa hầm (`t < 0.34`): **Đất Cấp 1 (`alluvial_sand`)**
      - Đoạn hầm giữa & ngã ba (`0.34 <= t < 0.68`): **Đất Cấp 2 (`rammed_earth`)**
      - Đoạn lõi sâu & buồng kho báu (`t >= 0.68`): **Đất/Đá Cấp 3 (`ancient_limestone`)**
      - Toàn bộ tường bao quanh các tầng hầm & sườn ngoài núi: **Đá Cấp 4 (`sealed_monolith`)**
    - Phân bổ Rương Cổ Vật: Rương Thường trong Đất Cấp 1–2, Rương Hiếm trong Đất Cấp 2–3, Rương Hoàng Gia ở buồng lõi Đất/Đá Cấp 3 kèm **1–2 hốc Rương Hoàng Gia bí mật bọc sau vách Đá Cấp 4** (thưởng riêng cho người chơi lên Cuốc Lv.4–5 / Bom Địa Chấn).
    - Tạo hình dáng núi & sơ đồ mạch hầm đặc trưng riêng cho **3 Chương** (*Đông Sơn*: vòm rộng đan chéo thoáng; *Chăm Pa*: bậc thềm sa thạch & nhánh xoắn ốc; *Hoàng Thành*: thành lũy cao nguyên & buồng ngầm sâu).
  - **Done when:** Đứng ngoài chân núi thấy vỏ Đá Cấp 4 bao bọc và 3–4 điểm lộ Đất Cấp 1 rõ rệt; đào theo mạch đất tiến vào sâu đi đúng trình tự `Đất 1 → Đất 2 → Đá 3` được bọc hoàn toàn trong vách `Đá Cấp 4`; seed sweep 10 seeds × 3 chapters đạt 100% deterministic, đủ 3 bậc Rương `>= 8m`.

- [x] **T13.3 — Cập Nhật Bộ Unit Test Địa Đạo & Radar Tự Dò (`siteGenerator.test.ts`, `fieldTools.test.ts`, `authAndRadar.test.ts`, `gameStore.test.ts`)**
  - **Track:** Track A Tests | **Deps:** `T13.1`, `T13.2`
  - **Files:** `src/engine/__tests__/siteGenerator.test.ts`, `src/engine/__tests__/fieldTools.test.ts`, `src/engine/__tests__/authAndRadar.test.ts`, `src/engine/__tests__/gameStore.test.ts`
  - **Việc cần làm:**
    - Cập nhật test Radar xác minh chế độ Nóng–Lạnh thuần túy (`relativeAngleRad === null`, `worldPosition === null`, không còn X-ray/gợi ý).
    - Bổ sung test địa chất hòn đảo mới: xác nhận vỏ sườn núi là `sealed_monolith` (Đá Cấp 4), cửa mạch đất là `alluvial_sand` (Đất Cấp 1), đường hầm tiến sâu đi qua `rammed_earth` (2) → `ancient_limestone` (3) bao bởi `sealed_monolith` (4), và khác biệt địa hình giữa 3 Chương.
  - **Done when:** `npx tsc --noEmit`, `npx vitest run` (100% pass) và `npm run build` sạch 0 lỗi.

- [x] **T13.4 — Kiểm Chứng Trực Tiếp Trên Trình Duyệt & Nghiệm Thu M13**
  - **Track:** QA | **Deps:** `T13.3`
  - **Files:** `TASK.md`, `HANDOFF.md`
  - **Việc cần làm:**
    - Kiểm tra trực tiếp tại `http://localhost:5173/` @ `1280×720`: vào Đảo Khai Quật bấm `[Q]` xác nhận **không còn kim cương X-ray 3D / chấm tọa độ**, chỉ hiện sóng quét & máy đo Nóng–Lạnh; kiểm tra sườn núi bên ngoài hiện **Đá Phong Ấn (Cấp 4)** và lối lộ mạch **Đất Bồi (Cấp 1)** rõ rệt.
    - Đánh dấu `[x]` `T13.1`–`T13.4` trong `TASK.md` và cập nhật `HANDOFF.md`.
  - **Done when:** 0 lỗi console, hình ảnh thực tế khớp đúng thiết kế M13.

---

## Milestone M14 — Biên Niên Sử Tương Tác & Hệ Thống Kể Chuyện Lịch Sử 24 Cổ Vật

> **Skills tham chiếu:** `.agents/skills/story-scene-craft/SKILL.md`, `.agents/skills/story-voice-style/SKILL.md` (từ `danjdewhurst/story-skills`) & `.agents/skills/vietnamese-heritage-storyteller/SKILL.md`.

- [x] **T14.1 — Cài Bộ Skill Kể Chuyện & Biên Soạn Dữ Liệu Sử Liệu 3 Thời Đại + 24 Truyện 3 Hồi (`historicalStories.ts`)**
  - **Track:** Track A (Data + State) | **Deps:** `T13.4`
  - **Files:** `.agents/skills/story-scene-craft/SKILL.md`, `.agents/skills/story-voice-style/SKILL.md`, `.agents/skills/vietnamese-heritage-storyteller/SKILL.md`, `src/types/game.ts`, `src/data/historicalStories.ts`, `src/store/useGameStore.ts`
  - **Việc cần làm:**
    - Định nghĩa kiểu dữ liệu `ChapterChronicleDef`, `ArtifactStoryDef`, `StoryAct`, `ArchaeologicalAnnotation` trong `src/types/game.ts`.
    - Biên soạn đầy đủ **3 Biên Niên Sử Thời Đại** (*Văn Lang – Đông Sơn*, *Kinh Thành Chăm Pa*, *Hoàng Thành Cố Đô* — mở đầu văn chương, mốc niên biểu, chủ đề cốt lõi) và **24 Câu Chuyện Lịch Sử 3 Hồi** (*Hồi I: Khởi nguồn*, *Hồi II: Nhân vật & Biến cố*, *Hồi III: Giấc ngủ địa tầng & Dấu ấn*) kèm địa danh khai quật, câu trích dẫn/lời khắc, 2–3 Chú giải khảo cổ và liên kết cổ vật cùng thời.
    - Thêm `readStoryIds: string[]` (lưu bền vững trong `geovault_save_v1`) và action `claimStoryReadReward(artifactId)` thưởng `+KP` một lần khi đọc trọn 3 hồi câu chuyện cổ vật đã sở hữu.
  - **Done when:** Đủ 100% 3 Chương + 24/24 Cổ vật có truyện 3 hồi, `relatedArtifactIds` hợp lệ, không import Three.js/DOM trong Track A.

- [x] **T14.2 — Hệ Thống Thuyết Minh Giọng Đọc & Tự Hạ Nhạc Nền (`storyNarrator.ts` + `musicEngine.ts`)**
  - **Track:** Audio | **Deps:** `T14.1`
  - **Files:** `src/audio/storyNarrator.ts`, `src/audio/musicEngine.ts`, `src/audio/soundSynth.ts`
  - **Việc cần làm:**
    - Tạo bộ kể chuyện `storyNarrator.ts` dùng Web Speech API (`vi-VN` ưu tiên giọng tự nhiên) hỗ trợ Phát / Tạm dừng / Dừng / Tốc độ (`0.9×`, `1.0×`, `1.15×`), tự động chuyển tiếp mượt từ Hồi I → Hồi II → Hồi III và báo trạng thái `speakingActIndex` về UI.
    - Bổ sung cơ chế ducking nhẹ trong `musicEngine.ts` (tự hạ nhạc nền xuống ~28% khi đang đọc thuyết minh, khôi phục êm khi dừng/đóng modal) và âm thanh lật hồi / chuông đồng nhẹ trong `soundSynth.ts`.
  - **Done when:** Bấm "Nghe thuyết minh" đọc mượt Tiếng Việt (hoặc báo gọn nếu trình duyệt không hỗ trợ), nhạc nền tự hạ êm và tự hồi phục khi đóng trình đọc, không rò rỉ SpeechSynthesis khi đổi trang.

- [x] **T14.3 — Dựng Trình Đọc Truyện Điện Ảnh 3 Hồi (`ArtifactStoryReader.tsx`) & Dòng Thời Gian Biên Niên Sử (`ChronicleTimelineView.tsx`)**
  - **Track:** Track C | **Deps:** `T14.1`, `T14.2`
  - **Files:** `src/ui/components/ArtifactStoryReader.tsx`, `src/ui/components/ChronicleTimelineView.tsx`
  - **Việc cần làm:**
    - `ArtifactStoryReader.tsx`: Trình diễn truyện 3 hồi chuẩn Editorial Museum (Obsidian & Đồng Thau), chuyển hồi mượt bằng thanh tiến độ I · II · III + phím mũi tên, nút đọc nhanh / hiện chữ êm, thanh điều khiển "Nghe thuyết minh" + tốc độ, hộp trích dẫn sử liệu (`epigraph`), mục **Chú giải khảo cổ**, thẻ **Cổ vật cùng dòng lịch sử** (bấm nhảy trực tiếp) và nút nhận thưởng `+KP` khi đọc xong Hồi III.
    - `ChronicleTimelineView.tsx`: Không gian **Biên Niên Sử Việt Nam** xuyên suốt 3 Thời Đại (Thế kỷ VII TCN → Thế kỷ XIX) với 3 Lời Mở Đầu Thời Đại giàu cảm xúc, trục thời gian sắp theo niên đại thật (`yearSort`) nối 24 cổ vật (hiện câu chuyện đã mở khóa & bóng mờ bí ẩn có gợi ý địa tầng cho cổ vật chưa đào được), đồng hồ tiến độ đọc sử (`X/24 câu chuyện đã đọc`).
  - **Done when:** Giao diện sắc nét chuẩn Editorial Museum trên `1280×720` và mobile, không box-in-box rối mắt, trải nghiệm đọc cuốn hút mượt mà.

- [x] **T14.4 — Tích Hợp Liền Mạch Tại Cả 3 Điểm Chạm (Kho Mở Rương · Hồ Sơ 360° 2D/3D · Bảo Tàng)**
  - **Track:** Track C | **Deps:** `T14.3`
  - **Files:** `src/ui/WarehouseView.tsx`, `src/ui/ChestUnboxModal.tsx`, `src/ui/ArtifactInspectHud.tsx`, `src/ui/MuseumGalleryView.tsx`
  - **Việc cần làm:**
    - **Điểm chạm 1 — Mở Rương tại Kho (`WarehouseView.tsx` & `ChestUnboxModal.tsx`):** Hiển thị khối **"Mảnh ký ức vừa thức giấc"** (teaser văn chương + trích dẫn sử liệu + địa danh) kèm nút **"Đọc Câu Chuyện Lịch Sử"** mở thẳng Trình Đọc Truyện 3 Hồi ngay tại chỗ.
    - **Điểm chạm 2 — Hồ sơ 360° Bảo Tàng 2D & 3D (`ArtifactInspectHud.tsx`):** Nâng cấp cột phải cạnh mô hình 3D xoay 360° thành 2 chế độ gọn đẹp: **Câu Chuyện 3 Hồi** (tích hợp `ArtifactStoryReader`, tự chuyển góc nhìn/nhấn nhẹ theo hồi) & **Hồ Sơ Khảo Cổ** (thông số, chú giải & liên kết nhảy giữa các cổ vật cùng thời).
    - **Điểm chạm 3 — Bảo Tàng Của Tôi (`MuseumGalleryView.tsx`):** Bổ sung tab **Biên Niên Sử (3 Thời Đại · 24 Câu Chuyện)** ngang hàng với *Bộ sưu tập* và *Thư viện & Đố sử liệu*, cùng huy hiệu tiến độ đọc truyện trên từng thẻ cổ vật.
  - **Done when:** Người chơi có thể đọc & nghe kể chuyện mượt mà ở cả Kho Vật Phẩm, Bảo Tàng 2D/3D và tab Biên Niên Sử.

- [x] **T14.5 — Viết Unit Test Track A, Build Production & Kiểm Chứng Trực Tiếp Trên Trình Duyệt**
  - **Track:** QA | **Deps:** `T14.4`
  - **Files:** `src/engine/__tests__/historicalStories.test.ts`, `TASK.md`, `HANDOFF.md`
  - **Việc cần làm:**
    - Viết bộ test `historicalStories.test.ts` xác minh toàn vẹn 3 Chương + 24/24 cổ vật đều có đủ 3 hồi, chú giải, liên kết hợp lệ, thứ tự thời gian đúng, và luồng `claimStoryReadReward` (+KP 1 lần, lưu `localStorage`, chặn cổ vật chưa sở hữu).
    - Chạy `npx tsc --noEmit`, `npx vitest run`, `npm run build` — 0 lỗi.
    - Kiểm chứng trực tiếp trên Chrome `1280×720`: mở Bảo Tàng → tab **Biên Niên Sử** → mở Trình Đọc Truyện 3 Hồi của 1 cổ vật → đọc qua Hồi I → II → III & kiểm tra nút Thuyết minh + Hồ sơ 360° + Mở Rương tại Kho (`0` lỗi console, `0` lỗi mạng).
    - Đánh dấu `[x]` `T14.1`–`T14.5` trong `TASK.md` và cập nhật `HANDOFF.md`.
  - **Done when:** Toàn bộ kiểm thử tự động & trực quan trình duyệt đạt 100%.

---

## Milestone M15 — Redesign Toàn Hệ Thống: Bộ Font Tiếng Việt Sắc Nét (`Lora` + `Be Vietnam Pro`) & Bố Cục Bento Di Sản

> **Skills tham chiếu:** `.agents/skills/anthropic-frontend-design/SKILL.md` (từ `anthropics/skills`), `.agents/skills/better-typography/SKILL.md`, `.agents/skills/better-layout/SKILL.md`, `.agents/skills/better-ui/SKILL.md` (từ `jakubkrehel/skills`).

- [x] **T15.1 — Cài Bộ Skill Redesign UI/UX Từ GitHub & Nâng Cấp Hệ Thống Font Tiếng Việt Toàn Cục (`index.html`, `src/index.css`)**
  - **Track:** Track C + Skills | **Deps:** `T14.5`
  - **Files:** `.agents/skills/anthropic-frontend-design/SKILL.md`, `.agents/skills/better-typography/SKILL.md`, `.agents/skills/better-layout/SKILL.md`, `.agents/skills/better-ui/SKILL.md`, `index.html`, `src/index.css`, `src/ui/components/ArtifactStoryReader.tsx`, `src/ui/components/ChronicleTimelineView.tsx`, `src/ui/WarehouseView.tsx`
  - **Việc cần làm:**
    - Thay `Cormorant Garamond` (bị lệch dấu & mảnh ở tiếng Việt) bằng **`Lora`** (weights `500, 600, 700` + `italic 500, 600` — thiết kế chuẩn dấu tiếng Việt sắc nét) kết hợp **`Be Vietnam Pro`** (`400, 500, 600, 700`) và **`JetBrains Mono`** cho tọa độ/chỉ số.
    - Chuẩn hóa `.font-heritage`, `text-wrap: balance` cho tiêu đề, `text-wrap: pretty` cho văn xuôi, unitless line-height, `scroll-padding-block-start` cho vùng cuộn dưới navbar, `overscroll-behavior: contain` cho modal và loại bỏ mọi inline `Cormorant Garamond` cũ.
  - **Done when:** 100% tiêu đề & đoạn đọc tiếng Việt trên toàn web hiển thị chuẩn dấu sắc nét, không còn bất kỳ chỗ nào dùng `Cormorant Garamond`.

- [x] **T15.2 — Tái Thiết Kế Sảnh Chính Bố Cục Bento Di Sản Bất Đối Xứng (`MainHubScreen.tsx`)**
  - **Track:** Track C | **Deps:** `T15.1`
  - **Files:** `src/ui/MainHubScreen.tsx`
  - **Việc cần làm:**
    - Thay thế bố cục Hero lệch + 3 thẻ đều nhau để trống đáy bằng **Bố cục Bento Di Sản 12 cột** lấp đầy cân đối trên `1280×720` và xếp gọn trên `390×844`:
      - **Cột trái (`lg:col-span-8`):** Sân khấu Di chỉ đang chọn với ảnh di sản sáng rõ có chiều sâu, thanh chuyển nhanh 3 Chương ngay tại chỗ, dòng chào gọn không rớt từ lẻ, CTA chính *Vào đảo khai quật* + lối tắt *Bảo Tàng 3D*, dải trạng thái Cuốc / Bộ sưu tập / Hành trang gọn mắt.
      - **Cột phải (`lg:col-span-4`):** Thẻ **Mảnh Sử Liệu & Cổ Vật Tiêu Điểm** hiện trực tiếp tiêu đề biên niên, địa danh, lời dẫn, câu trích dẫn sử liệu và nút **Đọc & Nghe Truyện 3 Hồi** mở ngay `StoryReaderModal` (kèm lối tắt sang Biên Niên Sử).
      - **Dải dưới 3 khu vực (`Đảo khai quật · Kho vật phẩm · Bảo tàng`)**: nâng cấp bố cục gọn chặt với tín hiệu ngữ cảnh thực (cảnh báo sửa Cuốc khi `< 50%`, số rương chờ mở, tiến độ truyện sử đã đọc).
  - **Done when:** Trên `1280×720` toàn bộ Sảnh Chính cân đối vừa khít màn hình, không còn khoảng đen trống đáy hay chữ rớt dòng lẻ.

- [x] **T15.3 — Đồng Bộ Tỷ Lệ Typography, Khoảng Cách & Bố Cục Cho Landing, Đảo, Kho & Bảo Tàng**
  - **Track:** Track C | **Deps:** `T15.1`
  - **Files:** `src/ui/LandingPage.tsx`, `src/ui/IslandSelectView.tsx`, `src/ui/WarehouseView.tsx`, `src/ui/MuseumGalleryView.tsx`, `src/ui/ArtifactInspectHud.tsx`
  - **Việc cần làm:**
    - Đồng bộ chuẩn `better-typography`, `better-layout` và `better-ui`: `text-balance` tiêu đề, `text-pretty` mô tả, `overscroll-contain` cho modal, thống nhất mật độ khoảng cách & độ sáng tương phản trên `LandingPage`, `IslandSelectView`, `WarehouseView`, `MuseumGalleryView`, `ArtifactInspectHud`.
  - **Done when:** Mọi màn hình trong toàn ứng dụng giữ một ngôn ngữ thiết kế Editorial Bảo Tàng đồng nhất, thoáng mắt và sắc nét.

- [x] **T15.4 — Kiểm Thử Tự Động & Xác Minh Hình Ảnh Trực Tiếp Trên Desktop (`1280×720`) & Mobile (`390×844`)**
  - **Track:** QA | **Deps:** `T15.2`, `T15.3`
  - **Files:** `TASK.md`, `HANDOFF.md`
  - **Việc cần làm:**
    - Chạy `npx tsc --noEmit`, `npx vitest run`, `npm run build` — 0 lỗi.
    - Kiểm chứng trực tiếp trên Chrome cả `1280×720` (Sảnh Chính Bento mới, Kho Vật Phẩm, Bảo Tàng & Biên Niên Sử) và `390×844` mobile (`0` tràn ngang, `0` lỗi console, dấu tiếng Việt `Lora` sắc nét).
    - Đánh dấu `[x]` `T15.1`–`T15.4` trong `TASK.md` và cập nhật `HANDOFF.md`.
  - **Done when:** Toàn bộ kiểm thử tự động & ảnh chụp thực tế Desktop + Mobile đạt 100%.

---

## Milestone M16 — Hệ Thống Nút Tác Vụ Nhanh & Đồ Họa Motion Tương Tác Chuyên Sâu (`/frontend-design`)

> **Skills tham chiếu:** `.agents/skills/anthropic-frontend-design/SKILL.md`, `.agents/skills/better-motion/SKILL.md`, `.agents/skills/better-ui/SKILL.md`, `.agents/skills/better-layout/SKILL.md`.

- [x] **T16.1 — Nạp Skill `better-motion`, Tiện Ích Chuyển Động & Đồ Họa Phản Hồi Cảm Giác Tay (`index.css`, `MotionPrimitives.tsx`)**
  - **Track:** Track C | **Deps:** `T15.4`
  - **Files:** `.agents/skills/better-motion/SKILL.md`, `src/index.css`, `src/ui/components/HubMotionGraphics.tsx`
  - **Việc cần làm:**
    - Dựng bộ đồ họa motion chuyên biệt cho GeoVault: thanh sóng âm equalizer động khi nghe thuyết minh, huy hiệu SVG tương tác theo hover (la bàn xoay nhẹ, rương lóe sáng vàng, mặt trời Ngọc Lũ xoay êm), hiệu ứng ánh kim đồng bám trỏ chuột (`--mx/--my`) và tôn trọng `prefers-reduced-motion`.
  - **Done when:** Motion GPU-only (`transform`/`opacity`), không gây layout thrash, chạy mượt 60 FPS.

- [x] **T16.2 — Nâng Cấp Sảnh Chính Bento Với Nút Tác Vụ Nhanh 1-Click & Chuyển Động Vật Lý (`MainHubScreen.tsx`)**
  - **Track:** Track C | **Deps:** `T16.1`
  - **Files:** `src/ui/MainHubScreen.tsx`
  - **Việc cần làm:**
    - Thanh điều hướng trên cùng: vạch chân vàng trượt mượt bằng `layoutId` spring; chuyển đổi giữa 4 khu vực bằng `AnimatePresence` mượt mà.
    - Sân khấu Di chỉ (trái): chuyển nhanh 3 Chương với pill trượt `layoutId` + crossfade tranh di sản có chuyển động chiều sâu; bổ sung nút **Đổi Địa Đạo nhanh** (icon xoay + toast xác nhận), nút **Sửa Cuốc 1-Click (-RF)** hiện ngay khi độ bền `< 100%` kèm hiệu ứng thanh độ bền dâng lên + tiếng đe rèn, nút **Vào Đảo Test** & **Phòng Co-op**.
    - Thẻ Mảnh sử liệu tiêu điểm (phải): bổ sung nút **Chuyển chuyện trước/sau (`← / →`)** trượt ngang qua các cổ vật, hiển thị đồ họa **Biểu tượng cổ vật + vòng quỹ đạo đồng thau động**, và nút **Nghe nhanh** trực tiếp ngay trên thẻ có thanh sóng âm equalizer chạy thật.
    - Hàng 3 thẻ khu vực bên dưới: ánh sáng kim loại bám trỏ chuột, huy hiệu SVG động theo hover và dải nút tắt trực tiếp (*Đảo Test · Đổi địa đạo · Sửa cuốc nhanh · Mở biên niên sử · Bảo tàng 3D*).
  - **Done when:** Mọi nút tác vụ nhanh hoạt động chính xác với store thật, chuyển động mượt sắc nét trên `1280×720` và `390×844`.

- [x] **T16.3 — Đồng Bộ Chuyển Động Tab Trượt & Tương Tác Nút Bấm Trên Kho, Bảo Tàng & Chọn Đảo**
  - **Track:** Track C | **Deps:** `T16.1`
  - **Files:** `src/ui/WarehouseView.tsx`, `src/ui/MuseumGalleryView.tsx`, `src/ui/IslandSelectView.tsx`, `src/App.tsx`
  - **Việc cần làm:**
    - Bọc ứng dụng trong `<MotionConfig reducedMotion="user">` ở `App.tsx`.
    - Thêm vạch chân tab trượt `layoutId` cho các tab con trong `WarehouseView` (*Mở Rương · Xưởng Rèn · Tiếp Tế*) và `MuseumGalleryView` (*Bộ sưu tập · Biên Niên Sử · Thư viện & Đố sử liệu*), cùng hiệu ứng bấm nút đàn hồi nhẹ (`active:scale-[0.97]`) và spotlight bám chuột cho thẻ di chỉ trong `IslandSelectView`.
  - **Done when:** Toàn bộ hành trình điều hướng giữa Sảnh Chính → Đảo → Kho → Bảo Tàng có cảm giác bấm đồng nhất, linh hoạt và cao cấp.

- [x] **T16.4 — Tự Kiểm Định Toàn Diện (`/goal` Audit): `tsc`, `vitest`, `build` & Trình Duyệt Thực Tế**
  - **Track:** QA | **Deps:** `T16.2`, `T16.3`
  - **Files:** `TASK.md`, `HANDOFF.md`
  - **Việc cần làm:**
    - Chạy `npx tsc --noEmit`, `npx vitest run`, `npm run build` — 0 lỗi.
    - Kiểm thử tương tác trực tiếp trên Chrome `1280×720` và `390×844`: bấm nút chuyển chuyện `→`, bấm Đổi địa đạo nhanh, kiểm tra thanh tab trượt giữa Sảnh chính / Đảo / Kho / Bảo tàng, kiểm tra 0 lỗi console, 0 lỗi mạng, 0 tràn ngang.
    - Đánh dấu `[x]` `T16.1`–`T16.4` trong `TASK.md` và cập nhật `HANDOFF.md`.
  - **Done when:** Đạt 100% chất lượng kỹ thuật và thẩm mỹ motion trực quan.

---

## Milestone M17 — Tái Thiết Kế Toàn Diện Phần Nền Di Sản Sống Động Biến Đổi Theo 3 Chương (`HeritageBackdrop`)

> **Skills tham chiếu:** `.agents/skills/geovault-heritage-craft/SKILL.md`, `.agents/skills/anthropic-frontend-design/SKILL.md`, `.agents/skills/better-motion/SKILL.md`, `.agents/skills/better-ui/SKILL.md`.

- [x] **T17.1 — Sản Xuất 3 Bộ Tranh Nền Di Sản Siêu Thực 16:9 Riêng Biệt Cho 3 Thời Đại**
  - **Track:** Art / Assets | **Deps:** `T16.4`
  - **Files:** `public/images/backdrops/bg-dong-son.jpg`, `public/images/backdrops/bg-cham-pa.jpg`, `public/images/backdrops/bg-imperial.jpg`
  - **Việc cần làm:**
    - Sinh 3 artwork nền widescreen chất liệu thật bằng Nano Banana, bố cục giàu chi tiết điêu khắc ở hai bên viền và dịu sâu ở tâm để làm nổi bật thẻ Bento: *Đông Sơn* (hang đền đá bazan & phù điêu đồng rêu xanh ánh đuốc), *Chăm Pa* (hành lang tháp gạch đỏ & sa thạch nắng chiều), *Hoàng Thành* (sân rồng cấm thành đèn lồng & sương ngọc bích).
    - Nén/tối ưu dung lượng nhẹ tải nhanh chuẩn web.
  - **Done when:** Cả 3 ảnh tồn tại trong `public/images/backdrops/`, sắc nét, đúng chủ đề và dung lượng tối ưu.

- [x] **T17.2 — Đập Bỏ Trống Đồng SVG Cũ & Xây Lại `HeritageBackdrop.tsx` Sống Động 60 FPS**
  - **Track:** Track C | **Deps:** `T17.1`
  - **Files:** `src/ui/components/HeritageBackdrop.tsx`
  - **Việc cần làm:**
    - Gỡ bỏ hoàn toàn `<NgocLuDrumSvg />` mờ cũ ở góc dưới phải.
    - Crossfade mượt giữa 3 không gian di sản theo `chapterId` (`dong_son`, `cham_pa`, `imperial_citadel`) kèm parallax chuột nhẹ (`--px/--py`).
    - Bổ sung **tia sáng Volumetric chéo** đổi tông màu theo Chương, **Canvas 60 FPS vẽ đường đồng mức địa tầng (topographic strata contours) + hạt tàn lửa / bụi khoáng lấp lánh** và **hiệu ứng Đèn Đuốc Rọi Chuột (Cursor Lantern Reveal)** làm bừng sáng lớp phù điêu & kích hoạt ánh sáng hạt xung quanh trỏ chuột.
    - Tôn trọng tuyệt đối `prefers-reduced-motion` và `.cancelAnimationFrame` sạch khi unmount.
  - **Done when:** Phần nền có chiều sâu điện ảnh rõ khối, chuyển mượt khi đổi Chương và chạy 60 FPS không ảnh hưởng độ dễ đọc chữ.

- [x] **T17.3 — Nâng Cấp Thẻ Kính Mờ Obsidian 78% & Kết Nối Toàn Bộ Các Màn Hình**
  - **Track:** Track C | **Deps:** `T17.2`
  - **Files:** `src/index.css`, `src/ui/MainHubScreen.tsx`, `src/ui/AuthScreen.tsx`, `src/ui/AudioStudioScreen.tsx`
  - **Việc cần làm:**
    - Tinh chỉnh `.bento-panel` sang kính mờ Obsidian (`rgba(14,11,9,0.78)` + `backdrop-filter: blur(14px)` + viền ánh kim mịn) để ánh sáng nền và tia volumetric xuyên nhẹ tinh tế phía sau các thẻ trong khi giữ độ tương phản chữ đạt chuẩn cao.
    - Truyền `chapterId={currentChapter}` vào `HeritageBackdrop` tại `MainHubScreen`, `AuthScreen`, `AudioStudioScreen`.
  - **Done when:** Đổi Chương tại Sảnh Chính thấy toàn bộ không gian nền & ánh sáng sau các thẻ kính mờ biến đổi đồng bộ tức thì.

- [x] **T17.4 — Kiểm Thử Tự Động & Nghiệm Thu Hình Ảnh Thực Tế Trên Chrome (`1280×720`)**
  - **Track:** QA | **Deps:** `T17.3`
  - **Files:** `TASK.md`, `HANDOFF.md`
  - **Việc cần làm:**
    - Chạy `npx tsc --noEmit`, `npx vitest run`, `npm run build` — 0 lỗi.
    - Kiểm chứng trực tiếp trên Chrome `1280×720` (Sảnh chính với nền mới, 0 lỗi console, 0 lỗi mạng, chữ sắc nét, không còn trống đồng SVG cũ).
    - Đánh dấu `[x]` `T17.1`–`T17.4` trong `TASK.md` và cập nhật `HANDOFF.md`.
  - **Done when:** Toàn bộ M17 đạt 100% kỹ thuật và thẩm mỹ thực tế.

---

## Milestone M18 — Đồng Bộ Đẳng Cấp Thiết Kế Toàn Hệ Thống: Kính Mờ Obsidian, HUD 3D Di Sản & Trải Nghiệm Khảo Cổ Nhất Quán

> **Skills đã kéo & áp dụng:** `.agents/skills/better-colors/SKILL.md`, `.agents/skills/better-interface/SKILL.md`, `.agents/skills/interface-review/SKILL.md`, `.agents/skills/better-accessibility/SKILL.md`, `.agents/skills/better-motion/SKILL.md`, `.agents/skills/better-ui/SKILL.md`, `.agents/skills/anthropic-frontend-design/SKILL.md`.  
> **Kết quả khảo sát toàn bộ ứng dụng:** Phát hiện 4 điểm lệch thẩm mỹ cần đồng bộ lên cùng chuẩn M15–M17 của Sảnh Chính: (1) `ExplorerHud.tsx` trong cảnh 3D vẫn dùng tông xanh `slate-950` rời rạc thay vì Obsidian & Đồng Thau, (2) `IslandSelectView.tsx` còn card đục cũ & chữ `"Radar 360°"` lỗi thời ở banner Đảo Test, (3) `WarehouseView.tsx` & `MuseumGalleryView.tsx` + `ChronicleTimelineView.tsx` chưa ăn khớp hoàn toàn với bề mặt kính mờ Obsidian trên nền 3 Chương sống động, (4) thiếu `btn-press` đồng nhất & kiểm tra tương phản `better-colors`.

- [x] **T18.1 — Redesign `IslandSelectView.tsx` Chuẩn Kính Mờ Obsidian, Hover Đổi Nền Live & Sửa Copy Đảo Test**
  - **Track:** Track C | **Deps:** `T17.4`
  - **Files:** `src/ui/IslandSelectView.tsx`
  - **Việc cần làm:**
    - Nâng cấp 3 thẻ di chỉ sang `.bento-panel bento-panel-interactive` kính mờ Obsidian xuyên sáng nền 3 Chương, viền ánh kim theo Chương đang chọn, hiệu ứng stagger entrance mượt (`0 / 70 / 140ms`), và bổ sung **nút mở trực tiếp trang sử liệu / tạo địa đạo mới**.
    - Sửa nhãn banner Đảo Test từ `"Radar 360°"` thành **`"Đảo Test — 4 hang địa chất, Radar Nóng–Lạnh & thử Bom"`** khớp chuẩn M13, nâng cấp sang bề mặt kính mờ ngọc bích `.bento-panel-jade` và `.btn-press`.
  - **Done when:** Màn hình Chọn Đảo Khai Quật hòa quyện liền mạch với nền 3 Chương sống động phía sau, 0 thông tin lỗi thời.

- [x] **T18.2 — Nâng Cấp `WarehouseView.tsx`, `MuseumGalleryView.tsx` & `ChronicleTimelineView.tsx` Sang Bề Mặt Kính Mờ Obsidian & Tương Tác Chuẩn `better-ui`**
  - **Track:** Track C | **Deps:** `T18.1`
  - **Files:** `src/ui/WarehouseView.tsx`, `src/ui/MuseumGalleryView.tsx`, `src/ui/components/ChronicleTimelineView.tsx`
  - **Việc cần làm:**
    - Chuyển các khối khung chính trong `WarehouseView` (Mở Rương, Xưởng Rèn, Tiếp Tế) và `MuseumGalleryView` (Tủ trưng bày tiêu điểm 3D, lưới 24 cổ vật, Khung Đố sử liệu) & `ChronicleTimelineView` (Banner Lời mở đầu Thời đại & thẻ mốc niên biểu) sang lớp kính mờ `.bento-panel` để nền di sản 3 Chương xuyên nhẹ phía sau mà chữ `Lora` + `Be Vietnam Pro` vẫn đạt độ tương phản cao.
    - Đồng bộ phản hồi bấm `.btn-press` và loại bỏ `transition-all` thừa theo chuẩn `better-motion`.
  - **Done when:** Chuyển tab *Sảnh chính → Đảo khai quật → Kho vật phẩm → Bảo tàng* giữ chung một ngôn ngữ chất liệu kính mờ Obsidian – Đồng Thau – Ngọc Bích thống nhất 100%.

- [x] **T18.3 — Tái Thiết Kế HUD Thực Địa 3D (`ExplorerHud.tsx`) Từ Xanh Slate Cũ Sang Phong Cách Khảo Cổ Obsidian & Đồng Thau**
  - **Track:** Track C | **Deps:** `T18.2`
  - **Files:** `src/ui/ExplorerHud.tsx`
  - **Việc cần làm:**
    - Thay toàn bộ bảng HUD đang dùng tông lạnh `bg-slate-950/75 border-slate-700` (`TopResourceBar`, `SiteInfoBar`, `SandboxTestBanner`, `RadarCompassWidget`, `RadarScopeWidget`, `EquipmentMeters`, `HotbarPanel`, `HotbarSlot`) sang hệ màu **Obsidian & Đồng Thau & Ngọc Bích** (`bg-[#0D0A08]/80 border-[#D4A359]/25 backdrop-blur-md`, `font-heritage` cho tên Chương, `tabular-nums` cho mọi chỉ số RF/KP/Độ sâu/Độ bền/Pin).
    - Nâng cấp 10 ô Hotbar (`1–2–Q–E–F–T–R–G–B–H`) với ô đang chọn tỏa viền vàng đồng thau ấm + thanh ánh sáng đáy mảnh, bỏ `transition-all` đổi sang `transition-[width] duration-150`.
  - **Done when:** Khi bước vào Đảo Khai Quật 3D, toàn bộ HUD đồng nhất tuyệt đối với Sảnh Chính & Bảo Tàng, gọn sắc nét ở 60 FPS.

- [x] **T18.4 — Tinh Chỉnh Header Kính Mờ `MainHubScreen.tsx` & Đồng Bộ `LandingPage.tsx` (`better-colors` & `better-motion`)**
  - **Track:** Track C | **Deps:** `T18.3`
  - **Files:** `src/ui/MainHubScreen.tsx`, `src/ui/LandingPage.tsx`
  - **Việc cần làm:**
    - Tinh chỉnh thanh header `MainHubScreen` hơi trong suốt thanh thoát hơn (`bg-[#0B0907]/78 backdrop-blur-xl`) để tia nắng hang động phía sau hòa nhẹ qua mép trên.
    - Áp dụng `.btn-press` thống nhất cho các CTA chính trên `LandingPage.tsx` và kiểm tra độ tương phản chữ trên nền tối.
  - **Done when:** Toàn bộ hành trình từ Trang Chủ → Sảnh Chính → Đảo / Kho / Bảo Tàng → Thực Địa 3D thống nhất một ngôn ngữ thiết kế cao cấp.

- [x] **T18.5 — Kiểm Thử Tự Động & Nghiệm Thu Trực Quan Toàn Hệ Thống Trên Chrome (`1280×720` & `390×844`)**
  - **Track:** QA | **Deps:** `T18.4`
  - **Files:** `TASK.md`, `HANDOFF.md`
  - **Việc cần làm:**
    - Chạy `npx tsc --noEmit`, `npx vitest run`, `npm run build` — 0 lỗi.
    - Kiểm chứng trực tiếp trên Chrome `1280×720` qua đủ 5 màn hình: **Sảnh chính**, **Đảo khai quật**, **Kho vật phẩm**, **Bảo tàng & Biên Niên Sử**, và **Thực địa 3D (HUD Obsidian mới + Radar Nóng–Lạnh)** + kiểm tra mobile `390×844` (`0` tràn ngang, `0` lỗi console, `0` lỗi mạng).
    - Đánh dấu `[x]` `T18.1`–`T18.5` trong `TASK.md` và cập nhật `HANDOFF.md`.
  - **Done when:** Toàn bộ kiểm thử tự động & trực quan tất cả màn hình đạt 100%.

---

## Milestone M19 — Sảnh Chính Game AAA Toàn Màn Hình 3D & Giao Diện 4 Góc Chạm Khắc Đồng Thau

> **Nguồn cảm hứng khảo sát:** *Honkai: Star Rail*, *Genshin Impact*, *Destiny 2*, *Valorant* (3D Centerpiece + 4-Corner Perimeter Framing — dẹp bỏ hoàn toàn bố cục 5 hộp kiểu SaaS ở tâm màn hình).  
> **Hard Guardrails (`AGENTS.md`):** `0 <pointLight>`, tối đa `1 <spotLight>` (`castShadow={false}`), lazy-load tách chunk khỏi Landing Page, `.dispose()` sạch toàn bộ geometry/material thủ công, tự ngắt WebGL Canvas Sảnh 3D khi mở tab con hoặc vào Đảo/Bảo Tàng 3D.

- [x] **T19.1 — Bộ Hiệu Ứng 4 Góc Chạm Khắc Vát Cạnh (`src/index.css`)**
  - **Track:** Track C | **Deps:** `T18.5`
  - **Files:** `src/index.css`
  - **Việc cần làm:**
    - Xây dựng hệ thống khung vát cạnh 45° kiểu RPG di sản (`.rpg-corner-panel`, `.rpg-rail-item`, `.rpg-play-cta`), móc góc đồng thau phát sáng ở 4 góc màn hình, luồng ánh sáng chạy quanh nút `KHAI QUẬT NGAY` và tôn trọng `prefers-reduced-motion`.
  - **Done when:** 4 góc màn hình có chiều sâu ánh sáng và đường nét sắc sảo chuẩn sảnh game AAA.

- [x] **T19.2 — Dựng Sân Khấu 3D Cổ Vật Giữa Sảnh (`src/scene/HubShowcase3D.tsx`)**
  - **Track:** Track B | **Deps:** `T19.1`
  - **Files:** `src/scene/HubShowcase3D.tsx`
  - **Việc cần làm:**
    - Dựng sân khấu Three.js/R3F nền trong suốt (`gl={{ alpha: true }}`) xếp chồng hoàn hảo lên nền 3 Chương sống động `HeritageBackdrop`:
      - Cổ vật Blender `.glb` thật (`<Artifact3DModel />`) lơ lửng & xoay êm trên bệ đá khắc cổ.
      - 2 vòng tinh bàn đồng thau 3D khắc vạch xoay ngược chiều quanh bệ đá + cột sáng volumetric hình nón mờ chiếu từ trần + hạt lửa vàng 3D (`InstancedMesh`, 0 GC/frame).
      - Tương tác trực tiếp: kéo chuột ở tâm màn hình xoay 360° quanh cổ vật + camera parallax nhẹ theo con trỏ chuột; đổi cổ vật (`← / →`) có hoạt ảnh xuất hiện mượt; đổi Chương tự đổi bảng màu ánh sáng & hào quang bệ đá.
      - Tuân thủ tuyệt đối `0 <pointLight>`, đúng `1 <spotLight castShadow={false}>` và `.dispose()` sạch.
  - **Done when:** Tâm màn hình Sảnh Chính hiển thị cổ vật 3D sống động, kéo xoay mượt 60 FPS, không rò rỉ bộ nhớ WebGL.

- [x] **T19.3 — Tái Thiết Kế `MainHubScreen.tsx` Thành Sảnh Game 4 Góc + Thanh Cổng Dọc + Nút `KHAI QUẬT NGAY` Góc Dưới Phải**
  - **Track:** Track C | **Deps:** `T19.2`
  - **Files:** `src/ui/MainHubScreen.tsx`
  - **Việc cần làm:**
    - Dẹp bỏ hoàn toàn bố cục lưới 5 ô hộp ở giữa màn hình trên `hubSection === 'home'`.
    - Neo giao diện gọn sắc nét ra 4 góc (hiệu ứng trượt ra từ đúng góc neo):
      - **Góc Trên-Trái:** Huy hiệu GeoVault · Tên nhà khảo cổ · Chuyển nhanh 3 Chương · Thanh Cuốc + nút `Sửa -RF` 1-click.
      - **Góc Trên-Phải:** Quỹ `RF · KP · 13/24` + Nút tròn tiện ích (`Co-op`, `Studio Âm Thanh`, `Cài đặt`, `Đăng xuất`).
      - **Cạnh Trái:** Thanh Cổng Game dọc (*Đảo Khai Quật · Kho & Xưởng Rèn · Bảo Tàng & Biên Niên Sử · Đại Bảo Tàng 3D · Đảo Test*).
      - **Góc Dưới-Trái:** Thẻ Cổ Vật 3D Đang Trình Chiếu (`← / →` đổi ngay cổ vật 3D ở tâm màn hình + nút `Đọc 3 hồi` & `Nghe nhanh`).
      - **Góc Dưới-Phải:** Tên Chương hiện tại + `Địa đạo #seed` (`Đổi seed` 1-click) + Nút vàng ròng vát cạnh **`KHAI QUẬT NGAY`**.
    - Khi chuyển sang tab con (`islands`, `warehouse`, `museum`), ngắt `HubShowcase3D` và hiển thị thanh điều hướng trên cùng gọn gàng kèm nút `Sảnh 3D`.
  - **Done when:** Trải nghiệm Sảnh Chính đạt chuẩn sảnh game 3D AAA trên cả `1280×720` và `390×844`.

- [x] **T19.4 — Kiểm Thử Tự Động & Xác Minh Trực Tiếp Sảnh 3D Trên Chrome (`1280×720` & `390×844`)**
  - **Track:** QA | **Deps:** `T19.3`
  - **Files:** `TASK.md`, `HANDOFF.md`
  - **Việc cần làm:**
    - Chạy `npx tsc --noEmit`, `npx vitest run`, `npm run build` — 0 lỗi, xác nhận Landing Page vẫn tách hoàn toàn chunk Three.js.
    - Kiểm chứng trực tiếp trên Chrome `1280×720` (Sảnh 3D toàn màn hình + 4 góc hiệu ứng + bấm `← / →` đổi cổ vật 3D + chuyển sang tab con và quay lại `Sảnh 3D`) và `390×844` mobile (`0` tràn ngang, `0` lỗi console, `0` lỗi mạng).
    - Đánh dấu `[x]` `T19.1`–`T19.4` trong `TASK.md` và cập nhật `HANDOFF.md`.
  - **Done when:** Sảnh Chính 3D + 4 góc game AAA hoạt động mượt, đẹp ấn tượng và đạt 100% kiểm thử.

---

## Milestone M20 — Trang Chủ Game Thuần Túy Chuẩn AAA (*Black Myth: Wukong / Elden Ring*) & Màn Khai Mở Cổng Đền Bắt Buộc

- [x] **T20.1 — Nạp Skill `game-ui-design` & `awwwards-website` + Sản Xuất Key Art Cổng Đền 16:9 (`public/images/landing/hero-sanctuary-gate.jpg`)**
  - **Track:** Design / Assets | **Deps:** `T19.4`
  - **Files:** `.agents/skills/game-ui-design/SKILL.md`, `.agents/skills/awwwards-website/SKILL.md`, `public/images/landing/hero-sanctuary-gate.jpg`
  - **Việc cần làm:** Nạp bộ quy chuẩn thiết kế UI Game AAA & Awwwards Cinematic Web, tạo tranh chủ đạo Key Art Cổng Đền Khảo Cổ 16:9 siêu thực (không chữ, tối sâu ở đáy để tôn tiêu đề vàng ròng).
  - **Done when:** Có đủ 2 skill mới trong `.agents/skills/` và file `hero-sanctuary-gate.jpg` sắc nét tối ưu dung lượng.

- [x] **T20.2 — Nâng Cấp Màn Khai Mở Bắt Buộc 2.8s Kiểu Cổng Đền Khai Mở (`HubEntranceIntro.tsx` & `authStore.ts`)**
  - **Track:** Track A + Track C | **Deps:** `T20.1`
  - **Files:** `src/ui/HubEntranceIntro.tsx`, `src/store/authStore.ts`, `src/engine/__tests__/authAndRadar.test.ts`
  - **Việc cần làm:**
    - Xóa hoàn toàn nút `"Bỏ qua →"` và bỏ phím hủy (`Escape / Space / Enter`) — bắt buộc phát trọn **2.8 giây** mỗi lần đăng nhập, đăng ký, chơi thử hoặc tải lại vào Sảnh Chính.
    - Thiết kế lại hiệu ứng điện ảnh: 2 cánh cửa đá Obsidian viền đồng thau tách mở mượt hai bên ở cuối đoạn intro để lộ Sảnh 3D phía sau, Mặt Trời 14 cánh rực sáng + luồng bụi vàng + tiếng **Chuông Đồng cổ** (`soundSynth`), thanh tiến độ mảnh đáy màn hình.
  - **Done when:** Màn xuất hiện luôn phát bắt buộc không có nút Bỏ qua, không kẹt trạng thái, unit test cập nhật pass 100%.

- [x] **T20.3 — Tái Thiết Kế Toàn Diện Trang Chủ Game Thuần Túy 4 Màn Điện Ảnh (`LandingPage.tsx` & `src/index.css`)**
  - **Track:** Track C | **Deps:** `T20.1`
  - **Files:** `src/ui/LandingPage.tsx`, `src/index.css`
  - **Việc cần làm:**
    - Xóa sạch bố cục SaaS/startup (không chia 2 cột chữ trái – ảnh phải, không cụm 3 nút pill, không còn chữ cũ `"Radar 360°"`).
    - Xây dựng **4 Màn Điện Ảnh Game Thuần Túy** chuẩn *Black Myth: Wukong / Elden Ring*:
      1. **Màn 1 — Cổng Đền Khai Mở (`100vh`):** Key Art 16:9 toàn màn hình + Ken Burns chậm + Đèn đuốc bám chuột + Canvas tàn lửa vàng/sương khói, tiêu đề khắc vàng ròng `GEOVAULT`, 1 nút vát cạnh **`BẮT ĐẦU KHAI QUẬT`** duy nhất nổi bật + lối vào phụ tinh tế (`Chơi thử · Đăng ký`), thanh top trong suốt tối giản.
      2. **Màn 2 — Sân Khấu 3 Vùng Đất (Full-Bleed Interactive):** Chọn trực tiếp **I. Văn Lang – Đông Sơn · II. Kinh Thành Chăm Pa · III. Hoàng Thành Cố Đô** chuyển mượt toàn cảnh tranh di chỉ, trích dẫn sử liệu và 3 bảo vật tiêu biểu.
      3. **Màn 3 — Sổ Tay Thực Địa Độc Bản (Excavation Codex):** Tương tác bấm xem 4 Tầng Địa Chất (Cấp 1 → 4) + 3 bước gameplay thực thụ (**Radar Nóng–Lạnh → Đào Voxel → Bóc Bay–Chổi Hạng S**) + 3 trụ cột (*Đại Bảo Tàng 3D · 24 Truyện 3 Hồi · Co-op 2–4*).
      4. **Màn 4 — Cổng Xuống Hầm `-41m`:** Khung kết điện ảnh + nút vàng ròng **`BƯỚC VÀO HẦM MỎ →`** + footer game siêu gọn.
  - **Done when:** Nhìn vào Trang Chủ lập tức nhận ra ngay một tựa game AAA thuần túy và đặc sắc trên cả `1280×720` lẫn `390×844`.

- [x] **T20.4 — Kiểm Thử Toàn Hệ Thống & Xác Minh Trực Tiếp Trên Chrome (`1280×720` & `390×844`)**
  - **Track:** QA | **Deps:** `T20.2`, `T20.3`
  - **Files:** `TASK.md`, `HANDOFF.md`
  - **Việc cần làm:** Chạy `npx tsc --noEmit`, `npx vitest run` (16/16 file pass), `npm run build` (Landing không kéo theo Three.js), kiểm chứng trực tiếp Trang Chủ 4 Màn + Modal Đăng nhập + Màn Khai Mở 2.8s (không có nút Bỏ qua) vào Sảnh 3D trên Chrome.
  - **Done when:** 0 lỗi TypeScript, 100% unit tests pass, build sạch, 0 lỗi console/mạng và nghiệm thu ảnh thực tế đạt chuẩn AAA.




