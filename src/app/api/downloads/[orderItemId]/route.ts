import { NextResponse, type NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { logAuditEvent, logSecurityEvent } from "@/lib/security/audit";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ orderItemId: string }> },
) {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { orderItemId } = await context.params;
  const fileIdParam = request.nextUrl.searchParams.get("fileId");

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Storage unavailable." }, { status: 503 });
  }

  const { data: orderItem } = await admin
    .from("order_items")
    .select(
      `
      id, product_id, digital_entitlement_active, download_count,
      order:orders!inner(id, customer_id, payment_status)
      `,
    )
    .eq("id", orderItemId)
    .maybeSingle();

  const orderObj = Array.isArray(orderItem?.order)
    ? orderItem.order[0]
    : orderItem?.order;

  if (!orderItem || !orderObj) {
    return NextResponse.json({ error: "Purchase item not found." }, { status: 404 });
  }

  if (orderObj.customer_id !== auth.ctx.userId) {
    await logSecurityEvent({
      eventType: "unauthorized_digital_download_attempt",
      severity: "high",
      userId: auth.ctx.userId,
      ip: request.headers.get("x-forwarded-for"),
      endpoint: `/api/downloads/${orderItemId}`,
      details: { order_item_id: orderItemId },
    });
    return NextResponse.json(
      { error: "You are not authorized to download this file." },
      { status: 403 },
    );
  }

  if (
    orderObj.payment_status !== "paid" ||
    !orderItem.digital_entitlement_active
  ) {
    return NextResponse.json(
      { error: "Digital download is locked until payment is verified." },
      { status: 403 },
    );
  }

  let fileQuery = admin
    .from("product_files")
    .select("id, file_name, storage_bucket, storage_path, scan_status")
    .eq("product_id", orderItem.product_id)
    .eq("is_active", true)
    .eq("scan_status", "clean");

  if (fileIdParam) {
    fileQuery = fileQuery.eq("id", fileIdParam);
  }

  const { data: files } = await fileQuery.limit(1);
  const targetFile = files?.[0];

  if (!targetFile) {
    return NextResponse.json(
      { error: "No verified clean digital file is available for this resource." },
      { status: 404 },
    );
  }

  // Generate 60-second signed URL from private Supabase Storage bucket
  const { data: signedData, error: signErr } = await admin.storage
    .from(targetFile.storage_bucket)
    .createSignedUrl(targetFile.storage_path, 60, {
      download: targetFile.file_name,
    });

  if (signErr || !signedData?.signedUrl) {
    return NextResponse.json(
      { error: "Unable to generate download link." },
      { status: 500 },
    );
  }

  await admin
    .from("order_items")
    .update({
      download_count: Number(orderItem.download_count ?? 0) + 1,
      last_downloaded_at: new Date().toISOString(),
    })
    .eq("id", orderItem.id);

  await logAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: "customer",
    action: "digital_resource_downloaded",
    resourceType: "product_files",
    resourceId: targetFile.id,
    details: { order_item_id: orderItem.id, product_id: orderItem.product_id },
  });

  return NextResponse.json({
    ok: true,
    fileName: targetFile.file_name,
    signedUrl: signedData.signedUrl,
    expiresInSeconds: 60,
  });
}
