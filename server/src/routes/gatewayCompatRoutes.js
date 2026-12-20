import express from 'express';
import { getMainModels } from '../models/mainModels.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { authenticate, authorize, logDataAccess, requireDbReady } from '../middleware/auth.js';
import {
  recordAnalyticsEventViaGateway,
  sendMarketingSmsViaGateway,
  sendReceiptEmailViaGateway,
} from '../services/gateway/mainGateway.js';
import { dispatchOrderToProvider } from '../services/delivery/deliveryComponent.js';

const router = express.Router();
router.use(requireDbReady, authenticate);

/**
 * Compatibility adapter preserving the ps6_seed_app route contracts,
 * now strictly protected by the Main Gateway consent enforcement + breach logging!
 */
router.post(
  '/marketing/send/:id',
  asyncHandler(async (req, res) => {
    const targetUserKey = req.params.id;
    if (req.user.role === 'customer' && req.user.userKey !== targetUserKey) {
      throw new AppError(403, 'Customers may only test marketing SMS on their own account.');
    }
    const result = await sendMarketingSmsViaGateway({
      userKey: targetUserKey,
      actorId: req.user.userKey,
      actorRole: req.user.role,
      message: req.body?.message || 'Festive offer for you!',
    });
    res.json({ success: true, data: result });
  })
);

router.post(
  '/receipts/email',
  asyncHandler(async (req, res) => {
    const targetUserKey = req.body?.userKey || req.user.userKey;
    if (req.user.role === 'customer' && req.user.userKey !== targetUserKey) {
      throw new AppError(403, 'Forbidden.');
    }
    const result = await sendReceiptEmailViaGateway({
      userKey: targetUserKey,
      orderId: req.body?.orderId || 'ORD-TEST',
      actorId: req.user.userKey,
      actorRole: req.user.role,
    });
    res.json({ success: true, data: result });
  })
);

router.post(
  '/analytics/events',
  asyncHandler(async (req, res) => {
    const result = await recordAnalyticsEventViaGateway({
      userKey: req.user.userKey,
      event: req.body?.event || 'page_view',
      device: req.body?.device || 'web',
      city: req.body?.city || req.user.city,
      actorId: req.user.userKey,
      actorRole: req.user.role,
    });
    res.status(201).json({ success: true, data: result });
  })
);

router.post(
  '/provider/share',
  authorize('company_admin', 'support'),
  asyncHandler(async (req, res) => {
    const { orderId, providerId } = req.body || {};
    if (!orderId) throw new AppError(400, 'orderId is required.');
    const result = await dispatchOrderToProvider({
      orderId,
      providerId: providerId || 'prov_swiftship',
      actorId: req.user.userKey,
      actorRole: req.user.role,
    });
    res.json({ success: true, data: result });
  })
);

// Protected export endpoint (logs exact records/fields and triggers R2 breach detection!)
router.get(
  '/admin/export',
  authorize('company_admin', 'support'),
  asyncHandler(async (req, res) => {
    const table = String(req.query.table || 'users');
    if (!['users', 'orders', 'tickets'].includes(table)) {
      throw new AppError(400, "Invalid table. Use 'users', 'orders', or 'tickets'.");
    }
    const { User, Order, Ticket } = getMainModels();
    let rows = [];
    let exposedFields = [];
    let affectedUserKeys = [];

    if (table === 'users') {
      rows = await User.find({ role: 'customer' }).select('-passwordHash').lean();
      exposedFields = ['userKey', 'name', 'email', 'phone', 'address', 'city', 'pincode'];
      affectedUserKeys = rows.map((r) => r.userKey);
    } else if (table === 'orders') {
      rows = await Order.find({}).lean();
      exposedFields = ['orderId', 'userKey', 'amount', 'shippingAddress', 'shippingPhone'];
      affectedUserKeys = rows.map((r) => r.userKey);
    } else {
      rows = await Ticket.find({}).lean();
      exposedFields = ['ticketId', 'userKey', 'subject', 'message'];
      affectedUserKeys = rows.map((r) => r.userKey);
    }

    await logDataAccess({
      actorId: req.user.userKey,
      actorRole: req.user.role,
      route: req.originalUrl,
      method: 'GET',
      recordCount: rows.length,
      affectedUserKeys,
      exposedFields,
      exportOperation: true,
      responseStatus: 200,
    });

    res.json({ success: true, table, count: rows.length, data: rows });
  })
);

export default router;
