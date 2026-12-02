"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DownloadButton({
  orderItemId,
  label = "Download Protected File",
}: {
  orderItemId: string;
  label?: string;
}) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleDownload() {
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/downloads/${encodeURIComponent(orderItemId)}`);
    const json = (await res.json()) as { signedUrl?: string; error?: string };
    setLoading(false);

    if (!res.ok || !json.signedUrl) {
      setError(json.error ?? "Unable to obtain signed download URL.");
      return;
    }

    window.open(json.signedUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-1">
      <Button
        size="sm"
        variant="secondary"
        onClick={handleDownload}
        disabled={loading}
      >
        <Download className="h-3.5 w-3.5" />
        {loading ? "Generating Link..." : label}
      </Button>
      {error ? (
        <p className="text-xs text-[var(--status-danger)]">{error}</p>
      ) : null}
    </div>
  );
}
