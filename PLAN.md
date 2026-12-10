# PLAN.md — Kế Hoạch Kiến Trúc & Triển Khai Kỹ Thuật GeoVault

Tài liệu này mô tả **cách xây dựng GeoVault** từ con số 0 đến bản hoàn thiện (Web 3D FPS Smooth Voxel + Bảo Tàng 3D + Co-op), đảm bảo **60 FPS trên trình duyệt**, kiến trúc sạch dễ bảo trì và triển khai được theo từng Milestone độc lập.

---

## 1. Kiến Trúc Tổng Thể (3-Track Architecture)

Toàn bộ codebase tách cứng thành **3 làn độc lập** để vừa dễ test logic (Vitest chạy trong vài mili-giây không cần WebGL), vừa ngăn React re-render làm tụt FPS khi đang đào hầm liên tục.

```mermaid
flowchart LR
    subgraph TrackA["Track A: Pure Engine & State (Zero Three.js / Zero DOM)"]
        Data["src/data/\nStrata, Tools, 3 Chapters, 24 Artifacts"]
        Voxel["voxelWorld.ts\nFloat32 density + Uint8 material + Uint8 light"]
        MC["marchingCubes.ts\nChunk 16x16x16 -> Raw Float32 Buffers"]
        Phys["fpsPhysics.ts\nCapsule vs Density Collision + Ladder"]
        Mine["miningEngine.ts & chestEngine.ts\nHardness Math, Lucky Drops, Integrity Buffer"]
        Store["useGameStore.ts (Zustand)\nRF, KP, Equipment, Bag, Museum, Co-op"]
    end

    subgraph TrackB["Track B: WebGL2 / R3F Scene (src/scene/)"]
        Chunks["VoxelWorldRenderer\nDirty Chunk BufferGeometry (<3ms)"]
        Rig["FirstPersonRig\nPointer Lock + Held Tools + 1 SpotLight"]
        Placed["PlacedEntities\nBuried Chests, Ladders, Illuminators, Spray, Bombs"]
        Camp["CampAndMuseumScene\nSurface Camp + 3-Hall Museum + 24 Procedural Models"]
        FX["DigParticles & Audio\nInstancedMesh Debris/Sparks + Web Audio API"]
    end

    subgraph TrackC["Track C: React UI (src/ui/)"]
        HUD["ExplorerHud\nCrosshair, Rock HP, Durability, Battery, Radar, Hotbar"]
        Modals["CampModals\nChest Unboxing, Forge/Shop, Lore Quiz, Chapter Select"]
    end

    subgraph Edge["M5: Cloudflare Edge (worker/)"]
        D1["Workers + D1\nCloud Save & Leaderboard"]
        DO["Durable Objects\nCo-op 2-4 Op Log + Instanced Loot"]
    end

    Data --> Voxel
    Data --> Mine
    Voxel --> MC
    Voxel --> Phys
    Mine --> Voxel
    Mine --> Store
    MC --> Chunks
    Phys --> Rig
    Store --> Placed
    Store --> Camp
    Store --> HUD
    Store --> Modals
    Mine --> FX
    Store <--> D1
    Mine <--> DO
```

### Quy tắc vàng giữa các Track
1. **Dữ liệu voxel KHÔNG lưu trong Zustand/React State:** Mảng `density`, `material`, `light` nằm trong một class `VoxelWorld` thuần TypeScript (giữ qua singleton/context), chỉ báo danh sách `dirtyChunkKeys: Set<string>` cho `VoxelWorldRenderer` cập nhật thẳng vào Three.js `BufferGeometry` trong `useFrame`.
2. **Zustand chỉ giữ state tần suất thấp/trung bình:** `rf`, `kp`, `durability`, `battery`, `activeTool`, `chestBag`, `museum`, `digProgress`, `radarPing`, `bufferWarning`. HUD subscribe chọn lọc từng field (`useGameStore(s => s.equipment.flashlightBattery)`) để không render thừa.
3. **Pointer Lock Lifecycle sạch sẽ:** Khi mở bất kỳ Modal nào tại Trại (`isModalOpen = true`), tự động nhả Pointer Lock và tạm khóa input di chuyển; khi đóng Modal và click lại vào màn hình chơi, khóa chuột mượt mà không bị lỗi trình duyệt.

