# GeoVault — Technical & Game Design Specification (FPS Smooth-Voxel Web 3D)

> **Thể loại:** First-Person (FPS) Smooth-Voxel Excavation, Relic Chest Hunting & 3D Museum Builder  
> **Cảm hứng gameplay:** *Brilliantcrypto* (FPS đào đá theo độ cứng, Radar, Độ bền Cuốc, Ánh sáng hầm tối) × *Khảo cổ Lịch sử Việt Nam* (3 Chương · 24 Cổ Vật · Bảo Tàng 3D)  
> **Nền tảng:** Web Browser 60 FPS (Three.js / WebGL2, Zero External 3D Assets, 100% Procedural Geometry + `CanvasTexture`)

---

## 1. Kiến Trúc Cốt Lõi & Trải Nghiệm FPS Smooth Voxel

### 1.1. Không gian chơi 3D (Site Surface Camp + Underground Smooth Voxel Mine)
Mỗi bản đồ di chỉ có 2 vùng liền mạch:
1. **Khu Trại Căn Cứ bề mặt (Surface Base Camp):** Bãi đất lộ thiên quanh cửa hầm có:
   - **Bàn Giám Định & Mở Rương** (Unboxing UI + Thẻ Bách Khoa Sử Học)
   - **Xưởng Rèn & Cửa Hàng Thực Địa** (Sửa cuốc, nâng cấp Cuốc/Bay-Chổi/Radar/Đèn pin/Ba lô, mua vật tư tiêu hao)
   - **Bàn Tư Liệu & Đố Nhanh** (Tùy chọn đọc sử liệu / trả lời câu hỏi nhận `KP` + Tọa độ gợi ý Rương Hiếm)
   - **Bảo Tàng Cá Nhân 3D** (3 sảnh trưng bày 24 bục kính, người chơi đi bộ FPS tự do tham quan)
   - **Bảng Chọn Chương / Nút "Mở Khu Khai Quật Mới"** (tạo procedural seed mới)
2. **Mạng Lưới Địa Đạo Ngầm (Smooth Voxel Volume):**
   - Khối lưới scalar field **`64 × 48 × 64`** (`196,608` mẫu lưới, độ phân giải `1.0m / voxel`), chia thành **`4 × 3 × 4 = 48` chunk**, mỗi chunk **`16 × 16 × 16`**.
   - Dùng thuật toán **Marching Cubes** tạo bề mặt đá gồ ghề tự nhiên (iso-level `0.5`).
   - Có sẵn 1–2 đường hầm/giếng lộ thiên nối từ Trại Căn Cứ xuống tầng 1–2 để người chơi tiến nhanh xuống lòng đất.

### 1.2. Hệ thống Phím Điều Khiển FPS (Zero Keybinding Conflicts)
| Phím | Hành động | Ghi chú |
| :---: | :--- | :--- |
| `W A S D` | Di chuyển 4 hướng | Chuột (Pointer Lock) xoay góc nhìn FPS 360° |
| `Space` | Nhảy / Leo thang lên | Auto-step qua bậc đá thấp `<= 0.6m` |
| `Shift` | Chạy nhẹ | Giảm tốc khi leo thang hoặc đang giữ Bay–Chổi |
| `Chuột Trái` | Dùng công cụ đang chọn | Giữ để bổ Cuốc liên tục hoặc gọt bằng Bay–Chổi |
| `1` | **Cuốc Địa Chất** (`pickaxe`) | Công cụ đào chính |
| `2` | **Bộ Bay & Chổi** (`trowel_brush`) | Gọt lớp *Đất sét bảo quản* quanh Rương |
| `Q` | **Máy Dò Radar — GPR** (`radar`) | Bấm phát xung quét 3D + tiếng *bíp* theo khoảng cách |
| `E` | **Đèn Pin / Tương tác** | Nhấn `E` khi nhìn vào Bàn/Bục kính để tương tác; ở trong hầm nhấn `E` bật/tắt Đèn Pin |
| `F` | **Thang Dây** (`ladder`) | Bấm đặt dọc mặt vách đá; nhìn vào thang bấm `X` hoặc giữ `F` để thu hồi |
| `T` | **Đèn Cắm Hang** (`illuminator`) | Cắm nguồn sáng vĩnh viễn lên mặt đá |
| `R` | **Bình Sơn Đánh Dấu** (`spray_paint`) | Xịt ký hiệu phát sáng (`→`, `X`, `★`); cuộn chuột/bấm `Tab` đổi biểu tượng & màu |
| `G` | **Thuốc Nổ Vi Mô** (`bomb`) | Gắn tường đá, đếm ngược `2.5s` nổ cầu (`Tab` đổi Thuốc Nổ Thường / Bom Địa Chấn) |
| `B` | **Dùng Pin Dự Phòng** (`battery_pack`) | Nạp ngay `+50%` Pin Đèn Pin |
| `H` | **Rút Lui Khẩn Cấp về Trại** | Giữ `1.5s` dịch chuyển an toàn về Trại (giữ nguyên Rương & Xu) |

