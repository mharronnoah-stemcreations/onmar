import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Package, ShieldCheck, Star, Store } from "lucide-react";
import { getAuthContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPublishedProductBySlug } from "@/services/catalog";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PreviewViewer } from "@/components/marketplace/preview-viewer";
import { ProductActions } from "@/components/marketplace/product-actions";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [{ product, previews, reviews }, auth] = await Promise.all([
    getPublishedProductBySlug(slug),
    getAuthContext(),
  ]);

  if (!product) {
    notFound();
  }

  let userCollections: Array<{ id: string; title: string }> = [];
  if (auth) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("learning_collections")
        .select("id, title")
        .eq("user_id", auth.userId)
        .order("created_at", { ascending: false });
      userCollections = (data ?? []) as Array<{ id: string; title: string }>;
    }
  }

  const primaryInv = product.inventory?.[0];
  const primaryImg =
    product.images?.find((i) => i.is_primary) ?? product.images?.[0];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)]">
            {primaryImg ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={primaryImg.public_url}
                alt={primaryImg.alt_text || product.title}
                className="aspect-[16/10] w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[16/10] w-full items-center justify-center bg-[var(--bg-surface-muted)] text-[var(--text-muted)]">
                <Package className="h-12 w-12" />
              </div>
            )}
          </div>

          <div className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6">
            <h2 className="text-lg font-semibold">About This Educational Resource</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)]">
              {product.description}
            </p>

            {product.learning_objectives.length > 0 ? (
              <div className="pt-4">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Learning Objectives
                </h3>
                <ul className="mt-2 space-y-1.5">
                  {product.learning_objectives.map((obj) => (
                    <li
                      key={obj}
                      className="flex items-start gap-2 text-sm text-[var(--text-secondary)]"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-accent)]" />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <PreviewViewer previews={previews} />
        </div>

        <div className="space-y-5 lg:col-span-5">
          <Card>
            <CardContent className="space-y-4 p-6">
              <div className="flex flex-wrap gap-2">
                <Badge variant="neutral">{product.product_type}</Badge>
                {product.category ? (
                  <Badge variant="accent">{product.category.name}</Badge>
                ) : null}
                {product.subject ? (
                  <Badge variant="neutral">{product.subject.name}</Badge>
                ) : null}
                {product.academic_level ? (
                  <Badge variant="neutral">{product.academic_level.name}</Badge>
                ) : null}
              </div>

              <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                {product.title}
              </h1>

              <p className="text-sm text-[var(--text-secondary)]">
                {product.short_summary}
              </p>

              <div className="flex items-baseline gap-3 pt-1">
                <span className="text-3xl font-semibold text-[var(--text-primary)]">
                  {product.price_centavos === 0
                    ? "Free"
                    : formatCurrency(product.price_centavos, product.currency)}
                </span>
                {product.compare_at_centavos &&
                product.compare_at_centavos > product.price_centavos ? (
                  <span className="text-sm text-[var(--text-muted)] line-through">
                    {formatCurrency(product.compare_at_centavos, product.currency)}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  {Number(product.average_rating || 0).toFixed(1)} (
                  {product.review_count} verified reviews)
                </span>
                <span>{product.purchase_count} purchases</span>
              </div>

              {primaryInv?.requires_shipping ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  Stock available:{" "}
                  {Math.max(
                    0,
                    primaryInv.stock_quantity - primaryInv.reserved_quantity,
                  )}{" "}
                  &middot; Shipping fee:{" "}
                  {formatCurrency(primaryInv.shipping_fee_centavos)}
                </p>
              ) : (
                <p className="flex items-center gap-1.5 text-xs text-[var(--status-success)]">
                  <ShieldCheck className="h-4 w-4" />
                  Protected private digital download unlocked after verified payment
                </p>
              )}

              <ProductActions
                productId={product.id}
                isAuthenticated={Boolean(auth)}
                collections={userCollections}
              />
            </CardContent>
          </Card>

          {product.seller ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Store className="h-4 w-4 text-[var(--brand-accent)]" />
                  Creator Learning Studio
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <Link
                  href={`/studio/${product.seller.slug}`}
                  className="font-semibold text-[var(--text-primary)] hover:text-[var(--brand-accent)]"
                >
                  {product.seller.studio_name}
                </Link>
                <p className="text-xs text-[var(--text-muted)]">
                  Status: {product.seller.verification_status}
                </p>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">
                Verified Learner Reviews ({reviews.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {reviews.length > 0 ? (
                reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="border-b border-[var(--border-default)] pb-3 last:border-none last:pb-0"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {rev.title}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {rev.rating}/5 &middot; {formatDate(rev.created_at)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {rev.body}
                    </p>
                    {rev.seller_reply ? (
                      <p className="mt-2 rounded-[var(--radius-sm)] bg-[var(--bg-surface-muted)] p-2 text-xs text-[var(--text-secondary)]">
                        <strong>Studio reply:</strong> {rev.seller_reply}
                      </p>
                    ) : null}
                  </div>
                ))
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  No verified reviews yet. Only buyers who completed a purchase
                  may leave a review.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
