import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { quizSaveSchema } from "@/lib/game/schemas";

export async function GET() {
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

  const { data, error } = await supabase
    .from("quizzes")
    .select("*, questions(id)")
    .eq("host_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ quizzes: data ?? [] });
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
  const parsed = quizSaveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
      { status: 400 }
    );
  }

  const {
    title,
    description,
    cover_image_url,
    is_public,
    department,
    visibility,
    questions,
  } = parsed.data;

  const { data: quiz, error: quizErr } = await supabase
    .from("quizzes")
    .insert({
      host_id: user.id,
      title,
      description,
      cover_image_url: cover_image_url ?? null,
      is_public,
      department,
      visibility,
    })
    .select("id")
    .single();

  if (quizErr || !quiz) {
    return NextResponse.json(
      { error: quizErr?.message || "Không thể lưu bộ câu hỏi." },
      { status: 500 }
    );
  }

  const rows = questions.map((q, idx) => ({
    quiz_id: quiz.id,
    order_index: idx,
    type: q.type,
    prompt: q.prompt,
    media_url: q.media_url ?? null,
    time_limit: q.time_limit,
    points: q.points,
    explanation: q.explanation,
    config: q.config,
  }));

  const { error: qErr } = await supabase.from("questions").insert(rows);
  if (qErr) {
    await supabase.from("quizzes").delete().eq("id", quiz.id);
    return NextResponse.json({ error: qErr.message }, { status: 500 });
  }

  return NextResponse.json({ id: quiz.id }, { status: 201 });
}
