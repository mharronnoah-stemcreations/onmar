"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Store } from "lucide-react";
import { slugify } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";

const CATEGORIES = [
  "Study Guides & Reviewers",
  "Teaching & Lesson Kits",
  "Worksheets & Practice Sets",
  "STEM & Laboratory Kits",
  "Programming & Tech Resources",
  "Textbooks & Printed Workbooks",
];

export function SellerApplyForm({
  existingApplication,
}: {
  existingApplication: {
    id: string;
    intended_store_name: string;
    status: string;
    review_notes: string | null;
  } | null;
}) {
  const router = useRouter();
  const [storeName, setStoreName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [categories, setCategories] = React.useState<string[]>([]);
  const [description, setDescription] = React.useState("");
  const [background, setBackground] = React.useState("");
  const [sampleLinksRaw, setSampleLinksRaw] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitted, setSubmitted] = React.useState(false);

  if (existingApplication && existingApplication.status !== "rejected") {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Store className="h-5 w-5 text-[var(--brand-accent)]" />
            Seller Application Status
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex items-center gap-2">
            <span>Studio: {existingApplication.intended_store_name}</span>
            <Badge variant="info">{existingApplication.status}</Badge>
          </div>
          <p className="text-[var(--text-secondary)]">
            Your application is currently being reviewed by platform
            administration. Your existing customer capabilities remain active.
          </p>
        </CardContent>
      </Card>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const sampleLinks = sampleLinksRaw
      .split(/\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const res = await fetch("/api/seller/apply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        intendedStoreName: storeName,
        intendedSlug: slug || slugify(storeName),
        categories,
        description,
        educationalBackground: background,
        sampleLinks,
      }),
    });
    const json = (await res.json()) as { error?: string };
    setLoading(false);

    if (!res.ok) {
      setError(json.error ?? "Application failed.");
      return;
    }

    setSubmitted(true);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Store className="h-5 w-5 text-[var(--brand-accent)]" />
          Apply for a Learning Studio (Unified Account)
        </CardTitle>
        <p className="text-sm text-[var(--text-secondary)]">
          Upgrade your current customer account with seller capabilities—no
          duplicate account required.
        </p>
      </CardHeader>
      <CardContent>
        {existingApplication?.status === "rejected" ? (
          <div className="mb-4 rounded-[var(--radius-md)] bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning)]">
            Previous application note: {existingApplication.review_notes || "Not approved"}. You may submit an updated application below.
          </div>
        ) : null}

        {error ? (
          <div className="mb-4 rounded-[var(--radius-md)] bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger)]">
            {error}
          </div>
        ) : null}

        {submitted ? (
          <div className="rounded-[var(--radius-md)] bg-[var(--status-success-bg)] p-4 text-sm text-[var(--status-success)]">
            Seller application submitted! You will receive an email/in-app
            notification once reviewed.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Store Name</label>
                <Input
                  required
                  value={storeName}
                  onChange={(e) => {
                    setStoreName(e.target.value);
                    setSlug(slugify(e.target.value));
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Studio URL Slug</label>
                <Input
                  required
                  value={slug}
                  onChange={(e) => setSlug(slugify(e.target.value))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Subject / Resource Categories</label>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => {
                  const active = categories.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() =>
                        setCategories((prev) =>
                          prev.includes(c)
                            ? prev.filter((x) => x !== c)
                            : [...prev, c],
                        )
                      }
                      className={`rounded-full border px-3 py-1 text-xs cursor-pointer ${
                        active
                          ? "border-[var(--brand-accent)] bg-[var(--brand-accent)] text-white"
                          : "border-[var(--border-default)]"
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Store Description</label>
              <Textarea
                required
                minLength={20}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">
                Teaching / Author Credentials
              </label>
              <Input
                value={background}
                onChange={(e) => setBackground(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">
                Sample Resource URLs (one per line, optional)
              </label>
              <Textarea
                value={sampleLinksRaw}
                onChange={(e) => setSampleLinksRaw(e.target.value)}
                placeholder="https://example.com/sample-syllabus"
              />
            </div>

            <Button type="submit" disabled={loading}>
              {loading ? "Submitting..." : "Submit Seller Application"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
