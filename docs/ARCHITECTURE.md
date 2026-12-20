# System Architecture, Workflow & Data Flow Diagrams

**BharatStack Consent Platform** (*The Consent Paradox: When Every Click Says Yes*)  
Team BharatStack (`CB26-050`) · CodeBharat 2026 · Problem Statement 6

> **Guidance only.** This output helps your team act on privacy duties. It is not legal advice and does not state that any organisation is legally compliant.

---

## 1. System Architecture Diagram

```mermaid
flowchart TD
  U["User Dashboard\n(React + Vite · Port 5173)"]
  C["Company Control Center\n(Admin / Support · Port 5173)"]
  P["Service Provider Terminal\n(SwiftShip / Deccan · Port 5173)"]

  MG["Main Gateway (server/ · Port 5000)\nJWT · RBAC · Consent Engine · Access Logging"]
  LG["Log Gateway (logGateway.js)\nProvider Mediator · Comm Logs · Retries"]
  SDC["Service Delivery Component\nMints random providerToken (ptok_...)"]
  OUT["Transactional Event Outbox\nSocket.IO Room Broadcaster"]

  MDB[("bharatstack_main\nusers · orders · tickets · consents\nmarketingList · providerMappings\nerasureRequests · revokedSessions")]
  LDB[("bharatstack_logs\nauditEvents · auditAnchors · accessLogs\nbreachIncidents · erasureHistory\ndeliveryEvents · eventOutbox\nMigrated seed_* stores")]
  RT["Managed Runtime Copies\nserver/runtime_copies/\n(JSON & Log copies)"]
  FIX["Immutable Source Fixtures\nseed_app/ (Read-only)"]

  PS["provider-service/ (Port 5100)\nx-gateway-token auth\nRejects PII keys"]
  PDB[("bharatstack_provider\nproviderRecords (temporary)\nproviderErasureAcknowledgements")]

  U -->|"JWT + REST / Socket.IO"| MG
  C -->|"JWT + REST / Socket.IO"| MG
  P -->|"JWT + REST / Socket.IO"| MG

  MG --> MDB
  MG --> LDB
  MG --> SDC
  MG --> OUT
  OUT --> LDB
  OUT -.->|"Isolated Socket Rooms"| U
  OUT -.->|"Isolated Socket Rooms"| C
  OUT -.->|"Isolated Socket Rooms"| P

  SDC --> LG
  LG --> LDB
  LG -->|"x-gateway-token (no userKey/name/email)"| PS
  PS --> PDB

  FIX -.->|"Repeatable migration"| MDB
  FIX -.->|"Repeatable migration"| LDB
  FIX -.->|"Initial copy"| RT
  MG -->|"Erasure rewrite"| RT
```

### Core Architectural Guarantees
1. **Zero direct database access from the frontend** — Every read/write flows through authenticated Express APIs on port `5000`.
2. **Three separated logical MongoDB Atlas databases**:
   - `bharatstack_main`: Primary operational records (identity, orders, consents, token mappings).
   - `bharatstack_logs`: Independent audit chain, access logs, breach incidents, notifications, outbox, and migrated `ps6_seed_app` secondary stores.
   - `bharatstack_provider`: Isolated temporary delivery records accessed **exclusively** by `provider-service/` (port `5100`).
3. **Dual Gateways**:
   - **Main Gateway** enforces JWT authentication, RBAC, fail-closed consent checks (`HTTP 403` when withdrawn/missing, `HTTP 503` if consent DB is unreachable), and access logging.
   - **Log Gateway** mediates every outbound/inbound request to `provider-service/`, logs failures/retries in `providerCommLogs`, and blocks direct provider access to `bharatstack_main`.
4. **Data minimisation at boundary** — `provider-service/` explicitly rejects payloads containing `userKey`, `email`, `name`, `password`, or `passwordHash` (`HTTP 400 MINIMISATION_VIOLATION`).
5. **Immutable source fixtures** — Original `seed_app/` files remain read-only; migrated Atlas collections and `server/runtime_copies/` serve live operations.