---

## 2. Bảng Phân Tầng Địa Chất, Công Thức Đào & Trang Bị

### 2.1. Đặc tính 4 Tầng Độ Cứng + Lớp Bảo Quản + Đá Gốc
| `StratumId` | Tên tiếng Việt | Màu chủ đạo | Độ cứng (`hardness`) | Cấp Cuốc đề xuất (`recLv`) | Tia lửa (`spark`) | Rơi thưởng & Rương |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `alluvial_sand` | **Đất bồi & Cát phủ** | `#D4A359` | `20` | `1` | `false` | Xu Vàng Cổ, Mảnh Gốm Vụn |
| `rammed_earth` | **Đất nện & Gạch vỡ** | `#8B4513` | `65` | `2` | `false` | Xu cổ, Mảnh bia ký, **Rương Thường** |
| `ancient_limestone` | **Đá vôi & Đá ong cổ** | `#78716C` | `160` | `3` | `true` | Khoáng sản cổ, **Rương Hiếm** |
| `sealed_monolith` | **Đá Phong Ấn Cổ** | `#CBD5E1` + vân `#7DD3FC` | `420` | `4` | `true` *(mạnh)* | **Rương Hoàng Gia** (Sử Thi / Huyền Thoại) |
| `preservation_clay` | **Đất sét bảo quản** | `#64748B` + ánh `#FACC15` | `30` | Bay–Chổi | `false` | Lớp vỏ `r=1.2m` bọc mọi Rương Cổ Vật |
| `bedrock` | **Đá gốc nguyên sinh** | `#1C1917` | `Infinity` | — | `true` | Đáy bản đồ (không phá được) |

### 2.2. Công thức Sát thương, Thời gian Vỡ & Độ Bền Cuốc (Khớp 100%)
- **Hệ số phạt vượt cấp (`getHardnessPenalty(pickLv, recLv)`):**
  - `pickLv >= recLv` → `1.00`
  - `pickLv === recLv - 1` → `0.75`
  - `pickLv === recLv - 2` → `0.55`
  - `pickLv <= recLv - 3` → `0.40`
- **Sát thương mỗi nhát bổ:**
  $$\text{DamagePerSwing} = \text{pickaxe.power} \times \text{getHardnessPenalty}(\text{pickLv}, \text{recLv})$$
- **Số nhát nguyên để khoét 1 hốc (`r = 1.15m`) và thời gian đào:**
  $$\text{SwingsNeeded} = \left\lceil \frac{\text{stratum.hardness}}{\text{DamagePerSwing}} \right\rceil, \qquad \text{TimeSec} = \frac{\text{SwingsNeeded}}{\text{pickaxe.swingSpeed}}$$
- **Hao mòn Độ bền mỗi nhát bổ:**
  $$\text{WearPerSwing} = \frac{\text{pickLv} < \text{recLv} \ ? \ 1.5 : 1.0}{1 + (\text{pickaxe.fortune} - 1) \times 0.35}$$

