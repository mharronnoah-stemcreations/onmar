"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function AdminActionButton({
  label,
  payload,
  variant = "outline",
  confirmText,
}: {
  label: string;
  payload: Record<string, unknown>;
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  confirmText?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  async function trigger() {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    const res = await fetch("/api/admin/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setBusy(false);
    if (!res.ok) {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      window.alert(j.error ?? "Admin operation failed.");
      return;
    }
    router.refresh();
  }

  return (
    <Button size="sm" variant={variant} onClick={trigger} disabled={busy}>
      {busy ? "..." : label}
    </Button>
  );
}
