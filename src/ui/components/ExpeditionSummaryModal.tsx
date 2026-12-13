/**
 * T10.2 — ExpeditionSummaryModal.tsx (Editorial Museum Style)
 * Clean Obsidian (#0D0A07) & Antique Bronze (#D4A359) expedition debrief shown upon returning
 * from a normal Island excavation run to Main Hub.
 *
 * Hard Guardrails:
 * - Atomic Zustand selectors only (no unscoped store subscriptions).
 * - Zero box-in-box clutter: crisp gold hairlines, Cormorant Garamond headings, tabular numbers.
 */

import { useEffect } from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  Clock,
  Coins,
  PackageOpen,
  Pickaxe,
  Wrench,
  X,
} from 'lucide-react';
import { getChapter } from '../../data/chapters';
import { useGameStore } from '../../store/useGameStore';

function formatDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ExpeditionSummaryModal() {
  const summary = useGameStore((s) => s.lastExpeditionSummary);
  const chestBagCount = useGameStore((s) => s.chestBag.length);
  const dismissExpeditionSummary = useGameStore((s) => s.dismissExpeditionSummary);
  const setHubSection = useGameStore((s) => s.setHubSection);

  useEffect(() => {
    if (!summary) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        dismissExpeditionSummary();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [summary, dismissExpeditionSummary]);

  if (!summary) return null;

  const chapter = getChapter(summary.chapterId);
  const gradeCounts = summary.chestsExtracted.reduce(
    (acc, rec) => {
      acc[rec.grade] += 1;
      return acc;
    },
    { S: 0, A: 0, B: 0 },
  );

  const totalExtracted = summary.chestsExtracted.length;
  const lowPickaxe = summary.pickaxeDurabilityEndPct < 35;

  const handleGoWarehouse = () => {
    dismissExpeditionSummary();
    setHubSection('warehouse');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="expedition-summary-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          dismissExpeditionSummary();
        }
      }}
    >
      <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-[#D4A359]/30 bg-[#0D0A07] text-[#FEF6E4] shadow-[0_32px_90px_rgba(0,0,0,0.85)]">
        {/* Top Bronze Hairline Accent */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#D4A359] to-transparent"
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-5 sm:px-8 sm:pt-7">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#D4A359]">
              Báo cáo chuyến khai quật
            </p>
            <h2
              id="expedition-summary-heading"
              className="font-heritage mt-1.5 text-3xl leading-tight font-bold tracking-tight text-[#FEF6E4] sm:text-4xl"
            >
              {chapter.shortNameVi}
            </h2>
            <p className="mt-1 text-sm text-[#A89A89]">
              {chapter.eraSummaryVi} · Địa đạo{' '}
              <span className="font-semibold text-[#E5C992] tabular-nums">
                #{summary.siteSeed}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={dismissExpeditionSummary}
            aria-label="Đóng bảng tổng kết"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#9C8E7D] transition-colors duration-200 hover:bg-stone-900 hover:text-[#FEF6E4] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4A359]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Key Telemetry Strip (Crisp Hairline-Divided Grid, Zero Box-in-Box) */}
        <div className="grid grid-cols-2 divide-x divide-y divide-[#D4A359]/16 border-t border-b border-[#D4A359]/18 sm:grid-cols-4 sm:divide-y-0">
          <div className="px-5 py-4 sm:px-6">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#A89A89]">
              <ArrowDownToLine className="h-3.5 w-3.5 text-[#D4A359]" />
              <span>Độ sâu tối đa</span>
            </div>
            <div className="mt-1.5 text-2xl font-bold text-[#FEF6E4] tabular-nums">
              {summary.maxDepthM > 0 ? `-${summary.maxDepthM}m` : '0m'}
            </div>
          </div>

          <div className="px-5 py-4 sm:px-6">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#A89A89]">
              <Clock className="h-3.5 w-3.5 text-[#D4A359]" />
              <span>Thời gian</span>
            </div>
            <div className="mt-1.5 text-2xl font-bold text-[#FEF6E4] tabular-nums">
              {formatDuration(summary.durationSec)}
            </div>
          </div>

          <div className="px-5 py-4 sm:px-6">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#A89A89]">
              <Pickaxe className="h-3.5 w-3.5 text-[#D4A359]" />
              <span>Hốc đã đào</span>
            </div>
            <div className="mt-1.5 text-2xl font-bold text-[#FEF6E4] tabular-nums">
              {summary.voxelsCarved.toLocaleString('vi-VN')}
            </div>
          </div>

          <div className="px-5 py-4 sm:px-6">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#A89A89]">
              <Coins className="h-3.5 w-3.5 text-[#F5B951]" />
              <span>Ngân sách thu về</span>
            </div>
            <div className="mt-1.5 text-2xl font-bold text-[#F5B951] tabular-nums">
              +{summary.rfEarned.toLocaleString('vi-VN')}{' '}
              <span className="text-xs font-semibold text-[#C8A464]">RF</span>
            </div>
          </div>
        </div>

        {/* Extracted Chests S / A / B Breakdown */}
        <div className="px-6 py-5 sm:px-8">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#EFE6D8]">
              <PackageOpen className="h-4 w-4 text-[#D4A359]" />
              <span>Rương cổ vật mang về</span>
              <span className="text-[#FDE68A] tabular-nums">({totalExtracted})</span>
            </div>

            {totalExtracted > 0 ? (
              <div className="flex items-center gap-4 text-sm font-semibold tabular-nums">
                <span className="text-[#FDE68A]">
                  Hạng S <span className="ml-1 text-base font-bold">{gradeCounts.S}</span>
                </span>
                <span aria-hidden="true" className="text-[#D4A359]/30">·</span>
                <span className="text-[#5EEAD4]">
                  Hạng A <span className="ml-1 text-base font-bold">{gradeCounts.A}</span>
                </span>
                <span aria-hidden="true" className="text-[#D4A359]/30">·</span>
                <span className="text-[#C8B9A6]">
                  Hạng B <span className="ml-1 text-base font-bold">{gradeCounts.B}</span>
                </span>
              </div>
            ) : (
              <span className="text-sm text-[#8C7E6E]">
                Chưa thu thêm rương mới trong chuyến này
              </span>
            )}
          </div>

          {chestBagCount > 0 && chestBagCount !== totalExtracted && (
            <p className="mt-2 text-xs text-[#A89A89]">
              Ba lô hiện có tổng cộng{' '}
              <span className="font-semibold text-[#FDE68A] tabular-nums">
                {chestBagCount} rương
              </span>{' '}
              đang chờ giám định tại Kho vật phẩm.
            </p>
          )}
        </div>

        {/* Calm Amber Notice When Pickaxe Durability < 35% */}
        {lowPickaxe && (
          <div className="border-t border-[#D4A359]/18 bg-[#1A130A]/80 px-6 py-3.5 sm:px-8">
            <div className="flex items-center gap-2.5 text-sm text-[#F5C97B]">
              <Wrench className="h-4 w-4 shrink-0 text-[#F59E0B]" />
              <span>
                Độ bền Cuốc còn{' '}
                <strong className="font-bold text-[#FDE68A] tabular-nums">
                  {summary.pickaxeDurabilityEndPct}%
                </strong>
                . Nên ghé Xưởng Rèn tại Kho để sửa Cuốc trước chuyến xuống hầm tiếp theo.
              </span>
            </div>
          </div>
        )}

        {/* Smart Actions Footer */}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#D4A359]/18 px-6 py-5 sm:px-8">
          {chestBagCount > 0 ? (
            <>
              <button
                type="button"
                onClick={dismissExpeditionSummary}
                className="inline-flex items-center justify-center rounded-xl border border-[#D4A359]/28 px-5 py-2.5 text-sm font-semibold text-[#D6C7B2] transition-colors duration-200 hover:border-[#D4A359]/55 hover:bg-stone-900/70 hover:text-[#FEF6E4] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4A359]"
              >
                Ở lại Sảnh Chính
              </button>
              <button
                type="button"
                onClick={handleGoWarehouse}
                className="bronze-sheen inline-flex items-center gap-2 rounded-xl border border-[#FDE68A]/65 bg-gradient-to-r from-[#C28E36] via-[#E8AD3E] to-[#C98720] px-6 py-2.5 text-sm font-bold text-[#0A0806] shadow-[0_8px_24px_rgba(212,163,89,0.28)] transition-transform duration-200 ease-out hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE68A] active:scale-[0.98]"
              >
                <PackageOpen className="h-4 w-4" />
                <span>Mở Rương tại Kho</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              {lowPickaxe && (
                <button
                  type="button"
                  onClick={handleGoWarehouse}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D4A359]/35 px-5 py-2.5 text-sm font-semibold text-[#FDE68A] transition-colors duration-200 hover:border-[#D4A359]/70 hover:bg-[#1A130A] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4A359]"
                >
                  <Wrench className="h-4 w-4 text-[#F59E0B]" />
                  <span>Sửa Cuốc tại Kho</span>
                </button>
              )}
              <button
                type="button"
                onClick={dismissExpeditionSummary}
                className="bronze-sheen inline-flex items-center gap-2 rounded-xl border border-[#FDE68A]/65 bg-gradient-to-r from-[#C28E36] via-[#E8AD3E] to-[#C98720] px-6 py-2.5 text-sm font-bold text-[#0A0806] shadow-[0_8px_24px_rgba(212,163,89,0.28)] transition-transform duration-200 ease-out hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE68A] active:scale-[0.98]"
              >
                <span>Về Sảnh Chính</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
