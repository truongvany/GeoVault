# SKILL.md — Bộ Skill & Playbook Triển Khai GeoVault (Web 3D FPS)

Tài liệu này gom các **kỹ năng thực chiến (implementation playbooks)** để Agent hoặc lập trình viên triển khai từng phần khó nhất của GeoVault nhanh, chuẩn và đạt cứng **60 FPS** trên trình duyệt.

---

## Skill 1: BlenderMCP (`ahujasid/mcp-for-blender`) → Three.js `.glb` Hero Asset Pipeline

### 1.1. Khi nào dùng & Khi nào KHÔNG dùng
- **DÙNG BlenderMCP cho:**
  - **24 Cổ vật Lịch sử** (`public/models/artifacts/<meshKind>.glb`) — *Trống Đồng Ngọc Lũ, Tượng Apsara, Vương Miện Vàng, Ấn Vàng, Bình Gốm Chu Đậu...*
  - **3 bậc Rương Cổ Vật** (`public/models/chests/{common,rare,royal}_chest.glb`).
  - **Công cụ cầm tay FPS** (`public/models/tools/pickaxe_lv1..5.glb`, `trowel_brush.glb`, `radar.glb`, `spray_paint.glb`, `bomb.glb`).
  - **Đạo cụ Trại & Bảo Tàng** (`public/models/camp/pedestal.glb`, `tent.glb`, `forge_anvil.glb`).
- **KHÔNG DÙNG Blender cho:** Địa hình hang đá, 4 tầng đất đá, lớp vỏ đất sét bị gọt — toàn bộ phần đào được giữ **100% Smooth Voxel Marching Cubes** trong Three.js.

### 1.2. Cài đặt nhanh `ahujasid/mcp-for-blender`
1. Cài **Blender 3.6+ hoặc 4.x** và **`uv`** (Python package manager).
2. Cài đặt MCP & Blender add-on:
   ```bash
   uvx mcp-for-blender setup --yes
   ```
3. Mở Blender → `Edit > Preferences > Add-ons` → tìm và bật **MCP for Blender** → mở thanh bên `N` trong 3D Viewport → tab **BlenderMCP** → bấm **Start Server** (mặc định socket port `9876`).
4. Khai báo MCP server trong cấu hình IDE/Agent (`command: "uvx"`, `args: ["mcp-for-blender"]`).

### 1.3. Quy chuẩn Low-Poly WebGL cho mọi file `.glb` xuất từ Blender
Để 24 cổ vật + công cụ tải siêu nhanh và chạy mượt 60 FPS:
- **Giới hạn lưới (Triangle Budget):**
  - Cổ vật / Rương / Công cụ cầm tay: **`300 – 2,500 tris`** (tối đa `4,000 tris` cho món Huyền Thoại).
  - Dung lượng mục tiêu: **`30 – 150 KB / file .glb`** (dùng nén Draco hoặc Meshopt + tối đa 1 texture `512×512` JPEG/WebP hoặc dùng Principled BSDF phẳng / vertex colors).
- **Hệ tọa độ & Pivot chuẩn Three.js:**
  - `1 Blender unit = 1 mét` trong GeoVault.
  - **Cổ vật Bảo Tàng:** Kích thước bao quanh vừa khối `0.6m × 0.6m × 0.6m`, đặt **Origin tại tâm đáy (`z = 0`)** để đặt thẳng lên mặt bục kính không bị lơ lửng/lún.
  - **Công cụ cầm tay FPS:** Origin đặt tại vị trí bàn tay cầm cán cuốc/bay, lưỡi hướng về trục `-Z` (hướng nhìn camera Three.js).
  - Luôn `Apply All Transforms` (`Ctrl+A` → Location/Rotation/Scale) trước khi export.
- **Lệnh Python export `.glb` chuẩn (chạy trực tiếp qua BlenderMCP):**
  ```python
  import bpy, os

  out_path = r"Y:\Thuc_tap\GeoVault\public\models\artifacts\dong_son_bronze_drum.glb"
  os.makedirs(os.path.dirname(out_path), exist_ok=True)

  bpy.ops.object.select_all(action='SELECT')
  bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
  bpy.ops.export_scene.gltf(
      filepath=out_path,
      export_format='GLB',
      use_selection=True,
      export_apply=True,
      export_yup=True,
      export_materials='EXPORT',
      export_texcoords=True,
      export_normals=True,
      export_draco_mesh_compression_enable=False, # Bật True nếu cấu hình DRACOLoader
  )
  ```

