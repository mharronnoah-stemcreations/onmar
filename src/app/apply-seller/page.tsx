import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SellerApplyForm } from "@/components/seller/seller-apply-form";

export const dynamic = "force-dynamic";

export default async function ApplySellerPage() {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/login?redirect=/apply-seller");
  }
  if (auth.isSeller) {
    redirect("/seller");
  }

  const supabase = await createSupabaseServerClient();
  let existingApp: {
    id: string;
    intended_store_name: string;
    status: string;
    review_notes: string | null;
  } | null = null;

  if (supabase) {
    const { data } = await supabase
      .from("seller_applications")
      .select("id, intended_store_name, status, review_notes")
      .eq("user_id", auth.userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    existingApp = data;
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <SellerApplyForm existingApplication={existingApp} />
    </div>
  );
}
