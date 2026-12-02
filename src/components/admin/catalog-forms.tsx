"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import type { Category } from "@/types/database";

export function AdminCatalogForms({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const [catName, setCatName] = React.useState("");
  const [catDesc, setCatDesc] = React.useState("");
  const [subjName, setSubjName] = React.useState("");
  const [subjCatId, setSubjCatId] = React.useState(categories[0]?.id ?? "");
  const [annTitle, setAnnTitle] = React.useState("");
  const [annBody, setAnnBody] = React.useState("");
  const [msg, setMsg] = React.useState<string | null>(null);

  async function postAction(payload: Record<string, unknown>) {
    const res = await fetch("/api/admin/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as { error?: string };
    setMsg(res.ok ? "Saved successfully." : (json.error ?? "Action failed."));
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add Category</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postAction({
                action: "create_category",
                name: catName,
                description: catDesc,
              });
              setCatName("");
              setCatDesc("");
            }}
            className="space-y-3"
          >
            <Input
              required
              placeholder="Category name"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
            />
            <Textarea
              placeholder="Description"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
            />
            <Button type="submit" size="sm">
              Create Category
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add Academic Subject</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postAction({
                action: "create_subject",
                name: subjName,
                categoryId: subjCatId || null,
              });
              setSubjName("");
            }}
            className="space-y-3"
          >
            <Input
              required
              placeholder="Subject name"
              value={subjName}
              onChange={(e) => setSubjName(e.target.value)}
            />
            <Select
              value={subjCatId}
              onChange={(e) => setSubjCatId(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Button type="submit" size="sm">
              Create Subject
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Publish Platform Announcement</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postAction({
                action: "create_announcement",
                title: annTitle,
                body: annBody,
              });
              setAnnTitle("");
              setAnnBody("");
            }}
            className="space-y-3"
          >
            <Input
              required
              placeholder="Announcement title"
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
            />
            <Textarea
              required
              placeholder="Announcement message..."
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
            />
            <Button type="submit" size="sm">
              Publish Banner
            </Button>
          </form>
        </CardContent>
      </Card>

      {msg ? (
        <p className="lg:col-span-3 rounded bg-[var(--bg-surface-muted)] p-3 text-xs font-medium">
          {msg}
        </p>
      ) : null}
    </div>
  );
}
