import { requireAuth } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV_ITEMS } from "@/components/customer/nav";
import { SecuritySettingsClient } from "@/components/customer/security-client";

export const dynamic = "force-dynamic";

export default async function SecuritySettingsPage() {
  const auth = await requireAuth("/login?redirect=/settings/security");
  const supabase = await createSupabaseServerClient();

  const { data: sessions } = supabase
    ? await supabase
        .from("user_sessions")
        .select("id, session_label, user_agent, last_seen_at, revoked_at")
        .eq("user_id", auth.userId)
        .order("created_at", { ascending: false })
        .limit(10)
    : { data: [] };

  return (
    <DashboardShell
      title="Security & Multi-Factor Authentication"
      subtitle="Enroll TOTP two-factor authentication, update passwords, and revoke active sessions."
      navItems={CUSTOMER_NAV_ITEMS}
      currentPath="/settings/security"
    >
      <SecuritySettingsClient
        currentAal={auth.aal}
        sessions={sessions ?? []}
      />
    </DashboardShell>
  );
}
