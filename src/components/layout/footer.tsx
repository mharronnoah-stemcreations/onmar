import Link from "next/link";
import { BRAND } from "@/config/brand";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-[var(--border-default)] bg-[var(--bg-surface)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
              <span className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--brand-primary)] text-xs font-bold text-white">
                {BRAND.logoTextMark}
              </span>
              <span>{BRAND.name}</span>
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
              {BRAND.tagline}
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Discovery
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/explore" className="hover:text-[var(--text-primary)]">Explore Catalog</Link></li>
              <li><Link href="/categories" className="hover:text-[var(--text-primary)]">Subjects &amp; Levels</Link></li>
              <li><Link href="/studios" className="hover:text-[var(--text-primary)]">Learning Studios</Link></li>
              <li><Link href="/featured" className="hover:text-[var(--text-primary)]">Creator Spotlight</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Creators &amp; Support
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/register?mode=seller" className="hover:text-[var(--text-primary)]">Open a Learning Studio</Link></li>
              <li><Link href="/about" className="hover:text-[var(--text-primary)]">About Us</Link></li>
              <li><Link href="/contact" className="hover:text-[var(--text-primary)]">Contact &amp; Support</Link></li>
              <li><Link href="/legal/seller-agreement" className="hover:text-[var(--text-primary)]">Seller Agreement</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Legal &amp; Trust
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/legal/terms" className="hover:text-[var(--text-primary)]">Terms &amp; Conditions</Link></li>
              <li><Link href="/legal/privacy" className="hover:text-[var(--text-primary)]">Privacy Policy</Link></li>
              <li><Link href="/legal/refund-policy" className="hover:text-[var(--text-primary)]">Refund &amp; Digital Policy</Link></li>
              <li><Link href="/legal/prohibited-products" className="hover:text-[var(--text-primary)]">Prohibited &amp; IP Policies</Link></li>
              <li><Link href="/legal/community-guidelines" className="hover:text-[var(--text-primary)]">Community Guidelines</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[var(--border-default)] pt-6 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} {BRAND.name}. All rights reserved.</p>
          <p>
            Modular Educational Commerce Ecosystem &middot; Built for Philippine &amp; Global Learners
          </p>
        </div>
      </div>
    </footer>
  );
}
