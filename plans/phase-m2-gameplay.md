# Phase M2 Implementation Plan — Core Mining Loop, Chest Integrity, Field Toolkit & State/Persistence

> **Milestone:** M2 (`T2.1` → `T2.4`)  
> **Track:** Track A — Pure Game Engine & State (`src/engine/`, `src/store/`)  
> **Hard Guardrails:** ZERO imports of `three` or `@react-three/*`. Zero direct `window`/`document` access (`localStorage` isolated behind an injectable `StorageAdapter` in `useGameStore.ts`). Voxel arrays stay strictly inside `worldRuntime.ts`, NEVER in Zustand state.  
> **Source of Truth:** [spec.md](../spec.md), [PLAN.md](../PLAN.md), [TASK.md](../TASK.md), [SKILL.md](../SKILL.md), [src/types/game.ts](../src/types/game.ts), [src/data/strata.ts](../src/data/strata.ts), [src/data/equipment.ts](../src/data/equipment.ts), [src/data/dropTables.ts](../src/data/dropTables.ts), [src/data/chapters.ts](../src/data/chapters.ts), [src/data/artifacts.ts](../src/data/artifacts.ts), [src/data/loreQuizzes.ts](../src/data/loreQuizzes.ts)

---

## 0. Single-Source-of-Truth Imports & Locked Numeric Contract

All M2 modules reuse the verified constants and math helpers from `src/data/*.ts` (zero duplicate tables):

| Concern | Reused Exports from `src/data/` | Locked Value (`spec.md`) |
| :--- | :--- | :--- |
| Mining math & carve radius | `STRATA`, `CARVE_RADIUS_PICKAXE`, `getHardnessPenalty`, `calcDamagePerSwing`, `calcSwingsNeeded`, `calcDigTimeSec`, `calcWearPerSwing` (`strata.ts`) | `r = 1.15m`, penalty `1.0/0.75/0.55/0.40`, exact Lv.1–5 table |
| Equipment tiers & repair | `getPickaxeTier`, `getTrowelTier`, `getRadarTier`, `getFlashlightTier`, `getBackpackTier`, `calcRepairCostRf`, `CONSUMABLES_BY_ID`, `SPRAY_SYMBOLS`, `SPRAY_COLORS`, `FLASHLIGHT_LOW_BATTERY_THRESHOLD`, `FLASHLIGHT_EMERGENCY_RANGE_M` (`equipment.ts`) | `upgradeCostRf`, `0.4 RF/dur`, `SPRAY_COLORS` (`#22D3EE`, `#FACC15`, `#4ADE80`, `#FB7185`) |
| Drop tables & grades | `LUCKY_DROPS`, `CHEST_INTEGRITY_RULES`, `QUALITY_GRADE_RULES`, `CHEST_TIER_DROP_TABLES`, `RARITY_REWARDS`, `getQualityGrade`, `compareQualityGrade`, `getAdjustedChestRarityTable`, `calcArtifactKp`, `calcGradeUpgradeKpDelta` (`dropTables.ts`) | Coin `18%×fortune` (`8–45 RF`), Shard `7%×fortune` (`25–90 RF`, `20%` `+2 KP`), Buffer `0`, Pickaxe `-20%`, Bomb `-40%` (`<= 3.5m`), floor `20%` |
| Chapters, Artifacts, Quizzes | `getChapter`, `isChapterUnlockable` (`chapters.ts`), `getArtifactsByChapterAndRarity` (`artifacts.ts`), `LORE_QUIZZES_BY_ID` (`loreQuizzes.ts`) | `0 / 350 / 900 KP`, 24 artifacts (8/chapter), 18 quizzes |

---

## T2.1 — Mining Engine (`src/engine/miningEngine.ts`)

### Dependencies
- `src/types/game.ts` (`BuriedChest`, `ChapterId`, `EquipmentState`, `StratumId`, `Vec3Tuple`, `WorldOp`)
- `src/data/strata.ts` (`CARVE_RADIUS_PICKAXE`, `STRATA`, `calcDamagePerSwing`, `calcWearPerSwing`)
- `src/data/equipment.ts` (`getPickaxeTier`)
- `src/data/dropTables.ts` (`CHEST_INTEGRITY_RULES`, `LUCKY_DROPS`)
- `src/data/chapters.ts` (`getChapter`)
- `src/engine/prng.ts` (`Rng`, `randInt`)
- `src/engine/voxelWorld.ts` (`VoxelWorld`, `ISO_LEVEL`)
- `src/engine/voxelLighting.ts` (`recomputeLightAround`)
- `src/engine/chestEngine.ts` (`applyPickaxeHitToChest`, `ChestHitResult`)

### Exact Constants, Types & Function Signatures

