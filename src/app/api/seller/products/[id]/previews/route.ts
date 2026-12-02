import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireApiAuth } from "@/lib/auth/session";
import { productPreviewSchema } from "@/lib/validators";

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
  const body = (await request.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  const parsed = productPreviewSchema.safeParse({ ...body, productId });
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid preview data." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const { data: product } = await supabase
    .from("products")
    .select("id, seller_id")
    .eq("id", productId)
    .maybeSingle();

  if (!product || product.seller_id !== auth.ctx.sellerProfile.id) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  const { data: preview, error } = await supabase
    .from("product_previews")
    .insert({
      product_id: productId,
      seller_id: auth.ctx.sellerProfile.id,
      preview_type: parsed.data.previewType,
      title: parsed.data.title,
      description: parsed.data.description,
      public_url: parsed.data.publicUrl ?? null,
      text_content: parsed.data.textContent ?? null,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await supabase
    .from("products")
    .update({ has_preview: true })
    .eq("id", productId);

  return NextResponse.json({ ok: true, preview });
}

export async function DELETE(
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
  const previewId = request.nextUrl.searchParams.get("previewId");
  if (!previewId) {
    return NextResponse.json({ error: "previewId required." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  await supabase
    .from("product_previews")
    .delete()
    .eq("id", previewId)
    .eq("product_id", productId)
    .eq("seller_id", auth.ctx.sellerProfile.id);

  return NextResponse.json({ ok: true });
}
