import express from 'express';
import { CONSENT_PURPOSES } from '../config/constants.js';
import { getMainModels } from '../models/mainModels.js';
import { getLogModels } from '../models/logModels.js';
import { asyncHandler } from '../utils/errors.js';
import { consentActionSchema, validate } from '../utils/validators.js';
import { authenticate, authorize, requireDbReady } from '../middleware/auth.js';
import { getUserConsentsEnriched, updateConsentState } from '../services/consent/consentEngine.js';
import { executeErasureWorkflow } from '../services/erasure/erasureEngine.js';

const router = express.Router();

router.get('/purposes', (_req, res) => {
  res.json({ success: true, data: CONSENT_PURPOSES });
});

router.use(requireDbReady, authenticate);

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const consents = await getUserConsentsEnriched(req.user.userKey);
    const { BlockedAction } = getLogModels();
    const blockedCount = await BlockedAction.countDocuments({ userKey: req.user.userKey });
    res.json({ success: true, data: consents, blockedActionsCount: blockedCount });
  })
);

router.get(
  '/history',
  asyncHandler(async (req, res) => {
    const { ConsentHistory } = getMainModels();
    const { BlockedAction } = getLogModels();
    const filter = req.user.role === 'customer' ? { userKey: req.user.userKey } : req.query.userKey ? { userKey: String(req.query.userKey) } : {};
    const [history, blocked] = await Promise.all([
      ConsentHistory.find(filter).sort({ timestamp: -1 }).limit(100).lean(),
      BlockedAction.find(filter).sort({ timestamp: -1 }).limit(50).lean(),
    ]);
    res.json({ success: true, data: { history, blockedActions: blocked } });
  })
);

router.post(
  '/:purposeId/grant',
  authorize('customer'),
  validate(consentActionSchema),
  asyncHandler(async (req, res) => {
    const result = await updateConsentState({
      userKey: req.user.userKey,
      purposeId: req.params.purposeId,
      newState: 'given',
      actorId: req.user.userKey,
      actorRole: req.user.role,
      reason: req.validated.reason,
    });
    res.json({ success: true, data: result });
  })
);

router.post(
  '/:purposeId/withdraw',
  authorize('customer'),
  validate(consentActionSchema),
  asyncHandler(async (req, res) => {
    const result = await updateConsentState({
      userKey: req.user.userKey,
      purposeId: req.params.purposeId,
      newState: 'withdrawn',
      actorId: req.user.userKey,
      actorRole: req.user.role,
      reason: req.validated.reason,
    });

    // Trigger provider-side removal automatically if service_provider_sharing was withdrawn
    let providerRevocation = null;
    if (req.params.purposeId === 'service_provider_sharing') {
      try {
        const er = await executeErasureWorkflow({
          userKey: req.user.userKey,
          requestType: 'provider_only',
          reason: 'Triggered automatically by withdrawal of service_provider_sharing consent',
          trigger: 'consent_withdrawal',
          actorId: req.user.userKey,
          actorRole: req.user.role,
        });
        providerRevocation = { status: er.request.status, requestId: er.request.requestId };
      } catch (err) {
        providerRevocation = { status: 'failed', error: err.message };
      }
    }

    res.json({ success: true, data: { ...result, providerRevocation } });
  })
);

export default router;