```ts
export const RAYCAST_STEP = 0.15;      // m (PLAN.md §3.4)
export const RAYCAST_MAX_DIST = 3.4;   // m (PLAN.md §3.4)
export const TARGET_RESET_DIST = 1.2;  // m (PLAN.md §3.4)

export interface RaycastHit {
  kind: 'terrain' | 'chest_clay' | 'bedrock';
  point: Vec3Tuple;
  normal: Vec3Tuple;
  distance: number;
  stratumId: StratumId;
  chestId?: string;
}

export interface DigAccumulator {
  targetPos: Vec3Tuple | null;
  stratumId: StratumId | null;
  accumulatedDamage: number;
  requiredHardness: number;
  swingCooldown: number;
}

export interface LuckyDropResult {
  coinRf: number;          // 0 if no coin drop
  shardRf: number;         // 0 if no shard drop
  shardKp: number;         // 0 or 2
}

export interface MiningTickResult {
  status:
    | 'idle'
    | 'cooldown'
    | 'no_target'
    | 'broken_pickaxe'
    | 'bedrock_unbreakable'
    | 'swing_hit'
    | 'carved'
    | 'chest_buffer_triggered'
    | 'chest_damaged';
  hit: RaycastHit | null;
  digProgress: number;     // 0..1 for HUD rock HP bar
  wearApplied: number;
  newDurability: number;
  drops: LuckyDropResult | null;
  chestResult: ChestHitResult | null;
  affectedChunks: number[];
  worldOp: WorldOp | null;
}

export function createDigAccumulator(): DigAccumulator;

/**
 * Raymarches at 0.15m steps up to 3.4m (with 4-step binary refinement on surface impact).
 * Detects unextracted BuriedChest preservation_clay shells (r = 1.2m) before regular terrain.
 */
export function raycastWorld(
  world: VoxelWorld,
  chests: readonly BuriedChest[],
  origin: readonly [number, number, number],
  direction: readonly [number, number, number],
  maxDist?: number
): RaycastHit | null;

export function rollLuckyMicroDrop(
  stratumId: StratumId,
  chapterId: ChapterId,
  fortune: number,
  rng: Rng
): LuckyDropResult;

/** Advances progressive digging state by dt while left mouse is held with pickaxe equipped. */
export function tickMining(params: {
  dt: number;
  isHoldingDig: boolean;
  origin: readonly [number, number, number];
  direction: readonly [number, number, number];
  world: VoxelWorld;
  chests: BuriedChest[];
  illuminators: ReadonlyArray<{ position: Vec3Tuple; lightLevel?: number }>;
  equipment: EquipmentState;
  chapterId: ChapterId;
  accumulator: DigAccumulator;
  rng: Rng;
}): MiningTickResult;
```

### Detailed Mechanics
1. **Raymarch (`raycastWorld`)**:
   - Normalize `direction`. Step `t` from `0.15` to `maxDist` (`3.4`) in increments of `0.15`.
   - At `p = origin + dir * t`:
     - Check all unextracted `BuriedChest`s: if `distSq(p, chest.position) <= CHEST_INTEGRITY_RULES.clayShellRadiusM ** 2` (`1.2²`), return `{ kind: 'chest_clay', point: p, normal: normalize(p - chest.position), distance: t, stratumId: 'preservation_clay', chestId: chest.id }`.
     - Check `world.sampleDensity(px, py, pz) >= ISO_LEVEL`:
       - Run 4 binary-search iterations between `t - 0.15` and `t` for crisp surface point `hx, hy, hz`.
       - Query `stratumId = world.getStratumAt(hx, hy, hz)`.
       - If `stratumId === 'preservation_clay'`, resolve nearest unextracted chest within `2.0m` → `kind: 'chest_clay'`.
       - If `stratumId === 'bedrock'`, return `kind: 'bedrock'`.
       - Otherwise return `kind: 'terrain'` with `normal = world.computeNormal(hx, hy, hz)`.
2. **Progressive Digging (`tickMining`)**:
   - Look up `pickaxe = getPickaxeTier(equipment.pickaxeLevel)`.
   - Decay `accumulator.swingCooldown = Math.max(0, accumulator.swingCooldown - dt)`.
   - Compute `hit = raycastWorld(...)` (also feeds crosshair HUD).
   - If `!isHoldingDig`: return `'idle'` (keep `digProgress` while aiming within `1.2m` of `targetPos`; clear if aiming farther away).
   - If `equipment.pickaxeDurability <= 0`: return `{ status: 'broken_pickaxe', ... }` (hard lock; zero carving).
   - If `accumulator.swingCooldown > 0`: return `'cooldown'`.
   - If `!hit`: reset accumulator, return `'no_target'`.
   - Set `accumulator.swingCooldown = 1 / pickaxe.swingSpeed`.
   - **Branch A (`hit.kind === 'bedrock'`)**: zero carve, zero durability wear, return `'bedrock_unbreakable'`.
   - **Branch B (`hit.kind === 'chest_clay'`)**:
     - Call `chestResult = applyPickaxeHitToChest(chest)`.
     - Apply wear `calcWearPerSwing(pickaxe.level, STRATA.preservation_clay.recLv, pickaxe.fortune)`.
     - Emit `WorldOp` `{ type: 'chest_damage', chestId: chest.id, source: 'pickaxe' }`.
     - Return `'chest_buffer_triggered'` (1st hit) or `'chest_damaged'` (2nd+ hits).
   - **Branch C (`hit.kind === 'terrain'`)**:
     - Lookup `stratum = STRATA[hit.stratumId]`.
     - If `!accumulator.targetPos` or `dist(hit.point, accumulator.targetPos) > TARGET_RESET_DIST` (`1.2m`) or `accumulator.stratumId !== hit.stratumId`: reset `accumulatedDamage = 0`, lock new `targetPos = [...hit.point]`, `stratumId = hit.stratumId`, `requiredHardness = stratum.hardness`.
     - Apply wear `wear = calcWearPerSwing(pickaxe.level, stratum.recLv, pickaxe.fortune)`, `newDurability = Math.max(0, equipment.pickaxeDurability - wear)`.
     - Add `dmg = calcDamagePerSwing(pickaxe.power, pickaxe.level, stratum.recLv)` to `accumulator.accumulatedDamage`.
     - If `accumulatedDamage < requiredHardness - 1e-9`: return `'swing_hit'` with `digProgress = accumulatedDamage / requiredHardness`.
     - **Breakthrough (`accumulatedDamage >= requiredHardness - 1e-9`)**:
       - Reset `accumulatedDamage = 0`, `targetPos = null`.
       - Call `carve = world.carveSphere(hx, hy, hz, CARVE_RADIUS_PICKAXE, stratum.recLv, { excludeClay: true })`.
       - Call `lightChunks = recomputeLightAround(world, hx, hy, hz, CARVE_RADIUS_PICKAXE, illuminators)`.
       - Roll `drops = rollLuckyMicroDrop(hit.stratumId, chapterId, pickaxe.fortune, rng)`.
       - Construct `WorldOp`: `{ type: 'carve', x: hx, y: hy, z: hz, radius: CARVE_RADIUS_PICKAXE, maxRecLv: stratum.recLv }`.
       - Return `'carved'`.
