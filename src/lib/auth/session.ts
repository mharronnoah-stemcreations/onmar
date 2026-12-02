import { redirect } from "next/navigation";
import { BRAND } from "@/config/brand";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AuthContext, Profile, SellerProfile, UserRole } from "@/types/database";

function decodeJwtAal(accessToken: string | undefined): "aal1" | "aal2" {
  if (!accessToken) return "aal1";
  try {
    const segments = accessToken.split(".");
    if (segments.length < 2) return "aal1";
    const payload = JSON.parse(
      Buffer.from(segments[1], "base64url").toString("utf8"),
    ) as { aal?: string };
    return payload.aal === "aal2" ? "aal2" : "aal1";
  } catch {
    return "aal1";
  }
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) return null;

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const aal = decodeJwtAal(session?.access_token);

  const [{ data: profile }, { data: roleRows }, { data: sellerProfile }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase
        .from("user_roles")
        .select("role, is_active")
        .eq("user_id", user.id)
        .eq("is_active", true),
      supabase
        .from("seller_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

  if (!profile) return null;

  const typedProfile = profile as Profile;
  const roles = ((roleRows ?? []) as Array<{ role: UserRole }>).map(
    (r) => r.role,
  );
  const email = (user.email ?? typedProfile.email ?? "").toLowerCase();
  const emailConfirmed = Boolean(user.email_confirmed_at);

  const isSuperAdmin =
    typedProfile.account_status === "active" &&
    roles.includes("super_admin") &&
    email === BRAND.superAdminEmail.toLowerCase() &&
    aal === "aal2";

  const typedSeller = (sellerProfile as SellerProfile | null) ?? null;

  return {
    userId: user.id,
    email,
    emailConfirmed,
    aal,
    profile: typedProfile,
    roles,
    sellerProfile: typedSeller,
    isCustomer:
      typedProfile.account_status === "active" && roles.includes("customer"),
    isSeller:
      typedProfile.account_status === "active" &&
      roles.includes("seller") &&
      typedSeller !== null &&
      typedSeller.status === "active",
    isSuperAdmin,
  };
}

export async function requireAuth(redirectTo: string = "/login"): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect(redirectTo);
  }
  if (ctx.profile.account_status === "suspended") {
    redirect("/account-suspended");
  }
  if (ctx.profile.account_status !== "active") {
    redirect("/login");
  }
  return ctx;
}

export async function requireSeller(): Promise<
  AuthContext & { sellerProfile: SellerProfile }
> {
  const ctx = await requireAuth("/login?redirect=/seller");
  if (!ctx.isSeller || !ctx.sellerProfile) {
    redirect("/apply-seller");
  }
  return ctx as AuthContext & { sellerProfile: SellerProfile };
}

export async function requireSuperAdmin(): Promise<AuthContext> {
  const ctx = await requireAuth("/login?redirect=/admin");
  if (ctx.email !== BRAND.superAdminEmail.toLowerCase()) {
    redirect("/dashboard");
  }
  if (!ctx.roles.includes("super_admin") || ctx.aal !== "aal2") {
    redirect("/admin/setup");
  }
  return ctx;
}

export async function requireApiAuth(): Promise<
  { ok: true; ctx: AuthContext } | { ok: false; status: number; error: string }
> {
  const ctx = await getAuthContext();
  if (!ctx) {
    return { ok: false, status: 401, error: "Authentication required." };
  }
  if (ctx.profile.account_status !== "active") {
    return { ok: false, status: 403, error: "Account is not active." };
  }
  return { ok: true, ctx };
}

export async function requireApiSuperAdmin(): Promise<
  { ok: true; ctx: AuthContext } | { ok: false; status: number; error: string }
> {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth;

  if (
    auth.ctx.email !== BRAND.superAdminEmail.toLowerCase() ||
    !auth.ctx.roles.includes("super_admin")
  ) {
    return { ok: false, status: 403, error: "Super administrator role required." };
  }

  if (auth.ctx.aal !== "aal2") {
    return {
      ok: false,
      status: 403,
      error: "Administrator MFA (aal2) verification required.",
    };
  }

  return auth;
}
