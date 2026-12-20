import express from 'express';
import { getLogModels } from '../models/logModels.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { advanceClockSchema, retentionPolicyUpdateSchema, validate } from '../utils/validators.js';
import { authenticate, authorize, requireDbReady } from '../middleware/auth.js';
import {
  advanceSimulatedClock,
  evaluateRetentionRules,
  executeEligibleRetentionNotice,
  getRetentionPolicies,
  getSimulatedClock,
  resetSimulatedClock,
  updateRetentionPolicy,
} from '../services/retention/retentionEngine.js';

const router = express.Router();
router.use(requireDbReady, authenticate, authorize('company_admin', 'support'));

router.get(
  '/policies',
  asyncHandler(async (_req, res) => {
    const [policies, clock] = await Promise.all([getRetentionPolicies(), getSimulatedClock()]);
    res.json({
      success: true,
      data: policies,
      clock,
      notice: 'Example demonstration values only. An authorised human must determine actual retention requirements.',
    });
  })
);

router.patch(
  '/policies/:id',
  authorize('company_admin'),
  validate(retentionPolicyUpdateSchema),
  asyncHandler(async (req, res) => {
    const updated = await updateRetentionPolicy(req.params.id, req.validated, req.user.userKey);
    if (!updated) throw new AppError(404, `Retention policy '${req.params.id}' not found.`);
    res.json({ success: true, data: updated });
  })
);

router.get(
  '/notices',
  asyncHandler(async (_req, res) => {
    const { RetentionNotice } = getLogModels();
    const [notices, clock] = await Promise.all([
      RetentionNotice.find({}).sort({ createdAt: -1 }).limit(100).lean(),
      getSimulatedClock(),
    ]);
    res.json({ success: true, data: notices, clock });
  })
);

router.post(
  '/clock/advance',
  authorize('company_admin'),
  validate(advanceClockSchema),
  asyncHandler(async (req, res) => {
    const result = await advanceSimulatedClock(req.validated, req.user.userKey);
    res.json({ success: true, data: result });
  })
);

router.post(
  '/clock/reset',
  authorize('company_admin'),
  asyncHandler(async (req, res) => {
    const clock = await resetSimulatedClock(req.user.userKey);
    res.json({ success: true, data: clock });
  })
);

router.post(
  '/evaluate',
  authorize('company_admin'),
  asyncHandler(async (req, res) => {
    const result = await evaluateRetentionRules({ actorId: req.user.userKey });
    res.json({ success: true, data: result });
  })
);

router.post(
  '/notices/:id/execute',
  authorize('company_admin'),
  asyncHandler(async (req, res) => {
    const result = await executeEligibleRetentionNotice(req.params.id, req.user.userKey);
    if (!result) throw new AppError(404, `Retention notice '${req.params.id}' not found.`);
    res.json({ success: true, data: result });
  })
);

export default router;