3. **Lucky Micro-Drop Scaling (`spec.md §3.1` + `LUCKY_DROPS` in `src/data/dropTables.ts`)**:
   - Uses `stratumScale = STRATA[stratumId].rfDropScale` (`0.35 / 0.60 / 0.85 / 1.0`) and `chapterScale = getChapter(chapterId).dropRfMultiplier` (`1.0 / 1.35 / 1.75`):
   - **Ancient Coin (`LUCKY_DROPS.ancient_coin`)**: triggers when `rng() < Math.min(1, 0.18 * fortune)`. Scales `rf` across `[rfMin, rfMax]` (`[8, 45]`) weighted by `stratumScale * chapterScale` with random jitter, clamped strictly to `[8, 45]`.
   - **Ancient Shard (`LUCKY_DROPS.ancient_shard`)**: triggers when `rng() < Math.min(1, 0.07 * fortune)`. Scales `rf` within `[25, 90]`, clamped strictly to `[25, 90]`. Independent `20%` chance (`rng() < 0.20`) awards `shardKp = 2`.

### Vitest Test Cases (`src/engine/__tests__/miningEngine.test.ts`)
1. **Exact 5×4 Mining Simulation (`spec.md §2.3`)**: Drive `tickMining` end-to-end for Pickaxe Lv.1 and Lv.5 against all 4 strata; confirm exact swing count matches `calcSwingsNeeded` (Lv.1 Monolith = `42` swings / `26.25s`, Lv.5 Monolith = `2` swings / `0.77s`, Lv.2 Limestone = `5` swings / `2.78s`).
2. **Broken pickaxe lock**: When `pickaxeDurability === 0`, `tickMining` returns `'broken_pickaxe'` and leaves `world.density` untouched.
3. **Progressive accumulation & target reset**: Hitting `rammed_earth` with Lv.1 takes 4 swings to carve; shifting aim `> 1.2m` after 2 swings resets `accumulatedDamage` to `0`.
4. **WorldOp contract**: Carved result emits `{ type: 'carve', x, y, z, radius: 1.15, maxRecLv }` matching `src/types/game.ts`.
5. **Lucky micro-drop distribution**: Over `10,000` seeded rolls at `fortune = 1.0`, coin rate is `18% ± 1.5%` (`rf ∈ [8, 45]`), shard rate is `7% ± 1.0%` (`rf ∈ [25, 90]`), shard KP bonus `~20%` of shard hits.

---

## T2.2 — Chest Integrity, Buffer, Trowel Extraction & Unboxing (`src/engine/chestEngine.ts`)

### Dependencies
- `src/types/game.ts` (`ArtifactDef`, `ArtifactRarity`, `BuriedChest`, `ChapterId`, `EquipmentLevel`, `MuseumEntry`, `QualityGrade`, `UnopenedChestItem`, `Vec3Tuple`, `WorldOp`)
- `src/data/equipment.ts` (`getTrowelTier`)
- `src/data/dropTables.ts` (`CHEST_INTEGRITY_RULES`, `getQualityGrade`, `compareQualityGrade`, `getAdjustedChestRarityTable`, `calcArtifactKp`, `calcGradeUpgradeKpDelta`)
- `src/data/artifacts.ts` (`getArtifactsByChapter`, `getArtifactsByChapterAndRarity`)
- `src/engine/prng.ts` (`Rng`)
- `src/engine/voxelWorld.ts` (`VoxelWorld`)
- `src/engine/voxelLighting.ts` (`recomputeLightAround`)

### Exact Exports & Function Signatures

