# Cross-Storage Erasure Workflow

Supports two explicit modes:
1. **`provider_only`** — Deletes identifiable records from `bharatstack_provider.providerRecords` via the Log Gateway, revokes tokens in `providerMappings`, withdraws `service_provider_sharing`, and preserves the customer account.
2. **`full_account`** — Executes the 15-step workflow:
   - Mints irreversible HMAC pseudonym (`anon_<hex>`) using `ERASURE_SALT`.
   - Captures pre-erasure non-personal order count & totals (`₹`).
   - Anonymises PII in `bharatstack_main.users` using `'X'` and revokes credentials.
   - Redacts `shippingAddress` / `shippingPhone` in `orders` while keeping non-personal totals and referential integrity intact.
   - Redacts `tickets` and erases/suppresses `marketingList`.
   - Redacts mixed-format phones (`9999912402`, `+91 99999 12402`, `099999-12402`, `+91-9999912402`), emails, names, and addresses in `seedAppLogs`, `seedAccessLogs`, `seedAnalyticsEvents`, `seedExportRecords`, `seedCacheRecords`, `seedBackupRecords`, and working file copies (`server/runtime_copies/`).
   - Requests erasure across `bharatstack_provider` via Log Gateway and records acknowledgements.
   - Runs independent verification checks. Issues a PDF Erasure Verification Certificate **only if every check passes**.
   - Never mutates historical SHA-256 `auditEvents`.
