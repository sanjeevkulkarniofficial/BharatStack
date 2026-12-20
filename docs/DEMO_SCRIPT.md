# Judging Demo Script (`user_402` — Ananya Kulkarni)

Default setup password (unless overridden in `.env` `DEMO_ACCOUNT_PASSWORD`): `BharatStack@2026!`

| Role | Email | User Key |
|---|---|---|
| Customer (Judging) | `ananya.kulkarni402@example.com` | `user_402` |
| Company Admin | `admin@bharatstack.local` | `admin_001` |
| Support | `support@bharatstack.local` | `support_001` |
| Provider (SwiftShip) | `dispatch@swiftship.local` | `prov_user_swiftship` |
| Provider (Deccan) | `dispatch@deccan.local` | `prov_user_deccan` |

## DEMO 1: Consent & Server-Side Blocking
1. Sign in as `user_402` -> open **My Consent**.
2. Grant `marketing_sms`, click **Test Marketing SMS** (`HTTP 200 ALLOWED`).
3. Withdraw `marketing_sms`, click **Test Marketing SMS** (`HTTP 403 BLOCKED`).
4. Check Company Dashboard → **Consent Monitor** (blocked action appears live) & **Audit Explorer**.

## DEMO 2: Real Order Lifecycle
1. As `user_402`, grant `service_provider_sharing` and place an order in **My Orders**.
2. In another window as `admin@bharatstack.local`, open **Orders** → **Confirm** → **Dispatch**.
3. Sign in as `dispatch@swiftship.local` → notice only pseudonymous token `ptok_...` and masked phone `XXXXXX2402`!
4. Click **Accept** → **Mark Picked Up** → **Out for Delivery** → **Confirm Delivered**. Watch live sync across all tabs.

## DEMO 3: Complete Cross-Storage Erasure
1. As Admin, open **Data Lineage** for `user_402` to inspect all storage layers.
2. As `user_402`, open **Delete My Data** → **Full Account Erasure** → confirm with password.
3. Verify per-store results (`users`, `orders` totals preserved, `seedAppLogs`, `seedCacheRecords`, `seedBackupRecords`, `runtime_copies`, `bharatstack_provider`).
4. Download the **PDF Erasure Verification Certificate**.

## DEMO 4: Breach Detection & Containment
1. As Admin, open **Breach Monitor** → click **Simulate Export Breach (R2)**.
2. Inspect exact affected users, exposed fields, and plain-language explanation.
3. Click **Contain & Revoke Session**, **Send User Alerts**, and **Regulator Draft** (print-ready with guidance banner).

## DEMO 5: Retention Clock
1. As Admin, open **Retention Clock**.
2. Advance simulated clock by **10 days** → observe advance notice generated for `user_retention_demo`.
3. Click **Execute Erasure** on the notice.
