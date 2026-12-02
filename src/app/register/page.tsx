"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Store, UserPlus } from "lucide-react";
import { BRAND } from "@/config/brand";
import { slugify } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";

const CATEGORY_OPTIONS = [
  "Study Guides & Reviewers",
  "Teaching & Lesson Kits",
  "Worksheets & Practice Sets",
  "STEM & Laboratory Kits",
  "Programming & Tech Resources",
  "Textbooks & Printed Workbooks",
];

function RegisterFormInner() {
  const searchParams = useSearchParams();
  const initialMode =
    searchParams.get("mode") === "seller" ? "seller" : "customer";

  const [mode, setMode] = React.useState<"customer" | "seller">(initialMode);
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [acceptedTerms, setAcceptedTerms] = React.useState(false);

  // Seller-only fields
  const [intendedStoreName, setIntendedStoreName] = React.useState("");
  const [intendedSlug, setIntendedSlug] = React.useState("");
  const [selectedCategories, setSelectedCategories] = React.useState<string[]>(
    [],
  );
  const [storeDescription, setStoreDescription] = React.useState("");
  const [educationalBackground, setEducationalBackground] = React.useState("");

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  function toggleCategory(cat: string) {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    const payload =
      mode === "seller"
        ? {
            accountType: "seller",
            fullName,
            email,
            password,
            acceptedTerms,
            intendedStoreName,
            intendedSlug: intendedSlug || slugify(intendedStoreName),
            categories: selectedCategories,
            storeDescription,
            educationalBackground,
          }
        : {
            accountType: "customer",
            fullName,
            email,
            password,
            acceptedTerms,
          };

    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as { error?: string; message?: string };
    setLoading(false);

    if (!res.ok) {
      setError(json.error ?? "Registration failed.");
      return;
    }

    setSuccessMsg(
      json.message ??
        "Account registered. Check your inbox to verify your email address.",
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl flex-1 px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Join {BRAND.name}</CardTitle>
          <p className="text-sm text-[var(--text-secondary)]">
            One account supports learning, purchasing, and (when approved)
            operating your own Learning Studio.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode("customer")}
              className={`flex items-center justify-center gap-2 rounded-[var(--radius-md)] border px-3 py-2.5 text-sm font-medium cursor-pointer ${
                mode === "customer"
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
              }`}
            >
              <UserPlus className="h-4 w-4" />
              Create a Customer Account
            </button>
            <button
              type="button"
              onClick={() => setMode("seller")}
              className={`flex items-center justify-center gap-2 rounded-[var(--radius-md)] border px-3 py-2.5 text-sm font-medium cursor-pointer ${
                mode === "seller"
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
              }`}
            >
              <Store className="h-4 w-4" />
              Register as a Seller
            </button>
          </div>
        </CardHeader>

        <CardContent>
          {error ? (
            <div className="mb-4 rounded-[var(--radius-md)] bg-[var(--status-danger-bg)] p-3 text-xs font-medium text-[var(--status-danger)]">
              {error}
            </div>
          ) : null}

          {successMsg ? (
            <div className="mb-4 rounded-[var(--radius-md)] bg-[var(--status-success-bg)] p-4 text-sm font-medium text-[var(--status-success)]">
              {successMsg}{" "}
              <Link href="/login" className="underline">
                Proceed to Login
              </Link>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Full Name</label>
                <Input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Juan Dela Cruz"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Email Address</label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">
                Strong Password (min 10 chars, upper/lower/number/symbol)
              </label>
              <Input
                type="password"
                required
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {mode === "seller" ? (
              <div className="space-y-4 border-t border-[var(--border-default)] pt-4">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Learning Studio Onboarding Information
                </h3>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">
                      Intended Store / Studio Name
                    </label>
                    <Input
                      required
                      value={intendedStoreName}
                      onChange={(e) => {
                        setIntendedStoreName(e.target.value);
                        setIntendedSlug(slugify(e.target.value));
                      }}
                      placeholder="Manila STEM Studio"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">
                      Studio Public URL (/studio/...)
                    </label>
                    <Input
                      required
                      value={intendedSlug}
                      onChange={(e) => setIntendedSlug(slugify(e.target.value))}
                      placeholder="manila-stem-studio"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium">
                    Educational Product Categories (select at least one)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORY_OPTIONS.map((cat) => {
                      const active = selectedCategories.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleCategory(cat)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer ${
                            active
                              ? "border-[var(--brand-accent)] bg-[var(--brand-accent)] text-white"
                              : "border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium">
                    Short Store Description
                  </label>
                  <Textarea
                    required
                    minLength={20}
                    value={storeDescription}
                    onChange={(e) => setStoreDescription(e.target.value)}
                    placeholder="Describe the educational resources you teach, create, or publish..."
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium">
                    Educator / Creator Background (optional)
                  </label>
                  <Input
                    value={educationalBackground}
                    onChange={(e) => setEducationalBackground(e.target.value)}
                    placeholder="Licensed teacher, curriculum author, STEM instructor..."
                  />
                </div>
              </div>
            ) : null}

            <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                required
                className="mt-0.5"
              />
              <span>
                I accept the{" "}
                <Link href="/legal/terms" className="underline">
                  Terms &amp; Conditions
                </Link>{" "}
                and{" "}
                <Link href="/legal/privacy" className="underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>

            <Button type="submit" disabled={loading} className="w-full">
              {loading
                ? "Creating Account..."
                : mode === "seller"
                  ? "Create Account & Submit Seller Application"
                  : "Create Customer Account"}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-[var(--text-secondary)]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-[var(--brand-accent)] hover:underline"
            >
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-sm">Loading...</div>}>
      <RegisterFormInner />
    </React.Suspense>
  );
}
