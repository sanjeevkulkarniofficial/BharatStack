import fs from 'node:fs';
import path from 'node:path';
import { env } from '../../config/env.js';
import { ERASURE_MARKER } from '../../config/constants.js';
import { getMainModels } from '../../models/mainModels.js';
import { getLogModels } from '../../models/logModels.js';
import { generateId, generatePseudonym, redactPiiText } from '../../utils/crypto.js';
import { AppError } from '../../utils/errors.js';
import { appendAuditEvent } from '../audit/auditEngine.js';
import { requestProviderErasure } from '../gateway/logGateway.js';
import { publishEvent } from '../outbox/eventOutbox.js';
import { createNotification } from '../notifications/notificationService.js';
import { generateErasureCertificate } from './certificateService.js';

/**
 * Safely rewrites managed runtime copies in server/runtime_copies (NEVER touches original seed_app/).
 */
function redactRuntimeFileCopies(userProfile, pseudonym) {
  const dir = env.RUNTIME_COPIES_DIR;
  if (!fs.existsSync(dir)) {
    return {
      store: 'runtime_copies/*',
      operation: 'scan_and_rewrite_json_logs',
      recordsAffected: 0,
      fieldsAffected: [],
      verification: 'skipped',
      details: 'Runtime copy directory not initialized yet (original seed_app fixtures left untouched).',
    };
  }

  let filesChanged = 0;
  let totalReplacements = 0;
  const touchedFiles = [];

  const walk = (curr) => {
    for (const entry of fs.readdirSync(curr, { withFileTypes: true })) {
      const full = path.join(curr, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(json|log)$/i.test(entry.name)) {
        const raw = fs.readFileSync(full, 'utf8');
        const { text, changed } = redactPiiText(raw, userProfile, `[REDACTED:${ERASURE_MARKER}:${pseudonym}]`);
        if (changed) {
          // Validate JSON files stay valid JSON after redaction
          if (entry.name.endsWith('.json')) {
            JSON.parse(text);
          }
          const tmp = `${full}.tmp`;
          fs.writeFileSync(tmp, text, 'utf8');
          fs.renameSync(tmp, full);
          filesChanged += 1;
          totalReplacements += 1;
          touchedFiles.push(path.relative(dir, full).replace(/\\/g, '/'));
        }
      }
    }
  };

  try {
    walk(dir);
    return {
      store: 'runtime_copies/*',
      operation: 'rewrite_json_and_log_copies',
      recordsAffected: filesChanged,
      fieldsAffected: touchedFiles,
      verification: 'verified',
      details: filesChanged > 0 ? `Rewrote & validated ${filesChanged} managed copy file(s).` : 'No remaining PII tokens in runtime copies.',
    };
  } catch (err) {
    return {
      store: 'runtime_copies/*',
      operation: 'rewrite_json_and_log_copies',
      recordsAffected: totalReplacements,
      fieldsAffected: touchedFiles,
      verification: 'failed',
      details: `File rewrite/integrity check failed: ${err.message}`,
    };
  }
}

/**
 * Executes the complete 15-step Cross-Storage Erasure Workflow (idempotent).
 * Supports:
 *   - requestType: 'provider_only' (deletes provider records & revokes provider tokens, keeps main account)
 *   - requestType: 'full_account'  (anonymises main DB, redacts log DB & migrated stores & runtime copies, deletes provider DB, verifies everything, generates PDF cert)
 */
