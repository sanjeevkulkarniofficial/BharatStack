import { connectDatabases, disconnectDatabases } from '../server/src/config/database.js';
import { getMainModels } from '../server/src/models/mainModels.js';
import { getLogModels } from '../server/src/models/logModels.js';

async function validate() {
  await connectDatabases();
  const { User, Order, Ticket, MarketingList, Consent } = getMainModels();
  const { SeedAppLog, SeedAccessLog, SeedAnalyticsEvent, SeedExportRecord, SeedCacheRecord, SeedBackupRecord } = getLogModels();

  const counts = {
    main_users: await User.countDocuments({ source: 'seed_sqlite' }),
    main_orders: await Order.countDocuments({ source: 'seed_sqlite' }),
    main_tickets: await Ticket.countDocuments({ source: 'seed_sqlite' }),
    main_marketing: await MarketingList.countDocuments({ source: 'seed_sqlite' }),
    main_consents: await Consent.countDocuments({}),
    logs_app: await SeedAppLog.countDocuments({}),
    logs_access: await SeedAccessLog.countDocuments({}),
    logs_analytics: await SeedAnalyticsEvent.countDocuments({}),
    logs_exports: await SeedExportRecord.countDocuments({}),
    logs_cache: await SeedCacheRecord.countDocuments({}),
    logs_backups: await SeedBackupRecord.countDocuments({}),
  };

  const u402 = await User.findOne({ userKey: 'user_402' }).lean();
  const u402Orders = await Order.countDocuments({ userKey: 'user_402' });
  const u402Tickets = await Ticket.countDocuments({ userKey: 'user_402' });
  const u402Consents = await Consent.countDocuments({ userKey: 'user_402' });

  console.log('=== Migration Validation Report ===');
  console.table(counts);
  console.log('Judging user_402:', {
    present: Boolean(u402),
    name: u402?.name,
    email: u402?.email,
    orders: u402Orders,
    tickets: u402Tickets,
    consents: u402Consents,
  });

  const checks = [
    ['users === 500', counts.main_users === 500],
    ['orders === 1037', counts.main_orders === 1037],
    ['tickets === 191', counts.main_tickets === 191],
    ['marketing === 361', counts.main_marketing === 361],
    ['app.log === 1289', counts.logs_app === 1289],
    ['access.log === 300', counts.logs_access === 300],
    ['analytics === 440', counts.logs_analytics === 440],
    ['exports === 1037', counts.logs_exports === 1037],
    ['cache === 81', counts.logs_cache === 81],
    ['backups === 500', counts.logs_backups === 500],
    ['user_402 present', Boolean(u402)],
  ];

  let allOk = true;
  for (const [label, ok] of checks) {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
    if (!ok) allOk = false;
  }

  await disconnectDatabases();
  if (!allOk) process.exit(1);
}

validate().catch(async (err) => {
  console.error('[validateMigration] ERROR:', err.message);
  await disconnectDatabases().catch(() => {});
  process.exit(1);
});
