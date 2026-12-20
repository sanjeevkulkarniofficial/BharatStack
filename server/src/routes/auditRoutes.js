import express from 'express';
import { getLogModels } from '../models/logModels.js';
import { asyncHandler } from '../utils/errors.js';
import { authenticate, authorize, requireDbReady } from '../middleware/auth.js';
import { verifyAuditChain } from '../services/audit/auditEngine.js';

const router = express.Router();
router.use(requireDbReady, authenticate);

router.get(
  '/events',
  authorize('company_admin', 'support'),
  asyncHandler(async (req, res) => {
    const { AuditEvent } = getLogModels();
    const limit = Math.min(Number(req.query.limit) || 150, 500);
    const filter = {};
    if (req.query.eventType) filter.eventType = String(req.query.eventType);
    if (req.query.subjectRef) filter.subjectRef = String(req.query.subjectRef);
    const events = await AuditEvent.find(filter).sort({ index: -1 }).limit(limit).lean();
    res.json({ success: true, data: events });
  })
);

router.get(
  '/verify',
  authorize('company_admin', 'support'),
  asyncHandler(async (_req, res) => {
    const verification = await verifyAuditChain();
    res.json({
      success: true,
      data: {
        ...verification,
        note: 'Hash chaining is tamper-evident, not tamper-proof. External immutable anchoring is recommended for production.',
      },
    });
  })
);

router.get(
  '/anchors',
  authorize('company_admin', 'support'),
  asyncHandler(async (_req, res) => {
    const { AuditAnchor } = getLogModels();
    const anchors = await AuditAnchor.find({}).sort({ blockIndex: -1 }).limit(50).lean();
    res.json({ success: true, data: anchors });
  })
);

export default router;
