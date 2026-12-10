# GEOVAULT (Kho Tàng Địa Tầng) — Game Design Document (GDD)

> **Thể loại:** Khảo cổ học Lịch sử góc nhìn thứ nhất (FPS) / Khai quật Smooth Voxel 3D / Săn Rương Cổ Vật & Giáo dục Tương tác (Edutainment)  
> **Cảm hứng gameplay:** *Brilliantcrypto* (cảm giác bổ cuốc xuyên địa tầng đá cứng, dò Radar, quản lý độ bền & ánh sáng trong hầm mỏ FPS) × *Khảo cổ Lịch sử Việt Nam*  
> **Nền tảng & Định hướng:** **Web Game 3D** (Three.js / WebGL2, 60 FPS trên trình duyệt) — 100% hệ thống điểm thưởng và vật phẩm nội bộ (không Web3/Crypto/NFT), kiến trúc mô-đun sẵn sàng mở rộng Co-op 2–4 người.

---

## 1. Tổng quan Dự án & Tầm nhìn Gameplay

**GEOVAULT** đưa người chơi vào vai một nhà khảo cổ học góc nhìn thứ nhất (**FPS**) trực tiếp tiến vào các hầm mỏ và địa đạo ngầm dưới lòng những vùng di chỉ lịch sử Việt Nam. Toàn bộ lòng đất được xây dựng bằng địa hình **Smooth Voxel 3D (Marching Cubes)** — từng nhát cuốc khoét thành hốc đá gồ ghề tự nhiên, tóe tia lửa ở tầng đá cứng và mang lại cảm giác khai quật chân thực như *Brilliantcrypto*.

Khác với việc đào mỏ đơn thuần, mỗi chuyến xuống hầm trong GeoVault kết hợp chặt chẽ giữa **niềm vui may mắn khi đào trúng Xu vàng cổ / Mảnh cổ đại**, **sự hồi hộp khi tìm và bóc tách 3 bậc Rương Cổ Vật** (Trống Đồng, Tranh Cổ, Bình Gốm, Ấn Tín...), và **hành trình lấp đầy Bảo Tàng 3D** sống động của riêng mình.

### 1.1. Bốn trụ cột Gameplay của GeoVault

1. **Đào Xuyên Địa Tầng Smooth Voxel FPS (Hardness Mining kiểu Brilliantcrypto):**
   - Lòng đất chia thành **4 tầng độ cứng tăng dần** từ đất cát mềm tới *Đá Phong Ấn* siêu cứng tóe tia lửa.
   - Sức mạnh & Cấp độ **Cuốc Địa Chất** quyết định rõ rệt tốc độ phá đá: từ chỗ hì hục đào tầng đá sâu, sau khi nâng cấp Cuốc bạn bổ vỡ tan tành chỉ trong vài nhát.
   - Áp lực chuyến đi hầm đến từ **Độ bền Cuốc**, **Pin Đèn Pin** và **Sức chứa Ba lô Rương** (không có cơ chế sập hầm gây ức chế; luôn có nút *Rút lui khẩn cấp về Trại*).

2. **Cơ chế May Mắn: Nhặt Xu/Mảnh & Mở 3 Bậc Rương Cổ Vật (Lucky Digging + Integrity):**
   - Khi đào bình thường qua các lớp đất đá, người chơi ngẫu nhiên nhặt được **Xu Vàng Cổ** và **Mảnh Cổ Đại** (tạo nhịp thưởng nhỏ liên tục trên từng hốc đào, chịu ảnh hưởng bởi chỉ số *May Mắn / Fortune* của Cuốc).
   - Các cổ vật giá trị cao (*Trống Đồng, Tranh Cổ, Ấn Vàng, Bình Gốm...*) được chôn dưới dạng **3 bậc Rương Cổ Vật**: **Rương Thường**, **Rương Hiếm** và **Rương Hoàng Gia**, nằm trong lớp vỏ **Đất sét bảo quản**.
   - **Lớp Cảnh Báo An Toàn (Buffer) + Bay & Chổi:** Nhát cuốc đầu chạm vào lớp *Đất sét bảo quản* chỉ phát âm thanh mềm, ánh sáng viền và cảnh báo HUD (**chưa trừ điểm**). Người chơi đổi sang **Bay & Chổi** gọt sạch lớp sét (và không nổ Thuốc nổ sát rương) để giữ **Độ Nguyên Vẹn 100%** → tối đa hóa xác suất mở ra **Hạng S / Cổ vật bậc cao** tại Trại! Nếu cố bổ cuốc/nổ sát mới giảm hạng (S → A → B, tối thiểu 20%, không bao giờ vỡ mất trắng).

