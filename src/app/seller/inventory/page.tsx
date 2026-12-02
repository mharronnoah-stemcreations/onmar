import Link from "next/link";
import { Boxes } from "lucide-react";
import { requireSeller } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatCurrency } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { SELLER_NAV_ITEMS } from "@/components/seller/nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export default async function SellerInventoryPage() {
  const auth = await requireSeller();
  const supabase = await createSupabaseServerClient();

  const { data: products } = supabase
    ? await supabase
        .from("products")
        .select(
          "id, title, product_type, status, inventory:product_inventory(*)",
        )
        .eq("seller_id", auth.sellerProfile.id)
        .neq("product_type", "digital")
        .order("updated_at", { ascending: false })
    : { data: [] };

  return (
    <DashboardShell
      title="Physical Inventory Management"
      subtitle="Monitor available stock, reserved checkout holds, and shipping fees."
      navItems={SELLER_NAV_ITEMS}
      currentPath="/seller/inventory"
    >
      {products && products.length > 0 ? (
        <div className="space-y-3">
          {products.map((p) => {
            const inv = Array.isArray(p.inventory)
              ? p.inventory[0]
              : p.inventory;
            const available = Math.max(
              0,
              Number(inv?.stock_quantity ?? 0) -
                Number(inv?.reserved_quantity ?? 0),
            );
            const isLow = available <= Number(inv?.low_stock_threshold ?? 5);

            return (
              <Card key={p.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                  <div>
                    <p className="font-semibold text-sm">{p.title}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Available: {available} &middot; Reserved:{" "}
                      {inv?.reserved_quantity ?? 0} &middot; Shipping:{" "}
                      {formatCurrency(Number(inv?.shipping_fee_centavos ?? 0))}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={isLow ? "warning" : "success"}>
                      {isLow ? "Low Stock" : "In Stock"}
                    </Badge>
                    <Link href={`/seller/products/${p.id}`}>
                      <Button variant="outline" size="sm">
                        Adjust Stock
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<Boxes className="h-6 w-6" />}
          title="No physical or hybrid inventory items"
          description="Physical textbooks, lab kits, and classroom supplies appear here when created."
        />
      )}
    </DashboardShell>
  );
}
