import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { requireAuth } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV_ITEMS } from "@/components/customer/nav";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export default async function CustomerReviewsPage() {
  const auth = await requireAuth("/login?redirect=/reviews");
  const supabase = await createSupabaseServerClient();

  const { data: reviews } = supabase
    ? await supabase
        .from("reviews")
        .select("id, rating, title, body, created_at, product:products(title, slug)")
        .eq("customer_id", auth.userId)
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <DashboardShell
      title="My Verified Reviews"
      subtitle="Reviews submitted on your verified educational purchases."
      navItems={CUSTOMER_NAV_ITEMS}
      currentPath="/reviews"
    >
      {reviews && reviews.length > 0 ? (
        <div className="space-y-3">
          {reviews.map((rev) => {
            const prod = Array.isArray(rev.product) ? rev.product[0] : rev.product;
            return (
              <Card key={rev.id}>
                <CardContent className="space-y-1.5 p-4">
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <Link
                      href={`/products/${prod?.slug ?? ""}`}
                      className="font-medium text-[var(--brand-accent)] hover:underline"
                    >
                      {prod?.title ?? "Resource"}
                    </Link>
                    <span>
                      {rev.rating}/5 &middot; {formatDate(rev.created_at)}
                    </span>
                  </div>
                  <p className="font-semibold text-sm">{rev.title}</p>
                  <p className="text-sm text-[var(--text-secondary)]">{rev.body}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<MessageSquare className="h-6 w-6" />}
          title="No reviews written yet"
          description="After completing a purchase, you can leave a verified review from the order detail page."
        />
      )}
    </DashboardShell>
  );
}
