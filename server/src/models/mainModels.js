import mongoose from 'mongoose';
import { getMainConnection } from '../config/database.js';
import { ORDER_STATUSES, ROLES } from '../config/constants.js';

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    userKey: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, index: true },
    phone: { type: String, required: true },
    dateOfBirth: { type: String, default: '' },
    address: { type: String, default: '' },
    city: { type: String, default: '' },
    pincode: { type: String, default: '' },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: Object.values(ROLES), default: ROLES.CUSTOMER, index: true },
    providerId: { type: String, default: null, index: true },
    accountStatus: { type: String, enum: ['active', 'erased', 'suspended'], default: 'active', index: true },
    isAnonymised: { type: Boolean, default: false },
    pseudonym: { type: String, default: null, index: true },
    source: { type: String, default: 'platform' },
    lastActivityAt: { type: Date, default: Date.now, index: true },
    erasedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const orderSchema = new Schema(
  {
    orderId: { type: String, required: true, unique: true, index: true },
    userKey: { type: String, required: true, index: true },
    pseudonym: { type: String, default: null, index: true },
    items: [
      {
        name: { type: String, required: true },
        quantity: { type: Number, default: 1 },
        unitPrice: { type: Number, required: true },
      },
    ],
    amount: { type: Number, required: true },
    status: { type: String, enum: ORDER_STATUSES, default: 'pending', index: true },
    shippingAddress: { type: String, default: '' },
    shippingPhone: { type: String, default: '' },
    assignedProviderId: { type: String, default: null, index: true },
    providerToken: { type: String, default: null, index: true },
    providerRequestId: { type: String, default: null },
    providerAckStatus: {
      type: String,
      enum: ['not_sent', 'pending', 'accepted', 'rejected', 'picked_up', 'out_for_delivery', 'delivered', 'comm_failed', 'revoked'],
      default: 'not_sent',
    },
    rejectionReason: { type: String, default: null },
    personalFieldsRedacted: { type: Boolean, default: false },
    source: { type: String, default: 'platform' },
  },
  { timestamps: true }
);

const ticketSchema = new Schema(
  {
    ticketId: { type: String, required: true, unique: true, index: true },
    userKey: { type: String, required: true, index: true },
    pseudonym: { type: String, default: null },
    subject: { type: String, required: true },
    message: { type: String, required: true },
    status: { type: String, enum: ['open', 'in_progress', 'resolved', 'closed', 'anonymised'], default: 'open' },
    personalFieldsRedacted: { type: Boolean, default: false },
    source: { type: String, default: 'platform' },
  },
  { timestamps: true }
);

const consentSchema = new Schema(
  {
    userKey: { type: String, required: true, index: true },
    purposeId: { type: String, required: true, index: true },
    purposeName: { type: String, required: true },
    state: { type: String, enum: ['given', 'withdrawn', 'not_given'], default: 'not_given', index: true },
    grantedAt: { type: Date, default: null },
    withdrawnAt: { type: Date, default: null },
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);
consentSchema.index({ userKey: 1, purposeId: 1 }, { unique: true });

const consentHistorySchema = new Schema(
  {
    userKey: { type: String, required: true, index: true },
    purposeId: { type: String, required: true, index: true },
    previousState: { type: String, default: null },
    newState: { type: String, required: true },
    actorId: { type: String, required: true },
    actorRole: { type: String, default: 'customer' },
    reason: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

const marketingListSchema = new Schema(
  {
    email: { type: String, required: true, index: true },
    name: { type: String, default: '' },
    phone: { type: String, default: '' },
    segment: { type: String, default: 'general' },
    userKey: { type: String, default: null, index: true },
    status: { type: String, enum: ['active', 'suppressed', 'erased'], default: 'active' },
    source: { type: String, default: 'seed_sqlite' },
  },
  { timestamps: true }
);
marketingListSchema.index({ email: 1, segment: 1 }, { unique: true });

const erasureRequestSchema = new Schema(
  {
    requestId: { type: String, required: true, unique: true, index: true },
    userKey: { type: String, required: true, index: true },
    pseudonym: { type: String, required: true, index: true },
    requestType: { type: String, enum: ['full_account', 'provider_only'], required: true },
    reason: { type: String, default: '' },
    trigger: { type: String, enum: ['user_request', 'retention_policy', 'consent_withdrawal'], default: 'user_request' },
    status: {
      type: String,
      enum: ['requested', 'in_progress', 'completed', 'partial_failure', 'failed'],
      default: 'requested',
      index: true,
    },
    requestedAt: { type: Date, default: Date.now },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    preErasureInventory: { type: Schema.Types.Mixed, default: {} },
    storeResults: { type: [Schema.Types.Mixed], default: [] },
    verificationResults: { type: Schema.Types.Mixed, default: {} },
    failedLocations: { type: [String], default: [] },
    certificateId: { type: String, default: null },
    certificateHash: { type: String, default: null },
    certificateFilePath: { type: String, default: null },
    auditEventId: { type: String, default: null },
    auditBlockIndex: { type: Number, default: null },
  },
  { timestamps: true }
);

/**
 * NEVER exposed to provider users or provider-service!
 */
const providerMappingSchema = new Schema(
  {
    userKey: { type: String, required: true, index: true },
    providerToken: { type: String, required: true, unique: true, index: true },
    providerId: { type: String, required: true, index: true },
    orderId: { type: String, default: null },
    status: { type: String, enum: ['active', 'revoked'], default: 'active' },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const providerRegistrySchema = new Schema(
  {
    providerId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    serviceType: { type: String, default: 'last_mile_delivery' },
    status: { type: String, enum: ['active', 'paused'], default: 'active' },
  },
  { timestamps: true }
);

const systemSettingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, index: true },
    value: { type: Schema.Types.Mixed, required: true },
    description: { type: String, default: '' },
    updatedBy: { type: String, default: 'system' },
  },
  { timestamps: true }
);

const revokedSessionSchema = new Schema(
  {
    jti: { type: String, default: null, index: true },
    actorId: { type: String, required: true, index: true },
    reason: { type: String, default: '' },
    revokedBy: { type: String, default: 'system' },
    active: { type: Boolean, default: true },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

let cached = null;

export function getMainModels() {
  const conn = getMainConnection();
  if (cached && cached._conn === conn) return cached;
  cached = {
    _conn: conn,
    User: conn.models.User || conn.model('User', userSchema, 'users'),
    Order: conn.models.Order || conn.model('Order', orderSchema, 'orders'),
    Ticket: conn.models.Ticket || conn.model('Ticket', ticketSchema, 'tickets'),
    Consent: conn.models.Consent || conn.model('Consent', consentSchema, 'consents'),
    ConsentHistory: conn.models.ConsentHistory || conn.model('ConsentHistory', consentHistorySchema, 'consentHistory'),
    MarketingList: conn.models.MarketingList || conn.model('MarketingList', marketingListSchema, 'marketingList'),
    ErasureRequest: conn.models.ErasureRequest || conn.model('ErasureRequest', erasureRequestSchema, 'erasureRequests'),
    ProviderMapping: conn.models.ProviderMapping || conn.model('ProviderMapping', providerMappingSchema, 'providerMappings'),
    ProviderRegistry: conn.models.ProviderRegistry || conn.model('ProviderRegistry', providerRegistrySchema, 'providers'),
    SystemSetting: conn.models.SystemSetting || conn.model('SystemSetting', systemSettingSchema, 'systemSettings'),
    RevokedSession: conn.models.RevokedSession || conn.model('RevokedSession', revokedSessionSchema, 'revokedSessions'),
  };
  return cached;
}
