/**
 * T6.2 — MuseumGalleryView.tsx
 * 2-Mode Museum Hub:
 * 1. Filterable 24-artifact grid across 3 Chapters (click opens 360° ArtifactInspectHud)
 * 2. Button "Tham quan Bảo Tàng 3D" -> switches `appScreen` to `'museum_3d'`
 */

import { useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Footprints,
  HelpCircle,
  Sparkles,
} from 'lucide-react';
import { ARTIFACTS, ARTIFACTS_BY_CHAPTER } from '../data/artifacts';
import { CHAPTERS, getChapter } from '../data/chapters';
import { useGameStore } from '../store/useGameStore';
import type { ArtifactRarity, ChapterId, QualityGrade } from '../types/game';

type ChapterFilter = 'all' | ChapterId;

interface MuseumGalleryViewProps {
  onBack: () => void;
}

const RARITY_BADGE: Record<ArtifactRarity, { label: string; cls: string }> = {
  common: { label: 'Phổ Thông', cls: 'border-stone-600 bg-stone-800 text-stone-200' },
  rare: { label: 'Hiếm', cls: 'border-sky-400/50 bg-sky-950/80 text-sky-300' },
  epic: { label: 'Sử Thi', cls: 'border-purple-400/50 bg-purple-950/80 text-purple-300' },
  legendary: { label: 'Huyền Thoại', cls: 'border-amber-400/70 bg-amber-950/80 text-amber-300' },
};

const GRADE_STYLE: Record<QualityGrade, string> = {
  S: 'bg-amber-400 text-stone-950 shadow-sm shadow-amber-400/40',
  A: 'bg-emerald-400 text-stone-950',
  B: 'bg-stone-300 text-stone-950',
};

export function MuseumGalleryView({ onBack }: MuseumGalleryViewProps) {
  const museum = useGameStore((s) => s.museum);
  const openModal = useGameStore((s) => s.openModal);
  const setAppScreen = useGameStore((s) => s.setAppScreen);

  const [filter, setFilter] = useState<ChapterFilter>('all');

  const visibleArtifacts =
    filter === 'all' ? ARTIFACTS : ARTIFACTS_BY_CHAPTER[filter];

  const totalDiscovered = ARTIFACTS.filter((a) => Boolean(museum[a.id])).length;
  const totalGradeS = ARTIFACTS.filter((a) => museum[a.id]?.bestGrade === 'S').length;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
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
            <h2 className="text-xl font-extrabold text-amber-100">Bảo Tàng Của Tôi</h2>
            <p className="text-xs text-stone-400">
              Đã sưu tầm{' '}
              <span className="font-bold text-amber-300">{totalDiscovered} / 24</span> Cổ vật ·{' '}
              <span className="font-bold text-amber-200">{totalGradeS} Hạng S</span> · Bấm vào cổ
              vật để xoay 360° &amp; đọc sử liệu
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAppScreen('museum_3d')}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-stone-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-300 active:scale-[0.99]"
        >
          <Footprints className="h-4 w-4" />
          Tham quan Bảo Tàng 3D
        </button>
      </div>

      {/* Chapter Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            filter === 'all'
              ? 'bg-amber-400 text-stone-950'
              : 'border border-stone-800 bg-stone-900 text-stone-300 hover:bg-stone-800'
          }`}
        >
          Tất cả ({totalDiscovered}/24)
        </button>

        {CHAPTERS.map((ch) => {
          const list = ARTIFACTS_BY_CHAPTER[ch.id];
          const found = list.filter((a) => Boolean(museum[a.id])).length;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => setFilter(ch.id)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                filter === ch.id
                  ? 'bg-amber-400 text-stone-950'
                  : 'border border-stone-800 bg-stone-900 text-stone-300 hover:bg-stone-800'
              }`}
            >
              {ch.shortNameVi} ({found}/{list.length})
            </button>
          );
        })}
      </div>

      {/* 24-Artifact Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {visibleArtifacts.map((artifact) => {
          const entry = museum[artifact.id];
          const rarity = RARITY_BADGE[artifact.rarity];
          const chapter = getChapter(artifact.chapterId);
          const isGradeS = entry?.bestGrade === 'S';

          return (
            <button
              key={artifact.id}
              type="button"
              onClick={() => openModal('artifact_inspect', artifact.id)}
              className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                entry
                  ? isGradeS
                    ? 'border-amber-400/70 bg-gradient-to-b from-amber-950/35 to-stone-900/90 shadow-lg shadow-amber-500/10 hover:border-amber-300'
                    : 'border-stone-700 bg-stone-900/85 hover:border-amber-400/50'
                  : 'border-stone-800/80 bg-stone-950/70 opacity-80 hover:border-stone-600 hover:opacity-100'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${rarity.cls}`}>
                    {rarity.label}
                  </span>
                  {entry ? (
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold ${GRADE_STYLE[entry.bestGrade]}`}
                    >
                      {isGradeS && <Award className="h-3 w-3" />}
                      Hạng {entry.bestGrade}
                    </span>
                  ) : (
                    <span className="rounded-md bg-stone-800 px-2 py-0.5 text-[10px] font-semibold text-stone-500">
                      Chưa tìm thấy
                    </span>
                  )}
                </div>

                {/* Silhouette / Discovered Visual Slot */}
                <div
                  className={`my-3 flex h-24 items-center justify-center rounded-xl border ${
                    entry
                      ? isGradeS
                        ? 'border-amber-400/40 bg-amber-500/10 text-amber-300'
                        : 'border-stone-700 bg-stone-950/80 text-amber-200/80'
                      : 'border-dashed border-stone-800 bg-stone-950/90 text-stone-700'
                  }`}
                >
                  {entry ? (
                    <Sparkles className="h-8 w-8 transition group-hover:scale-110" />
                  ) : (
                    <HelpCircle className="h-8 w-8" />
                  )}
                </div>

                <h3 className="text-sm font-bold text-stone-100 group-hover:text-amber-200">
                  {entry ? artifact.nameVi : '??? · Hiện Vật Bí Ẩn'}
                </h3>
                <p className="mt-1 text-[11px] text-stone-400">
                  {entry ? artifact.eraVi : chapter.shortNameVi}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-stone-800/80 pt-2.5 text-[11px] text-stone-400">
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="h-3 w-3 text-amber-400" />
                  {entry ? 'Xem 3D 360°' : 'Xem gợi ý'}
                </span>
                {entry && <span className="font-semibold text-stone-300">×{entry.discoveredCount}</span>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default MuseumGalleryView;
