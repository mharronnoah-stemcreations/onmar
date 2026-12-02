# [PLATFORM_NAME] — Multi-Vendor Educational Marketplace

> *"Every resource has something to teach. Every creator has something to share."*

A full-stack, security-first Next.js (App Router, TypeScript, Tailwind CSS) and Supabase (PostgreSQL, Auth, Storage, RLS) multi-vendor educational commerce marketplace featuring **Learning Studios**, **Educational Previews**, **Learning Collections**, **Learning Journeys**, **Rule-Based Learning Discovery**, **Multi-Seller Checkout & Financial Ledger**, and an **MFA-Protected Super Administrator Control Center** (`mharronnoah@gmail.com`).

## Key Features

- **Unified Multi-Capability Identity:** One account supports customer purchasing, personal learning organizers, and verified seller operations (`user_roles`).
- **Learning Discovery Engine:** Search and filter by academic subject, grade/academic level, category, format (`digital`, `physical`, `hybrid`), price range, and rating, plus transparent rule-based personalization (`src/lib/discovery/recommender.ts`).
- **Learning Studios (`/studio/[slug]`):** Independent customizable storefronts for verified teachers, tutors, and educational creators.
- **Learning Collections & Learning Journeys:** Organize saved and purchased materials into private/public collections or ordered learning roadmaps.
- **Digital & Physical Commerce:** Multi-seller cart splitting into `orders` and `seller_orders`, server-calculated centavos pricing & commission ledger, private Supabase Storage (`paid-product-files`), magic-byte file inspection, and 60-second signed downloads.
- **Super Administrator Control Center (`/admin`):** Protected by database RBAC, owner email verification (`mharronnoah@gmail.com`), and mandatory TOTP MFA (`aal2`), with one-time bootstrap (`/admin/setup`) and immutable audit/moderation logs.
- **Customizable Branding & Theme:** All brand strings, logos, and visual tokens live in `src/config/brand.ts`, `src/config/theme.ts`, and `src/app/globals.css`.

## Documentation Index

- [Setup & Supabase Database Guide](docs/SETUP_AND_DATABASE.md)
- [Super Administrator Provisioning Guide](docs/ADMIN_PROVISIONING.md)
- [Philippine Payment & Payout Architecture](docs/PAYMENT_ARCHITECTURE_PH.md)
- [Backups, Storage Recovery & Incident Response](docs/BACKUPS_AND_RECOVERY.md)
- [Production Deployment Guide](docs/DEPLOYMENT.md)
- [Security Assessment Report](docs/SECURITY_ASSESSMENT_REPORT.md)
- [Future Expansion Architecture](docs/FUTURE_EXPANSION.md)

## Quick Start

```bash
cp .env.example .env.local
# Add Supabase credentials and secrets to .env.local
# Apply supabase/migrations/0001 through 0004 in your Supabase project

npm install
npm run typecheck
npm test
npm run lint
npm run build
npm run dev
```
