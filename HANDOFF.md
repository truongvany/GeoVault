# HANDOFF.md — Bàn Giao Trạng Thái Dự Án GeoVault

> **Cập nhật lần cuối:** 2026-12-11  
> **Giai đoạn hiện tại:** Hoàn tất Thiết kế & Lập Kế Hoạch — **Sẵn sàng khởi chạy Milestone M0 (`T0.1`)**

---

## 1. Tóm Tắt Những Gì Đã Chốt & Hoàn Thành

Toàn bộ định hướng gameplay đã được chốt thống nhất qua phiên `/grill-me` và đồng bộ đầy đủ trên toàn bộ bộ tài liệu dự án:

- **[game-play.md](file:///y:/Thuc_tap/GeoVault/game-play.md):** Chốt hoàn chỉnh GDD — Game Web 3D **FPS thuần Smooth Voxel (Marching Cubes)** cảm hứng *Brilliantcrypto* × *Khảo cổ Lịch sử Việt Nam* (3 Chương · 24 Cổ Vật · 3 Bậc Rương · Xu/Mảnh rơi may mắn · Buffer Đất sét + Bay & Chổi · Độ bền Cuốc + Pin Đèn Pin · Kinh tế 2 luồng `RF`/`KP` · Bảo Tàng 3D đi lại tự do · Solo lõi + Co-op 2–4 Instanced Loot).
- **[spec.md](file:///y:/Thuc_tap/GeoVault/spec.md):** Đồng bộ toàn bộ công thức độ cứng (kiểm chứng khớp 100% Lv.1 → Lv.5), bảng phím tắt không xung đột, bảng giá vật tư, xác suất Rương S/A/B và Data Contracts TypeScript.
- **[GOAL.md](file:///y:/Thuc_tap/GeoVault/GOAL.md):** Chốt North Star Goal, 6 Milestone (M0–M5) và Scope Guardrails.
- **[PLAN.md](file:///y:/Thuc_tap/GeoVault/PLAN.md):** Kiến trúc 3-Track, cây thư mục đầy đủ, thiết kế giải pháp 6 bài toán WebGL 60 FPS và Ma trận rủi ro.
- **[TASK.md](file:///y:/Thuc_tap/GeoVault/TASK.md):** Phân rã chi tiết từ `T0.1` đến `T5.4` kèm Track, Dependencies, File mục tiêu và tiêu chí `Done when`.
- **[AGENTS.md](file:///y:/Thuc_tap/GeoVault/AGENTS.md), [LESSONS.md](file:///y:/Thuc_tap/GeoVault/LESSONS.md), [SKILL.md](file:///y:/Thuc_tap/GeoVault/SKILL.md):** Thiết lập bộ quy tắc kỹ thuật, bài học phòng lỗi sớm và bộ 7 skill triển khai (gồm pipeline **BlenderMCP `ahujasid/mcp-for-blender` → GLB + Procedural Fallback**).

---

## 2. Trạng Thái Codebase

- Chưa khởi tạo `package.json` / mã nguồn `src/` (workspace hiện chỉ chứa bộ tài liệu thiết kế + ảnh tham khảo cũ `gameplay-concept.png`).
- **Lưu ý:** Ảnh `gameplay-concept.png` là bản concept góc nhìn thứ 3 cũ từ giai đoạn trước — chỉ giữ để tham khảo bảng màu ấm/ánh sáng; **không** lấy làm chuẩn góc nhìn (bản chốt là **FPS Smooth Voxel**).

---

## 3. Việc Cần Làm Ngay Tiếp Theo (Next Immediate Steps)

1. **`T0.1`:** Khởi tạo Vite + React 18+ + TypeScript (`strict: true`) + Tailwind CSS + Zustand + Three.js (`@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`) + Vitest.
2. **`T0.2`:** Viết `src/types/game.ts` bám sát mục 5 của [spec.md](file:///y:/Thuc_tap/GeoVault/spec.md).
3. **`T0.3`:** Viết bảng dữ liệu `src/data/strata.ts`, `equipment.ts`, `dropTables.ts` + unit test xác nhận công thức độ cứng & tổng xác suất.
4. **`T0.4`:** Viết `src/data/chapters.ts`, `artifacts.ts` (đủ 24 cổ vật), `loreQuizzes.ts` (đủ 18 câu hỏi) + unit test.
5. **Chuyển sang M1 (`T1.1` → `T1.6`):** Dựng lõi `VoxelWorld` (`64×48×64`, chunk `16³`), `marchingCubes.ts`, `voxelLighting.ts`, `siteGenerator.ts` và `fpsPhysics.ts`.

---

## 4. Quyết Định Mở / Tùy Chọn Song Song

- **Thiết lập BlenderMCP (`ahujasid/mcp-for-blender`):** Có thể cài song song bất kỳ lúc nào (khuyên bắt đầu xuất `.glb` cho 3 bậc Rương, Cuốc 5 cấp và 8 Cổ vật Chương 1 từ giai đoạn M3–M4). Trong M0–M2 tuyệt đối không để việc dựng asset Blender chặn tiến độ code engine vì hệ thống dùng cơ chế **GLB-first + Procedural Fallback**.

---

## 5. Checklist Nhanh Khi Mở Phiên Mới
- [ ] Đọc `HANDOFF.md` và kiểm tra task chưa `[x]` đầu tiên trong `TASK.md`.
- [ ] Chạy `npx tsc --noEmit` & `npx vitest run` (sau khi xong `T0.1`) để xác nhận baseline xanh trước khi sửa.
- [ ] Sau khi xong mỗi cụm task, cập nhật lại `TASK.md`, `HANDOFF.md` và ghi `LESSONS.md` nếu có phát hiện mới.
