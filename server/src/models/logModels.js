import mongoose from 'mongoose';
import { getLogsConnection } from '../config/database.js';

const { Schema } = mongoose;

const auditEventSchema = new Schema(
  {
    index: { type: Number, required: true, unique: true, index: true },
    eventId: { type: String, required: true, unique: true, index: true },
    eventType: { type: String, required: true, index: true },
    actorId: { type: String, required: true, index: true },
    actorRole: { type: String, default: 'system' },
    subjectRef: { type: String, required: true, index: true },
    purposeId: { type: String, default: null },
    action: { type: String, required: true },
    timestamp: { type: Date, required: true, index: true },
    payload: { type: Schema.Types.Mixed, default: {} },
    previousHash: { type: String, required: true },
    currentHash: { type: String, required: true, unique: true },
    signature: { type: String, required: true },
  },
  { timestamps: false }
);

const auditCounterSchema = new Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: -1 },
  lastHash: { type: String, default: '0'.repeat(64) },
});

const auditAnchorSchema = new Schema(
  {
    blockIndex: { type: Number, required: true, unique: true, index: true },
    chainHead: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

const accessLogSchema = new Schema(
  {
    actorId: { type: String, required: true, index: true },
    actorRole: { type: String, default: 'unknown' },
    route: { type: String, required: true },
    method: { type: String, required: true },
    timestamp: { type: Date, default: Date.now, index: true },
    recordCount: { type: Number, default: 0 },
    affectedUserKeys: { type: [String], default: [] },
    exposedFields: { type: [String], default: [] },
    exportOperation: { type: Boolean, default: false, index: true },
    responseStatus: { type: Number, default: 200 },
    isUnknownCredential: { type: Boolean, default: false, index: true },
    redacted: { type: Boolean, default: false },
  },
  { timestamps: false }
);

const erasureHistorySchema = new Schema(
  {
    requestId: { type: String, required: true, index: true },
    pseudonym: { type: String, required: true, index: true },
    store: { type: String, required: true },
    operation: { type: String, required: true },
    recordsAffected: { type: Number, default: 0 },
    fieldsAffected: { type: [String], default: [] },
    verification: { type: String, enum: ['verified', 'failed', 'skipped', 'not_reachable'], default: 'verified' },
    details: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

const breachIncidentSchema = new Schema(
  {
    incidentId: { type: String, required: true, unique: true, index: true },
    actorId: { type: String, required: true, index: true },
    severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true, index: true },
    rulesTriggered: { type: [String], default: [] },
    affectedUsers: { type: [String], default: [] },
    exposedFields: { type: [String], default: [] },
    recordCount: { type: Number, default: 0 },
    accessWindow: {
      start: { type: Date, default: null },
      end: { type: Date, default: null },
    },
    detectionTime: { type: Date, default: Date.now, index: true },
    status: { type: String, enum: ['open', 'investigating', 'contained', 'closed'], default: 'open', index: true },
    containmentDetails: { type: Schema.Types.Mixed, default: {} },
    notificationStatus: { type: String, enum: ['not_sent', 'sent'], default: 'not_sent' },
    plainLanguageExplanation: { type: String, default: '' },
    regulatorDraft: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

const deliveryEventSchema = new Schema(
  {
    orderId: { type: String, required: true, index: true },
    oldStatus: { type: String, default: null },
    newStatus: { type: String, required: true },
    updatedBy: { type: String, required: true },
    actorRole: { type: String, default: 'system' },
    providerId: { type: String, default: null },
    providerToken: { type: String, default: null },
    note: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

const providerCommLogSchema = new Schema(
  {
    commId: { type: String, required: true, unique: true },
    direction: { type: String, enum: ['outbound', 'inbound'], required: true },
    action: { type: String, required: true },
    providerId: { type: String, required: true, index: true },
    providerToken: { type: String, default: null, index: true },
    orderReference: { type: String, default: null },
    status: { type: String, enum: ['success', 'failed', 'retry_queued'], required: true, index: true },
    httpStatus: { type: Number, default: null },
    errorMessage: { type: String, default: null },
    payloadSummary: { type: Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

const notificationSchema = new Schema(
  {
    notificationId: { type: String, required: true, unique: true },
    recipient: { type: String, required: true, index: true },
    category: {
      type: String,
      enum: ['consent', 'order', 'retention', 'erasure', 'privacy_alert', 'system'],
      default: 'system',
      index: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ['unread', 'read'], default: 'unread', index: true },
    createdAt: { type: Date, default: Date.now, index: true },
    readAt: { type: Date, default: null },
  },
  { timestamps: false }
);

const eventOutboxSchema = new Schema(
  {
    eventType: { type: String, required: true, index: true },
    rooms: { type: [String], default: [] },
    payload: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ['pending', 'published', 'failed'], default: 'pending', index: true },
    attempts: { type: Number, default: 0 },
    lastError: { type: String, default: null },
    createdAt: { type: Date, default: Date.now, index: true },
    processedAt: { type: Date, default: null },
  },
  { timestamps: false }
);

const retentionNoticeSchema = new Schema(
  {
    noticeId: { type: String, required: true, unique: true, index: true },
    userKey: { type: String, required: true, index: true },
    policyId: { type: String, required: true, index: true },
    noticeDate: { type: Date, required: true },
    scheduledErasureDate: { type: Date, required: true },
    status: { type: String, enum: ['pending', 'cancelled', 'executed'], default: 'pending', index: true },
    cancelledReason: { type: String, default: null },
    executedAt: { type: Date, default: null },
    idempotencyKey: { type: String, required: true, unique: true },
  },
  { timestamps: true }
);

const blockedActionSchema = new Schema(
  {
    userKey: { type: String, required: true, index: true },
    purposeId: { type: String, required: true, index: true },
    route: { type: String, required: true },
    method: { type: String, required: true },
    reason: { type: String, required: true },
    actorId: { type: String, default: 'system' },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

// === Migrated Secondary Storage Collections from ps6_seed_app ===

const seedAppLogSchema = new Schema(
  {
    lineNumber: { type: Number, required: true, unique: true },
    timestamp: { type: String, default: '' },
    level: { type: String, default: 'INFO' },
    event: { type: String, default: '' },
    userKey: { type: String, default: null, index: true },
    rawLine: { type: String, required: true },
    redacted: { type: Boolean, default: false, index: true },
    sourceFile: { type: String, default: 'seed_app/logs/app.log' },
  },
  { timestamps: false }
);

const seedAccessLogSchema = new Schema(
  {
    lineNumber: { type: Number, required: true, unique: true },
    timestamp: { type: String, default: '' },
    actor: { type: String, default: '' },
    route: { type: String, default: '' },
    rows: { type: Number, default: 0 },
    userKey: { type: String, default: null, index: true },
    rawLine: { type: String, required: true },
    redacted: { type: Boolean, default: false },
    sourceFile: { type: String, default: 'seed_app/logs/access.log' },
  },
  { timestamps: false }
);

const seedAnalyticsEventSchema = new Schema(
  {
    recordKey: { type: String, required: true, unique: true },
    month: { type: String, required: true, index: true },
    event: { type: String, required: true },
    userKey: { type: String, required: true, index: true },
    device: { type: String, default: '' },
    phoneHashHint: { type: String, default: '' },
    city: { type: String, default: '' },
    ts: { type: String, default: '' },
    redacted: { type: Boolean, default: false },
    sourceFile: { type: String, required: true },
  },
  { timestamps: false }
);

const seedExportRecordSchema = new Schema(
  {
    orderId: { type: Number, required: true, unique: true },
    userKey: { type: String, required: true, index: true },
    item: { type: String, default: '' },
    amount: { type: Number, default: 0 },
    status: { type: String, default: '' },
    shipAddress: { type: String, default: '' },
    shipPhone: { type: String, default: '' },
    createdAt: { type: String, default: '' },
    redacted: { type: Boolean, default: false },
    sourceFile: { type: String, default: 'seed_app/data/exports/orders_export_2026-11.json' },
  },
  { timestamps: false }
);

const seedCacheRecordSchema = new Schema(
  {
    userKey: { type: String, required: true, unique: true, index: true },
    name: { type: String, default: '' },
    email: { type: String, default: '' },
    cart: { type: [String], default: [] },
    redacted: { type: Boolean, default: false },
    sourceFile: { type: String, default: 'seed_app/data/cache/session_cache.json' },
  },
  { timestamps: false }
);

const seedBackupRecordSchema = new Schema(
  {
    userKey: { type: String, required: true, unique: true, index: true },
    name: { type: String, default: '' },
    email: { type: String, default: '' },
    phone: { type: String, default: '' },
    dob: { type: String, default: '' },
    city: { type: String, default: '' },
    pincode: { type: String, default: '' },
    address: { type: String, default: '' },
    createdAt: { type: String, default: '' },
    redacted: { type: Boolean, default: false },
    sourceFile: { type: String, default: 'seed_app/data/backups/users_backup_2026-10-31.json' },
  },
  { timestamps: false }
);

let cached = null;

export function getLogModels() {
  const conn = getLogsConnection();
  if (cached && cached._conn === conn) return cached;
  cached = {
    _conn: conn,
    AuditEvent: conn.models.AuditEvent || conn.model('AuditEvent', auditEventSchema, 'auditEvents'),
    AuditCounter: conn.models.AuditCounter || conn.model('AuditCounter', auditCounterSchema, 'auditCounters'),
    AuditAnchor: conn.models.AuditAnchor || conn.model('AuditAnchor', auditAnchorSchema, 'auditAnchors'),
    AccessLog: conn.models.AccessLog || conn.model('AccessLog', accessLogSchema, 'accessLogs'),
    ErasureHistory: conn.models.ErasureHistory || conn.model('ErasureHistory', erasureHistorySchema, 'erasureHistory'),
    BreachIncident: conn.models.BreachIncident || conn.model('BreachIncident', breachIncidentSchema, 'breachIncidents'),
    DeliveryEvent: conn.models.DeliveryEvent || conn.model('DeliveryEvent', deliveryEventSchema, 'deliveryEvents'),
    ProviderCommLog: conn.models.ProviderCommLog || conn.model('ProviderCommLog', providerCommLogSchema, 'providerCommLogs'),
    Notification: conn.models.Notification || conn.model('Notification', notificationSchema, 'notifications'),
    EventOutbox: conn.models.EventOutbox || conn.model('EventOutbox', eventOutboxSchema, 'eventOutbox'),
    RetentionNotice: conn.models.RetentionNotice || conn.model('RetentionNotice', retentionNoticeSchema, 'retentionNotices'),
    BlockedAction: conn.models.BlockedAction || conn.model('BlockedAction', blockedActionSchema, 'blockedActions'),
    SeedAppLog: conn.models.SeedAppLog || conn.model('SeedAppLog', seedAppLogSchema, 'seedAppLogs'),
    SeedAccessLog: conn.models.SeedAccessLog || conn.model('SeedAccessLog', seedAccessLogSchema, 'seedAccessLogs'),
    SeedAnalyticsEvent: conn.models.SeedAnalyticsEvent || conn.model('SeedAnalyticsEvent', seedAnalyticsEventSchema, 'seedAnalyticsEvents'),
    SeedExportRecord: conn.models.SeedExportRecord || conn.model('SeedExportRecord', seedExportRecordSchema, 'seedExportRecords'),
    SeedCacheRecord: conn.models.SeedCacheRecord || conn.model('SeedCacheRecord', seedCacheRecordSchema, 'seedCacheRecords'),
    SeedBackupRecord: conn.models.SeedBackupRecord || conn.model('SeedBackupRecord', seedBackupRecordSchema, 'seedBackupRecords'),
  };
  return cached;
}
