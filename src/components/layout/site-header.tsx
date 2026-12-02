import { BRAND } from "@/config/brand";
import { getAuthContext } from "@/lib/auth/session";
import { Navbar, type NavbarUserSummary } from "@/components/layout/navbar";

export async function SiteHeader() {
  const ctx = await getAuthContext();
  const user: NavbarUserSummary | null = ctx
    ? {
        userId: ctx.userId,
        displayName: ctx.profile.display_name || ctx.profile.full_name,
        email: ctx.email,
        isSeller: ctx.isSeller,
        isSuperAdmin: ctx.isSuperAdmin,
        canAccessAdminSetup: ctx.email === BRAND.superAdminEmail.toLowerCase(),
      }
    : null;

  return <Navbar user={user} />;
}
