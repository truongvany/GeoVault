import { useEffect, useState } from 'react';
import {
  ArrowUpCircle,
  BatteryCharging,
  BookOpen,
  Coins,
  Hammer,
  Package,
  Wrench,
  X,
} from 'lucide-react';
import {
  calcRepairCostRf,
  CONSUMABLES,
  getBackpackTier,
  getFlashlightTier,
  getPickaxeTier,
  getRadarTier,
  getTrowelTier,
} from '../data/equipment';
import { useGameStore, type UpgradeSlot } from '../store/useGameStore';
import type { EquipmentLevel } from '../types/game';

type ForgeTab = 'repair' | 'upgrades' | 'consumables';

export function ForgeShopModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const rf = useGameStore((s) => s.rf);
  const kp = useGameStore((s) => s.kp);
  const equipment = useGameStore((s) => s.equipment);
  const consumables = useGameStore((s) => s.consumables);
  const repairPickaxe = useGameStore((s) => s.repairPickaxe);
  const upgradeEquipment = useGameStore((s) => s.upgradeEquipment);
  const buyConsumable = useGameStore((s) => s.buyConsumable);
  const closeModal = useGameStore((s) => s.closeModal);

  const [activeTab, setActiveTab] = useState<ForgeTab>('repair');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  useEffect(() => {
    if (activeModal !== 'forge_shop') {
      setFeedbackMsg(null);
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        closeModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, closeModal]);

  if (activeModal !== 'forge_shop') return null;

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-500/35 bg-stone-900 text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 bg-stone-950/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400">
              <Hammer className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-amber-100">
                Xưởng Rèn &amp; Cửa Hàng Thực Địa
              </h2>
              <p className="text-xs text-stone-400">
                Sửa chữa Cuốc, nâng cấp 5 bộ trang bị chuyên dụng &amp; tiếp tế vật tư xuống hầm
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 rounded-lg border border-stone-800 bg-stone-900/90 px-3 py-1.5 text-sm">
              <span className="flex items-center gap-1.5 font-semibold text-amber-300">
                <Coins className="h-4 w-4" />
                {rf.toLocaleString()} RF
              </span>
              <span className="text-stone-700">|</span>
              <span className="flex items-center gap-1.5 font-semibold text-sky-300">
                <BookOpen className="h-4 w-4" />
                {kp.toLocaleString()} KP
              </span>
            </div>

            <button
              type="button"
              onClick={closeModal}
              className="flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-medium text-stone-200 transition hover:border-stone-500 hover:bg-stone-700"
            >
              <X className="h-4 w-4" />
              Đóng [ESC]
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 border-b border-stone-800 bg-stone-950/40 px-6 py-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('repair')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === 'repair'
                ? 'bg-amber-400 text-stone-950'
                : 'text-stone-300 hover:bg-stone-800'
            }`}
          >
            <Wrench className="h-4 w-4" />
            Sửa Chữa &amp; Bảo Trì
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('upgrades')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === 'upgrades'
                ? 'bg-amber-400 text-stone-950'
                : 'text-stone-300 hover:bg-stone-800'
            }`}
          >
            <ArrowUpCircle className="h-4 w-4" />
            Nâng Cấp Trang Bị (5)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('consumables')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === 'consumables'
                ? 'bg-amber-400 text-stone-950'
                : 'text-stone-300 hover:bg-stone-800'
            }`}
          >
            <Package className="h-4 w-4" />
            Vật Tư Thực Địa (6)
          </button>

          {feedbackMsg && (
            <span className="ml-auto rounded-md bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">
              {feedbackMsg}
            </span>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'repair' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-stone-100">
                      {pickaxeTier.nameVi} (Lv.{equipment.pickaxeLevel})
                    </h3>
                    <p className="mt-1 text-xs text-stone-400">
                      Chi phí sửa chữa chuẩn tại Trại: 0.4 RF / điểm độ bền bị mất
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={missingDur <= 0 || rf <= 0}
                    onClick={handleRepair}
                    className="flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-stone-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-500"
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

              <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <div className="flex items-center gap-3">
                  <BatteryCharging className="h-6 w-6 text-emerald-400" />
                  <div>
                    <p className="text-sm font-semibold text-emerald-200">
                      Đèn Pin Khảo Cổ (Lv.{equipment.flashlightLevel})
                    </p>
                    <p className="text-xs text-emerald-300/80">
                      Đã sạc đầy miễn phí khi đứng trong khu vực Trại Căn Cứ
                    </p>
                  </div>
                </div>
                <span className="rounded-lg bg-emerald-500/20 px-3 py-1 text-sm font-bold text-emerald-200">
                  {Math.round(equipment.flashlightBattery)}% Pin
                </span>
              </div>
            </div>
          )}

          {activeTab === 'upgrades' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {upgradeTracks.map((track) => {
                const isMax = track.level >= 5;
                const canAfford = !isMax && rf >= track.upgradeCostRf;
                const shortfall = Math.max(0, track.upgradeCostRf - rf);

                return (
                  <div
                    key={track.slot}
                    className="flex flex-col justify-between rounded-xl border border-stone-800 bg-stone-950/60 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold tracking-wider text-amber-400 uppercase">
                          {track.title}
                        </span>
                        <span className="rounded-md bg-stone-800 px-2 py-0.5 text-xs font-bold text-stone-200">
                          Lv.{track.level} / 5
                        </span>
                      </div>
                      <h4 className="mt-1 text-base font-bold text-stone-100">
                        {track.currentName}
                      </h4>
                      <p className="mt-1 text-xs text-stone-300">{track.currentStats}</p>
                      {track.nextStats && (
                        <p className="mt-2 rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs text-sky-300">
                          {track.nextStats}
                        </p>
                      )}
                    </div>

                    <div className="mt-4">
                      {isMax ? (
                        <div className="w-full rounded-lg border border-emerald-500/30 bg-emerald-500/10 py-2 text-center text-xs font-bold text-emerald-300">
                          Đã đạt cấp tối đa (Lv.5)
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => handleUpgrade(track.slot, track.title)}
                          className="w-full rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-stone-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-400"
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
          )}

          {activeTab === 'consumables' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {CONSUMABLES.map((item) => {
                const stock = consumables[item.inventoryKey];
                const canBuy1 = rf >= item.costRf;
                const canBuy5 = rf >= item.costRf * 5;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-xl border border-stone-800 bg-stone-950/60 p-4"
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
                      <p className="mt-1.5 text-xs font-medium text-amber-300">
                        Giá: {item.costRf.toLocaleString()} RF
                        {item.grantAmount > 1 ? ` (+${item.grantAmount} lần xịt / bình)` : ''}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!canBuy1}
                        onClick={() => handleBuy(item.id, 1, item.nameVi)}
                        className="flex-1 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-stone-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-500"
                      >
                        Mua ×1 ({item.costRf} RF)
                      </button>
                      <button
                        type="button"
                        disabled={!canBuy5}
                        onClick={() => handleBuy(item.id, 5, item.nameVi)}
                        className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:border-stone-800 disabled:bg-stone-900 disabled:text-stone-600"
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
      </div>
    </div>
  );
}

export default ForgeShopModal;
