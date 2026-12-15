export type Vec3Tuple = [number, number, number];

export type EquipmentLevel = 1 | 2 | 3 | 4 | 5;

export type UiMode = 'exploring' | 'modal' | 'paused';

export type StratumId =
  | 'air'
  | 'alluvial_sand'     // Tầng 1: Đất bồi & Cát phủ (hardness 20)
  | 'rammed_earth'      // Tầng 2: Đất nện & Gạch vỡ (hardness 65)
  | 'ancient_limestone' // Tầng 3: Đá vôi & Đá ong cổ (hardness 160)
  | 'sealed_monolith'   // Tầng 4: Đá Phong Ấn Cổ (hardness 420)
  | 'preservation_clay' // Lớp vỏ bọc Rương (hardness 30 - Bay & Chổi)
  | 'bedrock';          // Đáy bản đồ (không phá được)

export type SolidStratumId = Exclude<StratumId, 'air'>;

export type DiggableStratumId =
  | 'alluvial_sand'
  | 'rammed_earth'
  | 'ancient_limestone'
  | 'sealed_monolith';

export type ChapterId = 'dong_son' | 'cham_pa' | 'imperial_citadel';
export type ChestTier = 'common_chest' | 'rare_chest' | 'royal_chest';
export type ArtifactRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type QualityGrade = 'S' | 'A' | 'B';

export type ActiveToolId =
  | 'pickaxe'
  | 'trowel_brush'
  | 'radar'
  | 'ladder'
  | 'illuminator'
  | 'spray_paint'
  | 'bomb';

export type ConsumableId =
  | 'battery_pack'
  | 'illuminator'
  | 'ladder'
  | 'spray_paint'
  | 'bomb_standard'
  | 'bomb_seismic';

export type BombVariant = 'bomb_standard' | 'bomb_seismic';

export type SpraySymbol = 'arrow' | 'cross' | 'star';

export type SprayColorHex = '#22D3EE' | '#FACC15' | '#4ADE80' | '#FB7185';

export interface StratumDef {
  id: StratumId;
  numericId: number;
  nameVi: string;
  color: string;
  accentColor?: string;
  hardness: number;
  recLv: number;
  spark: boolean;
  strongSpark: boolean;
  breakableByPickaxe: boolean;
  requiresTrowel: boolean;
  rfDropScale: number;
  descriptionVi: string;
}

export interface ChapterStratumPalette {
  alluvial_sand: string;
  rammed_earth: string;
  ancient_limestone: string;
  sealed_monolith: string;
  sealed_monolith_vein: string;
  preservation_clay: string;
  preservation_clay_glint: string;
  bedrock: string;
  skyTint: string;
  fogColor: string;
}

export interface ChapterDepthConfig {
  surfaceY: number;
  bedrockMaxY: number;
  /** Y thresholds (from top down): y >= alluvialMinY -> alluvial_sand, etc. */
  alluvialMinY: number;
  rammedEarthMinY: number;
  limestoneMinY: number;
  /** Noise warp amplitude (in voxels) for organic geological horizons */
  horizonNoiseAmplitude: number;
  /** Number of buried chests to place per tier in this chapter */
  chestCounts: Record<ChestTier, number>;
  /** Minimum Euclidean distance (meters) between any two buried chests */
  minChestSpacingM: number;
}

export interface ChapterDef {
  id: ChapterId;
  order: 1 | 2 | 3;
  nameVi: string;
  shortNameVi: string;
  eraSummaryVi: string;
  descriptionVi: string;
  unlockKp: number;
  defaultSeed: number;
  dropRfMultiplier: number;
  palette: ChapterStratumPalette;
  depthConfig: ChapterDepthConfig;
}

export interface PickaxeTierDef {
  level: EquipmentLevel;
  nameVi: string;
  power: number;
  swingSpeed: number;
  maxDurability: number;
  fortune: number;
  upgradeCostRf: number;
  accentColor: string;
}

export interface TrowelTierDef {
  level: EquipmentLevel;
  nameVi: string;
  cleanSec: number;
  upgradeCostRf: number;
}

export interface RadarTierDef {
  level: EquipmentLevel;
  nameVi: string;
  scanRadiusM: number;
  showsDirection: boolean;
  showsDistance: boolean;
  showsTierColor: boolean;
  showsXrayOutline: boolean;
  featureVi: string;
  upgradeCostRf: number;
}

export interface FlashlightTierDef {
  level: EquipmentLevel;
  nameVi: string;
  durationSec: number;
  rangeM: number;
  upgradeCostRf: number;
}

export interface BackpackTierDef {
  level: EquipmentLevel;
  nameVi: string;
  chestSlots: number;
  upgradeCostRf: number;
}

export interface ConsumableDef {
  id: ConsumableId;
  nameVi: string;
  descriptionVi: string;
  costRf: number;
  inventoryKey: keyof ConsumablesInventory;
  grantAmount: number;
  /** Keybinding hint shown in shop/HUD */
  hotkey: string;
  /** Optional item-specific stats */
  batteryRestorePct?: number;
  lightRadiusM?: number;
  lightLevel?: number;
  ladderHeightM?: number;
  fuseSec?: number;
  blastRadiusM?: number;
  maxBreakableRecLv?: number;
  chestDamageRadiusM?: number;
  chestIntegrityPenalty?: number;
}

