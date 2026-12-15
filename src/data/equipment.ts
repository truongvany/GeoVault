import type {
  BackpackTierDef,
  ConsumableDef,
  ConsumableId,
  EquipmentLevel,
  EquipmentTierDefs,
  FlashlightTierDef,
  KeybindingAction,
  KeybindingDef,
  PickaxeTierDef,
  RadarTierDef,
  SprayColorHex,
  SpraySymbol,
  TrowelTierDef,
} from '../types/game';

/** Repair cost in RF per lost durability point at the Base Camp Forge (spec.md §2.3). */
export const REPAIR_COST_PER_DURABILITY = 0.4;

/** Flashlight warning threshold (%) and depleted emergency glow range (meters). */
export const FLASHLIGHT_LOW_BATTERY_THRESHOLD = 20;
export const FLASHLIGHT_EMERGENCY_RANGE_M = 2;

/** Hold duration (seconds) for Emergency Retreat [H] back to Base Camp (spec.md §1.2). */
export const EMERGENCY_RETREAT_HOLD_SEC = 1.5;

export const SPRAY_SYMBOLS: readonly SpraySymbol[] = ['arrow', 'cross', 'star'] as const;

export const SPRAY_COLORS: readonly SprayColorHex[] = [
  '#22D3EE',
  '#FACC15',
  '#4ADE80',
  '#FB7185',
] as const;

export const PICKAXE_TIERS: readonly PickaxeTierDef[] = [
  {
    level: 1,
    nameVi: 'Cuốc Sắt Thực Địa',
    power: 25,
    swingSpeed: 1.6,
    maxDurability: 100,
    fortune: 1.0,
    upgradeCostRf: 0,
    accentColor: '#94A3B8',
  },
  {
    level: 2,
    nameVi: 'Cuốc Đồng Thau',
    power: 48,
    swingSpeed: 1.8,
    maxDurability: 180,
    fortune: 1.15,
    upgradeCostRf: 300,
    accentColor: '#D97706',
  },
  {
    level: 3,
    nameVi: 'Cuốc Thép Rèn',
    power: 90,
    swingSpeed: 2.0,
    maxDurability: 280,
    fortune: 1.35,
    upgradeCostRf: 900,
    accentColor: '#E2E8F0',
  },
  {
    level: 4,
    nameVi: 'Cuốc Hợp Kim Titan',
    power: 160,
    swingSpeed: 2.3,
    maxDurability: 420,
    fortune: 1.6,
    upgradeCostRf: 2200,
    accentColor: '#38BDF8',
  },
  {
    level: 5,
    nameVi: 'Cuốc Kim Cương Khảo Cổ',
    power: 260,
    swingSpeed: 2.6,
    maxDurability: 650,
    fortune: 2.0,
    upgradeCostRf: 5000,
    accentColor: '#A855F7',
  },
] as const;

export const TROWEL_TIERS: readonly TrowelTierDef[] = [
  {
    level: 1,
    nameVi: 'Bay & Chổi Cơ Bản',
    cleanSec: 3.0,
    upgradeCostRf: 0,
  },
  {
    level: 2,
    nameVi: 'Bay & Chổi Lông Mềm',
    cleanSec: 2.4,
    upgradeCostRf: 180,
  },
  {
    level: 3,
    nameVi: 'Bộ Dụng Cụ Bảo Tồn',
    cleanSec: 1.9,
    upgradeCostRf: 500,
  },
  {
    level: 4,
    nameVi: 'Bộ Tách Sét Siêu Mịn',
    cleanSec: 1.5,
    upgradeCostRf: 1200,
  },
  {
    level: 5,
    nameVi: 'Bộ Phục Chế Hoàng Gia',
    cleanSec: 1.1,
    upgradeCostRf: 2600,
  },
] as const;

