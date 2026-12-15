/**
 * T1.6 — FPS Smooth-Voxel Physics, Auto-Step, Ladder State Machine & Emergency Recall [H].
 * Track A Pure TypeScript: ZERO Three.js, ZERO DOM.
 */

import { EMERGENCY_RETREAT_HOLD_SEC } from '../data/equipment';
import type { PlacedLadder, Vec3Tuple } from '../types/game';
import { ISO_LEVEL, VoxelWorld, WORLD_D, WORLD_W } from './voxelWorld';

export const PLAYER_RADIUS = 0.35; // m
export const PLAYER_HEIGHT = 1.70; // m
export const PLAYER_EYE_HEIGHT = 1.52; // m
export const AUTO_STEP_MAX = 0.60; // m (spec.md §1.2)
export const GRAVITY = -20.0; // m/s²
export const JUMP_VELOCITY = 7.2; // m/s
export const WALK_SPEED = 4.6; // m/s
export const SPRINT_SPEED = 6.2; // m/s
export const SLOW_SPEED = 2.8; // m/s (precision walk while holding Trowel)
export const LADDER_CLIMB_SPEED = 3.2; // m/s (SKILL.md §4)
export const LADDER_ATTACH_RADIUS = 0.65; // m
export const MAX_PHYSICS_DT = 0.05; // s (fixed-timestep clamp)

const SUBSTEP_MAX_DT = 1 / 60;
const LADDER_DETACH_RADIUS = 0.75;
const MIN_WALKABLE_NORMAL_Y = 0.63; // ~51° max slope: allows 0.5m ledges & cave ramp, blocks 1.2m+ walls
const AUTO_STEP_HEIGHTS = [0.15, 0.30, 0.45, AUTO_STEP_MAX] as const;
const RING_Y_OFFSETS = [0.20, 0.85, 1.55] as const;

// Precomputed 8-point horizontal circle offsets at r = PLAYER_RADIUS
const RING_OFFSETS_X = new Float32Array(8);
const RING_OFFSETS_Z = new Float32Array(8);
for (let i = 0; i < 8; i++) {
  const angle = (i * Math.PI) / 4;
  RING_OFFSETS_X[i] = Math.cos(angle) * PLAYER_RADIUS;
  RING_OFFSETS_Z[i] = Math.sin(angle) * PLAYER_RADIUS;
}

export interface PlayerPhysicsState {
  position: Vec3Tuple; // Foot position (x, y, z)
  velocity: Vec3Tuple; // (vx, vy, vz)
  yaw: number; // Radians
  pitch: number; // Radians clamped [-1.48, 1.48]
  grounded: boolean;
  onLadder: boolean;
  activeLadderId: string | null;
  ladderDetachCooldown: number;
  recallHoldTime: number; // 0..1.5s while [H] held
}

export interface PlayerMoveInput {
  forward: number; // -1..1 (W=+1, S=-1)
  right: number; // -1..1 (D=+1, A=-1)
  jump: boolean; // Space
  sprint: boolean; // Shift
  holdingTrowel: boolean; // Slows speed while brushing clay
  recallHeld: boolean; // H
}

export interface StaticAabbCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface StaticPhysicsRegion {
  /** Walkable flat floor zone extending beyond voxel bounds (e.g., 3-Hall Museum wing). */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
  ceilingY: number;
  colliders: readonly StaticAabbCollider[];
}

export interface PhysicsStepResult {
  state: PlayerPhysicsState;
  recalledToCamp: boolean;
  recallProgress: number; // 0..1
  landedImpactSpeed: number; // > 0 on touchdown frame
}

export function createInitialPhysicsState(
  spawnPoint: readonly [number, number, number],
): PlayerPhysicsState {
  return {
    position: [spawnPoint[0], spawnPoint[1], spawnPoint[2]],
    velocity: [0, 0, 0],
    yaw: 0, // Facing North (-Z) directly toward the Mountain Massif & South Lv.1 soil outcrop
    pitch: 0,
    grounded: false,
    onLadder: false,
    activeLadderId: null,
    ladderDetachCooldown: 0,
    recallHoldTime: 0,
  };
}