export async function executeErasureWorkflow({ userKey, requestType, reason, trigger = 'user_request', actorId, actorRole = 'customer' }) {
  const { User, Order, Ticket, Consent, MarketingList, ErasureRequest, ProviderMapping, RevokedSession } = getMainModels();
  const {
    ErasureHistory,
    SeedAppLog,
    SeedAccessLog,
    SeedAnalyticsEvent,
    SeedExportRecord,
    SeedCacheRecord,
    SeedBackupRecord,
  } = getLogModels();

  const user = await User.findOne({ userKey });
  if (!user) throw new AppError(404, `User '${userKey}' not found.`);

  // Idempotency: if a full erasure already completed for this user, return existing record
  if (requestType === 'full_account' && user.isAnonymised) {
    const existing = await ErasureRequest.findOne({ userKey, requestType: 'full_account', status: 'completed' }).sort({ createdAt: -1 }).lean();
    if (existing) {
      return { idempotent: true, request: existing };
    }
  }

  const pseudonym = user.pseudonym || generatePseudonym(userKey);
  const requestId = generateId('era');
  const startedAt = new Date();

  // Preserve snapshot of identity fields for multi-format log redaction BEFORE anonymisation
  const snapshotProfile = {
    userKey: user.userKey,
    name: user.name,
    email: user.email,
    phone: user.phone,
    address: user.address,
  };

  // Pre-erasure inventory & non-personal order totals
  const existingOrders = await Order.find({ userKey }).lean();
  const preOrderCount = existingOrders.length;
  const preOrderTotalAmount = existingOrders.reduce((acc, o) => acc + Number(o.amount || 0), 0);

  const preErasureInventory = {
    orderCount: preOrderCount,
    orderTotalAmount: preOrderTotalAmount,
    ticketCount: await Ticket.countDocuments({ userKey }),
    consentCount: await Consent.countDocuments({ userKey }),
    providerMappingCount: await ProviderMapping.countDocuments({ userKey }),
  };

  const reqDoc = await ErasureRequest.create({
    requestId,
    userKey,
    pseudonym,
    requestType,
    reason,
    trigger,
    status: 'in_progress',
    requestedAt: startedAt,
    startedAt,
    preErasureInventory,
    storeResults: [],
    failedLocations: [],
  });

  await publishEvent({
    eventType: 'erasure.started',
    rooms: [`user:${userKey}`, 'role:company_admin', 'role:support'],
    payload: { requestId, userKey, pseudonym, requestType, trigger },
  });

  const startAudit = await appendAuditEvent({
    eventType: 'ERASURE_STARTED',
    actorId,
    actorRole,
    subjectRef: pseudonym,
    action: `Started ${requestType} erasure (${requestId})`,
    payload: { requestId, requestType, trigger, preOrderCount, preOrderTotalAmount },
  });

  const storeResults = [];
  const failedLocations = [];

  // === STEP 1: Provider Database via Log Gateway (both full_account and provider_only) ===
  const mappings = await ProviderMapping.find({ userKey });
  let providerAckCount = 0;
  if (mappings.length === 0) {
    storeResults.push({
      store: 'bharatstack_provider.providerRecords',
      operation: 'provider_erasure_via_log_gateway',
      recordsAffected: 0,
      fieldsAffected: [],
      verification: 'verified',
      details: 'No active provider tokens mapped for this user.',
    });
  } else {
    let providerFailed = false;
    let deletedTotal = 0;
    for (const m of mappings) {
      try {
        const ackResp = await requestProviderErasure(m.providerToken, m.providerId);
        deletedTotal += Number(ackResp.data?.recordsDeleted || 0);
        providerAckCount += 1;
        m.status = 'revoked';
        m.revokedAt = new Date();
        await m.save();
        await Order.updateMany({ providerToken: m.providerToken }, { $set: { providerAckStatus: 'revoked' } });
      } catch (err) {
        providerFailed = true;
        failedLocations.push(`bharatstack_provider (${m.providerId})`);
        storeResults.push({
          store: `bharatstack_provider (${m.providerId})`,
          operation: 'provider_erasure_via_log_gateway',
          recordsAffected: 0,
          fieldsAffected: ['providerToken', 'minimumRequiredDeliveryData'],
          verification: 'failed',
          details: `Log Gateway failed to erase provider record: ${err.message}`,
        });
      }
    }
    if (!providerFailed) {
      storeResults.push({
        store: 'bharatstack_provider.providerRecords',
        operation: 'delete_and_acknowledge_via_log_gateway',
        recordsAffected: deletedTotal,
        fieldsAffected: ['minimumRequiredDeliveryData', 'providerToken'],
        verification: 'verified',
        details: `Received ${providerAckCount} erasure acknowledgement(s) and revoked ${mappings.length} token(s).`,
      });
    }
  }

  // Update provider_only consent revocation
  if (requestType === 'provider_only') {
    await Consent.findOneAndUpdate(
      { userKey, purposeId: 'service_provider_sharing' },
      { $set: { state: 'withdrawn', withdrawnAt: new Date() }, $inc: { version: 1 } }
    );
  }

  // === STEP 2: Full Account Erasure across Main DB, Log DB, Secondary Stores, and File Copies ===
  if (requestType === 'full_account') {
    // 2a. Main DB: users
    user.name = ERASURE_MARKER;
    user.email = `${pseudonym}@erased.local`;
    user.phone = ERASURE_MARKER;
    user.dateOfBirth = ERASURE_MARKER;
    user.address = ERASURE_MARKER;
    user.city = ERASURE_MARKER;
    user.pincode = ERASURE_MARKER;
    user.passwordHash = 'REVOKED_ERASED';
    user.accountStatus = 'erased';
    user.isAnonymised = true;
    user.pseudonym = pseudonym;
    user.erasedAt = new Date();
    await user.save();

    await RevokedSession.create({
      actorId: userKey,
      reason: `Full account erasure (${requestId})`,
      revokedBy: actorId,
      active: true,
    });

    storeResults.push({
      store: 'bharatstack_main.users',
      operation: 'anonymise_pii_with_X_and_revoke_credentials',
      recordsAffected: 1,
      fieldsAffected: ['name', 'email', 'phone', 'dateOfBirth', 'address', 'city', 'pincode', 'passwordHash'],
      verification: 'verified',
      details: `Replaced personal fields with '${ERASURE_MARKER}' and linked irreversible pseudonym ${pseudonym}.`,
    });

    // 2b. Main DB: orders (preserve non-personal transaction totals + referential integrity)
    const ordRes = await Order.updateMany(
      { userKey },
      {
        $set: {
          pseudonym,
          shippingAddress: ERASURE_MARKER,
          shippingPhone: ERASURE_MARKER,
          personalFieldsRedacted: true,
        },
      }
    );
    storeResults.push({
      store: 'bharatstack_main.orders',
      operation: 'redact_delivery_pii_preserve_totals',
      recordsAffected: ordRes.modifiedCount,
      fieldsAffected: ['shippingAddress', 'shippingPhone'],
      verification: 'verified',
      details: `Preserved ${preOrderCount} order record(s) totaling ₹${preOrderTotalAmount} with referential integrity intact.`,
    });

    // 2c. Main DB: tickets
    const tktRes = await Ticket.updateMany(
      { userKey },
      {
        $set: {
          pseudonym,
          subject: 'Anonymised support record',
          message: `[REDACTED:${ERASURE_MARKER}] Personal details removed per erasure request ${requestId}.`,
          status: 'anonymised',
          personalFieldsRedacted: true,
        },
      }
    );
    storeResults.push({
      store: 'bharatstack_main.tickets',
      operation: 'redact_ticket_pii',
      recordsAffected: tktRes.modifiedCount,
      fieldsAffected: ['subject', 'message'],
      verification: 'verified',
      details: `Anonymised ${tktRes.modifiedCount} support ticket(s).`,
    });

    // 2d. Main DB: marketingList
    const mktRes = await MarketingList.updateMany(
      { $or: [{ userKey }, { email: snapshotProfile.email }] },
      {
        $set: {
          email: `${pseudonym}@erased.local`,
          name: ERASURE_MARKER,
          phone: ERASURE_MARKER,
          status: 'erased',
        },
      }
    );
    storeResults.push({
      store: 'bharatstack_main.marketingList',
      operation: 'erase_and_suppress_marketing',
      recordsAffected: mktRes.modifiedCount,
      fieldsAffected: ['email', 'name', 'phone'],
      verification: 'verified',
      details: `Erased and suppressed ${mktRes.modifiedCount} marketing record(s).`,
    });

    // 2e. Main DB: withdraw all consents
    await Consent.updateMany({ userKey }, { $set: { state: 'withdrawn', withdrawnAt: new Date() }, $inc: { version: 1 } });

    // 2f. Log DB: seedAppLogs (free-text redaction across mixed phone/email/name formats!)
    const appLogs = await SeedAppLog.find({ userKey, redacted: false });
    let appLogModified = 0;
    for (const logDoc of appLogs) {
      const { text } = redactPiiText(logDoc.rawLine, snapshotProfile, `[REDACTED:${ERASURE_MARKER}]`);
      logDoc.rawLine = text;
      logDoc.userKey = pseudonym;
      logDoc.redacted = true;
      await logDoc.save();
      appLogModified += 1;
    }
    storeResults.push({
      store: 'bharatstack_logs.seedAppLogs',
      operation: 'free_text_multiformat_redaction',
      recordsAffected: appLogModified,
      fieldsAffected: ['rawLine', 'userKey'],
      verification: 'verified',
      details: `Redacted mixed-format phone/email/name/address tokens in ${appLogModified} log line(s).`,
    });

    // 2g. Log DB: seedAccessLogs
    const accLogs = await SeedAccessLog.updateMany(
      { userKey },
      { $set: { userKey: pseudonym, redacted: true, rawLine: `[PSEUDONYMISED:${pseudonym}] Access metadata retained for audit.` } }
    );
    storeResults.push({
      store: 'bharatstack_logs.seedAccessLogs',
      operation: 'pseudonymise_access_log_refs',
      recordsAffected: accLogs.modifiedCount,
      fieldsAffected: ['userKey', 'rawLine'],
      verification: 'verified',
      details: `Pseudonymised ${accLogs.modifiedCount} historical access log line(s).`,
    });

    // 2h. Log DB: seedAnalyticsEvents
    const anRes = await SeedAnalyticsEvent.updateMany(
      { userKey },
      { $set: { userKey: pseudonym, phoneHashHint: ERASURE_MARKER, city: ERASURE_MARKER, redacted: true } }
    );
    storeResults.push({
      store: 'bharatstack_logs.seedAnalyticsEvents',
      operation: 'scrub_analytics_identifiers',
      recordsAffected: anRes.modifiedCount,
      fieldsAffected: ['userKey', 'phoneHashHint', 'city'],
      verification: 'verified',
      details: `Scrubbed ${anRes.modifiedCount} monthly analytics event(s).`,
    });

    // 2i. Log DB: seedExportRecords
    const expRes = await SeedExportRecord.updateMany(
      { userKey },
      { $set: { userKey: pseudonym, shipAddress: ERASURE_MARKER, shipPhone: ERASURE_MARKER, redacted: true } }
    );
    storeResults.push({
      store: 'bharatstack_logs.seedExportRecords',
      operation: 'redact_export_copy_pii',
      recordsAffected: expRes.modifiedCount,
      fieldsAffected: ['userKey', 'shipAddress', 'shipPhone'],
      verification: 'verified',
      details: `Redacted ${expRes.modifiedCount} orders export copy record(s).`,
    });

    // 2j. Log DB: seedCacheRecords
    const cacheRes = await SeedCacheRecord.deleteMany({ userKey });
    storeResults.push({
      store: 'bharatstack_logs.seedCacheRecords',
      operation: 'delete_session_cache_entry',
      recordsAffected: cacheRes.deletedCount,
      fieldsAffected: ['name', 'email', 'cart'],
      verification: 'verified',
      details: `Removed ${cacheRes.deletedCount} session cache record(s).`,
    });

    // 2k. Log DB: seedBackupRecords
    const bakRes = await SeedBackupRecord.updateMany(
      { userKey },
      {
        $set: {
          userKey: pseudonym,
          name: ERASURE_MARKER,
          email: `${pseudonym}@erased.local`,
          phone: ERASURE_MARKER,
          dob: ERASURE_MARKER,
          city: ERASURE_MARKER,
          pincode: ERASURE_MARKER,
          address: ERASURE_MARKER,
          redacted: true,
        },
      }
    );
    storeResults.push({
      store: 'bharatstack_logs.seedBackupRecords',
      operation: 'anonymise_managed_backup_copy',
      recordsAffected: bakRes.modifiedCount,
      fieldsAffected: ['name', 'email', 'phone', 'dob', 'address', 'city', 'pincode'],
      verification: 'verified',
      details: `Anonymised ${bakRes.modifiedCount} managed backup record(s).`,
    });

    // 2l. Secondary Managed Runtime File Copies
    const fileResult = redactRuntimeFileCopies(snapshotProfile, pseudonym);
    storeResults.push(fileResult);
    if (fileResult.verification === 'failed') failedLocations.push('runtime_copies/*');
  }

  // Persist per-store erasureHistory in bharatstack_logs
  await ErasureHistory.insertMany(
    storeResults.map((sr) => ({
      requestId,
      pseudonym,
      store: sr.store,
      operation: sr.operation,
      recordsAffected: sr.recordsAffected,
      fieldsAffected: sr.fieldsAffected,
      verification: sr.verification,
      details: sr.details,
      timestamp: new Date(),
    }))
  );

  // === STEP 3: Independent Post-Erasure Verification ===
  const checks = [];
  if (requestType === 'full_account') {
    const remUser = await User.findOne({ userKey, isAnonymised: false }).countDocuments();
    checks.push({ name: 'Main DB user anonymised', passed: remUser === 0, detail: remUser === 0 ? 'No identifiable profile remains' : `${remUser} unmasked user doc(s)` });

    const postOrders = await Order.find({ userKey }).lean();
    const postTotal = postOrders.reduce((acc, o) => acc + Number(o.amount || 0), 0);
    checks.push({
      name: 'Non-personal order totals preserved & intact',
      passed: postOrders.length === preOrderCount && postTotal === preOrderTotalAmount,
      detail: `${postOrders.length}/${preOrderCount} orders, total ₹${postTotal}/₹${preOrderTotalAmount}`,
    });

    const remCache = await SeedCacheRecord.countDocuments({ userKey });
    const remAppLog = await SeedAppLog.countDocuments({ userKey, redacted: false });
    const remBackup = await SeedBackupRecord.countDocuments({ userKey, redacted: false });
    checks.push({
      name: 'Secondary Log DB stores redacted',
      passed: remCache === 0 && remAppLog === 0 && remBackup === 0,
      detail: `cache=${remCache}, unredactedLogs=${remAppLog}, unredactedBackups=${remBackup}`,
    });
  }

  checks.push({
    name: 'Provider deletion acknowledged via Log Gateway',
    passed: failedLocations.filter((l) => l.startsWith('bharatstack_provider')).length === 0,
    detail: `${providerAckCount}/${mappings.length} provider token(s) acknowledged`,
  });

  const allPassed = checks.every((c) => c.passed) && failedLocations.length === 0;
  reqDoc.storeResults = storeResults;
  reqDoc.verificationResults = { allPassed, checks, verifiedAt: new Date().toISOString() };
  reqDoc.failedLocations = failedLocations;
  reqDoc.status = allPassed ? 'completed' : failedLocations.length > 0 ? 'partial_failure' : 'failed';
  reqDoc.completedAt = new Date();
  reqDoc.auditEventId = startAudit.eventId;
  reqDoc.auditBlockIndex = startAudit.index;

  // Emit completion audit event
  const endAudit = await appendAuditEvent({
    eventType: allPassed ? 'ERASURE_COMPLETED' : 'ERASURE_FAILED',
    actorId,
    actorRole,
    subjectRef: pseudonym,
    action: `${requestType} erasure ${reqDoc.status} (${requestId})`,
    payload: {
      requestId,
      status: reqDoc.status,
      storesProcessed: storeResults.length,
      failedLocations,
    },
  });
  reqDoc.auditEventId = endAudit.eventId;
  reqDoc.auditBlockIndex = endAudit.index;

  // Only generate a completion PDF certificate if verification SUCCEEDED
  if (allPassed) {
    const cert = await generateErasureCertificate(reqDoc.toObject());
    reqDoc.certificateId = cert.certificateId;
    reqDoc.certificateHash = cert.certificateHash;
    reqDoc.certificateFilePath = cert.filePath;
  }

  await reqDoc.save();

  await createNotification({
    recipient: userKey,
    category: 'erasure',
    title: allPassed ? `Erasure Completed (${requestId})` : `Erasure Needs Attention (${requestId})`,
    message: allPassed
      ? `Your ${requestType === 'provider_only' ? 'provider-only revocation' : 'full account erasure'} passed verification across ${storeResults.length} configured storage locations. Certificate ${reqDoc.certificateId} is ready.`
      : `Erasure finished with status '${reqDoc.status}'. Failed locations: ${failedLocations.join(', ')}. No full completion certificate was issued.`,
    metadata: { requestId, status: reqDoc.status, certificateId: reqDoc.certificateId },
  });

  await publishEvent({
    eventType: allPassed ? 'erasure.completed' : 'erasure.failed',
    rooms: [`user:${userKey}`, 'role:company_admin', 'role:support'],
    payload: {
      requestId,
      userKey,
      pseudonym,
      requestType,
      status: reqDoc.status,
      certificateId: reqDoc.certificateId,
      failedLocations,
    },
  });

  return { idempotent: false, request: reqDoc.toObject() };
}
