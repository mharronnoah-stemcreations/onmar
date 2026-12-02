"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FolderPlus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";

export interface CollectionView {
  id: string;
  title: string;
  description: string;
  visibility: string;
  items: Array<{
    product_id: string;
    note: string;
    product: { id: string; title: string; slug: string };
  }>;
}

export function CollectionsClient({
  collections,
}: {
  collections: CollectionView[];
}) {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [visibility, setVisibility] = React.useState<"private" | "public">("private");
  const [loading, setLoading] = React.useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    await fetch("/api/customer/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_collection",
        title,
        description,
        visibility,
      }),
    });
    setTitle("");
    setDescription("");
    setLoading(false);
    router.refresh();
  }

  async function removeItem(collectionId: string, productId: string) {
    await fetch("/api/customer/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "remove_from_collection",
        collectionId,
        productId,
      }),
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FolderPlus className="h-4 w-4 text-[var(--brand-accent)]" />
            Create New Learning Collection
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
            <Input
              required
              placeholder="e.g., My Examination Review, Learning Python"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <Select
              value={visibility}
              onChange={(e) =>
                setVisibility(e.target.value as "private" | "public")
              }
            >
              <option value="private">Private Collection</option>
              <option value="public">Public Collection</option>
            </Select>
            <Button type="submit" disabled={loading}>
              Create Collection
            </Button>
            <Textarea
              className="sm:col-span-3"
              placeholder="Optional description of what this collection organizes..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {collections.map((col) => (
          <Card key={col.id}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>{col.title}</CardTitle>
                <Badge variant={col.visibility === "public" ? "accent" : "neutral"}>
                  {col.visibility}
                </Badge>
              </div>
              {col.description ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  {col.description}
                </p>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-2">
              {col.items.length > 0 ? (
                col.items.map((item) => (
                  <div
                    key={item.product_id}
                    className="flex items-center justify-between rounded border border-[var(--border-default)] px-3 py-2 text-xs"
                  >
                    <Link
                      href={`/products/${item.product.slug}`}
                      className="font-medium hover:text-[var(--brand-accent)]"
                    >
                      {item.product.title}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeItem(col.id, item.product_id)}
                      className="text-[var(--status-danger)] cursor-pointer"
                      aria-label="Remove from collection"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  No resources saved in this collection yet. Use &quot;Save&quot; on any product page.
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
