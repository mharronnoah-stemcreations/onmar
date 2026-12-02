"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { slugify } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import type { SellerProfile } from "@/types/database";

export function StudioCustomizationForm({ studio }: { studio: SellerProfile }) {
  const router = useRouter();
  const [studioName, setStudioName] = React.useState(studio.studio_name);
  const [slug, setSlug] = React.useState(studio.slug);
  const [tagline, setTagline] = React.useState(studio.tagline);
  const [bio, setBio] = React.useState(studio.bio);
  const [specializationsText, setSpecializationsText] = React.useState(
    studio.specializations.join(", "),
  );
  const [storePolicies, setStorePolicies] = React.useState(studio.store_policies);
  const [websiteUrl, setWebsiteUrl] = React.useState(
    studio.social_links?.website ?? "",
  );
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setErr(null);

    const res = await fetch("/api/seller/studio", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studioName,
        slug: slugify(slug),
        tagline,
        bio,
        specializations: specializationsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        storePolicies,
        logoUrl: studio.logo_url,
        bannerUrl: studio.banner_url,
        websiteUrl,
      }),
    });
    const json = (await res.json()) as { error?: string };
    setBusy(false);

    if (!res.ok) {
      setErr(json.error ?? "Failed to update studio.");
      return;
    }

    setMsg("Learning Studio storefront updated.");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Storefront Profile</CardTitle>
          <Link
            href={`/studio/${slug}`}
            className="text-xs font-medium text-[var(--brand-accent)] hover:underline"
          >
            Preview /studio/{slug} &rarr;
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {err ? (
          <p className="mb-3 rounded bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger)]">
            {err}
          </p>
        ) : null}
        {msg ? (
          <p className="mb-3 rounded bg-[var(--status-success-bg)] p-3 text-xs text-[var(--status-success)]">
            {msg}
          </p>
        ) : null}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Studio Name</label>
              <Input
                required
                value={studioName}
                onChange={(e) => setStudioName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Public URL Slug</label>
              <Input
                required
                value={slug}
                onChange={(e) => setSlug(slugify(e.target.value))}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">Tagline</label>
            <Input value={tagline} onChange={(e) => setTagline(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">Educator / Studio Introduction</label>
            <Textarea value={bio} onChange={(e) => setBio(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">
              Specializations (comma-separated)
            </label>
            <Input
              value={specializationsText}
              onChange={(e) => setSpecializationsText(e.target.value)}
              placeholder="Calculus, PRC Board Review, STEM Worksheets"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">Store Policies</label>
            <Textarea
              value={storePolicies}
              onChange={(e) => setStorePolicies(e.target.value)}
              placeholder="Classroom licensing terms, physical shipping lead times..."
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">Website / Social URL (optional)</label>
            <Input
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <Button type="submit" disabled={busy}>
            {busy ? "Saving..." : "Save Studio Settings"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
