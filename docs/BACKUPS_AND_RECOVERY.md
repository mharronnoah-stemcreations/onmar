# Backups, Storage Recovery, Secret Rotation & Incident Response

## 1. Database vs. Storage Backup Scope

> **Critical Limitation:** Standard Supabase PostgreSQL automated backups and Point-in-Time Recovery (PITR) snapshot **database tables only**. Uploaded binary files inside Supabase Storage buckets (`public-assets`, `product-previews`, `paid-product-files`, `quarantine-uploads`) are **not automatically included** in SQL dumps.

### Required Backup Practices
- **PostgreSQL:** Enable Supabase Daily Backups (and PITR for production traffic). Regularly export schema migrations from `supabase/migrations/`.
- **Storage Objects:** Schedule periodic encrypted replication/sync of `paid-product-files` and `public-assets` to secondary object storage (e.g., S3-compatible cold storage with versioning and KMS encryption) using a read-only service job.
- **Recovery Drill:** Restore into a staging Supabase instance quarterly, verify RLS policies, verify `product_files.storage_path` references resolve, and confirm signed URL delivery works end-to-end.

## 2. Secret Rotation Procedures

Rotate credentials immediately if compromise is suspected and on a scheduled 90-day cadence:

1. **Supabase Service Role Key (`SUPABASE_SERVICE_ROLE_KEY`):** Rotate in Supabase Project Settings -> API, update Vercel/host environment variables, redeploy, and verify webhooks/downloads.
2. **Payment Webhook Secrets (`XENDIT_WEBHOOK_TOKEN`, `PAYMONGO_WEBHOOK_SECRET`):** Generate new webhook signing secret in provider dashboard, update environment variables, and verify signature acceptance.
3. **Admin Bootstrap Secret (`ADMIN_BOOTSTRAP_SECRET`):** Once `admin_provisioning_state.locked = true` is verified in PostgreSQL, remove or rotate `ADMIN_BOOTSTRAP_SECRET`.

## 3. Security Incident Response Runbook

1. **Contain:** Suspend compromised accounts via `/admin/users` (or revoke sessions via Supabase Auth admin API); suspend affected listings/studios via `/admin/moderation`.
2. **Investigate:** Inspect `security_events`, `audit_logs`, `moderation_logs`, and `payment_events` in `/admin/security`.
3. **Remediate:** Rotate exposed credentials, revoke active sessions (`signOut({ scope: 'global' })`), verify `financial_ledger` integrity, and re-run Supabase Security Advisor before restoring operations.
