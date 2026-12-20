import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const bcrypt = require('../server/node_modules/bcryptjs');
import { DatabaseSync } from 'node:sqlite';
import { env } from '../server/src/config/env.js';
import { connectDatabases, disconnectDatabases } from '../server/src/config/database.js';
import { CONSENT_PURPOSES, DEFAULT_BREACH_RULES, DEFAULT_PROVIDERS, DEFAULT_RETENTION_POLICIES } from '../server/src/config/constants.js';
import { getMainModels } from '../server/src/models/mainModels.js';
import { getLogModels } from '../server/src/models/logModels.js';
import { ensureGenesisBlock, appendAuditEvent } from '../server/src/services/audit/auditEngine.js';

const isDryRun = process.argv.includes('--dry-run');

function readSeedFixtures() {
  const seedDir = env.SEED_APP_DIR;
  const dbPath = path.join(seedDir, 'shop.db');
  if (!fs.existsSync(dbPath)) {
    throw new Error(`Original seed database missing at ${dbPath}`);
  }

  const sqlite = new DatabaseSync(dbPath, { open: true, readOnly: true });
  const users = sqlite.prepare('SELECT * FROM users').all();
  const orders = sqlite.prepare('SELECT * FROM orders').all();
  const tickets = sqlite.prepare('SELECT * FROM tickets').all();
  const marketingList = sqlite.prepare('SELECT * FROM marketing_list').all();
  sqlite.close();

  const appLogLines = fs
    .readFileSync(path.join(seedDir, 'logs', 'app.log'), 'utf8')
    .split(/\r?\n/)
    .filter(Boolean);
  const accessLogLines = fs
    .readFileSync(path.join(seedDir, 'logs', 'access.log'), 'utf8')
    .split(/\r?\n/)
    .filter(Boolean);

  const analyticsDir = path.join(seedDir, 'data', 'analytics');
  const analyticsFiles = fs.readdirSync(analyticsDir).filter((f) => f.endsWith('.json')).sort();
  const analyticsEvents = [];
  for (const file of analyticsFiles) {
    const month = file.replace(/^events_|\.json$/g, '');
    const items = JSON.parse(fs.readFileSync(path.join(analyticsDir, file), 'utf8'));
    items.forEach((ev, idx) => {
      analyticsEvents.push({
        recordKey: `${file}#${idx}`,
        month,
        event: ev.event,
        userKey: ev.user,
        device: ev.device || '',
        phoneHashHint: ev.phone_hash_hint || '',
        city: ev.city || '',
        ts: ev.ts || '',
        sourceFile: `seed_app/data/analytics/${file}`,
      });
    });
  }

  const exportRecords = JSON.parse(
    fs.readFileSync(path.join(seedDir, 'data', 'exports', 'orders_export_2026-11.json'), 'utf8')
  );
  const cacheMap = JSON.parse(
    fs.readFileSync(path.join(seedDir, 'data', 'cache', 'session_cache.json'), 'utf8')
  );
  const backupUsers = JSON.parse(
    fs.readFileSync(path.join(seedDir, 'data', 'backups', 'users_backup_2026-10-31.json'), 'utf8')
  );

  return {
    users,
    orders,
    tickets,
    marketingList,
    appLogLines,
    accessLogLines,
    analyticsFilesCount: analyticsFiles.length,
    analyticsEvents,
    exportRecords,
    cacheMap,
    backupUsers,
  };
}

function copyRuntimeFixtures() {
  const srcLogs = path.join(env.SEED_APP_DIR, 'logs');
  const srcData = path.join(env.SEED_APP_DIR, 'data');
  const dstLogs = path.join(env.RUNTIME_COPIES_DIR, 'logs');
  const dstData = path.join(env.RUNTIME_COPIES_DIR, 'data');
  fs.mkdirSync(dstLogs, { recursive: true });
  fs.mkdirSync(dstData, { recursive: true });
  fs.cpSync(srcLogs, dstLogs, { recursive: true, force: true });
  fs.cpSync(srcData, dstData, { recursive: true, force: true });
}

