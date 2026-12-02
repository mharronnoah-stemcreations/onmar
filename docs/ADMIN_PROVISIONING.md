# Secure Super Administrator Provisioning Guide

**Designated Super Administrator:** `mharronnoah@gmail.com`

## Security Architecture

Administrator authorization NEVER relies solely on a client-side email check or user-editable metadata:

1. **Protected Role Table:** `public.user_roles` holds active `super_admin` privileges and is guarded by the `trg_prevent_privilege_escalation` trigger and RLS policies blocking self-assignment.
2. **One-Time Provisioning Lock:** `public.admin_provisioning_state` holds a singleton row locked to `mharronnoah@gmail.com` (`locked = false` initially).
3. **MFA Enforcement (`aal2`):** Both PostgreSQL `public.is_super_admin()` and Next.js `requireSuperAdmin()` / `requireApiSuperAdmin()` require:
   - Active profile (`account_status = 'active'`)
   - Verified email (`email_confirmed_at IS NOT NULL`) matching `mharronnoah@gmail.com`
   - Active `super_admin` row in `public.user_roles`
   - Verified TOTP Multi-Factor Authentication (`aal = 'aal2'`)

## Step-by-Step Initial Setup

1. Ensure `supabase/migrations/0001` through `0004` have been applied and `ADMIN_BOOTSTRAP_SECRET` is configured in `.env.local`.
2. Register `mharronnoah@gmail.com` at `/register` and **confirm the verification email** sent by Supabase Auth.
3. Sign in at `/login` with `mharronnoah@gmail.com` and navigate to `/admin/setup`.
4. Enroll a TOTP Authenticator App on `/admin/setup` and enter the 6-digit verification code to elevate the session to `aal2`.
5. Enter `ADMIN_BOOTSTRAP_SECRET` and click **Complete One-Time Super Admin Setup**.
6. `POST /api/admin/bootstrap` verifies email confirmation, `aal2`, and `ADMIN_BOOTSTRAP_SECRET`, then invokes `public.bootstrap_super_admin()` which:
   - Grants `super_admin` role in `public.user_roles`
   - Sets `admin_provisioning_state.locked = true` permanently
   - Writes an immutable entry to `public.audit_logs`
7. Subsequent attempts to invoke `/api/admin/bootstrap` by any account are rejected and recorded in `public.security_events`.
