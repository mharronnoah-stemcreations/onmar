export interface SplitCalculationInput {
  subtotalCentavos: number;
  shippingCentavos: number;
  commissionBps: number;
}

export interface SplitCalculationResult {
  subtotalCentavos: number;
  shippingCentavos: number;
  grossTotalCentavos: number;
  commissionBps: number;
  commissionCentavos: number;
  sellerNetCentavos: number;
}

/**
 * Computes multi-vendor commission & net seller earnings using integer centavos.
 * Commission applies to product subtotal; shipping pass-through goes to the seller.
 */
export function calculateSellerOrderSplit(
  input: SplitCalculationInput,
): SplitCalculationResult {
  if (input.subtotalCentavos < 0 || input.shippingCentavos < 0) {
    throw new Error("Order amounts cannot be negative.");
  }
  if (input.commissionBps < 0 || input.commissionBps > 5000) {
    throw new Error("Commission basis points must be between 0 and 5000.");
  }

  const commissionCentavos = Math.round(
    (input.subtotalCentavos * input.commissionBps) / 10000,
  );
  const grossTotalCentavos = input.subtotalCentavos + input.shippingCentavos;
  const sellerNetCentavos = grossTotalCentavos - commissionCentavos;

  return {
    subtotalCentavos: input.subtotalCentavos,
    shippingCentavos: input.shippingCentavos,
    grossTotalCentavos,
    commissionBps: input.commissionBps,
    commissionCentavos,
    sellerNetCentavos,
  };
}

export interface LedgerRowLike {
  entry_type: string;
  amount_centavos: number;
  direction: "credit" | "debit";
}

export interface PayoutRowLike {
  amount_centavos: number;
  status: string;
}

export interface SellerFinancialSummary {
  grossSalesCentavos: number;
  platformCommissionsCentavos: number;
  refundDebitsCentavos: number;
  netEarningsCentavos: number;
  completedPayoutsCentavos: number;
  pendingPayoutsCentavos: number;
  availableBalanceCentavos: number;
}

export function computeSellerFinancialSummary(
  ledgerRows: LedgerRowLike[],
  payoutRows: PayoutRowLike[],
): SellerFinancialSummary {
  let grossSalesCentavos = 0;
  let platformCommissionsCentavos = 0;
  let refundDebitsCentavos = 0;
  let netEarningsCentavos = 0;

  for (const row of ledgerRows) {
    const amount = Number(row.amount_centavos) || 0;
    switch (row.entry_type) {
      case "gross_sale":
        grossSalesCentavos += amount;
        break;
      case "platform_commission":
        platformCommissionsCentavos += amount;
        break;
      case "commission_reversal":
        platformCommissionsCentavos -= amount;
        break;
      case "seller_earning":
        netEarningsCentavos += row.direction === "credit" ? amount : -amount;
        break;
      case "refund_debit":
        refundDebitsCentavos += amount;
        netEarningsCentavos -= amount;
        break;
      default:
        break;
    }
  }

  let completedPayoutsCentavos = 0;
  let pendingPayoutsCentavos = 0;
  for (const payout of payoutRows) {
    const amount = Number(payout.amount_centavos) || 0;
    if (payout.status === "completed") {
      completedPayoutsCentavos += amount;
    } else if (["requested", "approved", "processing"].includes(payout.status)) {
      pendingPayoutsCentavos += amount;
    }
  }

  const availableBalanceCentavos = Math.max(
    0,
    netEarningsCentavos - completedPayoutsCentavos - pendingPayoutsCentavos,
  );

  return {
    grossSalesCentavos,
    platformCommissionsCentavos,
    refundDebitsCentavos,
    netEarningsCentavos,
    completedPayoutsCentavos,
    pendingPayoutsCentavos,
    availableBalanceCentavos,
  };
}
