import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface DashboardNavItem {
  href: string;
  label: string;
  active?: boolean;
}

export function DashboardShell({
  title,
  subtitle,
  navItems,
  currentPath,
  children,
}: {
  title: string;
  subtitle?: string;
  navItems: DashboardNavItem[];
  currentPath: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 lg:flex-row lg:px-8">
      <aside className="w-full shrink-0 lg:w-64">
        <div className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
          <p className="px-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {title}
          </p>
          <nav className="mt-3 flex flex-row flex-wrap gap-1 lg:flex-col">
            {navItems.map((item) => {
              const isActive =
                currentPath === item.href ||
                (item.href !== "/dashboard" &&
                  item.href !== "/seller" &&
                  item.href !== "/admin" &&
                  currentPath.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-[var(--brand-primary)] text-white"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>

      <main className="min-w-0 flex-1 space-y-6">
        <div className="border-b border-[var(--border-default)] pb-4">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{subtitle}</p>
          ) : null}
        </div>
        {children}
      </main>
    </div>
  );
}
