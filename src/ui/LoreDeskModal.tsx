/**
 * T4.3 / T9.3 — LoreDeskModal.tsx
 * Quick Vietnamese Historical Reading & Quiz Desk Modal (accessible from Base Camp
 * and as a quick Radar hint shortcut from IslandSelectView).
 * Correct answers award +KP (once per quiz) and mark 1 Rare/Royal Chest on Radar.
 */

import { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Compass,
  HelpCircle,
  Radar,
  RotateCcw,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { CHAPTERS, getChapter } from '../data/chapters';
import { getLoreQuizzesByChapter, LORE_QUIZZES } from '../data/loreQuizzes';
import { useGameStore } from '../store/useGameStore';
import type { ChapterId } from '../types/game';

export function LoreDeskModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const appScreen = useGameStore((s) => s.appScreen);
  const currentChapter = useGameStore((s) => s.currentChapter);
  const completedQuizIds = useGameStore((s) => s.answeredQuizIds);
  const hintedChestId = useGameStore((s) => s.hintedChestId);
  const claimLoreQuizReward = useGameStore((s) => s.claimLoreQuizReward);
  const closeModal = useGameStore((s) => s.closeModal);

  const [selectedChapter, setSelectedChapter] = useState<ChapterId>(currentChapter);
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [lastReward, setLastReward] = useState<{
    kpGained: number;
    hintedChestId: string | null;
  } | null>(null);

  // Initialize to currentChapter's first unanswered quiz ONLY when opening the modal
  // (intentionally excludes completedQuizIds so answering a quiz doesn't wipe the feedback banner)
  useEffect(() => {
    if (activeModal !== 'lore_desk') return;
    const answered = useGameStore.getState().answeredQuizIds;
    const initialQuizzes = getLoreQuizzesByChapter(currentChapter);
    const firstUnanswered = initialQuizzes.findIndex((q) => !answered.includes(q.id));
    setSelectedChapter(currentChapter);
    setQuizIndex(firstUnanswered >= 0 ? firstUnanswered : 0);
    setSelectedOption(null);
    setLastReward(null);
  }, [activeModal, currentChapter]);

  // Separate Escape keyboard listener
  useEffect(() => {
    if (activeModal !== 'lore_desk') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        closeModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, closeModal]);

  if (activeModal !== 'lore_desk') return null;

  const chapter = getChapter(selectedChapter);
  const quizzes = getLoreQuizzesByChapter(selectedChapter);
  const quiz = quizzes[quizIndex] ?? quizzes[0];
  if (!quiz) return null;

  const totalSolved = completedQuizIds.length;
  const alreadyClaimed = completedQuizIds.includes(quiz.id);
  const isAnswered = selectedOption !== null;
  const isCorrect = selectedOption === quiz.correctIndex;

  const handleSwitchChapter = (chId: ChapterId) => {
    const nextList = getLoreQuizzesByChapter(chId);
    const firstUnanswered = nextList.findIndex((q) => !completedQuizIds.includes(q.id));
    setSelectedChapter(chId);
    setQuizIndex(firstUnanswered >= 0 ? firstUnanswered : 0);
    setSelectedOption(null);
    setLastReward(null);
  };

  const handleSelectOption = (idx: number) => {
    if (isAnswered) return;
    setSelectedOption(idx);
    if (idx === quiz.correctIndex) {
      const res = claimLoreQuizReward(quiz.id, idx);
      setLastReward({ kpGained: res.kpGained, hintedChestId: res.hintedChestId });
    }
  };

  const handleRetry = () => {
    setSelectedOption(null);
    setLastReward(null);
  };

  const handleNextQuiz = () => {
    const nextIdx = (quizIndex + 1) % quizzes.length;
    setQuizIndex(nextIdx);
    setSelectedOption(null);
    setLastReward(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060504]/82 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closeModal();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lore-desk-title"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#D4A359]/30 bg-[#0E0B08] text-stone-100 shadow-[0_28px_84px_rgba(0,0,0,0.85)]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#D4A359]/18 bg-[#0A0806] px-6 py-4">
          <div className="space-y-1">
            <h2
              id="lore-desk-title"
              className="font-heritage text-2xl font-bold tracking-tight text-[#FEF6E4]"
            >
              Bàn Tư Liệu &amp; Đố Sử Liệu
            </h2>
            <p className="text-xs text-[#A89A89] tabular-nums">
              {chapter.shortNameVi} · Đã giải{' '}
              <strong className="text-[#5EEAD4]">
                {totalSolved}/{LORE_QUIZZES.length}
              </strong>{' '}
              tư liệu (tùy chọn nhận +KP &amp; tọa độ Radar)
            </p>
          </div>

          <button
            type="button"
            onClick={closeModal}
            className="shrink-0 rounded-lg border border-[#D4A359]/24 bg-[#16110D] p-1.5 text-[#C8B9A6] transition-colors duration-200 hover:border-[#D4A359]/55 hover:text-[#FEF6E4]"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Chapter Hairline Switcher */}
        <div className="flex flex-wrap items-center gap-5 border-b border-[#D4A359]/16 bg-[#0B0907] px-6 text-xs tabular-nums">
          {CHAPTERS.map((ch) => {
            const list = getLoreQuizzesByChapter(ch.id);
            const solved = list.filter((q) => completedQuizIds.includes(q.id)).length;
            const active = selectedChapter === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleSwitchChapter(ch.id)}
                className={`relative py-2.5 font-medium whitespace-nowrap transition-colors duration-200 ${
                  active ? 'text-[#FEF6E4]' : 'text-[#9C8E7D] hover:text-[#EAE0D2]'
                }`}
              >
                {ch.shortNameVi} ({solved}/{list.length})
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#D4A359]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 divide-y divide-[#D4A359]/14 overflow-y-auto px-6 py-5">
          {/* Radar Hint Status Line */}
          <div className="flex items-start gap-2.5 pb-4 text-xs">
            <Radar
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                hintedChestId ? 'text-[#2DD4BF]' : 'text-[#D4A359]'
              }`}
            />
            <span className={hintedChestId ? 'text-[#99F6E4]' : 'text-[#B5A694]'}>
              {hintedChestId
                ? 'Đã đánh dấu 1 Rương Hiếm / Hoàng Gia trên Radar cho khu khai quật hiện tại. Bấm [Q] dưới hầm để dò theo tín hiệu.'
                : 'Trả lời đúng 1 câu đố nhanh để nhận Điểm Tri Thức (+KP) và đánh dấu 1 Rương Hiếm / Hoàng Gia trên Radar.'}
            </span>
          </div>

          {/* Historical Excerpt */}
          <div className="space-y-2 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#D4A359] tabular-nums">
                <Compass className="h-3.5 w-3.5" />
                Tư liệu {quizIndex + 1}/{quizzes.length} · {quiz.titleVi}
              </span>
              <span
                className={`font-semibold tabular-nums ${
                  alreadyClaimed ? 'text-[#5EEAD4]' : 'text-[#FDE68A]'
                }`}
              >
                {alreadyClaimed ? 'Đã nhận KP' : `+${quiz.kpReward} KP`}
              </span>
            </div>

            <blockquote className="border-l-2 border-[#D4A359]/60 pl-4 text-sm leading-relaxed text-[#E2D6C5] italic">
              “{quiz.loreExcerptVi}”
            </blockquote>
          </div>

          {/* Question & Options */}
          <div className="space-y-3 pt-4">
            <h3 className="flex items-start gap-2 text-sm font-semibold text-[#FEF6E4]">
              <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#2DD4BF]" />
              <span>{quiz.questionVi}</span>
            </h3>

            <div className="grid grid-cols-1 gap-2">
              {quiz.optionsVi.map((option, idx) => {
                let btnStyle =
                  'border-[#D4A359]/18 bg-[#14100C]/85 text-[#EAE0D2] hover:border-[#D4A359]/55 hover:bg-[#1B150F]';
                if (isAnswered) {
                  if (idx === quiz.correctIndex) {
                    btnStyle = 'border-emerald-400/75 bg-emerald-950/45 text-emerald-100';
                  } else if (idx === selectedOption) {
                    btnStyle = 'border-rose-400/75 bg-rose-950/45 text-rose-100';
                  } else {
                    btnStyle = 'border-stone-800/70 bg-[#0B0907] text-[#7D7165]';
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => handleSelectOption(idx)}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left text-sm transition-colors duration-200 ${btnStyle}`}
                  >
                    <span>
                      <strong className="mr-2 font-semibold text-[#D4A359] tabular-nums">
                        {String.fromCharCode(65 + idx)}.
                      </strong>
                      {option}
                    </span>
                    {isAnswered && idx === quiz.correctIndex && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    )}
                    {isAnswered && idx === selectedOption && idx !== quiz.correctIndex && (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Explanation & Reward Feedback */}
            {isAnswered && (
              <div
                className={`mt-3 border-l-2 pl-4 text-xs sm:text-sm ${
                  isCorrect ? 'border-emerald-400 text-emerald-100' : 'border-rose-400 text-rose-100'
                }`}
              >
                <div className="mb-1 flex items-center gap-1.5 font-semibold">
                  {isCorrect ? (
                    <>
                      <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
                      <span>
                        Chính xác!
                        {lastReward && lastReward.kpGained > 0
                          ? ` Nhận +${lastReward.kpGained} KP`
                          : ' (Câu này đã nhận KP trước đó)'}
                        {lastReward?.hintedChestId ? ' · Đã đánh dấu Rương Hiếm trên Radar!' : ''}
                      </span>
                    </>
                  ) : (
                    <>
                      <BookOpen className="h-4 w-4 shrink-0 text-rose-400" />
                      <span>Chưa chính xác — không bị trừ điểm, bạn có thể thử lại hoặc đổi câu.</span>
                    </>
                  )}
                </div>
                <p className="leading-relaxed text-[#CFC3B4]">{quiz.explanationVi}</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D4A359]/18 bg-[#0A0806] px-6 py-3.5">
          <div className="flex items-center gap-3">
            {isAnswered && !isCorrect && (
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E5B567] transition-colors duration-200 hover:text-[#FDE68A]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Thử lại
              </button>
            )}
            <button
              type="button"
              onClick={handleNextQuiz}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D4A359]/40 bg-[#1B140E] px-3.5 py-2 text-xs font-semibold text-[#FDE68A] transition-colors duration-200 hover:bg-[#271D15]"
            >
              <span>{isAnswered ? 'Câu hỏi tiếp theo' : 'Đổi câu khác'}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg border border-[#D4A359]/24 bg-[#16110D] px-4 py-2 text-xs font-semibold text-[#EAE0D2] transition-colors duration-200 hover:border-[#D4A359]/55 hover:text-white"
          >
            {appScreen === 'island' ? 'Quay lại Trại [ESC]' : 'Đóng [ESC]'}
          </button>
        </div>
      </div>
    </div>
  );
}