### 1.4. Pattern Hybrid bắt buộc: `GlbWithFallback`
Trong `src/scene/`, **mọi Hero Asset phải dùng wrapper fallback** để game chạy được ngay cả khi chưa export `.glb`:
- Kiểm tra manifest các file `.glb` có sẵn (hoặc `useGLTF` trong `ErrorBoundary` + `Suspense`).
- Nếu file `.glb` tồn tại trong `public/models/...` → render `<primitive object={scene.clone()} />` (nhớ traverse `.dispose()` khi unmount).
- Nếu chưa tồn tại → render ngay mesh procedural Low-Poly từ `ArtifactModels.tsx` / `HeldToolModels.tsx`.

---

## Skill 2: Smooth Voxel Marching Cubes 60 FPS (Chunk `16³`, Zero Seams, Zero GC)

**Mục tiêu:** Dựng và cập nhật 1 chunk địa hình Smooth Voxel trong `< 3ms` ở pure TypeScript (`src/engine/marchingCubes.ts`).

### Checklist kỹ thuật bắt buộc
1. **Bố trí mảng phẳng (Flat TypedArrays):**
   - Index hóa: `idx(x, y, z) = x + y * W + z * W * H` (`W=64, H=48, D=64`).
   - `density: Float32Array` (`0.0` = không khí, `1.0` = đá đặc, `ISO = 0.5`).
   - `material: Uint8Array` (lưu enum `0..6` tương ứng `StratumId`).
   - `light: Uint8Array` (giá trị `0..15`).
2. **Chống rách khe chunk (Neighbor Padding):**
   - Chunk `(cx, cy, cz)` duyệt các ô cục bộ `x, y, z ∈ [0..15]`, đọc góc ô từ `(wx, wy, wz)` đến `(wx+1, wy+1, wz+1)` trực tiếp trong mảng phẳng toàn cục (clamp ở biên map `0..W-1`).
   - Khi `carveSphere` sửa ô `(wx, wy, wz)`: đánh dirty chunk hiện tại VÀ các chunk hàng xóm nếu `wx % 16 <= 1` hoặc `wx % 16 >= 14` (tương tự cho `y`, `z`).
3. **Zero GC Allocation trong vòng lặp nóng:**
   - Khai báo sẵn 1 bộ scratch buffer module-level: `SCRATCH_POS = new Float32Array(16*16*16 * 15 * 3)`, `SCRATCH_NORM`, `SCRATCH_COL`.
   - Trong `buildChunkMeshData`, ghi trực tiếp vào scratch buffer với con trỏ `vertexCount`, cuối hàm trả về `SCRATCH_POS.slice(0, vertexCount * 3)`.
4. **Pháp tuyến mượt (Smooth Gradient Normals):**
   - Không dùng flat face normal xấu xí; nội suy gradient `density` tại 2 đầu cạnh: `nx = d(x-1) - d(x+1)`, chuẩn hóa đơn vị → bề mặt hang đá mượt, bắt sáng Đèn Pin rất đẹp.
5. **Throttling khi nổ Bom lớn:**
   - 1 quả Bom Địa Chấn có thể làm dirty `4–8` chunk cùng lúc. Trong `VoxelWorldRenderer.tsx`, mỗi frame `useFrame` xử lý tối đa **4 chunk dirty** (chia đều qua 2 frame = 33ms, mắt không thấy khựng).
   - Khi rebuild `BufferGeometry`, luôn gọi `oldGeom.dispose()` hoặc cập nhật lại attribute buffer.

---

## Skill 3: Voxel BFS Lightmap + 1 SpotLight Đèn Pin (Ánh Sáng Hang Tối 60 FPS)

**Mục tiêu:** Cho phép người chơi cắm hàng chục **Đèn Cắm Hang (`[T]`)** mà không làm giảm FPS.

### Quy trình cài đặt (`src/engine/voxelLighting.ts`)
1. Lưu ánh sáng mỗi ô vào `light: Uint8Array` (`0` = tối đen, `15` = sáng nhất) hoặc tách 2 kênh 4-bit đóng gói trong 1 byte: `sunLight = byte >> 4`, `torchLight = byte & 0x0F`.
2. **Lan truyền ánh sáng mặt trời:** Đi từ `y = H - 1` xuống `0`; mọi ô `density < 0.5` trước khi chạm đá nhận `sunLight = 15`, rồi BFS lan ngang vào cửa hang (mỗi bước `-2`).
3. **Lan truyền Đèn Cắm Hang:** Khi đặt đèn tại `(lx, ly, lz)`, gán `torchLight = 14`, đẩy vào ring-buffer queue `Int32Array` (không dùng `Array.shift()` chậm!), lan 6 hướng tới ô `density < 0.5` với bước giảm `-2` (bán kính `7` ô), đánh dấu dirty các chunk có `light` thay đổi.
4. **Pha màu đỉnh trong Marching Cubes:**
   - Lấy `sun = sampleSunLight(p) / 15`, `torch = sampleTorchLight(p) / 15`.
   - Ánh sáng tổng = `ambient(0.05) + sun * [0.85, 0.92, 1.0] + torch * [1.0, 0.72, 0.35]` (tông ấm cam vàng rất có không khí hang khảo cổ!).
   - Nhân với màu cơ bản của `StratumId` → ghi vào `vertexColors`.
