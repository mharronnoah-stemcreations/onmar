"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  ShoppingCart,
  Store,
  X,
} from "lucide-react";
import { BRAND } from "@/config/brand";
import { Button } from "@/components/ui/button";

export interface NavbarUserSummary {
  userId: string;
  displayName: string;
  email: string;
  isSeller: boolean;
  isSuperAdmin: boolean;
  canAccessAdminSetup: boolean;
}

export function Navbar({ user }: { user: NavbarUserSummary | null }) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/explore");
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-semibold tracking-tight text-[var(--text-primary)]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] bg-[var(--brand-primary)] text-xs font-bold text-white">
              {BRAND.logoTextMark}
            </span>
            <span>{BRAND.name}</span>
          </Link>

          <nav className="hidden items-center gap-5 text-sm font-medium text-[var(--text-secondary)] md:flex">
            <Link href="/explore" className="hover:text-[var(--text-primary)]">
              Explore
            </Link>
            <Link href="/categories" className="hover:text-[var(--text-primary)]">
              Subjects
            </Link>
            <Link href="/studios" className="hover:text-[var(--text-primary)]">
              Learning Studios
            </Link>
            <Link href="/featured" className="hover:text-[var(--text-primary)]">
              Spotlight
            </Link>
          </nav>
        </div>

        <form
          onSubmit={handleSearch}
          className="hidden flex-1 max-w-md items-center md:flex"
        >
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search study guides, lesson kits, STEM tools..."
              aria-label="Search educational resources"
              className="h-9 w-full rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-9 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>
        </form>

        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <Link href="/cart">
                <Button variant="ghost" size="sm" aria-label="Shopping Cart">
                  <ShoppingCart className="h-4 w-4" />
                  <span>Cart</span>
                </Button>
              </Link>
              <Link href="/dashboard">
                <Button variant="outline" size="sm">
                  <LayoutDashboard className="h-4 w-4" />
                  <span>Dashboard</span>
                </Button>
              </Link>
              {user.isSeller ? (
                <Link href="/seller">
                  <Button variant="outline" size="sm">
                    <Store className="h-4 w-4" />
                    <span>Studio</span>
                  </Button>
                </Link>
              ) : (
                <Link href="/apply-seller">
                  <Button variant="ghost" size="sm">
                    <Compass className="h-4 w-4" />
                    <span>Teach &amp; Sell</span>
                  </Button>
                </Link>
              )}
              {(user.isSuperAdmin || user.canAccessAdminSetup) && (
                <Link href={user.isSuperAdmin ? "/admin" : "/admin/setup"}>
                  <Button variant="secondary" size="sm">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Admin</span>
                  </Button>
                </Link>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <>
              <Link href="/apply-seller">
                <Button variant="ghost" size="sm">
                  Become a Creator
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" size="sm">
                  Log in
                </Button>
              </Link>
              <Link href="/register">
                <Button variant="primary" size="sm">
                  Create Account
                </Button>
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="inline-flex items-center justify-center rounded-[var(--radius-md)] p-2 text-[var(--text-secondary)] md:hidden"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen ? (
        <div className="border-t border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-4 md:hidden">
          <form onSubmit={handleSearch} className="mb-4">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search educational resources..."
              className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </form>
          <div className="flex flex-col gap-2 text-sm">
            <Link href="/explore" className="py-1.5 font-medium" onClick={() => setMobileOpen(false)}>
              <BookOpen className="mr-2 inline h-4 w-4" /> Explore Resources
            </Link>
            <Link href="/categories" className="py-1.5 font-medium" onClick={() => setMobileOpen(false)}>
              Subjects &amp; Categories
            </Link>
            <Link href="/studios" className="py-1.5 font-medium" onClick={() => setMobileOpen(false)}>
              Learning Studios
            </Link>
            <Link href="/featured" className="py-1.5 font-medium" onClick={() => setMobileOpen(false)}>
              Creator Spotlight
            </Link>
            <hr className="my-2 border-[var(--border-default)]" />
            {user ? (
              <>
                <Link href="/dashboard" className="py-1.5 font-medium" onClick={() => setMobileOpen(false)}>
                  Customer Dashboard
                </Link>
                <Link href="/cart" className="py-1.5 font-medium" onClick={() => setMobileOpen(false)}>
                  Shopping Cart
                </Link>
                {user.isSeller ? (
                  <Link href="/seller" className="py-1.5 font-medium" onClick={() => setMobileOpen(false)}>
                    Seller Studio Workspace
                  </Link>
                ) : (
                  <Link href="/apply-seller" className="py-1.5 font-medium" onClick={() => setMobileOpen(false)}>
                    Apply as Educational Creator
                  </Link>
                )}
                {(user.isSuperAdmin || user.canAccessAdminSetup) && (
                  <Link href={user.isSuperAdmin ? "/admin" : "/admin/setup"} className="py-1.5 font-medium" onClick={() => setMobileOpen(false)}>
                    Admin Control Center
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="py-1.5 text-left font-medium text-[var(--status-danger)]"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="py-1.5 font-medium" onClick={() => setMobileOpen(false)}>
                  Log in
                </Link>
                <Link href="/register" className="py-1.5 font-medium" onClick={() => setMobileOpen(false)}>
                  Create Customer Account
                </Link>
                <Link href="/register?mode=seller" className="py-1.5 font-medium" onClick={() => setMobileOpen(false)}>
                  Register as Seller
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