3. **Kinh tế Nội bộ Hai Luồng & 3 Chương Di Chỉ Lịch Sử:**
   - **Ngân Sách Nghiên Cứu / Xu Vàng Cổ (`RF`):** Thu từ đào xu/mảnh cổ và quy đổi cổ vật trùng. Dùng để sửa Cuốc, mua Pin dự phòng, Đèn cắm hang, Thang dây, Bình sơn, Thuốc nổ và nâng cấp **Cuốc / Radar / Đèn pin / Ba lô**.
   - **Điểm Tri Thức (`KP`):** Thu khi mở Rương ra cổ vật mới, hoàn thành bộ sưu tập Bảo tàng hoặc làm tùy chọn Đọc tư liệu / Trả lời câu hỏi nhanh tại Trại. Dùng để mở khóa **Chương Di chỉ mới**, mở rộng **Bảo Tàng 3D** và nhận **Tọa độ Gợi ý Rương Hiếm**.
   - **3 Chương Di Chỉ + Chơi Lại Không Giới Hạn:** *Chương 1: Văn Lang – Đông Sơn* → *Chương 2: Kinh thành Chăm Pa* → *Chương 3: Hoàng Thành Cố Đô* (mỗi Chương 8 cổ vật biểu tượng = **24 Cổ vật**). Người chơi có thể bấm **"Mở Khu Khai Quật Mới"** (tạo bản đồ procedural seed mới trong cùng Chương) bất cứ lúc nào để săn tiếp Xu & Rương còn thiếu.

4. **Solo Trọn Vẹn làm Lõi — Mở rộng Co-op 2–4 Người (Instanced Loot):**
   - Toàn bộ trải nghiệm từ đào hầm, mở Rương đến hoàn thiện Bảo tàng 3D đều chơi trọn vẹn ở chế độ **Chơi Đơn (Solo)**.
   - Giai đoạn mở rộng hỗ trợ **Co-op 2–4 người** (mời qua mã phòng 6 ký tự): cùng đào chung 1 bản đồ địa đạo, phân vai (Quét Radar / Mở đường / Cắm đèn & Thang / Bóc Rương). Khi phát hiện Rương Cổ Vật, **mỗi thành viên đều nhận 1 bản Rương riêng (Instanced Loot)** để vui vẻ hợp tác mà không tranh giành.

---

## 2. Hệ thống Địa tầng & 3 Bậc Rương Cổ Vật

### 2.1. Cấu trúc Địa tầng Lịch sử (4 Tầng Độ Cứng + Lớp Bảo Quản + Đá Gốc)

| Tầng địa tầng | Đặc điểm nhận diện 3D | Độ cứng (`Hardness`) | Công cụ chuẩn | Rơi thưởng & Rương đặc trưng |
| :--- | :--- | :---: | :--- | :--- |
| **1. Đất bồi & Cát phủ** | Lớp vỏ bề mặt màu nâu vàng mềm, dễ khoét. | `20` | Cuốc Lv.1+ | Rơi nhiều **Xu Vàng Cổ**, mảnh gốm vụn (`RF`). |
| **2. Đất nện & Gạch vỡ** | Nền móng kiến trúc cổ màu nâu đỏ, lẫn mảnh ngói. | `65` | Cuốc Lv.2+ | Xu cổ, mảnh bia ký & **Rương Thường** (cổ vật Phổ thông – Hiếm). |
| **3. Đá vôi & Đá ong cổ** | Tầng đá hang xám kem kết cấu cứng, tóe tia lửa nhẹ. | `160` | Cuốc Lv.3+ / Thuốc nổ | Khoáng sản cổ & **Rương Hiếm** (cổ vật Hiếm – Sử Thi). |
| **4. Đá Phong Ấn / Đá Nguyên Khối** | Khối đá trắng xám ánh lam siêu cứng ở lõi sâu, tóe tia lửa mạnh + tiếng *KENG!* vang dội. | `420` | Cuốc Lv.4–5 / Bom địa chấn | **Rương Hoàng Gia** — nguồn chính của Cổ vật **Sử Thi & Huyền Thoại**. |
| **Lớp vỏ: Đất sét bảo quản** | Lớp sét dẻo màu xám xanh ánh vàng bao bọc quanh mỗi Rương Cổ Vật. | `30` *(bọc Rương)* | **Bay & Chổi** *(có Buffer cảnh báo)* | Gọt sạch bằng Bay & Chổi để giữ **Độ Nguyên Vẹn 100%** (Hạng S). |
| **Đáy: Đá gốc nguyên sinh** | Tầng đá đen đặc ở đáy bản đồ. | Không thể phá | — | Mốc giới hạn đáy di chỉ để chuyển hướng đào ngang. |

