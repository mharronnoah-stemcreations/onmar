# [PLATFORM_NAME] Setup & Supabase Database Guide

## 1. Prerequisites

- Node.js `>= 20` (tested on Node `v24.11.0`)
- npm `>= 10`
- A Supabase project (PostgreSQL + Auth + Storage)

## 2. Environment Configuration

Copy `.env.example` to `.env.local` and configure required values:

```bash
cp .env.example .env.local
```

### Required Credentials & Purpose

| Variable | Visibility | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Connects Next.js App Router & SSR cookies to your Supabase project |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Browser & RLS-scoped server queries |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-Only** | Signed URL generation (`paid-product-files`), payment webhooks, immutable ledger & audit logging, admin console |
| `ADMIN_BOOTSTRAP_SECRET` | **Server-Only** | Secondary secret checked during one-time super administrator provisioning |
| `PAYMENT_ACTIVE_PROVIDER` | Server-Only | `"xendit"`, `"paymongo"`, or `"sandbox_manual"` |
| `XENDIT_SECRET_KEY` / `XENDIT_WEBHOOK_TOKEN` | **Server-Only** | Recommended Philippine multi-vendor payment & payout integration |
| `PAYMONGO_SECRET_KEY` / `PAYMONGO_WEBHOOK_SECRET` | **Server-Only** | Alternative PH payment gateway |
| `PAYMENT_SANDBOX_SECRET` | **Server-Only** | Signs sandbox webhook verification payloads in development/testing |
| `MALWARE_SCANNER_ENDPOINT` / `MALWARE_SCANNER_API_KEY` | **Server-Only** | Optional external AV scanner hook for quarantined digital uploads |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | **Server-Only** | Distributed login/registration/checkout rate limiting across serverless nodes |

## 3. Applying Database Migrations

Run the four SQL migration files in `supabase/migrations/` in exact order using the Supabase SQL Editor or Supabase CLI (`supabase db push`):

1. `supabase/migrations/0001_initial_schema.sql` — Tables, constraints, indexes, `updated_at` triggers, and immutability triggers (`financial_ledger`, `audit_logs`, `moderation_logs`).
2. `supabase/migrations/0002_functions_and_rls.sql` — `SECURITY DEFINER` helpers with locked `search_path`, signup trigger, privilege escalation guard, `bootstrap_super_admin()`, review eligibility trigger, and explicit RLS policies on every table.
3. `supabase/migrations/0003_storage_buckets.sql` — Creates `public-assets`, `product-previews`, `paid-product-files` (private), and `quarantine-uploads` (private) with Storage RLS policies.
4. `supabase/migrations/0004_seed_taxonomies.sql` — Seeds initial educational categories, academic levels, subjects, default `10%` commission (`1000` bps), platform settings, and the `admin_provisioning_state` singleton for `mharronnoah@gmail.com`.
5. `supabase/migrations/0005_table_grants.sql` — Applies least-privilege PostgreSQL `GRANT` permissions to `anon`, `authenticated`, and `service_role` so RLS-protected queries execute without `42501` permission denied errors.

## 4. Supabase Auth Security Settings

In your Supabase Dashboard (**Authentication -> Providers & Security**):

- **Confirm email:** Enabled (required before super admin provisioning and recommended for all accounts).
- **MFA (TOTP):** Enabled (required for `super_admin` `aal2` authorization).
- **Redirect URLs:** Add `http://localhost:3000/auth/callback` and your production `https://yourdomain.com/auth/callback`.

## 5. Local Development & Verification

```bash
npm install
npm run typecheck
npm test
npm run lint
npm run build
npm run dev
```
