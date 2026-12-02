import { notFound } from "next/navigation";
import { ShieldCheck, Store } from "lucide-react";
import { getLearningStudioBySlug } from "@/services/catalog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { ProductCard } from "@/components/marketplace/product-card";

export const dynamic = "force-dynamic";

export default async function LearningStudioPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { studio, products } = await getLearningStudioBySlug(slug);

  if (!studio) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <Card className="overflow-hidden">
        <div className="h-32 w-full bg-[var(--bg-subtle)]">
          {studio.banner_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={studio.banner_url}
              alt={`${studio.studio_name} banner`}
              className="h-full w-full object-cover"
            />
          ) : null}
        </div>
        <div className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
                  {studio.studio_name}
                </h1>
                <Badge variant="success">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {studio.verification_status}
                </Badge>
              </div>
              {studio.tagline ? (
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {studio.tagline}
                </p>
              ) : null}
            </div>
            {studio.specializations.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {studio.specializations.map((spec) => (
                  <Badge key={spec} variant="accent">
                    {spec}
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>

          {studio.bio ? (
            <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">
              {studio.bio}
            </p>
          ) : null}
        </div>
      </Card>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-9">
          <h2 className="text-lg font-semibold">Studio Catalog ({products.length})</h2>
          {products.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Store className="h-6 w-6" />}
              title="No published resources yet"
              description="This Learning Studio has not published approved resources yet."
            />
          )}
        </div>

        <aside className="space-y-4 lg:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Studio Policies</CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {studio.store_policies ||
                "Standard marketplace refund, copyright, and digital delivery policies apply."}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
