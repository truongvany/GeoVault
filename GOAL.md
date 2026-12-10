# GOAL.md — Mục Tiêu & Lộ Trình GeoVault (FPS Smooth-Voxel Web 3D)

## 1. Mục Tiêu Bắc Đẩu (North Star Goal)
Xây dựng **GeoVault (Kho Tàng Địa Tầng)** — tựa game **Web 3D góc nhìn thứ nhất (FPS)** chạy mượt **60 FPS** trên trình duyệt (Three.js + Smooth Voxel Marching Cubes, Zero External 3D Assets), mang lại cảm giác bổ cuốc xuyên hang đá cứng hồi hộp chuẩn *Brilliantcrypto* kết hợp bản sắc **Khảo cổ Lịch sử Việt Nam**:
- Người chơi cầm **Cuốc, Bay–Chổi, Máy Dò Radar, Đèn Pin, Đèn Cắm Hang, Thang Dây, Bình Sơn Đánh Dấu, Thuốc Nổ** đi sâu vào lòng đất qua **4 tầng độ cứng tăng dần** (*Đất bồi → Đất nện → Đá vôi → Đá Phong Ấn siêu cứng tóe lửa*).
- Đào bình thường rơi ngẫu nhiên **Xu Vàng Cổ & Mảnh Cổ Đại (`RF`)**; phát hiện **3 bậc Rương Cổ Vật** bọc trong *Đất sét bảo quản*, dùng **Bay & Chổi** bóc tách nguyên vẹn (có lớp Buffer cảnh báo an toàn), mang về Trại mở Rương săn **24 Cổ Vật Lịch Sử** xuyên suốt **3 Chương Di Chỉ** (*Văn Lang–Đông Sơn → Chăm Pa → Hoàng Thành Cố Đô*), nhận **Điểm Tri Thức (`KP`)** và trưng bày trong **Bảo Tàng 3D** tự do đi lại tham quan.
- Quản lý áp lực chuyến đi gọn gàng bằng **Độ bền Cuốc + Pin Đèn Pin + Ba lô Rương** (không có sập hầm, luôn có nút Rút lui khẩn cấp), chơi trọn vẹn ở chế độ **Solo** và mở rộng **Co-op 2–4 người (Instanced Loot)** trên Cloudflare.

---

## 2. Lộ Trình Milestone & Tiêu Chí Nghiệm Thu (Acceptance Criteria)