```ts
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
  progress: number;                // 0..1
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

/** 1st pickaxe hit sets bufferTriggered=true with 0 damage; subsequent hits -20% (floor 20%). */
export function applyPickaxeHitToChest(chest: BuriedChest): ChestHitResult;

/** Bomb blast within <= 3.5m bypasses buffer and subtracts -40% (floor 20%). */
export function applyBlastDamageToChest(chest: BuriedChest): ChestHitResult;

/** Cleans preservation clay with Trowel & Brush; extracts chest to bag when clayRemaining <= 0. */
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
}): TrowelCleanResult;

/** Opens a chest at Camp Appraisal Table: rolls rarity via getAdjustedChestRarityTable, resolves duplicates. */
export function openChest(
  chestItem: UnopenedChestItem,
  museum: Readonly<Record<string, MuseumEntry>>,
  rng: Rng,
  nowMs?: number
): UnboxResult;
```

### Detailed Rules & Edge Cases
1. **Buffer & Damage Floor** (using `CHEST_INTEGRITY_RULES` from `src/data/dropTables.ts`):
   - `applyPickaxeHitToChest`:
     - If `!chest.bufferTriggered`: set `chest.bufferTriggered = true`, apply `firstPickaxeHitDamage` (`0`), return `event: 'buffer_triggered'`.
     - Else: `next = Math.max(CHEST_INTEGRITY_RULES.minIntegrity, chest.integrity - CHEST_INTEGRITY_RULES.subsequentPickaxeHitDamage)` (`floor 20`, `-20`), update `chest.integrity`, return `event: 'damaged'`.
   - `applyBlastDamageToChest`:
     - Sets `chest.bufferTriggered = true`, `next = Math.max(20, chest.integrity - CHEST_INTEGRITY_RULES.bombHitDamage)` (`-40`, floor `20`).
2. **Trowel Cleaning (`[2]`)**:
   - `cleanSec = getTrowelTier(trowelLevel).cleanSec` (`3.0 / 2.4 / 1.9 / 1.5 / 1.1`).
   - `deltaClay = (100 / cleanSec) * dt`; `chest.clayRemaining = Math.max(0, chest.clayRemaining - deltaClay)`.
   - When `clayRemaining <= 0`:
     - If `currentBagCount >= bagCapacity`: keep `extracted = false`, return `'bag_full'` (chest is never lost).
     - Else: mark `chest.extracted = true`, clear clay shell `world.carveSphere(px, py, pz, CHEST_INTEGRITY_RULES.clayShellRadiusM + 0.15, 4, { excludeClay: false })` + `recomputeLightAround(...)`, compute `grade = getQualityGrade(chest.integrity)`, emit `WorldOp` `{ type: 'chest_extracted', chestId: chest.id, tier: chest.tier, integrity: chest.integrity, grade }`.
3. **Unboxing & 3-Branch Duplicate Handling**:
   - Compute probabilities via `getAdjustedChestRarityTable(chestItem.tier, chestItem.grade)` from `src/data/dropTables.ts` (single source of truth; guaranteed sum `1.0`).
   - Roll `rolledRarity` deterministically via `rng()`.
   - Select candidate pool via `getArtifactsByChapterAndRarity(chestItem.chapterId, rolledRarity)` (fallback to `getArtifactsByChapter(chestItem.chapterId)` if empty) and pick uniformly via `rng()`.
   - **Branch 1 — New (`!existing`)**: `kpGained = calcArtifactKp(artifact.baseKp, chestItem.grade)`, `rfGained = 0`, `discoveredCount = 1`.
   - **Branch 2 — Upgrade (`compareQualityGrade(chestItem.grade, existing.bestGrade) > 0`)**: `kpGained = calcGradeUpgradeKpDelta(artifact.baseKp, existing.bestGrade, chestItem.grade)`, `rfGained = 0`, `bestGrade = chestItem.grade`, `discoveredCount + 1`.
   - **Branch 3 — Same/Lower (`<= 0`)**: `kpGained = 0`, `rfGained = artifact.duplicateRf`, `discoveredCount + 1`.

### Vitest Test Cases (`src/engine/__tests__/chestEngine.test.ts`)
1. **Buffer & damage floor**: 1st pickaxe hit → `bufferTriggered === true`, `integrity === 100`; hits 2–5 → `80 → 60 → 40 → 20`; hit 6 stays `20`.
2. **Trowel extraction & bag full safety**: Lv.1 (`3.0s`) for `1.5s` → `clayRemaining ≈ 50`; full bag prevents extraction (`'bag_full'`, `extracted === false`); free slot extracts at `integrity = 100`, `grade = 'S'`, removes clay from `VoxelWorld`, emits `chest_extracted` `WorldOp`.
3. **All 3 unboxing branches**:
   - Branch 1 (new discovery): awards `calcArtifactKp`, `rfGained === 0`.
   - Branch 2 (upgrade B → S on `legendary` `180 KP`): upgrades `bestGrade` to `'S'`, awards `90 KP`, `rfGained === 0`.
   - Branch 3 (duplicate S → A on `epic`): preserves `'S'`, awards `0 KP` + `520 RF`, increments `discoveredCount`.

---

## T2.3 — Field Toolkit: Radar GPR, Bombs, Flashlight, Ladders, Illuminators & Spray Paint

### Files
- `src/engine/radarEngine.ts`
- `src/engine/bombEngine.ts`
- `src/engine/fieldToolsEngine.ts` *(pure Track A helpers for Flashlight battery, Ladder placement/retrieval, Illuminator placement, Spray decals)*

### A. `src/engine/radarEngine.ts`