### 2.3. Bảng 5 Cấp Cuốc Địa Chất & Thời Gian Thực Chiến
| Cấp | Tên Cuốc | `Power` | `Speed` (nhát/s) | `MaxDur` | `Fortune` | Giá nâng (`RF`) | Đất bồi (`20`) | Đất nện (`65`) | Đá vôi (`160`) | Đá Phong Ấn (`420`) |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Lv.1** | Cuốc Sắt Thực Địa | `25` | `1.6` | `100` | `1.00×` | Miễn phí | 1 nhát (`0.63s`) | 4 nhát (`2.50s`) | 12 nhát (`7.50s`) | 42 nhát (`26.25s`) |
| **Lv.2** | Cuốc Đồng Thau | `48` | `1.8` | `180` | `1.15×` | `300 RF` | 1 nhát (`0.56s`) | 2 nhát (`1.11s`) | 5 nhát (`2.78s`) | 16 nhát (`8.89s`) |
| **Lv.3** | Cuốc Thép Rèn | `90` | `2.0` | `280` | `1.35×` | `900 RF` | 1 nhát (`0.50s`) | 1 nhát (`0.50s`) | 2 nhát (`1.00s`) | 7 nhát (`3.50s`) |
| **Lv.4** | Cuốc Hợp Kim Titan | `160` | `2.3` | `420` | `1.60×` | `2,200 RF` | 1 nhát (`0.43s`) | 1 nhát (`0.43s`) | 1 nhát (`0.43s`) | 3 nhát (`1.30s`) |
| **Lv.5** | Cuốc Kim Cương Khảo Cổ | `260` | `2.6` | `650` | `2.00×` | `5,000 RF` | 1 nhát (`0.38s`) | 1 nhát (`0.38s`) | 1 nhát (`0.38s`) | 2 nhát (`0.77s`) |

*(Chi phí sửa Cuốc tại Trại: `0.4 RF` cho mỗi điểm độ bền bị mất — đảm bảo chuyến đi luôn có lãi nếu biết quản lý công cụ).*

### 2.4. Bảng Nâng Cấp Radar, Đèn Pin, Bay–Chổi & Ba Lô
| Cấp | Radar GPR (`scanRadius` / tính năng) | Đèn Pin (`durationSec` / `rangeM`) | Bay–Chổi (`cleanSec`) | Ba Lô (`chestSlots`) |
| :---: | :--- | :--- | :---: | :---: |
| **Lv.1** | `6m` · Tín hiệu sóng âm + tiếng bíp | `240s` (4 phút) · `8m` | `3.0s` | `3 Rương` |
| **Lv.2** | `10m` · Hiện mũi tên hướng tương đối | `360s` (6 phút) · `11m` | `2.4s` | `4 Rương` |
| **Lv.3** | `15m` · Hiện khoảng cách chính xác (m) | `480s` (8 phút) · `14m` | `1.9s` | `5 Rương` |
| **Lv.4** | `22m` · Phân màu bậc Rương (Trắng/Xanh/Vàng) | `600s` (10 phút) · `17m` | `1.5s` | `6 Rương` |
| **Lv.5** | `30m` · Quét xuyên hình khối Rương 3D mờ | `720s` (12 phút) · `20m` | `1.1s` | `8 Rương` |

