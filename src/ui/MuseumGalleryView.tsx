/**
 * MuseumGalleryView.tsx — Curated National Museum Gallery & Historical Lore Library
 * aligned with MainHubScreen Editorial Museum / Taste Skill standard:
 * - 2 clean editorial sub-tabs: "Bộ sưu tập (X/24)" and "Thư viện & Đố sử liệu (Y/18)"
 * - Full 18-quiz Vietnamese historical library filtered by Chapter, awarding +KP & Radar Rare/Royal hint
 * - Compact empty featured strip on 1280×720 when discoveredCount === 0
 * - 24 curated vitrine cards with distinct chapter accents, rarity tier markers & heritage watermarks
 * - Strictly atomic Zustand selectors, 2 fonts (Cormorant Garamond + Be Vietnam Pro tabular-nums), explicit transitions
 */

import { useMemo, useState, type MouseEvent } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  Footprints,
  HelpCircle,
  Lock,
  RotateCcw,
  ScrollText,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { ARTIFACTS, ARTIFACTS_BY_CHAPTER } from '../data/artifacts';
import { CHAPTERS, getChapter } from '../data/chapters';
import { CHEST_TIER_DROP_TABLES } from '../data/dropTables';
import { ARTIFACT_STORIES, getArtifactStory } from '../data/historicalStories';
import { LORE_QUIZZES, LORE_QUIZZES_BY_CHAPTER } from '../data/loreQuizzes';
import { ArtifactPreviewCanvas } from '../scene/ArtifactModels';
import { useGameStore } from '../store/useGameStore';
import type { ArtifactRarity, ChapterId, ChestTier, QualityGrade } from '../types/game';
import { ArtifactEmblemSvg } from './components/ArtifactEmblemSvg';
import { ChronicleTimelineView } from './components/ChronicleTimelineView';
import { TAB_SPRING } from './components/HubMotionGraphics';

type MuseumSubTab = 'collection' | 'chronicle' | 'lore';
type ChapterFilter = 'all' | ChapterId;

interface MuseumGalleryViewProps {
  onBack?: () => void;
}

interface QuizAttemptState {
  selectedOption: number;
  kpGained: number;
}

const RARITY_META: Record<
  ArtifactRarity,
  {
    label: string;
    textCls: string;
    dotBg: string;
    topRule: string;
    lockedGlow: string;
    bestChestTier: ChestTier;
  }
> = {
  common: {
    label: 'Phổ thông',
    textCls: 'text-[#C8B9A6]',
    dotBg: 'bg-[#A89A89]',
    topRule: 'rgba(168, 154, 137, 0.32)',
    lockedGlow: 'rgba(168, 154, 137, 0.11)',
    bestChestTier: 'common_chest',
  },
  rare: {
    label: 'Hiếm',
    textCls: 'text-sky-300',
    dotBg: 'bg-sky-400',
    topRule: 'rgba(56, 189, 248, 0.45)',
    lockedGlow: 'rgba(56, 189, 248, 0.14)',
    bestChestTier: 'rare_chest',
  },
  epic: {
    label: 'Sử thi',
    textCls: 'text-purple-300',
    dotBg: 'bg-purple-400',
    topRule: 'rgba(192, 132, 252, 0.5)',
    lockedGlow: 'rgba(192, 132, 252, 0.15)',
    bestChestTier: 'royal_chest',
  },
  legendary: {
    label: 'Huyền thoại',
    textCls: 'text-[#FDE68A]',
    dotBg: 'bg-[#F59E0B]',
    topRule: 'rgba(245, 158, 11, 0.65)',
    lockedGlow: 'rgba(245, 158, 11, 0.18)',
    bestChestTier: 'royal_chest',
  },
};

const CHAPTER_VISUAL_ACCENT: Record<
  ChapterId,
  {
    hex: string;
    softTint: string;
    borderHover: string;
    labelCls: string;
  }
> = {
  dong_son: {
    hex: '#D4A359',
    softTint: 'rgba(212, 163, 89, 0.12)',
    borderHover: 'hover:border-[#D4A359]/55',
    labelCls: 'text-[#E5B567]',
  },
  cham_pa: {
    hex: '#E07A48',
    softTint: 'rgba(224, 122, 72, 0.13)',
    borderHover: 'hover:border-[#E07A48]/55',
    labelCls: 'text-[#F09A6A]',
  },
  imperial_citadel: {
    hex: '#5EEAD4',
    softTint: 'rgba(45, 212, 191, 0.11)',
    borderHover: 'hover:border-[#5EEAD4]/50',
    labelCls: 'text-[#7DD3C7]',
  },
};

const RARITY_RANK: Record<ArtifactRarity, number> = {
  legendary: 4,
  epic: 3,
  rare: 2,
  common: 1,
};

