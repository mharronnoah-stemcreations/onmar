"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { slugify } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import type { AcademicLevel, Category, ProductType, Subject } from "@/types/database";

export function SellerProductForm({
  categories,
  subjects,
  academicLevels,
  canDirectPublish,
  initialProduct,
}: {
  categories: Category[];
  subjects: Subject[];
  academicLevels: AcademicLevel[];
  canDirectPublish: boolean;
  initialProduct?: {
    id: string;
    title: string;
    slug: string;
    shortSummary: string;
    description: string;
    categoryId: string | null;
    subjectId: string | null;
    academicLevelId: string | null;
    productType: ProductType;
    pricePesos: number;
    compareAtPesos: number | null;
    learningObjectives: string[];
    tags: string[];
    stockQuantity: number;
    shippingFeePesos: number;
    requiresShipping: boolean;
    status: string;
  };
}) {
  const router = useRouter();
  const isEditing = Boolean(initialProduct);

  const [title, setTitle] = React.useState(initialProduct?.title ?? "");
  const [slug, setSlug] = React.useState(initialProduct?.slug ?? "");
  const [shortSummary, setShortSummary] = React.useState(
    initialProduct?.shortSummary ?? "",
  );
  const [description, setDescription] = React.useState(
    initialProduct?.description ?? "",
  );
  const [categoryId, setCategoryId] = React.useState(
    initialProduct?.categoryId ?? categories[0]?.id ?? "",
  );
  const [subjectId, setSubjectId] = React.useState(
    initialProduct?.subjectId ?? subjects[0]?.id ?? "",
  );
  const [academicLevelId, setAcademicLevelId] = React.useState(
    initialProduct?.academicLevelId ?? academicLevels[0]?.id ?? "",
  );
  const [productType, setProductType] = React.useState<ProductType>(
    initialProduct?.productType ?? "digital",
  );
  const [pricePesos, setPricePesos] = React.useState(
    String(initialProduct?.pricePesos ?? 199),
  );
  const [objectivesText, setObjectivesText] = React.useState(
    initialProduct?.learningObjectives.join("\n") ?? "",
  );
  const [tagsText, setTagsText] = React.useState(
    initialProduct?.tags.join(", ") ?? "",
  );
  const [stockQuantity, setStockQuantity] = React.useState(
    String(initialProduct?.stockQuantity ?? 0),
  );
  const [shippingFeePesos, setShippingFeePesos] = React.useState(
    String(initialProduct?.shippingFeePesos ?? 0),
  );
  const [error, setError] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function submitAction(
    action: "save_draft" | "submit_review" | "publish_direct",
  ) {
    setBusy(true);
    setError(null);
    setMsg(null);

    const payload = {
      title,
      slug: slug || slugify(title),
      shortSummary,
      description,
      categoryId: categoryId || null,
      subjectId: subjectId || null,
      academicLevelId: academicLevelId || null,
      productType,
      pricePesos: Number(pricePesos) || 0,
      learningObjectives: objectivesText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      tags: tagsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      stockQuantity: Number(stockQuantity) || 0,
      shippingFeePesos: Number(shippingFeePesos) || 0,
      requiresShipping: productType !== "digital",
      action,
    };

    const url = isEditing
      ? `/api/seller/products/${initialProduct!.id}`
      : "/api/seller/products";
    const res = await fetch(url, {
      method: isEditing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const json = (await res.json()) as {
      error?: string;
      product?: { id: string };
    };
    setBusy(false);

    if (!res.ok) {
      setError(json.error ?? "Failed to save product.");
      return;
    }

    if (!isEditing && json.product?.id) {
      router.push(`/seller/products/${json.product.id}`);
      router.refresh();
      return;
    }

    setMsg("Product saved.");
    router.refresh();
  }

  async function archiveProduct() {
    if (!initialProduct) return;
    setBusy(true);
    await fetch(`/api/seller/products/${initialProduct.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ archiveOnly: true }),
    });
    setBusy(false);
    router.push("/seller/products");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {isEditing
            ? `Listing Details (Current status: ${initialProduct?.status})`
            : "New Educational Resource"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <p className="rounded bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger)]">
            {error}
          </p>
        ) : null}
        {msg ? (
          <p className="rounded bg-[var(--status-success-bg)] p-3 text-xs text-[var(--status-success)]">
            {msg}
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Resource Title</label>
            <Input
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!isEditing) setSlug(slugify(e.target.value));
              }}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">URL Slug</label>
            <Input
              required
              value={slug}
              onChange={(e) => setSlug(slugify(e.target.value))}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium">Short Summary</label>
          <Input
            required
            value={shortSummary}
            onChange={(e) => setShortSummary(e.target.value)}
            placeholder="Concise summary of who this resource helps and what it includes"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium">Full Educational Description</label>
          <Textarea
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Category</label>
            <Select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Subject</label>
            <Select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Academic Level</label>
            <Select
              value={academicLevelId}
              onChange={(e) => setAcademicLevelId(e.target.value)}
            >
              {academicLevels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Format</label>
            <Select
              value={productType}
              onChange={(e) => setProductType(e.target.value as ProductType)}
            >
              <option value="digital">Digital Download</option>
              <option value="physical">Physical Product</option>
              <option value="hybrid">Hybrid Kit</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Price (PHP)</label>
            <Input
              type="number"
              min={0}
              step="0.01"
              value={pricePesos}
              onChange={(e) => setPricePesos(e.target.value)}
            />
          </div>
          {productType !== "digital" ? (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Stock Quantity</label>
                <Input
                  type="number"
                  min={0}
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Shipping Fee (PHP)</label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={shippingFeePesos}
                  onChange={(e) => setShippingFeePesos(e.target.value)}
                />
              </div>
            </>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium">
            Learning Objectives (one per line)
          </label>
          <Textarea
            value={objectivesText}
            onChange={(e) => setObjectivesText(e.target.value)}
            placeholder="Solve quadratic equations independently&#10;Apply derivatives to optimization problems"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium">Tags (comma-separated)</label>
          <Input
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="stem, reviewer, workbook"
          />
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => submitAction("save_draft")}
          >
            Save as Draft
          </Button>
          <Button
            variant="primary"
            disabled={busy}
            onClick={() => submitAction("submit_review")}
          >
            Submit for Admin Approval
          </Button>
          {canDirectPublish ? (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => submitAction("publish_direct")}
            >
              Publish Directly (Trusted Seller)
            </Button>
          ) : null}
          {isEditing ? (
            <Button variant="danger" disabled={busy} onClick={archiveProduct}>
              Archive
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
