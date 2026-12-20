import express from 'express';
import { PRODUCT_CATALOG, enrichProviderDetails } from '../config/constants.js';
import { getMainModels } from '../models/mainModels.js';
import { getLogModels } from '../models/logModels.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { authenticate, authorize, logDataAccess, requireDbReady } from '../middleware/auth.js';

const router = express.Router();

router.get('/catalog', (_req, res) => {
  res.json({ success: true, data: PRODUCT_CATALOG });
});

router.use(requireDbReady, authenticate);

// Returns active delivery providers + full data-sharing transparency metadata for customers
router.get(
  '/providers',
  asyncHandler(async (_req, res) => {
    const { ProviderRegistry } = getMainModels();
    const providers = await ProviderRegistry.find({ status: 'active' }).sort({ providerId: 1 }).lean();
    res.json({ success: true, data: providers.map(enrichProviderDetails) });
  })
);

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const { Order, Consent } = getMainModels();
    const { Notification, AuditEvent } = getLogModels();
    const userKey = req.user.userKey;

    const [orders, consents, notifications, recentAudit] = await Promise.all([
      Order.find({ userKey }).sort({ createdAt: -1 }).lean(),
      Consent.find({ userKey }).lean(),
      Notification.find({ recipient: userKey }).sort({ createdAt: -1 }).limit(15).lean(),
      AuditEvent.find({ subjectRef: userKey }).sort({ index: -1 }).limit(10).lean(),
    ]);

    const activeOrders = orders.filter((o) => !['delivered', 'cancelled', 'rejected'].includes(o.status)).length;
    const completedOrders = orders.filter((o) => o.status === 'delivered').length;
    const consentGranted = consents.filter((c) => c.state === 'given').length;
    const consentWithdrawn = consents.filter((c) => c.state === 'withdrawn').length;

    res.json({
      success: true,
      data: {
        user: req.user,
        stats: {
          totalOrders: orders.length,
          activeOrders,
          completedOrders,
          consentGranted,
          consentWithdrawn,
          consentNotGiven: consents.filter((c) => c.state === 'not_given').length,
          unreadNotifications: notifications.filter((n) => n.status === 'unread').length,
        },
        recentOrders: orders.slice(0, 5),
        recentNotifications: notifications,
        recentActivity: recentAudit,
      },
    });
  })
);

router.get(
  '/me/notifications',
  asyncHandler(async (req, res) => {
    const { Notification } = getLogModels();
    const recipient = req.user.role === 'company_admin' || req.user.role === 'support' ? 'company_admin' : req.user.userKey;
    const items = await Notification.find({
      recipient: { $in: [req.user.userKey, ...(recipient === 'company_admin' ? ['company_admin'] : [])] },
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ success: true, data: items });
  })
);

router.patch(
  '/me/notifications/:id/read',
  asyncHandler(async (req, res) => {
    const { Notification } = getLogModels();
    const recipients = [req.user.userKey];
    if (req.user.role === 'company_admin' || req.user.role === 'support') recipients.push('company_admin');
    const doc = await Notification.findOneAndUpdate(
      { notificationId: req.params.id, recipient: { $in: recipients } },
      { $set: { status: 'read', readAt: new Date() } },
      { new: true }
    ).lean();
    if (!doc) throw new AppError(404, 'Notification not found.');
    res.json({ success: true, data: doc });
  })
);

router.patch(
  '/me/notifications/read-all',
  asyncHandler(async (req, res) => {
    const { Notification } = getLogModels();
    const recipients = [req.user.userKey];
    if (req.user.role === 'company_admin' || req.user.role === 'support') recipients.push('company_admin');
    await Notification.updateMany(
      { recipient: { $in: recipients }, status: 'unread' },
      { $set: { status: 'read', readAt: new Date() } }
    );
    res.json({ success: true, message: 'All notifications marked read.' });
  })
);

// Company / Support user directory (logs real access for breach detection!)
router.get(
  '/',
  authorize('company_admin', 'support'),
  asyncHandler(async (req, res) => {
    const { User } = getMainModels();
    const search = String(req.query.search || '').trim();
    const limit = Math.min(Number(req.query.limit) || 50, 500);
    const page = Math.max(Number(req.query.page) || 1, 1);

    const filter = { role: 'customer' };
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ userKey: rx }, { name: rx }, { email: rx }, { city: rx }];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select('-passwordHash')
        .sort({ userKey: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    await logDataAccess({
      actorId: req.user.userKey,
      actorRole: req.user.role,
      route: req.originalUrl,
      method: 'GET',
      recordCount: users.length,
      affectedUserKeys: users.map((u) => u.userKey),
      exposedFields: ['userKey', 'name', 'email', 'phone', 'city'],
    });

    res.json({ success: true, data: users, pagination: { total, page, limit, pages: Math.ceil(total / limit) } });
  })
);

// Compatibility & detail endpoint: GET /api/users/:userKey
router.get(
  '/:userKey',
  asyncHandler(async (req, res) => {
    const targetKey = req.params.userKey;
    const isOwner = req.user.userKey === targetKey;
    const isStaff = ['company_admin', 'support'].includes(req.user.role);
    if (!isOwner && !isStaff) {
      throw new AppError(403, 'You may only access your own user profile.');
    }

    const { User, Order, Ticket, Consent, ConsentHistory, ErasureRequest } = getMainModels();
    const user = await User.findOne({ userKey: targetKey }).select('-passwordHash').lean();
    if (!user) throw new AppError(404, `User '${targetKey}' not found.`);

    if (isStaff && !isOwner) {
      await logDataAccess({
        actorId: req.user.userKey,
        actorRole: req.user.role,
        route: req.originalUrl,
        method: 'GET',
        recordCount: 1,
        affectedUserKeys: [targetKey],
        exposedFields: ['name', 'email', 'phone', 'address', 'city', 'pincode', 'dateOfBirth'],
      });
    }

    const [orders, tickets, consents, consentHistory, erasureRequests] = await Promise.all([
      Order.find({ userKey: targetKey }).sort({ createdAt: -1 }).lean(),
      Ticket.find({ userKey: targetKey }).sort({ createdAt: -1 }).lean(),
      Consent.find({ userKey: targetKey }).lean(),
      ConsentHistory.find({ userKey: targetKey }).sort({ timestamp: -1 }).limit(30).lean(),
      ErasureRequest.find({ userKey: targetKey }).sort({ createdAt: -1 }).lean(),
    ]);

    res.json({
      success: true,
      data: { user, orders, tickets, consents, consentHistory, erasureRequests },
    });
  })
);

export default router;
