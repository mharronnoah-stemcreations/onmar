# Philippine Multi-Vendor Payment & Payout Architecture

## 1. Provider Evaluation for Philippine Marketplaces

| Provider | Payment Methods (PH) | Multi-Vendor Split & Seller Payout Model | Integration Readiness |
| :--- | :--- | :--- | :--- |
| **Xendit Philippines (`xenPlatform`)** | GCash, Maya, QRPh, Cards, Direct Debit, Retail Outlets | Purpose-built marketplace platform supporting sub-accounts, split payments, and automated PHP disbursements/payouts upon KYB approval. | Adapter implemented (`XenditPaymentAdapter` in `src/lib/payments/providers.ts`). Requires `XENDIT_SECRET_KEY` and `XENDIT_WEBHOOK_TOKEN`. |
| **PayMongo** | GCash, Maya, QRPh, GrabPay, Cards | Strong payment collection gateway; standard checkout accounts do not natively provide full multi-vendor sub-account splitting without bespoke disbursement setup. | Adapter implemented (`PayMongoPaymentAdapter`). Requires `PAYMONGO_SECRET_KEY` and `PAYMONGO_WEBHOOK_SECRET`. |
| **Sandbox Manual Adapter** | Test / Dev only | Simulates webhook verification only when `PAYMENT_SANDBOX_MODE=true` and `PAYMENT_SANDBOX_SECRET` HMAC signature is verified. Never enabled in live production. | Implemented (`SandboxManualAdapter`) for verifiable integration testing. |

## 2. Server-Authoritative Checkout & Ledger Isolation

1. **Zero Client Price Trust:** `POST /api/checkout` ignores any prices, fees, or totals from the browser and re-reads published prices, active variants, stock quantities, shipping fees, and `commission_settings` directly from PostgreSQL.
2. **Parent Order + Seller Suborders:** Every checkout creates one `orders` record and one `seller_orders` record per vendor in the cart, computing commission and seller net earnings in integer **centavos**.
3. **Signed Webhook Verification & Replay Protection:** `POST /api/payments/webhook/[provider]` validates provider signatures (`x-callback-token` for Xendit, timestamped `Paymongo-Signature` HMAC for PayMongo, `x-sandbox-signature` HMAC for sandbox) and inserts a unique `event_id` into `payment_events` before unlocking digital entitlements or crediting the ledger.
4. **Immutable Financial Ledger:** Every settled order posts append-only rows (`gross_sale`, `platform_commission`, `seller_earning`) into `financial_ledger`. Database triggers block all `UPDATE` and `DELETE` operations on `financial_ledger`.
5. **Payout & Refund Controls:** Only `super_admin` (`aal2` MFA verified) can process `refunds` or complete `seller_payouts`.