---

## 2. Cấu Trúc Thư Mục Dự Án (Directory Blueprint)

```text
GeoVault/
├── game-play.md                  # GDD đã chốt (Single Source of Truth về gameplay)
├── spec.md                       # Đặc tả kỹ thuật, công thức & Data Contracts
├── GOAL.md                       # North Star Goal & Acceptance Criteria M0–M5
├── PLAN.md                       # Kiến trúc & chiến lược triển khai (tài liệu này)
├── TASK.md                       # Danh sách task phân rã chi tiết T0.1 -> T5.5
├── package.json
├── tsconfig.json                 # strict: true, noUnusedLocals: true
├── vite.config.ts
├── src/
│   ├── main.tsx
│   ├── App.tsx                   # Canvas + HUD + CampModals + Audio unlock
│   ├── types/
│   │   └── game.ts               # Toàn bộ Data Contracts (StratumId, Chest, Artifact, Progress...)
│   ├── data/
│   │   ├── strata.ts             # Bảng 4 tầng độ cứng + Đất sét bảo quản + Đá gốc
│   │   ├── equipment.ts          # 5 cấp Cuốc, Bay-Chổi, Radar, Đèn Pin, Ba lô & Vật tư
│   │   ├── chapters.ts           # 3 Chương Di chỉ + màu địa chất + ngưỡng KP mở khóa
│   │   ├── artifacts.ts          # 24 Cổ vật Lịch sử (niên đại, chất liệu, Thẻ Bách Khoa 3–4 dòng)
│   │   ├── loreQuizzes.ts        # Bộ câu hỏi nhanh & trích đoạn sử liệu cho Bàn Tư Liệu
│   │   └── dropTables.ts         # Tỷ lệ Xu/Mảnh & xác suất 3 bậc Rương theo Hạng S/A/B
│   ├── engine/                   # Track A — 100% Pure TypeScript (Zero Three.js, Zero DOM)
│   │   ├── prng.ts               # Seeded PRNG (Mulberry32) + 3D Value/Simplex Noise
│   │   ├── voxelWorld.ts         # Grid 64x48x64, Chunk 16³, density/material/light, carveSphere
│   │   ├── voxelLighting.ts      # BFS flood-fill ánh sáng mặt trời + Đèn Cắm Hang (0..15)
│   │   ├── marchingCubesTables.ts# Bảng 256 edge/tri chuẩn Paul Bourke
│   │   ├── marchingCubes.ts      # Sinh positions/normals/colors cho 1 chunk (<3ms, scratch buffer)
│   │   ├── siteGenerator.ts      # Sinh cửa hầm lộ thiên, 4 tầng địa chất, rải Rương + Đất sét
│   │   ├── fpsPhysics.ts         # Capsule vs Density collision, auto-step, leo Thang Dây
│   │   ├── miningEngine.ts       # Raycast vào density, công thức Hardness, Độ bền, Lucky Drops
│   │   ├── chestEngine.ts        # Buffer an toàn, gọt Bay-Chổi, Integrity -> Hạng S/A/B, Unboxing
│   │   ├── radarEngine.ts        # Quét Rương trong scanRadius, phân loại bậc, ưu tiên hintedChest
│   │   ├── bombEngine.ts         # Đếm ngược 2.5s, nổ cầu phá đá, trừ Integrity nếu sát Rương
│   │   └── __tests__/            # Vitest unit tests cho toàn bộ Track A
│   ├── store/
│   │   ├── useGameStore.ts       # Zustand store + persistence localStorage + actions
│   │   └── worldRuntime.ts       # Mutable runtime container cho VoxelWorld & transient FX queue
│   ├── audio/
│   │   └── soundSynth.ts         # Web Audio API procedural (4 tầng đá, Buffer, Chổi, Radar, Xu, Mở Rương)
│   ├── scene/                    # Track B — Three.js / React Three Fiber
│   │   ├── VoxelWorldRenderer.tsx# Quản lý 48 Chunk Mesh, chỉ rebuild dirty chunk, dispose chuẩn
│   │   ├── FirstPersonRig.tsx    # Pointer Lock FPS camera + held tool models + 1 SpotLight Đèn Pin
│   │   ├── HeldToolModels.tsx    # Model 3D procedural: Cuốc 5 cấp, Bay-Chổi, Radar, Sơn, Bom
│   │   ├── PlacedEntities.tsx    # Rương chôn + lớp sét phát sáng, Đèn cắm, Thang dây, Decal Sơn, Bom
│   │   ├── DigParticles.tsx      # InstancedMesh mảnh vỡ đúng màu địa tầng + tia lửa Đá cứng
│   │   ├── CampScene.tsx         # Trại Căn Cứ mặt đất: lều, Bàn Giám Định, Xưởng Rèn, Bàn Tư Liệu
│   │   ├── MuseumScene.tsx       # Bảo Tàng 3D 3 sảnh (24 bục kính), Selective Bloom Hạng S
│   │   └── ArtifactModels.tsx    # Factory dựng 24 model 3D Low-Poly procedural cho 24 cổ vật
│   └── ui/                       # Track C — React + Tailwind HUD & Modals
│       ├── ExplorerHud.tsx       # Crosshair động, thanh HP đá, Độ bền, Pin, Hotbar, Radar, Xu popup
│       ├── ChestUnboxModal.tsx   # Hiệu ứng mở Rương theo độ hiếm + Thẻ Bách Khoa Sử Học
│       ├── ForgeShopModal.tsx    # Sửa Cuốc, Nâng cấp 5 trang bị, Mua 6 vật tư tiêu hao
│       ├── LoreDeskModal.tsx     # Đọc sử liệu / Đố nhanh lấy KP + Gợi ý tọa độ Rương Hiếm
│       ├── ChapterMapModal.tsx   # Chọn 3 Chương Di chỉ + nút "Mở Khu Khai Quật Mới"
│       ├── ArtifactInspectHud.tsx# Thẻ Bách Khoa khi bấm E ngắm hiện vật trong Bảo Tàng 3D
│       └── CoopLobbyModal.tsx    # (M5) Tạo/Nhập mã phòng 6 ký tự, danh sách tổ đội 2–4 người
└── worker/                       # (M5) Cloudflare Workers + D1 + Durable Objects
    ├── wrangler.jsonc
    ├── schema.sql                # D1 tables: players, museum_entries, leaderboard
    ├── src/index.ts              # REST API cloud save + WebSocket upgrade vào phòng Co-op
    └── src/ExcavationRoomDO.ts   # Durable Object đồng bộ WorldOp + Instanced Chest Loot
```

