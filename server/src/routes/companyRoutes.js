import express from 'express';
import { getMainModels } from '../models/mainModels.js';
import { getLogModels } from '../models/logModels.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { authenticate, authorize, requireDbReady } from '../middleware/auth.js';
import { buildUserLineage } from '../services/lineage/lineageService.js';
import { getProviderAcknowledgements, getProviderHealth, getProviderStats } from '../services/gateway/logGateway.js';
import { verifyAuditChain } from '../services/audit/auditEngine.js';
import { getDatabaseHealth } from '../config/database.js';
import { KNOWN_LIMITATIONS, GUIDANCE_DISCLAIMER } from '../config/constants.js';

const router = express.Router();
router.use(requireDbReady, authenticate, authorize('company_admin', 'support'));

router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const { User, Order, Consent, ErasureRequest, ProviderRegistry, SystemSetting } = getMainModels();
    const { BreachIncident, BlockedAction, AuditEvent, AccessLog, SeedAnalyticsEvent, SeedAppLog, SeedBackupRecord } = getLogModels();

    const [
      totalUsers,
      activeUsers,
      erasedUsers,
      totalOrders,
      pendingOrders,
      completedOrders,
      consentGranted,
      consentWithdrawn,
      consentNotGiven,
      pendingErasures,
      completedErasures,
      openIncidents,
      totalIncidents,
      blockedActions,
      auditCount,
      providerStats,
      providersCount,
      recentOrders,
      recentIncidents,
      recentAudits,
      migrationSummary,
      accessLogCount,
      seedAnalyticsCount,
      seedAppLogCount,
      seedBackupCount,
    ] = await Promise.all([
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({ role: 'customer', accountStatus: 'active' }),
      User.countDocuments({ role: 'customer', isAnonymised: true }),
      Order.countDocuments({}),
      Order.countDocuments({ status: { $in: ['pending', 'confirmed', 'processing', 'dispatched', 'out_for_delivery'] } }),
      Order.countDocuments({ status: 'delivered' }),
      Consent.countDocuments({ state: 'given' }),
      Consent.countDocuments({ state: 'withdrawn' }),
      Consent.countDocuments({ state: 'not_given' }),
      ErasureRequest.countDocuments({ status: { $in: ['requested', 'in_progress', 'partial_failure'] } }),
      ErasureRequest.countDocuments({ status: 'completed' }),
      BreachIncident.countDocuments({ status: { $in: ['open', 'investigating'] } }),
      BreachIncident.countDocuments({}),
      BlockedAction.countDocuments({}),
      AuditEvent.countDocuments({}),
      getProviderStats(),
      ProviderRegistry.countDocuments({}),
      Order.find({}).sort({ createdAt: -1 }).limit(6).lean(),
      BreachIncident.find({}).sort({ detectionTime: -1 }).limit(5).lean(),
      AuditEvent.find({}).sort({ index: -1 }).limit(8).lean(),
      SystemSetting.findOne({ key: 'seed_migration_summary' }).lean(),
      AccessLog.countDocuments({}),
      SeedAnalyticsEvent.countDocuments({}),
      SeedAppLog.countDocuments({}),
      SeedBackupRecord.countDocuments({}),
    ]);

    const consentByPurpose = await Consent.aggregate([
      {
        $group: {
          _id: { purposeId: '$purposeId', state: '$state' },
          count: { $sum: 1 },
        },
      },
    ]);

    const ordersByStatus = await Order.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    res.json({
      success: true,
      data: {
        metrics: {
          totalUsers,
          activeUsers,
          erasedUsers,
          totalOrders,
          pendingOrders,
          completedOrders,
          consentGranted,
          consentWithdrawn,
          consentNotGiven,
          pendingErasures,
          completedErasures,
          openIncidents,
          totalIncidents,
          blockedActions,
          auditCount,
          providerRecords: providerStats.totalRecords || 0,
          providerActiveRecords: providerStats.activeRecords || 0,
          providerAcks: providerStats.ackCount || 0,
          providersCount,
          accessLogCount,
          seedAnalyticsCount,
          seedAppLogCount,
          seedBackupCount,
        },
        providerHealth: providerStats,
        dbHealth: getDatabaseHealth(),
        consentByPurpose,
        ordersByStatus,
        recentOrders,
        recentIncidents,
        recentAudits,
        migrationSummary: migrationSummary?.value || null,
        disclaimer: GUIDANCE_DISCLAIMER,
      },
    });
  })
);

