import { DEFAULT_BREACH_RULES, GUIDANCE_DISCLAIMER, REGULATOR_DRAFT_BANNER } from '../../config/constants.js';
import { getMainModels } from '../../models/mainModels.js';
import { getLogModels } from '../../models/logModels.js';
import { generateId } from '../../utils/crypto.js';
import { AppError } from '../../utils/errors.js';
import { appendAuditEvent } from '../audit/auditEngine.js';
import { publishEvent } from '../outbox/eventOutbox.js';
import { createNotification } from '../notifications/notificationService.js';

export async function getBreachThresholds() {
  const { SystemSetting } = getMainModels();
  const doc = await SystemSetting.findOne({ key: 'breach_thresholds' }).lean();
  return { ...DEFAULT_BREACH_RULES, ...(doc?.value || {}) };
}

export async function updateBreachThresholds(updates, actorId) {
  const { SystemSetting } = getMainModels();
  const current = await getBreachThresholds();
  const next = { ...current, ...updates };
  await SystemSetting.findOneAndUpdate(
    { key: 'breach_thresholds' },
    { value: next, description: 'Configurable anomaly detection thresholds (R1-R5)', updatedBy: actorId },
    { upsert: true }
  );
  return next;
}

/**
 * Pure statistical Z-score helper (unit-testable without MongoDB).
 */
export function calculateZScore(value, samples) {
  if (!samples || samples.length < 3) return 0;
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  const variance = samples.reduce((acc, x) => acc + (x - mean) ** 2, 0) / samples.length;
  const std = Math.sqrt(variance);
  if (std === 0) return value > mean ? 99 : 0;
  return (value - mean) / std;
}

/**
 * Evaluates R1..R5 anomaly rules against REAL recent accessLogs.
 * Never invents affected users or exposed fields.
 */
