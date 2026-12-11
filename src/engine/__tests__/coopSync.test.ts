/**
 * T5.4 — Co-op Deterministic WorldOp Convergence, Instanced Chest Loot Overflow & Cloud Save Merge Tests.
 */

import { describe, expect, it } from 'vitest';
import { WorldRuntime } from '../../store/worldRuntime';
import { createDefaultProgress, useGameStore } from '../../store/useGameStore';
import type { WorldOp } from '../../types/game';

describe('T5.4 — Co-op Sync, Instanced Chest Loot & Cloud Save Merge', () => {
  it('converges two independent WorldRuntimes bit-identically when replaying WorldOps in any carve order', () => {
    const runtimeA = new WorldRuntime();
    const runtimeB = new WorldRuntime();
    runtimeA.initSite('dong_son', 424242);
    runtimeB.initSite('dong_son', 424242);

    const ops: WorldOp[] = [
      { seq: 1, type: 'carve', x: 32, y: 38, z: 32, radius: 1.4, maxRecLv: 3 },
      { seq: 2, type: 'carve', x: 33.2, y: 37.5, z: 32.4, radius: 1.3, maxRecLv: 3 },
      {
        seq: 3,
        type: 'place_illuminator',
        illuminator: {
          id: 'il_1',
          position: [32, 38, 32],
          normal: [0, 1, 0],
          lightLevel: 14,
          radiusM: 7,
          placedAt: 1700000000000,
        },
      },
      {
        seq: 4,
        type: 'place_ladder',
        ladder: {
          id: 'lad_1',
          position: [32, 37, 31],
          normal: [0, 0, 1],
          heightM: 3.0,
          placedAt: 1700000000000,
        },
      },
    ];

    // Runtime A applies ops 1..4 in order
    for (const op of ops) {
      runtimeA.applyWorldOp(op);
    }
    // Runtime B applies carve ops in reversed order (2 before 1), then illuminator & ladder
    runtimeB.applyWorldOp(ops[1]);
    runtimeB.applyWorldOp(ops[0]);
    runtimeB.applyWorldOp(ops[2]);
    runtimeB.applyWorldOp(ops[3]);

    // Density arrays must converge bit-identically!
    expect(runtimeA.voxelWorld.density.length).toBe(runtimeB.voxelWorld.density.length);
    for (let i = 0; i < runtimeA.voxelWorld.density.length; i++) {
      if (runtimeA.voxelWorld.density[i] !== runtimeB.voxelWorld.density[i]) {
        throw new Error(`Density mismatch at voxel index ${i}`);
      }
    }
    expect(runtimeA.placedIlluminators).toHaveLength(1);
    expect(runtimeB.placedIlluminators).toHaveLength(1);
    expect(runtimeA.placedLadders).toHaveLength(1);
    expect(runtimeB.placedLadders).toHaveLength(1);
  });

  it('queues Instanced Chest Loot into pendingCampChests when bag is full and promotes on unbox', () => {
    useGameStore.getState().resetProgress(1001);
    const store = useGameStore.getState();

    // Fill Lv.1 backpack (3 slots)
    for (let i = 0; i < 3; i++) {
      const res = store.receiveInstancedChestAward(
        {
          uid: `coop_c_${i}`,
          chapterId: 'dong_son',
          tier: 'common_chest',
          integrity: 100,
          grade: 'S',
        },
        'Đồng Đội A',
      );
      expect(res.queuedToCamp).toBe(false);
    }

    // 4th chest overflows cleanly to pendingCampChests (zero lost loot!)
    const overflow = useGameStore.getState().receiveInstancedChestAward(
      {
        uid: 'coop_c_overflow',
        chapterId: 'dong_son',
        tier: 'rare_chest',
        integrity: 96,
        grade: 'S',
      },
      'Đồng Đội B',
    );
    expect(overflow.queuedToCamp).toBe(true);
    expect(useGameStore.getState().chestBag).toHaveLength(3);
    expect(useGameStore.getState().pendingCampChests).toHaveLength(1);

    // Unboxing 1 chest auto-promotes the overflow chest into chestBag
    const unbox = useGameStore.getState().openNextChest();
    expect(unbox).not.toBeNull();
    expect(useGameStore.getState().chestBag).toHaveLength(3);
    expect(useGameStore.getState().pendingCampChests).toHaveLength(0);
    expect(useGameStore.getState().chestBag.some((c) => c.uid === 'coop_c_overflow')).toBe(true);
  });

  it('safely merges Cloud Save 409 Conflict keeping higher RF/KP and best Museum grades', () => {
    useGameStore.getState().resetProgress(1001);
    useGameStore.getState().addRewards(400, 120);

    const serverSnapshot = createDefaultProgress(1001);
    serverSnapshot.rf = 250;
    serverSnapshot.kp = 380;
    serverSnapshot.unlockedChapters = ['dong_son', 'cham_pa'];
    serverSnapshot.museum = {
      ds_01_trong_dong_ngoc_lu: {
        artifactId: 'ds_01_trong_dong_ngoc_lu',
        bestGrade: 'S',
        discoveredCount: 2,
        firstFoundAt: 1700000000000,
      },
    };

    useGameStore.getState().applyCloudProgress(serverSnapshot);
    const merged = useGameStore.getState();

    expect(merged.rf).toBe(400); // Kept higher local RF
    expect(merged.kp).toBe(380); // Kept higher server KP
    expect(merged.unlockedChapters).toContain('cham_pa');
    expect(merged.museum['ds_01_trong_dong_ngoc_lu']?.bestGrade).toBe('S');
  });
});
