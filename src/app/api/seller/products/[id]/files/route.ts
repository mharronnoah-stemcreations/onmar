import { NextResponse, type NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  inspectUploadedFile,
  MAX_PAID_DIGITAL_FILE_BYTES,
  MAX_PUBLIC_IMAGE_BYTES,
} from "@/lib/security/file-signatures";
import { logAuditEvent, logSecurityEvent } from "@/lib/security/audit";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!auth.ctx.isSeller || !auth.ctx.sellerProfile) {
    return NextResponse.json({ error: "Seller privileges required." }, { status: 403 });
  }

  const { id: productId } = await context.params;
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Storage unavailable." }, { status: 503 });
  }

  const { data: product } = await admin
    .from("products")
    .select("id, seller_id")
    .eq("id", productId)
    .maybeSingle();

  if (!product || product.seller_id !== auth.ctx.sellerProfile.id) {
    return NextResponse.json(
      { error: "Product not found or access denied." },
      { status: 404 },
    );
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  const purpose = (formData?.get("purpose") as string) || "paid_deliverable";

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File upload is required." }, { status: 400 });
  }

  const isPublicImage = purpose === "product_image";
  const maxBytes = isPublicImage
    ? MAX_PUBLIC_IMAGE_BYTES
    : MAX_PAID_DIGITAL_FILE_BYTES;

  if (file.size > maxBytes) {
    return NextResponse.json(
      {
        error: `File exceeds ${Math.round(maxBytes / (1024 * 1024))} MB limit.`,
      },
      { status: 413 },
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = new Uint8Array(arrayBuffer);

  const inspection = await inspectUploadedFile({
    fileName: file.name,
    declaredMimeType: file.type || "application/octet-stream",
    buffer,
    maxBytes,
    allowWebpImageOnly: isPublicImage,
  });

  if (!inspection.valid) {
    await logSecurityEvent({
      eventType: "malicious_or_invalid_upload_rejected",
      severity: inspection.scanStatus === "infected" ? "high" : "medium",
      userId: auth.ctx.userId,
      ip: request.headers.get("x-forwarded-for"),
      endpoint: `/api/seller/products/${productId}/files`,
      details: {
        file_name: file.name.slice(0, 120),
        reason: inspection.reason,
        scan_status: inspection.scanStatus,
      },
    });
    return NextResponse.json(
      { error: inspection.reason ?? "File failed security validation." },
      { status: 400 },
    );
  }

  const safeBaseName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
  const storagePath = `${auth.ctx.sellerProfile.id}/${productId}/${Date.now()}_${safeBaseName}`;

  if (isPublicImage) {
    const { error: uploadErr } = await admin.storage
      .from("public-assets")
      .upload(storagePath, buffer, {
        contentType: inspection.detectedMimeType,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 500 });
    }

    const { data: pubUrl } = admin.storage
      .from("public-assets")
      .getPublicUrl(storagePath);

    await admin.from("product_images").insert({
      product_id: productId,
      storage_path: storagePath,
      public_url: pubUrl.publicUrl,
      alt_text: safeBaseName,
      is_primary: true,
    });

    return NextResponse.json({
      ok: true,
      publicUrl: pubUrl.publicUrl,
      detectedMimeType: inspection.detectedMimeType,
    });
  }

  const targetBucket =
    inspection.scanStatus === "clean"
      ? "paid-product-files"
      : "quarantine-uploads";

  const { error: uploadErr } = await admin.storage
    .from(targetBucket)
    .upload(storagePath, buffer, {
      contentType: inspection.detectedMimeType,
      upsert: false,
    });

  if (uploadErr) {
    return NextResponse.json({ error: uploadErr.message }, { status: 500 });
  }

  const { data: fileRecord, error: dbErr } = await admin
    .from("product_files")
    .insert({
      product_id: productId,
      seller_id: auth.ctx.sellerProfile.id,
      file_name: safeBaseName,
      storage_bucket: targetBucket,
      storage_path: storagePath,
      declared_mime_type: file.type || inspection.detectedMimeType,
      detected_mime_type: inspection.detectedMimeType,
      file_size_bytes: buffer.byteLength,
      sha256_checksum: inspection.sha256Checksum,
      scan_status: inspection.scanStatus,
      scan_details: {
        scanner: inspection.scannerUsed,
        note: inspection.reason ?? "Signature verified",
      },
    })
    .select("id, file_name, scan_status, detected_mime_type")
    .single();

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 500 });
  }

  await logAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: "seller",
    action: "paid_product_file_uploaded",
    resourceType: "product_files",
    resourceId: fileRecord?.id ?? null,
    details: {
      product_id: productId,
      scan_status: inspection.scanStatus,
      detected_mime: inspection.detectedMimeType,
    },
  });

  return NextResponse.json({ ok: true, file: fileRecord });
}