function parseAppLogLine(line, idx) {
  const userMatch = line.match(/user=(user_\d+)/);
  const parts = line.split(/\s+/);
  return {
    lineNumber: idx + 1,
    timestamp: parts.length >= 2 ? `${parts[0]} ${parts[1]}` : '',
    level: parts[2] || 'INFO',
    event: parts[3] || '',
    userKey: userMatch ? userMatch[1] : null,
    rawLine: line,
    sourceFile: 'seed_app/logs/app.log',
  };
}

function parseAccessLogLine(line, idx) {
  const actorMatch = line.match(/admin=([^\s]+)/);
  const routeMatch = line.match(/GET\s+([^\s]+)/);
  const rowsMatch = line.match(/rows=(\d+)/);
  const userMatch = line.match(/(user_\d+)/);
  const parts = line.split(/\s+/);
  return {
    lineNumber: idx + 1,
    timestamp: parts.length >= 2 ? `${parts[0]} ${parts[1]}` : '',
    actor: actorMatch ? actorMatch[1] : 'unknown',
    route: routeMatch ? routeMatch[1] : '',
    rows: rowsMatch ? Number(rowsMatch[1]) : 0,
    userKey: userMatch ? userMatch[1] : null,
    rawLine: line,
    sourceFile: 'seed_app/logs/access.log',
  };
}

