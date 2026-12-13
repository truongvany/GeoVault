/**
 * IslandSelectView.tsx — Editorial Museum Chapter & Expedition Selection (T9.1).
 * - Real Vietnamese heritage artwork per Chapter behind directional obsidian scrims
 * - Strictly 2 font families (Cormorant Garamond display + Be Vietnam Pro UI, tabular-nums)
 * - Single clear primary CTA per context (zero duplicate header CTA), Radar Lore hint shortcut
 * - Clear 4-strata geological legend under the color ribbon & untruncated chapter descriptions
 * - Tightened vertical rhythm fitting 3 chapter cards + Đảo Test sandbox cleanly on 1280×720
 */

import { useState, type MouseEvent } from 'react';
import {
  ArrowRight,
  Award,
  Backpack,
  CheckCircle2,
  Compass,
  FlaskConical,
  Hammer,
  Lock,
  Pickaxe,
  Radar,
  RefreshCw,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { ARTIFACTS_BY_CHAPTER } from '../data/artifacts';
import { CHAPTERS } from '../data/chapters';
import { getBackpackTier, getPickaxeTier } from '../data/equipment';
import { STRATA } from '../data/strata';
import { useGameStore } from '../store/useGameStore';
import type { ChapterId, DiggableStratumId } from '../types/game';

interface IslandSelectViewProps {
  onBack?: () => void;
}

const CHAPTER_ARTWORK: Record<ChapterId, string> = {
  dong_son: '/images/landing/chapter-dong-son.jpg',
  cham_pa: '/images/landing/chapter-cham-pa.jpg',
  imperial_citadel: '/images/landing/chapter-imperial.jpg',
};

const STRATA_LEGEND: ReadonlyArray<{
  id: DiggableStratumId;
  shortLabel: string;
  levelLabel: string;
}> = [
  { id: 'alluvial_sand', shortLabel: 'Đất bồi', levelLabel: 'Lv.1' },
  { id: 'rammed_earth', shortLabel: 'Đất nện', levelLabel: 'Lv.2' },
  { id: 'ancient_limestone', shortLabel: 'Đá vôi', levelLabel: 'Lv.3' },
  { id: 'sealed_monolith', shortLabel: 'Phong ấn', levelLabel: 'Lv.4' },
];

function handleCardSpotlight(e: MouseEvent<HTMLDivElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * 100;
  const y = ((e.clientY - rect.top) / rect.height) * 100;
  e.currentTarget.style.setProperty('--mx', `${x.toFixed(1)}%`);
  e.currentTarget.style.setProperty('--my', `${y.toFixed(1)}%`);
}

export function IslandSelectView({ onBack: _onBack }: IslandSelectViewProps) {
  const kp = useGameStore((s) => s.kp);
  const unlockedChapters = useGameStore((s) => s.unlockedChapters);
  const currentChapter = useGameStore((s) => s.currentChapter);
  const currentSiteSeed = useGameStore((s) => s.currentSiteSeed);
  const hintedChestId = useGameStore((s) => s.hintedChestId);
  const museum = useGameStore((s) => s.museum);
  const equipment = useGameStore((s) => s.equipment);
  const consumables = useGameStore((s) => s.consumables);
  const chestBagCount = useGameStore((s) => s.chestBag.length);
  const unlockChapter = useGameStore((s) => s.unlockChapter);
  const selectChapter = useGameStore((s) => s.selectChapter);
  const generateNewSiteSeed = useGameStore((s) => s.generateNewSiteSeed);
  const setAppScreen = useGameStore((s) => s.setAppScreen);
  const setHubSection = useGameStore((s) => s.setHubSection);
  const enterTestIsland = useGameStore((s) => s.enterTestIsland);
  const openModal = useGameStore((s) => s.openModal);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const pickaxeTier = getPickaxeTier(equipment.pickaxeLevel);
  const pickaxePct = Math.round((equipment.pickaxeDurability / pickaxeTier.maxDurability) * 100);
  const maxBagSlots = getBackpackTier(equipment.backpackLevel).chestSlots;
  const totalBombs = consumables.bomb_standard + consumables.bomb_seismic;
  const bagFull = chestBagCount >= maxBagSlots;
  const pickaxeLow = pickaxePct <= 25;

  const handleUnlock = (chapterId: ChapterId, nameVi: string) => {
    const ok = unlockChapter(chapterId);
    if (ok) {
      setStatusMessage(`Đã mở khóa ${nameVi}. Bạn có thể vào khai quật ngay.`);
    }
  };

  const handleEnterIsland = (chapterId: ChapterId) => {
    if (!unlockedChapters.includes(chapterId)) return;
    if (currentChapter !== chapterId) {
      selectChapter(chapterId);
    }
    setAppScreen('island');
  };

  const handleNewSeed = () => {
    const newSeed = generateNewSiteSeed();
    setStatusMessage(`Đã tạo địa đạo mới (#${newSeed}) cho chương đang chọn.`);
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-3.5 px-5 py-4 sm:px-8">
      {/* Editorial Header (Zero duplicate primary CTA) */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heritage text-3xl leading-tight font-bold tracking-tight text-[#FEF6E4] sm:text-4xl">
            Chọn Đảo Khai Quật
          </h1>
          <p className="mt-0.5 text-sm text-[#A89A89]">
            Mở khóa di chỉ bằng Điểm Tri Thức (
            <span className="font-semibold text-[#5EEAD4] tabular-nums">
              {kp.toLocaleString('vi-VN')} KP
            </span>
            , không trừ điểm tích lũy).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openModal('lore_desk')}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors duration-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#2DD4BF] sm:text-sm ${
              hintedChestId
                ? 'border-[#2DD4BF]/50 bg-[#112421] text-[#99F6E4] hover:border-[#2DD4BF]/80'
                : 'border-[#2DD4BF]/35 bg-[#0C1917]/90 text-[#5EEAD4] hover:border-[#2DD4BF]/70 hover:text-[#99F6E4]'
            }`}
          >
            <Radar className="h-4 w-4 shrink-0" />
            <span>Lấy gợi ý Radar Rương Hiếm</span>
            {hintedChestId && (
              <span
                className="h-2 w-2 rounded-full bg-[#2DD4BF]"
                title="Đã kích hoạt gợi ý Radar cho địa đạo hiện tại"
              />
            )}
          </button>

          <button
            type="button"
            onClick={handleNewSeed}
            className="inline-flex items-center gap-2 rounded-lg border border-[#D4A359]/25 bg-[#120E0A]/90 px-3.5 py-2 text-xs font-medium text-[#DFD3C3] transition-colors duration-200 hover:border-[#D4A359]/55 hover:text-[#FDE68A] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4A359] sm:text-sm"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#D4A359]" />
            <span className="tabular-nums">Đổi địa đạo (#{currentSiteSeed})</span>
          </button>
        </div>
      </div>

      {/* Quiet Hairline Readiness Strip (Zero nested box cage) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#D4A359]/16 py-2.5 text-sm">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[#C8B9A6] tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <Pickaxe className="h-3.5 w-3.5 text-[#D4A359]" />
            <span>
              {pickaxeTier.nameVi} Lv.{equipment.pickaxeLevel}{' '}
              <strong className={pickaxeLow ? 'text-rose-400' : 'text-[#5EEAD4]'}>
                ({pickaxePct}%)
              </strong>
            </span>
          </span>
          <span aria-hidden="true" className="hidden h-3.5 w-px bg-[#D4A359]/20 sm:block" />
          <span className="inline-flex items-center gap-1.5">
            <Backpack className="h-3.5 w-3.5 text-[#D4A359]" />
            <span className={bagFull ? 'font-semibold text-[#F59E0B]' : ''}>
              Ba lô rương {chestBagCount}/{maxBagSlots}
            </span>
          </span>
          <span aria-hidden="true" className="hidden h-3.5 w-px bg-[#D4A359]/20 sm:block" />
          <span className="text-[#A89A89]">
            {totalBombs} bom · {consumables.illuminator} đèn cắm · {consumables.ladder} thang dây
          </span>
        </div>

        <button
          type="button"
          onClick={() => setHubSection('warehouse')}
          className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors duration-200 focus:outline-none sm:text-sm ${
            pickaxeLow || bagFull
              ? 'text-[#F59E0B] hover:text-[#FDE68A]'
              : 'text-[#E5B567] hover:text-[#FDE68A]'
          }`}
        >
          <Hammer className="h-3.5 w-3.5" />
          <span>
            {bagFull ? 'Mở rương tại kho' : pickaxeLow ? 'Sửa cuốc tại kho' : 'Chuẩn bị tại kho'}
          </span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2.5 border-l-2 border-[#2DD4BF] bg-[#0F1F1C]/80 px-4 py-2 text-sm text-[#CCFBF1]">
          <Sparkles className="h-4 w-4 shrink-0 text-[#2DD4BF]" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* 3 Editorial Archaeological Chapter Cards with Real Heritage Artwork */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {CHAPTERS.map((chapter, idx) => {
          const isUnlocked = unlockedChapters.includes(chapter.id);
          const isActive = currentChapter === chapter.id;
          const canUnlock = !isUnlocked && kp >= chapter.unlockKp;
          const artifacts = ARTIFACTS_BY_CHAPTER[chapter.id];
          const discoveredCount = artifacts.filter((a) => Boolean(museum[a.id])).length;
          const gradeSCount = artifacts.filter((a) => museum[a.id]?.bestGrade === 'S').length;
          const totalChests =
            chapter.depthConfig.chestCounts.common_chest +
            chapter.depthConfig.chestCounts.rare_chest +
            chapter.depthConfig.chestCounts.royal_chest;

          return (
            <div
              key={chapter.id}
              onMouseMove={handleCardSpotlight}
              className={`heritage-stone-card flex flex-col justify-between overflow-hidden rounded-2xl ${
                isActive
                  ? 'ring-1 ring-[#D4A359]/75 shadow-[0_12px_36px_rgba(212,163,89,0.14)]'
                  : isUnlocked
                    ? 'hover:-translate-y-0.5'
                    : 'opacity-90'
              }`}
            >
              {/* Block 1: Full-Bleed Heritage Artwork Header with Directional Obsidian Scrim */}
              <div>
                <div className="relative h-[126px] w-full overflow-hidden border-b border-[#D4A359]/15">
                  <img
                    src={CHAPTER_ARTWORK[chapter.id]}
                    alt={chapter.shortNameVi}
                    className={`h-full w-full object-cover object-center transition-transform duration-500 ease-out ${
                      isUnlocked ? 'opacity-85 hover:scale-[1.03]' : 'opacity-40 grayscale'
                    }`}
                  />
                  {/* Directional obsidian scrim matching MainHubScreen.tsx */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(10,8,6,0.52) 0%, rgba(10,8,6,0.22) 38%, rgba(15,12,9,0.88) 82%, #0F0C09 100%), linear-gradient(90deg, rgba(10,8,6,0.45) 0%, transparent 55%)',
                    }}
                  />

                  {/* Top status row */}
                  <div className="absolute inset-x-4 top-3 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#FDE68A] drop-shadow-sm">
                      Chương {idx + 1}
                    </span>
                    {isActive ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#D4A359]/55 bg-[#0A0806]/80 px-2.5 py-0.5 font-semibold text-[#FDE68A] backdrop-blur-sm">
                        <Compass className="h-3 w-3 text-[#D4A359]" /> Đang chọn
                      </span>
                    ) : isUnlocked ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#2DD4BF]/40 bg-[#0A0806]/75 px-2.5 py-0.5 font-semibold text-[#5EEAD4] backdrop-blur-sm">
                        <CheckCircle2 className="h-3 w-3" /> Đã mở
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-stone-700/80 bg-[#0A0806]/80 px-2.5 py-0.5 font-medium text-[#C8B9A6] tabular-nums backdrop-blur-sm">
                        <Lock className="h-3 w-3 text-[#A89A89]" /> {chapter.unlockKp} KP
                      </span>
                    )}
                  </div>

                  {/* Anchored monumental title & era */}
                  <div className="absolute inset-x-4 bottom-2.5">
                    <h2 className="font-heritage text-2xl leading-tight font-bold tracking-tight text-[#FEF6E4]">
                      {chapter.shortNameVi}
                    </h2>
                    <p className="text-xs text-[#C8B9A6]">{chapter.eraSummaryVi}</p>
                  </div>
                </div>

                {/* Full untruncated chapter description */}
                <p className="px-4 pt-3 text-[13px] leading-relaxed text-[#CFC3B4]">
                  {chapter.descriptionVi}
                </p>
              </div>

              {/* Block 2 & 3: Strata Legend, Progress & Single Primary CTA */}
              <div className="mt-3 flex flex-col gap-3 px-4 pb-4">
                <div className="space-y-2.5 border-t border-[#D4A359]/16 pt-3">
                  <div className="flex items-center justify-between text-xs text-[#A89A89] tabular-nums">
                    <span>
                      Hệ số thưởng{' '}
                      <strong className="text-[#F5B951]">
                        ×{chapter.dropRfMultiplier.toFixed(2).replace(/\.00$/, '.0')} RF
                      </strong>
                    </span>
                    <span>{totalChests} rương ẩn</span>
                  </div>

                  {/* 4-Strata Color Ribbon + Compact 4-Strata Legend */}
                  <div>
                    <div
                      className="grid grid-cols-4 gap-1"
                      aria-label="4 tầng địa chất từ mềm đến cứng"
                    >
                      {STRATA_LEGEND.map((item) => (
                        <div
                          key={item.id}
                          className="h-1.5 rounded-sm"
                          style={{ backgroundColor: chapter.palette[item.id] }}
                          title={`${STRATA[item.id].nameVi} (Đề xuất Cuốc ${item.levelLabel})`}
                        />
                      ))}
                    </div>
                    <div className="mt-1.5 grid grid-cols-4 gap-1 text-[11px] leading-tight">
                      {STRATA_LEGEND.map((item) => (
                        <div
                          key={item.id}
                          className="min-w-0"
                          title={`${STRATA[item.id].nameVi} — Cuốc ${item.levelLabel}`}
                        >
                          <div className="truncate font-medium text-[#C8B9A6]">
                            {item.shortLabel}
                          </div>
                          <div className="text-[10px] text-[#8E8070] tabular-nums">
                            {item.levelLabel}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Collection Progress */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-[#C8B9A6]">
                        Bộ sưu tập:{' '}
                        <strong className="text-[#FEF6E4]">
                          {discoveredCount}/{artifacts.length}
                        </strong>{' '}
                        cổ vật
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#5EEAD4]">
                        <Award className="h-3.5 w-3.5 text-[#D4A359]" /> {gradeSCount} Hạng S
                      </span>
                    </div>
                    <div className="h-[3px] w-full overflow-hidden rounded-full bg-stone-800/90">
                      <div
                        className="h-full rounded-full bg-[#D4A359] transition-[width] duration-300"
                        style={{ width: `${(discoveredCount / artifacts.length) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Single Clear Action per Chapter */}
                {isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => handleEnterIsland(chapter.id)}
                    className={`bronze-sheen inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold duration-200 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE68A] active:scale-[0.98] ${
                      isActive
                        ? 'border border-[#FDE68A]/65 bg-gradient-to-r from-[#C28E36] via-[#E8AD3E] to-[#C98720] text-[#0A0806] shadow-[0_8px_24px_rgba(212,163,89,0.28)] transition-[transform,filter] hover:brightness-110'
                        : 'border border-[#D4A359]/35 bg-[#19130D] text-[#FDE68A] transition-[transform,color,background-color,border-color] hover:border-[#D4A359]/65 hover:bg-[#231A12]'
                    }`}
                  >
                    <Pickaxe className="h-4 w-4" />
                    {isActive ? 'Tiếp tục khai quật' : 'Chọn đảo này'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canUnlock}
                    onClick={() => handleUnlock(chapter.id, chapter.nameVi)}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold tabular-nums transition-colors duration-200 ${
                      canUnlock
                        ? 'border border-[#5EEAD4]/60 bg-[#2DD4BF] text-[#0A0806] hover:bg-[#5EEAD4]'
                        : 'cursor-not-allowed border border-stone-800 bg-[#120E0B] text-[#7D7164]'
                    }`}
                  >
                    {canUnlock ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                    {canUnlock ? 'Mở khóa di chỉ' : `Cần thêm ${chapter.unlockKp - kp} KP`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact Editorial Sandbox Test Island Banner */}
      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#2DD4BF]/25 bg-gradient-to-r from-[#0B1917]/92 via-[#0E1412]/90 to-[#0F0C09]/92 px-5 py-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#2DD4BF]/35 bg-[#112623] text-[#2DD4BF]">
            <FlaskConical className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-heritage text-xl leading-tight font-bold text-[#ECFDF5]">
              Đảo Test — 4 hang địa chất, Radar 360° &amp; thử Bom
            </h3>
            <p className="text-xs text-[#8BB3AC]">
              Phòng thử nghiệm Sandbox tách biệt · Thử mọi cấp Cuốc và thuốc nổ, không ảnh hưởng dữ liệu thật.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => enterTestIsland()}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#99F6E4]/50 bg-[#2DD4BF] px-5 py-2 text-sm font-bold text-[#0A0806] transition-colors duration-200 hover:bg-[#5EEAD4] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#99F6E4] active:scale-[0.98]"
        >
          <FlaskConical className="h-4 w-4" />
          Vào Đảo Test
        </button>
      </div>
    </div>
  );
}

export default IslandSelectView;
