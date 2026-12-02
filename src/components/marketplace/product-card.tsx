import Link from "next/link";
import { BookOpen, Eye, Package, Star } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { Product } from "@/types/database";

export function ProductCard({
  product,
  matchReasons,
}: {
  product: Product;
  matchReasons?: string[];
}) {
  const primaryImage =
    product.images?.find((img) => img.is_primary) ?? product.images?.[0];

  return (
    <Card className="group flex flex-col overflow-hidden transition-shadow hover:shadow-md">
      <Link
        href={`/products/${product.slug}`}
        className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--bg-surface-muted)]"
      >
        {primaryImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={primaryImage.public_url}
            alt={primaryImage.alt_text || product.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[var(--text-muted)]">
            {product.product_type === "physical" ? (
              <Package className="h-8 w-8" />
            ) : (
              <BookOpen className="h-8 w-8" />
            )}
            <span className="text-xs font-medium uppercase tracking-wider">
              {product.product_type} resource
            </span>
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge variant="neutral" className="bg-[var(--bg-surface)]/95">
            {product.product_type === "digital"
              ? "Digital"
              : product.product_type === "physical"
                ? "Physical"
                : "Hybrid"}
          </Badge>
          {product.has_preview ? (
            <Badge variant="accent">
              <Eye className="h-3 w-3" /> Preview
            </Badge>
          ) : null}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
          {product.subject?.name ? <span>{product.subject.name}</span> : null}
          {product.subject?.name && product.academic_level?.name ? (
            <span>&middot;</span>
          ) : null}
          {product.academic_level?.name ? (
            <span>{product.academic_level.name}</span>
          ) : null}
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="mt-1.5 line-clamp-2 text-base font-semibold text-[var(--text-primary)] hover:text-[var(--brand-accent)]"
        >
          {product.title}
        </Link>

        <p className="mt-1 line-clamp-2 text-sm text-[var(--text-secondary)]">
          {product.short_summary}
        </p>

        {matchReasons && matchReasons.length > 0 ? (
          <p className="mt-2 text-xs font-medium text-[var(--brand-accent)]">
            {matchReasons[0]}
          </p>
        ) : null}

        <div className="mt-auto pt-4">
          {product.seller ? (
            <Link
              href={`/studio/${product.seller.slug}`}
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              by {product.seller.studio_name}
            </Link>
          ) : null}

          <div className="mt-2 flex items-center justify-between border-t border-[var(--border-default)] pt-2.5">
            <span className="text-base font-semibold text-[var(--text-primary)]">
              {product.price_centavos === 0
                ? "Free"
                : formatCurrency(product.price_centavos, product.currency)}
            </span>

            <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {Number(product.average_rating || 0).toFixed(1)} (
              {product.review_count})
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}