---

## 3. Giải Pháp Kỹ Thuật Cho 6 Bài Toán Cốt Lõi Trên Web

### 3.1. Smooth Voxel Marching Cubes 60 FPS Không Bị Rách Khe (Chunk Seams)
- **Kích thước lưới:** `W=64, H=48, D=64` (chia thành `4×3×4 = 48` chunks kích thước `16×16×16` ô).
- **Chống rách khe giữa các chunk:** Khi chạy Marching Cubes cho chunk `(cx, cy, cz)`, thuật toán đọc mật độ trong phạm vi `[0..16]` (tức là `17` mẫu mỗi chiều, mượn đúng 1 hàng biên từ chunk hàng xóm trong mảng phẳng `VoxelWorld`). Khi `carveSphere` thay đổi ô nằm ở biên chunk (`lx === 0` hoặc `lx === 15`), hệ thống tự đánh dấu dirty cả chunk hàng xóm tương ứng.
- **Tối ưu tốc độ `< 3ms / chunk`:**
  - Dùng pre-allocated `Float32Array` scratch buffer dùng chung để ghi đỉnh/pháp tuyến/màu, sau đó `slice()` đúng số đỉnh thực tế gán vào `BufferGeometry` — tránh tạo hàng chục nghìn object `{x, y, z}` gây GC lag.
  - Màu sắc từng đỉnh được pha theo `material` + `voxelLight` (vertex colors), kết hợp `CanvasTexture` vân đá triplanar nhẹ trong fragment shader hoặc roughness map để hang đá có độ khối sâu mà không cần UV unwrapping phức tạp.

