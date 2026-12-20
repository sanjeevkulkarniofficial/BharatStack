import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const PDFDocument = require('../server/node_modules/pdfkit');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_PDF = path.join(ROOT, 'docs', 'BharatStack_Full_System_Manual.pdf');

// Accurate, curated file-by-file documentation (verified against actual repository files)
const FILE_GUIDE = {
  'package.json': 'Root monorepo manifest with npm scripts (dev:server, dev:provider, dev:client, migrate, validate, seed, simulate:breach, verify:erasure, reset:demo, test, build).',
  '.env.example': 'Template listing required environment variables (MONGODB_URI, DB names, JWT_SECRET, AUDIT_SECRET, ERASURE_SALT, INTERNAL_GATEWAY_TOKEN, ports, outage toggle).',
  '.gitignore': 'Excludes node_modules, .env, dist, runtime_copies, generated_certs, editor folders, and generic logs while preserving seed_app/logs/*.log.',
  'README.md': 'Project overview, 3-DB architecture summary, quick-start setup, CLI scripts table, and links to docs/*.md.',

  // Server Config & Entry
  'server/package.json': 'Backend dependencies: express, mongoose, cors, helmet, express-rate-limit, dotenv, bcryptjs, jsonwebtoken, zod, socket.io, pdfkit.',
  'server/src/config/env.js': 'Loads root .env, exports typed config paths (SEED_APP_DIR, RUNTIME_COPIES_DIR, CERT_DIR), assertServerSecrets(), and validateMongoUriFormat().',
  'server/src/config/database.js': 'Manages two strictly separated Mongoose connections (bharatstack_main and bharatstack_logs). Never connects directly to bharatstack_provider. Sanitizes credentials in error logs.',
  'server/src/config/constants.js': 'Single source of truth for GUIDANCE_DISCLAIMER, CERTIFICATE_WORDING, ROLES, ORDER_STATUSES, 6 CONSENT_PURPOSES, PRODUCT_CATALOG, DEFAULT_RETENTION_POLICIES, DEFAULT_BREACH_RULES (R1–R5), DEFAULT_PROVIDERS, PROVIDER_TRANSPARENCY_MAP, enrichProviderDetails(), and KNOWN_LIMITATIONS.',
  'server/src/app.js': 'Express factory configuring Helmet, CORS, JSON parsing, API rate limiter, /api/health endpoint, all 11 API route modules, 404 handler, and centralized error middleware.',
  'server/src/server.js': 'HTTP + Socket.IO server entry point. Validates secrets, connects Atlas DBs, ensures audit genesis block, schedules background retention checks every 10 min, and handles graceful shutdown.',

  // Server Middleware & Utils
  'server/src/middleware/auth.js': 'authenticate() verifies JWTs, checks RevokedSession (actor-wide blocks with jti:null OR exact token jti logout revocations), logs unknown credentials for R5 breach rule. authorize() enforces RBAC. logDataAccess() records accessLogs and invokes breach evaluation.',
  'server/src/utils/crypto.js': 'canonicalJson() for deterministic sorting, sha256Hex(), hmacSha256Hex(), computeAuditBlockHash(), generatePseudonym() (HMAC+ERASURE_SALT), generateProviderToken(), normalizePhoneDigits(), generatePhoneVariants() matching all seed_app formats, redactPiiText(), and maskPhone().',
  'server/src/utils/errors.js': 'AppError class, asyncHandler() wrapper, and errorMiddleware() translating ZodError (400), duplicate key (409), and internal errors cleanly.',
  'server/src/utils/validators.js': 'Zod validation schemas: registerSchema, loginSchema, createOrderSchema (with optional providerId), updateOrderStatusSchema, consentActionSchema, erasureRequestSchema, providerRejectSchema, providerStatusSchema, containIncidentSchema, retentionPolicyUpdateSchema, advanceClockSchema, breachThresholdsSchema.',

  // Server Models
  'server/src/models/mainModels.js': 'Mongoose schemas bound exclusively to bharatstack_main: User, Order, Ticket, Consent (unique userKey+purposeId), ConsentHistory, MarketingList, ErasureRequest, ProviderMapping (private), ProviderRegistry, SystemSetting, RevokedSession.',
  'server/src/models/logModels.js': 'Mongoose schemas bound exclusively to bharatstack_logs: AuditEvent, AuditCounter, AuditAnchor, AccessLog, ErasureHistory, BreachIncident, DeliveryEvent, ProviderCommLog, Notification, EventOutbox, RetentionNotice, BlockedAction, plus migrated seed_* collections.',

  // Server Services
  'server/src/services/audit/auditEngine.js': 'SHA-256 tamper-evident audit chain. ensureGenesisBlock(), serialized appendAuditEvent() with atomic AuditCounter, strips PII keys, writes periodic AuditAnchor blocks, and verifyAuditChainRecords() / verifyAuditChain() verifying links, hashes, HMAC signatures, and anchors.',
  'server/src/services/breach/breachEngine.js': 'Configurable anomaly detection (R1–R5) against real accessLogs. calculateZScore(), evaluateAccessForBreach(), containBreachIncident() (revoke_session / block_actor / resolve), and sendAffectedUserAlerts() with plain-language notices and GUIDANCE ONLY regulator drafts.',
  'server/src/services/consent/consentEngine.js': 'evaluateConsentDecision(), initializeUserConsents() (optional purposes default to not_given), getUserConsentsEnriched(), fail-closed assertConsentGranted() (HTTP 403/503 + blockedActions log), and owner-only updateConsentState() with marketing suppression & provider revocation side effects.',
  'server/src/services/delivery/deliveryComponent.js': 'Service Delivery Component. Mints random non-reversible providerToken, records private providerMapping, builds minimumRequiredDeliveryData (masked phone only), calls Log Gateway, updates order ack status, and emits real-time events.',
  'server/src/services/erasure/certificateService.js': 'Uses pdfkit to generate downloadable SHA-256-hashed PDF Erasure Operation Verification Records with required wording. Refuses to emit a completion certificate unless verification passed.',
  'server/src/services/erasure/erasureEngine.js': 'Complete 15-step idempotent cross-storage erasure engine (provider_only and full_account). Deletes provider records via Log Gateway, anonymises main DB with "X", preserves non-personal order totals, redacts mixed-format PII in log collections & runtime copies, runs verification checks, and generates PDF certificate only when all checks pass.',
  'server/src/services/gateway/logGateway.js': 'Sole authorized HTTP bridge to provider-service/ using x-gateway-token. Logs every call/failure/retry in providerCommLogs. Supports SIMULATE_PROVIDER_OUTAGE=true for honest failure-retry demos.',
  'server/src/services/gateway/mainGateway.js': 'Centralized Main Gateway protected operations: sendMarketingSmsViaGateway(), sendReceiptEmailViaGateway(), and recordAnalyticsEventViaGateway(), each enforcing server-side consent.',
  'server/src/services/lineage/lineageService.js': 'buildUserLineage() maps a user across bharatstack_main, bharatstack_logs, migrated seed stores, server/runtime_copies/, immutable seed_app/, and bharatstack_provider (via Log Gateway) and builds the SVG graph payload.',
  'server/src/services/notifications/notificationService.js': 'Persists notifications in bharatstack_logs.notifications and dispatches them live via eventOutbox to isolated Socket.IO rooms.',
  'server/src/services/outbox/eventOutbox.js': 'Transactional outbox writer: persists event in eventOutbox first, then emits via Socket.IO room with retry flush every 5s.',
  'server/src/services/retention/retentionEngine.js': 'Configurable example retention policies, simulated clock offset (advance/reset), idempotent advance notices, auto-cancellation on renewed user activity, and execution of eligible retention erasures.',
  'server/src/sockets/socketServer.js': 'Authenticated Socket.IO server isolating rooms by role and ownership (user:<userKey>, provider:<providerId>, role:company_admin, role:support).',

  // Server Routes
  'server/src/routes/authRoutes.js': 'POST /register (generates userKey, bcrypt hash, initializes consents), POST /login (JWT + revoked check + audit), POST /logout (jti revocation), GET /me.',
  'server/src/routes/userRoutes.js': 'GET /catalog, GET /providers (active providers with transparency metadata), GET /me (overview stats), GET/PATCH notifications, GET / (staff directory with access logging), GET /:userKey (detail view).',
  'server/src/routes/orderRoutes.js': 'POST / (enforces order_processing consent, saves preferred providerId), GET / (enriched with providerDetails), GET /:orderId (plus seed compatibility for user_*), PATCH /:orderId/status, POST /:orderId/dispatch.',
  'server/src/routes/consentRoutes.js': 'GET /purposes, GET /me, GET /history, POST /:purposeId/grant, POST /:purposeId/withdraw (auto-triggers provider_only revocation on service_provider_sharing).',
  'server/src/routes/privacyRoutes.js': 'GET /my-data, GET /lineage, POST /erasure (password-confirmed), GET /erasure, GET /certificates, GET /certificates/:id/download (PDF stream).',
  'server/src/routes/gatewayCompatRoutes.js': 'Seed-app compatibility adapter: POST /marketing/send/:id, POST /receipts/email, POST /analytics/events, POST /provider/share, GET /admin/export?table=users|orders|tickets (logs R2 breach check).',
  'server/src/routes/providerRoutes.js': 'Provider-isolated routes routed through Log Gateway: GET /requests, GET /acknowledgements, GET /history, POST /requests/:id/accept, POST /requests/:id/reject, PATCH /requests/:id/status, POST /erasure.',
  'server/src/routes/companyRoutes.js': 'Company Admin/Support endpoints: GET /overview (live aggregations), /consents, /erasures, /incidents, /access-logs, /audit, /lineage, /providers, /orders, /settings.',
  'server/src/routes/breachRoutes.js': 'GET/PATCH /thresholds, GET /incidents, GET /incidents/:id, POST /incidents/:id/contain, POST /incidents/:id/alerts, GET /incidents/:id/report, POST /simulate (bulk_read / export under staff_sim_tester).',
  'server/src/routes/retentionRoutes.js': 'GET /policies, PATCH /policies/:id, GET /notices, POST /clock/advance, POST /clock/reset, POST /evaluate, POST /notices/:id/execute.',
  'server/src/routes/auditRoutes.js': 'GET /events, GET /verify (live SHA-256 chain & anchor check), GET /anchors.',

  // Isolated Provider Service
  'provider-service/package.json': 'Isolated microservice dependencies: express, mongoose, cors, helmet, dotenv, zod, jsonwebtoken.',
  'provider-service/src/models/providerModels.js': 'Schemas strictly bound to bharatstack_provider: ProviderRecord (providerToken, orderReference, minimumRequiredDeliveryData, deliveryStatus, expiresAt) and ProviderErasureAck.',
  'provider-service/src/server.js': 'Standalone Express server (port 5100). Enforces x-gateway-token with timingSafeEqual, rejects forbidden identity fields (userKey, name, email, passwordHash), handles /internal/requests, accept/reject/status, /internal/erasure, /internal/acknowledgements, and /internal/health.',

  // Client Core
  'client/package.json': 'React 18, Vite 6, React Router 6, Axios, Tailwind CSS 3, Recharts, Socket.IO Client, Lucide Icons.',
  'client/index.html': 'Plain white HTML shell loading /src/main.jsx.',
  'client/vite.config.js': 'Vite dev server (port 5173) proxying /api and /socket.io to http://localhost:5000.',
  'client/tailwind.config.js': 'Tailwind theme configuration with custom colors, shadows, and font stacks.',
  'client/postcss.config.js': 'PostCSS pipeline running Tailwind CSS and Autoprefixer.',
  'client/src/index.css': 'Plain white (#ffffff) light-theme stylesheet, crisp white cards, high-contrast typography overrides, animated SVG flow dash, and print media styling.',
  'client/src/main.jsx': 'React root mount rendering <App />.',
  'client/src/App.jsx': 'Full React Router tree with role-protected routes for /user/*, /company/*, and /provider/* plus sidebar navigation definitions.',
  'client/src/services/api.js': 'Axios instance attaching Bearer JWT, handling SESSION_REVOKED broadcasts, and extractErrorMessage() helper.',
  'client/src/context/AuthContext.jsx': 'Global authentication state (login, register, logout, refreshMe, toast alerts) synced with localStorage JWT.',
  'client/src/context/SocketContext.jsx': 'Authenticated Socket.IO client receiving role-isolated real-time events (platform:event) with toast alerts and live sync status.',
  'client/src/layouts/DashboardLayout.jsx': 'Responsive shell layout with sidebar, role badge, search box, live sync pulse, persisted notification bell popover, profile card, logout, and guidance disclaimer.',
  'client/src/components/UI.jsx': 'Reusable UI kit: GlassCard, StatCard, StatusBadge, LivePulseBadge, DisclaimerBar, LoadingState, EmptyState, ErrorBanner, PageHeader, ConfirmModal.',
  'client/src/components/LineageGraph.jsx': 'Interactive SVG architecture & data-lineage diagram showing record counts and animated flow beams across User → Gateways → Main DB → Log DB → Runtime Copies → Provider DB.',

  // Client Pages
  'client/src/pages/auth/LoginPage.jsx': 'Split login screen with live Atlas/Provider health badges, show/hide password toggle, and Quick-Fill buttons for synthetic identities.',
  'client/src/pages/auth/RegisterPage.jsx': 'Customer registration form validating all fields and explaining unbundled consent defaults (optional purposes start not_given).',
  'client/src/pages/user/UserOverview.jsx': 'Live customer stats, recent orders, account identity summary, privacy activity, and latest notifications.',
  'client/src/pages/user/UserOrders.jsx': 'Place Order with Service Provider dropdown + live Data-Sharing Transparency Card (hub, routing path, shared vs never-shared fields, masked phone preview, consent status) + Live Order History with provider & token column.',
  'client/src/pages/user/UserConsent.jsx': '6 independent consent purpose cards with equal-ease Grant/Withdraw buttons plus live Main Gateway test buttons (Marketing SMS, Analytics, Receipt Email) proving HTTP 403 blocking.',
  'client/src/pages/user/UserPrivacyData.jsx': 'Live customer LineageGraph, exact storage inventory table, and documented limitations.',
  'client/src/pages/user/UserDeleteData.jsx': 'Separate cards for Revoke Provider Sharing vs Full Account Erasure with pre-erasure scope preview, password confirmation modal, per-store results, and PDF certificate download.',
  'client/src/pages/user/UserCertificates.jsx': 'Lists issued erasure certificates with SHA-256 hash and PDF download button.',
  'client/src/pages/user/UserNotifications.jsx': 'Full persisted notification inbox with individual and bulk mark-read actions.',
  'client/src/pages/company/CompanyOverview.jsx': '8 live KPI cards, 3-DB health bar, Recharts Consent-by-Purpose stacked bar chart & Order Lifecycle donut chart, recent audits, and incidents.',
  'client/src/pages/company/CompanyUsers.jsx': 'Paginated searchable customer directory (logs real access for breach detection), read-only user detail inspector, and direct Lineage link.',
  'client/src/pages/company/CompanyOrders.jsx': 'Live orders table showing selected provider, Confirm/Reject/Dispatch actions (routed via Log Gateway), and delivery transition log.',
  'client/src/pages/company/CompanyConsents.jsx': 'Filterable live consent monitoring paired with Main Gateway Blocked Actions log.',
  'client/src/pages/company/CompanyLineage.jsx': 'Search any userKey (default user_402) to inspect interactive LineageGraph and all storage layers.',
  'client/src/pages/company/CompanyErasures.jsx': 'All erasure requests with per-store verification badges and PDF certificate download.',
  'client/src/pages/company/CompanyRetention.jsx': 'Edit example retention policies, advance/reset simulated clock, generate notices, and execute eligible erasures.',
  'client/src/pages/company/CompanyBreaches.jsx': 'Controlled Bulk Read (R1) & Export (R2) simulators, session revocation containment, plain-language user alerts, and printable Regulator Report Draft.',
  'client/src/pages/company/CompanyAudit.jsx': 'SHA-256 audit chain explorer with one-click live cryptographic verification.',
  'client/src/pages/company/CompanyProviders.jsx': 'Registered providers, active token mapping count, Log Gateway communication logs, failed/queued retries, and erasure acknowledgements.',
  'client/src/pages/company/CompanySettings.jsx': '3-DB health, breach threshold editor (R1–R5), seed migration summary, and documented limitations.',
  'client/src/pages/provider/ProviderRequests.jsx': 'Isolated Dispatch Board showing pseudonymous tokens, masked phone, minimal delivery area, Accept/Reject/Picked Up/Out for Delivery/Delivered actions, and erasure acknowledgement.',
  'client/src/pages/provider/ProviderHistory.jsx': 'Provider delivery transition history and erasure acknowledgement receipts.',

  // Scripts & Tests
  'scripts/migrateSeed.js': 'Repeatable idempotent migration using Node 24 built-in node:sqlite. Imports all seed_app records into Atlas, copies working files to server/runtime_copies/, and supports --dry-run.',
  'scripts/validateMigration.js': 'Verifies all migrated MongoDB Atlas counts against exact seed_app benchmarks and confirms judging user user_402.',
  'scripts/seedDemo.js': 'Seeds synthetic company_admin, support, provider (SwiftShip & Deccan), and user_retention_demo accounts.',
  'scripts/simulateBreach.js': 'CLI helper running real bulk-read or export breach simulation against accessLogs.',
  'scripts/verifyErasure.js': 'CLI lineage & erasure verifier for any userKey (default user_402).',
  'scripts/resetDemo.js': 'Safely removes generated runtime_copies and certs without touching original seed_app/.',
  'tests/unit/core.test.js': '8 automated node:test unit tests covering canonical JSON, phone format variants, PII redaction, pseudonym isolation, audit chain & tampering detection, consent blocking, breach Z-score, and Zod schemas.',

  // Seed App Fixtures & Docs
  'seed_app/README.txt': 'Original CodeBharat PS-6 synthetic dataset overview and rules.',
  'seed_app/seed.py': 'Original Python generator building 500 synthetic users (user_402 Ananya Kulkarni), 1,037 orders, 191 tickets, 361 marketing entries, logs, and JSON files.',
  'seed_app/app.py': 'Original Python HTTP seed app (no auth, no consent checks) preserved unmodified as reference.',
  'seed_app/shop.db': 'Original SQLite database containing users, orders, tickets, and marketing_list tables.',
  'docs/ARCHITECTURE.md': 'System Architecture, Workflow Sequence, and Data Flow Mermaid diagrams.',
  'docs/DATABASE.md': 'Complete schema reference for all 3 logical MongoDB Atlas databases.',
  'docs/API.md': 'Full REST API endpoint reference grouped by module.',
  'docs/ERASURE.md': 'Provider-only and 15-step full account erasure workflow documentation.',
  'docs/SECURITY.md': 'Authentication, RBAC, isolation, fail-closed, and hash-chain security controls.',
  'docs/LIMITATIONS.md': 'Honest disclosure of third-party, offline backup, hash-chain, and legal guidance limitations.',
  'docs/DEMO_SCRIPT.md': 'Step-by-step script for all 5 judging demos using user_402.',
  'docs/ASSUMPTIONS.md': 'Implementation assumptions and architectural decisions.',
  'docs/info.ipynb': 'Project notes / notebook inside docs/.',
};

