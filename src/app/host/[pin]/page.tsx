"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowRight,
  BarChart3,
  Check,
  Clock,
  ClipboardCopy,
  Eye,
  Play,
  SkipForward,
  Trophy,
  UserX,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { toPlayerQuestion } from "@/lib/game/schemas";
import { QuestionRenderer } from "@/components/question-types/QuestionRenderer";
import { LeaderboardView } from "@/components/game/LeaderboardView";
import { Podium } from "@/components/game/Podium";
import { SoundToggle } from "@/components/ui/SoundToggle";
import { MusicControl } from "@/components/ui/MusicControl";
import { SupabaseSetupBanner } from "@/components/ui/SupabaseSetupBanner";
import { playCountdownTick } from "@/lib/audio/sound";
import type { BgmPhase } from "@/lib/audio/bgm";
import type { CompanySettings } from "@/lib/company/settings";
import type { QuestionRecord, SessionStatus } from "@/lib/game/types";

interface HostStatePayload {
  serverNow: string;
  session: {
    id: string;
    pin: string;
    mode: "live" | "async";
    status: SessionStatus;
    currentQuestionIndex: number;
    totalQuestions: number;
    questionStartedAt: string | null;
    revealSeed: number;
    settings: { showQuestionsOnPlayerDevice?: boolean };
    quizTitle: string;
    quizId: string;
  };
  currentQuestion: QuestionRecord | null;
  players: Array<{
    id: string;
    nickname: string;
    avatar: string;
    score: number;
    streak: number;
  }>;
  answeredCount: number;
  optionCounts: Record<string, number>;
  correctCount: number;
}

