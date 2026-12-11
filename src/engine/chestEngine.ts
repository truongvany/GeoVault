/**
 * T2.2 — Chest Integrity, Safety Buffer, Trowel & Brush Extraction & Unboxing Engine.
 * Track A Pure TypeScript: ZERO Three.js, ZERO DOM.
 */

import { getArtifactsByChapter, getArtifactsByChapterAndRarity } from '../data/artifacts';
import {
  calcArtifactKp,
  calcGradeUpgradeKpDelta,
  CHEST_INTEGRITY_RULES,
  compareQualityGrade,
  getAdjustedChestRarityTable,
  getQualityGrade,
} from '../data/dropTables';
import { getTrowelTier } from '../data/equipment';
import type {
  ArtifactDef,
  ArtifactRarity,
  BuriedChest,
  ChapterId,
  EquipmentLevel,
  MuseumEntry,
  QualityGrade,
  UnopenedChestItem,
  Vec3Tuple,
  WorldOp,
} from '../types/game';
import type { Rng } from './prng';
import { recomputeLightAround } from './voxelLighting';
import type { VoxelWorld } from './voxelWorld';

export interface ChestHitResult {
  event: 'already_extracted' | 'buffer_triggered' | 'damaged';
  chestId: string;
  integrity: number;
  integrityDelta: number;
  bufferTriggered: boolean;
}

export interface TrowelCleanResult {
  status: 'already_extracted' | 'cleaning' | 'bag_full' | 'extracted';
  chestId: string;
  clayRemaining: number;
  progress: number;
  extractedItem: UnopenedChestItem | null;
  affectedChunks: number[];
  worldOp: WorldOp | null;
}

export type UnboxOutcomeKind = 'new' | 'grade_upgrade' | 'duplicate_rf';

export interface UnboxResult {
  chestItem: UnopenedChestItem;
  rolledRarity: ArtifactRarity;
  artifact: ArtifactDef;
  grade: QualityGrade;
  outcome: UnboxOutcomeKind;
  previousGrade: QualityGrade | null;
  kpGained: number;
  rfGained: number;
  updatedEntry: MuseumEntry;
}

const RARITY_ORDER: readonly ArtifactRarity[] = ['common', 'rare', 'epic', 'legendary'] as const;

let fallbackUidCounter = 0;

/**
 * Handles a pickaxe hit on a BuriedChest's preservation_clay shell (spec.md §3.2).
 * - 1st hit: sets bufferTriggered = true with 0 integrity loss.
 * - Subsequent hits: subtracts 20% integrity down to the 20% floor.
 */
export function applyPickaxeHitToChest(chest: BuriedChest): ChestHitResult {
  if (chest.extracted) {
    return {
      event: 'already_extracted',
      chestId: chest.id,
      integrity: chest.integrity,
      integrityDelta: 0,
      bufferTriggered: chest.bufferTriggered,
    };
  }

  if (!chest.bufferTriggered) {
    chest.bufferTriggered = true;
    const prev = chest.integrity;
    const dmg = CHEST_INTEGRITY_RULES.firstPickaxeHitDamage; // 0
    if (dmg > 0) {
      chest.integrity = Math.max(CHEST_INTEGRITY_RULES.minIntegrity, prev - dmg);
    }
    return {
      event: 'buffer_triggered',
      chestId: chest.id,
      integrity: chest.integrity,
      integrityDelta: chest.integrity - prev,
      bufferTriggered: true,
    };
  }

  const prev = chest.integrity;
  const next = Math.max(
    CHEST_INTEGRITY_RULES.minIntegrity,
    prev - CHEST_INTEGRITY_RULES.subsequentPickaxeHitDamage,
  );
  chest.integrity = next;

  return {
    event: 'damaged',
    chestId: chest.id,
    integrity: next,
    integrityDelta: next - prev,
    bufferTriggered: true,
  };
}