export const RADAR_TIERS: readonly RadarTierDef[] = [
  {
    level: 1,
    nameVi: 'Radar GPR Sơ Cấp',
    scanRadiusM: 6,
    showsDirection: false,
    showsDistance: false,
    showsTierColor: false,
    showsXrayOutline: false,
    featureVi: 'Sóng quét Nóng–Lạnh + nhịp bíp theo khoảng cách',
    upgradeCostRf: 0,
  },
  {
    level: 2,
    nameVi: 'Radar GPR Khuếch Đại',
    scanRadiusM: 10,
    showsDirection: false,
    showsDistance: false,
    showsTierColor: false,
    showsXrayOutline: false,
    featureVi: 'Mở rộng tầm quét 10m · Đếm số tín hiệu quanh hầm',
    upgradeCostRf: 250,
  },
  {
    level: 3,
    nameVi: 'Radar GPR Đo Khoảng Cách',
    scanRadiusM: 15,
    showsDirection: false,
    showsDistance: true,
    showsTierColor: false,
    showsXrayOutline: false,
    featureVi: 'Đo khoảng cách tới Rương gần nhất (m)',
    upgradeCostRf: 750,
  },
  {
    level: 4,
    nameVi: 'Radar GPR Quang Phổ',
    scanRadiusM: 22,
    showsDirection: false,
    showsDistance: true,
    showsTierColor: true,
    showsXrayOutline: false,
    featureVi: 'Phân màu bậc Rương gần nhất (Trắng/Xanh/Vàng)',
    upgradeCostRf: 1800,
  },
  {
    level: 5,
    nameVi: 'Radar GPR Địa Tầng Siêu Nhạy',
    scanRadiusM: 30,
    showsDirection: false,
    showsDistance: true,
    showsTierColor: true,
    showsXrayOutline: false,
    featureVi: 'Tầm quét cực đại 30m · Dò xuyên vách Đá Cấp 4',
    upgradeCostRf: 4000,
  },
] as const;

export const FLASHLIGHT_TIERS: readonly FlashlightTierDef[] = [
  {
    level: 1,
    nameVi: 'Đèn Pin Thực Địa',
    durationSec: 240,
    rangeM: 8,
    upgradeCostRf: 0,
  },
  {
    level: 2,
    nameVi: 'Đèn Pin Halogen',
    durationSec: 360,
    rangeM: 11,
    upgradeCostRf: 200,
  },
  {
    level: 3,
    nameVi: 'Đèn Pin LED Thám Hiểm',
    durationSec: 480,
    rangeM: 14,
    upgradeCostRf: 600,
  },
  {
    level: 4,
    nameVi: 'Đèn Pin Xenon Địa Đạo',
    durationSec: 600,
    rangeM: 17,
    upgradeCostRf: 1400,
  },
  {
    level: 5,
    nameVi: 'Đèn Pin Lõi Quang Học',
    durationSec: 720,
    rangeM: 20,
    upgradeCostRf: 3000,
  },
] as const;

export const BACKPACK_TIERS: readonly BackpackTierDef[] = [
  {
    level: 1,
    nameVi: 'Ba Lô Khảo Cổ Cơ Bản',
    chestSlots: 3,
    upgradeCostRf: 0,
  },
  {
    level: 2,
    nameVi: 'Ba Lô Vải Bạt Gia Cố',
    chestSlots: 4,
    upgradeCostRf: 220,
  },
  {
    level: 3,
    nameVi: 'Ba Lô Hộp Chống Sốc',
    chestSlots: 5,
    upgradeCostRf: 650,
  },
  {
    level: 4,
    nameVi: 'Ba Lô Bảo Tàng Chuyên Dụng',
    chestSlots: 6,
    upgradeCostRf: 1500,
  },
  {
    level: 5,
    nameVi: 'Ba Lô Khoang Khí Nén',
    chestSlots: 8,
    upgradeCostRf: 3200,
  },
] as const;

