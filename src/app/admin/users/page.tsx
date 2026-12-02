import { requireSuperAdmin } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatDate } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV_ITEMS } from "@/components/admin/nav";
import { AdminActionButton } from "@/components/admin/admin-action-controls";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  await requireSuperAdmin();
  const admin = createSupabaseAdminClient();

  const { data: users } = admin
    ? await admin
        .from("profiles")
        .select("id, email, full_name, account_status, created_at, user_roles(role, is_active)")
        .order("created_at", { ascending: false })
        .limit(50)
    : { data: [] };

  return (
    <DashboardShell
      title="User Management"
      subtitle="Inspect user roles and enforce account suspensions or reinstatements."
      navItems={ADMIN_NAV_ITEMS}
      currentPath="/admin/users"
    >
      <div className="space-y-3">
        {(users ?? []).map((user) => {
          const roles = ((user.user_roles ?? []) as Array<{ role: string; is_active: boolean }>)
            .filter((r) => r.is_active)
            .map((r) => r.role);

          return (
            <Card key={user.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">
                      {user.full_name || user.email}
                    </span>
                    <Badge variant={user.account_status === "active" ? "success" : "danger"}>
                      {user.account_status}
                    </Badge>
                    {roles.map((r) => (
                      <Badge key={r} variant="neutral">
                        {r}
                      </Badge>
                    ))}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    {user.email} &middot; Joined {formatDate(user.created_at)}
                  </p>
                </div>

                {!roles.includes("super_admin") ? (
                  user.account_status === "active" ? (
                    <AdminActionButton
                      label="Suspend User"
                      variant="danger"
                      confirmText={`Suspend ${user.email}?`}
                      payload={{
                        action: "toggle_user_suspension",
                        userId: user.id,
                        suspend: true,
                        reason: "Suspended via administrator panel",
                      }}
                    />
                  ) : (
                    <AdminActionButton
                      label="Reinstate"
                      variant="secondary"
                      payload={{
                        action: "toggle_user_suspension",
                        userId: user.id,
                        suspend: false,
                      }}
                    />
                  )
                ) : (
                  <Badge variant="accent">Protected Owner</Badge>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </DashboardShell>
  );
}
