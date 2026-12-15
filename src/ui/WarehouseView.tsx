/**
 * WarehouseView.tsx — Editorial Museum Warehouse, Forge & Field Supplies (T9.2).
 * - Zero redundant RF counter (permanent navbar already shows RF · KP)
 * - Clean hairline divisions matching MainHubScreen.tsx (zero box-in-box cages, zero eyebrow pills)
 * - Tab 1: Phòng Giám Định & Mở Rương Cổ Vật (360° ArtifactPreviewCanvas + rarity fanfare)
 * - Tab 2: Xưởng Rèn Master-Detail 2 Cột (compacted header & 2×2 stat grid so `Nâng cấp` CTA fits above 720p fold)
 * - Tab 3: Kho Tiếp Tế Thực Địa (unified `Thuốc Nổ Thường` copy + distinct `[G] Thường` vs `[G] Địa Chấn` badges)
 */

import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpCircle,
  Award,
  BatteryCharging,
  BookOpen,
  Check,
  Flame,
  Hammer,
  MapPin,
  Package,
  PackageOpen,
  ShieldCheck,
  Sparkles,
  SprayCan,
  Volume2,
  Wrench,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { soundSynth } from '../audio/soundSynth';
import { getChapter } from '../data/chapters';
import { getArtifactStory } from '../data/historicalStories';
import {
  CHEST_TIER_DROP_TABLES,
  QUALITY_GRADE_RULES,
  RARITY_REWARDS,
} from '../data/dropTables';
import {
  calcRepairCostRf,
  CONSUMABLES,
  CONSUMABLES_BY_ID,
  getBackpackTier,
  getFlashlightTier,
  getPickaxeTier,
  getRadarTier,
  getTrowelTier,
} from '../data/equipment';
import type { UnboxResult } from '../engine/chestEngine';
import { ArtifactPreviewCanvas } from '../scene/ArtifactModels';
import { useGameStore, type UpgradeSlot } from '../store/useGameStore';
import type { ConsumableId, EquipmentLevel } from '../types/game';
import {
  EquipmentBlueprint,
  TIER_METAL_PALETTES,
} from './components/EquipmentBlueprints';
import { TAB_SPRING } from './components/HubMotionGraphics';
import { StoryReaderModal } from './components/ArtifactStoryReader';

type WarehouseTab = 'chests' | 'equipment' | 'consumables';

interface StatBarMetric {
  label: string;
  currentText: string;
  nextText?: string;
  deltaText?: string;
  currentPct: number; // 0..100
  nextPct?: number; // 0..100
}

interface EquipmentTrackDetail {
  slot: UpgradeSlot;
  title: string;
  hotkey?: string;
  level: EquipmentLevel;
  currentName: string;
  nextName: string | null;
  upgradeCostRf: number;
  roleSummary: string;
  nextFeatureNote?: string;
  metrics: StatBarMetric[];
}

interface WarehouseViewProps {
  onBack?: () => void;
}

const EXPEDITION_BUNDLE: ReadonlyArray<{ id: ConsumableId; qty: number }> = [
  { id: 'ladder', qty: 2 },
  { id: 'illuminator', qty: 2 },
  { id: 'battery_pack', qty: 1 },
  { id: 'bomb_standard', qty: 1 },
];

const SURVIVAL_CONSUMABLE_IDS: readonly ConsumableId[] = [
  'battery_pack',
  'illuminator',
  'ladder',
];

const TACTICAL_CONSUMABLE_IDS: readonly ConsumableId[] = [
  'spray_paint',
  'bomb_standard',
  'bomb_seismic',
];

function getConsumableHotkeyBadge(itemId: ConsumableId, hotkey: string): string {
  if (itemId === 'bomb_standard') return `[${hotkey}] Thường`;
  if (itemId === 'bomb_seismic') return `[${hotkey}] Địa Chấn`;
  return `[${hotkey}]`;
}

