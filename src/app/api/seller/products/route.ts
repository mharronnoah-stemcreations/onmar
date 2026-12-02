import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireApiAuth } from "@/lib/auth/session";
import { productFormSchema } from "@/lib/validators";
import { logAuditEvent } from "@/lib/security/audit";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!auth.ctx.isSeller || !auth.ctx.sellerProfile) {
    return NextResponse.json({ error: "Seller privileges required." }, { status: 403 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const { data } = await supabase
    .from("products")
    .select(
      `
      *,
      category:categories(id, name, slug),
      subject:subjects(id, name, slug),
      academic_level:academic_levels(id, name, slug),
      inventory:product_inventory(*),
      files:product_files(id, file_name, detected_mime_type, file_size_bytes, scan_status, version_label, created_at)
      `,
    )
    .eq("seller_id", auth.ctx.sellerProfile.id)
    .order("updated_at", { ascending: false });

  return NextResponse.json({ products: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!auth.ctx.isSeller || !auth.ctx.sellerProfile) {
    return NextResponse.json({ error: "Seller privileges required." }, { status: 403 });
  }

  const parsed = productFormSchema.safeParse(
    await request.json().catch(() => ({})),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid product details." },
      { status: 400 },
    );
  }

  const seller = auth.ctx.sellerProfile;
  const data = parsed.data;

  let nextStatus: "draft" | "pending_review" | "published" = "draft";
  if (data.action === "submit_review") {
    nextStatus = "pending_review";
  } else if (data.action === "publish_direct") {
    if (seller.can_direct_publish && seller.verification_status === "verified") {
      nextStatus = "published";
    } else {
      return NextResponse.json(
        {
          error:
            "Direct publishing is restricted to administrator-trusted sellers. Submit for review instead.",
        },
        { status: 403 },
      );
    }
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const priceCentavos = Math.round(data.pricePesos * 100);
  const compareAtCentavos =
    typeof data.compareAtPesos === "number"
      ? Math.round(data.compareAtPesos * 100)
      : null;

  const { data: created, error } = await supabase
    .from("products")
    .insert({
      seller_id: seller.id,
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
      price_centavos: priceCentavos,
      compare_at_centavos: compareAtCentavos,
      published_at: nextStatus === "published" ? new Date().toISOString() : null,
    })
    .select("id, slug, status")
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to create product." },
      { status: 400 },
    );
  }

  const requiresShipping =
    data.productType === "physical" || data.productType === "hybrid"
      ? true
      : data.requiresShipping;

  await supabase.from("product_inventory").insert({
    product_id: created.id,
    variant_id: null,
    stock_quantity: data.stockQuantity,
    shipping_fee_centavos: Math.round(data.shippingFeePesos * 100),
    requires_shipping: requiresShipping,
  });

  await logAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: "seller",
    action: "product_created",
    resourceType: "products",
    resourceId: created.id,
    details: { slug: created.slug, status: created.status },
  });

  return NextResponse.json({ ok: true, product: created });
}