```ts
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

export function scanRadar(params: {
  playerPos: readonly [number, number, number];
  playerYaw: number;
  chests: readonly BuriedChest[];
  radarLevel: EquipmentLevel;
  hintedChestId: string | null;
}): RadarScanResult;
```

- Uses `tierDef = getRadarTier(radarLevel)` from `src/data/equipment.ts` (never raw 1-indexed array lookup!).
- Always includes unextracted `hintedChestId` even outside `tierDef.scanRadiusM` with directional hint enabled.

### B. `src/engine/bombEngine.ts`

```ts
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
  hit: RaycastHit
): ActiveBomb;

/** Decrements fuseRemainingSec by dt; detonates at <= 0, carves sphere, updates light, damages chests <= 3.5m. */
export function tickBombs(params: {
  bombs: readonly ActiveBomb[];
  dt: number;
  world: VoxelWorld;
  chests: BuriedChest[];
  illuminators: ReadonlyArray<{ position: Vec3Tuple; lightLevel?: number }>;
}): BombTickResult;
```

- **Exact `ActiveBomb` Contract (`src/types/game.ts`)**:
  - Reads specs directly from `CONSUMABLES_BY_ID[variant]` (`fuseSec: 2.5`, `blastRadiusM: 2.6 | 3.0`, `maxBreakableRecLv: 3 | 4`, `chestDamageRadiusM: 3.5`).
  - `createPlacedBomb` populates `{ id, variant, position, normal, fuseRemainingSec: 2.5, blastRadiusM, maxBreakableRecLv, detonated: false }`.
  - On detonation (`fuseRemainingSec <= 0`): sets `detonated = true`, calls `world.carveSphere(bx, by, bz, bomb.blastRadiusM, bomb.maxBreakableRecLv, { excludeClay: true })`, calls `recomputeLightAround(...)`, damages every unextracted chest within `<= CHEST_INTEGRITY_RULES.bombDamageRadiusM` (`3.5m`) via `applyBlastDamageToChest(chest)` (`-40%`, floor `20%`), emits `WorldOp` `{ type: 'carve', x: bx, y: by, z: bz, radius: bomb.blastRadiusM, maxRecLv: bomb.maxBreakableRecLv }`.

### C. `src/engine/fieldToolsEngine.ts`

```ts
export interface FlashlightTickResult {
  battery: number;           // 0..100
  isLow: boolean;            // 0 < battery < FLASHLIGHT_LOW_BATTERY_THRESHOLD (20)
  isDepleted: boolean;       // battery <= 0
  intensityScale: number;    // 0..1 including smooth flicker when low
  rangeM: number;            // getFlashlightTier(lv).rangeM or FLASHLIGHT_EMERGENCY_RANGE_M (2m)
}

export function tickFlashlight(
  equipment: EquipmentState,
  dt: number,
  inCampZone: boolean,
  elapsedTimeSec: number
): FlashlightTickResult;

export function applyBatteryPack(
  equipment: EquipmentState,
  consumables: ConsumablesInventory
): { applied: boolean; newBattery: number; remainingPacks: number };

export function tryPlaceLadder(
  id: string,
  hit: RaycastHit,
  existingLadders: readonly PlacedLadder[],
  nowMs?: number
): PlacedLadder | null;

export function findRetrievableLadder(
  origin: readonly [number, number, number],
  direction: readonly [number, number, number],
  ladders: readonly PlacedLadder[],
  maxDist?: number
): PlacedLadder | null;

export function placeIlluminatorInWorld(
  id: string,
  hit: RaycastHit,
  world: VoxelWorld,
  nowMs?: number
): { illuminator: PlacedIlluminator; affectedChunks: number[]; worldOp: WorldOp };

export function createSprayMark(
  id: string,
  hit: RaycastHit,
  symbol: SpraySymbol,
  color: SprayColorHex,
  nowMs?: number
): { spray: SprayMark; worldOp: WorldOp };
```

- Uses `getFlashlightTier`, `FLASHLIGHT_LOW_BATTERY_THRESHOLD` (`20`), `FLASHLIGHT_EMERGENCY_RANGE_M` (`2`), `CONSUMABLES_BY_ID.battery_pack.batteryRestorePct` (`50`), `CONSUMABLES_BY_ID.ladder.ladderHeightM` (`3`), `CONSUMABLES_BY_ID.illuminator.lightRadiusM` (`7`), `CONSUMABLES_BY_ID.illuminator.lightLevel` (`14`), `SPRAY_SYMBOLS`, `SPRAY_COLORS` (`'#22D3EE' | '#FACC15' | '#4ADE80' | '#FB7185'`).
- `PlacedLadder` uses exact field `heightM: 3`, `placedAt`.
- `PlacedIlluminator` uses exact fields `radiusM: 7`, `lightLevel: 14`, `placedAt`.
- `SprayMark` uses exact `SpraySymbol` and `SprayColorHex` types from `src/types/game.ts`.

