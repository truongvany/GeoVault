# GeoVault — Kho Tàng Địa Tầng

**GeoVault** là game Web 3D **First-Person (FPS) Smooth Voxel (Marching Cubes)** kết hợp cảm giác khai quật địa tầng xúc giác (cảm hứng *Brilliantcrypto*) và hành trình sưu tầm **24 Cổ Vật Lịch Sử Việt Nam** qua 3 Chương Di Chỉ (*Văn Lang – Đông Sơn*, *Kinh Thành Chăm Pa*, *Hoàng Thành Cố Đô*).

- **100% phần thưởng trong game** (Ngân sách Khảo cổ `RF` & Điểm Tri Thức `KP`, không Web3/Crypto/NFT).
- **Chơi Đơn (Solo) hoạt động 100% offline** với `localStorage`, kèm hỗ trợ **Co-op 2–4 người (Instanced Chest Loot)** & **Cloud Save / Bảng Xếp Hạng** qua Cloudflare Workers + D1 + Durable Objects.

---

## 1. Chạy Local (Frontend Solo)

Yêu cầu Node.js `>= 20`.

```bash
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:5173`.

### Kiểm thử & Build Production

```bash
npx tsc --noEmit
npx vitest run
npm run build
```

---

## 2. Chạy & Deploy Backend Co-op / Cloud Save (Cloudflare Workers + D1 + Durable Objects)

Frontend tự động hoạt động ở chế độ **Solo offline** nếu chưa thiết lập `VITE_API_BASE_URL`. Để bật Co-op 2–4 người và Bảng Xếp Hạng:

```bash
cd worker
npm install
npx wrangler d1 create geovault-db
# Cập nhật database_id trong worker/wrangler.jsonc
npx wrangler d1 execute geovault-db --local --file=./schema.sql
npm run dev
```

Tạo file `.env.local` ở thư mục gốc dự án:

```env
VITE_API_BASE_URL=http://127.0.0.1:8787
VITE_WS_BASE_URL=ws://127.0.0.1:8787
```

Deploy lên Cloudflare Production:

```bash
cd worker
npx wrangler d1 execute geovault-db --remote --file=./schema.sql
npx wrangler deploy
```

Sau đó build & deploy thư mục `dist/` lên Cloudflare Pages với `VITE_API_BASE_URL` và `VITE_WS_BASE_URL` trỏ tới Worker URL.

---

## 3. Pipeline 3D Hybrid Tùy Chọn (`ahujasid/mcp-for-blender`)

Mọi cổ vật (24 món), 3 bậc Rương và trang bị đều có **procedural 3D mesh + CanvasTexture fallback** sẵn sàng chạy ngay với `public/models/` trống. Nếu muốn thay bằng model `.glb` dựng bằng BlenderMCP:

1. Xuất `.glb` đã chuẩn hóa về tâm đáy `(0, 0, 0)` (cổ vật vừa khung `0.6m × 0.6m × 0.6m`, `< 2.5k tris`, `< 300 KB`) vào `public/models/artifacts/<meshKind>.glb`.
2. Khai báo đường dẫn trong `public/models/manifest.json` — `GlbWithFallback` sẽ tự động ưu tiên `.glb` và fallback mượt sang procedural nếu file vắng mặt.

---

## 4. Phím Tắt Chính

| Phím | Chức năng |
| :--- | :--- |
| `WASD` / `Space` / `Shift` | Di chuyển / Nhảy / Chạy nhanh |
| `Chuột trái (LMB)` | Đào bằng Cuốc (`[1]`) hoặc gọt Đất sét bằng Bay & Chổi (`[2]`) |
| `1` / `2` | Cuốc Khai Quật / Bay & Chổi |
| `Q` | Quét Radar GPR |
| `E` | Bật/Tắt Đèn Pin hoặc Tương tác Trạm Trại / Bục Bảo Tàng |
| `F` / `T` / `R` / `G` | Thang Dây / Đèn Cắm Hang / Bình Sơn / Thuốc Nổ (`Tab` đổi chế độ) |
| `B` | Dùng Pin Dự Phòng (`+50%` pin Đèn Pin) |
| `H` (giữ `1.5s`) | Rút lui khẩn cấp về Trại Căn Cứ |
