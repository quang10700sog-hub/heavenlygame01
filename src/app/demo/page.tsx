"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Home,
  Play,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { QuestionRenderer } from "@/components/question-types/QuestionRenderer";
import { Podium, type RankedPlayer } from "@/components/game/Podium";
import { SoundToggle } from "@/components/ui/SoundToggle";
import { MusicControl } from "@/components/ui/MusicControl";
import type { BgmPhase } from "@/lib/audio/bgm";
import { DEMO_QUIZ } from "@/lib/game/sample-quiz";
import { toPlayerQuestion } from "@/lib/game/schemas";
import { gradeAnswer, type GradeAnswerOutput } from "@/lib/game/scoring";
import { playCorrect, playWrong } from "@/lib/audio/sound";
import { AVATAR_CHOICES } from "@/lib/game/types";

type DemoStage = "intro" | "playing" | "feedback" | "finished";

const BOT_PLAYERS = [
  { id: "bot-1", nickname: "Linh Chi", avatar: "🦄", basePerQ: 820 },
  { id: "bot-2", nickname: "Tuấn Kiệt", avatar: "🚀", basePerQ: 710 },
  { id: "bot-3", nickname: "Bảo Ngọc", avatar: "🐼", basePerQ: 640 },
];

export default function DemoPlayPage() {
  const [stage, setStage] = useState<DemoStage>("intro");
  const [nickname, setNickname] = useState("Người chơi");
  const [avatar, setAvatar] = useState<string>(AVATAR_CHOICES[0]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctTotal, setCorrectTotal] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [seed, setSeed] = useState(2026);
  const [submittedIds, setSubmittedIds] = useState<string[]>([]);
  const [lastResult, setLastResult] = useState<GradeAnswerOutput | null>(null);

  const startedAtRef = useRef<number>(0);
  const question = DEMO_QUIZ.questions[currentIndex];
  const playerQuestion = useMemo(
    () => (question ? toPlayerQuestion(question) : null),
    [question]
  );

  // Active question timer
  useEffect(() => {
    if (stage !== "playing" || !question) return;
    startedAtRef.current = Date.now();
    setElapsedMs(0);

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAtRef.current;
      if (elapsed >= question.time_limit * 1000) {
        window.clearInterval(timer);
        setElapsedMs(question.time_limit * 1000);
        // Time out -> auto grade empty answer
        const graded = gradeAnswer({
          question,
          selectedOptionIds: [],
          responseTimeMs: question.time_limit * 1000,
          currentStreak: streak,
        });
        playWrong();
        setStreak(0);
        setSubmittedIds([]);
        setLastResult(graded);
        setStage("feedback");
      } else {
        setElapsedMs(elapsed);
      }
    }, 100);

    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, currentIndex]);

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentIndex(0);
    setScore(0);
    setStreak(0);
    setCorrectTotal(0);
    setSubmittedIds([]);
    setLastResult(null);
    setSeed(Math.floor(Math.random() * 99999) + 1);
    setStage("playing");
  };

  const handleSubmit = (optionIds: string[]) => {
    if (stage !== "playing" || !question) return;
    const responseTimeMs = Math.max(100, Date.now() - startedAtRef.current);
    const graded = gradeAnswer({
      question,
      selectedOptionIds: optionIds,
      responseTimeMs,
      currentStreak: streak,
    });

    if (graded.isCorrect || graded.pointsAwarded > 0) {
      playCorrect();
    } else {
      playWrong();
    }

    setSubmittedIds(optionIds);
    setLastResult(graded);
    setScore((prev) => prev + graded.pointsAwarded);
    setStreak(graded.newStreak);
    if (graded.isCorrect) setCorrectTotal((prev) => prev + 1);
    setStage("feedback");
  };

  const handleNext = () => {
    if (currentIndex + 1 >= DEMO_QUIZ.questions.length) {
      setStage("finished");
    } else {
      setCurrentIndex((prev) => prev + 1);
      setSubmittedIds([]);
      setLastResult(null);
      setSeed(Math.floor(Math.random() * 99999) + 1);
      setStage("playing");
    }
  };

  const remainingSec = question
    ? Math.max(0, Math.ceil((question.time_limit * 1000 - elapsedMs) / 1000))
    : 0;

  const progressPct = question
    ? Math.max(0, Math.min(100, 100 - (elapsedMs / (question.time_limit * 1000)) * 100))
    : 0;

  const finalRanking: RankedPlayer[] = useMemo(() => {
    const qCount = DEMO_QUIZ.questions.length;
    const all: RankedPlayer[] = [
      {
        id: "me",
        nickname: nickname.trim() || "Bạn",
        avatar,
        score,
        streak,
      },
      ...BOT_PLAYERS.map((b) => ({
        id: b.id,
        nickname: b.nickname,
        avatar: b.avatar,
        score: b.basePerQ * qCount,
        streak: 2,
      })),
    ];
    return all.sort((a, b) => b.score - a.score);
  }, [nickname, avatar, score, streak]);

  const bgmPhase: BgmPhase =
    stage === "intro"
      ? "lobby"
      : stage === "playing"
      ? "question"
      : stage === "feedback"
      ? "reveal"
      : "podium";

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 text-white">
      {/* Top HUD */}
      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white backdrop-blur transition hover:bg-white/20"
        >
          <Home className="h-4 w-4" />
          Trang chủ
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {stage !== "intro" ? (
            <div className="flex items-center gap-3 rounded-full bg-white/10 px-4 py-1.5 text-xs font-extrabold backdrop-blur">
              <span>
                {avatar} {nickname}
              </span>
              <span className="text-amber-300">
                {score.toLocaleString("vi-VN")} điểm
              </span>
              {streak >= 2 ? (
                <span className="inline-flex items-center gap-1 text-orange-300">
                  <Flame className="h-3.5 w-3.5" />
                  {streak}
                </span>
              ) : null}
            </div>
          ) : null}
          <MusicControl
            phase={bgmPhase}
            urgent={stage === "playing" && remainingSec <= 5}
          />
          <SoundToggle />
        </div>
      </header>

      <main className="mx-auto flex max-w-4xl flex-col items-center px-4 pt-2 pb-16">
        {stage === "intro" ? (
          <form
            onSubmit={handleStart}
            className="mt-6 w-full max-w-lg space-y-6 rounded-3xl border border-white/20 bg-white p-7 text-slate-900 shadow-2xl sm:p-8"
          >
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-xs font-extrabold text-violet-700">
                <Sparkles className="h-3.5 w-3.5" />
                Chế độ Chơi Thử — Không cần đăng nhập
              </span>
              <h1 className="mt-3 text-2xl font-black text-slate-900 sm:text-3xl">
                {DEMO_QUIZ.title}
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">
                {DEMO_QUIZ.questions.length} câu hỏi gồm{" "}
                <strong>3 vòng Lật ô hình ảnh 3D</strong>, Trắc nghiệm, Chọn nhiều đáp án và Đúng/Sai!
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-slate-500 uppercase">
                Biệt danh của bạn
              </label>
              <input
                type="text"
                maxLength={24}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3 text-base font-bold outline-none focus:border-violet-600 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-slate-500 uppercase">
                Chọn nhân vật
              </label>
              <div className="grid grid-cols-6 gap-2">
                {AVATAR_CHOICES.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setAvatar(emoji)}
                    className={`flex h-11 items-center justify-center rounded-xl text-2xl transition ${
                      avatar === emoji
                        ? "scale-110 bg-violet-100 ring-2 ring-violet-600"
                        : "bg-slate-100 hover:bg-slate-200"
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 py-4 text-base font-black text-white shadow-xl transition hover:brightness-110"
            >
              <Play className="h-5 w-5 fill-white" />
              Bắt đầu ngay!
            </button>
          </form>
        ) : null}

        {(stage === "playing" || stage === "feedback") && playerQuestion ? (
          <div className="w-full space-y-5">
            {/* Progress & Timer */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold text-indigo-200">
                <span>
                  CÂU {currentIndex + 1} / {DEMO_QUIZ.questions.length}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-black ${
                    remainingSec <= 5 && stage === "playing"
                      ? "animate-pulse bg-rose-500 text-white"
                      : "bg-white/15 text-white"
                  }`}
                >
                  <Clock className="h-4 w-4" />
                  {stage === "playing" ? `${remainingSec}s` : "Đã khóa"}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className={`h-full rounded-full transition-all duration-100 ${
                    remainingSec <= 5 ? "bg-rose-400" : "bg-amber-400"
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Feedback Banner */}
            {stage === "feedback" && lastResult ? (
              <div
                className={`animate-splay-pop flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 shadow-xl ${
                  lastResult.isCorrect
                    ? "border-emerald-300/50 bg-emerald-500/25"
                    : lastResult.pointsAwarded > 0
                    ? "border-amber-300/50 bg-amber-500/25"
                    : "border-rose-300/50 bg-rose-500/25"
                }`}
              >
                <div className="flex items-start gap-3">
                  {lastResult.isCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-emerald-300" />
                  ) : (
                    <XCircle className="mt-0.5 h-7 w-7 shrink-0 text-rose-300" />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-black text-white">
                        {lastResult.isCorrect
                          ? "Chính xác!"
                          : lastResult.pointsAwarded > 0
                          ? "Đúng một phần!"
                          : submittedIds.length === 0
                          ? "Hết giờ!"
                          : "Chưa chính xác"}
                      </span>
                      {lastResult.pointsAwarded > 0 ? (
                        <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-slate-950">
                          +{lastResult.pointsAwarded.toLocaleString("vi-VN")} điểm
                        </span>
                      ) : null}
                      {lastResult.isCorrect &&
                      typeof lastResult.tilesRemaining === "number" &&
                      lastResult.tilesRemaining > 0 ? (
                        <span className="rounded-full bg-violet-400/40 px-2.5 py-0.5 text-xs font-bold text-violet-100">
                          Đoán sớm khi còn {lastResult.tilesRemaining} ô ẩn!
                        </span>
                      ) : null}
                    </div>
                    {question.explanation ? (
                      <p className="mt-1 text-sm text-indigo-100">
                        {question.explanation}
                      </p>
                    ) : null}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-black text-violet-950 shadow-lg transition hover:bg-violet-50"
                >
                  {currentIndex + 1 >= DEMO_QUIZ.questions.length
                    ? "Xem kết quả"
                    : "Câu tiếp theo"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            ) : null}

            {/* Question Renderer */}
            <QuestionRenderer
              question={playerQuestion}
              elapsedMs={elapsedMs}
              revealSeed={seed}
              disabled={stage !== "playing"}
              submittedOptionIds={submittedIds}
              correctOptionIds={
                stage === "feedback" && lastResult
                  ? lastResult.correctOptionIds
                  : null
              }
              onSubmit={handleSubmit}
            />
          </div>
        ) : null}

        {stage === "finished" ? (
          <div className="mt-4 w-full space-y-6">
            <div className="mx-auto flex max-w-md justify-around rounded-2xl border border-white/15 bg-white/10 p-4 text-center backdrop-blur">
              <div>
                <div className="text-xs font-bold text-indigo-200">Điểm của bạn</div>
                <div className="text-2xl font-black text-amber-300">
                  {score.toLocaleString("vi-VN")}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-indigo-200">Trả lời đúng</div>
                <div className="text-2xl font-black text-emerald-300">
                  {correctTotal}/{DEMO_QUIZ.questions.length}
                </div>
              </div>
            </div>

            <Podium players={finalRanking} highlightPlayerId="me" />

            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStage("intro")}
                className="inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3 text-sm font-black text-violet-950 shadow-lg hover:bg-violet-50"
              >
                <RotateCcw className="h-4 w-4" />
                Chơi lại Demo
              </button>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-6 py-3 text-sm font-bold text-white hover:bg-white/20"
              >
                Tạo bộ câu hỏi của riêng bạn
              </Link>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
