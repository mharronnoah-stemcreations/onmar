"use client";

import * as React from "react";
import { Eye, FileText, Image as ImageIcon, PlayCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ProductPreview } from "@/types/database";

export function PreviewViewer({ previews }: { previews: ProductPreview[] }) {
  const [activeId, setActiveId] = React.useState(previews[0]?.id ?? "");
  const active = previews.find((p) => p.id === activeId) ?? previews[0];

  if (previews.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Eye className="h-4 w-4 text-[var(--text-muted)]" />
            Resource Previews
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-[var(--text-secondary)]">
            No sample preview files have been attached to this listing yet.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Eye className="h-4 w-4 text-[var(--brand-accent)]" />
            Educational Preview
          </CardTitle>
          <Badge variant="accent">Sample Only — Paid Content Protected</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {previews.map((preview) => (
            <button
              key={preview.id}
              type="button"
              onClick={() => setActiveId(preview.id)}
              className={`inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                preview.id === active?.id
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
              }`}
            >
              {preview.preview_type === "image" ? (
                <ImageIcon className="h-3.5 w-3.5" />
              ) : preview.preview_type === "video" ? (
                <PlayCircle className="h-3.5 w-3.5" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
              {preview.title}
            </button>
          ))}
        </div>

        {active ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-medium text-sm text-[var(--text-primary)]">
                {active.title}
              </h4>
              <Badge variant="neutral">{active.preview_type.replace("_", " ")}</Badge>
            </div>
            {active.description ? (
              <p className="text-sm text-[var(--text-secondary)]">
                {active.description}
              </p>
            ) : null}

            {active.text_content ? (
              <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 font-sans text-sm text-[var(--text-primary)]">
                {active.text_content}
              </pre>
            ) : null}

            {active.public_url && active.preview_type === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={active.public_url}
                alt={active.title}
                className="max-h-96 rounded-[var(--radius-sm)] border border-[var(--border-default)] object-contain"
              />
            ) : null}

            {active.public_url && active.preview_type !== "image" ? (
              <a
                href={active.public_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-medium text-[var(--brand-accent)] hover:underline"
              >
                Open Sample Preview Resource &rarr;
              </a>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
