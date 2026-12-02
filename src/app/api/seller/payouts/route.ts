import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireApiAuth } from "@/lib/auth/session";
import { computeSellerFinancialSummary } from "@/lib/payments/ledger";
import { payoutAccountSchema, payoutRequestSchema } from "@/lib/validators";
import { logAuditEvent } from "@/lib/security/audit";

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!auth.ctx.isSeller || !auth.ctx.sellerProfile) {
    return NextResponse.json({ error: "Seller privileges required." }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const sellerId = auth.ctx.sellerProfile.id;

  if (body.action === "save_payout_account") {
    const parsed = payoutAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payout account." },
        { status: 400 },
      );
    }

    const { error } = await supabase.from("seller_payout_accounts").upsert(
      {
        seller_id: sellerId,
        payout_method: parsed.data.payoutMethod,
        account_holder_name: parsed.data.accountHolderName,
        institution_name: parsed.data.institutionName,
        masked_account_number: parsed.data.maskedAccountNumber,
      },
      { onConflict: "seller_id" },
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  const parsed = payoutRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payout request." },
      { status: 400 },
    );
  }

  const requestedCentavos = Math.round(parsed.data.amountPesos * 100);

  const [{ data: payoutAccount }, { data: ledgerRows }, { data: existingPayouts }, { data: commission }] =
    await Promise.all([
      supabase
        .from("seller_payout_accounts")
        .select("*")
        .eq("seller_id", sellerId)
        .maybeSingle(),
      supabase
        .from("financial_ledger")
        .select("entry_type, amount_centavos, direction")
        .eq("seller_id", sellerId),
      supabase
        .from("seller_payouts")
        .select("amount_centavos, status")
        .eq("seller_id", sellerId),
      supabase
        .from("commission_settings")
        .select("min_payout_centavos")
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  if (!payoutAccount) {
    return NextResponse.json(
      { error: "Configure your payout account before requesting a withdrawal." },
      { status: 400 },
    );
  }

  const minPayoutCentavos = Number(commission?.min_payout_centavos ?? 50000);
  if (requestedCentavos < minPayoutCentavos) {
    return NextResponse.json(
      {
        error: `Minimum payout threshold is PHP ${(minPayoutCentavos / 100).toFixed(2)}.`,
      },
      { status: 400 },
    );
  }

  const summary = computeSellerFinancialSummary(
    (ledgerRows ?? []) as Array<{
      entry_type: string;
      amount_centavos: number;
      direction: "credit" | "debit";
    }>,
    (existingPayouts ?? []) as Array<{ amount_centavos: number; status: string }>,
  );

  if (requestedCentavos > summary.availableBalanceCentavos) {
    return NextResponse.json(
      { error: "Requested payout exceeds available cleared balance." },
      { status: 400 },
    );
  }

  const { data: payout, error } = await supabase
    .from("seller_payouts")
    .insert({
      seller_id: sellerId,
      amount_centavos: requestedCentavos,
      currency: "PHP",
      payout_method: payoutAccount.payout_method,
      destination_summary: {
        institution: payoutAccount.institution_name,
        masked_account: payoutAccount.masked_account_number,
        account_holder: payoutAccount.account_holder_name,
      },
      status: "requested",
      requested_by: auth.ctx.userId,
      reference_note: parsed.data.referenceNote,
    })
    .select("id")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await logAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: "seller",
    action: "seller_payout_requested",
    resourceType: "seller_payouts",
    resourceId: payout?.id ?? null,
    details: { amount_centavos: requestedCentavos },
  });

  return NextResponse.json({ ok: true, payoutId: payout?.id });
}
