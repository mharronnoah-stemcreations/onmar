import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireApiAuth } from "@/lib/auth/session";
import { sellerFulfillmentUpdateSchema } from "@/lib/validators";
import { logAuditEvent } from "@/lib/security/audit";

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!auth.ctx.isSeller || !auth.ctx.sellerProfile) {
    return NextResponse.json({ error: "Seller privileges required." }, { status: 403 });
  }

  const parsed = sellerFulfillmentUpdateSchema.safeParse(
    await request.json().catch(() => ({})),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid fulfillment update." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const { data: sub } = await supabase
    .from("seller_orders")
    .select("id, order_id, seller_id, status")
    .eq("id", parsed.data.sellerOrderId)
    .eq("seller_id", auth.ctx.sellerProfile.id)
    .maybeSingle();

  if (!sub) {
    return NextResponse.json({ error: "Suborder not found." }, { status: 404 });
  }

  const nowIso = new Date().toISOString();
  const updatePayload: Record<string, unknown> = {
    status: parsed.data.status,
    carrier_name: parsed.data.carrierName || null,
    tracking_number: parsed.data.trackingNumber || null,
    fulfillment_notes: parsed.data.fulfillmentNotes || null,
  };
  if (parsed.data.status === "shipped") updatePayload.shipped_at = nowIso;
  if (parsed.data.status === "delivered") updatePayload.delivered_at = nowIso;

  const { error } = await supabase
    .from("seller_orders")
    .update(updatePayload)
    .eq("id", sub.id)
    .eq("seller_id", auth.ctx.sellerProfile.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await supabase.from("order_status_history").insert({
    order_id: sub.order_id,
    seller_order_id: sub.id,
    previous_status: sub.status,
    new_status: parsed.data.status,
    changed_by: auth.ctx.userId,
    note: parsed.data.fulfillmentNotes || "Seller updated fulfillment status",
  });

  await logAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: "seller",
    action: "seller_order_fulfillment_updated",
    resourceType: "seller_orders",
    resourceId: sub.id,
    details: { status: parsed.data.status },
  });

  return NextResponse.json({ ok: true });
}
