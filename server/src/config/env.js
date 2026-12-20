import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

export const env = {
  ROOT_DIR,
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 5000,
  PROVIDER_PORT: Number(process.env.PROVIDER_PORT) || 5100,
  PROVIDER_SERVICE_URL: process.env.PROVIDER_SERVICE_URL || `http://localhost:${process.env.PROVIDER_PORT || 5100}`,
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  MONGODB_URI: (process.env.MONGODB_URI || '').trim(),
  DB_MAIN_NAME: process.env.DB_MAIN_NAME || 'bharatstack_main',
  DB_LOGS_NAME: process.env.DB_LOGS_NAME || 'bharatstack_logs',
  DB_PROVIDER_NAME: process.env.DB_PROVIDER_NAME || 'bharatstack_provider',
  JWT_SECRET: process.env.JWT_SECRET || '',
  AUDIT_SECRET: process.env.AUDIT_SECRET || '',
  ERASURE_SALT: process.env.ERASURE_SALT || '',
  INTERNAL_GATEWAY_TOKEN: process.env.INTERNAL_GATEWAY_TOKEN || '',
  DEMO_ACCOUNT_PASSWORD: process.env.DEMO_ACCOUNT_PASSWORD || '',
  SIMULATE_PROVIDER_OUTAGE: process.env.SIMULATE_PROVIDER_OUTAGE === 'true',
  SEED_APP_DIR: path.join(ROOT_DIR, 'seed_app'),
  RUNTIME_COPIES_DIR: path.join(ROOT_DIR, 'server', 'runtime_copies'),
  CERT_DIR: path.join(ROOT_DIR, 'server', 'generated_certs'),
};

export function assertServerSecrets() {
  const missing = [];
  if (!env.JWT_SECRET) missing.push('JWT_SECRET');
  if (!env.AUDIT_SECRET) missing.push('AUDIT_SECRET');
  if (!env.ERASURE_SALT) missing.push('ERASURE_SALT');
  if (!env.INTERNAL_GATEWAY_TOKEN) missing.push('INTERNAL_GATEWAY_TOKEN');
  if (missing.length > 0) {
    throw new Error(
      `Missing required security environment variables: ${missing.join(', ')}. Configure them in .env (see .env.example).`
    );
  }
}

export function validateMongoUriFormat(uri) {
  if (!uri) {
    return {
      ok: false,
      reason: 'MONGODB_URI is empty. Add your MongoDB Atlas connection string to .env and restart.',
    };
  }
  if (!/^mongodb(\+srv)?:\/\//.test(uri)) {
    return {
      ok: false,
      reason: 'MONGODB_URI must start with mongodb+srv:// or mongodb://.',
    };
  }
  return { ok: true };
}
