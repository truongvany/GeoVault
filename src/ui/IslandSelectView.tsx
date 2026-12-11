/**
 * T6.2 — IslandSelectView.tsx
 * Hub sub-view: Choose 1 of 3 Chapters, unlock with KP, generate New Seed,
 * and launch into the 3D Excavation Island (`appScreen = 'island'`).
 */

import { useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Compass,
  FlaskConical,
  Lock,
  Pickaxe,
  RefreshCw,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { ARTIFACTS_BY_CHAPTER } from '../data/artifacts';
import { CHAPTERS } from '../data/chapters';
import { useGameStore } from '../store/useGameStore';
import type { ChapterId } from '../types/game';

interface IslandSelectViewProps {
  onBack: () => void;
}

export function IslandSelectView({ onBack }: IslandSelectViewProps) {
  const kp = useGameStore((s) => s.kp);
  const unlockedChapters = useGameStore((s) => s.unlockedChapters);
  const currentChapter = useGameStore((s) => s.currentChapter);
  const currentSiteSeed = useGameStore((s) => s.currentSiteSeed);
  const museum = useGameStore((s) => s.museum);
  const unlockChapter = useGameStore((s) => s.unlockChapter);
  const selectChapter = useGameStore((s) => s.selectChapter);
  const generateNewSiteSeed = useGameStore((s) => s.generateNewSiteSeed);
  const setAppScreen = useGameStore((s) => s.setAppScreen);
  const enterTestIsland = useGameStore((s) => s.enterTestIsland);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleUnlock = (chapterId: ChapterId, nameVi: string) => {
    const ok = unlockChapter(chapterId);
    if (ok) {
      setStatusMessage(`Đã mở khóa ${nameVi}! Bạn có thể vào khai quật ngay.`);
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
    setStatusMessage(
      `Đã tạo địa đạo mới (#${newSeed}) với mạng lưới hang & Rương Cổ Vật hoàn toàn mới!`,
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6">
      {/* Header Row */}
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
            <h2 className="text-xl font-extrabold text-amber-100">Chọn Đảo Khai Quật</h2>
            <p className="text-xs text-stone-400">
              Mở khóa Chương bằng Điểm Tri Thức ({kp.toLocaleString()} KP — không trừ KP tích lũy)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleEnterIsland(currentChapter)}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-stone-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-300"
        >
          <Pickaxe className="h-4 w-4" />
          Vào Đảo Hiện Tại Ngay
        </button>
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-2.5 text-xs font-medium text-emerald-200">
          <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Testing Sandbox Island Card */}
      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-cyan-400/45 bg-gradient-to-r from-cyan-950/45 via-stone-900/90 to-amber-950/35 p-5 shadow-lg shadow-cyan-500/10 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/50 bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-cyan-300 uppercase">
              <FlaskConical className="h-3 w-3" />
              SANDBOX · Không ảnh hưởng lưu thật
            </span>
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
              Mở sẵn · 0 KP
            </span>
          </div>
          <h3 className="text-base font-extrabold text-cyan-100">
            Đảo Test — Phòng Thử Nghiệm (4 Hang · 4 Đất · Radar · Bom)
          </h3>
          <p className="max-w-2xl text-xs leading-relaxed text-stone-300">
            Trải nghiệm ngay cả 4 loại địa tầng cạnh nhau (Đất Bồi, Đất Nện, Đá Vôi Cổ, Đá Phong Ấn),
            4 kho báu thử Radar 360°, hầm tối thử Đèn Pin, hố 4m thử Thang dây và tường đá thử Bom
            Thường / Bom Địa Chấn với đầy đủ trang bị Lv.1–5.
          </p>
        </div>

        <button
          type="button"
          onClick={() => enterTestIsland()}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-xs font-extrabold text-stone-950 shadow-lg shadow-cyan-500/25 transition hover:bg-cyan-300 active:scale-[0.99]"
        >
          <FlaskConical className="h-4 w-4" />
          Vào Đảo Test
        </button>
      </div>

      {/* 3 Chapters Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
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
              className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                isActive
                  ? 'border-amber-400/70 bg-amber-950/20 shadow-xl shadow-amber-500/10'
                  : isUnlocked
                    ? 'border-stone-700 bg-stone-900/80 hover:border-stone-500'
                    : 'border-stone-800 bg-stone-950/60 opacity-90'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold tracking-wider text-amber-400 uppercase">
                    Chương {idx + 1}
                  </span>
                  {isActive ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                      <Compass className="h-3 w-3" /> Đang chọn
                    </span>
                  ) : isUnlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" /> Đã mở
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-stone-800 px-2.5 py-0.5 text-[10px] font-semibold text-stone-400">
                      <Lock className="h-3 w-3" /> {chapter.unlockKp} KP
                    </span>
                  )}
                </div>

                <h3 className="mt-2 text-base font-extrabold text-stone-50">{chapter.nameVi}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-400">
                  {chapter.descriptionVi}
                </p>

                {/* 4-Strata Color Strip */}
                <div className="mt-4">
                  <div className="mb-1.5 text-[10px] font-semibold tracking-wide text-stone-500 uppercase">
                    4 Tầng địa chất đặc trưng
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    <div
                      className="h-3 rounded"
                      style={{ backgroundColor: chapter.palette.alluvial_sand }}
                      title="Đất bồi & Cát phủ"
                    />
                    <div
                      className="h-3 rounded"
                      style={{ backgroundColor: chapter.palette.rammed_earth }}
                      title="Đất nện & Gạch vỡ"
                    />
                    <div
                      className="h-3 rounded"
                      style={{ backgroundColor: chapter.palette.ancient_limestone }}
                      title="Đá vôi & Đá ong cổ"
                    />
                    <div
                      className="h-3 rounded"
                      style={{ backgroundColor: chapter.palette.sealed_monolith }}
                      title="Đá Phong Ấn Cổ"
                    />
                  </div>
                </div>

                {/* Collection Progress */}
                <div className="mt-4 space-y-2 rounded-xl border border-stone-800 bg-stone-950/70 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-stone-400">Bộ sưu tập</span>
                    <span className="font-bold text-stone-100">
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
                      <Award className="h-3.5 w-3.5" /> Trưng bày Hạng S
                    </span>
                    <span className="font-bold">{gradeSCount} / 8</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-5 space-y-2">
                {isUnlocked ? (
                  <>
                    {isActive && (
                      <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-1.5 text-center text-[11px] font-medium text-amber-200">
                        Seed địa đạo hiện tại: <span className="font-mono font-bold">#{currentSiteSeed}</span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => handleEnterIsland(chapter.id)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-stone-950 shadow transition hover:bg-amber-300 active:scale-[0.99]"
                    >
                      <Pickaxe className="h-4 w-4" />
                      Vào Đảo Khai Quật
                    </button>
                  </>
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
                      className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                        canUnlock
                          ? 'bg-sky-400 text-stone-950 hover:bg-sky-300'
                          : 'cursor-not-allowed bg-stone-800 text-stone-500'
                      }`}
                    >
                      {canUnlock ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                      {canUnlock ? 'Mở Khóa Chương' : `Cần thêm ${chapter.unlockKp - kp} KP`}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Procedural New Seed Card */}
      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-stone-800 bg-stone-900/80 p-5 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-sm font-bold text-amber-100">
            Tạo địa đạo mới (Mở Khu Khai Quật Mới)
          </h3>
          <p className="mt-1 text-xs text-stone-400">
            Sinh một hệ thống hang Smooth Voxel hoàn toàn mới với 16–17 Rương Cổ Vật mới cho Chương
            đang chọn. Giữ nguyên 100% RF, KP, trang bị, Ba lô Rương và Bảo Tàng của bạn.
          </p>
        </div>
        <button
          type="button"
          onClick={handleNewSeed}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
        >
          <RefreshCw className="h-4 w-4" />
          Tạo địa đạo mới
        </button>
      </div>
    </div>
  );
}

export default IslandSelectView;
