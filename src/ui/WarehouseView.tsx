/**
 * T6.2 — WarehouseView.tsx
 * Unified 3-tab Hub Warehouse:
 * 1. Mở Rương Cổ Vật (with 360° ArtifactPreviewCanvas)
 * 2. Sửa & Nâng Cấp Trang Bị (5 slots)
 * 3. Mua Vật Tư Tiêu Hao (6 items)
 */

import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  Award,
  BatteryCharging,
  BookOpen,
  Package,
  PackageOpen,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { getChapter } from '../data/chapters';
import {
  CHEST_TIER_DROP_TABLES,
  QUALITY_GRADE_RULES,
  RARITY_REWARDS,
} from '../data/dropTables';
import {
  calcRepairCostRf,
  CONSUMABLES,
  getBackpackTier,
  getFlashlightTier,
  getPickaxeTier,
  getRadarTier,
  getTrowelTier,
} from '../data/equipment';
import type { UnboxResult } from '../engine/chestEngine';
import { ArtifactPreviewCanvas } from '../scene/ArtifactModels';
import { useGameStore, type UpgradeSlot } from '../store/useGameStore';
import type { EquipmentLevel } from '../types/game';

type WarehouseTab = 'chests' | 'equipment' | 'consumables';

interface WarehouseViewProps {
  onBack: () => void;
}

