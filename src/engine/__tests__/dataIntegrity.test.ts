import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ARTIFACTS,
  ARTIFACTS_BY_CHAPTER,
  ARTIFACTS_BY_ID,
} from '../../data/artifacts';
import {
  CHAPTER_ORDER,
  CHAPTERS,
  CHAPTERS_BY_ID,
  isChapterUnlockable,
} from '../../data/chapters';
import {
  CHEST_INTEGRITY_RULES,
  CHEST_TIER_DROP_TABLES,
  LUCKY_DROPS,
  QUALITY_GRADE_RULES,
  RARITY_REWARDS,
  calcArtifactKp,
  calcGradeUpgradeKpDelta,
  getAdjustedChestRarityTable,
  getQualityGrade,
} from '../../data/dropTables';
import {
  BACKPACK_TIERS,
  CONSUMABLES,
  CONSUMABLES_BY_ID,
  FLASHLIGHT_TIERS,
  KEYBINDINGS,
  PICKAXE_TIERS,
  RADAR_TIERS,
  REPAIR_COST_PER_DURABILITY,
  TROWEL_TIERS,
  calcRepairCostRf,
} from '../../data/equipment';
import { LORE_QUIZZES, LORE_QUIZZES_BY_CHAPTER } from '../../data/loreQuizzes';
import {
  CARVE_RADIUS_PICKAXE,
  DIGGABLE_STRATA_ORDER,
  NUMERIC_ID_TO_STRATUM,
  STRATA,
  STRATUM_NUMERIC_ID,
  calcDigTimeSec,
  calcSwingsNeeded,
  calcWearPerSwing,
  getHardnessPenalty,
} from '../../data/strata';
import type {
  ArtifactRarity,
  ChapterId,
  ChestTier,
  DiggableStratumId,
  EquipmentLevel,
  QualityGrade,
} from '../../types/game';

const WORKSPACE_ROOT = resolve(process.cwd());

function collectTsFiles(dirPath: string): string[] {
  const entries = readdirSync(dirPath, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      files.push(fullPath);
    }
  }
  return files;
}

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

describe('GeoVault M0 — Track A Isolation Guardrails', () => {
  it('has zero three, @react-three, window, or document imports/references in src/types and src/data', () => {
    const targetDirs = [
      join(WORKSPACE_ROOT, 'src', 'types'),
      join(WORKSPACE_ROOT, 'src', 'data'),
    ];
    const files = targetDirs.flatMap((dir) => collectTsFiles(dir));
    expect(files.length).toBeGreaterThanOrEqual(7);

    const forbiddenPatterns: ReadonlyArray<{ label: string; regex: RegExp }> = [
      { label: 'three import', regex: /from\s+['"]three(?:\/[^'"]*)?['"]/ },
      { label: 'three require', regex: /require\(\s*['"]three(?:\/[^'"]*)?['"]\s*\)/ },
      { label: '@react-three import', regex: /from\s+['"]@react-three\/[^'"]+['"]/ },
      { label: 'window reference', regex: /\bwindow\b/ },
      { label: 'document reference', regex: /\bdocument\b/ },
    ];

    for (const filePath of files) {
      const code = stripComments(readFileSync(filePath, 'utf8'));
      for (const { label, regex } of forbiddenPatterns) {
        expect(code, `${filePath} must not contain ${label}`).not.toMatch(regex);
      }
    }
  });
});

