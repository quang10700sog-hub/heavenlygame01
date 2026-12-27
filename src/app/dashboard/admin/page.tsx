import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getCompanySettings } from "@/lib/company/settings";
import {
  AdminPanelClient,
  type ManagedUser,
} from "@/components/dashboard/AdminPanelClient";
import { SupabaseSetupBanner } from "@/components/ui/SupabaseSetupBanner";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createServerSupabaseClient();
  const admin = createAdminSupabaseClient();
  if (!supabase || !admin) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-950 px-4 py-12">
        <SupabaseSetupBanner title="Trang Quản trị Admin cần kết nối Supabase" />
      </main>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { data: myProfile } = await admin
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .single();

  if (!myProfile || myProfile.role !== "admin" || myProfile.status !== "approved") {
    redirect("/dashboard");
  }

  const [{ data: users }, settings] = await Promise.all([
    admin
      .from("profiles")
      .select("id, email, display_name, department, role, status, created_at")
      .order("created_at", { ascending: false }),
    getCompanySettings(),
  ]);

  return (
    <AdminPanelClient
      currentUserId={user.id}
      initialUsers={(users ?? []) as ManagedUser[]}
      initialSettings={settings}
    />
  );
}