5. **Đèn Pin trên tay (`FirstPersonRig.tsx`):**
   - Dùng **duy nhất 1 `THREE.SpotLight`** gắn theo camera, `castShadow = false` (tiết kiệm 100% shadow pass, dựa vào geometry hang & attenuation), khi `flashlightBattery < 20%` dao động intensity nhẹ theo sin + noise để tạo cảm giác hồi hộp.

---

## Skill 4: FPS Smooth-Voxel Physics, Auto-Step & Pointer Lock An Toàn

**Mục tiêu:** Di chuyển mượt trong hang gồ ghề, không bị vướng gờ nhỏ và không bao giờ lỗi Pointer Lock trên Chrome/Edge/Firefox.

### Quy tắc cài đặt (`src/engine/fpsPhysics.ts` + `FirstPersonRig.tsx`)
1. **Fixed Timestep:** Chạy vật lý với bước cố định `dt = Math.min(frameDt, 0.05)` (hoặc accumulator `1/60s`) để không bị xuyên tường khi chuyển tab.
2. **Capsule vs Density Collision:**
   - Kiểm tra 2 vòng tròn (`8` điểm/vòng) ở cao độ chân `y + 0.2m` và đầu `y + 1.55m` với bán kính `r = 0.35m` qua `sampleDensity(px, py, pz) >= 0.5`.
   - Giải quyết di chuyển tách trục `X` → `Z` → `Y`.
   - **Auto-step (`0.6m`):** Nếu di chuyển `X/Z` bị chặn ở vòng chân nhưng thông thoáng ở `y + 0.6m`, nâng dần `player.y` lên bậc đá — cực kỳ cần thiết khi đi trên lòng hốc tròn do Marching Cubes khoét ra!
3. **Leo Thang Dây (`F`):**
   - Đặt thang theo mặt tường: lấy `hitPoint` + `hitNormal`, dựng đoạn thang đứng `height = 3.0m` áp sát tường.
   - Khi khoảng cách ngang tới bất kỳ `PlacedLadder` nào `< 0.65m` và `player.y` nằm trong đoạn thang → bật `onLadder = true` (`gravity = 0`, `W/Space` leo lên `3.2 m/s`, `S` xuống `3.2 m/s`).
4. **Pointer Lock State Machine (`uiMode`):**
   - Chỉ có 3 trạng thái: `'exploring'` | `'modal'` | `'paused'`.
   - Mở bất kỳ Modal nào (Mở Rương, Xưởng Rèn, Bàn Tư Liệu, Chọn Chương) → gọi `document.exitPointerLock()` + chuyển `uiMode = 'modal'`.
   - Lắng nghe `pointerlockchange`: khi user nhấn `ESC` ngoài modal → chuyển `'paused'` hiện nút "Tiếp tục khai quật" (click nút mới gọi `requestPointerLock()` đúng user-gesture).

---

## Skill 5: Web Audio API Procedural Sound Design (Zero Audio Files)

**Mục tiêu:** Tạo cảm giác "đào sướng tay" chuẩn Brilliantcrypto bằng âm thanh tổng hợp nhẹ `0 KB` tài sản ngoài (`src/audio/soundSynth.ts`).

