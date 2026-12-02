import Link from "next/link";
import { Heart } from "lucide-react";
import { requireAuth } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatCurrency } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV_ITEMS } from "@/components/customer/nav";
import { WishlistItemActions } from "@/components/customer/wishlist-item-actions";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export default async function WishlistPage() {
  const auth = await requireAuth("/login?redirect=/wishlist");
  const supabase = await createSupabaseServerClient();

  let items: Array<{
    id: string;
    product_id: string;
    product: { id: string; title: string; slug: string; price_centavos: number; product_type: string };
  }> = [];

  if (supabase) {
    const { data: wl } = await supabase
      .from("wishlists")
      .select("id")
      .eq("user_id", auth.userId)
      .maybeSingle();

    if (wl) {
      const { data } = await supabase
        .from("wishlist_items")
        .select("id, product_id, product:products!inner(id, title, slug, price_centavos, product_type)")
        .eq("wishlist_id", wl.id)
        .order("added_at", { ascending: false });

      items = (data ?? []).map((row) => ({
        id: row.id as string,
        product_id: row.product_id as string,
        product: (Array.isArray(row.product)
          ? row.product[0]
          : row.product) as {
          id: string;
          title: string;
          slug: string;
          price_centavos: number;
          product_type: string;
        },
      }));
    }
  }

  return (
    <DashboardShell
      title="My Wishlist"
      subtitle="Saved educational materials for upcoming study or teaching terms."
      navItems={CUSTOMER_NAV_ITEMS}
      currentPath="/wishlist"
    >
      {items.length > 0 ? (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div>
                  <Link
                    href={`/products/${item.product.slug}`}
                    className="font-semibold text-sm hover:text-[var(--brand-accent)]"
                  >
                    {item.product.title}
                  </Link>
                  <p className="text-xs text-[var(--text-muted)]">
                    {item.product.product_type} &middot;{" "}
                    {formatCurrency(item.product.price_centavos)}
                  </p>
                </div>
                <WishlistItemActions productId={item.product.id} />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Heart className="h-6 w-6" />}
          title="Your wishlist is empty"
          description="Bookmark study guides, textbooks, and lesson kits while browsing."
          action={
            <Link href="/explore">
              <Button variant="primary">Explore Marketplace</Button>
            </Link>
          }
        />
      )}
    </DashboardShell>
  );
}