/**
 * Handles blast damage from a bomb detonating within <= 3.5m of a BuriedChest (spec.md §3.2).
 * Bypasses the pickaxe buffer and subtracts 40% integrity down to the 20% floor.
 */
export function applyBlastDamageToChest(chest: BuriedChest): ChestHitResult {
  if (chest.extracted) {
    return {
      event: 'already_extracted',
      chestId: chest.id,
      integrity: chest.integrity,
      integrityDelta: 0,
      bufferTriggered: chest.bufferTriggered,
    };
  }

  chest.bufferTriggered = true;
  const prev = chest.integrity;
  const next = Math.max(
    CHEST_INTEGRITY_RULES.minIntegrity,
    prev - CHEST_INTEGRITY_RULES.bombHitDamage,
  );
  chest.integrity = next;

  return {
    event: 'damaged',
    chestId: chest.id,
    integrity: next,
    integrityDelta: next - prev,
    bufferTriggered: true,
  };
}

/**
 * Continuously cleans preservation_clay with Trowel & Brush ([2]).
 * When clayRemaining reaches 0:
 * - If bag is full, holds chest safely unextracted and returns 'bag_full'.
 * - Otherwise marks chest extracted, carves physical clay shell, updates voxel light,
 *   and returns the UnopenedChestItem graded S/A/B from chest.integrity.
 */
export function tickTrowelClean(params: {
  chest: BuriedChest;
  dt: number;
  trowelLevel: EquipmentLevel;
  currentBagCount: number;
  bagCapacity: number;
  chapterId: ChapterId;
  world: VoxelWorld;
  illuminators: ReadonlyArray<{ position: Vec3Tuple; lightLevel?: number }>;
  uidFactory?: () => string;
}): TrowelCleanResult {
  const {
    chest,
    dt,
    trowelLevel,
    currentBagCount,
    bagCapacity,
    chapterId,
    world,
    illuminators,
    uidFactory,
  } = params;

  if (chest.extracted) {
    return {
      status: 'already_extracted',
      chestId: chest.id,
      clayRemaining: 0,
      progress: 1,
      extractedItem: null,
      affectedChunks: [],
      worldOp: null,
    };
  }

  const cleanSec = getTrowelTier(trowelLevel).cleanSec;
  const safeDt = dt > 0 ? dt : 0;
  const deltaClay = (CHEST_INTEGRITY_RULES.initialClay / cleanSec) * safeDt;
  chest.clayRemaining = Math.max(0, chest.clayRemaining - deltaClay);

  const progress = Math.max(
    0,
    Math.min(1, 1 - chest.clayRemaining / CHEST_INTEGRITY_RULES.initialClay),
  );

  if (chest.clayRemaining > 1e-6) {
    return {
      status: 'cleaning',
      chestId: chest.id,
      clayRemaining: chest.clayRemaining,
      progress,
      extractedItem: null,
      affectedChunks: [],
      worldOp: {
        type: 'chest_clean',
        chestId: chest.id,
        deltaClay,
      },
    };
  }

  chest.clayRemaining = 0;

  if (currentBagCount >= bagCapacity) {
    return {
      status: 'bag_full',
      chestId: chest.id,
      clayRemaining: 0,
      progress: 1,
      extractedItem: null,
      affectedChunks: [],
      worldOp: null,
    };
  }

  chest.extracted = true;

  const [px, py, pz] = chest.position;
  const carveRadius = CHEST_INTEGRITY_RULES.clayShellRadiusM + 0.15;
  const carveRes = world.carveSphere(px, py, pz, carveRadius, 4, { excludeClay: false });
  const lightChunks = recomputeLightAround(world, px, py, pz, carveRadius, illuminators);

  const mergedChunks = new Set<number>(carveRes.affectedChunks);
  for (let i = 0; i < lightChunks.length; i++) {
    mergedChunks.add(lightChunks[i]);
  }

  const grade: QualityGrade = getQualityGrade(chest.integrity);
  const uid = uidFactory
    ? uidFactory()
    : `chest_${chest.id}_${Date.now()}_${++fallbackUidCounter}`;

  const extractedItem: UnopenedChestItem = {
    uid,
    chapterId,
    tier: chest.tier,
    integrity: chest.integrity,
    grade,
  };

  return {
    status: 'extracted',
    chestId: chest.id,
    clayRemaining: 0,
    progress: 1,
    extractedItem,
    affectedChunks: Array.from(mergedChunks),
    worldOp: {
      type: 'chest_extracted',
      chestId: chest.id,
      tier: chest.tier,
      integrity: chest.integrity,
      grade,
    },
  };
}

