import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getCompanySettings } from "@/lib/company/settings";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { PendingApprovalCard } from "@/components/dashboard/PendingApprovalCard";
import { SupabaseSetupBanner } from "@/components/ui/SupabaseSetupBanner";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 px-4 py-12">
        <SupabaseSetupBanner title="Host Dashboard cần kết nối Supabase" />
      </main>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/auth/login");
  }

  const admin = createAdminSupabaseClient();

  const [profileRes, companySettings] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, role, status, department")
      .eq("id", user.id)
      .maybeSingle(),
    getCompanySettings(),
  ]);

  const profile = profileRes.data;
  const displayName =
    profile?.display_name || user.email?.split("@")[0] || "Host";
  const status = (profile?.status as "pending" | "approved" | "rejected") || "approved";
  const role = (profile?.role as "admin" | "creator") || "creator";

  // Gate unapproved accounts cleanly
  if (status === "pending" || status === "rejected") {
    return (
      <PendingApprovalCard
        status={status}
        email={user.email ?? ""}
        displayName={displayName}
      />
    );
  }

  const [quizzesRes, sessionsRes, pendingCountRes, creatorsRes] =
    await Promise.all([
      supabase
        .from("quizzes")
        .select(
          "id, host_id, title, description, cover_image_url, is_public, department, visibility, updated_at, questions(id)"
        )
        .order("updated_at", { ascending: false }),
      supabase
        .from("game_sessions")
        .select(
          "id, pin, mode, status, created_at, quizzes(title), session_players(id)"
        )
        .eq("host_id", user.id)
        .order("created_at", { ascending: false })
        .limit(12),
      role === "admin" && admin
        ? admin
            .from("profiles")
            .select("id", { count: "exact", head: true })
            .eq("status", "pending")
        : Promise.resolve({ count: 0 }),
      admin
        ? admin.from("profiles").select("id, display_name")
        : Promise.resolve({ data: [] }),
    ]);

  const creatorNameMap = new Map<string, string>(
    (creatorsRes.data ?? []).map((c: { id: string; display_name: string }) => [
      c.id,
      c.display_name || "Đồng nghiệp",
    ])
  );

  const quizzes = (quizzesRes.data ?? []).map((q) => ({
    id: q.id,
    hostId: q.host_id,
    isOwner: q.host_id === user.id || role === "admin",
    creatorName:
      q.host_id === user.id
        ? "Bạn"
        : creatorNameMap.get(q.host_id) || "Đồng nghiệp",
    title: q.title,
    description: q.description,
    cover_image_url: q.cover_image_url,
    department: (q as { department?: string }).department || "Chung",
    visibility:
      ((q as { visibility?: string }).visibility as "private" | "company") ||
      "company",
    updated_at: q.updated_at,
    questionCount: Array.isArray(q.questions) ? q.questions.length : 0,
  }));

  const sessions = (sessionsRes.data ?? []).map((s) => {
    const qMeta = Array.isArray(s.quizzes) ? s.quizzes[0] : s.quizzes;
    return {
      id: s.id,
      pin: s.pin,
      mode: s.mode as "live" | "async",
      status: s.status,
      created_at: s.created_at,
      quizTitle: qMeta?.title ?? "Quiz",
      playerCount: Array.isArray(s.session_players)
        ? s.session_players.length
        : 0,
    };
  });

  return (
    <DashboardClient
      currentUserId={user.id}
      displayName={displayName}
      email={user.email ?? ""}
      role={role}
      pendingUsersCount={pendingCountRes.count ?? 0}
      companySettings={companySettings}
      initialQuizzes={quizzes}
      initialSessions={sessions}
    />
  );
}