export const CONSUMABLES: readonly ConsumableDef[] = [
  {
    id: 'battery_pack',
    nameVi: 'Pin Dự Phòng',
    descriptionVi: 'Nạp ngay +50% Pin Đèn Pin khi đang thám hiểm sâu trong địa đạo.',
    costRf: 35,
    inventoryKey: 'battery_pack',
    grantAmount: 1,
    hotkey: 'B',
    batteryRestorePct: 50,
  },
  {
    id: 'illuminator',
    nameVi: 'Đèn Cắm Hang',
    descriptionVi: 'Cắm vĩnh viễn lên mặt hang, phát sáng bán kính 7m qua ánh sáng voxel không tốn GPU.',
    costRf: 40,
    inventoryKey: 'illuminator',
    grantAmount: 1,
    hotkey: 'T',
    lightRadiusM: 7,
    lightLevel: 14,
  },
  {
    id: 'ladder',
    nameVi: 'Thang Dây',
    descriptionVi: 'Đặt 1 đoạn thang cao 3m dọc vách đá (có thể tháo thu hồi lại vào túi).',
    costRf: 25,
    inventoryKey: 'ladder',
    grantAmount: 1,
    hotkey: 'F',
    ladderHeightM: 3,
  },
  {
    id: 'spray_paint',
    nameVi: 'Bình Sơn Đánh Dấu',
    descriptionVi: 'Mỗi bình xịt được 12 ký hiệu phát sáng (→, X, ★) lên vách hang chống lạc đường.',
    costRf: 30,
    inventoryKey: 'spray_paint_charges',
    grantAmount: 12,
    hotkey: 'R',
  },
  {
    id: 'bomb_standard',
    nameVi: 'Thuốc Nổ Thường',
    descriptionVi: 'Nổ cầu r = 2.6m sau 2.5s, phá Đất bồi / Đất nện / Đá vôi (không phá Đá Phong Ấn).',
    costRf: 80,
    inventoryKey: 'bomb_standard',
    grantAmount: 1,
    hotkey: 'G',
    fuseSec: 2.5,
    blastRadiusM: 2.6,
    maxBreakableRecLv: 3,
    chestDamageRadiusM: 3.5,
    chestIntegrityPenalty: 40,
  },
  {
    id: 'bomb_seismic',
    nameVi: 'Bom Địa Chấn',
    descriptionVi: 'Nổ cầu r = 3.0m sau 2.5s, phá xuyên cả Đá Phong Ấn (cảnh báo: -40% Integrity nếu cách Rương <= 3.5m).',
    costRf: 180,
    inventoryKey: 'bomb_seismic',
    grantAmount: 1,
    hotkey: 'G',
    fuseSec: 2.5,
    blastRadiusM: 3.0,
    maxBreakableRecLv: 4,
    chestDamageRadiusM: 3.5,
    chestIntegrityPenalty: 40,
  },
] as const;

export const CONSUMABLES_BY_ID: Record<ConsumableId, ConsumableDef> = {
  battery_pack: CONSUMABLES[0],
  illuminator: CONSUMABLES[1],
  ladder: CONSUMABLES[2],
  spray_paint: CONSUMABLES[3],
  bomb_standard: CONSUMABLES[4],
  bomb_seismic: CONSUMABLES[5],
};

export const EQUIPMENT_TIERS: EquipmentTierDefs = {
  pickaxe: PICKAXE_TIERS,
  trowel: TROWEL_TIERS,
  radar: RADAR_TIERS,
  flashlight: FLASHLIGHT_TIERS,
  backpack: BACKPACK_TIERS,
  consumables: CONSUMABLES,
};

/**
 * Single source of truth for all FPS controls (spec.md §1.2).
 * Guaranteed zero duplicate key codes across all actions.
 */
