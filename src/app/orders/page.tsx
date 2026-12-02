import Link from "next/link";
import { PackageCheck } from "lucide-react";
import { requireAuth } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatCurrency, formatDate } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV_ITEMS } from "@/components/customer/nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export default async function CustomerOrdersPage() {
  const auth = await requireAuth("/login?redirect=/orders");
  const supabase = await createSupabaseServerClient();

  const { data: orders } = supabase
    ? await supabase
        .from("orders")
        .select("*")
        .eq("customer_id", auth.userId)
        .order("created_at", { ascending: false })
        .limit(30)
    : { data: [] };

  return (
    <DashboardShell
      title="Customer Workspace"
      subtitle="Track purchases, suborder deliveries, and payment statuses."
      navItems={CUSTOMER_NAV_ITEMS}
      currentPath="/orders"
    >
      {orders && orders.length > 0 ? (
        <div className="space-y-4">
          {orders.map((order) => (
            <Card key={order.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">
                      {order.order_number}
                    </span>
                    <Badge
                      variant={
                        order.payment_status === "paid"
                          ? "success"
                          : order.payment_status === "failed"
                            ? "danger"
                            : "warning"
                      }
                    >
                      Payment: {order.payment_status}
                    </Badge>
                    <Badge variant="neutral">{order.status}</Badge>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Placed {formatDate(order.created_at)} &middot; Provider:{" "}
                    {order.payment_provider}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <span className="font-semibold">
                    {formatCurrency(order.total_centavos, order.currency)}
                  </span>
                  <Link href={`/orders/${order.id}`}>
                    <Button variant="outline" size="sm">
                      View Details
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<PackageCheck className="h-6 w-6" />}
          title="No orders placed yet"
          description="Your digital and physical learning purchases will appear here."
          action={
            <Link href="/explore">
              <Button variant="primary">Browse Marketplace</Button>
            </Link>
          }
        />
      )}
    </DashboardShell>
  );
}
