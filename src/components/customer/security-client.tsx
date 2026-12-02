"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function SecuritySettingsClient({
  currentAal,
  sessions,
}: {
  currentAal: "aal1" | "aal2";
  sessions: Array<{
    id: string;
    session_label: string;
    user_agent: string | null;
    last_seen_at: string;
    revoked_at: string | null;
  }>;
}) {
  const router = useRouter();
  const [qrSvg, setQrSvg] = React.useState<string | null>(null);
  const [factorId, setFactorId] = React.useState<string | null>(null);
  const [totpCode, setTotpCode] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  async function startMfaEnrollment() {
    setErr(null);
    setMsg(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Authenticator App",
      });
      if (error || !data) throw new Error(error?.message ?? "Enrollment failed.");
      setFactorId(data.id);
      setQrSvg(data.totp.qr_code);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "MFA enrollment error.");
    }
  }

  async function verifyMfaEnrollment(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId) return;
    setErr(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: chal, error: cErr } = await supabase.auth.mfa.challenge({
        factorId,
      });
      if (cErr || !chal) throw new Error(cErr?.message ?? "Challenge failed.");

      const { error: vErr } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: chal.id,
        code: totpCode.trim(),
      });
      if (vErr) throw new Error(vErr.message);

      setQrSvg(null);
      setTotpCode("");
      setMsg("TOTP Multi-Factor Authentication enabled and verified (aal2).");
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Verification failed.");
    }
  }

  async function updatePassword(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword("");
      setMsg("Password updated securely.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to update password.");
    }
  }

  async function revokeAllSessions() {
    const res = await fetch("/api/auth/revoke-sessions", { method: "POST" });
    if (res.ok) {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      {err ? (
        <div className="rounded bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger)]">
          {err}
        </div>
      ) : null}
      {msg ? (
        <div className="rounded bg-[var(--status-success-bg)] p-3 text-xs text-[var(--status-success)]">
          {msg}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-[var(--brand-accent)]" />
              Two-Factor Authentication (TOTP MFA)
            </CardTitle>
            <Badge variant={currentAal === "aal2" ? "success" : "warning"}>
              Session Assurance: {currentAal}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {!qrSvg ? (
            <Button variant="outline" onClick={startMfaEnrollment}>
              Enroll Authenticator App (TOTP)
            </Button>
          ) : (
            <form onSubmit={verifyMfaEnrollment} className="space-y-3">
              <p className="text-xs text-[var(--text-secondary)]">
                Scan this QR code in your authenticator app and enter the
                6-digit verification code:
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={
                  qrSvg.startsWith("data:")
                    ? qrSvg
                    : `data:image/svg+xml;utf8,${encodeURIComponent(qrSvg)}`
                }
                alt="TOTP Authenticator QR Code"
                className="h-44 w-44 rounded border bg-white p-2"
              />
              <div className="flex max-w-xs gap-2">
                <Input
                  required
                  maxLength={6}
                  placeholder="6-digit code"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                />
                <Button type="submit">Verify</Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Change Password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={updatePassword} className="flex max-w-md gap-2">
            <Input
              type="password"
              required
              minLength={10}
              placeholder="New strong password (min 10 chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Button type="submit">Update</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Recent Sessions</CardTitle>
            <Button variant="danger" size="sm" onClick={revokeAllSessions}>
              Revoke All Sessions
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {sessions.length > 0 ? (
            sessions.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--border-default)] p-2.5"
              >
                <div>
                  <p className="font-medium">{s.session_label}</p>
                  <p className="text-[var(--text-muted)]">
                    {s.user_agent?.slice(0, 80) || "Web browser"}
                  </p>
                </div>
                <div className="text-right">
                  <Badge variant={s.revoked_at ? "danger" : "success"}>
                    {s.revoked_at ? "Revoked" : "Active"}
                  </Badge>
                  <p className="mt-1 text-[var(--text-muted)]">
                    {formatDate(s.last_seen_at)}
                  </p>
                </div>
              </div>
            ))
          ) : (
            <p className="text-[var(--text-muted)]">No session logs recorded yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
