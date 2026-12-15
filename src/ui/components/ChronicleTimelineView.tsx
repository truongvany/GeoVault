/**
 * M14 — ChronicleTimelineView.tsx
 * Interactive 3-Era Vietnamese Historical Chronicle & 24-Artifact Timeline inside MuseumGalleryView.
 * Connects Dong Son (VII BCE) -> Cham Pa (II-XV CE) -> Imperial Citadel (970-XIX CE)
 * into a cohesive, playable storytelling archive with Era Prologue narration and Story Reader launch.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Lock,
  MapPin,
  Pause,
  Play,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  storyNarrator,
  type NarrationState,
} from '../../audio/storyNarrator';
import { ARTIFACTS_BY_ID } from '../../data/artifacts';
import { CHAPTER_ORDER, getChapter } from '../../data/chapters';
import {
  ARTIFACT_STORIES,
  ARTIFACT_STORIES_BY_CHAPTER,
  CHAPTER_CHRONICLES_BY_ID,
} from '../../data/historicalStories';
import { useGameStore } from '../../store/useGameStore';
import type { ChapterId } from '../../types/game';
import { StoryReaderModal } from './ArtifactStoryReader';

type EraFilter = 'all' | ChapterId;

const ERA_THEME: Record<
  ChapterId,
  { accentHex: string; badgeCls: string; dotCls: string; lineCls: string }
> = {
  dong_son: {
    accentHex: '#D4A359',
    badgeCls: 'border-[#D4A359]/35 bg-[#D4A359]/12 text-[#F3D5A3]',
    dotCls: 'bg-[#D4A359]',
    lineCls: 'bg-[#D4A359]/30',
  },
  cham_pa: {
    accentHex: '#E07A48',
    badgeCls: 'border-[#E07A48]/35 bg-[#E07A48]/12 text-[#F6B490]',
    dotCls: 'bg-[#E07A48]',
    lineCls: 'bg-[#E07A48]/30',
  },
  imperial_citadel: {
    accentHex: '#5EEAD4',
    badgeCls: 'border-[#5EEAD4]/35 bg-[#5EEAD4]/12 text-[#99F6E4]',
    dotCls: 'bg-[#5EEAD4]',
    lineCls: 'bg-[#5EEAD4]/30',
  },
};

interface ChronicleTimelineViewProps {
  onInspectLockedArtifact?: (artifactId: string) => void;
}

export function ChronicleTimelineView({
  onInspectLockedArtifact,
}: ChronicleTimelineViewProps) {
  const museum = useGameStore((s) => s.museum);
  const readStoryIds = useGameStore((s) => s.readStoryIds);

  const [eraFilter, setEraFilter] = useState<EraFilter>('all');
  const [readingArtifactId, setReadingArtifactId] = useState<string | null>(null);
  const [narration, setNarration] = useState<NarrationState>(() => storyNarrator.getState());

  useEffect(() => {
    const unsub = storyNarrator.subscribe(setNarration);
    return () => {
      unsub();
      storyNarrator.stop();
    };
  }, []);

  const discoveredCount = useMemo(
    () => ARTIFACT_STORIES.filter((s) => Boolean(museum[s.artifactId])).length,
    [museum],
  );
  const readCount = readStoryIds.length;

  const visibleChapters = useMemo<readonly ChapterId[]>(
    () => (eraFilter === 'all' ? CHAPTER_ORDER : [eraFilter]),
    [eraFilter],
  );

  const handleNarratePrologue = useCallback(
    (chapterId: ChapterId) => {
      const chronicle = CHAPTER_CHRONICLES_BY_ID[chapterId];
      const key = `chapter_prologue:${chapterId}`;
      if (narration.activeKey === key && narration.status === 'speaking') {
        storyNarrator.pause();
        return;
      }
      if (narration.activeKey === key && narration.status === 'paused') {
        storyNarrator.resume();
        return;
      }
      storyNarrator.speakSequence(key, [
        {
          actIndex: 0,
          text: `${chronicle.eraTitleVi}. ${chronicle.spanLabelVi}. ${chronicle.prologueHeadingVi}. ${chronicle.prologueVi}`,
        },
      ]);
    },
    [narration.activeKey, narration.status],
  );

  const handleSelectRelated = useCallback(
    (nextArtifactId: string) => {
      if (museum[nextArtifactId]) {
        setReadingArtifactId(nextArtifactId);
      } else {
        setReadingArtifactId(null);
        onInspectLockedArtifact?.(nextArtifactId);
      }
    },
    [museum, onInspectLockedArtifact],
  );

  return (
    <div className="space-y-8">
      {/* Chronicle Progress & Era Filter Bar */}
      <div className="flex flex-col gap-4 border-b border-[#E5D5C0]/10 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D4A359]">
            Dòng Chảy 2.700 Năm Di Sản Việt Nam
          </p>
          <h2 className="font-heritage mt-1 text-2xl font-semibold leading-[1.2] tracking-[-0.01em] text-[#F6EFE6] sm:text-3xl">
            Biên Niên Sử & Câu Chuyện Cổ Vật
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#A89A89]">
            Mỗi hiện vật khai quật được mở khóa một câu chuyện 3 hồi kể về người thợ, nghi lễ và
            biến cố lịch sử đã tạo nên nó. Đọc trọn 3 hồi nhận thêm Điểm Tri Thức (+KP).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          {discoveredCount === 0 && (
            <button
              type="button"
              onClick={() => setReadingArtifactId('ds_ngoc_lu_drum')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4A359]/50 bg-[#1B150E] px-3.5 py-2 text-xs font-semibold text-[#FDE68A] transition hover:border-[#FDE68A]/70 hover:bg-[#241B11]"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#D4A359]" />
              Đọc thử: Trống Đồng Ngọc Lũ
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
          <div className="flex items-center gap-2 border-l border-[#E5D5C0]/12 pl-3">
            <BookOpen className="h-4 w-4 text-[#D4A359]" />
            <div>
              <div className="font-mono text-sm font-semibold text-[#F6EFE6]">
                {readCount} / {ARTIFACT_STORIES.length}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-[#8E7F6E]">
                Truyện đã đọc
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 border-l border-[#E5D5C0]/12 pl-3">
            <Compass className="h-4 w-4 text-[#5EEAD4]" />
            <div>
              <div className="font-mono text-sm font-semibold text-[#F6EFE6]">
                {discoveredCount} / {ARTIFACT_STORIES.length}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-[#8E7F6E]">
                Ký ức đã đánh thức
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Era Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setEraFilter('all')}
          className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
            eraFilter === 'all'
              ? 'border-[#D4A359]/55 bg-[#D4A359]/18 text-[#FDE68A]'
              : 'border-[#E5D5C0]/12 bg-[#13110F] text-[#A89A89] hover:border-[#E5D5C0]/30 hover:text-[#F6EFE6]'
          }`}
        >
          Toàn bộ 3 Thời Đại (VII TCN – XIX)
        </button>
        {CHAPTER_ORDER.map((cid) => {
          const ch = getChapter(cid);
          const chronicle = CHAPTER_CHRONICLES_BY_ID[cid];
          const active = eraFilter === cid;
          return (
            <button
              key={cid}
              type="button"
              onClick={() => setEraFilter(cid)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                active
                  ? ERA_THEME[cid].badgeCls
                  : 'border-[#E5D5C0]/12 bg-[#13110F] text-[#A89A89] hover:border-[#E5D5C0]/30 hover:text-[#F6EFE6]'
              }`}
            >
              {ch.shortNameVi} · {chronicle.spanLabelVi}
            </button>
          );
        })}
      </div>

      {/* Chronological Eras */}
      <div className="space-y-12">
        {visibleChapters.map((chapterId) => {
          const chapter = getChapter(chapterId);
          const chronicle = CHAPTER_CHRONICLES_BY_ID[chapterId];
          const stories = ARTIFACT_STORIES_BY_CHAPTER[chapterId];
          const theme = ERA_THEME[chapterId];
          const prologueKey = `chapter_prologue:${chapterId}`;
          const isPrologueSpeaking =
            narration.activeKey === prologueKey && narration.status === 'speaking';
          const isProloguePaused =
            narration.activeKey === prologueKey && narration.status === 'paused';

          const eraFound = stories.filter((s) => Boolean(museum[s.artifactId])).length;
          const eraRead = stories.filter((s) => readStoryIds.includes(s.artifactId)).length;

          return (
            <section key={chapterId} className="space-y-5">
              {/* Era Prologue Banner (Frosted Obsidian Glass) */}
              <div className="bento-panel rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em]">
                      <span className={`rounded-full border px-2.5 py-0.5 ${theme.badgeCls}`}>
                        Chương {chapter.order} · {chronicle.spanLabelVi}
                      </span>
                      <span className="text-[#8E7F6E]">
                        {eraFound}/{stories.length} hiện vật · {eraRead}/{stories.length} truyện đã đọc
                      </span>
                    </div>

                    <h3 className="font-heritage mt-2.5 text-xl font-semibold leading-[1.25] tracking-[-0.01em] text-[#F6EFE6] sm:text-2xl">
                      {chronicle.eraTitleVi} — {chronicle.prologueHeadingVi}
                    </h3>

                    <p className="mt-2.5 text-sm leading-[1.78] text-[#DED3C4]">
                      {chronicle.prologueVi}
                    </p>
                  </div>

                  {narration.supported && (
                    <button
                      type="button"
                      onClick={() => handleNarratePrologue(chapterId)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                        isPrologueSpeaking
                          ? 'border-[#D4A359]/60 bg-[#D4A359]/18 text-[#FDE68A]'
                          : 'border-[#E5D5C0]/15 bg-[#191614] text-[#F5EFE6] hover:border-[#D4A359]/45'
                      }`}
                    >
                      {isPrologueSpeaking ? (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          Tạm dừng lời dẫn
                        </>
                      ) : isProloguePaused ? (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          Nghe tiếp
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5 text-[#D4A359]" />
                          Nghe lời mở đầu
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Era Epigraph + Key Milestones */}
                <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#E5D5C0]/10 pt-4 lg:grid-cols-12">
                  <blockquote className="border-l-2 border-[#D4A359]/45 pl-3.5 lg:col-span-5">
                    <p className="font-heritage text-[15px] italic leading-[1.65] text-[#F2DEC0]">
                      {chronicle.epigraphVi}
                    </p>
                    <footer className="mt-1 text-[11px] text-[#8E7F6E]">
                      — {chronicle.epigraphSourceVi}
                    </footer>
                  </blockquote>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:col-span-7">
                    {chronicle.milestones.map((m) => (
                      <div
                        key={m.yearLabelVi}
                        className="flex items-start gap-2 text-xs text-[#C8B9A6]"
                      >
                        <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${theme.dotCls}`} />
                        <div>
                          <span className="font-mono text-[11px] font-semibold text-[#F0DEC2]">
                            {m.yearLabelVi}:{' '}
                          </span>
                          <span className="text-[#A89A89]">{m.eventVi}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Chronological Artifact Story Nodes */}
              <div className="relative ml-2.5 space-y-3 pl-6 sm:ml-4 sm:pl-8">
                <div
                  className={`pointer-events-none absolute bottom-3 left-0 top-3 w-px ${theme.lineCls}`}
                />

                {stories.map((story) => {
                  const def = ARTIFACTS_BY_ID[story.artifactId];
                  if (!def) return null;
                  const entry = museum[story.artifactId];
                  const discovered = Boolean(entry);
                  const isRead = readStoryIds.includes(story.artifactId);

                  return (
                    <div key={story.artifactId} className="relative">
                      <span
                        className={`absolute -left-[29px] top-5 h-2.5 w-2.5 rounded-full border-2 border-[#0D0B09] sm:-left-[37px] ${
                          discovered ? theme.dotCls : 'bg-[#3A332C]'
                        }`}
                      />

                      {discovered ? (
                        <button
                          type="button"
                          onClick={() => setReadingArtifactId(story.artifactId)}
                          className="bento-panel bento-panel-interactive btn-press group flex w-full flex-col gap-2 rounded-xl p-4 text-left sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <span className="font-mono font-semibold text-[#D4A359]">
                                {story.yearLabelVi}
                              </span>
                              <span className="text-[#5C5145]">·</span>
                              <span className="inline-flex items-center gap-1 text-[#9A8B7A]">
                                <MapPin className="h-3 w-3" />
                                {story.locationVi}
                              </span>
                              {isRead ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#5EEAD4]/12 px-2 py-0.5 text-[10px] font-medium text-[#7CF3E0]">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Đã đọc 3 hồi
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#D4A359]/15 px-2 py-0.5 text-[10px] font-medium text-[#FDE68A]">
                                  <Sparkles className="h-3 w-3" />
                                  Chưa đọc · +{story.storyKpReward} KP
                                </span>
                              )}
                            </div>

                            <div className="mt-1 flex flex-wrap items-baseline gap-2">
                              <h4 className="font-heritage text-lg font-semibold leading-[1.3] text-[#F6EFE6] group-hover:text-[#FDE68A]">
                                {story.chronicleTitleVi}
                              </h4>
                              <span className="text-xs text-[#9A8B7A]">
                                ({def.nameVi} · Hạng {entry.bestGrade})
                              </span>
                            </div>

                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#B6A797]">
                              {story.teaserVi}
                            </p>
                          </div>

                          <div className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#D4A359] group-hover:translate-x-0.5 transition">
                            Đọc 3 hồi
                            <ArrowRight className="h-3.5 w-3.5" />
                          </div>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onInspectLockedArtifact?.(story.artifactId)}
                          className="group flex w-full flex-col gap-1.5 rounded-xl border border-[#E5D5C0]/10 bg-[#0E0C0A]/75 p-3.5 text-left backdrop-blur-md transition-colors duration-150 hover:border-[#D4A359]/30 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#7D6F5F]">
                              <span className="font-mono">{story.yearLabelVi}</span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1">
                                <Lock className="h-3 w-3" />
                                Ký ức còn ngủ yên trong lòng đất
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[#8E7F6E]">
                              Khai quật tại <strong className="text-[#B6A797]">{chapter.shortNameVi}</strong> để mở khóa câu chuyện 3 hồi về địa danh {story.locationVi}.
                            </p>
                          </div>
                          <span className="shrink-0 text-[11px] text-[#8E7F6E] group-hover:text-[#C8B9A6]">
                            Xem manh mối khai quật →
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Dedicated Full-Focus Story Reader Modal */}
      <StoryReaderModal
        artifactId={readingArtifactId}
        onClose={() => setReadingArtifactId(null)}
        onSelectArtifact={handleSelectRelated}
      />
    </div>
  );
}
