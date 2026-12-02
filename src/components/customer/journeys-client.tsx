"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Compass } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";

export interface JourneyView {
  id: string;
  title: string;
  goal_description: string;
  target_level: string;
  items: Array<{
    id: string;
    step_order: number;
    step_note: string;
    status: "planned" | "in_progress" | "completed";
    product: { id: string; title: string; slug: string };
  }>;
}

export function JourneysClient({
  journeys,
  availableProducts,
}: {
  journeys: JourneyView[];
  availableProducts: Array<{ id: string; title: string }>;
}) {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [goalDescription, setGoalDescription] = React.useState("");
  const [targetLevel, setTargetLevel] = React.useState("");
  const [selectedProductMap, setSelectedProductMap] = React.useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = React.useState(false);

  async function createJourney(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    await fetch("/api/customer/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_journey",
        title,
        goalDescription,
        targetLevel,
      }),
    });
    setTitle("");
    setGoalDescription("");
    setTargetLevel("");
    setLoading(false);
    router.refresh();
  }

  async function addStep(journeyId: string, currentCount: number) {
    const productId =
      selectedProductMap[journeyId] || availableProducts[0]?.id;
    if (!productId) return;
    await fetch("/api/customer/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_to_journey",
        journeyId,
        productId,
        stepOrder: currentCount + 1,
      }),
    });
    router.refresh();
  }

  async function changeStepStatus(journeyItemId: string, status: string) {
    await fetch("/api/customer/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_journey_item_status",
        journeyItemId,
        status,
      }),
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Compass className="h-4 w-4 text-[var(--brand-accent)]" />
            Create Learning Journey Roadmap
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={createJourney} className="grid gap-3 sm:grid-cols-3">
            <Input
              required
              placeholder="e.g., Learning Python, Civil Service Prep"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <Input
              placeholder="Target level (e.g., Beginner to Applied)"
              value={targetLevel}
              onChange={(e) => setTargetLevel(e.target.value)}
            />
            <Button type="submit" disabled={loading}>
              Create Journey
            </Button>
            <Textarea
              className="sm:col-span-3"
              placeholder="Outline your learning objective..."
              value={goalDescription}
              onChange={(e) => setGoalDescription(e.target.value)}
            />
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {journeys.map((journey) => (
          <Card key={journey.id}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>{journey.title}</CardTitle>
                  {journey.goal_description ? (
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {journey.goal_description}
                    </p>
                  ) : null}
                </div>
                {journey.target_level ? (
                  <Badge variant="accent">{journey.target_level}</Badge>
                ) : null}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {journey.items.length > 0 ? (
                <div className="space-y-2">
                  {journey.items
                    .slice()
                    .sort((a, b) => a.step_order - b.step_order)
                    .map((step, idx) => (
                      <div
                        key={step.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3 text-sm"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bg-surface-muted)] text-xs font-semibold">
                            {idx + 1}
                          </span>
                          <Link
                            href={`/products/${step.product.slug}`}
                            className="font-medium hover:text-[var(--brand-accent)]"
                          >
                            {step.product.title}
                          </Link>
                        </div>

                        <Select
                          value={step.status}
                          onChange={(e) =>
                            changeStepStatus(step.id, e.target.value)
                          }
                          className="h-8 w-36 text-xs"
                        >
                          <option value="planned">Planned</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                        </Select>
                      </div>
                    ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  No steps added to this learning journey yet.
                </p>
              )}

              {availableProducts.length > 0 ? (
                <div className="flex flex-wrap gap-2 border-t border-[var(--border-default)] pt-3">
                  <Select
                    value={
                      selectedProductMap[journey.id] || availableProducts[0]?.id
                    }
                    onChange={(e) =>
                      setSelectedProductMap((prev) => ({
                        ...prev,
                        [journey.id]: e.target.value,
                      }))
                    }
                    className="h-9 max-w-sm text-xs"
                  >
                    {availableProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </Select>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => addStep(journey.id, journey.items.length)}
                  >
                    + Add Resource Step
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
