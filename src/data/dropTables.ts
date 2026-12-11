import type {
  ArtifactRarity,
  ChestIntegrityRules,
  ChestTier,
  ChestTierDropTable,
  DropTablesConfig,
  LuckyDropDef,
  LuckyDropKind,
  QualityGrade,
  QualityGradeRule,
  RarityProbabilities,
  RarityRewardDef,
} from '../types/game';

export const LUCKY_DROPS: Record<LuckyDropKind, LuckyDropDef> = {
  ancient_coin: {
    id: 'ancient_coin',
    nameVi: 'Xu Vàng Cổ',
    baseChance: 0.18,
    rfMin: 8,
    rfMax: 45,
    kpChance: 0,
    kpAmount: 0,
  },
  ancient_shard: {
    id: 'ancient_shard',
    nameVi: 'Mảnh Cổ Đại',
    baseChance: 0.07,
    rfMin: 25,
    rfMax: 90,
    kpChance: 0.2,
    kpAmount: 2,
  },
};

export const CHEST_INTEGRITY_RULES: ChestIntegrityRules = {
  initialIntegrity: 100,
  minIntegrity: 20,
  initialClay: 100,
  clayShellRadiusM: 1.2,
  firstPickaxeHitDamage: 0,
  subsequentPickaxeHitDamage: 20,
  bombDamageRadiusM: 3.5,
  bombHitDamage: 40,
};

export const QUALITY_GRADE_RULES: Record<QualityGrade, QualityGradeRule> = {
  S: {
    grade: 'S',
    rank: 3,
    minIntegrity: 90,
    maxIntegrity: 100,
    kpMultiplier: 1.0,
    rarityBoost: 0.15,
    labelVi: 'Hạng S — Nguyên Vẹn',
    color: '#FACC15',
  },
  A: {
    grade: 'A',
    rank: 2,
    minIntegrity: 60,
    maxIntegrity: 89,
    kpMultiplier: 0.8,
    rarityBoost: 0.0,
    labelVi: 'Hạng A — Tốt',
    color: '#38BDF8',
  },
  B: {
    grade: 'B',
    rank: 1,
    minIntegrity: 20,
    maxIntegrity: 59,
    kpMultiplier: 0.5,
    rarityBoost: -0.15,
    labelVi: 'Hạng B — Trầy Xước',
    color: '#94A3B8',
  },
};

export const CHEST_TIER_DROP_TABLES: Record<ChestTier, ChestTierDropTable> = {
  common_chest: {
    tier: 'common_chest',
    nameVi: 'Rương Thường',
    radarColor: '#F8FAFC',
    targetStratum: 'rammed_earth',
    baseProbabilities: {
      common: 0.6,
      rare: 0.32,
      epic: 0.07,
      legendary: 0.01,
    },
  },
  rare_chest: {
    tier: 'rare_chest',
    nameVi: 'Rương Hiếm',
    radarColor: '#38BDF8',
    targetStratum: 'ancient_limestone',
    baseProbabilities: {
      common: 0.15,
      rare: 0.52,
      epic: 0.26,
      legendary: 0.07,
    },
  },
  royal_chest: {
    tier: 'royal_chest',
    nameVi: 'Rương Hoàng Gia',
    radarColor: '#FACC15',
    targetStratum: 'sealed_monolith',
    baseProbabilities: {
      common: 0.0,
      rare: 0.2,
      epic: 0.48,
      legendary: 0.32,
    },
  },
};

export const RARITY_REWARDS: Record<ArtifactRarity, RarityRewardDef> = {
  common: {
    rarity: 'common',
    labelVi: 'Phổ Thông',
    color: '#94A3B8',
    baseKp: 25,
    duplicateRf: 120,
  },
  rare: {
    rarity: 'rare',
    labelVi: 'Hiếm',
    color: '#38BDF8',
    baseKp: 50,
    duplicateRf: 260,
  },
  epic: {
    rarity: 'epic',
    labelVi: 'Sử Thi',
    color: '#C084FC',
    baseKp: 95,
    duplicateRf: 520,
  },
  legendary: {
    rarity: 'legendary',
    labelVi: 'Huyền Thoại',
    color: '#FACC15',
    baseKp: 180,
    duplicateRf: 1100,
  },
};