export async function evaluateAccessForBreach(triggerLog) {
  const { AccessLog, BreachIncident } = getLogModels();
  const thresholds = await getBreachThresholds();
  const now = triggerLog.timestamp ? new Date(triggerLog.timestamp) : new Date();
  const sixtySecAgo = new Date(now.getTime() - 60 * 1000);

  const recentLogs = await AccessLog.find({
    actorId: triggerLog.actorId,
    timestamp: { $gte: sixtySecAgo, $lte: now },
  }).lean();

  const distinctUsers = new Set();
  const exposedFields = new Set();
  let totalRecords = 0;
  for (const l of recentLogs) {
    for (const u of l.affectedUserKeys || []) distinctUsers.add(u);
    for (const f of l.exposedFields || []) exposedFields.add(f);
    totalRecords += Number(l.recordCount || 0);
  }

  const rulesTriggered = [];

  // R1: One actor reads at least 25 distinct users within 60 seconds
  if (distinctUsers.size >= thresholds.R1_distinctUsersIn60s) {
    rulesTriggered.push(`R1: Actor read ${distinctUsers.size} distinct users within 60s (threshold: ${thresholds.R1_distinctUsersIn60s})`);
  }

  // R2: An export returns at least 50 user records
  if (triggerLog.exportOperation && Number(triggerLog.recordCount || 0) >= thresholds.R2_exportRecordThreshold) {
    rulesTriggered.push(`R2: Export returned ${triggerLog.recordCount} user records (threshold: ${thresholds.R2_exportRecordThreshold})`);
  }

  // R3: Records accessed/min exceeds rolling baseline by >= 3 sigma and >= 15 records
  if (totalRecords >= thresholds.R3_minRecordsPerMinute) {
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const history = await AccessLog.find({
      actorId: triggerLog.actorId,
      timestamp: { $gte: oneHourAgo, $lt: sixtySecAgo },
    }).lean();
    const bucketCounts = new Map();
    for (const h of history) {
      const minuteKey = Math.floor(new Date(h.timestamp).getTime() / 60000);
      bucketCounts.set(minuteKey, (bucketCounts.get(minuteKey) || 0) + Number(h.recordCount || 0));
    }
    const z = calculateZScore(totalRecords, Array.from(bucketCounts.values()));
    if (z >= thresholds.R3_zScoreThreshold) {
      rulesTriggered.push(`R3: Access spike ${totalRecords} records/min (z-score ${z.toFixed(2)} >= ${thresholds.R3_zScoreThreshold})`);
    }
  }

  // R4: Staff access outside configured operating hours exceeds threshold
  const hour = now.getHours();
  const isStaff = ['company_admin', 'support', 'staff'].includes(triggerLog.actorRole);
  const offHours = hour < thresholds.R4_businessHourStart || hour >= thresholds.R4_businessHourEnd;
  if (isStaff && offHours && totalRecords >= thresholds.R4_offHoursThreshold) {
    rulesTriggered.push(`R4: Off-hours staff access (${hour}:00) touched ${totalRecords} records (threshold: ${thresholds.R4_offHoursThreshold})`);
  }

  // R5: Unknown credential accesses >= 10 distinct users
  if (triggerLog.isUnknownCredential && distinctUsers.size >= thresholds.R5_unknownCredDistinctUsers) {
    rulesTriggered.push(`R5: Unknown credential accessed ${distinctUsers.size} distinct users (threshold: ${thresholds.R5_unknownCredDistinctUsers})`);
  }

  if (rulesTriggered.length === 0) return null;

  // Deduplicate rapid repeated triggers for same actor within 30s
  const existingOpen = await BreachIncident.findOne({
    actorId: triggerLog.actorId,
    status: { $in: ['open', 'investigating'] },
    detectionTime: { $gte: new Date(now.getTime() - 30 * 1000) },
  });

  const severity =
    distinctUsers.size >= 100 || rulesTriggered.some((r) => r.startsWith('R2') || r.startsWith('R5'))
      ? 'critical'
      : rulesTriggered.length >= 2 || distinctUsers.size >= 40
        ? 'high'
        : 'medium';

  const affectedUsersList = Array.from(distinctUsers);
  const exposedFieldsList = Array.from(exposedFields);
  const accessWindow = {
    start: recentLogs.length ? new Date(Math.min(...recentLogs.map((l) => new Date(l.timestamp).getTime()))) : sixtySecAgo,
    end: now,
  };

  const plainLanguageExplanation = `Between ${accessWindow.start.toISOString()} and ${accessWindow.end.toISOString()}, account "${triggerLog.actorId}" accessed ${affectedUsersList.length} user record(s) (${totalRecords} total rows). Accessible fields observed from the access logs were: ${exposedFieldsList.join(', ') || 'unspecified'}. Triggered rule(s): ${rulesTriggered.join('; ')}. No harm is assumed unless independently verified.`;

  const regulatorDraft = {
    banner: REGULATOR_DRAFT_BANNER,
    disclaimer: GUIDANCE_DISCLAIMER,
    generatedAt: new Date().toISOString(),
    incidentSummary: plainLanguageExplanation,
    actor: triggerLog.actorId,
    severity,
    accessWindow,
    affectedUserCount: affectedUsersList.length,
    exposedFields: exposedFieldsList,
    rulesTriggered,
    recommendedHumanActions: [
      'Review access logs and verify whether the actor activity was authorised.',
      'Confirm session revocation / credential blocking status.',
      'Decide whether regulator or data-subject notification thresholds apply under human legal review.',
      'Document containment evidence — DO NOT auto-submit this draft.',
    ],
  };

  let incident;
  if (existingOpen) {
    existingOpen.rulesTriggered = Array.from(new Set([...existingOpen.rulesTriggered, ...rulesTriggered]));
    existingOpen.affectedUsers = Array.from(new Set([...existingOpen.affectedUsers, ...affectedUsersList]));
    existingOpen.exposedFields = Array.from(new Set([...existingOpen.exposedFields, ...exposedFieldsList]));
    existingOpen.recordCount = Math.max(existingOpen.recordCount, totalRecords);
    existingOpen.severity = severity;
    existingOpen.plainLanguageExplanation = plainLanguageExplanation;
    existingOpen.regulatorDraft = { ...regulatorDraft, affectedUserCount: existingOpen.affectedUsers.length };
    incident = await existingOpen.save();
  } else {
    incident = await BreachIncident.create({
      incidentId: generateId('inc'),
      actorId: triggerLog.actorId,
      severity,
      rulesTriggered,
      affectedUsers: affectedUsersList,
      exposedFields: exposedFieldsList,
      recordCount: totalRecords,
      accessWindow,
      detectionTime: now,
      status: 'open',
      notificationStatus: 'not_sent',
      plainLanguageExplanation,
      regulatorDraft,
    });

    await appendAuditEvent({
      eventType: 'BREACH_DETECTED',
      actorId: 'breach_engine',
      actorRole: 'system',
      subjectRef: incident.incidentId,
      action: `Detected ${severity.toUpperCase()} anomaly for actor ${triggerLog.actorId}`,
      payload: {
        incidentId: incident.incidentId,
        severity,
        affectedUserCount: affectedUsersList.length,
        exposedFields: exposedFieldsList,
        rulesCount: rulesTriggered.length,
      },
    });

    await createNotification({
      recipient: 'company_admin',
      category: 'privacy_alert',
      title: `[${severity.toUpperCase()}] Breach Anomaly Detected (${incident.incidentId})`,
      message: plainLanguageExplanation,
      metadata: { incidentId: incident.incidentId, severity },
    });

    await publishEvent({
      eventType: 'breach.detected',
      rooms: ['role:company_admin', 'role:support'],
      payload: {
        incidentId: incident.incidentId,
        actorId: incident.actorId,
        severity,
        affectedUserCount: affectedUsersList.length,
        exposedFields: exposedFieldsList,
        rulesTriggered,
      },
    });
  }

  return incident.toObject();
}

