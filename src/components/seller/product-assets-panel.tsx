"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Eye, FileLock2, Image as ImageIcon, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";

export function SellerProductAssetsPanel({
  productId,
  files,
  previews,
}: {
  productId: string;
  files: Array<{
    id: string;
    file_name: string;
    detected_mime_type: string;
    file_size_bytes: number;
    scan_status: string;
  }>;
  previews: Array<{
    id: string;
    preview_type: string;
    title: string;
    description: string;
    public_url: string | null;
    text_content: string | null;
  }>;
}) {
  const router = useRouter();
  const [uploadMsg, setUploadMsg] = React.useState<string | null>(null);
  const [uploadErr, setUploadErr] = React.useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = React.useState("");
  const [previewType, setPreviewType] = React.useState("text_excerpt");
  const [previewText, setPreviewText] = React.useState("");
  const [previewUrl, setPreviewUrl] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function handleFileUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    purpose: "paid_deliverable" | "product_image",
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setUploadErr(null);
    setUploadMsg(null);

    const fd = new FormData();
    fd.append("file", file);
    fd.append("purpose", purpose);

    const res = await fetch(`/api/seller/products/${productId}/files`, {
      method: "POST",
      body: fd,
    });
    const json = (await res.json()) as { error?: string };
    setBusy(false);

    if (!res.ok) {
      setUploadErr(json.error ?? "Upload rejected.");
      return;
    }

    setUploadMsg(
      purpose === "paid_deliverable"
        ? "Paid deliverable inspected and stored securely in private bucket."
        : "Product cover image uploaded.",
    );
    router.refresh();
  }

  async function handleAddPreview(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setUploadErr(null);
    const res = await fetch(`/api/seller/products/${productId}/previews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        previewType,
        title: previewTitle,
        publicUrl: previewUrl || null,
        textContent: previewText || null,
      }),
    });
    const json = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      setUploadErr(json.error ?? "Unable to add preview.");
      return;
    }
    setPreviewTitle("");
    setPreviewText("");
    setPreviewUrl("");
    router.refresh();
  }

  async function deletePreview(previewId: string) {
    await fetch(
      `/api/seller/products/${productId}/previews?previewId=${encodeURIComponent(previewId)}`,
      { method: "DELETE" },
    );
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileLock2 className="h-4 w-4 text-[var(--brand-accent)]" />
            Protected Digital Files &amp; Cover Image
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {uploadErr ? (
            <p className="rounded bg-[var(--status-danger-bg)] p-2.5 text-xs text-[var(--status-danger)]">
              {uploadErr}
            </p>
          ) : null}
          {uploadMsg ? (
            <p className="rounded bg-[var(--status-success-bg)] p-2.5 text-xs text-[var(--status-success)]">
              {uploadMsg}
            </p>
          ) : null}

          <div className="space-y-2 rounded border border-[var(--border-default)] p-3">
            <label className="flex items-center gap-1.5 text-xs font-medium">
              <ImageIcon className="h-3.5 w-3.5" />
              Upload Public Cover Image (PNG / JPG / WebP, max 5MB)
            </label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy}
              onChange={(e) => handleFileUpload(e, "product_image")}
              className="text-xs"
            />
          </div>

          <div className="space-y-2 rounded border border-[var(--border-default)] p-3">
            <label className="text-xs font-medium">
              Upload Paid Deliverable (PDF, DOCX, PPTX, XLSX, CSV, ZIP, PNG, JPG)
            </label>
            <p className="text-[11px] text-[var(--text-muted)]">
              Magic-byte signatures are verified on the server and stored in
              private storage (never exposed publicly).
            </p>
            <input
              type="file"
              disabled={busy}
              onChange={(e) => handleFileUpload(e, "paid_deliverable")}
              className="text-xs"
            />
          </div>

          <div className="space-y-2">
            {files.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between rounded border border-[var(--border-default)] px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-medium">{f.file_name}</p>
                  <p className="text-[var(--text-muted)]">
                    {f.detected_mime_type} &middot;{" "}
                    {Math.round(f.file_size_bytes / 1024)} KB
                  </p>
                </div>
                <Badge variant={f.scan_status === "clean" ? "success" : "warning"}>
                  {f.scan_status}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Eye className="h-4 w-4 text-[var(--brand-accent)]" />
            Educational Previews (Public Sample Only)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleAddPreview} className="space-y-3">
            <Input
              required
              placeholder="Preview title (e.g., Chapter 1 Sample Pages)"
              value={previewTitle}
              onChange={(e) => setPreviewTitle(e.target.value)}
            />
            <Select
              value={previewType}
              onChange={(e) => setPreviewType(e.target.value)}
            >
              <option value="text_excerpt">Text Excerpt / Sample Lesson</option>
              <option value="pdf_sample">Sample PDF URL</option>
              <option value="slides">Sample Slides URL</option>
              <option value="image">Preview Image URL</option>
              <option value="video">Demo Video URL</option>
              <option value="worksheet_sample">Worksheet Sample</option>
            </Select>
            {previewType === "text_excerpt" ||
            previewType === "worksheet_sample" ? (
              <Textarea
                placeholder="Paste a short safe excerpt (do not paste the full paid resource)..."
                value={previewText}
                onChange={(e) => setPreviewText(e.target.value)}
              />
            ) : (
              <Input
                type="url"
                placeholder="https://... (sample preview link only)"
                value={previewUrl}
                onChange={(e) => setPreviewUrl(e.target.value)}
              />
            )}
            <Button type="submit" size="sm" disabled={busy}>
              Add Preview
            </Button>
          </form>

          <div className="space-y-2">
            {previews.map((prev) => (
              <div
                key={prev.id}
                className="flex items-center justify-between rounded border border-[var(--border-default)] px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-medium">{prev.title}</p>
                  <p className="text-[var(--text-muted)]">{prev.preview_type}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deletePreview(prev.id)}
                  className="text-[var(--status-danger)] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
