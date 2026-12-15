/**
 * audioCatalog.ts — Canonical GeoVault Acoustic Heritage Orchestra Catalog (Track A Pure TypeScript).
 * Rendered from real sampled instruments via FluidSynth 2.6 + MuseScore General SoundFont
 * (Acoustic Grand Piano, Nylon Guitar, Orchestral Harp, Wood Flute, Marimba, Celesta & airy Strings).
 * Bright, airy "Minecraft C418 x Studio Ghibli x Vietnamese Pentatonic" sound world — zero mud or clipping.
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
  /** 4 clear acoustic mid-register arpeggio notes (C4–B4) for Nylon Guitar / Harp / Piano */
  stringsHz: readonly number[];
  /** Bright lyrical melody notes (G4–G5) for Acoustic Grand Piano / Wood Flute */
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
    nameVi: 'Sảnh Chính · Nắng Sớm Bảo Tàng',
    eraVi: 'C Major · 3/4 Waltz · 84 BPM',
    descriptionVi:
      'Giai điệu Waltz sáng trong, thư thái kiểu Ghibli với Acoustic Grand Piano thu âm thật, Guitar dây nylon rải mượt, Đàn Hạc và Sáo gỗ.',
    instrumentsVi: 'Acoustic Grand Piano · Guitar Nylon · Đàn Hạc · Sáo Gỗ',
    fileUrl: '/audio/bgm_hub.mp3',
    defaultBpm: 84,
    meter: '6/8',
    chords: [
      { bassHz: 130.81, stringsHz: [196.0, 261.63, 329.63, 493.88], melodyHz: [659.25, 587.33] }, // Cmaj7
      { bassHz: 110.0, stringsHz: [164.81, 220.0, 261.63, 392.0], melodyHz: [523.25, 440.0] }, // Am7
      { bassHz: 174.61, stringsHz: [261.63, 349.23, 440.0, 659.25], melodyHz: [523.25, 659.25] }, // Fmaj7
      { bassHz: 196.0, stringsHz: [293.66, 392.0, 493.88, 659.25], melodyHz: [587.33, 523.25] }, // G6
    ],
    scaleHz: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
    rootHz: 130.81,
    accentColor: '#D4A359',
  },
  {
    id: 'dong_son',
    nameVi: 'Chương 1 · Sương Sớm Văn Lang',
    eraVi: 'G Major Ngũ Cung · 4/4 · 82 BPM',
    descriptionVi:
      'Âm hưởng ngũ cung đồng bằng sông Hồng tươi sáng: Piano mộc, Guitar dây nylon, Marimba gỗ gõ nảy nhẹ và tiếng Sáo trúc thoáng rộng.',
    instrumentsVi: 'Grand Piano · Guitar Nylon · Marimba Gỗ · Sáo Trúc',
    fileUrl: '/audio/bgm_dong_son.mp3',
    defaultBpm: 82,
    meter: '4/4',
    chords: [
      { bassHz: 196.0, stringsHz: [293.66, 392.0, 440.0, 493.88], melodyHz: [493.88, 659.25] }, // Gadd9
      { bassHz: 164.81, stringsHz: [246.94, 329.63, 392.0, 587.33], melodyHz: [493.88, 392.0] }, // Em7
      { bassHz: 130.81, stringsHz: [196.0, 261.63, 329.63, 392.0], melodyHz: [587.33, 659.25] }, // Cadd9
      { bassHz: 146.83, stringsHz: [220.0, 293.66, 369.99, 440.0], melodyHz: [587.33, 493.88] }, // D6
    ],
    scaleHz: [196.0, 220.0, 246.94, 293.66, 329.63, 392.0],
    rootHz: 196.0,
    accentColor: '#F59E0B',
  },
  {
    id: 'cham_pa',
    nameVi: 'Chương 2 · Nắng Chiều Tháp Cổ',
    eraVi: 'D Major · 6/8 Duyên Hải · 76 BPM',
    descriptionVi:
      'Gió biển miền Trung ấm nắng trên tháp gạch cổ: Guitar dây nylon rải 6/8 uyển chuyển, Piano, Đàn Hạc và nét gảy Koto nhẹ thanh thoát.',
    instrumentsVi: 'Guitar Nylon · Grand Piano · Đàn Hạc · Sáo & Koto',
    fileUrl: '/audio/bgm_cham_pa.mp3',
    defaultBpm: 76,
    meter: '6/8',
    chords: [
      { bassHz: 146.83, stringsHz: [220.0, 293.66, 369.99, 554.37], melodyHz: [739.99, 587.33] }, // Dmaj7
      { bassHz: 123.47, stringsHz: [185.0, 246.94, 293.66, 440.0], melodyHz: [440.0, 587.33] }, // Bm7
      { bassHz: 196.0, stringsHz: [293.66, 392.0, 493.88, 739.99], melodyHz: [493.88, 739.99] }, // Gmaj7
      { bassHz: 220.0, stringsHz: [329.63, 440.0, 554.37, 659.25], melodyHz: [659.25, 587.33] }, // A6
    ],
    scaleHz: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33],
    rootHz: 146.83,
    accentColor: '#FB923C',
  },
  {
    id: 'imperial_citadel',
    nameVi: 'Chương 3 · Sân Rồng Hoàng Thành',
    eraVi: 'F Major · 4/4 Nhã Nhặn · 78 BPM',
    descriptionVi:
      'Không khí sân điện cổ đô thanh tao, tươi sáng với Grand Piano ngân vang, Đàn Hạc rải nước, Pizzicato tinh tế và Sáo gỗ êm ái.',
    instrumentsVi: 'Grand Piano · Đàn Hạc · Pizzicato · Sáo & Dây Mỏng',
    fileUrl: '/audio/bgm_imperial.mp3',
    defaultBpm: 78,
    meter: '4/4',
    chords: [
      { bassHz: 174.61, stringsHz: [261.63, 349.23, 440.0, 659.25], melodyHz: [440.0, 698.46] }, // Fmaj7
      { bassHz: 146.83, stringsHz: [220.0, 293.66, 349.23, 523.25], melodyHz: [587.33, 440.0] }, // Dm7
      { bassHz: 116.54, stringsHz: [174.61, 233.08, 293.66, 440.0], melodyHz: [587.33, 698.46] }, // Bbmaj7
      { bassHz: 130.81, stringsHz: [196.0, 261.63, 329.63, 440.0], melodyHz: [659.25, 523.25] }, // C6
    ],
    scaleHz: [174.61, 196.0, 220.0, 261.63, 293.66, 349.23],
    rootHz: 174.61,
    accentColor: '#2DD4BF',
  },
  {
    id: 'museum_3d',
    nameVi: 'Đại Bảo Tàng · Sảnh Ngọc Lưu Ly',
    eraVi: 'C Major · 4/4 Minecraft Calm · 72 BPM',
    descriptionVi:
      'Không gian lắng đọng trong vắt kiểu Minecraft C418: độc tấu Grand Piano mộc mạc điểm xuyết ánh chuông Celesta và Đàn Hạc nhẹ.',
    instrumentsVi: 'Grand Piano Solo · Celesta · Đàn Hạc · Dây Thoáng',
    fileUrl: '/audio/bgm_museum.mp3',
    defaultBpm: 72,
    meter: '4/4',
    chords: [
      { bassHz: 130.81, stringsHz: [196.0, 261.63, 329.63, 493.88], melodyHz: [783.99, 659.25] }, // Cmaj7
      { bassHz: 196.0, stringsHz: [293.66, 392.0, 493.88, 739.99], melodyHz: [587.33, 493.88] }, // Gmaj7
      { bassHz: 110.0, stringsHz: [164.81, 220.0, 261.63, 392.0], melodyHz: [523.25, 659.25] }, // Am7
      { bassHz: 174.61, stringsHz: [261.63, 349.23, 440.0, 659.25], melodyHz: [440.0, 523.25] }, // Fmaj7
    ],
    scaleHz: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
    rootHz: 130.81,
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
