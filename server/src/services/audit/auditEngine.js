import { getLogModels } from '../../models/logModels.js';
import { computeAuditBlockHash, generateId, hmacSha256Hex } from '../../utils/crypto.js';

const COUNTER_ID = 'main_audit_chain';
const GENESIS_PREV_HASH = '0'.repeat(64);

/**
 * Strips potentially unnecessary PII keys from audit payloads to enforce data minimization.
 */
function sanitizeAuditPayload(payload) {
  if (!payload || typeof payload !== 'object') return {};
  const blockedKeys = new Set(['password', 'passwordHash', 'email', 'phone', 'address', 'name', 'token', 'jwt']);
  const out = {};
  for (const [k, v] of Object.entries(payload)) {
    if (blockedKeys.has(k)) continue;
    out[k] = v;
  }
  return out;
}

/**
 * Ensures the genesis block (index 0) and atomic counter exist.
 */
export async function ensureGenesisBlock() {
  const { AuditEvent, AuditCounter, AuditAnchor } = getLogModels();
  const existingCounter = await AuditCounter.findById(COUNTER_ID);
  if (existingCounter) return existingCounter;

  const existingZero = await AuditEvent.findOne({ index: 0 });
  if (existingZero) {
    const latest = await AuditEvent.findOne({}).sort({ index: -1 }).lean();
    return AuditCounter.findOneAndUpdate(
      { _id: COUNTER_ID },
      { $setOnInsert: { seq: latest.index, lastHash: latest.currentHash } },
      { upsert: true, new: true }
    );
  }

  const timestamp = new Date();
  const eventFields = {
    index: 0,
    eventId: 'evt_genesis_000000',
    timestamp,
    eventType: 'SYSTEM_GENESIS',
    actorId: 'system',
    actorRole: 'system',
    subjectRef: 'platform',
    purposeId: null,
    action: 'Initialized SHA-256 tamper-evident audit chain',
    payload: { version: '1.0', platform: 'bharatstack-consent-platform' },
    previousHash: GENESIS_PREV_HASH,
  };
  const currentHash = computeAuditBlockHash(eventFields);
  const signature = hmacSha256Hex(currentHash);

  try {
    await AuditEvent.create({ ...eventFields, currentHash, signature });
    await AuditAnchor.findOneAndUpdate(
      { blockIndex: 0 },
      { $setOnInsert: { blockIndex: 0, chainHead: currentHash, timestamp } },
      { upsert: true }
    );
  } catch (err) {
    if (err?.code !== 11000) throw err;
  }

  const latest = await AuditEvent.findOne({}).sort({ index: -1 }).lean();
  return AuditCounter.findOneAndUpdate(
    { _id: COUNTER_ID },
    { $setOnInsert: { seq: latest ? latest.index : 0, lastHash: latest ? latest.currentHash : currentHash } },
    { upsert: true, new: true }
  );
}

/**
 * Serialized append queue inside process + atomic MongoDB counter check
 * to prevent concurrent writers from creating competing chain heads.
 */
let appendQueue = Promise.resolve();

export function appendAuditEvent({
  eventType,
  actorId = 'system',
  actorRole = 'system',
  subjectRef = 'platform',
  purposeId = null,
  action,
  payload = {},
}) {
  const task = async () => {
    await ensureGenesisBlock();
    const { AuditEvent, AuditCounter, AuditAnchor } = getLogModels();

    const counter = await AuditCounter.findOneAndUpdate(
      { _id: COUNTER_ID },
      { $inc: { seq: 1 } },
      { new: true }
    );

    const index = counter.seq;
    const prevBlock = await AuditEvent.findOne({ index: index - 1 }).lean();
    const previousHash = prevBlock ? prevBlock.currentHash : GENESIS_PREV_HASH;

    const timestamp = new Date();
    const eventId = generateId('evt');
    const cleanPayload = sanitizeAuditPayload(payload);

    const eventFields = {
      index,
      eventId,
      timestamp,
      eventType,
      actorId: String(actorId),
      actorRole: String(actorRole),
      subjectRef: String(subjectRef),
      purposeId: purposeId ? String(purposeId) : null,
      action: String(action),
      payload: cleanPayload,
      previousHash,
    };

    const currentHash = computeAuditBlockHash(eventFields);
    const signature = hmacSha256Hex(currentHash);

    const doc = await AuditEvent.create({
      ...eventFields,
      currentHash,
      signature,
    });

    await AuditCounter.updateOne({ _id: COUNTER_ID }, { $set: { lastHash: currentHash } });

    // Store separate chain anchor every block (lightweight for demo audit verification)
    if (index % 5 === 0 || eventType === 'ERASURE_COMPLETED' || eventType === 'BREACH_DETECTED') {
      await AuditAnchor.findOneAndUpdate(
        { blockIndex: index },
        { blockIndex: index, chainHead: currentHash, timestamp },
        { upsert: true }
      );
    }

    return doc.toObject();
  };

  const result = appendQueue.then(task, task);
  appendQueue = result.catch(() => {});
  return result;
}

