import { requireSuperAdmin } from "@/lib/auth/session";
import { getTaxonomies } from "@/services/catalog";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV_ITEMS } from "@/components/admin/nav";
import { AdminCatalogForms } from "@/components/admin/catalog-forms";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdminCatalogPage() {
  await requireSuperAdmin();
  const [taxonomies, admin] = await Promise.all([
    getTaxonomies(),
    Promise.resolve(createSupabaseAdminClient()),
  ]);

  const { data: announcements } = admin
    ? await admin
        .from("platform_announcements")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10)
    : { data: [] };

  return (
    <DashboardShell
      title="Categories, Subjects & Announcements"
      subtitle="Manage educational taxonomies and marketplace-wide banners."
      navItems={ADMIN_NAV_ITEMS}
      currentPath="/admin/catalog"
    >
      <AdminCatalogForms categories={taxonomies.categories} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Active Taxonomies</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <div className="flex flex-wrap gap-2">
            {taxonomies.categories.map((c) => (
              <Badge key={c.id} variant="neutral">
                {c.name}
              </Badge>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {taxonomies.subjects.map((s) => (
              <Badge key={s.id} variant="accent">
                {s.name}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Announcements</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {(announcements ?? []).map((a) => (
            <div
              key={a.id}
              className="flex items-center justify-between rounded border border-[var(--border-default)] p-2.5"
            >
              <div>
                <p className="font-semibold">{a.title}</p>
                <p className="text-[var(--text-secondary)]">{a.body}</p>
              </div>
              <Badge variant={a.is_active ? "success" : "neutral"}>
                {a.is_active ? "Active" : "Inactive"}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
