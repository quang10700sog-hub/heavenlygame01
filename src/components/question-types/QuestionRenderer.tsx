"use client";

import { useState, useEffect } from "react";
import { Check, CheckSquare, Send, X } from "lucide-react";
import { ImageRevealGrid } from "./ImageRevealGrid";
import { QUESTION_TYPE_REGISTRY } from "./registry";
import { ANSWER_STYLES, type PlayerQuestion } from "@/lib/game/types";

interface QuestionRendererProps {
  question: PlayerQuestion;
  elapsedMs: number;
  revealSeed: number;
  disabled: boolean;
  submittedOptionIds: string[];
  correctOptionIds: string[] | null;
  optionCounts?: Record<string, number>;
  hideQuestionPrompt?: boolean;
  onSubmit: (optionIds: string[]) => void;
}

export function QuestionRenderer({
  question,
  elapsedMs,
  revealSeed,
  disabled,
  submittedOptionIds,
  correctOptionIds,
  optionCounts,
  hideQuestionPrompt = false,
  onSubmit,
}: QuestionRendererProps) {
  const [selectedMulti, setSelectedMulti] = useState<string[]>([]);

  // Reset multi-select buffer when question changes
  useEffect(() => {
    setSelectedMulti([]);
  }, [question.id]);

  const isRevealed = correctOptionIds !== null;
  const correctSet = new Set(correctOptionIds ?? []);
  const submittedSet = new Set(submittedOptionIds);
  const meta = QUESTION_TYPE_REGISTRY[question.type];
  const isMulti = question.type === "multi_select";

  const handleOptionClick = (optId: string) => {
    if (disabled || isRevealed) return;
    if (isMulti) {
      setSelectedMulti((prev) =>
        prev.includes(optId) ? prev.filter((id) => id !== optId) : [...prev, optId]
      );
    } else {
      onSubmit([optId]);
    }
  };

  const handleConfirmMulti = () => {
    if (disabled || isRevealed || selectedMulti.length === 0) return;
    onSubmit(selectedMulti);
  };

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Question Prompt & Media */}
      {!hideQuestionPrompt ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${meta.badgeClass}`}
            >
              <meta.icon className="h-3.5 w-3.5" />
              {meta.label}
            </span>
            {isMulti ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-amber-200">
                <CheckSquare className="h-3.5 w-3.5" />
                Chọn nhiều đáp án rồi bấm Gửi
              </span>
            ) : null}
          </div>

          <h2 className="text-center text-xl font-extrabold leading-snug text-white sm:text-2xl md:text-3xl">
            {question.prompt}
          </h2>

          {/* Image Reveal Grid OR Standard Media */}
          {question.type === "image_reveal" && question.media_url ? (
            <div className="mx-auto w-full max-w-2xl">
              <ImageRevealGrid
                imageUrl={question.media_url}
                gridSize={question.imageReveal?.gridSize ?? 4}
                revealPattern={question.imageReveal?.revealPattern ?? "random"}
                coverColor={question.imageReveal?.coverColor ?? "#4f46e5"}
                seed={revealSeed}
                elapsedMs={elapsedMs}
                timeLimitSec={question.time_limit}
                revealAll={isRevealed}
              />
            </div>
          ) : question.media_url ? (
            <div className="mx-auto w-full max-w-xl overflow-hidden rounded-2xl border border-white/20 bg-slate-950/60 shadow-xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={question.media_url}
                alt="Minh họa câu hỏi"
                className="max-h-72 w-full object-contain"
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Answer Options Grid */}
      <div
        className={`grid gap-3 sm:gap-4 ${
          question.options.length === 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-2"
        }`}
      >
        {question.options.map((opt, idx) => {
          const style = ANSWER_STYLES[idx % ANSWER_STYLES.length];
          const isSelected = isMulti
            ? selectedMulti.includes(opt.id) || submittedSet.has(opt.id)
            : submittedSet.has(opt.id);
          const isCorrectOption = correctSet.has(opt.id);

          let stateClass = `${style.bg} ${style.border}`;
          if (isRevealed) {
            if (isCorrectOption) {
              stateClass =
                "bg-emerald-500 border-emerald-700 ring-4 ring-emerald-300 scale-[1.01]";
            } else if (isSelected) {
              stateClass = "bg-rose-600/80 border-rose-800 opacity-90";
            } else {
              stateClass = `${style.bg} ${style.border} opacity-35 grayscale-[30%]`;
            }
          } else if (isSelected) {
            stateClass = `${style.bg} ${style.border} ring-4 ring-white scale-[1.01]`;
          } else if (disabled && !isSelected) {
            stateClass = `${style.bg} ${style.border} opacity-50`;
          }

          const count = optionCounts?.[opt.id];

          return (
            <button
              key={opt.id}
              type="button"
              disabled={disabled || isRevealed}
              onClick={() => handleOptionClick(opt.id)}
              className={`group relative flex min-h-[72px] items-center justify-between gap-3 rounded-2xl border-b-4 px-5 py-4 text-left text-white shadow-lg transition-all duration-150 ${stateClass} ${
                disabled || isRevealed ? "cursor-default" : "cursor-pointer active:translate-y-0.5"
              }`}
            >
              <div className="flex items-center gap-3.5">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-black ${style.badge}`}
                >
                  {style.shape}
                </span>
                <span className="text-base font-bold leading-snug sm:text-lg">
                  {opt.text}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {typeof count === "number" ? (
                  <span className="rounded-lg bg-black/30 px-2.5 py-1 text-sm font-black">
                    {count}
                  </span>
                ) : null}

                {isMulti && !isRevealed ? (
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-lg border-2 transition ${
                      isSelected
                        ? "border-white bg-white text-violet-700"
                        : "border-white/70 bg-black/15"
                    }`}
                  >
                    {isSelected ? <Check className="h-4 w-4 stroke-[3]" /> : null}
                  </span>
                ) : null}

                {isRevealed && isCorrectOption ? (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-emerald-600 shadow">
                    <Check className="h-5 w-5 stroke-[3]" />
                  </span>
                ) : null}

                {isRevealed && !isCorrectOption && isSelected ? (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-rose-600 shadow">
                    <X className="h-5 w-5 stroke-[3]" />
                  </span>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>

      {/* Multi-select submit button */}
      {isMulti && !isRevealed && !disabled ? (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={selectedMulti.length === 0}
            onClick={handleConfirmMulti}
            className="inline-flex items-center gap-2 rounded-2xl bg-white px-8 py-3.5 text-base font-extrabold text-violet-900 shadow-xl transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Send className="h-4 w-4" />
            Gửi đáp án ({selectedMulti.length} đã chọn)
          </button>
        </div>
      ) : null}
    </div>
  );
}
