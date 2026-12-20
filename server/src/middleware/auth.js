import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { isDatabaseReady } from '../config/database.js';
import { getMainModels } from '../models/mainModels.js';
import { getLogModels } from '../models/logModels.js';
import { AppError } from '../utils/errors.js';
import { evaluateAccessForBreach } from '../services/breach/breachEngine.js';

export function requireDbReady(_req, _res, next) {
  if (!isDatabaseReady()) {
    return next(
      new AppError(503, 'MongoDB Atlas is not connected yet. Configure MONGODB_URI in .env and restart the server.', {
        code: 'DB_NOT_CONNECTED',
      })
    );
  }
  return next();
}

/**
 * Main Gateway JWT verification + revoked session check + unknown credential logging.
 */
export async function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;

  if (!token) {
    return next(new AppError(401, 'Authentication token required.', { code: 'AUTH_REQUIRED' }));
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    const { RevokedSession, User } = getMainModels();

    const revoked = await RevokedSession.findOne({
      active: true,
      $or: [
        { actorId: decoded.userKey, jti: null },
        ...(decoded.jti ? [{ jti: decoded.jti }] : []),
      ],
    }).lean();

    if (revoked) {
      return next(
        new AppError(401, `Session revoked: ${revoked.reason || 'account access suspended or erased'}.`, {
          code: 'SESSION_REVOKED',
        })
      );
    }

    const user = await User.findOne({ userKey: decoded.userKey }).select('-passwordHash').lean();
    if (!user) {
      // Unknown credential attempt — record for R5 breach detection
      await recordUnknownCredentialAccess(decoded.userKey || 'unknown_token', req);
      return next(new AppError(401, 'Invalid or unknown account credentials.', { code: 'UNKNOWN_CREDENTIAL' }));
    }

    if (user.accountStatus === 'suspended') {
      return next(new AppError(403, 'Account is currently suspended by security containment.', { code: 'ACCOUNT_SUSPENDED' }));
    }

    req.user = user;
    req.tokenJti = decoded.jti || null;
    return next();
  } catch (err) {
    if (err instanceof AppError) return next(err);
    await recordUnknownCredentialAccess('invalid_jwt', req).catch(() => {});
    return next(new AppError(401, 'Invalid or expired authentication token.', { code: 'INVALID_TOKEN' }));
  }
}

async function recordUnknownCredentialAccess(actorId, req) {
  try {
    const { AccessLog } = getLogModels();
    const logDoc = await AccessLog.create({
      actorId,
      actorRole: 'unknown',
      route: req.originalUrl,
      method: req.method,
      timestamp: new Date(),
      recordCount: 1,
      affectedUserKeys: req.params?.userKey ? [req.params.userKey] : [],
      exposedFields: [],
      exportOperation: false,
      responseStatus: 401,
      isUnknownCredential: true,
    });
    await evaluateAccessForBreach(logDoc.toObject());
  } catch (_err) {
    // Non-blocking fallback
  }
}

export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required.', { code: 'AUTH_REQUIRED' }));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(403, `Access denied. Role '${req.user.role}' cannot perform this operation.`, {
          code: 'ROLE_FORBIDDEN',
        })
      );
    }
    return next();
  };
}

/**
 * Records actual data access event in bharatstack_logs.accessLogs and asynchronously
 * evaluates breach detection rules R1..R5.
 */
export async function logDataAccess({
  actorId,
  actorRole,
  route,
  method,
  recordCount = 0,
  affectedUserKeys = [],
  exposedFields = [],
  exportOperation = false,
  responseStatus = 200,
  isUnknownCredential = false,
}) {
  try {
    const { AccessLog } = getLogModels();
    const doc = await AccessLog.create({
      actorId: String(actorId),
      actorRole: String(actorRole || 'unknown'),
      route,
      method,
      timestamp: new Date(),
      recordCount,
      affectedUserKeys: Array.from(new Set(affectedUserKeys.filter(Boolean))).slice(0, 500),
      exposedFields: Array.from(new Set(exposedFields.filter(Boolean))),
      exportOperation,
      responseStatus,
      isUnknownCredential,
    });
    await evaluateAccessForBreach(doc.toObject());
    return doc.toObject();
  } catch (err) {
    console.warn('[accessLog] Failed to record access log:', err.message);
    return null;
  }
}