export async function containBreachIncident({ incidentId, action, notes = '', actorId, actorRole }) {
  const { BreachIncident } = getLogModels();
  const { RevokedSession, User } = getMainModels();
  const incident = await BreachIncident.findOne({ incidentId });
  if (!incident) throw new AppError(404, `Incident '${incidentId}' not found.`);

  if (action === 'revoke_session' || action === 'block_actor') {
    await RevokedSession.create({
      actorId: incident.actorId,
      reason: `Breach containment for ${incidentId}: ${notes || action}`,
      revokedBy: actorId,
      active: true,
    });
    if (action === 'block_actor') {
      await User.updateOne({ userKey: incident.actorId }, { $set: { accountStatus: 'suspended' } });
    }
    incident.status = 'contained';
  } else if (action === 'mark_investigating') {
    incident.status = 'investigating';
  } else if (action === 'resolve') {
    incident.status = 'closed';
  }

  incident.containmentDetails = {
    action,
    notes,
    containedBy: actorId,
    containedAt: new Date().toISOString(),
  };
  await incident.save();

  await appendAuditEvent({
    eventType: 'BREACH_CONTAINED',
    actorId,
    actorRole,
    subjectRef: incidentId,
    action: `Incident ${incidentId} updated (${action}) -> ${incident.status}`,
    payload: { incidentId, action, status: incident.status },
  });

  await publishEvent({
    eventType: 'breach.contained',
    rooms: ['role:company_admin', 'role:support'],
    payload: { incidentId, status: incident.status, action, containedBy: actorId },
  });

  return incident.toObject();
}

export async function sendAffectedUserAlerts({ incidentId, actorId, actorRole }) {
  const { BreachIncident } = getLogModels();
  const incident = await BreachIncident.findOne({ incidentId });
  if (!incident) throw new AppError(404, `Incident '${incidentId}' not found.`);

  let sentCount = 0;
  const targets = incident.affectedUsers || [];
  const message =
    `Security Notice (${incident.incidentId}): Between ${incident.accessWindow?.start ? new Date(incident.accessWindow.start).toISOString() : 'N/A'} and ${incident.accessWindow?.end ? new Date(incident.accessWindow.end).toISOString() : 'N/A'}, unusual access by "${incident.actorId}" accessed fields (${(incident.exposedFields || []).join(', ') || 'unspecified'}). ` +
    `Action taken: Incident status is "${incident.status}". What you can do: review your recent account activity, update your password, and contact privacy-desk@bharatstack.local with reference ${incident.incidentId}. No harm is confirmed at this stage. ${GUIDANCE_DISCLAIMER}`;

  for (const userKey of targets) {
    await createNotification({
      recipient: userKey,
      category: 'privacy_alert',
      title: `Privacy & Security Alert (${incident.incidentId})`,
      message,
      metadata: { incidentId: incident.incidentId, severity: incident.severity, fields: incident.exposedFields },
    });
    sentCount += 1;
  }

  incident.notificationStatus = 'sent';
  await incident.save();

  await appendAuditEvent({
    eventType: 'BREACH_USER_ALERTS_SENT',
    actorId,
    actorRole,
    subjectRef: incidentId,
    action: `Sent plain-language breach alerts to ${sentCount} affected user(s)`,
    payload: { incidentId, sentCount },
  });

  return { incidentId, sentCount };
}
