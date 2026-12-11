import type {
  BuriedChest,
  ChestTier,
  EquipmentLevel,
  Vec3Tuple,
} from '../types/game';
import { getRadarTier } from '../data/equipment';

export interface RadarPing {
  chestId: string;
  isHinted: boolean;
  normalizedProximity: number; // 0 (edge of radius) .. 1 (0m away)
  beepFreqHz: number;          // 520 Hz (far) .. 1320 Hz (near)
  beepIntervalSec: number;     // 0.85s (far) .. 0.14s (near)
  /** Present when radar.showsDirection (Lv.2+) OR isHinted. */
  relativeAngleRad: number | null;
  verticalHint: 'above' | 'level' | 'below' | null;
  /** Present when radar.showsDistance (Lv.3+). */
  distanceM: number | null;
  /** Present when radar.showsTierColor (Lv.4+). */
  tier: ChestTier | null;
  /** Present when radar.showsXrayOutline (Lv.5). */
  worldPosition: Vec3Tuple | null;
}

export interface RadarScanResult {
  radarLevel: EquipmentLevel;
  scanRadiusM: number;         // From getRadarTier(radarLevel).scanRadiusM (6/10/15/22/30)
  pings: RadarPing[];          // Sorted ascending by actual distance
  nearestPing: RadarPing | null;
}

const BEEP_FREQ_MIN_HZ = 520;
const BEEP_FREQ_MAX_HZ = 1320;
const BEEP_INTERVAL_MAX_SEC = 0.85;
const BEEP_INTERVAL_MIN_SEC = 0.14;
const VERTICAL_LEVEL_THRESHOLD_M = 1.2;

export function scanRadar(params: {
  playerPos: readonly [number, number, number];
  playerYaw: number;
  chests: readonly BuriedChest[];
  radarLevel: EquipmentLevel;
  hintedChestId: string | null;
}): RadarScanResult {
  const { playerPos, playerYaw, chests, radarLevel, hintedChestId } = params;
  const tierDef = getRadarTier(radarLevel);
  const scanRadiusM = tierDef.scanRadiusM;

  // Player basis matching fpsPhysics.ts yaw convention:
  // forward = (-sin(yaw), -cos(yaw)), right = (cos(yaw), -sin(yaw))
  const sinYaw = Math.sin(playerYaw);
  const cosYaw = Math.cos(playerYaw);
  const fwdX = -sinYaw;
  const fwdZ = -cosYaw;
  const rightX = cosYaw;
  const rightZ = -sinYaw;

  const entries: Array<{ dist: number; ping: RadarPing }> = [];

  for (let i = 0; i < chests.length; i++) {
    const chest = chests[i];
    if (chest.extracted) continue;

    const dx = chest.position[0] - playerPos[0];
    const dy = chest.position[1] - playerPos[1];
    const dz = chest.position[2] - playerPos[2];
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

    const isHinted = hintedChestId !== null && chest.id === hintedChestId;
    if (dist > scanRadiusM && !isHinted) continue;

    const normalizedProximity = Math.max(0, Math.min(1, 1 - dist / scanRadiusM));
    const beepFreqHz =
      BEEP_FREQ_MIN_HZ + (BEEP_FREQ_MAX_HZ - BEEP_FREQ_MIN_HZ) * normalizedProximity;
    const beepIntervalSec =
      BEEP_INTERVAL_MAX_SEC -
      (BEEP_INTERVAL_MAX_SEC - BEEP_INTERVAL_MIN_SEC) * normalizedProximity;

    let relativeAngleRad: number | null = null;
    let verticalHint: 'above' | 'level' | 'below' | null = null;

    if (tierDef.showsDirection || isHinted) {
      const fwdDot = dx * fwdX + dz * fwdZ;
      const rightDot = dx * rightX + dz * rightZ;
      relativeAngleRad = Math.atan2(rightDot, fwdDot);

      if (dy > VERTICAL_LEVEL_THRESHOLD_M) {
        verticalHint = 'above';
      } else if (dy < -VERTICAL_LEVEL_THRESHOLD_M) {
        verticalHint = 'below';
      } else {
        verticalHint = 'level';
      }
    }

    const ping: RadarPing = {
      chestId: chest.id,
      isHinted,
      normalizedProximity,
      beepFreqHz,
      beepIntervalSec,
      relativeAngleRad,
      verticalHint,
      distanceM: tierDef.showsDistance ? dist : null,
      tier: tierDef.showsTierColor ? chest.tier : null,
      worldPosition: tierDef.showsXrayOutline
        ? [chest.position[0], chest.position[1], chest.position[2]]
        : null,
    };

    entries.push({ dist, ping });
  }

  entries.sort((a, b) => a.dist - b.dist);
  const pings = entries.map((e) => e.ping);

  return {
    radarLevel,
    scanRadiusM,
    pings,
    nearestPing: pings.length > 0 ? pings[0] : null,
  };
}
