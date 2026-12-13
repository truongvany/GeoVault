import type { DiggableStratumId, StratumDef, StratumId } from '../types/game';

/** Radius (in meters) carved per completed pickaxe break (spec.md §2.2). */
export const CARVE_RADIUS_PICKAXE = 1.15;

/** Numeric IDs stored in VoxelWorld Uint8Array material buffer. */
export const STRATUM_NUMERIC_ID: Record<StratumId, number> = {
  air: 0,
  alluvial_sand: 1,
  rammed_earth: 2,
  ancient_limestone: 3,
  sealed_monolith: 4,
  preservation_clay: 5,
  bedrock: 6,
};

export const NUMERIC_ID_TO_STRATUM: readonly StratumId[] = [
  'air',
  'alluvial_sand',
  'rammed_earth',
  'ancient_limestone',
  'sealed_monolith',
  'preservation_clay',
  'bedrock',
] as const;

export const DIGGABLE_STRATA_ORDER: readonly DiggableStratumId[] = [
  'alluvial_sand',
  'rammed_earth',
  'ancient_limestone',
  'sealed_monolith',
] as const;

export const STRATA: Record<StratumId, StratumDef> = {
  air: {
    id: 'air',
    numericId: 0,
    nameVi: 'Không khí',
    color: '#000000',
    hardness: 0,
    recLv: 0,
    spark: false,
    strongSpark: false,
    breakableByPickaxe: false,
    requiresTrowel: false,
    rfDropScale: 0,
    descriptionVi: 'Khoảng trống trong địa đạo hoặc bề mặt ngoài trời.',
  },
  alluvial_sand: {
    id: 'alluvial_sand',
    numericId: 1,
    nameVi: 'Đất bồi & Cát phủ',
    color: '#D4A359',
    hardness: 20,
    recLv: 1,
    spark: false,
    strongSpark: false,
    breakableByPickaxe: true,
    requiresTrowel: false,
    rfDropScale: 0.35,
    descriptionVi: 'Lớp vỏ bề mặt màu nâu vàng mềm, dễ khoét; rơi nhiều Xu Vàng Cổ và mảnh gốm vụn.',
  },
  rammed_earth: {
    id: 'rammed_earth',
    numericId: 2,
    nameVi: 'Đất nện & Gạch vỡ',
    color: '#8B4513',
    hardness: 65,
    recLv: 2,
    spark: false,
    strongSpark: false,
    breakableByPickaxe: true,
    requiresTrowel: false,
    rfDropScale: 0.60,
    descriptionVi: 'Nền móng kiến trúc cổ màu nâu đỏ lẫn mảnh ngói; ẩn chứa Rương Thường.',
  },
  ancient_limestone: {
    id: 'ancient_limestone',
    numericId: 3,
    nameVi: 'Đá vôi & Đá ong cổ',
    color: '#78716C',
    hardness: 160,
    recLv: 3,
    spark: true,
    strongSpark: false,
    breakableByPickaxe: true,
    requiresTrowel: false,
    rfDropScale: 0.85,
    descriptionVi: 'Tầng đá hang xám kem kết cấu cứng, tóe tia lửa nhẹ; nơi chôn giấu Rương Hiếm.',
  },
  sealed_monolith: {
    id: 'sealed_monolith',
    numericId: 4,
    nameVi: 'Đá Phong Ấn Cổ',
    color: '#CBD5E1',
    accentColor: '#7DD3FC',
    hardness: 420,
    recLv: 4,
    spark: true,
    strongSpark: true,
    breakableByPickaxe: true,
    requiresTrowel: false,
    rfDropScale: 1.0,
    descriptionVi: 'Khối đá trắng xám vân lam siêu cứng ở lõi sâu, tóe tia lửa mạnh; bảo vệ Rương Hoàng Gia.',
  },
  preservation_clay: {
    id: 'preservation_clay',
    numericId: 5,
    nameVi: 'Đất sét bảo quản',
    color: '#64748B',
    accentColor: '#FACC15',
    hardness: 30,
    recLv: 1,
    spark: false,
    strongSpark: false,
    breakableByPickaxe: false,
    requiresTrowel: true,
    rfDropScale: 0,
    descriptionVi: 'Lớp sét dẻo bán kính 1.2m bọc quanh mọi Rương Cổ Vật; cần dùng Bay & Chổi [2] để giữ nguyên vẹn.',
  },
  bedrock: {
    id: 'bedrock',
    numericId: 6,
    nameVi: 'Đá Đen Nền Đảo',
    color: '#101216',
    hardness: Infinity,
    recLv: 99,
    spark: true,
    strongSpark: true,
    breakableByPickaxe: false,
    requiresTrowel: false,
    rfDropScale: 0,
    descriptionVi: 'Tầng đá đen bazan nền đảo không thể phá ở đáy và vành đai ngoài chân núi.',
  },
};

export function getStratumByNumericId(numericId: number): StratumDef {
  const id = NUMERIC_ID_TO_STRATUM[numericId] ?? 'air';
  return STRATA[id];
}

/**
 * Hardness tier penalty multiplier when pickaxe level is below stratum recommended level (spec.md §2.2).
 * - pickLv >= recLv      -> 1.00
 * - pickLv === recLv - 1 -> 0.75
 * - pickLv === recLv - 2 -> 0.55
 * - pickLv <= recLv - 3  -> 0.40
 */
export function getHardnessPenalty(pickLv: number, recLv: number): number {
  const diff = recLv - pickLv;
  if (diff <= 0) return 1.0;
  if (diff === 1) return 0.75;
  if (diff === 2) return 0.55;
  return 0.4;
}

/**
 * Effective pickaxe damage dealt per swing against a stratum of recommended level `recLv`.
 */
export function calcDamagePerSwing(pickPower: number, pickLv: number, recLv: number): number {
  return pickPower * getHardnessPenalty(pickLv, recLv);
}

/**
 * Integer number of pickaxe swings required to carve 1 pocket (`r = 1.15m`) in `stratumId` (spec.md §2.2).
 */
export function calcSwingsNeeded(stratumId: StratumId, pickPower: number, pickLv: number): number {
  const stratum = STRATA[stratumId];
  if (stratum.hardness <= 0) return 0;
  if (!Number.isFinite(stratum.hardness) || pickPower <= 0) return Infinity;
  const damagePerSwing = calcDamagePerSwing(pickPower, pickLv, stratum.recLv);
  if (damagePerSwing <= 0) return Infinity;
  return Math.ceil(stratum.hardness / damagePerSwing - 1e-9);
}

/**
 * Total real-time seconds required to break 1 pocket of `stratumId` with the given pickaxe stats.
 */
export function calcDigTimeSec(
  stratumId: StratumId,
  pickPower: number,
  pickLv: number,
  swingSpeed: number,
): number {
  if (swingSpeed <= 0) return Infinity;
  const swings = calcSwingsNeeded(stratumId, pickPower, pickLv);
  if (!Number.isFinite(swings)) return Infinity;
  return swings / swingSpeed;
}

/**
 * Durability points lost per pickaxe swing (spec.md §2.2).
 */
export function calcWearPerSwing(pickLv: number, recLv: number, fortune: number): number {
  const baseWear = pickLv < recLv ? 1.5 : 1.0;
  const fortuneMitigation = 1 + (fortune - 1) * 0.35;
  return baseWear / fortuneMitigation;
}