/**
 * Pure chain verification helper (also unit-testable without MongoDB).
 */
export function verifyAuditChainRecords(events, anchors = [], secret) {
  if (!Array.isArray(events) || events.length === 0) {
    return {
      valid: false,
      status: 'empty',
      totalBlocks: 0,
      chainHead: null,
      firstBrokenBlock: null,
      reason: 'Audit chain contains no events.',
      anchorChecked: false,
    };
  }

  const sorted = [...events].sort((a, b) => a.index - b.index);
  let expectedPrevHash = GENESIS_PREV_HASH;

  for (let i = 0; i < sorted.length; i += 1) {
    const ev = sorted[i];
    if (ev.index !== i) {
      return {
        valid: false,
        status: 'broken',
        totalBlocks: sorted.length,
        chainHead: sorted[sorted.length - 1].currentHash,
        firstBrokenBlock: ev.index,
        reason: `Sequence gap detected: expected index ${i}, found ${ev.index}.`,
        anchorChecked: false,
      };
    }

    if (ev.previousHash !== expectedPrevHash) {
      return {
        valid: false,
        status: 'broken',
        totalBlocks: sorted.length,
        chainHead: sorted[sorted.length - 1].currentHash,
        firstBrokenBlock: ev.index,
        reason: `Previous hash mismatch at block ${ev.index}. Chain link tampered or reordered.`,
        anchorChecked: false,
      };
    }

    const recomputed = computeAuditBlockHash(ev);
    if (recomputed !== ev.currentHash) {
      return {
        valid: false,
        status: 'broken',
        totalBlocks: sorted.length,
        chainHead: sorted[sorted.length - 1].currentHash,
        firstBrokenBlock: ev.index,
        reason: `Content hash mismatch at block ${ev.index}. Stored payload or metadata was modified.`,
        anchorChecked: false,
      };
    }

    const expectedSig = hmacSha256Hex(ev.currentHash, secret);
    if (ev.signature !== expectedSig) {
      return {
        valid: false,
        status: 'broken',
        totalBlocks: sorted.length,
        chainHead: sorted[sorted.length - 1].currentHash,
        firstBrokenBlock: ev.index,
        reason: `HMAC signature invalid at block ${ev.index}.`,
        anchorChecked: false,
      };
    }

    expectedPrevHash = ev.currentHash;
  }

  // Verify against separate chain anchors
  const byIndex = new Map(sorted.map((e) => [e.index, e.currentHash]));
  for (const anchor of anchors) {
    const actual = byIndex.get(anchor.blockIndex);
    if (!actual || actual !== anchor.chainHead) {
      return {
        valid: false,
        status: 'anchor_mismatch',
        totalBlocks: sorted.length,
        chainHead: sorted[sorted.length - 1].currentHash,
        firstBrokenBlock: anchor.blockIndex,
        reason: `External anchor mismatch at block ${anchor.blockIndex}.`,
        anchorChecked: true,
      };
    }
  }

  return {
    valid: true,
    status: 'verified',
    totalBlocks: sorted.length,
    chainHead: sorted[sorted.length - 1].currentHash,
    firstBrokenBlock: null,
    reason: 'All SHA-256 block hashes, HMAC signatures, sequence indexes, and anchors verified. (Tamper-evident, not tamper-proof.)',
    anchorChecked: anchors.length > 0,
    anchorsVerified: anchors.length,
  };
}

export async function verifyAuditChain() {
  const { AuditEvent, AuditAnchor } = getLogModels();
  const [events, anchors] = await Promise.all([
    AuditEvent.find({}).sort({ index: 1 }).lean(),
    AuditAnchor.find({}).sort({ blockIndex: 1 }).lean(),
  ]);
  return verifyAuditChainRecords(events, anchors);
}
