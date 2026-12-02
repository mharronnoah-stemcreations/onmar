import Link from "next/link";
import { BookOpen } from "lucide-react";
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

export default async function SellerProductsPage() {
  const auth = await requireSeller();
  const supabase = await createSupabaseServerClient();

  const { data: products } = supabase
    ? await supabase
        .from("products")
        .select("id, title, slug, product_type, status, price_centavos, moderation_notes, purchase_count")
        .eq("seller_id", auth.sellerProfile.id)
        .order("updated_at", { ascending: false })
    : { data: [] };

  return (
    <DashboardShell
      title="My Educational Products"
      subtitle="Create, manage files & previews, and track moderation approvals."
      navItems={SELLER_NAV_ITEMS}
      currentPath="/seller/products"
    >
      <div className="flex justify-end">
        <Link href="/seller/products/new">
          <Button variant="primary">+ Add Educational Resource</Button>
        </Link>
      </div>

      {products && products.length > 0 ? (
        <div className="space-y-3">
          {products.map((p) => (
            <Card key={p.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{p.title}</span>
                    <Badge
                      variant={
                        p.status === "published"
                          ? "success"
                          : p.status === "rejected" || p.status === "suspended"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {p.status}
                    </Badge>
                    <Badge variant="neutral">{p.product_type}</Badge>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    {formatCurrency(p.price_centavos)} &middot; {p.purchase_count}{" "}
                    sales
                  </p>
                  {p.moderation_notes ? (
                    <p className="text-xs text-[var(--status-warning)]">
                      Admin note: {p.moderation_notes}
                    </p>
                  ) : null}
                </div>

                <div className="flex gap-2">
                  {p.status === "published" ? (
                    <Link href={`/products/${p.slug}`}>
                      <Button variant="ghost" size="sm">View Live</Button>
                    </Link>
                  ) : null}
                  <Link href={`/seller/products/${p.id}`}>
                    <Button variant="outline" size="sm">
                      Edit, Files &amp; Previews
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No products created yet"
          description="Upload your first study guide, lesson kit, worksheet pack, or physical educational tool."
          action={
            <Link href="/seller/products/new">
              <Button variant="primary">Create First Product</Button>
            </Link>
          }
        />
      )}
    </DashboardShell>
  );
}
