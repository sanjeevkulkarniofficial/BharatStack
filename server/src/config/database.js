import mongoose from 'mongoose';
import { env, validateMongoUriFormat } from './env.js';

let mainConn = null;
let logsConn = null;
let lastError = null;

export function getMainConnection() {
  if (!mainConn) {
    throw new Error('Main database connection (bharatstack_main) is not initialized.');
  }
  return mainConn;
}

export function getLogsConnection() {
  if (!logsConn) {
    throw new Error('Log database connection (bharatstack_logs) is not initialized.');
  }
  return logsConn;
}

export function isDatabaseReady() {
  return Boolean(
    mainConn &&
      logsConn &&
      mainConn.readyState === 1 &&
      logsConn.readyState === 1
  );
}

export function getDatabaseHealth() {
  return {
    main: {
      dbName: env.DB_MAIN_NAME,
      connected: Boolean(mainConn && mainConn.readyState === 1),
      readyState: mainConn ? mainConn.readyState : 0,
    },
    logs: {
      dbName: env.DB_LOGS_NAME,
      connected: Boolean(logsConn && logsConn.readyState === 1),
      readyState: logsConn ? logsConn.readyState : 0,
    },
    configured: Boolean(env.MONGODB_URI),
    error: lastError ? lastError.message : null,
  };
}

/**
 * Establishes two strictly separated logical Mongoose connections on the same
 * MongoDB Atlas cluster:
 *   1. bharatstack_main  (operational records, users, orders, consents, mappings)
 *   2. bharatstack_logs  (audit chain, access logs, erasure history, breaches, outbox, migrated log copies)
 *
 * Notice: bharatstack_provider is intentionally NEVER connected directly from this
 * main server. All provider operations MUST traverse the Log Gateway to provider-service.
 */
export async function connectDatabases({ uri = env.MONGODB_URI, mainDbName = env.DB_MAIN_NAME, logsDbName = env.DB_LOGS_NAME } = {}) {
  const check = validateMongoUriFormat(uri);
  if (!check.ok) {
    const err = new Error(check.reason);
    lastError = err;
    throw err;
  }

  const options = {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 15,
    minPoolSize: 1,
  };

  try {
    mainConn = await mongoose.createConnection(uri, { ...options, dbName: mainDbName }).asPromise();
    logsConn = await mongoose.createConnection(uri, { ...options, dbName: logsDbName }).asPromise();
    lastError = null;
    return { mainConn, logsConn };
  } catch (err) {
    // Sanitize error to never echo credentials
    const safeMessage = String(err.message || 'MongoDB connection failed').replace(
      /mongodb(\+srv)?:\/\/[^@\s]+@/gi,
      'mongodb$1://***:***@'
    );
    const wrapped = new Error(`Failed to connect to MongoDB Atlas: ${safeMessage}`);
    lastError = wrapped;
    throw wrapped;
  }
}

export async function disconnectDatabases() {
  const tasks = [];
  if (mainConn) tasks.push(mainConn.close());
  if (logsConn) tasks.push(logsConn.close());
  await Promise.allSettled(tasks);
  mainConn = null;
  logsConn = null;
}
