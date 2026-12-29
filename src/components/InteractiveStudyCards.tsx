import { useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { FlashcardItem, QuizQuestion } from '../types';
import { MathMarkdown } from './MathMarkdown';

interface InteractiveQuizProps {
  questions: QuizQuestion[];
}

export function InteractiveQuizCard({ questions }: InteractiveQuizProps) {
  const [selected, setSelected] = useState<Record<string, number>>({});

  if (questions.length === 0) return null;

  const answeredCount = Object.keys(selected).length;
  const correctCount = questions.reduce(
    (sum, q) => sum + (selected[q.id] === q.correctIndex ? 1 : 0),
    0
  );

  const handleReset = () => setSelected({});

  return (
    <div className="rounded-2xl bg-white/95 border-2 border-[#D9F2C2] shadow-[0_6px_20px_rgba(70,163,2,0.08)] overflow-hidden">
      <div className="px-4 py-3 bg-[#F6FCEF] border-b border-[#D9F2C2] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-white border border-[#B6E786] flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-[#46A302]" aria-hidden="true" />
          </div>
          <span className="text-[0.86rem] font-extrabold text-[#2B6B00]">
            Interactive Quiz ({questions.length})
          </span>
        </div>

        <div className="flex items-center gap-2">
          {answeredCount > 0 && (
            <span className="text-[0.76rem] font-bold text-[#3B8700] bg-white px-2.5 py-0.5 rounded-full border border-[#B6E786]">
              {correctCount} / {questions.length}
            </span>
          )}
          {answeredCount > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="btn-liquid-glass h-7 px-2.5 text-[0.72rem] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Retry</span>
            </button>
          )}
        </div>
      </div>

      <div className="divide-y divide-[#E5E7EB]">
        {questions.map((q, qIdx) => {
          const picked = selected[q.id];
          const isAnswered = picked !== undefined;
          const isCorrect = picked === q.correctIndex;

          return (
            <div key={q.id} className="p-4 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-[#EEFBE3] border border-[#B6E786] text-[#2F7500] text-[0.75rem] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                  {qIdx + 1}
                </span>
                <div className="flex-1 min-w-0 text-[0.92rem] font-semibold text-[#111827] leading-[1.6] [&_p]:mb-0">
                  <MathMarkdown content={q.question} inline />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-0 sm:pl-8">
                {q.options.map((opt, optIdx) => {
                  const isThisPicked = picked === optIdx;
                  const isRightAnswer = optIdx === q.correctIndex;

                  let style =
                    'bg-white border-[#E5E7EB] text-[#1F2937] hover:border-[#89E219] hover:bg-[#F9FEF3]';
                  if (isAnswered) {
                    if (isRightAnswer) {
                      style = 'bg-[#EEFBE3] border-[#58CC02] text-[#215900]';
                    } else if (isThisPicked) {
                      style = 'bg-[#FEF2F2] border-[#EF4444] text-[#991B1B]';
                    } else {
                      style = 'bg-[#F9FAFB] border-[#E5E7EB] text-[#6B7280] opacity-75';
                    }
                  }

                  return (
                    <button
                      key={`${q.id}-${optIdx}`}
                      type="button"
                      disabled={isAnswered}
                      onClick={() =>
                        setSelected((prev) => ({
                          ...prev,
                          [q.id]: optIdx,
                        }))
                      }
                      className={`rounded-xl border-2 px-3 py-2 text-left text-[0.84rem] font-medium flex items-center justify-between gap-2 transition-colors ${style} ${
                        isAnswered ? 'cursor-default' : 'cursor-pointer'
                      }`}
                    >
                      <span className="min-w-0 break-words leading-[1.55]">
                        <strong className="mr-1.5 font-extrabold">
                          {String.fromCharCode(65 + optIdx)}.
                        </strong>
                        <MathMarkdown content={opt} inline />
                      </span>
                      {isAnswered && isRightAnswer && (
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#46A302]" aria-hidden="true" />
                      )}
                      {isAnswered && isThisPicked && !isRightAnswer && (
                        <XCircle className="w-4 h-4 shrink-0 text-[#EF4444]" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>

              {isAnswered && q.explanation && (
                <div
                  className={`sm:ml-8 rounded-xl px-3 py-2 text-[0.82rem] leading-[1.55] border ${
                    isCorrect
                      ? 'bg-[#F6FCEF] border-[#C2EBA0] text-[#2B6B00]'
                      : 'bg-[#FFF7ED] border-[#FED7AA] text-[#9A3412]'
                  }`}
                >
                  <strong>{isCorrect ? 'Correct! ' : 'Explanation: '}</strong>
                  <MathMarkdown content={q.explanation} inline />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface InteractiveFlashcardsProps {
  cards: FlashcardItem[];
}

export function InteractiveFlashcards({ cards }: InteractiveFlashcardsProps) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  if (cards.length === 0) return null;

  const safeIdx = Math.min(Math.max(index, 0), cards.length - 1);
  const card = cards[safeIdx];

  const goTo = (nextIdx: number) => {
    setFlipped(false);
    setIndex((nextIdx + cards.length) % cards.length);
  };

  return (
    <div className="rounded-2xl bg-white/95 border-2 border-[#CFE9F8] shadow-[0_6px_20px_rgba(2,132,199,0.08)] overflow-hidden">
      <div className="px-4 py-3 bg-[#F2FAFF] border-b border-[#CFE9F8] flex items-center justify-between gap-2">
        <span className="text-[0.86rem] font-extrabold text-[#0369A1]">
          Flashcards ({safeIdx + 1} / {cards.length})
        </span>
        <span className="text-[0.74rem] font-semibold text-[#0284C7]">
          Click card to flip
        </span>
      </div>

      <div className="p-4 space-y-3">
        <button
          type="button"
          onClick={() => setFlipped((prev) => !prev)}
          className={`w-full min-h-[126px] rounded-2xl border-2 px-5 py-5 text-center flex flex-col items-center justify-center gap-2 transition-all cursor-pointer ${
            flipped
              ? 'bg-[#F6FCEF] border-[#89E219] text-[#1F2937]'
              : 'bg-gradient-to-br from-white to-[#F0F9FF] border-[#BAE6FD] text-[#0F172A]'
          }`}
        >
          <span
            className={`text-[0.7rem] font-extrabold uppercase tracking-wider ${
              flipped ? 'text-[#3B8700]' : 'text-[#0284C7]'
            }`}
          >
            {flipped ? 'Answer' : 'Prompt'}
          </span>
          <div className="text-[1rem] sm:text-[1.06rem] font-bold leading-[1.55] break-words max-w-full [&_.study-prose]:text-[1rem] [&_p]:mb-0">
            <MathMarkdown content={flipped ? card.back : card.front} />
          </div>
          {!flipped && card.hint && (
            <span className="text-[0.78rem] text-[#64748B] font-medium">
              Hint: <MathMarkdown content={card.hint} inline />
            </span>
          )}
        </button>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => goTo(safeIdx - 1)}
            className="btn-liquid-glass h-8 px-3 text-[0.78rem] inline-flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Prev</span>
          </button>

          <button
            type="button"
            onClick={() => setFlipped((prev) => !prev)}
            className="btn-liquid-glass h-8 px-3.5 text-[0.78rem] cursor-pointer"
          >
            {flipped ? 'Show prompt' : 'Reveal answer'}
          </button>

          <button
            type="button"
            onClick={() => goTo(safeIdx + 1)}
            className="btn-liquid-glass h-8 px-3 text-[0.78rem] inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
