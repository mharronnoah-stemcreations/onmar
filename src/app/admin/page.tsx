import {
  AlertTriangle,
  BookOpen,
  Coins,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";
import { getPlatformConfigurationStatus } from "@/config/env";
import { requireSuperAdmin } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatCurrency, formatDate } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV_ITEMS } from "@/components/admin/nav";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await requireSuperAdmin();
  const admin = createSupabaseAdminClient();
  const configStatus = getPlatformConfigurationStatus();

  if (!admin) {
    return (
      <DashboardShell
        title="Super Administrator Control Center"
        subtitle="Service role configuration missing."
        navItems={ADMIN_NAV_ITEMS}
        currentPath="/admin"
      >
        <p className="text-sm text-[var(--status-danger)]">
          SUPABASE_SERVICE_ROLE_KEY is required for full administrative queries.
        </p>
      </DashboardShell>
    );
  }

  const [
    usersCountRes,
    sellersCountRes,
    pendingAppsRes,
    pendingProdsRes,
    publishedProdsRes,
    ordersRes,
    ledgerRes,
    refundsRes,
    payoutsRes,
    openProdReportsRes,
    openSellerReportsRes,
    recentUsersRes,
    recentPaymentsRes,
  ] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }),
    admin.from("seller_profiles").select("id", { count: "exact", head: true }),
    admin
      .from("seller_applications")
      .select("id", { count: "exact", head: true })
      .in("status", ["pending", "under_review"]),
    admin
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending_review"),
    admin
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("status", "published"),
    admin.from("orders").select("id", { count: "exact", head: true }),
    admin.from("financial_ledger").select("entry_type, amount_centavos"),
    admin.from("refunds").select("amount_centavos, status"),
    admin.from("seller_payouts").select("amount_centavos, status"),
    admin
      .from("product_reports")
      .select("id", { count: "exact", head: true })
      .eq("status", "open"),
    admin
      .from("seller_reports")
      .select("id", { count: "exact", head: true })
      .eq("status", "open"),
    admin
      .from("profiles")
      .select("id, full_name, email, account_status, created_at")
      .order("created_at", { ascending: false })
      .limit(6),
    admin
      .from("payments")
      .select("id, provider, amount_centavos, status, created_at")
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  let grossSalesCentavos = 0;
  let commissionCentavos = 0;
  for (const row of ledgerRes.data ?? []) {
    if (row.entry_type === "gross_sale") {
      grossSalesCentavos += Number(row.amount_centavos);
    } else if (row.entry_type === "platform_commission") {
      commissionCentavos += Number(row.amount_centavos);
    }
  }

  const refundTotalCentavos = (refundsRes.data ?? [])
    .filter((r) => r.status === "processed")
    .reduce((sum, r) => sum + Number(r.amount_centavos), 0);

  const payoutTotalCentavos = (payoutsRes.data ?? [])
    .filter((p) => p.status === "completed")
    .reduce((sum, p) => sum + Number(p.amount_centavos), 0);

  const openReports =
    (openProdReportsRes.count ?? 0) + (openSellerReportsRes.count ?? 0);

  return (
    <DashboardShell
      title="Super Administrator Overview"
      subtitle="Live marketplace telemetry queried directly from Supabase PostgreSQL."
      navItems={ADMIN_NAV_ITEMS}
      currentPath="/admin"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Registered Users"
          value={usersCountRes.count ?? 0}
          hint={`${sellersCountRes.count ?? 0} seller studios`}
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label="Moderation Queue"
          value={(pendingAppsRes.count ?? 0) + (pendingProdsRes.count ?? 0)}
          hint={`${pendingAppsRes.count ?? 0} seller apps · ${pendingProdsRes.count ?? 0} products`}
          icon={<Store className="h-5 w-5" />}
        />
        <StatCard
          label="Published Resources"
          value={publishedProdsRes.count ?? 0}
          hint={`${ordersRes.count ?? 0} total orders`}
          icon={<BookOpen className="h-5 w-5" />}
        />
        <StatCard
          label="Open Reports"
          value={openReports}
          hint="Product & seller complaints"
          icon={<AlertTriangle className="h-5 w-5" />}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Gross Marketplace Sales"
          value={formatCurrency(grossSalesCentavos)}
          icon={<Coins className="h-5 w-5" />}
        />
        <StatCard
          label="Platform Commission"
          value={formatCurrency(commissionCentavos)}
        />
        <StatCard
          label="Processed Refunds"
          value={formatCurrency(refundTotalCentavos)}
        />
        <StatCard
          label="Completed Seller Payouts"
          value={formatCurrency(payoutTotalCentavos)}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Registrations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(recentUsersRes.data ?? []).map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded border border-[var(--border-default)] p-2.5"
              >
                <div>
                  <p className="font-medium">{u.full_name || u.email}</p>
                  <p className="text-[var(--text-muted)]">{u.email}</p>
                </div>
                <div className="text-right">
                  <Badge variant={u.account_status === "active" ? "success" : "danger"}>
                    {u.account_status}
                  </Badge>
                  <p className="mt-1 text-[var(--text-muted)]">
                    {formatDate(u.created_at)}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Payment Attempts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(recentPaymentsRes.data ?? []).length > 0 ? (
              (recentPaymentsRes.data ?? []).map((pay) => (
                <div
                  key={pay.id}
                  className="flex items-center justify-between rounded border border-[var(--border-default)] p-2.5"
                >
                  <div>
                    <p className="font-medium">{pay.provider}</p>
                    <p className="text-[var(--text-muted)]">
                      {formatDate(pay.created_at)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">
                      {formatCurrency(pay.amount_centavos)}
                    </p>
                    <Badge variant={pay.status === "succeeded" ? "success" : "warning"}>
                      {pay.status}
                    </Badge>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-[var(--text-muted)]">No payment records yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-[var(--brand-accent)]" />
            Environment &amp; External Integration Readiness
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {configStatus.map((item) => (
            <div
              key={item.key}
              className="flex items-start justify-between gap-2 rounded border border-[var(--border-default)] p-3 text-xs"
            >
              <div>
                <p className="font-semibold">{item.label}</p>
                <p className="mt-0.5 text-[var(--text-muted)]">{item.purpose}</p>
              </div>
              <Badge variant={item.configured ? "success" : "warning"}>
                {item.configured ? "Configured" : "Pending"}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
