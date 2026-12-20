# API Reference

All protected routes require `Authorization: Bearer <JWT>`.

- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Users**: `GET /api/users/catalog`, `GET /api/users/me`, `GET /api/users`, `GET /api/users/:userKey`, `GET /api/users/me/notifications`, `PATCH /api/users/me/notifications/:id/read`, `PATCH /api/users/me/notifications/read-all`
- **Orders**: `POST /api/orders` *(enforces `order_processing`)*, `GET /api/orders`, `GET /api/orders/:orderId`, `PATCH /api/orders/:orderId/status`, `POST /api/orders/:orderId/dispatch`
- **Consent**: `GET /api/consent/purposes`, `GET /api/consent/me`, `POST /api/consent/:purposeId/grant`, `POST /api/consent/:purposeId/withdraw`, `GET /api/consent/history`
- **Privacy & Erasure**: `GET /api/privacy/my-data`, `GET /api/privacy/lineage`, `POST /api/privacy/erasure`, `GET /api/privacy/erasure`, `GET /api/privacy/certificates`, `GET /api/privacy/certificates/:id/download`
- **Main Gateway Compatibility Routes**: `POST /api/marketing/send/:id` *(enforces `marketing_sms`)*, `POST /api/receipts/email` *(enforces `order_updates`)*, `POST /api/analytics/events` *(enforces `analytics`)*, `POST /api/provider/share` *(enforces `service_provider_sharing`)*, `GET /api/admin/export?table=users|orders|tickets` *(logs R2 access)*
- **Provider (via Log Gateway)**: `GET /api/provider/requests`, `GET /api/provider/acknowledgements`, `GET /api/provider/history`, `POST /api/provider/requests/:id/accept`, `POST /api/provider/requests/:id/reject`, `PATCH /api/provider/requests/:id/status`, `POST /api/provider/erasure`
- **Company**: `GET /api/company/overview`, `/consents`, `/erasures`, `/incidents`, `/access-logs`, `/audit`, `/lineage`, `/providers`, `/orders`, `/settings`
- **Breach**: `GET /api/breach/thresholds`, `PATCH /api/breach/thresholds`, `GET /api/breach/incidents`, `GET /api/breach/incidents/:id`, `POST /api/breach/incidents/:id/contain`, `POST /api/breach/incidents/:id/alerts`, `GET /api/breach/incidents/:id/report`, `POST /api/breach/simulate`
- **Retention**: `GET /api/retention/policies`, `PATCH /api/retention/policies/:id`, `GET /api/retention/notices`, `POST /api/retention/clock/advance`, `POST /api/retention/clock/reset`, `POST /api/retention/evaluate`, `POST /api/retention/notices/:id/execute`
- **Audit**: `GET /api/audit/events`, `GET /api/audit/verify`, `GET /api/audit/anchors`
