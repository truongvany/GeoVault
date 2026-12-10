# AGENTS.md — Quy Tắc Vận Hành Dự Án GeoVault

Tài liệu này là **bộ quy tắc bắt buộc** cho mọi lập trình viên và AI Agent khi đọc, sửa hoặc triển khai code trong repository **GeoVault**.

---

## 1. Thứ Tự Đọc Tài Liệu Trước Khi Code
Mỗi phiên làm việc mới **phải** đọc nhanh theo đúng thứ tự:
1. [HANDOFF.md](file:///y:/Thuc_tap/GeoVault/HANDOFF.md) — biết chính xác dự án đang dừng ở task nào.
2. [GOAL.md](file:///y:/Thuc_tap/GeoVault/GOAL.md) — nắm mục tiêu Milestone hiện tại và Scope Guardrails.
3. [spec.md](file:///y:/Thuc_tap/GeoVault/spec.md) — nắm số liệu, công thức đào, bảng phím tắt và Data Contracts.
4. [PLAN.md](file:///y:/Thuc_tap/GeoVault/PLAN.md) & [TASK.md](file:///y:/Thuc_tap/GeoVault/TASK.md) — xác định file mục tiêu và tiêu chí `Done when`.
5. [LESSONS.md](file:///y:/Thuc_tap/GeoVault/LESSONS.md) & [SKILL.md](file:///y:/Thuc_tap/GeoVault/SKILL.md) — tránh lặp lại lỗi cũ và dùng đúng pattern kỹ thuật đã chuẩn hóa.

*(Nguồn chân lý về gameplay là [game-play.md](file:///y:/Thuc_tap/GeoVault/game-play.md); nguồn chân lý về kỹ thuật & số liệu là [spec.md](file:///y:/Thuc_tap/GeoVault/spec.md)).*

---

## 2. Ranh Giới Kiến Trúc Bắt Buộc (Hard Guardrails)

1. **Kỷ luật 3-Track tuyệt đối:**
   - `src/types/`, `src/data/`, `src/engine/`, `src/store/` (**Track A**): **CẤM** import `three`, `@react-three/*`, hoặc truy cập `window`/`document` trực tiếp (ngoại trừ adapter `localStorage` được cô lập trong `useGameStore.ts`). Mọi module trong `src/engine/` phải chạy unit test được bằng Vitest trong Node.
   - `src/scene/` (**Track B**): Chỉ đảm nhiệm dựng Three.js / R3F, đọc dữ liệu từ `worldRuntime` và `useGameStore`. Không đặt công thức cân bằng gameplay (độ cứng, tỷ lệ rơi, giá tiền) rải rác trong file `.tsx`.
   - `src/ui/` (**Track C**): React HUD & Modals thuần túy, subscribe Zustand bằng selector hẹp để không re-render 60 lần/giây.

2. **Dữ liệu Voxel không nằm trong React/Zustand State:**
   - Toàn bộ `density: Float32Array`, `material: Uint8Array`, `light: Uint8Array` và `dirtyChunks` nằm trong `src/store/worldRuntime.ts`. Không bao giờ gọi `setState` với mảng voxel.

3. **Hiệu năng WebGL2 60 FPS:**
   - Ánh sáng hang tối bắt buộc dùng **BFS Voxel Lightmap** ghi vào vertex colors + tối đa **1 `SpotLight` động duy nhất** cho Đèn Pin trên tay. Không tạo `PointLight` động cho từng Đèn Cắm Hang.
   - Chunk Marching Cubes `16×16×16` phải lấy mẫu `17×17×17` (mượn 1 hàng biên) và dùng scratch buffer tái sử dụng (rebuild `< 3ms`).
   - Mọi `BufferGeometry`, `Material`, `CanvasTexture` tạo thủ công phải được `.dispose()` khi đổi Chương hoặc bấm *Mở Khu Khai Quật Mới*.

4. **Hybrid 3D Asset Policy (BlenderMCP + Procedural Fallback):**
   - **Địa hình hang đá:** 100% Procedural Smooth Voxel (Marching Cubes) — không dùng model tĩnh từ Blender.
   - **Hero Assets (24 Cổ vật, 3 bậc Rương, Công cụ cầm tay, Đạo cụ Trại):** Hỗ trợ tải `.glb` tối ưu xuất từ Blender (`public/models/<category>/<id>.glb`, `< 2,500 tris`, `< 150 KB/file`) kèm **Procedural Fallback** bắt buộc để game luôn chạy mượt kể cả khi chưa xuất đủ file `.glb`.

5. **Phạm vi & Không xung đột:**
   - Không thêm cơ chế Sập hầm, không thêm Web3/Crypto/NFT.
   - Không thay đổi bảng phím tắt (`1/2/Q/E/F/T/R/G/B/H`, `WASD`, `Space`, `Shift`) nếu chưa cập nhật đồng bộ trong [spec.md](file:///y:/Thuc_tap/GeoVault/spec.md).

---

## 3. Quy Trình Hoàn Thành Một Task (Definition of Done)

Trước khi đánh dấu `[x]` một task trong [TASK.md](file:///y:/Thuc_tap/GeoVault/TASK.md), Agent phải:
1. Chạy `npx tsc --noEmit` — **0 lỗi TypeScript** (`strict: true`).
2. Chạy `npx vitest run` — **100% test Track A pass** (và viết test mới cho mọi logic engine vừa thêm).
3. Chạy `npm run build` — build production thành công, không cảnh báo vòng lặp import.
4. Nếu có sửa `src/scene/` hoặc `src/ui/`, kiểm tra thực tế trên trình duyệt (60 FPS, không lỗi console, Pointer Lock nhả/khóa mượt khi mở Modal).
5. Cập nhật:
   - Đánh dấu `[x]` trong [TASK.md](file:///y:/Thuc_tap/GeoVault/TASK.md).
   - Cập nhật trạng thái hiện tại & bước tiếp theo trong [HANDOFF.md](file:///y:/Thuc_tap/GeoVault/HANDOFF.md).
   - Nếu gặp bug khó, bẫy WebGL/Three.js hoặc phát hiện tối ưu quan trọng → ghi 1 mục mới vào [LESSONS.md](file:///y:/Thuc_tap/GeoVault/LESSONS.md).
