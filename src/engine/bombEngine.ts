import type {
  ActiveBomb,
  BombVariant,
  BuriedChest,
  Vec3Tuple,
  WorldOp,
} from '../types/game';
import { CONSUMABLES_BY_ID } from '../data/equipment';
import { CHEST_INTEGRITY_RULES } from '../data/dropTables';
import type { VoxelWorld } from './voxelWorld';
import { recomputeLightAround } from './voxelLighting';
import type { RaycastHit } from './miningEngine';
import { applyBlastDamageToChest, type ChestHitResult } from './chestEngine';

export interface BombDetonationEvent {
  bombId: string;
  variant: BombVariant;
  position: Vec3Tuple;
  blastRadiusM: number;
  modifiedVoxels: number;
  affectedChunks: number[];
  damagedChests: ChestHitResult[];
  worldOp: WorldOp;
}

export interface BombTickResult {
  remainingBombs: ActiveBomb[];
  detonations: BombDetonationEvent[];
}

export function createPlacedBomb(
  id: string,
  variant: BombVariant,
  hit: RaycastHit,
): ActiveBomb {
  const def = CONSUMABLES_BY_ID[variant];
  const fuseSec = def.fuseSec ?? 2.5;
  const blastRadiusM = def.blastRadiusM ?? (variant === 'bomb_seismic' ? 3.0 : 2.6);
  const maxBreakableRecLv = def.maxBreakableRecLv ?? (variant === 'bomb_seismic' ? 4 : 3);

  return {
    id,
    variant,
    position: [hit.point[0], hit.point[1], hit.point[2]],
    normal: [hit.normal[0], hit.normal[1], hit.normal[2]],
    fuseRemainingSec: fuseSec,
    blastRadiusM,
    maxBreakableRecLv,
    detonated: false,
  };
}

/**
 * Decrements fuseRemainingSec by dt; detonates at <= 0, carves sphere, updates light,
 * and damages any unextracted chests within <= 3.5m (-40% integrity, floor 20%).
 */
export function tickBombs(params: {
  bombs: readonly ActiveBomb[];
  dt: number;
  world: VoxelWorld;
  chests: BuriedChest[];
  illuminators: ReadonlyArray<{ position: Vec3Tuple; lightLevel?: number }>;
}): BombTickResult {
  const { bombs, dt, world, chests, illuminators } = params;
  const stepDt = Math.max(0, dt);
  const damageRadius = CHEST_INTEGRITY_RULES.bombDamageRadiusM;
  const damageRadiusSq = damageRadius * damageRadius + 1e-6;

  const remainingBombs: ActiveBomb[] = [];
  const detonations: BombDetonationEvent[] = [];

  for (let i = 0; i < bombs.length; i++) {
    const bomb = bombs[i];
    if (bomb.detonated) continue;

    const nextFuse = bomb.fuseRemainingSec - stepDt;
    if (nextFuse > 0) {
      remainingBombs.push({
        ...bomb,
        fuseRemainingSec: nextFuse,
      });
      continue;
    }

    const [bx, by, bz] = bomb.position;
    const carve = world.carveSphere(bx, by, bz, bomb.blastRadiusM, bomb.maxBreakableRecLv, {
      excludeClay: true,
    });
    const lightChunks = recomputeLightAround(world, bx, by, bz, bomb.blastRadiusM, illuminators);

    const chunkSet = new Set<number>(carve.affectedChunks);
    for (let c = 0; c < lightChunks.length; c++) {
      chunkSet.add(lightChunks[c]);
    }

    const damagedChests: ChestHitResult[] = [];
    for (let j = 0; j < chests.length; j++) {
      const chest = chests[j];
      if (chest.extracted) continue;
      const dx = chest.position[0] - bx;
      const dy = chest.position[1] - by;
      const dz = chest.position[2] - bz;
      if (dx * dx + dy * dy + dz * dz <= damageRadiusSq) {
        damagedChests.push(applyBlastDamageToChest(chest));
      }
    }

    const worldOp: WorldOp = {
      type: 'carve',
      x: bx,
      y: by,
      z: bz,
      radius: bomb.blastRadiusM,
      maxRecLv: bomb.maxBreakableRecLv,
    };

    detonations.push({
      bombId: bomb.id,
      variant: bomb.variant,
      position: [bx, by, bz],
      blastRadiusM: bomb.blastRadiusM,
      modifiedVoxels: carve.modifiedVoxels,
      affectedChunks: Array.from(chunkSet),
      damagedChests,
      worldOp,
    });
  }

  return { remainingBombs, detonations };
}