function scanFiles(dir, relBase = '') {
  const ignore = new Set(['node_modules', '.git', 'dist', 'runtime_copies', 'generated_certs']);
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (ignore.has(entry.name)) continue;
    if (entry.name === '.env' || entry.name === 'package-lock.json') continue;
    if (entry.name.endsWith('.pdf')) continue;
    const full = path.join(dir, entry.name);
    const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(...scanFiles(full, rel));
    } else {
      let lines = 0;
      const isText = /\.(js|jsx|json|md|css|html|py|txt|log|example|ipynb)$/i.test(entry.name) || entry.name === '.gitignore';
      if (isText) {
        try {
          lines = fs.readFileSync(full, 'utf8').split(/\r?\n/).length;
        } catch (_e) {
          lines = 0;
        }
      }
      const stat = fs.statSync(full);
      results.push({ path: rel, lines, bytes: stat.size });
    }
  }
  return results;
}

function getDescription(relPath) {
  if (FILE_GUIDE[relPath]) return FILE_GUIDE[relPath];
  if (relPath.startsWith('seed_app/data/analytics/')) return 'Original monthly synthetic analytics event JSON fixture (40 events/month with phone_hash_hint variants).';
  if (relPath.startsWith('seed_app/data/backups/')) return 'Original full 500-user JSON backup fixture (immutable benchmark copy).';
  if (relPath.startsWith('seed_app/data/cache/')) return 'Original session cache JSON fixture containing 81 cached user sessions.';
  if (relPath.startsWith('seed_app/data/exports/')) return 'Original orders export JSON fixture containing 1,037 exported order records.';
  if (relPath === 'seed_app/logs/app.log') return 'Original flat application log (1,289 lines) with mixed-format PII in free text.';
  if (relPath === 'seed_app/logs/access.log') return 'Original staff access log (300 lines) for historical read auditing.';
  return 'Project source/configuration file.';
}

