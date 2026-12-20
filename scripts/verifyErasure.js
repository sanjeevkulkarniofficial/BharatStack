import { connectDatabases, disconnectDatabases } from '../server/src/config/database.js';
import { buildUserLineage } from '../server/src/services/lineage/lineageService.js';

const userKey = process.argv[2] || 'user_402';

async function run() {
  await connectDatabases();
  const lineage = await buildUserLineage(userKey);
  if (!lineage) {
    console.error(`User '${userKey}' not found.`);
    process.exit(1);
  }
  console.log(`=== Erasure & Lineage Verification for ${userKey} ===`);
  console.log('isAnonymised:', lineage.isAnonymised, '| pseudonym:', lineage.pseudonym);
  console.table(
    lineage.layers.map((l) => ({
      Layer: l.layer,
      Store: l.store,
      Records: l.recordCount,
      Status: l.status,
    }))
  );
  await disconnectDatabases();
}

run().catch(async (err) => {
  console.error('[verifyErasure] ERROR:', err.message);
  await disconnectDatabases().catch(() => {});
  process.exit(1);
});
