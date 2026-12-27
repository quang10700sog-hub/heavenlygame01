import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

const updateUserSchema = z.object({
  userId: z.string().uuid(),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
  role: z.enum(["admin", "creator"]).optional(),
  department: z.string().min(1).max(60).optional(),
});

async function requireAdmin() {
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

  const { data: profile } = await admin
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "admin" || profile.status !== "approved") {
    return { error: "Chỉ Admin công ty mới có quyền truy cập.", status: 403 as const };
  }

  return { user, admin };
}

export async function GET() {
  const auth = await requireAdmin();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { data, error } = await auth.admin
    .from("profiles")
    .select("id, email, display_name, department, role, status, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ users: data ?? [] });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dữ liệu cập nhật người dùng không hợp lệ." },
      { status: 400 }
    );
  }

  const { userId, status, role, department } = parsed.data;

  // Prevent admin from accidentally locking themselves out
  if (userId === auth.user.id && (status === "rejected" || role === "creator")) {
    return NextResponse.json(
      { error: "Bạn không thể tự khóa hoặc tự hạ quyền Admin của chính mình." },
      { status: 400 }
    );
  }

  const patch: Record<string, unknown> = {};
  if (status) patch.status = status;
  if (role) patch.role = role;
  if (department) patch.department = department;

  const { data, error } = await auth.admin
    .from("profiles")
    .update(patch)
    .eq("id", userId)
    .select("id, email, display_name, department, role, status, created_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ user: data });
}
