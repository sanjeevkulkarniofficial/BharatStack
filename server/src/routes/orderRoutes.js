import express from 'express';
import { PRODUCT_CATALOG, enrichProviderDetails } from '../config/constants.js';
import { getMainModels } from '../models/mainModels.js';
import { getLogModels } from '../models/logModels.js';
import { generateId } from '../utils/crypto.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { createOrderSchema, updateOrderStatusSchema, validate } from '../utils/validators.js';
import { authenticate, authorize, requireDbReady } from '../middleware/auth.js';
import { assertConsentGranted } from '../services/consent/consentEngine.js';
import { appendAuditEvent } from '../services/audit/auditEngine.js';
import { dispatchOrderToProvider, recordDeliveryEvent } from '../services/delivery/deliveryComponent.js';
import { publishEvent } from '../services/outbox/eventOutbox.js';
import { createNotification } from '../services/notifications/notificationService.js';

const router = express.Router();
router.use(requireDbReady, authenticate);

// Create real order (consent enforced server-side for order_processing)
router.post(
  '/',
  authorize('customer'),
  validate(createOrderSchema),
  asyncHandler(async (req, res) => {
    const userKey = req.user.userKey;
    const { productName, quantity, shippingAddress, shippingPhone, providerId } = req.validated;

    // Server-side fail-closed consent enforcement
    await assertConsentGranted({
      userKey,
      purposeId: 'order_processing',
      route: '/api/orders',
      method: 'POST',
      actorId: userKey,
      actorRole: req.user.role,
    });

    const product = PRODUCT_CATALOG.find((p) => p.name.toLowerCase() === productName.toLowerCase());
    if (!product) {
      throw new AppError(400, `Product '${productName}' is not in the catalog.`);
    }

    const { Order, User, ProviderRegistry } = getMainModels();
    let selectedProvider = null;
    if (providerId) {
      selectedProvider = await ProviderRegistry.findOne({ providerId, status: 'active' }).lean();
      if (!selectedProvider) {
        throw new AppError(400, `Selected delivery provider '${providerId}' is not active.`);
      }
    }

    const amount = product.price * quantity;
    const orderId = `ORD-${Date.now().toString(36).toUpperCase()}-${generateId('x').slice(2, 6).toUpperCase()}`;

    const order = await Order.create({
      orderId,
      userKey,
      items: [{ name: product.name, quantity, unitPrice: product.price }],
      amount,
      status: 'pending',
      shippingAddress,
      shippingPhone,
      assignedProviderId: selectedProvider?.providerId || null,
      providerAckStatus: 'not_sent',
      source: 'platform',
    });

    await User.updateOne({ userKey }, { $set: { lastActivityAt: new Date() } });

    await recordDeliveryEvent({
      orderId,
      oldStatus: null,
      newStatus: 'pending',
      updatedBy: userKey,
      actorRole: 'customer',
      providerId: selectedProvider?.providerId || null,
      note: selectedProvider
        ? `Order placed by customer (preferred provider: ${selectedProvider.name})`
        : 'Order placed by customer via Main Gateway',
    });

    await appendAuditEvent({
      eventType: 'ORDER_CREATED',
      actorId: userKey,
      actorRole: 'customer',
      subjectRef: userKey,
      purposeId: 'order_processing',
      action: `Created order ${orderId} (₹${amount})`,
      payload: { orderId, amount, itemCount: quantity, providerId: selectedProvider?.providerId || null },
    });

    await createNotification({
      recipient: 'company_admin',
      category: 'order',
      title: `New Order Received: ${orderId}`,
      message: `${userKey} placed a new order (${product.name} ×${quantity}, ₹${amount})${selectedProvider ? ` · Selected provider: ${selectedProvider.name}` : ''}. Review and confirm.`,
      metadata: { orderId, amount, providerId: selectedProvider?.providerId || null },
    });

    await publishEvent({
      eventType: 'order.created',
      rooms: [`user:${userKey}`, 'role:company_admin', 'role:support'],
      payload: { order: { ...order.toObject(), providerDetails: enrichProviderDetails(selectedProvider) } },
    });

    res.status(201).json({
      success: true,
      data: { ...order.toObject(), providerDetails: enrichProviderDetails(selectedProvider) },
    });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { Order, ProviderRegistry } = getMainModels();
    const filter = req.user.role === 'customer' ? { userKey: req.user.userKey } : {};
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.userKey && ['company_admin', 'support'].includes(req.user.role)) {
      filter.userKey = String(req.query.userKey);
    }
    const [orders, providers] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).limit(200).lean(),
      ProviderRegistry.find({}).lean(),
    ]);
    const pMap = new Map(providers.map((p) => [p.providerId, enrichProviderDetails(p)]));
    const enriched = orders.map((o) => ({
      ...o,
      providerDetails: o.assignedProviderId ? pMap.get(o.assignedProviderId) || null : null,
    }));
    res.json({ success: true, data: enriched });
  })
);

