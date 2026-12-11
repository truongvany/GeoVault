import type {
  ConsumablesInventory,
  EquipmentState,
  PlacedIlluminator,
  PlacedLadder,
  SprayColorHex,
  SprayMark,
  SpraySymbol,
  Vec3Tuple,
  WorldOp,
} from '../types/game';
import {
  CONSUMABLES_BY_ID,
  FLASHLIGHT_EMERGENCY_RANGE_M,
  FLASHLIGHT_LOW_BATTERY_THRESHOLD,
  getFlashlightTier,
} from '../data/equipment';
import type { VoxelWorld } from './voxelWorld';
import { addLightSource } from './voxelLighting';
import type { RaycastHit } from './miningEngine';

export interface FlashlightTickResult {
  battery: number;           // 0..100
  isLow: boolean;            // 0 < battery < FLASHLIGHT_LOW_BATTERY_THRESHOLD (20)
  isDepleted: boolean;       // battery <= 0
  intensityScale: number;    // 0..1 including smooth flicker when low
  rangeM: number;            // getFlashlightTier(lv).rangeM or FLASHLIGHT_EMERGENCY_RANGE_M (2m)
}

const LADDER_MAX_WALL_NORMAL_Y = 0.55;
const LADDER_WALL_OFFSET_M = 0.12;
const LADDER_MIN_SPACING_XZ_M = 0.75;
const LADDER_MIN_SPACING_Y_M = 2.2;
const LADDER_RETRIEVE_RADIUS_M = 0.6;
const DEFAULT_RETRIEVE_MAX_DIST_M = 3.4;

const ILLUMINATOR_WALL_OFFSET_M = 0.2;
const SPRAY_WALL_OFFSET_M = 0.05;

export function tickFlashlight(
  equipment: EquipmentState,
  dt: number,
  inCampZone: boolean,
  elapsedTimeSec: number,
): FlashlightTickResult {
  const tier = getFlashlightTier(equipment.flashlightLevel);
  const stepDt = Math.max(0, dt);

  let battery: number;
  if (inCampZone) {
    battery = 100;
  } else if (equipment.flashlightOn && equipment.flashlightBattery > 0) {
    const drainPerSec = 100 / tier.durationSec;
    battery = Math.max(0, equipment.flashlightBattery - drainPerSec * stepDt);
  } else {
    battery = Math.max(0, Math.min(100, equipment.flashlightBattery));
  }

  const isDepleted = battery <= 0;
  const isLow = battery > 0 && battery < FLASHLIGHT_LOW_BATTERY_THRESHOLD;

  let intensityScale = 0;
  let rangeM = 0;

  if (equipment.flashlightOn) {
    if (isDepleted) {
      intensityScale = 0.2;
      rangeM = FLASHLIGHT_EMERGENCY_RANGE_M;
    } else if (isLow) {
      const flickerWave =
        0.5 +
        0.35 * Math.sin(elapsedTimeSec * 19.0) +
        0.15 * Math.sin(elapsedTimeSec * 43.0);
      const clampedWave = Math.max(0, Math.min(1, flickerWave));
      intensityScale = 0.35 + 0.6 * clampedWave;
      rangeM = tier.rangeM;
    } else {
      intensityScale = 1.0;
      rangeM = tier.rangeM;
    }
  }

  return {
    battery,
    isLow,
    isDepleted,
    intensityScale,
    rangeM,
  };
}

export function applyBatteryPack(
  equipment: EquipmentState,
  consumables: ConsumablesInventory,
): { applied: boolean; newBattery: number; remainingPacks: number } {
  if (consumables.battery_pack <= 0 || equipment.flashlightBattery >= 100) {
    return {
      applied: false,
      newBattery: equipment.flashlightBattery,
      remainingPacks: consumables.battery_pack,
    };
  }

  const restorePct = CONSUMABLES_BY_ID.battery_pack.batteryRestorePct ?? 50;
  const newBattery = Math.min(100, equipment.flashlightBattery + restorePct);
  return {
    applied: true,
    newBattery,
    remainingPacks: consumables.battery_pack - 1,
  };
}