### M0 — Scaffold, Data Contracts & Static Game Data
- [ ] Khởi tạo dự án Vite + React 18+ + TypeScript (`strict: true`) + Tailwind CSS + Zustand + Three.js (`@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`) + Vitest.
- [ ] Hoàn thiện `src/types/game.ts` với toàn bộ Data Contracts đã chốt trong [spec.md](file:///y:/Thuc_tap/GeoVault/spec.md).
- [ ] Khai báo đầy đủ bảng dữ liệu tĩnh (`src/data/`): 4 tầng độ cứng + Đất sét bảo quản + Đá gốc, 5 cấp Cuốc/Radar/Đèn Pin/Bay–Chổi/Ba lô, bảng vật tư tiêu hao, 3 Chương Di chỉ, 24 Cổ vật Lịch sử (có Thẻ Bách Khoa 3–4 dòng) và bộ câu hỏi nhanh cho Bàn Tư Liệu.
- [ ] **Verify:** `npx tsc --noEmit`, `npm run build` và test kiểm chứng bảng công thức độ cứng `vitest run` pass 100%.

### M1 — Smooth Voxel Engine (Marching Cubes), Site Generator & FPS Physics
- [ ] Hoàn thiện `voxelWorld.ts` (`64 × 48 × 64` chia `48` chunk `16³`, dùng `Float32Array` density + `Uint8Array` material + `Uint8Array` voxelLight) và `marchingCubes.ts` sinh raw geometry không import Three.js.
- [ ] Hoàn thiện `siteGenerator.ts`: sinh hang mở đầu từ bề mặt, phân tầng rõ 4 lớp độ cứng theo độ sâu + nhiễu 3D hữu cơ, chôn 3 bậc Rương Cổ Vật kèm vỏ cầu *Đất sét bảo quản* (`r = 1.2m`) theo từng tầng.
- [ ] Hoàn thiện `fpsPhysics.ts`: di chuyển FPS (`WASD` + Pointer Lock), trọng lực, va chạm trực tiếp trên trường `density`, auto-step qua bậc đá thấp, leo/xuống dọc **Thang Dây** và nút giữ `H` rút lui về Trại.
- [ ] **Verify:** Rebuild 1 chunk Marching Cubes `< 3ms`; người chơi đi xuyên từ mặt đất xuống cửa hang mượt mà, không xuyên tường/rơi khỏi map; unit test Track A pass sạch.

### M2 — Core Mining Loop, Lucky Drops, Integrity Buffer & Field Toolkit
- [ ] Hoàn thiện `miningEngine.ts`: công thức sát thương `power × getHardnessPenalty`, trừ `density` dạng cầu khi đủ nhát đào, tính hao mòn **Độ bền Cuốc**, tung xác suất rơi **Xu Vàng Cổ & Mảnh Cổ Đại** theo `Fortune`.
- [ ] Hoàn thiện `chestEngine.ts`: lớp **Buffer cảnh báo an toàn** (nhát cuốc đầu chạm Đất sét không trừ Integrity), bóc sạch bằng **Bay & Chổi (`2`)**, trừ Integrity khi cuốc lố (`-20%`) hoặc nổ sát (`-40%`, sàn `20%`), công thức mở Rương ra Hạng `S/A/B` và quy tắc nâng cấp/quy đổi `RF` khi trùng cổ vật.
- [ ] Hoàn thiện toàn bộ **Bộ Công Cụ Thực Địa**: **Đèn Pin + Pin (`E`/`B`)**, **Radar GPR (`Q`)** 5 cấp, **Đèn Cắm Hang (`T`)** lan ánh sáng qua BFS voxel lightmap, **Thang Dây (`F`)**, **Bình Sơn Đánh Dấu (`R`)**, **Thuốc Nổ Thường & Bom Địa Chấn (`G`)**.
- [ ] **Verify:** Trải nghiệm đủ 1 vòng hoàn chỉnh trên engine: quét Radar → đào Đất bồi/Đất nện/Đá vôi → thấy rõ sự chênh lệch tốc độ giữa Cuốc Lv.1 và Lv.5 → kích hoạt Buffer Đất sét → đổi Bay–Chổi lấy Rương 100% Integrity → mở Rương nhận Cổ vật + `KP`/`RF`.

### M3 — Tactile 3D FPS Visuals, Procedural Audio & Base Camp Hub
- [ ] Dựng shader/vật liệu Smooth Voxel phân tầng rõ màu sắc + ánh sáng voxel flood-fill (đảm bảo cắm 20+ Đèn Cắm Hang vẫn cứng **60 FPS** trên WebGL2).
- [ ] Dựng **First-Person Held Tools** 3D procedural (Cuốc đổi ngoại hình rõ qua 5 cấp, Bay–Chổi có hoạt ảnh quét, Máy dò Radar có đèn sóng nhấp nháy, Đèn Pin chiếu chùm sáng SpotLight động) + hệ thống hạt mảnh đá & **tia lửa tóe mạnh** khi đập Đá vôi / Đá Phong Ấn (`InstancedMesh`).
- [ ] Tích hợp **Web Audio API Procedural** phân biệt 4 chất liệu đất đá, tiếng *bụp* mềm Buffer đất sét, tiếng chổi quét, tiếng *bíp* Radar và tiếng *leng keng* Xu cổ.
- [ ] Hoàn thiện **Khu Trại Căn Cứ 3D & UI**: HUD gọn đẹp (tâm ngắm thông minh, Độ bền Cuốc, Pin Đèn Pin, Hotbar, Radar), Modal Mở Rương (Unboxing Animation + Thẻ Bách Khoa), Xưởng Rèn/Sửa Cuốc/Cửa Hàng và Lưu tiến trình `localStorage`.
- [ ] **Verify:** Người chơi mới trong **3 phút đầu tiên** hoàn thành 1 chuyến đào, nhặt Xu, bóc 1 Rương Thường Hạng S, mở ra cổ vật Đông Sơn đầu tiên và nâng lên Cuốc Lv.2 thấy tốc độ đào cải thiện rõ rệt.

### M4 — 3 Chapters, 24 Procedural 3D Artifacts, Virtual 3D Museum & Polish
- [ ] Hoàn thiện đầy đủ **3 Chương Di Chỉ** (*Văn Lang–Đông Sơn, Chăm Pa, Hoàng Thành Cố Đô*) với màu sắc/địa hình đặc trưng + tính năng **"Mở Khu Khai Quật Mới"** (reset seed mới trong cùng Chương).
- [ ] Dựng **24 model 3D Low-Poly procedural** riêng cho 24 Cổ vật + không gian **Bảo Tàng Cá Nhân 3D** 3 sảnh đi bộ FPS tự do, hiện vật Hạng S có hào quang Selective Bloom, bấm `E` xem Thẻ Bách Khoa Sử Học.
- [ ] Hoàn thiện **Bàn Tư Liệu & Đố Nhanh** (tùy chọn tại Trại để nhận thưởng `KP` + đánh dấu 1 Rương Hiếm trên Radar).
- [ ] Kiểm thử hiệu năng WebGL: chuyển qua lại giữa 3 Chương và tạo map mới 10 lần liên tiếp **zero memory leak** (`.dispose()` sạch buffer/texture), giữ vững **60 FPS** ở `1280×720+`.

### M5 — Cloud Save, Leaderboards & Co-op 2–4 Players (Cloudflare)
- [ ] Triển khai **Cloudflare Workers + D1**: lưu tiến trình người chơi, kho Bảo Tàng 3D, bảng xếp hạng số cổ vật & Điểm Tri Thức `KP`.
- [ ] Triển khai **Cloudflare Durable Objects** cho phòng **Co-op 2–4 người** (mã phòng 6 ký tự): đồng bộ vị trí người chơi, thao tác khoét Smooth Voxel, Đèn cắm/Thang/Sơn/Bom và cơ chế **Instanced Chest Loot** (1 người bóc Rương → cả tổ đội đều nhận 1 bản Rương riêng vào Ba lô).
- [ ] **Verify:** 2–4 trình duyệt cùng vào 1 mã phòng, cùng đào 1 địa đạo Smooth Voxel không lệch mesh, cùng nhận Rương khi khai quật thành công.

---

## 3. Nguyên Tắc Phạm Vi (Scope Guardrails)
1. **Đúng cảm giác Brilliantcrypto trên Web:** Trọng tâm số 1 là cảm giác bổ cuốc mượt mà trong hang tối FPS Smooth Voxel, độ cứng 4 tầng phân biệt rõ, quản lý **Độ bền Cuốc & Pin Đèn Pin**, và niềm vui nhặt Xu + mở 3 bậc Rương Cổ Vật.
2. **Không Sập Hầm / Không Crypto:** Không làm cơ chế sập hầm (tránh nặng vật lý & gây ức chế), không tích hợp blockchain/NFT/token thật.
3. **Zero External 3D Assets:** Toàn bộ hang đá, công cụ cầm tay, Rương, Trại, Bảo tàng và 24 cổ vật dựng 100% procedural bằng Three.js Geometry + `CanvasTexture` để tải trang siêu nhẹ (`< 2MB` initial bundle).
4. **Kỷ luật 3-Track:** Tuyệt đối giữ sạch biên giới giữa `src/engine` (pure TS, test được bằng Vitest), `src/scene` (Three.js) và `src/ui` (React HUD/Modals).
