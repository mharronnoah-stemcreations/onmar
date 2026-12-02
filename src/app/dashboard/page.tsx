import Link from "next/link";
import {
  BookMarked,
  Compass,
  Download,
  Package,
  Store,
} from "lucide-react";
import { requireAuth } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatCurrency, formatDate } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV_ITEMS } from "@/components/customer/nav";
import { StatCard } from "@/components/ui/feedback";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function CustomerDashboardPage() {
  const auth = await requireAuth("/login?redirect=/dashboard");
  const supabase = await createSupabaseServerClient();

  let ordersCount = 0;
  let downloadsCount = 0;
  let collectionsCount = 0;
  let journeysCount = 0;
  let recentOrders: Array<{
    id: string;
    order_number: string;
    total_centavos: number;
    payment_status: string;
    created_at: string;
  }> = [];

  if (supabase) {
    const [ordersRes, downloadsRes, colRes, jrnRes, recentRes] =
      await Promise.all([
        supabase
          .from("orders")
          .select("id", { count: "exact", head: true })
          .eq("customer_id", auth.userId),
        supabase
          .from("order_items")
          .select("id, orders!inner(customer_id)", { count: "exact", head: true })
          .eq("orders.customer_id", auth.userId)
          .eq("digital_entitlement_active", true),
        supabase
          .from("learning_collections")
          .select("id", { count: "exact", head: true })
          .eq("user_id", auth.userId),
        supabase
          .from("learning_journeys")
          .select("id", { count: "exact", head: true })
          .eq("user_id", auth.userId),
        supabase
          .from("orders")
          .select("id, order_number, total_centavos, payment_status, created_at")
          .eq("customer_id", auth.userId)
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

    ordersCount = ordersRes.count ?? 0;
    downloadsCount = downloadsRes.count ?? 0;
    collectionsCount = colRes.count ?? 0;
    journeysCount = jrnRes.count ?? 0;
    recentOrders = (recentRes.data ?? []) as typeof recentOrders;
  }

  return (
    <DashboardShell
      title="Customer Overview"
      subtitle={`Welcome back, ${auth.profile.display_name || auth.profile.full_name}.`}
      navItems={CUSTOMER_NAV_ITEMS}
      currentPath="/dashboard"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Orders"
          value={ordersCount}
          icon={<Package className="h-5 w-5" />}
        />
        <StatCard
          label="Digital Downloads"
          value={downloadsCount}
          icon={<Download className="h-5 w-5" />}
        />
        <StatCard
          label="Collections"
          value={collectionsCount}
          icon={<BookMarked className="h-5 w-5" />}
        />
        <StatCard
          label="Learning Journeys"
          value={journeysCount}
          icon={<Compass className="h-5 w-5" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Recent Purchases</CardTitle>
              <Link href="/orders" className="text-xs font-medium text-[var(--brand-accent)] hover:underline">
                View all &rarr;
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {recentOrders.length > 0 ? (
              <div className="space-y-3">
                {recentOrders.map((ord) => (
                  <Link
                    key={ord.id}
                    href={`/orders/${ord.id}`}
                    className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-default)] p-3 text-sm hover:bg-[var(--bg-canvas)]"
                  >
                    <div>
                      <p className="font-medium">{ord.order_number}</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {formatDate(ord.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant={ord.payment_status === "paid" ? "success" : "warning"}>
                        {ord.payment_status}
                      </Badge>
                      <span className="font-semibold">
                        {formatCurrency(ord.total_centavos)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[var(--text-secondary)]">
                No purchases recorded yet. Explore curated guides and kits to
                start learning.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Store className="h-4 w-4 text-[var(--brand-accent)]" />
              Creator Status
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-[var(--text-secondary)]">
            {auth.isSeller ? (
              <>
                <p>
                  Your Learning Studio{" "}
                  <strong>{auth.sellerProfile?.studio_name}</strong> is active.
                </p>
                <Link href="/seller">
                  <Button className="w-full" variant="secondary">
                    Open Seller Studio
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <p>
                  Educators and creators can apply to open an independent
                  Learning Studio using this same account.
                </p>
                <Link href="/apply-seller">
                  <Button className="w-full" variant="outline">
                    Apply as Creator / Seller
                  </Button>
                </Link>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
