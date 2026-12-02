"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function MarkNotificationsReadButton() {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  async function markAll() {
    setBusy(true);
    await fetch("/api/customer/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_notifications_read" }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <Button variant="outline" size="sm" onClick={markAll} disabled={busy}>
      Mark All Read
    </Button>
  );
}