### 2.2. Quy tắc Mở Rương, Độ Nguyên Vẹn & Cổ vật Trùng lặp

- **Độ Nguyên Vẹn Rương (`Integrity`: 20% → 100%):**
  - Nhát cuốc đầu chạm vào lớp *Đất sét bảo quản* kích hoạt **Buffer an toàn** (không trừ điểm, hiện cảnh báo chuyển sang Bay & Chổi).
  - Bổ cuốc tiếp sau cảnh báo: `-20% Integrity / nhát`. Đặt Thuốc nổ trong bán kính `3.5m` quanh Rương: `-40% Integrity`. Sàn tối thiểu `20%`.
- **Xếp hạng khi mở Rương tại Trại:**
  - `90% – 100%` (**Hạng S**): Tăng mạnh tỷ lệ ra cổ vật bậc cao (Sử Thi / Huyền Thoại), cổ vật trưng bày phát hào quang Hạng S và thưởng `100% KP`.
  - `60% – 89%` (**Hạng A**): Tỷ lệ tiêu chuẩn, thưởng `80% KP`.
  - `20% – 59%` (**Hạng B**): Rương bị trầy xước, giảm tỷ lệ ra Huyền Thoại, thưởng `50% KP`.
- **Khi mở trúng cổ vật đã có trong Bảo tàng:**
  - Nếu bản mới có **Hạng cao hơn** (VD: mở ra Hạng S thay cho Hạng B cũ) → tự động nâng cấp hiện vật trưng bày trong Bảo tàng + thưởng phần `KP` chênh lệch.
  - Nếu Hạng bằng hoặc thấp hơn → quy đổi trực tiếp thành lượng lớn **`RF`** (Ngân Sách Nghiên Cứu) để tiếp tục nâng cấp Cuốc/Radar!

---

## 3. Bộ Công Cụ Khảo Cổ & Thiết Bị Thực Địa

### 3.1. Trang bị Chính (Nâng cấp tại Trại bằng `RF`)

1. **Cuốc Địa Chất (`[1]` — 5 cấp: Lv.1 → Lv.5):**
   - **Lực Khai Quật (`Power`):** Tăng sát thương mỗi nhát bổ, giảm mạnh số nhát phá Đá vôi & Đá Phong Ấn.
   - **Tốc Độ Vung (`Speed`):** Tăng số nhát bổ mỗi giây, tạo cảm giác đào cực mượt.
   - **Độ Bền Tối Đa (`Max Durability`):** Kéo dài thời gian mỗi chuyến xuống hầm trước khi cần sửa chữa.
   - **May Mắn (`Fortune`):** Tăng tỷ lệ rơi **Xu Vàng Cổ / Mảnh Cổ Đại** khi đào thường và giảm tốc độ hao mòn độ bền.
2. **Bộ Bay & Chổi Chuyên Dụng (`[2]`):**
   - Dùng để gọt sạch lớp *Đất sét bảo quản* quanh Rương Cổ Vật mà không làm giảm *Integrity*. Nâng cấp tăng tốc độ gọt sạch.