### 3.2. Ánh Sáng Hang Tối 60 FPS (Voxel BFS Lightmap + 1 SpotLight)
WebGL2 tụt FPS rất nhanh nếu đặt 20–30 `PointLight` động trong hang. Giải pháp chuẩn cho GeoVault:
1. **Ánh sáng tĩnh lan truyền trên lưới (`voxelLight: Uint8Array`, giá trị `0..15`):**
   - Bề mặt ngoài trời nhận ánh sáng mặt trời `15` truyền xuống qua các ô khí (`density < 0.5`).
   - Mỗi **Đèn Cắm Hang (`illuminator`)** đặt tại tọa độ `(x, y, z)` đóng vai trò nguồn sáng mức `14`, lan truyền BFS (Breadth-First Search) bán kính `7` ô qua các ô không khí (mỗi bước giảm `2`).
   - Khi rebuild Marching Cubes chunk, mỗi đỉnh lấy mẫu ánh sáng từ lưới `voxelLight` (nội suy mượt) đưa vào `vertexColor` (tông ấm cam vàng cho Đèn Cắm Hang, tông xanh sáng cho mặt trời).
2. **Đúng 1 nguồn sáng động duy nhất cho Đèn Pin trên tay (`SpotLight`):**
   - Gắn trực tiếp vào `FirstPersonRig`, phạm vi và cường độ phụ thuộc cấp Đèn Pin + phần trăm **Pin Đèn Pin** (nhấp nháy sin-wave nhẹ khi `battery < 20%`).
   - Kết quả: Cắm 50 Đèn Cắm Hang trong địa đạo vẫn chạy cứng **60 FPS** trên laptop tích hợp!

### 3.3. Va Chạm FPS & Leo Thang Mượt Trên Địa Hình Smooth Voxel
- **Player Collider:** Hình trụ đứng bán kính `0.35m`, chiều cao `1.70m`, tầm mắt ở `1.52m`.
- **Kiểm tra va chạm trực tiếp trên `density` (không phụ thuộc mesh):** Hàm `isSolid(x, y, z)` nội suy tam tuyến (trilinear) trên `density` và trả về `true` nếu `>= 0.5`.
- **Di chuyển & Auto-step:** Giải quyết chuyển động tách trục `X` → `Z` → `Y`. Khi gặp bờ đá thấp `<= 0.6m` ở phía trước (rất phổ biến trong hốc tròn Marching Cubes!), tự động nâng `y` mượt (auto-step) giúp người chơi bước lên hốc đào tự nhiên không bị vướng chân.
- **Leo Thang Dây (`F`):** Khi người chơi chạm hộp va chạm của 1 đoạn Thang Dây đã gắn, tắt trọng lực, phím `W`/`Space` leo thẳng lên, `S` trèo xuống, nhảy ra khỏi thang bằng `Space + hướng ngược`.
- **Chống kẹt dưới hố:** Luôn có phím giữ `H` (`1.5s`) dịch chuyển về Trại Căn Cứ (giữ nguyên toàn bộ Rương & Xu).

### 3.4. Raycast Đào Đá, Progressive Digging & Buffer Đất Sét
- **Voxel Raymarch (`raycastDensity`):** Bắn tia từ tâm camera theo bước `0.15m` tối đa tầm với `3.4m`.
  - Nếu tia cắt trúng `BuriedChest` còn lớp vỏ `preservation_clay`: trả về loại mục tiêu `'chest_clay'` kèm `chestId`.
  - Nếu tia chạm `density >= 0.5`: trả về điểm trúng `hitPoint`, pháp tuyến gradient `hitNormal` (tính từ hiệu mật độ 6 hướng) và loại tầng `stratumId`.