function rollRarityFromDistribution(
  probs: Record<ArtifactRarity, number>,
  rng: Rng,
): ArtifactRarity {
  const r = rng();
  let cumulative = 0;
  let lastNonZero: ArtifactRarity = 'common';

  for (let i = 0; i < RARITY_ORDER.length; i++) {
    const rarity = RARITY_ORDER[i];
    const weight = probs[rarity];
    if (weight > 0) {
      lastNonZero = rarity;
      cumulative += weight;
      if (r < cumulative) {
        return rarity;
      }
    }
  }

  return lastNonZero;
}

/**
 * Opens an UnopenedChestItem at the Base Camp Appraisal Desk (spec.md §3.2):
 * 1. Rolls rarity via getAdjustedChestRarityTable(tier, grade)
 * 2. Selects a chapter artifact of that rarity
 * 3. Resolves 3 museum branches: new (+KP), higher-grade upgrade (+KP delta), or duplicate (+RF)
 */
export function openChest(
  chestItem: UnopenedChestItem,
  museum: Readonly<Record<string, MuseumEntry>>,
  rng: Rng,
  nowMs = Date.now(),
): UnboxResult {
  const probs = getAdjustedChestRarityTable(chestItem.tier, chestItem.grade);
  const rolledRarity = rollRarityFromDistribution(probs, rng);

  let pool = getArtifactsByChapterAndRarity(chestItem.chapterId, rolledRarity);
  if (pool.length === 0) {
    pool = getArtifactsByChapter(chestItem.chapterId);
  }

  const pickedIndex = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  const artifact: ArtifactDef = pool[pickedIndex];
  const existing = museum[artifact.id];

  if (!existing) {
    const kpGained = calcArtifactKp(artifact.baseKp, chestItem.grade);
    const updatedEntry: MuseumEntry = {
      artifactId: artifact.id,
      bestGrade: chestItem.grade,
      discoveredCount: 1,
      firstFoundAt: nowMs,
    };

    return {
      chestItem,
      rolledRarity,
      artifact,
      grade: chestItem.grade,
      outcome: 'new',
      previousGrade: null,
      kpGained,
      rfGained: 0,
      updatedEntry,
    };
  }

  if (compareQualityGrade(chestItem.grade, existing.bestGrade) > 0) {
    const kpGained = calcGradeUpgradeKpDelta(
      artifact.baseKp,
      existing.bestGrade,
      chestItem.grade,
    );
    const updatedEntry: MuseumEntry = {
      ...existing,
      bestGrade: chestItem.grade,
      discoveredCount: existing.discoveredCount + 1,
    };

    return {
      chestItem,
      rolledRarity,
      artifact,
      grade: chestItem.grade,
      outcome: 'grade_upgrade',
      previousGrade: existing.bestGrade,
      kpGained,
      rfGained: 0,
      updatedEntry,
    };
  }

  const updatedEntry: MuseumEntry = {
    ...existing,
    discoveredCount: existing.discoveredCount + 1,
  };

  return {
    chestItem,
    rolledRarity,
    artifact,
    grade: chestItem.grade,
    outcome: 'duplicate_rf',
    previousGrade: existing.bestGrade,
    kpGained: 0,
    rfGained: artifact.duplicateRf,
    updatedEntry,
  };
}