const allFiles = scanFiles(ROOT);
const totalLines = allFiles.reduce((a, f) => a + f.lines, 0);

const doc = new PDFDocument({
  size: 'A4',
  margin: 46,
  bufferPages: true,
  info: {
    Title: 'BharatStack Consent Platform — Full System Manual',
    Author: 'Team BharatStack (CB26-050)',
    Subject: 'Complete file-by-file, code, architecture, and feature manual for CodeBharat 2026 PS-6',
  },
});

const stream = fs.createWriteStream(OUT_PDF);
doc.pipe(stream);

// Styling helpers
const C = {
  navy: '#0B132B',
  cyan: '#0284C7',
  indigo: '#4F46E5',
  emerald: '#059669',
  amber: '#D97706',
  rose: '#E11D48',
  text: '#0F172A',
  muted: '#475569',
  light: '#64748B',
  border: '#CBD5E1',
  panel: '#F8FAFC',
};

function ensureSpace(needed = 60) {
  if (doc.y + needed > doc.page.height - 62) {
    doc.addPage();
    doc.y = 52;
  }
}

function sectionTitle(num, title, subtitle) {
  ensureSpace(70);
  doc.moveDown(0.6);
  doc.fillColor(C.cyan).fontSize(9).font('Helvetica-Bold').text(`SECTION ${num}`);
  doc.fillColor(C.navy).fontSize(16).font('Helvetica-Bold').text(title);
  if (subtitle) {
    doc.fillColor(C.muted).fontSize(9).font('Helvetica').text(subtitle);
  }
  doc.moveTo(46, doc.y + 5).lineTo(doc.page.width - 46, doc.y + 5).strokeColor(C.cyan).lineWidth(1.5).stroke();
  doc.y += 14;
}

