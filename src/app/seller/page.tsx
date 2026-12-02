import Link from "next/link";
import {
  BookOpen,
  Coins,
  Package,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { requireSeller } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { computeSellerFinancialSummary } from "@/lib/payments/ledger";
import { formatCurrency, formatDate } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { SELLER_NAV_ITEMS } from "@/components/seller/nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export default async function SellerDashboardPage() {
  const auth = await requireSeller();
  const seller = auth.sellerProfile;
  const supabase = await createSupabaseServerClient();

  let totalProducts = 0;
  let publishedProducts = 0;
  let pendingProducts = 0;
  let totalOrders = 0;
  let ledgerRows: Array<{
    id: string;
    entry_type: string;
    amount_centavos: number;
    direction: "credit" | "debit";
    description: string;
    created_at: string;
  }> = [];
  let payoutRows: Array<{ amount_centavos: number; status: string }> = [];

  if (supabase) {
    const [{ data: products }, { count: ordCount }, { data: ledger }, { data: payouts }] =
      await Promise.all([
        supabase
          .from("products")
          .select("id, status")
          .eq("seller_id", seller.id),
        supabase
          .from("seller_orders")
          .select("id", { count: "exact", head: true })
          .eq("seller_id", seller.id),
        supabase
          .from("financial_ledger")
          .select("id, entry_type, amount_centavos, direction, description, created_at")
          .eq("seller_id", seller.id)
          .order("created_at", { ascending: false })
          .limit(200),
        supabase
          .from("seller_payouts")
          .select("amount_centavos, status")
          .eq("seller_id", seller.id),
      ]);

    totalProducts = products?.length ?? 0;
    publishedProducts = (products ?? []).filter(
      (p) => p.status === "published",
    ).length;
    pendingProducts = (products ?? []).filter(
      (p) => p.status === "pending_review",
    ).length;
    totalOrders = ordCount ?? 0;
    ledgerRows = (ledger ?? []) as typeof ledgerRows;
    payoutRows = (payouts ?? []) as typeof payoutRows;
  }

  const financials = computeSellerFinancialSummary(ledgerRows, payoutRows);

  return (
    <DashboardShell
      title={`${seller.studio_name} — Workspace`}
      subtitle={`Public storefront: /studio/${seller.slug}`}
      navItems={SELLER_NAV_ITEMS}
      currentPath="/seller"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge variant={seller.verification_status === "verified" ? "success" : "warning"}>
            {seller.verification_status}
          </Badge>
          {seller.can_direct_publish ? (
            <Badge variant="accent">Trusted Direct Publishing Enabled</Badge>
          ) : (
            <Badge variant="neutral">Standard Admin Moderation</Badge>
          )}
        </div>
        <div className="flex gap-2">
          <Link href={`/studio/${seller.slug}`}>
            <Button variant="outline" size="sm">View Public Studio</Button>
          </Link>
          <Link href="/seller/products/new">
            <Button variant="primary" size="sm">+ Create Resource</Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Published Resources"
          value={`${publishedProducts} / ${totalProducts}`}
          hint={`${pendingProducts} awaiting review`}
          icon={<BookOpen className="h-5 w-5" />}
        />
        <StatCard
          label="Suborders"
          value={totalOrders}
          icon={<Package className="h-5 w-5" />}
        />
        <StatCard
          label="Gross Sales"
          value={formatCurrency(financials.grossSalesCentavos)}
          hint={`Commissions: ${formatCurrency(financials.platformCommissionsCentavos)}`}
          icon={<TrendingUp className="h-5 w-5" />}
        />
        <StatCard
          label="Available Balance"
          value={formatCurrency(financials.availableBalanceCentavos)}
          hint={`Net Earnings: ${formatCurrency(financials.netEarningsCentavos)}`}
          icon={<Wallet className="h-5 w-5" />}
        />
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Coins className="h-4 w-4 text-[var(--brand-accent)]" />
              Recent Financial Ledger Entries
            </CardTitle>
            <Link
              href="/seller/payouts"
              className="text-xs font-medium text-[var(--brand-accent)] hover:underline"
            >
              Manage Payouts &rarr;
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {ledgerRows.length > 0 ? (
            <div className="space-y-2 text-xs">
              {ledgerRows.slice(0, 10).map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--border-default)] p-2.5"
                >
                  <div>
                    <p className="font-medium text-[var(--text-primary)]">
                      {entry.description}
                    </p>
                    <p className="text-[var(--text-muted)]">
                      {entry.entry_type} &middot; {formatDate(entry.created_at)}
                    </p>
                  </div>
                  <span
                    className={`font-semibold ${
                      entry.direction === "credit"
                        ? "text-[var(--status-success)]"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    {entry.direction === "credit" ? "+" : "-"}
                    {formatCurrency(entry.amount_centavos)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[var(--text-secondary)]">
              No settled financial transactions recorded yet.
            </p>
          )}
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
