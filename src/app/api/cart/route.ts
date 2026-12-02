import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireApiAuth } from "@/lib/auth/session";
import { cartMutationSchema } from "@/lib/validators";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const { data: cart } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", auth.ctx.userId)
    .maybeSingle();

  if (!cart) {
    return NextResponse.json({ items: [], subtotalCentavos: 0 });
  }

  const { data: items } = await supabase
    .from("cart_items")
    .select(
      `
      id, product_id, variant_id, quantity,
      product:products!inner(
        id, title, slug, price_centavos, product_type, status,
        seller:seller_profiles!inner(id, slug, studio_name),
        inventory:product_inventory(shipping_fee_centavos, requires_shipping, stock_quantity, reserved_quantity)
      )
      `,
    )
    .eq("cart_id", cart.id);

  return NextResponse.json({ items: items ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const parsed = cartMutationSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid cart request." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const { data: product } = await supabase
    .from("products")
    .select("id, status, product_type, seller:seller_profiles!inner(user_id)")
    .eq("id", parsed.data.productId)
    .eq("status", "published")
    .maybeSingle();

  if (!product) {
    return NextResponse.json(
      { error: "Product is not available for purchase." },
      { status: 404 },
    );
  }

  const sellerObj = Array.isArray(product.seller) ? product.seller[0] : product.seller;
  if (sellerObj?.user_id === auth.ctx.userId) {
    return NextResponse.json(
      { error: "You cannot add your own product to your shopping cart." },
      { status: 400 },
    );
  }

  let { data: cart } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", auth.ctx.userId)
    .maybeSingle();

  if (!cart) {
    const { data: created } = await supabase
      .from("carts")
      .insert({ user_id: auth.ctx.userId })
      .select("id")
      .single();
    cart = created;
  }

  if (!cart) {
    return NextResponse.json({ error: "Unable to initialize cart." }, { status: 500 });
  }

  const { data: existingItem } = await supabase
    .from("cart_items")
    .select("id, quantity")
    .eq("cart_id", cart.id)
    .eq("product_id", parsed.data.productId)
    .maybeSingle();

  if (existingItem) {
    const nextQty =
      product.product_type === "digital"
        ? 1
        : Math.min(99, existingItem.quantity + parsed.data.quantity);
    await supabase
      .from("cart_items")
      .update({ quantity: nextQty })
      .eq("id", existingItem.id);
  } else {
    await supabase.from("cart_items").insert({
      cart_id: cart.id,
      product_id: parsed.data.productId,
      variant_id: parsed.data.variantId ?? null,
      quantity: product.product_type === "digital" ? 1 : parsed.data.quantity,
    });
  }

  return NextResponse.json({ ok: true });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json().catch(() => ({}))) as {
    cartItemId?: string;
    quantity?: number;
  };
  if (
    !body.cartItemId ||
    typeof body.quantity !== "number" ||
    !Number.isInteger(body.quantity) ||
    body.quantity < 1 ||
    body.quantity > 99
  ) {
    return NextResponse.json({ error: "Invalid quantity update." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const { error } = await supabase
    .from("cart_items")
    .update({ quantity: body.quantity })
    .eq("id", body.cartItemId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const cartItemId = request.nextUrl.searchParams.get("cartItemId");
  if (!cartItemId) {
    return NextResponse.json({ error: "cartItemId required." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  await supabase.from("cart_items").delete().eq("id", cartItemId);
  return NextResponse.json({ ok: true });
}