export interface EquipmentTierDefs {
  pickaxe: readonly PickaxeTierDef[];
  trowel: readonly TrowelTierDef[];
  radar: readonly RadarTierDef[];
  flashlight: readonly FlashlightTierDef[];
  backpack: readonly BackpackTierDef[];
  consumables: readonly ConsumableDef[];
}

export type KeybindingAction =
  | 'move_forward'
  | 'move_backward'
  | 'move_left'
  | 'move_right'
  | 'jump_climb'
  | 'sprint'
  | 'tool_pickaxe'
  | 'tool_trowel_brush'
  | 'tool_radar'
  | 'flashlight_or_interact'
  | 'tool_ladder'
  | 'retrieve_ladder'
  | 'tool_illuminator'
  | 'tool_spray_paint'
  | 'tool_bomb'
  | 'cycle_tool_variant'
  | 'use_battery_pack'
  | 'emergency_retreat';

export interface KeybindingDef {
  action: KeybindingAction;
  code: string;
  label: string;
  descriptionVi: string;
  hotbarSlot?: boolean;
}

export interface BuriedChest {
  id: string;
  tier: ChestTier;
  position: Vec3Tuple;
  clayRemaining: number;     // 100 -> 0 khi gọt bằng Bay & Chổi
  integrity: number;         // 20 -> 100
  bufferTriggered: boolean;  // Nhát cuốc đầu chỉ cảnh báo, không trừ integrity
  extracted: boolean;
}

export interface UnopenedChestItem {
  uid: string;
  chapterId: ChapterId;
  tier: ChestTier;
  integrity: number;
  grade: QualityGrade;
}

export interface ArtifactDef {
  id: string;
  chapterId: ChapterId;
  nameVi: string;
  rarity: ArtifactRarity;
  eraVi: string;             // VD: "Thế kỷ VII–I TCN (Văn hóa Đông Sơn)"
  materialVi: string;        // VD: "Đồng thau đúc khuôn hai mang"
  summaryVi: string;         // 3–4 dòng sử học ngắn gọn, chuẩn xác
  baseKp: number;
  duplicateRf: number;
  meshKind: string;          // Khóa dựng procedural 3D mesh trong Bảo tàng
}

export interface MuseumEntry {
  artifactId: string;
  bestGrade: QualityGrade;
  discoveredCount: number;
  firstFoundAt: number;
}

export interface EquipmentState {
  pickaxeLevel: EquipmentLevel;
  pickaxeDurability: number;
  trowelLevel: EquipmentLevel;
  radarLevel: EquipmentLevel;
  flashlightLevel: EquipmentLevel;
  flashlightBattery: number; // 0..100
  flashlightOn: boolean;
  backpackLevel: EquipmentLevel;
}

export interface ConsumablesInventory {
  battery_pack: number;
  illuminator: number;
  ladder: number;
  spray_paint_charges: number;
  bomb_standard: number;
  bomb_seismic: number;
}

export interface PlacedLadder {
  id: string;
  position: Vec3Tuple;       // Base position of the ladder segment
  normal: Vec3Tuple;         // Outward wall normal
  heightM: number;           // Default 3.0m
  placedAt: number;
}

export interface PlacedIlluminator {
  id: string;
  position: Vec3Tuple;
  normal: Vec3Tuple;
  radiusM: number;           // Default 7m
  lightLevel: number;        // Default 14 (0..15)
  placedAt: number;
}

export interface SprayMark {
  id: string;
  position: Vec3Tuple;
  normal: Vec3Tuple;
  symbol: SpraySymbol;
  color: SprayColorHex;
  placedAt: number;
}

export interface ActiveBomb {
  id: string;
  variant: BombVariant;
  position: Vec3Tuple;
  normal: Vec3Tuple;
  fuseRemainingSec: number;  // 2.5 -> 0
  blastRadiusM: number;      // 2.6m (standard) or 3.0m (seismic)
  maxBreakableRecLv: number; // 3 (standard) or 4 (seismic)
  detonated: boolean;
}

export interface PlayerProgress {
  rf: number;                // Ngân Sách / Xu Vàng Cổ
  kp: number;                // Điểm Tri Thức
  unlockedChapters: ChapterId[];
  currentChapter: ChapterId;
  currentSiteSeed: number;
  equipment: EquipmentState;
  consumables: ConsumablesInventory;
  chestBag: UnopenedChestItem[];
  museum: Record<string, MuseumEntry>;
  hintedChestId: string | null; // Tọa độ gợi ý từ Bàn Tư Liệu
}

