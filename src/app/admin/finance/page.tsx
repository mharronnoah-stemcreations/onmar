import { requireSuperAdmin } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatCurrency, formatDate } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV_ITEMS } from "@/components/admin/nav";
import { AdminActionButton } from "@/components/admin/admin-action-controls";
import { CommissionSettingsForm } from "@/components/admin/commission-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdminFinancePage() {
  await requireSuperAdmin();
  const admin = createSupabaseAdminClient();

  const [{ data: comm }, { data: payouts }, { data: refunds }, { data: orders }] =
    admin
      ? await Promise.all([
          admin
            .from("commission_settings")
            .select("*")
            .eq("is_active", true)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
          admin
            .from("seller_payouts")
            .select("*, seller:seller_profiles(studio_name)")
            .order("requested_at", { ascending: false })
            .limit(30),
          admin
            .from("refunds")
            .select("*, order:orders(order_number)")
            .order("created_at", { ascending: false })
            .limit(30),
          admin
            .from("orders")
            .select("id, order_number, total_centavos, payment_status, status, created_at")
            .order("created_at", { ascending: false })
            .limit(20),
        ])
      : [{ data: null }, { data: [] }, { data: [] }, { data: [] }];

  return (
    <DashboardShell
      title="Orders, Finance & Payout Oversight"
      subtitle="Configure marketplace commission rates, approve seller withdrawals, and review refund requests."
      navItems={ADMIN_NAV_ITEMS}
      currentPath="/admin/finance"
    >
      <CommissionSettingsForm
        currentBps={Number(comm?.default_commission_bps ?? 1000)}
        currentMinPayoutPesos={Number(comm?.min_payout_centavos ?? 50000) / 100}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Seller Payout Requests</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(payouts ?? []).length > 0 ? (
              (payouts ?? []).map((p) => {
                const seller = Array.isArray(p.seller) ? p.seller[0] : p.seller;
                return (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded border border-[var(--border-default)] p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-sm">
                        {seller?.studio_name} &middot;{" "}
                        {formatCurrency(p.amount_centavos)}
                      </p>
                      <p className="text-[var(--text-muted)]">
                        {p.payout_method} &middot; {formatDate(p.requested_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={p.status === "completed" ? "success" : "warning"}>
                        {p.status}
                      </Badge>
                      {p.status === "requested" ? (
                        <>
                          <AdminActionButton
                            label="Mark Completed"
                            variant="secondary"
                            payload={{
                              action: "process_payout",
                              payoutId: p.id,
                              decision: "complete",
                            }}
                          />
                          <AdminActionButton
                            label="Reject"
                            variant="danger"
                            payload={{
                              action: "process_payout",
                              payoutId: p.id,
                              decision: "reject",
                            }}
                          />
                        </>
                      ) : null}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                No seller payout requests yet.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Refund Requests</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(refunds ?? []).length > 0 ? (
              (refunds ?? []).map((r) => {
                const ord = Array.isArray(r.order) ? r.order[0] : r.order;
                return (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded border border-[var(--border-default)] p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-sm">
                        {ord?.order_number} &middot;{" "}
                        {formatCurrency(r.amount_centavos)}
                      </p>
                      <p className="text-[var(--text-secondary)]">{r.reason}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={r.status === "processed" ? "success" : "warning"}>
                        {r.status}
                      </Badge>
                      {r.status === "requested" ? (
                        <>
                          <AdminActionButton
                            label="Approve Refund"
                            variant="danger"
                            payload={{
                              action: "process_refund",
                              refundId: r.id,
                              decision: "approve",
                            }}
                          />
                          <AdminActionButton
                            label="Reject"
                            payload={{
                              action: "process_refund",
                              refundId: r.id,
                              decision: "reject",
                            }}
                          />
                        </>
                      ) : null}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                No refund requests submitted.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Marketplace Orders</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {(orders ?? []).map((o) => (
            <div
              key={o.id}
              className="flex items-center justify-between rounded border border-[var(--border-default)] p-2.5"
            >
              <span>
                <strong>{o.order_number}</strong> &middot;{" "}
                {formatDate(o.created_at)}
              </span>
              <div className="flex items-center gap-3">
                <Badge variant={o.payment_status === "paid" ? "success" : "warning"}>
                  {o.payment_status}
                </Badge>
                <span className="font-semibold">
                  {formatCurrency(o.total_centavos)}
                </span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
