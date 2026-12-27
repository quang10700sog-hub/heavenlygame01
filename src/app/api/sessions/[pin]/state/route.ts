import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { toPlayerQuestion } from "@/lib/game/schemas";
import type { QuestionRecord } from "@/lib/game/types";

interface RouteParams {
  params: Promise<{ pin: string }>;
}

export async function GET(_request: Request, { params }: RouteParams) {
  const { pin } = await params;
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase chưa được cấu hình." },
      { status: 503 }
    );
  }

  const { data: session, error: sessErr } = await admin
    .from("game_sessions")
    .select("*, quizzes(title, description)")
    .eq("pin", pin)
    .single();

  if (sessErr || !session) {
    return NextResponse.json(
      { error: "Không tìm thấy phòng chơi." },
      { status: 404 }
    );
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(`splay_player_${pin}`)?.value;

  // Fetch player record if joined, plus questions & leaderboard in parallel
  const [playerRes, questionsRes, leaderboardRes] = await Promise.all([
    token
      ? admin
          .from("session_players")
          .select("id, nickname, avatar, score, streak, current_question_index, finished_at")
          .eq("session_id", session.id)
          .eq("player_token", token)
          .single()
      : Promise.resolve({ data: null, error: null }),
    admin
      .from("questions")
      .select("*")
      .eq("quiz_id", session.quiz_id)
      .order("order_index", { ascending: true }),
    admin
      .from("session_players")
      .select("id, nickname, avatar, score, streak")
      .eq("session_id", session.id)
      .order("score", { ascending: false })
      .order("joined_at", { ascending: true })
      .limit(15),
  ]);

  const player = playerRes.data;
  const questions = (questionsRes.data ?? []) as QuestionRecord[];
  const leaderboard = leaderboardRes.data ?? [];

  const quizMeta = Array.isArray(session.quizzes)
    ? session.quizzes[0]
    : session.quizzes;

  // If player has not joined yet, only expose safe lobby metadata
  if (!player) {
    return NextResponse.json({
      joined: false,
      session: {
        id: session.id,
        pin: session.pin,
        mode: session.mode,
        status: session.status,
        quizTitle: quizMeta?.title ?? "Quiz S_Play",
        totalQuestions: questions.length,
      },
    });
  }

  const questionIdx =
    session.mode === "async"
      ? player.current_question_index
      : session.current_question_index;

  const currentQuestion = questions[questionIdx] ?? null;

  // Check if player already answered this question
  let myAnswer: {
    selected_payload: { optionIds?: string[] };
    is_correct: boolean;
    points_awarded: number;
    tiles_remaining: number | null;
  } | null = null;

  if (currentQuestion) {
    const { data: ans } = await admin
      .from("player_answers")
      .select("selected_payload, is_correct, points_awarded, tiles_remaining")
      .eq("player_id", player.id)
      .eq("question_id", currentQuestion.id)
      .maybeSingle();
    myAnswer = ans;
  }

  const isRevealed =
    session.mode === "live" &&
    (session.status === "question_reveal" ||
      session.status === "leaderboard" ||
      session.status === "finished");

  let revealData: {
    correctOptionIds: string[];
    explanation: string;
  } | null = null;

  if (isRevealed && currentQuestion) {
    const cfg = currentQuestion.config as {
      options?: Array<{ id: string; isCorrect: boolean }>;
    };
    revealData = {
      correctOptionIds: (cfg.options ?? [])
        .filter((o) => o.isCorrect)
        .map((o) => o.id),
      explanation: currentQuestion.explanation,
    };
  }

  const myRank =
    leaderboard.findIndex((p) => p.id === player.id) >= 0
      ? leaderboard.findIndex((p) => p.id === player.id) + 1
      : null;

  return NextResponse.json({
    joined: true,
    serverNow: new Date().toISOString(),
    session: {
      id: session.id,
      pin: session.pin,
      mode: session.mode,
      status: session.status,
      quizTitle: quizMeta?.title ?? "Quiz S_Play",
      currentQuestionIndex: questionIdx,
      totalQuestions: questions.length,
      questionStartedAt: session.question_started_at,
      revealSeed: session.reveal_seed,
      settings: session.settings,
    },
    player: {
      ...player,
      rank: myRank,
    },
    question: currentQuestion ? toPlayerQuestion(currentQuestion) : null,
    // In live mode, hide is_correct & points_awarded until reveal to prevent spoilers
    myAnswer: myAnswer
      ? {
          submitted: true,
          selectedOptionIds: myAnswer.selected_payload?.optionIds ?? [],
          isCorrect: isRevealed ? myAnswer.is_correct : null,
          pointsAwarded: isRevealed ? myAnswer.points_awarded : null,
          tilesRemaining: myAnswer.tiles_remaining,
        }
      : null,
    revealData,
    leaderboard:
      session.status === "leaderboard" ||
      session.status === "finished" ||
      session.mode === "async"
        ? leaderboard
        : [],
  });
}