export const DROP_TABLES: DropTablesConfig = {
  luckyDrops: LUCKY_DROPS,
  chestIntegrity: CHEST_INTEGRITY_RULES,
  qualityGrades: QUALITY_GRADE_RULES,
  chestTiers: CHEST_TIER_DROP_TABLES,
  rarityRewards: RARITY_REWARDS,
};

/**
 * Converts chest integrity (20..100) into QualityGrade S/A/B (spec.md §3.2).
 */
export function getQualityGrade(integrity: number): QualityGrade {
  if (integrity >= QUALITY_GRADE_RULES.S.minIntegrity) return 'S';
  if (integrity >= QUALITY_GRADE_RULES.A.minIntegrity) return 'A';
  return 'B';
}

/**
 * Compares two QualityGrades: returns > 0 if `a` is strictly higher than `b`, 0 if equal, < 0 if lower.
 */
export function compareQualityGrade(a: QualityGrade, b: QualityGrade): number {
  return QUALITY_GRADE_RULES[a].rank - QUALITY_GRADE_RULES[b].rank;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

/**
 * Computes rarity probabilities for a chest tier adjusted by QualityGrade rarityBoost (+15% for S, 0% for A, -15% for B).
 * Every bucket is guaranteed >= 0 and total probability sums to exactly 1.0.
 */
export function getAdjustedChestRarityTable(
  tier: ChestTier,
  grade: QualityGrade,
): RarityProbabilities {
  const base = CHEST_TIER_DROP_TABLES[tier].baseProbabilities;
  const boost = QUALITY_GRADE_RULES[grade].rarityBoost;

  let common = base.common;
  let rare = base.rare;
  let epic = base.epic;
  let legendary = base.legendary;

  if (boost > 0) {
    // Shift probability mass upward from lower tiers into epic (60%) & legendary (40%).
    let remaining = boost;
    const takeCommon = Math.min(common, remaining);
    common -= takeCommon;
    remaining -= takeCommon;

    const takeRare = Math.min(rare, remaining);
    rare -= takeRare;
    remaining -= takeRare;

    const shifted = boost - remaining;
    const addEpic = round4(shifted * 0.6);
    const addLegendary = round4(shifted - addEpic);
    epic = round4(epic + addEpic);
    legendary = round4(legendary + addLegendary);
    common = round4(common);
    rare = round4(1 - common - epic - legendary);
    if (rare < 0) {
      legendary = round4(legendary + rare);
      rare = 0;
    }
  } else if (boost < 0) {
    // Shift probability mass downward from higher tiers into common (or rare for royal_chest).
    const absBoost = -boost;
    let remaining = absBoost;

    const takeLegendary = Math.min(legendary, round4(absBoost * 0.4));
    legendary = round4(legendary - takeLegendary);
    remaining = round4(remaining - takeLegendary);

    const takeEpic = Math.min(epic, remaining);
    epic = round4(epic - takeEpic);
    remaining = round4(remaining - takeEpic);

    const takeRare = Math.min(rare, remaining);
    rare = round4(rare - takeRare);
    remaining = round4(remaining - takeRare);

    const shifted = round4(absBoost - remaining);
    if (base.common > 0) {
      common = round4(common + shifted);
      common = round4(1 - rare - epic - legendary);
    } else {
      rare = round4(rare + shifted);
      rare = round4(1 - common - epic - legendary);
    }
  }

  return { common, rare, epic, legendary };
}

/**
 * Calculates Knowledge Points earned for discovering an artifact at a given QualityGrade.
 */
export function calcArtifactKp(baseKp: number, grade: QualityGrade): number {
  return Math.round(baseKp * QUALITY_GRADE_RULES[grade].kpMultiplier);
}

/**
 * Calculates incremental KP awarded when upgrading a museum artifact from `oldGrade` to a higher `newGrade`.
 */
export function calcGradeUpgradeKpDelta(
  baseKp: number,
  oldGrade: QualityGrade,
  newGrade: QualityGrade,
): number {
  if (compareQualityGrade(newGrade, oldGrade) <= 0) return 0;
  return Math.max(0, calcArtifactKp(baseKp, newGrade) - calcArtifactKp(baseKp, oldGrade));
}
