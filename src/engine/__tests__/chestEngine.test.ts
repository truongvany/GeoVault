import { describe, expect, it } from 'vitest';
import { getArtifactById } from '../../data/artifacts';
import { STRATUM_NUMERIC_ID } from '../../data/strata';
import type { BuriedChest, MuseumEntry, UnopenedChestItem } from '../../types/game';
import {
  applyBlastDamageToChest,
  applyPickaxeHitToChest,
  openChest,
  tickTrowelClean,
} from '../chestEngine';
import { mulberry32 } from '../prng';
import { voxelIndex, VoxelWorld } from '../voxelWorld';

function makeChest(id = 'chest_1', tier: BuriedChest['tier'] = 'common_chest'): BuriedChest {
  return {
    id,
    tier,
    position: [20, 20, 20],
    clayRemaining: 100,
    integrity: 100,
    bufferTriggered: false,
    extracted: false,
  };
}

describe('T2.2 — Chest Integrity, Buffer, Trowel & Unboxing Engine (chestEngine.ts)', () => {
  it('enforces Buffer 1st hit = 0 damage and subsequent pickaxe hits -20% floored at 20%', () => {
    const chest = makeChest();

    // Hit 1: Buffer triggers with 0 damage
    const h1 = applyPickaxeHitToChest(chest);
    expect(h1.event).toBe('buffer_triggered');
    expect(h1.bufferTriggered).toBe(true);
    expect(h1.integrity).toBe(100);
    expect(h1.integrityDelta).toBe(0);

    // Hits 2..5: 80 -> 60 -> 40 -> 20
    expect(applyPickaxeHitToChest(chest).integrity).toBe(80);
    expect(applyPickaxeHitToChest(chest).integrity).toBe(60);
    expect(applyPickaxeHitToChest(chest).integrity).toBe(40);
    const h5 = applyPickaxeHitToChest(chest);
    expect(h5.integrity).toBe(20);
    expect(h5.integrityDelta).toBe(-20);

    // Hit 6: stays strictly at floor 20%
    const h6 = applyPickaxeHitToChest(chest);
    expect(h6.integrity).toBe(20);
    expect(h6.integrityDelta).toBe(0);

    // Blast damage bypasses buffer (-40%, floor 20%)
    const chest2 = makeChest('chest_2', 'rare_chest');
    const b1 = applyBlastDamageToChest(chest2);
    expect(b1.bufferTriggered).toBe(true);
    expect(b1.integrity).toBe(60);
    expect(b1.integrityDelta).toBe(-40);
    expect(applyBlastDamageToChest(chest2).integrity).toBe(20);
    expect(applyBlastDamageToChest(chest2).integrity).toBe(20);
  });

  it('cleans preservation_clay with Trowel & Brush, guards bag_full, and extracts Grade S/A/B items', () => {
    const world = new VoxelWorld();
    world.paintSphere(20, 20, 20, 1.2, 'preservation_clay');
    expect(world.material[voxelIndex(20, 20, 20)]).toBe(STRATUM_NUMERIC_ID.preservation_clay);

    const chest = makeChest();

    // Halfway clean at Lv.1 (cleanSec = 3.0s)
    const mid = tickTrowelClean({
      chest,
      dt: 1.5,
      trowelLevel: 1,
      currentBagCount: 0,
      bagCapacity: 3,
      chapterId: 'dong_son',
      world,
      illuminators: [],
    });
    expect(mid.status).toBe('cleaning');
    expect(mid.clayRemaining).toBeCloseTo(50, 4);
    expect(mid.progress).toBeCloseTo(0.5, 4);
    expect(chest.extracted).toBe(false);

    // Finish cleaning while bag is full -> safely holds chest unextracted
    const full = tickTrowelClean({
      chest,
      dt: 1.5,
      trowelLevel: 1,
      currentBagCount: 3,
      bagCapacity: 3,
      chapterId: 'dong_son',
      world,
      illuminators: [],
    });
    expect(full.status).toBe('bag_full');
    expect(full.extractedItem).toBeNull();
    expect(chest.extracted).toBe(false);

    // Retry with open bag slot -> extracted with 100% Integrity Grade S & clay carved out
    const done = tickTrowelClean({
      chest,
      dt: 0.1,
      trowelLevel: 1,
      currentBagCount: 2,
      bagCapacity: 3,
      chapterId: 'dong_son',
      world,
      illuminators: [],
      uidFactory: () => 'uid_test_1',
    });
    expect(done.status).toBe('extracted');
    expect(chest.extracted).toBe(true);
    expect(done.extractedItem).toEqual({
      uid: 'uid_test_1',
      chapterId: 'dong_son',
      tier: 'common_chest',
      integrity: 100,
      grade: 'S',
    });
    expect(done.worldOp?.type).toBe('chest_extracted');
    expect(world.density[voxelIndex(20, 20, 20)]).toBeLessThan(0.5);

    // Grade A & B extraction checks
    const chestA = makeChest('c_a');
    applyPickaxeHitToChest(chestA); // buffer
    applyPickaxeHitToChest(chestA); // 80% -> A
    const resA = tickTrowelClean({
      chest: chestA,
      dt: 5.0,
      trowelLevel: 5,
      currentBagCount: 0,
      bagCapacity: 3,
      chapterId: 'dong_son',
      world,
      illuminators: [],
    });
    expect(resA.extractedItem?.grade).toBe('A');

    const chestB = makeChest('c_b');
    applyBlastDamageToChest(chestB); // 60%
    applyPickaxeHitToChest(chestB); // 40% -> B
    const resB = tickTrowelClean({
      chest: chestB,
      dt: 5.0,
      trowelLevel: 5,
      currentBagCount: 0,
      bagCapacity: 3,
      chapterId: 'dong_son',
      world,
      illuminators: [],
    });
    expect(resB.extractedItem?.grade).toBe('B');
  });

  it('handles all 3 unboxing branches: new (+KP), grade upgrade (+KP delta), and equal/lower duplicate (+RF)', () => {
    // Force legendary roll via constant rng returning 0.99 (and 0 for index)
    const makeScriptedRng = (vals: number[]) => {
      let i = 0;
      return () => vals[i++] ?? 0;
    };

    const royalS: UnopenedChestItem = {
      uid: 'u1',
      chapterId: 'dong_son',
      tier: 'royal_chest',
      integrity: 100,
      grade: 'S',
    };
    const royalB: UnopenedChestItem = {
      uid: 'u2',
      chapterId: 'dong_son',
      tier: 'royal_chest',
      integrity: 40,
      grade: 'B',
    };
    const royalA: UnopenedChestItem = {
      uid: 'u3',
      chapterId: 'dong_son',
      tier: 'royal_chest',
      integrity: 80,
      grade: 'A',
    };

    // Branch 1: New discovery (Grade B on Dong Son Legendary Trống Đồng Ngọc Lũ = 180 * 0.5 = 90 KP)
    const emptyMuseum: Record<string, MuseumEntry> = {};
    const rNew = openChest(royalB, emptyMuseum, makeScriptedRng([0.99, 0]), 1000);
    expect(rNew.rolledRarity).toBe('legendary');
    expect(rNew.artifact.id).toBe('ds_ngoc_lu_drum');
    expect(rNew.outcome).toBe('new');
    expect(rNew.kpGained).toBe(90);
    expect(rNew.rfGained).toBe(0);
    expect(rNew.updatedEntry).toEqual({
      artifactId: 'ds_ngoc_lu_drum',
      bestGrade: 'B',
      discoveredCount: 1,
      firstFoundAt: 1000,
    });

    // Branch 2: Duplicate with HIGHER grade (B -> S on 180 KP Legendary => delta = 180 - 90 = 90 KP)
    const museumWithB: Record<string, MuseumEntry> = {
      [rNew.artifact.id]: rNew.updatedEntry,
    };
    const rUpgrade = openChest(royalS, museumWithB, makeScriptedRng([0.99, 0]), 2000);
    expect(rUpgrade.outcome).toBe('grade_upgrade');
    expect(rUpgrade.previousGrade).toBe('B');
    expect(rUpgrade.kpGained).toBe(90);
    expect(rUpgrade.rfGained).toBe(0);
    expect(rUpgrade.updatedEntry.bestGrade).toBe('S');
    expect(rUpgrade.updatedEntry.discoveredCount).toBe(2);

    // Branch 3: Duplicate with EQUAL or LOWER grade (S -> A => 0 KP, +1100 duplicateRf)
    const museumWithS: Record<string, MuseumEntry> = {
      [rUpgrade.artifact.id]: rUpgrade.updatedEntry,
    };
    const rDupe = openChest(royalA, museumWithS, makeScriptedRng([0.99, 0]), 3000);
    expect(rDupe.outcome).toBe('duplicate_rf');
    expect(rDupe.kpGained).toBe(0);
    expect(rDupe.rfGained).toBe(getArtifactById('ds_ngoc_lu_drum')?.duplicateRf);
    expect(rDupe.rfGained).toBe(1100);
    expect(rDupe.updatedEntry.bestGrade).toBe('S');
    expect(rDupe.updatedEntry.discoveredCount).toBe(3);

    // Sanity check across 200 seeded rolls
    const rng = mulberry32(55);
    for (let i = 0; i < 200; i++) {
      const out = openChest(royalS, {}, rng, 4000);
      expect(out.artifact.chapterId).toBe('dong_son');
      expect(out.kpGained).toBeGreaterThan(0);
    }
  });
});