describe('GeoVault M0 — Strata & Pickaxe Timing Matrix (spec.md §2.1–2.3)', () => {
  it('defines exact stratum hardness, recLv, numeric IDs, and carve radius', () => {
    expect(CARVE_RADIUS_PICKAXE).toBe(1.15);
    expect(STRATA.alluvial_sand.hardness).toBe(20);
    expect(STRATA.alluvial_sand.recLv).toBe(1);
    expect(STRATA.alluvial_sand.spark).toBe(false);

    expect(STRATA.rammed_earth.hardness).toBe(65);
    expect(STRATA.rammed_earth.recLv).toBe(2);
    expect(STRATA.rammed_earth.spark).toBe(false);

    expect(STRATA.ancient_limestone.hardness).toBe(160);
    expect(STRATA.ancient_limestone.recLv).toBe(3);
    expect(STRATA.ancient_limestone.spark).toBe(true);

    expect(STRATA.sealed_monolith.hardness).toBe(420);
    expect(STRATA.sealed_monolith.recLv).toBe(4);
    expect(STRATA.sealed_monolith.spark).toBe(true);
    expect(STRATA.sealed_monolith.strongSpark).toBe(true);

    expect(STRATA.preservation_clay.hardness).toBe(30);
    expect(STRATA.preservation_clay.requiresTrowel).toBe(true);

    expect(STRATA.bedrock.hardness).toBe(Infinity);
    expect(STRATA.bedrock.breakableByPickaxe).toBe(false);

    for (const [id, numId] of Object.entries(STRATUM_NUMERIC_ID)) {
      expect(NUMERIC_ID_TO_STRATUM[numId]).toBe(id);
      expect(STRATA[id as keyof typeof STRATA].numericId).toBe(numId);
    }
  });

  it('implements exact getHardnessPenalty tiers', () => {
    expect(getHardnessPenalty(4, 1)).toBe(1.0);
    expect(getHardnessPenalty(2, 2)).toBe(1.0);
    expect(getHardnessPenalty(1, 2)).toBe(0.75);
    expect(getHardnessPenalty(1, 3)).toBe(0.55);
    expect(getHardnessPenalty(1, 4)).toBe(0.4);
    expect(getHardnessPenalty(1, 5)).toBe(0.4);
  });

  it('matches every single cell of the Pickaxe Lv.1–Lv.5 swings & break times table in spec.md §2.3', () => {
    const expectedStats: ReadonlyArray<{
      level: EquipmentLevel;
      power: number;
      swingSpeed: number;
      maxDurability: number;
      fortune: number;
      upgradeCostRf: number;
      matrix: Record<DiggableStratumId, { swings: number; timeSec: string }>;
    }> = [
      {
        level: 1,
        power: 25,
        swingSpeed: 1.6,
        maxDurability: 100,
        fortune: 1.0,
        upgradeCostRf: 0,
        matrix: {
          alluvial_sand: { swings: 1, timeSec: '0.63' },
          rammed_earth: { swings: 4, timeSec: '2.50' },
          ancient_limestone: { swings: 12, timeSec: '7.50' },
          sealed_monolith: { swings: 42, timeSec: '26.25' },
        },
      },
      {
        level: 2,
        power: 48,
        swingSpeed: 1.8,
        maxDurability: 180,
        fortune: 1.15,
        upgradeCostRf: 300,
        matrix: {
          alluvial_sand: { swings: 1, timeSec: '0.56' },
          rammed_earth: { swings: 2, timeSec: '1.11' },
          ancient_limestone: { swings: 5, timeSec: '2.78' },
          sealed_monolith: { swings: 16, timeSec: '8.89' },
        },
      },
      {
        level: 3,
        power: 90,
        swingSpeed: 2.0,
        maxDurability: 280,
        fortune: 1.35,
        upgradeCostRf: 900,
        matrix: {
          alluvial_sand: { swings: 1, timeSec: '0.50' },
          rammed_earth: { swings: 1, timeSec: '0.50' },
          ancient_limestone: { swings: 2, timeSec: '1.00' },
          sealed_monolith: { swings: 7, timeSec: '3.50' },
        },
      },
      {
        level: 4,
        power: 160,
        swingSpeed: 2.3,
        maxDurability: 420,
        fortune: 1.6,
        upgradeCostRf: 2200,
        matrix: {
          alluvial_sand: { swings: 1, timeSec: '0.43' },
          rammed_earth: { swings: 1, timeSec: '0.43' },
          ancient_limestone: { swings: 1, timeSec: '0.43' },
          sealed_monolith: { swings: 3, timeSec: '1.30' },
        },
      },
      {
        level: 5,
        power: 260,
        swingSpeed: 2.6,
        maxDurability: 650,
        fortune: 2.0,
        upgradeCostRf: 5000,
        matrix: {
          alluvial_sand: { swings: 1, timeSec: '0.38' },
          rammed_earth: { swings: 1, timeSec: '0.38' },
          ancient_limestone: { swings: 1, timeSec: '0.38' },
          sealed_monolith: { swings: 2, timeSec: '0.77' },
        },
      },
    ];

    expect(PICKAXE_TIERS).toHaveLength(5);

    for (const expected of expectedStats) {
      const tier = PICKAXE_TIERS[expected.level - 1];
      expect(tier.level).toBe(expected.level);
      expect(tier.power).toBe(expected.power);
      expect(tier.swingSpeed).toBe(expected.swingSpeed);
      expect(tier.maxDurability).toBe(expected.maxDurability);
      expect(tier.fortune).toBe(expected.fortune);
      expect(tier.upgradeCostRf).toBe(expected.upgradeCostRf);

      for (const stratumId of DIGGABLE_STRATA_ORDER) {
        const swings = calcSwingsNeeded(stratumId, tier.power, tier.level);
        const digTime = calcDigTimeSec(stratumId, tier.power, tier.level, tier.swingSpeed);
        expect(swings, `Lv.${tier.level} vs ${stratumId} swings`).toBe(
          expected.matrix[stratumId].swings,
        );
        expect(digTime.toFixed(2), `Lv.${tier.level} vs ${stratumId} time`).toBe(
          expected.matrix[stratumId].timeSec,
        );
      }
    }

    expect(calcSwingsNeeded('bedrock', 260, 5)).toBe(Infinity);
  });

  it('computes durability wear and repair costs accurately', () => {
    expect(REPAIR_COST_PER_DURABILITY).toBe(0.4);
    expect(calcWearPerSwing(1, 2, 1.0)).toBeCloseTo(1.5, 6);
    expect(calcWearPerSwing(2, 2, 1.0)).toBeCloseTo(1.0, 6);
    expect(calcWearPerSwing(5, 4, 2.0)).toBeCloseTo(1.0 / 1.35, 6);
    expect(calcRepairCostRf(1, 100)).toBe(0);
    expect(calcRepairCostRf(1, 50)).toBe(20);
    expect(calcRepairCostRf(1, 0)).toBe(40);
  });
});

