import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Compass,
  FolderKanban,
  GraduationCap,
  Layers,
  ShieldCheck,
  Sparkles,
  Store,
} from "lucide-react";
import { BRAND } from "@/config/brand";
import { isSupabaseConfigured } from "@/config/env";
import { getAuthContext } from "@/lib/auth/session";
import { rankProductsForLearner } from "@/lib/discovery/recommender";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getPublicLearningStudios,
  getTaxonomies,
  searchPublishedProducts,
} from "@/services/catalog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { ProductCard } from "@/components/marketplace/product-card";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const configured = isSupabaseConfigured();
  const [auth, taxonomies, newestResult, popularResult, studios] =
    await Promise.all([
      getAuthContext(),
      getTaxonomies(),
      searchPublishedProducts({ sort: "newest", pageSize: 8 }),
      searchPublishedProducts({ sort: "popular", pageSize: 4 }),
      getPublicLearningStudios(),
    ]);

  let announcements: Array<{ id: string; title: string; body: string; level: string }> =
    [];
  let personalizedPicks: ReturnType<typeof rankProductsForLearner> = [];

  if (configured) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data: ann } = await supabase
        .from("platform_announcements")
        .select("id, title, body, level")
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(2);
      announcements = (ann ?? []) as typeof announcements;

      if (auth) {
        const { data: prefs } = await supabase
          .from("user_preferences")
          .select("preferred_subjects, preferred_academic_levels, preferred_learning_goals")
          .eq("user_id", auth.userId)
          .maybeSingle();

        if (prefs && newestResult.products.length > 0) {
          personalizedPicks = rankProductsForLearner(newestResult.products, {
            preferredSubjects: prefs.preferred_subjects ?? [],
            preferredAcademicLevels: prefs.preferred_academic_levels ?? [],
            preferredLearningGoals: prefs.preferred_learning_goals ?? [],
          }).slice(0, 4);
        }
      }
    }
  }

  return (
    <div className="flex flex-col">
      {announcements.length > 0 ? (
        <div className="border-b border-[var(--border-default)] bg-[var(--brand-accent-soft)]/50 px-4 py-2.5 text-center text-xs font-medium text-[var(--text-primary)]">
          {announcements[0].title}: {announcements[0].body}
        </div>
      ) : null}

      {!configured ? (
        <div className="border-b border-[var(--border-default)] bg-[var(--status-warning-bg)] px-4 py-3 text-center text-xs font-medium text-[var(--status-warning)]">
          Supabase connection variables are not configured in{" "}
          <code>.env.local</code> yet. Public catalog &amp; live authentication
          will activate once database credentials are applied.
        </div>
      ) : null}

      {/* Hero: Knowledge Discovery First */}
      <section className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-20">
          <div className="space-y-6 lg:col-span-7">
            <Badge variant="accent">
              <Sparkles className="h-3.5 w-3.5" />
              Educational Discovery Ecosystem
            </Badge>

            <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-5xl">
              {BRAND.tagline}
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              {BRAND.name} connects students, teachers, tutors, and independent
              educational creators through verified Learning Studios, transparent
              resource previews, curated Collections, and structured Learning
              Journeys.
            </p>

            <div className="flex flex-wrap gap-3">
              <Link href="/explore">
                <Button size="lg" variant="primary">
                  <Compass className="h-4 w-4" />
                  Explore Learning Resources
                </Button>
              </Link>
              <Link href="/studios">
                <Button size="lg" variant="outline">
                  <Store className="h-4 w-4" />
                  Browse Learning Studios
                </Button>
              </Link>
              <Link href="/register?mode=seller">
                <Button size="lg" variant="ghost">
                  Open Your Studio <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <GraduationCap className="h-4 w-4 text-[var(--brand-accent)]" />
                  Learning Discovery
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                Filter by academic subject, grade level, learning objectives,
                exam preparation, and verified resource previews.
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Store className="h-4 w-4 text-[var(--brand-accent)]" />
                  Learning Studios
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                Independent verified storefronts for educators, tutors, and
                curriculum publishers with transparent policies.
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <FolderKanban className="h-4 w-4 text-[var(--brand-accent)]" />
                  Collections &amp; Journeys
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                Organize saved and purchased resources into semester folders or
                step-by-step study roadmaps.
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <ShieldCheck className="h-4 w-4 text-[var(--brand-accent)]" />
                  Protected Delivery
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                Moderated listings, file-signature inspection, private digital
                storage, and purchase-verified downloads.
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Academic Subjects & Discovery Pathways */}
      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              Discover by Subject &amp; Level
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Explore structured pathways across K-12, university, board exams,
              and applied technical skills.
            </p>
          </div>
          <Link
            href="/categories"
            className="text-sm font-medium text-[var(--brand-accent)] hover:underline"
          >
            View all taxonomies &rarr;
          </Link>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {taxonomies.subjects.slice(0, 8).map((subject) => (
            <Link
              key={subject.id}
              href={`/explore?subject=${encodeURIComponent(subject.slug)}`}
              className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--brand-accent)]"
            >
              <div className="flex items-center gap-2 font-medium text-sm text-[var(--text-primary)]">
                <Layers className="h-4 w-4 text-[var(--brand-accent)]" />
                {subject.name}
              </div>
              <p className="mt-1.5 line-clamp-2 text-xs text-[var(--text-secondary)]">
                {subject.description}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Personalized Rule-Based Discovery (Authenticated Learners) */}
      {personalizedPicks.length > 0 ? (
        <section className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                Recommended for Your Learning Profile
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Ranked transparently from your selected subjects, academic
                levels, and learning goals.
              </p>
            </div>
            <Link
              href="/settings"
              className="text-xs font-medium text-[var(--brand-accent)] hover:underline"
            >
              Update interests
            </Link>
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {personalizedPicks.map(({ product, reasons }) => (
              <ProductCard
                key={product.id}
                product={product}
                matchReasons={reasons}
              />
            ))}
          </div>
        </section>
      ) : null}

      {/* Recently Published Educational Resources */}
      <section className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              Recently Published Resources
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Approved study materials, lesson kits, and physical learning
              tools from verified creators.
            </p>
          </div>
          <Link
            href="/explore"
            className="text-sm font-medium text-[var(--brand-accent)] hover:underline"
          >
            Browse full catalog &rarr;
          </Link>
        </div>

        <div className="mt-6">
          {newestResult.products.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {newestResult.products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<BookOpen className="h-6 w-6" />}
              title="No published educational resources yet"
              description="Approved listings created by verified sellers will appear here automatically once published."
              action={
                <Link href="/register?mode=seller">
                  <Button variant="primary">Apply as First Creator</Button>
                </Link>
              }
            />
          )}
        </div>
      </section>

      {/* Popular Study Materials */}
      {popularResult.products.length > 0 ? (
        <section className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Popular Study Materials
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {popularResult.products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      ) : null}

      {/* Featured Learning Studios */}
      <section className="border-t border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                Featured Learning Studios
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Independent educational storefronts vetted by platform
                administration.
              </p>
            </div>
            <Link
              href="/studios"
              className="text-sm font-medium text-[var(--brand-accent)] hover:underline"
            >
              All studios &rarr;
            </Link>
          </div>

          <div className="mt-6">
            {studios.length > 0 ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {studios.slice(0, 6).map((studio) => (
                  <Link key={studio.id} href={`/studio/${studio.slug}`}>
                    <Card className="h-full p-5 transition-shadow hover:shadow-md">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-semibold text-[var(--text-primary)]">
                            {studio.studio_name}
                          </h3>
                          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                            /studio/{studio.slug}
                          </p>
                        </div>
                        <Badge variant="success">Verified</Badge>
                      </div>
                      <p className="mt-3 line-clamp-2 text-sm text-[var(--text-secondary)]">
                        {studio.tagline || studio.bio || "Independent educational creator studio."}
                      </p>
                      {studio.specializations.length > 0 ? (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {studio.specializations.slice(0, 3).map((spec) => (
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
                title="Learning Studios open for applications"
                description="Educators, tutors, and creators can apply to launch an independent Learning Studio."
                action={
                  <Link href="/apply-seller">
                    <Button variant="outline">Submit Studio Application</Button>
                  </Link>
                }
              />
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
