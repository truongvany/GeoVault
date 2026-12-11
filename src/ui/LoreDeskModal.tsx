/**
 * T4.3 — LoreDeskModal.tsx
 * Optional Vietnamese Historical Reading & Quick Quiz Desk at Base Camp.
 * Correct answers award +KP (once per quiz) and highlight 1 Rare/Royal Chest on Radar!
 */

import { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Compass, HelpCircle, Radar, Sparkles, X, XCircle } from 'lucide-react';
import { getChapter } from '../data/chapters';
import { getLoreQuizzesByChapter } from '../data/loreQuizzes';
import { useGameStore } from '../store/useGameStore';

export function LoreDeskModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const currentChapter = useGameStore((s) => s.currentChapter);
  const completedQuizIds = useGameStore((s) => s.answeredQuizIds);
  const hintedChestId = useGameStore((s) => s.hintedChestId);
  const claimLoreQuizReward = useGameStore((s) => s.claimLoreQuizReward);
  const closeModal = useGameStore((s) => s.closeModal);

  const chapter = getChapter(currentChapter);
  const quizzes = useMemo(() => getLoreQuizzesByChapter(currentChapter), [currentChapter]);

  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [lastReward, setLastReward] = useState<{ kpGained: number; hintedChestId: string | null } | null>(
    null,
  );

  // Pick first unanswered quiz whenever opening modal or switching chapter
  useEffect(() => {
    if (activeModal !== 'lore_desk') return;
    const firstUnanswered = quizzes.findIndex((q) => !completedQuizIds.includes(q.id));
    setQuizIndex(firstUnanswered >= 0 ? firstUnanswered : 0);
    setSelectedOption(null);
    setLastReward(null);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        closeModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, currentChapter, quizzes, completedQuizIds, closeModal]);

  if (activeModal !== 'lore_desk') return null;

  const quiz = quizzes[quizIndex] ?? quizzes[0];
  if (!quiz) return null;

  const completedInChapter = quizzes.filter((q) => completedQuizIds.includes(q.id)).length;
  const alreadyClaimed = completedQuizIds.includes(quiz.id);
  const isAnswered = selectedOption !== null;
  const isCorrect = selectedOption === quiz.correctIndex;

  const handleSelectOption = (idx: number) => {
    if (isAnswered) return;
    setSelectedOption(idx);
    if (idx === quiz.correctIndex) {
      const res = claimLoreQuizReward(quiz.id, idx);
      setLastReward({ kpGained: res.kpGained, hintedChestId: res.hintedChestId });
    }
  };

  const handleNextQuiz = () => {
    const nextIdx = (quizIndex + 1) % quizzes.length;
    setQuizIndex(nextIdx);
    setSelectedOption(null);
    setLastReward(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-sky-500/35 bg-stone-900 text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 bg-stone-950/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-sky-100">Bàn Tư Liệu &amp; Đố Nhanh Lịch Sử</h2>
              <p className="text-xs text-stone-400">
                {chapter.nameVi} · Đã giải{' '}
                <span className="font-bold text-sky-300">
                  {completedInChapter}/{quizzes.length}
                </span>{' '}
                câu (Tùy chọn — không bắt buộc)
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
          {/* Radar Hint Banner */}
          <div
            className={`flex items-center gap-3 rounded-xl border px-4 py-2.5 text-xs ${
              hintedChestId
                ? 'border-amber-400/50 bg-amber-950/40 text-amber-200'
                : 'border-stone-700/80 bg-stone-950/60 text-stone-300'
            }`}
          >
            <Radar className={`h-4 w-4 shrink-0 ${hintedChestId ? 'text-amber-400' : 'text-sky-400'}`} />
            <span>
              {hintedChestId
                ? 'Đã đánh dấu 1 Rương Hiếm / Hoàng Gia trên Radar cho khu khai quật hiện tại! Bấm [Q] dưới hầm để dò theo tín hiệu.'
                : 'Trả lời đúng 1 câu đố nhanh để nhận Điểm Tri Thức (+KP) và mở Tọa độ Gợi ý Rương Hiếm trên Radar!'}
            </span>
          </div>

          {/* Historical Excerpt */}
          <div className="rounded-xl border border-amber-500/25 bg-stone-950/60 p-4">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                <Compass className="h-3.5 w-3.5" /> Trích Đoạn Sử Liệu ({quizIndex + 1}/{quizzes.length})
              </span>
              <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
                {alreadyClaimed ? 'Đã nhận KP' : `+${quiz.kpReward} KP`}
              </span>
            </div>
            <p className="text-sm italic leading-relaxed text-stone-200">“{quiz.loreExcerptVi}”</p>
          </div>

          {/* Question */}
          <div>
            <h3 className="flex items-start gap-2 text-sm font-bold text-stone-100">
              <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
              <span>{quiz.questionVi}</span>
            </h3>

            <div className="mt-3 grid grid-cols-1 gap-2.5">
              {quiz.optionsVi.map((option, idx) => {
                let btnStyle =
                  'border-stone-700 bg-stone-950/60 text-stone-200 hover:border-sky-400/60 hover:bg-stone-800';
                if (isAnswered) {
                  if (idx === quiz.correctIndex) {
                    btnStyle = 'border-emerald-400 bg-emerald-950/60 text-emerald-100';
                  } else if (idx === selectedOption) {
                    btnStyle = 'border-rose-400 bg-rose-950/60 text-rose-100';
                  } else {
                    btnStyle = 'border-stone-800 bg-stone-950/40 text-stone-500';
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => handleSelectOption(idx)}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-xs font-medium transition ${btnStyle}`}
                  >
                    <span>
                      <strong className="mr-2 font-mono">{String.fromCharCode(65 + idx)}.</strong>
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
          </div>

          {/* Explanation & Reward Result */}
          {isAnswered && (
            <div
              className={`rounded-xl border p-4 text-xs ${
                isCorrect
                  ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-100'
                  : 'border-rose-500/40 bg-rose-950/40 text-rose-100'
              }`}
            >
              <div className="mb-1 flex items-center gap-2 font-bold">
                {isCorrect ? (
                  <>
                    <Sparkles className="h-4 w-4 text-emerald-400" />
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
                    <XCircle className="h-4 w-4 text-rose-400" />
                    <span>Chưa chính xác — không bị trừ điểm, bạn có thể thử câu khác!</span>
                  </>
                )}
              </div>
              <p className="leading-relaxed text-stone-200">{quiz.explanationVi}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-stone-800 bg-stone-950/60 px-6 py-3">
          <button
            type="button"
            onClick={handleNextQuiz}
            className="rounded-lg border border-sky-400/50 bg-sky-500/15 px-4 py-2 text-xs font-bold text-sky-200 transition hover:bg-sky-500/25"
          >
            {isAnswered ? 'Câu hỏi tiếp theo →' : 'Đổi câu khác'}
          </button>
          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg bg-stone-800 px-4 py-2 text-xs font-bold text-stone-200 transition hover:bg-stone-700"
          >
            Quay lại Trại [ESC]
          </button>
        </div>
      </div>
    </div>
  );
}
