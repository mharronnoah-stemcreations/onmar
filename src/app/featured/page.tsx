import Link from "next/link";
import { Sparkles, Store } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { searchPublishedProducts, getPublicLearningStudios } from "@/services/catalog";
import { ProductCard } from "@/components/marketplace/product-card";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export default async function FeaturedPage() {
  const [newest, popular, studios] = await Promise.all([
    searchPublishedProducts({ sort: "newest", pageSize: 4 }),
    searchPublishedProducts({ sort: "popular", pageSize: 4 }),
    getPublicLearningStudios(),
  ]);

  let curatedItems: Array<{ section: string; product_id: string | null }> = [];
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    const { data } = await supabase
      .from("featured_products")
      .select("section, product_id")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });
    curatedItems = (data ?? []) as typeof curatedItems;
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-12 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <Badge variant="accent">
          <Sparkles className="h-3.5 w-3.5" /> Creator Spotlight
        </Badge>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Featured Resources &amp; Educators
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Highlighting verified Learning Studios, popular study materials, and
          newly approved educational kits ({curatedItems.length} admin-pinned
          spotlight placements active).
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Featured Learning Studios</h2>
        {studios.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {studios.slice(0, 6).map((studio) => (
              <Link key={studio.id} href={`/studio/${studio.slug}`}>
                <Card className="h-full p-5 hover:shadow-md">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">{studio.studio_name}</h3>
                    <Badge variant="success">Verified</Badge>
                  </div>
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">
                    {studio.tagline || studio.bio}
                  </p>
                </Card>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Store className="h-6 w-6" />}
            title="No verified Learning Studios yet"
            description="Approved educational creators will be showcased here."
          />
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Popular Study Materials</h2>
        {popular.products.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {popular.products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-[var(--text-muted)]">
            Popular resources will appear once published items receive learner orders.
          </p>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Recently Published</h2>
        {newest.products.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {newest.products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-[var(--text-muted)]">
            No newly published items yet.
          </p>
        )}
      </section>
    </div>
  );
}
