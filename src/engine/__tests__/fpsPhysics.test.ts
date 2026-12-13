import { describe, expect, it } from 'vitest';
import type { PlacedLadder } from '../../types/game';
import {
  collidesCapsule,
  createInitialPhysicsState,
  PLAYER_RADIUS,
  stepFpsPhysics,
  type PlayerMoveInput,
} from '../fpsPhysics';
import { generateSite } from '../siteGenerator';
import { VoxelWorld, WORLD_D, WORLD_W } from '../voxelWorld';

const IDLE_INPUT: PlayerMoveInput = {
  forward: 0,
  right: 0,
  jump: false,
  sprint: false,
  holdingTrowel: false,
  recallHeld: false,
};

function makeFlatFloorWorld(floorY: number): VoxelWorld {
  const world = new VoxelWorld('dong_son', 1, floorY);
  for (let z = 0; z < WORLD_D; z++) {
    for (let x = 0; x < WORLD_W; x++) {
      for (let y = 0; y <= floorY; y++) {
        const d = Math.max(0, Math.min(1, floorY - y + 0.5));
        world.setVoxel(x, y, z, d, y <= 1 ? 'bedrock' : 'rammed_earth');
      }
    }
  }
  return world;
}

describe('T1.6 — FPS Smooth-Voxel Physics, Auto-Step & Ladders (fpsPhysics.ts)', () => {
  it('applies gravity and lands cleanly on solid floor without falling through', () => {
    const world = makeFlatFloorWorld(20);
    const spawn: [number, number, number] = [32, 22.5, 32];
    let state = createInitialPhysicsState(spawn);
    let maxImpact = 0;

    for (let i = 0; i < 60; i++) {
      const res = stepFpsPhysics(state, IDLE_INPUT, 1 / 60, world, [], spawn);
      state = res.state;
      if (res.landedImpactSpeed > maxImpact) maxImpact = res.landedImpactSpeed;
    }

    expect(state.grounded).toBe(true);
    expect(maxImpact).toBeGreaterThan(2.0);
    expect(state.position[1]).toBeGreaterThanOrEqual(19.95);
    expect(state.position[1]).toBeLessThanOrEqual(20.15);
    expect(collidesCapsule(world, state.position[0], state.position[1], state.position[2])).toBe(
      false,
    );
  });

  it('blocks walking through solid vertical rock walls', () => {
    const world = makeFlatFloorWorld(20);
    // Build solid vertical wall at z >= 36 from y=21..26
    for (let z = 36; z <= 40; z++) {
      for (let y = 21; y <= 26; y++) {
        for (let x = 26; x <= 38; x++) {
          world.setVoxel(x, y, z, 1.0, 'ancient_limestone');
        }
      }
    }

    const spawn: [number, number, number] = [32, 20.1, 33];
    let state = createInitialPhysicsState(spawn);
    state.yaw = Math.PI; // Facing +Z

    // Settle on floor first
    for (let i = 0; i < 10; i++) {
      state = stepFpsPhysics(state, IDLE_INPUT, 1 / 60, world, [], spawn).state;
    }

    // Walk forward into the wall for 1.5s
    for (let i = 0; i < 90; i++) {
      state = stepFpsPhysics(
        state,
        { ...IDLE_INPUT, forward: 1 },
        1 / 60,
        world,
        [],
        spawn,
      ).state;
    }

    // Wall iso-surface is at z = 35.5, so player center must stop outside 35.5 - PLAYER_RADIUS
    expect(state.position[2]).toBeLessThan(35.5 - PLAYER_RADIUS + 0.05);
  });

  it('auto-steps smoothly over 0.5m ledges (<= 0.6m) while blocking 1.2m ledges', () => {
    // Case A: 0.5m step at z >= 35 (surface transitions smoothly from y=20.0 to y=20.5)
    const stepWorld = makeFlatFloorWorld(20);
    for (let z = 35; z <= 42; z++) {
      for (let x = 28; x <= 36; x++) {
        for (let y = 0; y <= 22; y++) {
          const d = Math.max(0, Math.min(1, 20.5 - y + 0.5));
          stepWorld.setVoxel(x, y, z, d, y <= 1 ? 'bedrock' : 'rammed_earth');
        }
      }
    }

    const spawn: [number, number, number] = [32, 20.1, 33];
    let stateA = createInitialPhysicsState(spawn);
    stateA.yaw = Math.PI; // +Z

    for (let i = 0; i < 10; i++) {
      stateA = stepFpsPhysics(stateA, IDLE_INPUT, 1 / 60, stepWorld, [], spawn).state;
    }
    const startY = stateA.position[1];

    for (let i = 0; i < 60; i++) {
      stateA = stepFpsPhysics(
        stateA,
        { ...IDLE_INPUT, forward: 1 },
        1 / 60,
        stepWorld,
        [],
        spawn,
      ).state;
    }

    expect(stateA.position[2]).toBeGreaterThan(36.0);
    expect(stateA.position[1] - startY).toBeGreaterThan(0.4);
    expect(stateA.position[1] - startY).toBeLessThan(0.65);

    // Case B: 1.2m step at z >= 35 -> must block without jumping
    const highWallWorld = makeFlatFloorWorld(20);
    for (let z = 35; z <= 42; z++) {
      for (let x = 28; x <= 36; x++) {
        for (let y = 0; y <= 23; y++) {
          const d = Math.max(0, Math.min(1, 21.2 - y + 0.5));
          highWallWorld.setVoxel(x, y, z, d, y <= 1 ? 'bedrock' : 'rammed_earth');
        }
      }
    }

    let stateB = createInitialPhysicsState(spawn);
    stateB.yaw = Math.PI;
    for (let i = 0; i < 10; i++) {
      stateB = stepFpsPhysics(stateB, IDLE_INPUT, 1 / 60, highWallWorld, [], spawn).state;
    }
    for (let i = 0; i < 60; i++) {
      stateB = stepFpsPhysics(
        stateB,
        { ...IDLE_INPUT, forward: 1 },
        1 / 60,
        highWallWorld,
        [],
        spawn,
      ).state;
    }

    expect(stateB.position[2]).toBeLessThan(35.0);
  });

  it('walks smoothly from South foothill spawn up onto the broad mountain slope AND back down', () => {
    const site = generateSite('dong_son', 1001);
    let state = createInitialPhysicsState(site.spawnPoint);
    state.yaw = 0; // Facing North (-Z) straight toward the broad mountain slope

    // Settle on South foothill landing pad
    for (let i = 0; i < 20; i++) {
      state = stepFpsPhysics(state, IDLE_INPUT, 1 / 60, site.world, [], site.spawnPoint).state;
    }
    const startY = state.position[1];
    const startZ = state.position[2];
    expect(state.grounded).toBe(true);

    // Walk North up the gentle lower mountain slope (~4s)
    for (let i = 0; i < 240; i++) {
      state = stepFpsPhysics(
        state,
        { ...IDLE_INPUT, forward: 1 },
        1 / 60,
        site.world,
        [],
        site.spawnPoint,
      ).state;
    }
    expect(startZ - state.position[2]).toBeGreaterThan(7.5);
    expect(state.position[1]).toBeGreaterThan(startY + 1.0);

    // Turn around and walk South (+Z) back down to the foothill landing pad
    state.yaw = Math.PI;
    for (let i = 0; i < 260; i++) {
      state = stepFpsPhysics(
        state,
        { ...IDLE_INPUT, forward: 1 },
        1 / 60,
        site.world,
        [],
        site.spawnPoint,
      ).state;
    }
    expect(state.position[2]).toBeGreaterThan(52.0);
    expect(state.position[1]).toBeLessThan(site.surfaceY + 1.2);
  });

  it('attaches to PlacedLadder (heightM = 3.0m) and climbs up and down smoothly', () => {
    const world = makeFlatFloorWorld(20);
    // Solid shaft wall behind ladder at z >= 34
    for (let z = 34; z <= 38; z++) {
      for (let y = 21; y <= 26; y++) {
        for (let x = 28; x <= 36; x++) {
          world.setVoxel(x, y, z, 1.0, 'ancient_limestone');
        }
      }
    }

    const ladder: PlacedLadder = {
      id: 'lad_1',
      position: [32, 20.1, 33.1],
      normal: [0, 0, -1],
      heightM: 3.0,
      placedAt: 0,
    };

    const spawn: [number, number, number] = [32, 20.1, 33.0];
    let state = createInitialPhysicsState(spawn);
    const startY = state.position[1];

    // Climb up for 0.85s (3.2 m/s * 0.85s ≈ 2.72m)
    for (let i = 0; i < 51; i++) {
      state = stepFpsPhysics(
        state,
        { ...IDLE_INPUT, forward: 1 },
        1 / 60,
        world,
        [ladder],
        spawn,
      ).state;
    }

    expect(state.onLadder).toBe(true);
    expect(state.activeLadderId).toBe('lad_1');
    const peakY = state.position[1];
    expect(peakY - startY).toBeGreaterThan(2.2);

    // Climb down for 0.5s
    for (let i = 0; i < 30; i++) {
      state = stepFpsPhysics(
        state,
        { ...IDLE_INPUT, forward: -1 },
        1 / 60,
        world,
        [ladder],
        spawn,
      ).state;
    }
    expect(state.position[1]).toBeLessThan(peakY - 1.2);
  });

  it('handles [H] 1.5s emergency recall to camp spawn and resets on early release', () => {
    const world = makeFlatFloorWorld(20);
    const spawn: [number, number, number] = [32, 21.0, 22];
    let state = createInitialPhysicsState([32, 20.2, 45]);

    // Hold H for 1.0s (20 ticks of 0.05s) -> not recalled yet
    let lastProgress = 0;
    for (let i = 0; i < 20; i++) {
      const res = stepFpsPhysics(
        state,
        { ...IDLE_INPUT, recallHeld: true },
        0.05,
        world,
        [],
        spawn,
      );
      state = res.state;
      expect(res.recalledToCamp).toBe(false);
      lastProgress = res.recallProgress;
    }
    expect(lastProgress).toBeCloseTo(1.0 / 1.5, 2);

    // Early release resets recallHoldTime to 0
    const releaseRes = stepFpsPhysics(state, IDLE_INPUT, 0.05, world, [], spawn);
    state = releaseRes.state;
    expect(state.recallHoldTime).toBe(0);
    expect(releaseRes.recallProgress).toBe(0);

    // Hold full 1.5s -> teleports to spawnPoint
    let recalled = false;
    for (let i = 0; i < 32; i++) {
      const res = stepFpsPhysics(
        state,
        { ...IDLE_INPUT, recallHeld: true },
        0.05,
        world,
        [],
        spawn,
      );
      state = res.state;
      if (res.recalledToCamp) {
        recalled = true;
        break;
      }
    }

    expect(recalled).toBe(true);
    expect(state.position).toEqual(spawn);
    expect(state.velocity).toEqual([0, 0, 0]);
    expect(state.recallHoldTime).toBe(0);
  });
});
