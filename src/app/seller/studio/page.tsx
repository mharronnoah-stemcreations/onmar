import { requireSeller } from "@/lib/auth/session";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { SELLER_NAV_ITEMS } from "@/components/seller/nav";
import { StudioCustomizationForm } from "@/components/seller/studio-form";

export const dynamic = "force-dynamic";

export default async function SellerStudioCustomizationPage() {
  const auth = await requireSeller();
  return (
    <DashboardShell
      title="Learning Studio Customization"
      subtitle="Customize your public educational storefront at /studio/[slug]."
      navItems={SELLER_NAV_ITEMS}
      currentPath="/seller/studio"
    >
      <StudioCustomizationForm studio={auth.sellerProfile} />
    </DashboardShell>
  );
}
