"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";

export function SellerPayoutsClient({
  availableBalanceCentavos,
  minPayoutCentavos,
  payoutAccount,
  payoutHistory,
}: {
  availableBalanceCentavos: number;
  minPayoutCentavos: number;
  payoutAccount: {
    payout_method: string;
    account_holder_name: string;
    institution_name: string;
    masked_account_number: string;
  } | null;
  payoutHistory: Array<{
    id: string;
    amount_centavos: number;
    payout_method: string;
    status: string;
    requested_at: string;
    reference_note: string | null;
  }>;
}) {
  const router = useRouter();
  const [payoutMethod, setPayoutMethod] = React.useState(
    payoutAccount?.payout_method ?? "bank_transfer",
  );
  const [accountHolderName, setAccountHolderName] = React.useState(
    payoutAccount?.account_holder_name ?? "",
  );
  const [institutionName, setInstitutionName] = React.useState(
    payoutAccount?.institution_name ?? "",
  );
  const [maskedAccountNumber, setMaskedAccountNumber] = React.useState(
    payoutAccount?.masked_account_number ?? "",
  );
  const [amountPesos, setAmountPesos] = React.useState("");
  const [referenceNote, setReferenceNote] = React.useState("");
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function saveAccount(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/seller/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_payout_account",
        payoutMethod,
        accountHolderName,
        institutionName,
        maskedAccountNumber,
      }),
    });
    const json = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      setErr(json.error ?? "Unable to save payout account.");
      return;
    }
    setMsg("Payout destination saved.");
    router.refresh();
  }

  async function requestPayout(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/seller/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amountPesos: Number(amountPesos),
        referenceNote,
      }),
    });
    const json = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      setErr(json.error ?? "Payout request rejected.");
      return;
    }
    setAmountPesos("");
    setReferenceNote("");
    setMsg("Payout request submitted for administrator approval.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payout Destination Account</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveAccount} className="space-y-3">
              <Select
                value={payoutMethod}
                onChange={(e) => setPayoutMethod(e.target.value)}
              >
                <option value="bank_transfer">Philippine Bank Transfer</option>
                <option value="gcash">GCash</option>
                <option value="maya">Maya</option>
                <option value="xendit_subaccount">Xendit Sub-account</option>
              </Select>
              <Input
                required
                placeholder="Account Holder Name"
                value={accountHolderName}
                onChange={(e) => setAccountHolderName(e.target.value)}
              />
              <Input
                required
                placeholder="Bank / E-Wallet Institution (e.g., BPI, UnionBank, GCash)"
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
              />
              <Input
                required
                placeholder="Masked Account / Mobile Suffix (e.g., ****-1234)"
                value={maskedAccountNumber}
                onChange={(e) => setMaskedAccountNumber(e.target.value)}
              />
              <Button type="submit" variant="outline" disabled={busy}>
                Save Payout Account
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Request Withdrawal</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-[var(--text-secondary)]">
              Available Cleared Balance:{" "}
              <strong>{formatCurrency(availableBalanceCentavos)}</strong>{" "}
              (Min payout: {formatCurrency(minPayoutCentavos)})
            </p>
            <form onSubmit={requestPayout} className="space-y-3">
              <Input
                type="number"
                required
                min={minPayoutCentavos / 100}
                step="0.01"
                placeholder="Amount in PHP"
                value={amountPesos}
                onChange={(e) => setAmountPesos(e.target.value)}
              />
              <Input
                placeholder="Optional note"
                value={referenceNote}
                onChange={(e) => setReferenceNote(e.target.value)}
              />
              <Button
                type="submit"
                disabled={busy || availableBalanceCentavos < minPayoutCentavos}
              >
                Submit Payout Request
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Payout History</CardTitle>
        </CardHeader>
        <CardContent>
          {payoutHistory.length > 0 ? (
            <div className="space-y-2 text-xs">
              {payoutHistory.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded border border-[var(--border-default)] p-3"
                >
                  <div>
                    <p className="font-semibold">
                      {formatCurrency(p.amount_centavos)} &middot; {p.payout_method}
                    </p>
                    <p className="text-[var(--text-muted)]">
                      Requested {formatDate(p.requested_at)}{" "}
                      {p.reference_note ? `— ${p.reference_note}` : ""}
                    </p>
                  </div>
                  <Badge variant={p.status === "completed" ? "success" : "warning"}>
                    {p.status}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              No payout requests submitted yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
