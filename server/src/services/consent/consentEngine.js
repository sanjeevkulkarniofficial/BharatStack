import { CONSENT_PURPOSES, PURPOSE_MAP } from '../../config/constants.js';
import { getMainModels } from '../../models/mainModels.js';
import { getLogModels } from '../../models/logModels.js';
import { AppError } from '../../utils/errors.js';
import { appendAuditEvent } from '../audit/auditEngine.js';
import { publishEvent } from '../outbox/eventOutbox.js';
import { createNotification } from '../notifications/notificationService.js';

/**
 * Pure helper for checking consent state (also unit-testable without DB).
 */
export function evaluateConsentDecision(consentDoc, purposeId) {
  const purpose = PURPOSE_MAP.get(purposeId);
  if (!purpose) {
    return { allowed: false, code: 'UNKNOWN_PURPOSE', reason: `Consent purpose '${purposeId}' is not registered.` };
  }
  if (!consentDoc) {
    return {
      allowed: false,
      code: 'CONSENT_MISSING',
      reason: `Action blocked: no consent record found for '${purpose.purposeName}' (${purposeId}).`,
    };
  }
  if (consentDoc.state !== 'given') {
    return {
      allowed: false,
      code: 'CONSENT_WITHDRAWN',
      reason: `Action blocked: consent for '${purpose.purposeName}' is currently '${consentDoc.state}'. Grant permission in My Consent to enable this action.`,
    };
  }
  return { allowed: true, code: 'CONSENT_GRANTED', reason: `Consent active for '${purpose.purposeName}'.` };
}

/**
 * Initializes independent consent records for a newly registered or migrated user.
 * Optional purposes ALWAYS start as "not_given".
 */
export async function initializeUserConsents(userKey, { actorId = userKey, actorRole = 'customer', includeOptionalDefault = false } = {}) {
  const { Consent } = getMainModels();
  const now = new Date();
  const ops = CONSENT_PURPOSES.map((p) => {
    const initialState = includeOptionalDefault ? p.defaultOnSignup : p.defaultOnSignup;
    return {
      updateOne: {
        filter: { userKey, purposeId: p.purposeId },
        update: {
          $setOnInsert: {
            userKey,
            purposeId: p.purposeId,
            purposeName: p.purposeName,
            state: initialState,
            grantedAt: initialState === 'given' ? now : null,
            withdrawnAt: null,
            version: 1,
          },
        },
        upsert: true,
      },
    };
  });
  await Consent.bulkWrite(ops);
  return Consent.find({ userKey }).lean();
}

/**
 * Returns a user's consent list enriched with purpose metadata.
 */
export async function getUserConsentsEnriched(userKey) {
  await initializeUserConsents(userKey);
  const { Consent } = getMainModels();
  const rows = await Consent.find({ userKey }).lean();
  const byId = new Map(rows.map((r) => [r.purposeId, r]));

  return CONSENT_PURPOSES.map((p) => {
    const doc = byId.get(p.purposeId);
    return {
      purposeId: p.purposeId,
      purposeName: p.purposeName,
      explanation: p.explanation,
      dataFields: p.dataFields,
      classification: p.classification,
      enabledActions: p.enabledActions,
      state: doc?.state || p.defaultOnSignup,
      grantedAt: doc?.grantedAt || null,
      withdrawnAt: doc?.withdrawnAt || null,
      updatedAt: doc?.updatedAt || null,
      version: doc?.version || 1,
    };
  });
}

/**
 * Fail-closed server-side consent verification for Main Gateway enforcement.
 * Logs every blocked action into bharatstack_logs.blockedActions + audit chain.
 */
export async function assertConsentGranted({ userKey, purposeId, route, method, actorId = userKey, actorRole = 'system' }) {
  let consentDoc;
  try {
    const { Consent } = getMainModels();
    consentDoc = await Consent.findOne({ userKey, purposeId }).lean();
  } catch (err) {
    // Fail closed if consent database cannot be reached
    throw new AppError(503, 'Consent database unreachable — failing closed to protect user privacy.', {
      code: 'CONSENT_DB_FAIL_CLOSED',
    });
  }

  const decision = evaluateConsentDecision(consentDoc, purposeId);
  if (!decision.allowed) {
    try {
      const { BlockedAction } = getLogModels();
      await BlockedAction.create({
        userKey,
        purposeId,
        route,
        method,
        reason: decision.reason,
        actorId,
        timestamp: new Date(),
      });
      await appendAuditEvent({
        eventType: 'ACTION_BLOCKED_CONSENT',
        actorId,
        actorRole,
        subjectRef: userKey,
        purposeId,
        action: `Blocked ${method} ${route} (${decision.code})`,
        payload: { route, method, code: decision.code },
      });
    } catch (_logErr) {
      // Never allow an action through even if secondary logging hiccups
    }
    throw new AppError(403, decision.reason, { code: decision.code, details: { purposeId, route } });
  }
  return consentDoc;
}

