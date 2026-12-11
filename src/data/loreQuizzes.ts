import type { ChapterId, LoreQuizDef } from '../types/game';

export const LORE_QUIZZES: readonly LoreQuizDef[] = [
  // =========================================================================
  // CHƯƠNG 1: VĂN LANG – ĐÔNG SƠN (6 câu)
  // =========================================================================
  {
    id: 'quiz_ds_01',
    chapterId: 'dong_son',
    titleVi: 'Hoa Văn Mặt Trống Ngọc Lũ',
    loreExcerptVi:
      'Trên mặt Trống Đồng Ngọc Lũ, vòng tròn trung tâm là hình mặt trời nhiều cánh tỏa sáng, bao quanh bởi hình ảnh sinh hoạt lễ hội và đàn chim Lạc nối đuôi nhau bay vòng tròn.',
    questionVi: 'Đàn chim Lạc trên mặt Trống Đồng Ngọc Lũ bay theo chiều nào?',
    optionsVi: [
      'Ngược chiều kim đồng hồ',
      'Thuận chiều kim đồng hồ',
      'Bay hướng thẳng vào tâm mặt trời',
      'Bay đan xen hai chiều đối ngược nhau',
    ],
    correctIndex: 0,
    explanationVi:
      'Toàn bộ băng hoa văn người múa và chim Lạc trên Trống Đồng Ngọc Lũ đều chuyển động ngược chiều kim đồng hồ — quy ước tạo hình kinh điển của văn hóa Đông Sơn.',
    kpReward: 20,
    grantsChestHint: true,
  },
  {
    id: 'quiz_ds_02',
    chapterId: 'dong_son',
    titleVi: 'Kho Vũ Khí Thành Cổ Loa',
    loreExcerptVi:
      'Các đợt khai quật khảo cổ học tại Cầu Vực gần thành Cổ Loa đã phát hiện hàng vạn mũi tên đồng được đúc hàng loạt bằng khuôn đá nhiều mang.',
    questionVi: 'Mũi tên đồng đặc trưng của thời Âu Lạc tại thành Cổ Loa có hình dạng nào?',
    optionsVi: [
      'Mũi tên hình lá liễu hai cạnh dẹt',
      'Mũi tên đồng ba cạnh đối xứng khí động học',
      'Mũi tên đầu tròn có ngạnh cong',
      'Mũi tên ống rỗng bốn cạnh',
    ],
    correctIndex: 1,
    explanationVi:
      'Mũi tên đồng ba cạnh Cổ Loa có cấu tạo khí động học ổn định, độ xuyên phá cao và được sản xuất chuẩn hóa với số lượng hàng vạn chiếc.',
    kpReward: 15,
    grantsChestHint: true,
  },
  {
    id: 'quiz_ds_03',
    chapterId: 'dong_son',
    titleVi: 'Nền Nông Nghiệp Lúa Nước Đông Sơn',
    loreExcerptVi:
      'Bên cạnh vũ khí và nhạc khí nghi lễ, cư dân Đông Sơn – Âu Lạc đã đúc nhiều loại công cụ sản xuất bằng đồng giúp canh tác hiệu quả trên đất phù sa sông Hồng.',
    questionVi: 'Hiện vật nông cụ bằng đồng tiêu biểu được phát hiện rất nhiều ở Cổ Loa là gì?',
    optionsVi: [
      'Bánh xe nước bằng đồng',
      'Cối xay lúa bằng đồng',
      'Lưỡi cày đồng hình cánh bướm',
      'Liềm gặt tay cầm chạm rồng',
    ],
    correctIndex: 2,
    explanationVi:
      'Lưỡi cày đồng Cổ Loa dáng cánh bướm với họng tra cán chắc chắn đã thúc đẩy mạnh mẽ năng suất trồng lúa nước vùng châu thổ Bắc Bộ.',
    kpReward: 15,
    grantsChestHint: true,
  },
  {
    id: 'quiz_ds_04',
    chapterId: 'dong_son',
    titleVi: 'Thạp Đồng Đào Thịnh',
    loreExcerptVi:
      'Được phát hiện tại tỉnh Yên Bái ven dòng sông Hồng, Thạp Đồng Đào Thịnh là một trong những Bảo vật Quốc gia tiêu biểu nhất của thời đại đồng thau Việt Nam.',
    questionVi: 'Trên nắp Thạp Đồng Đào Thịnh có đúc nổi cụm tượng mang ý nghĩa tín ngưỡng nào?',
    optionsVi: [
      'Tín ngưỡng thờ thần biển',
      'Tín ngưỡng phồn thực cầu sinh sôi nảy nở',
      'Tín ngưỡng thờ bốn linh vật Long – Lân – Quy – Phụng',
      'Tín ngưỡng thờ tổ nghề rèn sắt',
    ],
    correctIndex: 1,
    explanationVi:
      'Cụm tượng tròn trên nắp Thạp Đồng Đào Thịnh biểu trưng trực tiếp cho tín ngưỡng phồn thực của cư dân nông nghiệp lúa nước cổ đại.',
    kpReward: 20,
    grantsChestHint: true,
  },
  {
    id: 'quiz_ds_05',
    chapterId: 'dong_son',
    titleVi: 'Giao Lưu Văn Hóa Cổ Trên Đất Việt',
    loreExcerptVi:
      'Các nhà khảo cổ phát hiện khuyên tai đá ngọc hai đầu thú xuất hiện ở cả không gian văn hóa Đông Sơn lẫn miền Trung và Đông Nam Bộ.',
    questionVi: 'Khuyên tai hai đầu thú bằng đá ngọc là dấu ấn giao lưu giữa văn hóa Đông Sơn và nền văn hóa nào?',
    optionsVi: [
      'Văn hóa Sa Huỳnh',
      'Văn hóa Óc Eo',
      'Văn hóa Hòa Bình',
      'Văn hóa Bắc Sơn',
    ],
    correctIndex: 0,
    explanationVi:
      'Khuyên tai hai đầu thú là trang sức đặc trưng của văn hóa Sa Huỳnh, đồng thời xuất hiện trong các di chỉ Đông Sơn nhờ mạng lưới giao thương ven biển sớm.',
    kpReward: 20,
    grantsChestHint: true,
  },
  {
    id: 'quiz_ds_06',
    chapterId: 'dong_son',
    titleVi: 'Kỹ Thuật Luyện Kim Đông Sơn',
    loreExcerptVi:
      'Thợ đúc đồng thời Hùng Vương biết điều chỉnh tỷ lệ hợp kim đồng – thiếc – chì khác nhau tùy theo công năng của từng loại hiện vật.',
    questionVi: 'Vì sao gương đồng thời Đông Sơn thường có tỷ lệ thiếc cao hơn nhiều hiện vật thông thường?',
    optionsVi: [
      'Để gương nhẹ hơn và dễ nổi trên mặt nước',
      'Để tạo màu đỏ thẫm giống đất nung',
      'Để mặt gương cứng, mài bóng sáng rõ và chống oxy hóa tốt',
      'Để dễ uốn cong gương bằng tay không cần nung nóng',
    ],
    correctIndex: 2,
    explanationVi:
      'Hợp kim đồng giàu thiếc có sắc ánh bạc sáng bóng khi đánh bóng kỹ và bền vững trước quá trình oxy hóa qua hàng ngàn năm.',
    kpReward: 25,
    grantsChestHint: true,
  },

  // =========================================================================
  // CHƯƠNG 2: KINH THÀNH CHĂM PA & THƯƠNG CẢNG CỔ (6 câu)
  // =========================================================================
  {
    id: 'quiz_cp_01',
    chapterId: 'cham_pa',
    titleVi: 'Nghệ Thuật Điêu Khắc Trà Kiệu',
    loreExcerptVi:
      'Thế kỷ X đánh dấu giai đoạn thăng hoa của điêu khắc Chăm Pa với kinh đô Simhapura (Trà Kiệu, Quảng Nam), nơi sản sinh nhiều phù điêu sa thạch mềm mại bậc nhất.',
    questionVi: 'Chất liệu đá chủ đạo tạo nên tượng vũ nữ Apsara và Đài thờ Trà Kiệu là gì?',
    optionsVi: [
      'Đá hoa cương đen',
      'Đá sa thạch',
      'Đá cẩm thạch trắng',
      'Đá bazan núi lửa',
    ],
    correctIndex: 1,
    explanationVi:
      'Đá sa thạch có thớ hạt mịn, dễ chạm khắc chi tiết tinh tế và chịu thời tiết tốt, là vật liệu điêu khắc chủ đạo của nghệ thuật đền tháp Chăm Pa.',
    kpReward: 15,
    grantsChestHint: true,
  },
  {
    id: 'quiz_cp_02',
    chapterId: 'cham_pa',
    titleVi: 'Thánh Địa Mỹ Sơn & Tín Ngưỡng Shiva',
    loreExcerptVi:
      'Tại trung tâm các ngôi đền tháp Mỹ Sơn, bộ biểu tượng Linga–Yoni luôn được đặt ở vị trí trang trọng nhất và đón ánh sáng từ cửa tháp hướng Đông.',
    questionVi: 'Bộ tượng Linga–Yoni trong kiến trúc đền tháp Chăm Pa gắn liền với vị thần chủ nào?',
    optionsVi: [
      'Thần Shiva',
      'Thần biển Poseidon',
      'Thần sấm Indra',
      'Thần gió Vayu',
    ],
    correctIndex: 0,
    explanationVi:
      'Linga–Yoni là biểu tượng tối cao của thần Shiva và năng lượng sáng tạo âm dương trong tôn giáo vương triều Chăm Pa.',
    kpReward: 15,
    grantsChestHint: true,
  },
  {
    id: 'quiz_cp_03',
    chapterId: 'cham_pa',
    titleVi: 'Chim Thần Hộ Pháp Trên Góc Tháp',
    loreExcerptVi:
      'Trên các góc mái tháp phong cách Tháp Mẫm ở Bình Định, hình tượng chim thần dang cánh uy mãnh thường xuất hiện cùng rắn thần Naga.',
    questionVi: 'Chim thần dang cánh chế ngự rắn Naga trong điêu khắc Chăm Pa có tên là gì?',
    optionsVi: [
      'Chim Lạc',
      'Phượng Hoàng',
      'Garuda',
      'Kinnara',
    ],
    correctIndex: 2,
    explanationVi:
      'Garuda là chim thần vật cưỡi của thần Vishnu, thường được chạm nổi ở góc đền tháp Chăm Pa với vai trò hộ pháp trừ tà.',
    kpReward: 20,
    grantsChestHint: true,
  },
  {
    id: 'quiz_cp_04',
    chapterId: 'cham_pa',
    titleVi: 'Vỏ Bọc Kim Loại Quý Kosa',
    loreExcerptVi:
      'Nhiều tấm bia ký bằng chữ Phạn và chữ Chăm cổ nhắc tới lễ hiến cúng Kosa bằng vàng bạc được chế tác cầu kỳ trong hoàng cung.',
    questionVi: 'Mặt nạ nghi lễ Kosa trong đền tháp Chăm Pa được dùng để làm gì?',
    optionsVi: [
      'Đeo cho binh lính khi ra trận',
      'Phủ bọc trang trọng lên trục Linga trong các đại lễ hoàng gia',
      'Treo trước mũi thuyền buôn chống bão',
      'Đặt làm nắp đậy chum gốm đựng lúa',
    ],
    correctIndex: 1,
    explanationVi:
      'Kosa là lớp vỏ kim loại quý chạm gương mặt thần Shiva, được vua Chăm dâng cúng để bọc lên trục Linga trong các nghi lễ trọng đại.',
    kpReward: 25,
    grantsChestHint: true,
  },
  {
    id: 'quiz_cp_05',
    chapterId: 'cham_pa',
    titleVi: 'Trung Tâm Gốm Xuất Khẩu Gò Sành',
    loreExcerptVi:
      'Các cuộc khai quật tại Bình Định cho thấy hệ thống lò nung gốm quy mô lớn tồn tại suốt nhiều thế kỷ ven kinh đô Vijaya xưa.',
    questionVi: 'Sản phẩm của trung tâm lò gốm Gò Sành nổi tiếng nhờ đặc điểm nào?',
    optionsVi: [
      'Gốm đất nung thô không tráng men, chỉ dùng nội địa',
      'Sứ vẽ men lam cobalt có xuất xứ từ đồng bằng sông Hồng',
      'Gốm sành nung nhiệt cao phủ men nâu vàng, xuất khẩu rộng qua đường biển',
      'Gốm thủy tinh thổi màu lục bảo',
    ],
    correctIndex: 2,
    explanationVi:
      'Gốm Gò Sành có xương sành đanh chắc, men nâu vàng đặc trưng và được tìm thấy tại nhiều con tàu đắm cũng như cảng thị cổ khắp Đông Nam Á.',
    kpReward: 20,
    grantsChestHint: true,
  },
  {
    id: 'quiz_cp_06',
    chapterId: 'cham_pa',
    titleVi: 'Con Đường Tơ Lụa Trên Biển Miền Trung',
    loreExcerptVi:
      'Nằm ở vị trí cửa sông Thu Bồn hướng ra Cù Lao Chàm, thương cảng Đại Chiêm (tiền thân vùng cảng Hội An) từng đón thuyền buôn từ khắp châu Á.',
    questionVi: 'Mặt hàng đặc sản nổi tiếng bậc nhất của Chăm Pa từng được thương nhân quốc tế săn đón tại thương cảng cổ là gì?',
    optionsVi: [
      'Trầm hương và các sản vật hương liệu quý',
      'Lông thú vùng băng giá',
      'Đá hổ phách vùng Baltic',
      'Thủy tinh pha lê Venice',
    ],
    correctIndex: 0,
    explanationVi:
      'Trầm hương Chăm Pa cùng hồ tiêu, vàng và gốm Gò Sành là những mặt hàng xuất khẩu danh tiếng bậc nhất trên tuyến hàng hải cổ.',
    kpReward: 20,
    grantsChestHint: true,
  },

  // =========================================================================
  // CHƯƠNG 3: HOÀNG THÀNH CỐ ĐÔ (6 câu)
  // =========================================================================
  {
    id: 'quiz_ic_01',
    chapterId: 'imperial_citadel',
    titleVi: 'Đồng Tiền Tự Chủ Đầu Tiên Của Việt Nam',
    loreExcerptVi:
      'Sau khi thống nhất đất nước và lập nhà nước Đại Cồ Việt, triều đình Hoa Lư đã ban hành đồng tiền đúc bằng đồng mang niên hiệu riêng năm 970.',
    questionVi: 'Đồng tiền đồng đầu tiên do triều đại độc lập của Việt Nam tự đúc có tên là gì?',
    optionsVi: [
      'Thái Bình Hưng Bảo',
      'Thuận Thiên Đại Bảo',
      'Minh Mạng Thông Bảo',
      'Cảnh Hưng Thông Bảo',
    ],
    correctIndex: 0,
    explanationVi:
      'Tiền đồng Thái Bình Hưng Bảo được vua Đinh Tiên Hoàng cho đúc năm 970, đánh dấu nền tự chủ tiền tệ đầu tiên của quốc gia Đại Cồ Việt.',
    kpReward: 15,
    grantsChestHint: true,
  },
  {
    id: 'quiz_ic_02',
    chapterId: 'imperial_citadel',
    titleVi: 'Biểu Tượng Kiến Trúc Cung Điện Thời Lý',
    loreExcerptVi:
      'Tại khu di sản Hoàng thành Thăng Long, các nhà khảo cổ tìm thấy nhiều phiến đất nung chạm lộng hình lá bồ đề tinh xảo dùng trang trí mái điện.',
    questionVi: 'Hình tượng linh vật đặc trưng chạm nổi bên trong Lá Đề thời Lý mang đặc điểm gì?',
    optionsVi: [
      'Rồng thân mập ngắn, chân ba móng thẳng đứng',
      'Rồng thân thon dài uốn lượn mềm mại giữa mây lửa',
      'Sư tử có cánh theo phong cách Tây Á',
      'Hổ trắng chầu mặt trăng',
    ],
    correctIndex: 1,
    explanationVi:
      'Rồng thời Lý có dáng thon dài uốn khúc nhịp nhàng, bờm bay thanh thoát — kiệt tác mỹ thuật đậm dấu ấn văn hóa Đại Việt thế kỷ XI–XII.',
    kpReward: 20,
    grantsChestHint: true,
  },
  {
    id: 'quiz_ic_03',
    chapterId: 'imperial_citadel',
    titleVi: 'Huyền Thoại Gốm Hoa Lam Chu Đậu',
    loreExcerptVi:
      'Một chiếc bình gốm hoa lam vẽ cúc dây mang dòng chữ ghi niên đại 1450 lưu giữ tại bảo tàng Topkapi (Thổ Nhĩ Kỳ) đã giúp thế giới tái phát hiện dòng gốm cổ Chu Đậu.',
    questionVi: 'Gốm hoa lam Chu Đậu nổi danh thời Lê Sơ có cái nôi sản xuất ở địa phương nào?',
    optionsVi: [
      'Bình Định',
      'Hải Dương',
      'Quảng Nam',
      'Đồng Nai',
    ],
    correctIndex: 1,
    explanationVi:
      'Làng gốm Chu Đậu (Nam Sách, Hải Dương) là trung tâm sản xuất gốm sứ hoa lam xuất khẩu đỉnh cao của Đại Việt thế kỷ XV–XVI.',
    kpReward: 20,
    grantsChestHint: true,
  },
  {
    id: 'quiz_ic_04',
    chapterId: 'imperial_citadel',
    titleVi: 'Kim Bảo Tối Cao Của Triều Đình',
    loreExcerptVi:
      'Trong hệ thống ấn triện phong kiến, các kim bảo bằng vàng ròng được đúc với nghi thức đặc biệt để biểu trưng cho quyền uy tối thượng của nhà vua.',
    questionVi: 'Quai cầm của Ấn Vàng Hoàng Đế Chi Bảo triều Nguyễn được đúc tạo hình linh vật nào?',
    optionsVi: [
      'Chim phượng đang sải cánh',
      'Rùa vàng đội bia đá',
      'Rồng uốn lượn năm móng ngẩng đầu uy nghi',
      'Kỳ lân ngồi chầu',
    ],
    correctIndex: 2,
    explanationVi:
      'Ấn Vàng Hoàng Đế Chi Bảo đúc năm Minh Mạng thứ 4 (1823) có quai rồng uốn năm móng uy nghiêm và mặt ấn khắc chữ triện “Hoàng Đế Chi Bảo”.',
    kpReward: 25,
    grantsChestHint: true,
  },
  {
    id: 'quiz_ic_05',
    chapterId: 'imperial_citadel',
    titleVi: 'Gốm Men Ngọc Thời Trần',
    loreExcerptVi:
      'Tầng văn hóa thời Trần tại Hoàng thành Thăng Long và phủ Thiên Trường lưu giữ nhiều bát đĩa phủ lớp men xanh lục trong bóng như ngọc.',
    questionVi: 'Hoa văn khắc chìm phổ biến nhất trong lòng đĩa gốm men ngọc thời Trần là gì?',
    optionsVi: [
      'Hoa sen và cánh sen thanh nhã',
      'Cối xay gió châu Âu',
      'Chiến thuyền bọc thép',
      'Kim tự tháp bậc thang',
    ],
    correctIndex: 0,
    explanationVi:
      'Hình ảnh hoa sen khắc chìm dưới lớp men ngọc xanh dịu thể hiện sâu sắc tinh thần thanh tao và ảnh hưởng Thiền phái Trúc Lâm thời Trần.',
    kpReward: 15,
    grantsChestHint: true,
  },
  {
    id: 'quiz_ic_06',
    chapterId: 'imperial_citadel',
    titleVi: 'Ý Nghĩa Ngọc Bội Trong Triều Phục',
    loreExcerptVi:
      'Các bậc vương công và đại thần khi vào chầu thường đeo ngọc bội chạm rồng phụng bên hông triều phục bằng dây lụa tết.',
    questionVi: 'Ngoài giá trị trang sức, tiếng va chạm nhẹ của ngọc bội khi bước đi mang hàm ý lễ nghi nào?',
    optionsVi: [
      'Để báo hiệu giờ đổi phiên gác ngoài cổng thành',
      'Nhắc nhở người đeo giữ nhịp bước khoan thai, chuẩn mực của bậc quân tử',
      'Dùng thay cho chuông gọi ngựa chiến',
      'Để xua đuổi côn trùng trong mùa mưa',
    ],
    correctIndex: 1,
    explanationVi:
      'Trong lễ nghi cung đình cổ, âm thanh thanh thoát của ngọc bội giúp giữ tiết tấu đi đứng điềm đạm, trang nghiêm khi hành lễ.',
    kpReward: 20,
    grantsChestHint: true,
  },
] as const;

export const LORE_QUIZZES_BY_ID: Record<string, LoreQuizDef> = LORE_QUIZZES.reduce(
  (acc, quiz) => {
    acc[quiz.id] = quiz;
    return acc;
  },
  {} as Record<string, LoreQuizDef>,
);

export const LORE_QUIZZES_BY_CHAPTER: Record<ChapterId, readonly LoreQuizDef[]> = {
  dong_son: LORE_QUIZZES.filter((q) => q.chapterId === 'dong_son'),
  cham_pa: LORE_QUIZZES.filter((q) => q.chapterId === 'cham_pa'),
  imperial_citadel: LORE_QUIZZES.filter((q) => q.chapterId === 'imperial_citadel'),
};

export function getLoreQuizzesByChapter(chapterId: ChapterId): readonly LoreQuizDef[] {
  return LORE_QUIZZES_BY_CHAPTER[chapterId];
}
