import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { z } from 'zod';
import { createProviderModels } from './models/providerModels.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

const PORT = Number(process.env.PROVIDER_PORT) || 5100;
const MONGODB_URI = (process.env.MONGODB_URI || '').trim();
const DB_PROVIDER_NAME = process.env.DB_PROVIDER_NAME || 'bharatstack_provider';
const INTERNAL_GATEWAY_TOKEN = process.env.INTERNAL_GATEWAY_TOKEN || '';

const FORBIDDEN_IDENTITY_KEYS = ['userKey', 'email', 'name', 'password', 'passwordHash', 'dateOfBirth', 'dob'];

const createRequestSchema = z.object({
  providerId: z.string().trim().min(2).max(80),
  providerToken: z.string().trim().min(6).max(120),
  orderReference: z.string().trim().min(2).max(80),
  minimumRequiredDeliveryData: z.object({
    deliveryArea: z.string().trim().max(240),
    city: z.string().trim().max(80).default(''),
    pincode: z.string().trim().max(12).default(''),
    maskedPhone: z.string().trim().max(24),
    packageSummary: z.string().trim().max(240).default('Parcel'),
  }),
  ttlHours: z.coerce.number().min(1).max(720).default(168),
});

const rejectSchema = z.object({
  reason: z.string().trim().min(3).max(300),
});

const statusSchema = z.object({
  status: z.enum(['picked_up', 'out_for_delivery', 'delivered']),
  note: z.string().trim().max(240).optional(),
});

const erasureSchema = z.object({
  providerToken: z.string().trim().min(6).max(120),
  providerId: z.string().trim().max(80).optional(),
});

let conn = null;
let models = null;

function requireGatewayToken(req, res, next) {
  if (!INTERNAL_GATEWAY_TOKEN) {
    return res.status(503).json({
      success: false,
      code: 'GATEWAY_TOKEN_MISSING',
      message: 'Provider service INTERNAL_GATEWAY_TOKEN is not configured.',
    });
  }
  const provided = String(req.headers['x-gateway-token'] || '');
  const expectedBuf = Buffer.from(INTERNAL_GATEWAY_TOKEN);
  const providedBuf = Buffer.from(provided);
  if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
    return res.status(401).json({
      success: false,
      code: 'UNAUTHORIZED_GATEWAY',
      message: 'Direct access forbidden. All provider requests must traverse the Log Gateway.',
    });
  }
  return next();
}

function rejectIdentityFields(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    const found = FORBIDDEN_IDENTITY_KEYS.filter((k) => k in req.body);
    if (found.length > 0) {
      return res.status(400).json({
        success: false,
        code: 'MINIMISATION_VIOLATION',
        message: `Provider database refuses forbidden personal identity fields: ${found.join(', ')}. Send pseudonymous providerToken only.`,
      });
    }
  }
  return next();
}

function requireDb(req, res, next) {
  if (!conn || conn.readyState !== 1 || !models) {
    return res.status(503).json({
      success: false,
      code: 'PROVIDER_DB_UNAVAILABLE',
      message: 'Provider database (bharatstack_provider) is not connected.',
    });
  }
  return next();
}

const app = express();
app.use(helmet());
app.use(cors({ origin: false })); // Internal service-to-service only
app.use(express.json({ limit: '256kb' }));

app.get('/internal/health', (_req, res) => {
  res.json({
    service: 'bharatstack-provider-service',
    dbName: DB_PROVIDER_NAME,
    connected: Boolean(conn && conn.readyState === 1),
    configured: Boolean(MONGODB_URI),
    timestamp: new Date().toISOString(),
  });
});

app.use('/internal', requireGatewayToken, requireDb);

