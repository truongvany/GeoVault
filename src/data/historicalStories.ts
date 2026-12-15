/**
 * M14 — Historical Chronicles & 3-Act Storytelling Database (Track A Pure TypeScript).
 * Crafted under `.agents/skills/vietnamese-heritage-storyteller`, `story-scene-craft`,
 * and `story-voice-style` for all 3 Chapters and all 24 Vietnamese Historical Artifacts.
 */

import type {
  ArtifactStoryDef,
  ChapterChronicleDef,
  ChapterId,
} from '../types/game';

export const CHAPTER_CHRONICLES: readonly ChapterChronicleDef[] = [
  {
    chapterId: 'dong_son',
    eraTitleVi: 'Bình Minh Đồng Thau Sông Hồng',
    spanLabelVi: 'Thế kỷ VII TCN – Thế kỷ I SCN',
    prologueHeadingVi: 'Khi Tiếng Trống Đồng Đánh Thức Cả Châu Thổ',
    prologueVi:
      'Trước khi chữ viết ghi thành chính sử, cư dân Lạc Việt đã khắc toàn bộ thế giới của mình lên đồng thau nóng chảy. Dọc theo phù sa sông Hồng, sông Mã và sông Lam, những lò đúc rực lửa suốt mùa khô đã khai sinh ra trống đồng, thạp lớn, lưỡi cày cánh bướm và kho mũi tên ba cạnh ở thành Cổ Loa. Dưới mỗi lớp đất bồi nâu ấm hôm nay vẫn còn vang vọng nhịp chày giã gạo, tiếng mái chèo thuyền chiến và niềm kiêu hãnh của một nền văn minh lúa nước tự chủ.',
    epigraphVi:
      '“Mặt trời mười bốn cánh quay ngược vòng thời gian, dẫn đàn chim Lạc bay qua mùa lũ trở về đất tổ.”',
    epigraphSourceVi: 'Cảm hứng từ mặt Trống Đồng Ngọc Lũ',
    themesVi: [
      'Luyện kim đồng thau khuôn sáp ong & khuôn hai mang',
      'Văn minh lúa nước châu thổ Bắc Bộ',
      'Nghi lễ cầu mùa & tín ngưỡng phồn thực',
      'Thành Cổ Loa và phòng tuyến thời Âu Lạc',
    ],
    milestones: [
      { yearLabelVi: 'Thế kỷ VII TCN', eventVi: 'Hình thành các trung tâm luyện đồng văn hóa Đông Sơn' },
      { yearLabelVi: 'Thế kỷ IV–III TCN', eventVi: 'Đỉnh cao nghệ thuật đúc Trống Ngọc Lũ & Thạp Đào Thịnh' },
      { yearLabelVi: 'Thế kỷ III–II TCN', eventVi: 'An Dương Vương xây thành Cổ Loa, chuẩn hóa vũ khí đồng' },
      { yearLabelVi: 'Thế kỷ II TCN – I SCN', eventVi: 'Giao thương ven biển Đông Sơn – Sa Huỳnh mở rộng' },
    ],
  },
  {
    chapterId: 'cham_pa',
    eraTitleVi: 'Vương Quốc Tháp Gạch & Biển Lớn',
    spanLabelVi: 'Thế kỷ II – Thế kỷ XV',
    prologueHeadingVi: 'Nơi Nắng Cát Miền Trung Gặp Con Đường Tơ Lụa Trên Biển',
    prologueVi:
      'Giữa dải đất hẹp lưng tựa Trường Sơn, mặt hướng Biển Đông, người Chăm cổ đã dựng nên những ngọn tháp gạch đỏ không mạch vữa vươn thẳng lên trời nắng gắt. Từ thánh địa Mỹ Sơn trầm mặc trong thung lũng núi Chúa đến kinh đô Simhapura rực rỡ phù điêu và thương cảng Đại Chiêm tấp nập thuyền buôn Ả Rập, Ấn Độ, Trung Hoa, vương quốc Chăm Pa để lại một di sản hòa quyện kỳ diệu giữa điêu khắc đá sa thạch, kim hoàn hoàng gia và hơi thở khoáng đạt của đại dương.',
    epigraphVi:
      '“Gạch nung ôm lấy nắng chiều, sa thạch giữ lấy điệu múa, còn biển khơi mang hương trầm đi khắp bốn phương.”',
    epigraphSourceVi: 'Biên niên thương cảng Đại Chiêm & Mỹ Sơn',
    themesVi: [
      'Nghệ thuật điêu khắc sa thạch Trà Kiệu – Tháp Mẫm',
      'Kiến trúc đền tháp Mỹ Sơn & tín ngưỡng Shiva',
      'Kỹ nghệ kim hoàn vàng ròng hoàng gia Chăm',
      'Thương cảng Đại Chiêm và gốm xuất khẩu Gò Sành',
    ],
    milestones: [
      { yearLabelVi: 'Thế kỷ IV–VII', eventVi: 'Khởi dựng những đền tháp sớm tại thánh địa Mỹ Sơn' },
      { yearLabelVi: 'Thế kỷ VIII–X', eventVi: 'Hoàng kim điêu khắc Trà Kiệu và kim hoàn vương triều' },
      { yearLabelVi: 'Thế kỷ XII–XIII', eventVi: 'Phong cách Tháp Mẫm bề thế tại kinh đô Vijaya' },
      { yearLabelVi: 'Thế kỷ XIV–XV', eventVi: 'Lò gốm Gò Sành và thương cảng Hội An cổ vươn ra Đông Nam Á' },
    ],
  },
  {
    chapterId: 'imperial_citadel',
    eraTitleVi: 'Thiên Niên Kỷ Kinh Đô Tự Chủ',
    spanLabelVi: 'Năm 970 – Thế kỷ XIX',
    prologueHeadingVi: 'Những Lớp Địa Tầng Chồng Xếp Của Quốc Gia Đại Việt',
    prologueVi:
      'Khi đồng tiền Thái Bình Hưng Bảo đầu tiên rời khuôn đúc năm 970, một kỷ nguyên độc lập lâu dài chính thức mở ra. Qua gần một nghìn năm, từ Hoa Lư đến Thăng Long rồi Cố đô Huế, các triều đại Đinh, Lý, Trần, Lê, Nguyễn nối tiếp nhau xây đắp cung điện, nung những mẻ gốm men ngọc – hoa lam làm kinh ngạc thương nhân quốc tế, và đúc nên ấn vàng khẳng định chủ quyền. Lòng đất Hoàng Thành giống như một cuốn sử bằng hiện vật, nơi mỗi tầng đất là một triều đại từng hưng thịnh.',
    epigraphVi:
      '“Một tấc đất kinh đô gói mấy trăm năm khói trầm, mực son, men ngọc và khí phách độc lập.”',
    epigraphSourceVi: 'Sổ tay khai quật Hoàng thành Thăng Long – Cố đô Huế',
    themesVi: [
      'Tự chủ tiền tệ & chủ quyền quốc gia từ thế kỷ X',
      'Kiến trúc cung đình Lý – Trần và tinh thần Phật giáo Đại Việt',
      'Đỉnh cao gốm men ngọc thời Trần & hoa lam Chu Đậu',
      'Lễ nghi, ấn tín và hội họa cung đình Lê – Nguyễn',
    ],
    milestones: [
      { yearLabelVi: 'Năm 970 SCN', eventVi: 'Vua Đinh Tiên Hoàng đúc tiền Thái Bình Hưng Bảo' },
      { yearLabelVi: 'Thế kỷ XI–XII', eventVi: 'Định đô Thăng Long, nở rộ nghệ thuật rồng thời Lý' },
      { yearLabelVi: 'Thế kỷ XIII–XVI', eventVi: 'Gốm men ngọc thời Trần & gốm hoa lam Chu Đậu xuất khẩu' },
      { yearLabelVi: 'Thế kỷ XVII–XIX', eventVi: 'Rực rỡ lễ nghi cung đình Thăng Long và Kim bảo Triều Nguyễn' },
    ],
  },
] as const;

export const CHAPTER_CHRONICLES_BY_ID: Record<ChapterId, ChapterChronicleDef> = {
  dong_son: CHAPTER_CHRONICLES[0],
  cham_pa: CHAPTER_CHRONICLES[1],
  imperial_citadel: CHAPTER_CHRONICLES[2],
};

