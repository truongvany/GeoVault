/**
 * audioCatalog.ts — Canonical GeoVault Velvet Chill Orchestra Catalog (Track A Pure TypeScript).
 * All 5 tracks share ONE velvety-soft acoustic world (F Major / D Minor / Bb Major):
 *   Warm Velvet Rhodes + Wooden Kalimba flowing 6/8 & 4/4 pulse + Velvet Cello Formant Choir.
 * Strictly capped in the warm singing register (<= 392 Hz G4) — zero piercing high frequencies.
 */

import type { AudioEvent } from '../store/worldRuntime';

export type BgmSceneId =
  | 'hub'
  | 'dong_son'
  | 'cham_pa'
  | 'imperial_citadel'
  | 'museum_3d';

export type SfxCategoryId = 'excavation' | 'delicate' | 'radar' | 'tools' | 'relics';

export interface ChordVoicing {
  bassHz: number;
  /** 4 warm mid-register notes (C3–D4, 130–293 Hz) for continuous flowing Kalimba/Rhodes arpeggio */
  stringsHz: readonly number[];
  /** Warm singing melody notes (A3–G4, 220–392 Hz) */
  melodyHz: readonly number[];
}

export interface BgmSceneDef {
  id: BgmSceneId;
  nameVi: string;
  eraVi: string;
  descriptionVi: string;
  instrumentsVi: string;
  fileUrl: string;
  defaultBpm: number;
  meter: '6/8' | '4/4';
  chords: readonly ChordVoicing[];
  scaleHz: readonly number[];
  rootHz: number;
  accentColor: string;
}

export interface SfxPadDef {
  id: string;
  labelVi: string;
  shortDescVi: string;
  category: SfxCategoryId;
  hotkeyHint?: string;
  masterFileKey?: string;
  event: AudioEvent;
}

