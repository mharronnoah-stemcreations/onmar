# Security Assessment Report & Release Gate

**Platform:** `[PLATFORM_NAME]` (Multi-Vendor Educational Marketplace)  
**Designated Owner / Super Administrator:** `mharronnoah@gmail.com`  
**Important Posture Statement:** No web application is completely immune to cyberattacks. This report strictly separates **implemented code/SQL controls**, **verified automated checks run in this repository**, **external configurations still required**, and **manual verification gates required before accepting live users or real payments**.

---

## 1. Implemented Security Controls

### A. Authentication & Account Security
- Delegated password hashing and session issuance exclusively to Supabase Auth (`@supabase/ssr`, cookie-based SSR sessions, no custom plaintext/app password tables).
- Strong password policy enforced via Zod (`strongPasswordSchema`: >= 10 chars, uppercase, lowercase, number, symbol).
- Server-side sliding/fixed-window rate limiting (`src/lib/security/rate-limit.ts`) on login, registration, admin bootstrap, and checkout (`Upstash Redis` REST when configured, in-memory fallback otherwise).
- Global session revocation (`POST /api/auth/revoke-sessions`) and account suspension enforcement in `src/lib/auth/session.ts` and `src/app/api/auth/login/route.ts`.

### B. Authorization & Super Administrator Provisioning
- Unified non-exclusive capability model via `public.user_roles` (`customer`, `seller`, `super_admin`).
- One-time protected super administrator provisioning (`public.bootstrap_super_admin()` + `POST /api/admin/bootstrap`):
  - Enforces verified email (`email_confirmed_at IS NOT NULL`) matching `mharronnoah@gmail.com`
  - Enforces TOTP MFA (`aal2`)
  - Optionally checks `ADMIN_BOOTSTRAP_SECRET`
  - Permanently locks `admin_provisioning_state.locked = true` after completion
  - Logs unauthorized attempts to `public.security_events`
- Every `/admin/*` page and `/api/admin/actions` checks `requireSuperAdmin()` / `requireApiSuperAdmin()` (verified `user_roles`, owner email, and `aal2`).
- Database trigger `trg_prevent_privilege_escalation` prevents users from inserting or updating `user_roles`.

### C. PostgreSQL Row Level Security & Data Isolation
- RLS enabled on all tables created in `supabase/migrations/0001_initial_schema.sql` (`47` tables).
- Explicit `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies in `supabase/migrations/0002_functions_and_rls.sql`.
- All `SECURITY DEFINER` database functions explicitly lock `SET search_path = public, auth, pg_temp` (or `public, pg_temp`).
- Sensitive seller payout accounts separated into `seller_payout_accounts` (strictly isolated from public Learning Studio reads).
- Append-only immutability triggers (`trg_immutable_financial_ledger`, `trg_immutable_audit_logs`, `trg_immutable_moderation_logs`) prevent updates or deletions.
- Triggers `trg_enforce_product_publish_guard`, `trg_enforce_seller_order_update_guard`, and `trg_validate_review_eligibility` enforce moderation rules, suborder financial immutability, and verified-purchase-only reviews at the database layer.

### D. File Upload & Digital Delivery Protection
- Paid digital deliverables stored in private bucket `paid-product-files` (`public = false`).
- `inspectUploadedFile` (`src/lib/security/file-signatures.ts`) validates upload size, file extension, MIME consistency, SHA-256 checksum, and binary magic-byte headers (rejecting `MZ`, `ELF`, Mach-O, `#!`, `<script>`, `<svg>`, HTML payloads, and extension-spoofed binaries).
- `GET /api/downloads/[orderItemId]` verifies buyer ownership (`order.customer_id === auth.uid()`), `payment_status === 'paid'`, `digital_entitlement_active === true`, and `scan_status === 'clean'` before generating a 60-second signed Storage URL.

### E. Checkout, Payments & HTTP Hardening
- `POST /api/checkout` ignores client prices/totals and recalculates all prices, shipping fees, stock reservations, and commission splits in integer centavos from PostgreSQL.
- `POST /api/payments/webhook/[provider]` verifies Xendit callback tokens (`timingSafeEqual`), PayMongo timestamped HMAC signatures (with 5-minute replay window), or Sandbox HMAC signatures, and deduplicates events via unique `payment_events.event_id`.
- Security headers configured in `next.config.ts`: `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security`, and `poweredByHeader: false`.

---

## 2. Automated Verification & Test Results

The following checks were executed locally against the repository codebase:

| Check | Scope | Observed Result |
| :--- | :--- | :--- |
| `npm run typecheck` (`tsc --noEmit`) | Strict TypeScript type-checking across `src/` & `tests/` | **Passed** (0 errors) |
| `npm run lint` (`eslint`) | Next.js ESLint rules across repository | **Passed** (0 errors) |
| `npm test` (`vitest run`) | 4 test suites, 26 automated unit & security boundary tests | **26/26 Passed** |
| `npm run build` (`next build`) | Next.js 16.4.6 production build across all routes & `src/proxy.ts` | **Passed** (0 warnings, 0 errors) |
| `npm audit --omit=dev` | Production dependency vulnerability scan | **0 vulnerabilities** |

### Note on Test Scope (Mocked vs Live Integration)
- API authorization route tests in `tests/security-auth-and-api-guards.test.ts` mock Supabase session/DB clients to validate server guard behavior deterministically without live credentials.
- Live PostgreSQL RLS execution, Supabase Auth email verification, TOTP MFA flows, Storage RLS enforcement, and live Xendit/PayMongo webhook callbacks **require configuration of a live Supabase project and provider credentials** (not yet connected in `.env.local`).

---

## 3. Required Manual Configurations & Unresolved Production Gaps

Before opening the marketplace to real users or live payments, complete these mandatory steps:

1. **Supabase Connection & Migrations:** Create `.env.local` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `ADMIN_BOOTSTRAP_SECRET`; run all 4 SQL files in `supabase/migrations/`.
2. **Supabase Auth & Security Advisor:** Enable Email Confirmation and TOTP MFA in Supabase Auth, configure site/redirect URLs, and run **Supabase Security Advisor** to verify zero exposed tables or policies.
3. **Live RLS Integration Testing:** Execute end-to-end tests against the provisioned Supabase project verifying cross-customer order isolation, cross-seller product/payout isolation, unpaid download denial, and privilege escalation denial at the live PostgreSQL layer.
4. **Payment Provider Onboarding (Philippines):** Complete KYB onboarding (recommended: Xendit `xenPlatform` for native split payments/payouts, or PayMongo), register webhook endpoints, configure live secrets, and set `PAYMENT_SANDBOX_MODE="false"`.
5. **External Malware Scanner:** Configure `MALWARE_SCANNER_ENDPOINT` (e.g., ClamAV REST service) so uploaded paid digital files undergo full antivirus scanning in `quarantine-uploads` prior to release.
6. **Distributed Rate Limiting:** Configure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` for consistent multi-instance rate limiting on Vercel/serverless hosting.
7. **CAPTCHA / Bot Protection:** Enable Supabase Auth Turnstile / hCaptcha bot protection on signup and login forms in the Supabase Dashboard.
8. **CSP Hardening:** Tighten `script-src` in `next.config.ts` using per-request nonces if strict nonce-based CSP is required by your compliance audit.
9. **Legal Review:** Have qualified Philippine legal counsel review the policy templates under `src/app/legal/[slug]/page.tsx` (RA 10173, RA 7394, RA 8792, RA 11967).
