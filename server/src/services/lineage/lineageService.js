import fs from 'node:fs';
import path from 'node:path';
import { env } from '../../config/env.js';
import { getMainModels } from '../../models/mainModels.js';
import { getLogModels } from '../../models/logModels.js';
import { escapeRegex, generatePhoneVariants } from '../../utils/crypto.js';
import { lookupProviderByTokens } from '../gateway/logGateway.js';

function scanRuntimeCopyFiles(user) {
  const dir = env.RUNTIME_COPIES_DIR;
  if (!fs.existsSync(dir)) return { exists: false, files: [], totalMatches: 0 };

  const tokens = [
    user.userKey,
    user.email,
    user.name,
    ...generatePhoneVariants(user.phone),
  ].filter((t) => t && String(t).length >= 4 && !String(t).startsWith('anon_'));

  const rx = tokens.length ? new RegExp(tokens.map(escapeRegex).join('|'), 'i') : null;
  const files = [];
  let totalMatches = 0;

  const walk = (curr) => {
    for (const entry of fs.readdirSync(curr, { withFileTypes: true })) {
      const full = path.join(curr, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(json|log)$/i.test(entry.name)) {
        const content = fs.readFileSync(full, 'utf8');
        const matches = rx ? (content.match(new RegExp(rx.source, 'gi')) || []).length : 0;
        const rel = path.relative(dir, full).replace(/\\/g, '/');
        if (matches > 0) {
          files.push({ file: rel, matches });
          totalMatches += matches;
        }
      }
    }
  };
  walk(dir);

  return { exists: true, files, totalMatches };
}

/**
 * Builds live cross-storage Data Lineage for a given userKey across:
 *   1. bharatstack_main (users, orders, tickets, consents, marketingList, providerMappings)
 *   2. bharatstack_logs (auditEvents, accessLogs, seedAppLogs, seedAccessLogs, seedAnalyticsEvents,
 *                        seedExportRecords, seedCacheRecords, seedBackupRecords)
 *   3. Working runtime file copies (server/runtime_copies) vs immutable original fixtures (seed_app)
 *   4. bharatstack_provider (via Log Gateway using pseudonymous tokens ONLY)
 */
