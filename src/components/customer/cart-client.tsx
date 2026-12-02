"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingCart, Trash2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";

export interface CartItemView {
  id: string;
  quantity: number;
  product: {
    id: string;
    title: string;
    slug: string;
    price_centavos: number;
    product_type: string;
    seller: { id: string; slug: string; studio_name: string };
    inventory: Array<{
      shipping_fee_centavos: number;
      requires_shipping: boolean;
    }>;
  };
}

export function CartClient({ initialItems }: { initialItems: CartItemView[] }) {
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const subtotalCentavos = items.reduce(
    (sum, item) => sum + item.product.price_centavos * item.quantity,
    0,
  );
  const shippingCentavos = items.reduce((sum, item) => {
    const inv = item.product.inventory?.[0];
    const needsShip =
      item.product.product_type !== "digital" || inv?.requires_shipping;
    return sum + (needsShip ? (inv?.shipping_fee_centavos ?? 0) * item.quantity : 0);
  }, 0);

  async function updateQuantity(cartItemId: string, quantity: number) {
    setBusyId(cartItemId);
    const res = await fetch("/api/cart", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cartItemId, quantity }),
    });
    setBusyId(null);
    if (res.ok) {
      setItems((prev) =>
        prev.map((i) => (i.id === cartItemId ? { ...i, quantity } : i)),
      );
      router.refresh();
    }
  }

  async function removeItem(cartItemId: string) {
    setBusyId(cartItemId);
    const res = await fetch(
      `/api/cart?cartItemId=${encodeURIComponent(cartItemId)}`,
      { method: "DELETE" },
    );
    setBusyId(null);
    if (res.ok) {
      setItems((prev) => prev.filter((i) => i.id !== cartItemId));
      router.refresh();
    }
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingCart className="h-6 w-6" />}
        title="Your shopping cart is empty"
        description="Explore educational guides, worksheets, lesson kits, and physical learning tools to get started."
        action={
          <Link href="/explore">
            <Button variant="primary">Explore Resources</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-8">
        {items.map((item) => (
          <Card key={item.id} className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <Link
                  href={`/products/${item.product.slug}`}
                  className="font-semibold text-[var(--text-primary)] hover:text-[var(--brand-accent)]"
                >
                  {item.product.title}
                </Link>
                <p className="text-xs text-[var(--text-muted)]">
                  Studio: {item.product.seller.studio_name} &middot; Format:{" "}
                  {item.product.product_type}
                </p>
              </div>

              <div className="flex items-center gap-3">
                {item.product.product_type !== "digital" ? (
                  <select
                    aria-label="Quantity"
                    value={item.quantity}
                    disabled={busyId === item.id}
                    onChange={(e) =>
                      updateQuantity(item.id, Number(e.target.value))
                    }
                    className="h-9 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-sm"
                  >
                    {[1, 2, 3, 4, 5, 10].map((n) => (
                      <option key={n} value={n}>
                        Qty {n}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-xs text-[var(--text-muted)]">Qty 1 (Digital)</span>
                )}

                <span className="min-w-24 text-right font-semibold text-sm">
                  {formatCurrency(item.product.price_centavos * item.quantity)}
                </span>

                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busyId === item.id}
                  onClick={() => removeItem(item.id)}
                  aria-label="Remove item"
                >
                  <Trash2 className="h-4 w-4 text-[var(--status-danger)]" />
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="lg:col-span-4">
        <Card>
          <CardHeader>
            <CardTitle>Order Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Subtotal</span>
              <span>{formatCurrency(subtotalCentavos)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Estimated Shipping</span>
              <span>{formatCurrency(shippingCentavos)}</span>
            </div>
            <div className="flex justify-between border-t border-[var(--border-default)] pt-3 font-semibold text-base">
              <span>Estimated Total</span>
              <span>{formatCurrency(subtotalCentavos + shippingCentavos)}</span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Final availability, shipping, and suborder splits are verified on
              the server at checkout.
            </p>
            <Link href="/checkout" className="block pt-2">
              <Button className="w-full" size="lg">
                Proceed to Checkout
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
