import Link from "next/link";
import { BookOpen } from "lucide-react";
import { getTaxonomies, searchPublishedProducts } from "@/services/catalog";
import { CatalogFilterBar } from "@/components/marketplace/catalog-filter-bar";
import { ProductCard } from "@/components/marketplace/product-card";
import { EmptyState } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const pick = (k: string) =>
    typeof sp[k] === "string" ? sp[k] : undefined;

  const page = Math.max(1, Number(pick("page") ?? "1") || 1);
  const [taxonomies, result] = await Promise.all([
    getTaxonomies(),
    searchPublishedProducts({
      q: pick("q"),
      category: pick("category"),
      subject: pick("subject"),
      level: pick("level"),
      type: pick("type") as "digital" | "physical" | "hybrid" | undefined,
      minPricePesos: pick("minPrice") ? Number(pick("minPrice")) : undefined,
      maxPricePesos: pick("maxPrice") ? Number(pick("maxPrice")) : undefined,
      sort: (pick("sort") as "newest" | "popular" | "rating" | "price_asc" | "price_desc") ?? "newest",
      page,
      pageSize: 12,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Explore Educational Resources
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Discover approved study guides, lesson kits, worksheets, and physical
          learning equipment.
        </p>
      </div>

      <CatalogFilterBar
        actionPath="/explore"
        categories={taxonomies.categories}
        subjects={taxonomies.subjects}
        levels={taxonomies.academicLevels}
        initialValues={{
          q: pick("q"),
          category: pick("category"),
          subject: pick("subject"),
          level: pick("level"),
          type: pick("type"),
          sort: pick("sort"),
          minPrice: pick("minPrice"),
          maxPrice: pick("maxPrice"),
        }}
      />

      <p className="text-xs text-[var(--text-muted)]">
        Showing {result.products.length} of {result.total} published resources
      </p>

      {result.products.length > 0 ? (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {result.products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-center gap-3 pt-4">
              {page > 1 ? (
                <Link href={`/explore?page=${page - 1}`}>
                  <Button variant="outline" size="sm">Previous</Button>
                </Link>
              ) : null}
              <span className="text-xs text-[var(--text-secondary)]">
                Page {page} of {totalPages}
              </span>
              {page < totalPages ? (
                <Link href={`/explore?page=${page + 1}`}>
                  <Button variant="outline" size="sm">Next</Button>
                </Link>
              ) : null}
            </div>
          ) : null}
        </>
      ) : (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No matching educational resources found"
          description="Try clearing filters or searching across all subjects and formats."
          action={
            <Link href="/explore">
              <Button variant="outline">Reset Filters</Button>
            </Link>
          }
        />
      )}
    </div>
  );
}
