"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ShoppingCart, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function WishlistItemActions({ productId }: { productId: string }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  async function moveToCart() {
    setBusy(true);
    await fetch("/api/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, quantity: 1 }),
    });
    setBusy(false);
    router.push("/cart");
  }

  async function remove() {
    setBusy(true);
    await fetch("/api/customer/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_wishlist", productId }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      <Button size="sm" variant="outline" onClick={moveToCart} disabled={busy}>
        <ShoppingCart className="h-3.5 w-3.5" /> Add to Cart
      </Button>
      <Button size="sm" variant="ghost" onClick={remove} disabled={busy}>
        <Trash2 className="h-4 w-4 text-[var(--status-danger)]" />
      </Button>
    </div>
  );
}