/**
 * Grants or withdraws a single independent purpose for its owner.
 * Admins are strictly forbidden from granting consent on behalf of users.
 */
export async function updateConsentState({ userKey, purposeId, newState, actorId, actorRole, reason = '' }) {
  const purpose = PURPOSE_MAP.get(purposeId);
  if (!purpose) {
    throw new AppError(404, `Unknown consent purpose '${purposeId}'.`, { code: 'UNKNOWN_PURPOSE' });
  }
  if (actorRole !== 'customer' || actorId !== userKey) {
    throw new AppError(403, 'Only the authenticated account owner may grant or withdraw their own consent.', {
      code: 'CONSENT_OWNER_ONLY',
    });
  }
  if (!['given', 'withdrawn'].includes(newState)) {
    throw new AppError(400, 'Invalid consent state transition.');
  }

  await initializeUserConsents(userKey, { actorId, actorRole });
  const { Consent, ConsentHistory, MarketingList, User } = getMainModels();
  const existing = await Consent.findOne({ userKey, purposeId });
  const previousState = existing ? existing.state : 'not_given';
  const now = new Date();

  const updated = await Consent.findOneAndUpdate(
    { userKey, purposeId },
    {
      $set: {
        purposeName: purpose.purposeName,
        state: newState,
        ...(newState === 'given' ? { grantedAt: now } : { withdrawnAt: now }),
      },
      $inc: { version: 1 },
    },
    { new: true, upsert: true }
  ).lean();

  await ConsentHistory.create({
    userKey,
    purposeId,
    previousState,
    newState,
    actorId,
    actorRole,
    reason: reason || (newState === 'given' ? 'Granted by user' : 'Withdrawn by user'),
    timestamp: now,
  });

  await User.updateOne({ userKey }, { $set: { lastActivityAt: now } });

  // Side effects on withdrawal
  const sideEffects = [];
  if (newState === 'withdrawn' && purposeId === 'marketing_sms') {
    await MarketingList.updateMany({ userKey }, { $set: { status: 'suppressed' } });
    sideEffects.push('marketing_list_suppressed');
  }
  if (newState === 'given' && purposeId === 'marketing_sms') {
    await MarketingList.updateMany({ userKey, status: 'suppressed' }, { $set: { status: 'active' } });
    sideEffects.push('marketing_list_reactivated');
  }
  if (newState === 'withdrawn' && purposeId === 'service_provider_sharing') {
    sideEffects.push('provider_revocation_triggered');
  }

  const auditEvent = await appendAuditEvent({
    eventType: newState === 'given' ? 'CONSENT_GRANTED' : 'CONSENT_WITHDRAWN',
    actorId,
    actorRole,
    subjectRef: userKey,
    purposeId,
    action: `Consent '${purpose.purposeName}' changed from ${previousState} to ${newState}`,
    payload: { previousState, newState, version: updated.version, sideEffects },
  });

  await createNotification({
    recipient: userKey,
    category: 'consent',
    title: `Consent ${newState === 'given' ? 'Granted' : 'Withdrawn'}: ${purpose.purposeName}`,
    message:
      newState === 'given'
        ? `You granted permission for ${purpose.purposeName}. Related actions are now enabled.`
        : `You withdrew permission for ${purpose.purposeName}. Future protected actions using this purpose will be blocked by the Main Gateway.`,
    metadata: { purposeId, previousState, newState },
  });

  await publishEvent({
    eventType: 'consent.updated',
    rooms: [`user:${userKey}`, 'role:company_admin', 'role:support'],
    payload: {
      userKey,
      purposeId,
      purposeName: purpose.purposeName,
      previousState,
      state: newState,
      version: updated.version,
      updatedAt: updated.updatedAt,
      auditEventId: auditEvent.eventId,
      sideEffects,
    },
  });

  return { consent: updated, auditEvent, sideEffects };
}
