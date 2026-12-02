import { requireAuth } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CartClient, type CartItemView } from "@/components/customer/cart-client";

export const dynamic = "force-dynamic";

export default async function CartPage() {
  const auth = await requireAuth("/login?redirect=/cart");
  const supabase = await createSupabaseServerClient();

  let items: CartItemView[] = [];
  if (supabase) {
    const { data: cart } = await supabase
      .from("carts")
      .select("id")
      .eq("user_id", auth.userId)
      .maybeSingle();

    if (cart) {
      const { data } = await supabase
        .from("cart_items")
        .select(
          `
          id, quantity,
          product:products!inner(
            id, title, slug, price_centavos, product_type,
            seller:seller_profiles!inner(id, slug, studio_name),
            inventory:product_inventory(shipping_fee_centavos, requires_shipping)
          )
          `,
        )
        .eq("cart_id", cart.id);

      items = (data ?? []).map((row) => {
        const prod = Array.isArray(row.product) ? row.product[0] : row.product;
        const seller = Array.isArray(prod.seller) ? prod.seller[0] : prod.seller;
        return {
          id: row.id as string,
          quantity: Number(row.quantity),
          product: {
            id: prod.id as string,
            title: prod.title as string,
            slug: prod.slug as string,
            price_centavos: Number(prod.price_centavos),
            product_type: prod.product_type as string,
            seller: seller as { id: string; slug: string; studio_name: string },
            inventory: (prod.inventory ?? []) as Array<{
              shipping_fee_centavos: number;
              requires_shipping: boolean;
            }>,
          },
        };
      });
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Shopping Cart</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Multi-vendor educational resources grouped automatically per Learning Studio at checkout.
        </p>
      </div>
      <CartClient initialItems={items} />
    </div>
  );
}
