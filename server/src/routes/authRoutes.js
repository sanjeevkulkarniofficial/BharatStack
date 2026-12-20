import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { getMainModels } from '../models/mainModels.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { loginSchema, registerSchema, validate } from '../utils/validators.js';
import { authenticate, requireDbReady } from '../middleware/auth.js';
import { initializeUserConsents } from '../services/consent/consentEngine.js';
import { appendAuditEvent } from '../services/audit/auditEngine.js';
import { createNotification } from '../services/notifications/notificationService.js';

const router = express.Router();

function signToken(user) {
  const jti = crypto.randomBytes(10).toString('hex');
  return {
    jti,
    token: jwt.sign(
      {
        sub: user._id.toString(),
        userKey: user.userKey,
        role: user.role,
        providerId: user.providerId || null,
        jti,
      },
      env.JWT_SECRET,
      { expiresIn: '12h' }
    ),
  };
}

function sanitizeUser(u) {
  if (!u) return null;
  const { passwordHash, __v, ...rest } = u;
  return rest;
}

router.post(
  '/register',
  requireDbReady,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { User } = getMainModels();
    const data = req.validated;

    const existing = await User.findOne({ email: data.email }).lean();
    if (existing) {
      throw new AppError(409, 'An account with this email already exists.', { code: 'EMAIL_EXISTS' });
    }

    // Generate next stable unique userKey (e.g., user_501, user_502...)
    const count = await User.countDocuments({ userKey: /^user_\d+$/ });
    let userKey = `user_${String(Math.max(501, count + 1)).padStart(3, '0')}`;
    while (await User.exists({ userKey })) {
      userKey = `user_${crypto.randomInt(600, 99999)}`;
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await User.create({
      userKey,
      name: data.name,
      email: data.email,
      phone: data.phone,
      dateOfBirth: data.dateOfBirth || '',
      address: data.address,
      city: data.city,
      pincode: data.pincode,
      passwordHash,
      role: 'customer',
      accountStatus: 'active',
      lastActivityAt: new Date(),
      source: 'platform',
    });

    // Optional purposes strictly default to not_given
    await initializeUserConsents(userKey, { actorId: userKey, actorRole: 'customer' });

    await appendAuditEvent({
      eventType: 'USER_REGISTERED',
      actorId: userKey,
      actorRole: 'customer',
      subjectRef: userKey,
      action: 'New customer account registered with independent consent records',
      payload: { role: 'customer' },
    });

    await createNotification({
      recipient: userKey,
      category: 'consent',
      title: 'Welcome to BharatStack Privacy Platform',
      message: `Your account (${userKey}) is active. Optional marketing, analytics, and provider-sharing consents start OFF (not_given) by default.`,
    });

    res.status(201).json({
      success: true,
      message: 'Account created successfully. Please sign in.',
      data: sanitizeUser(user.toObject()),
    });
  })
);

router.post(
  '/login',
  requireDbReady,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { User, RevokedSession } = getMainModels();
    const { email, password } = req.validated;

    const user = await User.findOne({ email });
    if (!user || user.isAnonymised || user.accountStatus === 'erased') {
      await appendAuditEvent({
        eventType: 'LOGIN_FAILED',
        actorId: email,
        actorRole: 'unknown',
        subjectRef: user?.pseudonym || 'unknown',
        action: 'Failed login attempt (invalid email or erased account)',
      }).catch(() => {});
      throw new AppError(401, 'Invalid email or password.', { code: 'INVALID_CREDENTIALS' });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      await appendAuditEvent({
        eventType: 'LOGIN_FAILED',
        actorId: user.userKey,
        actorRole: user.role,
        subjectRef: user.userKey,
        action: 'Failed login attempt (wrong password)',
      }).catch(() => {});
      throw new AppError(401, 'Invalid email or password.', { code: 'INVALID_CREDENTIALS' });
    }

    if (user.accountStatus === 'suspended') {
      throw new AppError(403, 'Account is suspended by security containment.', { code: 'ACCOUNT_SUSPENDED' });
    }

    // Clear active token blocks? NO — if admin suspended actor, keep blocked.
    const actorBlocked = await RevokedSession.findOne({ actorId: user.userKey, active: true, jti: null }).lean();
    if (actorBlocked) {
      throw new AppError(403, `Access blocked: ${actorBlocked.reason}`, { code: 'SESSION_REVOKED' });
    }

    user.lastActivityAt = new Date();
    await user.save();

    const { token } = signToken(user);
    await appendAuditEvent({
      eventType: 'LOGIN_SUCCESS',
      actorId: user.userKey,
      actorRole: user.role,
      subjectRef: user.userKey,
      action: `Authenticated login (${user.role})`,
    });

    res.json({
      success: true,
      token,
      user: sanitizeUser(user.toObject()),
    });
  })
);

router.post(
  '/logout',
  requireDbReady,
  authenticate,
  asyncHandler(async (req, res) => {
    const { RevokedSession } = getMainModels();
    if (req.tokenJti) {
      await RevokedSession.create({
        jti: req.tokenJti,
        actorId: req.user.userKey,
        reason: 'User logout',
        revokedBy: req.user.userKey,
        active: true,
        expiresAt: new Date(Date.now() + 12 * 3600 * 1000),
      });
    }
    await appendAuditEvent({
      eventType: 'LOGOUT',
      actorId: req.user.userKey,
      actorRole: req.user.role,
      subjectRef: req.user.userKey,
      action: 'User signed out and revoked JWT session',
    });
    res.json({ success: true, message: 'Signed out successfully.' });
  })
);

router.get(
  '/me',
  requireDbReady,
  authenticate,
  asyncHandler(async (req, res) => {
    res.json({ success: true, user: req.user });
  })
);

export default router;