### Vitest Test Cases (`src/engine/__tests__/toolkit.test.ts`)
1. **Radar tier progression**: Chest at `18m` invisible to Lv.1 (`6m`) & Lv.3 (`15m`), detected with tier color by Lv.4 (`22m`), returns `worldPosition` only at Lv.5 (`30m`).
2. **Hinted chest override**: `hintedChestId` at `40m` appears at Radar Lv.1 with `isHinted === true` and non-null `relativeAngleRad`.
3. **Standard vs Seismic bomb on Monolith**: `bomb_standard` (`maxBreakableRecLv = 3`) carves `ancient_limestone` but leaves `sealed_monolith` intact; `bomb_seismic` (`maxBreakableRecLv = 4`) carves `sealed_monolith`, never carves `bedrock` or `preservation_clay`.
4. **Bomb blast vs Chest Integrity**: Blast at `3.0m` (`<= 3.5m`) reduces `100% → 60%`; blast at `4.0m` (`> 3.5m`) deals `0`; repeated blasts clamp at `20%`.
5. **Flashlight drain, pack & camp recharge**: Lv.1 (`240s`) drains `25%` over `60s`; `applyBatteryPack` restores `+50%` (clamped `100%`) and decrements `battery_pack`; `inCampZone = true` recharges to `100%`.
6. **Ladder, Illuminator & Spray contracts**: Vertical wall ladder succeeds with `heightM === 3`, flat floor returns `null`, `findRetrievableLadder` hits it along look ray; illuminator lights 7-voxel radius via `voxelLighting`; spray accepts valid `SprayColorHex` (`#FB7185`, etc.).

---

## T2.4 — Runtime Container & Zustand Store + Persistence (`src/store/worldRuntime.ts`, `src/store/useGameStore.ts`)

### Cross-Track Runtime & UI Contracts (100% Unified with M3 `plans/phase-m3-scene-ui.md`)

```ts
// Shared between Track A (worldRuntime.ts) and Track B (DigParticles, soundSynth, CampScene)
export interface DigFxEvent {
  kind: 'debris' | 'spark' | 'coin' | 'shard' | 'clay_dust' | 'explosion';
  position: Vec3Tuple;
  normal?: Vec3Tuple;
  colorHex: string;
  count: number;
  amountRf?: number;
  amountKp?: number;
}

export interface AudioEvent {
  kind:
    | 'dig_hit' | 'dig_carve' | 'clay_buffer' | 'clay_damage'
    | 'brush_sweep' | 'chest_extracted' | 'radar_ping'
    | 'coin_drop' | 'shard_drop' | 'bomb_tick' | 'bomb_explode'
    | 'unbox_fanfare' | 'tool_switch' | 'flashlight_toggle'
    | 'ladder_place' | 'illuminator_place' | 'spray_use' | 'ui_click';
  stratumId?: StratumId;
  proximity?: number;     // 0..1 for radar_ping
  progress?: number;      // 0..1 for bomb_tick
  isSeismic?: boolean;
  rarity?: ArtifactRarity;
}

export type ActiveModalId =
  | null
  | 'chest_unbox'
  | 'forge_shop'
  | 'lore_desk'
  | 'chapter_map'
  | 'artifact_inspect'
  | 'coop_lobby';

export type InteractableKind =
  | 'appraisal_desk'
  | 'forge_shop'
  | 'lore_desk'
  | 'museum_portal'
  | 'chapter_map'
  | 'museum_pedestal'
  | 'placed_ladder';

export interface WorldInteractable {
  id: string;
  kind: InteractableKind;
  position: Vec3Tuple;
  radiusM: number;
  labelVi: string;
  artifactId?: string;
}

export interface CrosshairTarget {
  kind: 'none' | 'stratum' | 'chest_clay' | 'interactable';
  distance: number;
  stratumId?: StratumId;
  digProgress?: number;     // 0..1
  chestId?: string;
  chestTier?: ChestTier;
  clayRemaining?: number;   // 0..100
  integrity?: number;       // 20..100
  interactableKind?: InteractableKind;
  interactableId?: string;
  labelVi?: string;
}
```

### Strict State Boundary (`AGENTS.md §2.2` & `PLAN.md §1`)

| Lives in `worldRuntime.ts` (Mutable, Zero React Re-renders) | Lives in `useGameStore.ts` (Zustand, Atomic Selectors) |
| :--- | :--- |
| `VoxelWorld` (`density`, `material`, `light`, `dirtyChunks`) | `PlayerProgress` (`rf`, `kp`, `unlockedChapters`, `currentChapter`, `currentSiteSeed`, `equipment`, `consumables`, `chestBag`, `museum`, `hintedChestId`) |
| `buriedChests[]`, `placedLadders[]`, `placedIlluminators[]`, `sprayMarks[]`, `activeBombs[]`, `interactables[]` | `activeTool`, `bombVariant`, `spraySymbolIndex`, `sprayColorIndex`, `answeredQuizIds` |
| `playerPhysics` (60 Hz), `digAccumulator`, `surfaceY`, `spawnPoint`, `campCenter`, `entrancePoint` | `uiMode` (`UiMode`), `activeModal` (`ActiveModalId`), `inspectedArtifactId`, `soundMuted` |
| `fxQueue: DigFxEvent[]`, `audioQueue: AudioEvent[]` | Low-freq HUD mirrors: `crosshairTarget: CrosshairTarget`, `digProgress`, `bufferBannerUntilMs`, `lastDropToast`, `lastRadarScan`, `retreatHoldProgress` |
| `worldVersion`, `worldEntitiesVersion` | Persistence actions (`saveToLocalStorage`, `loadFromLocalStorage`, `resetProgress`) |

