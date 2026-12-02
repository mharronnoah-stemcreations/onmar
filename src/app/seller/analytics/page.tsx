import { BarChart3 } from "lucide-react";
import { requireSeller } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { SELLER_NAV_ITEMS } from "@/components/seller/nav";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, StatCard } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export default async function SellerAnalyticsPage() {
  const auth = await requireSeller();
  const supabase = await createSupabaseServerClient();

  const [{ data: products }, { data: reviews }] = supabase
    ? await Promise.all([
        supabase
          .from("products")
          .select("id, title, purchase_count, view_count, average_rating, review_count")
          .eq("seller_id", auth.sellerProfile.id)
          .order("purchase_count", { ascending: false }),
        supabase
          .from("reviews")
          .select("id, rating, title, body, created_at, product:products(title)")
          .eq("seller_id", auth.sellerProfile.id)
          .order("created_at", { ascending: false })
          .limit(20),
      ])
    : [{ data: [] }, { data: [] }];

  const totalSalesUnits = (products ?? []).reduce(
    (s, p) => s + Number(p.purchase_count ?? 0),
    0,
  );
  const totalReviews = (products ?? []).reduce(
    (s, p) => s + Number(p.review_count ?? 0),
    0,
  );

  return (
    <DashboardShell
      title="Product Performance & Customer Reviews"
      subtitle="Live performance metrics derived from verified purchases and published ratings."
      navItems={SELLER_NAV_ITEMS}
      currentPath="/seller/analytics"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Total Units Sold"
          value={totalSalesUnits}
          icon={<BarChart3 className="h-5 w-5" />}
        />
        <StatCard label="Verified Reviews" value={totalReviews} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Resource Performance Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          {products && products.length > 0 ? (
            <div className="space-y-2 text-xs">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--border-default)] p-3"
                >
                  <span className="font-medium text-sm">{p.title}</span>
                  <div className="flex gap-4 text-[var(--text-secondary)]">
                    <span>{p.purchase_count} sold</span>
                    <span>
                      Rating: {Number(p.average_rating || 0).toFixed(1)} (
                      {p.review_count})
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[var(--text-muted)]">No products yet.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Learner Reviews</CardTitle>
        </CardHeader>
        <CardContent>
          {reviews && reviews.length > 0 ? (
            <div className="space-y-3">
              {reviews.map((rev) => {
                const prod = Array.isArray(rev.product)
                  ? rev.product[0]
                  : rev.product;
                return (
                  <div
                    key={rev.id}
                    className="rounded border border-[var(--border-default)] p-3 text-xs"
                  >
                    <div className="flex justify-between text-[var(--text-muted)]">
                      <span>{prod?.title ?? "Resource"}</span>
                      <span>
                        {rev.rating}/5 &middot; {formatDate(rev.created_at)}
                      </span>
                    </div>
                    <p className="mt-1 font-semibold text-sm">{rev.title}</p>
                    <p className="mt-1 text-[var(--text-secondary)]">{rev.body}</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="No learner reviews yet"
              description="Verified buyer feedback on your educational resources will show here."
            />
          )}
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
