import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireApiAuth } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/security/audit";

const refundRequestSchema = z.object({
  orderId: z.string().uuid(),
  sellerOrderId: z.string().uuid().nullable().optional(),
  reason: z.string().trim().min(10).max(1500),
});

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const parsed = refundRequestSchema.safeParse(
    await request.json().catch(() => ({})),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid refund request." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const { data: order } = await supabase
    .from("orders")
    .select("id, customer_id, payment_status, total_centavos")
    .eq("id", parsed.data.orderId)
    .eq("customer_id", auth.ctx.userId)
    .maybeSingle();

  if (!order || order.payment_status !== "paid") {
    return NextResponse.json(
      { error: "Only paid orders owned by your account can request a refund." },
      { status: 400 },
    );
  }

  const { data: payment } = await supabase
    .from("payments")
    .select("id, amount_centavos")
    .eq("order_id", order.id)
    .eq("status", "succeeded")
    .maybeSingle();

  if (!payment) {
    return NextResponse.json(
      { error: "No verified payment found for this order." },
      { status: 400 },
    );
  }

  const { data: created, error } = await supabase
    .from("refunds")
    .insert({
      order_id: order.id,
      seller_order_id: parsed.data.sellerOrderId ?? null,
      payment_id: payment.id,
      requested_by: auth.ctx.userId,
      amount_centavos: order.total_centavos,
      reason: parsed.data.reason,
      status: "requested",
    })
    .select("id")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await logAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: "customer",
    action: "refund_requested",
    resourceType: "refunds",
    resourceId: created?.id ?? null,
    details: { order_id: order.id },
  });

  return NextResponse.json({ ok: true, refundId: created?.id });
}
