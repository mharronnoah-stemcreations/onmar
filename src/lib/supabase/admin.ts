import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/config/env";

/**
 * Privileged server-only Supabase admin client (bypasses RLS).
 * NEVER import this module into any Client Component or browser-executed bundle.
 */
export function createSupabaseAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error(
      "SECURITY VIOLATION: createSupabaseAdminClient() cannot run in a browser.",
    );
  }

  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }

  return createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}
