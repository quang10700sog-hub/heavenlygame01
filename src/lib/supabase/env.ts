export function getSupabasePublicEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";

  const isValidUrl =
    url.startsWith("https://") && !url.includes("your-project-ref");
  const isValidKey =
    publishableKey.length > 20 && !publishableKey.includes("your_key_here");

  return {
    url,
    publishableKey,
    isConfigured: isValidUrl && isValidKey,
  };
}

export function getSupabaseAdminEnv() {
  const { url, isConfigured } = getSupabasePublicEnv();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  const isValidServiceKey =
    serviceRoleKey.length > 20 &&
    !serviceRoleKey.includes("your_service_role");

  return {
    url,
    serviceRoleKey,
    isConfigured: isConfigured && isValidServiceKey,
  };
}