export default function HostLivePage() {
  const params = useParams<{ pin: string }>();
  const pin = params.pin;
  const isConfigured = getSupabasePublicEnv().isConfigured;

  const [data, setData] = useState<HostStatePayload | null>(null);
  const [company, setCompany] = useState<CompanySettings | null>(null);
  const [joinUrl, setJoinUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const [elapsedMs, setElapsedMs] = useState(0);

  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(
    null
  );
  const autoRevealedRef = useRef<string | null>(null);
  const clockOffsetRef = useRef<number>(0);

  useEffect(() => {
    setJoinUrl(`${window.location.origin}/play/${pin}`);
    fetch("/api/company/settings")
      .then((r) => r.json())
      .then((json) => {
        if (json.settings) setCompany(json.settings);
      })
      .catch(() => {});
  }, [pin]);

  /**
   * High-scale broadcast packet: pushes sanitized question + reveal + top10 directly
   * over WebSocket so 200-500 players update instantaneously with ZERO API stampede.
   */
  const broadcastRoomSync = useCallback((fresh: HostStatePayload) => {
    const q = fresh.currentQuestion;
    const isReveal = fresh.session.status === "question_reveal";
    const cfg = (q?.config ?? {}) as {
      options?: Array<{ id: string; isCorrect: boolean }>;
    };

    channelRef.current?.send({
      type: "broadcast",
      event: "room_sync",
      payload: {
        serverNow: fresh.serverNow || new Date(Date.now() - clockOffsetRef.current).toISOString(),
        status: fresh.session.status,
        currentQuestionIndex: fresh.session.currentQuestionIndex,
        totalQuestions: fresh.session.totalQuestions,
        questionStartedAt: fresh.session.questionStartedAt,
        revealSeed: fresh.session.revealSeed,
        settings: fresh.session.settings,
        question: q ? toPlayerQuestion(q) : null,
        revealData:
          isReveal && q
            ? {
                correctOptionIds: (cfg.options ?? [])
                  .filter((o) => o.isCorrect)
                  .map((o) => o.id),
                explanation: q.explanation,
              }
            : null,
        leaderboard:
          fresh.session.status === "leaderboard" ||
          fresh.session.status === "finished"
            ? fresh.players.slice(0, 15)
            : [],
      },
    });
  }, []);

  const fetchHostState = useCallback(async (): Promise<HostStatePayload | null> => {
    try {
      const res = await fetch(`/api/sessions/${pin}/host`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Không thể tải trạng thái phòng.");
        return null;
      }
      if (json.serverNow) {
        clockOffsetRef.current = Date.now() - new Date(json.serverNow).getTime();
      }
      setData(json);
      setError(null);
      return json;
    } catch {
      setError("Mất kết nối máy chủ.");
      return null;
    }
  }, [pin]);

  const runAction = useCallback(
    async (
      action: string,
      extra?: { playerId?: string; showQuestionsOnPlayerDevice?: boolean }
    ) => {
      setBusy(true);
      try {
        const res = await fetch(`/api/sessions/${pin}/host`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, ...extra }),
        });
        if (res.ok) {
          const fresh = await fetchHostState();
          if (fresh && action !== "kick_player") {
            broadcastRoomSync(fresh);
          }
        }
      } finally {
        setBusy(false);
      }
    },
    [pin, fetchHostState, broadcastRoomSync]
  );

  // Connect Host Realtime channel once on mount
  useEffect(() => {
    if (!isConfigured) return;
    fetchHostState();

    const supabase = createClient();
    const channel = supabase
      .channel(`room:${pin}`, { config: { broadcast: { self: false } } })
      .subscribe();

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [isConfigured, pin, fetchHostState]);

  const status = data?.session.status;
  const currentQIndex = data?.session.currentQuestionIndex ?? 0;

  // Poll Host state ONLY while waiting for joins (lobby) or live answers (question_active)
  useEffect(() => {
    if (!isConfigured) return;
    if (status !== "lobby" && status !== "question_active") return;

    const poll = window.setInterval(() => {
      fetchHostState();
    }, 2500);

    return () => window.clearInterval(poll);
  }, [isConfigured, status, fetchHostState]);

  useEffect(() => {
    if (status !== "question_intro") return;
    setCountdown(3);
    playCountdownTick(false);

    const t1 = window.setTimeout(() => {
      setCountdown(2);
      playCountdownTick(false);
    }, 1000);
    const t2 = window.setTimeout(() => {
      setCountdown(1);
      playCountdownTick(false);
    }, 2000);
    const t3 = window.setTimeout(() => {
      playCountdownTick(true);
      runAction("activate_question");
    }, 3000);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [status, currentQIndex, runAction]);

  const startedAt = data?.session.questionStartedAt;
  const activeQuestion = data?.currentQuestion;
  const totalPlayers = data?.players.length ?? 0;
  const answeredCount = data?.answeredCount ?? 0;

  useEffect(() => {
    if (status !== "question_active" || !startedAt || !activeQuestion) {
      setElapsedMs(0);
      return;
    }

    const startMs = new Date(startedAt).getTime();
    const limitMs = activeQuestion.time_limit * 1000;
    const roundKey = `${activeQuestion.id}-${startedAt}`;

    const computeElapsed = () =>
      Math.max(0, Date.now() - clockOffsetRef.current - startMs);

    setElapsedMs(computeElapsed());

    const interval = window.setInterval(() => {
      const elapsed = computeElapsed();
      setElapsedMs(elapsed);

      if (elapsed >= limitMs && autoRevealedRef.current !== roundKey) {
        autoRevealedRef.current = roundKey;
        runAction("reveal_answer");
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [status, startedAt, activeQuestion, runAction]);

  useEffect(() => {
    if (
      status === "question_active" &&
      activeQuestion &&
      startedAt &&
      totalPlayers > 0 &&
      answeredCount >= totalPlayers
    ) {
      const roundKey = `${activeQuestion.id}-${startedAt}`;
      if (autoRevealedRef.current !== roundKey) {
        autoRevealedRef.current = roundKey;
        const timer = window.setTimeout(() => runAction("reveal_answer"), 600);
        return () => window.clearTimeout(timer);
      }
    }
  }, [status, activeQuestion, startedAt, totalPlayers, answeredCount, runAction]);

  const playerViewQuestion = useMemo(
    () => (activeQuestion ? toPlayerQuestion(activeQuestion) : null),
    [activeQuestion]
  );

  const correctOptionIds = useMemo(() => {
    if (!activeQuestion) return [];
    const cfg = activeQuestion.config as {
      options?: Array<{ id: string; isCorrect: boolean }>;
    };
    return (cfg.options ?? []).filter((o) => o.isCorrect).map((o) => o.id);
  }, [activeQuestion]);

  if (!isConfigured) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 px-4 py-12">
        <SupabaseSetupBanner title="Phòng Live Host cần kết nối Supabase" />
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
          href="/dashboard"
          className="rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-violet-950"
        >
          Về Host Studio
        </Link>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 text-white">
        <p className="animate-pulse text-lg font-bold">Đang mở phòng điều khiển...</p>
      </main>
    );
  }

  const { session, players, optionCounts } = data;
  const remainingSec = activeQuestion
    ? Math.max(0, Math.ceil((activeQuestion.time_limit * 1000 - elapsedMs) / 1000))
    : 0;

  const bgmPhase: BgmPhase =
    session.status === "lobby"
      ? "lobby"
      : session.status === "question_active"
      ? "question"
      : session.status === "question_reveal" || session.status === "leaderboard"
      ? "reveal"
      : session.status === "finished"
      ? "podium"
      : "off";

  const copyJoinLink = () => {
    navigator.clipboard?.writeText(joinUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 text-white">
      {/* Top Bar with Branding & Kahoot BGM Control */}
      <header className="border-b border-white/10 bg-black/25 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-3">
            {company?.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={company.logo_url}
                alt={company.company_name}
                className="h-8 max-w-[110px] rounded-lg bg-white/95 object-contain p-1"
              />
            ) : null}
            <span className="rounded-xl bg-amber-400 px-3 py-1 font-mono text-base font-black tracking-widest text-slate-950">
              PIN {session.pin}
            </span>
            <h1 className="line-clamp-1 text-sm font-extrabold text-white sm:text-base">
              {session.quizTitle}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold">
              <Users className="h-3.5 w-3.5 text-amber-300" />
              {players.length} người chơi
            </span>
            <MusicControl
              phase={bgmPhase}
              urgent={session.status === "question_active" && remainingSec <= 5}
              customLobbyUrl={company?.custom_lobby_bgm_url}
              defaultTheme={company?.default_bgm_theme}
            />
            <SoundToggle />
            <a
              href="/dashboard"
              className="rounded-full border border-white/20 px-3 py-1.5 text-xs font-bold text-indigo-100 hover:bg-white/10"
            >
              Thoát
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        {/* LOBBY WITH QR CODE */}
        {session.status === "lobby" ? (
          <div className="space-y-8">
            <div className="mx-auto grid max-w-4xl grid-cols-1 items-center gap-6 rounded-3xl border border-white/20 bg-white/10 p-6 shadow-2xl backdrop-blur md:grid-cols-12 sm:p-8">
              <div className="space-y-4 text-center md:col-span-7 md:text-left">
                {company?.company_name ? (
                  <p className="text-xs font-extrabold tracking-widest text-amber-300 uppercase">
                    {company.company_name}
                  </p>
                ) : null}
                <p className="text-sm font-bold text-indigo-200">
                  Quét mã QR hoặc nhập mã PIN 6 số để tham gia:
                </p>
                <div className="font-mono text-6xl font-black tracking-[0.2em] text-amber-300 sm:text-7xl">
                  {session.pin}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5 md:justify-start">
                  <button
                    type="button"
                    onClick={copyJoinLink}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/20"
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-emerald-300" />
                    ) : (
                      <ClipboardCopy className="h-4 w-4" />
                    )}
                    {copied ? "Đã sao chép link!" : "Sao chép link tham gia"}
                  </button>

                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-black/20 px-3.5 py-2 text-xs font-semibold text-indigo-100">
                    <input
                      type="checkbox"
                      checked={session.settings?.showQuestionsOnPlayerDevice ?? true}
                      onChange={(e) =>
                        runAction("update_settings", {
                          showQuestionsOnPlayerDevice: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-amber-400"
                    />
                    Hiện câu hỏi trên máy người chơi
                  </label>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runAction("start_game")}
                    className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-8 py-4 text-lg font-black text-slate-950 shadow-2xl transition hover:brightness-110 disabled:opacity-50"
                  >
                    <Play className="h-6 w-6 fill-slate-950" />
                    Bắt đầu ngay ({session.totalQuestions} câu)
                  </button>
                </div>
              </div>

              {/* QR Code Card */}
              <div className="flex flex-col items-center justify-center md:col-span-5">
                <div className="rounded-3xl bg-white p-4 shadow-2xl">
                  {joinUrl ? (
                    <QRCodeSVG
                      value={joinUrl}
                      size={200}
                      level="M"
                      includeMargin={false}
                      fgColor="#1e1b4b"
                    />
                  ) : (
                    <div className="h-[200px] w-[200px] animate-pulse rounded-xl bg-slate-100" />
                  )}
                </div>
                <p className="mt-2.5 text-xs font-bold text-indigo-200">
                  Mở camera điện thoại quét để vào thẳng phòng
                </p>
              </div>
            </div>

            {/* Joined Players */}
            <div className="space-y-3">
              <h2 className="text-center text-sm font-bold tracking-wider text-indigo-200 uppercase">
                Người chơi trong phòng chờ ({players.length})
              </h2>
              {players.length === 0 ? (
                <p className="text-center text-sm text-indigo-300">
                  Đang chờ đồng nghiệp quét QR hoặc nhập mã PIN{" "}
                  <strong>{session.pin}</strong>...
                </p>
              ) : (
                <div className="flex flex-wrap justify-center gap-2.5">
                  {players.slice(0, 60).map((p) => (
                    <div
                      key={p.id}
                      className="group animate-splay-pop flex items-center gap-2 rounded-2xl border border-white/20 bg-white/15 px-3.5 py-2 text-sm font-extrabold text-white shadow backdrop-blur"
                    >
                      <span className="text-xl">{p.avatar}</span>
                      <span>{p.nickname}</span>
                      <button
                        type="button"
                        onClick={() => runAction("kick_player", { playerId: p.id })}
                        title="Mời ra khỏi phòng"
                        className="ml-0.5 rounded-lg p-1 text-rose-300 opacity-0 transition hover:bg-rose-500/30 group-hover:opacity-100"
                      >
                        <UserX className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  {players.length > 60 ? (
                    <div className="flex items-center rounded-2xl bg-amber-400/20 px-4 py-2 text-sm font-black text-amber-200">
                      +{players.length - 60} người chơi khác đã sẵn sàng!
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        ) : null}

        {/* COUNTDOWN INTRO */}
        {session.status === "question_intro" ? (
          <div className="flex min-h-[60vh] flex-col items-center justify-center space-y-6 text-center">
            <span className="rounded-full bg-white/15 px-4 py-1.5 text-sm font-extrabold text-amber-300">
              CÂU {session.currentQuestionIndex + 1} / {session.totalQuestions}
            </span>
            <h2 className="max-w-2xl text-3xl font-black text-white sm:text-4xl">
              Chuẩn bị sẵn sàng!
            </h2>
            <div className="flex h-36 w-36 items-center justify-center rounded-full border-8 border-amber-400 bg-white/10 text-7xl font-black text-amber-300 shadow-2xl">
              {countdown}
            </div>
          </div>
        ) : null}

        {/* ACTIVE OR REVEAL QUESTION */}
        {(session.status === "question_active" ||
          session.status === "question_reveal") &&
        playerViewQuestion ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/10 px-5 py-3 backdrop-blur">
              <span className="text-sm font-black text-indigo-100">
                CÂU {session.currentQuestionIndex + 1} / {session.totalQuestions}
              </span>

              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-3.5 py-1 text-sm font-extrabold text-emerald-300">
                  <Users className="h-4 w-4" />
                  {answeredCount}/{players.length} đã trả lời
                </span>

                {session.status === "question_active" ? (
                  <>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-sm font-black ${
                        remainingSec <= 5
                          ? "animate-pulse bg-rose-500 text-white"
                          : "bg-amber-400 text-slate-950"
                      }`}
                    >
                      <Clock className="h-4 w-4" />
                      {remainingSec}s
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => runAction("reveal_answer")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-black text-violet-950 hover:bg-violet-50"
                    >
                      <Eye className="h-4 w-4" />
                      Công bố ngay
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        session.currentQuestionIndex + 1 >= session.totalQuestions
                          ? "finish"
                          : "show_leaderboard"
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2 text-xs font-black text-slate-950 shadow-lg hover:bg-amber-300"
                  >
                    {session.currentQuestionIndex + 1 >= session.totalQuestions ? (
                      <>
                        <Trophy className="h-4 w-4" />
                        Vinh danh Top 3
                      </>
                    ) : (
                      <>
                        Bảng xếp hạng
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {session.status === "question_reveal" && activeQuestion?.explanation ? (
              <div className="rounded-2xl border border-emerald-300/40 bg-emerald-500/20 px-5 py-3.5 text-sm font-medium text-emerald-100">
                <strong className="font-extrabold text-white">Giải thích: </strong>
                {activeQuestion.explanation}
              </div>
            ) : null}

            <QuestionRenderer
              question={playerViewQuestion}
              elapsedMs={elapsedMs}
              revealSeed={session.revealSeed}
              disabled={true}
              submittedOptionIds={[]}
              correctOptionIds={
                session.status === "question_reveal" ? correctOptionIds : null
              }
              optionCounts={
                session.status === "question_reveal" ? optionCounts : undefined
              }
              onSubmit={() => {}}
            />
          </div>
        ) : null}

        {/* LEADERBOARD BETWEEN ROUNDS */}
        {session.status === "leaderboard" ? (
          <div className="space-y-6">
            <LeaderboardView
              players={players}
              title={`Bảng xếp hạng sau Câu ${session.currentQuestionIndex + 1}`}
            />
            <div className="flex justify-center">
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction("next_question")}
                className="inline-flex items-center gap-2 rounded-2xl bg-amber-400 px-8 py-4 text-base font-black text-slate-950 shadow-xl hover:bg-amber-300 disabled:opacity-50"
              >
                <SkipForward className="h-5 w-5" />
                Câu tiếp theo ({session.currentQuestionIndex + 2}/{session.totalQuestions})
              </button>
            </div>
          </div>
        ) : null}

        {/* FINISHED PODIUM */}
        {session.status === "finished" ? (
          <div className="space-y-8">
            <Podium players={players} />
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href={`/dashboard/reports/${session.id}`}
                className="inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-black text-violet-950 shadow-lg hover:bg-violet-50"
              >
                <BarChart3 className="h-4 w-4" />
                Xem &amp; Xuất báo cáo Excel
              </Link>
              <a
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-bold text-white hover:bg-white/20"
              >
                Về Host Studio
              </a>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
