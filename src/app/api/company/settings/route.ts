import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getCompanySettings } from "@/lib/company/settings";

const settingsSchema = z.object({
  company_name: z.string().trim().min(1).max(80),
  logo_url: z.string().trim().nullable().optional(),
  primary_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#7c3aed"),
  default_bgm_theme: z.enum(["classic", "corporate", "party"]).default("classic"),
  custom_lobby_bgm_url: z.string().trim().nullable().optional(),
});

export async function GET() {
  const settings = await getCompanySettings();
  return NextResponse.json({ settings });
}

export async function PUT(request: Request) {
  const supabase = await createServerSupabaseClient();
  const admin = createAdminSupabaseClient();
  if (!supabase || !admin) {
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

  const { data: profile } = await admin
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "admin" || profile.status !== "approved") {
    return NextResponse.json(
      { error: "Chỉ Admin mới có quyền cập nhật cấu hình công ty." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Cấu hình không hợp lệ." },
      { status: 400 }
    );
  }

  const { data, error } = await admin
    .from("company_settings")
    .upsert({
      id: 1,
      company_name: parsed.data.company_name,
      logo_url: parsed.data.logo_url || null,
      primary_color: parsed.data.primary_color,
      default_bgm_theme: parsed.data.default_bgm_theme,
      custom_lobby_bgm_url: parsed.data.custom_lobby_bgm_url || null,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ settings: data });
}