export function WarehouseView({ onBack }: WarehouseViewProps) {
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
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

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

  useEffect(() => {
    return () => {
      if (openTimerRef.current !== null) {
        clearTimeout(openTimerRef.current);
      }
    };
  }, []);

  const selectedChest =
    chestBag.find((c) => c.uid === selectedUid) ?? (chestBag.length > 0 ? chestBag[0] : null);

  const handleOpenSingle = () => {
    if (!selectedChest || isOpening) return;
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
      }
    }, 550);
  };

  const handleOpenAll = () => {
    if (chestBag.length === 0 || isOpening) return;
    setIsOpening(true);
    openTimerRef.current = setTimeout(() => {
      openTimerRef.current = null;
      let opened = 0;
      let totalKp = 0;
      let totalRf = 0;
      let latest: UnboxResult | null = null;

      while (useGameStore.getState().chestBag.length > 0) {
        const res = openNextChest();
        if (!res) break;
        opened++;
        totalKp += res.kpGained;
        totalRf += res.rfGained;
        latest = res;
      }

      setIsOpening(false);
      if (latest) {
        setLastResult(latest);
        setBatchSummary({ opened, totalKp, totalRf });
        setSelectedUid(null);
      }
    }, 550);
  };

  const pickaxeTier = getPickaxeTier(equipment.pickaxeLevel);
  const maxDur = pickaxeTier.maxDurability;
  const curDur = Math.round(equipment.pickaxeDurability);
  const missingDur = Math.max(0, maxDur - equipment.pickaxeDurability);
  const repairCost = calcRepairCostRf(equipment.pickaxeLevel, equipment.pickaxeDurability);
  const durPct = Math.round((equipment.pickaxeDurability / maxDur) * 100);

  const handleRepair = () => {
    const res = repairPickaxe();
    if (res.repaired > 0) {
      setFeedbackMsg(
        `Đã sửa +${Math.round(res.repaired)} độ bền Cuốc (-${res.costRf.toLocaleString()} RF).`,
      );
    }
  };

  const handleUpgrade = (slot: UpgradeSlot, label: string) => {
    const ok = upgradeEquipment(slot);
    if (ok) {
      setFeedbackMsg(`Đã nâng cấp ${label} thành công!`);
    }
  };

  const handleBuy = (itemId: (typeof CONSUMABLES)[number]['id'], qty: number, nameVi: string) => {
    const ok = buyConsumable(itemId, qty);
    if (ok) {
      setFeedbackMsg(`Đã mua ${qty}× ${nameVi}.`);
    }
  };

  const upgradeTracks: Array<{
    slot: UpgradeSlot;
    title: string;
    level: EquipmentLevel;
    currentName: string;
    currentStats: string;
    nextStats: string | null;
    upgradeCostRf: number;
  }> = [
    (() => {
      const cur = getPickaxeTier(equipment.pickaxeLevel);
      const next =
        equipment.pickaxeLevel < 5
          ? getPickaxeTier((equipment.pickaxeLevel + 1) as EquipmentLevel)
          : null;
      return {
        slot: 'pickaxe',
        title: 'Cuốc Địa Chất [1]',
        level: equipment.pickaxeLevel,
        currentName: cur.nameVi,
        currentStats: `Lực ${cur.power} · Tốc ${cur.swingSpeed}/s · Bền ${cur.maxDurability} · May mắn ${cur.fortune.toFixed(2)}×`,
        nextStats: next
          ? `→ ${next.nameVi}: Lực ${next.power} · Tốc ${next.swingSpeed}/s · Bền ${next.maxDurability} · May mắn ${next.fortune.toFixed(2)}×`
          : null,
        upgradeCostRf: next?.upgradeCostRf ?? 0,
      };
    })(),
    (() => {
      const cur = getTrowelTier(equipment.trowelLevel);
      const next =
        equipment.trowelLevel < 5
          ? getTrowelTier((equipment.trowelLevel + 1) as EquipmentLevel)
          : null;
      return {
        slot: 'trowel',
        title: 'Bộ Bay & Chổi [2]',
        level: equipment.trowelLevel,
        currentName: cur.nameVi,
        currentStats: `Thời gian bóc Đất sét: ${cur.cleanSec.toFixed(1)}s`,
        nextStats: next ? `→ ${next.nameVi}: ${next.cleanSec.toFixed(1)}s` : null,
        upgradeCostRf: next?.upgradeCostRf ?? 0,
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
        title: 'Máy Dò Radar GPR [Q]',
        level: equipment.radarLevel,
        currentName: cur.nameVi,
        currentStats: `Bán kính ${cur.scanRadiusM}m · ${cur.featureVi}`,
        nextStats: next ? `→ ${next.scanRadiusM}m · ${next.featureVi}` : null,
        upgradeCostRf: next?.upgradeCostRf ?? 0,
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
        title: 'Đèn Pin Khảo Cổ [E]',
        level: equipment.flashlightLevel,
        currentName: cur.nameVi,
        currentStats: `Thời lượng ${cur.durationSec}s · Tầm chiếu ${cur.rangeM}m`,
        nextStats: next ? `→ Thời lượng ${next.durationSec}s · Tầm chiếu ${next.rangeM}m` : null,
        upgradeCostRf: next?.upgradeCostRf ?? 0,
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
        currentStats: `Sức chứa: ${cur.chestSlots} Rương / chuyến`,
        nextStats: next ? `→ ${next.nameVi}: ${next.chestSlots} Rương / chuyến` : null,
        upgradeCostRf: next?.upgradeCostRf ?? 0,
      };
    })(),
  ];

  const rarityInfo = lastResult ? RARITY_REWARDS[lastResult.rolledRarity] : null;
  const gradeInfo = lastResult ? QUALITY_GRADE_RULES[lastResult.grade] : null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-900 px-3.5 py-2 text-xs font-semibold text-stone-200 transition hover:border-amber-400/50 hover:bg-stone-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại Sảnh Chính
          </button>
          <div>
            <h2 className="text-xl font-extrabold text-amber-100">Kho Vật Phẩm &amp; Xưởng Rèn</h2>
            <p className="text-xs text-stone-400">
              Mở Rương Cổ Vật 360°, bảo trì &amp; nâng cấp 5 trang bị, tiếp tế 6 vật tư thực địa
            </p>
          </div>
        </div>

        {feedbackMsg && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3.5 py-2 text-xs font-semibold text-emerald-200">
            {feedbackMsg}
          </div>
        )}
      </div>

      {/* 3 Tabs Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-stone-800 bg-stone-900/80 p-2">
        <button
          type="button"
          onClick={() => setActiveTab('chests')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
            activeTab === 'chests'
              ? 'bg-amber-400 text-stone-950 shadow'
              : 'text-stone-300 hover:bg-stone-800'
          }`}
        >
          <PackageOpen className="h-4 w-4" />
          Mở Rương Cổ Vật
          {chestBag.length > 0 && (
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                activeTab === 'chests'
                  ? 'bg-stone-950 text-amber-300'
                  : 'bg-amber-400/20 text-amber-300'
              }`}
            >
              {chestBag.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('equipment')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
            activeTab === 'equipment'
              ? 'bg-amber-400 text-stone-950 shadow'
              : 'text-stone-300 hover:bg-stone-800'
          }`}
        >
          <ArrowUpCircle className="h-4 w-4" />
          Sửa &amp; Nâng Cấp Trang Bị (5)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('consumables')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
            activeTab === 'consumables'
              ? 'bg-amber-400 text-stone-950 shadow'
              : 'text-stone-300 hover:bg-stone-800'
          }`}
        >
          <Package className="h-4 w-4" />
          Mua Vật Tư Tiêu Hao (6)
        </button>
      </div>

      {/* TAB 1: MỞ RƯƠNG CỔ VẬT */}
      {activeTab === 'chests' && (
        <div className="grid grid-cols-1 gap-5 rounded-2xl border border-stone-800 bg-stone-900/70 p-5 md:grid-cols-12">
          {/* Left Queue */}
          <div className="md:col-span-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-semibold tracking-wider text-stone-400 uppercase">
                Rương trong Ba lô ({chestBag.length})
              </h3>
              {chestBag.length > 1 && (
                <button
                  type="button"
                  disabled={isOpening}
                  onClick={handleOpenAll}
                  className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/30 disabled:opacity-40"
                >
                  Mở tất cả
                </button>
              )}
            </div>

            {chestBag.length === 0 ? (
              <div className="rounded-xl border border-dashed border-stone-700 bg-stone-950/60 p-5 text-center text-xs text-stone-400">
                Ba lô chưa có Rương Cổ Vật nào. Hãy vào{' '}
                <span className="font-semibold text-amber-300">Đảo Khai Quật</span> để tìm Rương
                bọc Đất sét và gọt sạch bằng Bay &amp; Chổi [2]!
              </div>
            ) : (
              <ul className="space-y-2">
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
                        className={`w-full rounded-xl border p-3 text-left transition ${
                          active
                            ? 'border-amber-400 bg-amber-500/10'
                            : 'border-stone-800 bg-stone-950/70 hover:border-stone-600'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className="text-sm font-semibold"
                            style={{ color: tierDef.radarColor }}
                          >
                            {tierDef.nameVi}
                          </span>
                          <span
                            className="rounded px-1.5 py-0.5 text-xs font-bold text-stone-950"
                            style={{ backgroundColor: gradeDef.color }}
                          >
                            Hạng {item.grade}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-xs text-stone-400">
                          <span>{getChapter(item.chapterId).shortNameVi}</span>
                          <span>Nguyên vẹn: {Math.round(item.integrity)}%</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Right Stage */}
          <div className="flex flex-col gap-4 md:col-span-8">
            {selectedChest && (
              <div className="rounded-xl border border-stone-800 bg-stone-950/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold text-stone-400 uppercase">
                      Đang chọn mở
                    </p>
                    <h4
                      className="mt-0.5 text-lg font-bold"
                      style={{ color: CHEST_TIER_DROP_TABLES[selectedChest.tier].radarColor }}
                    >
                      {CHEST_TIER_DROP_TABLES[selectedChest.tier].nameVi}
                    </h4>
                    <p className="mt-0.5 text-xs text-stone-400">
                      {getChapter(selectedChest.chapterId).nameVi} · Nguyên vẹn{' '}
                      <span className="font-semibold text-stone-200">
                        {Math.round(selectedChest.integrity)}%
                      </span>{' '}
                      ({QUALITY_GRADE_RULES[selectedChest.grade].labelVi})
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isOpening}
                    onClick={handleOpenSingle}
                    className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-stone-950 shadow-lg transition ${
                      isOpening
                        ? 'animate-pulse bg-amber-300'
                        : 'bg-amber-400 hover:bg-amber-300 active:scale-95'
                    }`}
                  >
                    <Sparkles className="h-4 w-4" />
                    {isOpening ? 'Đang giám định...' : 'Mở Rương'}
                  </button>
                </div>
              </div>
            )}

            {isOpening ? (
              <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-amber-400/40 bg-gradient-to-b from-amber-500/15 to-stone-950 p-10 text-center">
                <div className="flex h-20 w-20 animate-bounce items-center justify-center rounded-2xl border-2 border-amber-400 bg-amber-500/20 text-amber-300 shadow-[0_0_40px_rgba(250,204,21,0.45)]">
                  <PackageOpen className="h-10 w-10" />
                </div>
                <p className="mt-4 text-base font-bold text-amber-200">
                  Đang mở khóa niêm phong Rương Cổ Vật...
                </p>
                <p className="mt-1 text-xs text-stone-400">
                  Phân tích niên đại &amp; chất liệu hiện vật
                </p>
              </div>
            ) : lastResult && rarityInfo && gradeInfo ? (
              <div
                className="flex flex-col justify-between rounded-2xl border p-5 shadow-inner"
                style={{
                  borderColor: `${rarityInfo.color}66`,
                  background: `radial-gradient(circle at top, ${rarityInfo.color}1F, rgba(12,10,9,0.92) 70%)`,
                }}
              >
                <div>
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-12 w-12 items-center justify-center rounded-2xl border shadow-lg"
                      style={{
                        borderColor: rarityInfo.color,
                        backgroundColor: `${rarityInfo.color}22`,
                        color: rarityInfo.color,
                      }}
                    >
                      <Award className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide uppercase"
                          style={{
                            backgroundColor: `${rarityInfo.color}28`,
                            color: rarityInfo.color,
                          }}
                        >
                          {rarityInfo.labelVi}
                        </span>
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-stone-950"
                          style={{ backgroundColor: gradeInfo.color }}
                        >
                          {gradeInfo.labelVi}
                        </span>
                      </div>
                      <h3 className="mt-1 text-xl font-extrabold text-stone-50">
                        {lastResult.artifact.nameVi}
                      </h3>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <ArtifactPreviewCanvas
                        meshKind={lastResult.artifact.meshKind}
                        grade={lastResult.grade}
                        className="h-52 w-full overflow-hidden rounded-xl border border-stone-800 bg-stone-950/90"
                      />
                    </div>
                    <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-4 sm:col-span-7">
                      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-amber-300 uppercase">
                        <BookOpen className="h-3.5 w-3.5" />
                        Thẻ Bách Khoa Sử Học
                      </div>
                      <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                        <div>
                          <dt className="text-stone-500">Niên đại</dt>
                          <dd className="font-medium text-stone-200">{lastResult.artifact.eraVi}</dd>
                        </div>
                        <div>
                          <dt className="text-stone-500">Chất liệu</dt>
                          <dd className="font-medium text-stone-200">
                            {lastResult.artifact.materialVi}
                          </dd>
                        </div>
                      </dl>
                      <p className="mt-3 text-sm leading-relaxed text-stone-300">
                        {lastResult.artifact.summaryVi}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  {lastResult.outcome === 'new' && (
                    <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-200">
                      <span>Cổ vật mới đã đưa vào Bảo Tàng!</span>
                      <span className="font-bold text-sky-300">+{lastResult.kpGained} KP</span>
                    </div>
                  )}
                  {lastResult.outcome === 'grade_upgrade' && (
                    <div className="flex items-center justify-between rounded-xl border border-sky-500/40 bg-sky-500/15 px-4 py-2.5 text-sm font-semibold text-sky-200">
                      <span>
                        Nâng cấp hiện vật Bảo Tàng ({lastResult.previousGrade} → {lastResult.grade})!
                      </span>
                      <span className="font-bold text-sky-300">
                        +{lastResult.kpGained} KP chênh lệch
                      </span>
                    </div>
                  )}
                  {lastResult.outcome === 'duplicate_rf' && (
                    <div className="flex items-center justify-between rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-sm font-semibold text-amber-200">
                      <span>
                        Đã sở hữu (Hạng cao nhất: {lastResult.updatedEntry.bestGrade}) — Quy đổi
                        ngân sách
                      </span>
                      <span className="font-bold text-amber-300">
                        +{lastResult.rfGained.toLocaleString()} RF
                      </span>
                    </div>
                  )}
                  {batchSummary && batchSummary.opened > 1 && (
                    <div className="rounded-lg border border-stone-800 bg-stone-950/70 px-3 py-2 text-xs text-stone-300">
                      Tổng kết mở nhanh {batchSummary.opened} Rương:{' '}
                      <span className="font-semibold text-sky-300">
                        +{batchSummary.totalKp} KP
                      </span>{' '}
                      ·{' '}
                      <span className="font-semibold text-amber-300">
                        +{batchSummary.totalRf.toLocaleString()} RF
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-stone-800 bg-stone-950/50 p-10 text-center">
                <PackageOpen className="h-12 w-12 text-stone-600" />
                <p className="mt-3 text-sm font-semibold text-stone-300">
                  Chọn một Rương bên trái để giám định &amp; xem mô hình 3D 360°
                </p>
                <p className="mt-1 max-w-md text-xs text-stone-500">
                  Rương có Độ nguyên vẹn ≥ 90% đạt Hạng S — tăng +15% tỷ lệ cổ vật bậc cao và nhận
                  trọn 100% KP.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SỬA & NÂNG CẤP 5 TRANG BỊ */}
      {activeTab === 'equipment' && (
        <div className="space-y-5">
          {/* Repair + Battery Banner */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="rounded-2xl border border-stone-800 bg-stone-900/80 p-5 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-stone-100">
                    {pickaxeTier.nameVi} (Lv.{equipment.pickaxeLevel})
                  </h3>
                  <p className="mt-1 text-xs text-stone-400">
                    Chi phí sửa chữa chuẩn tại Kho: 0.4 RF / điểm độ bền bị mất
                  </p>
                </div>

                <button
                  type="button"
                  disabled={missingDur <= 0 || rf <= 0}
                  onClick={handleRepair}
                  className="flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-stone-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-500"
                >
                  <Wrench className="h-4 w-4" />
                  {missingDur <= 0
                    ? 'Cuốc đang nguyên vẹn 100%'
                    : rf >= repairCost
                      ? `Sửa Đầy Cuốc (${repairCost.toLocaleString()} RF)`
                      : `Sửa một phần (${rf.toLocaleString()} RF)`}
                </button>
              </div>

              <div className="mt-4">
                <div className="mb-1.5 flex justify-between text-xs font-medium">
                  <span className="text-stone-300">
                    Độ bền: {curDur} / {maxDur}
                  </span>
                  <span className={durPct <= 25 ? 'text-rose-400' : 'text-amber-300'}>
                    {durPct}%
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-stone-800">
                  <div
                    className={`h-full transition-all ${
                      durPct <= 20
                        ? 'bg-rose-500'
                        : durPct <= 50
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, durPct))}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 lg:col-span-4">
              <div className="flex items-center gap-3">
                <BatteryCharging className="h-6 w-6 text-emerald-400" />
                <div>
                  <p className="text-sm font-bold text-emerald-200">
                    Đèn Pin (Lv.{equipment.flashlightLevel})
                  </p>
                  <p className="text-xs text-emerald-300/80">Tự động sạc đầy khi về Đảo / Trại</p>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-xs text-emerald-300/80">Pin hiện tại</span>
                <span className="rounded-lg bg-emerald-500/20 px-3 py-1 text-sm font-extrabold text-emerald-200">
                  {Math.round(equipment.flashlightBattery)}%
                </span>
              </div>
            </div>
          </div>

          {/* 5 Upgrade Tracks */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {upgradeTracks.map((track) => {
              const isMax = track.level >= 5;
              const canAfford = !isMax && rf >= track.upgradeCostRf;
              const shortfall = Math.max(0, track.upgradeCostRf - rf);

              return (
                <div
                  key={track.slot}
                  className="flex flex-col justify-between rounded-2xl border border-stone-800 bg-stone-900/80 p-4"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold tracking-wider text-amber-400 uppercase">
                        {track.title}
                      </span>
                      <span className="rounded-md bg-stone-800 px-2 py-0.5 text-xs font-bold text-stone-200">
                        Lv.{track.level} / 5
                      </span>
                    </div>
                    <h4 className="mt-1.5 text-base font-bold text-stone-100">
                      {track.currentName}
                    </h4>
                    <p className="mt-1 text-xs text-stone-300">{track.currentStats}</p>
                    {track.nextStats && (
                      <p className="mt-2.5 rounded-lg bg-stone-950/90 px-2.5 py-1.5 text-xs text-sky-300">
                        {track.nextStats}
                      </p>
                    )}
                  </div>

                  <div className="mt-4">
                    {isMax ? (
                      <div className="w-full rounded-xl border border-emerald-500/30 bg-emerald-500/10 py-2 text-center text-xs font-bold text-emerald-300">
                        Đã đạt cấp tối đa (Lv.5)
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => handleUpgrade(track.slot, track.title)}
                        className="w-full rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-stone-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-400"
                      >
                        {canAfford
                          ? `Nâng lên Lv.${track.level + 1} (${track.upgradeCostRf.toLocaleString()} RF)`
                          : `Thiếu ${shortfall.toLocaleString()} RF (Cần ${track.upgradeCostRf.toLocaleString()} RF)`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: MUA 6 VẬT TƯ TIÊU HAO */}
      {activeTab === 'consumables' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {CONSUMABLES.map((item) => {
            const stock = consumables[item.inventoryKey];
            const canBuy1 = rf >= item.costRf;
            const canBuy5 = rf >= item.costRf * 5;
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-stone-800 bg-stone-900/80 p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-xs font-bold text-amber-300">
                        [{item.hotkey}]
                      </span>
                      <h4 className="text-sm font-bold text-stone-100">{item.nameVi}</h4>
                    </div>
                    <span className="rounded-md bg-stone-800/90 px-2 py-0.5 text-xs font-semibold text-stone-300">
                      Đang có: {stock}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-stone-400">
                    {item.descriptionVi}
                  </p>
                  <p className="mt-2 text-xs font-semibold text-amber-300">
                    Giá: {item.costRf.toLocaleString()} RF
                    {item.grantAmount > 1 ? ` (+${item.grantAmount} lần xịt / bình)` : ''}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canBuy1}
                    onClick={() => handleBuy(item.id, 1, item.nameVi)}
                    className="flex-1 rounded-xl bg-amber-400 px-3 py-2 text-xs font-extrabold text-stone-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-500"
                  >
                    Mua ×1 ({item.costRf} RF)
                  </button>
                  <button
                    type="button"
                    disabled={!canBuy5}
                    onClick={() => handleBuy(item.id, 5, item.nameVi)}
                    className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:border-stone-800 disabled:bg-stone-900 disabled:text-stone-600"
                  >
                    ×5 ({(item.costRf * 5).toLocaleString()} RF)
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default WarehouseView;
