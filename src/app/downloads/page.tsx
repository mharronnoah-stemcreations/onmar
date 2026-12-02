import Link from "next/link";
import { Download } from "lucide-react";
import { requireAuth } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV_ITEMS } from "@/components/customer/nav";
import { DownloadButton } from "@/components/customer/download-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export default async function DownloadsPage() {
  const auth = await requireAuth("/login?redirect=/downloads");
  const supabase = await createSupabaseServerClient();

  const { data: items } = supabase
    ? await supabase
        .from("order_items")
        .select(
          `
          id, product_title_snapshot, download_count, created_at,
          order:orders!inner(id, order_number, customer_id, payment_status)
          `,
        )
        .eq("digital_entitlement_active", true)
        .eq("order.customer_id", auth.userId)
        .eq("order.payment_status", "paid")
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <DashboardShell
      title="My Digital Downloads"
      subtitle="Protected educational files unlocked via verified purchase entitlements (60-second signed URLs)."
      navItems={CUSTOMER_NAV_ITEMS}
      currentPath="/downloads"
    >
      {items && items.length > 0 ? (
        <div className="space-y-3">
          {items.map((item) => {
            const ord = Array.isArray(item.order) ? item.order[0] : item.order;
            return (
              <Card key={item.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                  <div>
                    <p className="font-semibold text-sm">
                      {item.product_title_snapshot}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Order {ord?.order_number} &middot; Purchased{" "}
                      {formatDate(item.created_at)} &middot; Downloads:{" "}
                      {item.download_count}
                    </p>
                  </div>
                  <DownloadButton orderItemId={item.id} />
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<Download className="h-6 w-6" />}
          title="No digital downloads unlocked yet"
          description="Once an order containing digital educational resources is verified as paid, your signed download links appear here."
          action={
            <Link href="/explore?type=digital">
              <Button variant="primary">Explore Digital Resources</Button>
            </Link>
          }
        />
      )}
    </DashboardShell>
  );
}