router.get(
  '/consents',
  asyncHandler(async (req, res) => {
    const { Consent, ConsentHistory } = getMainModels();
    const { BlockedAction } = getLogModels();
    const filter = {};
    if (req.query.purposeId) filter.purposeId = String(req.query.purposeId);
    if (req.query.state) filter.state = String(req.query.state);
    if (req.query.search) {
      filter.userKey = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }

    const [consents, history, blockedActions] = await Promise.all([
      Consent.find(filter).sort({ updatedAt: -1 }).limit(300).lean(),
      ConsentHistory.find(req.query.search ? { userKey: filter.userKey } : {}).sort({ timestamp: -1 }).limit(100).lean(),
      BlockedAction.find(req.query.search ? { userKey: filter.userKey } : {}).sort({ timestamp: -1 }).limit(100).lean(),
    ]);

    res.json({ success: true, data: { consents, history, blockedActions } });
  })
);

router.get(
  '/erasures',
  asyncHandler(async (_req, res) => {
    const { ErasureRequest } = getMainModels();
    const { ErasureHistory } = getLogModels();
    const [requests, history] = await Promise.all([
      ErasureRequest.find({}).sort({ createdAt: -1 }).limit(100).lean(),
      ErasureHistory.find({}).sort({ timestamp: -1 }).limit(200).lean(),
    ]);
    res.json({ success: true, data: { requests, history } });
  })
);

router.get(
  '/incidents',
  asyncHandler(async (_req, res) => {
    const { BreachIncident } = getLogModels();
    const incidents = await BreachIncident.find({}).sort({ detectionTime: -1 }).limit(100).lean();
    res.json({ success: true, data: incidents });
  })
);

router.get(
  '/access-logs',
  asyncHandler(async (req, res) => {
    const { AccessLog } = getLogModels();
    const limit = Math.min(Number(req.query.limit) || 120, 500);
    const logs = await AccessLog.find({}).sort({ timestamp: -1 }).limit(limit).lean();
    res.json({ success: true, data: logs });
  })
);

router.get(
  '/audit',
  asyncHandler(async (req, res) => {
    const { AuditEvent } = getLogModels();
    const limit = Math.min(Number(req.query.limit) || 150, 500);
    const [events, verification] = await Promise.all([
      AuditEvent.find({}).sort({ index: -1 }).limit(limit).lean(),
      verifyAuditChain(),
    ]);
    res.json({ success: true, data: { events, verification } });
  })
);

router.get(
  '/lineage',
  asyncHandler(async (req, res) => {
    const userKey = String(req.query.userKey || 'user_402');
    const lineage = await buildUserLineage(userKey);
    if (!lineage) throw new AppError(404, `User '${userKey}' not found.`);
    res.json({ success: true, data: lineage });
  })
);

router.get(
  '/providers',
  asyncHandler(async (_req, res) => {
    const { ProviderRegistry, Order, ProviderMapping } = getMainModels();
    const { ProviderCommLog } = getLogModels();

    const [providers, assignedOrders, activeMappings, commLogs, failedComms, health, ackResp] = await Promise.all([
      ProviderRegistry.find({}).lean(),
      Order.find({ assignedProviderId: { $ne: null } }).sort({ updatedAt: -1 }).limit(100).lean(),
      ProviderMapping.countDocuments({ status: 'active' }),
      ProviderCommLog.find({}).sort({ timestamp: -1 }).limit(80).lean(),
      ProviderCommLog.find({ status: { $in: ['failed', 'retry_queued'] } }).sort({ timestamp: -1 }).limit(40).lean(),
      getProviderHealth(),
      getProviderAcknowledgements().catch(() => ({ data: [] })),
    ]);

    res.json({
      success: true,
      data: {
        providers,
        assignedOrders,
        activeMappings,
        commLogs,
        failedComms,
        acknowledgements: ackResp.data || [],
        health,
      },
    });
  })
);

router.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const { Order } = getMainModels();
    const { DeliveryEvent } = getLogModels();
    const filter = req.query.status ? { status: String(req.query.status) } : {};
    const [orders, events] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).limit(200).lean(),
      DeliveryEvent.find({}).sort({ timestamp: -1 }).limit(100).lean(),
    ]);
    res.json({ success: true, data: { orders, deliveryEvents: events } });
  })
);

router.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    const { SystemSetting } = getMainModels();
    const settings = await SystemSetting.find({}).lean();
    res.json({
      success: true,
      data: {
        settings,
        dbHealth: getDatabaseHealth(),
        providerHealth: await getProviderHealth(),
        limitations: KNOWN_LIMITATIONS,
        disclaimer: GUIDANCE_DISCLAIMER,
      },
    });
  })
);

export default router;
