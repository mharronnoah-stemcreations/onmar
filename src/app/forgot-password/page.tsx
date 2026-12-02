"use client";

import * as React from "react";
import Link from "next/link";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [status, setStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setStatus(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        },
      );
      if (resetErr) throw resetErr;
      setStatus(
        "If an account exists for that email, a password recovery link has been sent.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send recovery email.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>Password Recovery</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? (
            <p className="rounded bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger)]">
              {error}
            </p>
          ) : null}
          {status ? (
            <p className="rounded bg-[var(--status-success-bg)] p-3 text-xs text-[var(--status-success)]">
              {status}
            </p>
          ) : null}
          <form onSubmit={handleSubmit} className="space-y-3">
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your account email"
            />
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Sending..." : "Send Recovery Link"}
            </Button>
          </form>
          <Link href="/login" className="block text-center text-xs underline">
            Back to login
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
