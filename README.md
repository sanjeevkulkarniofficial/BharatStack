# BharatStack Consent Platform — *The Consent Paradox: When Every Click Says Yes*

**Team BharatStack (`CB26-050`) · CodeBharat 2026 · Problem Statement 6**

A complete, real-time privacy governance, purpose-based consent, cross-storage erasure, breach detection, and controlled gateway platform built by extending the team's handwritten architecture (`Main DB` + `Log DB` + `Main Gateway` + `Log Gateway` + `Service Delivery Component` + isolated `Service Provider DB`) and integrating the original `ps6_seed_app` (`500` synthetic users, judging user `user_402` — **Ananya Kulkarni**).

> **Guidance only.** This output helps your team act on privacy duties. It is not legal advice and does not state that any organisation is legally compliant.

---

## Architecture Overview

- **3 Separated Logical MongoDB Atlas Databases** (single cluster via `MONGODB_URI`):
  - `bharatstack_main` — Operational records (`users`, `orders`, `tickets`, `consents`, `consentHistory`, `marketingList`, `erasureRequests`, `providerMappings`, `providers`, `systemSettings`, `revokedSessions`)
  - `bharatstack_logs` — Independent logs & audit chain (`auditEvents`, `auditAnchors`, `auditCounters`, `accessLogs`, `erasureHistory`, `breachIncidents`, `deliveryEvents`, `providerCommLogs`, `notifications`, `eventOutbox`, `retentionNotices`, `blockedActions`, plus migrated `seedAppLogs`, `seedAccessLogs`, `seedAnalyticsEvents`, `seedExportRecords`, `seedCacheRecords`, `seedBackupRecords`)
  - `bharatstack_provider` — Isolated Service Provider DB accessed **exclusively** by `provider-service/` (port `5100`) behind `x-gateway-token` authentication. Never receives `userKey`, `name`, `email`, or `passwordHash`.
- **Dual Gateways**:
  - **Main Gateway** (`server/` port `5000`) — JWT auth, RBAC, fail-closed server-side consent enforcement (`HTTP 403` on withdrawn/missing purposes), access logging & breach evaluation.
  - **Log Gateway** (`server/src/services/gateway/logGateway.js`) — Sole authorized bridge to `provider-service/`, logging every outbound/inbound call, failure, retry queue, and erasure acknowledgement.
- **Preserved Seed App Fixtures**: `seed_app/` remains 100% unmodified; `scripts/migrateSeed.js` migrates all records idempotently into Atlas and initializes working copies under `server/runtime_copies/`.
- **Real-Time Synchronization**: Transactional outbox (`eventOutbox`) dispatching through role- and ownership-isolated **Socket.IO** rooms.
- **Futuristic React UI/UX**: Role-themed Obsidian Glass command dashboards built with React 18, Vite, Tailwind CSS, Recharts, and an interactive SVG Data Lineage Graph.

---

## Quick Start (After Adding `MONGODB_URI`)

1. Open `.env` in `bharatstack-consent-platform/` and paste your MongoDB Atlas connection string:
   ```env
   MONGODB_URI=mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/?retryWrites=true&w=majority
   ```
   *(All cryptographic secrets — `JWT_SECRET`, `AUDIT_SECRET`, `ERASURE_SALT`, `INTERNAL_GATEWAY_TOKEN` — are already generated in your local `.env`.)*

2. Migrate the original `ps6_seed_app` fixtures into Atlas & verify counts:
   ```bash
   npm run migrate
   npm run validate
   ```

3. Seed synthetic admin, support, provider, and retention-demo accounts:
   ```bash
   npm run seed
   ```

4. Start all three services (in separate terminals):
   ```bash
   npm run dev:provider   # Isolated Service Provider Service (http://localhost:5100)
   npm run dev:server     # Main API + Dual Gateways + Socket.IO (http://localhost:5000)
   npm run dev:client     # Futuristic React Dashboards (http://localhost:5173)
   ```

5. Open `http://localhost:5173` and sign in with any documented synthetic account (see [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md)).

---

## Available Scripts

| Script | Purpose |
|---|---|
| `npm run migrate` | Idempotently migrates `seed_app/` into MongoDB Atlas & creates `server/runtime_copies/` |
| `node scripts/migrateSeed.js --dry-run` | Verifies source fixture counts without connecting to MongoDB |
| `npm run validate` | Compares migrated Atlas counts against original `seed_app/` benchmarks |
| `npm run seed` | Seeds synthetic admin, support, provider, and retention-demo accounts |
| `npm run simulate:breach` | Triggers real bulk-read / export breach detection via `accessLogs` |
| `npm run verify:erasure -- user_402` | Inspects cross-storage lineage and erasure status |
| `npm run reset:demo` | Safely clears generated copies/certs without modifying `seed_app/` |
| `npm test` | Runs automated unit tests (`node --test tests/unit/*.test.js`) |
| `npm run build` | Builds production Vite frontend bundle (`client/dist/`) |

---

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- [`docs/DATABASE.md`](docs/DATABASE.md)
- [`docs/API.md`](docs/API.md)
- [`docs/ERASURE.md`](docs/ERASURE.md)
- [`docs/SECURITY.md`](docs/SECURITY.md)
- [`docs/LIMITATIONS.md`](docs/LIMITATIONS.md)
- [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md)
- [`docs/ASSUMPTIONS.md`](docs/ASSUMPTIONS.md)
