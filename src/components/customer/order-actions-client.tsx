"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";

export function OrderActionsClient({
  orderId,
  isPaid,
  items,
}: {
  orderId: string;
  isPaid: boolean;
  items: Array<{ id: string; productId: string; title: string }>;
}) {
  const [selectedItemId, setSelectedItemId] = React.useState(items[0]?.id ?? "");
  const [rating, setRating] = React.useState(5);
  const [reviewTitle, setReviewTitle] = React.useState("");
  const [reviewBody, setReviewBody] = React.useState("");
  const [refundReason, setRefundReason] = React.useState("");
  const [message, setMessage] = React.useState<string | null>(null);

  if (!isPaid) return null;

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    const target = items.find((i) => i.id === selectedItemId);
    if (!target) return;
    const res = await fetch("/api/customer/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "submit_review",
        productId: target.productId,
        orderItemId: target.id,
        rating,
        title: reviewTitle,
        body: reviewBody,
      }),
    });
    const json = (await res.json()) as { error?: string };
    setMessage(res.ok ? "Verified review published!" : (json.error ?? "Review failed."));
  }

  async function submitRefund(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/customer/refund", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, reason: refundReason }),
    });
    const json = (await res.json()) as { error?: string };
    setMessage(
      res.ok
        ? "Refund request submitted for administrator review."
        : (json.error ?? "Refund request failed."),
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Write a Verified Purchase Review</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submitReview} className="space-y-3">
            <select
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs"
            >
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
            <select
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs"
            >
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={r}>
                  {r} / 5 Stars
                </option>
              ))}
            </select>
            <Input
              required
              placeholder="Review headline"
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
            />
            <Textarea
              required
              minLength={10}
              placeholder="Share how this educational resource helped your learning or teaching..."
              value={reviewBody}
              onChange={(e) => setReviewBody(e.target.value)}
            />
            <Button type="submit" size="sm">
              Publish Verified Review
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Request a Refund</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submitRefund} className="space-y-3">
            <Textarea
              required
              minLength={10}
              placeholder="Explain the issue (e.g., damaged delivery, missing file, inaccurate description)..."
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
            />
            <Button type="submit" variant="outline" size="sm">
              Submit Refund Request
            </Button>
          </form>
        </CardContent>
      </Card>

      {message ? (
        <p className="md:col-span-2 rounded bg-[var(--bg-surface-muted)] p-3 text-xs font-medium">
          {message}
        </p>
      ) : null}
    </div>
  );
}
