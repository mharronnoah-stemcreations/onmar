"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Lock, ShieldCheck } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { BRAND } from "@/config/brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const QUERY_ERROR_MESSAGES: Record<string, string> = {
  db_setup_required:
    "Database table permissions or migrations are incomplete. Please run supabase/migrations/0001 through 0005 in your Supabase SQL Editor.",
};

function LoginFormInner() {
  const searchParams = useSearchParams();
  const explicitRedirect = searchParams.get("redirect");
  const queryErrorCode = searchParams.get("error");

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [mfaStep, setMfaStep] = React.useState(false);
  const [mfaFactorId, setMfaFactorId] = React.useState("");
  const [totpCode, setTotpCode] = React.useState("");
  const [targetRedirect, setTargetRedirect] = React.useState("/dashboard");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(
    queryErrorCode ? (QUERY_ERROR_MESSAGES[queryErrorCode] ?? null) : null,
  );

  function resolveSafeTarget(fallback: string): string {
    if (
      explicitRedirect &&
      explicitRedirect.startsWith("/") &&
      !explicitRedirect.startsWith("//")
    ) {
      return explicitRedirect;
    }
    return fallback.startsWith("/") ? fallback : "/dashboard";
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = (await res.json()) as {
        error?: string;
        defaultRedirect?: string;
      };

      if (!res.ok) {
        setLoading(false);
        setError(json.error ?? "Sign-in failed.");
        return;
      }

      const nextPath = resolveSafeTarget(json.defaultRedirect ?? "/dashboard");
      setTargetRedirect(nextPath);

      try {
        const supabase = createSupabaseBrowserClient();
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const verifiedTotp = factors?.totp?.find(
          (f) => f.status === "verified",
        );
        if (verifiedTotp) {
          setMfaFactorId(verifiedTotp.id);
          setMfaStep(true);
          setLoading(false);
          return;
        }
      } catch {
        // Proceed with full page navigation if MFA is not enrolled yet
      }

      window.location.assign(nextPath);
    } catch {
      setLoading(false);
      setError("Network error while signing in. Please try again.");
    }
  }

  async function handleVerifyMfa(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: challenge, error: chalErr } =
        await supabase.auth.mfa.challenge({ factorId: mfaFactorId });
      if (chalErr || !challenge) {
        throw new Error(chalErr?.message ?? "MFA challenge failed.");
      }
      const { error: verErr } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: challenge.id,
        code: totpCode.trim(),
      });
      if (verErr) {
        throw new Error(verErr.message);
      }
      window.location.assign(targetRedirect);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid MFA code.");
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Lock className="h-5 w-5 text-[var(--brand-accent)]" />
            {mfaStep ? "Two-Factor Verification" : `Sign in to ${BRAND.name}`}
          </CardTitle>
          <p className="text-sm text-[var(--text-secondary)]">
            {mfaStep
              ? "Enter the 6-digit code from your authenticator app."
              : "Access your learning library, collections, or Learning Studio."}
          </p>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="mb-4 rounded-[var(--radius-md)] bg-[var(--status-danger-bg)] p-3 text-xs font-medium text-[var(--status-danger)]">
              {error}
            </div>
          ) : null}

          {!mfaStep ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Email Address</label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium">Password</label>
                  <Link
                    href="/forgot-password"
                    className="text-xs text-[var(--brand-accent)] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "Signing in..." : "Sign In"}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyMfa} className="space-y-4">
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-medium">
                  <ShieldCheck className="h-4 w-4 text-[var(--brand-accent)]" />
                  Authenticator Code
                </label>
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="000000"
                />
              </div>
              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "Verifying..." : "Verify & Continue"}
              </Button>
            </form>
          )}

          <p className="mt-5 text-center text-xs text-[var(--text-secondary)]">
            New to {BRAND.name}?{" "}
            <Link
              href="/register"
              className="font-medium text-[var(--brand-accent)] hover:underline"
            >
              Create an account
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={<div className="p-8 text-center text-sm">Loading...</div>}
    >
      <LoginFormInner />
    </React.Suspense>
  );
}
