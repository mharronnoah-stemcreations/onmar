import { redirect } from "next/navigation";
import { BRAND } from "@/config/brand";
import { getAuthContext } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AdminSetupClient } from "@/components/admin/setup-client";

export const dynamic = "force-dynamic";

export default async function AdminSetupPage() {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/login?redirect=/admin/setup");
  }

  if (auth.email !== BRAND.superAdminEmail.toLowerCase()) {
    redirect("/dashboard");
  }

  if (auth.isSuperAdmin) {
    redirect("/admin");
  }

  const admin = createSupabaseAdminClient();
  let stateLocked = false;
  if (admin) {
    const { data } = await admin
      .from("admin_provisioning_state")
      .select("locked, provisioned_at")
      .eq("singleton", true)
      .maybeSingle();
    stateLocked = Boolean(data?.locked);
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12">
      <AdminSetupClient
        email={auth.email}
        emailConfirmed={auth.emailConfirmed}
        aal={auth.aal}
        hasSuperAdminRole={auth.roles.includes("super_admin")}
        provisioningLocked={stateLocked}
      />
    </div>
  );
}
