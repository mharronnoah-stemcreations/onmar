import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPaymentProviderAdapter } from "@/lib/payments/providers";
import { CheckoutClient } from "@/components/customer/checkout-client";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const auth = await requireAuth("/login?redirect=/checkout");
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/cart");

  const { data: cart } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", auth.userId)
    .maybeSingle();

  if (!cart) redirect("/cart");

  const { data: items } = await supabase
    .from("cart_items")
    .select(
      `
      id, quantity,
      product:products!inner(
        id, seller_id, price_centavos, product_type,
        inventory:product_inventory(shipping_fee_centavos, requires_shipping)
      )
      `,
    )
    .eq("cart_id", cart.id);

  if (!items || items.length === 0) redirect("/cart");

  let subtotalCentavos = 0;
  let shippingCentavos = 0;
  let requiresShipping = false;
  const sellerIds = new Set<string>();

  for (const row of items) {
    const prod = Array.isArray(row.product) ? row.product[0] : row.product;
    const invArr = (prod.inventory ?? []) as Array<{
      shipping_fee_centavos: number;
      requires_shipping: boolean;
    }>;
    const inv = invArr[0];
    sellerIds.add(prod.seller_id as string);
    const qty = Number(row.quantity);
    subtotalCentavos += Number(prod.price_centavos) * qty;
    if (prod.product_type !== "digital" || inv?.requires_shipping) {
      requiresShipping = true;
      shippingCentavos += Number(inv?.shipping_fee_centavos ?? 0) * qty;
    }
  }

  const { data: addresses } = await supabase
    .from("shipping_addresses")
    .select("id, recipient_name, phone, address_line1, city, province, postal_code")
    .eq("user_id", auth.userId)
    .order("is_default", { ascending: false });

  const adapter = getPaymentProviderAdapter();

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Secure Checkout</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Review your multi-vendor summary before generating your payment session.
        </p>
      </div>

      <CheckoutClient
        subtotalCentavos={subtotalCentavos}
        shippingCentavos={shippingCentavos}
        requiresShipping={requiresShipping}
        sellerCount={sellerIds.size}
        addresses={addresses ?? []}
        paymentProviderLabel={adapter.name}
        paymentConfigured={adapter.isConfigured()}
      />
    </div>
  );
}