export async function buildUserLineage(userKey) {
  const { User, Order, Ticket, Consent, MarketingList, ProviderMapping, ErasureRequest } = getMainModels();
  const {
    AuditEvent,
    AccessLog,
    SeedAppLog,
    SeedAccessLog,
    SeedAnalyticsEvent,
    SeedExportRecord,
    SeedCacheRecord,
    SeedBackupRecord,
  } = getLogModels();

  const user = await User.findOne({ userKey }).lean();
  if (!user) return null;

  const subjectKeys = [userKey, user.pseudonym].filter(Boolean);
  const emailMatch = user.isAnonymised ? [] : [user.email];

  const [
    orders,
    tickets,
    consents,
    marketing,
    mappings,
    erasures,
    auditCount,
    accessLogCount,
    appLogs,
    seedAccessLogs,
    analyticsEvents,
    exportRecords,
    cacheRecord,
    backupRecord,
  ] = await Promise.all([
    Order.find({ userKey }).lean(),
    Ticket.find({ userKey }).lean(),
    Consent.find({ userKey }).lean(),
    MarketingList.find({ $or: [{ userKey }, ...(emailMatch.length ? [{ email: user.email }] : [])] }).lean(),
    ProviderMapping.find({ userKey }).lean(),
    ErasureRequest.find({ userKey }).sort({ createdAt: -1 }).lean(),
    AuditEvent.countDocuments({ subjectRef: { $in: subjectKeys } }),
    AccessLog.countDocuments({ affectedUserKeys: userKey }),
    SeedAppLog.find({ userKey, redacted: false }).lean(),
    SeedAccessLog.find({ userKey, redacted: false }).lean(),
    SeedAnalyticsEvent.find({ userKey, redacted: false }).lean(),
    SeedExportRecord.find({ userKey, redacted: false }).lean(),
    SeedCacheRecord.findOne({ userKey, redacted: false }).lean(),
    SeedBackupRecord.findOne({ userKey, redacted: false }).lean(),
  ]);

  const tokens = mappings.map((m) => m.providerToken);
  let providerInfo = { reachable: true, records: [], acknowledgements: [], error: null };
  if (tokens.length > 0) {
    try {
      const resp = await lookupProviderByTokens(tokens);
      providerInfo = {
        reachable: true,
        records: resp.data?.records || [],
        acknowledgements: resp.data?.acknowledgements || [],
        error: null,
      };
    } catch (err) {
      providerInfo = { reachable: false, records: [], acknowledgements: [], error: err.message };
    }
  }

  const runtimeFiles = scanRuntimeCopyFiles(user);

  const layers = [
    {
      layer: 'bharatstack_main',
      store: 'users',
      category: 'Primary Operational DB',
      recordCount: 1,
      fieldsFound: user.isAnonymised ? ['pseudonym', 'accountStatus'] : ['name', 'email', 'phone', 'dateOfBirth', 'address', 'city', 'pincode'],
      matchingMethod: 'exact userKey index',
      proposedAction: user.isAnonymised ? 'Already anonymised (X)' : 'Anonymise PII with X & revoke credentials',
      status: user.isAnonymised ? 'erased' : 'contains_pii',
    },
    {
      layer: 'bharatstack_main',
      store: 'orders',
      category: 'Primary Operational DB',
      recordCount: orders.length,
      fieldsFound: orders.some((o) => !o.personalFieldsRedacted)
        ? ['items', 'amount', 'status', 'shippingAddress', 'shippingPhone']
        : ['items', 'amount', 'status', 'pseudonym'],
      matchingMethod: 'foreign userKey reference',
      proposedAction: 'Redact shippingAddress/shippingPhone; preserve non-personal totals',
      status: orders.every((o) => o.personalFieldsRedacted) && orders.length > 0 ? 'anonymised' : orders.length ? 'contains_pii' : 'empty',
    },
    {
      layer: 'bharatstack_main',
      store: 'tickets',
      category: 'Primary Operational DB',
      recordCount: tickets.length,
      fieldsFound: tickets.some((t) => !t.personalFieldsRedacted) ? ['subject', 'message (may include phone/email/address)'] : ['pseudonym', 'status'],
      matchingMethod: 'foreign userKey reference',
      proposedAction: 'Redact PII inside ticket message text & link pseudonym',
      status: tickets.every((t) => t.personalFieldsRedacted) && tickets.length > 0 ? 'anonymised' : tickets.length ? 'contains_pii' : 'empty',
    },
    {
      layer: 'bharatstack_main',
      store: 'consents',
      category: 'Primary Operational DB',
      recordCount: consents.length,
      fieldsFound: ['purposeId', 'state', 'grantedAt', 'withdrawnAt'],
      matchingMethod: 'exact userKey index',
      proposedAction: 'Withdraw all active purposes & mark history pseudonymous',
      status: consents.length > 0 ? 'tracked' : 'empty',
    },
    {
      layer: 'bharatstack_main',
      store: 'marketingList',
      category: 'Primary Operational DB',
      recordCount: marketing.length,
      fieldsFound: marketing.some((m) => m.status !== 'erased') ? ['email', 'name', 'phone', 'segment'] : ['segment', 'status'],
      matchingMethod: 'userKey / normalized email',
      proposedAction: 'Erase personal fields & suppress permanently',
      status: marketing.some((m) => m.status !== 'erased') ? 'contains_pii' : marketing.length ? 'erased' : 'empty',
    },
    {
      layer: 'bharatstack_logs',
      store: 'seedAppLogs',
      category: 'Log DB (Migrated App Log)',
      recordCount: appLogs.length,
      fieldsFound: appLogs.length ? ['name', 'phone (mixed formats)', 'email', 'address', 'ip'] : [],
      matchingMethod: 'userKey + regex multi-format phone/email/name scan',
      proposedAction: 'Redact PII in rawLine with [REDACTED:X]',
      status: appLogs.length ? 'contains_pii' : 'clean',
    },
    {
      layer: 'bharatstack_logs',
      store: 'seedAccessLogs',
      category: 'Log DB (Migrated Access Log)',
      recordCount: seedAccessLogs.length,
      fieldsFound: seedAccessLogs.length ? ['route', 'actor', 'userKey'] : [],
      matchingMethod: 'userKey token scan',
      proposedAction: 'Pseudonymise userKey reference; keep access metadata',
      status: seedAccessLogs.length ? 'contains_pii' : 'clean',
    },
    {
      layer: 'bharatstack_logs',
      store: 'seedAnalyticsEvents',
      category: 'Log DB (Monthly Analytics)',
      recordCount: analyticsEvents.length,
      fieldsFound: analyticsEvents.length ? ['userKey', 'device', 'phoneHashHint', 'city'] : [],
      matchingMethod: 'userKey match',
      proposedAction: 'Scrub phoneHashHint & pseudonymise userKey',
      status: analyticsEvents.length ? 'contains_pii' : 'clean',
    },
    {
      layer: 'bharatstack_logs',
      store: 'seedExportRecords',
      category: 'Log DB (Exports Copy)',
      recordCount: exportRecords.length,
      fieldsFound: exportRecords.length ? ['shipAddress', 'shipPhone', 'userKey'] : [],
      matchingMethod: 'userKey match',
      proposedAction: 'Redact shipAddress/shipPhone; retain order amount for audit',
      status: exportRecords.length ? 'contains_pii' : 'clean',
    },
    {
      layer: 'bharatstack_logs',
      store: 'seedCacheRecords',
      category: 'Log DB (Session Cache)',
      recordCount: cacheRecord ? 1 : 0,
      fieldsFound: cacheRecord ? ['name', 'email', 'cart'] : [],
      matchingMethod: 'exact userKey key',
      proposedAction: 'Delete/scrub identifiable cache entry',
      status: cacheRecord ? 'contains_pii' : 'clean',
    },
    {
      layer: 'bharatstack_logs',
      store: 'seedBackupRecords',
      category: 'Log DB (Managed Backup Copy)',
      recordCount: backupRecord ? 1 : 0,
      fieldsFound: backupRecord ? ['name', 'email', 'phone', 'dob', 'address', 'pincode'] : [],
      matchingMethod: 'exact userKey key',
      proposedAction: 'Anonymise personal fields with X',
      status: backupRecord ? 'contains_pii' : 'clean',
    },
    {
      layer: 'bharatstack_logs',
      store: 'auditEvents & accessLogs',
      category: 'Log DB (Immutable Evidence)',
      recordCount: auditCount + accessLogCount,
      fieldsFound: ['eventType', 'subjectRef', 'currentHash', 'signature'],
      matchingMethod: 'subjectRef / affectedUserKeys',
      proposedAction: 'RETAIN intact (data-minimal; hash chain is never mutated)',
      status: 'retained_audit',
    },
    {
      layer: 'runtime_copies',
      store: 'server/runtime_copies/*',
      category: 'Managed File Copies',
      recordCount: runtimeFiles.totalMatches,
      fieldsFound: runtimeFiles.files.map((f) => `${f.file} (${f.matches})`),
      matchingMethod: 'multi-format text scan (phone/email/name/userKey)',
      proposedAction: runtimeFiles.exists ? 'Rewrite reachable JSON/log copies safely' : 'Run migration to initialize runtime copies',
      status: !runtimeFiles.exists ? 'uninitialized' : runtimeFiles.totalMatches > 0 ? 'contains_pii' : 'clean',
    },
    {
      layer: 'bharatstack_provider',
      store: 'providerRecords',
      category: 'Isolated Provider DB (via Log Gateway)',
      recordCount: providerInfo.records.length,
      fieldsFound: providerInfo.records.length ? ['providerToken', 'deliveryArea', 'maskedPhone', 'deliveryStatus'] : [],
      matchingMethod: 'pseudonymous providerToken mapping (no userKey shared)',
      proposedAction: 'Delete records via Log Gateway & capture erasure acknowledgement',
      status: !providerInfo.reachable
        ? 'unreachable'
        : providerInfo.records.length > 0
          ? 'contains_pii'
          : providerInfo.acknowledgements.length > 0
            ? 'acknowledged_deleted'
            : 'clean',
    },
    {
      layer: 'immutable_fixture',
      store: 'seed_app/* (source fixture)',
      category: 'Read-only Benchmark Fixture',
      recordCount: 0,
      fieldsFound: ['Original ps6_seed_app preserved unchanged for repeatable migration'],
      matchingMethod: 'not modified by design',
      proposedAction: 'Excluded from destructive erasure — clearly disclosed as limitation',
      status: 'fixture_immutable',
    },
  ];

  return {
    userKey: user.userKey,
    pseudonym: user.pseudonym,
    isAnonymised: user.isAnonymised,
    accountStatus: user.accountStatus,
    summary: {
      totalOrders: orders.length,
      totalTickets: tickets.length,
      totalConsents: consents.length,
      activeProviderTokens: mappings.filter((m) => m.status === 'active').length,
      providerAcknowledgements: providerInfo.acknowledgements.length,
      totalErasureRequests: erasures.length,
      storesWithPii: layers.filter((l) => l.status === 'contains_pii').length,
      reachable: providerInfo.reachable,
    },
    providerTokensCount: tokens.length,
    providerAcknowledgements: providerInfo.acknowledgements,
    layers,
    graph: {
      nodes: [
        { id: 'user', label: user.isAnonymised ? user.pseudonym : user.userKey, group: 'subject', count: 1 },
        { id: 'main_gw', label: 'Main Gateway', group: 'gateway', count: consents.length },
        { id: 'main_db', label: 'bharatstack_main', group: 'main', count: 1 + orders.length + tickets.length + marketing.length },
        { id: 'log_gw', label: 'Log Gateway', group: 'gateway', count: providerInfo.acknowledgements.length },
        { id: 'log_db', label: 'bharatstack_logs', group: 'logs', count: appLogs.length + seedAccessLogs.length + analyticsEvents.length + exportRecords.length + (cacheRecord ? 1 : 0) + (backupRecord ? 1 : 0) },
        { id: 'files', label: 'Runtime File Copies', group: 'files', count: runtimeFiles.totalMatches },
        { id: 'provider_db', label: 'bharatstack_provider', group: 'provider', count: providerInfo.records.length },
      ],
      edges: [
        { from: 'user', to: 'main_gw', label: 'JWT + Consent' },
        { from: 'main_gw', to: 'main_db', label: 'Identity & Orders' },
        { from: 'main_db', to: 'log_gw', label: 'Audit & Erasure' },
        { from: 'log_gw', to: 'log_db', label: 'Logs & Copies' },
        { from: 'log_db', to: 'files', label: 'JSON / Log Copies' },
        { from: 'log_gw', to: 'provider_db', label: 'Pseudonymous Token Only' },
      ],
    },
  };
}
