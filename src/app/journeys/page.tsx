import { requireAuth } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV_ITEMS } from "@/components/customer/nav";
import {
  JourneysClient,
  type JourneyView,
} from "@/components/customer/journeys-client";

export const dynamic = "force-dynamic";

export default async function JourneysPage() {
  const auth = await requireAuth("/login?redirect=/journeys");
  const supabase = await createSupabaseServerClient();

  let journeys: JourneyView[] = [];
  let availableProducts: Array<{ id: string; title: string }> = [];

  if (supabase) {
    const [{ data: jData }, { data: prodData }] = await Promise.all([
      supabase
        .from("learning_journeys")
        .select(
          `
          id, title, goal_description, target_level,
          items:journey_items(
            id, step_order, step_note, status,
            product:products!inner(id, title, slug)
          )
          `,
        )
        .eq("user_id", auth.userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("products")
        .select("id, title")
        .eq("status", "published")
        .order("published_at", { ascending: false })
        .limit(40),
    ]);

    journeys = (jData ?? []).map((j) => ({
      id: j.id as string,
      title: j.title as string,
      goal_description: j.goal_description as string,
      target_level: j.target_level as string,
      items: ((j.items ?? []) as Array<Record<string, unknown>>).map((it) => ({
        id: it.id as string,
        step_order: Number(it.step_order),
        step_note: String(it.step_note ?? ""),
        status: it.status as "planned" | "in_progress" | "completed",
        product: (Array.isArray(it.product) ? it.product[0] : it.product) as {
          id: string;
          title: string;
          slug: string;
        },
      })),
    }));

    availableProducts = (prodData ?? []) as Array<{ id: string; title: string }>;
  }

  return (
    <DashboardShell
      title="Learning Journeys"
      subtitle="Sequence educational guides, exercises, and workbooks into clear learning pathways."
      navItems={CUSTOMER_NAV_ITEMS}
      currentPath="/journeys"
    >
      <JourneysClient
        journeys={journeys}
        availableProducts={availableProducts}
      />
    </DashboardShell>
  );
}
