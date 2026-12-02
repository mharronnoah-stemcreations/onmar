import Link from "next/link";
import { Store } from "lucide-react";
import { getPublicLearningStudios } from "@/services/catalog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export default async function StudiosDirectoryPage() {
  const studios = await getPublicLearningStudios();

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Learning Studios
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Explore independent storefronts operated by verified teachers,
            tutors, researchers, and educational publishers.
          </p>
        </div>
        <Link href="/apply-seller">
          <Button variant="primary">Apply to Open a Studio</Button>
        </Link>
      </div>

      {studios.length > 0 ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {studios.map((studio) => (
            <Link key={studio.id} href={`/studio/${studio.slug}`}>
              <Card className="flex h-full flex-col p-5 transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold">{studio.studio_name}</h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      /studio/{studio.slug}
                    </p>
                  </div>
                  <Badge variant="success">Verified</Badge>
                </div>
                <p className="mt-3 line-clamp-3 text-sm text-[var(--text-secondary)]">
                  {studio.tagline || studio.bio || "Educational creator storefront."}
                </p>
                {studio.specializations.length > 0 ? (
                  <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
                    {studio.specializations.slice(0, 4).map((spec) => (
                      <Badge key={spec} variant="neutral">
                        {spec}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Store className="h-6 w-6" />}
          title="No verified Learning Studios listed yet"
          description="Apply as an educational creator to establish the first verified Learning Studio."
          action={
            <Link href="/apply-seller">
              <Button variant="primary">Apply as Seller</Button>
            </Link>
          }
        />
      )}
    </div>
  );
}
