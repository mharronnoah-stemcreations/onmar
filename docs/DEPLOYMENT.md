# Production Deployment Guide (Vercel + Supabase)

## 1. Apply Supabase Database & Storage Migrations First

Run these four files in **Supabase Dashboard -> SQL Editor** (`https://msnjjtzhoardfwjjtskp.supabase.co`) in exact order:
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_functions_and_rls.sql`
3. `supabase/migrations/0003_storage_buckets.sql`
4. `supabase/migrations/0004_seed_taxonomies.sql`
5. `supabase/migrations/0005_table_grants.sql`

## 2. Configure Vercel Project & Environment Variables

Push this repository to GitHub/GitLab/Bitbucket and import it into **Vercel** (Framework Preset: **Next.js**).

Add the following under **Vercel -> Project Settings -> Environment Variables**:

| Variable | Value / Source | Scope |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_PLATFORM_NAME` | `[PLATFORM_NAME]` (or your official brand name) | Production & Preview |
| `NEXT_PUBLIC_PLATFORM_TAGLINE` | `Every resource has something to teach. Every creator has something to share.` | Production & Preview |
| `NEXT_PUBLIC_APP_URL` | `https://your-app.vercel.app` (your production Vercel/custom URL) | Production |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Your support email address | Production & Preview |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://msnjjtzhoardfwjjtskp.supabase.co` | Production & Preview |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase `anon` key | Production & Preview |
| `SUPABASE_SERVICE_ROLE_KEY` | Your Supabase `service_role` secret (**never expose publicly**) | Production & Preview |
| `SUPER_ADMIN_EMAIL` | `mharronnoah@gmail.com` | Production & Preview |
| `ADMIN_BOOTSTRAP_SECRET` | Strong random passphrase used once during `/admin/setup` | Production |
| `PAYMENT_ACTIVE_PROVIDER` | `xendit` or `paymongo` (or `sandbox_manual` for staging only) | Production |
| `PAYMENT_SANDBOX_MODE` | `false` for live production (`true` only in staging/testing) | Production |
| `XENDIT_SECRET_KEY` / `XENDIT_WEBHOOK_TOKEN` | Required when `PAYMENT_ACTIVE_PROVIDER=xendit` | Production |
| `PAYMONGO_SECRET_KEY` / `PAYMONGO_WEBHOOK_SECRET` | Required when `PAYMENT_ACTIVE_PROVIDER=paymongo` | Production |
| `MALWARE_SCANNER_ENDPOINT` / `MALWARE_SCANNER_API_KEY` | Optional ClamAV/scanner REST service for paid uploads | Production |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Recommended for distributed rate limiting across Vercel serverless functions | Production |

## 3. Configure Supabase Auth URLs for Vercel

In **Supabase Dashboard -> Authentication -> URL Configuration**:
- **Site URL:** `https://your-app.vercel.app`
- **Redirect URLs:** add:
  - `https://your-app.vercel.app/auth/callback`
  - `https://*.vercel.app/auth/callback` (if using Vercel Preview deployments)
  - `http://localhost:3000/auth/callback` (for local testing)
- Under **Authentication -> Multi-Factor**, ensure **TOTP** is enabled.
- Under **Authentication -> Attack Protection**, enable CAPTCHA (Cloudflare Turnstile or hCaptcha).

## 4. Post-Deploy Verification & Admin Setup

1. Trigger deployment (`npm run build` runs automatically on Vercel).
2. Visit `https://your-app.vercel.app/api/health` to confirm all environment integrations report `configured: true`.
3. Register `mharronnoah@gmail.com` at `/register`, confirm email verification, sign in at `/login`, and visit `/admin/setup` to enroll TOTP MFA and lock super-admin provisioning.
4. Register your payment provider webhook endpoint: `https://your-app.vercel.app/api/payments/webhook/xendit` (or `/paymongo`).
5. Run **Supabase Security Advisor** before opening to live traffic.
