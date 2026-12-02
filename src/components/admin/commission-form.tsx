"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function CommissionSettingsForm({
  currentBps,
  currentMinPayoutPesos,
}: {
  currentBps: number;
  currentMinPayoutPesos: number;
}) {
  const router = useRouter();
  const [bps, setBps] = React.useState(String(currentBps));
  const [minPayout, setMinPayout] = React.useState(
    String(currentMinPayoutPesos),
  );
  const [notes, setNotes] = React.useState("");
  const [msg, setMsg] = React.useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_commission",
        defaultCommissionBps: Number(bps),
        minPayoutPesos: Number(minPayout),
        notes: notes || "Updated via super admin console",
      }),
    });
    const json = (await res.json()) as { error?: string };
    setMsg(res.ok ? "Commission rate updated." : (json.error ?? "Update failed."));
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Platform Commission &amp; Payout Threshold
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-4">
          <div className="space-y-1">
            <label className="text-xs font-medium">
              Commission (bps, 1000 = 10%)
            </label>
            <Input
              type="number"
              min={0}
              max={5000}
              required
              value={bps}
              onChange={(e) => setBps(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Min Payout (PHP)</label>
            <Input
              type="number"
              min={0}
              required
              value={minPayout}
              onChange={(e) => setMinPayout(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Audit Note</label>
            <Input
              required
              placeholder="Reason for rate change"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" className="w-full">
              Save Rate
            </Button>
          </div>
        </form>
        {msg ? <p className="mt-2 text-xs font-medium">{msg}</p> : null}
      </CardContent>
    </Card>
  );
}