export const KEYBINDINGS: readonly KeybindingDef[] = [
  { action: 'move_forward', code: 'KeyW', label: 'W', descriptionVi: 'Đi tới' },
  { action: 'move_left', code: 'KeyA', label: 'A', descriptionVi: 'Đi sang trái' },
  { action: 'move_backward', code: 'KeyS', label: 'S', descriptionVi: 'Đi lùi' },
  { action: 'move_right', code: 'KeyD', label: 'D', descriptionVi: 'Đi sang phải' },
  { action: 'jump_climb', code: 'Space', label: 'Space', descriptionVi: 'Nhảy / Leo thang lên' },
  { action: 'sprint', code: 'ShiftLeft', label: 'Shift', descriptionVi: 'Chạy nhẹ' },
  { action: 'tool_pickaxe', code: 'Digit1', label: '1', descriptionVi: 'Cuốc Địa Chất', hotbarSlot: true },
  { action: 'tool_trowel_brush', code: 'Digit2', label: '2', descriptionVi: 'Bộ Bay & Chổi', hotbarSlot: true },
  { action: 'tool_radar', code: 'KeyQ', label: 'Q', descriptionVi: 'Máy Dò Radar — GPR', hotbarSlot: true },
  { action: 'flashlight_or_interact', code: 'KeyE', label: 'E', descriptionVi: 'Bật/tắt Đèn Pin hoặc Tương tác', hotbarSlot: true },
  { action: 'tool_ladder', code: 'KeyF', label: 'F', descriptionVi: 'Đặt / Giữ để thu hồi Thang Dây', hotbarSlot: true },
  { action: 'retrieve_ladder', code: 'KeyX', label: 'X', descriptionVi: 'Thu hồi Thang Dây đang ngắm' },
  { action: 'tool_illuminator', code: 'KeyT', label: 'T', descriptionVi: 'Cắm Đèn Cắm Hang', hotbarSlot: true },
  { action: 'tool_spray_paint', code: 'KeyR', label: 'R', descriptionVi: 'Bình Sơn Đánh Dấu', hotbarSlot: true },
  { action: 'tool_bomb', code: 'KeyG', label: 'G', descriptionVi: 'Đặt Thuốc Nổ Vi Mô', hotbarSlot: true },
  { action: 'cycle_tool_variant', code: 'Tab', label: 'Tab', descriptionVi: 'Đổi ký hiệu Sơn / loại Thuốc Nổ' },
  { action: 'use_battery_pack', code: 'KeyB', label: 'B', descriptionVi: 'Dùng Pin Dự Phòng (+50%)', hotbarSlot: true },
  { action: 'emergency_retreat', code: 'KeyH', label: 'H', descriptionVi: 'Giữ 1.5s Rút Lui Khẩn Cấp về Trại', hotbarSlot: true },
] as const;

export const KEYBINDING_BY_ACTION: Record<KeybindingAction, KeybindingDef> = KEYBINDINGS.reduce(
  (acc, item) => {
    acc[item.action] = item;
    return acc;
  },
  {} as Record<KeybindingAction, KeybindingDef>,
);

export function getPickaxeTier(level: EquipmentLevel): PickaxeTierDef {
  return PICKAXE_TIERS[level - 1];
}

export function getTrowelTier(level: EquipmentLevel): TrowelTierDef {
  return TROWEL_TIERS[level - 1];
}

export function getRadarTier(level: EquipmentLevel): RadarTierDef {
  return RADAR_TIERS[level - 1];
}

export function getFlashlightTier(level: EquipmentLevel): FlashlightTierDef {
  return FLASHLIGHT_TIERS[level - 1];
}

export function getBackpackTier(level: EquipmentLevel): BackpackTierDef {
  return BACKPACK_TIERS[level - 1];
}

/**
 * Repair cost (rounded up to whole RF) to restore pickaxe to full durability (spec.md §2.3).
 */
export function calcRepairCostRf(level: EquipmentLevel, currentDurability: number): number {
  const maxDur = getPickaxeTier(level).maxDurability;
  const missing = Math.max(0, maxDur - Math.max(0, currentDurability));
  return Math.ceil(missing * REPAIR_COST_PER_DURABILITY);
}
