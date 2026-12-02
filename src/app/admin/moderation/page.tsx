import { requireSuperAdmin } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatCurrency } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV_ITEMS } from "@/components/admin/nav";
import { AdminActionButton } from "@/components/admin/admin-action-controls";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdminModerationPage() {
  await requireSuperAdmin();
  const admin = createSupabaseAdminClient();

  const [{ data: products }, { data: reports }] = admin
    ? await Promise.all([
        admin
          .from("products")
          .select("id, title, slug, product_type, status, price_centavos, seller:seller_profiles(studio_name)")
          .order("updated_at", { ascending: false })
          .limit(40),
        admin
          .from("product_reports")
          .select("id, reason_category, details, status, product:products(title)")
          .order("created_at", { ascending: false })
          .limit(30),
      ])
    : [{ data: [] }, { data: [] }];

  return (
    <DashboardShell
      title="Product Moderation & Complaints"
      subtitle="Approve submitted educational resources, suspend policy violations, and resolve reports."
      navItems={ADMIN_NAV_ITEMS}
      currentPath="/admin/moderation"
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Product Catalog Moderation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(products ?? []).map((p) => {
            const sellerObj = Array.isArray(p.seller) ? p.seller[0] : p.seller;
            return (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded border border-[var(--border-default)] p-4 text-sm"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{p.title}</span>
                    <Badge
                      variant={
                        p.status === "published"
                          ? "success"
                          : p.status === "pending_review"
                            ? "warning"
                            : "neutral"
                      }
                    >
                      {p.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Studio: {sellerObj?.studio_name} &middot; {p.product_type} &middot;{" "}
                    {formatCurrency(p.price_centavos)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {p.status !== "published" ? (
                    <AdminActionButton
                      label="Approve & Publish"
                      variant="secondary"
                      payload={{
                        action: "moderate_product",
                        productId: p.id,
                        status: "published",
                        notes: "Approved by platform administrator.",
                      }}
                    />
                  ) : (
                    <AdminActionButton
                      label="Feature in Spotlight"
                      payload={{
                        action: "feature_product",
                        productId: p.id,
                        section: "featured_resource",
                      }}
                    />
                  )}
                  <AdminActionButton
                    label="Reject"
                    variant="outline"
                    payload={{
                      action: "moderate_product",
                      productId: p.id,
                      status: "rejected",
                      notes: "Requires revision before publication.",
                    }}
                  />
                  <AdminActionButton
                    label="Suspend"
                    variant="danger"
                    payload={{
                      action: "moderate_product",
                      productId: p.id,
                      status: "suspended",
                      notes: "Suspended under moderation review.",
                    }}
                  />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Reported Products &amp; Complaints</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(reports ?? []).length > 0 ? (
            (reports ?? []).map((rep) => {
              const prod = Array.isArray(rep.product)
                ? rep.product[0]
                : rep.product;
              return (
                <div
                  key={rep.id}
                  className="flex flex-wrap items-start justify-between gap-4 rounded border border-[var(--border-default)] p-4 text-xs"
                >
                  <div>
                    <p className="font-semibold text-sm">
                      {prod?.title ?? "Product"} &mdash; {rep.reason_category}
                    </p>
                    <p className="mt-1 text-[var(--text-secondary)]">
                      {rep.details}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={rep.status === "open" ? "warning" : "neutral"}>
                      {rep.status}
                    </Badge>
                    {rep.status === "open" ? (
                      <>
                        <AdminActionButton
                          label="Resolve"
                          variant="secondary"
                          payload={{
                            action: "resolve_report",
                            reportType: "product",
                            reportId: rep.id,
                            status: "resolved",
                          }}
                        />
                        <AdminActionButton
                          label="Dismiss"
                          payload={{
                            action: "resolve_report",
                            reportType: "product",
                            reportId: rep.id,
                            status: "dismissed",
                          }}
                        />
                      </>
                    ) : null}
                  </div>
                </div>
              );
            })
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              No product reports filed.
            </p>
          )}
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