const GRADE_STYLE: Record<QualityGrade, string> = {
  S: 'bg-amber-400 text-stone-950 shadow-sm shadow-amber-400/40',
  A: 'bg-teal-400 text-stone-950',
  B: 'bg-stone-300 text-stone-950',
};

function handleCardSpotlight(e: MouseEvent<HTMLButtonElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * 100;
  const y = ((e.clientY - rect.top) / rect.height) * 100;
  e.currentTarget.style.setProperty('--mx', `${x.toFixed(1)}%`);
  e.currentTarget.style.setProperty('--my', `${y.toFixed(1)}%`);
}

/** Subtle chapter-specific heritage motif rendered behind locked/discovered emblems */
function ChapterHeritageWatermark({
  chapterId,
  strokeHex,
}: {
  chapterId: ChapterId;
  strokeHex: string;
}) {
  return (
    <svg
      viewBox="0 0 120 90"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
    >
      {chapterId === 'dong_son' && (
        <g stroke={strokeHex} strokeWidth="0.9">
          <circle cx="60" cy="45" r="34" strokeDasharray="3 4" />
          <circle cx="60" cy="45" r="24" strokeOpacity="0.65" />
          {Array.from({ length: 12 }).map((_, i) => {
            const rad = (i * 30 * Math.PI) / 180;
            return (
              <line
                key={i}
                x1={60 + Math.cos(rad) * 26}
                y1={45 + Math.sin(rad) * 26}
                x2={60 + Math.cos(rad) * 34}
                y2={45 + Math.sin(rad) * 34}
                strokeOpacity="0.55"
              />
            );
          })}
        </g>
      )}

      {chapterId === 'cham_pa' && (
        <g stroke={strokeHex} strokeWidth="0.9">
          <path d="M28 82 V40 C28 18, 92 18, 92 40 V82" strokeOpacity="0.7" />
          <path d="M36 82 V43 C36 26, 84 26, 84 43 V82" strokeDasharray="3 3" strokeOpacity="0.5" />
          <path d="M52 16 L60 8 L68 16" strokeOpacity="0.75" />
        </g>
      )}

      {chapterId === 'imperial_citadel' && (
        <g stroke={strokeHex} strokeWidth="0.9">
          <rect x="20" y="12" width="80" height="66" rx="2" strokeOpacity="0.45" />
          <rect x="26" y="18" width="68" height="54" rx="1" strokeDasharray="4 3" strokeOpacity="0.55" />
          <path d="M20 26 H34 V12 M100 26 H86 V12 M20 64 H34 V78 M100 64 H86 V78" strokeOpacity="0.75" />
        </g>
      )}
    </svg>
  );
}