### A. `src/store/worldRuntime.ts`

```ts
export class WorldRuntime {
  voxelWorld: VoxelWorld;
  buriedChests: BuriedChest[];
  placedLadders: PlacedLadder[];
  placedIlluminators: PlacedIlluminator[];
  sprayMarks: SprayMark[];
  activeBombs: ActiveBomb[];
  interactables: WorldInteractable[];
  playerPhysics: PlayerPhysicsState;
  digAccumulator: DigAccumulator;
  surfaceY: number;
  spawnPoint: Vec3Tuple;
  campCenter: Vec3Tuple;
  entrancePoint: Vec3Tuple;

  worldVersion: number;           // Bumped on site/chapter reset (triggers Track B .dispose())
  worldEntitiesVersion: number;   // Bumped when entity arrays add/remove items

  readonly fxQueue: DigFxEvent[];
  readonly audioQueue: AudioEvent[];

  constructor();
  initSite(chapterId: ChapterId, seed: number): void;
  applyWorldOp(op: WorldOp): number[]; // Deterministic replay hook for M5 Co-op
  registerInteractables(items: WorldInteractable[]): void;
  pushFx(ev: DigFxEvent): void;
  pushAudio(ev: AudioEvent): void;
  drainFxQueue(): DigFxEvent[];
  drainAudioQueue(): AudioEvent[];
}

export const worldRuntime: WorldRuntime;
```

### B. `src/store/useGameStore.ts`

#### Persistence Schema Versioning & Isolated Storage Adapter
```ts
export const SAVE_STORAGE_KEY = 'geovault_save_v1';
export const CURRENT_SAVE_SCHEMA_VERSION = 1;

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PersistedSaveEnvelope {
  schemaVersion: number;
  savedAt: number;
  progress: PlayerProgress;
  answeredQuizIds: string[];
}

export function createDefaultProgress(initialSeed?: number): PlayerProgress;
export function serializeSave(progress: PlayerProgress, answeredQuizIds: string[], nowMs?: number): string;
export function deserializeSave(raw: string): { progress: PlayerProgress; answeredQuizIds: string[] } | null;
export function setStorageAdapter(adapter: StorageAdapter): void;
```

- **Track A Safe Default Adapter**: Accesses `globalThis.localStorage` behind a `try/catch` feature check (`typeof globalThis !== 'undefined' && 'localStorage' in globalThis`), NEVER touching `window`. Vitest injects an in-memory `StorageAdapter` via `setStorageAdapter`.
- **Schema Migration & Validation**: `deserializeSave` safely catches malformed JSON, checks `schemaVersion`, fills missing fields from `createDefaultProgress()`, clamps equipment levels `1..5`, durability `0..maxDur`, battery `0..100`, and returns `null` if unrecoverable.

#### Store Interface & Economy Actions

```ts
export type UpgradeSlot = 'pickaxe' | 'trowel' | 'radar' | 'flashlight' | 'backpack';

export interface GameStoreState extends PlayerProgress {
  answeredQuizIds: string[];

  // Transient HUD/session state (not persisted)
  activeTool: ActiveToolId;
  bombVariant: BombVariant;
  spraySymbolIndex: number;
  sprayColorIndex: number;
  uiMode: UiMode;
  activeModal: ActiveModalId;
  inspectedArtifactId: string | null;
  soundMuted: boolean;
  crosshairTarget: CrosshairTarget;
  digProgress: number;
  bufferBannerUntilMs: number;
  lastDropToast: { rf: number; kp: number; kind: 'coin' | 'shard'; atMs: number } | null;
  lastRadarScan: RadarScanResult | null;
  retreatHoldProgress: number; // 0..1

  // UI & Tool Actions
  setActiveTool(tool: ActiveToolId): void;
  cycleSecondaryMode(shiftHeld?: boolean): void;
  setUiMode(mode: UiMode): void;
  openModal(modal: Exclude<ActiveModalId, null>, artifactId?: string): void;
  closeModal(): void;
  toggleSoundMuted(): void;
  toggleFlashlight(): void;

  // Economy & Progression Actions
  addRewards(rf: number, kp?: number): void;
  getPickaxeRepairCost(): number;
  repairPickaxe(): { repaired: number; costRf: number };
  upgradeEquipment(slot: UpgradeSlot): boolean;
  buyConsumable(itemId: ConsumableId, qty?: number): boolean;
  useBatteryPackAction(): boolean;
  consumeInventoryItem(itemId: ConsumableId): boolean;
  refundLadder(): void;
  addExtractedChest(item: UnopenedChestItem): boolean;
  openNextChest(uid?: string, rng?: Rng): UnboxResult | null;
  unlockChapter(chapterId: ChapterId): boolean;
  selectChapter(chapterId: ChapterId, seed?: number): boolean;
  generateNewSiteSeed(seed?: number): number;
  claimLoreQuizReward(quizId: string, answerIndex: number): {
    correct: boolean;
    kpGained: number;
    hintedChestId: string | null;
  };

  // Persistence
  saveToLocalStorage(): void;
  loadFromLocalStorage(): boolean;
  resetProgress(seed?: number): void;
}
```