function subTitle(text) {
  ensureSpace(34);
  doc.moveDown(0.4);
  doc.fillColor(C.navy).fontSize(11).font('Helvetica-Bold').text(text);
  doc.moveDown(0.2);
}

function para(text, size = 9) {
  ensureSpace(22);
  doc.fillColor(C.text).fontSize(size).font('Helvetica').text(text, { lineGap: 2.2 });
  doc.moveDown(0.3);
}

function bullet(label, text) {
  ensureSpace(20);
  doc.fillColor(C.navy).fontSize(8.8).font('Helvetica-Bold').text(`• ${label}: `, { continued: true });
  doc.fillColor(C.text).font('Helvetica').text(text, { lineGap: 1.8 });
}

// ============================================================================
// COVER PAGE
// ============================================================================
doc.rect(0, 0, doc.page.width, 280).fill(C.navy);
doc.fillColor('#22D3EE').fontSize(10).font('Helvetica-Bold').text('TEAM BHARATSTACK (CB26-050)  ·  CODEBHARAT 2026  ·  PROBLEM STATEMENT 6', 46, 56);
doc.fillColor('#FFFFFF').fontSize(28).font('Helvetica-Bold').text('BharatStack Consent Platform', 46, 92);
doc.fillColor('#CBD5E1').fontSize(14).font('Helvetica').text('The Consent Paradox: When Every Click Says Yes', 46, 130);
doc.fillColor('#94A3B8').fontSize(11).font('Helvetica').text('Complete System, Architecture, Feature & File-by-File Code Manual', 46, 160);

