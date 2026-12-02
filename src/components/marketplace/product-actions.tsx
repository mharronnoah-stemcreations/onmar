"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BookmarkPlus, Flag, Heart, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ProductActions({
  productId,
  isAuthenticated,
  collections,
}: {
  productId: string;
  isAuthenticated: boolean;
  collections: Array<{ id: string; title: string }>;
}) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [selectedCollectionId, setSelectedCollectionId] = React.useState(
    collections[0]?.id ?? "",
  );
  const [showReport, setShowReport] = React.useState(false);
  const [reportReason, setReportReason] = React.useState("misleading_content");
  const [reportDetails, setReportDetails] = React.useState("");

  async function addToCart() {
    if (!isAuthenticated) {
      router.push(`/login?redirect=/explore`);
      return;
    }
    setLoading(true);
    setFeedback(null);
    const res = await fetch("/api/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, quantity: 1 }),
    });
    const json = (await res.json()) as { error?: string };
    setLoading(false);
    if (!res.ok) {
      setFeedback(json.error ?? "Unable to add to cart.");
      return;
    }
    setFeedback("Added to your shopping cart.");
    router.refresh();
  }

  async function toggleWishlist() {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }
    setLoading(true);
    const res = await fetch("/api/customer/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_wishlist", productId }),
    });
    const json = (await res.json()) as { saved?: boolean; error?: string };
    setLoading(false);
    setFeedback(
      json.error
        ? json.error
        : json.saved
          ? "Saved to your Wishlist."
          : "Removed from your Wishlist.",
    );
  }

  async function saveToCollection() {
    if (!selectedCollectionId) return;
    setLoading(true);
    const res = await fetch("/api/customer/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_to_collection",
        collectionId: selectedCollectionId,
        productId,
      }),
    });
    const json = (await res.json()) as { error?: string };
    setLoading(false);
    setFeedback(json.error ?? "Added to Learning Collection.");
  }

  async function submitReport(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/customer/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "submit_report",
        targetType: "product",
        targetId: productId,
        reasonCategory: reportReason,
        details: reportDetails,
      }),
    });
    const json = (await res.json()) as { error?: string };
    setLoading(false);
    if (!res.ok) {
      setFeedback(json.error ?? "Unable to submit report.");
      return;
    }
    setShowReport(false);
    setReportDetails("");
    setFeedback("Report submitted for administrator review.");
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={addToCart}
          disabled={loading}
          size="lg"
          className="flex-1"
        >
          <ShoppingCart className="h-4 w-4" />
          Add to Cart
        </Button>
        <Button
          variant="outline"
          size="lg"
          onClick={toggleWishlist}
          disabled={loading}
          aria-label="Save to wishlist"
        >
          <Heart className="h-4 w-4" />
          Wishlist
        </Button>
      </div>

      {isAuthenticated && collections.length > 0 ? (
        <div className="flex items-center gap-2">
          <select
            value={selectedCollectionId}
            onChange={(e) => setSelectedCollectionId(e.target.value)}
            className="h-9 flex-1 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs"
            aria-label="Select learning collection"
          >
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            size="sm"
            onClick={saveToCollection}
            disabled={loading}
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            Save
          </Button>
        </div>
      ) : null}

      {isAuthenticated ? (
        <div>
          <button
            type="button"
            onClick={() => setShowReport((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--status-danger)] cursor-pointer"
          >
            <Flag className="h-3 w-3" /> Report inappropriate resource
          </button>

          {showReport ? (
            <form
              onSubmit={submitReport}
              className="mt-2 space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3"
            >
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs"
              >
                <option value="copyright_infringement">Copyright / IP Violation</option>
                <option value="misleading_content">Misleading Description</option>
                <option value="prohibited_material">Prohibited Content</option>
                <option value="quality_or_safety">Safety / Broken File</option>
              </select>
              <textarea
                required
                minLength={15}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Describe the issue clearly for moderation review..."
                className="min-h-20 w-full rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2 text-xs"
              />
              <Button type="submit" variant="danger" size="sm" disabled={loading}>
                Submit Report
              </Button>
            </form>
          ) : null}
        </div>
      ) : null}

      {feedback ? (
        <p className="rounded-[var(--radius-sm)] bg-[var(--bg-surface-muted)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]">
          {feedback}
        </p>
      ) : null}
    </div>
  );
}
