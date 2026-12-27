import { notFound, redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { QuizEditorClient } from "@/components/dashboard/QuizEditorClient";
import { SupabaseSetupBanner } from "@/components/ui/SupabaseSetupBanner";
import type { EditableQuestion } from "@/components/question-types/QuestionEditorForm";
import type { GridSize, QuestionOption, QuestionType, RevealPattern } from "@/lib/game/types";

export const dynamic = "force-dynamic";

export default async function EditQuizPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 px-4 py-12">
        <SupabaseSetupBanner title="Chỉnh sửa Quiz cần kết nối Supabase" />
      </main>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const [{ data: quiz }, { data: questions }] = await Promise.all([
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

  if (!quiz) notFound();

  const mapped: EditableQuestion[] = (questions ?? []).map((q) => {
    const cfg = (q.config ?? {}) as {
      options?: QuestionOption[];
      partialCredit?: boolean;
      gridSize?: GridSize;
      revealPattern?: RevealPattern;
      coverColor?: string;
    };
    return {
      localId: q.id,
      type: q.type as QuestionType,
      prompt: q.prompt,
      media_url: q.media_url ?? "",
      time_limit: q.time_limit,
      points: q.points,
      explanation: q.explanation ?? "",
      options: cfg.options ?? [],
      partialCredit: cfg.partialCredit ?? true,
      gridSize: cfg.gridSize ?? 4,
      revealPattern: cfg.revealPattern ?? "spiral_out",
      coverColor: cfg.coverColor ?? "#4f46e5",
    };
  });

  return (
    <QuizEditorClient
      quizId={quiz.id}
      initialTitle={quiz.title}
      initialDescription={quiz.description}
      initialDepartment={(quiz as { department?: string }).department || "Chung"}
      initialVisibility={
        ((quiz as { visibility?: string }).visibility as "private" | "company") ||
        "company"
      }
      initialQuestions={mapped}
    />
  );
}
