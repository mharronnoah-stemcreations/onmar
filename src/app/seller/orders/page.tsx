import { Package } from "lucide-react";
import { requireSeller } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { SELLER_NAV_ITEMS } from "@/components/seller/nav";
import {
  SellerOrdersClient,
  type SellerSuborderView,
} from "@/components/seller/orders-client";
import { EmptyState } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export default async function SellerOrdersPage() {
  const auth = await requireSeller();
  const supabase = await createSupabaseServerClient();

  let suborders: SellerSuborderView[] = [];
  if (supabase) {
    const { data } = await supabase
      .from("seller_orders")
      .select(
        `
        id, suborder_number, status, subtotal_centavos, shipping_centavos,
        commission_centavos, seller_net_centavos, carrier_name, tracking_number, created_at,
        items:order_items(id, product_title_snapshot, product_type_snapshot, quantity)
        `,
      )
      .eq("seller_id", auth.sellerProfile.id)
      .order("created_at", { ascending: false })
      .limit(40);

    suborders = (data ?? []) as SellerSuborderView[];
  }

  return (
    <DashboardShell
      title="Studio Orders & Fulfillment"
      subtitle="Manage only suborders belonging to your Learning Studio."
      navItems={SELLER_NAV_ITEMS}
      currentPath="/seller/orders"
    >
      {suborders.length > 0 ? (
        <SellerOrdersClient suborders={suborders} />
      ) : (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="No orders received yet"
          description="Customer orders containing your educational resources will appear here."
        />
      )}
    </DashboardShell>
  );
}
