/**
 * M14 — ArtifactStoryReader.tsx
 * Cinematic 3-Act Vietnamese Historical Story Reader + Voice Narration + Curatorial Annotations.
 * Reusable in:
 *  - ArtifactInspectHud (embedded alongside 360° 3D preview)
 *  - StoryReaderModal (full-focus modal from Warehouse Unboxing & Chronicle Timeline)
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Link2,
  Lock,
  MapPin,
  Pause,
  Play,
  Quote,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { soundSynth } from '../../audio/soundSynth';
import {
  storyNarrator,
  type NarrationRate,
  type NarrationState,
} from '../../audio/storyNarrator';
import { getArtifactById } from '../../data/artifacts';
import { getChapter } from '../../data/chapters';
import { getArtifactStory } from '../../data/historicalStories';
import { ArtifactPreviewCanvas } from '../../scene/ArtifactModels';
import { useGameStore } from '../../store/useGameStore';
import type { ChapterId } from '../../types/game';

const CHAPTER_ACCENT: Record<ChapterId, { hex: string; textCls: string; borderCls: string }> = {
  dong_son: {
    hex: '#D4A359',
    textCls: 'text-[#E8C58E]',
    borderCls: 'border-[#D4A359]/35',
  },
  cham_pa: {
    hex: '#E07A48',
    textCls: 'text-[#F3A882]',
    borderCls: 'border-[#E07A48]/35',
  },
  imperial_citadel: {
    hex: '#5EEAD4',
    textCls: 'text-[#7CF3E0]',
    borderCls: 'border-[#5EEAD4]/35',
  },
};

const RATES: readonly NarrationRate[] = [0.9, 1.0, 1.15];

interface ArtifactStoryReaderProps {
  artifactId: string;
  /** Compact mode when embedded inside ArtifactInspectHud next to 360° canvas */
  compact?: boolean;
  /** Optional callback to jump to another artifact's story/dossier */
  onSelectArtifact?: (artifactId: string) => void;
  /** Optional callback whenever active act changes (0, 1, 2) */
  onActChange?: (actIndex: number) => void;
}

