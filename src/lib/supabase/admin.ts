import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdminEnv } from "./env";

/**
 * Server-only Supabase admin client (bypasses RLS).
 * ONLY use inside trusted Next.js Route Handlers after validating
 * host ownership or player_token. Never import in client components.
 */
export function createAdminSupabaseClient() {
  const { url, serviceRoleKey, isConfigured } = getSupabaseAdminEnv();
  if (!isConfigured) {
    return null;
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