3. **Máy Dò Radar Xuyên Đất — GPR (`[Q]` — 5 cấp):**
   - Phát xung sóng âm 3D kèm tiếng *bíp* tăng dần tần số theo khoảng cách đến **Rương Cổ Vật** gần nhất.
   - Nâng cấp mở rộng bán kính quét (`6m → 10m → 15m → 22m → 30m`) và từ **Lv.4+** hiển thị màu phân loại bậc Rương (*Trắng: Thường / Xanh: Hiếm / Vàng: Hoàng Gia*).
4. **Đèn Pin Khảo Cổ (`[E]` — 5 cấp):**
   - Chiếu sáng phía trước trong địa đạo FPS; tiêu hao **Pin Đèn Pin (`0–100%`)** khi bật.
   - Khi pin `< 20%` đèn nhấp nháy cảnh báo; ở `0%` chỉ còn ánh sáng dự phòng gần (`2m`). Tự sạc miễn phí mỗi khi về Trại.
5. **Ba lô Chứa Rương (5 cấp):**
   - Mở rộng số Rương mang được trong mỗi chuyến xuống hầm (`3 → 4 → 5 → 6 → 8 Rương`). Xu & Mảnh cổ không chiếm chỗ.

### 3.2. Vật tư Tiêu hao (Mua tại Trại bằng `RF`)

- **Pin Dự Phòng (`[B]`):** Nạp ngay `+50%` Pin Đèn Pin khi đang ở sâu trong hầm.
- **Đèn Cắm Hang (`[T]`):** Cắm cố định lên vách/sàn hang tạo nguồn sáng vĩnh viễn tại ngã rẽ, giảm tiêu hao Pin Đèn Pin.
- **Thang Dây (`[F]`):** Gắn dọc vách hố thẳng đứng để trèo lên/xuống mượt mà (có thể thu hồi lại).
- **Bình Sơn Đánh Dấu (`[R]`):** Xịt ký hiệu phát sáng (`→` lối ra, `X` đã đào, `★` mạch đá cứng) lên mặt hang đá để không bị lạc trong mê cung 3D.
- **Thuốc Nổ Vi Mô (`[G]`):** Gắn vào vách đá, đếm ngược `2.5s` rồi phá vỡ hốc cầu lớn qua Đá vôi / Đá Phong Ấn (2 loại: *Thuốc Nổ Thường* phá tới Đá vôi; *Bom Địa Chấn* phá cả Đá Phong Ấn).
- **Nút Rút Lui Khẩn Cấp (`[H]`):** Luôn sẵn sàng để quay về Trại Căn Cứ an toàn (giữ nguyên toàn bộ Rương & Xu đã thu), đảm bảo không bao giờ bị kẹt hố.

---

## 4. Vòng Lặp Gameplay (4 Bước Nhanh Gọn & Gây Nghiện)

1. **Bước 1 — Chuẩn bị tại Trại Căn Cứ (Camp Prep):**
   - Sửa Cuốc (bằng `RF`), tự động sạc đầy Pin Đèn Pin, mua thêm Đèn cắm hang / Pin dự phòng / Thang / Sơn / Thuốc nổ.
   - *(Tùy chọn)* Ghé **Bàn Tư Liệu** đọc nhanh 1 mẩu sử liệu hoặc trả lời 1–3 câu đố lịch sử để nhận thêm **`KP`** và **1 Tọa độ Gợi ý Rương Hiếm** hiện trên Radar.
   - Chọn Chương Di chỉ đang mở (hoặc bấm **"Mở Khu Khai Quật Mới"** để sinh map seed mới).

2. **Bước 2 — Dò Mạch & Đào Địa Đạo FPS (Scan & Carve):**
   - Xuống cửa hầm, bật Đèn Pin (`E`), bấm Radar (`Q`) dò tín hiệu Rương Cổ Vật.
   - Vung Cuốc (`1`) khoét xuyên các tầng đất đá Smooth Voxel, nghe tiếng *leng keng* nhặt Xu Vàng Cổ & Mảnh Cổ Đại rơi ra ngẫu nhiên.
   - Đặt Thang (`F`) khi đào sâu, cắm Đèn (`T`) và xịt Sơn (`R`) đánh dấu ngã rẽ, dùng Thuốc nổ (`G`) mở lối qua tầng đá cứng.