export const BGM_SCENES: readonly BgmSceneDef[] = [
  {
    id: 'hub',
    nameVi: 'Sảnh Chính · Ánh Đèn Bảo Tàng',
    eraVi: 'F Major · 6/8 Waltz · 66 BPM',
    descriptionVi:
      'Nhịp 6/8 lững lờ êm như nước chảy với Rhodes mềm, Gỗ Kalimba trầm và Dàn Cello ấm bọc trọn phòng hòa nhạc.',
    instrumentsVi: 'Velvet Rhodes · Gỗ Kalimba Trầm · Dàn Cello Mềm',
    fileUrl: '/audio/bgm_hub.mp3',
    defaultBpm: 66,
    meter: '6/8',
    chords: [
      { bassHz: 87.31, stringsHz: [130.81, 164.81, 196.0, 220.0], melodyHz: [261.63, 329.63] }, // Fmaj9
      { bassHz: 73.42, stringsHz: [110.0, 130.81, 164.81, 174.61], melodyHz: [349.23, 329.63] }, // Dm9
      { bassHz: 116.54, stringsHz: [174.61, 220.0, 261.63, 293.66], melodyHz: [293.66, 261.63] }, // Bbmaj9
      { bassHz: 65.41, stringsHz: [130.81, 146.83, 164.81, 196.0], melodyHz: [220.0, 196.0] }, // C6/9
    ],
    scaleHz: [174.61, 196.0, 220.0, 261.63, 293.66, 349.23],
    rootHz: 87.31,
    accentColor: '#D4A359',
  },
  {
    id: 'dong_son',
    nameVi: 'Chương 1 · Sương Sớm Văn Lang',
    eraVi: 'F Major · 4/4 Chảy Mượt · 68 BPM',
    descriptionVi:
      'Nhịp 4/4 rải đều thư thái với tiếng Đàn Gỗ trầm đặc trưng phương Đông hòa quyện cùng Rhodes ấm và Cello.',
    instrumentsVi: 'Đàn Gỗ Kalimba · Velvet Rhodes · Cello Trầm',
    fileUrl: '/audio/bgm_dong_son.mp3',
    defaultBpm: 68,
    meter: '4/4',
    chords: [
      { bassHz: 87.31, stringsHz: [130.81, 174.61, 196.0, 220.0], melodyHz: [261.63, 293.66] }, // Fadd9
      { bassHz: 116.54, stringsHz: [174.61, 220.0, 261.63, 293.66], melodyHz: [349.23, 293.66] }, // Bbmaj9
      { bassHz: 73.42, stringsHz: [110.0, 130.81, 164.81, 174.61], melodyHz: [261.63, 220.0] }, // Dm9
      { bassHz: 65.41, stringsHz: [130.81, 146.83, 164.81, 196.0], melodyHz: [329.63, 261.63] }, // C9
    ],
    scaleHz: [174.61, 196.0, 220.0, 261.63, 293.66, 349.23],
    rootHz: 87.31,
    accentColor: '#F59E0B',
  },
  {
    id: 'cham_pa',
    nameVi: 'Chương 2 · Hoàng Hôn Sa Thạch',
    eraVi: 'D Minor 9 · 6/8 Êm Dịu · 62 BPM',
    descriptionVi:
      'Hòa âm thứ sâu lắng mềm như nhung (Dm9 → Bbmaj9 → Gm9), giai điệu quãng trầm ấm đầy cuốn hút.',
    instrumentsVi: 'Velvet Rhodes · Dàn Cello Dày · Gỗ Kalimba',
    fileUrl: '/audio/bgm_cham_pa.mp3',
    defaultBpm: 62,
    meter: '6/8',
    chords: [
      { bassHz: 73.42, stringsHz: [110.0, 130.81, 164.81, 174.61], melodyHz: [293.66, 349.23] }, // Dm9
      { bassHz: 116.54, stringsHz: [174.61, 220.0, 261.63, 293.66], melodyHz: [329.63, 261.63] }, // Bbmaj9
      { bassHz: 98.0, stringsHz: [146.83, 174.61, 220.0, 233.08], melodyHz: [293.66, 220.0] }, // Gm9
      { bassHz: 110.0, stringsHz: [164.81, 196.0, 220.0, 261.63], melodyHz: [261.63, 220.0] }, // Am7
    ],
    scaleHz: [146.83, 174.61, 196.0, 220.0, 261.63, 293.66],
    rootHz: 73.42,
    accentColor: '#FB923C',
  },
  {
    id: 'imperial_citadel',
    nameVi: 'Chương 3 · Đêm Hoàng Thành',
    eraVi: 'Bb Major · 4/4 Giao Hưởng Chậm · 60 BPM',
    descriptionVi:
      'Vòng hòa âm trang trọng, dịu sâu và cực kỳ dễ chịu (Bbmaj9 → Gm9 → Ebmaj9) ôm trọn không gian cổ đô.',
    instrumentsVi: 'Dàn Cello Giao Hưởng · Velvet Rhodes · Đàn Gỗ',
    fileUrl: '/audio/bgm_imperial.mp3',
    defaultBpm: 60,
    meter: '4/4',
    chords: [
      { bassHz: 116.54, stringsHz: [174.61, 220.0, 261.63, 293.66], melodyHz: [293.66, 349.23] }, // Bbmaj9
      { bassHz: 98.0, stringsHz: [146.83, 174.61, 220.0, 233.08], melodyHz: [329.63, 261.63] }, // Gm9
      { bassHz: 77.78, stringsHz: [116.54, 146.83, 174.61, 196.0], melodyHz: [349.23, 392.0] }, // Ebmaj9
      { bassHz: 87.31, stringsHz: [130.81, 155.56, 196.0, 220.0], melodyHz: [293.66, 261.63] }, // F9
    ],
    scaleHz: [116.54, 146.83, 174.61, 196.0, 220.0, 261.63],
    rootHz: 116.54,
    accentColor: '#2DD4BF',
  },
  {
    id: 'museum_3d',
    nameVi: 'Đại Bảo Tàng · Đại Sảnh Thời Gian',
    eraVi: 'F Major · 6/8 Ru Êm · 58 BPM',
    descriptionVi:
      'Không gian lắng đọng mềm mại nhất: Rhodes tan chậm trong sảnh gỗ trầm 3.8 giây cùng nhịp Kalimba dịu nhẹ.',
    instrumentsVi: 'Velvet Rhodes Mềm · Cello Formant · Vang Gỗ Ấm',
    fileUrl: '/audio/bgm_museum.mp3',
    defaultBpm: 58,
    meter: '6/8',
    chords: [
      { bassHz: 87.31, stringsHz: [130.81, 164.81, 196.0, 220.0], melodyHz: [220.0, 261.63] }, // Fmaj9
      { bassHz: 110.0, stringsHz: [164.81, 196.0, 261.63, 293.66], melodyHz: [329.63, 293.66] }, // Am11
      { bassHz: 116.54, stringsHz: [174.61, 220.0, 261.63, 293.66], melodyHz: [349.23, 293.66] }, // Bbmaj9
      { bassHz: 65.41, stringsHz: [130.81, 146.83, 164.81, 196.0], melodyHz: [261.63, 220.0] }, // Cadd9
    ],
    scaleHz: [174.61, 196.0, 220.0, 261.63, 293.66, 349.23],
    rootHz: 87.31,
    accentColor: '#99F6E4',
  },
];

