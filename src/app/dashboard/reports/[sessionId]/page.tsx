import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Grid3X3,
  Trophy,
  Users,
} from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { SupabaseSetupBanner } from "@/components/ui/SupabaseSetupBanner";
import { QUESTION_TYPE_REGISTRY } from "@/components/question-types/registry";
import { ExportReportButton } from "@/components/dashboard/ExportReportButton";
import type { QuestionType } from "@/lib/game/types";

export const dynamic = "force-dynamic";

export default async function SessionReportPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 px-4 py-12">
        <SupabaseSetupBanner title="Báo cáo kết quả cần kết nối Supabase" />
      </main>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { data: session } = await supabase
    .from("game_sessions")
    .select("*, quizzes(id, title)")
    .eq("id", sessionId)
    .eq("host_id", user.id)
    .single();

  if (!session) notFound();

  const [playersRes, questionsRes, answersRes] = await Promise.all([
    supabase
      .from("session_players")
      .select("id, nickname, avatar, score, streak, joined_at")
      .eq("session_id", session.id)
      .order("score", { ascending: false }),
    supabase
      .from("questions")
      .select("id, order_index, type, prompt, time_limit")
      .eq("quiz_id", session.quiz_id)
      .order("order_index", { ascending: true }),
    supabase
      .from("player_answers")
      .select("player_id, question_id, is_correct, points_awarded, response_time_ms, tiles_remaining")
      .eq("session_id", session.id),
  ]);

  const players = playersRes.data ?? [];
  const questions = questionsRes.data ?? [];
  const answers = answersRes.data ?? [];

  const totalAnswers = answers.length;
  const totalCorrect = answers.filter((a) => a.is_correct).length;
  const overallAccuracy =
    totalAnswers > 0 ? Math.round((totalCorrect / totalAnswers) * 100) : 0;
  const avgScore =
    players.length > 0
      ? Math.round(players.reduce((acc, p) => acc + p.score, 0) / players.length)
      : 0;

  const quizMeta = Array.isArray(session.quizzes)
    ? session.quizzes[0]
    : session.quizzes;
  const quizTitle = quizMeta?.title ?? "Phiên chơi";

  const playerExportRows = players.map((p, idx) => {
    const pAnswers = answers.filter((a) => a.player_id === p.id);
    const pCorrect = pAnswers.filter((a) => a.is_correct).length;
    const accuracyPct =
      questions.length > 0 ? Math.round((pCorrect / questions.length) * 100) : 0;
    return {
      rank: idx + 1,
      nickname: p.nickname,
      correctCount: pCorrect,
      totalQuestions: questions.length,
      accuracyPct,
      score: p.score,
    };
  });

  const questionExportRows = questions.map((q, idx) => {
    const qAnswers = answers.filter((a) => a.question_id === q.id);
    const qCorrect = qAnswers.filter((a) => a.is_correct).length;
    const pct =
      qAnswers.length > 0 ? Math.round((qCorrect / qAnswers.length) * 100) : 0;
    const avgTimeSec =
      qAnswers.length > 0
        ? (
            qAnswers.reduce((acc, a) => acc + a.response_time_ms, 0) /
            qAnswers.length /
            1000
          ).toFixed(1)
        : "0";
    const revealSamples = qAnswers.filter(
      (a) => typeof a.tiles_remaining === "number"
    );
    const avgTiles =
      revealSamples.length > 0
        ? (
            revealSamples.reduce((acc, a) => acc + (a.tiles_remaining ?? 0), 0) /
            revealSamples.length
          ).toFixed(1)
        : "-";
    const meta = QUESTION_TYPE_REGISTRY[q.type as QuestionType];
    return {
      order: idx + 1,
      prompt: q.prompt,
      typeLabel: meta.label,
      correctCount: qCorrect,
      totalAnswers: qAnswers.length,
      accuracyPct: pct,
      avgTimeSec,
      avgTilesRemaining: avgTiles,
    };
  });

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </Link>
            <div>
              <h1 className="text-lg font-black text-slate-900 sm:text-xl">
                Báo cáo: {quizTitle}
              </h1>
              <p className="text-xs text-slate-500">
                Mã PIN: <strong className="font-mono">{session.pin}</strong> • Chế độ:{" "}
                {session.mode === "live" ? "Live Realtime" : "Solo / Bài tập"}
              </p>
            </div>
          </div>

          <ExportReportButton
            pin={session.pin}
            quizTitle={quizTitle}
            playerRows={playerExportRows}
            questionRows={questionExportRows}
          />
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 pt-8 sm:px-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase">
              <Users className="h-4 w-4 text-violet-600" />
              Tổng người chơi
            </div>
            <div className="mt-2 text-3xl font-black text-slate-900">
              {players.length}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Tỷ lệ trả lời đúng
            </div>
            <div className="mt-2 text-3xl font-black text-emerald-600">
              {overallAccuracy}%
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase">
              <Trophy className="h-4 w-4 text-amber-500" />
              Điểm trung bình
            </div>
            <div className="mt-2 text-3xl font-black text-slate-900">
              {avgScore.toLocaleString("vi-VN")}
            </div>
          </div>
        </div>

        {/* Question Breakdown */}
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900">
            Phân tích theo từng câu hỏi
          </h2>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Câu hỏi</th>
                    <th className="px-4 py-3">Loại</th>
                    <th className="px-4 py-3">Tỷ lệ đúng</th>
                    <th className="px-4 py-3">Thời gian TB</th>
                    <th className="px-4 py-3">Ô ẩn TB (Lật ô)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {questions.map((q, idx) => {
                    const qAnswers = answers.filter((a) => a.question_id === q.id);
                    const qCorrect = qAnswers.filter((a) => a.is_correct).length;
                    const pct =
                      qAnswers.length > 0
                        ? Math.round((qCorrect / qAnswers.length) * 100)
                        : 0;
                    const avgTimeSec =
                      qAnswers.length > 0
                        ? (
                            qAnswers.reduce((acc, a) => acc + a.response_time_ms, 0) /
                            qAnswers.length /
                            1000
                          ).toFixed(1)
                        : "—";
                    const revealSamples = qAnswers.filter(
                      (a) => typeof a.tiles_remaining === "number"
                    );
                    const avgTiles =
                      revealSamples.length > 0
                        ? (
                            revealSamples.reduce(
                              (acc, a) => acc + (a.tiles_remaining ?? 0),
                              0
                            ) / revealSamples.length
                          ).toFixed(1)
                        : "—";
                    const meta = QUESTION_TYPE_REGISTRY[q.type as QuestionType];

                    return (
                      <tr key={q.id}>
                        <td className="px-4 py-3 font-bold text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="max-w-md px-4 py-3 font-semibold text-slate-900">
                          {q.prompt}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${meta.badgeClass}`}
                          >
                            {meta.shortLabel}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-emerald-500"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-xs font-bold text-slate-700">
                              {pct}% ({qCorrect}/{qAnswers.length})
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            {avgTimeSec}s
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-violet-700">
                          {q.type === "image_reveal" ? (
                            <span className="inline-flex items-center gap-1">
                              <Grid3X3 className="h-3.5 w-3.5" />
                              {avgTiles} ô
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Full Player Ranking */}
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900">
            Bảng xếp hạng người chơi
          </h2>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Hạng</th>
                    <th className="px-4 py-3">Người chơi</th>
                    <th className="px-4 py-3">Trả lời đúng</th>
                    <th className="px-4 py-3 text-right">Tổng điểm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {players.map((p, idx) => {
                    const pAnswers = answers.filter((a) => a.player_id === p.id);
                    const pCorrect = pAnswers.filter((a) => a.is_correct).length;
                    return (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-black text-slate-500">
                          #{idx + 1}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900">
                          <span className="mr-2 text-xl">{p.avatar}</span>
                          {p.nickname}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {pCorrect} / {questions.length}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-base font-black text-violet-700">
                          {p.score.toLocaleString("vi-VN")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
