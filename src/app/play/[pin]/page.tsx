"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Flame,
  Home,
  Loader2,
  Sparkles,
  XCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { JoinCard } from "@/components/game/JoinCard";
import { QuestionRenderer } from "@/components/question-types/QuestionRenderer";
import { LeaderboardView } from "@/components/game/LeaderboardView";
import { Podium, type RankedPlayer } from "@/components/game/Podium";
import { SoundToggle } from "@/components/ui/SoundToggle";
import { SupabaseSetupBanner } from "@/components/ui/SupabaseSetupBanner";
import { playCorrect, playWrong } from "@/lib/audio/sound";
import type { PlayerQuestion, SessionStatus } from "@/lib/game/types";

interface PlayerStateResponse {
  joined: boolean;
  serverNow?: string;
  session: {
    id: string;
    pin: string;
    mode: "live" | "async";
    status: SessionStatus;
    quizTitle: string;
    currentQuestionIndex?: number;
    totalQuestions: number;
    questionStartedAt?: string | null;
    revealSeed?: number;
    settings?: { showQuestionsOnPlayerDevice?: boolean };
  };
  player?: {
    id: string;
    nickname: string;
    avatar: string;
    score: number;
    streak: number;
    rank: number | null;
  };
  question?: PlayerQuestion | null;
  myAnswer?: {
    submitted: boolean;
    selectedOptionIds: string[];
    isCorrect: boolean | null;
    pointsAwarded: number | null;
    tilesRemaining: number | null;
  } | null;
  revealData?: {
    correctOptionIds: string[];
    explanation: string;
  } | null;
  leaderboard?: RankedPlayer[];
}

interface RoomSyncBroadcast {
  serverNow?: string;
  status: SessionStatus;
  currentQuestionIndex: number;
  totalQuestions: number;
  questionStartedAt: string | null;
  revealSeed: number;
  settings: { showQuestionsOnPlayerDevice?: boolean };
  question: PlayerQuestion | null;
  revealData: { correctOptionIds: string[]; explanation: string } | null;
  leaderboard: RankedPlayer[];
}

