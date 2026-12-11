/**
 * T4.3 — ChapterMapModal.tsx
 * 3 Historical Excavation Chapters (Đông Sơn -> Chăm Pa -> Hoàng Thành Cố Đô)
 * + "Mở Khu Khai Quật Mới" procedural seed reset preserving all player progress.
 */

import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Compass, Lock, Map, RefreshCw, Sparkles, Unlock, X } from 'lucide-react';
import { ARTIFACTS_BY_CHAPTER } from '../data/artifacts';
import { CHAPTERS } from '../data/chapters';
import { useGameStore } from '../store/useGameStore';
import type { ChapterId } from '../types/game';

export function ChapterMapModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const kp = useGameStore((s) => s.kp);
  const unlockedChapters = useGameStore((s) => s.unlockedChapters);
  const currentChapter = useGameStore((s) => s.currentChapter);
  const currentSiteSeed = useGameStore((s) => s.currentSiteSeed);
  const museum = useGameStore((s) => s.museum);
  const unlockChapter = useGameStore((s) => s.unlockChapter);
  const selectChapter = useGameStore((s) => s.selectChapter);
  const generateNewSiteSeed = useGameStore((s) => s.generateNewSiteSeed);
  const closeModal = useGameStore((s) => s.closeModal);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (activeModal !== 'chapter_map') return;
    setStatusMessage(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        closeModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, closeModal]);

  if (activeModal !== 'chapter_map') return null;

  const handleUnlock = (chapterId: ChapterId, nameVi: string) => {
    const ok = unlockChapter(chapterId);
    if (ok) {
      setStatusMessage(`Đã mở khóa ${nameVi}! Bấm "Chuyển tới Di Chỉ này" để bắt đầu khai quật.`);
    }
  };

  const handleSelect = (chapterId: ChapterId) => {
    const ok = selectChapter(chapterId);
    if (ok) {
      closeModal();
    }
  };

  const handleNewSeed = () => {
    const newSeed = generateNewSiteSeed();
    setStatusMessage(`Đã mở Khu Khai Quật Mới (#${newSeed}) với địa đạo & Rương Cổ Vật hoàn toàn mới!`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-500/35 bg-stone-900 text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 bg-stone-950/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Map className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-amber-100">Bản Đồ 3 Chương Di Chỉ Lịch Sử</h2>
              <p className="text-xs text-stone-400">
                Điểm Tri Thức hiện tại:{' '}
                <span className="font-bold text-sky-300">{kp} KP</span> · Mở khóa Chương không trừ KP tích lũy
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg border border-stone-700 bg-stone-800 p-1.5 text-stone-300 transition hover:bg-stone-700"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {statusMessage && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-2.5 text-xs font-medium text-emerald-200">
              <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{statusMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {CHAPTERS.map((chapter, idx) => {
              const isUnlocked = unlockedChapters.includes(chapter.id);
              const isActive = currentChapter === chapter.id;
              const canUnlock = !isUnlocked && kp >= chapter.unlockKp;
              const artifacts = ARTIFACTS_BY_CHAPTER[chapter.id];
              const discoveredCount = artifacts.filter((a) => Boolean(museum[a.id])).length;
              const gradeSCount = artifacts.filter((a) => museum[a.id]?.bestGrade === 'S').length;

              return (
                <div
                  key={chapter.id}
                  className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                    isActive
                      ? 'border-amber-400/70 bg-amber-950/20 shadow-lg shadow-amber-500/10'
                      : isUnlocked
                        ? 'border-stone-700 bg-stone-950/60'
                        : 'border-stone-800 bg-stone-950/40 opacity-90'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                        Chương {idx + 1}
                      </span>
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          <Compass className="h-3 w-3" /> Đang khai quật
                        </span>
                      ) : isUnlocked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> Đã mở
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-stone-800 px-2 py-0.5 text-[10px] font-semibold text-stone-400">
                          <Lock className="h-3 w-3" /> {chapter.unlockKp} KP
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1.5 text-sm font-bold text-stone-100">{chapter.nameVi}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-stone-400">{chapter.descriptionVi}</p>

                    {/* 4-Strata Color Palette Strip */}
                    <div className="mt-3">
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-stone-500">
                        Địa tầng đặc trưng
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        <div
                          className="h-2.5 rounded-sm"
                          style={{ backgroundColor: chapter.palette.alluvial_sand }}
                          title="Đất bồi & Cát phủ"
                        />
                        <div
                          className="h-2.5 rounded-sm"
                          style={{ backgroundColor: chapter.palette.rammed_earth }}
                          title="Đất nện & Gạch vỡ"
                        />
                        <div
                          className="h-2.5 rounded-sm"
                          style={{ backgroundColor: chapter.palette.ancient_limestone }}
                          title="Đá vôi & Đá ong cổ"
                        />
                        <div
                          className="h-2.5 rounded-sm"
                          style={{ backgroundColor: chapter.palette.sealed_monolith }}
                          title="Đá Phong Ấn Cổ"
                        />
                      </div>
                    </div>

                    {/* Collection Progress */}
                    <div className="mt-3 space-y-1.5 rounded-xl border border-stone-800 bg-stone-900/70 p-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-stone-400">Bộ sưu tập</span>
                        <span className="font-bold text-stone-200">
                          {discoveredCount} / {artifacts.length} Cổ vật
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
                        <div
                          className="h-full rounded-full bg-amber-400 transition-all"
                          style={{ width: `${(discoveredCount / artifacts.length) * 100}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-amber-300/90">
                        <span className="inline-flex items-center gap-1">
                          <Award className="h-3 w-3" /> Trưng bày Hạng S
                        </span>
                        <span className="font-bold">{gradeSCount} / 8</span>
                      </div>
                    </div>
                  </div>

                  {/* Action Button */}
                  <div className="mt-4">
                    {isActive ? (
                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-center text-xs font-semibold text-amber-200">
                        Seed hiện tại: <span className="font-mono">#{currentSiteSeed}</span>
                      </div>
                    ) : isUnlocked ? (
                      <button
                        type="button"
                        onClick={() => handleSelect(chapter.id)}
                        className="w-full rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-stone-950 transition hover:bg-amber-300"
                      >
                        Chuyển tới Di Chỉ này
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex justify-between text-[11px] text-stone-400">
                          <span>Tiến độ mở khóa</span>
                          <span>
                            {Math.min(kp, chapter.unlockKp)} / {chapter.unlockKp} KP
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
                          <div
                            className="h-full rounded-full bg-sky-400 transition-all"
                            style={{
                              width: `${Math.min(100, (kp / Math.max(1, chapter.unlockKp)) * 100)}%`,
                            }}
                          />
                        </div>
                        <button
                          type="button"
                          disabled={!canUnlock}
                          onClick={() => handleUnlock(chapter.id, chapter.nameVi)}
                          className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                            canUnlock
                              ? 'bg-sky-400 text-stone-950 hover:bg-sky-300'
                              : 'cursor-not-allowed bg-stone-800 text-stone-500'
                          }`}
                        >
                          {canUnlock ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                          {canUnlock ? 'Mở Khóa Chương' : `Cần thêm ${chapter.unlockKp - kp} KP`}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Reset Procedural Seed Panel */}
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-stone-700/80 bg-stone-950/70 p-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-bold text-amber-100">Mở Khu Khai Quật Mới (Tạo Seed Mới)</h3>
              <p className="mt-0.5 text-xs text-stone-400">
                Sinh một mạng lưới địa đạo Smooth Voxel mới với 16–17 Rương Cổ Vật mới trong Chương hiện tại.
                Giữ nguyên 100% RF, KP, trang bị, Ba lô Rương và Bảo Tàng 3D.
              </p>
            </div>
            <button
              type="button"
              onClick={handleNewSeed}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
            >
              <RefreshCw className="h-4 w-4" />
              Mở Khu Khai Quật Mới
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-stone-800 bg-stone-950/60 px-6 py-3">
          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg bg-stone-800 px-4 py-2 text-xs font-bold text-stone-200 transition hover:bg-stone-700"
          >
            Đóng Bản Đồ [ESC]
          </button>
        </div>
      </div>
    </div>
  );
}