---

## 2. End-to-End Workflow Diagram

```mermaid
sequenceDiagram
  autonumber
  actor User as Customer
  participant MG as Main Gateway
  participant MDB as bharatstack_main
  participant Admin as Company Admin
  participant LG as Log Gateway
  participant LDB as bharatstack_logs
  participant PS as provider-service
  participant PDB as bharatstack_provider
  actor Prov as Service Provider

  Note over User,MDB: A. Registration & Consent
  User->>MG: POST /api/auth/register
  MG->>MDB: Create user (user_xxx) + 6 consents (optional = not_given)
  MG->>LDB: Append USER_REGISTERED hash-chained auditEvent
  User->>MG: POST /api/consent/service_provider_sharing/grant
  MG->>MDB: Update consent state -> given
  MG->>LDB: Append CONSENT_GRANTED auditEvent + outbox event

  Note over User,Prov: B. Informed Order & Delivery Lifecycle
  User->>MG: POST /api/orders (with selected providerId)
  MG->>MDB: Verify order_processing consent -> save order (pending)
  MG-->>Admin: Real-time Socket.IO notification (order.created)
  Admin->>MG: PATCH /api/orders/:id/status (confirmed)
  Admin->>MG: POST /api/orders/:id/dispatch
  MG->>MDB: Verify service_provider_sharing consent + save providerToken (ptok_...)
  MG->>LG: Send minimal delivery payload (no userKey/name/email)
  LG->>PS: POST /internal/requests (x-gateway-token)
  PS->>PDB: Save temporary providerRecord
  LG->>LDB: Record providerCommLog + deliveryEvent + auditEvent
  PS-->>Prov: Delivery request appears on Dispatch Board
  Prov->>MG: Accept -> Picked Up -> Out for Delivery -> Delivered
  MG->>LG: Forward status update
  LG->>PS: Update providerRecord
  LG->>LDB: Log deliveryEvent + auditEvent
  MG->>MDB: Sync order status
  MG-->>User: Real-time status update via Socket.IO

  Note over User,PDB: C. Withdrawal & Erasure
  User->>MG: POST /api/privacy/erasure (password + confirmation)
  MG->>MDB: Anonymise user with 'X', preserve non-personal order totals
  MG->>LDB: Redact logs/analytics/exports/cache/backups (never mutate auditEvents)
  MG->>LG: Request erasure for mapped providerTokens
  LG->>PS: POST /internal/erasure
  PS->>PDB: Delete providerRecords + store erasureAcknowledgement
  PS-->>LG: Return acknowledgementId
  MG->>MG: Verify all stores -> issue PDF Erasure Certificate if 100% passed
  MG-->>User: Real-time erasure.completed + PDF download
```

---

## 3. Data Flow Diagram (DFD)

### 3.1 Operational Data Flow (What Data Moves Where)

```mermaid
flowchart LR
  subgraph Client["Frontend Layer (No DB Access)"]
    UI["User / Admin / Provider Browser"]
  end

  subgraph Core["Main Backend & Dual Gateways (Port 5000)"]
    MGW["Main Gateway\n(JWT + Consent Check)"]
    LGW["Log Gateway\n(Data Minimiser)"]
  end

  subgraph MainStore["bharatstack_main (PII Zone)"]
    UCol["users\nuserKey, name, email, phone,\naddress, city, pincode, hash"]
    OCol["orders\norderId, userKey, items,\namount, status, shipping*"]
    CCol["consents\nuserKey, purposeId, state"]
    MCol["providerMappings\nuserKey <-> ptok_... (PRIVATE)"]
  end

  subgraph LogStore["bharatstack_logs (Audit & Secondary Zone)"]
    ACol["auditEvents & anchors\nSHA-256 hash chain\n(userKey/pseudonym ONLY)"]
    XCol["accessLogs & breachIncidents\nactor, route, fields, count"]
    SCol["seed_* secondary stores\napp logs, analytics, exports,\ncache, backups"]
  end

  subgraph ExtStore["bharatstack_provider (Zero-Identity Zone)"]
    PCol["providerRecords\nptok_..., orderRef, deliveryArea,\ncity, pincode, maskedPhone"]
    KCol["providerErasureAcknowledgements\nackId, ptok_..., deletedAt"]
  end

  UI -->|"Credentials + Action Payload"| MGW
  MGW -->|"Full Profile / Orders"| UCol
  MGW -->|"Order Totals & Status"| OCol
  MGW -->|"Independent Purpose State"| CCol
  MGW -->|"Mint Token Mapping"| MCol

  MGW -->|"Data-Minimal Event"| ACol
  MGW -->|"Route & Field Access"| XCol
  MGW -->|"Analytics (if consented)"| SCol

  MCol -.->|"Token ONLY (never userKey)"| LGW
  OCol -->|"Area, Masked Phone, Summary"| LGW
  LGW -->|"HTTP + x-gateway-token"| PCol
  LGW -->|"Erasure Ack Receipt"| KCol
```