### 2.5. Bảng Vật Tư Tiêu Hao (Cửa hàng tại Trại)
| Vật phẩm | Giá (`RF`) | Chức năng & Thông số |
| :--- | :---: | :--- |
| **Pin Dự Phòng** (`battery_pack`) | `35 RF` | Nạp `+50%` Pin Đèn Pin ngay lập tức trong hầm |
| **Đèn Cắm Hang** (`illuminator`) | `40 RF` | Cắm vĩnh viễn lên mặt hang, phát sáng bán kính `7m` (lan qua voxel lightmap, không tốn GPU shadow!) |
| **Thang Dây** (`ladder`) | `25 RF` | Đặt 1 đoạn thang cao `3m` dọc mặt vách đá (có thể tháo thu hồi vào túi) |
| **Bình Sơn Đánh Dấu** (`spray_paint`) | `30 RF` | Mỗi bình xịt được `12` ký hiệu phát sáng (`→`, `X`, `★`) gắn decal lên mặt lưới đá |
| **Thuốc Nổ Thường** (`bomb_standard`) | `80 RF` | Nổ cầu `r = 2.6m` sau `2.5s`, phá Đất bồi / Đất nện / Đá vôi (không phá Đá Phong Ấn) |
| **Bom Địa Chấn** (`bomb_seismic`) | `180 RF` | Nổ cầu `r = 3.0m` sau `2.5s`, phá xuyên cả **Đá Phong Ấn** *(cảnh báo: `-40% Integrity` nếu cách Rương `< 3.5m`)* |

---

## 3. Cơ Chế Rơi Thưởng, Rương Cổ Vật & Bảo Tàng 3D

### 3.1. Rơi Thưởng Ngẫu Nhiên Khi Đào Thường (Lucky Micro-Drops)
Mỗi lần khoét vỡ 1 hốc đất đá (`carve`), động cơ tung xác suất:
- **Xu Vàng Cổ:** Tỷ lệ cơ bản `18% × pickaxe.fortune` → rơi `+8` đến `+45 RF` (tăng theo tầng địa chất & Chương).
- **Mảnh Cổ Đại:** Tỷ lệ cơ bản `7% × pickaxe.fortune` → rơi `+25` đến `+90 RF` và `20%` cơ hội kèm `+2 KP`.

### 3.2. Ba Bậc Rương Cổ Vật, Buffer An Toàn & Bảng Xác Suất Mở Rương
- **Buffer An Toàn & Integrity (`20% – 100%`):**
  - Mỗi Rương có thuộc tính `bufferTriggered: boolean = false` và `integrity: number = 100`.
  - Lần đầu Cuốc va chạm lớp `preservation_clay` quanh Rương → đặt `bufferTriggered = true`, không trừ `integrity`, phát tiếng *bụp* mềm + highlight viền vàng + cảnh báo HUD.
  - Bổ Cuốc tiếp khi `bufferTriggered === true`: `integrity = Math.max(20, integrity - 20)`.
  - Nổ Thuốc nổ cách tâm Rương `<= 3.5m`: `integrity = Math.max(20, integrity - 40)`.
  - Dùng **Bay & Chổi (`[2]`)**: giảm tiến độ lớp sét `clayRemaining` từ `100 → 0` theo `cleanSec`; khi về `0` Rương rơi vào Ba lô với đúng `integrity` hiện tại.
- **Quy đổi `Integrity` → Hạng (`QualityGrade`):**
  - `>= 90` → **Hạng S** (`kpMultiplier = 1.0`, `rarityBoost = +15%` dồn sang bậc cao hơn)
  - `60 – 89` → **Hạng A** (`kpMultiplier = 0.8`, `rarityBoost = 0%`)
  - `20 – 59` → **Hạng B** (`kpMultiplier = 0.5`, `rarityBoost = -15%` giảm bậc cao)
- **Tỷ lệ độ hiếm chuẩn theo Bậc Rương (ở Hạng A — chưa cộng `rarityBoost`):**
  - **Rương Thường (`common_chest`):** 60% Phổ thông · 32% Hiếm · 7% Sử Thi · 1% Huyền Thoại
  - **Rương Hiếm (`rare_chest`):** 15% Phổ thông · 52% Hiếm · 26% Sử Thi · 7% Huyền Thoại
  - **Rương Hoàng Gia (`royal_chest`):** 0% Phổ thông · 20% Hiếm · 48% Sử Thi · 32% Huyền Thoại
