import { requireSeller } from "@/lib/auth/session";
import { getTaxonomies } from "@/services/catalog";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { SELLER_NAV_ITEMS } from "@/components/seller/nav";
import { SellerProductForm } from "@/components/seller/product-form";

export const dynamic = "force-dynamic";

export default async function NewSellerProductPage() {
  const [auth, taxonomies] = await Promise.all([
    requireSeller(),
    getTaxonomies(),
  ]);

  return (
    <DashboardShell
      title="Create Educational Resource"
      subtitle="Define learning objectives, academic alignment, pricing, and submit for moderation."
      navItems={SELLER_NAV_ITEMS}
      currentPath="/seller/products/new"
    >
      <SellerProductForm
        categories={taxonomies.categories}
        subjects={taxonomies.subjects}
        academicLevels={taxonomies.academicLevels}
        canDirectPublish={
          auth.sellerProfile.can_direct_publish &&
          auth.sellerProfile.verification_status === "verified"
        }
      />
    </DashboardShell>
  );
}