export const BGM_SCENE_BY_ID: Record<BgmSceneId, BgmSceneDef> = Object.fromEntries(
  BGM_SCENES.map((s) => [s.id, s]),
) as Record<BgmSceneId, BgmSceneDef>;

export const AMBIENCE_CAVE_URL = '/audio/amb_cave_deep.mp3';

export const SFX_CATEGORIES: ReadonlyArray<{ id: SfxCategoryId; labelVi: string }> = [
  { id: 'excavation', labelVi: 'Đào 4 Tầng Đất Đá' },
  { id: 'delicate', labelVi: 'Bay & Chổi Bảo Quản' },
  { id: 'radar', labelVi: 'Radar 360° & Tín Hiệu' },
  { id: 'tools', labelVi: 'Bom & Vật Tư Hang Tối' },
  { id: 'relics', labelVi: 'Rương & Cổ Vật Hạng S' },
];

export const SFX_PADS: readonly SfxPadDef[] = [
  // Excavation (5)
  {
    id: 'dig_alluvial',
    labelVi: 'Đào Đất Bồi (Tầng 1)',
    shortDescVi: 'Tiếng cát phù sa tơi xốp êm tai',
    category: 'excavation',
    masterFileKey: 'sfx_dig_alluvial',
    event: { kind: 'dig_hit', stratumId: 'alluvial_sand' },
  },
  {
    id: 'dig_rammed',
    labelVi: 'Đào Đất Nện (Tầng 2)',
    shortDescVi: 'Âm trầm ấm pha gạch cổ nén chặt',
    category: 'excavation',
    masterFileKey: 'sfx_dig_rammed',
    event: { kind: 'dig_hit', stratumId: 'rammed_earth' },
  },
  {
    id: 'dig_limestone',
    labelVi: 'Gõ Đá Vôi Cổ (Tầng 3)',
    shortDescVi: 'Tiếng đục đá tròn ấm không chói',
    category: 'excavation',
    masterFileKey: 'sfx_dig_limestone',
    event: { kind: 'dig_hit', stratumId: 'ancient_limestone' },
  },
  {
    id: 'dig_monolith',
    labelVi: 'Đập Đá Phong Ấn (Tầng 4)',
    shortDescVi: 'Tiếng đồng trầm hòa âm F–C ấm',
    category: 'excavation',
    masterFileKey: 'sfx_dig_monolith',
    event: { kind: 'dig_hit', stratumId: 'sealed_monolith' },
  },
  {
    id: 'dig_carve',
    labelVi: 'Vỡ Khối Địa Đạo',
    shortDescVi: 'Đất đá sụp vỡ mở đường hầm',
    category: 'excavation',
    event: { kind: 'dig_carve', stratumId: 'ancient_limestone' },
  },

  // Delicate Clay & Brush (3)
  {
    id: 'clay_buffer',
    labelVi: 'Chạm Vỏ Đất Sét',
    shortDescVi: 'Nốt Rhodes & Kalimba gỗ báo đổi Bay–Chổi',
    category: 'delicate',
    masterFileKey: 'sfx_clay_buffer',
    event: { kind: 'clay_buffer' },
  },
  {
    id: 'brush_sweep',
    labelVi: 'Quét Chổi Bóc Đất Sét',
    shortDescVi: 'Tiếng lông chổi mềm quét bụi cổ',
    category: 'delicate',
    event: { kind: 'brush_sweep' },
  },
  {
    id: 'clay_damage',
    labelVi: 'Xước Rương (Lỗi Cuốc)',
    shortDescVi: 'Âm cảnh báo giảm độ nguyên vẹn',
    category: 'delicate',
    event: { kind: 'clay_damage' },
  },

  // Radar & UI (3)
  {
    id: 'radar_far',
    labelVi: 'Radar Pip · Tín Hiệu Xa',
    shortDescVi: 'Xung sonar trầm khi phát hiện từ xa',
    category: 'radar',
    hotkeyHint: 'Q',
    event: { kind: 'radar_ping', proximity: 0.2 },
  },
  {
    id: 'radar_near',
    labelVi: 'Radar Pip · Rất Gần Rương',
    shortDescVi: 'Xung sonar rõ báo ngay sát vách',
    category: 'radar',
    hotkeyHint: 'Q',
    event: { kind: 'radar_ping', proximity: 0.92 },
  },
  {
    id: 'ui_click',
    labelVi: 'Tương Tác Giao Diện',
    shortDescVi: 'Nhịp click gỗ mềm tinh tế',
    category: 'radar',
    event: { kind: 'ui_click' },
  },

  // Tools & Bombs (4)
  {
    id: 'bomb_tick',
    labelVi: 'Đếm Ngược Ngòi Bom',
    shortDescVi: 'Nhịp piezo tăng tốc trước khi nổ',
    category: 'tools',
    hotkeyHint: 'G',
    event: { kind: 'bomb_tick', progress: 0.75 },
  },
  {
    id: 'bomb_seismic',
    labelVi: 'Nổ Bom Địa Chấn',
    shortDescVi: 'Sóng chấn động trầm phá Đá Phong Ấn',
    category: 'tools',
    masterFileKey: 'sfx_bomb_seismic',
    hotkeyHint: 'G',
    event: { kind: 'bomb_explode', isSeismic: true },
  },
  {
    id: 'flashlight_toggle',
    labelVi: 'Công Tắc Đèn Pin',
    shortDescVi: 'Tiếng tách cơ khí của đèn hầm',
    category: 'tools',
    hotkeyHint: 'E',
    event: { kind: 'flashlight_toggle' },
  },
  {
    id: 'spray_use',
    labelVi: 'Xịt Sơn Đánh Dấu',
    shortDescVi: 'Tiếng bình xịt ký hiệu dẫn đường',
    category: 'tools',
    hotkeyHint: 'R',
    event: { kind: 'spray_use' },
  },

  // Relics & Rewards (3)
  {
    id: 'chest_extracted',
    labelVi: 'Khai Quật Rương Thành Công',
    shortDescVi: 'Hòa âm vinh danh thu hoạch rương',
    category: 'relics',
    event: { kind: 'chest_extracted' },
  },
  {
    id: 'coin_drop',
    labelVi: 'Thu Thập Xu RF & Mảnh KP',
    shortDescVi: 'Tiếng leng keng kim loại cổ',
    category: 'relics',
    event: { kind: 'shard_drop' },
  },
  {
    id: 'unbox_legendary',
    labelVi: 'Mở Cổ Vật Huyền Thoại',
    shortDescVi: 'Dàn Cello Fmaj9 + Rhodes & Kalimba rải ấm',
    category: 'relics',
    masterFileKey: 'sfx_unbox_legendary',
    event: { kind: 'unbox_fanfare', rarity: 'legendary' },
  },
];
