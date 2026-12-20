import { connectDatabases, disconnectDatabases } from '../server/src/config/database.js';
import { getMainModels } from '../server/src/models/mainModels.js';
import { getLogModels } from '../server/src/models/logModels.js';
import { evaluateAccessForBreach } from '../server/src/services/breach/breachEngine.js';

const mode = process.argv.includes('--bulk') ? 'bulk_read' : 'export';

async function run() {
  await connectDatabases();
  const { User } = getMainModels();
  const { AccessLog } = getLogModels();

  const limit = mode === 'export' ? 75 : 32;
  const users = await User.find({ role: 'customer', isAnonymised: false }).limit(limit).lean();
  const log = await AccessLog.create({
    actorId: 'staff_sim_tester',
    actorRole: 'support',
    route: mode === 'export' ? '/api/admin/export?table=users' : '/api/users?bulk=true',
    method: 'GET',
    timestamp: new Date(),
    recordCount: users.length,
    affectedUserKeys: users.map((u) => u.userKey),
    exposedFields: ['userKey', 'name', 'email', 'phone', 'city'],
    exportOperation: mode === 'export',
    responseStatus: 200,
  });

  const incident = await evaluateAccessForBreach(log.toObject());
  console.log('[simulateBreach] Mode:', mode, '| Records:', users.length);
  console.log('[simulateBreach] Detected Incident:', incident ? `${incident.incidentId} (${incident.severity})` : 'None triggered');
  await disconnectDatabases();
}

run().catch(async (err) => {
  console.error('[simulateBreach] ERROR:', err.message);
  await disconnectDatabases().catch(() => {});
  process.exit(1);
});
