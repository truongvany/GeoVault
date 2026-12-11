import { useEffect, useRef, useState } from 'react';
import { Award, BookOpen, Coins, PackageOpen, Sparkles, X } from 'lucide-react';
import { getChapter } from '../data/chapters';
import {
  CHEST_TIER_DROP_TABLES,
  QUALITY_GRADE_RULES,
  RARITY_REWARDS,
} from '../data/dropTables';
import type { UnboxResult } from '../engine/chestEngine';
import { ArtifactPreviewCanvas } from '../scene/ArtifactModels';
import { useGameStore } from '../store/useGameStore';

export function ChestUnboxModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const chestBag = useGameStore((s) => s.chestBag);
  const rf = useGameStore((s) => s.rf);
  const kp = useGameStore((s) => s.kp);
  const openNextChest = useGameStore((s) => s.openNextChest);
  const closeModal = useGameStore((s) => s.closeModal);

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

  useEffect(() => {
    if (activeModal !== 'chest_unbox') {
      setIsOpening(false);
      setBatchSummary(null);
      if (openTimerRef.current !== null) {
        clearTimeout(openTimerRef.current);
        openTimerRef.current = null;
      }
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

  if (activeModal !== 'chest_unbox') return null;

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
    }, 650);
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
    }, 650);
  };

  const rarityInfo = lastResult ? RARITY_REWARDS[lastResult.rolledRarity] : null;
  const gradeInfo = lastResult ? QUALITY_GRADE_RULES[lastResult.grade] : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-500/35 bg-stone-900 text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 bg-stone-950/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <PackageOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-amber-100">
                Bàn Giám Định &amp; Mở Rương Cổ Vật
              </h2>
              <p className="text-xs text-stone-400">
                Giám định độ nguyên vẹn, mở khóa Thẻ Bách Khoa Sử Học &amp; trưng bày Bảo Tàng 3D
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

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto md:grid-cols-12">
          {/* Left Queue */}
          <div className="border-b border-stone-800 bg-stone-950/40 p-4 md:col-span-4 md:border-r md:border-b-0">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-semibold tracking-wider text-stone-400 uppercase">
                Rương trong Ba lô ({chestBag.length})
              </h3>
              {chestBag.length > 1 && (
                <button
                  type="button"
                  disabled={isOpening}
                  onClick={handleOpenAll}
                  className="rounded-md bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/30 disabled:opacity-40"
                >
                  Mở tất cả
                </button>
              )}
            </div>

            {chestBag.length === 0 ? (
              <div className="rounded-xl border border-dashed border-stone-700 bg-stone-900/50 p-5 text-center text-xs text-stone-400">
                Ba lô chưa có Rương Cổ Vật nào. Hãy xuống địa đạo tìm Rương bọc Đất sét và gọt sạch
                bằng <span className="font-semibold text-amber-300">Bay &amp; Chổi [2]</span>!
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
                            : 'border-stone-800 bg-stone-900/70 hover:border-stone-600'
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
          <div className="flex flex-col justify-between p-6 md:col-span-8">
            {/* Selected Chest Action Card */}
            {selectedChest && (
              <div className="mb-5 rounded-xl border border-stone-800 bg-stone-950/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-stone-400 uppercase">Đang chọn mở</p>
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

            {/* Reveal / Encyclopedia Stage */}
            {isOpening ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-amber-400/40 bg-gradient-to-b from-amber-500/15 to-stone-950 p-10 text-center">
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
                className="flex flex-1 flex-col justify-between rounded-2xl border p-5 shadow-inner"
                style={{
                  borderColor: `${rarityInfo.color}66`,
                  background: `radial-gradient(circle at top, ${rarityInfo.color}1F, rgba(12,10,9,0.92) 70%)`,
                }}
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-14 w-14 items-center justify-center rounded-2xl border shadow-lg"
                        style={{
                          borderColor: rarityInfo.color,
                          backgroundColor: `${rarityInfo.color}22`,
                          color: rarityInfo.color,
                        }}
                      >
                        <Award className="h-7 w-7" />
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
                  </div>

                  {/* 3D Interactive Artifact Reveal + Historical Encyclopedia Card */}
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <ArtifactPreviewCanvas
                        meshKind={lastResult.artifact.meshKind}
                        grade={lastResult.grade}
                        className="h-48 w-full overflow-hidden rounded-xl border border-stone-800 bg-stone-950/90"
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

                {/* Outcome Pill */}
                <div className="mt-4 space-y-2">
                  {lastResult.outcome === 'new' && (
                    <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-200">
                      <span>Cổ vật mới đã đưa vào Bảo Tàng 3D!</span>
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
              <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-stone-800 bg-stone-950/40 p-10 text-center">
                <PackageOpen className="h-12 w-12 text-stone-600" />
                <p className="mt-3 text-sm font-semibold text-stone-300">
                  Chọn một Rương ở danh sách bên trái để giám định
                </p>
                <p className="mt-1 max-w-md text-xs text-stone-500">
                  Rương có Độ nguyên vẹn từ 90% trở lên đạt Hạng S — tăng +15% tỷ lệ ra cổ vật bậc
                  cao và nhận trọn 100% Điểm Tri Thức (KP).
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ChestUnboxModal;
