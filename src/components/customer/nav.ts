import type { DashboardNavItem } from "@/components/layout/dashboard-shell";

export const CUSTOMER_NAV_ITEMS: DashboardNavItem[] = [
  { href: "/dashboard", label: "Overview" },
  { href: "/orders", label: "My Orders & Purchases" },
  { href: "/downloads", label: "My Downloads" },
  { href: "/wishlist", label: "Wishlist" },
  { href: "/collections", label: "Learning Collections" },
  { href: "/journeys", label: "Learning Journeys" },
  { href: "/reviews", label: "My Reviews" },
  { href: "/notifications", label: "Notifications" },
  { href: "/settings", label: "Account Settings" },
  { href: "/settings/security", label: "Security & MFA" },
];
