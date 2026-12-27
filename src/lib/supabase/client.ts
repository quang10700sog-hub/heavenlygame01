import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicEnv } from "./env";

export function createClient() {
  const { url, publishableKey, isConfigured } = getSupabasePublicEnv();
  if (!isConfigured) {
    throw new Error(
      "Supabase chưa được cấu hình. Vui lòng điền .env.local theo hướng dẫn trong .env.example."
    );
  }
  return createBrowserClient(url, publishableKey);
}
