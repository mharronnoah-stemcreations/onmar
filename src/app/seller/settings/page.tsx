import Link from "next/link";
import { requireSeller } from "@/lib/auth/session";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { SELLER_NAV_ITEMS } from "@/components/seller/nav";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function SellerSettingsPage() {
  const auth = await requireSeller();
  const seller = auth.sellerProfile;

  return (
    <DashboardShell
      title="Seller Account Settings"
      subtitle="Verification privileges, publishing workflow, and account security links."
      navItems={SELLER_NAV_ITEMS}
      currentPath="/seller/settings"
    >
      <Card>
        <CardHeader>
          <CardTitle>Studio Governance &amp; Privileges</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2">
            <span>Verification Status</span>
            <Badge variant={seller.verification_status === "verified" ? "success" : "warning"}>
              {seller.verification_status}
            </Badge>
          </div>
          <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2">
            <span>Direct Publishing Privileges</span>
            <Badge variant={seller.can_direct_publish ? "accent" : "neutral"}>
              {seller.can_direct_publish ? "Enabled by Admin" : "Requires Moderation"}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span>Commission Override</span>
            <span className="text-xs text-[var(--text-secondary)]">
              {seller.commission_override_bps !== null
                ? `${(seller.commission_override_bps / 100).toFixed(2)}%`
                : "Platform Default"}
            </span>
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-4 text-xs text-[var(--brand-accent)]">
        <Link href="/seller/studio" className="hover:underline">
          Edit Public Learning Studio &rarr;
        </Link>
        <Link href="/settings/security" className="hover:underline">
          Manage MFA &amp; Password Security &rarr;
        </Link>
      </div>
    </DashboardShell>
  );
}