doc.roundedRect(46, 204, doc.page.width - 92, 46, 8).fill('#152244');
doc.fillColor('#E2E8F0').fontSize(8.8).font('Helvetica-Bold').text(
  `Scanned Repository: ${allFiles.length} files   |   ${totalLines.toLocaleString()} lines of text/code   |   3 Logical Atlas DBs   |   Dual Gateways`,
  56,
  222,
  { width: doc.page.width - 112, align: 'center' }
);

doc.y = 320;
doc.fillColor(C.navy).fontSize(13).font('Helvetica-Bold').text('Table of Contents');
doc.moveDown(0.4);
[
  '1. System Architecture & Dual-Gateway Design',
  '2. Complete Features & End-to-End Workflows',
  '3. Three-Database Schema Reference (Main, Logs, Provider)',
  '4. Complete REST API Endpoint Reference',
  '5. File-by-File Code Guide (Every Source File Explained)',
  '6. Setup, CLI Scripts, Testing, Demo Accounts & Limitations',
].forEach((line) => {
  doc.fillColor(C.text).fontSize(10).font('Helvetica').text(line, { indent: 12, lineGap: 4 });
});

doc.moveDown(1.5);
const discY = doc.y;
doc.roundedRect(46, discY, doc.page.width - 92, 54, 6).fillAndStroke('#F1F5F9', C.border);
doc.fillColor(C.navy).fontSize(8.5).font('Helvetica-Bold').text('MANDATORY GUIDANCE DISCLAIMER', 58, discY + 10);
doc.fillColor(C.muted).fontSize(8.2).font('Helvetica').text(
  'Guidance only. This output helps your team act on privacy duties. It is not legal advice and does not state that any organisation is legally compliant. All personal records in this project are synthetic.',
  58,
  discY + 23,
  { width: doc.page.width - 116 }
);

doc.fillColor(C.light).fontSize(8.5).font('Helvetica').text(
  `Generated: ${new Date().toISOString()}   |   Repository: https://github.com/sanjeevkulkarniofficial/BharatStack`,
  46,
  doc.page.height - 80,
  { align: 'center', width: doc.page.width - 92 }
);

// ============================================================================
// SECTION 1: SYSTEM ARCHITECTURE
// ============================================================================
doc.addPage();
sectionTitle(1, 'System Architecture & Dual-Gateway Design', 'Strict isolation across Main DB, Log DB, and Service Provider DB.');

para(
  'The platform extends Team BharatStack’s handwritten dual-gateway architecture into a production-structured MERN + Socket.IO system integrating the supplied CodeBharat PS-6 synthetic seed application (500 users, judging user user_402 — Ananya Kulkarni).'
);

const boxes = [
  ['Frontend Portals (client/, port 5173)', 'React 18 + Vite + Tailwind (plain white theme) + Recharts + Socket.IO Client. Separate layouts for Customer (/user), Company Admin/Support (/company), and Service Provider (/provider). ZERO direct DB access.'],
  ['Main Gateway (server/, port 5000)', 'Express + Mongoose API enforcing JWT authentication, RBAC, fail-closed server-side consent checks (HTTP 403 on withdrawn/missing; HTTP 503 if DB unreachable), rate limiting, Helmet, and access logging.'],
  ['Log Gateway (logGateway.js)', 'Sole authorized bridge between Main Backend and isolated provider-service/. Records every outbound/inbound call, failure, retry queue, and erasure acknowledgement in bharatstack_logs.providerCommLogs.'],
  ['Service Delivery Component', 'Mints random non-reversible providerToken (ptok_...), keeps private mapping in bharatstack_main.providerMappings, and sends only masked phone, delivery area, city/pincode, and package summary.'],
  ['Isolated Provider Service (provider-service/, port 5100)', 'Separate Express + Mongoose microservice connected ONLY to bharatstack_provider. Protected by x-gateway-token (timingSafeEqual) and explicitly rejects forbidden PII keys (userKey, name, email, passwordHash).'],
  ['Transactional Outbox & Socket.IO', 'Persists real-time events to bharatstack_logs.eventOutbox first, then dispatches to isolated rooms: user:<userKey>, provider:<providerId>, role:company_admin, role:support.'],
];

for (const [title, desc] of boxes) {
  ensureSpace(48);
  const y = doc.y;
  doc.roundedRect(46, y, doc.page.width - 92, 40, 5).fillAndStroke(C.panel, C.border);
  doc.fillColor(C.indigo).fontSize(9).font('Helvetica-Bold').text(title, 56, y + 7);
  doc.fillColor(C.text).fontSize(8).font('Helvetica').text(desc, 56, y + 20, { width: doc.page.width - 112 });
  doc.y = y + 46;
}

// ============================================================================
// SECTION 2: ALL FEATURES & END-TO-END WORKFLOWS
// ============================================================================
sectionTitle(2, 'Complete Features & End-to-End Workflows', 'Every advertised button, toggle, gateway rule, and automated engine.');

