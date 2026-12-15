<div align="center">

<img src="public/images/landing/hero-sanctuary-gate.jpg" alt="GeoVault — Kho Tàng Địa Tầng Key Art" width="100%" />

# 🏛️ GEOVAULT — Kho Tàng Địa Tầng

**Game Web 3D Khảo Cổ Học Góc Nhìn Thứ Nhất (FPS Smooth Voxel · Marching Cubes) & Đại Bảo Tàng 24 Cổ Vật Lịch Sử Việt Nam**

[![Live Demo](https://img.shields.io/badge/▶_CHƠI_DEMO_TRỰC_TIẾP-Cloudflare_Workers-F59E0B?style=for-the-badge&logo=cloudflare&logoColor=white)](https://geovault.geovault-worker.workers.dev)
[![Tests](https://img.shields.io/badge/Vitest-115%2F115_Passed-10B981?style=for-the-badge&logo=vitest&logoColor=white)](#8-chỉ-số-kỹ-thuật--kiểm-thử)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict_0_Errors-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](#8-chỉ-số-kỹ-thuật--kiểm-thử)
[![3D Engine](https://img.shields.io/badge/Three.js_%2B_R3F-Smooth_Voxel_60_FPS-D4A359?style=for-the-badge&logo=threedotjs&logoColor=white)](#4-kiến-trúc-hệ-thống-3-track--full-stack)
[![Mobile](https://img.shields.io/badge/Mobile-Auto_Landscape_%2B_Touch-2DD4BF?style=for-the-badge)](#6-hướng-dẫn-điều-khiển-pc--mobile)

[**▶ Chơi Live Demo**](https://geovault.geovault-worker.workers.dev) · [**🎬 Kịch Bản Demo 5 Phút**](#-1-kịch-bản-demo-full-5-phút) · [**🏺 3 Chương Di Chỉ**](#-2-3-chương-di-chỉ--24-cổ-vật-việt-nam) · [**✨ Tính Năng Cốt Lõi**](#-3-tính-năng-cốt-lõi) · [**🏗️ Kiến Trúc**](#-4-kiến-trúc-hệ-thống-3-track--full-stack) · [**⚙️ Cài Đặt & Deploy**](#-7-cài-đặt-chạy-local--deploy-cloudflare)

</div>

---

## Tổng Quan

**GeoVault (Kho Tàng Địa Tầng)** là ứng dụng web game 3D chạy trực tiếp trên trình duyệt (PC & Điện thoại), kết hợp cơ chế đào địa đạo xúc giác **Smooth Voxel (Marching Cubes)** tự do theo thời gian thực với hành trình tìm kiếm, bảo quản và phục dựng **24 Cổ Vật Lịch Sử Việt Nam** xuyên suốt 2.700 năm lịch sử qua 3 thời kỳ: **Văn Lang – Đông Sơn**, **Kinh Thành Chăm Pa**, và **Hoàng Thành Cố Đô**.

- **100% Gameplay & Giáo Dục Văn Hóa Thuần Túy:** Hệ thống kinh tế khép kín bằng Ngân sách Khảo cổ (`RF`) và Điểm Tri Thức (`KP`) — không Web3, không Crypto/NFT.
- **Full-Stack Serverless trên 1 Cloudflare Worker duy nhất:** Tích hợp sẵn giao diện tĩnh (`dist/`), hệ thống Tài khoản + Cloud Save + Bảng Xếp Hạng (**Cloudflare D1**) và **Co-op 2–4 người thời gian thực** (**SQLite Durable Objects** + WebSocket Hibernation) trên cùng một tên miền.
- **Chơi Solo 100% Offline-Ready:** Tự động lưu tiến trình cô lập theo tài khoản qua `localStorage` và đồng bộ lên Cloud khi đăng nhập.

---

## 🎬 1. Kịch Bản Demo Full (5 Phút)

> **Link Demo Live:** **[https://geovault.geovault-worker.workers.dev](https://geovault.geovault-worker.workers.dev)**  
> *(Hỗ trợ tốt nhất trên Chrome / Edge / Safari mới nhất trên máy tính hoặc xoay ngang trên điện thoại).*

| Thời gian | Màn hình / Chức năng | Thao tác trình diễn nổi bật |
| :--- | :--- | :--- |
| **0:00 – 0:45** | **Trang Chủ Điện Ảnh (4 Màn)** & **Cổng Đền 2.8s** | Cuộn qua 4 màn (*I Cổng Đền → II 3 Di Chỉ → III Thực Địa → IV Xuống Hầm*), bấm bất kỳ nút nào hoặc biểu tượng loa trên Navbar để nghe **nhạc nền Acoustic Việt Nam**. Bấm **Đăng nhập / Đăng ký** (lưu thật trên Cloudflare D1) hoặc **Chơi Ngay (Khách)** để xem **Màn Khai Mở Cổng Đền 2.8s** tách đôi cánh cửa đá Obsidian kèm tiếng chuông đồng. |
| **0:45 – 1:30** | **Sảnh Chính 3D** & **3 Tuyệt Tác Biểu Tượng** | Chuyển qua lại 3 Chương (*Đông Sơn · Chăm Pa · Hoàng Thành*) để xem nền 5 lớp + đèn đuốc bám chuột đổi mượt và **kéo xoay 360° cả đáy lẫn đỉnh** 3 tuyệt tác 3D dưới cột sáng trần: *Trống Đồng Ngọc Lũ*, *Vương Miện Vàng Chăm Pa*, và *Ấn Vàng Hoàng Đế Chi Bảo* (có mặt đáy khắc chữ triện `皇帝之寶`). |
| **1:30 – 3:15** | **Thực Địa 3D & Đảo Test Sandbox** | Bấm **Đảo Test Sandbox** (hoặc **KHAI QUẬT NGAY →** để vào đảo thật). Đảo Test có sẵn **4 cửa hang × 4 tầng đất đá**, **4 rương mẫu** và thanh công cụ thử nghiệm nhanh (đổi cấp Cuốc Lv.1–5, thêm Bom/Đèn/Thang miễn phí, không ảnh hưởng save thật):<br>• Nhấn **`Q`** nghe nhịp **Radar Nóng–Lạnh** (`pip-pip` tăng tốc dần khi tới gần rương, vòng sóng 3D quanh chân, không X-ray).<br>• Cầm **Cuốc (`[1]`)** đào xuyên **Đất Bồi → Đất Nện → Đá Vôi → Đá Phong Ấn** (xem mạng vết nứt đá 4 giai đoạn & địa hình Smooth Voxel vỡ tự nhiên).<br>• Bật **Đèn Pin (`[E]`)**, cắm **Đèn Hang (`[T]`)** chiếu sáng bằng BFS Voxel Lightmap, đặt **Thang Dây (`[F]`)**, kích nổ **Bom Địa Chấn (`[G]`)** phá Đá Cấp 4.<br>• Khi chạm lớp **Đất Sét bảo quản**, đổi sang **Bay & Chổi (`[2]`)** gọt nhẹ tay để thu hoạch Rương giữ nguyên vẹn **100% (Hạng S)**. |
| **3:15 – 4:05** | **Tổng Kết, Kho Mở Rương 360° & Xưởng Rèn** | Giữ **`H` (1.5s)** rút về Trại → về Sảnh Chính xem **Bảng Tổng Kết Chuyến Khai Quật**. Vào **Kho & Xưởng Rèn**: mở Rương cổ vật xoay 3D nhận thưởng `RF` / `KP`, rèn nâng cấp **5 trang bị chuyên dụng** (`Lv.1 → Lv.5`) và tiếp tế vật tư thực địa. |
| **4:05 – 5:00** | **Bảo Tàng 3D, Biên Niên Sử, Phòng Thu & Co-op / Mobile** | • Vào **Bảo Tàng & Sử Liệu**: chuyển tab **Biên Niên Sử** đọc thử **24 câu chuyện lịch sử 3 hồi** kèm nút **Nghe thuyết minh tiếng Việt (`vi-VN`)** tự động hạ nhạc nền; thử trả lời **18 câu đố sử liệu** nhận `+KP`.<br>• Vào **Đại Bảo Tàng 3D**: đi bộ FPS tham quan 3 Sảnh triển lãm (24 bục kính, Selective Bloom Hạng S).<br>• Mở **Phòng Thu Di Sản** (biểu tượng sóng âm trên header) nghe 5 bản phối Acoustic FluidSynth, mix 4 lớp nhạc cụ trực tiếp hoặc xuất file `.wav`.<br>• Mở **Phòng Co-op** tạo mã phòng 6 ký tự mời 2–4 người cùng đào đồng bộ thời gian thực, hoặc mở link live trên điện thoại để trình diễn **tự xoay ngang + Joystick kép**. |

---

## 🏺 2. 3 Chương Di Chỉ & 24 Cổ Vật Việt Nam

<table>
  <tr>
    <td width="33%" valign="top">
      <img src="public/images/landing/chapter-dong-son.jpg" alt="Văn Lang – Đông Sơn" width="100%" />
      <h4>Chương I · Văn Lang – Đông Sơn</h4>
      <sub><i>Châu thổ Sông Hồng · Thế kỷ VII TCN – I SCN</i></sub>
      <p>Địa hình đồi đất cổ với các nhánh hầm phù sa dẫn sâu tới tầng đồng thau. Cổ vật tiêu biểu: <b>Trống Đồng Ngọc Lũ</b>, Thạp Đồng Đào Thịnh, Dao Găm Cán Tượng Người...</p>
    </td>
    <td width="33%" valign="top">
      <img src="public/images/landing/chapter-cham-pa.jpg" alt="Kinh Thành Chăm Pa" width="100%" />
      <h4>Chương II · Kinh Thành Chăm Pa</h4>
      <sub><i>Thánh địa Mỹ Sơn & Thương cảng Cổ · Thế kỷ II – XV</i></sub>
      <p>Khu di chỉ gạch nung đỏ & sa thạch duyên hải miền Trung. Cổ vật tiêu biểu: <b>Vương Miện Vàng Chăm Pa</b>, Tượng Vũ Nữ Apsara, Đài Thờ Trà Kiệu...</p>
    </td>
    <td width="33%" valign="top">
      <img src="public/images/landing/chapter-imperial.jpg" alt="Hoàng Thành Cố Đô" width="100%" />
      <h4>Chương III · Hoàng Thành Cố Đô</h4>
      <sub><i>Thăng Long & Cố đô Huế · Thế kỷ XI – XIX</i></sub>
      <p>Tầng địa chất gạch cổ cấm thành & hầm báu vật triều đình. Cổ vật tiêu biểu: <b>Ấn Vàng Hoàng Đế Chi Bảo</b>, Bình Gốm Hoa Lam Chu Đậu, Tranh Cuộn Hoàng Triều...</p>
    </td>
  </tr>
</table>

---

## ✨ 3. Tính Năng Cốt Lõi

### ⛏️ Động Cơ Địa Hình Smooth Voxel & Địa Chất 4 Tầng
- **Marching Cubes `16×16×16` (lấy mẫu biên `17×17×17`):** Lưới thế giới `64×48×64` (48 chunks), không hở khe (0-seam), dùng scratch buffer tái sử dụng đạt tốc độ rebuild **`< 3 ms/chunk`** để duy trì 60 FPS ổn định.
- **Cấu trúc Hòn Đảo Địa Chất Chuẩn Mạch Hầm:** Sàn Đá Đen (`bedrock`) bất khả xâm phạm + toàn bộ vỏ sườn núi ngoài bọc **Đá Phong Ấn (Cấp 4)**; lộ ra **5 cửa mạch Đất Bồi (Cấp 1)** dẫn vào hệ thống đường hầm đan chéo cứng dần từ ngoài vào lõi (`Đất Bồi Lv.1 → Đất Nện Lv.2 → Đá Vôi Lv.3`), cùng các hốc **Rương Hoàng Gia** giấu kín sau vách Đá Phong Ấn.
- **Cơ chế Bảo Quản Cổ Vật 2 Bước:** Mỗi Rương được bọc vỏ **Đất Sét bảo quản**. Nhát cuốc đầu tiên chạm vỏ đất sét có **0 sát thương** kèm cảnh báo âm thanh để người chơi chuyển sang **Bay & Chổi (`[2]`)** bóc tách sạch đất sét, bảo toàn **100% độ nguyên vẹn** cho giám định **Hạng S**.
- **Ánh Sáng Hang Tối 60 FPS:** Dùng **BFS Voxel Lightmap** ghi thẳng vào vertex colors kết hợp **đúng 1 `SpotLight` động duy nhất** cho Đèn Pin trên tay (`0 <pointLight>` trong toàn bộ scene 3D).

### 📡 Radar Tự Dò "Nóng – Lạnh" & Bộ Dụng Cụ Thực Địa
- **Radar GPR Nóng–Lạnh thuần túy:** Không X-ray, không chấm tọa độ chỉ sẵn — người chơi lắng nghe nhịp xung âm thanh (`pip-pip`) và quan sát sóng Radar 3D quanh chân + đồng hồ khoảng cách để tự phán đoán hướng kho báu.
- **Bộ công cụ sinh tồn địa đạo:** **Cuốc (`Lv.1–5`)**, **Bay & Chổi (`Lv.1–5`)**, **Radar (`Lv.1–5`)**, **Đèn Pin (`Lv.1–5`) + Pin Dự Phòng**, **Ba-lô (`Lv.1–5`)**, **Thang Dây (`F`)**, **Đèn Cắm Hang (`T`)**, **Bình Sơn Đánh Dấu (`R`)**, **Thuốc Nổ Thường / Bom Địa Chấn (`G`)**, và **Rút lui khẩn cấp về Trại (`H`)**.

### 🎨 Đồ Họa 3D, 39 Model Blender `.glb` & 4 Preset Cài Đặt
- **Hybrid 3D Asset Pipeline:** Toàn bộ **39 file `.glb`** (24 Cổ vật, 7 Kiến trúc Đại Bảo Tàng, 3 bậc Rương, 5 Công cụ cầm tay) đều tối ưu **`< 2,500 tris` & `< 150 KB/file`** và đi qua `GlbWithFallback` kèm procedural fallback 100%.
- **Hiệu ứng WebGL2 cao cấp:** Mặt biển GLSL 2 lớp sóng + phản chiếu Fresnel (`IslandWater`), bụi khoáng bay dưới luồng Đèn Pin (`AmbientMotes`), bóng nắng mềm `PCFShadowMap`, và hệ thống hậu kỳ **4 Preset Đồ Họa (`Thấp / Trung bình / Cao / Cực đại / Tùy chỉnh`)** với `SafeColorGradeEffect` chống `NaN` trên bề mặt tối, `Bloom`, `Vignette`, `Render Scale 75%–200%` và thanh **GPU Telemetry** (`FPS · Draws · Tris · DPR`).

### 🎵 Nhạc Nền Acoustic Thu Âm Thật & Phòng Thu Di Sản (Sound Studio)
- **14 file âm thanh `.mp3` được master bằng FluidSynth 2.6 + MuseScore General SoundFont:** 5 bản nhạc nền riêng cho *Sảnh Chính, Đông Sơn, Chăm Pa, Hoàng Thành, Đại Bảo Tàng* (Grand Piano, Guitar dây nylon, Đàn Hạc, Sáo Gỗ, Marimba) + 1 âm không gian hang sâu + 8 SFX đặc trưng.
- **Tối ưu Web Audio Đa Nền Tảng:** Cơ chế mở khóa & tự phục hồi `AudioContext` (`suspended` + iOS `interrupted`, `navigator.audioSession.type = 'playback'`, `decodeAudioDataCompat`) đảm bảo hoạt động ổn định trên Desktop, iOS Safari và Android Chrome.
- **GeoVault Sound Studio:** Cho phép nghe thử từng bản phối, bật Sequencer 4 lớp nhạc cụ trực tiếp, điều chỉnh EQ/Reverb/Pitch và **xuất file `.wav` PCM 16-bit Stereo** ngay trên trình duyệt.

### 📖 Biên Niên Sử 24 Truyện 3 Hồi & Thuyết Minh Giọng Việt
- Mỗi trong 24 cổ vật đều có **Câu chuyện lịch sử 3 Hồi** (địa danh + tọa độ khai quật, trích dẫn sử liệu, chú giải khảo cổ) thưởng `+KP` khi đọc hoàn tất.
- Tích hợp **Trình đọc thuyết minh tiếng Việt** (`Web Speech vi-VN`) hỗ trợ Phát/Tạm dừng/Đổi tốc độ (`0.9×–1.15×`), tự chuyển hồi và tự động hạ nhẹ nhạc nền (*narration ducking*).

### 📱 Hỗ Trợ Mobile Xoay Ngang & Điều Khiển Cảm Ứng Kép
- PWA Manifest `orientation: "landscape"` + tự động kích hoạt Fullscreen & khóa xoay ngang khi vào game; có màn nhắc xoay ngang mượt mà nếu cầm dọc.
- **Điều khiển 2 ngón chuyên dụng:** Nửa trái là **Virtual Joystick** (tự động chạy nhanh khi đẩy hết hành trình), nửa phải vuốt xoay góc nhìn 360°, kết hợp cụm nút tác vụ (*Đào/Chải · Nhảy · Đèn/Mở · Radar · Giữ về Trại*) và thanh Hotbar chạm trực tiếp.

---

## 🏗️ 4. Kiến Trúc Hệ Thống 3-Track & Full-Stack

Dự án tuân thủ tuyệt đối **kỷ luật 3-Track** giúp toàn bộ lõi game (Track A) tách rời hoàn toàn khỏi WebGL/DOM và chạy unit test bằng Vitest trong vài giây:

```mermaid
flowchart LR
    subgraph Client["Frontend SPA (React 19 · Vite 8 · Three.js / R3F · Tailwind v4)"]
        A["Track A: Pure TS Engine & Stores<br/>src/types · src/data · src/engine · src/store<br/>(Marching Cubes, BFS Light, Physics, Economy)"]
        B["Track B: 3D Scene Pipeline<br/>src/scene/*<br/>(VoxelRenderer, HubShowcase3D, MuseumScene, Shaders)"]
        C["Track C: UI, HUD & Audio<br/>src/ui/* · src/audio/*<br/>(Landing, Hub, HUD, Chronicles, Sound Studio)"]
        A -->|"worldRuntime (Mutable TypedArrays)"| B
        A -->|"Zustand Atomic Selectors"| C
    end

    subgraph Edge["Cloudflare Workers (Single Unified Deployment)"]
        W["worker/src/index.ts<br/>ASSETS Static SPA + /api/* Router"]
        D1[("Cloudflare D1<br/>geovault-db (APAC)<br/>accounts · players · museum_entries")]
        DO["SQLite Durable Objects<br/>ExcavationRoomDO<br/>(Co-op 2-4 Players WebSocket)"]
        W --> D1
        W --> DO
    end

    Client <-->|"Same-Origin HTTPS / WSS"| W
```

### Cấu Trúc Thư Mục Chính

```text
GeoVault/
├── public/
│   ├── audio/               # 14 file MP3 mastered (5 BGM + 1 Ambience + 8 SFX) + manifest.json
│   ├── images/              # Key Art Trang Chủ, 3 Chương Di Chỉ & 3 Tranh nền Backdrop 16:9
│   ├── models/              # 39 model Blender .glb (< 150 KB/file) + manifest.json
│   └── manifest.webmanifest # Cấu hình PWA Fullscreen + Landscape cho Mobile
├── src/
│   ├── types/               # Data contracts chuẩn TypeScript strict
│   ├── data/                # 4 tầng địa chất, 3 chương, 24 cổ vật, 24 truyện 3 hồi, 18 đố sử liệu
│   ├── engine/              # Core thuần TS: voxelWorld, marchingCubes, siteGenerator, fpsPhysics,
│   │   └── __tests__/       # 16 bộ test Vitest (115 unit tests)
│   ├── store/               # worldRuntime (Float32Array/Uint8Array), useGameStore, authStore, settingsStore
│   ├── audio/               # soundSynth, musicEngine, storyNarrator, wavExporter
│   ├── net/                 # coopClient (WebSocket reconnect, Cloud Save debounce, 18 Hz pose sync)
│   ├── scene/               # GeoVaultCanvas, VoxelWorldRenderer, HubShowcase3D, MuseumScene, IslandWater...
│   ├── ui/                  # LandingPage, HubEntranceIntro, MainHubScreen, ExplorerHud, WarehouseView...
│   └── utils/               # mobileOrientation (Fullscreen + Screen Orientation Lock)
├── worker/
│   ├── src/index.ts         # Cloudflare Worker Entry (ASSETS + Auth + Cloud Save + Leaderboard + Rooms)
│   ├── src/ExcavationRoomDO.ts # Durable Object WebSocket Hibernation & Instanced Chest Loot
│   ├── schema.sql           # Schema D1 (players, museum_entries, accounts)
│   └── wrangler.jsonc       # Cấu hình triển khai Full-Stack + Observability
└── scripts/                 # Pipeline tự động hóa Blender (.glb) & FluidSynth (.mp3)
```

---

## 🔌 5. API & Co-op Endpoints (Cloudflare Production)

Mọi endpoint chạy đồng bộ cùng origin tại `https://geovault.geovault-worker.workers.dev`:

| Method / Giao thức | Endpoint | Chức năng |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Kiểm tra trạng thái Worker & kết nối D1 |
| `POST` | `/api/auth/register` | Đăng ký tài khoản khảo cổ (hash SHA-256) lưu vào D1 |
| `POST` | `/api/auth/login` | Đăng nhập & đồng bộ phiên người chơi |
| `GET` / `PUT` | `/api/profile/:playerId` | Đọc / Lưu Cloud Save (có bảo vệ xung đột `409 Conflict`) |
| `GET` | `/api/leaderboard` | Bảng xếp hạng nhà khảo cổ theo số Cổ vật & Điểm Tri Thức `KP` |
| `POST` | `/api/rooms` | Tạo phòng Co-op 2–4 người (trả mã phòng + Durable Object instance) |
| `WSS` | `/api/rooms/:code/ws` | Kênh WebSocket đồng bộ vị trí (18 Hz), đào Voxel (`WorldOp`) & Rương độc lập (**Instanced Chest Loot**) |

---

## 🎮 6. Hướng Dẫn Điều Khiển (PC & Mobile)

### Máy Tính (Chuột & Bàn Phím)

| Phím | Chức năng |
| :--- | :--- |
| `W` `A` `S` `D` / `Space` / `Shift` | Di chuyển / Nhảy / Chạy nhanh |
| `Chuột trái (LMB)` | Đào địa tầng bằng **Cuốc (`[1]`)** hoặc gọt vỏ Đất sét bằng **Bay & Chổi (`[2]`)** |
| `1` / `2` | Chuyển nhanh **Cuốc Khai Quật** / **Bay & Chổi** |
| `Q` | Bật/Tắt & Quét **Radar GPR Nóng–Lạnh** |
| `E` | Bật/Tắt **Đèn Pin** hoặc Tương tác Trạm Trại / Bục Bảo Tàng |
| `F` / `T` / `R` | Đặt **Thang Dây** / Cắm **Đèn Hang** / Xịt **Sơn Đánh Dấu** |
| `G` (`Tab` đổi loại) | Đặt **Thuốc Nổ Thường** hoặc **Bom Địa Chấn** |
| `B` | Dùng **Pin Dự Phòng** (`+50%` năng lượng Đèn Pin) |
| `H` *(giữ `1.5s`)* | Rút lui khẩn cấp về Trại Căn Cứ |
| `Esc` | Mở **Menu Tạm Dừng & Cài Đặt** (Âm thanh · Đồ họa · Điều khiển · Hồ sơ) |

### Điện Thoại (Tự Động Xoay Ngang · Cảm Ứng Đa Điểm)

- **Nửa trái màn hình:** Cần **Joystick ảo** (đẩy hết biên tự chạy nhanh).
- **Nửa phải màn hình:** Vuốt tự do để **xoay camera 360°**.
- **Cụm nút bên phải:** `ĐÀO / CHẢI / ĐẶT` · `NHẢY` · `ĐÈN / MỞ` · `RADAR` · `GIỮ VỀ TRẠI`.
- **Thanh dưới cùng:** Chạm trực tiếp vào từng ô Hotbar để đổi công cụ nhanh.

---

## ⚙️ 7. Cài Đặt, Chạy Local & Deploy Cloudflare

Yêu cầu **Node.js `>= 20`**.

### Chạy Frontend Local (Solo Offline)

```bash
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:5173`.

### Chạy Full-Stack Local (Frontend + Cloudflare Worker + D1 Local)

```powershell
cd worker
npm install
.\node_modules\.bin\wrangler.cmd d1 execute geovault-db --local --file=./schema.sql
cd ..
npm run cf:dev
```

### Kiểm Thử & Build Production

```bash
npm run typecheck   # tsc --noEmit (strict: true)
npm test            # vitest run (16 files / 115 tests)
npm run build       # Vite production build -> dist/
```

### Deploy Lên Cloudflare Production (1 Lệnh)

```powershell
# Đăng nhập Cloudflare (chỉ cần thực hiện 1 lần trên máy mới)
cd worker; .\node_modules\.bin\wrangler.cmd login; cd ..

# Build Frontend + Deploy trọn gói Static Assets + API + D1 + Durable Objects
npm run cf:deploy
```

> **Tự động Deploy qua GitHub (Cloudflare Workers Builds):** Trong Cloudflare Dashboard → **Workers & Pages → `geovault` → Settings → Builds & Deployments**, kết nối repo `truongvany/GeoVault`:
> - **Build command:** `npm install && npm run build && npm --prefix worker install`
> - **Deploy command:** `npm --prefix worker run deploy`
> - **Root directory:** `/`
> - Khi cập nhật schema SQL, chạy 1 lần: `npm --prefix worker run db:migrate:remote`

---

## 📊 8. Chỉ Số Kỹ Thuật & Kiểm Thử

| Hạng mục | Kết quả đã xác minh |
| :--- | :--- |
| **TypeScript (`strict: true`)** | `0` lỗi (`npm run typecheck`) |
| **Unit Tests (Track A & Audio)** | **`16/16` file · `115/115` tests PASS** (`npm test`) |
| **Tốc độ dựng lưới Marching Cubes** | **`< 3 ms / chunk`** (`17×17×17` seam-free sampling) |
| **Ngân sách Ánh sáng 3D** | `0 <pointLight>` · đúng `1 <spotLight>` (`castShadow={false}`) · tối đa `1 <directionalLight>` đổ bóng |
| **Tài sản 3D Blender (`.glb`)** | **`39/39` file** (`< 2,500 tris`, `< 150 KB/file`) + Procedural Fallback |
| **Tài sản Âm thanh Acoustic (`.mp3`)** | **`14/14` file** (FluidSynth + MuseScore General SoundFont, `0` clipping) |
| **Code-Splitting Trang Chủ** | Tách rời hoàn toàn Three.js/R3F khỏi Landing bundle (`React.lazy` + `manualChunks`) |
| **Cloudflare Production** | Live `HTTP 200` trên mọi endpoint (`/`, `/api/health`, `/api/leaderboard`, `/api/rooms`, `/audio/*`, `/models/*`) |

---

## 📚 9. Tài Liệu Nội Bộ Dự Án

- [GOAL.md](GOAL.md) — Tầm nhìn sản phẩm, mục tiêu các Milestone & Scope Guardrails
- [spec.md](spec.md) — Thông số kỹ thuật, công thức đào, bảng phím tắt & Data Contracts
- [PLAN.md](PLAN.md) — Kế hoạch kiến trúc 3-Track & thiết kế hệ thống
- [TASK.md](TASK.md) — Danh sách nhiệm vụ chi tiết các Milestone (`96/96` hoàn thành)
- [HANDOFF.md](HANDOFF.md) — Trạng thái bàn giao hiện tại & tổng kết toàn bộ Milestone
- [AGENTS.md](AGENTS.md) — Quy tắc vận hành kỹ thuật & Definition of Done
- [LESSONS.md](LESSONS.md) — Nhật ký kỹ thuật & bài học tối ưu WebGL2 / Voxel / Web Audio
