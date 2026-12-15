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
  /** Always null in M13 pure Hot-Cold exploration mode (no directional spoilers). */
  relativeAngleRad: number | null;
  verticalHint: 'above' | 'level' | 'below' | null;
  /** Present when radar.showsDistance (Lv.3+). */
  distanceM: number | null;
  /** Present when radar.showsTierColor (Lv.4+). */
  tier: ChestTier | null;
  /** Always null in M13 pure Hot-Cold exploration mode (no 3D X-ray wallhack). */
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

/**
 * Pure Hot-Cold GPR Radar Scanner (M13):
 * - Detects only unextracted chests strictly within `scanRadiusM` (no Lore hint bypass).
 * - Exposes ONLY signal proximity, pip pitch/tempo, approximate distance (Lv.3+), and
 *   nearest chest tier color (Lv.4+). Never leaks direction arrows or 3D X-ray coordinates.
 */
export function scanRadar(params: {
  playerPos: readonly [number, number, number];
  playerYaw: number;
  chests: readonly BuriedChest[];
  radarLevel: EquipmentLevel;
  hintedChestId?: string | null;
}): RadarScanResult {
  const { playerPos, chests, radarLevel } = params;
  const tierDef = getRadarTier(radarLevel);
  const scanRadiusM = tierDef.scanRadiusM;

  const entries: Array<{ dist: number; ping: RadarPing }> = [];

  for (let i = 0; i < chests.length; i++) {
    const chest = chests[i];
    if (chest.extracted) continue;

    const dx = chest.position[0] - playerPos[0];
    const dy = chest.position[1] - playerPos[1];
    const dz = chest.position[2] - playerPos[2];
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

    if (dist > scanRadiusM) continue;

    const normalizedProximity = Math.max(0, Math.min(1, 1 - dist / scanRadiusM));
    const beepFreqHz =
      BEEP_FREQ_MIN_HZ + (BEEP_FREQ_MAX_HZ - BEEP_FREQ_MIN_HZ) * normalizedProximity;
    const beepIntervalSec =
      BEEP_INTERVAL_MAX_SEC -
      (BEEP_INTERVAL_MAX_SEC - BEEP_INTERVAL_MIN_SEC) * normalizedProximity;

    const ping: RadarPing = {
      chestId: chest.id,
      isHinted: false,
      normalizedProximity,
      beepFreqHz,
      beepIntervalSec,
      relativeAngleRad: null,
      verticalHint: null,
      distanceM: tierDef.showsDistance ? dist : null,
      tier: tierDef.showsTierColor ? chest.tier : null,
      worldPosition: null,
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
