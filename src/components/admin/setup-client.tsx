"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function AdminSetupClient({
  email,
  emailConfirmed,
  aal,
  hasSuperAdminRole,
  provisioningLocked,
}: {
  email: string;
  emailConfirmed: boolean;
  aal: "aal1" | "aal2";
  hasSuperAdminRole: boolean;
  provisioningLocked: boolean;
}) {
  const router = useRouter();
  const [bootstrapSecret, setBootstrapSecret] = React.useState("");
  const [qrCode, setQrCode] = React.useState<string | null>(null);
  const [factorId, setFactorId] = React.useState<string | null>(null);
  const [totpCode, setTotpCode] = React.useState("");
  const [err, setErr] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function enrollMfa() {
    setErr(null);
    const supabase = createSupabaseBrowserClient();
    const { data: existing } = await supabase.auth.mfa.listFactors();
    const verified = existing?.totp?.find((f) => f.status === "verified");
    if (verified) {
      setFactorId(verified.id);
      setQrCode("EXISTING_FACTOR");
      return;
    }

    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Super Admin Authenticator",
    });
    if (error || !data) {
      setErr(error?.message ?? "Unable to enroll TOTP MFA.");
      return;
    }
    setFactorId(data.id);
    setQrCode(data.totp.qr_code);
  }

  async function verifyMfa(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId) return;
    setErr(null);
    setBusy(true);
    const supabase = createSupabaseBrowserClient();
    const { data: chal, error: cErr } = await supabase.auth.mfa.challenge({
      factorId,
    });
    if (cErr || !chal) {
      setBusy(false);
      setErr(cErr?.message ?? "MFA challenge failed.");
      return;
    }
    const { error: vErr } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: chal.id,
      code: totpCode.trim(),
    });
    setBusy(false);
    if (vErr) {
      setErr(vErr.message);
      return;
    }
    setMsg("Session upgraded to MFA assurance level aal2.");
    router.refresh();
  }

  async function completeBootstrap(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    const res = await fetch("/api/admin/bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bootstrapSecret }),
    });
    const json = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      setErr(json.error ?? "Super administrator bootstrap failed.");
      return;
    }
    router.push("/admin");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <ShieldCheck className="h-5 w-5 text-[var(--brand-accent)]" />
          Protected Super Administrator Setup
        </CardTitle>
        <p className="text-sm text-[var(--text-secondary)]">
          Designated Owner Identity: <strong>{email}</strong>
        </p>
      </CardHeader>
      <CardContent className="space-y-5 text-sm">
        <div className="space-y-2 rounded border border-[var(--border-default)] p-4">
          <div className="flex items-center justify-between">
            <span>1. Verified Email Identity</span>
            <Badge variant={emailConfirmed ? "success" : "danger"}>
              {emailConfirmed ? "Confirmed" : "Pending Verification"}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span>2. Multi-Factor Authentication (aal2)</span>
            <Badge variant={aal === "aal2" ? "success" : "warning"}>
              {aal}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span>3. One-Time Provisioning Lock</span>
            <Badge variant={hasSuperAdminRole ? "success" : "neutral"}>
              {hasSuperAdminRole
                ? "Provisioned"
                : provisioningLocked
                  ? "Locked"
                  : "Ready"}
            </Badge>
          </div>
        </div>

        {err ? (
          <p className="rounded bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger)]">
            {err}
          </p>
        ) : null}
        {msg ? (
          <p className="rounded bg-[var(--status-success-bg)] p-3 text-xs text-[var(--status-success)]">
            {msg}
          </p>
        ) : null}

        {aal !== "aal2" ? (
          <div className="space-y-3">
            <p className="text-xs text-[var(--text-secondary)]">
              Super Administrator operations require TOTP MFA verification (
              <code>aal2</code>). Enroll or verify your authenticator factor
              below:
            </p>
            {!qrCode ? (
              <Button variant="outline" onClick={enrollMfa}>
                Start / Verify TOTP MFA
              </Button>
            ) : (
              <form onSubmit={verifyMfa} className="space-y-3">
                {qrCode !== "EXISTING_FACTOR" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={
                      qrCode.startsWith("data:")
                        ? qrCode
                        : `data:image/svg+xml;utf8,${encodeURIComponent(qrCode)}`
                    }
                    alt="Admin MFA QR Code"
                    className="h-44 w-44 rounded border bg-white p-2"
                  />
                ) : null}
                <div className="flex max-w-xs gap-2">
                  <Input
                    required
                    maxLength={6}
                    placeholder="6-digit TOTP code"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                  />
                  <Button type="submit" disabled={busy}>
                    Verify MFA
                  </Button>
                </div>
              </form>
            )}
          </div>
        ) : null}

        {aal === "aal2" && !hasSuperAdminRole && !provisioningLocked ? (
          <form onSubmit={completeBootstrap} className="space-y-3 border-t pt-4">
            <label className="text-xs font-medium">
              Admin Bootstrap Secret (required if configured in .env.local)
            </label>
            <Input
              type="password"
              value={bootstrapSecret}
              onChange={(e) => setBootstrapSecret(e.target.value)}
              placeholder="Enter ADMIN_BOOTSTRAP_SECRET if set"
            />
            <Button type="submit" disabled={busy || !emailConfirmed}>
              {busy ? "Provisioning..." : "Complete One-Time Super Admin Setup"}
            </Button>
          </form>
        ) : null}

        {hasSuperAdminRole && aal === "aal2" ? (
          <Link href="/admin">
            <Button variant="primary">Enter Super Admin Dashboard</Button>
          </Link>
        ) : null}
      </CardContent>
    </Card>
  );
}
