import { getMainModels } from '../../models/mainModels.js';
import { getLogModels } from '../../models/logModels.js';
import { generateProviderToken, maskPhone } from '../../utils/crypto.js';
import { AppError } from '../../utils/errors.js';
import { assertConsentGranted } from '../consent/consentEngine.js';
import { dispatchDeliveryToProvider } from '../gateway/logGateway.js';
import { appendAuditEvent } from '../audit/auditEngine.js';
import { publishEvent } from '../outbox/eventOutbox.js';
import { createNotification } from '../notifications/notificationService.js';

/**
 * SERVICE DELIVERY COMPONENT
 * Mediates approved order delivery dispatch from Main DB -> Log Gateway -> Provider Service.
 * Generates a non-reversible pseudonymous providerToken so bharatstack_provider NEVER receives userKey.
 */
export async function recordDeliveryEvent({ orderId, oldStatus, newStatus, updatedBy, actorRole, providerId = null, providerToken = null, note = '' }) {
  const { DeliveryEvent } = getLogModels();
  return DeliveryEvent.create({
    orderId,
    oldStatus,
    newStatus,
    updatedBy,
    actorRole,
    providerId,
    providerToken,
    note,
    timestamp: new Date(),
  });
}

export async function dispatchOrderToProvider({ orderId, providerId = 'prov_swiftship', actorId, actorRole }) {
  const { Order, User, ProviderMapping, ProviderRegistry } = getMainModels();
  const order = await Order.findOne({ orderId });
  if (!order) throw new AppError(404, `Order '${orderId}' not found.`);

  const provider = await ProviderRegistry.findOne({ providerId, status: 'active' }).lean();
  if (!provider) {
    throw new AppError(404, `Active delivery provider '${providerId}' not found.`);
  }

  // Enforce consent server-side before sharing anything externally
  await assertConsentGranted({
    userKey: order.userKey,
    purposeId: 'service_provider_sharing',
    route: 'POST /api/provider/share',
    method: 'POST',
    actorId,
    actorRole,
  });

  const user = await User.findOne({ userKey: order.userKey }).lean();
  if (!user) throw new AppError(404, 'Order owner record missing.');

  // Reuse active token for this order or mint a new random pseudonymous token
  let mapping = await ProviderMapping.findOne({ orderId: order.orderId, providerId, status: 'active' });
  if (!mapping) {
    const providerToken = generateProviderToken();
    mapping = await ProviderMapping.create({
      userKey: order.userKey,
      providerToken,
      providerId,
      orderId: order.orderId,
      status: 'active',
    });
  }

  const packageSummary = order.items.map((i) => `${i.name} x${i.quantity}`).join(', ').slice(0, 180);
  const minimumRequiredDeliveryData = {
    deliveryArea: order.shippingAddress || `${user.city}`,
    city: user.city || '',
    pincode: user.pincode || '',
    maskedPhone: maskPhone(order.shippingPhone || user.phone),
    packageSummary,
  };

  try {
    const gatewayResp = await dispatchDeliveryToProvider({
      providerId,
      providerToken: mapping.providerToken,
      orderReference: order.orderId,
      minimumRequiredDeliveryData,
    });

    const oldStatus = order.status;
    order.assignedProviderId = providerId;
    order.providerToken = mapping.providerToken;
    order.providerRequestId = gatewayResp.data?.requestId || null;
    order.providerAckStatus = 'pending';
    if (order.status === 'confirmed') order.status = 'processing';
    await order.save();

    await recordDeliveryEvent({
      orderId: order.orderId,
      oldStatus,
      newStatus: order.status,
      updatedBy: actorId,
      actorRole,
      providerId,
      providerToken: mapping.providerToken,
      note: `Dispatched to ${provider.name} via Log Gateway (minimised payload only)`,
    });

    await appendAuditEvent({
      eventType: 'PROVIDER_DELIVERY_DISPATCHED',
      actorId,
      actorRole,
      subjectRef: order.userKey,
      purposeId: 'service_provider_sharing',
      action: `Order ${order.orderId} sent to ${providerId} via Log Gateway`,
      payload: { orderId: order.orderId, providerId, providerToken: mapping.providerToken },
    });

    await publishEvent({
      eventType: 'provider.request.assigned',
      rooms: [`provider:${providerId}`, 'role:company_admin', 'role:support', `user:${order.userKey}`],
      payload: {
        orderId: order.orderId,
        providerId,
        providerRequestId: order.providerRequestId,
        providerToken: mapping.providerToken,
        status: order.status,
      },
    });

    await createNotification({
      recipient: order.userKey,
      category: 'order',
      title: `Order ${order.orderId} sent for delivery`,
      message: `Your confirmed order was routed through the Log Gateway to ${provider.name} using a pseudonymous token (${mapping.providerToken}).`,
      metadata: { orderId: order.orderId, providerId },
    });

    return { order: order.toObject(), providerRequest: gatewayResp.data, providerToken: mapping.providerToken };
  } catch (err) {
    // Surface genuine provider communication failure and mark order for retry
    order.assignedProviderId = providerId;
    order.providerToken = mapping.providerToken;
    order.providerAckStatus = 'comm_failed';
    await order.save();

    await recordDeliveryEvent({
      orderId: order.orderId,
      oldStatus: order.status,
      newStatus: order.status,
      updatedBy: actorId,
      actorRole,
      providerId,
      providerToken: mapping.providerToken,
      note: `Communication failed: ${err.message} (retained for retry)`,
    });

    throw err;
  }
}
