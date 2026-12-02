import Link from "next/link";
import { Bell } from "lucide-react";
import { requireAuth } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV_ITEMS } from "@/components/customer/nav";
import { MarkNotificationsReadButton } from "@/components/customer/notifications-client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const auth = await requireAuth("/login?redirect=/notifications");
  const supabase = await createSupabaseServerClient();

  const { data: notifications } = supabase
    ? await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", auth.userId)
        .order("created_at", { ascending: false })
        .limit(40)
    : { data: [] };

  return (
    <DashboardShell
      title="Notifications"
      subtitle="Order updates, creator verification statuses, and platform notices."
      navItems={CUSTOMER_NAV_ITEMS}
      currentPath="/notifications"
    >
      <div className="flex justify-end">
        <MarkNotificationsReadButton />
      </div>

      {notifications && notifications.length > 0 ? (
        <div className="space-y-3">
          {notifications.map((n) => (
            <Card key={n.id}>
              <CardContent className="flex flex-wrap items-start justify-between gap-3 p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{n.title}</span>
                    {!n.is_read ? <Badge variant="accent">New</Badge> : null}
                  </div>
                  <p className="text-sm text-[var(--text-secondary)]">
                    {n.message}
                  </p>
                  {n.action_url ? (
                    <Link
                      href={n.action_url}
                      className="inline-block text-xs font-medium text-[var(--brand-accent)] hover:underline"
                    >
                      Open &rarr;
                    </Link>
                  ) : null}
                </div>
                <span className="text-xs text-[var(--text-muted)]">
                  {formatDate(n.created_at)}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications"
          description="You are all caught up."
        />
      )}
    </DashboardShell>
  );
}
