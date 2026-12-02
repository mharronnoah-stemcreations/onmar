import { notFound } from "next/navigation";
import { requireSeller } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getTaxonomies } from "@/services/catalog";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { SELLER_NAV_ITEMS } from "@/components/seller/nav";
import { SellerProductForm } from "@/components/seller/product-form";
import { SellerProductAssetsPanel } from "@/components/seller/product-assets-panel";

export const dynamic = "force-dynamic";

export default async function EditSellerProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [auth, taxonomies, supabase] = await Promise.all([
    requireSeller(),
    getTaxonomies(),
    createSupabaseServerClient(),
  ]);
  if (!supabase) notFound();

  const { data: product } = await supabase
    .from("products")
    .select(
      `
      *,
      inventory:product_inventory(*),
      files:product_files(id, file_name, detected_mime_type, file_size_bytes, scan_status, created_at),
      previews:product_previews(id, preview_type, title, description, public_url, text_content)
      `,
    )
    .eq("id", id)
    .eq("seller_id", auth.sellerProfile.id)
    .maybeSingle();

  if (!product) notFound();

  return (
    <DashboardShell
      title={`Edit: ${product.title}`}
      subtitle="Manage listing metadata, private digital deliverables, product images, and public previews."
      navItems={SELLER_NAV_ITEMS}
      currentPath="/seller/products"
    >
      <SellerProductForm
        categories={taxonomies.categories}
        subjects={taxonomies.subjects}
        academicLevels={taxonomies.academicLevels}
        canDirectPublish={
          auth.sellerProfile.can_direct_publish &&
          auth.sellerProfile.verification_status === "verified"
        }
        initialProduct={{
          id: product.id,
          title: product.title,
          slug: product.slug,
          shortSummary: product.short_summary,
          description: product.description,
          categoryId: product.category_id,
          subjectId: product.subject_id,
          academicLevelId: product.academic_level_id,
          productType: product.product_type,
          pricePesos: Number(product.price_centavos) / 100,
          compareAtPesos: product.compare_at_centavos
            ? Number(product.compare_at_centavos) / 100
            : null,
          learningObjectives: product.learning_objectives ?? [],
          tags: product.tags ?? [],
          stockQuantity: product.inventory?.[0]?.stock_quantity ?? 0,
          shippingFeePesos:
            Number(product.inventory?.[0]?.shipping_fee_centavos ?? 0) / 100,
          requiresShipping: Boolean(product.inventory?.[0]?.requires_shipping),
          status: product.status,
        }}
      />

      <SellerProductAssetsPanel
        productId={product.id}
        files={product.files ?? []}
        previews={product.previews ?? []}
      />
    </DashboardShell>
  );
}