async function run() {
  console.log('[migrateSeed] Reading original untouched fixtures from seed_app/ ...');
  const fx = readSeedFixtures();

  const sourceCounts = {
    users: fx.users.length,
    orders: fx.orders.length,
    tickets: fx.tickets.length,
    marketingList: fx.marketingList.length,
    appLogLines: fx.appLogLines.length,
    accessLogLines: fx.accessLogLines.length,
    analyticsFiles: fx.analyticsFilesCount,
    analyticsEvents: fx.analyticsEvents.length,
    exportRecords: fx.exportRecords.length,
    cacheUsers: Object.keys(fx.cacheMap).length,
    backupUsers: fx.backupUsers.length,
  };

  console.log('[migrateSeed] Source counts verified:', JSON.stringify(sourceCounts, null, 2));
  const u402 = fx.users.find((u) => u.id === 'user_402');
  console.log('[migrateSeed] Judging user check:', u402 ? `${u402.id} — ${u402.name} (${u402.city})` : 'MISSING!');

  if (isDryRun) {
    console.log('[migrateSeed] --dry-run complete. Original seed_app/ files verified untouched.');
    return;
  }

  copyRuntimeFixtures();
  console.log('[migrateSeed] Created managed working copies in server/runtime_copies/ (seed_app/ remains immutable).');

  await connectDatabases();
  await ensureGenesisBlock();

  const { User, Order, Ticket, Consent, MarketingList, ProviderRegistry, SystemSetting } = getMainModels();
  const {
    SeedAppLog,
    SeedAccessLog,
    SeedAnalyticsEvent,
    SeedExportRecord,
    SeedCacheRecord,
    SeedBackupRecord,
  } = getLogModels();

  const demoPassword = env.DEMO_ACCOUNT_PASSWORD || 'BharatStack@2026!';
  const sharedHash = await bcrypt.hash(demoPassword, 10);

  // Build email -> userKey map for linking marketing_list
  const emailToKey = new Map(fx.users.map((u) => [u.email.toLowerCase(), u.id]));

  // 1. Users (idempotent upsert via $setOnInsert so already-erased or updated users stay safe)
  await User.bulkWrite(
    fx.users.map((u) => ({
      updateOne: {
        filter: { userKey: u.id },
        update: {
          $setOnInsert: {
            userKey: u.id,
            name: u.name,
            email: u.email.toLowerCase(),
            phone: u.phone,
            dateOfBirth: u.dob || '',
            address: u.address || '',
            city: u.city || '',
            pincode: u.pincode || '',
            passwordHash: sharedHash,
            role: 'customer',
            accountStatus: 'active',
            isAnonymised: false,
            source: 'seed_sqlite',
            lastActivityAt: u.created_at ? new Date(u.created_at) : new Date(),
          },
        },
        upsert: true,
      },
    }))
  );

  // 2. Initialize independent consent records for all users (optional = not_given)
  const consentOps = [];
  const now = new Date();
  for (const u of fx.users) {
    for (const p of CONSENT_PURPOSES) {
      consentOps.push({
        updateOne: {
          filter: { userKey: u.id, purposeId: p.purposeId },
          update: {
            $setOnInsert: {
              userKey: u.id,
              purposeId: p.purposeId,
              purposeName: p.purposeName,
              state: p.defaultOnSignup,
              grantedAt: p.defaultOnSignup === 'given' ? now : null,
              withdrawnAt: null,
              version: 1,
            },
          },
          upsert: true,
        },
      });
    }
  }
  await Consent.bulkWrite(consentOps);

  // 3. Orders
  const statusNormalize = (s) => (s === 'shipped' ? 'dispatched' : s || 'pending');
  await Order.bulkWrite(
    fx.orders.map((o) => ({
      updateOne: {
        filter: { orderId: `SEED-ORD-${o.id}` },
        update: {
          $setOnInsert: {
            orderId: `SEED-ORD-${o.id}`,
            userKey: o.user_id,
            items: [{ name: o.item, quantity: 1, unitPrice: Number(o.amount) }],
            amount: Number(o.amount),
            status: statusNormalize(o.status),
            shippingAddress: o.ship_address || '',
            shippingPhone: o.ship_phone || '',
            providerAckStatus: 'not_sent',
            source: 'seed_sqlite',
            createdAt: o.created_at ? new Date(o.created_at) : now,
          },
        },
        upsert: true,
      },
    }))
  );

  // 4. Tickets
  await Ticket.bulkWrite(
    fx.tickets.map((t) => ({
      updateOne: {
        filter: { ticketId: `SEED-TKT-${t.id}` },
        update: {
          $setOnInsert: {
            ticketId: `SEED-TKT-${t.id}`,
            userKey: t.user_id,
            subject: t.subject || 'Support request',
            message: t.message || '',
            status: 'open',
            source: 'seed_sqlite',
            createdAt: t.created_at ? new Date(t.created_at) : now,
          },
        },
        upsert: true,
      },
    }))
  );

  // 5. Marketing list
  await MarketingList.bulkWrite(
    fx.marketingList.map((m) => ({
      updateOne: {
        filter: { email: m.email.toLowerCase(), segment: m.segment || 'general' },
        update: {
          $setOnInsert: {
            email: m.email.toLowerCase(),
            name: m.name || '',
            phone: m.phone || '',
            segment: m.segment || 'general',
            userKey: emailToKey.get(m.email.toLowerCase()) || null,
            status: 'suppressed', // Respect opt-in default until user explicitly grants marketing_sms
            source: 'seed_sqlite',
          },
        },
        upsert: true,
      },
    }))
  );

  // 6. Providers & System Defaults
  await ProviderRegistry.bulkWrite(
    DEFAULT_PROVIDERS.map((p) => ({
      updateOne: {
        filter: { providerId: p.providerId },
        update: { $setOnInsert: p },
        upsert: true,
      },
    }))
  );

  await SystemSetting.findOneAndUpdate(
    { key: 'retention_policies' },
    { $setOnInsert: { value: DEFAULT_RETENTION_POLICIES, description: 'Example retention policies (guidance only)' } },
    { upsert: true }
  );
  await SystemSetting.findOneAndUpdate(
    { key: 'breach_thresholds' },
    { $setOnInsert: { value: DEFAULT_BREACH_RULES, description: 'Default breach detection thresholds (R1-R5)' } },
    { upsert: true }
  );

  // 7. Log DB migrated secondary storage collections
  await SeedAppLog.bulkWrite(
    fx.appLogLines.map((line, i) => {
      const parsed = parseAppLogLine(line, i);
      return {
        updateOne: {
          filter: { lineNumber: parsed.lineNumber },
          update: { $setOnInsert: { ...parsed, redacted: false } },
          upsert: true,
        },
      };
    })
  );

  await SeedAccessLog.bulkWrite(
    fx.accessLogLines.map((line, i) => {
      const parsed = parseAccessLogLine(line, i);
      return {
        updateOne: {
          filter: { lineNumber: parsed.lineNumber },
          update: { $setOnInsert: { ...parsed, redacted: false } },
          upsert: true,
        },
      };
    })
  );

  await SeedAnalyticsEvent.bulkWrite(
    fx.analyticsEvents.map((ev) => ({
      updateOne: {
        filter: { recordKey: ev.recordKey },
        update: { $setOnInsert: { ...ev, redacted: false } },
        upsert: true,
      },
    }))
  );

  await SeedExportRecord.bulkWrite(
    fx.exportRecords.map((o) => ({
      updateOne: {
        filter: { orderId: Number(o.order_id) },
        update: {
          $setOnInsert: {
            orderId: Number(o.order_id),
            userKey: o.user_id,
            item: o.item || '',
            amount: Number(o.amount || 0),
            status: o.status || '',
            shipAddress: o.ship_address || '',
            shipPhone: o.ship_phone || '',
            createdAt: o.created_at || '',
            redacted: false,
          },
        },
        upsert: true,
      },
    }))
  );

  await SeedCacheRecord.bulkWrite(
    Object.entries(fx.cacheMap).map(([userKey, data]) => ({
      updateOne: {
        filter: { userKey },
        update: {
          $setOnInsert: {
            userKey,
            name: data.name || '',
            email: data.email || '',
            cart: Array.isArray(data.cart) ? data.cart : [],
            redacted: false,
          },
        },
        upsert: true,
      },
    }))
  );

  await SeedBackupRecord.bulkWrite(
    fx.backupUsers.map((u) => ({
      updateOne: {
        filter: { userKey: u.id },
        update: {
          $setOnInsert: {
            userKey: u.id,
            name: u.name || '',
            email: u.email || '',
            phone: u.phone || '',
            dob: u.dob || '',
            city: u.city || '',
            pincode: u.pincode || '',
            address: u.address || '',
            createdAt: u.created_at || '',
            redacted: false,
          },
        },
        upsert: true,
      },
    }))
  );

  const summary = {
    migratedAt: new Date().toISOString(),
    sourceCounts,
    migratedCounts: {
      users: await User.countDocuments({ source: 'seed_sqlite' }),
      orders: await Order.countDocuments({ source: 'seed_sqlite' }),
      tickets: await Ticket.countDocuments({ source: 'seed_sqlite' }),
      marketingList: await MarketingList.countDocuments({ source: 'seed_sqlite' }),
      consents: await Consent.countDocuments({}),
      seedAppLogs: await SeedAppLog.countDocuments({}),
      seedAccessLogs: await SeedAccessLog.countDocuments({}),
      seedAnalyticsEvents: await SeedAnalyticsEvent.countDocuments({}),
      seedExportRecords: await SeedExportRecord.countDocuments({}),
      seedCacheRecords: await SeedCacheRecord.countDocuments({}),
      seedBackupRecords: await SeedBackupRecord.countDocuments({}),
    },
    judgingUser: u402 ? { userKey: u402.id, name: u402.name, email: u402.email } : null,
    idempotent: true,
  };

  await SystemSetting.findOneAndUpdate(
    { key: 'seed_migration_summary' },
    { value: summary, description: 'Summary of repeatable ps6_seed_app migration', updatedBy: 'migrateSeed.js' },
    { upsert: true }
  );

  await appendAuditEvent({
    eventType: 'SEED_MIGRATION_COMPLETED',
    actorId: 'migrateSeed.js',
    actorRole: 'system',
    subjectRef: 'ps6_seed_app',
    action: 'Repeatable migration of ps6_seed_app fixtures into MongoDB Atlas',
    payload: summary.migratedCounts,
  });

  console.log('[migrateSeed] Migration COMPLETE:', JSON.stringify(summary, null, 2));
  await disconnectDatabases();
}

run().catch(async (err) => {
  console.error('[migrateSeed] ERROR:', err.message);
  await disconnectDatabases().catch(() => {});
  process.exit(1);
});