app.get('/internal/requests', async (req, res) => {
  try {
    const filter = {};
    if (req.query.providerId) filter.providerId = String(req.query.providerId);
    if (req.query.status) filter.deliveryStatus = String(req.query.status);
    const records = await models.ProviderRecord.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: records });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/internal/stats', async (_req, res) => {
  try {
    const [totalRecords, activeRecords, ackCount] = await Promise.all([
      models.ProviderRecord.countDocuments({}),
      models.ProviderRecord.countDocuments({ deliveryStatus: { $nin: ['delivered', 'rejected', 'erased'] } }),
      models.ProviderErasureAck.countDocuments({}),
    ]);
    res.json({ success: true, data: { totalRecords, activeRecords, ackCount } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/internal/records/by-tokens', async (req, res) => {
  try {
    const tokens = String(req.query.tokens || '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length === 0) return res.json({ success: true, data: { records: [], acknowledgements: [] } });
    const [records, acknowledgements] = await Promise.all([
      models.ProviderRecord.find({ providerToken: { $in: tokens } }).lean(),
      models.ProviderErasureAck.find({ providerToken: { $in: tokens } }).lean(),
    ]);
    return res.json({ success: true, data: { records, acknowledgements } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/internal/requests', rejectIdentityFields, async (req, res) => {
  try {
    const parsed = createRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: 'Invalid delivery payload.', details: parsed.error.issues });
    }
    const { providerId, providerToken, orderReference, minimumRequiredDeliveryData, ttlHours } = parsed.data;
    const requestId = `preq_${crypto.randomBytes(6).toString('hex')}`;
    const expiresAt = new Date(Date.now() + ttlHours * 3600 * 1000);

    const record = await models.ProviderRecord.create({
      requestId,
      providerId,
      providerToken,
      orderReference,
      minimumRequiredDeliveryData,
      deliveryStatus: 'pending',
      statusHistory: [{ oldStatus: null, newStatus: 'pending', note: 'Received via Log Gateway', timestamp: new Date() }],
      expiresAt,
    });
    return res.status(201).json({ success: true, data: record });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/internal/requests/:id/accept', async (req, res) => {
  try {
    const record = await models.ProviderRecord.findOne({ requestId: req.params.id });
    if (!record) return res.status(404).json({ success: false, message: 'Provider delivery request not found.' });
    if (req.body?.providerId && record.providerId !== req.body.providerId) {
      return res.status(403).json({ success: false, message: 'Provider isolation violation: request belongs to another provider.' });
    }
    if (record.deliveryStatus !== 'pending') {
      return res.status(409).json({ success: false, message: `Cannot accept request in status '${record.deliveryStatus}'.` });
    }
    const oldStatus = record.deliveryStatus;
    record.deliveryStatus = 'accepted';
    record.statusHistory.push({ oldStatus, newStatus: 'accepted', note: 'Accepted by service provider', timestamp: new Date() });
    await record.save();
    return res.json({ success: true, oldStatus, data: record });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/internal/requests/:id/reject', async (req, res) => {
  try {
    const parsed = rejectSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: 'Rejection reason is required.' });
    }
    const record = await models.ProviderRecord.findOne({ requestId: req.params.id });
    if (!record) return res.status(404).json({ success: false, message: 'Provider delivery request not found.' });
    if (req.body?.providerId && record.providerId !== req.body.providerId) {
      return res.status(403).json({ success: false, message: 'Provider isolation violation.' });
    }
    const oldStatus = record.deliveryStatus;
    record.deliveryStatus = 'rejected';
    record.rejectionReason = parsed.data.reason;
    record.statusHistory.push({ oldStatus, newStatus: 'rejected', note: parsed.data.reason, timestamp: new Date() });
    await record.save();
    return res.json({ success: true, oldStatus, data: record });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.patch('/internal/requests/:id/status', async (req, res) => {
  try {
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: 'Invalid delivery status transition.' });
    }
    const record = await models.ProviderRecord.findOne({ requestId: req.params.id });
    if (!record) return res.status(404).json({ success: false, message: 'Provider delivery request not found.' });
    if (req.body?.providerId && record.providerId !== req.body.providerId) {
      return res.status(403).json({ success: false, message: 'Provider isolation violation.' });
    }
    const oldStatus = record.deliveryStatus;
    record.deliveryStatus = parsed.data.status;
    record.statusHistory.push({
      oldStatus,
      newStatus: parsed.data.status,
      note: parsed.data.note || `Status updated to ${parsed.data.status}`,
      timestamp: new Date(),
    });
    await record.save();
    return res.json({ success: true, oldStatus, data: record });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/internal/erasure', async (req, res) => {
  try {
    const parsed = erasureSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: 'Valid providerToken required for erasure.' });
    }
    const { providerToken, providerId } = parsed.data;
    const match = await models.ProviderRecord.find({ providerToken });
    let recordsDeleted = 0;

    if (match.length > 0) {
      // Permanently remove identifiable delivery fields and mark record erased with 'X'
      const delResult = await models.ProviderRecord.deleteMany({ providerToken });
      recordsDeleted = delResult.deletedCount || 0;
    }

    const acknowledgementId = `pack_${crypto.randomBytes(6).toString('hex')}`;
    const ack = await models.ProviderErasureAck.create({
      acknowledgementId,
      providerToken,
      providerId: providerId || (match[0]?.providerId ?? 'all'),
      deletionStatus: recordsDeleted > 0 ? 'deleted' : 'not_found',
      recordsDeleted,
      deletedAt: new Date(),
    });

    return res.json({
      success: true,
      data: {
        acknowledgementId: ack.acknowledgementId,
        providerToken: ack.providerToken,
        deletionStatus: ack.deletionStatus,
        recordsDeleted: ack.recordsDeleted,
        deletedAt: ack.deletedAt,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/internal/acknowledgements', async (req, res) => {
  try {
    const filter = {};
    if (req.query.providerId) filter.providerId = String(req.query.providerId);
    const acks = await models.ProviderErasureAck.find(filter).sort({ deletedAt: -1 }).lean();
    res.json({ success: true, data: acks });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

async function start() {
  if (MONGODB_URI && /^mongodb(\+srv)?:\/\//.test(MONGODB_URI)) {
    try {
      conn = await mongoose.createConnection(MONGODB_URI, {
        dbName: DB_PROVIDER_NAME,
        serverSelectionTimeoutMS: 10000,
      }).asPromise();
      models = createProviderModels(conn);
      console.log(`[provider-service] Connected to isolated DB: ${DB_PROVIDER_NAME}`);
    } catch (err) {
      const safeMsg = String(err.message).replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://***:***@');
      console.error(`[provider-service] MongoDB connection failed: ${safeMsg}`);
    }
  } else {
    console.warn('[provider-service] MONGODB_URI not configured yet. Service running in standby (health endpoint only).');
  }

  app.listen(PORT, () => {
    console.log(`[provider-service] Isolated service running on http://localhost:${PORT}`);
  });
}

start();