- **Thưởng `KP` lần đầu & Xử lý Trùng lặp:**
  - Cổ vật mới: Phổ thông `+25 KP` · Hiếm `+50 KP` · Sử Thi `+95 KP` · Huyền Thoại `+180 KP` (nhân `kpMultiplier`).
  - Cổ vật trùng nhưng **Hạng mới > Hạng cũ**: nâng cấp hiện vật trong Bảo tàng + thưởng phần chênh `KP`.
  - Cổ vật trùng và **Hạng mới <= Hạng cũ**: quy đổi `RF` (Phổ thông `+120 RF`, Hiếm `+260 RF`, Sử Thi `+520 RF`, Huyền Thoại `+1,100 RF`).

---

## 4. Tech Stack & Kiến Trúc 3-Track (Đạt Cứng 60 FPS WebGL2)

### 4.1. Tech Stack
- **Frontend:** React 18+ + TypeScript (`strict: true`) + Vite + Tailwind CSS
- **State:** Zustand (tiến trình, kho đồ, nâng cấp, Bảo tàng, trạng thái trại) + **TypedArray Voxel Store** ngoài React state (`Float32Array` density, `Uint8Array` material, `Uint8Array` voxelLight) để tránh re-render React khi đào.
- **3D Engine:** Three.js (`@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing` Selective Bloom cho Đá Phong Ấn, Rương & Hiện vật Hạng S).
- **Audio:** Web Audio API procedural — tổng hợp âm thanh phân biệt 4 tầng đất đá (*xột xoạt* Đất bồi, *bụp* Đất nện, *cốc* Đá vôi, *KENG!* kim loại Đá Phong Ấn), tiếng *bụp* mềm Buffer đất sét, tiếng chổi quét, tiếng *bíp* Radar và tiếng *leng keng* Xu cổ.
- **Backend / Co-op (M5):** Cloudflare Workers + D1 (lưu hồ sơ, Bảo tàng 3D, bảng xếp hạng) + Durable Objects (phòng Co-op 2–4 người, đồng bộ carve events + Instanced Chest Loot).

### 4.2. Nguyên tắc Tách biệt 3 Làn (3-Track)
1. **Track A — Pure Voxel & Game Engine (`src/engine/`, `src/store/`, `src/data/`):**
   - **Tuyệt đối không import `three` hoặc DOM.** Có thể unit test độc lập bằng Vitest.
   - Chứa: `voxelWorld.ts` (chunk `16³` density/material/light), `marchingCubes.ts` (xuất raw `Float32Array` positions/normals/colors cho từng chunk), `siteGenerator.ts` (3D simplex/value noise sinh hang tự nhiên + 4 tầng + rải Rương có kiểm tra khoảng cách), `miningEngine.ts`, `chestEngine.ts`, `fpsPhysics.ts`.
2. **Track B — 3D FPS Renderer (`src/scene/`):**
   - Chứa: `VoxelChunkMesh.tsx` (cập nhật `BufferGeometry` chunk dirty `< 3ms`), `FirstPersonRig.tsx` (camera Pointer Lock + tay cầm 3D procedural cho Cuốc 5 cấp, Bay–Chổi, Đèn Pin, Radar), `PlacedEntities.tsx` (Rương chôn trong tường, Đèn cắm hang, Thang dây, Decal Bình sơn, Bom đang đếm ngược), `CampAndMuseumScene.tsx` (Trại Căn Cứ + Bảo Tàng 3D 3 sảnh + 24 model 3D procedural), `DigParticles.tsx` (`InstancedMesh` mảnh đất đá & tia lửa).
3. **Track C — HUD, Trại & Bách Khoa UI (`src/ui/`):**
   - Chứa: `ExplorerHud.tsx` (tâm ngắm đổi trạng thái theo vật liệu + thanh HP hốc đá, thanh Độ bền Cuốc, thanh Pin Đèn Pin, thanh Hotbar 1/2/Q/E/F/T/R/G/B/H, chỉ báo Radar, thông báo Xu rơi & Cảnh báo Buffer Đất sét), `CampModals.tsx` (Mở Rương Unboxing Animation, Thẻ Bách Khoa Sử Học, Xưởng Rèn & Cửa hàng, Bàn Tư Liệu & Đố Nhanh, Chọn Chương / Mở Khu Khai Quật Mới).

