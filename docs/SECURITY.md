# Security Controls

- **Password hashing**: `bcryptjs` (cost factor 10).
- **Authentication**: Signed JWT (`JWT_SECRET`) with `jti` revocation backed by `revokedSessions`.
- **Authorization**: Strict RBAC (`customer`, `company_admin`, `support`, `provider`) + account ownership checks. Admins cannot grant consent on behalf of customers.
- **Socket isolation**: Authenticated Socket.IO handshake; customers join only `user:<userKey>`, providers join only `provider:<providerId>`.
- **Fail-closed gateway**: Unreachable consent DB returns `HTTP 503`; missing/withdrawn consent returns `HTTP 403` and logs to `blockedActions`.
- **Provider isolation**: Internal `x-gateway-token` verified with `crypto.timingSafeEqual`; rejects forbidden PII keys (`userKey`, `email`, `name`, `passwordHash`).
- **Tamper-evident audit chain**: Canonical JSON + SHA-256 chain + HMAC-SHA256 signature + external `auditAnchors`. *(Tamper-evident, not impossible to tamper with.)*
- **Input validation & hardening**: Zod schemas, Helmet headers, CORS allowlist, API rate limiting, credential redaction in DB error messages.
