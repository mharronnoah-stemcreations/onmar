import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatCurrency, formatDate } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV_ITEMS } from "@/components/customer/nav";
import { DownloadButton } from "@/components/customer/download-button";
import { OrderActionsClient } from "@/components/customer/order-actions-client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireAuth("/login");
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  if (!supabase) notFound();

  const { data: order } = await supabase
    .from("orders")
    .select("*")
    .eq("id", id)
    .eq("customer_id", auth.userId)
    .maybeSingle();

  if (!order) notFound();

  const [{ data: suborders }, { data: items }, { data: payment }] =
    await Promise.all([
      supabase
        .from("seller_orders")
        .select("*, seller:seller_profiles(studio_name, slug)")
        .eq("order_id", order.id),
      supabase.from("order_items").select("*").eq("order_id", order.id),
      supabase
        .from("payments")
        .select("provider, status, provider_checkout_url, metadata")
        .eq("order_id", order.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  return (
    <DashboardShell
      title={`Order ${order.order_number}`}
      subtitle={`Placed on ${formatDate(order.created_at)}`}
      navItems={CUSTOMER_NAV_ITEMS}
      currentPath="/orders"
    >
      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Order Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Badge variant={order.payment_status === "paid" ? "success" : "warning"}>
              Payment: {order.payment_status}
            </Badge>
            <p className="text-xs text-[var(--text-secondary)]">
              Fulfillment: {order.status}
            </p>
            {order.payment_status !== "paid" ? (
              <p className="rounded bg-[var(--status-warning-bg)] p-2 text-xs text-[var(--status-warning)]">
                Awaiting verified webhook confirmation from {order.payment_provider}.
                Digital files remain locked until payment is verified.
              </p>
            ) : null}
            {payment?.provider_checkout_url &&
            payment.provider_checkout_url.startsWith("https://") &&
            order.payment_status !== "paid" ? (
              <a
                href={payment.provider_checkout_url}
                className="inline-block text-xs font-medium text-[var(--brand-accent)] underline"
              >
                Resume Hosted Payment &rarr;
              </a>
            ) : null}
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm">Totals (Server-Calculated)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Subtotal</span>
              <span>{formatCurrency(order.subtotal_centavos, order.currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Shipping</span>
              <span>{formatCurrency(order.shipping_centavos, order.currency)}</span>
            </div>
            <div className="flex justify-between border-t border-[var(--border-default)] pt-2 font-semibold">
              <span>Total</span>
              <span>{formatCurrency(order.total_centavos, order.currency)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {(suborders ?? []).map((sub) => {
        const subItems = (items ?? []).filter(
          (i) => i.seller_order_id === sub.id,
        );
        const sellerObj = Array.isArray(sub.seller) ? sub.seller[0] : sub.seller;
        return (
          <Card key={sub.id}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">
                  Studio: {sellerObj?.studio_name ?? "Creator Studio"} ({sub.suborder_number})
                </CardTitle>
                <Badge variant="neutral">{sub.status}</Badge>
              </div>
              {sub.tracking_number ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  Carrier: {sub.carrier_name || "Courier"} &middot; Tracking:{" "}
                  <code>{sub.tracking_number}</code>
                </p>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-4">
              {subItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-default)] pb-3 last:border-none last:pb-0"
                >
                  <div>
                    <p className="font-medium text-sm">
                      {item.product_title_snapshot}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {item.product_type_snapshot} &middot; Qty {item.quantity}{" "}
                      &middot; {formatCurrency(item.line_total_centavos)}
                    </p>
                  </div>

                  {item.digital_entitlement_active &&
                  order.payment_status === "paid" ? (
                    <DownloadButton orderItemId={item.id} />
                  ) : null}
                </div>
              ))}
            </CardContent>
          </Card>
        );
      })}

      <OrderActionsClient
        orderId={order.id}
        isPaid={order.payment_status === "paid"}
        items={(items ?? []).map((i) => ({
          id: i.id as string,
          productId: i.product_id as string,
          title: i.product_title_snapshot as string,
        }))}
      />
    </DashboardShell>
  );
}
