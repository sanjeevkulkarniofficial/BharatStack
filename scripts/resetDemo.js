import fs from 'node:fs';
import { env } from '../server/src/config/env.js';

// Removes generated runtime copies and certs safely without ever touching original seed_app/
if (fs.existsSync(env.RUNTIME_COPIES_DIR)) {
  fs.rmSync(env.RUNTIME_COPIES_DIR, { recursive: true, force: true });
  console.log('[resetDemo] Cleared server/runtime_copies/');
}
if (fs.existsSync(env.CERT_DIR)) {
  fs.rmSync(env.CERT_DIR, { recursive: true, force: true });
  console.log('[resetDemo] Cleared server/generated_certs/');
}
console.log('[resetDemo] Original seed_app/ fixtures remain untouched.');
console.log('[resetDemo] Run `npm run migrate && npm run seed` to re-populate MongoDB Atlas.');
