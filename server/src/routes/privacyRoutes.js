import fs from 'node:fs';
import express from 'express';
import bcrypt from 'bcryptjs';
import { KNOWN_LIMITATIONS, GUIDANCE_DISCLAIMER } from '../config/constants.js';
import { getMainModels } from '../models/mainModels.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { erasureRequestSchema, validate } from '../utils/validators.js';
import { authenticate, authorize, requireDbReady } from '../middleware/auth.js';
import { buildUserLineage } from '../services/lineage/lineageService.js';
import { executeErasureWorkflow } from '../services/erasure/erasureEngine.js';

const router = express.Router();
router.use(requireDbReady, authenticate);

router.get(
  '/my-data',
  asyncHandler(async (req, res) => {
    const lineage = await buildUserLineage(req.user.userKey);
    res.json({
      success: true,
      data: {
        profile: req.user,
        lineage,
        limitations: KNOWN_LIMITATIONS,
        disclaimer: GUIDANCE_DISCLAIMER,
      },
    });
  })
);

router.get(
  '/lineage',
  asyncHandler(async (req, res) => {
    const targetKey =
      req.query.userKey && ['company_admin', 'support'].includes(req.user.role)
        ? String(req.query.userKey)
        : req.user.userKey;
    const lineage = await buildUserLineage(targetKey);
    if (!lineage) throw new AppError(404, `User '${targetKey}' not found.`);
    res.json({ success: true, data: lineage });
  })
);

router.post(
  '/erasure',
  authorize('customer'),
  validate(erasureRequestSchema),
  asyncHandler(async (req, res) => {
    const { User } = getMainModels();
    const { requestType, reason, password } = req.validated;

    const fullUser = await User.findOne({ userKey: req.user.userKey });
    if (!fullUser || fullUser.isAnonymised) {
      throw new AppError(400, 'Account is already erased or unavailable.');
    }

    const ok = await bcrypt.compare(password, fullUser.passwordHash);
    if (!ok) {
      throw new AppError(401, 'Authenticated confirmation failed: incorrect current password.', {
        code: 'CONFIRMATION_FAILED',
      });
    }

    const result = await executeErasureWorkflow({
      userKey: req.user.userKey,
      requestType,
      reason,
      trigger: 'user_request',
      actorId: req.user.userKey,
      actorRole: req.user.role,
    });

    res.status(result.request.status === 'completed' ? 200 : 207).json({
      success: result.request.status === 'completed',
      idempotent: result.idempotent,
      data: result.request,
    });
  })
);

router.get(
  '/erasure',
  asyncHandler(async (req, res) => {
    const { ErasureRequest } = getMainModels();
    const filter = req.user.role === 'customer' ? { userKey: req.user.userKey } : {};
    const rows = await ErasureRequest.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    res.json({ success: true, data: rows });
  })
);

router.get(
  '/certificates',
  asyncHandler(async (req, res) => {
    const { ErasureRequest } = getMainModels();
    const filter = {
      certificateId: { $ne: null },
      ...(req.user.role === 'customer' ? { userKey: req.user.userKey } : {}),
    };
    const rows = await ErasureRequest.find(filter).sort({ completedAt: -1 }).lean();
    res.json({ success: true, data: rows });
  })
);

router.get(
  '/certificates/:id/download',
  asyncHandler(async (req, res) => {
    const { ErasureRequest } = getMainModels();
    const doc = await ErasureRequest.findOne({ certificateId: req.params.id }).lean();
    if (!doc) throw new AppError(404, 'Erasure certificate not found.');

    if (req.user.role === 'customer' && doc.userKey !== req.user.userKey) {
      throw new AppError(403, 'You may only download your own erasure certificate.');
    }
    if (doc.status !== 'completed') {
      throw new AppError(409, 'Certificate unavailable because verification did not fully succeed.');
    }
    if (!doc.certificateFilePath || !fs.existsSync(doc.certificateFilePath)) {
      throw new AppError(404, 'Certificate PDF file missing on disk.');
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${doc.certificateId}.pdf"`);
    fs.createReadStream(doc.certificateFilePath).pipe(res);
  })
);

export default router;