export function tryPlaceLadder(
  id: string,
  hit: RaycastHit,
  existingLadders: readonly PlacedLadder[],
  nowMs = 0,
): PlacedLadder | null {
  const [nx, ny, nz] = hit.normal;
  // Require a wall-like surface (reject flat floors/ceilings)
  if (Math.abs(ny) > LADDER_MAX_WALL_NORMAL_Y) {
    return null;
  }

  const horizLen = Math.hypot(nx, nz);
  if (horizLen < 1e-4) {
    return null;
  }
  const hnx = nx / horizLen;
  const hnz = nz / horizLen;

  const px = hit.point[0] + hnx * LADDER_WALL_OFFSET_M;
  const py = hit.point[1];
  const pz = hit.point[2] + hnz * LADDER_WALL_OFFSET_M;

  for (let i = 0; i < existingLadders.length; i++) {
    const other = existingLadders[i];
    const distXZ = Math.hypot(px - other.position[0], pz - other.position[2]);
    const distY = Math.abs(py - other.position[1]);
    if (distXZ < LADDER_MIN_SPACING_XZ_M && distY < LADDER_MIN_SPACING_Y_M) {
      return null;
    }
  }

  const heightM = CONSUMABLES_BY_ID.ladder.ladderHeightM ?? 3;

  return {
    id,
    position: [px, py, pz],
    normal: [hnx, 0, hnz],
    heightM,
    placedAt: nowMs,
  };
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function distSqRayPointToVerticalSegment(
  rx: number,
  ry: number,
  rz: number,
  lx: number,
  ly: number,
  lz: number,
  heightM: number,
): number {
  const dx = rx - lx;
  const dz = rz - lz;
  const clampedY = clamp(ry, ly, ly + heightM);
  const dy = ry - clampedY;
  return dx * dx + dy * dy + dz * dz;
}

export function findRetrievableLadder(
  origin: readonly [number, number, number],
  direction: readonly [number, number, number],
  ladders: readonly PlacedLadder[],
  maxDist = DEFAULT_RETRIEVE_MAX_DIST_M,
): PlacedLadder | null {
  const dirLen = Math.hypot(direction[0], direction[1], direction[2]);
  if (dirLen < 1e-6 || ladders.length === 0) return null;

  const dx = direction[0] / dirLen;
  const dy = direction[1] / dirLen;
  const dz = direction[2] / dirLen;
  const ox = origin[0];
  const oy = origin[1];
  const oz = origin[2];

  const maxRadiusSq = LADDER_RETRIEVE_RADIUS_M * LADDER_RETRIEVE_RADIUS_M;
  const horizDenom = dx * dx + dz * dz;

  let bestLadder: PlacedLadder | null = null;
  let bestT = Infinity;

  for (let i = 0; i < ladders.length; i++) {
    const ladder = ladders[i];
    const [lx, ly, lz] = ladder.position;
    const candidates: number[] = [0, maxDist];

    if (horizDenom > 1e-8) {
      const tXZ = ((lx - ox) * dx + (lz - oz) * dz) / horizDenom;
      candidates.push(clamp(tXZ, 0, maxDist));
    }
    if (Math.abs(dy) > 1e-6) {
      candidates.push(clamp((ly - oy) / dy, 0, maxDist));
      candidates.push(clamp((ly + ladder.heightM - oy) / dy, 0, maxDist));
    }

    // Closest point on ray to segment endpoints as well
    const tBottom = clamp((lx - ox) * dx + (ly - oy) * dy + (lz - oz) * dz, 0, maxDist);
    const tTop = clamp(
      (lx - ox) * dx + (ly + ladder.heightM - oy) * dy + (lz - oz) * dz,
      0,
      maxDist,
    );
    candidates.push(tBottom, tTop);

    let minDistSq = Infinity;
    let closestT = Infinity;

    for (let c = 0; c < candidates.length; c++) {
      const t = candidates[c];
      const rx = ox + dx * t;
      const ry = oy + dy * t;
      const rz = oz + dz * t;
      const dSq = distSqRayPointToVerticalSegment(rx, ry, rz, lx, ly, lz, ladder.heightM);
      if (dSq < minDistSq) {
        minDistSq = dSq;
        closestT = t;
      }
    }

    if (minDistSq <= maxRadiusSq && closestT < bestT) {
      bestT = closestT;
      bestLadder = ladder;
    }
  }

  return bestLadder;
}

export function placeIlluminatorInWorld(
  id: string,
  hit: RaycastHit,
  world: VoxelWorld,
  nowMs = 0,
): { illuminator: PlacedIlluminator; affectedChunks: number[]; worldOp: WorldOp } {
  const def = CONSUMABLES_BY_ID.illuminator;
  const radiusM = def.lightRadiusM ?? 7;
  const lightLevel = def.lightLevel ?? 14;

  const position: Vec3Tuple = [
    hit.point[0] + hit.normal[0] * ILLUMINATOR_WALL_OFFSET_M,
    hit.point[1] + hit.normal[1] * ILLUMINATOR_WALL_OFFSET_M,
    hit.point[2] + hit.normal[2] * ILLUMINATOR_WALL_OFFSET_M,
  ];
  const normal: Vec3Tuple = [hit.normal[0], hit.normal[1], hit.normal[2]];

  const affectedChunks = addLightSource(world, position[0], position[1], position[2], lightLevel);

  const illuminator: PlacedIlluminator = {
    id,
    position,
    normal,
    radiusM,
    lightLevel,
    placedAt: nowMs,
  };

  const worldOp: WorldOp = {
    type: 'place_illuminator',
    illuminator,
  };

  return { illuminator, affectedChunks, worldOp };
}

export function createSprayMark(
  id: string,
  hit: RaycastHit,
  symbol: SpraySymbol,
  color: SprayColorHex,
  nowMs = 0,
): { spray: SprayMark; worldOp: WorldOp } {
  const position: Vec3Tuple = [
    hit.point[0] + hit.normal[0] * SPRAY_WALL_OFFSET_M,
    hit.point[1] + hit.normal[1] * SPRAY_WALL_OFFSET_M,
    hit.point[2] + hit.normal[2] * SPRAY_WALL_OFFSET_M,
  ];
  const normal: Vec3Tuple = [hit.normal[0], hit.normal[1], hit.normal[2]];

  const spray: SprayMark = {
    id,
    position,
    normal,
    symbol,
    color,
    placedAt: nowMs,
  };

  const worldOp: WorldOp = {
    type: 'place_spray',
    spray,
  };

  return { spray, worldOp };
}