export type WorldOp =
  | {
      seq?: number;
      type: 'carve';
      x: number;
      y: number;
      z: number;
      radius: number;
      maxRecLv: number;
    }
  | {
      seq?: number;
      type: 'place_ladder';
      ladder: PlacedLadder;
    }
  | {
      seq?: number;
      type: 'remove_ladder';
      ladderId: string;
    }
  | {
      seq?: number;
      type: 'place_illuminator';
      illuminator: PlacedIlluminator;
    }
  | {
      seq?: number;
      type: 'place_spray';
      spray: SprayMark;
    }
  | {
      seq?: number;
      type: 'place_bomb';
      bomb: ActiveBomb;
    }
  | {
      seq?: number;
      type: 'chest_damage';
      chestId: string;
      source: 'pickaxe' | 'bomb';
    }
  | {
      seq?: number;
      type: 'chest_clean';
      chestId: string;
      deltaClay: number;
    }
  | {
      seq?: number;
      type: 'chest_extracted';
      chestId: string;
      tier: ChestTier;
      integrity: number;
      grade: QualityGrade;
    };

export interface LoreQuizDef {
  id: string;
  chapterId: ChapterId;
  titleVi: string;
  loreExcerptVi: string;
  questionVi: string;
  optionsVi: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanationVi: string;
  kpReward: number;
  grantsChestHint: boolean;
}

export type LuckyDropKind = 'ancient_coin' | 'ancient_shard';

export interface LuckyDropDef {
  id: LuckyDropKind;
  nameVi: string;
  baseChance: number;
  rfMin: number;
  rfMax: number;
  kpChance: number;
  kpAmount: number;
}

export type RarityProbabilities = Record<ArtifactRarity, number>;

export interface QualityGradeRule {
  grade: QualityGrade;
  rank: 1 | 2 | 3;
  minIntegrity: number;
  maxIntegrity: number;
  kpMultiplier: number;
  rarityBoost: number;
  labelVi: string;
  color: string;
}

export interface ChestTierDropTable {
  tier: ChestTier;
  nameVi: string;
  radarColor: string;
  targetStratum: DiggableStratumId;
  baseProbabilities: RarityProbabilities;
}

export interface RarityRewardDef {
  rarity: ArtifactRarity;
  labelVi: string;
  color: string;
  baseKp: number;
  duplicateRf: number;
}

export interface ChestIntegrityRules {
  initialIntegrity: number;
  minIntegrity: number;
  initialClay: number;
  clayShellRadiusM: number;
  firstPickaxeHitDamage: number;
  subsequentPickaxeHitDamage: number;
  bombDamageRadiusM: number;
  bombHitDamage: number;
}

export interface DropTablesConfig {
  luckyDrops: Record<LuckyDropKind, LuckyDropDef>;
  chestIntegrity: ChestIntegrityRules;
  qualityGrades: Record<QualityGrade, QualityGradeRule>;
  chestTiers: Record<ChestTier, ChestTierDropTable>;
  rarityRewards: Record<ArtifactRarity, RarityRewardDef>;
}

export interface ExpeditionChestRecord {
  tier: ChestTier;
  grade: QualityGrade;
}

export interface ExpeditionSummary {
  chapterId: ChapterId;
  siteSeed: number;
  startedAt: number;
  durationSec: number;
  maxDepthM: number;
  voxelsCarved: number;
  rfEarned: number;
  chestsExtracted: ExpeditionChestRecord[];
  pickaxeDurabilityEndPct: number;
}

// ============================================================================
// M14 — Interactive Historical Chronicles & 3-Act Artifact Storytelling
// ============================================================================

export interface StoryAct {
  actNumber: 1 | 2 | 3;
  actLabelVi: string;   // VD: "Hồi I · Khởi Nguồn"
  headingVi: string;    // Tiêu đề giàu hình ảnh
  sceneTimeVi: string;  // Không gian & thời điểm cụ thể của cảnh chuyện
  bodyVi: string;       // Văn xuôi kể chuyện điện ảnh, giàu giác quan
}

export interface ArchaeologicalAnnotation {
  labelVi: string;
  detailVi: string;
}

export interface ArtifactStoryDef {
  artifactId: string;
  chapterId: ChapterId;
  chronicleTitleVi: string;
  /** Numeric year for strict timeline ordering (negative = BCE, positive = CE) */
  yearSort: number;
  yearLabelVi: string;
  locationVi: string;
  coordinatesVi: string;
  /** Short evocative hook shown right when unboxing at Warehouse */
  teaserVi: string;
  epigraphVi: string;
  epigraphSourceVi: string;
  acts: readonly [StoryAct, StoryAct, StoryAct];
  annotations: readonly ArchaeologicalAnnotation[];
  relatedArtifactIds: readonly string[];
  /** One-time KP reward when finishing all 3 acts of a discovered artifact */
  storyKpReward: number;
}

export interface ChapterChronicleMilestone {
  yearLabelVi: string;
  eventVi: string;
}

export interface ChapterChronicleDef {
  chapterId: ChapterId;
  eraTitleVi: string;
  spanLabelVi: string;
  prologueHeadingVi: string;
  prologueVi: string;
  epigraphVi: string;
  epigraphSourceVi: string;
  themesVi: readonly string[];
  milestones: readonly ChapterChronicleMilestone[];
}
