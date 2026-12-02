import { requireAuth } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getTaxonomies } from "@/services/catalog";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV_ITEMS } from "@/components/customer/nav";
import { AccountSettingsClient } from "@/components/customer/settings-client";

export const dynamic = "force-dynamic";

export default async function AccountSettingsPage() {
  const auth = await requireAuth("/login?redirect=/settings");
  const [supabase, taxonomies] = await Promise.all([
    createSupabaseServerClient(),
    getTaxonomies(),
  ]);

  let prefs = {
    preferred_subjects: [] as string[],
    preferred_academic_levels: [] as string[],
    preferred_learning_goals: [] as string[],
  };

  if (supabase) {
    const { data } = await supabase
      .from("user_preferences")
      .select("preferred_subjects, preferred_academic_levels, preferred_learning_goals")
      .eq("user_id", auth.userId)
      .maybeSingle();
    if (data) {
      prefs = {
        preferred_subjects: data.preferred_subjects ?? [],
        preferred_academic_levels: data.preferred_academic_levels ?? [],
        preferred_learning_goals: data.preferred_learning_goals ?? [],
      };
    }
  }

  return (
    <DashboardShell
      title="Account & Learning Preferences"
      subtitle="Manage your personal identity, discovery preferences, and privacy requests."
      navItems={CUSTOMER_NAV_ITEMS}
      currentPath="/settings"
    >
      <AccountSettingsClient
        initialProfile={{
          fullName: auth.profile.full_name,
          displayName: auth.profile.display_name,
          bio: auth.profile.bio,
          email: auth.email,
        }}
        initialPreferences={prefs}
        subjects={taxonomies.subjects}
        academicLevels={taxonomies.academicLevels}
      />
    </DashboardShell>
  );
}