---

## 5. Data Contracts Cốt Lõi (`src/types/game.ts`)

```ts
export type StratumId =
  | 'air'
  | 'alluvial_sand'     // Tầng 1: Đất bồi & Cát phủ (hardness 20)
  | 'rammed_earth'      // Tầng 2: Đất nện & Gạch vỡ (hardness 65)
  | 'ancient_limestone' // Tầng 3: Đá vôi & Đá ong cổ (hardness 160)
  | 'sealed_monolith'   // Tầng 4: Đá Phong Ấn Cổ (hardness 420)
  | 'preservation_clay' // Lớp vỏ bọc Rương (hardness 30 - Bay & Chổi)
  | 'bedrock';          // Đáy bản đồ (không phá được)

export type ChapterId = 'dong_son' | 'cham_pa' | 'imperial_citadel';
export type ChestTier = 'common_chest' | 'rare_chest' | 'royal_chest';
export type ArtifactRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type QualityGrade = 'S' | 'A' | 'B';

export type ActiveToolId =
  | 'pickaxe'
  | 'trowel_brush'
  | 'radar'
  | 'ladder'
  | 'illuminator'
  | 'spray_paint'
  | 'bomb';

export interface BuriedChest {
  id: string;
  tier: ChestTier;
  position: [number, number, number];
  clayRemaining: number;     // 100 -> 0 khi gọt bằng Bay & Chổi
  integrity: number;         // 20 -> 100
  bufferTriggered: boolean;  // Nhát cuốc đầu chỉ cảnh báo, không trừ integrity
  extracted: boolean;
}

export interface UnopenedChestItem {
  uid: string;
  chapterId: ChapterId;
  tier: ChestTier;
  integrity: number;
  grade: QualityGrade;
}

export interface ArtifactDef {
  id: string;
  chapterId: ChapterId;
  nameVi: string;
  rarity: ArtifactRarity;
  eraVi: string;             // VD: "Thế kỷ VII–I TCN (Văn hóa Đông Sơn)"
  materialVi: string;        // VD: "Đồng thau đúc khuôn hai mang"
  summaryVi: string;         // 3–4 dòng sử học ngắn gọn, chuẩn xác
  baseKp: number;
  duplicateRf: number;
  meshKind: string;          // Khóa dựng procedural 3D mesh trong Bảo tàng
}

export interface MuseumEntry {
  artifactId: string;
  bestGrade: QualityGrade;
  discoveredCount: number;
  firstFoundAt: number;
}

export interface EquipmentState {
  pickaxeLevel: 1 | 2 | 3 | 4 | 5;
  pickaxeDurability: number;
  trowelLevel: 1 | 2 | 3 | 4 | 5;
  radarLevel: 1 | 2 | 3 | 4 | 5;
  flashlightLevel: 1 | 2 | 3 | 4 | 5;
  flashlightBattery: number; // 0..100
  flashlightOn: boolean;
  backpackLevel: 1 | 2 | 3 | 4 | 5;
}

export interface ConsumablesInventory {
  battery_pack: number;
  illuminator: number;
  ladder: number;
  spray_paint_charges: number;
  bomb_standard: number;
  bomb_seismic: number;
}

export interface PlayerProgress {
  rf: number;                // Ngân Sách / Xu Vàng Cổ
  kp: number;                // Điểm Tri Thức
  unlockedChapters: ChapterId[];
  currentChapter: ChapterId;
  currentSiteSeed: number;
  equipment: EquipmentState;
  consumables: ConsumablesInventory;
  chestBag: UnopenedChestItem[];
  museum: Record<string, MuseumEntry>;
  hintedChestId: string | null; // Tọa độ gợi ý từ Bàn Tư Liệu
}
```