### 3.2 Erasure & Revocation Data Flow

```mermaid
flowchart LR
  Req["Erasure Request\n(provider_only or full_account)"] --> Pseudo["Mint Pseudonym\nanon_hex (HMAC + ERASURE_SALT)"]
  Pseudo --> PDel["bharatstack_provider\nDELETE providerRecords\nCREATE acknowledgement"]
  Pseudo --> MAnon["bharatstack_main\nusers PII -> 'X'\norders shipping* -> 'X'\n(KEEP order totals)\ntickets/marketing -> redacted\nconsents -> withdrawn\nrevokedSessions -> blocked"]
  Pseudo --> LRed["bharatstack_logs\nappLogs -> [REDACTED:X]\nanalytics/exports -> scrubbed\ncache -> DELETED\nbackups -> 'X'\nauditEvents -> UNMODIFIED"]
  Pseudo --> RFile["server/runtime_copies/\nRewrite JSON & log copies"]

  PDel --> Ver["Post-Erasure Verifier\nCheck all reachable stores"]
  MAnon --> Ver
  LRed --> Ver
  RFile --> Ver

  Ver -->|"All Checks Passed"| Cert["PDF Erasure Certificate\nSHA-256 hashed verification record"]
  Ver -->|"Any Store Failed"| Fail["Mark partial_failure / failed\n(NO completion certificate issued)"]
```

---

## 4. Core Workflow Summary Table

| Workflow | Trigger | Enforced Gate | Databases Touched | Output / Proof |
|---|---|---|---|---|
| **Consent Control** | Grant / Withdraw single purpose | Main Gateway (`owner-only`) | `main.consents`, `logs.auditEvents`, `logs.blockedActions` | `HTTP 403` block on withdrawn actions |
| **Order & Dispatch** | Place → Confirm → Dispatch | Main + Log Gateway (`service_provider_sharing`) | `main.orders`, `main.providerMappings`, `logs.deliveryEvents`, `provider.providerRecords` | Pseudonymous `ptok_...` on Provider Board |
| **Erasure (`provider_only`)** | Revoke Provider Sharing | Log Gateway | `provider.*`, `main.providerMappings`, `main.consents`, `logs.erasureHistory` | Provider deletion acknowledgement + PDF |
| **Erasure (`full_account`)** | Delete My Account | Main + Log Gateway (15 steps) | All 3 DBs + `server/runtime_copies/` | `'X'` anonymisation + verified PDF cert |
| **Breach Detection** | R1–R5 access anomaly | Main Gateway Access Logger | `logs.accessLogs`, `logs.breachIncidents`, `main.revokedSessions` | Session revoke + alerts + regulator draft |
| **Retention Clock** | Advance simulated clock | Background / Admin evaluator | `main.systemSettings`, `logs.retentionNotices` | Advance notice → auto-cancel or erase |
| **Audit Verification** | `GET /api/audit/verify` | Audit Engine | `logs.auditEvents`, `logs.auditAnchors` | Canonical SHA-256 + HMAC check |