- **Progressive Digging:** Người chơi giữ chuột trái với **Cuốc (`1`)**:
  - Mỗi nhịp vung (`1 / swingSpeed` giây): trừ Độ bền Cuốc, phát hoạt ảnh vung + âm thanh đúng tầng + hạt mảnh vỡ/tia lửa, cộng `DamagePerSwing` vào bộ tích lũy tại điểm đang ngắm (reset nhẹ nếu đổi mục tiêu ra xa `> 1.2m`).
  - Khi tích lũy đủ `stratum.hardness`: gọi `carveSphere(hitPoint, 1.15m)` khoét hốc thật vào địa hình, tung xác suất **Lucky Micro-Drop** (Xu Vàng Cổ / Mảnh Cổ Đại).
- **Bảo vệ Rương (Buffer):** Nếu Cuốc trúng `'chest_clay'`:
  - Lần đầu (`!chest.bufferTriggered`): đặt `bufferTriggered = true`, **0 sát thương Integrity**, bật viền sáng vàng + âm thanh *bụp* mềm + banner *"Chạm lớp Đất sét bảo quản — Bấm [2] dùng Bay & Chổi!"*.
  - Các nhát Cuốc tiếp theo: `-20% Integrity` (sàn `20%`).
  - Chuyển sang **Bay & Chổi (`2`)**: giữ chuột trái trừ `clayRemaining` đều theo `100 / cleanSec` mỗi giây kèm hạt bụi mịn; khi `clayRemaining <= 0` → thu Rương vào Ba lô!

### 3.5. Dựng 24 Model 3D Procedural (Zero External Assets)
Thay vì tải 24 file `.glb` nặng, `ArtifactModels.tsx` dùng tập hợp các bộ lắp ghép hình học Three.js (`LatheGeometry` cho bình gốm/trống đồng/thạp đồng, `ExtrudeGeometry` cho ấn vàng/lá đề/rìu/dao găm/mũi tên, `Torus/Cylinder/Cone` cho vương miện/khuyên tai/gương đồng) kết hợp `CanvasTexture` vẽ hoa văn trống đồng chim Lạc, họa tiết men lam Chu Đậu, chữ triện Ấn Vàng. Mỗi model nặng `< 2KB` code và nạp tức thì `0ms`!

### 3.6. Kiến Trúc Đồng Bộ Co-op 2–4 Người (M5 — Deterministic Op Log)
- **Không truyền mesh 3D qua mạng:** Khi tạo phòng Co-op (mã 6 ký tự), `ExcavationRoomDO` lưu `{ chapterId, siteSeed, ops: WorldOp[], chests: Record<string, ChestSharedState> }`.
- Mọi thao tác làm biến đổi địa hình chỉ là gói tin nhỏ `< 60 bytes`: `{ type: 'carve', x, y, z, r, maxRecLv }`, `{ type: 'place', tool, pos, normal, meta }`, `{ type: 'chest_damage' | 'chest_clean' }`.
- **Instanced Chest Loot:** Khi `clayRemaining` của 1 Rương đạt `0`, Durable Object phát sự kiện `chest_extracted` kèm `{ chestId, tier, integrity }` tới **tất cả** thành viên trong phòng — mỗi người nhận 1 `UnopenedChestItem` riêng vào Ba lô và tự mở Rương ra phần thưởng riêng khi về Trại!

---

## 4. Lộ Trình Triển Khai & Cổng Kiểm Duyệt (Quality Gates)

