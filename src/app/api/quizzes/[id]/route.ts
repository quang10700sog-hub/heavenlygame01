import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { quizSaveSchema } from "@/lib/game/schemas";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: RouteParams) {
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

  const [{ data: quiz, error: quizErr }, { data: questions, error: qErr }] =
    await Promise.all([
      supabase
        .from("quizzes")
        .select("*")
        .eq("id", id)
        .eq("host_id", user.id)
        .single(),
      supabase
        .from("questions")
        .select("*")
        .eq("quiz_id", id)
        .order("order_index", { ascending: true }),
    ]);

  if (quizErr || !quiz) {
    return NextResponse.json(
      { error: "Không tìm thấy bộ câu hỏi." },
      { status: 404 }
    );
  }

  if (qErr) {
    return NextResponse.json({ error: qErr.message }, { status: 500 });
  }

  return NextResponse.json({ quiz, questions: questions ?? [] });
}

export async function PUT(request: Request, { params }: RouteParams) {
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

  const { data: updated, error: quizErr } = await supabase
    .from("quizzes")
    .update({
      title,
      description,
      cover_image_url: cover_image_url ?? null,
      is_public,
      department,
      visibility,
    })
    .eq("id", id)
    .select("id")
    .single();

  if (quizErr || !updated) {
    return NextResponse.json(
      { error: quizErr?.message || "Không có quyền chỉnh sửa bộ câu hỏi này." },
      { status: 403 }
    );
  }

  // Replace questions cleanly
  const { error: delErr } = await supabase
    .from("questions")
    .delete()
    .eq("quiz_id", id);
  if (delErr) {
    return NextResponse.json({ error: delErr.message }, { status: 500 });
  }

  const rows = questions.map((q, idx) => ({
    quiz_id: id,
    order_index: idx,
    type: q.type,
    prompt: q.prompt,
    media_url: q.media_url ?? null,
    time_limit: q.time_limit,
    points: q.points,
    explanation: q.explanation,
    config: q.config,
  }));

  const { error: insErr } = await supabase.from("questions").insert(rows);
  if (insErr) {
    return NextResponse.json({ error: insErr.message }, { status: 500 });
  }

  return NextResponse.json({ id });
}

export async function DELETE(_request: Request, { params }: RouteParams) {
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

  const { error } = await supabase
    .from("quizzes")
    .delete()
    .eq("id", id)
    .eq("host_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
