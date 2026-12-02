import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireApiAuth } from "@/lib/auth/session";
import { productFormSchema } from "@/lib/validators";
import { logAuditEvent } from "@/lib/security/audit";

export async function PATCH(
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

  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const { data: existing } = await supabase
    .from("products")
    .select("id, seller_id, status")
    .eq("id", id)
    .maybeSingle();

  if (!existing || existing.seller_id !== auth.ctx.sellerProfile.id) {
    return NextResponse.json(
      { error: "Product not found or access denied." },
      { status: 404 },
    );
  }

  if (body.archiveOnly === true) {
    await supabase
      .from("products")
      .update({ status: "archived" })
      .eq("id", id)
      .eq("seller_id", auth.ctx.sellerProfile.id);

    await logAuditEvent({
      actorId: auth.ctx.userId,
      actorRole: "seller",
      action: "product_archived",
      resourceType: "products",
      resourceId: id,
    });
    return NextResponse.json({ ok: true });
  }

  const parsed = productFormSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid product update." },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const seller = auth.ctx.sellerProfile;
  let nextStatus = existing.status;

  if (data.action === "save_draft") nextStatus = "draft";
  else if (data.action === "submit_review") nextStatus = "pending_review";
  else if (data.action === "publish_direct") {
    if (seller.can_direct_publish && seller.verification_status === "verified") {
      nextStatus = "published";
    } else {
      return NextResponse.json(
        { error: "Direct publish permission not granted." },
        { status: 403 },
      );
    }
  }

  const { error } = await supabase
    .from("products")
    .update({
      category_id: data.categoryId ?? null,
      subject_id: data.subjectId ?? null,
      academic_level_id: data.academicLevelId ?? null,
      title: data.title,
      slug: data.slug,
      short_summary: data.shortSummary,
      description: data.description,
      learning_objectives: data.learningObjectives,
      tags: data.tags,
      product_type: data.productType,
      status: nextStatus,
      price_centavos: Math.round(data.pricePesos * 100),
      compare_at_centavos:
        typeof data.compareAtPesos === "number"
          ? Math.round(data.compareAtPesos * 100)
          : null,
    })
    .eq("id", id)
    .eq("seller_id", seller.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await supabase
    .from("product_inventory")
    .update({
      stock_quantity: data.stockQuantity,
      shipping_fee_centavos: Math.round(data.shippingFeePesos * 100),
      requires_shipping:
        data.productType === "physical" ||
        data.productType === "hybrid" ||
        data.requiresShipping,
    })
    .eq("product_id", id)
    .is("variant_id", null);

  return NextResponse.json({ ok: true });
}
