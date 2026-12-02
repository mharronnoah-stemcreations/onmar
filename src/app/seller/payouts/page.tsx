import { requireSeller } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { computeSellerFinancialSummary } from "@/lib/payments/ledger";
import { formatCurrency } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { SELLER_NAV_ITEMS } from "@/components/seller/nav";
import { SellerPayoutsClient } from "@/components/seller/payouts-client";
import { StatCard } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export default async function SellerPayoutsPage() {
  const auth = await requireSeller();
  const sellerId = auth.sellerProfile.id;
  const supabase = await createSupabaseServerClient();

  let ledgerRows: Array<{
    entry_type: string;
    amount_centavos: number;
    direction: "credit" | "debit";
  }> = [];
  let payoutRows: Array<{
    id: string;
    amount_centavos: number;
    payout_method: string;
    status: string;
    requested_at: string;
    reference_note: string | null;
  }> = [];
  let payoutAccount: {
    payout_method: string;
    account_holder_name: string;
    institution_name: string;
    masked_account_number: string;
  } | null = null;
  let minPayoutCentavos = 50000;

  if (supabase) {
    const [{ data: ledger }, { data: payouts }, { data: acct }, { data: comm }] =
      await Promise.all([
        supabase
          .from("financial_ledger")
          .select("entry_type, amount_centavos, direction")
          .eq("seller_id", sellerId),
        supabase
          .from("seller_payouts")
          .select("id, amount_centavos, payout_method, status, requested_at, reference_note")
          .eq("seller_id", sellerId)
          .order("requested_at", { ascending: false }),
        supabase
          .from("seller_payout_accounts")
          .select("payout_method, account_holder_name, institution_name, masked_account_number")
          .eq("seller_id", sellerId)
          .maybeSingle(),
        supabase
          .from("commission_settings")
          .select("min_payout_centavos")
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

    ledgerRows = (ledger ?? []) as typeof ledgerRows;
    payoutRows = (payouts ?? []) as typeof payoutRows;
    payoutAccount = acct;
    minPayoutCentavos = Number(comm?.min_payout_centavos ?? 50000);
  }

  const summary = computeSellerFinancialSummary(ledgerRows, payoutRows);

  return (
    <DashboardShell
      title="Earnings & Payouts"
      subtitle="Server-verified revenue, commission deductions, and payout withdrawals."
      navItems={SELLER_NAV_ITEMS}
      currentPath="/seller/payouts"
    >
      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard
          label="Gross Sales"
          value={formatCurrency(summary.grossSalesCentavos)}
        />
        <StatCard
          label="Commissions"
          value={formatCurrency(summary.platformCommissionsCentavos)}
        />
        <StatCard
          label="Completed Payouts"
          value={formatCurrency(summary.completedPayoutsCentavos)}
        />
        <StatCard
          label="Available Balance"
          value={formatCurrency(summary.availableBalanceCentavos)}
        />
      </div>

      <SellerPayoutsClient
        availableBalanceCentavos={summary.availableBalanceCentavos}
        minPayoutCentavos={minPayoutCentavos}
        payoutAccount={payoutAccount}
        payoutHistory={payoutRows}
      />
    </DashboardShell>
  );
}
