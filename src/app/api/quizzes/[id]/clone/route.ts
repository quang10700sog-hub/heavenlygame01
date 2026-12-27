import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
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

  const [{ data: sourceQuiz, error: qErr }, { data: sourceQuestions }] =
    await Promise.all([
      supabase.from("quizzes").select("*").eq("id", id).single(),
      supabase
        .from("questions")
        .select("*")
        .eq("quiz_id", id)
        .order("order_index", { ascending: true }),
    ]);

  if (qErr || !sourceQuiz) {
    return NextResponse.json(
      { error: "Không tìm thấy bộ câu hỏi để nhân bản." },
      { status: 404 }
    );
  }

  const { data: clonedQuiz, error: insQuizErr } = await supabase
    .from("quizzes")
    .insert({
      host_id: user.id,
      title: `${sourceQuiz.title} (Bản sao)`,
      description: sourceQuiz.description,
      cover_image_url: sourceQuiz.cover_image_url,
      is_public: false,
      department: sourceQuiz.department || "Chung",
      visibility: "private",
    })
    .select("id")
    .single();

  if (insQuizErr || !clonedQuiz) {
    return NextResponse.json(
      { error: insQuizErr?.message || "Không thể nhân bản bộ câu hỏi." },
      { status: 500 }
    );
  }

  if (sourceQuestions && sourceQuestions.length > 0) {
    const clonedRows = sourceQuestions.map((q) => ({
      quiz_id: clonedQuiz.id,
      order_index: q.order_index,
      type: q.type,
      prompt: q.prompt,
      media_url: q.media_url,
      time_limit: q.time_limit,
      points: q.points,
      explanation: q.explanation,
      config: q.config,
    }));

    const { error: insQErr } = await supabase.from("questions").insert(clonedRows);
    if (insQErr) {
      await supabase.from("quizzes").delete().eq("id", clonedQuiz.id);
      return NextResponse.json({ error: insQErr.message }, { status: 500 });
    }
  }

  return NextResponse.json({ id: clonedQuiz.id }, { status: 201 });
}
