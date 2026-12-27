import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { BgmTheme } from "@/lib/audio/bgm";

export const COMPANY_DEPARTMENTS = [
  "Chung",
  "HR & Hành chính",
  "Đào tạo & L&D",
  "Kỹ thuật / IT",
  "Kinh doanh / Sales",
  "Marketing",
  "Teambuilding & Sự kiện",
] as const;

export interface CompanySettings {
  company_name: string;
  logo_url: string | null;
  primary_color: string;
  default_bgm_theme: BgmTheme;
  custom_lobby_bgm_url: string | null;
}

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  company_name: "S_Play Internal",
  logo_url: null,
  primary_color: "#7c3aed",
  default_bgm_theme: "classic",
  custom_lobby_bgm_url: null,
};

export async function getCompanySettings(): Promise<CompanySettings> {
  const admin = createAdminSupabaseClient();
  if (!admin) return DEFAULT_COMPANY_SETTINGS;

  try {
    const { data } = await admin
      .from("company_settings")
      .select(
        "company_name, logo_url, primary_color, default_bgm_theme, custom_lobby_bgm_url"
      )
      .eq("id", 1)
      .maybeSingle();

    if (!data) return DEFAULT_COMPANY_SETTINGS;
    return {
      company_name: data.company_name || DEFAULT_COMPANY_SETTINGS.company_name,
      logo_url: data.logo_url ?? null,
      primary_color: data.primary_color || DEFAULT_COMPANY_SETTINGS.primary_color,
      default_bgm_theme: (data.default_bgm_theme as BgmTheme) || "classic",
      custom_lobby_bgm_url: data.custom_lobby_bgm_url ?? null,
    };
  } catch {
    return DEFAULT_COMPANY_SETTINGS;
  }
}