describe('GeoVault M0 — Equipment Upgrades, Consumables & Keybindings (spec.md §1.2, §2.4–2.5)', () => {
  it('has strictly monotonic 5-level progression for all equipment tracks', () => {
    expect(TROWEL_TIERS.map((t) => t.cleanSec)).toEqual([3.0, 2.4, 1.9, 1.5, 1.1]);
    expect(RADAR_TIERS.map((t) => t.scanRadiusM)).toEqual([6, 10, 15, 22, 30]);
    expect(FLASHLIGHT_TIERS.map((t) => t.durationSec)).toEqual([240, 360, 480, 600, 720]);
    expect(FLASHLIGHT_TIERS.map((t) => t.rangeM)).toEqual([8, 11, 14, 17, 20]);
    expect(BACKPACK_TIERS.map((t) => t.chestSlots)).toEqual([3, 4, 5, 6, 8]);

    for (const track of [
      PICKAXE_TIERS,
      TROWEL_TIERS,
      RADAR_TIERS,
      FLASHLIGHT_TIERS,
      BACKPACK_TIERS,
    ]) {
      expect(track).toHaveLength(5);
      expect(track[0].upgradeCostRf).toBe(0);
      for (let i = 1; i < track.length; i++) {
        expect(track[i].level).toBe(i + 1);
        expect(track[i].upgradeCostRf).toBeGreaterThan(track[i - 1].upgradeCostRf);
      }
    }
  });

  it('defines all 6 consumables with exact prices and parameters from spec.md §2.5', () => {
    expect(CONSUMABLES).toHaveLength(6);
    const ids = new Set(CONSUMABLES.map((c) => c.id));
    expect(ids.size).toBe(6);

    expect(CONSUMABLES_BY_ID.battery_pack.costRf).toBe(35);
    expect(CONSUMABLES_BY_ID.battery_pack.batteryRestorePct).toBe(50);

    expect(CONSUMABLES_BY_ID.illuminator.costRf).toBe(40);
    expect(CONSUMABLES_BY_ID.illuminator.lightRadiusM).toBe(7);

    expect(CONSUMABLES_BY_ID.ladder.costRf).toBe(25);
    expect(CONSUMABLES_BY_ID.ladder.ladderHeightM).toBe(3);

    expect(CONSUMABLES_BY_ID.spray_paint.costRf).toBe(30);
    expect(CONSUMABLES_BY_ID.spray_paint.grantAmount).toBe(12);

    expect(CONSUMABLES_BY_ID.bomb_standard.costRf).toBe(80);
    expect(CONSUMABLES_BY_ID.bomb_standard.fuseSec).toBe(2.5);
    expect(CONSUMABLES_BY_ID.bomb_standard.blastRadiusM).toBe(2.6);
    expect(CONSUMABLES_BY_ID.bomb_standard.maxBreakableRecLv).toBe(3);

    expect(CONSUMABLES_BY_ID.bomb_seismic.costRf).toBe(180);
    expect(CONSUMABLES_BY_ID.bomb_seismic.fuseSec).toBe(2.5);
    expect(CONSUMABLES_BY_ID.bomb_seismic.blastRadiusM).toBe(3.0);
    expect(CONSUMABLES_BY_ID.bomb_seismic.maxBreakableRecLv).toBe(4);
    expect(CONSUMABLES_BY_ID.bomb_seismic.chestDamageRadiusM).toBe(3.5);
    expect(CONSUMABLES_BY_ID.bomb_seismic.chestIntegrityPenalty).toBe(40);
  });

  it('has zero keybinding conflicts and matches spec.md §1.2 controls', () => {
    const actions = KEYBINDINGS.map((k) => k.action);
    const codes = KEYBINDINGS.map((k) => k.code);
    const labels = KEYBINDINGS.map((k) => k.label);

    expect(new Set(actions).size).toBe(KEYBINDINGS.length);
    expect(new Set(codes).size).toBe(KEYBINDINGS.length);
    expect(new Set(labels).size).toBe(KEYBINDINGS.length);

    const codeSet = new Set(codes);
    for (const requiredCode of [
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'Space',
      'ShiftLeft',
      'Digit1',
      'Digit2',
      'KeyQ',
      'KeyE',
      'KeyF',
      'KeyX',
      'KeyT',
      'KeyR',
      'KeyG',
      'Tab',
      'KeyB',
      'KeyH',
    ]) {
      expect(codeSet.has(requiredCode), `Missing required keybinding ${requiredCode}`).toBe(true);
    }
  });
});