export const ARTIFACT_STORIES: readonly ArtifactStoryDef[] = [
  // =========================================================================
  // CHƯƠNG 1: VĂN LANG – ĐÔNG SƠN (8 CÂU CHUYỆN 3 HỒI)
  // =========================================================================
  {
    artifactId: 'ds_ngoc_lu_drum',
    chapterId: 'dong_son',
    chronicleTitleVi: 'Tiếng Sấm Gọi Mùa Của Mặt Trời 14 Cánh',
    yearSort: -250,
    yearLabelVi: 'Khoảng TK III–II TCN',
    locationVi: 'Xã Như Trác, Bình Lục, Hà Nam',
    coordinatesVi: '20°30′B · 106°02′Đ',
    teaserVi:
      'Mùi sáp ong cháy và đồng nóng chảy của đêm hội cầu mưa hơn hai nghìn năm trước dường như vẫn còn đọng trên từng cánh sao mặt trống.',
    epigraphVi:
      '“Đánh trống thì mây kéo về sông, chim Lạc vỗ cánh ngược chiều nắng tắt.”',
    epigraphSourceVi: 'Khẩu truyền lễ hội cầu mùa vùng châu thổ sông Hồng',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Đêm Rót Đồng Trên Bãi Bồi Sông Hồng',
        sceneTimeVi: 'Cuối mùa khô, khoảng thế kỷ III TCN · Lò đúc ven châu thổ',
        bodyVi:
          'Bốn người thợ kẹp nồi đất nung đỏ rực, nghiêng dòng đồng lỏng sáng chói như nước mặt trời vào khuôn đất sét bọc sáp ong. Chỉ cần chậm nửa nhịp thở hoặc sai một nắm thiếc, cả chiếc trống cao hơn nửa thước sẽ nứt toác khi nguội. Khói than củi trộn mùi trấu cháy bốc lên nghi ngút; người thợ cả nín lặng lắng nghe tiếng kim loại chảy êm xuống từng đường khắc mỏng bằng sợi tóc bên trong lòng khuôn.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Vòng Xoay Ngược Chiều Kim Đồng Hồ',
        sceneTimeVi: 'Ngày lễ cầu mưa đầu hạ · Sân nhà sàn thủ lĩnh Lạc Việt',
        bodyVi:
          'Khi lớp khuôn đất được đập vỡ, mặt trống lộ ra ngôi sao 14 cánh tỏa đều về bốn phương, vây quanh là cảnh trai gái giã gạo chày đôi, người đội mũ lông chim đánh trống trên nhà sàn mái cong và đàn chim Lạc nối đuôi nhau bay ngược chiều kim đồng hồ. Thủ lĩnh đặt tay lên tang trống trước mắt cả bộ tộc đang lo âu vì nắng hạn kéo dài. Hồi trống đầu tiên trầm đục như tiếng sấm đầu mùa dội xa qua những rặng tre bờ sông, báo hiệu lệnh xuống đồng và khẳng định uy quyền dẫn dắt cộng đồng.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Trở Lại Từ Bờ Đê Làng Ngọc Lũ',
        sceneTimeVi: 'Cuối thế kỷ XIX · Hà Nam & hành trình thành Bảo vật Quốc gia',
        bodyVi:
          'Qua bao biến thiên triều đại và những mùa lũ bồi đắp phù sa, chiếc trống chìm sâu xuống đất thịt lạnh ẩm, giữ nguyên sắc xanh rêu cổ kính của lớp patina tự nhiên. Cuối thế kỷ XIX, dân làng Ngọc Lũ đắp đê tình cờ chạm phải vành đồng rộng gần tám tấc dưới lớp bùn sâu. Từ một nhạc khí tưởng chừng đã thất truyền, Trống Đồng Ngọc Lũ bước ra ánh sáng để trở thành biểu tượng rực rỡ nhất của bản sắc Việt cổ.',
      },
    ],
    annotations: [
      {
        labelVi: 'Kỹ thuật đúc sáp ong',
        detailVi: 'Nghệ nhân tạo hoa văn trên lớp sáp rồi đắp đất chịu nhiệt nung chảy sáp, đạt độ sắc nét khó tin ở đường khắc chỉ 1–2 mm.',
      },
      {
        labelVi: 'Điểm nhìn trên mô hình 3D',
        detailVi: 'Quan sát ngôi sao 14 cánh chính tâm, bốn quai kép hình dây thừng và dáng tang phình – lưng thắt đặc trưng chuẩn Heger I.',
      },
      {
        labelVi: 'Bản gốc hiện lưu giữ',
        detailVi: 'Bảo tàng Lịch sử Quốc gia Việt Nam (Hà Nội) — công nhận Bảo vật Quốc gia đợt 1 năm 2012.',
      },
    ],
    relatedArtifactIds: ['ds_dao_thinh_jar', 'ds_figurine_dagger'],
    storyKpReward: 15,
  },
  {
    artifactId: 'ds_figurine_dagger',
    chapterId: 'dong_son',
    chronicleTitleVi: 'Người Quý Tộc Đứng Trên Chuôi Đồng',
    yearSort: -300,
    yearLabelVi: 'Khoảng TK IV–II TCN',
    locationVi: 'Làng Vạc, Nghĩa Đàn, Nghệ An',
    coordinatesVi: '19°20′B · 105°25′Đ',
    teaserVi:
      'Ai là vị quý tộc đội khăn vấn, hai tay chống nạnh kiêu hãnh được đúc liền khối ngay trên chuôi thanh dao găm này?',
    epigraphVi:
      '“Chuôi dao mang dáng người đứng thẳng, nhắc kẻ cầm không cúi đầu trước bão gió.”',
    epigraphSourceVi: 'Chú giải điêu khắc nhân thể Đông Sơn',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Khắc Thần Thái Lên Khuôn Đất Đỏ',
        sceneTimeVi: 'Thế kỷ IV TCN · Xưởng đúc ven sông Hiếu, Nghệ An',
        bodyVi:
          'Khác với lưỡi rìu hay mũi tên đúc hàng loạt, thanh dao găm cán tượng đòi hỏi đôi tay vừa tinh thông luyện kim vừa có con mắt của một nhà điêu khắc. Người thợ miệt mài gọt từng đường khăn vấn trên đỉnh đầu, đôi khuyên tai tròn nặng trĩu, dải khố quấn ngang hông và thế đứng hai tay chống nạnh đầy tự tin. Đốc dao liền lưỡi hình lá tre có sống nổi giữa để vừa bền chắc vừa giữ thăng bằng hoàn hảo trong lòng bàn tay.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Tín Vật Bên Hông Trong Hội Thề',
        sceneTimeVi: 'Đêm hội bộ lạc · Bến sông Lam mùa nước lên',
        bodyVi:
          'Thanh dao ít khi phải vấy máu nơi chiến trận; sức nặng thực sự của nó nằm ở vị trí đeo ngang thắt lưng vị lạc hầu trẻ trong những buổi phân xử tranh chấp đất bãi giữa các chiềng chạ. Khi lời qua tiếng lại căng như dây cung, chỉ cần vị thủ lĩnh đặt nhẹ tay lên tượng người trên chuôi dao, ánh đồng vàng óng dưới đuốc nhựa trám lập tức khiến đám đông lắng xuống. Nó là lời nhắc thầm lặng về huyết thống, lễ nghi và danh dự của người đứng đầu.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Bức Chân Dung Hiếm Hoi Của Người Việt Cổ',
        sceneTimeVi: 'Khai quật di chỉ Làng Vạc · Thế kỷ XX',
        bodyVi:
          'Nằm yên bên cạnh chủ nhân trong ngôi mộ đất sâu hàng thước suốt hơn hai thiên niên kỷ, lưỡi dao vẫn giữ được sống đồng cứng cáp. Nhờ bức tượng nhỏ bé chưa đầy một gang tay trên chuôi dao, các nhà khảo cổ ngày nay mới hình dung rõ ràng trang phục, kiểu tóc búi và thần thái đĩnh đạc của tầng lớp quý tộc thời Văn Lang.',
      },
    ],
    annotations: [
      {
        labelVi: 'Trang phục Văn Lang nguyên bản',
        detailVi: 'Tượng cho thấy người Đông Sơn vấn khăn, đeo vòng tai lớn, vòng tay và mặc khố dài — khớp hoàn toàn với hoa văn trên trống đồng.',
      },
      {
        labelVi: 'Kỹ thuật đúc liền khối',
        detailVi: 'Lưỡi sắc pha tỷ lệ thiếc cao hơn, nối mượt với chuôi tượng tạo độ bền uốn vượt trội.',
      },
    ],
    relatedArtifactIds: ['ds_ngoc_lu_drum', 'ds_battle_axe'],
    storyKpReward: 15,
  },
  {
    artifactId: 'ds_dao_thinh_jar',
    chapterId: 'dong_son',
    chronicleTitleVi: 'Đoàn Thuyền Chiến Trên Chiếc Thạp Sông Hồng',
    yearSort: -350,
    yearLabelVi: 'Khoảng TK IV–III TCN',
    locationVi: 'Xã Đào Thịnh, Trấn Yên, Yên Bái',
    coordinatesVi: '21°43′B · 104°50′Đ',
    teaserVi:
      'Một trận lở đất ven sông Hồng năm 1960 đã hé lộ chiếc thạp đồng lớn nhất Đông Sơn cùng bức tranh thủy chiến khắc quanh thân.',
    epigraphVi:
      '“Thuyền dài rẽ sóng ngược nguồn, nắp thạp giữ mầm sinh sôi cho muôn đời sau.”',
    epigraphSourceVi: 'Di sản Bảo vật Quốc gia Thạp Đồng Đào Thịnh',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Chiếc Thạp Cao Gần Một Thước',
        sceneTimeVi: 'Thế kỷ IV TCN · Vùng trung du thượng lưu sông Hồng',
        bodyVi:
          'Đúc một chiếc thạp đồng nặng hơn bảy mươi cân mà thành mỏng đều như vỏ quả bầu là kỳ tích khiến ngay cả thợ đúc hiện đại cũng phải nghiêng mình. Quanh thân hình trụ hơi thon xuống đáy, nghệ nhân bố trí sáu chiếc thuyền chiến nối đuôi nhau, mũi thuyền cong vút hình đầu chim nước, trên khoang là chiến binh đội mũ lông chim cao, kẻ chèo lái, người giương cung sẵn sàng xuất trận.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Nghi Lễ Tiễn Đưa Giữa Mùa Lũ Đỏ',
        sceneTimeVi: 'Bến sông Hồng mùa thu · Tang lễ một thủ lĩnh lớn',
        bodyVi:
          'Trên nắp thạp, xung quanh mặt trời mười hai tia là bốn cụm tượng tròn mang đậm tín ngưỡng phồn thực — niềm tin sâu sắc của cư dân nông nghiệp rằng sự sống không bao giờ tắt, ngay cả trước ranh giới sinh tử. Khi vị thủ lĩnh già qua đời, bộ tộc đặt tro cốt cùng những hạt thóc giống đẹp nhất vào lòng thạp, đậy kín nắp đồng rồi chôn xuống bờ đất cao nhìn ra dòng sông đỏ nặng phù sa, mong linh hồn người đi trước mãi che chở cho mùa màng sinh sôi.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Cuộc Gặp Gỡ Sau Cơn Mưa Lở Đất',
        sceneTimeVi: 'Tháng 9 năm 1960 · Bờ sông Hồng, Yên Bái',
        bodyVi:
          'Hơn hai nghìn năm sau, một trận mưa lớn xói mòn bờ sông ở Đào Thịnh để lộ vành đồng xanh biếc nhô ra khỏi vách đất đỏ. Nhờ nằm sâu trong tầng đất phù sa nén chặt, gần như toàn bộ hoa văn thuyền chiến và tượng trên nắp còn nguyên vẹn đáng kinh ngạc, trở thành một trong những bảo vật lẫy lừng nhất của văn hóa Đông Sơn.',
      },
    ],
    annotations: [
      {
        labelVi: 'Kích thước kỷ lục',
        detailVi: 'Cao khoảng 98 cm, đường kính miệng 61 cm — chiếc thạp đồng lớn nhất từng phát hiện thuộc văn hóa Đông Sơn.',
      },
      {
        labelVi: 'Băng hoa văn thủy quân',
        detailVi: '6 chiếc thuyền dài thể hiện kỹ năng đóng thuyền và tổ chức quân thủy thiện chiến của cư dân Lạc Việt.',
      },
    ],
    relatedArtifactIds: ['ds_ngoc_lu_drum', 'ds_battle_axe'],
    storyKpReward: 15,
  },
  {
    artifactId: 'ds_co_loa_plowshare',
    chapterId: 'dong_son',
    chronicleTitleVi: 'Cánh Bướm Đồng Khai Phá Đồng Bằng',
    yearSort: -220,
    yearLabelVi: 'Khoảng TK III–II TCN',
    locationVi: 'Khu di tích Cổ Loa, Đông Anh, Hà Nội',
    coordinatesVi: '21°06′B · 105°52′Đ',
    teaserVi:
      'Không ồn ào như kiếm kích, nhưng chính lưỡi cày hình cánh bướm này đã lật tung lớp đất sét nặng để nuôi sống cả kinh thành Cổ Loa.',
    epigraphVi:
      '“Một đường cày sâu bằng mười mùa cuốc đá; lúa đầy kho thì thành mới vững.”',
    epigraphSourceVi: 'Khảo cứu nông nghiệp lúa nước thời Âu Lạc',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Khi Lưỡi Gỗ Không Xẻ Nổi Đất Phù Sa Nặng',
        sceneTimeVi: 'Thế kỷ III TCN · Vùng bãi trũng châu thổ sông Hồng',
        bodyVi:
          'Đất phù sa vùng trũng Bắc Bộ mùa khô rắn như đá, mùa mưa dẻo quánh bám chặt từng nhát cuốc gỗ. Tại các xưởng đúc gần thành Cổ Loa, thợ đồng đã sáng tạo dáng lưỡi cày xòe rộng như đôi cánh bướm, mũi nhọn hơi vểnh và họng tra cán dày chắc ở giữa. Hình dáng ấy giúp lưỡi cày vừa rạch sâu xuống tầng đất màu vừa lật úp luống cỏ mượt mà không bị kẹt bùn.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Kho Lưỡi Cày Hơn Trăm Chiếc Dưới Chân Thành',
        sceneTimeVi: 'Thời kỳ An Dương Vương · Mùa đắp lũy Cổ Loa',
        bodyVi:
          'Để huy động hàng vạn dân binh xây ba vòng thành đất xoắn ốc quanh Cổ Loa, triều đình Âu Lạc cần nguồn lúa gạo dự trữ khổng lồ. Các xưởng đúc liên tục xuất xưởng hàng trăm lưỡi cày đồng chuẩn hóa phân phát về khắp các trang ấp. Người nông dân kéo trâu đi qua cánh đồng sương sớm, thấy mỗi đường cày lật đất đen bóng mà lòng tràn đầy hy vọng về vụ mùa bội thu chưa từng có.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Chiếc Trống Đồng Chứa Đầy Nông Cụ',
        sceneTimeVi: 'Năm 1982 · Phát hiện kho đồ đồng Mả Tre, Cổ Loa',
        bodyVi:
          'Năm 1982, tại khu vực Mả Tre gần thành Cổ Loa, các nhà khảo cổ sửng sốt khi mở lòng một chiếc trống đồng lớn chôn dưới đất và thấy bên trong xếp kín gần trăm lưỡi cày đồng còn mới tinh. Đó là một kho tài sản quý giá được chôn giấu vội giữa biến cố thời cuộc, để lại bằng chứng hùng hồn về bước nhảy vọt nông nghiệp của nước Âu Lạc xưa.',
      },
    ],
    annotations: [
      {
        labelVi: 'Cấu trúc cánh bướm',
        detailVi: 'Hai vai mở rộng đối xứng giảm ma sát khi lật đất bùn nặng, nâng năng suất canh tác gấp nhiều lần công cụ đá.',
      },
      {
        labelVi: 'Liên kết Cổ Loa',
        detailVi: 'Cùng thời kỳ và quy mô sản xuất chuẩn hóa với kho hàng vạn mũi tên đồng ba cạnh tại Cầu Vực.',
      },
    ],
    relatedArtifactIds: ['ds_three_edged_arrow', 'ds_ngoc_lu_drum'],
    storyKpReward: 10,
  },
  {
    artifactId: 'ds_battle_axe',
    chapterId: 'dong_son',
    chronicleTitleVi: 'Lưỡi Rìu Hình Hài Của Chiến Binh Sông Mã',
    yearSort: -380,
    yearLabelVi: 'Khoảng TK V–II TCN',
    locationVi: 'Đông Sơn, Thanh Hóa',
    coordinatesVi: '19°49′B · 105°46′Đ',
    teaserVi:
      'Lưỡi xéo uốn cong như mũi chiếc hài cổ — vũ khí nhận diện tức thì của chiến binh Đông Sơn từ bờ sông Mã tới sông Hồng.',
    epigraphVi:
      '“Trên bản đồng nhỏ khắc đàn chó săn và mũi thuyền, nhắc người lính giữ trọn rừng sông quê nhà.”',
    epigraphSourceVi: 'Hoa văn rìu chiến văn hóa Đông Sơn',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Pha Thiếc Cho Sắc Bén Mũi Hài',
        sceneTimeVi: 'Thế kỷ IV TCN · Bờ nam sông Mã, Thanh Hóa',
        bodyVi:
          'Chiếc rìu không đối xứng như rìu đốn củi thông thường: một bên lưỡi kéo dài cong vút lên như mũi hài, bên kia thu gọn để tập trung lực bổ vào một điểm sắc lẹm. Thợ luyện kim tăng thêm tỷ lệ thiếc trong hợp kim đồng rồi rèn nguội mép lưỡi cho đanh chắc, còn họng tra cán thì để đồng mềm dẻo hơn để không vỡ khi tra vào cán gỗ lim cong.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Hình Khắc Bầy Hươu Giữa Cận Chiến',
        sceneTimeVi: 'Bến sông sương mù · Trận chặn thuyền lạ ngược dòng',
        bodyVi:
          'Điều kỳ lạ của người Đông Sơn là ngay cả trên vũ khí cận chiến, họ vẫn gửi gắm vẻ đẹp cuộc sống: dọc hai mặt bản rìu là hình chó săn đuổi hươu và chiếc thuyền độc mộc lướt sóng. Trong khoảnh khắc giáp lá cà trên bãi sậy, mũi rìu xéo vừa dùng để bổ mạnh vừa có thể móc gạt khiên địch, xoay chuyển gọn nhẹ trong tay người chiến binh đội mũ lông chim.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Dấu Chỉ Của Cả Một Nền Văn Hóa',
        sceneTimeVi: 'Khai quật làng Đông Sơn · Từ thập niên 1920',
        bodyVi:
          'Khi những chiếc rìu lưỡi xéo đầu tiên xuất lộ tại làng Đông Sơn ven sông Mã, giới khảo cổ học châu Á lập tức nhận ra một phong cách độc bản chưa từng lặp lại ở bất kỳ nền văn minh nào khác. Chiếc rìu nhỏ gọn ấy trở thành dấu vân tay định danh cho cả thời đại Đông Sơn rực rỡ.',
      },
    ],
    annotations: [
      {
        labelVi: 'Thiết kế lưỡi xéo bất đối xứng',
        detailVi: 'Giúp tăng diện tích cắt chém đồng thời móc gạt vũ khí đối phương hiệu quả hơn rìu lưỡi thẳng.',
      },
      {
        labelVi: 'Kỹ thuật rèn nguội mép lưỡi',
        detailVi: 'Phân tích kim tương cho thấy người Việt cổ đã biết đập nguội cạnh đồng để tăng độ cứng cục bộ.',
      },
    ],
    relatedArtifactIds: ['ds_figurine_dagger', 'ds_three_edged_arrow'],
    storyKpReward: 10,
  },
  {
    artifactId: 'ds_lac_bird_mirror',
    chapterId: 'dong_son',
    chronicleTitleVi: 'Ánh Bạc Soi Bóng Qua Hai Nghìn Năm',
    yearSort: -120,
    yearLabelVi: 'Khoảng TK II TCN – I SCN',
    locationVi: 'Thiệu Dương, Thanh Hóa & lưu vực sông Hồng',
    coordinatesVi: '19°50′B · 105°45′Đ',
    teaserVi:
      'Một mặt sáng trong như ánh trăng trên mặt nước, mặt lưng khắc đàn chim Lạc sải cánh quanh núm dây lụa.',
    epigraphVi:
      '“Đồng pha nhiều thiếc thì sáng như gương trời; lòng ngay thì bóng không lệch.”',
    epigraphSourceVi: 'Kỹ nghệ gương đồng hậu kỳ Đông Sơn',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Bí Quyết Pha Thiếc Cho Ánh Bạc',
        sceneTimeVi: 'Cuối thế kỷ II TCN · Xưởng mỹ nghệ quý tộc',
        bodyVi:
          'Muốn biến thứ đồng vàng đỏ thành tấm gương soi rõ từng sợi tóc, người thợ phải đẩy tỷ lệ thiếc lên cao gấp đôi đồ đồng thường, chấp nhận hợp kim giòn hơn và khó đúc hơn bội phần. Sau khi rời khuôn, mặt gương được mài suốt nhiều ngày liền bằng bột đá mịn trộn dầu thực vật cho tới khi mặt đồng ánh lên sắc bạc mát lạnh, soi rõ cả vầng mây trôi trên mái nhà sàn.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Món Quà Sính Lễ Bên Bến Sông',
        sceneTimeVi: 'Buổi sớm trước lễ cưới · Nhà sàn quý tộc Lạc Việt',
        bodyVi:
          'Mặt lưng gương không để trơn mà đúc nổi vành chim Lạc bay nối đuôi nhau quanh chiếc núm nhỏ xỏ dây lụa nhuộm nâu. Người con gái quý tộc nâng gương chỉnh lại đôi khuyên tai đá ngọc xanh và dải hạt chuỗi trước ngày về nhà chồng. Với cư dân cổ đại, tấm gương không chỉ để soi dung nhan mà còn là bùa hộ mệnh phản chiếu ánh sáng xua tan tà khí trong đêm tối.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Vẫn Còn Phản Chiếu Ánh Đèn Khảo Cổ',
        sceneTimeVi: 'Hiện đại · Trong tủ kính trưng bày',
        bodyVi:
          'Nhờ lớp hợp kim giàu thiếc tạo nên lớp màng oxit siêu mỏng bảo vệ tự nhiên, nhiều chiếc gương đồng sau hai nghìn năm nằm dưới đất vẫn giữ được độ bóng đáng kinh ngạc khi gạt sạch đất sét. Xoay nhẹ mặt gương dưới đèn bảo tàng, ta như thấy thấp thoáng ánh sáng của một buổi sớm thời Đông Sơn còn vương lại.',
      },
    ],
    annotations: [
      {
        labelVi: 'Hợp kim Speculum cổ đại',
        detailVi: 'Hàm lượng thiếc cao (~20–24%) tạo độ phản chiếu cao và khả năng chống ăn mòn vượt trội.',
      },
      {
        labelVi: 'Giao thoa văn hóa',
        detailVi: 'Kết hợp kiểu dáng gương tròn cầm tay khu vực với họa tiết chim Lạc thuần Việt trên mặt lưng.',
      },
    ],
    relatedArtifactIds: ['ds_two_headed_earring', 'ds_ngoc_lu_drum'],
    storyKpReward: 10,
  },
  {
    artifactId: 'ds_two_headed_earring',
    chapterId: 'dong_son',
    chronicleTitleVi: 'Sợi Dây Ngọc Nối Hai Miền Biển Cổ',
    yearSort: -200,
    yearLabelVi: 'Khoảng TK IV–I TCN',
    locationVi: 'Tuyến giao thương Đông Sơn – Sa Huỳnh',
    coordinatesVi: '15°52′B · 108°20′Đ',
    teaserVi:
      'Một món trang sức nhỏ bằng ngọc bích xanh nhưng mang trong mình dấu vết của những con thuyền vượt sóng nối Bắc Bộ và Miền Trung từ hơn 2.000 năm trước.',
    epigraphVi:
      '“Đá cứng hơn đồng, nhưng nước biển và bàn tay kiên nhẫn mài thành đôi sừng cong.”',
    epigraphSourceVi: 'Khảo cứu trang sức giao lưu Đông Sơn – Sa Huỳnh',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Mài Ngọc Bằng Cát Thạch Anh Và Ống Tre',
        sceneTimeVi: 'Thế kỷ III TCN · Xưởng chế tác đá quý ven biển miền Trung',
        bodyVi:
          'Ngọc bích nephrite cứng đến mức lưỡi dao đồng không thể cắt nổi một vết xước. Không có mũi khoan thép, người thợ cổ dùng dây gai và ống tre quay liên tục trên bột cát thạch anh ướt nước suốt hàng tuần lễ để cưa, khoan và uốn dần khối đá xanh dịu thành đôi đầu thú có sừng cong đối xứng. Một nhát trượt tay ở ngày thứ hai mươi cũng đủ làm vỡ tan cả công sức.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Chuyến Thuyền Gió Nam Mang Ngọc Ra Bắc',
        sceneTimeVi: 'Mùa gió nồm nam · Cửa biển ven dải đất miền Trung',
        bodyVi:
          'Từ những làng ven biển văn hóa Sa Huỳnh, các thương nhân chở khuyên tai hai đầu thú, hạt mã não và muối trắng theo gió nam ngược lên vịnh Bắc Bộ, đổi lấy trống đồng, rìu đồng và lúa gạo từ cư dân Đông Sơn. Món trang sức ngọc xanh nhẹ nhàng cài trên tai người phụ nữ phương Bắc trở thành chứng nhân êm đềm cho tình giao hảo lâu đời dọc bờ biển Việt Nam.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Bản Đồ Giao Thương Vẽ Bằng Đá Ngọc',
        sceneTimeVi: 'Khảo cổ học hiện đại · Từ Bắc Bộ đến Đông Nam Bộ & Philippines',
        bodyVi:
          'Khi các nhà khảo cổ đánh dấu mọi nơi tìm thấy khuyên tai hai đầu thú trên bản đồ, một mạng lưới hàng hải rộng khắp Biển Đông lập tức hiện ra rõ nét. Đôi sừng cong nhỏ bé ấy chứng minh cư dân Việt cổ chưa từng khép kín mà đã sớm vươn mình giao lưu khắp khu vực.',
      },
    ],
    annotations: [
      {
        labelVi: 'Biểu tượng văn hóa Sa Huỳnh',
        detailVi: 'Hình dáng đôi đầu thú quay lưng đối xứng (thường gợi hình sao la hoặc dê rừng có sừng cong) là đỉnh cao tạo hình đá cổ.',
      },
      {
        labelVi: 'Kỹ thuật khoan dây cát',
        detailVi: 'Vết xoắn siêu mịn trong lỗ khuyên cho thấy kỹ thuật khoan ống tre dùng bột cát mài nước bậc thầy.',
      },
    ],
    relatedArtifactIds: ['ds_lac_bird_mirror', 'cp_hoi_an_gold_coin'],
    storyKpReward: 10,
  },
  {
    artifactId: 'ds_three_edged_arrow',
    chapterId: 'dong_son',
    chronicleTitleVi: 'Cơn Mưa Đồng Ba Cạnh Thành Cổ Loa',
    yearSort: -210,
    yearLabelVi: 'Khoảng TK III–II TCN',
    locationVi: 'Cầu Vực, Thành Cổ Loa, Hà Nội',
    coordinatesVi: '21°06′B · 105°53′Đ',
    teaserVi:
      'Hàng vạn mũi tên đồng đúc giống hệt nhau dưới chân thành Cổ Loa — nơi truyền thuyết Nỏ Thần Liên Châu chạm vào sự thật khảo cổ.',
    epigraphVi:
      '“Một tiếng lẫy bật, trăm mũi đồng ba cạnh rít gió bay thẳng qua hào nước.”',
    epigraphSourceVi: 'Truyền thuyết Nỏ Thần & di chỉ Cầu Vực, Cổ Loa',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Dây Chuyền Khuôn Đá Ba Mang',
        sceneTimeVi: 'Thế kỷ III TCN · Khu lò đúc vũ khí trong vòng thành nội Cổ Loa',
        bodyVi:
          'Khói lò đúc tỏa kín góc thành suốt ngày đêm. Dưới sự giám sát của tướng Cao Lỗ, thợ rèn khắc hàng loạt khuôn đá ba mảnh ghép khít để mỗi mẻ rót đồng tạo ra cùng lúc nhiều mũi tên ba cạnh sắc nhọn giống nhau đến từng ly. Ba cánh đồng tạo rãnh khí động học giúp mũi tên xoay nhẹ khi bay, giữ đường đạn thẳng tắp ngay cả khi ngược gió sông Hồng.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Bức Tường Mũi Tên Bảo Vệ Ba Vòng Lũy',
        sceneTimeVi: 'Đêm canh phòng trên lũy đất Cổ Loa · Thế kỷ II TCN',
        bodyVi:
          'Trên mặt thành đất cao vút nhìn xuống hào nước sâu, những bó tên đồng được xếp sẵn cạnh các bộ nỏ lẫy đồng có thể bắn nhiều mũi trong một lần bóp cò. Tiếng rít của hàng trăm mũi tên ba cạnh xé đêm tối đã nhiều phen khiến quân xâm lược phương Bắc chùn bước, biến vũ khí thực chiến của nước Âu Lạc thành huyền thoại Nỏ Thần bất tử trong ký ức dân gian.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Hố Kho Một Vạn Mũi Tên Tại Cầu Vực',
        sceneTimeVi: 'Năm 1959 · Khai quật Cầu Vực, phía Nam thành Cổ Loa',
        bodyVi:
          'Năm 1959, lưỡi cuốc khảo cổ tại Cầu Vực chạm phải một khối đồng xanh kết đặc khổng lồ: gần một vạn mũi tên đồng ba cạnh vẫn còn nguyên sắc bén, kèm theo những khuôn đá đúc tên ngay trong nội thành. Truyền thuyết dân gian bỗng hiện hình bằng kim loại thật, khẳng định trình độ tổ chức quân sự đáng kinh ngạc của nước Âu Lạc.',
      },
    ],
    annotations: [
      {
        labelVi: 'Khí động học 3 cạnh',
        detailVi: 'Trọng tâm dồn về mũi nhọn, 3 cánh đối xứng tăng độ ổn định đường bay và lực xuyên giáp.',
      },
      {
        labelVi: 'Sản xuất tiêu chuẩn hóa',
        detailVi: 'Hơn 10.000 mũi tên phát hiện năm 1959 chứng minh quy mô xưởng quân khí cấp nhà nước thời An Dương Vương.',
      },
    ],
    relatedArtifactIds: ['ds_co_loa_plowshare', 'ds_battle_axe'],
    storyKpReward: 10,
  },

  // =========================================================================
  // CHƯƠNG 2: KINH THÀNH CHĂM PA & THƯƠNG CẢNG CỔ (8 CÂU CHUYỆN 3 HỒI)
  // =========================================================================
  {
    artifactId: 'cp_apsara_statue',
    chapterId: 'cham_pa',
    chronicleTitleVi: 'Điệu Múa Bất Tận Trong Đá Sa Thạch',
    yearSort: 950,
    yearLabelVi: 'Thế kỷ X SCN',
    locationVi: 'Trà Kiệu (Simhapura), Duy Xuyên, Quảng Nam',
    coordinatesVi: '15°49′B · 108°14′Đ',
    teaserVi:
      'Người thợ đá Trà Kiệu thế kỷ X đã làm điều tưởng chừng bất khả thi: khiến một khối sa thạch nặng trăm cân uốn mình mềm mại như đang thở theo tiếng trống Paranưng.',
    epigraphVi:
      '“Đá không còn nặng khi cánh tay nàng vươn theo nhịp sáo Saranai giữa đêm lễ hội.”',
    epigraphSourceVi: 'Khảo luận mỹ thuật điêu khắc Trà Kiệu thế kỷ X',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Tiếng Đục Sắt Dưới Mái Cọ Simhapura',
        sceneTimeVi: 'Giữa thế kỷ X · Công trường đền đài kinh đô Trà Kiệu',
        bodyVi:
          'Bụi đá sa thạch mịn phủ trắng hàng mi người điêu khắc trẻ. Trước mặt anh là phiến đá xám mịn vừa kéo về từ chân núi phía Tây, còn trong tâm trí là bóng dáng vũ nữ cung đình tối qua dưới ánh đuốc dầu rái. Anh không tạc một bức tượng đứng nghiêm trang; từng nhát đục cẩn trọng đánh cong vòng eo thành đường chữ S uyển chuyển, nâng nhẹ bàn tay mảnh mai như đang giữ lại một nhịp nhạc vừa ngân.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Ánh Nến Làm Bức Tượng Cử Động',
        sceneTimeVi: 'Đêm khánh thành điện thờ Trà Kiệu · Thế kỷ X',
        bodyVi:
          'Khi bức phù điêu được dựng quanh chân đài thờ chính điện, các tu sĩ thắp hàng chục ngọn đèn dầu xung quanh. Ngọn lửa rung rinh trong gió biển thổi vào qua cửa tháp, chiếu xiên lên đôi mày cong, chuỗi hạt ngọc ngực và tấm lụa bay mềm mại trên đá. Khắp gian điện bỗng lặng đi: nhìn dưới ánh sáng chập chờn, tiên nữ Apsara dường như đang thực sự xoay mình trong điệu múa dâng thần.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Nụ Cười Còn Mãi Sau Mười Thế Kỷ',
        sceneTimeVi: 'Phát hiện đầu thế kỷ XX · Kinh đô Trà Kiệu cổ',
        bodyVi:
          'Dẫu những mái tháp vàng son của kinh đô Simhapura đã dần hòa vào cỏ cây đất Quảng, bức phù điêu vũ nữ Apsara vẫn nằm yên lành dưới lớp đất cát bảo vệ. Ngày bước ra ánh sáng, nàng khiến cả thế giới nghệ thuật phải sững sờ trước vẻ đẹp thanh tao, thuần khiết bậc nhất của điêu khắc Đông Nam Á.',
      },
    ],
    annotations: [
      {
        labelVi: 'Đường cong Tribhanga',
        detailVi: 'Dáng uốn ba khúc (đầu – ngực – hông) tạo cảm giác chuyển động sống động hiếm thấy trên đá cứng.',
      },
      {
        labelVi: 'Phong cách Trà Kiệu',
        detailVi: 'Được giới mỹ thuật đánh giá là giai đoạn cân bằng và duyên dáng nhất trong lịch sử điêu khắc Chăm Pa.',
      },
    ],
    relatedArtifactIds: ['cp_tra_kieu_pedestal', 'cp_golden_crown'],
    storyKpReward: 15,
  },
  {
    artifactId: 'cp_golden_crown',
    chapterId: 'cham_pa',
    chronicleTitleVi: 'Ngọn Lửa Vàng Trên Đỉnh Tháp Thần',
    yearSort: 880,
    yearLabelVi: 'Thế kỷ VIII–X SCN',
    locationVi: 'Mỹ Sơn & Đồng Dương, Quảng Nam',
    coordinatesVi: '15°45′B · 108°07′Đ',
    teaserVi:
      'Hàng trăm hạt vàng li ti nhỏ hơn đầu kim được hàn kín không mối nối — đỉnh cao bí truyền của phường kim hoàn hoàng gia Chăm Pa.',
    epigraphVi:
      '“Vàng đãi từ suối nguồn Trường Sơn, rèn thành cánh sen dâng lên đấng bảo hộ vương triều.”',
    epigraphSourceVi: 'Bia ký hiến cúng hoàng gia Chăm Pa cổ',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Những Hạt Vàng Nhỏ Hơn Hạt Cát',
        sceneTimeVi: 'Cuối thế kỷ IX · Xưởng kim hoàn hoàng cung Indrapura',
        bodyVi:
          'Trong căn phòng kín gió chỉ sáng bằng ngọn đèn ống thổi, bậc thầy kim hoàn nhẹ nhàng xếp từng hạt vàng tròn li ti lên tấm vàng ròng mỏng vừa gò xong hình chóp núi thiêng Meru. Kỹ thuật hàn hạt granulation đòi hỏi độ lửa chính xác đến từng giây: quá lửa một chút, mọi cánh sen và ngọn lửa thiêng sẽ tan chảy thành giọt vô hình.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Lễ Dâng Miện Cầu An Tại Thung Lũng Mỹ Sơn',
        sceneTimeVi: 'Bình minh đại lễ · Thánh địa Mỹ Sơn dưới sương núi Chúa',
        bodyVi:
          'Trước khi thuyền buôn ra khơi mùa gió mới và sau năm đại hạn, quốc vương đích thân dẫn đoàn rước tiến vào thung lũng Mỹ Sơn. Chiếc vương miện vàng nạm đá quý không chỉ đội trên đầu bậc đế vương mà còn được trịnh trọng đặt lên tượng thần bảo hộ vương triều, khắc ghi công đức lên bia đá sa thạch như lời cầu nguyện cho mưa thuận, biển êm và nước thịnh.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Kho Báu Cất Giấu Dưới Nền Gạch Chăm',
        sceneTimeVi: 'Những lần phát lộ kho tàng đền tháp miền Trung',
        bodyVi:
          'Trong những giai đoạn biến động lịch sử, các tu sĩ Chăm đã cẩn thận gói vương miện và đồ thờ bằng vàng vào hũ đất sét chôn sâu dưới nền gạch tháp để gìn giữ khỏi lửa binh. Nhiều thế kỷ trôi qua, lớp đất sét kín khí ấy lại trở thành chiếc két bảo quản hoàn hảo, giữ nguyên ánh vàng rực rỡ không hề phai mờ.',
      },
    ],
    annotations: [
      {
        labelVi: 'Kỹ thuật Granulation',
        detailVi: 'Hàn hàng trăm hạt vàng siêu nhỏ lên bề mặt dát mỏng mà không dùng chất hàn lộ vết — đỉnh cao kim hoàn Đông Nam Á.',
      },
      {
        labelVi: 'Biểu tượng chóp nhọn',
        detailVi: 'Tầng chóp thuôn cao mô phỏng núi thiêng Meru và hoa sen nở, gắn liền vương quyền thần thánh.',
      },
    ],
    relatedArtifactIds: ['cp_kosa_mask', 'cp_apsara_statue'],
    storyKpReward: 15,
  },
  {
    artifactId: 'cp_tra_kieu_pedestal',
    chapterId: 'cham_pa',
    chronicleTitleVi: 'Sử Thi Khắc Quanh Bốn Mặt Đá Vàng',
    yearSort: 960,
    yearLabelVi: 'Thế kỷ X SCN',
    locationVi: 'Kinh đô Simhapura (Trà Kiệu), Quảng Nam',
    coordinatesVi: '15°49′B · 108°14′Đ',
    teaserVi:
      'Đi đủ một vòng quanh đài thờ là đi trọn một vở kịch sử thi không lời, nơi từng nếp áo và dáng tay đều kể chuyện nghìn năm.',
    epigraphVi:
      '“Bốn mặt đá nối vòng không dứt, dẫn bước người chiêm bái đi qua cả trời đất anh hùng.”',
    epigraphSourceVi: 'Chú giải Đài thờ Trà Kiệu — Bảo vật Quốc gia',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Khối Đá Vuông Ở Trung Tâm Chính Điện',
        sceneTimeVi: 'Thế kỷ X · Kinh đô Trà Kiệu',
        bodyVi:
          'Mười hai người thợ đá chia nhau bốn mặt của khối đài thờ sa thạch vàng rộng hơn hai thước. Không ai được phép chạm lệch nhịp với mặt kế bên, bởi bốn cạnh vuông phải nối liền nhau thành một chuỗi chuyện sử thi liền mạch — từ cảnh hoàng tử giương cung bẻ gãy cánh cung thần đến đoàn rước công chúa trong tiếng nhạc hân hoan.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Vòng Bước Nhiễu Đàn Trong Khói Trầm',
        sceneTimeVi: 'Lễ hội mùa xuân · Chính điện tháp Trà Kiệu',
        bodyVi:
          'Theo nghi thức cổ, người hành hương đi vòng quanh đài thờ theo chiều thuận nắng. Mỗi bước chân mở ra một cảnh chuyện mới: lúc trang nghiêm trước hoàng cung, khi rộn rã hàng vũ nữ dâng hoa sen. Dưới ánh đèn bơ lung linh và làn khói trầm hương Quảng Nam thơm ngát, bốn mặt đá trở thành cuốn sách sử thi sống động mà người không biết chữ Phạn vẫn hiểu trọn vẹn bằng ánh mắt.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Tấm Bản Đồ Văn Hóa Bằng Đá',
        sceneTimeVi: 'Bảo tàng Điêu khắc Chăm Đà Nẵng · Ngày nay',
        bodyVi:
          'Chính những chi tiết nhỏ bé trên đài thờ — từ mái ngói cong, chiếc lọng che, nhạc cụ trống cơm đến kiểu búi tóc — đã trở thành tư liệu quý giá nhất giúp các sử gia phục dựng lại diện mạo kinh đô Chăm Pa thế kỷ X mà sách vở chỉ ghi lại vài dòng ngắn ngủi.',
      },
    ],
    annotations: [
      {
        labelVi: 'Bố cục liên hoàn 4 mặt',
        detailVi: 'Tái hiện chuỗi phân cảnh sử thi Ramayana (hoặc câu chuyện Krishna) với nhịp điệu điện ảnh đáng kinh ngạc.',
      },
      {
        labelVi: 'Kỹ thuật chạm sâu tạo bóng',
        detailVi: 'Rãnh chạm sâu giúp ánh sáng nghiêng trong lòng tháp tối tự vẽ nên chiều sâu khối nổi.',
      },
    ],
    relatedArtifactIds: ['cp_apsara_statue', 'cp_linga_yoni'],
    storyKpReward: 15,
  },
  {
    artifactId: 'cp_garuda_relief',
    chapterId: 'cham_pa',
    chronicleTitleVi: 'Đôi Cánh Mặt Trời Gác Cổng Tháp Mẫm',
    yearSort: 1220,
    yearLabelVi: 'Thế kỷ XII–XIII SCN',
    locationVi: 'Tháp Mẫm, An Nhơn, Bình Định',
    coordinatesVi: '13°55′B · 109°06′Đ',
    teaserVi:
      'Mỏ khoằm kiêu hãnh, đôi cánh xòe rộng nâng lấy góc mái tháp — chim thần Garuda hiện thân cho sức mạnh mặt trời trấn giữ kinh đô Vijaya.',
    epigraphVi:
      '“Cánh chim thần che nắng gió cao nguyên, móng sắc giữ yên giấc ngủ tháp cổ.”',
    epigraphSourceVi: 'Mỹ thuật Chăm Pa phong cách Tháp Mẫm',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Khối Đá Bề Thế Thời Kinh Đô Vijaya',
        sceneTimeVi: 'Đầu thế kỷ XIII · Xưởng đá gần thành Đồ Bàn, Bình Định',
        bodyVi:
          'Bước sang thế kỷ XII–XIII, kinh đô Chăm Pa dịch chuyển về vùng đất võ Bình Định nắng gió. Nghệ thuật điêu khắc cũng đổi giọng: thay cho nét mảnh mai thời Trà Kiệu là những khối đá đồ sộ, cơ bắp căng tràn và hoa văn trang sức dày đặc. Người thợ tạc Garuda với bộ ngực vạm vỡ, vòng cổ rực rỡ, đôi chân khỏe khoắn ghìm chặt rắn thần Naga.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Vị Hộ Pháp Nơi Góc Tháp Đón Bão Biển',
        sceneTimeVi: 'Mùa bão miền Trung · Đền tháp trên đồi cao Vijaya',
        bodyVi:
          'Đặt cao trên bốn góc mái tháp gạch đỏ, bốn bức tượng Garuda như bốn vị vệ binh không ngủ hướng mắt ra đồng bằng và biển cả. Với người dân Vijaya đi qua dưới chân đồi mỗi mùa gió chướng, hình bóng đôi cánh đá vươn giữa mây xám mang lại niềm tin rằng ánh sáng mặt trời sẽ luôn chiến thắng bóng tối và giữ bình yên cho ngôi đền thiêng.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Tiếng Vang Từ Gò Đất Tháp Mẫm',
        sceneTimeVi: 'Khai quật Tháp Mẫm 1934 · Bình Định',
        bodyVi:
          'Khi công trình tháp gạch sụp đổ theo năm tháng, những khối sa thạch Garuda rơi xuống vùi mình trong tầng đất đỏ Bình Định. Cuộc khai quật năm 1934 đã đưa cả một bộ sưu tập linh thú kỳ vĩ trở lại, định danh cho phong cách Tháp Mẫm lẫy lừng bậc nhất hậu kỳ Chăm Pa.',
      },
    ],
    annotations: [
      {
        labelVi: 'Phong cách Tháp Mẫm',
        detailVi: 'Nổi bật bởi tỷ lệ khối lớn, chi tiết rậm rạp, hoa văn chuỗi hạt và cảm giác oai nghiêm đầy kịch tính.',
      },
      {
        labelVi: 'Biểu tượng Garuda – Naga',
        detailVi: 'Cuộc đối lập hài hòa giữa bầu trời/mặt trời (Garuda) và nước/đất (Naga) trong vũ trụ quan cổ đại.',
      },
    ],
    relatedArtifactIds: ['cp_go_sanh_vase', 'cp_tra_kieu_pedestal'],
    storyKpReward: 15,
  },
  {
    artifactId: 'cp_linga_yoni',
    chapterId: 'cham_pa',
    chronicleTitleVi: 'Dòng Nước Thiêng Chảy Qua Thung Lũng Mỹ Sơn',
    yearSort: 750,
    yearLabelVi: 'Thế kỷ VII–XI SCN',
    locationVi: 'Thánh địa Mỹ Sơn, Duy Xuyên, Quảng Nam',
    coordinatesVi: '15°45′B · 108°07′Đ',
    teaserVi:
      'Một khối đá sa thạch xanh mài nhẵn như gương nước — trung tâm tĩnh lặng nhất nơi đất trời hội tụ bên trong lòng tháp cổ.',
    epigraphVi:
      '“Nước tinh khiết rưới lên đỉnh trụ đá, chảy theo vòi thiêng về hướng Bắc ban phúc cho mùa màng.”',
    epigraphSourceVi: 'Nghi lễ tế tự thánh địa Mỹ Sơn',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Ba Phần Của Vũ Trụ Trong Một Khối Đá',
        sceneTimeVi: 'Thế kỷ VIII · Thung lũng núi Chúa, Mỹ Sơn',
        bodyVi:
          'Dưới ánh nắng lọc qua tán rừng già bao quanh thung lũng Mỹ Sơn, các nghệ nhân chọn khối sa thạch xanh không một vết rạn. Trụ Linga được tạc cẩn mật thành ba phần nối liền: đế vuông dưới cùng, thân bát giác ở giữa và chóp tròn mài nhẵn phía trên, đặt vững trên bệ Yoni vuông vức có rãnh và vòi dẫn nước vươn thẳng về phương Bắc.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Giọt Nước Sớm Mai Trong Lòng Tháp Tối',
        sceneTimeVi: 'Bình minh lễ tẩy tịnh · Chính điện Kalan',
        bodyVi:
          'Bên trong ngôi tháp gạch kín mát rượi, ánh sáng ban mai chỉ lọt qua khung cửa hướng Đông. Vị tu sĩ rót dòng nước suối tinh khiết ướp hương hoa đại lên đỉnh trụ đá. Dòng nước trượt êm qua mặt sa thạch mịn, tụ vào rãnh Yoni rồi nhỏ từng giọt trong trẻo ra vòi dẫn — nghi lễ biểu trưng cho sự hòa hợp âm dương và nguồn năng lượng sáng tạo không ngừng của thiên nhiên.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Sắc Cạnh Còn Nguyên Sau Một Nghìn Năm',
        sceneTimeVi: 'Di sản Văn hóa Thế giới Mỹ Sơn · Ngày nay',
        bodyVi:
          'Trải qua hơn một thiên niên kỷ mưa bão và chiến tranh, nhiều bức tường gạch quanh tháp đã rêu phong đổ nát, nhưng những bộ Linga–Yoni bằng sa thạch nguyên khối vẫn đứng vững giữa lòng đền với những đường gờ sắc bén như vừa mới mài hôm qua.',
      },
    ],
    annotations: [
      {
        labelVi: 'Cấu trúc 3 phần cổ điển',
        detailVi: 'Vuông (Brahma) – Bát giác (Vishnu) – Tròn (Shiva) hòa hợp trên bệ Yoni có vòi thoát nước thiêng hướng Bắc.',
      },
      {
        labelVi: 'Kỹ thuật mài bóng đá',
        detailVi: 'Độ nhẵn bề mặt cao giúp nước nghi lễ chảy đều không đọng cặn qua nhiều thế kỷ hành lễ.',
      },
    ],
    relatedArtifactIds: ['cp_kosa_mask', 'cp_tra_kieu_pedestal'],
    storyKpReward: 10,
  },
  {
    artifactId: 'cp_kosa_mask',
    chapterId: 'cham_pa',
    chronicleTitleVi: 'Khuôn Mặt Vàng Có Con Mắt Thứ Ba',
    yearSort: 920,
    yearLabelVi: 'Thế kỷ IX–XI SCN',
    locationVi: 'Vương quốc Chăm Pa cổ',
    coordinatesVi: '15°46′B · 108°10′Đ',
    teaserVi:
      'Một lớp vỏ vàng bạc gò khuôn tinh vi chỉ được lấy ra trong đại lễ quốc gia để phủ lên trụ đá thiêng — báu vật cực hiếm còn sót lại.',
    epigraphVi:
      '“Quốc vương hiến dâng Kosa năm mặt bằng vàng sáng như mặt trời mới mọc.”',
    epigraphSourceVi: 'Văn bia Chăm Pa cổ thế kỷ X',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Gò Nổi Thần Sắc Từ Bên Trong Tấm Vàng',
        sceneTimeVi: 'Thế kỷ X · Phường kim hoàn triều đình Chăm Pa',
        bodyVi:
          'Người thợ không đúc đặc mà dùng kỹ thuật gò đẩy (repoussé) từ mặt sau tấm hợp kim vàng pha bạc: từng nhát búa gỗ nhỏ xíu gõ nhịp đều đặn trên nền nhựa thông dẻo, nâng dần sống mũi thẳng, đôi môi điềm tĩnh, búi tóc cao Jatamukuta và con mắt thứ ba nằm dọc giữa vầng trán uy nghiêm.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Khoảnh Khắc Ánh Vàng Bừng Sáng Điện Thờ',
        sceneTimeVi: 'Đêm đại lễ đăng quang · Tháp trung tâm',
        bodyVi:
          'Ngày thường, trụ đá Linga giữ vẻ trầm mặc của sa thạch. Nhưng vào ngày đại lễ hoàng gia, chiếc vỏ Kosa vàng óng được phủ trùm lên thân trụ. Ngay khi cửa tháp mở đón nắng sớm, khuôn mặt vàng rực sáng giữa khói hương, biến biểu tượng trừu tượng thành dung nhan sống động của vị thần đang dõi nhìn chúng sinh.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Vì Sao Kosa Nguyên Vẹn Hiếm Như Sao Buổi Sớm',
        sceneTimeVi: 'Lịch sử khảo cổ Chăm Pa · Hiện đại',
        bodyVi:
          'Do làm bằng vàng bạc nguyên chất, phần lớn Kosa ghi trên bia ký đã thất lạc hoặc bị nấu chảy trong các cuộc binh biến cổ đại. Mỗi chiếc mặt nạ Kosa còn vẹn nguyên xuất lộ từ lòng đất đều là báu vật vô song giúp giải mã nghi lễ hoàng gia Chăm Pa.',
      },
    ],
    annotations: [
      {
        labelVi: 'Kỹ thuật gò nổi Repoussé',
        detailVi: 'Tạo khối chân dung 3D sắc nét trên lá kim loại mỏng nhẹ mà vẫn cứng vững nhờ sống gân tạo hình.',
      },
      {
        labelVi: 'Bằng chứng từ văn bia',
        detailVi: 'Nhiều bia đá ở Mỹ Sơn ghi rõ trọng lượng vàng và số viên ngọc mà các vị vua hiến cúng để đúc Kosa.',
      },
    ],
    relatedArtifactIds: ['cp_linga_yoni', 'cp_golden_crown'],
    storyKpReward: 10,
  },
  {
    artifactId: 'cp_go_sanh_vase',
    chapterId: 'cham_pa',
    chronicleTitleVi: 'Chiếc Bình Sành Vượt Sóng Biển Đông',
    yearSort: 1410,
    yearLabelVi: 'Thế kỷ XIV–XV SCN',
    locationVi: 'Cụm lò gốm Gò Sành, An Nhơn, Bình Định',
    coordinatesVi: '13°53′B · 109°07′Đ',
    teaserVi:
      'Ra đời từ những lò rồng đỏ lửa ven sông Côn, chiếc bình gốm nâu vàng mộc mạc này từng theo gió mùa vượt biển tới tận Đông Nam Á hải đảo.',
    epigraphVi:
      '“Đất sét sông Côn uống lửa bảy ngày, đủ bền để đi qua trăm cơn sóng dữ.”',
    epigraphSourceVi: 'Ký ức cụm lò gốm cổ Gò Sành — Vijaya',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Lò Nung Rực Đỏ Bên Bờ Sông Côn',
        sceneTimeVi: 'Đầu thế kỷ XV · Làng gốm Gò Sành, Bình Định',
        bodyVi:
          'Bàn xoay gỗ quay tít dưới đôi tay lấm bùn của người thợ gốm. Khối đất sét giàu sắt vùng Bình Định vươn lên thành chiếc bình vai tròn chắc nịch, cổ thon gọn, trên vai vạch nhẹ mấy đường sóng nước bằng lược tre. Sau khi nhúng lớp men nâu vàng ánh mật ong, hàng trăm chiếc bình được xếp vào lò nung dài chạy dọc sườn đồi, giữ lửa trên 1.200 độ suốt nhiều ngày liền.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Đóng Kiện Lên Thương Thuyền Ở Cảng Thị Nại',
        sceneTimeVi: 'Mùa gió chướng · Cửa biển Thị Nại sầm uất',
        bodyVi:
          'Từ lò Gò Sành, gốm được chở xuôi sông ra cảng Thị Nại, chèn kỹ bằng rơm khô vào khoang những con thuyền buồm lớn cùng trầm hương và tiêu đen. Nhiều chiếc bình trở thành đồ đựng dầu thơm, nước mắm quý hoặc hàng trao đổi ưa chuộng tại các thương cảng Philippines, Java và tận vùng vịnh Ba Tư.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Mảnh Gốm Chăm Dưới Đáy Biển & Đất Cảng',
        sceneTimeVi: 'Thế kỷ XX–XXI · Khai quật Gò Sành & tàu đắm cổ Biển Đông',
        bodyVi:
          'Hàng trăm năm sau, khi các nhà khảo cổ lặn xuống những con tàu đắm cổ trên Biển Đông và đào thám sát đồi Gò Sành, sắc men nâu vàng đanh chắc ấy lại khớp nhau từng chi tiết — xác nhận vai trò rực rỡ của gốm Chăm trên con đường gốm sứ hàng hải quốc tế.',
      },
    ],
    annotations: [
      {
        labelVi: 'Xương gốm sành đanh chắc',
        detailVi: 'Nung nhiệt độ cao giúp bình không thấm nước và chịu va đập tốt trên hành trình biển dài ngày.',
      },
      {
        labelVi: 'Trung tâm xuất khẩu Vijaya',
        detailVi: 'Gò Sành là một trong những tổ hợp sản xuất gốm xuất khẩu lớn nhất miền Trung thế kỷ XIV–XV.',
      },
    ],
    relatedArtifactIds: ['cp_hoi_an_gold_coin', 'ic_chu_dau_vase'],
    storyKpReward: 10,
  },
  {
    artifactId: 'cp_hoi_an_gold_coin',
    chapterId: 'cham_pa',
    chronicleTitleVi: 'Đồng Vàng Giữa Chợ Biển Đại Chiêm',
    yearSort: 1280,
    yearLabelVi: 'Thế kỷ X–XV SCN',
    locationVi: 'Thương cảng Đại Chiêm – Cù Lao Chàm & Hội An',
    coordinatesVi: '15°52′B · 108°20′Đ',
    teaserVi:
      'Chỉ nhỏ bằng đầu ngón tay, nhưng đồng vàng dập cánh sen này từng đổi lấy những gánh trầm hương thơm nức trên bến thuyền Cù Lao Chàm.',
    epigraphVi:
      '“Thuyền từ Tây Vực tới lấy nước ngọt Cù Lao, trao vàng đổi lấy hương rừng Trà My.”',
    epigraphSourceVi: 'Ghi chép hải trình cổ qua cửa Đại Chiêm',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Dấu Dập Cánh Sen Trên Giọt Vàng',
        sceneTimeVi: 'Thế kỷ XIII · Bến thương cảng Đại Chiêm (cửa sông Thu Bồn)',
        bodyVi:
          'Một giọt vàng hợp kim nung mềm đặt lên đe sắt, một nhát búa dứt khoát từ khuôn thép khắc chìm — thế là hiện lên vòng cánh sen cùng ký hiệu cổ sắc nét. Mỗi đồng tiền được cân bằng cân tiểu ly đồng để bảo đảm độ tinh khiết trước khi bước vào vòng xoáy giao thương tấp nập giữa biển Đông.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Phiên Giao Dịch Trước Khi Đổi Gió Mùa',
        sceneTimeVi: 'Chiều muộn trên bến Cù Lao Chàm · Trước mùa gió Đông Bắc',
        bodyVi:
          'Trên bãi cát trắng Cù Lao Chàm, thương nhân Chăm trò chuyện bằng cử chỉ và vài câu tiếng Mã Lai, Ả Rập cùng chủ thuyền buôn vừa ghé lấy nước ngọt từ giếng cổ. Đổi lại những bó trầm hương kỳ nam từ đại ngàn Quảng Nam, hồ tiêu và gốm sứ, túi da nặng trĩu những đồng vàng lấp lánh được trao tay ngay trước khi cánh buồm lớn căng gió rời cảng.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Tiếng Keng Nhỏ Của Một Thương Cảng Quốc Tế',
        sceneTimeVi: 'Khảo cổ học ven sông Thu Bồn & Hội An',
        bodyVi:
          'Nằm lẫn trong tầng cát cổ cửa Đại Chiêm, đồng tiền vàng bé nhỏ chứng minh từ rất lâu trước thời phố cổ Hội An thế kỷ XVII, vùng cửa sông Thu Bồn đã là một mắt xích thương mại biển sôi động bậc nhất châu Á.',
      },
    ],
    annotations: [
      {
        labelVi: 'Mạch thương mại biển',
        detailVi: 'Cù Lao Chàm (Chiêm Bất Lao) là trạm tiếp nước ngọt và giao dịch nổi tiếng trong hải đồ Ả Rập & Trung Hoa cổ.',
      },
      {
        labelVi: 'Hàng hóa chủ lực',
        detailVi: 'Trầm hương, kỳ nam, ngà voi, hồ tiêu và gốm sứ là những mặt hàng mang lại sự thịnh vượng cho Chăm Pa.',
      },
    ],
    relatedArtifactIds: ['cp_go_sanh_vase', 'ic_thai_binh_coin'],
    storyKpReward: 10,
  },

  // =========================================================================
  // CHƯƠNG 3: HOÀNG THÀNH CỐ ĐÔ (8 CÂU CHUYỆN 3 HỒI)
  // =========================================================================
  {
    artifactId: 'ic_thai_binh_coin',
    chapterId: 'imperial_citadel',
    chronicleTitleVi: 'Bốn Chữ Đồng Khai Mở Kỷ Nguyên Độc Lập',
    yearSort: 970,
    yearLabelVi: 'Năm 970 SCN (Triều Đinh)',
    locationVi: 'Kinh đô Hoa Lư, Ninh Bình',
    coordinatesVi: '20°17′B · 105°54′Đ',
    teaserVi:
      'Một đồng tiền tròn lỗ vuông bé nhỏ nhưng mang sức nặng của cả một quốc gia vừa tuyên bố độc lập toàn vẹn năm 970.',
    epigraphVi:
      '“Trời tròn đất vuông, bốn chữ Thái Bình Hưng Bảo khẳng định giang sơn tự chủ.”',
    epigraphSourceVi: 'Chính sử kỷ nguyên Đinh Tiên Hoàng (970)',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Mẻ Tiền Tự Chủ Đầu Tiên Giữa Núi Đá Hoa Lư',
        sceneTimeVi: 'Năm Canh Ngọ 970 · Xưởng đúc tiền kinh đô Hoa Lư',
        bodyVi:
          'Chỉ hai năm sau khi dẹp yên mười hai sứ quân và lập quốc hiệu Đại Cồ Việt, vua Đinh Tiên Hoàng đặt niên hiệu Thái Bình và hạ chiếu mở lò đúc tiền riêng. Khói lò đồng cuộn lên giữa những vách núi đá vôi Hoa Lư. Khi cây tiền đồng nóng bỏng được bẻ tách khỏi cuống khuôn, từng đồng tiền tròn trịa lỗ vuông hiện rõ bốn chữ Hán sắc nét: “Thái Bình Hưng Bảo” — và mặt lưng khắc một chữ “Đinh” đầy kiêu hãnh.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Niềm Tự Hào Nơi Phiên Chợ Bến Sông',
        sceneTimeVi: 'Phiên chợ sớm bên sông Hoàng Long · Năm 970',
        bodyVi:
          'Trước ngày ấy, dân ta suốt nghìn năm chỉ tiêu tiền đúc từ phương Bắc. Sáng hôm ấy, người bán vải lần đầu cầm đồng tiền đồng còn ấm mùi kim loại mới, mân mê chữ “Đinh” ở mặt sau rồi mỉm cười trao sang tay người mua gạo. Đúc được đồng tiền riêng nghĩa là đất nước thực sự làm chủ kho tàng, thuế khóa và vận mệnh của chính mình.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Cột Mốc Đầu Tiên Của Tiền Tệ Việt Nam',
        sceneTimeVi: 'Hơn một nghìn năm sau · Từ Hoa Lư tới Thăng Long',
        bodyVi:
          'Dù giá trị vật chất không lớn như vàng ngọc, Thái Bình Hưng Bảo lại giữ vị trí mở đầu trang trọng nhất trong lịch sử tiền tệ Việt Nam. Nằm dưới lớp đất cổ hơn một thiên niên kỷ, đồng tiền xanh màu thời gian vẫn nhắc nhở thế hệ hôm nay về ý chí tự cường từ buổi bình minh dựng nước.',
      },
    ],
    annotations: [
      {
        labelVi: 'Đồng tiền độc lập đầu tiên',
        detailVi: 'Đúc năm 970 dưới triều Đinh Tiên Hoàng — cột mốc khẳng định chủ quyền tài chính của nhà nước Đại Cồ Việt.',
      },
      {
        labelVi: 'Triết lý tròn – vuông',
        detailVi: 'Vành ngoài tròn tượng trưng cho Trời, lỗ vuông chính giữa tượng trưng cho Đất (Thiên viên Địa phương).',
      },
    ],
    relatedArtifactIds: ['ic_ly_dragon_bodhi_leaf', 'ic_imperial_gold_seal'],
    storyKpReward: 10,
  },
  {
    artifactId: 'ic_ly_dragon_bodhi_leaf',
    chapterId: 'imperial_citadel',
    chronicleTitleVi: 'Đôi Rồng Thời Lý Bay Giữa Mây Bồ Đề',
    yearSort: 1070,
    yearLabelVi: 'Thế kỷ XI–XII SCN (Thời Lý)',
    locationVi: 'Hoàng thành Thăng Long, Hà Nội',
    coordinatesVi: '21°02′B · 105°50′Đ',
    teaserVi:
      'Không dữ tợn móng vuốt mà mềm mại như làn mây mùa thu — đôi rồng thời Lý ẩn trong dáng lá bồ đề từng ngự trên mái ngói điện Thăng Long.',
    epigraphVi:
      '“Rồng uốn mười hai khúc giữa mây lành, che chở mái cung điện kinh thành Đại Việt.”',
    epigraphSourceVi: 'Di sản kiến trúc Hoàng thành Thăng Long',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Đất Sét Mịn Hồi Sinh Giấc Mơ Rồng Bay',
        sceneTimeVi: 'Thế kỷ XI · Xưởng gốm ngự dụng kinh đô Thăng Long',
        bodyVi:
          'Sau chiếu dời đô về Thăng Long năm 1010, cả kinh thành bừng lên nhịp xây dựng cung điện, chùa tháp. Từ thứ đất sét trắng lọc kỹ đến mức mịn như bột gạo, người thợ gốm Hoàng triều chạm lộng hai mặt chiếc lá bồ đề — biểu tượng giác ngộ của Phật giáo — rồi đặt vào lòng lá đôi rồng thời Lý thân thon dài uốn lượn nhịp nhàng, bờm bay về sau như ngọn lửa hiền hòa.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Đón Nắng Bình Minh Trên Bờ Nóc Điện Kính Thiên',
        sceneTimeVi: 'Sáng sớm mùa thu Thăng Long · Thế kỷ XI',
        bodyVi:
          'Khi hàng chục lá đề rồng được gắn thẳng hàng dọc bờ nóc mái ngói lưu ly, ánh nắng sớm chiếu xuyên qua các khoảng chạm lộng, in xuống sân rồng những vệt sáng mỏng manh như ren lụa. Mỗi cơn gió sông Hồng thổi qua, mái điện trông như có cả một đàn rồng hiền hòa đang nâng đỡ bầu trời thanh bình của nước Đại Việt.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Phát Hiện Làm Rúng Động Khu 18 Hoàng Diệu',
        sceneTimeVi: 'Năm 2002–2004 · Khai quật Hoàng thành Thăng Long',
        bodyVi:
          'Gần một nghìn năm sau, khi những hố khai quật khảo cổ mở ra tại 18 Hoàng Diệu, từng lớp nền cung điện Lý – Trần – Lê chồng xếp lên nhau hiện rõ, và chiếc Lá Đề Rồng đất nung trở thành biểu tượng khó quên nhất của Di sản Văn hóa Thế giới Hoàng thành Thăng Long.',
      },
    ],
    annotations: [
      {
        labelVi: 'Đặc trưng Rồng thời Lý',
        detailVi: 'Thân dài mảnh uốn hình sin (rồng giun), không sừng dữ, đầu có mào lửa hướng lên, mang đậm tinh thần từ bi Phật giáo.',
      },
      {
        labelVi: 'Kỹ thuật chạm lộng hai mặt',
        detailVi: 'Cho phép ánh sáng trời đi xuyên qua hoa văn khi đặt cao trên bờ nóc cung điện.',
      },
    ],
    relatedArtifactIds: ['ic_tran_celadon_plate', 'ic_thai_binh_coin'],
    storyKpReward: 15,
  },
  {
    artifactId: 'ic_tran_celadon_plate',
    chapterId: 'imperial_citadel',
    chronicleTitleVi: 'Sắc Men Ngọc Tĩnh Lặng Thời Đông A',
    yearSort: 1310,
    yearLabelVi: 'Thế kỷ XIII–XIV SCN (Thời Trần)',
    locationVi: 'Thăng Long & Phủ Thiên Trường (Nam Định)',
    coordinatesVi: '20°27′B · 106°11′Đ',
    teaserVi:
      'Trong veo như mặt hồ sen sau cơn mưa sớm — chiếc đĩa men ngọc thời Trần gói trọn tinh thần thiền định thanh tao của Đại Việt thế kỷ XIII–XIV.',
    epigraphVi:
      '“Men ngọc không phô sắc đỏ vàng, chỉ giữ một khoảng xanh êm dịu cho lòng người lắng lại.”',
    epigraphSourceVi: 'Mỹ cảm gốm men ngọc thời Trần',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Bông Sen Chìm Dưới Lớp Men Xanh',
        sceneTimeVi: 'Đầu thế kỷ XIV · Lò gốm ngự dụng vùng Thiên Trường',
        bodyVi:
          'Bằng chiếc bút tre vót sắc, người thợ khắc một đóa sen tám cánh mảnh nhẹ vào lòng đĩa đất trắng còn ẩm, rồi nhúng cả chiếc đĩa vào bể men tro thực vật pha khoáng sắt. Trong môi trường lửa khử thiếu oxy ở nhiệt độ cao, lớp men hóa thành sắc xanh ngọc trong bóng, đọng dày hơn ở các rãnh khắc để cánh sen hiện lên mờ ảo như bông hoa nở dưới làn nước biếc.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Chén Trà Thanh Bình Sau Ba Lần Kháng Chiến',
        sceneTimeVi: 'Chiều thu tại phủ Thiên Trường · Thời Trần Nhân Tông',
        bodyVi:
          'Sau những năm tháng hào hùng ba lần đánh tan quân Nguyên – Mông, triều Trần mở ra giai đoạn phục hưng sâu sắc về tư tưởng với Thiền phái Trúc Lâm. Trên án gỗ trầm hương trong phủ Thiên Trường, chiếc đĩa men ngọc đặt vài quả hồng chín và nhành hoa cúc; vẻ đẹp giản dị không cần vàng son ấy phản chiếu chính khí chất điềm đạm mà kiên cường của con người thời Đông A.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Mảnh Ngọc Xanh Trong Tầng Đất Cố Cung',
        sceneTimeVi: 'Khai quật Thăng Long & Tức Mặc · Hiện đại',
        bodyVi:
          'Dưới các tầng đất cung điện thời Trần, những mảnh gốm men ngọc vẫn ánh lên sắc xanh trong mát dù nằm sâu hàng trăm năm. Chúng là minh chứng lặng lẽ cho một thời kỳ mà tài năng nghệ thuật và tinh thần thiền vị của Đại Việt đạt tới độ chín muồi.',
      },
    ],
    annotations: [
      {
        labelVi: 'Kỹ thuật nung lửa khử',
        detailVi: 'Kiểm soát lượng oxy trong lò giúp oxit sắt chuyển sang sắc xanh ngọc bích dịu mắt thay vì nâu vàng.',
      },
      {
        labelVi: 'Khắc chìm dưới men',
        detailVi: 'Họa tiết hoa sen ẩn hiện theo độ dày mỏng của lớp men trong, tạo chiều sâu tinh tế.',
      },
    ],
    relatedArtifactIds: ['ic_ly_dragon_bodhi_leaf', 'ic_chu_dau_vase'],
    storyKpReward: 10,
  },
  {
    artifactId: 'ic_chu_dau_vase',
    chapterId: 'imperial_citadel',
    chronicleTitleVi: 'Chữ Ký Của Người Phụ Nữ Làng Gốm Chu Đậu',
    yearSort: 1450,
    yearLabelVi: 'Thế kỷ XV–XVI SCN (Thời Lê Sơ)',
    locationVi: 'Làng Chu Đậu, Nam Sách, Hải Dương',
    coordinatesVi: '21°03′B · 106°21′Đ',
    teaserVi:
      'Một chiếc bình hoa lam vẽ tay phóng khoáng từ làng quê Hải Dương từng vượt nửa vòng trái đất để được trưng bày trang trọng trong Hoàng cung Topkapi, Thổ Nhĩ Kỳ.',
    epigraphVi:
      '“Thái Hòa bát niên, Nam Sách châu tượng nhân Bùi Thị Hý bút — Năm Thái Hòa thứ tám, thợ vẽ Bùi Thị Hý châu Nam Sách vẽ.”',
    epigraphSourceVi: 'Minh văn lịch sử trên bình gốm Chu Đậu (1450)',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Nét Bút Lam Cobalt Bên Sông Thái Bình',
        sceneTimeVi: 'Năm Thái Hòa thứ 8 (1450) · Làng gốm Chu Đậu, Hải Dương',
        bodyVi:
          'Bên khung cửa mở ra bãi bồi sông Thái Bình, nữ nghệ nhân chấm ngòi bút lông vào bát màu lam cobalt nhập từ vùng biển Tây Á. Không cần kẻ thước, cổ tay bà đưa những nét hoa cúc dây, cánh sen và vầng mây khoáng đạt quanh thân chiếc bình tỳ bà xương trắng mịn. Khi hoàn thành nét cuối, bà mạnh dạn đề niên đại và họ tên mình ngay trên vai bình — một dấu ấn cá nhân hiếm có của phụ nữ Việt Nam thế kỷ XV.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Hành Trình Qua Ba Đại Dương',
        sceneTimeVi: 'Giữa thế kỷ XV · Thương thuyền rời cửa biển Đại Việt',
        bodyVi:
          'Ra khỏi lò với sắc xanh lam đằm thắm ẩn dưới lớp men trong bóng như ngọc, gốm Chu Đậu xuôi sông ra biển lớn. Theo những con tàu buôn chở hàng trăm nghìn kiện gốm, sản phẩm của làng quê Hải Dương cập bến Nhật Bản, Indonesia, Trung Đông và bước thẳng vào cung điện các vị hoàng đế Ottoman, trở thành báu vật trà đạo và vật phẩm hoàng gia được săn đón khắp Á – Âu.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Cuộc Hồi Sinh Kỳ Diệu Sau Bốn Trăm Năm',
        sceneTimeVi: 'Thập niên 1980 & Con tàu đắm Cù Lao Chàm',
        bodyVi:
          'Từng có hàng trăm năm nghề gốm Chu Đậu bị quên lãng do binh lửa thế kỷ XVII. Chỉ đến khi dòng minh văn trên chiếc bình lưu giữ tại bảo tàng Topkapi (Istanbul) được giải mã cùng cuộc trục vớt con tàu đắm Cù Lao Chàm chở hơn hai mươi vạn hiện vật, tên tuổi làng gốm Chu Đậu mới bừng sáng trở lại trong niềm tự hào của cả dân tộc.',
      },
    ],
    annotations: [
      {
        labelVi: 'Gốm đạo Việt Nam',
        detailVi: 'Hoa văn hoa cúc, sen, chim trĩ và cảnh đồng quê mang nét phóng khoáng, nhân hậu đặc trưng của mỹ thuật thời Lê Sơ.',
      },
      {
        labelVi: 'Tầm vóc quốc tế',
        detailVi: 'Hiện vật gốm Chu Đậu hiện có mặt tại hơn 46 bảo tàng danh tiếng trên 32 quốc gia.',
      },
    ],
    relatedArtifactIds: ['ic_tran_celadon_plate', 'cp_go_sanh_vase'],
    storyKpReward: 15,
  },
  {
    artifactId: 'ic_dragon_phoenix_jade',
    chapterId: 'imperial_citadel',
    chronicleTitleVi: 'Tiếng Ngọc Khẽ Ngân Giữa Sân Triều',
    yearSort: 1620,
    yearLabelVi: 'Thế kỷ XV–XVIII SCN',
    locationVi: 'Hoàng cung Thăng Long, Hà Nội',
    coordinatesVi: '21°02′B · 105°50′Đ',
    teaserVi:
      'Người xưa đeo ngọc không chỉ để làm đẹp: tiếng ngọc va vào nhau khẽ khàng bên hông buộc người quân tử phải bước đi khoan thai, chừng mực.',
    epigraphVi:
      '“Bước nhanh thì tiếng ngọc loạn; bước khoan thai thì âm thanh thanh thoát như khúc nhạc triều.”',
    epigraphSourceVi: 'Lễ nghi triều phục cung đình Đại Việt',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Chạm Lộng Xuyên Thấu Không Một Vết Nứt',
        sceneTimeVi: 'Thế kỷ XVII · Phường thợ ngọc cung đình',
        bodyVi:
          'Khối ngọc phỉ thúy trắng phớt xanh chỉ dày hơn nửa phân được cố định cẩn thận trên bàn sáp. Người thợ mài ngọc làm việc suốt nhiều tháng trời với đĩa đồng nhỏ và bột đá mài để khoét rỗng từng khoảng trống giữa râu rồng và cánh phụng. Một chút vội vàng làm rung tay cũng sẽ khiến cả miếng ngọc nứt đôi ngay ở nét chạm cuối cùng.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Nhịp Bước Trên Thềm Đá Rồng',
        sceneTimeVi: 'Buổi chầu sớm mùa xuân · Sân rồng Hoàng thành',
        bodyVi:
          'Buộc vào dải lụa ngũ sắc bên đai triều phục, miếng ngọc bội Long Phụng khẽ đung đưa theo từng bước chân của vị hoàng thân tiến vào chính điện. Trong không gian tĩnh lặng chỉ nghe tiếng gió và hương trầm, âm thanh thanh mảnh của ngọc chạm đai áo nhắc người mang nó giữ tâm tĩnh, dáng ngay và lời nói chuẩn mực trước xã tắc.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Ánh Trong Sáng Không Phai Theo Thời Gian',
        sceneTimeVi: 'Hiện đại · Trong tủ trưng bày Hoàng Thành',
        bodyVi:
          'Qua bao thế kỷ nằm sâu trong tầng đất cấm thành, lớp lụa đai áo đã tan về cát bụi, nhưng miếng ngọc bội chạm lộng Long Phụng vẫn giữ nguyên độ bóng mịn ấm tay như giọt sương đông cứng của một buổi chầu xưa.',
      },
    ],
    annotations: [
      {
        labelVi: 'Họa tiết Long Phụng hòa hợp',
        detailVi: 'Rồng và Phượng uốn lượn đối xứng biểu trưng cho cát tường, hòa hợp và địa vị hoàng tộc.',
      },
      {
        labelVi: 'Nghệ thuật chạm lộng (Openwork)',
        detailVi: 'Khoét xuyên thấu khối ngọc cứng tạo hiệu ứng nhẹ bẫng như mây bay khi có ánh sáng chiếu sau lưng.',
      },
    ],
    relatedArtifactIds: ['ic_royal_scroll', 'ic_ceremonial_sword'],
    storyKpReward: 10,
  },
  {
    artifactId: 'ic_royal_scroll',
    chapterId: 'imperial_citadel',
    chronicleTitleVi: 'Trường Quyển Vẽ Dòng Sông Lễ Hội',
    yearSort: 1740,
    yearLabelVi: 'Thế kỷ XVII–XVIII SCN',
    locationVi: 'Kinh thành Thăng Long — Đàng Ngoài',
    coordinatesVi: '21°02′B · 105°51′Đ',
    teaserVi:
      'Mở dần trục gỗ trắc nạm ngà, cả một ngày hội thuyền rồng trên sông Nhị Hà cùng nghi trượng triều đình ba trăm năm trước bỗng hiện ra sống động trước mắt.',
    epigraphVi:
      '“Một cuộn lụa dài mấy thước, gói trọn sắc cờ, mái ngói và tiếng reo bên bến Nhị Hà.”',
    epigraphSourceVi: 'Chú giải hội họa cung đình Đại Việt thế kỷ XVIII',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Lụa Tơ Tằm, Giấy Dó Và Nhũ Vàng Khoáng',
        sceneTimeVi: 'Thế kỷ XVIII · Họa viện cung đình Thăng Long',
        bodyVi:
          'Trước khi chấm nét bút công bút đầu tiên, cuộn lụa tơ tằm đã được bồi nhiều lớp giấy dó mịn và quét phèn chua cho ăn màu bền thế kỷ. Họa sư nghiền đá chu sa lấy sắc son, nghiền khổng tước thạch lấy màu lục và hòa nhũ vàng thật để vẽ hàng trăm nhân vật nhỏ như hạt gạo nhưng rõ từng nếp mũ cánh chuồn, tán lọng và mái chèo thuyền rồng.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Lưu Giữ Một Ngày Bình Yên Hiếm Hoi',
        sceneTimeVi: 'Mùa lễ hội trên sông Hồng · Thế kỷ XVIII',
        bodyVi:
          'Bức trường quyển không treo cố định lên tường mà được cất trong hộp sơn son, chỉ mở từng đoạn ngắn rộng bằng sải tay khi vua và đại thần thưởng ngoạn. Mở từ phải sang trái giống như đi dọc bờ sông Nhị Hà: từ cổng thành uy nghiêm, đoàn rước cờ xí rợp trời cho tới cảnh dân kinh kỳ nô nức xem hội đua thuyền trong nắng sớm.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Cửa Sổ Thời Gian Nhìn Về Thăng Long Xưa',
        sceneTimeVi: 'Công tác bảo tồn cổ vật giấy – lụa hiện đại',
        bodyVi:
          'Nhờ được cuộn kín quanh trục gỗ trắc chống mối mọt và bảo vệ trong hòm kín khí, sắc khoáng tự nhiên và ánh nhũ vàng trên nền lụa cổ vẫn vẹn nguyên nét tinh xảo, mang đến thước phim trực quan quý giá về kiến trúc và sinh hoạt kinh thành xưa.',
      },
    ],
    annotations: [
      {
        labelVi: 'Bút pháp công bút kết hợp màu khoáng',
        detailVi: 'Màu nghiền từ khoáng đá tự nhiên bền vững hàng trăm năm không bạc màu như phẩm nhuộm hữu cơ.',
      },
      {
        labelVi: 'Nghệ thuật xem tranh cuộn',
        detailVi: 'Trường quyển được thưởng lãm từng khung một từ phải sang trái như một thước phim điện ảnh cổ đại.',
      },
    ],
    relatedArtifactIds: ['ic_dragon_phoenix_jade', 'ic_imperial_gold_seal'],
    storyKpReward: 15,
  },
  {
    artifactId: 'ic_ceremonial_sword',
    chapterId: 'imperial_citadel',
    chronicleTitleVi: 'Thanh Bảo Kiếm Khảm Ngọc Trong Vũ Khố',
    yearSort: 1790,
    yearLabelVi: 'Thế kỷ XVII–XIX SCN',
    locationVi: 'Vũ khố Hoàng triều (Thăng Long – Phú Xuân)',
    coordinatesVi: '16°28′B · 107°34′Đ',
    teaserVi:
      'Lưỡi thép rèn gấp lớp ánh xanh lạnh, nhưng chuôi kiếm lại nạm ngọc bích và đồi mồi — nơi võ uy gặp gỡ chuẩn mực lễ nghi triều đình.',
    epigraphVi:
      '“Kiếm ban cho bậc đại thần không để thị uy, mà để giữ kỷ cương và bảo vệ biên cương.”',
    epigraphSourceVi: 'Chế độ nghi trượng võ quan thời quân chủ',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Gấp Thép Trăm Lần, Chạm Vàng Chuôi Ngọc',
        sceneTimeVi: 'Cuối thế kỷ XVIII · Công trường vũ khố triều đình',
        bodyVi:
          'Hai nhóm nghệ nhân khác hẳn nhau cùng làm nên một thanh bảo kiếm: thợ rèn thép gấp lửa hàng chục lần để tạo lưỡi thẳng dẻo dai có rãnh thoát lực sắc nét, còn thợ kim hoàn cung đình cẩn tỉ từng đường hồi văn vàng đồng, khảm miếng ngọc bích xanh mát và vỏ đồi mồi óng ánh lên chuôi và bao kiếm.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Lễ Trao Kiếm Xuất Chinh Trước Ngọ Môn',
        sceneTimeVi: 'Sáng đại triều · Sân điện thiết triều',
        bodyVi:
          'Khi vị đại tướng quỳ đón thanh bảo kiếm từ tay thiên tử, cả sân triều im phăng phắc chỉ nghe tiếng trống lệnh vang ba hồi. Thanh kiếm không chỉ là binh khí hộ thân mà là tín vật thay mặt triều đình điều binh khiển tướng; rút kiếm ra là giữ trọng trách với hàng vạn binh sĩ và bình yên của muôn dân.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Vẻ Uy Nghiêm Còn Đọng Trên Sống Thép',
        sceneTimeVi: 'Bảo tàng Cổ vật Cung đình · Hiện đại',
        bodyVi:
          'Rời xa khói lửa chiến trường, thanh bảo kiếm nằm yên trong bảo tàng vẫn giữ nguyên dáng thẳng tắp kiêu hãnh. Từng đường khảm tinh xảo trên chuôi kiếm nhắc nhớ một thời kỳ mà tài rèn luyện vũ khí và nghệ thuật trang trí cung đình hòa làm một.',
      },
    ],
    annotations: [
      {
        labelVi: 'Kỹ thuật rèn thép nhiều lớp',
        detailVi: 'Giúp lưỡi kiếm vừa cứng cạnh vừa có độ đàn hồi tốt, nhẹ và cân bằng khi cầm một tay.',
      },
      {
        labelVi: 'Trang trí nghi trượng',
        detailVi: 'Hoa văn hồi văn kết hợp ngọc bích và đồi mồi chỉ dành cho kiếm ban cấp bậc đại thần và hoàng thất.',
      },
    ],
    relatedArtifactIds: ['ic_imperial_gold_seal', 'ic_dragon_phoenix_jade'],
    storyKpReward: 10,
  },
  {
    artifactId: 'ic_imperial_gold_seal',
    chapterId: 'imperial_citadel',
    chronicleTitleVi: 'Kim Bảo Rồng Năm Móng Nơi Cố Đô Huế',
    yearSort: 1823,
    yearLabelVi: 'Năm 1823 (Minh Mạng thứ 4 — Huế)',
    locationVi: 'Hoàng thành Huế, Thừa Thiên Huế',
    coordinatesVi: '16°28′B · 107°34′Đ',
    teaserVi:
      'Nặng hơn mười kilôgam vàng mười nguyên khối, con rồng năm móng uốn lượn trên lưng ấn từng đóng dấu son xác lập vận mệnh quốc gia suốt hơn một thế kỷ.',
    epigraphVi:
      '“Hoàng Đế Chi Bảo — bốn chữ triện son in trên chiếu chỉ, chứng giám bước chuyển giao lịch sử.”',
    epigraphSourceVi: 'Châu bản Triều Nguyễn (1823–1945)',
    acts: [
      {
        actNumber: 1,
        actLabelVi: 'Hồi I · Khởi Nguồn',
        headingVi: 'Đúc Chiếc Ấn Vàng Lớn Nhất Triều Nguyễn',
        sceneTimeVi: 'Tháng 2 năm Minh Mạng thứ 4 (1823) · Kinh đô Huế',
        bodyVi:
          'Hơn hai trăm tám mươi lạng vàng mười tinh khiết được nấu chảy trong lò đúc của Nội vụ phủ. Bậc thầy kim hoàn kinh đô tạo hình quai ấn là một con rồng năm móng uốn khúc dũng mãnh, đầu ngẩng cao, vây lưng sắc nhọn, chân đạp vững lên hai tầng đế vuông khắc hoa văn hồi văn. Dưới mặt đáy ấn là bốn chữ triện dương “Hoàng Đế Chi Bảo” chuẩn mực đến từng đường góc.',
      },
      {
        actNumber: 2,
        actLabelVi: 'Hồi II · Nhân Vật & Biến Cố',
        headingVi: 'Từ Chiếu Chỉ Triều Đình Đến Ngày Thoái Vị Lịch Sử',
        sceneTimeVi: '1823 – Ngày 30 tháng 8 năm 1945 · Lầu Ngũ Phụng, Ngọ Môn',
        bodyVi:
          'Suốt hơn một trăm hai mươi năm, dấu son vuông vức của chiếc ấn xuất hiện trên những sắc phong, chiếu chỉ trọng đại và văn kiện ngoại giao quốc gia. Và rồi vào chiều ngày 30 tháng 8 năm 1945 trước hàng vạn đồng bào đứng kín sân Ngọ Môn, chiếc ấn vàng lịch sử ấy được trao lại cho đại diện Chính phủ Lâm thời — khép lại chế độ quân chủ nghìn năm để mở ra kỷ nguyên nước Việt Nam độc lập, dân chủ.',
      },
      {
        actNumber: 3,
        actLabelVi: 'Hồi III · Dấu Ấn Địa Tầng',
        headingVi: 'Cuộc Hồi Hương Của Quốc Bảo',
        sceneTimeVi: 'Thế kỷ XXI · Hành trình trở về đất mẹ Việt Nam',
        bodyVi:
          'Sau nhiều thập kỷ lưu lạc nơi xứ người, Ấn Vàng Hoàng Đế Chi Bảo cuối cùng đã hồi hương về với đất nước trong sự xúc động của hàng triệu người dân. Đứng trước ánh vàng uy nghi của kim bảo hôm nay là đứng trước một chứng nhân sống động của chủ quyền và chiều dài lịch sử dân tộc.',
      },
    ],
    annotations: [
      {
        labelVi: 'Trọng lượng & kích thước thật',
        detailVi: 'Đúc năm 1823 bằng vàng tuổi cao, nặng 10,78 kg, cao 10,4 cm, mặt ấn vuông 13,8 × 13,7 cm.',
      },
      {
        labelVi: 'Khoảnh khắc lịch sử 1945',
        detailVi: 'Cùng thanh bảo kiếm nạm ngọc, ấn vàng là hiện vật biểu tượng của lễ thoái vị tại Ngọ Môn ngày 30/8/1945.',
      },
    ],
    relatedArtifactIds: ['ic_ceremonial_sword', 'ic_thai_binh_coin'],
    storyKpReward: 15,
  },
] as const;

