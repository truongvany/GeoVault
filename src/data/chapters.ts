import type { ChapterDef, ChapterId } from '../types/game';

export const CHAPTER_ORDER: readonly ChapterId[] = [
  'dong_son',
  'cham_pa',
  'imperial_citadel',
] as const;

export const CHAPTERS: readonly ChapterDef[] = [
  {
    id: 'dong_son',
    order: 1,
    nameVi: 'Chương 1: Thung Lũng Văn Lang – Đông Sơn',
    shortNameVi: 'Văn Lang – Đông Sơn',
    eraSummaryVi: 'Thế kỷ VII TCN – Thế kỷ I SCN',
    descriptionVi:
      'Vùng châu thổ sông Hồng và thung lũng sông Mã — cái nôi của nền văn minh lúa nước và kỹ thuật đúc đồng rực rỡ thời đại Hùng Vương – An Dương Vương.',
    unlockKp: 0,
    defaultSeed: 1001,
    dropRfMultiplier: 1.0,
    palette: {
      alluvial_sand: '#D4A359',
      rammed_earth: '#8B4513',
      ancient_limestone: '#78716C',
      sealed_monolith: '#CBD5E1',
      sealed_monolith_vein: '#7DD3FC',
      preservation_clay: '#64748B',
      preservation_clay_glint: '#FACC15',
      bedrock: '#1C1917',
      skyTint: '#93C5FD',
      fogColor: '#1E242B',
    },
    depthConfig: {
      surfaceY: 43,
      bedrockMaxY: 2,
      alluvialMinY: 34,
      rammedEarthMinY: 23,
      limestoneMinY: 11,
      horizonNoiseAmplitude: 2.5,
      chestCounts: {
        common_chest: 7,
        rare_chest: 6,
        royal_chest: 3,
      },
      minChestSpacingM: 8,
    },
  },
  {
    id: 'cham_pa',
    order: 2,
    nameVi: 'Chương 2: Kinh Thành Chăm Pa & Thương Cảng Cổ',
    shortNameVi: 'Kinh Thành Chăm Pa',
    eraSummaryVi: 'Thế kỷ II – Thế kỷ XV',
    descriptionVi:
      'Miền duyên hải miền Trung với tháp gạch nung không mạch vữa, phù điêu sa thạch tinh xảo và thương cảng sầm uất trên Con đường Tơ lụa trên biển.',
    unlockKp: 350,
    defaultSeed: 2002,
    dropRfMultiplier: 1.35,
    palette: {
      alluvial_sand: '#E0B26B',
      rammed_earth: '#A64B2A',
      ancient_limestone: '#8C7A6B',
      sealed_monolith: '#D6E0EB',
      sealed_monolith_vein: '#38BDF8',
      preservation_clay: '#6B7280',
      preservation_clay_glint: '#FBBF24',
      bedrock: '#1F1A17',
      skyTint: '#FDBA74',
      fogColor: '#261E1A',
    },
    depthConfig: {
      surfaceY: 43,
      bedrockMaxY: 2,
      alluvialMinY: 35,
      rammedEarthMinY: 24,
      limestoneMinY: 12,
      horizonNoiseAmplitude: 2.8,
      chestCounts: {
        common_chest: 6,
        rare_chest: 6,
        royal_chest: 4,
      },
      minChestSpacingM: 8,
    },
  },
  {
    id: 'imperial_citadel',
    order: 3,
    nameVi: 'Chương 3: Hoàng Thành Cố Đô',
    shortNameVi: 'Hoàng Thành Cố Đô',
    eraSummaryVi: 'Thế kỷ XI – Thế kỷ XIX',
    descriptionVi:
      'Lớp địa tầng văn hóa chồng xếp qua nhiều triều đại Lý – Trần – Lê – Nguyễn, nơi lưu giữ dấu ấn cung điện vàng son, gốm hoa lam và quốc bảo triều đình.',
    unlockKp: 900,
    defaultSeed: 3003,
    dropRfMultiplier: 1.75,
    palette: {
      alluvial_sand: '#C99E5C',
      rammed_earth: '#7F3F2B',
      ancient_limestone: '#6B7075',
      sealed_monolith: '#DCE6F2',
      sealed_monolith_vein: '#67E8F9',
      preservation_clay: '#5E6B78',
      preservation_clay_glint: '#FDE047',
      bedrock: '#171717',
      skyTint: '#A5B4FC',
      fogColor: '#191D26',
    },
    depthConfig: {
      surfaceY: 43,
      bedrockMaxY: 2,
      alluvialMinY: 36,
      rammedEarthMinY: 25,
      limestoneMinY: 13,
      horizonNoiseAmplitude: 3.0,
      chestCounts: {
        common_chest: 5,
        rare_chest: 7,
        royal_chest: 5,
      },
      minChestSpacingM: 8,
    },
  },
] as const;

export const CHAPTERS_BY_ID: Record<ChapterId, ChapterDef> = {
  dong_son: CHAPTERS[0],
  cham_pa: CHAPTERS[1],
  imperial_citadel: CHAPTERS[2],
};

export function getChapter(chapterId: ChapterId): ChapterDef {
  return CHAPTERS_BY_ID[chapterId];
}

export function isChapterUnlockable(chapterId: ChapterId, currentKp: number): boolean {
  return currentKp >= CHAPTERS_BY_ID[chapterId].unlockKp;
}
