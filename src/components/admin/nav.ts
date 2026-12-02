import type { DashboardNavItem } from "@/components/layout/dashboard-shell";

export const ADMIN_NAV_ITEMS: DashboardNavItem[] = [
  { href: "/admin", label: "Admin Overview" },
  { href: "/admin/users", label: "User Management" },
  { href: "/admin/sellers", label: "Sellers & Applications" },
  { href: "/admin/moderation", label: "Moderation & Reports" },
  { href: "/admin/finance", label: "Orders, Finance & Payouts" },
  { href: "/admin/catalog", label: "Categories & Announcements" },
  { href: "/admin/security", label: "Security & Audit Logs" },
];