### Công thức âm thanh 4 tầng địa chất & phản hồi
- **Tầng 1 — Đất bồi (`alluvial_sand`):** White noise buffer `90ms` qua `BiquadFilter(bandpass, 1200Hz, Q=0.8)` + envelope decay nhanh → tiếng *xột xoạt* cát mềm.
- **Tầng 2 — Đất nện (`rammed_earth`):** Brown/pink noise `110ms` qua `lowpass(420Hz)` + `Oscillator(sine, 110Hz → 45Hz)` → tiếng *bụp* đặc, trầm.
- **Tầng 3 — Đá vôi (`ancient_limestone`):** Noise burst `50ms` (`bandpass 2400Hz`) + `Oscillator(triangle, 680Hz → 260Hz, 70ms)` → tiếng *cốc* giòn.
- **Tầng 4 — Đá Phong Ấn (`sealed_monolith`):** Hai `Oscillator(sine/triangle)` phi điều hòa (`1420Hz` + `2890Hz`, decay `220ms`) + noise cao `4500Hz` → tiếng ***KENG!*** kim loại sắc lẹm tóe lửa.
- **Buffer Đất sét bảo quản:** `Oscillator(sine, 260Hz → 180Hz)` trầm êm + chime cảnh báo nhẹ `523Hz → 659Hz` → phân biệt tức thì với tiếng đá cứng.
- **Radar GPR (`Q`):** Xung `sine` `70ms`, tần số tăng từ `520Hz` (xa) lên `1320Hz` (rất gần Rương) kèm lặp nhịp nhanh dần.
- **Xu Vàng Cổ rơi:** Arpeggio `sine` 2 nốt cực ngắn (`1318Hz` → `1760Hz`, `120ms`) tạo tiếng *leng keng* gây nghiện.
- *(Mẹo chống lỗi trình duyệt)*: Luôn gọi `audioCtx.resume()` bên trong event click đầu tiên của người dùng và thêm pitch jitter ngẫu nhiên `±6%` mỗi nhát bổ để không bị nghe như tiếng máy lặp đơn điệu.

---

## Skill 6: React Three Fiber + Zustand Zero-Lag Bridge

**Mục tiêu:** Giữ khung hình mượt 60 FPS khi kết hợp React HUD, 48 chunk 3D và hiệu ứng hạt.

### Quy tắc bắt buộc
1. **Transient Event Queue (`worldRuntime.ts`):**
   - `miningEngine` không đẩy mảng particle vào Zustand. Thay vào đó đẩy struct nhẹ `{ pos, color, count, isSpark }` vào `worldRuntime.fxQueue[]`.
   - `DigParticles.tsx` đọc & xóa sạch `fxQueue` mỗi frame trong `useFrame`, cập nhật trực tiếp 1 `THREE.InstancedMesh` tối đa `300` hạt (mảnh vỡ + tia lửa) → **1 draw call duy nhất, 0 React re-render!**
2. **Zustand Atomic Selectors:**
   - Luôn chọn đúng field cần thiết: `const battery = useGameStore((s) => s.equipment.flashlightBattery);` — tuyệt đối tránh `const state = useGameStore()` ở component HUD cha.
3. **Selective Bloom tiết kiệm GPU:**
   - Chỉ gắn `emissive` intensity `> 1.0` (`toneMapped={false}`) cho: vân sáng Đá Phong Ấn, viền cảnh báo Buffer Rương, Đèn Cắm Hang, Decal Bình Sơn và Hiện vật Hạng S trong Bảo tàng. Dùng `luminanceThreshold={1.0}` và `mipmapBlur` trên `<Bloom />`.

---

## Skill 7: Cloudflare Workers + D1 + Durable Objects Co-op Sync (Milestone M5)

**Mục tiêu:** Cho phép 2–4 người đào chung 1 hầm Smooth Voxel qua Internet với băng thông cực thấp và không tranh giành Rương.

### Kiến trúc đồng bộ chuẩn
1. **Deterministic World + Compact `WorldOp`:**
   - Phòng Co-op chỉ lưu `{ chapterId, siteSeed, seq, ops: WorldOp[] }`.
   - Mỗi thao tác đào chỉ tốn ~50 bytes JSON: `{ seq: 42, type: 'carve', x: 31.4, y: 28.1, z: 19.7, r: 1.15, maxRecLv: 3 }`.
   - Người chơi vào phòng sau nhận `{ chapterId, siteSeed, ops }` rồi replay `ops` trên `VoxelWorld` local trong `< 50ms` trước khi build chunk mesh.
2. **Đồng bộ vị trí & Instanced Chest Loot:**
   - Vị trí/góc nhìn đồng đội gửi qua WebSocket tần suất `15–20 Hz`, client nội suy mượt `lerp/slerp`.
   - Trạng thái Rương (`clayRemaining`, `integrity`, `bufferTriggered`, `extracted`) do `ExcavationRoomDO` quản lý tập trung. Ngay khi `clayRemaining <= 0` lần đầu, DO đặt `extracted = true` và broadcast `{ type: 'chest_award', chestId, tier, integrity, grade }` cho **toàn bộ thành viên trong phòng** → mỗi người tự cộng 1 bản Rương riêng vào Ba lô cá nhân!
3. **Cloud Save D1:**
   - Lưu snapshot `PlayerProgress` JSON vào bảng D1 `players` kèm `updated_at` (debounce 5 giây sau các sự kiện quan trọng: Mở Rương, Nâng cấp, Đổi Chương — không gọi API trên từng nhát cuốc).