function collidesStaticAabbs(
  colliders: readonly StaticAabbCollider[],
  x: number,
  y: number,
  z: number,
): boolean {
  const pMinX = x - PLAYER_RADIUS;
  const pMaxX = x + PLAYER_RADIUS;
  const pMinY = y + 0.05;
  const pMaxY = y + PLAYER_HEIGHT;
  const pMinZ = z - PLAYER_RADIUS;
  const pMaxZ = z + PLAYER_RADIUS;

  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (
      pMaxX > b.minX &&
      pMinX < b.maxX &&
      pMaxY > b.minY &&
      pMinY < b.maxY &&
      pMaxZ > b.minZ &&
      pMinZ < b.maxZ
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Tests 3 horizontal capsule rings (foot/waist/head × 8 points at r = 0.35m)
 * plus top and bottom center points against `sampleDensity >= ISO_LEVEL`,
 * plus optional static Museum floor & AABB colliders.
 */
export function collidesCapsule(
  world: VoxelWorld,
  x: number,
  y: number,
  z: number,
  staticRegion?: StaticPhysicsRegion | null,
): boolean {
  if (staticRegion && staticRegion.colliders.length > 0) {
    if (collidesStaticAabbs(staticRegion.colliders, x, y, z)) {
      return true;
    }
  }

  // Seamless Museum wing extending north of voxel grid (z <= staticRegion.maxZ)
  if (
    staticRegion &&
    z <= staticRegion.maxZ &&
    z >= staticRegion.minZ + PLAYER_RADIUS &&
    x >= staticRegion.minX + PLAYER_RADIUS &&
    x <= staticRegion.maxX - PLAYER_RADIUS &&
    y >= staticRegion.floorY - 0.8
  ) {
    if (y < staticRegion.floorY) return true;
    if (y + PLAYER_HEIGHT > staticRegion.ceilingY) return true;
    // Still check voxel terrain when overlapping the mine grid (z >= 1.2)
    if (z < 1.2) return false;
  }

  if (x < 1.2 || x > WORLD_W - 1.2 || z < 1.2 || z > WORLD_D - 1.2 || y < 2.0) {
    return true;
  }

  // Bottom center (exact foot y so capsule rests flush on iso-surface without sinking) & top center
  if (world.sampleDensity(x, y, z) >= ISO_LEVEL) return true;
  if (world.sampleDensity(x, y + 1.68, z) >= ISO_LEVEL) return true;

  for (let r = 0; r < RING_Y_OFFSETS.length; r++) {
    const py = y + RING_Y_OFFSETS[r];
    for (let i = 0; i < 8; i++) {
      if (world.sampleDensity(x + RING_OFFSETS_X[i], py, z + RING_OFFSETS_Z[i]) >= ISO_LEVEL) {
        return true;
      }
    }
  }

  return false;
}

function findAttachableLadder(
  x: number,
  y: number,
  z: number,
  ladders: readonly PlacedLadder[],
  maxRadius: number,
): PlacedLadder | null {
  const maxRadiusSq = maxRadius * maxRadius;
  let best: PlacedLadder | null = null;
  let bestDistSq = maxRadiusSq;

  for (let i = 0; i < ladders.length; i++) {
    const ladder = ladders[i];
    const [lx, ly, lz] = ladder.position;
    if (y < ly - 0.3 || y > ly + ladder.heightM + 0.15) continue;

    const dx = x - lx;
    const dz = z - lz;
    const distSq = dx * dx + dz * dz;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      best = ladder;
    }
  }

  return best;
}

function findLadderById(
  ladders: readonly PlacedLadder[],
  id: string | null,
): PlacedLadder | null {
  if (!id) return null;
  for (let i = 0; i < ladders.length; i++) {
    if (ladders[i].id === id) return ladders[i];
  }
  return null;
}

/**
 * Resolves a single horizontal axis move (`dx` or `dz`) with `<= 0.60m` auto-step over ledges.
 */
function moveHorizontalAxis(
  world: VoxelWorld,
  x: number,
  y: number,
  z: number,
  dx: number,
  dz: number,
  canStep: boolean,
  staticRegion?: StaticPhysicsRegion | null,
): { x: number; y: number; z: number; stepped: boolean; blocked: boolean } {
  if (dx === 0 && dz === 0) {
    return { x, y, z, stepped: false, blocked: false };
  }

  const targetX = x + dx;
  const targetZ = z + dz;

  if (!collidesCapsule(world, targetX, y, targetZ, staticRegion)) {
    return { x: targetX, y, z: targetZ, stepped: false, blocked: false };
  }

  // Try auto-stepping up small Smooth Voxel ledges (<= 0.60m)
  if (canStep) {
    for (let i = 0; i < AUTO_STEP_HEIGHTS.length; i++) {
      const stepH = AUTO_STEP_HEIGHTS[i];
      if (
        !collidesCapsule(world, x, y + stepH, z, staticRegion) &&
        !collidesCapsule(world, targetX, y + stepH, targetZ, staticRegion)
      ) {
        let settledY = y + stepH;

        // Snap downward in 0.05m increments to sit flush on the stepped ledge
        while (
          settledY - 0.05 > y &&
          !collidesCapsule(world, targetX, settledY - 0.05, targetZ, staticRegion)
        ) {
          settledY -= 0.05;
        }

        // Fine 5-iteration binary search onto the exact ledge iso-surface
        let lo = Math.max(y, settledY - 0.05);
        let hi = settledY;
        if (collidesCapsule(world, targetX, lo, targetZ, staticRegion)) {
          for (let iter = 0; iter < 5; iter++) {
            const mid = (lo + hi) * 0.5;
            if (collidesCapsule(world, targetX, mid, targetZ, staticRegion)) {
              lo = mid;
            } else {
              hi = mid;
            }
          }
          settledY = hi;
        }

        // Reject stepping onto a steep vertical wall face (> 0.60m wall interpolated by trilinear density)
        const dirX = Math.sign(dx);
        const dirZ = Math.sign(dz);
        const [, frontNy] = world.computeNormal(
          targetX + dirX * PLAYER_RADIUS,
          settledY,
          targetZ + dirZ * PLAYER_RADIUS,
          0.35,
        );
        if (frontNy < MIN_WALKABLE_NORMAL_Y) {
          continue;
        }

        return { x: targetX, y: settledY, z: targetZ, stepped: true, blocked: false };
      }
    }
  }

  // Blocked: slide flush to the obstacle surface via binary search
  let loT = 0;
  let hiT = 1;
  for (let iter = 0; iter < 5; iter++) {
    const mid = (loT + hiT) * 0.5;
    if (collidesCapsule(world, x + dx * mid, y, z + dz * mid, staticRegion)) {
      hiT = mid;
    } else {
      loT = mid;
    }
  }

  return {
    x: x + dx * loT,
    y,
    z: z + dz * loT,
    stepped: false,
    blocked: true,
  };
}

/**
 * Advances FPS player physics by `dt` (clamped to `<= 0.05s`, sub-stepped to `<= 1/60s`).
 */
export function stepFpsPhysics(
  state: PlayerPhysicsState,
  input: PlayerMoveInput,
  dt: number,
  world: VoxelWorld,
  ladders: readonly PlacedLadder[],
  spawnPoint: readonly [number, number, number],
  staticRegion?: StaticPhysicsRegion | null,
): PhysicsStepResult {
  const clampedDt = Math.max(0, Math.min(dt, MAX_PHYSICS_DT));

  let x = state.position[0];
  let y = state.position[1];
  let z = state.position[2];
  let vx = state.velocity[0];
  let vy = state.velocity[1];
  let vz = state.velocity[2];
  const yaw = state.yaw;
  const pitch = Math.max(-1.48, Math.min(1.48, state.pitch));
  let grounded = state.grounded;
  let onLadder = state.onLadder;
  let activeLadderId = state.activeLadderId;
  let ladderDetachCooldown = state.ladderDetachCooldown;
  let recallHoldTime = state.recallHoldTime;

  let recalledToCamp = false;
  let recallProgress = 0;
  let landedImpactSpeed = 0;

  // Emergency Retreat [H] hold check
  if (input.recallHeld) {
    recallHoldTime += clampedDt;
    if (recallHoldTime >= EMERGENCY_RETREAT_HOLD_SEC) {
      return {
        state: {
          position: [spawnPoint[0], spawnPoint[1], spawnPoint[2]],
          velocity: [0, 0, 0],
          yaw,
          pitch,
          grounded: false,
          onLadder: false,
          activeLadderId: null,
          ladderDetachCooldown: 0,
          recallHoldTime: 0,
        },
        recalledToCamp: true,
        recallProgress: 1,
        landedImpactSpeed: 0,
      };
    }
    recallProgress = Math.min(1, recallHoldTime / EMERGENCY_RETREAT_HOLD_SEC);
  } else {
    recallHoldTime = 0;
    recallProgress = 0;
  }

  if (clampedDt === 0) {
    return {
      state: {
        position: [x, y, z],
        velocity: [vx, vy, vz],
        yaw,
        pitch,
        grounded,
        onLadder,
        activeLadderId,
        ladderDetachCooldown,
        recallHoldTime,
      },
      recalledToCamp,
      recallProgress,
      landedImpactSpeed,
    };
  }

  const steps = Math.max(1, Math.ceil(clampedDt / SUBSTEP_MAX_DT - 1e-6));
  const subDt = clampedDt / steps;

  const sinYaw = Math.sin(yaw);
  const cosYaw = Math.cos(yaw);
  const fwdX = -sinYaw;
  const fwdZ = -cosYaw;
  const rightX = cosYaw;
  const rightZ = -sinYaw;

  for (let step = 0; step < steps; step++) {
    if (ladderDetachCooldown > 0) {
      ladderDetachCooldown = Math.max(0, ladderDetachCooldown - subDt);
    }

    // Ladder attachment check
    if (!onLadder && ladderDetachCooldown <= 0) {
      const candidate = findAttachableLadder(x, y, z, ladders, LADDER_ATTACH_RADIUS);
      if (candidate) {
        onLadder = true;
        activeLadderId = candidate.id;
        vy = 0;
        grounded = false;
      }
    }

    if (onLadder) {
      let ladder = findLadderById(ladders, activeLadderId);
      if (!ladder) {
        ladder = findAttachableLadder(x, y, z, ladders, LADDER_DETACH_RADIUS);
        activeLadderId = ladder ? ladder.id : null;
      }

      if (!ladder) {
        onLadder = false;
        activeLadderId = null;
      } else {
        const [lx, ly, lz] = ladder.position;
        const [nx, , nz] = ladder.normal;

        // Jump-off detach: Space + S (backward) pushes outward along wall normal
        if (input.jump && input.forward < 0) {
          vx = nx * 3.2;
          vz = nz * 3.2;
          vy = 4.2;
          onLadder = false;
          activeLadderId = null;
          ladderDetachCooldown = 0.25;
        } else {
          // Precision speed scaling when Shift is held on ladder (spec.md §1.2)
          const climbScale = input.sprint ? 0.65 : 1.0;
          let climbSpeed = 0;
          if (input.forward > 0 || input.jump) {
            climbSpeed = LADDER_CLIMB_SPEED * climbScale;
          } else if (input.forward < 0) {
            climbSpeed = -LADDER_CLIMB_SPEED * climbScale;
          }

          vy = climbSpeed;
          grounded = false;

          // Lateral strafe only (W/S drives vertical climbing)
          const lateralSpeed = input.right * WALK_SPEED * 0.45;
          vx = rightX * lateralSpeed;
          vz = rightZ * lateralSpeed;

          const moveXRes = moveHorizontalAxis(world, x, y, z, vx * subDt, 0, false);
          x = moveXRes.x;
          const moveZRes = moveHorizontalAxis(world, x, y, z, 0, vz * subDt, false);
          z = moveZRes.z;

          // Vertical climb integration
          if (vy !== 0) {
            const targetY = y + vy * subDt;
            const maxClimbY = ly + ladder.heightM;

            if (vy > 0 && targetY >= maxClimbY - 0.15) {
              // Top-out assist: step onto ledge behind wall ONLY if there is an actual clear ledge with solid floor beneath it
              const ledgeX = x - nx * 0.45;
              const ledgeY = y + 0.25;
              const ledgeZ = z - nz * 0.45;
              const hasLedgeFloor = world.sampleDensity(ledgeX, ledgeY - 0.35, ledgeZ) >= ISO_LEVEL;
              if (hasLedgeFloor && !collidesCapsule(world, ledgeX, ledgeY, ledgeZ)) {
                x = ledgeX;
                y = ledgeY;
                z = ledgeZ;
                vy = 0;
                onLadder = false;
                activeLadderId = null;
                ladderDetachCooldown = 0.25;
              } else {
                // Wall continues upward or no ledge: stay on ladder clamped at top rung
                const clampedY = Math.min(targetY, maxClimbY);
                if (!collidesCapsule(world, x, clampedY, z)) {
                  y = clampedY;
                }
              }
            } else if (!collidesCapsule(world, x, targetY, z)) {
              y = targetY;
            } else if (vy < 0) {
              // Binary search down to floor when descending onto ground
              let lo = targetY;
              let hi = y;
              for (let iter = 0; iter < 6; iter++) {
                const mid = (lo + hi) * 0.5;
                if (collidesCapsule(world, x, mid, z)) {
                  lo = mid;
                } else {
                  hi = mid;
                }
              }
              y = hi;
              vy = 0;
              grounded = true;
            }
          }

          // Check bottom / side detach conditions
          if (onLadder) {
            const horizDist = Math.hypot(x - lx, z - lz);
            if (y < ly - 0.35 || horizDist > LADDER_DETACH_RADIUS) {
              onLadder = false;
              activeLadderId = null;
            }
          }
        }
      }
    }

    // Standard grounded / airborne FPS movement when not on a ladder
    if (!onLadder) {
      let moveFwd = input.forward;
      let moveRight = input.right;
      const inputLen = Math.hypot(moveFwd, moveRight);
      if (inputLen > 1) {
        moveFwd /= inputLen;
        moveRight /= inputLen;
      }

      const speed = input.holdingTrowel
        ? SLOW_SPEED
        : input.sprint
          ? SPRINT_SPEED
          : WALK_SPEED;

      vx = (fwdX * moveFwd + rightX * moveRight) * speed;
      vz = (fwdZ * moveFwd + rightZ * moveRight) * speed;

      const canStep = grounded || vy <= 0.5;

      // Axis-separated X -> Z resolution with 0.60m auto-step
      const xRes = moveHorizontalAxis(world, x, y, z, vx * subDt, 0, canStep, staticRegion);
      x = xRes.x;
      y = xRes.y;
      if (xRes.stepped) {
        grounded = true;
        if (vy < 0) vy = 0;
      }

      const zRes = moveHorizontalAxis(world, x, y, z, 0, vz * subDt, canStep, staticRegion);
      z = zRes.z;
      y = zRes.y;
      if (zRes.stepped) {
        grounded = true;
        if (vy < 0) vy = 0;
      }

      // Jump & gravity integration on Y
      if (grounded && input.jump) {
        vy = JUMP_VELOCITY;
        grounded = false;
      }

      vy += GRAVITY * subDt;
      const ny = y + vy * subDt;

      if (!collidesCapsule(world, x, ny, z, staticRegion)) {
        y = ny;
        grounded = false;
      } else if (vy < 0) {
        // Downward touchdown: 6-iteration binary search snaps flush onto iso-surface
        const impact = -vy;
        let lo = ny;
        let hi = y;
        for (let iter = 0; iter < 6; iter++) {
          const mid = (lo + hi) * 0.5;
          if (collidesCapsule(world, x, mid, z, staticRegion)) {
            lo = mid;
          } else {
            hi = mid;
          }
        }
        y = hi;
        if (!grounded && impact > landedImpactSpeed) {
          landedImpactSpeed = impact;
        }
        vy = 0;
        grounded = true;
      } else if (vy > 0) {
        // Ceiling bump
        let lo = y;
        let hi = ny;
        for (let iter = 0; iter < 5; iter++) {
          const mid = (lo + hi) * 0.5;
          if (collidesCapsule(world, x, mid, z, staticRegion)) {
            hi = mid;
          } else {
            lo = mid;
          }
        }
        y = lo;
        vy = 0;
      }
    }
  }

  return {
    state: {
      position: [x, y, z],
      velocity: [vx, vy, vz],
      yaw,
      pitch,
      grounded,
      onLadder,
      activeLadderId,
      ladderDetachCooldown,
      recallHoldTime,
    },
    recalledToCamp,
    recallProgress,
    landedImpactSpeed,
  };
}