function LevelPips({ level }: { level: EquipmentLevel }) {
  return (
    <div className="flex items-center gap-1" aria-label={`Cấp ${level} trên 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className={`h-1.5 w-3 rounded-full transition-colors duration-200 ${
            n <= level
              ? level === 5
                ? 'bg-gradient-to-r from-[#FDE68A] to-[#2DD4BF]'
                : 'bg-[#D4A359]'
              : 'bg-stone-800'
          }`}
        />
      ))}
    </div>
  );
}

export function WarehouseView(_props: WarehouseViewProps) {
  // Strictly atomic Zustand selectors (zero bare `useGameStore()` calls)
  const rf = useGameStore((s) => s.rf);
  const chestBag = useGameStore((s) => s.chestBag);
  const equipment = useGameStore((s) => s.equipment);
  const consumables = useGameStore((s) => s.consumables);
  const openNextChest = useGameStore((s) => s.openNextChest);
  const repairPickaxe = useGameStore((s) => s.repairPickaxe);
  const upgradeEquipment = useGameStore((s) => s.upgradeEquipment);
  const buyConsumable = useGameStore((s) => s.buyConsumable);

  const [activeTab, setActiveTab] = useState<WarehouseTab>(
    chestBag.length > 0 ? 'chests' : 'equipment',
  );
  const [selectedSlot, setSelectedSlot] = useState<UpgradeSlot>('pickaxe');
  const [feedback, setFeedback] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null);

  const readStoryIds = useGameStore((s) => s.readStoryIds);
  const openModal = useGameStore((s) => s.openModal);
  const [storyArtifactId, setStoryArtifactId] = useState<string | null>(null);

  // Chest unboxing state
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [isOpening, setIsOpening] = useState(false);
  const [lastResult, setLastResult] = useState<UnboxResult | null>(null);
  const [batchSummary, setBatchSummary] = useState<{
    opened: number;
    totalKp: number;
    totalRf: number;
  } | null>(null);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (openTimerRef.current !== null) clearTimeout(openTimerRef.current);
      if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const pushFeedback = (text: string, tone: 'ok' | 'warn' = 'ok') => {
    setFeedback({ text, tone });
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setFeedback(null), 3500);
  };

  const selectedChest =
    chestBag.find((c) => c.uid === selectedUid) ?? (chestBag.length > 0 ? chestBag[0] : null);

  const handleOpenSingle = () => {
    if (!selectedChest || isOpening) return;
    soundSynth.unlockAudio();
    const targetUid = selectedChest.uid;
    setIsOpening(true);
    setBatchSummary(null);
    openTimerRef.current = setTimeout(() => {
      openTimerRef.current = null;
      const result = openNextChest(targetUid);
      setIsOpening(false);
      if (result) {
        setLastResult(result);
        setSelectedUid(null);
        soundSynth.playUnboxFanfare(result.rolledRarity);
      }
    }, 520);
  };

  const handleOpenAll = () => {
    if (chestBag.length === 0 || isOpening) return;
    soundSynth.unlockAudio();
    setIsOpening(true);
    openTimerRef.current = setTimeout(() => {
      openTimerRef.current = null;
      let opened = 0;
      let totalKp = 0;
      let totalRf = 0;
      let latest: UnboxResult | null = null;
      let bestRarity: UnboxResult['rolledRarity'] = 'common';
      const rank = { common: 1, rare: 2, epic: 3, legendary: 4 } as const;

      while (useGameStore.getState().chestBag.length > 0) {
        const res = openNextChest();
        if (!res) break;
        opened++;
        totalKp += res.kpGained;
        totalRf += res.rfGained;
        latest = res;
        if (rank[res.rolledRarity] > rank[bestRarity]) {
          bestRarity = res.rolledRarity;
        }
      }

      setIsOpening(false);
      if (latest) {
        setLastResult(latest);
        setBatchSummary({ opened, totalKp, totalRf });
        setSelectedUid(null);
        soundSynth.playUnboxFanfare(bestRarity);
      }
    }, 520);
  };

  const pickaxeTier = getPickaxeTier(equipment.pickaxeLevel);
  const maxDur = pickaxeTier.maxDurability;
  const curDur = Math.round(equipment.pickaxeDurability);
  const missingDur = Math.max(0, maxDur - equipment.pickaxeDurability);
  const repairCost = calcRepairCostRf(equipment.pickaxeLevel, equipment.pickaxeDurability);
  const durPct = Math.round((equipment.pickaxeDurability / maxDur) * 100);

  const handleRepair = () => {
    soundSynth.unlockAudio();
    const res = repairPickaxe();
    if (res.repaired > 0) {
      soundSynth.playUiClick();
      pushFeedback(
        `Đã sửa +${Math.round(res.repaired)} độ bền Cuốc (-${res.costRf.toLocaleString('vi-VN')} RF).`,
      );
    }
  };

  const handleUpgrade = (slot: UpgradeSlot, label: string) => {
    soundSynth.unlockAudio();
    const ok = upgradeEquipment(slot);
    if (ok) {
      soundSynth.playUnboxFanfare('rare');
      pushFeedback(`Đã rèn nâng cấp ${label} thành công!`);
    }
  };

  const handleBuy = (itemId: ConsumableId, qty: number, nameVi: string) => {
    soundSynth.unlockAudio();
    const ok = buyConsumable(itemId, qty);
    if (ok) {
      soundSynth.playUiClick();
      pushFeedback(`Đã tiếp tế ${qty}× ${nameVi}.`);
    }
  };

  const bundleTotalCost = EXPEDITION_BUNDLE.reduce(
    (sum, entry) => sum + CONSUMABLES_BY_ID[entry.id].costRf * entry.qty,
    0,
  );
  const canAffordBundle = rf >= bundleTotalCost;

  const handleBuyBundle = () => {
    if (!canAffordBundle) return;
    soundSynth.unlockAudio();
    let boughtAny = false;
    for (const entry of EXPEDITION_BUNDLE) {
      if (buyConsumable(entry.id, entry.qty)) {
        boughtAny = true;
      }
    }
    if (boughtAny) {
      soundSynth.playUnboxFanfare('common');
      pushFeedback(`Đã nạp Gói Xuất Hành Nhanh (-${bundleTotalCost.toLocaleString('vi-VN')} RF)!`);
    }
  };

  // Structured metrics for the 5 Forge Tracks
  const upgradeTracks: EquipmentTrackDetail[] = [
    (() => {
      const cur = getPickaxeTier(equipment.pickaxeLevel);
      const next =
        equipment.pickaxeLevel < 5
          ? getPickaxeTier((equipment.pickaxeLevel + 1) as EquipmentLevel)
          : null;
      return {
        slot: 'pickaxe',
        title: 'Cuốc Địa Chất',
        hotkey: '1',
        level: equipment.pickaxeLevel,
        currentName: cur.nameVi,
        nextName: next?.nameVi ?? null,
        upgradeCostRf: next?.upgradeCostRf ?? 0,
        roleSummary:
          'Công cụ mở địa đạo xuyên 4 tầng đất đá. Cấp càng cao càng phá nhanh Đá Vôi Cổ & Đá Phong Ấn.',
        metrics: [
          {
            label: 'Lực phá đá',
            currentText: `${cur.power}`,
            nextText: next ? `${next.power}` : undefined,
            deltaText: next ? `+${next.power - cur.power}` : undefined,
            currentPct: (cur.power / 260) * 100,
            nextPct: next ? (next.power / 260) * 100 : undefined,
          },
          {
            label: 'Tốc độ vung cuốc',
            currentText: `${cur.swingSpeed.toFixed(1)}/s`,
            nextText: next ? `${next.swingSpeed.toFixed(1)}/s` : undefined,
            deltaText: next ? `+${(next.swingSpeed - cur.swingSpeed).toFixed(1)}/s` : undefined,
            currentPct: (cur.swingSpeed / 2.6) * 100,
            nextPct: next ? (next.swingSpeed / 2.6) * 100 : undefined,
          },
          {
            label: 'Độ bền tối đa',
            currentText: `${cur.maxDurability}`,
            nextText: next ? `${next.maxDurability}` : undefined,
            deltaText: next ? `+${next.maxDurability - cur.maxDurability}` : undefined,
            currentPct: (cur.maxDurability / 650) * 100,
            nextPct: next ? (next.maxDurability / 650) * 100 : undefined,
          },
          {
            label: 'Hệ số May mắn (RF/KP)',
            currentText: `${cur.fortune.toFixed(2)}×`,
            nextText: next ? `${next.fortune.toFixed(2)}×` : undefined,
            deltaText: next ? `+${(next.fortune - cur.fortune).toFixed(2)}×` : undefined,
            currentPct: (cur.fortune / 2.0) * 100,
            nextPct: next ? (next.fortune / 2.0) * 100 : undefined,
          },
        ],
      };
    })(),
    (() => {
      const cur = getTrowelTier(equipment.trowelLevel);
      const next =
        equipment.trowelLevel < 5
          ? getTrowelTier((equipment.trowelLevel + 1) as EquipmentLevel)
          : null;
      const curSpeedPct = Math.min(100, ((3.6 - cur.cleanSec) / 2.8) * 100);
      const nextSpeedPct = next ? Math.min(100, ((3.6 - next.cleanSec) / 2.8) * 100) : undefined;
      return {
        slot: 'trowel',
        title: 'Bộ Bay & Chổi',
        hotkey: '2',
        level: equipment.trowelLevel,
        currentName: cur.nameVi,
        nextName: next?.nameVi ?? null,
        upgradeCostRf: next?.upgradeCostRf ?? 0,
        roleSummary:
          'Dụng cụ bảo tồn bóc sạch lớp Đất sét bọc Rương mà giữ trọn độ nguyên vẹn 100% chuẩn Hạng S.',
        metrics: [
          {
            label: 'Thời gian bóc vỏ Đất sét',
            currentText: `${cur.cleanSec.toFixed(1)}s`,
            nextText: next ? `${next.cleanSec.toFixed(1)}s` : undefined,
            deltaText: next ? `-${(cur.cleanSec - next.cleanSec).toFixed(1)}s` : undefined,
            currentPct: Math.max(18, curSpeedPct),
            nextPct: nextSpeedPct,
          },
          {
            label: 'An toàn độ nguyên vẹn',
            currentText: '100% Hạng S',
            currentPct: 100,
          },
        ],
      };
    })(),
    (() => {
      const cur = getRadarTier(equipment.radarLevel);
      const next =
        equipment.radarLevel < 5
          ? getRadarTier((equipment.radarLevel + 1) as EquipmentLevel)
          : null;
      return {
        slot: 'radar',
        title: 'Máy Dò Radar GPR',
        hotkey: 'Q',
        level: equipment.radarLevel,
        currentName: cur.nameVi,
        nextName: next?.nameVi ?? null,
        upgradeCostRf: next?.upgradeCostRf ?? 0,
        roleSummary:
          'Phát xung sóng địa tầng cảm biến Nóng – Lạnh bằng âm thanh và biên độ xung để tự dò kho báu theo mạch đất.',
        nextFeatureNote: next
          ? `Mở khóa tính năng: ${next.featureVi}`
          : `Đã mở tối đa: ${cur.featureVi}`,
        metrics: [
          {
            label: 'Bán kính quét 360°',
            currentText: `${cur.scanRadiusM}m`,
            nextText: next ? `${next.scanRadiusM}m` : undefined,
            deltaText: next ? `+${next.scanRadiusM - cur.scanRadiusM}m` : undefined,
            currentPct: (cur.scanRadiusM / 30) * 100,
            nextPct: next ? (next.scanRadiusM / 30) * 100 : undefined,
          },
          {
            label: 'Độ phân giải cảm biến',
            currentText: cur.featureVi,
            currentPct: (equipment.radarLevel / 5) * 100,
            nextPct: next ? ((equipment.radarLevel + 1) / 5) * 100 : undefined,
          },
        ],
      };
    })(),
    (() => {
      const cur = getFlashlightTier(equipment.flashlightLevel);
      const next =
        equipment.flashlightLevel < 5
          ? getFlashlightTier((equipment.flashlightLevel + 1) as EquipmentLevel)
          : null;
      return {
        slot: 'flashlight',
        title: 'Đèn Pin Khảo Cổ',
        hotkey: 'E',
        level: equipment.flashlightLevel,
        currentName: cur.nameVi,
        nextName: next?.nameVi ?? null,
        upgradeCostRf: next?.upgradeCostRf ?? 0,
        roleSummary:
          'Luồng sáng chiếu sâu xuyên bóng tối hầm mỏ. Tự động sạc đầy 100% mỗi khi trở về Sảnh.',
        metrics: [
          {
            label: 'Thời lượng pin liên tục',
            currentText: `${cur.durationSec}s`,
            nextText: next ? `${next.durationSec}s` : undefined,
            deltaText: next ? `+${next.durationSec - cur.durationSec}s` : undefined,
            currentPct: (cur.durationSec / 900) * 100,
            nextPct: next ? (next.durationSec / 900) * 100 : undefined,
          },
          {
            label: 'Tầm chiếu sáng hang tối',
            currentText: `${cur.rangeM}m`,
            nextText: next ? `${next.rangeM}m` : undefined,
            deltaText: next ? `+${next.rangeM - cur.rangeM}m` : undefined,
            currentPct: (cur.rangeM / 22) * 100,
            nextPct: next ? (next.rangeM / 22) * 100 : undefined,
          },
        ],
      };
    })(),
    (() => {
      const cur = getBackpackTier(equipment.backpackLevel);
      const next =
        equipment.backpackLevel < 5
          ? getBackpackTier((equipment.backpackLevel + 1) as EquipmentLevel)
          : null;
      return {
        slot: 'backpack',
        title: 'Ba Lô Chứa Rương',
        level: equipment.backpackLevel,
        currentName: cur.nameVi,
        nextName: next?.nameVi ?? null,
        upgradeCostRf: next?.upgradeCostRf ?? 0,
        roleSummary:
          'Khoang chống sốc chuyên dụng giúp mang nhiều Rương Cổ Vật hơn trong mỗi chuyến xuống địa đạo.',
        metrics: [
          {
            label: 'Sức chứa Rương / chuyến',
            currentText: `${cur.chestSlots} Rương`,
            nextText: next ? `${next.chestSlots} Rương` : undefined,
            deltaText: next ? `+${next.chestSlots - cur.chestSlots} ngăn` : undefined,
            currentPct: (cur.chestSlots / 8) * 100,
            nextPct: next ? (next.chestSlots / 8) * 100 : undefined,
          },
        ],
      };
    })(),
  ];

  const activeTrack =
    upgradeTracks.find((t) => t.slot === selectedSlot) ?? upgradeTracks[0];
  const activePalette = TIER_METAL_PALETTES[activeTrack.level];
  const nextPalette =
    activeTrack.level < 5
      ? TIER_METAL_PALETTES[(activeTrack.level + 1) as EquipmentLevel]
      : null;

  const totalForgeLevels = upgradeTracks.reduce((sum, t) => sum + t.level, 0);
  const upgradableCount = upgradeTracks.filter(
    (t) => t.level < 5 && rf >= t.upgradeCostRf,
  ).length;

  const rarityInfo = lastResult ? RARITY_REWARDS[lastResult.rolledRarity] : null;
  const gradeInfo = lastResult ? QUALITY_GRADE_RULES[lastResult.grade] : null;

  const renderSupplyCell = (itemId: ConsumableId, accent: 'jade' | 'amber') => {
    const item = CONSUMABLES_BY_ID[itemId];
    const stock = consumables[item.inventoryKey];
    const canBuy1 = rf >= item.costRf;
    const canBuy5 = rf >= item.costRf * 5;
    const isJade = accent === 'jade';
    const isSeismic = itemId === 'bomb_seismic';
    const badgeLabel = getConsumableHotkeyBadge(itemId, item.hotkey);

    return (
      <div
        key={item.id}
        className="flex flex-col justify-between p-4 transition-colors duration-200 hover:bg-[#17120D]/70 sm:p-5"
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-xs font-bold tabular-nums ${
                    isSeismic
                      ? 'border-orange-400/50 bg-orange-950/60 text-orange-200'
                      : isJade
                        ? 'border-[#2DD4BF]/40 bg-[#102623] text-[#5EEAD4]'
                        : 'border-[#D4A359]/45 bg-[#20160D] text-[#FDE68A]'
                  }`}
                >
                  {badgeLabel}
                </span>
                <h4 className="text-sm font-bold text-[#FEF6E4]">{item.nameVi}</h4>
              </div>
              <div className="mt-1.5 text-xs font-semibold text-[#F5B951] tabular-nums">
                {item.costRf.toLocaleString('vi-VN')} RF
                {item.grantAmount > 1 ? ` · +${item.grantAmount} lượt` : ' / cái'}
              </div>
            </div>

            <span className="shrink-0 text-xs font-semibold text-[#C8B9A6] tabular-nums">
              Kho: <strong className="text-[#FEF6E4]">{stock}</strong>
            </span>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-[#A89A89]">{item.descriptionVi}</p>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            disabled={!canBuy1}
            onClick={() => handleBuy(item.id, 1, item.nameVi)}
            className="bronze-sheen flex-1 rounded-xl border border-[#FDE68A]/55 bg-gradient-to-r from-[#C28E36] via-[#E8AD3E] to-[#C98720] px-3 py-2 text-xs font-bold text-[#0A0806] transition-transform duration-200 hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:border-stone-800 disabled:bg-[#14100C] disabled:bg-none disabled:text-[#6E6357]"
          >
            Mua ×1 ({item.costRf.toLocaleString('vi-VN')} RF)
          </button>
          <button
            type="button"
            disabled={!canBuy5}
            onClick={() => handleBuy(item.id, 5, item.nameVi)}
            className="rounded-xl border border-[#D4A359]/35 bg-[#19130D] px-3 py-2 text-xs font-bold text-[#FDE68A] tabular-nums transition-colors duration-200 hover:border-[#D4A359]/70 hover:bg-[#231A12] disabled:cursor-not-allowed disabled:border-stone-800 disabled:bg-[#110D0A] disabled:text-[#5F554A]"
          >
            ×5 ({(item.costRf * 5).toLocaleString('vi-VN')})
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-5 sm:px-8">
      {/* MASTHEAD: CLEAN EDITORIAL HEADER (Zero redundant RF pill, zero decorative eyebrow) */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heritage text-2xl leading-[1.18] font-semibold tracking-[-0.015em] text-[#FEF6E4] sm:text-3xl">
            Kho Vật Phẩm &amp; Xưởng Rèn
          </h1>
          <p className="mt-0.5 text-sm text-[#A89A89]">
            Giám định Rương Cổ Vật 360°, rèn nâng cấp 5 trang bị chuyên dụng và tiếp tế vật tư thực địa.
          </p>
        </div>

        {feedback && (
          <div
            className={`inline-flex items-center gap-2 border-l-2 px-3.5 py-1.5 text-xs font-semibold ${
              feedback.tone === 'ok'
                ? 'border-[#2DD4BF] bg-[#0F211E]/90 text-[#CCFBF1]'
                : 'border-[#F59E0B] bg-[#21170B]/90 text-[#FDE68A]'
            }`}
          >
            <Check className="h-3.5 w-3.5 text-[#2DD4BF]" />
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      {/* EDITORIAL HAIRLINE UNDERLINE TABS (Matches MainHubScreen nav discipline) */}
      <div
        role="tablist"
        aria-label="Khu vực kho vật phẩm"
        className="flex flex-wrap items-center gap-6 border-b border-[#D4A359]/18"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'chests'}
          onClick={() => setActiveTab('chests')}
          className={`relative inline-flex items-center gap-2 pb-2.5 text-sm font-semibold whitespace-nowrap transition-colors duration-200 focus:outline-none ${
            activeTab === 'chests'
              ? 'text-[#FEF6E4]'
              : 'text-[#9C8E7D] hover:text-[#EAE0D2]'
          }`}
        >
          <PackageOpen
            className={`h-4 w-4 ${activeTab === 'chests' ? 'text-[#D4A359]' : 'text-[#8C7E6E]'}`}
          />
          <span>Mở Rương Cổ Vật</span>
          {chestBag.length > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F59E0B] px-1.5 text-xs font-bold text-[#0A0806] tabular-nums">
              {chestBag.length}
            </span>
          )}
          {activeTab === 'chests' && (
            <motion.span
              layoutId="warehouseTabIndicator"
              transition={TAB_SPRING}
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[2px] bg-[#D4A359]"
            />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'equipment'}
          onClick={() => setActiveTab('equipment')}
          className={`relative inline-flex items-center gap-2 pb-2.5 text-sm font-semibold whitespace-nowrap transition-colors duration-200 focus:outline-none ${
            activeTab === 'equipment'
              ? 'text-[#FEF6E4]'
              : 'text-[#9C8E7D] hover:text-[#EAE0D2]'
          }`}
        >
          <ArrowUpCircle
            className={`h-4 w-4 ${activeTab === 'equipment' ? 'text-[#D4A359]' : 'text-[#8C7E6E]'}`}
          />
          <span>Xưởng Rèn &amp; Nâng Cấp (5)</span>
          {upgradableCount > 0 && (
            <span className="text-xs font-semibold text-[#5EEAD4] tabular-nums">
              · +{upgradableCount} sẵn sàng
            </span>
          )}
          {activeTab === 'equipment' && (
            <motion.span
              layoutId="warehouseTabIndicator"
              transition={TAB_SPRING}
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[2px] bg-[#D4A359]"
            />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'consumables'}
          onClick={() => setActiveTab('consumables')}
          className={`relative inline-flex items-center gap-2 pb-2.5 text-sm font-semibold whitespace-nowrap transition-colors duration-200 focus:outline-none ${
            activeTab === 'consumables'
              ? 'text-[#FEF6E4]'
              : 'text-[#9C8E7D] hover:text-[#EAE0D2]'
          }`}
        >
          <Package
            className={`h-4 w-4 ${activeTab === 'consumables' ? 'text-[#D4A359]' : 'text-[#8C7E6E]'}`}
          />
          <span>Tiếp Tế Thực Địa ({CONSUMABLES.length})</span>
          {activeTab === 'consumables' && (
            <motion.span
              layoutId="warehouseTabIndicator"
              transition={TAB_SPRING}
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[2px] bg-[#D4A359]"
            />
          )}
        </button>
      </div>

      {/* ==================================================================== */}
      {/* TAB 1: PHÒNG GIÁM ĐỊNH & MỞ RƯƠNG CỔ VẬT (Unified Hairline Panel)    */}
      {/* ==================================================================== */}
      {activeTab === 'chests' && (
        <div className="bento-panel grid grid-cols-1 divide-y divide-[#D4A359]/16 overflow-hidden rounded-2xl lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* Left Chest Queue — Zero nested box-in-box cage */}
          <div className="flex flex-col p-5 lg:col-span-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#D4A359]/16 pb-3">
              <div>
                <h2 className="font-heritage text-xl leading-[1.25] font-semibold text-[#FEF6E4]">
                  Ba Lô Rương ({chestBag.length})
                </h2>
                <p className="text-xs text-[#9C8E7D]">Chọn rương để giám định niên đại</p>
              </div>
              {chestBag.length > 1 && (
                <button
                  type="button"
                  disabled={isOpening}
                  onClick={handleOpenAll}
                  className="rounded-lg border border-[#D4A359]/45 bg-[#1B140C] px-3 py-1.5 text-xs font-semibold text-[#FDE68A] transition-colors duration-200 hover:bg-[#261B10] disabled:opacity-40"
                >
                  Mở tất cả
                </button>
              )}
            </div>

            {chestBag.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-3 py-10 text-center">
                <PackageOpen className="h-10 w-10 text-[#6F6254]" />
                <p className="mt-3 text-sm font-semibold text-[#DFD3C3]">
                  Ba lô hiện chưa có Rương nào
                </p>
                <p className="mt-1.5 max-w-[30ch] text-xs leading-relaxed text-[#9C8E7D]">
                  Hãy vào <strong className="text-[#E5B567]">Đảo Khai Quật</strong>, quét Radar [Q]
                  và bóc sạch Đất sét bằng Bay &amp; Chổi [2] để giữ nguyên vẹn 100% Hạng S.
                </p>
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-[#D4A359]/12 overflow-y-auto">
                {chestBag.map((item) => {
                  const tierDef = CHEST_TIER_DROP_TABLES[item.tier];
                  const gradeDef = QUALITY_GRADE_RULES[item.grade];
                  const active = selectedChest?.uid === item.uid;
                  return (
                    <li key={item.uid}>
                      <button
                        type="button"
                        disabled={isOpening}
                        onClick={() => setSelectedUid(item.uid)}
                        className={`w-full px-3 py-3 text-left transition-colors duration-200 ${
                          active
                            ? 'border-l-2 border-[#D4A359] bg-[#1C150E]'
                            : 'border-l-2 border-transparent hover:bg-[#15100B]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-sm font-bold"
                            style={{ color: tierDef.radarColor }}
                          >
                            {tierDef.nameVi}
                          </span>
                          <span
                            className="rounded px-2 py-0.5 text-xs font-extrabold text-[#0A0806]"
                            style={{ backgroundColor: gradeDef.color }}
                          >
                            Hạng {item.grade}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-xs text-[#A89A89] tabular-nums">
                          <span>{getChapter(item.chapterId).shortNameVi}</span>
                          <span>Nguyên vẹn {Math.round(item.integrity)}%</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Right Appraisal Stage */}
          <div className="flex flex-col lg:col-span-8">
            {selectedChest && (
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D4A359]/16 bg-[#130F0B]/70 px-5 py-4">
                <div>
                  <h3
                    className="font-heritage text-2xl leading-tight font-bold"
                    style={{ color: CHEST_TIER_DROP_TABLES[selectedChest.tier].radarColor }}
                  >
                    {CHEST_TIER_DROP_TABLES[selectedChest.tier].nameVi}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#A89A89]">
                    {getChapter(selectedChest.chapterId).shortNameVi} · Độ nguyên vẹn{' '}
                    <span className="font-semibold text-[#FDE68A] tabular-nums">
                      {Math.round(selectedChest.integrity)}%
                    </span>{' '}
                    ({QUALITY_GRADE_RULES[selectedChest.grade].labelVi})
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isOpening}
                  onClick={handleOpenSingle}
                  className="bronze-sheen inline-flex items-center gap-2 rounded-xl border border-[#FDE68A]/65 bg-gradient-to-r from-[#C28E36] via-[#E8AD3E] to-[#C98720] px-5 py-2.5 text-sm font-bold text-[#0A0806] shadow-[0_8px_24px_rgba(212,163,89,0.26)] transition-transform duration-200 hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  {isOpening ? 'Đang mở niêm phong...' : 'Mở & Giám Định Rương'}
                </button>
              </div>
            )}

            <div className="flex flex-1 flex-col justify-center p-5">
              {isOpening ? (
                <div className="flex min-h-[280px] flex-col items-center justify-center py-8 text-center">
                  <div className="flex h-16 w-16 animate-bounce items-center justify-center rounded-2xl border border-[#D4A359] bg-[#1E160D] text-[#FDE68A] shadow-[0_0_36px_rgba(212,163,89,0.35)]">
                    <PackageOpen className="h-8 w-8" />
                  </div>
                  <p className="font-heritage mt-4 text-2xl font-bold text-[#FEF6E4]">
                    Đang mở khóa niêm phong Rương Cổ Vật...
                  </p>
                  <p className="mt-1 text-xs text-[#A89A89]">
                    Giám định chất liệu, hoa văn &amp; niên đại lịch sử
                  </p>
                </div>
              ) : lastResult && rarityInfo && gradeInfo ? (
                <motion.div
                  key={lastResult.artifact.id + lastResult.grade}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-4"
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
                      style={{
                        borderColor: rarityInfo.color,
                        backgroundColor: `${rarityInfo.color}1E`,
                        color: rarityInfo.color,
                      }}
                    >
                      <Award className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold" style={{ color: rarityInfo.color }}>
                          {rarityInfo.labelVi}
                        </span>
                        <span className="text-[#6F6254]">·</span>
                        <span
                          className="rounded px-2 py-0.5 text-xs font-bold text-[#0A0806]"
                          style={{ backgroundColor: gradeInfo.color }}
                        >
                          {gradeInfo.labelVi}
                        </span>
                      </div>
                      <h3 className="font-heritage mt-0.5 text-2xl font-bold text-[#FEF6E4] sm:text-3xl">
                        {lastResult.artifact.nameVi}
                      </h3>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 border-t border-[#D4A359]/16 pt-4 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <ArtifactPreviewCanvas
                        meshKind={lastResult.artifact.meshKind}
                        grade={lastResult.grade}
                        className="h-52 w-full overflow-hidden rounded-xl border border-[#D4A359]/25 bg-[#080605]"
                      />
                    </div>
                    <div className="flex flex-col justify-between gap-3 sm:col-span-7">
                      {(() => {
                        const story = getArtifactStory(lastResult.artifact.id);
                        const storyAlreadyRead = readStoryIds.includes(lastResult.artifact.id);
                        return (
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="inline-flex items-center gap-1.5 font-semibold text-[#E5B567]">
                                <BookOpen className="h-3.5 w-3.5" />
                                <span>Mảnh ký ức vừa thức giấc</span>
                              </span>
                              {story && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-[#9C8E7D]">
                                  <MapPin className="h-3 w-3 text-[#D4A359]" />
                                  {story.locationVi}
                                </span>
                              )}
                            </div>

                            <dl className="grid grid-cols-2 gap-3 border-b border-[#D4A359]/14 pb-2.5 text-xs">
                              <div>
                                <dt className="text-[#8E8070]">Niên đại</dt>
                                <dd className="mt-0.5 font-semibold text-[#FEF6E4]">
                                  {lastResult.artifact.eraVi}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[#8E8070]">Chất liệu</dt>
                                <dd className="mt-0.5 font-semibold text-[#FEF6E4]">
                                  {lastResult.artifact.materialVi}
                                </dd>
                              </div>
                            </dl>

                            {story ? (
                              <div className="space-y-2.5">
                                <h4 className="font-heritage text-lg font-semibold leading-[1.3] text-[#F7E7CE]">
                                  {story.chronicleTitleVi}
                                </h4>
                                <p className="text-sm leading-relaxed text-[#DFD4C6]">
                                  {story.teaserVi}
                                </p>
                                <blockquote className="border-l-2 border-[#D4A359]/50 pl-3 text-xs italic text-[#CBB89E]">
                                  {story.epigraphVi}
                                </blockquote>

                                <div className="pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setStoryArtifactId(lastResult.artifact.id)}
                                    className="inline-flex items-center gap-2 rounded-lg border border-[#D4A359]/50 bg-[#1B150E] px-3.5 py-2 text-xs font-semibold text-[#FDE68A] transition hover:border-[#FDE68A]/70 hover:bg-[#251C12]"
                                  >
                                    <Volume2 className="h-3.5 w-3.5 text-[#D4A359]" />
                                    <span>
                                      {storyAlreadyRead
                                        ? 'Đọc & Nghe Lại Câu Chuyện 3 Hồi'
                                        : `Đọc & Nghe Câu Chuyện 3 Hồi (+${story.storyKpReward} KP)`}
                                    </span>
                                    <ArrowRight className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="text-sm leading-relaxed text-[#CFC3B4]">
                                {lastResult.artifact.summaryVi}
                              </p>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-[#D4A359]/16 pt-3">
                    {lastResult.outcome === 'new' && (
                      <div className="flex items-center justify-between border-l-2 border-[#2DD4BF] bg-[#0E201D]/80 px-4 py-2 text-sm font-semibold text-[#CCFBF1]">
                        <span>Cổ vật mới đã đưa vào Bảo Tàng!</span>
                        <span className="font-bold text-[#5EEAD4] tabular-nums">
                          +{lastResult.kpGained} KP
                        </span>
                      </div>
                    )}
                    {lastResult.outcome === 'grade_upgrade' && (
                      <div className="flex items-center justify-between border-l-2 border-[#2DD4BF] bg-[#0E201D]/80 px-4 py-2 text-sm font-semibold text-[#CCFBF1]">
                        <span>
                          Nâng hạng hiện vật Bảo Tàng ({lastResult.previousGrade} → {lastResult.grade})
                        </span>
                        <span className="font-bold text-[#5EEAD4] tabular-nums">
                          +{lastResult.kpGained} KP
                        </span>
                      </div>
                    )}
                    {lastResult.outcome === 'duplicate_rf' && (
                      <div className="flex items-center justify-between border-l-2 border-[#D4A359] bg-[#1F170D]/80 px-4 py-2 text-sm font-semibold text-[#FDE68A]">
                        <span>
                          Đã sở hữu (Hạng cao nhất: {lastResult.updatedEntry.bestGrade}) — Quy đổi quỹ phục chế
                        </span>
                        <span className="font-bold text-[#F5B951] tabular-nums">
                          +{lastResult.rfGained.toLocaleString('vi-VN')} RF
                        </span>
                      </div>
                    )}
                    {batchSummary && batchSummary.opened > 1 && (
                      <div className="text-xs text-[#C8B9A6] tabular-nums">
                        Tổng kết mở nhanh {batchSummary.opened} Rương:{' '}
                        <strong className="text-[#5EEAD4]">+{batchSummary.totalKp} KP</strong> ·{' '}
                        <strong className="text-[#F5B951]">
                          +{batchSummary.totalRf.toLocaleString('vi-VN')} RF
                        </strong>
                      </div>
                    )}
                  </div>
                </motion.div>
              ) : (
                <div className="flex min-h-[280px] flex-col items-center justify-center px-4 py-8 text-center">
                  <PackageOpen className="h-11 w-11 text-[#D4A359]/40" />
                  <p className="font-heritage mt-3 text-2xl font-bold text-[#FEF6E4]">
                    Bàn Giám Định Cổ Vật 360°
                  </p>
                  <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#A89A89]">
                    Chọn một Rương bên trái để mở khóa niêm phong, xem mô hình cổ vật xoay 360° và
                    cập nhật vào Đại Bảo Tàng. Rương nguyên vẹn ≥ 90% đạt chuẩn{' '}
                    <strong className="text-[#FDE68A]">Hạng S</strong>.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: XƯỞNG RÈN MASTER-DETAIL 2 CỘT (Nâng cấp CTA trên nếp gấp 720p)*/}
      {/* ==================================================================== */}
      {activeTab === 'equipment' && (
        <div className="space-y-3">
          {/* Compact Single-Row Hairline Maintenance Strip */}
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-[#D4A359]/16 pb-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold text-[#FEF6E4]">
                Độ bền {pickaxeTier.nameVi} (Lv.{equipment.pickaxeLevel})
              </span>
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-stone-800/90 sm:w-40">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${
                    durPct <= 25
                      ? 'bg-rose-500'
                      : durPct <= 55
                        ? 'bg-[#F59E0B]'
                        : 'bg-[#2DD4BF]'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, durPct))}%` }}
                />
              </div>
              <span
                className={`font-semibold tabular-nums ${
                  durPct <= 25 ? 'text-rose-400' : 'text-[#FDE68A]'
                }`}
              >
                {curDur}/{maxDur} ({durPct}%)
              </span>

              <button
                type="button"
                disabled={missingDur <= 0 || rf <= 0}
                onClick={handleRepair}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4A359]/45 bg-[#1B140C] px-3 py-1 text-xs font-bold text-[#FDE68A] transition-colors duration-200 hover:bg-[#261B10] disabled:cursor-not-allowed disabled:border-stone-800 disabled:bg-[#110D0A] disabled:text-[#6E6357]"
              >
                <Wrench className="h-3 w-3" />
                {missingDur <= 0
                  ? 'Nguyên vẹn 100%'
                  : rf >= repairCost
                    ? `Sửa đầy (${repairCost.toLocaleString('vi-VN')} RF)`
                    : `Sửa phần (${rf.toLocaleString('vi-VN')} RF)`}
              </button>
            </div>

            <div className="flex items-center gap-4 text-[#A89A89] tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <BatteryCharging className="h-3.5 w-3.5 text-[#2DD4BF]" />
                <span>
                  Đèn Pin Lv.{equipment.flashlightLevel} ·{' '}
                  <strong className="text-[#5EEAD4]">
                    {Math.round(equipment.flashlightBattery)}%
                  </strong>
                </span>
              </span>
              <span aria-hidden="true" className="hidden h-3.5 w-px bg-[#D4A359]/20 sm:block" />
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#D4A359]" />
                <span>
                  Tổng cấp Xưởng Rèn:{' '}
                  <strong className="text-[#FEF6E4]">{totalForgeLevels}/25</strong>
                </span>
              </span>
            </div>
          </div>

          {/* 2-COLUMN UNIFIED HAIRLINE FORGE WORKBENCH */}
          <div className="grid grid-cols-1 divide-y divide-[#D4A359]/16 overflow-hidden rounded-2xl border border-[#D4A359]/20 bg-[#0F0C09]/90 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* LEFT RAIL: 5 TOOL TRACKS (Hairline divided, zero nested boxes) */}
            <div className="divide-y divide-[#D4A359]/14 lg:col-span-5">
              {upgradeTracks.map((track) => {
                const selected = track.slot === activeTrack.slot;
                const isMax = track.level >= 5;
                const canAfford = !isMax && rf >= track.upgradeCostRf;
                const pal = TIER_METAL_PALETTES[track.level];

                return (
                  <button
                    key={track.slot}
                    type="button"
                    onClick={() => setSelectedSlot(track.slot)}
                    className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-200 focus:outline-none ${
                      selected
                        ? 'border-l-2 border-[#D4A359] bg-[#1C150E]'
                        : 'border-l-2 border-transparent hover:bg-[#15100B]'
                    }`}
                  >
                    <EquipmentBlueprint
                      slot={track.slot}
                      level={track.level}
                      size="sm"
                      className="h-10! w-10!"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="truncate text-sm font-bold text-[#FEF6E4]">
                            {track.title}
                          </span>
                          {track.hotkey && (
                            <span className="rounded border border-[#D4A359]/25 bg-[#0A0806] px-1.5 py-0.5 text-[11px] font-semibold text-[#E5B567] tabular-nums">
                              [{track.hotkey}]
                            </span>
                          )}
                        </div>
                        <span
                          className={`shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${pal.badgeCls}`}
                        >
                          Lv.{track.level}/5
                        </span>
                      </div>

                      <div className="mt-0.5 truncate text-xs text-[#9C8E7D]">
                        {track.currentName}
                      </div>

                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <LevelPips level={track.level} />
                        {isMax ? (
                          <span className="text-[11px] font-semibold text-[#5EEAD4]">Tối đa</span>
                        ) : canAfford ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#F5B951] tabular-nums">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
                            {track.upgradeCostRf.toLocaleString('vi-VN')} RF
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-[#7D7164] tabular-nums">
                            {track.upgradeCostRf.toLocaleString('vi-VN')} RF
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* RIGHT STAGE: COMPACT EDITORIAL FORGE WORKBENCH (CTA fits above 720p fold) */}
            <div className="flex flex-col lg:col-span-7">
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${activeTrack.slot}-${activeTrack.level}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="flex h-full flex-col justify-between"
                >
                  <div>
                    {/* Blueprint Showcase Header (No inner box border — clean hairline bottom) */}
                    <div
                      className="flex flex-col items-center gap-4 border-b border-[#D4A359]/16 px-5 py-4 sm:flex-row"
                      style={{
                        background: `radial-gradient(circle at 18% 50%, ${activePalette.glowRgba}, rgba(15,12,9,0.2) 64%)`,
                      }}
                    >
                      <EquipmentBlueprint
                        slot={activeTrack.slot}
                        level={activeTrack.level}
                        size="lg"
                        className="h-24! w-24! sm:h-28! sm:w-28!"
                      />

                      <div className="min-w-0 flex-1 text-center sm:text-left">
                        <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:justify-start">
                          <span
                            className={`rounded border px-2 py-0.5 text-[11px] font-bold ${activePalette.badgeCls}`}
                          >
                            {activePalette.tierLabel}
                          </span>
                          {nextPalette && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#A89A89]">
                              <ArrowRight className="h-3 w-3 text-[#D4A359]" />
                              <span className="text-[#FDE68A]">{nextPalette.tierLabel}</span>
                            </span>
                          )}
                        </div>

                        <h2 className="font-heritage mt-1.5 text-2xl leading-tight font-bold text-[#FEF6E4] sm:text-3xl">
                          {activeTrack.currentName}
                        </h2>

                        <p className="mt-1 text-xs leading-relaxed text-[#C8B9A6]">
                          {activeTrack.roleSummary}
                        </p>

                        {activeTrack.nextName && (
                          <div className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#5EEAD4]">
                            <Sparkles className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              Bản vẽ kế tiếp:{' '}
                              <strong className="text-[#FEF6E4]">{activeTrack.nextName}</strong>
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 2×2 Open Stat Comparison Bars (Zero nested card boxes, saves ~150px height) */}
                    <div className="px-5 pt-4 pb-3">
                      <div className="mb-3 flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#E5B567]">
                          Thông số kỹ thuật &amp; Hiệu năng
                        </span>
                        {activeTrack.level < 5 && (
                          <span className="text-[#5EEAD4] tabular-nums">
                            Lv.{activeTrack.level} → Lv.{activeTrack.level + 1}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-x-6 gap-y-3.5 sm:grid-cols-2">
                        {activeTrack.metrics.map((m) => (
                          <div key={m.label}>
                            <div className="flex flex-wrap items-baseline justify-between gap-1.5 text-xs">
                              <span className="text-[#A89A89]">{m.label}</span>
                              <div className="flex items-center gap-1.5 tabular-nums">
                                <span className="font-bold text-[#FEF6E4]">{m.currentText}</span>
                                {m.nextText && (
                                  <>
                                    <ArrowRight className="h-3 w-3 text-[#7D7164]" />
                                    <span className="font-bold text-[#5EEAD4]">{m.nextText}</span>
                                  </>
                                )}
                                {m.deltaText && (
                                  <span className="text-[11px] font-semibold text-[#2DD4BF]">
                                    ({m.deltaText})
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="relative mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-800/90">
                              {m.nextPct !== undefined && (
                                <div
                                  className="absolute inset-y-0 left-0 rounded-full bg-[#2DD4BF]/50 transition-[width] duration-300"
                                  style={{ width: `${Math.min(100, m.nextPct)}%` }}
                                />
                              )}
                              <div
                                className="relative h-full rounded-full bg-gradient-to-r from-[#C28E36] to-[#FDE68A] transition-[width] duration-300"
                                style={{ width: `${Math.min(100, m.currentPct)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {activeTrack.nextFeatureNote && (
                        <p className="mt-3 border-l-2 border-[#D4A359]/60 pl-3 text-xs text-[#E5B567]">
                          {activeTrack.nextFeatureNote}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Primary Forge Upgrade CTA — Always above the 1280×720 fold */}
                  <div className="border-t border-[#D4A359]/16 px-5 py-3.5">
                    {activeTrack.level >= 5 ? (
                      <div className="flex items-center justify-center gap-2 rounded-xl border border-[#2DD4BF]/35 bg-[#102421] py-2.5 text-sm font-bold text-[#99F6E4]">
                        <Award className="h-4 w-4 text-[#D4A359]" />
                        Đã đạt cấp tối đa nghệ nhân (Lv.5)
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={rf < activeTrack.upgradeCostRf}
                        onClick={() => handleUpgrade(activeTrack.slot, activeTrack.title)}
                        className="bronze-sheen flex w-full items-center justify-center gap-2 rounded-xl border border-[#FDE68A]/65 bg-gradient-to-r from-[#C28E36] via-[#E8AD3E] to-[#C98720] px-5 py-3 text-sm font-bold text-[#0A0806] shadow-[0_8px_24px_rgba(212,163,89,0.25)] transition-transform duration-200 ease-out hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:border-stone-800 disabled:bg-[#14100C] disabled:bg-none disabled:text-[#7D7164] disabled:shadow-none"
                      >
                        <Hammer className="h-4 w-4" />
                        {rf >= activeTrack.upgradeCostRf
                          ? `Rèn nâng cấp lên Lv.${activeTrack.level + 1} (${activeTrack.upgradeCostRf.toLocaleString('vi-VN')} RF)`
                          : `Thiếu ${(activeTrack.upgradeCostRf - rf).toLocaleString('vi-VN')} RF (Cần ${activeTrack.upgradeCostRf.toLocaleString('vi-VN')} RF)`}
                      </button>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: KHO TIẾP TẾ THỰC ĐỊA (GÓI NHANH + 2 NHÓM VẬT TƯ HAIRLINE)     */}
      {/* ==================================================================== */}
      {activeTab === 'consumables' && (
        <div className="space-y-4">
          {/* Clean Hairline 1-Click Quick Expedition Bundle (Zero box-in-box cage, unified Thuốc Nổ Thường) */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-y border-[#D4A359]/18 bg-gradient-to-r from-[#0F1E1C]/65 via-[#120E0A]/75 to-transparent px-4 py-3.5 sm:px-5">
            <div>
              <h2 className="font-heritage text-2xl leading-tight font-bold text-[#FEF6E4]">
                Gói Xuất Hành Nhanh Chuẩn Khảo Cổ
              </h2>
              <p className="mt-1 text-xs text-[#C8B9A6] sm:text-sm">
                Gồm <strong className="text-[#FDE68A]">2× Thang Dây</strong> ·{' '}
                <strong className="text-[#FDE68A]">2× Đèn Cắm Hang</strong> ·{' '}
                <strong className="text-[#FDE68A]">1× Pin Dự Phòng</strong> ·{' '}
                <strong className="text-[#FDE68A]">1× Thuốc Nổ Thường</strong> — đủ sinh tồn một chuyến sâu.
              </p>
            </div>

            <button
              type="button"
              disabled={!canAffordBundle}
              onClick={handleBuyBundle}
              className="bronze-sheen inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#99F6E4]/50 bg-[#2DD4BF] px-5 py-2.5 text-xs font-extrabold text-[#0A0806] shadow-[0_8px_20px_rgba(45,212,191,0.2)] transition-transform duration-200 hover:bg-[#5EEAD4] active:scale-[0.98] disabled:cursor-not-allowed disabled:border-stone-800 disabled:bg-[#14100C] disabled:text-[#6E6357] disabled:shadow-none sm:text-sm"
            >
              <Package className="h-4 w-4" />
              {canAffordBundle
                ? `Mua Gói Nhanh (${bundleTotalCost.toLocaleString('vi-VN')} RF)`
                : `Thiếu ${(bundleTotalCost - rf).toLocaleString('vi-VN')} RF`}
            </button>
          </div>

          {/* Group 1: Survival & Cave Illumination (Unified Hairline Grid) */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#5EEAD4]">
              <BatteryCharging className="h-4 w-4" />
              <span>Nhóm I · Sinh tồn &amp; Chiếu sáng hang tối</span>
            </div>
            <div className="bento-panel grid grid-cols-1 divide-y divide-[#D4A359]/16 overflow-hidden rounded-2xl md:grid-cols-3 md:divide-x md:divide-y-0">
              {SURVIVAL_CONSUMABLE_IDS.map((id) => renderSupplyCell(id, 'jade'))}
            </div>
          </section>

          {/* Group 2: Marking & Explosives (Unified Hairline Grid + Distinct [G] Thường / [G] Địa Chấn) */}
          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-[#E5B567]">
                <Flame className="h-4 w-4" />
                <SprayCan className="h-3.5 w-3.5 opacity-80" />
                <span>Nhóm II · Đánh dấu đường &amp; Thuốc nổ phá đá</span>
              </div>
              <span className="text-[#9C8E7D]">
                Trong hầm bấm <strong className="text-[#DFD3C3]">[Tab]</strong> khi cầm thuốc nổ để đổi giữa Thường &amp; Địa Chấn.
              </span>
            </div>
            <div className="bento-panel grid grid-cols-1 divide-y divide-[#D4A359]/16 overflow-hidden rounded-2xl md:grid-cols-3 md:divide-x md:divide-y-0">
              {TACTICAL_CONSUMABLE_IDS.map((id) => renderSupplyCell(id, 'amber'))}
            </div>
          </section>
        </div>
      )}

      {/* Full-Focus 3-Act Historical Story Modal launched right from Chest Unboxing */}
      <StoryReaderModal
        artifactId={storyArtifactId}
        onClose={() => setStoryArtifactId(null)}
        onSelectArtifact={(nextId) => {
          setStoryArtifactId(null);
          openModal('artifact_inspect', nextId);
        }}
      />
    </div>
  );
}

export default WarehouseView;