export default function PlayLivePage() {
  const params = useParams<{ pin: string }>();
  const router = useRouter();
  const pin = params.pin;
  const isConfigured = getSupabasePublicEnv().isConfigured;

  const [state, setState] = useState<PlayerStateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [localSelected, setLocalSelected] = useState<string[]>([]);
  const [elapsedMs, setElapsedMs] = useState(0);

  const playedRevealSoundRef = useRef<string | null>(null);
  const jitterTimeoutRef = useRef<number | null>(null);
  const clockOffsetRef = useRef<number>(0);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch(`/api/sessions/${pin}/state`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Không tìm thấy phòng chơi.");
        return;
      }
      if (json.session?.mode === "async") {
        router.replace(`/solo/${pin}`);
        return;
      }
      if (json.serverNow) {
        clockOffsetRef.current = Date.now() - new Date(json.serverNow).getTime();
      }
      setState(json);
      setError(null);
    } catch {
      setError("Không thể kết nối đến máy chủ.");
    }
  }, [pin, router]);

  /**
   * 200+ Player Zero-Stampede Sync:
   * Receives full sanitized question/reveal/leaderboard directly from Host WebSocket Broadcast
   * with ZERO polling loop and ZERO simultaneous API thundering herd.
   */
  useEffect(() => {
    if (!isConfigured) return;
    fetchState();

    const supabase = createClient();
    const channel = supabase
      .channel(`room:${pin}`, { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "room_sync" }, ({ payload }) => {
        const sync = payload as RoomSyncBroadcast;
        if (!sync) return;
        if (sync.serverNow) {
          clockOffsetRef.current =
            Date.now() - new Date(sync.serverNow).getTime();
        }

        setState((prev) => {
          if (!prev || !prev.joined) return prev;
          const isNewQuestion =
            prev.session.currentQuestionIndex !== sync.currentQuestionIndex;
          return {
            ...prev,
            session: {
              ...prev.session,
              status: sync.status,
              currentQuestionIndex: sync.currentQuestionIndex,
              totalQuestions: sync.totalQuestions,
              questionStartedAt: sync.questionStartedAt,
              revealSeed: sync.revealSeed,
              settings: sync.settings,
            },
            question: sync.question,
            revealData: sync.revealData,
            leaderboard:
              sync.leaderboard.length > 0 ? sync.leaderboard : prev.leaderboard,
            myAnswer: isNewQuestion ? null : prev.myAnswer,
          };
        });

        // On question_reveal, jitter-fetch player's personal graded points (300-1800ms)
        // so 200+ players spread smoothly instead of hitting the server in 1ms.
        if (sync.status === "question_reveal") {
          if (jitterTimeoutRef.current) {
            window.clearTimeout(jitterTimeoutRef.current);
          }
          const jitterMs = 300 + Math.floor(Math.random() * 1500);
          jitterTimeoutRef.current = window.setTimeout(() => {
            fetchState();
          }, jitterMs);
        }
      })
      .subscribe();

    // Very gentle safety-net sync (25s) only in case mobile OS sleeps WebSocket
    const safetySync = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchState();
      }
    }, 25000);

    return () => {
      if (jitterTimeoutRef.current) {
        window.clearTimeout(jitterTimeoutRef.current);
      }
      window.clearInterval(safetySync);
      supabase.removeChannel(channel);
    };
  }, [isConfigured, pin, fetchState]);

  const questionId = state?.question?.id;
  useEffect(() => {
    setLocalSelected([]);
  }, [questionId]);

  const status = state?.session.status;
  const startedAt = state?.session.questionStartedAt;
  const timeLimit = state?.question?.time_limit ?? 20;

  useEffect(() => {
    if (status !== "question_active" || !startedAt) {
      setElapsedMs(0);
      return;
    }
    const startMs = new Date(startedAt).getTime();
    const computeElapsed = () =>
      Math.max(0, Date.now() - clockOffsetRef.current - startMs);
    setElapsedMs(computeElapsed());
    const timer = window.setInterval(() => {
      setElapsedMs(computeElapsed());
    }, 100);
    return () => window.clearInterval(timer);
  }, [status, startedAt]);

  // Determine immediate correctness on reveal even before jitter fetch finishes
  const revealedCorrectIds = state?.revealData?.correctOptionIds ?? null;
  const pickedIds =
    state?.myAnswer?.selectedOptionIds?.length
      ? state.myAnswer.selectedOptionIds
      : localSelected;

  const computedIsCorrect =
    state?.myAnswer?.isCorrect !== null && state?.myAnswer?.isCorrect !== undefined
      ? state.myAnswer.isCorrect
      : revealedCorrectIds && pickedIds.length > 0
      ? revealedCorrectIds.length === pickedIds.length &&
        pickedIds.every((id) => revealedCorrectIds.includes(id))
      : false;

  useEffect(() => {
    if (status === "question_reveal" && questionId && revealedCorrectIds) {
      if (playedRevealSoundRef.current !== questionId) {
        playedRevealSoundRef.current = questionId;
        if (computedIsCorrect) playCorrect();
        else playWrong();
      }
    }
  }, [status, questionId, revealedCorrectIds, computedIsCorrect]);

  const handleSubmit = async (optionIds: string[]) => {
    if (!state?.question || submitting) return;
    setSubmitting(true);
    setLocalSelected(optionIds);
    try {
      const res = await fetch(`/api/sessions/${pin}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: state.question.id,
          optionIds,
          elapsedMs,
        }),
      });
      if (res.ok) {
        setState((prev) =>
          prev
            ? {
                ...prev,
                myAnswer: {
                  submitted: true,
                  selectedOptionIds: optionIds,
                  isCorrect: null,
                  pointsAwarded: null,
                  tilesRemaining: null,
                },
              }
            : prev
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!isConfigured) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 px-4 py-12">
        <SupabaseSetupBanner title="Phòng chơi Live cần kết nối Supabase" />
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
          <p className="text-xs font-bold tracking-widest text-amber-300 uppercase">
            Phòng Live S_Play
          </p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">
            {state.session.quizTitle}
          </h1>
        </div>
        <JoinCard defaultPin={pin} lockPin onJoined={() => fetchState()} />
      </main>
    );
  }

  const { session, player, question, myAnswer, revealData, leaderboard } = state;
  const remainingSec = Math.max(0, Math.ceil((timeLimit * 1000 - elapsedMs) / 1000));
  const alreadySubmitted = Boolean(myAnswer?.submitted) || localSelected.length > 0;
  const showQuestionOnDevice =
    session.settings?.showQuestionsOnPlayerDevice ?? true;

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 text-white">
      {/* Player HUD (no BGM on player phone to avoid echo in meeting rooms) */}
      <header className="border-b border-white/10 bg-black/20 px-4 py-3">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">{player?.avatar}</span>
            <div>
              <div className="text-sm font-black">{player?.nickname}</div>
              <div className="text-[11px] font-bold text-indigo-200">
                PIN {session.pin}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {player && player.streak >= 2 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/30 px-2.5 py-1 text-xs font-extrabold text-orange-200">
                <Flame className="h-3.5 w-3.5 text-orange-400" />
                {player.streak}
              </span>
            ) : null}
            <span className="rounded-full bg-amber-400 px-3.5 py-1 font-mono text-sm font-black text-slate-950">
              {(player?.score ?? 0).toLocaleString("vi-VN")} điểm
            </span>
            <SoundToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6">
        {session.status === "lobby" ? (
          <div className="mt-14 flex flex-col items-center space-y-5 text-center">
            <div className="animate-splay-float text-7xl">{player?.avatar}</div>
            <h2 className="text-3xl font-black text-white">
              Bạn đã vào phòng!
            </h2>
            <p className="max-w-md text-sm text-indigo-200">
              Hãy nhìn tên của bạn trên màn hình chiếu và chờ Host bấm{" "}
              <strong className="text-amber-300">Bắt đầu</strong> nhé.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-bold text-indigo-100">
              <Sparkles className="h-4 w-4 text-amber-300" />
              {session.quizTitle} ({session.totalQuestions} câu)
            </div>
          </div>
        ) : null}

        {session.status === "question_intro" ? (
          <div className="mt-20 flex flex-col items-center space-y-4 text-center">
            <span className="rounded-full bg-amber-400/20 px-4 py-1 text-sm font-black text-amber-300">
              CÂU {(session.currentQuestionIndex ?? 0) + 1} / {session.totalQuestions}
            </span>
            <h2 className="text-3xl font-black">Tập trung nào!</h2>
            <Loader2 className="h-12 w-12 animate-spin text-amber-300" />
          </div>
        ) : null}

        {session.status === "question_active" && question ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between text-xs font-extrabold text-indigo-200">
              <span>
                CÂU {(session.currentQuestionIndex ?? 0) + 1} / {session.totalQuestions}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-black ${
                  remainingSec <= 5
                    ? "animate-pulse bg-rose-500 text-white"
                    : "bg-white/15 text-white"
                }`}
              >
                <Clock className="h-4 w-4" />
                {remainingSec}s
              </span>
            </div>

            {alreadySubmitted ? (
              <div className="animate-splay-pop rounded-3xl border border-white/20 bg-white/10 p-10 text-center backdrop-blur">
                <Sparkles className="mx-auto h-12 w-12 text-amber-300" />
                <h2 className="mt-4 text-2xl font-black text-white">
                  Đã ghi nhận đáp án!
                </h2>
                <p className="mt-2 text-sm text-indigo-200">
                  Đang chờ đồng nghiệp hoàn thành để công bố kết quả...
                </p>
              </div>
            ) : (
              <QuestionRenderer
                question={question}
                elapsedMs={elapsedMs}
                revealSeed={session.revealSeed ?? 1}
                disabled={submitting}
                submittedOptionIds={localSelected}
                correctOptionIds={null}
                hideQuestionPrompt={!showQuestionOnDevice}
                onSubmit={handleSubmit}
              />
            )}
          </div>
        ) : null}

        {session.status === "question_reveal" && question ? (
          <div className="space-y-5">
            <div
              className={`animate-splay-pop rounded-3xl border p-6 text-center shadow-xl ${
                computedIsCorrect
                  ? "border-emerald-300/60 bg-emerald-500/25"
                  : "border-rose-300/60 bg-rose-500/25"
              }`}
            >
              {computedIsCorrect ? (
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-300" />
              ) : (
                <XCircle className="mx-auto h-12 w-12 text-rose-300" />
              )}
              <h2 className="mt-2 text-2xl font-black text-white">
                {computedIsCorrect
                  ? "Chính xác!"
                  : alreadySubmitted
                  ? "Tiếc quá, chưa đúng rồi!"
                  : "Hết giờ!"}
              </h2>
              {myAnswer && (myAnswer.pointsAwarded ?? 0) > 0 ? (
                <p className="mt-1 text-lg font-black text-amber-300">
                  +{(myAnswer.pointsAwarded ?? 0).toLocaleString("vi-VN")} điểm
                </p>
              ) : null}
              {revealData?.explanation ? (
                <p className="mx-auto mt-3 max-w-xl text-sm text-indigo-100">
                  {revealData.explanation}
                </p>
              ) : null}
            </div>

            <QuestionRenderer
              question={question}
              elapsedMs={timeLimit * 1000}
              revealSeed={session.revealSeed ?? 1}
              disabled={true}
              submittedOptionIds={pickedIds}
              correctOptionIds={revealData?.correctOptionIds ?? []}
              onSubmit={() => {}}
            />
          </div>
        ) : null}

        {session.status === "leaderboard" ? (
          <div className="space-y-4 pt-4">
            <LeaderboardView
              players={leaderboard ?? []}
              highlightPlayerId={player?.id}
            />
            <p className="text-center text-xs text-indigo-300">
              Chờ Host chuyển sang câu tiếp theo...
            </p>
          </div>
        ) : null}

        {session.status === "finished" ? (
          <div className="space-y-6 pt-4">
            <Podium
              players={leaderboard ?? []}
              highlightPlayerId={player?.id}
            />
            <div className="flex justify-center">
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3 text-sm font-black text-violet-950 shadow-lg"
              >
                <Home className="h-4 w-4" />
                Chơi phòng khác
              </Link>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
