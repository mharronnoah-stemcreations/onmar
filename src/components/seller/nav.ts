import type { DashboardNavItem } from "@/components/layout/dashboard-shell";

export const SELLER_NAV_ITEMS: DashboardNavItem[] = [
  { href: "/seller", label: "Studio Overview" },
  { href: "/seller/studio", label: "Learning Studio" },
  { href: "/seller/products", label: "My Products" },
  { href: "/seller/products/new", label: "Add Product" },
  { href: "/seller/orders", label: "Manage Orders" },
  { href: "/seller/inventory", label: "Inventory" },
  { href: "/seller/analytics", label: "Analytics & Reviews" },
  { href: "/seller/payouts", label: "Earnings & Payouts" },
  { href: "/seller/settings", label: "Seller Settings" },
];
