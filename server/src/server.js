import http from 'node:http';
import { env, assertServerSecrets } from './config/env.js';
import { connectDatabases, disconnectDatabases, isDatabaseReady } from './config/database.js';
import { createApp } from './app.js';
import { initSocketServer } from './sockets/socketServer.js';
import { ensureGenesisBlock } from './services/audit/auditEngine.js';
import { evaluateRetentionRules } from './services/retention/retentionEngine.js';

let retentionTimer = null;

async function start() {
  assertServerSecrets();

  const app = createApp();
  const server = http.createServer(app);
  initSocketServer(server);

  try {
    await connectDatabases();
    console.log(`[server] Connected to MongoDB Atlas DBs: ${env.DB_MAIN_NAME} & ${env.DB_LOGS_NAME}`);
    await ensureGenesisBlock();
    console.log('[server] SHA-256 tamper-evident audit chain ready.');

    // Automated background retention evaluator (runs every 10 min)
    retentionTimer = setInterval(() => {
      if (isDatabaseReady()) {
        evaluateRetentionRules({ actorId: 'retention_scheduler' }).catch((err) => {
          console.warn('[retention-job] Evaluation warning:', err.message);
        });
      }
    }, 10 * 60 * 1000);
  } catch (err) {
    console.warn(`[server] Startup DB notice: ${err.message}`);
    console.warn('[server] Server listening in standby mode. Add MONGODB_URI to .env and restart to enable live DB operations.');
  }

  server.listen(env.PORT, () => {
    console.log(`[server] BharatStack Main API + Gateways running on http://localhost:${env.PORT}`);
    console.log(`[server] Allowed client origin: ${env.CLIENT_URL}`);
  });

  const shutdown = async () => {
    if (retentionTimer) clearInterval(retentionTimer);
    await disconnectDatabases();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
