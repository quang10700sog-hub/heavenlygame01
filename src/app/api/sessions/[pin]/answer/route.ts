import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { submitAnswerSchema } from "@/lib/game/schemas";
import { gradeAnswer } from "@/lib/game/scoring";
import type { QuestionRecord } from "@/lib/game/types";

interface RouteParams {
  params: Promise<{ pin: string }>;
}

export async function POST(request: Request, { params }: RouteParams) {
  const { pin } = await params;
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase chưa được cấu hình." },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = submitAnswerSchema.safeParse({ ...body, pin });
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Đáp án không hợp lệ." },
      { status: 400 }
    );
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(`splay_player_${pin}`)?.value;
  if (!token) {
    return NextResponse.json(
      { error: "Bạn chưa tham gia phòng chơi này." },
      { status: 401 }
    );
  }

  const { data: session } = await admin
    .from("game_sessions")
    .select("*")
    .eq("pin", pin)
    .single();

  if (!session) {
    return NextResponse.json(
      { error: "Phòng chơi không tồn tại." },
      { status: 404 }
    );
  }

  if (session.mode === "live" && session.status !== "question_active") {
    return NextResponse.json(
      { error: "Đã hết thời gian trả lời câu hỏi này." },
      { status: 400 }
    );
  }

  const [playerRes, questionRes, totalCountRes] = await Promise.all([
    admin
      .from("session_players")
      .select("*")
      .eq("session_id", session.id)
      .eq("player_token", token)
      .single(),
    admin
      .from("questions")
      .select("*")
      .eq("id", parsed.data.questionId)
      .eq("quiz_id", session.quiz_id)
      .single(),
    admin
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("quiz_id", session.quiz_id),
  ]);

  const player = playerRes.data;
  const question = questionRes.data as QuestionRecord | null;
  const totalQuestions = totalCountRes.count ?? 0;

  if (!player || !question) {
    return NextResponse.json(
      { error: "Không tìm thấy người chơi hoặc câu hỏi." },
      { status: 404 }
    );
  }

  // Compute response time cleanly
  let responseTimeMs = parsed.data.elapsedMs ?? question.time_limit * 500;
  if (session.mode === "live" && session.question_started_at) {
    responseTimeMs = Math.max(
      0,
      Date.now() - new Date(session.question_started_at).getTime()
    );
  }

  const graded = gradeAnswer({
    question,
    selectedOptionIds: parsed.data.optionIds,
    responseTimeMs,
    currentStreak: player.streak,
  });

  // Insert answer (unique constraint prevents duplicate submissions)
  const { error: ansErr } = await admin.from("player_answers").insert({
    session_id: session.id,
    player_id: player.id,
    question_id: question.id,
    selected_payload: { optionIds: parsed.data.optionIds },
    is_correct: graded.isCorrect,
    points_awarded: graded.pointsAwarded,
    response_time_ms: Math.min(question.time_limit * 1000, responseTimeMs),
    tiles_remaining: graded.tilesRemaining,
  });

  if (ansErr) {
    if (ansErr.code === "23505") {
      return NextResponse.json(
        { error: "Bạn đã gửi đáp án cho câu hỏi này rồi." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: ansErr.message }, { status: 500 });
  }

  const newTotalScore = player.score + graded.pointsAwarded;
  const nextIndex =
    session.mode === "async"
      ? player.current_question_index + 1
      : player.current_question_index;
  const isFinishedAsync =
    session.mode === "async" && nextIndex >= totalQuestions;

  await admin
    .from("session_players")
    .update({
      score: newTotalScore,
      streak: graded.newStreak,
      current_question_index: nextIndex,
      finished_at: isFinishedAsync ? new Date().toISOString() : player.finished_at,
    })
    .eq("id", player.id);

  // In async/solo mode, return immediate grading feedback;
  // In live mode, hold back exact result until Host triggers reveal!
  if (session.mode === "async") {
    return NextResponse.json({
      mode: "async",
      isCorrect: graded.isCorrect,
      pointsAwarded: graded.pointsAwarded,
      correctOptionIds: graded.correctOptionIds,
      explanation: question.explanation,
      tilesRemaining: graded.tilesRemaining,
      newStreak: graded.newStreak,
      newTotalScore,
      isFinished: isFinishedAsync,
    });
  }

  return NextResponse.json({
    mode: "live",
    accepted: true,
    tilesRemaining: graded.tilesRemaining,
  });
}
