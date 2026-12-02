import { requireSuperAdmin } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatDate } from "@/lib/utils";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV_ITEMS } from "@/components/admin/nav";
import { AdminActionButton } from "@/components/admin/admin-action-controls";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdminSellersPage() {
  await requireSuperAdmin();
  const admin = createSupabaseAdminClient();

  const [{ data: applications }, { data: sellers }] = admin
    ? await Promise.all([
        admin
          .from("seller_applications")
          .select("*, applicant:profiles!seller_applications_user_id_fkey(email, full_name)")
          .order("created_at", { ascending: false })
          .limit(30),
        admin
          .from("seller_profiles")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(40),
      ])
    : [{ data: [] }, { data: [] }];

  return (
    <DashboardShell
      title="Sellers & Applications"
      subtitle="Review Learning Studio onboarding applications, verification, and direct publishing permissions."
      navItems={ADMIN_NAV_ITEMS}
      currentPath="/admin/sellers"
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Seller Applications</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(applications ?? []).length > 0 ? (
            (applications ?? []).map((app) => {
              const applicant = Array.isArray(app.applicant)
                ? app.applicant[0]
                : app.applicant;
              return (
                <div
                  key={app.id}
                  className="flex flex-wrap items-start justify-between gap-4 rounded border border-[var(--border-default)] p-4 text-sm"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">
                        {app.intended_store_name}
                      </span>
                      <Badge
                        variant={
                          app.status === "approved"
                            ? "success"
                            : app.status === "rejected"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {app.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      Applicant: {applicant?.full_name} ({applicant?.email}) &middot;
                      Slug: /studio/{app.intended_slug} &middot;{" "}
                      {formatDate(app.created_at)}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {app.description}
                    </p>
                  </div>

                  {app.status === "pending" || app.status === "under_review" ? (
                    <div className="flex gap-2">
                      <AdminActionButton
                        label="Approve Studio"
                        variant="secondary"
                        payload={{
                          action: "review_seller_application",
                          applicationId: app.id,
                          decision: "approve",
                        }}
                      />
                      <AdminActionButton
                        label="Reject"
                        variant="danger"
                        payload={{
                          action: "review_seller_application",
                          applicationId: app.id,
                          decision: "reject",
                          reviewNotes: "Does not yet meet studio verification requirements.",
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              );
            })
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              No seller applications submitted yet.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Active &amp; Verified Learning Studios</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(sellers ?? []).map((seller) => (
            <div
              key={seller.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded border border-[var(--border-default)] p-4 text-sm"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{seller.studio_name}</span>
                  <Badge variant={seller.status === "active" ? "success" : "danger"}>
                    {seller.status}
                  </Badge>
                  <Badge variant="neutral">{seller.verification_status}</Badge>
                  {seller.can_direct_publish ? (
                    <Badge variant="accent">Direct Publish</Badge>
                  ) : null}
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  /studio/{seller.slug}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <AdminActionButton
                  label={
                    seller.can_direct_publish
                      ? "Revoke Direct Publish"
                      : "Grant Direct Publish"
                  }
                  payload={{
                    action: "update_seller_privileges",
                    sellerId: seller.id,
                    canDirectPublish: !seller.can_direct_publish,
                  }}
                />
                {seller.status === "active" ? (
                  <AdminActionButton
                    label="Suspend Studio"
                    variant="danger"
                    payload={{
                      action: "update_seller_privileges",
                      sellerId: seller.id,
                      status: "suspended",
                    }}
                  />
                ) : (
                  <AdminActionButton
                    label="Reinstate Studio"
                    variant="secondary"
                    payload={{
                      action: "update_seller_privileges",
                      sellerId: seller.id,
                      status: "active",
                    }}
                  />
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