export function MuseumGalleryView({ onBack: _onBack }: MuseumGalleryViewProps) {
  const museum = useGameStore((s) => s.museum);
  const currentChapter = useGameStore((s) => s.currentChapter);
  const answeredQuizIds = useGameStore((s) => s.answeredQuizIds);
  const readStoryIds = useGameStore((s) => s.readStoryIds);
  const claimLoreQuizReward = useGameStore((s) => s.claimLoreQuizReward);
  const openModal = useGameStore((s) => s.openModal);
  const setAppScreen = useGameStore((s) => s.setAppScreen);

  const [subTab, setSubTab] = useState<MuseumSubTab>('collection');
  const [filter, setFilter] = useState<ChapterFilter>('all');
  const [featuredId, setFeaturedId] = useState<string | null>(null);

  // Lore Desk sub-tab state
  const [loreChapter, setLoreChapter] = useState<ChapterId>(currentChapter);
  const [selectedQuizId, setSelectedQuizId] = useState<string>(() => {
    const initialList = LORE_QUIZZES_BY_CHAPTER[currentChapter];
    const firstUnanswered = initialList.find((q) => !answeredQuizIds.includes(q.id));
    return firstUnanswered?.id ?? initialList[0].id;
  });
  const [attempts, setAttempts] = useState<Record<string, QuizAttemptState>>({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const visibleArtifacts =
    filter === 'all' ? ARTIFACTS : ARTIFACTS_BY_CHAPTER[filter];

  const discoveredList = useMemo(
    () =>
      ARTIFACTS.filter((a) => Boolean(museum[a.id])).sort((a, b) => {
        const gA = museum[a.id]?.bestGrade === 'S' ? 1 : 0;
        const gB = museum[b.id]?.bestGrade === 'S' ? 1 : 0;
        if (gB !== gA) return gB - gA;
        return RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity];
      }),
    [museum],
  );

  const totalDiscovered = discoveredList.length;
  const totalGradeS = discoveredList.filter((a) => museum[a.id]?.bestGrade === 'S').length;
  const totalQuizzesAnswered = answeredQuizIds.length;

  const featuredArtifact = useMemo(() => {
    if (featuredId && museum[featuredId]) {
      return ARTIFACTS.find((a) => a.id === featuredId) ?? discoveredList[0] ?? null;
    }
    return discoveredList[0] ?? null;
  }, [featuredId, museum, discoveredList]);

  const featuredEntry = featuredArtifact ? museum[featuredArtifact.id] : null;

  // Lore library active list & active quiz
  const chapterQuizzes = LORE_QUIZZES_BY_CHAPTER[loreChapter];
  const activeQuizIndex = useMemo(() => {
    const idx = chapterQuizzes.findIndex((q) => q.id === selectedQuizId);
    return idx >= 0 ? idx : 0;
  }, [chapterQuizzes, selectedQuizId]);
  const activeQuiz = chapterQuizzes[activeQuizIndex] ?? chapterQuizzes[0];
  const activeLoreChapterDef = getChapter(loreChapter);

  const activeAttempt = activeQuiz ? attempts[activeQuiz.id] : undefined;
  const activeAlreadyClaimed = activeQuiz ? answeredQuizIds.includes(activeQuiz.id) : false;
  const activeIsRevealed = activeQuiz ? Boolean(revealedIds[activeQuiz.id]) : false;
  const activeIsAnswered = activeAttempt !== undefined;
  const activeIsCorrect = activeAttempt?.selectedOption === activeQuiz?.correctIndex;

  const handleSelectLoreChapter = (chId: ChapterId) => {
    setLoreChapter(chId);
    const list = LORE_QUIZZES_BY_CHAPTER[chId];
    const firstUnanswered = list.find((q) => !answeredQuizIds.includes(q.id));
    setSelectedQuizId(firstUnanswered?.id ?? list[0].id);
  };

  const handleAnswerLoreQuiz = (optionIdx: number) => {
    if (!activeQuiz || activeIsAnswered) return;
    if (optionIdx === activeQuiz.correctIndex) {
      const res = claimLoreQuizReward(activeQuiz.id, optionIdx);
      setAttempts((prev) => ({
        ...prev,
        [activeQuiz.id]: {
          selectedOption: optionIdx,
          kpGained: res.kpGained,
        },
      }));
    } else {
      setAttempts((prev) => ({
        ...prev,
        [activeQuiz.id]: {
          selectedOption: optionIdx,
          kpGained: 0,
        },
      }));
    }
  };

  const handleRetryQuiz = (quizId: string) => {
    setAttempts((prev) => {
      const next = { ...prev };
      delete next[quizId];
      return next;
    });
  };

  const handleStepQuiz = (delta: number) => {
    const nextIdx = (activeQuizIndex + delta + chapterQuizzes.length) % chapterQuizzes.length;
    setSelectedQuizId(chapterQuizzes[nextIdx].id);
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-5 sm:px-8 sm:py-6">
      {/* Editorial Museum Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-heritage text-2xl leading-[1.18] font-semibold tracking-[-0.015em] text-[#FEF6E4] sm:text-3xl">
            Bảo Tàng Của Tôi
          </h1>
          <p className="text-sm text-[#A89A89] tabular-nums">
            Đã trưng bày <strong className="text-[#FDE68A]">{totalDiscovered}/24</strong> cổ vật ·{' '}
            <strong className="text-[#5EEAD4]">{totalGradeS} Hạng S</strong> · Đã đọc{' '}
            <strong className="text-[#F3D5A3]">
              {readStoryIds.length}/{ARTIFACT_STORIES.length}
            </strong>{' '}
            truyện sử · Đã giải{' '}
            <strong className="text-[#FEF6E4]">
              {totalQuizzesAnswered}/{LORE_QUIZZES.length}
            </strong>{' '}
            câu đố.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAppScreen('museum_3d')}
          className="bronze-sheen inline-flex items-center gap-2 rounded-xl border border-[#FDE68A]/65 bg-gradient-to-r from-[#C28E36] via-[#E8AD3E] to-[#C98720] px-5 py-2.5 text-sm font-bold text-[#0A0806] shadow-[0_8px_24px_rgba(212,163,89,0.28)] transition-[filter,transform] duration-200 ease-out hover:brightness-110 active:scale-[0.98]"
        >
          <Footprints className="h-4 w-4" />
          Tham quan Bảo Tàng 3D
        </button>
      </div>

      {/* Primary Editorial Sub-Tabs (2 clean tabs + inline Radar status) */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D4A359]/18">
        <div role="tablist" aria-label="Chế độ Bảo Tàng" className="flex items-center gap-7">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'collection'}
            onClick={() => setSubTab('collection')}
            className={`relative inline-flex items-center gap-2 pb-3 text-sm font-semibold whitespace-nowrap transition-colors duration-200 focus:outline-none focus-visible:text-[#FDE68A] tabular-nums ${
              subTab === 'collection'
                ? 'text-[#FEF6E4]'
                : 'text-[#9C8E7D] hover:text-[#EAE0D2]'
            }`}
          >
            <Sparkles
              className={`h-4 w-4 ${
                subTab === 'collection' ? 'text-[#D4A359]' : 'text-[#8C7E6E]'
              }`}
            />
            <span>Bộ sưu tập ({totalDiscovered}/24)</span>
            {subTab === 'collection' && (
              <motion.span
                layoutId="museumTabIndicator"
                transition={TAB_SPRING}
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2px] bg-[#D4A359]"
              />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'chronicle'}
            onClick={() => setSubTab('chronicle')}
            className={`relative inline-flex items-center gap-2 pb-3 text-sm font-semibold whitespace-nowrap transition-colors duration-200 focus:outline-none focus-visible:text-[#FDE68A] tabular-nums ${
              subTab === 'chronicle'
                ? 'text-[#FEF6E4]'
                : 'text-[#9C8E7D] hover:text-[#EAE0D2]'
            }`}
          >
            <ScrollText
              className={`h-4 w-4 ${
                subTab === 'chronicle' ? 'text-[#E07A48]' : 'text-[#8C7E6E]'
              }`}
            />
            <span>
              Biên Niên Sử ({readStoryIds.length}/{ARTIFACT_STORIES.length})
            </span>
            {subTab === 'chronicle' && (
              <motion.span
                layoutId="museumTabIndicator"
                transition={TAB_SPRING}
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2px] bg-[#E07A48]"
              />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'lore'}
            onClick={() => setSubTab('lore')}
            className={`relative inline-flex items-center gap-2 pb-3 text-sm font-semibold whitespace-nowrap transition-colors duration-200 focus:outline-none focus-visible:text-[#99F6E4] tabular-nums ${
              subTab === 'lore' ? 'text-[#FEF6E4]' : 'text-[#9C8E7D] hover:text-[#EAE0D2]'
            }`}
          >
            <BookOpen
              className={`h-4 w-4 ${subTab === 'lore' ? 'text-[#2DD4BF]' : 'text-[#8C7E6E]'}`}
            />
            <span>
              Thư viện &amp; Đố sử liệu ({totalQuizzesAnswered}/{LORE_QUIZZES.length})
            </span>
            {subTab === 'lore' && (
              <motion.span
                layoutId="museumTabIndicator"
                transition={TAB_SPRING}
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2px] bg-[#2DD4BF]"
              />
            )}
          </button>
        </div>

        {/* Inline Knowledge Progress Telemetry (Zero Pill Cage) */}
        <div className="hidden items-center gap-2 pb-3 text-xs sm:flex">
          <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#D4A359]" />
          <button
            type="button"
            onClick={() => setSubTab('lore')}
            className="text-[#A89A89] transition-colors duration-200 hover:text-[#FDE68A]"
          >
            Thư viện sử liệu ({totalQuizzesAnswered}/{LORE_QUIZZES.length} câu · nhận +KP mở Chương)
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* SUB-TAB 1: BỘ SƯU TẬP (24 CỔ VẬT)                                    */}
      {/* ==================================================================== */}
      {subTab === 'collection' && (
        <div className="flex flex-col gap-5">
          {/* Featured 3D Vitrine OR Compact Empty Strip (saves vertical space on 1280×720) */}
          {featuredArtifact && featuredEntry ? (
            <div className="heritage-stone-card grid grid-cols-1 divide-y divide-[#D4A359]/16 rounded-2xl md:grid-cols-12 md:divide-x md:divide-y-0">
              <div className="relative md:col-span-5">
                <ArtifactPreviewCanvas
                  meshKind={featuredArtifact.meshKind}
                  grade={featuredEntry.bestGrade}
                  className="h-64 w-full sm:h-72"
                />
                <div className="pointer-events-none absolute right-3 bottom-2.5 text-xs text-[#C8B9A6]/85">
                  Kéo xoay 360° · Cuộn phóng to
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4 p-5 sm:p-6 md:col-span-7">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <span className={`font-semibold ${RARITY_META[featuredArtifact.rarity].textCls}`}>
                      {RARITY_META[featuredArtifact.rarity].label}
                    </span>
                    <span className="text-stone-600">·</span>
                    <span className="text-[#A89A89]">
                      {getChapter(featuredArtifact.chapterId).shortNameVi}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-bold ${GRADE_STYLE[featuredEntry.bestGrade]}`}
                    >
                      {featuredEntry.bestGrade === 'S' && <Award className="h-3 w-3" />}
                      Hạng {featuredEntry.bestGrade}
                    </span>
                  </div>

                  <h2 className="font-heritage text-2xl leading-[1.22] font-semibold text-[#FEF6E4] sm:text-[26px]">
                    {featuredArtifact.nameVi}
                  </h2>
                  <p className="text-xs text-[#A89A89]">
                    {featuredArtifact.eraVi} · {featuredArtifact.materialVi}
                  </p>
                  <p className="max-w-[62ch] text-sm leading-relaxed text-[#D8CCC0]">
                    {getArtifactStory(featuredArtifact.id)?.teaserVi ?? featuredArtifact.summaryVi}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D4A359]/16 pt-3.5">
                  <span className="text-xs text-[#A89A89] tabular-nums">
                    Khai quật {featuredEntry.discoveredCount} lần ·{' '}
                    {readStoryIds.includes(featuredArtifact.id)
                      ? 'Đã đọc trọn 3 hồi sử liệu'
                      : 'Có câu chuyện 3 hồi (+KP)'}
                  </span>
                  <button
                    type="button"
                    onClick={() => openModal('artifact_inspect', featuredArtifact.id)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#E5B567] transition-colors duration-200 hover:text-[#FDE68A]"
                  >
                    <Eye className="h-4 w-4" />
                    <span>Đọc câu chuyện &amp; xoay 3D</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4A359]/20 bg-[#0F0C09]/85 px-5 py-3.5">
              <div className="flex items-center gap-3">
                <Sparkles className="h-4.5 w-4.5 shrink-0 text-[#D4A359]" />
                <div className="text-sm">
                  <span className="font-semibold text-[#FEF6E4]">
                    Tủ trưng bày đang chờ hiện vật đầu tiên.
                  </span>{' '}
                  <span className="text-[#A89A89]">
                    Chọn một ô bên dưới để xem manh mối địa tầng &amp; bậc Rương rơi chính xác.
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSubTab('lore')}
                className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-[#5EEAD4] transition-colors duration-200 hover:text-[#99F6E4]"
              >
                <BookOpen className="h-4 w-4" />
                <span>Đọc sử liệu &amp; nhận +KP</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Subordinate Chapter Filter Strip (Connected Segmented Control) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Lọc cổ vật theo chương"
              className="inline-flex flex-wrap items-center divide-x divide-[#D4A359]/16 overflow-hidden rounded-xl border border-[#D4A359]/20 bg-[#0F0C09]/90 text-xs sm:text-sm tabular-nums"
            >
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-3.5 py-2 font-medium transition-colors duration-200 ${
                  filter === 'all'
                    ? 'bg-[#1F170F] text-[#FDE68A]'
                    : 'text-[#A89A89] hover:bg-[#16110C] hover:text-[#EAE0D2]'
                }`}
              >
                Tất cả ({totalDiscovered}/24)
              </button>

              {CHAPTERS.map((ch) => {
                const list = ARTIFACTS_BY_CHAPTER[ch.id];
                const found = list.filter((a) => Boolean(museum[a.id])).length;
                const active = filter === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setFilter(ch.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 font-medium transition-colors duration-200 ${
                      active
                        ? 'bg-[#1F170F] text-[#FEF6E4]'
                        : 'text-[#A89A89] hover:bg-[#16110C] hover:text-[#EAE0D2]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: CHAPTER_VISUAL_ACCENT[ch.id].hex }}
                    />
                    <span>
                      {ch.shortNameVi} ({found}/{list.length})
                    </span>
                  </button>
                );
              })}
            </div>

            <span className="hidden text-xs text-[#8C7E6E] lg:inline">
              Nhấp từng ô để xem 360° hoặc tra cứu manh mối khai quật
            </span>
          </div>

          {/* 24 Curated Museum Vitrine Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {visibleArtifacts.map((artifact) => {
              const entry = museum[artifact.id];
              const rarity = RARITY_META[artifact.rarity];
              const chapter = getChapter(artifact.chapterId);
              const chapterAccent = CHAPTER_VISUAL_ACCENT[artifact.chapterId];
              const bestChest = CHEST_TIER_DROP_TABLES[rarity.bestChestTier];
              const isGradeS = entry?.bestGrade === 'S';
              const isFeatured = featuredArtifact?.id === artifact.id;

              return (
                <button
                  key={artifact.id}
                  type="button"
                  onMouseMove={handleCardSpotlight}
                  onClick={() => {
                    if (entry) {
                      setFeaturedId(artifact.id);
                    }
                    openModal('artifact_inspect', artifact.id);
                  }}
                  className={`heritage-stone-card group relative flex flex-col justify-between gap-3 rounded-xl p-4 text-left transition-[transform,border-color] duration-200 ease-out hover:-translate-y-0.5 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4A359] ${
                    entry
                      ? isFeatured
                        ? 'ring-1 ring-[#F59E0B]/70'
                        : ''
                      : chapterAccent.borderHover
                  }`}
                >
                  {/* Rarity Top Hairline Bar — distinguishes locked & unlocked tiers at a glance */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
                    style={{
                      background: `linear-gradient(90deg, transparent 4%, ${rarity.topRule} 50%, transparent 96%)`,
                    }}
                  />

                  <div>
                    {/* Top Metadata Row: Rarity Dot + Label | Grade or Chapter Lock */}
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`inline-flex items-center gap-1.5 font-semibold ${rarity.textCls}`}>
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rotate-45 ${rarity.dotBg}`}
                        />
                        {rarity.label}
                      </span>

                      {entry ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-bold ${GRADE_STYLE[entry.bestGrade]}`}
                        >
                          {isGradeS && <Award className="h-3 w-3" />}
                          Hạng {entry.bestGrade}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#8C7E6E]">
                          <Lock className="h-3 w-3" />
                          Chưa giải mã
                        </span>
                      )}
                    </div>

                    {/* Lit Museum Vitrine (Chapter-Tinted Atmosphere + Heritage Motif + Emblem) */}
                    <div
                      className="relative my-3 flex h-26 items-center justify-center overflow-hidden rounded-lg border"
                      style={{
                        borderColor: entry
                          ? isGradeS
                            ? 'rgba(251, 191, 36, 0.38)'
                            : 'rgba(212, 163, 89, 0.25)'
                          : 'rgba(212, 163, 89, 0.14)',
                        background: entry
                          ? isGradeS
                            ? 'linear-gradient(180deg, rgba(251,191,36,0.14) 0%, #120E0A 55%, #090706 100%)'
                            : 'linear-gradient(180deg, rgba(212,163,89,0.09) 0%, #110D0A 55%, #090706 100%)'
                          : `radial-gradient(ellipse 75% 80% at 50% 10%, ${rarity.lockedGlow}, transparent 70%), radial-gradient(ellipse 80% 70% at 50% 95%, ${chapterAccent.softTint}, #0B0907 75%)`,
                      }}
                    >
                      {/* Chapter Geometric Heritage Watermark */}
                      <ChapterHeritageWatermark
                        chapterId={artifact.chapterId}
                        strokeHex={chapterAccent.hex}
                      />

                      {/* Overhead museum spotlight for discovered pieces */}
                      {entry && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 top-0 h-16"
                          style={{
                            background: isGradeS
                              ? 'radial-gradient(ellipse 65% 85% at 50% 0%, rgba(251,191,36,0.24), transparent 80%)'
                              : 'radial-gradient(ellipse 60% 80% at 50% 0%, rgba(212,163,89,0.16), transparent 80%)',
                          }}
                        />
                      )}

                      <ArtifactEmblemSvg
                        meshKind={artifact.meshKind}
                        discovered={Boolean(entry)}
                        isGradeS={isGradeS}
                        className={`relative h-15 w-15 transition-transform duration-300 ease-out group-hover:scale-110 ${
                          entry ? '' : 'opacity-85'
                        }`}
                      />

                      {/* Engraved pedestal hairline */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-8 bottom-2 h-px"
                        style={{
                          background: `linear-gradient(90deg, transparent, ${chapterAccent.hex}66, transparent)`,
                        }}
                      />
                    </div>

                    <h3 className="font-heritage text-lg leading-snug font-bold text-[#FEF6E4] transition-colors duration-200 group-hover:text-[#FDE68A]">
                      {entry ? artifact.nameVi : `Di vật ${chapter.shortNameVi}`}
                    </h3>
                    <p className="mt-0.5 line-clamp-1 text-xs text-[#A89A89]">
                      {entry ? (
                        artifact.eraVi
                      ) : (
                        <>
                          <span className={chapterAccent.labelCls}>{chapter.shortNameVi}</span>
                          <span className="mx-1.5 text-stone-600">·</span>
                          <span>{bestChest.nameVi}</span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#D4A359]/14 pt-2.5 text-xs text-[#A89A89] tabular-nums">
                    <span className="inline-flex items-center gap-1.5 transition-colors duration-200 group-hover:text-[#FDE68A]">
                      <BookOpen className="h-3.5 w-3.5 text-[#D4A359]" />
                      {entry
                        ? readStoryIds.includes(artifact.id)
                          ? 'Đã đọc 3 hồi · 3D'
                          : 'Đọc truyện 3 hồi'
                        : 'Xem gợi ý'}
                    </span>
                    {entry ? (
                      <span className="font-semibold text-[#D8CCC0]">×{entry.discoveredCount}</span>
                    ) : (
                      <span className="text-[#8C7E6E]">+{artifact.baseKp} KP</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* SUB-TAB 2: BIÊN NIÊN SỬ (3 THỜI ĐẠI · 24 CÂU CHUYỆN 3 HỒI)           */}
      {/* ==================================================================== */}
      {subTab === 'chronicle' && (
        <ChronicleTimelineView
          onInspectLockedArtifact={(id) => openModal('artifact_inspect', id)}
        />
      )}

      {/* ==================================================================== */}
      {/* SUB-TAB 3: THƯ VIỆN & ĐỐ SỬ LIỆU (18 CÂU ĐỐ LỊCH SỬ VIỆT NAM)       */}
      {/* ==================================================================== */}
      {subTab === 'lore' && activeQuiz && (
        <div className="flex flex-col gap-5">
          {/* Chapter Selector + Active Radar Hint Indicator Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div
              role="group"
              aria-label="Chọn chương tư liệu"
              className="inline-flex flex-wrap items-center divide-x divide-[#D4A359]/16 overflow-hidden rounded-xl border border-[#D4A359]/20 bg-[#0F0C09]/90 text-xs sm:text-sm tabular-nums"
            >
              {CHAPTERS.map((ch) => {
                const list = LORE_QUIZZES_BY_CHAPTER[ch.id];
                const solved = list.filter((q) => answeredQuizIds.includes(q.id)).length;
                const active = loreChapter === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleSelectLoreChapter(ch.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2 font-medium transition-colors duration-200 ${
                      active
                        ? 'bg-[#1F170F] text-[#FEF6E4]'
                        : 'text-[#A89A89] hover:bg-[#16110C] hover:text-[#EAE0D2]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: CHAPTER_VISUAL_ACCENT[ch.id].hex }}
                    />
                    <span>
                      {ch.shortNameVi} ({solved}/{list.length})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Lore KP Progress Strip */}
            <div className="flex items-center gap-2.5 text-xs sm:text-sm">
              <BookOpen className="h-4 w-4 shrink-0 text-[#D4A359]" />
              <span className="text-[#A89A89]">
                Giải đúng mỗi câu sử liệu để nhận <strong className="text-[#5EEAD4]">+KP</strong> mở
                khóa Chương di chỉ mới (tự dò tìm Rương dưới hầm bằng Radar Nóng–Lạnh).
              </span>
            </div>
          </div>

          {/* Unified 2-Column Editorial Reading & Quiz Sheet (Zero Box-in-Box) */}
          <div className="grid grid-cols-1 divide-y divide-[#D4A359]/16 overflow-hidden rounded-2xl border border-[#D4A359]/22 bg-[#0F0C09]/92 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* Left Index: 6 Historical Quizzes of Selected Chapter */}
            <aside className="flex flex-col justify-between lg:col-span-4">
              <div>
                <div className="border-b border-[#D4A359]/14 px-5 py-3.5">
                  <h2 className="font-heritage text-xl font-bold text-[#FEF6E4]">
                    {activeLoreChapterDef.shortNameVi}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#A89A89]">
                    {activeLoreChapterDef.eraSummaryVi} · 6 hồ sơ sử liệu
                  </p>
                </div>

                <div className="divide-y divide-[#D4A359]/12">
                  {chapterQuizzes.map((quiz, idx) => {
                    const solved = answeredQuizIds.includes(quiz.id);
                    const isSelected = quiz.id === activeQuiz.id;
                    return (
                      <button
                        key={quiz.id}
                        type="button"
                        onClick={() => setSelectedQuizId(quiz.id)}
                        className={`flex w-full items-center justify-between gap-3 border-l-2 px-5 py-3.5 text-left transition-colors duration-200 ${
                          isSelected
                            ? 'border-l-[#D4A359] bg-[#1B140E]/90 text-[#FEF6E4]'
                            : 'border-l-transparent text-[#C8B9A6] hover:bg-[#15100C] hover:text-[#FEF6E4]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {solved ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2DD4BF]" />
                          ) : (
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#D4A359]/30 text-xs font-semibold text-[#A89A89] tabular-nums">
                              {idx + 1}
                            </span>
                          )}
                          <span className="truncate text-sm font-medium">{quiz.titleVi}</span>
                        </div>
                        <span
                          className={`shrink-0 text-xs font-semibold tabular-nums ${
                            solved ? 'text-[#5EEAD4]' : 'text-[#E5B567]'
                          }`}
                        >
                          {solved ? 'Đã giải' : `+${quiz.kpReward} KP`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-[#D4A359]/14 px-5 py-3.5 text-xs text-[#8C7E6E] tabular-nums">
                Tổng tiến độ thư viện:{' '}
                <strong className="text-[#EAE0D2]">
                  {totalQuizzesAnswered}/{LORE_QUIZZES.length}
                </strong>{' '}
                câu đã hoàn thành
              </div>
            </aside>

            {/* Right Reading & Interactive Quiz Panel */}
            <section className="flex flex-col justify-between gap-5 p-5 sm:p-7 lg:col-span-8">
              <div className="space-y-5">
                {/* Quiz Meta + Title */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#D4A359] tabular-nums">
                      <Compass className="h-3.5 w-3.5" />
                      Tư liệu {activeQuizIndex + 1}/{chapterQuizzes.length} ·{' '}
                      {activeLoreChapterDef.shortNameVi}
                    </span>
                    <span
                      className={`font-semibold tabular-nums ${
                        activeAlreadyClaimed ? 'text-[#5EEAD4]' : 'text-[#FDE68A]'
                      }`}
                    >
                      {activeAlreadyClaimed
                        ? `Đã nhận +${activeQuiz.kpReward} KP`
                        : `Thưởng +${activeQuiz.kpReward} KP sử học`}
                    </span>
                  </div>

                  <h3 className="font-heritage text-2xl font-bold text-[#FEF6E4] sm:text-3xl">
                    {activeQuiz.titleVi}
                  </h3>
                </div>

                {/* Historical Excerpt (Editorial Hairline Quote — zero nested box) */}
                <blockquote className="border-l-2 border-[#D4A359]/60 pl-4 text-sm leading-relaxed text-[#E2D6C5] italic">
                  “{activeQuiz.loreExcerptVi}”
                </blockquote>

                {/* Question & 4 Interactive Options */}
                <div className="space-y-3 border-t border-[#D4A359]/14 pt-5">
                  <div className="flex items-start gap-2.5 text-sm font-semibold text-[#FEF6E4] sm:text-base">
                    <HelpCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#2DD4BF]" />
                    <span>{activeQuiz.questionVi}</span>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 pt-1">
                    {activeQuiz.optionsVi.map((option, idx) => {
                      const isCorrectOption = idx === activeQuiz.correctIndex;
                      const isSelectedOption = activeAttempt?.selectedOption === idx;
                      const revealCorrect =
                        (activeIsAnswered || activeIsRevealed) && isCorrectOption;
                      const revealWrong =
                        activeIsAnswered && isSelectedOption && !isCorrectOption;

                      let optCls =
                        'border-[#D4A359]/18 bg-[#14100C]/85 text-[#EAE0D2] hover:border-[#D4A359]/55 hover:bg-[#1B150F]';
                      if (revealCorrect) {
                        optCls = 'border-emerald-400/70 bg-emerald-950/45 text-emerald-100';
                      } else if (revealWrong) {
                        optCls = 'border-rose-400/70 bg-rose-950/45 text-rose-100';
                      } else if (activeIsAnswered || activeIsRevealed) {
                        optCls = 'border-stone-800/70 bg-[#0C0A08] text-[#7D7165]';
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={activeIsAnswered}
                          onClick={() => handleAnswerLoreQuiz(idx)}
                          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors duration-200 ${optCls}`}
                        >
                          <span>
                            <strong className="mr-2.5 font-semibold text-[#D4A359] tabular-nums">
                              {String.fromCharCode(65 + idx)}.
                            </strong>
                            {option}
                          </span>
                          {revealCorrect && (
                            <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-400" />
                          )}
                          {revealWrong && (
                            <XCircle className="h-4.5 w-4.5 shrink-0 text-rose-400" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Explanation & Reward Feedback */}
                {(activeIsAnswered || activeIsRevealed) && (
                  <div
                    className={`border-l-2 pl-4 text-sm ${
                      activeIsRevealed && !activeIsAnswered
                        ? 'border-[#2DD4BF] text-[#D8CCC0]'
                        : activeIsCorrect
                          ? 'border-emerald-400 text-emerald-100'
                          : 'border-rose-400 text-rose-100'
                    }`}
                  >
                    <p className="font-semibold">
                      {activeIsRevealed && !activeIsAnswered
                        ? 'Giải thích sử liệu (đã hoàn thành trước đó):'
                        : activeIsCorrect
                          ? activeAttempt && activeAttempt.kpGained > 0
                            ? `Chính xác! Nhận +${activeAttempt.kpGained} KP tri thức sử học.`
                            : 'Chính xác! Câu này đã nhận KP trước đó.'
                          : 'Chưa chính xác — không bị trừ điểm, bạn có thể thử lại hoặc đọc câu tiếp theo.'}
                    </p>
                    <p className="mt-1.5 leading-relaxed text-[#CFC3B4]">
                      {activeQuiz.explanationVi}
                    </p>
                  </div>
                )}
              </div>

              {/* Footer Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D4A359]/16 pt-4">
                <div className="flex flex-wrap items-center gap-4">
                  {activeIsAnswered && !activeIsCorrect && (
                    <button
                      type="button"
                      onClick={() => handleRetryQuiz(activeQuiz.id)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#E5B567] transition-colors duration-200 hover:text-[#FDE68A]"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Thử lại câu này
                    </button>
                  )}

                  {activeAlreadyClaimed && !activeIsAnswered && !activeIsRevealed && (
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedIds((prev) => ({ ...prev, [activeQuiz.id]: true }))
                      }
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5EEAD4] transition-colors duration-200 hover:text-[#99F6E4]"
                    >
                      <Eye className="h-4 w-4" />
                      Xem giải thích sử liệu
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleStepQuiz(-1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D4A359]/24 px-3 py-2 text-xs font-semibold text-[#C8B9A6] transition-colors duration-200 hover:border-[#D4A359]/55 hover:text-[#FEF6E4]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Câu trước
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepQuiz(1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D4A359]/45 bg-[#1E1710] px-3.5 py-2 text-xs font-semibold text-[#FDE68A] transition-colors duration-200 hover:bg-[#2A2016]"
                  >
                    Câu tiếp theo
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

export default MuseumGalleryView;
