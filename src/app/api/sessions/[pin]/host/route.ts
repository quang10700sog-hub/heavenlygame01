import { NextResponse } from "next/server";
import { randomInt } from "crypto";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { QuestionRecord } from "@/lib/game/types";

interface RouteParams {
  params: Promise<{ pin: string }>;
}

const hostActionSchema = z.object({
  action: z.enum([
    "start_game",
    "activate_question",
    "reveal_answer",
    "show_leaderboard",
    "next_question",
    "finish",
    "kick_player",
    "update_settings",
  ]),
  playerId: z.string().uuid().optional(),
  showQuestionsOnPlayerDevice: z.boolean().optional(),
});

async function getAuthorizedHostSession(pin: string) {
  const supabase = await createServerSupabaseClient();
  const admin = createAdminSupabaseClient();
  if (!supabase || !admin) {
    return { error: "Supabase chưa được cấu hình.", status: 503 as const };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Chưa đăng nhập.", status: 401 as const };
  }

  const { data: session } = await admin
    .from("game_sessions")
    .select("*, quizzes(id, title, description)")
    .eq("pin", pin)
    .eq("host_id", user.id)
    .single();

  if (!session) {
    return {
      error: "Không tìm thấy phiên chơi hoặc bạn không phải Host.",
      status: 404 as const,
    };
  }

  return { admin, user, session };
}

export async function GET(_request: Request, { params }: RouteParams) {
  const { pin } = await params;
  const auth = await getAuthorizedHostSession(pin);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { admin, session } = auth;

  const [questionsRes, playersRes, answersRes] = await Promise.all([
    admin
      .from("questions")
      .select("*")
      .eq("quiz_id", session.quiz_id)
      .order("order_index", { ascending: true }),
    admin
      .from("session_players")
      .select("id, nickname, avatar, score, streak, current_question_index, finished_at, joined_at")
      .eq("session_id", session.id)
      .order("score", { ascending: false })
      .order("joined_at", { ascending: true }),
    admin
      .from("player_answers")
      .select("id, player_id, question_id, selected_payload, is_correct, points_awarded, response_time_ms, tiles_remaining")
      .eq("session_id", session.id),
  ]);

  const questions = (questionsRes.data ?? []) as QuestionRecord[];
  const players = playersRes.data ?? [];
  const allAnswers = answersRes.data ?? [];
  const currentQuestion = questions[session.current_question_index] ?? null;

  // Build answer distribution for current question
  const currentAnswers = currentQuestion
    ? allAnswers.filter((a) => a.question_id === currentQuestion.id)
    : [];

  const optionCounts: Record<string, number> = {};
  for (const ans of currentAnswers) {
    const ids = (ans.selected_payload as { optionIds?: string[] })?.optionIds ?? [];
    for (const id of ids) {
      optionCounts[id] = (optionCounts[id] ?? 0) + 1;
    }
  }

  const quizMeta = Array.isArray(session.quizzes)
    ? session.quizzes[0]
    : session.quizzes;

  return NextResponse.json({
    serverNow: new Date().toISOString(),
    session: {
      id: session.id,
      pin: session.pin,
      mode: session.mode,
      status: session.status,
      currentQuestionIndex: session.current_question_index,
      totalQuestions: questions.length,
      questionStartedAt: session.question_started_at,
      revealSeed: session.reveal_seed,
      settings: session.settings,
      quizTitle: quizMeta?.title ?? "Quiz S_Play",
      quizId: session.quiz_id,
    },
    currentQuestion,
    players,
    answeredCount: currentAnswers.length,
    optionCounts,
    correctCount: currentAnswers.filter((a) => a.is_correct).length,
  });
}

export async function PATCH(request: Request, { params }: RouteParams) {
  const { pin } = await params;
  const auth = await getAuthorizedHostSession(pin);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { admin, session } = auth;
  const body = await request.json().catch(() => null);
  const parsed = hostActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Hành động điều khiển không hợp lệ." },
      { status: 400 }
    );
  }

  const { action, playerId, showQuestionsOnPlayerDevice } = parsed.data;

  if (action === "kick_player" && playerId) {
    await admin
      .from("session_players")
      .delete()
      .eq("id", playerId)
      .eq("session_id", session.id);
    return NextResponse.json({ ok: true });
  }

  if (action === "update_settings") {
    const nextSettings = {
      ...(session.settings ?? {}),
      showQuestionsOnPlayerDevice:
        showQuestionsOnPlayerDevice ??
        session.settings?.showQuestionsOnPlayerDevice ??
        true,
    };
    await admin
      .from("game_sessions")
      .update({ settings: nextSettings })
      .eq("id", session.id);
    return NextResponse.json({ ok: true, settings: nextSettings });
  }

  const { count: totalQuestions } = await admin
    .from("questions")
    .select("id", { count: "exact", head: true })
    .eq("quiz_id", session.quiz_id);

  let patch: Record<string, unknown> = {};

  switch (action) {
    case "start_game":
      patch = {
        status: "question_intro",
        current_question_index: 0,
        question_started_at: null,
        reveal_seed: randomInt(1, 999999),
      };
      break;
    case "activate_question":
      patch = {
        status: "question_active",
        question_started_at: new Date().toISOString(),
      };
      break;
    case "reveal_answer":
      patch = { status: "question_reveal" };
      break;
    case "show_leaderboard":
      patch = { status: "leaderboard" };
      break;
    case "next_question": {
      const nextIdx = session.current_question_index + 1;
      if (nextIdx >= (totalQuestions ?? 0)) {
        patch = {
          status: "finished",
          ended_at: new Date().toISOString(),
        };
      } else {
        patch = {
          status: "question_intro",
          current_question_index: nextIdx,
          question_started_at: null,
          reveal_seed: randomInt(1, 999999),
        };
      }
      break;
    }
    case "finish":
      patch = {
        status: "finished",
        ended_at: new Date().toISOString(),
      };
      break;
  }

  const { data: updated, error } = await admin
    .from("game_sessions")
    .update(patch)
    .eq("id", session.id)
    .select("id, pin, status, current_question_index, question_started_at, reveal_seed")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, session: updated });
}
