import { DEFAULT_RETENTION_POLICIES } from '../../config/constants.js';
import { getMainModels } from '../../models/mainModels.js';
import { getLogModels } from '../../models/logModels.js';
import { generateId } from '../../utils/crypto.js';
import { appendAuditEvent } from '../audit/auditEngine.js';
import { publishEvent } from '../outbox/eventOutbox.js';
import { createNotification } from '../notifications/notificationService.js';
import { executeErasureWorkflow } from '../erasure/erasureEngine.js';

export async function getRetentionPolicies() {
  const { SystemSetting } = getMainModels();
  const doc = await SystemSetting.findOne({ key: 'retention_policies' }).lean();
  if (doc?.value && Array.isArray(doc.value)) return doc.value;
  return DEFAULT_RETENTION_POLICIES.map((p) => ({ ...p }));
}

export async function updateRetentionPolicy(policyId, updates, actorId) {
  const { SystemSetting } = getMainModels();
  const policies = await getRetentionPolicies();
  const idx = policies.findIndex((p) => p.policyId === policyId);
  if (idx === -1) return null;

  policies[idx] = {
    ...policies[idx],
    ...updates,
    ...(updates.durationDays !== undefined ? { durationHours: updates.durationDays * 24 } : {}),
  };

  await SystemSetting.findOneAndUpdate(
    { key: 'retention_policies' },
    { value: policies, description: 'Configurable example retention policies (guidance only)', updatedBy: actorId },
    { upsert: true }
  );
  return policies[idx];
}

export async function getSimulatedClock() {
  const { SystemSetting } = getMainModels();
  const doc = await SystemSetting.findOne({ key: 'simulated_clock_offset_ms' }).lean();
  const offsetMs = Number(doc?.value || 0);
  const simulatedNow = new Date(Date.now() + offsetMs);
  return { offsetMs, offsetDays: Number((offsetMs / 86400000).toFixed(2)), simulatedNow: simulatedNow.toISOString() };
}

export async function advanceSimulatedClock({ days = 0, hours = 0 }, actorId = 'company_admin') {
  const { SystemSetting } = getMainModels();
  const current = await getSimulatedClock();
  const deltaMs = (Number(days) * 24 + Number(hours)) * 3600 * 1000;
  const nextOffset = current.offsetMs + deltaMs;
  await SystemSetting.findOneAndUpdate(
    { key: 'simulated_clock_offset_ms' },
    { value: nextOffset, description: 'Simulated clock offset in ms for retention demonstration', updatedBy: actorId },
    { upsert: true }
  );
  await appendAuditEvent({
    eventType: 'RETENTION_CLOCK_ADVANCED',
    actorId,
    actorRole: 'company_admin',
    subjectRef: 'retention_clock',
    action: `Advanced simulated clock by ${days}d ${hours}h`,
    payload: { deltaMs, nextOffsetDays: Number((nextOffset / 86400000).toFixed(2)) },
  });
  return evaluateRetentionRules({ actorId });
}

export async function resetSimulatedClock(actorId = 'company_admin') {
  const { SystemSetting } = getMainModels();
  await SystemSetting.findOneAndUpdate(
    { key: 'simulated_clock_offset_ms' },
    { value: 0, description: 'Simulated clock offset reset', updatedBy: actorId },
    { upsert: true }
  );
  return getSimulatedClock();
}

/**
 * Evaluates retention policies against the simulated clock.
 * Idempotently creates advance notices, cancels notices when users show renewed activity,
 * and returns eligible scheduled erasures.
 */
export async function evaluateRetentionRules({ actorId = 'retention_scheduler' } = {}) {
  const { User } = getMainModels();
  const { RetentionNotice } = getLogModels();

  const [policies, clock] = await Promise.all([getRetentionPolicies(), getSimulatedClock()]);
  const simNow = new Date(clock.simulatedNow);

  const inactivePolicy = policies.find((p) => p.policyId === 'inactive_account') || DEFAULT_RETENTION_POLICIES[0];
  const noticePolicy = policies.find((p) => p.policyId === 'advance_notice') || DEFAULT_RETENTION_POLICIES[3];

  const inactiveThresholdMs = inactivePolicy.durationDays * 86400000;
  const noticeWindowMs = (noticePolicy.durationHours || 48) * 3600000;
  const cutoffDate = new Date(simNow.getTime() - inactiveThresholdMs);

  // 1. Cancel pending notices for users who have renewed activity after noticeDate
  const pendingNotices = await RetentionNotice.find({ status: 'pending' });
  let cancelledCount = 0;
  for (const notice of pendingNotices) {
    const user = await User.findOne({ userKey: notice.userKey }).lean();
    if (!user || user.isAnonymised) continue;
    if (new Date(user.lastActivityAt).getTime() > new Date(notice.noticeDate).getTime()) {
      notice.status = 'cancelled';
      notice.cancelledReason = 'Renewed user activity detected';
      await notice.save();
      cancelledCount += 1;
    }
  }

  // 2. Find inactive active customers exceeding threshold and create idempotent advance notices
  const eligibleUsers = await User.find({
    role: 'customer',
    isAnonymised: false,
    accountStatus: 'active',
    lastActivityAt: { $lte: cutoffDate },
  })
    .limit(50)
    .lean();

  let createdCount = 0;
  for (const user of eligibleUsers) {
    const idempotencyKey = `${user.userKey}:${inactivePolicy.policyId}:${cutoffDate.toISOString().slice(0, 10)}`;
    const existing = await RetentionNotice.findOne({ userKey: user.userKey, status: 'pending' });
    if (existing) continue;

    const scheduledErasureDate = new Date(simNow.getTime() + noticeWindowMs);
    try {
      const doc = await RetentionNotice.create({
        noticeId: generateId('rnt'),
        userKey: user.userKey,
        policyId: inactivePolicy.policyId,
        noticeDate: simNow,
        scheduledErasureDate,
        status: 'pending',
        idempotencyKey,
      });
      createdCount += 1;

      await createNotification({
        recipient: user.userKey,
        category: 'retention',
        title: `Advance Retention Notice (${doc.noticeId})`,
        message: `Your account has been inactive past the example policy threshold (${inactivePolicy.durationDays} days). Scheduled anonymisation: ${scheduledErasureDate.toISOString()}. Sign in or update activity to cancel this notice. Guidance only.`,
        metadata: { noticeId: doc.noticeId, policyId: inactivePolicy.policyId },
      });

      await publishEvent({
        eventType: 'retention.notice.created',
        rooms: [`user:${user.userKey}`, 'role:company_admin', 'role:support'],
        payload: { noticeId: doc.noticeId, userKey: user.userKey, scheduledErasureDate },
      });
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
  }

  return { clock, createdCount, cancelledCount, eligibleFound: eligibleUsers.length };
}

export async function executeEligibleRetentionNotice(noticeId, actorId = 'company_admin') {
  const { RetentionNotice } = getLogModels();
  const notice = await RetentionNotice.findOne({ noticeId });
  if (!notice) return null;
  if (notice.status !== 'pending') {
    return { skipped: true, reason: `Notice is already '${notice.status}'.` };
  }

  const res = await executeErasureWorkflow({
    userKey: notice.userKey,
    requestType: 'full_account',
    reason: `Automated retention policy execution (${notice.policyId}, notice ${notice.noticeId})`,
    trigger: 'retention_policy',
    actorId,
    actorRole: 'company_admin',
  });

  notice.status = 'executed';
  notice.executedAt = new Date();
  await notice.save();
  return { skipped: false, notice: notice.toObject(), erasure: res.request };
}
