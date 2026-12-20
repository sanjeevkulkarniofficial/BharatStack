import express from 'express';
import { getMainModels } from '../models/mainModels.js';
import { getLogModels } from '../models/logModels.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { providerRejectSchema, providerStatusSchema, validate } from '../utils/validators.js';
import { authenticate, authorize, requireDbReady } from '../middleware/auth.js';
import {
  acceptProviderRequest,
  getProviderAcknowledgements,
  listProviderRequests,
  rejectProviderRequest,
  requestProviderErasure,
  updateProviderDeliveryStatus,
} from '../services/gateway/logGateway.js';
import { recordDeliveryEvent } from '../services/delivery/deliveryComponent.js';
import { appendAuditEvent } from '../services/audit/auditEngine.js';
import { publishEvent } from '../services/outbox/eventOutbox.js';
import { createNotification } from '../services/notifications/notificationService.js';

const router = express.Router();
router.use(requireDbReady, authenticate, authorize('provider', 'company_admin'));

function resolveProviderId(req) {
  if (req.user.role === 'provider') {
    if (!req.user.providerId) throw new AppError(403, 'Provider account lacks assigned providerId.');
    return req.user.providerId;
  }
  return req.query.providerId || req.body?.providerId || null;
}

/**
 * Maps provider delivery status updates back to bharatstack_main.orders via Main Gateway logic.
 */
async function syncOrderFromProviderUpdate({ orderReference, providerToken, providerId, oldStatus, newStatus, actorId, note }) {
  const { Order } = getMainModels();
  const order = await Order.findOne({ orderId: orderReference });
  if (!order) return null;

  const orderStatusMap = {
    accepted: 'processing',
    rejected: 'confirmed',
    picked_up: 'dispatched',
    out_for_delivery: 'out_for_delivery',
    delivered: 'delivered',
  };

  const prevOrderStatus = order.status;
  order.providerAckStatus = newStatus;
  if (orderStatusMap[newStatus]) {
    order.status = orderStatusMap[newStatus];
  }
  if (newStatus === 'rejected') order.rejectionReason = note;
  await order.save();

  await recordDeliveryEvent({
    orderId: order.orderId,
    oldStatus: prevOrderStatus,
    newStatus: order.status,
    updatedBy: actorId,
    actorRole: 'provider',
    providerId,
    providerToken,
    note: note || `Provider transitioned ${oldStatus} -> ${newStatus}`,
  });

  await appendAuditEvent({
    eventType: newStatus === 'accepted' ? 'PROVIDER_REQUEST_ACCEPTED' : 'PROVIDER_DELIVERY_UPDATED',
    actorId,
    actorRole: 'provider',
    subjectRef: order.pseudonym || order.userKey,
    action: `Provider updated ${order.orderId}: ${oldStatus} -> ${newStatus}`,
    payload: { orderId: order.orderId, providerId, providerToken, newStatus },
  });

  await createNotification({
    recipient: order.userKey,
    category: 'order',
    title: `Delivery update: ${newStatus.replace(/_/g, ' ')}`,
    message: `Order ${order.orderId} delivery status is now '${newStatus.replace(/_/g, ' ')}' (via ${providerId}).`,
    metadata: { orderId: order.orderId, newStatus },
  });

  const eventName = newStatus === 'accepted' ? 'provider.request.accepted' : 'provider.delivery.updated';
  await publishEvent({
    eventType: eventName,
    rooms: [`user:${order.userKey}`, 'role:company_admin', 'role:support', `provider:${providerId}`],
    payload: {
      orderId: order.orderId,
      providerId,
      providerToken,
      oldStatus,
      newStatus,
      orderStatus: order.status,
    },
  });

  return order.toObject();
}

router.get(
  '/requests',
  asyncHandler(async (req, res) => {
    const providerId = resolveProviderId(req);
    const resp = await listProviderRequests(providerId, req.query.status || null);
    // Notice: providerRecords NEVER contain userKey, name, or email!
    res.json({ success: true, data: resp.data || [] });
  })
);

router.get(
  '/acknowledgements',
  asyncHandler(async (req, res) => {
    const providerId = resolveProviderId(req);
    const resp = await getProviderAcknowledgements(providerId);
    res.json({ success: true, data: resp.data || [] });
  })
);

router.get(
  '/history',
  asyncHandler(async (req, res) => {
    const providerId = resolveProviderId(req);
    const { DeliveryEvent } = getLogModels();
    const filter = providerId ? { providerId } : { providerId: { $ne: null } };
    const events = await DeliveryEvent.find(filter).sort({ timestamp: -1 }).limit(100).lean();
    res.json({ success: true, data: events });
  })
);

router.post(
  '/requests/:id/accept',
  asyncHandler(async (req, res) => {
    const providerId = resolveProviderId(req);
    const resp = await acceptProviderRequest(req.params.id, providerId);
    const record = resp.data;
    await syncOrderFromProviderUpdate({
      orderReference: record.orderReference,
      providerToken: record.providerToken,
      providerId: record.providerId,
      oldStatus: resp.oldStatus,
      newStatus: 'accepted',
      actorId: req.user.userKey,
      note: 'Delivery request accepted by provider',
    });
    res.json({ success: true, data: record });
  })
);

router.post(
  '/requests/:id/reject',
  validate(providerRejectSchema),
  asyncHandler(async (req, res) => {
    const providerId = resolveProviderId(req);
    const resp = await rejectProviderRequest(req.params.id, providerId, req.validated.reason);
    const record = resp.data;
    await syncOrderFromProviderUpdate({
      orderReference: record.orderReference,
      providerToken: record.providerToken,
      providerId: record.providerId,
      oldStatus: resp.oldStatus,
      newStatus: 'rejected',
      actorId: req.user.userKey,
      note: req.validated.reason,
    });
    res.json({ success: true, data: record });
  })
);

router.patch(
  '/requests/:id/status',
  validate(providerStatusSchema),
  asyncHandler(async (req, res) => {
    const providerId = resolveProviderId(req);
    const { status, note } = req.validated;
    const resp = await updateProviderDeliveryStatus(req.params.id, providerId, status, note || '');
    const record = resp.data;
    await syncOrderFromProviderUpdate({
      orderReference: record.orderReference,
      providerToken: record.providerToken,
      providerId: record.providerId,
      oldStatus: resp.oldStatus,
      newStatus: status,
      actorId: req.user.userKey,
      note: note || `Updated delivery status to ${status}`,
    });
    res.json({ success: true, data: record });
  })
);

router.post(
  '/erasure',
  asyncHandler(async (req, res) => {
    const providerToken = String(req.body?.providerToken || '').trim();
    if (!providerToken) throw new AppError(400, 'providerToken is required.');
    const providerId = resolveProviderId(req);
    const resp = await requestProviderErasure(providerToken, providerId || 'all');

    const { ProviderMapping } = getMainModels();
    await ProviderMapping.updateMany({ providerToken }, { $set: { status: 'revoked', revokedAt: new Date() } });

    await appendAuditEvent({
      eventType: 'PROVIDER_ERASURE_ACKNOWLEDGED',
      actorId: req.user.userKey,
      actorRole: req.user.role,
      subjectRef: providerToken,
      action: `Provider acknowledged erasure for token ${providerToken}`,
      payload: resp.data,
    });

    res.json({ success: true, data: resp.data });
  })
);

export default router;