subTitle('2.1 Authentication, Sessions & Role-Based Access');
bullet('Registration', 'Creates unique userKey (user_501+), hashes password with bcryptjs (cost 10), creates 6 independent consents (optional = not_given), appends USER_REGISTERED audit block, and persists welcome notification.');
bullet('Login & Revocation', 'Issues 12-hour JWT with unique jti. Logout revokes only that jti; breach containment and full erasure insert actor-wide blocks (jti: null) so users cannot re-login while blocked.');
bullet('Role Separation', 'customer, company_admin, support, and provider roles strictly enforced server-side and in Socket.IO rooms.');

subTitle('2.2 Purpose-Specific Consent Engine (6 Independent Purposes)');
bullet('Purposes', 'order_processing (required), order_updates (required), marketing_sms (optional), marketing_email (optional), analytics (optional), service_provider_sharing (optional).');
bullet('Equal-Ease Control', 'No bundled "I agree" checkbox. Grant and Withdraw buttons are equally accessible; admins cannot grant consent on behalf of customers.');
bullet('Server-Side Blocking', 'Main Gateway blocks POST /api/orders, /api/marketing/send/:id, /api/receipts/email, /api/analytics/events, and /api/provider/share with HTTP 403 and logs every attempt to bharatstack_logs.blockedActions.');
bullet('Live Side Effects', 'Withdrawing marketing_sms suppresses marketingList; withdrawing service_provider_sharing automatically runs provider_only revocation.');

subTitle('2.3 Informed Order Placement & Service Provider Transparency');
bullet('Pre-Order Disclosure', 'Before placing an order, customers choose a delivery partner (SwiftShip or Deccan Express) and see hub region, storage DB, exact routing path, shared vs. never-shared fields, masked phone preview, retention window, and live service_provider_sharing consent badge.');
bullet('Order Lifecycle', 'Customer places order (pending) → Company Admin clicks Confirm (confirmed) → Admin clicks Dispatch (verifies consent, mints ptok_..., calls Log Gateway) → Provider updates Accept / Picked Up / Out for Delivery / Delivered with live Socket.IO sync.');

subTitle('2.4 Cross-Storage Erasure & PDF Verification Certificates');
bullet('Option A (provider_only)', 'Deletes providerRecords via Log Gateway, creates providerErasureAcknowledgements receipt, revokes tokens in providerMappings, withdraws service_provider_sharing, keeps main customer account active.');
bullet('Option B (full_account)', '15-step idempotent workflow requiring current password & confirmation checkbox: mints irreversible HMAC pseudonym (anon_<hex>), replaces main user PII with "X", revokes credentials, redacts shipping PII in orders while preserving order totals & referential integrity, redacts tickets/marketing/logs/analytics/exports/backups, deletes session cache, rewrites server/runtime_copies/, deletes provider records, verifies all stores, and never edits historical auditEvents.');
bullet('Verification Certificates', 'Generates downloadable SHA-256-hashed PDF verification record ONLY if all checks succeed. Partial failures refuse completion certificates and list exact failed locations.');

subTitle('2.5 SHA-256 Tamper-Evident Audit Chain');
bullet('Mechanism', 'Deterministic canonical JSON serialization → SHA-256(previousHash + block) → HMAC-SHA256 signature. Atomic auditCounters prevent concurrent chain forks. Separate auditAnchors provide independent checkpoints.');
bullet('Verification', 'GET /api/audit/verify validates sequence continuity, links, hashes, HMAC signatures, and anchors. Honest disclosure: tamper-evident, not impossible to tamper with.');

subTitle('2.6 Breach Detection (R1–R5), Containment & Reporting');
bullet('Rules', 'R1: ≥25 distinct users read in 60s. R2: Export ≥50 records. R3: Records/min ≥3σ above rolling baseline and ≥15 rows. R4: Off-hours staff access above threshold. R5: Unknown credential accesses ≥10 distinct users.');
bullet('Response', 'Creates incident from real accessLogs (never fabricates users/fields), revokes sessions/actors, sends plain-language notifications, and generates printable regulator drafts marked "GUIDANCE ONLY – HUMAN REVIEW REQUIRED".');
bullet('Safe Simulation', 'Company Breach Monitor provides R1/R2 demo buttons running under synthetic staff_sim_tester so admins do not accidentally lock themselves out.');

subTitle('2.7 Retention Engine & Simulated Clock');
bullet('Example Policies', 'Inactive account (1095d), support tickets (365d), analytics (180d), advance notice (48h) — editable for demo, clearly labeled as examples requiring human review.');
bullet('Simulated Clock', 'Persists time offset in systemSettings so judges can advance time, generate idempotent advance notices, test auto-cancellation on renewed user activity, and execute eligible erasures.');

// ============================================================================
// SECTION 3: DATABASE SCHEMA REFERENCE
// ============================================================================
sectionTitle(3, 'Three-Database Schema Reference', 'Single MongoDB Atlas cluster, three isolated logical databases.');

