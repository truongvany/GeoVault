import type { ArtifactDef, ArtifactRarity, ChapterId } from '../types/game';
import { RARITY_REWARDS } from './dropTables';

export const ARTIFACTS: readonly ArtifactDef[] = [
  // =========================================================================
  // CHƯƠNG 1: THUNG LŨNG VĂN LANG – ĐÔNG SƠN (1 HT · 2 ST · 3 H · 2 PT = 8)
  // =========================================================================
  {
    id: 'ds_ngoc_lu_drum',
    chapterId: 'dong_son',
    nameVi: 'Trống Đồng Ngọc Lũ',
    rarity: 'legendary',
    eraVi: 'Thế kỷ III–II TCN (Văn hóa Đông Sơn)',
    materialVi: 'Đồng thau hợp kim pha chì – thiếc đúc khuôn sáp ong',
    summaryVi:
      'Tuyệt tác đỉnh cao của nghệ thuật đúc đồng cổ Việt Nam, được phát hiện tại Hà Nam cuối thế kỷ XIX. Chính giữa mặt trống khắc ngôi sao 14 cánh rực rỡ bao quanh bởi các vành hoa văn chim Lạc bay ngược chiều kim đồng hồ, nhà sàn mái cong và cảnh lễ hội giã gạo. Không chỉ là nhạc khí nghi lễ cầu mưa thuận gió hòa, trống còn biểu trưng cho quyền uy của thủ lĩnh cư dân Việt cổ.',
    baseKp: RARITY_REWARDS.legendary.baseKp,
    duplicateRf: RARITY_REWARDS.legendary.duplicateRf,
    meshKind: 'dong_son_bronze_drum',
  },
  {
    id: 'ds_figurine_dagger',
    chapterId: 'dong_son',
    nameVi: 'Dao Găm Cán Tượng Người',
    rarity: 'epic',
    eraVi: 'Thế kỷ IV–II TCN (Văn hóa Đông Sơn)',
    materialVi: 'Đồng thau đúc liền khối, chạm khắc tinh xảo',
    summaryVi:
      'Thanh dao găm nghi lễ nổi tiếng với phần chuôi đúc tượng quý tộc Đông Sơn đứng thẳng, hai tay chống nạnh, đầu đội khăn vấn và đeo vòng tai lớn. Kiểu dáng cân đối và đường nét sắc sảo cho thấy trình độ tạo hình nhân thể bậc thầy của nghệ nhân đúc đồng cổ. Hiện vật vừa là vũ khí hộ thân, vừa là tín vật khẳng định địa vị cao quý trong cộng đồng Văn Lang.',
    baseKp: RARITY_REWARDS.epic.baseKp,
    duplicateRf: RARITY_REWARDS.epic.duplicateRf,
    meshKind: 'dong_son_dagger',
  },
  {
    id: 'ds_dao_thinh_jar',
    chapterId: 'dong_son',
    nameVi: 'Thạp Đồng Đào Thịnh',
    rarity: 'epic',
    eraVi: 'Thế kỷ IV–III TCN (Văn hóa Đông Sơn)',
    materialVi: 'Đồng thau đúc khuôn hai mang cỡ lớn',
    summaryVi:
      'Chiếc thạp đồng cỡ lớn nhất từng được khai quật thuộc văn hóa Đông Sơn, phát hiện ven sông Hồng tỉnh Yên Bái. Quanh thân thạp khắc dải thuyền chiến dài chở chiến binh đội mũ lông chim, xen giữa các băng hoa văn hình học và chim nước sống động. Trên nắp thạp đúc nổi tượng tròn biểu trưng cho tín ngưỡng phồn thực và khát vọng sinh sôi của cư dân nông nghiệp cổ.',
    baseKp: RARITY_REWARDS.epic.baseKp,
    duplicateRf: RARITY_REWARDS.epic.duplicateRf,
    meshKind: 'dong_son_bronze_jar',
  },
  {
    id: 'ds_co_loa_plowshare',
    chapterId: 'dong_son',
    nameVi: 'Lưỡi Cày Đồng Cổ Loa',
    rarity: 'rare',
    eraVi: 'Thế kỷ III–II TCN (Thời kỳ Âu Lạc)',
    materialVi: 'Đồng thau đúc khuôn hai mang dày bản',
    summaryVi:
      'Lưỡi cày hình cánh bướm có họng tra cán chắc chắn, được tìm thấy với số lượng lớn tại khu di tích thành Cổ Loa. Sự phổ biến của lưỡi cày đồng đánh dấu bước nhảy vọt về năng suất canh tác lúa nước vùng đồng bằng sông Hồng. Nhờ công cụ này, cư dân Âu Lạc khai phá hiệu quả đất phù sa nặng và tích lũy nguồn lương thực dồi dào.',
    baseKp: RARITY_REWARDS.rare.baseKp,
    duplicateRf: RARITY_REWARDS.rare.duplicateRf,
    meshKind: 'dong_son_plowshare',
  },
  {
    id: 'ds_battle_axe',
    chapterId: 'dong_son',
    nameVi: 'Rìu Chiến Đông Sơn',
    rarity: 'rare',
    eraVi: 'Thế kỷ V–II TCN (Văn hóa Đông Sơn)',
    materialVi: 'Đồng thau pha thiếc tăng độ cứng cạnh lưỡi',
    summaryVi:
      'Mẫu rìu chiến lưỡi xéo hình chiếc hài đặc trưng không thể nhầm lẫn của chiến binh Đông Sơn. Trên bản rìu thường đúc chìm hình chó săn, hươu nai hoặc thuyền độc mộc, kết hợp hài hòa giữa công năng thực chiến và thẩm mỹ. Rìu được tra vào cán gỗ cong chắc chắn, rất linh hoạt trong cận chiến lẫn nghi thức võ cổ.',
    baseKp: RARITY_REWARDS.rare.baseKp,
    duplicateRf: RARITY_REWARDS.rare.duplicateRf,
    meshKind: 'dong_son_battle_axe',
  },
  {
    id: 'ds_lac_bird_mirror',
    chapterId: 'dong_son',
    nameVi: 'Gương Đồng Chim Lạc',
    rarity: 'rare',
    eraVi: 'Thế kỷ II TCN – Thế kỷ I SCN (Hậu kỳ Đông Sơn)',
    materialVi: 'Đồng thau hàm lượng thiếc cao mài bóng',
    summaryVi:
      'Chiếc gương đồng tròn có một mặt đánh bóng sáng như gương và mặt lưng đúc nổi núm xỏ dây cùng vành chim Lạc sải cánh. Kỹ thuật pha tỷ lệ thiếc cao giúp mặt gương phản chiếu rõ nét và chống oxy hóa tốt qua hàng thiên niên kỷ. Hiện vật phản ánh đời sống thẩm mỹ tinh tế và sự giao lưu văn hóa sớm của cư dân Việt cổ.',
    baseKp: RARITY_REWARDS.rare.baseKp,
    duplicateRf: RARITY_REWARDS.rare.duplicateRf,
    meshKind: 'dong_son_bronze_mirror',
  },
  {
    id: 'ds_two_headed_earring',
    chapterId: 'dong_son',
    nameVi: 'Khuyên Tai Hai Đầu Thú',
    rarity: 'common',
    eraVi: 'Thế kỷ IV–I TCN (Giao lưu Đông Sơn – Sa Huỳnh)',
    materialVi: 'Đá ngọc bích xanh (nephrite) mài khoan thủ công',
    summaryVi:
      'Món trang sức tinh xảo chạm khắc đôi đầu thú có sừng cong đối xứng trên nền đá ngọc xanh dịu mắt. Loại khuyên tai này xuất hiện dọc tuyến giao thương cổ giữa văn hóa Đông Sơn ở miền Bắc và văn hóa Sa Huỳnh ở miền Trung. Kỹ thuật cưa mài đá cứng hoàn toàn thủ công chứng tỏ bàn tay khéo léo phi thường của thợ chế tác cổ đại.',
    baseKp: RARITY_REWARDS.common.baseKp,
    duplicateRf: RARITY_REWARDS.common.duplicateRf,
    meshKind: 'dong_son_earring',
  },
  {
    id: 'ds_three_edged_arrow',
    chapterId: 'dong_son',
    nameVi: 'Mũi Tên Đồng Ba Cạnh',
    rarity: 'common',
    eraVi: 'Thế kỷ III–II TCN (Thành Cổ Loa — Âu Lạc)',
    materialVi: 'Đồng thau đúc khuôn ba mang chuẩn hóa',
    summaryVi:
      'Hàng vạn mũi tên đồng ba cạnh sắc bén từng được khai quật trong các hố kho vũ khí tại thành Cổ Loa, gắn liền với truyền thuyết nỏ thần Liên Châu. Thiết kế ba cánh đối xứng khí động học giúp mũi tên bay thẳng, xuyên giáp tốt và đạt tầm bắn xa vượt trội. Đây là bằng chứng sống động về nền công nghiệp quốc phòng quy mô lớn thời An Dương Vương.',
    baseKp: RARITY_REWARDS.common.baseKp,
    duplicateRf: RARITY_REWARDS.common.duplicateRf,
    meshKind: 'dong_son_arrowheads',
  },

  // =========================================================================
  // CHƯƠNG 2: KINH THÀNH CHĂM PA & THƯƠNG CẢNG CỔ (2 HT · 2 ST · 2 H · 2 PT = 8)
  // =========================================================================
  {
    id: 'cp_apsara_statue',
    chapterId: 'cham_pa',
    nameVi: 'Tượng Vũ Nữ Apsara',
    rarity: 'legendary',
    eraVi: 'Thế kỷ X (Phong cách Trà Kiệu — Chăm Pa)',
    materialVi: 'Đá sa thạch xám mịn điêu khắc phù điêu cao',
    summaryVi:
      'Kiệt tác điêu khắc Chăm Pa miêu tả tiên nữ Apsara đang uyển chuyển trong điệu múa cung đình, khuôn mặt hiền hòa và trang sức hạt chuỗi tinh tế. Đường cong hình chữ S mềm mại biến khối đá sa thạch thô cứng trở nên sống động như có hơi thở âm nhạc. Tác phẩm đại diện cho thời kỳ hoàng kim rực rỡ nhất của nghệ thuật tạo hình Trà Kiệu.',
    baseKp: RARITY_REWARDS.legendary.baseKp,
    duplicateRf: RARITY_REWARDS.legendary.duplicateRf,
    meshKind: 'champa_apsara',
  },
  {
    id: 'cp_golden_crown',
    chapterId: 'cham_pa',
    nameVi: 'Vương Miện Vàng Chăm Pa',
    rarity: 'legendary',
    eraVi: 'Thế kỷ VIII–X (Vương quốc Chăm Pa)',
    materialVi: 'Vàng ròng gò chạm nổi kết hợp đính đá quý',
    summaryVi:
      'Chiếc mũ miện bằng vàng chạm trổ hoa văn lá sen, hình ngọn lửa thiêng và các tầng chóp thuôn cao uy nghi của hoàng gia Chăm Pa. Kỹ thuật gò mỏng, hàn hạt vàng li ti (granulation) đạt độ hoàn mỹ tương đương các trung tâm kim hoàn lớn đương thời ở Đông Nam Á. Vương miện thường được dâng lên các vị thần bảo hộ vương triều tại đền tháp Mỹ Sơn hoặc Đồng Dương.',
    baseKp: RARITY_REWARDS.legendary.baseKp,
    duplicateRf: RARITY_REWARDS.legendary.duplicateRf,
    meshKind: 'champa_golden_crown',
  },
  {
    id: 'cp_tra_kieu_pedestal',
    chapterId: 'cham_pa',
    nameVi: 'Đài Thờ Trà Kiệu',
    rarity: 'epic',
    eraVi: 'Thế kỷ X (Kinh đô Simhapura — Quảng Nam)',
    materialVi: 'Đá sa thạch vàng chạm khắc tứ diện',
    summaryVi:
      'Đài thờ vuông đặt tại trung tâm điện thờ, bốn mặt chạm nổi liên hoàn các phân cảnh sử thi Ramayana và hàng vũ công dâng hoa. Bố cục chặt chẽ cùng đường chạm sâu sắc nét cho phép ánh nến trong tháp tạo hiệu ứng sáng tối đầy huyền bí. Hiện vật là tài liệu quý giá giúp giải mã kiến trúc, trang phục và đời sống tín ngưỡng Chăm Pa cổ.',
    baseKp: RARITY_REWARDS.epic.baseKp,
    duplicateRf: RARITY_REWARDS.epic.duplicateRf,
    meshKind: 'champa_tra_kieu_altar',
  },
  {
    id: 'cp_garuda_relief',
    chapterId: 'cham_pa',
    nameVi: 'Phù Điêu Chim Thần Garuda',
    rarity: 'epic',
    eraVi: 'Thế kỷ XII–XIII (Phong cách Tháp Mẫm — Bình Định)',
    materialVi: 'Đá sa thạch hạt trung chạm nổi khối sâu',
    summaryVi:
      'Bức phù điêu góc tháp tạc chim thần Garuda dang rộng đôi cánh hùng dũng, mỏ khoằm sắc bén và đôi chân chế ngự rắn thần Naga. Trong thần thoại Ấn Độ giáo tiếp biến tại Chăm Pa, Garuda tượng trưng cho ánh sáng mặt trời, sức mạnh hộ pháp và bảo vệ đền tháp khỏi tà khí. Phong cách Tháp Mẫm nổi bật với khối hình bề thế và họa tiết trang sức rậm rạp giàu kịch tính.',
    baseKp: RARITY_REWARDS.epic.baseKp,
    duplicateRf: RARITY_REWARDS.epic.duplicateRf,
    meshKind: 'champa_garuda_relief',
  },
  {
    id: 'cp_linga_yoni',
    chapterId: 'cham_pa',
    nameVi: 'Linga–Yoni Đá Chạm',
    rarity: 'rare',
    eraVi: 'Thế kỷ VII–XI (Thánh địa Mỹ Sơn)',
    materialVi: 'Đá sa thạch xanh nguyên khối mài nhẵn',
    summaryVi:
      'Biểu tượng thờ phụng trung tâm trong các ngôi đền thờ thần Shiva của người Chăm cổ, hợp nhất trục trụ Linga và bệ vuông có vòi thoát nước thiêng Yoni. Bộ tượng thể hiện triết lý cân bằng âm dương và nguồn năng lượng sáng tạo vĩnh hằng của vũ trụ. Nhiều bộ Linga–Yoni lớn tại Mỹ Sơn vẫn giữ nguyên đường mài sắc cạnh sau hơn một nghìn năm.',
    baseKp: RARITY_REWARDS.rare.baseKp,
    duplicateRf: RARITY_REWARDS.rare.duplicateRf,
    meshKind: 'champa_linga_yoni',
  },
  {
    id: 'cp_kosa_mask',
    chapterId: 'cham_pa',
    nameVi: 'Mặt Nạ Nghi Lễ Kosa',
    rarity: 'rare',
    eraVi: 'Thế kỷ IX–XI (Vương quốc Chăm Pa)',
    materialVi: 'Vàng pha bạc gò khuôn chạm chìm chân dung thần',
    summaryVi:
      'Vỏ bọc kim loại quý Kosa dùng để phủ lên trục Linga trong các đại lễ hoàng gia, phía trước gò nổi khuôn mặt thần Shiva có con mắt thứ ba trên trán. Trên bia ký Chăm cổ thường ghi lại việc các quốc vương hiến cúng Kosa chạm ngọc để cầu phúc cho đất nước. Do chế tác bằng kim loại quý, các hiện vật Kosa nguyên vẹn ngày nay cực kỳ hiếm gặp.',
    baseKp: RARITY_REWARDS.rare.baseKp,
    duplicateRf: RARITY_REWARDS.rare.duplicateRf,
    meshKind: 'champa_kosa_mask',
  },
  {
    id: 'cp_go_sanh_vase',
    chapterId: 'cham_pa',
    nameVi: 'Bình Gốm Gò Sành',
    rarity: 'common',
    eraVi: 'Thế kỷ XIV–XV (Lò gốm Gò Sành — Bình Định)',
    materialVi: 'Đất sét sành nung nhiệt độ cao, phủ men nâu vàng',
    summaryVi:
      'Chiếc bình vai tròn cổ thon sản xuất tại trung tâm gốm Gò Sành nổi tiếng ven kinh đô Vijaya xưa. Xương gốm đanh chắc, lớp men nâu vàng mộc mạc cùng các đường khắc chìm sóng nước đặc trưng cho mỹ thuật gốm Chăm hậu kỳ. Gốm Gò Sành từng theo các thương thuyền vượt biển tới tận Philippines, Indonesia và Tây Á.',
    baseKp: RARITY_REWARDS.common.baseKp,
    duplicateRf: RARITY_REWARDS.common.duplicateRf,
    meshKind: 'champa_go_sanh_vase',
  },
  {
    id: 'cp_hoi_an_gold_coin',
    chapterId: 'cham_pa',
    nameVi: 'Tiền Vàng Hội An Cổ',
    rarity: 'common',
    eraVi: 'Thế kỷ X–XV (Thương cảng Đại Chiêm — Cù Lao Chàm)',
    materialVi: 'Vàng hợp kim dập nổi ký hiệu cổ',
    summaryVi:
      'Đồng tiền vàng nhỏ dập nổi hoa văn cánh sen và chữ cổ, được tìm thấy dọc tuyến thương cảng Đại Chiêm và vùng biển Hội An. Tiền tệ kim loại quý đóng vai trò phương tiện thanh toán quan trọng trong giao thương trầm hương, hồ tiêu và gốm sứ quốc tế. Hiện vật minh chứng cho vị thế mắt xích thương mại biển sầm uất bậc nhất miền Trung xưa.',
    baseKp: RARITY_REWARDS.common.baseKp,
    duplicateRf: RARITY_REWARDS.common.duplicateRf,
    meshKind: 'champa_gold_coin',
  },

  // =========================================================================
  // CHƯƠNG 3: HOÀNG THÀNH CỐ ĐÔ (2 HT · 2 ST · 2 H · 2 PT = 8)
  // =========================================================================
  {
    id: 'ic_imperial_gold_seal',
    chapterId: 'imperial_citadel',
    nameVi: 'Ấn Vàng Hoàng Đế Chi Bảo',
    rarity: 'legendary',
    eraVi: 'Thế kỷ XIX (Triều Nguyễn — Cố đô Huế)',
    materialVi: 'Vàng mười đúc nguyên khối, quai rồng uốn năm móng',
    summaryVi:
      'Kim bảo tối cao của vương triều phong kiến Việt Nam, đúc bằng vàng ròng với phần núm ấn là tượng rồng uốn lượn uy nghiêm, đầu ngẩng cao đầy khí phách. Mặt ấn khắc bốn chữ triện “Hoàng Đế Chi Bảo” sắc nét, dùng đóng trên các chiếu chỉ trọng đại và văn kiện ngoại giao quốc gia. Hiện vật là biểu tượng thiêng liêng của chủ quyền và nghệ thuật kim hoàn cung đình đỉnh cao.',
    baseKp: RARITY_REWARDS.legendary.baseKp,
    duplicateRf: RARITY_REWARDS.legendary.duplicateRf,
    meshKind: 'imperial_gold_seal',
  },
  {
    id: 'ic_royal_scroll',
    chapterId: 'imperial_citadel',
    nameVi: 'Tranh Cuộn Hoàng Triều',
    rarity: 'legendary',
    eraVi: 'Thế kỷ XVII–XVIII (Cố đô Thăng Long — Đàng Ngoài)',
    materialVi: 'Lụa tơ tằm bồi giấy dó, màu khoáng tự nhiên và nhũ vàng',
    summaryVi:
      'Bức trường quyển cung đình vẽ cảnh thiết triều và lễ hội thuyền rồng trên sông Nhị Hà bằng nét bút công bút tỉ mỉ kết hợp điểm xuyết nhũ vàng. Trục cuộn bằng gỗ trắc nạm ngà bảo quản cuộn lụa bên trong suốt hàng thế kỷ tránh ẩm mốc. Bức họa là tư liệu trực quan vô giá về kiến trúc cung điện, nghi trượng và trang phục quan lại Đại Việt.',
    baseKp: RARITY_REWARDS.legendary.baseKp,
    duplicateRf: RARITY_REWARDS.legendary.duplicateRf,
    meshKind: 'imperial_royal_scroll',
  },
  {
    id: 'ic_chu_dau_vase',
    chapterId: 'imperial_citadel',
    nameVi: 'Bình Gốm Hoa Lam Chu Đậu',
    rarity: 'epic',
    eraVi: 'Thế kỷ XV–XVI (Thời Lê Sơ — Hải Dương)',
    materialVi: 'Sứ xương trắng mịn vẽ men lam cobalt dưới men trong',
    summaryVi:
      'Chiếc bình tỳ bà dáng thanh thoát trang trí hoa cúc dây, cánh sen và phong cảnh sơn thủy bằng sắc xanh cobalt đằm thắm đặc trưng của gốm Chu Đậu. Được mệnh danh là “gốm đạo”, gốm Chu Đậu thời Lê Sơ từng xuất khẩu rộng rãi sang Nhật Bản, Thổ Nhĩ Kỳ và nhiều hoàng cung châu Á. Đường nét phóng khoáng mà chuẩn mực thể hiện đỉnh cao của nghề gốm Việt Nam cổ truyền.',
    baseKp: RARITY_REWARDS.epic.baseKp,
    duplicateRf: RARITY_REWARDS.epic.duplicateRf,
    meshKind: 'imperial_chu_dau_vase',
  },
  {
    id: 'ic_ly_dragon_bodhi_leaf',
    chapterId: 'imperial_citadel',
    nameVi: 'Lá Đề Rồng Thời Lý',
    rarity: 'epic',
    eraVi: 'Thế kỷ XI–XII (Hoàng thành Thăng Long — Thời Lý)',
    materialVi: 'Đất nung mịn chạm lộng hai mặt phủ lớp trang trí tinh xảo',
    summaryVi:
      'Vật liệu trang trí bờ nóc cung điện Thăng Long có dáng lá bồ đề mềm mại, bên trong chạm nổi đôi rồng thời Lý uốn khúc nhịp nhàng giữa mây lửa. Rồng thời Lý nổi tiếng với thân thon dài, bờm bay thanh thoát và dáng vẻ hiền hòa gắn liền tinh thần Phật giáo Đại Việt. Đây là hiện vật biểu tượng bậc nhất khai quật tại khu di sản Hoàng thành Thăng Long.',
    baseKp: RARITY_REWARDS.epic.baseKp,
    duplicateRf: RARITY_REWARDS.epic.duplicateRf,
    meshKind: 'imperial_bodhi_leaf',
  },
  {
    id: 'ic_ceremonial_sword',
    chapterId: 'imperial_citadel',
    nameVi: 'Kiếm Nghi Lễ Nạm Ngọc',
    rarity: 'rare',
    eraVi: 'Thế kỷ XVII–XIX (Vũ khố Hoàng triều)',
    materialVi: 'Thép rèn nhiều lớp, chuôi vàng đồng khảm ngọc và đồi mồi',
    summaryVi:
      'Thanh bảo kiếm nghi trượng mang theo bên mình các bậc võ quan đại thần trong những dịp đại triều và xuất chinh. Lưỡi kiếm rèn gọn nhẹ có rãnh thoát máu sắc sảo, còn chuôi và bao kiếm chạm hoa văn hồi văn, khảm ngọc bích đầy uy nghi. Hiện vật kết hợp giữa kỹ nghệ luyện thép tinh nhuệ và nghệ thuật trang trí cung đình cầu kỳ.',
    baseKp: RARITY_REWARDS.rare.baseKp,
    duplicateRf: RARITY_REWARDS.rare.duplicateRf,
    meshKind: 'imperial_ceremonial_sword',
  },
  {
    id: 'ic_dragon_phoenix_jade',
    chapterId: 'imperial_citadel',
    nameVi: 'Ngọc Bội Long Phụng',
    rarity: 'rare',
    eraVi: 'Thế kỷ XV–XVIII (Hoàng cung Đại Việt)',
    materialVi: 'Ngọc phỉ thúy trắng xanh chạm lộng thủ công',
    summaryVi:
      'Miếng ngọc bội đeo đai triều phục chạm lộng hình rồng chầu phụng múa, đường nét uốn lượn xuyên thấu mượt mà không một vết nứt. Trong lễ nghi cung đình xưa, tiếng ngọc bội va chạm thanh thoát khi bước đi nhắc nhở bậc quân tử giữ dáng vẻ khoan thai, chuẩn mực. Chất ngọc sáng trong và độ hoàn thiện tinh vi cho thấy đây là vật phẩm dành riêng cho hoàng tộc.',
    baseKp: RARITY_REWARDS.rare.baseKp,
    duplicateRf: RARITY_REWARDS.rare.duplicateRf,
    meshKind: 'imperial_jade_pendant',
  },
  {
    id: 'ic_tran_celadon_plate',
    chapterId: 'imperial_citadel',
    nameVi: 'Đĩa Gốm Men Ngọc Thời Trần',
    rarity: 'common',
    eraVi: 'Thế kỷ XIII–XIV (Thời Trần — Thăng Long & Thiên Trường)',
    materialVi: 'Gốm xương trắng phủ men ngọc xanh lục trong bóng',
    summaryVi:
      'Chiếc đĩa lòng sâu tráng lớp men ngọc xanh dịu như ngọc bích, bên trong khắc chìm hoa sen nở dưới men vô cùng thanh nhã. Gốm men ngọc thời Trần đạt đến độ trong và bóng mượt cao, thường xuất hiện trong các tầng đất cung điện Thăng Long và phủ Thiên Trường. Kiểu dáng giản dị mà sang trọng phản ánh mỹ cảm thiền định sâu sắc của văn hóa Đại Việt thời Trần.',
    baseKp: RARITY_REWARDS.common.baseKp,
    duplicateRf: RARITY_REWARDS.common.duplicateRf,
    meshKind: 'imperial_celadon_plate',
  },
  {
    id: 'ic_thai_binh_coin',
    chapterId: 'imperial_citadel',
    nameVi: 'Tiền Đồng Thái Bình Hưng Bảo',
    rarity: 'common',
    eraVi: 'Năm 970 SCN (Triều Đinh — Nhà nước Đại Cồ Việt)',
    materialVi: 'Đồng hợp kim đúc khuôn tròn lỗ vuông',
    summaryVi:
      'Đồng tiền đồng đầu tiên do một triều đại độc lập của Việt Nam tự chủ đúc và phát hành dưới triều vua Đinh Tiên Hoàng năm 970. Mặt trước đúc nổi bốn chữ “Thái Bình Hưng Bảo”, mặt sau có chữ “Đinh” đánh dấu niên hiệu và quyền tự chủ tài chính quốc gia. Dù nhỏ bé, đồng tiền là cột mốc lịch sử vĩ đại khẳng định nền độc lập toàn vẹn của dân tộc.',
    baseKp: RARITY_REWARDS.common.baseKp,
    duplicateRf: RARITY_REWARDS.common.duplicateRf,
    meshKind: 'imperial_bronze_coin',
  },
] as const;

export const ARTIFACTS_BY_ID: Record<string, ArtifactDef> = ARTIFACTS.reduce(
  (acc, artifact) => {
    acc[artifact.id] = artifact;
    return acc;
  },
  {} as Record<string, ArtifactDef>,
);

export const ARTIFACTS_BY_CHAPTER: Record<ChapterId, readonly ArtifactDef[]> = {
  dong_son: ARTIFACTS.filter((a) => a.chapterId === 'dong_son'),
  cham_pa: ARTIFACTS.filter((a) => a.chapterId === 'cham_pa'),
  imperial_citadel: ARTIFACTS.filter((a) => a.chapterId === 'imperial_citadel'),
};

export function getArtifactById(id: string): ArtifactDef | undefined {
  return ARTIFACTS_BY_ID[id];
}

export function getArtifactsByChapter(chapterId: ChapterId): readonly ArtifactDef[] {
  return ARTIFACTS_BY_CHAPTER[chapterId];
}

export function getArtifactsByChapterAndRarity(
  chapterId: ChapterId,
  rarity: ArtifactRarity,
): readonly ArtifactDef[] {
  return ARTIFACTS_BY_CHAPTER[chapterId].filter((a) => a.rarity === rarity);
}
