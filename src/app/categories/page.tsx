import Link from "next/link";
import { BookOpen, GraduationCap, Layers } from "lucide-react";
import { getTaxonomies } from "@/services/catalog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const { categories, subjects, academicLevels } = await getTaxonomies();

  return (
    <div className="mx-auto w-full max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Categories, Subjects &amp; Academic Levels
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Browse structured knowledge domains curated across the marketplace.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <BookOpen className="h-5 w-5 text-[var(--brand-accent)]" /> Resource Categories
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <Link key={cat.id} href={`/explore?category=${encodeURIComponent(cat.slug)}`}>
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardHeader>
                  <CardTitle>{cat.name}</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-[var(--text-secondary)]">
                  {cat.description}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Layers className="h-5 w-5 text-[var(--brand-accent)]" /> Academic Subjects
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {subjects.map((subj) => (
            <Link key={subj.id} href={`/explore?subject=${encodeURIComponent(subj.slug)}`}>
              <Card className="h-full p-4 transition-colors hover:border-[var(--brand-accent)]">
                <h3 className="font-medium text-sm">{subj.name}</h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {subj.description}
                </p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <GraduationCap className="h-5 w-5 text-[var(--brand-accent)]" /> Academic &amp; Skill Levels
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {academicLevels.map((lvl) => (
            <Link key={lvl.id} href={`/explore?level=${encodeURIComponent(lvl.slug)}`}>
              <Card className="h-full p-4 transition-colors hover:border-[var(--brand-accent)]">
                <h3 className="font-medium text-sm">{lvl.name}</h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {lvl.description}
                </p>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
