import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import type { AcademicLevel, Category, Subject } from "@/types/database";

export function CatalogFilterBar({
  actionPath,
  categories,
  subjects,
  levels,
  initialValues,
}: {
  actionPath: string;
  categories: Category[];
  subjects: Subject[];
  levels: AcademicLevel[];
  initialValues: {
    q?: string;
    category?: string;
    subject?: string;
    level?: string;
    type?: string;
    sort?: string;
    minPrice?: string;
    maxPrice?: string;
  };
}) {
  return (
    <form
      action={actionPath}
      method="GET"
      className="grid gap-3 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <Input
        name="q"
        defaultValue={initialValues.q ?? ""}
        placeholder="Search topics, skills, guides..."
        aria-label="Search query"
      />

      <Select
        name="category"
        defaultValue={initialValues.category ?? ""}
        aria-label="Filter by category"
      >
        <option value="">All Categories</option>
        {categories.map((c) => (
          <option key={c.id} value={c.slug}>
            {c.name}
          </option>
        ))}
      </Select>

      <Select
        name="subject"
        defaultValue={initialValues.subject ?? ""}
        aria-label="Filter by subject"
      >
        <option value="">All Academic Subjects</option>
        {subjects.map((s) => (
          <option key={s.id} value={s.slug}>
            {s.name}
          </option>
        ))}
      </Select>

      <Select
        name="level"
        defaultValue={initialValues.level ?? ""}
        aria-label="Filter by academic level"
      >
        <option value="">All Academic Levels</option>
        {levels.map((l) => (
          <option key={l.id} value={l.slug}>
            {l.name}
          </option>
        ))}
      </Select>

      <Select
        name="type"
        defaultValue={initialValues.type ?? ""}
        aria-label="Filter by product type"
      >
        <option value="">All Formats</option>
        <option value="digital">Digital Downloads</option>
        <option value="physical">Physical Learning Materials</option>
        <option value="hybrid">Hybrid Kits</option>
      </Select>

      <Input
        name="minPrice"
        type="number"
        min={0}
        defaultValue={initialValues.minPrice ?? ""}
        placeholder="Min price (PHP)"
        aria-label="Minimum price in PHP"
      />

      <Input
        name="maxPrice"
        type="number"
        min={0}
        defaultValue={initialValues.maxPrice ?? ""}
        placeholder="Max price (PHP)"
        aria-label="Maximum price in PHP"
      />

      <div className="flex gap-2">
        <Select
          name="sort"
          defaultValue={initialValues.sort ?? "newest"}
          aria-label="Sort results"
        >
          <option value="newest">Newest Published</option>
          <option value="popular">Most Popular</option>
          <option value="rating">Highest Rated</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
        </Select>
        <Button type="submit" variant="primary">
          Filter
        </Button>
      </div>
    </form>
  );
}