#### Exact Economy Action Rules
- **`repairPickaxe()`**:
  - Uses `calcRepairCostRf(equipment.pickaxeLevel, equipment.pickaxeDurability)` (`Math.ceil(missing * 0.4)`).
  - If `rf >= fullCost`: deduct `fullCost`, restore `pickaxeDurability = maxDur`.
  - Partial fallback (anti-softlock): if `0 < rf < fullCost`, repair `affordable = Math.floor(rf / REPAIR_COST_PER_DURABILITY)`, deduct `Math.ceil(affordable * REPAIR_COST_PER_DURABILITY)`, add `affordable` durability.
- **`upgradeEquipment(slot)`**:
  - Reads next tier via `getPickaxeTier` / `getTrowelTier` / `getRadarTier` / `getFlashlightTier` / `getBackpackTier` (`level + 1`).
  - Checks `level < 5 && rf >= nextTier.upgradeCostRf` (exact field name in `src/types/game.ts`!).
  - Deducts `nextTier.upgradeCostRf`, increments level; upgrading `pickaxe` sets `pickaxeDurability = nextTier.maxDurability`; upgrading `flashlight` sets `flashlightBattery = 100`.
- **`buyConsumable(itemId, qty = 1)`**:
  - Reads `def = CONSUMABLES_BY_ID[itemId]`. Total cost `def.costRf * qty`.
  - Checks `rf >= totalCost`, deducts `totalCost`, increments `consumables[def.inventoryKey] += def.grantAmount * qty` (automatically gives `+12` `spray_paint_charges` per `spray_paint`!).
- **`unlockChapter(chapterId)`**:
  - Checks `isChapterUnlockable(chapterId, kp)` (`0 / 350 / 900 KP`). Cumulative unlock (does NOT deduct `KP`).
- **`claimLoreQuizReward(quizId, answerIndex)`**:
  - Looks up `quiz = LORE_QUIZZES_BY_ID[quizId]`. Prevents double-claim via `answeredQuizIds`.
  - On correct answer: adds `quiz.kpReward` to `kp`, records `quizId`, and if `quiz.grantsChestHint`, selects an unextracted `royal_chest` (fallback `rare_chest`, fallback `common_chest`) from `worldRuntime.buriedChests` as `hintedChestId`.
- **Auto-Save Trigger Points**: Saves after `repairPickaxe`, `upgradeEquipment`, `buyConsumable`, `addExtractedChest`, `openNextChest`, `unlockChapter`, `selectChapter`, `generateNewSiteSeed`, `claimLoreQuizReward` (never on per-swing ticks).

### Vitest Test Cases (`src/engine/__tests__/storeEconomy.test.ts`)
1. **Default starting state**: Starts in `dong_son` with `currentSiteSeed = getChapter('dong_son').defaultSeed` (`1001`), `pickaxeLevel = 1`, `durability = 100`, `flashlightBattery = 100`, `backpackLevel = 1` (`3` slots), runs in Node with zero `window`.
2. **Full economy loop**:
   - Add `+400 RF`, lower durability to `50/100` → `repairPickaxe()` costs `20 RF`, restores `100/100`.
   - `upgradeEquipment('pickaxe')` deducts `upgradeCostRf` (`300 RF`), sets Lv.2 with `180/180` durability.
   - `buyConsumable('spray_paint', 1)` deducts `30 RF`, adds `+12` `spray_paint_charges`.
   - `buyConsumable('bomb_seismic', 1)` fails when `rf < 180`.
3. **Chest bag capacity & unboxing**: Respects `getBackpackTier(backpackLevel).chestSlots`; `openNextChest(uid?)` pops chest, updates `museum`, awards `KP` or duplicate `RF`.
4. **Chapter unlock & site reset**: `unlockChapter('cham_pa')` fails at `349 KP`, succeeds at `350 KP` without subtracting `KP`; `generateNewSiteSeed(777)` updates `currentSiteSeed`, regenerates `worldRuntime.voxelWorld`, increments `worldRuntime.worldVersion`.
5. **Lore quiz anti-double-claim & hint**: Correct answer awards `quiz.kpReward` and assigns valid `hintedChestId`; duplicate claim yields `0 KP`.
6. **Persistence round-trip & corruption resilience**: `saveToLocalStorage()` → `loadFromLocalStorage()` via injected mock `StorageAdapter` restores full progress identically; malformed JSON returns `false` cleanly without throwing.

---

## M2 Verification Gate Checklist

Before marking M2 complete in [TASK.md](../TASK.md):
- [ ] `npx tsc --noEmit` — 0 TypeScript errors (`strict: true`, `noUnusedLocals: true`).
- [ ] `npx vitest run` — 100% pass across all M0, M1, and M2 test suites (`miningEngine.test.ts`, `chestEngine.test.ts`, `toolkit.test.ts`, `storeEconomy.test.ts`).
- [ ] Full headless gameplay integration test passes: `generateSite` → `scanRadar` → `tickMining` (breaks stratum + lucky drop) → hit `preservation_clay` (Buffer 0 damage) → `tickTrowelClean` (extracts 100% Grade S chest) → `openNextChest` (awards Dong Son artifact + KP) → `upgradeEquipment('pickaxe')` → Lv.2 breaks `rammed_earth` in 2 swings.
- [ ] Static import audit: zero imports of `three`, `@react-three/*`, `window`, or `document` in `src/engine/` and `src/store/`.