export function ArtifactStoryReader({
  artifactId,
  compact = false,
  onSelectArtifact,
  onActChange,
}: ArtifactStoryReaderProps) {
  const museum = useGameStore((s) => s.museum);
  const readStoryIds = useGameStore((s) => s.readStoryIds);
  const isTestIsland = useGameStore((s) => s.isTestIsland);
  const claimStoryReadReward = useGameStore((s) => s.claimStoryReadReward);

  const artifact = getArtifactById(artifactId);
  const story = getArtifactStory(artifactId);

  const [actIndex, setActIndex] = useState(0);
  const [visitedActs, setVisitedActs] = useState<number[]>([0]);
  const [justClaimedKp, setJustClaimedKp] = useState<number | null>(null);
  const [narration, setNarration] = useState<NarrationState>(() => storyNarrator.getState());

  // Reset act progress when switching artifact
  useEffect(() => {
    setActIndex(0);
    setVisitedActs([0]);
    setJustClaimedKp(null);
    storyNarrator.stop();
  }, [artifactId]);

  // Subscribe to narrator state & clean up on unmount
  useEffect(() => {
    const unsub = storyNarrator.subscribe(setNarration);
    return () => {
      unsub();
      storyNarrator.stop();
    };
  }, []);

  useEffect(() => {
    onActChange?.(actIndex);
  }, [actIndex, onActChange]);

  const narratorKey = `artifact_story:${artifactId}`;
  const isThisSpeaking =
    narration.activeKey === narratorKey && narration.status === 'speaking';
  const isThisPaused =
    narration.activeKey === narratorKey && narration.status === 'paused';

  const isOwned = Boolean(museum[artifactId]);
  const isAlreadyRead = readStoryIds.includes(artifactId);
  const allActsVisited = visitedActs.includes(0) && visitedActs.includes(1) && visitedActs.includes(2);
  const canClaimReward =
    isOwned && !isTestIsland && !isAlreadyRead && (actIndex === 2 || allActsVisited);

  const goToAct = useCallback((nextIdx: number, silent = false) => {
    const clamped = Math.max(0, Math.min(2, nextIdx));
    setActIndex(clamped);
    setVisitedActs((prev) => (prev.includes(clamped) ? prev : [...prev, clamped]));
    if (!silent) {
      soundSynth.playStoryPageTurn();
    }
  }, []);

  const handleToggleNarration = useCallback(() => {
    if (!story || !artifact) return;
    if (isThisSpeaking) {
      storyNarrator.pause();
      return;
    }
    if (isThisPaused) {
      storyNarrator.resume();
      return;
    }
    const items = story.acts.slice(actIndex).map((act, offset) => {
      const idx = actIndex + offset;
      const intro =
        offset === 0 && idx === 0
          ? `${artifact.nameVi}. ${story.chronicleTitleVi}. `
          : '';
      return {
        actIndex: idx,
        text: `${intro}${act.actLabelVi}. ${act.headingVi}. ${act.bodyVi}`,
      };
    });
    storyNarrator.speakSequence(narratorKey, items, {
      onActChange: (idx) => {
        goToAct(idx, true);
      },
    });
  }, [story, artifact, isThisSpeaking, isThisPaused, actIndex, narratorKey, goToAct]);

  const handleStopNarration = useCallback(() => {
    storyNarrator.stop();
  }, []);

  const handleRateChange = useCallback((rate: NarrationRate) => {
    storyNarrator.setRate(rate);
  }, []);

  const handleClaimReadKp = useCallback(() => {
    const res = claimStoryReadReward(artifactId);
    if (res.awarded) {
      setJustClaimedKp(res.kpGained);
      soundSynth.playStoryChime();
    }
  }, [artifactId, claimStoryReadReward]);

  // Keyboard Left/Right act navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' && actIndex < 2) {
        goToAct(actIndex + 1);
      } else if (e.key === 'ArrowLeft' && actIndex > 0) {
        goToAct(actIndex - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [actIndex, goToAct]);

  const relatedItems = useMemo(() => {
    if (!story) return [];
    return story.relatedArtifactIds
      .map((id) => ({
        id,
        def: getArtifactById(id),
        story: getArtifactStory(id),
        discovered: Boolean(museum[id]),
      }))
      .filter((x) => Boolean(x.def && x.story));
  }, [story, museum]);

  if (!artifact || !story) return null;

  const chapter = getChapter(artifact.chapterId);
  const accent = CHAPTER_ACCENT[artifact.chapterId];
  const currentAct = story.acts[actIndex];

  return (
    <div className="flex flex-col">
      {/* Chronicle Header */}
      <div className="border-b border-[#E5D5C0]/10 pb-3.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] uppercase tracking-[0.14em] text-[#9A8B7A]">
          <span className={accent.textCls}>{chapter.shortNameVi}</span>
          <span>·</span>
          <span>{story.yearLabelVi}</span>
          {isAlreadyRead && (
            <>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-[#5EEAD4]">
                <CheckCircle2 className="h-3 w-3" />
                Đã đọc trọn sử liệu
              </span>
            </>
          )}
        </div>

        <h3
          className={`font-heritage mt-1.5 font-semibold leading-[1.22] tracking-[-0.01em] text-[#F6EFE6] ${
            compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-[26px]'
          }`}
        >
          {story.chronicleTitleVi}
        </h3>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#A89A89]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#D4A359]" />
            {story.locationVi}
          </span>
          <span className="font-mono text-[11px] text-[#7D6F5F]">
            {story.coordinatesVi}
          </span>
        </div>
      </div>

      {/* Narration Audio Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5D5C0]/10 py-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleNarration}
            disabled={!narration.supported}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              isThisSpeaking
                ? 'border-[#D4A359]/60 bg-[#D4A359]/18 text-[#FDE68A]'
                : 'border-[#E5D5C0]/15 bg-[#191614] text-[#F5EFE6] hover:border-[#D4A359]/45 hover:text-[#FDE68A]'
            } disabled:cursor-not-allowed disabled:opacity-45`}
          >
            {isThisSpeaking ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                Tạm dừng thuyết minh
              </>
            ) : isThisPaused ? (
              <>
                <Play className="h-3.5 w-3.5" />
                Tiếp tục nghe
              </>
            ) : (
              <>
                <Volume2 className="h-3.5 w-3.5 text-[#D4A359]" />
                Nghe thuyết minh
              </>
            )}
          </button>

          {(isThisSpeaking || isThisPaused) && (
            <button
              type="button"
              onClick={handleStopNarration}
              aria-label="Dừng thuyết minh"
              className="inline-flex items-center gap-1 rounded-full border border-[#E5D5C0]/12 px-2.5 py-1.5 text-[11px] text-[#A89A89] transition hover:border-rose-400/35 hover:text-rose-200"
            >
              <Square className="h-3 w-3" />
              Dừng
            </button>
          )}

          {isThisSpeaking && (
            <span className="inline-flex items-center gap-1 text-[11px] text-[#D4A359]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#D4A359]" />
              Đang kể Hồi {actIndex + 1}/3 · Nhạc nền tự hạ nhẹ
            </span>
          )}
        </div>

        {narration.supported ? (
          <div className="flex items-center gap-1 text-[11px] text-[#8E7F6E]">
            <span className="mr-1 hidden sm:inline">Tốc độ:</span>
            {RATES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => handleRateChange(r)}
                className={`rounded-full px-2 py-0.5 font-mono transition ${
                  narration.rate === r
                    ? 'bg-[#D4A359]/20 text-[#FDE68A]'
                    : 'text-[#8E7F6E] hover:text-[#F5EFE6]'
                }`}
              >
                {r}×
              </button>
            ))}
          </div>
        ) : (
          <span className="text-[11px] text-[#7D6F5F]">
            Trình duyệt chưa hỗ trợ giọng đọc trực tiếp
          </span>
        )}
      </div>

      {/* 3-Act Stepper */}
      <div className="grid grid-cols-3 gap-2 py-3">
        {story.acts.map((act, idx) => {
          const active = idx === actIndex;
          const visited = visitedActs.includes(idx);
          return (
            <button
              key={act.actNumber}
              type="button"
              onClick={() => goToAct(idx)}
              className={`group flex flex-col items-start rounded-lg border px-3 py-2 text-left transition ${
                active
                  ? `${accent.borderCls} bg-[#1A1714]`
                  : 'border-[#E5D5C0]/8 bg-transparent hover:border-[#E5D5C0]/20 hover:bg-[#141210]'
              }`}
            >
              <div className="flex w-full items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em]">
                <span className={active ? accent.textCls : 'text-[#8E7F6E]'}>
                  {act.actLabelVi}
                </span>
                {visited && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      active ? 'bg-[#D4A359]' : 'bg-[#5EEAD4]/60'
                    }`}
                  />
                )}
              </div>
              <span
                className={`mt-0.5 line-clamp-1 text-xs font-medium ${
                  active ? 'text-[#F6EFE6]' : 'text-[#A89A89] group-hover:text-[#E5D5C0]'
                }`}
              >
                {act.headingVi}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Act Reading Stage */}
      <article
        key={`${artifactId}-act-${actIndex}`}
        className="animate-[fadeIn_260ms_ease-out] rounded-xl border border-[#E5D5C0]/10 bg-[#12100E]/90 p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9A8B7A]">
          <span className={`font-semibold uppercase tracking-[0.14em] ${accent.textCls}`}>
            {currentAct.actLabelVi}
          </span>
          <span className="italic text-[#A89A89]">{currentAct.sceneTimeVi}</span>
        </div>

        <h4 className="font-heritage mt-1.5 text-lg font-semibold leading-[1.28] text-[#F6EFE6] sm:text-xl">
          {currentAct.headingVi}
        </h4>

        <p className="mt-3 text-[15px] leading-[1.8] text-[#E6DDD0]">
          {currentAct.bodyVi}
        </p>

        {/* Epigraph Quote on Act II or Act III */}
        {actIndex >= 1 && (
          <blockquote className="mt-4 border-l-2 border-[#D4A359]/55 pl-3.5">
            <p className="font-heritage text-[15px] italic leading-[1.65] text-[#F2DEC0]">
              {story.epigraphVi}
            </p>
            <footer className="mt-1 text-[11px] text-[#9A8B7A]">
              — {story.epigraphSourceVi}
            </footer>
          </blockquote>
        )}

        {/* Act Navigation Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5D5C0]/10 pt-3">
          <button
            type="button"
            disabled={actIndex === 0}
            onClick={() => goToAct(actIndex - 1)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D5C0]/12 px-3 py-1.5 text-xs text-[#C8B9A6] transition hover:border-[#E5D5C0]/30 hover:text-[#F6EFE6] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Hồi trước
          </button>

          {actIndex < 2 ? (
            <button
              type="button"
              onClick={() => goToAct(actIndex + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4A359] px-4 py-1.5 text-xs font-semibold text-[#12100E] transition hover:bg-[#E5B870]"
            >
              Tiếp sang {story.acts[actIndex + 1].actLabelVi}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : canClaimReward ? (
            <button
              type="button"
              onClick={handleClaimReadKp}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#5EEAD4] px-4 py-1.5 text-xs font-semibold text-[#0B1211] transition hover:bg-[#82F4E2]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Hoàn tất đọc sử (+{story.storyKpReward} KP)
            </button>
          ) : justClaimedKp !== null ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#5EEAD4]/35 bg-[#5EEAD4]/10 px-3 py-1 text-xs font-medium text-[#7CF3E0]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Đã nhận +{justClaimedKp} KP Tri Thức Sử Học
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#9A8B7A]">
              <BookOpen className="h-3.5 w-3.5 text-[#D4A359]" />
              {!isOwned
                ? `Bản đọc mẫu · Khai quật hiện vật để ghi nhận +${story.storyKpReward} KP`
                : isAlreadyRead
                  ? 'Bạn đã hoàn tất câu chuyện này'
                  : 'Hồi cuối · Kết thúc biên niên'}
            </span>
          )}
        </div>
      </article>

      {/* Archaeological Annotations */}
      <div className="mt-4 border-t border-[#E5D5C0]/10 pt-3.5">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9A8B7A]">
          <Compass className="h-3.5 w-3.5 text-[#D4A359]" />
          Chú Giải Khảo Cổ
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {story.annotations.map((note) => (
            <div
              key={note.labelVi}
              className="border-l border-[#E5D5C0]/15 pl-3 py-0.5"
            >
              <div className="text-xs font-semibold text-[#F0DEC2]">{note.labelVi}</div>
              <p className="mt-0.5 text-xs leading-relaxed text-[#A89A89]">
                {note.detailVi}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Connected Historical Artifacts */}
      {relatedItems.length > 0 && (
        <div className="mt-4 border-t border-[#E5D5C0]/10 pt-3.5">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9A8B7A]">
            <Link2 className="h-3.5 w-3.5 text-[#5EEAD4]" />
            Mạch Lịch Sử Liên Kết
          </div>
          <div className="flex flex-wrap gap-2">
            {relatedItems.map((rel) => (
              <button
                key={rel.id}
                type="button"
                onClick={() => onSelectArtifact?.(rel.id)}
                disabled={!onSelectArtifact}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-left text-xs transition ${
                  rel.discovered
                    ? 'border-[#D4A359]/25 bg-[#171411] text-[#F5EFE6] hover:border-[#D4A359]/55'
                    : 'border-[#E5D5C0]/10 bg-[#110F0D] text-[#8E7F6E] hover:border-[#E5D5C0]/25'
                } disabled:cursor-default`}
              >
                {rel.discovered ? (
                  <Quote className="h-3 w-3 text-[#D4A359]" />
                ) : (
                  <Lock className="h-3 w-3 text-[#7D6F5F]" />
                )}
                <span>
                  {rel.discovered ? rel.def!.nameVi : 'Cổ vật bí ẩn cùng thời'}
                </span>
                <span className="text-[10px] text-[#8E7F6E]">
                  {rel.story!.yearLabelVi}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Full-focus Story Reader Modal — used when opening an artifact's 3-act story
 * directly from Warehouse Unboxing or the Chronicle Timeline.
 */
interface StoryReaderModalProps {
  artifactId: string | null;
  onClose: () => void;
  onSelectArtifact?: (artifactId: string) => void;
}

export function StoryReaderModal({
  artifactId,
  onClose,
  onSelectArtifact,
}: StoryReaderModalProps) {
  const museum = useGameStore((s) => s.museum);

  useEffect(() => {
    if (!artifactId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        storyNarrator.stop();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [artifactId, onClose]);

  if (!artifactId) return null;

  const artifact = getArtifactById(artifactId);
  if (!artifact) return null;

  const entry = museum[artifactId];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 backdrop-blur-md sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Câu chuyện lịch sử ${artifact.nameVi}`}
    >
      <div className="relative flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#D4A359]/25 bg-[#0D0B09] shadow-2xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-[#E5D5C0]/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4 text-[#D4A359]" />
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#E5D5C0]">
              Biên Niên Cổ Vật · {artifact.nameVi}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              storyNarrator.stop();
              onClose();
            }}
            aria-label="Đóng trình đọc câu chuyện"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D5C0]/12 px-2.5 py-1 text-xs text-[#C8B9A6] transition hover:border-[#D4A359]/40 hover:text-[#F6EFE6]"
          >
            <X className="h-3.5 w-3.5" />
            Đóng
          </button>
        </div>

        {/* 2-Column Reading Layout (3D Showcase Left + 3-Act Story Right) */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto overscroll-contain lg:grid-cols-12">
          <div className="flex flex-col border-b border-[#E5D5C0]/10 bg-[#0A0908] p-5 lg:col-span-5 lg:border-b-0 lg:border-r">
            <div className="h-64 w-full overflow-hidden rounded-xl border border-[#E5D5C0]/10 bg-[#0D0B09] lg:h-80">
              <ArtifactPreviewCanvas
                meshKind={artifact.meshKind}
                grade={entry?.bestGrade ?? 'S'}
                className="h-full w-full"
              />
            </div>

            <div className="mt-4 space-y-2 border-t border-[#E5D5C0]/10 pt-3.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#8E7F6E]">Niên đại</span>
                <span className="text-right font-medium text-[#F2E9DE]">{artifact.eraVi}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#8E7F6E]">Chất liệu</span>
                <span className="text-right font-medium text-[#D6C9B8]">
                  {artifact.materialVi}
                </span>
              </div>
              {entry && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#8E7F6E]">Bảo quản tốt nhất</span>
                  <span className="font-semibold text-[#FDE68A]">
                    Hạng {entry.bestGrade} · Khai quật {entry.discoveredCount} lần
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="p-5 lg:col-span-7 lg:overflow-y-auto">
            <ArtifactStoryReader
              artifactId={artifactId}
              onSelectArtifact={onSelectArtifact}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