| Phase | Trọng tâm | Thời lượng ước tính | Song song hóa được? | Cổng kiểm duyệt (Quality Gate) |
| :---: | :--- | :---: | :--- | :--- |
| **M0** | Scaffold, Types & Static Data | 1–2 ngày | Tuần tự (nền tảng chung) | `tsc --noEmit` + `vite build` + unit test bảng công thức đào pass |
| **M1** | Smooth Voxel Engine, Generator & FPS Physics | 4–5 ngày | `marchingCubes` // `siteGenerator` // `fpsPhysics` | Rebuild chunk `< 3ms`, đi bộ & leo thang mượt trong hang 3D |
| **M2** | Mining Loop, Chest Buffer, Toolkit & Economy | 4–5 ngày | `miningEngine` + `chestEngine` // `radar` + `bomb` + `lighting` | Chạy trọn vòng đào → Buffer → Bay-Chổi → Mở Rương qua unit test + dev scene |
| **M3** | Visuals, Held Tools, Audio, Camp & Core UI | 5–6 ngày | Track B (Scene/Audio) // Track C (HUD/Modals) | Playtest 3 phút đầu: 60 FPS, phân biệt rõ 4 tầng đá, mở Rương đầu tiên mượt |
| **M4** | 3 Chapters, 24 Artifacts, 3D Museum & Polish | 5–6 ngày | `ArtifactModels` (24 món) // `MuseumScene` // `LoreDeskModal` | Chuyển 3 Chương + Reset Seed 10 lần zero memory leak, 60 FPS ở `1280×720+` |
| **M5** | Cloudflare D1 Cloud Save & Co-op 2–4 | 4–5 ngày | D1 API // Durable Objects Co-op // `CoopLobbyModal` | 2–4 tab trình duyệt đào chung 1 hầm mượt, Instanced Loot hoạt động chuẩn |

---

## 5. Ma Trận Rủi Ro Kỹ Thuật & Phương Án Phòng Ngừa

| Rủi ro | Mức độ | Nguyên nhân | Phương án phòng ngừa dứt điểm |
| :--- | :---: | :--- | :--- |
| **Rách khe (seams) giữa các chunk Marching Cubes** | Cao | Chunk không mượn hàng biên của chunk kế cận khi tạo mặt tam giác | Mỗi chunk luôn sample `17×17×17` điểm (mượn biên `+1`); hàm `carveSphere` tự đánh dirty cả các chunk lân cận nếu nằm sát biên `0` hoặc `15` |
| **Tụt FPS khi cắm nhiều đèn trong hang tối** | Cao | Dùng nhiều `THREE.PointLight` trên WebGL2 | Dùng BFS Voxel Lightmap (`Uint8Array`) ghi vào vertex color cho toàn bộ Đèn Cắm Hang; chỉ dùng **1 `SpotLight` duy nhất** cho Đèn Pin trên tay |
| **Người chơi bị kẹt góc đá hoặc rơi hố sâu** | Trung bình | Bề mặt Marching Cubes có bậc gồ ghề nhỏ; đào thẳng đứng quên mua Thang | Bật auto-step `0.6m` trong `fpsPhysics.ts` + luôn có phím giữ `H` (`1.5s`) rút lui khẩn cấp về Trại không mất Rương |
| **Xung đột Pointer Lock khi mở UI Trại / Modal** | Trung bình | Browser ném lỗi nếu gọi `requestPointerLock()` ngoài user gesture | Quản lý tập trung trạng thái `uiMode: 'exploring' | 'modal' | 'paused'`; chỉ khóa chuột khi user click vào canvas ở chế độ `'exploring'` |
| **Memory Leak WebGL khi đổi Chương / Tạo Mỏ Mới** | Trung bình | Không `.dispose()` `BufferGeometry` & `CanvasTexture` cũ | Viết helper `disposeWorldMeshes()` gọi bắt buộc mỗi khi đổi `siteSeed` hoặc `chapterId`, kiểm chứng bằng `renderer.info.memory.geometries` |
| **Trễ / Lệch địa hình khi chơi Co-op (M5)** | Trung bình | Hai người đào cùng 1 chỗ đồng thời | Durable Object là nguồn chân lý phát thứ tự `WorldOp` có số thứ tự `seq`; thao tác `carveSphere` mang tính giao hoán (min/subtract density) nên hai client luôn hội tụ về cùng 1 hình dạng! |