describe('GeoVault M0 — Drop Tables & Chest Probability Integrity (spec.md §3)', () => {
  const tiers: readonly ChestTier[] = ['common_chest', 'rare_chest', 'royal_chest'];
  const grades: readonly QualityGrade[] = ['S', 'A', 'B'];
  const rarities: readonly ArtifactRarity[] = ['common', 'rare', 'epic', 'legendary'];

  it('has valid lucky micro-drop chances and reward bounds', () => {
    expect(LUCKY_DROPS.ancient_coin.baseChance).toBe(0.18);
    expect(LUCKY_DROPS.ancient_coin.rfMin).toBe(8);
    expect(LUCKY_DROPS.ancient_coin.rfMax).toBe(45);

    expect(LUCKY_DROPS.ancient_shard.baseChance).toBe(0.07);
    expect(LUCKY_DROPS.ancient_shard.rfMin).toBe(25);
    expect(LUCKY_DROPS.ancient_shard.rfMax).toBe(90);
    expect(LUCKY_DROPS.ancient_shard.kpChance).toBe(0.2);
    expect(LUCKY_DROPS.ancient_shard.kpAmount).toBe(2);
  });

  it('enforces exact chest base probability tables summing to 1.0', () => {
    expect(CHEST_TIER_DROP_TABLES.common_chest.baseProbabilities).toEqual({
      common: 0.6,
      rare: 0.32,
      epic: 0.07,
      legendary: 0.01,
    });
    expect(CHEST_TIER_DROP_TABLES.rare_chest.baseProbabilities).toEqual({
      common: 0.15,
      rare: 0.52,
      epic: 0.26,
      legendary: 0.07,
    });
    expect(CHEST_TIER_DROP_TABLES.royal_chest.baseProbabilities).toEqual({
      common: 0.0,
      rare: 0.2,
      epic: 0.48,
      legendary: 0.32,
    });

    for (const tier of tiers) {
      const probs = CHEST_TIER_DROP_TABLES[tier].baseProbabilities;
      const sum = rarities.reduce((acc, r) => acc + probs[r], 0);
      expect(sum, `Base sum for ${tier}`).toBeCloseTo(1.0, 10);
      for (const r of rarities) {
        expect(probs[r]).toBeGreaterThanOrEqual(0);
        expect(probs[r]).toBeLessThanOrEqual(1);
      }
    }
  });

  it('ensures all 9 adjusted (ChestTier × QualityGrade) probability tables sum to 1.0', () => {
    for (const tier of tiers) {
      const distS = getAdjustedChestRarityTable(tier, 'S');
      const distA = getAdjustedChestRarityTable(tier, 'A');
      const distB = getAdjustedChestRarityTable(tier, 'B');

      for (const grade of grades) {
        const dist = getAdjustedChestRarityTable(tier, grade);
        const sum = rarities.reduce((acc, r) => acc + dist[r], 0);
        expect(sum, `${tier} @ Grade ${grade} sum`).toBeCloseTo(1.0, 10);
        for (const r of rarities) {
          expect(dist[r], `${tier} @ Grade ${grade} [${r}]`).toBeGreaterThanOrEqual(0);
          expect(dist[r], `${tier} @ Grade ${grade} [${r}]`).toBeLessThanOrEqual(1);
        }
      }

      // Grade S must strictly increase high-rarity (epic + legendary) odds over A, and B must lower them.
      expect(distS.epic + distS.legendary).toBeGreaterThan(distA.epic + distA.legendary);
      expect(distB.epic + distB.legendary).toBeLessThan(distA.epic + distA.legendary);
    }
  });

  it('enforces chest integrity rules, grade thresholds, and KP/RF reward rules', () => {
    expect(CHEST_INTEGRITY_RULES.initialIntegrity).toBe(100);
    expect(CHEST_INTEGRITY_RULES.minIntegrity).toBe(20);
    expect(CHEST_INTEGRITY_RULES.clayShellRadiusM).toBe(1.2);
    expect(CHEST_INTEGRITY_RULES.firstPickaxeHitDamage).toBe(0);
    expect(CHEST_INTEGRITY_RULES.subsequentPickaxeHitDamage).toBe(20);
    expect(CHEST_INTEGRITY_RULES.bombDamageRadiusM).toBe(3.5);
    expect(CHEST_INTEGRITY_RULES.bombHitDamage).toBe(40);

    expect(getQualityGrade(100)).toBe('S');
    expect(getQualityGrade(90)).toBe('S');
    expect(getQualityGrade(89)).toBe('A');
    expect(getQualityGrade(60)).toBe('A');
    expect(getQualityGrade(59)).toBe('B');
    expect(getQualityGrade(20)).toBe('B');

    expect(QUALITY_GRADE_RULES.S.kpMultiplier).toBe(1.0);
    expect(QUALITY_GRADE_RULES.A.kpMultiplier).toBe(0.8);
    expect(QUALITY_GRADE_RULES.B.kpMultiplier).toBe(0.5);

    expect(RARITY_REWARDS.common).toMatchObject({ baseKp: 25, duplicateRf: 120 });
    expect(RARITY_REWARDS.rare).toMatchObject({ baseKp: 50, duplicateRf: 260 });
    expect(RARITY_REWARDS.epic).toMatchObject({ baseKp: 95, duplicateRf: 520 });
    expect(RARITY_REWARDS.legendary).toMatchObject({ baseKp: 180, duplicateRf: 1100 });

    expect(calcArtifactKp(180, 'S')).toBe(180);
    expect(calcArtifactKp(180, 'A')).toBe(144);
    expect(calcArtifactKp(180, 'B')).toBe(90);
    expect(calcGradeUpgradeKpDelta(180, 'B', 'S')).toBe(90);
    expect(calcGradeUpgradeKpDelta(180, 'S', 'A')).toBe(0);
  });
});

