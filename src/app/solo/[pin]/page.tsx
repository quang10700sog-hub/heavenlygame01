"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Home,
  Loader2,
  XCircle,
} from "lucide-react";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { JoinCard } from "@/components/game/JoinCard";
import { QuestionRenderer } from "@/components/question-types/QuestionRenderer";
import { Podium, type RankedPlayer } from "@/components/game/Podium";
import { SoundToggle } from "@/components/ui/SoundToggle";
import { SupabaseSetupBanner } from "@/components/ui/SupabaseSetupBanner";
import { playCorrect, playWrong } from "@/lib/audio/sound";
import type { GradingResult, PlayerQuestion } from "@/lib/game/types";

interface SoloStateResponse {
  joined: boolean;
  session: {
    id: string;
    pin: string;
    mode: "live" | "async";
    status: string;
    quizTitle: string;
    currentQuestionIndex?: number;
    totalQuestions: number;
    revealSeed?: number;
  };
  player?: {
    id: string;
    nickname: string;
    avatar: string;
    score: number;
    streak: number;
    current_question_index: number;
    finished_at: string | null;
  };
  question?: PlayerQuestion | null;
  leaderboard?: RankedPlayer[];
}

export default function SoloPlayPage() {
  const params = useParams<{ pin: string }>();
  const pin = params.pin;
  const isConfigured = getSupabasePublicEnv().isConfigured;

  const [state, setState] = useState<SoloStateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submittedIds, setSubmittedIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<(GradingResult & { isFinished: boolean }) | null>(
    null
  );

  const startedAtRef = useRef<number>(Date.now());

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch(`/api/sessions/${pin}/state`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Không tìm thấy bài tập Solo này.");
        return;
      }
      setState(json);
      setError(null);
    } catch {
      setError("Không thể kết nối máy chủ.");
    }
  }, [pin]);

  useEffect(() => {
    if (!isConfigured) return;
    fetchState();
  }, [isConfigured, fetchState]);

  const currentQuestion = state?.question ?? null;
  const isFinished = Boolean(state?.player?.finished_at) || (!currentQuestion && Boolean(state?.joined));

  const submitAnswer = useCallback(
    async (optionIds: string[]) => {
      if (!currentQuestion || submitting || feedback) return;
      setSubmitting(true);
      setSubmittedIds(optionIds);
      const responseMs = Math.max(100, Date.now() - startedAtRef.current);

      try {
        const res = await fetch(`/api/sessions/${pin}/answer`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            questionId: currentQuestion.id,
            optionIds: optionIds.length > 0 ? optionIds : ["__timeout__"],
            elapsedMs: responseMs,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          if (data.isCorrect || data.pointsAwarded > 0) playCorrect();
          else playWrong();
          setFeedback(data);
        }
      } finally {
        setSubmitting(false);
      }
    },
    [currentQuestion, submitting, feedback, pin]
  );

  // Per-question timer in Solo mode
  useEffect(() => {
    if (!state?.joined || !currentQuestion || feedback || isFinished) return;
    startedAtRef.current = Date.now();
    setElapsedMs(0);

    const limitMs = currentQuestion.time_limit * 1000;
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAtRef.current;
      if (elapsed >= limitMs) {
        window.clearInterval(timer);
        setElapsedMs(limitMs);
        submitAnswer([]);
      } else {
        setElapsedMs(elapsed);
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [state?.joined, currentQuestion, feedback, isFinished, submitAnswer]);

  const handleNextQuestion = async () => {
    setFeedback(null);
    setSubmittedIds([]);
    setElapsedMs(0);
    await fetchState();
  };

  if (!isConfigured) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 px-4 py-12">
        <SupabaseSetupBanner title="Chế độ Solo theo mã PIN cần kết nối Supabase" />
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 px-4 text-white">
        <p className="rounded-2xl bg-rose-500/20 px-6 py-4 text-base font-bold text-rose-200">
          {error}
        </p>
        <Link
          href="/"
          className="rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-violet-950"
        >
          Về trang chủ
        </Link>
      </main>
    );
  }

  if (!state) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 text-white">
        <Loader2 className="h-8 w-8 animate-spin text-amber-300" />
      </main>
    );
  }

  if (!state.joined) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 px-4 py-10 text-white">
        <div className="text-center">
          <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-extrabold text-emerald-300">
            Chế độ Tự luyện / Bài tập Solo
          </span>
          <h1 className="mt-2 text-2xl font-black sm:text-3xl">
            {state.session.quizTitle}
          </h1>
          <p className="mt-1 text-sm text-indigo-200">
            {state.session.totalQuestions} câu hỏi — tự làm theo tốc độ riêng của bạn
          </p>
        </div>
        <JoinCard defaultPin={pin} lockPin onJoined={() => fetchState()} />
      </main>
    );
  }

  const { session, player, leaderboard } = state;
  const displayedScore = feedback?.newTotalScore ?? player?.score ?? 0;
  const displayedStreak = feedback?.newStreak ?? player?.streak ?? 0;
  const remainingSec = currentQuestion
    ? Math.max(0, Math.ceil((currentQuestion.time_limit * 1000 - elapsedMs) / 1000))
    : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 text-white">
      <header className="border-b border-white/10 bg-black/20 px-4 py-3">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">{player?.avatar}</span>
            <div>
              <div className="text-sm font-black">{player?.nickname}</div>
              <div className="text-[11px] font-bold text-emerald-300">
                Solo • PIN {session.pin}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {displayedStreak >= 2 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/30 px-2.5 py-1 text-xs font-extrabold text-orange-200">
                <Flame className="h-3.5 w-3.5 text-orange-400" />
                {displayedStreak}
              </span>
            ) : null}
            <span className="rounded-full bg-amber-400 px-3.5 py-1 font-mono text-sm font-black text-slate-950">
              {displayedScore.toLocaleString("vi-VN")} điểm
            </span>
            <SoundToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6">
        {isFinished && !feedback ? (
          <div className="space-y-6 pt-4">
            <Podium players={leaderboard ?? []} highlightPlayerId={player?.id} />
            <div className="flex justify-center">
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3 text-sm font-black text-violet-950 shadow-lg"
              >
                <Home className="h-4 w-4" />
                Về trang chủ
              </Link>
            </div>
          </div>
        ) : currentQuestion ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between text-xs font-extrabold text-indigo-200">
              <span>
                CÂU {(session.currentQuestionIndex ?? 0) + 1} / {session.totalQuestions}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-black ${
                  remainingSec <= 5 && !feedback
                    ? "animate-pulse bg-rose-500 text-white"
                    : "bg-white/15 text-white"
                }`}
              >
                <Clock className="h-4 w-4" />
                {feedback ? "Đã hoàn thành" : `${remainingSec}s`}
              </span>
            </div>

            {feedback ? (
              <div
                className={`animate-splay-pop flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 shadow-xl ${
                  feedback.isCorrect
                    ? "border-emerald-300/50 bg-emerald-500/25"
                    : "border-rose-300/50 bg-rose-500/25"
                }`}
              >
                <div className="flex items-start gap-3">
                  {feedback.isCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-emerald-300" />
                  ) : (
                    <XCircle className="mt-0.5 h-7 w-7 shrink-0 text-rose-300" />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-black">
                        {feedback.isCorrect ? "Chính xác!" : "Chưa chính xác"}
                      </span>
                      {feedback.pointsAwarded > 0 ? (
                        <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-slate-950">
                          +{feedback.pointsAwarded.toLocaleString("vi-VN")} điểm
                        </span>
                      ) : null}
                    </div>
                    {feedback.explanation ? (
                      <p className="mt-1 text-sm text-indigo-100">
                        {feedback.explanation}
                      </p>
                    ) : null}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-black text-violet-950 shadow-lg hover:bg-violet-50"
                >
                  {feedback.isFinished ? "Xem bảng xếp hạng" : "Câu tiếp theo"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            ) : null}

            <QuestionRenderer
              question={currentQuestion}
              elapsedMs={elapsedMs}
              revealSeed={(session.revealSeed ?? 1) + (session.currentQuestionIndex ?? 0)}
              disabled={submitting || Boolean(feedback)}
              submittedOptionIds={submittedIds}
              correctOptionIds={feedback ? feedback.correctOptionIds : null}
              onSubmit={submitAnswer}
            />
          </div>
        ) : null}
      </main>
    </div>
  );
}
