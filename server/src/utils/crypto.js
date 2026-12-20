import crypto from 'node:crypto';
import { env } from '../config/env.js';

/**
 * Deterministic canonical JSON stringification (deeply sorted keys).
 * Guarantees identical SHA-256 digests regardless of JS property insertion order.
 */
export function canonicalJson(value) {
  if (value === null || value === undefined) return 'null';
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  const pairs = keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`);
  return `{${pairs.join(',')}}`;
}

export function sha256Hex(input) {
  return crypto.createHash('sha256').update(String(input), 'utf8').digest('hex');
}

export function hmacSha256Hex(input, secret = env.AUDIT_SECRET) {
  return crypto.createHmac('sha256', String(secret)).update(String(input), 'utf8').digest('hex');
}

/**
 * Computes the hash-chain block digest for an audit event.
 */
export function computeAuditBlockHash(eventFields) {
  const canonical = canonicalJson({
    index: eventFields.index,
    eventId: eventFields.eventId,
    timestamp: eventFields.timestamp instanceof Date ? eventFields.timestamp.toISOString() : eventFields.timestamp,
    eventType: eventFields.eventType,
    actorId: eventFields.actorId,
    actorRole: eventFields.actorRole,
    subjectRef: eventFields.subjectRef,
    purposeId: eventFields.purposeId || null,
    action: eventFields.action,
    payload: eventFields.payload || {},
    previousHash: eventFields.previousHash,
  });
  return sha256Hex(canonical);
}

/**
 * Generates an irreversible pseudonymous reference for a userKey using ERASURE_SALT.
 * Example output: "anon_8f4c1a9d2b7e..."
 */
export function generatePseudonym(userKey, salt = env.ERASURE_SALT) {
  const digest = crypto
    .createHmac('sha256', String(salt || 'fallback-unit-test-salt'))
    .update(`erasure::${userKey}`, 'utf8')
    .digest('hex')
    .slice(0, 16);
  return `anon_${digest}`;
}

/**
 * Generates a random, non-reversible provider token (never contains userKey).
 */
export function generateProviderToken() {
  return `ptok_${crypto.randomBytes(12).toString('hex')}`;
}

export function generateId(prefix) {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

/**
 * Extracts digits-only core phone number (last 10 digits for Indian mobile numbers).
 */
export function normalizePhoneDigits(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

/**
 * Generates all known format variations used in ps6_seed_app so erasure & lineage
 * match the same person across SQLite, flat logs, analytics, exports, cache, and backups.
 */
export function generatePhoneVariants(phone) {
  const core = normalizePhoneDigits(phone);
  if (!core) return [];
  const p1 = core.slice(0, 5);
  const p2 = core.slice(5);
  return Array.from(
    new Set([
      core,
      `+91 ${p1} ${p2}`,
      `+91-${core}`,
      `+91${core}`,
      `0${p1}-${p2}`,
      `${p1} ${p2}`,
      `${p1}-${p2}`,
    ])
  );
}

/**
 * Safely escapes regex special characters.
 */
export function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Redacts all matching personal identifiers for a user from free-text log lines.
 */
export function redactPiiText(text, { name, email, phone, address, userKey }, replacement = '[REDACTED:X]') {
  let output = String(text || '');
  let changed = false;

  const replaceToken = (token, label) => {
    if (!token || String(token).trim().length < 3) return;
    const rx = new RegExp(escapeRegex(String(token)), 'gi');
    if (rx.test(output)) {
      output = output.replace(rx, label);
      changed = true;
    }
  };

  // Replace longest / most specific tokens first
  if (email) replaceToken(email, replacement);
  if (address) replaceToken(address, replacement);
  for (const variant of generatePhoneVariants(phone)) {
    replaceToken(variant, replacement);
  }
  if (name) replaceToken(name, replacement);
  if (userKey && replacement !== userKey) {
    // Only replace userKey if caller provided a pseudonym as replacement
    replaceToken(userKey, replacement);
  }

  return { text: output, changed };
}

/**
 * Masks a phone number for minimum-necessary delivery display.
 */
export function maskPhone(phone) {
  const core = normalizePhoneDigits(phone);
  if (core.length < 4) return 'XXXX';
  return `XXXXXX${core.slice(-4)}`;
}