describe('GeoVault M0 — Chapters, 24 Artifacts & 18 Lore Quizzes (T0.4)', () => {
  it('defines 3 chapters with exact KP thresholds and valid chest counts', () => {
    expect(CHAPTERS).toHaveLength(3);
    expect(CHAPTER_ORDER).toEqual(['dong_son', 'cham_pa', 'imperial_citadel']);

    expect(CHAPTERS_BY_ID.dong_son.unlockKp).toBe(0);
    expect(CHAPTERS_BY_ID.cham_pa.unlockKp).toBe(350);
    expect(CHAPTERS_BY_ID.imperial_citadel.unlockKp).toBe(900);

    expect(isChapterUnlockable('dong_son', 0)).toBe(true);
    expect(isChapterUnlockable('cham_pa', 349)).toBe(false);
    expect(isChapterUnlockable('cham_pa', 350)).toBe(true);
    expect(isChapterUnlockable('imperial_citadel', 899)).toBe(false);
    expect(isChapterUnlockable('imperial_citadel', 900)).toBe(true);

    for (const chapter of CHAPTERS) {
      const totalChests =
        chapter.depthConfig.chestCounts.common_chest +
        chapter.depthConfig.chestCounts.rare_chest +
        chapter.depthConfig.chestCounts.royal_chest;
      expect(totalChests).toBeGreaterThanOrEqual(14);
      expect(totalChests).toBeLessThanOrEqual(18);
      expect(chapter.depthConfig.minChestSpacingM).toBeGreaterThanOrEqual(8);
    }
  });

  it('contains exactly 24 unique artifacts (8 per chapter) with valid metadata & rarity distribution', () => {
    expect(ARTIFACTS).toHaveLength(24);

    const uniqueIds = new Set(ARTIFACTS.map((a) => a.id));
    const uniqueMeshKinds = new Set(ARTIFACTS.map((a) => a.meshKind));
    expect(uniqueIds.size).toBe(24);
    expect(uniqueMeshKinds.size).toBe(24);
    expect(Object.keys(ARTIFACTS_BY_ID)).toHaveLength(24);

    const expectedRarityCounts: Record<ChapterId, Record<ArtifactRarity, number>> = {
      dong_son: { legendary: 1, epic: 2, rare: 3, common: 2 },
      cham_pa: { legendary: 2, epic: 2, rare: 2, common: 2 },
      imperial_citadel: { legendary: 2, epic: 2, rare: 2, common: 2 },
    };

    for (const chapterId of CHAPTER_ORDER) {
      const list = ARTIFACTS_BY_CHAPTER[chapterId];
      expect(list, `Chapter ${chapterId} artifact count`).toHaveLength(8);

      const counts: Record<ArtifactRarity, number> = {
        common: 0,
        rare: 0,
        epic: 0,
        legendary: 0,
      };
      for (const art of list) {
        counts[art.rarity]++;
        expect(CHAPTERS_BY_ID[art.chapterId]).toBeDefined();
        expect(art.nameVi.trim().length).toBeGreaterThan(2);
        expect(art.eraVi.trim().length).toBeGreaterThan(5);
        expect(art.materialVi.trim().length).toBeGreaterThan(5);
        expect(art.summaryVi.trim().length).toBeGreaterThan(80);
        expect(art.baseKp).toBe(RARITY_REWARDS[art.rarity].baseKp);
        expect(art.duplicateRf).toBe(RARITY_REWARDS[art.rarity].duplicateRf);
      }
      expect(counts).toEqual(expectedRarityCounts[chapterId]);
    }
  });

  it('contains exactly 18 unique lore quizzes (6 per chapter) with valid answers & KP rewards', () => {
    expect(LORE_QUIZZES).toHaveLength(18);

    const uniqueIds = new Set(LORE_QUIZZES.map((q) => q.id));
    expect(uniqueIds.size).toBe(18);

    for (const chapterId of CHAPTER_ORDER) {
      const quizzes = LORE_QUIZZES_BY_CHAPTER[chapterId];
      expect(quizzes, `Chapter ${chapterId} quiz count`).toHaveLength(6);

      for (const quiz of quizzes) {
        expect(CHAPTERS_BY_ID[quiz.chapterId]).toBeDefined();
        expect(quiz.titleVi.trim().length).toBeGreaterThan(3);
        expect(quiz.loreExcerptVi.trim().length).toBeGreaterThan(20);
        expect(quiz.questionVi.trim().length).toBeGreaterThan(10);
        expect(quiz.optionsVi).toHaveLength(4);
        for (const opt of quiz.optionsVi) {
          expect(opt.trim().length).toBeGreaterThan(1);
        }
        expect(Number.isInteger(quiz.correctIndex)).toBe(true);
        expect(quiz.correctIndex).toBeGreaterThanOrEqual(0);
        expect(quiz.correctIndex).toBeLessThan(quiz.optionsVi.length);
        expect(quiz.explanationVi.trim().length).toBeGreaterThan(15);
        expect(quiz.kpReward).toBeGreaterThan(0);
      }
    }
  });
});
