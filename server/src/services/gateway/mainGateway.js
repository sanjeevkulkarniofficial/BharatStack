import { getMainModels } from '../../models/mainModels.js';
import { getLogModels } from '../../models/logModels.js';
import { AppError } from '../../utils/errors.js';
import { assertConsentGranted } from '../consent/consentEngine.js';
import { appendAuditEvent } from '../audit/auditEngine.js';
import { logDataAccess } from '../../middleware/auth.js';

/**
 * MAIN GATEWAY SERVICE
 * Centralizes server-side consent enforcement and protected operations:
 *   - POST /api/marketing/send/:id
 *   - POST /api/marketing/email/:id
 *   - POST /api/receipts/email
 *   - POST /api/analytics/events
 *   - Seed App Compatibility Adapter endpoints
 */
export async function sendMarketingSmsViaGateway({ userKey, actorId, actorRole, message = 'Festive offer for you!' }) {
  const { User } = getMainModels();
  const user = await User.findOne({ userKey }).lean();
  if (!user) throw new AppError(404, `User '${userKey}' not found.`);

  // Server-side fail-closed consent check — never forwards if withdrawn/not_given
  await assertConsentGranted({
    userKey,
    purposeId: 'marketing_sms',
    route: `/api/marketing/send/${userKey}`,
    method: 'POST',
    actorId,
    actorRole,
  });

  await logDataAccess({
    actorId,
    actorRole,
    route: `/api/marketing/send/${userKey}`,
    method: 'POST',
    recordCount: 1,
    affectedUserKeys: [userKey],
    exposedFields: ['phone'],
  });

  await appendAuditEvent({
    eventType: 'MARKETING_SMS_SENT',
    actorId,
    actorRole,
    subjectRef: userKey,
    purposeId: 'marketing_sms',
    action: 'Sent permitted marketing SMS through Main Gateway',
    payload: { delivered: true, channel: 'sms' },
  });

  return { sent: true, userKey, message, channel: 'sms', timestamp: new Date().toISOString() };
}

export async function sendReceiptEmailViaGateway({ userKey, orderId, actorId, actorRole }) {
  await assertConsentGranted({
    userKey,
    purposeId: 'order_updates',
    route: '/api/receipts/email',
    method: 'POST',
    actorId,
    actorRole,
  });

  await appendAuditEvent({
    eventType: 'RECEIPT_EMAIL_SENT',
    actorId,
    actorRole,
    subjectRef: userKey,
    purposeId: 'order_updates',
    action: `Sent order receipt email for ${orderId}`,
    payload: { orderId },
  });

  return { sent: true, userKey, orderId, channel: 'email', timestamp: new Date().toISOString() };
}

export async function recordAnalyticsEventViaGateway({ userKey, event, device, city, actorId, actorRole }) {
  await assertConsentGranted({
    userKey,
    purposeId: 'analytics',
    route: '/api/analytics/events',
    method: 'POST',
    actorId,
    actorRole,
  });

  const { SeedAnalyticsEvent } = getLogModels();
  const now = new Date();
  const month = now.toISOString().slice(0, 7);
  const doc = await SeedAnalyticsEvent.create({
    recordKey: `live_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    month,
    event: event || 'page_view',
    userKey,
    device: device || 'web',
    phoneHashHint: 'consent_verified',
    city: city || '',
    ts: now.toISOString(),
    redacted: false,
    sourceFile: 'live_gateway',
  });

  await appendAuditEvent({
    eventType: 'ANALYTICS_EVENT_RECORDED',
    actorId,
    actorRole,
    subjectRef: userKey,
    purposeId: 'analytics',
    action: `Recorded analytics event '${event || 'page_view'}'`,
    payload: { month, device: device || 'web' },
  });

  return { recorded: true, event: doc.toObject() };
}