export const ARTIFACT_STORIES_BY_ID: Record<string, ArtifactStoryDef> =
  ARTIFACT_STORIES.reduce(
    (acc, story) => {
      acc[story.artifactId] = story;
      return acc;
    },
    {} as Record<string, ArtifactStoryDef>,
  );

export const ARTIFACT_STORIES_BY_CHAPTER: Record<ChapterId, readonly ArtifactStoryDef[]> = {
  dong_son: ARTIFACT_STORIES.filter((s) => s.chapterId === 'dong_son').sort(
    (a, b) => a.yearSort - b.yearSort,
  ),
  cham_pa: ARTIFACT_STORIES.filter((s) => s.chapterId === 'cham_pa').sort(
    (a, b) => a.yearSort - b.yearSort,
  ),
  imperial_citadel: ARTIFACT_STORIES.filter((s) => s.chapterId === 'imperial_citadel').sort(
    (a, b) => a.yearSort - b.yearSort,
  ),
};

export const TIMELINE_STORIES_CHRONOLOGICAL: readonly ArtifactStoryDef[] = [
  ...ARTIFACT_STORIES,
].sort((a, b) => a.yearSort - b.yearSort);

export function getArtifactStory(artifactId: string): ArtifactStoryDef | undefined {
  return ARTIFACT_STORIES_BY_ID[artifactId];
}

export function getChapterChronicle(chapterId: ChapterId): ChapterChronicleDef {
  return CHAPTER_CHRONICLES_BY_ID[chapterId];
}