const dbs = [
  ['bharatstack_main (Primary Operational DB)', [
    'users — userKey*, name, email*, phone, dateOfBirth, address, city, pincode, passwordHash, role, providerId, accountStatus, isAnonymised, pseudonym, lastActivityAt',
    'orders — orderId*, userKey, pseudonym, items[], amount, status, shippingAddress, shippingPhone, assignedProviderId, providerToken, providerAckStatus, personalFieldsRedacted',
    'tickets — ticketId*, userKey, pseudonym, subject, message, status, personalFieldsRedacted',
    'consents — userKey + purposeId* (unique), purposeName, state (given|withdrawn|not_given), grantedAt, withdrawnAt, version',
    'consentHistory — userKey, purposeId, previousState, newState, actorId, reason, timestamp',
    'marketingList — email + segment*, name, phone, userKey, status (active|suppressed|erased)',
    'erasureRequests — requestId*, userKey, pseudonym, requestType, trigger, status, preErasureInventory, storeResults[], verificationResults, failedLocations[], certificateId, certificateHash',
    'providerMappings (PRIVATE) — userKey, providerToken*, providerId, orderId, status, revokedAt',
    'providers — providerId*, name, serviceType, status',
    'systemSettings — key*, value, description, updatedBy',
    'revokedSessions — jti, actorId, reason, revokedBy, active, expiresAt',
  ]],
  ['bharatstack_logs (Independent Audit, Logs & Migrated Secondary Stores)', [
    'auditEvents — index*, eventId*, eventType, actorId, actorRole, subjectRef, purposeId, action, timestamp, payload, previousHash, currentHash*, signature',
    'auditAnchors — blockIndex*, chainHead, timestamp   |   auditCounters — _id, seq, lastHash',
    'accessLogs — actorId, actorRole, route, method, timestamp, recordCount, affectedUserKeys[], exposedFields[], exportOperation, responseStatus, isUnknownCredential',
    'erasureHistory — requestId, pseudonym, store, operation, recordsAffected, fieldsAffected[], verification, details, timestamp',
    'breachIncidents — incidentId*, actorId, severity, rulesTriggered[], affectedUsers[], exposedFields[], recordCount, accessWindow, status, containmentDetails, regulatorDraft',
    'deliveryEvents, providerCommLogs, notifications, eventOutbox, retentionNotices, blockedActions',
    'Migrated seed_app stores — seedAppLogs (1,289), seedAccessLogs (300), seedAnalyticsEvents (440), seedExportRecords (1,037), seedCacheRecords (81), seedBackupRecords (500)',
  ]],
  ['bharatstack_provider (Zero-Identity Isolated DB)', [
    'providerRecords — requestId*, providerId, providerToken, orderReference, minimumRequiredDeliveryData {deliveryArea, city, pincode, maskedPhone, packageSummary}, deliveryStatus, statusHistory[], expiresAt',
    'providerErasureAcknowledgements — acknowledgementId*, providerToken, providerId, deletionStatus, recordsDeleted, deletedAt',
  ]],
];

for (const [heading, items] of dbs) {
  subTitle(heading);
  for (const item of items) {
    ensureSpace(16);
    doc.fillColor(C.text).fontSize(8.2).font('Helvetica').text(`• ${item}`, { indent: 8, lineGap: 1.5 });
  }
}

// ============================================================================
// SECTION 4: API ENDPOINT REFERENCE
// ============================================================================
sectionTitle(4, 'Complete REST API Endpoint Reference', 'All routes exposed by server/ (port 5000) and provider-service/ (port 5100).');

const apiGroups = [
  ['Health', 'GET /api/health'],
  ['Authentication', 'POST /api/auth/register · POST /api/auth/login · POST /api/auth/logout · GET /api/auth/me'],
  ['Users & Catalog', 'GET /api/users/catalog · GET /api/users/providers · GET /api/users/me · GET /api/users · GET /api/users/:userKey · GET /api/users/me/notifications · PATCH /api/users/me/notifications/:id/read · PATCH /api/users/me/notifications/read-all'],
  ['Orders', 'POST /api/orders · GET /api/orders · GET /api/orders/:orderId · PATCH /api/orders/:orderId/status · POST /api/orders/:orderId/dispatch'],
  ['Consent', 'GET /api/consent/purposes · GET /api/consent/me · GET /api/consent/history · POST /api/consent/:purposeId/grant · POST /api/consent/:purposeId/withdraw'],
  ['Privacy & Erasure', 'GET /api/privacy/my-data · GET /api/privacy/lineage · POST /api/privacy/erasure · GET /api/privacy/erasure · GET /api/privacy/certificates · GET /api/privacy/certificates/:id/download'],
  ['Main Gateway Compat', 'POST /api/marketing/send/:id · POST /api/receipts/email · POST /api/analytics/events · POST /api/provider/share · GET /api/admin/export?table=users|orders|tickets'],
  ['Provider (Log GW)', 'GET /api/provider/requests · GET /api/provider/acknowledgements · GET /api/provider/history · POST /api/provider/requests/:id/accept · POST /api/provider/requests/:id/reject · PATCH /api/provider/requests/:id/status · POST /api/provider/erasure'],
  ['Company Admin', 'GET /api/company/overview · /consents · /erasures · /incidents · /access-logs · /audit · /lineage · /providers · /orders · /settings'],
  ['Breach Engine', 'GET/PATCH /api/breach/thresholds · GET /api/breach/incidents · GET /api/breach/incidents/:id · POST /api/breach/incidents/:id/contain · POST /api/breach/incidents/:id/alerts · GET /api/breach/incidents/:id/report · POST /api/breach/simulate'],
  ['Retention Engine', 'GET /api/retention/policies · PATCH /api/retention/policies/:id · GET /api/retention/notices · POST /api/retention/clock/advance · POST /api/retention/clock/reset · POST /api/retention/evaluate · POST /api/retention/notices/:id/execute'],
  ['Audit Chain', 'GET /api/audit/events · GET /api/audit/verify · GET /api/audit/anchors'],
  ['provider-service (Internal)', 'GET /internal/health · GET /internal/requests · GET /internal/stats · GET /internal/records/by-tokens · POST /internal/requests · POST /internal/requests/:id/accept · POST /internal/requests/:id/reject · PATCH /internal/requests/:id/status · POST /internal/erasure · GET /internal/acknowledgements'],
];

for (const [grp, endpoints] of apiGroups) {
  ensureSpace(24);
  doc.fillColor(C.indigo).fontSize(8.5).font('Helvetica-Bold').text(`${grp}: `, { continued: true });
  doc.fillColor(C.text).fontSize(8).font('Helvetica').text(endpoints, { lineGap: 1.6 });
  doc.moveDown(0.15);
}

// ============================================================================
// SECTION 5: COMPLETE FILE-BY-FILE CODE GUIDE
// ============================================================================
doc.addPage();
sectionTitle(5, 'Complete File-by-File Code Guide', `Every tracked file in bharatstack-consent-platform/ (${allFiles.length} files, ${totalLines.toLocaleString()} lines).`);