3. **Bước 3 — Bóc Tách Rương Cổ Vật (Precision Extraction):**
   - Ngay khi chạm lớp *Đất sét bảo quản* (nghe tiếng mềm + cảnh báo Buffer), chuyển sang **Bay & Chổi (`2`)** gọt sạch lớp sét để đưa Rương vào Ba lô với **Integrity 100%**.
   - Tiếp tục săn thêm cho đến khi đầy Ba lô Rương, gần cạn Độ bền Cuốc hoặc yếu Pin Đèn Pin thì quay về Trại (hoặc bấm `H` rút lui).

4. **Bước 4 — Mở Rương, Giám Định & Bảo Tàng 3D (Unbox & Museum):**
   - Tại **Bàn Giám Định**, lần lượt mở các Rương vừa đào: hiệu ứng ánh sáng mở rương theo độ hiếm (Phổ thông / Hiếm / Sử Thi / Huyền Thoại) + xếp hạng `S / A / B` dựa trên `Integrity`.
   - Hiện **Thẻ Bách Khoa Sử Học** ngắn gọn (3–4 dòng thông tin chuẩn xác về niên đại, chất liệu, câu chuyện lịch sử) + cộng `KP` (hoặc quy đổi `RF` nếu trùng).
   - Đi bộ tự do trong **Bảo Tàng 3D** tại Trại để ngắm các cổ vật trên bục kính, nâng cấp Cuốc/Radar/Đèn Pin và tích lũy `KP` mở khóa Chương tiếp theo!

---

## 5. Nội dung 3 Chương Di Chỉ (24 Cổ Vật Biểu Tượng)

| Chương Di Chỉ | Điều kiện mở | 8 Cổ Vật Biểu Tượng (2 Huyền Thoại · 2 Sử Thi · 2 Hiếm · 2 Phổ Thông) |
| :--- | :---: | :--- |
| **Chương 1: Thung lũng Văn Lang – Đông Sơn** | Mở sẵn | *Trống Đồng Ngọc Lũ* (HT), *Dao Găm Cán Tượng Người* (ST), *Thạp Đồng Đào Thịnh* (ST), *Lưỡi Cày Đồng Cổ Loa* (H), *Rìu Chiến Đông Sơn* (H), *Gương Đồng Chim Lạc* (H), *Khuyên Tai Hai Đầu Thú* (PT), *Mũi Tên Đồng Ba Cạnh* (PT) |
| **Chương 2: Kinh thành Chăm Pa & Thương Cảng Cổ** | `350 KP` | *Tượng Vũ Nữ Apsara* (HT), *Vương Miện Vàng Chăm Pa* (HT), *Đài Thờ Trà Kiệu* (ST), *Phù Điêu Chim Thần Garuda* (ST), *Linga–Yoni Đá Chạm* (H), *Mặt Nạ Nghi Lễ Kosa* (H), *Bình Gốm Gò Sành* (PT), *Tiền Vàng Hội An Cổ* (PT) |
| **Chương 3: Hoàng Thành Cố Đô** | `900 KP` | *Ấn Vàng Hoàng Đế Chi Bảo* (HT), *Tranh Cuộn Hoàng Triều* (HT), *Bình Gốm Hoa Lam Chu Đậu* (ST), *Lá Đề Rồng Thời Lý* (ST), *Kiếm Nghi Lễ Nạm Ngọc* (H), *Ngọc Bội Long Phụng* (H), *Đĩa Gốm Men Ngọc Thời Trần* (PT), *Tiền Đồng Thái Bình Hưng Bảo* (PT) |

*(Ký hiệu độ hiếm: **HT** = Huyền Thoại, **ST** = Sử Thi, **H** = Hiếm, **PT** = Phổ Thông. Trong Chương 1 có 1 Huyền Thoại + 2 Sử Thi + 3 Hiếm + 2 Phổ Thông để tân thủ dễ chạm mốc Hạng S đầu tiên; Chương 2 & 3 tăng lên 2 Huyền Thoại mỗi chương).*
