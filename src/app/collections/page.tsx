import { requireAuth } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV_ITEMS } from "@/components/customer/nav";
import {
  CollectionsClient,
  type CollectionView,
} from "@/components/customer/collections-client";

export const dynamic = "force-dynamic";

export default async function CollectionsPage() {
  const auth = await requireAuth("/login?redirect=/collections");
  const supabase = await createSupabaseServerClient();

  let collections: CollectionView[] = [];
  if (supabase) {
    const { data } = await supabase
      .from("learning_collections")
      .select(
        `
        id, title, description, visibility,
        items:collection_items(
          product_id, note,
          product:products!inner(id, title, slug)
        )
        `,
      )
      .eq("user_id", auth.userId)
      .order("created_at", { ascending: false });

    collections = (data ?? []).map((col) => ({
      id: col.id as string,
      title: col.title as string,
      description: col.description as string,
      visibility: col.visibility as string,
      items: ((col.items ?? []) as Array<Record<string, unknown>>).map((it) => ({
        product_id: it.product_id as string,
        note: String(it.note ?? ""),
        product: (Array.isArray(it.product) ? it.product[0] : it.product) as {
          id: string;
          title: string;
          slug: string;
        },
      })),
    }));
  }

  return (
    <DashboardShell
      title="Learning Collections"
      subtitle="Organize resources into themed private or shareable study folders."
      navItems={CUSTOMER_NAV_ITEMS}
      currentPath="/collections"
    >
      <CollectionsClient collections={collections} />
    </DashboardShell>
  );
}
