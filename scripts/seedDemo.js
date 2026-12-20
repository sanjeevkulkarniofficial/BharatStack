import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const bcrypt = require('../server/node_modules/bcryptjs');
import { env } from '../server/src/config/env.js';
import { connectDatabases, disconnectDatabases } from '../server/src/config/database.js';
import { getMainModels } from '../server/src/models/mainModels.js';
import { DEFAULT_PROVIDERS } from '../server/src/config/constants.js';
import { ensureGenesisBlock, appendAuditEvent } from '../server/src/services/audit/auditEngine.js';

async function seedDemoAccounts() {
  await connectDatabases();
  await ensureGenesisBlock();

  const { User, ProviderRegistry } = getMainModels();
  const demoPassword = env.DEMO_ACCOUNT_PASSWORD || 'BharatStack@2026!';
  const passwordHash = await bcrypt.hash(demoPassword, 10);

  await ProviderRegistry.bulkWrite(
    DEFAULT_PROVIDERS.map((p) => ({
      updateOne: { filter: { providerId: p.providerId }, update: { $setOnInsert: p }, upsert: true },
    }))
  );

  const staffAccounts = [
    {
      userKey: 'admin_001',
      name: 'BharatStack Privacy Admin',
      email: 'admin@bharatstack.local',
      phone: '9999900001',
      address: 'HQ, Hubballi',
      city: 'Hubballi',
      pincode: '580020',
      role: 'company_admin',
      providerId: null,
    },
    {
      userKey: 'support_001',
      name: 'BharatStack Support Officer',
      email: 'support@bharatstack.local',
      phone: '9999900002',
      address: 'HQ, Hubballi',
      city: 'Hubballi',
      pincode: '580020',
      role: 'support',
      providerId: null,
    },
    {
      userKey: 'prov_user_swiftship',
      name: 'SwiftShip Dispatch Operator',
      email: 'dispatch@swiftship.local',
      phone: '9999900101',
      address: 'Logistics Park, Hubballi',
      city: 'Hubballi',
      pincode: '580021',
      role: 'provider',
      providerId: 'prov_swiftship',
    },
    {
      userKey: 'prov_user_deccan',
      name: 'Deccan Express Operator',
      email: 'dispatch@deccan.local',
      phone: '9999900102',
      address: 'Hub, Dharwad',
      city: 'Dharwad',
      pincode: '580001',
      role: 'provider',
      providerId: 'prov_deccan_express',
    },
  ];

  for (const acc of staffAccounts) {
    await User.findOneAndUpdate(
      { userKey: acc.userKey },
      {
        $set: {
          ...acc,
          passwordHash,
          accountStatus: 'active',
          isAnonymised: false,
          source: 'demo_setup',
        },
      },
      { upsert: true }
    );
  }

  // Also ensure an inactive synthetic customer for DEMO 5 (Retention Clock)
  await User.findOneAndUpdate(
    { userKey: 'user_retention_demo' },
    {
      $setOnInsert: {
        userKey: 'user_retention_demo',
        name: 'Kiran Inactive (Retention Demo)',
        email: 'kiran.retention@example.com',
        phone: '9999990999',
        address: '88 Old Cross, Mysuru',
        city: 'Mysuru',
        pincode: '570001',
        passwordHash,
        role: 'customer',
        accountStatus: 'active',
        isAnonymised: false,
        source: 'demo_setup',
        lastActivityAt: new Date(Date.now() - 1090 * 86400000), // 5 days from 1095-day example threshold!
      },
    },
    { upsert: true }
  );

  await appendAuditEvent({
    eventType: 'DEMO_ACCOUNTS_SEEDED',
    actorId: 'seedDemo.js',
    actorRole: 'system',
    subjectRef: 'demo_setup',
    action: 'Seeded synthetic admin, support, provider, and retention-demo accounts',
  });

  console.log('=== Synthetic Demo Accounts Ready ===');
  console.log('Password configured from DEMO_ACCOUNT_PASSWORD env (or default setup password in docs/DEMO_SCRIPT.md).');
  console.table([
    { Role: 'customer (judging)', UserKey: 'user_402', Email: 'ananya.kulkarni402@example.com' },
    { Role: 'company_admin', UserKey: 'admin_001', Email: 'admin@bharatstack.local' },
    { Role: 'support', UserKey: 'support_001', Email: 'support@bharatstack.local' },
    { Role: 'provider (SwiftShip)', UserKey: 'prov_user_swiftship', Email: 'dispatch@swiftship.local' },
    { Role: 'provider (Deccan)', UserKey: 'prov_user_deccan', Email: 'dispatch@deccan.local' },
  ]);

  await disconnectDatabases();
}

seedDemoAccounts().catch(async (err) => {
  console.error('[seedDemo] ERROR:', err.message);
  await disconnectDatabases().catch(() => {});
  process.exit(1);
});