const groups = [
  ['Root & Configuration', (p) => !p.includes('/')],
  ['Backend — Server (server/)', (p) => p.startsWith('server/')],
  ['Isolated Provider Service (provider-service/)', (p) => p.startsWith('provider-service/')],
  ['Frontend — React + Vite (client/)', (p) => p.startsWith('client/')],
  ['Scripts & Automated Tests (scripts/, tests/)', (p) => p.startsWith('scripts/') || p.startsWith('tests/')],
  ['Original PS-6 Seed Fixtures (seed_app/)', (p) => p.startsWith('seed_app/')],
  ['Documentation (docs/)', (p) => p.startsWith('docs/')],
];

for (const [groupLabel, pred] of groups) {
  const list = allFiles.filter((f) => pred(f.path));
  if (!list.length) continue;
  subTitle(`${groupLabel} (${list.length} files)`);

  for (const f of list) {
    const desc = getDescription(f.path);
    const meta = f.lines > 0 ? `${f.lines} lines` : `${(f.bytes / 1024).toFixed(1)} KB binary`;
    const estHeight = 28 + Math.ceil(desc.length / 95) * 11;
    ensureSpace(estHeight);
    const y = doc.y;
    doc.rect(46, y, doc.page.width - 92, estHeight - 4).fill(C.panel);
    doc.rect(46, y, 3, estHeight - 4).fill(C.cyan);
    doc.fillColor(C.navy).fontSize(8.2).font('Helvetica-Bold').text(f.path, 55, y + 4, { width: doc.page.width - 170 });
    doc.fillColor(C.light).fontSize(7.5).font('Helvetica').text(meta, doc.page.width - 120, y + 5, { width: 70, align: 'right' });
    doc.fillColor(C.muted).fontSize(7.6).font('Helvetica').text(desc, 55, y + 16, { width: doc.page.width - 108, lineGap: 1.2 });
    doc.y = y + estHeight;
  }
}

// ============================================================================
// SECTION 6: SETUP, DEMO ACCOUNTS, TESTS & LIMITATIONS
// ============================================================================
sectionTitle(6, 'Setup, CLI Scripts, Demo Accounts & Limitations', 'Everything needed to run, test, and present the system.');

subTitle('6.1 Startup Commands (3 Separate Terminals)');
bullet('Terminal 1 — Provider Service', 'npm run dev:provider   (http://localhost:5100 · bharatstack_provider)');
bullet('Terminal 2 — Main API & Gateways', 'npm run dev:server   (http://localhost:5000 · bharatstack_main + bharatstack_logs)');
bullet('Terminal 3 — React Dashboard', 'npm run dev:client   (http://localhost:5173 · plain white light theme)');

subTitle('6.2 Migration, Validation & Testing Scripts');
bullet('npm run migrate', 'Idempotent migration of seed_app/ (500 users, 1,037 orders, 191 tickets, 361 marketing rows, 3,000 consents, logs, analytics, exports, cache, backups) into MongoDB Atlas.');
bullet('npm run validate', 'Compares live Atlas counts against exact source benchmarks (11/11 PASS checks).');
bullet('npm run seed', 'Creates admin, support, SwiftShip, Deccan Express, and user_retention_demo accounts.');
bullet('npm test', 'Runs 8 automated unit tests (canonical JSON, phone variants, PII redaction, pseudonyms, audit chain & tampering, consent blocking, Z-score, Zod schemas).');
bullet('npm run build', 'Builds production Vite frontend bundle into client/dist/.');

subTitle('6.3 Synthetic Demo Login Accounts (Default setup password: BharatStack@2026!)');
bullet('Judging Customer (user_402)', 'ananya.kulkarni402@example.com');
bullet('Company Admin (admin_001)', 'admin@bharatstack.local');
bullet('Support Officer (support_001)', 'support@bharatstack.local');
bullet('Provider — SwiftShip', 'dispatch@swiftship.local');
bullet('Provider — Deccan Express', 'dispatch@deccan.local');

subTitle('6.4 Known Limitations');
[
  'Third-party copies outside configured providers cannot be automatically verified or erased.',
  'Offline backups and immutable seed_app/ benchmark fixtures cannot be destructively modified by design.',
  'SHA-256 hash chaining is tamper-evident, not impossible to tamper with.',
  'Provider acknowledgements confirm service-level deletion, not independent physical inspection of disk backups.',
  'Retention durations (1095d / 365d / 180d / 48h) are example values — human legal assessment is required.',
  'Generated regulator drafts carry "GUIDANCE ONLY – HUMAN REVIEW REQUIRED" and are never auto-submitted.',
].forEach((lim) => {
  ensureSpace(16);
  doc.fillColor(C.text).fontSize(8.5).font('Helvetica').text(`• ${lim}`, { indent: 8, lineGap: 1.5 });
});

// Add clean running footer & page numbers to every page
const range = doc.bufferedPageRange();
for (let i = range.start; i < range.start + range.count; i += 1) {
  doc.switchToPage(i);
  const oldBottom = doc.page.margins.bottom;
  doc.page.margins.bottom = 0;
  if (i > 0) {
    doc.fillColor(C.light).fontSize(7.5).font('Helvetica').text(
      `BharatStack Consent Platform — Full System Manual   |   Page ${i + 1} of ${range.count}`,
      46,
      doc.page.height - 32,
      { width: doc.page.width - 92, align: 'center', lineBreak: false }
    );
  }
  doc.page.margins.bottom = oldBottom;
}

doc.end();
await new Promise((resolve, reject) => {
  stream.on('finish', resolve);
  stream.on('error', reject);
});

const sizeKb = (fs.statSync(OUT_PDF).size / 1024).toFixed(1);
console.log(`[generateManualPdf] CREATED: ${OUT_PDF} (${sizeKb} KB, ${range.count} pages, ${allFiles.length} files documented)`);
