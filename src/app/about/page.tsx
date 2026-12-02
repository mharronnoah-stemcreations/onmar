import Link from "next/link";
import { BRAND } from "@/config/brand";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
          About {BRAND.name}
        </h1>
        <p className="text-lg text-[var(--text-secondary)]">{BRAND.tagline}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Our Educational Ecosystem</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm leading-relaxed text-[var(--text-secondary)]">
          <p>
            {BRAND.name} is an original multi-vendor educational commerce
            marketplace built for students, teachers, tutors, researchers, and
            independent educational creators. Unlike generic retail sites, every
            listing is organized around academic subjects, learning objectives,
            grade levels, and verified previews.
          </p>
          <p>
            Verified educators operate independent Learning Studios to publish
            both digital deliverables (study guides, worksheets, slides, code
            kits) and physical materials (textbooks, lab kits, manipulatives)
            under one unified identity.
          </p>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-3">
        <Link href="/explore">
          <Button variant="primary">Explore Resources</Button>
        </Link>
        <Link href="/register?mode=seller">
          <Button variant="outline">Apply as Educational Creator</Button>
        </Link>
      </div>
    </div>
  );
}
