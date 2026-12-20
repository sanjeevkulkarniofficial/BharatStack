import express from 'express';
import { getMainModels } from '../models/mainModels.js';
import { getLogModels } from '../models/logModels.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { breachThresholdsSchema, containIncidentSchema, validate } from '../utils/validators.js';
import { authenticate, authorize, logDataAccess, requireDbReady } from '../middleware/auth.js';
import {
  containBreachIncident,
  getBreachThresholds,
  sendAffectedUserAlerts,
  updateBreachThresholds,
} from '../services/breach/breachEngine.js';

const router = express.Router();
router.use(requireDbReady, authenticate, authorize('company_admin', 'support'));

router.get(
  '/thresholds',
  asyncHandler(async (_req, res) => {
    const thresholds = await getBreachThresholds();
    res.json({ success: true, data: thresholds });
  })
);

router.patch(
  '/thresholds',
  authorize('company_admin'),
  validate(breachThresholdsSchema),
  asyncHandler(async (req, res) => {
    const next = await updateBreachThresholds(req.validated, req.user.userKey);
    res.json({ success: true, data: next });
  })
);

router.get(
  '/incidents',
  asyncHandler(async (_req, res) => {
    const { BreachIncident } = getLogModels();
    const incidents = await BreachIncident.find({}).sort({ detectionTime: -1 }).lean();
    res.json({ success: true, data: incidents });
  })
);

router.get(
  '/incidents/:id',
  asyncHandler(async (req, res) => {
    const { BreachIncident } = getLogModels();
    const inc = await BreachIncident.findOne({ incidentId: req.params.id }).lean();
    if (!inc) throw new AppError(404, `Incident '${req.params.id}' not found.`);
    res.json({ success: true, data: inc });
  })
);

router.post(
  '/incidents/:id/contain',
  authorize('company_admin'),
  validate(containIncidentSchema),
  asyncHandler(async (req, res) => {
    const inc = await containBreachIncident({
      incidentId: req.params.id,
      action: req.validated.action,
      notes: req.validated.notes || '',
      actorId: req.user.userKey,
      actorRole: req.user.role,
    });
    res.json({ success: true, data: inc });
  })
);

router.post(
  '/incidents/:id/alerts',
  authorize('company_admin'),
  asyncHandler(async (req, res) => {
    const result = await sendAffectedUserAlerts({
      incidentId: req.params.id,
      actorId: req.user.userKey,
      actorRole: req.user.role,
    });
    res.json({ success: true, data: result });
  })
);

router.get(
  '/incidents/:id/report',
  asyncHandler(async (req, res) => {
    const { BreachIncident } = getLogModels();
    const inc = await BreachIncident.findOne({ incidentId: req.params.id }).lean();
    if (!inc) throw new AppError(404, `Incident '${req.params.id}' not found.`);
    res.json({ success: true, data: inc.regulatorDraft });
  })
);

/**
 * Controlled Demo Breach Simulator (runs REAL queries & REAL accessLogs through the Breach Engine).
 * Uses a dedicated synthetic staff test actor (`staff_sim_tester`) so admins don't lock themselves out!
 */
router.post(
  '/simulate',
  authorize('company_admin'),
  asyncHandler(async (req, res) => {
    const mode = req.body?.mode === 'bulk_read' ? 'bulk_read' : 'export';
    const { User } = getMainModels();
    const sampleUsers = await User.find({ role: 'customer', isAnonymised: false })
      .select('userKey name email phone city')
      .limit(mode === 'export' ? 65 : 30)
      .lean();

    const affectedKeys = sampleUsers.map((u) => u.userKey);
    await logDataAccess({
      actorId: 'staff_sim_tester',
      actorRole: 'support',
      route: mode === 'export' ? '/api/admin/export?table=users' : '/api/users?bulk=demo',
      method: 'GET',
      recordCount: sampleUsers.length,
      affectedUserKeys: affectedKeys,
      exposedFields: ['userKey', 'name', 'email', 'phone', 'city'],
      exportOperation: mode === 'export',
      responseStatus: 200,
    });

    const { BreachIncident } = getLogModels();
    const latest = await BreachIncident.findOne({ actorId: 'staff_sim_tester' }).sort({ detectionTime: -1 }).lean();

    res.json({
      success: true,
      mode,
      simulatedRecordsAccessed: sampleUsers.length,
      detectedIncident: latest,
    });
  })
);

export default router;
