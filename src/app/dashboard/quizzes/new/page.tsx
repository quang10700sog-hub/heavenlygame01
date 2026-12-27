import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { QuizEditorClient } from "@/components/dashboard/QuizEditorClient";
import { SupabaseSetupBanner } from "@/components/ui/SupabaseSetupBanner";

export default async function NewQuizPage() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 px-4 py-12">
        <SupabaseSetupBanner title="Trình tạo Quiz cần kết nối Supabase" />
      </main>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/auth/login");
  }

  return <QuizEditorClient />;
}