router.get(
  '/:orderId',
  asyncHandler(async (req, res) => {
    const { Order } = getMainModels();
    const { DeliveryEvent } = getLogModels();
    const param = req.params.orderId;

    // Preserve compatibility with seed route GET /api/orders/:userId
    if (param.startsWith('user_')) {
      if (req.user.role === 'customer' && req.user.userKey !== param) {
        throw new AppError(403, 'Cannot view another customer orders.');
      }
      const orders = await Order.find({ userKey: param }).sort({ createdAt: -1 }).lean();
      return res.json({ success: true, data: orders });
    }

    const order = await Order.findOne({ orderId: param }).lean();
    if (!order) throw new AppError(404, `Order '${param}' not found.`);
    if (req.user.role === 'customer' && order.userKey !== req.user.userKey) {
      throw new AppError(403, 'Cannot view another customer order.');
    }

    const history = await DeliveryEvent.find({ orderId: order.orderId }).sort({ timestamp: 1 }).lean();
    return res.json({ success: true, data: { order, history } });
  })
);

// Update order status (company_admin / support)
router.patch(
  '/:orderId/status',
  authorize('company_admin', 'support'),
  validate(updateOrderStatusSchema),
  asyncHandler(async (req, res) => {
    const { Order } = getMainModels();
    const { status, reason, providerId } = req.validated;
    const order = await Order.findOne({ orderId: req.params.orderId });
    if (!order) throw new AppError(404, `Order '${req.params.orderId}' not found.`);

    const oldStatus = order.status;
    order.status = status;
    if (reason) order.rejectionReason = reason;
    await order.save();

    await recordDeliveryEvent({
      orderId: order.orderId,
      oldStatus,
      newStatus: status,
      updatedBy: req.user.userKey,
      actorRole: req.user.role,
      providerId: providerId || order.assignedProviderId,
      providerToken: order.providerToken,
      note: reason || `Order status updated from ${oldStatus} to ${status}`,
    });

    await appendAuditEvent({
      eventType: status === 'confirmed' ? 'ORDER_CONFIRMED' : 'ORDER_STATUS_UPDATED',
      actorId: req.user.userKey,
      actorRole: req.user.role,
      subjectRef: order.pseudonym || order.userKey,
      action: `Order ${order.orderId}: ${oldStatus} -> ${status}`,
      payload: { orderId: order.orderId, oldStatus, newStatus: status, reason: reason || null },
    });

    await createNotification({
      recipient: order.userKey,
      category: 'order',
      title: `Order ${order.orderId} is now ${status.replace(/_/g, ' ')}`,
      message: reason ? `Update: ${reason}` : `Your order status changed from ${oldStatus} to ${status}.`,
      metadata: { orderId: order.orderId, oldStatus, newStatus: status },
    });

    const eventType = status === 'confirmed' ? 'order.confirmed' : 'order.status.updated';
    await publishEvent({
      eventType,
      rooms: [`user:${order.userKey}`, 'role:company_admin', 'role:support'],
      payload: { orderId: order.orderId, oldStatus, newStatus: status, order: order.toObject() },
    });

    res.json({ success: true, data: order.toObject() });
  })
);

// Dispatch confirmed order via Service Delivery Component -> Log Gateway -> Provider Service
router.post(
  '/:orderId/dispatch',
  authorize('company_admin', 'support'),
  asyncHandler(async (req, res) => {
    const providerId = String(req.body?.providerId || 'prov_swiftship');
    const result = await dispatchOrderToProvider({
      orderId: req.params.orderId,
      providerId,
      actorId: req.user.userKey,
      actorRole: req.user.role,
    });
    res.json({ success: true, data: result });
  })
);

export default router;
