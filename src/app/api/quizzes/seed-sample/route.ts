import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DEMO_QUIZ } from "@/lib/game/sample-quiz";

export async function POST() {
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

  const { data: quiz, error: quizErr } = await supabase
    .from("quizzes")
    .insert({
      host_id: user.id,
      title: DEMO_QUIZ.title,
      description: DEMO_QUIZ.description,
      cover_image_url: "/samples/eiffel-tower.svg",
      is_public: true,
    })
    .select("id")
    .single();

  if (quizErr || !quiz) {
    return NextResponse.json(
      { error: quizErr?.message || "Không thể tạo bộ câu hỏi mẫu." },
      { status: 500 }
    );
  }

  const questionRows = DEMO_QUIZ.questions.map((q, idx) => ({
    quiz_id: quiz.id,
    order_index: idx,
    type: q.type,
    prompt: q.prompt,
    media_url: q.media_url,
    time_limit: q.time_limit,
    points: q.points,
    explanation: q.explanation,
    config: q.config,
  }));

  const { error: qErr } = await supabase.from("questions").insert(questionRows);
  if (qErr) {
    await supabase.from("quizzes").delete().eq("id", quiz.id);
    return NextResponse.json({ error: qErr.message }, { status: 500 });
  }

  return NextResponse.json({ id: quiz.id }, { status: 201 });
}
