# LESSONS.md — Nhật Ký Bài Học Kỹ Thuật & Thiết Kế (GeoVault)

Ghi nhận các lỗi thực tế, bẫy thiết kế hoặc bẫy hiệu năng đã phát hiện trong quá trình xây dựng GeoVault để không bao giờ lặp lại.

> **Mẫu ghi mục mới:**
> `### L00X — [Category] Tiêu đề ngắn gọn (YYYY-MM-DD)`
> - **Vấn đề:** Chuyện gì đã xảy ra hoặc nguy cơ gì được phát hiện.
> - **Nguyên nhân gốc:** Lý do dẫn đến lỗi.
> - **Giải pháp:** Cách đã xử lý dứt điểm.
> - **Quy tắc rút ra:** Luật áp dụng vĩnh viễn cho các task sau.

---

### L001 — [Design / Docs] Lệch pha tài liệu (Doc Drift) giữa GDD và Spec (2026-12-11)
- **Vấn đề:** Phiên bản đầu của `game-play.md` mô tả game FPS Unity/UE5 (50+ cổ vật, sập hầm), trong khi `spec.md` và `GOAL.md` lại mô tả game Web góc nhìn thứ 3 đảo hoang (8 báu vật).
- **Nguyên nhân gốc:** Ý tưởng được điều chỉnh cục bộ ở file kỹ thuật mà không đồng bộ ngược lại GDD gốc.
- **Giải pháp:** Chốt lại toàn bộ gameplay qua phiên `/grill-me`, sau đó viết lại đồng bộ cùng lúc `game-play.md`, `spec.md`, `GOAL.md`, `PLAN.md` và `TASK.md`.
- **Quy tắc rút ra:** Mọi thay đổi cơ chế hoặc số liệu phải cập nhật từ [game-play.md](file:///y:/Thuc_tap/GeoVault/game-play.md) → [spec.md](file:///y:/Thuc_tap/GeoVault/spec.md) trước khi sửa code.

### L002 — [UX / Controls] Xung đột phím tắt `Q` giữa Máy Dò Radar và xoay Camera (2026-12-11)
- **Vấn đề:** Ở bản spec cũ, phím `Q` vừa được gán cho Radar vừa gán cho xoay camera `Q/E`.
- **Nguyên nhân gốc:** Thiết kế phím tắt tách rời giữa mục Công cụ và mục Camera.
- **Giải pháp:** Chuyển hẳn sang điều khiển FPS (chuột Pointer Lock xoay 360°), khóa bảng phím tắt duy nhất trong [spec.md](file:///y:/Thuc_tap/GeoVault/spec.md#L18-L32): `1/2/Q/E/F/T/R/G/B/H`.
- **Quy tắc rút ra:** Toàn bộ keybinding phải khai báo tập trung tại 1 hằng số map và có unit test kiểm tra không trùng phím.

### L003 — [Balance / Math] Bảng thời gian đào lệch với công thức Damage (2026-12-11)
- **Vấn đề:** Bảng thời gian vỡ đá cũ ghi Cuốc Lv.5 đập Đá cứng tốn `1.6s`, nhưng theo công thức `420 / (260 × 2.6)` thực tế chỉ tốn `0.77s` và thiếu định nghĩa `MaterialMultiplier`.
- **Nguyên nhân gốc:** Ước lượng bảng thời gian bằng tay thay vì tính từ công thức chuẩn có làm tròn số nhát nguyên `Math.ceil()`.
- **Giải pháp:** Chốt hàm `getHardnessPenalty(pickLv, recLv)` (`1.0 / 0.75 / 0.55 / 0.40`) và tính thời gian theo số nhát nguyên `ceil(hardness / effectiveDamage) / swingSpeed`.
- **Quy tắc rút ra:** Mọi bảng cân bằng số liệu trong game phải được kiểm chứng tự động bằng Vitest (`dataIntegrity.test.ts`).

### L004 — [WebGL Performance] Không dùng nhiều `PointLight` động cho Đèn Cắm Hang (2026-12-11)
- **Vấn đề:** Trong hầm mỏ FPS tối, người chơi cắm 20–50 Đèn Cắm Hang; nếu mỗi đèn là một `THREE.PointLight` thực thì shader fragment sẽ tụt xuống `< 20 FPS` trên laptop tích hợp.
- **Nguyên nhân gốc:** Chi phí tính toán ánh sáng động tăng tuyến tính theo số light trên mỗi pixel trong Forward Rendering của Three.js.
- **Giải pháp:** Dùng **BFS Voxel Lightmap (`Uint8Array`)** lan truyền độ sáng trên lưới và ghi vào `vertexColors` của mesh Marching Cubes; chỉ dùng **đúng 1 `SpotLight` động** cho Đèn Pin trên tay.
- **Quy tắc rút ra:** Mọi nguồn sáng cố định trong lòng đất đi qua `voxelLighting.ts`, tuyệt đối không sinh `PointLight` theo số lượng vật phẩm người chơi đặt.

### L005 — [Smooth Voxel] Rách khe (Seams) giữa các Chunk Marching Cubes (2026-12-11)
- **Vấn đề:** Khi tách lưới `64×48×64` thành các chunk `16³`, nếu mỗi chunk chỉ duyệt nội bộ `0..15` thì bề mặt biên giữa hai chunk sẽ hở khe nhìn xuyên ra ngoài trời.
- **Nguyên nhân gốc:** Các ô biên cần đỉnh nội suy từ mẫu mật độ `16` thuộc chunk liền kề; khi đào ở biên cũng cần rebuild cả chunk hàng xóm.
- **Giải pháp:** Mỗi chunk Marching Cubes luôn lấy mẫu `17×17×17` điểm trực tiếp từ mảng phẳng `VoxelWorld`, và `carveSphere` tự đánh dirty chunk hàng xóm khi tọa độ khoét chạm `lx <= 1` hoặc `lx >= 14`.
- **Quy tắc rút ra:** Luôn viết unit test kiểm tra biên chunk (`x = 16, y = 16, z = 16`) ngay ở Milestone M1.

### L006 — [3D Pipeline] Tách bạch Procedural Terrain và BlenderMCP Hero Assets (2026-12-11)
- **Vấn đề:** Khi kết hợp `ahujasid/mcp-for-blender`, rất dễ sa đà vào việc dựng cả hang đá bằng Blender (không đào được real-time) hoặc chờ dựng xong 24 file `.glb` mới dám code gameplay.
- **Nguyên nhân gốc:** Nhầm lẫn vai trò giữa địa hình biến dạng động (Dynamic Voxel) và vật thể trưng bày tĩnh (Static Hero Assets).
- **Giải pháp:** Địa hình hang đá giữ 100% Smooth Voxel Three.js; dùng `mcp-for-blender` chỉ cho 24 Cổ vật, 3 bậc Rương, Công cụ cầm tay và đạo cụ Trại, đi qua loader **GLB-first + Procedural Fallback**.
- **Quy tắc rút ra:** Game phải luôn chạy đầy đủ 100% chức năng kể cả khi thư mục `public/models/` đang trống.

### L007 — [Audio / Runtime] Đệ quy đồng bộ vô hạn khi `loadAudioBuffer` gọi ngược `unlockAudio` (2026-12-13)
- **Vấn đề:** Khi chạy trên trình duyệt thật, `musicEngine.ts:65` gây `RangeError: Maximum call stack size exceeded` và bắn bão `40+` request `GET /audio/bgm_*.mp3` dẫn đến `net::ERR_INSUFFICIENT_RESOURCES`, nhưng unit test Node không phát hiện được do không có `AudioContext`.
- **Nguyên nhân gốc:** Trong JavaScript, phần thân trước `await` đầu tiên của một `async IIFE` chạy **đồng bộ** trước khi dòng `this.loadingUrls.set(url, promise)` phía sau kịp thực thi. Khi `syncResumePending()` → `startSceneTrack()` → `loadAudioBuffer()` gọi `soundSynth.unlockAudio()`, sự kiện `onAudioUnlocked` kích hoạt ngược lại `syncResumePending()` ngay trong cùng call stack.
- **Giải pháp:** Tuyệt đối không gọi `unlockAudio()` ngược từ bên trong hàm tải buffer của subscriber; luôn gán khóa chống trùng lặp (`loadingUrls` / `pendingStart`) trước bất kỳ lời gọi nào có thể kích hoạt callback đồng bộ, và viết unit test mô phỏng `onAudioUnlocked` đồng bộ.
- **Quy tắc rút ra:** Mọi luồng Web Audio phải kiểm thử trên trình duyệt thật (console + network tab), không chỉ dựa vào Node unit tests.

### L008 — [WebGL2 Post-Processing / R3F] Tránh RGB âm gây mảng trắng `NaN` sau Color Grading & kẹt `dpr` dạng tuple (2026-12-13)
- **Vấn đề:** Khi đặt `BrightnessContrast` + `HueSaturation` sau `ToneMapping` ở chế độ `cinematic`, các bề mặt obsidian tối (`#0B0907`) trong Đại Bảo Tàng 3D bị nổ thành mảng trắng tinh `#FFFFFF`. Đồng thời truyền `dpr={[Math.min(1, renderScale), renderScale]}` vào `<Canvas>` làm màn hình 1× desktop luôn bị khóa ở `1.00× DPR` dù người chơi chọn `1.50×` hay `2.00×`.
- **Nguyên nhân gốc:** Công thức contrast/brightness tuyến tính không kẹp chặn đẩy pixel tối xuống `< 0.0`, khiến hàm mã hóa sRGB `pow(neg, 1/2.4)` trên WebGL2/ANGLE trả về `NaN` (hiển thị trắng). Còn tuple `dpr={[min, max]}` của R3F chỉ kẹp `window.devicePixelRatio` vào khoảng `[min, max]` thay vì ép tỷ lệ dựng hình theo `renderScale`.
- **Giải pháp:** Dùng custom single-pass `SafeColorGradeEffect` (`postprocessing` `Effect`) kẹp chặt đầu vào/đầu ra trong `[0, 1]` với đường cong S-curve không âm (`c*c*(3-2*c)`) và `.dispose()` khi unmount; đồng thời truyền trực tiếp `dpr={renderScale}` (số thực `0.75..2.0`) vào `<Canvas>`.
- **Quy tắc rút ra:** Mọi shader hậu kỳ đứng trước bước mã hóa sRGB phải đảm bảo đầu ra `clamp(..., 0.0, 1.0)` tuyệt đối không sinh kênh màu âm, và mọi preset `renderScale` phải truyền dạng số đơn cho `<Canvas dpr={renderScale}>`.

### L009 — [Web Audio / Mobile Safari & Production] Deadlock `resumeInFlight` làm tắt tiếng vĩnh viễn toàn phiên (2026-12-15)
- **Vấn đề:** Trên bản deploy Cloudflare (`https://geovault.geovault-worker.workers.dev`), cả nhạc nền lẫn hiệu ứng đều có thể im lặng hoàn toàn trên mobile (iOS/Android) hoặc khi tải lại phiên đã đăng nhập (vào thẳng `HubEntranceIntro`), dù toàn bộ 14 file `.mp3` trong `/audio/` đều trả HTTP `200`.
- **Nguyên nhân gốc:**
  1. `soundSynth.unlockAudio()` đặt cờ `this.resumeInFlight = true` quanh `ctx.resume()`. Theo chuẩn Web Audio, khi `ctx.resume()` bị gọi ngoài cử chỉ hợp lệ (như `useEffect` của `HubEntranceIntro` gọi `playStoryChime()`, hoặc sự kiện `pointerdown` vốn không mở khóa audio trên iOS Safari), Promise của `resume()` **treo vĩnh viễn** cho tới khi được gọi lại trong một cử chỉ `touchend`/`click` hợp lệ — nhưng `if (!this.resumeInFlight)` lại chặn vĩnh viễn mọi lần gọi `resume()` sau đó!
  2. `bindAutoUnlock()` chỉ bắt `pointerdown`/`keydown` rồi tự gỡ listener sau lần đầu nên không tự hồi phục khi iOS/Android chuyển `AudioContext.state` sang `'interrupted'` lúc xoay ngang/Fullscreen; đồng thời `App.tsx` ép `setGameScene(null)` ở Trang Chủ.
- **Giải pháp:** Xóa hoàn toàn khóa `resumeInFlight` (dựa vào `notifyUnlockedOnce()` + `statechange` để chống bắn trùng), không tạo `AudioContext` từ `getReadyGraph()` ngoài cử chỉ, lắng nghe capture `pointerdown`/`touchstart`/`touchend`/`click`/`keydown` + `visibilitychange`, đặt `navigator.audioSession.type = 'playback'` + buffer im lặng 1 mẫu đánh thức iOS, dùng `decodeAudioDataCompat(arr.slice(0))`, và bật sẵn nhạc nền `'hub'` ngay từ Trang Chủ.
- **Quy tắc rút ra:** Không bao giờ chặn lời gọi `AudioContext.resume()` tiếp theo bằng cờ in-flight boolean; luôn xử lý cả `'suspended'` lẫn `'interrupted'` của iOS Safari.
