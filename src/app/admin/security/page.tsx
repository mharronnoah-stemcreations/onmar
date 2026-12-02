import { requireSuperAdmin } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatDate } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV_ITEMS } from "@/components/admin/nav";
import { AdminActionButton } from "@/components/admin/admin-action-controls";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdminSecurityPage() {
  await requireSuperAdmin();
  const admin = createSupabaseAdminClient();

  const [{ data: securityEvents }, { data: auditLogs }, { data: modLogs }] =
    admin
      ? await Promise.all([
          admin
            .from("security_events")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(30),
          admin
            .from("audit_logs")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(30),
          admin
            .from("moderation_logs")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(20),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }];

  return (
    <DashboardShell
      title="Security Monitoring & Immutable Audit Logs"
      subtitle="Review authentication alerts, privilege changes, moderation actions, and security events."
      navItems={ADMIN_NAV_ITEMS}
      currentPath="/admin/security"
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Security Events</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {(securityEvents ?? []).length > 0 ? (
            (securityEvents ?? []).map((evt) => (
              <div
                key={evt.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded border border-[var(--border-default)] p-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{evt.event_type}</span>
                    <Badge
                      variant={
                        evt.severity === "critical" || evt.severity === "high"
                          ? "danger"
                          : "warning"
                      }
                    >
                      {evt.severity}
                    </Badge>
                  </div>
                  <p className="text-[var(--text-muted)]">
                    Endpoint: {evt.endpoint || "—"} &middot;{" "}
                    {formatDate(evt.created_at)}
                  </p>
                </div>
                {!evt.resolved ? (
                  <AdminActionButton
                    label="Mark Resolved"
                    payload={{ action: "resolve_security_event", eventId: evt.id }}
                  />
                ) : (
                  <Badge variant="success">Resolved</Badge>
                )}
              </div>
            ))
          ) : (
            <p className="text-[var(--text-muted)]">No security alerts recorded.</p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Immutable Audit Log</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(auditLogs ?? []).map((log) => (
              <div
                key={log.id}
                className="rounded border border-[var(--border-default)] p-2.5"
              >
                <div className="flex justify-between">
                  <span className="font-semibold">{log.action}</span>
                  <span className="text-[var(--text-muted)]">
                    {formatDate(log.created_at)}
                  </span>
                </div>
                <p className="text-[var(--text-muted)]">
                  Role: {log.actor_role} &middot; Resource: {log.resource_type}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Immutable Moderation Log</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(modLogs ?? []).map((log) => (
              <div
                key={log.id}
                className="rounded border border-[var(--border-default)] p-2.5"
              >
                <div className="flex justify-between">
                  <span className="font-semibold">{log.action}</span>
                  <span className="text-[var(--text-muted)]">
                    {formatDate(log.created_at)}
                  </span>
                </div>
                <p className="text-[var(--text-muted)]">
                  Target: {log.target_type} ({log.target_id.slice(0, 8)}...)
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
