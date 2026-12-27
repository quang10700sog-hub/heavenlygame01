import { NextResponse } from "next/server";
import { randomInt } from "crypto";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const createSessionSchema = z.object({
  quizId: z.string().uuid(),
  mode: z.enum(["live", "async"]).default("live"),
  showQuestionsOnPlayerDevice: z.boolean().default(true),
});

function generatePin(): string {
  return String(randomInt(100000, 999999));
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase chưa được cấu hình." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Tham số tạo phiên chơi không hợp lệ." },
      { status: 400 }
    );
  }

  const { quizId, mode, showQuestionsOnPlayerDevice } = parsed.data;

  // Verify quiz is accessible to this approved user (own quiz OR company-shared quiz via RLS)
  const [{ data: quiz }, { count: questionCount }] = await Promise.all([
    supabase.from("quizzes").select("id").eq("id", quizId).single(),
    supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("quiz_id", quizId),
  ]);

  if (!quiz) {
    return NextResponse.json(
      { error: "Không tìm thấy bộ câu hỏi." },
      { status: 404 }
    );
  }
  if (!questionCount || questionCount < 1) {
    return NextResponse.json(
      { error: "Bộ câu hỏi cần có ít nhất 1 câu hỏi trước khi bắt đầu." },
      { status: 400 }
    );
  }

  // Try up to 5 times in the rare event of a PIN collision
  for (let attempt = 0; attempt < 5; attempt++) {
    const pin = generatePin();
    const revealSeed = randomInt(1, 999999);
    const { data: session, error } = await supabase
      .from("game_sessions")
      .insert({
        quiz_id: quizId,
        host_id: user.id,
        pin,
        mode,
        status: mode === "async" ? "question_active" : "lobby",
        current_question_index: 0,
        question_started_at: mode === "async" ? new Date().toISOString() : null,
        reveal_seed: revealSeed,
        settings: { showQuestionsOnPlayerDevice },
      })
      .select("id, pin, mode, status")
      .single();

    if (!error && session) {
      return NextResponse.json({ session }, { status: 201 });
    }
    if (error && error.code !== "23505") {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }

  return NextResponse.json(
    { error: "Không thể tạo mã PIN, vui lòng thử lại." },
    { status: 500 }
  );
}
